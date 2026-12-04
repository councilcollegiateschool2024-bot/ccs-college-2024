import React, { useState, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { MonthlyAttendancePreview } from './MonthlyAttendancePreview';
import { UserAvatar } from '../common/UserAvatar';
import { getClassNameLocalized, getSectionNameLocalized } from '../../data/translations';
import { formatTime12HourLocalized, localizeDigits } from '../../utils/dateUtils';
import { History, Search, CheckCircle2, Clock, UserX, Calendar, FileText } from 'lucide-react';

export const StudentAttendanceHistoryPanel: React.FC = () => {
  const {
    students,
    classes,
    studentAttendance,
    leaveApplications,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
  } = useSchool();

  const [classFilter, setClassFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');

  const classOrderMap = useMemo(() => {
    const m = new Map<string, number>();
    classes.forEach((c, idx) => m.set(c.id, idx));
    return m;
  }, [classes]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        if (s.status !== 'active') return false;
        if (classFilter !== 'all' && s.classId !== classFilter) return false;
        if (q) {
          return (
            s.nameBangla.toLowerCase().includes(q) ||
            s.nameEnglish.toLowerCase().includes(q) ||
            String(s.rollNo).includes(q) ||
            (s.admissionNo || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const ordA = classOrderMap.get(a.classId) ?? 99;
        const ordB = classOrderMap.get(b.classId) ?? 99;
        if (ordA !== ordB) return ordA - ordB;
        return a.rollNo - b.rollNo;
      });
  }, [students, classFilter, searchQuery, classOrderMap]);

  const activeStudent = useMemo(() => {
    if (selectedStudentId) {
      const found = filteredStudents.find((s) => s.id === selectedStudentId) || students.find((s) => s.id === selectedStudentId);
      if (found) return found;
    }
    return filteredStudents[0] || null;
  }, [selectedStudentId, filteredStudents, students]);

  const studentRecords = useMemo(() => {
    if (!activeStudent) return [];
    const deduped = new Map<string, (typeof studentAttendance)[number]>();
    studentAttendance.forEach((rec) => {
      if (rec.studentId !== activeStudent.id) return;
      const prev = deduped.get(rec.date);
      if (!prev || (rec.status !== 'not_marked' && prev.status === 'not_marked') || (rec.auditTrail?.length || 0) >= (prev.auditTrail?.length || 0)) {
        deduped.set(rec.date, rec);
      }
    });
    return Array.from(deduped.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [activeStudent, studentAttendance]);

  const stats = useMemo(() => {
    let onTime = 0;
    let late = 0;
    let absent = 0;
    let leave = 0;
    studentRecords.forEach((r) => {
      if (r.status === 'present') onTime++;
      else if (r.status === 'late') late++;
      else if (r.status === 'absent') absent++;
      else if (r.status === 'leave' || r.status === 'excused') leave++;
    });
    return {
      onTime,
      late,
      totalPresent: onTime + late,
      absent,
      leave,
    };
  }, [studentRecords]);

  const studentLeaves = useMemo(() => {
    if (!activeStudent) return [];
    return leaveApplications.filter(
      (l) =>
        l.status === 'approved' &&
        (l.applicantType === 'student' || !l.applicantType) &&
        (l.applicantId === activeStudent.id || l.applicantName === activeStudent.nameBangla)
    );
  }, [activeStudent, leaveApplications]);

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
        <span className="px-2 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-bold">
          {pickLang('বিলম্ব (লেট)', 'Late')}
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
    if (status === 'leave' || status === 'excused') {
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

  return (
    <div className="space-y-6">
      {/* Per-Student Attendance History & Audit Log */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <History className="w-5 h-5 text-emerald-700" />
              <span>{pickLang('ব্যক্তিগত শিক্ষার্থী হাজিরা ইতিহাস ও অডিট লগ', 'Individual Student Attendance History & Audit Log')}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {pickLang(
                'প্লে থেকে পঞ্চম শ্রেণির যেকোনো শিক্ষার্থীর তারিখভিত্তিক উপস্থিতি, বিলম্ব, ছুটি ও সংশোধনের ইতিহাস দেখুন',
                'Inspect chronological attendance, arrival times, approved leaves, and correction history for any student'
              )}
            </p>
          </div>
        </div>

        {/* Selector Controls */}
        <div className="p-4 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {pickLang('শ্রেণি নির্বাচন', 'Filter Class')}
            </label>
            <select
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setSelectedStudentId('');
              }}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg font-semibold bg-white"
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
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {pickLang('শিক্ষার্থী খুঁজুন', 'Search Student')}
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={pickLang('নাম বা রোল...', 'Name or roll...')}
                className="w-full py-2 pl-8 pr-3 text-xs border border-slate-300 rounded-lg bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {pickLang('শিক্ষার্থী নির্বাচন করুন', 'Select Student')} ({formatNumLoc(filteredStudents.length)})
            </label>
            <select
              value={activeStudent?.id || ''}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg font-semibold bg-white"
            >
              {filteredStudents.length === 0 ? (
                <option value="">{pickLang('কোনো শিক্ষার্থী নেই', 'No matching students')}</option>
              ) : (
                filteredStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    {getClassNameLocalized(st.classId, language, classes)} · {pickLang('রোল', 'Roll')}{' '}
                    {formatNumLoc(st.rollNo)} — {pickLang(st.nameBangla, st.nameEnglish)}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Selected Student Summary & Log */}
        {activeStudent ? (
          <div className="p-4 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <UserAvatar
                  type="student"
                  id={activeStudent.id}
                  name={pickLang(activeStudent.nameBangla, activeStudent.nameEnglish)}
                  size="md"
                />
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {pickLang(activeStudent.nameBangla, activeStudent.nameEnglish)}
                  </h3>
                  <div className="text-xs text-slate-600 font-mono tabular-nums mt-0.5">
                    {getClassNameLocalized(activeStudent.classId, language, classes)} ·{' '}
                    {getSectionNameLocalized(activeStudent.section, language)} ·{' '}
                    {pickLang('রোল', 'Roll')}: {formatNumLoc(activeStudent.rollNo)} ·{' '}
                    {pickLang('ভর্তি নং:', 'ID:')} {activeStudent.admissionNo}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {pickLang('অভিভাবক:', 'Guardian:')} {activeStudent.guardianName} ({localizeDigits(activeStudent.mobile, language)})
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center font-mono tabular-nums">
                <div className="px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/60">
                  <div className="text-[10px] font-sans font-bold text-emerald-800">
                    {pickLang('মোট উপস্থিত (সঠিক+লেট)', 'Total Present')}
                  </div>
                  <div className="text-lg font-black text-emerald-800">{formatNumLoc(stats.totalPresent)}</div>
                </div>
                <div className="px-3 py-2 rounded-xl border border-amber-200 bg-amber-50/60">
                  <div className="text-[10px] font-sans font-bold text-amber-800">
                    {pickLang('মোট বিলম্ব', 'Total Late')}
                  </div>
                  <div className="text-lg font-black text-amber-800">{formatNumLoc(stats.late)}</div>
                </div>
                <div className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/60">
                  <div className="text-[10px] font-sans font-bold text-rose-800">
                    {pickLang('মোট অনুপস্থিত', 'Total Absent')}
                  </div>
                  <div className="text-lg font-black text-rose-700">{formatNumLoc(stats.absent)}</div>
                </div>
                <div className="px-3 py-2 rounded-xl border border-sky-200 bg-sky-50/60">
                  <div className="text-[10px] font-sans font-bold text-sky-800">
                    {pickLang('অনুমোদিত ছুটি', 'Approved Leave')}
                  </div>
                  <div className="text-lg font-black text-sky-800">{formatNumLoc(stats.leave)}</div>
                </div>
              </div>
            </div>

            {studentLeaves.length > 0 && (
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-xs text-sky-900">
                <div className="font-bold flex items-center gap-1.5 mb-1">
                  <FileText className="w-3.5 h-3.5 text-sky-700" />
                  <span>{pickLang('অনুমোদিত ছুটির তালিকা', 'Approved Leave Applications')}</span>
                </div>
                <div className="space-y-1">
                  {studentLeaves.map((lv) => (
                    <div key={lv.id} className="font-mono text-[11px]">
                      {formatDateLoc(lv.startDate)} – {formatDateLoc(lv.endDate)} ({formatNumLoc(lv.totalDays)}d) · {lv.reason}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {studentRecords.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                <Calendar className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                {pickLang('এই শিক্ষার্থীর কোনো হাজিরা ইতিহাস এখনও সংরক্ষিত হয়নি।', 'No attendance records found for this student yet.')}
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[360px]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="p-2.5">{pickLang('তারিখ', 'Date')}</th>
                      <th className="p-2.5">{pickLang('অবস্থা', 'Status')}</th>
                      <th className="p-2.5">{pickLang('আগমন সময়', 'Arrival Time')}</th>
                      <th className="p-2.5">{pickLang('বিলম্ব', 'Late')}</th>
                      <th className="p-2.5">{pickLang('যাচাইকরণ ও মন্তব্য', 'Verification & Remarks')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50 align-top">
                        <td className="p-2.5 font-mono tabular-nums font-bold text-slate-800 whitespace-nowrap">
                          {formatDateLoc(rec.date)}
                        </td>
                        <td className="p-2.5">{statusBadge(rec.status)}</td>
                        <td className="p-2.5 font-mono tabular-nums text-slate-700">
                          {rec.timeIn ? formatTime12HourLocalized(rec.timeIn, language) : '—'}
                        </td>
                        <td className="p-2.5 font-mono tabular-nums text-amber-700 font-bold">
                          {rec.status === 'late' && (rec.lateMinutes || 0) > 0
                            ? `+${formatNumLoc(rec.lateMinutes || 0)}m`
                            : '—'}
                        </td>
                        <td className="p-2.5 text-slate-600">
                          <div>{rec.remarks || (rec.verifiedBy === 'auto_absence' ? pickLang('স্বয়ংক্রিয় অনুপস্থিতি', 'Auto-Absence') : '—')}</div>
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
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-500">
            {pickLang('ইতিহাস দেখতে একজন শিক্ষার্থী নির্বাচন করুন।', 'Select a student to inspect attendance history.')}
          </div>
        )}
      </div>

      {/* Full Monthly Matrix & Calendar Preview */}
      <MonthlyAttendancePreview />
    </div>
  );
};
