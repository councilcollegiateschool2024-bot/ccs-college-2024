import React, { useState, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { UserAvatar } from '../common/UserAvatar';
import { getDesignationLocalized } from '../../data/translations';
import {
  calculateDailyWorkingHours,
  calculateOutTimeMetrics,
  computeLeaveDaysAndHours,
  formatDurationMinutes,
  formatTime12HourLocalized,
  localizeDigits,
} from '../../utils/dateUtils';
import {
  History,
  Search,
  Calendar,
  FileText,
  PhoneCall,
  AlertTriangle,
} from 'lucide-react';

interface UnifiedPersonnel {
  entityType: 'teacher' | 'staff';
  id: string;
  nameBangla: string;
  nameEnglish: string;
  designation: string;
  employeeId?: string;
  mobile?: string;
}

interface UnifiedAttendanceRow {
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
  verifiedBy?: string;
  auditTrail?: Array<{
    oldStatus?: string;
    newStatus?: string;
    modifiedBy: string;
    modifiedById?: string;
    timestamp?: string;
    reason?: string;
  }>;
}

const sanitizePhoneForTel = (raw?: string): string | null => {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10) return null;
  return raw.trim().startsWith('+') ? `+${digits}` : digits;
};

export const TeacherAttendanceHistoryPanel: React.FC = () => {
  const {
    teachers,
    staffMembers,
    teacherAttendance,
    staffAttendance,
    leaveApplications,
    schedule,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
  } = useSchool();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [entityFilter, setEntityFilter] = useState<'all' | 'teacher' | 'staff'>('all');
  const [selectedPersonKey, setSelectedPersonKey] = useState<string>('');

  const expectedClosingTime =
    schedule.teacherClosingTime || schedule.closingTime || '15:00';
  const dailyWorkingHours =
    schedule.dailyWorkingHours ||
    calculateDailyWorkingHours(schedule.openingTime || '08:00', expectedClosingTime);

  const activePersonnel = useMemo<UnifiedPersonnel[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: UnifiedPersonnel[] = [];

    if (entityFilter === 'all' || entityFilter === 'teacher') {
      teachers.forEach((t) => {
        if (t.accountDeleted || t.isSubAccountDisabled || t.status === 'inactive') return;
        list.push({
          entityType: 'teacher',
          id: t.id,
          nameBangla: t.nameBangla,
          nameEnglish: t.nameEnglish,
          designation: t.designation,
          employeeId: t.employeeId,
          mobile: t.mobile,
        });
      });
    }

    if (entityFilter === 'all' || entityFilter === 'staff') {
      staffMembers.forEach((s) => {
        if ((s as any).accountDeleted || s.status === 'deleted' || s.status === 'inactive' || s.status === 'archived') return;
        list.push({
          entityType: 'staff',
          id: s.id,
          nameBangla: s.nameBangla,
          nameEnglish: s.nameEnglish,
          designation: s.designation,
          employeeId: s.employeeId,
          mobile: s.mobile,
        });
      });
    }

    return list
      .filter((p) => {
        if (!q) return true;
        return (
          (p.nameBangla || '').toLowerCase().includes(q) ||
          (p.nameEnglish || '').toLowerCase().includes(q) ||
          (p.employeeId || '').toLowerCase().includes(q) ||
          (p.designation || '').toLowerCase().includes(q) ||
          (p.mobile || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.nameEnglish || a.nameBangla).localeCompare(b.nameEnglish || b.nameBangla));
  }, [teachers, staffMembers, entityFilter, searchQuery]);

  const activePerson = useMemo(() => {
    if (selectedPersonKey) {
      const found = activePersonnel.find(
        (p) => `${p.entityType}:${p.id}` === selectedPersonKey || p.id === selectedPersonKey
      );
      if (found) return found;
    }
    return activePersonnel[0] || null;
  }, [selectedPersonKey, activePersonnel]);

  const personRecords = useMemo<UnifiedAttendanceRow[]>(() => {
    if (!activePerson) return [];
    const deduped = new Map<string, UnifiedAttendanceRow>();

    if (activePerson.entityType === 'teacher') {
      teacherAttendance.forEach((rec) => {
        if (rec.teacherId !== activePerson.id) return;
        const prev = deduped.get(rec.date);
        if (
          !prev ||
          (rec.status !== 'not_marked' && prev.status === 'not_marked') ||
          (rec.auditTrail?.length || 0) >= (prev.auditTrail?.length || 0)
        ) {
          deduped.set(rec.date, rec);
        }
      });
    } else {
      staffAttendance.forEach((rec) => {
        if (rec.staffId !== activePerson.id) return;
        const prev = deduped.get(rec.date);
        if (
          !prev ||
          (rec.status !== 'not_marked' && prev.status === 'not_marked') ||
          (rec.auditTrail?.length || 0) >= (prev.auditTrail?.length || 0)
        ) {
          deduped.set(rec.date, {
            id: rec.id,
            date: rec.date,
            status: rec.status,
            checkInTime: rec.checkInTime,
            checkOutTime: rec.checkOutTime,
            lateMinutes: rec.lateMinutes,
            durationHours: rec.durationHours,
            overtimeMinutes: rec.overtimeMinutes,
            remarks: rec.remarks,
            verifiedBy: rec.verifiedBy,
            auditTrail: rec.auditTrail,
          });
        }
      });
    }

    return Array.from(deduped.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [activePerson, teacherAttendance, staffAttendance]);

  const personLeaves = useMemo(() => {
    if (!activePerson) return [];
    return leaveApplications.filter(
      (l) =>
        l.status === 'approved' &&
        l.applicantType === activePerson.entityType &&
        (l.applicantId === activePerson.id ||
          l.applicantName === activePerson.nameBangla ||
          l.applicantName === activePerson.nameEnglish)
    );
  }, [activePerson, leaveApplications]);

  const leaveTotals = useMemo(() => {
    let totalDays = 0;
    let totalHours = 0;
    personLeaves.forEach((lv) => {
      const calc = computeLeaveDaysAndHours(lv, dailyWorkingHours);
      totalDays += calc.days;
      totalHours += calc.hours;
    });
    return {
      totalDays: Number(totalDays.toFixed(2)),
      totalHours: Number(totalHours.toFixed(2)),
    };
  }, [personLeaves, dailyWorkingHours]);

  const stats = useMemo(() => {
    let onTime = 0;
    let late = 0;
    let absent = 0;
    let leave = 0;
    let totalOvertimeMinutes = 0;

    personRecords.forEach((r) => {
      if (r.status === 'present') onTime++;
      else if (r.status === 'late') late++;
      else if (r.status === 'absent') absent++;
      else if (r.status === 'on_leave') leave++;

      if (typeof r.overtimeMinutes === 'number' && r.overtimeMinutes > 0) {
        totalOvertimeMinutes += r.overtimeMinutes;
      } else if (r.checkOutTime) {
        const metrics = calculateOutTimeMetrics(
          r.checkInTime || r.timeIn,
          r.checkOutTime,
          expectedClosingTime
        );
        totalOvertimeMinutes += metrics.overtimeMinutes;
      }
    });

    return {
      onTime,
      late,
      totalPresent: onTime + late,
      absent,
      leave,
      totalOvertimeMinutes,
    };
  }, [personRecords, expectedClosingTime]);

  const statusBadge = (status: string) => {
    if (status === 'present') {
      return (
        <span className="px-2 py-0.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-bold">
          {pickLang('উপস্থিত', 'Present')}
        </span>
      );
    }
    if (status === 'late') {
      return (
        <span className="px-2 py-0.5 rounded border border-amber-300 bg-amber-50 text-amber-800 text-[11px] font-bold">
          {pickLang('দেরিতে উপস্থিত (লেট)', 'Late')}
        </span>
      );
    }
    if (status === 'absent') {
      return (
        <span className="px-2 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-800 text-[11px] font-bold">
          {pickLang('অনুপস্থিত', 'Absent')}
        </span>
      );
    }
    if (status === 'on_leave') {
      return (
        <span className="px-2 py-0.5 rounded border border-sky-200 bg-sky-50 text-sky-800 text-[11px] font-bold">
          {pickLang('অনুমোদিত ছুটি', 'Approved Leave')}
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-600 text-[11px] font-semibold">
        {pickLang('অনির্ধারিত', 'Not Marked')}
      </span>
    );
  };

  const telHref = sanitizePhoneForTel(activePerson?.mobile);

  return (
    <div className="space-y-6" data-testid="teacher-attendance-history-panel">
      <div className="bg-white rounded-2xl border border-emerald-900/15 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-emerald-800 bg-emerald-900 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
              <History className="w-5 h-5 text-amber-300" />
              <span>
                {pickLang(
                  'শিক্ষক ও কর্মচারী উপস্থিতি ইতিহাস, ওভারটাইম ও ছুটি লগ',
                  'Teacher & Staff Attendance History, Overtime & Leave Log'
                )}
              </span>
            </h2>
            <p className="text-xs text-emerald-200 mt-0.5">
              {pickLang(
                'আগমন/প্রস্থানের সময়, মোট কর্মঘণ্টা, অতিরিক্ত সময় (ওভারটাইম) এবং অনুমোদিত ছুটির দিন ও ঘণ্টা দেখুন',
                'Inspect check-in/out times, duty hours, overtime hours, and approved leave days & hours'
              )}
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-emerald-800/70 p-1 rounded-xl border border-emerald-700/60">
            {(
              [
                { id: 'all', bn: 'সকল', en: 'All' },
                { id: 'teacher', bn: 'শিক্ষক', en: 'Teachers' },
                { id: 'staff', bn: 'কর্মচারী', en: 'Staff' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setEntityFilter(tab.id);
                  setSelectedPersonKey('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  entityFilter === tab.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-emerald-100 hover:bg-emerald-700/60'
                }`}
              >
                {pickLang(tab.bn, tab.en)}
              </button>
            ))}
          </div>
        </div>

        {/* Selector Controls */}
        <div className="p-4 border-b border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 bg-emerald-50/35">
          <div>
            <label
              htmlFor="teacher-history-search"
              className="block text-[11px] font-bold text-emerald-950 mb-1"
            >
              {pickLang('শিক্ষক বা কর্মচারী খুঁজুন', 'Search Teacher or Staff')}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                id="teacher-history-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={pickLang('নাম, পদবি, আইডি বা মোবাইল...', 'Name, designation, ID or mobile...')}
                className="w-full min-h-[44px] py-2 pl-9 pr-3 text-xs sm:text-sm border border-emerald-900/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="teacher-history-select"
              className="block text-[11px] font-bold text-emerald-950 mb-1"
            >
              {pickLang('ব্যক্তি নির্বাচন করুন', 'Select Person')} ({formatNumLoc(activePersonnel.length)})
            </label>
            <select
              id="teacher-history-select"
              data-testid="teacher-history-select"
              value={activePerson ? `${activePerson.entityType}:${activePerson.id}` : ''}
              onChange={(e) => setSelectedPersonKey(e.target.value)}
              className="w-full min-h-[44px] py-2 px-3 text-xs sm:text-sm border border-emerald-900/20 rounded-xl font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              {activePersonnel.length === 0 ? (
                <option value="">{pickLang('কোনো ফলাফল পাওয়া যায়নি', 'No matching personnel')}</option>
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

        {/* Selected Person Summary & History Log */}
        {activePerson ? (
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  type={activePerson.entityType === 'staff' ? 'staff' : 'teacher'}
                  id={activePerson.id}
                  name={pickLang(activePerson.nameBangla, activePerson.nameEnglish)}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-slate-900 truncate">
                      {pickLang(activePerson.nameBangla, activePerson.nameEnglish)}
                    </h3>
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
                  <div className="text-xs text-slate-700 mt-1 flex flex-wrap items-center gap-2">
                    {telHref ? (
                      <a
                        href={`tel:${telHref}`}
                        className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-900 hover:underline tabular-nums"
                      >
                        <PhoneCall className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{localizeDigits(activePerson.mobile || '', language)}</span>
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        <span>{pickLang('মোবাইল নম্বর নেই', 'Mobile missing')}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center font-mono tabular-nums">
                <div className="px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70">
                  <div className="text-[10px] font-sans font-bold text-emerald-900">
                    {pickLang('মোট উপস্থিত', 'Total Present')}
                  </div>
                  <div className="text-lg font-black text-emerald-800">{formatNumLoc(stats.totalPresent)}</div>
                </div>
                <div className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/80">
                  <div className="text-[10px] font-sans font-bold text-amber-950">
                    {pickLang('মোট বিলম্ব', 'Total Late')}
                  </div>
                  <div className="text-lg font-black text-amber-700">{formatNumLoc(stats.late)}</div>
                </div>
                <div className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/70">
                  <div className="text-[10px] font-sans font-bold text-rose-900">
                    {pickLang('মোট অনুপস্থিত', 'Total Absent')}
                  </div>
                  <div className="text-lg font-black text-rose-700">{formatNumLoc(stats.absent)}</div>
                </div>
                <div className="px-3 py-2 rounded-xl border border-sky-200 bg-sky-50/70">
                  <div className="text-[10px] font-sans font-bold text-sky-900">
                    {pickLang('মোট ছুটি (দিন / ঘ.)', 'Leave (Days / Hrs)')}
                  </div>
                  <div className="text-sm font-black text-sky-800 mt-0.5">
                    {formatNumLoc(leaveTotals.totalDays)} {pickLang('দি.', 'd')} · {formatNumLoc(leaveTotals.totalHours)} {pickLang('ঘ.', 'h')}
                  </div>
                </div>
                <div className="px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50/70 col-span-2 sm:col-span-1">
                  <div className="text-[10px] font-sans font-bold text-indigo-900">
                    {pickLang('অতিরিক্ত সময় (OT)', 'Overtime Hours')}
                  </div>
                  <div className="text-sm font-black text-indigo-800 mt-0.5">
                    {formatDurationMinutes(stats.totalOvertimeMinutes, language)}
                  </div>
                </div>
              </div>
            </div>

            {personLeaves.length > 0 && (
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-xs text-sky-900">
                <div className="font-bold flex flex-wrap items-center justify-between gap-2 mb-1">
                  <span className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-sky-700" />
                    <span>{pickLang('অনুমোদিত ছুটির তালিকা', 'Approved Leave Applications')}</span>
                  </span>
                  <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-sky-200">
                    {pickLang('মোট:', 'Total:')}{' '}
                    {formatNumLoc(leaveTotals.totalDays)} {pickLang('দিন', 'days')} ·{' '}
                    {formatNumLoc(leaveTotals.totalHours)} {pickLang('ঘণ্টা', 'hrs')}
                  </span>
                </div>
                <div className="space-y-1">
                  {personLeaves.map((lv) => {
                    const calc = computeLeaveDaysAndHours(lv, dailyWorkingHours);
                    return (
                      <div key={lv.id} className="font-mono text-[11px] tabular-nums">
                        {formatDateLoc(lv.startDate)} – {formatDateLoc(lv.endDate)} ({formatNumLoc(calc.days)}{' '}
                        {pickLang('দিন', 'd')} · {formatNumLoc(calc.hours)} {pickLang('ঘণ্টা', 'h')}) · {lv.reason}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {personRecords.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                <Calendar className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                {pickLang(
                  'কোনো হাজিরা ইতিহাস এখনও সংরক্ষিত হয়নি।',
                  'No attendance records found yet.'
                )}
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[420px]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="p-2.5">{pickLang('তারিখ', 'Date')}</th>
                      <th className="p-2.5">{pickLang('অবস্থা', 'Status')}</th>
                      <th className="p-2.5">{pickLang('ইন-টাইম', 'In-Time')}</th>
                      <th className="p-2.5">{pickLang('আউট-টাইম', 'Out-Time')}</th>
                      <th className="p-2.5">{pickLang('কর্মঘণ্টা ও ওভারটাইম', 'Duty & Overtime')}</th>
                      <th className="p-2.5">{pickLang('বিলম্ব', 'Late')}</th>
                      <th className="p-2.5">{pickLang('যাচাইকরণ ও মন্তব্য', 'Verification & Remarks')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {personRecords.map((rec) => {
                      const checkIn = rec.checkInTime || rec.timeIn;
                      const outMetrics = rec.checkOutTime
                        ? calculateOutTimeMetrics(checkIn, rec.checkOutTime, expectedClosingTime)
                        : null;
                      const dutyHrs = rec.durationHours ?? outMetrics?.durationHours ?? 0;
                      const otMins = rec.overtimeMinutes ?? outMetrics?.overtimeMinutes ?? 0;
                      return (
                        <tr key={rec.id} className="hover:bg-slate-50 align-top">
                          <td className="p-2.5 font-mono tabular-nums font-bold text-slate-800 whitespace-nowrap">
                            {formatDateLoc(rec.date)}
                          </td>
                          <td className="p-2.5">{statusBadge(rec.status)}</td>
                          <td className="p-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {checkIn ? formatTime12HourLocalized(checkIn, language) : '—'}
                          </td>
                          <td className="p-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {rec.checkOutTime ? formatTime12HourLocalized(rec.checkOutTime, language) : '—'}
                          </td>
                          <td className="p-2.5 font-mono tabular-nums whitespace-nowrap">
                            {rec.checkOutTime ? (
                              <div className="space-y-0.5">
                                <div className="text-slate-800 font-bold">
                                  {formatNumLoc(dutyHrs)} {pickLang('ঘণ্টা', 'hrs')}
                                </div>
                                {otMins > 0 && (
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 font-bold text-[10px]">
                                    +{formatDurationMinutes(otMins, language)} OT
                                  </span>
                                )}
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="p-2.5 font-mono tabular-nums text-amber-700 font-bold whitespace-nowrap">
                            {rec.status === 'late' && (rec.lateMinutes || 0) > 0
                              ? `+${formatNumLoc(rec.lateMinutes || 0)}m`
                              : '—'}
                          </td>
                          <td className="p-2.5 text-slate-600">
                            <div>
                              {rec.remarks ||
                                (rec.verifiedBy === 'auto_absence'
                                  ? pickLang('স্বয়ংক্রিয় অনুপস্থিতি', 'Auto-Absence')
                                  : '—')}
                            </div>
                            {rec.auditTrail && rec.auditTrail.length > 0 && (
                              <div className="mt-1 text-[10px] text-slate-500 font-mono">
                                {rec.auditTrail.map((a, i) => (
                                  <div key={i}>
                                    [{a.oldStatus || 'none'} &rarr; {a.newStatus}] {a.modifiedBy}: {a.reason}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-500">
            {pickLang('ইতিহাস দেখতে একজন শিক্ষক বা কর্মচারী নির্বাচন করুন।', 'Select a teacher or staff member to inspect attendance history.')}
          </div>
        )}
      </div>
    </div>
  );
};
