import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { UserRole } from '../../types';
import { localizeServerMessage } from '../../data/translations';
import { OfficialLogo } from '../OfficialLogo';
import { authService } from '../../utils/apiClient';
import { normalizeMobile } from '../../utils/accountStatusUtils';
import { CreateAccountModal } from './CreateAccountModal';
import {
  Phone,
  KeyRound,
  AlertCircle,
  Mail,
  ArrowLeft,
  CheckCircle2,
  Smartphone,
  ShieldCheck,
  UserPlus,
  RefreshCw,
  Eye,
  EyeOff,
  Globe,
  MapPin,
  Lock,
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const {
    language,
    setLanguage,
    schoolInfo,
    loginUser,
    authSessionNotice,
    clearAuthSessionNotice,
    t,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const [authMode, setAuthMode] = useState<'login' | 'forgot_password' | 'admin_setup'>('login');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Password Login Form State
  const [authMobile, setAuthMobile] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccessMessage, setAuthSuccessMessage] = useState<string | null>(null);

  // Admin Independent OTP Password Setup State (01792997726)
  const [adminMobile, setAdminMobile] = useState('01792997726');
  const [adminOtp, setAdminOtp] = useState('');
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [showAdminNewPassword, setShowAdminNewPassword] = useState(false);
  const [adminOtpSent, setAdminOtpSent] = useState(false);
  const [adminSimulatedOtp, setAdminSimulatedOtp] = useState<string | null>(null);
  const [adminInfoMsg, setAdminInfoMsg] = useState<string | null>(null);


  // Forgot Password State (All Accounts)
  const [forgotMethod, setForgotMethod] = useState<'mobile' | 'email'>('mobile');
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'verify'>('request');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [forgotSimulatedOtp, setForgotSimulatedOtp] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);

  const switchMode = (mode: 'login' | 'forgot_password' | 'admin_setup') => {
    setAuthError(null);
    setAuthSuccessMessage(null);
    setForgotError(null);
    setForgotMessage(null);
    setAuthMode(mode);
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccessMessage(null);
    clearAuthSessionNotice();
    setAuthLoading(true);

    const cleanInputMobile = normalizeMobile(authMobile) || authMobile.trim().replace(/[\s-]/g, '');

    try {
      const data = await authService.loginWithPassword(cleanInputMobile, authPassword, language);

      if (data.user) {
        setAuthSuccessMessage(
          localizeServerMessage(
            data.message || pickLang('সফলভাবে লগইন সম্পন্ন হয়েছে!', 'Logged in successfully!'),
            language
          )
        );
        loginUser(
          {
            userId: data.user.userId,
            role: data.user.role as UserRole,
            name: data.user.name,
            mobile: data.user.mobile,
            email: data.user.email,
            token: data.token,
            permissions: data.user.permissions,
            childrenIds: data.user.childrenIds || [],
            accountType: data.user.accountType || data.user.role,
            linkingStatus: data.user.linkingStatus || 'none',
            isHeadteacher: data.user.role === 'headteacher',
          },
          data.token
        );
      }
    } catch (err: any) {
      setAuthError(
        localizeServerMessage(err?.message || '', language) ||
          pickLang('মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।', 'Invalid mobile number or password.')
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRequestAdminOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAdminInfoMsg(null);
    setAdminSimulatedOtp(null);
    setAuthLoading(true);
    try {
      const data = await authService.requestAdminOtp(adminMobile.trim(), language);
      setAdminOtpSent(true);
      setAdminInfoMsg(
        localizeServerMessage(
          data.message || pickLang('অ্যাডমিন যাচাইকরণ কোড পাঠানো হয়েছে।', 'Admin verification OTP sent.'),
          language
        )
      );
      if (data.simulatedOtp) {
        setAdminSimulatedOtp(data.simulatedOtp);
      }
    } catch (err: any) {
      setAuthError(
        localizeServerMessage(err?.message || '', language) ||
          pickLang('অ্যাডমিন ওটিপি পাঠাতে ব্যর্থ হয়েছে।', 'Failed to send Admin OTP.')
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyAdminOtpSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (adminNewPassword.length < 6) {
      setAuthError(
        pickLang('পাসওয়ার্ড ন্যূনতম ৬ অক্ষরের হতে হবে।', 'Password must be at least 6 characters long.')
      );
      return;
    }
    if (adminNewPassword !== adminConfirmPassword) {
      setAuthError(
        pickLang('পাসওয়ার্ড এবং নিশ্চিতকরণ পাসওয়ার্ড মেলেনি।', 'Password and confirmation password do not match.')
      );
      return;
    }

    setAuthLoading(true);
    try {
      const data = await authService.verifyAdminOtpSetup(
        {
          mobile: adminMobile.trim(),
          otp: adminOtp.trim(),
          newPassword: adminNewPassword,
        },
        language
      );

      if (data.user) {
        clearAuthSessionNotice();
        loginUser(
          {
            userId: data.user.userId,
            role: data.user.role as UserRole,
            name: data.user.name,
            mobile: data.user.mobile,
            email: data.user.email,
            token: data.token,
            permissions: data.user.permissions,
            childrenIds: data.user.childrenIds || [],
            accountType: data.user.accountType || 'admin',
            linkingStatus: data.user.linkingStatus || 'none',
            isHeadteacher: false,
          },
          data.token
        );
      }
    } catch (err: any) {
      setAuthError(
        localizeServerMessage(err?.message || '', language) ||
          pickLang('অ্যাডমিন পাসওয়ার্ড সেটআপ ব্যর্থ হয়েছে।', 'Admin password setup failed.')
      );
    } finally {
      setAuthLoading(false);
    }
  };


  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotMessage(null);
    setForgotSimulatedOtp(null);
    setForgotLoading(true);

    const rawId = forgotIdentifier.trim();
    const resolvedId = rawId.includes('@') ? rawId : normalizeMobile(rawId) || rawId;

    try {
      const data = await authService.forgotPasswordRequest(
        resolvedId,
        forgotMethod,
        language
      );
      setForgotStep('verify');
      setForgotMessage(localizeServerMessage(data.message || '', language));
      if (data.simulatedOtp) {
        setForgotSimulatedOtp(data.simulatedOtp);
      }
    } catch (err: any) {
      setForgotError(
        localizeServerMessage(err?.message || '', language) ||
          pickLang('রিকভারি কোড পাঠাতে ত্রুটি হয়েছে।', 'Failed to send recovery code.')
      );
    } finally {
      setForgotLoading(false);
    }
  };

  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotMessage(null);

    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError(
        pickLang(
          'নতুন পাসওয়ার্ড ও নিশ্চিতকরণ পাসওয়ার্ড মেলেনি।',
          'New password and confirmation password do not match.'
        )
      );
      return;
    }

    if (forgotNewPassword.length < 4) {
      setForgotError(
        pickLang(
          'নতুন পাসওয়ার্ড ন্যূনতম ৪ অক্ষরের হতে হবে।',
          'New password must be at least 4 characters long.'
        )
      );
      return;
    }

    const rawId = forgotIdentifier.trim();
    const resolvedId = rawId.includes('@') ? rawId : normalizeMobile(rawId) || rawId;

    setForgotLoading(true);
    try {
      const data = await authService.forgotPasswordVerifyReset(
        resolvedId,
        forgotOtp.trim(),
        forgotNewPassword,
        language
      );

      setAuthSuccessMessage(
        localizeServerMessage(
          data.message || pickLang('পাসওয়ার্ড সফলভাবে রিসেট হয়েছে!', 'Password reset successfully!'),
          language
        )
      );
      setAuthMobile(rawId.includes('@') ? '' : resolvedId);
      setAuthPassword(forgotNewPassword);
      setAuthMode('login');
      setForgotStep('request');
      setForgotOtp('');
      setForgotSimulatedOtp(null);
      setForgotNewPassword('');
      setForgotConfirmPassword('');
    } catch (err: any) {
      setForgotError(
        localizeServerMessage(err?.message || '', language) ||
          pickLang('পাসওয়ার্ড রিসেট ব্যর্থ হয়েছে।', 'Password reset failed.')
      );
    } finally {
      setForgotLoading(false);
    }
  };

  const sessionExpiredText =
    authSessionNotice === 'SESSION_EXPIRED'
      ? pickLang(
          'আপনার সেশনের মেয়াদ শেষ হয়েছে। নিরাপত্তার স্বার্থে অনুগ্রহ করে আবার লগইন করুন।',
          'Your session has expired. Please log in again to continue.'
        )
      : authSessionNotice;

  const primaryTitle =
    language === 'bn'
      ? schoolInfo.nameBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ'
      : schoolInfo.nameEnglish || 'Council Collegiate School and College';

  const secondaryTitle =
    language === 'bn'
      ? schoolInfo.nameEnglish || 'Council Collegiate School and College'
      : schoolInfo.nameBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ';

  const campusAddress =
    language === 'bn'
      ? schoolInfo.addressBangla || 'কাউন্সিল বাজার, রাণীশংকৈল, ঠাকুরগাঁও'
      : schoolInfo.addressEnglish || 'Council Bazar, Ranishankail, Thakurgaon';

  return (
    <div
      data-testid="ccs-login-page"
      className="min-h-screen w-full max-w-full overflow-x-hidden pt-[env(safe-area-inset-top)] bg-[#f0f4f2] text-slate-900 flex flex-col justify-between selection:bg-emerald-200 selection:text-emerald-950"
    >
      {/* Top Bar: Subtle Language Switcher Only */}
      <div className="w-full max-w-[980px] mx-auto px-4 sm:px-6 pt-4 sm:pt-6 flex items-center justify-end">
        <button
          type="button"
          data-testid="login-language-toggle"
          onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
          className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 text-xs font-bold text-emerald-900 shadow-xs transition-colors cursor-pointer"
        >
          <Globe className="w-4 h-4 text-emerald-700" />
          <span>{language === 'bn' ? 'English' : 'বাংলা'}</span>
        </button>
      </div>

      {/* Main Two-Column Facebook-Style Centered Canvas */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-6 sm:py-10">
        <div className="max-w-[980px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: CCS College Institutional Brand & Welcome Message */}
          <section className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left space-y-4">
            <div className="flex flex-col sm:flex-row lg:flex-col items-center lg:items-start gap-4">
              <div className="p-2 bg-white rounded-full border-2 border-emerald-200 shadow-sm inline-flex items-center justify-center">
                <OfficialLogo size={76} />
              </div>
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-900 text-amber-300 text-[11px] font-bold tracking-wide uppercase">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {pickLang(
                      `স্থাপিত ${formatNumLoc(schoolInfo.established || 2024)}`,
                      `Estd. ${schoolInfo.established || 2024}`
                    )}
                  </span>
                </div>
                <h1
                  data-testid="login-school-title"
                  className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold text-emerald-950 leading-tight tracking-tight"
                >
                  {primaryTitle}
                </h1>
                <p className="text-sm sm:text-base font-semibold text-emerald-800/90">
                  {secondaryTitle}
                </p>
              </div>
            </div>

            <p className="text-base sm:text-lg text-slate-700 leading-relaxed max-w-[460px]">
              {pickLang(
                'শিক্ষার্থী, শিক্ষক, অভিভাবক এবং প্রতিষ্ঠান পরিচালনার নিরাপদ ডিজিটাল পোর্টাল। আপনার নিবন্ধিত অ্যাকাউন্ট দিয়ে প্রবেশ করুন।',
                'Official digital portal for academic records, attendance, results, and campus management. Sign in with your verified school account.'
              )}
            </p>

            <div className="flex items-center justify-center lg:justify-start gap-2 text-xs sm:text-sm text-slate-600 font-medium pt-1">
              <MapPin className="w-4 h-4 text-emerald-700 flex-shrink-0" />
              <span>{campusAddress}</span>
            </div>
          </section>

          {/* Right Column: Clean White Facebook-Style Login Card */}
          <section className="lg:col-span-6 w-full max-w-[420px] mx-auto lg:ml-auto">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-lg p-5 sm:p-7 space-y-4">
              {/* Header for Sub-Modes */}
              {authMode !== 'login' && (
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:text-emerald-950 cursor-pointer py-1"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{t('backToLogin')}</span>
                  </button>
                  <span className="text-xs font-bold text-slate-500">
                    {authMode === 'forgot_password'
                      ? pickLang('পাসওয়ার্ড পুনরুদ্ধার', 'Password Recovery')
                      : pickLang('অ্যাডমিন ওটিপি সেটআপ', 'Admin OTP Setup')}
                  </span>
                </div>
              )}

              {/* Session Expiry Notice */}
              {sessionExpiredText && (
                <div
                  role="alert"
                  data-testid="login-session-expired-alert"
                  className="p-3 bg-amber-50 border border-amber-300 text-amber-950 rounded-xl text-xs font-semibold flex items-start gap-2.5"
                >
                  <Lock className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                  <span>{sessionExpiredText}</span>
                </div>
              )}

              {/* Success Message */}
              {authSuccessMessage && (
                <div
                  role="status"
                  className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs font-semibold flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                  <span>{authSuccessMessage}</span>
                </div>
              )}

              {/* Error Message */}
              {authError && (
                <div
                  role="alert"
                  data-testid="login-error-alert"
                  className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl text-xs font-semibold flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              {/* Primary Facebook-Style Password Login Form */}
              {authMode === 'login' && (
                <form
                  method="post"
                  autoComplete="on"
                  onSubmit={handlePasswordLogin}
                  className="space-y-3.5"
                  data-testid="login-password-form"
                >
                  <div>
                    <label
                      htmlFor="login-mobile-input"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      {pickLang('মোবাইল নম্বর', 'Mobile Number')}
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-mobile-input"
                        name="username"
                        data-testid="login-mobile-input"
                        type="tel"
                        inputMode="tel"
                        autoComplete="username"
                        required
                        value={authMobile}
                        onChange={(e) => setAuthMobile(e.target.value)}
                        placeholder={pickLang('০১৭xxxxxxxx (নিবন্ধিত মোবাইল)', '017xxxxxxxx (Registered Mobile)')}
                        className="w-full min-h-[48px] pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700 bg-white text-slate-900 font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-password-input"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      {pickLang('পাসওয়ার্ড', 'Password')}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-password-input"
                        name="password"
                        data-testid="login-password-input"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full min-h-[48px] pl-10 pr-11 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700 bg-white text-slate-900"
                      />
                      <button
                        type="button"
                        data-testid="login-toggle-password-btn"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? pickLang('পাসওয়ার্ড লুকান', 'Hide password')
                            : pickLang('পাসওয়ার্ড দেখুন', 'Show password')
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-emerald-800 hover:bg-slate-100 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    data-testid="login-submit-btn"
                    className="w-full min-h-[48px] py-3 px-4 bg-emerald-800 hover:bg-emerald-900 disabled:bg-slate-400 text-white font-extrabold text-sm sm:text-base rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {authLoading ? (
                      <RefreshCw className="w-5 h-5 animate-spin text-amber-300" />
                    ) : (
                      <ShieldCheck className="w-5 h-5 text-amber-300" />
                    )}
                    <span>
                      {authLoading
                        ? pickLang('যাচাই করা হচ্ছে...', 'Signing in...')
                        : pickLang('লগইন করুন', 'Log In')}
                    </span>
                  </button>

                  <div className="text-center pt-0.5">
                    <button
                      type="button"
                      data-testid="login-forgot-password-btn"
                      onClick={() => switchMode('forgot_password')}
                      className="text-xs font-bold text-emerald-800 hover:text-emerald-950 hover:underline py-1 cursor-pointer"
                    >
                      {t('forgotPassword')}
                    </button>
                  </div>

                  <div className="relative py-1">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase">
                      <span className="bg-white px-2.5 text-slate-400 font-bold">
                        {pickLang('অথবা', 'OR')}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-0.5">
                    <button
                      type="button"
                      data-testid="login-create-account-btn"
                      onClick={() => setShowCreateModal(true)}
                      className="w-full min-h-[46px] py-2.5 px-4 bg-amber-400 hover:bg-amber-500 text-slate-950 font-extrabold text-xs sm:text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{pickLang('নতুন অ্যাকাউন্ট তৈরি করুন', 'Create New Account')}</span>
                    </button>
                  </div>
                </form>
              )}


              {/* Forgot Password Recovery Flow (All Roles) */}
              {authMode === 'forgot_password' && (
                <div className="space-y-3.5" data-testid="login-forgot-panel">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
                    {pickLang(
                      'অ্যাডমিন, প্রধান শিক্ষক, শিক্ষক, কর্মচারী, শিক্ষার্থী বা অভিভাবক — আপনার নিবন্ধিত মোবাইল নম্বর বা ইমেইলে ওটিপি কোড পাঠিয়ে নতুন পাসওয়ার্ড সেট করুন।',
                      'Reset password for Admin, Headteacher, Teacher, Staff, Student, or Guardian via OTP sent to your registered mobile or email.'
                    )}
                  </div>

                  {forgotError && (
                    <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl text-xs font-semibold flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                      <span>{forgotError}</span>
                    </div>
                  )}

                  {forgotMessage && (
                    <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs font-semibold space-y-1.5">
                      <div>{forgotMessage}</div>
                      {forgotSimulatedOtp && (
                        <div
                          data-testid="forgot-simulated-otp"
                          className="bg-white border border-emerald-300 rounded-lg px-3 py-1.5 font-mono text-center font-bold text-sm text-emerald-950 tracking-widest"
                        >
                          {pickLang('যাচাইকরণ কোড:', 'OTP Code:')} {forgotSimulatedOtp}
                        </div>
                      )}
                    </div>
                  )}

                  {forgotStep === 'request' ? (
                    <form onSubmit={handleForgotRequest} className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setForgotMethod('mobile');
                            setForgotIdentifier('');
                          }}
                          className={`min-h-[42px] p-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                            forgotMethod === 'mobile'
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                              : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          <Phone className="w-3.5 h-3.5" /> {pickLang('মোবাইল ওটিপি', 'Mobile OTP')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotMethod('email');
                            setForgotIdentifier('');
                          }}
                          className={`min-h-[42px] p-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                            forgotMethod === 'email'
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                              : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          <Mail className="w-3.5 h-3.5" /> {pickLang('ইমেইল ওটিপি', 'Email OTP')}
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          {forgotMethod === 'mobile'
                            ? pickLang('নিবন্ধিত মোবাইল নম্বর', 'Registered Mobile Number')
                            : pickLang('নিবন্ধিত ইমেইল ঠিকানা', 'Registered Email Address')}{' '}
                          *
                        </label>
                        <input
                          name="username"
                          type={forgotMethod === 'email' ? 'email' : 'tel'}
                          autoComplete={forgotMethod === 'email' ? 'email' : 'tel'}
                          required
                          value={forgotIdentifier}
                          onChange={(e) => setForgotIdentifier(e.target.value)}
                          placeholder={forgotMethod === 'email' ? 'example@domain.com' : '017xxxxxxxx'}
                          className="w-full min-h-[46px] px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 font-mono"
                        />
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => switchMode('login')}
                          className="w-1/3 min-h-[44px] py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-600 cursor-pointer"
                        >
                          {t('goBack')}
                        </button>
                        <button
                          type="submit"
                          disabled={forgotLoading}
                          className="w-2/3 min-h-[44px] py-2 bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-bold rounded-xl cursor-pointer"
                        >
                          {forgotLoading ? t('requestingOtp') : t('sendOtpCode')}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form method="post" autoComplete="on" onSubmit={handleForgotReset} className="space-y-3">
                      <input type="hidden" name="username" value={forgotIdentifier} readOnly />
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">{t('otpCodeLabel')} *</label>
                        <input
                          name="otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          required
                          maxLength={6}
                          value={forgotOtp}
                          onChange={(e) => setForgotOtp(e.target.value)}
                          placeholder="000000"
                          className="w-full min-h-[46px] px-3.5 py-2 border border-slate-300 rounded-xl font-mono text-center text-lg tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-700"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">{t('newPasswordMin6')} *</label>
                        <div className="relative">
                          <input
                            name="new-password"
                            type={showForgotPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            minLength={4}
                            value={forgotNewPassword}
                            onChange={(e) => setForgotNewPassword(e.target.value)}
                            className="w-full min-h-[46px] pl-3.5 pr-10 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
                          />
                          <button
                            type="button"
                            onClick={() => setShowForgotPassword((prev) => !prev)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 cursor-pointer"
                          >
                            {showForgotPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">{t('confirmNewPassword')} *</label>
                        <input
                          name="confirm-password"
                          type={showForgotPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={4}
                          value={forgotConfirmPassword}
                          onChange={(e) => setForgotConfirmPassword(e.target.value)}
                          className="w-full min-h-[46px] px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setForgotStep('request')}
                          className="w-1/3 min-h-[44px] py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-600 cursor-pointer"
                        >
                          {t('resendOtp')}
                        </button>
                        <button
                          type="submit"
                          disabled={forgotLoading}
                          className="w-2/3 min-h-[44px] py-2 bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-bold rounded-xl cursor-pointer"
                        >
                          {forgotLoading ? t('saving') : t('resetPasswordBtn')}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="pt-2 border-t border-slate-100 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError(null);
                        setAdminMobile('01792997726');
                        setAdminOtpSent(false);
                        setAdminSimulatedOtp(null);
                        setAdminInfoMsg(
                          pickLang(
                            'অ্যাডমিন অ্যাকাউন্ট (০১৭৯২৯৯৭৭২৬)-এর জন্য ওটিপি যাচাই করে স্বতন্ত্র পাসওয়ার্ড সেট বা রিসেট করুন।',
                            'Set or reset independent Admin password via OTP for 01792997726.'
                          )
                        );
                        setAuthMode('admin_setup');
                      }}
                      className="text-xs font-bold text-emerald-800 hover:underline cursor-pointer"
                    >
                      {pickLang(
                        'অ্যাডমিন (০১৭৯২৯৯৭৭২৬) স্বতন্ত্র পাসওয়ার্ড সেটআপ / রিসেট',
                        'Admin (01792997726) Password Setup / Reset'
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Admin Independent OTP Setup Flow */}
              {authMode === 'admin_setup' && (
                <div data-testid="admin-otp-setup-panel" className="space-y-3.5">
                  {adminInfoMsg && (
                    <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 space-y-1.5 text-xs font-semibold">
                      <div className="flex items-start gap-2">
                        <ShieldCheck className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                        <span>{adminInfoMsg}</span>
                      </div>
                      {adminSimulatedOtp && (
                        <div
                          data-testid="admin-simulated-otp"
                          className="bg-white border border-amber-300 rounded-lg px-3 py-1.5 font-mono text-center font-bold text-sm text-emerald-950 tracking-widest"
                        >
                          {pickLang('যাচাইকরণ কোড:', 'OTP Code:')} {adminSimulatedOtp}
                        </div>
                      )}
                    </div>
                  )}

                  {!adminOtpSent ? (
                    <form onSubmit={handleRequestAdminOtp} className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          {pickLang('অ্যাডমিন মোবাইল নম্বর', 'Admin Mobile Number')} *
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="tel"
                            required
                            value={adminMobile}
                            onChange={(e) => setAdminMobile(e.target.value)}
                            placeholder="01792997726"
                            className="w-full min-h-[46px] pl-10 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 font-mono"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={authLoading}
                        data-testid="admin-request-otp-btn"
                        className="w-full min-h-[46px] py-2.5 bg-emerald-800 hover:bg-emerald-900 disabled:bg-slate-400 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {authLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4" />}
                        <span>{authLoading ? t('requestingOtp') : t('sendOtpCode')}</span>
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyAdminOtpSetup} className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {pickLang('৬ ডিজিটের ওটিপি কোড *', '6-Digit OTP Code *')}
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={adminOtp}
                          onChange={(e) => setAdminOtp(e.target.value)}
                          placeholder="123456"
                          className="w-full min-h-[46px] px-3.5 py-2 border border-slate-300 rounded-xl font-mono text-center text-lg tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-700"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {pickLang(
                            'নতুন স্বতন্ত্র অ্যাডমিন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *',
                            'New Independent Admin Password (min 6 chars) *'
                          )}
                        </label>
                        <div className="relative">
                          <input
                            type={showAdminNewPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={adminNewPassword}
                            onChange={(e) => setAdminNewPassword(e.target.value)}
                            className="w-full min-h-[46px] pl-3.5 pr-10 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminNewPassword((prev) => !prev)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 cursor-pointer"
                          >
                            {showAdminNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">{t('confirmNewPassword')} *</label>
                        <input
                          type={showAdminNewPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={adminConfirmPassword}
                          onChange={(e) => setAdminConfirmPassword(e.target.value)}
                          className="w-full min-h-[46px] px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setAdminOtpSent(false)}
                          className="w-1/3 min-h-[44px] py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-600 cursor-pointer"
                        >
                          {t('resendOtp')}
                        </button>
                        <button
                          type="submit"
                          disabled={authLoading}
                          data-testid="admin-verify-setup-btn"
                          className="w-2/3 min-h-[44px] py-2 bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4 text-amber-300" />
                          <span>
                            {authLoading
                              ? t('saving')
                              : pickLang('পাসওয়ার্ড সেট করে লগইন করুন', 'Set Password & Login')}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Clean Footer */}
      <footer className="py-4 px-4 text-center text-xs text-slate-500 border-t border-slate-200/80 bg-white/80">
        <div className="max-w-[980px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            {pickLang(
              `© ${formatNumLoc(new Date().getFullYear())} ${schoolInfo.nameBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ'}। সর্বস্বত্ব সংরক্ষিত।`,
              `© ${new Date().getFullYear()} ${schoolInfo.nameEnglish || 'Council Collegiate School and College'}. All Rights Reserved.`
            )}
          </span>
          <span className="text-[11px] font-semibold text-emerald-800">
            {pickLang('নিরাপদ প্রাতিষ্ঠানিক অ্যাক্সেস পোর্টাল', 'Official Institutional Portal')}
          </span>
        </div>
      </footer>

      {/* Create New Account Modal (Reuses existing verified registration workflow) */}
      <CreateAccountModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSwitchToLogin={() => setShowCreateModal(false)}
      />
    </div>
  );
};
