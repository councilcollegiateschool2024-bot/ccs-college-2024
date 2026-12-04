import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { MainModuleId } from '../data/menuModules';
import {
  ACADEMIC_MANAGEMENT_MENU_ITEMS,
  ESSENTIAL_SETTINGS_MENU_ITEMS,
  OrganizedMenuItem,
} from '../data/organizedMenuItems';
import { ActiveTab } from '../components/Navigation';
import { getRoleLabelLocalized } from '../data/translations';
import { localizeDigits } from '../utils/dateUtils';
import { UserAvatar } from '../components/common/UserAvatar';
import { LoginModal } from '../components/auth/LoginModal';
import { CreateAccountModal } from '../components/auth/CreateAccountModal';
import {
  GraduationCap,
  UserPlus,
  UserCheck,
  Award,
  CreditCard,
  Users,
  Database,
  Settings,
  LayoutGrid,
  ShieldCheck,
  MapPin,
  MessageSquare,
  Megaphone,
  ChevronDown,
  ChevronRight,
  LogOut,
  LogIn,
  User,
  QrCode,
  CalendarDays,
  Receipt,
  FileText,
  Clock,
  Globe,
} from 'lucide-react';

export interface MenuRoutePayload {
  tab: ActiveTab;
  subTab?: string;
  category?: string;
  moduleId?: MainModuleId;
  subOptionLabelBn?: string;
  subOptionLabelEn?: string;
}

interface MainMenuScreenProps {
  activeModuleId?: MainModuleId;
  onOpenModule: (moduleId: MainModuleId) => void;
  onNavigateRoute?: (route: MenuRoutePayload) => void;
}

const MENU_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  GraduationCap,
  UserPlus,
  UserCheck,
  Award,
  CreditCard,
  Users,
  Database,
  Settings,
  ShieldCheck,
  MapPin,
  MessageSquare,
  Megaphone,
  QrCode,
  CalendarDays,
  Receipt,
  FileText,
  Clock,
};

const SHORTCUT_ICON_COLORS: Record<string, string> = {
  students_directory: 'bg-emerald-50 text-emerald-700',
  teachers_staff_directory: 'bg-sky-50 text-sky-700',
  online_admission: 'bg-teal-50 text-teal-700',
  admit_card: 'bg-indigo-50 text-indigo-700',
  exam_routine: 'bg-amber-50 text-amber-700',
  exam_routine_results: 'bg-purple-50 text-purple-700',
  fees_receipts: 'bg-emerald-50 text-emerald-800',
  qr_scanner_id: 'bg-cyan-50 text-cyan-700',
  certificates: 'bg-blue-50 text-blue-700',
  leave_management: 'bg-orange-50 text-orange-700',
};

export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  activeModuleId,
  onOpenModule,
  onNavigateRoute,
}) => {
  const {
    currentRole,
    currentUser,
    isAuthenticated,
    logoutUser,
    language,
    setLanguage,
    activeStatusSummary,
    teachers,
    staffMembers,
    students,
    headteacherProfile,
    teacherPhotos,
    admissionApplications,
    pendingRegistrations = [],
    t,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const visibleAcademicItems = ACADEMIC_MANAGEMENT_MENU_ITEMS.filter((item) =>
    item.allowedRoles.includes(currentRole)
  );
  const visibleSettingsItems = ESSENTIAL_SETTINGS_MENU_ITEMS.filter((item) =>
    item.allowedRoles.includes(currentRole)
  );

  // Resolve user avatar photo across Headteacher, Teacher, Staff, or Student directories
  const userPhotoUrl = useMemo(() => {
    if (!isAuthenticated || !currentUser) return undefined;
    if (currentRole === 'headteacher') {
      const raw = headteacherProfile.photoUrl || teacherPhotos['t-1'];
      if (raw && !raw.includes('images.unsplash.com')) return raw;
    }
    const cleanPhone = (val?: string) => (val || '').replace(/\D/g, '').slice(-10);
    const userPhoneTail = cleanPhone(currentUser.mobile);
    const matchedTeacher = teachers.find(
      (tr) =>
        tr.id === currentUser.userId ||
        (userPhoneTail && cleanPhone(tr.mobile || tr.phone) === userPhoneTail)
    );
    if (matchedTeacher?.photoUrl && !matchedTeacher.photoUrl.includes('images.unsplash.com')) {
      return matchedTeacher.photoUrl;
    }
    const matchedStaff = staffMembers.find(
      (st) =>
        st.id === currentUser.userId ||
        (userPhoneTail && cleanPhone(st.mobile) === userPhoneTail)
    );
    if (matchedStaff?.photoUrl) return matchedStaff.photoUrl;
    const matchedStudent = students.find(
      (sd) =>
        sd.id === currentUser.userId ||
        (userPhoneTail && cleanPhone(sd.mobile) === userPhoneTail)
    );
    if (matchedStudent?.photoUrl) return matchedStudent.photoUrl;
    return undefined;
  }, [
    isAuthenticated,
    currentUser,
    currentRole,
    headteacherProfile.photoUrl,
    teacherPhotos,
    teachers,
    staffMembers,
    students,
  ]);

  const handleItemClick = (item: OrganizedMenuItem) => {
    if (item.targetTab === 'module_dashboard' && item.moduleId && !onNavigateRoute) {
      onOpenModule(item.moduleId);
      return;
    }

    if (onNavigateRoute) {
      if (
        item.id === 'exam_routine_results' &&
        (currentRole === 'student' || currentRole === 'guardian')
      ) {
        onNavigateRoute({
          tab: 'examinations',
          subTab: 'merit',
          moduleId: 'exam_results',
          subOptionLabelBn: item.labelBn,
          subOptionLabelEn: item.labelEn,
        });
        return;
      }

      onNavigateRoute({
        tab: item.targetTab,
        subTab: item.targetSubTab,
        category: item.targetCategory,
        moduleId: item.moduleId,
        subOptionLabelBn: item.labelBn,
        subOptionLabelEn: item.labelEn,
      });
      return;
    }

    if (item.moduleId) {
      onOpenModule(item.moduleId);
    }
  };

  const handleOpenProfileEditor = () => {
    if (!isAuthenticated) {
      setShowLoginModal(true);
      return;
    }
    if (onNavigateRoute) {
      onNavigateRoute({
        tab: 'settings',
        subTab: 'my_profile',
        moduleId: 'settings_security',
        subOptionLabelBn: 'আমার প্রোফাইল ও নিরাপত্তা',
        subOptionLabelEn: 'My Profile & Security',
      });
    }
  };

  const getShortcutSubtitle = (item: OrganizedMenuItem): string => {
    if (item.id === 'fees_receipts') {
      if (currentRole === 'admin') {
        return pickLang('রসিদ ও বকেয়া (শুধুমাত্র দেখা)', 'Admin Read-Only Receipts View');
      }
      if (currentRole === 'headteacher') {
        return pickLang('ফি আদায় ও মানি রসিদ তৈরি', 'Fee Collection & Money Receipts');
      }
      return pickLang('ফি ও রসিদের তালিকা দেখুন', 'Fee History & Receipts');
    }
    return language === 'bn' ? item.subtitleBn : item.subtitleEn;
  };

  const getItemMetaCount = (item: OrganizedMenuItem): string | null => {
    switch (item.id) {
      case 'students_directory':
        return formatNumLoc(activeStatusSummary.activeStudents);
      case 'teachers_staff_directory': {
        const activeStaffCount = staffMembers.filter(
          (st) => !(st as any).accountDeleted && st.status !== 'deleted'
        ).length;
        const totalPersonnel =
          activeStatusSummary.activeTeachingFacultyTotal + activeStaffCount;
        return formatNumLoc(totalPersonnel);
      }
      case 'online_admission': {
        const pendingApps = admissionApplications.filter((a) => a.status === 'pending').length;
        return pendingApps > 0
          ? pickLang(`${formatNumLoc(pendingApps)} নতুন`, `${pendingApps} new`)
          : null;
      }
      case 'role_account_control': {
        const pendingUsers = pendingRegistrations.filter((r) => r.status === 'pending').length;
        return pendingUsers > 0
          ? pickLang(`${formatNumLoc(pendingUsers)} আবেদন`, `${pendingUsers} pending`)
          : null;
      }
      default:
        return null;
    }
  };

  const renderShortcutCard = (item: OrganizedMenuItem) => {
    const Icon = MENU_ICON_MAP[item.iconName] || LayoutGrid;
    const label = language === 'bn' ? item.labelBn : item.labelEn;
    const subtitle = getShortcutSubtitle(item);
    const metaLabel = getItemMetaCount(item);
    const iconColor = SHORTCUT_ICON_COLORS[item.id] || 'bg-emerald-50 text-emerald-800';
    const isSelected = Boolean(
      activeModuleId && item.moduleId === activeModuleId && item.targetTab === 'module_dashboard'
    );

    return (
      <button
        key={item.id}
        type="button"
        data-testid={`menu-item-${item.id}`}
        onClick={() => handleItemClick(item)}
        className={`group bg-white rounded-2xl border p-3.5 sm:p-4 text-left transition-colors duration-150 flex flex-col justify-between gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
          isSelected
            ? 'border-emerald-700 bg-emerald-50/40 shadow-sm'
            : 'border-slate-200 hover:border-emerald-700/60 hover:bg-slate-50/60 shadow-xs'
        }`}
      >
        <div className="flex items-start justify-between gap-2 w-full">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${iconColor} group-hover:bg-emerald-900 group-hover:text-amber-300`}
          >
            <Icon className="w-5 h-5" />
          </div>
          {metaLabel && (
            <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md whitespace-nowrap">
              {metaLabel}
            </span>
          )}
        </div>

        <div className="min-w-0 space-y-1">
          <div className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-emerald-950 leading-snug whitespace-normal break-words">
            {label}
          </div>
          <p className="text-[11px] sm:text-xs text-slate-600 leading-snug whitespace-normal break-words">
            {subtitle}
          </p>
        </div>
      </button>
    );
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-8" data-testid="main-menu-screen">
      {/* 1. Facebook-Style Top Profile Card */}
      <section
        aria-label={pickLang('প্রোফাইল কার্ড', 'Profile Card')}
        className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          {isAuthenticated && currentUser ? (
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <UserAvatar
                type={currentRole === 'student' || currentRole === 'guardian' ? 'student' : currentRole === 'staff' ? 'staff' : 'teacher'}
                name={currentUser.name}
                photoUrl={userPhotoUrl}
                size="lg"
                shape="circle"
                className="ring-2 ring-emerald-700/20 flex-shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug whitespace-normal break-words">
                  {currentUser.name}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">
                    {getRoleLabelLocalized(currentRole, language)}
                  </span>
                  {currentUser.mobile && (
                    <span className="text-xs font-mono text-slate-500">
                      {localizeDigits(currentUser.mobile, language)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center flex-shrink-0">
                <User className="w-7 h-7" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-base font-extrabold text-slate-900">
                  {pickLang('অতিথি ব্যবহারকারী', 'Guest User')}
                </div>
                <p className="text-xs text-slate-600 mt-0.5 whitespace-normal break-words">
                  {pickLang(
                    'আপনার অ্যাকাউন্টে প্রবেশ করতে নিচে লগইন করুন।',
                    'Sign in below to access your profile and features.'
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Compact Language Switcher for All Users */}
          <button
            type="button"
            data-testid="menu-language-toggle"
            onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
            title={pickLang('ভাষা পরিবর্তন করুন', 'Switch Language')}
            className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-700" />
            <span>{language === 'bn' ? 'EN' : 'বাংলা'}</span>
          </button>
        </div>

        <button
          type="button"
          data-testid="menu-view-profile-btn"
          onClick={handleOpenProfileEditor}
          className="w-full min-h-[42px] px-4 py-2 bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-950 border border-slate-200 hover:border-emerald-300 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-between transition-colors cursor-pointer"
        >
          <span>
            {isAuthenticated
              ? pickLang('প্রোফাইল দেখুন ও সম্পাদনা করুন', 'View & Edit Profile')
              : pickLang('অ্যাকাউন্টে সাইন ইন করুন', 'Sign In to Profile')}
          </span>
          <ChevronRight className="w-4 h-4 text-slate-500" />
        </button>
      </section>

      {/* 2. Facebook-Style 2-Column Shortcut Grid ("All Shortcuts") */}
      <section aria-label={pickLang('সকল শর্টকাট', 'All Shortcuts')} className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
            {pickLang('সকল শর্টকাট', 'All Shortcuts')}
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {formatNumLoc(visibleAcademicItems.length)} {t('itemUnit')}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
          {visibleAcademicItems.map(renderShortcutCard)}
        </div>
      </section>

      {/* 3. Collapsible "Settings & Administration" Accordion (Collapsed by Default) */}
      {visibleSettingsItems.length > 0 && (
        <section
          aria-label={pickLang('সেটিংস ও প্রশাসন', 'Settings & Administration')}
          className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
        >
          <button
            type="button"
            data-testid="menu-settings-accordion-btn"
            aria-expanded={isSettingsOpen}
            onClick={() => setIsSettingsOpen((prev) => !prev)}
            className="w-full min-h-[52px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
                <Settings className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-extrabold text-slate-900 whitespace-normal break-words">
                  {pickLang('সেটিংস ও প্রশাসন', 'Settings & Administration')}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-500 whitespace-normal break-words">
                  {pickLang(
                    'অ্যাকাউন্ট নিয়ন্ত্রণ, জিপিএস লোকেশন, এসএমএস ও ব্যাকআপ',
                    'Role control, 1000m GPS, school settings, SMSGat & backup'
                  )}
                </div>
              </div>
            </div>

            <ChevronDown
              className={`w-5 h-5 text-slate-500 flex-shrink-0 transition-transform duration-200 ${
                isSettingsOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isSettingsOpen && (
            <div
              data-testid="menu-settings-accordion-panel"
              className="px-3.5 sm:px-4 pb-4 pt-2 border-t border-slate-100 bg-slate-50/60 space-y-2"
            >
              {visibleSettingsItems.map((item) => {
                const Icon = MENU_ICON_MAP[item.iconName] || Settings;
                const label = language === 'bn' ? item.labelBn : item.labelEn;
                const subtitle = language === 'bn' ? item.subtitleBn : item.subtitleEn;
                const metaLabel = getItemMetaCount(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`menu-item-${item.id}`}
                    onClick={() => handleItemClick(item)}
                    className="w-full bg-white hover:bg-emerald-50/50 border border-slate-200 hover:border-emerald-300 rounded-xl p-3 sm:p-3.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-slate-900 whitespace-normal break-words">
                            {label}
                          </span>
                          {metaLabel && (
                            <span className="text-[10px] font-mono tabular-nums font-bold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded">
                              {metaLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] sm:text-xs text-slate-600 leading-snug whitespace-normal break-words">
                          {subtitle}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 4. Bottom Action Button — Log Out or Log In / Register */}
      <div className="pt-1">
        {isAuthenticated ? (
          <button
            type="button"
            data-testid="menu-logout-btn"
            disabled={isLoggingOut}
            onClick={async () => {
              setIsLoggingOut(true);
              try {
                await logoutUser();
              } finally {
                setIsLoggingOut(false);
              }
            }}
            className="w-full min-h-[46px] px-5 py-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-2xl text-sm font-bold flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            <span>
              {isLoggingOut
                ? pickLang('লগআউট হচ্ছে...', 'Logging out...')
                : pickLang('লগআউট করুন', 'Log Out')}
            </span>
          </button>
        ) : (
          <button
            type="button"
            data-testid="menu-login-register-btn"
            onClick={() => setShowLoginModal(true)}
            className="w-full min-h-[46px] px-5 py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-2xl text-sm font-bold flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4 text-amber-300 flex-shrink-0" />
            <span>{pickLang('লগইন / নিবন্ধন', 'Log In / Register')}</span>
          </button>
        )}
      </div>

      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onSwitchToCreateAccount={() => {
          setShowLoginModal(false);
          setShowCreateModal(true);
        }}
        onLoginSuccess={() => {
          setShowLoginModal(false);
        }}
      />

      <CreateAccountModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSwitchToLogin={() => {
          setShowCreateModal(false);
          setShowLoginModal(true);
        }}
      />
    </div>
  );
};
