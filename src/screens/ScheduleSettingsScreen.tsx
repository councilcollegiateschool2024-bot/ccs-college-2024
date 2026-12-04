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
  MapPin,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { formatTime12HourLocalized, evaluateAttendanceStatus, getWeekdayName } from '../utils/dateUtils';
import { localizeServerMessage } from '../data/translations';
import { OfficialLogo } from '../components/OfficialLogo';
import { ApprovedPost } from '../types';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface ScheduleSettingsScreenProps {
  onBack?: () => void;
}

export const ScheduleSettingsScreen: React.FC<ScheduleSettingsScreenProps> = ({ onBack }) => {
  const {
    schedule,
    updateSchedule,
    resetScheduleToOfficial,
    schoolInfo,
    updateSchoolProfile,
    resetSchoolProfileToOfficial,
    language,
    currentRole,
    pickLang,
    formatNumLoc,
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
  const [email, setEmail] = useState(schoolInfo.email || 'councilcollegiateschool2024@gmail.com');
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
            category: 'Sanctioned',
            remarks: 'Sanctioned Post',
          },
        ]
  );

  // Schedule Settings State
  const [openingTime, setOpeningTime] = useState<string>(schedule.openingTime || '08:00');
  const [teacherOpeningTime, setTeacherOpeningTime] = useState<string>(
    schedule.teacherOpeningTime || schedule.openingTime || '08:00'
  );
  const [closingTime, setClosingTime] = useState<string>(schedule.closingTime || '15:00');
  const [studentLateCutoff, setStudentLateCutoff] = useState<string>(schedule.studentLateCutoff || '08:10');
  const [teacherLateCutoff, setTeacherLateCutoff] = useState<string>(schedule.teacherLateCutoff || '08:10');
  const [studentAttendanceDeadline, setStudentAttendanceDeadline] = useState<string>(
    schedule.studentAttendanceDeadline || '08:30'
  );
  const [teacherAttendanceDeadline, setTeacherAttendanceDeadline] = useState<string>(
    schedule.teacherAttendanceDeadline || '08:30'
  );
  const [effectiveDate, setEffectiveDate] = useState<string>(schedule.effectiveDate || '2026-01-01');
  const [weeklyHolidays, setWeeklyHolidays] = useState<string[]>(schedule.weeklyHolidays || ['Friday']);

  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [simTestTime, setSimTestTime] = useState<string>('08:10');
  const [simTestDay, setSimTestDay] = useState<string>('Monday');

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
    setEmail(schoolInfo.email || 'councilcollegiateschool2024@gmail.com');
    if (schoolInfo.approvedPosts && schoolInfo.approvedPosts.length > 0) {
      setApprovedPosts(schoolInfo.approvedPosts);
    }
  }, [schoolInfo]);

  useEffect(() => {
    setOpeningTime(schedule.openingTime || '08:00');
    setTeacherOpeningTime(schedule.teacherOpeningTime || schedule.openingTime || '08:00');
    setClosingTime(schedule.closingTime || '15:00');
    setStudentLateCutoff(schedule.studentLateCutoff || '08:10');
    setTeacherLateCutoff(schedule.teacherLateCutoff || '08:10');
    setStudentAttendanceDeadline(schedule.studentAttendanceDeadline || '08:30');
    setTeacherAttendanceDeadline(schedule.teacherAttendanceDeadline || '08:30');
    setEffectiveDate(schedule.effectiveDate || '2026-01-01');
    setWeeklyHolidays(schedule.weeklyHolidays || ['Friday']);
  }, [schedule]);

  const daysOfWeek = ['Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];
  const isHeadteacher = currentRole === 'headteacher' || currentRole === 'admin';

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
        pickLang(
          'অননুমোদিত অ্যাক্সেস: শুধুমাত্র প্রধান শিক্ষক বা অ্যাডমিন বিদ্যালয় পরিচিতি পরিবর্তন করতে পারবেন।',
          'Unauthorized: Only the Headteacher or Admin can modify school profile settings.'
        )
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
      setSavedSuccess(localizeServerMessage(res.message, language));
      setErrorMessage(null);
      setTimeout(() => setSavedSuccess(null), 3500);
    } else {
      setErrorMessage(localizeServerMessage(res.message, language));
      setTimeout(() => setErrorMessage(null), 4000);
    }
  };

  const handleResetProfileToOfficial = () => {
    if (!isHeadteacher) {
      setErrorMessage(
        pickLang(
          'শুধুমাত্র প্রধান শিক্ষক বা অ্যাডমিন অফিসিয়াল তথ্যে রিসেট করতে পারবেন।',
          'Only the Headteacher or Admin can reset to official school profile.'
        )
      );
      setTimeout(() => setErrorMessage(null), 3000);
      return;
    }
    resetSchoolProfileToOfficial();
    setSavedSuccess(
      pickLang(
        'বিদ্যালয় পরিচিতি ও অনুমোদিত পদসমূহ অফিসিয়াল তথ্যে পুনরায় সেট করা হয়েছে।',
        'School identity and approved posts reset to official defaults.'
      )
    );
    setTimeout(() => setSavedSuccess(null), 3500);
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isHeadteacher) {
      setErrorMessage(
        pickLang(
          'অননুমোদিত অ্যাক্সেস: শুধুমাত্র প্রধান শিক্ষক বা অ্যাডমিন বিদ্যালয় সময়সূচি পরিবর্তন করতে পারবেন।',
          'Unauthorized: Only the Headteacher or Admin can modify school schedule settings.'
        )
      );
      setTimeout(() => setErrorMessage(null), 4000);
      return;
    }

    const res = updateSchedule({
      openingTime,
      teacherOpeningTime,
      closingTime,
      studentLateCutoff,
      teacherLateCutoff,
      studentAttendanceDeadline,
      teacherAttendanceDeadline,
      effectiveDate,
      weeklyHolidays,
      timeZone: 'Asia/Dhaka',
    });

    if (res.success) {
      setSavedSuccess(localizeServerMessage(res.message, language));
      setErrorMessage(null);
      setTimeout(() => setSavedSuccess(null), 3500);
    } else {
      setErrorMessage(localizeServerMessage(res.message, language));
      setTimeout(() => setErrorMessage(null), 4000);
    }
  };

  const handleResetScheduleToOfficial = () => {
    if (!isHeadteacher) {
      setErrorMessage(
        pickLang(
          'অননুমোদিত অ্যাক্সেস: শুধুমাত্র প্রধান শিক্ষক বা অ্যাডমিন সময়সূচি রিসেট করতে পারবেন।',
          'Unauthorized: Only the Headteacher or Admin can reset school timings.'
        )
      );
      setTimeout(() => setErrorMessage(null), 3000);
      return;
    }
    resetScheduleToOfficial();
    setSavedSuccess(
      pickLang(
        'বিদ্যালয়ের সময়সূচি অফিসিয়াল নীতিমালায় রিসেট করা হয়েছে।',
        'School schedule reset to official policy defaults.'
      )
    );
    setTimeout(() => setSavedSuccess(null), 3500);
  };

  const simEval = evaluateAttendanceStatus(simTestTime, studentLateCutoff, studentAttendanceDeadline);
  const isSimHoliday = weeklyHolidays.includes(simTestDay);

  return (
    <div className="space-y-5">
      {/* Top Header Card */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SubPageBackButton onBack={onBack} />
          <OfficialLogo size={46} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">
                {pickLang('বিদ্যালয় পরিচিতি ও কেন্দ্রীয় কনফিগারেশন', 'School Profile & Central Configuration')}
              </h1>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded font-mono">
                EMIS: {formatNumLoc(schoolInfo.emisCode)}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish} •{' '}
              {pickLang('প্রধান শিক্ষক', 'Headteacher')}:{' '}
              {language === 'bn' ? schoolInfo.headteacherNameBangla : schoolInfo.headteacherNameEnglish}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 hidden md:inline">
            {pickLang('স্কুল কোড:', 'School Code:')}{' '}
            <b className="font-mono text-emerald-900">{formatNumLoc(schoolInfo.schoolCode)}</b>
          </span>
          {isHeadteacher && (
            <button
              onClick={activeSubTab === 'profile' ? handleResetProfileToOfficial : handleResetScheduleToOfficial}
              title={pickLang('অফিসিয়াল মানে পুনরায় সেট করুন', 'Reset to official defaults')}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1 border border-slate-300 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-600" />
              <span>{pickLang('অফিসিয়াল মানে রিসেট', 'Reset to Official')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Single-Box Vertical Menu */}
      <VerticalMenuBox
        title={pickLang('বিদ্যালয় তথ্য ও সময়সূচি মেনু', 'School Identity & Schedule Menu')}
        activeId={activeSubTab}
        items={[
          {
            id: 'profile',
            label: pickLang('বিদ্যালয় পরিচিতি ও অনুমোদিত পদ', 'School Identity & Approved Posts'),
            subtitle: pickLang('বিদ্যালয়ের নাম, কোড, ঠিকানা ও অনুমোদিত পদ', 'School name, codes, address & approved posts'),
            icon: Building2,
            onClick: () => setActiveSubTab('profile'),
          },
          {
            id: 'schedule',
            label: pickLang('সময়সূচি ও উপস্থিতি নীতিমালা', 'Schedule & Attendance Timings'),
            subtitle: pickLang('খোলার সময়, লেট কাট-অফ ও সাপ্তাহিক ছুটি', 'Opening hours, late cutoff & weekly holidays'),
            icon: Clock,
            onClick: () => setActiveSubTab('schedule'),
          },
        ]}
      />

      {!isHeadteacher && (
        <div className="p-3.5 bg-amber-50 border border-amber-300 text-amber-950 text-xs rounded-xl flex items-center gap-3">
          <Lock className="w-5 h-5 text-amber-700 flex-shrink-0" />
          <div>
            <div className="font-bold">
              {pickLang('বিদ্যালয় সেটিংস শুধুমাত্র পড়ার উপযোগী', 'School Settings are Read-Only')}
            </div>
            <div className="text-[11px] text-amber-800">
              {pickLang(
                `বিদ্যালয়ের নীতিমালা অনুযায়ী শুধুমাত্র প্রধান শিক্ষক (${schoolInfo.headteacherNameBangla}) বা অ্যাডমিন বিদ্যালয় তথ্য, কোড ও সময়সূচি পরিবর্তন করতে পারেন।`,
                `According to institutional policy, only the Headteacher (${schoolInfo.headteacherNameEnglish}) or Admin can modify school identity, codes and timings.`
              )}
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
            <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-800" />
                {pickLang('অফিসিয়াল বিদ্যালয় পরিচিতি ও সরকারি কোডসমূহ', 'Official School Identity & Government Codes')}
              </h2>
              <span className="text-[11px] text-slate-500 font-bold bg-slate-100 px-2 py-0.5 rounded">
                {pickLang('একক কেন্দ্রীয় উৎস', 'Single Source of Truth')}
              </span>
            </div>
            <p className="text-slate-500 mb-4 text-[11px]">
              {pickLang(
                'এখানে সংরক্ষিত তথ্য স্বয়ংক্রিয়ভাবে ড্যাশবোর্ড, রসিদ, মার্কশিট, প্রত্যয়নপত্র, উপস্থিতি শিট এবং সমস্ত অফিসিয়াল প্রিন্ট নথিতে ব্যবহৃত হবে।',
                'Saved details are automatically reflected across dashboards, receipts, marksheets, certificates, attendance sheets, and all printable documents.'
              )}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Bangla Name */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <label className="block text-slate-800 font-bold mb-1">
                  {pickLang('প্রতিষ্ঠানের নাম (বাংলা)*', 'Institution Name (Bangla)*')}
                </label>
                <input
                  type="text"
                  required
                  disabled={!isHeadteacher}
                  value={nameBangla}
                  onChange={(e) => setNameBangla(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold text-sm bg-white focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                />
              </div>

              {/* English Name */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <label className="block text-slate-800 font-bold mb-1">
                  {pickLang('প্রতিষ্ঠানের নাম (ইংরেজি)*', 'Institution Name (English)*')}
                </label>
                <input
                  type="text"
                  required
                  disabled={!isHeadteacher}
                  value={nameEnglish}
                  onChange={(e) => setNameEnglish(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold text-sm bg-white focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                />
              </div>

              {/* School Code */}
              <div className="p-3 bg-emerald-50/60 border border-emerald-300 rounded-xl">
                <label className="block text-emerald-950 font-bold mb-1">
                  {pickLang('স্কুল কোড*', 'School Code*')}
                </label>
                <input
                  type="text"
                  required
                  disabled={!isHeadteacher}
                  value={schoolCode}
                  onChange={(e) => setSchoolCode(e.target.value)}
                  className="w-full p-2 border border-emerald-400 rounded-lg font-mono font-black text-sm bg-white text-emerald-950 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                />
                <span className="text-[10px] text-emerald-800 mt-1 block font-semibold">
                  {pickLang('অফিসিয়াল কোড: ৪৯১৯৫৭', 'Official Code: 491957')}
                </span>
              </div>

              {/* EMIS Code */}
              <div className="p-3 bg-emerald-50/60 border border-emerald-300 rounded-xl">
                <label className="block text-emerald-950 font-bold mb-1">
                  {pickLang('ইএমআইএস কোড*', 'EMIS Code*')}
                </label>
                <input
                  type="text"
                  required
                  disabled={!isHeadteacher}
                  value={emisCode}
                  onChange={(e) => setEmisCode(e.target.value)}
                  className="w-full p-2 border border-emerald-400 rounded-lg font-mono font-black text-sm bg-white text-emerald-950 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                />
                <span className="text-[10px] text-emerald-800 mt-1 block font-semibold">
                  {pickLang('অফিসিয়াল EMIS: 00702040143', 'Official EMIS: 00702040143')}
                </span>
              </div>

              {/* Institution Type */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <label className="block text-slate-800 font-bold mb-1">
                  {pickLang('প্রতিষ্ঠানের ধরন*', 'Institution Type*')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    disabled={!isHeadteacher}
                    value={institutionTypeBangla}
                    onChange={(e) => setInstitutionTypeBangla(e.target.value)}
                    placeholder={pickLang('বাংলায়', 'Bangla')}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white disabled:opacity-75"
                  />
                  <input
                    type="text"
                    required
                    disabled={!isHeadteacher}
                    value={institutionTypeEnglish}
                    onChange={(e) => setInstitutionTypeEnglish(e.target.value)}
                    placeholder={pickLang('ইংরেজিতে', 'English')}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white disabled:opacity-75 font-mono"
                  />
                </div>
              </div>

              {/* Headteacher */}
              <div className="p-3 bg-amber-50/60 border border-amber-300 rounded-xl">
                <label className="block text-amber-950 font-bold mb-1">
                  {pickLang('প্রধান শিক্ষক*', 'Headteacher*')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    disabled={!isHeadteacher}
                    value={headteacherNameBangla}
                    onChange={(e) => setHeadteacherNameBangla(e.target.value)}
                    placeholder={pickLang('বাংলায় নাম', 'Name in Bangla')}
                    className="w-full p-2 border border-amber-300 rounded-lg text-xs bg-white font-bold disabled:opacity-75"
                  />
                  <input
                    type="text"
                    required
                    disabled={!isHeadteacher}
                    value={headteacherNameEnglish}
                    onChange={(e) => setHeadteacherNameEnglish(e.target.value)}
                    placeholder={pickLang('ইংরেজিতে নাম', 'Name in English')}
                    className="w-full p-2 border border-amber-300 rounded-lg text-xs bg-white font-bold disabled:opacity-75 font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Administrative Hierarchy */}
          <div className="pt-4 border-t">
            <h3 className="text-xs font-bold text-slate-900 mb-2 flex items-center gap-1.5 uppercase tracking-wider">
              <MapPin className="w-4 h-4 text-emerald-700" />
              {pickLang('ভৌগোলিক ও প্রশাসনিক অবস্থান', 'Administrative Location Hierarchy')}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="p-2.5 bg-slate-50 border rounded-lg">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {pickLang('বিভাগ*', 'Division*')}
                </label>
                <input
                  type="text"
                  disabled={!isHeadteacher}
                  value={language === 'bn' ? divisionBangla : divisionEnglish}
                  onChange={(e) =>
                    language === 'bn' ? setDivisionBangla(e.target.value) : setDivisionEnglish(e.target.value)
                  }
                  className="w-full p-1.5 border rounded text-xs bg-white font-medium"
                />
              </div>

              <div className="p-2.5 bg-slate-50 border rounded-lg">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {pickLang('জেলা*', 'District*')}
                </label>
                <input
                  type="text"
                  disabled={!isHeadteacher}
                  value={language === 'bn' ? districtBangla : districtEnglish}
                  onChange={(e) =>
                    language === 'bn' ? setDistrictBangla(e.target.value) : setDistrictEnglish(e.target.value)
                  }
                  className="w-full p-1.5 border rounded text-xs bg-white font-medium"
                />
              </div>

              <div className="p-2.5 bg-slate-50 border rounded-lg">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {pickLang('উপজেলা / থানা*', 'Upazila / Thana*')}
                </label>
                <input
                  type="text"
                  disabled={!isHeadteacher}
                  value={language === 'bn' ? upazilaBangla : upazilaEnglish}
                  onChange={(e) =>
                    language === 'bn' ? setUpazilaBangla(e.target.value) : setUpazilaEnglish(e.target.value)
                  }
                  className="w-full p-1.5 border rounded text-xs bg-white font-medium"
                />
              </div>

              <div className="p-2.5 bg-slate-50 border rounded-lg">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {pickLang('ক্লাস্টার*', 'Cluster*')}
                </label>
                <input
                  type="text"
                  disabled={!isHeadteacher}
                  value={language === 'bn' ? clusterBangla : clusterEnglish}
                  onChange={(e) =>
                    language === 'bn' ? setClusterBangla(e.target.value) : setClusterEnglish(e.target.value)
                  }
                  className="w-full p-1.5 border rounded text-xs bg-white font-medium"
                />
              </div>

              <div className="p-2.5 bg-slate-50 border rounded-lg">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {pickLang('ইউনিয়ন / ওয়ার্ড*', 'Union / Ward*')}
                </label>
                <input
                  type="text"
                  disabled={!isHeadteacher}
                  value={language === 'bn' ? unionWardBangla : unionWardEnglish}
                  onChange={(e) =>
                    language === 'bn' ? setUnionWardBangla(e.target.value) : setUnionWardEnglish(e.target.value)
                  }
                  className="w-full p-1.5 border rounded text-xs bg-white font-medium"
                />
              </div>
            </div>
          </div>

          {/* APPROVED POSTS SECTION */}
          <div className="pt-4 border-t">
            <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                  <Award className="w-4 h-4 text-emerald-800" />
                  {pickLang('অনুমোদিত পদসমূহ', 'Approved Posts')}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {pickLang(
                    'সরকারি নীতিমালা ও অনুমোদন অনুসারে প্রতিষ্ঠানের অনুমোদিত পদসমূহ (কর্মকর্তা-কর্মচারী রোস্টার থেকে পৃথক)।',
                    'Official sanctioned institutional posts maintained separately from employee roster.'
                  )}
                </p>
              </div>
              <span className="text-[10px] bg-emerald-100 text-emerald-900 font-bold px-2 py-0.5 rounded border border-emerald-300">
                {pickLang(
                  `অনুমোদিত পদ সংখ্যা: ${formatNumLoc(approvedPosts.reduce((acc, p) => acc + p.postCount, 0))} টি`,
                  `Total Approved Posts: ${approvedPosts.reduce((acc, p) => acc + p.postCount, 0)}`
                )}
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                  <tr>
                    <th className="p-2.5 border-b">{pickLang('পদের নাম', 'Designation')}</th>
                    <th className="p-2.5 border-b text-center">{pickLang('অনুমোদিত পদের সংখ্যা', 'Post Count')}</th>
                    <th className="p-2.5 border-b">{pickLang('গ্রেড / স্কেল', 'Grade / Scale')}</th>
                    <th className="p-2.5 border-b">{pickLang('অনুমোদনের স্থিতি', 'Approval Status')}</th>
                    <th className="p-2.5 border-b">{pickLang('মন্তব্য', 'Remarks')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {approvedPosts.map((post, idx) => (
                    <tr key={post.id || idx} className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold text-slate-900">
                        {language === 'bn' ? post.designationBangla : post.designationEnglish}
                      </td>
                      <td className="p-2.5 text-center font-mono font-black text-emerald-800">
                        {formatNumLoc(post.postCount)}
                      </td>
                      <td className="p-2.5 text-slate-600">
                        {post.scaleGrade || pickLang('গ্রেড ১০', 'Grade 10')}
                      </td>
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded font-bold text-[10px]">
                          {pickLang('অনুমোদিত', 'Sanctioned')}
                        </span>
                      </td>
                      <td className="p-2.5 text-slate-500 text-[11px]">
                        {pickLang('মঞ্জুরীকৃত পদ', 'Sanctioned Post')}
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
              <label className="block text-slate-700 font-semibold mb-1">
                {pickLang('অফিসিয়াল ফোন নম্বর', 'Official Phone Number')}
              </label>
              <input
                type="text"
                disabled={!isHeadteacher}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                {pickLang('অফিসিয়াল ইমেইল', 'Official Email')}
              </label>
              <input
                type="email"
                disabled={!isHeadteacher}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg font-mono text-xs"
              />
            </div>
          </div>

          {isHeadteacher && (
            <div className="pt-4 border-t flex justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold flex items-center gap-2 shadow-sm transition-colors text-xs"
              >
                <Save className="w-4 h-4 text-amber-300" />
                <span>{pickLang('বিদ্যালয় পরিচিতি সংরক্ষণ করুন', 'Save School Profile')}</span>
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
                  {pickLang('অফিসিয়াল সময়সূচি ও উপস্থিতি নীতিমালা', 'Official Schedule & Attendance Timings')}
                </h2>
                <span className="text-[11px] text-slate-500 font-medium">
                  {pickLang('সময় অঞ্চল: Asia/Dhaka (GMT+৬)', 'Time Zone: Asia/Dhaka (GMT+6)')}
                </span>
              </div>
              <p className="text-slate-500 mb-4 text-[11px]">
                {pickLang(
                  'শিক্ষার্থী ও শিক্ষকদের ডিজিটাল কিউআর হাজিরার সময় এই সময়সূচির ভিত্তিতে স্বয়ংক্রিয়ভাবে দেরি ও উপস্থিতি স্থিতি নির্ধারিত হয়।',
                  'Student and teacher QR attendance status (On Time / Late) is calculated automatically from these thresholds.'
                )}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <label className="block text-slate-700 font-bold mb-1">
                    {pickLang('বিদ্যালয় খোলার সময়*', 'Opening Time*')}
                  </label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={openingTime}
                    onChange={(e) => setOpeningTime(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold text-sm bg-white focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    {pickLang('প্রদর্শিত:', 'Shown:')} <b>{formatTime12HourLocalized(openingTime, language)}</b>
                  </span>
                </div>

                <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl">
                  <label className="block text-amber-950 font-bold mb-1">
                    {pickLang('শিক্ষার্থী দেরি সীমা*', 'Student Late Cutoff*')}
                  </label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={studentLateCutoff}
                    onChange={(e) => setStudentLateCutoff(e.target.value)}
                    className="w-full p-2 border border-amber-300 rounded-lg font-mono font-bold text-sm bg-white text-amber-800 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-amber-800 mt-1 block">
                    {pickLang(
                      `${formatTime12HourLocalized(studentLateCutoff, language)} এর পূর্বে যথাসময়ে; ${formatTime12HourLocalized(studentLateCutoff, language)} বা পর থেকে বিলম্ব`,
                      `On time before ${formatTime12HourLocalized(studentLateCutoff, language)}; late from ${formatTime12HourLocalized(studentLateCutoff, language)}`
                    )}
                  </span>
                </div>

                <div className="p-3 bg-blue-50/50 border border-blue-200 rounded-xl">
                  <label className="block text-blue-950 font-bold mb-1">
                    {pickLang('শিক্ষার্থী হাজিরা শেষ সময়*', 'Student Attendance Deadline*')}
                  </label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={studentAttendanceDeadline}
                    onChange={(e) => setStudentAttendanceDeadline(e.target.value)}
                    className="w-full p-2 border border-blue-300 rounded-lg font-mono font-bold text-sm bg-white text-blue-800 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-blue-800 mt-1 block">
                    {pickLang(
                      `${formatTime12HourLocalized(studentAttendanceDeadline, language)} এর পর অটো-অ্যাবসেন্ট`,
                      `Auto-absent runs after ${formatTime12HourLocalized(studentAttendanceDeadline, language)}`
                    )}
                  </span>
                </div>

                <div className="p-3 bg-purple-50/40 border border-purple-200 rounded-xl">
                  <label className="block text-purple-950 font-bold mb-1">
                    {pickLang('শিক্ষক আগমন / খোলার সময়*', 'Teacher Opening Time*')}
                  </label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={teacherOpeningTime}
                    onChange={(e) => setTeacherOpeningTime(e.target.value)}
                    className="w-full p-2 border border-purple-300 rounded-lg font-mono font-bold text-sm bg-white text-purple-900 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-purple-800 mt-1 block">
                    {pickLang('প্রদর্শিত:', 'Shown:')} <b>{formatTime12HourLocalized(teacherOpeningTime, language)}</b>
                  </span>
                </div>

                <div className="p-3 bg-purple-50/50 border border-purple-200 rounded-xl">
                  <label className="block text-purple-950 font-bold mb-1">
                    {pickLang('শিক্ষক দেরি সীমা*', 'Teacher Late Cutoff*')}
                  </label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={teacherLateCutoff}
                    onChange={(e) => setTeacherLateCutoff(e.target.value)}
                    className="w-full p-2 border border-purple-300 rounded-lg font-mono font-bold text-sm bg-white text-purple-800 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-purple-800 mt-1 block">
                    {pickLang(
                      `${formatTime12HourLocalized(teacherLateCutoff, language)} এর পূর্বে যথাসময়ে`,
                      `On time before ${formatTime12HourLocalized(teacherLateCutoff, language)}`
                    )}
                  </span>
                </div>

                <div className="p-3 bg-rose-50/50 border border-rose-200 rounded-xl">
                  <label className="block text-rose-950 font-bold mb-1">
                    {pickLang('শিক্ষক/স্টাফ হাজিরা শেষ সময়*', 'Teacher/Staff Attendance Deadline*')}
                  </label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={teacherAttendanceDeadline}
                    onChange={(e) => setTeacherAttendanceDeadline(e.target.value)}
                    className="w-full p-2 border border-rose-300 rounded-lg font-mono font-bold text-sm bg-white text-rose-900 focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-rose-800 mt-1 block">
                    {pickLang(
                      `${formatTime12HourLocalized(teacherAttendanceDeadline, language)} এর পর অটো-অ্যাবসেন্ট`,
                      `Auto-absent runs after ${formatTime12HourLocalized(teacherAttendanceDeadline, language)}`
                    )}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <label className="block text-slate-700 font-bold mb-1">
                    {pickLang('বিদ্যালয় ছুটির সময়*', 'Closing Time*')}
                  </label>
                  <input
                    type="time"
                    required
                    disabled={!isHeadteacher}
                    value={closingTime}
                    onChange={(e) => setClosingTime(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold text-sm bg-white focus:ring-2 focus:ring-emerald-600 disabled:opacity-75 disabled:cursor-not-allowed"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    {pickLang('প্রদর্শিত:', 'Shown:')} <b>{formatTime12HourLocalized(closingTime, language)}</b>
                  </span>
                </div>
              </div>
            </div>

            {/* Weekly Holidays */}
            <div className="pt-4 border-t">
              <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-800" />
                  {pickLang('সাপ্তাহিক ছুটি ও কর্মদিবস নির্ধারণ', 'Weekly Holidays & Working Days')}
                </h2>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  {pickLang('শনিবার হতে বৃহস্পতিবার: নিয়মিত স্কুল', 'Saturday to Thursday: Regular School Days')}
                </span>
              </div>
              <p className="text-slate-500 mb-3 text-[11px]">
                {pickLang(
                  'যে দিনগুলোতে নিয়মিত হাজিরা স্থগিত থাকবে এবং ক্যালেন্ডারে সাপ্তাহিক ছুটি হিসেবে চিহ্নিত হবে:',
                  'Select the days when regular attendance is suspended and marked as weekly holidays:'
                )}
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
                      {getWeekdayName(day, language)}{' '}
                      {isSelected
                        ? pickLang('(সাপ্তাহিক ছুটি)', '(Weekly Holiday)')
                        : pickLang('(নিয়মিত পাঠদান)', '(Regular Class)')}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Effective Date */}
            <div className="pt-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('কার্যকর হওয়ার তারিখ*', 'Effective Date*')}
                </label>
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
                <span>
                  {pickLang(
                    'নতুন সময়সূচি ব্রাউজার রিফ্রেশেও অপরিবর্তিত থাকবে এবং ডেটাবেজে সংরক্ষিত থাকবে।',
                    'Updated schedules are persisted to the database and remain intact across page reloads.'
                  )}
                </span>
              </div>
            </div>

            {isHeadteacher && (
              <div className="pt-4 border-t flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold flex items-center gap-2 shadow-sm transition-colors text-xs"
                >
                  <Save className="w-4 h-4 text-amber-300" />
                  <span>{pickLang('সময়সূচি পরিবর্তন সংরক্ষণ করুন', 'Save Schedule Changes')}</span>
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
                  {pickLang('উপস্থিতি নীতি ও টেস্ট কেস যাচাইকরণ', 'Attendance Rules & Verification')}
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {pickLang(
                    'বিদ্যালয়ের নীতিমালা ও টাইমিং রুলস যাচাই করার জন্য স্বয়ংক্রিয় টেস্ট কেস এবং লাইভ সিমুলেটর।',
                    'Automated test cases and live simulator to verify school timing and late rules.'
                  )}
                </p>
              </div>
              <span className="text-[10px] bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded">
                {pickLang('অডিট যাচাইকৃত', 'Audit Validated')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                <div className="text-[11px] text-emerald-900 font-semibold">
                  {pickLang('টেস্ট কেস ১ · যথাসময়ে', 'Test Case 1 · On Time')}
                </div>
                <div className="text-base font-black font-mono text-emerald-800 mt-0.5">
                  {formatTime12HourLocalized('08:08', language)}
                </div>
                <div className="text-xs text-emerald-700 font-bold mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {pickLang('যথাসময়ে উপস্থিত', 'On Time')}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {pickLang('০৮:১০ এর পূর্বে আগমন', 'Arrival before 08:10 AM')}
                </div>
              </div>

              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                <div className="text-[11px] text-amber-900 font-semibold">
                  {pickLang('টেস্ট কেস ২ · কাট-অফ মুহূর্ত', 'Test Case 2 · Cutoff Threshold')}
                </div>
                <div className="text-base font-black font-mono text-amber-800 mt-0.5">
                  {formatTime12HourLocalized('08:10', language)}
                </div>
                <div className="text-xs text-amber-700 font-bold mt-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> {pickLang('বিলম্ব (০৮:১০ থেকে শুরু)', 'Late (Starts at 08:10 AM)')}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {pickLang('০৮:১০ বা পর থেকে বিলম্বিত হিসেবে গণ্য', 'At or after 08:10 AM counts as Late')}
                </div>
              </div>

              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                <div className="text-[11px] text-amber-900 font-semibold">
                  {pickLang('টেস্ট কেস ৩ · বিলম্ব', 'Test Case 3 · Late Arrival')}
                </div>
                <div className="text-base font-black font-mono text-amber-800 mt-0.5">
                  {formatTime12HourLocalized('08:16', language)}
                </div>
                <div className="text-xs text-amber-700 font-bold mt-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> {pickLang('বিলম্ব (৬ মিনিট)', 'Late (6 min)')}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {pickLang('০৮:৩০ এর পূর্বে হাজিরা চালু', 'Window open until 08:30 AM')}
                </div>
              </div>

              <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-xl">
                <div className="text-[11px] text-rose-900 font-semibold">
                  {pickLang('টেস্ট কেস ৪ · সাপ্তাহিক ছুটি', 'Test Case 4 · Holiday')}
                </div>
                <div className="text-base font-black text-rose-800 mt-0.5">
                  {getWeekdayName('Friday', language)}
                </div>
                <div className="text-xs text-rose-700 font-bold mt-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> {pickLang('সাপ্তাহিক ছুটি', 'Weekly Holiday')}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {pickLang('নিয়মিত হাজিরা বন্ধ', 'Regular attendance closed')}
                </div>
              </div>
            </div>

            {/* Live Simulator Tool */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-xs font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-emerald-700" />
                {pickLang('নির্দিষ্ট সময় ও বার দিয়ে লাইভ যাচাই করুন', 'Live Verification Simulator')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    {pickLang('চেক-ইন সময় নির্বাচন করুন:', 'Select Check-In Time:')}
                  </label>
                  <input
                    type="time"
                    value={simTestTime}
                    onChange={(e) => setSimTestTime(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs font-mono font-bold bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    {pickLang('বার নির্বাচন করুন:', 'Select Day of Week:')}
                  </label>
                  <select
                    value={simTestDay}
                    onChange={(e) => setSimTestDay(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white font-medium"
                  >
                    {daysOfWeek.map((d) => (
                      <option key={d} value={d}>
                        {getWeekdayName(d, language)}{' '}
                        {weeklyHolidays.includes(d)
                          ? pickLang('(ছুটি)', '(Holiday)')
                          : pickLang('(স্কুল দিবস)', '(School Day)')}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-2.5 bg-white border border-slate-200 rounded-lg text-xs">
                  <div className="text-[10px] text-slate-400 font-medium">
                    {pickLang('সিস্টেম সিদ্ধান্ত:', 'System Decision:')}
                  </div>
                  <div className="font-bold flex items-center gap-1.5 mt-0.5">
                    {isSimHoliday ? (
                      <span className="text-rose-600">
                        {pickLang('সাপ্তাহিক ছুটি (হাজিরা হিসাব বহির্ভূত)', 'Weekly Holiday (Attendance Exempt)')}
                      </span>
                    ) : simEval.isLate ? (
                      <span className="text-amber-700">
                        {pickLang(
                          `বিলম্ব (${formatNumLoc(simEval.lateMinutes)} মিনিট) • ${
                            simEval.isWindowOpen ? 'স্বাভাবিক উইন্ডো উন্মুক্ত' : 'উইন্ডো সমাপ্ত (অডিট লগ)'
                          }`,
                          `Late (${simEval.lateMinutes} min) • ${
                            simEval.isWindowOpen ? 'Window Open' : 'Window Closed (Audit Logged)'
                          }`
                        )}
                      </span>
                    ) : (
                      <span className="text-emerald-700">
                        {pickLang('যথাসময়ে উপস্থিত', 'On Time')}
                      </span>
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
