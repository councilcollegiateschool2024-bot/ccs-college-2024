import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { BiometricService, FaceDetectionAssessment } from '../../services/biometricService';
import { Student, Teacher } from '../../types';
import {
  Camera,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserCheck,
  Shield,
  FileCheck,
  Trash2,
  Search,
  Users,
  RefreshCw,
  Lock,
  ExternalLink,
  Sparkles,
  Sun,
  Eye,
} from 'lucide-react';

interface FaceRegistrationModalProps {
  onClose: () => void;
  defaultPersonId?: string;
}

export const FaceRegistrationModal: React.FC<FaceRegistrationModalProps> = ({
  onClose,
  defaultPersonId,
}) => {
  const {
    students,
    teachers,
    faceEnrollments,
    enrollFaceIdentity,
    deleteFaceIdentity,
    currentRole,
  } = useSchool();

  const [personType, setPersonType] = useState<'student' | 'teacher'>('student');
  const [selectedPersonId, setSelectedPersonId] = useState<string>(
    defaultPersonId || (students[0]?.id || '')
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Form details
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('পিতা');
  const [guardianConsentChecked, setGuardianConsentChecked] = useState(false);

  // Camera & Capture state
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectionIntervalRef = useRef<any>(null);

  type CameraState = 'idle' | 'initializing' | 'ready' | 'permission_denied' | 'error';
  const [cameraState, setCameraState] = useState<CameraState>('idle');
  const [cameraErrorMessage, setCameraErrorMessage] = useState<string | null>(null);
  const [videoDimensions, setVideoDimensions] = useState<{ width: number; height: number } | null>(null);

  // Live face detection assessment
  const [assessment, setAssessment] = useState<FaceDetectionAssessment>({
    isReady: false,
    hasFace: false,
    brightness: 0,
    qualityScore: 0,
    status: 'initializing',
    statusMessageBn: 'ক্যামেরা চালু হচ্ছে...',
  });

  const [capturedSnapshot, setCapturedSnapshot] = useState<string | null>(null);
  const [capturedDescriptor, setCapturedDescriptor] = useState<number[] | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'register' | 'enrolled_list'>('register');

  // Iframe detection
  const isIframe = typeof window !== 'undefined' && window.self !== window.top;
  const directAppUrl = typeof window !== 'undefined' ? window.location.href : 'https://ais-dev-7t36cr6qjwsmymbr2jlxxm-984427698053.asia-east1.run.app';

  // Selected person
  const selectedStudent = personType === 'student' ? students.find((s) => s.id === selectedPersonId) : null;
  const selectedTeacher = personType === 'teacher' ? teachers.find((t) => t.id === selectedPersonId) : null;

  // Pre-fill guardian info if student is selected
  useEffect(() => {
    if (selectedStudent) {
      setGuardianName(selectedStudent.guardianName || selectedStudent.fatherName || '');
      setGuardianRelation(selectedStudent.guardianRelation || 'পিতা');
    }
  }, [selectedStudent]);

  // Clean stop of camera tracks
  const stopLiveCamera = useCallback(() => {
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }
    BiometricService.stopCamera(streamRef.current);
    streamRef.current = null;
  }, []);

  // Start / Restart Camera
  const startCamera = useCallback(async () => {
    if (!videoRef.current) return;

    stopLiveCamera();
    setCameraState('initializing');
    setCameraErrorMessage(null);
    setErrorMessage(null);

    try {
      const stream = await BiometricService.startCamera(videoRef.current);
      streamRef.current = stream;

      // Ensure video is playing and dimensions exist
      const videoEl = videoRef.current;
      const w = videoEl.videoWidth || 640;
      const h = videoEl.videoHeight || 480;
      setVideoDimensions({ width: w, height: h });
      setCameraState('ready');

      // Start live continuous face assessment loop
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
      detectionIntervalRef.current = setInterval(() => {
        if (videoRef.current && !videoRef.current.paused && !videoRef.current.ended) {
          const evalRes = BiometricService.evaluateFacePresence(videoRef.current);
          setAssessment(evalRes);
        }
      }, 350);
    } catch (err: any) {
      console.error('Camera initialization failed:', err);
      const msg = err.message || 'ক্যামেরা চালু করতে সমস্যা হয়েছে।';
      setCameraErrorMessage(msg);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError' || msg.includes('অনুমতি দেওয়া হয়নি')) {
        setCameraState('permission_denied');
      } else {
        setCameraState('error');
      }
    }
  }, [stopLiveCamera]);

  useEffect(() => {
    if (activeTab === 'register' && !capturedSnapshot) {
      // Delay slightly to ensure videoRef is attached to DOM
      const timer = setTimeout(() => {
        startCamera();
      }, 100);
      return () => {
        clearTimeout(timer);
        stopLiveCamera();
      };
    } else {
      stopLiveCamera();
    }
    return () => {
      stopLiveCamera();
    };
  }, [activeTab, capturedSnapshot, startCamera, stopLiveCamera]);

  // Capture face frame
  const handleCaptureFace = () => {
    if (!videoRef.current) return;

    if (cameraState !== 'ready') {
      setErrorMessage('ক্যামেরা প্রস্তুত হওয়া পর্যন্ত অপেক্ষা করুন অথবা "পুনরায় ক্যামেরা চালু করুন" বাটনে চাপ দিন।');
      return;
    }

    setErrorMessage(null);

    const descObj = BiometricService.extractDescriptor(videoRef.current);
    if (!descObj) {
      setErrorMessage('মুখমণ্ডল সঠিকভাবে শনাক্ত করা সম্ভব হয়নি। অনুগ্রহ করে পর্যাপ্ত আলোতে ক্যামেরার সামনে নির্দেশক ফ্রেমের মাঝে সোজা তাকান।');
      return;
    }

    const snapshot = BiometricService.captureSnapshot(videoRef.current);
    setCapturedSnapshot(snapshot);
    setCapturedDescriptor(descObj.descriptor);
    stopLiveCamera();
  };

  // Retake photo
  const handleRetake = () => {
    setCapturedSnapshot(null);
    setCapturedDescriptor(null);
    setErrorMessage(null);
  };

  // Submit enrollment
  const handleSubmitEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!capturedDescriptor) {
      setErrorMessage('অনুগ্রহ করে ক্যামেরার মাধ্যমে মুখমণ্ডলের ছবি ক্যাপচার করুন।');
      return;
    }

    if (personType === 'student' && !guardianConsentChecked) {
      setErrorMessage('অপ্রাপ্তবয়স্ক শিক্ষার্থীর জন্য অভিভাবকের সম্মতি প্রদান বাধ্যতামূলক।');
      return;
    }

    const personName = personType === 'student' ? selectedStudent?.nameBangla || '' : selectedTeacher?.nameEnglish || '';

    setIsCapturing(true);
    setErrorMessage(null);

    const res = await enrollFaceIdentity({
      personId: selectedPersonId,
      personType,
      personName,
      classId: selectedStudent?.classId,
      group: selectedStudent?.group,
      rollNo: selectedStudent?.rollNo,
      faceDescriptor: capturedDescriptor,
      photoPreviewUrl: capturedSnapshot || undefined,
      guardianConsent: personType === 'student' ? guardianConsentChecked : true,
      guardianConsentName: personType === 'student' ? guardianName : undefined,
      guardianConsentRelation: personType === 'student' ? guardianRelation : undefined,
      guardianConsentDate: new Date().toISOString(),
      registeredBy: 'মোঃ সোহেল রানা (প্রধান শিক্ষক)',
    });

    setIsCapturing(false);

    if (res.success) {
      setSuccessMessage(res.message);
      setCapturedSnapshot(null);
      setCapturedDescriptor(null);
      setTimeout(() => setSuccessMessage(null), 3000);
    } else {
      setErrorMessage(res.message);
    }
  };

  // Filtered persons
  const filteredStudents = students.filter(
    (s) =>
      s.nameBangla.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.nameEnglish.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(s.rollNo).includes(searchQuery) ||
      s.admissionNo.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredTeachers = teachers.filter(
    (t) =>
      t.nameBangla.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.nameEnglish.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.designation.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 my-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <UserCheck className="w-6 h-6 text-emerald-300" />
            <div>
              <h3 className="font-bold text-base sm:text-lg leading-tight">ফেস বায়োমেট্রিক নিবন্ধন ও ব্যবস্থাপনা</h3>
              <p className="text-xs text-emerald-200">নিরাপদ মুখমণ্ডল পরিচয়পত্র ও অভিভাবক সম্মতি সংরক্ষণ</p>
            </div>
          </div>
          <button
            onClick={() => {
              stopLiveCamera();
              onClose();
            }}
            className="text-white/80 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
          >
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`flex-1 py-3 text-xs font-bold border-b-2 transition-all ${
              activeTab === 'register'
                ? 'border-emerald-600 text-emerald-700 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-800'
            }`}
          >
            নতুন ফেস নিবন্ধন (Face Enrollment)
          </button>
          <button
            type="button"
            onClick={() => {
              stopLiveCamera();
              setActiveTab('enrolled_list');
            }}
            className={`flex-1 py-3 text-xs font-bold border-b-2 transition-all ${
              activeTab === 'enrolled_list'
                ? 'border-emerald-600 text-emerald-700 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-800'
            }`}
          >
            নিবন্ধিত তালিকা ({faceEnrollments.length} জন)
          </button>
        </div>

        {activeTab === 'register' ? (
          <form onSubmit={handleSubmitEnrollment} className="p-4 sm:p-5 space-y-4">
            {/* Person Type & Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">প্রোফাইলের ধরন</label>
                <div className="flex rounded-lg overflow-hidden border border-slate-300">
                  <button
                    type="button"
                    onClick={() => {
                      setPersonType('student');
                      setSelectedPersonId(students[0]?.id || '');
                    }}
                    className={`flex-1 py-1.5 text-xs font-bold ${
                      personType === 'student' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    শিক্ষার্থী (Student)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPersonType('teacher');
                      setSelectedPersonId(teachers[0]?.id || '');
                    }}
                    className={`flex-1 py-1.5 text-xs font-bold ${
                      personType === 'teacher' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    শিক্ষক (Teacher)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {personType === 'student' ? 'শিক্ষার্থী নির্বাচন করুন' : 'শিক্ষক নির্বাচন করুন'}
                </label>
                <select
                  value={selectedPersonId}
                  onChange={(e) => setSelectedPersonId(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                >
                  {personType === 'student'
                    ? students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.rollNo}. {s.nameBangla} ({s.classId} - {s.group || 'Group A'})
                        </option>
                      ))
                    : teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nameEnglish} ({t.designation})
                        </option>
                      ))}
                </select>
              </div>
            </div>

            {/* Selected Person Card */}
            {selectedStudent && (
              <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-100 text-xs text-slate-700 flex justify-between items-center">
                <div>
                  <span className="font-bold text-emerald-900">{selectedStudent.nameBangla}</span> ({selectedStudent.nameEnglish})
                  <div className="text-[11px] text-slate-500">
                    শ্রেণি: {selectedStudent.classId} | রোল: {selectedStudent.rollNo} | শাখা: {selectedStudent.section} | গ্রুপ: {selectedStudent.group || 'Group A'}
                  </div>
                </div>
                {faceEnrollments.some((e) => e.personId === selectedStudent.id) && (
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center">
                    <CheckCircle2 className="w-3 h-3 mr-1" /> ইতিমধ্যে নিবন্ধিত
                  </span>
                )}
              </div>
            )}

            {/* Camera Viewfinder & Live Capture Frame */}
            <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[4/3] sm:aspect-video flex items-center justify-center border-2 border-slate-700 shadow-xl">
              {capturedSnapshot ? (
                /* Captured Freeze Frame */
                <div className="relative w-full h-full">
                  <img
                    src={capturedSnapshot}
                    alt="Captured Face"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 bg-emerald-900/90 text-white text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 backdrop-blur-xs border border-emerald-500">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>ছবি সফলভাবে স্ক্যান করা হয়েছে</span>
                  </div>
                </div>
              ) : (
                /* Live Video Stream */
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover transform -scale-x-100"
                  />

                  {/* Camera Initializing Overlay */}
                  {cameraState === 'initializing' && (
                    <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center text-white space-y-3 z-10">
                      <div className="w-12 h-12 rounded-full border-3 border-emerald-500 border-t-transparent animate-spin" />
                      <div>
                        <h4 className="font-bold text-sm">ক্যামেরা চালু হচ্ছে...</h4>
                        <p className="text-xs text-slate-300 mt-1">
                          ব্রাউজার হতে ফ্রন্ট ক্যামেরা পারমিশন লোড করা হচ্ছে
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Camera Permission Denied or Error Overlay */}
                  {(cameraState === 'permission_denied' || cameraState === 'error') && (
                    <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center text-white space-y-3 z-10">
                      <div className="w-12 h-12 rounded-full bg-rose-900/60 text-rose-300 flex items-center justify-center border border-rose-500">
                        {cameraState === 'permission_denied' ? (
                          <Lock className="w-6 h-6" />
                        ) : (
                          <AlertTriangle className="w-6 h-6" />
                        )}
                      </div>
                      <div className="max-w-md">
                        <h4 className="font-bold text-sm text-rose-300">
                          {cameraState === 'permission_denied'
                            ? 'ক্যামেরার অনুমতি দেওয়া হয়নি (Permission Denied)'
                            : 'ক্যামেরা চালু করা যায়নি'}
                        </h4>
                        <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                          {cameraErrorMessage ||
                            'ব্রাউজার সেটিংসে গিয়ে ক্যামেরা অ্যাক্সেস চালু করুন এবং পুনরায় চেষ্টা করুন।'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap justify-center pt-2">
                        <button
                          type="button"
                          onClick={startCamera}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md transition-transform active:scale-95"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>পুনরায় ক্যামেরা চালু করুন (Retry Camera)</span>
                        </button>

                        {isIframe && (
                          <a
                            href={directAppUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/50 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>সরাসরি অ্যাপ খুলুন (Direct HTTPS)</span>
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Face Guide Oval with Live Adaptive Feedback */}
                  {cameraState === 'ready' && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div
                        className={`w-36 h-48 sm:w-44 sm:h-56 rounded-[50%] border-2 transition-all duration-300 flex items-center justify-center ${
                          assessment.hasFace
                            ? 'border-emerald-400 border-solid shadow-[0_0_25px_rgba(52,211,153,0.6)] bg-emerald-500/10'
                            : assessment.status === 'too_dark' || assessment.status === 'too_bright'
                            ? 'border-amber-400 border-dashed shadow-[0_0_15px_rgba(251,191,36,0.3)] bg-amber-500/5'
                            : 'border-slate-300 border-dashed shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                        }`}
                      >
                        {/* Center alignment crosshair */}
                        <div className="w-2 h-2 rounded-full bg-white/40" />
                      </div>
                    </div>
                  )}

                  {/* Live Status Pill (Top Center) */}
                  {cameraState === 'ready' && (
                    <div className="absolute top-3 left-0 right-0 flex justify-center pointer-events-none">
                      <div
                        className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 backdrop-blur-md shadow-md border ${
                          assessment.hasFace
                            ? 'bg-emerald-950/85 text-emerald-300 border-emerald-500'
                            : assessment.status === 'too_dark' || assessment.status === 'too_bright'
                            ? 'bg-amber-950/85 text-amber-300 border-amber-500'
                            : 'bg-slate-900/85 text-slate-300 border-slate-600'
                        }`}
                      >
                        {assessment.hasFace ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{assessment.statusMessageBn} • স্কোর: {assessment.qualityScore}%</span>
                          </>
                        ) : assessment.status === 'too_dark' ? (
                          <>
                            <Sun className="w-3.5 h-3.5 text-amber-400" />
                            <span>{assessment.statusMessageBn}</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5 text-slate-400" />
                            <span>{assessment.statusMessageBn}</span>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Camera Ready & Resolution Badge (Top Left) */}
                  {cameraState === 'ready' && (
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-black/60 px-2.5 py-0.5 rounded-full text-[10px] text-white/90 font-mono border border-white/10 pointer-events-none">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>ক্যামেরা প্রস্তুত {videoDimensions ? `(${videoDimensions.width}×${videoDimensions.height})` : ''}</span>
                    </div>
                  )}

                  {/* Retry Button (Top Right) */}
                  {cameraState === 'ready' && (
                    <div className="absolute top-3 right-3">
                      <button
                        type="button"
                        onClick={startCamera}
                        className="px-2 py-1 bg-black/60 hover:bg-black/80 text-white/90 rounded-lg text-[10px] font-semibold flex items-center gap-1 border border-white/10"
                        title="ক্যামেরা পুনরায় শুরু করুন"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>ক্যামেরা রিফ্রেশ</span>
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* Viewfinder Bottom Action Controls */}
              <div className="absolute bottom-3 left-0 right-0 flex justify-center z-20">
                {capturedSnapshot ? (
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="px-4 py-2 rounded-full bg-slate-900/90 hover:bg-slate-800 text-white text-xs font-semibold shadow-lg flex items-center gap-1.5 border border-slate-700"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                    <span>পুনরায় ছবি তুলুন (Retake)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCaptureFace}
                    disabled={cameraState !== 'ready'}
                    className={`px-5 py-2.5 rounded-full text-xs font-bold shadow-xl flex items-center space-x-2 transition-all active:scale-95 ${
                      cameraState === 'ready'
                        ? assessment.hasFace
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white ring-4 ring-emerald-500/30'
                          : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Camera className="w-4 h-4" />
                    <span>
                      {cameraState === 'ready'
                        ? assessment.hasFace
                          ? 'ফেস স্ক্যান ও ক্যাপচার করুন (Ready)'
                          : 'ফেস স্ক্যান ও ক্যাপচার করুন'
                        : cameraState === 'initializing'
                        ? 'ক্যামেরা চালু হচ্ছে...'
                        : 'ক্যামেরা প্রস্তুত নয়'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Error Message Toast */}
            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 mt-0.5 text-red-600 flex-shrink-0" />
                <div className="flex-1">
                  <span>{errorMessage}</span>
                </div>
              </div>
            )}

            {/* Guardian Consent Form for Students */}
            {personType === 'student' && (
              <div className="border border-emerald-200 bg-emerald-50/70 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-emerald-950">
                  <Shield className="w-4 h-4 text-emerald-700" />
                  <span>অপ্রাপ্তবয়স্ক শিক্ষার্থীর অভিভাবকের বায়োমেট্রিক সম্মতিপত্র (Guardian Consent)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">অভিভাবকের পূর্ণ নাম</label>
                    <input
                      type="text"
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      placeholder="অভিভাবকের নাম"
                      className="w-full p-1.5 rounded-lg border border-slate-300 bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">সম্পর্ক</label>
                    <select
                      value={guardianRelation}
                      onChange={(e) => setGuardianRelation(e.target.value)}
                      className="w-full p-1.5 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="পিতা">পিতা (Father)</option>
                      <option value="মাতা">মাতা (Mother)</option>
                      <option value="আইনগত অভিভাবক">আইনগত অভিভাবক (Legal Guardian)</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-start space-x-2 text-xs text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={guardianConsentChecked}
                    onChange={(e) => setGuardianConsentChecked(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 mt-0.5"
                    required
                  />
                  <span>
                    আমি {guardianName || 'অভিভাবক'}, আমার অপ্রাপ্তবয়স্ক সন্তানের স্কুল উপস্থিতি ডিজিটাল যাচাইয়ের সুবিধার্থে ফেস বায়োমেট্রিক ডেটা নিরাপদে সংরক্ষণ ও ম্যাচিংয়ে পূর্ণ সম্মতি প্রদান করছি।
                  </span>
                </label>
              </div>
            )}

            {/* Success Message Toast */}
            {successMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center">
                <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600 flex-shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex justify-end space-x-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => {
                  stopLiveCamera();
                  onClose();
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={!capturedDescriptor || isCapturing}
                className={`px-5 py-2 rounded-xl text-xs font-bold text-white shadow-md ${
                  capturedDescriptor && !isCapturing
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                }`}
              >
                {isCapturing ? 'সংরক্ষণ হচ্ছে...' : 'বায়োমেট্রিক প্রোফাইল সংরক্ষণ করুন'}
              </button>
            </div>
          </form>
        ) : (
          /* Enrolled List Tab */
          <div className="p-4 sm:p-5 space-y-3 max-h-[500px] overflow-y-auto">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="নাম বা আইডি দিয়ে খুঁজুন..."
                className="w-full text-xs pl-9 pr-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {faceEnrollments.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                কোনো ফেস বায়োমেট্রিক নিবন্ধিত নেই। "নতুন ফেস নিবন্ধন" ট্যাবে যান।
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {faceEnrollments
                  .filter((e) => e.personName.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((item) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-full bg-slate-200 overflow-hidden flex-shrink-0">
                          {item.photoPreviewUrl ? (
                            <img src={item.photoPreviewUrl} alt={item.personName} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs font-bold">
                              {item.personName.charAt(0)}
                            </div>
                          )}
                        </div>
                        <div>
                          <h5 className="font-bold text-xs text-slate-800">{item.personName}</h5>
                          <p className="text-[11px] text-slate-500">
                            {item.personType === 'student'
                              ? `শ্রেণি: ${item.classId} | রোল: ${item.rollNo} | গ্রুপ: ${item.group || 'Group A'}`
                              : 'শিক্ষক প্রোফাইল'}
                          </p>
                          <span className="text-[10px] text-emerald-600 font-medium">
                            নিবন্ধন তারিখ: {item.registeredAt.split('T')[0]}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => deleteFaceIdentity(item.personId)}
                        className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                        title="বায়োমেট্রিক মুছুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
