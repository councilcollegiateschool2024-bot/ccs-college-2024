import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { UserRole } from '../../types';
import { localizeServerMessage } from '../../data/translations';
import { OfficialLogo } from '../OfficialLogo';
import { authService } from '../../utils/apiClient';
import { normalizeMobile } from '../../utils/accountStatusUtils';
import {
  Lock,
  Phone,
  KeyRound,
  AlertCircle,
  Mail,
  ArrowLeft,
  CheckCircle2,
  X,
  Smartphone,
  ShieldCheck,
  UserPlus,
  RefreshCw,
  Eye,
  EyeOff,
} from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToCreateAccount?: () => void;
  onLoginSuccess?: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onSwitchToCreateAccount,
  onLoginSuccess,
}) => {
  const { language, loginUser, t, pickLang } = useSchool();

  const [authMode, setAuthMode] = useState<'login' | 'forgot_password' | 'admin_setup'>('login');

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
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [forgotSimulatedOtp, setForgotSimulatedOtp] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccessMessage(null);
    setAuthLoading(true);

    const cleanInputMobile = normalizeMobile(authMobile) || authMobile.trim().replace(/[\s-]/g, '');

    try {
      const data = await authService.loginWithPassword(cleanInputMobile, authPassword, language);

      if (data.user) {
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

      setAuthSuccessMessage(
        localizeServerMessage(
          data.message || pickLang('সফলভাবে লগইন সম্পন্ন হয়েছে!', 'Logged in successfully!'),
          language
        )
      );
      setTimeout(() => {
        setAuthSuccessMessage(null);
        onLoginSuccess?.();
        onClose();
      }, 900);
    } catch (err: any) {
      setAuthError(
        localizeServerMessage(err.message, language) ||
          pickLang('লগইন ব্যর্থ হয়েছে।', 'Login failed.')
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
        localizeServerMessage(err.message, language) ||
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

      setAuthSuccessMessage(
        localizeServerMessage(
          data.message ||
            pickLang(
              'অ্যাডমিন পাসওয়ার্ড সফলভাবে সেট হয়েছে এবং লগইন সম্পন্ন হয়েছে!',
              'Admin password set and signed in successfully!'
            ),
          language
        )
      );
      setTimeout(() => {
        setAuthSuccessMessage(null);
        setAdminOtpSent(false);
        setAdminOtp('');
        setAdminNewPassword('');
        setAdminConfirmPassword('');
        onLoginSuccess?.();
        onClose();
      }, 900);
    } catch (err: any) {
      setAuthError(
        localizeServerMessage(err.message, language) ||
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
        localizeServerMessage(err.message, language) ||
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
        localizeServerMessage(err.message, language) ||
          pickLang('পাসওয়ার্ড রিসেট ব্যর্থ হয়েছে।', 'Password reset failed.')
      );
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto no-print">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 sm:p-6 text-xs text-slate-800 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-3 text-emerald-900 min-w-0">
            <OfficialLogo size={42} />
            <div className="min-w-0">
              <h3 className="font-bold text-base leading-tight truncate">
                {authMode === 'admin_setup'
                  ? pickLang('অ্যাডমিন ওটিপি পাসওয়ার্ড সেটআপ', 'Admin OTP Password Setup')
                  : authMode === 'forgot_password'
                  ? pickLang('পাসওয়ার্ড পুনরুদ্ধার', 'Password Recovery')
                  : t('portalLoginTitle')}
              </h3>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                {pickLang('কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ', 'Council Collegiate School & College')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100"
            aria-label={t('close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>


        {authSuccessMessage && (
          <div className="p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
            <span>{authSuccessMessage}</span>
          </div>
        )}

        {authError && (
          <div className="p-2.5 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        {authMode === 'login' && (
          <form method="post" autoComplete="on" onSubmit={handlePasswordLogin} className="space-y-3">
            <div className="p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-lg text-[11px] text-emerald-950 font-medium">
              {pickLang(
                'নিবন্ধিত মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে লগইন করুন — আপনার অ্যাকাউন্টের ধরন স্বয়ংক্রিয়ভাবে শনাক্ত হবে।',
                'Sign in with your registered mobile number and password — your account role is identified automatically.'
              )}
            </div>

            <div>
              <label htmlFor="modal-login-mobile" className="block text-slate-700 font-semibold mb-1">
                {pickLang('মোবাইল নম্বর', 'Mobile Number')} *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  id="modal-login-mobile"
                  name="username"
                  type="tel"
                  inputMode="tel"
                  autoComplete="username"
                  required
                  value={authMobile}
                  onChange={(e) => setAuthMobile(e.target.value)}
                  placeholder="017xxxxxxxx"
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="modal-login-password" className="text-slate-700 font-semibold">{pickLang('পাসওয়ার্ড', 'Password')} *</label>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('forgot_password');
                    setForgotStep('request');
                    setForgotError(null);
                    setForgotMessage(null);
                    setForgotSimulatedOtp(null);
                  }}
                  className="text-[11px] font-bold text-emerald-700 hover:underline"
                >
                  {t('forgotPassword')}
                </button>
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  id="modal-login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-9 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? pickLang('পাসওয়ার্ড লুকান', 'Hide password') : pickLang('পাসওয়ার্ড দেখুন', 'Show password')}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-emerald-800 p-0.5 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 disabled:bg-slate-400 text-white font-bold rounded-lg transition flex items-center justify-center gap-2"
              >
                {authLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4 text-amber-300" />}
                <span>
                  {authLoading
                    ? pickLang('যাচাই করা হচ্ছে...', 'Verifying...')
                    : pickLang('নিরাপদভাবে লগইন করুন', 'Login Securely')}
                </span>
              </button>

              {onSwitchToCreateAccount && (
                <button
                  type="button"
                  onClick={onSwitchToCreateAccount}
                  className="w-full py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 font-bold rounded-lg flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{pickLang('নতুন অ্যাকাউন্ট তৈরি করুন (অভিভাবক / শিক্ষক)', 'Create New Account (Guardian / Teacher)')}</span>
                </button>
              )}
            </div>
          </form>
        )}


        {authMode === 'forgot_password' && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className="flex items-center gap-1 text-slate-500 hover:text-emerald-800 font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> {t('backToLogin')}
            </button>

            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-700">
              {pickLang(
                'অ্যাডমিন, প্রধান শিক্ষক, শিক্ষক, কর্মচারী, শিক্ষার্থী বা অভিভাবক — নিবন্ধিত মোবাইল বা ইমেইলে ওটিপি পাঠিয়ে নতুন পাসওয়ার্ড সেট করুন।',
                'Reset password for any account via OTP sent to your registered mobile or email.'
              )}
            </div>

            {forgotError && (
              <div className="p-2.5 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>{forgotError}</span>
              </div>
            )}

            {forgotMessage && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg font-semibold space-y-1.5">
                <div>{forgotMessage}</div>
                {forgotSimulatedOtp && (
                  <div className="bg-white border border-emerald-300 rounded px-3 py-1 font-mono text-center font-bold text-sm text-emerald-950 tracking-widest">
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
                    className={`p-2 rounded-lg border font-bold flex items-center justify-center gap-1.5 ${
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
                    className={`p-2 rounded-lg border font-bold flex items-center justify-center gap-1.5 ${
                      forgotMethod === 'email'
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" /> {pickLang('ইমেইল ওটিপি', 'Email OTP')}
                  </button>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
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
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono"
                  />
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className="w-1/3 py-2 border border-slate-300 rounded-lg font-bold text-slate-600"
                  >
                    {t('goBack')}
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="w-2/3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg"
                  >
                    {forgotLoading ? t('requestingOtp') : t('sendOtpCode')}
                  </button>
                </div>
              </form>
            ) : (
              <form method="post" autoComplete="on" onSubmit={handleForgotReset} className="space-y-3">
                <input type="hidden" name="username" value={forgotIdentifier} readOnly />
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">{t('otpCodeLabel')} *</label>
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
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-center text-lg tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">{t('newPasswordMin6')} *</label>
                  <input
                    name="new-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={4}
                    value={forgotNewPassword}
                    onChange={(e) => setForgotNewPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">{t('confirmNewPassword')} *</label>
                  <input
                    name="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={4}
                    value={forgotConfirmPassword}
                    onChange={(e) => setForgotConfirmPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setForgotStep('request')}
                    className="w-1/3 py-2 border border-slate-300 rounded-lg font-bold text-slate-600"
                  >
                    {t('resendOtp')}
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="w-2/3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg"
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
                className="text-[11px] font-bold text-emerald-800 hover:underline"
              >
                {pickLang(
                  'অ্যাডমিন (০১৭৯২৯৯৭৭২৬) স্বতন্ত্র পাসওয়ার্ড সেটআপ / রিসেট',
                  'Admin (01792997726) Password Setup / Reset'
                )}
              </button>
            </div>
          </div>
        )}

        {authMode === 'admin_setup' && (
          <div data-testid="admin-otp-setup-panel" className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                setAuthMode('login');
              }}
              className="flex items-center gap-1 text-slate-500 hover:text-emerald-800 font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> {t('backToLogin')}
            </button>

            {adminInfoMsg && (
              <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-lg text-amber-950 space-y-1.5 text-[11px] font-semibold">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                  <span>{adminInfoMsg}</span>
                </div>
                {adminSimulatedOtp && (
                  <div
                    data-testid="admin-simulated-otp"
                    className="bg-white border border-amber-300 rounded px-3 py-1.5 font-mono text-center font-bold text-sm text-emerald-950 tracking-widest"
                  >
                    {pickLang('যাচাইকরণ কোড:', 'OTP Code:')} {adminSimulatedOtp}
                  </div>
                )}
              </div>
            )}

            {!adminOtpSent ? (
              <form onSubmit={handleRequestAdminOtp} className="space-y-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('অ্যাডমিন মোবাইল নম্বর', 'Admin Mobile Number')} *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="tel"
                      required
                      value={adminMobile}
                      onChange={(e) => setAdminMobile(e.target.value)}
                      placeholder="01792997726"
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  data-testid="admin-request-otp-btn"
                  className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 disabled:bg-slate-400 text-white font-bold rounded-lg flex items-center justify-center gap-2"
                >
                  {authLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4" />}
                  <span>{authLoading ? t('requestingOtp') : t('sendOtpCode')}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyAdminOtpSetup} className="space-y-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('৬ ডিজিটের ওটিপি কোড *', '6-Digit OTP Code *')}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={adminOtp}
                    onChange={(e) => setAdminOtp(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-center text-lg tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('নতুন স্বতন্ত্র অ্যাডমিন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *', 'New Independent Admin Password (min 6 chars) *')}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={adminNewPassword}
                    onChange={(e) => setAdminNewPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {t('confirmNewPassword')} *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={adminConfirmPassword}
                    onChange={(e) => setAdminConfirmPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAdminOtpSent(false)}
                    className="w-1/3 py-2 border border-slate-300 rounded-lg font-bold text-slate-600"
                  >
                    {t('resendOtp')}
                  </button>
                  <button
                    type="submit"
                    disabled={authLoading}
                    data-testid="admin-verify-setup-btn"
                    className="w-2/3 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg flex items-center justify-center gap-1.5"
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
    </div>
  );
};
