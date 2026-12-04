import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { Student, StudentAttendanceRecord } from '../../types';
import { UserAvatar } from '../common/UserAvatar';
import { getClassNameLocalized, getSectionNameLocalized } from '../../data/translations';
import {
  getDhakaMonthDates,
  getDhakaNow,
  getMonthName,
  formatTime12HourLocalized,
  localizeDigits,
  MonthDayInfo,
} from '../../utils/dateUtils';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  PhoneCall,
  AlertTriangle,
  Clock,
  CheckCircle2,
  UserX,
  CalendarDays,
  Info,
} from 'lucide-react';

export type CalendarDayVisualStatus = 'present' | 'late' | 'absent' | 'grey';

export type CalendarDayReason =
  | 'present'
  | 'late'
  | 'absent'
  | 'approved_leave'
  | 'weekly_holiday'
  | 'academic_holiday'
  | 'future_date'
  | 'no_record';

export interface CalendarDayEntry {
  day: MonthDayInfo;
  visualStatus: CalendarDayVisualStatus;
  reason: CalendarDayReason;
  holidayTitle?: string;
  record?: StudentAttendanceRecord;
}

interface StudentMonthlyAttendanceCalendarProps {
  students: Student[];
  selectedClass: string;
  onSelectClass: (classId: string) => void;
  selectedStudentId: string;
  onSelectStudentId: (studentId: string) => void;
  selectedYear: number;
  onChangeYear: (year: number) => void;
  selectedMonthIndex: number; // 0..11
  onChangeMonthIndex: (monthIndex: number) => void;
  onMissingPhoneWarn?: (student: Student) => void;
}

const sanitizePhoneForTel = (raw?: string): string | null => {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10) return null;
  return raw.trim().startsWith('+') ? `+${digits}` : digits;
};

export const StudentMonthlyAttendanceCalendar: React.FC<StudentMonthlyAttendanceCalendarProps> = ({
  students,
  selectedClass,
  onSelectClass,
  selectedStudentId,
  onSelectStudentId,
  selectedYear,
  onChangeYear,
  selectedMonthIndex,
  onChangeMonthIndex,
  onMissingPhoneWarn,
}) => {
  const {
    classes,
    studentAttendance,
    leaveApplications,
    isDateHolidayOrOff,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
  } = useSchool();

  const dhakaNow = useMemo(() => getDhakaNow(), []);
  const [dhakaYear] = useMemo(() => dhakaNow.dateISO.split('-').map(Number), [dhakaNow.dateISO]);

  const monthNames = useMemo(
    () => Array.from({ length: 12 }, (_, idx) => getMonthName(idx, language)),
    [language]
  );

  // Build available years cleanly from current Dhaka year + any recorded attendance years
  const yearOptions = useMemo(() => {
    const yearSet = new Set<number>([dhakaYear - 2, dhakaYear - 1, dhakaYear, dhakaYear + 1, selectedYear]);
    studentAttendance.forEach((r) => {
      if (r?.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date)) {
        const y = Number(r.date.slice(0, 4));
        if (y >= 2020 && y <= 2100) yearSet.add(y);
      }
    });
    return Array.from(yearSet).sort((a, b) => a - b);
  }, [dhakaYear, selectedYear, studentAttendance]);

  // Active student selection strictly scoped to passed students list
  const activeStudent = useMemo(() => {
    if (selectedStudentId) {
      const found = students.find((s) => s.id === selectedStudentId);
      if (found) return found;
    }
    return students[0] || null;
  }, [students, selectedStudentId]);

  useEffect(() => {
    if (activeStudent && activeStudent.id !== selectedStudentId) {
      onSelectStudentId(activeStudent.id);
    }
  }, [activeStudent, selectedStudentId, onSelectStudentId]);

  // Deduplicated monthly records strictly isolated for activeStudent.id
  const studentMonthRecordMap = useMemo(() => {
    const map = new Map<string, StudentAttendanceRecord>();
    if (!activeStudent) return map;

    const monthPrefix = `${selectedYear}-${String(selectedMonthIndex + 1).padStart(2, '0')}`;
    studentAttendance.forEach((rec) => {
      if (!rec || rec.studentId !== activeStudent.id || !rec.date || !rec.date.startsWith(monthPrefix)) {
        return;
      }
      const existing = map.get(rec.date);
      if (!existing) {
        map.set(rec.date, rec);
        return;
      }
      if (existing.status === 'not_marked' && rec.status !== 'not_marked') {
        map.set(rec.date, rec);
      } else if (
        (rec.status === 'present' || rec.status === 'late') &&
        existing.status !== 'present' &&
        existing.status !== 'late'
      ) {
        map.set(rec.date, rec);
      } else if ((rec.auditTrail?.length || 0) >= (existing.auditTrail?.length || 0)) {
        map.set(rec.date, rec);
      }
    });

    return map;
  }, [activeStudent, studentAttendance, selectedYear, selectedMonthIndex]);

  const approvedStudentLeaves = useMemo(() => {
    if (!activeStudent) return [];
    return leaveApplications.filter(
      (l) =>
        l.status === 'approved' &&
        (l.applicantType === 'student' || !l.applicantType) &&
        (l.applicantId === activeStudent.id || l.applicantName === activeStudent.nameBangla)
    );
  }, [activeStudent, leaveApplications]);

  const monthDays = useMemo(
    () => getDhakaMonthDates(selectedYear, selectedMonthIndex),
    [selectedYear, selectedMonthIndex]
  );

  // Build calendar entries with exact color & status rules
  const calendarEntries = useMemo<CalendarDayEntry[]>(() => {
    return monthDays.map((day) => {
      const hol = isDateHolidayOrOff(day.dateISO);
      const isHolidayDay = hol.isOff || day.isFriday || day.isHoliday;
      const rec = studentMonthRecordMap.get(day.dateISO);
      const hasApprovedLeave = approvedStudentLeaves.some(
        (l) => day.dateISO >= l.startDate && day.dateISO <= l.endDate
      );

      // Rule: Future dates are never marked absent -> Grey Circle
      if (day.isFuture) {
        return {
          day,
          visualStatus: 'grey',
          reason: isHolidayDay ? (hol.isAcademicHoliday ? 'academic_holiday' : 'weekly_holiday') : 'future_date',
          holidayTitle: hol.isAcademicHoliday
            ? pickLang(hol.holidayTitle || '', hol.holidayTitleEnglish || hol.holidayTitle || '')
            : day.isFriday || hol.isWeeklyHoliday
            ? pickLang('সাপ্তাহিক ছুটি (শুক্রবার)', 'Weekly Holiday (Friday)')
            : undefined,
          record: rec,
        };
      }

      // If an actual Present or Late scan/record exists, show Green or Yellow
      if (rec?.status === 'present') {
        return {
          day,
          visualStatus: 'present',
          reason: 'present',
          record: rec,
        };
      }

      if (rec?.status === 'late') {
        return {
          day,
          visualStatus: 'late',
          reason: 'late',
          record: rec,
        };
      }

      // Rule: Holidays are never marked absent -> Grey Circle
      if (isHolidayDay) {
        return {
          day,
          visualStatus: 'grey',
          reason: hol.isAcademicHoliday ? 'academic_holiday' : 'weekly_holiday',
          holidayTitle: hol.isAcademicHoliday
            ? pickLang(hol.holidayTitle || '', hol.holidayTitleEnglish || hol.holidayTitle || '')
            : pickLang('সাপ্তাহিক ছুটি (শুক্রবার)', 'Weekly Holiday (Friday)'),
          record: rec,
        };
      }

      // Rule: Approved leaves are never marked absent -> Grey Circle
      if (rec?.status === 'leave' || rec?.status === 'excused' || hasApprovedLeave) {
        return {
          day,
          visualStatus: 'grey',
          reason: 'approved_leave',
          record: rec,
        };
      }

      // Rule: Only explicit 'absent' record on valid non-holiday past/current school day -> Red Circle
      if (rec?.status === 'absent') {
        return {
          day,
          visualStatus: 'absent',
          reason: 'absent',
          record: rec,
        };
      }

      // Rule: Missing / not_marked attendance record -> Grey Circle (never assume absence!)
      return {
        day,
        visualStatus: 'grey',
        reason: 'no_record',
        record: rec,
      };
    });
  }, [monthDays, isDateHolidayOrOff, studentMonthRecordMap, approvedStudentLeaves, pickLang]);

  // Monthly Summary KPIs for the selected student & month
  const monthlySummary = useMemo(() => {
    let onTimePresentDays = 0;
    let lateDays = 0;
    let absentDays = 0;
    let totalSchoolDays = 0;

    calendarEntries.forEach((entry) => {
      const isHolidayDay =
        entry.reason === 'weekly_holiday' || entry.reason === 'academic_holiday';
      if (!entry.day.isFuture && !isHolidayDay) {
        totalSchoolDays++;
      }
      if (entry.visualStatus === 'present') {
        onTimePresentDays++;
      } else if (entry.visualStatus === 'late') {
        lateDays++;
      } else if (entry.visualStatus === 'absent') {
        absentDays++;
      }
    });

    // Rule: Late students must be counted as Present and Late separately, not as Absent.
    const totalPresentDays = onTimePresentDays + lateDays;

    return {
      totalPresentDays,
      onTimePresentDays,
      absentDays,
      lateDays,
      totalSchoolDays,
    };
  }, [calendarEntries]);

  // Selected date interaction state
  const defaultSelectedDateISO = useMemo(() => {
    const todayEntry = calendarEntries.find((e) => e.day.isToday);
    if (todayEntry) return todayEntry.day.dateISO;
    const latestRecorded = [...calendarEntries]
      .reverse()
      .find((e) => e.visualStatus !== 'grey' || e.record);
    if (latestRecorded) return latestRecorded.day.dateISO;
    return calendarEntries[0]?.day.dateISO || '';
  }, [calendarEntries]);

  const [selectedDateISO, setSelectedDateISO] = useState<string>(defaultSelectedDateISO);

  useEffect(() => {
    if (!calendarEntries.some((e) => e.day.dateISO === selectedDateISO)) {
      setSelectedDateISO(defaultSelectedDateISO);
    }
  }, [calendarEntries, selectedDateISO, defaultSelectedDateISO]);

  const selectedEntry = useMemo(
    () => calendarEntries.find((e) => e.day.dateISO === selectedDateISO) || calendarEntries[0] || null,
    [calendarEntries, selectedDateISO]
  );

  // Saturday -> Friday grid offset: JS getDay() returns 0=Sun..6=Sat; Sat-first column index = (dayOfWeek + 1) % 7
  const leadingEmptyCount = useMemo(() => {
    if (monthDays.length === 0) return 0;
    return (monthDays[0].dayOfWeek + 1) % 7;
  }, [monthDays]);

  const trailingEmptyCount = useMemo(() => {
    const totalCells = leadingEmptyCount + calendarEntries.length;
    return (7 - (totalCells % 7)) % 7;
  }, [leadingEmptyCount, calendarEntries.length]);

  const weekdayHeaders = useMemo(
    () =>
      language === 'bn'
        ? ['শনি', 'রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র']
        : ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    [language]
  );

  const handlePrevMonth = () => {
    if (selectedMonthIndex === 0) {
      onChangeMonthIndex(11);
      onChangeYear(selectedYear - 1);
    } else {
      onChangeMonthIndex(selectedMonthIndex - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonthIndex === 11) {
      onChangeMonthIndex(0);
      onChangeYear(selectedYear + 1);
    } else {
      onChangeMonthIndex(selectedMonthIndex + 1);
    }
  };

  const getCircleClass = (status: CalendarDayVisualStatus) => {
    switch (status) {
      case 'present':
        return 'bg-emerald-600 ring-2 ring-emerald-200';
      case 'absent':
        return 'bg-rose-600 ring-2 ring-rose-200';
      case 'late':
        return 'bg-amber-400 ring-2 ring-amber-200';
      default:
        return 'bg-slate-300 ring-1 ring-slate-200';
    }
  };

  const getDetailStatusMeta = (entry: CalendarDayEntry) => {
    if (entry.visualStatus === 'present') {
      return {
        label: pickLang('উপস্থিত (Present)', 'Present'),
        subLabel: pickLang('নির্ধারিত সময়ের মধ্যে বিদ্যালয়ে উপস্থিত ছিলেন', 'Arrived on time and recorded present'),
        circleClass: 'bg-emerald-600',
        boxClass: 'bg-emerald-50/70 border-emerald-200 text-emerald-950',
      };
    }
    if (entry.visualStatus === 'late') {
      return {
        label: pickLang('দেরিতে উপস্থিত (Late)', 'Late'),
        subLabel: pickLang('উপস্থিত হিসেবে গণ্য তবে নির্ধারিত সময়ের পরে আগমন', 'Counted as Present and recorded as Late'),
        circleClass: 'bg-amber-400',
        boxClass: 'bg-amber-50/80 border-amber-300 text-amber-950',
      };
    }
    if (entry.visualStatus === 'absent') {
      return {
        label: pickLang('অনুপস্থিত (Absent)', 'Absent'),
        subLabel: pickLang('কর্মদিবসে বিদ্যালয়ে অনুপস্থিত ছিলেন', 'Recorded absent on this school day'),
        circleClass: 'bg-rose-600',
        boxClass: 'bg-rose-50/80 border-rose-200 text-rose-950',
      };
    }
    if (entry.reason === 'weekly_holiday' || entry.reason === 'academic_holiday') {
      return {
        label: pickLang('ছুটি (Holiday)', 'Holiday'),
        subLabel:
          entry.holidayTitle ||
          pickLang('বিদ্যালয় ছুটি — অনুপস্থিতি গণ্য করা হয়নি', 'School holiday — not marked absent'),
        circleClass: 'bg-slate-400',
        boxClass: 'bg-slate-50 border-slate-200 text-slate-900',
      };
    }
    if (entry.reason === 'approved_leave') {
      return {
        label: pickLang('অনুমোদিত ছুটি (Approved Leave)', 'Approved Leave'),
        subLabel: pickLang('অনুমোদিত ছুটি — অনুপস্থিতি হিসেবে গণ্য নয়', 'Approved leave — not marked absent'),
        circleClass: 'bg-slate-400',
        boxClass: 'bg-slate-50 border-slate-200 text-slate-900',
      };
    }
    if (entry.reason === 'future_date') {
      return {
        label: pickLang('ভবিষ্যৎ তারিখ (তথ্য নেই)', 'Upcoming Date (No Record)'),
        subLabel: pickLang('ভবিষ্যৎ তারিখের হাজিরা এখনও হয়নি', 'Attendance for this future date has not occurred yet'),
        circleClass: 'bg-slate-300',
        boxClass: 'bg-slate-50 border-slate-200 text-slate-700',
      };
    }
    return {
      label: pickLang('তথ্য নেই (No Attendance Record)', 'No Attendance Record'),
      subLabel: pickLang(
        'এই তারিখের জন্য কোনো হাজিরা রেকর্ড পাওয়া যায়নি (অনুপস্থিত হিসেবে গণ্য নয়)',
        'No attendance record exists for this date (not marked absent)'
      ),
      circleClass: 'bg-slate-300',
      boxClass: 'bg-slate-50 border-slate-200 text-slate-800',
    };
  };

  const guardianName = activeStudent
    ? activeStudent.guardianName || activeStudent.fatherName || activeStudent.motherName || '—'
    : '—';
  const guardianMobile = activeStudent?.mobile || '';
  const telHref = sanitizePhoneForTel(guardianMobile);

  return (
    <section
      data-testid="student-monthly-attendance-calendar"
      aria-label={pickLang('মাসিক উপস্থিতি ক্যালেন্ডার', 'Monthly Attendance Calendar')}
      className="bg-white rounded-2xl border border-emerald-900/15 shadow-sm overflow-hidden"
    >
      {/* Dark-Green School Header Bar with Month/Year & Prev/Next Controls */}
      <div className="bg-emerald-900 text-white p-4 sm:p-5 border-b border-emerald-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-emerald-800 border border-amber-400/40 text-amber-300 flex items-center justify-center flex-shrink-0">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-white leading-snug truncate">
              {pickLang('শিক্ষার্থী মাসিক উপস্থিতি ক্যালেন্ডার', 'Student Monthly Attendance Calendar')}
            </h3>
            <p className="text-xs text-emerald-200 truncate mt-0.5 tabular-nums">
              {monthNames[selectedMonthIndex]} {formatNumLoc(selectedYear).replace(/,/g, '')} ·{' '}
              {pickLang('শনিবার – শুক্রবার', 'Saturday – Friday')}
            </p>
          </div>
        </div>

        {/* Month / Year Selectors + Previous / Next Month Navigation */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            data-testid="calendar-prev-month"
            onClick={handlePrevMonth}
            aria-label={pickLang('পূর্ববর্তী মাস', 'Previous Month')}
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 border border-emerald-700 text-white flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 text-amber-300" />
            <span className="hidden sm:inline">{pickLang('আগের মাস', 'Prev')}</span>
          </button>

          <select
            data-testid="calendar-month-select"
            aria-label={pickLang('মাস নির্বাচন', 'Select Month')}
            value={selectedMonthIndex}
            onChange={(e) => onChangeMonthIndex(Number(e.target.value))}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-white text-slate-900 text-xs font-bold border border-emerald-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {monthNames.map((mName, idx) => (
              <option key={idx} value={idx}>
                {mName}
              </option>
            ))}
          </select>

          <select
            data-testid="calendar-year-select"
            aria-label={pickLang('বছর নির্বাচন', 'Select Year')}
            value={selectedYear}
            onChange={(e) => onChangeYear(Number(e.target.value))}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-white text-slate-900 text-xs font-bold font-mono tabular-nums border border-emerald-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {formatNumLoc(yr).replace(/,/g, '')}
              </option>
            ))}
          </select>

          <button
            type="button"
            data-testid="calendar-next-month"
            onClick={handleNextMonth}
            aria-label={pickLang('পরবর্তী মাস', 'Next Month')}
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 border border-emerald-700 text-white flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer"
          >
            <span className="hidden sm:inline">{pickLang('পরের মাস', 'Next')}</span>
            <ChevronRight className="w-4 h-4 text-amber-300" />
          </button>
        </div>
      </div>

      {/* Class & Student Selection Bar */}
      <div className="p-4 sm:p-5 bg-emerald-50/35 border-b border-emerald-900/10 grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="calendar-class-select"
            className="block text-[11px] font-bold text-emerald-950 mb-1"
          >
            {pickLang('১. শ্রেণি নির্বাচন করুন', '1. Select Class')}
          </label>
          <select
            id="calendar-class-select"
            data-testid="calendar-class-select"
            value={selectedClass}
            onChange={(e) => onSelectClass(e.target.value)}
            className="w-full min-h-[44px] py-2 px-3 text-xs sm:text-sm border border-emerald-900/20 rounded-xl font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="all">{pickLang('সকল শ্রেণি (প্লে – পঞ্চম)', 'All Classes (Play – Class 5)')}</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {getClassNameLocalized(cls, language)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="calendar-student-select"
            className="block text-[11px] font-bold text-emerald-950 mb-1"
          >
            {pickLang('২. শিক্ষার্থী নির্বাচন করুন', '2. Select Student')} ({formatNumLoc(students.length)})
          </label>
          <select
            id="calendar-student-select"
            data-testid="calendar-student-select"
            value={activeStudent?.id || ''}
            onChange={(e) => onSelectStudentId(e.target.value)}
            className="w-full min-h-[44px] py-2 px-3 text-xs sm:text-sm border border-emerald-900/20 rounded-xl font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            {students.length === 0 ? (
              <option value="">{pickLang('কোনো শিক্ষার্থী পাওয়া যায়নি', 'No matching students')}</option>
            ) : (
              students.map((st) => (
                <option key={st.id} value={st.id}>
                  {getClassNameLocalized(st.classId, language, classes)} · {pickLang('রোল', 'Roll')}{' '}
                  {formatNumLoc(st.rollNo)} — {pickLang(st.nameBangla, st.nameEnglish)}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {!activeStudent ? (
        <div className="p-8 text-center text-xs text-slate-500">
          {pickLang(
            'মাসিক ক্যালেন্ডার দেখতে শ্রেণি ও একজন শিক্ষার্থী নির্বাচন করুন।',
            'Select a class and student to view their monthly attendance calendar.'
          )}
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-5">
          {/* Selected Student Details & Guardian Contact */}
          <div
            data-testid="calendar-student-header"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100"
          >
            <div className="flex items-center gap-3 min-w-0">
              <UserAvatar
                type="student"
                id={activeStudent.id}
                name={pickLang(activeStudent.nameBangla, activeStudent.nameEnglish)}
                size="md"
              />
              <div className="min-w-0">
                <h4 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {pickLang(activeStudent.nameBangla, activeStudent.nameEnglish)}
                </h4>
                <div className="text-xs text-slate-600 font-mono tabular-nums mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>{getClassNameLocalized(activeStudent.classId, language, classes)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{getSectionNameLocalized(activeStudent.section || 'A', language)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {pickLang('রোল', 'Roll')}: {formatNumLoc(activeStudent.rollNo)}
                  </span>
                  {activeStudent.admissionNo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {pickLang('ভর্তি নং:', 'ID:')} {activeStudent.admissionNo}
                      </span>
                    </>
                  )}
                </div>
                <div className="text-xs text-slate-700 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-emerald-900">
                    {pickLang('অভিভাবক:', 'Guardian:')} {guardianName}
                  </span>
                  <span aria-hidden="true">·</span>
                  {telHref ? (
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {localizeDigits(guardianMobile, language)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      <span>{pickLang('অভিভাবকের মোবাইল নম্বর নেই', 'Guardian mobile missing')}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0 no-print">
              {telHref ? (
                <a
                  href={`tel:${telHref}`}
                  className="min-h-[44px] px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold rounded-xl inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <PhoneCall className="w-4 h-4 text-amber-300" />
                  <span>{pickLang('অভিভাবককে কল দিন', 'Call Guardian')}</span>
                </a>
              ) : (
                onMissingPhoneWarn && (
                  <button
                    type="button"
                    onClick={() => onMissingPhoneWarn(activeStudent)}
                    className="min-h-[44px] px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-700" />
                    <span>{pickLang('মোবাইল নম্বর নেই', 'No Number')}</span>
                  </button>
                )
              )}
            </div>
          </div>

          {/* 4 Monthly Summary Cards ABOVE the Calendar */}
          <div
            data-testid="calendar-monthly-summary"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3"
          >
            {/* Total Present Days (On-time + Late) */}
            <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-bold text-emerald-900">
                  {pickLang('মোট উপস্থিত দিন', 'Total Present Days')}
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              </div>
              <div
                data-testid="summary-present-days"
                className="text-2xl font-black text-emerald-800 font-mono tabular-nums mt-1"
              >
                {formatNumLoc(monthlySummary.totalPresentDays)}
              </div>
              <div className="text-[11px] text-emerald-800/90 mt-0.5 tabular-nums">
                {pickLang(
                  `সঠিক: ${formatNumLoc(monthlySummary.onTimePresentDays)} · দেরি: ${formatNumLoc(monthlySummary.lateDays)}`,
                  `On-time: ${monthlySummary.onTimePresentDays} · Late: ${monthlySummary.lateDays}`
                )}
              </div>
            </div>

            {/* Total Absent Days */}
            <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-bold text-rose-900">
                  {pickLang('মোট অনুপস্থিত দিন', 'Total Absent Days')}
                </span>
                <UserX className="w-4 h-4 text-rose-600 flex-shrink-0" />
              </div>
              <div
                data-testid="summary-absent-days"
                className="text-2xl font-black text-rose-700 font-mono tabular-nums mt-1"
              >
                {formatNumLoc(monthlySummary.absentDays)}
              </div>
              <div className="text-[11px] text-rose-800/80 mt-0.5">
                {pickLang('ছুটি ও ভবিষ্যৎ দিন ব্যতীত', 'Excluding holidays & future')}
              </div>
            </div>

            {/* Total Late Days */}
            <div className="bg-amber-50/80 p-3.5 rounded-xl border border-amber-300">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-bold text-amber-950">
                  {pickLang('মোট দেরিতে উপস্থিত', 'Total Late Days')}
                </span>
                <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
              </div>
              <div
                data-testid="summary-late-days"
                className="text-2xl font-black text-amber-700 font-mono tabular-nums mt-1"
              >
                {formatNumLoc(monthlySummary.lateDays)}
              </div>
              <div className="text-[11px] text-amber-900/80 mt-0.5">
                {pickLang('উপস্থিত হিসেবে পৃথক গণনা', 'Counted separately from absent')}
              </div>
            </div>

            {/* Total School Days */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-bold text-slate-700">
                  {pickLang('মোট কর্মদিবস', 'Total School Days')}
                </span>
                <Calendar className="w-4 h-4 text-emerald-800 flex-shrink-0" />
              </div>
              <div
                data-testid="summary-school-days"
                className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1"
              >
                {formatNumLoc(monthlySummary.totalSchoolDays)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {pickLang('শুক্রবার ও ছুটি বাদে', 'Excl. Fridays & holidays')}
              </div>
            </div>
          </div>

          {/* Calendar Grid + Selected Date Details (2-column on large screens, stacked cleanly on mobile) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Monthly Calendar Grid (Saturday to Friday) */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-3">
              {/* Weekday Header (Sat to Fri) */}
              <div
                data-testid="calendar-weekday-headers"
                className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center"
              >
                {weekdayHeaders.map((dayLabel, idx) => {
                  const isFri = idx === 6;
                  return (
                    <div
                      key={dayLabel}
                      className={`py-2 rounded-lg text-[11px] sm:text-xs font-bold ${
                        isFri
                          ? 'bg-amber-50 text-amber-900 border border-amber-200/70'
                          : 'bg-emerald-900 text-white'
                      }`}
                    >
                      {dayLabel}
                    </div>
                  );
                })}
              </div>

              {/* Calendar Date Cells */}
              <div
                data-testid="calendar-days-grid"
                className="grid grid-cols-7 gap-1 sm:gap-1.5"
              >
                {Array.from({ length: leadingEmptyCount }).map((_, idx) => (
                  <div
                    key={`lead-${idx}`}
                    aria-hidden="true"
                    className="min-h-[48px] sm:min-h-[58px] rounded-xl bg-slate-50/50 border border-slate-100"
                  />
                ))}

                {calendarEntries.map((entry) => {
                  const isSelected = entry.day.dateISO === selectedDateISO;
                  const isFri = entry.day.isFriday;
                  return (
                    <button
                      key={entry.day.dateISO}
                      type="button"
                      data-testid={`calendar-day-${entry.day.dateISO}`}
                      data-status={entry.visualStatus}
                      onClick={() => setSelectedDateISO(entry.day.dateISO)}
                      aria-pressed={isSelected}
                      aria-label={`${formatDateLoc(entry.day.dateISO)} - ${getDetailStatusMeta(entry).label}`}
                      className={`min-h-[48px] sm:min-h-[58px] w-full rounded-xl p-1 sm:p-1.5 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800 ${
                        isSelected
                          ? 'bg-emerald-50 border-2 border-emerald-800 shadow-xs'
                          : entry.day.isToday
                          ? 'bg-amber-50/50 border border-amber-400 hover:border-emerald-700'
                          : isFri
                          ? 'bg-slate-50/80 border border-slate-200/80 hover:border-emerald-700/60'
                          : 'bg-white border border-slate-200 hover:border-emerald-700/60'
                      }`}
                    >
                      <span
                        className={`text-xs sm:text-sm font-mono tabular-nums font-bold leading-none ${
                          isSelected
                            ? 'text-emerald-950'
                            : entry.day.isFuture
                            ? 'text-slate-400'
                            : 'text-slate-800'
                        }`}
                      >
                        {formatNumLoc(entry.day.dayNumber)}
                      </span>
                      <span
                        data-testid={`calendar-marker-${entry.day.dateISO}`}
                        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full flex-shrink-0 ${getCircleClass(
                          entry.visualStatus
                        )}`}
                      />
                    </button>
                  );
                })}

                {Array.from({ length: trailingEmptyCount }).map((_, idx) => (
                  <div
                    key={`trail-${idx}`}
                    aria-hidden="true"
                    className="min-h-[48px] sm:min-h-[58px] rounded-xl bg-slate-50/50 border border-slate-100"
                  />
                ))}
              </div>

              {/* Color Legend */}
              <div
                data-testid="calendar-color-legend"
                className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] sm:text-xs text-slate-700"
              >
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block flex-shrink-0" />
                  <span>{pickLang('উপস্থিত (সবুজ)', 'Present (Green)')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <span className="w-3 h-3 rounded-full bg-rose-600 inline-block flex-shrink-0" />
                  <span>{pickLang('অনুপস্থিত (লাল)', 'Absent (Red)')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <span className="w-3 h-3 rounded-full bg-amber-400 inline-block flex-shrink-0" />
                  <span>{pickLang('দেরিতে উপস্থিত (হলুদ)', 'Late (Yellow)')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <span className="w-3 h-3 rounded-full bg-slate-300 inline-block flex-shrink-0" />
                  <span>{pickLang('ছুটি অথবা তথ্য নেই (ধূসর)', 'Holiday / No Record (Grey)')}</span>
                </span>
              </div>
            </div>

            {/* Selected Date Attendance Details Panel */}
            <div className="lg:col-span-5 xl:col-span-4">
              {selectedEntry && (() => {
                const meta = getDetailStatusMeta(selectedEntry);
                const rec = selectedEntry.record;
                return (
                  <div
                    data-testid="calendar-date-details"
                    className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${meta.boxClass}`}
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-black/10 pb-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold uppercase tracking-wide opacity-75">
                          {pickLang('নির্বাচিত তারিখের বিবরণ', 'Selected Date Details')}
                        </div>
                        <div
                          data-testid="calendar-detail-date"
                          className="text-base sm:text-lg font-extrabold font-mono tabular-nums mt-0.5"
                        >
                          {formatDateLoc(selectedEntry.day.dateISO)}
                        </div>
                        <div className="text-xs font-semibold opacity-80">
                          {language === 'bn'
                            ? selectedEntry.day.dayNameBn
                            : selectedEntry.day.dayNameEn}
                          {selectedEntry.day.isToday && ` · ${pickLang('আজ', 'Today')}`}
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex-shrink-0 mt-1 ring-2 ring-white shadow-xs ${meta.circleClass}`}
                      />
                    </div>

                    <div className="space-y-1">
                      <div
                        data-testid="calendar-detail-status"
                        className="text-sm sm:text-base font-extrabold"
                      >
                        {meta.label}
                      </div>
                      <p className="text-xs leading-relaxed opacity-90">{meta.subLabel}</p>
                    </div>

                    <div className="bg-white/85 rounded-xl border border-black/10 p-3.5 space-y-2 text-xs text-slate-700">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-500">
                          {pickLang('শিক্ষার্থী:', 'Student:')}
                        </span>
                        <span className="font-bold text-slate-900 text-right truncate">
                          {pickLang(activeStudent.nameBangla, activeStudent.nameEnglish)}
                        </span>
                      </div>

                      {rec?.timeIn && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-500">
                            {pickLang('আগমন সময়:', 'Arrival Time:')}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-slate-900">
                            {formatTime12HourLocalized(rec.timeIn, language)}
                          </span>
                        </div>
                      )}

                      {selectedEntry.visualStatus === 'late' && (rec?.lateMinutes || 0) > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-500">
                            {pickLang('বিলম্বের সময়:', 'Late Duration:')}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-amber-800">
                            +{formatNumLoc(rec?.lateMinutes || 0)}{' '}
                            {pickLang('মিনিট', 'min')}
                          </span>
                        </div>
                      )}

                      {rec?.markedBy && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-500">
                            {pickLang('রেকর্ডকারী:', 'Recorded By:')}
                          </span>
                          <span className="font-semibold text-slate-800 text-right truncate">
                            {rec.markedBy}
                          </span>
                        </div>
                      )}

                      {(rec?.remarks || selectedEntry.holidayTitle) && (
                        <div className="pt-1.5 border-t border-slate-100 flex items-start gap-1.5 text-[11px] text-slate-600">
                          <Info className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0 mt-0.5" />
                          <span>{rec?.remarks || selectedEntry.holidayTitle}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
