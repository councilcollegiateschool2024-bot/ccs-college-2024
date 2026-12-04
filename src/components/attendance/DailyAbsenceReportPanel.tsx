import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import {
  DailyAbsenceReportData,
  DailyAttendanceAuditEntry,
  DailyReportStudentItem,
  DailyReportTeacherItem,
} from '../../types';
import { UserAvatar } from '../common/UserAvatar';
import { VerticalMenuBox } from '../common/VerticalMenuBox';
import { HeadteacherAttendanceCorrectionModal } from './HeadteacherAttendanceCorrectionModal';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  getDesignationLocalized,
  localizeServerMessage,
} from '../../data/translations';
import {
  formatTime12HourLocalized,
  getDhakaNow,
  localizeDigits,
} from '../../utils/dateUtils';
import {
  PhoneCall,
  AlertTriangle,
  Search,
  Printer,
  Download,
  RefreshCw,
  Calendar,
  Edit3,
  MessageSquare,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Users,
  UserCheck,
  History,
  UserX,
  Send,
  X,
  Loader2,
  Copy,
} from 'lucide-react';
import { smsService } from '../../utils/apiClient';

interface DailyAbsenceReportPanelProps {
  defaultDate?: string;
  defaultReportTab?: 'absent' | 'late' | 'present';
  defaultCategory?: 'all' | 'students' | 'teachers';
  onOpenSmsDraft?: (studentId: string) => void;
}

const sanitizePhoneForTel = (raw?: string): string | null => {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10) return null;
  return raw.trim().startsWith('+') ? `+${digits}` : digits;
};

export const DailyAbsenceReportPanel: React.FC<DailyAbsenceReportPanelProps> = ({
  defaultDate,
  defaultReportTab = 'absent',
  defaultCategory = 'all',
  onOpenSmsDraft,
}) => {
  const {
    classes,
    sections,
    studentAttendance,
    teacherAttendance,
    staffAttendance,
    fetchDailyAttendanceReports,
    runAutoAbsenceScheduleNow,
    currentRole,
    currentUser,
    isAuthenticated,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
  } = useSchool();

  const [reportView, setReportView] = useState<'absent' | 'late' | 'present'>(defaultReportTab);
  const [selectedDate, setSelectedDate] = useState<string>(() => defaultDate || getDhakaNow().dateISO);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'students' | 'teachers'>(defaultCategory);
  const [classFilter, setClassFilter] = useState<string>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [report, setReport] = useState<DailyAbsenceReportData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [runningAuto, setRunningAuto] = useState<boolean>(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);

  const [correctionTarget, setCorrectionTarget] = useState<{
    personId: string;
    personType: 'student' | 'teacher' | 'staff';
    date: string;
  } | null>(null);

  const [smsDraftModal, setSmsDraftModal] = useState<{
    studentName: string;
    guardianPhone: string;
    message: string;
  } | null>(null);
  const [sendingSms, setSendingSms] = useState(false);
  const [smsResult, setSmsResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (defaultReportTab) {
      setReportView(defaultReportTab);
    }
  }, [defaultReportTab]);

  useEffect(() => {
    if (defaultCategory) {
      setCategoryFilter(defaultCategory);
    }
  }, [defaultCategory]);

  const isHeadteacherAuthenticated = (currentRole === 'headteacher' || currentRole === 'admin') && isAuthenticated;

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchDailyAttendanceReports({
        date: selectedDate,
        classId: classFilter,
        section: sectionFilter,
        category: categoryFilter,
      });
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [fetchDailyAttendanceReports, selectedDate, classFilter, sectionFilter, categoryFilter]);

  useEffect(() => {
    loadReport();
  }, [loadReport, studentAttendance, teacherAttendance, staffAttendance]);

  const filterStudentList = useCallback(
    (list: DailyReportStudentItem[]) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return list;
      return list.filter((s) => {
        return (
          s.nameBangla.toLowerCase().includes(q) ||
          s.nameEnglish.toLowerCase().includes(q) ||
          String(s.rollNo).includes(q) ||
          s.admissionNo.toLowerCase().includes(q) ||
          s.guardianMobile.toLowerCase().includes(q) ||
          s.guardianName.toLowerCase().includes(q)
        );
      });
    },
    [searchQuery]
  );

  const filterTeacherList = useCallback(
    (list: DailyReportTeacherItem[]) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return list;
      return list.filter((t) => {
        return (
          t.nameBangla.toLowerCase().includes(q) ||
          t.nameEnglish.toLowerCase().includes(q) ||
          t.employeeId.toLowerCase().includes(q) ||
          t.designation.toLowerCase().includes(q) ||
          t.mobile.toLowerCase().includes(q)
        );
      });
    },
    [searchQuery]
  );

  const filteredAbsentStudents = useMemo(
    () => filterStudentList(report?.absentStudents || []),
    [report?.absentStudents, filterStudentList]
  );
  const filteredAbsentTeachers = useMemo(
    () => filterTeacherList(report?.absentTeachers || []),
    [report?.absentTeachers, filterTeacherList]
  );

  const filteredLateStudents = useMemo(
    () => filterStudentList(report?.lateStudents || []),
    [report?.lateStudents, filterStudentList]
  );
  const filteredLateTeachers = useMemo(
    () => filterTeacherList(report?.lateTeachers || []),
    [report?.lateTeachers, filterTeacherList]
  );

  const filteredPresentStudents = useMemo(
    () => filterStudentList(report?.presentStudents || []),
    [report?.presentStudents, filterStudentList]
  );
  const filteredPresentTeachers = useMemo(
    () => filterTeacherList(report?.presentTeachers || []),
    [report?.presentTeachers, filterTeacherList]
  );

  const activeStudentsList: DailyReportStudentItem[] =
    reportView === 'absent'
      ? filteredAbsentStudents
      : reportView === 'late'
      ? filteredLateStudents
      : filteredPresentStudents;

  const activeTeachersList: DailyReportTeacherItem[] =
    reportView === 'absent'
      ? filteredAbsentTeachers
      : reportView === 'late'
      ? filteredLateTeachers
      : filteredPresentTeachers;

  const handleTriggerAutoAbsence = async () => {
    if (!isHeadteacherAuthenticated) return;
    setRunningAuto(true);
    setBanner(null);
    const res = await runAutoAbsenceScheduleNow(true);
    setRunningAuto(false);
    setBanner({
      type: res.success ? 'success' : 'error',
      text: localizeServerMessage(res.message, language),
    });
    await loadReport();
  };

  const handleCopySms = (st: DailyReportStudentItem) => {
    if (onOpenSmsDraft && reportView === 'absent') {
      onOpenSmsDraft(st.studentId);
      return;
    }
    const clsName = getClassNameLocalized(st.classId, language, classes);
    const body =
      reportView === 'late'
        ? pickLang(
            `অভিভাবক আসসালামু আলাইকুম, আপনার সন্তান ${st.nameBangla} (${clsName}, রোল: ${localizeDigits(st.rollNo, 'bn')}) অদ্য ${formatDateLoc(selectedDate)} তারিখে ${formatTime12HourLocalized(st.timeIn || '08:10', 'bn')} সময়ে (${formatNumLoc(st.lateMinutes || 0)} মিনিট বিলম্বে) বিদ্যালয়ে উপস্থিত হয়েছে।`,
            `Dear Guardian, your child ${st.nameEnglish || st.nameBangla} (${clsName}, Roll: ${st.rollNo}) arrived late today (${formatDateLoc(selectedDate)}) at ${formatTime12HourLocalized(st.timeIn || '08:10', 'en')} (${st.lateMinutes || 0} mins late).`
          )
        : pickLang(
            `অভিভাবক আসসালামু আলাইকুম, আপনার সন্তান ${st.nameBangla} (${clsName}, রোল: ${localizeDigits(st.rollNo, 'bn')}) অদ্য ${formatDateLoc(selectedDate)} তারিখে বিদ্যালয়ে অনুপস্থিত রয়েছে।`,
            `Dear Guardian, your child ${st.nameEnglish || st.nameBangla} (${clsName}, Roll: ${st.rollNo}) is absent today on ${formatDateLoc(selectedDate)}.`
          );
    setSmsResult(null);
    setSmsDraftModal({
      studentName: pickLang(st.nameBangla, st.nameEnglish),
      guardianPhone: st.guardianMobile || '',
      message: body,
    });
  };

  const handleSendReportSms = async () => {
    if (!smsDraftModal) return;
    const phone = smsDraftModal.guardianPhone.trim();
    const message = smsDraftModal.message.trim();
    if (!phone || !message) {
      setSmsResult({
        type: 'error',
        text: pickLang('অভিভাবকের মোবাইল নম্বর ও এসএমএস বার্তা লিখুন।', 'Please enter both guardian phone number and SMS message.'),
      });
      return;
    }
    setSendingSms(true);
    setSmsResult(null);
    try {
      const res = await smsService.sendSms(
        {
          targetType: 'custom',
          customPhones: [phone],
          message,
        },
        currentUser?.token || null,
        language
      );
      setSendingSms(false);
      if (res.success && (res.sentCount || 0) > 0) {
        setSmsResult({
          type: 'success',
          text: pickLang('এসএমএস সফলভাবে প্রেরণ করা হয়েছে।', 'SMS sent successfully via SMSGat.'),
        });
      } else {
        setSmsResult({
          type: 'error',
          text:
            res.results?.[0]?.errorMessage ||
            res.invalidNumbers?.[0]?.error ||
            res.message ||
            pickLang('এসএমএস পাঠানো ব্যর্থ হয়েছে।', 'Failed to send SMS.'),
        });
      }
    } catch (err: any) {
      setSendingSms(false);
      setSmsResult({
        type: 'error',
        text: err?.message || pickLang('এসএমএস পাঠাতে সমস্যা হয়েছে।', 'Error sending SMS.'),
      });
    }
  };

  const handleDownloadCsv = () => {
    if (!report) return;
    const headers = [
      'Report Type',
      'Category',
      'ID/Admission',
      'Name (English)',
      'Name (Bangla)',
      'Class/Designation',
      'Section/Type',
      'Roll/EmpID',
      'Contact Name',
      'Mobile',
      'Status',
      'Arrival Time',
      'Late Minutes',
      'Origin / Transition',
      'Date',
    ];
    const rows: string[][] = [];

    if (categoryFilter === 'all' || categoryFilter === 'students') {
      activeStudentsList.forEach((s) => {
        rows.push([
          reportView.toUpperCase(),
          'Student',
          s.admissionNo,
          s.nameEnglish,
          s.nameBangla,
          getClassNameLocalized(s.classId, 'en', classes),
          s.section,
          String(s.rollNo),
          s.guardianName,
          s.guardianMobile || 'Missing',
          s.status,
          s.timeIn || '-',
          String(s.lateMinutes ?? 0),
          s.wasOriginallyAutoAbsent
            ? 'Auto-Absent -> Late'
            : s.absenceOrigin === 'auto'
            ? 'Auto-Absent'
            : s.verifiedBy || 'Manual',
          selectedDate,
        ]);
      });
    }

    if (categoryFilter === 'all' || categoryFilter === 'teachers') {
      activeTeachersList.forEach((t) => {
        rows.push([
          reportView.toUpperCase(),
          t.entityType === 'staff' ? 'Staff' : 'Teacher',
          t.employeeId,
          t.nameEnglish,
          t.nameBangla,
          t.designation,
          t.entityType,
          t.employeeId,
          t.nameEnglish,
          t.mobile || 'Missing',
          t.status,
          t.timeIn || '-',
          String(t.lateMinutes ?? 0),
          t.wasOriginallyAutoAbsent
            ? 'Auto-Absent -> Late'
            : t.absenceOrigin === 'auto'
            ? 'Auto-Absent'
            : t.verifiedBy || 'Manual',
          selectedDate,
        ]);
      });
    }

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) =>
          row
            .map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`)
            .join(',')
        )
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `daily-${reportView}-report-${selectedDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderAuditHistory = (recordId: string, auditTrail?: DailyAttendanceAuditEntry[]) => {
    if (!auditTrail || auditTrail.length === 0 || expandedAuditId !== recordId) return null;
    return (
      <div className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] space-y-1.5">
        <div className="font-bold text-slate-700 flex items-center gap-1">
          <History className="w-3.5 h-3.5 text-slate-500" />
          <span>{pickLang('হাজিরা পরিবর্তনের অডিট ইতিহাস', 'Attendance Audit Trail')}</span>
        </div>
        {auditTrail.map((entry, idx) => (
          <div key={idx} className="text-slate-600 border-t border-slate-200/80 pt-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-semibold text-slate-800">{entry.modifiedBy}</span>
              <span className="font-mono text-[10px] text-slate-500">
                {new Date(entry.timestamp).toLocaleString(language === 'bn' ? 'bn-BD' : 'en-US', {
                  timeZone: 'Asia/Dhaka',
                })}
              </span>
            </div>
            {(entry.oldStatus || entry.newStatus) && (
              <div className="font-mono text-[10px] font-bold text-amber-800">
                {entry.oldStatus || 'none'} &rarr; {entry.newStatus || 'updated'}
              </div>
            )}
            <div className="text-slate-600">{entry.reason}</div>
          </div>
        ))}
      </div>
    );
  };

  const summary = report?.summary;
  const totalLateCount =
    summary?.totalLateCount ??
    (summary ? summary.studentsLate + summary.teachersLate + summary.staffLate : 0);
  const totalPresentCount =
    summary?.totalPresentCount ??
    (summary ? summary.studentsPresent + summary.teachersPresent + summary.staffPresent : 0);

  const visibleClassSummary = useMemo(() => {
    const all = report?.classWiseSummary || [];
    if (classFilter === 'all') return all;
    return all.filter((c) => c.classId === classFilter);
  }, [report?.classWiseSummary, classFilter]);

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            {reportView === 'absent' ? (
              <UserX className="w-5 h-5 text-rose-700" />
            ) : reportView === 'late' ? (
              <Clock className="w-5 h-5 text-amber-700" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
            )}
            <span>
              {reportView === 'absent'
                ? pickLang('দৈনিক অনুপস্থিতি রিপোর্ট (অটো-অ্যাবসেন্ট ও কল)', 'Daily Absence Report (Auto-Absent & Direct Call)')
                : reportView === 'late'
                ? pickLang('দৈনিক বিলম্ব (লেট) রিপোর্ট', 'Daily Late Arrival Report')
                : pickLang('দৈনিক উপস্থিতি রিপোর্ট', 'Daily Present Report')}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {pickLang(
              `শিক্ষার্থী খোলার সময়: ${formatTime12HourLocalized(report?.studentOpeningTime || '08:00', 'bn')} · দেরি সীমা: ${formatTime12HourLocalized(report?.studentLateCutoff || '08:10', 'bn')} · অটো-অ্যাবসেন্ট: ${formatTime12HourLocalized(report?.studentDeadline || '08:30', 'bn')} (Asia/Dhaka)`,
              `Student Opening: ${formatTime12HourLocalized(report?.studentOpeningTime || '08:00', 'en')} · Late Cutoff: ${formatTime12HourLocalized(report?.studentLateCutoff || '08:10', 'en')} · Deadline: ${formatTime12HourLocalized(report?.studentDeadline || '08:30', 'en')} (Asia/Dhaka)`
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap no-print">
          {isHeadteacherAuthenticated && (
            <button
              type="button"
              onClick={handleTriggerAutoAbsence}
              disabled={runningAuto}
              className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {runningAuto
                  ? pickLang('প্রক্রিয়া চলছে...', 'Evaluating...')
                  : pickLang('অটো-অ্যাবসেন্ট যাচাই চালান', 'Evaluate Auto-Absence')}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={loadReport}
            disabled={loading}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg border border-slate-300 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{pickLang('রিফ্রেশ', 'Refresh')}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={!report}
            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold rounded-lg border border-emerald-300 flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{pickLang('CSV ডাউনলোড', 'Download CSV')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg border border-slate-300 flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{pickLang('প্রিন্ট', 'Print')}</span>
          </button>
        </div>
      </div>

      {/* Single-Box Vertical Menu Switcher for Present / Late / Absent Reports */}
      <div className="no-print">
        <VerticalMenuBox
          title={pickLang('দৈনিক হাজিরা রিপোর্ট নির্বাচন', 'Daily Attendance Reports')}
          activeId={reportView}
          items={[
            {
              id: 'absent',
              label: pickLang('দৈনিক অনুপস্থিতি রিপোর্ট (অটো-অ্যাবসেন্ট ও কল)', 'Daily Absence Report'),
              subtitle: pickLang('অনুপস্থিত শিক্ষার্থী, শিক্ষক ও কর্মচারী তালিকা এবং সরাসরি ফোন কল', 'Absent students, teachers & staff with class-wise counts and direct call'),
              meta: summary ? formatNumLoc(summary.totalAbsenceCount) : undefined,
              tone: summary && summary.totalAbsenceCount > 0 ? 'danger' : 'default',
              icon: UserX,
              onClick: () => setReportView('absent'),
            },
            {
              id: 'late',
              label: pickLang('দৈনিক বিলম্ব (লেট) রিপোর্ট', 'Daily Late Report'),
              subtitle: pickLang('আগমনের সময়, কত মিনিট দেরি ও অটো-অ্যাবসেন্ট হতে রূপান্তরিত রেকর্ড', 'Arrival time, minutes late, guardian call and post-deadline updates'),
              meta: summary ? formatNumLoc(totalLateCount) : undefined,
              tone: totalLateCount > 0 ? 'amber' : 'default',
              icon: Clock,
              onClick: () => setReportView('late'),
            },
            {
              id: 'present',
              label: pickLang('দৈনিক উপস্থিতি রিপোর্ট', 'Daily Present Report'),
              subtitle: pickLang('যথাসময়ে আগত সকল শিক্ষার্থী, শিক্ষক ও কর্মচারীর যাচাইকৃত তালিকা', 'Verified on-time present students, teachers & staff'),
              meta: summary ? formatNumLoc(totalPresentCount) : undefined,
              tone: 'default',
              icon: CheckCircle2,
              onClick: () => setReportView('present'),
            },
          ]}
        />
      </div>

      {banner && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
            banner.type === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-emerald-50 border-emerald-300 text-emerald-900'
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="text-xs font-bold">✕</button>
        </div>
      )}

      {report?.isHoliday && (
        <div className="p-3.5 bg-amber-50 border border-amber-300 text-amber-950 rounded-xl flex items-start gap-3 text-xs">
          <Calendar className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">
              {pickLang('সরকারি বা সাপ্তাহিক ছুটির দিন — অটো-অ্যাবসেন্ট বন্ধ রয়েছে', 'Holiday / Closure Day — Auto-Absence Suspended')}
            </div>
            <div className="text-[11px] text-amber-800 mt-0.5">
              {report.holidayReason ||
                pickLang(
                  'ছুটির দিনে কোনো শিক্ষার্থী, শিক্ষক বা কর্মচারীকে স্বয়ংক্রিয়ভাবে অনুপস্থিত করা হয় না।',
                  'No automatic absence records are generated on Fridays, holidays, or approved closures.'
                )}
            </div>
          </div>
        </div>
      )}

      {/* Reconciled Summary Strip */}
      {summary && (
        <div className="space-y-3">
          {/* Primary Student Summary Cards (Total Students, Total Present = Present + Late, Total Late, Total Absent, Approved Leave) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500">{pickLang('মোট শিক্ষার্থী', 'Total Students')}</div>
              <div className="text-xl font-black text-slate-900 font-mono tabular-nums mt-0.5">
                {formatNumLoc(summary.totalStudents)}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {pickLang('সকল শ্রেণির সক্রিয় শিক্ষার্থী', 'Active enrolled across all classes')}
              </div>
            </div>
            <div className="bg-white p-3 rounded-xl border border-emerald-200">
              <div className="text-[11px] font-semibold text-emerald-800">{pickLang('মোট উপস্থিত (সঠিক + লেট)', 'Total Present')}</div>
              <div className="text-xl font-black text-emerald-800 font-mono tabular-nums mt-0.5">
                {formatNumLoc(summary.totalStudentsPresentCombined ?? summary.studentsPresent + summary.studentsLate)}
              </div>
              <div className="text-[10px] text-emerald-700 font-mono tabular-nums mt-0.5">
                {pickLang('যথাসময়ে:', 'On-Time:')} {formatNumLoc(summary.studentsPresent)} · {pickLang('বিলম্ব:', 'Late:')} {formatNumLoc(summary.studentsLate)}
              </div>
            </div>
            <div className="bg-white p-3 rounded-xl border border-amber-200">
              <div className="text-[11px] font-semibold text-amber-800">{pickLang('মোট বিলম্ব (লেট)', 'Total Late')}</div>
              <div className="text-xl font-black text-amber-800 font-mono tabular-nums mt-0.5">
                {formatNumLoc(summary.studentsLate)}
              </div>
              <div className="text-[10px] text-amber-700 mt-0.5">
                {pickLang('মোট উপস্থিতির অন্তর্ভুক্ত', 'Included in Total Present')}
              </div>
            </div>
            <div className="bg-white p-3 rounded-xl border border-rose-200">
              <div className="text-[11px] font-semibold text-rose-800">{pickLang('মোট অনুপস্থিত', 'Total Absent')}</div>
              <div className="text-xl font-black text-rose-700 font-mono tabular-nums mt-0.5">
                {formatNumLoc(summary.studentsAbsent)}
              </div>
              <div className="text-[10px] text-rose-700 mt-0.5">
                {pickLang('সকল শ্রেণি একত্রে', 'Absent across all classes')}
              </div>
            </div>
            <div className="bg-white p-3 rounded-xl border border-sky-200 col-span-2 sm:col-span-1">
              <div className="text-[11px] font-semibold text-sky-800">{pickLang('অনুমোদিত ছুটি', 'Approved Leave')}</div>
              <div className="text-xl font-black text-sky-800 font-mono tabular-nums mt-0.5">
                {formatNumLoc(summary.studentsOnLeave)}
              </div>
              <div className="text-[10px] text-slate-500 font-mono tabular-nums mt-0.5">
                {pickLang('অনির্ধারিত:', 'Unmarked:')} {formatNumLoc(summary.studentsNotMarked)}
              </div>
            </div>
          </div>

          {categoryFilter !== 'students' && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <div className="text-[10px] font-semibold text-slate-500">{pickLang('শিক্ষক ও কর্মচারী', 'Teachers & Staff')}</div>
                <div className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                  {formatNumLoc(summary.totalTeachers + summary.totalStaff)}
                </div>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-emerald-200">
                <div className="text-[10px] font-semibold text-emerald-800">{pickLang('শিক্ষক/স্টাফ উপস্থিত', 'T/S Total Present')}</div>
                <div className="text-base font-black text-emerald-800 font-mono tabular-nums mt-0.5">
                  {formatNumLoc(summary.teachersPresent + summary.staffPresent + summary.teachersLate + summary.staffLate)}
                </div>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-amber-200">
                <div className="text-[10px] font-semibold text-amber-800">{pickLang('শিক্ষক/স্টাফ বিলম্ব', 'T/S Late')}</div>
                <div className="text-base font-black text-amber-800 font-mono tabular-nums mt-0.5">
                  {formatNumLoc(summary.teachersLate + summary.staffLate)}
                </div>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-rose-200">
                <div className="text-[10px] font-semibold text-rose-800">{pickLang('শিক্ষক/স্টাফ অনুপস্থিত', 'T/S Absent')}</div>
                <div className="text-base font-black text-rose-700 font-mono tabular-nums mt-0.5">
                  {formatNumLoc(summary.teachersAbsent + summary.staffAbsent)}
                </div>
              </div>
              <div className="bg-slate-900 text-white p-2.5 rounded-xl border border-slate-800 col-span-2 sm:col-span-1">
                <div className="text-[10px] font-semibold text-slate-300">{pickLang('সর্বমোট অনুপস্থিতি', 'All Absences')}</div>
                <div className="text-base font-black font-mono tabular-nums mt-0.5">
                  {formatNumLoc(summary.totalAbsenceCount)}
                </div>
              </div>
            </div>
          )}

          <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600 flex items-center justify-between flex-wrap gap-2 tabular-nums">
            <span>
              {pickLang(
                `সমন্বিত হিসাব: যথাসময়ে (${formatNumLoc(summary.studentsPresent)}) + বিলম্ব (${formatNumLoc(summary.studentsLate)}) [= মোট উপস্থিত ${formatNumLoc(summary.studentsPresent + summary.studentsLate)}] + অনুপস্থিত (${formatNumLoc(summary.studentsAbsent)}) + ছুটি (${formatNumLoc(summary.studentsOnLeave)}) + অনির্ধারিত (${formatNumLoc(summary.studentsNotMarked)}) = মোট (${formatNumLoc(summary.totalStudents)})`,
                `Reconciliation: On-Time (${summary.studentsPresent}) + Late (${summary.studentsLate}) [= Total Present ${summary.studentsPresent + summary.studentsLate}] + Absent (${summary.studentsAbsent}) + Leave (${summary.studentsOnLeave}) + Not Marked (${summary.studentsNotMarked}) = Total (${summary.totalStudents})`
              )}
            </span>
            <span className={`font-bold ${report?.invariantValid ? 'text-emerald-700' : 'text-rose-700'}`}>
              {report?.invariantValid
                ? pickLang('১০০% হিসাব নির্ভুল', 'Balanced 1:1')
                : pickLang('হিসাব অসামঞ্জস্য', 'Check Totals')}
            </span>
          </div>
        </div>
      )}

      {/* Filter Controls */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 no-print">
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            {pickLang('তারিখ নির্বাচন', 'Report Date')}
          </label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg font-mono font-bold bg-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            {pickLang('ক্যাটাগরি', 'Category')}
          </label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | 'students' | 'teachers')}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg font-semibold bg-white"
          >
            <option value="all">{pickLang('সকল (শিক্ষার্থী, শিক্ষক ও কর্মচারী)', 'All (Students, Teachers & Staff)')}</option>
            <option value="students">{pickLang('শুধু শিক্ষার্থী', 'Students Only')}</option>
            <option value="teachers">{pickLang('শিক্ষক ও কর্মচারী', 'Teachers & Staff Only')}</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            {pickLang('শ্রেণি', 'Class')}
          </label>
          <select
            value={classFilter}
            disabled={categoryFilter === 'teachers'}
            onChange={(e) => setClassFilter(e.target.value)}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg font-semibold bg-white disabled:opacity-50"
          >
            <option value="all">{pickLang('সকল শ্রেণি', 'All Classes')}</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {pickLang(c.nameBangla, c.nameEnglish)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            {pickLang('শাখা', 'Section')}
          </label>
          <select
            value={sectionFilter}
            disabled={categoryFilter === 'teachers'}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg font-semibold bg-white disabled:opacity-50"
          >
            <option value="all">{pickLang('সকল শাখা', 'All Sections')}</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {getSectionNameLocalized(s.name, language)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            {pickLang('অনুসন্ধান (নাম / রোল)', 'Search (Name / Roll)')}
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickLang('নাম, রোল বা মোবাইল...', 'Name, roll or mobile...')}
              className="w-full py-2 pl-8 pr-3 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>
      </div>

      {/* Class-Wise Attendance Breakdown (shown in Absent Report when students are included) */}
      {reportView === 'absent' &&
        (categoryFilter === 'all' || categoryFilter === 'students') &&
        visibleClassSummary.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang('শ্রেণিভিত্তিক উপস্থিতি ও অনুপস্থিতি সারাংশ', 'Class-wise Attendance & Absence Breakdown')}
              </h3>
              <span className="text-[11px] text-slate-500 font-mono">{formatDateLoc(selectedDate)}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 uppercase font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">{pickLang('শ্রেণি', 'Class')}</th>
                    <th className="p-2.5 text-center">{pickLang('মোট', 'Enrolled')}</th>
                    <th className="p-2.5 text-center text-emerald-700">{pickLang('উপস্থিত', 'Present')}</th>
                    <th className="p-2.5 text-center text-amber-700">{pickLang('বিলম্ব', 'Late')}</th>
                    <th className="p-2.5 text-center text-rose-700">{pickLang('অনুপস্থিত', 'Absent')}</th>
                    <th className="p-2.5 text-center text-sky-700">{pickLang('ছুটি', 'Leave')}</th>
                    <th className="p-2.5 text-center text-slate-500">{pickLang('অনির্ধারিত', 'Not Marked')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums font-mono">
                  {visibleClassSummary.map((row) => (
                    <tr key={row.classId} className="hover:bg-slate-50">
                      <td className="p-2.5 font-sans font-bold text-slate-900">
                        {getClassNameLocalized(row.classId, language, classes)}
                      </td>
                      <td className="p-2.5 text-center font-bold text-slate-800">{formatNumLoc(row.enrolled)}</td>
                      <td className="p-2.5 text-center font-bold text-emerald-700">{formatNumLoc(row.present)}</td>
                      <td className="p-2.5 text-center font-bold text-amber-700">{formatNumLoc(row.late)}</td>
                      <td className="p-2.5 text-center font-bold text-rose-700">{formatNumLoc(row.absent)}</td>
                      <td className="p-2.5 text-center font-bold text-sky-700">{formatNumLoc(row.leave)}</td>
                      <td className="p-2.5 text-center font-semibold text-slate-500">{formatNumLoc(row.notMarked)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {/* Students Table for Selected Report View (Absent / Late / Present) */}
      {(categoryFilter === 'all' || categoryFilter === 'students') && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Users
                className={`w-4 h-4 ${
                  reportView === 'absent'
                    ? 'text-rose-700'
                    : reportView === 'late'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
                }`}
              />
              <span>
                {reportView === 'absent'
                  ? pickLang('অনুপস্থিত শিক্ষার্থীর তালিকা', 'Absent Students List')
                  : reportView === 'late'
                  ? pickLang('বিলম্বিত (লেট) শিক্ষার্থীর তালিকা', 'Late Students List')
                  : pickLang('উপস্থিত শিক্ষার্থীর তালিকা', 'Present Students List')}{' '}
                ({formatNumLoc(activeStudentsList.length)})
              </span>
            </h3>
            <span className="text-[11px] text-slate-500 font-mono">{formatDateLoc(selectedDate)}</span>
          </div>

          {activeStudentsList.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 space-y-1">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
              <p className="font-bold text-slate-700">
                {reportView === 'absent'
                  ? pickLang('নির্বাচিত ফিল্টারে কোনো অনুপস্থিত শিক্ষার্থী পাওয়া যায়নি।', 'No absent students match the selected date and filters.')
                  : reportView === 'late'
                  ? pickLang('নির্বাচিত ফিল্টারে কোনো বিলম্বিত শিক্ষার্থী পাওয়া যায়নি।', 'No late students match the selected date and filters.')
                  : pickLang('নির্বাচিত ফিল্টারে কোনো উপস্থিত শিক্ষার্থী পাওয়া যায়নি।', 'No present students match the selected date and filters.')}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 uppercase font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-3">{pickLang('শিক্ষার্থী', 'Student')}</th>
                    <th className="p-3">{pickLang('শ্রেণি, শাখা ও রোল', 'Class, Section & Roll')}</th>
                    <th className="p-3">{pickLang('অভিভাবক ও মোবাইল', 'Guardian & Mobile')}</th>
                    {reportView === 'absent' ? (
                      <th className="p-3">{pickLang('অনুপস্থিতির তারিখ', 'Absence Date')}</th>
                    ) : (
                      <th className="p-3">{pickLang('আগমন সময় ও বিলম্ব', 'Arrival & Late Mins')}</th>
                    )}
                    <th className="p-3">{pickLang('উৎস / স্থিতি', 'Origin / Status')}</th>
                    <th className="p-3 text-right no-print">{pickLang('পদক্ষেপ', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeStudentsList.map((st) => {
                    const telHref = sanitizePhoneForTel(st.guardianMobile);
                    const displayName = pickLang(st.nameBangla, st.nameEnglish);
                    const hasAudit = (st.auditTrail?.length || 0) > 0;
                    return (
                      <tr key={st.recordId} className="hover:bg-slate-50 align-top">
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar type="student" id={st.studentId} name={displayName} size="sm" />
                            <div>
                              <div className="font-bold text-slate-900">{displayName}</div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {pickLang('ভর্তি নং:', 'ID:')} {st.admissionNo}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-800">
                            {getClassNameLocalized(st.classId, language, classes)}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                            {getSectionNameLocalized(st.section, language)} · {pickLang('রোল', 'Roll')}: {formatNumLoc(st.rollNo)}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-800">{st.guardianName || '—'}</div>
                          {telHref ? (
                            <div className="font-mono font-bold text-slate-900 text-[11px]">
                              {localizeDigits(st.guardianMobile, language)}
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1 text-[11px] text-amber-800 font-semibold mt-0.5">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              <span>{pickLang('অভিভাবকের মোবাইল নম্বর নেই', 'Guardian mobile missing')}</span>
                            </div>
                          )}
                        </td>
                        {reportView === 'absent' ? (
                          <td className="p-3 font-mono tabular-nums font-bold text-rose-800 whitespace-nowrap">
                            {formatDateLoc(selectedDate)}
                          </td>
                        ) : (
                          <td className="p-3 font-mono tabular-nums">
                            <div className="font-bold text-slate-900">
                              {st.timeIn ? formatTime12HourLocalized(st.timeIn, language) : '—'}
                            </div>
                            {st.status === 'late' && (
                              <div className="text-[11px] font-bold text-amber-800">
                                +{formatNumLoc(st.lateMinutes || 0)} {pickLang('মিনিট দেরি', 'min late')}
                              </div>
                            )}
                          </td>
                        )}
                        <td className="p-3">
                          <div className="flex flex-col items-start gap-1">
                            {st.status === 'absent' ? (
                              <span
                                className={`inline-block px-2 py-0.5 rounded border text-[11px] font-bold ${
                                  st.absenceOrigin === 'auto'
                                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                                    : 'bg-amber-50 text-amber-900 border-amber-300'
                                }`}
                              >
                                {st.absenceOrigin === 'auto'
                                  ? pickLang('স্বয়ংক্রিয় অনুপস্থিত', 'Auto-Absent')
                                  : pickLang('ম্যানুয়াল অনুপস্থিত', 'Manual Absent')}
                              </span>
                            ) : st.status === 'late' ? (
                              <span className="inline-block px-2 py-0.5 rounded border text-[11px] font-bold bg-amber-50 text-amber-900 border-amber-300">
                                {st.wasOriginallyAutoAbsent
                                  ? pickLang('অটো-অ্যাবসেন্ট → বিলম্ব', 'Auto-Absent → Late')
                                  : pickLang('বিলম্বিত উপস্থিতি', 'Late Arrival')}
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded border text-[11px] font-bold bg-emerald-50 text-emerald-800 border-emerald-300">
                                {pickLang('যথাসময়ে উপস্থিত', 'Present (On Time)')}
                              </span>
                            )}
                            {hasAudit && (
                              <button
                                type="button"
                                onClick={() => setExpandedAuditId(expandedAuditId === st.recordId ? null : st.recordId)}
                                className="text-[10px] font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 no-print"
                              >
                                <History className="w-3 h-3" />
                                <span>
                                  {expandedAuditId === st.recordId
                                    ? pickLang('ইতিহাস লুকান', 'Hide Audit')
                                    : pickLang(`অডিট (${formatNumLoc(st.auditTrail?.length || 0)})`, `Audit (${st.auditTrail?.length || 0})`)}
                                </span>
                              </button>
                            )}
                          </div>
                          {renderAuditHistory(st.recordId, st.auditTrail)}
                        </td>
                        <td className="p-3 text-right no-print">
                          <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                            {telHref ? (
                              <a
                                href={`tel:${telHref}`}
                                className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold rounded-lg inline-flex items-center gap-1"
                              >
                                <PhoneCall className="w-3 h-3" />
                                <span>{pickLang('কল দিন', 'Direct Call')}</span>
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setBanner({
                                    type: 'error',
                                    text: pickLang(
                                      `সতর্কতা: ${displayName} এর অভিভাবকের বৈধ মোবাইল নম্বর ডাটাবেসে সংরক্ষিত নেই।`,
                                      `Warning: No valid guardian phone number is saved for ${displayName}.`
                                    ),
                                  });
                                  setTimeout(() => setBanner(null), 4500);
                                }}
                                className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-bold rounded-lg border border-amber-300 inline-flex items-center gap-1"
                              >
                                <AlertTriangle className="w-3 h-3 text-amber-700" />
                                <span>{pickLang('নম্বর নেই', 'No Phone')}</span>
                              </button>
                            )}
                            {reportView !== 'present' && (
                              <button
                                type="button"
                                onClick={() => handleCopySms(st)}
                                className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-bold rounded-lg inline-flex items-center gap-1"
                                title={pickLang('এসএমএস বার্তা খসড়া', 'SMS Draft')}
                              >
                                <MessageSquare className="w-3 h-3 text-amber-700" />
                                <span>{pickLang('এসএমএস', 'SMS')}</span>
                              </button>
                            )}
                            {isHeadteacherAuthenticated && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCorrectionTarget({
                                    personId: st.studentId,
                                    personType: 'student',
                                    date: selectedDate,
                                  })
                                }
                                className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold rounded-lg inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>{pickLang('সংশোধন', 'Correct')}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Teachers & Staff Table for Selected Report View */}
      {(categoryFilter === 'all' || categoryFilter === 'teachers') && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserCheck
                className={`w-4 h-4 ${
                  reportView === 'absent'
                    ? 'text-rose-700'
                    : reportView === 'late'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
                }`}
              />
              <span>
                {reportView === 'absent'
                  ? pickLang('অনুপস্থিত শিক্ষক ও কর্মচারীর তালিকা', 'Absent Teachers & Staff List')
                  : reportView === 'late'
                  ? pickLang('বিলম্বিত (লেট) শিক্ষক ও কর্মচারীর তালিকা', 'Late Teachers & Staff List')
                  : pickLang('উপস্থিত শিক্ষক ও কর্মচারীর তালিকা', 'Present Teachers & Staff List')}{' '}
                ({formatNumLoc(activeTeachersList.length)})
              </span>
            </h3>
            <span className="text-[11px] text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
              {isHeadteacherAuthenticated
                ? pickLang('প্রধান শিক্ষক সংশোধন সক্রিয়', 'Headteacher Correction Enabled')
                : pickLang('প্রদর্শনী মোড (শুধুমাত্র দেখার জন্য)', 'Read-Only View')}
            </span>
          </div>

          {activeTeachersList.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 space-y-1">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
              <p className="font-bold text-slate-700">
                {reportView === 'absent'
                  ? pickLang('নির্বাচিত তারিখে কোনো শিক্ষক বা কর্মচারী অনুপস্থিত নেই।', 'No teachers or staff are marked absent on the selected date.')
                  : reportView === 'late'
                  ? pickLang('নির্বাচিত তারিখে কোনো শিক্ষক বা কর্মচারী বিলম্বিত নন।', 'No teachers or staff arrived late on the selected date.')
                  : pickLang('নির্বাচিত তারিখে কোনো উপস্থিত শিক্ষক বা কর্মচারীর রেকর্ড নেই।', 'No teachers or staff are recorded as on-time present on the selected date.')}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 uppercase font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-3">{pickLang('শিক্ষক / কর্মচারী', 'Teacher / Staff')}</th>
                    <th className="p-3">{pickLang('পদবি ও বিভাগ', 'Designation & Category')}</th>
                    <th className="p-3">{pickLang('ব্যক্তিগত মোবাইল', 'Personal Mobile')}</th>
                    {reportView !== 'absent' && (
                      <th className="p-3">{pickLang('আগমন সময় ও বিলম্ব', 'Arrival & Late Mins')}</th>
                    )}
                    <th className="p-3">{pickLang('উৎস / স্থিতি', 'Origin / Status')}</th>
                    <th className="p-3 text-right no-print">{pickLang('পদক্ষেপ', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeTeachersList.map((item: DailyReportTeacherItem) => {
                    const telHref = sanitizePhoneForTel(item.mobile);
                    const displayName = pickLang(item.nameBangla, item.nameEnglish);
                    const hasAudit = (item.auditTrail?.length || 0) > 0;
                    return (
                      <tr key={item.recordId} className="hover:bg-slate-50 align-top">
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar type="teacher" id={item.entityId} name={displayName} size="sm" />
                            <div>
                              <div className="font-bold text-slate-900">{displayName}</div>
                              <div className="text-[11px] text-slate-500 font-mono">{item.employeeId}</div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-800">
                            {getDesignationLocalized(item.designation, language)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.entityType === 'staff'
                              ? pickLang('সহায়ক কর্মচারী', 'Staff')
                              : pickLang('শিক্ষক', 'Teacher')}
                          </div>
                        </td>
                        <td className="p-3">
                          {telHref ? (
                            <span className="font-mono font-bold text-slate-900">
                              {localizeDigits(item.mobile, language)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-800 font-semibold">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              {pickLang('মোবাইল নম্বর অনুপস্থিত', 'Valid mobile unavailable')}
                            </span>
                          )}
                        </td>
                        {reportView !== 'absent' && (
                          <td className="p-3 font-mono tabular-nums">
                            <div className="font-bold text-slate-900">
                              {item.timeIn ? formatTime12HourLocalized(item.timeIn, language) : '—'}
                            </div>
                            {item.status === 'late' && (
                              <div className="text-[11px] font-bold text-amber-800">
                                +{formatNumLoc(item.lateMinutes || 0)} {pickLang('মিনিট দেরি', 'min late')}
                              </div>
                            )}
                          </td>
                        )}
                        <td className="p-3">
                          <div className="flex flex-col items-start gap-1">
                            {item.status === 'absent' ? (
                              <span
                                className={`inline-block px-2 py-0.5 rounded border text-[11px] font-bold ${
                                  item.absenceOrigin === 'auto'
                                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                                    : 'bg-amber-50 text-amber-900 border-amber-300'
                                }`}
                              >
                                {item.absenceOrigin === 'auto'
                                  ? pickLang('স্বয়ংক্রিয় অনুপস্থিত', 'Auto-Absent')
                                  : pickLang('ম্যানুয়াল অনুপস্থিত', 'Manual Absent')}
                              </span>
                            ) : item.status === 'late' ? (
                              <span className="inline-block px-2 py-0.5 rounded border text-[11px] font-bold bg-amber-50 text-amber-900 border-amber-300">
                                {item.wasOriginallyAutoAbsent
                                  ? pickLang('অটো-অ্যাবসেন্ট → বিলম্ব', 'Auto-Absent → Late')
                                  : pickLang('বিলম্বিত উপস্থিতি', 'Late Arrival')}
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded border text-[11px] font-bold bg-emerald-50 text-emerald-800 border-emerald-300">
                                {pickLang('যথাসময়ে উপস্থিত', 'Present (On Time)')}
                              </span>
                            )}
                            {hasAudit && (
                              <button
                                type="button"
                                onClick={() => setExpandedAuditId(expandedAuditId === item.recordId ? null : item.recordId)}
                                className="text-[10px] font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 no-print"
                              >
                                <History className="w-3 h-3" />
                                <span>
                                  {expandedAuditId === item.recordId
                                    ? pickLang('ইতিহাস লুকান', 'Hide Audit')
                                    : pickLang(`অডিট (${formatNumLoc(item.auditTrail?.length || 0)})`, `Audit (${item.auditTrail?.length || 0})`)}
                                </span>
                              </button>
                            )}
                          </div>
                          {renderAuditHistory(item.recordId, item.auditTrail)}
                        </td>
                        <td className="p-3 text-right no-print">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {telHref ? (
                              <a
                                href={`tel:${telHref}`}
                                className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold rounded-lg inline-flex items-center gap-1"
                              >
                                <PhoneCall className="w-3 h-3" />
                                <span>{pickLang('কল দিন', 'Direct Call')}</span>
                              </a>
                            ) : (
                              <span className="px-2 py-1 bg-slate-100 text-slate-500 text-[10px] font-semibold rounded border border-slate-200">
                                {pickLang('কল অনুপলব্ধ', 'No Phone')}
                              </span>
                            )}
                            {isHeadteacherAuthenticated && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCorrectionTarget({
                                    personId: item.entityId,
                                    personType: item.entityType,
                                    date: selectedDate,
                                  })
                                }
                                className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold rounded-lg inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>{pickLang('সংশোধন', 'Correct')}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {correctionTarget && (
        <HeadteacherAttendanceCorrectionModal
          targetPersonId={correctionTarget.personId}
          targetType={correctionTarget.personType}
          targetDate={correctionTarget.date}
          onClose={() => {
            setCorrectionTarget(null);
            loadReport();
          }}
        />
      )}

      {smsDraftModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-emerald-700" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {pickLang('অভিভাবককে এসএমএস পাঠান', 'Send Guardian SMS')}
                  </h3>
                  <p className="text-[11px] text-slate-500">{smsDraftModal.studentName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSmsDraftModal(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {pickLang('অভিভাবকের মোবাইল নম্বর', 'Guardian Phone Number')}
                </label>
                <input
                  type="text"
                  value={smsDraftModal.guardianPhone}
                  onChange={(e) => setSmsDraftModal({ ...smsDraftModal, guardianPhone: e.target.value })}
                  placeholder="017XXXXXXXX / 88017XXXXXXXX"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {pickLang('এসএমএস বার্তা', 'SMS Message')}
                </label>
                <textarea
                  rows={4}
                  value={smsDraftModal.message}
                  onChange={(e) => setSmsDraftModal({ ...smsDraftModal, message: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              {smsResult && (
                <div
                  className={`p-2.5 rounded-lg text-xs font-semibold border ${
                    smsResult.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  {smsResult.text}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(smsDraftModal.message);
                    setSmsResult({
                      type: 'success',
                      text: pickLang('বার্তাটি কপি করা হয়েছে।', 'Message copied to clipboard.'),
                    });
                  }}
                  className="px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{pickLang('কপি করুন', 'Copy')}</span>
                </button>
                <button
                  type="button"
                  disabled={sendingSms}
                  onClick={handleSendReportSms}
                  className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {sendingSms ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>{sendingSms ? pickLang('পাঠানো হচ্ছে...', 'Sending...') : pickLang('এখনই এসএমএস পাঠান', 'Send SMS Now')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
