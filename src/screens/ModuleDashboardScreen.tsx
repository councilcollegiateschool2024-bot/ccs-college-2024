import React from 'react';
import { useSchool } from '../context/SchoolContext';
import {
  getModuleById,
  MainModuleId,
  ModuleSubOption,
} from '../data/menuModules';
import {
  GraduationCap,
  UserCheck,
  CalendarCheck,
  Award,
  Receipt,
  Wallet,
  CalendarDays,
  FileCheck,
  Bell,
  Settings,
  UserPlus,
  Users,
  TrendingUp,
  FolderCheck,
  Briefcase,
  UserX,
  QrCode,
  CheckSquare,
  PhoneCall,
  Calendar,
  Clock,
  FileText,
  Edit3,
  FileSpreadsheet,
  Sliders,
  Send,
  AlertCircle,
  Trash2,
  Scale,
  DollarSign,
  Banknote,
  CreditCard,
  BookOpen,
  CheckCircle2,
  ShieldCheck,
  Lock,
  MapPin,
  Layers,
  ShieldAlert,
  Database,
  LayoutGrid,
  MessageSquare,
} from 'lucide-react';
import {
  calculateDailySummary,
  calculateFeeDue,
  calculateMonthlySummary,
  calculateVoucherSummary,
} from '../utils/financialCalculations';

import { VerticalMenuBox, VerticalMenuItem } from '../components/common/VerticalMenuBox';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface ModuleDashboardScreenProps {
  moduleId: MainModuleId;
  activeSubOptionId?: string;
  onOpenSubOption: (subOption: ModuleSubOption) => void;
  onBack?: () => void;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  GraduationCap,
  UserCheck,
  CalendarCheck,
  Award,
  Receipt,
  Wallet,
  CalendarDays,
  FileCheck,
  Bell,
  Settings,
  UserPlus,
  Users,
  TrendingUp,
  FolderCheck,
  FileUser: Users,
  Briefcase,
  UserX,
  QrCode,
  CheckSquare,
  PhoneCall,
  Calendar,
  Clock,
  FileText,
  Edit3,
  FileSpreadsheet,
  Sliders,
  Send,
  AlertCircle,
  Trash2,
  Scale,
  DollarSign,
  Banknote,
  CreditCard,
  BookOpen,
  CheckCircle2,
  ShieldCheck,
  Lock,
  MapPin,
  Layers,
  ShieldAlert,
  Database,
  LayoutGrid,
  MessageSquare,
};

interface SummaryCardMetric {
  label: string;
  value: string;
  helper: string;
}

export const ModuleDashboardScreen: React.FC<ModuleDashboardScreenProps> = ({
  moduleId,
  activeSubOptionId,
  onOpenSubOption,
  onBack,
}) => {
  const {
    currentRole,
    language,
    students,
    teachers,
    staffMembers,
    admissionApplications,
    studentAttendance,
    teacherAttendance,
    exams,
    results,
    subjects,
    feeReceipts,
    financeTransactions,
    salaryPayments,
    classRoutines,
    examRoutines,
    academicHolidays,
    certificates,
    notices,
    pendingProfileSubmissions,
    managedDocuments,
    pendingRegistrations,
    auditLogs,
    schoolInfo,
    classes,
    campusConfig,
    t,
    pickLang,
    formatNumLoc,
    formatMoneyLoc,
  } = useSchool();

  const mod = getModuleById(moduleId);
  const ModuleIcon = ICON_MAP[mod.iconName] || LayoutGrid;
  const modTitle = language === 'bn' ? mod.titleBn : mod.titleEn;
  const modSubtitle = language === 'bn' ? mod.subtitleBn : mod.subtitleEn;
  const modNum = language === 'bn' ? mod.moduleNumberBn : mod.moduleNumberEn;

  if (moduleId === 'accounts_finance' && currentRole !== 'headteacher') {
    return null;
  }
  if (moduleId === 'fee_collection' && currentRole !== 'headteacher' && currentRole !== 'admin') {
    return null;
  }

  const visibleSubOptions = mod.subOptions.filter((opt) =>
    opt.allowedRoles.includes(currentRole)
  );

  const todayISO = new Date().toISOString().split('T')[0];
  const monthISO = todayISO.slice(0, 7);

  const getSummaryMetrics = (): SummaryCardMetric[] => {
    switch (moduleId) {
      case 'student_management': {
        const activeStudents = students.filter((s) => s.status === 'active').length;
        const pendingApps = admissionApplications.filter((a) => a.status === 'pending').length;
        const inactiveOrGrad = students.length - activeStudents;
        return [
          {
            label: pickLang('সক্রিয় শিক্ষার্থী', 'Active Students'),
            value: formatNumLoc(activeStudents),
            helper: pickLang(`মোট তালিকাভুক্ত ${formatNumLoc(students.length)} জন`, `Total enrolled ${students.length}`),
          },
          {
            label: pickLang('নতুন ভর্তি আবেদন', 'New Admission Applications'),
            value: formatNumLoc(pendingApps),
            helper: pickLang(`মোট আবেদন ${formatNumLoc(admissionApplications.length)}টি`, `Total applications ${admissionApplications.length}`),
          },
          {
            label: pickLang('শ্রেণি সংখ্যা', 'Total Classes'),
            value: formatNumLoc(classes.length),
            helper: pickLang(`সেশন ${formatNumLoc(schoolInfo.currentSession || '2026')}`, `Session ${schoolInfo.currentSession || '2026'}`),
          },
          {
            label: pickLang('অন্যান্য স্থিতি', 'Other Status'),
            value: formatNumLoc(inactiveOrGrad),
            helper: pickLang('টিসি / প্রাক্তন শিক্ষার্থী', 'TC / Alumni'),
          },
        ];
      }

      case 'teacher_staff_management': {
        const activeTeachers = teachers.filter((tItem) => tItem.status === 'active').length;
        const pendingRegCount = pendingRegistrations.filter((r) => r.status === 'pending').length;
        return [
          {
            label: pickLang('সক্রিয় শিক্ষক', 'Active Teachers'),
            value: formatNumLoc(activeTeachers),
            helper: pickLang(`মোট নিবন্ধিত ${formatNumLoc(teachers.length)} জন`, `Total registered ${teachers.length}`),
          },
          {
            label: pickLang('অফিস ও কর্মচারী', 'Office & Staff'),
            value: formatNumLoc(staffMembers.length),
            helper: pickLang('নিবন্ধিত স্টাফ প্রোফাইল', 'Registered staff profiles'),
          },
          {
            label: pickLang('অপেক্ষমাণ আবেদন', 'Pending Requests'),
            value: formatNumLoc(pendingRegCount),
            helper: pickLang('অ্যাকাউন্ট অনুমোদন', 'Account approvals'),
          },
        ];
      }

      case 'attendance_management': {
        const todayStuRecs = studentAttendance.filter((r) => r.date === todayISO);
        const presentStudents = todayStuRecs.filter(
          (r) => r.status === 'present' || r.status === 'late'
        ).length;
        const absentStudents = todayStuRecs.filter((r) => r.status === 'absent').length;
        const presentTeachers = teacherAttendance.filter(
          (r) => r.date === todayISO && (r.status === 'present' || r.status === 'late')
        ).length;
        const activeTotal = Math.max(1, students.filter((s) => s.status === 'active').length);
        const rate = Math.round((presentStudents / activeTotal) * 100);
        return [
          {
            label: pickLang('আজকের শিক্ষার্থী উপস্থিতি', "Today's Student Attendance"),
            value: formatNumLoc(presentStudents),
            helper: pickLang(`উপস্থিতি হার ${formatNumLoc(rate)}%`, `Attendance rate ${rate}%`),
          },
          {
            label: pickLang('আজকের অনুপস্থিত', "Today's Absent"),
            value: formatNumLoc(absentStudents),
            helper: pickLang('নথিভুক্ত অনুপস্থিতি', 'Recorded absences'),
          },
          {
            label: pickLang('আজকের শিক্ষক উপস্থিতি', "Today's Teacher Attendance"),
            value: `${formatNumLoc(presentTeachers)} / ${formatNumLoc(teachers.length)}`,
            helper: pickLang('দৈনিক শিক্ষক রেজিস্টার', 'Daily teacher register'),
          },
        ];
      }

      case 'exam_results': {
        const passed = results.filter((r) => r.passStatus).length;
        const passRate = results.length > 0 ? Math.round((passed / results.length) * 100) : 0;
        const publishedExams = exams.filter(
          (e) => e.publicationStatus === 'published' || e.isResultPublished
        ).length;
        return [
          {
            label: pickLang('তালিকাভুক্ত পরীক্ষা', 'Listed Exams'),
            value: formatNumLoc(exams.length),
            helper: pickLang(`প্রকাশিত ফলাফল ${formatNumLoc(publishedExams)}টি`, `Published results ${publishedExams}`),
          },
          {
            label: pickLang('সংরক্ষিত মার্কশিট', 'Saved Marksheets'),
            value: formatNumLoc(results.length),
            helper: pickLang(`পাসের হার ${formatNumLoc(passRate)}%`, `Pass rate ${passRate}%`),
          },
          {
            label: pickLang('নিবন্ধিত বিষয়', 'Registered Subjects'),
            value: formatNumLoc(subjects.length),
            helper: pickLang('সকল শ্রেণির বিষয়সমূহ', 'Subjects across all classes'),
          },
        ];
      }

      case 'fee_collection': {
        const activeReceipts = feeReceipts.filter((r) => !r.isDeleted && !r.isReversed);
        const todayCollected = activeReceipts
          .filter((r) => r.date.startsWith(todayISO))
          .reduce((s, r) => s + r.amount, 0);
        const totalCollected = activeReceipts.reduce((s, r) => s + r.amount, 0);
        const totalDues = students
          .filter((s) => s.status === 'active')
          .reduce((s, st) => {
            const stuRcpts = activeReceipts.filter((r) => r.studentId === st.id);
            const due =
              stuRcpts.length > 0
                ? Math.max(0, Number(stuRcpts[0].remainingDue) || 0)
                : Math.max(0, Number((st as any).previousDue) || 0);
            return s + due;
          }, 0);
        const deletedCount = feeReceipts.filter((r) => r.isDeleted).length;
        return [
          {
            label: pickLang('আজকের ফি আদায়', "Today's Fee Collection"),
            value: formatMoneyLoc(todayCollected),
            helper: pickLang('সক্রিয় রসিদ হতে', 'From active receipts'),
          },
          {
            label: pickLang('সর্বমোট ফি আদায়', 'Total Fee Collected'),
            value: formatMoneyLoc(totalCollected),
            helper: pickLang(`${formatNumLoc(activeReceipts.length)}টি বৈধ রসিদ`, `${activeReceipts.length} valid receipts`),
          },
          {
            label: pickLang('মোট বকেয়া', 'Total Dues'),
            value: formatMoneyLoc(totalDues),
            helper: pickLang('চলমান হিসাব অনুযায়ী', 'Based on active accounts'),
          },
          {
            label: pickLang('বাতিল রসিদ', 'Deleted Receipts'),
            value: formatNumLoc(deletedCount),
            helper: pickLang('আর্কাইভকৃত রসিদ', 'Archived receipts'),
          },
        ];
      }

      case 'accounts_finance': {
        const daily = calculateDailySummary(financeTransactions, todayISO);
        const monthly = calculateMonthlySummary(financeTransactions, monthISO, 0);
        const voucherSummary = calculateVoucherSummary(salaryPayments);
        const activeReceipts = feeReceipts.filter((r) => !r.isDeleted && !r.isReversed);
        const todayFeeSum = activeReceipts
          .filter((r) => (r.date || '').startsWith(todayISO))
          .reduce((s, r) => s + r.amount, 0);
        const monthFeeSum = activeReceipts
          .filter((r) => (r.date || '').startsWith(monthISO))
          .reduce((s, r) => s + r.amount, 0);
        const totalFeeIncome = activeReceipts.reduce((s, r) => s + r.amount, 0);
        const verifiedIncome = financeTransactions
          .filter((tx) => tx.isVerified && tx.type === 'income')
          .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
        const verifiedExpense = financeTransactions
          .filter((tx) => tx.isVerified && tx.type === 'expense')
          .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
        const netBalance =
          verifiedIncome + totalFeeIncome - (verifiedExpense + voucherSummary.totalVoucherAmount);

        return [
          {
            label: pickLang('আজকের মোট আয়', "Today's Total Income"),
            value: formatMoneyLoc(daily.dailyIncome + todayFeeSum),
            helper: pickLang(
              `আজকের ব্যয় ${formatMoneyLoc(daily.dailyExpense)}`,
              `Today's expense ${formatMoneyLoc(daily.dailyExpense)}`
            ),
          },
          {
            label: pickLang('চলতি মাসের আয়', 'Monthly Income'),
            value: formatMoneyLoc(monthly.monthlyIncome + monthFeeSum),
            helper: pickLang(
              `মাসিক ব্যয় ${formatMoneyLoc(monthly.monthlyExpense)}`,
              `Monthly expense ${formatMoneyLoc(monthly.monthlyExpense)}`
            ),
          },
          {
            label: pickLang('নিট তহবিল স্থিতি', 'Net Fund Balance'),
            value: formatMoneyLoc(netBalance),
            helper: pickLang('আয়, ফি, ব্যয় ও বেতন সমন্বিত', 'Includes income, fees, expenses & payroll'),
          },
          {
            label: pickLang('মোট বেতন ভাউচার', 'Total Salary Vouchers'),
            value: formatNumLoc(voucherSummary.voucherCount),
            helper: pickLang(
              `মোট বেতন ${formatMoneyLoc(voucherSummary.totalVoucherAmount)}`,
              `Total payroll ${formatMoneyLoc(voucherSummary.totalVoucherAmount)}`
            ),
          },
        ];
      }

      case 'academic_management':
        return [
          {
            label: pickLang('ক্লাস রুটিন পিরিয়ড', 'Class Routine Periods'),
            value: formatNumLoc(classRoutines.length),
            helper: pickLang('সাপ্তাহিক ক্লাস সূচি', 'Weekly class schedule'),
          },
          {
            label: pickLang('পরীক্ষার রুটিন স্লট', 'Exam Routine Slots'),
            value: formatNumLoc(examRoutines.length),
            helper: pickLang('নির্ধারিত পরীক্ষার দিন', 'Scheduled exam sessions'),
          },
          {
            label: pickLang('সরকারি ও একাডেমিক ছুটি', 'Govt & Academic Holidays'),
            value: formatNumLoc(academicHolidays.length),
            helper: pickLang('বার্ষিক শিক্ষাপঞ্জি', 'Annual academic calendar'),
          },
        ];

      case 'documents': {
        const approvedDocs = managedDocuments.filter((d) => d.status === 'approved').length;
        return [
          {
            label: pickLang('ইস্যুকৃত প্রত্যয়নপত্র', 'Issued Certificates'),
            value: formatNumLoc(certificates.length),
            helper: pickLang('এ৪ ল্যান্ডস্কেপ সনদ', 'A4 Landscape certificates'),
          },
          {
            label: pickLang('অনুমোদিত ডকুমেন্ট', 'Approved Documents'),
            value: formatNumLoc(approvedDocs),
            helper: pickLang(`মোট ${formatNumLoc(managedDocuments.length)}টি নথি`, `Total ${managedDocuments.length} files`),
          },
          {
            label: pickLang('সক্রিয় অভিভাবক পোর্টাল', 'Active Guardian Portals'),
            value: formatNumLoc(students.filter((s) => s.status === 'active').length),
            helper: pickLang('শিক্ষার্থী ও অভিভাবক অ্যাক্সেস', 'Student & guardian access'),
          },
        ];
      }

      case 'notice_notifications': {
        const pendingProfiles = pendingProfileSubmissions.filter((s) => s.status === 'pending').length;
        const pendingDocs = managedDocuments.filter((d) => d.status === 'pending').length;
        return [
          {
            label: pickLang('প্রকাশিত নোটিশ', 'Published Notices'),
            value: formatNumLoc(notices.length),
            helper: pickLang('সর্বশেষ বিদ্যালয় বিজ্ঞপ্তি', 'Latest school circulars'),
          },
          {
            label: pickLang('প্রোফাইল অনুমোদন অপেক্ষমাণ', 'Pending Profile Approvals'),
            value: formatNumLoc(pendingProfiles),
            helper: pickLang('শিক্ষক ও শিক্ষার্থী আবেদন', 'Teacher & student requests'),
          },
          {
            label: pickLang('ডকুমেন্ট যাচাই অপেক্ষমাণ', 'Pending Document Reviews'),
            value: formatNumLoc(pendingDocs),
            helper: pickLang('কাগজপত্র অনুমোদন তালিকা', 'Document approval queue'),
          },
        ];
      }

      case 'settings_security':
        return [
          {
            label: pickLang('বর্তমান শিক্ষাবর্ষ', 'Current Academic Year'),
            value: formatNumLoc(schoolInfo.currentSession || '2026'),
            helper: pickLang(
              `স্কুল কোড: ${formatNumLoc(schoolInfo.schoolCode || '491957')}`,
              `School Code: ${schoolInfo.schoolCode || '491957'}`
            ),
          },
          {
            label: pickLang('ক্যাম্পাস জিপিএস পরিধি', 'Campus GPS Radius'),
            value: pickLang(
              `${formatNumLoc(campusConfig?.radiusMeters || 1000)} মি.`,
              `${campusConfig?.radiusMeters || 1000}m`
            ),
            helper: pickLang('কিউআর হাজিরা নিরাপত্তা সীমা', 'QR attendance geofence radius'),
          },
          {
            label: pickLang('নিরাপত্তা অডিট লগ', 'Security Audit Logs'),
            value: formatNumLoc(auditLogs.length),
            helper: pickLang('সংরক্ষিত সিস্টেম লগ', 'Recorded system logs'),
          },
        ];

      default:
        return [];
    }
  };

  const summaryMetrics = getSummaryMetrics();

  return (
    <div className="space-y-4 pb-6">
      {/* Clean Module Title Header */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-emerald-200 flex items-center gap-3.5">
        <SubPageBackButton onBack={onBack} />
        <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center flex-shrink-0">
          <ModuleIcon className="w-6 h-6 text-emerald-800" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-emerald-700 font-bold font-mono tabular-nums">
            <span>{t('moduleLabel')} {modNum}</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug mt-0.5">
            {modTitle}
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {modSubtitle}
          </p>
        </div>
      </div>

      {/* Real Database Summary Cards */}
      {summaryMetrics.length > 0 && (
        <section aria-label={t('quickOverview')} className="space-y-2">
          <h2 className="text-xs font-bold text-slate-600 px-1">
            {pickLang(
              `তাৎক্ষণিক ডাটাবেস সারসংক্ষেপ (${modTitle})`,
              `Live Database Summary (${modTitle})`
            )}
          </h2>
          <div className={`grid gap-3 ${summaryMetrics.length >= 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'}`}>
            {summaryMetrics.map((metric, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs flex flex-col justify-between"
              >
                <span className="text-xs font-medium text-slate-600">{metric.label}</span>
                <div className="text-xl sm:text-2xl font-bold text-emerald-900 font-mono tabular-nums mt-1">
                  {metric.value}
                </div>
                <span className="text-[11px] text-slate-500 mt-1">{metric.helper}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Single White Container Box for All Module Sub-Options */}
      <VerticalMenuBox
        title={pickLang(
          `কার্যক্রম ও পেজ সমূহ (${formatNumLoc(visibleSubOptions.length)}টি)`,
          `Features & Pages (${visibleSubOptions.length})`
        )}
        subtitle={pickLang('যেকোনো অপশনে ক্লিক করলে নির্ধারিত পেজ খুলবে', 'Tap any option to open its page')}
        activeId={activeSubOptionId}
        emptyText={pickLang(
          'আপনার বর্তমান ব্যবহারকারী ভূমিকায় এই মডিউলের কোনো সাব-অপশন প্রযোজ্য নয়।',
          'No sub-options are available in this module for your current user role.'
        )}
        items={visibleSubOptions.map((opt): VerticalMenuItem => ({
          id: opt.id,
          label: language === 'bn' ? opt.labelBn : opt.labelEn,
          subtitle: language === 'bn' ? opt.descriptionBn : opt.descriptionEn,
          icon: ICON_MAP[opt.iconName] || FileText,
          onClick: () => onOpenSubOption(opt),
        }))}
      />
    </div>
  );
};
