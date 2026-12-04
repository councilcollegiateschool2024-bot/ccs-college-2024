import React, { useState } from 'react';
import { SchoolProvider, useSchool } from './context/SchoolContext';
import { Header } from './components/Header';
import { Navigation, ActiveTab } from './components/Navigation';
import { DashboardScreen } from './screens/DashboardScreen';

// 10 Unified Main Module Screens
import { ProfileManagementScreen } from './screens/ProfileManagementScreen';
import { AttendanceManagementScreen } from './screens/AttendanceManagementScreen';
import { FeeSalaryManagementScreen } from './screens/FeeSalaryManagementScreen';
import { ExamResultsScreen } from './screens/ExamResultsScreen';
import { AdmissionRoutineScreen } from './screens/AdmissionRoutineScreen';
import { HandNoteGeneratorScreen } from './screens/HandNoteGeneratorScreen';
import { QuestionGeneratorScreen } from './screens/QuestionGeneratorScreen';
import { CalendarLeaveScreen } from './screens/CalendarLeaveScreen';
import { BackupRestoreScreen } from './screens/BackupRestoreScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { AccountManagementScreen } from './screens/AccountManagementScreen';

// Sub & Legacy Screens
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
import { OfficialLogo } from './components/OfficialLogo';
import { PWAInstallBanner } from './components/pwa/PWAInstallBanner';
import { OfflineBanner } from './components/pwa/OfflineBanner';
import {
  Menu,
  X,
  LayoutDashboard,
  CalendarCheck,
  Award,
  Receipt,
  MoreHorizontal,
  Wifi,
  BatteryCharging,
  Signal,
  Smartphone,
  Monitor,
  School,
} from 'lucide-react';

const MainLayout: React.FC = () => {
  const { viewMode, setViewMode, currentRole, language, schoolInfo, t } = useSchool();
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  // Render current screen
  const renderScreen = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardScreen setActiveTab={setActiveTab} />;
      
      // 10 Unified Main Modules:
      case 'profile_management':
        return <ProfileManagementScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'attendance_management':
        return <AttendanceManagementScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'fee_salary_management':
        return <FeeSalaryManagementScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'exam_results':
        return <ExamResultsScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'admission_routine':
        return <AdmissionRoutineScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'hand_note_generator':
        return <HandNoteGeneratorScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'question_generator':
        return <QuestionGeneratorScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'calendar_leave':
        return <CalendarLeaveScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'backup_restore':
        return <BackupRestoreScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'settings':
        return <SettingsScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'account_management':
        return <AccountManagementScreen onBackToDashboard={() => setActiveTab('dashboard')} />;

      // Backwards-Compatible Legacy / Direct Screen Handlers:
      case 'account_security':
        return <AccountSecurityScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'teachers_directory':
        return <TeacherDirectoryScreen />;
      case 'admission':
        return <AdmissionScreen />;
      case 'attendance':
        return <AttendanceScreen />;
      case 'teacher_attendance':
        return <TeacherAttendanceScreen />;
      case 'examinations':
        return <ExaminationsScreen />;
      case 'routines':
        return <RoutinesScreen />;
      case 'promotion':
        return <PromotionScreen />;
      case 'fees':
        return <FeeCollectionScreen />;
      case 'certificates':
        return <CertificatesScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'guardian_portal':
        return <GuardianPortalScreen onBackToDashboard={() => setActiveTab('dashboard')} />;
      case 'finance':
        return <FinanceScreen />;
      case 'payroll':
        return <PayrollScreen />;
      case 'schedule':
        return <ScheduleSettingsScreen />;
      case 'notices':
        return <NoticesScreen />;
      case 'audit':
        return <AuditLogsScreen />;
      case 'flutter_source':
        return <FlutterSourceScreen />;
      default:
        return <DashboardScreen setActiveTab={setActiveTab} />;
    }
  };

  // Android Mobile Mockup Frame View
  if (viewMode === 'android') {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-2 sm:p-6 select-none font-['Hind_Siliguri',sans-serif]">
        {/* Device Mode Switcher Banner (Floating at top) */}
        <div className="w-full max-w-sm mb-3 flex items-center justify-between text-xs text-slate-300 no-print">
          <div className="flex items-center gap-1.5 font-bold text-amber-400">
            <Smartphone className="w-4 h-4" />
            <span>Android Pixel 8 Pro View</span>
          </div>
          <button
            onClick={() => setViewMode('desktop')}
            className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold flex items-center gap-1 text-[11px] border border-slate-700 transition-colors"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>ফুলস্ক্রিন ডেস্কটপ ভিউ</span>
          </button>
        </div>

        {/* Android Device Shell */}
        <div className="w-full max-w-[420px] h-[860px] bg-black rounded-[48px] p-3 shadow-2xl ring-1 ring-slate-800 flex flex-col relative overflow-hidden">
          {/* Hardware Ear Speaker / Camera Punch-Hole */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-full z-50 flex items-center justify-center gap-2">
            <div className="w-3.5 h-3.5 rounded-full bg-slate-900 ring-2 ring-slate-950 flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-950"></div>
            </div>
            <div className="w-8 h-1 bg-slate-900 rounded-full"></div>
          </div>

          {/* Android Screen Body */}
          <div className="w-full h-full bg-slate-100 rounded-[38px] flex flex-col overflow-hidden relative border border-slate-700/30">
            {/* Android Status Bar */}
            <div className="h-9 bg-emerald-950 text-white px-6 flex items-center justify-between text-[11px] font-semibold flex-shrink-0 z-40">
              <span className="font-mono">10:56</span>
              <div className="flex items-center gap-2">
                <Signal className="w-3.5 h-3.5" />
                <Wifi className="w-3.5 h-3.5" />
                <div className="flex items-center gap-0.5">
                  <span className="text-[10px] font-mono">100%</span>
                  <BatteryCharging className="w-4 h-4 text-emerald-400" />
                </div>
              </div>
            </div>

            {/* App Header Inside Android */}
            <div className="bg-emerald-900 text-white p-3 flex items-center justify-between shadow-md flex-shrink-0 z-30">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setIsMobileDrawerOpen(!isMobileDrawerOpen)}
                  className="p-1.5 hover:bg-emerald-800 rounded-lg text-emerald-100"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <OfficialLogo size={32} />
                  <div>
                    <h1 className="font-extrabold text-xs font-serif leading-tight">
                      CCS College
                    </h1>
                    <span className="text-[10px] text-emerald-200 block leading-tight">
                      Ranisankail
                    </span>
                  </div>
                </div>
              </div>

              {/* Role badge */}
              <div className="bg-emerald-950 px-2 py-0.5 rounded text-[10px] font-bold text-amber-300 capitalize">
                {currentRole.replace('_', ' ')}
              </div>
            </div>

            {/* Android Mobile Drawer Overlay */}
            {isMobileDrawerOpen && (
              <div
                className="absolute inset-0 bg-black/50 z-50 flex"
                onClick={() => setIsMobileDrawerOpen(false)}
              >
                <div
                  className="w-3/4 max-w-[280px] h-full bg-white shadow-2xl flex flex-col p-4 animate-in slide-in-from-left duration-200"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <OfficialLogo size={36} showText textClassName="text-xs" />
                    <button
                      onClick={() => setIsMobileDrawerOpen(false)}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto py-2">
                    <Navigation
                      activeTab={activeTab}
                      setActiveTab={setActiveTab}
                      isMobileDrawer
                      onCloseDrawer={() => setIsMobileDrawerOpen(false)}
                    />
                  </div>

                  <div className="pt-2 border-t text-[11px] text-slate-500 text-center">
                    Estd. 2024 • Ranisankail, Thakurgaon
                  </div>
                </div>
              </div>
            )}

            {/* Screen Scrollable Content Area */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              {renderScreen()}
            </div>

            {/* Android Bottom Navigation Bar (Flutter Material 3 style) */}
            <div className="h-16 bg-white border-t border-slate-200 flex items-center justify-around px-2 flex-shrink-0 z-30 shadow-lg">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`flex flex-col items-center gap-0.5 p-1 text-[10px] font-bold transition-colors ${
                  activeTab === 'dashboard' ? 'text-emerald-800 font-extrabold' : 'text-slate-500'
                }`}
              >
                <LayoutDashboard className="w-5 h-5" />
                <span>ড্যাশবোর্ড</span>
              </button>

              <button
                onClick={() => setActiveTab('attendance')}
                className={`flex flex-col items-center gap-0.5 p-1 text-[10px] font-bold transition-colors ${
                  activeTab === 'attendance' ? 'text-emerald-800 font-extrabold' : 'text-slate-500'
                }`}
              >
                <CalendarCheck className="w-5 h-5" />
                <span>হাজিরা</span>
              </button>

              <button
                onClick={() => setActiveTab('examinations')}
                className={`flex flex-col items-center gap-0.5 p-1 text-[10px] font-bold transition-colors ${
                  activeTab === 'examinations' ? 'text-emerald-800 font-extrabold' : 'text-slate-500'
                }`}
              >
                <Award className="w-5 h-5" />
                <span>মার্কশিট</span>
              </button>

              <button
                onClick={() => setActiveTab('fees')}
                className={`flex flex-col items-center gap-0.5 p-1 text-[10px] font-bold transition-colors ${
                  activeTab === 'fees' ? 'text-emerald-800 font-extrabold' : 'text-slate-500'
                }`}
              >
                <Receipt className="w-5 h-5" />
                <span>ফি রসিদ</span>
              </button>

              <button
                onClick={() => setIsMobileDrawerOpen(true)}
                className="flex flex-col items-center gap-0.5 p-1 text-[10px] font-bold text-slate-500"
              >
                <MoreHorizontal className="w-5 h-5" />
                <span>মেনু</span>
              </button>
            </div>

            {/* Android Gesture Navigation Bar pill */}
            <div className="h-4 bg-white flex items-center justify-center flex-shrink-0">
              <div className="w-28 h-1 bg-slate-300 rounded-full"></div>
            </div>

            {/* Offline Toast */}
            <OfflineBanner />
          </div>
        </div>
      </div>
    );
  }

  // Fullscreen Desktop / Tablet Admin Portal View
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-['Hind_Siliguri',sans-serif]">
      {/* PWA Mobile App Install Bar */}
      <PWAInstallBanner />

      {/* Top Header */}
      <Header onNavigate={(tab) => setActiveTab(tab as ActiveTab)} />

      {/* Real-time Offline Warning Toast */}
      <OfflineBanner />

      {/* Main Body */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {/* Desktop Left Sidebar Navigation */}
          <aside className="hidden md:block md:col-span-1 lg:col-span-1 no-print">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm sticky top-24 overflow-hidden">
              <div className="p-3 bg-slate-50 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  {language === 'bn' ? 'প্রধান মেনু' : 'Navigation Menu'}
                </span>
              </div>
              <Navigation activeTab={activeTab} setActiveTab={setActiveTab} />

              {/* School Info Stamp */}
              <div className="p-3 bg-emerald-50/70 border-t border-emerald-100 text-[11px] text-emerald-950 space-y-1">
                <div className="font-bold">{schoolInfo.shortName} • {schoolInfo.established}</div>
                <div className="text-slate-600 text-[10px]">রানীশংকৈল, ঠাকুরগাঁও</div>
              </div>
            </div>
          </aside>

          {/* Active Screen Area */}
          <main className="col-span-1 md:col-span-3 lg:col-span-4 min-w-0">
            {renderScreen()}
          </main>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 px-4 text-center text-xs text-slate-500 no-print mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            © {new Date().getFullYear()} {schoolInfo.nameBangla} ({schoolInfo.nameEnglish}). All Rights Reserved.
          </span>
          <span className="text-[11px] text-emerald-800 font-semibold">
            Council Bazar, Ranisankail, Thakurgaon, Bangladesh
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
