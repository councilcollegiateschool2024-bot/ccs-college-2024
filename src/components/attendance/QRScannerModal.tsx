import React, { useState, useEffect, useRef, useCallback } from 'react';
import jsQR from 'jsqr';
import { useSchool } from '../../context/SchoolContext';
import { QRAttendanceService } from '../../services/qrAttendanceService';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  getDesignationLocalized,
  localizeServerMessage,
} from '../../data/translations';
import { formatTime12HourLocalized, localizeDigits } from '../../utils/dateUtils';
import {
  Camera,
  X,
  RefreshCw,
  Zap,
  ZapOff,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Upload,
  Volume2,
  VolumeX,
  History,
  QrCode,
  ShieldCheck,
} from 'lucide-react';

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess?: (result: any) => void;
}

interface ScanResultCard {
  success: boolean;
  status: 'PRESENT' | 'LATE' | 'ALREADY_RECORDED' | 'VERIFIED' | 'REJECTED' | 'ERROR';
  message: string;
  userType?: 'student' | 'teacher' | 'staff';
  userId?: string;
  personName?: string;
  roleTitle?: string;
  idNumber?: string;
  rollNo?: number;
  classOrDesignation?: string;
  timeIn?: string;
  photoUrl?: string;
  timestamp: string;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  isOpen,
  onClose,
  onScanSuccess,
}) => {
  const {
    scanQRAttendance,
    verifyQRProfile,
    classes,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameIdRef = useRef<number | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorchCapability, setHasTorchCapability] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [scanMode, setScanMode] = useState<'attendance' | 'verify'>('attendance');

  const [isCooldown, setIsCooldown] = useState(false);
  const [cooldownCountdown, setCooldownCountdown] = useState(0);
  const [latestScanResult, setLatestScanResult] = useState<ScanResultCard | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanResultCard[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isManualInputOpen, setIsManualInputOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');

  const [sessionStats, setSessionStats] = useState({
    total: 0,
    present: 0,
    late: 0,
    alreadyMarked: 0,
    rejected: 0,
  });

  const [currentCoords, setCurrentCoords] = useState<{
    latitude: number;
    longitude: number;
    accuracy?: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCurrentCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          });
        },
        () => {},
        { enableHighAccuracy: true, timeout: 5000 }
      );
    }
  }, [isOpen]);

  const stopCamera = useCallback(() => {
    if (animFrameIdRef.current) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
  }, []);

  const handleDecodedQR = useCallback(
    async (qrString: string) => {
      if (isCooldown || isProcessing) return;

      setIsProcessing(true);
      setIsCooldown(true);
      setLatestScanResult(null);

      const locale = language === 'bn' ? 'bn-BD' : 'en-US';

      try {
        const result: any =
          scanMode === 'verify'
            ? await verifyQRProfile(qrString)
            : await scanQRAttendance(qrString, currentCoords || undefined);

        if (!result.success || !result.person) {
          if (soundEnabled) QRAttendanceService.playErrorSound();
          const failResult: ScanResultCard = {
            success: false,
            status: 'REJECTED',
            message: result.message
              ? localizeServerMessage(result.message, language)
              : pickLang(
                  'ব্যবহারকারীকে ডাটাবেসে পাওয়া যায়নি। পরিচয় যাচাই করা যায়নি।',
                  'Record not found in database. Identity verification failed.'
                ),
            personName: pickLang('পরিচয় যাচাই ব্যর্থ', 'Identity Verification Failed'),
            timestamp: new Date().toLocaleTimeString(locale),
          };
          setLatestScanResult(failResult);
          setSessionStats((prev) => ({
            ...prev,
            total: prev.total + 1,
            rejected: prev.rejected + 1,
          }));
          return;
        }

        const person = result.person;
        const pType: 'student' | 'teacher' | 'staff' =
          person.type || (result.record?.userType as any) || 'student';
        const statusKey = (
          scanMode === 'verify'
            ? 'VERIFIED'
            : result.alreadyMarked
            ? 'ALREADY_RECORDED'
            : String(result.status || 'PRESENT').toUpperCase()
        ) as ScanResultCard['status'];

        const personDisplayName = pickLang(
          person.nameBangla || person.name,
          person.nameEnglish || person.name || person.nameBangla
        );

        const rawTimeIn = result.timeIn || result.record?.timeIn;
        const formattedTimeIn = rawTimeIn
          ? formatTime12HourLocalized(rawTimeIn, language)
          : new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });

        const clsLabel = getClassNameLocalized(person.classId || result.record?.classId, language, classes);
        const secLabel = getSectionNameLocalized(person.section || result.record?.section || 'A', language);

        const newResult: ScanResultCard = {
          success: true,
          status: statusKey,
          message: localizeServerMessage(result.message || '', language),
          userType: pType,
          userId: person.id,
          personName: personDisplayName,
          roleTitle:
            pType === 'teacher'
              ? pickLang('শিক্ষক', 'Teacher')
              : pType === 'staff'
              ? pickLang('কর্মচারী', 'Staff')
              : pickLang('শিক্ষার্থী', 'Student'),
          idNumber:
            pType === 'teacher' || pType === 'staff'
              ? person.employeeId || person.id
              : `${pickLang('রোল', 'Roll')}: ${person.rollNo !== undefined ? formatNumLoc(person.rollNo) : 'N/A'} (${person.id})`,
          rollNo: person.rollNo,
          classOrDesignation:
            pType === 'teacher' || pType === 'staff'
              ? getDesignationLocalized(person.designation, language) ||
                pickLang(pType === 'staff' ? 'কর্মচারী' : 'শিক্ষক', pType === 'staff' ? 'Staff' : 'Teacher')
              : `${clsLabel} • ${secLabel}`,
          timeIn: formattedTimeIn,
          photoUrl: person.photoUrl || result.record?.photoUrl,
          timestamp: new Date().toLocaleTimeString(locale, {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        };

        setLatestScanResult(newResult);
        setScanHistory((prev) => [newResult, ...prev.slice(0, 19)]);

        setSessionStats((prev) => ({
          ...prev,
          total: prev.total + 1,
          present: newResult.status === 'PRESENT' || newResult.status === 'VERIFIED' ? prev.present + 1 : prev.present,
          late: newResult.status === 'LATE' ? prev.late + 1 : prev.late,
          alreadyMarked: newResult.status === 'ALREADY_RECORDED' ? prev.alreadyMarked + 1 : prev.alreadyMarked,
          rejected: !newResult.success ? prev.rejected + 1 : prev.rejected,
        }));

        if (soundEnabled) {
          if (newResult.status === 'PRESENT' || newResult.status === 'LATE' || newResult.status === 'VERIFIED') {
            QRAttendanceService.playSuccessSound();
          } else if (newResult.status === 'ALREADY_RECORDED') {
            QRAttendanceService.playAlreadyMarkedSound();
          } else {
            QRAttendanceService.playErrorSound();
          }
        }

        if (onScanSuccess) {
          onScanSuccess(newResult);
        }
      } catch (err: any) {
        if (soundEnabled) QRAttendanceService.playErrorSound();
        const errResult: ScanResultCard = {
          success: false,
          status: 'ERROR',
          message: err.message || pickLang('স্ক্যান প্রক্রিয়াকরণে ত্রুটি হয়েছে।', 'Error processing QR scan.'),
          personName: pickLang('ত্রুটিযুক্ত কিউআর কোড', 'Invalid QR Code'),
          timestamp: new Date().toLocaleTimeString(locale),
        };
        setLatestScanResult(errResult);
      } finally {
        setIsProcessing(false);

        let remaining = 2;
        setCooldownCountdown(remaining);
        const timer = setInterval(() => {
          remaining -= 1;
          if (remaining <= 0) {
            clearInterval(timer);
            setCooldownCountdown(0);
            setIsCooldown(false);
          } else {
            setCooldownCountdown(remaining);
          }
        }, 1000);
      }
    },
    [isCooldown, isProcessing, scanMode, scanQRAttendance, verifyQRProfile, currentCoords, soundEnabled, onScanSuccess, language, pickLang, formatNumLoc, classes]
  );

  const scanLoop = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (video.readyState === video.HAVE_ENOUGH_DATA && ctx) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      });

      if (code && code.data && !isCooldown && !isProcessing) {
        handleDecodedQR(code.data);
      }
    }

    animFrameIdRef.current = requestAnimationFrame(scanLoop);
  }, [isCooldown, isProcessing, handleDecodedQR]);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        pickLang(
          'এই ব্রাউজার বা ডিভাইসে ক্যামেরা সমর্থিত নয়। অনুগ্রহ করে ছবি আপলোড বা ম্যানুয়াল কোড ব্যবহার করুন।',
          'Camera is not supported on this browser or device. Please upload an image or enter the code manually.'
        )
      );
      return;
    }

    const constraintLevels: MediaStreamConstraints[] = [
      {
        audio: false,
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      },
      { audio: false, video: { facingMode } },
      { audio: false, video: true },
    ];

    let stream: MediaStream | null = null;
    let lastError: any = null;

    for (const constraints of constraintLevels) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (stream) break;
      } catch (e: any) {
        lastError = e;
      }
    }

    if (!stream) {
      setCameraError(
        lastError?.name === 'NotAllowedError'
          ? pickLang(
              'ক্যামেরা ব্যবহারের অনুমতি দেওয়া হয়নি। অনুগ্রহ করে ব্রাউজার সেটিংস থেকে ক্যামেরার অনুমতি দিন।',
              'Camera permission denied. Please allow camera access in browser settings.'
            )
          : lastError?.name === 'NotFoundError'
          ? pickLang('ডিভাইসে কোনো ক্যামেরা শনাক্ত করা যায়নি।', 'No active camera device detected.')
          : pickLang(
              `ক্যামেরা চালু করা যায়নি: ${lastError?.message || 'ত্রুটি হয়েছে'}`,
              `Could not start camera: ${lastError?.message || 'Unknown error'}`
            )
      );
      return;
    }

    try {
      streamRef.current = stream;

      if (videoRef.current) {
        const video = videoRef.current;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.setAttribute('webkit-playsinline', 'true');
        video.muted = true;
        video.autoplay = true;

        if (video.readyState < 1) {
          await new Promise<void>((resolve) => {
            const onLoaded = () => {
              video.removeEventListener('loadedmetadata', onLoaded);
              resolve();
            };
            video.addEventListener('loadedmetadata', onLoaded);
          });
        }
        await video.play();
      }

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        const capabilities: any = videoTrack.getCapabilities?.() || {};
        setHasTorchCapability(Boolean(capabilities.torch));
      }

      animFrameIdRef.current = requestAnimationFrame(scanLoop);
    } catch (err: any) {
      setCameraError(
        pickLang(
          `ক্যামেরা চালু করতে সমস্যা হয়েছে: ${err.message || 'অজানা ত্রুটি'}`,
          `Camera playback error: ${err.message || 'Unknown error'}`
        )
      );
    }
  }, [facingMode, stopCamera, scanLoop, pickLang]);

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, startCamera, stopCamera]);

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const videoTrack = streamRef.current.getVideoTracks()[0];
    if (videoTrack) {
      try {
        const newTorch = !torchOn;
        await (videoTrack as any).applyConstraints({ advanced: [{ torch: newTorch }] });
        setTorchOn(newTorch);
      } catch (err) {
        console.warn('Torch failed', err);
      }
    }
  };

  const toggleCameraFacing = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imgData.data, imgData.width, imgData.height);
        if (code && code.data) {
          handleDecodedQR(code.data);
        } else {
          if (soundEnabled) QRAttendanceService.playErrorSound();
          setLatestScanResult({
            success: false,
            status: 'REJECTED',
            personName: pickLang('কিউআর কোড পাওয়া যায়নি', 'No QR Code Found'),
            message: pickLang(
              'আপলোড করা ছবিতে কোনো বৈধ কিউআর কোড শনাক্ত করা যায়নি।',
              'No valid QR code was detected in the uploaded image.'
            ),
            timestamp: new Date().toLocaleTimeString(language === 'bn' ? 'bn-BD' : 'en-US'),
          });
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto font-['Hind_Siliguri',sans-serif]">
      <canvas ref={canvasRef} className="hidden" />

      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-800/90 border-b border-slate-700">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              <Camera className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-white text-base sm:text-lg font-bold flex items-center gap-2">
                {pickLang('স্বয়ংক্রিয় কিউআর হাজিরা স্ক্যানার', 'Automated QR Attendance Scanner')}
                <span className="text-[10px] bg-emerald-500/30 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/50">
                  {pickLang('লাইভ', 'LIVE')}
                </span>
              </h2>
              <p className="text-xs text-slate-400 hidden sm:block">
                {pickLang(
                  'শিক্ষার্থী ও শিক্ষকদের কিউআর কোড ক্যামেরার সামনে ধরুন, হাজিরা তাৎক্ষণিক রেকর্ড হবে',
                  'Hold a student or teacher QR card in front of the camera to record attendance immediately'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-lg border text-xs transition ${
                soundEnabled
                  ? 'bg-slate-700 text-emerald-400 border-slate-600'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
              title={soundEnabled ? pickLang('সাউন্ড চালু আছে', 'Sound Enabled') : pickLang('সাউন্ড বন্ধ', 'Sound Muted')}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-700/60 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mode Toggle Strip */}
        <div className="flex items-center gap-2 px-4 py-2 bg-slate-900 border-b border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => setScanMode('attendance')}
            className={`flex-1 py-1.5 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              scanMode === 'attendance'
                ? 'bg-emerald-600 text-white shadow'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>{pickLang('হাজিরা মার্ক মোড', 'Mark Attendance Mode')}</span>
          </button>
          <button
            type="button"
            onClick={() => setScanMode('verify')}
            className={`flex-1 py-1.5 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              scanMode === 'verify'
                ? 'bg-teal-600 text-white shadow'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{pickLang('প্রোফাইল যাচাই মোড', 'Verify Profile Mode')}</span>
          </button>
        </div>

        {/* Live Stats Bar */}
        <div className="grid grid-cols-4 bg-slate-950/60 border-b border-slate-800 px-3 py-2 text-center text-xs">
          <div>
            <span className="text-slate-400 block text-[11px]">{pickLang('মোট স্ক্যান', 'Total Scans')}</span>
            <span className="text-white font-bold text-sm">{formatNumLoc(sessionStats.total)}</span>
          </div>
          <div>
            <span className="text-emerald-400 block text-[11px]">{pickLang('উপস্থিত', 'Present')}</span>
            <span className="text-emerald-400 font-bold text-sm">{formatNumLoc(sessionStats.present)}</span>
          </div>
          <div>
            <span className="text-amber-400 block text-[11px]">{pickLang('বিলম্ব', 'Late')}</span>
            <span className="text-amber-400 font-bold text-sm">{formatNumLoc(sessionStats.late)}</span>
          </div>
          <div>
            <span className="text-blue-400 block text-[11px]">{pickLang('পূর্বে প্রদত্ত', 'Already Marked')}</span>
            <span className="text-blue-400 font-bold text-sm">{formatNumLoc(sessionStats.alreadyMarked)}</span>
          </div>
        </div>

        {/* Scanner Viewport */}
        <div className="relative bg-black flex-1 flex flex-col items-center justify-center min-h-[300px] sm:min-h-[360px] overflow-hidden">
          {cameraError ? (
            <div className="p-6 text-center max-w-md">
              <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
              <p className="text-slate-200 font-medium text-sm mb-4">{cameraError}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={startCamera}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-2 shadow"
                >
                  <RefreshCw className="w-4 h-4" /> {pickLang('আবার চেষ্টা করুন', 'Try Again')}
                </button>
                <label className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-2 cursor-pointer shadow">
                  <Upload className="w-4 h-4" /> {pickLang('কিউআর ছবি আপলোড', 'Upload QR Image')}
                  <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </label>
                <button
                  onClick={() => setIsManualInputOpen(true)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg flex items-center gap-2 shadow"
                >
                  <QrCode className="w-4 h-4" /> {pickLang('ম্যানুয়াল কোড এন্ট্রি', 'Manual Code Entry')}
                </button>
              </div>
            </div>
          ) : (
            <>
              <video ref={videoRef} className="w-full h-full object-cover max-h-[420px]" playsInline muted />

              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="relative w-56 h-56 sm:w-64 sm:h-64 border-2 border-emerald-400/80 rounded-2xl shadow-[0_0_20px_rgba(16,185,129,0.3)] flex items-center justify-center">
                  <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-xl -mt-1 -ml-1" />
                  <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-xl -mt-1 -mr-1" />
                  <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-xl -mb-1 -ml-1" />
                  <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-xl -mb-1 -mr-1" />

                  {!isCooldown && (
                    <div className="absolute inset-x-2 top-2 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-bounce" />
                  )}

                  {isCooldown && (
                    <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-[2px] rounded-2xl flex flex-col items-center justify-center p-3 text-center">
                      <CheckCircle2 className="w-10 h-10 text-emerald-400 mb-1" />
                      <span className="text-white text-xs font-bold">
                        {pickLang('স্ক্যান সম্পন্ন হয়েছে', 'Scan Complete')}
                      </span>
                      <span className="text-[11px] text-emerald-300">
                        {pickLang(
                          `পরবর্তী স্ক্যান প্রস্তুত হচ্ছে (${formatNumLoc(cooldownCountdown)} সে.)...`,
                          `Ready for next scan (${cooldownCountdown}s)...`
                        )}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="absolute bottom-3 left-0 right-0 flex flex-wrap items-center justify-center gap-2 px-3 z-10">
                {hasTorchCapability && (
                  <button
                    onClick={toggleTorch}
                    className={`p-2.5 rounded-full border shadow-lg backdrop-blur-md transition ${
                      torchOn
                        ? 'bg-amber-500 text-white border-amber-400'
                        : 'bg-black/50 text-slate-200 border-white/20 hover:bg-black/70'
                    }`}
                    title={torchOn ? pickLang('ফ্ল্যাশলাইট বন্ধ', 'Turn Off Flashlight') : pickLang('ফ্ল্যাশলাইট চালু', 'Turn On Flashlight')}
                  >
                    {torchOn ? <Zap className="w-4 h-4" /> : <ZapOff className="w-4 h-4" />}
                  </button>
                )}

                <button
                  onClick={toggleCameraFacing}
                  className="px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 backdrop-blur-md text-xs font-medium flex items-center gap-1.5 shadow transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    {facingMode === 'environment'
                      ? pickLang('ব্যাক ক্যামেরা', 'Rear Camera')
                      : pickLang('ফ্রন্ট ক্যামেরা', 'Front Camera')}
                  </span>
                </button>

                <label className="px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/80 text-slate-200 border border-white/20 backdrop-blur-md text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow transition">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{pickLang('ছবি ফাইল', 'Image File')}</span>
                  <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </label>

                <button
                  onClick={() => setIsManualInputOpen(true)}
                  className="px-3 py-1.5 rounded-full bg-indigo-600/80 hover:bg-indigo-600 text-white border border-indigo-400/30 backdrop-blur-md text-xs font-medium flex items-center gap-1.5 shadow transition"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>{pickLang('ম্যানুয়াল কোড', 'Manual Code')}</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Latest Scan Result */}
        {latestScanResult && (
          <div
            className={`border-t p-4 transition-all ${
              latestScanResult.status === 'PRESENT'
                ? 'bg-gradient-to-r from-emerald-950/90 via-emerald-900/60 to-slate-900 border-emerald-500/80'
                : latestScanResult.status === 'VERIFIED'
                ? 'bg-gradient-to-r from-teal-950/90 via-teal-900/60 to-slate-900 border-teal-500/80'
                : latestScanResult.status === 'LATE'
                ? 'bg-gradient-to-r from-amber-950/90 via-amber-900/60 to-slate-900 border-amber-500/80'
                : latestScanResult.status === 'ALREADY_RECORDED'
                ? 'bg-gradient-to-r from-blue-950/90 via-blue-900/60 to-slate-900 border-blue-500/80'
                : 'bg-gradient-to-r from-rose-950/90 via-rose-900/60 to-slate-900 border-rose-500/80'
            }`}
          >
            {latestScanResult.status === 'REJECTED' || !latestScanResult.success ? (
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-xl bg-rose-900/60 border border-rose-500 flex items-center justify-center text-rose-400">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-white font-bold text-sm">
                      {latestScanResult.personName || pickLang('পরিচয় যাচাই করা যায়নি', 'Verification Failed')}
                    </h3>
                    <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-rose-500 text-white">
                      {pickLang('বাতিল', 'Rejected')}
                    </span>
                  </div>
                  <p className="text-xs text-rose-200 mt-0.5">{latestScanResult.message}</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    {latestScanResult.photoUrl ? (
                      <img
                        src={latestScanResult.photoUrl}
                        alt={latestScanResult.personName}
                        className="w-14 h-14 rounded-xl object-cover border-2 border-emerald-400 shadow-md"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-emerald-950 border-2 border-emerald-400 flex items-center justify-center text-emerald-200 font-bold text-lg shadow-md">
                        {latestScanResult.personName?.charAt(0) || '✓'}
                      </div>
                    )}
                    <span
                      className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-slate-900 flex items-center justify-center text-white text-[11px] font-extrabold shadow"
                      title={pickLang('যাচাইকৃত', 'Verified')}
                    >
                      ✓
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-white font-bold text-base leading-tight">
                        {latestScanResult.personName}
                      </h3>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                          latestScanResult.status === 'PRESENT'
                            ? 'bg-emerald-500 text-white'
                            : latestScanResult.status === 'VERIFIED'
                            ? 'bg-teal-500 text-white'
                            : latestScanResult.status === 'LATE'
                            ? 'bg-amber-500 text-slate-900'
                            : 'bg-blue-500 text-white'
                        }`}
                      >
                        {latestScanResult.status === 'PRESENT'
                          ? pickLang('উপস্থিত ✓', 'Present ✓')
                          : latestScanResult.status === 'VERIFIED'
                          ? pickLang('যাচাইকৃত ✓', 'Verified ✓')
                          : latestScanResult.status === 'LATE'
                          ? pickLang('বিলম্ব ✓', 'Late ✓')
                          : pickLang('ইতোমধ্যে উপস্থিত ✓', 'Already Recorded ✓')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-300 mt-0.5 flex-wrap">
                      <span className="font-medium text-emerald-300">{latestScanResult.roleTitle}</span>
                      <span>•</span>
                      <span>{latestScanResult.classOrDesignation}</span>
                      {latestScanResult.rollNo !== undefined && (
                        <>
                          <span>•</span>
                          <span className="font-semibold text-amber-300">
                            {pickLang('রোল:', 'Roll:')} {formatNumLoc(latestScanResult.rollNo)}
                          </span>
                        </>
                      )}
                      <span>•</span>
                      <span className="text-slate-400 font-mono text-[11px]">{latestScanResult.userId}</span>
                    </div>
                    <p className="text-xs text-slate-200 mt-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-emerald-400" />
                      <span>
                        {latestScanResult.status === 'VERIFIED'
                          ? pickLang('যাচাই সময়:', 'Verified at:')
                          : pickLang('প্রবেশের সময়:', 'Check-in:')}{' '}
                        {latestScanResult.timeIn}
                        {latestScanResult.message ? ` • ${latestScanResult.message}` : ''}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="hidden sm:flex flex-col items-end flex-shrink-0">
                  <span className="text-[11px] text-slate-400">{pickLang('স্থিতি', 'Status')}</span>
                  <span className="text-sm font-bold text-emerald-400">
                    {latestScanResult.status === 'PRESENT'
                      ? pickLang('নিয়মিত উপস্থিত ✓', 'On Time ✓')
                      : latestScanResult.status === 'VERIFIED'
                      ? pickLang('পরিচয় বৈধ ✓', 'Valid Identity ✓')
                      : latestScanResult.status === 'LATE'
                      ? pickLang('দেরিতে উপস্থিতি ✓', 'Late ✓')
                      : pickLang('উপস্থিতি সংরক্ষিত ✓', 'Saved ✓')}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Recent Scans Sheet */}
        {scanHistory.length > 0 && (
          <div className="bg-slate-900 border-t border-slate-800 px-4 py-2.5 max-h-36 overflow-y-auto">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                <History className="w-3.5 h-3.5" /> {pickLang('সাম্প্রতিক স্ক্যান তালিকা', 'Recent Scan History')}
              </span>
              <span className="text-[10px] text-slate-500">
                {pickLang('স্বয়ংক্রিয়ভাবে সংরক্ষিত', 'Auto-saved')}
              </span>
            </div>
            <div className="space-y-1">
              {scanHistory.slice(0, 5).map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs py-1 px-2 rounded bg-slate-800/60 hover:bg-slate-800"
                >
                  <div className="flex items-center space-x-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        item.status === 'PRESENT'
                          ? 'bg-emerald-400'
                          : item.status === 'LATE'
                          ? 'bg-amber-400'
                          : item.status === 'ALREADY_RECORDED'
                          ? 'bg-blue-400'
                          : 'bg-rose-400'
                      }`}
                    />
                    <span className="text-slate-200 font-medium">{item.personName}</span>
                    <span className="text-slate-400 text-[11px]">({item.classOrDesignation})</span>
                  </div>
                  <div className="flex items-center space-x-2 text-[11px]">
                    <span
                      className={
                        item.status === 'PRESENT'
                          ? 'text-emerald-400 font-semibold'
                          : item.status === 'LATE'
                          ? 'text-amber-400 font-semibold'
                          : 'text-slate-400'
                      }
                    >
                      {item.status === 'PRESENT'
                        ? pickLang('উপস্থিত', 'Present')
                        : item.status === 'LATE'
                        ? pickLang('বিলম্ব', 'Late')
                        : item.status === 'ALREADY_RECORDED'
                        ? pickLang('পূর্বে প্রদত্ত', 'Already Marked')
                        : pickLang('বাতিল', 'Rejected')}
                    </span>
                    <span className="text-slate-400">{localizeDigits(item.timeIn || '', language)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Manual Code Input Modal */}
        {isManualInputOpen && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-sm p-5 shadow-2xl text-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center space-x-2">
                  <QrCode className="w-5 h-5 text-emerald-400" />
                  <h3 className="font-bold text-sm text-white">
                    {pickLang('ম্যানুয়াল কিউআর কোড এন্ট্রি', 'Manual QR Code Entry')}
                  </h3>
                </div>
                <button
                  onClick={() => setIsManualInputOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="py-3 space-y-2">
                <p className="text-xs text-slate-300">
                  {pickLang(
                    'কিউআর কোডের স্ট্রিং অথবা আইডি লিখুন বা পেস্ট করুন:',
                    'Paste or enter the QR string or user ID:'
                  )}
                </p>
                <textarea
                  rows={2}
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder={pickLang('কিউআর কোড স্ট্রিং বা আইডি লিখুন...', 'CCS-ATT:v1:... or user ID')}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs font-mono text-emerald-300 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setManualCode('CCS-ATT:v1:student:s-1794240897369:tok_cbcd2a2c0ccd2aea:5d4bcbe79feb6945')
                    }
                    className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 rounded border border-slate-700 font-mono"
                  >
                    s-1794240897369
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualCode('s-1')}
                    className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 rounded border border-slate-700 font-mono"
                  >
                    s-1
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualCode('t-1')}
                    className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 rounded border border-slate-700 font-mono"
                  >
                    t-1
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsManualInputOpen(false)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={!manualCode.trim() || isProcessing}
                  onClick={() => {
                    const code = manualCode.trim();
                    if (code) {
                      setIsManualInputOpen(false);
                      setManualCode('');
                      handleDecodedQR(code);
                    }
                  }}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{pickLang('যাচাই ও গ্রহণ', 'Verify & Mark')}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
