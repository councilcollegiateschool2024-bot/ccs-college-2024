import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import {
  Clock,
  LogIn,
  Calendar,
  Printer,
  QrCode,
  History,
  CheckCircle2,
  MapPin,
  AlertTriangle,
} from 'lucide-react';
import { SchoolHeader } from '../components/SchoolHeader';
import { UserAvatar } from '../components/common/UserAvatar';
import {
  formatTime12HourLocalized,
  isWeeklyHolidayDate,
  getWeekdayName,
  localizeDigits,
  getDhakaNow,
  calculateDistanceMeters,
  SCHOOL_COORDINATES,
  formatDurationMinutes,
} from '../utils/dateUtils';
import { getDesignationLocalized } from '../data/translations';
import { QRScannerModal } from '../components/attendance/QRScannerModal';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { TeacherAttendanceHistoryPanel } from '../components/attendance/TeacherAttendanceHistoryPanel';
import { TeacherMonthlyAttendanceCalendar } from '../components/attendance/TeacherMonthlyAttendanceCalendar';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface TeacherAttendanceScreenProps {
  onBack?: () => void;
}

export const TeacherAttendanceScreen: React.FC<TeacherAttendanceScreenProps> = ({ onBack }) => {
  const {
    teachers,
    staffMembers,
    teacherAttendance,
    staffAttendance,
    leaveApplications,
    refreshAttendanceRecords,
    schedule,
    campusConfig,
    currentRole,
    schoolInfo,
    teacherCheckIn,
    teacherCheckOut,
    markTeacherStatus,
    staffCheckIn,
    staffCheckOut,
    markStaffStatus,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
    isAuthenticated,
    t,
    isDateHolidayOrOff,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<'daily_roster' | 'teacher_history' | 'monthly_calendar'>('daily_roster');
  const [showQRScannerModal, setShowQRScannerModal] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [dhakaTime, setDhakaTime] = useState(getDhakaNow());
  useEffect(() => {
    const timer = setInterval(() => {
      setDhakaTime(getDhakaNow());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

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
                'Location permission denied. Please allow location access and refresh GPS.'
              )
            : err.code === 3
            ? pickLang(
                'জিপিএস লোকেশন নিতে সময়সীমা শেষ হয়েছে। পুনরায় চেষ্টা করুন।',
                'GPS request timed out. Please refresh GPS.'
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

  const showGeofenceBlockError = () => {
    const radiusLabel = campusConfig?.radiusMeters || 1000;
    setActionError(
      geofenceState.status === 'error'
        ? geofenceState.errorMessage ||
            pickLang(
              'জিপিএস লোকেশন যাচাই করা যায়নি। অনুগ্রহ করে জিপিএস রিফ্রেশ করুন।',
              'GPS location could not be verified. Please refresh GPS.'
            )
        : pickLang(
            `সতর্কতা: আপনি স্কুল ক্যাম্পাসের ${localizeDigits(radiusLabel, 'bn')} মিটার সীমানার বাইরে অবস্থান করছেন।`,
            `Warning: You are outside the ${radiusLabel}m school campus boundary.`
          )
    );
    setTimeout(() => setActionError(null), 4500);
  };

  const activeTeachers = useMemo(
    () =>
      teachers
        .filter((tchr) => !tchr.accountDeleted && !tchr.isSubAccountDisabled && tchr.status !== 'inactive')
        .sort((a, b) => (a.nameEnglish || '').localeCompare(b.nameEnglish || '')),
    [teachers]
  );

  const activeStaffMembers = useMemo(
    () =>
      staffMembers
        .filter((stf) => !(stf as any).accountDeleted && !(stf as any).isSubAccountDisabled && stf.status !== 'inactive')
        .sort((a, b) => (a.nameEnglish || '').localeCompare(b.nameEnglish || '')),
    [staffMembers]
  );

  const activePersonnel = useMemo(
    () => [
      ...activeTeachers.map((p) => ({ kind: 'teacher' as const, key: `teacher:${p.id}`, person: p })),
      ...activeStaffMembers.map((p) => ({ kind: 'staff' as const, key: `staff:${p.id}`, person: p })),
    ],
    [activeTeachers, activeStaffMembers]
  );

  const [selectedDate, setSelectedDate] = useState<string>(() => getDhakaNow().dateISO);
  const [customTime, setCustomTime] = useState<string>(() => getDhakaNow().timeHHMM);
  const [selectedPersonKey, setSelectedPersonKey] = useState<string>(activePersonnel[0]?.key || '');

  useEffect(() => {
    if (!selectedPersonKey && activePersonnel.length > 0) {
      setSelectedPersonKey(activePersonnel[0].key);
    }
  }, [activePersonnel, selectedPersonKey]);

  const holidayInfo = isDateHolidayOrOff(selectedDate);
  const isFridayHoliday = holidayInfo.isWeeklyHoliday || isWeeklyHolidayDate(selectedDate, schedule.weeklyHolidays);
  const isHolidayOrOff = isFridayHoliday || holidayInfo.isAcademicHoliday;

  useEffect(() => {
    if (isAuthenticated) {
      refreshAttendanceRecords(selectedDate);
    }
  }, [selectedDate, isAuthenticated]);

  const approvedTeacherLeaveIds = useMemo(
    () =>
      new Set(
        leaveApplications
          .filter(
            (l) =>
              l.status === 'approved' &&
              (l.applicantType === 'teacher' || l.applicantType === 'staff') &&
              selectedDate >= l.startDate &&
              selectedDate <= l.endDate
          )
          .map((l) => l.applicantId)
      ),
    [leaveApplications, selectedDate]
  );

  const todayTeacherRecords = useMemo(
    () => teacherAttendance.filter((r) => r.date === selectedDate),
    [teacherAttendance, selectedDate]
  );

  const todayStaffRecords = useMemo(
    () => staffAttendance.filter((r) => r.date === selectedDate),
    [staffAttendance, selectedDate]
  );

  const resolvedPersonnelRows = useMemo(
    () =>
      activePersonnel.map(({ kind, key, person }) => {
        const rec =
          kind === 'teacher'
            ? todayTeacherRecords.find((r) => r.teacherId === person.id)
            : todayStaffRecords.find((r) => r.staffId === person.id);
        let status = rec?.status || 'not_marked';
        if ((status === 'not_marked' || status === 'absent') && approvedTeacherLeaveIds.has(person.id)) {
          status = 'on_leave';
        }
        return { kind, key, person, record: rec, resolvedStatus: status };
      }),
    [activePersonnel, todayTeacherRecords, todayStaffRecords, approvedTeacherLeaveIds]
  );

  const presentCount = resolvedPersonnelRows.filter((x) => x.resolvedStatus === 'present' || x.resolvedStatus === 'late').length;
  const lateCount = resolvedPersonnelRows.filter((x) => x.resolvedStatus === 'late').length;
  const onLeaveCount = resolvedPersonnelRows.filter((x) => x.resolvedStatus === 'on_leave').length;
  const absentCount = isHolidayOrOff
    ? 0
    : resolvedPersonnelRows.filter((x) => x.resolvedStatus === 'absent').length;
  const dayName = getWeekdayName(selectedDate, language);

  const [inH, inM] = customTime.split(':').map(Number);
  const [cutoffH, cutoffM] = (schedule.teacherLateCutoff || '08:10').split(':').map(Number);
  const isArrivalLate = inH * 60 + inM >= cutoffH * 60 + cutoffM;

  const markStatusFor = (
    kind: 'teacher' | 'staff',
    id: string,
    status: 'present' | 'late' | 'absent' | 'on_leave',
    timeStr?: string
  ) => {
    if ((status === 'present' || status === 'late') && !isPresentActionAllowed) {
      showGeofenceBlockError();
      return;
    }
    if (kind === 'teacher') {
      markTeacherStatus(id, status, selectedDate, timeStr);
    } else {
      markStaffStatus(id, status, selectedDate, timeStr);
    }
  };

  const handleQuickCheckIn = (kind: 'teacher' | 'staff', id: string, timeOverride?: string) => {
    if (!isPresentActionAllowed) {
      showGeofenceBlockError();
      return;
    }
    const tVal = timeOverride || dhakaTime.timeHHMM;
    if (kind === 'teacher') {
      teacherCheckIn(id, tVal, selectedDate);
    } else {
      staffCheckIn(id, tVal, selectedDate);
    }
  };

  const handleQuickCheckOut = (kind: 'teacher' | 'staff', id: string, timeOverride?: string) => {
    const tVal = timeOverride || dhakaTime.timeHHMM;
    if (kind === 'teacher') {
      teacherCheckOut(id, tVal, selectedDate);
    } else {
      staffCheckOut(id, tVal, selectedDate);
    }
  };

  const handleMarkAllPersonnelPresent = () => {
    if (!isPresentActionAllowed) {
      showGeofenceBlockError();
      return;
    }
    const timeStr = dhakaTime.timeHHMM;
    const [h, m] = timeStr.split(':').map(Number);
    const isLate = selectedDate === dhakaTime.dateISO ? h * 60 + m >= cutoffH * 60 + cutoffM : false;
    activeTeachers.forEach((tchr) => {
      if (approvedTeacherLeaveIds.has(tchr.id)) return;
      markTeacherStatus(tchr.id, isLate ? 'late' : 'present', selectedDate, timeStr);
    });
    activeStaffMembers.forEach((stf) => {
      if (approvedTeacherLeaveIds.has(stf.id)) return;
      markStaffStatus(stf.id, isLate ? 'late' : 'present', selectedDate, timeStr);
    });
  };

  const schoolDisplayName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);

  return (
    <div className="space-y-5">
      {/* Top Header Card */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SubPageBackButton onBack={onBack} />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold text-slate-900">
                {pickLang('শিক্ষক ও কর্মচারী হাজিরা', 'Teacher & Staff Attendance')}
              </h1>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {pickLang('ঢাকা লাইভ:', 'Dhaka Live:')} {localizeDigits(dhakaTime.timeHHMMSS, language)} · {formatDateLoc(dhakaTime.dateISO)}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {schoolDisplayName} · {pickLang('শিক্ষক ও কর্মচারীদের দৈনিক হাজিরা, ইতিহাস ও মাসিক ক্যালেন্ডার', 'Teacher and staff daily attendance, history & monthly calendar')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap no-print">
          <button
            type="button"
            onClick={() => setShowQRScannerModal(true)}
            className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-amber-300" />
            <span>{pickLang('কিউআর হাজিরা স্ক্যানার', 'QR Attendance Scanner')}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 border border-slate-300 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-800" />
            <span>{pickLang('প্রিন্ট', 'Print')}</span>
          </button>
        </div>
      </div>

      {/* Campus 1000m Geofence & Time Window Status Bar */}
      <div className="bg-white px-4 py-2.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold ${
              campusConfig?.gpsEnabled === false
                ? 'bg-slate-100 text-slate-700'
                : geofenceState.status === 'outside' || geofenceState.status === 'error'
                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>
              {campusConfig?.gpsEnabled === false
                ? pickLang('জিপিএস যাচাই বন্ধ', 'GPS Check Disabled')
                : geofenceState.status === 'error'
                ? geofenceState.errorMessage || pickLang('জিপিএস লোকেশন পাওয়া যায়নি', 'GPS Location Unavailable')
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
        <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-600 flex-wrap">
          <Clock className="w-3.5 h-3.5 text-emerald-700" />
          <span>
            {pickLang('সময়সূচি:', 'Window:')}{' '}
            {formatTime12HourLocalized(schedule.openingTime || '08:00', language)} –{' '}
            {pickLang('লেট:', 'Late:')} {formatTime12HourLocalized(schedule.teacherLateCutoff || '08:10', language)} –{' '}
            {pickLang('ছুটি:', 'Closing:')} {formatTime12HourLocalized(schedule.teacherClosingTime || schedule.closingTime || '14:00', language)}
          </span>
        </div>
      </div>

      {actionError && (
        <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl text-xs font-bold flex items-center gap-2 no-print">
          <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Navigation */}
      <div className="no-print">
        <VerticalMenuBox
          title={pickLang('শিক্ষক ও কর্মচারী হাজিরা নেভিগেশন', 'Teacher & Staff Attendance Navigation')}
          activeId={activeTab}
          items={[
            {
              id: 'daily_roster',
              label: pickLang('শিক্ষক ও কর্মচারী হাজিরা (দৈনিক রেজিস্টার)', 'Teacher & Staff Attendance'),
              subtitle: pickLang('সকল নিবন্ধিত শিক্ষক ও কর্মচারীর উপস্থিতি, বিলম্ব ও অনুপস্থিতি মার্কিং', 'Daily teacher & staff marking, check-in/out & status register'),
              meta: formatNumLoc(activePersonnel.length),
              icon: LogIn,
              onClick: () => setActiveTab('daily_roster'),
            },
            {
              id: 'teacher_history',
              label: pickLang('শিক্ষক হাজিরা ইতিহাস', 'Teacher Attendance History'),
              subtitle: pickLang('শিক্ষকভিত্তিক তারিখ অনুযায়ী উপস্থিতি, সময় ও অডিট লগ', 'Individual teacher attendance log, timings & audit trail'),
              icon: History,
              onClick: () => setActiveTab('teacher_history'),
            },
            {
              id: 'monthly_calendar',
              label: pickLang('মাসিক শিক্ষক উপস্থিতি ক্যালেন্ডার', 'Monthly Teacher Attendance Calendar'),
              subtitle: pickLang('সবুজ/লাল/হলুদ বৃত্ত ও সুনির্দিষ্ট অনুপস্থিতির তারিখসহ মাসিক ক্যালেন্ডার', 'Monthly calendar with green/red/yellow markers & exact absence dates'),
              icon: Calendar,
              onClick: () => setActiveTab('monthly_calendar'),
            },
          ]}
        />
      </div>

      {/* Friday / Academic Holiday Banners */}
      {isFridayHoliday && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl flex items-center gap-3 text-xs text-rose-950">
          <Calendar className="w-5 h-5 text-rose-700 flex-shrink-0" />
          <div>
            <div className="font-bold">{pickLang('সাপ্তাহিক ছুটি — শুক্রবার', 'Official Weekly Holiday — Friday')}</div>
            <div className="text-[11px] text-rose-800 mt-0.5">
              {pickLang(
                'শুক্রবারে পাঠদান ও শিক্ষক-কর্মচারী হাজিরা বন্ধ থাকে। কোনো শিক্ষক বা কর্মচারীকে অনুপস্থিত গণ্য করা হয় না।',
                'School is closed on Fridays. No teacher or staff absences are counted on Fridays.'
              )}
            </div>
          </div>
        </div>
      )}

      {holidayInfo.isAcademicHoliday && (
        <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl flex items-center gap-3 text-xs text-amber-950">
          <Calendar className="w-5 h-5 text-amber-700 flex-shrink-0" />
          <div>
            <div className="font-bold">
              {pickLang('সরকারি / প্রাতিষ্ঠানিক ছুটি:', 'Government / Institutional Holiday:')}{' '}
              {pickLang(holidayInfo.holidayTitle, holidayInfo.holidayTitleEnglish || holidayInfo.holidayTitle)}
            </div>
            <div className="text-[11px] text-amber-800 mt-0.5">
              {pickLang(
                'ছুটির দিনে কোনো শিক্ষক বা কর্মচারীর অনুপস্থিতি গণনা করা হবে না।',
                'No teacher or staff absences are counted on official holidays.'
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: DAILY TEACHER & STAFF ROSTER */}
      {activeTab === 'daily_roster' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-center">
              <span className="text-xs text-slate-500 font-semibold">{pickLang('মোট শিক্ষক ও কর্মচারী', 'Total Teachers & Staff')}</span>
              <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-0.5">
                {formatNumLoc(activePersonnel.length)}
              </div>
            </div>
            <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-200 text-center">
              <span className="text-xs text-emerald-900 font-semibold">{pickLang('উপস্থিত (সঠিক+লেট)', 'Present')}</span>
              <div className="text-2xl font-black text-emerald-800 font-mono tabular-nums mt-0.5">
                {formatNumLoc(presentCount)}
              </div>
            </div>
            <div className="bg-amber-50/70 p-3.5 rounded-xl border border-amber-300 text-center">
              <span className="text-xs text-amber-900 font-semibold">{pickLang('দেরিতে উপস্থিত', 'Late')}</span>
              <div className="text-2xl font-black text-amber-700 font-mono tabular-nums mt-0.5">
                {formatNumLoc(lateCount)}
              </div>
            </div>
            <div className="bg-rose-50/60 p-3.5 rounded-xl border border-rose-200 text-center">
              <span className="text-xs text-rose-900 font-semibold">{pickLang('অনুপস্থিত / ছুটি', 'Absent / Leave')}</span>
              <div className="text-2xl font-black text-rose-700 font-mono tabular-nums mt-0.5">
                {formatNumLoc(absentCount + onLeaveCount)}
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs no-print space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <LogIn className="w-4 h-4 text-emerald-800" />
                <span>{pickLang('শিক্ষক ও কর্মচারী উপস্থিতি ও সময় এন্ট্রি', 'Teacher & Staff Attendance & Time Entry')}</span>
              </h2>
              <button
                type="button"
                onClick={handleMarkAllPersonnelPresent}
                className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" />
                <span>{pickLang('সকল শিক্ষক ও কর্মচারী উপস্থিত চিহ্নিত করুন', 'Mark All Teachers & Staff Present')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {pickLang('শিক্ষক / কর্মচারী নির্বাচন', 'Select Teacher / Staff')}
                </label>
                <select
                  value={selectedPersonKey}
                  onChange={(e) => setSelectedPersonKey(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium bg-white"
                >
                  {activePersonnel.map(({ kind, key, person }) => (
                    <option key={key} value={key}>
                      [{kind === 'teacher' ? pickLang('শিক্ষক', 'Teacher') : pickLang('কর্মচারী', 'Staff')}]{' '}
                      {pickLang(person.nameBangla, person.nameEnglish)} ({getDesignationLocalized(person.designation, language)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">{pickLang('তারিখ', 'Date')}</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono font-bold bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">{pickLang('সময়', 'Time')}</label>
                <input
                  type="time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono font-bold bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={() => {
                    const chosen = activePersonnel.find((p) => p.key === selectedPersonKey);
                    if (chosen) handleQuickCheckIn(chosen.kind, chosen.person.id, customTime);
                  }}
                  className="w-full py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{pickLang('চেক-ইন', 'Check In')}</span>
                </button>
              </div>
            </div>

            <div
              className={`p-2.5 rounded-lg border text-xs flex items-center justify-between ${
                isArrivalLate ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-emerald-50 border-emerald-300 text-emerald-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span>
                  {pickLang('আগমন সময়:', 'Arrival Time:')} <b>{formatTime12HourLocalized(customTime, language)}</b> ·{' '}
                  {isArrivalLate
                    ? pickLang('বিলম্বিত উপস্থিতি (লেট)', 'Late Arrival')
                    : pickLang('সময়মতো উপস্থিতি', 'On-Time Arrival')}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden p-3 sm:p-4">
            <div className="hidden print:block mb-4">
              <SchoolHeader
                variant="document"
                title={pickLang('দৈনিক শিক্ষক ও কর্মচারী উপস্থিতি রেজিস্টার', 'Daily Teacher & Staff Attendance Register')}
                subtitle={pickLang(
                  `তারিখ: ${formatDateLoc(selectedDate)} (${dayName}) · ${schoolInfo.nameBangla}`,
                  `Date: ${formatDateLoc(selectedDate)} (${dayName}) · ${schoolInfo.nameEnglish}`
                )}
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 uppercase font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-3">{pickLang('নাম, ক্যাটাগরি ও পদবি', 'Name, Category & Designation')}</th>
                    <th className="p-3 text-center">{pickLang('চেক-ইন', 'Check-in')}</th>
                    <th className="p-3 text-center">{pickLang('চেক-আউট', 'Check-out')}</th>
                    <th className="p-3 text-center">{pickLang('অবস্থা', 'Status')}</th>
                    <th className="p-3 text-center">{pickLang('বিলম্ব', 'Late')}</th>
                    <th className="p-3 text-center no-print">{pickLang('হাজিরা মার্কিং', 'Mark Attendance')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resolvedPersonnelRows.map(({ kind, key, person, record, resolvedStatus }) => {
                    const tName = pickLang(person.nameBangla, person.nameEnglish);
                    const actualCheckIn = record?.checkInTime || record?.timeIn;
                    return (
                      <tr key={key} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar type="teacher" id={person.id} name={tName} photoUrl={person.photoUrl} size="sm" />
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                                <span>{tName}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                    kind === 'teacher'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-sky-50 text-sky-800 border-sky-200'
                                  }`}
                                >
                                  {kind === 'teacher' ? pickLang('শিক্ষক', 'Teacher') : pickLang('কর্মচারী', 'Staff')}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {getDesignationLocalized(person.designation, language)} · {localizeDigits(person.mobile, language)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-slate-800">
                          {actualCheckIn ? formatTime12HourLocalized(actualCheckIn, language) : '—'}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-slate-800">
                          <div>{record?.checkOutTime ? formatTime12HourLocalized(record.checkOutTime, language) : '—'}</div>
                          {(record?.durationHours || 0) > 0 && (
                            <div className="text-[10px] text-slate-500 font-semibold">
                              {formatNumLoc(record?.durationHours || 0)} {pickLang('ঘণ্টা', 'hrs')}
                            </div>
                          )}
                          {(record?.overtimeMinutes || 0) > 0 && (
                            <div className="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                              +{formatDurationMinutes(record?.overtimeMinutes || 0, language)} {pickLang('ওভারটাইম', 'OT')}
                            </div>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          {resolvedStatus !== 'not_marked' ? (
                            <span
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                                resolvedStatus === 'present'
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : resolvedStatus === 'late'
                                  ? 'bg-amber-100 text-amber-800 border-amber-300'
                                  : resolvedStatus === 'on_leave'
                                  ? 'bg-sky-100 text-sky-800 border-sky-300'
                                  : 'bg-rose-100 text-rose-800 border-rose-300'
                              }`}
                            >
                              {resolvedStatus === 'present'
                                ? pickLang('উপস্থিত', 'Present')
                                : resolvedStatus === 'late'
                                ? pickLang('বিলম্ব (লেট)', 'Late')
                                : resolvedStatus === 'on_leave'
                                ? pickLang('ছুটি', 'Leave')
                                : pickLang('অনুপস্থিত', 'Absent')}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold border bg-slate-100 text-slate-600 border-slate-300">
                              {pickLang('অনির্ধারিত', 'Not Marked')}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-amber-700">
                          {record?.lateMinutes
                            ? pickLang(`${formatNumLoc(record.lateMinutes)} মি.`, `${record.lateMinutes}m`)
                            : '—'}
                        </td>
                        <td className="p-3 text-center no-print">
                          <div className="flex items-center justify-center gap-1 flex-wrap">
                            <button
                              type="button"
                              onClick={() => markStatusFor(kind, person.id, 'present', customTime)}
                              className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors border cursor-pointer ${
                                record?.status === 'present'
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              {pickLang('উপস্থিত', 'Present')}
                            </button>
                            <button
                              type="button"
                              onClick={() => markStatusFor(kind, person.id, 'late', customTime)}
                              className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors border cursor-pointer ${
                                record?.status === 'late'
                                  ? 'bg-amber-600 text-white border-amber-600'
                                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                              }`}
                            >
                              {pickLang('লেট', 'Late')}
                            </button>
                            <button
                              type="button"
                              onClick={() => markStatusFor(kind, person.id, 'absent')}
                              className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors border cursor-pointer ${
                                record?.status === 'absent'
                                  ? 'bg-rose-700 text-white border-rose-700'
                                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                              }`}
                            >
                              {pickLang('অনুপস্থিত', 'Absent')}
                            </button>
                            <button
                              type="button"
                              onClick={() => markStatusFor(kind, person.id, 'on_leave')}
                              className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors border cursor-pointer ${
                                record?.status === 'on_leave'
                                  ? 'bg-sky-700 text-white border-sky-700'
                                  : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
                              }`}
                            >
                              {pickLang('ছুটি', 'Leave')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickCheckIn(kind, person.id)}
                              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-[11px] font-bold cursor-pointer"
                            >
                              {pickLang('ইন-টাইম', 'In-Time')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickCheckOut(kind, person.id)}
                              className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-300 rounded text-[11px] font-bold cursor-pointer"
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

      {/* TAB 2: TEACHER ATTENDANCE HISTORY */}
      {activeTab === 'teacher_history' && <TeacherAttendanceHistoryPanel />}

      {/* TAB 3: MONTHLY TEACHER ATTENDANCE CALENDAR */}
      {activeTab === 'monthly_calendar' && <TeacherMonthlyAttendanceCalendar />}

      {showQRScannerModal && (
        <QRScannerModal isOpen={showQRScannerModal} onClose={() => setShowQRScannerModal(false)} />
      )}
    </div>
  );
};
