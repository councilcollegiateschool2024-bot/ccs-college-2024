import React, { useState, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { getDhakaMonthDates, getDhakaNow, calculateAttendancePercentage } from '../../utils/dateUtils';
import { SchoolHeader } from '../SchoolHeader';
import {
  Calendar,
  Filter,
  Printer,
  Download,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  FileSpreadsheet,
  FileText,
  Search,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';

interface MonthlyAttendancePreviewProps {
  onClose?: () => void;
}

export const MonthlyAttendancePreview: React.FC<MonthlyAttendancePreviewProps> = ({ onClose }) => {
  const {
    students,
    classes,
    studentAttendance,
    schoolInfo,
    schedule,
    currentRole,
    isDateHolidayOrOff,
  } = useSchool();

  // Dynamic Asia/Dhaka Current Month & Year
  const dhakaNow = useMemo(() => getDhakaNow(), []);
  const todayParts = dhakaNow.dateISO.split('-').map(Number); // [2026, 11, 2]

  const [selectedYear, setSelectedYear] = useState<number>(todayParts[0]);
  const [selectedMonth, setSelectedMonth] = useState<number>(todayParts[1] - 1); // 0-indexed: 10 = Nov

  // Filter States
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedGroup, setSelectedGroup] = useState<string>('all'); // 'all' | 'Group A' | 'Group B'
  const [selectedStudentId, setSelectedStudentId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewType, setViewType] = useState<'day_by_day' | 'student_calendar'>('day_by_day');

  // Month Days Info
  const monthDays = useMemo(() => {
    return getDhakaMonthDates(selectedYear, selectedMonth);
  }, [selectedYear, selectedMonth]);

  // Bengali Month Names
  const banglaMonthNames = [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
  ];

  // Filter Students
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (s.status !== 'active') return false;
      if (selectedClass !== 'all' && s.classId !== selectedClass) return false;
      if (selectedGroup !== 'all' && (s.group || 'Group A') !== selectedGroup) return false;
      if (selectedStudentId !== 'all' && s.id !== selectedStudentId) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          s.nameBangla.toLowerCase().includes(q) ||
          s.nameEnglish.toLowerCase().includes(q) ||
          String(s.rollNo).includes(q)
        );
      }
      return true;
    }).sort((a, b) => a.rollNo - b.rollNo);
  }, [students, selectedClass, selectedGroup, selectedStudentId, searchQuery]);

  const studentIdSet = useMemo(() => new Set(filteredStudents.map((s) => s.id)), [filteredStudents]);

  // Aggregate stats per day of the month
  const dayStats = useMemo(() => {
    return monthDays.map((day) => {
      const holCheck = isDateHolidayOrOff(day.dateISO);
      const isDayHolidayOrOff = holCheck.isOff || day.isFriday || day.isHoliday;

      // Find all records for this date matching the filtered students
      const dayRecords = studentAttendance.filter(
        (r) => r.date === day.dateISO && studentIdSet.has(r.studentId)
      );

      const presentCount = dayRecords.filter((r) => r.status === 'present').length;
      const lateCount = dayRecords.filter((r) => r.status === 'late').length;
      const absentCount = dayRecords.filter((r) => r.status === 'absent').length;
      const leaveCount = dayRecords.filter((r) => r.status === 'leave' || r.status === 'excused').length;

      const totalEnrolled = filteredStudents.length;
      const totalEligible = Math.max(0, totalEnrolled - leaveCount);
      const rate = totalEligible > 0 ? calculateAttendancePercentage(presentCount, lateCount, totalEligible) : 0;

      return {
        ...day,
        isHoliday: isDayHolidayOrOff,
        holidayTitle: holCheck.holidayTitle || (day.isFriday ? 'সাপ্তাহিক ছুটি (শুক্রবার)' : undefined),
        holidayCategory: holCheck.holidayCategory,
        presentCount,
        lateCount,
        absentCount,
        leaveCount,
        rate,
        totalEnrolled,
      };
    });
  }, [monthDays, studentAttendance, studentIdSet, filteredStudents, isDateHolidayOrOff]);

  // Overall Month Totals (Excluding Fridays, holidays, and future dates)
  const monthSummary = useMemo(() => {
    const elapsedSchoolDays = dayStats.filter((d) => !d.isHoliday && !d.isFuture);
    const totalEligibleSchoolDays = elapsedSchoolDays.length;

    let totalPresent = 0;
    let totalLate = 0;
    let totalAbsent = 0;
    let totalLeave = 0;

    elapsedSchoolDays.forEach((d) => {
      totalPresent += d.presentCount;
      totalLate += d.lateCount;
      totalAbsent += d.absentCount;
      totalLeave += d.leaveCount;
    });

    const totalPossibleSlots = totalEligibleSchoolDays * filteredStudents.length;
    const netPossibleSlots = Math.max(0, totalPossibleSlots - totalLeave);
    const overallRate = netPossibleSlots > 0 ? calculateAttendancePercentage(totalPresent, totalLate, netPossibleSlots) : 0;

    return {
      totalEligibleSchoolDays,
      totalPresent,
      totalLate,
      totalAbsent,
      totalLeave,
      overallRate,
    };
  }, [dayStats, filteredStudents]);

  // Student-wise Monthly Summary
  const studentSummaries = useMemo(() => {
    const elapsedSchoolDays = monthDays.filter((d) => !d.isFriday && !d.isHoliday && !d.isFuture);
    const totalEligibleSchoolDays = elapsedSchoolDays.length;

    return filteredStudents.map((st) => {
      const records = studentAttendance.filter(
        (r) => r.studentId === st.id && r.date.startsWith(`${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`)
      );

      let presentDays = 0;
      let lateDays = 0;
      let absentDays = 0;
      let leaveDays = 0;

      // Map date -> status for fast grid render
      const dateStatusMap: Record<string, string> = {};
      records.forEach((r) => {
        dateStatusMap[r.date] = r.status;
        if (r.status === 'present') presentDays++;
        else if (r.status === 'late') lateDays++;
        else if (r.status === 'absent') absentDays++;
        else if (r.status === 'leave' || r.status === 'excused') leaveDays++;
      });

      const effectiveEligible = Math.max(1, totalEligibleSchoolDays - leaveDays);
      const studentRate = calculateAttendancePercentage(presentDays, lateDays, effectiveEligible);

      return {
        student: st,
        presentDays,
        lateDays,
        absentDays,
        leaveDays,
        studentRate,
        dateStatusMap,
      };
    });
  }, [filteredStudents, studentAttendance, selectedYear, selectedMonth, monthDays]);

  // Export CSV Function
  const handleExportCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,\uFEFF'; // BOM for UTF-8 Bengali support

    if (viewType === 'day_by_day') {
      csvContent += 'তারিখ,বার,স্ট্যাটাস,মোট শিক্ষার্থী,উপস্থিত,বিলম্ব,অনুপস্থিত,অনুমোদিত ছুটি,উপস্থিতির হার (%)\n';
      dayStats.forEach((d) => {
        const statusText = d.isFriday ? 'শুক্রবার ছুটি' : d.isFuture ? 'ভবিষ্যৎ তারিখ' : 'নিয়মিত কর্মদিবস';
        csvContent += `"${d.dateISO}","${d.dayNameBn}","${statusText}",${d.totalEnrolled},${d.presentCount},${d.lateCount},${d.absentCount},${d.leaveCount},${d.rate}%\n`;
      });
    } else {
      csvContent += 'রোল,শিক্ষার্থীর নাম,শ্রেণি,গ্রুপ,উপস্থিত দিন,বিলম্ব দিন,অনুপস্থিত দিন,ছুটি,উপস্থিতির হার (%)\n';
      studentSummaries.forEach((s) => {
        csvContent += `${s.student.rollNo},"${s.student.nameBangla}","${s.student.classId}","${s.student.group || 'Group A'}",${s.presentDays},${s.lateDays},${s.absentDays},${s.leaveDays},${s.studentRate}%\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `CCS_Monthly_Attendance_${banglaMonthNames[selectedMonth]}_${selectedYear}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print Report Function
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Navigation */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4 mb-4">
          <div>
            <div className="flex items-center space-x-2">
              <Calendar className="w-6 h-6 text-emerald-600" />
              <h2 className="text-xl font-bold text-slate-800">
                পূর্ণাঙ্গ মাসিক উপস্থিতি প্রিভিউ (Monthly Attendance Preview)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              এশিয়া/ঢাকা টাইমজোনে বর্তমান মাস ও ঐতিহাসিক মাসের পূর্ণাঙ্গ হাজিরা বিবরণী ও ক্যালেন্ডার
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2">
            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center space-x-1.5 transition-colors border"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>এক্সেল/সিএসভি (Export CSV)</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center space-x-1.5 shadow-sm transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট / পিডিএফ (Print & PDF)</span>
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100"
              >
                বন্ধ করুন
              </button>
            )}
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
          {/* Month & Year Selector */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">মাস নির্বাচন করুন</label>
            <div className="flex space-x-1.5">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                {banglaMonthNames.map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="w-24 text-xs p-2 rounded-lg border border-slate-300 bg-white font-semibold font-mono"
              >
                <option value={2025}>2025</option>
                <option value={2026}>2026</option>
                <option value={2027}>2027</option>
              </select>
            </div>
          </div>

          {/* Class Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">শ্রেণি (Class)</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white font-semibold"
            >
              <option value="all">সকল শ্রেণি (All Classes)</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.nameBangla}
                </option>
              ))}
            </select>
          </div>

          {/* Group A / Group B Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">গ্রুপ ফিল্টার (Group)</label>
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white font-semibold text-emerald-800"
            >
              <option value="all">সকল গ্রুপ (All Groups)</option>
              <option value="Group A">গ্রুপ ক (Group A)</option>
              <option value="Group B">গ্রুপ খ (Group B)</option>
            </select>
          </div>

          {/* Student Selector / Search */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">নির্দিষ্ট শিক্ষার্থী</label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নাম বা রোল খুঁজুন..."
              className="w-full text-xs p-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* View Type Toggle */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">প্রদর্শন ধরন</label>
            <div className="flex rounded-lg overflow-hidden border border-slate-300">
              <button
                type="button"
                onClick={() => setViewType('day_by_day')}
                className={`flex-1 py-2 text-[11px] font-bold ${
                  viewType === 'day_by_day' ? 'bg-emerald-600 text-white' : 'bg-slate-50 text-slate-700'
                }`}
              >
                তারিখভিত্তিক
              </button>
              <button
                type="button"
                onClick={() => setViewType('student_calendar')}
                className={`flex-1 py-2 text-[11px] font-bold ${
                  viewType === 'student_calendar' ? 'bg-emerald-600 text-white' : 'bg-slate-50 text-slate-700'
                }`}
              >
                শিক্ষার্থী গ্রিড
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Printable School Header (shows only on print) */}
      <div className="hidden print:block mb-4">
        <SchoolHeader />
        <div className="text-center mt-3 border-b-2 border-emerald-900 pb-2">
          <h2 className="text-lg font-bold text-slate-900">
            মাসিক উপস্থিতি প্রতিবেদন — {banglaMonthNames[selectedMonth]} {selectedYear}
          </h2>
          <p className="text-xs text-slate-600">
            শ্রেণি: {selectedClass === 'all' ? 'সকল শ্রেণি' : selectedClass} | গ্রুপ: {selectedGroup === 'all' ? 'সকল গ্রুপ' : selectedGroup} | টাইমজোন: Asia/Dhaka
          </p>
        </div>
      </div>

      {/* Monthly Summary Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-sm">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">মোট কর্মদিবস</span>
          <span className="text-lg font-black text-slate-800">{monthSummary.totalEligibleSchoolDays} দিন</span>
          <span className="text-[10px] text-slate-500 block">শুক্রবার ও ছুটি বাদে</span>
        </div>
        <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-200 shadow-sm">
          <span className="text-[10px] uppercase font-bold text-emerald-600 block">মোট উপস্থিতি</span>
          <span className="text-lg font-black text-emerald-700">{monthSummary.totalPresent}</span>
          <span className="text-[10px] text-emerald-600 block">সময়মতো উপস্থিত</span>
        </div>
        <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 shadow-sm">
          <span className="text-[10px] uppercase font-bold text-amber-600 block">মোট বিলম্ব</span>
          <span className="text-lg font-black text-amber-700">{monthSummary.totalLate}</span>
          <span className="text-[10px] text-amber-600 block">০৮:১০ এর পরে</span>
        </div>
        <div className="bg-red-50 rounded-xl p-3 border border-red-200 shadow-sm">
          <span className="text-[10px] uppercase font-bold text-red-600 block">মোট অনুপস্থিত</span>
          <span className="text-lg font-black text-red-700">{monthSummary.totalAbsent}</span>
          <span className="text-[10px] text-red-600 block">কর্মদিবসে অনুপস্থিত</span>
        </div>
        <div className="bg-blue-50 rounded-xl p-3 border border-blue-200 shadow-sm">
          <span className="text-[10px] uppercase font-bold text-blue-600 block">অনুমোদিত ছুটি</span>
          <span className="text-lg font-black text-blue-700">{monthSummary.totalLeave}</span>
          <span className="text-[10px] text-blue-600 block">ছুটি আবেদন মঞ্জুর</span>
        </div>
        <div className="bg-teal-50 rounded-xl p-3 border border-teal-200 shadow-sm">
          <span className="text-[10px] uppercase font-bold text-teal-600 block">মাসিক উপস্থিতির হার</span>
          <span className="text-lg font-black text-teal-800">{monthSummary.overallRate}%</span>
          <span className="text-[10px] text-teal-600 block">(উপস্থিত + বিলম্ব) ÷ কর্মদিবস</span>
        </div>
      </div>

      {/* Main Content Table: Day-by-Day View */}
      {viewType === 'day_by_day' && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 bg-slate-50 border-b flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800 flex items-center">
              <Calendar className="w-4 h-4 text-emerald-600 mr-2" />
              {banglaMonthNames[selectedMonth]} {selectedYear} — সকল তারিখের উপস্থিতি বিশ্লেষণ
            </h3>
            <span className="text-xs text-slate-500 font-medium">
              মোট শিক্ষার্থী: {filteredStudents.length} জন (গ্রুপ: {selectedGroup})
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/80 text-slate-700 border-b uppercase font-bold text-[11px]">
                <tr>
                  <th className="py-2.5 px-3">তারিখ ও বার</th>
                  <th className="py-2.5 px-3">দিবস প্রকৃতি</th>
                  <th className="py-2.5 px-3 text-center">মোট শিক্ষার্থী</th>
                  <th className="py-2.5 px-3 text-center text-emerald-700">উপস্থিত</th>
                  <th className="py-2.5 px-3 text-center text-amber-700">বিলম্ব</th>
                  <th className="py-2.5 px-3 text-center text-red-700">অনুপস্থিত</th>
                  <th className="py-2.5 px-3 text-center text-blue-700">অনুমোদিত ছুটি</th>
                  <th className="py-2.5 px-3 text-right">উপস্থিতির হার (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dayStats.map((d) => (
                  <tr
                    key={d.dateISO}
                    className={`hover:bg-slate-50 transition-colors ${
                      d.isToday ? 'bg-emerald-50/60 font-semibold' : d.isFriday ? 'bg-amber-50/40 text-slate-500' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono">
                      {d.dateISO} <span className="text-slate-500 font-sans">({d.dayNameBn})</span>
                      {d.isToday && (
                        <span className="ml-2 text-[10px] bg-emerald-600 text-white px-1.5 py-0.5 rounded-full font-bold">
                          আজ
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {d.isFriday ? (
                        <span className="text-amber-800 bg-amber-100 px-2 py-0.5 rounded text-[10px] font-bold">
                          শুক্রবার সাপ্তাহিক ছুটি
                        </span>
                      ) : d.isFuture ? (
                        <span className="text-slate-400 bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                          ভবিষ্যৎ তারিখ
                        </span>
                      ) : (
                        <span className="text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded text-[10px] font-bold">
                          নিয়মিত কর্মদিবস
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold">{d.totalEnrolled}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-emerald-600">
                      {d.isFuture ? '-' : d.presentCount}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-amber-600">
                      {d.isFuture ? '-' : d.lateCount}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-red-600">
                      {d.isFuture || d.isFriday ? '-' : d.absentCount}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-blue-600">
                      {d.isFuture ? '-' : d.leaveCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-black">
                      {d.isFriday ? (
                        <span className="text-slate-400 font-normal">ছুটি</span>
                      ) : d.isFuture ? (
                        <span className="text-slate-400 font-normal">-</span>
                      ) : (
                        <span
                          className={`${
                            d.rate >= 80
                              ? 'text-emerald-700'
                              : d.rate >= 60
                              ? 'text-amber-700'
                              : 'text-red-700'
                          }`}
                        >
                          {d.rate}%
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Main Content Table: Student-wise Monthly Grid View */}
      {viewType === 'student_calendar' && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 bg-slate-50 border-b flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-800 flex items-center">
                <Users className="w-4 h-4 text-emerald-600 mr-2" />
                শিক্ষার্থীভিত্তিক মাসিক ক্যালেন্ডার ও উপস্থিতি হার (Student Monthly Grid)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                সংকেত: <span className="font-bold text-emerald-700">P</span> = উপস্থিত,{' '}
                <span className="font-bold text-amber-700">L</span> = বিলম্ব,{' '}
                <span className="font-bold text-red-700">A</span> = অনুপস্থিত,{' '}
                <span className="font-bold text-blue-700">Lve</span> = ছুটি,{' '}
                <span className="text-slate-400">Fri</span> = শুক্রবার
              </p>
            </div>
            <div className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
              গ্রুপ: {selectedGroup === 'all' ? 'সকল গ্রুপ' : selectedGroup}
            </div>
          </div>

          <div className="overflow-x-auto max-h-[600px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100/90 text-slate-700 border-b sticky top-0 z-10 text-[10px]">
                <tr>
                  <th className="py-2 px-2 sticky left-0 bg-slate-100 z-20 w-12 text-center">রোল</th>
                  <th className="py-2 px-3 sticky left-12 bg-slate-100 z-20 min-w-[140px]">শিক্ষার্থীর নাম</th>
                  <th className="py-2 px-2 min-w-[80px]">গ্রুপ</th>
                  {monthDays.map((d) => (
                    <th
                      key={d.dayNumber}
                      className={`py-1 px-1.5 text-center min-w-[26px] ${
                        d.isFriday ? 'bg-amber-100/70 text-amber-900 font-bold' : ''
                      }`}
                      title={`${d.dateISO} (${d.dayNameBn})`}
                    >
                      {d.dayNumber}
                    </th>
                  ))}
                  <th className="py-2 px-2 text-center text-emerald-800 bg-emerald-50">মোট উপ.</th>
                  <th className="py-2 px-2 text-center text-amber-800 bg-amber-50">বিলম্ব</th>
                  <th className="py-2 px-2 text-center text-red-800 bg-red-50">অনুপ.</th>
                  <th className="py-2 px-2 text-center text-blue-800 bg-blue-50">ছুটি</th>
                  <th className="py-2 px-3 text-right font-black bg-slate-200">হার (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11px]">
                {studentSummaries.map((item) => (
                  <tr key={item.student.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2 px-2 text-center font-mono font-bold sticky left-0 bg-white z-10">
                      {item.student.rollNo}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-800 sticky left-12 bg-white z-10">
                      {item.student.nameBangla}
                    </td>
                    <td className="py-2 px-2">
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                        {item.student.group || 'Group A'}
                      </span>
                    </td>
                    {monthDays.map((d) => {
                      const st = item.dateStatusMap[d.dateISO];
                      return (
                        <td
                          key={d.dayNumber}
                          className={`py-1 px-1 text-center font-bold text-[10px] ${
                            d.isFriday ? 'bg-amber-50/50 text-slate-400' : ''
                          }`}
                        >
                          {d.isFriday ? (
                            <span className="text-slate-300 font-normal">-</span>
                          ) : d.isFuture ? (
                            <span className="text-slate-300 font-normal">·</span>
                          ) : st === 'present' ? (
                            <span className="text-emerald-700">P</span>
                          ) : st === 'late' ? (
                            <span className="text-amber-700">L</span>
                          ) : st === 'absent' ? (
                            <span className="text-red-600">A</span>
                          ) : st === 'leave' || st === 'excused' ? (
                            <span className="text-blue-600">Lv</span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2 px-2 text-center font-bold text-emerald-700 bg-emerald-50/60">
                      {item.presentDays}
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-amber-700 bg-amber-50/60">
                      {item.lateDays}
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-red-700 bg-red-50/60">
                      {item.absentDays}
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-blue-700 bg-blue-50/60">
                      {item.leaveDays}
                    </td>
                    <td className="py-2 px-3 text-right font-black bg-slate-100/80">
                      <span
                        className={`${
                          item.studentRate >= 80
                            ? 'text-emerald-700'
                            : item.studentRate >= 60
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        {item.studentRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
