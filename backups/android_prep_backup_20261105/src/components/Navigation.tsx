import React from 'react';
import { useSchool } from '../context/SchoolContext';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Receipt,
  Award,
  BookOpen,
  CalendarDays,
  Database,
  Settings,
  ShieldCheck,
  Bell,
  Code2,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';

export type ActiveTab =
  // 10 Unified Main Modules:
  | 'dashboard'
  | 'profile_management'
  | 'attendance_management'
  | 'fee_salary_management'
  | 'exam_results'
  | 'admission_routine'
  | 'hand_note_generator'
  | 'question_generator'
  | 'calendar_leave'
  | 'backup_restore'
  | 'settings'
  | 'account_management'
  // Direct & Legacy Screen Identifiers for Seamless Compatibility:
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
  | 'notices'
  | 'audit'
  | 'flutter_source';

interface NavigationProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  isMobileDrawer?: boolean;
  onCloseDrawer?: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  setActiveTab,
  isMobileDrawer = false,
  onCloseDrawer,
}) => {
  const { currentRole, language, pendingProfileSubmissions, managedDocuments, t } = useSchool();

  const pendingApprovalCount =
    currentRole === 'headteacher'
      ? pendingProfileSubmissions.filter((s) => s.status === 'pending').length +
        managedDocuments.filter((d) => d.status === 'pending').length
      : 0;

  const primaryModules: Array<{
    id: ActiveTab;
    labelBn: string;
    labelEn: string;
    icon: any;
    roles: string[];
    badge?: string;
    moduleNumber?: string;
  }> = [
    {
      id: 'dashboard',
      labelBn: 'প্রধান ড্যাশবোর্ড',
      labelEn: 'Main Dashboard',
      icon: LayoutDashboard,
      roles: ['headteacher', 'assistant_headteacher', 'teacher', 'staff', 'student', 'guardian'],
    },
    {
      id: 'profile_management',
      labelBn: '১. প্রোফাইল ব্যবস্থাপনা',
      labelEn: '1. Profile Management',
      icon: Users,
      roles: ['headteacher', 'assistant_headteacher', 'teacher', 'staff', 'student', 'guardian'],
      moduleNumber: '০১',
      badge: pendingApprovalCount > 0 ? `${pendingApprovalCount}টি অপেক্ষমান` : undefined,
    },
    {
      id: 'attendance_management',
      labelBn: '২. হাজিরা ব্যবস্থাপনা',
      labelEn: '2. Attendance Management',
      icon: CalendarCheck,
      roles: ['headteacher', 'assistant_headteacher', 'teacher', 'staff', 'student', 'guardian'],
      moduleNumber: '০২',
    },
    {
      id: 'fee_salary_management',
      labelBn: '৩. ফি আদায় ও বেতন ব্যবস্থাপনা',
      labelEn: '3. Fee & Salary Management',
      icon: Receipt,
      roles: ['headteacher', 'staff'],
      moduleNumber: '০৩',
    },
    {
      id: 'exam_results',
      labelBn: '৪. পরীক্ষা ও ফলাফল',
      labelEn: '4. Examination & Results',
      icon: Award,
      roles: ['headteacher', 'assistant_headteacher', 'teacher', 'staff', 'student', 'guardian'],
      moduleNumber: '০৪',
    },
    {
      id: 'admission_routine',
      labelBn: '৫. ভর্তি ও ক্লাস রুটিন',
      labelEn: '5. Admission & Class Routine',
      icon: CalendarDays,
      roles: ['headteacher', 'assistant_headteacher', 'teacher', 'staff', 'student', 'guardian'],
      moduleNumber: '০৫',
    },
    {
      id: 'question_generator',
      labelBn: '৬. অধ্যায়ভিত্তিক সাজেশন ও প্রশ্নপত্র',
      labelEn: '6. Suggestions & Question Maker',
      icon: BookOpen,
      roles: ['headteacher', 'assistant_headteacher', 'teacher', 'staff', 'student', 'guardian'],
      moduleNumber: '০৬',
      badge: 'NCTB',
    },
    {
      id: 'calendar_leave',
      labelBn: '৭. পরীক্ষার ক্যালেন্ডার ও ছুটি',
      labelEn: '7. Exam Calendar & Leave',
      icon: CalendarDays,
      roles: ['headteacher', 'assistant_headteacher', 'teacher', 'staff', 'student', 'guardian'],
      moduleNumber: '০৭',
    },
    {
      id: 'backup_restore',
      labelBn: '৮. ব্যাকআপ ও রিস্টোর',
      labelEn: '8. Backup & Restore',
      icon: Database,
      roles: ['headteacher'],
      moduleNumber: '০৮',
      badge: 'Secure',
    },
    {
      id: 'settings',
      labelBn: '৯. সেটিংস ও শিক্ষাবর্ষ',
      labelEn: '9. Settings',
      icon: Settings,
      roles: ['headteacher', 'assistant_headteacher'],
      moduleNumber: '০৯',
    },
    {
      id: 'account_management',
      labelBn: '১০. লগইন ও অ্যাকাউন্ট ব্যবস্থাপনা',
      labelEn: '10. Login & Account Management',
      icon: ShieldCheck,
      roles: ['headteacher', 'assistant_headteacher', 'teacher', 'staff', 'student', 'guardian'],
      moduleNumber: '১০',
    },
  ];

  // Secondary Quick Tools
  const utilityItems: Array<{
    id: ActiveTab;
    labelBn: string;
    labelEn: string;
    icon: any;
    roles: string[];
    badge?: string;
  }> = [
    {
      id: 'question_generator',
      labelBn: 'প্রশ্নপত্র ও সাজেশন',
      labelEn: 'Question Paper & Suggestions',
      icon: BookOpen,
      roles: ['headteacher', 'assistant_headteacher', 'teacher', 'student'],
    },
    {
      id: 'notices',
      labelBn: 'নোটিশ বোর্ড ও এসএমএস',
      labelEn: 'Notices & SMS',
      icon: Bell,
      roles: ['headteacher', 'assistant_headteacher', 'teacher', 'staff', 'student', 'guardian'],
    },
    {
      id: 'audit',
      labelBn: 'নিরাপত্তা লগ ও অডিট',
      labelEn: 'Security & Audit Logs',
      icon: ShieldAlert,
      roles: ['headteacher'],
    },
    {
      id: 'flutter_source',
      labelBn: 'ফ্লাটার কোড ও ডিপ্লয়মেন্ট',
      labelEn: 'Flutter & Deployment',
      icon: Code2,
      roles: ['headteacher', 'assistant_headteacher', 'teacher', 'student', 'guardian'],
      badge: 'Android',
    },
  ];

  // Filter items based on active role
  const visiblePrimaryItems = primaryModules.filter((item) => item.roles.includes(currentRole));
  const visibleUtilityItems = utilityItems.filter((item) => item.roles.includes(currentRole));

  // Determine active tab highlighting for parent modules
  const getIsActive = (id: ActiveTab) => {
    if (activeTab === id) return true;
    // Map legacy tabs to corresponding 10 modules
    if (id === 'profile_management' && ['teachers_directory', 'admission'].includes(activeTab)) return true;
    if (id === 'attendance_management' && ['attendance', 'teacher_attendance'].includes(activeTab)) return true;
    if (id === 'fee_salary_management' && ['fees', 'payroll', 'finance', 'guardian_portal'].includes(activeTab)) return true;
    if (id === 'exam_results' && ['examinations', 'certificates', 'promotion'].includes(activeTab)) return true;
    if (id === 'admission_routine' && ['routines', 'admission'].includes(activeTab)) return true;
    if (id === 'settings' && ['schedule'].includes(activeTab)) return true;
    if (id === 'account_management' && ['account_security'].includes(activeTab)) return true;
    return false;
  };

  return (
    <nav className={`space-y-4 ${isMobileDrawer ? 'p-3' : 'p-2'}`}>
      <div>
        <div className="px-3 pb-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
          {language === 'bn' ? '১০টি কেন্দ্রীয় মডিউল' : '10 Main Modules'}
        </div>
        <div className="space-y-1">
          {visiblePrimaryItems.map((item) => {
            const Icon = item.icon;
            const isActive = getIsActive(item.id);

            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  if (onCloseDrawer) onCloseDrawer();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all duration-150 text-left ${
                  isActive
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-950'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-amber-300' : 'text-slate-500'}`} />
                  <span className="truncate">{language === 'bn' ? item.labelBn : item.labelEn}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                      isActive
                        ? 'bg-emerald-950 text-amber-300'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {visibleUtilityItems.length > 0 && (
        <div className="pt-2 border-t border-slate-200">
          <div className="px-3 pb-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
            {language === 'bn' ? 'অন্যান্য টুলস' : 'Utilities'}
          </div>
          <div className="space-y-1">
            {visibleUtilityItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    if (onCloseDrawer) onCloseDrawer();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all duration-150 text-left ${
                    isActive
                      ? 'bg-emerald-800 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-950'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-amber-300' : 'text-slate-500'}`} />
                    <span className="truncate">{language === 'bn' ? item.labelBn : item.labelEn}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                        isActive
                          ? 'bg-emerald-950 text-amber-300'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </nav>
  );
};
