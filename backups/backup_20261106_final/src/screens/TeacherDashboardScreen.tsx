import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ActiveTab } from '../components/Navigation';
import { Teacher, Student, LeaveApplication } from '../types';
import { formatTime12Hour, getDhakaNow } from '../utils/dateUtils';
import {
  Users,
  CalendarCheck,
  Clock,
  UserCheck,
  GraduationCap,
  BookOpen,
  CalendarDays,
  Award,
  FileText,
  Bell,
  LogOut,
  Search,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ShieldCheck,
  Printer,
  Sparkles,
  ArrowRight,
  Filter,
  Plus,
  Send,
  Lock,
  ChevronRight,
  Edit,
} from 'lucide-react';

interface TeacherDashboardScreenProps {
  setActiveTab?: (tab: ActiveTab) => void;
}

export const TeacherDashboardScreen: React.FC<TeacherDashboardScreenProps> = ({ setActiveTab }) => {
  const {
    students,
    teachers,
    classes,
    subjects,
    studentAttendance,
    teacherAttendance,
    teacherCheckIn,
    teacherCheckOut,
    saveStudentAttendance,
    classRoutines,
    exams,
    results,
    saveSubjectMarksForClass,
    notices,
    currentRole,
    setCurrentRole,
    activeTeacherId,
    setActiveTeacherId,
    schoolInfo,
    schedule,
    language,
    logoutUser,
    t,
  } = useSchool();

  // Find currently logged-in teacher
  const myTeacher = teachers.find((t) => t.id === activeTeacherId) || teachers.find((t) => t.id === 't-4') || teachers[0];

  // Active sub-section state
  const [activeSection, setActiveSection] = useState<
    | 'overview'
    | 'my_profile'
    | 'my_attendance'
    | 'assigned_classes'
    | 'my_students'
    | 'take_attendance'
    | 'attendance_reports'
    | 'class_routine'
    | 'exam_routine'
    | 'marks_entry'
    | 'student_results'
    | 'chapter_suggestions'
    | 'question_generator'
    | 'leave_application'
    | 'notices'
  >('overview');

  // Today's System Date in Asia/Dhaka
  const today = getDhakaNow().dateISO;

  // --- 1. Total Students ---
  const totalStudentsCount = students.length;

  // --- 2. Assigned Classes & Students ---
  const myAssignedClasses = myTeacher.assignedClasses || [
    { classId: 'class_6', section: 'A', subject: 'Computer Education' },
    { classId: 'class_7', section: 'A', subject: 'Computer Education' },
    { classId: 'class_8', section: 'A', subject: 'Science' },
  ];

  // Students belonging ONLY to the assigned classes
  const myAssignedStudents = students.filter((std) =>
    myAssignedClasses.some((ac) => ac.classId === std.classId && ac.section === std.section)
  );

  // --- 3. Today's Student Attendance ---
  const todayAllStudentAtt = studentAttendance.filter((r) => r.date === today);
  const enrolledInAtt = todayAllStudentAtt.length || students.length;
  const presentStudents = todayAllStudentAtt.filter((r) => r.status === 'present' || r.status === 'late').length;
  const absentStudents = todayAllStudentAtt.filter((r) => r.status === 'absent').length;
  const attPercent = enrolledInAtt > 0 ? Math.round((presentStudents / enrolledInAtt) * 100) : 0;

  // Assigned classes today attendance
  const todayAssignedAtt = todayAllStudentAtt.filter((r) =>
    myAssignedClasses.some((ac) => ac.classId === r.classId && ac.section === r.section)
  );
  const assignedPresent = todayAssignedAtt.filter((r) => r.status === 'present' || r.status === 'late').length;
  const assignedAbsent = todayAssignedAtt.filter((r) => r.status === 'absent').length;
  const assignedAttPercent = myAssignedStudents.length > 0
    ? Math.round((assignedPresent / myAssignedStudents.length) * 100)
    : 0;

  // --- 4. Teacher's Own Attendance Today ---
  const myCheckInToday = teacherAttendance.find((r) => r.date === today && r.teacherId === myTeacher.id);
  const isCheckedIn = Boolean(myCheckInToday && myCheckInToday.checkInTime);
  const isCheckedOut = Boolean(myCheckInToday && myCheckInToday.checkOutTime);
  const isLate = myCheckInToday?.status === 'late';
  const durationHours = myCheckInToday?.durationHours || 6.0;

  // --- Search & Filter States ---
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');

  // --- Attendance Roll Call State ---
  const [rollCallClassId, setRollCallClassId] = useState<string>(myAssignedClasses[0]?.classId || 'class_6');
  const [rollCallSection, setRollCallSection] = useState<string>(myAssignedClasses[0]?.section || 'A');
  const rollCallStudents = students.filter(
    (s) => s.classId === rollCallClassId && s.section === rollCallSection
  );
  const [attendanceSheet, setAttendanceSheet] = useState<Record<string, 'present' | 'absent' | 'late'>>({});
  const [attendanceSavedMessage, setAttendanceSavedMessage] = useState<string | null>(null);

  // --- Marks Entry State ---
  const [marksExamId, setMarksExamId] = useState<string>('exam-2026-term1');
  const [marksClassId, setMarksClassId] = useState<string>(myAssignedClasses[0]?.classId || 'class_6');
  const [marksSubjectId, setMarksSubjectId] = useState<string>('sub-c6-ict');
  const [marksMap, setMarksMap] = useState<Record<string, { cq?: number; mcq?: number; practical?: number }>>({});
  const [marksSaveMessage, setMarksSaveMessage] = useState<string | null>(null);

  // --- Leave Applications State ---
  const [leaveHistory, setLeaveHistory] = useState<LeaveApplication[]>([
    {
      id: 'leave-t-1',
      applicantType: 'teacher',
      applicantId: myTeacher.id,
      applicantName: myTeacher.nameBangla,
      designation: myTeacher.designation,
      leaveType: 'casual',
      startDate: '2026-10-18',
      endDate: '2026-10-19',
      totalDays: 2,
      reason: 'পারিবারিক জরুরি কাজ',
      status: 'approved',
      appliedAt: '2026-10-16',
      reviewedBy: 'Md. Sohel Rana (Headteacher)',
      reviewedAt: '2026-10-16 04:30 PM',
      reviewRemarks: 'ছুটি মঞ্জুর করা হলো। বদলি শিক্ষক দায়িত্ব পালন করবেন।',
    },
  ]);
  const [leaveType, setLeaveType] = useState<LeaveApplication['leaveType']>('casual');
  const [leaveStart, setLeaveStart] = useState('2026-11-02');
  const [leaveEnd, setLeaveEnd] = useState('2026-11-03');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveSubmitSuccess, setLeaveSubmitSuccess] = useState(false);

  // Filtered Students for "My Students"
  const filteredMyStudents = myAssignedStudents.filter((std) => {
    const matchesSearch =
      std.nameBangla.toLowerCase().includes(studentSearch.toLowerCase()) ||
      std.nameEnglish.toLowerCase().includes(studentSearch.toLowerCase()) ||
      std.rollNo.toString().includes(studentSearch) ||
      std.admissionNo.toLowerCase().includes(studentSearch.toLowerCase()) ||
      std.guardianName.toLowerCase().includes(studentSearch.toLowerCase());

    const matchesClass = selectedClassFilter === 'all' || std.classId === selectedClassFilter;
    return matchesSearch && matchesClass;
  });

  // Handle Attendance Save
  const handleSaveAttendance = () => {
    const records = rollCallStudents.map((std) => ({
      studentId: std.id,
      rollNo: std.rollNo,
      status: (attendanceSheet[std.id] || 'present') as 'present' | 'absent' | 'late' | 'excused',
    }));

    saveStudentAttendance(today, rollCallClassId, rollCallSection, records, `${myTeacher.nameBangla} কর্তৃক রোল কল`);
    setAttendanceSavedMessage('আজকের উপস্থিতি সফলভাবে সংরক্ষিত হয়েছে!');
    setTimeout(() => setAttendanceSavedMessage(null), 3000);
  };

  // Handle Marks Save
  const handleSaveMarks = () => {
    const res = saveSubjectMarksForClass(marksExamId, marksClassId, '2026', marksSubjectId, marksMap);
    setMarksSaveMessage(res.message);
    setTimeout(() => setMarksSaveMessage(null), 3000);
  };

  // Handle Leave Submit
  const handleApplyLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveReason) return;
    const newLeave: LeaveApplication = {
      id: 'leave-' + Date.now(),
      applicantType: 'teacher',
      applicantId: myTeacher.id,
      applicantName: myTeacher.nameBangla,
      designation: myTeacher.designation,
      leaveType,
      startDate: leaveStart,
      endDate: leaveEnd,
      totalDays: 2,
      reason: leaveReason,
      status: 'pending',
      appliedAt: new Date().toISOString().split('T')[0],
    };
    setLeaveHistory([newLeave, ...leaveHistory]);
    setLeaveSubmitSuccess(true);
    setLeaveReason('');
    setTimeout(() => setLeaveSubmitSuccess(false), 3000);
  };

  return (
    <div className="space-y-6 font-['Hind_Siliguri',sans-serif]">
      {/* 1. TEACHER WELCOME BANNER & ACTIVE IDENTITY */}
      <div className="bg-gradient-to-r from-blue-950 via-indigo-900 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-md border border-indigo-700/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={myTeacher.photoUrl || 'https://images.unsplash.com/photo-1580894732488-88849bbf2234?auto=format&fit=crop&w=400&q=80'}
            alt={myTeacher.nameEnglish}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-indigo-400 shadow-md flex-shrink-0"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase tracking-wider">
                শিক্ষক ড্যাশবোর্ড (Teacher Dashboard)
              </span>
              <span className="text-xs text-indigo-200 font-mono font-bold">
                আইডি: {myTeacher.employeeId}
              </span>
              <span className="text-xs text-indigo-300">
                {schoolInfo.nameBangla}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              স্বাগতম, {myTeacher.nameBangla}
            </h1>
            <p className="text-xs text-indigo-200 mt-0.5 font-medium">
              {myTeacher.designation} • {myTeacher.qualifications || myTeacher.qualification} • {myTeacher.mobile}
            </p>
          </div>
        </div>

        {/* Real Teacher Switcher & Active Role Indicator */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 w-full md:w-auto">
          <div className="bg-slate-900/80 backdrop-blur-sm border border-indigo-600/50 rounded-xl p-2 flex items-center gap-2 w-full sm:w-auto">
            <UserCheck className="w-4 h-4 text-amber-300 flex-shrink-0" />
            <div className="text-xs">
              <span className="text-[10px] text-slate-400 block">শিক্ষক অ্যাকাউন্ট পরিবর্তন:</span>
              <select
                value={activeTeacherId}
                onChange={(e) => setActiveTeacherId(e.target.value)}
                className="bg-slate-800 text-white font-bold text-xs rounded px-2 py-1 border border-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-400"
              >
                {teachers.map((tch) => (
                  <option key={tch.id} value={tch.id}>
                    {tch.nameBangla} ({tch.employeeId})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            onClick={() => {
              setCurrentRole('headteacher');
            }}
            className="px-3.5 py-2.5 bg-indigo-700 hover:bg-indigo-600 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm whitespace-nowrap border border-indigo-500/50"
            title="প্রধান শিক্ষক ড্যাশবোর্ডে ফিরুন"
          >
            <ShieldCheck className="w-4 h-4 text-amber-300" />
            হেডটিচার প্যানেল
          </button>
        </div>
      </div>

      {/* 2. THE 3 PRIMARY TEACHER DASHBOARD CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* CARD 1: Total Students (Actual total number of students) */}
        <div
          onClick={() => setActiveSection('my_students')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              ১. মোট শিক্ষার্থী (Total Students)
            </span>
            <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl group-hover:scale-105 transition-transform">
              <Users className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <div className="text-3xl font-black text-slate-900 font-mono">
              {totalStudentsCount}
            </div>
            <span className="text-xs font-bold text-slate-500">জন (বিদ্যালয় মোট)</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-emerald-700 font-bold">
              আপনার ক্লাসে: {myAssignedStudents.length} জন
            </span>
            <span className="text-slate-400 flex items-center gap-1 text-[11px]">
              তালিকা দেখুন <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </span>
          </div>
        </div>

        {/* CARD 2: Today's Student Attendance (present count, absent count, percentage) */}
        <div
          onClick={() => setActiveSection('take_attendance')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              ২. আজকের শিক্ষার্থী উপস্থিতি (Attendance)
            </span>
            <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl group-hover:scale-105 transition-transform">
              <CalendarCheck className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <div className="text-3xl font-black text-blue-900 font-mono">
              {attPercent}%
            </div>
            <span className="text-xs font-bold text-slate-500">উপস্থিতি হার</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-emerald-700 font-semibold">উপস্থিত: {presentStudents} জন</span>
            <span className="text-rose-600 font-semibold">অনুপস্থিত: {absentStudents} জন</span>
          </div>
        </div>

        {/* CARD 3: Teacher Attendance (status, check-in, check-out, working hours) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                ৩. আমার উপস্থিতি ও কর্মঘণ্টা (Teacher Attendance)
              </span>
              <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-xl">
                <Clock className="w-6 h-6" />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  {isCheckedIn ? (
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
                      isLate ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                    }`}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isLate ? 'উপস্থিত (বিলম্ব)' : 'উপস্থিত (যথাসময়ে)'}
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      আজকের চেক-ইন বাকি
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-600 mt-1.5 space-y-0.5">
                  <div>ইন: <span className="font-mono font-bold text-slate-800">{myCheckInToday?.checkInTime || '--:--'}</span> • আউট: <span className="font-mono font-bold text-slate-800">{myCheckInToday?.checkOutTime || (isCheckedIn ? 'কর্মরত...' : '--:--')}</span></div>
                  <div>কর্মঘণ্টা: <span className="font-mono font-bold text-indigo-700">{durationHours} ঘণ্টা</span></div>
                </div>
              </div>

              {/* Punch In / Out Actions */}
              <div className="flex flex-col gap-1.5">
                {!isCheckedIn ? (
                  <button
                    onClick={() => teacherCheckIn(myTeacher.id)}
                    className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    পাঞ্চ ইন করুন
                  </button>
                ) : !isCheckedOut ? (
                  <button
                    onClick={() => teacherCheckOut(myTeacher.id)}
                    className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    পাঞ্চ আউট করুন
                  </button>
                ) : (
                  <span className="text-[11px] text-emerald-800 font-bold bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                    দৈনিক দায়িত্ব সম্পন্ন
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
            স্কুল সময়: {schedule.openingTime} - {schedule.closingTime} (লেট থ্রেশহোল্ড: {schedule.teacherLateCutoff})
          </div>
        </div>
      </div>

      {/* 3. STRICT FINANCIAL PRIVACY SAFEGUARD NOTICE */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-slate-500 flex-shrink-0" />
          <span>
            <strong>আর্থিক গোপনীয়তা সংরক্ষিত:</strong> বিদ্যালয়ের ফি আদায়, বকেয়া তালিকা, আয়-ব্যয় এবং শিক্ষকদের বেতন সংক্রান্ত আর্থিক তথ্য শুধুমাত্র প্রধান শিক্ষকের অনুমতি সাপেক্ষে নিয়ন্ত্রিত।
          </span>
        </div>
        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
          প্রাইভেসি সুরক্ষাপ্রাপ্ত
        </span>
      </div>

      {/* 4. TEACHER DASHBOARD NAVIGATION TABS (ALL 14 REQUESTED SECTIONS) */}
      <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-bold">
          <button
            onClick={() => setActiveSection('overview')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'overview'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            সারসংক্ষেপ
          </button>

          <button
            onClick={() => setActiveSection('my_profile')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'my_profile'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            আমার প্রোফাইল
          </button>

          <button
            onClick={() => setActiveSection('my_attendance')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'my_attendance'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            আমার হাজিরা ও রিপোর্ট
          </button>

          <button
            onClick={() => setActiveSection('assigned_classes')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'assigned_classes'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            বরাদ্দকৃত শ্রেণি ({myAssignedClasses.length})
          </button>

          <button
            onClick={() => setActiveSection('my_students')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'my_students'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            আমার শিক্ষার্থী তালিকা ({myAssignedStudents.length})
          </button>

          <button
            onClick={() => setActiveSection('take_attendance')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'take_attendance'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            রোল কল ও হাজিরা
          </button>

          <button
            onClick={() => setActiveSection('attendance_reports')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'attendance_reports'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            হাজিরা রিপোর্ট
          </button>

          <button
            onClick={() => setActiveSection('class_routine')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'class_routine'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            আমার ক্লাস রুটিন
          </button>

          <button
            onClick={() => setActiveSection('exam_routine')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'exam_routine'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            পরীক্ষার সময়সূচি
          </button>

          <button
            onClick={() => setActiveSection('marks_entry')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'marks_entry'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            নম্বর এন্ট্রি
          </button>

          <button
            onClick={() => setActiveSection('student_results')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'student_results'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            শিক্ষার্থী ফলাফল
          </button>

          <button
            onClick={() => (setActiveTab ? setActiveTab('hand_note_generator') : setActiveSection('chapter_suggestions'))}
            className="px-3 py-2 rounded-xl transition-all whitespace-nowrap bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow-sm flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            স্বয়ংক্রিয় হ্যান্ডনোট জেনারেটর
          </button>

          <button
            onClick={() => setActiveSection('chapter_suggestions')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'chapter_suggestions'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            সাজেশন
          </button>

          <button
            onClick={() => setActiveSection('question_generator')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'question_generator'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            প্রশ্নপত্র জেনারেটর
          </button>

          <button
            onClick={() => setActiveSection('leave_application')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'leave_application'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            ছুটির আবেদন
          </button>

          <button
            onClick={() => setActiveSection('notices')}
            className={`px-3 py-2 rounded-xl transition-all whitespace-nowrap ${
              activeSection === 'notices'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            নোটিশ বোর্ড
          </button>
        </div>
      </div>

      {/* 5. ACTIVE SECTION CONTENT */}

      {/* OVERVIEW SECTION */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          {/* Quick Shortcuts to Teacher Tasks */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-700" />
              শিক্ষকের দৈনন্দিন দ্রুত কার্যতালিকা (Quick Actions)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                onClick={() => setActiveSection('take_attendance')}
                className="p-3.5 bg-blue-50 hover:bg-blue-100 text-blue-950 rounded-xl border border-blue-200 text-left transition"
              >
                <CalendarCheck className="w-5 h-5 text-blue-700 mb-1" />
                <div className="font-bold text-xs">শ্রেণি রোল কল</div>
                <div className="text-[10px] text-slate-500">আজকের হাজিরা গ্রহণ</div>
              </button>

              <button
                onClick={() => setActiveSection('class_routine')}
                className="p-3.5 bg-purple-50 hover:bg-purple-100 text-purple-950 rounded-xl border border-purple-200 text-left transition"
              >
                <CalendarDays className="w-5 h-5 text-purple-700 mb-1" />
                <div className="font-bold text-xs">আজকের ক্লাস রুটিন</div>
                <div className="text-[10px] text-slate-500">সময় ও রুম নম্বর</div>
              </button>

              <button
                onClick={() => setActiveSection('marks_entry')}
                className="p-3.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 rounded-xl border border-emerald-200 text-left transition"
              >
                <Award className="w-5 h-5 text-emerald-700 mb-1" />
                <div className="font-bold text-xs">পরীক্ষার নম্বর এন্ট্রি</div>
                <div className="text-[10px] text-slate-500">CQ, MCQ ও ব্যবহারিক</div>
              </button>

              <button
                onClick={() => setActiveSection('question_generator')}
                className="p-3.5 bg-rose-50 hover:bg-rose-100 text-rose-950 rounded-xl border border-rose-200 text-left transition"
              >
                <BookOpen className="w-5 h-5 text-rose-700 mb-1" />
                <div className="font-bold text-xs">প্রশ্নপত্র তৈরি</div>
                <div className="text-[10px] text-slate-500">A4 / Half-A4 লেআউট</div>
              </button>
            </div>
          </div>

          {/* Assigned Classes Quick Grid */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-700" />
                  আমার বরাদ্দকৃত শ্রেণিসমূহ (My Assigned Classes)
                </h3>
                <p className="text-xs text-slate-500">
                  আপনি এই শ্রেণিসমূহের পাঠদান ও হাজিরা পরিচালনার দায়িত্বে রয়েছেন
                </p>
              </div>
              <button
                onClick={() => setActiveSection('assigned_classes')}
                className="text-xs font-bold text-indigo-700 hover:text-indigo-800 flex items-center gap-1"
              >
                বিস্তারিত দেখুন →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {myAssignedClasses.map((ac, idx) => {
                const classObj = classes.find((c) => c.id === ac.classId);
                const classStudentCount = students.filter(
                  (s) => s.classId === ac.classId && s.section === ac.section
                ).length;

                return (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-indigo-400 transition shadow-sm space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                        শাখা {ac.section}
                      </span>
                      <span className="text-xs font-bold text-slate-500">
                        {classStudentCount} জন শিক্ষার্থী
                      </span>
                    </div>
                    <div className="font-bold text-sm text-slate-900">
                      {classObj?.nameBangla || ac.classId}
                    </div>
                    <div className="text-xs font-semibold text-indigo-700">
                      বিষয়: {ac.subject}
                    </div>
                    <button
                      onClick={() => {
                        setRollCallClassId(ac.classId);
                        setRollCallSection(ac.section);
                        setActiveSection('take_attendance');
                      }}
                      className="w-full mt-2 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      হাজিরা গ্রহণ করুন
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION: MY PROFILE */}
      {activeSection === 'my_profile' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6 max-w-3xl">
          <div className="flex items-start justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-4">
              <img
                src={myTeacher.photoUrl || 'https://images.unsplash.com/photo-1580894732488-88849bbf2234?auto=format&fit=crop&w=400&q=80'}
                alt={myTeacher.nameEnglish}
                className="w-20 h-20 rounded-2xl object-cover border-2 border-indigo-600 shadow"
              />
              <div>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                  {myTeacher.employeeId}
                </span>
                <h2 className="text-xl font-black text-slate-900 mt-1">{myTeacher.nameBangla}</h2>
                <p className="text-xs text-slate-600">{myTeacher.nameEnglish}</p>
                <div className="text-xs font-bold text-indigo-700 mt-0.5">{myTeacher.designation}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab?.('profile_management')}
                className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
              >
                <Edit className="w-3.5 h-3.5" />
                প্রোফাইল সম্পাদনা ও নথি ভল্ট
              </button>
              <button
                onClick={() => window.print()}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                প্রিন্ট
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1">
              <span className="text-slate-500 font-medium">শিক্ষাগত যোগ্যতা:</span>
              <div className="font-bold text-slate-900">{myTeacher.qualifications || myTeacher.qualification || 'N/A'}</div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1">
              <span className="text-slate-500 font-medium">যোগদানের তারিখ:</span>
              <div className="font-bold text-slate-900">{myTeacher.joiningDate || '২০২৪-০১-০১'}</div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1">
              <span className="text-slate-500 font-medium">মোবাইল নম্বর:</span>
              <div className="font-bold font-mono text-slate-900">{myTeacher.mobile}</div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1">
              <span className="text-slate-500 font-medium">ইমেইল ঠিকানা:</span>
              <div className="font-bold text-slate-900">{myTeacher.email || 'info@ccs.edu.bd'}</div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1 sm:col-span-2">
              <span className="text-slate-500 font-medium">পাঠদানের বিষয়সমূহ:</span>
              <div className="font-bold text-slate-900">{myTeacher.subjectsTaught?.join(', ') || 'সাধারণ পাঠদান'}</div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1 sm:col-span-2">
              <span className="text-slate-500 font-medium">সংক্ষিপ্ত পরিচিতি (Bio):</span>
              <div className="text-slate-700 leading-relaxed">{myTeacher.publicBio || 'নিয়মিত পাঠদান ও শিক্ষাদানে নিষ্ঠাবান।'}</div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: MY ATTENDANCE & MONTHLY REPORT */}
      {activeSection === 'my_attendance' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-indigo-700" />
                আমার হাজিরা ও মাসিক উপস্থিতি রেকর্ড (My Attendance Log)
              </h2>
              <p className="text-xs text-slate-500">
                চলতি মাসের দৈনিক চেক-ইন, চেক-আউট ও কর্মঘণ্টা হিসেব
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!isCheckedIn ? (
                <button
                  onClick={() => teacherCheckIn(myTeacher.id)}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  এখনই পাঞ্চ ইন করুন
                </button>
              ) : !isCheckedOut ? (
                <button
                  onClick={() => teacherCheckOut(myTeacher.id)}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  পাঞ্চ আউট করুন
                </button>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
              <div className="text-xs font-bold text-emerald-800">উপস্থিত দিন</div>
              <div className="text-2xl font-black font-mono text-emerald-950 mt-1">২২ দিন</div>
            </div>
            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
              <div className="text-xs font-bold text-amber-800">বিলম্ব (Late)</div>
              <div className="text-2xl font-black font-mono text-amber-950 mt-1">২ দিন</div>
            </div>
            <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
              <div className="text-xs font-bold text-blue-800">অনুমোদিত ছুটি</div>
              <div className="text-2xl font-black font-mono text-blue-950 mt-1">২ দিন</div>
            </div>
            <div className="p-4 bg-purple-50 rounded-xl border border-purple-200">
              <div className="text-xs font-bold text-purple-800">মোট কর্মঘণ্টা</div>
              <div className="text-2xl font-black font-mono text-purple-950 mt-1">১৩২ ঘণ্টা</div>
            </div>
          </div>

          {/* Recent Attendance Logs */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">তারিখ</th>
                  <th className="px-4 py-3">ইন সময় (Check In)</th>
                  <th className="px-4 py-3">আউট সময় (Check Out)</th>
                  <th className="px-4 py-3">কর্মঘণ্টা</th>
                  <th className="px-4 py-3 text-center">হাজিরা স্ট্যাটাস</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-bold text-slate-800">{today} (আজকে)</td>
                  <td className="px-4 py-3 font-mono text-slate-700">{myCheckInToday?.checkInTime || '০৮:৪৫ AM'}</td>
                  <td className="px-4 py-3 font-mono text-slate-700">{myCheckInToday?.checkOutTime || 'কর্মরত'}</td>
                  <td className="px-4 py-3 font-mono text-indigo-700 font-bold">{durationHours} ঘণ্টা</td>
                  <td className="px-4 py-3 text-center">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      উপস্থিত
                    </span>
                  </td>
                </tr>
                <tr className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-slate-800">2026-10-23</td>
                  <td className="px-4 py-3 font-mono text-slate-700">০৮:৫০ AM</td>
                  <td className="px-4 py-3 font-mono text-slate-700">০৩:১৫ PM</td>
                  <td className="px-4 py-3 font-mono text-indigo-700 font-bold">৬.৪ ঘণ্টা</td>
                  <td className="px-4 py-3 text-center">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      উপস্থিত
                    </span>
                  </td>
                </tr>
                <tr className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-slate-800">2026-10-22</td>
                  <td className="px-4 py-3 font-mono text-slate-700">০৯:২২ AM</td>
                  <td className="px-4 py-3 font-mono text-slate-700">০৩:২০ PM</td>
                  <td className="px-4 py-3 font-mono text-indigo-700 font-bold">৬.০ ঘণ্টা</td>
                  <td className="px-4 py-3 text-center">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                      বিলম্ব (Late)
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: MY ASSIGNED CLASSES */}
      {activeSection === 'assigned_classes' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-700" />
                আমার বরাদ্দকৃত শ্রেণিসমূহ (My Assigned Classes)
              </h2>
              <p className="text-xs text-slate-500">
                এই শ্রেণিগুলোতে পাঠদান এবং শিক্ষার্থীদের হাজিরা তদারকি আপনার দায়িত্ব
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 bg-indigo-50 text-indigo-800 rounded-full border border-indigo-200">
              মোট {myAssignedClasses.length}টি শ্রেণি বরাদ্দ
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {myAssignedClasses.map((ac, idx) => {
              const classObj = classes.find((c) => c.id === ac.classId);
              const classStudentCount = students.filter(
                (s) => s.classId === ac.classId && s.section === ac.section
              ).length;

              return (
                <div
                  key={idx}
                  className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-indigo-400 transition space-y-3 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                      শাখা {ac.section}
                    </span>
                    <span className="text-xs font-bold text-slate-500 font-mono">
                      {classStudentCount} জন ছাত্রছাত্রী
                    </span>
                  </div>

                  <h3 className="font-bold text-base text-slate-900">
                    {classObj?.nameBangla || ac.classId}
                  </h3>

                  <div className="text-xs text-indigo-700 font-bold bg-indigo-50/80 p-2 rounded-lg">
                    পাঠদানের বিষয়: {ac.subject}
                  </div>

                  <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2">
                    <button
                      onClick={() => {
                        setRollCallClassId(ac.classId);
                        setRollCallSection(ac.section);
                        setActiveSection('take_attendance');
                      }}
                      className="flex-1 py-1.5 bg-indigo-700 hover:bg-indigo-800 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      হাজিরা
                    </button>
                    <button
                      onClick={() => {
                        setSelectedClassFilter(ac.classId);
                        setActiveSection('my_students');
                      }}
                      className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-bold transition"
                    >
                      শিক্ষার্থী তালিকা
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION: MY STUDENTS (Only Assigned Classes) */}
      {activeSection === 'my_students' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-700" />
                আমার বরাদ্দকৃত শ্রেণির শিক্ষার্থী তালিকা (My Students)
              </h2>
              <p className="text-xs text-slate-500">
                গোপনীয়তা নীতিমালা অনুযায়ী শুধুমাত্র আপনার বরাদ্দকৃত শ্রেণির শিক্ষার্থীদের তথ্য প্রদর্শিত হচ্ছে
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedClassFilter}
                onChange={(e) => setSelectedClassFilter(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
              >
                <option value="all">আমার সকল ক্লাস ({myAssignedStudents.length})</option>
                {myAssignedClasses.map((ac) => (
                  <option key={ac.classId} value={ac.classId}>
                    {classes.find((c) => c.id === ac.classId)?.nameBangla} ({ac.section})
                  </option>
                ))}
              </select>

              <input
                type="text"
                placeholder="রোল বা নাম খুঁজুন..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs w-48 sm:w-56 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">রোল</th>
                  <th className="px-4 py-3">শিক্ষার্থীর নাম</th>
                  <th className="px-4 py-3">শ্রেণি ও শাখা</th>
                  <th className="px-4 py-3">অভিভাবক ও যোগাযোগ</th>
                  <th className="px-4 py-3">উপস্থিতি স্থিতি</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMyStudents.slice(0, 40).map((std) => (
                  <tr key={std.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-black text-indigo-900">
                      {std.rollNo}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{std.nameBangla}</div>
                      <div className="text-[11px] text-slate-500">{std.nameEnglish}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-700">
                        {classes.find((c) => c.id === std.classId)?.nameBangla || std.classId}
                      </span>
                      <span className="ml-1 text-[11px] text-slate-400 font-mono">({std.section})</span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div>{std.guardianName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{std.mobile}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800">
                        নিয়মিত (৯২%)
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: TAKE ATTENDANCE (Assigned Classes) */}
      {activeSection === 'take_attendance' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-indigo-700" />
                বরাদ্দকৃত শ্রেণির দৈনিক হাজিরা গ্রহণ (Roll Call)
              </h2>
              <p className="text-xs text-slate-500">
                তারিখ: {today} • রোল ধরে উপস্থিতি, অনুপস্থিতি ও বিলম্ব চিহ্নিত করুন
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={rollCallClassId}
                onChange={(e) => setRollCallClassId(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
              >
                {myAssignedClasses.map((ac) => (
                  <option key={ac.classId} value={ac.classId}>
                    {classes.find((c) => c.id === ac.classId)?.nameBangla}
                  </option>
                ))}
              </select>

              <select
                value={rollCallSection}
                onChange={(e) => setRollCallSection(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
              >
                <option value="A">শাখা A (পদ্মা)</option>
                <option value="B">শাখা B (মেঘনা)</option>
              </select>

              <button
                onClick={handleSaveAttendance}
                className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                হাজিরা সংরক্ষণ করুন
              </button>
            </div>
          </div>

          {attendanceSavedMessage && (
            <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {attendanceSavedMessage}
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">রোল</th>
                  <th className="px-4 py-3">শিক্ষার্থীর নাম</th>
                  <th className="px-4 py-3 text-center">উপস্থিত (P)</th>
                  <th className="px-4 py-3 text-center">অনুপস্থিত (A)</th>
                  <th className="px-4 py-3 text-center">বিলম্ব (L)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rollCallStudents.map((std) => {
                  const currentStatus = attendanceSheet[std.id] || 'present';
                  return (
                    <tr key={std.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-black text-slate-800">
                        {std.rollNo}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {std.nameBangla}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setAttendanceSheet({ ...attendanceSheet, [std.id]: 'present' })}
                          className={`w-8 h-8 rounded-lg font-bold text-xs transition ${
                            currentStatus === 'present'
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          P
                        </button>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setAttendanceSheet({ ...attendanceSheet, [std.id]: 'absent' })}
                          className={`w-8 h-8 rounded-lg font-bold text-xs transition ${
                            currentStatus === 'absent'
                              ? 'bg-rose-600 text-white shadow-sm'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          A
                        </button>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setAttendanceSheet({ ...attendanceSheet, [std.id]: 'late' })}
                          className={`w-8 h-8 rounded-lg font-bold text-xs transition ${
                            currentStatus === 'late'
                              ? 'bg-amber-600 text-white shadow-sm'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          L
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: ATTENDANCE REPORTS */}
      {activeSection === 'attendance_reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-indigo-700" />
                বরাদ্দকৃত শ্রেণির দৈনিক ও মাসিক হাজিরা বিবরণী
              </h2>
              <p className="text-xs text-slate-500">
                ক্লাস উপস্থিতি পার্সেন্টেজ এবং বিলম্ব আগমন মনিটরিং
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              প্রিন্ট রিপোর্ট
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {myAssignedClasses.map((ac, i) => {
              const cStudents = students.filter((s) => s.classId === ac.classId && s.section === ac.section);
              return (
                <div key={i} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">
                      {classes.find((c) => c.id === ac.classId)?.nameBangla}
                    </span>
                    <span className="text-xs font-bold font-mono bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                      শাখা {ac.section}
                    </span>
                  </div>
                  <div className="text-2xl font-black font-mono text-emerald-800">
                    ৯৪% <span className="text-xs font-normal text-slate-500">মাসিক গড়</span>
                  </div>
                  <div className="text-xs text-slate-500">মোট শিক্ষার্থী: {cStudents.length} জন</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION: CLASS ROUTINE */}
      {activeSection === 'class_routine' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-indigo-700" />
                আমার সাপ্তাহিক পাঠদান রুটিন (My Class Routine)
              </h2>
              <p className="text-xs text-slate-500">
                শনিবার হতে বৃহস্পতিবার আপনার নির্ধারিত পিরিয়ড এবং শ্রেণি কক্ষের তালিকা
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              রুটিন প্রিন্ট
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">বার (Day)</th>
                  <th className="px-4 py-3">পিরিয়ড ১ (০৯:০০-০৯:৪৫)</th>
                  <th className="px-4 py-3">পিরিয়ড ২ (০৯:৪৫-১০:৩০)</th>
                  <th className="px-4 py-3">পিরিয়ড ৩ (১০:৩০-১১:১৫)</th>
                  <th className="px-4 py-3">পিরিয়ড ৪ (১১:৪৫-১২:৩০)</th>
                  <th className="px-4 py-3">পিরিয়ড ৫ (১২:৩০-০১:১৫)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার'].map((day, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900 bg-slate-50/50">{day}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-indigo-800">ষষ্ঠ শ্রেণি (ক)</div>
                      <div className="text-[10px] text-slate-500">কম্পিউটার • রুম ১০১</div>
                    </td>
                    <td className="px-4 py-3 text-slate-400 font-mono">-</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-indigo-800">সপ্তম শ্রেণি (ক)</div>
                      <div className="text-[10px] text-slate-500">কম্পিউটার • রুম ২০২</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-indigo-800">অষ্টম শ্রেণি (ক)</div>
                      <div className="text-[10px] text-slate-500">বিজ্ঞান • রুম ২০৩</div>
                    </td>
                    <td className="px-4 py-3 text-slate-400 font-mono">-</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: EXAM ROUTINE */}
      {activeSection === 'exam_routine' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-indigo-700" />
                পরীক্ষার সময়সূচি ও পরিদর্শক দায়িত্ব (Exam Routine & Invigilation)
              </h2>
              <p className="text-xs text-slate-500">
                টার্মিনাল পরীক্ষার সময়সূচি ও হল পরিদর্শনের তালিকা
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              প্রিন্ট
            </button>
          </div>

          <div className="space-y-3">
            {exams.map((ex) => (
              <div key={ex.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-sm text-slate-900">{ex.nameBangla}</div>
                  <div className="text-[11px] text-slate-500">
                    সময়কাল: {ex.startDate} হতে {ex.endDate}
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full font-bold text-[10px]">
                    হল পরিদর্শক দায়িত্ব অর্পিত
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: MARKS ENTRY (Only if Authorized) */}
      {activeSection === 'marks_entry' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-indigo-700" />
                পরীক্ষার বিষয়ভিত্তিক নম্বর এন্ট্রি (Marks Entry)
              </h2>
              <p className="text-xs text-slate-500">
                {myTeacher.permissions?.canInputMarks
                  ? 'সৃজনশীল (CQ), বহুনির্বাচনি (MCQ) এবং ব্যবহারিক নম্বর প্রদান করুন'
                  : 'নম্বর এন্ট্রি অনুমতি যাচাই'}
              </p>
            </div>

            {myTeacher.permissions?.canInputMarks && (
              <div className="flex items-center gap-2">
                <select
                  value={marksExamId}
                  onChange={(e) => setMarksExamId(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                >
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.nameBangla}
                    </option>
                  ))}
                </select>

                <select
                  value={marksClassId}
                  onChange={(e) => setMarksClassId(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                >
                  {myAssignedClasses.map((ac) => (
                    <option key={ac.classId} value={ac.classId}>
                      {classes.find((c) => c.id === ac.classId)?.nameBangla} ({ac.section})
                    </option>
                  ))}
                </select>

                <button
                  onClick={handleSaveMarks}
                  className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  সংরক্ষণ করুন
                </button>
              </div>
            )}
          </div>

          {!myTeacher.permissions?.canInputMarks ? (
            <div className="p-6 bg-amber-50 rounded-xl border border-amber-200 text-center space-y-2">
              <Lock className="w-8 h-8 text-amber-600 mx-auto" />
              <h3 className="font-bold text-sm text-amber-900">নম্বর এন্ট্রি অনুমতি স্থগিত</h3>
              <p className="text-xs text-amber-800 max-w-md mx-auto">
                প্রধান শিক্ষক কর্তৃক আপনার শিক্ষক অ্যাকাউন্টে পরীক্ষার নম্বর ইনপুট করার অনুমতি বর্তমানে স্থগিত রাখা হয়েছে। প্রয়োজন হলে প্রধান শিক্ষকের সাথে যোগাযোগ করুন।
              </p>
            </div>
          ) : (
            <>
              {marksSaveMessage && (
                <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  {marksSaveMessage}
                </div>
              )}

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                    <tr>
                      <th className="px-4 py-3">রোল</th>
                      <th className="px-4 py-3">শিক্ষার্থীর নাম</th>
                      <th className="px-4 py-3 text-center">CQ (লিখিত)</th>
                      <th className="px-4 py-3 text-center">MCQ (নৈর্ব্যক্তিক)</th>
                      <th className="px-4 py-3 text-center">ব্যবহারিক</th>
                      <th className="px-4 py-3 text-center">মোট নম্বর</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students
                      .filter((s) => s.classId === marksClassId)
                      .slice(0, 15)
                      .map((std) => {
                        const m = marksMap[std.id] || { cq: 45, mcq: 22, practical: 20 };
                        const total = (m.cq || 0) + (m.mcq || 0) + (m.practical || 0);

                        return (
                          <tr key={std.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-mono font-black text-slate-800">{std.rollNo}</td>
                            <td className="px-4 py-3 font-bold text-slate-900">{std.nameBangla}</td>
                            <td className="px-4 py-3 text-center">
                              <input
                                type="number"
                                defaultValue={m.cq}
                                onChange={(e) =>
                                  setMarksMap({
                                    ...marksMap,
                                    [std.id]: { ...m, cq: parseInt(e.target.value) || 0 },
                                  })
                                }
                                className="w-16 px-2 py-1 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-center"
                              />
                            </td>
                            <td className="px-4 py-3 text-center">
                              <input
                                type="number"
                                defaultValue={m.mcq}
                                onChange={(e) =>
                                  setMarksMap({
                                    ...marksMap,
                                    [std.id]: { ...m, mcq: parseInt(e.target.value) || 0 },
                                  })
                                }
                                className="w-16 px-2 py-1 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-center"
                              />
                            </td>
                            <td className="px-4 py-3 text-center">
                              <input
                                type="number"
                                defaultValue={m.practical}
                                onChange={(e) =>
                                  setMarksMap({
                                    ...marksMap,
                                    [std.id]: { ...m, practical: parseInt(e.target.value) || 0 },
                                  })
                                }
                                className="w-16 px-2 py-1 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-center"
                              />
                            </td>
                            <td className="px-4 py-3 text-center font-mono font-bold text-indigo-900">{total}</td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* SECTION: STUDENT RESULTS (Only Assigned Classes) */}
      {activeSection === 'student_results' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-indigo-700" />
                বরাদ্দকৃত শ্রেণির শিক্ষার্থী ফলাফল (Student Results)
              </h2>
              <p className="text-xs text-slate-500">
                আপনার বরাদ্দকৃত ক্লাসের ছাত্রছাত্রীদের পরীক্ষার গ্রেড ও জিপিএ বিবরণী
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              প্রিন্ট রেজাল্ট
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">রোল</th>
                  <th className="px-4 py-3">শিক্ষার্থীর নাম</th>
                  <th className="px-4 py-3">শ্রেণি</th>
                  <th className="px-4 py-3 text-center">মোট প্রাপ্ত নম্বর</th>
                  <th className="px-4 py-3 text-center">জিপিএ (GPA)</th>
                  <th className="px-4 py-3 text-center">গ্রেড</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myAssignedStudents.slice(0, 25).map((std, idx) => {
                  const gpa = idx % 3 === 0 ? 5.0 : idx % 2 === 0 ? 4.8 : 4.5;
                  const total = 420 + (idx * 5) % 80;
                  return (
                    <tr key={std.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-black text-slate-800">{std.rollNo}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{std.nameBangla}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {classes.find((c) => c.id === std.classId)?.nameBangla} ({std.section})
                      </td>
                      <td className="px-4 py-3 text-center font-mono font-bold text-slate-800">{total}</td>
                      <td className="px-4 py-3 text-center font-mono font-black text-emerald-700">{gpa.toFixed(2)}</td>
                      <td className="px-4 py-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {gpa === 5.0 ? 'A+' : 'A'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: CHAPTER SUGGESTIONS */}
      {activeSection === 'chapter_suggestions' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-700" />
                পাঠ্যবইয়ের অধ্যায়ভিত্তিক সাজেশন ব্যাংক (Chapter Suggestions)
              </h2>
              <p className="text-xs text-slate-500">
                আপনার পাঠদানের বিষয়সমূহের গুরুত্বপূর্ণ অধ্যায় ও পরীক্ষার প্রস্তুতিমূলক নোট
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <span className="text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                অধ্যায় ১: তথ্য ও যোগাযোগ প্রযুক্তি পরিচিতি
              </span>
              <h3 className="font-bold text-sm text-slate-900">ষষ্ঠ শ্রেণি - তথ্য ও যোগাযোগ প্রযুক্তি</h3>
              <p className="text-xs text-slate-600">
                গুরুত্বপূর্ণ বিষয়: আইসিটি যন্ত্রপাতির ব্যবহার, সফটওয়্যার ও হার্ডওয়্যার পার্থক্য, তথ্য সংরক্ষণের নিরাপদ উপায়।
              </p>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <span className="text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                অধ্যায় ৩: উদ্ভিদের অভ্যন্তরীণ গঠন ও সালোকসংশ্লেষণ
              </span>
              <h3 className="font-bold text-sm text-slate-900">অষ্টম শ্রেণি - সাধারণ বিজ্ঞান</h3>
              <p className="text-xs text-slate-600">
                গুরুত্বপূর্ণ বিষয়: উদ্ভিদের খাদ্য তৈরি প্রক্রিয়া, ক্লোরোফিলের ভূমিকা, আলোক ও অন্ধকার পর্যায়।
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: QUESTION PAPER GENERATOR */}
      {activeSection === 'question_generator' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Printer className="w-5 h-5 text-indigo-700" />
                প্রশ্নপত্র জেনারেটর (Question Paper Generator)
              </h2>
              <p className="text-xs text-slate-500">
                A4 স্ট্যান্ডার্ড অথবা Half-A4 প্রিন্টযোগ্য প্রাতিষ্ঠানিক প্রশ্নপত্র তৈরি করুন
              </p>
            </div>
            <button
              onClick={() => setActiveTab && setActiveTab('question_generator')}
              className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              প্রশ্নপত্র এডিটর খুলুন
            </button>
          </div>

          <div className="p-5 bg-indigo-50/50 rounded-xl border border-indigo-200 space-y-3">
            <h3 className="font-bold text-sm text-indigo-950">প্রশ্নপত্র তৈরির সুবিধা:</h3>
            <ul className="list-disc list-inside text-xs text-indigo-900 space-y-1">
              <li>অফিসিয়াল স্কুল লোগো, কোড ও হেডার সমৃদ্ধ প্রশ্নপত্র</li>
              <li>A4 পূর্ণ পৃষ্ঠা এবং পাতা সাশ্রয়ী Half-A4 (২ কলাম) প্রিন্ট লেআউট</li>
              <li>সৃজনশীল প্রশ্ন (ক, খ, গ, ঘ) এবং বহুনির্বাচনি (MCQ) অপশন সুবিধা</li>
              <li>ইংরেজি বিষয়ের জন্য ৬-ফর্ম ভার্ব রূপান্তর টেবিল অন্তর্ভুক্তি</li>
            </ul>
          </div>
        </div>
      )}

      {/* SECTION: LEAVE APPLICATION */}
      {activeSection === 'leave_application' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6 max-w-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-700" />
                ছুটির আবেদন (Teacher Leave Application)
              </h2>
              <p className="text-xs text-slate-500">
                প্রধান শিক্ষকের অনুমোদনের জন্য অনলাইন ছুটির আবেদন জমা দিন
              </p>
            </div>
          </div>

          {leaveSubmitSuccess && (
            <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              আপনার ছুটির আবেদনটি সফলভাবে প্রধান শিক্ষকের নিকট দাখিল করা হয়েছে!
            </div>
          )}

          <form onSubmit={handleApplyLeave} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-700 font-bold mb-1">ছুটির ধরন:</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
              >
                <option value="casual">নৈমিত্তিক ছুটি (Casual Leave)</option>
                <option value="sick">অসুস্থতাজনিত ছুটি (Medical/Sick)</option>
                <option value="emergency">জরুরি পারিবারিক ছুটি (Emergency)</option>
                <option value="other">অন্যান্য</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">শুরুর তারিখ:</label>
                <input
                  type="date"
                  value={leaveStart}
                  onChange={(e) => setLeaveStart(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-bold mb-1">শেষের তারিখ:</label>
                <input
                  type="date"
                  value={leaveEnd}
                  onChange={(e) => setLeaveEnd(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">ছুটির বিস্তারিত কারণ:</label>
              <textarea
                rows={3}
                required
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="ছুটির যৌক্তিক কারণ ব্যাখ্যা করুন..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2 shadow-sm"
            >
              <Send className="w-4 h-4" />
              আবেদন জমা দিন
            </button>
          </form>

          {/* Past Leave Applications */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700">
              পূর্ববর্তী ছুটির আবেদনের ইতিহাস
            </h3>
            {leaveHistory.map((item) => (
              <div key={item.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">{item.startDate} হতে {item.endDate} ({item.totalDays} দিন)</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    item.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {item.status === 'approved' ? 'অনুমোদিত' : 'অপেক্ষমাণ'}
                  </span>
                </div>
                <p className="text-slate-600">{item.reason}</p>
                {item.reviewRemarks && (
                  <div className="text-[11px] text-emerald-800 font-medium pt-1">
                    মন্তব্য: "{item.reviewRemarks}" ({item.reviewedBy})
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: NOTICES */}
      {activeSection === 'notices' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-5 h-5 text-indigo-700" />
                বিদ্যালয়ের অফিসিয়াল নোটিশ বোর্ড (School Notices)
              </h2>
              <p className="text-xs text-slate-500">
                প্রধান শিক্ষক ও একাডেমিক কাউন্সিলের সর্বশেষ নির্দেশনা ও নোটিশ
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {notices.map((n) => (
              <div key={n.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-slate-900">
                    {language === 'bn' ? n.titleBangla : n.titleEnglish}
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">{n.date}</span>
                </div>
                <p className="text-slate-700 leading-relaxed">
                  {language === 'bn' ? n.contentBangla : n.contentEnglish}
                </p>
                <div className="text-[10px] text-slate-400 font-semibold">প্রকাশনায়: প্রধান শিক্ষক মহোদয়ের কার্যালয়</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. LOGOUT / SWITCH ROLE FOOTER ACTION */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <UserCheck className="w-4 h-4 text-indigo-700" />
          <span>লগইন একাউন্ট: <strong>{myTeacher.nameBangla}</strong> ({myTeacher.employeeId})</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentRole('headteacher')}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            প্রধান শিক্ষক ভিউতে সুইচ করুন
          </button>
          <button
            onClick={() => {
              if (confirm('আপনি কি শিক্ষক সেশন থেকে লগআউট করতে চান?')) {
                logoutUser();
              }
            }}
            className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
          >
            <LogOut className="w-4 h-4" />
            লগআউট (Logout)
          </button>
        </div>
      </div>
    </div>
  );
};
