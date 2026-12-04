import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ActiveTab } from '../components/Navigation';
import { LeaveApplication, Teacher } from '../types';
import {
  formatTime12HourLocalized,
  getDhakaNow,
  getWeekdayName,
  localizeDigits,
  calculateDistanceMeters,
  SCHOOL_COORDINATES,
  formatDurationMinutes,
} from '../utils/dateUtils';
import {
  getClassNameLocalized,
  getDesignationLocalized,
  getSectionNameLocalized,
  localizeServerMessage,
} from '../data/translations';
import { UserAvatar } from '../components/common/UserAvatar';
import { ProfilePhotoEditorModal } from '../components/common/ProfilePhotoEditorModal';
import { DashboardNoticeSlider } from '../components/dashboard/DashboardNoticeSlider';
import { ExamRoutineTeacherCopy } from '../components/routines/ExamRoutineTeacherCopy';
import { ExamRoutineStudentCopy } from '../components/routines/ExamRoutineStudentCopy';
import {
  LeaveApplicationFormCard,
  ApplicantLeaveHistoryList,
} from '../components/leave/LeaveManagementWidgets';
import {
  HomeLeaveSummaryCard,
  HomeLeaveQuickModal,
} from '../components/leave/HomeLeaveQuickModal';
import {
  Users,
  CalendarCheck,
  Clock,
  UserCheck,
  BookOpen,
  CalendarDays,
  Award,
  FileText,
  Bell,
  LogOut,
  CheckCircle2,
  Printer,
  Sparkles,
  ArrowRight,
  Send,
  Lock,
  Edit,
  Camera,
  QrCode,
  Layers,
  MapPin,
  AlertTriangle,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { NoticePermissionRequest } from '../components/notices/NoticePermissionPage';

interface TeacherDashboardScreenProps {
  setActiveTab?: (tab: ActiveTab) => void;
  onOpenNoticePermission?: (req: NoticePermissionRequest) => void;
  onOpenNoticeDetail?: (noticeId: string) => void;
}

export const TeacherDashboardScreen: React.FC<TeacherDashboardScreenProps> = ({
  setActiveTab,
  onOpenNoticePermission,
  onOpenNoticeDetail,
}) => {
  const {
    activeStudentsList,
    classes,
    teachers,
    studentAttendance,
    teacherAttendance,
    teacherCheckIn,
    teacherCheckOut,
    saveStudentAttendance,
    exams,
    results,
    saveSubjectMarksForClass,
    classRoutines,
    getSubjectsForClassAndExam,
    subjects,
    serverDashboardSummary,
    notices,
    leaveApplications,
    currentRole,
    currentUser,
    activeTeacherId,
    schoolInfo,
    schedule,
    campusConfig,
    language,
    logoutUser,
    updateTeacher,
    uploadTeacherPhoto,
    deleteTeacherPhoto,
    teacherPhotos,
    pickLang,
    formatDateLoc,
    formatNumLoc,
  } = useSchool();

  const isBn = language === 'bn';
  const cleanUserMobile = (currentUser?.mobile || '').replace(/[^0-9]/g, '');
  const matchedTeacher: Teacher | undefined =
    teachers.find(
      (tch) =>
        (currentUser?.userId && tch.id === currentUser.userId) ||
        (cleanUserMobile && tch.mobile.replace(/[^0-9]/g, '') === cleanUserMobile)
    ) ||
    (currentUser && (currentUser.role === 'teacher' || currentUser.role === 'assistant_headteacher')
      ? {
          id: currentUser.userId,
          employeeId: currentUser.userId.toUpperCase().slice(0, 12),
          nameBangla: currentUser.name,
          nameEnglish: currentUser.name,
          designation:
            currentUser.role === 'assistant_headteacher'
              ? 'Assistant Headteacher'
              : 'Assistant Teacher',
          mobile: currentUser.mobile,
          email: currentUser.email || '',
          qualification: '',
          qualifications: '',
          joiningDate: new Date().toISOString().split('T')[0],
          role: currentUser.role,
          assignedClasses: [],
          status: 'active',
          permissions: {
            canMarkAttendance: true,
            canInputMarks: true,
            canCollectFees: false,
            canManageSchedule: false,
          },
          basicSalary: 0,
          houseRent: 0,
          medicalAllowance: 0,
          otherAllowance: 0,
          deductions: 0,
        }
      : undefined);

  const myTeacher =
    matchedTeacher ||
    teachers.find((tch) => tch.id === activeTeacherId) ||
    teachers.find((tch) => tch.id === 't-4') ||
    teachers[0];

  const [isPhotoEditorOpen, setIsPhotoEditorOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);

  const myTeacherLeaveApplications = (leaveApplications || []).filter(
    (l) =>
      l.applicantType === 'teacher' &&
      (l.applicantId === myTeacher.id ||
        l.applicantId === myTeacher.employeeId ||
        (currentUser?.userId && l.applicantId === currentUser.userId))
  );
  const myTeacherPendingLeaves = myTeacherLeaveApplications.filter((l) => l.status === 'pending').length;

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
    | 'leave_application'
    | 'notices'
  >('overview');

  const today = getDhakaNow().dateISO;
  const currentMonthPrefix = today.slice(0, 7);

  // 1. Assigned Classes, Assigned Subjects & Scoped Active Students (NO school-wide or hardcoded fallback)
  const myAssignedClasses =
    serverDashboardSummary?.role === currentRole && serverDashboardSummary?.teacherScope?.assignedClasses
      ? serverDashboardSummary.teacherScope.assignedClasses
      : myTeacher.assignedClasses || [];

  const myAssignedSubjects = Array.from(
    new Set([
      ...(serverDashboardSummary?.role === currentRole && serverDashboardSummary?.teacherScope?.assignedSubjects
        ? serverDashboardSummary.teacherScope.assignedSubjects
        : []),
      ...myAssignedClasses.map((ac) => String(ac.subject || '').trim()).filter(Boolean),
      ...(myTeacher.subjectsTaught || []).map((s) => String(s || '').trim()).filter(Boolean),
    ])
  );

  const myAssignedStudents = activeStudentsList.filter((std) =>
    myAssignedClasses.some(
      (ac) =>
        ac.classId === std.classId &&
        (!ac.section || ac.section === 'all' || ac.section === std.section)
    )
  );
  const myAssignedStudentIds = new Set(myAssignedStudents.map((s) => s.id));
  const teacherScope =
    serverDashboardSummary?.role === currentRole ? serverDashboardSummary?.teacherScope : undefined;
  const scopedAssignedStudentCount =
    teacherScope &&
    (teacherScope.assignedStudentsCount > 0 || myAssignedStudents.length === 0)
      ? teacherScope.assignedStudentsCount
      : myAssignedStudents.length;

  // 2. Today's Student Attendance (strictly scoped to assigned classes)
  const todayAssignedStudentAtt = studentAttendance.filter(
    (r) => r.date === today && myAssignedStudentIds.has(r.studentId)
  );
  const localAssignedPresent = todayAssignedStudentAtt.filter(
    (r) => r.status === 'present' || r.status === 'late'
  ).length;
  const localAssignedAbsent = todayAssignedStudentAtt.filter((r) => r.status === 'absent').length;
  const presentStudents =
    teacherScope && (teacherScope.presentAssignedToday > 0 || localAssignedPresent === 0)
      ? teacherScope.presentAssignedToday
      : localAssignedPresent;
  const absentStudents =
    teacherScope && (teacherScope.absentAssignedToday > 0 || localAssignedAbsent === 0)
      ? teacherScope.absentAssignedToday
      : localAssignedAbsent;
  const attPercent =
    scopedAssignedStudentCount > 0 ? Math.round((presentStudents / scopedAssignedStudentCount) * 100) : 0;

  // 4. Teacher's Own Attendance Today & Monthly Metrics (from real DB records)
  const myCheckInToday = teacherAttendance.find((r) => r.date === today && r.teacherId === myTeacher.id);
  const isCheckedIn = Boolean(myCheckInToday && myCheckInToday.checkInTime);
  const isCheckedOut = Boolean(myCheckInToday && myCheckInToday.checkOutTime);
  const isLate = myCheckInToday?.status === 'late';
  const durationHours = myCheckInToday?.durationHours ?? 0;

  const myMonthAttendanceRecords = teacherAttendance
    .filter((r) => r.teacherId === myTeacher.id && (r.date || '').startsWith(currentMonthPrefix))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const myMonthPresentDays = myMonthAttendanceRecords.filter(
    (r) => r.status === 'present' || r.status === 'late'
  ).length;
  const myMonthLateDays = myMonthAttendanceRecords.filter((r) => r.status === 'late').length;
  const myMonthTotalHours = Number(
    myMonthAttendanceRecords.reduce((sum, r) => sum + (Number(r.durationHours) || 0), 0).toFixed(1)
  );

  // Search & Filter
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');

  // Attendance Roll Call State (all school classes available for teacher roll call)
  const [rollCallClassId, setRollCallClassId] = useState<string>(
    classes[0]?.id || myAssignedClasses[0]?.classId || 'play'
  );
  const [rollCallSection, setRollCallSection] = useState<string>(myAssignedClasses[0]?.section || 'A');
  const rollCallStudents = rollCallClassId
    ? activeStudentsList.filter((s) => s.classId === rollCallClassId && (s.section || 'A') === rollCallSection)
    : [];
  const [attendanceSheet, setAttendanceSheet] = useState<Record<string, 'present' | 'absent' | 'late'>>({});
  const [attendanceSavedMessage, setAttendanceSavedMessage] = useState<string | null>(null);
  const [attendanceIsError, setAttendanceIsError] = useState(false);

  // Live Campus 1000m GPS Geofence check
  const [geofenceState, setGeofenceState] = useState<{
    status: 'idle' | 'checking' | 'inside' | 'outside' | 'error';
    distanceMeters: number | null;
    errorMessage?: string | null;
  }>({ status: 'idle', distanceMeters: null, errorMessage: null });

  const checkCampusLocation = () => {
    if (!navigator.geolocation) {
      setGeofenceState({
        status: 'error',
        distanceMeters: null,
        errorMessage: pickLang(
          'আপনার ব্রাউজার বা ডিভাইসে জিপিএস লোকেশন সমর্থিত নয়।',
          'GPS location is not supported on your browser or device.'
        ),
      });
      return;
    }
    setGeofenceState((prev) => ({ ...prev, status: 'checking', errorMessage: null }));
    const maxRadius = campusConfig?.radiusMeters || 1000;
    const campusLat = campusConfig?.latitude || SCHOOL_COORDINATES.latitude;
    const campusLng = campusConfig?.longitude || SCHOOL_COORDINATES.longitude;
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
          errorMessage: null,
        });
      },
      (err) => {
        const msg =
          err.code === 1
            ? pickLang(
                'লোকেশন অনুমতি বাতিল করা হয়েছে। অনুগ্রহ করে জিপিএস অনুমতি চালু করুন।',
                'Location permission denied. Please enable location access.'
              )
            : err.code === 3
            ? pickLang(
                'জিপিএস লোকেশন নিতে সময়সীমা শেষ হয়েছে। পুনরায় চেষ্টা করুন।',
                'GPS request timed out. Please retry.'
              )
            : pickLang(
                'জিপিএস লোকেশন পাওয়া যায়নি। অনুগ্রহ করে লোকেশন সেবা চালু করুন।',
                'GPS location unavailable. Please enable location services.'
              );
        setGeofenceState({ status: 'error', distanceMeters: null, errorMessage: msg });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    checkCampusLocation();
  }, [campusConfig]);

  const allowedBypassRoles = campusConfig?.bypassAllowedRoles || ['headteacher', 'admin'];
  const roleCanBypassGps =
    campusConfig?.officialBypassEnabled !== false &&
    allowedBypassRoles.includes(currentRole as any);
  const isPresentActionAllowed =
    campusConfig?.gpsEnabled === false ||
    (geofenceState.status !== 'outside' && geofenceState.status !== 'error') ||
    roleCanBypassGps;

  // Marks Entry State (driven by real subjects for the selected assigned class & exam)
  const [marksExamId, setMarksExamId] = useState<string>(exams[0]?.id || 'exam-2026-term1');
  const [marksClassId, setMarksClassId] = useState<string>(myAssignedClasses[0]?.classId || '');
  const marksAvailableSubjects = getSubjectsForClassAndExam(marksClassId, marksExamId);
  const [marksSubjectId, setMarksSubjectId] = useState<string>(
    () => getSubjectsForClassAndExam(myAssignedClasses[0]?.classId || '', exams[0]?.id || 'exam-2026-term1')[0]?.id || ''
  );
  const effectiveMarksSubjectId =
    marksAvailableSubjects.find((s) => s.id === marksSubjectId)?.id || marksAvailableSubjects[0]?.id || '';
  const [marksMap, setMarksMap] = useState<Record<string, { cq?: number; mcq?: number; practical?: number }>>({});
  const [marksSaveMessage, setMarksSaveMessage] = useState<string | null>(null);

  // Leave Applications State synced with SchoolContext
  const leaveHistory: LeaveApplication[] = (leaveApplications || []).filter(
    (l) => l.applicantType === 'teacher' && (l.applicantId === myTeacher.id || l.applicantId === myTeacher.employeeId)
  );
  const approvedLeaveDays = leaveHistory
    .filter((l) => l.status === 'approved')
    .reduce((sum, l) => sum + (Number(l.totalDays) || 1), 0);

  const teacherDisplayName = pickLang(myTeacher.nameBangla, myTeacher.nameEnglish || myTeacher.nameBangla);
  const schoolDisplayName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);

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

  const handleSaveAttendance = async () => {
    const records = rollCallStudents.map((std) => ({
      studentId: std.id,
      rollNo: std.rollNo,
      status: (attendanceSheet[std.id] || 'present') as 'present' | 'absent' | 'late' | 'excused',
    }));

    const hasPresentOrLate = records.some((r) => r.status === 'present' || r.status === 'late');
    if (hasPresentOrLate && !isPresentActionAllowed) {
      const radiusLabel = campusConfig?.radiusMeters || 1000;
      setAttendanceIsError(true);
      setAttendanceSavedMessage(
        pickLang(
          `সতর্কতা: আপনি স্কুল ক্যাম্পাসের ${localizeDigits(radiusLabel, 'bn')} মিটার সীমানার বাইরে অবস্থান করছেন।`,
          `Warning: You are outside the ${radiusLabel}m school campus boundary.`
        )
      );
      setTimeout(() => setAttendanceSavedMessage(null), 4500);
      return;
    }

    setAttendanceIsError(false);
    setAttendanceSavedMessage(
      pickLang('আজকের উপস্থিতি সফলভাবে সংরক্ষিত হয়েছে!', "Today's attendance saved successfully!")
    );
    const syncRes = await saveStudentAttendance(
      today,
      rollCallClassId,
      rollCallSection,
      records,
      pickLang(`${myTeacher.nameBangla} কর্তৃক রোল কল`, `Roll call by ${myTeacher.nameEnglish || myTeacher.nameBangla}`)
    );
    if (syncRes?.smsDeliverySummary?.triggered && syncRes.smsDeliverySummary.sentCount > 0) {
      setAttendanceSavedMessage(
        pickLang(
          `আজকের উপস্থিতি সংরক্ষিত হয়েছে · ${formatNumLoc(syncRes.smsDeliverySummary.sentCount)} জন অভিভাবককে অনুপস্থিতি SMS পাঠানো হয়েছে!`,
          `Today's attendance saved · Automated absent SMS sent to ${syncRes.smsDeliverySummary.sentCount} guardian(s)!`
        )
      );
    }
    setTimeout(() => setAttendanceSavedMessage(null), 4000);
  };

  const handleSaveMarks = () => {
    if (!marksClassId || !effectiveMarksSubjectId) {
      setMarksSaveMessage(pickLang('শ্রেণি ও বিষয় নির্বাচন করুন।', 'Please select an assigned class and subject.'));
      setTimeout(() => setMarksSaveMessage(null), 3000);
      return;
    }
    const res = saveSubjectMarksForClass(marksExamId, marksClassId, schoolInfo.currentSession || '2026', effectiveMarksSubjectId, marksMap);
    setMarksSaveMessage(localizeServerMessage(res.message, language));
    setTimeout(() => setMarksSaveMessage(null), 3000);
  };

  const weekdaysOrder = [6, 0, 1, 2, 3, 4]; // Saturday to Thursday

  return (
    <div className="space-y-6 font-['Hind_Siliguri',sans-serif]">
      {/* 1. TEACHER WELCOME BANNER & ACTIVE IDENTITY */}
      <div className="bg-gradient-to-r from-blue-950 via-indigo-900 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-md border border-indigo-700/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <UserAvatar
            type="teacher"
            id={myTeacher.id}
            name={teacherDisplayName}
            size="xl"
            showEditBadge={true}
            onEditClick={() => setIsPhotoEditorOpen(true)}
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase tracking-wider">
                {currentRole === 'assistant_headteacher'
                  ? pickLang('সহকারী প্রধান শিক্ষক ড্যাশবোর্ড', 'Assistant Headteacher Dashboard')
                  : pickLang('শিক্ষক ড্যাশবোর্ড', 'Teacher Dashboard')}
              </span>
              <span className="text-xs text-indigo-200 font-mono font-bold">
                {pickLang('আইডি:', 'ID:')} {myTeacher.employeeId}
              </span>
              <span className="text-xs text-indigo-300">
                {schoolDisplayName}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              {pickLang('স্বাগতম,', 'Welcome,')} {teacherDisplayName}
            </h1>
            <p className="text-xs text-indigo-200 mt-0.5 font-medium">
              {getDesignationLocalized(myTeacher.designation, language)}
              {(myTeacher.qualifications?.trim() || myTeacher.qualification?.trim())
                ? ` • ${myTeacher.qualifications?.trim() || myTeacher.qualification?.trim()}`
                : ''}{' '}
              • {myTeacher.mobile}
            </p>
          </div>
        </div>

        {/* Verified Authenticated Teacher Identity Badge */}
        <div className="bg-slate-900/80 backdrop-blur-sm border border-indigo-600/50 rounded-xl px-3.5 py-2 flex items-center gap-2.5 flex-shrink-0">
          <UserCheck className="w-4 h-4 text-amber-300 flex-shrink-0" />
          <div className="text-xs">
            <span className="text-[10px] text-indigo-200 block uppercase font-bold">
              {currentRole === 'assistant_headteacher'
                ? pickLang('সহকারী প্রধান শিক্ষক', 'Assistant Headteacher')
                : pickLang('সহকারী শিক্ষক', 'Assistant Teacher')}
            </span>
            <span className="text-white font-bold">{myTeacher.employeeId}</span>
          </div>
        </div>
      </div>

      {/* 2. PRIMARY TEACHER DASHBOARD SUMMARY CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* CARD 1: Assigned Class Students */}
        <div
          onClick={() => setActiveSection('my_students')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {pickLang('১. বরাদ্দকৃত শ্রেণির শিক্ষার্থী', '1. Assigned Class Students')}
            </span>
            <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl group-hover:scale-105 transition-transform">
              <Users className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <div className="text-3xl font-black text-slate-900 font-mono tabular-nums">
              {formatNumLoc(scopedAssignedStudentCount)}
            </div>
            <span className="text-xs font-bold text-slate-500">
              {pickLang('জন শিক্ষার্থী', 'Students')}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-emerald-700 font-bold truncate">
              {formatNumLoc(myAssignedClasses.length)} {pickLang('টি শ্রেণি', 'Classes')} ·{' '}
              {formatNumLoc(myAssignedSubjects.length)} {pickLang('টি বিষয়', 'Subjects')}
            </span>
            <span className="text-slate-400 flex items-center gap-1 text-[11px] flex-shrink-0">
              {pickLang('তালিকা দেখুন', 'View List')} <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </span>
          </div>
        </div>

        {/* CARD 2: Today's Assigned Student Attendance */}
        <div
          onClick={() => setActiveSection('take_attendance')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {pickLang('২. আজকের হাজিরা (আমার শ্রেণি)', "2. Today's Attendance (My Classes)")}
            </span>
            <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl group-hover:scale-105 transition-transform">
              <CalendarCheck className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <div className="text-3xl font-black text-blue-900 font-mono tabular-nums">
              {formatNumLoc(attPercent)}%
            </div>
            <span className="text-xs font-bold text-slate-500">
              {pickLang('উপস্থিতি হার', 'Attendance Rate')}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-mono tabular-nums">
            <span className="text-emerald-700 font-semibold">
              {pickLang('উপস্থিত:', 'Present:')} {formatNumLoc(presentStudents)}
            </span>
            <span className="text-rose-600 font-semibold">
              {pickLang('অনুপস্থিত:', 'Absent:')} {formatNumLoc(absentStudents)}
            </span>
          </div>
        </div>

        {/* CARD 3: Teacher Attendance */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {pickLang('৩. আমার উপস্থিতি ও কর্মঘণ্টা', '3. My Attendance & Working Hours')}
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
                      {isLate
                        ? pickLang('উপস্থিত (বিলম্ব)', 'Present (Late)')
                        : pickLang('উপস্থিত (যথাসময়ে)', 'Present (On Time)')}
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {pickLang('আজকের চেক-ইন বাকি', 'Check-in Pending')}
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-600 mt-1.5 space-y-0.5">
                  <div>
                    {pickLang('ইন:', 'In:')}{' '}
                    <span className="font-mono font-bold text-slate-800">
                      {myCheckInToday?.checkInTime ? localizeDigits(myCheckInToday.checkInTime, language) : '--:--'}
                    </span>{' '}
                    • {pickLang('আউট:', 'Out:')}{' '}
                    <span className="font-mono font-bold text-slate-800">
                      {myCheckInToday?.checkOutTime
                        ? localizeDigits(myCheckInToday.checkOutTime, language)
                        : isCheckedIn
                        ? pickLang('কর্মরত...', 'Active...')
                        : '--:--'}
                    </span>
                  </div>
                  <div>
                    {pickLang('কর্মঘণ্টা:', 'Hours:')}{' '}
                    <span className="font-mono font-bold text-indigo-700">
                      {formatNumLoc(durationHours)} {pickLang('ঘণ্টা', 'hrs')}
                    </span>
                    {(myCheckInToday?.overtimeMinutes || 0) > 0 && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                        +{formatDurationMinutes(myCheckInToday?.overtimeMinutes || 0, language)} {pickLang('ওভারটাইম', 'OT')}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Attendance Actions */}
              <div className="flex flex-col sm:flex-row gap-1.5">
                <button
                  onClick={() => setActiveTab && setActiveTab('qr_attendance')}
                  className="px-3.5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center justify-center gap-1.5"
                  title={pickLang('স্কুলের কিউআর স্ক্যানার খুলুন', 'Open school QR scanner')}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>{pickLang('কিউআর স্ক্যান', 'QR Scan')}</span>
                </button>

                {!isCheckedIn ? (
                  <button
                    onClick={() => teacherCheckIn(myTeacher.id)}
                    className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    {pickLang('ইন-টাইম (চেক-ইন)', 'In-Time (Check In)')}
                  </button>
                ) : !isCheckedOut ? (
                  <button
                    onClick={() => teacherCheckOut(myTeacher.id)}
                    className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    {pickLang('আউট-টাইম (চেক-আউট)', 'Out-Time (Check Out)')}
                  </button>
                ) : (
                  <span className="text-[11px] text-emerald-800 font-bold bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                    {pickLang('দৈনিক দায়িত্ব সম্পন্ন', 'Daily Duty Completed')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
            {pickLang('স্কুল সময়:', 'School Hours:')}{' '}
            {formatTime12HourLocalized(schedule.openingTime, language)} - {formatTime12HourLocalized(schedule.teacherClosingTime || schedule.closingTime, language)}{' '}
            ({pickLang('লেট সময়সীমা:', 'Late Cutoff:')} {formatTime12HourLocalized(schedule.teacherLateCutoff, language)})
          </div>
        </div>

        {/* CARD 4: Leave Applications Quick Apply */}
        <HomeLeaveSummaryCard
          mode="apply"
          pendingCount={myTeacherPendingLeaves}
          totalCount={myTeacherLeaveApplications.length}
          onOpenModal={() => setIsLeaveModalOpen(true)}
          className="p-5"
        />
      </div>

      {/* 3. TEACHER DASHBOARD VERTICAL MENU BOX */}
      <VerticalMenuBox
        title={pickLang('শিক্ষক ড্যাশবোর্ড মেনু', 'Teacher Dashboard Menu')}
        subtitle={pickLang('যেকোনো সেকশনে ক্লিক করলে সরাসরি উক্ত পেজ খুলবে', 'Select any section to open its panel')}
        activeId={activeSection}
        items={[
          { id: 'overview', label: pickLang('সারসংক্ষেপ', 'Overview'), icon: Sparkles, onClick: () => setActiveSection('overview') },
          { id: 'my_profile', label: pickLang('আমার প্রোফাইল', 'My Profile'), icon: UserCheck, onClick: () => setActiveSection('my_profile') },
          { id: 'my_attendance', label: pickLang('আমার হাজিরা ও রিপোর্ট', 'My Attendance & Reports'), icon: Clock, onClick: () => setActiveSection('my_attendance') },
          { id: 'assigned_classes', label: pickLang('বরাদ্দকৃত শ্রেণি', 'Assigned Classes'), meta: formatNumLoc(myAssignedClasses.length), icon: Layers, onClick: () => setActiveSection('assigned_classes') },
          { id: 'my_students', label: pickLang('আমার শিক্ষার্থী তালিকা', 'My Students'), meta: formatNumLoc(myAssignedStudents.length), icon: Users, onClick: () => setActiveSection('my_students') },
          { id: 'take_attendance', label: pickLang('রোল কল ও হাজিরা', 'Roll Call & Attendance'), icon: CalendarCheck, onClick: () => setActiveSection('take_attendance') },
          { id: 'attendance_reports', label: pickLang('হাজিরা রিপোর্ট', 'Attendance Reports'), icon: FileText, onClick: () => setActiveSection('attendance_reports') },
          { id: 'class_routine', label: pickLang('আমার ক্লাস রুটিন', 'My Class Routine'), icon: CalendarDays, onClick: () => setActiveSection('class_routine') },
          { id: 'exam_routine', label: pickLang('পরীক্ষার সময়সূচি', 'Exam Routine'), icon: CalendarDays, onClick: () => setActiveSection('exam_routine') },
          { id: 'marks_entry', label: pickLang('নম্বর এন্ট্রি', 'Marks Entry'), icon: Edit, onClick: () => setActiveSection('marks_entry') },
          { id: 'student_results', label: pickLang('শিক্ষার্থী ফলাফল', 'Student Results'), icon: Award, onClick: () => setActiveSection('student_results') },
          { id: 'leave_application', label: pickLang('ছুটির আবেদন', 'Leave Application'), icon: Send, onClick: () => setActiveSection('leave_application') },
          { id: 'notices', label: pickLang('নোটিশ বোর্ড', 'Notice Board'), icon: Bell, onClick: () => setActiveSection('notices') },
        ]}
      />

      {/* 5. ACTIVE SECTION CONTENT */}

      {/* OVERVIEW SECTION */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          <DashboardNoticeSlider
            onOpenNotice={(nid) => (onOpenNoticeDetail ? onOpenNoticeDetail(nid) : setActiveTab?.('notice_board'))}
            onOpenNoticesPage={() => setActiveTab?.('notice_board')}
          />
          <VerticalMenuBox
            title={pickLang('শিক্ষকের দৈনন্দিন দ্রুত কার্যতালিকা', 'Teacher Daily Quick Actions')}
            items={[
              {
                id: 'quick_take_attendance',
                label: pickLang('শ্রেণি রোল কল', 'Class Roll Call'),
                subtitle: pickLang('আজকের হাজিরা গ্রহণ', "Take today's attendance"),
                icon: CalendarCheck,
                onClick: () => setActiveSection('take_attendance'),
              },
              {
                id: 'quick_class_routine',
                label: pickLang('আজকের ক্লাস রুটিন', "Today's Class Routine"),
                subtitle: pickLang('সময় ও রুম নম্বর', 'Time & room numbers'),
                icon: CalendarDays,
                onClick: () => setActiveSection('class_routine'),
              },
              {
                id: 'quick_marks_entry',
                label: pickLang('পরীক্ষার নম্বর এন্ট্রি', 'Exam Marks Entry'),
                subtitle: pickLang('সৃজনশীল, নৈর্ব্যক্তিক ও ব্যবহারিক', 'CQ, MCQ & Practical'),
                icon: Award,
                onClick: () => setActiveSection('marks_entry'),
              },
            ]}
          />

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-700" />
                  {pickLang('আমার বরাদ্দকৃত শ্রেণিসমূহ', 'My Assigned Classes')}
                </h3>
                <p className="text-xs text-slate-500">
                  {pickLang(
                    'আপনি এই শ্রেণিসমূহের পাঠদান ও হাজিরা পরিচালনার দায়িত্বে রয়েছেন',
                    'You are responsible for teaching and managing attendance for these classes'
                  )}
                </p>
              </div>
              <button
                onClick={() => setActiveSection('assigned_classes')}
                className="text-xs font-bold text-indigo-700 hover:text-indigo-800 flex items-center gap-1"
              >
                {pickLang('বিস্তারিত দেখুন →', 'View Details →')}
              </button>
            </div>

            {myAssignedSubjects.length > 0 && (
              <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <span className="font-bold text-slate-900">
                  {pickLang('বরাদ্দকৃত বিষয়সমূহ:', 'Assigned Subjects:')}{' '}
                </span>
                {myAssignedSubjects.join(' · ')}
              </div>
            )}

            {myAssignedClasses.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {pickLang('আপনার অ্যাকাউন্টে এখনও কোনো শ্রেণি বরাদ্দ করা হয়নি।', 'No classes assigned to your account yet.')}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {myAssignedClasses.map((ac, idx) => {
                  const classStudentCount = activeStudentsList.filter(
                    (s) => s.classId === ac.classId && (!ac.section || ac.section === 'all' || s.section === ac.section)
                  ).length;

                  return (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-indigo-400 transition shadow-sm space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                          {pickLang('শাখা', 'Section')} {getSectionNameLocalized(ac.section, language)}
                        </span>
                        <span className="text-xs font-bold text-slate-500 font-mono tabular-nums">
                          {formatNumLoc(classStudentCount)} {pickLang('জন শিক্ষার্থী', 'Students')}
                        </span>
                      </div>
                      <div className="font-bold text-sm text-slate-900">
                        {getClassNameLocalized(ac.classId, language)}
                      </div>
                      <div className="text-xs font-semibold text-indigo-700">
                        {pickLang('বিষয়:', 'Subject:')} {ac.subject}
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
                        {pickLang('হাজিরা গ্রহণ করুন', 'Take Attendance')}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION: MY PROFILE */}
      {activeSection === 'my_profile' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6 max-w-3xl">
          <div className="flex items-start justify-between flex-wrap gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-4">
              <UserAvatar
                type="teacher"
                id={myTeacher.id}
                name={teacherDisplayName}
                size="2xl"
                showEditBadge={true}
                onEditClick={() => setIsPhotoEditorOpen(true)}
              />
              <div>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                  {myTeacher.employeeId}
                </span>
                <h2 className="text-xl font-black text-slate-900 mt-1">{myTeacher.nameBangla}</h2>
                <p className="text-xs text-slate-600">{myTeacher.nameEnglish}</p>
                <div className="text-xs font-bold text-indigo-700 mt-0.5">
                  {getDesignationLocalized(myTeacher.designation, language)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setIsPhotoEditorOpen(true)}
                className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
              >
                <Camera className="w-3.5 h-3.5" />
                {pickLang('ছবি পরিবর্তন / ক্রপ', 'Change / Crop Photo')}
              </button>
              <button
                onClick={() => setActiveTab?.('profile_management')}
                className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
              >
                <Edit className="w-3.5 h-3.5" />
                {pickLang('প্রোফাইল সম্পাদনা ও নথি ভল্ট', 'Edit Profile & Document Vault')}
              </button>
              <button
                onClick={() => window.print()}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                {pickLang('প্রিন্ট', 'Print')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1">
              <span className="text-slate-500 font-medium">{pickLang('শিক্ষাগত যোগ্যতা:', 'Academic Qualifications:')}</span>
              <div className="font-bold text-slate-900">
                {myTeacher.qualifications?.trim() || myTeacher.qualification?.trim() || pickLang('উল্লেখ করা হয়নি', 'Not specified')}
              </div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1">
              <span className="text-slate-500 font-medium">{pickLang('যোগদানের তারিখ:', 'Joining Date:')}</span>
              <div className="font-bold text-slate-900 font-mono">
                {formatDateLoc(myTeacher.joiningDate || '2024-01-01')}
              </div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1">
              <span className="text-slate-500 font-medium">{pickLang('মোবাইল নম্বর:', 'Mobile Number:')}</span>
              <div className="font-bold font-mono text-slate-900">{myTeacher.mobile}</div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1">
              <span className="text-slate-500 font-medium">{pickLang('ইমেইল ঠিকানা:', 'Email Address:')}</span>
              <div className="font-bold text-slate-900">{myTeacher.email || 'info@ccs.edu.bd'}</div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1 sm:col-span-2">
              <span className="text-slate-500 font-medium">{pickLang('পাঠদানের বিষয়সমূহ:', 'Subjects Taught:')}</span>
              <div className="font-bold text-slate-900">
                {myTeacher.subjectsTaught?.join(', ') || pickLang('সাধারণ পাঠদান', 'General Teaching')}
              </div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl space-y-1 sm:col-span-2">
              <span className="text-slate-500 font-medium">{pickLang('সংক্ষিপ্ত পরিচিতি:', 'Short Biography:')}</span>
              <div className="text-slate-700 leading-relaxed">
                {myTeacher.publicBio || pickLang('নিয়মিত পাঠদান ও শিক্ষাদানে নিষ্ঠাবান।', 'Dedicated to regular teaching and academic excellence.')}
              </div>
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
                {pickLang('আমার হাজিরা ও মাসিক উপস্থিতি রেকর্ড', 'My Attendance & Monthly Log')}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang('চলতি মাসের দৈনিক চেক-ইন, চেক-আউট ও কর্মঘণ্টা হিসেব', 'Daily check-in, check-out, and working hours for the current month')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab && setActiveTab('qr_attendance')}
                className="px-3.5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-1.5"
              >
                <QrCode className="w-4 h-4" />
                <span>{pickLang('কিউআর স্ক্যানার', 'QR Scanner')}</span>
              </button>

              {!isCheckedIn ? (
                <button
                  onClick={() => teacherCheckIn(myTeacher.id)}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  {pickLang('ইন-টাইম (চেক-ইন)', 'In-Time (Check In)')}
                </button>
              ) : !isCheckedOut ? (
                <button
                  onClick={() => teacherCheckOut(myTeacher.id)}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  {pickLang('আউট-টাইম (চেক-আউট)', 'Out-Time (Check Out)')}
                </button>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
              <div className="text-xs font-bold text-emerald-800">{pickLang('উপস্থিত দিন', 'Present Days')}</div>
              <div className="text-2xl font-black font-mono text-emerald-950 mt-1">
                {formatNumLoc(myMonthPresentDays)} {pickLang('দিন', 'Days')}
              </div>
            </div>
            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
              <div className="text-xs font-bold text-amber-800">{pickLang('বিলম্ব', 'Late')}</div>
              <div className="text-2xl font-black font-mono text-amber-950 mt-1">
                {formatNumLoc(myMonthLateDays)} {pickLang('দিন', 'Days')}
              </div>
            </div>
            <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
              <div className="text-xs font-bold text-blue-800">{pickLang('অনুমোদিত ছুটি', 'Approved Leave')}</div>
              <div className="text-2xl font-black font-mono text-blue-950 mt-1">
                {formatNumLoc(approvedLeaveDays)} {pickLang('দিন', 'Days')}
              </div>
            </div>
            <div className="p-4 bg-purple-50 rounded-xl border border-purple-200">
              <div className="text-xs font-bold text-purple-800">{pickLang('মোট কর্মঘণ্টা', 'Total Hours')}</div>
              <div className="text-2xl font-black font-mono text-purple-950 mt-1">
                {formatNumLoc(myMonthTotalHours)} {pickLang('ঘণ্টা', 'Hrs')}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">{pickLang('তারিখ', 'Date')}</th>
                  <th className="px-4 py-3">{pickLang('ইন সময়', 'Check In')}</th>
                  <th className="px-4 py-3">{pickLang('আউট সময়', 'Check Out')}</th>
                  <th className="px-4 py-3">{pickLang('কর্মঘণ্টা', 'Working Hours')}</th>
                  <th className="px-4 py-3 text-center">{pickLang('হাজিরা স্ট্যাটাস', 'Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myMonthAttendanceRecords.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                      {pickLang('চলতি মাসে এখনও কোনো হাজিরা রেকর্ড সংরক্ষিত হয়নি।', 'No attendance records saved yet for this month.')}
                    </td>
                  </tr>
                ) : (
                  myMonthAttendanceRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-slate-800">
                        {formatDateLoc(rec.date)}
                        {rec.date === today ? ` (${pickLang('আজকে', 'Today')})` : ''}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        {rec.checkInTime ? localizeDigits(rec.checkInTime, language) : '--:--'}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        {rec.checkOutTime
                          ? localizeDigits(rec.checkOutTime, language)
                          : rec.date === today && rec.checkInTime
                          ? pickLang('কর্মরত', 'On Duty')
                          : '--:--'}
                      </td>
                      <td className="px-4 py-3 font-mono text-indigo-700 font-bold">
                        <div>{formatNumLoc(rec.durationHours || 0)} {pickLang('ঘণ্টা', 'hrs')}</div>
                        {(rec.overtimeMinutes || 0) > 0 && (
                          <div className="text-[10px] text-emerald-700 font-bold">
                            +{formatDurationMinutes(rec.overtimeMinutes || 0, language)} {pickLang('ওভারটাইম', 'OT')}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            rec.status === 'present'
                              ? 'bg-emerald-100 text-emerald-800'
                              : rec.status === 'late'
                              ? 'bg-amber-100 text-amber-800'
                              : rec.status === 'on_leave'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {rec.status === 'present'
                            ? pickLang('উপস্থিত', 'Present')
                            : rec.status === 'late'
                            ? pickLang('বিলম্ব', 'Late')
                            : rec.status === 'on_leave'
                            ? pickLang('ছুটিতে', 'On Leave')
                            : pickLang('অনুপস্থিত', 'Absent')}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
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
                {pickLang('আমার বরাদ্দকৃত শ্রেণিসমূহ', 'My Assigned Classes')}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang(
                  'এই শ্রেণিগুলোতে পাঠদান এবং শিক্ষার্থীদের হাজিরা তদারকি আপনার দায়িত্ব',
                  'Teaching and supervising student attendance in these classes is your responsibility'
                )}
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 bg-indigo-50 text-indigo-800 rounded-full border border-indigo-200">
              {pickLang(`মোট ${formatNumLoc(myAssignedClasses.length)}টি শ্রেণি বরাদ্দ`, `${myAssignedClasses.length} Assigned Classes`)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {myAssignedClasses.map((ac, idx) => {
              const classStudentCount = activeStudentsList.filter(
                (s) => s.classId === ac.classId && s.section === ac.section
              ).length;

              return (
                <div
                  key={idx}
                  className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-indigo-400 transition space-y-3 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                      {pickLang('শাখা', 'Section')} {getSectionNameLocalized(ac.section, language)}
                    </span>
                    <span className="text-xs font-bold text-slate-500 font-mono">
                      {formatNumLoc(classStudentCount)} {pickLang('জন ছাত্রছাত্রী', 'Students')}
                    </span>
                  </div>

                  <h3 className="font-bold text-base text-slate-900">
                    {getClassNameLocalized(ac.classId, language)}
                  </h3>

                  <div className="text-xs text-indigo-700 font-bold bg-indigo-50/80 p-2 rounded-lg">
                    {pickLang('পাঠদানের বিষয়:', 'Subject:')} {ac.subject}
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
                      {pickLang('হাজিরা', 'Attendance')}
                    </button>
                    <button
                      onClick={() => {
                        setSelectedClassFilter(ac.classId);
                        setActiveSection('my_students');
                      }}
                      className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-bold transition"
                    >
                      {pickLang('শিক্ষার্থী তালিকা', 'Student List')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION: MY STUDENTS */}
      {activeSection === 'my_students' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-700" />
                {pickLang('আমার বরাদ্দকৃত শ্রেণির শিক্ষার্থী তালিকা', 'My Assigned Class Student List')}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang(
                  'গোপনীয়তা নীতিমালা অনুযায়ী শুধুমাত্র আপনার বরাদ্দকৃত শ্রেণির শিক্ষার্থীদের তথ্য প্রদর্শিত হচ্ছে',
                  'Per privacy policy, only students from your assigned classes are displayed'
                )}
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedClassFilter}
                onChange={(e) => setSelectedClassFilter(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
              >
                <option value="all">
                  {pickLang('আমার সকল ক্লাস', 'All My Classes')} ({formatNumLoc(myAssignedStudents.length)})
                </option>
                {myAssignedClasses.map((ac) => (
                  <option key={ac.classId} value={ac.classId}>
                    {getClassNameLocalized(ac.classId, language)} ({getSectionNameLocalized(ac.section, language)})
                  </option>
                ))}
              </select>

              <input
                type="text"
                placeholder={pickLang('রোল বা নাম খুঁজুন...', 'Search roll or name...')}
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
                  <th className="px-4 py-3">{pickLang('রোল', 'Roll')}</th>
                  <th className="px-4 py-3">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                  <th className="px-4 py-3">{pickLang('শ্রেণি ও শাখা', 'Class & Section')}</th>
                  <th className="px-4 py-3">{pickLang('অভিভাবক ও যোগাযোগ', 'Guardian & Contact')}</th>
                  <th className="px-4 py-3">{pickLang('উপস্থিতি স্থিতি', 'Attendance Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMyStudents.slice(0, 40).map((std) => {
                  const stdAttRecords = studentAttendance.filter(
                    (r) => r.studentId === std.id && r.status !== 'not_marked'
                  );
                  const stdPresent = stdAttRecords.filter(
                    (r) => r.status === 'present' || r.status === 'late'
                  ).length;
                  const stdAttRate =
                    stdAttRecords.length > 0 ? Math.round((stdPresent / stdAttRecords.length) * 100) : null;

                  return (
                    <tr key={std.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-black text-indigo-900">
                        {formatNumLoc(std.rollNo)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {pickLang(std.nameBangla, std.nameEnglish || std.nameBangla)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {isBn ? std.nameEnglish : std.nameBangla}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-slate-700">
                          {getClassNameLocalized(std.classId, language)}
                        </span>
                        <span className="ml-1 text-[11px] text-slate-400 font-mono">
                          ({getSectionNameLocalized(std.section, language)})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div>{std.guardianName}</div>
                        <div className="text-[11px] font-mono text-slate-400">{std.mobile}</div>
                      </td>
                      <td className="px-4 py-3">
                        {stdAttRate !== null ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800">
                            {pickLang(
                              `উপস্থিতি (${formatNumLoc(stdAttRate)}%)`,
                              `Attendance (${stdAttRate}%)`
                            )}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-500">
                            {pickLang('রেকর্ড নেই', 'No Record')}
                          </span>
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

      {/* SECTION: TAKE ATTENDANCE */}
      {activeSection === 'take_attendance' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-indigo-700" />
                {pickLang('সকল শ্রেণির দৈনিক হাজিরা গ্রহণ', 'Daily Class Roll Call (All Classes)')}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang('তারিখ:', 'Date:')} {formatDateLoc(today)} •{' '}
                {pickLang('রোল ধরে উপস্থিতি, অনুপস্থিতি ও বিলম্ব চিহ্নিত করুন', 'Mark present, absent, or late by roll number')}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={rollCallClassId}
                onChange={(e) => setRollCallClassId(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {getClassNameLocalized(cls.id, language, classes)}
                  </option>
                ))}
              </select>

              <select
                value={rollCallSection}
                onChange={(e) => setRollCallSection(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
              >
                <option value="A">{pickLang('শাখা A (পদ্মা)', 'Section A (Padma)')}</option>
                <option value="B">{pickLang('শাখা B (মেঘনা)', 'Section B (Meghna)')}</option>
              </select>

              <button
                type="button"
                onClick={handleSaveAttendance}
                className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {pickLang('হাজিরা সংরক্ষণ করুন', 'Save Attendance')}
              </button>

              {setActiveTab && (
                <button
                  type="button"
                  onClick={() => setActiveTab('attendance')}
                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  {pickLang('সম্পূর্ণ হাজিরা পাতা খুলুন', 'Open Full Attendance Sheet')}
                </button>
              )}
            </div>
          </div>

          {/* Campus 1000m Geofence & Attendance Time Window Status Bar */}
          <div className="bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold ${
                  campusConfig?.gpsEnabled === false
                    ? 'bg-slate-100 text-slate-700'
                    : geofenceState.status === 'outside'
                    ? 'bg-rose-50 text-rose-800 border border-rose-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>
                  {campusConfig?.gpsEnabled === false
                    ? pickLang('জিপিএস যাচাই বন্ধ', 'GPS Check Disabled')
                    : geofenceState.distanceMeters !== null
                    ? pickLang(
                        `ক্যাম্পাস দূরত্ব: ${formatNumLoc(geofenceState.distanceMeters)}মি. / ${formatNumLoc(campusConfig?.radiusMeters || 1000)}মি.`,
                        `Distance: ${geofenceState.distanceMeters}m / ${campusConfig?.radiusMeters || 1000}m`
                      )
                    : pickLang(
                        `অনুমোদিত পরিধি: ${formatNumLoc(campusConfig?.radiusMeters || 1000)} মিটার`,
                        `Allowed Radius: ${campusConfig?.radiusMeters || 1000}m`
                      )}
                </span>
              </span>
              <button
                type="button"
                onClick={checkCampusLocation}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-semibold transition-colors cursor-pointer"
              >
                {pickLang('জিপিএস রিফ্রেশ', 'Refresh GPS')}
              </button>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-600">
              <Clock className="w-3.5 h-3.5 text-emerald-700" />
              <span>
                {pickLang('সময়সূচি:', 'Window:')}{' '}
                {formatTime12HourLocalized(schedule.openingTime || '08:00', language)} –{' '}
                {pickLang('লেট:', 'Late:')} {formatTime12HourLocalized(schedule.studentLateCutoff || '08:10', language)} –{' '}
                {pickLang('শেষ:', 'End:')} {formatTime12HourLocalized(schedule.studentAttendanceDeadline || '08:30', language)}
              </span>
            </div>
          </div>

          {attendanceSavedMessage && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                attendanceIsError
                  ? 'bg-rose-50 text-rose-800 border-rose-300'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {attendanceIsError ? (
                <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              )}
              <span>{attendanceSavedMessage}</span>
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">{pickLang('রোল', 'Roll')}</th>
                  <th className="px-4 py-3">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                  <th className="px-4 py-3 text-center">{pickLang('উপস্থিত (P)', 'Present (P)')}</th>
                  <th className="px-4 py-3 text-center">{pickLang('অনুপস্থিত (A)', 'Absent (A)')}</th>
                  <th className="px-4 py-3 text-center">{pickLang('বিলম্ব (L)', 'Late (L)')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rollCallStudents.map((std) => {
                  const currentStatus = attendanceSheet[std.id] || 'present';
                  return (
                    <tr key={std.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-black text-slate-800">
                        {formatNumLoc(std.rollNo)}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {pickLang(std.nameBangla, std.nameEnglish || std.nameBangla)}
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
                {pickLang('বরাদ্দকৃত শ্রেণির দৈনিক ও মাসিক হাজিরা বিবরণী', 'Assigned Class Attendance Summary')}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang('ক্লাস উপস্থিতি শতকরা হার এবং বিলম্ব আগমন মনিটরিং', 'Class attendance percentage and late arrival monitoring')}
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              {pickLang('প্রিন্ট রিপোর্ট', 'Print Report')}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {myAssignedClasses.map((ac, i) => {
              const cStudents = activeStudentsList.filter(
                (s) => s.classId === ac.classId && s.section === ac.section
              );
              const cStudentIds = new Set(cStudents.map((s) => s.id));
              const cAttRecords = studentAttendance.filter(
                (r) => cStudentIds.has(r.studentId) && r.status !== 'not_marked'
              );
              const cPresent = cAttRecords.filter(
                (r) => r.status === 'present' || r.status === 'late'
              ).length;
              const avgPct = cAttRecords.length > 0 ? Math.round((cPresent / cAttRecords.length) * 100) : 0;

              return (
                <div key={i} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">
                      {getClassNameLocalized(ac.classId, language)}
                    </span>
                    <span className="text-xs font-bold font-mono bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                      {pickLang('শাখা', 'Section')} {getSectionNameLocalized(ac.section, language)}
                    </span>
                  </div>
                  <div className="text-2xl font-black font-mono text-emerald-800">
                    {cAttRecords.length > 0 ? `${formatNumLoc(avgPct)}%` : '0%'}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      {cAttRecords.length > 0
                        ? pickLang('উপস্থিতি হার', 'Attendance Avg')
                        : pickLang('রেকর্ড নেই', 'No Records')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {pickLang('মোট শিক্ষার্থী:', 'Total Students:')} {formatNumLoc(cStudents.length)} {pickLang('জন', '')}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION: CLASS ROUTINE (Live DB classRoutines scoped to this teacher) */}
      {activeSection === 'class_routine' && (() => {
        const dayIndexToName: Record<number, string> = {
          6: 'Saturday',
          0: 'Sunday',
          1: 'Monday',
          2: 'Tuesday',
          3: 'Wednesday',
          4: 'Thursday',
        };
        const myTeacherRoutineSlots = (classRoutines || []).filter(
          (slot) =>
            slot.teacherId === myTeacher.id ||
            (slot.teacherName &&
              (slot.teacherName === myTeacher.nameBangla || slot.teacherName === myTeacher.nameEnglish))
        );
        const periodNumbers = Array.from(
          new Set(
            (myTeacherRoutineSlots.length > 0
              ? myTeacherRoutineSlots.map((s) => Number(s.periodNumber || s.period) || 1)
              : [1, 2, 3, 4, 5])
          )
        ).sort((a, b) => a - b);

        return (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-indigo-700" />
                  {pickLang('আমার সাপ্তাহিক পাঠদান রুটিন', 'My Weekly Teaching Routine')}
                </h2>
                <p className="text-xs text-slate-500">
                  {pickLang('শনিবার হতে বৃহস্পতিবার আপনার নির্ধারিত পিরিয়ড এবং শ্রেণি কক্ষের তালিকা', 'Your scheduled periods and classrooms from Saturday to Thursday')}
                </p>
              </div>
              <button
                onClick={() => window.print()}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                {pickLang('রুটিন প্রিন্ট', 'Print Routine')}
              </button>
            </div>

            {myTeacherRoutineSlots.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                {pickLang(
                  'আপনার জন্য এখনও কোনো সাপ্তাহিক ক্লাস রুটিন সংযুক্ত করা হয়নি।',
                  'No weekly class routine periods are currently assigned to your account.'
                )}
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                    <tr>
                      <th className="px-4 py-3">{pickLang('বার', 'Day')}</th>
                      {periodNumbers.map((p) => {
                        const sample = myTeacherRoutineSlots.find((s) => (s.periodNumber || s.period) === p);
                        return (
                          <th key={p} className="px-4 py-3 whitespace-nowrap">
                            {pickLang('পিরিয়ড', 'Period')} {formatNumLoc(p)}
                            {sample?.startTime && (
                              <span className="block text-[10px] font-mono text-slate-500 font-normal">
                                {formatTime12HourLocalized(sample.startTime, language)} - {formatTime12HourLocalized(sample.endTime, language)}
                              </span>
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {weekdaysOrder.map((dayIndex, idx) => {
                      const dayKey = dayIndexToName[dayIndex];
                      return (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-bold text-slate-900 bg-slate-50/50 whitespace-nowrap">
                            {getWeekdayName(dayIndex, language)}
                          </td>
                          {periodNumbers.map((p) => {
                            const slot = myTeacherRoutineSlots.find(
                              (s) => s.dayOfWeek === dayKey && (s.periodNumber || s.period) === p
                            );
                            if (!slot) {
                              return (
                                <td key={p} className="px-4 py-3 text-slate-400 font-mono">
                                  —
                                </td>
                              );
                            }
                            const sub = subjects.find((sb) => sb.id === slot.subjectId);
                            return (
                              <td key={p} className="px-4 py-3">
                                <div className="font-bold text-indigo-900">
                                  {getClassNameLocalized(slot.classId, language)} ({getSectionNameLocalized(slot.section, language)})
                                </div>
                                <div className="text-[11px] text-slate-600">
                                  {sub ? pickLang(sub.nameBangla, sub.nameEnglish) : slot.subjectName}
                                  {slot.roomNo ? ` · ${pickLang('রুম', 'Room')} ${slot.roomNo}` : ''}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* SECTION: EXAM ROUTINE (Synced Live Teacher's Copy & Student's Copy) */}
      {activeSection === 'exam_routine' && (
        <div className="space-y-4">
          <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-emerald-800" />
                {pickLang('পরীক্ষার সময়সূচি (শিক্ষক ও শিক্ষার্থী কপি)', 'Examination Routine (Teacher & Student Copy)')}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang(
                  'প্রধান শিক্ষক কর্তৃক প্রকাশিত ও হালনাগাদকৃত সম্মিলিত এবং শিক্ষার্থীভিত্তিক রুটিন',
                  'Live published examination schedule & special updates synchronized from Headteacher office'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={marksExamId}
                onChange={(e) => setMarksExamId(e.target.value)}
                className="min-h-[40px] px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {pickLang(ex.nameBangla, ex.nameEnglish || ex.nameBangla)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ExamRoutineTeacherCopy examId={marksExamId} />
          <ExamRoutineStudentCopy examId={marksExamId} />
        </div>
      )}

      {/* SECTION: MARKS ENTRY */}
      {activeSection === 'marks_entry' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-indigo-700" />
                {pickLang('পরীক্ষার বিষয়ভিত্তিক নম্বর এন্ট্রি', 'Subject-Wise Exam Marks Entry')}
              </h2>
              <p className="text-xs text-slate-500">
                {myTeacher.permissions?.canInputMarks
                  ? pickLang('সৃজনশীল, বহুনির্বাচনি এবং ব্যবহারিক নম্বর প্রদান করুন', 'Enter CQ, MCQ, and Practical marks')
                  : pickLang('নম্বর এন্ট্রি অনুমতি যাচাই', 'Marks entry permission check')}
              </p>
            </div>

            {myTeacher.permissions?.canInputMarks && (
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={marksExamId}
                  onChange={(e) => setMarksExamId(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                >
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {pickLang(ex.nameBangla, ex.nameEnglish || ex.nameBangla)}
                    </option>
                  ))}
                </select>

                <select
                  value={marksClassId}
                  onChange={(e) => {
                    const nextCid = e.target.value;
                    setMarksClassId(nextCid);
                    const nextSubs = getSubjectsForClassAndExam(nextCid, marksExamId);
                    if (nextSubs[0]?.id) setMarksSubjectId(nextSubs[0].id);
                  }}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                >
                  {myAssignedClasses.length === 0 ? (
                    <option value="">{pickLang('শ্রেণি বরাদ্দ নেই', 'No Assigned Class')}</option>
                  ) : (
                    myAssignedClasses.map((ac) => (
                      <option key={`${ac.classId}-${ac.section}`} value={ac.classId}>
                        {getClassNameLocalized(ac.classId, language)} ({getSectionNameLocalized(ac.section, language)})
                      </option>
                    ))
                  )}
                </select>

                <select
                  value={effectiveMarksSubjectId}
                  onChange={(e) => setMarksSubjectId(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                >
                  {marksAvailableSubjects.length === 0 ? (
                    <option value="">{pickLang('বিষয় নির্ধারিত নেই', 'No Subjects')}</option>
                  ) : (
                    marksAvailableSubjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {pickLang(sub.nameBangla, sub.nameEnglish)}
                      </option>
                    ))
                  )}
                </select>

                <button
                  onClick={handleSaveMarks}
                  className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {pickLang('সংরক্ষণ করুন', 'Save Marks')}
                </button>
              </div>
            )}
          </div>

          {!myTeacher.permissions?.canInputMarks ? (
            <div className="p-6 bg-amber-50 rounded-xl border border-amber-200 text-center space-y-2">
              <Lock className="w-8 h-8 text-amber-600 mx-auto" />
              <h3 className="font-bold text-sm text-amber-900">
                {pickLang('নম্বর এন্ট্রি অনুমতি স্থগিত', 'Marks Entry Permission Suspended')}
              </h3>
              <p className="text-xs text-amber-800 max-w-md mx-auto">
                {pickLang(
                  'প্রধান শিক্ষক কর্তৃক আপনার শিক্ষক অ্যাকাউন্টে পরীক্ষার নম্বর ইনপুট করার অনুমতি বর্তমানে স্থগিত রাখা হয়েছে। প্রয়োজন হলে প্রধান শিক্ষকের সাথে যোগাযোগ করুন।',
                  'Your permission to enter exam marks is currently suspended by the Headteacher. Please contact the Headteacher if needed.'
                )}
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
                      <th className="px-4 py-3">{pickLang('রোল', 'Roll')}</th>
                      <th className="px-4 py-3">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                      <th className="px-4 py-3 text-center">{pickLang('সৃজনশীল (CQ)', 'CQ (Written)')}</th>
                      <th className="px-4 py-3 text-center">{pickLang('বহুনির্বাচনি (MCQ)', 'MCQ')}</th>
                      <th className="px-4 py-3 text-center">{pickLang('ব্যবহারিক', 'Practical')}</th>
                      <th className="px-4 py-3 text-center">{pickLang('মোট নম্বর', 'Total')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeStudentsList
                      .filter((s) => s.classId === marksClassId)
                      .slice(0, 15)
                      .map((std) => {
                        const m = marksMap[std.id] || { cq: 0, mcq: 0, practical: 0 };
                        const total = (m.cq || 0) + (m.mcq || 0) + (m.practical || 0);

                        return (
                          <tr key={std.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-mono font-black text-slate-800">{formatNumLoc(std.rollNo)}</td>
                            <td className="px-4 py-3 font-bold text-slate-900">
                              {pickLang(std.nameBangla, std.nameEnglish || std.nameBangla)}
                            </td>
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
                            <td className="px-4 py-3 text-center font-mono font-bold text-indigo-900">{formatNumLoc(total)}</td>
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

      {/* SECTION: STUDENT RESULTS */}
      {activeSection === 'student_results' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-indigo-700" />
                {pickLang('বরাদ্দকৃত শ্রেণির শিক্ষার্থী ফলাফল', 'Assigned Class Student Results')}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang('আপনার বরাদ্দকৃত ক্লাসের ছাত্রছাত্রীদের পরীক্ষার গ্রেড ও জিপিএ বিবরণী', 'Exam grades and GPA summary for students in your assigned classes')}
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              {pickLang('প্রিন্ট রেজাল্ট', 'Print Results')}
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">{pickLang('রোল', 'Roll')}</th>
                  <th className="px-4 py-3">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                  <th className="px-4 py-3">{pickLang('শ্রেণি', 'Class')}</th>
                  <th className="px-4 py-3 text-center">{pickLang('মোট প্রাপ্ত নম্বর', 'Total Marks')}</th>
                  <th className="px-4 py-3 text-center">{pickLang('জিপিএ', 'GPA')}</th>
                  <th className="px-4 py-3 text-center">{pickLang('গ্রেড', 'Grade')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myAssignedStudents.slice(0, 25).map((std) => {
                  const resItem = results
                    .filter((r) => r.studentId === std.id)
                    .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''))[0];
                  return (
                    <tr key={std.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-black text-slate-800">{formatNumLoc(std.rollNo)}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {pickLang(std.nameBangla, std.nameEnglish || std.nameBangla)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {getClassNameLocalized(std.classId, language)} ({getSectionNameLocalized(std.section, language)})
                      </td>
                      <td className="px-4 py-3 text-center font-mono font-bold text-slate-800">
                        {resItem ? formatNumLoc(resItem.totalMarks) : '—'}
                      </td>
                      <td className="px-4 py-3 text-center font-mono font-black text-emerald-700">
                        {resItem ? localizeDigits(resItem.gpa.toFixed(2), language) : 'N/A'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {resItem ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            {resItem.grade}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-500">
                            {pickLang('প্রকাশিত নয়', 'Not Published')}
                          </span>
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

      {/* SECTION: LEAVE APPLICATION */}
      {activeSection === 'leave_application' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <LeaveApplicationFormCard mode="teacher" teacher={myTeacher} />
            <ApplicantLeaveHistoryList
              applications={leaveHistory}
              title={pickLang('পূর্ববর্তী ছুটির আবেদনের ইতিহাস', 'Previous Leave Applications')}
            />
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
                {pickLang('বিদ্যালয়ের অফিসিয়াল নোটিশ বোর্ড', 'Official School Notice Board')}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang('প্রধান শিক্ষক ও একাডেমিক কাউন্সিলের সর্বশেষ নির্দেশনা ও নোটিশ', 'Latest directives and notices from the Headteacher and Academic Council')}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {notices.map((n) => (
              <div key={n.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-slate-900">
                    {isBn ? n.titleBangla : n.titleEnglish}
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">{formatDateLoc(n.date)}</span>
                </div>
                <p className="text-slate-700 leading-relaxed">
                  {isBn ? n.contentBangla : n.contentEnglish}
                </p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="text-[10px] text-slate-400 font-semibold">
                    {pickLang('প্রকাশনায়: প্রধান শিক্ষক মহোদয়ের কার্যালয়', 'Published by: Office of the Headteacher')}
                  </div>
                  {onOpenNoticePermission && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenNoticePermission({
                          id: `perm-${n.id}`,
                          actionType: 'execute_directive',
                          noticeId: n.id,
                          titleBangla: n.titleBangla,
                          titleEnglish: n.titleEnglish,
                          contentBangla: n.contentBangla,
                          contentEnglish: n.contentEnglish,
                          targetAudience: n.targetAudience,
                          date: n.date,
                          isUrgent: n.isUrgent,
                          authorName: n.authorName,
                        })
                      }
                      className="px-3 py-1 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                    >
                      {pickLang('অনুমোদন ও নির্দেশনা', 'Review & Authorize')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. LOGOUT FOOTER ACTION */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <UserCheck className="w-4 h-4 text-indigo-700" />
          <span>
            {pickLang('লগইন একাউন্ট:', 'Logged in as:')} <strong>{teacherDisplayName}</strong> ({myTeacher.employeeId})
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!confirmLogout ? (
            <button
              onClick={() => setConfirmLogout(true)}
              className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              {pickLang('লগআউট', 'Logout')}
            </button>
          ) : (
            <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1.5 text-xs">
              <span className="font-bold text-rose-800">{pickLang('নিশ্চিত?', 'Confirm logout?')}</span>
              <button
                onClick={() => {
                  setConfirmLogout(false);
                  logoutUser();
                }}
                className="px-2.5 py-1 bg-rose-700 text-white rounded-lg font-bold"
              >
                {pickLang('হ্যাঁ', 'Yes')}
              </button>
              <button
                onClick={() => setConfirmLogout(false)}
                className="px-2.5 py-1 bg-white text-slate-700 border border-slate-300 rounded-lg font-bold"
              >
                {pickLang('না', 'No')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Teacher Profile Photo Editor Modal */}
      {isPhotoEditorOpen && (
        <ProfilePhotoEditorModal
          isOpen={isPhotoEditorOpen}
          onClose={() => setIsPhotoEditorOpen(false)}
          targetType="teacher"
          targetId={myTeacher.id}
          targetName={teacherDisplayName}
          subtitle={`${getDesignationLocalized(myTeacher.designation, language)} • ${pickLang('আইডি:', 'ID:')} ${myTeacher.employeeId || myTeacher.id}`}
          currentPhotoUrl={teacherPhotos[myTeacher.id] || myTeacher.photoUrl}
          onSave={async (photoBase64: string) => {
            const res = await uploadTeacherPhoto(myTeacher.id, photoBase64);
            if (res.success) {
              updateTeacher(myTeacher.id, { photoUrl: photoBase64 });
            }
            return res;
          }}
          onDelete={async () => {
            const res = await deleteTeacherPhoto(myTeacher.id);
            if (res.success) {
              updateTeacher(myTeacher.id, { photoUrl: undefined });
            }
            return res;
          }}
        />
      )}
      {/* Teacher Leave Application Quick Modal */}
      <HomeLeaveQuickModal
        isOpen={isLeaveModalOpen}
        onClose={() => setIsLeaveModalOpen(false)}
        mode="apply"
        applicantMode="teacher"
        teacher={myTeacher}
        applicantApplications={myTeacherLeaveApplications}
      />
    </div>
  );
};
