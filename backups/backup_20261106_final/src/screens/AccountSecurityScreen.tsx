import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import {
  ShieldCheck,
  Lock,
  KeyRound,
  Smartphone,
  Mail,
  AlertCircle,
  CheckCircle,
  RefreshCw,
  LogOut,
  ArrowLeft,
  Home,
  Clock,
  Eye,
  EyeOff,
  UserCheck,
  ShieldAlert,
  Server,
  FileText,
} from 'lucide-react';

interface AccountSecurityScreenProps {
  onBackToDashboard?: () => void;
}

export const AccountSecurityScreen: React.FC<AccountSecurityScreenProps> = ({ onBackToDashboard }) => {
  const { schoolInfo, currentRole, logoutUser } = useSchool();

  // Active section tab
  const [activeTab, setActiveTab] = useState<'overview' | 'password' | 'mobile' | 'email' | 'audit_logs'>('overview');

  // Account status from server
  const [accountStatus, setAccountStatus] = useState<{
    name: string;
    primaryMobile?: string;
    primaryMobileMasked?: string;
    primaryMobileVerified?: boolean;
    alternativeMobile?: string;
    alternativeMobileMasked?: string;
    alternativeMobileVerified?: boolean;
    maskedMobile: string;
    alternateMobiles: string[];
    maskedEmail: string;
    pendingEmail?: string | null;
    isEmailVerified: boolean;
    smsGatewayConfigured: boolean;
    emailGatewayConfigured: boolean;
  } | null>(null);

  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Password Change Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [passSubmitting, setPassSubmitting] = useState(false);
  const [passSuccess, setPassSuccess] = useState<string | null>(null);
  const [passError, setPassError] = useState<string | null>(null);

  // Mobile Ownership Verification State (Primary 01324221733 & Alternative 01792997726)
  const [verifyTarget, setVerifyTarget] = useState<'primary' | 'alternative' | null>(null);
  const [verifyOtp, setVerifyOtp] = useState('');
  const [verifySubmitting, setVerifySubmitting] = useState(false);
  const [verifySuccess, setVerifySuccess] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Mobile Change Form State
  const [mobileStep, setMobileStep] = useState<'request' | 'verify'>('request');
  const [newMobile, setNewMobile] = useState('');
  const [mobilePassword, setMobilePassword] = useState('');
  const [mobileOtp, setMobileOtp] = useState('');
  const [mobileSubmitting, setMobileSubmitting] = useState(false);
  const [mobileSuccess, setMobileSuccess] = useState<string | null>(null);
  const [mobileError, setMobileError] = useState<string | null>(null);

  // Email Add / Change State
  const [emailStep, setEmailStep] = useState<'request' | 'verify'>('request');
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailVerificationCode, setEmailVerificationCode] = useState('');
  const [emailSubmitting, setEmailSubmitting] = useState(false);
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  // Security Audit Logs
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  // Load account status from server
  const fetchStatus = async () => {
    setIsLoadingStatus(true);
    setStatusError(null);
    try {
      const res = await fetch('/api/auth/headteacher/account-status');
      if (!res.ok) throw new Error('সার্ভার থেকে সিকিউরিটি স্ট্যাটাস লোড করা যায়নি।');
      const data = await res.json();
      setAccountStatus(data);
    } catch (err: any) {
      setStatusError(err.message || 'নেটওয়ার্ক ত্রুটি');
    } finally {
      setIsLoadingStatus(false);
    }
  };

  // Load security activity logs
  const fetchLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const token = localStorage.getItem('ccs_auth_session')
        ? JSON.parse(localStorage.getItem('ccs_auth_session') || '{}').token
        : '';
      const res = await fetch('/api/auth/activity', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.logs || []);
      }
    } catch (err) {
      console.error('Audit logs error:', err);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    fetchLogs();
  }, []);

  // Handle Password Change
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(null);

    if (newPassword !== confirmPassword) {
      setPassError('নতুন পাসওয়ার্ড এবং নিশ্চিতকরণ পাসওয়ার্ড মেলেনি।');
      return;
    }

    if (newPassword.length < 6) {
      setPassError('নতুন পাসওয়ার্ড ন্যূনতম ৬ অক্ষরের হতে হবে।');
      return;
    }

    setPassSubmitting(true);
    try {
      const token = localStorage.getItem('ccs_auth_session')
        ? JSON.parse(localStorage.getItem('ccs_auth_session') || '{}').token
        : '';
      const res = await fetch('/api/auth/headteacher/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'পাসওয়ার্ড পরিবর্তনে সমস্যা হয়েছে।');

      setPassSuccess('প্রধান শিক্ষকের পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      fetchLogs();
    } catch (err: any) {
      setPassError(err.message || 'পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে।');
    } finally {
      setPassSubmitting(false);
    }
  };

  // Handle Ownership Verification OTP Request for Primary (01324221733) or Alternative (01792997726)
  const handleRequestOwnershipOtp = async (target: 'primary' | 'alternative') => {
    setVerifyTarget(target);
    setVerifyError(null);
    setVerifySuccess(null);
    setVerifyOtp('');
    setVerifySubmitting(true);
    try {
      const token = localStorage.getItem('ccs_auth_session')
        ? JSON.parse(localStorage.getItem('ccs_auth_session') || '{}').token
        : '';
      const res = await fetch('/api/auth/headteacher/verify-ownership/request-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ target }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ওটিপি পাঠাতে সমস্যা হয়েছে।');
      setVerifySuccess(data.message);
    } catch (err: any) {
      setVerifyError(err.message || 'ওটিপি অনুরোধ ব্যর্থ হয়েছে।');
    } finally {
      setVerifySubmitting(false);
    }
  };

  // Handle Ownership Verification OTP Confirm
  const handleConfirmOwnershipOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTarget || !verifyOtp) return;
    setVerifyError(null);
    setVerifySuccess(null);
    setVerifySubmitting(true);
    try {
      const token = localStorage.getItem('ccs_auth_session')
        ? JSON.parse(localStorage.getItem('ccs_auth_session') || '{}').token
        : '';
      const res = await fetch('/api/auth/headteacher/verify-ownership/confirm-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ target: verifyTarget, otp: verifyOtp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ওটিপি যাচাইকরণ ব্যর্থ হয়েছে।');
      setVerifySuccess(data.message);
      setVerifyTarget(null);
      setVerifyOtp('');
      fetchStatus();
      fetchLogs();
    } catch (err: any) {
      setVerifyError(err.message || 'ওটিপি যাচাইকরণ ত্রুটি।');
    } finally {
      setVerifySubmitting(false);
    }
  };

  // Handle Mobile Request OTP
  const handleMobileRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setMobileError(null);
    setMobileSuccess(null);

    const clean = newMobile.replace(/[^0-9]/g, '');
    if (clean.length < 11 || !clean.startsWith('01')) {
      setMobileError('সঠিক ১১ ডিজিটের বাংলাদেশী মোবাইল নম্বর দিন (যেমন: 01712345678)।');
      return;
    }

    setMobileSubmitting(true);
    try {
      const token = localStorage.getItem('ccs_auth_session')
        ? JSON.parse(localStorage.getItem('ccs_auth_session') || '{}').token
        : '';
      const res = await fetch('/api/auth/headteacher/change-mobile/request-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newMobile: clean, password: mobilePassword }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ওটিপি পাঠাতে সমস্যা হয়েছে।');

      setMobileStep('verify');
      setMobileSuccess(data.message);
    } catch (err: any) {
      setMobileError(err.message || 'ওটিপি অনুরোধ ব্যর্থ হয়েছে।');
    } finally {
      setMobileSubmitting(false);
    }
  };

  // Handle Mobile Verify OTP
  const handleMobileVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setMobileError(null);
    setMobileSuccess(null);

    setMobileSubmitting(true);
    try {
      const token = localStorage.getItem('ccs_auth_session')
        ? JSON.parse(localStorage.getItem('ccs_auth_session') || '{}').token
        : '';
      const res = await fetch('/api/auth/headteacher/change-mobile/verify-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newMobile, otp: mobileOtp }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ওটিপি যাচাই ব্যর্থ হয়েছে।');

      setMobileSuccess(data.message);
      setMobileStep('request');
      setNewMobile('');
      setMobilePassword('');
      setMobileOtp('');
      fetchStatus();
      fetchLogs();
    } catch (err: any) {
      setMobileError(err.message || 'ওটিপি যাচাইকরণে ত্রুটি হয়েছে।');
    } finally {
      setMobileSubmitting(false);
    }
  };

  // Handle Email Request Verification
  const handleEmailRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailSuccess(null);

    if (!newEmail || !newEmail.includes('@')) {
      setEmailError('সঠিক ইমেইল ঠিকানা প্রদান করুন।');
      return;
    }

    setEmailSubmitting(true);
    try {
      const token = localStorage.getItem('ccs_auth_session')
        ? JSON.parse(localStorage.getItem('ccs_auth_session') || '{}').token
        : '';
      const res = await fetch('/api/auth/headteacher/email/request-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: newEmail, password: emailPassword }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'যাচাইকরণ কোড পাঠাতে সমস্যা হয়েছে।');

      setEmailStep('verify');
      setEmailSuccess(data.message);
      fetchStatus();
    } catch (err: any) {
      setEmailError(err.message || 'ইমেইল যাচাই অনুরোধ ব্যর্থ হয়েছে।');
    } finally {
      setEmailSubmitting(false);
    }
  };

  // Handle Email Confirm Verification
  const handleEmailConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailSuccess(null);

    setEmailSubmitting(true);
    try {
      const token = localStorage.getItem('ccs_auth_session')
        ? JSON.parse(localStorage.getItem('ccs_auth_session') || '{}').token
        : '';
      const res = await fetch('/api/auth/headteacher/email/confirm-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code: emailVerificationCode, email: newEmail }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ইমেইল কোড যাচাইকরণ ব্যর্থ হয়েছে।');

      setEmailSuccess(data.message);
      setEmailStep('request');
      setNewEmail('');
      setEmailPassword('');
      setEmailVerificationCode('');
      fetchStatus();
      fetchLogs();
    } catch (err: any) {
      setEmailError(err.message || 'যাচাইকরণ সম্পন্ন করা যায়নি।');
    } finally {
      setEmailSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Navigation Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {onBackToDashboard && (
            <button
              onClick={onBackToDashboard}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-semibold transition"
            >
              <ArrowLeft className="w-4 h-4" />
              ফিরে যান
            </button>
          )}
          {onBackToDashboard && (
            <button
              onClick={onBackToDashboard}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-sm font-semibold transition"
            >
              <Home className="w-4 h-4" />
              হোম ড্যাশবোর্ড
            </button>
          )}
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-emerald-700" />
              প্রধান শিক্ষক অ্যাকাউন্ট সিকিউরিটি ও রিকভারি
            </h1>
            <p className="text-xs text-slate-500">
              কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ • পাসওয়ার্ড, মোবাইল, ইমেইল ও রিকভারি ব্যবস্থাপনা
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchStatus}
            disabled={isLoadingStatus}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 transition"
            title="রিফ্রেশ করুন"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingStatus ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">রিফ্রেশ</span>
          </button>
          <button
            onClick={logoutUser}
            className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-bold flex items-center gap-1.5 border border-rose-200 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>লগআউট</span>
          </button>
        </div>
      </div>

      {/* Account Security Status Overview Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 text-white rounded-2xl p-6 shadow-md border border-emerald-800 relative overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
          {/* Identity Info */}
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 bg-emerald-800/80 px-2.5 py-1 rounded-full text-xs font-bold text-amber-300">
              <UserCheck className="w-3.5 h-3.5" />
              <span>প্রধান শিক্ষক প্রোফাইল</span>
            </div>
            <h2 className="text-2xl font-black">{schoolInfo.headteacherNameBangla}</h2>
            <p className="text-emerald-200 text-xs">
              পদবি: প্রধান শিক্ষক (Principal) • প্রতিষ্ঠান: {schoolInfo.nameBangla}
            </p>
            <div className="pt-2 text-xs text-emerald-300 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>সুরক্ষা স্থিতি: উচ্চ নিরাপত্তা সম্পন্ন (PBKDF2 SHA-256)</span>
            </div>
          </div>

          {/* Masked Credentials & Readiness */}
          <div className="bg-emerald-900/60 backdrop-blur-sm rounded-xl p-4 border border-emerald-700/60 space-y-3">
            <div className="text-xs font-bold text-emerald-200 uppercase tracking-wide">
              নিবন্ধিত রিকভারি চ্যানেল (Recovery Channels)
            </div>

            {/* Primary Mobile */}
            <div className="flex items-center justify-between text-xs border-b border-emerald-800/80 pb-2">
              <span className="text-emerald-300 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                প্রাথমিক মোবাইল (Primary):
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-bold text-white bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                  {accountStatus?.primaryMobileMasked || '01324***733'}
                </span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-bold border border-emerald-500/40">
                  সক্রিয় ✓
                </span>
              </div>
            </div>

            {/* Alternative Mobile */}
            <div className="flex items-center justify-between text-xs border-b border-emerald-800/80 pb-2">
              <span className="text-emerald-300 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-teal-400" />
                বিকল্প মোবাইল (Alternative):
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-bold text-white bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                  {accountStatus?.alternativeMobileMasked || '01792***726'}
                </span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-bold border border-emerald-500/40">
                  সক্রিয় ✓
                </span>
              </div>
            </div>

            {/* Email */}
            <div className="flex items-center justify-between text-xs border-b border-emerald-800/80 pb-2">
              <span className="text-emerald-300 flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-blue-400" />
                ইমেইল ঠিকানা:
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-bold text-white bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                  {accountStatus?.maskedEmail || 'mds***01@gmail.com'}
                </span>
                {accountStatus?.isEmailVerified ? (
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-bold border border-emerald-500/40">
                    যাচাইকৃত ✓
                  </span>
                ) : (
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-bold border border-amber-500/40">
                    অপেক্ষমান
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-emerald-300">অ্যাকাউন্ট রিকভারি স্থিতি:</span>
              <span className="font-bold text-amber-300">
                প্রাথমিক + বিকল্প এসএমএস ও ইমেইল সক্রিয়
              </span>
            </div>
          </div>

          {/* Gateway Disclosure Notice */}
          <div className="bg-emerald-900/60 backdrop-blur-sm rounded-xl p-4 border border-emerald-700/60 space-y-2">
            <div className="text-xs font-bold text-emerald-200 uppercase tracking-wide flex items-center gap-1.5">
              <Server className="w-4 h-4 text-amber-300" />
              গেটওয়ে ও সার্ভার কনফিগারেশন
            </div>

            <div className="text-xs space-y-1.5 text-emerald-200">
              <div className="flex items-center justify-between">
                <span>এসএমএস গেটওয়ে (SMS API):</span>
                <span className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                  accountStatus?.smsGatewayConfigured
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}>
                  {accountStatus?.smsGatewayConfigured ? 'সক্রিয় (Live Gateway)' : 'অপেক্ষমান (SMS_API_KEY সেট নেই)'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span>ইমেইল সার্ভিস (SMTP/Mail):</span>
                <span className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                  accountStatus?.emailGatewayConfigured
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}>
                  {accountStatus?.emailGatewayConfigured ? 'সক্রিয় (Live SMTP)' : 'অপেক্ষমান (SMTP_HOST সেট নেই)'}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-emerald-300/80 leading-relaxed pt-1">
              * টেলিকম এসএমএস গেটওয়ে (SMS_API_KEY) কনফিগার না থাকলে সরাসরি হ্যান্ডসেটে এসএমএস ডেলিভারি সম্ভব নয়। সুরক্ষা মানদণ্ড অনুযায়ী স্ক্রিনে ওটিপি প্রদর্শন সম্পূর্ণ নিষিদ্ধ রাখা হয়েছে।
            </p>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'overview'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          নিরাপত্তা ওভারভিউ
        </button>

        <button
          onClick={() => setActiveTab('password')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'password'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          পাসওয়ার্ড পরিবর্তন
        </button>

        <button
          onClick={() => setActiveTab('mobile')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'mobile'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          মোবাইল ও মালিকানা যাচাই
        </button>

        <button
          onClick={() => setActiveTab('email')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'email'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Mail className="w-4 h-4" />
          ইমেইল যোগ ও যাচাই
        </button>

        <button
          onClick={() => {
            setActiveTab('audit_logs');
            fetchLogs();
          }}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'audit_logs'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          নিরাপত্তা লগ ({auditLogs.length})
        </button>
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Lock className="w-5 h-5 text-emerald-700" />
              প্রধান শিক্ষকের অ্যাকাউন্ট অ্যাক্সেস নীতিমালা
            </h3>
            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
                <div>
                  <b className="text-emerald-950 block">নিবন্ধিত মোবাইল নম্বর রিকভারি:</b>
                  প্রধান শিক্ষকের নিবন্ধিত প্রাথমিক নম্বর (০১৩২৪২২১৭৩৩) অথবা বিকল্প নম্বর (০১৭৯২৯৯৭৭২৬) এর মাধ্যমে ৬ ডিজিটের এসএমএস ওটিপি দ্বারা যেকোনো সময় পাসওয়ার্ড পুনরুদ্ধার করা যায়।
                </div>
              </div>

              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200 flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-blue-700 flex-shrink-0 mt-0.5" />
                <div>
                  <b className="text-blue-950 block">ইমেইল ভিত্তিক যাচাইকরণ:</b>
                  যাচাইকৃত ইমেইল ঠিকানায় রিকভারি কোড পাঠিয়ে পাসওয়ার্ড রিসেট করা যায়। ইমেইল পরিবর্তনের ক্ষেত্রে বর্তমান পাসওয়ার্ড দিয়ে পুনরায় প্রমাণীকরণ আবশ্যক।
                </div>
              </div>

              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                <div>
                  <b className="text-amber-950 block">সেশন নিরাপত্তা ও রেট লিমিট:</b>
                  পাসওয়ার্ড রিসেটের সাথে সাথে সকল ডিভাইস হতে পূর্বের সকল সেশন তাৎক্ষণিক বাতিল (invalidate) হয়ে যায়। প্রতি ১৫ মিনিটে সর্বোচ্চ ৫ বার লগইন/ওটিপি অনুরোধ করা সম্ভব।
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-emerald-700" />
              দ্রুত সিকিউরিটি অ্যাকশন
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => setActiveTab('password')}
                className="p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-left transition group"
              >
                <KeyRound className="w-6 h-6 text-emerald-700 mb-2 group-hover:scale-110 transition-transform" />
                <div className="font-bold text-xs text-slate-900">পাসওয়ার্ড পরিবর্তন</div>
                <div className="text-[11px] text-slate-500">বর্তমান পাসওয়ার্ড হালনাগাদ করুন</div>
              </button>

              <button
                onClick={() => setActiveTab('mobile')}
                className="p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-left transition group"
              >
                <Smartphone className="w-6 h-6 text-emerald-700 mb-2 group-hover:scale-110 transition-transform" />
                <div className="font-bold text-xs text-slate-900">মোবাইল পরিবর্তন</div>
                <div className="text-[11px] text-slate-500">ওটিপি যাচাই সাপেক্ষে নতুন নম্বর</div>
              </button>

              <button
                onClick={() => setActiveTab('email')}
                className="p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-left transition group"
              >
                <Mail className="w-6 h-6 text-emerald-700 mb-2 group-hover:scale-110 transition-transform" />
                <div className="font-bold text-xs text-slate-900">ইমেইল যাচাই ও যুক্ত</div>
                <div className="text-[11px] text-slate-500">রিকভারি ইমেইল সক্রিয় করুন</div>
              </button>

              <button
                onClick={() => {
                  setActiveTab('audit_logs');
                  fetchLogs();
                }}
                className="p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-left transition group"
              >
                <FileText className="w-6 h-6 text-emerald-700 mb-2 group-hover:scale-110 transition-transform" />
                <div className="font-bold text-xs text-slate-900">অডিট লগ পরিদর্শন</div>
                <div className="text-[11px] text-slate-500">লগইন ও নিরাপত্তা কার্যকলাপ</div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Change Password */}
      {activeTab === 'password' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 max-w-xl mx-auto space-y-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900">প্রধান শিক্ষকের পাসওয়ার্ড পরিবর্তন</h3>
            <p className="text-xs text-slate-500">
              বর্তমান পাসওয়ার্ড যাচাই করে নতুন শক্তিশালী পাসওয়ার্ড সেট করুন। পাসওয়ার্ড পরিবর্তন হলে নিরাপদ হ্যাশ হিসেবে সংরক্ষিত থাকবে।
            </p>
          </div>

          {passError && (
            <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              <span>{passError}</span>
            </div>
          )}

          {passSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-700" />
              <span>{passSuccess}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-700 font-bold mb-1">বর্তমান পাসওয়ার্ড *</label>
              <div className="relative">
                <input
                  type={showCurrentPass ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="বর্তমান পাসওয়ার্ড লিখুন..."
                  className="w-full pl-3 pr-10 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPass(!showCurrentPass)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">নতুন পাসওয়ার্ড (ন্যূনতম ৬ অক্ষর) *</label>
              <div className="relative">
                <input
                  type={showNewPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="নতুন পাসওয়ার্ড লিখুন..."
                  className="w-full pl-3 pr-10 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">নতুন পাসওয়ার্ড নিশ্চিতকরণ *</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="নতুন পাসওয়ার্ড পুনরায় লিখুন..."
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={passSubmitting}
              className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              {passSubmitting ? 'সংরক্ষণ হচ্ছে...' : 'পাসওয়ার্ড পরিবর্তন সম্পন্ন করুন'}
            </button>
          </form>
        </div>
      )}

      {/* Tab 3: Change Mobile Number */}
      {/* Tab 3: Change Mobile Number & Ownership Verification */}
      {activeTab === 'mobile' && (
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Recovery Mobile Numbers & Ownership Verification Card */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-800 text-[11px] font-bold rounded-full border border-emerald-200 mb-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                অ্যাকাউন্ট রিকভারি চ্যানেল
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                নিবন্ধিত রিকভারি মোবাইল নম্বর ও মালিকানা যাচাই
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed mt-1">
                পাসওয়ার্ড পুনরুদ্ধারের জন্য দুটি অনুমোদিত মোবাইল নম্বর নির্ধারিত রয়েছে। জরুরি প্রয়োজনে তাৎক্ষণিক রিকভারি নিশ্চিত করতে উভয়ের মালিকানা যাচাইকরণ (SMS OTP Verification) সম্পন্ন রাখা আবশ্যক।
              </p>
            </div>

            {verifyError && (
              <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                <span>{verifyError}</span>
              </div>
            )}

            {verifySuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg text-xs flex items-center gap-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-700" />
                <span>{verifySuccess}</span>
              </div>
            )}

            {/* Active OTP Verification Modal / Inline Form */}
            {verifyTarget && (
              <div className="p-4 bg-emerald-50/70 border border-emerald-300 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-emerald-700" />
                    {verifyTarget === 'primary' ? 'প্রাথমিক মোবাইল (০১৩২৪-২২১৭৩৩)' : 'বিকল্প মোবাইল (০১৭৯২-৯৯৭৭২৬)'} মালিকানা যাচাই
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setVerifyTarget(null);
                      setVerifyOtp('');
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 font-semibold"
                  >
                    বাতিল
                  </button>
                </div>

                <form onSubmit={handleConfirmOwnershipOtp} className="space-y-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1 text-xs">
                      নম্বরে প্রেরিত ৬ ডিজিটের ওটিপি যাচাই কোড লিখুন:
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={verifyOtp}
                      onChange={(e) => setVerifyOtp(e.target.value)}
                      placeholder="যেমন: 123456"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none font-mono text-center text-lg tracking-widest bg-white"
                    />
                  </div>

                  <div className="p-2.5 bg-amber-50/80 border border-amber-200 rounded-lg text-[11px] text-amber-900 leading-relaxed">
                    * গোপনীয়তা সুরক্ষার স্বার্থে ওটিপি কোড সরাসরি সিস্টেমে প্রদর্শিত হয় না। সার্ভারে লাইভ এসএমএস গেটওয়ে কনফিগারেশন থাকা সাপেক্ষে সরাসরি এসএমএস যাবে।
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyTarget(null);
                        setVerifyOtp('');
                      }}
                      className="w-1/3 py-2 border border-slate-300 text-slate-700 font-bold rounded-lg text-xs hover:bg-slate-100"
                    >
                      বন্ধ করুন
                    </button>
                    <button
                      type="submit"
                      disabled={verifySubmitting}
                      className="w-2/3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      {verifySubmitting ? 'যাচাই হচ্ছে...' : 'ওটিপি নিশ্চিত ও সক্রিয় করুন'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Channels Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Channel 1: Primary Number 01324221733 */}
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/30 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                      প্রাথমিক নম্বর (Primary)
                    </span>
                    <div className="font-mono font-black text-base text-slate-900 mt-1">
                      01324221733
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      মাস্কড রূপ: {accountStatus?.primaryMobileMasked || '01324***733'}
                    </div>
                  </div>
                  {accountStatus?.primaryMobileVerified ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                      <CheckCircle className="w-3 h-3 text-emerald-600" />
                      যাচাইকৃত ও সক্রিয়
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-600" />
                      অপেক্ষমান
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-600">
                  প্রধান শিক্ষকের প্রধান এসএমএস ওটিপি পাসওয়ার্ড রিকভারি চ্যানেল। লগইন ও রিসেটে ব্যবহৃত হয়।
                </p>

                <button
                  type="button"
                  disabled={verifySubmitting}
                  onClick={() => handleRequestOwnershipOtp('primary')}
                  className="w-full py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  এসএমএস ওটিপি দ্বারা মালিকানা যাচাই
                </button>
              </div>

              {/* Channel 2: Alternative Number 01792997726 */}
              <div className="p-4 rounded-xl border border-teal-200 bg-teal-50/30 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 bg-teal-100 px-2 py-0.5 rounded">
                      বিকল্প নম্বর (Alternative)
                    </span>
                    <div className="font-mono font-black text-base text-slate-900 mt-1">
                      01792997726
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      মাস্কড রূপ: {accountStatus?.alternativeMobileMasked || '01792***726'}
                    </div>
                  </div>
                  {accountStatus?.alternativeMobileVerified ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-300 flex items-center gap-1">
                      <CheckCircle className="w-3 h-3 text-teal-600" />
                      যাচাইকৃত ও সক্রিয়
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-600" />
                      অপেক্ষমান
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-600">
                  প্রাথমিক নম্বরে সমস্যা হলে এই বিকল্প ব্যাকআপ নম্বরে এসএমএস ওটিপি গ্রহণ করে পাসওয়ার্ড উদ্ধার করা যাবে।
                </p>

                <button
                  type="button"
                  disabled={verifySubmitting}
                  onClick={() => handleRequestOwnershipOtp('alternative')}
                  className="w-full py-2 bg-teal-800 hover:bg-teal-900 text-white rounded-lg font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  এসএমএস ওটিপি দ্বারা মালিকানা যাচাই
                </button>
              </div>
            </div>
          </div>

          {/* Change Mobile Number Form Card */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                প্রধান শিক্ষকের প্রাথমিক মোবাইল নম্বর পরিবর্তন
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                বর্তমান প্রাথমিক নম্বর: <strong className="font-mono text-emerald-800">{accountStatus?.primaryMobileMasked || '01324***733'}</strong>। নতুন নম্বর সফলভাবে ওটিপি যাচাই না হওয়া পর্যন্ত পূর্বের নম্বর বহাল থাকবে।
              </p>
            </div>

            {mobileError && (
              <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                <span>{mobileError}</span>
              </div>
            )}

            {mobileSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg text-xs flex items-center gap-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-700" />
                <span>{mobileSuccess}</span>
              </div>
            )}

            {mobileStep === 'request' ? (
              <form onSubmit={handleMobileRequestOtp} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    প্রধান শিক্ষকের বর্তমান পাসওয়ার্ড (প্রমাণীকরণ আবশ্যক) *
                  </label>
                  <input
                    type="password"
                    required
                    value={mobilePassword}
                    onChange={(e) => setMobilePassword(e.target.value)}
                    placeholder="বর্তমান পাসওয়ার্ড লিখুন..."
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none text-xs"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    নতুন ১১ ডিজিটের মোবাইল নম্বর *
                  </label>
                  <input
                    type="tel"
                    required
                    value={newMobile}
                    onChange={(e) => setNewMobile(e.target.value)}
                    placeholder="01324221733"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none font-mono text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={mobileSubmitting}
                  className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-2"
                >
                  <Smartphone className="w-4 h-4" />
                  {mobileSubmitting ? 'অনুরোধ প্রক্রিয়াধীন...' : 'যাচাইকরণ কোড (OTP) পাঠান'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleMobileVerifyOtp} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    নতুন নম্বরে প্রেরিত ৬ ডিজিটের ওটিপি কোড লিখুন *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={mobileOtp}
                    onChange={(e) => setMobileOtp(e.target.value)}
                    placeholder="যেমন: 123456"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none font-mono text-center text-lg tracking-widest"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileStep('request')}
                    className="w-1/3 py-2.5 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-100 transition"
                  >
                    পুনরায় চেষ্টা
                  </button>
                  <button
                    type="submit"
                    disabled={mobileSubmitting}
                    className="w-2/3 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    {mobileSubmitting ? 'যাচাই হচ্ছে...' : 'ওটিপি নিশ্চিত ও নম্বর আপডেট'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Add / Verify / Change Email */}
      {activeTab === 'email' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 max-w-xl mx-auto space-y-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900">ইমেইল ঠিকানা যোগ, পরিবর্তন ও যাচাইকরণ</h3>
            <p className="text-xs text-slate-500">
              বর্তমান ইমেইল: <strong className="font-mono text-emerald-800">{accountStatus?.maskedEmail || 'mds***01@gmail.com'}</strong>{' '}
              ({accountStatus?.isEmailVerified ? 'যাচাইকৃত ✓' : 'অপেক্ষমান'})।
              যাচাইকৃত ইমেইল পরবর্তীতে পাসওয়ার্ড রিকভারিতে ব্যবহার করা যাবে।
            </p>
          </div>

          {emailError && (
            <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              <span>{emailError}</span>
            </div>
          )}

          {emailSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-700" />
              <span>{emailSuccess}</span>
            </div>
          )}

          {emailStep === 'request' ? (
            <form onSubmit={handleEmailRequest} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  প্রধান শিক্ষকের বর্তমান পাসওয়ার্ড *
                </label>
                <input
                  type="password"
                  required
                  value={emailPassword}
                  onChange={(e) => setEmailPassword(e.target.value)}
                  placeholder="বর্তমান পাসওয়ার্ড লিখুন..."
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  নতুন / হালনাগাদ ইমেইল ঠিকানা *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="headteacher@example.com"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none font-mono text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={emailSubmitting}
                className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-2"
              >
                <Mail className="w-4 h-4" />
                {emailSubmitting ? 'কোড পাঠানো হচ্ছে...' : 'ইমেইল যাচাইকরণ কোড পাঠান'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleEmailConfirm} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  ইমেইলে প্রেরিত ৬ ডিজিটের কোড প্রদান করুন *
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={emailVerificationCode}
                  onChange={(e) => setEmailVerificationCode(e.target.value)}
                  placeholder="যেমন: 123456"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none font-mono text-center text-lg tracking-widest"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEmailStep('request')}
                  className="w-1/3 py-2.5 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-100 transition"
                >
                  পুনরায় চেষ্টা
                </button>
                <button
                  type="submit"
                  disabled={emailSubmitting}
                  className="w-2/3 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-2"
                >
                  <CheckCircle className="w-4 h-4" />
                  {emailSubmitting ? 'যাচাই হচ্ছে...' : 'ইমেইল নিশ্চিত ও সক্রিয় করুন'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Tab 5: Security Activity Logs */}
      {activeTab === 'audit_logs' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden space-y-4 p-4">
          <div className="flex items-center justify-between pb-2 border-b">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">সাম্প্রতিক নিরাপত্তা ও প্রমাণীকরণ লগ</h3>
              <p className="text-xs text-slate-500">লগইন, পাসওয়ার্ড পরিবর্তন, ওটিপি ও প্রশাসনিক কার্যকলাপ</p>
            </div>
            <button
              onClick={fetchLogs}
              className="text-xs text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLogs ? 'animate-spin' : ''}`} />
              রিফ্রেশ
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 text-[11px] text-slate-600 uppercase font-semibold">
                <tr>
                  <th className="p-2.5">সময় ও তারিখ</th>
                  <th className="p-2.5">কার্যকলাপ (Action)</th>
                  <th className="p-2.5">ব্যবহারকারী</th>
                  <th className="p-2.5">আইপি (IP)</th>
                  <th className="p-2.5">অবস্থা</th>
                  <th className="p-2.5">বিবরণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {auditLogs.slice(0, 20).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="p-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString('bn-BD')}
                    </td>
                    <td className="p-2.5 font-bold text-slate-900">{log.action}</td>
                    <td className="p-2.5 font-medium">{log.userName || log.mobile || 'Admin'}</td>
                    <td className="p-2.5 font-mono text-slate-500">{log.ip}</td>
                    <td className="p-2.5">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                        log.status === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {log.status === 'success' ? 'সফল' : 'ব্যর্থ'}
                      </span>
                    </td>
                    <td className="p-2.5 text-slate-600 max-w-xs truncate" title={log.details}>
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
