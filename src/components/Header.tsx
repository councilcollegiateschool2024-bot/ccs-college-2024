import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { OfficialLogo } from './OfficialLogo';
import { ActiveTab } from './Navigation';
import { MenuRoutePayload } from '../screens/MainMenuScreen';
import { GlobalSearchModal } from './common/GlobalSearchModal';
import {
  Bell,
  CalendarCheck,
  Megaphone,
  Menu as MenuIcon,
  Search,
} from 'lucide-react';

interface HeaderProps {
  activeTab?: ActiveTab;
  onNavigate?: (tab: ActiveTab) => void;
  onNavigateRoute?: (route: MenuRoutePayload) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab = 'dashboard',
  onNavigate,
  onNavigateRoute,
}) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const {
    schoolInfo,
    language,
    currentRole,
    unreadNoticesCount,
    notificationSettings,
    t,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const effectiveUnreadBadge =
    notificationSettings?.showUnreadBadge === false ? 0 : unreadNoticesCount;

  const isDashboardActive =
    activeTab === 'dashboard' ||
    (currentRole === 'guardian' && activeTab === 'guardian_portal');
  const isAttendanceActive =
    activeTab === 'attendance' ||
    activeTab === 'qr_attendance' ||
    activeTab === 'attendance_management' ||
    activeTab === 'teacher_attendance';
  const isNoticeBoardActive =
    activeTab === 'notice_board' || activeTab === 'notice_permission';
  const isNotificationsActive = activeTab === 'notices';
  const isMenuActive =
    !isDashboardActive &&
    !isAttendanceActive &&
    !isNoticeBoardActive &&
    !isNotificationsActive;

  const topNavItems: Array<{
    id: ActiveTab;
    label: string;
    icon?: React.ComponentType<{ className?: string }>;
    useSchoolLogo?: boolean;
    isActive: boolean;
    badge?: number;
  }> = [
    {
      id: 'dashboard',
      label: t('home'),
      useSchoolLogo: true,
      isActive: isDashboardActive,
    },
    {
      id: 'attendance',
      label: t('attendance'),
      icon: CalendarCheck,
      isActive: isAttendanceActive,
    },
    {
      id: 'notice_board',
      label: t('noticesNav'),
      icon: Megaphone,
      isActive: isNoticeBoardActive,
    },
    {
      id: 'notices',
      label: t('notificationNav'),
      icon: Bell,
      isActive: isNotificationsActive,
      badge: effectiveUnreadBadge,
    },
    {
      id: 'main_menu',
      label: t('menu'),
      icon: MenuIcon,
      isActive: isMenuActive,
    },
  ];

  const schoolDisplayName =
    language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish;

  return (
    <header className="bg-emerald-900 text-white sticky top-0 z-40 shadow-md no-print border-b border-emerald-800 w-full max-w-full overflow-x-hidden pt-[env(safe-area-inset-top)]">
      {/* Clean Facebook-Style Top Header Bar — School Logo & Title Left, Global Search Right */}
      <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between py-2 min-h-[52px] gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate?.('dashboard')}
            className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 text-left cursor-pointer group overflow-hidden"
          >
            <OfficialLogo size={36} className="flex-shrink-0" />
            <span
              data-testid="header-school-name"
              className="font-bold text-[13px] sm:text-base md:text-lg leading-tight tracking-tight text-white group-hover:text-amber-200 transition-colors break-words line-clamp-2 min-w-0"
            >
              {schoolDisplayName}
            </span>
          </button>

          <button
            type="button"
            data-testid="global-search-trigger"
            onClick={() => setIsSearchOpen(true)}
            aria-label={pickLang('দ্রুত অনুসন্ধান', 'Global Search')}
            title={pickLang(
              'মোবাইল, নাম, শ্রেণি বা অভিভাবক খুঁজুন',
              'Search by mobile, name, class, or guardian'
            )}
            className="w-10 h-10 sm:w-auto sm:min-w-[40px] sm:px-3 rounded-full sm:rounded-xl bg-emerald-800/85 hover:bg-amber-400 text-amber-300 hover:text-slate-950 border border-emerald-700/80 flex items-center justify-center gap-1.5 transition-colors flex-shrink-0 cursor-pointer shadow-xs"
          >
            <Search className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            <span className="hidden md:inline text-xs font-bold">
              {pickLang('খুঁজুন', 'Search')}
            </span>
          </button>
        </div>
      </div>

      {/* Clean Facebook-Style 5-Tab Navigation Bar */}
      <nav
        aria-label={pickLang('প্রধান নেভিগেশন বার', 'Primary 5-Tab Navigation')}
        className="bg-emerald-950/95 border-t border-emerald-800/80 w-full max-w-full overflow-x-hidden"
      >
        <div className="max-w-[1440px] w-full mx-auto px-1 sm:px-6 lg:px-8">
          <div className="grid grid-cols-5 sm:flex sm:items-center sm:justify-start gap-0.5 sm:gap-2 py-1">
            {topNavItems.map((item) => {
              const Icon = item.icon;
              const badgeVal = item.badge && item.badge > 0 ? item.badge : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate?.(item.id)}
                  data-testid={`top-nav-${item.id}`}
                  aria-current={item.isActive ? 'page' : undefined}
                  className={`relative min-w-0 min-h-[42px] px-0.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer overflow-hidden sm:overflow-visible ${
                    item.isActive
                      ? 'bg-amber-400 text-slate-950 shadow-xs font-extrabold'
                      : 'text-emerald-100 hover:bg-emerald-800/80 hover:text-white'
                  }`}
                >
                  <div className="relative flex items-center justify-center flex-shrink-0">
                    {item.useSchoolLogo ? (
                      <OfficialLogo size={18} className="pointer-events-none" />
                    ) : Icon ? (
                      <Icon
                        className={`w-4 h-4 ${
                          item.isActive ? 'text-slate-950' : 'text-amber-300'
                        }`}
                      />
                    ) : null}
                    {badgeVal > 0 && (
                      <span
                        data-testid={`top-nav-badge-${item.id}`}
                        className="sm:hidden absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] bg-rose-500 text-white text-[9px] font-black font-mono tabular-nums rounded-full flex items-center justify-center px-1 shadow-xs"
                      >
                        {formatNumLoc(badgeVal)}
                      </span>
                    )}
                  </div>
                  <span className="leading-tight tracking-tight truncate max-w-full px-0.5 sm:px-0 sm:max-w-none">{item.label}</span>
                  {badgeVal > 0 && (
                    <span
                      data-testid={`top-nav-badge-desktop-${item.id}`}
                      className="hidden sm:inline-flex min-w-[18px] h-[18px] bg-rose-500 text-white text-[10px] font-black font-mono tabular-nums rounded-full items-center justify-center px-1 shadow-xs"
                    >
                      {formatNumLoc(badgeVal)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigateRoute={onNavigateRoute}
      />
    </header>
  );
};
