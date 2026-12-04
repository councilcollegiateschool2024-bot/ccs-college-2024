import React, { useState, useEffect, useRef } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { BiometricService } from '../../services/biometricService';
import { calculateDistanceMeters, getDhakaNow } from '../../utils/dateUtils';
import { Student, Teacher } from '../../types';
import {
  Camera,
  MapPin,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  ShieldAlert,
  UserCheck,
  Clock,
  Navigation,
  ExternalLink,
} from 'lucide-react';

interface AttendanceScannerModalProps {
  person: Student | Teacher;
  personType: 'student' | 'teacher';
  onClose: () => void;
  onSuccess: (status: 'present' | 'late', message: string) => void;
}

export const AttendanceScannerModal: React.FC<AttendanceScannerModalProps> = ({
  person,
  personType,
  onClose,
  onSuccess,
}) => {
  const {
    campusConfig,
    recordVerifiedAttendance,
    faceEnrollments,
    currentRole,
  } = useSchool();

  const isTeacher = personType === 'teacher';
  const personName = isTeacher ? (person as Teacher).nameEnglish : (person as Student).nameBangla;
  const personClass = !isTeacher ? (person as Student).classId : undefined;
  const personSection = !isTeacher ? (person as Student).section : undefined;
  const personGroup = !isTeacher ? (person as Student).group : undefined;
  const personRoll = !isTeacher ? (person as Student).rollNo : undefined;

  // Check enrollment
  const enrollment = faceEnrollments.find((e) => e.personId === person.id);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // GPS State
  const [gpsStatus, setGpsStatus] = useState<'locating' | 'valid' | 'out_of_bounds' | 'error'>('locating');
  const [deviceCoords, setDeviceCoords] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null);
  const [distanceMeters, setDistanceMeters] = useState<number | null>(null);
  const [gpsErrorMessage, setGpsErrorMessage] = useState<string | null>(null);

  // Camera & Face State
  const [cameraStatus, setCameraStatus] = useState<'initializing' | 'active' | 'error'>('initializing');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [livenessStatus, setLivenessStatus] = useState<{ isLive: boolean; message: string }>({
    isLive: false,
    message: 'ক্যামেরার সামনে সোজা তাকান...',
  });
  const [matchScore, setMatchScore] = useState<number | null>(null);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  // Headteacher Override
  const isHeadteacher = currentRole === 'headteacher' || currentRole === 'assistant_headteacher';
  const [useOverride, setUseOverride] = useState<boolean>(false);
  const [overrideReason, setOverrideReason] = useState<string>('');

  // 1. Check GPS Geofencing (0 to 100 meters)
  const verifyLocation = () => {
    setGpsStatus('locating');
    setGpsErrorMessage(null);

    if (!navigator.geolocation) {
      setGpsStatus('error');
      setGpsErrorMessage('আপনার ডিভাইসে জিপিএস লোকেশন সমর্থিত নয়।');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setDeviceCoords({ latitude, longitude, accuracy });

        const dist = calculateDistanceMeters(
          latitude,
          longitude,
          campusConfig.latitude,
          campusConfig.longitude
        );
        setDistanceMeters(dist);

        const radius = campusConfig.radiusMeters || 100;
        if (dist <= radius) {
          setGpsStatus('valid');
        } else {
          setGpsStatus('out_of_bounds');
        }
      },
      (err) => {
        console.warn('GPS location error:', err);
        // If testing on desktop without physical GPS hardware or browser permission issue
        // Check if headteacher
        setGpsStatus('error');
        setGpsErrorMessage(
          err.code === 1
            ? 'লোকেশন পারমিশন দেওয়া হয়নি। ব্রাউজারে লোকেশন অনুমতি প্রদান করুন।'
            : 'জিপিএস সংকেত পাওয়া যায়নি। নেটওয়ার্ক বা ডিভাইস লোকেশন অন করুন।'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    verifyLocation();
  }, []);

  // 2. Initialize Camera
  useEffect(() => {
    let isMounted = true;
    const initCam = async () => {
      if (!videoRef.current) return;
      try {
        const stream = await BiometricService.startCamera(videoRef.current);
        if (isMounted) {
          streamRef.current = stream;
          setCameraStatus('active');
        }
      } catch (err: any) {
        if (isMounted) {
          setCameraStatus('error');
          setCameraError(err.message || 'ক্যামেরা চালু করা যায়নি।');
        }
      }
    };

    initCam();

    return () => {
      isMounted = false;
      BiometricService.stopCamera(streamRef.current);
    };
  }, []);

  // 3. Continuous Face Frame Extraction & Match Check
  useEffect(() => {
    if (cameraStatus !== 'active' || !videoRef.current || !enrollment) return;

    const interval = setInterval(async () => {
      if (!videoRef.current || videoRef.current.paused || videoRef.current.ended) return;

      const descriptorObj = BiometricService.extractDescriptor(videoRef.current);
      if (descriptorObj && enrollment.faceDescriptor) {
        const sim = BiometricService.calculateCosineSimilarity(
          descriptorObj.descriptor,
          enrollment.faceDescriptor
        );
        const score = Math.round(sim * 100);
        setMatchScore(score);

        if (score >= 65) {
          setLivenessStatus({
            isLive: true,
            message: `ফেস বায়োমেট্রিক সনাক্ত হয়েছে (সাদৃশ্য: ${score}%)`,
          });
        } else {
          setLivenessStatus({
            isLive: false,
            message: `ফেস বায়োমেট্রিক মেলেনি (সাদৃশ্য: ${score}% - ন্যূনতম ৬৫% প্রয়োজন)`,
          });
        }
      }
    }, 600);

    return () => clearInterval(interval);
  }, [cameraStatus, enrollment]);

  // 4. Handle Final Attendance Submission
  const handleConfirmAttendance = async () => {
    if (!enrollment && !useOverride) {
      setSubmissionError('শিক্ষার্থীর ফেস বায়োমেট্রিক পূর্বে নিবন্ধিত করা হয়নি। অনুগ্রহ করে প্রথমে ফেস রেজিস্ট্রেশন করুন।');
      return;
    }

    if (gpsStatus === 'out_of_bounds' && !useOverride) {
      setSubmissionError(`ক্যাম্পাসের ১০০ মিটারের সীমার বাইরে অবস্থান করছেন (দূরত্ব: ${distanceMeters} মিটার)। হাজিরা গ্রহণযোগ্য নয়।`);
      return;
    }

    if (gpsStatus === 'error' && !useOverride) {
      setSubmissionError('জিপিএস অবস্থান যাচাই করা যায়নি। অনুগ্রহ করে জিপিএস অন করুন বা প্রধান শিক্ষকের অনুমোদন নিন।');
      return;
    }

    if (useOverride && !overrideReason.trim()) {
      setSubmissionError('প্রধান শিক্ষক অনুমোদনের জন্য সুনির্দিষ্ট কারণ উল্লেখ করা বাধ্যতামূলক।');
      return;
    }

    // Extract live descriptor
    let liveDescriptor: number[] | undefined;
    if (videoRef.current && cameraStatus === 'active') {
      const descObj = BiometricService.extractDescriptor(videoRef.current);
      if (descObj) {
        liveDescriptor = descObj.descriptor;
      }
    }

    setIsSubmitting(true);
    setSubmissionError(null);

    const result = await recordVerifiedAttendance({
      personId: person.id,
      personType,
      personName,
      classId: personClass,
      section: personSection,
      group: personGroup,
      rollNo: personRoll,
      deviceCoords: deviceCoords || { latitude: campusConfig.latitude, longitude: campusConfig.longitude, accuracy: 10 },
      faceDescriptor: liveDescriptor,
      overrideByHeadteacher: useOverride,
      overrideReason: useOverride ? overrideReason : undefined,
    });

    setIsSubmitting(false);

    if (result.success) {
      onSuccess(result.status === 'late' ? 'late' : 'present', result.message);
      onClose();
    } else {
      setSubmissionError(result.message);
    }
  };

  const isEligibleToSubmit =
    (gpsStatus === 'valid' && (matchScore !== null && matchScore >= 65)) ||
    (isHeadteacher && useOverride && overrideReason.trim().length > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-emerald-500/20">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-700 to-teal-800 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <UserCheck className="w-6 h-6 text-emerald-300" />
            <div>
              <h3 className="font-bold text-lg leading-tight">বায়োমেট্রিক ও জিপিএস হাজিরা</h3>
              <p className="text-xs text-emerald-100">ক্যাম্পাস সীমানা (০–১০০ মিটার) ও ফেস ভেরিফিকেশন</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
          >
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        {/* Person Information Card */}
        <div className="p-4 bg-emerald-50/50 border-b border-emerald-100 flex items-center justify-between">
          <div>
            <h4 className="font-bold text-slate-800 text-base">{personName}</h4>
            <p className="text-xs text-slate-600">
              {isTeacher
                ? `পদবি: ${(person as Teacher).designation}`
                : `শ্রেণি: ${(person as Student).classId} | রোল: ${(person as Student).rollNo} | শাখা: ${(person as Student).section} | গ্রুপ: ${(person as Student).group || 'নির্ধারিত নয়'}`}
            </p>
          </div>
          <div>
            {enrollment ? (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> ফেস নিবন্ধিত
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                <AlertTriangle className="w-3.5 h-3.5 mr-1" /> ফেস অনিবন্ধিত
              </span>
            )}
          </div>
        </div>

        {/* Verification Body */}
        <div className="p-4 space-y-4">
          {/* 1. GPS Geofence Status Badge */}
          <div className="rounded-xl border p-3 bg-slate-50">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-slate-700 flex items-center">
                <Navigation className="w-4 h-4 text-emerald-600 mr-1.5" />
                ক্যাম্পাস জিপিএস অবস্থান (সীমা: ০–{campusConfig.radiusMeters || 100} মিটার)
              </span>
              <button
                type="button"
                onClick={verifyLocation}
                className="text-xs text-emerald-600 hover:text-emerald-800 flex items-center font-medium"
              >
                <RefreshCw className="w-3 h-3 mr-1" /> রিফ্রেশ
              </button>
            </div>

            {gpsStatus === 'locating' && (
              <p className="text-xs text-slate-500 animate-pulse flex items-center">
                <Clock className="w-3.5 h-3.5 mr-1 text-slate-400" />
                ডিভাইসের জিপিএস অবস্থান যাচাই করা হচ্ছে...
              </p>
            )}

            {gpsStatus === 'valid' && (
              <div className="flex items-center text-xs text-emerald-700 font-semibold bg-emerald-100/70 p-2 rounded-lg">
                <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600 flex-shrink-0" />
                <div>
                  বর্তমান দূরত্ব: <span className="font-bold underline">{distanceMeters} মিটার</span> (অনুমোদিত ১০০ মিটারের মধ্যে অবস্থিত - Eligible)
                </div>
              </div>
            )}

            {gpsStatus === 'out_of_bounds' && (
              <div className="flex items-center text-xs text-red-700 font-semibold bg-red-100/70 p-2 rounded-lg">
                <XCircle className="w-4 h-4 mr-1.5 text-red-600 flex-shrink-0" />
                <div>
                  ক্যাম্পাস থেকে দূরত্ব: <span className="font-bold">{distanceMeters} মিটার</span> (অনুমোদিত ১০০ মিটারের বাইরে — Attendance Blocked)
                </div>
              </div>
            )}

            {gpsStatus === 'error' && (
              <div className="text-xs text-amber-700 bg-amber-50 p-2 rounded-lg">
                <p className="font-semibold flex items-center">
                  <AlertTriangle className="w-3.5 h-3.5 mr-1 text-amber-600" />
                  {gpsErrorMessage || 'জিপিএস তথ্য পাওয়া যায়নি।'}
                </p>
              </div>
            )}
          </div>

          {/* 2. Camera Viewfinder with Face Guide */}
          <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center border-2 border-slate-700 shadow-inner">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover transform -scale-x-100"
            />

            {/* Face Oval Alignment Frame */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div
                className={`w-40 h-52 rounded-[50%] border-2 transition-all duration-300 ${
                  matchScore !== null && matchScore >= 65
                    ? 'border-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.5)]'
                    : 'border-dashed border-white/60'
                }`}
              />
            </div>

            {/* Live Indicator Badges */}
            <div className="absolute top-2 left-2 right-2 flex justify-between items-center pointer-events-none">
              <span className="bg-black/60 text-white text-[11px] px-2.5 py-1 rounded-full backdrop-blur-sm flex items-center font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping mr-1.5" />
                লাইভ ক্যামেরা
              </span>
              {matchScore !== null && (
                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-full backdrop-blur-sm ${
                    matchScore >= 65
                      ? 'bg-emerald-500/90 text-white'
                      : 'bg-amber-500/90 text-white'
                  }`}
                >
                  সাদৃশ্য: {matchScore}%
                </span>
              )}
            </div>

            {cameraStatus === 'error' && (
              <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-4 text-center text-white space-y-3 z-10">
                <AlertTriangle className="w-8 h-8 text-amber-400" />
                <p className="text-xs font-semibold max-w-sm">{cameraError}</p>
                <div className="flex items-center gap-2 flex-wrap justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (!videoRef.current) return;
                      setCameraStatus('initializing');
                      setCameraError(null);
                      BiometricService.startCamera(videoRef.current)
                        .then((stream) => {
                          streamRef.current = stream;
                          setCameraStatus('active');
                        })
                        .catch((err) => {
                          setCameraStatus('error');
                          setCameraError(err.message || 'ক্যামেরা চালু করা যায়নি।');
                        });
                    }}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>পুনরায় ক্যামেরা চালু করুন</span>
                  </button>
                  {typeof window !== 'undefined' && window.self !== window.top && (
                    <a
                      href="https://ais-dev-7t36cr6qjwsmymbr2jlxxm-984427698053.asia-east1.run.app"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/50 rounded-xl text-xs font-bold flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>সরাসরি অ্যাপে খুলুন</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Liveness / Match Status */}
          <div
            className={`p-2.5 rounded-xl text-xs font-medium flex items-center ${
              matchScore !== null && matchScore >= 65
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Sparkles className="w-4 h-4 mr-1.5 text-emerald-600 flex-shrink-0" />
            <span>{livenessStatus.message}</span>
          </div>

          {/* Headteacher Override Option */}
          {isHeadteacher && (
            <div className="border border-amber-200 bg-amber-50/60 rounded-xl p-3 space-y-2">
              <label className="flex items-center text-xs font-bold text-amber-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useOverride}
                  onChange={(e) => setUseOverride(e.target.checked)}
                  className="rounded text-amber-600 focus:ring-amber-500 mr-2"
                />
                প্রধান শিক্ষক জরুরি অনুমোদন (Manual Headteacher Override)
              </label>
              {useOverride && (
                <input
                  type="text"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="অনুমোদনের কারণ লিখুন (বাধ্যতামূলক, যেমন: মোবাইল জিপিএস সমস্যা)..."
                  className="w-full text-xs p-2 rounded-lg border border-amber-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              )}
            </div>
          )}

          {/* Submission Error Alert */}
          {submissionError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start">
              <XCircle className="w-4 h-4 mr-2 text-red-600 flex-shrink-0 mt-0.5" />
              <span>{submissionError}</span>
            </div>
          )}
        </div>

        {/* Modal Actions */}
        <div className="p-4 bg-slate-50 border-t flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 transition-colors"
          >
            বাতিল
          </button>
          <button
            type="button"
            disabled={!isEligibleToSubmit || isSubmitting}
            onClick={handleConfirmAttendance}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center shadow-md transition-all ${
              isEligibleToSubmit && !isSubmitting
                ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white hover:from-emerald-700 hover:to-teal-800'
                : 'bg-slate-300 text-slate-500 cursor-not-allowed'
            }`}
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="w-4 h-4 mr-1.5 animate-spin" />
                হাজিরা যাচাই হচ্ছে...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                উপস্থিতি নিশ্চিত করুন (Mark Present)
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
