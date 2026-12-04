import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ActiveTab } from '../components/Navigation';
import { OfficialLogo } from '../components/OfficialLogo';
import { DashboardNoticeSlider } from '../components/dashboard/DashboardNoticeSlider';
import { NoticePermissionRequest } from '../components/notices/NoticePermissionPage';
import {
  formatDateLocalized,
  formatTime12HourLocalized,
  localizeDigits,
  getDhakaNow,
} from '../utils/dateUtils';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  getRoleLabelLocalized,
} from '../data/translations';
import { TeacherDashboardScreen } from './TeacherDashboardScreen';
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
  UserCheck,
  CalendarCheck,
  Award,
  Wallet,
  CalendarDays,
  FileBarChart,
  User,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';

interface DashboardScreenProps {
  setActiveTab: (tab: ActiveTab) => void;
  onOpenNoticePermission?: (req: NoticePermissionRequest) => void;
  onOpenNoticeDetail?: (noticeId: string) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  setActiveTab,
  onOpenNoticePermission,
  onOpenNoticeDetail,
}) => {
  const {
    students,
    activeStudentsList,
    activeStatusSummary,
    teachers,
    staffMembers,
    studentAttendance,
    results,
    exams,
    examRoutineConfigs,
    classRoutines,
    feeReceipts,
    classes,
    subjects,
    currentRole,
    currentUser,
    isAuthenticated,
    language,
    pickLang,
    formatNumLoc,
    formatMoneyLoc,
    formatDateLoc,
    schedule,
    schoolInfo,
    headteacherProfile,
    teacherPhotos,
    serverDashboardSummary,
    leaveApplications,
    t,
  } = useSchool();

  const today = getDhakaNow().dateISO;
  const [selectedGuardianChildId, setSelectedGuardianChildId] = useState<string>('');
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState<boolean>(false);

  // Dedicated role-based Teacher / Assistant Headteacher Dashboard
  if (isAuthenticated && (currentRole === 'teacher' || currentRole === 'assistant_headteacher')) {
    return (
      <TeacherDashboardScreen
        setActiveTab={setActiveTab}
        onOpenNoticePermission={onOpenNoticePermission}
        onOpenNoticeDetail={onOpenNoticeDetail}
      />
    );
  }

  const isHeadteacher = isAuthenticated && currentRole === 'headteacher';
  const isAdmin = isAuthenticated && currentRole === 'admin';
  const isStaff = isAuthenticated && currentRole === 'staff';
  const isAdminOrStaff = isAdmin || isStaff;
  const isStudent = isAuthenticated && currentRole === 'student';
  const isGuardian = isAuthenticated && currentRole === 'guardian';

  const schoolDisplayName =
    language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish || schoolInfo.nameBangla;
  const headteacherDisplayName =
    language === 'bn'
      ? headteacherProfile?.nameBangla || schoolInfo.headteacherNameBangla
      : headteacherProfile?.nameEnglish ||
        schoolInfo.headteacherNameEnglish ||
        schoolInfo.headteacherNameBangla;
  const rawHeadPhoto = teacherPhotos?.['t-1'] || headteacherProfile?.photoUrl;
  const headteacherPhotoUrl =
    rawHeadPhoto && !rawHeadPhoto.includes('images.unsplash.com') ? rawHeadPhoto : undefined;
  const upazilaDisplay =
    language === 'bn' ? schoolInfo.upazilaBangla : schoolInfo.upazilaEnglish || schoolInfo.upazilaBangla;
  const districtDisplay =
    language === 'bn' ? schoolInfo.districtBangla : schoolInfo.districtEnglish || schoolInfo.districtBangla;

  // Live Academic & Attendance Metrics (Server Summary preferred when matching current role, live context fallback)
  const activeStudentIdSet = useMemo(() => new Set(activeStudentsList.map((s) => s.id)), [activeStudentsList]);
  const todayStudentAtt = useMemo(
    () => studentAttendance.filter((r) => r.date === today && activeStudentIdSet.has(r.studentId)),
    [studentAttendance, today, activeStudentIdSet]
  );
  const localPresentStudents = todayStudentAtt.filter(
    (r) => r.status === 'present' || r.status === 'late'
  ).length;
  const localAbsentStudents = todayStudentAtt.filter((r) => r.status === 'absent').length;

  const summaryMatchesRole = serverDashboardSummary && serverDashboardSummary.role === currentRole;

  const srvActiveStudents = summaryMatchesRole
    ? serverDashboardSummary.accountSummary?.activeStudents
    : undefined;
  const activeStudentsCount =
    typeof srvActiveStudents === 'number' &&
    (srvActiveStudents > 0 || activeStatusSummary.activeStudents === 0)
      ? srvActiveStudents
      : activeStatusSummary.activeStudents;

  const srvTotalStudents = summaryMatchesRole
    ? serverDashboardSummary.accountSummary?.totalStudents
    : undefined;
  const totalStudentsCount =
    typeof srvTotalStudents === 'number' && (srvTotalStudents > 0 || students.length === 0)
      ? srvTotalStudents
      : students.length;

  const srvActiveTeachers = summaryMatchesRole
    ? serverDashboardSummary.accountSummary?.activeTeachingFacultyTotal
    : undefined;
  const activeTeachersCount =
    typeof srvActiveTeachers === 'number' &&
    (srvActiveTeachers > 0 || activeStatusSummary.activeTeachers === 0)
      ? srvActiveTeachers
      : activeStatusSummary.activeTeachers;

  const srvTotalTeachers = summaryMatchesRole
    ? serverDashboardSummary.accountSummary?.totalTeachingFacultyTotal
    : undefined;
  const totalTeachersCount =
    typeof srvTotalTeachers === 'number' && (srvTotalTeachers > 0 || teachers.length === 0)
      ? srvTotalTeachers
      : teachers.length;

  const srvPresentToday = summaryMatchesRole
    ? serverDashboardSummary.attendance?.presentStudents
    : undefined;
  const presentTodayCount =
    typeof srvPresentToday === 'number' && (srvPresentToday > 0 || localPresentStudents === 0)
      ? srvPresentToday
      : localPresentStudents;

  const srvAbsentToday = summaryMatchesRole
    ? serverDashboardSummary.attendance?.absentStudents
    : undefined;
  const absentTodayCount =
    typeof srvAbsentToday === 'number' && (srvAbsentToday > 0 || localAbsentStudents === 0)
      ? srvAbsentToday
      : localAbsentStudents;

  const attendancePercent =
    activeStudentsCount > 0 ? Math.round((presentTodayCount / activeStudentsCount) * 100) : 0;

  // Class-wise 12-class student counts (Play - Ten)
  const classWiseCounts = useMemo(() => {
    const srvClassCounts =
      summaryMatchesRole && serverDashboardSummary.classWiseStudentCounts?.length
        ? serverDashboardSummary.classWiseStudentCounts
        : null;
    const srvClassTotal = srvClassCounts
      ? srvClassCounts.reduce((acc, c) => acc + (c.totalCount || 0), 0)
      : 0;
    if (srvClassCounts && (srvClassTotal > 0 || students.length === 0)) {
      return srvClassCounts;
    }
    return classes.map((cls) => {
      const clsAll = students.filter((s) => s.classId === cls.id);
      const clsActive = activeStudentsList.filter((s) => s.classId === cls.id);
      return {
        classId: cls.id,
        classNameBangla: cls.nameBangla,
        classNameEnglish: cls.nameEnglish,
        activeCount: clsActive.length,
        totalCount: clsAll.length,
      };
    });
  }, [summaryMatchesRole, serverDashboardSummary, classes, students, activeStudentsList]);

  // All Exam Routines & Pending Approvals (Admin / Headteacher)
  const allRoutinesList = useMemo(() => {
    if (summaryMatchesRole && serverDashboardSummary.allExaminationRoutines) {
      return serverDashboardSummary.allExaminationRoutines;
    }
    return (examRoutineConfigs || []).map((c) => {
      const effectiveSlots = c.publishedSlots?.length ? c.publishedSlots : c.slots || [];
      return {
        id: c.id,
        routineCode: c.routineCode,
        examId: c.examId,
        classId: c.classId,
        examNameBangla: c.examNameBangla,
        examNameEnglish: c.examNameEnglish,
        session: c.session,
        startDate: c.startDate,
        endDate: c.endDate,
        status: c.status,
        classStatus: c.classId ? c.classStatuses?.[c.classId]?.status : undefined,
        currentVersion: c.currentVersion || 1,
        approvedVersion: c.approvedVersion,
        publishedVersion: c.publishedVersion,
        slotsCount: effectiveSlots.filter((s) => s.date).length,
        updatedAt: c.updatedAt,
      };
    });
  }, [summaryMatchesRole, serverDashboardSummary, examRoutineConfigs]);

  const pendingApprovalsList = useMemo(
    () => allRoutinesList.filter((r) => r.status !== 'published'),
    [allRoutinesList]
  );

  const htFinancials =
    (isHeadteacher || isAdmin) &&
    summaryMatchesRole &&
    !serverDashboardSummary.financialRestricted
      ? serverDashboardSummary.headteacherFinancials
      : undefined;

  // Strictly Scoped Student Data (NO fallback to students[0])
  const scopedStudent = useMemo(() => {
    if (!isStudent) return undefined;
    if (summaryMatchesRole && serverDashboardSummary.studentScope?.student) {
      return serverDashboardSummary.studentScope.student;
    }
    const cleanMob = (currentUser?.mobile || '').replace(/[^0-9]/g, '');
    return students.find(
      (s) =>
        (currentUser?.userId && (s.id === currentUser.userId || s.admissionNo === currentUser.userId)) ||
        (cleanMob &&
          ((s.studentMobile || '').replace(/[^0-9]/g, '') === cleanMob ||
            (s.guardianMobile || '').replace(/[^0-9]/g, '') === cleanMob))
    );
  }, [isStudent, summaryMatchesRole, serverDashboardSummary, students, currentUser]);

  const studentScopeStats = useMemo(() => {
    if (!scopedStudent) return null;
    if (summaryMatchesRole && serverDashboardSummary.studentScope) {
      const sc = serverDashboardSummary.studentScope;
      return {
        att: sc.attendanceSummary,
        latestResult: sc.latestPublishedResult,
        publishedRoutines: sc.publishedExamRoutines || [],
        admitEligible: Boolean(sc.admitCardEligible),
      };
    }
    const ownAtt = studentAttendance.filter(
      (r) => r.studentId === scopedStudent.id && r.status !== 'not_marked'
    );
    const present = ownAtt.filter((r) => r.status === 'present').length;
    const late = ownAtt.filter((r) => r.status === 'late').length;
    const absent = ownAtt.filter((r) => r.status === 'absent').length;
    const pct = ownAtt.length > 0 ? Math.round(((present + late) / ownAtt.length) * 100) : 0;

    const publishedExamIds = new Set(
      exams
        .filter((e) => !e.isCancelled && !e.isPostponed && (e.isResultPublished || e.publicationStatus === 'published'))
        .map((e) => e.id)
    );
    const latestResult = results
      .filter((r) => r.studentId === scopedStudent.id && (publishedExamIds.size === 0 || publishedExamIds.has(r.examId)))
      .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''))[0];

    const publishedRoutines = (examRoutineConfigs || []).filter(
      (c) =>
        (c.status === 'published' || Boolean(c.publishedVersion && c.publishedSlots)) &&
        (!c.classId || c.classId === scopedStudent.classId) &&
        c.classStatuses?.[scopedStudent.classId]?.status !== 'off' &&
        c.classStatuses?.[scopedStudent.classId]?.status !== 'postponed'
    );

    const verifiedReceipts = feeReceipts.filter(
      (r) =>
        !r.isDeleted &&
        !r.isReversed &&
        (!r.paymentStatus || r.paymentStatus === 'verified') &&
        r.studentId === scopedStudent.id
    );
    const admitEligible = verifiedReceipts.length > 0 && Number(verifiedReceipts[0].remainingDue ?? 0) <= 0;

    return {
      att: { total: ownAtt.length, present, late, absent, percentage: pct },
      latestResult,
      publishedRoutines,
      admitEligible,
    };
  }, [scopedStudent, summaryMatchesRole, serverDashboardSummary, studentAttendance, exams, results, examRoutineConfigs, feeReceipts]);

  const studentClassRoutineSlots = useMemo(() => {
    if (!scopedStudent) return [];
    return (classRoutines || []).filter(
      (cr) =>
        cr.classId === scopedStudent.classId &&
        (!cr.section || cr.section === scopedStudent.section)
    );
  }, [scopedStudent, classRoutines]);

  const studentLeaveHistory = useMemo(() => {
    if (!scopedStudent) return [];
    return (leaveApplications || []).filter(
      (l) => l.applicantType === 'student' && l.applicantId === scopedStudent.id
    );
  }, [scopedStudent, leaveApplications]);

  const scopedStaff = useMemo(() => {
    if (!isStaff) return undefined;
    const cleanMob = (currentUser?.mobile || '').replace(/[^0-9]/g, '').slice(-11);
    const matched = staffMembers.find(
      (s) =>
        (currentUser?.userId && (s.id === currentUser.userId || s.employeeId === currentUser.userId)) ||
        (cleanMob && (s.mobile || '').replace(/[^0-9]/g, '').slice(-11) === cleanMob)
    );
    if (matched) return matched;
    if (!currentUser) return undefined;
    return {
      id: currentUser.userId,
      employeeId: currentUser.userId.toUpperCase().slice(0, 12),
      nameBangla: currentUser.name,
      nameEnglish: currentUser.name,
      designation: 'Office Staff',
      mobile: currentUser.mobile,
      joiningDate: today,
      salary: 0,
      role: 'staff' as const,
      basicSalary: 0,
      houseRent: 0,
      medicalAllowance: 0,
      otherAllowance: 0,
      deductions: 0,
      status: 'active' as const,
    };
  }, [isStaff, staffMembers, currentUser, today]);

  const staffLeaveHistory = useMemo(() => {
    if (!scopedStaff) return [];
    const ids = new Set([scopedStaff.id, currentUser?.userId].filter(Boolean));
    return (leaveApplications || []).filter(
      (l) => l.applicantType === 'staff' && ids.has(l.applicantId)
    );
  }, [scopedStaff, currentUser?.userId, leaveApplications]);

  const allPendingLeavesCount = useMemo(
    () => (leaveApplications || []).filter((l) => l.status === 'pending').length,
    [leaveApplications]
  );

  const staffPendingLeavesCount = useMemo(
    () => staffLeaveHistory.filter((l) => l.status === 'pending').length,
    [staffLeaveHistory]
  );

  const studentPendingLeavesCount = useMemo(
    () => studentLeaveHistory.filter((l) => l.status === 'pending').length,
    [studentLeaveHistory]
  );

  // Strictly Scoped Guardian Children (NO fallback to students[0])
  const guardianChildren = useMemo(() => {
    if (!isGuardian) return [];
    if (summaryMatchesRole && serverDashboardSummary.guardianScope?.children) {
      return serverDashboardSummary.guardianScope.children;
    }
    const allowedIds = new Set(currentUser?.childrenIds || []);
    return students.filter((s) => allowedIds.has(s.id));
  }, [isGuardian, summaryMatchesRole, serverDashboardSummary, students, currentUser]);

  const selectedGuardianChild = useMemo(() => {
    if (guardianChildren.length === 0) return undefined;
    if (selectedGuardianChildId) {
      return guardianChildren.find((c) => c.id === selectedGuardianChildId) || guardianChildren[0];
    }
    return guardianChildren[0];
  }, [guardianChildren, selectedGuardianChildId]);

  const guardianLeaveHistory = useMemo(() => {
    if (!isGuardian) return [];
    const childIdSet = new Set(guardianChildren.map((c) => c.id));
    return (leaveApplications || []).filter(
      (l) =>
        (l.applicantType === 'student' && childIdSet.has(l.applicantId)) ||
        (currentUser?.userId && l.submittedByUserId === currentUser.userId)
    );
  }, [isGuardian, guardianChildren, leaveApplications, currentUser?.userId]);

  const guardianPendingLeavesCount = useMemo(
    () => guardianLeaveHistory.filter((l) => l.status === 'pending').length,
    [guardianLeaveHistory]
  );

  const selectedGuardianChildSummary = useMemo(() => {
    if (!selectedGuardianChild) return undefined;
    if (summaryMatchesRole && serverDashboardSummary.guardianScope?.childrenSummaries) {
      return serverDashboardSummary.guardianScope.childrenSummaries.find(
        (cs) => cs.studentId === selectedGuardianChild.id
      );
    }
    const ownAtt = studentAttendance.filter(
      (r) => r.studentId === selectedGuardianChild.id && r.status !== 'not_marked'
    );
    const present = ownAtt.filter((r) => r.status === 'present').length;
    const late = ownAtt.filter((r) => r.status === 'late').length;
    const absent = ownAtt.filter((r) => r.status === 'absent').length;
    const pct = ownAtt.length > 0 ? Math.round(((present + late) / ownAtt.length) * 100) : 0;

    const childReceipts = feeReceipts.filter(
      (r) =>
        !r.isDeleted &&
        !r.isReversed &&
        (!r.paymentStatus || r.paymentStatus === 'verified') &&
        r.studentId === selectedGuardianChild.id
    );
    const totalPaid = childReceipts.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const remainingDue = childReceipts[0]
      ? Math.max(0, Number(childReceipts[0].remainingDue) || 0)
      : Math.max(0, Number((selectedGuardianChild as any).previousDue) || 0);

    const publishedRoutines = (examRoutineConfigs || []).filter(
      (c) =>
        (c.status === 'published' || Boolean(c.publishedVersion && c.publishedSlots)) &&
        (!c.classId || c.classId === selectedGuardianChild.classId) &&
        c.classStatuses?.[selectedGuardianChild.classId]?.status !== 'off' &&
        c.classStatuses?.[selectedGuardianChild.classId]?.status !== 'postponed'
    );

    const latestResult = results
      .filter((r) => r.studentId === selectedGuardianChild.id)
      .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''))[0];

    return {
      studentId: selectedGuardianChild.id,
      attendanceSummary: { total: ownAtt.length, present, late, absent, percentage: pct },
      latestPublishedResult: latestResult,
      publishedExamRoutinesCount: publishedRoutines.length,
      publishedExamRoutines: publishedRoutines as any,
      verifiedReceiptsCount: childReceipts.length,
      totalPaid,
      remainingDue,
      admitCardEligible: childReceipts.length > 0 && remainingDue <= 0,
    };
  }, [selectedGuardianChild, summaryMatchesRole, serverDashboardSummary, studentAttendance, feeReceipts, examRoutineConfigs, results]);

  const getRoutineStatusLabel = (status: string, classStatus?: string) => {
    const effective = classStatus === 'postponed' ? 'postponed' : status;
    switch (effective) {
      case 'published':
        return { label: pickLang('প্রকাশিত', 'Published'), cls: 'text-emerald-800' };
      case 'approved':
        return { label: pickLang('অনুমোদিত', 'Approved'), cls: 'text-blue-800' };
      case 'pending_approval':
        return { label: pickLang('অনুমোদনের অপেক্ষায়', 'Pending Approval'), cls: 'text-amber-700' };
      case 'postponed':
        return { label: pickLang('স্থগিত', 'Postponed'), cls: 'text-rose-700' };
      default:
        return { label: pickLang('খসড়া', 'Draft'), cls: 'text-slate-600' };
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact School Welcome Banner */}
      <section className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-800 rounded-2xl text-white p-4 sm:p-5 border border-emerald-700/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex-shrink-0">
            <OfficialLogo size={52} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-emerald-200 flex-wrap">
              <span className="font-semibold text-amber-300">
                {pickLang('শিক্ষাবর্ষ', 'Session')}{' '}
                {localizeDigits(
                  schoolInfo.currentSession || schedule.effectiveDate.slice(0, 4),
                  language
                )}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {t('dashSchoolCodeLabel')}: {localizeDigits(schoolInfo.schoolCode, language)}
              </span>
            </div>
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-white mt-0.5 leading-snug">
              {schoolDisplayName}
            </h1>
            <p className="text-xs text-emerald-200/90 mt-0.5 truncate">
              {upazilaDisplay}, {districtDisplay}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-stretch md:self-auto justify-between md:justify-end bg-emerald-950/55 border border-emerald-700/50 rounded-xl px-3.5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full overflow-hidden border border-amber-300/70 bg-emerald-800 flex items-center justify-center flex-shrink-0">
              {headteacherPhotoUrl && (isHeadteacher || !isAuthenticated) ? (
                <img
                  src={headteacherPhotoUrl}
                  alt={headteacherDisplayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <User className="w-4 h-4 text-emerald-200" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-emerald-200 truncate">
                {isAuthenticated && currentUser
                  ? currentUser.name.split('(')[0].trim()
                  : headteacherDisplayName}
              </div>
              <div className="text-xs font-bold text-amber-300 truncate">
                {getRoleLabelLocalized(currentRole, language)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ROLE 1 & 2: HEADTEACHER & ADMIN/STAFF KPI SUMMARY */}
      {(isHeadteacher || isAdminOrStaff || !isAuthenticated) && (
        <section
          aria-label={pickLang('মূল পরিসংখ্যান', 'Key Summary')}
          className={`grid gap-3 sm:gap-4 ${
            isHeadteacher || isAdminOrStaff ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2'
          }`}
        >
          {/* Active / Total Students */}
          <button
            type="button"
            onClick={() => isAuthenticated && setActiveTab('admission')}
            className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-emerald-700/50 transition-colors text-left cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 truncate">
                {t('totalStudents')}
              </span>
              <Users className="w-4 h-4 text-emerald-800 flex-shrink-0" />
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                {formatNumLoc(activeStudentsCount)}
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                / {formatNumLoc(totalStudentsCount)}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-emerald-800 font-medium truncate">
              {pickLang('সক্রিয় / মোট শিক্ষার্থী', 'Active / Total Students')}
            </p>
          </button>

          {/* Active / Total Teachers */}
          {(isHeadteacher || isAdminOrStaff) && (
            <button
              type="button"
              onClick={() => setActiveTab('teachers_directory')}
              className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-emerald-700/50 transition-colors text-left cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 truncate">
                  {pickLang('মোট শিক্ষক', 'Total Teachers')}
                </span>
                <UserCheck className="w-4 h-4 text-emerald-800 flex-shrink-0" />
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                  {formatNumLoc(activeTeachersCount)}
                </span>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  / {formatNumLoc(totalTeachersCount)}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 truncate">
                {pickLang('সক্রিয় / মোট শিক্ষক', 'Active / Total Faculty')}
              </p>
            </button>
          )}

          {/* Present & Absent Today */}
          <button
            type="button"
            onClick={() => isAuthenticated && setActiveTab('attendance')}
            className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-emerald-700/50 transition-colors text-left cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 truncate">
                {t('presentToday')}
              </span>
              <CalendarCheck className="w-4 h-4 text-amber-700 flex-shrink-0" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                {formatNumLoc(presentTodayCount)}
              </span>
              <span className="text-xs font-mono tabular-nums font-bold text-emerald-800">
                ({formatNumLoc(attendancePercent)}%)
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-600 truncate font-mono tabular-nums">
              {pickLang('অনুপস্থিত:', 'Absent:')} {formatNumLoc(absentTodayCount)}
            </p>
          </button>

          {/* 4th Summary Card: Leave Applications (Review for Headteacher/Admin, Apply for Staff) */}
          {(isHeadteacher || isAdminOrStaff) && (
            <HomeLeaveSummaryCard
              mode={isHeadteacher || isAdmin ? 'review' : 'apply'}
              pendingCount={isHeadteacher || isAdmin ? allPendingLeavesCount : staffPendingLeavesCount}
              totalCount={isHeadteacher || isAdmin ? leaveApplications.length : staffLeaveHistory.length}
              onOpenModal={() => setIsLeaveModalOpen(true)}
            />
          )}
        </section>
      )}

      {/* Main Content Area: Automatic 3-Second Notice Slider */}
      <DashboardNoticeSlider
        onOpenNotice={(nid) =>
          onOpenNoticeDetail ? onOpenNoticeDetail(nid) : setActiveTab('notice_board')
        }
        onOpenNoticesPage={() => setActiveTab('notice_board')}
      />

      {/* HEADTEACHER FULL FINANCIAL OVERVIEW / ADMIN READ-ONLY FEE & RECEIPT SUMMARY */}
      {(isHeadteacher || isAdmin) && htFinancials && (
        <section
          data-testid="headteacher-financial-summary"
          aria-label={
            isHeadteacher
              ? pickLang('প্রধান শিক্ষকের আর্থিক সারসংক্ষেপ', 'Headteacher Financial Overview')
              : pickLang('ফি আদায় ও রসিদ সারসংক্ষেপ', 'Fee Collection & Receipts Summary')
          }
          className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-emerald-800" />
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {isHeadteacher
                  ? pickLang('আর্থিক সারসংক্ষেপ (প্রধান শিক্ষক)', 'Financial Overview (Head Teacher)')
                  : pickLang('ফি আদায় ও রসিদ সারসংক্ষেপ (শুধু দেখা)', 'Fee Collection & Receipts Summary (Read-Only)')}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('fees')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-emerald-700 text-xs font-bold text-slate-700 cursor-pointer"
              >
                {isHeadteacher
                  ? pickLang('ফি আদায় ও রসিদ', 'Fee Receipts')
                  : pickLang('ফি রসিদ দেখুন', 'View Fee Receipts')}
              </button>
              {isHeadteacher && (
                <button
                  type="button"
                  onClick={() => setActiveTab('finance')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  {pickLang('আয়-ব্যয় ও বেতন', 'Finance & Payroll')}
                </button>
              )}
            </div>
          </div>

          <div
            className={`grid grid-cols-2 gap-3 ${
              isHeadteacher ? 'md:grid-cols-3 lg:grid-cols-6' : 'md:grid-cols-4'
            }`}
          >
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="text-[11px] font-semibold text-slate-500">
                {pickLang('আজকের ফি আদায়', "Today's Fee Collection")}
              </div>
              <div className="mt-1 text-base font-extrabold text-emerald-900 font-mono tabular-nums">
                {formatMoneyLoc(htFinancials.todayFeeCollection)}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="text-[11px] font-semibold text-slate-500">
                {pickLang('মোট ফি আদায়', 'Total Fee Collection')}
              </div>
              <div className="mt-1 text-base font-extrabold text-emerald-900 font-mono tabular-nums">
                {formatMoneyLoc(htFinancials.totalFeeCollection)}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="text-[11px] font-semibold text-slate-500">
                {pickLang('মোট বকেয়া ফি', 'Due Fees')} ({formatNumLoc(htFinancials.dueStudentsCount)})
              </div>
              <div className="mt-1 text-base font-extrabold text-rose-700 font-mono tabular-nums">
                {formatMoneyLoc(htFinancials.totalDueFees)}
              </div>
            </div>
            {!isHeadteacher && (
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                <div className="text-[11px] font-semibold text-slate-500">
                  {pickLang('যাচাই অপেক্ষমাণ রসিদ', 'Pending Receipts')}
                </div>
                <div className="mt-1 text-base font-extrabold text-amber-700 font-mono tabular-nums">
                  {formatNumLoc(htFinancials.pendingReceiptsCount)}
                </div>
              </div>
            )}
            {isHeadteacher && (
              <>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {pickLang('শিক্ষক বেতন প্রদান', 'Teacher Salary Paid')}
                  </div>
                  <div className="mt-1 text-base font-extrabold text-slate-900 font-mono tabular-nums">
                    {formatMoneyLoc(htFinancials.totalSalaryPaid)}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {pickLang('মোট আয়', 'Total Income')}
                  </div>
                  <div className="mt-1 text-base font-extrabold text-emerald-800 font-mono tabular-nums">
                    {formatMoneyLoc(htFinancials.totalIncome)}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {pickLang('মোট ব্যয় / নিট স্থিতি', 'Expense / Net Balance')}
                  </div>
                  <div className="mt-1 text-sm font-extrabold text-slate-900 font-mono tabular-nums">
                    {formatMoneyLoc(htFinancials.totalExpense)} ·{' '}
                    <span className="text-emerald-800">{formatMoneyLoc(htFinancials.netBalance)}</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* HEADTEACHER & ADMIN: CLASS-WISE STUDENT COUNT & EXAM ROUTINES / PENDING APPROVALS */}
      {(isHeadteacher || isAdminOrStaff) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Class-wise Student Count (7 classes) */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-800" />
                {pickLang('শ্রেণিভিত্তিক শিক্ষার্থী সংখ্যা (৭টি শ্রেণি)', 'Class-wise Student Count (7 Classes)')}
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('admission')}
                className="text-xs font-bold text-emerald-800 hover:text-emerald-950 cursor-pointer"
              >
                {pickLang('শিক্ষার্থী তালিকা →', 'Students →')}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">{pickLang('শ্রেণি', 'Class')}</th>
                    <th className="py-2 px-3 text-right">{pickLang('সক্রিয়', 'Active')}</th>
                    <th className="py-2 px-3 text-right">{pickLang('মোট', 'Total')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classWiseCounts.map((row) => (
                    <tr key={row.classId} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-semibold text-slate-800">
                        {language === 'bn' ? row.classNameBangla : row.classNameEnglish}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-emerald-900">
                        {formatNumLoc(row.activeCount)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatNumLoc(row.totalCount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Examination Routines & Pending Approvals */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-emerald-800" />
                  {pickLang('পরীক্ষার রুটিন ও অনুমোদন অবস্থা', 'Exam Routines & Approval Status')}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('routines')}
                  className="text-xs font-bold text-emerald-800 hover:text-emerald-950 cursor-pointer"
                >
                  {pickLang('রুটিন ব্যবস্থাপনা →', 'Manage Routines →')}
                </button>
              </div>

              {allRoutinesList.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  {pickLang('এখনও কোনো পরীক্ষার রুটিন তৈরি করা হয়নি।', 'No examination routines saved yet.')}
                </p>
              ) : (
                <div className="overflow-x-auto max-h-80 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-2.5">{pickLang('শ্রেণি ও পরীক্ষা', 'Class & Exam')}</th>
                        <th className="py-2 px-2.5">{pickLang('তারিখ', 'Dates')}</th>
                        <th className="py-2 px-2.5 text-right">{pickLang('অবস্থা', 'Status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {allRoutinesList.slice(0, 12).map((rtn) => {
                        const st = getRoutineStatusLabel(rtn.status, rtn.classStatus);
                        return (
                          <tr key={rtn.id} className="hover:bg-slate-50">
                            <td className="py-2 px-2.5">
                              <div className="font-bold text-slate-900">
                                {rtn.classId
                                  ? getClassNameLocalized(rtn.classId, language)
                                  : pickLang('সকল শ্রেণি', 'All Classes')}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                                {language === 'bn' ? rtn.examNameBangla : rtn.examNameEnglish}
                              </div>
                            </td>
                            <td className="py-2 px-2.5 font-mono tabular-nums text-[11px] text-slate-600 whitespace-nowrap">
                              {formatDateLoc(rtn.startDate)} · v{formatNumLoc(rtn.currentVersion)}
                            </td>
                            <td className={`py-2 px-2.5 text-right font-bold whitespace-nowrap ${st.cls}`}>
                              {st.label}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* School Reports Quick Actions (Financial Report ONLY for Headteacher) */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <FileBarChart className="w-4 h-4 text-emerald-800" />
                {pickLang('বিদ্যালয় রিপোর্ট:', 'School Reports:')}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('attendance')}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 hover:border-emerald-700 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {pickLang('হাজিরা রিপোর্ট', 'Attendance Report')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('examinations')}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 hover:border-emerald-700 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {pickLang('ফলাফল ও ট্যাবুলেশন', 'Results & Tabulation')}
                </button>
                {isHeadteacher && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('finance')}
                    className="px-2.5 py-1 rounded-lg border border-emerald-700/40 bg-emerald-50 text-xs font-bold text-emerald-900 cursor-pointer"
                  >
                    {pickLang('আর্থিক রিপোর্ট', 'Financial Report')}
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* STAFF LEAVE APPLICATION & HISTORY SECTION */}
      {isStaff && scopedStaff && (
        <div id="staff-leave-section" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            <LeaveApplicationFormCard mode="staff" staff={scopedStaff} />
            <ApplicantLeaveHistoryList
              applications={staffLeaveHistory}
              title={pickLang('আমার ছুটির আবেদনের তালিকা', 'My Leave Applications')}
            />
          </div>
        </div>
      )}

      {/* ROLE 4: STUDENT DASHBOARD (Strictly Own Data — Zero Fallback to students[0]) */}
      {isStudent && (
        <section className="space-y-4">
          {!scopedStudent ? (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 text-center space-y-2">
              <p className="text-sm font-bold text-slate-900">
                {pickLang('শিক্ষার্থী প্রোফাইল সংযুক্ত নয়', 'Student Profile Not Linked')}
              </p>
              <p className="text-xs text-slate-600">
                {pickLang(
                  'আপনার অ্যাকাউন্টের সাথে কোনো শিক্ষার্থী রেকর্ড সংযুক্ত হয়নি। প্রধান শিক্ষকের কার্যালয়ে যোগাযোগ করুন।',
                  'No student record is linked to your account yet. Please contact the school office.'
                )}
              </p>
            </div>
          ) : (
            <>
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-base sm:text-lg font-bold text-slate-900">
                    {language === 'bn'
                      ? scopedStudent.nameBangla
                      : scopedStudent.nameEnglish || scopedStudent.nameBangla}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                    {getClassNameLocalized(scopedStudent.classId, language)} ·{' '}
                    {getSectionNameLocalized(scopedStudent.section, language)} ·{' '}
                    {t('rollLabel')}: {formatNumLoc(scopedStudent.rollNo)} ·{' '}
                    {pickLang('ভর্তি নং:', 'ID:')} {scopedStudent.admissionNo}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold inline-flex items-center gap-1 ${
                      studentScopeStats?.admitEligible ? 'text-emerald-800' : 'text-amber-700'
                    }`}
                  >
                    {studentScopeStats?.admitEligible ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        {pickLang('প্রবেশপত্র প্রস্তুত', 'Admit Card Eligible')}
                      </>
                    ) : (
                      <>
                        <Clock className="w-4 h-4" />
                        {pickLang('প্রবেশপত্র অপেক্ষমাণ', 'Admit Card Pending')}
                      </>
                    )}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white p-4 rounded-2xl border border-slate-200">
                  <div className="text-xs font-semibold text-slate-500">
                    {pickLang('আমার উপস্থিতি', 'My Attendance')}
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-emerald-900 font-mono tabular-nums">
                    {formatNumLoc(studentScopeStats?.att.percentage ?? 0)}%
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                    {pickLang('উপস্থিত:', 'Present:')} {formatNumLoc(studentScopeStats?.att.present ?? 0)} ·{' '}
                    {pickLang('অনুপস্থিত:', 'Absent:')} {formatNumLoc(studentScopeStats?.att.absent ?? 0)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('examinations')}
                  className="bg-white p-4 rounded-2xl border border-slate-200 text-left hover:border-emerald-700/50 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">
                      {pickLang('প্রকাশিত ফলাফল (জিপিএ)', 'Published Result (GPA)')}
                    </span>
                    <Award className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                    {studentScopeStats?.latestResult
                      ? localizeDigits(studentScopeStats.latestResult.gpa.toFixed(2), language)
                      : pickLang('অপ্রকাশিত', 'Pending')}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {studentScopeStats?.latestResult
                      ? `${pickLang('গ্রেড:', 'Grade:')} ${studentScopeStats.latestResult.grade}`
                      : pickLang('ফলাফল প্রকাশিত হলে এখানে দেখা যাবে', 'Will appear once published')}
                  </p>
                </button>

                <HomeLeaveSummaryCard
                  mode="apply"
                  pendingCount={studentPendingLeavesCount}
                  totalCount={studentLeaveHistory.length}
                  onOpenModal={() => setIsLeaveModalOpen(true)}
                />
              </div>

              {/* Student Class Routine & Published Exam Schedule Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                    <BookOpen className="w-4 h-4 text-emerald-800" />
                    {pickLang('আমার ক্লাস রুটিন', 'My Class Routine')}
                  </h3>
                  {studentClassRoutineSlots.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      {pickLang('শ্রেণি রুটিন এখনও সংযুক্ত হয়নি।', 'Class routine not scheduled yet.')}
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs max-h-56 overflow-y-auto">
                      {studentClassRoutineSlots.slice(0, 8).map((slot) => {
                        const sub = subjects.find((sb) => sb.id === slot.subjectId);
                        return (
                          <div key={slot.id} className="py-2 flex items-center justify-between gap-2">
                            <div>
                              <div className="font-bold text-slate-800">
                                {sub ? pickLang(sub.nameBangla, sub.nameEnglish) : slot.subjectName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {slot.dayOfWeek} · {slot.teacherName}
                              </div>
                            </div>
                            <span className="font-mono tabular-nums text-slate-700 font-semibold">
                              {formatTime12HourLocalized(slot.startTime, language)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-emerald-800" />
                      {pickLang('প্রকাশিত পরীক্ষার সময়সূচি', 'Published Exam Schedule')}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('routines')}
                      className="text-xs font-bold text-emerald-800 cursor-pointer"
                    >
                      {pickLang('সম্পূর্ণ রুটিন →', 'Full Routine →')}
                    </button>
                  </div>
                  {!studentScopeStats?.publishedRoutines.length ? (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      {pickLang('আপনার শ্রেণির পরীক্ষার রুটিন প্রকাশিত হয়নি।', 'Routine Not Published')}
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs max-h-56 overflow-y-auto">
                      {studentScopeStats.publishedRoutines.map((rtn: any) => (
                        <div key={rtn.id} className="py-2 flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900">
                              {language === 'bn' ? rtn.examNameBangla : rtn.examNameEnglish}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                              {formatDateLoc(rtn.startDate)} – {formatDateLoc(rtn.endDate)}
                            </div>
                          </div>
                          <span className="text-emerald-800 font-bold">
                            {pickLang('প্রকাশিত', 'Published')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Student 1-5 Hour Leave Application & History */}
              <div id="student-leave-section" className="space-y-4 pt-1">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                  <LeaveApplicationFormCard mode="student" student={scopedStudent} />
                  <ApplicantLeaveHistoryList
                    applications={studentLeaveHistory}
                    title={pickLang('আমার ছুটির আবেদনের তালিকা', 'My Leave Applications')}
                  />
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* ROLE 5: GUARDIAN DASHBOARD FALLBACK (Strictly Linked Children & Verified Receipts Only) */}
      {isGuardian && (
        <section className="space-y-4">
          {guardianChildren.length === 0 ? (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {pickLang('কোনো সন্তান সংযুক্ত নেই', 'No Linked Children Yet')}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {pickLang(
                    'অভিভাবক পোর্টাল থেকে সন্তান সংযুক্তির আবেদন জমা দিন।',
                    'Submit a child verification request in the Guardian Portal.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('guardian_portal')}
                className="px-4 py-2 rounded-xl bg-emerald-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>{pickLang('অভিভাবক পোর্টাল খুলুন', 'Open Guardian Portal')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            selectedGuardianChild && (
              <>
                <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-base font-bold text-slate-900">
                      {language === 'bn'
                        ? selectedGuardianChild.nameBangla
                        : selectedGuardianChild.nameEnglish || selectedGuardianChild.nameBangla}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                      {getClassNameLocalized(selectedGuardianChild.classId, language)} ·{' '}
                      {getSectionNameLocalized(selectedGuardianChild.section, language)} ·{' '}
                      {t('rollLabel')}: {formatNumLoc(selectedGuardianChild.rollNo)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {guardianChildren.length > 1 && (
                      <select
                        value={selectedGuardianChild.id}
                        onChange={(e) => setSelectedGuardianChildId(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800"
                      >
                        {guardianChildren.map((c) => (
                          <option key={c.id} value={c.id}>
                            {pickLang(c.nameBangla, c.nameEnglish || c.nameBangla)}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveTab('guardian_portal')}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{pickLang('সম্পূর্ণ অভিভাবক পোর্টাল', 'Open Guardian Portal')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <div className="text-xs font-semibold text-slate-500">
                      {pickLang('উপস্থিতি', 'Attendance')}
                    </div>
                    <div className="mt-2 text-2xl font-extrabold text-emerald-900 font-mono tabular-nums">
                      {formatNumLoc(selectedGuardianChildSummary?.attendanceSummary.percentage ?? 0)}%
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <div className="text-xs font-semibold text-slate-500">
                      {pickLang('প্রকাশিত জিপিএ', 'Published GPA')}
                    </div>
                    <div className="mt-2 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                      {selectedGuardianChildSummary?.latestPublishedResult
                        ? localizeDigits(selectedGuardianChildSummary.latestPublishedResult.gpa.toFixed(2), language)
                        : '—'}
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <div className="text-xs font-semibold text-slate-500">
                      {pickLang('যাচাইকৃত রসিদ পরিশোধ', 'Verified Receipts Paid')}
                    </div>
                    <div className="mt-2 text-xl font-extrabold text-emerald-800 font-mono tabular-nums">
                      {formatMoneyLoc(selectedGuardianChildSummary?.totalPaid ?? 0)}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                      {formatNumLoc(selectedGuardianChildSummary?.verifiedReceiptsCount ?? 0)}{' '}
                      {pickLang('টি অনুমোদিত রসিদ', 'verified')}
                    </p>
                  </div>
                  <HomeLeaveSummaryCard
                    mode="apply"
                    pendingCount={guardianPendingLeavesCount}
                    totalCount={guardianLeaveHistory.length}
                    onOpenModal={() => setIsLeaveModalOpen(true)}
                  />
                </div>
              </>
            )
          )}
        </section>
      )}

      {/* Home Dashboard Leave Quick Modal (Role-Aware: Review for Headteacher/Admin, Apply for Staff/Student/Guardian) */}
      <HomeLeaveQuickModal
        isOpen={isLeaveModalOpen}
        onClose={() => setIsLeaveModalOpen(false)}
        mode={isHeadteacher || isAdmin ? 'review' : 'apply'}
        applicantMode={isStaff ? 'staff' : isGuardian ? 'guardian' : 'student'}
        student={scopedStudent}
        staff={scopedStaff}
        guardianChildren={guardianChildren}
        defaultChildId={selectedGuardianChild?.id}
        applicantApplications={
          isStaff ? staffLeaveHistory : isGuardian ? guardianLeaveHistory : studentLeaveHistory
        }
        onOpenNotifications={
          isHeadteacher || isAdmin ? () => setActiveTab('notice_board') : undefined
        }
      />
    </div>
  );
};
