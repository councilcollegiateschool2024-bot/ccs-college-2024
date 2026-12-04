import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import { AttendanceStatus, Student } from '../types';
import { SchoolHeader } from '../components/SchoolHeader';
import { UserAvatar } from '../components/common/UserAvatar';
import { BangladeshPhoneInput } from '../components/common/BangladeshPhoneInput';
import {
  CalendarCheck,
  Check,
  Clock,
  Save,
  MessageSquare,
  AlertTriangle,
  Printer,
  ShieldCheck,
  Calendar,
  Lock,
  History,
  Search,
  RotateCcw,
  X,
  UserCheck,
  CheckCircle2,
  Send,
  MapPin,
  Settings,
} from 'lucide-react';
import { smsService, getStoredAuthToken } from '../utils/apiClient';
import {
  formatTime12HourLocalized,
  isWeeklyHolidayDate,
  isAttendanceDeadlinePassed,
  getWeekdayName,
  localizeDigits,
  getDhakaNow,
  calculateDistanceMeters,
  SCHOOL_COORDINATES,
  formatDurationMinutes,
} from '../utils/dateUtils';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  getDesignationLocalized,
} from '../data/translations';
import { HeadteacherAttendanceCorrectionModal } from '../components/attendance/HeadteacherAttendanceCorrectionModal';
import { DailyAbsenceReportPanel } from '../components/attendance/DailyAbsenceReportPanel';
import { MonthlyAbsenceReportPanel } from '../components/attendance/MonthlyAbsenceReportPanel';
import { StudentAttendanceHistoryPanel } from '../components/attendance/StudentAttendanceHistoryPanel';
import { TeacherAttendanceHistoryPanel } from '../components/attendance/TeacherAttendanceHistoryPanel';
import { TeacherMonthlyAttendanceCalendar } from '../components/attendance/TeacherMonthlyAttendanceCalendar';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

export type AttendanceSubTab =
  | 'all_classes_att'
  | 'student_history'
  | 'monthly_absence_report'
  | 'teacher_attendance'
  | 'teacher_history'
  | 'monthly_teacher_calendar'
  // Backwards-compatible aliases
  | 'daily_report'
  | 'daily_absence_report'
  | 'daily_sheet'
  | 'absent_report'
  | 'monthly_report'
  | 'monthly_preview';

type NormalizedAttendanceTab =
  | 'all_classes_att'
  | 'student_history'
  | 'monthly_absence_report'
  | 'teacher_attendance'
  | 'teacher_history'
  | 'monthly_teacher_calendar'
  | 'daily_report'
  | 'daily_absence_report';

interface AttendanceScreenProps {
  initialTab?: AttendanceSubTab;
  onOpenAttendanceSettings?: () => void;
  onBack?: () => void;
}

const normalizeTab = (tab?: AttendanceSubTab): NormalizedAttendanceTab => {
  switch (tab) {
    case 'daily_report':
      return 'daily_report';
    case 'daily_absence_report':
    case 'absent_report':
      return 'daily_absence_report';
    case 'monthly_absence_report':
    case 'monthly_report':
      return 'monthly_absence_report';
    case 'student_history':
    case 'monthly_preview':
      return 'student_history';
    case 'teacher_attendance':
      return 'teacher_attendance';
    case 'teacher_history':
      return 'teacher_history';
    case 'monthly_teacher_calendar':
      return 'monthly_teacher_calendar';
    case 'all_classes_att':
    case 'daily_sheet':
    default:
      return 'all_classes_att';
  }
};

export const AttendanceScreen: React.FC<AttendanceScreenProps> = ({
  initialTab,
  onOpenAttendanceSettings,
  onBack,
}) => {
  const {
    students,
    teachers,
    staffMembers,
    classes,
    sections,
    studentAttendance,
    teacherAttendance,
    staffAttendance,
    refreshAttendanceRecords,
    leaveApplications,
    saveStudentAttendance,
    teacherCheckIn,
    teacherCheckOut,
    markTeacherStatus,
    staffCheckIn,
    staffCheckOut,
    markStaffStatus,
    schedule,
    campusConfig,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
    currentRole,
    isAuthenticated,
    schoolInfo,
    isDateHolidayOrOff,
    getScreenState,
    setScreenState,
    t,
  } = useSchool();

  const savedAttState = getScreenState('attendance_screen', {
    activeTab: undefined as NormalizedAttendanceTab | undefined,
    selectedClass: 'all',
    selectedSection: 'all',
    searchQuery: '',
    teacherSearchQuery: '',
    selectedDate: getDhakaNow().dateISO,
  });

  // Active Screen Tab (Default: Student Attendance)
  const [activeTab, setActiveTab] = useState<NormalizedAttendanceTab>(() =>
    initialTab ? normalizeTab(initialTab) : savedAttState.activeTab || 'all_classes_att'
  );

  useEffect(() => {
    if (initialTab) {
      setActiveTab(normalizeTab(initialTab));
    }
  }, [initialTab]);

  // Modals state (only Audit, SMS Draft, Headteacher Correction)
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);

  // Live Asia/Dhaka Clock State
  const [dhakaTime, setDhakaTime] = useState(getDhakaNow());
  useEffect(() => {
    const timer = setInterval(() => {
      setDhakaTime(getDhakaNow());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Filter State
  const [selectedClass, setSelectedClass] = useState<string>(savedAttState.selectedClass);
  const [selectedSection, setSelectedSection] = useState<string>(savedAttState.selectedSection);
  const [searchQuery, setSearchQuery] = useState<string>(savedAttState.searchQuery);
  const [teacherSearchQuery, setTeacherSearchQuery] = useState<string>(savedAttState.teacherSearchQuery || '');
  const [selectedDate, setSelectedDate] = useState<string>(savedAttState.selectedDate);
  const [teacherTimeInput, setTeacherTimeInput] = useState<string>(() => getDhakaNow().timeHHMM);

  useEffect(() => {
    setScreenState('attendance_screen', {
      activeTab,
      selectedClass,
      selectedSection,
      searchQuery,
      teacherSearchQuery,
      selectedDate,
    });
  }, [activeTab, selectedClass, selectedSection, searchQuery, teacherSearchQuery, selectedDate, setScreenState]);

  // Geolocation & Campus Geofence State
  const [geofenceState, setGeofenceState] = useState<{
    status: 'idle' | 'checking' | 'inside' | 'outside' | 'error';
    distanceMeters: number | null;
    userCoords: { latitude: number; longitude: number } | null;
    errorMessage: string | null;
  }>({
    status: 'idle',
    distanceMeters: null,
    userCoords: null,
    errorMessage: null,
  });

  // Daily Sheet State
  const [attendanceSheet, setAttendanceSheet] = useState<
    Array<{
      studentId: string;
      classId: string;
      section: string;
      rollNo: number;
      nameBangla: string;
      nameEnglish: string;
      admissionNo: string;
      mobile: string;
      guardianName: string;
      status: AttendanceStatus;
      timeIn?: string;
      lateMinutes?: number;
      remarks: string;
    }>
  >([]);

  const [auditReason, setAuditReason] = useState<string>('');
  const [showAuditModal, setShowAuditModal] = useState<boolean>(false);
  const [showSmsDraftModal, setShowSmsDraftModal] = useState<boolean>(false);
  const [selectedAbsentStudent, setSelectedAbsentStudent] = useState<Student | null>(null);
  const [smsRecipientPhone, setSmsRecipientPhone] = useState<string>('');
  const [smsDraftText, setSmsDraftText] = useState<string>('');
  const [sendingDirectSms, setSendingDirectSms] = useState<boolean>(false);
  const [directSmsFeedback, setDirectSmsFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [notificationStatus, setNotificationStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setNotificationStatus({ type, message });
    setTimeout(() => setNotificationStatus(null), 4500);
  };

  const isFridayHoliday = isWeeklyHolidayDate(selectedDate, schedule.weeklyHolidays);
  const holidayCheck = isDateHolidayOrOff(selectedDate);
  const isHolidayOrClosure = isFridayHoliday || holidayCheck.isOff || holidayCheck.isAcademicHoliday;
  const dayName = getWeekdayName(selectedDate, language);

  // Check if normal attendance deadline (08:30 AM Asia/Dhaka) is reached or passed
  const isPastDeadline = isAttendanceDeadlinePassed(
    selectedDate,
    schedule.studentAttendanceDeadline || '08:30',
    dhakaTime
  );

  // Track unsaved per-student edits so background sync doesn't clobber active marking before Save
  const dirtyStudentIdsRef = React.useRef<Set<string>>(new Set());

  useEffect(() => {
    dirtyStudentIdsRef.current.clear();
    if (isAuthenticated) {
      refreshAttendanceRecords(selectedDate);
    }
  }, [selectedDate, isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated && isPastDeadline && !isHolidayOrClosure) {
      refreshAttendanceRecords(selectedDate);
    }
  }, [isPastDeadline, isHolidayOrClosure, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const syncInterval = setInterval(() => {
      refreshAttendanceRecords(selectedDate);
    }, 30000);
    return () => clearInterval(syncInterval);
  }, [selectedDate, isAuthenticated]);

  // Canonical class order (Play, Nursery, Class 1 .. Class 5)
  const classOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    classes.forEach((c, idx) => map.set(c.id, idx));
    return map;
  }, [classes]);

  // All active enrolled students across every class (matching optional filters — no Group A/B selector UI)
  const enrolledStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        if (s.status !== 'active') return false;
        if (selectedClass !== 'all' && s.classId !== selectedClass) return false;
        if (selectedSection !== 'all' && (s.section || 'A') !== selectedSection) return false;
        if (q) {
          return (
            s.nameBangla.toLowerCase().includes(q) ||
            s.nameEnglish.toLowerCase().includes(q) ||
            String(s.rollNo).includes(q) ||
            (s.admissionNo || '').toLowerCase().includes(q) ||
            (s.mobile || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const ordA = classOrderMap.get(a.classId) ?? 99;
        const ordB = classOrderMap.get(b.classId) ?? 99;
        if (ordA !== ordB) return ordA - ordB;
        const secA = (a.section || 'A').localeCompare(b.section || 'A');
        if (secA !== 0) return secA;
        return a.rollNo - b.rollNo;
      });
  }, [students, selectedClass, selectedSection, searchQuery, classOrderMap]);

  // Active registered teachers & staff (separate from students)
  const activeTeachers = useMemo(() => {
    const q = teacherSearchQuery.trim().toLowerCase();
    return teachers
      .filter((tch) => {
        if (tch.accountDeleted || tch.isSubAccountDisabled || tch.status === 'inactive') return false;
        if (q) {
          return (
            (tch.nameBangla || '').toLowerCase().includes(q) ||
            (tch.nameEnglish || '').toLowerCase().includes(q) ||
            (tch.employeeId || '').toLowerCase().includes(q) ||
            (tch.designation || '').toLowerCase().includes(q) ||
            (tch.mobile || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (a.nameEnglish || '').localeCompare(b.nameEnglish || ''));
  }, [teachers, teacherSearchQuery]);

  const activeStaffMembers = useMemo(() => {
    const q = teacherSearchQuery.trim().toLowerCase();
    return staffMembers
      .filter((stf) => {
        if ((stf as any).accountDeleted || (stf as any).isSubAccountDisabled || stf.status === 'inactive') return false;
        if (q) {
          return (
            (stf.nameBangla || '').toLowerCase().includes(q) ||
            (stf.nameEnglish || '').toLowerCase().includes(q) ||
            (stf.employeeId || '').toLowerCase().includes(q) ||
            (stf.designation || '').toLowerCase().includes(q) ||
            (stf.mobile || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (a.nameEnglish || '').localeCompare(b.nameEnglish || ''));
  }, [staffMembers, teacherSearchQuery]);

  const approvedLeaveTeacherIds = useMemo(() => {
    const set = new Set<string>();
    leaveApplications.forEach((l) => {
      if (
        l.status === 'approved' &&
        (l.applicantType === 'teacher' || l.applicantType === 'staff') &&
        selectedDate >= l.startDate &&
        selectedDate <= l.endDate
      ) {
        if (l.applicantId) set.add(l.applicantId);
      }
    });
    return set;
  }, [leaveApplications, selectedDate]);

  const teacherAndStaffRows = useMemo(() => {
    const recByTeacher = new Map<string, (typeof teacherAttendance)[number]>();
    teacherAttendance.forEach((r) => {
      if (r.date === selectedDate) {
        recByTeacher.set(r.teacherId, r);
      }
    });
    const recByStaff = new Map<string, (typeof staffAttendance)[number]>();
    staffAttendance.forEach((r) => {
      if (r.date === selectedDate) {
        recByStaff.set(r.staffId, r);
      }
    });

    const teacherRows = activeTeachers.map((teacher) => {
      const rec = recByTeacher.get(teacher.id);
      let resolvedStatus = rec?.status || 'not_marked';
      if ((resolvedStatus === 'not_marked' || resolvedStatus === 'absent') && approvedLeaveTeacherIds.has(teacher.id)) {
        resolvedStatus = 'on_leave';
      }
      return {
        entityType: 'teacher' as const,
        person: teacher,
        record: rec,
        resolvedStatus,
      };
    });

    const staffRows = activeStaffMembers.map((stf) => {
      const rec = recByStaff.get(stf.id);
      let resolvedStatus = rec?.status || 'not_marked';
      if ((resolvedStatus === 'not_marked' || resolvedStatus === 'absent') && approvedLeaveTeacherIds.has(stf.id)) {
        resolvedStatus = 'on_leave';
      }
      return {
        entityType: 'staff' as const,
        person: stf,
        record: rec,
        resolvedStatus,
      };
    });

    return [...teacherRows, ...staffRows];
  }, [activeTeachers, activeStaffMembers, teacherAttendance, staffAttendance, selectedDate, approvedLeaveTeacherIds]);

  const teacherStats = useMemo(() => {
    const total = teacherAndStaffRows.length;
    const onTime = teacherAndStaffRows.filter((r) => r.resolvedStatus === 'present').length;
    const late = teacherAndStaffRows.filter((r) => r.resolvedStatus === 'late').length;
    const absent = isHolidayOrClosure
      ? 0
      : teacherAndStaffRows.filter((r) => r.resolvedStatus === 'absent').length;
    const onLeave = teacherAndStaffRows.filter((r) => r.resolvedStatus === 'on_leave').length;
    return { total, present: onTime + late, onTime, late, absent, onLeave };
  }, [teacherAndStaffRows, isHolidayOrClosure]);

  // Approved leaves covering selectedDate (Approved leave must NEVER be counted as absence)
  const approvedLeaveStudentIds = useMemo(() => {
    const set = new Set<string>();
    leaveApplications.forEach((l) => {
      if (
        l.status === 'approved' &&
        (l.applicantType === 'student' || !l.applicantType) &&
        selectedDate >= l.startDate &&
        selectedDate <= l.endDate
      ) {
        if (l.applicantId) set.add(l.applicantId);
      }
    });
    return set;
  }, [leaveApplications, selectedDate]);

  // Verify GPS Location (Strict 0 to 100 Metres)
  const checkCampusLocation = () => {
    if (!navigator.geolocation) {
      setGeofenceState({
        status: 'error',
        distanceMeters: null,
        userCoords: null,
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
        const { latitude, longitude } = pos.coords;
        const dist = calculateDistanceMeters(latitude, longitude, campusLat, campusLng);
        const inside = dist <= maxRadius;

        setGeofenceState({
          status: inside ? 'inside' : 'outside',
          distanceMeters: dist,
          userCoords: { latitude, longitude },
          errorMessage: null,
        });
      },
      (err) => {
        const msg =
          err.code === 1
            ? pickLang(
                'ব্রাউজার বা ডিভাইসে লোকেশন অনুমতি বাতিল করা হয়েছে। হাজিরা দিতে লোকেশন অনুমতি চালু করুন।',
                'Location permission denied. Enable GPS permission to verify campus location.'
              )
            : err.code === 3
            ? pickLang(
                'জিপিএস লোকেশন নিতে সময়সীমা শেষ হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।',
                'GPS location request timed out. Please try refreshing GPS.'
              )
            : pickLang(
                'আপনার ডিভাইসের লোকেশন পাওয়া যায়নি। দয়া করে জিপিএস চালু করে আবার চেষ্টা করুন।',
                'GPS location is currently unavailable. Please enable location services and retry.'
              );
        setGeofenceState({
          status: 'error',
          distanceMeters: null,
          userCoords: null,
          errorMessage: msg,
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    checkCampusLocation();
  }, [campusConfig]);

  // Sync attendance sheet from deduplicated records + active enrolled students across ALL filtered classes
  useEffect(() => {
    const recordByStudentId = new Map<string, (typeof studentAttendance)[number]>();
    studentAttendance.forEach((r) => {
      if (r.date !== selectedDate) return;
      const prev = recordByStudentId.get(r.studentId);
      if (
        !prev ||
        (r.status !== 'not_marked' && prev.status === 'not_marked') ||
        (r.auditTrail?.length || 0) >= (prev.auditTrail?.length || 0)
      ) {
        recordByStudentId.set(r.studentId, r);
      }
    });

    setAttendanceSheet((prevSheet) => {
      const prevById = new Map(prevSheet.map((row) => [row.studentId, row]));
      return enrolledStudents.map((student) => {
        if (dirtyStudentIdsRef.current.has(student.id)) {
          const dirtyRow = prevById.get(student.id);
          if (dirtyRow) return dirtyRow;
        }
        const match = recordByStudentId.get(student.id);
        let resolvedStatus: AttendanceStatus = match ? match.status : 'not_marked';
        if ((resolvedStatus === 'not_marked' || resolvedStatus === 'absent') && approvedLeaveStudentIds.has(student.id)) {
          resolvedStatus = 'leave';
        }
        const actualTime = match?.timeIn || (match as any)?.checkInTime || undefined;

        return {
          studentId: student.id,
          classId: student.classId,
          section: student.section || 'A',
          rollNo: student.rollNo,
          nameBangla: student.nameBangla,
          nameEnglish: student.nameEnglish,
          admissionNo: student.admissionNo || '',
          mobile: student.mobile,
          guardianName: student.guardianName,
          status: resolvedStatus,
          timeIn: actualTime,
          lateMinutes: match?.lateMinutes,
          remarks: match?.remarks || '',
        };
      });
    });
  }, [enrolledStudents, selectedDate, studentAttendance, approvedLeaveStudentIds]);

  // Status counts for Summary Dashboard:
  // Total Present = On-time Present + Late (combined)
  // Total Late = Late (shown separately)
  // Total Absent = Absent (shown separately)
  // Approved Leave = Leave / Excused (shown separately, never counted as Absence)
  const totalEnrolled = attendanceSheet.length;
  const onTimePresentCount = attendanceSheet.filter((s) => s.status === 'present').length;
  const lateCount = attendanceSheet.filter((s) => s.status === 'late').length;
  const totalPresentCombined = onTimePresentCount + lateCount;
  const absentCount = attendanceSheet.filter((s) => s.status === 'absent').length;
  const leaveCount = attendanceSheet.filter((s) => s.status === 'leave' || s.status === 'excused').length;
  const notMarkedCount = attendanceSheet.filter((s) => s.status === 'not_marked').length;
  const eligibleCount = Math.max(0, totalEnrolled - leaveCount);
  const attendanceRate =
    eligibleCount > 0 ? Math.min(100, Math.round((totalPresentCombined / eligibleCount) * 100)) : 0;

  // Silent background GPS verification honoring Settings -> Attendance Settings -> Campus GPS & Geofence
  const allowedBypassRoles = campusConfig?.bypassAllowedRoles || ['headteacher', 'admin'];
  const roleCanBypassGps =
    campusConfig?.officialBypassEnabled !== false &&
    allowedBypassRoles.includes(currentRole as any);
  const isPresentActionAllowed =
    campusConfig?.gpsEnabled === false ||
    (geofenceState.status !== 'outside' && geofenceState.status !== 'error') ||
    roleCanBypassGps;

  const getGeofenceWarning = () =>
    geofenceState.status === 'error'
      ? geofenceState.errorMessage ||
        pickLang(
          'জিপিএস লোকেশন যাচাই করা যায়নি। অনুগ্রহ করে লোকেশন অনুমতি চালু করে জিপিএস রিফ্রেশ করুন।',
          'GPS location could not be verified. Please enable location permissions and refresh GPS.'
        )
      : pickLang(
          `সতর্কতা: আপনি স্কুল ক্যাম্পাসের অনুমোদিত সীমানার বাইরে অবস্থান করছেন (${
            geofenceState.distanceMeters !== null ? localizeDigits(geofenceState.distanceMeters, 'bn') : 'অজ্ঞাত'
          } মিটার)।`,
          `Warning: You are outside the school campus geofence (${
            geofenceState.distanceMeters !== null ? geofenceState.distanceMeters : 'unknown'
          } m).`
        );

  // Auto-capture check-in timestamp and enforce 08:10 AM cutoff (even if student was previously Absent!)
  const handleMarkPresentWithAutoTime = (studentId: string) => {
    if (!isPresentActionAllowed) {
      showNotice('error', getGeofenceWarning());
      return;
    }

    const currentCheckInTime = dhakaTime.timeHHMM;
    const [h, m] = currentCheckInTime.split(':').map(Number);
    const [cutoffH, cutoffM] = (schedule.studentLateCutoff || '08:10').split(':').map(Number);

    const isToday = selectedDate === dhakaTime.dateISO;
    const isLate = isToday ? h * 60 + m >= cutoffH * 60 + cutoffM : false;
    const newStatus: AttendanceStatus = isLate ? 'late' : 'present';
    const lateMins = isLate ? Math.max(0, h * 60 + m - (cutoffH * 60 + cutoffM)) : 0;

    dirtyStudentIdsRef.current.add(studentId);
    setAttendanceSheet((prev) =>
      prev.map((s) => {
        if (s.studentId !== studentId) return s;
        return {
          ...s,
          status: newStatus,
          timeIn: currentCheckInTime,
          lateMinutes: lateMins,
        };
      })
    );
  };

  // Change individual student status manually
  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    if ((status === 'present' || status === 'late') && !isPresentActionAllowed) {
      showNotice('error', getGeofenceWarning());
      return;
    }

    const [cutoffH, cutoffM] = (schedule.studentLateCutoff || '08:10').split(':').map(Number);

    dirtyStudentIdsRef.current.add(studentId);
    setAttendanceSheet((prev) =>
      prev.map((s) => {
        if (s.studentId !== studentId) return s;
        let timeIn = s.timeIn;
        let lateMins = s.lateMinutes || 0;
        if (status === 'present') {
          timeIn = dhakaTime.timeHHMM;
          lateMins = 0;
        } else if (status === 'late') {
          timeIn = dhakaTime.timeHHMM;
          const [h, m] = timeIn.split(':').map(Number);
          lateMins = Math.max(0, h * 60 + m - (cutoffH * 60 + cutoffM));
        } else if (status === 'absent' || status === 'excused' || status === 'leave') {
          timeIn = undefined;
          lateMins = 0;
        }
        return { ...s, status, timeIn, lateMinutes: lateMins };
      })
    );
  };

  // Mark all displayed students present with live Dhaka timestamp (enforcing 08:10 cutoff, preserving Approved Leave)
  const handleMarkAllPresent = () => {
    if (!isPresentActionAllowed) {
      const radiusLabel = campusConfig?.radiusMeters || 1000;
      showNotice(
        'error',
        pickLang(
          `সতর্কতা: আপনি স্কুল ক্যাম্পাসের ${localizeDigits(radiusLabel, 'bn')} মিটার সীমানার বাইরে অবস্থান করছেন।`,
          `Warning: You are outside the ${radiusLabel}m school campus boundary.`
        )
      );
      return;
    }

    const currentCheckInTime = dhakaTime.timeHHMM;
    const [h, m] = currentCheckInTime.split(':').map(Number);
    const [cutoffH, cutoffM] = (schedule.studentLateCutoff || '08:10').split(':').map(Number);
    const isToday = selectedDate === dhakaTime.dateISO;
    const isLate = isToday ? h * 60 + m >= cutoffH * 60 + cutoffM : false;
    const autoStatus: AttendanceStatus = isLate ? 'late' : 'present';
    const lateMins = isLate ? Math.max(0, h * 60 + m - (cutoffH * 60 + cutoffM)) : 0;

    setAttendanceSheet((prev) =>
      prev.map((s) => {
        if (s.status === 'leave' || s.status === 'excused' || approvedLeaveStudentIds.has(s.studentId)) {
          return s;
        }
        dirtyStudentIdsRef.current.add(s.studentId);
        return {
          ...s,
          status: autoStatus,
          timeIn: currentCheckInTime,
          lateMinutes: lateMins,
        };
      })
    );
  };

  const handleSaveAttendance = () => {
    const existingForScope = studentAttendance.filter(
      (r) =>
        r.date === selectedDate &&
        (selectedClass === 'all' || r.classId === selectedClass) &&
        (selectedSection === 'all' || r.section === selectedSection)
    );
    if (isPastDeadline || existingForScope.length > 0) {
      setShowAuditModal(true);
    } else {
      executeSave(pickLang('দৈনিক রুটিনমাফিক শ্রেণি হাজিরা গ্রহণ', 'Routine daily class attendance submission'));
    }
  };

  const executeSave = async (reason: string) => {
    dirtyStudentIdsRef.current.clear();
    setShowAuditModal(false);
    setAuditReason('');
    showNotice(
      'success',
      pickLang(
        'হাজিরা ও ডিজিটাল অডিট লগ সফলভাবে সংরক্ষিত হয়েছে!',
        'Attendance successfully saved and logged in audit trail!'
      )
    );
    const syncRes = await saveStudentAttendance(
      selectedDate,
      selectedClass,
      selectedSection,
      attendanceSheet.map((s) => ({
        studentId: s.studentId,
        classId: s.classId,
        section: s.section,
        rollNo: s.rollNo,
        status: s.status,
        timeIn: s.timeIn,
        remarks: s.remarks,
      })),
      reason
    );
    const smsSum = syncRes?.smsDeliverySummary;
    if (smsSum?.triggered && smsSum.sentCount > 0) {
      showNotice(
        'success',
        pickLang(
          `হাজিরা সংরক্ষিত হয়েছে · ${formatNumLoc(smsSum.sentCount)} জন অনুপস্থিত শিক্ষার্থীর অভিভাবককে স্বয়ংক্রিয় SMS পাঠানো হয়েছে!`,
          `Attendance saved · Automated absent SMS sent to ${smsSum.sentCount} guardian(s)!`
        )
      );
    } else if (smsSum?.triggered && smsSum.failedCount > 0 && smsSum.sentCount === 0) {
      showNotice(
        'error',
        pickLang(
          `হাজিরা সংরক্ষিত হয়েছে, তবে অনুপস্থিত SMS পাঠানো ব্যর্থ হয়েছে (${smsSum.details?.[0]?.error || 'SMSGat ত্রুটি'})।`,
          `Attendance saved, but automated absent SMS failed (${smsSum.details?.[0]?.error || 'SMSGat error'}).`
        )
      );
    }
  };

  // Compute statistics across all 7 classes for selected date (strictly invariant & deduplicated)
  const classesAbsentSummary = useMemo(() => {
    const recByStudent = new Map<string, (typeof studentAttendance)[number]>();
    studentAttendance.forEach((r) => {
      if (r.date === selectedDate) {
        recByStudent.set(r.studentId, r);
      }
    });

    return classes.map((cls) => {
      const classEnrolled = students.filter((s) => s.classId === cls.id && s.status === 'active');
      let present = 0;
      let late = 0;
      let absent = 0;
      let leave = 0;
      let notMarked = 0;

      classEnrolled.forEach((student) => {
        const match = recByStudent.get(student.id);
        let resolvedStatus: AttendanceStatus = match?.status || 'not_marked';
        if ((resolvedStatus === 'not_marked' || resolvedStatus === 'absent') && approvedLeaveStudentIds.has(student.id)) {
          resolvedStatus = 'leave';
        }

        if (resolvedStatus === 'present') present += 1;
        else if (resolvedStatus === 'late') late += 1;
        else if (resolvedStatus === 'absent') absent += 1;
        else if (resolvedStatus === 'excused' || resolvedStatus === 'leave') leave += 1;
        else notMarked += 1;
      });

      const enrolledTotal = classEnrolled.length;
      const totalPresentClass = present + late;
      const eligibleClass = Math.max(0, enrolledTotal - leave);
      const rate = eligibleClass > 0 ? Math.min(100, Math.round((totalPresentClass / eligibleClass) * 100)) : 0;

      return {
        class: cls,
        enrolledTotal,
        present,
        late,
        totalPresentClass,
        absent,
        leave,
        notMarked,
        rate,
      };
    });
  }, [classes, students, studentAttendance, selectedDate, approvedLeaveStudentIds]);

  const statusLabel = (st: AttendanceStatus) => {
    if (st === 'not_marked') return pickLang('অনির্ধারিত', 'Not Marked');
    if (st === 'present') return pickLang('উপস্থিত', 'Present');
    if (st === 'late') return pickLang('বিলম্ব (লেট)', 'Late');
    if (st === 'absent') return pickLang('অনুপস্থিত', 'Absent');
    return pickLang('ছুটি', 'Leave');
  };

  const statusBtnP = language === 'bn' ? 'উ' : 'P';
  const statusBtnL = language === 'bn' ? 'বি' : 'L';
  const statusBtnA = language === 'bn' ? 'অ' : 'A';
  const statusBtnE = language === 'bn' ? 'ছু' : 'Lve';

  const schoolDisplayName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);
  const headteacherName = pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish);

  const selectedStudentClassId =
    selectedAbsentStudent?.classId || (selectedClass !== 'all' ? selectedClass : 'class_1');
  const smsDraftBody = pickLang(
    `${schoolInfo.nameBangla}: অভিভাবক আসসালামু আলাইকুম, আপনার সন্তান ${
      selectedAbsentStudent?.nameBangla || 'শিক্ষার্থী'
    } (শ্রেণি: ${getClassNameLocalized(selectedStudentClassId, 'bn')}, রোল: ${localizeDigits(
      selectedAbsentStudent?.rollNo || 1,
      'bn'
    )}) অদ্য ${formatDateLoc(selectedDate)} তারিখে বিদ্যালয়ে উপস্থিত হয়নি। বিদ্যালয় শৃঙ্খলা ও শিক্ষার স্বার্থে নিয়মিত উপস্থিতি নিশ্চিত করুন। জরুরি প্রয়োজনে প্রধান শিক্ষক: ${localizeDigits(
      schoolInfo.mobile,
      'bn'
    )}।`,
    `${schoolInfo.nameEnglish}: Dear Guardian, Assalamu Alaikum. Your child ${
      selectedAbsentStudent?.nameEnglish || selectedAbsentStudent?.nameBangla || 'Student'
    } (${getClassNameLocalized(selectedStudentClassId, 'en')}, Roll: ${
      selectedAbsentStudent?.rollNo || 1
    }) is absent from school today on ${formatDateLoc(
      selectedDate
    )}. Please ensure regular attendance. For urgent inquiries, Headteacher: ${schoolInfo.mobile}.`
  );

  useEffect(() => {
    if (showSmsDraftModal) {
      setSmsRecipientPhone(selectedAbsentStudent?.guardianMobile || selectedAbsentStudent?.mobile || '');
      setSmsDraftText(smsDraftBody);
      setDirectSmsFeedback(null);
    }
  }, [showSmsDraftModal, selectedAbsentStudent?.id]);

  const hasActiveFilter =
    selectedClass !== 'all' ||
    selectedSection !== 'all' ||
    searchQuery.trim() !== '';

  const resetToAllClasses = () => {
    setSelectedClass('all');
    setSelectedSection('all');
    setSearchQuery('');
  };

  return (
    <div className="space-y-5">
      {/* Top Header Card */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SubPageBackButton onBack={onBack} />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold text-slate-900">{t('attendanceSheetTitle')}</h1>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {pickLang('ঢাকা লাইভ:', 'Dhaka Live:')} {localizeDigits(dhakaTime.timeHHMMSS, language)} · {formatDateLoc(dhakaTime.dateISO)}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {schoolDisplayName} · {pickLang('কোড:', 'Code:')} {localizeDigits(schoolInfo.schoolCode, language)} · EMIS:{' '}
              {localizeDigits(schoolInfo.emisCode, language)} · {pickLang('প্রধান শিক্ষক:', 'Headteacher:')} {headteacherName}
            </p>
          </div>
        </div>

        {/* Global Action Tools */}
        <div className="flex items-center gap-2 flex-wrap no-print">
          {(currentRole === 'headteacher' || currentRole === 'admin') && isAuthenticated && onOpenAttendanceSettings && (
            <button
              type="button"
              data-testid="attendance-settings-gear-btn"
              onClick={onOpenAttendanceSettings}
              title={pickLang('হাজিরা ও ক্যাম্পাস লোকেশন সেটিংস', 'Attendance & Campus Location Settings')}
              aria-label={pickLang('হাজিরা ও ক্যাম্পাস লোকেশন সেটিংস', 'Attendance & Campus Location Settings')}
              className="min-h-[34px] px-2.5 py-1.5 bg-slate-100 hover:bg-emerald-900 text-slate-700 hover:text-amber-300 text-xs font-bold rounded-lg flex items-center gap-1.5 border border-slate-300 hover:border-emerald-900 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">{pickLang('হাজিরা সেটিংস', 'Settings')}</span>
            </button>
          )}

          {(currentRole === 'headteacher' || currentRole === 'admin') && isAuthenticated && (
            <button
              type="button"
              onClick={() => setShowCorrectionModal(true)}
              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold rounded-lg flex items-center gap-1.5 border border-amber-200 transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-amber-700" />
              <span>{pickLang('হাজিরা সংশোধন', 'Correct Record')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 border border-slate-300 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-800" />
            <span>{pickLang('প্রিন্ট করুন', 'Print')}</span>
          </button>

          {activeTab === 'all_classes_att' && (
            <>
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold rounded-lg border border-teal-300 transition-colors cursor-pointer"
              >
                {t('markAllPresent')}
              </button>
              <button
                type="button"
                onClick={handleSaveAttendance}
                className="px-4 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-amber-300" />
                <span>{t('saveAttendance')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Exact 6-Section Attendance Navigation */}
      <div className="no-print" data-testid="attendance-navigation-menu">
        <VerticalMenuBox
          title={pickLang('হাজিরা মডিউল নেভিগেশন', 'Attendance Navigation')}
          activeId={activeTab}
          items={[
            {
              id: 'all_classes_att',
              label: pickLang('১. শিক্ষার্থী হাজিরা', '1. Student Attendance'),
              subtitle: pickLang(
                'প্লে থেকে পঞ্চম শ্রেণির সকল সক্রিয় শিক্ষার্থীর দৈনিক হাজিরা গ্রহণ',
                'Daily attendance register and marking for all active students (Play – Class 5)'
              ),
              meta: formatNumLoc(students.filter((s) => s.status === 'active').length),
              icon: CalendarCheck,
              onClick: () => setActiveTab('all_classes_att'),
            },
            {
              id: 'student_history',
              label: pickLang('২. শিক্ষার্থী হাজিরা ইতিহাস', '2. Student Attendance History'),
              subtitle: pickLang(
                'ব্যক্তিগত শিক্ষার্থীর তারিখভিত্তিক হাজিরা লগ ও অডিট ট্রেইল',
                'Individual student attendance history and audit trail'
              ),
              icon: History,
              onClick: () => setActiveTab('student_history'),
            },
            {
              id: 'monthly_absence_report',
              label: pickLang('৩. মাসিক শিক্ষার্থী উপস্থিতি ক্যালেন্ডার', '3. Monthly Student Attendance Calendar'),
              subtitle: pickLang(
                'মাস ও বছর অনুযায়ী সবুজ/লাল/হলুদ বৃত্তসহ শিক্ষার্থী ক্যালেন্ডার ও রিপোর্ট',
                'Monthly student calendar with green/red/yellow status markers & report'
              ),
              icon: Calendar,
              onClick: () => setActiveTab('monthly_absence_report'),
            },
            {
              id: 'teacher_attendance',
              label: pickLang('৪. শিক্ষক ও কর্মচারী হাজিরা', '4. Teacher & Staff Attendance'),
              subtitle: pickLang(
                'সকল নিবন্ধিত শিক্ষক ও কর্মচারীর দৈনিক উপস্থিতি, বিলম্ব, অনুপস্থিতি ও চেক-ইন/আউট',
                'Daily teacher and staff attendance marking, status, check-in & check-out'
              ),
              meta: formatNumLoc(activeTeachers.length + activeStaffMembers.length),
              icon: UserCheck,
              onClick: () => setActiveTab('teacher_attendance'),
            },
            {
              id: 'teacher_history',
              label: pickLang('৫. শিক্ষক হাজিরা ইতিহাস', '5. Teacher Attendance History'),
              subtitle: pickLang(
                'পৃথকভাবে শিক্ষকদের তারিখভিত্তিক উপস্থিতি, আগমন-প্রস্থান ও অডিট ইতিহাস',
                'Individual teacher attendance history, timings & audit log'
              ),
              icon: History,
              onClick: () => setActiveTab('teacher_history'),
            },
            {
              id: 'monthly_teacher_calendar',
              label: pickLang('৬. মাসিক শিক্ষক উপস্থিতি ক্যালেন্ডার', '6. Monthly Teacher Attendance Calendar'),
              subtitle: pickLang(
                'শিক্ষক, মাস ও বছর অনুযায়ী সবুজ/লাল/হলুদ ক্যালেন্ডার ও অনুপস্থিতির তারিখ',
                'Per-teacher monthly calendar, totals & exact absence dates'
              ),
              icon: Calendar,
              onClick: () => setActiveTab('monthly_teacher_calendar'),
            },
          ]}
        />
      </div>

      {/* Friday Weekly Holiday Alert */}
      {isFridayHoliday && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 text-rose-950 rounded-xl flex items-center gap-3 text-xs">
          <Calendar className="w-5 h-5 text-rose-700 flex-shrink-0" />
          <div>
            <div className="font-bold">
              {pickLang('সাপ্তাহিক ছুটি — শুক্রবার', 'Official Weekly Holiday — Friday')}
            </div>
            <div className="text-[11px] text-rose-800 mt-0.5">
              {pickLang(
                'শুক্রবার সাপ্তাহিক ছুটি হওয়ায় কোনো শিক্ষার্থী বা শিক্ষককে অনুপস্থিত চিহ্নিত করা হয় না এবং মাসিক কার্যদিবস থেকে দিনটি বাদ যায়।',
                'Regular classes are closed on Fridays. No absences are recorded on Fridays or holidays.'
              )}
            </div>
          </div>
        </div>
      )}

      {/* Academic Government Holiday Alert */}
      {(() => {
        const holCheck = isDateHolidayOrOff(selectedDate);
        if (!holCheck.isAcademicHoliday) return null;
        return (
          <div className="p-3.5 bg-emerald-50 border border-emerald-300 text-emerald-950 rounded-xl flex items-center gap-3 text-xs">
            <Calendar className="w-5 h-5 text-emerald-700 flex-shrink-0" />
            <div>
              <div className="font-bold">
                {pickLang('সরকারি / প্রাতিষ্ঠানিক ছুটি:', 'Government / Institutional Holiday:')}{' '}
                {pickLang(holCheck.holidayTitle, holCheck.holidayTitleEnglish || holCheck.holidayTitle)}
              </div>
              <div className="text-[11px] text-emerald-800 mt-0.5">
                {pickLang(
                  'ছুটির দিনে কোনো অনুপস্থিতি ধার্য হবে না এবং মাসিক কার্যদিবস থেকে দিনটি স্বয়ংক্রিয়ভাবে বাদ যাবে।',
                  'School is closed on this holiday. No absences are recorded and the date is excluded from working days.'
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Notification Toast */}
      {notificationStatus && (
        <div
          className={`p-3 border text-xs font-bold rounded-lg flex items-center justify-between gap-2 ${
            notificationStatus.type === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-emerald-50 border-emerald-300 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {notificationStatus.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-700 flex-shrink-0" />
            ) : (
              <Check className="w-4 h-4 text-emerald-700 flex-shrink-0" />
            )}
            <span>{notificationStatus.message}</span>
          </div>
          <button type="button" onClick={() => setNotificationStatus(null)} className="text-slate-500 hover:text-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* VIEW 1: ALL CLASS STUDENTS ATTENDANCE (DEFAULT) */}
      {activeTab === 'all_classes_att' && (
        <div className="space-y-4">
          {/* Live GPS Distance & Active Attendance Time Window Status Bar */}
          <div className="bg-white px-4 py-2.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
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
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors cursor-pointer"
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

          {/* 4 Main Summary Cards + Approved Leave Card */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-600 font-semibold block">
                {pickLang('মোট শিক্ষার্থী', 'Total Students')}
              </span>
              <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-0.5">
                {formatNumLoc(totalEnrolled)}
              </div>
              <span className="text-[11px] text-slate-500 block mt-0.5 truncate">
                {selectedClass === 'all'
                  ? pickLang('প্লে হতে পঞ্চম সকল শ্রেণি', 'All Classes (Play – Class 5)')
                  : getClassNameLocalized(selectedClass, language, classes)}
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-emerald-200">
              <span className="text-[11px] text-emerald-800 font-semibold block">
                {pickLang('মোট উপস্থিত (সঠিক + লেট)', 'Total Present')}
              </span>
              <div className="text-2xl font-black text-emerald-800 font-mono tabular-nums mt-0.5">
                {formatNumLoc(totalPresentCombined)}
              </div>
              <span className="text-[11px] text-emerald-700 font-mono tabular-nums block mt-0.5">
                {pickLang('যথাসময়ে:', 'On-Time:')} {formatNumLoc(onTimePresentCount)} · {pickLang('বিলম্ব:', 'Late:')}{' '}
                {formatNumLoc(lateCount)} ({formatNumLoc(attendanceRate)}%)
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-amber-200">
              <span className="text-[11px] text-amber-800 font-semibold block">
                {pickLang('মোট বিলম্ব (লেট)', 'Total Late')}
              </span>
              <div className="text-2xl font-black text-amber-800 font-mono tabular-nums mt-0.5">
                {formatNumLoc(lateCount)}
              </div>
              <span className="text-[11px] text-amber-700 block mt-0.5">
                {pickLang('মোট উপস্থিতির অন্তর্ভুক্ত (≥০৮:১০)', 'Included in Total Present (≥08:10)')}
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-rose-200">
              <span className="text-[11px] text-rose-800 font-semibold block">
                {pickLang('মোট অনুপস্থিত', 'Total Absent')}
              </span>
              <div className="text-2xl font-black text-rose-700 font-mono tabular-nums mt-0.5">
                {formatNumLoc(absentCount)}
              </div>
              <span className="text-[11px] text-rose-700 block mt-0.5">
                {pickLang('সকল শ্রেণির অনুপস্থিত শিক্ষার্থী', 'Separate absent count')}
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-sky-200 col-span-2 sm:col-span-1">
              <span className="text-[11px] text-sky-800 font-semibold block">
                {pickLang('অনুমোদিত ছুটি', 'Approved Leave')}
              </span>
              <div className="text-2xl font-black text-sky-800 font-mono tabular-nums mt-0.5">
                {formatNumLoc(leaveCount)}
              </div>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums block mt-0.5">
                {pickLang('অনির্ধারিত:', 'Not Marked:')} {formatNumLoc(notMarkedCount)}
              </span>
            </div>
          </div>

          {/* Search & Optional Filters (Default: All Classes / All Sections — No Group A/B selector) */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm space-y-3 no-print">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {pickLang('অনুসন্ধান (নাম / রোল)', 'Search Student')}
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={pickLang('নাম, রোল বা মোবাইল...', 'Name, roll or mobile...')}
                    className="w-full py-2 pl-8 pr-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {pickLang('শ্রেণি (ঐচ্ছিক)', 'Class Filter')}
                </label>
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium bg-white"
                >
                  <option value="all">{pickLang('সকল শ্রেণি (প্লে – পঞ্চম)', 'All Classes (Play – Class 5)')}</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {pickLang(c.nameBangla, c.nameEnglish)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {pickLang('শাখা (ঐচ্ছিক)', 'Section Filter')}
                </label>
                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium bg-white"
                >
                  <option value="all">{pickLang('সকল শাখা', 'All Sections')}</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getSectionNameLocalized(s.name, language)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('selectDate')} ({dayName})
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono font-bold bg-white"
                />
              </div>
            </div>

            {hasActiveFilter && (
              <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                <span className="text-slate-600 font-mono tabular-nums">
                  {pickLang(
                    `ফিল্টার অনুযায়ী প্রদর্শিত শিক্ষার্থী: ${formatNumLoc(totalEnrolled)} জন`,
                    `Filtered students shown: ${totalEnrolled}`
                  )}
                </span>
                <button
                  type="button"
                  onClick={resetToAllClasses}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{pickLang('সকল শ্রেণি দেখুন (ডিফল্ট)', 'Reset to All Classes')}</span>
                </button>
              </div>
            )}
          </div>

          {/* All-Class Daily Attendance List Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden p-3 sm:p-4">
            <div className="hidden print:block mb-4">
              <SchoolHeader
                variant="document"
                title={pickLang('সকল শ্রেণির দৈনিক উপস্থিতি খাতা', 'All-Class Daily Attendance Register')}
                subtitle={pickLang(
                  `শ্রেণি: ${
                    selectedClass === 'all' ? 'সকল শ্রেণি' : getClassNameLocalized(selectedClass, 'bn', classes)
                  } · শাখা: ${
                    selectedSection === 'all' ? 'সকল' : getSectionNameLocalized(selectedSection, 'bn')
                  } · তারিখ: ${formatDateLoc(selectedDate)} (${dayName})`,
                  `Class: ${
                    selectedClass === 'all' ? 'All Classes' : getClassNameLocalized(selectedClass, 'en', classes)
                  } · Section: ${
                    selectedSection === 'all' ? 'All' : getSectionNameLocalized(selectedSection, 'en')
                  } · Date: ${formatDateLoc(selectedDate)} (${dayName})`
                )}
              />
            </div>

            <div className="flex items-center justify-between gap-2 pb-3 mb-2 border-b border-slate-100 flex-wrap">
              <h2 className="text-sm font-bold text-slate-900">
                {pickLang('সকল শ্রেণির দৈনিক উপস্থিতি তালিকা', 'All-Class Daily Attendance List')} ({formatNumLoc(totalEnrolled)})
              </h2>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                {pickLang('হিসাব:', 'Math:')} {formatNumLoc(onTimePresentCount)} {pickLang('সঠিক', 'On-Time')} +{' '}
                {formatNumLoc(lateCount)} {pickLang('বিলম্ব', 'Late')} = {formatNumLoc(totalPresentCombined)}{' '}
                {pickLang('মোট উপস্থিত', 'Total Present')}
              </span>
            </div>

            {attendanceSheet.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                <p className="font-bold text-slate-700">
                  {pickLang('নির্বাচিত ফিল্টারে কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।', 'No active students match the selected filters.')}
                </p>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetToAllClasses}
                    className="px-3.5 py-2 bg-emerald-800 text-white rounded-lg text-xs font-bold hover:bg-emerald-900"
                  >
                    {pickLang('সকল শ্রেণির শিক্ষার্থী দেখুন', 'Show All Classes')}
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="p-3">{t('studentName')}</th>
                      <th className="p-3">{pickLang('শ্রেণি', 'Class')}</th>
                      <th className="p-3">{pickLang('শাখা', 'Section')}</th>
                      <th className="p-3 w-16 text-center">{t('rollNo')}</th>
                      <th className="p-3 w-32 text-center">{pickLang('হাজিরার সময়', 'Attendance Time')}</th>
                      <th className="p-3 text-center w-72">{pickLang('অবস্থা (উপস্থিত / লেট / অনুপস্থিত / ছুটি)', 'Status')}</th>
                      <th className="p-3">{pickLang('মন্তব্য', 'Remarks')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceSheet.map((student) => {
                      const sName = pickLang(student.nameBangla, student.nameEnglish);

                      return (
                        <tr key={student.studentId} className="hover:bg-slate-50 transition-colors">
                          <td className="p-3">
                            <div className="flex items-center gap-2.5">
                              <UserAvatar
                                type="student"
                                id={student.studentId}
                                name={sName}
                                size="sm"
                              />
                              <div>
                                <div className="font-bold text-slate-900">{sName}</div>
                                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                                  {student.admissionNo ? `${student.admissionNo} · ` : ''}
                                  {localizeDigits(student.mobile, language)}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="p-3 font-bold text-slate-800 whitespace-nowrap">
                            {getClassNameLocalized(student.classId, language, classes)}
                          </td>
                          <td className="p-3 text-slate-700 whitespace-nowrap">
                            {getSectionNameLocalized(student.section, language)}
                          </td>
                          <td className="p-3 text-center font-mono tabular-nums font-bold text-slate-800 text-sm">
                            {formatNumLoc(student.rollNo)}
                          </td>
                          <td className="p-3 text-center font-mono tabular-nums font-bold text-slate-700 whitespace-nowrap">
                            <div>
                              {student.timeIn ? formatTime12HourLocalized(student.timeIn, language) : '—'}
                            </div>
                            {student.status === 'late' && (student.lateMinutes || 0) > 0 && (
                              <div className="text-[10px] font-bold text-amber-800">
                                +{formatNumLoc(student.lateMinutes || 0)} {pickLang('মি. দেরি', 'm late')}
                              </div>
                            )}
                          </td>
                          <td className="p-3 text-center">
                            <div className="flex flex-col items-center gap-1.5">
                              <div>
                                {student.status === 'not_marked' && (
                                  <span
                                    className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                      isPastDeadline && !isHolidayOrClosure
                                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                                        : 'bg-slate-100 text-slate-600 border-slate-300'
                                    }`}
                                  >
                                    {isPastDeadline && !isHolidayOrClosure
                                      ? pickLang('সিঙ্ক অপেক্ষমাণ', 'Sync Pending')
                                      : statusLabel('not_marked')}
                                  </span>
                                )}
                                {student.status === 'present' && (
                                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                    {statusLabel('present')}
                                  </span>
                                )}
                                {student.status === 'late' && (
                                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-orange-100 text-orange-800 border border-orange-300">
                                    {statusLabel('late')}
                                  </span>
                                )}
                                {student.status === 'absent' && (
                                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                                    {statusLabel('absent')}
                                  </span>
                                )}
                                {(student.status === 'excused' || student.status === 'leave') && (
                                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-300">
                                    {statusLabel('excused')}
                                  </span>
                                )}
                              </div>

                              {/* Interactive Marking Controls */}
                              <div className="inline-flex rounded-lg border border-slate-300 p-0.5 bg-slate-100 gap-0.5 no-print">
                                <button
                                  type="button"
                                  onClick={() => handleMarkPresentWithAutoTime(student.studentId)}
                                  className={`px-2 py-1 rounded text-[11px] font-bold transition-all ${
                                    student.status === 'present'
                                      ? 'bg-emerald-700 text-white shadow-sm'
                                      : 'text-slate-600 hover:bg-slate-200'
                                  }`}
                                  title={pickLang(
                                    'লাইভ সময়ে উপস্থিত (০৮:১০ এর পরে হলে স্বয়ংক্রিয়ভাবে লেট হবে)',
                                    'Check-in at live Dhaka time (automatically marks Late at/after 08:10 AM)'
                                  )}
                                >
                                  {statusBtnP}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(student.studentId, 'late')}
                                  className={`px-2 py-1 rounded text-[11px] font-bold transition-all ${
                                    student.status === 'late'
                                      ? 'bg-amber-600 text-white shadow-sm'
                                      : 'text-slate-600 hover:bg-slate-200'
                                  }`}
                                  title={pickLang('বিলম্বিত উপস্থিতি (লেট)', 'Mark Late')}
                                >
                                  {statusBtnL}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(student.studentId, 'absent')}
                                  className={`px-2 py-1 rounded text-[11px] font-bold transition-all ${
                                    student.status === 'absent'
                                      ? 'bg-rose-600 text-white shadow-sm'
                                      : 'text-slate-600 hover:bg-slate-200'
                                  }`}
                                  title={pickLang('অনুপস্থিত', 'Mark Absent')}
                                >
                                  {statusBtnA}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(student.studentId, 'leave')}
                                  className={`px-2 py-1 rounded text-[11px] font-bold transition-all ${
                                    student.status === 'excused' || student.status === 'leave'
                                      ? 'bg-sky-600 text-white shadow-sm'
                                      : 'text-slate-600 hover:bg-slate-200'
                                  }`}
                                  title={pickLang('অনুমোদিত ছুটি', 'Mark Approved Leave')}
                                >
                                  {statusBtnE}
                                </button>
                              </div>
                            </div>

                            <span className="hidden print:inline-block font-bold font-mono">
                              {statusLabel(student.status)} ({student.timeIn ? formatTime12HourLocalized(student.timeIn, language) : '—'})
                            </span>
                          </td>
                          <td className="p-3">
                            <input
                              type="text"
                              value={student.remarks}
                              onChange={(e) => {
                                const val = e.target.value;
                                setAttendanceSheet((prev) =>
                                  prev.map((s) =>
                                    s.studentId === student.studentId ? { ...s, remarks: val } : s
                                  )
                                );
                              }}
                              placeholder={pickLang('মন্তব্য...', 'Remarks...')}
                              className="w-full p-1.5 text-xs border border-slate-200 rounded focus:border-emerald-600 focus:outline-none"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: DAILY ATTENDANCE REPORT */}
      {activeTab === 'daily_report' && (
        <DailyAbsenceReportPanel
          defaultDate={selectedDate}
          defaultReportTab="present"
          defaultCategory="all"
          onOpenSmsDraft={(sid) => {
            const found = students.find((s) => s.id === sid);
            if (found) {
              setSelectedAbsentStudent(found);
              setShowSmsDraftModal(true);
            }
          }}
        />
      )}

      {/* VIEW 3: DAILY ABSENCE REPORT (ALL CLASSES TOGETHER + DIRECT CALL) */}
      {activeTab === 'daily_absence_report' && (
        <div className="space-y-5">
          <DailyAbsenceReportPanel
            defaultDate={selectedDate}
            defaultReportTab="absent"
            defaultCategory="students"
            onOpenSmsDraft={(sid) => {
              const found = students.find((s) => s.id === sid);
              if (found) {
                setSelectedAbsentStudent(found);
                setShowSmsDraftModal(true);
              }
            }}
          />

          {/* 7 Classes Attendance Statistics Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden p-3 sm:p-4">
            <h3 className="text-xs font-bold text-slate-700 tracking-wider mb-3">
              {pickLang('৭টি শ্রেণির উপস্থিতি ও অনুপস্থিতি পরিসংখ্যান (প্লে হতে পঞ্চম শ্রেণি)', 'All 7 Classes Attendance Statistics (Play to Class 5)')}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-2.5 text-center w-12">{pickLang('ক্র.', 'SL')}</th>
                    <th className="p-2.5">{pickLang('শ্রেণি', 'Class')}</th>
                    <th className="p-2.5 text-center">{pickLang('মোট শিক্ষার্থী', 'Total Students')}</th>
                    <th className="p-2.5 text-center text-emerald-700">{pickLang('মোট উপস্থিত (সঠিক+লেট)', 'Total Present')}</th>
                    <th className="p-2.5 text-center text-amber-700">{pickLang('বিলম্বিত', 'Late')}</th>
                    <th className="p-2.5 text-center text-rose-700">{pickLang('অনুপস্থিত', 'Absent')}</th>
                    <th className="p-2.5 text-center text-sky-700">{pickLang('ছুটি', 'Leave')}</th>
                    <th className="p-2.5 text-center text-slate-500">{pickLang('অনির্ধারিত', 'Unmarked')}</th>
                    <th className="p-2.5 text-center">{pickLang('উপস্থিতি হার', 'Rate %')}</th>
                    <th className="p-2.5 text-center no-print">{pickLang('পদক্ষেপ', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {classesAbsentSummary.map((item, idx) => (
                    <tr key={item.class.id} className="hover:bg-slate-50">
                      <td className="p-2.5 text-center font-mono text-slate-500">{formatNumLoc(idx + 1)}</td>
                      <td className="p-2.5 font-bold text-slate-900">
                        {pickLang(item.class.nameBangla, item.class.nameEnglish)}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-slate-800">
                        {formatNumLoc(item.enrolledTotal)}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-emerald-700">
                        {formatNumLoc(item.totalPresentClass)}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-amber-600">
                        {formatNumLoc(item.late)}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-rose-600">
                        {formatNumLoc(item.absent)}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-sky-700">
                        {formatNumLoc(item.leave)}
                      </td>
                      <td className="p-2.5 text-center font-mono font-semibold text-slate-500">
                        {formatNumLoc(item.notMarked)}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-slate-700">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] border ${
                            item.rate >= 80
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {formatNumLoc(item.rate)}%
                        </span>
                      </td>
                      <td className="p-2.5 text-center no-print">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClass(item.class.id);
                            setActiveTab('all_classes_att');
                          }}
                          className="px-2.5 py-1 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded transition-colors"
                        >
                          {pickLang('হাজিরা খাতা দেখুন', 'View Sheet')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: MONTHLY STUDENT ATTENDANCE CALENDAR */}
      {activeTab === 'monthly_absence_report' && <MonthlyAbsenceReportPanel />}

      {/* VIEW 2: STUDENT ATTENDANCE HISTORY */}
      {activeTab === 'student_history' && <StudentAttendanceHistoryPanel />}

      {/* VIEW 4: TEACHER & STAFF ATTENDANCE */}
      {activeTab === 'teacher_attendance' && (
        <div className="space-y-4" data-testid="teacher-attendance-section">
          {/* Live GPS Distance & Active Teacher/Staff Attendance Time Window Status Bar */}
          <div className="bg-white px-4 py-2.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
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
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors cursor-pointer"
              >
                {pickLang('জিপিএস রিফ্রেশ', 'Refresh GPS')}
              </button>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-600">
              <Clock className="w-3.5 h-3.5 text-emerald-700" />
              <span>
                {pickLang('সময়সূচি:', 'Window:')}{' '}
                {formatTime12HourLocalized(schedule.openingTime || '08:00', language)} –{' '}
                {pickLang('লেট:', 'Late:')} {formatTime12HourLocalized(schedule.teacherLateCutoff || '08:10', language)} –{' '}
                {pickLang('শেষ:', 'End:')} {formatTime12HourLocalized(schedule.teacherAttendanceDeadline || '08:30', language)}
              </span>
            </div>
          </div>

          {/* Teacher & Staff Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-600 font-semibold block">
                {pickLang('মোট শিক্ষক ও কর্মচারী', 'Total Teachers & Staff')}
              </span>
              <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-0.5">
                {formatNumLoc(teacherStats.total)}
              </div>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                {pickLang(
                  `শিক্ষক ${formatNumLoc(activeTeachers.length)} · কর্মচারী ${formatNumLoc(activeStaffMembers.length)}`,
                  `Teachers ${activeTeachers.length} · Staff ${activeStaffMembers.length}`
                )}
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-emerald-200">
              <span className="text-[11px] text-emerald-800 font-semibold block">
                {pickLang('উপস্থিত (সঠিক + লেট)', 'Present')}
              </span>
              <div className="text-2xl font-black text-emerald-800 font-mono tabular-nums mt-0.5">
                {formatNumLoc(teacherStats.present)}
              </div>
              <span className="text-[11px] text-emerald-700 font-mono tabular-nums block mt-0.5">
                {pickLang('যথাসময়ে:', 'On-Time:')} {formatNumLoc(teacherStats.onTime)} · {pickLang('বিলম্ব:', 'Late:')} {formatNumLoc(teacherStats.late)}
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-amber-200">
              <span className="text-[11px] text-amber-800 font-semibold block">
                {pickLang('দেরিতে উপস্থিত (লেট)', 'Late')}
              </span>
              <div className="text-2xl font-black text-amber-800 font-mono tabular-nums mt-0.5">
                {formatNumLoc(teacherStats.late)}
              </div>
              <span className="text-[11px] text-amber-700 block mt-0.5">
                {pickLang('উপস্থিতির অন্তর্ভুক্ত', 'Included in Present')}
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-rose-200">
              <span className="text-[11px] text-rose-800 font-semibold block">
                {pickLang('অনুপস্থিত / ছুটি', 'Absent / Leave')}
              </span>
              <div className="text-2xl font-black text-rose-700 font-mono tabular-nums mt-0.5">
                {formatNumLoc(teacherStats.absent + teacherStats.onLeave)}
              </div>
              <span className="text-[11px] text-rose-700 font-mono tabular-nums block mt-0.5">
                {pickLang('অনুপস্থিত:', 'Absent:')} {formatNumLoc(teacherStats.absent)} · {pickLang('ছুটি:', 'Leave:')} {formatNumLoc(teacherStats.onLeave)}
              </span>
            </div>
          </div>

          {/* Search, Date, Time & Bulk Present Controls */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs no-print">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {pickLang('শিক্ষক ও কর্মচারী অনুসন্ধান', 'Search Teacher / Staff')}
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={teacherSearchQuery}
                    onChange={(e) => setTeacherSearchQuery(e.target.value)}
                    placeholder={pickLang('নাম, পদবি বা মোবাইল...', 'Name, designation or mobile...')}
                    className="w-full py-2 pl-8 pr-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('selectDate')} ({dayName})
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono font-bold bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {pickLang('চেক-ইন সময়', 'Check-In Time')}
                </label>
                <input
                  type="time"
                  value={teacherTimeInput}
                  onChange={(e) => setTeacherTimeInput(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono font-bold bg-white"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => {
                    if (!isPresentActionAllowed) {
                      showNotice('error', getGeofenceWarning());
                      return;
                    }
                    const nowHHMM = dhakaTime.timeHHMM;
                    const [h, m] = nowHHMM.split(':').map(Number);
                    const [cutoffH, cutoffM] = (schedule.teacherLateCutoff || '08:10').split(':').map(Number);
                    const isLateNow = selectedDate === dhakaTime.dateISO ? h * 60 + m >= cutoffH * 60 + cutoffM : false;
                    activeTeachers.forEach((tchr) => {
                      if (approvedLeaveTeacherIds.has(tchr.id)) return;
                      markTeacherStatus(tchr.id, isLateNow ? 'late' : 'present', selectedDate, nowHHMM);
                    });
                    activeStaffMembers.forEach((stf) => {
                      if (approvedLeaveTeacherIds.has(stf.id)) return;
                      markStaffStatus(stf.id, isLateNow ? 'late' : 'present', selectedDate, nowHHMM);
                    });
                    showNotice(
                      'success',
                      pickLang('সকল শিক্ষক ও কর্মচারীর উপস্থিতি সফলভাবে সংরক্ষিত হয়েছে!', 'All registered teachers & staff marked present!')
                    );
                  }}
                  className="w-full py-2 px-3 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" />
                  <span>{pickLang('সকল শিক্ষক ও কর্মচারী উপস্থিত চিহ্নিত করুন', 'Mark All Teachers & Staff Present')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Teacher & Staff Daily Attendance Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden p-3 sm:p-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 uppercase font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">{pickLang('নাম, ক্যাটাগরি ও পদবি', 'Name, Category & Designation')}</th>
                    <th className="p-2.5 text-center">{pickLang('চেক-ইন / আউট', 'Check-In / Out')}</th>
                    <th className="p-2.5 text-center">{pickLang('অবস্থা', 'Status')}</th>
                    <th className="p-2.5 text-center no-print">{pickLang('হাজিরা মার্কিং', 'Mark Attendance')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teacherAndStaffRows.map(({ entityType, person, record, resolvedStatus }) => {
                    const tName = pickLang(person.nameBangla, person.nameEnglish);
                    const checkIn = record?.checkInTime || record?.timeIn;
                    const telClean = (person.mobile || '').replace(/\D/g, '');
                    const handleStatusMark = (st: 'present' | 'late' | 'absent' | 'on_leave', tStr?: string) => {
                      if (entityType === 'teacher') {
                        markTeacherStatus(person.id, st, selectedDate, tStr);
                      } else {
                        markStaffStatus(person.id, st, selectedDate, tStr);
                      }
                    };
                    const handleIn = () => {
                      if (entityType === 'teacher') {
                        teacherCheckIn(person.id, dhakaTime.timeHHMM, selectedDate);
                      } else {
                        staffCheckIn(person.id, dhakaTime.timeHHMM, selectedDate);
                      }
                    };
                    const handleOut = () => {
                      if (entityType === 'teacher') {
                        teacherCheckOut(person.id, dhakaTime.timeHHMM, selectedDate);
                      } else {
                        staffCheckOut(person.id, dhakaTime.timeHHMM, selectedDate);
                      }
                    };
                    return (
                      <tr key={`${entityType}-${person.id}`} data-testid={`${entityType}-att-row-${person.id}`} className="hover:bg-slate-50">
                        <td className="p-2.5">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar type="teacher" id={person.id} name={tName} photoUrl={person.photoUrl} size="sm" />
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                                <span className="truncate">{tName}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                    entityType === 'teacher'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-sky-50 text-sky-800 border-sky-200'
                                  }`}
                                >
                                  {entityType === 'teacher' ? pickLang('শিক্ষক', 'Teacher') : pickLang('কর্মচারী', 'Staff')}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2">
                                <span>{getDesignationLocalized(person.designation, language)}</span>
                                {telClean.length >= 10 && (
                                  <span className="font-mono tabular-nums text-slate-600">
                                    · {localizeDigits(person.mobile, language)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-2.5 text-center font-mono tabular-nums text-slate-700">
                          <div>
                            {checkIn ? (
                              <span title={pickLang('ইন-টাইম', 'In-Time')}>
                                {pickLang('ইন:', 'In:')} {formatTime12HourLocalized(checkIn, language)}
                              </span>
                            ) : (
                              '—'
                            )}
                          </div>
                          {record?.checkOutTime && (
                            <div className="text-[10px] text-slate-600 font-semibold">
                              {pickLang('আউট:', 'Out:')} {formatTime12HourLocalized(record.checkOutTime, language)}
                            </div>
                          )}
                          {(record?.durationHours || 0) > 0 && (
                            <div className="text-[10px] text-indigo-700 font-bold">
                              {formatNumLoc(record?.durationHours || 0)} {pickLang('ঘণ্টা', 'hrs')}
                            </div>
                          )}
                          {(record?.overtimeMinutes || 0) > 0 && (
                            <div
                              data-testid={`${entityType}-overtime-badge-${person.id}`}
                              className="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold"
                            >
                              +{formatDurationMinutes(record?.overtimeMinutes || 0, language)} {pickLang('ওভারটাইম', 'OT')}
                            </div>
                          )}
                          {(record?.lateMinutes || 0) > 0 && resolvedStatus === 'late' && (
                            <div className="text-[10px] text-amber-700 font-bold">
                              +{formatNumLoc(record?.lateMinutes || 0)}m {pickLang('বিলম্ব', 'late')}
                            </div>
                          )}
                        </td>
                        <td className="p-2.5 text-center">
                          <span
                            data-testid={`${entityType}-att-status-${person.id}`}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                              resolvedStatus === 'present'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : resolvedStatus === 'late'
                                ? 'bg-amber-50 text-amber-800 border-amber-300'
                                : resolvedStatus === 'absent'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : resolvedStatus === 'on_leave'
                                ? 'bg-sky-50 text-sky-800 border-sky-200'
                                : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                          >
                            {resolvedStatus === 'present'
                              ? pickLang('উপস্থিত', 'Present')
                              : resolvedStatus === 'late'
                              ? pickLang('বিলম্ব (লেট)', 'Late')
                              : resolvedStatus === 'absent'
                              ? pickLang('অনুপস্থিত', 'Absent')
                              : resolvedStatus === 'on_leave'
                              ? pickLang('ছুটি', 'Leave')
                              : pickLang('অনির্ধারিত', 'Not Marked')}
                          </span>
                        </td>
                        <td className="p-2.5 text-center no-print">
                          <div className="flex items-center justify-center gap-1 flex-wrap">
                            <button
                              type="button"
                              data-testid={`${entityType}-mark-present-${person.id}`}
                              onClick={() => {
                                if (!isPresentActionAllowed) {
                                  showNotice('error', getGeofenceWarning());
                                  return;
                                }
                                handleStatusMark('present', teacherTimeInput);
                              }}
                              className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                                resolvedStatus === 'present'
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              {pickLang('উপস্থিত', 'Present')}
                            </button>
                            <button
                              type="button"
                              data-testid={`${entityType}-mark-late-${person.id}`}
                              onClick={() => {
                                if (!isPresentActionAllowed) {
                                  showNotice('error', getGeofenceWarning());
                                  return;
                                }
                                handleStatusMark('late', teacherTimeInput);
                              }}
                              className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                                resolvedStatus === 'late'
                                  ? 'bg-amber-600 text-white border-amber-600'
                                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                              }`}
                            >
                              {pickLang('লেট', 'Late')}
                            </button>
                            <button
                              type="button"
                              data-testid={`${entityType}-mark-absent-${person.id}`}
                              onClick={() => handleStatusMark('absent')}
                              className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                                resolvedStatus === 'absent'
                                  ? 'bg-rose-700 text-white border-rose-700'
                                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                              }`}
                            >
                              {pickLang('অনুপস্থিত', 'Absent')}
                            </button>
                            <button
                              type="button"
                              data-testid={`${entityType}-checkin-${person.id}`}
                              onClick={() => {
                                if (!isPresentActionAllowed) {
                                  showNotice('error', getGeofenceWarning());
                                  return;
                                }
                                handleIn();
                              }}
                              className="px-2 py-1 rounded text-[11px] font-bold border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 cursor-pointer"
                            >
                              {pickLang('ইন-টাইম', 'In-Time')}
                            </button>
                            <button
                              type="button"
                              data-testid={`${entityType}-checkout-${person.id}`}
                              onClick={handleOut}
                              className="px-2 py-1 rounded text-[11px] font-bold border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 cursor-pointer"
                            >
                              {pickLang('আউট-টাইম', 'Out-Time')}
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

      {/* VIEW 5: TEACHER ATTENDANCE HISTORY */}
      {activeTab === 'teacher_history' && <TeacherAttendanceHistoryPanel />}

      {/* VIEW 6: MONTHLY TEACHER ATTENDANCE CALENDAR */}
      {activeTab === 'monthly_teacher_calendar' && <TeacherMonthlyAttendanceCalendar />}

      {/* Audit Reason Modal for Attendance Save */}
      {showAuditModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 text-xs">
            <div className="flex items-center gap-2 mb-3 text-amber-700">
              <ShieldCheck className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang('অনুমোদিত হাজিরা অডিট ট্রেইল সংরক্ষণ', 'Authorized Attendance Audit Log')}
              </h3>
            </div>
            <p className="text-slate-600 mb-3">
              {pickLang(
                `স্বাভাবিক হাজিরা সময়সীমা (${formatTime12HourLocalized(schedule.studentAttendanceDeadline, 'bn')}) বা পূর্বের রেকর্ড সংশোধনের জন্য অডিট ট্রেইলে কারণ লিপিবদ্ধ করা বাধ্যতামূলক।`,
                `Recording an audit reason is mandatory when saving past the standard deadline (${formatTime12HourLocalized(schedule.studentAttendanceDeadline, 'en')}) or updating prior records.`
              )}
            </p>
            <textarea
              rows={3}
              value={auditReason}
              onChange={(e) => setAuditReason(e.target.value)}
              placeholder={pickLang(
                'উদা: যানজট বা প্রাকৃতিক দুর্যোগের কারণে বিশেষ অনুমতিতে শ্রেণি হাজিরা গ্রহণ...',
                'e.g., Special authorization due to weather or transport delay...'
              )}
              className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 focus:outline-none mb-4"
            ></textarea>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-600 font-bold"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={() =>
                  executeSave(
                    auditReason ||
                      pickLang('অনুমোদিত অডিট ট্রেইল সংরক্ষণ', 'Authorized audit log save')
                  )
                }
                className="px-4 py-1.5 bg-emerald-800 text-white rounded-lg font-bold hover:bg-emerald-900 transition-colors"
              >
                {pickLang('নিশ্চিত ও সংরক্ষণ করুন', 'Confirm & Save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SMS Dispatch & Draft Modal */}
      {showSmsDraftModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 text-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-emerald-800">
                <MessageSquare className="w-5 h-5" />
                <h3 className="text-sm font-bold text-slate-900">
                  {pickLang('অভিভাবককে তাৎক্ষণিক এসএমএস পাঠান (SMSGat)', 'Send Guardian SMS (SMSGat)')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowSmsDraftModal(false);
                  setSelectedAbsentStudent(null);
                }}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('অভিভাবকের মোবাইল নম্বর *', 'Guardian Phone Number *')}
              </label>
              <BangladeshPhoneInput
                value={smsRecipientPhone}
                onChange={(val) => setSmsRecipientPhone(val)}
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('এসএমএস বার্তা *', 'SMS Message *')}
              </label>
              <textarea
                rows={4}
                value={smsDraftText}
                onChange={(e) => setSmsDraftText(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-[12px] text-slate-800 leading-relaxed focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              />
            </div>

            {directSmsFeedback && (
              <div
                className={`p-3 rounded-xl border font-bold ${
                  directSmsFeedback.isError
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                {directSmsFeedback.text}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowSmsDraftModal(false);
                  setSelectedAbsentStudent(null);
                }}
                className="px-3.5 py-2 border border-slate-300 rounded-lg text-slate-700 font-bold cursor-pointer"
              >
                {t('close')}
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(smsDraftText || smsDraftBody);
                  showNotice(
                    'success',
                    pickLang('এসএমএস বার্তা ক্লিপবোর্ডে কপি করা হয়েছে!', 'SMS message copied to clipboard!')
                  );
                }}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold cursor-pointer"
              >
                {pickLang('কপি করুন', 'Copy Draft')}
              </button>
              <button
                type="button"
                disabled={sendingDirectSms}
                onClick={async () => {
                  const phone = smsRecipientPhone.trim();
                  const msg = smsDraftText.trim();
                  if (!phone || !msg) {
                    setDirectSmsFeedback({
                      text: pickLang('মোবাইল নম্বর এবং বার্তা উভয়ই প্রয়োজন।', 'Phone number and message are required.'),
                      isError: true,
                    });
                    return;
                  }
                  setSendingDirectSms(true);
                  setDirectSmsFeedback(null);
                  try {
                    const res = await smsService.sendSms(
                      {
                        targetType: 'custom',
                        customPhones: [phone],
                        message: msg,
                        triggerType: 'manual',
                      },
                      getStoredAuthToken(),
                      language
                    );
                    if (res.success && res.sentCount > 0) {
                      setDirectSmsFeedback({
                        text: res.message || pickLang('এসএমএস সফলভাবে পাঠানো হয়েছে!', 'SMS sent successfully!'),
                        isError: false,
                      });
                      showNotice(
                        'success',
                        res.message || pickLang('অভিভাবককে এসএমএস পাঠানো হয়েছে!', 'Guardian SMS sent!')
                      );
                    } else {
                      setDirectSmsFeedback({
                        text: res.message || pickLang('এসএমএস পাঠানো ব্যর্থ হয়েছে।', 'Failed to send SMS.'),
                        isError: true,
                      });
                    }
                  } catch (err: any) {
                    setDirectSmsFeedback({
                      text: err?.message || pickLang('এসএমএস পাঠানো যায়নি।', 'Failed to send SMS.'),
                      isError: true,
                    });
                  } finally {
                    setSendingDirectSms(false);
                  }
                }}
                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {sendingDirectSms
                    ? pickLang('পাঠানো হচ্ছে...', 'Sending...')
                    : pickLang('এখনই এসএমএস পাঠান', 'Send SMS Now')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Headteacher Attendance Correction Modal */}
      {showCorrectionModal && (
        <HeadteacherAttendanceCorrectionModal onClose={() => setShowCorrectionModal(false)} />
      )}
    </div>
  );
};
