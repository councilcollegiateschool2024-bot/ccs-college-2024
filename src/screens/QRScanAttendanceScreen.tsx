import React, { useState, useEffect, useRef, useCallback } from 'react';
import jsQR from 'jsqr';
import { useSchool } from '../context/SchoolContext';
import { QRAttendanceService } from '../services/qrAttendanceService';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  getDesignationLocalized,
  localizeServerMessage,
} from '../data/translations';
import {
  localizeDigits,
  formatTime12HourLocalized,
  calculateDistanceMeters,
  SCHOOL_COORDINATES,
} from '../utils/dateUtils';
import {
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
  MapPin,
  Search,
  X,
  ShieldCheck,
} from 'lucide-react';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface QRScanAttendanceScreenProps {
  onOpenQRManagement?: () => void;
  onBack?: () => void;
}

interface ScanRecordDisplay {
  id: string;
  userType: 'student' | 'teacher' | 'staff';
  userId: string;
  name: string;
  nameBangla?: string;
  nameEnglish?: string;
  className?: string;
  section?: string;
  rollNo?: number;
  academicYear?: string;
  designation?: string;
  roleOrClass: string;
  idNumber: string;
  timeIn: string;
  status: 'PRESENT' | 'LATE' | 'ALREADY_RECORDED' | 'VERIFIED' | 'REJECTED';
  photoUrl?: string;
  timestamp: string;
  message?: string;
}

export const QRScanAttendanceScreen: React.FC<QRScanAttendanceScreenProps> = ({
  onOpenQRManagement,
  onBack,
}) => {
  const {
    schoolInfo,
    campusConfig,
    schedule,
    scanQRAttendance,
    verifyQRProfile,
    studentAttendance,
    teacherAttendance,
    staffAttendance,
    language,
    pickLang,
    formatNumLoc,
    t,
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

  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualCodeInput, setManualCodeInput] = useState('');
  const [scanMode, setScanMode] = useState<'attendance' | 'verify'>('attendance');

  const [isCooldown, setIsCooldown] = useState(false);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [latestScan, setLatestScan] = useState<ScanRecordDisplay | null>(null);
  const [recentScans, setRecentScans] = useState<ScanRecordDisplay[]>([]);

  const [logFilter, setLogFilter] = useState<'all' | 'students' | 'teachers'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const [gpsCoords, setGpsCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        () => {},
        { enableHighAccuracy: true, timeout: 6000 }
      );
    }
  }, []);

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

  const timeLocale = language === 'bn' ? 'bn-BD' : 'en-US';

  const handleDecodedQR = useCallback(
    async (qrString: string) => {
      if (isCooldown || isProcessing) return;

      setIsProcessing(true);
      setIsCooldown(true);
      setLatestScan(null);

      try {
        const result: any =
          scanMode === 'verify'
            ? await verifyQRProfile(qrString)
            : await scanQRAttendance(qrString, gpsCoords || undefined);

        if (!result.success || !result.person) {
          if (soundEnabled) QRAttendanceService.playErrorSound();
          const localizedErrMsg = result.message
            ? localizeServerMessage(result.message, language)
            : pickLang(
                'শিক্ষার্থী বা কর্মীকে ডাটাবেসে পাওয়া যায়নি। পরিচয় যাচাই করা যায়নি।',
                'Person not found in database. Identity verification failed.'
              );
          setLatestScan({
            id: `${Date.now()}`,
            userType: 'student',
            userId: '',
            name: localizedErrMsg,
            nameBangla: 'পরিচয় যাচাই করা যায়নি',
            nameEnglish: 'Identity Verification Failed',
            roleOrClass: pickLang('পরিচয় যাচাই ব্যর্থ', 'Verification Failed'),
            idNumber: pickLang('অনিবন্ধিত', 'Unregistered'),
            timeIn: '--:--',
            status: 'REJECTED',
            timestamp: new Date().toLocaleTimeString(timeLocale),
            message: localizedErrMsg,
          });
          return;
        }

        const person = result.person;
        const pType: 'student' | 'teacher' | 'staff' =
          person.type || (result.record?.userType as any) || 'student';
        const statusUpper = (
          scanMode === 'verify'
            ? 'VERIFIED'
            : result.alreadyMarked
            ? 'ALREADY_RECORDED'
            : String(result.status || 'PRESENT').toUpperCase()
        ) as ScanRecordDisplay['status'];
        const resolvedClassId = person.classId || result.record?.classId || '';
        const resolvedSection = person.section || result.record?.section || 'A';

        const formattedScan: ScanRecordDisplay = {
          id: `${Date.now()}-${Math.random()}`,
          userType: pType,
          userId: person.id,
          name: pickLang(person.nameBangla || person.name || 'ব্যবহারকারী', person.nameEnglish || person.name || 'User'),
          nameBangla: person.nameBangla,
          nameEnglish: person.nameEnglish || '',
          className: resolvedClassId,
          section: resolvedSection,
          rollNo: person.rollNo ?? result.record?.rollNo,
          academicYear: person.academicYear || result.record?.academicYear || '2026',
          designation: person.designation || '',
          roleOrClass:
            pType === 'teacher' || pType === 'staff'
              ? getDesignationLocalized(person.designation || (pType === 'staff' ? 'কর্মচারী' : 'শিক্ষক'), language)
              : `${getClassNameLocalized(resolvedClassId, language)} • ${getSectionNameLocalized(resolvedSection, language)}`,
          idNumber:
            pType === 'teacher' || pType === 'staff'
              ? person.employeeId || person.id
              : pickLang(
                  `রোল: ${localizeDigits(person.rollNo ?? '—', 'bn')} (আইডি: ${person.id})`,
                  `Roll: ${person.rollNo ?? '—'} (ID: ${person.id})`
                ),
          timeIn:
            result.timeIn ||
            result.record?.timeIn ||
            new Date().toLocaleTimeString(timeLocale, { hour: '2-digit', minute: '2-digit' }),
          status: statusUpper,
          photoUrl: person.photoUrl || result.record?.photoUrl,
          timestamp: new Date().toLocaleTimeString(timeLocale),
          message: result.message ? localizeServerMessage(result.message, language) : undefined,
        };

        setLatestScan(formattedScan);
        setRecentScans((prev) => [formattedScan, ...prev.slice(0, 49)]);

        if (soundEnabled) {
          if (statusUpper === 'PRESENT' || statusUpper === 'LATE' || statusUpper === 'VERIFIED') {
            QRAttendanceService.playSuccessSound();
          } else if (statusUpper === 'ALREADY_RECORDED' || result.alreadyMarked) {
            QRAttendanceService.playAlreadyMarkedSound();
          } else {
            QRAttendanceService.playErrorSound();
          }
        }
      } catch (err: any) {
        if (soundEnabled) QRAttendanceService.playErrorSound();
        setLatestScan({
          id: `${Date.now()}`,
          userType: 'student',
          userId: '',
          name: pickLang('পরিচয় যাচাই করা যায়নি। হাজিরা নেওয়া হয়নি।', 'Identity not verified. Attendance not marked.'),
          nameBangla: 'ত্রুটিযুক্ত কিউআর',
          nameEnglish: 'Invalid QR Code',
          roleOrClass: pickLang('অকার্যকর কোড', 'Invalid Code'),
          idNumber: '—',
          timeIn: '--:--',
          status: 'REJECTED',
          timestamp: new Date().toLocaleTimeString(timeLocale),
          message: err?.message
            ? localizeServerMessage(err.message, language)
            : pickLang('স্ক্যান প্রক্রিয়াকরণে ত্রুটি ঘটেছে।', 'Error processing QR scan.'),
        });
      } finally {
        setIsProcessing(false);

        let remaining = 2;
        setCooldownRemaining(remaining);
        const timer = setInterval(() => {
          remaining -= 1;
          if (remaining <= 0) {
            clearInterval(timer);
            setCooldownRemaining(0);
            setIsCooldown(false);
          } else {
            setCooldownRemaining(remaining);
          }
        }, 1000);
      }
    },
    [isCooldown, isProcessing, scanMode, scanQRAttendance, verifyQRProfile, gpsCoords, soundEnabled, language, pickLang, timeLocale]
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

      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imgData.data, imgData.width, imgData.height, {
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
          'এই ব্রাউজার বা ডিভাইসে ক্যামেরা API সমর্থিত নয়। অনুগ্রহ করে ফাইল আপলোড বা ম্যানুয়াল কোড এন্ট্রি ব্যবহার করুন।',
          'Camera API is not supported on this browser or device. Please use image upload or manual code entry.'
        )
      );
      return;
    }

    const fallbackConstraints: MediaStreamConstraints[] = [
      {
        audio: false,
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      },
      { audio: false, video: { facingMode: facingMode } },
      { audio: false, video: true },
    ];

    let acquiredStream: MediaStream | null = null;
    let lastErr: any = null;

    for (const constraints of fallbackConstraints) {
      try {
        acquiredStream = await navigator.mediaDevices.getUserMedia(constraints);
        if (acquiredStream) break;
      } catch (err: any) {
        lastErr = err;
      }
    }

    if (!acquiredStream) {
      let msg = pickLang('ক্যামেরা চালু করা সম্ভব হয়নি।', 'Failed to start camera.');
      if (lastErr?.name === 'NotAllowedError' || lastErr?.name === 'PermissionDeniedError') {
        msg = pickLang(
          'ক্যামেরা ব্যবহারের অনুমতি দেওয়া হয়নি। অনুগ্রহ করে ব্রাউজারের সাইট সেটিংসে গিয়ে ক্যামেরার অনুমতি দিন।',
          'Camera permission was denied. Please allow camera access in browser site settings.'
        );
      } else if (lastErr?.name === 'NotFoundError' || lastErr?.name === 'DevicesNotFoundError') {
        msg = pickLang(
          'কোনো সক্রিয় ক্যামেরা ডিভাইস পাওয়া যায়নি। অনুগ্রহ করে ক্যামেরার সংযোগ পরীক্ষা করুন।',
          'No active camera device found. Please check your camera connection.'
        );
      } else if (lastErr?.name === 'NotReadableError' || lastErr?.name === 'TrackStartError') {
        msg = pickLang(
          'ক্যামেরাটি অন্য কোনো অ্যাপ্লিকেশনে ব্যবহৃত হচ্ছে। অন্য অ্যাপ বন্ধ করে পুনরায় চেষ্টা করুন।',
          'Camera is in use by another application. Close other apps and try again.'
        );
      } else if (lastErr?.name === 'SecurityError') {
        msg = pickLang(
          'ক্যামেরা অ্যাক্সেস সিকিউরিটি পলিসি দ্বারা নিষিদ্ধ।',
          'Camera access blocked by browser security policy.'
        );
      } else if (lastErr?.message) {
        msg = pickLang(`ক্যামেরা ত্রুটি: ${lastErr.message}`, `Camera error: ${lastErr.message}`);
      }
      setCameraError(msg);
      return;
    }

    streamRef.current = acquiredStream;

    if (videoRef.current) {
      const video = videoRef.current;
      video.srcObject = acquiredStream;
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('playsinline', 'true');
      video.setAttribute('webkit-playsinline', 'true');

      await new Promise<void>((resolve) => {
        if (video.readyState >= 1) resolve();
        else video.onloadedmetadata = () => resolve();
      });

      try {
        await video.play();
      } catch (pErr) {
        console.warn('Video auto-play interrupted:', pErr);
      }
    }

    const videoTrack = acquiredStream.getVideoTracks()[0];
    if (videoTrack) {
      const capabilities: any = videoTrack.getCapabilities?.() || {};
      setHasTorchCapability(Boolean(capabilities.torch));
    }

    animFrameIdRef.current = requestAnimationFrame(scanLoop);
  }, [facingMode, stopCamera, pickLang, scanLoop]);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const videoTrack = streamRef.current.getVideoTracks()[0];
    if (videoTrack) {
      try {
        const next = !torchOn;
        await (videoTrack as any).applyConstraints({ advanced: [{ torch: next }] });
        setTorchOn(next);
      } catch (err) {
        console.warn('Torch toggle error', err);
      }
    }
  };

  const switchCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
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
          setLatestScan({
            id: `${Date.now()}`,
            userType: 'student',
            userId: '',
            name: pickLang('ছবিতে কোনো বৈধ কিউআর কোড পাওয়া যায়নি।', 'No valid QR code found in the uploaded image.'),
            nameBangla: 'কিউআর কোড শনাক্ত হয়নি',
            nameEnglish: 'No QR Detected',
            roleOrClass: pickLang('অকার্যকর ছবি', 'Invalid Image'),
            idNumber: '—',
            timeIn: '--:--',
            status: 'REJECTED',
            timestamp: new Date().toLocaleTimeString(timeLocale),
            message: pickLang('ছবিতে কোনো কিউআর কোড পাওয়া যায়নি।', 'No QR code detected in the selected image.'),
          });
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const todayStudentScans = studentAttendance.filter(
    (a) => a.date === todayStr && (a.verifiedBy === 'qr_scan' || a.verifiedBy === 'qr_gps')
  );
  const todayTeacherScans = teacherAttendance.filter(
    (a) => a.date === todayStr && (a.verifiedBy === 'qr_scan' || a.verifiedBy === 'qr_gps')
  );
  const todayStaffScans = (staffAttendance || []).filter(
    (a) => a.date === todayStr && (a.verifiedBy === 'qr_scan' || a.verifiedBy === 'qr_gps')
  );

  const totalScannedToday = todayStudentScans.length + todayTeacherScans.length + todayStaffScans.length;
  const presentCount =
    todayStudentScans.filter((s) => s.status === 'present').length +
    todayTeacherScans.filter((t) => t.status === 'present').length +
    todayStaffScans.filter((st) => st.status === 'present').length;
  const lateCount =
    todayStudentScans.filter((s) => s.status === 'late').length +
    todayTeacherScans.filter((t) => t.status === 'late').length +
    todayStaffScans.filter((st) => st.status === 'late').length;

  const filteredRecent = recentScans.filter((item) => {
    if (logFilter === 'students' && item.userType !== 'student') return false;
    if (logFilter === 'teachers' && item.userType !== 'teacher' && item.userType !== 'staff') return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.roleOrClass.toLowerCase().includes(q) ||
        item.idNumber.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const schoolDisplayName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);
  const campusRadiusMeters = campusConfig?.radiusMeters || 1000;
  const liveDistanceMeters = gpsCoords
    ? calculateDistanceMeters(
        gpsCoords.latitude,
        gpsCoords.longitude,
        campusConfig?.latitude || SCHOOL_COORDINATES.latitude,
        campusConfig?.longitude || SCHOOL_COORDINATES.longitude
      )
    : null;
  const schedEntry = schedule?.openingTime || '08:00';
  const schedLate = schedule?.studentLateCutoff || '08:10';
  const schedClosing = schedule?.studentAttendanceDeadline || '08:30';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-['Hind_Siliguri',sans-serif]">
      <canvas ref={canvasRef} className="hidden" />

      {/* Top Bar */}
      <header className="bg-slate-900 border-b border-slate-800 px-4 py-3 sticky top-0 z-30 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <SubPageBackButton onBack={onBack} tone="dark" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-white flex items-center gap-1.5">
                <QrCode className="w-5 h-5 text-emerald-400" />
                <span>{pickLang('কিউআর কোড স্ক্যান হাজিরা টার্মিনাল', 'QR Code Attendance Scanner Terminal')}</span>
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                {pickLang('সক্রিয়', 'Active')}
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              {schoolDisplayName} ({localizeDigits(schoolInfo.schoolCode, language)}) •{' '}
              {pickLang('স্বয়ংক্রিয় উপস্থিতি যাচাইকরণ', 'Automated Attendance Verification')}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <div className="hidden md:flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs">
            <Clock className="w-4 h-4 text-emerald-400" />
            <span className="font-mono text-emerald-300 font-semibold">
              {currentTime.toLocaleTimeString(timeLocale, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
            <span className="text-slate-400 text-[11px]">
              ({currentTime.toLocaleDateString(timeLocale, { day: 'numeric', month: 'short', year: 'numeric' })})
            </span>
          </div>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`p-2 rounded-lg border text-xs transition ${
              soundEnabled
                ? 'bg-emerald-950/60 text-emerald-400 border-emerald-700/60'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
            title={soundEnabled ? pickLang('সাউন্ড সক্রিয়', 'Sound Enabled') : pickLang('সাউন্ড বন্ধ', 'Sound Muted')}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {onOpenQRManagement && (
            <button
              onClick={onOpenQRManagement}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow transition"
            >
              <QrCode className="w-4 h-4" />
              <span className="hidden sm:inline">{pickLang('কিউআর ব্যবস্থাপনা', 'QR Management')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Grid Content */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 flex flex-col space-y-4">
          {/* Scan Mode Switcher */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-2 flex items-center gap-2 text-xs">
            <button
              type="button"
              data-testid="qr-mode-attendance"
              onClick={() => setScanMode('attendance')}
              className={`flex-1 py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                scanMode === 'attendance'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{pickLang('হাজিরা মার্ক মোড', 'Mark Attendance Mode')}</span>
            </button>
            <button
              type="button"
              data-testid="qr-mode-verify"
              onClick={() => setScanMode('verify')}
              className={`flex-1 py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                scanMode === 'verify'
                  ? 'bg-teal-600 text-white shadow'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{pickLang('প্রোফাইল যাচাই মোড (২৪/৭)', 'Verify Profile Mode (24/7)')}</span>
            </button>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center space-x-2">
              <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-semibold border border-blue-500/30">
                {pickLang('সময়সূচি', 'Schedule')}
              </span>
              <span className="text-slate-300">
                {pickLang(
                  `প্রবেশ: ${formatTime12HourLocalized(schedEntry, 'bn')} • লেট কাটঅফ: ${formatTime12HourLocalized(
                    schedLate,
                    'bn'
                  )} • শেষ সময়: ${formatTime12HourLocalized(schedClosing, 'bn')}`,
                  `Entry: ${formatTime12HourLocalized(schedEntry, 'en')} • Late Cutoff: ${formatTime12HourLocalized(
                    schedLate,
                    'en'
                  )} • Closing: ${formatTime12HourLocalized(schedClosing, 'en')}`
                )}
              </span>
            </div>
            <div
              className={`text-[11px] flex items-center gap-1 font-medium ${
                liveDistanceMeters !== null && liveDistanceMeters > campusRadiusMeters
                  ? 'text-rose-400'
                  : 'text-emerald-400'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {liveDistanceMeters !== null
                  ? pickLang(
                      `রানীশংকৈল ক্যাম্পাস • ${formatNumLoc(liveDistanceMeters)}মি. / ${formatNumLoc(campusRadiusMeters)}মি.`,
                      `Ranisankail Campus • ${liveDistanceMeters}m / ${campusRadiusMeters}m`
                    )
                  : pickLang(
                      `রানীশংকৈল ক্যাম্পাস (${formatNumLoc(campusRadiusMeters)} মি.)`,
                      `Ranisankail Campus (${campusRadiusMeters}m)`
                    )}
              </span>
            </div>
          </div>

          <div className="relative bg-black rounded-2xl border border-slate-800 shadow-2xl overflow-hidden aspect-[4/3] sm:aspect-[16/10] flex items-center justify-center">
            {cameraError ? (
              <div className="p-6 text-center max-w-md">
                <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
                <p className="text-slate-200 text-sm mb-4">{cameraError}</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={startCamera}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-2 shadow"
                  >
                    <RefreshCw className="w-4 h-4" />
                    {pickLang('পুনরায় ক্যামেরা চালু করুন', 'Restart Camera')}
                  </button>
                  <label className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-2 cursor-pointer border border-slate-700 shadow">
                    <Upload className="w-4 h-4" />
                    {pickLang('কিউআর ছবি আপলোড', 'Upload QR Image')}
                    <input type="file" accept="image/*" onChange={handleUploadFile} className="hidden" />
                  </label>
                  <button
                    onClick={() => setIsManualModalOpen(true)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg flex items-center gap-2 shadow"
                  >
                    <QrCode className="w-4 h-4" />
                    {pickLang('ম্যানুয়াল কোড এন্ট্রি', 'Manual Code Entry')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />

                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="relative w-64 h-64 sm:w-72 sm:h-72 border-2 border-emerald-400/80 rounded-2xl shadow-[0_0_25px_rgba(16,185,129,0.35)] flex items-center justify-center">
                    <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-emerald-400 rounded-tl-xl -mt-1 -ml-1" />
                    <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-emerald-400 rounded-tr-xl -mt-1 -mr-1" />
                    <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-emerald-400 rounded-bl-xl -mb-1 -ml-1" />
                    <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-emerald-400 rounded-br-xl -mb-1 -mr-1" />

                    {!isCooldown && (
                      <div className="absolute inset-x-2 top-2 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_10px_#10b981] animate-pulse" />
                    )}

                    {isCooldown && (
                      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center p-4 text-center">
                        <CheckCircle2 className="w-12 h-12 text-emerald-400 mb-2 animate-bounce" />
                        <h4 className="text-white text-sm font-bold">
                          {pickLang('স্ক্যান সম্পন্ন হয়েছে!', 'Scan Processed!')}
                        </h4>
                        <p className="text-xs text-emerald-300 mt-1">
                          {pickLang(
                            `পরবর্তী স্ক্যানের জন্য প্রস্তুত (${formatNumLoc(cooldownRemaining)} সে.)...`,
                            `Ready for next scan (${cooldownRemaining}s)...`
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="absolute bottom-3 inset-x-0 flex flex-wrap items-center justify-center gap-2 px-3 z-10">
                  {hasTorchCapability && (
                    <button
                      onClick={toggleTorch}
                      className={`p-2.5 rounded-full border shadow-xl backdrop-blur-md transition ${
                        torchOn
                          ? 'bg-amber-500 text-white border-amber-400'
                          : 'bg-black/60 text-slate-200 border-white/20 hover:bg-black/80'
                      }`}
                      title={torchOn ? pickLang('ফ্ল্যাশলাইট বন্ধ', 'Turn Flashlight Off') : pickLang('ফ্ল্যাশলাইট চালু', 'Turn Flashlight On')}
                    >
                      {torchOn ? <Zap className="w-4 h-4" /> : <ZapOff className="w-4 h-4" />}
                    </button>
                  )}

                  <button
                    onClick={switchCamera}
                    className="px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 backdrop-blur-md text-xs font-semibold flex items-center gap-1.5 shadow-xl transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {facingMode === 'environment'
                        ? pickLang('ব্যাক ক্যামেরা', 'Back Camera')
                        : pickLang('ফ্রন্ট ক্যামেরা', 'Front Camera')}
                    </span>
                  </button>

                  <label className="px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/80 text-slate-200 border border-white/20 backdrop-blur-md text-xs font-semibold flex items-center gap-1.5 shadow-xl cursor-pointer transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{pickLang('ছবি আপলোড', 'Upload Image')}</span>
                    <input type="file" accept="image/*" onChange={handleUploadFile} className="hidden" />
                  </label>

                  <button
                    onClick={() => setIsManualModalOpen(true)}
                    className="px-3 py-1.5 rounded-full bg-indigo-600/80 hover:bg-indigo-600 text-white border border-indigo-400/30 backdrop-blur-md text-xs font-semibold flex items-center gap-1.5 shadow-xl transition"
                    title={pickLang('ম্যানুয়াল কোড লিখুন বা পেস্ট করুন', 'Enter or paste QR code manually')}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>{pickLang('ম্যানুয়াল কোড', 'Manual Code')}</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {latestScan && (
            <div
              className={`rounded-2xl border p-4 sm:p-5 shadow-2xl transition-all ${
                latestScan.status === 'PRESENT'
                  ? 'bg-gradient-to-r from-emerald-950/90 via-emerald-900/60 to-slate-900 border-emerald-500/80 ring-1 ring-emerald-500/40'
                  : latestScan.status === 'VERIFIED'
                  ? 'bg-gradient-to-r from-teal-950/90 via-teal-900/60 to-slate-900 border-teal-500/80 ring-1 ring-teal-500/40'
                  : latestScan.status === 'LATE'
                  ? 'bg-gradient-to-r from-amber-950/90 via-amber-900/60 to-slate-900 border-amber-500/80 ring-1 ring-amber-500/40'
                  : latestScan.status === 'ALREADY_RECORDED'
                  ? 'bg-gradient-to-r from-blue-950/90 via-blue-900/60 to-slate-900 border-blue-500/80 ring-1 ring-blue-500/40'
                  : 'bg-gradient-to-r from-rose-950/90 via-rose-900/60 to-slate-900 border-rose-500/80 ring-1 ring-rose-500/40'
              }`}
            >
              {latestScan.status === 'REJECTED' ? (
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 rounded-2xl bg-rose-900/60 border-2 border-rose-500/60 flex items-center justify-center text-rose-400">
                    <AlertTriangle className="w-7 h-7" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-white text-base font-bold">
                        {pickLang('পরিচয় যাচাই ব্যর্থ', 'Identity Verification Failed')}
                      </h3>
                      <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-rose-500 text-white">
                        {pickLang('বাতিল', 'REJECTED')}
                      </span>
                    </div>
                    <p className="text-sm text-rose-200 mt-1 font-medium">
                      {latestScan.message ||
                        pickLang(
                          'ব্যবহারকারীকে ডাটাবেসে পাওয়া যায়নি। পরিচয় যাচাই করা যায়নি।',
                          'Person not found in database. Identity verification failed.'
                        )}
                    </p>
                    <p className="text-xs text-rose-300/80 mt-0.5">
                      {pickLang(
                        'হাজিরা গ্রহণ করা হয়নি। অনুগ্রহ করে বৈধ কিউআর কোড বা আইডি কার্ড স্ক্যান করুন।',
                        'No attendance was recorded. Please scan a valid QR code or ID card.'
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center space-x-4">
                    <div className="relative shrink-0">
                      {latestScan.photoUrl ? (
                        <img
                          src={latestScan.photoUrl}
                          alt={latestScan.name}
                          className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-400 shadow-lg"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-2xl bg-emerald-950 border-2 border-emerald-400 flex items-center justify-center text-2xl font-bold text-emerald-200 shadow-lg">
                          {latestScan.name.charAt(0)}
                        </div>
                      )}
                      <span
                        className="absolute -bottom-2 -right-2 w-7 h-7 rounded-full bg-emerald-500 border-2 border-slate-900 flex items-center justify-center text-white font-extrabold text-sm shadow-md"
                        title={pickLang('সফলভাবে যাচাইকৃত', 'Verified Successfully')}
                      >
                        ✓
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-white text-lg sm:text-xl font-extrabold tracking-tight">
                          {pickLang(latestScan.nameBangla || latestScan.name, latestScan.nameEnglish || latestScan.name)}
                        </h3>
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                            latestScan.status === 'PRESENT'
                              ? 'bg-emerald-500 text-white shadow'
                              : latestScan.status === 'VERIFIED'
                              ? 'bg-teal-500 text-white shadow'
                              : latestScan.status === 'LATE'
                              ? 'bg-amber-500 text-slate-950 shadow'
                              : 'bg-blue-500 text-white shadow'
                          }`}
                        >
                          {latestScan.status === 'PRESENT'
                            ? pickLang('উপস্থিত ✓', 'PRESENT ✓')
                            : latestScan.status === 'VERIFIED'
                            ? pickLang('যাচাইকৃত ✓', 'VERIFIED ✓')
                            : latestScan.status === 'LATE'
                            ? pickLang('লেট ✓', 'LATE ✓')
                            : pickLang('ইতোমধ্যে উপস্থিত ✓', 'ALREADY MARKED ✓')}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-200 pt-0.5">
                        <span className="font-semibold text-emerald-300">
                          {latestScan.userType === 'teacher'
                            ? pickLang('শিক্ষক', 'Teacher')
                            : latestScan.userType === 'staff'
                            ? pickLang('কর্মচারী', 'Staff')
                            : pickLang('শিক্ষার্থী', 'Student')}
                        </span>
                        {latestScan.userType === 'student' ? (
                          <>
                            <span>•</span>
                            <span>{latestScan.roleOrClass}</span>
                            {latestScan.rollNo !== undefined && (
                              <>
                                <span>•</span>
                                <span className="font-bold text-amber-300">
                                  {pickLang(`রোল: ${formatNumLoc(latestScan.rollNo)}`, `Roll: ${latestScan.rollNo}`)}
                                </span>
                              </>
                            )}
                            {latestScan.academicYear && (
                              <>
                                <span>•</span>
                                <span className="text-slate-400">
                                  {pickLang('সেশন:', 'Session:')} {localizeDigits(latestScan.academicYear, language)}
                                </span>
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            <span>•</span>
                            <span>
                              {getDesignationLocalized(
                                latestScan.designation || (latestScan.userType === 'staff' ? 'কর্মচারী' : 'শিক্ষক'),
                                language
                              )}
                            </span>
                          </>
                        )}
                        <span>•</span>
                        <span className="font-mono text-emerald-400 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-800/60">
                          {pickLang('আইডি:', 'ID:')} {latestScan.userId}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 pt-1">
                        <span className="flex items-center gap-1 font-medium text-emerald-200">
                          <Clock className="w-3.5 h-3.5 text-emerald-400" />
                          <span>
                            {latestScan.status === 'VERIFIED'
                              ? pickLang('যাচাইয়ের সময়:', 'Verified At:')
                              : pickLang('প্রবেশ:', 'Check-in:')}{' '}
                            {formatTime12HourLocalized(latestScan.timeIn, language)} ({pickLang('ঢাকা সময়', 'Dhaka Time')})
                          </span>
                        </span>
                        {latestScan.status === 'VERIFIED' ? (
                          <span className="text-teal-300 font-semibold">
                            • {pickLang('অফিশিয়াল প্রোফাইল সফলভাবে যাচাই হয়েছে ✓', 'Official profile verified ✓')}
                          </span>
                        ) : latestScan.status === 'ALREADY_RECORDED' ? (
                          <span className="text-blue-300 font-medium">
                            • {pickLang('আজকের উপস্থিতি ইতোমধ্যে সংরক্ষিত', "Today's attendance already recorded")}
                          </span>
                        ) : (
                          <span className="text-emerald-300 font-semibold">
                            • {pickLang('উপস্থিতি ডাটাবেসে সফলভাবে সংরক্ষিত হয়েছে ✓', 'Attendance saved to database ✓')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="hidden sm:flex flex-col items-end justify-center shrink-0 border-l border-white/10 pl-4">
                    <span className="text-xs text-slate-400 block">{pickLang('উপস্থিতির স্থিতি', 'Status')}</span>
                    <span className="text-base font-bold text-white flex items-center gap-1.5 mt-0.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                      {latestScan.status === 'PRESENT'
                        ? pickLang('নিয়মিত উপস্থিত', 'Present On Time')
                        : latestScan.status === 'VERIFIED'
                        ? pickLang('পরিচয় বৈধ', 'Valid Identity')
                        : latestScan.status === 'LATE'
                        ? pickLang('দেরিতে উপস্থিতি', 'Late Arrival')
                        : pickLang('হাজিরা সম্পন্ন', 'Completed')}
                    </span>
                    <span className="text-[11px] text-emerald-400/90 mt-1">{latestScan.timestamp}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 flex flex-col space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center shadow">
              <span className="text-xs text-slate-400 block">{pickLang('আজ মোট হাজিরা', 'Scanned Today')}</span>
              <span className="text-xl sm:text-2xl font-bold text-white mt-0.5 block">{formatNumLoc(totalScannedToday)}</span>
              <span className="text-[10px] text-slate-500">{pickLang('কিউআর স্ক্যান', 'QR Scans')}</span>
            </div>
            <div className="bg-emerald-950/30 border border-emerald-800/40 rounded-xl p-3 text-center shadow">
              <span className="text-xs text-emerald-400 block">{pickLang('সময়মতো উপস্থিত', 'On-Time Present')}</span>
              <span className="text-xl sm:text-2xl font-bold text-emerald-400 mt-0.5 block">{formatNumLoc(presentCount)}</span>
              <span className="text-[10px] text-emerald-500/80">
                {pickLang(`${formatTime12HourLocalized('08:10', 'bn')} এর পূর্বে`, `Before ${formatTime12HourLocalized('08:10', 'en')}`)}
              </span>
            </div>
            <div className="bg-amber-950/30 border border-amber-800/40 rounded-xl p-3 text-center shadow">
              <span className="text-xs text-amber-400 block">{pickLang('দেরিতে উপস্থিতি', 'Late Arrival')}</span>
              <span className="text-xl sm:text-2xl font-bold text-amber-400 mt-0.5 block">{formatNumLoc(lateCount)}</span>
              <span className="text-[10px] text-amber-500/80">
                {pickLang(`${formatTime12HourLocalized('08:10', 'bn')} এর পর`, `After ${formatTime12HourLocalized('08:10', 'en')}`)}
              </span>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex-1 flex flex-col shadow">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <History className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">{pickLang('আজকের লাইভ স্ক্যান লগ', "Today's Live Scan Log")}</h3>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                {pickLang(`${formatNumLoc(recentScans.length)} টি স্ক্যান`, `${recentScans.length} scans`)}
              </span>
            </div>

            <div className="pt-3 pb-2 space-y-2">
              <div className="flex items-center space-x-1.5 text-xs">
                <button
                  onClick={() => setLogFilter('all')}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    logFilter === 'all' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {pickLang('সকল', 'All')}
                </button>
                <button
                  onClick={() => setLogFilter('students')}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    logFilter === 'students' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {pickLang('শিক্ষার্থী', 'Students')} ({formatNumLoc(recentScans.filter((s) => s.userType === 'student').length)})
                </button>
                <button
                  onClick={() => setLogFilter('teachers')}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    logFilter === 'teachers' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {pickLang('শিক্ষক/কর্মী', 'Teachers/Staff')} ({formatNumLoc(recentScans.filter((s) => s.userType !== 'student').length)})
                </button>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder={pickLang('নাম বা রোল/আইডি খুঁজুন...', 'Search by name, roll or ID...')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 max-h-[380px] pr-1">
              {filteredRecent.length === 0 ? (
                <div className="h-44 flex flex-col items-center justify-center text-slate-500 text-xs text-center p-4">
                  <QrCode className="w-8 h-8 mb-2 opacity-30" />
                  <p>{pickLang('এখনও কোনো কিউআর কোড স্ক্যান করা হয়নি।', 'No QR codes scanned yet in this session.')}</p>
                  <p className="text-[11px] text-slate-600 mt-1">
                    {pickLang('ক্যামেরার সামনে আইডি কার্ডের কিউআর কোড ধরুন।', 'Hold the ID card QR code in front of the camera.')}
                  </p>
                </div>
              ) : (
                filteredRecent.map((scan) => (
                  <div
                    key={scan.id}
                    className="p-2.5 bg-slate-800/70 border border-slate-700/70 rounded-xl flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <div className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center font-bold text-slate-200 flex-shrink-0">
                        {scan.photoUrl ? (
                          <img src={scan.photoUrl} alt={scan.name} className="w-full h-full object-cover rounded-lg" />
                        ) : (
                          scan.name.charAt(0)
                        )}
                      </div>
                      <div className="overflow-hidden">
                        <div className="font-bold text-white truncate">{scan.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {scan.roleOrClass} • {scan.idNumber}
                        </div>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          scan.status === 'PRESENT'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : scan.status === 'VERIFIED'
                            ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                            : scan.status === 'LATE'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : scan.status === 'ALREADY_RECORDED'
                            ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {scan.status === 'PRESENT'
                          ? pickLang('উপস্থিত', 'Present')
                          : scan.status === 'VERIFIED'
                          ? pickLang('যাচাইকৃত', 'Verified')
                          : scan.status === 'LATE'
                          ? pickLang('লেট', 'Late')
                          : scan.status === 'ALREADY_RECORDED'
                          ? pickLang('পূর্ব রেকর্ড', 'Already Recorded')
                          : pickLang('বাতিল', 'Rejected')}
                      </span>
                      <span className="text-[11px] text-slate-400 block mt-1 font-mono">{scan.timeIn}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-5 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <QrCode className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-base text-white">
                  {pickLang('ম্যানুয়াল কিউআর কোড এন্ট্রি', 'Manual QR Code Entry')}
                </h3>
              </div>
              <button
                onClick={() => setIsManualModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3">
              <p className="text-xs text-slate-300">
                {pickLang(
                  'ক্যামেরা কাজ না করলে অথবা বারকোড/কিউআর রিডার দিয়ে স্ক্যান করা স্ট্রিং বা শিক্ষার্থীর আইডি সরাসরি পেস্ট করুন:',
                  'If camera is unavailable, paste the scanned QR string or student/teacher ID directly:'
                )}
              </p>

              <textarea
                rows={3}
                value={manualCodeInput}
                onChange={(e) => setManualCodeInput(e.target.value)}
                placeholder={pickLang(
                  'CCS-ATT:v1:student:s-1794240897369:... অথবা আইডি (যেমন: s-1794240897369)',
                  'CCS-ATT:v1:student:s-1794240897369:... or ID (e.g., s-1794240897369)'
                )}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs font-mono text-emerald-300 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />

              <div>
                <span className="text-[11px] text-slate-400 block mb-1">
                  {pickLang('দ্রুত পরীক্ষার জন্য ক্লিক করুন:', 'Quick test codes:')}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setManualCodeInput('CCS-ATT:v1:student:s-1794240897369:tok_cbcd2a2c0ccd2aea:5d4bcbe79feb6945')}
                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 rounded border border-slate-700 font-mono"
                  >
                    s-1794240897369 ({pickLang('পূর্ণ কিউআর', 'Full QR')})
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualCodeInput('s-1794240897369')}
                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 rounded border border-slate-700 font-mono"
                  >
                    s-1794240897369 ({pickLang('আইডি', 'ID')})
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualCodeInput('s-1')}
                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 rounded border border-slate-700 font-mono"
                  >
                    s-1 ({pickLang('মারুফ', 'Maruf')})
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualCodeInput('t-1')}
                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 rounded border border-slate-700 font-mono"
                  >
                    t-1 ({pickLang('প্রধান শিক্ষক', 'Headteacher')})
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualCodeInput('stf-1')}
                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 rounded border border-slate-700 font-mono"
                  >
                    stf-1 ({pickLang('কর্মচারী', 'Staff')})
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsManualModalOpen(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={!manualCodeInput.trim() || isProcessing}
                onClick={() => {
                  const code = manualCodeInput.trim();
                  if (code) {
                    setIsManualModalOpen(false);
                    setManualCodeInput('');
                    handleDecodedQR(code);
                  }
                }}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {scanMode === 'verify'
                    ? pickLang('প্রোফাইল যাচাই করুন', 'Verify Profile')
                    : pickLang('যাচাই ও হাজিরা গ্রহণ', 'Verify & Mark Attendance')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
