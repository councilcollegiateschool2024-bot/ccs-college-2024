import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { OfficialLogo } from './OfficialLogo';
import { LogoUploadModal } from './LogoUploadModal';
import { UserRole } from '../types';
import {
  Bell,
  Globe,
  Smartphone,
  Monitor,
  ShieldCheck,
  UserCheck,
  GraduationCap,
  Users,
  ChevronDown,
  Check,
  School,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Lock,
  Phone,
  KeyRound,
  AlertCircle,
  ShieldAlert,
  Mail,
  ArrowLeft,
  Clock,
  Sparkles,
  HelpCircle,
} from 'lucide-react';

interface HeaderProps {
  onNavigate?: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ onNavigate }) => {
  const {
    schoolInfo,
    teachers,
    language,
    setLanguage,
    currentRole,
    setCurrentRole,
    viewMode,
    setViewMode,
    notices,
    profileNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    currentUser,
    loginUser,
    logoutUser,
    t,
  } = useSchool();

  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showNoticesMenu, setShowNoticesMenu] = useState(false);
  const [notifTab, setNotifTab] = useState<'approvals' | 'notices'>('approvals');
  const [showLogoModal, setShowLogoModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Auth Modal Mode: 'login' | 'forgot_password'
  const [authMode, setAuthMode] = useState<'login' | 'forgot_password'>('login');

  // Login Form State
  const [authMobile, setAuthMobile] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccessMessage, setAuthSuccessMessage] = useState<string | null>(null);

  // Forgot Password State
  const [forgotMethod, setForgotMethod] = useState<'mobile' | 'email'>('mobile');
  const [forgotIdentifier, setForgotIdentifier] = useState('01324221733');
  const [forgotStep, setForgotStep] = useState<'request' | 'verify'>('request');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);

  const roles: Array<{ id: UserRole; titleBn: string; titleEn: string; icon: any; color: string }> = [
    {
      id: 'headteacher',
      titleBn: 'প্রধান শিক্ষক / সুপার অ্যাডমিন (Md. Sohel Rana)',
      titleEn: 'Headteacher / Super Admin (Md. Sohel Rana)',
      icon: ShieldCheck,
      color: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    },
    {
      id: 'assistant_headteacher',
      titleBn: 'সহকারী প্রধান শিক্ষক',
      titleEn: 'Assistant Headteacher',
      icon: ShieldCheck,
      color: 'bg-teal-100 text-teal-800 border-teal-300',
    },
    {
      id: 'teacher',
      titleBn: 'সহকারী শিক্ষক (Jannatul Ferdous)',
      titleEn: 'Teacher (Jannatul Ferdous)',
      icon: UserCheck,
      color: 'bg-blue-100 text-blue-800 border-blue-300',
    },
    {
      id: 'student',
      titleBn: 'শিক্ষার্থী (Maruf - Roll 1)',
      titleEn: 'Student (Maruf - Roll 1)',
      icon: GraduationCap,
      color: 'bg-purple-100 text-purple-800 border-purple-300',
    },
    {
      id: 'guardian',
      titleBn: 'অভিভাবক (Guardian Portal)',
      titleEn: 'Guardian (Guardian Portal)',
      icon: Users,
      color: 'bg-amber-100 text-amber-800 border-amber-300',
    },
  ];

  const currentRoleObj = roles.find((r) => r.id === currentRole) || roles[0];

  // Handle Login via Server API with fallback
  const handleTeacherLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccessMessage(null);
    setAuthLoading(true);

    const cleanInputMobile = authMobile.trim().replace(/[\s-]/g, '');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: cleanInputMobile,
          password: authPassword,
          role: cleanInputMobile === '01324221733' || cleanInputMobile === '01792997726' ? 'headteacher' : 'teacher',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ভুল মোবাইল নম্বর অথবা পাসওয়ার্ড প্রদান করা হয়েছে।');
      }

      // Login success
      if (data.user) {
        loginUser(
          {
            userId: data.user.userId,
            role: data.user.role as UserRole,
            name: data.user.name,
            mobile: data.user.mobile,
            token: data.token,
            permissions: data.user.permissions,
            isHeadteacher: data.user.role === 'headteacher',
          },
          data.token
        );
        setCurrentRole(data.user.role as UserRole);
      }

      setAuthSuccessMessage(data.message || 'সফলভাবে লগইন সম্পন্ন হয়েছে!');
      setTimeout(() => {
        setShowAuthModal(false);
        setAuthSuccessMessage(null);
      }, 1200);
    } catch (err: any) {
      setAuthError(err.message || 'লগইন ব্যর্থ হয়েছে।');
    } finally {
      setAuthLoading(false);
    }
  };

  // Handle Forgot Password - Step 1: Request OTP / Code
  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotMessage(null);
    setForgotLoading(true);

    try {
      const res = await fetch('/api/auth/headteacher/forgot-password/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: forgotIdentifier.trim(),
          method: forgotMethod,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'পাসওয়ার্ড রিকভারি অনুরোধ প্রক্রিয়া ব্যর্থ হয়েছে।');
      }

      setForgotStep('verify');
      setForgotMessage(data.message);
    } catch (err: any) {
      setForgotError(err.message || 'রিকভারি কোড পাঠাতে ত্রুটি হয়েছে।');
    } finally {
      setForgotLoading(false);
    }
  };

  // Handle Forgot Password - Step 2: Verify OTP and Set New Password
  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotMessage(null);

    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError('নতুন পাসওয়ার্ড ও নিশ্চিতকরণ পাসওয়ার্ড মেলেনি।');
      return;
    }

    if (forgotNewPassword.length < 6) {
      setForgotError('নতুন পাসওয়ার্ড ন্যূনতম ৬ অক্ষরের হতে হবে।');
      return;
    }

    setForgotLoading(true);
    try {
      const res = await fetch('/api/auth/headteacher/forgot-password/verify-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: forgotIdentifier.trim(),
          otp: forgotOtp.trim(),
          newPassword: forgotNewPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'পাসওয়ার্ড রিসেট ব্যর্থ হয়েছে।');
      }

      setAuthSuccessMessage(data.message || 'পাসওয়ার্ড সফলভাবে রিসেট হয়েছে!');
      setAuthMobile(forgotIdentifier);
      setAuthPassword(forgotNewPassword);
      setAuthMode('login');
      setForgotStep('request');
      setForgotOtp('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
    } catch (err: any) {
      setForgotError(err.message || 'পাসওয়ার্ড রিসেট ব্যর্থ হয়েছে।');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    setShowAuthModal(false);
    setAuthSuccessMessage('সফলভাবে লগআউট হয়েছে!');
    setTimeout(() => setAuthSuccessMessage(null), 2000);
  };

  return (
    <header className="bg-emerald-900 text-white sticky top-0 z-40 shadow-md no-print border-b border-emerald-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-3">
          {/* Logo & School Title */}
          <div className="flex items-center gap-3 min-w-0">
            <OfficialLogo size={46} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base sm:text-lg tracking-tight font-serif text-white truncate">
                  {language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
                </span>
                <span className="hidden sm:inline-block bg-amber-400 text-slate-950 text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm">
                  {schoolInfo.established}
                </span>
              </div>
              <p className="text-[11px] text-emerald-200 truncate hidden xs:block">
                {language === 'bn' ? schoolInfo.addressBangla : schoolInfo.addressEnglish}
              </p>
            </div>
          </div>

          {/* Right Action Tools */}
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            {/* View Mode Toggle: Android Phone vs Desktop */}
            <div className="bg-emerald-950/70 p-1 rounded-lg border border-emerald-700/60 flex items-center gap-1">
              <button
                onClick={() => setViewMode('desktop')}
                title="Fullscreen Desktop Portal"
                className={`p-1.5 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors ${
                  viewMode === 'desktop'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-emerald-300 hover:text-white'
                }`}
              >
                <Monitor className="w-4 h-4" />
                <span className="hidden md:inline">Desktop</span>
              </button>
              <button
                onClick={() => setViewMode('android')}
                title="Interactive Android App Mockup"
                className={`p-1.5 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors ${
                  viewMode === 'android'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-emerald-300 hover:text-white'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span className="hidden md:inline">Android App</span>
              </button>
            </div>

            {/* Direct Account Security Button for Headteacher */}
            {currentRole === 'headteacher' && onNavigate && (
              <button
                onClick={() => onNavigate('account_security')}
                className="bg-emerald-950 hover:bg-emerald-800 border border-emerald-600/80 text-amber-300 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                title="প্রধান শিক্ষক একাউন্ট সিকিউরিটি ও রিকভারি"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">সিকিউরিটি</span>
              </button>
            )}

            {/* Logo Manager Button */}
            <button
              onClick={() => setShowLogoModal(true)}
              className="bg-emerald-800 hover:bg-emerald-700 border border-emerald-600 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
              title="বিদ্যালয়ের অফিসিয়াল লোগো আপলোড বা পরিবর্তন"
            >
              <ImageIcon className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">লোগো</span>
            </button>

            {/* Language Toggle */}
            <button
              onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
              className="bg-emerald-800 hover:bg-emerald-700 border border-emerald-600 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
              title="Toggle Language"
            >
              <Globe className="w-3.5 h-3.5 text-amber-300" />
              <span>{language === 'bn' ? 'English' : 'বাংলা'}</span>
            </button>

            {/* Teacher Login / Account Button */}
            <button
              onClick={() => {
                setAuthError(null);
                setAuthSuccessMessage(null);
                setAuthMode('login');
                setShowAuthModal(true);
              }}
              className="bg-emerald-800 hover:bg-emerald-700 border border-emerald-600 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
              title="শিক্ষক / প্রধান শিক্ষক পাসওয়ার্ড লগইন"
            >
              <Lock className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">লগইন</span>
            </button>

            {/* Notifications Menu */}
            <div className="relative">
              {(() => {
                const relevantNotifs = profileNotifications.filter(
                  (n) => n.recipientRole === 'all' || n.recipientRole === currentRole
                );
                const unreadCount = relevantNotifs.filter((n) => !n.isRead).length;
                const hasPendingAction = currentRole === 'headteacher' && relevantNotifs.some((n) => !n.isRead);

                return (
                  <>
                    <button
                      onClick={() => {
                        setShowNoticesMenu(!showNoticesMenu);
                        setShowRoleMenu(false);
                      }}
                      className="relative p-2 text-emerald-200 hover:text-white hover:bg-emerald-800 rounded-lg transition-colors"
                      title="অ্যালার্ট ও নোটিফিকেশন"
                    >
                      <Bell className="w-5 h-5" />
                      {unreadCount > 0 ? (
                        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-rose-500 text-white text-[10px] font-black rounded-full flex items-center justify-center px-1 shadow animate-pulse">
                          {unreadCount}
                        </span>
                      ) : notices.length > 0 ? (
                        <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-amber-400 rounded-full"></span>
                      ) : null}
                    </button>

                    {showNoticesMenu && (
                      <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 p-4 z-50 animate-in fade-in slide-in-from-top-2 text-xs">
                        <div className="flex items-center justify-between pb-3 border-b">
                          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                            <button
                              onClick={() => setNotifTab('approvals')}
                              className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                                notifTab === 'approvals'
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <span>অনুমোদন অ্যালার্ট</span>
                              {unreadCount > 0 && (
                                <span className="px-1.5 py-0.2 bg-rose-500 text-white rounded-full text-[9px]">
                                  {unreadCount}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={() => setNotifTab('notices')}
                              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                                notifTab === 'notices'
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              সাধারণ নোটিশ ({notices.length})
                            </button>
                          </div>

                          {notifTab === 'approvals' && unreadCount > 0 && (
                            <button
                              onClick={() => markAllNotificationsRead(currentRole)}
                              className="text-[10px] text-emerald-700 hover:underline font-bold"
                            >
                              সব পঠিত করুন
                            </button>
                          )}
                        </div>

                        {notifTab === 'approvals' ? (
                          <div className="max-h-72 overflow-y-auto space-y-2 mt-3 divide-y divide-slate-100">
                            {relevantNotifs.length === 0 ? (
                              <p className="text-center text-slate-500 py-6 text-xs">
                                কোনো নতুন অনুমোদন নোটিফিকেশন নেই।
                              </p>
                            ) : (
                              relevantNotifs.map((n) => (
                                <div
                                  key={n.id}
                                  onClick={() => {
                                    markNotificationRead(n.id);
                                    if (onNavigate) onNavigate('profile_management');
                                    setShowNoticesMenu(false);
                                  }}
                                  className={`pt-2.5 pb-1 px-2 rounded-xl cursor-pointer transition ${
                                    !n.isRead ? 'bg-amber-50/70 border border-amber-200' : 'hover:bg-slate-50'
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-slate-900">{n.titleBangla}</span>
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      {n.timestamp.slice(0, 10)}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                                    {n.messageBangla}
                                  </p>
                                  <div className="text-[10px] text-emerald-700 font-bold mt-1.5 flex items-center gap-1">
                                    <span>প্রোফাইল ও অনুমোদন ড্যাশবোর্ডে দেখুন</span> →
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        ) : (
                          <div className="max-h-64 overflow-y-auto space-y-2 mt-3 divide-y divide-slate-100">
                            {notices.map((n) => (
                              <div key={n.id} className="pt-2">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="font-semibold text-xs text-slate-900 line-clamp-1">
                                    {language === 'bn' ? n.titleBangla : n.titleEnglish}
                                  </p>
                                  {n.isUrgent && (
                                    <span className="text-[9px] bg-rose-100 text-rose-700 px-1.5 py-0.2 rounded font-bold">
                                      জরুরি
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                                  {language === 'bn' ? n.contentBangla : n.contentEnglish}
                                </p>
                                <span className="text-[10px] text-slate-400 block mt-1">
                                  {n.date} • {n.authorName}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Role Switcher Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowRoleMenu(!showRoleMenu);
                  setShowNoticesMenu(false);
                }}
                className="flex items-center gap-2 bg-emerald-800/90 hover:bg-emerald-700 border border-emerald-600/80 px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors text-left"
              >
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></div>
                <div className="hidden sm:block">
                  <div className="text-[10px] text-emerald-200 uppercase font-semibold leading-none">
                    {t('role')}
                  </div>
                  <div className="text-xs font-bold text-white leading-tight">
                    {language === 'bn' ? currentRoleObj.titleBn.split('(')[0] : currentRoleObj.titleEn.split('(')[0]}
                  </div>
                </div>
                <ChevronDown className="w-4 h-4 text-emerald-200" />
              </button>

              {showRoleMenu && (
                <div className="absolute right-0 mt-2 w-72 bg-white text-slate-800 rounded-xl shadow-2xl border border-slate-200 p-2 z-50">
                  <div className="px-3 py-2 border-b border-slate-100 mb-1">
                    <p className="text-xs font-bold text-slate-900">{t('switchRole')}</p>
                    <p className="text-[11px] text-slate-500">
                      {language === 'bn' ? 'সরাসরি বিভিন্ন ভূমিকা পরীক্ষা করুন' : 'Test different user permissions directly'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    {roles.map((r) => {
                      const Icon = r.icon;
                      const isSelected = r.id === currentRole;
                      return (
                        <button
                          key={r.id}
                          onClick={() => {
                            setCurrentRole(r.id);
                            setShowRoleMenu(false);
                          }}
                          className={`w-full flex items-center justify-between p-2 rounded-lg text-left text-xs font-medium transition-colors ${
                            isSelected
                              ? 'bg-emerald-50 text-emerald-900 font-bold'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div className={`p-1.5 rounded-md ${r.color}`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <div>{language === 'bn' ? r.titleBn : r.titleEn}</div>
                            </div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-emerald-700" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Teacher / Headteacher Login & Recovery Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 sm:p-6 text-xs text-slate-800">
            <div className="flex items-center justify-between pb-3 border-b mb-4">
              <div className="flex items-center gap-2 text-emerald-800">
                <Lock className="w-5 h-5 text-emerald-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  {authMode === 'login' ? 'শিক্ষক ও প্রশাসনিক পোর্টাল লগইন' : 'প্রধান শিক্ষক অ্যাকাউন্ট রিকভারি'}
                </h3>
              </div>
              <button
                onClick={() => setShowAuthModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm"
              >
                ✕
              </button>
            </div>

            {/* Current Active Account Status */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl mb-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-500 font-semibold">বর্তমান সক্রিয় ভূমিকা:</span>
                <span className="font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded text-[11px]">
                  {currentRole === 'headteacher'
                    ? 'প্রধান শিক্ষক (Md. Sohel Rana)'
                    : currentRole === 'teacher'
                    ? 'সহকারী শিক্ষক (Assistant Teacher)'
                    : 'সাধারণ ব্যবহারকারী'}
                </span>
              </div>
            </div>

            {authError && (
              <div className="mb-3 p-2.5 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                <span>{authError}</span>
              </div>
            )}

            {authSuccessMessage && (
              <div className="mb-3 p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg text-xs flex items-center gap-2">
                <Check className="w-4 h-4 flex-shrink-0 text-emerald-700" />
                <span>{authSuccessMessage}</span>
              </div>
            )}

            {/* 1. LOGIN MODE */}
            {authMode === 'login' ? (
              <form onSubmit={handleTeacherLogin} className="space-y-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    রেজিস্টার্ড মোবাইল নম্বর (Mobile Number)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={authMobile}
                      onChange={(e) => setAuthMobile(e.target.value)}
                      placeholder="01324221733 বা 01744-567890"
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono text-xs"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-700 font-semibold">
                      পাসওয়ার্ড (Password)
                    </label>
                    {/* Forgot Password Link clearly visible */}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError(null);
                        setAuthSuccessMessage(null);
                        setAuthMode('forgot_password');
                        setForgotStep('request');
                        setForgotIdentifier(authMobile || '01324221733');
                      }}
                      className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 hover:underline"
                    >
                      পাসওয়ার্ড ভুলে গেছেন?
                    </button>
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      required
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 text-xs"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    ডিফল্ট পাসওয়ার্ড: <code>Headteacher@2026</code> / <code>1234</code>
                  </span>
                </div>

                {/* Quick Preset Buttons */}
                <div className="pt-1">
                  <span className="text-[10px] text-slate-500 font-medium block mb-1">কুইক টেস্ট অ্যাকাউন্ট:</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMobile('01324221733');
                        setAuthPassword('Headteacher@2026');
                      }}
                      className="p-1.5 text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded border border-emerald-200 text-left"
                    >
                      👑 প্রধান শিক্ষক (Sohel Rana)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMobile('01744-567890');
                        setAuthPassword('Teacher@2026');
                      }}
                      className="p-1.5 text-[10px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-800 rounded border border-blue-200 text-left"
                    >
                      🧑‍🏫 সহকারী শিক্ষক (Jannatul)
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t flex items-center justify-between gap-2">
                  {currentRole !== 'guardian' && currentRole !== 'student' && (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="px-3 py-2 text-rose-700 hover:bg-rose-50 rounded-lg font-bold flex items-center gap-1 border border-rose-200"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>লগআউট</span>
                    </button>
                  )}
                  <div className="flex gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => setShowAuthModal(false)}
                      className="px-3.5 py-2 border border-slate-300 rounded-lg text-slate-600 font-bold"
                    >
                      বাতিল
                    </button>
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold flex items-center gap-1 shadow-sm"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{authLoading ? 'প্রবেশ হচ্ছে...' : 'লগইন করুন'}</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              /* 2. FORGOT PASSWORD MODE */
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b">
                  <span className="text-xs font-bold text-slate-700">পাসওয়ার্ড পুনরুদ্ধার প্রক্রিয়া</span>
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className="text-xs text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    লগইন-এ ফিরে যান
                  </button>
                </div>

                {forgotError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                    <span>{forgotError}</span>
                  </div>
                )}

                {forgotMessage && (
                  <div className="p-2.5 bg-blue-50 border border-blue-300 text-blue-900 rounded-lg text-xs flex items-center gap-2">
                    <Check className="w-4 h-4 flex-shrink-0 text-blue-700" />
                    <span>{forgotMessage}</span>
                  </div>
                )}

                {forgotStep === 'request' ? (
                  <form onSubmit={handleForgotRequest} className="space-y-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">রিকভারি মাধ্যম নির্বাচন</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setForgotMethod('mobile');
                            setForgotIdentifier('01324221733');
                          }}
                          className={`p-2 rounded-lg border text-center font-bold flex items-center justify-center gap-1.5 ${
                            forgotMethod === 'mobile'
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                              : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          মোবাইল এসএমএস
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotMethod('email');
                            setForgotIdentifier('councilcollegiateschool2024@gmail.com');
                          }}
                          className={`p-2 rounded-lg border text-center font-bold flex items-center justify-center gap-1.5 ${
                            forgotMethod === 'email'
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                              : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          <Mail className="w-3.5 h-3.5" />
                          ইমেইল কোড
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">
                        {forgotMethod === 'mobile' ? 'নিবন্ধিত মোবাইল নম্বর' : 'নিবন্ধিত ইমেইল ঠিকানা'}
                      </label>
                      <input
                        type={forgotMethod === 'mobile' ? 'tel' : 'email'}
                        required
                        value={forgotIdentifier}
                        onChange={(e) => setForgotIdentifier(e.target.value)}
                        placeholder={forgotMethod === 'mobile' ? '01324221733' : 'headteacher@example.com'}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono text-xs"
                      />
                      <span className="text-[10px] text-slate-400 mt-0.5 block">
                        প্রধান শিক্ষকের নিবন্ধিত নম্বর: <code>01324221733</code> (প্রাথমিক) বা <code>01792997726</code> (বিকল্প)
                      </span>
                    </div>

                    <div className="pt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setAuthMode('login')}
                        className="w-1/3 py-2 border border-slate-300 rounded-lg font-bold text-slate-600"
                      >
                        ফিরে যান
                      </button>
                      <button
                        type="submit"
                        disabled={forgotLoading}
                        className="w-2/3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm"
                      >
                        {forgotLoading ? 'অনুরোধ হচ্ছে...' : 'ওটিপি কোড পাঠান'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleForgotReset} className="space-y-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">
                        প্রেরিত ৬ ডিজিটের ওটিপি কোড *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={forgotOtp}
                        onChange={(e) => setForgotOtp(e.target.value)}
                        placeholder="যেমন: 123456"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono text-center text-lg tracking-widest"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">
                        নতুন পাসওয়ার্ড (ন্যূনতম ৬ অক্ষর) *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        placeholder="নতুন পাসওয়ার্ড লিখুন..."
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">
                        নতুন পাসওয়ার্ড নিশ্চিত করুন *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={forgotConfirmPassword}
                        onChange={(e) => setForgotConfirmPassword(e.target.value)}
                        placeholder="নতুন পাসওয়ার্ড পুনরায় লিখুন..."
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 text-xs"
                      />
                    </div>

                    <div className="pt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setForgotStep('request')}
                        className="w-1/3 py-2 border border-slate-300 rounded-lg font-bold text-slate-600"
                      >
                        পুনরায় পাঠান
                      </button>
                      <button
                        type="submit"
                        disabled={forgotLoading}
                        className="w-2/3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg shadow-sm"
                      >
                        {forgotLoading ? 'সংরক্ষণ হচ্ছে...' : 'পাসওয়ার্ড রিসেট করুন'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <LogoUploadModal isOpen={showLogoModal} onClose={() => setShowLogoModal(false)} />
    </header>
  );
};
