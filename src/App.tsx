import React, { useState, useEffect, useRef, useCallback } from 'react';
import { SchoolProvider, useSchool } from './context/SchoolContext';
import { Header } from './components/Header';
import { Navigation, ActiveTab } from './components/Navigation';
import { DashboardScreen } from './screens/DashboardScreen';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { ModuleDashboardScreen } from './screens/ModuleDashboardScreen';
import {
  NoticePermissionPage,
  NoticePermissionRequest,
} from './components/notices/NoticePermissionPage';
import {
  getModuleByTargetTab,
  MainModuleId,
  ModuleSubOption,
} from './data/menuModules';

// Main Unified Screens
import { ProfileManagementScreen } from './screens/ProfileManagementScreen';
import { AttendanceManagementScreen } from './screens/AttendanceManagementScreen';
import { FeeSalaryManagementScreen } from './screens/FeeSalaryManagementScreen';
import { ExamResultsScreen } from './screens/ExamResultsScreen';
import { AdmissionRoutineScreen } from './screens/AdmissionRoutineScreen';
import { CalendarLeaveScreen } from './screens/CalendarLeaveScreen';
import { BackupRestoreScreen } from './screens/BackupRestoreScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { AccountManagementScreen } from './screens/AccountManagementScreen';

// Sub & Direct Screens
import { AdmissionScreen } from './screens/AdmissionScreen';
import { TeacherDirectoryScreen } from './screens/TeacherDirectoryScreen';
import { AttendanceScreen } from './screens/AttendanceScreen';
import { TeacherAttendanceScreen } from './screens/TeacherAttendanceScreen';
import { ExaminationsScreen } from './screens/ExaminationsScreen';
import { PromotionScreen } from './screens/PromotionScreen';
import { FeeCollectionScreen } from './screens/FeeCollectionScreen';
import { PayrollScreen } from './screens/PayrollScreen';
import { RoutinesScreen } from './screens/RoutinesScreen';
import { FinanceScreen } from './screens/FinanceScreen';
import { ScheduleSettingsScreen } from './screens/ScheduleSettingsScreen';
import { NoticesScreen } from './screens/NoticesScreen';
import { AuditLogsScreen } from './screens/AuditLogsScreen';
import { FlutterSourceScreen } from './screens/FlutterSourceScreen';
import { CertificatesScreen } from './screens/CertificatesScreen';
import { GuardianPortalScreen } from './screens/GuardianPortalScreen';
import { AccountSecurityScreen } from './screens/AccountSecurityScreen';
import { QRScanAttendanceScreen } from './screens/QRScanAttendanceScreen';
import { QRCodeManagementScreen } from './screens/QRCodeManagementScreen';
import { OfflineBanner } from './components/pwa/OfflineBanner';
import { LoginPage } from './components/auth/LoginPage';
import { OfficialLogo } from './components/OfficialLogo';
import { RefreshCw } from 'lucide-react';

interface NavRoute {
  tab: ActiveTab;
  subTab?: string;
  category?: string;
  noticeId?: string;
  moduleId?: MainModuleId;
  subOptionId?: string;
  subOptionLabelBn?: string;
  subOptionLabelEn?: string;
}

const MainLayout: React.FC = () => {
  const {
    currentRole,
    isAuthenticated,
    isAuthChecking,
    lastAuthTransition,
    language,
    schoolInfo,
    publishNotice,
    authorizeNoticeDirective,
    t,
    pickLang,
    formatNumLoc,
  } = useSchool();
  const [activeRoute, setActiveRoute] = useState<NavRoute>(() => {
    if (currentRole === 'guardian') {
      return { tab: 'guardian_portal' };
    }
    return { tab: 'dashboard' };
  });
  const [navHistory, setNavHistory] = useState<NavRoute[]>([]);
  const [lastModuleId, setLastModuleId] = useState<MainModuleId | undefined>(undefined);
  const [lastSubOptionId, setLastSubOptionId] = useState<string | undefined>(undefined);

  // Notice Permission Confirmation Page State
  const [pendingNoticePermission, setPendingNoticePermission] = useState<NoticePermissionRequest | null>(null);
  const [noticeFeedback, setNoticeFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [authorizedNoticeIds, setAuthorizedNoticeIds] = useState<string[]>([]);
  const [authorizedPrintNoticeId, setAuthorizedPrintNoticeId] = useState<string | null>(null);

  const navHistoryRef = useRef<NavRoute[]>([]);
  navHistoryRef.current = navHistory;
  const activeRouteRef = useRef<NavRoute>(activeRoute);
  activeRouteRef.current = activeRoute;

  const pushBrowserHistoryMarker = () => {
    try {
      if (typeof window !== 'undefined' && window.history?.pushState) {
        window.history.pushState({ ccsNav: Date.now() }, '');
      }
    } catch {
      // ignore sandbox history restriction
    }
  };

  useEffect(() => {
    if (!lastAuthTransition) return;
    setNavHistory([]);
    setPendingNoticePermission(null);
    setNoticeFeedback(null);
    if (lastAuthTransition.type === 'login') {
      if (lastAuthTransition.role === 'guardian') {
        setActiveRoute({ tab: 'guardian_portal' });
      } else {
        setActiveRoute({ tab: 'dashboard' });
      }
      try {
        window.history.replaceState({ ccsAuth: 'authenticated' }, '', window.location.pathname);
      } catch {}
    } else if (lastAuthTransition.type === 'logout') {
      setActiveRoute({ tab: 'dashboard' });
      try {
        window.history.replaceState({ ccsAuth: 'login' }, '', window.location.pathname);
      } catch {}
    }
  }, [lastAuthTransition?.nonce]);

  const activeTab = activeRoute.tab;

  const navigateTo = (next: NavRoute) => {
    if (next.moduleId) setLastModuleId(next.moduleId);
    if (next.subOptionId) setLastSubOptionId(next.subOptionId);
    setActiveRoute((prev) => {
      if (
        prev.tab === next.tab &&
        prev.subTab === next.subTab &&
        prev.category === next.category &&
        prev.noticeId === next.noticeId &&
        prev.moduleId === next.moduleId &&
        next.tab !== 'notice_permission'
      ) {
        return prev;
      }
      setNavHistory((hist) => [...hist.slice(-19), prev]);
      pushBrowserHistoryMarker();
      return next;
    });
  };

  const handleOpenNoticeDetail = (noticeId?: string) => {
    navigateTo({
      tab: 'notice_board',
      noticeId,
      moduleId: 'notice_notifications',
    });
  };

  const handleSetActiveTab = (tab: ActiveTab) => {
    if (tab === 'dashboard') {
      if (activeRoute.tab === 'dashboard' || (currentRole === 'guardian' && activeRoute.tab === 'guardian_portal')) {
        return;
      }
      navigateTo(currentRole === 'guardian' ? { tab: 'guardian_portal' } : { tab: 'dashboard' });
      return;
    }
    if (tab === 'main_menu') {
      navigateTo({ tab: 'main_menu' });
      return;
    }
    const inferredMod = getModuleByTargetTab(tab);
    navigateTo({ tab, moduleId: inferredMod?.id });
  };

  const handleOpenModule = (moduleId: MainModuleId) => {
    setLastModuleId(moduleId);
    navigateTo({ tab: 'module_dashboard', moduleId });
  };

  const handleOpenSubOption = (subOption: ModuleSubOption) => {
    setLastSubOptionId(subOption.id);
    navigateTo({
      tab: subOption.targetTab,
      subTab: subOption.targetSubTab,
      category: subOption.targetCategory,
      moduleId: activeRoute.moduleId,
      subOptionId: subOption.id,
      subOptionLabelBn: subOption.labelBn,
      subOptionLabelEn: subOption.labelEn,
    });
  };

  const handleGoBack = useCallback(() => {
    const hist = navHistoryRef.current;
    const current = activeRouteRef.current;
    if (hist.length > 0) {
      const previous = hist[hist.length - 1];
      setNavHistory(hist.slice(0, -1));
      setActiveRoute(previous);
      return;
    }
    if (current.tab !== 'dashboard' && current.tab !== 'main_menu' && current.moduleId) {
      setActiveRoute({ tab: 'module_dashboard', moduleId: current.moduleId });
      return;
    }
    if (current.tab === 'module_dashboard') {
      setActiveRoute({ tab: 'main_menu' });
      return;
    }
    setActiveRoute(currentRole === 'guardian' ? { tab: 'guardian_portal' } : { tab: 'dashboard' });
  }, [currentRole]);

  useEffect(() => {
    const onPopState = () => {
      if (!isAuthenticated) {
        setNavHistory([]);
        try {
          window.history.replaceState({ ccsAuth: 'login' }, '', window.location.pathname);
        } catch {}
        return;
      }
      if (navHistoryRef.current.length > 0 || activeRouteRef.current.tab !== 'dashboard') {
        handleGoBack();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [handleGoBack, isAuthenticated]);

  const handleOpenNoticePermission = (req: NoticePermissionRequest) => {
    setPendingNoticePermission(req);
    navigateTo({
      tab: 'notice_permission',
      moduleId: 'notice_notifications',
      subOptionLabelBn: 'নোটিশ অনুমোদন ও যাচাইকরণ',
      subOptionLabelEn: 'Notice Permission Confirmation',
    });
  };

  const handleAllowNoticePermission = async (
    req: NoticePermissionRequest
  ): Promise<{ success: boolean; message: string }> => {
    if (req.actionType === 'publish_notice' || req.actionType === 'broadcast_urgent') {
      const res = await publishNotice({
        titleBangla: req.titleBangla,
        titleEnglish: req.titleEnglish,
        contentBangla: req.contentBangla,
        contentEnglish: req.contentEnglish,
        date: req.date,
        targetAudience: req.targetAudience,
        isUrgent: req.isUrgent,
        authorName: req.authorName,
        sendSms: req.sendSms,
      });

      if (!res.success) {
        return { success: false, message: res.message };
      }

      if (res.notice?.id) {
        setAuthorizedNoticeIds((prev) => Array.from(new Set([...prev, res.notice!.id])));
      }
      const smsNote =
        res.smsDeliverySummary && res.smsDeliverySummary.sentCount > 0
          ? ` (SMSGat: ${res.smsDeliverySummary.sentCount} SMS sent)`
          : '';
      setNoticeFeedback({ text: `${res.message}${smsNote}`, isError: false });
      setPendingNoticePermission(null);
      if (activeRouteRef.current.tab === 'notice_permission') {
        setActiveRoute({ tab: 'notice_board', moduleId: 'notice_notifications' });
      }
      return { success: true, message: `${res.message}${smsNote}` };
    }

    const dirRes = authorizeNoticeDirective({
      noticeId: req.noticeId,
      titleBangla: req.titleBangla || req.titleEnglish,
      actionType: req.actionType,
    });

    if (req.noticeId) {
      setAuthorizedNoticeIds((prev) => Array.from(new Set([...prev, req.noticeId!])));
    }
    if (req.actionType === 'print_notice' && req.noticeId) {
      setAuthorizedPrintNoticeId(req.noticeId);
    }

    setNoticeFeedback({ text: dirRes.message, isError: false });
    setPendingNoticePermission(null);
    if (req.actionType === 'print_notice') {
      setActiveRoute({ tab: 'notice_board', moduleId: 'notice_notifications' });
    } else {
      handleGoBack();
    }
    return dirRes;
  };

  const handleCancelNoticePermission = () => {
    setPendingNoticePermission(null);
    handleGoBack();
  };

  const renderScreen = () => {
    const sub = activeRoute.subTab;
    const cat = activeRoute.category;
    const isAdminOrHead = currentRole === 'headteacher' || currentRole === 'admin';
    const canViewReceiptsTab = ['headteacher', 'admin', 'student', 'guardian'].includes(currentRole);

    switch (activeRoute.tab) {
      case 'dashboard':
        return (
          <DashboardScreen
            setActiveTab={handleSetActiveTab}
            onOpenNoticePermission={handleOpenNoticePermission}
            onOpenNoticeDetail={handleOpenNoticeDetail}
          />
        );

      case 'main_menu':
        return (
          <MainMenuScreen
            activeModuleId={activeRoute.moduleId || lastModuleId}
            onOpenModule={handleOpenModule}
            onNavigateRoute={navigateTo}
          />
        );

      case 'module_dashboard':
        return (
          <ModuleDashboardScreen
            moduleId={activeRoute.moduleId || 'student_management'}
            activeSubOptionId={activeRoute.subOptionId || lastSubOptionId}
            onOpenSubOption={handleOpenSubOption}
            onBack={handleGoBack}
          />
        );

      case 'notice_permission':
        return (
          <NoticePermissionPage
            request={pendingNoticePermission}
            onAllow={handleAllowNoticePermission}
            onCancel={handleCancelNoticePermission}
          />
        );

      case 'profile_management':
        return (
          <ProfileManagementScreen
            initialHeadTab={sub as any}
            initialCategory={cat as any}
            onBack={handleGoBack}
          />
        );

      case 'attendance_management':
        return (
          <AttendanceManagementScreen
            initialTab={sub as any}
            onBack={handleGoBack}
          />
        );

      case 'fee_salary_management':
        if (!isAdminOrHead) {
          return (
            <DashboardScreen
              setActiveTab={handleSetActiveTab}
              onOpenNoticePermission={handleOpenNoticePermission}
              onOpenNoticeDetail={handleOpenNoticeDetail}
            />
          );
        }
        return (
          <FeeSalaryManagementScreen
            initialTab={sub as any}
            onBack={handleGoBack}
          />
        );

      case 'exam_results':
        return (
          <ExamResultsScreen
            initialTab={sub as any}
            onBack={handleGoBack}
          />
        );

      case 'admission_routine':
        return <AdmissionRoutineScreen onBack={handleGoBack} />;

      case 'calendar_leave':
        return (
          <CalendarLeaveScreen
            initialTab={sub as any}
            onBack={handleGoBack}
          />
        );

      case 'backup_restore':
        if (!isAdminOrHead) {
          return (
            <DashboardScreen
              setActiveTab={handleSetActiveTab}
              onOpenNoticePermission={handleOpenNoticePermission}
              onOpenNoticeDetail={handleOpenNoticeDetail}
            />
          );
        }
        return (
          <BackupRestoreScreen
            initialTab={sub as any}
            onBack={handleGoBack}
          />
        );

      case 'settings':
        return (
          <SettingsScreen
            initialTab={sub as any}
            onBack={handleGoBack}
          />
        );

      case 'account_management':
        if (!isAdminOrHead) {
          return (
            <DashboardScreen
              setActiveTab={handleSetActiveTab}
              onOpenNoticePermission={handleOpenNoticePermission}
              onOpenNoticeDetail={handleOpenNoticeDetail}
            />
          );
        }
        return (
          <AccountManagementScreen
            initialTab={sub as any}
            onBack={handleGoBack}
          />
        );

      case 'account_security':
        return (
          <AccountSecurityScreen
            initialTab={sub as any}
            onBack={handleGoBack}
          />
        );

      case 'teachers_directory':
        return <TeacherDirectoryScreen onBack={handleGoBack} />;

      case 'admission':
        return <AdmissionScreen initialTab={sub as any} onBack={handleGoBack} />;

      case 'attendance':
        return (
          <AttendanceScreen
            initialTab={sub as any}
            onBack={handleGoBack}
            onOpenAttendanceSettings={() =>
              navigateTo({
                tab: 'settings',
                subTab: 'attendance_settings',
                moduleId: 'attendance_management',
                subOptionLabelBn: 'হাজিরা ও ক্যাম্পাস লোকেশন সেটিংস',
                subOptionLabelEn: 'Attendance & Campus Location Settings',
              })
            }
          />
        );

      case 'teacher_attendance':
        return <TeacherAttendanceScreen onBack={handleGoBack} />;

      case 'examinations':
        return <ExaminationsScreen initialTab={sub as any} onBack={handleGoBack} />;

      case 'routines':
        return <RoutinesScreen initialTab={sub as any} onBack={handleGoBack} />;

      case 'promotion':
        return <PromotionScreen onBack={handleGoBack} />;

      case 'fees':
        if (!canViewReceiptsTab) {
          return (
            <DashboardScreen
              setActiveTab={handleSetActiveTab}
              onOpenNoticePermission={handleOpenNoticePermission}
              onOpenNoticeDetail={handleOpenNoticeDetail}
            />
          );
        }
        return <FeeCollectionScreen initialTab={sub as any} onBack={handleGoBack} />;

      case 'certificates':
        return <CertificatesScreen onBack={handleGoBack} />;

      case 'guardian_portal':
        return (
          <GuardianPortalScreen
            onOpenNoticeDetail={handleOpenNoticeDetail}
          />
        );

      case 'finance':
        if (currentRole !== 'headteacher') {
          return (
            <DashboardScreen
              setActiveTab={handleSetActiveTab}
              onOpenNoticePermission={handleOpenNoticePermission}
              onOpenNoticeDetail={handleOpenNoticeDetail}
            />
          );
        }
        return <FinanceScreen initialTab={sub as any} onBack={handleGoBack} />;

      case 'payroll':
        if (currentRole !== 'headteacher') {
          return (
            <DashboardScreen
              setActiveTab={handleSetActiveTab}
              onOpenNoticePermission={handleOpenNoticePermission}
              onOpenNoticeDetail={handleOpenNoticeDetail}
            />
          );
        }
        return <PayrollScreen initialTab={sub as any} onBack={handleGoBack} />;

      case 'schedule':
        return <ScheduleSettingsScreen onBack={handleGoBack} />;

      case 'notice_board':
        return (
          <NoticesScreen
            mode="board"
            onBack={handleGoBack}
            onRequestNoticePermission={handleOpenNoticePermission}
            noticeFeedback={noticeFeedback}
            onClearNoticeFeedback={() => setNoticeFeedback(null)}
            authorizedNoticeIds={authorizedNoticeIds}
            authorizedPrintNoticeId={authorizedPrintNoticeId}
            onClearAuthorizedPrintNotice={() => setAuthorizedPrintNoticeId(null)}
            initialNoticeId={activeRoute.noticeId}
            onClearInitialNoticeId={() =>
              setActiveRoute((prev) => (prev.noticeId ? { ...prev, noticeId: undefined } : prev))
            }
          />
        );

      case 'notices':
        return (
          <NoticesScreen
            mode="notifications"
            onBack={handleGoBack}
            onRequestNoticePermission={handleOpenNoticePermission}
            noticeFeedback={noticeFeedback}
            onClearNoticeFeedback={() => setNoticeFeedback(null)}
            authorizedNoticeIds={authorizedNoticeIds}
            authorizedPrintNoticeId={authorizedPrintNoticeId}
            onClearAuthorizedPrintNotice={() => setAuthorizedPrintNoticeId(null)}
            initialNoticeId={activeRoute.noticeId}
            onClearInitialNoticeId={() =>
              setActiveRoute((prev) => (prev.noticeId ? { ...prev, noticeId: undefined } : prev))
            }
          />
        );

      case 'audit':
        return <AuditLogsScreen onBack={handleGoBack} />;

      case 'flutter_source':
        return <FlutterSourceScreen onBack={handleGoBack} />;

      case 'qr_attendance':
        return (
          <QRScanAttendanceScreen
            onBack={handleGoBack}
            onOpenQRManagement={() => navigateTo({ tab: 'qr_management', moduleId: 'attendance_management' })}
          />
        );

      case 'qr_management':
        return (
          <QRCodeManagementScreen
            onBack={handleGoBack}
            onOpenQRScanner={() => navigateTo({ tab: 'qr_attendance', moduleId: 'attendance_management' })}
          />
        );

      default:
        return (
          <DashboardScreen
            setActiveTab={handleSetActiveTab}
            onOpenNoticePermission={handleOpenNoticePermission}
            onOpenNoticeDetail={handleOpenNoticeDetail}
          />
        );
    }
  };

  if (isAuthChecking) {
    return (
      <div
        data-testid="auth-verifying-screen"
        className="min-h-screen w-full max-w-full overflow-x-hidden pt-[env(safe-area-inset-top)] bg-[#f0f4f2] flex flex-col items-center justify-center p-6 text-center space-y-4"
      >
        <div className="p-2.5 bg-white rounded-full border border-emerald-200 shadow-sm flex items-center justify-center">
          <OfficialLogo size={60} />
        </div>
        <div className="flex items-center gap-2.5 text-emerald-900 font-bold text-sm">
          <RefreshCw className="w-4 h-4 animate-spin text-emerald-700" />
          <span>{pickLang('সেশন যাচাই করা হচ্ছে...', 'Verifying secure session...')}</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  // Always Full Screen Responsive Layout Across Mobile, Tablet & Desktop
  return (
    <div className="min-h-screen w-full max-w-full bg-slate-100 flex flex-col overflow-x-clip">
      <Header
        activeTab={activeTab}
        onNavigate={handleSetActiveTab}
        onNavigateRoute={navigateTo}
      />
      <OfflineBanner />

      <div className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 overflow-x-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 max-w-full">
          {/* Desktop Left Module Directory Sidebar */}
          <aside className="hidden lg:block lg:col-span-1 no-print">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm sticky top-32 overflow-hidden">
              <div className="px-3 py-3 bg-emerald-900 text-white border-b border-emerald-800 flex items-center gap-2.5">
                <OfficialLogo size={36} className="flex-shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold text-amber-300 uppercase tracking-wider leading-tight truncate">
                    {t('mainMenu')}
                  </div>
                  <div className="text-[10px] text-emerald-100 font-medium truncate">
                    {pickLang(schoolInfo.shortName || 'সিসিএস কলেজ', schoolInfo.shortName || 'CCS College')}
                  </div>
                </div>
              </div>
              <Navigation
                activeTab={activeTab}
                activeSubTab={activeRoute.subTab}
                activeModuleId={activeRoute.moduleId}
                setActiveTab={handleSetActiveTab}
                onOpenModule={handleOpenModule}
                onNavigateRoute={navigateTo}
              />

              {/* School Info Stamp */}
              <div className="p-3 bg-emerald-50/70 border-t border-emerald-100 text-[11px] text-emerald-950 space-y-1">
                <div className="font-bold">
                  {pickLang(
                    `সিসিএস কলেজ • স্থাপিত ${formatNumLoc(schoolInfo.established || 2024)}`,
                    `${schoolInfo.shortName || 'CCS College'} • Estd. ${schoolInfo.established || 2024}`
                  )}
                </div>
                <div className="text-slate-600 text-[10px]">
                  {pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish)}
                </div>
              </div>
            </div>
          </aside>

          <main className="col-span-1 lg:col-span-4 min-w-0 w-full max-w-full overflow-x-hidden space-y-4">
            {renderScreen()}
          </main>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 px-4 text-center text-xs text-slate-500 no-print mt-auto max-w-full overflow-x-hidden">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            {pickLang(
              `© ${formatNumLoc(new Date().getFullYear())} ${schoolInfo.nameBangla}। সর্বস্বত্ব সংরক্ষিত।`,
              `© ${new Date().getFullYear()} ${schoolInfo.nameEnglish}. All Rights Reserved.`
            )}
          </span>
          <span className="text-[11px] text-emerald-800 font-semibold">
            {pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish)}
          </span>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <SchoolProvider>
      <MainLayout />
    </SchoolProvider>
  );
}
