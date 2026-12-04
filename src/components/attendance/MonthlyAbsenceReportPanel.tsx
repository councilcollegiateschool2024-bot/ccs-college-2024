import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSchool } from '../../context/SchoolContext';
import {
  MonthlyAbsenceReportData,
  MonthlyAbsenceStudentItem,
  Student,
  StudentAttendanceRecord,
} from '../../types';
import { UserAvatar } from '../common/UserAvatar';
import { SchoolHeader } from '../SchoolHeader';
import { StudentMonthlyAttendanceCalendar } from './StudentMonthlyAttendanceCalendar';
import { getClassNameLocalized, getSectionNameLocalized } from '../../data/translations';
import { getDhakaMonthDates, getDhakaNow, getMonthName, localizeDigits } from '../../utils/dateUtils';
import {
  PhoneCall,
  AlertTriangle,
  Search,
  Printer,
  Download,
  RefreshCw,
  Calendar,
  UserX,
  CheckCircle2,
  CalendarDays,
} from 'lucide-react';

interface MonthlyAbsenceReportPanelProps {
  defaultClassId?: string;
  defaultSection?: string;
}

const sanitizePhoneForTel = (raw?: string): string | null => {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10) return null;
  return raw.trim().startsWith('+') ? `+${digits}` : digits;
};

export const MonthlyAbsenceReportPanel: React.FC<MonthlyAbsenceReportPanelProps> = ({
  defaultClassId = 'all',
  defaultSection = 'all',
}) => {
  const {
    activeStudentsList,
    students,
    classes,
    sections,
    studentAttendance,
    leaveApplications,
    fetchMonthlyAbsenceReport,
    isDateHolidayOrOff,
    currentRole,
    currentUser,
    activeStudentId,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const dhakaNow = useMemo(() => getDhakaNow(), []);
  const [dhakaYear, dhakaMonth] = useMemo(() => dhakaNow.dateISO.split('-').map(Number), [dhakaNow.dateISO]);

  const [selectedYear, setSelectedYear] = useState<number>(dhakaYear);
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(Math.max(0, (dhakaMonth || 1) - 1));
  const [selectedClass, setSelectedClass] = useState<string>(defaultClassId || 'all');
  const [selectedSection, setSelectedSection] = useState<string>(defaultSection || 'all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [serverReport, setServerReport] = useState<MonthlyAbsenceReportData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [warningNotice, setWarningNotice] = useState<string | null>(null);

  const calendarSectionRef = useRef<HTMLDivElement | null>(null);

  const monthNames = useMemo(
    () => Array.from({ length: 12 }, (_, idx) => getMonthName(idx, language)),
    [language]
  );

  const loadFromServer = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchMonthlyAbsenceReport({
        year: selectedYear,
        month: selectedMonthIndex + 1,
        classId: selectedClass,
        section: selectedSection,
      });
      if (res) {
        setServerReport(res);
      }
    } finally {
      setLoading(false);
    }
  }, [fetchMonthlyAbsenceReport, selectedYear, selectedMonthIndex, selectedClass, selectedSection]);

  useEffect(() => {
    loadFromServer();
  }, [loadFromServer, studentAttendance, leaveApplications]);

  const classOrderMap = useMemo(() => {
    const m = new Map<string, number>();
    classes.forEach((cls, idx) => m.set(cls.id, idx));
    return m;
  }, [classes]);

  // Role-safe active students pool
  const roleScopedActiveStudents = useMemo(() => {
    const base = activeStudentsList.length > 0 ? activeStudentsList : students.filter((s) => s.status === 'active');
    if (currentRole === 'student' && currentUser?.userId) {
      const self = base.filter((s) => s.id === currentUser.userId || s.id === activeStudentId);
      if (self.length > 0) return self;
    }
    return base;
  }, [activeStudentsList, students, currentRole, currentUser?.userId, activeStudentId]);

  // Filtered students for both Calendar Student Selector & Summary Tables
  const filteredCalendarStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roleScopedActiveStudents
      .filter((s) => {
        if (selectedClass !== 'all' && s.classId !== selectedClass) return false;
        if (selectedSection !== 'all' && (s.section || 'A') !== selectedSection) return false;
        if (q) {
          return (
            s.nameBangla.toLowerCase().includes(q) ||
            s.nameEnglish.toLowerCase().includes(q) ||
            String(s.rollNo).includes(q) ||
            (s.admissionNo || '').toLowerCase().includes(q) ||
            (s.mobile || '').toLowerCase().includes(q) ||
            (s.guardianName || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const ordA = classOrderMap.get(a.classId) ?? 99;
        const ordB = classOrderMap.get(b.classId) ?? 99;
        if (ordA !== ordB) return ordA - ordB;
        return (a.rollNo || 0) - (b.rollNo || 0);
      });
  }, [roleScopedActiveStudents, selectedClass, selectedSection, searchQuery, classOrderMap]);

  // Compute live authoritative class & student monthly summary from deduplicated records
  const report = useMemo<MonthlyAbsenceReportData>(() => {
    const monthPrefix = `${selectedYear}-${String(selectedMonthIndex + 1).padStart(2, '0')}`;
    const monthDays = getDhakaMonthDates(selectedYear, selectedMonthIndex);
    const validSchoolDates = new Set<string>();
    monthDays.forEach((day) => {
      if (day.isFuture) return;
      const hol = isDateHolidayOrOff(day.dateISO);
      if (!hol.isOff && !day.isFriday && !day.isHoliday) {
        validSchoolDates.add(day.dateISO);
      }
    });

    const filteredEnrolled = roleScopedActiveStudents.filter(
      (s) =>
        (selectedClass === 'all' || s.classId === selectedClass) &&
        (selectedSection === 'all' || (s.section || 'A') === selectedSection)
    );

    const dedupedByKey = new Map<string, StudentAttendanceRecord>();
    studentAttendance.forEach((rec) => {
      if (!rec || !rec.studentId || !rec.date || !rec.date.startsWith(monthPrefix)) return;
      const key = `${rec.studentId}__${rec.date}`;
      const existing = dedupedByKey.get(key);
      if (!existing) {
        dedupedByKey.set(key, rec);
        return;
      }
      if (existing.status === 'not_marked' && rec.status !== 'not_marked') {
        dedupedByKey.set(key, rec);
      } else if (
        (rec.status === 'present' || rec.status === 'late') &&
        existing.status !== 'present' &&
        existing.status !== 'late'
      ) {
        dedupedByKey.set(key, rec);
      } else if ((rec.auditTrail?.length || 0) >= (existing.auditTrail?.length || 0)) {
        dedupedByKey.set(key, rec);
      }
    });

    const recordsByStudent = new Map<string, StudentAttendanceRecord[]>();
    dedupedByKey.forEach((rec) => {
      const arr = recordsByStudent.get(rec.studentId) || [];
      arr.push(rec);
      recordsByStudent.set(rec.studentId, arr);
    });

    const approvedLeaves = leaveApplications.filter(
      (l) => l.status === 'approved' && (l.applicantType === 'student' || !l.applicantType)
    );
    const hasApprovedLeave = (stId: string, stNameBn: string, dateISO: string) =>
      approvedLeaves.some(
        (l) =>
          (l.applicantId === stId || l.applicantName === stNameBn) &&
          dateISO >= l.startDate &&
          dateISO <= l.endDate
      );

    const classBuckets = new Map<
      string,
      { classId: string; enrolledStudents: number; absentStudentsCount: number; totalAbsentDays: number; leaveDays: number }
    >();
    classes.forEach((cls) => {
      if (selectedClass === 'all' || selectedClass === cls.id) {
        classBuckets.set(cls.id, {
          classId: cls.id,
          enrolledStudents: 0,
          absentStudentsCount: 0,
          totalAbsentDays: 0,
          leaveDays: 0,
        });
      }
    });

    const absentStudents: MonthlyAbsenceStudentItem[] = [];
    let totalAbsenceDays = 0;
    let totalApprovedLeaveDays = 0;

    filteredEnrolled.forEach((st) => {
      if (!classBuckets.has(st.classId)) {
        classBuckets.set(st.classId, {
          classId: st.classId,
          enrolledStudents: 0,
          absentStudentsCount: 0,
          totalAbsentDays: 0,
          leaveDays: 0,
        });
      }
      const bucket = classBuckets.get(st.classId)!;
      bucket.enrolledStudents++;

      const stRecs = recordsByStudent.get(st.id) || [];
      const absentDates: string[] = [];
      let leaveDays = 0;
      let onTimePresent = 0;
      let lateDays = 0;

      stRecs.forEach((r) => {
        if (r.status === 'present') {
          onTimePresent++;
          return;
        }
        if (r.status === 'late') {
          lateDays++;
          return;
        }
        if (!validSchoolDates.has(r.date)) return;
        if (r.status === 'leave' || r.status === 'excused' || hasApprovedLeave(st.id, st.nameBangla, r.date)) {
          leaveDays++;
        } else if (r.status === 'absent') {
          absentDates.push(r.date);
        }
      });

      absentDates.sort();
      bucket.leaveDays += leaveDays;
      totalApprovedLeaveDays += leaveDays;

      if (absentDates.length > 0) {
        bucket.absentStudentsCount++;
        bucket.totalAbsentDays += absentDates.length;
        totalAbsenceDays += absentDates.length;
      }

      if (absentDates.length > 0 || onTimePresent > 0 || lateDays > 0 || leaveDays > 0) {
        absentStudents.push({
          studentId: st.id,
          admissionNo: st.admissionNo || '',
          nameBangla: st.nameBangla,
          nameEnglish: st.nameEnglish,
          classId: st.classId,
          section: st.section || 'A',
          rollNo: st.rollNo,
          photoUrl: st.photoUrl,
          guardianName: st.guardianName || st.fatherName || st.motherName || '',
          guardianMobile: st.mobile || '',
          absentDays: absentDates.length,
          absentDates,
          leaveDays,
          presentDays: onTimePresent + lateDays, // Late counts as Present too
          lateDays,
        });
      }
    });

    absentStudents.sort((a, b) => {
      const ordA = classOrderMap.get(a.classId) ?? 99;
      const ordB = classOrderMap.get(b.classId) ?? 99;
      if (ordA !== ordB) return ordA - ordB;
      if (b.absentDays !== a.absentDays) return b.absentDays - a.absentDays;
      return (a.rollNo || 0) - (b.rollNo || 0);
    });

    if (
      absentStudents.length === 0 &&
      serverReport &&
      serverReport.year === selectedYear &&
      serverReport.month === selectedMonthIndex + 1 &&
      serverReport.absentStudents.length > 0
    ) {
      return serverReport;
    }

    return {
      year: selectedYear,
      month: selectedMonthIndex + 1,
      totalWorkingDays: validSchoolDates.size,
      totalEnrolledStudents: filteredEnrolled.length,
      totalAbsentStudents: absentStudents.filter((s) => s.absentDays > 0).length,
      totalAbsenceDays,
      totalApprovedLeaveDays,
      classWiseSummary: Array.from(classBuckets.values()),
      absentStudents,
    };
  }, [
    selectedYear,
    selectedMonthIndex,
    selectedClass,
    selectedSection,
    roleScopedActiveStudents,
    classes,
    classOrderMap,
    studentAttendance,
    leaveApplications,
    isDateHolidayOrOff,
    serverReport,
  ]);

  const filteredReportRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return report.absentStudents;
    return report.absentStudents.filter((s) => {
      return (
        s.nameBangla.toLowerCase().includes(q) ||
        s.nameEnglish.toLowerCase().includes(q) ||
        String(s.rollNo).includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        s.guardianMobile.toLowerCase().includes(q) ||
        s.guardianName.toLowerCase().includes(q)
      );
    });
  }, [report.absentStudents, searchQuery]);

  const handleMissingPhoneWarn = (st: { nameBangla: string; nameEnglish: string; rollNo: number }) => {
    const stName = pickLang(st.nameBangla, st.nameEnglish);
    setWarningNotice(
      pickLang(
        `সতর্কতা: ${stName} (রোল ${localizeDigits(st.rollNo, 'bn')}) এর অভিভাবকের বৈধ মোবাইল নম্বর ডাটাবেসে সংরক্ষিত নেই।`,
        `Warning: No valid guardian mobile number is registered in the database for ${stName} (Roll ${st.rollNo}).`
      )
    );
    setTimeout(() => setWarningNotice(null), 5000);
  };

  const handleInspectStudentCalendar = (stId: string) => {
    setSelectedStudentId(stId);
    calendarSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleExportCsv = () => {
    const headers = [
      'Student Name (English)',
      'Student Name (Bangla)',
      'Class',
      'Section',
      'Roll',
      'Total Present Days',
      'Total Late Days',
      'Total Absent Days',
      'Approved Leave Days',
      'Guardian Name',
      'Guardian Mobile',
    ];

    const rows = filteredReportRows.map((st) => [
      st.nameEnglish,
      st.nameBangla,
      getClassNameLocalized(st.classId, 'en', classes),
      st.section,
      String(st.rollNo),
      String(st.presentDays ?? 0),
      String(st.lateDays ?? 0),
      String(st.absentDays),
      String(st.leaveDays),
      st.guardianName,
      st.guardianMobile || 'Missing',
    ]);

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
    link.download = `monthly-attendance-report-${selectedYear}-${String(selectedMonthIndex + 1).padStart(2, '0')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const selectedClassLabel =
    selectedClass === 'all'
      ? pickLang('সকল শ্রেণি (প্লে – পঞ্চম)', 'All Classes (Play – Class 5)')
      : getClassNameLocalized(selectedClass, language, classes);

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-900/15 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-emerald-800 flex-shrink-0" />
            <span>
              {pickLang(
                `মাসিক উপস্থিতি ও ক্যালেন্ডার রিপোর্ট — ${monthNames[selectedMonthIndex]} ${formatNumLoc(selectedYear).replace(/,/g, '')}`,
                `Monthly Attendance Calendar Report — ${monthNames[selectedMonthIndex]} ${selectedYear}`
              )}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {pickLang(
              'শিক্ষার্থীভিত্তিক মাসিক উপস্থিতি ক্যালেন্ডার, দৈনিক রঙের সংকেত এবং শ্রেণিভিত্তিক সারাংশ',
              'Per-student monthly attendance calendar, color-coded daily statuses & class-wise summary'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap no-print">
          <button
            type="button"
            onClick={loadFromServer}
            disabled={loading}
            className="min-h-[40px] px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{pickLang('রিফ্রেশ', 'Refresh')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredReportRows.length === 0}
            className="min-h-[40px] px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold rounded-xl border border-emerald-300 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{pickLang('CSV ডাউনলোড', 'Download CSV')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] px-3 py-1.5 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-amber-300" />
            <span>{pickLang('প্রিন্ট', 'Print')}</span>
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block mb-4">
        <SchoolHeader
          variant="document"
          title={pickLang(
            `মাসিক উপস্থিতি প্রতিবেদন — ${monthNames[selectedMonthIndex]} ${formatNumLoc(selectedYear).replace(/,/g, '')}`,
            `Monthly Attendance Report — ${monthNames[selectedMonthIndex]} ${selectedYear}`
          )}
          subtitle={`${pickLang('শ্রেণি:', 'Class:')} ${selectedClassLabel} · ${pickLang('মোট কার্যদিবস:', 'Total School Days:')} ${formatNumLoc(report.totalWorkingDays)}`}
        />
      </div>

      {warningNotice && (
        <div className="p-3 rounded-xl border bg-amber-50 border-amber-300 text-amber-950 text-xs font-bold flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 flex-shrink-0" />
            <span>{warningNotice}</span>
          </div>
          <button type="button" onClick={() => setWarningNotice(null)} className="text-xs font-bold px-2">
            ✕
          </button>
        </div>
      )}

      {/* Primary Interactive Monthly Attendance Calendar View */}
      <div ref={calendarSectionRef}>
        <StudentMonthlyAttendanceCalendar
          students={filteredCalendarStudents}
          selectedClass={selectedClass}
          onSelectClass={(clsId) => {
            setSelectedClass(clsId);
            setSelectedStudentId('');
          }}
          selectedStudentId={selectedStudentId}
          onSelectStudentId={setSelectedStudentId}
          selectedYear={selectedYear}
          onChangeYear={setSelectedYear}
          selectedMonthIndex={selectedMonthIndex}
          onChangeMonthIndex={setSelectedMonthIndex}
          onMissingPhoneWarn={(st: Student) => handleMissingPhoneWarn(st)}
        />
      </div>

      {/* Search & Section Filter for Desktop Report Tables */}
      <div className="hidden md:grid bg-white p-3.5 rounded-2xl border border-slate-200 grid-cols-1 md:grid-cols-2 gap-3 no-print">
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            {pickLang('শাখা ফিল্টার', 'Section Filter')}
          </label>
          <select
            value={selectedSection}
            onChange={(e) => {
              setSelectedSection(e.target.value);
              setSelectedStudentId('');
            }}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl font-semibold bg-white"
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
            {pickLang('শিক্ষার্থী খুঁজুন (নাম / রোল / মোবাইল)', 'Search Student (Name / Roll / Mobile)')}
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickLang('নাম, রোল বা মোবাইল...', 'Name, roll or mobile...')}
              className="w-full py-2 pl-8 pr-3 text-xs border border-slate-300 rounded-xl bg-white"
            />
          </div>
        </div>
      </div>

      {/* Desktop View: Class-wise Monthly Summary Table */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-700" />
            <span>
              {pickLang('শ্রেণিভিত্তিক মাসিক উপস্থিতি সারাংশ', 'Monthly Class-wise Attendance Summary')}
            </span>
          </h3>
          {selectedClass !== 'all' && (
            <button
              type="button"
              onClick={() => {
                setSelectedClass('all');
                setSelectedStudentId('');
              }}
              className="text-xs font-bold text-emerald-800 hover:underline no-print cursor-pointer"
            >
              {pickLang('সকল শ্রেণি দেখুন', 'Show All Classes')}
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
              <tr>
                <th className="p-2.5">{pickLang('শ্রেণি', 'Class')}</th>
                <th className="p-2.5 text-center">{pickLang('সক্রিয় শিক্ষার্থী', 'Enrolled')}</th>
                <th className="p-2.5 text-center text-rose-700">{pickLang('অনুপস্থিত শিক্ষার্থী', 'Absent Students')}</th>
                <th className="p-2.5 text-center text-rose-800">{pickLang('মোট অনুপস্থিত দিন', 'Total Absent Days')}</th>
                <th className="p-2.5 text-center text-sky-700">{pickLang('অনুমোদিত ছুটি (দিন)', 'Approved Leave Days')}</th>
                <th className="p-2.5 text-right no-print">{pickLang('ফিল্টার', 'Filter')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums font-mono">
              {report.classWiseSummary.map((row) => (
                <tr key={row.classId} className="hover:bg-slate-50">
                  <td className="p-2.5 font-sans font-bold text-slate-900">
                    {getClassNameLocalized(row.classId, language, classes)}
                  </td>
                  <td className="p-2.5 text-center font-bold text-slate-800">{formatNumLoc(row.enrolledStudents)}</td>
                  <td className="p-2.5 text-center font-bold text-rose-700">{formatNumLoc(row.absentStudentsCount)}</td>
                  <td className="p-2.5 text-center font-bold text-rose-800">{formatNumLoc(row.totalAbsentDays)}</td>
                  <td className="p-2.5 text-center font-bold text-sky-700">{formatNumLoc(row.leaveDays)}</td>
                  <td className="p-2.5 text-right font-sans no-print">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedClass(selectedClass === row.classId ? 'all' : row.classId);
                        setSelectedStudentId('');
                      }}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                        selectedClass === row.classId
                          ? 'bg-emerald-800 text-white border-emerald-800'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {selectedClass === row.classId
                        ? pickLang('ফিল্টার সরান', 'All Classes')
                        : pickLang('নির্বাচন করুন', 'Select')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Desktop View: Per-Student Monthly Report Table (Clicking opens Student Monthly Calendar) */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <UserX className="w-4 h-4 text-emerald-800" />
            <span>
              {pickLang('শিক্ষার্থীভিত্তিক মাসিক উপস্থিতি তালিকা', 'Student Monthly Attendance Summary')} ({formatNumLoc(filteredReportRows.length)})
            </span>
          </h3>
          <span className="text-[11px] text-slate-500 font-mono">
            {monthNames[selectedMonthIndex]} {formatNumLoc(selectedYear).replace(/,/g, '')}
          </span>
        </div>

        {filteredReportRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 space-y-1.5">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
            <p className="font-bold text-slate-700">
              {pickLang(
                'নির্বাচিত মাস ও ফিল্টারে কোনো শিক্ষার্থীর হাজিরা রেকর্ড পাওয়া যায়নি।',
                'No student attendance records found for the selected month and filters.'
              )}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">{pickLang('শিক্ষার্থী', 'Student')}</th>
                  <th className="p-3">{pickLang('শ্রেণি ও রোল', 'Class & Roll')}</th>
                  <th className="p-3 text-center text-emerald-800">{pickLang('উপস্থিত', 'Present')}</th>
                  <th className="p-3 text-center text-amber-700">{pickLang('দেরি', 'Late')}</th>
                  <th className="p-3 text-center text-rose-700">{pickLang('অনুপস্থিত', 'Absent')}</th>
                  <th className="p-3">{pickLang('অভিভাবক ও মোবাইল', 'Guardian & Mobile')}</th>
                  <th className="p-3 text-right no-print">{pickLang('ক্যালেন্ডার ও কল', 'Calendar & Call')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReportRows.map((st) => {
                  const displayName = pickLang(st.nameBangla, st.nameEnglish);
                  const telHref = sanitizePhoneForTel(st.guardianMobile);
                  const isActiveRow = st.studentId === selectedStudentId;

                  return (
                    <tr
                      key={st.studentId}
                      className={`transition-colors align-middle ${
                        isActiveRow ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar type="student" id={st.studentId} name={displayName} size="sm" />
                          <div>
                            <div className="font-bold text-slate-900">{displayName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {pickLang('ভর্তি নং:', 'ID:')} {st.admissionNo || '—'}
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
                      <td className="p-3 text-center font-mono tabular-nums font-bold text-emerald-800">
                        {formatNumLoc(st.presentDays ?? 0)}
                      </td>
                      <td className="p-3 text-center font-mono tabular-nums font-bold text-amber-700">
                        {formatNumLoc(st.lateDays ?? 0)}
                      </td>
                      <td className="p-3 text-center font-mono tabular-nums font-bold text-rose-700">
                        {formatNumLoc(st.absentDays)}
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">{st.guardianName || '—'}</div>
                        {telHref ? (
                          <div className="font-mono font-bold text-slate-900 text-[11px] tabular-nums">
                            {localizeDigits(st.guardianMobile, language)}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1 text-[11px] text-amber-800 font-semibold mt-0.5">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            <span>{pickLang('অভিভাবকের মোবাইল নম্বর নেই', 'Guardian mobile missing')}</span>
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-right no-print">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleInspectStudentCalendar(st.studentId)}
                            className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-bold rounded-lg inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <CalendarDays className="w-3.5 h-3.5 text-emerald-700" />
                            <span>{pickLang('ক্যালেন্ডার', 'Calendar')}</span>
                          </button>
                          {telHref ? (
                            <a
                              href={`tel:${telHref}`}
                              className="px-2.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white text-[11px] font-bold rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <PhoneCall className="w-3.5 h-3.5 text-amber-300" />
                              <span>{pickLang('কল', 'Call')}</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleMissingPhoneWarn(st)}
                              className="px-2 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold rounded-lg inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                              <span>{pickLang('নম্বর নেই', 'No Number')}</span>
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
    </div>
  );
};
