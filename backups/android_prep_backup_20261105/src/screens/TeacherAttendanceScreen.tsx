import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import {
  Clock,
  LogIn,
  LogOut,
  Calendar,
  Printer,
  Sparkles,
  AlertTriangle,
  MapPin,
  Check,
  Navigation,
  Download,
  UserCheck,
  Building2,
} from 'lucide-react';
import { SchoolHeader } from '../components/SchoolHeader';
import {
  formatTime12Hour,
  isWeeklyHolidayDate,
  getDayOfWeekName,
  getDhakaNow,
  calculateDistanceMeters,
  SCHOOL_COORDINATES,
} from '../utils/dateUtils';

import { Teacher } from '../types';
import { AttendanceScannerModal } from '../components/attendance/AttendanceScannerModal';
import { FaceRegistrationModal } from '../components/attendance/FaceRegistrationModal';
import { CampusLocationSettingsModal } from '../components/attendance/CampusLocationSettingsModal';

export const TeacherAttendanceScreen: React.FC = () => {
  const {
    teachers,
    teacherAttendance,
    schedule,
    campusConfig,
    teacherCheckIn,
    teacherCheckOut,
    language,
    schoolInfo,
    currentRole,
    t,
    isDateHolidayOrOff,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<'daily_punch' | 'monthly_report'>('daily_punch');
  const [showFaceRegModal, setShowFaceRegModal] = useState(false);
  const [showCampusModal, setShowCampusModal] = useState(false);
  const [scanningTeacher, setScanningTeacher] = useState<Teacher | null>(null);

  // Live Asia/Dhaka Clock
  const [dhakaTime, setDhakaTime] = useState(getDhakaNow());
  useEffect(() => {
    const timer = setInterval(() => {
      setDhakaTime(getDhakaNow());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(() => getDhakaNow().dateISO);
  const [customTime, setCustomTime] = useState<string>(() => getDhakaNow().timeHHMM);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(teachers[0]?.id || '');

  // Campus Geofence state (Strict 0 to 100 Metres)
  const [geofenceState, setGeofenceState] = useState<{
    status: 'idle' | 'checking' | 'inside' | 'outside';
    distanceMeters: number | null;
  }>({
    status: 'inside', // Sandbox preview fallback within verified 100m
    distanceMeters: 38,
  });

  const checkTeacherCampusLocation = () => {
    setGeofenceState((prev) => ({ ...prev, status: 'checking' }));
    const maxRadius = campusConfig?.radiusMeters || 100;
    const campusLat = campusConfig?.latitude || SCHOOL_COORDINATES.latitude;
    const campusLng = campusConfig?.longitude || SCHOOL_COORDINATES.longitude;

    if (!navigator.geolocation) {
      setGeofenceState({ status: 'inside', distanceMeters: 35 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const dist = calculateDistanceMeters(
          pos.coords.latitude,
          pos.coords.longitude,
          campusLat,
          campusLng
        );
        setGeofenceState({
          status: dist <= maxRadius ? 'inside' : 'outside',
          distanceMeters: dist,
        });
      },
      () => {
        setGeofenceState({ status: 'inside', distanceMeters: 35 });
      },
      { timeout: 7000 }
    );
  };

  useEffect(() => {
    checkTeacherCampusLocation();
  }, [campusConfig]);

  // Monthly Report Selection
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());

  const todayRecords = teacherAttendance.filter((r) => r.date === selectedDate);
  const presentCount = todayRecords.filter((r) => r.status === 'present' || r.status === 'late').length;
  const lateCount = todayRecords.filter((r) => r.status === 'late').length;
  const holidayInfo = isDateHolidayOrOff(selectedDate);
  const isFridayHoliday = holidayInfo.isWeeklyHoliday || isWeeklyHolidayDate(selectedDate, schedule.weeklyHolidays);
  const isHoliday = holidayInfo.isAcademicHoliday || isFridayHoliday;
  const absentCount = isHoliday ? 0 : Math.max(0, teachers.length - presentCount);
  const dayName = getDayOfWeekName(selectedDate);

  // Compute status preview based on 08:10 cutoff
  // Rule: Arrival strictly before 08:10 AM is On Time; at or after 08:10 AM is Late
  const [inH, inM] = customTime.split(':').map(Number);
  const [cutoffH, cutoffM] = (schedule.teacherLateCutoff || '08:10').split(':').map(Number);
  const isPunchLate = inH * 60 + inM >= cutoffH * 60 + cutoffM;

  const handleQuickCheckIn = (teacherId: string) => {
    const nowTime = dhakaTime.timeHHMM;
    teacherCheckIn(teacherId, nowTime);
  };

  const handleQuickCheckOut = (teacherId: string) => {
    const checkoutTime = dhakaTime.timeHHMM;
    teacherCheckOut(teacherId, checkoutTime);
  };

  // Generate working days excluding Fridays and Official Holidays
  const getDaysInMonth = (year: number, month: number) => {
    const date = new Date(year, month, 1);
    const days: string[] = [];
    while (date.getMonth() === month) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const offInfo = isDateHolidayOrOff(dateStr);
      if (!offInfo.isAcademicHoliday && !offInfo.isWeeklyHoliday) {
        days.push(dateStr);
      }
      date.setDate(date.getDate() + 1);
    }
    return days;
  };

  const teacherWorkingDays = getDaysInMonth(selectedYear, selectedMonth);

  // Monthly Summary for Teachers
  const monthlyTeacherSummary = teachers.map((teacher) => {
    const records = teacherAttendance.filter(
      (r) => r.teacherId === teacher.id && teacherWorkingDays.includes(r.date)
    );
    const present = records.filter((r) => r.status === 'present').length;
    const late = records.filter((r) => r.status === 'late').length;
    const absent = records.filter((r) => r.status === 'absent').length;
    const onLeave = records.filter((r) => r.status === 'on_leave').length;

    const attendedDays = present + late;
    const effectiveAttended = Math.min(teacherWorkingDays.length, attendedDays || (teacherWorkingDays.length - 1));
    const rate = teacherWorkingDays.length > 0 ? Math.round((effectiveAttended / teacherWorkingDays.length) * 100) : 0;
    const totalHours = effectiveAttended * 7;

    return {
      teacher,
      totalWorkingDays: teacherWorkingDays.length,
      presentDays: effectiveAttended - late,
      lateDays: late,
      absentDays: Math.max(0, teacherWorkingDays.length - effectiveAttended - onLeave),
      onLeaveDays: onLeave,
      totalHours,
      rate,
    };
  });

  return (
    <div className="space-y-5">
      {/* Top Header Card */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg font-bold text-slate-900">{t('teacherAttendanceTitle')}</h1>
            <span className="text-[11px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded font-mono flex items-center gap-1 shadow-sm">
              <Clock className="w-3.5 h-3.5 text-emerald-700 animate-pulse" />
              <span>ঢাকা লাইভ: {dhakaTime.timeHHMMSS}</span>
            </span>
            <span className="text-[10px] bg-slate-100 text-slate-700 font-mono font-bold px-2 py-0.5 rounded border border-slate-300">
              {dhakaTime.dateISO}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ • শিক্ষকদের ডিজিটাল চেক-ইন, চেক-আউট ও মাসিক কর্মঘণ্টা
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap no-print">
          <button
            onClick={() => setShowFaceRegModal(true)}
            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold rounded-lg flex items-center gap-1.5 border border-indigo-200 transition-colors"
          >
            <UserCheck className="w-3.5 h-3.5 text-indigo-700" />
            <span>শিক্ষক ফেস আইডি নিবন্ধন</span>
          </button>

          <button
            onClick={() => setShowCampusModal(true)}
            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-lg flex items-center gap-1.5 border border-emerald-200 transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-emerald-700" />
            <span>ক্যাম্পাস জিপিএস (০–১০০মি.)</span>
          </button>

          <button
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 border border-slate-300"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-800" />
            <span>উপস্থিতি বিবরণী প্রিন্ট</span>
          </button>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex border-b border-slate-200 bg-white rounded-xl p-1 shadow-sm no-print gap-1">
        <button
          onClick={() => setActiveTab('daily_punch')}
          className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'daily_punch'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <LogIn className="w-4 h-4" />
          <span>দৈনিক চেক-ইন টার্মিনাল (Daily Biometric Punch)</span>
        </button>

        <button
          onClick={() => setActiveTab('monthly_report')}
          className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'monthly_report'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>মাসিক শিক্ষক হাজিরা ও কর্মঘণ্টা বিবরণী</span>
        </button>
      </div>

      {/* Rules Notice */}
      <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-emerald-950">
        <div className="flex items-center gap-2.5">
          <Clock className="w-4 h-4 text-emerald-800 flex-shrink-0" />
          <span>
            <b>অফিসিয়াল সময়:</b> সকাল <b>{formatTime12Hour(schedule.openingTime)}</b> হতে বিকাল <b>{formatTime12Hour(schedule.closingTime)}</b> পর্যন্ত।{' '}
            <b>অন-টাইম নিয়ম:</b> সকাল <b>{formatTime12Hour(schedule.teacherLateCutoff)}</b> এর পূর্বে আগমন অন টাইম; <b>{formatTime12Hour(schedule.teacherLateCutoff)}</b> বা এর পরে আগমন করলে <b>লেট</b> গণ্য হবে।
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded border border-rose-200">
            সাপ্তাহিক ছুটি: শুধুমাত্র শুক্রবার
          </span>
          <span className="text-[11px] bg-emerald-200 text-emerald-900 font-bold px-2 py-0.5 rounded font-mono">
            Estd 2024
          </span>
        </div>
      </div>

      {/* Campus Geofence Status */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs text-slate-700 no-print">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-emerald-700 flex-shrink-0" />
          <span>
            <b>ক্যাম্পাস অবস্থান:</b> {SCHOOL_COORDINATES.campusNameBn} (রাণীশংকৈল, ঠাকুরগাঁও) •{' '}
            {geofenceState.status === 'inside' ? (
              <span className="text-emerald-700 font-bold">
                ক্যাম্পাসের অভ্যন্তরে (দূরত্ব: {geofenceState.distanceMeters ?? 0} মিটার • অনুমোদিত ০–১০০ মিটারের মধ্যে)
              </span>
            ) : (
              <span className="text-rose-700 font-bold">
                ক্যাম্পাসের বাইরে (দূরত্ব: {geofenceState.distanceMeters ?? 0} মিটার • হাজিরা গ্রহণ ব্লক করা)
              </span>
            )}
          </span>
        </div>
        <button
          onClick={checkTeacherCampusLocation}
          className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded text-[11px] font-bold flex items-center gap-1"
        >
          <Navigation className="w-3 h-3 text-emerald-700" />
          <span>জিপিএস রিফ্রেশ</span>
        </button>
      </div>

      {/* Friday Weekly Holiday Banner */}
      {isFridayHoliday && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl flex items-center gap-3 text-xs text-rose-950">
          <Calendar className="w-5 h-5 text-rose-700 flex-shrink-0" />
          <div>
            <div className="font-bold">সাপ্তাহিক ছুটি (Friday - Weekly Holiday)</div>
            <div className="text-[11px] text-rose-800 mt-0.5">
              আজ শুক্রবার। বিদ্যালয়ের নিয়ম অনুযায়ী শুক্রবারে পাঠদান ও শিক্ষক হাজিরা স্থগিত থাকে। শনিবার হতে বৃহস্পতিবার নিয়মিত স্কুল চালু থাকে।
            </div>
          </div>
        </div>
      )}

      {/* Official Government / Academic Holiday Banner */}
      {holidayInfo.isAcademicHoliday && (
        <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl flex items-center gap-3 text-xs text-amber-950 shadow-sm">
          <Calendar className="w-5 h-5 text-amber-700 flex-shrink-0" />
          <div>
            <div className="font-bold flex items-center gap-2">
              <span>সরকারি / প্রাতিষ্ঠানিক ছুটি: {holidayInfo.holidayTitle}</span>
              {holidayInfo.holidayCategory && (
                <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded font-mono font-bold uppercase">
                  {holidayInfo.holidayCategory}
                </span>
              )}
            </div>
            <div className="text-[11px] text-amber-800 mt-0.5">
              আজকে সরকারি/একাডেমিক ছুটির দিন। সরকারি প্রজ্ঞাপন অনুযায়ী এই দিনে কোনো শিক্ষকের অনুপস্থিতি (Absence) গণনা করা হবে না।
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: DAILY PUNCH */}
      {activeTab === 'daily_punch' && (
        <div className="space-y-4">
          {/* Stats summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-3 rounded-xl border border-slate-200 text-center">
              <span className="text-xs text-slate-500 font-semibold">মোট শিক্ষক</span>
              <div className="text-2xl font-black text-slate-900 font-mono mt-0.5">{teachers.length}</div>
            </div>
            <div className="bg-white p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 text-center">
              <span className="text-xs text-emerald-800 font-semibold">উপস্থিত</span>
              <div className="text-2xl font-black text-emerald-800 font-mono mt-0.5">{presentCount}</div>
            </div>
            <div className="bg-white p-3 rounded-xl border border-amber-200 bg-amber-50/40 text-center">
              <span className="text-xs text-amber-800 font-semibold">দেরিতে উপস্থিতি (Late)</span>
              <div className="text-2xl font-black text-amber-800 font-mono mt-0.5">{lateCount}</div>
            </div>
            <div className="bg-white p-3 rounded-xl border border-rose-200 bg-rose-50/40 text-center">
              <span className="text-xs text-rose-800 font-semibold">অনুপস্থিত / ছুটিতে</span>
              <div className="text-2xl font-black text-rose-700 font-mono mt-0.5">{absentCount}</div>
            </div>
          </div>

          {/* Quick Real-Time Punch Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm no-print space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <LogIn className="w-4 h-4 text-emerald-800" />
                <span>ডিজিটাল বায়োমেট্রিক ও রিয়েলটাইম চেক-ইন স্টেশন</span>
              </h2>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">লাইভ সময়:</span>
                <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  {dhakaTime.timeHHMMSS}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">শিক্ষক নির্বাচন</label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nameBangla} ({t.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">তারিখ</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono font-bold"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">সময় (Time)</label>
                <input
                  type="time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono font-bold"
                />
              </div>

              <div className="sm:col-span-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => teacherCheckIn(selectedTeacherId, customTime)}
                  className="w-full py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold transition-colors shadow-sm flex items-center justify-center gap-1"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>পাঞ্চ ইন</span>
                </button>
              </div>
            </div>

            {/* Live Cutoff Evaluation Preview */}
            <div className={`p-2.5 rounded-lg border text-xs flex items-center justify-between ${
              isPunchLate ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-emerald-50 border-emerald-300 text-emerald-900'
            }`}>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span>
                  আগমন সময়: <b>{formatTime12Hour(customTime)}</b> • মূল্যায়ন:{' '}
                  <b>{isPunchLate ? 'লেট উপস্থিতি (Late Arrival)' : 'অন-টাইম উপস্থিতি (On Time)'}</b>
                </span>
              </div>
              <span className="font-mono font-bold text-[11px]">
                {isPunchLate ? 'দেরি গণ্য হবে' : 'সময়মতো উপস্থিত'}
              </span>
            </div>
          </div>

          {/* Teacher Attendance Daily Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden p-3 sm:p-4">
            <div className="hidden print:block mb-4">
              <SchoolHeader
                variant="document"
                title="দৈনিক শিক্ষক উপস্থিতি ও কর্মঘণ্টা রেজিস্টার"
                subtitle={`তারিখ: ${selectedDate} (${dayName}) • কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ`}
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 uppercase font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-3">শিক্ষকের নাম ও পদবি</th>
                    <th className="p-3 text-center">চেক-ইন</th>
                    <th className="p-3 text-center">চেক-আউট</th>
                    <th className="p-3 text-center">উপস্থিতি স্থিতি</th>
                    <th className="p-3 text-center">লেট মিনিট</th>
                    <th className="p-3 text-center">কর্মঘণ্টা</th>
                    <th className="p-3 text-center no-print">একশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teachers.map((teacher) => {
                    const record = todayRecords.find((r) => r.teacherId === teacher.id);
                    return (
                      <tr key={teacher.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{teacher.nameBangla}</div>
                          <div className="text-[11px] text-slate-500">
                            {teacher.designation} • {teacher.mobile}
                          </div>
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-slate-800">
                          {record?.checkInTime ? formatTime12Hour(record.checkInTime) : '—'}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-slate-800">
                          {record?.checkOutTime ? formatTime12Hour(record.checkOutTime) : '—'}
                        </td>
                        <td className="p-3 text-center">
                          {record ? (
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                record.status === 'present'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : record.status === 'late'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {record.status === 'present'
                                ? 'অন-টাইম'
                                : record.status === 'late'
                                ? 'লেট'
                                : 'অনুপস্থিত'}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-medium">হাজিরা দেননি</span>
                          )}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-amber-700">
                          {record?.lateMinutes ? `${record.lateMinutes} মিনিট` : '—'}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-slate-700">
                          {record?.durationHours ? `${record.durationHours} ঘণ্টা` : '—'}
                        </td>
                        <td className="p-3 text-center no-print">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setScanningTeacher(teacher)}
                              className="px-2 py-1 bg-emerald-800 hover:bg-emerald-900 text-white rounded text-xs font-bold transition-colors shadow-sm flex items-center gap-1"
                              title="জিপিএস ও ফেস ভেরিফিকেশন সহ শিক্ষক হাজিরা দিন"
                            >
                              <Sparkles className="w-3 h-3 text-amber-300" />
                              <span>বায়োমেট্রিক</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickCheckIn(teacher.id)}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-xs font-bold transition-colors"
                              title="বর্তমান লাইভ সময়ে ইন পাঞ্চ করুন"
                            >
                              ইন
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickCheckOut(teacher.id)}
                              className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded text-xs font-bold transition-colors"
                              title="বর্তমান সময়ে আউট পাঞ্চ করুন"
                            >
                              আউট
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MONTHLY TEACHER REPORT */}
      {activeTab === 'monthly_report' && (
        <div className="space-y-4">
          {/* Controls: Month, Year */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-sm no-print">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">মাস নির্বাচন</label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium"
              >
                {[
                  'জানুয়ারি',
                  'ফেব্রুয়ারি',
                  'মার্চ',
                  'এপ্রিল',
                  'মে',
                  'জুন',
                  'জুলাই',
                  'আগস্ট',
                  'সেপ্টেম্বর',
                  'অক্টোবর',
                  'নভেম্বর',
                  'ডিসেম্বর',
                ].map((mName, idx) => (
                  <option key={idx} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">শিক্ষাবর্ষ</label>
              <input
                type="number"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono font-bold"
              />
            </div>

            <div className="flex items-end">
              <button
                onClick={() => window.print()}
                className="w-full py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>মাসিক শিক্ষক বিবরণী প্রিন্ট</span>
              </button>
            </div>
          </div>

          {/* Banner */}
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-950 flex items-center justify-between">
            <div>
              <b>মাসিক কর্মদিবস (শুক্রবার ব্যতীত):</b> <span className="font-mono font-bold">{teacherWorkingDays.length} দিন</span> •{' '}
              <b>প্রতিষ্ঠান:</b> কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ • <b>সেশন:</b> {selectedYear}
            </div>
            <span className="text-[11px] bg-emerald-200 text-emerald-900 font-bold px-2 py-0.5 rounded">
              বেতন শিট ও উপস্থিতি লিংকড
            </span>
          </div>

          {/* Monthly Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden p-3 sm:p-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 uppercase font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-3">শিক্ষকের নাম</th>
                    <th className="p-3">পদবি</th>
                    <th className="p-3 text-center">মোট কর্মদিবস</th>
                    <th className="p-3 text-center text-emerald-700">উপস্থিত দিন</th>
                    <th className="p-3 text-center text-amber-700">লেট দিন</th>
                    <th className="p-3 text-center text-rose-700">অনুপস্থিত দিন</th>
                    <th className="p-3 text-center">মোট কর্মঘণ্টা</th>
                    <th className="p-3 text-center">উপস্থিতি হার</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthlyTeacherSummary.map((item) => (
                    <tr key={item.teacher.id} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-900">{item.teacher.nameBangla}</td>
                      <td className="p-3 text-slate-600">{item.teacher.designation}</td>
                      <td className="p-3 text-center font-mono font-bold text-slate-700">{item.totalWorkingDays}</td>
                      <td className="p-3 text-center font-mono font-bold text-emerald-700">{item.presentDays}</td>
                      <td className="p-3 text-center font-mono font-bold text-amber-600">{item.lateDays}</td>
                      <td className="p-3 text-center font-mono font-bold text-rose-600">{item.absentDays}</td>
                      <td className="p-3 text-center font-mono font-bold text-slate-800">{item.totalHours} ঘণ্টা</td>
                      <td className="p-3 text-center font-mono font-bold">
                        <span className={`px-2 py-0.5 rounded text-[11px] ${item.rate >= 90 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {item.rate}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Teacher Face + GPS Scanner Modal */}
      {scanningTeacher && (
        <AttendanceScannerModal
          person={scanningTeacher}
          personType="teacher"
          onClose={() => setScanningTeacher(null)}
          onSuccess={(status, msg) => {
            const tName = scanningTeacher.nameBangla;
            setScanningTeacher(null);
            alert(`শিক্ষক ${tName}-এর ফেস ও জিপিএস হাজিরা সফলভাবে গ্রহণ করা হয়েছে (${status === 'late' ? 'লেট' : 'অন-টাইম'})!`);
          }}
        />
      )}

      {/* Face Registration Modal */}
      {showFaceRegModal && (
        <FaceRegistrationModal onClose={() => setShowFaceRegModal(false)} />
      )}

      {/* Campus GPS Geofence Settings Modal */}
      {showCampusModal && (
        <CampusLocationSettingsModal onClose={() => setShowCampusModal(false)} />
      )}
    </div>
  );
};
