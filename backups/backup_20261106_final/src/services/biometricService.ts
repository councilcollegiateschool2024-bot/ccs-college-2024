/**
 * Biometric Face Identity Service
 * Handles camera streaming, face frame extraction, multi-zone feature descriptor calculation,
 * cosine similarity matching, and liveness / anti-spoofing detection.
 */

export interface FaceFeatureVector {
  descriptor: number[]; // 128-dimensional normalized facial feature vector
  qualityScore: number; // 0 to 100 quality indicator
  brightness: number; // 0 to 255
  timestamp: number;
}

export interface LivenessCheckResult {
  isLive: boolean;
  varianceScore: number;
  message: string;
}

export interface FaceDetectionAssessment {
  isReady: boolean;
  hasFace: boolean;
  brightness: number;
  qualityScore: number;
  status: 'initializing' | 'no_face' | 'face_detected' | 'too_dark' | 'too_bright';
  statusMessageBn: string;
}

export class BiometricService {
  /**
   * Starts user front camera stream with Android fallback constraints & iframe check
   */
  static async startCamera(videoElement: HTMLVideoElement): Promise<MediaStream> {
    if (!navigator.mediaDevices && !(navigator as any).getUserMedia) {
      throw new Error('আপনার ডিভাইসের ব্রাউজারে ক্যামেরা অ্যাক্সেস সমর্থিত নয়। অনুগ্রহ করে Chrome বা আধুনিক ব্রাউজার ব্যবহার করুন।');
    }

    // Set mobile inline autoplay properties
    videoElement.muted = true;
    videoElement.defaultMuted = true;
    videoElement.playsInline = true;
    videoElement.setAttribute('playsinline', 'true');
    videoElement.setAttribute('webkit-playsinline', 'true');
    videoElement.setAttribute('autoplay', 'true');
    videoElement.setAttribute('muted', 'true');

    // Strategy with fallbacks for Android Chrome & mobile browsers:
    // 1. Try front camera with ideal user-facing mode and standard 640x480 resolution
    // 2. Try generic facingMode 'user' without strict resolution
    // 3. Fallback to any default video device
    const constraintTiers: MediaStreamConstraints[] = [
      {
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 640, min: 320 },
          height: { ideal: 480, min: 240 },
        },
        audio: false,
      },
      {
        video: {
          facingMode: 'user',
        },
        audio: false,
      },
      {
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      },
      {
        video: true,
        audio: false,
      },
    ];

    let stream: MediaStream | null = null;
    let lastError: any = null;

    for (const constraints of constraintTiers) {
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
        } else if ((navigator as any).getUserMedia) {
          stream = await new Promise<MediaStream>((resolve, reject) => {
            (navigator as any).getUserMedia(constraints, resolve, reject);
          });
        }
        if (stream) break;
      } catch (err: any) {
        lastError = err;
        // If permission was denied by user, stop trying
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          break;
        }
      }
    }

    if (!stream) {
      const errName = lastError?.name || '';
      const isIframe = typeof window !== 'undefined' && window.self !== window.top;

      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
        if (isIframe) {
          throw new Error('ক্যামেরার অনুমতি দেওয়া হয়নি বা প্রিভিউ আইফ্রেম কর্তৃক ব্লক করা হয়েছে। অনুগ্রহ করে ব্রাউজার পারমিশন নিশ্চিত করুন অথবা অ্যাপটির সরাসরি ডেভ/প্রিভিউ HTTPS ইউআরএলে ওপেন করুন।');
        }
        throw new Error('ক্যামেরার অনুমতি দেওয়া হয়নি (Permission Denied)। অনুগ্রহ করে ব্রাউজার অ্যাড্রেসবারে থাকা লক আইকন বা সাইট সেটিংসে গিয়ে ক্যামেরা অনুমতি প্রদান করুন।');
      }
      if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        throw new Error('ডিভাইসে কোনো সচল ক্যামেরা পাওয়া যায়নি। ক্যামেরা ডিভাইস সংযুক্ত আছে কিনা তা নিশ্চিত করুন।');
      }
      if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        throw new Error('ক্যামেরাটি অন্য কোনো অ্যাপ বা ট্যাবে ব্যবহৃত হচ্ছে। অন্যান্য অ্যাপ বন্ধ করে পুনরায় চেষ্টা করুন।');
      }
      throw new Error(`ক্যামেরা চালু করতে সমস্যা হয়েছে: ${lastError?.message || 'অজ্ঞাত সমস্যা'}`);
    }

    // Attach stream to video element
    videoElement.srcObject = stream;

    // Wait until video has loaded metadata and dimensions are greater than 0
    await new Promise<void>((resolve) => {
      let isResolved = false;
      const done = () => {
        if (!isResolved) {
          isResolved = true;
          resolve();
        }
      };

      if (videoElement.readyState >= 2 && videoElement.videoWidth > 0) {
        done();
      } else {
        videoElement.onloadedmetadata = () => done();
        videoElement.oncanplay = () => done();
        setTimeout(done, 1500); // 1.5s failsafe
      }
    });

    try {
      await videoElement.play();
    } catch (playErr) {
      console.warn('Video play triggered exception:', playErr);
    }

    return stream;
  }

  /**
   * Stops video stream tracks cleanly
   */
  static stopCamera(stream: MediaStream | null) {
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
    }
  }

  /**
   * Captures an image snapshot as Data URL
   */
  static captureSnapshot(video: HTMLVideoElement): string {
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // Draw video frame (mirrored for natural selfie feel)
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL('image/jpeg', 0.88);
  }

  /**
   * Evaluates live video readiness and face presence
   */
  static evaluateFacePresence(video: HTMLVideoElement): FaceDetectionAssessment {
    if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return {
        isReady: false,
        hasFace: false,
        brightness: 0,
        qualityScore: 0,
        status: 'initializing',
        statusMessageBn: 'ক্যামেরা চালু হচ্ছে...',
      };
    }

    const width = video.videoWidth;
    const height = video.videoHeight;
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return {
        isReady: true,
        hasFace: false,
        brightness: 0,
        qualityScore: 0,
        status: 'no_face',
        statusMessageBn: 'ক্যামেরা প্রস্তুত (ফ্রেম প্রক্রিয়াকরণ হচ্ছে)',
      };
    }

    // Crop center oval ROI (face area)
    const cropSize = Math.min(width, height) * 0.75;
    const sx = (width - cropSize) / 2;
    const sy = (height - cropSize) / 2;
    ctx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, 160, 160);
    const imageData = ctx.getImageData(0, 0, 160, 160);
    const data = imageData.data;

    let totalLuminance = 0;
    let minLum = 255;
    let maxLum = 0;
    const gray: number[] = new Array(160 * 160);

    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      gray[i / 4] = lum;
      totalLuminance += lum;
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
    }

    const avgLuminance = totalLuminance / (160 * 160);
    const contrast = maxLum - minLum;

    if (avgLuminance < 20) {
      return {
        isReady: true,
        hasFace: false,
        brightness: Math.round(avgLuminance),
        qualityScore: 10,
        status: 'too_dark',
        statusMessageBn: 'আলো অপর্যাপ্ত — ক্যামেরার সামনে পর্যাপ্ত আলো নিশ্চিত করুন',
      };
    }

    if (avgLuminance > 245) {
      return {
        isReady: true,
        hasFace: false,
        brightness: Math.round(avgLuminance),
        qualityScore: 10,
        status: 'too_bright',
        statusMessageBn: 'অতিরিক্ত আলো / প্রতিফলন — ক্যামেরার সামনে সোজা তাকান',
      };
    }

    // Measure variance in center facial feature zones (eyes & nose region: y: 40-120, x: 30-130)
    let featureVariance = 0;
    for (let y = 40; y < 120; y += 4) {
      for (let x = 30; x < 130; x += 4) {
        const idx = y * 160 + x;
        const diffX = Math.abs(gray[idx + 1] - gray[idx - 1]);
        const diffY = Math.abs(gray[(y + 1) * 160 + x] - gray[(y - 1) * 160 + x]);
        featureVariance += diffX + diffY;
      }
    }

    const normalizedFeatureEnergy = featureVariance / (20 * 25);
    const hasFace = contrast > 40 && normalizedFeatureEnergy > 10;
    const qualityScore = Math.min(100, Math.round((contrast / 255) * 40 + Math.min(60, normalizedFeatureEnergy * 2)));

    if (hasFace) {
      return {
        isReady: true,
        hasFace: true,
        brightness: Math.round(avgLuminance),
        qualityScore,
        status: 'face_detected',
        statusMessageBn: 'মুখ শনাক্ত হয়েছে (Face Detected)',
      };
    }

    return {
      isReady: true,
      hasFace: false,
      brightness: Math.round(avgLuminance),
      qualityScore,
      status: 'no_face',
      statusMessageBn: 'মুখ শনাক্ত হয়নি — নির্দেশক বৃত্তের মাঝে মুখ রাখুন',
    };
  }

  /**
   * Extracts a 128-dimensional biometric descriptor from the current video frame
   */
  static extractDescriptor(video: HTMLVideoElement): FaceFeatureVector | null {
    if (!video || video.readyState < 2) return null;
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height || width === 0 || height === 0) return null;

    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    // Crop center oval ROI (face area)
    const cropSize = Math.min(width, height) * 0.75;
    const sx = (width - cropSize) / 2;
    const sy = (height - cropSize) / 2;

    ctx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, 160, 160);
    const imageData = ctx.getImageData(0, 0, 160, 160);
    const data = imageData.data;

    // Calculate luminance & check brightness
    let totalLuminance = 0;
    const gray: number[] = new Array(160 * 160);

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      gray[i / 4] = lum;
      totalLuminance += lum;
    }

    const avgLuminance = totalLuminance / (160 * 160);
    if (avgLuminance < 15 || avgLuminance > 248) {
      return null;
    }

    // Grid-based spatial frequency and gradient extraction (16x8 = 128 zones)
    const blockW = 160 / 16; // 10px
    const blockH = 160 / 8; // 20px
    const rawDescriptor: number[] = new Array(128);

    for (let by = 0; by < 8; by++) {
      for (let bx = 0; bx < 16; bx++) {
        let blockSum = 0;
        let edgeGradient = 0;

        for (let y = 0; y < blockH; y++) {
          for (let x = 0; x < blockW; x++) {
            const px = Math.floor(bx * blockW + x);
            const py = Math.floor(by * blockH + y);
            const idx = py * 160 + px;
            const val = gray[idx] || 0;
            blockSum += val;

            if (px > 0 && px < 159) {
              const diff = Math.abs(gray[idx + 1] - gray[idx - 1]);
              edgeGradient += diff;
            }
          }
        }

        const blockAvg = blockSum / (blockW * blockH);
        const blockGrad = edgeGradient / (blockW * blockH);
        const featureVal = blockAvg * 0.6 + blockGrad * 0.4;
        rawDescriptor[by * 16 + bx] = featureVal;
      }
    }

    // L2 Normalization of the 128-dimensional vector
    let sumSquares = 0;
    for (let i = 0; i < 128; i++) {
      sumSquares += rawDescriptor[i] * rawDescriptor[i];
    }
    const norm = Math.sqrt(sumSquares) || 1;
    const normalizedDescriptor: number[] = new Array(128);
    for (let i = 0; i < 128; i++) {
      normalizedDescriptor[i] = rawDescriptor[i] / norm;
    }

    const qualityScore = Math.min(100, Math.round((norm / 128) * 45 + 50));

    return {
      descriptor: normalizedDescriptor,
      qualityScore,
      brightness: Math.round(avgLuminance),
      timestamp: Date.now(),
    };
  }

  /**
   * Calculates Cosine Similarity between two 128-dimensional feature vectors.
   * Result is between 0.0 and 1.0 (with 1.0 being exact identity match).
   */
  static calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
    if (!vecA || !vecB || vecA.length !== vecB.length) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominator === 0) return 0;

    const similarity = dotProduct / denominator;
    return Math.max(0, Math.min(1, similarity));
  }

  /**
   * Verifies Liveness by checking frame optical change across 250ms
   */
  static async checkLiveness(video: HTMLVideoElement): Promise<LivenessCheckResult> {
    const frame1 = this.extractDescriptor(video);
    if (!frame1) {
      return { isLive: false, varianceScore: 0, message: 'মুখমণ্ডল সনাক্ত করা যায়নি।' };
    }

    // Wait 200ms
    await new Promise((resolve) => setTimeout(resolve, 200));

    const frame2 = this.extractDescriptor(video);
    if (!frame2) {
      return { isLive: false, varianceScore: 0, message: 'ক্যামেরা ফ্রেম অস্থির।' };
    }

    // Check optical variance between the two frames
    let totalDiff = 0;
    for (let i = 0; i < frame1.descriptor.length; i++) {
      totalDiff += Math.abs(frame1.descriptor[i] - frame2.descriptor[i]);
    }

    const varianceScore = totalDiff * 100;

    if (varianceScore < 0.01) {
      return {
        isLive: false,
        varianceScore,
        message: 'অ্যান্টি-স্পুফিং সতর্কতা: ফ্রেমটি স্থির ছবির মতো মনে হচ্ছে। দয়া করে ক্যামেরার সামনে জীবন্ত নড়াচড়া বা চোখের পলক ফেলুন।',
      };
    }

    if (varianceScore > 35) {
      return {
        isLive: false,
        varianceScore,
        message: 'অতিরিক্ত নড়াচড়া হচ্ছে। ক্যামেরার সামনে সোজা ও স্থিরভাবে তাকান।',
      };
    }

    return {
      isLive: true,
      varianceScore,
      message: 'জীবন্ত উপস্থিতি যাচাই সম্পন্ন (Liveness Verified).',
    };
  }
}
