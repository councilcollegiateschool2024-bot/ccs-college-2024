import React, { useState, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import { Student } from '../types';
import { authService } from '../utils/apiClient';
import { normalizeMobile } from '../utils/accountStatusUtils';
import {
  Smartphone,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  Users,
  CalendarCheck,
  CalendarDays,
  Award,
  Receipt,
  FileText,
  Lock,
  Unlock,
  Printer,
  Download,
  LogOut,
  RefreshCw,
  Phone,
  BookOpen,
  X,
  KeyRound,
  Eye,
  EyeOff,
} from 'lucide-react';
import { ExamRoutineStudentCopy } from '../components/routines/ExamRoutineStudentCopy';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { PrintableReceipt } from '../components/PrintableReceipt';
import { OfficialLogo } from '../components/OfficialLogo';
import { DashboardNoticeSlider } from '../components/dashboard/DashboardNoticeSlider';
import { UserAvatar } from '../components/common/UserAvatar';
import {
  HomeLeaveSummaryCard,
  HomeLeaveQuickModal,
} from '../components/leave/HomeLeaveQuickModal';
import { exportElementToPdf } from '../utils/pdfExport';
import { getClassNameLocalized, getSectionNameLocalized, localizeServerMessage } from '../data/translations';
import { formatTime12HourLocalized, localizeDigits } from '../utils/dateUtils';
import {
  localizeAddressFull,
  localizeConduct,
  localizeCertificatePurpose,
  transliterateBanglaToLatin,
  containsBanglaScript,
} from '../utils/localizationHelpers';
import {
  resolveCertificateGender,
  getCertificatePronouns,
} from '../utils/certificateGrammar';

interface GuardianPortalScreenProps {
  onOpenNoticeDetail?: (noticeId: string) => void;
}

export const GuardianPortalScreen: React.FC<GuardianPortalScreenProps> = ({
  onOpenNoticeDetail,
}) => {
  const {
    students,
    classes,
    studentAttendance,
    results,
    feeReceipts,
    exams,
    subjects,
    certificates,
    guardianUser,
    setGuardianUser,
    currentUser,
    isAuthenticated,
    currentRole,
    loginUser,
    logoutUser,
    guardianLinkRequests,
    submitGuardianLinkRequest,
    verifyExamFeeEligibility,
    schoolInfo,
    chapterHandNotes,
    trackHandNoteActivity,
    examRoutineConfigs,
    findClassRoutineConfig,
    leaveApplications,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
    formatMoneyLoc,
  } = useSchool();

  const isBn = language === 'bn';

  // Auth States (Direct Mobile + Password Login — No OTP required for login)
  const [mobileInput, setMobileInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPasswordInput, setShowPasswordInput] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Case A: Child link request form for unlinked guardians
  const [linkStudentName, setLinkStudentName] = useState('');
  const [linkAdmissionNo, setLinkAdmissionNo] = useState('');
  const [linkClassId, setLinkClassId] = useState('class_5');
  const [linkRollNo, setLinkRollNo] = useState('');
  const [linkRelation, setLinkRelation] = useState<'father' | 'mother' | 'guardian'>('father');
  const [linkNotes, setLinkNotes] = useState('');
  const [linkFeedback, setLinkFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  // Selected Child & Active Subtab
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedRoutineExamId, setSelectedRoutineExamId] = useState<string>(() => exams[0]?.id || 'exam-2026-term1');
  const [activePortalTab, setActivePortalTab] = useState<
    'overview' | 'attendance' | 'results' | 'fees' | 'admit_card' | 'exam_routine' | 'certificates' | 'forms' | 'handnotes'
  >('overview');
  const [selectedChildCert, setSelectedChildCert] = useState<any | null>(null);
  const [viewingChildHandNote, setViewingChildHandNote] = useState<any | null>(null);
  const [handNoteSearchQuery, setHandNoteSearchQuery] = useState('');
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Printable receipt modal
  const [viewingReceipt, setViewingReceipt] = useState<any | null>(null);

  // Admit Card verification state
  const [admitEligibility, setAdmitEligibility] = useState<{
    [examId: string]: { eligible: boolean; reason: string; isWaiver?: boolean };
  }>({});
  const [verifyingAdmit, setVerifyingAdmit] = useState(false);
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);

  const activeGuardianAccount = useMemo(() => {
    if (!isAuthenticated || currentRole !== 'guardian' || !currentUser) {
      return null;
    }
    return {
      name: currentUser.name,
      mobile: currentUser.mobile,
      childrenIds: currentUser.childrenIds || [],
    };
  }, [isAuthenticated, currentRole, currentUser]);

  // STRICT SECURITY: NEVER match students by mobile number! Only expose server-approved childrenIds.
  const linkedStudents = useMemo(() => {
    if (!activeGuardianAccount) return [];
    const approvedIds = activeGuardianAccount.childrenIds || [];
    if (approvedIds.length === 0) return [];
    return students.filter((s) => approvedIds.includes(s.id));
  }, [students, activeGuardianAccount]);

  const activeStudent: Student | undefined = useMemo(() => {
    if (selectedStudentId) {
      return linkedStudents.find((s) => s.id === selectedStudentId) || linkedStudents[0];
    }
    return linkedStudents[0];
  }, [linkedStudents, selectedStudentId]);

  const guardianLeaveHistory = useMemo(() => {
    const childIdSet = new Set(linkedStudents.map((s) => s.id));
    return (leaveApplications || []).filter(
      (l) =>
        (l.applicantType === 'student' && childIdSet.has(l.applicantId)) ||
        (currentUser?.userId && l.submittedByUserId === currentUser.userId)
    );
  }, [linkedStudents, leaveApplications, currentUser?.userId]);

  const guardianPendingLeavesCount = useMemo(
    () => guardianLeaveHistory.filter((l) => l.status === 'pending').length,
    [guardianLeaveHistory]
  );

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

  const studentResults = useMemo(() => {
    if (!activeStudent) return [];
    return results.filter((r) => {
      if (r.studentId !== activeStudent.id) return false;
      const ex = exams.find((e) => e.id === r.examId);
      return ex?.isResultPublished === true || ex?.publicationStatus === 'published';
    });
  }, [results, activeStudent, exams]);

  const studentReceipts = useMemo(() => {
    if (!activeStudent) return [];
    return feeReceipts.filter(
      (r) =>
        r.studentId === activeStudent.id &&
        !r.isDeleted &&
        !r.isReversed &&
        (!r.paymentStatus || r.paymentStatus === 'verified')
    );
  }, [feeReceipts, activeStudent]);

  const childPublishedRoutinesCount = useMemo(() => {
    if (!activeStudent) return 0;
    return (examRoutineConfigs || []).filter(
      (c) =>
        (c.status === 'published' || Boolean(c.publishedVersion && c.publishedSlots)) &&
        (!c.classId || c.classId === activeStudent.classId) &&
        c.classStatuses?.[activeStudent.classId]?.status !== 'off' &&
        c.classStatuses?.[activeStudent.classId]?.status !== 'postponed'
    ).length;
  }, [examRoutineConfigs, activeStudent]);

  const feeSummary = useMemo(() => {
    const totalPaid = studentReceipts.reduce((sum, r) => sum + r.amount, 0);
    const lastReceipt = studentReceipts[0];
    const latestDue = lastReceipt ? lastReceipt.remainingDue : 0;
    return { totalPaid, latestDue, receiptsCount: studentReceipts.length };
  }, [studentReceipts]);

  const childCertificates = useMemo(() => {
    if (!activeStudent) return [];
    return (certificates || []).filter((c) => c.studentId === activeStudent.id && c.status === 'approved');
  }, [certificates, activeStudent]);

  // Export child certificate as A4 Landscape PDF
  const handleDownloadChildPdf = async () => {
    if (!selectedChildCert) return;
    const element = document.getElementById('guardian-certificate-paper');
    if (!element) return;
    setIsDownloadingPdf(true);
    try {
      const studentName = (selectedChildCert.studentNameEnglish || selectedChildCert.studentNameBangla || 'Student')
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9_\u0980-\u09FF]/g, '');
      const roll = selectedChildCert.rollNo;
      await exportElementToPdf({
        element,
        filename: `CCS_Certificate_${studentName}_Roll_${roll}.pdf`,
        orientation: 'landscape',
        format: 'a4',
        pixelRatio: 2,
        quality: 0.98,
        margin: 0,
      });
    } catch (err) {
      console.error('Child certificate PDF generation error:', err);
      window.print();
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleGuardianPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const clean = normalizeMobile(mobileInput);
    if (clean.length !== 11 || !clean.startsWith('01')) {
      setAuthError(
        pickLang(
          'সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন (যেমন: 01712345678)।',
          'Please enter a valid 11-digit mobile number (e.g. 01712345678).'
        )
      );
      return;
    }

    if (!passwordInput) {
      setAuthError(pickLang('পাসওয়ার্ড প্রদান করুন।', 'Please enter your password.'));
      return;
    }

    setIsLoading(true);
    try {
      const data = await authService.loginWithPassword(clean, passwordInput, language);
      if (data.user && data.token) {
        loginUser(
          {
            userId: data.user.userId,
            role: data.user.role,
            name: data.user.name || pickLang('অভিভাবক', 'Guardian'),
            mobile: data.user.mobile || clean,
            token: data.token,
            childrenIds: data.user.childrenIds || [],
            accountType: data.user.accountType || data.user.role,
            linkingStatus: data.user.linkingStatus || 'unlinked',
            permissions: data.user.permissions || ['profile', 'applications', 'notices'],
          },
          data.token
        );
      }
      setGuardianUser({
        mobile: data.user?.mobile || clean,
        name: data.user?.name || pickLang('অভিভাবক', 'Guardian'),
      });
      setPasswordInput('');
    } catch (err: any) {
      setAuthError(localizeServerMessage(err.message, language));
    } finally {
      setIsLoading(false);
    }
  };

  const checkAdmitCard = async (examId: string) => {
    if (!activeStudent) return;
    setVerifyingAdmit(true);
    try {
      const result = await verifyExamFeeEligibility(activeStudent.id, examId);
      setAdmitEligibility((prev) => ({
        ...prev,
        [examId]: {
          ...result,
          reason: localizeServerMessage(result.reason, language),
        },
      }));
    } finally {
      setVerifyingAdmit(false);
    }
  };

  const handleLogout = async () => {
    setGuardianUser(null);
    setMobileInput('');
    setPasswordInput('');
    setSelectedStudentId('');
    if (isAuthenticated) {
      await logoutUser();
    }
  };

  const schoolDisplayName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);

  // ---------------- VIEW 1: GUARDIAN LOGIN SCREEN (Password Login Only) ----------------
  if (!activeGuardianAccount) {
    return (
      <div className="max-w-md mx-auto my-8 space-y-6">
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl mx-auto flex items-center justify-center shadow-inner">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">
              {pickLang('অভিভাবক নিরাপদ পোর্টাল', 'Guardian Secure Portal')}
            </h2>
            <p className="text-sm text-gray-500">
              {schoolDisplayName}
              <br />
              <span className="text-xs text-indigo-600 font-medium">
                {pickLang('নিবন্ধিত মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে প্রবেশ করুন', 'Sign in with Registered Mobile Number & Password')}
              </span>
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form method="post" autoComplete="on" onSubmit={handleGuardianPasswordLogin} className="space-y-4">
            <div>
              <label htmlFor="guardian-login-mobile" className="block text-xs font-bold text-gray-700 mb-1">
                {pickLang('নিবন্ধিত মোবাইল নম্বর *', 'Registered Mobile Number *')}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="guardian-login-mobile"
                  name="username"
                  type="tel"
                  inputMode="tel"
                  autoComplete="username"
                  placeholder="017xxxxxxxx"
                  value={mobileInput}
                  onChange={(e) => setMobileInput(e.target.value)}
                  required
                  className="w-full pl-9 pr-3 py-2.5 border rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="guardian-login-password" className="block text-xs font-bold text-gray-700 mb-1">
                {pickLang('পাসওয়ার্ড *', 'Password *')}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="guardian-login-password"
                  name="password"
                  type={showPasswordInput ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  required
                  className="w-full pl-9 pr-10 py-2.5 border rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswordInput((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-indigo-700 cursor-pointer"
                >
                  {showPasswordInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              {isLoading
                ? pickLang('যাচাই করা হচ্ছে...', 'Signing in...')
                : pickLang('লগইন করুন', 'Log In')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ---------------- VIEW 2: AUTHENTICATED GUARDIAN DASHBOARD ----------------
  return (
    <div className="space-y-6">
      {viewingReceipt && (
        <PrintableReceipt receipt={viewingReceipt} onClose={() => setViewingReceipt(null)} />
      )}

      {/* Child Certificate Modal — STRICT A4 LANDSCAPE (297mm x 210mm), NO PHONE NUMBERS, NO "অফিসিয়াল সিলমোহর" */}
      {selectedChildCert && (
        <div className="fixed inset-0 z-50 bg-black/80 overflow-y-auto p-2 sm:p-4 flex justify-center items-start print:p-0 print:bg-white print:static print:inset-auto print:block">
          <style>{`@media print { @page { size: A4 landscape; margin: 0; } }`}</style>
          <div className="my-2 sm:my-4 bg-white rounded-2xl max-w-[1160px] w-full p-4 sm:p-6 shadow-2xl space-y-4 print:shadow-none print:p-0 print:rounded-none print:m-0 print:w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 print:hidden">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  {pickLang(
                    `${selectedChildCert.studentNameBangla}-এর প্রত্যয়নপত্র`,
                    `Certificate of ${selectedChildCert.studentNameEnglish || selectedChildCert.studentNameBangla}`
                  )}
                </h3>
                <p className="text-xs text-gray-500">
                  {pickLang('স্মারক নং:', 'Serial No:')} {selectedChildCert.serialNo} • {pickLang('অনুমোদিত ✓', 'Approved ✓')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadChildPdf}
                  disabled={isDownloadingPdf}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-800 text-white rounded-lg hover:bg-emerald-900 text-xs font-bold shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>{isDownloadingPdf ? pickLang('PDF হচ্ছে...', 'Generating PDF...') : pickLang('PDF ডাউনলোড (A4 Landscape)', 'Download PDF (A4 Landscape)')}</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-xs font-bold shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>{pickLang('প্রিন্ট করুন', 'Print')}</span>
                </button>
                <button
                  onClick={() => setSelectedChildCert(null)}
                  className="px-3.5 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-bold hover:bg-gray-200"
                >
                  {pickLang('বন্ধ করুন', 'Close')}
                </button>
              </div>
            </div>

            {/* Official A4 Landscape Certificate Sheet (297mm x 210mm) — NO Phone Numbers, NO Seal Label */}
            <div className="overflow-x-auto pb-2 print:overflow-visible print:pb-0">
              <div
                id="guardian-certificate-paper"
                className="mx-auto w-[297mm] min-h-[210mm] border-4 border-double border-indigo-950/50 p-10 bg-gradient-to-b from-amber-50/20 via-white to-amber-50/20 relative shadow-sm flex flex-col justify-between box-border print:shadow-none"
                style={{
                  fontFamily: isBn
                    ? "'Hind Siliguri', 'Noto Sans Bengali', sans-serif"
                    : "'Georgia', 'Times New Roman', serif",
                }}
              >
                {/* Header */}
                <div className="relative border-b-2 border-indigo-900/30 pb-4 mb-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-shrink-0">
                      <OfficialLogo size={68} />
                    </div>
                    <div className="text-center flex-1">
                      <h1 className="text-3xl font-black text-indigo-950 font-serif tracking-tight">
                        {isBn
                          ? schoolDisplayName
                          : containsBanglaScript(schoolDisplayName)
                          ? transliterateBanglaToLatin(schoolDisplayName)
                          : schoolDisplayName}
                      </h1>
                      {isBn && (
                        <p className="text-sm font-bold text-indigo-900 tracking-wide font-serif mt-0.5">
                          {schoolInfo.nameEnglish}
                        </p>
                      )}
                      <p className="text-xs text-gray-600 mt-1">
                        {localizeAddressFull(pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish), language)} |{' '}
                        {pickLang('স্থাপিত:', 'Est.:')} {formatNumLoc(schoolInfo.established)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 text-xs font-bold text-gray-700 flex-shrink-0">
                      <span className="font-mono bg-indigo-50 px-2.5 py-1 rounded border border-indigo-200">
                        {pickLang('স্কুল কোড:', 'School Code:')} <b>{localizeDigits(schoolInfo.schoolCode, language)}</b>
                      </span>
                      <span className="font-mono bg-indigo-50 px-2.5 py-1 rounded border border-indigo-200">
                        EMIS: <b>{localizeDigits(schoolInfo.emisCode, language)}</b>
                      </span>
                    </div>
                  </div>

                  <div className="text-center mt-3">
                    <div className="inline-block bg-indigo-950 text-amber-300 px-8 py-1.5 rounded-md text-base font-bold shadow-sm border border-indigo-900">
                      {selectedChildCert.type === 'class_five_six_transfer'
                        ? pickLang(
                            'পঞ্চম শ্রেণি সমাপনী ও উচ্চতর শ্রেণিতে ভর্তির প্রশংসাপত্র',
                            'Certificate of Class Five Completion & Higher Study'
                          )
                        : pickLang(
                            'অধ্যয়নরত প্রাতিষ্ঠানিক প্রত্যয়নপত্র',
                            'Official Institutional Studentship Certificate'
                          )}
                    </div>
                  </div>
                </div>

                {/* Serial & Date */}
                <div className="flex items-center justify-between text-sm font-semibold text-gray-700 mb-4 px-2">
                  <div>
                    {pickLang('স্মারক নং:', 'Serial No:')}{' '}
                    <span className="font-mono font-bold text-indigo-950 bg-indigo-50 px-2.5 py-1 rounded border border-indigo-200">
                      {selectedChildCert.serialNo}
                    </span>
                  </div>
                  <div>
                    {pickLang('ইস্যু তারিখ:', 'Issue Date:')}{' '}
                    <span className="font-mono font-bold text-gray-900 bg-gray-50 px-2.5 py-1 rounded border border-gray-200">
                      {formatDateLoc(selectedChildCert.issueDate)}
                    </span>
                  </div>
                </div>

                {/* Body */}
                <div className="text-base leading-relaxed text-gray-800 space-y-3 text-justify px-2 my-auto">
                  {isBn ? (
                    <>
                      <p>
                        এই মর্মে প্রত্যয়ন করা যাইতেছে যে,{' '}
                        <strong className="text-indigo-950 font-bold px-1 text-lg underline decoration-indigo-300 underline-offset-4">
                          {selectedChildCert.studentNameBangla}
                        </strong>
                        , পিতা:{' '}
                        <strong className="text-gray-950 font-bold">{selectedChildCert.fatherNameBangla}</strong>
                        , মাতা:{' '}
                        <strong className="text-gray-950 font-bold">{selectedChildCert.motherNameBangla}</strong>
                        , জন্ম তারিখ:{' '}
                        <strong className="font-mono font-bold text-indigo-900">
                          {formatDateLoc(selectedChildCert.dob)}
                        </strong>
                        {selectedChildCert.birthRegNo && (
                          <span>
                            , অনলাইন জন্মনিবন্ধন নম্বর:{' '}
                            <strong className="font-mono font-bold text-indigo-950">{selectedChildCert.birthRegNo}</strong>
                          </span>
                        )}
                        । সে এই বিদ্যালয়ের{' '}
                        <strong className="text-indigo-950 font-bold">
                          {getClassNameLocalized(selectedChildCert.classId, 'bn')}
                        </strong>{' '}
                        শ্রেণির শাখা- <strong className="font-bold">{getSectionNameLocalized(selectedChildCert.section, 'bn')}</strong>, রোল নম্বর-{' '}
                        <strong className="font-mono font-bold text-indigo-950">{formatNumLoc(selectedChildCert.rollNo)}</strong>-এর একজন নিয়মিত ও সফল শিক্ষার্থী।
                      </p>

                      {selectedChildCert.type === 'class_five_six_transfer' ? (
                        <p>
                          সে {formatNumLoc(selectedChildCert.session)} শিক্ষাবর্ষে কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ হতে পঞ্চম শ্রেণির সমাপনী মূল্যায়ন সফলতার সাথে সম্পন্ন করিয়াছে এবং জিপিএ-{' '}
                          <strong className="font-mono text-indigo-950 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                            {selectedChildCert.gpa?.toFixed(2) || '5.00'}
                          </strong>{' '}
                          (গ্রেড: {selectedChildCert.grade || 'A+'}) অর্জন করিয়াছে। বর্তমানে সে সরকারি শিক্ষাবিধির নিয়মানুযায়ী উচ্চতর শ্রেণিতে ভর্তির জন্য উপযুক্ত বিবেচিত হইয়াছে।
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
                          {selectedChildCert.purpose || 'উচ্চতর শ্রেণিতে ভর্তি ও ভবিষ্যৎ শিক্ষাকার্যক্রমের জন্য প্রদত্ত'}
                        </span>
                        । আমি তাহার জীবনের সর্বাঙ্গীন মঙ্গল, সুস্বাস্থ্য ও উত্তরোত্তর ভবিষ্যৎ শিক্ষাজীবনের সার্বিক সাফল্য কামনা করি।
                      </p>
                    </>
                  ) : (
                    (() => {
                      const matchedCertStudent =
                        students.find((s) => s.id === selectedChildCert.studentId) || activeStudent;
                      const certGender = resolveCertificateGender(
                        selectedChildCert.gender,
                        matchedCertStudent
                      );
                      const p = getCertificatePronouns(certGender);
                      const engStudentName =
                        selectedChildCert.studentNameEnglish ||
                        transliterateBanglaToLatin(selectedChildCert.studentNameBangla || '');
                      const engFatherName =
                        selectedChildCert.fatherNameEnglish ||
                        transliterateBanglaToLatin(selectedChildCert.fatherNameBangla || '');
                      const engMotherName =
                        selectedChildCert.motherNameEnglish ||
                        transliterateBanglaToLatin(selectedChildCert.motherNameBangla || '');

                      return (
                        <>
                          <p>
                            I certify that{' '}
                            <strong className="text-indigo-950 font-bold px-1 text-lg underline decoration-indigo-300 underline-offset-4">
                              {engStudentName}
                            </strong>{' '}
                            is the {p.relation} of{' '}
                            <strong className="text-gray-950 font-bold">{engFatherName}</strong> and{' '}
                            <strong className="text-gray-950 font-bold">{engMotherName}</strong>.{' '}
                            {p.possCap} date of birth is{' '}
                            <strong className="font-mono font-bold text-indigo-900">
                              {localizeDigits(formatDateLoc(selectedChildCert.dob), 'en')}
                            </strong>
                            {selectedChildCert.birthRegNo ? (
                              <>
                                , with Online Birth Registration No.{' '}
                                <strong className="font-mono font-bold text-indigo-950">
                                  {localizeDigits(selectedChildCert.birthRegNo, 'en')}
                                </strong>
                              </>
                            ) : null}
                            . {p.subjCap} {p.isVerb} a regular student of{' '}
                            <strong className="text-indigo-950 font-bold">
                              {getClassNameLocalized(selectedChildCert.classId, 'en')}
                            </strong>
                            , Section{' '}
                            <strong className="font-bold">
                              {getSectionNameLocalized(selectedChildCert.section, 'en')}
                            </strong>
                            , Roll No.{' '}
                            <strong className="font-mono font-bold text-indigo-950">
                              {selectedChildCert.rollNo}
                            </strong>{' '}
                            at {schoolInfo.nameEnglish}.
                          </p>

                          {selectedChildCert.type === 'class_five_six_transfer' ? (
                            <p>
                              {p.subjCap} successfully completed the Class Five Final Assessment in the{' '}
                              {localizeDigits(selectedChildCert.session, 'en')} academic session and achieved GPA{' '}
                              <strong className="font-mono text-indigo-950 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                                {selectedChildCert.gpa?.toFixed(2) || '5.00'}
                              </strong>{' '}
                              (Grade: {selectedChildCert.grade || 'A+'}). {p.subjCap} {p.isVerb} now eligible for admission to the next higher level in accordance with institutional and government academic regulations.
                            </p>
                          ) : (
                            <p>
                              {p.subjCap} {p.isVerb} sincere, obedient, and attentive to {p.poss} studies.{' '}
                              {p.possCap} conduct and character are{' '}
                              <strong className="text-indigo-950 font-bold">
                                {localizeConduct(selectedChildCert.conduct, 'en')}
                              </strong>
                              .
                            </p>
                          )}

                          <p>
                            Purpose of Issuance:{' '}
                            <span className="font-semibold text-gray-800">
                              {localizeCertificatePurpose(
                                selectedChildCert.purpose,
                                selectedChildCert.type,
                                'en'
                              )}
                            </span>
                            . I wish {p.obj} every success in life.
                          </p>
                        </>
                      );
                    })()
                  )}
                </div>

                {/* Bottom Signature Section ONLY — NO Seal Label Box, NO Phone Numbers */}
                <div className="pt-10 mt-6 flex items-end justify-end border-t border-dashed border-gray-300 px-6">
                  <div className="text-center min-w-[260px]">
                    <div className="h-20 flex items-end justify-center pb-2" />
                    <div className="w-64 border-t-2 border-gray-900 mx-auto pt-2">
                      <p className="text-base font-bold text-gray-900 leading-tight">
                        {pickLang('প্রধান শিক্ষক', 'Headteacher')}
                      </p>
                      <p className="text-xs font-semibold text-gray-800 mt-0.5 leading-snug">
                        {schoolDisplayName}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Portal Top Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Users className="w-6 h-6 text-indigo-600" />
              {pickLang('অভিভাবক পোর্টাল', 'Guardian Portal')}
            </h1>
            <p className="text-xs text-gray-500">
              {pickLang('নিবন্ধিত নম্বর:', 'Registered Mobile:')}{' '}
              <span className="font-mono font-bold text-indigo-900">{activeGuardianAccount.mobile}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {linkedStudents.length > 1 && (
            <div className="flex items-center gap-2 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-200">
              <span className="text-xs font-bold text-indigo-950">
                {pickLang('সন্তান নির্বাচন করুন:', 'Select Student:')}
              </span>
              <select
                value={activeStudent?.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="bg-white border rounded-lg text-xs font-bold px-2 py-1 outline-none text-indigo-900"
              >
                {linkedStudents.map((child) => (
                  <option key={child.id} value={child.id}>
                    {pickLang(child.nameBangla, child.nameEnglish || child.nameBangla)} (
                    {getClassNameLocalized(child.classId, language)}, {pickLang('রোল:', 'Roll:')} {formatNumLoc(child.rollNo)})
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
            {pickLang('লগআউট', 'Logout')}
          </button>
        </div>
      </div>

      {/* Unlinked Guardian Isolation Notice, Quick Leave Card & Link Request Form */}
      {linkedStudents.length === 0 ? (
        <div className="space-y-4">
          <HomeLeaveSummaryCard
            mode="apply"
            pendingCount={guardianPendingLeavesCount}
            totalCount={guardianLeaveHistory.length}
            onOpenModal={() => setIsLeaveModalOpen(true)}
            className="max-w-md"
          />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {pickLang('সন্তান সংযুক্তি অপেক্ষমাণ / অনুমোদিত নয়', 'No Approved Child Link Yet')}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {pickLang(
                    'নিরাপত্তার স্বার্থে কেবল মোবাইল নম্বর নিবন্ধিত থাকলেই কোনো শিক্ষার্থীর তথ্য দেখা যায় না। আপনার সন্তান সিসিএস কলেজে অধ্যয়নরত হলে নিচের ফর্মের মাধ্যমে সংযুক্তির অনুরোধ পাঠান—প্রধান শিক্ষক যাচাই করে অনুমোদন দিলে সন্তানের সকল তথ্য দেখতে পারবেন।',
                    'For privacy protection, registering a mobile number never auto-exposes student records. If your child currently studies at CCS College, submit a verification link request below.'
                  )}
                </p>
              </div>
            </div>

            {linkFeedback && (
              <div
                className={`p-3 rounded-lg border text-xs font-semibold ${
                  linkFeedback.isError
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                {linkFeedback.text}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setLinkFeedback(null);
                const res = await submitGuardianLinkRequest({
                  studentName: linkStudentName,
                  admissionNo: linkAdmissionNo || undefined,
                  classId: linkClassId,
                  rollNo: linkRollNo ? Number(linkRollNo) : undefined,
                  relation: linkRelation,
                  notes: linkNotes || undefined,
                });
                setLinkFeedback({ text: res.message, isError: !res.success });
                if (res.success) {
                  setLinkStudentName('');
                  setLinkAdmissionNo('');
                  setLinkRollNo('');
                  setLinkNotes('');
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('শিক্ষার্থীর নাম*', 'Student Full Name*')}
                </label>
                <input
                  type="text"
                  required
                  value={linkStudentName}
                  onChange={(e) => setLinkStudentName(e.target.value)}
                  placeholder={pickLang('সন্তানের নাম লিখুন...', 'Enter student name...')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('শ্রেণি*', 'Class*')}
                  </label>
                  <select
                    value={linkClassId}
                    onChange={(e) => setLinkClassId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getClassNameLocalized(c, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('ভর্তি নং / রোল', 'Admission No / Roll')}
                  </label>
                  <input
                    type="text"
                    value={linkAdmissionNo}
                    onChange={(e) => setLinkAdmissionNo(e.target.value)}
                    placeholder="CCS-2024-001"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('রোল নম্বর', 'Roll Number')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={linkRollNo}
                    onChange={(e) => setLinkRollNo(e.target.value)}
                    placeholder="1"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('সম্পর্ক', 'Relation')}
                  </label>
                  <select
                    value={linkRelation}
                    onChange={(e) => setLinkRelation(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="father">{pickLang('পিতা', 'Father')}</option>
                    <option value="mother">{pickLang('মাতা', 'Mother')}</option>
                    <option value="guardian">{pickLang('অভিভাবক', 'Guardian')}</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg transition"
              >
                {pickLang('প্রধান শিক্ষকের যাচাইয়ের জন্য অনুরোধ পাঠান', 'Submit Child Link Verification Request')}
              </button>
            </form>

            {guardianLinkRequests.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <h4 className="text-xs font-bold text-slate-800">
                  {pickLang('আপনার দাখিলকৃত অনুরোধসমূহ', 'Your Submitted Link Requests')}
                </h4>
                {guardianLinkRequests.map((req) => (
                  <div key={req.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{req.studentName}</div>
                      <div className="text-[11px] text-slate-500">
                        {getClassNameLocalized(req.classId, language)} {req.admissionNo ? `· ${req.admissionNo}` : ''}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        req.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : req.status === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {req.status === 'approved'
                        ? pickLang('অনুমোদিত', 'Approved')
                        : req.status === 'rejected'
                        ? pickLang('বাতিল', 'Rejected')
                        : pickLang('অপেক্ষমাণ', 'Pending')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {pickLang('নতুন শিক্ষার্থী ভর্তির আবেদন', 'Apply for New Child Admission')}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {pickLang(
                'যদি আপনার সন্তান এখনো এই বিদ্যালয়ে ভর্তি না হয়ে থাকে, তবে সেটিংস -> "আমার আবেদনসমূহ (My Applications)" বিভাগ থেকে সরাসরি ভর্তির আবেদন জমা দিতে, আবেদনের অবস্থা দেখতে এবং অনুমোদনের পর তথ্য প্রিন্ট করতে পারবেন।',
                'If your child is not yet enrolled at CCS College, open Settings -> "My Applications" to submit a new admission application, track review status, and print your application copy.'
              )}
            </p>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 space-y-1.5">
              <div className="font-bold text-slate-900">
                {pickLang('তথ্য সুরক্ষা নিশ্চয়তা', 'Privacy Isolation Guarantee')}
              </div>
              <p>
                {pickLang(
                  'কোনো আনলিঙ্কড বা আবেদনকারী অভিভাবক অ্যাকাউন্ট থেকে অধ্যয়নরত অন্য কোনো শিক্ষার্থীর উপস্থিতি, ফলাফল বা আর্থিক তথ্য দেখা সম্পূর্ণরূপে নিষিদ্ধ।',
                  'Unlinked guardian and applicant accounts strictly have zero access to enrolled student attendance, results, or fee records.'
                )}
              </p>
            </div>
          </div>
          <div className="lg:col-span-2">
            <DashboardNoticeSlider onOpenNotice={onOpenNoticeDetail} />
          </div>
          </div>
        </div>
      ) : (
        activeStudent && (
          <div className="space-y-6">
            {/* Child Profile Banner */}
            <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-indigo-950 text-white rounded-2xl p-6 shadow-md flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <UserAvatar
                  type="student"
                  id={activeStudent.id}
                  name={pickLang(activeStudent.nameBangla, activeStudent.nameEnglish || activeStudent.nameBangla)}
                  size="xl"
                />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-2xl font-bold">
                      {pickLang(activeStudent.nameBangla, activeStudent.nameEnglish || activeStudent.nameBangla)}
                    </h2>
                    <span className="bg-indigo-700/80 text-xs px-2.5 py-0.5 rounded-full font-semibold border border-indigo-500">
                      {getClassNameLocalized(activeStudent.classId, language)} | {pickLang('রোল:', 'Roll:')} {formatNumLoc(activeStudent.rollNo)}
                    </span>
                  </div>
                  <p className="text-indigo-200 text-sm">
                    {isBn ? activeStudent.nameEnglish : activeStudent.nameBangla}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-indigo-200 mt-2">
                    <span>
                      {pickLang('ভর্তি নং:', 'Admission No:')}{' '}
                      <b className="text-white font-mono">{activeStudent.admissionNo}</b>
                    </span>
                    <span>
                      {pickLang('শাখা:', 'Section:')}{' '}
                      <b className="text-white">{getSectionNameLocalized(activeStudent.section, language)}</b>
                    </span>
                    <span>
                      {pickLang('সেশন:', 'Session:')}{' '}
                      <b className="text-white">{formatNumLoc(activeStudent.session)}</b>
                    </span>
                    <span>
                      {pickLang('জন্মনিবন্ধন:', 'Birth Reg:')}{' '}
                      <b className="text-white font-mono">{activeStudent.birthRegNo || pickLang('সংযুক্ত', 'Attached')}</b>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="bg-white/10 px-4 py-3 rounded-xl text-center border border-white/10">
                  <p className="text-xs text-indigo-200">{pickLang('উপস্থিতি হার', 'Attendance')}</p>
                  <p className="text-xl font-bold text-emerald-300">{formatNumLoc(attendanceStats.percentage)}%</p>
                </div>
                <div className="bg-white/10 px-4 py-3 rounded-xl text-center border border-white/10">
                  <p className="text-xs text-indigo-200">{pickLang('বকেয়া ফি', 'Due Fees')}</p>
                  <p className={`text-xl font-bold ${feeSummary.latestDue > 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                    {formatMoneyLoc(feeSummary.latestDue)}
                  </p>
                </div>
              </div>
            </div>

            {/* Single-Box Vertical Menu */}
            <VerticalMenuBox
              title={pickLang('অভিভাবক ও শিক্ষার্থী পোর্টাল মেনু', 'Guardian & Student Portal Menu')}
              activeId={activePortalTab}
              items={[
                { id: 'overview', label: pickLang('সারসংক্ষেপ', 'Overview'), icon: Users, onClick: () => setActivePortalTab('overview') },
                { id: 'handnotes', label: pickLang('পাঠ্য উপকরণ ও হ্যান্ডনোট', 'Study Notes & Handouts'), icon: BookOpen, onClick: () => setActivePortalTab('handnotes') },
                { id: 'attendance', label: pickLang('হাজিরা রিপোর্ট', 'Attendance Report'), icon: CalendarCheck, onClick: () => setActivePortalTab('attendance') },
                { id: 'results', label: pickLang('পরীক্ষার ফলাফল', 'Results & Marksheet'), icon: Award, onClick: () => setActivePortalTab('results') },
                { id: 'fees', label: pickLang('ফি ও রসিদ', 'Fees & Receipts'), icon: Receipt, onClick: () => setActivePortalTab('fees') },
                { id: 'exam_routine', label: pickLang('পরীক্ষার রুটিন', 'Exam Routine'), icon: CalendarDays, onClick: () => setActivePortalTab('exam_routine') },
                { id: 'admit_card', label: pickLang('প্রবেশপত্র আনলক', 'Admit Card'), icon: Unlock, onClick: () => setActivePortalTab('admit_card') },
                { id: 'certificates', label: pickLang('প্রত্যয়নপত্র', 'Certificates'), meta: formatNumLoc(childCertificates.length), icon: Award, onClick: () => setActivePortalTab('certificates') },
                { id: 'forms', label: pickLang('ভর্তি ও অন্যান্য ফরম', 'Forms & Applications'), icon: FileText, onClick: () => setActivePortalTab('forms') },
              ]}
            />

            {/* Tab 1: Overview */}
            {activePortalTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={() => setActivePortalTab('attendance')}
                    className="bg-white p-4 rounded-xl border border-slate-200 hover:border-emerald-700/40 text-left cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-500">
                      {pickLang('উপস্থিতি', 'Attendance')}
                    </div>
                    <div className="mt-1.5 text-2xl font-extrabold text-emerald-900 font-mono tabular-nums">
                      {formatNumLoc(attendanceStats.percentage)}%
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                      {pickLang('উপস্থিত:', 'Present:')} {formatNumLoc(attendanceStats.present + attendanceStats.late)} /{' '}
                      {formatNumLoc(attendanceStats.total)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePortalTab('results')}
                    className="bg-white p-4 rounded-xl border border-slate-200 hover:border-emerald-700/40 text-left cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-500">
                      {pickLang('প্রকাশিত ফলাফল', 'Published Marksheet')}
                    </div>
                    <div className="mt-1.5 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                      {studentResults[0]
                        ? localizeDigits(studentResults[0].gpa.toFixed(2), language)
                        : '—'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {studentResults[0]
                        ? `${pickLang('গ্রেড:', 'Grade:')} ${studentResults[0].grade}`
                        : pickLang('ফলাফল এখনও প্রকাশিত নয়', 'Not published yet')}
                    </div>
                  </button>

                  <HomeLeaveSummaryCard
                    mode="apply"
                    pendingCount={guardianPendingLeavesCount}
                    totalCount={guardianLeaveHistory.length}
                    onOpenModal={() => setIsLeaveModalOpen(true)}
                  />

                  <button
                    type="button"
                    onClick={() => setActivePortalTab('fees')}
                    className="bg-white p-4 rounded-xl border border-slate-200 hover:border-emerald-700/40 text-left cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-500">
                      {pickLang('যাচাইকৃত পরিশোধ ও রসিদ', 'Verified Paid & Receipts')}
                    </div>
                    <div className="mt-1.5 text-xl font-extrabold text-emerald-800 font-mono tabular-nums">
                      {formatMoneyLoc(feeSummary.totalPaid)}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                      {formatNumLoc(feeSummary.receiptsCount)} {pickLang('টি রসিদ', 'receipts')} ·{' '}
                      {pickLang('বকেয়া:', 'Due:')} {formatMoneyLoc(feeSummary.latestDue)}
                    </div>
                  </button>
                </div>

                <DashboardNoticeSlider onOpenNotice={onOpenNoticeDetail} />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                  <h3 className="text-base font-bold text-gray-900 border-b pb-2 flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-600" />
                    {pickLang('পারিবারিক ও প্রাতিষ্ঠানিক তথ্য', 'Family & Institutional Information')}
                  </h3>
                  <div className="space-y-2 text-sm text-gray-700">
                    <div className="flex justify-between py-1 border-b border-gray-100">
                      <span className="text-gray-500">{pickLang('পিতার নাম:', "Father's Name:")}</span>
                      <span className="font-bold">{activeStudent.fatherNameBangla || activeStudent.fatherName}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-gray-100">
                      <span className="text-gray-500">{pickLang('মাতার নাম:', "Mother's Name:")}</span>
                      <span className="font-bold">{activeStudent.motherNameBangla || activeStudent.motherName}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-gray-100">
                      <span className="text-gray-500">{pickLang('অভিভাবকের নাম ও সম্পর্ক:', 'Guardian & Relation:')}</span>
                      <span className="font-bold">
                        {activeStudent.guardianName} ({activeStudent.guardianRelation})
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-gray-100">
                      <span className="text-gray-500">{pickLang('জন্ম তারিখ:', 'Date of Birth:')}</span>
                      <span className="font-mono">{formatDateLoc(activeStudent.dob)}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-gray-100">
                      <span className="text-gray-500">{pickLang('রক্তের গ্রুপ:', 'Blood Group:')}</span>
                      <span className="font-bold text-rose-600">
                        {activeStudent.bloodGroup || pickLang('অনির্দিষ্ট', 'Not specified')}
                      </span>
                    </div>
                    <div className="py-1">
                      <span className="text-gray-500 block text-xs">{pickLang('বর্তমান ঠিকানা:', 'Present Address:')}</span>
                      <span className="font-medium">{activeStudent.presentAddress}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                  <h3 className="text-base font-bold text-gray-900 border-b pb-2 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-600" />
                    {pickLang('প্রাতিষ্ঠানিক জরুরি যোগাযোগ', 'Institutional Emergency Contact')}
                  </h3>
                  <div className="space-y-3 text-sm text-gray-700">
                    <p className="text-xs text-gray-500">
                      {pickLang(
                        'যেকোনো তথ্যের প্রয়োজনে বা ফি সংক্রান্ত অনুসন্ধানে প্রধান শিক্ষক কার্যালয়ে যোগাযোগ করুন:',
                        'Please contact the Headteacher office for any academic or fee inquiries:'
                      )}
                    </p>
                    <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-200 space-y-2">
                      <div className="font-bold text-indigo-950">
                        {pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish)}
                      </div>
                      <div className="text-xs text-indigo-800">
                        {pickLang('প্রধান শিক্ষক,', 'Headteacher,')} {schoolDisplayName}
                      </div>
                      <div className="text-xs text-gray-700">
                        {pickLang('যোগাযোগ:', 'Office Contact:')}{' '}
                        <b className="font-mono text-indigo-900">{schoolInfo.mobile || '01324221733'}</b>
                      </div>
                      <div className="text-xs text-gray-700">
                        {pickLang('অবস্থান:', 'Address:')} {pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish)}
                      </div>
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
                    <h3 className="text-lg font-bold text-gray-900">
                      {pickLang('শিক্ষার্থী উপস্থিতি ও হাজিরা কার্ড', 'Student Attendance Card')}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {pickLang('সকাল ০৮:১০-এর পূর্বের ডিজিটাল অন-টাইম ও লেট রেকর্ড', 'Digital on-time and late attendance records')}
                    </p>
                  </div>
                  <button
                    onClick={() => window.print()}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition"
                  >
                    <Printer className="w-4 h-4" />
                    {pickLang('হাজিরা রিপোর্ট প্রিন্ট / PDF', 'Print / PDF Report')}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl text-center">
                    <p className="text-xs font-semibold text-emerald-800">{pickLang('উপস্থিত', 'Present')}</p>
                    <p className="text-2xl font-bold text-emerald-700">
                      {formatNumLoc(attendanceStats.present)} {pickLang('দিন', 'Days')}
                    </p>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-center">
                    <p className="text-xs font-semibold text-amber-800">{pickLang('দেরি', 'Late')}</p>
                    <p className="text-2xl font-bold text-amber-700">
                      {formatNumLoc(attendanceStats.late)} {pickLang('দিন', 'Days')}
                    </p>
                  </div>
                  <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl text-center">
                    <p className="text-xs font-semibold text-rose-800">{pickLang('অনুপস্থিত', 'Absent')}</p>
                    <p className="text-2xl font-bold text-rose-700">
                      {formatNumLoc(attendanceStats.absent)} {pickLang('দিন', 'Days')}
                    </p>
                  </div>
                  <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-xl text-center">
                    <p className="text-xs font-semibold text-indigo-800">{pickLang('মোট কার্যদিবস', 'Total Working Days')}</p>
                    <p className="text-2xl font-bold text-indigo-700">
                      {formatNumLoc(attendanceStats.total)} {pickLang('দিন', 'Days')}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-gray-700">
                    <thead className="bg-gray-100 text-xs text-gray-600 uppercase font-semibold">
                      <tr>
                        <th className="p-3">{pickLang('তারিখ', 'Date')}</th>
                        <th className="p-3">{pickLang('অবস্থা', 'Status')}</th>
                        <th className="p-3">{pickLang('সময়', 'Time')}</th>
                        <th className="p-3">{pickLang('মন্তব্য / রেকর্ডকারী', 'Remarks / Recorded By')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {attendanceStats.records.map((rec) => (
                        <tr key={rec.id} className="hover:bg-gray-50">
                          <td className="p-3 font-mono font-medium">{formatDateLoc(rec.date)}</td>
                          <td className="p-3">
                            {rec.status === 'present' ? (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                                {pickLang('উপস্থিত', 'On Time')}
                              </span>
                            ) : rec.status === 'late' ? (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                                {pickLang('বিলম্ব', 'Late')}
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                                {pickLang('অনুপস্থিত', 'Absent')}
                              </span>
                            )}
                          </td>
                          <td className="p-3 font-mono text-xs">
                            {rec.timeIn ? localizeDigits(rec.timeIn, language) : formatTime12HourLocalized('08:00', language)}
                          </td>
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
                    <h3 className="text-lg font-bold text-gray-900">
                      {pickLang('শিক্ষার্থীর পরীক্ষার ফলাফল ও প্রগ্রেসিভ মার্কশিট', 'Exam Results & Progressive Marksheet')}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {pickLang('এনসিটিবি গ্রেডিং পদ্ধতি অনুযায়ী পরীক্ষার নম্বর ও জিপিএ', 'Marks and GPA according to official NCTB grading standard')}
                    </p>
                  </div>
                </div>

                {studentResults.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <Award className="w-10 h-10 mx-auto text-gray-300 mb-2" />
                    <p>{pickLang('বর্তমানে এই শিক্ষার্থীর প্রকাশিত ফলাফল সংরক্ষিত নেই।', 'No published exam results are currently available.')}</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {studentResults.map((res) => {
                      const examObj = exams.find((e) => e.id === res.examId);
                      return (
                        <div key={res.id} className="border border-indigo-100 rounded-xl p-5 bg-gradient-to-br from-indigo-50/30 to-white space-y-4">
                          <div className="flex flex-wrap justify-between items-center border-b border-indigo-100 pb-3">
                            <div>
                              <h4 className="font-bold text-indigo-950 text-base">
                                {examObj ? pickLang(examObj.nameBangla, examObj.nameEnglish || examObj.nameBangla) : res.examId}
                              </h4>
                              <p className="text-xs text-gray-500">
                                {pickLang('প্রকাশের তারিখ:', 'Published Date:')} {formatDateLoc(res.publishedDate)}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 flex-wrap">
                              <span className="bg-indigo-900 text-white px-3 py-1 rounded-lg text-sm font-bold">
                                GPA: {localizeDigits(res.gpa.toFixed(2), language)} ({res.grade})
                              </span>
                              <span className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-lg text-xs font-bold">
                                {pickLang('মোট নম্বর:', 'Total Marks:')} {formatNumLoc(res.totalMarks)}
                              </span>
                              {res.meritPosition && (
                                <span className="bg-amber-100 text-amber-900 px-3 py-1 rounded-lg text-xs font-bold">
                                  {pickLang('মেধা স্থান:', 'Merit Position:')} {formatNumLoc(res.meritPosition)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs text-gray-700">
                              <thead className="bg-indigo-50/60 uppercase font-semibold text-indigo-900">
                                <tr>
                                  <th className="p-2.5">{pickLang('বিষয়', 'Subject')}</th>
                                  <th className="p-2.5 text-center">{pickLang('সৃজনশীল', 'CQ')}</th>
                                  <th className="p-2.5 text-center">{pickLang('বহুনির্বাচনি', 'MCQ')}</th>
                                  <th className="p-2.5 text-center">{pickLang('ব্যবহারিক', 'Practical')}</th>
                                  <th className="p-2.5 text-center">{pickLang('মোট নম্বর', 'Total')}</th>
                                  <th className="p-2.5 text-center">{pickLang('লেটার গ্রেড', 'Grade')}</th>
                                  <th className="p-2.5 text-center">GPA</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-200">
                                {Object.entries(res.subjectMarks).map(([subId, marks]) => {
                                  const subObj = subjects.find((s) => s.id === subId);
                                  return (
                                    <tr key={subId} className="hover:bg-indigo-50/20">
                                      <td className="p-2.5 font-bold text-gray-900">
                                        {subObj ? pickLang(subObj.nameBangla, subObj.nameEnglish || subObj.nameBangla) : subId}
                                      </td>
                                      <td className="p-2.5 text-center font-mono">{marks.cq !== undefined ? formatNumLoc(marks.cq) : '-'}</td>
                                      <td className="p-2.5 text-center font-mono">{marks.mcq !== undefined ? formatNumLoc(marks.mcq) : '-'}</td>
                                      <td className="p-2.5 text-center font-mono">{marks.practical !== undefined ? formatNumLoc(marks.practical) : '-'}</td>
                                      <td className="p-2.5 text-center font-mono font-bold text-indigo-900">{formatNumLoc(marks.total)}</td>
                                      <td className="p-2.5 text-center font-bold">{marks.grade}</td>
                                      <td className="p-2.5 text-center font-bold text-emerald-700">{localizeDigits(marks.gpa.toFixed(1), language)}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Fees and Receipts */}
            {activePortalTab === 'fees' && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">
                      {pickLang('বেতন, ফি ও আর্থিক রসিদ সমূহ', 'Tuition Fees & Financial Receipts')}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {pickLang('ফি আদায় ও পরিশোধিত রসিদের বিস্তারিত হিসাব', 'Detailed history of fee payments and receipts')}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl">
                    <p className="text-xs text-emerald-800 font-semibold">{pickLang('সর্বমোট পরিশোধিত ফি', 'Total Paid Fees')}</p>
                    <p className="text-2xl font-bold text-emerald-700">{formatMoneyLoc(feeSummary.totalPaid)}</p>
                  </div>
                  <div className={`p-4 rounded-xl border ${feeSummary.latestDue > 0 ? 'bg-rose-50 border-rose-200' : 'bg-gray-50 border-gray-200'}`}>
                    <p className="text-xs font-semibold text-gray-700">{pickLang('অবশিষ্ট বকেয়া', 'Remaining Due')}</p>
                    <p className={`text-2xl font-bold ${feeSummary.latestDue > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {formatMoneyLoc(feeSummary.latestDue)}
                    </p>
                  </div>
                  <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-xl">
                    <p className="text-xs text-indigo-800 font-semibold">{pickLang('সংরক্ষিত মানি রিসিট', 'Saved Fee Receipts')}</p>
                    <p className="text-2xl font-bold text-indigo-700">
                      {formatNumLoc(feeSummary.receiptsCount)} {pickLang('টি', 'Receipts')}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-gray-700">
                    <thead className="bg-gray-100 text-xs text-gray-600 uppercase font-semibold">
                      <tr>
                        <th className="p-3">{pickLang('রসিদ নম্বর', 'Receipt No')}</th>
                        <th className="p-3">{pickLang('তারিখ', 'Date')}</th>
                        <th className="p-3">{pickLang('ফি বিবরণ', 'Fee Description')}</th>
                        <th className="p-3">{pickLang('পরিশোধের মাধ্যম', 'Method')}</th>
                        <th className="p-3">{pickLang('আদায়কৃত অর্থ', 'Amount Paid')}</th>
                        <th className="p-3">{pickLang('বকেয়া', 'Due')}</th>
                        <th className="p-3 text-right">{pickLang('রসিদ', 'Receipt')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {studentReceipts.map((rec) => (
                        <tr key={rec.id} className="hover:bg-gray-50">
                          <td className="p-3 font-mono font-bold text-indigo-900">{rec.receiptNo}</td>
                          <td className="p-3 font-mono text-xs">{formatDateLoc(rec.date)}</td>
                          <td className="p-3 text-xs">{rec.feeCategoryNames?.join(', ') || pickLang('বেতন ও ফি', 'Tuition & Fees')}</td>
                          <td className="p-3 text-xs uppercase font-semibold text-gray-600">{rec.paymentMethod}</td>
                          <td className="p-3 font-bold text-emerald-700">{formatMoneyLoc(rec.amount)}</td>
                          <td className="p-3 font-mono text-xs text-rose-600">{formatMoneyLoc(rec.remainingDue)}</td>
                          <td className="p-3 text-right">
                            <button
                              onClick={() => setViewingReceipt(rec)}
                              className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-xs font-semibold transition"
                            >
                              {pickLang('রসিদ দেখুন', 'View Receipt')}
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
                    {pickLang('পরীক্ষার প্রবেশপত্র যাচাই ও আনলক', 'Exam Admit Card Verification & Unlock')}
                  </h3>
                  <p className="text-xs text-gray-500">
                    {pickLang(
                      'পরীক্ষার ফি পরিশোধ সাপেক্ষে অথবা প্রধান শিক্ষকের বিশেষ অনুমোদনক্রমে প্রবেশপত্র স্বয়ংক্রিয়ভাবে ডাউনলোডযোগ্য হবে।',
                      'Admit cards become downloadable upon fee clearance or special Headteacher authorization.'
                    )}
                  </p>
                </div>

                <div className="space-y-4">
                  {exams.map((exam) => {
                    const status = admitEligibility[exam.id];
                    const syncedRoutineCfg = findClassRoutineConfig(exam.id, activeStudent.classId);
                    const isRoutinePublished = Boolean(
                      syncedRoutineCfg &&
                        (syncedRoutineCfg.status === 'published' ||
                          Boolean(syncedRoutineCfg.publishedVersion && syncedRoutineCfg.publishedSlots)) &&
                        syncedRoutineCfg.classStatuses?.[activeStudent.classId]?.status !== 'postponed' &&
                        syncedRoutineCfg.classStatuses?.[activeStudent.classId]?.status !== 'off'
                    );
                    const routineSlots = isRoutinePublished
                      ? (syncedRoutineCfg?.publishedSlots || syncedRoutineCfg?.slots || []).filter(
                          (sl) => sl.classId === activeStudent.classId && Boolean(sl.date)
                        )
                      : [];

                    return (
                      <div key={exam.id} className="border rounded-xl p-5 bg-gray-50 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <h4 className="font-bold text-gray-900 text-base">
                              {pickLang(exam.nameBangla, exam.nameEnglish || exam.nameBangla)}
                            </h4>
                            <p className="text-xs text-gray-500">
                              {pickLang('শুরুর তারিখ:', 'Starts:')} {formatDateLoc(syncedRoutineCfg?.startDate || exam.startDate)} |{' '}
                              {pickLang('সমাপ্তি:', 'Ends:')} {formatDateLoc(syncedRoutineCfg?.endDate || exam.endDate)}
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
                              {pickLang('ফি ও অনুমোদন স্ট্যাটাস চেক করুন', 'Check Eligibility Status')}
                            </button>

                            {status?.eligible && (
                              <button
                                onClick={() => window.print()}
                                className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition flex items-center gap-2 shadow-sm"
                              >
                                <Download className="w-3.5 h-3.5" />
                                {pickLang('প্রবেশপত্র ডাউনলোড / প্রিন্ট', 'Download / Print Admit Card')}
                              </button>
                            )}
                          </div>
                        </div>

                        {status?.eligible && (
                          <div className="bg-white border-2 border-emerald-900/40 rounded-xl p-5 space-y-4">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                              <div className="flex items-center gap-3">
                                <OfficialLogo size={42} />
                                <div>
                                  <div className="text-sm font-black text-emerald-950">{schoolDisplayName}</div>
                                  <div className="text-xs font-bold text-slate-600">
                                    {pickLang('অফিসিয়াল পরীক্ষার প্রবেশপত্র', 'Official Examination Admit Card')} ·{' '}
                                    {pickLang(exam.nameBangla, exam.nameEnglish || exam.nameBangla)}
                                  </div>
                                </div>
                              </div>
                              <div className="text-right text-xs font-mono text-slate-700">
                                <div>{pickLang('রোল:', 'Roll:')} <b>{formatNumLoc(activeStudent.rollNo)}</b></div>
                                <div>{pickLang('ভর্তি নং:', 'ID:')} <b>{activeStudent.admissionNo}</b></div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                              <div>
                                <span className="text-slate-500">{pickLang('শিক্ষার্থী:', 'Student:')}</span>{' '}
                                <b className="text-slate-900">
                                  {pickLang(activeStudent.nameBangla, activeStudent.nameEnglish || activeStudent.nameBangla)}
                                </b>
                              </div>
                              <div>
                                <span className="text-slate-500">{pickLang('শ্রেণি:', 'Class:')}</span>{' '}
                                <b className="text-slate-900">{getClassNameLocalized(activeStudent.classId, language)}</b>
                              </div>
                              <div>
                                <span className="text-slate-500">{pickLang('শাখা:', 'Section:')}</span>{' '}
                                <b className="text-slate-900">{getSectionNameLocalized(activeStudent.section, language)}</b>
                              </div>
                              <div>
                                <span className="text-slate-500">{pickLang('কেন্দ্র/কক্ষ:', 'Center/Room:')}</span>{' '}
                                <b className="text-slate-900">
                                  {syncedRoutineCfg?.classRoomMap?.[activeStudent.classId] ||
                                    syncedRoutineCfg?.defaultRoomNo ||
                                    pickLang('মূল ভবন', 'Main Campus')}
                                </b>
                              </div>
                            </div>

                            {routineSlots.length > 0 ? (
                              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                                <table className="w-full text-left text-xs">
                                  <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                                    <tr>
                                      <th className="py-1.5 px-2.5">{pickLang('তারিখ', 'Date')}</th>
                                      <th className="py-1.5 px-2.5">{pickLang('বিষয়', 'Subject')}</th>
                                      <th className="py-1.5 px-2.5">{pickLang('সময়', 'Time')}</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {routineSlots.map((sl) => (
                                      <tr key={sl.id}>
                                        <td className="py-1.5 px-2.5 font-mono">{formatDateLoc(sl.date)}</td>
                                        <td className="py-1.5 px-2.5 font-semibold text-slate-900">
                                          {pickLang(sl.subjectBangla || sl.subjectName, sl.subjectEnglish || sl.subjectName)}
                                        </td>
                                        <td className="py-1.5 px-2.5 font-mono">
                                          {formatTime12HourLocalized(sl.startTime, language)} - {formatTime12HourLocalized(sl.endTime, language)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                                {pickLang('এই শ্রেণির পরীক্ষার রুটিন প্রকাশিত হলে বিষয়ভিত্তিক সময়সূচি এখানে স্বয়ংক্রিয়ভাবে যুক্ত হবে।', 'Routine Not Published yet for subject-level dates.')}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 5.2: Child Isolated Exam Routine */}
            {activePortalTab === 'exam_routine' && (
              <div className="space-y-4">
                <div className="no-print bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <CalendarDays className="w-5 h-5 text-emerald-800" />
                      {pickLang('শিক্ষার্থীর ব্যক্তিগত পরীক্ষার রুটিন', 'Student Personal Exam Routine')}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {pickLang(
                        `শুধুমাত্র ${activeStudent.nameBangla}-এর নিজস্ব শ্রেণির প্রকাশিত রুটিন`,
                        `Published examination routine exclusively for ${activeStudent.nameEnglish || activeStudent.nameBangla}`
                      )}
                    </p>
                  </div>
                  <select
                    value={selectedRoutineExamId}
                    onChange={(e) => setSelectedRoutineExamId(e.target.value)}
                    className="min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg bg-slate-50 text-xs font-bold"
                  >
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {pickLang(ex.nameBangla, ex.nameEnglish || ex.nameBangla)}
                      </option>
                    ))}
                  </select>
                </div>

                <ExamRoutineStudentCopy
                  examId={selectedRoutineExamId}
                  restrictedStudentId={activeStudent.id}
                />
              </div>
            )}

            {/* Tab 5.5: Official Certificates */}
            {activePortalTab === 'certificates' && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                      <Award className="w-5 h-5 text-indigo-600" />
                      {pickLang('শিক্ষার্থীর অফিসিয়াল প্রত্যয়নপত্র', 'Official Student Certificates')}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {pickLang(
                        'বিদ্যালয় কর্তৃপক্ষ কর্তৃক অনুমোদিত প্রত্যয়নপত্রসমূহ এখান থেকে সরাসরি প্রিভিউ, ডাউনলোড বা প্রিন্ট করুন',
                        'Preview, download, or print official certificates approved by the school administration'
                      )}
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200">
                    {pickLang('মোট অনুমোদিত সনদ:', 'Approved Certificates:')} {formatNumLoc(childCertificates.length)}
                  </span>
                </div>

                {childCertificates.length === 0 ? (
                  <div className="text-center py-12 bg-gray-50 rounded-xl border border-dashed border-gray-300">
                    <Award className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                    <h4 className="text-sm font-bold text-gray-700">
                      {pickLang('কোনো প্রত্যয়নপত্র পাওয়া যায়নি', 'No Approved Certificates Found')}
                    </h4>
                    <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
                      {pickLang(
                        `${activeStudent.nameBangla}-এর জন্য এখনো কোনো প্রত্যয়নপত্র অনুমোদন করা হয়নি। প্রয়োজন হলে প্রধান শিক্ষক কার্যালয়ে আবেদন করুন।`,
                        `No approved certificate is available yet for ${activeStudent.nameEnglish || activeStudent.nameBangla}. Please apply at the Headteacher office if required.`
                      )}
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
                              {cert.type === 'class_five_six_transfer'
                                ? pickLang('৫ম হতে ৬ষ্ঠ শ্রেণিতে ভর্তি প্রত্যয়নপত্র', 'Class 5 to 6 Admission Certificate')
                                : pickLang('অফিসিয়াল প্রত্যয়নপত্র', 'Official Certificate')}
                            </span>
                            <h4 className="font-bold text-gray-900 text-base mt-1">
                              {pickLang(cert.studentNameBangla, cert.studentNameEnglish || cert.studentNameBangla)}
                            </h4>
                            <p className="text-xs text-gray-600">
                              {pickLang('রোল:', 'Roll:')} {formatNumLoc(cert.rollNo)} | {pickLang('শ্রেণি:', 'Class:')}{' '}
                              {getClassNameLocalized(cert.classId, language)} | {pickLang('শাখা:', 'Section:')}{' '}
                              {getSectionNameLocalized(cert.section, language)}
                            </p>
                          </div>
                          <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                            {pickLang('অনুমোদিত ✓', 'Approved ✓')}
                          </span>
                        </div>

                        <div className="space-y-1.5 text-xs text-gray-600">
                          <div className="flex justify-between">
                            <span className="text-gray-500">{pickLang('স্মারক নং:', 'Serial No:')}</span>
                            <span className="font-mono font-bold text-gray-800">{cert.serialNo}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-500">{pickLang('ইস্যুর তারিখ:', 'Issue Date:')}</span>
                            <span className="font-mono text-gray-800">{formatDateLoc(cert.issueDate)}</span>
                          </div>
                          {cert.type === 'class_five_six_transfer' && cert.gpa && (
                            <div className="flex justify-between">
                              <span className="text-gray-500">{pickLang('প্রাপ্ত জিপিএ:', 'GPA Achieved:')}</span>
                              <span className="font-bold text-indigo-700">
                                GPA {localizeDigits(cert.gpa.toFixed(2), language)} ({cert.grade})
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span className="text-gray-500">{pickLang('আচরণ ও স্বভাব:', 'Conduct:')}</span>
                            <span className="font-bold text-gray-800">{cert.conduct}</span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-indigo-50 flex items-center justify-end gap-2">
                          <button
                            onClick={() => setSelectedChildCert(cert)}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                          >
                            <Award className="w-3.5 h-3.5" />
                            {pickLang('সম্পূর্ণ সনদ দেখুন', 'View Full Certificate')}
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
                <h3 className="text-lg font-bold text-gray-900">
                  {pickLang('বিদ্যালয়ের ফরম ও আবেদনপত্র', 'School Forms & Applications')}
                </h3>
                <p className="text-xs text-gray-500">
                  {pickLang('অভিভাবকদের ব্যবহারের জন্য অফিসিয়াল ফর্ম ও নির্দেশনাবলী', 'Official forms and guidelines for guardians')}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-gray-800 text-sm">{pickLang('ছুটির আবেদন ফরম', 'Leave Application Form')}</h5>
                      <p className="text-xs text-gray-500">
                        {pickLang('অসুস্থতা বা জরুরি প্রয়োজনে ছুটির দরখাস্ত', 'Request leave for illness or family emergency')}
                      </p>
                    </div>
                    <button onClick={() => window.print()} className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold">
                      {pickLang('ডাউনলোড', 'Download')}
                    </button>
                  </div>

                  <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-gray-800 text-sm">
                        {pickLang('শিক্ষার্থী তথ্য হালনাগাদ ফরম', 'Student Info Update Form')}
                      </h5>
                      <p className="text-xs text-gray-500">
                        {pickLang('ঠিকানা বা মোবাইল নম্বর পরিবর্তনের আবেদন', 'Request address or mobile number correction')}
                      </p>
                    </div>
                    <button onClick={() => window.print()} className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold">
                      {pickLang('ডাউনলোড', 'Download')}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 7: Chapter Hand Notes */}
            {activePortalTab === 'handnotes' && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-indigo-600" />
                      {pickLang(
                        `${activeStudent.nameBangla}-এর শ্রেণিভিত্তিক হ্যান্ডনোট ও পাঠ্য উপকরণ`,
                        `Study Materials & Hand Notes for ${activeStudent.nameEnglish || activeStudent.nameBangla}`
                      )}
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {pickLang('শ্রেণি:', 'Class:')} {getClassNameLocalized(activeStudent.classId, language)} •{' '}
                      {pickLang('অনুমোদিত ও প্রকাশিত শিক্ষাক্রমভিত্তিক হ্যান্ডনোট', 'Approved curriculum hand notes')}
                    </p>
                  </div>

                  <input
                    type="text"
                    placeholder={pickLang('বিষয় বা অধ্যায় খুঁজুন...', 'Search subject or chapter...')}
                    value={handNoteSearchQuery}
                    onChange={(e) => setHandNoteSearchQuery(e.target.value)}
                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs w-60 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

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
                        <p>{pickLang('এই শ্রেণির জন্য এখনো কোনো হ্যান্ডনোট প্রকাশিত হয়নি।', 'No study hand notes published for this class yet.')}</p>
                        <p className="text-gray-400">
                          {pickLang(
                            'বিষয় শিক্ষক হ্যান্ডনোট প্রস্তুত করে প্রধান শিক্ষকের অনুমোদন সাপেক্ষে প্রকাশ করবেন।',
                            'Subject teachers will publish notes after Headteacher approval.'
                          )}
                        </p>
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
                              {pickLang('অনুমোদিত ও প্রকাশিত ✓', 'Published ✓')}
                            </span>
                          </div>

                          <h4 className="font-bold text-gray-900 text-sm">
                            {pickLang('অধ্যায়', 'Chapter')} {formatNumLoc(note.chapterNo)}: {note.chapterTitleBangla}
                          </h4>

                          <p className="text-xs text-gray-600 line-clamp-2">
                            {note.chapterIntroduction || pickLang('অধ্যায়টির বিস্তারিত শিখনফল ও মডেল প্রশ্নোত্তর সংযুক্ত রয়েছে।', 'Detailed learning outcomes and model Q&A included.')}
                          </p>

                          <div className="pt-2 border-t border-gray-200 flex items-center justify-between text-xs">
                            <span className="text-gray-500 text-[11px]">
                              {pickLang('প্রস্তুতকারক:', 'Prepared by:')} {note.authorName}
                            </span>
                            <button
                              onClick={() => {
                                setViewingChildHandNote(note);
                                trackHandNoteActivity(note.id, 'view');
                              }}
                              className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold text-xs shadow-sm flex items-center gap-1"
                            >
                              {pickLang('হ্যান্ডনোট পড়ুন →', 'Read Hand Note →')}
                            </button>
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
                      <h4 className="font-bold text-sm text-indigo-200">{schoolDisplayName}</h4>
                      <p className="text-xs text-gray-300">
                        {viewingChildHandNote.subjectNameBangla} • {pickLang('অধ্যায়', 'Chapter')}{' '}
                        {formatNumLoc(viewingChildHandNote.chapterNo)}: {viewingChildHandNote.chapterTitleBangla}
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
                        {pickLang('প্রিন্ট / PDF', 'Print / PDF')}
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
                      <p className="font-bold text-indigo-950 text-sm">{pickLang('অধ্যায় পরিচিতি:', 'Chapter Overview:')}</p>
                      <p className="text-gray-700">{viewingChildHandNote.chapterIntroduction}</p>
                    </div>

                    <div className="space-y-1.5">
                      <p className="font-bold text-gray-900 text-sm">{pickLang('সহজ ব্যাখ্যা:', 'Easy Explanation:')}</p>
                      <p className="text-gray-700 whitespace-pre-line leading-relaxed">
                        {viewingChildHandNote.easyExplanation}
                      </p>
                    </div>

                    {viewingChildHandNote.wordMeanings && viewingChildHandNote.wordMeanings.length > 0 && (
                      <div className="space-y-2 pt-2 border-t">
                        <p className="font-bold text-gray-900 text-sm">{pickLang('গুরুত্বপূর্ণ শব্দার্থ:', 'Key Vocabulary:')}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {viewingChildHandNote.wordMeanings.map((wm: any, i: number) => (
                            <div key={i} className="p-2 bg-gray-50 border rounded text-xs">
                              <span className="font-bold text-gray-900">{wm.word}</span>:{' '}
                              <span className="font-semibold text-emerald-800">{wm.banglaMeaning}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {viewingChildHandNote.shortQuestions && viewingChildHandNote.shortQuestions.length > 0 && (
                      <div className="space-y-2 pt-2 border-t">
                        <p className="font-bold text-gray-900 text-sm">{pickLang('সংক্ষিপ্ত প্রশ্নোত্তর:', 'Short Questions & Answers:')}</p>
                        {viewingChildHandNote.shortQuestions.map((sq: any, i: number) => (
                          <div key={i} className="p-2.5 bg-gray-50 rounded border text-xs space-y-0.5">
                            <p className="font-bold text-gray-900">
                              {pickLang('প্রশ্ন', 'Q')} {formatNumLoc(i + 1)}: {sq.question}
                            </p>
                            <p className="text-gray-700">
                              {pickLang('উত্তর:', 'Ans:')} {sq.answer}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {viewingChildHandNote.examPrepNotes && viewingChildHandNote.examPrepNotes.length > 0 && (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg space-y-1">
                        <p className="font-bold text-emerald-950">{pickLang('পরীক্ষার বিশেষ টিপস:', 'Exam Preparation Tips:')}</p>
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
        )
      )}
      {/* Guardian Leave Application Quick Modal (Auto-filled Child or Manual Fallback) */}
      <HomeLeaveQuickModal
        isOpen={isLeaveModalOpen}
        onClose={() => setIsLeaveModalOpen(false)}
        mode="apply"
        applicantMode="guardian"
        guardianChildren={linkedStudents}
        defaultChildId={activeStudent?.id}
        applicantApplications={guardianLeaveHistory}
      />
    </div>
  );
};
