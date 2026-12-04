import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { AttendanceScreen } from './AttendanceScreen';
import { TeacherAttendanceScreen } from './TeacherAttendanceScreen';
import { MonthlyAttendancePreview } from '../components/attendance/MonthlyAttendancePreview';
import { LeaveApplication } from '../types';
import {
  CalendarCheck,
  Clock,
  AlertTriangle,
  FileText,
  UserCheck,
  CheckCircle2,
  XCircle,
  Plus,
  Filter,
  Calendar,
  Users,
  Printer,
  Sparkles,
} from 'lucide-react';

interface AttendanceManagementScreenProps {
  onBackToDashboard?: () => void;
}

export const AttendanceManagementScreen: React.FC<AttendanceManagementScreenProps> = ({
  onBackToDashboard,
}) => {
  const {
    students,
    teachers,
    classes,
    studentAttendance,
    teacherAttendance,
    currentRole,
    schedule,
    language,
    t,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<
    'student_att' | 'teacher_att' | 'late_absence_reports' | 'leave_management' | 'monthly_preview'
  >('student_att');

  // Leave Applications Mock State
  const [leaveApps, setLeaveApps] = useState<LeaveApplication[]>([
    {
      id: 'leave-1',
      applicantType: 'teacher',
      applicantId: 't-3',
      applicantName: 'মোঃ রফিকুল ইসলাম',
      designation: 'Senior Teacher (গণিত)',
      leaveType: 'sick',
      startDate: '2026-10-25',
      endDate: '2026-10-26',
      totalDays: 2,
      reason: 'হঠাৎ জ্বর ও চিকিৎসকের পরামর্শে বিশ্রামের জন্য ছুটি প্রার্থনা।',
      status: 'approved',
      appliedAt: '2026-10-24',
      reviewedBy: 'Md. Sohel Rana (Headteacher)',
      reviewedAt: '2026-10-24 10:30 AM',
      reviewRemarks: 'ছুটি মঞ্জুর করা হলো। গণিত ক্লাসের বদলি শিক্ষক নির্ধারণ করুন।',
    },
    {
      id: 'leave-2',
      applicantType: 'student',
      applicantId: 'std-6-01',
      applicantName: 'আরিফুল ইসলাম',
      classId: 'class_6',
      section: 'A',
      rollNo: 1,
      leaveType: 'emergency',
      startDate: '2026-10-26',
      endDate: '2026-10-27',
      totalDays: 2,
      reason: 'পারিবারিক জরুরি অনুষ্ঠানে অংশগ্রহণের কারণে উপস্থিত থাকতে পারব না।',
      status: 'pending',
      appliedAt: '2026-10-24',
    },
  ]);

  // New Leave Application Modal State
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [newLeaveType, setNewLeaveType] = useState<LeaveApplication['leaveType']>('sick');
  const [newApplicantType, setNewApplicantType] = useState<'teacher' | 'student'>('teacher');
  const [newStartDate, setNewStartDate] = useState('2026-10-26');
  const [newEndDate, setNewEndDate] = useState('2026-10-26');
  const [newReason, setNewReason] = useState('');

  // Handle Leave Approval / Rejection
  const handleReviewLeave = (id: string, newStatus: 'approved' | 'rejected') => {
    setLeaveApps((prev) =>
      prev.map((app) =>
        app.id === id
          ? {
              ...app,
              status: newStatus,
              reviewedBy: 'Md. Sohel Rana (Headteacher)',
              reviewedAt: new Date().toLocaleString(),
              reviewRemarks: newStatus === 'approved' ? 'প্রধান শিক্ষক কর্তৃক অনুমোদিত' : 'আবেদনটি মঞ্জুর করা সম্ভব হলো না',
            }
          : app
      )
    );
  };

  const handleCreateLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReason) {
      alert('দয়া করে ছুটির কারণ উল্লেখ করুন');
      return;
    }
    const newApp: LeaveApplication = {
      id: 'leave-' + Date.now(),
      applicantType: newApplicantType,
      applicantId: newApplicantType === 'teacher' ? 't-2' : 'std-6-02',
      applicantName: newApplicantType === 'teacher' ? 'বেগম রোকেয়া আক্তার' : 'সুমাইয়া আক্তার',
      designation: newApplicantType === 'teacher' ? 'Assistant Headteacher' : undefined,
      classId: newApplicantType === 'student' ? 'class_6' : undefined,
      section: newApplicantType === 'student' ? 'A' : undefined,
      rollNo: newApplicantType === 'student' ? 2 : undefined,
      leaveType: newLeaveType,
      startDate: newStartDate,
      endDate: newEndDate,
      totalDays: 1,
      reason: newReason,
      status: 'pending',
      appliedAt: new Date().toISOString().split('T')[0],
    };
    setLeaveApps((prev) => [newApp, ...prev]);
    setShowApplyModal(false);
    setNewReason('');
    alert('ছুটির আবেদন সফলভাবে দাখিল করা হয়েছে!');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-blue-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-blue-600/30 border border-blue-500/40 rounded-xl text-blue-300">
            <CalendarCheck className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                মডিউল ০২
              </span>
              <span className="text-xs text-blue-200 font-mono font-bold">
                Attendance & Leave Management
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              হাজিরা ও ছুটি ব্যবস্থাপনা
            </h1>
            <p className="text-xs text-blue-200 mt-0.5">
              শিক্ষক ও শিক্ষার্থীদের দৈনিক/মাসিক উপস্থিতি, বিলম্ব ও অনুপস্থিতি রিপোর্ট এবং ছুটি আবেদন ও অনুমোদন
            </p>
          </div>
        </div>

        {onBackToDashboard && (
          <button
            onClick={onBackToDashboard}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition border border-slate-700"
          >
            ড্যাশবোর্ডে ফিরুন
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('student_att')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'student_att'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>শিক্ষার্থী হাজিরা (GPS ও রোল কল)</span>
        </button>

        <button
          onClick={() => setActiveTab('teacher_att')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'teacher_att'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>শিক্ষক হাজিরা ও পাঞ্চ</span>
        </button>

        <button
          onClick={() => setActiveTab('late_absence_reports')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'late_absence_reports'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>বিলম্ব ও অনুপস্থিতি রিপোর্ট (০৯:১৫ AM থ্রেশহোল্ড)</span>
        </button>

        <button
          onClick={() => setActiveTab('monthly_preview')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'monthly_preview'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Calendar className="w-4 h-4 text-emerald-400" />
          <span>পূর্ণাঙ্গ মাসিক প্রিভিউ (Monthly Attendance Preview)</span>
        </button>

        <button
          onClick={() => setActiveTab('leave_management')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'leave_management'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>ছুটি আবেদন ও অনুমোদন ({leaveApps.filter((l) => l.status === 'pending').length} টি অপেক্ষমাণ)</span>
        </button>
      </div>

      {/* TAB 0: Full Monthly Attendance Preview */}
      {activeTab === 'monthly_preview' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <MonthlyAttendancePreview />
        </div>
      )}

      {/* TAB 1: Student Attendance Sheet */}
      {activeTab === 'student_att' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <AttendanceScreen />
        </div>
      )}

      {/* TAB 2: Teacher Attendance Punch */}
      {activeTab === 'teacher_att' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <TeacherAttendanceScreen />
        </div>
      )}

      {/* TAB 3: Late & Absence Reports */}
      {activeTab === 'late_absence_reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-700" />
                দৈনিক ও মাসিক বিলম্ব (Late) ও অনুপস্থিতি (Absence) রিপোর্ট
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                স্কুল সময় সকাল ০৯:০০ ঘটিকা এবং অনুমোদিত লেট থ্রেশহোল্ড সকাল ০৯:১৫ ঘটিকা
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              রিপোর্ট প্রিন্ট
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Teacher Late Report */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <h3 className="font-bold text-xs uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-purple-700" />
                শিক্ষক দেরিতে আগমন ও অনুপস্থিতি হিসেব
              </h3>
              <div className="overflow-x-auto bg-white rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 text-[11px] font-bold">
                    <tr>
                      <th className="px-3 py-2">শিক্ষক</th>
                      <th className="px-3 py-2">সময়</th>
                      <th className="px-3 py-2 text-center">স্ট্যাটাস</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teachers.slice(0, 6).map((tchr, i) => (
                      <tr key={tchr.id}>
                        <td className="px-3 py-2 font-bold text-slate-800">{tchr.nameBangla}</td>
                        <td className="px-3 py-2 font-mono text-slate-600">
                          {i === 2 ? '০৯:২২ AM' : '০৮:৫০ AM'}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {i === 2 ? (
                            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded text-[10px] font-bold">
                              বিলম্ব (Late)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded text-[10px] font-bold">
                              সময়মতো
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Student Absence Stats */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <h3 className="font-bold text-xs uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-blue-700" />
                শ্রেণিভিত্তিক আজকের অনুপস্থিতির হার
              </h3>
              <div className="space-y-2">
                {classes.slice(0, 5).map((cls, i) => (
                  <div key={cls.id} className="bg-white p-2.5 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">{cls.nameBangla}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-500">অনুপস্থিত: {i * 2 + 1} জন</span>
                      <span className="px-2 py-0.5 bg-rose-50 text-rose-700 rounded font-bold text-[10px]">
                        হার: {Math.max(2, 6 - i)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Leave Management */}
      {activeTab === 'leave_management' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-700" />
                ছুটি আবেদন, পর্যালোচনা ও প্রধান শিক্ষকের অনুমোদন
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                শিক্ষক ও শিক্ষার্থীদের মাসিক এবং বার্ষিক ছুটির হিসেব ও আবেদন রেজিস্টার
              </p>
            </div>
            <button
              onClick={() => setShowApplyModal(true)}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              নতুন ছুটির আবেদন
            </button>
          </div>

          <div className="space-y-3">
            {leaveApps.map((app) => (
              <div
                key={app.id}
                className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-slate-50/50 space-y-3"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      app.applicantType === 'teacher' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                    }`}>
                      {app.applicantType === 'teacher' ? 'শিক্ষক ছুটি' : 'শিক্ষার্থী ছুটি'}
                    </span>
                    <h3 className="font-bold text-sm text-slate-900">{app.applicantName}</h3>
                    {app.designation && <span className="text-xs text-slate-500">({app.designation})</span>}
                    {app.classId && (
                      <span className="text-xs text-slate-500">
                        (রোল: {app.rollNo}, শাখা: {app.section})
                      </span>
                    )}
                  </div>

                  <div>
                    {app.status === 'approved' ? (
                      <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> অনুমোদিত
                      </span>
                    ) : app.status === 'rejected' ? (
                      <span className="px-2.5 py-1 bg-rose-100 text-rose-800 rounded-full text-xs font-bold flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> বাতিল
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-bold flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> অপেক্ষমাণ (Pending)
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-xs text-slate-700 bg-white p-3 rounded-lg border border-slate-200/80">
                  <div className="font-semibold text-slate-500 mb-1">ছুটির সময় ও কারণ:</div>
                  <div>
                    <span className="font-bold">{app.startDate}</span> হতে <span className="font-bold">{app.endDate}</span> (মোট {app.totalDays} দিন) • ধরন: {app.leaveType}
                  </div>
                  <p className="mt-1 text-slate-600">{app.reason}</p>
                </div>

                {app.reviewedBy && (
                  <div className="text-[11px] text-emerald-800 bg-emerald-50 p-2 rounded border border-emerald-200">
                    <span className="font-bold">পর্যালোচক:</span> {app.reviewedBy} • {app.reviewedAt}  
                    {app.reviewRemarks && <div className="mt-0.5 italic">মন্তব্য: "{app.reviewRemarks}"</div>}
                  </div>
                )}

                {/* Review Action Buttons for Headteacher */}
                {app.status === 'pending' && currentRole === 'headteacher' && (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      onClick={() => handleReviewLeave(app.id, 'rejected')}
                      className="px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition"
                    >
                      বাতিল করুন
                    </button>
                    <button
                      onClick={() => handleReviewLeave(app.id, 'approved')}
                      className="px-3.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      অনুমোদন করুন
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Apply Leave Modal */}
      {showApplyModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">ছুটির আবেদন দাখিল করুন</h3>
            <form onSubmit={handleCreateLeave} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">আবেদনকারীর ধরণ:</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      name="appType"
                      checked={newApplicantType === 'teacher'}
                      onChange={() => setNewApplicantType('teacher')}
                    />
                    শিক্ষক / স্টাফ
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      name="appType"
                      checked={newApplicantType === 'student'}
                      onChange={() => setNewApplicantType('student')}
                    />
                    শিক্ষার্থী
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">ছুটির ধরন:</label>
                <select
                  value={newLeaveType}
                  onChange={(e) => setNewLeaveType(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="sick">অসুস্থতাজনিত ছুটি (Sick Leave)</option>
                  <option value="casual">নৈমিত্তিক ছুটি (Casual Leave)</option>
                  <option value="emergency">জরুরি পারিবারিক কারণ (Emergency)</option>
                  <option value="other">অন্যান্য</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">শুরুর তারিখ:</label>
                  <input
                    type="date"
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">শেষের তারিখ:</label>
                  <input
                    type="date"
                    value={newEndDate}
                    onChange={(e) => setNewEndDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">ছুটির কারণ:</label>
                <textarea
                  rows={3}
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  placeholder="বিস্তারিত কারণ লিখুন..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowApplyModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg"
                >
                  আবেদন জমা দিন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
