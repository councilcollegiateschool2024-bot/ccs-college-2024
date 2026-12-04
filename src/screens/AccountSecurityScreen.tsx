import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import { apiRequest, getStoredAuthToken } from '../utils/apiClient';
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
  Clock,
  Eye,
  EyeOff,
  UserCheck,
  Server,
  FileText,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { BangladeshPhoneInput } from '../components/common/BangladeshPhoneInput';
import { localizeServerMessage } from '../data/translations';
import { localizeDigits } from '../utils/dateUtils';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface AccountSecurityScreenProps {
  initialTab?: 'overview' | 'password' | 'mobile' | 'email' | 'audit_logs';
  embedded?: boolean;
  onBack?: () => void;
}

export const AccountSecurityScreen: React.FC<AccountSecurityScreenProps> = ({
  initialTab,
  embedded = false,
  onBack,
}) => {
  const { currentRole, schoolInfo, logoutUser, language, pickLang, formatNumLoc, formatDateLoc } = useSchool();
  const isAdminRole = currentRole === 'admin';

  // Active section tab
  const [activeTab, setActiveTab] = useState<'overview' | 'password' | 'mobile' | 'email' | 'audit_logs'>(
    initialTab || 'overview'
  );

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  // Dedicated Admin account status state (isolated from Headteacher)
  const [adminStatus, setAdminStatus] = useState<{
    userId: string;
    name: string;
    mobile: string;
    maskedMobile: string;
    hasPasswordSet: boolean;
    isVerified: boolean;
    smsGatewayConfigured: boolean;
  } | null>(null);
  const [adminOtp, setAdminOtp] = useState('');
  const [adminOtpSent, setAdminOtpSent] = useState(false);
  const [adminOtpPassword, setAdminOtpPassword] = useState('');
  const [adminOtpSubmitting, setAdminOtpSubmitting] = useState(false);
  const [adminOtpMsg, setAdminOtpMsg] = useState<string | null>(null);
  const [adminOtpErr, setAdminOtpErr] = useState<string | null>(null);

  // Headteacher account status from server
  const [accountStatus, setAccountStatus] = useState<{
    name: string;
    primaryMobile?: string;
    primaryMobileMasked?: string;
    primaryMobileVerified?: boolean;
    maskedMobile: string;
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

  // Mobile Ownership Verification State
  const [verifyTarget, setVerifyTarget] = useState<'primary' | null>(null);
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

  // Load account status from server strictly scoped by active role
  const fetchStatus = async () => {
    setIsLoadingStatus(true);
    setStatusError(null);
    try {
      if (isAdminRole) {
        const data = await apiRequest('/api/auth/admin/account-status', { language });
        setAdminStatus(data);
      } else {
        const data = await apiRequest('/api/auth/headteacher/account-status', { language });
        setAccountStatus(data);
      }
    } catch (err: any) {
      setStatusError(
        localizeServerMessage(err.message || pickLang('নেটওয়ার্ক ত্রুটি', 'Network error'), language)
      );
    } finally {
      setIsLoadingStatus(false);
    }
  };

  // Load security activity logs
  const fetchLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const token = getStoredAuthToken() || '';
      const data = await apiRequest('/api/auth/activity', {
        language,
        token,
      });
      setAuditLogs(data.logs || []);
    } catch (err) {
      console.error('Audit logs error:', err);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    fetchLogs();
  }, [isAdminRole]);

  // Handle Admin OTP Setup / Verification Request
  const handleAdminRequestOtp = async () => {
    setAdminOtpErr(null);
    setAdminOtpMsg(null);
    setAdminOtpSubmitting(true);
    try {
      const targetMobile = adminStatus?.mobile || '01792997726';
      const data = await apiRequest('/api/auth/admin/request-otp', {
        method: 'POST',
        language,
        body: { mobile: targetMobile },
      });
      setAdminOtpSent(true);
      setAdminOtpMsg(localizeServerMessage(data.message, language));
      fetchLogs();
    } catch (err: any) {
      setAdminOtpErr(
        localizeServerMessage(err.message || pickLang('ওটিপি অনুরোধ ব্যর্থ হয়েছে।', 'OTP request failed.'), language)
      );
    } finally {
      setAdminOtpSubmitting(false);
    }
  };

  const handleAdminVerifyOtpSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminOtpErr(null);
    setAdminOtpMsg(null);
    setAdminOtpSubmitting(true);
    try {
      const targetMobile = adminStatus?.mobile || '01792997726';
      await apiRequest('/api/auth/admin/verify-otp-setup', {
        method: 'POST',
        language,
        body: {
          mobile: targetMobile,
          otp: adminOtp,
          ...(adminOtpPassword ? { newPassword: adminOtpPassword } : {}),
        },
      });
      setAdminOtpMsg(
        pickLang('অ্যাডমিন অ্যাকাউন্ট সফলভাবে যাচাই ও হালনাগাদ করা হয়েছে!', 'Admin account verified and updated successfully!')
      );
      setAdminOtp('');
      setAdminOtpPassword('');
      setAdminOtpSent(false);
      fetchStatus();
      fetchLogs();
    } catch (err: any) {
      setAdminOtpErr(
        localizeServerMessage(err.message || pickLang('ওটিপি যাচাইকরণ ব্যর্থ হয়েছে।', 'OTP verification failed.'), language)
      );
    } finally {
      setAdminOtpSubmitting(false);
    }
  };

  // Handle Password Change
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(null);

    if (newPassword !== confirmPassword) {
      setPassError(
        pickLang('নতুন পাসওয়ার্ড এবং নিশ্চিতকরণ পাসওয়ার্ড মেলেনি।', 'New password and confirmation password do not match.')
      );
      return;
    }

    if (newPassword.length < 4) {
      setPassError(
        pickLang('নতুন পাসওয়ার্ড ন্যূনতম ৪ অক্ষরের হতে হবে।', 'New password must be at least 4 characters long.')
      );
      return;
    }

    setPassSubmitting(true);
    try {
      const token = getStoredAuthToken() || '';
      const endpoint = isAdminRole
        ? '/api/auth/admin/change-password'
        : currentRole === 'headteacher'
        ? '/api/auth/headteacher/change-password'
        : '/api/auth/change-password';
      await apiRequest(endpoint, {
        method: 'POST',
        language,
        token,
        body: { currentPassword, newPassword },
      });

      setPassSuccess(
        isAdminRole
          ? pickLang('অ্যাডমিন পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!', 'Admin password changed successfully!')
          : currentRole === 'headteacher'
          ? pickLang('প্রধান শিক্ষকের পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!', 'Headteacher password changed successfully!')
          : pickLang('পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!', 'Password changed successfully!')
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      fetchStatus();
      fetchLogs();
    } catch (err: any) {
      setPassError(
        localizeServerMessage(err.message || pickLang('পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে।', 'Password change failed.'), language)
      );
    } finally {
      setPassSubmitting(false);
    }
  };

  // Handle Ownership Verification OTP Request
  const handleRequestOwnershipOtp = async () => {
    setVerifyTarget('primary');
    setVerifyError(null);
    setVerifySuccess(null);
    setVerifyOtp('');
    setVerifySubmitting(true);
    try {
      const token = getStoredAuthToken() || '';
      const data = await apiRequest('/api/auth/headteacher/verify-ownership/request-otp', {
        method: 'POST',
        language,
        token,
        body: { target: 'primary' },
      });
      setVerifySuccess(localizeServerMessage(data.message, language));
    } catch (err: any) {
      setVerifyError(
        localizeServerMessage(err.message || pickLang('ওটিপি অনুরোধ ব্যর্থ হয়েছে।', 'OTP request failed.'), language)
      );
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
      const token = getStoredAuthToken() || '';
      const data = await apiRequest('/api/auth/headteacher/verify-ownership/confirm-otp', {
        method: 'POST',
        language,
        token,
        body: { target: verifyTarget, otp: verifyOtp },
      });
      setVerifySuccess(localizeServerMessage(data.message, language));
      setVerifyTarget(null);
      setVerifyOtp('');
      fetchStatus();
      fetchLogs();
    } catch (err: any) {
      setVerifyError(
        localizeServerMessage(err.message || pickLang('ওটিপি যাচাইকরণ ত্রুটি।', 'OTP verification error.'), language)
      );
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
      setMobileError(
        pickLang(
          'সঠিক ১১ ডিজিটের বাংলাদেশী মোবাইল নম্বর দিন (যেমন: ০১৭১২৩৪৫৬৭৮)।',
          'Please enter a valid 11-digit Bangladeshi mobile number (e.g. 01712345678).'
        )
      );
      return;
    }

    setMobileSubmitting(true);
    try {
      const token = getStoredAuthToken() || '';
      const data = await apiRequest('/api/auth/headteacher/change-mobile/request-otp', {
        method: 'POST',
        language,
        token,
        body: { newMobile: clean, password: mobilePassword },
      });

      setMobileStep('verify');
      setMobileSuccess(localizeServerMessage(data.message, language));
    } catch (err: any) {
      setMobileError(
        localizeServerMessage(err.message || pickLang('ওটিপি অনুরোধ ব্যর্থ হয়েছে।', 'OTP request failed.'), language)
      );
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
      const token = getStoredAuthToken() || '';
      const data = await apiRequest('/api/auth/headteacher/change-mobile/verify-otp', {
        method: 'POST',
        language,
        token,
        body: { newMobile, otp: mobileOtp },
      });

      setMobileSuccess(localizeServerMessage(data.message, language));
      setMobileStep('request');
      setNewMobile('');
      setMobilePassword('');
      setMobileOtp('');
      fetchStatus();
      fetchLogs();
    } catch (err: any) {
      setMobileError(
        localizeServerMessage(err.message || pickLang('ওটিপি যাচাইকরণে ত্রুটি হয়েছে।', 'Error verifying OTP.'), language)
      );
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
      setEmailError(pickLang('সঠিক ইমেইল ঠিকানা প্রদান করুন।', 'Please provide a valid email address.'));
      return;
    }

    setEmailSubmitting(true);
    try {
      const token = getStoredAuthToken() || '';
      const data = await apiRequest('/api/auth/headteacher/email/request-verification', {
        method: 'POST',
        language,
        token,
        body: { email: newEmail, password: emailPassword },
      });

      setEmailStep('verify');
      setEmailSuccess(localizeServerMessage(data.message, language));
      fetchStatus();
    } catch (err: any) {
      setEmailError(
        localizeServerMessage(err.message || pickLang('ইমেইল যাচাই অনুরোধ ব্যর্থ হয়েছে।', 'Email verification request failed.'), language)
      );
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
      const token = getStoredAuthToken() || '';
      const data = await apiRequest('/api/auth/headteacher/email/confirm-verification', {
        method: 'POST',
        language,
        token,
        body: { code: emailVerificationCode, email: newEmail },
      });

      setEmailSuccess(localizeServerMessage(data.message, language));
      setEmailStep('request');
      setNewEmail('');
      setEmailPassword('');
      setEmailVerificationCode('');
      fetchStatus();
      fetchLogs();
    } catch (err: any) {
      setEmailError(
        localizeServerMessage(err.message || pickLang('যাচাইকরণ সম্পন্ন করা যায়নি।', 'Verification could not be completed.'), language)
      );
    } finally {
      setEmailSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Navigation Bar */}
      {!embedded && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SubPageBackButton onBack={onBack} />
            <div>
              <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-emerald-700" />
                {isAdminRole
                  ? pickLang('অ্যাডমিন / সুপার অ্যাডমিন অ্যাকাউন্ট নিরাপত্তা', 'Admin / Super Admin Account Security')
                  : pickLang('প্রধান শিক্ষক অ্যাকাউন্ট সিকিউরিটি ও রিকভারি', 'Headteacher Account Security & Recovery')}
              </h1>
              <p className="text-xs text-slate-500">
                {language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish} •{' '}
                {isAdminRole
                  ? pickLang('সুপার অ্যাডমিন পাসওয়ার্ড, OTP ও নিরাপত্তা লগ', 'Super Admin password, OTP & security logs')
                  : pickLang('পাসওয়ার্ড, মোবাইল, ইমেইল ও রিকভারি ব্যবস্থাপনা', 'Password, mobile, email & recovery management')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchStatus}
              disabled={isLoadingStatus}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 transition"
              title={pickLang('রিফ্রেশ করুন', 'Refresh')}
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingStatus ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{pickLang('রিফ্রেশ', 'Refresh')}</span>
            </button>
            <button
              onClick={logoutUser}
              className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-bold flex items-center gap-1.5 border border-rose-200 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>{pickLang('লগআউট', 'Logout')}</span>
            </button>
          </div>
        </div>
      )}

      {statusError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
          <span>{statusError}</span>
        </div>
      )}

      {/* Account Security Status Overview Banner */}
      {isAdminRole ? (
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-indigo-800 relative overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 bg-indigo-800/80 px-2.5 py-1 rounded-full text-xs font-bold text-amber-300">
                <UserCheck className="w-3.5 h-3.5" />
                <span>{pickLang('সুপার অ্যাডমিন প্রোফাইল', 'Super Admin Profile')}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black">
                {adminStatus?.name || pickLang('অ্যাডমিন / সুপার অ্যাডমিন', 'Admin / Super Admin')}
              </h2>
              <p className="text-indigo-200 text-xs">
                {pickLang('ভূমিকা: সিস্টেম অ্যাডমিন', 'Role: System Admin')} •{' '}
                {language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
              </p>
              <div className="pt-2 text-xs text-emerald-300 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                <span>
                  {pickLang('প্রধান শিক্ষক (01324221733) হতে সম্পূর্ণ পৃথকীকৃত', 'Strictly separated from Headteacher (01324221733)')}
                </span>
              </div>
            </div>

            <div className="bg-indigo-900/50 backdrop-blur-sm rounded-xl p-4 border border-indigo-700/60 space-y-3">
              <div className="text-xs font-bold text-indigo-200 uppercase tracking-wide">
                {pickLang('অ্যাডমিন নিবন্ধিত তথ্য', 'Admin Registered Credentials')}
              </div>
              <div className="flex items-center justify-between text-xs border-b border-indigo-800/80 pb-2">
                <span className="text-indigo-200 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-amber-300" />
                  {pickLang('অ্যাডমিন মোবাইল:', 'Admin Mobile:')}
                </span>
                <span className="font-mono font-bold text-white bg-indigo-950 px-2 py-0.5 rounded border border-indigo-800">
                  {adminStatus?.mobile || '01792997726'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs border-b border-indigo-800/80 pb-2">
                <span className="text-indigo-200">{pickLang('পাসওয়ার্ড স্ট্যাটাস:', 'Password Status:')}</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${adminStatus?.hasPasswordSet ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                  {adminStatus?.hasPasswordSet ? pickLang('সেট করা আছে ✓', 'Set ✓') : pickLang('সেট করা হয়নি', 'Not Set')}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-indigo-200">{pickLang('যাচাইকরণ:', 'Verification:')}</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${adminStatus?.isVerified ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                  {adminStatus?.isVerified ? pickLang('যাচাইকৃত ✓', 'Verified ✓') : pickLang('অপেক্ষমাণ', 'Pending')}
                </span>
              </div>
            </div>

            <div className="bg-indigo-900/50 backdrop-blur-sm rounded-xl p-4 border border-indigo-700/60 space-y-2">
              <div className="text-xs font-bold text-indigo-200 uppercase tracking-wide flex items-center gap-1.5">
                <Server className="w-4 h-4 text-amber-300" />
                {pickLang('অ্যাডমিন এসএমএস গেটওয়ে', 'Admin SMS Gateway')}
              </div>
              <div className="flex items-center justify-between text-xs text-indigo-200 pt-1">
                <span>{pickLang('এসএমএস গেটওয়ে:', 'SMS Gateway:')}</span>
                <span
                  className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                    adminStatus?.smsGatewayConfigured
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {adminStatus?.smsGatewayConfigured
                    ? pickLang('সক্রিয় (SMSGat)', 'Live SMSGat Gateway')
                    : pickLang('অপেক্ষমান (SMS Gateway Settings-এ সেট করুন)', 'Pending (Set in SMS Gateway Settings)')}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 text-white rounded-2xl p-6 shadow-md border border-emerald-800 relative overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
            {/* Identity Info */}
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 bg-emerald-800/80 px-2.5 py-1 rounded-full text-xs font-bold text-amber-300">
                <UserCheck className="w-3.5 h-3.5" />
                <span>{pickLang('প্রধান শিক্ষক প্রোফাইল', 'Headteacher Profile')}</span>
              </div>
              <h2 className="text-2xl font-black">
                {language === 'bn'
                  ? schoolInfo.headteacherNameBangla
                  : schoolInfo.headteacherNameEnglish || schoolInfo.headteacherNameBangla}
              </h2>
              <p className="text-emerald-200 text-xs">
                {pickLang('পদবি: প্রধান শিক্ষক', 'Designation: Headteacher')} •{' '}
                {pickLang('প্রতিষ্ঠান:', 'Institution:')}{' '}
                {language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
              </p>
              <div className="pt-2 text-xs text-emerald-300 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                <span>
                  {pickLang('সুরক্ষা স্থিতি: উচ্চ নিরাপত্তা সম্পন্ন (PBKDF2 SHA-256)', 'Security Status: High Security (PBKDF2 SHA-256)')}
                </span>
              </div>
            </div>

            {/* Masked Credentials & Readiness */}
            <div className="bg-emerald-900/60 backdrop-blur-sm rounded-xl p-4 border border-emerald-700/60 space-y-3">
              <div className="text-xs font-bold text-emerald-200 uppercase tracking-wide">
                {pickLang('নিবন্ধিত রিকভারি চ্যানেল', 'Registered Recovery Channels')}
              </div>

              {/* Primary Mobile */}
              <div className="flex items-center justify-between text-xs border-b border-emerald-800/80 pb-2">
                <span className="text-emerald-300 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                  {pickLang('প্রাথমিক মোবাইল:', 'Primary Mobile:')}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-white bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                    {accountStatus?.primaryMobileMasked || '01324***733'}
                  </span>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-bold border border-emerald-500/40">
                    {pickLang('সক্রিয় ✓', 'Active ✓')}
                  </span>
                </div>
              </div>

              {/* Role Separation Note */}
              <div className="flex items-center justify-between text-xs border-b border-emerald-800/80 pb-2">
                <span className="text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-teal-400" />
                  {pickLang('অ্যাকাউন্ট ধরন:', 'Account Type:')}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-white bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                    {pickLang('প্রধান শিক্ষক (Headteacher)', 'Headteacher')}
                  </span>
                </div>
              </div>

              {/* Email */}
              <div className="flex items-center justify-between text-xs border-b border-emerald-800/80 pb-2">
                <span className="text-emerald-300 flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-blue-400" />
                  {pickLang('ইমেইল ঠিকানা:', 'Email Address:')}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-white bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                    {accountStatus?.maskedEmail || 'N/A'}
                  </span>
                  {accountStatus?.isEmailVerified ? (
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-bold border border-emerald-500/40">
                      {pickLang('যাচাইকৃত ✓', 'Verified ✓')}
                    </span>
                  ) : (
                    <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-bold border border-amber-500/40">
                      {pickLang('অপেক্ষমান', 'Pending')}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-emerald-300">{pickLang('রিকভারি স্থিতি:', 'Recovery Status:')}</span>
                <span className="font-bold text-amber-300">
                  {pickLang('প্রাথমিক SMS + ইমেইল সক্রিয়', 'Primary SMS + Email Active')}
                </span>
              </div>
            </div>

            {/* Gateway Disclosure Notice */}
            <div className="bg-emerald-900/60 backdrop-blur-sm rounded-xl p-4 border border-emerald-700/60 space-y-2">
              <div className="text-xs font-bold text-emerald-200 uppercase tracking-wide flex items-center gap-1.5">
                <Server className="w-4 h-4 text-amber-300" />
                {pickLang('গেটওয়ে ও সার্ভার কনফিগারেশন', 'Gateway & Server Configuration')}
              </div>

              <div className="text-xs space-y-1.5 text-emerald-200">
                <div className="flex items-center justify-between">
                  <span>{pickLang('এসএমএস গেটওয়ে:', 'SMS Gateway:')}</span>
                  <span
                    className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                      accountStatus?.smsGatewayConfigured
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {accountStatus?.smsGatewayConfigured
                      ? pickLang('সক্রিয় (SMSGat)', 'Live SMSGat Gateway')
                      : pickLang('অপেক্ষমান (SMS Gateway Settings-এ সেট করুন)', 'Pending (Set in SMS Gateway Settings)')}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span>{pickLang('ইমেইল সার্ভিস:', 'Email Service:')}</span>
                  <span
                    className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                      accountStatus?.emailGatewayConfigured
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {accountStatus?.emailGatewayConfigured
                      ? pickLang('সক্রিয়', 'Live SMTP')
                      : pickLang('অপেক্ষমান (কনফিগার করা নেই)', 'Pending (SMTP_HOST unset)')}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-emerald-300/80 leading-relaxed pt-1">
                {pickLang(
                  '* টেলিকম এসএমএস গেটওয়ে (SMS_API_KEY) কনফিগার না থাকলে সরাসরি হ্যান্ডসেটে এসএমএস ডেলিভারি সম্ভব নয়। সুরক্ষা মানদণ্ড অনুযায়ী স্ক্রিনে ওটিপি প্রদর্শন সম্পূর্ণ নিষিদ্ধ রাখা হয়েছে।',
                  '* Without SMS_API_KEY configured, SMS delivery to handsets is unavailable. Per security standards, OTP codes are never exposed on-screen.'
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Single-Box Vertical Menu */}
      <VerticalMenuBox
        title={
          isAdminRole
            ? pickLang('অ্যাডমিন অ্যাকাউন্ট নিরাপত্তা মেনু', 'Admin Account Security Menu')
            : pickLang('অ্যাকাউন্ট নিরাপত্তা ও রিকভারি মেনু', 'Account Security & Recovery Menu')
        }
        activeId={activeTab}
        items={
          isAdminRole
            ? [
                {
                  id: 'overview',
                  label: pickLang('নিরাপত্তা ওভারভিউ', 'Security Overview'),
                  icon: ShieldCheck,
                  onClick: () => setActiveTab('overview'),
                },
                {
                  id: 'password',
                  label: pickLang('পাসওয়ার্ড পরিবর্তন', 'Change Password'),
                  icon: KeyRound,
                  onClick: () => setActiveTab('password'),
                },
                {
                  id: 'mobile',
                  label: pickLang('অ্যাডমিন OTP যাচাই ও সেটআপ', 'Admin OTP Verification & Setup'),
                  icon: Smartphone,
                  onClick: () => setActiveTab('mobile'),
                },
                {
                  id: 'audit_logs',
                  label: pickLang('নিরাপত্তা লগ', 'Security Logs'),
                  meta: formatNumLoc(auditLogs.length),
                  icon: FileText,
                  onClick: () => {
                    setActiveTab('audit_logs');
                    fetchLogs();
                  },
                },
              ]
            : [
                {
                  id: 'overview',
                  label: pickLang('নিরাপত্তা ওভারভিউ', 'Security Overview'),
                  icon: ShieldCheck,
                  onClick: () => setActiveTab('overview'),
                },
                {
                  id: 'password',
                  label: pickLang('পাসওয়ার্ড পরিবর্তন', 'Change Password'),
                  icon: KeyRound,
                  onClick: () => setActiveTab('password'),
                },
                {
                  id: 'mobile',
                  label: pickLang('মোবাইল ও মালিকানা যাচাই', 'Mobile & Ownership'),
                  icon: Smartphone,
                  onClick: () => setActiveTab('mobile'),
                },
                {
                  id: 'email',
                  label: pickLang('ইমেইল যোগ ও যাচাই', 'Email Verification'),
                  icon: Mail,
                  onClick: () => setActiveTab('email'),
                },
                {
                  id: 'audit_logs',
                  label: pickLang('নিরাপত্তা লগ', 'Security Logs'),
                  meta: formatNumLoc(auditLogs.length),
                  icon: FileText,
                  onClick: () => {
                    setActiveTab('audit_logs');
                    fetchLogs();
                  },
                },
              ]
        }
      />

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Lock className="w-5 h-5 text-emerald-700" />
              {isAdminRole
                ? pickLang('অ্যাডমিন / সুপার অ্যাডমিন অ্যাকাউন্ট নীতিমালা', 'Admin / Super Admin Account Policy')
                : pickLang('প্রধান শিক্ষকের অ্যাকাউন্ট অ্যাক্সেস নীতিমালা', 'Headteacher Account Access Policy')}
            </h3>
            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
                <div>
                  <b className="text-emerald-950 block">
                    {pickLang('নিবন্ধিত মোবাইল নম্বর রিকভারি:', 'Registered Mobile Number Recovery:')}
                  </b>
                  {isAdminRole
                    ? pickLang(
                        `অ্যাডমিনের নিবন্ধিত মোবাইল নম্বর (${localizeDigits(adminStatus?.mobile || '01792997726', 'bn')}) ব্যবহার করে ওটিপি যাচাই ও পাসওয়ার্ড সেটআপ/রিসেট করা যায়।`,
                        `Admin OTP verification and password setup/reset uses mobile (${adminStatus?.mobile || '01792997726'}), strictly separate from Headteacher.`
                      )
                    : pickLang(
                        `প্রধান শিক্ষকের নিবন্ধিত প্রাথমিক নম্বর (${localizeDigits('01324221733', 'bn')}) অথবা যাচাইকৃত ইমেইলের মাধ্যমে ৬ ডিজিটের এসএমএস ওটিপি দ্বারা যেকোনো সময় পাসওয়ার্ড পুনরুদ্ধার করা যায়।`,
                        'Password recovery is available anytime via 6-digit SMS OTP sent to the registered primary number (01324221733) or verified email.'
                      )}
                </div>
              </div>

              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200 flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-blue-700 flex-shrink-0 mt-0.5" />
                <div>
                  <b className="text-blue-950 block">
                    {pickLang('ইমেইল ভিত্তিক যাচাইকরণ:', 'Email-Based Verification:')}
                  </b>
                  {pickLang(
                    'যাচাইকৃত ইমেইল ঠিকানায় রিকভারি কোড পাঠিয়ে পাসওয়ার্ড রিসেট করা যায়। ইমেইল পরিবর্তনের ক্ষেত্রে বর্তমান পাসওয়ার্ড দিয়ে পুনরায় প্রমাণীকরণ আবশ্যক।',
                    'Passwords can also be reset by sending a recovery code to the verified email address. Re-authentication with the current password is required to change the email.'
                  )}
                </div>
              </div>

              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                <div>
                  <b className="text-amber-950 block">
                    {pickLang('সেশন নিরাপত্তা ও রেট লিমিট:', 'Session Security & Rate Limiting:')}
                  </b>
                  {pickLang(
                    'পাসওয়ার্ড রিসেটের সাথে সাথে সকল ডিভাইস হতে পূর্বের সকল সেশন তাৎক্ষণিক বাতিল হয়ে যায়। প্রতি ১৫ মিনিটে সর্বোচ্চ ৫ বার লগইন/ওটিপি অনুরোধ করা সম্ভব।',
                    'Upon password reset, all previous sessions across devices are invalidated immediately. Rate limiting permits up to 5 login/OTP requests per 15 minutes.'
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-emerald-700" />
              {pickLang('দ্রুত সিকিউরিটি অ্যাকশন', 'Quick Security Actions')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => setActiveTab('password')}
                className="p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-left transition group"
              >
                <KeyRound className="w-6 h-6 text-emerald-700 mb-2 group-hover:scale-110 transition-transform" />
                <div className="font-bold text-xs text-slate-900">
                  {pickLang('পাসওয়ার্ড পরিবর্তন', 'Change Password')}
                </div>
                <div className="text-[11px] text-slate-500">
                  {pickLang('বর্তমান পাসওয়ার্ড হালনাগাদ করুন', 'Update current password')}
                </div>
              </button>

              <button
                onClick={() => setActiveTab('mobile')}
                className="p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-left transition group"
              >
                <Smartphone className="w-6 h-6 text-emerald-700 mb-2 group-hover:scale-110 transition-transform" />
                <div className="font-bold text-xs text-slate-900">
                  {pickLang('মোবাইল পরিবর্তন', 'Change Mobile')}
                </div>
                <div className="text-[11px] text-slate-500">
                  {pickLang('ওটিপি যাচাই সাপেক্ষে নতুন নম্বর', 'Verify & update mobile number')}
                </div>
              </button>

              <button
                onClick={() => setActiveTab('email')}
                className="p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-left transition group"
              >
                <Mail className="w-6 h-6 text-emerald-700 mb-2 group-hover:scale-110 transition-transform" />
                <div className="font-bold text-xs text-slate-900">
                  {pickLang('ইমেইল যাচাই ও যুক্ত', 'Verify & Link Email')}
                </div>
                <div className="text-[11px] text-slate-500">
                  {pickLang('রিকভারি ইমেইল সক্রিয় করুন', 'Activate recovery email')}
                </div>
              </button>

              <button
                onClick={() => {
                  setActiveTab('audit_logs');
                  fetchLogs();
                }}
                className="p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-left transition group"
              >
                <FileText className="w-6 h-6 text-emerald-700 mb-2 group-hover:scale-110 transition-transform" />
                <div className="font-bold text-xs text-slate-900">
                  {pickLang('অডিট লগ পরিদর্শন', 'Inspect Audit Logs')}
                </div>
                <div className="text-[11px] text-slate-500">
                  {pickLang('লগইন ও নিরাপত্তা কার্যকলাপ', 'Login & security activities')}
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Change Password */}
      {activeTab === 'password' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 max-w-xl mx-auto space-y-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {isAdminRole
                ? pickLang('অ্যাডমিন / সুপার অ্যাডমিন পাসওয়ার্ড পরিবর্তন', 'Change Admin / Super Admin Password')
                : pickLang('প্রধান শিক্ষকের পাসওয়ার্ড পরিবর্তন', 'Change Headteacher Password')}
            </h3>
            <p className="text-xs text-slate-500">
              {pickLang(
                'বর্তমান পাসওয়ার্ড যাচাই করে নতুন শক্তিশালী পাসওয়ার্ড সেট করুন। পাসওয়ার্ড পরিবর্তন হলে নিরাপদ হ্যাশ হিসেবে সংরক্ষিত থাকবে।',
                'Verify your current password and set a strong new password. All passwords are stored securely using cryptographic hashing.'
              )}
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
              <label className="block text-slate-700 font-bold mb-1">
                {pickLang('বর্তমান পাসওয়ার্ড *', 'Current Password *')}
              </label>
              <div className="relative">
                <input
                  type={showCurrentPass ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={pickLang('বর্তমান পাসওয়ার্ড লিখুন...', 'Enter current password...')}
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
              <label className="block text-slate-700 font-bold mb-1">
                {pickLang('নতুন পাসওয়ার্ড (ন্যূনতম ৬ অক্ষর) *', 'New Password (minimum 6 characters) *')}
              </label>
              <div className="relative">
                <input
                  type={showNewPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={pickLang('নতুন পাসওয়ার্ড লিখুন...', 'Enter new password...')}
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
              <label className="block text-slate-700 font-bold mb-1">
                {pickLang('নতুন পাসওয়ার্ড নিশ্চিতকরণ *', 'Confirm New Password *')}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={pickLang('নতুন পাসওয়ার্ড পুনরায় লিখুন...', 'Re-enter new password...')}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={passSubmitting}
              className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              {passSubmitting
                ? pickLang('সংরক্ষণ হচ্ছে...', 'Saving...')
                : pickLang('পাসওয়ার্ড পরিবর্তন সম্পন্ন করুন', 'Save New Password')}
            </button>
          </form>
        </div>
      )}

      {/* Tab 3: Change Mobile Number & Ownership Verification (or Admin OTP Verification) */}
      {activeTab === 'mobile' && (
        isAdminRole ? (
          <div className="max-w-xl mx-auto bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-indigo-50 text-indigo-800 text-[11px] font-bold rounded-full border border-indigo-200 mb-2">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-700" />
                {pickLang('অ্যাডমিন ওটিপি যাচাই ও সেটআপ', 'Admin OTP Verification & Setup')}
              </span>
              <h3 className="text-lg font-bold text-slate-900">
                {pickLang('অ্যাডমিন নম্বর যাচাইকরণ', 'Admin Number Verification')} ({adminStatus?.mobile || '01792997726'})
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {pickLang(
                  'অ্যাডমিন অ্যাকাউন্ট (01792997726) এর জন্য সরাসরি এসএমএস ওটিপি অনুরোধ ও নতুন পাসওয়ার্ড সেটআপ করুন।',
                  'Request SMS OTP for Admin account (01792997726) to verify ownership or set up password.'
                )}
              </p>
            </div>

            {adminOtpErr && (
              <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                <span>{adminOtpErr}</span>
              </div>
            )}
            {adminOtpMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg text-xs flex items-center gap-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-700" />
                <span>{adminOtpMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={adminOtpSubmitting}
              onClick={handleAdminRequestOtp}
              className="w-full py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-lg text-xs transition flex items-center justify-center gap-2"
            >
              <Smartphone className="w-4 h-4" />
              {adminOtpSubmitting
                ? pickLang('ওটিপি পাঠানো হচ্ছে...', 'Sending OTP...')
                : pickLang('অ্যাডমিন মোবাইল (01792997726) এ OTP পাঠান', 'Send OTP to Admin Mobile (01792997726)')}
            </button>

            {adminOtpSent && (
              <form onSubmit={handleAdminVerifyOtpSetup} className="space-y-3 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    {pickLang('৬ ডিজিটের ওটিপি কোড *', '6-Digit OTP Code *')}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={adminOtp}
                    onChange={(e) => setAdminOtp(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-center text-base tracking-widest"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    {pickLang('নতুন অ্যাডমিন পাসওয়ার্ড (ঐচ্ছিক, ন্যূনতম ৬ অক্ষর)', 'New Admin Password (optional, min 6 chars)')}
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    value={adminOtpPassword}
                    onChange={(e) => setAdminOtpPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={adminOtpSubmitting}
                  className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg text-xs"
                >
                  {pickLang('ওটিপি যাচাই ও সংরক্ষণ করুন', 'Verify & Save Admin Settings')}
                </button>
              </form>
            )}
          </div>
        ) : (
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-800 text-[11px] font-bold rounded-full border border-emerald-200 mb-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                {pickLang('অ্যাকাউন্ট রিকভারি চ্যানেল', 'Account Recovery Channels')}
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {pickLang('প্রধান শিক্ষকের প্রাথমিক মোবাইল ও মালিকানা যাচাই', 'Headteacher Primary Mobile & Ownership Verification')}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed mt-1">
                {pickLang(
                  'প্রধান শিক্ষকের নিবন্ধিত প্রাথমিক মোবাইল নম্বর (01324221733) এসএমএস ওটিপি দ্বারা যাচাই ও রিকভারি চ্যানেল হিসেবে সংরক্ষিত।',
                  'Headteacher registered primary mobile number (01324221733) is kept verified via SMS OTP as the primary recovery channel.'
                )}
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

            {verifyTarget && (
              <div className="p-4 bg-emerald-50/70 border border-emerald-300 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-emerald-700" />
                    {pickLang('প্রাথমিক মোবাইল (০১৩২৪-২২১৭৩৩) মালিকানা যাচাই', 'Primary Mobile (01324-221733) Verification')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setVerifyTarget(null);
                      setVerifyOtp('');
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 font-semibold"
                  >
                    {pickLang('বাতিল', 'Cancel')}
                  </button>
                </div>

                <form onSubmit={handleConfirmOwnershipOtp} className="space-y-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1 text-xs">
                      {pickLang('নম্বরে প্রেরিত ৬ ডিজিটের ওটিপি যাচাই কোড লিখুন:', 'Enter the 6-digit OTP verification code sent to the number:')}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={verifyOtp}
                      onChange={(e) => setVerifyOtp(e.target.value)}
                      placeholder={pickLang('যেমন: ১২৩৪৫৬', 'e.g. 123456')}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none font-mono text-center text-lg tracking-widest bg-white"
                    />
                  </div>

                  <div className="p-2.5 bg-amber-50/80 border border-amber-200 rounded-lg text-[11px] text-amber-900 leading-relaxed">
                    {pickLang(
                      '* গোপনীয়তা সুরক্ষার স্বার্থে ওটিপি কোড সরাসরি সিস্টেমে প্রদর্শিত হয় না। সার্ভারে লাইভ এসএমএস গেটওয়ে কনফিগারেশন থাকা সাপেক্ষে সরাসরি এসএমএস যাবে।',
                      '* For security reasons, OTP codes are never shown on-screen. Live SMS delivery requires server SMS gateway configuration.'
                    )}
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
                      {pickLang('বন্ধ করুন', 'Close')}
                    </button>
                    <button
                      type="submit"
                      disabled={verifySubmitting}
                      className="w-2/3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      {verifySubmitting
                        ? pickLang('যাচাই হচ্ছে...', 'Verifying...')
                        : pickLang('ওটিপি নিশ্চিত ও সক্রিয় করুন', 'Verify & Activate OTP')}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Channels Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/30 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                      {pickLang('প্রাথমিক নম্বর', 'Primary Number')}
                    </span>
                    <div className="font-mono font-black text-base text-slate-900 mt-1">
                      01324221733
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {pickLang('মাস্কড রূপ:', 'Masked:')} {accountStatus?.primaryMobileMasked || '01324***733'}
                    </div>
                  </div>
                  {accountStatus?.primaryMobileVerified ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                      <CheckCircle className="w-3 h-3 text-emerald-600" />
                      {pickLang('যাচাইকৃত ও সক্রিয়', 'Verified & Active')}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-600" />
                      {pickLang('অপেক্ষমান', 'Pending')}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-600">
                  {pickLang(
                    'প্রধান শিক্ষকের প্রধান এসএমএস ওটিপি পাসওয়ার্ড রিকভারি চ্যানেল। লগইন ও রিসেটে ব্যবহৃত হয়।',
                    'Headteacher primary SMS OTP recovery channel used for login and password reset.'
                  )}
                </p>

                <button
                  type="button"
                  disabled={verifySubmitting}
                  onClick={handleRequestOwnershipOtp}
                  className="w-full py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  {pickLang('এসএমএস ওটিপি দ্বারা মালিকানা যাচাই', 'Verify Ownership via SMS OTP')}
                </button>
              </div>

              <div className="p-4 rounded-xl border border-teal-200 bg-teal-50/30 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 bg-teal-100 px-2 py-0.5 rounded">
                      {pickLang('ভূমিকা পৃথকীকরণ', 'Role Separation')}
                    </span>
                    <div className="font-bold text-sm text-slate-900 mt-1.5">
                      {pickLang('স্বতন্ত্র অ্যাডমিন অ্যাকাউন্ট (01792997726)', 'Separate Admin Account (01792997726)')}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {pickLang('সুপার অ্যাডমিন / সিস্টেম অ্যাডমিন', 'Admin / Super Admin Role')}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-300 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-teal-600" />
                    {pickLang('পৃথককৃত', 'Separated')}
                  </span>
                </div>

                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {pickLang(
                    'নিরাপত্তা নীতিমালা অনুযায়ী ০১৭৯২৯৯৭৭২৬ নম্বরটি অ্যাডমিন (Admin / Super Admin) হিসেবে পৃথক করা হয়েছে এবং নিজস্ব ওটিপি/পাসওয়ার্ড দ্বারা পরিচালিত হয়। প্রধান শিক্ষক অ্যাকাউন্ট ০১৩২৪২২১৭৩৩ নম্বরে স্বতন্ত্রভাবে সংরক্ষিত।',
                    'Per role-separation policy, 01792997726 is strictly designated as the Admin / Super Admin account with independent authentication, separate from Headteacher (01324221733).'
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Change Mobile Number Form Card */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {pickLang('প্রধান শিক্ষকের প্রাথমিক মোবাইল নম্বর পরিবর্তন', 'Change Headteacher Primary Mobile Number')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {pickLang('বর্তমান প্রাথমিক নম্বর:', 'Current Primary Number:')}{' '}
                <strong className="font-mono text-emerald-800">{accountStatus?.primaryMobileMasked || '01324***733'}</strong>।{' '}
                {pickLang(
                  'নতুন নম্বর সফলভাবে ওটিপি যাচাই না হওয়া পর্যন্ত পূর্বের নম্বর বহাল থাকবে।',
                  'The existing number remains active until the new number is verified via OTP.'
                )}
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
                    {pickLang('প্রধান শিক্ষকের বর্তমান পাসওয়ার্ড (প্রমাণীকরণ আবশ্যক) *', 'Current Headteacher Password (Authentication Required) *')}
                  </label>
                  <input
                    type="password"
                    required
                    value={mobilePassword}
                    onChange={(e) => setMobilePassword(e.target.value)}
                    placeholder={pickLang('বর্তমান পাসওয়ার্ড লিখুন...', 'Enter current password...')}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none text-xs"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    {pickLang('নতুন ১১ ডিজিটের মোবাইল নম্বর *', 'New 11-Digit Mobile Number *')}
                  </label>
                  <BangladeshPhoneInput
                    required
                    value={newMobile}
                    onChange={(val) => setNewMobile(val)}
                    placeholder="1324221733"
                  />
                </div>

                <button
                  type="submit"
                  disabled={mobileSubmitting}
                  className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-2"
                >
                  <Smartphone className="w-4 h-4" />
                  {mobileSubmitting
                    ? pickLang('অনুরোধ প্রক্রিয়াধীন...', 'Processing request...')
                    : pickLang('যাচাইকরণ কোড (OTP) পাঠান', 'Send Verification OTP')}
                </button>
              </form>
            ) : (
              <form onSubmit={handleMobileVerifyOtp} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    {pickLang('নতুন নম্বরে প্রেরিত ৬ ডিজিটের ওটিপি কোড লিখুন *', 'Enter the 6-digit OTP code sent to the new number *')}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={mobileOtp}
                    onChange={(e) => setMobileOtp(e.target.value)}
                    placeholder={pickLang('যেমন: ১২৩৪৫৬', 'e.g. 123456')}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none font-mono text-center text-lg tracking-widest"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileStep('request')}
                    className="w-1/3 py-2.5 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-100 transition"
                  >
                    {pickLang('পুনরায় চেষ্টা', 'Try Again')}
                  </button>
                  <button
                    type="submit"
                    disabled={mobileSubmitting}
                    className="w-2/3 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    {mobileSubmitting
                      ? pickLang('যাচাই হচ্ছে...', 'Verifying...')
                      : pickLang('ওটিপি নিশ্চিত ও নম্বর আপডেট', 'Verify OTP & Update Number')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
        )
      )}

      {/* Tab 4: Add / Verify / Change Email */}
      {activeTab === 'email' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 max-w-xl mx-auto space-y-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {pickLang('ইমেইল ঠিকানা যোগ, পরিবর্তন ও যাচাইকরণ', 'Add, Change & Verify Email Address')}
            </h3>
            <p className="text-xs text-slate-500">
              {pickLang('বর্তমান ইমেইল:', 'Current Email:')}{' '}
              <strong className="font-mono text-emerald-800">{accountStatus?.maskedEmail || 'cou***24@gmail.com'}</strong>{' '}
              ({accountStatus?.isEmailVerified ? pickLang('যাচাইকৃত ✓', 'Verified ✓') : pickLang('অপেক্ষমান', 'Pending')})।{' '}
              {pickLang(
                'যাচাইকৃত ইমেইল পরবর্তীতে পাসওয়ার্ড রিকভারিতে ব্যবহার করা যাবে।',
                'A verified email can later be used for password recovery.'
              )}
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
                  {pickLang('প্রধান শিক্ষকের বর্তমান পাসওয়ার্ড *', 'Current Headteacher Password *')}
                </label>
                <input
                  type="password"
                  required
                  value={emailPassword}
                  onChange={(e) => setEmailPassword(e.target.value)}
                  placeholder={pickLang('বর্তমান পাসওয়ার্ড লিখুন...', 'Enter current password...')}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {pickLang('নতুন / হালনাগাদ ইমেইল ঠিকানা *', 'New / Updated Email Address *')}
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
                {emailSubmitting
                  ? pickLang('কোড পাঠানো হচ্ছে...', 'Sending code...')
                  : pickLang('ইমেইল যাচাইকরণ কোড পাঠান', 'Send Email Verification Code')}
              </button>
            </form>
          ) : (
            <form onSubmit={handleEmailConfirm} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {pickLang('ইমেইলে প্রেরিত ৬ ডিজিটের কোড প্রদান করুন *', 'Enter the 6-digit code sent to your email *')}
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={emailVerificationCode}
                  onChange={(e) => setEmailVerificationCode(e.target.value)}
                  placeholder={pickLang('যেমন: ১২৩৪৫৬', 'e.g. 123456')}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none font-mono text-center text-lg tracking-widest"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEmailStep('request')}
                  className="w-1/3 py-2.5 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-100 transition"
                >
                  {pickLang('পুনরায় চেষ্টা', 'Try Again')}
                </button>
                <button
                  type="submit"
                  disabled={emailSubmitting}
                  className="w-2/3 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-2"
                >
                  <CheckCircle className="w-4 h-4" />
                  {emailSubmitting
                    ? pickLang('যাচাই হচ্ছে...', 'Verifying...')
                    : pickLang('ইমেইল নিশ্চিত ও সক্রিয় করুন', 'Confirm & Activate Email')}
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
              <h3 className="font-bold text-slate-900 text-sm">
                {pickLang('সাম্প্রতিক নিরাপত্তা ও প্রমাণীকরণ লগ', 'Recent Security & Authentication Logs')}
              </h3>
              <p className="text-xs text-slate-500">
                {pickLang('লগইন, পাসওয়ার্ড পরিবর্তন, ওটিপি ও প্রশাসনিক কার্যকলাপ', 'Login, password changes, OTP, and administrative activities')}
              </p>
            </div>
            <button
              onClick={fetchLogs}
              className="text-xs text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLogs ? 'animate-spin' : ''}`} />
              {pickLang('রিফ্রেশ', 'Refresh')}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 text-[11px] text-slate-600 uppercase font-semibold">
                <tr>
                  <th className="p-2.5">{pickLang('সময় ও তারিখ', 'Date & Time')}</th>
                  <th className="p-2.5">{pickLang('কার্যকলাপ', 'Action')}</th>
                  <th className="p-2.5">{pickLang('ব্যবহারকারী', 'User')}</th>
                  <th className="p-2.5">{pickLang('আইপি ঠিকানা', 'IP Address')}</th>
                  <th className="p-2.5">{pickLang('অবস্থা', 'Status')}</th>
                  <th className="p-2.5">{pickLang('বিবরণ', 'Details')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-4 text-center text-slate-400">
                      {pickLang('কোনো নিরাপত্তা লগ নেই।', 'No security logs available.')}
                    </td>
                  </tr>
                ) : (
                  auditLogs.slice(0, 20).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="p-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {formatDateLoc(log.timestamp)}
                      </td>
                      <td className="p-2.5 font-bold text-slate-900">
                        {localizeServerMessage(log.action, language)}
                      </td>
                      <td className="p-2.5 font-medium">{log.userName || log.mobile || pickLang('প্রশাসক', 'Admin')}</td>
                      <td className="p-2.5 font-mono text-slate-500">{log.ip}</td>
                      <td className="p-2.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            log.status === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {log.status === 'success' ? pickLang('সফল', 'Success') : pickLang('ব্যর্থ', 'Failed')}
                        </span>
                      </td>
                      <td className="p-2.5 text-slate-600 max-w-xs truncate" title={log.details}>
                        {localizeServerMessage(log.details, language)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
