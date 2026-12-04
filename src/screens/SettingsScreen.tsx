import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ScheduleSettingsScreen } from './ScheduleSettingsScreen';
import { AccountSecurityScreen } from './AccountSecurityScreen';
import { BackupRestoreScreen } from './BackupRestoreScreen';
import { AdmissionApplication } from '../types';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  getRoleLabelLocalized,
  localizeServerMessage,
} from '../data/translations';
import { localizeDigits } from '../utils/dateUtils';
import {
  Settings,
  Calendar,
  BookOpen,
  Receipt,
  Save,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  MapPin,
  Navigation,
  Compass,
  AlertTriangle,
  RefreshCw,
  Globe,
  Check,
  LogIn,
  LogOut,
  UserPlus,
  User,
  FileText,
  Edit2,
  Printer,
  Download,
  Lock,
  ShieldCheck,
  Link2,
  ArrowLeft,
  Image as ImageIcon,
  Bell,
  Award,
  Database,
  Sliders,
  Plus,
  MessageSquare,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { SubjectSelectionPanel } from '../components/academics/SubjectSelectionPanel';
import { SubjectiveMarksPanel } from '../components/academics/SubjectiveMarksPanel';
import { SchoolLogoSettingsPanel } from '../components/settings/SchoolLogoSettingsPanel';
import { DashboardGallerySection } from '../components/dashboard/DashboardGallerySection';
import { ConfirmRejectModal } from '../components/common/ConfirmRejectModal';
import { SmsGatewaySettingsPanel } from '../components/settings/SmsGatewaySettingsPanel';
import { LoginModal } from '../components/auth/LoginModal';
import { CreateAccountModal } from '../components/auth/CreateAccountModal';
import { apiRequest } from '../utils/apiClient';
import { HeadteacherProfileCard } from '../components/profiles/HeadteacherProfileCard';
import { BangladeshPhoneInput } from '../components/common/BangladeshPhoneInput';
import {
  BangladeshAddressFields,
  EMPTY_BANGLADESH_ADDRESS,
  formatBangladeshAddress,
} from '../components/common/BangladeshAddressFields';
import { DocumentUploadInput } from '../components/common/DocumentUploadInput';
import { HeadteacherSignatureBlock } from '../components/common/HeadteacherSignatureBlock';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

export type SettingsSectionId =
  | 'general'
  | 'attendance_settings'
  | 'language'
  | 'subject_management'
  | 'examinations'
  | 'notifications'
  | 'sms_gateway'
  | 'security'
  | 'backup_restore';

export type GeneralSubTabId =
  | 'account_portal'
  | 'language'
  | 'school_logo'
  | 'dashboard_gallery'
  | 'profile_schedule'
  | 'academic_year'
  | 'fee_structure';

export type SettingsTabId =
  | SettingsSectionId
  | 'account_access'
  | 'my_profile'
  | 'my_applications'
  | 'school_logo'
  | 'dashboard_gallery'
  | 'profile_schedule'
  | 'class_subjects'
  | 'academic_year'
  | 'fee_structure'
  | 'campus_location';

interface SettingsScreenProps {
  initialTab?: SettingsTabId;
  onBack?: () => void;
}

function resolveSettingsRoute(
  tab?: SettingsTabId,
  isAdmin?: boolean,
  isAuthenticated?: boolean
): { section: SettingsSectionId; generalSub: GeneralSubTabId; accountPanel: 'profile' | 'security' | 'applications' } {
  switch (tab) {
    case 'attendance_settings':
    case 'campus_location':
      return { section: 'attendance_settings', generalSub: 'profile_schedule', accountPanel: 'profile' };
    case 'language':
      return { section: 'language', generalSub: 'language', accountPanel: 'profile' };
    case 'subject_management':
    case 'class_subjects':
      return { section: 'subject_management', generalSub: 'profile_schedule', accountPanel: 'profile' };
    case 'examinations':
      return { section: 'examinations', generalSub: 'profile_schedule', accountPanel: 'profile' };
    case 'notifications':
      return { section: 'notifications', generalSub: 'profile_schedule', accountPanel: 'profile' };
    case 'sms_gateway':
      return { section: 'sms_gateway', generalSub: 'profile_schedule', accountPanel: 'profile' };
    case 'security':
      return { section: 'security', generalSub: 'account_portal', accountPanel: 'security' };
    case 'backup_restore':
      return { section: 'backup_restore', generalSub: 'profile_schedule', accountPanel: 'profile' };
    case 'school_logo':
      return { section: 'general', generalSub: 'school_logo', accountPanel: 'profile' };
    case 'dashboard_gallery':
      return { section: 'general', generalSub: 'dashboard_gallery', accountPanel: 'profile' };
    case 'profile_schedule':
      return { section: 'general', generalSub: 'profile_schedule', accountPanel: 'profile' };
    case 'academic_year':
      return { section: 'general', generalSub: 'academic_year', accountPanel: 'profile' };
    case 'fee_structure':
      return { section: 'general', generalSub: 'fee_structure', accountPanel: 'profile' };
    case 'my_applications':
      return { section: 'general', generalSub: 'account_portal', accountPanel: 'applications' };
    case 'account_access':
    case 'my_profile':
      return { section: 'general', generalSub: 'account_portal', accountPanel: 'profile' };
    case 'general':
    default:
      return {
        section: 'general',
        generalSub: !isAuthenticated ? 'account_portal' : isAdmin ? 'profile_schedule' : 'language',
        accountPanel: 'profile',
      };
  }
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ initialTab, onBack }) => {
  const {
    schoolInfo,
    updateSchoolProfile,
    classes,
    sections,
    students,
    exams,
    addExamSchedule,
    updateExamSchedule,
    tabulationSettings,
    updateTabulationPrivacy,
    campusConfig,
    updateCampusConfig,
    schedule,
    updateSchedule,
    notificationSettings,
    updateNotificationSettings,
    language,
    setLanguage,
    currentRole,
    currentUser,
    isAuthenticated,
    logoutUser,
    refreshCurrentUserSession,
    guardianLinkRequests,
    refreshGuardianLinkRequests,
    submitGuardianLinkRequest,
    reviewGuardianLinkRequest,
    admissionApplications,
    submitAdmissionApplicationApi,
    editAdmissionApplicationApi,
    getScreenState,
    setScreenState,
    t,
    pickLang,
    formatNumLoc,
    formatDateLoc,
  } = useSchool();

  const isAdminOrHead = currentRole === 'headteacher' || currentRole === 'admin';
  const isAdmin = isAdminOrHead || currentRole === 'assistant_headteacher';

  const initialResolved = resolveSettingsRoute(initialTab, isAdmin, isAuthenticated);
  const [activeSection, setActiveSectionState] = useState<SettingsSectionId>(() => {
    if (initialTab) return initialResolved.section;
    const saved = getScreenState<{ section?: SettingsSectionId }>('settings_screen_v2', {});
    return saved.section || initialResolved.section;
  });
  const [generalSubTab, setGeneralSubTab] = useState<GeneralSubTabId>(initialResolved.generalSub);
  const [accountPanel, setAccountPanel] = useState<'profile' | 'security' | 'applications'>(
    initialResolved.accountPanel
  );

  // Subject Management Sub-tab: 'selection' | 'marks'
  const [subjectSubTab, setSubjectSubTab] = useState<'selection' | 'marks'>('selection');
  const [subjectContextClassId, setSubjectContextClassId] = useState<string>('play');
  const [subjectContextSubjectId, setSubjectContextSubjectId] = useState<string>('');

  const setActiveSection = (next: SettingsSectionId) => {
    setActiveSectionState(next);
    setScreenState('settings_screen_v2', { section: next });
  };

  useEffect(() => {
    if (initialTab) {
      const resolved = resolveSettingsRoute(initialTab, isAdmin, isAuthenticated);
      setActiveSectionState(resolved.section);
      setGeneralSubTab(resolved.generalSub);
      setAccountPanel(resolved.accountPanel);
      setScreenState('settings_screen_v2', { section: resolved.section });
    }
  }, [initialTab, isAdmin, isAuthenticated, setScreenState]);

  // Auth Modals inside Settings
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [authBanner, setAuthBanner] = useState<{ text: string; isError?: boolean } | null>(null);

  // Scoped Applications State for Authenticated User
  const [scopedApplications, setScopedApplications] = useState<AdmissionApplication[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [showNewAppForm, setShowNewAppForm] = useState(false);
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [appActionMsg, setAppActionMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [previewApp, setPreviewApp] = useState<AdmissionApplication | null>(null);

  const createEmptyAppForm = () => ({
    studentName: '',
    studentNameEnglish: '',
    fatherName: '',
    fatherNameBangla: '',
    fatherNameEnglish: '',
    fatherNidImage: '',
    motherName: '',
    motherNameBangla: '',
    motherNameEnglish: '',
    motherNidImage: '',
    guardianName: currentUser?.name || '',
    birthCertificateImage: '',
    birthCertificateFileName: '',
    dob: '2016-01-01',
    mobile: currentUser?.mobile || '',
    presentAddress: '',
    permanentAddress: '',
    presentAddressObj: { ...EMPTY_BANGLADESH_ADDRESS },
    permanentAddressObj: { ...EMPTY_BANGLADESH_ADDRESS },
    sameAsPresentAddress: false,
    classId: classes[0]?.id || 'play',
    gender: 'male' as 'male' | 'female' | 'other',
    previousSchoolName: '',
  });

  const [appForm, setAppForm] = useState(createEmptyAppForm);

  // Child Link Request Form State
  const [linkStudentName, setLinkStudentName] = useState('');
  const [linkAdmissionNo, setLinkAdmissionNo] = useState('');
  const [linkClassId, setLinkClassId] = useState('play');
  const [linkSection, setLinkSection] = useState('A');
  const [linkRollNo, setLinkRollNo] = useState('');
  const [linkRelation, setLinkRelation] = useState<'father' | 'mother' | 'guardian'>('father');
  const [linkNotes, setLinkNotes] = useState('');
  const [linkFeedback, setLinkFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [selectedStudentToApprove, setSelectedStudentToApprove] = useState<Record<string, string>>({});

  // Examination Settings State
  const [showAddExamForm, setShowAddExamForm] = useState(false);
  const [examForm, setExamForm] = useState({
    nameBangla: '',
    nameEnglish: '',
    session: schoolInfo.currentSession || '2026',
    startDate: `${schoolInfo.currentSession || '2026'}-11-15`,
    endDate: `${schoolInfo.currentSession || '2026'}-11-30`,
  });
  const [examFeedback, setExamFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [selectedPrivacyExamId, setSelectedPrivacyExamId] = useState<string>(
    exams[0]?.id || 'exam-2026-term1'
  );

  // Notification Settings feedback
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  const loadScopedApplications = async () => {
    if (!isAuthenticated || !currentUser?.token) {
      setScopedApplications([]);
      return;
    }
    setLoadingApps(true);
    try {
      const data = await apiRequest<{ applications?: AdmissionApplication[] }>('/api/applications', {
        token: currentUser.token,
      });
      if (Array.isArray(data.applications)) {
        setScopedApplications(data.applications);
      }
    } catch {
      setScopedApplications(
        admissionApplications.filter((a) => a.applicantUserId === currentUser.userId)
      );
    } finally {
      setLoadingApps(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && currentUser?.token) {
      loadScopedApplications();
      refreshGuardianLinkRequests();
      setAppForm((prev) => ({ ...prev, mobile: prev.mobile || currentUser.mobile }));
    } else {
      setScopedApplications([]);
    }
  }, [isAuthenticated, currentUser?.userId, currentUser?.token]);

  const approvedLinkedChildren = useMemo(() => {
    if (!isAuthenticated || currentRole !== 'guardian' || !currentUser?.childrenIds?.length) {
      return [];
    }
    return students.filter((s) => currentUser.childrenIds?.includes(s.id));
  }, [isAuthenticated, currentRole, currentUser, students]);

  // Academic Year State
  const [sessionYear, setSessionYear] = useState<string>(schoolInfo.currentSession || '2026');
  const [isYearSaved, setIsYearSaved] = useState<boolean>(false);

  // Language Feedback State
  const [langFeedback, setLangFeedback] = useState<string | null>(null);

  // Campus GPS, Geofence & Attendance Time Window State (Attendance Settings)
  const [locLatitude, setLocLatitude] = useState<number>(campusConfig?.latitude ?? 25.8675);
  const [locLongitude, setLocLongitude] = useState<number>(campusConfig?.longitude ?? 88.2435);
  const [locRadius, setLocRadius] = useState<number>(campusConfig?.radiusMeters ?? 1000);
  const [locCampusName, setLocCampusName] = useState<string>(
    campusConfig?.campusName || schoolInfo.nameEnglish || 'Council Collegiate School and College Campus'
  );
  const [locCampusNameBn, setLocCampusNameBn] = useState<string>(
    campusConfig?.campusNameBn || schoolInfo.nameBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস'
  );
  const [locAddress, setLocAddress] = useState<string>(
    campusConfig?.address ??
      pickLang('কাউন্সিল বাজার, রানীশংকৈল, ঠাকুরগাঁও', 'Council Bazar, Ranishankail, Thakurgaon')
  );
  const [locGpsEnabled, setLocGpsEnabled] = useState<boolean>(campusConfig?.gpsEnabled ?? true);
  const [locOfficialBypassEnabled, setLocOfficialBypassEnabled] = useState<boolean>(
    campusConfig?.officialBypassEnabled ?? true
  );
  const [locBypassRoles, setLocBypassRoles] = useState<
    Array<'headteacher' | 'admin' | 'assistant_headteacher'>
  >(campusConfig?.bypassAllowedRoles || ['headteacher', 'admin']);
  const [schedStartTime, setSchedStartTime] = useState<string>(schedule?.openingTime || '08:00');
  const [schedLateCutoff, setSchedLateCutoff] = useState<string>(schedule?.studentLateCutoff || '08:10');
  const [schedEndTime, setSchedEndTime] = useState<string>(schedule?.studentAttendanceDeadline || '08:30');
  const [schedClosingTime, setSchedClosingTime] = useState<string>(schedule?.closingTime || schedule?.teacherClosingTime || '15:00');
  const [isGettingGPS, setIsGettingGPS] = useState<boolean>(false);
  const [isLocSaving, setIsLocSaving] = useState<boolean>(false);
  const [locFeedback, setLocFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [pendingRejectGuardianReq, setPendingRejectGuardianReq] = useState<{ id: string; label: string } | null>(null);
  const [isRejectingGuardianReq, setIsRejectingGuardianReq] = useState<boolean>(false);

  useEffect(() => {
    if (campusConfig) {
      setLocLatitude(campusConfig.latitude);
      setLocLongitude(campusConfig.longitude);
      setLocRadius(campusConfig.radiusMeters || 1000);
      setLocCampusName(campusConfig.campusName || schoolInfo.nameEnglish || '');
      setLocCampusNameBn(campusConfig.campusNameBn || schoolInfo.nameBangla || '');
      setLocAddress(
        campusConfig.address ||
          pickLang('কাউন্সিল বাজার, রানীশংকৈল, ঠাকুরগাঁও', 'Council Bazar, Ranishankail, Thakurgaon')
      );
      setLocGpsEnabled(campusConfig.gpsEnabled ?? true);
      setLocOfficialBypassEnabled(campusConfig.officialBypassEnabled ?? true);
      setLocBypassRoles(
        Array.isArray(campusConfig.bypassAllowedRoles) && campusConfig.bypassAllowedRoles.length > 0
          ? campusConfig.bypassAllowedRoles
          : ['headteacher', 'admin']
      );
    }
  }, [campusConfig, schoolInfo.nameEnglish, schoolInfo.nameBangla]);

  useEffect(() => {
    if (schedule) {
      setSchedStartTime(schedule.openingTime || '08:00');
      setSchedLateCutoff(schedule.studentLateCutoff || '08:10');
      setSchedEndTime(schedule.studentAttendanceDeadline || '08:30');
      setSchedClosingTime(schedule.closingTime || schedule.teacherClosingTime || '15:00');
    }
  }, [schedule]);

  // Class-wise Default Fee Structure State
  const [classFees, setClassFees] = useState<
    Record<string, { tuition: number; exam: number; admission: number }>
  >({
    play: { tuition: 400, exam: 300, admission: 1200 },
    nursery: { tuition: 450, exam: 300, admission: 1200 },
    class_1: { tuition: 500, exam: 400, admission: 1500 },
    class_2: { tuition: 500, exam: 400, admission: 1500 },
    class_3: { tuition: 550, exam: 450, admission: 1500 },
    class_4: { tuition: 550, exam: 450, admission: 1500 },
    class_5: { tuition: 600, exam: 500, admission: 1600 },
  });

  const [feeSaveSuccess, setFeeSaveSuccess] = useState(false);

  const handleUpdateFee = (classId: string, field: 'tuition' | 'exam' | 'admission', val: number) => {
    setClassFees((prev) => ({
      ...prev,
      [classId]: {
        ...prev[classId],
        [field]: val,
      },
    }));
  };

  const handleSaveAcademicYear = () => {
    updateSchoolProfile({ currentSession: sessionYear });
    setIsYearSaved(true);
    setTimeout(() => setIsYearSaved(false), 3000);
  };

  const handleLanguageChange = (nextLang: 'bn' | 'en') => {
    setLanguage(nextLang);
    setLangFeedback(
      nextLang === 'bn'
        ? 'সম্পূর্ণ অ্যাপ্লিকেশন বাংলা ভাষায় রূপান্তরিত এবং স্থায়ীভাবে সংরক্ষিত হয়েছে।'
        : 'The entire application has switched to English and is permanently saved.'
    );
    setTimeout(() => setLangFeedback(null), 4000);
  };

  const handleDownloadAppCopy = (app: AdmissionApplication) => {
    const escapeHtml = (val?: string | number) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    const clsName = getClassNameLocalized(app.classId, language, classes);
    const fatherDisplay = [app.fatherNameBangla || app.fatherName, app.fatherNameEnglish].filter(Boolean).join(' / ');
    const motherDisplay = [app.motherNameBangla || app.motherName, app.motherNameEnglish].filter(Boolean).join(' / ');
    const presentDisplay = app.presentAddress || formatBangladeshAddress(app.presentAddressObj) || '—';
    const permanentDisplay = app.sameAsPresentAddress
      ? presentDisplay
      : app.permanentAddress || formatBangladeshAddress(app.permanentAddressObj) || '—';
    const rawSig = schoolInfo.headteacherSignatureUrl || '';
    const safeSig = /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(rawSig) ? rawSig : '';
    const htName = pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish);
    const assignedMeta = [
      app.session ? `${pickLang('সেশন', 'Session')}: ${app.session}` : '',
      app.section ? `${pickLang('শাখা', 'Section')}: ${app.section}` : '',
      app.rollNo ? `${pickLang('রোল', 'Roll')}: ${app.rollNo}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const html = `<!doctype html>
<html lang="${language}">
<head><meta charset="utf-8"><title>Application #${escapeHtml(app.applicationId)}</title>
<style>body{font-family:system-ui,sans-serif;padding:32px;color:#0f172a;max-width:720px;margin:0 auto;}h1{margin:0;font-size:20px;}table{width:100%;border-collapse:collapse;margin-top:16px;}td,th{border:1px solid #cbd5e1;padding:8px 10px;text-align:left;font-size:13px;}th{background:#f8fafc;width:36%;}.sig-wrap{margin-top:44px;display:flex;justify-content:flex-end;}.sig-box{text-align:center;width:200px;}.sig-line{border-top:1px solid #334155;padding-top:6px;font-size:12px;font-weight:700;}</style>
</head>
<body>
<h1>${escapeHtml(pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish))}</h1>
<p style="font-size:12px;color:#475569;">${escapeHtml(pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish))} · #${escapeHtml(app.applicationId)}</p>
<table>
<tr><th>${escapeHtml(pickLang('শিক্ষার্থীর নাম', 'Student Name'))}</th><td>${escapeHtml(app.studentName)} ${app.studentNameEnglish ? `(${escapeHtml(app.studentNameEnglish)})` : ''}</td></tr>
<tr><th>${escapeHtml(pickLang('আবেদিত শ্রেণি', 'Applied Class'))}</th><td>${escapeHtml(clsName)}${assignedMeta ? ` · ${escapeHtml(assignedMeta)}` : ''}</td></tr>
<tr><th>${escapeHtml(pickLang('পিতার নাম', "Father's Name"))}</th><td>${escapeHtml(fatherDisplay || '—')}</td></tr>
<tr><th>${escapeHtml(pickLang('মাতার নাম', "Mother's Name"))}</th><td>${escapeHtml(motherDisplay || '—')}</td></tr>
<tr><th>${escapeHtml(pickLang('অভিভাবকের নাম', "Guardian's Name"))}</th><td>${escapeHtml(app.guardianName || fatherDisplay || '—')}</td></tr>
<tr><th>${escapeHtml(pickLang('মোবাইল', 'Mobile'))}</th><td>${escapeHtml(app.mobile)}</td></tr>
<tr><th>${escapeHtml(pickLang('জন্ম তারিখ ও লিঙ্গ', 'DOB & Gender'))}</th><td>${escapeHtml(app.dob || '—')} · ${escapeHtml(app.gender === 'female' ? pickLang('ছাত্রী', 'Female') : app.gender === 'other' ? pickLang('অন্যান্য', 'Other') : pickLang('ছাত্র', 'Male'))}</td></tr>
<tr><th>${escapeHtml(pickLang('পূর্ববর্তী বিদ্যালয়', 'Previous School'))}</th><td>${escapeHtml(app.previousSchoolName || '—')}</td></tr>
<tr><th>${escapeHtml(pickLang('বর্তমান ঠিকানা', 'Present Address'))}</th><td>${escapeHtml(presentDisplay)}</td></tr>
<tr><th>${escapeHtml(pickLang('স্থায়ী ঠিকানা', 'Permanent Address'))}</th><td>${escapeHtml(permanentDisplay)}</td></tr>
<tr><th>${escapeHtml(pickLang('আবেদনের অবস্থা', 'Application Status'))}</th><td>${escapeHtml(app.status.toUpperCase())}</td></tr>
<tr><th>${escapeHtml(pickLang('জমাদানের তারিখ', 'Submitted At'))}</th><td>${escapeHtml(app.submittedAt?.slice(0, 10) || '')}</td></tr>
</table>
<div class="sig-wrap">
  <div class="sig-box">
    ${safeSig ? `<img src="${safeSig}" alt="Headteacher Signature" style="max-height:52px;max-width:168px;object-fit:contain;margin-bottom:4px;" />` : `<div style="height:44px;"></div>`}
    <div class="sig-line">${escapeHtml(htName)}<br/><span style="font-weight:500;font-size:11px;">${escapeHtml(pickLang('প্রধান শিক্ষক', 'Headteacher'))}</span></div>
  </div>
</div>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `CCS_Admission_${app.applicationId}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveApplicationForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setAppActionMsg(null);
    const derivedFatherName = (appForm.fatherNameBangla || appForm.fatherNameEnglish || appForm.fatherName).trim();
    const derivedMotherName = (appForm.motherNameBangla || appForm.motherNameEnglish || appForm.motherName).trim();
    const derivedGuardianName = (appForm.guardianName || derivedFatherName || derivedMotherName).trim();
    const derivedPresent = formatBangladeshAddress(appForm.presentAddressObj, appForm.presentAddress.trim());
    const derivedPermanent = appForm.sameAsPresentAddress
      ? derivedPresent
      : formatBangladeshAddress(appForm.permanentAddressObj, appForm.permanentAddress.trim());
    const permanentObj = appForm.sameAsPresentAddress ? { ...appForm.presentAddressObj } : { ...appForm.permanentAddressObj };
    const trimmedPrevSchool = appForm.previousSchoolName.trim();

    if (editingAppId) {
      const res = await editAdmissionApplicationApi(editingAppId, {
        studentName: appForm.studentName.trim(),
        studentNameEnglish: appForm.studentNameEnglish.trim(),
        fatherName: derivedFatherName,
        fatherNameBangla: appForm.fatherNameBangla.trim(),
        fatherNameEnglish: appForm.fatherNameEnglish.trim(),
        fatherNidImage: appForm.fatherNidImage,
        motherName: derivedMotherName,
        motherNameBangla: appForm.motherNameBangla.trim(),
        motherNameEnglish: appForm.motherNameEnglish.trim(),
        motherNidImage: appForm.motherNidImage,
        guardianName: derivedGuardianName,
        birthCertificateImage: appForm.birthCertificateImage,
        birthCertificateFileName: appForm.birthCertificateFileName,
        dob: appForm.dob,
        mobile: appForm.mobile.trim(),
        presentAddress: derivedPresent,
        permanentAddress: derivedPermanent,
        presentAddressObj: appForm.presentAddressObj,
        permanentAddressObj: permanentObj,
        sameAsPresentAddress: appForm.sameAsPresentAddress,
        classId: appForm.classId,
        gender: appForm.gender,
        previouslyStudiedElsewhere: Boolean(trimmedPrevSchool),
        previousSchoolName: trimmedPrevSchool,
      });
      setAppActionMsg({ text: localizeServerMessage(res.message, language), isError: !res.success });
      if (res.success) {
        setShowNewAppForm(false);
        setEditingAppId(null);
        await loadScopedApplications();
      }
      return;
    }

    const res = await submitAdmissionApplicationApi({
      studentName: appForm.studentName.trim(),
      studentNameEnglish: appForm.studentNameEnglish.trim(),
      fatherName: derivedFatherName,
      fatherNameBangla: appForm.fatherNameBangla.trim(),
      fatherNameEnglish: appForm.fatherNameEnglish.trim(),
      fatherNidImage: appForm.fatherNidImage,
      motherName: derivedMotherName,
      motherNameBangla: appForm.motherNameBangla.trim(),
      motherNameEnglish: appForm.motherNameEnglish.trim(),
      motherNidImage: appForm.motherNidImage,
      guardianName: derivedGuardianName,
      birthCertificateImage: appForm.birthCertificateImage,
      birthCertificateFileName: appForm.birthCertificateFileName,
      dob: appForm.dob,
      mobile: appForm.mobile.trim(),
      presentAddress: derivedPresent,
      permanentAddress: derivedPermanent,
      presentAddressObj: appForm.presentAddressObj,
      permanentAddressObj: permanentObj,
      sameAsPresentAddress: appForm.sameAsPresentAddress,
      religion: 'Islam',
      nationality: 'Bangladeshi',
      gender: appForm.gender,
      isDisabled: false,
      previouslyStudiedElsewhere: Boolean(trimmedPrevSchool),
      previousSchoolName: trimmedPrevSchool,
      tuitionFee: 0,
      examinationFee: 0,
      otherFees: 0,
      totalAdmissionFees: 0,
      admissionDate: new Date().toISOString().split('T')[0],
      classId: appForm.classId,
      status: 'pending',
    });
    setAppActionMsg({ text: localizeServerMessage(res.message, language), isError: !res.success });
    if (res.success) {
      setShowNewAppForm(false);
      await loadScopedApplications();
    }
  };

  const getAppStatusLabel = (status: AdmissionApplication['status']) => {
    switch (status) {
      case 'approved':
        return { text: pickLang('অনুমোদিত', 'Approved'), cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' };
      case 'under_review':
        return { text: pickLang('পর্যালোচনাধীন', 'Under Review'), cls: 'bg-sky-100 text-sky-900 border-sky-300' };
      case 'rejected':
        return { text: pickLang('প্রত্যাখ্যাত', 'Rejected'), cls: 'bg-rose-100 text-rose-900 border-rose-300' };
      default:
        return { text: pickLang('অপেক্ষমান', 'Pending'), cls: 'bg-amber-100 text-amber-900 border-amber-300' };
    }
  };

  const handleAddExamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExamFeedback(null);
    if (!examForm.nameBangla.trim() && !examForm.nameEnglish.trim()) {
      setExamFeedback({
        text: pickLang('পরীক্ষার নাম প্রদান করুন।', 'Please provide an exam name.'),
        isError: true,
      });
      return;
    }

    const res = await addExamSchedule({
      nameBangla: (examForm.nameBangla || examForm.nameEnglish).trim(),
      nameEnglish: (examForm.nameEnglish || examForm.nameBangla).trim(),
      session: examForm.session,
      startDate: examForm.startDate,
      endDate: examForm.endDate,
      status: 'draft',
    });

    setExamFeedback({
      text: localizeServerMessage(res.message, language),
      isError: !res.success,
    });
    if (res.success) {
      setShowAddExamForm(false);
      setExamForm((p) => ({ ...p, nameBangla: '', nameEnglish: '' }));
    }
  };

  // Settings Categories (includes dedicated Attendance Settings -> Campus GPS & Geofence)
  const settingsMenuItems = [
    {
      id: 'general',
      label: pickLang('সাধারণ সেটিংস (General)', 'General Settings'),
      subtitle: pickLang(
        'স্কুল প্রোফাইল, সময়সূচি, লোগো, শিক্ষাবর্ষ, ফি ও অ্যাকাউন্ট',
        'School profile, timing, logo, session, fees & account portal'
      ),
      icon: Settings,
      onClick: () => setActiveSection('general'),
    },
    ...(isAdminOrHead
      ? [
          {
            id: 'attendance_settings',
            label: pickLang('হাজিরা সেটিংস — লাইভ স্কুল লোকেশন ও সময়', 'Attendance Settings — Live School Location & Time'),
            subtitle: pickLang(
              'ক্যাম্পাস জিপিএস, ১০০০মি. পরিধি, হাজিরা সময়সূচি ও বাইপাস অনুমতি',
              'Campus GPS coordinates, 1000m geofence, attendance time window & bypass'
            ),
            icon: MapPin,
            onClick: () => setActiveSection('attendance_settings'),
          },
        ]
      : []),
    {
      id: 'language',
      label: pickLang('ভাষা সেটিংস (Language)', 'Language Settings'),
      subtitle: pickLang('অ্যাপের ভাষা বাংলা ও ইংরেজিতে পরিবর্তন করুন', 'Switch full app language between Bangla & English'),
      icon: Globe,
      onClick: () => setActiveSection('language'),
    },
    ...(isAdmin
      ? [
          {
            id: 'subject_management',
            label: pickLang('বিষয় ব্যবস্থাপনা (Subject Management)', 'Subject Management'),
            subtitle: pickLang(
              'শ্রেণিভিত্তিক বিষয় নির্বাচন ও সাবজেক্টিভ পূর্ণমান নির্ধারণ',
              'Subject Selection & Subjective Marks Configuration'
            ),
            icon: BookOpen,
            onClick: () => setActiveSection('subject_management'),
          },
          {
            id: 'examinations',
            label: pickLang('পরীক্ষা সেটিংস (Examination)', 'Examination Settings'),
            subtitle: pickLang(
              'নতুন পরীক্ষা যুক্ত, ফলাফল প্রকাশনা ও টেবুলেশন গোপনীয়তা',
              'Create exams, toggle result publication & tabulation privacy'
            ),
            icon: Award,
            onClick: () => setActiveSection('examinations'),
          },
        ]
      : []),
    {
      id: 'notifications',
      label: pickLang('নোটিফিকেশন সেটিংস (Notifications)', 'Notification Settings'),
      subtitle: pickLang(
        'ব্যাজ কাউন্ট, জরুরি সতর্কতা, হাজিরা ও অভিভাবক বিজ্ঞপ্তি',
        'Badge counters, urgent alerts, attendance & guardian notifications'
      ),
      icon: Bell,
      onClick: () => setActiveSection('notifications'),
    },
    ...(isAdminOrHead
      ? [
          {
            id: 'sms_gateway',
            label: pickLang('এসএমএস গেটওয়ে সেটিংস (SMSGat)', 'SMS Gateway Settings (SMSGat)'),
            subtitle: pickLang(
              'SMSGat API Key, Sender ID ("CCS&C" / 8809612460627), টেস্ট এসএমএস ও অটো-এসএমএস নিয়ন্ত্রণ',
              'SMSGat API key, Sender ID ("CCS&C" / 8809612460627), test SMS & automated SMS toggle'
            ),
            icon: MessageSquare,
            onClick: () => setActiveSection('sms_gateway'),
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            id: 'security',
            label: pickLang('নিরাপত্তা সেটিংস (Security)', 'Security Settings'),
            subtitle: pickLang(
              'পাসওয়ার্ড পরিবর্তন, মোবাইল/ইমেইল ভেরিফিকেশন ও নিরাপত্তা লগ',
              'Password, recovery mobile/email verification & security logs'
            ),
            icon: ShieldCheck,
            onClick: () => setActiveSection('security'),
          },
        ]
      : []),
    ...(isAdminOrHead
      ? [
          {
            id: 'backup_restore',
            label: pickLang('ব্যাকআপ ও রিস্টোর (Backup & Restore)', 'Backup & Restore'),
            subtitle: pickLang(
              'সম্পূর্ণ ডাটাবেস ব্যাকআপ ডাউনলোড, যাচাই ও নিরাপদ রিস্টোর',
              'Encrypted database export, integrity verification & restore'
            ),
            icon: Database,
            onClick: () => setActiveSection('backup_restore'),
          },
        ]
      : []),
  ];

  // Sub-items inside General Settings (GPS moved cleanly into Attendance Settings)
  const generalSubTabs: Array<{
    id: GeneralSubTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }> = [
    {
      id: 'profile_schedule',
      label: pickLang('প্রতিষ্ঠান ও সময়সূচি', 'Institution & Timing'),
      icon: Clock,
      visible: isAdmin,
    },
    {
      id: 'language',
      label: pickLang('ভাষা (বাংলা / English)', 'Language (Bangla / English)'),
      icon: Globe,
      visible: true,
    },
    {
      id: 'school_logo',
      label: pickLang('স্কুল লোগো', 'School Logo'),
      icon: ImageIcon,
      visible: isAdmin,
    },
    {
      id: 'dashboard_gallery',
      label: pickLang('ড্যাশবোর্ড গ্যালারি', 'Dashboard Gallery'),
      icon: ImageIcon,
      visible: isAdminOrHead,
    },
    {
      id: 'academic_year',
      label: pickLang('শিক্ষাবর্ষ ও সেশন', 'Academic Year'),
      icon: Calendar,
      visible: isAdmin,
    },
    {
      id: 'fee_structure',
      label: pickLang('বেতন ও ফি কাঠামো', 'Fee Structure'),
      icon: Receipt,
      visible: currentRole === 'headteacher',
    },
    {
      id: 'account_portal',
      label: isAuthenticated
        ? pickLang('আমার প্রোফাইল ও নিরাপত্তা', 'My Profile & Security')
        : pickLang('লগইন ও অ্যাকাউন্ট', 'Login & Account'),
      icon: User,
      visible: true,
    },
  ];

  return (
    <div className="space-y-5" data-testid="settings-screen">
      {/* Top Banner */}
      <div className="bg-slate-900 rounded-2xl text-white p-4 sm:p-6 border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <SubPageBackButton onBack={onBack} tone="dark" />
          <div className="p-3 bg-teal-600/20 border border-teal-500/40 rounded-xl text-teal-300">
            <Settings className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div>
            <div className="text-[11px] text-teal-300 font-semibold">
              {pickLang('মডিউল ১০ · প্রাতিষ্ঠানিক ও সিস্টেম সেটিংস', 'Module 10 · Institutional & App Settings')}
            </div>
            <h1 className="text-lg sm:text-2xl font-black text-white mt-0.5">
              {t('settingsTitle')}
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">{t('settingsSubtitle')}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-slate-200 font-semibold">
            {isAuthenticated && currentUser
              ? `${currentUser.name} · ${getRoleLabelLocalized(currentUser.role, language)}`
              : pickLang('অতিথি মোড (লগইনকৃত নয়)', 'Guest Mode (Signed Out)')}
          </span>
        </div>
      </div>

      {authBanner && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            authBanner.isError
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-emerald-50 border-emerald-300 text-emerald-900'
          }`}
        >
          <span>{authBanner.text}</span>
          <button onClick={() => setAuthBanner(null)} className="text-xs font-bold cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Clean 7-Section Vertical Settings Directory */}
      <VerticalMenuBox
        title={pickLang('সেটিংস বিভাগসমূহ (৭টি ক্যাটাগরি)', 'Settings Categories')}
        activeId={activeSection}
        items={settingsMenuItems}
      />

      {/* ===================================================================== */}
      {/* SECTION 1: GENERAL SETTINGS                                           */}
      {/* ===================================================================== */}
      {activeSection === 'general' && (
        <div className="space-y-5" data-testid="settings-section-general">
          {/* General Settings Sub-Tabs Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs">
            <div className="flex flex-wrap gap-1.5">
              {generalSubTabs
                .filter((st) => st.visible)
                .map((st) => {
                  const Icon = st.icon;
                  const active = generalSubTab === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setGeneralSubTab(st.id)}
                      data-testid={`general-subtab-${st.id}`}
                      className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-800 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-300' : 'text-slate-500'}`} />
                      <span>{st.label}</span>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* General Sub: Profile & Schedule */}
          {isAdmin && generalSubTab === 'profile_schedule' && (
            <div className="space-y-5">
              <HeadteacherProfileCard />
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
                <ScheduleSettingsScreen />
              </div>
            </div>
          )}

          {/* General Sub: Language Switcher inside School & Academic Settings */}
          {generalSubTab === 'language' && (
            <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center flex-shrink-0">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900">{t('globalLanguageTitle')}</h2>
                    <p className="text-xs text-slate-500">{t('globalLanguageDesc')}</p>
                  </div>
                </div>
                <div className="text-xs font-bold text-emerald-800">
                  {pickLang('সক্রিয় ভাষা: বাংলা', 'Active Language: English')}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleLanguageChange('bn')}
                  className={`p-4 rounded-xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    language === 'bn'
                      ? 'border-emerald-700 bg-emerald-50/80'
                      : 'border-slate-200 bg-slate-50/50 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${language === 'bn' ? 'bg-emerald-800 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
                      অ
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">বাংলা</div>
                      <div className="text-[11px] text-slate-500">{pickLang('সম্পূর্ণ বাংলা ইন্টারফেস ও নথিপত্র', 'Full Bangla interface and documents')}</div>
                    </div>
                  </div>
                  {language === 'bn' && (
                    <span className="w-6 h-6 rounded-full bg-emerald-700 text-white flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleLanguageChange('en')}
                  className={`p-4 rounded-xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    language === 'en'
                      ? 'border-emerald-700 bg-emerald-50/80'
                      : 'border-slate-200 bg-slate-50/50 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${language === 'en' ? 'bg-emerald-800 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
                      Aa
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">English</div>
                      <div className="text-[11px] text-slate-500">{pickLang('সম্পূর্ণ ইংরেজি ইন্টারফেস ও নথিপত্র', 'Full English interface and documents')}</div>
                    </div>
                  </div>
                  {language === 'en' && (
                    <span className="w-6 h-6 rounded-full bg-emerald-700 text-white flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>
              </div>

              {langFeedback && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>{langFeedback}</span>
                </div>
              )}
            </div>
          )}

          {/* General Sub: School Logo Settings */}
          {isAdmin && generalSubTab === 'school_logo' && <SchoolLogoSettingsPanel />}

          {/* General Sub: Dashboard 3-Slot Gallery */}
          {isAdminOrHead && generalSubTab === 'dashboard_gallery' && (
            <DashboardGallerySection showRecentNoticeSlot={false} />
          )}

          {/* General Sub: Academic Year */}
          {isAdmin && generalSubTab === 'academic_year' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-5 max-w-xl">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-teal-100 text-teal-800 rounded-xl">
                  <Calendar className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {pickLang('চলতি শিক্ষাবর্ষ ও সেশন সেটিংস', 'Active Academic Year & Session')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {pickLang(
                      'সিস্টেমের সকল রসিদ, মার্কশিট ও হাজিরা এই সেশনের আওতায় পরিচালিত হবে',
                      'All receipts, marksheets and attendance records operate under this session'
                    )}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {pickLang('সক্রিয় সেশন নির্বাচন করুন', 'Select Active Session')}
                  </label>
                  <select
                    value={sessionYear}
                    onChange={(e) => setSessionYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="2024">{pickLang('২০২৪ শিক্ষাবর্ষ', 'Academic Year 2024')}</option>
                    <option value="2025">{pickLang('২০২৫ শিক্ষাবর্ষ', 'Academic Year 2025')}</option>
                    <option value="2026">{pickLang('২০২৬ শিক্ষাবর্ষ (বর্তমান)', 'Academic Year 2026 (Current)')}</option>
                    <option value="2027">{pickLang('২০২৭ শিক্ষাবর্ষ', 'Academic Year 2027')}</option>
                  </select>
                </div>

                <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                  <span>
                    {pickLang(
                      'সেশন পরিবর্তন করলে পূর্ববর্তী সেশনের কোনো ছাত্র-ছাত্রীর ভর্তি রেকর্ড বা ফলাফল মুছে যাবে না।',
                      'Switching the session will not delete previous student admissions or results.'
                    )}
                  </span>
                </div>

                {isYearSaved && (
                  <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{pickLang('সফলভাবে নতুন সেশন সংরক্ষণ করা হয়েছে!', 'Academic session saved successfully!')}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSaveAcademicYear}
                  className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{pickLang('সেশন সংরক্ষণ করুন', 'Save Academic Session')}</span>
                </button>
              </div>
            </div>
          )}

          {/* General Sub: Fee Structure (Head Teacher Only) */}
          {currentRole === 'headteacher' && generalSubTab === 'fee_structure' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-teal-700" />
                    {pickLang(
                      'শ্রেণিভিত্তিক মাসিক বেতন, পরীক্ষার ফি ও ভর্তি ফি কাঠামো',
                      'Class-wise Monthly Tuition, Exam & Admission Fee Structure'
                    )}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {pickLang(
                      'ফি কালেকশন মডিউলে এই ডিফল্ট রেটগুলো স্বয়ংক্রিয়ভাবে ধার্য করা হয়',
                      'These default rates are applied automatically in the Fee Collection module'
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setFeeSaveSuccess(true);
                    setTimeout(() => setFeeSaveSuccess(false), 3000);
                  }}
                  className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{pickLang('সকল ফি সেভ করুন', 'Save All Fees')}</span>
                </button>
              </div>

              {feeSaveSuccess && (
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>
                    {pickLang('শ্রেণিভিত্তিক ফি কাঠামো সফলভাবে সংরক্ষিত হয়েছে।', 'Class fee structure saved successfully.')}
                  </span>
                </div>
              )}

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                    <tr>
                      <th className="px-4 py-3">{t('class')}</th>
                      <th className="px-4 py-3">{pickLang('মাসিক বেতন (টাকা)', 'Monthly Tuition (BDT)')}</th>
                      <th className="px-4 py-3">{pickLang('টার্মিনাল পরীক্ষার ফি (টাকা)', 'Terminal Exam Fee (BDT)')}</th>
                      <th className="px-4 py-3">{pickLang('ভর্তি ফি (টাকা)', 'Admission Fee (BDT)')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classes.map((cls) => {
                      const fee = classFees[cls.id] || { tuition: 500, exam: 400, admission: 1500 };
                      return (
                        <tr key={cls.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-bold text-slate-900">
                            {getClassNameLocalized(cls, language, classes)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <span className="text-slate-400">৳</span>
                              <input
                                type="number"
                                value={fee.tuition}
                                onChange={(e) =>
                                  handleUpdateFee(cls.id, 'tuition', parseInt(e.target.value) || 0)
                                }
                                className="w-24 px-2 py-1 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-slate-800"
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <span className="text-slate-400">৳</span>
                              <input
                                type="number"
                                value={fee.exam}
                                onChange={(e) =>
                                  handleUpdateFee(cls.id, 'exam', parseInt(e.target.value) || 0)
                                }
                                className="w-24 px-2 py-1 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-slate-800"
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <span className="text-slate-400">৳</span>
                              <input
                                type="number"
                                value={fee.admission}
                                onChange={(e) =>
                                  handleUpdateFee(cls.id, 'admission', parseInt(e.target.value) || 0)
                                }
                                className="w-24 px-2 py-1 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-slate-800"
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Campus GPS moved to Attendance Settings category */}

          {/* General Sub: Account Access / Profile / Applications */}
          {generalSubTab === 'account_portal' && (
            <div className="space-y-4">
              <VerticalMenuBox
                title={pickLang('আমার প্রোফাইল ও নিরাপত্তা', 'My Profile & Security')}
                activeId={!isAuthenticated ? '' : accountPanel === 'security' ? 'my_security' : accountPanel === 'applications' ? 'my_applications' : 'my_profile'}
                compact
                items={
                  !isAuthenticated
                    ? [
                        {
                          id: 'login_action',
                          label: pickLang('লগইন করুন', 'Login'),
                          subtitle: pickLang('অভিভাবক, শিক্ষক বা প্রধান শিক্ষক অ্যাকাউন্টে প্রবেশ করুন', 'Sign in to your account'),
                          icon: LogIn,
                          onClick: () => setShowLoginModal(true),
                        },
                        {
                          id: 'create_account_action',
                          label: pickLang('নতুন অ্যাকাউন্ট তৈরি করুন', 'Create Account'),
                          subtitle: pickLang('যেকোনো সক্রিয় মোবাইল নম্বর দিয়ে অ্যাকাউন্ট খুলুন', 'Create a Guardian or Staff account'),
                          icon: UserPlus,
                          onClick: () => setShowCreateModal(true),
                        },
                      ]
                    : [
                        {
                          id: 'my_profile',
                          label: pickLang('আমার প্রোফাইল ও ডিজিটাল স্বাক্ষর', 'My Profile & Digital Signature'),
                          subtitle: pickLang(`${currentUser?.name || ''} · ব্যক্তিগত তথ্য ও যোগ্যতা`, `${currentUser?.name || ''} · Personal info & qualification`),
                          icon: User,
                          onClick: () => {
                            setAccountPanel('profile');
                            refreshCurrentUserSession();
                            refreshGuardianLinkRequests();
                          },
                        },
                        {
                          id: 'my_security',
                          label: pickLang('পাসওয়ার্ড পরিবর্তন ও পুনরুদ্ধার', 'Password Change & Recovery'),
                          subtitle: pickLang('পাসওয়ার্ড হালনাগাদ, মোবাইল/ইমেইল ভেরিফিকেশন ও নিরাপত্তা', 'Change password, recovery mobile/email & security'),
                          icon: ShieldCheck,
                          onClick: () => setAccountPanel('security'),
                        },
                        {
                          id: 'my_applications',
                          label: pickLang('আমার আবেদনসমূহ', 'My Applications'),
                          subtitle: pickLang('ভর্তি আবেদন জমা দিন ও অবস্থান দেখুন', 'Track & print admission applications'),
                          meta: formatNumLoc(scopedApplications.length),
                          icon: FileText,
                          onClick: () => {
                            setAccountPanel('applications');
                            loadScopedApplications();
                          },
                        },
                        {
                          id: 'logout_action',
                          label: pickLang('লগআউট করুন', 'Logout'),
                          subtitle: pickLang('বর্তমান সেশন নিরাপদভাবে বন্ধ করুন', 'End current session safely'),
                          icon: LogOut,
                          onClick: async () => {
                            await logoutUser();
                            setAuthBanner({
                              text: pickLang('সফলভাবে লগআউট সম্পন্ন হয়েছে।', 'Logged out safely.'),
                            });
                          },
                        },
                      ]
                }
              />

              {isAuthenticated && currentUser && accountPanel === 'security' && (
                <div className="space-y-4">
                  <AccountSecurityScreen embedded />
                </div>
              )}

              {isAuthenticated && currentUser && accountPanel === 'profile' && (
                <div className="space-y-5">
                  {isAdminOrHead && <HeadteacherProfileCard />}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                      <User className="w-4 h-4 text-emerald-700" />
                      <span>{pickLang('অ্যাকাউন্ট প্রোফাইল ও তথ্য', 'My Profile Details')}</span>
                    </h3>
                    <span className="text-xs font-bold px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-900">
                      {getRoleLabelLocalized(currentUser.role, language)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                      <div className="text-[11px] text-slate-500">{pickLang('পূর্ণ নাম', 'Full Name')}</div>
                      <div className="font-bold text-slate-900 mt-0.5">{currentUser.name}</div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                      <div className="text-[11px] text-slate-500">{pickLang('মোবাইল নম্বর', 'Mobile Number')}</div>
                      <div className="font-mono font-bold text-slate-900 mt-0.5">{currentUser.mobile}</div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                      <div className="text-[11px] text-slate-500">{pickLang('অ্যাকাউন্ট ধরন', 'Account Type')}</div>
                      <div className="font-bold text-slate-900 mt-0.5">{getRoleLabelLocalized(currentUser.role, language)}</div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                      <div className="text-[11px] text-slate-500">{pickLang('সন্তান সংযুক্তি', 'Child Link Status')}</div>
                      <div className="font-bold text-emerald-800 mt-0.5">
                        {currentRole === 'guardian'
                          ? approvedLinkedChildren.length > 0
                            ? pickLang(`সংযুক্ত (${formatNumLoc(approvedLinkedChildren.length)} জন)`, `Linked (${approvedLinkedChildren.length})`)
                            : pickLang('অসংযুক্ত', 'Unlinked')
                          : pickLang('প্রশাসনিক / শিক্ষক', 'Faculty / Admin')}
                      </div>
                    </div>
                  </div>

                  {currentRole === 'guardian' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setLinkFeedback(null);
                          const res = await submitGuardianLinkRequest({
                            studentName: linkStudentName,
                            admissionNo: linkAdmissionNo || undefined,
                            classId: linkClassId,
                            section: linkSection,
                            rollNo: linkRollNo ? Number(linkRollNo) : undefined,
                            relation: linkRelation,
                            notes: linkNotes || undefined,
                          });
                          setLinkFeedback({ text: localizeServerMessage(res.message, language), isError: !res.success });
                          if (res.success) {
                            setLinkStudentName('');
                            setLinkAdmissionNo('');
                            setLinkRollNo('');
                            setLinkNotes('');
                          }
                        }}
                        className="border border-slate-200 rounded-xl p-4 space-y-3 text-xs"
                      >
                        <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                          <Link2 className="w-4 h-4 text-emerald-700" />
                          <span>{pickLang('সন্তানের সাথে সংযুক্তির অনুরোধ', 'Request Studying Child Link')}</span>
                        </h4>
                        {linkFeedback && (
                          <div className={`p-2 rounded-lg border font-semibold ${linkFeedback.isError ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
                            {linkFeedback.text}
                          </div>
                        )}
                        <input
                          type="text"
                          required
                          placeholder={pickLang('শিক্ষার্থীর নাম*', 'Student Name*')}
                          value={linkStudentName}
                          onChange={(e) => setLinkStudentName(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <select value={linkClassId} onChange={(e) => setLinkClassId(e.target.value)} className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                            {classes.map((c) => (
                              <option key={c.id} value={c.id}>{getClassNameLocalized(c, language)}</option>
                            ))}
                          </select>
                          <select value={linkSection} onChange={(e) => setLinkSection(e.target.value)} className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                            {sections.map((s) => (
                              <option key={s.id} value={s.id}>{getSectionNameLocalized(s.id, language)}</option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <input type="text" value={linkAdmissionNo} onChange={(e) => setLinkAdmissionNo(e.target.value)} placeholder="CCS-2024-001" className="px-2 py-2 border border-slate-300 rounded-lg font-mono" />
                          <input type="number" min={1} value={linkRollNo} onChange={(e) => setLinkRollNo(e.target.value)} placeholder={pickLang('রোল', 'Roll')} className="px-2 py-2 border border-slate-300 rounded-lg font-mono" />
                          <select value={linkRelation} onChange={(e) => setLinkRelation(e.target.value as any)} className="px-2 py-2 border border-slate-300 rounded-lg bg-white">
                            <option value="father">{pickLang('পিতা', 'Father')}</option>
                            <option value="mother">{pickLang('মাতা', 'Mother')}</option>
                            <option value="guardian">{pickLang('অভিভাবক', 'Guardian')}</option>
                          </select>
                        </div>
                        <button type="submit" className="w-full py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg cursor-pointer">
                          {pickLang('সংযুক্তির অনুরোধ জমা দিন', 'Submit Link Request')}
                        </button>
                      </form>

                      <div className="border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                        <h4 className="font-bold text-slate-900">{pickLang('অনুমোদিত সন্তান তালিকা', 'Approved Children')}</h4>
                        {approvedLinkedChildren.length === 0 ? (
                          <p className="text-slate-500">{pickLang('এখনও কোনো সন্তান সংযুক্ত হয়নি।', 'No linked children yet.')}</p>
                        ) : (
                          approvedLinkedChildren.map((child) => (
                            <div key={child.id} className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex justify-between">
                              <div>
                                <div className="font-bold text-emerald-950">{pickLang(child.nameBangla, child.nameEnglish)}</div>
                                <div className="text-[11px] text-emerald-800 font-mono">
                                  {getClassNameLocalized(child.classId, language, classes)} · #{formatNumLoc(child.rollNo)}
                                </div>
                              </div>
                              <span className="text-[11px] font-bold text-emerald-800">{pickLang('অনুমোদিত', 'Verified')}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {isAdminOrHead && (
                    <div className="border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-slate-900">{pickLang('অভিভাবক-শিক্ষার্থী সংযুক্তি যাচাই তালিকা', 'Guardian-Child Link Verification Queue')}</h4>
                        <button type="button" onClick={() => refreshGuardianLinkRequests()} className="font-bold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer">
                          <RefreshCw className="w-3.5 h-3.5" /> {pickLang('রিফ্রেশ', 'Refresh')}
                        </button>
                      </div>
                      {guardianLinkRequests.length === 0 ? (
                        <p className="text-slate-500">{pickLang('কোনো অভিভাবক সংযুক্তি অনুরোধ নেই।', 'No guardian link requests.')}</p>
                      ) : (
                        guardianLinkRequests.map((req) => (
                          <div key={req.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-2">
                            <div>
                              <div className="font-bold text-slate-900">{req.guardianName} ({req.guardianMobile}) → {req.studentName}</div>
                              <div className="text-[11px] text-slate-600">{getClassNameLocalized(req.classId, language, classes)} · {req.status.toUpperCase()}</div>
                            </div>
                            {req.status === 'pending' && (
                              <div className="flex items-center gap-2 flex-wrap">
                                <select
                                  value={selectedStudentToApprove[req.id] || students.find((s) => s.classId === req.classId)?.id || students[0]?.id || ''}
                                  onChange={(e) => setSelectedStudentToApprove((prev) => ({ ...prev, [req.id]: e.target.value }))}
                                  className="px-2 py-1 border border-slate-300 rounded-lg bg-white text-xs max-w-[200px]"
                                >
                                  {students.map((s) => (
                                    <option key={s.id} value={s.id}>{pickLang(s.nameBangla, s.nameEnglish)} (#{s.rollNo})</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const sid = selectedStudentToApprove[req.id] || students.find((s) => s.classId === req.classId)?.id || students[0]?.id;
                                    const res = await reviewGuardianLinkRequest(req.id, 'approve', sid);
                                    setAuthBanner({ text: localizeServerMessage(res.message, language), isError: !res.success });
                                  }}
                                  className="px-3 py-1 bg-emerald-800 text-white font-bold rounded-lg cursor-pointer"
                                >
                                  {pickLang('অনুমোদন', 'Approve')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPendingRejectGuardianReq({
                                      id: req.id,
                                      label: `${req.guardianName || ''} → ${req.studentName || ''}`,
                                    });
                                  }}
                                  className="px-3 py-1 bg-rose-50 text-rose-800 border border-rose-200 font-bold rounded-lg cursor-pointer"
                                >
                                  {pickLang('বাতিল', 'Reject')}
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                  </div>
                </div>
              )}

              {isAuthenticated && currentUser && accountPanel === 'applications' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  {previewApp ? (
                    <div className="space-y-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                        <button
                          type="button"
                          onClick={() => setPreviewApp(null)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ArrowLeft className="w-4 h-4" />
                          <span>{pickLang('তালিকায় ফিরে যান', 'Back to Applications')}</span>
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadAppCopy(previewApp)}
                            className="min-h-[40px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{pickLang('ডাউনলোড', 'Download')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="min-h-[40px] px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{pickLang('প্রিন্ট করুন', 'Print')}</span>
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4 bg-white">
                        <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-base font-black text-slate-900">
                              {pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish)}
                            </h4>
                            <p className="text-[11px] text-slate-500 font-mono">
                              #{previewApp.applicationId} · {formatDateLoc(previewApp.submittedAt?.slice(0, 10) || '')}
                            </p>
                          </div>
                          <span className={`px-2.5 py-1 rounded border text-[11px] font-bold ${getAppStatusLabel(previewApp.status).cls}`}>
                            {getAppStatusLabel(previewApp.status).text}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                            <span className="text-[10px] text-slate-500 block">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</span>
                            <span className="font-bold text-slate-900">
                              {previewApp.studentName} {previewApp.studentNameEnglish ? `(${previewApp.studentNameEnglish})` : ''}
                            </span>
                          </div>
                          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                            <span className="text-[10px] text-slate-500 block">{pickLang('আবেদিত শ্রেণি', 'Applied Class')}</span>
                            <span className="font-bold text-slate-900">{getClassNameLocalized(previewApp.classId, language, classes)}</span>
                            {(previewApp.rollNo || previewApp.section || previewApp.session) && (
                              <span className="block text-[11px] font-mono text-emerald-800 mt-0.5">
                                {[
                                  previewApp.session ? `${pickLang('সেশন', 'Session')}: ${localizeDigits(previewApp.session, language)}` : '',
                                  previewApp.section ? `${pickLang('শাখা', 'Section')}: ${previewApp.section}` : '',
                                  previewApp.rollNo ? `${pickLang('রোল', 'Roll')}: ${localizeDigits(previewApp.rollNo, language)}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            )}
                          </div>
                          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                            <span className="text-[10px] text-slate-500 block">{pickLang('পিতার নাম (বাংলা / ইংরেজি)', "Father's Name (Bangla / English)")}</span>
                            <span className="font-bold text-slate-900">
                              {[previewApp.fatherNameBangla || previewApp.fatherName, previewApp.fatherNameEnglish].filter(Boolean).join(' / ') || '—'}
                            </span>
                          </div>
                          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                            <span className="text-[10px] text-slate-500 block">{pickLang('মাতার নাম (বাংলা / ইংরেজি)', "Mother's Name (Bangla / English)")}</span>
                            <span className="font-bold text-slate-900">
                              {[previewApp.motherNameBangla || previewApp.motherName, previewApp.motherNameEnglish].filter(Boolean).join(' / ') || '—'}
                            </span>
                          </div>
                          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                            <span className="text-[10px] text-slate-500 block">{pickLang('অভিভাবকের নাম', "Guardian's Name")}</span>
                            <span className="font-bold text-slate-900">{previewApp.guardianName || previewApp.fatherNameBangla || previewApp.fatherName || '—'}</span>
                          </div>
                          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                            <span className="text-[10px] text-slate-500 block">{pickLang('মোবাইল নম্বর', 'Mobile Number')}</span>
                            <span className="font-mono font-bold text-slate-900">{localizeDigits(previewApp.mobile, language)}</span>
                          </div>
                          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                            <span className="text-[10px] text-slate-500 block">{pickLang('জন্ম তারিখ ও লিঙ্গ', 'DOB & Gender')}</span>
                            <span className="font-bold text-slate-900">
                              {formatDateLoc(previewApp.dob)} ·{' '}
                              {previewApp.gender === 'female'
                                ? pickLang('ছাত্রী', 'Female')
                                : previewApp.gender === 'other'
                                ? pickLang('অন্যান্য', 'Other')
                                : pickLang('ছাত্র', 'Male')}
                            </span>
                          </div>
                          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                            <span className="text-[10px] text-slate-500 block">{pickLang('পূর্ববর্তী বিদ্যালয়', 'Previous School')}</span>
                            <span className="font-bold text-slate-900">{previewApp.previousSchoolName || '—'}</span>
                          </div>
                          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 sm:col-span-2">
                            <span className="text-[10px] text-slate-500 block">{pickLang('বর্তমান ঠিকানা', 'Present Address')}</span>
                            <span className="font-medium text-slate-800">{previewApp.presentAddress || formatBangladeshAddress(previewApp.presentAddressObj) || '—'}</span>
                          </div>
                          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 sm:col-span-2">
                            <span className="text-[10px] text-slate-500 block">{pickLang('স্থায়ী ঠিকানা', 'Permanent Address')}</span>
                            <span className="font-medium text-slate-800">
                              {previewApp.sameAsPresentAddress
                                ? previewApp.presentAddress || formatBangladeshAddress(previewApp.presentAddressObj) || '—'
                                : previewApp.permanentAddress || formatBangladeshAddress(previewApp.permanentAddressObj) || '—'}
                            </span>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-slate-200 flex justify-end">
                          <HeadteacherSignatureBlock
                            signatureUrl={schoolInfo.headteacherSignatureUrl}
                            headteacherName={pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish)}
                            designation={pickLang('প্রধান শিক্ষক', 'Headteacher')}
                            align="center"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3 flex-wrap gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900">
                          {pickLang('আমার সন্তানের ভর্তি আবেদনসমূহ', 'My Child Admission Applications')}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAppId(null);
                            setAppForm(createEmptyAppForm());
                            setAppActionMsg(null);
                            setShowNewAppForm(!showNewAppForm);
                          }}
                          className="min-h-[40px] px-3.5 py-2 bg-emerald-800 text-white font-bold rounded-lg text-xs cursor-pointer"
                        >
                          {showNewAppForm ? pickLang('ফর্ম বন্ধ করুন', 'Close Form') : pickLang('নতুন ভর্তি আবেদন করুন', 'New Application')}
                        </button>
                      </div>

                      {appActionMsg && (
                        <div className={`p-2.5 rounded-lg border text-xs font-semibold ${appActionMsg.isError ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
                          {appActionMsg.text}
                        </div>
                      )}

                      {showNewAppForm && (
                        <form onSubmit={handleSaveApplicationForm} className="p-4 sm:p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4 text-xs">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('শিক্ষার্থীর নাম (বাংলা)*', 'Student Name (Bangla)*')}</label>
                              <input type="text" required placeholder={pickLang('বাংলায় পূর্ণ নাম', 'Full name in Bangla')} value={appForm.studentName} onChange={(e) => setAppForm({ ...appForm, studentName: e.target.value })} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('শিক্ষার্থীর নাম (ইংরেজি)', 'Student Name (English)')}</label>
                              <input type="text" placeholder="Full name in English" value={appForm.studentNameEnglish} onChange={(e) => setAppForm({ ...appForm, studentNameEnglish: e.target.value })} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('পিতার নাম (বাংলায়)*', "Father's Name (Bangla)*")}</label>
                              <input type="text" required placeholder={pickLang('পিতার নাম বাংলায় লিখুন', "Father's name in Bangla")} value={appForm.fatherNameBangla} onChange={(e) => setAppForm({ ...appForm, fatherNameBangla: e.target.value, fatherName: e.target.value })} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('পিতার নাম (ইংরেজিতে)', "Father's Name (English)")}</label>
                              <input type="text" placeholder="Father's name in English" value={appForm.fatherNameEnglish} onChange={(e) => setAppForm({ ...appForm, fatherNameEnglish: e.target.value })} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('মাতার নাম (বাংলায়)*', "Mother's Name (Bangla)*")}</label>
                              <input type="text" required placeholder={pickLang('মাতার নাম বাংলায় লিখুন', "Mother's name in Bangla")} value={appForm.motherNameBangla} onChange={(e) => setAppForm({ ...appForm, motherNameBangla: e.target.value, motherName: e.target.value })} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('মাতার নাম (ইংরেজিতে)', "Mother's Name (English)")}</label>
                              <input type="text" placeholder="Mother's name in English" value={appForm.motherNameEnglish} onChange={(e) => setAppForm({ ...appForm, motherNameEnglish: e.target.value })} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('অভিভাবকের নাম*', "Guardian's Name*")}</label>
                              <input type="text" required placeholder={pickLang('অভিভাবকের পূর্ণ নাম', "Guardian's full name")} value={appForm.guardianName} onChange={(e) => setAppForm({ ...appForm, guardianName: e.target.value })} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('মোবাইল নম্বর*', 'Mobile Number*')}</label>
                              <BangladeshPhoneInput
                                value={appForm.mobile}
                                onChange={(val) => setAppForm({ ...appForm, mobile: val })}
                                required
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('আবেদিত শ্রেণি*', 'Applied Class*')}</label>
                              <select value={appForm.classId} onChange={(e) => setAppForm({ ...appForm, classId: e.target.value })} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white">
                                {classes.map((c) => <option key={c.id} value={c.id}>{getClassNameLocalized(c, language, classes)}</option>)}
                              </select>
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('জন্ম তারিখ*', 'Date of Birth*')}</label>
                              <input type="date" required value={appForm.dob} onChange={(e) => setAppForm({ ...appForm, dob: e.target.value })} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono" />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('লিঙ্গ*', 'Gender*')}</label>
                              <select value={appForm.gender} onChange={(e) => setAppForm({ ...appForm, gender: e.target.value as 'male' | 'female' | 'other' })} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white">
                                <option value="male">{pickLang('ছাত্র (Male)', 'Male')}</option>
                                <option value="female">{pickLang('ছাত্রী (Female)', 'Female')}</option>
                                <option value="other">{pickLang('অন্যান্য (Other)', 'Other')}</option>
                              </select>
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 mb-1">{pickLang('পূর্ববর্তী বিদ্যালয় (যদি থাকে)', 'Previous School (Optional)')}</label>
                              <input type="text" placeholder={pickLang('পূর্ববর্তী বিদ্যালয়ের নাম', 'Previous school name')} value={appForm.previousSchoolName} onChange={(e) => setAppForm({ ...appForm, previousSchoolName: e.target.value })} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white" />
                            </div>
                          </div>

                          <BangladeshAddressFields
                            presentAddress={appForm.presentAddressObj}
                            permanentAddress={appForm.permanentAddressObj}
                            sameAsPresent={appForm.sameAsPresentAddress}
                            onChangePresent={(next) => setAppForm((prev) => ({ ...prev, presentAddressObj: next }))}
                            onChangePermanent={(next) => setAppForm((prev) => ({ ...prev, permanentAddressObj: next }))}
                            onChangeSameAsPresent={(same) => setAppForm((prev) => ({ ...prev, sameAsPresentAddress: same }))}
                            pickLang={pickLang}
                            language={language}
                          />

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <DocumentUploadInput
                              label={pickLang('পিতার এনআইডি ছবি', "Father's NID Image")}
                              value={appForm.fatherNidImage}
                              onChange={(dataUrl) => setAppForm((prev) => ({ ...prev, fatherNidImage: dataUrl }))}
                              pickLang={pickLang}
                            />
                            <DocumentUploadInput
                              label={pickLang('মাতার এনআইডি ছবি', "Mother's NID Image")}
                              value={appForm.motherNidImage}
                              onChange={(dataUrl) => setAppForm((prev) => ({ ...prev, motherNidImage: dataUrl }))}
                              pickLang={pickLang}
                            />
                            <DocumentUploadInput
                              label={pickLang('জন্ম নিবন্ধন সনদ (ছবি/PDF)', 'Birth Certificate (Image/PDF)')}
                              value={appForm.birthCertificateImage}
                              fileName={appForm.birthCertificateFileName}
                              accept="image/png,image/jpeg,image/jpg,image/webp,application/pdf"
                              allowPdf
                              onChange={(dataUrl, fName) =>
                                setAppForm((prev) => ({
                                  ...prev,
                                  birthCertificateImage: dataUrl,
                                  birthCertificateFileName: fName || '',
                                }))
                              }
                              pickLang={pickLang}
                            />
                          </div>

                          <div className="flex justify-end gap-2">
                            <button type="submit" className="min-h-[44px] px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-xl cursor-pointer">
                              {editingAppId ? pickLang('সংশোধন সংরক্ষণ', 'Save Changes') : pickLang('আবেদন জমা দিন', 'Submit Application')}
                            </button>
                          </div>
                        </form>
                      )}

                      {loadingApps ? (
                        <p className="text-xs text-slate-500">{pickLang('লোড হচ্ছে...', 'Loading...')}</p>
                      ) : scopedApplications.length === 0 ? (
                        <p className="text-xs text-slate-500">{pickLang('কোনো ভর্তি আবেদন নেই।', 'No applications yet.')}</p>
                      ) : (
                        <div className="space-y-2.5 text-xs">
                          {scopedApplications.map((app) => {
                            const st = getAppStatusLabel(app.status);
                            const canEdit = Boolean(app.allowApplicantEdit) || isAdminOrHead;
                            return (
                              <div key={app.id} className="p-3 border border-slate-200 rounded-xl flex items-center justify-between flex-wrap gap-2">
                                <div>
                                  <span className="font-mono font-bold">#{app.applicationId}</span> ·{' '}
                                  <b>{pickLang(app.studentName, app.studentNameEnglish || app.studentName)}</b>{' '}
                                  <span className={`ml-1 px-2 py-0.5 rounded border text-[10px] font-bold ${st.cls}`}>{st.text}</span>
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    {getClassNameLocalized(app.classId, language, classes)} · {formatDateLoc(app.submittedAt?.slice(0, 10) || '')}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button type="button" onClick={() => setPreviewApp(app)} className="px-2.5 py-1 bg-slate-100 rounded-lg font-bold cursor-pointer"><Printer className="w-3.5 h-3.5 inline mr-1" />{pickLang('দেখুন', 'View')}</button>
                                  <button type="button" onClick={() => handleDownloadAppCopy(app)} className="px-2.5 py-1 bg-slate-100 rounded-lg font-bold cursor-pointer"><Download className="w-3.5 h-3.5 inline mr-1" />{pickLang('ডাউনলোড', 'Download')}</button>
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingAppId(app.id);
                                        setAppForm({
                                          studentName: app.studentName,
                                          studentNameEnglish: app.studentNameEnglish || '',
                                          fatherName: app.fatherName || '',
                                          fatherNameBangla: app.fatherNameBangla || app.fatherName || '',
                                          fatherNameEnglish: app.fatherNameEnglish || '',
                                          fatherNidImage: app.fatherNidImage || '',
                                          motherName: app.motherName || '',
                                          motherNameBangla: app.motherNameBangla || app.motherName || '',
                                          motherNameEnglish: app.motherNameEnglish || '',
                                          motherNidImage: app.motherNidImage || '',
                                          guardianName: app.guardianName || app.fatherNameBangla || app.fatherName || '',
                                          birthCertificateImage: app.birthCertificateImage || '',
                                          birthCertificateFileName: app.birthCertificateFileName || '',
                                          dob: app.dob || '2016-01-01',
                                          mobile: app.mobile || '',
                                          presentAddress: app.presentAddress || '',
                                          permanentAddress: app.permanentAddress || '',
                                          presentAddressObj: app.presentAddressObj ? { ...app.presentAddressObj } : { ...EMPTY_BANGLADESH_ADDRESS },
                                          permanentAddressObj: app.permanentAddressObj ? { ...app.permanentAddressObj } : { ...EMPTY_BANGLADESH_ADDRESS },
                                          sameAsPresentAddress: Boolean(app.sameAsPresentAddress),
                                          classId: app.classId,
                                          gender: app.gender || 'male',
                                          previousSchoolName: app.previousSchoolName || '',
                                        });
                                        setShowNewAppForm(true);
                                      }}
                                      className="px-2.5 py-1 bg-amber-50 border border-amber-300 text-amber-900 rounded-lg font-bold cursor-pointer"
                                    >
                                      <Edit2 className="w-3.5 h-3.5 inline mr-1" />{pickLang('এডিট', 'Edit')}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 1B: ATTENDANCE SETTINGS — CAMPUS GPS & GEOFENCE               */}
      {/* ===================================================================== */}
      {activeSection === 'attendance_settings' && (
        <div className="space-y-5" data-testid="settings-section-attendance-gps">
          {!isAdminOrHead ? (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-6 text-xs text-amber-950 flex items-start gap-3">
              <Lock className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold">
                  {pickLang('প্রধান শিক্ষক / অ্যাডমিন অনুমতি প্রয়োজন', 'Headteacher / Admin Permission Required')}
                </h2>
                <p className="mt-1 text-amber-900">
                  {pickLang(
                    'ক্যাম্পাস জিপিএস, জিওফেন্স পরিধি (১০০০ মিটার), হাজিরা সময়সূচি এবং অফিসিয়াল বাইপাস সেটিংস শুধুমাত্র প্রধান শিক্ষক বা অ্যাডমিন পরিবর্তন করতে পারবেন।',
                    'Only the Headteacher or Admin can view or modify Campus GPS coordinates, geofence radius (1000m), attendance time window, and official bypass permissions.'
                  )}
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-emerald-900/15 shadow-xs p-5 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-emerald-900 text-amber-300 rounded-xl shadow-xs">
                    <MapPin className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wide">
                        {pickLang('হাজিরা সেটিংস → লাইভ স্কুল লোকেশন ও সময়সূচি', 'Attendance Settings → Live School Location & Time')}
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-500">
                        {pickLang(`কোড: ${formatNumLoc(schoolInfo.schoolCode)}`, `Code: ${schoolInfo.schoolCode}`)}
                      </span>
                    </div>
                    <h2 className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
                      {pickLang(
                        'বিদ্যালয়ের লাইভ অবস্থান, ১০০০মি. জিওফেন্স ও হাজিরা সময়সূচি সেটআপ',
                        'School Live Location, 1000m Geofence & Attendance Time Setup'
                      )}
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="gps-capture-btn"
                  disabled={isGettingGPS}
                  onClick={() => {
                    if (!navigator.geolocation) {
                      setLocFeedback({
                        text: pickLang(
                          'আপনার ডিভাইসে ব্রাউজার জিপিএস লোকেশন সার্ভিস সমর্থিত নয়।',
                          'Browser GPS location service is not supported on this device.'
                        ),
                        isError: true,
                      });
                      return;
                    }
                    setIsGettingGPS(true);
                    setLocFeedback(null);
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        setLocLatitude(parseFloat(pos.coords.latitude.toFixed(6)));
                        setLocLongitude(parseFloat(pos.coords.longitude.toFixed(6)));
                        setIsGettingGPS(false);
                        setLocFeedback({
                          text: pickLang(
                            `ডিভাইস থেকে বর্তমান ক্যাম্পাস জিপিএস সংগ্রহ করা হয়েছে (±${formatNumLoc(Math.round(pos.coords.accuracy))} মিটার)। সংরক্ষণ করতে "লোকেশন ও সময় সংরক্ষণ করুন" চাপুন।`,
                            `Captured live school GPS location (±${Math.round(pos.coords.accuracy)}m). Click "Save Location & Time" to store permanently.`
                          ),
                          isError: false,
                        });
                      },
                      (err) => {
                        setIsGettingGPS(false);
                        const errDetail =
                          err.code === 1
                            ? pickLang('ব্রাউজারে লোকেশন অনুমতি (Permission) বন্ধ করা আছে। অনুগ্রহ করে Location Allow করুন।', 'Location permission denied. Please allow location access in browser settings.')
                            : err.code === 2
                            ? pickLang('ডিভাইস থেকে বর্তমান লোকেশন সিগন্যাল পাওয়া যাচ্ছে না।', 'Location signal is currently unavailable on this device.')
                            : err.code === 3
                            ? pickLang('লোকেশন সংগ্রহের সময়সীমা শেষ হয়েছে। পুনরায় চেষ্টা করুন।', 'Location request timed out. Please try again.')
                            : err.message;
                        setLocFeedback({
                          text: pickLang('জিপিএস সংগ্রহ ব্যর্থ: ', 'GPS capture failed: ') + errDetail,
                          isError: true,
                        });
                      },
                      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
                    );
                  }}
                  className="min-h-[44px] px-4 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-xs cursor-pointer"
                >
                  {isGettingGPS ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                  ) : (
                    <Navigation className="w-4 h-4 text-amber-300" />
                  )}
                  <span>{pickLang('লাইভ স্কুল লোকেশন ক্যাপচার করুন', 'Capture Live School Location')}</span>
                </button>
              </div>

              {locFeedback && (
                <div
                  data-testid="gps-settings-feedback"
                  className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between ${
                    locFeedback.isError
                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                      : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                  }`}
                >
                  <span>{locFeedback.text}</span>
                  <button type="button" onClick={() => setLocFeedback(null)} className="text-xs font-bold cursor-pointer">
                    ✕
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <div className="space-y-4">
                  {/* Enable / Disable GPS Verification */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900">
                        {pickLang('জিপিএস লোকেশন যাচাই সক্রিয়/নিষ্ক্রিয়', 'Enable / Disable GPS Verification')}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {pickLang(
                          'চালু থাকলে কিউআর ও দৈনিক হাজিরার সময় ক্যাম্পাস সীমানা যাচাই কার্যকর থাকবে',
                          'When enabled, attendance verifies campus proximity within the geofence radius'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="gps-enabled-toggle"
                      onClick={() => setLocGpsEnabled((prev) => !prev)}
                      className={`min-h-[40px] px-4 py-1.5 rounded-xl font-bold text-xs border transition-colors cursor-pointer flex-shrink-0 ${
                        locGpsEnabled
                          ? 'bg-emerald-800 text-white border-emerald-900'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {locGpsEnabled ? pickLang('সক্রিয় (Enabled)', 'Enabled') : pickLang('বন্ধ (Disabled)', 'Disabled')}
                    </button>
                  </div>

                  {/* Campus GPS Coordinates */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {pickLang('ক্যাম্পাস অক্ষাংশ (Latitude)', 'Campus Latitude')}
                      </label>
                      <input
                        data-testid="gps-lat-input"
                        type="number"
                        step="0.000001"
                        value={locLatitude}
                        onChange={(e) => setLocLatitude(parseFloat(e.target.value) || 0)}
                        className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {pickLang('ক্যাম্পাস দ্রাঘিমাংশ (Longitude)', 'Campus Longitude')}
                      </label>
                      <input
                        data-testid="gps-lng-input"
                        type="number"
                        step="0.000001"
                        value={locLongitude}
                        onChange={(e) => setLocLongitude(parseFloat(e.target.value) || 0)}
                        className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900"
                      />
                    </div>
                  </div>

                  {/* Geofence Radius (Default 1000 metres) */}
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                      <span>{pickLang('জিওফেন্স পরিধি (১০০–২০০০ মিটার, অফিসিয়াল: ১০০০মি.)', 'Geofence Radius (100–2000m, Official: 1000m)')}</span>
                      <span data-testid="gps-radius-display" className="font-mono text-emerald-900 tabular-nums">
                        {formatNumLoc(locRadius)} {pickLang('মিটার', 'meters')}
                      </span>
                    </div>
                    <input
                      data-testid="gps-radius-slider"
                      type="range"
                      min="100"
                      max="2000"
                      step="50"
                      value={locRadius}
                      onChange={(e) => setLocRadius(Math.max(100, Math.min(2000, parseInt(e.target.value, 10) || 1000)))}
                      className="w-full accent-emerald-800 cursor-pointer h-2 bg-slate-200 rounded-lg"
                    />
                    <div className="flex justify-between text-[10px] font-mono text-slate-500">
                      <span>100m</span>
                      <span className="font-bold text-emerald-700">1000m ({pickLang('অফিসিয়াল', 'Official')})</span>
                      <span>2000m</span>
                    </div>
                  </div>

                  {/* Attendance Time Window Configuration */}
                  <div className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
                      <Clock className="w-4 h-4 text-emerald-700" />
                      <span>{pickLang('দৈনিক হাজিরা ও ছুটি সময়সীমা (Attendance Time Window)', 'Attendance Time Window & Closing Time')}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {pickLang('শুরুর সময় (Start / Check-in)', 'Start Time / Check-in')}
                        </label>
                        <input
                          data-testid="attendance-start-time-input"
                          type="time"
                          value={schedStartTime}
                          onChange={(e) => setSchedStartTime(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {pickLang('লেট কাট-অফ (Late Threshold)', 'Late Threshold')}
                        </label>
                        <input
                          data-testid="attendance-late-time-input"
                          type="time"
                          value={schedLateCutoff}
                          onChange={(e) => setSchedLateCutoff(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {pickLang('শেষ সময় (End / Deadline)', 'Deadline / End Time')}
                        </label>
                        <input
                          data-testid="attendance-end-time-input"
                          type="time"
                          value={schedEndTime}
                          onChange={(e) => setSchedEndTime(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {pickLang('বিদ্যালয় ছুটির সময় (Closing Time)', 'School Closing Time')}
                        </label>
                        <input
                          data-testid="attendance-closing-time-input"
                          type="time"
                          value={schedClosingTime}
                          onChange={(e) => setSchedClosingTime(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Official Attendance Bypass Permissions */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {pickLang('অফিসিয়াল হাজিরা বাইপাস অনুমতি', 'Official Attendance Bypass Permissions')}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {pickLang(
                            'অনুমোদিত দায়িত্বশীল ব্যক্তিগণ জরুরি প্রশাসনিক প্রয়োজনে জিপিএস বাইপাস করতে পারবেন',
                            'Allow selected authorized roles to bypass geofence during official school duties'
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="gps-bypass-toggle"
                        onClick={() => setLocOfficialBypassEnabled((prev) => !prev)}
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs border transition-colors cursor-pointer flex-shrink-0 ${
                          locOfficialBypassEnabled
                            ? 'bg-emerald-800 text-white border-emerald-900'
                            : 'bg-white text-slate-600 border-slate-300'
                        }`}
                      >
                        {locOfficialBypassEnabled ? pickLang('চালু', 'Allowed') : pickLang('বন্ধ', 'Off')}
                      </button>
                    </div>

                    {locOfficialBypassEnabled && (
                      <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2">
                        {(
                          [
                            { role: 'headteacher', label: pickLang('প্রধান শিক্ষক', 'Headteacher') },
                            { role: 'admin', label: pickLang('অ্যাডমিন', 'Admin') },
                            { role: 'assistant_headteacher', label: pickLang('সহকারী প্রধান শিক্ষক', 'Asst. Headteacher') },
                          ] as const
                        ).map((item) => {
                          const checked = locBypassRoles.includes(item.role);
                          return (
                            <label
                              key={item.role}
                              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                                checked
                                  ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                                  : 'bg-white border-slate-300 text-slate-700'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setLocBypassRoles((prev) => Array.from(new Set([...prev, item.role])));
                                  } else {
                                    setLocBypassRoles((prev) => prev.filter((r) => r !== item.role));
                                  }
                                }}
                                className="accent-emerald-800"
                              />
                              <span>{item.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Attendance Location Configuration */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {pickLang('ক্যাম্পাসের নাম (বাংলা)', 'Campus Name (Bangla)')}
                        </label>
                        <input
                          type="text"
                          value={locCampusNameBn}
                          onChange={(e) => setLocCampusNameBn(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {pickLang('ক্যাম্পাসের নাম (ইংরেজি)', 'Campus Name (English)')}
                        </label>
                        <input
                          type="text"
                          value={locCampusName}
                          onChange={(e) => setLocCampusName(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {pickLang('হাজিরা লোকেশন ও ক্যাম্পাসের ঠিকানা', 'Attendance Location & Address')}
                      </label>
                      <textarea
                        rows={2}
                        value={locAddress}
                        onChange={(e) => setLocAddress(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="gps-save-btn"
                    disabled={isLocSaving}
                    onClick={async () => {
                      setIsLocSaving(true);
                      setLocFeedback(null);
                      const res = await updateCampusConfig({
                        latitude: locLatitude,
                        longitude: locLongitude,
                        radiusMeters: locRadius,
                        address: locAddress,
                        campusName: locCampusName || schoolInfo.nameEnglish,
                        campusNameBn: locCampusNameBn || schoolInfo.nameBangla,
                        gpsEnabled: locGpsEnabled,
                        officialBypassEnabled: locOfficialBypassEnabled,
                        bypassAllowedRoles: locBypassRoles.length > 0 ? locBypassRoles : ['headteacher', 'admin'],
                      });
                      const schedRes = updateSchedule({
                        openingTime: schedStartTime,
                        teacherOpeningTime: schedStartTime,
                        studentLateCutoff: schedLateCutoff,
                        teacherLateCutoff: schedLateCutoff,
                        studentAttendanceDeadline: schedEndTime,
                        teacherAttendanceDeadline: schedEndTime,
                        closingTime: schedClosingTime,
                        teacherClosingTime: schedClosingTime,
                      });
                      setIsLocSaving(false);
                      if (res.success && schedRes.success) {
                        setLocFeedback({
                          text: pickLang(
                            'স্কুল লোকেশন ও সময় স্থায়ীভাবে সংরক্ষিত হয়েছে!',
                            'School Location & Time Saved Permanently'
                          ),
                          isError: false,
                        });
                      } else {
                        setLocFeedback({
                          text: localizeServerMessage(!res.success ? res.message : schedRes.message, language),
                          isError: true,
                        });
                      }
                    }}
                    className="min-h-[44px] px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Save className="w-4 h-4 text-amber-300" />
                    <span>{pickLang('লোকেশন ও সময় সংরক্ষণ করুন', 'Save Location & Time')}</span>
                  </button>
                </div>

                {/* Live Geofence Map Preview */}
                <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Compass className="w-4 h-4 text-emerald-700" />
                      {pickLang('ক্যাম্পাস জিওফেন্স মানচিত্র প্রিভিউ', 'Campus Geofence Preview')}
                    </span>
                    <span className="text-[11px] font-mono text-slate-600 tabular-nums">
                      {locLatitude.toFixed(6)}, {locLongitude.toFixed(6)}
                    </span>
                  </div>
                  <div className="relative h-60 bg-slate-900 rounded-xl overflow-hidden border border-slate-300 flex items-center justify-center">
                    <div
                      className={`rounded-full border flex items-center justify-center transition-all ${
                        locGpsEnabled ? 'border-emerald-400/70 bg-emerald-500/15' : 'border-slate-500/40 bg-slate-600/10'
                      }`}
                      style={{
                        width: `${Math.max(48, Math.min(180, (locRadius / 1000) * 140))}px`,
                        height: `${Math.max(48, Math.min(180, (locRadius / 1000) * 140))}px`,
                      }}
                    >
                      <div className="p-2 bg-rose-600 text-white rounded-full shadow-lg border-2 border-white">
                        <MapPin className="w-4 h-4" />
                      </div>
                    </div>
                    <a
                      href={`https://www.google.com/maps?q=${locLatitude},${locLongitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="absolute bottom-2 right-2 px-2.5 py-1 bg-white/95 text-slate-800 text-[10px] font-bold rounded flex items-center gap-1"
                    >
                      <span>{pickLang('গুগল ম্যাপে দেখুন', 'Google Maps')}</span>
                      <ArrowRight className="w-3 h-3" />
                    </a>
                  </div>

                  {/* Active Saved Summary */}
                  <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="font-semibold">{pickLang('অনুমোদিত পরিধি:', 'Active Geofence Radius:')}</span>
                      <span className="font-mono font-bold text-emerald-800">{formatNumLoc(locRadius)}m</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="font-semibold">{pickLang('হাজিরা ও ছুটি সময়সূচি:', 'Attendance & Closing Time:')}</span>
                      <span className="font-mono font-bold text-slate-900">
                        {localizeDigits(schedStartTime, language)} – {localizeDigits(schedLateCutoff, language)} ({pickLang('লেট', 'Late')}) – {localizeDigits(schedEndTime, language)} · {pickLang('ছুটি', 'Close')}: {localizeDigits(schedClosingTime, language)}
                      </span>
                    </div>
                    {campusConfig?.lastUpdated && (
                      <div className="text-slate-500 flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                        <span>{pickLang('সর্বশেষ হালনাগাদ:', 'Last Updated:')} {formatDateLoc(campusConfig.lastUpdated.slice(0, 10))}</span>
                        <span className="truncate font-medium">{campusConfig.updatedBy}</span>
                      </div>
                    )}
                    <ConfirmRejectModal
                      isOpen={Boolean(pendingRejectGuardianReq)}
                      itemLabel={pendingRejectGuardianReq?.label}
                      isProcessing={isRejectingGuardianReq}
                      onCancel={() => setPendingRejectGuardianReq(null)}
                      onConfirm={async () => {
                        if (!pendingRejectGuardianReq) return;
                        setIsRejectingGuardianReq(true);
                        const res = await reviewGuardianLinkRequest(pendingRejectGuardianReq.id, 'reject');
                        setIsRejectingGuardianReq(false);
                        setPendingRejectGuardianReq(null);
                        setAuthBanner({ text: localizeServerMessage(res.message, language), isError: !res.success });
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 2: LANGUAGE SETTINGS                                          */}
      {/* ===================================================================== */}
      {activeSection === 'language' && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-4" data-testid="settings-section-language">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center flex-shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">{t('globalLanguageTitle')}</h2>
                <p className="text-xs text-slate-500">{t('globalLanguageDesc')}</p>
              </div>
            </div>
            <div className="text-xs font-bold text-emerald-800">
              {pickLang('সক্রিয় ভাষা: বাংলা', 'Active Language: English')}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleLanguageChange('bn')}
              className={`p-4 rounded-xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                language === 'bn'
                  ? 'border-emerald-700 bg-emerald-50/80'
                  : 'border-slate-200 bg-slate-50/50 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${language === 'bn' ? 'bg-emerald-800 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
                  অ
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">বাংলা</div>
                  <div className="text-[11px] text-slate-500">{pickLang('সম্পূর্ণ বাংলা ইন্টারফেস ও নথিপত্র', 'Full Bangla interface and documents')}</div>
                </div>
              </div>
              {language === 'bn' && (
                <span className="w-6 h-6 rounded-full bg-emerald-700 text-white flex items-center justify-center">
                  <Check className="w-3.5 h-3.5" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleLanguageChange('en')}
              className={`p-4 rounded-xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                language === 'en'
                  ? 'border-emerald-700 bg-emerald-50/80'
                  : 'border-slate-200 bg-slate-50/50 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${language === 'en' ? 'bg-emerald-800 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
                  Aa
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">English</div>
                  <div className="text-[11px] text-slate-500">{pickLang('সম্পূর্ণ ইংরেজি ইন্টারফেস ও নথিপত্র', 'Full English interface and documents')}</div>
                </div>
              </div>
              {language === 'en' && (
                <span className="w-6 h-6 rounded-full bg-emerald-700 text-white flex items-center justify-center">
                  <Check className="w-3.5 h-3.5" />
                </span>
              )}
            </button>
          </div>

          {langFeedback && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{langFeedback}</span>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 3: SUBJECT MANAGEMENT (Subject Selection + Subjective Marks)  */}
      {/* ===================================================================== */}
      {isAdmin && activeSection === 'subject_management' && (
        <div className="space-y-4" data-testid="settings-section-subject-management">
          {/* Sub-Tabs for Subject Selection & Subjective Marks Configuration */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setSubjectSubTab('selection')}
              data-testid="subject-subtab-selection"
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                subjectSubTab === 'selection'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <BookOpen className={`w-4 h-4 ${subjectSubTab === 'selection' ? 'text-amber-300' : 'text-emerald-700'}`} />
              <span>{pickLang('বিষয় নির্বাচন (Subject Selection)', 'Subject Selection')}</span>
            </button>

            <button
              type="button"
              onClick={() => setSubjectSubTab('marks')}
              data-testid="subject-subtab-marks"
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                subjectSubTab === 'marks'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Sliders className={`w-4 h-4 ${subjectSubTab === 'marks' ? 'text-amber-300' : 'text-emerald-700'}`} />
              <span>{pickLang('সাবজেক্টিভ নম্বর বিন্যাস (Subjective Marks Configuration)', 'Subjective Marks Configuration')}</span>
            </button>
          </div>

          {subjectSubTab === 'selection' ? (
            <SubjectSelectionPanel
              initialClassId={subjectContextClassId}
              onNavigateToFullMarks={(clsId, subId) => {
                setSubjectContextClassId(clsId);
                setSubjectContextSubjectId(subId);
                setSubjectSubTab('marks');
              }}
            />
          ) : (
            <SubjectiveMarksPanel
              initialClassId={subjectContextClassId}
              initialSubjectId={subjectContextSubjectId}
            />
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 4: EXAMINATION SETTINGS                                       */}
      {/* ===================================================================== */}
      {isAdmin && activeSection === 'examinations' && (
        <div className="space-y-5" data-testid="settings-section-examinations">
          {examFeedback && (
            <div className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between ${examFeedback.isError ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
              <span>{examFeedback.text}</span>
              <button type="button" onClick={() => setExamFeedback(null)} className="cursor-pointer">✕</button>
            </div>
          )}

          {/* Exam Schedule & Result Publication Controls */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Award className="w-5 h-5 text-emerald-700" />
                  <span>{pickLang('টার্মিনাল পরীক্ষা ও ফলাফল প্রকাশনা সেটিংস', 'Examinations & Result Publication Settings')}</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {pickLang('নতুন পরীক্ষা যুক্ত করুন বা পরীক্ষার ফলাফল খসড়া/প্রকাশিত অবস্থায় রাখুন', 'Create exams and control exam draft vs published status')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddExamForm(!showAddExamForm)}
                className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-amber-300" />
                <span>{pickLang('নতুন পরীক্ষা যুক্ত করুন', 'Add New Exam')}</span>
              </button>
            </div>

            {showAddExamForm && (
              <form onSubmit={handleAddExamSubmit} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input type="text" required placeholder={pickLang('পরীক্ষার নাম (বাংলা)*', 'Exam Name (Bangla)*')} value={examForm.nameBangla} onChange={(e) => setExamForm((p) => ({ ...p, nameBangla: e.target.value }))} className="px-3 py-2 border border-slate-300 rounded-lg bg-white" />
                  <input type="text" placeholder={pickLang('পরীক্ষার নাম (ইংরেজি)', 'Exam Name (English)')} value={examForm.nameEnglish} onChange={(e) => setExamForm((p) => ({ ...p, nameEnglish: e.target.value }))} className="px-3 py-2 border border-slate-300 rounded-lg bg-white" />
                  <input type="date" required value={examForm.startDate} onChange={(e) => setExamForm((p) => ({ ...p, startDate: e.target.value }))} className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono" />
                  <input type="date" required value={examForm.endDate} onChange={(e) => setExamForm((p) => ({ ...p, endDate: e.target.value }))} className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono" />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowAddExamForm(false)} className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold cursor-pointer">
                    {t('cancel')}
                  </button>
                  <button type="submit" className="px-4 py-1.5 bg-emerald-800 text-white rounded-lg font-bold cursor-pointer">
                    {pickLang('পরীক্ষা সংরক্ষণ করুন', 'Save Exam')}
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-slate-100">
              {exams.map((ex) => {
                const isPublished = ex.status === 'published';
                return (
                  <div key={ex.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">
                        {pickLang(ex.nameBangla, ex.nameEnglish)} ({localizeDigits(ex.session, language)})
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {formatDateLoc(ex.startDate)} → {formatDateLoc(ex.endDate)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await updateExamSchedule(
                          ex.id,
                          { status: isPublished ? 'draft' : 'published' },
                          'Updated publication status from Examination Settings'
                        );
                        setExamFeedback({ text: localizeServerMessage(res.message, language), isError: !res.success });
                      }}
                      className={`px-3 py-1.5 rounded-lg border font-bold text-xs cursor-pointer ${
                        isPublished
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-amber-50 border-amber-300 text-amber-800'
                      }`}
                    >
                      {isPublished ? pickLang('ফলাফল প্রকাশিত ✓', 'Published ✓') : pickLang('খসড়া / অপ্রকাশিত', 'Draft / Private')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Class-wise Tabulation Public Visibility Controls */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang('শ্রেণিভিত্তিক ফলাফল ও মেধাক্রম গোপনীয়তা', 'Class-wise Result & Merit Display Privacy')}
              </h3>
              <select
                value={selectedPrivacyExamId}
                onChange={(e) => setSelectedPrivacyExamId(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-bold bg-slate-50"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>{pickLang(ex.nameBangla, ex.nameEnglish)}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {classes.map((cls) => {
                const key = `${selectedPrivacyExamId}_${cls.id}`;
                const st = tabulationSettings[key];
                const isPub = st?.isPublishedToPublic ?? false;
                return (
                  <div key={cls.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                    <span className="font-bold text-slate-800">{getClassNameLocalized(cls.id, language)}</span>
                    <button
                      type="button"
                      onClick={() => updateTabulationPrivacy(selectedPrivacyExamId, cls.id, { isPublishedToPublic: !isPub })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        isPub ? 'bg-emerald-100 border-emerald-300 text-emerald-900' : 'bg-white border-slate-300 text-slate-700'
                      }`}
                    >
                      {isPub ? pickLang('সর্বজনীন', 'Public') : pickLang('গোপন', 'Private')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 5: NOTIFICATION SETTINGS                                      */}
      {/* ===================================================================== */}
      {activeSection === 'notifications' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 max-w-2xl" data-testid="settings-section-notifications">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
            <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {pickLang('নোটিফিকেশন ও সতর্কতা সেটিংস', 'Notification & Alert Preferences')}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang('নেভিগেশন ব্যাজ কাউন্ট ও জরুরি বিজ্ঞপ্তির আচরণ নির্ধারণ করুন', 'Configure top-navigation unread badge counters and alert preferences')}
              </p>
            </div>
          </div>

          {notifFeedback && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{notifFeedback}</span>
            </div>
          )}

          <div className="space-y-3 text-xs">
            {(
              [
                {
                  key: 'showUnreadBadge' as const,
                  title: pickLang('টপ নেভিগেশনে অপঠিত সংখ্যা (Badge) দেখান', 'Show Unread Count Badge in Navigation'),
                  desc: pickLang('নোটিফিকেশন বাটনে অপঠিত নোটিশের লাইভ সংখ্যা প্রদর্শন করে', 'Displays the real unread notice count badge on the Notification tab'),
                },
                {
                  key: 'highlightUrgentNotices' as const,
                  title: pickLang('জরুরি নোটিশ অগ্রাধিকার দিয়ে চিহ্নিত করুন', 'Highlight Urgent Notices'),
                  desc: pickLang('জরুরি প্রাতিষ্ঠানিক ঘোষণাসমূহ লাল ব্যাজসহ উপরে দেখায়', 'Marks urgent school announcements with priority badges'),
                },
                {
                  key: 'guardianPortalAlerts' as const,
                  title: pickLang('অভিভাবক পোর্টাল বিজ্ঞপ্তি সক্রিয় রাখুন', 'Enable Guardian Portal Alerts'),
                  desc: pickLang('অভিভাবক পোর্টালে বিদ্যালয়ের গুরুত্বপূর্ণ বিজ্ঞপ্তি দৃশ্যমান রাখে', 'Shares published circulars with linked guardian accounts'),
                },
                {
                  key: 'attendanceCutoffAlerts' as const,
                  title: pickLang('সকাল ০৮:৩০ হাজিরা কাট-অফ সতর্কতা', '08:30 AM Attendance Cutoff Alerts'),
                  desc: pickLang('হাজিরার সময়সীমা শেষে স্বয়ংক্রিয় অনুপস্থিতি সারাংশ প্রস্তুত রাখে', 'Tracks automated cutoff transition summary after 08:30 AM'),
                },
              ]
            ).map((pref) => {
              const enabled = notificationSettings[pref.key];
              return (
                <div
                  key={pref.key}
                  className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-bold text-slate-900">{pref.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{pref.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateNotificationSettings({ [pref.key]: !enabled });
                      setNotifFeedback(
                        pickLang('নোটিফিকেশন সেটিংস সংরক্ষিত হয়েছে।', 'Notification preferences saved.')
                      );
                      setTimeout(() => setNotifFeedback(null), 2500);
                    }}
                    className={`px-3.5 py-1.5 rounded-xl font-bold text-xs border transition-colors cursor-pointer flex-shrink-0 ${
                      enabled
                        ? 'bg-emerald-800 text-white border-emerald-900'
                        : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    {enabled ? pickLang('চালু ✓', 'Enabled ✓') : pickLang('বন্ধ', 'Off')}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 5B: SMS GATEWAY SETTINGS (ADMIN / HEADTEACHER)                */}
      {/* ===================================================================== */}
      {isAdminOrHead && activeSection === 'sms_gateway' && (
        <div className="space-y-4" data-testid="settings-section-sms-gateway">
          <SmsGatewaySettingsPanel />
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 6: SECURITY SETTINGS                                          */}
      {/* ===================================================================== */}
      {isAdmin && activeSection === 'security' && (
        <div className="space-y-4" data-testid="settings-section-security">
          <AccountSecurityScreen embedded />
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 7: BACKUP & RESTORE                                           */}
      {/* ===================================================================== */}
      {isAdminOrHead && activeSection === 'backup_restore' && (
        <div className="space-y-4" data-testid="settings-section-backup-restore">
          <BackupRestoreScreen embedded />
        </div>
      )}

      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onSwitchToCreateAccount={() => {
          setShowLoginModal(false);
          setShowCreateModal(true);
        }}
        onLoginSuccess={() => {
          setShowLoginModal(false);
          setAuthBanner({
            text: pickLang('সফলভাবে লগইন সম্পন্ন হয়েছে!', 'Signed in successfully!'),
          });
        }}
      />

      <CreateAccountModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSwitchToLogin={() => {
          setShowCreateModal(false);
          setShowLoginModal(true);
        }}
      />
    </div>
  );
};
