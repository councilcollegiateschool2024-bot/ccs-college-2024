import QRCode from 'qrcode';

export interface ParsedQRData {
  isValid: boolean;
  userType?: 'student' | 'teacher' | 'staff';
  userId?: string;
  token?: string;
  hash?: string;
  error?: string;
}

export class QRAttendanceService {
  /**
   * Generates a High-Resolution PNG Data URL of the QR code with custom styling
   */
  static async generateQRCodeDataUrl(
    qrString: string,
    options?: {
      width?: number;
      margin?: number;
      color?: { dark?: string; light?: string };
    }
  ): Promise<string> {
    const cleanText = typeof qrString === 'string' ? qrString.trim() : '';
    if (!cleanText) {
      throw new Error('QR code payload is empty or unavailable.');
    }

    const qrOptions = {
      width: options?.width || 360,
      margin: options?.margin !== undefined ? options?.margin : 2,
      color: {
        dark: options?.color?.dark || '#064e3b', // Deep emerald
        light: options?.color?.light || '#ffffff',
      },
      errorCorrectionLevel: 'H' as const,
    };

    try {
      if (typeof document !== 'undefined') {
        const canvas = document.createElement('canvas');
        if (canvas && typeof canvas.getContext === 'function' && canvas.getContext('2d')) {
          return await QRCode.toDataURL(canvas, cleanText, qrOptions);
        }
      }

      const svgMarkup = await QRCode.toString(cleanText, {
        ...qrOptions,
        type: 'svg',
      });
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
    } catch (err) {
      try {
        const svgMarkup = await QRCode.toString(cleanText, {
          ...qrOptions,
          type: 'svg',
        });
        return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
      } catch (fallbackErr) {
        console.error('Failed to generate QR Code:', fallbackErr || err);
        throw fallbackErr || err;
      }
    }
  }

  /**
   * Validates and parses the QR Code payload format:
   * CCS-ATT:v1:{userType}:{userId}:{token}:{hash}
   * Also supports fallback formats (JSON or direct ID) for maximum compatibility.
   */
  static parseQRString(qrData: string, language: 'bn' | 'en' = 'bn'): ParsedQRData {
    if (!qrData || typeof qrData !== 'string') {
      return {
        isValid: false,
        error: language === 'bn' ? 'কিউআর কোড ফাঁকা বা অস্পষ্ট।' : 'QR code is empty or unreadable.',
      };
    }

    const trimmed = qrData.trim();

    // Standard official format: CCS-ATT:v1:{userType}:{userId}:{token}:{hash}
    if (trimmed.startsWith('CCS-ATT:v1:')) {
      const parts = trimmed.split(':');
      if (parts.length >= 6) {
        const [, , userType, userId, token, hash] = parts;
        if (['student', 'teacher', 'staff'].includes(userType) && userId) {
          return {
            isValid: true,
            userType: userType as 'student' | 'teacher' | 'staff',
            userId,
            token,
            hash,
          };
        }
      }
    }

    // JSON format fallback: {"userId": "...", "userType": "..."}
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        const uid = parsed.studentId || parsed.userId || parsed.id;
        if (uid) {
          const uType = parsed.userType || (String(uid).startsWith('t-') ? 'teacher' : 'student');
          return {
            isValid: true,
            userType: uType as 'student' | 'teacher' | 'staff',
            userId: String(uid),
            token: parsed.token || 'json_fallback',
            hash: parsed.hash || 'json_hash',
          };
        }
      } catch {
        // Continue to other checks
      }
    }

    // Direct ID fallback (e.g. s-1794240897369, s-1, t-1)
    if (/^[st]-[a-zA-Z0-9_-]+$/i.test(trimmed)) {
      const uType = trimmed.toLowerCase().startsWith('t-') ? 'teacher' : 'student';
      return {
        isValid: true,
        userType: uType,
        userId: trimmed,
        token: 'direct_id',
        hash: 'direct_hash',
      };
    }

    return {
      isValid: false,
      error:
        language === 'bn'
          ? 'এটি প্রতিষ্ঠানের অফিসিয়াল হাজিরা কিউআর কোড নয়।'
          : 'This is not an official attendance QR code.',
    };
  }

  /**
   * Browser Web Audio API Synthesizer
   * Guaranteed real-time audio feedback without depending on external MP3 assets
   */
  private static audioCtx: AudioContext | null = null;

  private static getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.audioCtx) {
        const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtxClass) {
          this.audioCtx = new AudioCtxClass();
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      return this.audioCtx;
    } catch (e) {
      console.warn('AudioContext not supported or blocked:', e);
      return null;
    }
  }

  /**
   * Plays a pleasant double-chime ascending tone on successful attendance scan
   */
  static playSuccessSound() {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      // Note 1: 880 Hz (A5)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(880, now);
      gain1.gain.setValueAtTime(0.18, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.18);

      // Note 2: 1320 Hz (E6)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1320, now + 0.09);
      gain2.gain.setValueAtTime(0.22, now + 0.09);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.09);
      osc2.stop(now + 0.32);
    } catch (err) {
      console.warn('Could not play success chime:', err);
    }
  }

  /**
   * Plays a softer notification tone when user is already marked present today
   */
  static playAlreadyMarkedSound() {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(659.25, now); // E5
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } catch (err) {
      console.warn('Could not play already marked tone:', err);
    }
  }

  /**
   * Plays a distinct warning tone on scan error or out of campus
   */
  static playErrorSound() {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(330, now); // Low E4
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.28);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } catch (err) {
      console.warn('Could not play error tone:', err);
    }
  }

  /**
   * Triggers a browser download of the QR code PNG
   */
  static downloadQRCodeImage(dataUrl: string, fileName: string) {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Prints official CCS College student/teacher card layout via a hidden iframe (iframe-safe)
   */
  static printQRCodeCard(options: {
    personName: string;
    roleTitle: string;
    idNumber: string;
    qrDataUrl: string;
    photoUrl?: string;
    schoolName?: string;
    language?: 'bn' | 'en';
    headteacherSignatureUrl?: string | null;
    headteacherName?: string;
  }) {
    const lang = options.language || 'bn';
    const isBn = lang === 'bn';
    const instName =
      options.schoolName ||
      (isBn ? 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ' : 'Council Collegiate School and College');
    const cardSubtitle = isBn
      ? 'অফিসিয়াল ডিজিটাল হাজিরা কিউআর কার্ড'
      : 'Official Digital Attendance QR Card';
    const idPrefix = isBn ? 'আইডি:' : 'ID:';
    const footerText = isBn
      ? 'রাণীশংকৈল, ঠাকুরগাঁও • কোড: ৪৯১৯৫৭ • সেশন: ২০২৬'
      : 'Ranisankail, Thakurgaon • Code: 491957 • Session: 2026';
    const htLabel = isBn ? 'প্রধান শিক্ষক' : 'Headteacher';
    const safeSigUrl =
      options.headteacherSignatureUrl &&
      options.headteacherSignatureUrl.startsWith('data:image/')
        ? options.headteacherSignatureUrl
        : '';

    const html = `
      <!DOCTYPE html>
      <html lang="${lang}">
        <head>
          <title>${options.personName} - Attendance QR Card</title>
          <meta charset="utf-8">
          <style>
            body { font-family: 'Hind Siliguri', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 20px; background: #ffffff; }
            .card {
              max-width: 340px;
              margin: 20px auto;
              background: #ffffff;
              border-radius: 16px;
              border: 2px solid #064e3b;
              overflow: hidden;
              text-align: center;
            }
            .header {
              background: #064e3b;
              color: #ffffff;
              padding: 16px 12px;
            }
            .header h2 { margin: 0; font-size: 15px; font-weight: 800; }
            .header p { margin: 4px 0 0; font-size: 11px; opacity: 0.9; }
            .content { padding: 18px 20px 14px; }
            .photo {
              width: 72px;
              height: 72px;
              border-radius: 50%;
              object-fit: cover;
              border: 2px solid #064e3b;
              margin: 0 auto 10px;
            }
            .name { font-size: 16px; font-weight: bold; color: #0f172a; margin: 4px 0; }
            .role { font-size: 12px; color: #064e3b; font-weight: 600; margin: 2px 0 14px; }
            .qr-wrap {
              background: #f1f5f9;
              padding: 12px;
              border-radius: 12px;
              display: inline-block;
              border: 1px solid #cbd5e1;
            }
            .qr-wrap img { width: 180px; height: 180px; display: block; }
            .id-num { font-family: monospace; font-size: 12px; font-weight: bold; margin-top: 10px; color: #334155; }
            .sig-block {
              margin-top: 14px;
              display: inline-flex;
              flex-direction: column;
              align-items: center;
            }
            .sig-img-wrap {
              height: 34px;
              display: flex;
              align-items: flex-end;
              justify-content: center;
              margin-bottom: 3px;
            }
            .sig-img-wrap img { max-height: 32px; max-width: 130px; object-fit: contain; }
            .sig-line { width: 140px; border-top: 1px solid #334155; padding-top: 3px; font-size: 10px; font-weight: 700; color: #0f172a; }
            .footer {
              background: #f8fafc;
              border-top: 1px solid #e2e8f0;
              padding: 8px 12px;
              font-size: 10px;
              color: #64748b;
            }
            @media print {
              body { background: transparent; margin: 0; }
              .card { margin: 10px auto; }
            }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header">
              <h2>${instName}</h2>
              <p>${cardSubtitle}</p>
            </div>
            <div class="content">
              ${options.photoUrl ? `<img class="photo" src="${options.photoUrl}" alt="${options.personName}" />` : ''}
              <div class="name">${options.personName}</div>
              <div class="role">${options.roleTitle}</div>
              <div class="qr-wrap">
                <img src="${options.qrDataUrl}" alt="Attendance QR Code" />
              </div>
              <div class="id-num">${idPrefix} ${options.idNumber}</div>
              <div class="sig-block">
                <div class="sig-img-wrap">
                  ${safeSigUrl ? `<img src="${safeSigUrl}" alt="Headteacher Signature" />` : ''}
                </div>
                <div class="sig-line">
                  ${options.headteacherName ? `<div>${options.headteacherName}</div>` : ''}
                  <div>${htLabel}</div>
                </div>
              </div>
            </div>
            <div class="footer">
              ${footerText}
            </div>
          </div>
        </body>
      </html>
    `;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1000);
      }, 250);
    } else {
      window.print();
    }
  }
}

