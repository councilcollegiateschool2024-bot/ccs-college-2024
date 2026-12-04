import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { MainModuleId } from '../data/menuModules';
import {
  ACADEMIC_MANAGEMENT_MENU_ITEMS,
  ESSENTIAL_SETTINGS_MENU_ITEMS,
  OrganizedMenuItem,
} from '../data/organizedMenuItems';
import { MenuRoutePayload } from '../screens/MainMenuScreen';
import { VerticalMenuBox, VerticalMenuItem } from './common/VerticalMenuBox';
import {
  Home,
  Menu as MenuIcon,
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
  Bell,
  CalendarCheck,
  CalendarDays,
  Receipt,
  FileText,
  Clock,
  LogOut,
  QrCode,
  ScanLine,
  ChevronDown,
} from 'lucide-react';

export type ActiveTab =
  | 'dashboard'
  | 'main_menu'
  | 'module_dashboard'
  | 'profile_management'
  | 'attendance_management'
  | 'fee_salary_management'
  | 'exam_results'
  | 'admission_routine'
  | 'calendar_leave'
  | 'backup_restore'
  | 'settings'
  | 'account_management'
  | 'account_security'
  | 'teachers_directory'
  | 'admission'
  | 'attendance'
  | 'teacher_attendance'
  | 'examinations'
  | 'routines'
  | 'promotion'
  | 'fees'
  | 'certificates'
  | 'guardian_portal'
  | 'finance'
  | 'payroll'
  | 'schedule'
  | 'notice_board'
  | 'notices'
  | 'audit'
  | 'flutter_source'
  | 'qr_attendance'
  | 'qr_management'
  | 'notice_permission';

interface NavigationProps {
  activeTab: ActiveTab;
  activeSubTab?: string;
  activeModuleId?: MainModuleId;
  setActiveTab: (tab: ActiveTab) => void;
  onOpenModule?: (moduleId: MainModuleId) => void;
  onNavigateRoute?: (route: MenuRoutePayload) => void;
  isMobileDrawer?: boolean;
  onCloseDrawer?: () => void;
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
  ScanLine,
  CalendarDays,
  Receipt,
  FileText,
  Clock,
};

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  activeSubTab,
  activeModuleId,
  setActiveTab,
  onOpenModule,
  onNavigateRoute,
  isMobileDrawer = false,
  onCloseDrawer,
}) => {
  const { currentRole, isAuthenticated, logoutUser, language, t, pickLang } = useSchool();
  const [settingsExpanded, setSettingsExpanded] = useState(false);

  const visibleAcademicItems = ACADEMIC_MANAGEMENT_MENU_ITEMS.filter((item) =>
    item.allowedRoles.includes(currentRole)
  );
  const visibleSettingsItems = ESSENTIAL_SETTINGS_MENU_ITEMS.filter((item) =>
    item.allowedRoles.includes(currentRole)
  );

  const handleMenuItemClick = (item: OrganizedMenuItem) => {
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
      } else {
        onNavigateRoute({
          tab: item.targetTab,
          subTab: item.targetSubTab,
          category: item.targetCategory,
          moduleId: item.moduleId,
          subOptionLabelBn: item.labelBn,
          subOptionLabelEn: item.labelEn,
        });
      }
    } else if (item.targetTab === 'module_dashboard' && item.moduleId && onOpenModule) {
      onOpenModule(item.moduleId);
    } else {
      setActiveTab(item.targetTab);
    }
    if (onCloseDrawer) onCloseDrawer();
  };

  const resolveActiveItemId = (items: OrganizedMenuItem[]): string | undefined => {
    for (const item of items) {
      if (item.targetTab === 'module_dashboard') {
        if (activeTab === 'module_dashboard' && activeModuleId === item.moduleId) {
          return item.id;
        }
      } else if (item.targetTab === activeTab) {
        if (!item.targetSubTab || item.targetSubTab === activeSubTab) {
          return item.id;
        }
      }
    }
    return undefined;
  };

  const primaryMenuItems: VerticalMenuItem[] = [
    {
      id: 'dashboard',
      label: t('home'),
      icon: Home,
      onClick: () => {
        setActiveTab('dashboard');
        if (onCloseDrawer) onCloseDrawer();
      },
    },
    {
      id: 'attendance',
      label: t('attendance'),
      icon: CalendarCheck,
      onClick: () => {
        setActiveTab('attendance');
        if (onCloseDrawer) onCloseDrawer();
      },
    },
    {
      id: 'notice_board',
      label: t('noticesNav'),
      icon: Megaphone,
      onClick: () => {
        setActiveTab('notice_board');
        if (onCloseDrawer) onCloseDrawer();
      },
    },
    {
      id: 'notices',
      label: t('notificationNav'),
      icon: Bell,
      onClick: () => {
        setActiveTab('notices');
        if (onCloseDrawer) onCloseDrawer();
      },
    },
    {
      id: 'main_menu',
      label: t('menu'),
      icon: MenuIcon,
      onClick: () => {
        setActiveTab('main_menu');
        if (onCloseDrawer) onCloseDrawer();
      },
    },
  ];

  const academicMenuItems: VerticalMenuItem[] = visibleAcademicItems.map((item) => ({
    id: item.id,
    label: language === 'bn' ? item.labelBn : item.labelEn,
    icon: MENU_ICON_MAP[item.iconName] || MenuIcon,
    onClick: () => handleMenuItemClick(item),
  }));

  const settingsMenuItems: VerticalMenuItem[] = visibleSettingsItems.map((item) => ({
    id: item.id,
    label: language === 'bn' ? item.labelBn : item.labelEn,
    icon: MENU_ICON_MAP[item.iconName] || Settings,
    onClick: () => handleMenuItemClick(item),
  }));

  return (
    <nav className={`space-y-3 ${isMobileDrawer ? 'p-1' : 'p-2.5'}`}>
      <VerticalMenuBox
        compact
        items={primaryMenuItems}
        activeId={
          activeTab === 'dashboard' || activeTab === 'guardian_portal'
            ? 'dashboard'
            : activeTab === 'attendance'
            ? 'attendance'
            : activeTab === 'notice_board'
            ? 'notice_board'
            : activeTab === 'notices'
            ? 'notices'
            : activeTab === 'main_menu'
            ? 'main_menu'
            : undefined
        }
      />

      <VerticalMenuBox
        compact
        title={pickLang('সকল শর্টকাট', 'All Shortcuts')}
        items={academicMenuItems}
        activeId={resolveActiveItemId(visibleAcademicItems)}
      />

      {settingsMenuItems.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <button
            type="button"
            onClick={() => setSettingsExpanded((prev) => !prev)}
            aria-expanded={settingsExpanded}
            className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between gap-2 text-xs font-bold text-slate-800 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Settings className="w-3.5 h-3.5 text-emerald-700" />
              <span>{pickLang('সেটিংস ও প্রশাসন', 'Settings & Administration')}</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                settingsExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>
          {settingsExpanded && (
            <div className="p-1.5 border-t border-slate-100">
              <VerticalMenuBox
                compact
                items={settingsMenuItems}
                activeId={resolveActiveItemId(visibleSettingsItems)}
              />
            </div>
          )}
        </div>
      )}

      {isAuthenticated && (
        <button
          type="button"
          onClick={() => logoutUser()}
          className="w-full px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{pickLang('লগআউট', 'Log Out')}</span>
        </button>
      )}
    </nav>
  );
};
