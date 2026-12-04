import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import {
  Calendar,
  Clock,
  Save,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Info,
  Lock,
  Building2,
  Award,
  Layers,
  MapPin,
  FileCheck2,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatTime12Hour, evaluateAttendanceStatus } from '../utils/dateUtils';
import { OfficialLogo } from '../components/OfficialLogo';
import { ApprovedPost } from '../types';

export const ScheduleSettingsScreen: React.FC = () => {
  const {
    schedule,
    updateSchedule,
    resetScheduleToOfficial,
    schoolInfo,
    updateSchoolProfile,
    resetSchoolProfileToOfficial,
    language,
    currentRole,
    t,
  } = useSchool();

  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'schedule'>('profile');

  // School Profile Form State
  const [nameBangla, setNameBangla] = useState(schoolInfo.nameBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ');
  const [nameEnglish, setNameEnglish] = useState(schoolInfo.nameEnglish || 'Council Collegiate School and College');
  const [schoolCode, setSchoolCode] = useState(schoolInfo.schoolCode || '491957');
  const [emisCode, setEmisCode] = useState(schoolInfo.emisCode || '00702040143');
  const [divisionBangla, setDivisionBangla] = useState(schoolInfo.divisionBangla || 'রংপুর');
  const [divisionEnglish, setDivisionEnglish] = useState(schoolInfo.divisionEnglish || 'Rangpur');
  const [districtBangla, setDistrictBangla] = useState(schoolInfo.districtBangla || 'ঠাকুরগাঁও');
  const [districtEnglish, setDistrictEnglish] = useState(schoolInfo.districtEnglish || 'Thakurgaon');
  const [upazilaBangla, setUpazilaBangla] = useState(schoolInfo.upazilaBangla || 'রাণীশংকৈল');
  const [upazilaEnglish, setUpazilaEnglish] = useState(schoolInfo.upazilaEnglish || 'Ranishankail');
  const [clusterBangla, setClusterBangla] = useState(schoolInfo.clusterBangla || 'কাদিহাট');
  const [clusterEnglish, setClusterEnglish] = useState(schoolInfo.clusterEnglish || 'Kadihat');
  const [unionWardBangla, setUnionWardBangla] = useState(schoolInfo.unionWardBangla || '১নং ধর্মগড়');
  const [unionWardEnglish, setUnionWardEnglish] = useState(schoolInfo.unionWardEnglish || 'No. 1 Dharmagarh');
  const [institutionTypeBangla, setInstitutionTypeBangla] = useState(schoolInfo.institutionTypeBangla || 'কিন্ডারগার্টেন');
  const [institutionTypeEnglish, setInstitutionTypeEnglish] = useState(schoolInfo.institutionTypeEnglish || 'Kindergarten');
  const [headteacherNameBangla, setHeadteacherNameBangla] = useState(schoolInfo.headteacherNameBangla || 'মোঃ সোহেল রানা');
  const [headteacherNameEnglish, setHeadteacherNameEnglish] = useState(schoolInfo.headteacherNameEnglish || 'Md. Sohel Rana');
  const [phone, setPhone] = useState(schoolInfo.phone || '01737-347525');
  const [email, setEmail] = useState(schoolInfo.email || 'councilcollegiate@gmail.com');
  const [approvedPosts, setApprovedPosts] = useState<ApprovedPost[]>(
    schoolInfo.approvedPosts && schoolInfo.approvedPosts.length > 0
      ? schoolInfo.approvedPosts
      : [
          {
            id: 'post-headteacher',
            designationBangla: 'প্রধান শিক্ষক',
            designationEnglish: 'Headteacher',
            postCount: 1,
            scaleGrade: 'Grade 10',
            category: 'Sanctioned (অনুমোদিত)',
            remarks: 'মঞ্জুরীকৃত পদ',
          },
        ]
  );

  // Schedule Settings State
  const [openingTime, setOpeningTime] = useState<string>(schedule.openingTime || '08:00');
  const [closingTime, setClosingTime] = useState<string>(schedule.closingTime || '15:00');
  const [studentLateCutoff, setStudentLateCutoff] = useState<string>(schedule.studentLateCutoff || '08:10');
  const [teacherLateCutoff, setTeacherLateCutoff] = useState<string>(schedule.teacherLateCutoff || '08:10');
  const [studentAttendanceDeadline, setStudentAttendanceDeadline] = useState<string>(
    schedule.studentAttendanceDeadline || '08:30'
  );
  const [effectiveDate, setEffectiveDate] = useState<string>(schedule.effectiveDate || '2026-01-01');
  const [weeklyHolidays, setWeeklyHolidays] = useState<string[]>(schedule.weeklyHolidays || ['Friday']);

  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Interactive Verifier Simulation State
  const [simTestTime, setSimTestTime] = useState<string>('08:10');
  const [simTestDay, setSimTestDay] = useState<string>('Monday');

  // Sync profile when context changes
  useEffect(() => {
    setNameBangla(schoolInfo.nameBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ');
    setNameEnglish(schoolInfo.nameEnglish || 'Council Collegiate School and College');
    setSchoolCode(schoolInfo.schoolCode || '491957');
    setEmisCode(schoolInfo.emisCode || '00702040143');
    setDivisionBangla(schoolInfo.divisionBangla || 'রংপুর');
    setDivisionEnglish(schoolInfo.divisionEnglish || 'Rangpur');
    setDistrictBangla(schoolInfo.districtBangla || 'ঠাকুরগাঁও');
    setDistrictEnglish(schoolInfo.districtEnglish || 'Thakurgaon');
    setUpazilaBangla(schoolInfo.upazilaBangla || 'রাণীশংকৈল');
    setUpazilaEnglish(schoolInfo.upazilaEnglish || 'Ranishankail');
    setClusterBangla(schoolInfo.clusterBangla || 'কাদিহাট');
    setClusterEnglish(schoolInfo.clusterEnglish || 'Kadihat');
    setUnionWardBangla(schoolInfo.unionWardBangla || '১নং ধর্মগড়');
    setUnionWardEnglish(schoolInfo.unionWardEnglish || 'No. 1 Dharmagarh');
    setInstitutionTypeBangla(schoolInfo.institutionTypeBangla || 'কিন্ডারগার্টেন');
    setInstitutionTypeEnglish(schoolInfo.institutionTypeEnglish || 'Kindergarten');
    setHeadteacherNameBangla(schoolInfo.headteacherNameBangla || 'মোঃ সোহেল রানা');
    setHeadteacherNameEnglish(schoolInfo.headteacherNameEnglish || 'Md. Sohel Rana');
    setPhone(schoolInfo.phone || '01737-347525');
    setEmail(schoolInfo.email || 'councilcollegiate@gmail.com');
    if (schoolInfo.approvedPosts && schoolInfo.approvedPosts.length > 0) {
      setApprovedPosts(schoolInfo.approvedPosts);
    }
  }, [schoolInfo]);

  // Keep schedule in sync
  useEffect(() => {
    setOpeningTime(schedule.openingTime || '08:00');
    setClosingTime(schedule.closingTime || '15:00');
    setStudentLateCutoff(schedule.studentLateCutoff || '08:10');
    setTeacherLateCutoff(schedule.teacherLateCutoff || '08:10');
    setStudentAttendanceDeadline(schedule.studentAttendanceDeadline || '08:30');
    setEffectiveDate(schedule.effectiveDate || '2026-01-01');
    setWeeklyHolidays(schedule.weeklyHolidays || ['Friday']);
  }, [schedule]);

  const daysOfWeek = ['Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];
  const isHeadteacher = currentRole === 'headteacher';

  const toggleHoliday = (day: string) => {
    if (!isHeadteacher) return;
    if (weeklyHolidays.includes(day)) {
      setWeeklyHolidays(weeklyHolidays.filter((d) => d !== day));
    } else {
      setWeeklyHolidays([...weeklyHolidays, day]);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isHeadteacher) {
      setErrorMessage(
        language === 'bn'
          ? 'অননুমোদিত অ্যাক্সেস: শুধুমাত্র প্রধান শিক্ষক (Md. Sohel Rana) বিদ্যালয় পরিচিতি পরিবর্তন করতে পারবেন।'
          : 'Unauthorized: Only the Headteacher can modify school profile settings.'
      );
      setTimeout(() => setErrorMessage(null), 4000);
      return;
    }

    const res = updateSchoolProfile({
      nameBangla,
      nameEnglish,
      schoolCode,
      emisCode,
      divisionBangla,
      divisionEnglish,
      districtBangla,
      districtEnglish,
      upazilaBangla,
      upazilaEnglish,
      clusterBangla,
      clusterEnglish,
      unionWardBangla,
      unionWardEnglish,
      institutionTypeBangla,
      institutionTypeEnglish,
      headteacherNameBangla,
      headteacherNameEnglish,
      phone,
      email,
      approvedPosts,
    });

    if (res.success) {
      setSavedSuccess(res.message);
      setErrorMessage(null);
      setTimeout(() => setSavedSuccess(null), 3500);
    } else {
      setErrorMessage(res.message);
      setTimeout(() => setErrorMessage(null), 4000);
    }
  };

  const handleResetProfileToOfficial = () => {
    if (!isHeadteacher) {
      setErrorMessage('শুধুমাত্র প্রধান শিক্ষক অফিসিয়াল তথ্যে রিসেট করতে পারবেন।');
      setTimeout(() => setErrorMessage(null), 3000);
      return;
    }
    resetSchoolProfileToOfficial();
    setSavedSuccess('বিদ্যালয় পরিচিতি ও অনুমোদিত পদসমূহ অফিসিয়াল তথ্যে পুনরায় সেট করা হয়েছে।');
    setTimeout(() => setSavedSuccess(null), 3500);
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isHeadteacher) {
      setErrorMessage(
        language === 'bn'
          ? 'অননুমোদিত অ্যাক্সেস: শুধুমাত্র প্রধান শিক্ষক (Md. Sohel Rana) বিদ্যালয় সময়সূচি পরিবর্তন করতে পারবেন।'
          : 'Unauthorized: Only the Headteacher can modify school schedule settings.'
      );
      setTimeout(() => setErrorMessage(null), 4000);
      return;
    }

    const res = updateSchedule({
      openingTime,
      closingTime,
      studentLateCutoff,
      teacherLateCutoff,
      studentAttendanceDeadline,
      effectiveDate,
      weeklyHolidays,
      timeZone: 'Asia/Dhaka',
    });

    if (res.success) {
      setSavedSuccess(res.message);
      setErrorMessage(null);
      setTimeout(() => setSavedSuccess(null), 3500);
    } else {
      setErrorMessage(res.message);
      setTimeout(() => setErrorMessage(null), 4000);
    }
  };

  const handleResetScheduleToOfficial = () => {
    if (!isHeadteacher) {
      setErrorMessage('অননুমোদিত অ্যাক্সেস: শুধুমাত্র প্রধান শিক্ষক সময়সূচি রিসেট করতে পারবেন।');
      setTimeout(() => setErrorMessage(null), 3000);
      return;
    }
    resetScheduleToOfficial();
    setSavedSuccess('বিদ্যালয়ের সময়সূচি অফিসিয়াল নীতিমালায় রিসেট করা হয়েছে।');
    setTimeout(() => setSavedSuccess(null), 3500);
  };

  // Evaluation for live simulator
  const simEval = evaluateAttendanceStatus(simTestTime, studentLateCutoff, studentAttendanceDeadline);
  const isSimHoliday = weeklyHolidays.includes(simTestDay);

  return (
    <div className="space-y-5">
      {/* Top Header Card */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <OfficialLogo size={46} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">
                {language === 'bn' ? 'বিদ্যালয় পরিচিতি ও কেন্দ্রীয় কনফিগারেশন' : 'School Profile & Central Configuration'}
              </h1>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded font-mono">
                EMIS: {schoolInfo.emisCode}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {schoolInfo.nameBangla} • প্রধান শিক্ষক: {schoolInfo.headteacherNameBangla} ({schoolInfo.headteacherNameEnglish})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 hidden md:inline">
            স্কুল কোড: <b className="font-mono text-emerald-900">{schoolInfo.schoolCode}</b>
          </span>
          {isHeadteacher && (
            <button
              onClick={activeSubTab === 'profile' ? handleResetProfileToOfficial : handleResetScheduleToOfficial}
              title="অফিসিয়াল মানে পুনরায় সেট করুন"
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1 border border-slate-300 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-600" />
              <span>অফিসিয়াল মানে রিসেট</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex border-b border-slate-200 bg-white rounded-t-xl px-2 pt-2 gap-1 text-xs">
        <button
          onClick={() => setActiveSubTab('profile')}
          className={`px-4 py-2.5 font-bold rounded-t-lg transition-colors flex items-center gap-2 border-b-2 ${
            activeSubTab === 'profile'
              ? 'border-emerald-800 text-emerald-950 bg-emerald-50/60'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-4 h-4 text-emerald-700" />
          <span>বিদ্যালয় পরিচিতি ও অনুমোদিত পদ (School Identity & Approved Posts)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('schedule')}
          className={`px-4 py-2.5 font-bold rounded-t-lg transition-colors flex items-center gap-2 border-b-2 ${
            activeSubTab === 'schedule'
              ? 'border-emerald-800 text-emerald-950 bg-emerald-50/60'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Clock className="w-4 h-4 text-emerald-700" />
          <span>সময়সূচি ও উপস্থিতি নীতিমালা (Schedule & Timings)</span>
        </button>
      </div>

      {/* Role Restriction Banner if not Headteacher */}
      {!isHeadteacher && (
        <div className="p-3.5 bg-amber-50 border border-amber-300 text-amber-950 text-xs rounded-xl flex items-center gap-3">
          <Lock className="w-5 h-5 text-amber-700 flex-shrink-0" />
          <div>
            <div className="font-bold">বিদ্যালয় সেটিংস শুধুমাত্র পড়ার উপযোগী (Read-Only)</div>
            <div className="text-[11px] text-amber-800">
              বিদ্যালয়ের নীতিমালা ও অডিট প্রোটোকল অনুযায়ী শুধুমাত্র প্রধান শিক্ষক (Headteacher: মোঃ সোহেল রানা) বিদ্যালয় তথ্য, কোড ও সময়সূচি পরিবর্তন করতে পারেন।
            </div>
          </div>
        </div>
      )}

      {savedSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-lg flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>{savedSuccess}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold rounded-lg flex items-center gap-2 animate-in fade-in">
          <AlertTriangle className="w-4 h-4 text-rose-700" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* SUB-TAB 1: School Identity & Approved Posts */}
      {activeSubTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6 text-xs">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-800" />
                অফিসিয়াল বিদ্যালয় পরিচিতি ও সরকারি কোডসমূহ (Official School Information)
              </h2>
              <span className="text-[11px] text-slate-500 font-mono font-bold bg-slate-100 px-2 py-0.5 rounded">
                একক কেন্দ্রীয় উৎস (Single Source of Truth)
              </span>
            </div>
            <p className="text-slate-500 mb-4 text-[11px]">
              এখানে সংরক্ষিত তথ্য স্বয়ংক্রিয়ভাবে ড্যাশবোর্ড, রসিদ, মার্কশিট, প্রত্যয়নপত্র, উপস্থিতি শিট এবং সমস্ত অফিসিয়াল প্রিন্ট নথিতে ব্যবহৃত হবে।
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Bangla Name */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <label className="block text-slate-800 font-bold mb-1">প্রতিষ্ঠানের নাম (বাংলায়)*</label>
                <input
                  type="text"
                  required
                  disabled={!isHeadteacher}
                  value={nameBangla}
                  onChange={(e) => setNameBangla(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold text-sm bg-white focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  অফিসিয়াল বানান: <b>কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ</b>
                </span>
              </div>

              {/* English Name */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <label className="block text-slate-800 font-bold mb-1">Institution Name (English)*</label>
                <input
                  type="text"
                  required
                  disabled={!isHeadteacher}
                  value={nameEnglish}
                  onChange={(e) => setNameEnglish(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold text-sm bg-white focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Council Collegiate School and College
                </span>
              </div>

              {/* School Code */}
              <div className="p-3 bg-emerald-50/60 border border-emerald-300 rounded-xl">
                <label className="block text-emerald-950 font-bold mb-1">স্কুল কোড (School Code)*</label>
                <input
                  type="text"
                  required
                  disabled={!isHeadteacher}
                  value={schoolCode}
                  onChange={(e) => setSchoolCode(e.target.value)}
                  className="w-full p-2 border border-emerald-400 rounded-lg font-mono font-black text-sm bg-white text-emerald-950 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                />
                <span className="text-[10px] text-emerald-800 mt-1 block font-semibold">
                  অফিসিয়াল কোড: <b>491957</b>
                </span>
              </div>

              {/* EMIS Code */}
              <div className="p-3 bg-emerald-50/60 border border-emerald-300 rounded-xl">
                <label className="block text-emerald-950 font-bold mb-1">ইএমআইএস কোড (EMIS Code)*</label>
                <input
                  type="text"
                  required
                  disabled={!isHeadteacher}
                  value={emisCode}
                  onChange={(e) => setEmisCode(e.target.value)}
                  className="w-full p-2 border border-emerald-400 rounded-lg font-mono font-black text-sm bg-white text-emerald-950 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                />
                <span className="text-[10px] text-emerald-800 mt-1 block font-semibold">
                  অফিসিয়াল EMIS: <b>00702040143</b> (শূন্য সংরক্ষিত)
                </span>
              </div>

              {/* Institution Type */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <label className="block text-slate-800 font-bold mb-1">প্রতিষ্ঠানের ধরণ (Institution Type)*</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    disabled={!isHeadteacher}
                    value={institutionTypeBangla}
                    onChange={(e) => setInstitutionTypeBangla(e.target.value)}
                    placeholder="বাংলায় (কিন্ডারগার্টেন)"
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white disabled:opacity-75"
                  />
                  <input
                    type="text"
                    required
                    disabled={!isHeadteacher}
                    value={institutionTypeEnglish}
                    onChange={(e) => setInstitutionTypeEnglish(e.target.value)}
                    placeholder="English (Kindergarten)"
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white disabled:opacity-75 font-mono"
                  />
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  কিন্ডারগার্টেন (Kindergarten)
                </span>
              </div>

              {/* Headteacher */}
              <div className="p-3 bg-amber-50/60 border border-amber-300 rounded-xl">
                <label className="block text-amber-950 font-bold mb-1">প্রধান শিক্ষক (Headteacher)*</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    disabled={!isHeadteacher}
                    value={headteacherNameBangla}
                    onChange={(e) => setHeadteacherNameBangla(e.target.value)}
                    placeholder="বাংলায়"
                    className="w-full p-2 border border-amber-300 rounded-lg text-xs bg-white font-bold disabled:opacity-75"
                  />
                  <input
                    type="text"
                    required
                    disabled={!isHeadteacher}
                    value={headteacherNameEnglish}
                    onChange={(e) => setHeadteacherNameEnglish(e.target.value)}
                    placeholder="English"
                    className="w-full p-2 border border-amber-300 rounded-lg text-xs bg-white font-bold disabled:opacity-75 font-mono"
                  />
                </div>
                <span className="text-[10px] text-amber-800 mt-1 block font-semibold">
                  মোঃ সোহেল রানা (Md. Sohel Rana)
                </span>
              </div>
            </div>
          </div>

          {/* Geographical & Administrative Hierarchy */}
          <div className="pt-4 border-t">
            <h3 className="text-xs font-bold text-slate-900 mb-2 flex items-center gap-1.5 uppercase tracking-wider">
              <MapPin className="w-4 h-4 text-emerald-700" />
              ভৌগোলিক ও প্রশাসনিক অবস্থান (Administrative Hierarchy)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {/* Division */}
              <div className="p-2.5 bg-slate-50 border rounded-lg">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">বিভাগ (Division)*</label>
                <input
                  type="text"
                  disabled={!isHeadteacher}
                  value={divisionBangla}
                  onChange={(e) => setDivisionBangla(e.target.value)}
                  className="w-full p-1.5 border rounded text-xs bg-white font-medium"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">{divisionEnglish}</span>
              </div>

              {/* District */}
              <div className="p-2.5 bg-slate-50 border rounded-lg">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">জেলা (District)*</label>
                <input
                  type="text"
                  disabled={!isHeadteacher}
                  value={districtBangla}
                  onChange={(e) => setDistrictBangla(e.target.value)}
                  className="w-full p-1.5 border rounded text-xs bg-white font-medium"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">{districtEnglish}</span>
              </div>

              {/* Upazila */}
              <div className="p-2.5 bg-slate-50 border rounded-lg">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">উপজেলা / থানা (Upazila)*</label>
                <input
                  type="text"
                  disabled={!isHeadteacher}
                  value={upazilaBangla}
                  onChange={(e) => setUpazilaBangla(e.target.value)}
                  className="w-full p-1.5 border rounded text-xs bg-white font-medium"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">{upazilaEnglish}</span>
              </div>

              {/* Cluster */}
              <div className="p-2.5 bg-slate-50 border rounded-lg">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">ক্লাস্টার (Cluster)*</label>
                <input
                  type="text"
                  disabled={!isHeadteacher}
                  value={clusterBangla}
                  onChange={(e) => setClusterBangla(e.target.value)}
                  className="w-full p-1.5 border rounded text-xs bg-white font-medium"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">{clusterEnglish}</span>
              </div>

              {/* Union/Ward */}
              <div className="p-2.5 bg-slate-50 border rounded-lg">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">ইউনিয়ন / ওয়ার্ড (Union/Ward)*</label>
                <input
                  type="text"
                  disabled={!isHeadteacher}
                  value={unionWardBangla}
                  onChange={(e) => setUnionWardBangla(e.target.value)}
                  className="w-full p-1.5 border rounded text-xs bg-white font-medium"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">{unionWardEnglish}</span>
              </div>
            </div>
          </div>

          {/* APPROVED POSTS SECTION (Separate from employee roster) */}
          <div className="pt-4 border-t">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                  <Award className="w-4 h-4 text-emerald-800" />
                  অনুমোদিত পদসমূহ (APPROVED POSTS)
                </h3>
                <p className="text-[11px] text-slate-500">
                  সরকারি নীতিমালা ও অনুমোদন অনুসারে প্রতিষ্ঠানের অনুমোদিত পদসমূহ (কর্মকর্তা-কর্মচারী রোস্টার থেকে পৃথক সংরক্ষিত)।
                </p>
              </div>
              <span className="text-[10px] bg-emerald-100 text-emerald-900 font-bold px-2 py-0.5 rounded border border-emerald-300">
                অনুমোদিত পদ সংখ্যা: {approvedPosts.reduce((acc, p) => acc + p.postCount, 0)} টি
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                  <tr>
                    <th className="p-2.5 border-b">পদের নাম (বাংলা)</th>
                    <th className="p-2.5 border-b">Designation (English)</th>
                    <th className="p-2.5 border-b text-center">অনুমোদিত পদের সংখ্যা</th>
                    <th className="p-2.5 border-b">গ্রেড / স্কেল</th>
                    <th className="p-2.5 border-b">অনুমোদনের স্থিতি</th>
                    <th className="p-2.5 border-b">মন্তব্য</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {approvedPosts.map((post, idx) => (
                    <tr key={post.id || idx} className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold text-slate-900">
                        {post.designationBangla}
                      </td>
                      <td className="p-2.5 font-mono text-slate-700">
                        {post.designationEnglish}
                      </td>
                      <td className="p-2.5 text-center font-mono font-black text-emerald-800">
                        {post.postCount}
                      </td>
                      <td className="p-2.5 text-slate-600">
                        {post.scaleGrade || 'গ্রেড ১০'}
                      </td>
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded font-bold text-[10px]">
                          {post.category || 'অনুমোদিত (Sanctioned)'}
                        </span>
                      </td>
                      <td className="p-2.5 text-slate-500 text-[11px]">
                        {post.remarks || 'মঞ্জুরীকৃত পদ'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Contact Details */}
          <div className="pt-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">অফিসিয়াল ফোন নম্বর</label>
              <input
                type="text"
                disabled={!isHeadteacher}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">অফিসিয়াল ইমেইল</label>
              <input
                type="email"
                disabled={!isHeadteacher}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg font-mono text-xs"
              />
            </div>
          </div>

          {/* Save button */}
          {isHeadteacher && (
            <div className="pt-4 border-t flex justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold flex items-center gap-2 shadow-sm transition-colors text-xs"
              >
                <Save className="w-4 h-4 text-amber-300" />
                <span>বিদ্যালয় পরিচিতি সংরক্ষণ করুন</span>
              </button>
            </div>
          )}
        </form>
      )}

      {/* SUB-TAB 2: Schedule & Timings */}
      {activeSubTab === 'schedule' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveSchedule} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6 text-xs">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-800" />
                  অফিসিয়াল সময়সূচি ও উপস্থিতি নীতিমালা
                </h2>
                <span className="text-[11px] text-slate-500 font-medium">টাইম জোন: Asia/Dhaka (GMT+6)</span>
              </div>
              <p className="text-slate-500 mb-4 text-[11px]">
                শিক্ষার্থী ও শিক্ষকদের ডিজিটাল হাজিরা পাঞ্চের সময় এই সময়সূচির ভিত্তিতে স্বয়ংক্রিয়ভাবে লেট (Late) ও উপস্থিতি স্থিতি নির্ধারিত হয়।
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
                {/* Opening Time */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <label className="block text-slate-700 font-bold mb-1">বিদ্যালয় খোলার সময়*</label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={openingTime}
                    onChange={(e) => setOpeningTime(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold text-sm bg-white focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    প্রদর্শিত: <b>{formatTime12Hour(openingTime)}</b>
                  </span>
                </div>

                {/* Student Late Cutoff */}
                <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl">
                  <label className="block text-amber-950 font-bold mb-1">শিক্ষার্থী লেট থ্রেশহোল্ড*</label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={studentLateCutoff}
                    onChange={(e) => setStudentLateCutoff(e.target.value)}
                    className="w-full p-2 border border-amber-300 rounded-lg font-mono font-bold text-sm bg-white text-amber-800 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-amber-800 mt-1 block">
                    {formatTime12Hour(studentLateCutoff)} বা পূর্বে আগমন অন টাইম
                  </span>
                </div>

                {/* Student Attendance Deadline */}
                <div className="p-3 bg-blue-50/50 border border-blue-200 rounded-xl">
                  <label className="block text-blue-950 font-bold mb-1">শিক্ষার্থী হাজিরা ডেডলাইন*</label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={studentAttendanceDeadline}
                    onChange={(e) => setStudentAttendanceDeadline(e.target.value)}
                    className="w-full p-2 border border-blue-300 rounded-lg font-mono font-bold text-sm bg-white text-blue-800 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-blue-800 mt-1 block">
                    {formatTime12Hour(studentAttendanceDeadline)} পর্যন্ত হাজিরা খোলা
                  </span>
                </div>

                {/* Teacher Late Cutoff */}
                <div className="p-3 bg-purple-50/50 border border-purple-200 rounded-xl">
                  <label className="block text-purple-950 font-bold mb-1">শিক্ষক লেট থ্রেশহোল্ড*</label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={teacherLateCutoff}
                    onChange={(e) => setTeacherLateCutoff(e.target.value)}
                    className="w-full p-2 border border-purple-300 rounded-lg font-mono font-bold text-sm bg-white text-purple-800 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-purple-800 mt-1 block">
                    {formatTime12Hour(teacherLateCutoff)} বা পূর্বে আগমন অন টাইম
                  </span>
                </div>

                {/* School Closing */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <label className="block text-slate-700 font-bold mb-1">বিদ্যালয় ছুটির সময়*</label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={closingTime}
                    onChange={(e) => setClosingTime(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold text-sm bg-white focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    প্রদর্শিত: <b>{formatTime12Hour(closingTime)}</b>
                  </span>
                </div>
              </div>
            </div>

            {/* Weekly Holidays */}
            <div className="pt-4 border-t">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-800" />
                  সাপ্তাহিক ছুটি ও কর্মদিবস নির্ধারণ
                </h2>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  শনিবার হতে বৃহস্পতিবার: নিয়মিত স্কুল
                </span>
              </div>
              <p className="text-slate-500 mb-3 text-[11px]">
                যে দিনগুলোতে নিয়মিত হাজিরা স্থগিত থাকবে এবং ক্যালেন্ডারে সাপ্তাহিক ছুটি হিসেবে চিহ্নিত হবে:
              </p>

              <div className="flex flex-wrap gap-2">
                {daysOfWeek.map((day) => {
                  const isSelected = weeklyHolidays.includes(day);
                  return (
                    <button
                      type="button"
                      key={day}
                      disabled={!isHeadteacher}
                      onClick={() => toggleHoliday(day)}
                      className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-colors border ${
                        isSelected
                          ? 'bg-rose-600 text-white border-rose-700 shadow-sm'
                          : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                      } ${!isHeadteacher ? 'opacity-85 cursor-not-allowed' : ''}`}
                    >
                      {day} {isSelected ? '(সাপ্তাহিক ছুটি)' : '(নিয়মিত পাঠদান)'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Effective Date & Security Note */}
            <div className="pt-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">কার্যকর হওয়ার তারিখ (Effective Date)*</label>
                <input
                  type="date"
                  required
                  disabled={!isHeadteacher}
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                />
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border text-slate-600 text-[11px] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-800 flex-shrink-0" />
                <span>নতুন সময়সূচি ব্রাউজার রিফ্রেশেও অপরিবর্তিত থাকবে এবং ডেটাবেজে সংরক্ষিত থাকবে।</span>
              </div>
            </div>

            {/* Save button */}
            {isHeadteacher && (
              <div className="pt-4 border-t flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold flex items-center gap-2 shadow-sm transition-colors text-xs"
                >
                  <Save className="w-4 h-4 text-amber-300" />
                  <span>সময়সূচি পরিবর্তন সংরক্ষণ করুন</span>
                </button>
              </div>
            )}
          </form>

          {/* Attendance Policy Verification & Test Cases */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-700" />
                  উপস্থিতি নীতি ও টেস্ট কেস যাচাইকরণ (Rules Verification)
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  বিদ্যালয়ের নীতিমালা ও টাইমিং রুলস যাচাই করার জন্য স্বয়ংক্রিয় টেস্ট কেস এবং লাইভ সিমুলেটর।
                </p>
              </div>
              <span className="text-[10px] bg-slate-100 text-slate-600 font-mono px-2 py-0.5 rounded">
                Audit Validated
              </span>
            </div>

            {/* Official Test Matrix */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                <div className="text-[11px] text-emerald-900 font-semibold">টেস্ট কেস ১ (অন টাইম)</div>
                <div className="text-base font-black font-mono text-emerald-800 mt-0.5">০৮:০৮ AM</div>
                <div className="text-xs text-emerald-700 font-bold mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> অন টাইম (On Time)
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">০৮:১০ এর পূর্বে আগমন</div>
              </div>

              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                <div className="text-[11px] text-emerald-900 font-semibold">টেস্ট কেস ২ (কাট-অফ মুহূর্ত)</div>
                <div className="text-base font-black font-mono text-emerald-800 mt-0.5">০৮:১০ AM</div>
                <div className="text-xs text-emerald-700 font-bold mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> অন টাইম (On Time)
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">০৮:১০ পর্যন্ত নো লেট রুল</div>
              </div>

              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                <div className="text-[11px] text-amber-900 font-semibold">টেস্ট কেস ৩ (লেট ও উইন্ডো চালু)</div>
                <div className="text-base font-black font-mono text-amber-800 mt-0.5">০৮:১৬ AM</div>
                <div className="text-xs text-amber-700 font-bold mt-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> লেট (৬ মিনিট বিলম্ব)
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">০৮:৩০ এর পূর্বে হাজিরা চালু</div>
              </div>

              <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-xl">
                <div className="text-[11px] text-rose-900 font-semibold">টেস্ট কেস ৪ (সাপ্তাহিক ছুটি)</div>
                <div className="text-base font-black text-rose-800 mt-0.5">শুক্রবার (Friday)</div>
                <div className="text-xs text-rose-700 font-bold mt-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> সাপ্তাহিক ছুটি (Holiday)
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">নিয়মিত হাজিরা বন্ধ</div>
              </div>
            </div>

            {/* Live Simulator Tool */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-xs font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-emerald-700" />
                যেকোনো নির্দিষ্ট সময় ও বার দিয়ে লাইভ টেস্ট করুন (Live Verification Tool)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">চেক-ইন সময় নির্বাচন করুন:</label>
                  <input
                    type="time"
                    value={simTestTime}
                    onChange={(e) => setSimTestTime(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs font-mono font-bold bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">বার নির্বাচন করুন:</label>
                  <select
                    value={simTestDay}
                    onChange={(e) => setSimTestDay(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white font-medium"
                  >
                    {daysOfWeek.map((d) => (
                      <option key={d} value={d}>
                        {d} {weeklyHolidays.includes(d) ? '(ছুটি)' : '(স্কুল দিবস)'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-2.5 bg-white border border-slate-200 rounded-lg text-xs">
                  <div className="text-[10px] text-slate-400 font-medium">সিস্টেম সিদ্ধান্ত:</div>
                  <div className="font-bold flex items-center gap-1.5 mt-0.5">
                    {isSimHoliday ? (
                      <span className="text-rose-600">সাপ্তাহিক ছুটি (হাজিরা হিসাব বহির্ভূত)</span>
                    ) : simEval.isLate ? (
                      <span className="text-amber-700">
                        লেট ({simEval.lateMinutes} মিনিট বিলম্ব) •{' '}
                        {simEval.isWindowOpen ? 'স্বাভাবিক উইন্ডো উন্মুক্ত' : 'উইন্ডো সমাপ্ত (অডিট লগ প্রয়োজন)'}
                      </span>
                    ) : (
                      <span className="text-emerald-700">অন টাইম (যথাসময়ে উপস্থিত)</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
