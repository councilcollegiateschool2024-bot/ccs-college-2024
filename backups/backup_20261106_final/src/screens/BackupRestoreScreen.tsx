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
  Clock,
  FileText,
  ArrowLeft,
  Home,
  Database,
  History,
  Smartphone,
} from 'lucide-react';

interface BackupRestoreScreenProps {
  onBackToDashboard?: () => void;
}

export const BackupRestoreScreen: React.FC<BackupRestoreScreenProps> = ({ onBackToDashboard }) => {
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
    schedule,
    notices,
    admissionApplications,
    backupSessionToken,
    setBackupSessionToken,
  } = useSchool();

  // Auth States
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // Active Subtab
  const [activeTab, setActiveTab] = useState<'export' | 'verify' | 'restore' | 'history'>('export');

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
      const res = await fetch('/api/backup/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ভুল নিরাপত্তা পাসওয়ার্ড।');
      }

      setBackupSessionToken(data.backupToken);
      setPasswordInput('');
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Handle Logout from Backup Session
  const handleBackupLogout = async () => {
    if (backupSessionToken) {
      try {
        await fetch('/api/backup/logout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-backup-token': backupSessionToken,
          },
        });
      } catch {
        // ignore
      }
    }
    setBackupSessionToken(null);
  };

  // Export Full Backup
  const handleExportBackup = async () => {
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
      const res = await fetch('/api/backup/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-backup-token': backupSessionToken || '',
        },
        body: JSON.stringify({ clientSnapshot }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ব্যাকআপ এক্সপোর্ট করতে সমস্যা হয়েছে।');
      }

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
    } catch (err: any) {
      alert('ত্রুটি: ' + err.message);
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

      const res = await fetch('/api/backup/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-backup-token': backupSessionToken || '',
        },
        body: JSON.stringify({ backupData: parsed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ব্যাকআপ ফাইলটি বৈধ নয়।');
      }

      setVerifyResult(data);
    } catch (err: any) {
      setVerifyResult({ valid: false, message: 'ত্রুটি: ' + err.message });
    } finally {
      setIsVerifying(false);
    }
  };

  // Restore Database with Pre-restore Snapshot
  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreFile) {
      alert('রিস্টোর করার জন্য ব্যাকআপ ফাইল নির্বাচন করুন।');
      return;
    }

    if (restoreConfirmText !== 'RESTORE') {
      alert('নিশ্চিতকরণের জন্য সঠিকভাবে "RESTORE" শব্দটি লিখুন।');
      return;
    }

    setIsRestoring(true);
    setRestoreStatus(null);

    try {
      const text = await restoreFile.text();
      const parsed = JSON.parse(text);

      const res = await fetch('/api/backup/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-backup-token': backupSessionToken || '',
        },
        body: JSON.stringify({ backupData: parsed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'রিস্টোর করতে সমস্যা হয়েছে।');
      }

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
        message: data.message,
        preRestoreId: data.preRestoreSnapshotId,
      });
      setRestoreConfirmText('');
      setRestoreFile(null);
    } catch (err: any) {
      setRestoreStatus({
        success: false,
        message: 'রিস্টোর ব্যর্থ হয়েছে: ' + err.message,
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
      const res = await fetch('/api/backup/history', {
        headers: { 'x-backup-token': backupSessionToken },
      });
      const data = await res.json();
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
            <h2 className="text-2xl font-bold text-gray-900">সুরক্ষিত ব্যাকআপ ও রিস্টোর</h2>
            <p className="text-xs text-gray-500">
              কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ<br />
              <span className="text-rose-600 font-semibold">প্রধান শিক্ষকের স্বতন্ত্র অথেন্টিকেশন প্রয়োজন</span>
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
                প্রধান শিক্ষকের নিরাপত্তা পাসওয়ার্ড *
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
                ডিফল্ট পাসওয়ার্ড: <code className="bg-gray-100 px-1 rounded text-rose-700">Headteacher@2026</code>
              </p>
            </div>

            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isAuthenticating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
              {isAuthenticating ? 'যাচাই করা হচ্ছে...' : 'ব্যাকআপ সেশন আনলক করুন'}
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
              <Database className="w-6 h-6 text-rose-600" />
              ডেটাবেস ব্যাকআপ ও নিরাপদ রিস্টোর
            </h1>
            <p className="text-xs text-gray-500">
              সম্পূর্ণ ডেটাবেস এক্সপোর্ট, SHA-256 অখণ্ডতা যাচাই ও প্রাক-রিস্টোর স্ন্যাপশট
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs bg-emerald-50 text-emerald-800 px-3 py-1.5 rounded-lg border border-emerald-200 flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            সেশন সক্রিয় (২ ঘণ্টা কার্যকর)
          </div>
          <button
            onClick={handleBackupLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            ব্যাকআপ লক করুন
          </button>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
        {[
          { id: 'export', label: 'ব্যাকআপ তৈরি ও ডাউনলোড', icon: Download },
          { id: 'verify', label: 'ব্যাকআপ ফাইল যাচাই', icon: ShieldCheck },
          { id: 'restore', label: 'ডেটাবেস রিস্টোর', icon: Upload },
          { id: 'history', label: 'প্রাক-রিস্টোর স্ন্যাপশট হিস্ট্রি', icon: History },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              activeTab === tab.id
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Export Backup */}
      {activeTab === 'export' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 max-w-2xl mx-auto space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-full mx-auto flex items-center justify-center">
              <Download className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-gray-900">সম্পূর্ণ সিস্টেম ডেটাবেস ব্যাকআপ</h3>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজের সকল শিক্ষার্থী, শিক্ষক, পরীক্ষার নম্বর, ফি রসিদ, প্রত্যয়নপত্র এবং ক্লাসরুটিন একটি নিরাপদ JSON ফাইলে ডাউনলোড হবে।
            </p>
          </div>

          <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-2 text-xs text-gray-700">
            <div className="flex justify-between py-1 border-b border-gray-200">
              <span>মোট শিক্ষার্থী রেকর্ড:</span>
              <span className="font-bold">{students.length} জন</span>
            </div>
            <div className="flex justify-between py-1 border-b border-gray-200">
              <span>শিক্ষক ও কর্মচারী:</span>
              <span className="font-bold">{teachers.length} জন</span>
            </div>
            <div className="flex justify-between py-1 border-b border-gray-200">
              <span>পরীক্ষার ফলাফল রেকর্ড:</span>
              <span className="font-bold">{results.length} টি</span>
            </div>
            <div className="flex justify-between py-1 border-b border-gray-200">
              <span>আর্থিক ও ফি রসিদ:</span>
              <span className="font-bold">{feeReceipts.length} টি</span>
            </div>
            <div className="flex justify-between py-1">
              <span>প্রত্যয়নপত্র ও প্রশংসাপত্র:</span>
              <span className="font-bold">{certificates.length} টি</span>
            </div>
          </div>

          <button
            onClick={handleExportBackup}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2"
          >
            <Download className="w-5 h-5" />
            JSON ব্যাকআপ ফাইল ডাউনলোড করুন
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
                    অ্যান্ড্রয়েড স্টুডিও প্রজেক্ট ও গুগল প্লে-স্টোর প্যাকেজ
                  </h4>
                  <p className="text-xs text-emerald-200">
                    প্যাকেজ আইডি: <code className="bg-emerald-900 px-1.5 py-0.5 rounded text-amber-200 font-mono">com.councilcollegiate.ccscollege</code>
                  </p>
                </div>
              </div>

              <p className="text-xs text-emerald-100/90 leading-relaxed">
                কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজের সম্পূর্ণ অ্যান্ড্রয়েড সোর্স কোড (Kotlin, WebChromeClient, Splash Screen, ক্যামেরা ও লোকেশন পারমিশন, রিলিজ কি-স্টোর ও গ্র্যাডল স্ক্রিপ্ট) সংবলিত ZIP প্যাকেজ প্রস্তুত রয়েছে।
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
                  অ্যান্ড্রয়েড প্রজেক্ট ডাউনলোড (.ZIP)
                </a>
                <a
                  href="/privacy"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full sm:w-auto py-2.5 px-4 bg-emerald-800 hover:bg-emerald-700 text-emerald-100 font-semibold rounded-xl transition text-xs flex items-center justify-center gap-1.5 border border-emerald-600/50 text-center"
                >
                  গোপনীয়তা নীতি (Privacy Policy)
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
            <h3 className="text-lg font-bold text-gray-900">ব্যাকআপ ফাইলের অখণ্ডতা ও বৈধতা যাচাই</h3>
            <p className="text-xs text-gray-500">
              রিস্টোর করার পূর্বে ব্যাকআপ ফাইলটি ক্ষতিগ্রস্ত কিনা এবং প্রয়োজনীয় সকল ডেটা বিদ্যমান কিনা তা যাচাই করুন।
            </p>
          </div>

          <form onSubmit={handleVerifyFile} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                JSON ব্যাকআপ ফাইল সিলেক্ট করুন *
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
              {isVerifying ? 'যাচাই করা হচ্ছে...' : 'ফাইলের অখণ্ডতা যাচাই করুন'}
            </button>
          </form>

          {verifyResult && (
            <div className={`p-4 rounded-xl border ${verifyResult.valid ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'} space-y-2`}>
              <div className="flex items-center gap-2 font-bold text-sm">
                {verifyResult.valid ? <CheckCircle className="w-5 h-5 text-emerald-600" /> : <AlertCircle className="w-5 h-5 text-rose-600" />}
                <span>{verifyResult.message}</span>
              </div>
              {verifyResult.summary && (
                <div className="text-xs space-y-1 pt-2 border-t border-emerald-200/50">
                  <p>বিদ্যালয় কোড: <b>{verifyResult.summary.schoolCode}</b> | EMIS: <b>{verifyResult.summary.emisCode}</b></p>
                  <p>সংস্করণ: <b>{verifyResult.summary.version}</b> | এক্সপোর্ট সময়: <b>{verifyResult.summary.exportedAt}</b></p>
                  <p>রেকর্ড সংখ্যা: {verifyResult.summary.studentsCount} জন শিক্ষার্থী, {verifyResult.summary.teachersCount} জন শিক্ষক, {verifyResult.summary.resultsCount} টি ফলাফল।</p>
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
              <span>নিরাপদ রিস্টোর নীতি (Safe Restore Guarantee)</span>
            </div>
            <p className="text-xs text-amber-800 leading-relaxed">
              সিস্টেম রিস্টোর করার ঠিক পূর্ব মুহূর্তে বর্তমান ডেটাবেসের একটি স্বয়ংক্রিয় <b>প্রাক-রিস্টোর স্ন্যাপশট (Pre-Restore Snapshot)</b> সংরক্ষণ করা হবে। কোনো কারণে রিস্টোর ব্যর্থ হলে বা ভুল ফাইল আপলোড হলে পূর্বের অবস্থায় সাথে সাথে ফিরে যাওয়া সম্ভব।
            </p>
          </div>

          {restoreStatus && (
            <div className={`p-4 rounded-xl border ${restoreStatus.success ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'} space-y-2`}>
              <div className="flex items-center gap-2 font-bold text-sm">
                {restoreStatus.success ? <CheckCircle className="w-5 h-5 text-emerald-600" /> : <AlertCircle className="w-5 h-5 text-rose-600" />}
                <span>{restoreStatus.message}</span>
              </div>
              {restoreStatus.preRestoreId && (
                <p className="text-xs text-emerald-800">
                  সংরক্ষিত প্রাক-স্ন্যাপশট আইডি: <code className="font-mono bg-white px-1 rounded">{restoreStatus.preRestoreId}</code>
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleRestore} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                রিস্টোর করার JSON ব্যাকআপ ফাইল নির্বাচন করুন *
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
                নিশ্চিতকরণের জন্য <span className="text-rose-600">RESTORE</span> শব্দটি লিখুন *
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
              {isRestoring ? 'ডেটাবেস রিস্টোর হচ্ছে...' : 'নিরাপদে ডেটাবেস রিস্টোর সম্পন্ন করুন'}
            </button>
          </form>
        </div>
      )}

      {/* Tab 4: Snapshot History */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h3 className="text-lg font-bold text-gray-900">স্বয়ংক্রিয় প্রাক-রিস্টোর স্ন্যাপশট হিস্ট্রি</h3>
              <p className="text-xs text-gray-500">প্রতিটি রিস্টোর অপারেশনের পূর্বে সিস্টেমে সংরক্ষিত সেফটি ব্যাকআপ তালিকা</p>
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
              <p>এখনও কোনো প্রাক-রিস্টোর স্ন্যাপশট সংরক্ষিত হয়নি।</p>
            </div>
          ) : (
            <div className="space-y-3">
              {snapshots.map((s) => (
                <div key={s.id} className="p-3 border rounded-xl flex items-center justify-between bg-gray-50">
                  <div>
                    <span className="font-mono text-xs font-bold text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                      {s.id}
                    </span>
                    <p className="text-xs text-gray-700 mt-1 font-medium">{s.note}</p>
                  </div>
                  <span className="text-xs text-gray-500 font-mono">{s.timestamp}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
