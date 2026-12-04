import React, { useMemo, useState, useEffect } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { LeaveApplication } from '../../types';
import { UserAvatar } from '../common/UserAvatar';
import { getDesignationLocalized } from '../../data/translations';
import {
  calculateDailyWorkingHours,
  calculateOutTimeMetrics,
  computeLeaveDaysAndHours,
  formatDurationMinutes,
  formatTime12HourLocalized,
  getDhakaMonthDates,
  getDhakaNow,
  getMonthName,
  localizeDigits,
  MonthDayInfo,
} from '../../utils/dateUtils';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  PhoneCall,
  AlertTriangle,
  CheckCircle2,
  Clock,
  UserX,
  Calendar,
  Info,
  FileText,
  Timer,
  Printer,
} from 'lucide-react';

type TeacherCalendarVisualStatus = 'present' | 'absent' | 'late' | 'neutral';

type TeacherCalendarNeutralReason =
  | 'weekly_holiday'
  | 'academic_holiday'
  | 'approved_leave'
  | 'future_date'
  | 'no_record';

interface PersonnelItem {
  entityType: 'teacher' | 'staff';
  id: string;
  nameBangla: string;
  nameEnglish: string;
  designation: string;
  employeeId?: string;
  mobile?: string;
}

interface NormalizedAttendanceRecord {
  id: string;
  date: string;
  status: string;
  checkInTime?: string;
  timeIn?: string;
  checkOutTime?: string;
  lateMinutes?: number;
  durationHours?: number;
  overtimeMinutes?: number;
  remarks?: string;
  auditTrail?: any[];
}

interface TeacherCalendarDayEntry {
  day: MonthDayInfo;
  visualStatus: TeacherCalendarVisualStatus;
  reason?: TeacherCalendarNeutralReason;
  holidayTitle?: string;
  record?: NormalizedAttendanceRecord;
}

const sanitizePhoneForTel = (raw?: string): string | null => {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10) return null;
  return raw.trim().startsWith('+') ? `+${digits}` : digits;
};

const evaluateRecordPriority = (rec: { status: string }): number => {
  if (rec.status === 'present') return 5;
  if (rec.status === 'late') return 4;
  if (rec.status === 'on_leave') return 3;
  if (rec.status === 'absent') return 2;
  return 1;
};

const computePeriodLeaveTotals = (
  approvedLeaves: LeaveApplication[],
  periodStartISO: string,
  periodEndISO: string,
  dailyWorkingHours: number
): { leaveDays: number; leaveHours: number } => {
  let leaveDays = 0;
  let leaveHours = 0;

  approvedLeaves.forEach((lv) => {
    const start = lv.startDate || lv.leaveDate || '';
    const end = lv.endDate || start;
    if (!start) return;
    if (end < periodStartISO || start > periodEndISO) return;

    const calc = computeLeaveDaysAndHours(lv, dailyWorkingHours);
    if (calc.isPartial) {
      const refDate = lv.leaveDate || start;
      if (refDate >= periodStartISO && refDate <= periodEndISO) {
        leaveDays += calc.days;
        leaveHours += calc.hours;
      }
      return;
    }

    const overlapStart = start > periodStartISO ? start : periodStartISO;
    const overlapEnd = end < periodEndISO ? end : periodEndISO;
    const sDate = new Date(`${start}T00:00:00Z`);
    const eDate = new Date(`${end}T00:00:00Z`);
    const oS = new Date(`${overlapStart}T00:00:00Z`);
    const oE = new Date(`${overlapEnd}T00:00:00Z`);
    if (
      Number.isNaN(sDate.getTime()) ||
      Number.isNaN(eDate.getTime()) ||
      Number.isNaN(oS.getTime()) ||
      Number.isNaN(oE.getTime())
    ) {
      return;
    }
    const fullSpanDays = Math.max(1, Math.round((eDate.getTime() - sDate.getTime()) / 86400000) + 1);
    const overlapSpanDays = Math.max(0, Math.round((oE.getTime() - oS.getTime()) / 86400000) + 1);
    if (overlapSpanDays <= 0) return;

    const ratio = overlapSpanDays / fullSpanDays;
    leaveDays += calc.days * ratio;
    leaveHours += calc.hours * ratio;
  });

  return {
    leaveDays: Number(leaveDays.toFixed(2)),
    leaveHours: Number(leaveHours.toFixed(2)),
  };
};

export const TeacherMonthlyAttendanceCalendar: React.FC = () => {
  const {
    teachers,
    staffMembers,
    teacherAttendance,
    staffAttendance,
    leaveApplications,
    schedule,
    isDateHolidayOrOff,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
  } = useSchool();

  const dhakaNow = getDhakaNow();
  const [dhakaYearNow, dhakaMonthNow] = dhakaNow.dateISO.split('-').map(Number);

  const [reportPeriod, setReportPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [entityFilter, setEntityFilter] = useState<'all' | 'teacher' | 'staff'>('all');
  const [selectedYear, setSelectedYear] = useState<number>(dhakaYearNow);
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(Math.max(0, dhakaMonthNow - 1));
  const [selectedPersonKey, setSelectedPersonKey] = useState<string>('');

  const expectedClosingTime =
    schedule.teacherClosingTime || schedule.closingTime || '15:00';
  const dailyWorkingHours =
    schedule.dailyWorkingHours ||
    calculateDailyWorkingHours(schedule.openingTime || '08:00', expectedClosingTime);

  const allActivePersonnel = useMemo<PersonnelItem[]>(() => {
    const items: PersonnelItem[] = [];
    teachers.forEach((t) => {
      if (t.accountDeleted || t.isSubAccountDisabled || t.status === 'inactive') return;
      items.push({
        entityType: 'teacher',
        id: t.id,
        nameBangla: t.nameBangla,
        nameEnglish: t.nameEnglish,
        designation: t.designation,
        employeeId: t.employeeId,
        mobile: t.mobile,
      });
    });
    staffMembers.forEach((s) => {
      if ((s as any).accountDeleted || s.status === 'deleted' || s.status === 'inactive' || s.status === 'archived') return;
      items.push({
        entityType: 'staff',
        id: s.id,
        nameBangla: s.nameBangla,
        nameEnglish: s.nameEnglish,
        designation: s.designation,
        employeeId: s.employeeId,
        mobile: s.mobile,
      });
    });
    return items.sort((a, b) =>
      (a.nameEnglish || a.nameBangla).localeCompare(b.nameEnglish || b.nameBangla)
    );
  }, [teachers, staffMembers]);

  const activePersonnel = useMemo(() => {
    if (entityFilter === 'all') return allActivePersonnel;
    return allActivePersonnel.filter((p) => p.entityType === entityFilter);
  }, [allActivePersonnel, entityFilter]);

  const activePerson = useMemo(() => {
    if (selectedPersonKey) {
      const found = activePersonnel.find(
        (p) => `${p.entityType}:${p.id}` === selectedPersonKey || p.id === selectedPersonKey
      );
      if (found) return found;
    }
    return activePersonnel[0] || null;
  }, [selectedPersonKey, activePersonnel]);

  const monthNames = useMemo(
    () => Array.from({ length: 12 }, (_, idx) => getMonthName(idx, language)),
    [language]
  );

  const yearOptions = useMemo(() => {
    const startYear = Math.min(2024, dhakaYearNow - 2, selectedYear);
    const endYear = Math.max(dhakaYearNow + 1, selectedYear);
    const list: number[] = [];
    for (let y = startYear; y <= endYear; y++) list.push(y);
    return list;
  }, [dhakaYearNow, selectedYear]);

  const getPersonRecordMapForPrefix = useMemo(() => {
    return (person: PersonnelItem, prefix: string): Map<string, NormalizedAttendanceRecord> => {
      const map = new Map<string, NormalizedAttendanceRecord>();
      const source =
        person.entityType === 'teacher'
          ? teacherAttendance.filter((r) => r.teacherId === person.id)
          : staffAttendance.filter((r) => r.staffId === person.id);

      source.forEach((rec: any) => {
        if (!rec.date || !rec.date.startsWith(prefix)) return;
        const normalized: NormalizedAttendanceRecord = {
          id: rec.id,
          date: rec.date,
          status: rec.status,
          checkInTime: rec.checkInTime || rec.timeIn,
          timeIn: rec.timeIn,
          checkOutTime: rec.checkOutTime,
          lateMinutes: rec.lateMinutes,
          durationHours: rec.durationHours,
          overtimeMinutes: rec.overtimeMinutes,
          remarks: rec.remarks,
          auditTrail: rec.auditTrail,
        };
        const existing = map.get(rec.date);
        if (!existing) {
          map.set(rec.date, normalized);
          return;
        }
        const nextP = evaluateRecordPriority(normalized);
        const prevP = evaluateRecordPriority(existing);
        if (
          nextP > prevP ||
          (nextP === prevP &&
            (normalized.auditTrail?.length || 0) >= (existing.auditTrail?.length || 0))
        ) {
          map.set(rec.date, normalized);
        }
      });
      return map;
    };
  }, [teacherAttendance, staffAttendance]);

  const getPersonApprovedLeaves = useMemo(() => {
    return (person: PersonnelItem): LeaveApplication[] =>
      leaveApplications.filter(
        (lv) =>
          lv.status === 'approved' &&
          lv.applicantType === person.entityType &&
          (lv.applicantId === person.id ||
            lv.applicantName === person.nameBangla ||
            lv.applicantName === person.nameEnglish)
      );
  }, [leaveApplications]);

  const computeMonthStats = (person: PersonnelItem, yr: number, mIdx: number) => {
    const days = getDhakaMonthDates(yr, mIdx);
    const prefix = `${yr}-${String(mIdx + 1).padStart(2, '0')}`;
    const recMap = getPersonRecordMapForPrefix(person, prefix);
    const approvedLeaves = getPersonApprovedLeaves(person);

    let onTime = 0;
    let late = 0;
    let absent = 0;
    let workingDays = 0;
    let overtimeMinutes = 0;

    days.forEach((day) => {
      const hol = isDateHolidayOrOff(day.dateISO);
      const isWeekly = day.isFriday || hol.isWeeklyHoliday;
      const isAcademicHol = hol.isAcademicHoliday;
      const rec = recMap.get(day.dateISO);
      const hasApprovedLeave = approvedLeaves.some(
        (lv) => day.dateISO >= lv.startDate && day.dateISO <= lv.endDate
      );

      if (!day.isFuture && !isWeekly && !isAcademicHol) {
        workingDays++;
      }

      if (rec?.checkOutTime) {
        const ot =
          typeof rec.overtimeMinutes === 'number'
            ? rec.overtimeMinutes
            : calculateOutTimeMetrics(rec.checkInTime, rec.checkOutTime, expectedClosingTime).overtimeMinutes;
        overtimeMinutes += ot;
      }

      if (isWeekly || isAcademicHol || day.isFuture) return;
      if (hasApprovedLeave || rec?.status === 'on_leave') return;
      if (rec?.status === 'present') onTime++;
      else if (rec?.status === 'late') late++;
      else if (rec?.status === 'absent') absent++;
    });

    const periodStartISO = `${prefix}-01`;
    const periodEndISO = `${prefix}-${String(days.length).padStart(2, '0')}`;
    const leaveTotals = computePeriodLeaveTotals(
      approvedLeaves,
      periodStartISO,
      periodEndISO,
      dailyWorkingHours
    );

    return {
      workingDays,
      onTime,
      late,
      totalPresent: onTime + late,
      absent,
      leaveDays: leaveTotals.leaveDays,
      leaveHours: leaveTotals.leaveHours,
      overtimeMinutes,
    };
  };

  const monthDays = useMemo(
    () => getDhakaMonthDates(selectedYear, selectedMonthIndex),
    [selectedYear, selectedMonthIndex]
  );

  const monthPrefix = `${selectedYear}-${String(selectedMonthIndex + 1).padStart(2, '0')}`;

  const recordByDate = useMemo(() => {
    if (!activePerson) return new Map<string, NormalizedAttendanceRecord>();
    return getPersonRecordMapForPrefix(activePerson, monthPrefix);
  }, [activePerson, monthPrefix, getPersonRecordMapForPrefix]);

  const personApprovedLeaves = useMemo(() => {
    if (!activePerson) return [];
    return getPersonApprovedLeaves(activePerson);
  }, [activePerson, getPersonApprovedLeaves]);

  // Map every day in the month strictly according to Green / Red / Yellow / Grey rules
  const calendarEntries = useMemo<TeacherCalendarDayEntry[]>(() => {
    if (!activePerson) return [];
    return monthDays.map((day) => {
      const hol = isDateHolidayOrOff(day.dateISO);
      const isWeekly = day.isFriday || hol.isWeeklyHoliday;
      const isAcademicHol = hol.isAcademicHoliday;
      const holidayTitle = hol.holidayTitle
        ? pickLang(hol.holidayTitle, hol.holidayTitleEnglish || hol.holidayTitle)
        : undefined;
      const rec = recordByDate.get(day.dateISO);

      const hasApprovedLeave = personApprovedLeaves.some(
        (lv) => day.dateISO >= lv.startDate && day.dateISO <= lv.endDate
      );

      if (isWeekly || isAcademicHol) {
        return {
          day,
          visualStatus: 'neutral',
          reason: isWeekly ? 'weekly_holiday' : 'academic_holiday',
          holidayTitle: isWeekly
            ? pickLang('সাপ্তাহিক ছুটি (শুক্রবার)', 'Weekly Holiday (Friday)')
            : holidayTitle,
          record: rec,
        };
      }

      if (day.isFuture) {
        return {
          day,
          visualStatus: 'neutral',
          reason: 'future_date',
          record: rec,
        };
      }

      if (hasApprovedLeave || rec?.status === 'on_leave') {
        return {
          day,
          visualStatus: 'neutral',
          reason: 'approved_leave',
          record: rec,
        };
      }

      if (rec?.status === 'present') {
        return { day, visualStatus: 'present', record: rec };
      }
      if (rec?.status === 'late') {
        return { day, visualStatus: 'late', record: rec };
      }
      if (rec?.status === 'absent') {
        return { day, visualStatus: 'absent', record: rec };
      }

      return {
        day,
        visualStatus: 'neutral',
        reason: 'no_record',
        record: rec,
      };
    });
  }, [activePerson, monthDays, recordByDate, personApprovedLeaves, isDateHolidayOrOff, pickLang]);

  // Monthly KPIs strictly derived from calendarEntries + Leave Days/Hours + Overtime
  const monthlySummary = useMemo(() => {
    let onTimePresentDays = 0;
    let lateDays = 0;
    let absentDays = 0;
    let totalWorkingDays = 0;
    let totalOvertimeMinutes = 0;
    const exactAbsentDates: string[] = [];

    calendarEntries.forEach((entry) => {
      if (
        !entry.day.isFuture &&
        entry.reason !== 'weekly_holiday' &&
        entry.reason !== 'academic_holiday'
      ) {
        totalWorkingDays++;
      }

      if (entry.visualStatus === 'present') {
        onTimePresentDays++;
      } else if (entry.visualStatus === 'late') {
        lateDays++;
      } else if (entry.visualStatus === 'absent') {
        absentDays++;
        exactAbsentDates.push(entry.day.dateISO);
      }

      const rec = entry.record;
      if (rec?.checkOutTime) {
        const ot =
          typeof rec.overtimeMinutes === 'number'
            ? rec.overtimeMinutes
            : calculateOutTimeMetrics(rec.checkInTime, rec.checkOutTime, expectedClosingTime)
                .overtimeMinutes;
        totalOvertimeMinutes += ot;
      }
    });

    const totalPresentDays = onTimePresentDays + lateDays;
    const periodStartISO = `${monthPrefix}-01`;
    const periodEndISO = `${monthPrefix}-${String(monthDays.length).padStart(2, '0')}`;
    const leaveTotals = computePeriodLeaveTotals(
      personApprovedLeaves,
      periodStartISO,
      periodEndISO,
      dailyWorkingHours
    );

    return {
      totalPresentDays,
      onTimePresentDays,
      lateDays,
      absentDays,
      totalWorkingDays,
      exactAbsentDates,
      leaveDays: leaveTotals.leaveDays,
      leaveHours: leaveTotals.leaveHours,
      totalOvertimeMinutes,
    };
  }, [
    calendarEntries,
    monthPrefix,
    monthDays.length,
    personApprovedLeaves,
    dailyWorkingHours,
    expectedClosingTime,
  ]);

  // Yearly 12-month breakdown for activePerson + All-Personnel yearly summary
  const yearlyPersonBreakdown = useMemo(() => {
    if (!activePerson) return null;
    const months = Array.from({ length: 12 }, (_, mIdx) => {
      const mStats = computeMonthStats(activePerson, selectedYear, mIdx);
      return {
        monthIndex: mIdx,
        monthName: monthNames[mIdx],
        ...mStats,
      };
    });

    const totals = months.reduce(
      (acc, m) => ({
        workingDays: acc.workingDays + m.workingDays,
        onTime: acc.onTime + m.onTime,
        late: acc.late + m.late,
        totalPresent: acc.totalPresent + m.totalPresent,
        absent: acc.absent + m.absent,
        leaveDays: Number((acc.leaveDays + m.leaveDays).toFixed(2)),
        leaveHours: Number((acc.leaveHours + m.leaveHours).toFixed(2)),
        overtimeMinutes: acc.overtimeMinutes + m.overtimeMinutes,
      }),
      {
        workingDays: 0,
        onTime: 0,
        late: 0,
        totalPresent: 0,
        absent: 0,
        leaveDays: 0,
        leaveHours: 0,
        overtimeMinutes: 0,
      }
    );

    return { months, totals };
  }, [activePerson, selectedYear, monthNames, teacherAttendance, staffAttendance, leaveApplications]);

  const allPersonnelYearlySummary = useMemo(() => {
    if (reportPeriod !== 'yearly') return [];
    return activePersonnel.map((person) => {
      let workingDays = 0;
      let totalPresent = 0;
      let late = 0;
      let absent = 0;
      let overtimeMinutes = 0;

      for (let mIdx = 0; mIdx < 12; mIdx++) {
        const s = computeMonthStats(person, selectedYear, mIdx);
        workingDays += s.workingDays;
        totalPresent += s.totalPresent;
        late += s.late;
        absent += s.absent;
        overtimeMinutes += s.overtimeMinutes;
      }

      const approved = getPersonApprovedLeaves(person);
      const leaveTotals = computePeriodLeaveTotals(
        approved,
        `${selectedYear}-01-01`,
        `${selectedYear}-12-31`,
        dailyWorkingHours
      );

      return {
        person,
        workingDays,
        totalPresent,
        late,
        absent,
        leaveDays: leaveTotals.leaveDays,
        leaveHours: leaveTotals.leaveHours,
        overtimeMinutes,
      };
    });
  }, [
    reportPeriod,
    activePersonnel,
    selectedYear,
    teacherAttendance,
    staffAttendance,
    leaveApplications,
    dailyWorkingHours,
  ]);

  // Default selected date (Today if in month, else latest non-future recorded day, else 1st)
  const defaultSelectedDateISO = useMemo(() => {
    if (calendarEntries.length === 0) return '';
    const todayMatch = calendarEntries.find((e) => e.day.isToday);
    if (todayMatch) return todayMatch.day.dateISO;
    const latestWithRecord = [...calendarEntries]
      .reverse()
      .find((e) => !e.day.isFuture && e.visualStatus !== 'neutral');
    if (latestWithRecord) return latestWithRecord.day.dateISO;
    const latestPast = [...calendarEntries].reverse().find((e) => !e.day.isFuture);
    return (latestPast || calendarEntries[0]).day.dateISO;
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

  // Saturday -> Friday grid offset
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
      setSelectedMonthIndex(11);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonthIndex((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonthIndex === 11) {
      setSelectedMonthIndex(0);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonthIndex((m) => m + 1);
    }
  };

  const getCircleClass = (status: TeacherCalendarVisualStatus) => {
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

  const getDetailStatusMeta = (entry: TeacherCalendarDayEntry) => {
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
        subLabel: pickLang('কর্মদিবসে বিদ্যালয়ে অনুপস্থিত ছিলেন', 'Recorded absent on this working day'),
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

  const personMobile = activePerson?.mobile || '';
  const telHref = sanitizePhoneForTel(personMobile);

  return (
    <section
      data-testid="teacher-monthly-attendance-calendar"
      aria-label={pickLang(
        'শিক্ষক ও কর্মচারী মাসিক/বাৎসরিক উপস্থিতি ও ছুটি রিপোর্ট',
        'Teacher & Staff Monthly/Yearly Attendance & Leave Report'
      )}
      className="bg-white rounded-2xl border border-emerald-900/15 shadow-sm overflow-hidden"
    >
      {/* Dark-Green School Header Bar */}
      <div className="bg-emerald-900 text-white p-4 sm:p-5 border-b border-emerald-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-emerald-800 border border-amber-400/40 text-amber-300 flex items-center justify-center flex-shrink-0">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-white leading-snug truncate">
              {pickLang(
                'শিক্ষক ও কর্মচারী মাসিক/বাৎসরিক হাজিরা ও ছুটি রিপোর্ট',
                'Teacher & Staff Monthly/Yearly Attendance & Leave Report'
              )}
            </h3>
            <p className="text-xs text-emerald-200 truncate mt-0.5 tabular-nums">
              {reportPeriod === 'monthly'
                ? `${monthNames[selectedMonthIndex]} ${formatNumLoc(selectedYear).replace(/,/g, '')} · ${pickLang('শনিবার – শুক্রবার', 'Saturday – Friday')}`
                : `${pickLang('বাৎসরিক সারসংক্ষেপ', 'Yearly Report')} · ${formatNumLoc(selectedYear).replace(/,/g, '')}`}
            </p>
          </div>
        </div>

        {/* Report Period Toggle + Month / Year Selectors + Print */}
        <div className="flex items-center gap-2 flex-wrap no-print">
          <div className="inline-flex bg-emerald-950/70 p-1 rounded-xl border border-emerald-700">
            <button
              type="button"
              onClick={() => setReportPeriod('monthly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                reportPeriod === 'monthly'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-emerald-100 hover:bg-emerald-800'
              }`}
            >
              {pickLang('মাসিক রিপোর্ট', 'Monthly')}
            </button>
            <button
              type="button"
              onClick={() => setReportPeriod('yearly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                reportPeriod === 'yearly'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-emerald-100 hover:bg-emerald-800'
              }`}
            >
              {pickLang('বাৎসরিক রিপোর্ট', 'Yearly')}
            </button>
          </div>

          {reportPeriod === 'monthly' && (
            <>
              <button
                type="button"
                data-testid="teacher-calendar-prev-month"
                onClick={handlePrevMonth}
                aria-label={pickLang('পূর্ববর্তী মাস', 'Previous Month')}
                className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 border border-emerald-700 text-white flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 text-amber-300" />
                <span className="hidden sm:inline">{pickLang('আগের মাস', 'Prev')}</span>
              </button>

              <select
                data-testid="teacher-calendar-month-select"
                aria-label={pickLang('মাস নির্বাচন', 'Select Month')}
                value={selectedMonthIndex}
                onChange={(e) => setSelectedMonthIndex(Number(e.target.value))}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white text-slate-900 text-xs font-bold border border-emerald-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                {monthNames.map((mName, idx) => (
                  <option key={idx} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>
            </>
          )}

          <select
            data-testid="teacher-calendar-year-select"
            aria-label={pickLang('বছর নির্বাচন', 'Select Year')}
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white text-slate-900 text-xs font-bold font-mono tabular-nums border border-emerald-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {formatNumLoc(yr).replace(/,/g, '')}
              </option>
            ))}
          </select>

          {reportPeriod === 'monthly' && (
            <button
              type="button"
              data-testid="teacher-calendar-next-month"
              onClick={handleNextMonth}
              aria-label={pickLang('পরবর্তী মাস', 'Next Month')}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 border border-emerald-700 text-white flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer"
            >
              <span className="hidden sm:inline">{pickLang('পরের মাস', 'Next')}</span>
              <ChevronRight className="w-4 h-4 text-amber-300" />
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-emerald-700 text-white inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4 text-amber-300" />
            <span className="hidden sm:inline">{pickLang('প্রিন্ট', 'Print')}</span>
          </button>
        </div>
      </div>

      {/* Category Filter & Person Selection Bar */}
      <div className="p-4 sm:p-5 bg-emerald-50/35 border-b border-emerald-900/10 flex flex-col md:flex-row gap-3 items-stretch md:items-end no-print">
        <div>
          <span className="block text-[11px] font-bold text-emerald-950 mb-1">
            {pickLang('বিভাগ', 'Category')}
          </span>
          <div className="inline-flex bg-white border border-emerald-900/20 rounded-xl p-1 gap-1">
            {(
              [
                { id: 'all', bn: 'সকল', en: 'All' },
                { id: 'teacher', bn: 'শিক্ষক', en: 'Teachers' },
                { id: 'staff', bn: 'কর্মচারী', en: 'Staff' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setEntityFilter(f.id);
                  setSelectedPersonKey('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  entityFilter === f.id
                    ? 'bg-emerald-800 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {pickLang(f.bn, f.en)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1">
          <label
            htmlFor="teacher-calendar-select"
            className="block text-[11px] font-bold text-emerald-950 mb-1"
          >
            {pickLang('শিক্ষক বা কর্মচারী নির্বাচন করুন', 'Select Teacher or Staff')} ({formatNumLoc(activePersonnel.length)})
          </label>
          <select
            id="teacher-calendar-select"
            data-testid="teacher-calendar-select"
            value={activePerson ? `${activePerson.entityType}:${activePerson.id}` : ''}
            onChange={(e) => setSelectedPersonKey(e.target.value)}
            className="w-full min-h-[42px] py-2 px-3 text-xs sm:text-sm border border-emerald-900/20 rounded-xl font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            {activePersonnel.length === 0 ? (
              <option value="">{pickLang('কোনো নিবন্ধিত ব্যক্তি পাওয়া যায়নি', 'No active personnel found')}</option>
            ) : (
              activePersonnel.map((p) => (
                <option key={`${p.entityType}:${p.id}`} value={`${p.entityType}:${p.id}`}>
                  [{p.entityType === 'teacher' ? pickLang('শিক্ষক', 'Teacher') : pickLang('কর্মচারী', 'Staff')}]{' '}
                  {pickLang(p.nameBangla, p.nameEnglish)} — {getDesignationLocalized(p.designation, language)}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {!activePerson ? (
        <div className="p-8 text-center text-xs text-slate-500">
          {pickLang(
            'রিপোর্ট দেখতে একজন শিক্ষক বা কর্মচারী নির্বাচন করুন।',
            'Select a teacher or staff member to view attendance and leave reports.'
          )}
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-5">
          {/* Selected Person Profile & Mobile Number */}
          <div
            data-testid="teacher-calendar-header"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100"
          >
            <div className="flex items-center gap-3 min-w-0">
              <UserAvatar
                type={activePerson.entityType === 'staff' ? 'staff' : 'teacher'}
                id={activePerson.id}
                name={pickLang(activePerson.nameBangla, activePerson.nameEnglish)}
                size="md"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    {pickLang(activePerson.nameBangla, activePerson.nameEnglish)}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      activePerson.entityType === 'teacher'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {activePerson.entityType === 'teacher'
                      ? pickLang('শিক্ষক', 'Teacher')
                      : pickLang('কর্মচারী', 'Staff')}
                  </span>
                </div>
                <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-emerald-900">
                    {getDesignationLocalized(activePerson.designation, language)}
                  </span>
                  {activePerson.employeeId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">ID: {activePerson.employeeId}</span>
                    </>
                  )}
                </div>
                <div className="text-xs text-slate-700 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-slate-600">{pickLang('মোবাইল:', 'Mobile:')}</span>
                  {telHref ? (
                    <span
                      data-testid="teacher-calendar-mobile"
                      className="font-mono font-bold text-slate-900 tabular-nums"
                    >
                      {localizeDigits(personMobile, language)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      <span>{pickLang('মোবাইল নম্বর নেই', 'Mobile number missing')}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0 no-print">
              {telHref && (
                <a
                  href={`tel:${telHref}`}
                  className="min-h-[42px] px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold rounded-xl inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <PhoneCall className="w-4 h-4 text-amber-300" />
                  <span>{pickLang('কল দিন', 'Call')}</span>
                </a>
              )}
            </div>
          </div>

          {reportPeriod === 'monthly' ? (
            <>
              {/* 6 Monthly Summary KPI Cards (Attendance + Leave Days/Hours + Overtime) */}
              <div
                data-testid="teacher-calendar-monthly-summary"
                className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3"
              >
                <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-emerald-900">
                      {pickLang('মোট উপস্থিত দিন', 'Total Present Days')}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  </div>
                  <div
                    data-testid="teacher-summary-present-days"
                    className="text-2xl font-black text-emerald-800 font-mono tabular-nums mt-1"
                  >
                    {formatNumLoc(monthlySummary.totalPresentDays)}
                  </div>
                  <div className="text-[10px] text-emerald-800/90 mt-0.5 tabular-nums">
                    {pickLang(
                      `সঠিক: ${formatNumLoc(monthlySummary.onTimePresentDays)} · দেরি: ${formatNumLoc(monthlySummary.lateDays)}`,
                      `On-time: ${monthlySummary.onTimePresentDays} · Late: ${monthlySummary.lateDays}`
                    )}
                  </div>
                </div>

                <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-rose-900">
                      {pickLang('মোট অনুপস্থিত দিন', 'Total Absent Days')}
                    </span>
                    <UserX className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  </div>
                  <div
                    data-testid="teacher-summary-absent-days"
                    className="text-2xl font-black text-rose-700 font-mono tabular-nums mt-1"
                  >
                    {formatNumLoc(monthlySummary.absentDays)}
                  </div>
                  <div className="text-[10px] text-rose-800/80 mt-0.5">
                    {pickLang('ছুটি ও ভবিষ্যৎ বাদে', 'Excl. holidays & future')}
                  </div>
                </div>

                <div className="bg-amber-50/80 p-3.5 rounded-xl border border-amber-300">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-amber-950">
                      {pickLang('মোট দেরি', 'Total Late Days')}
                    </span>
                    <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  </div>
                  <div
                    data-testid="teacher-summary-late-days"
                    className="text-2xl font-black text-amber-700 font-mono tabular-nums mt-1"
                  >
                    {formatNumLoc(monthlySummary.lateDays)}
                  </div>
                  <div className="text-[10px] text-amber-900/80 mt-0.5">
                    {pickLang('উপস্থিত হিসেবে গণ্য', 'Counted as present')}
                  </div>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-700">
                      {pickLang('মোট কর্মদিবস', 'Total Working Days')}
                    </span>
                    <Calendar className="w-4 h-4 text-emerald-800 flex-shrink-0" />
                  </div>
                  <div
                    data-testid="teacher-summary-working-days"
                    className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1"
                  >
                    {formatNumLoc(monthlySummary.totalWorkingDays)}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {pickLang('শুক্রবার ও ছুটি বাদে', 'Excl. Fridays & holidays')}
                  </div>
                </div>

                <div className="bg-sky-50/80 p-3.5 rounded-xl border border-sky-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-sky-950">
                      {pickLang('মোট ছুটি (দিন ও ঘ.)', 'Total Leave')}
                    </span>
                    <FileText className="w-4 h-4 text-sky-700 flex-shrink-0" />
                  </div>
                  <div className="text-lg font-black text-sky-800 font-mono tabular-nums mt-1">
                    {formatNumLoc(monthlySummary.leaveDays)} {pickLang('দিন', 'd')}
                  </div>
                  <div className="text-[11px] font-bold text-sky-900 font-mono mt-0.5">
                    {formatNumLoc(monthlySummary.leaveHours)} {pickLang('ঘণ্টা ছুটি', 'hrs leave')}
                  </div>
                </div>

                <div className="bg-indigo-50/80 p-3.5 rounded-xl border border-indigo-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-indigo-950">
                      {pickLang('অতিরিক্ত সময় (OT)', 'Total Overtime')}
                    </span>
                    <Timer className="w-4 h-4 text-indigo-700 flex-shrink-0" />
                  </div>
                  <div className="text-base sm:text-lg font-black text-indigo-900 font-mono tabular-nums mt-1.5">
                    {formatDurationMinutes(monthlySummary.totalOvertimeMinutes, language)}
                  </div>
                  <div className="text-[10px] text-indigo-800/80 mt-0.5 font-mono">
                    {pickLang('ছুটির পর:', 'After')}{' '}
                    {formatTime12HourLocalized(expectedClosingTime, language)}
                  </div>
                </div>
              </div>

              {/* Calendar Grid + Selected Date Details */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 xl:col-span-8 space-y-3">
                  <div
                    data-testid="teacher-calendar-weekday-headers"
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

                  <div
                    data-testid="teacher-calendar-days-grid"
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
                          data-testid={`teacher-calendar-day-${entry.day.dateISO}`}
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
                            data-testid={`teacher-calendar-marker-${entry.day.dateISO}`}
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
                    data-testid="teacher-calendar-color-legend"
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

                {/* Selected Date Details + Exact Absence Dates Card */}
                <div className="lg:col-span-5 xl:col-span-4 space-y-4">
                  {selectedEntry && (() => {
                    const meta = getDetailStatusMeta(selectedEntry);
                    const rec = selectedEntry.record;
                    const checkIn = rec?.checkInTime || rec?.timeIn;
                    const outMetrics = rec?.checkOutTime
                      ? calculateOutTimeMetrics(checkIn, rec.checkOutTime, expectedClosingTime)
                      : null;
                    const dutyHrs = rec?.durationHours ?? outMetrics?.durationHours ?? 0;
                    const otMins = rec?.overtimeMinutes ?? outMetrics?.overtimeMinutes ?? 0;
                    return (
                      <div
                        data-testid="teacher-calendar-date-details"
                        className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${meta.boxClass}`}
                      >
                        <div className="flex items-start justify-between gap-3 border-b border-black/10 pb-3">
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold uppercase tracking-wide opacity-75">
                              {pickLang('নির্বাচিত তারিখের বিবরণ', 'Selected Date Details')}
                            </div>
                            <div
                              data-testid="teacher-calendar-detail-date"
                              className="text-base sm:text-lg font-extrabold font-mono tabular-nums mt-0.5"
                            >
                              {formatDateLoc(selectedEntry.day.dateISO)}
                            </div>
                            <div className="text-xs font-semibold opacity-80">
                              {language === 'bn' ? selectedEntry.day.dayNameBn : selectedEntry.day.dayNameEn}
                              {selectedEntry.day.isToday && ` · ${pickLang('আজ', 'Today')}`}
                            </div>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-full flex-shrink-0 mt-1 ring-2 ring-white shadow-xs ${meta.circleClass}`}
                          />
                        </div>

                        <div className="space-y-1">
                          <div
                            data-testid="teacher-calendar-detail-status"
                            className="text-sm sm:text-base font-extrabold"
                          >
                            {meta.label}
                          </div>
                          <p className="text-xs leading-relaxed opacity-90">{meta.subLabel}</p>
                        </div>

                        <div className="bg-white/85 rounded-xl border border-black/10 p-3.5 space-y-2 text-xs text-slate-700">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-500">
                              {activePerson.entityType === 'teacher'
                                ? pickLang('শিক্ষক:', 'Teacher:')
                                : pickLang('কর্মচারী:', 'Staff:')}
                            </span>
                            <span className="font-bold text-slate-900 text-right truncate">
                              {pickLang(activePerson.nameBangla, activePerson.nameEnglish)}
                            </span>
                          </div>

                          {checkIn && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-500">
                                {pickLang('ইন-টাইম (আগমন):', 'In-Time:')}
                              </span>
                              <span className="font-mono tabular-nums font-bold text-slate-900">
                                {formatTime12HourLocalized(checkIn, language)}
                              </span>
                            </div>
                          )}

                          {rec?.checkOutTime && (
                            <>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-500">
                                  {pickLang('আউট-টাইম (প্রস্থান):', 'Out-Time:')}
                                </span>
                                <span className="font-mono tabular-nums font-bold text-slate-900">
                                  {formatTime12HourLocalized(rec.checkOutTime, language)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-500">
                                  {pickLang('মোট কর্মঘণ্টা:', 'Duty Duration:')}
                                </span>
                                <span className="font-mono tabular-nums font-bold text-emerald-900">
                                  {formatNumLoc(dutyHrs)} {pickLang('ঘণ্টা', 'hrs')}
                                </span>
                              </div>
                              {otMins > 0 && (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-500">
                                    {pickLang('অতিরিক্ত সময় (OT):', 'Overtime:')}
                                  </span>
                                  <span className="font-mono tabular-nums font-bold text-indigo-800">
                                    +{formatDurationMinutes(otMins, language)}
                                  </span>
                                </div>
                              )}
                            </>
                          )}

                          {selectedEntry.visualStatus === 'late' && (rec?.lateMinutes || 0) > 0 && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-500">
                                {pickLang('বিলম্বের সময়:', 'Late Duration:')}
                              </span>
                              <span className="font-mono tabular-nums font-bold text-amber-800">
                                +{formatNumLoc(rec?.lateMinutes || 0)} {pickLang('মিনিট', 'min')}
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

                  {/* Exact Absence Dates List */}
                  <div
                    data-testid="teacher-exact-absence-dates"
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {pickLang('সুনির্দিষ্ট অনুপস্থিতির তারিখসমূহ', 'Exact Absence Dates')}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold tabular-nums ${
                          monthlySummary.exactAbsentDates.length > 0
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {formatNumLoc(monthlySummary.exactAbsentDates.length)} {pickLang('দিন', 'days')}
                      </span>
                    </div>

                    {monthlySummary.exactAbsentDates.length === 0 ? (
                      <p className="text-xs text-slate-600">
                        {pickLang(
                          'এই মাসে কোনো কর্মদিবসে অনুপস্থিতির রেকর্ড নেই।',
                          'No absence dates recorded in this month.'
                        )}
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {monthlySummary.exactAbsentDates.map((dISO) => (
                          <button
                            key={dISO}
                            type="button"
                            onClick={() => setSelectedDateISO(dISO)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold tabular-nums transition-colors cursor-pointer ${
                              selectedDateISO === dISO
                                ? 'bg-rose-700 text-white border-rose-800'
                                : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-50'
                            }`}
                          >
                            {formatDateLoc(dISO)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            yearlyPersonBreakdown && (
              <div className="space-y-6" data-testid="yearly-attendance-leave-report">
                {/* Yearly KPI Summary Strip for Selected Person */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <div className="text-[11px] font-bold text-slate-700">
                      {pickLang('মোট কর্মদিবস', 'Working Days')}
                    </div>
                    <div className="text-2xl font-black text-slate-900 font-mono mt-1">
                      {formatNumLoc(yearlyPersonBreakdown.totals.workingDays)}
                    </div>
                  </div>
                  <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200">
                    <div className="text-[11px] font-bold text-emerald-900">
                      {pickLang('উপস্থিত (মোট)', 'Total Present')}
                    </div>
                    <div className="text-2xl font-black text-emerald-800 font-mono mt-1">
                      {formatNumLoc(yearlyPersonBreakdown.totals.totalPresent)}
                    </div>
                  </div>
                  <div className="bg-amber-50/80 p-3.5 rounded-xl border border-amber-300">
                    <div className="text-[11px] font-bold text-amber-950">
                      {pickLang('দেরি', 'Total Late')}
                    </div>
                    <div className="text-2xl font-black text-amber-700 font-mono mt-1">
                      {formatNumLoc(yearlyPersonBreakdown.totals.late)}
                    </div>
                  </div>
                  <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-200">
                    <div className="text-[11px] font-bold text-rose-900">
                      {pickLang('অনুপস্থিত', 'Total Absent')}
                    </div>
                    <div className="text-2xl font-black text-rose-700 font-mono mt-1">
                      {formatNumLoc(yearlyPersonBreakdown.totals.absent)}
                    </div>
                  </div>
                  <div className="bg-sky-50/80 p-3.5 rounded-xl border border-sky-200">
                    <div className="text-[11px] font-bold text-sky-950">
                      {pickLang('বাৎসরিক ছুটি (দিন ও ঘ.)', 'Yearly Leave')}
                    </div>
                    <div className="text-lg font-black text-sky-800 font-mono mt-1">
                      {formatNumLoc(yearlyPersonBreakdown.totals.leaveDays)} {pickLang('দিন', 'd')}
                    </div>
                    <div className="text-[11px] font-bold text-sky-900 font-mono">
                      {formatNumLoc(yearlyPersonBreakdown.totals.leaveHours)} {pickLang('ঘণ্টা', 'hrs')}
                    </div>
                  </div>
                  <div className="bg-indigo-50/80 p-3.5 rounded-xl border border-indigo-200">
                    <div className="text-[11px] font-bold text-indigo-950">
                      {pickLang('বাৎসরিক ওভারটাইম', 'Yearly Overtime')}
                    </div>
                    <div className="text-base sm:text-lg font-black text-indigo-900 font-mono mt-1.5">
                      {formatDurationMinutes(yearlyPersonBreakdown.totals.overtimeMinutes, language)}
                    </div>
                  </div>
                </div>

                {/* 12-Month Breakdown Table for Selected Person */}
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-slate-900">
                    {pickLang(
                      `${selectedYear} সালের ১২ মাসের বিস্তারিত রিপোর্ট`,
                      `12-Month Breakdown (${selectedYear})`
                    )}
                  </h4>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                        <tr>
                          <th className="p-2.5">{pickLang('মাস', 'Month')}</th>
                          <th className="p-2.5 text-center">{pickLang('কর্মদিবস', 'Working')}</th>
                          <th className="p-2.5 text-center">{pickLang('উপস্থিত', 'Present')}</th>
                          <th className="p-2.5 text-center">{pickLang('দেরি', 'Late')}</th>
                          <th className="p-2.5 text-center">{pickLang('অনুপস্থিত', 'Absent')}</th>
                          <th className="p-2.5 text-center">{pickLang('ছুটির দিন', 'Leave Days')}</th>
                          <th className="p-2.5 text-center">{pickLang('ছুটির ঘণ্টা', 'Leave Hours')}</th>
                          <th className="p-2.5 text-right">{pickLang('ওভারটাইম', 'Overtime')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {yearlyPersonBreakdown.months.map((row) => (
                          <tr
                            key={row.monthIndex}
                            onClick={() => {
                              setSelectedMonthIndex(row.monthIndex);
                              setReportPeriod('monthly');
                            }}
                            className="hover:bg-emerald-50/50 cursor-pointer"
                          >
                            <td className="p-2.5 font-sans font-bold text-slate-900">{row.monthName}</td>
                            <td className="p-2.5 text-center">{formatNumLoc(row.workingDays)}</td>
                            <td className="p-2.5 text-center text-emerald-800 font-bold">
                              {formatNumLoc(row.totalPresent)}
                            </td>
                            <td className="p-2.5 text-center text-amber-700 font-bold">
                              {formatNumLoc(row.late)}
                            </td>
                            <td className="p-2.5 text-center text-rose-700 font-bold">
                              {formatNumLoc(row.absent)}
                            </td>
                            <td className="p-2.5 text-center text-sky-800 font-bold">
                              {formatNumLoc(row.leaveDays)}
                            </td>
                            <td className="p-2.5 text-center text-sky-900">
                              {formatNumLoc(row.leaveHours)}
                            </td>
                            <td className="p-2.5 text-right text-indigo-800 font-bold">
                              {formatDurationMinutes(row.overtimeMinutes, language)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* All Teachers & Staff Yearly Summary Table */}
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <h4 className="text-sm font-bold text-slate-900">
                    {pickLang(
                      `সকল শিক্ষক ও কর্মচারীর বাৎসরিক ছুটি ও হাজিরা সারসংক্ষেপ (${formatNumLoc(selectedYear).replace(/,/g, '')})`,
                      `All Teachers & Staff Yearly Leave & Attendance Summary (${selectedYear})`
                    )}
                  </h4>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                        <tr>
                          <th className="p-2.5">{pickLang('নাম ও পদবি', 'Name & Role')}</th>
                          <th className="p-2.5 text-center">{pickLang('উপস্থিত', 'Present')}</th>
                          <th className="p-2.5 text-center">{pickLang('দেরি', 'Late')}</th>
                          <th className="p-2.5 text-center">{pickLang('অনুপস্থিত', 'Absent')}</th>
                          <th className="p-2.5 text-center">{pickLang('মোট ছুটির দিন', 'Leave Days')}</th>
                          <th className="p-2.5 text-center">{pickLang('মোট ছুটির ঘণ্টা', 'Leave Hours')}</th>
                          <th className="p-2.5 text-right">{pickLang('মোট ওভারটাইম', 'Overtime Hours')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {allPersonnelYearlySummary.map((row) => {
                          const key = `${row.person.entityType}:${row.person.id}`;
                          const isCurrent =
                            activePerson && `${activePerson.entityType}:${activePerson.id}` === key;
                          return (
                            <tr
                              key={key}
                              onClick={() => setSelectedPersonKey(key)}
                              className={`cursor-pointer transition ${
                                isCurrent ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="p-2.5">
                                <div className="font-bold text-slate-900">
                                  {pickLang(row.person.nameBangla, row.person.nameEnglish)}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {row.person.entityType === 'teacher'
                                    ? pickLang('শিক্ষক', 'Teacher')
                                    : pickLang('কর্মচারী', 'Staff')}{' '}
                                  · {getDesignationLocalized(row.person.designation, language)}
                                </div>
                              </td>
                              <td className="p-2.5 text-center font-mono font-bold text-emerald-800">
                                {formatNumLoc(row.totalPresent)}
                              </td>
                              <td className="p-2.5 text-center font-mono font-bold text-amber-700">
                                {formatNumLoc(row.late)}
                              </td>
                              <td className="p-2.5 text-center font-mono font-bold text-rose-700">
                                {formatNumLoc(row.absent)}
                              </td>
                              <td className="p-2.5 text-center font-mono font-bold text-sky-800">
                                {formatNumLoc(row.leaveDays)}
                              </td>
                              <td className="p-2.5 text-center font-mono font-bold text-sky-900">
                                {formatNumLoc(row.leaveHours)}
                              </td>
                              <td className="p-2.5 text-right font-mono font-bold text-indigo-800">
                                {formatDurationMinutes(row.overtimeMinutes, language)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </section>
  );
};
