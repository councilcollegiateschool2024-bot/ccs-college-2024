import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ActiveTab } from '../components/Navigation';
import { OfficialLogo } from '../components/OfficialLogo';
import { LogoUploadModal } from '../components/LogoUploadModal';
import { formatTime12Hour, formatDateDDMMYYYY } from '../utils/dateUtils';
import { TeacherDashboardScreen } from './TeacherDashboardScreen';
import {
  Users,
  CalendarCheck,
  UserCheck,
  Receipt,
  Award,
  Bell,
  Clock,
  ArrowRight,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  DollarSign,
  GraduationCap,
  Sparkles,
  Camera,
  FileText,
  Database,
  ShieldCheck,
  Smartphone,
  CalendarDays,
  FileCheck,
  Settings,
  BookOpen,
  UserCog,
  PhoneCall,
  CalendarClock,
  FileCheck2,
  History,
} from 'lucide-react';

interface DashboardScreenProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ setActiveTab }) => {
  const {
    students,
    teachers,
    studentAttendance,
    teacherAttendance,
    feeReceipts,
    salaryPayments,
    exams,
    results,
    notices,
    currentRole,
    activeStudentId,
    language,
    schedule,
    schoolInfo,
    teacherCheckIn,
    academicHolidays,
    t,
  } = useSchool();

  // Current calculations
  const today = '2026-10-24'; // Current system date
  const todayStudentAtt = studentAttendance.filter((r) => r.date === today);
  const enrolledInAtt = todayStudentAtt.length || students.length;
  const presentStudents = todayStudentAtt.filter((r) => r.status === 'present' || r.status === 'late').length;
  const absentStudents = todayStudentAtt.filter((r) => r.status === 'absent').length;
  const attPercent = enrolledInAtt > 0 ? Math.round((presentStudents / enrolledInAtt) * 100) : 0;

  const todayTeacherAtt = teacherAttendance.filter((r) => r.date === today);
  const presentTeachers = todayTeacherAtt.filter((r) => r.status === 'present' || r.status === 'late').length;

  const todayReceipts = feeReceipts.filter((r) => !r.isReversed);
  const totalCollectedToday = todayReceipts.reduce((sum, r) => sum + r.amount, 0);

  const activeStudent = students.find((s) => s.id === activeStudentId) || students[0];
  const activeStudentResult = results.find((r) => r.studentId === activeStudent?.id);

  const myTeacher = teachers.find((t) => t.id === 't-4') || teachers[0];
  const myCheckInToday = teacherAttendance.find((r) => r.date === today && r.teacherId === myTeacher.id);
  const [showLogoModal, setShowLogoModal] = useState<boolean>(false);

  // Dedicated role-based Teacher Dashboard
  if (currentRole === 'teacher') {
    return <TeacherDashboardScreen setActiveTab={setActiveTab} />;
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-emerald-700/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            onClick={() => setShowLogoModal(true)}
            title="অফিসিয়াল লোগো আপলোড বা পরিবর্তন করতে ক্লিক করুন"
            className="relative cursor-pointer group flex-shrink-0"
          >
            <OfficialLogo size={64} className="hidden sm:inline-flex" />
            <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
              <Camera className="w-5 h-5 text-white" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-extrabold uppercase">
                {schoolInfo.institutionTypeBangla}
              </span>
              <span className="text-xs text-emerald-200 font-mono font-bold">
                স্কুল কোড: {schoolInfo.schoolCode} • EMIS: {schoolInfo.emisCode}
              </span>
              <span className="text-xs text-emerald-300">
                {language === 'bn' ? `সেশন: ${schedule.effectiveDate.slice(0, 4)}` : `Session: ${schedule.effectiveDate.slice(0, 4)}`}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight font-serif mt-1">
              {schoolInfo.nameBangla}
            </h1>
            <p className="text-xs text-emerald-200 mt-0.5 font-medium">
              {schoolInfo.nameEnglish} • {schoolInfo.unionWardBangla}, {schoolInfo.clusterBangla}, {schoolInfo.upazilaBangla}, {schoolInfo.districtBangla}
            </p>
          </div>
        </div>

        {/* Current Role & Headteacher badge */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
          <div className="bg-emerald-950/60 backdrop-blur-sm border border-emerald-600/50 rounded-xl px-4 py-2 flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></div>
            <div>
              <div className="text-[10px] text-emerald-300 uppercase tracking-wider font-bold">
                {language === 'bn' ? 'প্রধান শিক্ষক' : 'Headteacher'}
              </div>
              <div className="text-xs font-bold text-white">
                {schoolInfo.headteacherNameBangla}
              </div>
            </div>
          </div>

          <div className="bg-emerald-950/80 border border-emerald-600/50 rounded-xl px-3 py-2 text-right">
            <div className="text-[10px] text-emerald-300 uppercase font-bold">
              {language === 'bn' ? 'সক্রিয় ভূমিকা' : 'Active Role'}
            </div>
            <div className="text-xs font-bold text-amber-300 capitalize">
              {currentRole.replace('_', ' ')}
            </div>
          </div>
        </div>
      </div>

      {/* Official Government Identity & School Information Strip */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div className="p-2 bg-emerald-50/70 border border-emerald-200 rounded-lg">
          <span className="text-[10px] text-slate-500 block">বিদ্যালয় কোড</span>
          <span className="font-mono font-black text-emerald-950 text-sm">{schoolInfo.schoolCode}</span>
        </div>
        <div className="p-2 bg-emerald-50/70 border border-emerald-200 rounded-lg">
          <span className="text-[10px] text-slate-500 block">EMIS কোড</span>
          <span className="font-mono font-black text-emerald-950 text-sm">{schoolInfo.emisCode}</span>
        </div>
        <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg">
          <span className="text-[10px] text-slate-500 block">প্রতিষ্ঠান ধরণ</span>
          <span className="font-bold text-slate-900">{schoolInfo.institutionTypeBangla}</span>
        </div>
        <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg">
          <span className="text-[10px] text-slate-500 block">ক্লাস্টার ও ইউনিয়ন</span>
          <span className="font-bold text-slate-900 truncate block">{schoolInfo.clusterBangla}, {schoolInfo.unionWardBangla}</span>
        </div>
        <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg">
          <span className="text-[10px] text-slate-500 block">উপজেলা ও জেলা</span>
          <span className="font-bold text-slate-900 truncate block">{schoolInfo.upazilaBangla}, {schoolInfo.districtBangla}</span>
        </div>
        <div className="p-2 bg-amber-50/70 border border-amber-200 rounded-lg">
          <span className="text-[10px] text-amber-900 font-semibold block">অনুমোদিত পদ</span>
          <span className="font-bold text-amber-950">প্রধান শিক্ষক ({schoolInfo.approvedPosts?.[0]?.postCount || 1} টি)</span>
        </div>
      </div>

      {/* Role-Specific Dashboard Views */}
      {currentRole === 'headteacher' && (
        <>
          {/* KPI Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Total Students */}
            <div
              onClick={() => setActiveTab('admission')}
              className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{t('totalStudents')}</span>
                <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
                  <Users className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 font-mono">
                {students.length} <span className="text-xs font-normal text-slate-400">জন</span>
              </div>
              <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>প্লে থেকে দশম ও কলেজ শ্রেণি</span>
              </div>
            </div>

            {/* Attendance Today */}
            <div
              onClick={() => setActiveTab('attendance')}
              className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{t('presentToday')}</span>
                <div className="p-2 bg-blue-50 text-blue-700 rounded-lg">
                  <CalendarCheck className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 font-mono">
                {attPercent}%
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                <span>উপস্থিত: {presentStudents}</span>
                <span className="text-rose-600 font-semibold">অনুপস্থিত: {absentStudents}</span>
              </div>
            </div>

            {/* Fee Collection */}
            <div
              onClick={() => setActiveTab('fees')}
              className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{t('todayCollection')}</span>
                <div className="p-2 bg-amber-50 text-amber-700 rounded-lg">
                  <Receipt className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 font-mono">
                ৳{totalCollectedToday.toLocaleString()}
              </div>
              <div className="mt-1 text-[11px] text-emerald-600 font-medium">
                নগদ, বিকাশ ও নগদ রসিদ
              </div>
            </div>

            {/* Teachers Present */}
            <div
              onClick={() => setActiveTab('teacher_attendance')}
              className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{t('teacherPresent')}</span>
                <div className="p-2 bg-purple-50 text-purple-700 rounded-lg">
                  <UserCheck className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 font-mono">
                {presentTeachers} / {teachers.length}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                স্কুল সময়: {schedule.openingTime} - {schedule.closingTime}
              </div>
            </div>
          </div>

          {/* Quick Action Grid */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-700" />
              {t('quickActions')}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                onClick={() => setActiveTab('attendance')}
                className="p-3 bg-emerald-50 hover:bg-emerald-100/80 text-emerald-950 rounded-xl border border-emerald-200 text-left transition-all"
              >
                <CalendarCheck className="w-5 h-5 text-emerald-700 mb-1" />
                <div className="font-bold text-xs">{t('markAttendance')}</div>
                <div className="text-[10px] text-slate-500">দৈনিক রোল কল ও হাজিরা</div>
              </button>

              <button
                onClick={() => setActiveTab('fees')}
                className="p-3 bg-amber-50 hover:bg-amber-100/80 text-amber-950 rounded-xl border border-amber-200 text-left transition-all"
              >
                <Receipt className="w-5 h-5 text-amber-700 mb-1" />
                <div className="font-bold text-xs">{t('takeFee')}</div>
                <div className="text-[10px] text-slate-500">রসিদ তৈরি ও প্রিন্ট</div>
              </button>

              <button
                onClick={() => setActiveTab('examinations')}
                className="p-3 bg-blue-50 hover:bg-blue-100/80 text-blue-950 rounded-xl border border-blue-200 text-left transition-all"
              >
                <Award className="w-5 h-5 text-blue-700 mb-1" />
                <div className="font-bold text-xs">{t('enterMarks')}</div>
                <div className="text-[10px] text-slate-500">মার্কশিট ও জিপিএ তৈরি</div>
              </button>

              <button
                onClick={() => setActiveTab('admission')}
                className="p-3 bg-purple-50 hover:bg-purple-100/80 text-purple-950 rounded-xl border border-purple-200 text-left transition-all"
              >
                <Users className="w-5 h-5 text-purple-700 mb-1" />
                <div className="font-bold text-xs">{t('admitStudent')}</div>
                <div className="text-[10px] text-slate-500">অনলাইন ভর্তি রেজিস্টার</div>
              </button>
            </div>
          </div>

          {/* Headteacher Account Security & Recovery Quick Access Banner */}
          {currentRole === 'headteacher' && (
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-4 sm:p-5 rounded-2xl shadow-sm border border-indigo-800/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="p-3 bg-indigo-600/30 border border-indigo-500/40 rounded-xl text-indigo-300">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm sm:text-base text-white">
                      প্রধান শিক্ষক অ্যাকাউন্ট নিরাপত্তা ও রিকভারি সেন্টার
                    </h3>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded font-mono font-bold">
                      সুরক্ষিত
                    </span>
                  </div>
                  <p className="text-xs text-indigo-200 mt-0.5">
                    পাসওয়ার্ড পরিবর্তন, মোবাইল নম্বর হালনাগাদ (OTP সহ), ইমেইল ভেরিফিকেশন ও অডিট হিস্টোরি
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('account_security')}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" />
                সিকিউরিটি সেটিংস খুলুন
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Examination Schedule, Result Publication & Government Holidays Dashboard Overview */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-sky-700" />
                  <span>বাৎসরিক পরীক্ষা সময়সূচি, ফলাফল শিডিউল ও সরকারি ছুটির ড্যাশবোর্ড</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  টার্মিনাল পরীক্ষার ১০-দফা তারিখ ট্র্যাকিং, ফলাফল প্রকাশনা অবস্থা ও আসন্ন সরকারি সাধারণ ছুটি
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('calendar_leave')}
                  className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-sky-200"
                >
                  <span>ক্যালেন্ডার ও সময়সূচি খুলুন</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 4 Overview Columns */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. Upcoming Examinations */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-sky-800 bg-sky-100 px-2 py-0.5 rounded">
                      আসন্ন পরীক্ষা সমূহ
                    </span>
                    <Clock className="w-4 h-4 text-sky-700" />
                  </div>

                  {(() => {
                    const upcoming = exams
                      .filter((e) => !e.isCancelled && e.status !== 'cancelled')
                      .slice(0, 2);

                    if (upcoming.length === 0) {
                      return <p className="text-xs text-slate-400 mt-3">বর্তমানে কোনো নির্ধারিত পরীক্ষা নেই</p>;
                    }

                    return (
                      <div className="mt-3 space-y-2.5">
                        {upcoming.map((ex) => (
                          <div key={ex.id} className="bg-white p-2.5 rounded-lg border border-slate-200 text-xs">
                            <p className="font-bold text-slate-900 truncate">{ex.nameBangla}</p>
                            <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono mt-1">
                              <span>শুরু: {formatDateDDMMYYYY(ex.startDate)}</span>
                              <span>শেষ: {formatDateDDMMYYYY(ex.endDate)}</span>
                            </div>
                            <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
                              <span>রুটিন: {formatDateDDMMYYYY(ex.routinePublicationDate)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                <button
                  onClick={() => setActiveTab('calendar_leave')}
                  className="text-[11px] font-bold text-sky-700 hover:text-sky-900 flex items-center gap-1 pt-2 border-t border-slate-200/60"
                >
                  <span>সকল পরীক্ষার সময়সূচি দেখুন</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {/* 2. Upcoming Result Publication */}
              <div className="bg-purple-50/50 p-4 rounded-xl border border-purple-200/80 space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-purple-800 bg-purple-100 px-2 py-0.5 rounded">
                      ফলাফল প্রকাশনা শিডিউল
                    </span>
                    <FileCheck2 className="w-4 h-4 text-purple-700" />
                  </div>

                  {(() => {
                    const pubList = exams
                      .filter((e) => !e.isCancelled && e.resultPublicationDate)
                      .slice(0, 2);

                    if (pubList.length === 0) {
                      return <p className="text-xs text-slate-400 mt-3">কোনো প্রকাশনা শিডিউল নির্ধারিত নেই</p>;
                    }

                    return (
                      <div className="mt-3 space-y-2.5">
                        {pubList.map((ex) => {
                          const isPub = ex.publicationStatus === 'published' || ex.isResultPublished;
                          return (
                            <div key={ex.id} className="bg-white p-2.5 rounded-lg border border-purple-100 text-xs">
                              <p className="font-bold text-slate-900 truncate">{ex.nameBangla}</p>
                              <div className="flex items-center justify-between mt-1">
                                <span className="text-[11px] font-bold text-purple-800 font-mono">
                                  {formatDateDDMMYYYY(ex.resultPublicationDate)}
                                </span>
                                <span
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                    isPub ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {isPub ? 'প্রকাশিত' : 'অপ্রকাশিত'}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400 block mt-0.5">
                                শেষ এন্ট্রি: {formatDateDDMMYYYY(ex.marksEntryDeadline)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>

                <button
                  onClick={() => setActiveTab('calendar_leave')}
                  className="text-[11px] font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1 pt-2 border-t border-purple-200/60"
                >
                  <span>ফলাফল প্রকাশনা নিয়ন্ত্রণ</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {/* 3. Recently Changed Exam Dates (Audit Trail) */}
              <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-200/80 space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 bg-amber-100 px-2 py-0.5 rounded">
                      সাম্প্রতিক তারিখ পরিবর্তন
                    </span>
                    <History className="w-4 h-4 text-amber-700" />
                  </div>

                  {(() => {
                    const changes = exams
                      .flatMap((ex) => (ex.changeHistory || []).map((ch) => ({ ...ch, examName: ex.nameBangla })))
                      .slice(0, 2);

                    if (changes.length === 0) {
                      return <p className="text-xs text-slate-400 mt-3">সাম্প্রতিক কোনো তারিখ পরিবর্তন নেই</p>;
                    }

                    return (
                      <div className="mt-3 space-y-2">
                        {changes.map((ch, idx) => (
                          <div key={idx} className="bg-white p-2 rounded-lg border border-amber-200 text-xs space-y-1">
                            <p className="font-bold text-slate-800 truncate text-[11px]">{ch.examName}</p>
                            <div className="text-[10px] text-slate-600">
                              <span className="font-bold text-sky-800">{ch.fieldNameBangla || ch.field}:</span>{' '}
                              <span className="line-through text-slate-400 font-mono">{ch.oldValue}</span> →{' '}
                              <span className="font-bold text-emerald-700 font-mono">{ch.newValue}</span>
                            </div>
                            <p className="text-[10px] text-slate-500 italic truncate">কারণ: {ch.reason}</p>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                <button
                  onClick={() => setActiveTab('calendar_leave')}
                  className="text-[11px] font-bold text-amber-800 hover:text-amber-950 flex items-center gap-1 pt-2 border-t border-amber-200/60"
                >
                  <span>সম্পূর্ণ অডিট হিস্টোরি</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {/* 4. Upcoming Government Holidays */}
              <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-200/80 space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded">
                      আসন্ন সরকারি ছুটি
                    </span>
                    <CalendarDays className="w-4 h-4 text-emerald-700" />
                  </div>

                  {(() => {
                    const holidays = (academicHolidays || []).slice(0, 2);
                    if (holidays.length === 0) {
                      return <p className="text-xs text-slate-400 mt-3">কোনো সরকারি ছুটি লোড হয়নি</p>;
                    }

                    return (
                      <div className="mt-3 space-y-2">
                        {holidays.map((h) => (
                          <div key={h.id} className="bg-white p-2.5 rounded-lg border border-emerald-100 text-xs">
                            <p className="font-bold text-slate-900 truncate">{h.titleBangla}</p>
                            <div className="flex items-center justify-between mt-1 text-[11px] font-mono">
                              <span className="text-slate-600">{formatDateDDMMYYYY(h.startDate)}</span>
                              <span className="font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded">
                                {h.totalDays} দিন
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                <button
                  onClick={() => setActiveTab('calendar_leave')}
                  className="text-[11px] font-bold text-emerald-800 hover:text-emerald-950 flex items-center gap-1 pt-2 border-t border-emerald-200/60"
                >
                  <span>বাৎসরিক ছুটির ক্যালেন্ডার</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* 10 Unified Main Modules Grid */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
                    ১০
                  </span>
                  <span>কেন্দ্রীয় প্রধান ড্যাশবোর্ড মডিউল (10 Main Unified Modules)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  একটি সমন্বিত ড্যাশবোর্ড থেকে বিদ্যালয়ের সকল মূল প্রশাসনিক ও অ্যাকাডেমিক কার্যক্রমে সরাসরি প্রবেশ করুন
                </p>
              </div>
              <span className="text-[11px] bg-emerald-50 text-emerald-800 font-bold px-3 py-1 rounded-full border border-emerald-200">
                Council Collegiate School and College
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Module 1: Profile Management */}
              <div
                onClick={() => setActiveTab('profile_management')}
                className="group p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer bg-slate-50/50 hover:bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="p-2.5 bg-emerald-100 text-emerald-800 rounded-xl group-hover:scale-105 transition-transform">
                      <Users className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                      মডিউল ০১
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-emerald-700 transition-colors">
                    ১. প্রোফাইল ব্যবস্থাপনা (Profile Management)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    শিক্ষক ও শিক্ষার্থী প্রোফাইল, ছবি, শিক্ষাগত যোগ্যতা, এনআইডি ও সনদপত্র আপলোড
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-bold text-emerald-700">
                  <span>{teachers.length} জন শিক্ষক • {students.length} জন শিক্ষার্থী</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Module 2: Attendance Management */}
              <div
                onClick={() => setActiveTab('attendance_management')}
                className="group p-4 rounded-xl border border-slate-200 hover:border-blue-500 hover:shadow-md transition-all cursor-pointer bg-slate-50/50 hover:bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="p-2.5 bg-blue-100 text-blue-800 rounded-xl group-hover:scale-105 transition-transform">
                      <CalendarCheck className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-200">
                      মডিউল ০২
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-blue-700 transition-colors">
                    ২. হাজিরা ব্যবস্থাপনা (Attendance Management)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    শিক্ষক-শিক্ষার্থী দৈনিক ও মাসিক হাজিরা, বিলম্ব ও অনুপস্থিতি রিপোর্ট এবং ছুটি অনুমোদন
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-bold text-blue-700">
                  <span>আজকের উপস্থিতি: {attPercent}% • শিক্ষক: {presentTeachers}/{teachers.length}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Module 3: Fee Collection and Salary Management */}
              <div
                onClick={() => setActiveTab('fee_salary_management')}
                className="group p-4 rounded-xl border border-slate-200 hover:border-amber-500 hover:shadow-md transition-all cursor-pointer bg-slate-50/50 hover:bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl group-hover:scale-105 transition-transform">
                      <Receipt className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full border border-amber-200">
                      মডিউল ০৩
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-amber-700 transition-colors">
                    ৩. ফি আদায় ও বেতন ব্যবস্থাপনা (Fee & Salary)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    ফি রসিদ, বকেয়া তালিকা ও ১-ক্লিক অভিভাবক কল, শিক্ষক পে-রোল ও বেতন অগ্রিম
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-bold text-amber-700">
                  <span>আজকের আদায়: ৳{totalCollectedToday.toLocaleString()}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Module 4: Examination and Results */}
              <div
                onClick={() => setActiveTab('exam_results')}
                className="group p-4 rounded-xl border border-slate-200 hover:border-purple-500 hover:shadow-md transition-all cursor-pointer bg-slate-50/50 hover:bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="p-2.5 bg-purple-100 text-purple-800 rounded-xl group-hover:scale-105 transition-transform">
                      <Award className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full border border-purple-200">
                      মডিউল ০৪
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-purple-700 transition-colors">
                    ৪. পরীক্ষা ও ফলাফল (Examination & Results)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    পরীক্ষা পরিচালনা, নম্বর এন্ট্রি, মার্কশিট, পূর্ণাঙ্গ ট্যাবুলেশন শিট ও প্রশংসাপত্র
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-bold text-purple-700">
                  <span>{exams.length} টি পরীক্ষা • NCTB গ্রেডিং স্কেল</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Module 5: Admission and Class Routine */}
              <div
                onClick={() => setActiveTab('admission_routine')}
                className="group p-4 rounded-xl border border-slate-200 hover:border-indigo-500 hover:shadow-md transition-all cursor-pointer bg-slate-50/50 hover:bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="p-2.5 bg-indigo-100 text-indigo-800 rounded-lg group-hover:scale-105 transition-transform">
                      <CalendarDays className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-200">
                      মডিউল ০৫
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-indigo-700 transition-colors">
                    ৫. ভর্তি ও ক্লাস রুটিন (Admission & Routine)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    অনলাইন ভর্তি আবেদন, নথি যাচাই, শ্রেণিভিত্তিক সাপ্তাহিক রুটিন ও পরীক্ষার সূচি
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-bold text-indigo-700">
                  <span>OCR নথি স্ক্যান ও অটো রুটিন শিডিউলার</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Module 6: Chapter Suggestions & Question Paper Generator */}
              <div
                onClick={() => setActiveTab('question_generator')}
                className="group p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer bg-slate-50/50 hover:bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="p-2.5 bg-rose-100 text-rose-800 rounded-xl group-hover:scale-105 transition-transform">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full border border-rose-200">
                      মডিউল ০৬ (NCTB)
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-rose-700 transition-colors">
                    ৬. অধ্যায়ভিত্তিক সাজেশন ও প্রশ্নপত্র (Question Maker)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    প্লে থেকে ১০ম শ্রেণির অধ্যায়ভিত্তিক সাজেশন ব্যাংক, এনসিটিবি কারিকুলাম, প্রশ্নপত্র তৈরি ও A4 / Half-A4 প্রিন্ট
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-bold text-rose-700">
                  <span>১২টি শ্রেণি • এনসিটিবি প্রশ্নপত্র • প্রিন্ট ও লেআউট</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Module 7: Examination Calendar and Leave Management */}
              <div
                onClick={() => setActiveTab('calendar_leave')}
                className="group p-4 rounded-xl border border-slate-200 hover:border-sky-500 hover:shadow-md transition-all cursor-pointer bg-slate-50/50 hover:bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="p-2.5 bg-sky-100 text-sky-800 rounded-xl group-hover:scale-105 transition-transform">
                      <Clock className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-sky-50 text-sky-700 px-2 py-0.5 rounded-full border border-sky-200">
                      মডিউল ০৭
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-sky-700 transition-colors">
                    ৭. পরীক্ষার ক্যালেন্ডার ও ছুটি (Calendar & Leave)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    টার্মিনাল পরীক্ষার সময়সূচি ক্যালেন্ডার ও বাংলাদেশ সরকার অনুমোদিত শিক্ষাপঞ্জি
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-bold text-sky-700">
                  <span>২০২৬ সরকারি শিক্ষাপঞ্জি ও ছুটি রেজিস্টার</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Module 8: Backup and Restore */}
              <div
                onClick={() => setActiveTab('backup_restore')}
                className="group p-4 rounded-xl border border-slate-200 hover:border-teal-500 hover:shadow-md transition-all cursor-pointer bg-slate-50/50 hover:bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="p-2.5 bg-teal-100 text-teal-800 rounded-xl group-hover:scale-105 transition-transform">
                      <Database className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-teal-50 text-teal-700 px-2 py-0.5 rounded-full border border-teal-200">
                      মডিউল ০৮
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-teal-700 transition-colors">
                    ৮. ব্যাকআপ ও রিস্টোর (Backup & Restore)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    হেডটিচার মাস্টার পাসওয়ার্ড সেশন, SHA-256 চেকার ও অটো প্রাক-রিস্টোর স্ন্যাপশট
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-bold text-teal-700">
                  <span>SHA-256 সুরক্ষিত ডেটা এক্সপোর্ট ও রিকভারি</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Module 9: Settings */}
              <div
                onClick={() => setActiveTab('settings')}
                className="group p-4 rounded-xl border border-slate-200 hover:border-slate-500 hover:shadow-md transition-all cursor-pointer bg-slate-50/50 hover:bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="p-2.5 bg-slate-100 text-slate-800 rounded-xl group-hover:scale-105 transition-transform">
                      <Settings className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full border border-slate-300">
                      মডিউল ০৯
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-slate-700 transition-colors">
                    ৯. সেটিংস ও শিক্ষাবর্ষ (School Settings)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    সেশন ও শিক্ষাবর্ষ নির্বাচন, শ্রেণিভিত্তিক বিষয় বরাদ্দ, স্কুল সময়সূচি ও ফি কাঠামো
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-bold text-slate-700">
                  <span>সেশন {schoolInfo.currentSession || '2026'} • ১২টি শ্রেণি কনফিগারেশন</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Module 10: Login, Logout and Account Management */}
              <div
                onClick={() => setActiveTab('account_management')}
                className="group p-4 rounded-xl border border-indigo-200 hover:border-indigo-600 hover:shadow-md transition-all cursor-pointer bg-indigo-50/30 hover:bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="p-2.5 bg-indigo-100 text-indigo-800 rounded-xl group-hover:scale-105 transition-transform">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full border border-indigo-200">
                      মডিউল ১০
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-indigo-700 transition-colors">
                    ১০. অ্যাকাউন্ট ও পারমিশন (Account Management)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    প্রধান শিক্ষক সিকিউরিটি ও রিকভারি, শিক্ষক/স্টাফ অ্যাকাউন্ট, পোর্টাল ও পারমিশন ম্যাট্রিক্স
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-indigo-200/60 flex items-center justify-between text-[11px] font-bold text-indigo-700">
                  <span>০১৩২৪-২২১৭৩৩ ও ০১৭৯২-৯৯৭৭২৬ রিকভারি</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Student / Guardian View */}
      {(currentRole === 'student' || currentRole === 'guardian') && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Student Profile & Digital Card */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm md:col-span-2 space-y-4">
            <div className="flex items-start justify-between border-b pb-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-full bg-emerald-100 border-2 border-emerald-600 flex items-center justify-center text-emerald-800 font-bold text-lg font-serif">
                  {activeStudent.nameBangla.charAt(0)}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{activeStudent.nameBangla}</h2>
                  <p className="text-xs text-slate-600">{activeStudent.nameEnglish}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded font-bold">
                      {activeStudent.classId.replace('class_', 'Class ')} (শাখা {activeStudent.section})
                    </span>
                    <span className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono font-bold">
                      রোল: {activeStudent.rollNo}
                    </span>
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono text-slate-400 font-bold">{activeStudent.admissionNo}</span>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                <div className="text-xs text-slate-600">হাজিরা উপস্থিতি</div>
                <div className="text-xl font-black text-emerald-800 font-mono mt-0.5">৯২%</div>
                <div className="text-[10px] text-emerald-700">নিয়মিত শিক্ষার্থী</div>
              </div>

              <div
                onClick={() => setActiveTab('examinations')}
                className="p-3 bg-blue-50 rounded-xl border border-blue-100 cursor-pointer hover:bg-blue-100/70"
              >
                <div className="text-xs text-slate-600">১ম সাময়িক জিপিএ</div>
                <div className="text-xl font-black text-blue-800 font-mono mt-0.5">
                  {activeStudentResult ? activeStudentResult.gpa.toFixed(2) : '5.00'}
                </div>
                <div className="text-[10px] text-blue-700">লেটার গ্রেড: A+</div>
              </div>

              <div
                onClick={() => setActiveTab('fees')}
                className="p-3 bg-amber-50 rounded-xl border border-amber-100 cursor-pointer hover:bg-amber-100/70"
              >
                <div className="text-xs text-slate-600">বকেয়া ফি</div>
                <div className="text-xl font-black text-slate-900 font-mono mt-0.5">৳০</div>
                <div className="text-[10px] text-emerald-700">পরিশোধিত</div>
              </div>
            </div>

            {/* Academic Marksheet Direct View */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800">সর্বশেষ ফলাফল ও প্রগ্রেস রিপোর্ট</span>
                <button
                  onClick={() => setActiveTab('examinations')}
                  className="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-1"
                >
                  সম্পূর্ণ মার্কশিট দেখুন <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-slate-600">
                প্রথম সাময়িক পরীক্ষা ২০২৬-এ মেধা তালিকায় ১ম স্থান অর্জন করেছে। মোট প্রাপ্ত নম্বর ৫৭৬।
              </p>
            </div>
          </div>

          {/* Notices & Contacts */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-700" />
              {t('recentNotices')}
            </h3>
            <div className="space-y-2 text-xs">
              {notices.map((n) => (
                <div key={n.id} className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                  <div className="font-bold text-slate-900">{language === 'bn' ? n.titleBangla : n.titleEnglish}</div>
                  <div className="text-[11px] text-slate-500 mt-1">{language === 'bn' ? n.contentBangla : n.contentEnglish}</div>
                  <span className="text-[10px] text-slate-400 block mt-1">{n.date}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Overview Table / Upcoming Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Academic Calendar / School Schedule Card */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-700" />
              {t('scheduleSettingsTitle')}
            </h2>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded font-mono">
              {schedule.timeZone || 'Asia/Dhaka'}
            </span>
          </div>
          <div className="space-y-2 text-xs text-slate-700">
            <div className="flex justify-between py-1 border-b">
              <span className="text-slate-500">বিদ্যালয় খোলার সময়:</span>
              <span className="font-bold text-slate-900 font-mono">{formatTime12Hour(schedule.openingTime)}</span>
            </div>
            <div className="flex justify-between py-1 border-b">
              <span className="text-slate-500">শিক্ষার্থী লেট কাট-অফ:</span>
              <span className="font-bold text-amber-700 font-mono">{formatTime12Hour(schedule.studentLateCutoff)}</span>
            </div>
            <div className="flex justify-between py-1 border-b">
              <span className="text-slate-500">শিক্ষার্থী হাজিরা ডেডলাইন:</span>
              <span className="font-bold text-blue-700 font-mono">{formatTime12Hour(schedule.studentAttendanceDeadline || '08:30')}</span>
            </div>
            <div className="flex justify-between py-1 border-b">
              <span className="text-slate-500">শিক্ষক লেট কাট-অফ:</span>
              <span className="font-bold text-amber-700 font-mono">{formatTime12Hour(schedule.teacherLateCutoff)}</span>
            </div>
            <div className="flex justify-between py-1 border-b">
              <span className="text-slate-500">বিদ্যালয় ছুটির সময়:</span>
              <span className="font-bold text-slate-900 font-mono">{formatTime12Hour(schedule.closingTime)}</span>
            </div>
            <div className="flex justify-between py-1 border-b">
              <span className="text-slate-500">সাপ্তাহিক ছুটি:</span>
              <span className="font-bold text-rose-600">
                {schedule.weeklyHolidays.includes('Friday') && schedule.weeklyHolidays.length === 1
                  ? 'শুক্রবার (Friday only)'
                  : schedule.weeklyHolidays.join(', ')}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">নিয়মিত পাঠদান:</span>
              <span className="font-bold text-emerald-800">
                শনিবার হতে বৃহস্পতিবার
              </span>
            </div>
          </div>
          {currentRole === 'headteacher' && (
            <button
              onClick={() => setActiveTab('schedule')}
              className="mt-3 w-full py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold rounded-lg text-xs border border-slate-200 text-center transition-colors"
            >
              সময়সূচি ও রুলস পরিবর্তন →
            </button>
          )}
        </div>

        {/* Examinations summary */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-700" />
              {t('upcomingExams')}
            </h2>
            <button
              onClick={() => setActiveTab('examinations')}
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              বিস্তারিত →
            </button>
          </div>
          <div className="space-y-2.5">
            {exams.map((ex) => (
              <div key={ex.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900">
                    {language === 'bn' ? ex.nameBangla : ex.nameEnglish}
                  </span>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded">
                    {ex.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  তারিখ: {ex.startDate} হতে {ex.endDate}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Android Flutter Code Base Card */}
        <div
          onClick={() => setActiveTab('flutter_source')}
          className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-5 rounded-xl shadow-sm cursor-pointer hover:border-amber-400 border border-slate-700 transition-all flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs bg-amber-400 text-slate-950 font-bold px-2 py-0.5 rounded">
                PROD FLUTTER CODE
              </span>
              <span className="text-[10px] text-slate-400 font-mono">Android App</span>
            </div>
            <h2 className="text-base font-bold tracking-tight">
              Android Studio ও ফ্লাটার কোড সেন্টার
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              সম্পূর্ণ Dart/Flutter সোর্স কোড, Firestore সিকিউরিটি রুলস, এবং Google Play Store রিলিজ গাইড দেখুন ও ডাউনলোড করুন।
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs font-bold text-amber-300">
            <span>সোর্স কোড দেখতে ক্লিক করুন</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>
      </div>
      <LogoUploadModal isOpen={showLogoModal} onClose={() => setShowLogoModal(false)} />
    </div>
  );
};
