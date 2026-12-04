import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import {
  ShieldAlert,
  ShieldCheck,
  Download,
  Upload,
  CheckCircle,
  AlertCircle,
  Lock,
  LogOut,
  RefreshCw,
  Database,
  History,
  Smartphone,
  RotateCcw,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { localizeServerMessage } from '../data/translations';
import { apiRequest } from '../utils/apiClient';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface BackupRestoreScreenProps {
  initialTab?: 'export' | 'verify' | 'restore' | 'history' | 'financial_reset';
  embedded?: boolean;
  onBack?: () => void;
}

export const BackupRestoreScreen: React.FC<BackupRestoreScreenProps> = ({
  initialTab,
  embedded = false,
  onBack,
}) => {
  const {
    schoolInfo,
    students,
    teachers,
    results,
    feeReceipts,
    certificates,
    feeWaivers,
    classRoutines,
    examRoutines,
    subjects,
    exams,
    studentAttendance,
    teacherAttendance,
    salaryPayments,
    financeTransactions,
    performFinancialReset,
    schedule,
    notices,
    admissionApplications,
    backupSessionToken,
    setBackupSessionToken,
    language,
    pickLang,
    formatNumLoc,
    formatDateLoc,
  } = useSchool();

  // Auth States
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // Active Subtab
  const [activeTab, setActiveTab] = useState<'export' | 'verify' | 'restore' | 'history' | 'financial_reset'>(
    initialTab || 'export'
  );

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  // Financial Reset Tab States
  const [finResetConfirm, setFinResetConfirm] = useState('');
  const [finResetReason, setFinResetReason] = useState('');
  const [isFinResetting, setIsFinResetting] = useState(false);
  const [finResetResult, setFinResetResult] = useState<{
    success: boolean;
    message: string;
    backupFile?: string;
    preRestoreSnapshotId?: string;
  } | null>(null);

  // Export Feedback
  const [exportStatus, setExportStatus] = useState<{ success: boolean; message: string } | null>(null);

  // Verify / Restore States
  const [verifyFile, setVerifyFile] = useState<File | null>(null);
  const [verifyResult, setVerifyResult] = useState<any | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoreConfirmText, setRestoreConfirmText] = useState('');
  const [restoreStatus, setRestoreStatus] = useState<{ success: boolean; message: string; preRestoreId?: string } | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  // Snapshot History
  const [snapshots, setSnapshots] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Handle Backup Login
  const handleBackupLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthenticating(true);

    try {
      const data = await apiRequest('/api/backup/login', {
        method: 'POST',
        language,
        body: { password: passwordInput },
      });

      setBackupSessionToken(data.backupToken);
      setPasswordInput('');
    } catch (err: any) {
      setAuthError(localizeServerMessage(err.message, language));
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Handle Logout from Backup Session
  const handleBackupLogout = async () => {
    if (backupSessionToken) {
      try {
        await apiRequest('/api/backup/logout', {
          method: 'POST',
          language,
          headers: { 'x-backup-token': backupSessionToken },
          body: {},
        });
      } catch {
        // ignore
      }
    }
    setBackupSessionToken(null);
  };

  // Export Full Backup
  const handleExportBackup = async () => {
    setExportStatus(null);
    const clientSnapshot = {
      schoolInfo,
      students,
      teachers,
      results,
      feeReceipts,
      certificates,
      feeWaivers,
      classRoutines,
      examRoutines,
      subjects,
      exams,
      studentAttendance,
      teacherAttendance,
      salaryPayments,
      schedule,
      notices,
      admissionApplications,
    };

    try {
      const data = await apiRequest<{ backupData: any }>('/api/backup/export', {
        method: 'POST',
        headers: {
          'x-backup-token': backupSessionToken || '',
        },
        body: { clientSnapshot },
      });

      // Download file
      const blob = new Blob([JSON.stringify(data.backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const dateStr = new Date().toISOString().split('T')[0];
      link.href = url;
      link.download = `CCS_College_Backup_${dateStr}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setExportStatus({
        success: true,
        message: pickLang('ব্যাকআপ ফাইল সফলভাবে ডাউনলোড হয়েছে।', 'Backup file downloaded successfully.'),
      });
    } catch (err: any) {
      setExportStatus({
        success: false,
        message: `${pickLang('ত্রুটি:', 'Error:')} ${localizeServerMessage(err.message, language)}`,
      });
    }
  };

  // Verify Backup File
  const handleVerifyFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyFile) return;

    setIsVerifying(true);
    setVerifyResult(null);

    try {
      const text = await verifyFile.text();
      const parsed = JSON.parse(text);

      const data = await apiRequest<any>('/api/backup/verify', {
        method: 'POST',
        headers: {
          'x-backup-token': backupSessionToken || '',
        },
        body: { backupData: parsed },
      });

      setVerifyResult(data);
    } catch (err: any) {
      setVerifyResult({
        valid: false,
        message: `${pickLang('ত্রুটি:', 'Error:')} ${localizeServerMessage(err.message, language)}`,
      });
    } finally {
      setIsVerifying(false);
    }
  };

  // Restore Database with Pre-restore Snapshot
  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreFile) {
      setRestoreStatus({
        success: false,
        message: pickLang('রিস্টোর করার জন্য ব্যাকআপ ফাইল নির্বাচন করুন।', 'Please select a backup file to restore.'),
      });
      return;
    }

    if (restoreConfirmText !== 'RESTORE') {
      setRestoreStatus({
        success: false,
        message: pickLang('নিশ্চিতকরণের জন্য সঠিকভাবে "RESTORE" শব্দটি লিখুন।', 'Please type "RESTORE" exactly to confirm.'),
      });
      return;
    }

    setIsRestoring(true);
    setRestoreStatus(null);

    try {
      const text = await restoreFile.text();
      const parsed = JSON.parse(text);

      const data = await apiRequest<{
        message?: string;
        preRestoreSnapshotId?: string;
        restoredClientData?: any;
      }>('/api/backup/restore', {
        method: 'POST',
        headers: {
          'x-backup-token': backupSessionToken || '',
        },
        body: { backupData: parsed },
      });

      // If client data returned, sync to localStorage
      if (data.restoredClientData) {
        const cd = data.restoredClientData;
        if (cd.students) localStorage.setItem('ccs_school_management_state_v2_students', JSON.stringify(cd.students));
        if (cd.teachers) localStorage.setItem('ccs_school_management_state_v2_teachers', JSON.stringify(cd.teachers));
        if (cd.results) localStorage.setItem('ccs_school_management_state_v2_results', JSON.stringify(cd.results));
        if (cd.feeReceipts) localStorage.setItem('ccs_school_management_state_v2_fee_receipts', JSON.stringify(cd.feeReceipts));
        if (cd.certificates) localStorage.setItem('ccs_school_management_state_v2_certificates', JSON.stringify(cd.certificates));
        if (cd.feeWaivers) localStorage.setItem('ccs_school_management_state_v2_fee_waivers', JSON.stringify(cd.feeWaivers));
      }

      setRestoreStatus({
        success: true,
        message: localizeServerMessage(
          data.message || pickLang('ডেটাবেস সফলভাবে রিস্টোর সম্পন্ন হয়েছে।', 'Database restored successfully.'),
          language
        ),
        preRestoreId: data.preRestoreSnapshotId,
      });
      setRestoreConfirmText('');
      setRestoreFile(null);
    } catch (err: any) {
      setRestoreStatus({
        success: false,
        message: `${pickLang('রিস্টোর ব্যর্থ হয়েছে:', 'Restore failed:')} ${localizeServerMessage(err.message, language)}`,
      });
    } finally {
      setIsRestoring(false);
    }
  };

  // Load History
  const loadHistory = async () => {
    if (!backupSessionToken) return;
    setLoadingHistory(true);
    try {
      const data = await apiRequest<{ snapshots?: any[] }>('/api/backup/history', {
        headers: { 'x-backup-token': backupSessionToken },
      });
      setSnapshots(data.snapshots || []);
    } catch {
      // ignore
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'history' && backupSessionToken) {
      loadHistory();
    }
  }, [activeTab, backupSessionToken]);

  // ---------------- VIEW 1: DEDICATED BACKUP LOGIN ----------------
  if (!backupSessionToken) {
    return (
      <div className="max-w-md mx-auto my-12 space-y-6">
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl mx-auto flex items-center justify-center shadow-inner">
              <Lock className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">
              {pickLang('সুরক্ষিত ব্যাকআপ ও রিস্টোর', 'Protected Backup & Restore')}
            </h2>
            <p className="text-xs text-gray-500">
              {language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
              <br />
              <span className="text-rose-600 font-semibold">
                {pickLang('প্রধান শিক্ষকের স্বতন্ত্র অথেন্টিকেশন প্রয়োজন', 'Headteacher independent authentication required')}
              </span>
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleBackupLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                {pickLang('প্রধান শিক্ষকের নিরাপত্তা পাসওয়ার্ড *', 'Headteacher Security Password *')}
              </label>
              <input
                type="password"
                placeholder="••••••••••••"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                required
                className="w-full py-2.5 px-3 border rounded-xl text-sm focus:ring-2 focus:ring-rose-500 outline-none"
              />
              <p className="text-[11px] text-gray-400 mt-1">
                {pickLang('ডিফল্ট পাসওয়ার্ড:', 'Default password:')}{' '}
                <code className="bg-gray-100 px-1 rounded text-rose-700">Headteacher@2026</code>
              </p>
            </div>

            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isAuthenticating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
              {isAuthenticating
                ? pickLang('যাচাই করা হচ্ছে...', 'Verifying...')
                : pickLang('ব্যাকআপ সেশন আনলক করুন', 'Unlock Backup Session')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ---------------- VIEW 2: AUTHENTICATED BACKUP CONSOLE ----------------
  return (
    <div className="space-y-6">
      {/* Screen Navigation Header */}
      {!embedded && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SubPageBackButton onBack={onBack} />
            <div>
              <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <Database className="w-6 h-6 text-rose-600" />
                {pickLang('ডেটাবেস ব্যাকআপ ও নিরাপদ রিস্টোর', 'Database Backup & Safe Restore')}
              </h1>
              <p className="text-xs text-gray-500">
                {pickLang(
                  'সম্পূর্ণ ডেটাবেস এক্সপোর্ট, SHA-256 অখণ্ডতা যাচাই ও প্রাক-রিস্টোর স্ন্যাপশট',
                  'Full database export, SHA-256 integrity verification, and pre-restore snapshots'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-xs bg-emerald-50 text-emerald-800 px-3 py-1.5 rounded-lg border border-emerald-200 flex items-center gap-1.5 font-medium">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              {pickLang('সেশন সক্রিয় (২ ঘণ্টা কার্যকর)', 'Session Active (2 hours valid)')}
            </div>
            <button
              onClick={handleBackupLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              {pickLang('ব্যাকআপ লক করুন', 'Lock Backup')}
            </button>
          </div>
        </div>
      )}

      {/* Single-Box Vertical Menu */}
      <VerticalMenuBox
        title={pickLang('ব্যাকআপ ও রিস্টোর মেনু', 'Backup & Restore Menu')}
        activeId={activeTab}
        items={[
          {
            id: 'export',
            label: pickLang('ব্যাকআপ তৈরি ও ডাউনলোড', 'Create & Download Backup'),
            subtitle: pickLang('সম্পূর্ণ সিস্টেম ডেটাবেস ব্যাকআপ ফাইল এক্সপোর্ট', 'Export complete encrypted system backup'),
            icon: Download,
            onClick: () => setActiveTab('export'),
          },
          {
            id: 'verify',
            label: pickLang('ব্যাকআপ ফাইল যাচাই', 'Verify Backup File'),
            subtitle: pickLang('SHA-256 চেকসাম ও অখণ্ডতা যাচাই', 'Verify SHA-256 checksum & integrity'),
            icon: ShieldCheck,
            onClick: () => setActiveTab('verify'),
          },
          {
            id: 'restore',
            label: pickLang('ডেটাবেস রিস্টোর', 'Restore Database'),
            subtitle: pickLang('যাচাইকৃত ব্যাকআপ থেকে নিরাপদ রিস্টোর', 'Restore data from verified backup file'),
            icon: Upload,
            onClick: () => setActiveTab('restore'),
          },
          {
            id: 'history',
            label: pickLang('প্রাক-রিস্টোর স্ন্যাপশট হিস্ট্রি', 'Pre-Restore Snapshot History'),
            subtitle: pickLang('স্বয়ংক্রিয় প্রাক-রিস্টোর ব্যাকআপ তালিকা', 'Automatic pre-restore snapshots archive'),
            icon: History,
            onClick: () => setActiveTab('history'),
          },
          {
            id: 'financial_reset',
            label: pickLang('আর্থিক হিসাব রিসেট (00)', 'Complete Financial Reset (00)'),
            subtitle: pickLang('ব্যাকআপ রেখে সকল পুরোনো ফি ও আয়-ব্যয় শূন্য করুন', 'Auto-backup & zero all financial balances'),
            icon: RotateCcw,
            onClick: () => setActiveTab('financial_reset'),
          },
        ]}
      />

      {/* Tab 1: Export Backup */}
      {activeTab === 'export' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 max-w-2xl mx-auto space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-full mx-auto flex items-center justify-center">
              <Download className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-gray-900">
              {pickLang('সম্পূর্ণ সিস্টেম ডেটাবেস ব্যাকআপ', 'Full System Database Backup')}
            </h3>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              {language === 'bn'
                ? `${schoolInfo.nameBangla}-এর সকল শিক্ষার্থী, শিক্ষক, পরীক্ষার নম্বর, ফি রসিদ, প্রত্যয়নপত্র এবং ক্লাস রুটিন একটি নিরাপদ JSON ফাইলে ডাউনলোড হবে।`
                : `All students, teachers, exam marks, fee receipts, certificates, and class routines of ${schoolInfo.nameEnglish} will be downloaded in a secure JSON file.`}
            </p>
          </div>

          {exportStatus && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 font-semibold ${
                exportStatus.success
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {exportStatus.success ? (
                <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              )}
              <span>{exportStatus.message}</span>
            </div>
          )}

          <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-2 text-xs text-gray-700">
            <div className="flex justify-between py-1 border-b border-gray-200">
              <span>{pickLang('মোট শিক্ষার্থী রেকর্ড:', 'Total Student Records:')}</span>
              <span className="font-bold">
                {formatNumLoc(students.length)} {pickLang('জন', 'students')}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-gray-200">
              <span>{pickLang('শিক্ষক ও কর্মচারী:', 'Teachers & Staff:')}</span>
              <span className="font-bold">
                {formatNumLoc(teachers.length)} {pickLang('জন', 'members')}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-gray-200">
              <span>{pickLang('পরীক্ষার ফলাফল রেকর্ড:', 'Exam Result Records:')}</span>
              <span className="font-bold">
                {formatNumLoc(results.length)} {pickLang('টি', 'records')}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-gray-200">
              <span>{pickLang('আর্থিক ও ফি রসিদ:', 'Financial & Fee Receipts:')}</span>
              <span className="font-bold">
                {formatNumLoc(feeReceipts.length)} {pickLang('টি', 'receipts')}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span>{pickLang('প্রত্যয়নপত্র ও প্রশংসাপত্র:', 'Certificates & Testimonials:')}</span>
              <span className="font-bold">
                {formatNumLoc(certificates.length)} {pickLang('টি', 'certificates')}
              </span>
            </div>
          </div>

          <button
            onClick={handleExportBackup}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2"
          >
            <Download className="w-5 h-5" />
            {pickLang('JSON ব্যাকআপ ফাইল ডাউনলোড করুন', 'Download JSON Backup File')}
          </button>

          {/* Android Studio Source Project & Play Store Package */}
          <div className="pt-4 border-t border-gray-200">
            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 border border-amber-400/40 text-white space-y-4 shadow-lg">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-400 text-slate-950 rounded-xl font-bold">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-extrabold text-base text-amber-300">
                    {pickLang('অ্যান্ড্রয়েড স্টুডিও প্রজেক্ট ও গুগল প্লে-স্টোর প্যাকেজ', 'Android Studio Project & Google Play Store Package')}
                  </h4>
                  <p className="text-xs text-emerald-200">
                    {pickLang('প্যাকেজ আইডি:', 'Package ID:')}{' '}
                    <code className="bg-emerald-900 px-1.5 py-0.5 rounded text-amber-200 font-mono">
                      com.councilcollegiate.ccscollege
                    </code>
                  </p>
                </div>
              </div>

              <p className="text-xs text-emerald-100/90 leading-relaxed">
                {language === 'bn'
                  ? `${schoolInfo.nameBangla}-এর সম্পূর্ণ অ্যান্ড্রয়েড সোর্স কোড (Kotlin, WebChromeClient, Splash Screen, লোকেশন পারমিশন, রিলিজ কি-স্টোর ও গ্র্যাডল স্ক্রিপ্ট) সংবলিত ZIP প্যাকেজ প্রস্তুত রয়েছে।`
                  : `Complete Android source codebase package for ${schoolInfo.nameEnglish} (Kotlin, WebChromeClient, Splash Screen, Location permissions, release keystore, and Gradle scripts) is ready as a ZIP archive.`}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-emerald-900/60 p-3 rounded-xl border border-emerald-700/60 font-mono text-emerald-200">
                <div>• Package: com.councilcollegiate.ccscollege</div>
                <div>• Target SDK: 34 (Android 14)</div>
                <div>• Keystore: release-keystore.jks</div>
                <div>• Digital Asset Links: Verified</div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                <a
                  href="/ccs_college_android_studio_project.zip"
                  download="ccs_college_android_studio_project.zip"
                  className="w-full sm:w-auto flex-1 py-2.5 px-4 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-bold rounded-xl transition shadow flex items-center justify-center gap-2 text-sm text-center"
                >
                  <Download className="w-4 h-4" />
                  {pickLang('অ্যান্ড্রয়েড প্রজেক্ট ডাউনলোড (.ZIP)', 'Download Android Project (.ZIP)')}
                </a>
                <a
                  href="/privacy"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full sm:w-auto py-2.5 px-4 bg-emerald-800 hover:bg-emerald-700 text-emerald-100 font-semibold rounded-xl transition text-xs flex items-center justify-center gap-1.5 border border-emerald-600/50 text-center"
                >
                  {pickLang('গোপনীয়তা নীতি', 'Privacy Policy')}
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Verify File */}
      {activeTab === 'verify' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 max-w-2xl mx-auto space-y-6">
          <div>
            <h3 className="text-lg font-bold text-gray-900">
              {pickLang('ব্যাকআপ ফাইলের অখণ্ডতা ও বৈধতা যাচাই', 'Verify Backup File Integrity & Validity')}
            </h3>
            <p className="text-xs text-gray-500">
              {pickLang(
                'রিস্টোর করার পূর্বে ব্যাকআপ ফাইলটি ক্ষতিগ্রস্ত কিনা এবং প্রয়োজনীয় সকল ডেটা বিদ্যমান কিনা তা যাচাই করুন।',
                'Verify whether the backup file is intact and contains all required datasets before restoring.'
              )}
            </p>
          </div>

          <form onSubmit={handleVerifyFile} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                {pickLang('JSON ব্যাকআপ ফাইল নির্বাচন করুন *', 'Select JSON Backup File *')}
              </label>
              <input
                type="file"
                accept=".json"
                onChange={(e) => setVerifyFile(e.target.files?.[0] || null)}
                required
                className="w-full border rounded-xl p-2.5 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />
            </div>

            <button
              type="submit"
              disabled={isVerifying || !verifyFile}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isVerifying ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              {isVerifying
                ? pickLang('যাচাই করা হচ্ছে...', 'Verifying...')
                : pickLang('ফাইলের অখণ্ডতা যাচাই করুন', 'Verify File Integrity')}
            </button>
          </form>

          {verifyResult && (
            <div
              className={`p-4 rounded-xl border ${
                verifyResult.valid
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              } space-y-2`}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                {verifyResult.valid ? (
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-600" />
                )}
                <span>{localizeServerMessage(verifyResult.message, language)}</span>
              </div>
              {verifyResult.summary && (
                <div className="text-xs space-y-1 pt-2 border-t border-emerald-200/50">
                  <p>
                    {pickLang('বিদ্যালয় কোড:', 'School Code:')} <b>{formatNumLoc(verifyResult.summary.schoolCode)}</b> |{' '}
                    {pickLang('ইএমআইএস:', 'EMIS:')} <b>{formatNumLoc(verifyResult.summary.emisCode)}</b>
                  </p>
                  <p>
                    {pickLang('সংস্করণ:', 'Version:')} <b>{verifyResult.summary.version}</b> |{' '}
                    {pickLang('এক্সপোর্ট সময়:', 'Exported At:')} <b>{formatDateLoc(verifyResult.summary.exportedAt)}</b>
                  </p>
                  <p>
                    {pickLang('রেকর্ড সংখ্যা:', 'Record Count:')}{' '}
                    {formatNumLoc(verifyResult.summary.studentsCount)} {pickLang('জন শিক্ষার্থী', 'students')},{' '}
                    {formatNumLoc(verifyResult.summary.teachersCount)} {pickLang('জন শিক্ষক', 'teachers')},{' '}
                    {formatNumLoc(verifyResult.summary.resultsCount)} {pickLang('টি ফলাফল।', 'results.')}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Restore Database */}
      {activeTab === 'restore' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 max-w-2xl mx-auto space-y-6">
          <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <span>{pickLang('নিরাপদ রিস্টোর নীতি', 'Safe Restore Guarantee')}</span>
            </div>
            <p className="text-xs text-amber-800 leading-relaxed">
              {pickLang(
                'সিস্টেম রিস্টোর করার ঠিক পূর্ব মুহূর্তে বর্তমান ডেটাবেসের একটি স্বয়ংক্রিয় প্রাক-রিস্টোর স্ন্যাপশট সংরক্ষণ করা হবে। কোনো কারণে রিস্টোর ব্যর্থ হলে বা ভুল ফাইল আপলোড হলে পূর্বের অবস্থায় সাথে সাথে ফিরে যাওয়া সম্ভব।',
                'Immediately before restoring the system, an automatic pre-restore snapshot of the current database is saved. If a restore fails or the wrong file is uploaded, you can revert immediately.'
              )}
            </p>
          </div>

          {restoreStatus && (
            <div
              className={`p-4 rounded-xl border ${
                restoreStatus.success
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              } space-y-2`}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                {restoreStatus.success ? (
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-600" />
                )}
                <span>{restoreStatus.message}</span>
              </div>
              {restoreStatus.preRestoreId && (
                <p className="text-xs text-emerald-800">
                  {pickLang('সংরক্ষিত প্রাক-স্ন্যাপশট আইডি:', 'Saved Pre-Restore Snapshot ID:')}{' '}
                  <code className="font-mono bg-white px-1 rounded">{restoreStatus.preRestoreId}</code>
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleRestore} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                {pickLang('রিস্টোর করার JSON ব্যাকআপ ফাইল নির্বাচন করুন *', 'Select JSON Backup File to Restore *')}
              </label>
              <input
                type="file"
                accept=".json"
                onChange={(e) => setRestoreFile(e.target.files?.[0] || null)}
                required
                className="w-full border rounded-xl p-2.5 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-rose-50 file:text-rose-700 hover:file:bg-rose-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                {pickLang('নিশ্চিতকরণের জন্য', 'To confirm, please type')}{' '}
                <span className="text-rose-600 font-mono">RESTORE</span>{' '}
                {pickLang('শব্দটি লিখুন *', 'below *')}
              </label>
              <input
                type="text"
                placeholder="RESTORE"
                value={restoreConfirmText}
                onChange={(e) => setRestoreConfirmText(e.target.value)}
                required
                className="w-full py-2.5 px-3 border rounded-xl text-sm font-mono tracking-widest focus:ring-2 focus:ring-rose-500 outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isRestoring || !restoreFile || restoreConfirmText !== 'RESTORE'}
              className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isRestoring ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {isRestoring
                ? pickLang('ডেটাবেস রিস্টোর হচ্ছে...', 'Restoring database...')
                : pickLang('নিরাপদে ডেটাবেস রিস্টোর সম্পন্ন করুন', 'Safely Complete Database Restore')}
            </button>
          </form>
        </div>
      )}

      {/* Tab 4: Snapshot History */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                {pickLang('স্বয়ংক্রিয় প্রাক-রিস্টোর স্ন্যাপশট হিস্ট্রি', 'Automatic Pre-Restore Snapshot History')}
              </h3>
              <p className="text-xs text-gray-500">
                {pickLang(
                  'প্রতিটি রিস্টোর অপারেশনের পূর্বে সিস্টেমে সংরক্ষিত সেফটি ব্যাকআপ তালিকা',
                  'List of automatic safety backups saved before each restore operation'
                )}
              </p>
            </div>
            <button
              onClick={loadHistory}
              disabled={loadingHistory}
              className="p-2 text-gray-500 hover:text-indigo-600 rounded-lg hover:bg-gray-100"
            >
              <RefreshCw className={`w-4 h-4 ${loadingHistory ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {snapshots.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <History className="w-10 h-10 mx-auto text-gray-300 mb-2" />
              <p>{pickLang('এখনও কোনো প্রাক-রিস্টোর স্ন্যাপশট সংরক্ষিত হয়নি।', 'No pre-restore snapshots have been saved yet.')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {snapshots.map((s) => (
                <div key={s.id} className="p-3 border rounded-xl flex items-center justify-between bg-gray-50">
                  <div>
                    <span className="font-mono text-xs font-bold text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                      {s.id}
                    </span>
                    <p className="text-xs text-gray-700 mt-1 font-medium">
                      {localizeServerMessage(s.note, language)}
                    </p>
                  </div>
                  <span className="text-xs text-gray-500 font-mono">{formatDateLoc(s.timestamp)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Complete Financial Reset */}
      {activeTab === 'financial_reset' && (
        <div className="bg-white rounded-xl shadow-sm border border-rose-200 p-6 max-w-2xl mx-auto space-y-5">
          <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <span>{pickLang('সম্পূর্ণ আর্থিক রিসেট ও নতুন শুরু (00)', 'Complete Financial Reset & Fresh Start (00)')}</span>
            </div>
            <p className="text-xs text-amber-800 leading-relaxed">
              {pickLang(
                'রিসেট সম্পাদনের আগে বর্তমান ডেটাবেসের সম্পূর্ণ ব্যাকআপ স্বয়ংক্রিয়ভাবে সংরক্ষণ করা হবে। এরপর সকল ফি রসিদ, আয়-ব্যয়, বকেয়া ও বেতন ইতিহাস শূন্য (00) হবে — তবে সকল শিক্ষার্থী, শিক্ষক, হাজিরা, ফলাফল, রুটিন ও লগইন অ্যাকাউন্ট সম্পূর্ণ অক্ষত থাকবে।',
                'A full database backup snapshot is created automatically first. Then all receipts, dues, income, expenses, and payroll history are reset to 00 while all students, teachers, attendance, results, routines, and logins remain 100% preserved.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div>
              <div className="text-slate-500">{pickLang('ফি রসিদ', 'Fee Receipts')}</div>
              <div className="font-bold text-slate-900 font-mono text-sm">{formatNumLoc(feeReceipts.length)}</div>
            </div>
            <div>
              <div className="text-slate-500">{pickLang('আয়-ব্যয় লেনদেন', 'Finance Txns')}</div>
              <div className="font-bold text-slate-900 font-mono text-sm">{formatNumLoc(financeTransactions.length)}</div>
            </div>
            <div>
              <div className="text-slate-500">{pickLang('বেতন ভাউচার', 'Salary Vouchers')}</div>
              <div className="font-bold text-slate-900 font-mono text-sm">{formatNumLoc(salaryPayments.length)}</div>
            </div>
          </div>

          {finResetResult && (
            <div
              className={`p-4 rounded-xl border ${
                finResetResult.success
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              } space-y-1 text-xs`}
            >
              <div className="flex items-center gap-2 font-bold">
                {finResetResult.success ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                )}
                <span>{finResetResult.message}</span>
              </div>
              {finResetResult.backupFile && (
                <p className="font-mono text-[11px] text-emerald-800">
                  {pickLang('ব্যাকআপ ফাইল:', 'Backup file:')} {finResetResult.backupFile}
                </p>
              )}
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setIsFinResetting(true);
              setFinResetResult(null);
              const res = await performFinancialReset(finResetConfirm, finResetReason);
              setIsFinResetting(false);
              setFinResetResult(res);
              if (res.success) {
                setFinResetConfirm('');
                setFinResetReason('');
                await loadHistory();
              }
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                {pickLang('রিসেটের কারণ (ঐচ্ছিক)', 'Reason (Optional)')}
              </label>
              <input
                type="text"
                value={finResetReason}
                onChange={(e) => setFinResetReason(e.target.value)}
                placeholder={pickLang('নতুন আর্থিক হিসাব শুরু', 'Fresh financial start')}
                className="w-full py-2 px-3 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                {pickLang('নিশ্চিতকরণের জন্য', 'To confirm, type')}{' '}
                <span className="text-rose-600 font-mono">RESET</span>{' '}
                {pickLang('লিখুন *', 'below *')}
              </label>
              <input
                type="text"
                placeholder="RESET"
                value={finResetConfirm}
                onChange={(e) => setFinResetConfirm(e.target.value)}
                required
                className="w-full py-2.5 px-3 border rounded-xl text-sm font-mono tracking-widest focus:ring-2 focus:ring-rose-500 outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isFinResetting || finResetConfirm.trim().toUpperCase() !== 'RESET'}
              className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isFinResetting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
              {isFinResetting
                ? pickLang('আর্থিক হিসাব রিসেট হচ্ছে...', 'Resetting financial data...')
                : pickLang('ব্যাকআপ রেখে সকল আর্থিক হিসাব রিসেট (00) করুন', 'Create Backup & Reset All Financial Accounts (00)')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
