import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { UserRole } from '../types';
import { AccountSecurityScreen } from './AccountSecurityScreen';
import {
  ShieldCheck,
  Users,
  KeyRound,
  Lock,
  LogOut,
  UserCog,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  GraduationCap,
  Briefcase,
  Smartphone,
  Eye,
  Shield,
  Layers,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

interface AccountManagementScreenProps {
  onBackToDashboard?: () => void;
}

export const AccountManagementScreen: React.FC<AccountManagementScreenProps> = ({
  onBackToDashboard,
}) => {
  const {
    currentRole,
    setCurrentRole,
    teachers,
    toggleTeacherStatus,
    students,
    schoolInfo,
    language,
    t,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<
    'security' | 'teacher_staff' | 'student_guardian' | 'permissions' | 'switch_role'
  >('security');

  const [selectedStaffRoleFilter, setSelectedStaffRoleFilter] = useState<'all' | 'teacher' | 'staff'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // 10 Modules Permission Matrix Definition
  const MODULES_MATRIX = [
    {
      id: '1',
      nameBn: '১. প্রোফাইল ব্যবস্থাপনা (Profile Management)',
      headteacher: true,
      assistant_headteacher: true,
      teacher: true,
      staff: true,
      student: true,
      guardian: true,
      notes: 'শিক্ষক/স্টাফ ও শিক্ষার্থী প্রোফাইল, সার্টিফিকেট ও নথিপত্র ভিউ',
    },
    {
      id: '2',
      nameBn: '২. হাজিরা ব্যবস্থাপনা (Attendance Management)',
      headteacher: true,
      assistant_headteacher: true,
      teacher: true,
      staff: true,
      student: true,
      guardian: true,
      notes: 'দৈনিক ও মাসিক হাজিরা, দেরি ও অনুপস্থিতি রিপোর্ট, ছুটি আবেদন',
    },
    {
      id: '3',
      nameBn: '৩. ফি আদায় ও বেতন ব্যবস্থাপনা (Fee & Salary)',
      headteacher: true,
      assistant_headteacher: false,
      teacher: false,
      staff: true,
      student: false,
      guardian: true,
      notes: 'ফি আদায় রসিদ, বকেয়া তালিকা, শিক্ষক বেতন ও অগ্রিম',
    },
    {
      id: '4',
      nameBn: '৪. পরীক্ষা ও ফলাফল (Examination & Results)',
      headteacher: true,
      assistant_headteacher: true,
      teacher: true,
      staff: false,
      student: true,
      guardian: true,
      notes: 'পরীক্ষার নম্বর এন্ট্রি, মার্কশিট, ট্যাবুলেশন শিট ও প্রত্যয়ন',
    },
    {
      id: '5',
      nameBn: '৫. ভর্তি ও ক্লাস রুটিন (Admission & Routine)',
      headteacher: true,
      assistant_headteacher: true,
      teacher: true,
      staff: true,
      student: true,
      guardian: true,
      notes: 'ভর্তি আবেদন, নথি যাচাই, ক্লাস ও পরীক্ষার রুটিন শিডিউলার',
    },
    {
      id: '6',
      nameBn: '৬. সাজেশন ও প্রশ্নপত্র (Suggestions & Question Paper)',
      headteacher: true,
      assistant_headteacher: true,
      teacher: true,
      staff: false,
      student: true,
      guardian: false,
      notes: 'NCTB অধ্যায়ভিত্তিক সাজেশন, প্রশ্নপত্র জেনারেটর ও ভার্ব রূপান্তর',
    },
    {
      id: '7',
      nameBn: '৭. পরীক্ষার ক্যালেন্ডার ও ছুটি (Calendar & Leave)',
      headteacher: true,
      assistant_headteacher: true,
      teacher: true,
      staff: true,
      student: true,
      guardian: true,
      notes: 'পরীক্ষার সময়সূচি ক্যালেন্ডার, সরকারি ছুটি ও ছুটির আবেদন অনুমোদন',
    },
    {
      id: '8',
      nameBn: '৮. ব্যাকআপ ও রিস্টোর (Backup & Restore)',
      headteacher: true,
      assistant_headteacher: false,
      teacher: false,
      staff: false,
      student: false,
      guardian: false,
      notes: 'মাস্টার পাসওয়ার্ড সুরক্ষিত দৈনিক/সাপ্তাহিক ব্যাকআপ ও রিস্টোর',
    },
    {
      id: '9',
      nameBn: '৯. সেটিংস ও শিক্ষাবর্ষ (School Settings)',
      headteacher: true,
      assistant_headteacher: true,
      teacher: false,
      staff: false,
      student: false,
      guardian: false,
      notes: 'সেশন শিক্ষাবর্ষ, বিষয় বরাদ্দ, স্কুল সময় ও ফি কাঠামো পলিসি',
    },
    {
      id: '10',
      nameBn: '১০. লগইন ও অ্যাকাউন্ট ব্যবস্থাপনা (Accounts & Security)',
      headteacher: true,
      assistant_headteacher: false,
      teacher: false,
      staff: false,
      student: false,
      guardian: false,
      notes: 'প্রধান শিক্ষক মোবাইল/পাসওয়ার্ড রিকভারি ও শিক্ষক অ্যাকাউন্ট কন্ট্রোল',
    },
  ];

  const filteredTeachers = teachers.filter((t) => {
    const matchesSearch =
      t.nameBangla.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.nameEnglish.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.mobile.includes(searchTerm) ||
      t.employeeId.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-indigo-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-indigo-600/30 border border-indigo-500/40 rounded-xl text-indigo-300">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                মডিউল ১০
              </span>
              <span className="text-xs text-indigo-200 font-mono font-bold">
                Account & Access Management
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              লগইন, লগআউট ও অ্যাকাউন্ট ব্যবস্থাপনা
            </h1>
            <p className="text-xs text-indigo-200 mt-0.5">
              প্রধান শিক্ষক নিরাপত্তা, শিক্ষক ও স্টাফ অ্যাকাউন্ট, শিক্ষার্থী-অভিভাবক পোর্টাল এবং অনুমতি ম্যাট্রিক্স
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onBackToDashboard && (
            <button
              onClick={onBackToDashboard}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition border border-slate-700 flex items-center gap-1.5"
            >
              ড্যাশবোর্ডে ফিরুন
            </button>
          )}
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('security')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'security'
              ? 'bg-indigo-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Lock className="w-4 h-4" />
          <span>প্রধান শিক্ষক নিরাপত্তা ও রিকভারি</span>
        </button>

        <button
          onClick={() => setActiveTab('teacher_staff')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'teacher_staff'
              ? 'bg-indigo-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>শিক্ষক ও কর্মকর্তা অ্যাকাউন্ট ({teachers.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('student_guardian')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'student_guardian'
              ? 'bg-indigo-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>শিক্ষার্থী ও অভিভাবক অ্যাক্সেস</span>
        </button>

        <button
          onClick={() => setActiveTab('permissions')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'permissions'
              ? 'bg-indigo-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>অনুমতি ম্যাট্রিক্স (Role Permissions)</span>
        </button>

        <button
          onClick={() => setActiveTab('switch_role')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'switch_role'
              ? 'bg-indigo-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <UserCog className="w-4 h-4" />
          <span>সক্রিয় রোল ও সুইচ একাউন্ট</span>
        </button>
      </div>

      {/* TAB 1: Headteacher Account Security & Recovery */}
      {activeTab === 'security' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <AccountSecurityScreen />
        </div>
      )}

      {/* TAB 2: Teacher & Staff Accounts */}
      {activeTab === 'teacher_staff' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-indigo-700" />
                শিক্ষক ও কর্মচারীদের অ্যাকাউন্ট তালিকা ও লগইন পারমিশন
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                প্রতিটি শিক্ষকের সাব-অ্যাকাউন্ট স্ট্যাটাস, মোবাইল নম্বর এবং পারমিশন সক্রিয়/নিষ্ক্রিয় করুন
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                placeholder="নাম, মোবাইল বা আইডি খুঁজুন..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">কর্মচারী আইডি</th>
                  <th className="px-4 py-3">শিক্ষক / কর্মকর্তার নাম</th>
                  <th className="px-4 py-3">পদবি ও রোল</th>
                  <th className="px-4 py-3">রেজিস্টার্ড মোবাইল</th>
                  <th className="px-4 py-3">পারমিশন বিবরণ</th>
                  <th className="px-4 py-3 text-center">অ্যাকাউন্ট স্ট্যাটাস</th>
                  <th className="px-4 py-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTeachers.map((teacher) => {
                  const isHead = teacher.role === 'headteacher';
                  const isDisabled = teacher.isSubAccountDisabled;

                  return (
                    <tr key={teacher.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-slate-800">
                        {teacher.employeeId}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{teacher.nameBangla}</div>
                        <div className="text-[11px] text-slate-500">{teacher.nameEnglish}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-700">{teacher.designation}</div>
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700">
                          {teacher.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-800">
                        {teacher.mobile}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {teacher.permissions?.canMarkAttendance && (
                            <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 rounded text-[10px] font-medium">
                              হাজিরা
                            </span>
                          )}
                          {teacher.permissions?.canInputMarks && (
                            <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-medium">
                              নম্বর এন্ট্রি
                            </span>
                          )}
                          {teacher.permissions?.canCollectFees && (
                            <span className="px-1.5 py-0.5 bg-amber-50 text-amber-700 rounded text-[10px] font-medium">
                              ফি কালেকশন
                            </span>
                          )}
                          {teacher.permissions?.canManageSchedule && (
                            <span className="px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded text-[10px] font-medium">
                              রুটিন ম্যানেজ
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isHead ? (
                          <span className="px-2 py-1 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> প্রধান শিক্ষক
                          </span>
                        ) : isDisabled ? (
                          <span className="px-2 py-1 bg-rose-100 text-rose-800 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                            <XCircle className="w-3 h-3" /> নিষ্ক্রিয়
                          </span>
                        ) : (
                          <span className="px-2 py-1 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> সক্রিয়
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isHead && (
                          <button
                            onClick={() => {
                              const res = toggleTeacherStatus(teacher.id, !isDisabled);
                              alert(res.message);
                            }}
                            className={`px-2.5 py-1 rounded text-[11px] font-bold transition ${
                              isDisabled
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {isDisabled ? 'সক্রিয় করুন' : 'নিষ্ক্রিয় করুন'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Student & Guardian Portals */}
      {activeTab === 'student_guardian' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Student Access Info */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-100 text-blue-800 rounded-xl">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  শিক্ষার্থী সেলফ-সার্ভিস লগইন পোর্টাল
                </h3>
                <p className="text-xs text-slate-500">
                  মোট {students.length} জন সক্রিয় শিক্ষার্থীর নিজস্ব ড্যাশবোর্ড অ্যাক্সেস
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
              <div className="font-bold text-slate-800">লগইন পদ্ধতি:</div>
              <ul className="list-disc list-inside space-y-1 text-slate-600">
                <li>ভর্তি রোল নম্বর এবং শ্রেণি নির্বাচন করে সরাসরি লগইন</li>
                <li>অথবা শিক্ষার্থী ইউজার আইডি (যেমন: CCS-STD-001)</li>
                <li>নিজস্ব দৈনিক ও মাসিক উপস্থিতি শতাংশ যাচাই</li>
                <li>পরীক্ষার প্রবেশপত্র (Admit Card) ও ফলাফল ডাউনলোড</li>
                <li>অধ্যায়ভিত্তিক সাজেশন ও প্রশ্নপত্র অনুশীলন</li>
              </ul>
            </div>

            <button
              onClick={() => setCurrentRole('student')}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2"
            >
              <GraduationCap className="w-4 h-4" />
              শিক্ষার্থী ভিউতে স্যুইচ করুন
            </button>
          </div>

          {/* Guardian Access Info */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-violet-100 text-violet-800 rounded-xl">
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  নিবন্ধিত অভিভাবক লগইন পোর্টাল (OTP)
                </h3>
                <p className="text-xs text-slate-500">
                  সন্তানের ভর্তি ফরমে প্রদত্ত মোবাইল নম্বরে নিরাপদ লগইন
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
              <div className="font-bold text-slate-800">লগইন পদ্ধতি:</div>
              <ul className="list-disc list-inside space-y-1 text-slate-600">
                <li>ভর্তির সময় নিবন্ধিত অভিভাবক মোবাইল নম্বর প্রদান</li>
                <li>সার্ভার জেনারেটেড ওটিপি (OTP) দ্বারা মালিকানা যাচাই</li>
                <li>সন্তানের মাসিক বকেয়া ফি ও অনলাইন বিকাশ পেমেন্ট</li>
                <li>দৈনিক দেরিতে আসা বা অনুপস্থিতির তাৎক্ষণিক নোটিফিকেশন</li>
                <li>শ্রেণি শিক্ষক ও প্রধান শিক্ষকের সাথে যোগাযোগের সুযোগ</li>
              </ul>
            </div>

            <button
              onClick={() => setCurrentRole('guardian')}
              className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2"
            >
              <Smartphone className="w-4 h-4" />
              অভিভাবক ভিউতে স্যুইচ করুন
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: Role Permissions Matrix */}
      {activeTab === 'permissions' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-700" />
                ১০টি মডিউলের ভূমিকা ও পারমিশন ম্যাট্রিক্স (Role-Based Permissions Matrix)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                প্রধান শিক্ষক, সহকারী প্রধান শিক্ষক, শিক্ষক, কর্মচারী, শিক্ষার্থী ও অভিভাবকদের স্বত্বাধিকার বিবরণ
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">মডিউল নাম</th>
                  <th className="px-3 py-3 text-center">প্রধান শিক্ষক</th>
                  <th className="px-3 py-3 text-center">সহকারী প্র: শিক্ষক</th>
                  <th className="px-3 py-3 text-center">শ্রেণি শিক্ষক</th>
                  <th className="px-3 py-3 text-center">অফিস স্টাফ</th>
                  <th className="px-3 py-3 text-center">শিক্ষার্থী</th>
                  <th className="px-3 py-3 text-center">অভিভাবক</th>
                  <th className="px-4 py-3">কার্যসীমা ও বিবরণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {MODULES_MATRIX.map((mod) => (
                  <tr key={mod.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">{mod.nameBn}</td>
                    <td className="px-3 py-3 text-center">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        ✓
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center">
                      {mod.assistant_headteacher ? (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                          ✓
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-400">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {mod.teacher ? (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                          ✓
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-400">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {mod.staff ? (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                          ✓
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-400">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {mod.student ? (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 text-blue-800 font-bold">
                          ✓
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-400">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {mod.guardian ? (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-violet-100 text-violet-800 font-bold">
                          ✓
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-400">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-[11px]">{mod.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: Active Role & Switch User */}
      {activeTab === 'switch_role' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserCog className="w-5 h-5 text-indigo-700" />
                বর্তমান সক্রিয় রোল ও দ্রুত স্যুইচিং প্যানেল
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                সিস্টেম পরীক্ষার জন্য যে কোনো রোলে তাৎক্ষণিক স্যুইচ করুন বা লগআউট করুন
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">বর্তমান ভূমিকা:</span>
              <span className="px-3 py-1 bg-indigo-100 text-indigo-900 rounded-full font-bold text-xs">
                {currentRole.toUpperCase()}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <button
              onClick={() => setCurrentRole('headteacher')}
              className={`p-4 rounded-xl border text-left transition-all ${
                currentRole === 'headteacher'
                  ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-slate-900">প্রধান শিক্ষক (Headteacher)</div>
                {currentRole === 'headteacher' && <CheckCircle2 className="w-4 h-4 text-indigo-700" />}
              </div>
              <p className="text-xs text-slate-500 mt-1">পূর্ণ প্রশাসনিক, আর্থিক ও সিকিউরিটি নিয়ন্ত্রণ</p>
            </button>

            <button
              onClick={() => setCurrentRole('assistant_headteacher')}
              className={`p-4 rounded-xl border text-left transition-all ${
                currentRole === 'assistant_headteacher'
                  ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-slate-900">সহকারী প্রধান শিক্ষক</div>
                {currentRole === 'assistant_headteacher' && <CheckCircle2 className="w-4 h-4 text-indigo-700" />}
              </div>
              <p className="text-xs text-slate-500 mt-1">অ্যাকাডেমিক রুটিন ও পরীক্ষার তদারকি</p>
            </button>

            <button
              onClick={() => setCurrentRole('teacher')}
              className={`p-4 rounded-xl border text-left transition-all ${
                currentRole === 'teacher'
                  ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-slate-900">শ্রেণি শিক্ষক (Teacher)</div>
                {currentRole === 'teacher' && <CheckCircle2 className="w-4 h-4 text-indigo-700" />}
              </div>
              <p className="text-xs text-slate-500 mt-1">হাজিরা, নম্বর এন্ট্রি, সাজেশন ও প্রশ্নপত্র</p>
            </button>

            <button
              onClick={() => setCurrentRole('staff')}
              className={`p-4 rounded-xl border text-left transition-all ${
                currentRole === 'staff'
                  ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-slate-900">অফিস স্টাফ (Staff)</div>
                {currentRole === 'staff' && <CheckCircle2 className="w-4 h-4 text-indigo-700" />}
              </div>
              <p className="text-xs text-slate-500 mt-1">ফি রসিদ প্রিন্ট, ভর্তি ডাটা ও নোটিশ পরিচালনা</p>
            </button>

            <button
              onClick={() => setCurrentRole('student')}
              className={`p-4 rounded-xl border text-left transition-all ${
                currentRole === 'student'
                  ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-slate-900">শিক্ষার্থী (Student)</div>
                {currentRole === 'student' && <CheckCircle2 className="w-4 h-4 text-indigo-700" />}
              </div>
              <p className="text-xs text-slate-500 mt-1">নিজস্ব হাজিরা, রেজাল্ট, প্রবেশপত্র ও সাজেশন</p>
            </button>

            <button
              onClick={() => setCurrentRole('guardian')}
              className={`p-4 rounded-xl border text-left transition-all ${
                currentRole === 'guardian'
                  ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-slate-900">অভিভাবক (Guardian)</div>
                {currentRole === 'guardian' && <CheckCircle2 className="w-4 h-4 text-indigo-700" />}
              </div>
              <p className="text-xs text-slate-500 mt-1">সন্তানের উপস্থিতি, বকেয়া ফি ও মার্কশিট</p>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
