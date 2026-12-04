import React, { useState, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import { Student } from '../types';
import {
  Smartphone,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  Users,
  CalendarCheck,
  Award,
  Receipt,
  FileText,
  Lock,
  Unlock,
  Printer,
  Download,
  LogOut,
  ArrowLeft,
  Home,
  RefreshCw,
  Phone,
  Clock,
  Sparkles,
  BookOpen,
  X,
} from 'lucide-react';
import { PrintableReceipt } from '../components/PrintableReceipt';
import { OfficialLogo } from '../components/OfficialLogo';
import { exportElementToPdf } from '../utils/pdfExport';

interface GuardianPortalScreenProps {
  onBackToDashboard?: () => void;
}

export const GuardianPortalScreen: React.FC<GuardianPortalScreenProps> = ({ onBackToDashboard }) => {
  const {
    students,
    studentAttendance,
    results,
    feeReceipts,
    exams,
    subjects,
    certificates,
    guardianUser,
    setGuardianUser,
    verifyExamFeeEligibility,
    schoolInfo,
    classes,
    chapterHandNotes,
    trackHandNoteActivity,
  } = useSchool();

  // Auth States
  const [mobileInput, setMobileInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);
  const [testSimulatedOtp, setTestSimulatedOtp] = useState<string | null>(null);

  // Selected Child & Active Subtab
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [activePortalTab, setActivePortalTab] = useState<
    'overview' | 'attendance' | 'results' | 'fees' | 'admit_card' | 'certificates' | 'forms' | 'handnotes'
  >('overview');
  const [selectedChildCert, setSelectedChildCert] = useState<any | null>(null);
  const [viewingChildHandNote, setViewingChildHandNote] = useState<any | null>(null);
  const [handNoteSearchQuery, setHandNoteSearchQuery] = useState('');
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Printable receipt modal
  const [viewingReceipt, setViewingReceipt] = useState<any | null>(null);

  // Admit Card verification state
  const [admitEligibility, setAdmitEligibility] = useState<{ [examId: string]: { eligible: boolean; reason: string; isWaiver?: boolean } }>({});
  const [verifyingAdmit, setVerifyingAdmit] = useState(false);

  // Find linked students for current logged-in guardian
  const linkedStudents = useMemo(() => {
    if (!guardianUser?.mobile) return [];
    const cleanUserMobile = guardianUser.mobile.replace(/[^0-9]/g, '');
    return students.filter((s) => {
      const cleanStdMobile = s.mobile.replace(/[^0-9]/g, '');
      return cleanStdMobile.includes(cleanUserMobile) || cleanUserMobile.includes(cleanStdMobile);
    });
  }, [students, guardianUser]);

  // Set active child automatically if not selected
  const activeStudent: Student | undefined = useMemo(() => {
    if (selectedStudentId) {
      return linkedStudents.find((s) => s.id === selectedStudentId) || linkedStudents[0];
    }
    return linkedStudents[0];
  }, [linkedStudents, selectedStudentId]);

  // Attendance stats for selected child
  const attendanceStats = useMemo(() => {
    if (!activeStudent) return { total: 0, present: 0, late: 0, absent: 0, percentage: 0, records: [] };
    const records = studentAttendance.filter((a) => a.studentId === activeStudent.id);
    const present = records.filter((r) => r.status === 'present').length;
    const late = records.filter((r) => r.status === 'late').length;
    const absent = records.filter((r) => r.status === 'absent').length;
    const total = records.length;
    const percentage = total > 0 ? Math.round(((present + late) / total) * 100) : 100;
    return { total, present, late, absent, percentage, records };
  }, [studentAttendance, activeStudent]);

  // Results for selected child - STRICT PRIVACY: only show if exam result has been authorized & published
  const studentResults = useMemo(() => {
    if (!activeStudent) return [];
    return results.filter((r) => {
      if (r.studentId !== activeStudent.id) return false;
      const ex = exams.find((e) => e.id === r.examId);
      return ex?.isResultPublished === true || ex?.publicationStatus === 'published';
    });
  }, [results, activeStudent, exams]);

  // Fee receipts for selected child
  const studentReceipts = useMemo(() => {
    if (!activeStudent) return [];
    return feeReceipts.filter((r) => r.studentId === activeStudent.id && !r.isReversed);
  }, [feeReceipts, activeStudent]);

  // Financial summary
  const feeSummary = useMemo(() => {
    const totalPaid = studentReceipts.reduce((sum, r) => sum + r.amount, 0);
    const lastReceipt = studentReceipts[0];
    const latestDue = lastReceipt ? lastReceipt.remainingDue : 0;
    return { totalPaid, latestDue, receiptsCount: studentReceipts.length };
  }, [studentReceipts]);

  // Approved certificates for active child ONLY (guardians cannot see drafts or other children)
  const childCertificates = useMemo(() => {
    if (!activeStudent) return [];
    return (certificates || []).filter((c) => c.studentId === activeStudent.id && c.status === 'approved');
  }, [certificates, activeStudent]);

  // Handle PDF export for child certificate
  const handleDownloadChildPdf = async () => {
    if (!selectedChildCert) return;
    const element = document.getElementById('guardian-certificate-paper');
    if (!element) return;
    setIsDownloadingPdf(true);
    try {
      const studentName = (selectedChildCert.studentNameBangla || selectedChildCert.studentNameEnglish || 'Student')
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9_\u0980-\u09FF]/g, '');
      const roll = selectedChildCert.rollNo;
      await exportElementToPdf({
        element,
        filename: `CCS_Certificate_${studentName}_Roll_${roll}.pdf`,
        pixelRatio: 2,
        quality: 0.98,
      });
    } catch (err) {
      console.error('Child certificate PDF generation error:', err);
      window.print();
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Handle Request OTP
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setOtpMessage(null);
    setTestSimulatedOtp(null);

    const clean = mobileInput.replace(/[^0-9]/g, '');
    if (clean.length < 11) {
      setAuthError('সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন (যেমন: 01712345678)।');
      return;
    }

    // Check if this mobile is registered to any student
    const hasStudent = students.some((s) => s.mobile.replace(/[^0-9]/g, '').includes(clean) || clean.includes(s.mobile.replace(/[^0-9]/g, '')));
    if (!hasStudent) {
      setAuthError('এই মোবাইল নম্বরটি কোনো শিক্ষার্থীর অভিভাবক হিসেবে বিদ্যালয়ে নিবন্ধিত পাওয়া যায়নি। অনুগ্রহ করে অফিসে যোগাযোগ করুন।');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/guardian/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ওটিপি পাঠাতে সমস্যা হয়েছে।');
      }

      setOtpSent(true);
      setOtpMessage(data.message);
      if (data.simulatedOtp) {
        setTestSimulatedOtp(data.simulatedOtp);
      }
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/guardian/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: mobileInput, otp: otpInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ভুল ওটিপি কোড।');
      }

      setGuardianUser({
        mobile: mobileInput,
        name: data.user?.name || 'অভিভাবক',
      });
      setOtpSent(false);
      setOtpInput('');
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Check Admit Card eligibility
  const checkAdmitCard = async (examId: string) => {
    if (!activeStudent) return;
    setVerifyingAdmit(true);
    try {
      const result = await verifyExamFeeEligibility(activeStudent.id, examId);
      setAdmitEligibility((prev) => ({
        ...prev,
        [examId]: result,
      }));
    } finally {
      setVerifyingAdmit(false);
    }
  };

  const handleLogout = () => {
    setGuardianUser(null);
    setOtpSent(false);
    setMobileInput('');
    setOtpInput('');
    setSelectedStudentId('');
  };

  // ---------------- VIEW 1: GUARDIAN LOGIN SCREEN ----------------
  if (!guardianUser) {
    return (
      <div className="max-w-md mx-auto my-8 space-y-6">
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl mx-auto flex items-center justify-center shadow-inner">
              <Smartphone className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">অভিভাবক নিরাপদ পোর্টাল</h2>
            <p className="text-sm text-gray-500">
              কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ<br />
              <span className="text-xs text-indigo-600 font-medium">নিবন্ধিত মোবাইল নম্বর ও OTP যাচাইকরণ</span>
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {otpMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>{otpMessage}</span>
              </div>
              {testSimulatedOtp && (
                <div className="font-mono text-indigo-900 bg-white p-2 rounded border border-emerald-300 text-center font-bold text-base tracking-widest">
                  যাচাইকরণ কোড: {testSimulatedOtp}
                </div>
              )}
            </div>
          )}

          {!otpSent ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  নিবন্ধিত মোবাইল নম্বর *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    placeholder="01712345678"
                    value={mobileInput}
                    onChange={(e) => setMobileInput(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2.5 border rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <p className="text-[11px] text-gray-400 mt-1">
                  ভর্তির সময় যে মোবাইল নম্বরটি প্রদান করা হয়েছিল।
                </p>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4" />}
                {isLoading ? 'যাচাই করা হচ্ছে...' : 'ওটিপি (OTP) কোড পাঠান'}
              </button>

              <div className="text-center pt-2">
                <p className="text-xs text-gray-500">
                  পরীক্ষার জন্য ডেমো মোবাইল: <code className="bg-gray-100 px-1.5 py-0.5 rounded text-indigo-700 font-bold">01712-345678</code> (মারুফ ও সাকিব-এর অভিভাবক)
                </p>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  ৬ ডিজিটের ওটিপি লিখুন *
                </label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="123456"
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  required
                  className="w-full text-center text-xl tracking-widest font-mono py-2.5 border rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                যাচাই করে প্রবেশ করুন
              </button>

              <button
                type="button"
                onClick={() => setOtpSent(false)}
                className="w-full text-xs text-gray-500 hover:text-gray-700 py-1"
              >
                ← অন্য মোবাইল নম্বর দিয়ে চেষ্টা করুন
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ---------------- VIEW 2: AUTHENTICATED GUARDIAN DASHBOARD ----------------
  return (
    <div className="space-y-6">
      {/* Printable Receipt Modal */}
      {viewingReceipt && (
        <PrintableReceipt receipt={viewingReceipt} onClose={() => setViewingReceipt(null)} />
      )}

      {/* Child Certificate Modal (Download / Print) */}
      {selectedChildCert && (
        <div className="fixed inset-0 z-50 bg-black/80 overflow-y-auto p-2 sm:p-6 flex justify-center items-start print:p-0 print:bg-white print:static print:inset-auto print:block">
          <div className="my-2 sm:my-6 bg-white rounded-2xl max-w-4xl w-full p-4 sm:p-8 shadow-2xl space-y-6 print:shadow-none print:p-0 print:rounded-none print:m-0 print:w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4 print:hidden">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  {selectedChildCert.studentNameBangla}-এর প্রত্যয়নপত্র
                </h3>
                <p className="text-xs text-gray-500">স্মারক নং: {selectedChildCert.serialNo} • অনুমোদিত ✓</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadChildPdf}
                  disabled={isDownloadingPdf}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-800 text-white rounded-lg hover:bg-emerald-900 text-xs font-bold shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>{isDownloadingPdf ? 'পিডিএফ হচ্ছে...' : 'PDF ডাউনলোড'}</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-xs font-bold shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>প্রিন্ট করুন</span>
                </button>
                <button
                  onClick={() => setSelectedChildCert(null)}
                  className="px-3.5 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-bold hover:bg-gray-200"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>

            {/* Official Certificate Paper Container */}
            <div
              id="guardian-certificate-paper"
              className="border-4 border-double border-indigo-950/40 p-6 sm:p-12 rounded-xl bg-gradient-to-b from-amber-50/20 via-white to-amber-50/20 relative shadow-sm min-h-[920px] flex flex-col justify-between"
              style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', sans-serif" }}
            >
              {/* Header */}
              <div className="relative text-center border-b-2 border-indigo-900/30 pb-5 mb-6">
                <div className="flex items-center justify-between text-xs font-bold text-gray-700 mb-3 px-1">
                  <span className="font-mono bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    স্কুল কোড: <b>{schoolInfo.schoolCode}</b>
                  </span>
                  <span className="font-mono bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    ইএমআইএস (EMIS): <b>{schoolInfo.emisCode}</b>
                  </span>
                </div>

                <div className="flex items-center justify-center gap-3 mb-2">
                  <OfficialLogo size={56} />
                </div>

                <h1 className="text-2xl sm:text-3xl font-black text-indigo-950 font-serif tracking-tight mb-1">
                  {schoolInfo.nameBangla}
                </h1>
                <p className="text-sm sm:text-base font-bold text-indigo-900 tracking-wide font-serif">
                  {schoolInfo.nameEnglish}
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  {schoolInfo.addressBangla} | স্থাপিত: {schoolInfo.established}
                </p>

                <div className="mt-4 inline-block bg-indigo-950 text-amber-300 px-6 py-1.5 rounded-full text-sm sm:text-base font-bold shadow-sm border border-indigo-900">
                  {selectedChildCert.type === 'class_five_six_transfer'
                    ? 'পঞ্চম শ্রেণি হতে ষষ্ঠ শ্রেণিতে ভর্তির প্রত্যয়ন ও প্রশংসাপত্র'
                    : 'অধ্যয়নরত প্রাতিষ্ঠানিক প্রত্যয়নপত্র'}
                </div>
              </div>

              {/* Serial & Date */}
              <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-gray-700 mb-6 px-1">
                <div>
                  স্মারক নং: <span className="font-mono font-bold text-indigo-950 bg-indigo-50 px-2.5 py-1 rounded border border-indigo-200">{selectedChildCert.serialNo}</span>
                </div>
                <div>
                  ইস্যু তারিখ: <span className="font-mono font-bold text-gray-900 bg-gray-50 px-2 py-1 rounded border border-gray-200">{selectedChildCert.issueDate}</span>
                </div>
              </div>

              {/* Body */}
              <div className="text-base sm:text-lg leading-relaxed text-gray-800 space-y-4 text-justify px-1 my-auto">
                <p>
                  এই মর্মে প্রত্যয়ন করা যাইতেছে যে,{' '}
                  <strong className="text-indigo-950 font-bold px-1 text-lg sm:text-xl underline decoration-indigo-300 underline-offset-4">
                    {selectedChildCert.studentNameBangla}
                  </strong>
                  {selectedChildCert.studentNameEnglish && (
                    <span className="text-gray-700 font-semibold"> ({selectedChildCert.studentNameEnglish})</span>
                  )}
                  , পিতা:{' '}
                  <strong className="text-gray-950 font-bold">{selectedChildCert.fatherNameBangla}</strong>
                  {selectedChildCert.fatherNameEnglish && (
                    <span className="text-gray-600"> ({selectedChildCert.fatherNameEnglish})</span>
                  )}
                  , মাতা:{' '}
                  <strong className="text-gray-950 font-bold">{selectedChildCert.motherNameBangla}</strong>
                  {selectedChildCert.motherNameEnglish && (
                    <span className="text-gray-600"> ({selectedChildCert.motherNameEnglish})</span>
                  )}
                  , জন্ম তারিখ: <strong className="font-mono font-bold text-indigo-900">{selectedChildCert.dob}</strong>
                  {selectedChildCert.birthRegNo && (
                    <span>, অনলাইন জন্মনিবন্ধন নম্বর: <strong className="font-mono font-bold text-indigo-950">{selectedChildCert.birthRegNo}</strong></span>
                  )}
                  । সে এই বিদ্যালয়ের{' '}
                  <strong className="text-indigo-950 font-bold">
                    {selectedChildCert.classId === 'class_5' ? 'পঞ্চম' : selectedChildCert.classId}
                  </strong>{' '}
                  শ্রেণির শাখা- <strong className="font-bold">{selectedChildCert.section}</strong>, রোল নম্বর-{' '}
                  <strong className="font-mono font-bold text-indigo-950">{selectedChildCert.rollNo}</strong>-এর একজন নিয়মিত ও সফল শিক্ষার্থী ছিল।
                </p>

                {selectedChildCert.type === 'class_five_six_transfer' ? (
                  <p>
                    সে {selectedChildCert.session} শিক্ষাবর্ষে কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ হতে পঞ্চম শ্রেণির সমাপনী মূল্যায়ন সফলতার সাথে সম্পন্ন করিয়াছে এবং জিপিএ-{' '}
                    <strong className="font-mono text-indigo-950 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                      {selectedChildCert.gpa?.toFixed(2) || '5.00'}
                    </strong>{' '}
                    (গ্রেড: {selectedChildCert.grade || 'A+'}) অর্জন করিয়াছে। বর্তমানে সে এই বিদ্যালয়ে অথবা সরকারি শিক্ষাবিধির নিয়মানুযায়ী ষষ্ঠ শ্রেণিতে (Class Six) ভর্তির জন্য উপযুক্ত বিবেচিত হইয়াছে।
                  </p>
                ) : (
                  <p>
                    বিদ্যালয়ে অধ্যয়নকালীন সময়ে সে অত্যন্ত নিষ্ঠাবান ও সময়নিষ্ঠ ছিল। তাহার আচরণ ও স্বভাব{' '}
                    <strong className="text-indigo-950 font-bold">{selectedChildCert.conduct}</strong>।
                  </p>
                )}

                <p>
                  সনদ প্রদানের উদ্দেশ্য:{' '}
                  <span className="font-semibold text-gray-800">
                    {selectedChildCert.purpose || 'ষষ্ঠ শ্রেণিতে ভর্তি ও ভবিষ্যৎ শিক্ষাকার্যক্রমের জন্য প্রদত্ত'}
                  </span>
                  । আমি তাহার জীবনের সর্বাঙ্গীন মঙ্গল, সুস্বাস্থ্য ও উত্তরোত্তর ভবিষ্যৎ শিক্ষাজীবনের সার্বিক সাফল্য কামনা করি।
                </p>
              </div>

              {/* Bottom Signatures & Seal Section - Official Headteacher Physical Signing & Stamping Area */}
              <div className="pt-10 sm:pt-14 mt-6 flex items-end justify-between border-t border-dashed border-gray-300 px-4 sm:px-6">
                {/* Left: Clean Blank Area for Official Physical Seal */}
                <div className="text-center">
                  <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 border-dashed border-gray-300 mx-auto flex flex-col items-center justify-center p-2 text-gray-400 bg-gray-50/20 print:bg-transparent">
                    <span className="text-[11px] font-semibold text-gray-400">
                      অফিসিয়াল সিলমোহর
                    </span>
                    <span className="text-[9px] text-gray-400 mt-0.5">(সিলমোহরের স্থান)</span>
                  </div>
                </div>

                {/* Right: Clean Blank Area for Headteacher's Physical Signature & Exact Designation */}
                <div className="text-center min-w-[220px] sm:min-w-[260px]">
                  {/* Clean blank space for Headteacher's physical signature */}
                  <div className="h-24 sm:h-28 flex items-end justify-center pb-2">
                    {/* Intentionally left blank for physical signature */}
                  </div>
                  <div className="w-56 sm:w-64 border-t-2 border-gray-900 mx-auto pt-2">
                    <p className="text-base sm:text-lg font-bold text-gray-900 leading-tight">
                      প্রধান শিক্ষক
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-gray-800 mt-1 leading-snug">
                      কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ
                    </p>
                  </div>
                </div>
              </div>

              {/* Certificate Footer Official Contact Numbers */}
              <div className="mt-8 pt-3 border-t border-indigo-950/20 flex flex-wrap items-center justify-between text-xs sm:text-sm text-gray-700 font-medium px-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-indigo-950">যোগাযোগ:</span>
                  <span className="font-mono font-bold text-gray-900">01324221733</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-indigo-950">প্রধান শিক্ষকের মোবাইল:</span>
                  <span className="font-mono font-bold text-gray-900">01792997726</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Portal Top Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {onBackToDashboard && (
            <button
              onClick={onBackToDashboard}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition"
            >
              <ArrowLeft className="w-4 h-4" />
              ফিরে যান
            </button>
          )}
          {onBackToDashboard && (
            <button
              onClick={onBackToDashboard}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-sm font-medium transition"
            >
              <Home className="w-4 h-4" />
              হোম ড্যাশবোর্ড
            </button>
          )}
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Users className="w-6 h-6 text-indigo-600" />
              অভিভাবক পোর্টাল (Guardian Portal)
            </h1>
            <p className="text-xs text-gray-500">
              নিবন্ধিত নম্বর: <span className="font-mono font-bold text-indigo-900">{guardianUser.mobile}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Multi-Child Selector */}
          {linkedStudents.length > 1 && (
            <div className="flex items-center gap-2 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-200">
              <span className="text-xs font-bold text-indigo-950">সন্তান নির্বাচন করুন:</span>
              <select
                value={activeStudent?.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="bg-white border rounded-lg text-xs font-bold px-2 py-1 outline-none text-indigo-900"
              >
                {linkedStudents.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.nameBangla} ({child.classId}, রোল: {child.rollNo})
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg text-sm font-semibold transition"
          >
            <LogOut className="w-4 h-4" />
            লগআউট
          </button>
        </div>
      </div>

      {/* No Children Linked Warning */}
      {linkedStudents.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-500 space-y-3">
          <AlertCircle className="w-12 h-12 mx-auto text-amber-500" />
          <h3 className="text-lg font-bold text-gray-800">কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি</h3>
          <p className="text-sm max-w-md mx-auto">
            আপনার মোবাইল নম্বরটি ({guardianUser.mobile}) সিস্টেমে কোনো শিক্ষার্থীর সাথে লিংক করা নেই। বিদ্যালয় কর্তৃপক্ষের সাথে যোগাযোগ করে তথ্য আপডেট করুন।
          </p>
        </div>
      ) : activeStudent && (
        <div className="space-y-6">
          {/* Child Profile Banner */}
          <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-indigo-950 text-white rounded-2xl p-6 shadow-md flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/10 border-2 border-white/20 flex items-center justify-center text-2xl font-bold text-amber-300 shadow-inner">
                {activeStudent.nameBangla.charAt(0)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-bold">{activeStudent.nameBangla}</h2>
                  <span className="bg-indigo-700/80 text-xs px-2.5 py-0.5 rounded-full font-semibold border border-indigo-500">
                    {activeStudent.classId} | রোল: {activeStudent.rollNo}
                  </span>
                </div>
                {activeStudent.nameEnglish && (
                  <p className="text-indigo-200 text-sm">{activeStudent.nameEnglish}</p>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-indigo-200 mt-2">
                  <span>ভর্তি নং: <b className="text-white font-mono">{activeStudent.admissionNo}</b></span>
                  <span>শাখা: <b className="text-white">{activeStudent.section}</b></span>
                  <span>সেশন: <b className="text-white">{activeStudent.session}</b></span>
                  <span>জন্মনিবন্ধন: <b className="text-white font-mono">{activeStudent.birthRegNo || 'সংযুক্ত'}</b></span>
                </div>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="flex items-center gap-4">
              <div className="bg-white/10 px-4 py-3 rounded-xl text-center border border-white/10">
                <p className="text-xs text-indigo-200">উপস্থিতি হার</p>
                <p className="text-xl font-bold text-emerald-300">{attendanceStats.percentage}%</p>
              </div>
              <div className="bg-white/10 px-4 py-3 rounded-xl text-center border border-white/10">
                <p className="text-xs text-indigo-200">বকেয়া ফি</p>
                <p className={`text-xl font-bold ${feeSummary.latestDue > 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                  ৳ {feeSummary.latestDue}
                </p>
              </div>
            </div>
          </div>

          {/* Sub Navigation Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
            {[
              { id: 'overview', label: 'সারসংক্ষেপ (Overview)', icon: Users },
              { id: 'handnotes', label: 'অধ্যায়ভিত্তিক হ্যান্ডনোট (Hand Notes)', icon: BookOpen },
              { id: 'attendance', label: 'হাজিরা রিপোর্ট (Attendance)', icon: CalendarCheck },
              { id: 'results', label: 'পরীক্ষার ফলাফল (Marksheet)', icon: Award },
              { id: 'fees', label: 'ফি ও রসিদ (Fees)', icon: Receipt },
              { id: 'admit_card', label: 'প্রবেশপত্র আনলক (Admit Card)', icon: Unlock },
              { id: 'certificates', label: `প্রত্যয়নপত্র (${childCertificates.length})`, icon: Award },
              { id: 'forms', label: 'ভর্তি ও অন্যান্য ফরম (Forms)', icon: FileText },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActivePortalTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                  activePortalTab === tab.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Overview */}
          {activePortalTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <h3 className="text-base font-bold text-gray-900 border-b pb-2 flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-600" />
                  পারিবারিক ও প্রাতিষ্ঠানিক তথ্য
                </h3>
                <div className="space-y-2 text-sm text-gray-700">
                  <div className="flex justify-between py-1 border-b border-gray-100">
                    <span className="text-gray-500">পিতার নাম:</span>
                    <span className="font-bold">{activeStudent.fatherNameBangla || activeStudent.fatherName}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-gray-100">
                    <span className="text-gray-500">মাতার নাম:</span>
                    <span className="font-bold">{activeStudent.motherNameBangla || activeStudent.motherName}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-gray-100">
                    <span className="text-gray-500">অভিভাবকের নাম ও সম্পর্ক:</span>
                    <span className="font-bold">{activeStudent.guardianName} ({activeStudent.guardianRelation})</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-gray-100">
                    <span className="text-gray-500">জন্ম তারিখ:</span>
                    <span className="font-mono">{activeStudent.dob}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-gray-100">
                    <span className="text-gray-500">রক্তের গ্রুপ:</span>
                    <span className="font-bold text-rose-600">{activeStudent.bloodGroup || 'অনির্দিষ্ট'}</span>
                  </div>
                  <div className="py-1">
                    <span className="text-gray-500 block text-xs">বর্তমান ঠিকানা:</span>
                    <span className="font-medium">{activeStudent.presentAddress}</span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <h3 className="text-base font-bold text-gray-900 border-b pb-2 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  প্রাতিষ্ঠানিক জরুরি যোগাযোগ
                </h3>
                <div className="space-y-3 text-sm text-gray-700">
                  <p className="text-xs text-gray-500">
                    যেকোনো তথ্যের প্রয়োজনে বা ফি সংক্রান্ত অনুসন্ধানে প্রধান শিক্ষক কার্যালয়ে যোগাযোগ করুন:
                  </p>
                  <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-200 space-y-2">
                    <div className="font-bold text-indigo-950">{schoolInfo.headteacherNameBangla}</div>
                    <div className="text-xs text-indigo-800">প্রধান শিক্ষক, কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ</div>
                    <div className="text-xs text-gray-700">
                      যোগাযোগ: <b className="font-mono text-indigo-900">01324221733</b> | প্রধান শিক্ষকের মোবাইল: <b className="font-mono text-indigo-900">01792997726</b>
                    </div>
                    <div className="text-xs text-gray-700">
                      অবস্থান: {schoolInfo.addressBangla}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Attendance */}
          {activePortalTab === 'attendance' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">শিক্ষার্থী উপস্থিতি ও হাজিরা কার্ড</h3>
                  <p className="text-xs text-gray-500">সকাল ০৮:১০-এর পূর্বের ডিজিটাল অন-টাইম ও লেট রেকর্ড</p>
                </div>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition"
                >
                  <Printer className="w-4 h-4" />
                  হাজিরা রিপোর্ট প্রিন্ট / PDF
                </button>
              </div>

              {/* Attendance breakdown pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl text-center">
                  <p className="text-xs font-semibold text-emerald-800">উপস্থিত (Present)</p>
                  <p className="text-2xl font-bold text-emerald-700">{attendanceStats.present} দিন</p>
                </div>
                <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-center">
                  <p className="text-xs font-semibold text-amber-800">দেরি (Late)</p>
                  <p className="text-2xl font-bold text-amber-700">{attendanceStats.late} দিন</p>
                </div>
                <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl text-center">
                  <p className="text-xs font-semibold text-rose-800">অনুপস্থিত (Absent)</p>
                  <p className="text-2xl font-bold text-rose-700">{attendanceStats.absent} দিন</p>
                </div>
                <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-xl text-center">
                  <p className="text-xs font-semibold text-indigo-800">মোট কার্যদিবস</p>
                  <p className="text-2xl font-bold text-indigo-700">{attendanceStats.total} দিন</p>
                </div>
              </div>

              {/* Attendance logs table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-700">
                  <thead className="bg-gray-100 text-xs text-gray-600 uppercase font-semibold">
                    <tr>
                      <th className="p-3">তারিখ</th>
                      <th className="p-3">অবস্থা</th>
                      <th className="p-3">সময়</th>
                      <th className="p-3">মন্তব্য / রেকর্ডকারী</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {attendanceStats.records.map((rec) => (
                      <tr key={rec.id} className="hover:bg-gray-50">
                        <td className="p-3 font-mono font-medium">{rec.date}</td>
                        <td className="p-3">
                          {rec.status === 'present' ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                              উপস্থিত (On Time)
                            </span>
                          ) : rec.status === 'late' ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                              লেট (Late)
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                              অনুপস্থিত (Absent)
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-mono text-xs">{rec.timeIn || '০৮:০০ AM'}</td>
                        <td className="p-3 text-xs text-gray-500">{rec.remarks || rec.markedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 3: Results & Marksheet */}
          {activePortalTab === 'results' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">শিক্ষার্থীর পরীক্ষার ফলাফল ও প্রগ্রেসিভ মার্কশিট</h3>
                  <p className="text-xs text-gray-500">এনসিটিবি গ্রেডিং পদ্ধতি অনুযায়ী পরীক্ষার নম্বর ও জিপিএ</p>
                </div>
              </div>

              {studentResults.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Award className="w-10 h-10 mx-auto text-gray-300 mb-2" />
                  <p>বর্তমানে এই শিক্ষার্থীর প্রকাশিত ফলাফল সংরক্ষিত নেই।</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {studentResults.map((res) => (
                    <div key={res.id} className="border border-indigo-100 rounded-xl p-5 bg-gradient-to-br from-indigo-50/30 to-white space-y-4">
                      <div className="flex flex-wrap justify-between items-center border-b border-indigo-100 pb-3">
                        <div>
                          <h4 className="font-bold text-indigo-950 text-base">
                            {exams.find((e) => e.id === res.examId)?.nameBangla || res.examId}
                          </h4>
                          <p className="text-xs text-gray-500">প্রকাশের তারিখ: {res.publishedDate}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="bg-indigo-900 text-white px-3 py-1 rounded-lg text-sm font-bold">
                            জিপিএ: {res.gpa.toFixed(2)} ({res.grade})
                          </span>
                          <span className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-lg text-xs font-bold">
                            মোট নম্বর: {res.totalMarks}
                          </span>
                          {res.meritPosition && (
                            <span className="bg-amber-100 text-amber-900 px-3 py-1 rounded-lg text-xs font-bold">
                              মেধা স্থান: {res.meritPosition}ম
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Subject Breakdown Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs text-gray-700">
                          <thead className="bg-indigo-50/60 uppercase font-semibold text-indigo-900">
                            <tr>
                              <th className="p-2.5">বিষয় (Subject)</th>
                              <th className="p-2.5 text-center">লিখিত/সৃজনশীল (CQ)</th>
                              <th className="p-2.5 text-center">এমসিকিউ (MCQ)</th>
                              <th className="p-2.5 text-center">ব্যবহারিক (Practical)</th>
                              <th className="p-2.5 text-center">মোট নম্বর</th>
                              <th className="p-2.5 text-center">লেটার গ্রেড</th>
                              <th className="p-2.5 text-center">জিপিএ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {Object.entries(res.subjectMarks).map(([subId, marks]) => (
                              <tr key={subId} className="hover:bg-indigo-50/20">
                                <td className="p-2.5 font-bold text-gray-900">
                                  {subjects.find((s) => s.id === subId)?.nameBangla || subId}
                                </td>
                                <td className="p-2.5 text-center font-mono">{marks.cq ?? '-'}</td>
                                <td className="p-2.5 text-center font-mono">{marks.mcq ?? '-'}</td>
                                <td className="p-2.5 text-center font-mono">{marks.practical ?? '-'}</td>
                                <td className="p-2.5 text-center font-mono font-bold text-indigo-900">{marks.total}</td>
                                <td className="p-2.5 text-center font-bold">{marks.grade}</td>
                                <td className="p-2.5 text-center font-bold text-emerald-700">{marks.gpa.toFixed(1)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 4: Fees and Receipts */}
          {activePortalTab === 'fees' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">বেতন, ফি ও আর্থিক রসিদ সমূহ</h3>
                  <p className="text-xs text-gray-500">অনলাইনে ফি আদায় ও পরিশোধিত রসিদের বিস্তারিত হিসাব</p>
                </div>
              </div>

              {/* Fee overview cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl">
                  <p className="text-xs text-emerald-800 font-semibold">সর্বমোট পরিশোধিত ফি</p>
                  <p className="text-2xl font-bold text-emerald-700">৳ {feeSummary.totalPaid}</p>
                </div>
                <div className={`p-4 rounded-xl border ${feeSummary.latestDue > 0 ? 'bg-rose-50 border-rose-200' : 'bg-gray-50 border-gray-200'}`}>
                  <p className="text-xs font-semibold text-gray-700">অবশিষ্ট বকেয়া</p>
                  <p className={`text-2xl font-bold ${feeSummary.latestDue > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                    ৳ {feeSummary.latestDue}
                  </p>
                </div>
                <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-xl">
                  <p className="text-xs text-indigo-800 font-semibold">সংরক্ষিত মানি রিসিট</p>
                  <p className="text-2xl font-bold text-indigo-700">{feeSummary.receiptsCount} টি</p>
                </div>
              </div>

              {/* Receipts list */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-700">
                  <thead className="bg-gray-100 text-xs text-gray-600 uppercase font-semibold">
                    <tr>
                      <th className="p-3">রসিদ নম্বর</th>
                      <th className="p-3">তারিখ</th>
                      <th className="p-3">ফি বিবরণ</th>
                      <th className="p-3">পরিশোধের মাধ্যম</th>
                      <th className="p-3">আদায়কৃত অর্থ</th>
                      <th className="p-3">বকেয়া</th>
                      <th className="p-3 text-right">রসিদ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {studentReceipts.map((rec) => (
                      <tr key={rec.id} className="hover:bg-gray-50">
                        <td className="p-3 font-mono font-bold text-indigo-900">{rec.receiptNo}</td>
                        <td className="p-3 font-mono text-xs">{rec.date}</td>
                        <td className="p-3 text-xs">{rec.feeCategoryNames?.join(', ') || 'বেতন ও ফি'}</td>
                        <td className="p-3 text-xs uppercase font-semibold text-gray-600">{rec.paymentMethod}</td>
                        <td className="p-3 font-bold text-emerald-700">৳ {rec.amount}</td>
                        <td className="p-3 font-mono text-xs text-rose-600">৳ {rec.remainingDue}</td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => setViewingReceipt(rec)}
                            className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-xs font-semibold transition"
                          >
                            রসিদ দেখুন
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 5: Admit Card Unlock */}
          {activePortalTab === 'admit_card' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
              <div className="border-b pb-4">
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <Unlock className="w-5 h-5 text-indigo-600" />
                  পরীক্ষার প্রবেশপত্র (Admit Card) যাচাই ও আনলক
                </h3>
                <p className="text-xs text-gray-500">
                  পরীক্ষার ফি পরিশোধ সাপেক্ষে অথবা প্রধান শিক্ষকের বিশেষ অনুমোদনক্রমে প্রবেশপত্র স্বয়ংক্রিয়ভাবে ডাউনলোডযোগ্য হবে।
                </p>
              </div>

              <div className="space-y-4">
                {exams.map((exam) => {
                  const status = admitEligibility[exam.id];

                  return (
                    <div key={exam.id} className="border rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 bg-gray-50">
                      <div>
                        <h4 className="font-bold text-gray-900 text-base">{exam.nameBangla}</h4>
                        <p className="text-xs text-gray-500">
                          শুরুর তারিখ: {exam.startDate} | সমাপ্তি: {exam.endDate}
                        </p>
                        {status && (
                          <div className={`mt-2 text-xs font-semibold flex items-center gap-1.5 ${status.eligible ? 'text-emerald-700' : 'text-rose-700'}`}>
                            {status.eligible ? <CheckCircle className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                            <span>{status.reason}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => checkAdmitCard(exam.id)}
                          disabled={verifyingAdmit}
                          className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 transition flex items-center gap-2 shadow-sm"
                        >
                          {verifyingAdmit ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                          ফি ও অনুমোদন স্ট্যাটাস চেক করুন
                        </button>

                        {status?.eligible && (
                          <button
                            onClick={() => window.print()}
                            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition flex items-center gap-2 shadow-sm"
                          >
                            <Download className="w-3.5 h-3.5" />
                            প্রবেশপত্র ডাউনলোড / প্রিন্ট
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 5.5: Official Certificates */}
          {activePortalTab === 'certificates' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Award className="w-5 h-5 text-indigo-600" />
                    শিক্ষার্থীর অফিসিয়াল প্রত্যয়নপত্র (Certificate)
                  </h3>
                  <p className="text-xs text-gray-500">
                    বিদ্যালয় কর্তৃপক্ষ কর্তৃক অনুমোদিত প্রত্যয়নপত্রসমূহ এখান থেকে সরাসরি প্রিভিউ, ডাউনলোড বা প্রিন্ট করুন
                  </p>
                </div>
                <span className="text-xs font-semibold px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200">
                  মোট অনুমোদিত সনদ: {childCertificates.length} টি
                </span>
              </div>

              {childCertificates.length === 0 ? (
                <div className="text-center py-12 bg-gray-50 rounded-xl border border-dashed border-gray-300">
                  <Award className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <h4 className="text-sm font-bold text-gray-700">কোনো প্রত্যয়নপত্র পাওয়া যায়নি</h4>
                  <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
                    {activeStudent.nameBangla}-এর জন্য এখনো কোনো প্রত্যয়নপত্র অনুমোদন করা হয়নি। প্রয়োজন হলে প্রধান শিক্ষক কার্যালয়ে আবেদন করুন।
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {childCertificates.map((cert) => (
                    <div
                      key={cert.id}
                      className="border border-indigo-100 bg-gradient-to-br from-white to-indigo-50/30 rounded-xl p-5 shadow-sm hover:shadow transition space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2 border-b border-indigo-100 pb-3">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded">
                            {cert.type === 'class_five_six_transfer' ? '৫ম হতে ৬ষ্ঠ শ্রেণিতে ভর্তি প্রত্যয়নপত্র' : 'অফিসিয়াল প্রত্যয়নপত্র'}
                          </span>
                          <h4 className="font-bold text-gray-900 text-base mt-1">
                            {cert.studentNameBangla}
                          </h4>
                          <p className="text-xs text-gray-600">
                            রোল: {cert.rollNo} | শ্রেণি: {cert.classId} | শাখা: {cert.section}
                          </p>
                        </div>
                        <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                          অনুমোদিত ✓
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs text-gray-600">
                        <div className="flex justify-between">
                          <span className="text-gray-500">স্মারক নং:</span>
                          <span className="font-mono font-bold text-gray-800">{cert.serialNo}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">ইস্যুর তারিখ:</span>
                          <span className="font-mono text-gray-800">{cert.issueDate}</span>
                        </div>
                        {cert.type === 'class_five_six_transfer' && cert.gpa && (
                          <div className="flex justify-between">
                            <span className="text-gray-500">প্রাপ্ত জিপিএ:</span>
                            <span className="font-bold text-indigo-700">GPA {cert.gpa.toFixed(2)} ({cert.grade})</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-gray-500">আচরণ ও স্বভাব:</span>
                          <span className="font-bold text-gray-800">{cert.conduct}</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-indigo-50 flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedChildCert(cert)}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                        >
                          <Award className="w-3.5 h-3.5" />
                          সম্পূর্ণ সনদ দেখুন
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 6: Forms */}
          {activePortalTab === 'forms' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
              <h3 className="text-lg font-bold text-gray-900">বিদ্যালয়ের ফরম ও আবেদনপত্র</h3>
              <p className="text-xs text-gray-500">অভিভাবকদের ব্যবহারের জন্য অফিসিয়াল ফর্ম ও নির্দেশনাবলী</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 flex items-center justify-between">
                  <div>
                    <h5 className="font-bold text-gray-800 text-sm">ছুটির আবেদন ফরম</h5>
                    <p className="text-xs text-gray-500">অসুস্থতা বা জরুরি প্রয়োজনে ছুটির দরখাস্ত</p>
                  </div>
                  <button onClick={() => window.print()} className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold">
                    ডাউনলোড
                  </button>
                </div>

                <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 flex items-center justify-between">
                  <div>
                    <h5 className="font-bold text-gray-800 text-sm">শিক্ষার্থী তথ্য হালনাগাদ ফরম</h5>
                    <p className="text-xs text-gray-500">ঠিকানা বা মোবাইল নম্বর পরিবর্তনের আবেদন</p>
                  </div>
                  <button onClick={() => window.print()} className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold">
                    ডাউনলোড
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab 7: Chapter Hand Notes (Strictly published notes for this child's class) */}
          {activePortalTab === 'handnotes' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-indigo-600" />
                    {activeStudent.nameBangla}-এর শ্রেণিভিত্তিক হ্যান্ডনোট ও পাঠ্য উপকরণ
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    শ্রেণি: {activeStudent.classId} • অনুমোদিত ও প্রকাশিত সরকারি শিক্ষাক্রমভিত্তিক হ্যান্ডনোট
                  </p>
                </div>

                <input
                  type="text"
                  placeholder="বিষয় বা অধ্যায় খুঁজুন..."
                  value={handNoteSearchQuery}
                  onChange={(e) => setHandNoteSearchQuery(e.target.value)}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs w-60 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Notes list */}
              {(() => {
                const childNotes = chapterHandNotes.filter((n) => {
                  if (n.status !== 'published') return false;
                  if (n.classId !== activeStudent.classId) return false;
                  if (handNoteSearchQuery.trim()) {
                    const q = handNoteSearchQuery.toLowerCase();
                    return (
                      n.subjectNameBangla.toLowerCase().includes(q) ||
                      n.chapterTitleBangla.toLowerCase().includes(q) ||
                      (n.chapterIntroduction || '').toLowerCase().includes(q)
                    );
                  }
                  return true;
                });

                if (childNotes.length === 0) {
                  return (
                    <div className="py-12 text-center text-gray-500 text-xs space-y-2">
                      <BookOpen className="w-8 h-8 text-gray-300 mx-auto" />
                      <p>এই শ্রেণির জন্য এখনো কোনো হ্যান্ডনোট প্রকাশিত হয়নি।</p>
                      <p className="text-gray-400">বিষয় শিক্ষক হ্যান্ডনোট প্রস্তুত করে প্রধান শিক্ষকের অনুমোদন সাপেক্ষে প্রকাশ করবেন।</p>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {childNotes.map((note) => (
                      <div
                        key={note.id}
                        className="p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-2.5 hover:shadow-sm transition"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-indigo-800 bg-indigo-100 px-2.5 py-0.5 rounded-full">
                            {note.subjectNameBangla}
                          </span>
                          <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold border border-emerald-200">
                            অনুমোদিত ও প্রকাশিত ✓
                          </span>
                        </div>

                        <h4 className="font-bold text-gray-900 text-sm">
                          অধ্যায় {note.chapterNo}: {note.chapterTitleBangla}
                        </h4>

                        <p className="text-xs text-gray-600 line-clamp-2">
                          {note.chapterIntroduction || 'অধ্যায়টির বিস্তারিত শিখনফল ও মডেল প্রশ্নোত্তর সংযুক্ত রয়েছে।'}
                        </p>

                        <div className="pt-2 border-t border-gray-200 flex items-center justify-between text-xs">
                          <span className="text-gray-500 text-[11px]">
                            প্রস্তুতকারক: {note.authorName}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                setViewingChildHandNote(note);
                                trackHandNoteActivity(note.id, 'view');
                              }}
                              className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold text-xs shadow-sm flex items-center gap-1"
                            >
                              হ্যান্ডনোট পড়ুন →
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Child Hand Note Viewer Modal */}
          {viewingChildHandNote && (
            <div className="fixed inset-0 z-50 bg-black/75 p-3 sm:p-6 flex items-center justify-center overflow-y-auto">
              <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
                <div className="bg-indigo-950 text-white p-4 flex items-center justify-between no-print">
                  <div>
                    <h4 className="font-bold text-sm text-indigo-200">
                      {schoolInfo.nameBangla}
                    </h4>
                    <p className="text-xs text-gray-300">
                      {viewingChildHandNote.subjectNameBangla} • অধ্যায় {viewingChildHandNote.chapterNo}: {viewingChildHandNote.chapterTitleBangla}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        trackHandNoteActivity(viewingChildHandNote.id, 'download');
                        window.print();
                      }}
                      className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      প্রিন্ট / PDF
                    </button>
                    <button
                      onClick={() => setViewingChildHandNote(null)}
                      className="p-1.5 text-gray-400 hover:text-white rounded-lg"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="p-6 overflow-y-auto space-y-4 text-xs text-gray-800">
                  <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-lg space-y-1">
                    <p className="font-bold text-indigo-950 text-sm">
                      অধ্যায় পরিচিতি:
                    </p>
                    <p className="text-gray-700">{viewingChildHandNote.chapterIntroduction}</p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="font-bold text-gray-900 text-sm">সহজ ব্যাখ্যা:</p>
                    <p className="text-gray-700 whitespace-pre-line leading-relaxed">
                      {viewingChildHandNote.easyExplanation}
                    </p>
                  </div>

                  {viewingChildHandNote.wordMeanings && viewingChildHandNote.wordMeanings.length > 0 && (
                    <div className="space-y-2 pt-2 border-t">
                      <p className="font-bold text-gray-900 text-sm">গুরুত্বপূর্ণ শব্দার্থ:</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {viewingChildHandNote.wordMeanings.map((wm: any, i: number) => (
                          <div key={i} className="p-2 bg-gray-50 border rounded text-xs">
                            <span className="font-bold text-gray-900">{wm.word}</span>: <span className="font-semibold text-emerald-800">{wm.banglaMeaning}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {viewingChildHandNote.shortQuestions && viewingChildHandNote.shortQuestions.length > 0 && (
                    <div className="space-y-2 pt-2 border-t">
                      <p className="font-bold text-gray-900 text-sm">সংক্ষিপ্ত প্রশ্নোত্তর:</p>
                      {viewingChildHandNote.shortQuestions.map((sq: any, i: number) => (
                        <div key={i} className="p-2.5 bg-gray-50 rounded border text-xs space-y-0.5">
                          <p className="font-bold text-gray-900">প্রশ্ন {i + 1}: {sq.question}</p>
                          <p className="text-gray-700">উত্তর: {sq.answer}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {viewingChildHandNote.examPrepNotes && viewingChildHandNote.examPrepNotes.length > 0 && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg space-y-1">
                      <p className="font-bold text-emerald-950">পরীক্ষার বিশেষ টিপস:</p>
                      <ul className="list-disc list-inside text-gray-700 space-y-0.5">
                        {viewingChildHandNote.examPrepNotes.map((tip: string, i: number) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
