import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  UserRole,
  Language,
  Student,
  Teacher,
  StudentAttendanceRecord,
  TeacherAttendanceRecord,
  StaffAttendanceRecord,
  UserQRCodeData,
  Exam,
  SubjectConfig,
  StudentResult,
  SubjectMarks,
  FeeReceipt,
  TeacherSalaryPayment,
  SchoolSchedule,
  Notice,
  AuditLog,
  AdmissionApplication,
  ClassRoutineItem,
  ExamRoutineItem,
  ExamRoutineMasterConfig,
  SchoolFinanceTransaction,
  SchoolProfile,
  ApprovedPost,
  OfficialCertificate,
  FeeWaiver,
  TabulationPrivacySettings,
  AuthUser,
  StaffMember,
  GuardianProfile,
  ManagedDocument,
  PendingProfileSubmission,
  ProfileNotification,
  PendingRegistration,
  RegisterAccountPayload,
  DocumentCategory,
  DocumentApprovalStatus,
  AttendanceStatus,
  CampusLocationConfig,
  AutoAbsenceLog,
  NctbTextbook,
  NctbChapter,
  TeachingMaterialUpload,
  ChapterHandNote,
  AcademicHoliday,
  HolidayDocumentRecord,
  WeeklyHolidayPolicy,
  ResultPublicationStatus,
  SubjectChangeHistoryRecord,
  StudentProfileDoc,
  InAppNotification,
  DeletedAccountRecord,
  LeaveApplication,
  GuardianLinkRequest,
  DailyAbsenceReportData,
  MonthlyAbsenceReportData,
  DashboardImageSlot,
  HeadteacherProfile,
  AccountDashboardSummary,
} from '../types';
import { INITIAL_NCTB_TEXTBOOKS } from '../data/nctbTextbooksData';
import { OFFICIAL_2026_GAZETTE_HOLIDAYS, DEFAULT_WEEKLY_HOLIDAY_POLICY } from '../data/holidayData';
import { getOfflinePendingRegistrations, isOfflineApkEnvironment, offlineAuthApi } from '../lib/authApi';
import {
  INITIAL_SCHOOL_INFO,
  INITIAL_CLASSES,
  INITIAL_SECTIONS,
  INITIAL_TEACHERS,
  INITIAL_STUDENTS,
  INITIAL_SUBJECTS,
  INITIAL_EXAMS,
  INITIAL_RESULTS,
  INITIAL_STUDENT_ATTENDANCE,
  INITIAL_TEACHER_ATTENDANCE,
  INITIAL_FEE_RECEIPTS,
  INITIAL_SALARY_PAYMENTS,
  INITIAL_SCHEDULE,
  INITIAL_NOTICES,
  INITIAL_AUDIT_LOGS,
  INITIAL_ADMISSION_APPLICATIONS,
  INITIAL_CLASS_ROUTINES,
  INITIAL_EXAM_ROUTINES,
  INITIAL_FINANCE_TRANSACTIONS,
  INITIAL_CERTIFICATES,
  INITIAL_FEE_WAIVERS,
  INITIAL_STAFF_MEMBERS,
  INITIAL_GUARDIAN_PROFILES,
  INITIAL_MANAGED_DOCUMENTS,
  INITIAL_PENDING_SUBMISSIONS,
  INITIAL_PROFILE_NOTIFICATIONS,
} from '../data/mockData';
import { OFFICIAL_11_SUBJECTS, createSubjectConfig } from '../data/officialSubjects';
import {
  translations,
  TranslationKey,
  translateKey,
  localizeServerMessage,
} from '../data/translations';
import {
  saveStudentPhoto,
  getStudentPhoto,
  deleteStudentPhoto,
} from '../utils/idbStorage';
import { calculateSalaryBreakdown } from '../utils/financialCalculations';
import {
  formatDateLocalized,
  formatNumberLocalized,
  formatCurrencyLocalized,
  pickLocalized,
  getDhakaNow,
  evaluateAttendanceStatus,
  calculateOutTimeMetrics,
  calculateDailyWorkingHours,
  computeLeaveDaysAndHours,
} from '../utils/dateUtils';
import {
  apiRequest,
  authService,
  headteacherProfileService,
  examRoutineApiService,
  examRoutineConfigApiService,
  dashboardApiService,
} from '../utils/apiClient';
import {
  ActiveStatusSummary,
  DUPLICATE_MOBILE_ERROR,
  computeActiveStatusSummary,
  findDuplicateMobileInRecords,
  mergeUniqueTeachers,
  normalizeMobile,
  resolveStudentAccountStatus,
  resolveTeacherAccountStatus,
} from '../utils/accountStatusUtils';
import {
  MIRROR_KEYS,
  readMirrorJson,
  writeMirrorSyncAndIdb,
  writeMirrorBatch,
  readAllMirrorFromIdb,
  mergeRecordsById,
  mergeAttendanceLists,
} from '../utils/persistentMirror';

const DUMMY_STUDENT_ID_SET = new Set(INITIAL_STUDENTS.map((s) => s.id));

function dedupeRecordsByCompositeKey<T extends Record<string, any>>(
  records: T[],
  keyField: 'studentId' | 'teacherId' | 'staffId'
): T[] {
  const byKey = new Map<string, T>();
  for (const rec of records) {
    if (!rec || !rec.date || !rec[keyField]) continue;
    const key = `${rec[keyField]}__${rec.date}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, rec);
      continue;
    }
    const existingMarked = existing.status && existing.status !== 'not_marked';
    const nextMarked = rec.status && rec.status !== 'not_marked';
    if (!existingMarked && nextMarked) {
      byKey.set(key, rec);
    } else if (existingMarked && nextMarked) {
      const existingAuditLen = Array.isArray(existing.auditTrail) ? existing.auditTrail.length : 0;
      const nextAuditLen = Array.isArray(rec.auditTrail) ? rec.auditTrail.length : 0;
      const existingOverride = existing.verifiedBy === 'headteacher_override';
      const nextOverride = rec.verifiedBy === 'headteacher_override';

      if (nextOverride && nextAuditLen >= existingAuditLen) {
        byKey.set(key, rec);
      } else if (existingOverride && existingAuditLen > nextAuditLen) {
        // preserve newer headteacher override
      } else {
        const rank = (s: string) =>
          s === 'present' || s === 'late' ? 3 : s === 'leave' || s === 'on_leave' || s === 'excused' ? 2 : 1;
        const existingRank = rank(existing.status);
        const nextRank = rank(rec.status);
        if (nextAuditLen > existingAuditLen || (nextAuditLen === existingAuditLen && nextRank >= existingRank)) {
          byKey.set(key, rec);
        }
      }
    }
  }
  return Array.from(byKey.values());
}

function mergeAuthoritativeServerRecords<T extends Record<string, any>>(
  localRecords: T[],
  serverRecords: T[],
  keyField: 'studentId' | 'teacherId' | 'staffId',
  scopedDate?: string
): T[] {
  const byKey = new Map<string, T>();
  for (const rec of localRecords) {
    if (!rec || !rec.date || !rec[keyField]) continue;
    byKey.set(`${rec[keyField]}__${rec.date}`, rec);
  }
  const serverKeySet = new Set<string>();
  for (const srv of serverRecords) {
    if (!srv || !srv.date || !srv[keyField]) continue;
    const key = `${srv[keyField]}__${srv.date}`;
    serverKeySet.add(key);
    const local = byKey.get(key);
    if (!local || local.status === 'not_marked' || srv.status !== 'not_marked') {
      byKey.set(key, srv);
    }
  }
  // If scoped to a specific date and server returned finalized records, drop stale local 'not_marked' for that date
  if (scopedDate) {
    for (const [key, rec] of byKey.entries()) {
      if (rec.date === scopedDate && rec.status === 'not_marked' && !serverKeySet.has(key)) {
        byKey.delete(key);
      }
    }
  }
  return Array.from(byKey.values());
}

interface SchoolContextType {
  schoolInfo: SchoolProfile;
  updateSchoolProfile: (updates: Partial<SchoolProfile>) => { success: boolean; message: string };
  resetSchoolProfileToOfficial: () => void;
  classes: typeof INITIAL_CLASSES;
  sections: typeof INITIAL_SECTIONS;
  language: Language;
  setLanguage: (lang: Language) => void;
  currentRole: UserRole;
  lastAuthTransition: { type: 'login' | 'logout'; role: UserRole; userId?: string; nonce: number } | null;
  viewMode: 'android' | 'desktop';
  setViewMode: (mode: 'android' | 'desktop') => void;
  activeStudentId: string;
  setActiveStudentId: (id: string) => void;
  activeTeacherId: string;
  setActiveTeacherId: (id: string) => void;

  students: Student[];
  teachers: Teacher[];
  subjects: SubjectConfig[];
  exams: Exam[];
  results: StudentResult[];
  studentAttendance: StudentAttendanceRecord[];
  teacherAttendance: TeacherAttendanceRecord[];
  feeReceipts: FeeReceipt[];
  salaryPayments: TeacherSalaryPayment[];
  schedule: SchoolSchedule;
  notices: Notice[];
  auditLogs: AuditLog[];
  admissionApplications: AdmissionApplication[];
  classRoutines: ClassRoutineItem[];
  examRoutines: ExamRoutineItem[];
  examRoutineConfigs: ExamRoutineMasterConfig[];
  routineAuditLogs: AuditLog[];
  financeTransactions: SchoolFinanceTransaction[];

  // Actions
  addStudent: (student: Omit<Student, 'id'>) => { success: boolean; message: string; id?: string };
  updateStudent: (id: string, student: Partial<Student>) => { success: boolean; message: string };
  deleteStudent: (id: string, reason: string) => { success: boolean; message: string };
  saveAdmissionApplication: (app: Omit<AdmissionApplication, 'id' | 'applicationId' | 'submittedAt'>) => AdmissionApplication;
  updateAdmissionApplication: (id: string, updates: Partial<AdmissionApplication>) => void;
  approveAdmissionApplication: (
    appId: string,
    classId: string,
    section: string,
    rollNo: number,
    session?: string
  ) => { success: boolean; message: string; studentId?: string };
  addTeacher: (teacher: Omit<Teacher, 'id' | 'employeeId'>) => { success: boolean; message: string };
  updateTeacher: (id: string, updates: Partial<Teacher>) => { success: boolean; message: string };
  toggleTeacherStatus: (id: string, disable: boolean) => { success: boolean; message: string };
  deleteTeacher: (id: string) => { success: boolean; message: string };
  deleteStaffMember: (id: string) => Promise<{ success: boolean; message: string }>;
  saveStudentAttendance: (
    date: string,
    classId: string,
    section: string,
    records: Array<{ studentId: string; rollNo: number; status: AttendanceStatus; timeIn?: string; remarks?: string; classId?: string; section?: string }>,
    auditReason?: string
  ) => Promise<{ success: boolean; smsDeliverySummary?: any }>;
  teacherCheckIn: (teacherId: string, customTime?: string, date?: string) => void;
  teacherCheckOut: (teacherId: string, customTime?: string, date?: string) => void;
  markTeacherStatus: (
    teacherId: string,
    status: 'present' | 'late' | 'absent' | 'on_leave',
    date?: string,
    customTime?: string,
    remarks?: string
  ) => void;
  staffCheckIn: (staffId: string, customTime?: string, date?: string) => void;
  staffCheckOut: (staffId: string, customTime?: string, date?: string) => void;
  markStaffStatus: (
    staffId: string,
    status: 'present' | 'late' | 'absent' | 'on_leave',
    date?: string,
    customTime?: string,
    remarks?: string
  ) => void;
  saveStudentResult: (result: Omit<StudentResult, 'id'>) => void;
  bulkSaveResults: (resultsList: Array<Omit<StudentResult, 'id'>>) => void;
  saveSubjectMarksForClass: (
    examId: string,
    classId: string,
    session: string,
    subjectId: string,
    marksMap: Record<
      string,
      {
        cq?: number;
        mcq?: number;
        practical?: number;
        continuousAssessment?: number;
        oral?: number;
        isIncomplete?: boolean;
      }
    >
  ) => { success: boolean; message: string; updatedCount: number };
  saveSingleStudentSubjectMarks: (
    examId: string,
    studentId: string,
    subjectId: string,
    marks: {
      cq?: number;
      mcq?: number;
      practical?: number;
      continuousAssessment?: number;
      oral?: number;
      isIncomplete?: boolean;
    }
  ) => { success: boolean; message: string };
  addSubject: (
    subject: Omit<SubjectConfig, 'id'>,
    academicYear?: string,
    examId?: string,
    reason?: string
  ) => Promise<{ success: boolean; message: string; id?: string }>;
  updateSubject: (
    id: string,
    updates: Partial<SubjectConfig>,
    reason?: string
  ) => Promise<{ success: boolean; message: string }>;
  deleteSubject: (id: string, reason?: string) => Promise<{ success: boolean; message: string }>;
  assignSubjectsToClass: (classId: string, subjectKeys: string[]) => { success: boolean; message: string };
  updateSubjectFullMarks: (
    subjectId: string,
    fullMarks: number,
    passMarks: number,
    componentBreakdown?: {
      hasCq: boolean;
      cqFull?: number;
      cqPass?: number;
      hasMcq: boolean;
      mcqFull?: number;
      mcqPass?: number;
      hasPractical: boolean;
      practicalFull?: number;
      practicalPass?: number;
      hasContinuousAssessment?: boolean;
      continuousAssessmentFull?: number;
      continuousAssessmentPass?: number;
      hasOral?: boolean;
      oralFull?: number;
      oralPass?: number;
    }
  ) => { success: boolean; message: string };
  academicYears: string[];
  selectedAcademicYear: string;
  setSelectedAcademicYear: (year: string) => void;
  classSubjectExamConfigs: Record<string, SubjectConfig[]>;
  getSubjectsForClassAndExam: (classId: string, examId?: string, includeInactive?: boolean) => SubjectConfig[];
  bulkSaveClassSubjects: (
    classId: string,
    subjects: SubjectConfig[],
    academicYear?: string,
    examId?: string,
    reason?: string
  ) => Promise<{ success: boolean; message: string }>;
  copySubjectsFromClass: (
    sourceClassId: string,
    targetClassId: string,
    academicYear?: string,
    examId?: string,
    overwrite?: boolean
  ) => Promise<{ success: boolean; message: string }>;
  copyForwardAcademicYear: (
    sourceYear: string,
    targetYear: string
  ) => Promise<{ success: boolean; message: string; copiedCount?: number }>;
  subjectChangeHistory: SubjectChangeHistoryRecord[];
  fetchSubjectChangeHistory: (
    classId?: string,
    subjectId?: string,
    academicYear?: string
  ) => Promise<SubjectChangeHistoryRecord[]>;
  notificationSettings: {
    showUnreadBadge: boolean;
    highlightUrgentNotices: boolean;
    guardianPortalAlerts: boolean;
    attendanceCutoffAlerts: boolean;
  };
  updateNotificationSettings: (patch: Partial<{
    showUnreadBadge: boolean;
    highlightUrgentNotices: boolean;
    guardianPortalAlerts: boolean;
    attendanceCutoffAlerts: boolean;
  }>) => void;
  promoteStudents: (
    sourceClassId: string,
    targetClassId: string,
    items: Array<{ studentId: string; action: 'promote' | 'repeat' | 'transfer'; newRoll: number }>
  ) => void;
  collectFee: (
    receipt: Omit<FeeReceipt, 'id' | 'receiptNo'>,
    options?: { onSmsDelivery?: (smsDelivery: any) => void }
  ) => FeeReceipt;
  verifyFeeReceipt: (
    receiptId: string,
    options?: { onSmsDelivery?: (smsDelivery: any) => void }
  ) => { success: boolean; message: string };
  reverseFeeReceipt: (receiptId: string, reason: string) => void;
  deleteFeeReceipt: (receiptId: string, reason: string) => { success: boolean; message: string };
  restoreFeeReceipt: (receiptId: string) => { success: boolean; message: string };
  bulkDeleteFeeReceipts: (receiptIds: string[], reason: string) => { success: boolean; count: number; message: string };
  disburseSalary: (payment: Omit<TeacherSalaryPayment, 'id' | 'voucherNo'>) => TeacherSalaryPayment;
  addClassRoutineItem: (item: Omit<ClassRoutineItem, 'id'>) => { success: boolean; message: string };
  removeClassRoutineItem: (id: string) => void;
  addExamRoutineItem: (item: Omit<ExamRoutineItem, 'id'>) => { success: boolean; message: string };
  removeExamRoutineItem: (id: string) => void;
  saveExamRoutineBatch: (
    examId: string,
    classId: string,
    slots: ExamRoutineItem[],
    examName?: string
  ) => Promise<{ success: boolean; message: string }>;
  updateExamRoutineItem: (
    id: string,
    updates: Partial<ExamRoutineItem>
  ) => Promise<{ success: boolean; message: string }>;
  refreshExamRoutineConfigs: () => Promise<void>;
  findClassRoutineConfig: (examId: string, classId?: string) => ExamRoutineMasterConfig | undefined;
  saveExamRoutineConfig: (
    payload: Record<string, any>
  ) => Promise<{ success: boolean; config?: ExamRoutineMasterConfig; message: string }>;
  transitionExamRoutineWorkflow: (
    id: string,
    payload: {
      action:
        | 'review'
        | 'submit_approval'
        | 'approve'
        | 'publish'
        | 'approve_and_publish'
        | 'postpone'
        | 'reopen_draft'
        | 'request_revision';
      note?: string;
      sendNotification?: boolean;
      classId?: string;
    }
  ) => Promise<{ success: boolean; config?: ExamRoutineMasterConfig; message: string }>;
  publishExamRoutineConfig: (
    id: string,
    payload?: { sendNotification?: boolean; note?: string; classId?: string }
  ) => Promise<{ success: boolean; config?: ExamRoutineMasterConfig; message: string }>;
  controlClassExamStatus: (
    examId: string,
    payload: {
      classId: string;
      action: 'off' | 'postpone' | 'resume';
      reason: string;
      effectiveDate: string;
      resumeNewStartDate?: string;
      sendNotification?: boolean;
    }
  ) => Promise<{ success: boolean; config?: ExamRoutineMasterConfig; message: string }>;
  applySpecialSubjectExamChange: (
    examId: string,
    payload: {
      classId: string;
      subjectId?: string;
      slotId?: string;
      newDate: string;
      newStartTime: string;
      newEndTime: string;
      newRoomNo?: string;
      reason: string;
      sendNotification?: boolean;
    }
  ) => Promise<{ success: boolean; config?: ExamRoutineMasterConfig; message: string }>;
  deleteExamRoutineConfig: (id: string) => Promise<{ success: boolean; message: string }>;
  addFinanceTransaction: (tx: Omit<SchoolFinanceTransaction, 'id' | 'voucherNo'>) => SchoolFinanceTransaction;
  publishNotice: (
    notice: Omit<Notice, 'id'> & { sendSms?: boolean }
  ) => Promise<{ success: boolean; notice?: Notice; smsDeliverySummary?: any; message: string }>;
  editNotice: (
    noticeId: string,
    updates: Partial<Omit<Notice, 'id'>>,
    republishAsNew?: boolean
  ) => Promise<{ success: boolean; notice?: Notice; message: string }>;
  deleteNotice: (noticeId: string) => Promise<{ success: boolean; message: string }>;
  reviewNoticeApproval: (
    noticeId: string,
    action: 'approve' | 'reject',
    reason?: string
  ) => Promise<{ success: boolean; message: string; smsDeliverySummary?: any }>;
  markNoticeAsRead: (noticeId: string) => Promise<void>;
  isNoticeRead: (noticeId: string) => boolean;
  noticeReadMap: Record<string, Record<string, string>>;
  authorizedNotices: Notice[];
  boardNotices: Notice[];
  unreadNoticesCount: number;
  unreadLeaveNotificationsCount: number;
  authorizeNoticeDirective: (payload: { noticeId?: string; titleBangla: string; actionType: string }) => { success: boolean; message: string };
  updateSchedule: (newSchedule: Partial<SchoolSchedule>) => { success: boolean; message: string };
  resetScheduleToOfficial: () => void;
  customLogoUrl: string | null;
  setCustomLogoUrl: (url: string | null) => void;
  uploadSchoolLogo: (dataUrl: string) => Promise<{ success: boolean; message: string }>;
  resetSchoolLogo: () => Promise<{ success: boolean; message: string }>;
  dashboardImages: Array<DashboardImageSlot | null>;
  uploadDashboardImage: (
    slot: 0 | 1 | 2,
    imageData: string,
    captionBn?: string,
    captionEn?: string
  ) => Promise<{ success: boolean; message: string }>;
  removeDashboardImage: (slot: 0 | 1 | 2) => Promise<{ success: boolean; message: string }>;
  refreshSchoolBranding: () => Promise<void>;
  getScreenState: <T extends Record<string, any>>(key: string, defaults: T) => T;
  setScreenState: <T extends Record<string, any>>(key: string, patch: Partial<T>) => void;
  certificates: OfficialCertificate[];
  feeWaivers: FeeWaiver[];
  tabulationSettings: Record<string, TabulationPrivacySettings>;
  guardianUser: { mobile: string; name: string } | null;
  setGuardianUser: (user: { mobile: string; name: string } | null) => void;
  backupSessionToken: string | null;
  setBackupSessionToken: (token: string | null) => void;

  // Real Auth Session & Credentials
  currentUser: AuthUser | null;
  isAuthenticated: boolean;
  isAuthChecking: boolean;
  authSessionNotice: string | null;
  clearAuthSessionNotice: () => void;
  loginUser: (user: AuthUser, token?: string) => void;
  logoutUser: () => Promise<void>;
  refreshCurrentUserSession: () => Promise<void>;
  teacherAccounts: Array<{
    id: string;
    teacherId: string;
    name: string;
    mobile: string;
    isActive: boolean;
    permissions: string[];
    createdAt: string;
  }>;
  toggleTeacherAccountStatus: (accountId: string) => Promise<{ success: boolean; message: string; isActive?: boolean }>;

  saveCertificateDraft: (cert: Partial<OfficialCertificate>) => Promise<{ success: boolean; certificate?: OfficialCertificate; message: string }>;
  approveCertificate: (certificateId: string) => Promise<{ success: boolean; message: string }>;
  deleteCertificate: (certificateId: string) => Promise<{ success: boolean; message: string }>;
  generateClass5CertificatesBatch: () => Promise<{ success: boolean; count: number; message: string }>;
  approveFeeWaiver: (waiver: Omit<FeeWaiver, 'id' | 'approvedAt' | 'approvedBy'>) => Promise<{ success: boolean; message: string }>;
  verifyExamFeeEligibility: (studentId: string, examId: string) => Promise<{ eligible: boolean; reason: string; isWaiver: boolean }>;
  autoGenerateClassRoutine: (classId: string, section: string) => { success: boolean; generatedCount: number; conflictReport: any; message: string };
  updateTabulationPrivacy: (examId: string, classId: string, settings: Partial<TabulationPrivacySettings>) => void;
  assignMeritRollsForClass: (examId: string, classId: string, session: string) => { success: boolean; updatedCount: number; message: string };
  exportBackupJson: () => string;
  importBackupJson: (jsonStr: string) => boolean;
  resetToDefaultData: () => void;
  performFinancialReset: (
    confirmText: string,
    reason?: string
  ) => Promise<{
    success: boolean;
    message: string;
    backupFile?: string;
    preRestoreSnapshotId?: string;
    financialResetVersion?: number;
  }>;

  // Headteacher Profile, Photo & Digital Signature Management
  headteacherProfile: HeadteacherProfile;
  refreshHeadteacherProfile: () => Promise<void>;
  updateHeadteacherProfileDirect: (updates: Partial<HeadteacherProfile>) => Promise<{ success: boolean; message: string }>;
  uploadHeadteacherPhoto: (photoData: string) => Promise<{ success: boolean; message: string }>;
  deleteHeadteacherPhoto: () => Promise<{ success: boolean; message: string }>;
  uploadHeadteacherSignature: (signatureData: string) => Promise<{ success: boolean; message: string }>;
  deleteHeadteacherSignature: () => Promise<{ success: boolean; message: string }>;

  // Profile Management, Document Vault & Headteacher Approval Workflow
  staffMembers: StaffMember[];
  guardianProfiles: GuardianProfile[];
  managedDocuments: ManagedDocument[];
  pendingProfileSubmissions: PendingProfileSubmission[];
  profileNotifications: ProfileNotification[];
  pendingRegistrations: PendingRegistration[];
  registerAccount: (payload: RegisterAccountPayload & { verificationMode?: 'password' | 'otp'; otp?: string }) => Promise<{ success: boolean; message?: string; error?: string; isPending?: boolean; isImmediateActive?: boolean; token?: string; user?: AuthUser }>;
  approveRegistration: (registrationId: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  rejectRegistration: (registrationId: string, reason?: string) => Promise<{ success: boolean; message?: string; error?: string }>;

  // Open Guardian Linking & Scoped Admission Applications
  leaveApplications: LeaveApplication[];
  addLeaveApplication: (app: Omit<LeaveApplication, 'id' | 'status' | 'appliedAt'>) => Promise<{ success: boolean; message: string; leaveApplication?: LeaveApplication }>;
  reviewLeaveApplication: (id: string, status: 'approved' | 'rejected', remarks?: string, rejectionReason?: string) => Promise<{ success: boolean; message: string }>;
  refreshLeaveAndNotifications: () => Promise<void>;
  guardianLinkRequests: GuardianLinkRequest[];
  submitGuardianLinkRequest: (payload: { studentName: string; admissionNo?: string; classId: string; section?: string; rollNo?: number; relation: string; notes?: string }) => Promise<{ success: boolean; message: string; request?: GuardianLinkRequest }>;
  reviewGuardianLinkRequest: (id: string, action: 'approve' | 'reject', studentId?: string, remarks?: string) => Promise<{ success: boolean; message: string }>;
  refreshGuardianLinkRequests: () => Promise<void>;
  submitAdmissionApplicationApi: (appData: Omit<AdmissionApplication, 'id' | 'applicationId' | 'submittedAt'>) => Promise<{ success: boolean; application?: AdmissionApplication; message: string }>;
  editAdmissionApplicationApi: (id: string, updates: Partial<AdmissionApplication>) => Promise<{ success: boolean; application?: AdmissionApplication; message: string }>;
  reviewAdmissionApplicationControl: (id: string, payload: { status?: AdmissionApplication['status']; allowApplicantEdit?: boolean; decisionNotes?: string }) => Promise<{ success: boolean; application?: AdmissionApplication; message: string }>;
  fetchDailyAbsenceReport: (params: { date: string; classId?: string; section?: string; category?: 'all' | 'students' | 'teachers' }) => Promise<DailyAbsenceReportData | null>;
  fetchDailyAttendanceReports: (params: { date: string; classId?: string; section?: string; category?: 'all' | 'students' | 'teachers' }) => Promise<DailyAbsenceReportData | null>;
  fetchMonthlyAbsenceReport: (params: { year: number; month: number; classId?: string; section?: string }) => Promise<MonthlyAbsenceReportData | null>;

  submitProfileEdit: (submission: {
    userId: string;
    userRole: UserRole;
    userNameBangla: string;
    userMobile?: string;
    userIdentifier?: string;
    proposedData: Record<string, any>;
    originalData: Record<string, any>;
    changedFields: string[];
    submittedBy?: string;
  }) => Promise<{ success: boolean; message: string; isApprovedImmediately?: boolean }>;

  approveProfileSubmission: (submissionId: string, reviewerName?: string) => Promise<{ success: boolean; message: string }>;
  rejectProfileSubmission: (submissionId: string, reason: string, reviewerName?: string) => Promise<{ success: boolean; message: string }>;
  requestProfileCorrection: (submissionId: string, notes: string) => Promise<{ success: boolean; message: string }>;

  uploadManagedDocument: (doc: {
    userId: string;
    userRole: UserRole;
    userNameBangla: string;
    userIdentifier?: string;
    title: string;
    category: DocumentCategory;
    fileName: string;
    fileSize: number;
    mimeType: string;
    fileData: string;
    replaceDocId?: string;
  }) => Promise<{ success: boolean; message: string; document?: ManagedDocument }>;

  approveDocument: (docId: string, approverName?: string) => Promise<{ success: boolean; message: string }>;
  rejectDocument: (docId: string, reason: string) => Promise<{ success: boolean; message: string }>;
  requestDocumentCorrection: (docId: string, notes: string) => Promise<{ success: boolean; message: string }>;
  deleteManagedDocument: (docId: string) => Promise<{ success: boolean; message: string }>;

  markNotificationRead: (notifId: string) => Promise<void> | void;
  markAllNotificationsRead: (role?: UserRole) => Promise<void> | void;

  updateStaffMember: (id: string, updates: Partial<StaffMember>) => { success: boolean; message: string };
  updateGuardianProfile: (id: string, updates: Partial<GuardianProfile>) => { success: boolean; message: string };

  // Advanced Attendance & Geofencing
  campusConfig: CampusLocationConfig;
  updateCampusConfig: (updates: Partial<CampusLocationConfig>) => Promise<{ success: boolean; message: string }>;
  autoAbsenceLogs: AutoAbsenceLog[];
  attendanceSyncMeta: { lastSyncedAt: string | null; syncing: boolean; error: string | null };
  refreshAttendanceRecords: (date?: string) => Promise<{ success: boolean; error?: string }>;
  runAutoAbsenceScheduleNow: (force?: boolean, target?: 'all' | 'students' | 'teachers') => Promise<{ success: boolean; message: string; markedAbsent?: number; markedLeave?: number }>;
  correctAttendanceRecord: (recordId: string, isTeacher: boolean, newStatus: AttendanceStatus | 'on_leave', reason: string) => Promise<{ success: boolean; message: string }>;
  assignStudentGroup: (studentId: string, group: 'Group A' | 'Group B') => void;
  bulkAssignStudentGroup: (studentIds: string[], group: 'Group A' | 'Group B') => void;

  // QR Code Automatic Attendance System
  staffAttendance: StaffAttendanceRecord[];
  scanQRAttendance: (
    qrData: string,
    deviceCoords?: { latitude: number; longitude: number; accuracy?: number }
  ) => Promise<{
    success: boolean;
    alreadyMarked: boolean;
    status: 'present' | 'late';
    timeIn: string;
    message: string;
    person: {
      id: string;
      type: 'student' | 'teacher' | 'staff';
      name: string;
      nameBangla?: string;
      nameEnglish?: string;
      photoUrl?: string;
      roleTitle: string;
      classId?: string;
      section?: string;
      rollNo?: number;
      designation?: string;
      employeeId?: string;
      academicYear?: string;
    };
    record: any;
    error?: string;
  }>;
  verifyQRProfile: (qrData: string) => Promise<{
    success: boolean;
    status: 'verified' | 'rejected';
    message: string;
    person?: {
      id: string;
      type: 'student' | 'teacher' | 'staff';
      name: string;
      nameBangla?: string;
      nameEnglish?: string;
      photoUrl?: string;
      roleTitle: string;
      classId?: string;
      section?: string;
      rollNo?: number;
      designation?: string;
      employeeId?: string;
      academicYear?: string;
      status?: string;
    };
    qrVersion?: number;
    error?: string;
  }>;
  getUserQRData: (arg1: 'student' | 'teacher' | 'staff' | string, arg2: 'student' | 'teacher' | 'staff' | string) => Promise<{
    success: boolean;
    qrString: string;
    token: string;
    version: number;
    generatedAt: string;
    isRevoked: boolean;
    person?: any;
    error?: string;
  }>;
  regenerateUserQR: (arg1: 'student' | 'teacher' | 'staff' | string, arg2: 'student' | 'teacher' | 'staff' | string) => Promise<{
    success: boolean;
    qrString?: string;
    token?: string;
    version?: number;
    message: string;
    error?: string;
  }>;
  batchGetQRTokens: (userType: 'student' | 'teacher' | 'staff', userIds?: string[]) => Promise<{
    success: boolean;
    tokens: Array<{ userId: string; qrString: string; token: string; version: number }>;
  }>;

  // Automatic Hand Note Generator & NCTB Integration
  nctbTextbooks: NctbTextbook[];
  teachingMaterials: TeachingMaterialUpload[];
  chapterHandNotes: ChapterHandNote[];
  generateChapterHandNote: (params: {
    classId: string;
    classNameBangla: string;
    classNameEnglish: string;
    subjectId: string;
    subjectNameBangla: string;
    subjectNameEnglish: string;
    academicYear: string;
    textbookTitle: string;
    textbookEdition: string;
    chapterNo: number;
    chapterTitleBangla: string;
    chapterTitleEnglish: string;
    noteLanguage: 'bangla' | 'english' | 'both';
    customPrompt?: string;
    supplementaryText?: string;
  }) => Promise<{ success: boolean; generatedNote?: any; message: string }>;
  saveChapterHandNote: (note: Partial<ChapterHandNote> & { allowOverwrite?: boolean; isNewVersion?: boolean }) => Promise<{ success: boolean; note?: ChapterHandNote; message: string; duplicate?: boolean; existingNote?: ChapterHandNote }>;
  updateChapterHandNote: (id: string, updates: Partial<ChapterHandNote>) => Promise<{ success: boolean; note?: ChapterHandNote; message: string }>;
  updateHandNoteWorkflowStatus: (id: string, action: 'submit' | 'approve' | 'reject' | 'publish', options?: { rejectionReason?: string; reviewerName?: string; reviewerId?: string }) => Promise<{ success: boolean; note?: ChapterHandNote; message: string }>;
  uploadTeachingMaterialFile: (data: {
    classId: string;
    className: string;
    subjectId: string;
    subjectName: string;
    chapterNo: number;
    chapterTitle: string;
    materialType: 'pdf' | 'jpg' | 'jpeg' | 'png' | 'doc' | 'docx';
    fileName: string;
    fileExtension?: string;
    fileSize: number;
    mimeType: string;
    base64Data: string;
    notes?: string;
  }) => Promise<{ success: boolean; material?: TeachingMaterialUpload; message: string }>;
  deleteTeachingMaterialFile: (id: string) => Promise<{ success: boolean; message: string }>;
  updateNctbTextbookEdition: (id: string, updates: Partial<NctbTextbook>) => Promise<{ success: boolean; textbook?: NctbTextbook; message: string }>;
  addNctbTextbookRecord: (book: Partial<NctbTextbook>) => Promise<{ success: boolean; textbook?: NctbTextbook; message: string }>;
  trackHandNoteActivity: (id: string, type: 'view' | 'download') => Promise<void>;

  // Exam Schedule, Result Publication & Academic Government Holidays
  academicHolidays: AcademicHoliday[];
  holidayDocuments: HolidayDocumentRecord[];
  weeklyHolidayPolicy: WeeklyHolidayPolicy;
  addAcademicHoliday: (holiday: Omit<AcademicHoliday, 'id'>) => Promise<{ success: boolean; message: string; holiday?: AcademicHoliday }>;
  updateAcademicHoliday: (id: string, updates: Partial<AcademicHoliday>) => Promise<{ success: boolean; message: string; holiday?: AcademicHoliday }>;
  deleteAcademicHoliday: (id: string) => Promise<{ success: boolean; message: string }>;
  importOfficialHolidays: () => Promise<{ success: boolean; message: string; addedCount: number }>;
  uploadHolidayDocument: (doc: { title: string; fileName: string; fileData: string; fileSize?: number; mimeType?: string; year?: string; gazetteNumber?: string; description?: string }) => Promise<{ success: boolean; message: string; document?: HolidayDocumentRecord }>;
  deleteHolidayDocument: (id: string) => Promise<{ success: boolean; message: string }>;
  updateWeeklyHolidayPolicy: (policy: Partial<WeeklyHolidayPolicy>) => Promise<{ success: boolean; message: string; policy?: WeeklyHolidayPolicy }>;

  addExamSchedule: (exam: Partial<Exam>, overrideOpts?: { allowOverlapOverride?: boolean; overlapOverrideReason?: string; allowHolidayOverride?: boolean; holidayOverrideReason?: string }) => Promise<{ success: boolean; message: string; warning?: boolean; overlap?: boolean; holidayConflict?: boolean; exam?: Exam; overlappingExam?: any; holiday?: any }>;
  updateExamSchedule: (id: string, updates: Partial<Exam>, changeReason?: string, overrideOpts?: { allowOverlapOverride?: boolean; overlapOverrideReason?: string; allowHolidayOverride?: boolean; holidayOverrideReason?: string }) => Promise<{ success: boolean; message: string; warning?: boolean; overlap?: boolean; holidayConflict?: boolean; exam?: Exam; overlappingExam?: any; holiday?: any }>;
  publishExamResultsSchedule: (id: string, publicationStatus: ResultPublicationStatus, reason?: string, note?: string) => Promise<{ success: boolean; message: string; exam?: Exam }>;
  cancelExamSchedule: (id: string, cancellationReason: string) => Promise<{ success: boolean; message: string; exam?: Exam }>;

  isDateHolidayOrOff: (dateStr: string) => { isOff: boolean; isWeeklyHoliday: boolean; isAcademicHoliday: boolean; holidayTitle?: string; holidayTitleEnglish?: string; holidayCategory?: string };

  // Photo Storage (Students & Teachers)
  studentPhotos: Record<string, string>;
  teacherPhotos: Record<string, string>;
  uploadStudentPhoto: (studentId: string, photoData: string) => Promise<{ success: boolean; message: string }>;
  deleteStudentPhoto: (studentId: string) => Promise<{ success: boolean; message: string }>;
  uploadTeacherPhoto: (teacherId: string, photoData: string) => Promise<{ success: boolean; message: string }>;
  deleteTeacherPhoto: (teacherId: string) => Promise<{ success: boolean; message: string }>;

  // Student Profile Documents
  studentDocuments: Record<string, StudentProfileDoc[]>;
  getStudentDocuments: (studentId: string) => Promise<StudentProfileDoc[]>;
  saveStudentDocument: (
    studentId: string,
    docType: 'birth_certificate' | 'father_nid' | 'mother_nid',
    fileData: string,
    fileName: string,
    mimeType?: string,
    fileSize?: number
  ) => Promise<{ success: boolean; message: string; document?: StudentProfileDoc }>;
  deleteStudentDocument: (studentId: string, docType: string) => Promise<{ success: boolean; message: string }>;
  verifyStudentDocument: (studentId: string, docType: string) => Promise<{ success: boolean; message: string; document?: StudentProfileDoc }>;

  // Accounts Management & Archival Deletion
  accountStatuses: Record<string, { isActive: boolean; status: string; reason?: string }>;
  deletedAccounts: DeletedAccountRecord[];
  activeStatusSummary: ActiveStatusSummary;
  activeStudentsList: Student[];
  activeTeachersList: Teacher[];
  guardianAccountsList: Array<{
    id: string;
    userId?: string;
    name: string;
    mobile: string;
    status: string;
    linkingStatus?: string;
    childrenIds?: string[];
  }>;
  adminAccountInfo: {
    userId: string;
    name: string;
    mobile: string;
    maskedMobile: string;
    isVerified: boolean;
    hasPasswordSet: boolean;
  } | null;
  serverDashboardSummary: AccountDashboardSummary | null;
  refreshDashboardSummary: () => Promise<void>;
  updateAccountStatus: (
    type: 'student' | 'teacher' | 'staff' | 'guardian',
    id: string,
    nextState: boolean | 'active' | 'inactive' | 'suspended',
    reason?: string
  ) => Promise<{ success: boolean; message: string }>;
  deleteAccountArchival: (type: 'student' | 'teacher', id: string, name: string, reason: string) => Promise<{ success: boolean; message: string }>;
  deleteAssistantTeacherAccount: (
    teacherId: string,
    authData: { authMethod: 'password' | 'otp'; password?: string; otp?: string; reason: string }
  ) => Promise<{ success: boolean; message: string; deletionLog?: DeletedAccountRecord }>;
  deleteAllAssistantTeachers: (reason?: string) => Promise<{ success: boolean; message: string; removedTeachersCount?: number }>;
  requestAssistantDeletionOtp: () => Promise<{ success: boolean; message: string; maskedMobile?: string }>;

  // In-App Notifications
  inAppNotifications: InAppNotification[];
  markInAppNotificationRead: (notifId: string) => Promise<void>;
  markAllInAppNotificationsRead: () => Promise<void>;

  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  pickLang: (bn?: string | null, en?: string | null) => string;
  formatDateLoc: (d?: string | Date | null) => string;
  formatNumLoc: (v: number | string, decimals?: number) => string;
  formatMoneyLoc: (v: number | string, withSpace?: boolean) => string;
}

const SchoolContext = createContext<SchoolContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'ccs_school_management_state_v2';
const APP_LANGUAGE_STORAGE_KEY = 'ccs_app_language';

const hasCandidateAuthSession = (): boolean => {
  try {
    if (typeof window === 'undefined') return false;
    if (localStorage.getItem('ccs_explicit_logout') === '1') return false;
    const saved = localStorage.getItem('ccs_auth_session');
    if (!saved) return false;
    const parsed = JSON.parse(saved);
    return Boolean(parsed?.token && parsed.token !== 'session-ht-default');
  } catch {
    return false;
  }
};

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => hasCandidateAuthSession());
  const [authSessionNotice, setAuthSessionNotice] = useState<string | null>(null);
  const clearAuthSessionNotice = useCallback(() => setAuthSessionNotice(null), []);
  const hasHydratedServerRef = useRef<boolean>(false);
  const hasHydratedIdbRef = useRef<boolean>(false);
  const autoMergeInFlightRef = useRef<boolean>(false);
  const lastAutoMergedKeyRef = useRef<string>('');

  const [language, setLanguageState] = useState<Language>(() => {
    const saved =
      localStorage.getItem(APP_LANGUAGE_STORAGE_KEY) ||
      localStorage.getItem(`${LOCAL_STORAGE_KEY}_language`);
    return saved === 'en' || saved === 'bn' ? saved : 'bn';
  });

  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem(APP_LANGUAGE_STORAGE_KEY, language);
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_language`, language);
  }, [language]);

  useEffect(() => {
    let active = true;
    const syncInitialLanguageFromServer = async () => {
      try {
        const res = await fetch('/api/app/language');
        if (!res.ok) return;
        const data = await res.json();
        const serverLang = data?.language;
        const hasLocalChoice = Boolean(
          localStorage.getItem(APP_LANGUAGE_STORAGE_KEY) ||
            localStorage.getItem(`${LOCAL_STORAGE_KEY}_language`)
        );
        if (active && !hasLocalChoice && (serverLang === 'bn' || serverLang === 'en')) {
          setLanguageState(serverLang);
          localStorage.setItem(APP_LANGUAGE_STORAGE_KEY, serverLang);
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_language`, serverLang);
        }
      } catch {
        // Offline / server unavailable - keep local persisted choice
      }
    };
    syncInitialLanguageFromServer();
    return () => {
      active = false;
    };
  }, []);

  const setLanguage = (lang: Language) => {
    const normalized: Language = lang === 'en' ? 'en' : 'bn';
    setLanguageState(normalized);
    localStorage.setItem(APP_LANGUAGE_STORAGE_KEY, normalized);
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_language`, normalized);
    document.documentElement.lang = normalized;
    fetch('/api/app/language', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: normalized }),
    }).catch(() => {
      // keep local persistence seamlessly
    });
  };
  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    if (localStorage.getItem('ccs_explicit_logout') === '1') {
      return 'guardian';
    }
    try {
      const saved = localStorage.getItem('ccs_auth_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.role && parsed?.token && parsed.token !== 'session-ht-default') {
          return parsed.role as UserRole;
        }
      }
    } catch {}
    return 'guardian';
  });
  const [lastAuthTransition, setLastAuthTransition] = useState<{
    type: 'login' | 'logout';
    role: UserRole;
    userId?: string;
    nonce: number;
  } | null>(null);
  const [viewMode, setViewMode] = useState<'android' | 'desktop'>('desktop');
  const [activeStudentId, setActiveStudentId] = useState<string>('s-1');
  const [activeTeacherId, setActiveTeacherId] = useState<string>(() => {
    try {
      if (localStorage.getItem('ccs_explicit_logout') !== '1') {
        const saved = localStorage.getItem('ccs_auth_session');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.role === 'teacher' || parsed?.role === 'assistant_headteacher') {
            return parsed.userId || 't-4';
          }
        }
      }
    } catch {}
    return 't-4';
  });

  // Official Uploaded Logo & 3-Image Dashboard Gallery State (Server-Backed)
  const [customLogoUrl, setCustomLogoUrlState] = useState<string | null>(() => {
    const saved = localStorage.getItem('ccs_official_school_logo');
    if (saved === '/assets/images/ccs_official_logo.jpg') return './assets/images/ccs_official_logo.jpg';
    return saved || './assets/images/ccs_official_logo.jpg';
  });

  const [dashboardImages, setDashboardImagesState] = useState<Array<DashboardImageSlot | null>>(() => {
    try {
      const saved = localStorage.getItem('ccs_dashboard_images');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return [0, 1, 2].map((i) => parsed[i] || null);
        }
      }
    } catch {}
    return [null, null, null];
  });

  const setCustomLogoUrl = (url: string | null) => {
    if (url) {
      localStorage.setItem('ccs_official_school_logo', url);
    } else {
      localStorage.removeItem('ccs_official_school_logo');
    }
    setCustomLogoUrlState(url || './assets/images/ccs_official_logo.jpg');
  };

  const refreshSchoolBranding = useCallback(async () => {
    try {
      const data = await apiRequest<{
        success?: boolean;
        logoData?: string | null;
        dashboardImages?: Array<DashboardImageSlot | null>;
      }>('/api/school/branding');
      if (data?.success) {
        if (typeof data.logoData === 'string' && data.logoData.startsWith('data:image/')) {
          localStorage.setItem('ccs_official_school_logo', data.logoData);
          setCustomLogoUrlState(data.logoData);
        } else {
          localStorage.removeItem('ccs_official_school_logo');
          setCustomLogoUrlState('./assets/images/ccs_official_logo.jpg');
        }
        if (Array.isArray(data.dashboardImages)) {
          const normalized = [0, 1, 2].map((i) => data.dashboardImages![i] || null);
          setDashboardImagesState(normalized);
          try {
            localStorage.setItem('ccs_dashboard_images', JSON.stringify(normalized));
          } catch {}
        }
      }
    } catch {
      // Offline / transient network error — keep cached values
    }
  }, []);

  useEffect(() => {
    refreshSchoolBranding();
  }, [refreshSchoolBranding]);

  useEffect(() => {
    const faviconEl = document.getElementById('app-favicon') as HTMLLinkElement | null;
    if (!faviconEl) return;
    if (customLogoUrl && customLogoUrl.startsWith('data:image/')) {
      faviconEl.href = customLogoUrl;
      faviconEl.type = 'image/png';
    } else {
      faviconEl.href = './icon.svg';
      faviconEl.type = 'image/svg+xml';
    }
  }, [customLogoUrl]);

  // Screen View State Preservation Cache for Back Navigation
  const screenStateCacheRef = useRef<Record<string, Record<string, any>>>({});

  const getScreenState = useCallback(<T extends Record<string, any>>(key: string, defaults: T): T => {
    const cached = screenStateCacheRef.current[key];
    if (!cached) return defaults;
    return { ...defaults, ...cached };
  }, []);

  const setScreenState = useCallback(<T extends Record<string, any>>(key: string, patch: Partial<T>) => {
    screenStateCacheRef.current[key] = {
      ...(screenStateCacheRef.current[key] || {}),
      ...patch,
    };
  }, []);

  const getActiveAuthToken = (): string | null => {
    try {
      const saved = localStorage.getItem('ccs_auth_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.token) return parsed.token;
      }
    } catch {}
    return currentUser?.token || null;
  };

  const uploadSchoolLogo = async (dataUrl: string): Promise<{ success: boolean; message: string }> => {
    const token = getActiveAuthToken();
    if (!token) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'লোগো পরিবর্তনের জন্য প্রধান শিক্ষক হিসেবে লগইন করুন।'
            : 'Please login as Headteacher to change the school logo.',
      };
    }
    try {
      const data = await apiRequest('/api/school/logo', {
        method: 'PUT',
        language,
        token,
        body: { logoData: dataUrl },
      });
      setCustomLogoUrl(data.logoData || dataUrl);
      return {
        success: true,
        message:
          data.message ||
          (language === 'bn'
            ? 'অফিসিয়াল স্কুল লোগো সফলভাবে আপডেট হয়েছে!'
            : 'Official school logo updated across the application!'),
      };
    } catch (err: any) {
      return {
        success: false,
        message:
          err?.message ||
          (language === 'bn'
            ? 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে। পূর্বের লোগো অপরিবর্তিত রয়েছে।'
            : 'Server connection failed. Existing logo remains preserved.'),
      };
    }
  };

  const resetSchoolLogo = async (): Promise<{ success: boolean; message: string }> => {
    const token = getActiveAuthToken();
    if (!token) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'লোগো রিসেট করার জন্য প্রধান শিক্ষক হিসেবে লগইন করুন।'
            : 'Please login as Headteacher to reset the school logo.',
      };
    }
    try {
      const data = await apiRequest('/api/school/logo', {
        method: 'DELETE',
        language,
        token,
      });
      setCustomLogoUrl(null);
      return {
        success: true,
        message:
          data.message ||
          (language === 'bn' ? 'অফিসিয়াল ডিফল্ট লোগো পুনরুদ্ধার করা হয়েছে।' : 'Restored official default logo.'),
      };
    } catch (err: any) {
      return {
        success: false,
        message:
          err?.message ||
          (language === 'bn' ? 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' : 'Server connection failed.'),
      };
    }
  };

  const uploadDashboardImage = async (
    slot: 0 | 1 | 2,
    imageData: string,
    captionBn?: string,
    captionEn?: string
  ): Promise<{ success: boolean; message: string }> => {
    const token = getActiveAuthToken();
    if (!token) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'ছবি আপলোডের জন্য প্রধান শিক্ষক হিসেবে লগইন করুন।'
            : 'Please login as Headteacher to upload dashboard images.',
      };
    }
    try {
      const data = await apiRequest(`/api/school/dashboard-images/${slot}`, {
        method: 'PUT',
        language,
        token,
        body: { imageData, captionBn, captionEn },
      });
      if (Array.isArray(data.dashboardImages)) {
        const normalized = [0, 1, 2].map((i) => data.dashboardImages[i] || null);
        setDashboardImagesState(normalized);
        try {
          localStorage.setItem('ccs_dashboard_images', JSON.stringify(normalized));
        } catch {}
      }
      return {
        success: true,
        message:
          data.message ||
          (language === 'bn' ? 'ড্যাশবোর্ড ছবি সফলভাবে সংরক্ষিত হয়েছে!' : 'Dashboard image saved successfully!'),
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || (language === 'bn' ? 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' : 'Server connection failed.'),
      };
    }
  };

  const removeDashboardImage = async (slot: 0 | 1 | 2): Promise<{ success: boolean; message: string }> => {
    const token = getActiveAuthToken();
    if (!token) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'ছবি অপসারণের জন্য প্রধান শিক্ষক হিসেবে লগইন করুন।'
            : 'Please login as Headteacher to remove dashboard images.',
      };
    }
    try {
      const data = await apiRequest(`/api/school/dashboard-images/${slot}`, {
        method: 'DELETE',
        language,
        token,
      });
      if (Array.isArray(data.dashboardImages)) {
        const normalized = [0, 1, 2].map((i) => data.dashboardImages[i] || null);
        setDashboardImagesState(normalized);
        try {
          localStorage.setItem('ccs_dashboard_images', JSON.stringify(normalized));
        } catch {}
      }
      return {
        success: true,
        message:
          data.message ||
          (language === 'bn' ? 'ড্যাশবোর্ড ছবি অপসারণ করা হয়েছে।' : 'Dashboard image removed successfully.'),
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || (language === 'bn' ? 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' : 'Server connection failed.'),
      };
    }
  };

  // Backward-compatible migration check from legacy "ccs-data" key
  const getLegacyData = () => {
    try {
      const legacyRaw = localStorage.getItem('ccs-data');
      if (legacyRaw) {
        return JSON.parse(legacyRaw);
      }
    } catch {
      // ignore
    }
    return null;
  };
  const legacyData = getLegacyData();

  // Central Shared School Profile (Single Source of Truth)
  const [schoolInfo, setSchoolInfo] = useState<SchoolProfile>(() => {
    const parsed = readMirrorJson<Partial<SchoolProfile> | null>(
      MIRROR_KEYS.schoolProfile,
      [`${LOCAL_STORAGE_KEY}_school_profile`, 'ccs_school_profile'],
      legacyData?.schoolInfo || null
    );
    if (parsed && typeof parsed === 'object') {
      return {
        ...INITIAL_SCHOOL_INFO,
        ...parsed,
        approvedPosts:
          Array.isArray(parsed.approvedPosts) && parsed.approvedPosts.length > 0
            ? parsed.approvedPosts
            : INITIAL_SCHOOL_INFO.approvedPosts,
      };
    }
    return INITIAL_SCHOOL_INFO;
  });

  const DEFAULT_HEADTEACHER_PROFILE: HeadteacherProfile = {
    userId: 'ht-sohel-rana',
    teacherId: 't-1',
    nameBangla: schoolInfo.headteacherNameBangla || 'মোঃ সোহেল রানা',
    nameEnglish: schoolInfo.headteacherNameEnglish || 'Md. Sohel Rana',
    designationBangla: 'প্রধান শিক্ষক',
    designationEnglish: 'Headteacher',
    mobile: '01324221733',
    email: 'councilcollegiateschool2024@gmail.com',
    institutionBangla: schoolInfo.nameBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ',
    institutionEnglish: schoolInfo.nameEnglish || 'Council Collegiate School and College',
    joiningDate: '2024-01-01',
    qualification: '',
    bio: 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ-এর প্রধান শিক্ষক। মানসম্মত পাঠদান এবং আধুনিক শিক্ষাব্যবস্থা প্রবর্তনে নিবেদিতপ্রাণ।',
    photoUrl: null,
  };

  const [headteacherProfile, setHeadteacherProfile] = useState<HeadteacherProfile>(() => {
    const parsed = readMirrorJson<Partial<HeadteacherProfile> | null>(
      MIRROR_KEYS.headteacherProfile,
      [`${LOCAL_STORAGE_KEY}_headteacher_profile`],
      null
    );
    if (!parsed) return DEFAULT_HEADTEACHER_PROFILE;
    const isUntouchedSeed =
      parsed.qualification === 'M.Sc (Physics), B.Ed (1st Class)' &&
      (!parsed.updatedBy || parsed.updatedBy === 'System');
    return {
      ...DEFAULT_HEADTEACHER_PROFILE,
      ...parsed,
      ...(isUntouchedSeed ? { qualification: '' } : {}),
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_headteacher_profile`, JSON.stringify(headteacherProfile));
      writeMirrorSyncAndIdb(MIRROR_KEYS.headteacherProfile, headteacherProfile);
    } catch {}
  }, [headteacherProfile]);

  const refreshHeadteacherProfile = useCallback(async () => {
    try {
      const res = await headteacherProfileService.getProfile(language);
      if (res?.success && res.profile) {
        setHeadteacherProfile((prev) => ({ ...prev, ...res.profile }));
        if (res.profile.photoUrl) {
          setTeacherPhotos((prev) => ({ ...prev, 't-1': res.profile.photoUrl }));
          setTeachers((prev) =>
            prev.map((t) => (t.id === 't-1' ? { ...t, photoUrl: res.profile.photoUrl } : t))
          );
        }
        if (res.profile.nameBangla || res.profile.nameEnglish || res.profile.signatureUrl !== undefined) {
          setSchoolInfo((prev) => ({
            ...prev,
            headteacherNameBangla: res.profile.nameBangla || prev.headteacherNameBangla,
            headteacherNameEnglish: res.profile.nameEnglish || prev.headteacherNameEnglish,
            ...(res.profile.signatureUrl !== undefined
              ? { headteacherSignatureUrl: res.profile.signatureUrl || undefined }
              : {}),
          }));
        }
      }
    } catch {
      // keep local cached profile
    }
  }, [language]);

  const updateHeadteacherProfileDirect = useCallback(
    async (updates: Partial<HeadteacherProfile>): Promise<{ success: boolean; message: string }> => {
      if (currentRole !== 'admin') {
        return {
          success: false,
          message:
            language === 'bn'
              ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন সরাসরি প্রধান শিক্ষকের প্রোফাইল সংরক্ষণ করতে পারবেন।'
              : 'Unauthorized: Only Admin can update the Headteacher profile directly.',
        };
      }
      const token = getActiveAuthToken();
      if (!token) {
        return {
          success: false,
          message: language === 'bn' ? 'প্রমাণীকরণ টোকেন পাওয়া যায়নি।' : 'Authentication token missing.',
        };
      }
      try {
        const res = await headteacherProfileService.updateProfile(updates, token, language);
        if (!res?.success) {
          return {
            success: false,
            message: language === 'bn' ? 'প্রোফাইল সংরক্ষণ ব্যর্থ হয়েছে।' : 'Failed to save profile.',
          };
        }
        const saved = res.profile || updates;
        setHeadteacherProfile((prev) => ({ ...prev, ...saved }));
        setTeachers((prev) =>
          prev.map((t) =>
            t.id === 't-1'
              ? {
                  ...t,
                  ...(saved.nameBangla !== undefined ? { nameBangla: saved.nameBangla } : {}),
                  ...(saved.nameEnglish !== undefined ? { nameEnglish: saved.nameEnglish } : {}),
                  ...(saved.email !== undefined ? { email: saved.email } : {}),
                  ...(saved.joiningDate !== undefined ? { joiningDate: saved.joiningDate } : {}),
                  ...(saved.qualification !== undefined
                    ? { qualification: saved.qualification, qualifications: saved.qualification }
                    : {}),
                  ...(saved.bio !== undefined ? { publicBio: saved.bio } : {}),
                }
              : t
          )
        );
        if (saved.nameBangla || saved.nameEnglish) {
          setSchoolInfo((prev) => ({
            ...prev,
            headteacherNameBangla: saved.nameBangla || prev.headteacherNameBangla,
            headteacherNameEnglish: saved.nameEnglish || prev.headteacherNameEnglish,
          }));
        }
        return {
          success: true,
          message:
            res.message ||
            (language === 'bn'
              ? 'প্রধান শিক্ষকের প্রোফাইল তথ্য সফলভাবে সংরক্ষিত হয়েছে!'
              : 'Headteacher profile updated successfully!'),
        };
      } catch (err: any) {
        return {
          success: false,
          message:
            err?.message ||
            (language === 'bn' ? 'প্রোফাইল সংরক্ষণ ব্যর্থ হয়েছে।' : 'Failed to update profile.'),
        };
      }
    },
    [currentRole, language]
  );

  const uploadHeadteacherPhoto = async (photoData: string): Promise<{ success: boolean; message: string }> => {
    const token = getActiveAuthToken();
    if (!token) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'ছবি পরিবর্তনের জন্য অনুগ্রহ করে প্রথমে লগইন করুন।'
            : 'Please login first to update the Headteacher photo.',
      };
    }
    try {
      const res = await headteacherProfileService.uploadPhoto(photoData, token, language);
      if (res?.success) {
        const nextUrl = res.profile?.photoUrl || res.photoUrl || photoData;
        setHeadteacherProfile((prev) => ({ ...prev, ...(res.profile || {}), photoUrl: nextUrl }));
        setTeacherPhotos((prev) => ({ ...prev, 't-1': nextUrl }));
        setTeachers((prev) => prev.map((t) => (t.id === 't-1' ? { ...t, photoUrl: nextUrl } : t)));
        addAudit('Headteacher Photo Updated', 'settings', 'Updated Headteacher profile photo across system.');
        return {
          success: true,
          message:
            res.message ||
            (language === 'bn'
              ? 'প্রধান শিক্ষকের প্রোফাইল ছবি সফলভাবে আপডেট করা হয়েছে!'
              : 'Headteacher profile photo updated successfully!'),
        };
      }
      return {
        success: false,
        message: language === 'bn' ? 'ছবি আপডেট ব্যর্থ হয়েছে।' : 'Failed to update photo.',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || (language === 'bn' ? 'ছবি আপডেট করতে সমস্যা হয়েছে।' : 'Failed to upload photo.'),
      };
    }
  };

  const deleteHeadteacherPhoto = async (): Promise<{ success: boolean; message: string }> => {
    const token = getActiveAuthToken();
    if (!token) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'ছবি অপসারণের জন্য অনুগ্রহ করে প্রথমে লগইন করুন।'
            : 'Please login first to remove the Headteacher photo.',
      };
    }
    try {
      const res = await headteacherProfileService.deletePhoto(token, language);
      setHeadteacherProfile((prev) => ({ ...prev, ...(res?.profile || {}), photoUrl: null }));
      setTeacherPhotos((prev) => {
        const next = { ...prev };
        delete next['t-1'];
        return next;
      });
      setTeachers((prev) => prev.map((t) => (t.id === 't-1' ? { ...t, photoUrl: '' } : t)));
      addAudit('Headteacher Photo Removed', 'settings', 'Removed Headteacher photo; restored default icon.');
      return {
        success: true,
        message:
          res?.message ||
          (language === 'bn'
            ? 'প্রধান শিক্ষকের ছবি সরানো হয়েছে এবং ডিফল্ট আইকন সক্রিয় করা হয়েছে।'
            : 'Headteacher photo removed and default icon restored.'),
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || (language === 'bn' ? 'ছবি সরাতে সমস্যা হয়েছে।' : 'Failed to remove photo.'),
      };
    }
  };

  const uploadHeadteacherSignature = async (signatureData: string): Promise<{ success: boolean; message: string }> => {
    const token = getActiveAuthToken();
    if (!token) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'স্বাক্ষর আপলোড করতে অনুগ্রহ করে প্রথমে লগইন করুন।'
            : 'Please login first to upload the Headteacher signature.',
      };
    }
    try {
      const res = await headteacherProfileService.uploadSignature(signatureData, token, language);
      if (res?.success) {
        const nextSig = res.signatureUrl || res.profile?.signatureUrl || signatureData;
        setHeadteacherProfile((prev) => ({ ...prev, ...(res.profile || {}), signatureUrl: nextSig }));
        setSchoolInfo((prev) => ({ ...prev, headteacherSignatureUrl: nextSig }));
        addAudit('Headteacher Digital Signature Updated', 'settings', 'Updated Headteacher digital signature for documents.');
        return {
          success: true,
          message:
            res.message ||
            (language === 'bn'
              ? 'প্রধান শিক্ষকের ডিজিটাল স্বাক্ষর সফলভাবে সংরক্ষিত হয়েছে!'
              : 'Headteacher digital signature saved successfully!'),
        };
      }
      return {
        success: false,
        message: language === 'bn' ? 'স্বাক্ষর আপডেট ব্যর্থ হয়েছে।' : 'Failed to save signature.',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || (language === 'bn' ? 'স্বাক্ষর আপলোড করতে সমস্যা হয়েছে।' : 'Failed to upload signature.'),
      };
    }
  };

  const deleteHeadteacherSignature = async (): Promise<{ success: boolean; message: string }> => {
    const token = getActiveAuthToken();
    if (!token) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'স্বাক্ষর মুছতে অনুগ্রহ করে প্রথমে লগইন করুন।'
            : 'Please login first to delete the Headteacher signature.',
      };
    }
    try {
      const res = await headteacherProfileService.deleteSignature(token, language);
      setHeadteacherProfile((prev) => ({ ...prev, ...(res?.profile || {}), signatureUrl: null }));
      setSchoolInfo((prev) => ({ ...prev, headteacherSignatureUrl: undefined }));
      addAudit('Headteacher Digital Signature Removed', 'settings', 'Removed Headteacher digital signature.');
      return {
        success: true,
        message:
          res?.message ||
          (language === 'bn'
            ? 'প্রধান শিক্ষকের ডিজিটাল স্বাক্ষর সরানো হয়েছে।'
            : 'Headteacher digital signature removed.'),
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || (language === 'bn' ? 'স্বাক্ষর সরাতে সমস্যা হয়েছে।' : 'Failed to remove signature.'),
      };
    }
  };

  // Database States (strictly gated so logged-out state never exposes private records,
  // while reading from fixed, version-independent persistent mirror keys when authenticated)
  const [students, setStudents] = useState<Student[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<Student[]>(
      MIRROR_KEYS.students,
      [`${LOCAL_STORAGE_KEY}_students`, 'ccs_school_management_state_v1_students'],
      Array.isArray(legacyData?.students) ? legacyData.students : []
    );
    return Array.isArray(list) ? list : [];
  });

  const [teachers, setTeachers] = useState<Teacher[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<Teacher[]>(
      MIRROR_KEYS.teachers,
      [`${LOCAL_STORAGE_KEY}_teachers`, 'ccs_school_management_state_v1_teachers'],
      Array.isArray(legacyData?.teachers) ? legacyData.teachers : []
    );
    return Array.isArray(list)
      ? list.map((t) => ({
          ...t,
          photoUrl: t.photoUrl && String(t.photoUrl).includes('images.unsplash.com') ? '' : t.photoUrl,
        }))
      : [];
  });

  const [subjects, setSubjects] = useState<SubjectConfig[]>(() => {
    const list = readMirrorJson<SubjectConfig[]>(
      MIRROR_KEYS.subjects,
      [`${LOCAL_STORAGE_KEY}_subjects`, 'ccs_school_management_state_v1_subjects'],
      Array.isArray(legacyData?.subjects) ? legacyData.subjects : INITIAL_SUBJECTS
    );
    return Array.isArray(list) && list.length > 0 ? list : INITIAL_SUBJECTS;
  });

  const [academicYears, setAcademicYears] = useState<string[]>(['2024', '2025', '2026', '2027']);
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>(() => {
    return localStorage.getItem(`${LOCAL_STORAGE_KEY}_selected_academic_year`) || '2026';
  });
  const [classSubjectExamConfigs, setClassSubjectExamConfigs] = useState<Record<string, SubjectConfig[]>>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_class_subject_exam_configs`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [subjectChangeHistory, setSubjectChangeHistory] = useState<SubjectChangeHistoryRecord[]>([]);
  const [notificationSettings, setNotificationSettings] = useState<{
    showUnreadBadge: boolean;
    highlightUrgentNotices: boolean;
    guardianPortalAlerts: boolean;
    attendanceCutoffAlerts: boolean;
  }>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_notification_settings`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      showUnreadBadge: true,
      highlightUrgentNotices: true,
      guardianPortalAlerts: true,
      attendanceCutoffAlerts: true,
    };
  });

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_selected_academic_year`, selectedAcademicYear);
  }, [selectedAcademicYear]);

  useEffect(() => {
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_class_subject_exam_configs`, JSON.stringify(classSubjectExamConfigs));
    } catch {}
  }, [classSubjectExamConfigs]);

  useEffect(() => {
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_notification_settings`, JSON.stringify(notificationSettings));
    } catch {}
  }, [notificationSettings]);

  const updateNotificationSettings = (patch: Partial<typeof notificationSettings>) => {
    setNotificationSettings((prev) => ({ ...prev, ...patch }));
  };

  const [exams, setExams] = useState<Exam[]>(() => {
    const list = readMirrorJson<Exam[]>(
      MIRROR_KEYS.exams,
      [`${LOCAL_STORAGE_KEY}_exams`, 'ccs_school_management_state_v1_exams'],
      INITIAL_EXAMS
    );
    return Array.isArray(list) && list.length > 0 ? list : INITIAL_EXAMS;
  });

  const [results, setResults] = useState<StudentResult[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<StudentResult[]>(
      MIRROR_KEYS.results,
      [`${LOCAL_STORAGE_KEY}_results`, 'ccs_school_management_state_v1_results'],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [studentAttendance, setStudentAttendance] = useState<StudentAttendanceRecord[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const initial = readMirrorJson<StudentAttendanceRecord[]>(
      MIRROR_KEYS.studentAttendance,
      [`${LOCAL_STORAGE_KEY}_student_attendance`, 'ccs_school_management_state_v1_student_attendance'],
      []
    );
    return dedupeRecordsByCompositeKey(Array.isArray(initial) ? initial : [], 'studentId');
  });

  const [teacherAttendance, setTeacherAttendance] = useState<TeacherAttendanceRecord[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const initial = readMirrorJson<TeacherAttendanceRecord[]>(
      MIRROR_KEYS.teacherAttendance,
      [`${LOCAL_STORAGE_KEY}_teacher_attendance`, 'ccs_school_management_state_v1_teacher_attendance'],
      []
    );
    return dedupeRecordsByCompositeKey(Array.isArray(initial) ? initial : [], 'teacherId');
  });

  const [staffAttendance, setStaffAttendance] = useState<StaffAttendanceRecord[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const parsed = readMirrorJson<StaffAttendanceRecord[]>(
      MIRROR_KEYS.staffAttendance,
      [`${LOCAL_STORAGE_KEY}_staff_attendance`],
      []
    );
    return Array.isArray(parsed) ? dedupeRecordsByCompositeKey(parsed, 'staffId') : [];
  });

  const [feeReceipts, setFeeReceipts] = useState<FeeReceipt[]>(() => {
    try {
      if (localStorage.getItem('ccs_explicit_logout') === '1') return [];
      const sess = JSON.parse(localStorage.getItem('ccs_auth_session') || 'null');
      const role = sess?.token && sess.token !== 'session-ht-default' ? sess?.role : null;
      if (role !== 'headteacher' && role !== 'guardian' && role !== 'student') return [];
      const list = readMirrorJson<FeeReceipt[]>(
        MIRROR_KEYS.feeReceipts,
        [`${LOCAL_STORAGE_KEY}_fee_receipts`],
        []
      );
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  });

  const [salaryPayments, setSalaryPayments] = useState<TeacherSalaryPayment[]>(() => {
    try {
      if (localStorage.getItem('ccs_explicit_logout') === '1') return [];
      const sess = JSON.parse(localStorage.getItem('ccs_auth_session') || 'null');
      const role = sess?.token && sess.token !== 'session-ht-default' ? sess?.role : null;
      if (role !== 'headteacher') return [];
      const list = readMirrorJson<TeacherSalaryPayment[]>(
        MIRROR_KEYS.salaryPayments,
        [`${LOCAL_STORAGE_KEY}_salary_payments`],
        []
      );
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  });

  // Schedule State - preserves user-saved school timings across reloads & updates
  const [schedule, setSchedule] = useState<SchoolSchedule>(() => {
    const parsed = readMirrorJson<Partial<SchoolSchedule> | null>(
      MIRROR_KEYS.schedule,
      [`${LOCAL_STORAGE_KEY}_schedule`, 'ccs_school_management_state_v1_schedule'],
      null
    );
    if (parsed && typeof parsed === 'object') {
      const hasUserUpdate = Boolean(parsed.updatedAt || parsed.updatedBy);
      const needsLegacyMigration =
        !hasUserUpdate &&
        (!parsed.studentAttendanceDeadline ||
          (Array.isArray(parsed.weeklyHolidays) && parsed.weeklyHolidays.includes('Saturday') && parsed.openingTime === '09:00'));

      if (needsLegacyMigration) {
        const sanitized: SchoolSchedule = {
          ...INITIAL_SCHEDULE,
          ...parsed,
          openingTime: parsed.openingTime || '08:00',
          studentLateCutoff: parsed.studentLateCutoff || '08:10',
          teacherLateCutoff: parsed.teacherLateCutoff || '08:10',
          studentAttendanceDeadline: parsed.studentAttendanceDeadline || '08:30',
          teacherAttendanceDeadline: parsed.teacherAttendanceDeadline || '08:30',
          closingTime: parsed.closingTime || '15:00',
          teacherClosingTime: parsed.teacherClosingTime || parsed.closingTime || '15:00',
          weeklyHolidays: Array.isArray(parsed.weeklyHolidays) && parsed.weeklyHolidays.length > 0 ? parsed.weeklyHolidays : ['Friday'],
          timeZone: parsed.timeZone || 'Asia/Dhaka',
        };
        localStorage.setItem(`${LOCAL_STORAGE_KEY}_schedule`, JSON.stringify(sanitized));
        writeMirrorSyncAndIdb(MIRROR_KEYS.schedule, sanitized);
        return sanitized;
      }
      return {
        ...INITIAL_SCHEDULE,
        ...parsed,
        openingTime: parsed.openingTime || INITIAL_SCHEDULE.openingTime,
        closingTime: parsed.closingTime || INITIAL_SCHEDULE.closingTime,
        teacherOpeningTime: parsed.teacherOpeningTime || parsed.openingTime || INITIAL_SCHEDULE.teacherOpeningTime || '08:00',
        teacherClosingTime: parsed.teacherClosingTime || parsed.closingTime || INITIAL_SCHEDULE.closingTime || '15:00',
        studentAttendanceDeadline: parsed.studentAttendanceDeadline || '08:30',
        teacherAttendanceDeadline: parsed.teacherAttendanceDeadline || '08:30',
        weeklyHolidays: Array.isArray(parsed.weeklyHolidays) && parsed.weeklyHolidays.length > 0 ? parsed.weeklyHolidays : ['Friday'],
        timeZone: parsed.timeZone || 'Asia/Dhaka',
      };
    }
    return INITIAL_SCHEDULE;
  });

  const [notices, setNotices] = useState<Notice[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<Notice[]>(
      MIRROR_KEYS.notices,
      [`${LOCAL_STORAGE_KEY}_notices`],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [deletedNoticeIds, setDeletedNoticeIds] = useState<string[]>(() => {
    const list = readMirrorJson<string[]>(
      MIRROR_KEYS.deletedNoticeIds,
      ['ccs_deleted_notice_ids_v1'],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [noticeReadMap, setNoticeReadMap] = useState<Record<string, Record<string, string>>>(() => {
    const map = readMirrorJson<Record<string, Record<string, string>>>(
      MIRROR_KEYS.noticeReadMap,
      ['ccs_notice_read_status_v1'],
      {}
    );
    return map && typeof map === 'object' ? map : {};
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<AuditLog[]>(
      MIRROR_KEYS.auditLogs,
      [`${LOCAL_STORAGE_KEY}_audit_logs`],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [admissionApplications, setAdmissionApplications] = useState<AdmissionApplication[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<AdmissionApplication[]>(
      MIRROR_KEYS.admissionApplications,
      [`${LOCAL_STORAGE_KEY}_admission_applications`],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [classRoutines, setClassRoutines] = useState<ClassRoutineItem[]>(() => {
    const list = readMirrorJson<ClassRoutineItem[]>(
      MIRROR_KEYS.classRoutines,
      [`${LOCAL_STORAGE_KEY}_class_routines`],
      INITIAL_CLASS_ROUTINES
    );
    return Array.isArray(list) ? list : INITIAL_CLASS_ROUTINES;
  });

  const [examRoutines, setExamRoutines] = useState<ExamRoutineItem[]>(() => {
    const list = readMirrorJson<ExamRoutineItem[]>(
      MIRROR_KEYS.examRoutines,
      [`${LOCAL_STORAGE_KEY}_exam_routines`],
      INITIAL_EXAM_ROUTINES
    );
    return Array.isArray(list) ? list : INITIAL_EXAM_ROUTINES;
  });

  const [examRoutineConfigs, setExamRoutineConfigs] = useState<ExamRoutineMasterConfig[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<ExamRoutineMasterConfig[]>(
      MIRROR_KEYS.examRoutineConfigs,
      [],
      []
    );
    return Array.isArray(list) ? list : [];
  });
  const [routineAuditLogs, setRoutineAuditLogs] = useState<AuditLog[]>([]);

  const [financeTransactions, setFinanceTransactions] = useState<SchoolFinanceTransaction[]>(() => {
    try {
      if (localStorage.getItem('ccs_explicit_logout') === '1') return [];
      const sess = JSON.parse(localStorage.getItem('ccs_auth_session') || 'null');
      const role = sess?.token && sess.token !== 'session-ht-default' ? sess?.role : null;
      if (role !== 'headteacher') return [];
      const list = readMirrorJson<SchoolFinanceTransaction[]>(
        MIRROR_KEYS.financeTransactions,
        [`${LOCAL_STORAGE_KEY}_finance_transactions`],
        []
      );
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  });

  const [certificates, setCertificates] = useState<OfficialCertificate[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<OfficialCertificate[]>(
      MIRROR_KEYS.certificates,
      [`${LOCAL_STORAGE_KEY}_certificates`],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [feeWaivers, setFeeWaivers] = useState<FeeWaiver[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<FeeWaiver[]>(
      MIRROR_KEYS.feeWaivers,
      [`${LOCAL_STORAGE_KEY}_fee_waivers`],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [tabulationSettings, setTabulationSettings] = useState<Record<string, TabulationPrivacySettings>>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_tabulation_settings`);
    return saved ? JSON.parse(saved) : {};
  });

  const [guardianUser, setGuardianUserState] = useState<{ mobile: string; name: string } | null>(() => {
    if (!hasCandidateAuthSession()) return null;
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_guardian_user`);
    return saved ? JSON.parse(saved) : null;
  });

  const setGuardianUser = (user: { mobile: string; name: string } | null) => {
    setGuardianUserState(user);
    if (user) {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_guardian_user`, JSON.stringify(user));
    } else {
      localStorage.removeItem(`${LOCAL_STORAGE_KEY}_guardian_user`);
    }
  };

  const [backupSessionToken, setBackupSessionTokenState] = useState<string | null>(() => {
    return sessionStorage.getItem('ccs_backup_session_token');
  });

  const setBackupSessionToken = (token: string | null) => {
    setBackupSessionTokenState(token);
    if (token) {
      sessionStorage.setItem('ccs_backup_session_token', token);
    } else {
      sessionStorage.removeItem('ccs_backup_session_token');
    }
  };

  // Real Auth Session State (no unauthenticated default Headteacher bypass)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    if (localStorage.getItem('ccs_explicit_logout') === '1') {
      return null;
    }
    const saved = localStorage.getItem('ccs_auth_session');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed?.token && parsed.token !== 'session-ht-default') {
          return parsed;
        }
      } catch {
        // ignore invalid json
      }
    }
    return null;
  });

  const isAuthenticated = currentUser !== null;

  const [leaveApplications, setLeaveApplications] = useState<LeaveApplication[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const parsed = readMirrorJson<LeaveApplication[]>(
      MIRROR_KEYS.leaveApplications,
      [`${LOCAL_STORAGE_KEY}_leave_applications`],
      []
    );
    return Array.isArray(parsed) ? parsed : [];
  });

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.token || (leaveApplications.length === 0 && !hasHydratedServerRef.current)) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_leave_applications`, JSON.stringify(leaveApplications));
    writeMirrorSyncAndIdb(MIRROR_KEYS.leaveApplications, leaveApplications);
  }, [leaveApplications, isAuthenticated, currentUser?.token]);

  const [guardianLinkRequests, setGuardianLinkRequests] = useState<GuardianLinkRequest[]>([]);

  const [teacherAccounts, setTeacherAccounts] = useState<
    Array<{
      id: string;
      teacherId: string;
      name: string;
      mobile: string;
      isActive: boolean;
      permissions: string[];
      createdAt: string;
    }>
  >(() => {
    if (!hasCandidateAuthSession()) return [];
    const parsed = readMirrorJson<any[]>(
      MIRROR_KEYS.teacherAccounts,
      [`${LOCAL_STORAGE_KEY}_teacher_accounts`],
      []
    );
    return Array.isArray(parsed) ? parsed : [];
  });

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.token || (teacherAccounts.length === 0 && !hasHydratedServerRef.current)) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_teacher_accounts`, JSON.stringify(teacherAccounts));
    writeMirrorSyncAndIdb(MIRROR_KEYS.teacherAccounts, teacherAccounts);
  }, [teacherAccounts, isAuthenticated, currentUser?.token]);

  const clearSessionToLogin = useCallback((expired: boolean) => {
    hasHydratedServerRef.current = false;
    hasHydratedIdbRef.current = false;
    autoMergeInFlightRef.current = false;
    lastAutoMergedKeyRef.current = '';
    localStorage.removeItem('ccs_auth_session');
    localStorage.removeItem(`${LOCAL_STORAGE_KEY}_guardian_user`);
    sessionStorage.removeItem('ccs_backup_session_token');
    setCurrentUser(null);
    setGuardianUserState(null);
    setBackupSessionTokenState(null);
    setCurrentRole('guardian');
    setStudents([]);
    setTeachers([]);
    setResults([]);
    setStudentAttendance([]);
    setTeacherAttendance([]);
    setStaffAttendance([]);
    setFeeReceipts([]);
    setFinanceTransactions([]);
    setSalaryPayments([]);
    setCertificates([]);
    setFeeWaivers([]);
    setAdmissionApplications([]);
    setAuditLogs([]);
    setManagedDocuments([]);
    setPendingProfileSubmissions([]);
    setProfileNotifications([]);
    setPendingRegistrations([]);
    setGuardianProfiles([]);
    setGuardianAccountsList([]);
    setStaffMembers([]);
    setNotices([]);
    setLeaveApplications([]);
    setGuardianLinkRequests([]);
    setDeletedAccounts([]);
    setInAppNotifications([]);
    setServerDashboardSummary(null);
    setServerAccountSummary(null);
    setAdminAccountInfo(null);
    setAttendanceSyncMeta({ lastSyncedAt: null, syncing: false, error: null });
    if (expired) {
      setAuthSessionNotice('SESSION_EXPIRED');
    }
    setLastAuthTransition({
      type: 'logout',
      role: 'guardian',
      nonce: Date.now(),
    });
  }, []);

  const loginUser = (user: AuthUser, token?: string) => {
    const sessionUser: AuthUser = {
      ...user,
      token: token || user.token,
    };
    localStorage.removeItem('ccs_explicit_logout');
    setAuthSessionNotice(null);
    setCurrentUser(sessionUser);
    setCurrentRole(user.role);
    setAttendanceSyncMeta((prev) => ({ ...prev, error: null }));
    if (user.role === 'teacher' || user.role === 'assistant_headteacher') {
      const cleanMobile = (user.mobile || '').replace(/[^0-9]/g, '');
      const matched = teachers.find(
        (tch) =>
          tch.id === user.userId ||
          (cleanMobile && tch.mobile.replace(/[^0-9]/g, '') === cleanMobile)
      );
      setActiveTeacherId(matched?.id || user.userId);
    }
    localStorage.setItem('ccs_auth_session', JSON.stringify(sessionUser));
    if (user.role === 'guardian') {
      setGuardianUserState({ mobile: user.mobile, name: user.name });
    }
    setLastAuthTransition({
      type: 'login',
      role: user.role,
      userId: user.userId,
      nonce: Date.now(),
    });
  };

  const logoutUser = async () => {
    const token = currentUser?.token;
    try {
      if (token && token !== 'session-ht-default') {
        await authService.logout(token, language);
      }
    } catch (e) {
      console.warn('Logout network notice:', e);
    }
    localStorage.setItem('ccs_explicit_logout', '1');
    setAuthSessionNotice(null);
    clearSessionToLogin(false);
  };

  const refreshCurrentUserSession = async () => {
    const activeToken = getActiveAuthToken();
    if (!activeToken || activeToken === 'session-ht-default') {
      setIsAuthChecking(false);
      return;
    }
    try {
      const data = await authService.getMe(activeToken, language);
      if (data?.user) {
        const merged: AuthUser = {
          ...(currentUser || data.user),
          ...data.user,
          token: activeToken,
        };
        setCurrentUser(merged);
        setCurrentRole(merged.role);
        localStorage.setItem('ccs_auth_session', JSON.stringify(merged));
      }
    } catch (err: any) {
      if (err?.status === 401) {
        clearSessionToLogin(true);
      }
    } finally {
      setIsAuthChecking(false);
    }
  };

  // Verify persisted session token cleanly on startup to discard stale tokens before loading dashboard
  useEffect(() => {
    const savedToken = getActiveAuthToken();
    if (savedToken && savedToken !== 'session-ht-default') {
      refreshCurrentUserSession().catch(() => {
        setIsAuthChecking(false);
      });
    } else {
      setIsAuthChecking(false);
    }
  }, []);

  // Listen for global 401 session expiry from apiRequest across the app
  useEffect(() => {
    const handleSessionExpired = () => {
      if (currentUser !== null || getActiveAuthToken()) {
        clearSessionToLogin(true);
      }
    };
    window.addEventListener('ccs-session-expired', handleSessionExpired);
    return () => window.removeEventListener('ccs-session-expired', handleSessionExpired);
  }, [currentUser, clearSessionToLogin]);

  const toggleTeacherAccountStatus = async (accountId: string) => {
    const target = teacherAccounts.find((a) => a.id === accountId);
    if (!target) return { success: false, message: language === 'bn' ? 'অ্যাকাউন্ট পাওয়া যায়নি।' : 'Account not found.' };
    const nextStatus = !target.isActive;

    setTeacherAccounts((prev) =>
      prev.map((a) => (a.id === accountId ? { ...a, isActive: nextStatus } : a))
    );
    setTeachers((prev) =>
      prev.map((t) =>
        t.id === target.teacherId
          ? { ...t, isSubAccountDisabled: !nextStatus, status: nextStatus ? 'active' : 'inactive' }
          : t
      )
    );

    try {
      if (currentUser?.token) {
        await apiRequest(`/api/teachers/accounts/${accountId}/toggle-status`, {
          method: 'POST',
          token: currentUser.token,
        });
      }
      refreshDashboardSummary();
    } catch (e) {
      console.warn('Backend toggle account call error:', e);
    }

    return {
      success: true,
      message:
        language === 'bn'
          ? `শিক্ষক অ্যাকাউন্ট সফলভাবে ${nextStatus ? 'সক্রিয়' : 'নিষ্ক্রিয়'} করা হয়েছে।`
          : `Teacher account ${nextStatus ? 'activated' : 'deactivated'} successfully.`,
      isActive: nextStatus,
    };
  };

  const canPersist = (arr: any[]) =>
    isAuthenticated && Boolean(currentUser?.token) && (arr.length > 0 || hasHydratedServerRef.current);

  useEffect(() => {
    if (!canPersist(certificates)) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_certificates`, JSON.stringify(certificates));
    writeMirrorSyncAndIdb(MIRROR_KEYS.certificates, certificates);
  }, [certificates, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(feeWaivers)) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_fee_waivers`, JSON.stringify(feeWaivers));
    writeMirrorSyncAndIdb(MIRROR_KEYS.feeWaivers, feeWaivers);
  }, [feeWaivers, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.token) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_tabulation_settings`, JSON.stringify(tabulationSettings));
  }, [tabulationSettings, isAuthenticated, currentUser?.token]);

  // Real-time dual-layer sync to BOTH fixed localStorage & IndexedDB (strictly authenticated)
  useEffect(() => {
    if (!canPersist(students)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_students`, JSON.stringify(students));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.students, students);
  }, [students, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(teachers)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_teachers`, JSON.stringify(teachers));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.teachers, teachers);
  }, [teachers, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(results)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_results`, JSON.stringify(results));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.results, results);
  }, [results, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.token) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_subjects`, JSON.stringify(subjects));
    writeMirrorSyncAndIdb(MIRROR_KEYS.subjects, subjects);
  }, [subjects, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.token) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_exams`, JSON.stringify(exams));
    writeMirrorSyncAndIdb(MIRROR_KEYS.exams, exams);
  }, [exams, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(studentAttendance)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_student_attendance`, JSON.stringify(studentAttendance));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.studentAttendance, studentAttendance);
  }, [studentAttendance, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(teacherAttendance)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_teacher_attendance`, JSON.stringify(teacherAttendance));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.teacherAttendance, teacherAttendance);
  }, [teacherAttendance, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(staffAttendance)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_staff_attendance`, JSON.stringify(staffAttendance));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.staffAttendance, staffAttendance);
  }, [staffAttendance, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(feeReceipts)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_fee_receipts`, JSON.stringify(feeReceipts));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.feeReceipts, feeReceipts);
  }, [feeReceipts, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(salaryPayments)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_salary_payments`, JSON.stringify(salaryPayments));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.salaryPayments, salaryPayments);
  }, [salaryPayments, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.token) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_schedule`, JSON.stringify(schedule));
    writeMirrorSyncAndIdb(MIRROR_KEYS.schedule, schedule);
  }, [schedule, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(notices)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_notices`, JSON.stringify(notices));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.notices, notices);
  }, [notices, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(auditLogs)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_audit_logs`, JSON.stringify(auditLogs));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.auditLogs, auditLogs);
  }, [auditLogs, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(admissionApplications)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_admission_applications`, JSON.stringify(admissionApplications));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.admissionApplications, admissionApplications);
  }, [admissionApplications, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.token) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_class_routines`, JSON.stringify(classRoutines));
    writeMirrorSyncAndIdb(MIRROR_KEYS.classRoutines, classRoutines);
  }, [classRoutines, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.token) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_exam_routines`, JSON.stringify(examRoutines));
    writeMirrorSyncAndIdb(MIRROR_KEYS.examRoutines, examRoutines);
  }, [examRoutines, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.token || (examRoutineConfigs.length === 0 && !hasHydratedServerRef.current)) return;
    writeMirrorSyncAndIdb(MIRROR_KEYS.examRoutineConfigs, examRoutineConfigs);
  }, [examRoutineConfigs, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(financeTransactions)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_finance_transactions`, JSON.stringify(financeTransactions));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.financeTransactions, financeTransactions);
  }, [financeTransactions, isAuthenticated, currentUser?.token]);

  // ---------------- PROFILE MANAGEMENT & DOCUMENT VAULT STATES ----------------
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<StaffMember[]>(
      MIRROR_KEYS.staffMembers,
      [`${LOCAL_STORAGE_KEY}_staff_members`],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [guardianProfiles, setGuardianProfiles] = useState<GuardianProfile[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<GuardianProfile[]>(
      MIRROR_KEYS.guardianProfiles,
      [`${LOCAL_STORAGE_KEY}_guardian_profiles`],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [guardianAccountsList, setGuardianAccountsList] = useState<
    Array<{
      id: string;
      userId?: string;
      name: string;
      mobile: string;
      status: string;
      linkingStatus?: string;
      childrenIds?: string[];
    }>
  >([]);

  const [adminAccountInfo, setAdminAccountInfo] = useState<{
    userId: string;
    name: string;
    mobile: string;
    maskedMobile: string;
    isVerified: boolean;
    hasPasswordSet: boolean;
  } | null>(null);

  const [serverAccountSummary, setServerAccountSummary] = useState<ActiveStatusSummary | null>(null);
  const [serverDashboardSummary, setServerDashboardSummary] = useState<AccountDashboardSummary | null>(null);

  const [managedDocuments, setManagedDocuments] = useState<ManagedDocument[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<ManagedDocument[]>(
      MIRROR_KEYS.managedDocuments,
      [`${LOCAL_STORAGE_KEY}_managed_documents`],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [pendingProfileSubmissions, setPendingProfileSubmissions] = useState<PendingProfileSubmission[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<PendingProfileSubmission[]>(
      MIRROR_KEYS.pendingProfileSubmissions,
      [`${LOCAL_STORAGE_KEY}_pending_profile_submissions`],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [profileNotifications, setProfileNotifications] = useState<ProfileNotification[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const list = readMirrorJson<ProfileNotification[]>(
      MIRROR_KEYS.profileNotifications,
      [`${LOCAL_STORAGE_KEY}_profile_notifications`],
      []
    );
    return Array.isArray(list) ? list : [];
  });

  const [pendingRegistrations, setPendingRegistrations] = useState<PendingRegistration[]>(() => {
    const offlineRegs = getOfflinePendingRegistrations();
    if (!hasCandidateAuthSession()) return offlineRegs;
    const list = readMirrorJson<PendingRegistration[]>(
      MIRROR_KEYS.pendingRegistrations,
      [`${LOCAL_STORAGE_KEY}_pending_registrations`],
      []
    );
    const base = Array.isArray(list) ? list : [];
    const merged = [...base];
    for (const reg of offlineRegs) {
      if (!merged.some((r) => r.id === reg.id)) {
        merged.unshift(reg);
      }
    }
    return merged;
  });

  useEffect(() => {
    if (!canPersist(staffMembers)) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_staff_members`, JSON.stringify(staffMembers));
    writeMirrorSyncAndIdb(MIRROR_KEYS.staffMembers, staffMembers);
  }, [staffMembers, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(guardianProfiles)) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_guardian_profiles`, JSON.stringify(guardianProfiles));
    writeMirrorSyncAndIdb(MIRROR_KEYS.guardianProfiles, guardianProfiles);
  }, [guardianProfiles, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(managedDocuments)) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_managed_documents`, JSON.stringify(managedDocuments));
    writeMirrorSyncAndIdb(MIRROR_KEYS.managedDocuments, managedDocuments);
  }, [managedDocuments, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(pendingProfileSubmissions)) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_pending_profile_submissions`, JSON.stringify(pendingProfileSubmissions));
    writeMirrorSyncAndIdb(MIRROR_KEYS.pendingProfileSubmissions, pendingProfileSubmissions);
  }, [pendingProfileSubmissions, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(profileNotifications)) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_profile_notifications`, JSON.stringify(profileNotifications));
    writeMirrorSyncAndIdb(MIRROR_KEYS.profileNotifications, profileNotifications);
  }, [profileNotifications, isAuthenticated, currentUser?.token]);

  useEffect(() => {
    if (!canPersist(pendingRegistrations)) return;
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_pending_registrations`, JSON.stringify(pendingRegistrations));
    writeMirrorSyncAndIdb(MIRROR_KEYS.pendingRegistrations, pendingRegistrations);
  }, [pendingRegistrations, isAuthenticated, currentUser?.token]);

  // Refresh authoritative summary and role-scoped database slices from backend (strictly authenticated)
  const refreshDashboardSummary = useCallback(async () => {
    const token = getActiveAuthToken();
    if (!token || isAuthChecking || !isAuthenticated) {
      try {
        const res = await fetch('/api/school-profile');
        if (res.ok) {
          const data = await res.json();
          if (data?.success && data.schoolProfile) {
            setSchoolInfo((prev) => ({ ...prev, ...data.schoolProfile }));
          }
        }
      } catch {}
      setServerDashboardSummary(null);
      return;
    }
    const activeRole = currentUser?.role || currentRole;
    const authHeaders: Record<string, string> = { Authorization: `Bearer ${token}` };
    const safeFetchJson = (url: string, withAuth = true) =>
      fetch(url, withAuth ? { headers: authHeaders } : undefined).then(async (r) => {
        if (r.status === 401 && withAuth) {
          window.dispatchEvent(new CustomEvent('ccs-session-expired', { detail: { url } }));
          return null;
        }
        return r.ok ? r.json() : null;
      });

    try {
      const canSeeFinance = Boolean(token && activeRole === 'headteacher');
      const canSeeAdminAccounts = Boolean(
        token && (activeRole === 'headteacher' || activeRole === 'admin')
      );
      const canSeeScopedReceipts = Boolean(
        token &&
          (activeRole === 'headteacher' ||
            activeRole === 'admin' ||
            activeRole === 'guardian' ||
            activeRole === 'student')
      );
      const canSeeWaivers = Boolean(
        token &&
          (activeRole === 'headteacher' ||
            activeRole === 'guardian' ||
            activeRole === 'student')
      );

      const canSeeStaffAndStatuses = Boolean(
        token && ['headteacher', 'admin', 'assistant_headteacher', 'teacher', 'staff'].includes(activeRole)
      );
      const canSeeGuardiansList = Boolean(
        token && (activeRole === 'headteacher' || activeRole === 'admin' || activeRole === 'guardian')
      );

      if (!canSeeFinance) {
        setFinanceTransactions([]);
        setSalaryPayments([]);
      }
      if (!canSeeScopedReceipts) {
        setFeeReceipts([]);
      }

      const [
        summaryRes,
        teachersRes,
        teacherAccRes,
        receiptsRes,
        financeRes,
        salaryRes,
        waiversRes,
        resultsRes,
        schoolProfRes,
        guardiansRes,
        staffRes,
        regsRes,
        statusesRes,
        studentsRes,
        exCfgRes,
        scheduleRes,
        campusRes,
      ] = await Promise.allSettled([
        safeFetchJson('/api/dashboard/summary', true),
        safeFetchJson('/api/teachers', true),
        canSeeAdminAccounts ? safeFetchJson('/api/teachers/accounts', true) : Promise.resolve(null),
        canSeeScopedReceipts ? safeFetchJson('/api/fee-receipts', true) : Promise.resolve(null),
        canSeeFinance ? safeFetchJson('/api/finance/transactions', true) : Promise.resolve(null),
        canSeeFinance ? safeFetchJson('/api/salary-payments', true) : Promise.resolve(null),
        canSeeWaivers ? safeFetchJson('/api/fees/waiver/list', true) : Promise.resolve(null),
        safeFetchJson('/api/results', true),
        safeFetchJson('/api/school-profile', false),
        canSeeGuardiansList ? safeFetchJson('/api/guardians', true) : Promise.resolve(null),
        canSeeStaffAndStatuses ? safeFetchJson('/api/staff', true) : Promise.resolve(null),
        canSeeAdminAccounts ? safeFetchJson('/api/auth/pending-registrations', true) : Promise.resolve(null),
        safeFetchJson('/api/accounts/statuses', true),
        safeFetchJson('/api/students', true),
        safeFetchJson('/api/exam-routine-configs', true),
        safeFetchJson('/api/schedule', false),
        safeFetchJson('/api/attendance/campus-config', false),
      ]);

      const idbMirror = await readAllMirrorFromIdb().catch(() => ({} as Record<string, any>));
      const readLocalOrIdb = <T,>(mirrorKey: string, legacyKeys: string[], fallback: T): T => {
        const lsVal = readMirrorJson<T | null>(mirrorKey, legacyKeys, null as any);
        const idbVal = idbMirror?.[mirrorKey];
        if (Array.isArray(lsVal) || Array.isArray(idbVal)) {
          return mergeRecordsById(
            Array.isArray(lsVal) ? lsVal : [],
            Array.isArray(idbVal) ? idbVal : [],
            (item: any) => String(item?.id || item?.receiptNo || item?.voucherNo || '')
          ) as unknown as T;
        }
        return (lsVal ?? idbVal ?? fallback) as T;
      };

      const srvDeletedNoticeIds: string[] = Array.isArray(idbMirror?.[MIRROR_KEYS.deletedNoticeIds])
        ? idbMirror[MIRROR_KEYS.deletedNoticeIds]
        : readMirrorJson<string[]>(MIRROR_KEYS.deletedNoticeIds, ['ccs_deleted_notice_ids_v1'], []);
      const deletedNoticeSet = new Set<string>(srvDeletedNoticeIds);

      let srvResetVer = 0;
      let financialWasResetOnServer = false;
      if (summaryRes.status === 'fulfilled' && summaryRes.value?.success) {
        const srvSummary = summaryRes.value as AccountDashboardSummary;
        setServerDashboardSummary(srvSummary);
        srvResetVer = Number(srvSummary.financialResetVersion) || 0;
        const localResetVer = Number(
          localStorage.getItem('ccs_financial_reset_version') ||
            idbMirror?.[MIRROR_KEYS.financialResetVersion] ||
            '0'
        );
        if (srvResetVer > localResetVer) {
          financialWasResetOnServer = true;
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_fee_receipts`, '[]');
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_finance_transactions`, '[]');
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_salary_payments`, '[]');
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_fee_waivers`, '[]');
          localStorage.removeItem('ccs_school_management_state_v1_fee_receipts');
          localStorage.removeItem('ccs_school_management_state_v1_salary_payments');
          localStorage.setItem('ccs_financial_reset_version', String(srvResetVer));
          writeMirrorSyncAndIdb(MIRROR_KEYS.feeReceipts, []);
          writeMirrorSyncAndIdb(MIRROR_KEYS.financeTransactions, []);
          writeMirrorSyncAndIdb(MIRROR_KEYS.salaryPayments, []);
          writeMirrorSyncAndIdb(MIRROR_KEYS.feeWaivers, []);
          writeMirrorSyncAndIdb(MIRROR_KEYS.financialResetVersion, srvResetVer);
          setFeeReceipts([]);
          setFinanceTransactions([]);
          setSalaryPayments([]);
          setFeeWaivers([]);
        } else {
          writeMirrorSyncAndIdb(MIRROR_KEYS.financialResetVersion, Math.max(srvResetVer, localResetVer));
        }
        if (summaryRes.value.accountSummary) {
          setServerAccountSummary(summaryRes.value.accountSummary);
        }
        if (summaryRes.value.adminInfo) {
          setAdminAccountInfo(summaryRes.value.adminInfo);
        }
        if (summaryRes.value.schoolInfo) {
          setSchoolInfo((prev) => ({
            ...prev,
            ...summaryRes.value.schoolInfo,
            ...(summaryRes.value.headteacherProfile?.signatureUrl !== undefined
              ? { headteacherSignatureUrl: summaryRes.value.headteacherProfile.signatureUrl || undefined }
              : {}),
          }));
        }
        if (summaryRes.value.headteacherProfile) {
          const hp = summaryRes.value.headteacherProfile as HeadteacherProfile;
          setHeadteacherProfile((prev) => ({ ...prev, ...hp }));
        }
      }

      if (schoolProfRes.status === 'fulfilled' && schoolProfRes.value?.success && schoolProfRes.value.schoolProfile) {
        setSchoolInfo((prev) => ({
          ...prev,
          ...schoolProfRes.value.schoolProfile,
        }));
      }

      const srvDeletedAccounts =
        statusesRes.status === 'fulfilled' && Array.isArray(statusesRes.value?.deletedAccounts)
          ? statusesRes.value.deletedAccounts
          : [];
      const srvAccountStatuses =
        statusesRes.status === 'fulfilled' && statusesRes.value?.accountStatuses
          ? statusesRes.value.accountStatuses
          : {};
      const deletedTargetIds = new Set<string>(
        srvDeletedAccounts.map((d: any) => String(d?.targetId || '')).filter(Boolean)
      );
      Object.entries(srvAccountStatuses).forEach(([id, st]: [string, any]) => {
        if (st?.status === 'deleted') deletedTargetIds.add(id);
      });

      const canRoleMergeToServer = ['headteacher', 'admin', 'assistant_headteacher', 'teacher', 'staff'].includes(activeRole);
      let needsAutoMerge = false;
      const autoMergePayload: Record<string, any> = {
        clientMeta: {
          financialResetVersion: Number(localStorage.getItem('ccs_financial_reset_version') || srvResetVer || 0),
        },
        deletedNoticeIds: Array.from(deletedNoticeSet),
      };

      // Non-destructive bidirectional merge for Students (NEVER wipe non-empty IDB/local students with empty server [])
      if (studentsRes.status === 'fulfilled' && Array.isArray(studentsRes.value?.students)) {
        const srvStudents = studentsRes.value.students as Student[];
        const srvCleared = Boolean(studentsRes.value.studentsCleared);
        writeMirrorSyncAndIdb(MIRROR_KEYS.studentsCleared, srvCleared);
        const skipStudentIds = new Set<string>(deletedTargetIds);
        if (srvCleared) {
          DUMMY_STUDENT_ID_SET.forEach((id) => skipStudentIds.add(id));
        }

        const localStudentsPool = readLocalOrIdb<Student[]>(
          MIRROR_KEYS.students,
          [`${LOCAL_STORAGE_KEY}_students`, 'ccs_school_management_state_v1_students'],
          []
        ).filter((s) => s?.id && !skipStudentIds.has(s.id) && s.status !== 'deleted');

        const mergedStudents =
          activeRole === 'headteacher' || activeRole === 'admin' || activeRole === 'staff' || activeRole === 'teacher' || activeRole === 'assistant_headteacher'
            ? mergeRecordsById(srvStudents, localStudentsPool, (s) => s.id, skipStudentIds)
            : srvStudents;

        setStudents(mergedStudents);
        try {
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_students`, JSON.stringify(mergedStudents));
          localStorage.removeItem('ccs_school_management_state_v1_students');
        } catch {}
        writeMirrorSyncAndIdb(MIRROR_KEYS.students, mergedStudents);

        const srvStudentIdSet = new Set(srvStudents.map((s) => s.id));
        const missingOnServerStudents = mergedStudents.filter((s) => !srvStudentIdSet.has(s.id));
        if (missingOnServerStudents.length > 0 && canRoleMergeToServer) {
          autoMergePayload.students = missingOnServerStudents;
          needsAutoMerge = true;
        }
      }

      if (exCfgRes.status === 'fulfilled' && exCfgRes.value?.success) {
        if (Array.isArray(exCfgRes.value.configs)) {
          const localCfgs = readLocalOrIdb<ExamRoutineMasterConfig[]>(MIRROR_KEYS.examRoutineConfigs, [], []);
          const mergedCfgs = mergeRecordsById(exCfgRes.value.configs, localCfgs, (c) => c.id);
          setExamRoutineConfigs(mergedCfgs);
          writeMirrorSyncAndIdb(MIRROR_KEYS.examRoutineConfigs, mergedCfgs);
          const srvCfgIds = new Set(exCfgRes.value.configs.map((c: any) => c.id));
          const missingCfgs = mergedCfgs.filter((c) => !srvCfgIds.has(c.id));
          if (missingCfgs.length > 0 && (activeRole === 'admin' || activeRole === 'headteacher')) {
            autoMergePayload.examRoutineConfigs = missingCfgs;
            needsAutoMerge = true;
          }
        }
        if (Array.isArray(exCfgRes.value.examRoutines)) setExamRoutines(exCfgRes.value.examRoutines);
        if (Array.isArray(exCfgRes.value.routineAuditLogs)) setRoutineAuditLogs(exCfgRes.value.routineAuditLogs);
      }

      const srvTeacherList =
        teachersRes.status === 'fulfilled' && Array.isArray(teachersRes.value?.teachers)
          ? (teachersRes.value.teachers as Teacher[])
          : null;
      const srvTeacherAccList =
        teacherAccRes.status === 'fulfilled' && Array.isArray(teacherAccRes.value?.accounts)
          ? teacherAccRes.value.accounts
          : null;

      if (srvTeacherAccList) {
        setTeacherAccounts(srvTeacherAccList);
        writeMirrorSyncAndIdb(MIRROR_KEYS.teacherAccounts, srvTeacherAccList);
      }
      if (srvTeacherList) {
        const localTeachersPool = readLocalOrIdb<Teacher[]>(
          MIRROR_KEYS.teachers,
          [`${LOCAL_STORAGE_KEY}_teachers`, 'ccs_school_management_state_v1_teachers'],
          []
        ).filter((t) => t?.id && !deletedTargetIds.has(t.id) && !(t as any).accountDeleted);

        const mergedTeachersBase =
          activeRole === 'admin' || activeRole === 'headteacher'
            ? mergeRecordsById(srvTeacherList, localTeachersPool, (t) => t.id, deletedTargetIds)
            : srvTeacherList;
        const sanitizeHeadteacherSeed = (list: Teacher[]): Teacher[] =>
          list.map((t) => {
            if (t.id === 't-1' || t.role === 'headteacher') {
              const isMockSubj =
                Array.isArray(t.subjectsTaught) &&
                t.subjectsTaught.length === 2 &&
                t.subjectsTaught.includes('পদার্থবিজ্ঞান (Physics)') &&
                t.subjectsTaught.includes('সাধারণ বিজ্ঞান (General Science)');
              const isMockCls =
                Array.isArray(t.assignedClasses) &&
                t.assignedClasses.length > 0 &&
                t.assignedClasses.every(
                  (c: any) =>
                    (c?.classId === 'class_10' && c?.subject === 'Physics') ||
                    (c?.classId === 'class_9' && c?.subject === 'Science') ||
                    (c?.classId === 'class_5' && c?.subject === 'Elementary Science') ||
                    (c?.classId === 'class_4' && c?.subject === 'Mathematics')
                );
              return {
                ...t,
                subjectsTaught: isMockSubj ? [] : (t.subjectsTaught || []),
                assignedClasses: isMockCls ? [] : (t.assignedClasses || []),
              };
            }
            return t;
          });
        const mergedTeachers = sanitizeHeadteacherSeed(mergeUniqueTeachers(mergedTeachersBase, srvTeacherAccList || []));
        setTeachers(mergedTeachers);
        writeMirrorSyncAndIdb(MIRROR_KEYS.teachers, mergedTeachers);

        const srvTeacherIdSet = new Set(srvTeacherList.map((t) => t.id));
        const missingTeachers = mergedTeachers.filter(
          (t) => !srvTeacherIdSet.has(t.id) && !deletedTargetIds.has(t.id)
        );
        if (missingTeachers.length > 0 && (activeRole === 'admin' || activeRole === 'headteacher')) {
          autoMergePayload.teachers = missingTeachers;
          needsAutoMerge = true;
        }
      }

      if (canSeeScopedReceipts && receiptsRes.status === 'fulfilled' && Array.isArray(receiptsRes.value?.feeReceipts)) {
        const srvReceipts = receiptsRes.value.feeReceipts as FeeReceipt[];
        const localReceipts = financialWasResetOnServer
          ? []
          : readLocalOrIdb<FeeReceipt[]>(MIRROR_KEYS.feeReceipts, [`${LOCAL_STORAGE_KEY}_fee_receipts`], []);
        const mergedReceipts =
          (activeRole === 'headteacher' || activeRole === 'admin' || activeRole === 'staff') && !financialWasResetOnServer
            ? mergeRecordsById(srvReceipts, localReceipts, (r) => r.id || r.receiptNo)
            : srvReceipts;
        setFeeReceipts(mergedReceipts);
        writeMirrorSyncAndIdb(MIRROR_KEYS.feeReceipts, mergedReceipts);
        if ((activeRole === 'headteacher' || activeRole === 'admin' || activeRole === 'staff') && !financialWasResetOnServer) {
          const srvRIds = new Set(srvReceipts.map((r) => r.id || r.receiptNo));
          const missingR = mergedReceipts.filter((r) => !srvRIds.has(r.id || r.receiptNo));
          if (missingR.length > 0 && activeRole === 'headteacher') {
            autoMergePayload.feeReceipts = missingR;
            needsAutoMerge = true;
          }
        }
      }
      if (canSeeFinance && financeRes.status === 'fulfilled' && Array.isArray(financeRes.value?.transactions)) {
        const srvFin = financeRes.value.transactions as SchoolFinanceTransaction[];
        const localFin = financialWasResetOnServer
          ? []
          : readLocalOrIdb<SchoolFinanceTransaction[]>(
              MIRROR_KEYS.financeTransactions,
              [`${LOCAL_STORAGE_KEY}_finance_transactions`],
              []
            );
        const mergedFin = !financialWasResetOnServer
          ? mergeRecordsById(srvFin, localFin, (tx) => tx.id || tx.voucherNo)
          : srvFin;
        setFinanceTransactions(mergedFin);
        writeMirrorSyncAndIdb(MIRROR_KEYS.financeTransactions, mergedFin);
        if (!financialWasResetOnServer) {
          const srvFinIds = new Set(srvFin.map((tx) => tx.id || tx.voucherNo));
          const missingFin = mergedFin.filter((tx) => !srvFinIds.has(tx.id || tx.voucherNo));
          if (missingFin.length > 0) {
            autoMergePayload.financeTransactions = missingFin;
            needsAutoMerge = true;
          }
        }
      }
      if (canSeeFinance && salaryRes.status === 'fulfilled' && Array.isArray(salaryRes.value?.salaryPayments)) {
        const srvSal = salaryRes.value.salaryPayments as TeacherSalaryPayment[];
        const localSal = financialWasResetOnServer
          ? []
          : readLocalOrIdb<TeacherSalaryPayment[]>(
              MIRROR_KEYS.salaryPayments,
              [`${LOCAL_STORAGE_KEY}_salary_payments`],
              []
            );
        const mergedSal = !financialWasResetOnServer
          ? mergeRecordsById(srvSal, localSal, (p) => p.id || p.voucherNo)
          : srvSal;
        setSalaryPayments(mergedSal);
        writeMirrorSyncAndIdb(MIRROR_KEYS.salaryPayments, mergedSal);
        if (!financialWasResetOnServer) {
          const srvSalIds = new Set(srvSal.map((p) => p.id || p.voucherNo));
          const missingSal = mergedSal.filter((p) => !srvSalIds.has(p.id || p.voucherNo));
          if (missingSal.length > 0) {
            autoMergePayload.salaryPayments = missingSal;
            needsAutoMerge = true;
          }
        }
      }
      if (canSeeScopedReceipts && waiversRes.status === 'fulfilled' && Array.isArray(waiversRes.value?.waivers)) {
        const srvWaivers = waiversRes.value.waivers as FeeWaiver[];
        const localWaivers = financialWasResetOnServer
          ? []
          : readLocalOrIdb<FeeWaiver[]>(MIRROR_KEYS.feeWaivers, [`${LOCAL_STORAGE_KEY}_fee_waivers`], []);
        const mergedWaivers =
          activeRole === 'headteacher' && !financialWasResetOnServer
            ? mergeRecordsById(srvWaivers, localWaivers, (w) => w.id)
            : srvWaivers;
        setFeeWaivers(mergedWaivers);
        writeMirrorSyncAndIdb(MIRROR_KEYS.feeWaivers, mergedWaivers);
        if (activeRole === 'headteacher' && !financialWasResetOnServer) {
          const srvWIds = new Set(srvWaivers.map((w) => w.id));
          const missingW = mergedWaivers.filter((w) => !srvWIds.has(w.id));
          if (missingW.length > 0) {
            autoMergePayload.feeWaivers = missingW;
            needsAutoMerge = true;
          }
        }
      }
      if (resultsRes.status === 'fulfilled' && Array.isArray(resultsRes.value?.results)) {
        const srvRes = resultsRes.value.results as StudentResult[];
        const localRes = readLocalOrIdb<StudentResult[]>(
          MIRROR_KEYS.results,
          [`${LOCAL_STORAGE_KEY}_results`, 'ccs_school_management_state_v1_results'],
          []
        );
        const mergedRes = canRoleMergeToServer
          ? mergeRecordsById(
              srvRes,
              localRes,
              (r) => (r.examId && r.studentId ? `${r.examId}__${r.studentId}` : r.id)
            )
          : srvRes;
        setResults(mergedRes);
        writeMirrorSyncAndIdb(MIRROR_KEYS.results, mergedRes);
        if (canRoleMergeToServer) {
          const srvResKeys = new Set(
            srvRes.map((r) => (r.examId && r.studentId ? `${r.examId}__${r.studentId}` : r.id))
          );
          const missingRes = mergedRes.filter(
            (r) => !srvResKeys.has(r.examId && r.studentId ? `${r.examId}__${r.studentId}` : r.id)
          );
          if (missingRes.length > 0) {
            autoMergePayload.results = missingRes;
            needsAutoMerge = true;
          }
        }
      }
      if (staffRes.status === 'fulfilled' && Array.isArray(staffRes.value?.staff)) {
        const srvStaff = staffRes.value.staff as StaffMember[];
        const localStaff = readLocalOrIdb<StaffMember[]>(
          MIRROR_KEYS.staffMembers,
          [`${LOCAL_STORAGE_KEY}_staff_members`],
          []
        );
        const mergedStaff =
          activeRole === 'admin' || activeRole === 'headteacher'
            ? mergeRecordsById(srvStaff, localStaff, (s) => s.id, deletedTargetIds)
            : srvStaff;
        setStaffMembers(mergedStaff);
        writeMirrorSyncAndIdb(MIRROR_KEYS.staffMembers, mergedStaff);
      }
      if (guardiansRes.status === 'fulfilled' && guardiansRes.value?.success) {
        if (Array.isArray(guardiansRes.value.guardians)) {
          setGuardianProfiles(guardiansRes.value.guardians);
          writeMirrorSyncAndIdb(MIRROR_KEYS.guardianProfiles, guardiansRes.value.guardians);
        }
        if (Array.isArray(guardiansRes.value.guardianAccounts)) {
          setGuardianAccountsList(guardiansRes.value.guardianAccounts);
        }
      }
      if (regsRes.status === 'fulfilled' && Array.isArray(regsRes.value?.registrations)) {
        setPendingRegistrations(regsRes.value.registrations);
        writeMirrorSyncAndIdb(MIRROR_KEYS.pendingRegistrations, regsRes.value.registrations);
      }
      if (statusesRes.status === 'fulfilled' && statusesRes.value?.success) {
        if (statusesRes.value.accountStatuses) {
          setAccountStatuses(statusesRes.value.accountStatuses);
          writeMirrorSyncAndIdb(MIRROR_KEYS.accountStatuses, statusesRes.value.accountStatuses);
        }
        if (Array.isArray(statusesRes.value.deletedAccounts)) {
          setDeletedAccounts(statusesRes.value.deletedAccounts);
          writeMirrorSyncAndIdb(MIRROR_KEYS.deletedAccounts, statusesRes.value.deletedAccounts);
        }
      }

      if (scheduleRes.status === 'fulfilled' && scheduleRes.value?.success && scheduleRes.value.schedule) {
        const srvSched = scheduleRes.value.schedule as SchoolSchedule;
        setSchedule(srvSched);
        try {
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_schedule`, JSON.stringify(srvSched));
        } catch {}
        writeMirrorSyncAndIdb(MIRROR_KEYS.schedule, srvSched);
      }

      if (campusRes.status === 'fulfilled' && campusRes.value?.success && campusRes.value.campusConfig) {
        const srvCfg = campusRes.value.campusConfig as CampusLocationConfig;
        setCampusConfig(srvCfg);
        try {
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_campus_config`, JSON.stringify(srvCfg));
        } catch {}
        writeMirrorSyncAndIdb(MIRROR_KEYS.campusConfig, srvCfg);
      }

      // Check local/IDB attendance, notices, certs, leaves, applications & SMS settings for silent auto-merge onto a fresh server
      if (canRoleMergeToServer) {
        const localStuAtt = readLocalOrIdb<StudentAttendanceRecord[]>(
          MIRROR_KEYS.studentAttendance,
          [`${LOCAL_STORAGE_KEY}_student_attendance`, 'ccs_school_management_state_v1_student_attendance'],
          []
        );
        const localTchAtt = readLocalOrIdb<TeacherAttendanceRecord[]>(
          MIRROR_KEYS.teacherAttendance,
          [`${LOCAL_STORAGE_KEY}_teacher_attendance`, 'ccs_school_management_state_v1_teacher_attendance'],
          []
        );
        const localStfAtt = readLocalOrIdb<StaffAttendanceRecord[]>(
          MIRROR_KEYS.staffAttendance,
          [`${LOCAL_STORAGE_KEY}_staff_attendance`],
          []
        );
        if (localStuAtt.length > 0) {
          setStudentAttendance((prev) => mergeAttendanceLists(prev, localStuAtt, 'studentId'));
          autoMergePayload.attendanceRecords = localStuAtt;
        }
        if (localTchAtt.length > 0) {
          setTeacherAttendance((prev) => mergeAttendanceLists(prev, localTchAtt, 'teacherId'));
          autoMergePayload.teacherAttendanceRecords = localTchAtt;
        }
        if (localStfAtt.length > 0) {
          setStaffAttendance((prev) => mergeAttendanceLists(prev, localStfAtt, 'staffId'));
          autoMergePayload.staffAttendanceRecords = localStfAtt;
        }

        const localCerts = readLocalOrIdb<OfficialCertificate[]>(
          MIRROR_KEYS.certificates,
          [`${LOCAL_STORAGE_KEY}_certificates`],
          []
        );
        if (localCerts.length > 0) {
          setCertificates((prev) => mergeRecordsById(prev, localCerts, (c) => c.id));
          autoMergePayload.certificates = localCerts;
        }

        const localNotices = readLocalOrIdb<Notice[]>(
          MIRROR_KEYS.notices,
          [`${LOCAL_STORAGE_KEY}_notices`],
          []
        ).filter((n) => n?.id && !deletedNoticeSet.has(n.id));
        if (localNotices.length > 0 && (activeRole === 'headteacher' || activeRole === 'admin')) {
          setNotices((prev) => mergeRecordsById(prev, localNotices, (n) => n.id, deletedNoticeSet));
          autoMergePayload.schoolNotices = localNotices;
        }

        const cachedSms = idbMirror?.[MIRROR_KEYS.smsSettings] ||
          readMirrorJson<any>(MIRROR_KEYS.smsSettings, [], null);
        if ((activeRole === 'admin' || activeRole === 'headteacher') && cachedSms && cachedSms.updatedAt) {
          autoMergePayload.smsSettings = {
            senderId: cachedSms.senderId,
            automatedSmsEnabled: cachedSms.automatedSmsEnabled,
            autoAbsentSmsEnabled: cachedSms.autoAbsentSmsEnabled,
            autoFeeSmsEnabled: cachedSms.autoFeeSmsEnabled,
            updatedAt: cachedSms.updatedAt,
            updatedBy: cachedSms.updatedBy,
          };
        }
      }

      hasHydratedIdbRef.current = true;
      hasHydratedServerRef.current = true;

      // Zero-click automatic push of any locally preserved records missing from the server
      const mergeKey = `${token.slice(0, 12)}:${Object.keys(autoMergePayload).sort().join(',')}`;
      const hasAttendanceOrExtra = Boolean(
        (autoMergePayload.attendanceRecords && autoMergePayload.attendanceRecords.length > 0) ||
          (autoMergePayload.teacherAttendanceRecords && autoMergePayload.teacherAttendanceRecords.length > 0) ||
          (autoMergePayload.staffAttendanceRecords && autoMergePayload.staffAttendanceRecords.length > 0) ||
          (autoMergePayload.certificates && autoMergePayload.certificates.length > 0) ||
          (autoMergePayload.leaveApplications && autoMergePayload.leaveApplications.length > 0) ||
          (autoMergePayload.admissionApplications && autoMergePayload.admissionApplications.length > 0) ||
          (autoMergePayload.schoolNotices && autoMergePayload.schoolNotices.length > 0) ||
          (autoMergePayload.inAppNotifications && autoMergePayload.inAppNotifications.length > 0) ||
          autoMergePayload.smsSettings
      );
      if (
        (needsAutoMerge || hasAttendanceOrExtra) &&
        canRoleMergeToServer &&
        !autoMergeInFlightRef.current &&
        lastAutoMergedKeyRef.current !== mergeKey
      ) {
        autoMergeInFlightRef.current = true;
        lastAutoMergedKeyRef.current = mergeKey;
        fetch('/api/system/auto-merge', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(autoMergePayload),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then(async (mergeRes) => {
            if (mergeRes?.mutated) {
              const updatedSummary = await safeFetchJson('/api/dashboard/summary', true);
              if (updatedSummary?.success) {
                setServerDashboardSummary(updatedSummary);
                if (updatedSummary.accountSummary) {
                  setServerAccountSummary(updatedSummary.accountSummary);
                }
              }
            }
            if (mergeRes?.smsSettings) {
              writeMirrorSyncAndIdb(MIRROR_KEYS.smsSettings, mergeRes.smsSettings);
            }
          })
          .catch(() => {})
          .finally(() => {
            autoMergeInFlightRef.current = false;
          });
      }
    } catch {
      // Offline / transient network error — keep locally merged state intact
    }
  }, [currentUser?.token, currentUser?.role, currentRole, isAuthChecking, isAuthenticated]);

  // Sync with backend API only after authentication succeeds (public branding loads independently)
  useEffect(() => {
    const fetchServerProfileData = async () => {
      try {
        const token = getActiveAuthToken();
        if (isAuthChecking || !isAuthenticated || !token) {
          await refreshDashboardSummary();
          return;
        }
        const activeRole = currentUser?.role || currentRole;
        const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
        const canSeeAdminLists = Boolean(activeRole === 'headteacher' || activeRole === 'admin');
        const canSeeStaffList = Boolean(
          ['headteacher', 'admin', 'assistant_headteacher', 'teacher', 'staff'].includes(activeRole)
        );
        const canSeeGuardianSelfOrAdmin = Boolean(
          activeRole === 'headteacher' || activeRole === 'admin' || activeRole === 'guardian'
        );
        const [docsRes, subsRes, notifsRes, certsRes, staffRes, guardsRes, regsRes] = await Promise.allSettled([
          fetch('/api/documents/managed', { headers }),
          fetch('/api/profile-submissions', { headers }),
          fetch('/api/profile-notifications', { headers }),
          fetch('/api/certificates/list', { headers }),
          canSeeStaffList ? fetch('/api/staff', { headers }) : Promise.resolve(new Response(null, { status: 204 })),
          canSeeGuardianSelfOrAdmin ? fetch('/api/guardians', { headers }) : Promise.resolve(new Response(null, { status: 204 })),
          canSeeAdminLists ? fetch('/api/auth/pending-registrations', { headers }) : Promise.resolve(new Response(null, { status: 204 })),
        ]);

        if (docsRes.status === 'fulfilled' && docsRes.value.ok) {
          const data = await docsRes.value.json();
          if (Array.isArray(data.documents) && data.documents.length > 0) {
            setManagedDocuments(data.documents);
          }
        }

        if (subsRes.status === 'fulfilled' && subsRes.value.ok) {
          const data = await subsRes.value.json();
          if (Array.isArray(data.submissions) && data.submissions.length > 0) {
            setPendingProfileSubmissions(data.submissions);
          }
        }

        if (notifsRes.status === 'fulfilled' && notifsRes.value.ok) {
          const data = await notifsRes.value.json();
          if (Array.isArray(data.notifications) && data.notifications.length > 0) {
            setProfileNotifications(data.notifications);
          }
        }

        if (certsRes.status === 'fulfilled' && certsRes.value.ok) {
          const data = await certsRes.value.json();
          if (Array.isArray(data.certificates)) {
            setCertificates(data.certificates);
          }
        }

        if (staffRes.status === 'fulfilled' && staffRes.value.ok) {
          const data = await staffRes.value.json();
          if (Array.isArray(data.staff)) {
            setStaffMembers(data.staff);
          }
        }

        if (regsRes.status === 'fulfilled' && regsRes.value.ok) {
          const data = await regsRes.value.json();
          if (Array.isArray(data.registrations)) {
            setPendingRegistrations(data.registrations);
          }
        }

        if (guardsRes.status === 'fulfilled' && guardsRes.value.ok) {
          const data = await guardsRes.value.json();
          if (Array.isArray(data.guardians)) {
            setGuardianProfiles(data.guardians);
          }
          if (Array.isArray(data.guardianAccounts)) {
            setGuardianAccountsList(data.guardianAccounts);
          }
        }

        await refreshDashboardSummary();
      } catch (err) {
        console.warn('Backend sync failed, continuing with client persistent state:', err);
      }
    };

    fetchServerProfileData();
  }, [refreshDashboardSummary, currentUser?.token, currentUser?.userId, isAuthChecking, isAuthenticated, lastAuthTransition?.nonce]);

  // ---------------- ADVANCED ATTENDANCE & GEOFENCE STATE ----------------
  const [campusConfig, setCampusConfig] = useState<CampusLocationConfig>(() => {
    const parsed = readMirrorJson<Partial<CampusLocationConfig> | null>(
      MIRROR_KEYS.campusConfig,
      [`${LOCAL_STORAGE_KEY}_campus_config`],
      null
    );
    if (parsed && typeof parsed === 'object' && typeof parsed.latitude === 'number' && typeof parsed.longitude === 'number') {
      const normalized = {
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        radiusMeters:
          parsed.radiusMeters === 100 && (!parsed.lastUpdated || parsed.lastUpdated === '2026-11-02T12:13:26.333Z')
            ? 1000
            : (parsed.radiusMeters ?? 1000),
        campusName: parsed.campusName || 'Council Collegiate School and College Campus',
        campusNameBn: parsed.campusNameBn || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস',
        address: parsed.address || 'কাউন্সিল বাজার, ১নং ধর্মগড়, কাদিহাট, রানীশংকৈল, ঠাকুরগাঁও',
        gpsEnabled: parsed.gpsEnabled ?? true,
        officialBypassEnabled: parsed.officialBypassEnabled ?? true,
        bypassAllowedRoles: parsed.bypassAllowedRoles || ['headteacher', 'admin'],
        lastUpdated: parsed.lastUpdated || new Date().toISOString(),
        updatedBy: parsed.updatedBy || 'Md. Sohel Rana (Headteacher)',
      };
      return normalized;
    }
    return {
      latitude: 25.8675,
      longitude: 88.2435,
      radiusMeters: 1000, // Official 1000m campus geofence radius
      campusName: 'Council Collegiate School and College Campus',
      campusNameBn: 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস',
      address: 'কাউন্সিল বাজার, ১নং ধর্মগড়, কাদিহাট, রানীশংকৈল, ঠাকুরগাঁও',
      gpsEnabled: true,
      officialBypassEnabled: true,
      bypassAllowedRoles: ['headteacher', 'admin'],
      lastUpdated: new Date().toISOString(),
      updatedBy: 'Md. Sohel Rana (Headteacher)',
    };
  });

  const [autoAbsenceLogs, setAutoAbsenceLogs] = useState<AutoAbsenceLog[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_auto_absence_logs`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return [];
  });

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_campus_config`, JSON.stringify(campusConfig));
    writeMirrorSyncAndIdb(MIRROR_KEYS.campusConfig, campusConfig);
  }, [campusConfig]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_auto_absence_logs`, JSON.stringify(autoAbsenceLogs));
  }, [autoAbsenceLogs]);

  const [attendanceSyncMeta, setAttendanceSyncMeta] = useState<{
    lastSyncedAt: string | null;
    syncing: boolean;
    error: string | null;
  }>({
    lastSyncedAt: null,
    syncing: false,
    error: null,
  });

  const refreshAttendanceRecords = async (date?: string): Promise<{ success: boolean; error?: string }> => {
    const token = getActiveAuthToken();
    if (!token) {
      setAttendanceSyncMeta((prev) => ({ ...prev, syncing: false, error: null }));
      return { success: false, error: 'Not authenticated' };
    }
    setAttendanceSyncMeta((prev) => ({ ...prev, syncing: true, error: null }));
    try {
      const qs = date ? `?date=${encodeURIComponent(date)}` : '';
      const attRes = await fetch(`/api/attendance/records${qs}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (attRes.status === 401) {
        // Stale/expired token: clear local session cleanly without triggering persistent sync error banners
        localStorage.removeItem('ccs_auth_session');
        setCurrentUser(null);
        setCurrentRole('guardian');
        setServerDashboardSummary(null);
        setAttendanceSyncMeta({ lastSyncedAt: null, syncing: false, error: null });
        return { success: false, error: 'Session expired' };
      }
      if (!attRes.ok) {
        const errMsg = `HTTP ${attRes.status}`;
        setAttendanceSyncMeta((prev) => ({ ...prev, syncing: false, error: errMsg }));
        return { success: false, error: errMsg };
      }
      const d = await attRes.json();
      const idbMirrorAtt = !date ? await readAllMirrorFromIdb().catch(() => ({} as Record<string, any>)) : {};
      if (Array.isArray(d.studentRecords)) {
        const idbStu: StudentAttendanceRecord[] = Array.isArray(idbMirrorAtt?.[MIRROR_KEYS.studentAttendance])
          ? idbMirrorAtt[MIRROR_KEYS.studentAttendance]
          : [];
        setStudentAttendance((prev) => {
          const base = idbStu.length > 0 ? mergeAttendanceLists(prev, idbStu, 'studentId') : prev;
          return mergeAuthoritativeServerRecords(base, d.studentRecords, 'studentId', date);
        });
      }
      if (Array.isArray(d.teacherRecords)) {
        const idbTch: TeacherAttendanceRecord[] = Array.isArray(idbMirrorAtt?.[MIRROR_KEYS.teacherAttendance])
          ? idbMirrorAtt[MIRROR_KEYS.teacherAttendance]
          : [];
        setTeacherAttendance((prev) => {
          const base = idbTch.length > 0 ? mergeAttendanceLists(prev, idbTch, 'teacherId') : prev;
          return mergeAuthoritativeServerRecords(base, d.teacherRecords, 'teacherId', date);
        });
      }
      if (Array.isArray(d.staffRecords)) {
        const idbStf: StaffAttendanceRecord[] = Array.isArray(idbMirrorAtt?.[MIRROR_KEYS.staffAttendance])
          ? idbMirrorAtt[MIRROR_KEYS.staffAttendance]
          : [];
        setStaffAttendance((prev) => {
          const base = idbStf.length > 0 ? mergeAttendanceLists(prev, idbStf, 'staffId') : prev;
          return mergeAuthoritativeServerRecords(base, d.staffRecords, 'staffId', date);
        });
      }
      setAttendanceSyncMeta({
        lastSyncedAt: new Date().toISOString(),
        syncing: false,
        error: null,
      });
      return { success: true };
    } catch (e: any) {
      const errMsg = e?.message || 'Network error while syncing attendance';
      setAttendanceSyncMeta((prev) => ({ ...prev, syncing: false, error: errMsg }));
      return { success: false, error: errMsg };
    }
  };

  // Sync attendance & campus config from backend only when authenticated
  useEffect(() => {
    const token = getActiveAuthToken();
    if (isAuthChecking || !isAuthenticated || !token) return;
    const authHeaders: Record<string, string> = { Authorization: `Bearer ${token}` };
    const syncAttendanceConfig = async () => {
      try {
        const [campRes, logsRes] = await Promise.allSettled([
          fetch('/api/attendance/campus-config', { headers: authHeaders }),
          fetch('/api/attendance/auto-absence/logs', { headers: authHeaders }),
        ]);

        if (campRes.status === 'fulfilled' && campRes.value.ok) {
          const d = await campRes.value.json();
          if (d.campusConfig) setCampusConfig(d.campusConfig);
        }

        if (logsRes.status === 'fulfilled' && logsRes.value.ok) {
          const d = await logsRes.value.json();
          if (Array.isArray(d.logs)) setAutoAbsenceLogs(d.logs);
        }

        await refreshAttendanceRecords();
      } catch (e) {
        console.warn('Attendance sync notice:', e);
      }
    };

    syncAttendanceConfig();

    // Background polling every 60 seconds so long-lived browser sessions auto-update past 08:30 AM Dhaka
    const pollTimer = setInterval(() => {
      if (getActiveAuthToken()) {
        refreshAttendanceRecords(getDhakaNow().dateISO).catch(() => {});
      }
    }, 60000);

    return () => clearInterval(pollTimer);
  }, [currentUser?.token, currentUser?.userId, isAuthChecking, isAuthenticated, lastAuthTransition?.nonce]);

  // ---------------- HAND NOTES, NCTB TEXTBOOKS & TEACHING MATERIALS ----------------
  const [nctbTextbooks, setNctbTextbooks] = useState<NctbTextbook[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_nctb_textbooks`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
    }
    return INITIAL_NCTB_TEXTBOOKS;
  });

  const [teachingMaterials, setTeachingMaterials] = useState<TeachingMaterialUpload[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_teaching_materials`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return [];
  });

  const [chapterHandNotes, setChapterHandNotes] = useState<ChapterHandNote[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_chapter_hand_notes`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return [];
  });

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_nctb_textbooks`, JSON.stringify(nctbTextbooks));
  }, [nctbTextbooks]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_teaching_materials`, JSON.stringify(teachingMaterials));
  }, [teachingMaterials]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_chapter_hand_notes`, JSON.stringify(chapterHandNotes));
  }, [chapterHandNotes]);

  // Sync Hand Notes, Textbooks and Materials from backend only when authenticated
  useEffect(() => {
    const token = getActiveAuthToken();
    if (isAuthChecking || !isAuthenticated || !token) return;
    const fetchHandNotesData = async () => {
      try {
        const [nctbRes, matRes, notesRes] = await Promise.allSettled([
          fetch('/api/nctb-textbooks'),
          fetch('/api/teaching-materials'),
          fetch('/api/hand-notes'),
        ]);

        if (nctbRes.status === 'fulfilled' && nctbRes.value.ok) {
          const d = await nctbRes.value.json();
          if (Array.isArray(d.textbooks) && d.textbooks.length > 0) {
            setNctbTextbooks(d.textbooks);
          }
        }

        if (matRes.status === 'fulfilled' && matRes.value.ok) {
          const d = await matRes.value.json();
          if (Array.isArray(d.materials)) {
            setTeachingMaterials(d.materials);
          }
        }

        if (notesRes.status === 'fulfilled' && notesRes.value.ok) {
          const d = await notesRes.value.json();
          if (Array.isArray(d.notes)) {
            setChapterHandNotes(d.notes);
          }
        }
      } catch (e) {
        console.warn('Hand notes server sync:', e);
      }
    };

    fetchHandNotesData();
  }, [currentUser?.token, isAuthChecking, isAuthenticated, lastAuthTransition?.nonce]);

  // ---------------- EXAM SCHEDULE & ACADEMIC HOLIDAYS STATE ----------------
  const [academicHolidays, setAcademicHolidays] = useState<AcademicHoliday[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_academic_holidays`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
    }
    return OFFICIAL_2026_GAZETTE_HOLIDAYS;
  });

  const [holidayDocuments, setHolidayDocuments] = useState<HolidayDocumentRecord[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_holiday_documents`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return [];
  });

  const [weeklyHolidayPolicy, setWeeklyHolidayPolicy] = useState<WeeklyHolidayPolicy>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_weekly_holiday_policy`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return DEFAULT_WEEKLY_HOLIDAY_POLICY;
  });

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_academic_holidays`, JSON.stringify(academicHolidays));
    writeMirrorSyncAndIdb(MIRROR_KEYS.academicHolidays, academicHolidays);
  }, [academicHolidays]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_holiday_documents`, JSON.stringify(holidayDocuments));
    writeMirrorSyncAndIdb(MIRROR_KEYS.holidayDocuments, holidayDocuments);
  }, [holidayDocuments]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_weekly_holiday_policy`, JSON.stringify(weeklyHolidayPolicy));
    writeMirrorSyncAndIdb(MIRROR_KEYS.weeklyHolidayPolicy, weeklyHolidayPolicy);
  }, [weeklyHolidayPolicy]);

  // Sync Holidays, Documents, Policy & Exams from server only when authenticated
  useEffect(() => {
    const token = getActiveAuthToken();
    if (isAuthChecking || !isAuthenticated || !token) return;
    const fetchHolidaysAndExams = async () => {
      try {
        const [holRes, docRes, polRes, exRes, subRes, histRes] = await Promise.allSettled([
          fetch('/api/academic-holidays').then((r) => r.json()),
          fetch('/api/holiday-documents').then((r) => r.json()),
          fetch('/api/weekly-holiday-policy').then((r) => r.json()),
          fetch('/api/exam-schedules').then((r) => r.json()),
          fetch('/api/academic-subjects?academicYear=2026').then((r) => r.json()),
          fetch('/api/academic-subjects/change-history').then((r) => r.json()),
        ]);

        if (holRes.status === 'fulfilled' && holRes.value?.success && Array.isArray(holRes.value.holidays)) {
          setAcademicHolidays(holRes.value.holidays);
        }
        if (docRes.status === 'fulfilled' && docRes.value?.success && Array.isArray(docRes.value.documents)) {
          setHolidayDocuments(docRes.value.documents);
        }
        if (polRes.status === 'fulfilled' && polRes.value?.success && polRes.value.policy) {
          setWeeklyHolidayPolicy(polRes.value.policy);
        }
        if (exRes.status === 'fulfilled' && exRes.value?.success && Array.isArray(exRes.value.exams)) {
          setExams(exRes.value.exams);
        }
        if (subRes.status === 'fulfilled' && subRes.value?.success && Array.isArray(subRes.value.subjects)) {
          setSubjects(subRes.value.subjects);
          if (subRes.value.classSubjectExamConfigs && typeof subRes.value.classSubjectExamConfigs === 'object') {
            setClassSubjectExamConfigs(subRes.value.classSubjectExamConfigs);
          }
          if (Array.isArray(subRes.value.availableYears)) {
            setAcademicYears(subRes.value.availableYears);
          }
        }
        if (histRes.status === 'fulfilled' && histRes.value?.success && Array.isArray(histRes.value.history)) {
          setSubjectChangeHistory(histRes.value.history);
        }
      } catch (e) {
        console.warn('Backend sync for holidays, subjects and exams failed:', e);
      }
    };
    fetchHolidaysAndExams();
  }, [currentUser?.token, isAuthChecking, isAuthenticated, lastAuthTransition?.nonce]);

  // Photos State (Server-backed)
  const [studentPhotos, setStudentPhotos] = useState<Record<string, string>>({});
  const [teacherPhotos, setTeacherPhotos] = useState<Record<string, string>>({});

  // Student Profile Documents State (Server-backed)
  const [studentDocuments, setStudentDocuments] = useState<Record<string, StudentProfileDoc[]>>({});

  // Account Statuses & Soft-Delete Archival State
  const [accountStatuses, setAccountStatuses] = useState<Record<string, { isActive: boolean; status: string; reason?: string }>>({});
  const [deletedAccounts, setDeletedAccounts] = useState<DeletedAccountRecord[]>([]);

  // In-App Notifications State (Mirrored for instant zero-click persistence)
  const [inAppNotifications, setInAppNotifications] = useState<InAppNotification[]>(() => {
    if (!hasCandidateAuthSession()) return [];
    const saved = readMirrorJson<InAppNotification[]>(
      MIRROR_KEYS.inAppNotifications,
      [`${LOCAL_STORAGE_KEY}_in_app_notifications`],
      []
    );
    return Array.isArray(saved) ? saved : [];
  });

  useEffect(() => {
    if (!canPersist(inAppNotifications)) return;
    try {
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_in_app_notifications`, JSON.stringify(inAppNotifications));
    } catch {}
    writeMirrorSyncAndIdb(MIRROR_KEYS.inAppNotifications, inAppNotifications);
  }, [inAppNotifications, isAuthenticated, currentUser?.token]);

  // Server sync for photos, accounts, documents, notices & notifications (authenticated only)
  useEffect(() => {
    const syncServerData = async () => {
      try {
        const authToken = getActiveAuthToken();
        if (isAuthChecking || !isAuthenticated || !authToken) return;
        const authHeaders: Record<string, string> = { Authorization: `Bearer ${authToken}` };
        const [photoRes, statusRes, noticeRes, notifRes, htProfRes, exRoutineRes, exCfgRes] = await Promise.allSettled([
          fetch('/api/photos/all').then((r) => r.json()),
          authToken
            ? fetch('/api/accounts/statuses', { headers: authHeaders }).then((r) => (r.ok ? r.json() : null))
            : Promise.resolve(null),
          fetch('/api/school-notices', { headers: authHeaders }).then((r) => r.json()),
          fetch('/api/in-app-notifications', { headers: authHeaders }).then((r) => r.json()),
          fetch('/api/headteacher-profile').then((r) => r.json()),
          fetch('/api/exam-routines', { headers: authHeaders }).then((r) => r.json()),
          fetch('/api/exam-routine-configs', { headers: authHeaders }).then((r) => r.json()),
        ]);

        if (photoRes.status === 'fulfilled' && photoRes.value?.success) {
          const sp: Record<string, string> = {};
          if (photoRes.value.studentPhotos) {
            Object.entries(photoRes.value.studentPhotos).forEach(([id, item]: [string, any]) => {
              if (item?.photoData) sp[id] = item.photoData;
            });
            setStudentPhotos(sp);
            setStudents((prev) => prev.map((s) => (sp[s.id] ? { ...s, photoUrl: sp[s.id] } : s)));
          }
          const tp: Record<string, string> = {};
          if (photoRes.value.teacherPhotos) {
            Object.entries(photoRes.value.teacherPhotos).forEach(([id, item]: [string, any]) => {
              if (item?.photoData) tp[id] = item.photoData;
            });
            setTeacherPhotos(tp);
            setTeachers((prev) => prev.map((t) => (tp[t.id] ? { ...t, photoUrl: tp[t.id] } : t)));
          }
        }

        if (htProfRes.status === 'fulfilled' && htProfRes.value?.success && htProfRes.value.profile) {
          const hp = htProfRes.value.profile as HeadteacherProfile;
          setHeadteacherProfile((prev) => ({ ...prev, ...hp }));
          setTeachers((prev) =>
            prev.map((t) =>
              t.id === 't-1'
                ? {
                    ...t,
                    nameBangla: hp.nameBangla || t.nameBangla,
                    nameEnglish: hp.nameEnglish || t.nameEnglish,
                    email: hp.email || t.email,
                    qualification: hp.qualification !== undefined ? hp.qualification : t.qualification,
                    qualifications: hp.qualification !== undefined ? hp.qualification : t.qualifications,
                    joiningDate: hp.joiningDate || t.joiningDate,
                    photoUrl: hp.photoUrl || undefined,
                  }
                : t
            )
          );
          if (hp.nameBangla || hp.nameEnglish || hp.signatureUrl !== undefined) {
            setSchoolInfo((prev) => ({
              ...prev,
              headteacherNameBangla: hp.nameBangla || prev.headteacherNameBangla,
              headteacherNameEnglish: hp.nameEnglish || prev.headteacherNameEnglish,
              ...(hp.signatureUrl !== undefined ? { headteacherSignatureUrl: hp.signatureUrl || undefined } : {}),
            }));
          }
        }

        if (exRoutineRes.status === 'fulfilled' && exRoutineRes.value?.success && Array.isArray(exRoutineRes.value.examRoutines)) {
          if (exRoutineRes.value.examRoutines.length > 0) {
            setExamRoutines(exRoutineRes.value.examRoutines);
          }
        }

        if (exCfgRes.status === 'fulfilled' && exCfgRes.value?.success) {
          if (Array.isArray(exCfgRes.value.configs)) {
            setExamRoutineConfigs(exCfgRes.value.configs);
          }
          if (Array.isArray(exCfgRes.value.routineAuditLogs)) {
            setRoutineAuditLogs(exCfgRes.value.routineAuditLogs);
          }
          if (Array.isArray(exCfgRes.value.examRoutines) && exCfgRes.value.examRoutines.length > 0) {
            setExamRoutines(exCfgRes.value.examRoutines);
          }
        }

        if (statusRes.status === 'fulfilled' && statusRes.value?.success) {
          if (statusRes.value.accountStatuses) {
            setAccountStatuses(statusRes.value.accountStatuses);
            setTeachers((prev) =>
              prev.map((t) => {
                const st = statusRes.value.accountStatuses[t.id] || statusRes.value.accountStatuses[t.employeeId];
                if (st && st.isActive !== undefined) {
                  return { ...t, isSubAccountDisabled: !st.isActive };
                }
                return t;
              })
            );
          }
          if (Array.isArray(statusRes.value.deletedAccounts)) {
            setDeletedAccounts(statusRes.value.deletedAccounts);
          }
        }

        if (noticeRes.status === 'fulfilled' && noticeRes.value?.success) {
          const srvDeleted: string[] = Array.isArray(noticeRes.value.deletedNoticeIds)
            ? noticeRes.value.deletedNoticeIds
            : [];
          if (srvDeleted.length > 0) {
            setDeletedNoticeIds(srvDeleted);
            try {
              localStorage.setItem('ccs_deleted_notice_ids_v1', JSON.stringify(srvDeleted));
            } catch {}
            writeMirrorSyncAndIdb(MIRROR_KEYS.deletedNoticeIds, srvDeleted);
          }

          const srvNotices: Notice[] = Array.isArray(noticeRes.value.notices)
            ? noticeRes.value.notices.map((n: any) => ({
                id: n.id,
                titleBangla: n.titleBangla || '',
                titleEnglish: n.titleEnglish || n.titleBangla || '',
                contentBangla: n.contentBangla || '',
                contentEnglish: n.contentEnglish || n.contentBangla || '',
                date: n.date || (n.createdAt ? n.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
                createdAt: n.createdAt,
                updatedAt: n.updatedAt,
                republishedAt: n.republishedAt,
                category: n.category,
                targetAudience: n.targetAudience || 'all',
                targetClass: n.specificClass || n.targetClass,
                isUrgent: Boolean(n.isUrgent),
                authorName: n.publishedBy || n.authorName || 'অধ্যক্ষ মহোদয়ের কার্যালয়',
                attachmentName: n.attachmentName,
                approvalStatus: n.approvalStatus || 'approved',
                approvedBy: n.approvedBy,
                approvedAt: n.approvedAt,
                rejectedBy: n.rejectedBy,
                rejectedAt: n.rejectedAt,
                rejectionReason: n.rejectionReason,
                submittedByRole: n.submittedByRole,
                submittedByUserId: n.submittedByUserId,
                sendSmsRequested: Boolean(n.sendSmsRequested),
                smsSentAt: n.smsSentAt,
              }))
            : [];

          const activeRoleForNotices = currentUser?.role || currentRole;
          const deletedNoticeSet = new Set(srvDeleted);
          const localNoticesMirror =
            activeRoleForNotices === 'headteacher' || activeRoleForNotices === 'admin'
              ? readMirrorJson<Notice[]>(MIRROR_KEYS.notices, [`${LOCAL_STORAGE_KEY}_notices`], [])
              : [];
          const mergedNotices = mergeRecordsById(
            srvNotices,
            localNoticesMirror,
            (n) => n.id,
            deletedNoticeSet
          )
            .filter((n) => n?.id && !deletedNoticeSet.has(n.id))
            .sort((a, b) => {
              const tB = new Date(b.republishedAt || b.createdAt || b.date || 0).getTime();
              const tA = new Date(a.republishedAt || a.createdAt || a.date || 0).getTime();
              return tB - tA;
            });

          setNotices(mergedNotices);
          writeMirrorSyncAndIdb(MIRROR_KEYS.notices, mergedNotices);

          // Push any notices saved in IndexedDB/localStorage missing on a freshly restarted server
          const srvNoticeIdSet = new Set(srvNotices.map((n) => n.id));
          const missingNoticesOnServer = mergedNotices.filter((n) => !srvNoticeIdSet.has(n.id));
          if (
            missingNoticesOnServer.length > 0 &&
            (activeRoleForNotices === 'headteacher' || activeRoleForNotices === 'admin')
          ) {
            fetch('/api/system/auto-merge', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...authHeaders,
              },
              body: JSON.stringify({
                schoolNotices: missingNoticesOnServer,
                deletedNoticeIds: srvDeleted,
              }),
            }).catch(() => {});
          }

          if (noticeRes.value.noticeReadStatusByUser && typeof noticeRes.value.noticeReadStatusByUser === 'object') {
            setNoticeReadMap((prev) => {
              const next: Record<string, Record<string, string>> = { ...prev };
              Object.entries(noticeRes.value.noticeReadStatusByUser as Record<string, Record<string, string>>).forEach(
                ([uKey, map]) => {
                  next[uKey] = { ...(next[uKey] || {}), ...(map || {}) };
                }
              );
              try {
                localStorage.setItem('ccs_notice_read_status_v1', JSON.stringify(next));
              } catch {}
              writeMirrorSyncAndIdb(MIRROR_KEYS.noticeReadMap, next);
              return next;
            });
          }
        }

        if (notifRes.status === 'fulfilled' && notifRes.value?.success && Array.isArray(notifRes.value.notifications)) {
          const srvNotifs = [...(notifRes.value.notifications as InAppNotification[])].sort((a, b) => {
            const tb = new Date(b.createdAt || b.submittedAt || 0).getTime();
            const ta = new Date(a.createdAt || a.submittedAt || 0).getTime();
            return tb - ta;
          });
          setInAppNotifications(srvNotifs);
          try {
            localStorage.setItem(`${LOCAL_STORAGE_KEY}_in_app_notifications`, JSON.stringify(srvNotifs));
          } catch {}
          writeMirrorSyncAndIdb(MIRROR_KEYS.inAppNotifications, srvNotifs);
        }

        // Hydrate & merge students non-destructively (never replace non-empty local/IDB store with [])
        const activeToken = getActiveAuthToken();
        if (activeToken) {
          try {
            const srvStuRes = await fetch('/api/students', {
              headers: { Authorization: `Bearer ${activeToken}` },
            });
            if (srvStuRes.ok) {
              const srvStuData = await srvStuRes.json();
              if (Array.isArray(srvStuData.students)) {
                const srvCleared = Boolean(srvStuData.studentsCleared);
                const skipIds = new Set<string>(srvCleared ? Array.from(DUMMY_STUDENT_ID_SET) : []);
                const localStudents = readMirrorJson<Student[]>(
                  MIRROR_KEYS.students,
                  [`${LOCAL_STORAGE_KEY}_students`, 'ccs_school_management_state_v1_students'],
                  []
                ).filter((s) => s?.id && !skipIds.has(s.id) && s.status !== 'deleted');
                const activeRole = currentUser?.role || currentRole;
                const merged =
                  ['headteacher', 'admin', 'staff', 'teacher', 'assistant_headteacher'].includes(activeRole)
                    ? mergeRecordsById(srvStuData.students, localStudents, (s) => s.id, skipIds)
                    : srvStuData.students;
                setStudents(merged);
                try {
                  localStorage.setItem(`${LOCAL_STORAGE_KEY}_students`, JSON.stringify(merged));
                  localStorage.removeItem('ccs_school_management_state_v1_students');
                } catch {}
                writeMirrorSyncAndIdb(MIRROR_KEYS.students, merged);
              }
            }
          } catch {}
        }

        // Sync schedule & leave applications from server (with Bearer auth for role scoping)
        const [schedRes, leaveRes] = await Promise.allSettled([
          fetch('/api/schedule').then((r) => r.json()),
          fetch('/api/leave-applications', { headers: authHeaders }).then((r) => r.json()),
        ]);

        if (schedRes.status === 'fulfilled' && schedRes.value?.success && schedRes.value.schedule) {
          setSchedule((prev) => {
            const next = {
              ...prev,
              ...schedRes.value.schedule,
              teacherOpeningTime: schedRes.value.schedule.teacherOpeningTime || prev.teacherOpeningTime || prev.openingTime || '08:00',
              teacherClosingTime: schedRes.value.schedule.teacherClosingTime || schedRes.value.schedule.closingTime || prev.teacherClosingTime || prev.closingTime || '15:00',
              teacherAttendanceDeadline: schedRes.value.schedule.teacherAttendanceDeadline || prev.teacherAttendanceDeadline || '08:30',
            };
            try {
              localStorage.setItem(`${LOCAL_STORAGE_KEY}_schedule`, JSON.stringify(next));
            } catch {}
            writeMirrorSyncAndIdb(MIRROR_KEYS.schedule, next);
            return next;
          });
        }

        if (leaveRes.status === 'fulfilled' && leaveRes.value?.success && Array.isArray(leaveRes.value.leaveApplications)) {
          const srvLeaves = leaveRes.value.leaveApplications as LeaveApplication[];
          setLeaveApplications(srvLeaves);
          try {
            localStorage.setItem(`${LOCAL_STORAGE_KEY}_leave_applications`, JSON.stringify(srvLeaves));
          } catch {}
          writeMirrorSyncAndIdb(MIRROR_KEYS.leaveApplications, srvLeaves);
        }
      } catch (err) {
        console.warn('Initial server sync error:', err);
      }
    };

    syncServerData();
  }, [currentUser?.token, currentUser?.userId, isAuthChecking, isAuthenticated, lastAuthTransition?.nonce]);

  // Automatic page-hide/unload IndexedDB flush so zero unsaved records are lost
  useEffect(() => {
    if (!isAuthenticated || !currentUser?.token) return;
    const flushAllMirrors = () => {
      if (!hasHydratedServerRef.current && students.length === 0 && teachers.length === 0) return;
      writeMirrorBatch([
        { key: MIRROR_KEYS.students, value: students },
        { key: MIRROR_KEYS.teachers, value: teachers },
        { key: MIRROR_KEYS.results, value: results },
        { key: MIRROR_KEYS.studentAttendance, value: studentAttendance },
        { key: MIRROR_KEYS.teacherAttendance, value: teacherAttendance },
        { key: MIRROR_KEYS.staffAttendance, value: staffAttendance },
        { key: MIRROR_KEYS.notices, value: notices },
        { key: MIRROR_KEYS.certificates, value: certificates },
        { key: MIRROR_KEYS.leaveApplications, value: leaveApplications },
        { key: MIRROR_KEYS.admissionApplications, value: admissionApplications },
        { key: MIRROR_KEYS.inAppNotifications, value: inAppNotifications },
        { key: MIRROR_KEYS.feeReceipts, value: feeReceipts },
        { key: MIRROR_KEYS.schoolProfile, value: schoolInfo },
      ]).catch(() => {});
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flushAllMirrors();
    };
    window.addEventListener('beforeunload', flushAllMirrors);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('beforeunload', flushAllMirrors);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [
    isAuthenticated,
    currentUser?.token,
    students,
    teachers,
    results,
    studentAttendance,
    teacherAttendance,
    staffAttendance,
    notices,
    certificates,
    leaveApplications,
    admissionApplications,
    inAppNotifications,
    feeReceipts,
    schoolInfo,
  ]);

  // Re-sync scoped Applications & Guardian Link Requests whenever authenticated user changes
  useEffect(() => {
    if (!currentUser?.token) return;
    const token = currentUser.token;

    const loadUserScopedData = async () => {
      try {
        const [appsRes, linksRes] = await Promise.allSettled([
          fetch('/api/applications', { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()),
          fetch('/api/guardian/link-requests', { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()),
        ]);

        if (appsRes.status === 'fulfilled' && appsRes.value?.success && Array.isArray(appsRes.value.applications)) {
          setAdmissionApplications(appsRes.value.applications);
        }
        if (linksRes.status === 'fulfilled' && linksRes.value?.success && Array.isArray(linksRes.value.requests)) {
          setGuardianLinkRequests(linksRes.value.requests);
        }
        if (currentUser.role === 'guardian') {
          await refreshCurrentUserSession();
        }
      } catch {}
    };

    loadUserScopedData();
  }, [currentUser?.userId, currentUser?.token]);

  // Photo handlers
  const uploadStudentPhoto = async (studentId: string, photoData: string): Promise<{ success: boolean; message: string }> => {
    try {
      setStudentPhotos((prev) => ({ ...prev, [studentId]: photoData }));
      setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, photoUrl: photoData } : s)));
      const res = await fetch(`/api/photos/student/${studentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoData, updatedBy: schoolInfo.headteacherNameBangla || 'Headteacher' }),
      });
      const data = await res.json();
      return { success: true, message: data.message || 'শিক্ষার্থীর ছবি সফলভাবে সংরক্ষিত হয়েছে।' };
    } catch (e: any) {
      return { success: false, message: e.message || 'ছবি সংরক্ষণে ত্রুটি।' };
    }
  };

  const deleteStudentPhotoAction = async (studentId: string): Promise<{ success: boolean; message: string }> => {
    try {
      setStudentPhotos((prev) => {
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
      setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, photoUrl: undefined } : s)));
      await fetch(`/api/photos/student/${studentId}`, { method: 'DELETE' });
      return { success: true, message: 'শিক্ষার্থীর ছবি সফলভাবে সরানো হয়েছে।' };
    } catch (e: any) {
      return { success: false, message: e.message || 'ছবি মুছতে ত্রুটি।' };
    }
  };

  const uploadTeacherPhoto = async (teacherId: string, photoData: string): Promise<{ success: boolean; message: string }> => {
    try {
      setTeacherPhotos((prev) => ({ ...prev, [teacherId]: photoData }));
      setTeachers((prev) => prev.map((t) => (t.id === teacherId ? { ...t, photoUrl: photoData } : t)));
      const res = await fetch(`/api/photos/teacher/${teacherId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoData, updatedBy: schoolInfo.headteacherNameBangla || 'Headteacher' }),
      });
      const data = await res.json();
      return { success: true, message: data.message || 'শিক্ষকের ছবি সফলভাবে সংরক্ষিত হয়েছে।' };
    } catch (e: any) {
      return { success: false, message: e.message || 'ছবি সংরক্ষণে ত্রুটি।' };
    }
  };

  const deleteTeacherPhotoAction = async (teacherId: string): Promise<{ success: boolean; message: string }> => {
    try {
      setTeacherPhotos((prev) => {
        const next = { ...prev };
        delete next[teacherId];
        return next;
      });
      setTeachers((prev) => prev.map((t) => (t.id === teacherId ? { ...t, photoUrl: undefined } : t)));
      await fetch(`/api/photos/teacher/${teacherId}`, { method: 'DELETE' });
      return { success: true, message: 'শিক্ষকের ছবি সফলভাবে সরানো হয়েছে।' };
    } catch (e: any) {
      return { success: false, message: e.message || 'ছবি মুছতে ত্রুটি।' };
    }
  };

  // Student Profile Documents Handlers
  const getStudentDocuments = async (studentId: string): Promise<StudentProfileDoc[]> => {
    try {
      const res = await fetch(`/api/students/${studentId}/documents`);
      const data = await res.json();
      if (data.success && Array.isArray(data.documents)) {
        setStudentDocuments((prev) => ({ ...prev, [studentId]: data.documents }));
        return data.documents;
      }
    } catch (e) {
      console.warn('Failed to load student documents:', e);
    }
    return studentDocuments[studentId] || [];
  };

  const saveStudentDocument = async (
    studentId: string,
    docType: 'birth_certificate' | 'father_nid' | 'mother_nid',
    fileData: string,
    fileName: string,
    mimeType?: string,
    fileSize?: number
  ): Promise<{ success: boolean; message: string; document?: StudentProfileDoc }> => {
    try {
      const res = await fetch(`/api/students/${studentId}/documents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docType,
          fileData,
          fileName,
          mimeType: mimeType || 'image/jpeg',
          fileSize: fileSize || fileData.length,
          uploadedBy: schoolInfo.headteacherNameBangla || 'Headteacher',
        }),
      });
      const data = await res.json();
      if (data.success && data.document) {
        setStudentDocuments((prev) => {
          const currentList = prev[studentId] ? [...prev[studentId]] : [];
          const idx = currentList.findIndex((d) => d.docType === docType);
          if (idx >= 0) {
            currentList[idx] = data.document;
          } else {
            currentList.push(data.document);
          }
          return { ...prev, [studentId]: currentList };
        });
        return { success: true, message: data.message, document: data.document };
      }
      return { success: false, message: data.error || 'ডকুমেন্ট আপলোড ব্যর্থ হয়েছে।' };
    } catch (e: any) {
      return { success: false, message: e.message || 'ডকুমেন্ট সংরক্ষণে ত্রুটি।' };
    }
  };

  const deleteStudentDocumentAction = async (studentId: string, docType: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/students/${studentId}/documents/${docType}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setStudentDocuments((prev) => {
          const currentList = (prev[studentId] || []).filter((d) => d.docType !== docType);
          return { ...prev, [studentId]: currentList };
        });
        return { success: true, message: data.message };
      }
      return { success: false, message: data.error || 'ডকুমেন্ট মুছতে ব্যর্থ হয়েছে।' };
    } catch (e: any) {
      return { success: false, message: e.message || 'ডকুমেন্ট মুছতে ত্রুটি।' };
    }
  };

  const verifyStudentDocumentAction = async (studentId: string, docType: string): Promise<{ success: boolean; message: string; document?: StudentProfileDoc }> => {
    try {
      const res = await fetch(`/api/students/${studentId}/documents/${docType}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verifiedBy: schoolInfo.headteacherNameBangla || 'Md. Sohel Rana (Headteacher)' }),
      });
      const data = await res.json();
      if (data.success && data.document) {
        setStudentDocuments((prev) => {
          const currentList = (prev[studentId] || []).map((d) => (d.docType === docType ? data.document : d));
          return { ...prev, [studentId]: currentList };
        });
        return { success: true, message: data.message, document: data.document };
      }
      return { success: false, message: data.error || 'ডকুমেন্ট যাচাইয়ে ত্রুটি।' };
    } catch (e: any) {
      return { success: false, message: e.message || 'ডকুমেন্ট যাচাইয়ে সমস্যা।' };
    }
  };

  // Account Management & Archival Deletion Handlers
  const updateAccountStatus = async (
    type: 'student' | 'teacher' | 'staff' | 'guardian',
    id: string,
    nextState: boolean | 'active' | 'inactive' | 'suspended',
    reason?: string
  ): Promise<{ success: boolean; message: string }> => {
    const resolvedStatus: 'active' | 'inactive' | 'suspended' =
      typeof nextState === 'string'
        ? nextState
        : nextState === false
        ? 'inactive'
        : 'active';
    const isActive = resolvedStatus === 'active';

    try {
      const res = await fetch(`/api/accounts/${type}/${id}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(getActiveAuthToken() ? { Authorization: `Bearer ${getActiveAuthToken()}` } : {}),
        },
        body: JSON.stringify({
          isActive,
          status: resolvedStatus,
          reason,
          updatedBy: getActorName(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAccountStatuses((prev) => ({
          ...prev,
          [id]: {
            isActive,
            status: resolvedStatus,
            reason,
          },
        }));
        if (type === 'teacher') {
          setTeachers((prev) =>
            prev.map((t) =>
              t.id === id || t.employeeId === id
                ? { ...t, status: resolvedStatus, isSubAccountDisabled: !isActive }
                : t
            )
          );
          setTeacherAccounts((prev) =>
            prev.map((a) => (a.teacherId === id || a.id === id ? { ...a, isActive } : a))
          );
        } else if (type === 'student') {
          setStudents((prev) =>
            prev.map((s) => (s.id === id || s.admissionNo === id ? { ...s, status: resolvedStatus } : s))
          );
        } else if (type === 'staff') {
          setStaffMembers((prev) =>
            prev.map((s) => (s.id === id || s.employeeId === id ? { ...s, status: resolvedStatus } : s))
          );
        } else if (type === 'guardian') {
          setGuardianProfiles((prev) =>
            prev.map((g) => (g.id === id ? { ...g, status: resolvedStatus } : g))
          );
          setGuardianAccountsList((prev) =>
            prev.map((g) => (g.userId === id || g.id === id ? { ...g, status: resolvedStatus } : g))
          );
        }
        refreshDashboardSummary();
        return { success: true, message: data.message };
      }
      return { success: false, message: data.error || (language === 'bn' ? 'স্ট্যাটাস পরিবর্তনে ত্রুটি।' : 'Failed to update account status.') };
    } catch (e: any) {
      return { success: false, message: e.message || (language === 'bn' ? 'সার্ভার সমস্যা।' : 'Server error.') };
    }
  };

  const deleteAccountArchival = async (
    type: 'student' | 'teacher',
    id: string,
    name: string,
    reason: string
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/accounts/${type}/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          reason,
          deletedBy: schoolInfo.headteacherNameBangla || 'Headteacher',
          archiveSummary: { preserved: true, timestamp: new Date().toISOString() },
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAccountStatuses((prev) => ({
          ...prev,
          [id]: {
            isActive: false,
            status: 'archived',
            reason,
          },
        }));
        if (type === 'teacher') {
          setTeachers((prev) =>
            prev.map((t) => (t.id === id || t.employeeId === id ? { ...t, isSubAccountDisabled: true } : t))
          );
        }
        if (data.deletionLog) {
          setDeletedAccounts((prev) => [data.deletionLog, ...prev]);
        }
        addAudit(
          `${type === 'student' ? 'Student' : 'Teacher'} Account Soft-Deleted & Archived`,
          'settings',
          `Archived ${type} ${name} (ID: ${id}). Historical attendance, fees, marks preserved. Reason: ${reason}`
        );
        return { success: true, message: data.message };
      }
      return { success: false, message: data.error || (language === 'bn' ? 'অ্যাকাউন্ট আর্কাইভ/ডিলিট করতে ব্যর্থ হয়েছে।' : 'Failed to archive/delete account.') };
    } catch (e: any) {
      return { success: false, message: e.message || (language === 'bn' ? 'সার্ভার সমস্যা।' : 'Server error.') };
    }
  };

  const requestAssistantDeletionOtp = async (): Promise<{ success: boolean; message: string; maskedMobile?: string }> => {
    try {
      const res = await fetch('/api/accounts/teacher/delete-assistant/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (data.success) {
        return { success: true, message: data.message, maskedMobile: data.maskedMobile };
      }
      return { success: false, message: data.error || (language === 'bn' ? 'ওটিপি পাঠাতে সমস্যা হয়েছে।' : 'Failed to send OTP.') };
    } catch (e: any) {
      return { success: false, message: e.message || (language === 'bn' ? 'সার্ভার সংযোগ ত্রুটি।' : 'Server connection error.') };
    }
  };

  const deleteAssistantTeacherAccount = async (
    teacherId: string,
    authData: { authMethod: 'password' | 'otp'; password?: string; otp?: string; reason: string }
  ): Promise<{ success: boolean; message: string; deletionLog?: DeletedAccountRecord }> => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message: language === 'bn'
          ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক সহকারী শিক্ষক একাউন্ট মুছে ফেলতে পারেন।'
          : 'Unauthorized: Only Admin or Headteacher can delete Assistant Teacher accounts.',
      };
    }

    try {
      const token = getActiveAuthToken();
      const res = await fetch('/api/accounts/teacher/delete-assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          teacherId,
          authMethod: authData.authMethod,
          password: authData.password,
          otp: authData.otp,
          reason: authData.reason,
          deletedBy: 'Md. Sohel Rana (Headteacher)',
        }),
      });

      const data = await res.json();
      if (data.success) {
        setAccountStatuses((prev) => ({
          ...prev,
          [teacherId]: {
            isActive: false,
            status: 'deleted',
            reason: authData.reason,
          },
        }));

        setTeachers((prev) =>
          prev.filter((t) => {
            if (t.id === 't-1' || t.employeeId === 't-1') return true;
            return t.id !== teacherId && t.employeeId !== teacherId;
          })
        );
        setTeacherAccounts((prev) =>
          prev.filter((a) => a.teacherId !== teacherId && a.id !== teacherId)
        );

        if (data.deletionLog) {
          setDeletedAccounts((prev) => [data.deletionLog, ...prev]);
        }

        await refreshDashboardSummary();

        addAudit(
          'Assistant Teacher Account Deleted',
          'settings',
          `Permanently deleted Assistant Teacher account for ${teacherId}. Revoked active sessions. Reason: ${authData.reason}`
        );

        return { success: true, message: data.message, deletionLog: data.deletionLog };
      }
      return { success: false, message: data.error || (language === 'bn' ? 'অ্যাকাউন্ট অপসারণ ব্যর্থ হয়েছে।' : 'Failed to delete account.') };
    } catch (e: any) {
      return { success: false, message: e.message || (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি।' : 'Server connection error.') };
    }
  };

  const deleteAllAssistantTeachers = async (
    reason?: string
  ): Promise<{ success: boolean; message: string; removedTeachersCount?: number }> => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message: language === 'bn'
          ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক সকল সহকারী শিক্ষক অপসারণ করতে পারেন।'
          : 'Unauthorized: Only Admin or Headteacher can delete Assistant Teacher accounts.',
      };
    }
    try {
      const token = getActiveAuthToken();
      const res = await fetch('/api/accounts/teacher/delete-all-assistants', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          reason: reason || 'সকল সহকারী শিক্ষক অ্যাকাউন্ট স্থায়ীভাবে অপসারণ',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          message: data?.error || (language === 'bn' ? 'সহকারী শিক্ষক অপসারণ ব্যর্থ হয়েছে।' : 'Failed to remove assistant teachers.'),
        };
      }

      setTeachers((prev) =>
        prev.filter((t) => {
          const cleanMob = (t.mobile || '').replace(/\D/g, '').slice(-11);
          const htMob = (headteacherProfile?.mobile || '01324221733').replace(/\D/g, '').slice(-11);
          return t.id === 't-1' || t.employeeId === 't-1' || (htMob && cleanMob === htMob);
        })
      );
      setTeacherAccounts([]);
      setPendingRegistrations((prev) => prev.filter((r) => r.accountType !== 'teacher'));
      await refreshDashboardSummary();

      addAudit(
        'All Assistant Teacher Accounts Deleted',
        'settings',
        `Permanently deleted ${data.removedTeachersCount ?? 0} assistant teacher profiles & credentials.`
      );
      return {
        success: true,
        message: data.message,
        removedTeachersCount: data.removedTeachersCount,
      };
    } catch (e: any) {
      return {
        success: false,
        message: e?.message || (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি।' : 'Server connection error.'),
      };
    }
  };

  // In-App Notifications Handlers
  const refreshLeaveAndNotifications = async (): Promise<void> => {
    const token = getActiveAuthToken();
    if (!token) return;
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    try {
      const [leaveRes, notifRes] = await Promise.allSettled([
        fetch('/api/leave-applications', { headers }).then((r) => r.json()),
        fetch('/api/in-app-notifications', { headers }).then((r) => r.json()),
      ]);
      if (leaveRes.status === 'fulfilled' && leaveRes.value?.success && Array.isArray(leaveRes.value.leaveApplications)) {
        setLeaveApplications(leaveRes.value.leaveApplications);
      }
      if (notifRes.status === 'fulfilled' && notifRes.value?.success && Array.isArray(notifRes.value.notifications)) {
        setInAppNotifications(notifRes.value.notifications);
      }
    } catch {}
  };

  const markInAppNotificationRead = async (notifId: string): Promise<void> => {
    const readerKey = currentUser?.userId || currentRole || 'current_user';
    setInAppNotifications((prev) =>
      prev.map((n) =>
        n.id === notifId
          ? {
              ...n,
              isReadBy: Array.from(new Set([...(n.isReadBy || []), readerKey, currentRole || ''].filter(Boolean))),
            }
          : n
      )
    );
    try {
      const token = getActiveAuthToken();
      await fetch(`/api/in-app-notifications/${encodeURIComponent(notifId)}/read`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userId: readerKey }),
      });
    } catch {}
  };

  const markAllInAppNotificationsRead = async (): Promise<void> => {
    const readerKey = currentUser?.userId || currentRole || 'current_user';
    setInAppNotifications((prev) =>
      prev.map((n) => ({
        ...n,
        isReadBy: Array.from(new Set([...(n.isReadBy || []), readerKey, currentRole || ''].filter(Boolean))),
      }))
    );
    try {
      const token = getActiveAuthToken();
      await fetch('/api/in-app-notifications/read-all', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userId: readerKey }),
      });
    } catch {}
  };

  // Notification Handlers (Handles In-App notices & Profile notifications)
  const markNotificationRead = async (notifId: string): Promise<void> => {
    await markInAppNotificationRead(notifId);

    // 2. Profile Notifications
    setProfileNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
    );
    try {
      fetch(`/api/profile-notifications/${notifId}/read`, { method: 'PUT' });
    } catch {}
  };

  const markAllNotificationsRead = async (role?: UserRole): Promise<void> => {
    const activeRole = role || currentRole;
    await markAllInAppNotificationsRead();

    // 2. Profile Notifications
    setProfileNotifications((prev) =>
      prev.map((n) => (!activeRole || n.recipientRole === activeRole ? { ...n, isRead: true } : n))
    );
    try {
      fetch('/api/profile-notifications/read-all', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: activeRole }),
      });
    } catch {}
  };

  const isDateHolidayOrOff = (dateStr: string) => {
    if (!dateStr) return { isOff: false, isWeeklyHoliday: false, isAcademicHoliday: false };
    const parseLocalYMD = (raw: string): Date => {
      const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (m) {
        return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      }
      return new Date(raw);
    };
    const dateObj = parseLocalYMD(dateStr);
    if (Number.isNaN(dateObj.getTime())) {
      return { isOff: false, isWeeklyHoliday: false, isAcademicHoliday: false };
    }
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayOfWeek = dayNames[dateObj.getDay()];

    const isWeeklyHoliday = (weeklyHolidayPolicy?.weeklyHolidays || ['Friday']).includes(dayOfWeek);

    const targetTime = dateObj.getTime();
    const matchedHoliday = (academicHolidays || []).find((h) => {
      const start = parseLocalYMD(h.startDate).getTime();
      const end = parseLocalYMD(h.endDate).getTime();
      return targetTime >= start && targetTime <= end;
    });

    const isAcademicHoliday = !!matchedHoliday;
    const isOff = isWeeklyHoliday || isAcademicHoliday;

    return {
      isOff,
      isWeeklyHoliday,
      isAcademicHoliday,
      holidayTitle: matchedHoliday?.titleBangla,
      holidayTitleEnglish: matchedHoliday?.titleEnglish,
      holidayCategory: matchedHoliday?.category,
    };
  };

  const addAcademicHoliday = async (holiday: Omit<AcademicHoliday, 'id'>) => {
    try {
      const res = await fetch('/api/academic-holidays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(holiday),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || (language === 'bn' ? 'ছুটি যুক্ত করা ব্যর্থ হয়েছে।' : 'Failed to add holiday.') };
      }
      setAcademicHolidays((prev) => [...prev, data.holiday].sort((a, b) => a.startDate.localeCompare(b.startDate)));
      addAudit('Academic Holiday Added', 'settings', `Official holiday added: ${data.holiday.titleEnglish || data.holiday.titleBangla} (${data.holiday.startDate} to ${data.holiday.endDate})`);
      return { success: true, message: data.message, holiday: data.holiday };
    } catch (err: any) {
      return { success: false, message: (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি: ' : 'Server connection error: ') + err.message };
    }
  };

  const updateAcademicHoliday = async (id: string, updates: Partial<AcademicHoliday>) => {
    try {
      const res = await fetch(`/api/academic-holidays/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || (language === 'bn' ? 'ছুটি হালনাগাদ ব্যর্থ হয়েছে।' : 'Failed to update holiday.') };
      }
      setAcademicHolidays((prev) => prev.map((h) => (h.id === id ? data.holiday : h)).sort((a, b) => a.startDate.localeCompare(b.startDate)));
      addAudit('Academic Holiday Updated', 'settings', `Holiday updated: ${data.holiday.titleEnglish || data.holiday.titleBangla}`);
      return { success: true, message: data.message, holiday: data.holiday };
    } catch (err: any) {
      return { success: false, message: (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি: ' : 'Server connection error: ') + err.message };
    }
  };

  const deleteAcademicHoliday = async (id: string) => {
    try {
      const res = await fetch(`/api/academic-holidays/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || (language === 'bn' ? 'ছুটি মুছে ফেলা ব্যর্থ হয়েছে।' : 'Failed to delete holiday.') };
      }
      setAcademicHolidays((prev) => prev.filter((h) => h.id !== id));
      addAudit('Academic Holiday Deleted', 'settings', `Holiday deleted (ID: ${id})`);
      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, message: (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি: ' : 'Server connection error: ') + err.message };
    }
  };

  const importOfficialHolidays = async () => {
    try {
      const res = await fetch('/api/academic-holidays/import-official-list', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || (language === 'bn' ? 'গেজেট আমদানি ব্যর্থ হয়েছে।' : 'Failed to import gazette.'), addedCount: 0 };
      }
      if (Array.isArray(data.holidays)) {
        setAcademicHolidays(data.holidays);
      }
      addAudit('Official Gazette Holidays Imported', 'settings', `Official Gazette 2026 holidays imported (${data.addedCount} added)`);
      return { success: true, message: data.message, addedCount: data.addedCount || 0 };
    } catch (err: any) {
      return { success: false, message: (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি: ' : 'Server connection error: ') + err.message, addedCount: 0 };
    }
  };

  const uploadHolidayDocument = async (doc: { title: string; fileName: string; fileData: string; fileSize?: number; mimeType?: string; year?: string; gazetteNumber?: string; description?: string }) => {
    try {
      const res = await fetch('/api/holiday-documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...doc, uploadedBy: getActorName() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || (language === 'bn' ? 'পরিপত্র আপলোড ব্যর্থ হয়েছে।' : 'Failed to upload circular.') };
      }
      setHolidayDocuments((prev) => [data.document, ...prev]);
      addAudit('Holiday Circular Uploaded', 'settings', `Holiday circular uploaded: ${doc.title} (${doc.fileName})`);
      return { success: true, message: data.message, document: data.document };
    } catch (err: any) {
      return { success: false, message: (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি: ' : 'Server connection error: ') + err.message };
    }
  };

  const deleteHolidayDocument = async (id: string) => {
    try {
      const res = await fetch(`/api/holiday-documents/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || (language === 'bn' ? 'পরিপত্র অপসারণ ব্যর্থ হয়েছে।' : 'Failed to delete circular.') };
      }
      setHolidayDocuments((prev) => prev.filter((d) => d.id !== id));
      addAudit('Holiday Circular Deleted', 'settings', `Holiday circular deleted (ID: ${id})`);
      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, message: (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি: ' : 'Server connection error: ') + err.message };
    }
  };

  const updateWeeklyHolidayPolicy = async (policy: Partial<WeeklyHolidayPolicy>) => {
    try {
      const res = await fetch('/api/weekly-holiday-policy', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...policy, updatedBy: getActorName() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || (language === 'bn' ? 'সাপ্তাহিক ছুটির পলিসি আপডেট ব্যর্থ হয়েছে।' : 'Failed to update weekly holiday policy.') };
      }
      setWeeklyHolidayPolicy(data.policy);
      addAudit('Weekly Holiday Policy Updated', 'settings', `Weekly holidays: ${data.policy.weeklyHolidays.join(', ')}`);
      return { success: true, message: data.message, policy: data.policy };
    } catch (err: any) {
      return { success: false, message: (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি: ' : 'Server connection error: ') + err.message };
    }
  };

  const addExamSchedule = async (
    exam: Partial<Exam>,
    overrideOpts?: { allowOverlapOverride?: boolean; overlapOverrideReason?: string; allowHolidayOverride?: boolean; holidayOverrideReason?: string }
  ) => {
    try {
      const res = await fetch('/api/exam-schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...exam, ...overrideOpts, createdBy: getActorName() }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          message: data.message || data.error || (language === 'bn' ? 'পরীক্ষার সময়সূচি তৈরি ব্যর্থ হয়েছে।' : 'Failed to create exam schedule.'),
          warning: data.warning,
          overlap: data.overlap,
          holidayConflict: data.holidayConflict,
          overlappingExam: data.overlappingExam,
          holiday: data.holiday,
        };
      }
      setExams((prev) => [...prev, data.exam].sort((a, b) => (a.startDate || '').localeCompare(b.startDate || '')));
      addAudit('Exam Schedule Created', 'examination', `Exam schedule created: ${data.exam.nameEnglish || data.exam.nameBangla} (${data.exam.startDate} - ${data.exam.endDate})`);
      return { success: true, message: data.message, exam: data.exam };
    } catch (err: any) {
      return { success: false, message: (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি: ' : 'Server connection error: ') + err.message };
    }
  };

  const updateExamSchedule = async (
    id: string,
    updates: Partial<Exam>,
    changeReason?: string,
    overrideOpts?: { allowOverlapOverride?: boolean; overlapOverrideReason?: string; allowHolidayOverride?: boolean; holidayOverrideReason?: string }
  ) => {
    try {
      const res = await fetch(`/api/exam-schedules/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...updates,
          changeReason,
          changedBy: getActorName(),
          ...overrideOpts,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          message: data.message || data.error || (language === 'bn' ? 'পরীক্ষার সময়সূচি হালনাগাদ ব্যর্থ হয়েছে।' : 'Failed to update exam schedule.'),
          warning: data.warning,
          overlap: data.overlap,
          holidayConflict: data.holidayConflict,
          overlappingExam: data.overlappingExam,
          holiday: data.holiday,
        };
      }
      setExams((prev) => prev.map((ex) => (ex.id === id ? data.exam : ex)).sort((a, b) => (a.startDate || '').localeCompare(b.startDate || '')));
      addAudit('Exam Schedule Updated', 'examination', `Exam schedule updated: ${data.exam.nameEnglish || data.exam.nameBangla}`);
      return { success: true, message: data.message, exam: data.exam };
    } catch (err: any) {
      return { success: false, message: (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি: ' : 'Server connection error: ') + err.message };
    }
  };

  const publishExamResultsSchedule = async (
    id: string,
    publicationStatus: ResultPublicationStatus,
    reason?: string,
    note?: string
  ) => {
    try {
      const res = await fetch(`/api/exam-schedules/${id}/result-publication`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          publicationStatus,
          authorizedBy: getActorName(),
          reason,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || (language === 'bn' ? 'ফলাফল প্রকাশনা প্রক্রিয়া ব্যর্থ হয়েছে।' : 'Failed to publish exam results.') };
      }
      setExams((prev) => prev.map((ex) => (ex.id === id ? data.exam : ex)));
      addAudit(
        'Result Publication Status Changed',
        'examination',
        `Result publication status: ${publicationStatus.toUpperCase()} - ${data.exam.nameEnglish || data.exam.nameBangla} (By: ${getActorName()})`
      );
      return { success: true, message: data.message, exam: data.exam };
    } catch (err: any) {
      return { success: false, message: (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি: ' : 'Server connection error: ') + err.message };
    }
  };

  const cancelExamSchedule = async (id: string, cancellationReason: string) => {
    try {
      const res = await fetch(`/api/exam-schedules/${id}/cancel`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cancellationReason,
          cancellationBy: getActorName(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || (language === 'bn' ? 'পরীক্ষা বাতিল ব্যর্থ হয়েছে।' : 'Failed to cancel exam schedule.') };
      }
      setExams((prev) => prev.map((ex) => (ex.id === id ? data.exam : ex)));
      addAudit('Exam Schedule Cancelled', 'examination', `Exam cancelled: ${data.exam.nameEnglish || data.exam.nameBangla}. Reason: ${cancellationReason}`);
      return { success: true, message: data.message, exam: data.exam };
    } catch (err: any) {
      return { success: false, message: (language === 'bn' ? 'সার্ভার সংযোগে ত্রুটি: ' : 'Server connection error: ') + err.message };
    }
  };

  // Assign Student Group (A / B)
  const assignStudentGroup = (studentId: string, group: 'Group A' | 'Group B') => {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, group } : s))
    );
    addAudit(
      'Student Group Assigned',
      'admission',
      `Assigned student ID ${studentId} to ${group}`
    );
  };

  const bulkAssignStudentGroup = (studentIds: string[], group: 'Group A' | 'Group B') => {
    const idSet = new Set(studentIds);
    setStudents((prev) =>
      prev.map((s) => (idSet.has(s.id) ? { ...s, group } : s))
    );
    addAudit(
      'Bulk Student Group Assigned',
      'admission',
      `Bulk assigned ${studentIds.length} students to ${group}`
    );
  };

  // Update Campus Geofence Configuration
  const updateCampusConfig = async (updates: Partial<CampusLocationConfig>): Promise<{ success: boolean; message: string }> => {
    try {
      const token = getActiveAuthToken();
      const res = await fetch('/api/attendance/campus-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-App-Language': language,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || (language === 'bn' ? 'ক্যাম্পাস তথ্য হালনাগাদ ব্যর্থ হয়েছে।' : 'Failed to update campus configuration.') };
      }
      setCampusConfig(data.campusConfig);
      try {
        localStorage.setItem(`${LOCAL_STORAGE_KEY}_campus_config`, JSON.stringify(data.campusConfig));
      } catch {}
      writeMirrorSyncAndIdb(MIRROR_KEYS.campusConfig, data.campusConfig);
      addAudit(
        'Campus Geofence Calibrated',
        'settings',
        `Calibrated campus GPS: Lat ${data.campusConfig.latitude}, Lng ${data.campusConfig.longitude}, Radius ${data.campusConfig.radiusMeters}m, GPS=${data.campusConfig.gpsEnabled !== false}`
      );
      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, message: err.message || (language === 'bn' ? 'সার্ভার সমস্যা।' : 'Server error.') };
    }
  };

  // Run Auto-Absence Schedule Now
  const runAutoAbsenceScheduleNow = async (
    force: boolean = true,
    target: 'all' | 'students' | 'teachers' = 'all'
  ): Promise<{ success: boolean; message: string; markedAbsent?: number; markedLeave?: number }> => {
    try {
      const token = getActiveAuthToken();
      if (!token) {
        return {
          success: false,
          message: language === 'bn' ? 'অননুমোদিত: অনুগ্রহ করে পুনরায় লগইন করুন।' : 'Unauthorized: Please sign in first.',
        };
      }
      const res = await fetch('/api/attendance/auto-absence/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ force, target, executedBy: getActorName() }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || (language === 'bn' ? 'অটো-অ্যাবসেন্ট প্রক্রিয়া সম্পন্ন হয়নি।' : 'Auto-absence process failed.') };
      }

      if (Array.isArray(data.logs)) {
        setAutoAbsenceLogs(data.logs);
      }

      // Refresh student, teacher, and staff attendance records from server with Authorization header
      await refreshAttendanceRecords();

      addAudit(
        'Auto-Absence Triggered',
        'attendance',
        `Executed automatic absence evaluation (${target}): ${data.message}`
      );

      return {
        success: true,
        message: data.message,
        markedAbsent: (data.result?.log?.markedAbsent || 0) + (data.result?.log?.teacherMarkedAbsent || 0),
        markedLeave: (data.result?.log?.markedLeave || 0) + (data.result?.log?.teacherMarkedLeave || 0),
      };
    } catch (err: any) {
      return { success: false, message: err.message || (language === 'bn' ? 'অটো-অ্যাবসেন্ট চালাতে সমস্যা হয়েছে।' : 'Error running auto-absence check.') };
    }
  };

  // Correct Attendance Record (Headteacher ONLY with mandatory audit trail)
  const correctAttendanceRecord = async (
    recordId: string,
    isTeacher: boolean,
    newStatus: AttendanceStatus | 'on_leave',
    reason: string
  ): Promise<{ success: boolean; message: string }> => {
    if ((currentRole !== 'headteacher' && currentRole !== 'admin') || !isAuthenticated) {
      return {
        success: false,
        message: language === 'bn'
          ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক চূড়ান্ত হাজিরা সংশোধন করতে পারবেন।'
          : 'Unauthorized: Only Admin or Headteacher can edit finalized attendance records.',
      };
    }
    if (!reason || !reason.trim()) {
      return {
        success: false,
        message: language === 'bn'
          ? 'উপস্থিতি সংশোধনের জন্য সুনির্দিষ্ট কারণ উল্লেখ করা বাধ্যতামূলক।'
          : 'A specific reason is required to correct an attendance record.',
      };
    }

    try {
      const isStaffRec = recordId.startsWith('stf-att-');
      const endpoint = isStaffRec
        ? `/api/attendance/staff-records/${recordId}/correct`
        : `/api/attendance/records/${recordId}/correct`;

      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentUser?.token || 'session-ht-default'}`,
        },
        body: JSON.stringify({ newStatus, reason, isTeacher, correctedBy: getActorName() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || (language === 'bn' ? 'সংশোধন ব্যর্থ হয়েছে।' : 'Correction failed.') };
      }

      if (isStaffRec) {
        setStaffAttendance((prev) => {
          const exists = prev.some((r) => r.id === recordId);
          return exists ? prev.map((r) => (r.id === recordId ? data.record : r)) : [...prev, data.record];
        });
      } else if (isTeacher) {
        setTeacherAttendance((prev) => {
          const exists = prev.some((r) => r.id === recordId);
          return exists ? prev.map((r) => (r.id === recordId ? data.record : r)) : [...prev, data.record];
        });
      } else {
        setStudentAttendance((prev) => {
          const exists = prev.some((r) => r.id === recordId);
          return exists ? prev.map((r) => (r.id === recordId ? data.record : r)) : [...prev, data.record];
        });
      }

      addAudit(
        'Attendance Corrected',
        'attendance',
        `Corrected attendance record ${recordId} to ${newStatus}. Reason: ${reason}`
      );

      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, message: err.message || (language === 'bn' ? 'সার্ভার সমস্যা।' : 'Server error.') };
    }
  };

  // Fetch Unified Daily Attendance Reports (Present, Late, Absent + Class-wise)
  const fetchDailyAttendanceReports = async (params: {
    date: string;
    classId?: string;
    section?: string;
    category?: 'all' | 'students' | 'teachers';
  }): Promise<DailyAbsenceReportData | null> => {
    try {
      const qs = new URLSearchParams();
      qs.set('date', params.date);
      if (params.classId) qs.set('classId', params.classId);
      if (params.section) qs.set('section', params.section);
      if (params.category) qs.set('category', params.category);
      const res = await fetch(`/api/attendance/daily-reports?${qs.toString()}`);
      if (!res.ok) return null;
      const data = await res.json();
      return data?.success ? data.report : null;
    } catch {
      return null;
    }
  };

  const fetchDailyAbsenceReport = fetchDailyAttendanceReports;

  // Fetch Monthly Absence Report (All Classes, Exact Absence Dates, Class-wise Totals, Guardian Mobile)
  const fetchMonthlyAbsenceReport = async (params: {
    year: number;
    month: number; // 1-12
    classId?: string;
    section?: string;
  }): Promise<MonthlyAbsenceReportData | null> => {
    try {
      const qs = new URLSearchParams();
      qs.set('year', String(params.year));
      qs.set('month', String(params.month));
      if (params.classId) qs.set('classId', params.classId);
      if (params.section) qs.set('section', params.section);
      const res = await fetch(`/api/attendance/monthly-absence-report?${qs.toString()}`);
      if (!res.ok) return null;
      const data = await res.json();
      return data?.success ? data.report : null;
    } catch {
      return null;
    }
  };

  // Leave Applications Handlers (Full-Day & Partial Hourly Leave + Offline Fallback + Status & Decision Notifications)
  const addLeaveApplication = async (
    appData: Omit<LeaveApplication, 'id' | 'status' | 'appliedAt'>
  ): Promise<{ success: boolean; message: string; leaveApplication?: LeaveApplication }> => {
    const token = getActiveAuthToken();
    const leaveDate = appData.leaveDate || appData.startDate || getDhakaNow().dateISO;
    const endDate = appData.endDate || leaveDate;
    const dailyHours =
      schedule.dailyWorkingHours ||
      calculateDailyWorkingHours(
        schedule.openingTime || '08:00',
        schedule.teacherClosingTime || schedule.closingTime || '15:00'
      );
    const computed = computeLeaveDaysAndHours(
      {
        startDate: leaveDate,
        endDate,
        leaveDurationType: appData.leaveDurationType,
        leaveDurationHours: appData.leaveDurationHours,
      },
      dailyHours
    );
    const isPartial =
      appData.leaveDurationType === 'partial_hours' ||
      (Boolean(appData.leaveDurationHours) && appData.leaveDurationType !== 'full_day');
    const payload = {
      ...appData,
      leaveDurationType: (isPartial ? 'partial_hours' : 'full_day') as 'partial_hours' | 'full_day',
      leaveDate,
      startDate: appData.startDate || leaveDate,
      endDate,
      ...(isPartial ? { leaveDurationHours: appData.leaveDurationHours || computed.hours } : {}),
      leaveHours: appData.leaveHours || computed.hours,
      totalDays: appData.totalDays || computed.days,
      submittedByRole: appData.submittedByRole || currentRole,
      submittedByUserId: appData.submittedByUserId || currentUser?.userId,
      submittedByName: appData.submittedByName || currentUser?.name,
    };

    try {
      const res = await fetch('/api/leave-applications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        return {
          success: false,
          message:
            data?.error ||
            (language === 'bn' ? 'ছুটির আবেদন জমা দেওয়া যায়নি।' : 'Failed to submit leave application.'),
        };
      }
      if (data.leaveApplication) {
        setLeaveApplications((prev) => {
          const next = [data.leaveApplication, ...prev.filter((x) => x.id !== data.leaveApplication.id)];
          try {
            localStorage.setItem(`${LOCAL_STORAGE_KEY}_leave_applications`, JSON.stringify(next));
          } catch {}
          writeMirrorSyncAndIdb(MIRROR_KEYS.leaveApplications, next);
          return next;
        });
      }
      await refreshLeaveAndNotifications();
      return {
        success: true,
        message:
          data.message ||
          (language === 'bn'
            ? 'ছুটির আবেদন সফলভাবে দাখিল হয়েছে এবং প্রধান শিক্ষককে নোটিফিকেশন পাঠানো হয়েছে।'
            : 'Leave application submitted and Headteacher notified.'),
        leaveApplication: data.leaveApplication,
      };
    } catch {
      // Offline / APK localStorage fallback when server is unreachable
      const nowIso = new Date().toISOString();
      const todayIso = getDhakaNow().dateISO;
      const localLeave: LeaveApplication = {
        ...payload,
        id: `leave-local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        status: 'pending',
        appliedAt: todayIso,
        applicationTime: nowIso,
      };
      setLeaveApplications((prev) => {
        const next = [localLeave, ...prev];
        try {
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_leave_applications`, JSON.stringify(next));
        } catch {}
        writeMirrorSyncAndIdb(MIRROR_KEYS.leaveApplications, next);
        return next;
      });
      const localNotif: InAppNotification = {
        id: `notif-leave-req-local-${Date.now()}`,
        type: 'leave_request',
        applicantType: localLeave.applicantType,
        leaveId: localLeave.id,
        title:
          language === 'bn'
            ? `নতুন ছুটির আবেদন: ${localLeave.applicantName}`
            : `New Leave Application: ${localLeave.applicantName}`,
        message: `${localLeave.applicantName} — ${localLeave.startDate}${
          localLeave.endDate > localLeave.startDate ? ` – ${localLeave.endDate}` : ''
        } (${localLeave.totalDays}d). ${localLeave.reason}`,
        targetAudience: 'headteacher',
        targetRole: 'headteacher',
        targetUserId: 'ht-sohel-rana',
        date: todayIso,
        isReadBy: [],
        createdAt: nowIso,
      };
      setInAppNotifications((prev) => {
        const next = [localNotif, ...prev];
        try {
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_in_app_notifications`, JSON.stringify(next));
        } catch {}
        writeMirrorSyncAndIdb(MIRROR_KEYS.inAppNotifications, next);
        return next;
      });
      return {
        success: true,
        message:
          language === 'bn'
            ? 'ছুটির আবেদন অফলাইন মোডে সংরক্ষিত হয়েছে এবং প্রধান শিক্ষক নোটিফিকেশন তালিকায় যুক্ত হয়েছে।'
            : 'Leave application saved locally (offline mode) and queued for Headteacher review.',
        leaveApplication: localLeave,
      };
    }
  };

  const reviewLeaveApplication = async (
    id: string,
    status: 'approved' | 'rejected',
    remarks?: string,
    rejectionReason?: string
  ): Promise<{ success: boolean; message: string }> => {
    const token = getActiveAuthToken();
    const reviewer = getActorName();
    const cleanRemark = String(remarks || '').trim();
    const cleanReject = String(rejectionReason || (status === 'rejected' ? cleanRemark : '') || '').trim();

    const applyLocalReview = (serverUpdated?: LeaveApplication) => {
      const nowIso = new Date().toISOString();
      const todayIso = getDhakaNow().dateISO;
      const targetApp = leaveApplications.find((a) => a.id === id);

      setLeaveApplications((prev) => {
        const next = prev.map((app) => {
          if (app.id !== id) return app;
          if (serverUpdated) return serverUpdated;
          return {
            ...app,
            status,
            reviewedBy: reviewer,
            reviewedAt: nowIso,
            reviewRemarks:
              status === 'rejected'
                ? cleanReject || undefined
                : cleanRemark || (language === 'bn' ? 'প্রধান শিক্ষক কর্তৃক অনুমোদিত' : 'Approved by Headteacher'),
            rejectionReason: status === 'rejected' ? cleanReject || undefined : undefined,
          };
        });
        try {
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_leave_applications`, JSON.stringify(next));
        } catch {}
        writeMirrorSyncAndIdb(MIRROR_KEYS.leaveApplications, next);
        return next;
      });

      setInAppNotifications((prev) => {
        let next = prev.map((n) =>
          n.leaveId === id && n.type === 'leave_request' ? { ...n, actionStatus: status } : n
        );
        if (!serverUpdated && targetApp) {
          const decisionNotif: InAppNotification = {
            id: `notif-leave-dec-local-${Date.now()}`,
            type: status === 'approved' ? 'leave_approved' : 'leave_rejected',
            applicantType: targetApp.applicantType,
            leaveId: targetApp.id,
            title:
              status === 'approved'
                ? language === 'bn'
                  ? 'ছুটির আবেদন অনুমোদিত হয়েছে'
                  : 'Leave Application Approved'
                : language === 'bn'
                ? 'ছুটির আবেদন প্রত্যাখ্যাত হয়েছে'
                : 'Leave Application Rejected',
            message: `${targetApp.applicantName} (${targetApp.startDate}${
              targetApp.endDate > targetApp.startDate ? ` – ${targetApp.endDate}` : ''
            })${cleanReject || cleanRemark ? ` — ${cleanReject || cleanRemark}` : ''}`,
            rejectionReason: status === 'rejected' ? cleanReject || undefined : undefined,
            targetAudience: targetApp.applicantType,
            targetRole: targetApp.applicantType,
            targetUserId: targetApp.applicantId,
            submittedByUserId: targetApp.submittedByUserId,
            date: todayIso,
            isReadBy: [],
            createdAt: nowIso,
          };
          next = [decisionNotif, ...next];
        }
        try {
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_in_app_notifications`, JSON.stringify(next));
        } catch {}
        writeMirrorSyncAndIdb(MIRROR_KEYS.inAppNotifications, next);
        return next;
      });
    };

    try {
      const reviewRes = await fetch(`/api/leave-applications/${encodeURIComponent(id)}/review`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          status,
          reviewedBy: reviewer,
          reviewRemarks: status === 'rejected' ? cleanReject || undefined : cleanRemark || undefined,
          ...(status === 'rejected' && cleanReject ? { rejectionReason: cleanReject } : {}),
        }),
      });
      const data = await reviewRes.json();
      if (!reviewRes.ok || !data?.success) {
        return {
          success: false,
          message:
            data?.error ||
            (language === 'bn' ? 'ছুটির আবেদন পর্যালোচনা ব্যর্থ হয়েছে।' : 'Failed to review leave application.'),
        };
      }

      applyLocalReview(data.leaveApplication);
      await Promise.allSettled([refreshAttendanceRecords(), refreshLeaveAndNotifications()]);
      return {
        success: true,
        message:
          data.message ||
          (status === 'approved'
            ? language === 'bn'
              ? 'ছুটির আবেদন অনুমোদিত হয়েছে এবং আবেদনকারীকে নোটিফিকেশন পাঠানো হয়েছে।'
              : 'Leave application approved and applicant notified.'
            : language === 'bn'
            ? 'ছুটির আবেদন প্রত্যাখ্যাত হিসেবে আপডেট হয়েছে এবং আবেদনকারীকে নোটিফিকেশন পাঠানো হয়েছে।'
            : 'Leave application rejected and applicant notified.'),
      };
    } catch {
      // Offline / APK localStorage fallback
      applyLocalReview();
      return {
        success: true,
        message:
          status === 'approved'
            ? language === 'bn'
              ? 'ছুটির আবেদন অফলাইনে অনুমোদিত হয়েছে।'
              : 'Leave application approved locally (offline mode).'
            : language === 'bn'
            ? 'ছুটির আবেদন অফলাইনে প্রত্যাখ্যাত হিসেবে আপডেট হয়েছে।'
            : 'Leave application rejected locally (offline mode).',
      };
    }
  };

  // Guardian Link Requests & Scoped Admission Applications
  const refreshGuardianLinkRequests = async () => {
    if (!currentUser?.token) return;
    try {
      const res = await fetch('/api/guardian/link-requests', {
        headers: { Authorization: `Bearer ${currentUser.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.requests)) setGuardianLinkRequests(data.requests);
      }
    } catch {}
  };

  const submitGuardianLinkRequest = async (payload: {
    studentName: string;
    admissionNo?: string;
    classId: string;
    section?: string;
    rollNo?: number;
    relation: string;
    notes?: string;
  }): Promise<{ success: boolean; message: string; request?: GuardianLinkRequest }> => {
    if (!currentUser?.token) {
      return { success: false, message: language === 'bn' ? 'অনুগ্রহ করে প্রথমে লগইন করুন।' : 'Please log in first.' };
    }
    try {
      const res = await fetch('/api/guardian/link-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentUser.token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'Failed to submit link request.' };
      }
      setGuardianLinkRequests((prev) => [data.request, ...prev]);
      if (currentUser.linkingStatus === 'unlinked') {
        const updatedUser = { ...currentUser, linkingStatus: 'pending' as const };
        setCurrentUser(updatedUser);
        localStorage.setItem('ccs_auth_session', JSON.stringify(updatedUser));
      }
      return { success: true, message: data.message, request: data.request };
    } catch (e: any) {
      return { success: false, message: e.message || 'Server error.' };
    }
  };

  const reviewGuardianLinkRequest = async (
    id: string,
    action: 'approve' | 'reject',
    studentId?: string,
    remarks?: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentUser?.token) {
      return { success: false, message: 'Authentication required.' };
    }
    try {
      const res = await fetch(`/api/guardian/link-requests/${id}/review`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentUser.token}`,
        },
        body: JSON.stringify({ action, studentId, remarks }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'Review failed.' };
      }
      if (action === 'reject' || data.deleted) {
        setGuardianLinkRequests((prev) => prev.filter((r) => r.id !== id));
      } else if (data.request) {
        setGuardianLinkRequests((prev) => prev.map((r) => (r.id === id ? data.request : r)));
      }
      return { success: true, message: data.message };
    } catch (e: any) {
      return { success: false, message: e.message || 'Server error.' };
    }
  };

  const submitAdmissionApplicationApi = async (
    appData: Omit<AdmissionApplication, 'id' | 'applicationId' | 'submittedAt'>
  ): Promise<{ success: boolean; application?: AdmissionApplication; message: string }> => {
    if (!currentUser?.token) {
      return { success: false, message: language === 'bn' ? 'আবেদন জমা দিতে লগইন করুন।' : 'Please log in to submit an application.' };
    }
    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentUser.token}`,
        },
        body: JSON.stringify(appData),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'Submission failed.' };
      }
      setAdmissionApplications((prev) => [data.application, ...prev]);
      if (data.application) {
        const appItem = data.application as AdmissionApplication;
        const applicantFullName = appItem.studentName || appItem.studentNameEnglish || 'Applicant';
        const optimisticAdmNotif: InAppNotification = {
          id: `notif-adm-${appItem.id}`,
          type: 'admission_application',
          targetRole: 'headteacher',
          titleBangla: `নতুন ভর্তি আবেদন: ${applicantFullName}`,
          titleEnglish: `New Admission Application: ${appItem.studentNameEnglish || applicantFullName}`,
          messageBangla: `${applicantFullName} (${appItem.classId || ''}) • মোবাইল: ${appItem.mobile || ''}`,
          messageEnglish: `${appItem.studentNameEnglish || applicantFullName} (${appItem.classId || ''}) • Mobile: ${appItem.mobile || ''}`,
          applicationId: appItem.id,
          applicantName: applicantFullName,
          applicantClassId: appItem.classId,
          applicantMobile: appItem.mobile,
          submittedAt: appItem.submittedAt,
          actionStatus: 'pending',
          isReadBy: [],
          createdAt: new Date().toISOString(),
        };
        setInAppNotifications((prev) => [
          optimisticAdmNotif,
          ...prev.filter((n) => n.id !== optimisticAdmNotif.id && n.applicationId !== appItem.id),
        ]);
        refreshLeaveAndNotifications().catch(() => {});
      }
      return { success: true, application: data.application, message: data.message };
    } catch (e: any) {
      return { success: false, message: e.message || 'Server error.' };
    }
  };

  const editAdmissionApplicationApi = async (
    id: string,
    updates: Partial<AdmissionApplication>
  ): Promise<{ success: boolean; application?: AdmissionApplication; message: string }> => {
    if (!currentUser?.token) {
      return { success: false, message: 'Login required.' };
    }
    try {
      const res = await fetch(`/api/applications/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentUser.token}`,
        },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'Update failed.' };
      }
      setAdmissionApplications((prev) => prev.map((a) => (a.id === id ? data.application : a)));
      return { success: true, application: data.application, message: data.message };
    } catch (e: any) {
      return { success: false, message: e.message || 'Server error.' };
    }
  };

  const reviewAdmissionApplicationControl = async (
    id: string,
    payload: { status?: AdmissionApplication['status']; allowApplicantEdit?: boolean; decisionNotes?: string }
  ): Promise<{ success: boolean; application?: AdmissionApplication; message: string }> => {
    if (!currentUser?.token) {
      return { success: false, message: 'Headteacher authentication required.' };
    }
    try {
      const res = await fetch(`/api/applications/${id}/review`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentUser.token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'Review failed.' };
      }
      if (payload.status === 'rejected' || data.deleted) {
        setAdmissionApplications((prev) => {
          const next = prev.filter((a) => a.id !== id);
          try {
            localStorage.setItem(`${LOCAL_STORAGE_KEY}_admission_applications`, JSON.stringify(next));
          } catch {}
          writeMirrorSyncAndIdb(MIRROR_KEYS.admissionApplications, next);
          return next;
        });
        setInAppNotifications((prev) => {
          const next = prev.filter((n) => !(n.type === 'admission_application' && n.applicationId === id));
          try {
            localStorage.setItem(`${LOCAL_STORAGE_KEY}_in_app_notifications`, JSON.stringify(next));
          } catch {}
          writeMirrorSyncAndIdb(MIRROR_KEYS.inAppNotifications, next);
          return next;
        });
      } else {
        setAdmissionApplications((prev) => {
          const next = prev.map((a) => (a.id === id ? data.application : a));
          try {
            localStorage.setItem(`${LOCAL_STORAGE_KEY}_admission_applications`, JSON.stringify(next));
          } catch {}
          writeMirrorSyncAndIdb(MIRROR_KEYS.admissionApplications, next);
          return next;
        });
        if (payload.status === 'approved') {
          setInAppNotifications((prev) =>
            prev.map((n) => (n.applicationId === id ? { ...n, actionStatus: 'approved' } : n))
          );
        }
      }
      refreshLeaveAndNotifications().catch(() => {});
      refreshDashboardSummary().catch(() => {});
      return { success: true, application: data.application, message: data.message };
    } catch (e: any) {
      return { success: false, message: e.message || 'Server error.' };
    }
  };

  // QR Code Automatic Attendance System
  const scanQRAttendance = async (
    qrData: string,
    deviceCoords?: { latitude: number; longitude: number; accuracy?: number }
  ) => {
    try {
      // Find client student if present to ensure server has student record
      let clientStudent: Student | undefined;
      const trimmed = qrData.trim();
      let extractedId = '';
      if (trimmed.startsWith('CCS-ATT:v1:')) {
        const parts = trimmed.split(':');
        if (parts[2] === 'student') extractedId = parts[3];
      } else if (trimmed.startsWith('s-') || trimmed.startsWith('std-')) {
        extractedId = trimmed;
      }
      if (extractedId) {
        clientStudent = students.find(
          (s) => s.id === extractedId || (s.admissionNo && s.admissionNo.toLowerCase() === extractedId.toLowerCase())
        );
      }

      const res = await fetch('/api/attendance/qr-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qrData,
          deviceCoords,
          clientStudent,
          scannedBy: currentRole === 'headteacher'
            ? `${headteacherProfile?.nameEnglish || 'Md. Sohel Rana'} (Headteacher)`
            : currentRole === 'admin'
            ? `${currentUser?.name || 'Admin'} (Admin)`
            : currentRole,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          alreadyMarked: false,
          status: 'rejected' as any,
          timeIn: '',
          message: data.error || (language === 'bn' ? 'শিক্ষার্থীকে ডাটাবেজে পাওয়া যায়নি। পরিচয় যাচাই করা যায়নি।' : 'Student not found in database. Identity could not be verified.'),
          error: data.error,
          person: null as any,
          record: null,
        };
      }

      // If a valid record was returned, update local state
      if (data.record) {
        if (data.person?.type === 'teacher') {
          setTeacherAttendance((prev) => {
            const filtered = prev.filter(
              (r) => r.id !== data.record.id && !(r.teacherId === data.person.id && r.date === data.record.date)
            );
            return [...filtered, data.record];
          });
        } else if (data.person?.type === 'staff') {
          setStaffAttendance((prev) => {
            const filtered = prev.filter(
              (r) => r.id !== data.record.id && !(r.staffId === data.person.id && r.date === data.record.date)
            );
            return [...filtered, data.record];
          });
        } else {
          setStudentAttendance((prev) => {
            const filtered = prev.filter(
              (r) => r.id !== data.record.id && !(r.studentId === data.person.id && r.date === data.record.date)
            );
            return [...filtered, data.record];
          });
        }
      }

      return {
        success: true,
        alreadyMarked: !!data.alreadyMarked,
        status: data.status,
        timeIn: data.timeIn,
        message: data.message,
        person: data.person,
        record: data.record,
      };
    } catch (err: any) {
      return {
        success: false,
        alreadyMarked: false,
        status: 'present' as const,
        timeIn: '',
        message: err.message || (language === 'bn' ? 'সার্ভার যোগাযোগে ত্রুটি ঘটেছে।' : 'Server communication error.'),
        error: err.message,
        person: {} as any,
        record: null,
      };
    }
  };

  // Verify User QR Profile without modifying attendance (works 24/7 for card verification)
  const verifyQRProfile = async (qrData: string) => {
    try {
      const res = await fetch('/api/qr/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrData }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          status: 'rejected' as const,
          message: data.error || (language === 'bn' ? 'পরিচয় যাচাই করা যায়নি।' : 'Identity verification failed.'),
          error: data.error,
        };
      }
      return {
        success: true,
        status: 'verified' as const,
        message: data.message || (language === 'bn' ? 'প্রোফাইল সফলভাবে যাচাই হয়েছে।' : 'Profile verified successfully.'),
        person: data.person,
        qrVersion: data.qrVersion,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 'rejected' as const,
        message: err.message || (language === 'bn' ? 'সার্ভার যোগাযোগে ত্রুটি ঘটেছে।' : 'Server communication error.'),
        error: err.message,
      };
    }
  };

  // Get User Active QR Token & Data (Flexible argument order)
  const getUserQRData = async (arg1: 'student' | 'teacher' | 'staff' | string, arg2: 'student' | 'teacher' | 'staff' | string) => {
    let userType: 'student' | 'teacher' | 'staff' = 'student';
    let userId = '';
    if (arg1 === 'student' || arg1 === 'teacher' || arg1 === 'staff') {
      userType = arg1;
      userId = String(arg2 || '');
    } else {
      userId = String(arg1 || '');
      userType = (arg2 as any) || 'student';
    }

    try {
      const res = await fetch(`/api/qr/token/${userType}/${userId}`);
      const data = await res.json();
      if (!res.ok) {
        return { success: false, qrString: '', error: data.error || 'কিউআর কোড লোড করা যায়নি।' } as any;
      }
      return data;
    } catch (err: any) {
      return { success: false, qrString: '', error: err.message || 'সার্ভার ত্রুটি।' } as any;
    }
  };

  // Regenerate / Revoke User QR Token (Flexible argument order)
  const regenerateUserQR = async (arg1: 'student' | 'teacher' | 'staff' | string, arg2: 'student' | 'teacher' | 'staff' | string) => {
    let userType: 'student' | 'teacher' | 'staff' = 'student';
    let userId = '';
    if (arg1 === 'student' || arg1 === 'teacher' || arg1 === 'staff') {
      userType = arg1;
      userId = String(arg2 || '');
    } else {
      userId = String(arg1 || '');
      userType = (arg2 as any) || 'student';
    }

    try {
      const res = await fetch(`/api/qr/regenerate/${userType}/${userId}`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'নতুন কিউআর কোড জেনারেট করা যায়নি।' };
      }
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'সার্ভার যোগাযোগে সমস্যা।' };
    }
  };

  // Batch Get QR Tokens
  const batchGetQRTokens = async (userType: 'student' | 'teacher' | 'staff', userIds?: string[]) => {
    try {
      const res = await fetch('/api/qr/batch-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userType, userIds }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, tokens: [] };
      }
      return data;
    } catch {
      return { success: false, tokens: [] };
    }
  };

  // Update Staff Member
  const updateStaffMember = (id: string, updates: Partial<StaffMember>) => {
    const rawMob = updates.mobile ?? (updates as any).phone;
    let normalizedUpdates = { ...updates };
    if (rawMob !== undefined && String(rawMob).trim()) {
      const dup = findDuplicateMobileInRecords(
        String(rawMob),
        {
          adminMobile: adminAccountInfo?.mobile,
          headteacherMobile: headteacherProfile.mobile,
          teachers,
          teacherAccounts,
          staffMembers,
          students,
          guardianAccounts: guardianAccountsList,
          guardianProfiles,
          pendingRegistrations,
          accountStatuses,
          deletedAccounts,
        },
        { type: 'staff', id }
      );
      if (dup.exists) {
        return { success: false, message: DUPLICATE_MOBILE_ERROR };
      }
      const norm = normalizeMobile(String(rawMob));
      if (norm.length === 11 && norm.startsWith('01')) {
        normalizedUpdates.mobile = norm;
      }
    }

    setStaffMembers((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...normalizedUpdates } : s));
      writeMirrorSyncAndIdb(MIRROR_KEYS.staffMembers, next);
      return next;
    });
    const token = getActiveAuthToken();
    try {
      fetch(`/api/staff/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(normalizedUpdates),
      })
        .then((res) => {
          if (res.ok) refreshDashboardSummary();
        })
        .catch(() => {});
    } catch {}
    return { success: true, message: language === 'bn' ? 'কর্মচারীর তথ্য সফলভাবে আপডেট করা হয়েছে।' : 'Staff information updated successfully.' };
  };

  // Update Guardian Profile
  const updateGuardianProfile = (id: string, updates: Partial<GuardianProfile>) => {
    setGuardianProfiles((prev) =>
      prev.map((g) => (g.id === id ? { ...g, ...updates } : g))
    );
    const token = getActiveAuthToken();
    try {
      fetch(`/api/guardians/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(updates),
      }).catch(() => {});
    } catch {}
    return { success: true, message: language === 'bn' ? 'অভিভাবকের তথ্য সফলভাবে আপডেট করা হয়েছে।' : 'Guardian profile updated successfully.' };
  };

  // Register New User Account (Open for Guardians; Pending Headteacher Approval for Teacher/Staff/Student)
  const registerAccount = async (payload: RegisterAccountPayload & { verificationMode?: 'password' | 'otp'; otp?: string }) => {
    try {
      const data = await authService.registerAccount(payload, language);
      if (data.isImmediateActive && data.user && data.token) {
        loginUser(data.user, data.token);
        return { success: true, message: data.message, isImmediateActive: true, token: data.token, user: data.user };
      }
      if (data.registration) {
        setPendingRegistrations((prev) => [data.registration, ...prev.filter((r) => r.id !== data.registration.id)]);
      }
      return { success: true, message: data.message, isPending: true };
    } catch (err: any) {
      return { success: false, error: err.message || (language === 'bn' ? 'সার্ভার যোগাযোগে ত্রুটি ঘটেছে।' : 'Server communication error.') };
    }
  };

  // Headteacher: Approve Pending Account Registration
  const approveRegistration = async (registrationId: string) => {
    const applyOfflineApprove = async () => {
      const res = await offlineAuthApi.approveRegistration(registrationId, language);
      setPendingRegistrations((prev) =>
        prev.map((r) => (r.id === registrationId ? { ...r, status: 'approved' as const, approvedAt: new Date().toISOString() } : r))
      );
      return { success: true, message: res.message };
    };

    if (isOfflineApkEnvironment()) {
      return applyOfflineApprove();
    }

    try {
      const data = await apiRequest('/api/auth/approve-registration', {
        method: 'POST',
        language,
        token: currentUser?.token || getActiveAuthToken(),
        body: { registrationId },
      });
      await offlineAuthApi.approveRegistration(registrationId, language).catch(() => {});
      setPendingRegistrations((prev) =>
        prev.map((r) => (r.id === registrationId ? { ...r, status: 'approved' as const, approvedAt: new Date().toISOString() } : r))
      );
      await refreshDashboardSummary();
      return { success: true, message: data.message };
    } catch (err: any) {
      if (err?.isNetworkError || err?.isHtml || err?.status === 0 || err?.status === 404 || (err?.status && err.status >= 500)) {
        return applyOfflineApprove();
      }
      return { success: false, error: err.message || (language === 'bn' ? 'সার্ভার যোগাযোগে ত্রুটি।' : 'Server communication error.') };
    }
  };

  // Headteacher: Reject & Permanently Delete Pending Account Registration
  const rejectRegistration = async (registrationId: string, reason: string = 'বাতিল ও অপসারণ করা হয়েছে') => {
    const applyOfflineReject = async () => {
      const res = await offlineAuthApi.rejectRegistration(registrationId, reason, language);
      setPendingRegistrations((prev) => {
        const next = prev.filter((r) => r.id !== registrationId);
        try {
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_pending_registrations`, JSON.stringify(next));
        } catch {}
        writeMirrorSyncAndIdb(MIRROR_KEYS.pendingRegistrations, next);
        return next;
      });
      return { success: true, message: res.message };
    };

    if (isOfflineApkEnvironment()) {
      return applyOfflineReject();
    }

    try {
      const data = await apiRequest('/api/auth/reject-registration', {
        method: 'POST',
        language,
        token: currentUser?.token || getActiveAuthToken(),
        body: { registrationId, reason },
      });
      await offlineAuthApi.rejectRegistration(registrationId, reason, language).catch(() => {});
      setPendingRegistrations((prev) => {
        const next = prev.filter((r) => r.id !== registrationId);
        try {
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_pending_registrations`, JSON.stringify(next));
        } catch {}
        writeMirrorSyncAndIdb(MIRROR_KEYS.pendingRegistrations, next);
        return next;
      });
      return { success: true, message: data.message };
    } catch (err: any) {
      if (err?.isNetworkError || err?.isHtml || err?.status === 0 || err?.status === 404 || (err?.status && err.status >= 500)) {
        return applyOfflineReject();
      }
      return { success: false, error: err.message || (language === 'bn' ? 'সার্ভার যোগাযোগে ত্রুটি।' : 'Server communication error.') };
    }
  };

  // Submit Profile Edit for Approval
  const submitProfileEdit = async (submission: {
    userId: string;
    userRole: UserRole;
    userNameBangla: string;
    userMobile?: string;
    userIdentifier?: string;
    proposedData: Record<string, any>;
    originalData: Record<string, any>;
    changedFields: string[];
    submittedBy?: string;
  }): Promise<{ success: boolean; message: string; isApprovedImmediately?: boolean }> => {
    // CRITICAL RULE: Headteacher profile edits NEVER self-approve; they ALWAYS require Admin (01792997726) approval!
    const isHeadteacherEdit = submission.userRole === 'headteacher';

    const subId = `sub-prof-${Date.now()}`;
    const newSubmission: PendingProfileSubmission = {
      id: subId,
      userId: submission.userId,
      userRole: submission.userRole,
      userNameBangla: submission.userNameBangla,
      userMobile: submission.userMobile || '',
      userIdentifier: submission.userIdentifier || '',
      submissionType: 'profile_edit',
      submittedAt: new Date().toISOString(),
      submittedBy: submission.submittedBy || submission.userNameBangla,
      status: 'pending',
      originalData: submission.originalData,
      proposedData: submission.proposedData,
      changedFields: submission.changedFields,
    };

    try {
      const token = getActiveAuthToken();
      const res = await fetch('/api/profile-submissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(newSubmission),
      });
      if (res.ok) {
        const data = await res.json();
        const savedSub = data?.submission || newSubmission;
        setPendingProfileSubmissions((prev) => [savedSub, ...prev]);
      } else {
        const errData = await res.json().catch(() => ({}));
        return {
          success: false,
          message: errData?.error || (language === 'bn' ? 'আবেদন জমা দিতে ব্যর্থ হয়েছে।' : 'Failed to submit profile request.'),
        };
      }
    } catch {
      setPendingProfileSubmissions((prev) => [newSubmission, ...prev]);
    }

    const notif: ProfileNotification = {
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: isHeadteacherEdit ? 'admin' : 'headteacher',
      titleBangla: isHeadteacherEdit
        ? (language === 'bn' ? 'প্রধান শিক্ষকের প্রোফাইল সম্পাদনা (Admin অনুমোদন প্রয়োজন)' : 'Headteacher Profile Edit (Requires Admin Approval)')
        : (language === 'bn' ? 'নতুন প্রোফাইল সম্পাদনা প্রস্তাব' : 'New Profile Edit Request'),
      messageBangla: isHeadteacherEdit
        ? (language === 'bn'
            ? `প্রধান শিক্ষক (${submission.userNameBangla}) প্রোফাইল পরিবর্তনের আবেদন জমা দিয়েছেন। অনুমোদনের জন্য অ্যাডমিন পর্যালোচনা প্রয়োজন।`
            : `Headteacher (${submission.userNameBangla}) requested profile updates. Requires Admin approval.`)
        : (language === 'bn'
            ? `${submission.userNameBangla} (${submission.userRole}) তার প্রোফাইল তথ্য পরিবর্তনের আবেদন করেছেন। অনুমোদনের জন্য পর্যালোচনা করুন।`
            : `${submission.userNameBangla} (${submission.userRole}) requested profile information updates. Please review for approval.`),
      type: 'profile_pending',
      referenceId: subId,
      isRead: false,
    };
    setProfileNotifications((prev) => [notif, ...prev]);

    return {
      success: true,
      message: isHeadteacherEdit
        ? (language === 'bn'
            ? 'প্রধান শিক্ষকের প্রোফাইল পরিবর্তনের আবেদনটি অ্যাডমিন (01792997726)-এর অনুমোদনের জন্য জমা হয়েছে। অ্যাডমিন অনুমোদন না করা পর্যন্ত প্রোফাইলের তথ্য অপরিবর্তিত থাকবে।'
            : 'Headteacher profile edit submitted for Admin approval. Current profile remains unchanged until approved by Admin.')
        : (language === 'bn'
            ? 'প্রোফাইল পরিবর্তনের আবেদনটি প্রধান শিক্ষকের অনুমোদনের জন্য সফলভাবে প্রেরণ করা হয়েছে। অনুমোদন না হওয়া পর্যন্ত পূর্বের তথ্য অপরিবর্তিত থাকবে।'
            : 'Profile change request submitted for Headteacher approval. Previous information remains unchanged until approved.'),
      isApprovedImmediately: false,
    };
  };

  // Approve Profile Submission
  const approveProfileSubmission = async (
    submissionId: string,
    reviewerName: string = getActorName()
  ): Promise<{ success: boolean; message: string }> => {
    const sub = pendingProfileSubmissions.find((s) => s.id === submissionId);
    if (!sub) return { success: false, message: language === 'bn' ? 'আবেদনটি খুঁজে পাওয়া যায়নি।' : 'Application not found.' };

    // CRITICAL: Only Admin can approve Headteacher profile edits!
    if (sub.userRole === 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অননুমোদিত: প্রধান শিক্ষকের প্রোফাইল পরিবর্তনের আবেদন শুধুমাত্র অ্যাডমিন (01792997726) অনুমোদন করতে পারবেন। প্রধান শিক্ষক নিজে অনুমোদন করতে পারবেন না।'
            : 'Unauthorized: Only Admin can approve Headteacher profile edits. Self-approval is not permitted.',
      };
    }

    if (currentRole !== 'admin' && currentRole !== 'headteacher') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক প্রোফাইল আবেদন অনুমোদন করতে পারবেন।'
            : 'Unauthorized: Only Admin or Headteacher can approve profile edits.',
      };
    }

    const token = getActiveAuthToken();
    try {
      const res = await fetch(`/api/profile-submissions/${submissionId}/review`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: 'approve', reviewerName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          success: false,
          message:
            data?.error ||
            (language === 'bn' ? 'অনুমোদন ব্যর্থ হয়েছে।' : 'Approval failed.'),
        };
      }
      if (data?.headteacherProfile) {
        setHeadteacherProfile((prev) => ({ ...prev, ...data.headteacherProfile }));
      }
    } catch {
      // Offline fallback continues locally only when role guards above already passed
    }

    // 1. Update the official record based on role
    if (sub.userRole === 'headteacher') {
      const p = sub.proposedData || {};
      setHeadteacherProfile((prev) => ({
        ...prev,
        ...(p.nameBangla !== undefined ? { nameBangla: p.nameBangla } : {}),
        ...(p.nameEnglish !== undefined ? { nameEnglish: p.nameEnglish } : {}),
        ...(p.designationBangla !== undefined ? { designationBangla: p.designationBangla } : {}),
        ...(p.designationEnglish !== undefined ? { designationEnglish: p.designationEnglish } : {}),
        ...(p.email !== undefined ? { email: p.email } : {}),
        ...(p.institutionBangla !== undefined ? { institutionBangla: p.institutionBangla } : {}),
        ...(p.institutionEnglish !== undefined ? { institutionEnglish: p.institutionEnglish } : {}),
        ...(p.joiningDate !== undefined ? { joiningDate: p.joiningDate } : {}),
        ...(p.qualification !== undefined ? { qualification: p.qualification } : {}),
        ...(p.bio !== undefined ? { bio: p.bio } : {}),
        updatedAt: new Date().toISOString(),
        updatedBy: reviewerName,
      }));
      setTeachers((prev) =>
        prev.map((t) =>
          t.id === 't-1'
            ? {
                ...t,
                ...(p.nameBangla !== undefined ? { nameBangla: p.nameBangla } : {}),
                ...(p.nameEnglish !== undefined ? { nameEnglish: p.nameEnglish } : {}),
                ...(p.email !== undefined ? { email: p.email } : {}),
                ...(p.joiningDate !== undefined ? { joiningDate: p.joiningDate } : {}),
                ...(p.qualification !== undefined
                  ? { qualification: p.qualification, qualifications: p.qualification }
                  : {}),
              }
            : t
        )
      );
      if (p.nameBangla || p.nameEnglish) {
        setSchoolInfo((prev) => ({
          ...prev,
          headteacherNameBangla: p.nameBangla || prev.headteacherNameBangla,
          headteacherNameEnglish: p.nameEnglish || prev.headteacherNameEnglish,
        }));
      }
    } else if (sub.userRole === 'teacher' || sub.userRole === 'assistant_headteacher') {
      updateTeacher(sub.userId, sub.proposedData);
    } else if (sub.userRole === 'student') {
      updateStudent(sub.userId, sub.proposedData);
    } else if (sub.userRole === 'staff') {
      updateStaffMember(sub.userId, sub.proposedData);
    } else if (sub.userRole === 'guardian') {
      updateGuardianProfile(sub.userId, sub.proposedData);
    }

    // 2. Mark submission as approved
    const updatedSub: PendingProfileSubmission = {
      ...sub,
      status: 'approved',
      reviewedBy: currentUser?.userId || 'admin-01792997726',
      reviewedByName: reviewerName,
      reviewedAt: new Date().toISOString(),
      rejectionReason: undefined,
    };

    setPendingProfileSubmissions((prev) =>
      prev.map((s) => (s.id === submissionId ? updatedSub : s))
    );

    // 3. Add in-app notification to the applicant
    const userNotif: ProfileNotification = {
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: sub.userRole,
      recipientUserId: sub.userId,
      titleBangla: language === 'bn' ? 'প্রোফাইল পরিবর্তন অনুমোদিত হয়েছে' : 'Profile Changes Approved',
      messageBangla:
        sub.userRole === 'headteacher'
          ? (language === 'bn'
              ? `আপনার প্রধান শিক্ষক প্রোফাইল পরিবর্তনের প্রস্তাবটি অ্যাডমিন (${reviewerName}) কর্তৃক অনুমোদিত হয়েছে ও প্রোফাইলে প্রকাশিত হয়েছে।`
              : `Your Headteacher profile edit has been approved by Admin (${reviewerName}) and published.`)
          : (language === 'bn'
              ? 'আপনার প্রোফাইল সম্পাদনার প্রস্তাবটি প্রধান শিক্ষক কর্তৃক অনুমোদিত হয়েছে এবং অফিশিয়াল প্রোফাইলে প্রকাশিত হয়েছে।'
              : 'Your profile edit request has been approved by the Headteacher and published to your official profile.'),
      type: 'profile_approved',
      referenceId: sub.id,
      isRead: false,
    };
    setProfileNotifications((prev) => [userNotif, ...prev]);

    // 4. Record audit log
    const now = new Date();
    const formatted = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    setAuditLogs((prev) => [
      {
        id: `aud-${Date.now()}`,
        timestamp: formatted,
        userRole: currentRole,
        userName: reviewerName,
        action: 'PROFILE_CHANGE_APPROVED',
        module: 'settings',
        details: `Approved and published profile changes for ${sub.userNameBangla} (${sub.userRole}).`,
      },
      ...prev,
    ]);

    return {
      success: true,
      message: language === 'bn'
        ? `${sub.userNameBangla}-এর প্রোফাইল তথ্য সফলভাবে অনুমোদিত এবং প্রকাশিত হয়েছে।`
        : `Profile information for ${sub.userNameBangla} approved and published successfully.`,
    };
  };

  // Reject & Permanently Delete Profile Submission
  const rejectProfileSubmission = async (
    submissionId: string,
    reason: string = 'প্রত্যাখ্যান ও অপসারণ করা হয়েছে',
    reviewerName: string = getActorName()
  ): Promise<{ success: boolean; message: string }> => {
    const cleanReason = String(reason || '').trim() || 'প্রত্যাখ্যান ও অপসারণ করা হয়েছে';
    const sub = pendingProfileSubmissions.find((s) => s.id === submissionId);
    if (!sub) return { success: false, message: language === 'bn' ? 'আবেদনটি খুঁজে পাওয়া যায়নি।' : 'Application not found.' };

    if (sub.userRole === 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অননুমোদিত: প্রধান শিক্ষকের প্রোফাইল আবেদন শুধুমাত্র অ্যাডমিন পর্যালোচনা করতে পারবেন।'
            : 'Unauthorized: Only Admin can reject Headteacher profile edits.',
      };
    }

    const token = getActiveAuthToken();
    try {
      const res = await fetch(`/api/profile-submissions/${submissionId}/review`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: 'reject', reason: cleanReason, reviewerName }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return {
          success: false,
          message: data?.error || (language === 'bn' ? 'আবেদন বাতিল করতে ব্যর্থ হয়েছে।' : 'Failed to reject request.'),
        };
      }
    } catch {}

    setPendingProfileSubmissions((prev) => {
      const next = prev.filter((s) => s.id !== submissionId);
      try {
        localStorage.setItem(`${LOCAL_STORAGE_KEY}_profile_submissions`, JSON.stringify(next));
      } catch {}
      writeMirrorSyncAndIdb(MIRROR_KEYS.pendingProfileSubmissions, next);
      return next;
    });

    setProfileNotifications((prev) => {
      const next = prev.filter((n) => n.referenceId !== submissionId);
      try {
        localStorage.setItem(`${LOCAL_STORAGE_KEY}_profile_notifications`, JSON.stringify(next));
      } catch {}
      writeMirrorSyncAndIdb(MIRROR_KEYS.profileNotifications, next);
      return next;
    });

    return {
      success: true,
      message: language === 'bn'
        ? 'প্রোফাইল পরিবর্তনের আবেদনটি স্থায়ীভাবে মুছে ফেলা হয়েছে এবং পূর্বের তথ্য অক্ষুণ্ণ রাখা হয়েছে।'
        : 'Profile change request permanently deleted and previous information retained.',
    };
  };

  // Request Profile Correction
  const requestProfileCorrection = async (
    submissionId: string,
    notes: string
  ): Promise<{ success: boolean; message: string }> => {
    const sub = pendingProfileSubmissions.find((s) => s.id === submissionId);
    if (!sub) return { success: false, message: language === 'bn' ? 'আবেদনটি পাওয়া যায়নি।' : 'Application not found.' };

    const updatedSub: PendingProfileSubmission = {
      ...sub,
      correctionNotes: notes,
    };

    setPendingProfileSubmissions((prev) =>
      prev.map((s) => (s.id === submissionId ? updatedSub : s))
    );

    const userNotif: ProfileNotification = {
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: sub.userRole,
      recipientUserId: sub.userId,
      titleBangla: language === 'bn' ? 'প্রোফাইল তথ্য সংশোধনের নির্দেশ' : 'Profile Correction Instructions',
      messageBangla: language === 'bn'
        ? `আপনার প্রোফাইল আবেদন সম্পর্কে নির্দেশনা: ${notes}। সংশোধন করে পুনরায় জমা দিন।`
        : `Instructions regarding your profile application: ${notes}. Please revise and resubmit.`,
      type: 'correction_requested',
      referenceId: sub.id,
      isRead: false,
    };
    setProfileNotifications((prev) => [userNotif, ...prev]);

    try {
      const token = getActiveAuthToken();
      await fetch(`/api/profile-submissions/${submissionId}/review`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: 'correction', notes }),
      });
    } catch {}

    return { success: true, message: language === 'bn' ? 'সংশোধনের নির্দেশ সফলভাবে পাঠানো হয়েছে।' : 'Correction instructions sent successfully.' };
  };

  // Upload Managed Document
  const uploadManagedDocument = async (doc: {
    userId: string;
    userRole: UserRole;
    userNameBangla: string;
    userIdentifier?: string;
    title: string;
    category: DocumentCategory;
    fileName: string;
    fileSize: number;
    mimeType: string;
    fileData: string;
    replaceDocId?: string;
  }): Promise<{ success: boolean; message: string; document?: ManagedDocument }> => {
    // CRITICAL: Students cannot have or upload NID
    if (doc.userRole === 'student' && doc.category === 'nid') {
      return {
        success: false,
        message: language === 'bn'
          ? 'শিক্ষার্থীর জন্য নিজস্ব জাতীয় পরিচয়পত্র (NID) প্রযোজ্য নয়। অনুগ্রহ করে ডিজিটাল জন্ম নিবন্ধন বা পিতা/মাতার এনআইডি আপলোড করুন।'
          : 'Student NID is not applicable. Please upload Digital Birth Registration or Parent NID.',
      };
    }

    const isHeadteacherUpload = currentRole === 'headteacher' || currentRole === 'admin';
    const docId = doc.replaceDocId ? `doc-${Date.now()}` : `doc-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const newDoc: ManagedDocument = {
      id: docId,
      userId: doc.userId,
      userRole: doc.userRole,
      userNameBangla: doc.userNameBangla,
      userIdentifier: doc.userIdentifier,
      title: doc.title,
      category: doc.category,
      fileName: doc.fileName,
      fileSize: doc.fileSize,
      mimeType: doc.mimeType,
      fileUrl: doc.fileData,
      uploadDate: new Date().toISOString().split('T')[0],
      uploadedBy: getActorName(),
      uploaderRole: currentRole,
      status: isHeadteacherUpload ? 'approved' : 'pending',
      approvedBy: isHeadteacherUpload ? 't-1' : undefined,
      approvedByName: isHeadteacherUpload ? getActorName() : undefined,
      approvedAt: isHeadteacherUpload ? new Date().toISOString() : undefined,
      version: 1,
    };

    if (doc.replaceDocId) {
      newDoc.previousVersionId = doc.replaceDocId;
      setManagedDocuments((prev) =>
        prev.map((d) =>
          d.id === doc.replaceDocId
            ? { ...d, status: 'rejected', rejectionReason: language === 'bn' ? 'নতুন সংস্করণ দ্বারা প্রতিস্থাপিত' : 'Replaced by newer version' }
            : d
        )
      );
    }

    setManagedDocuments((prev) => [newDoc, ...prev]);

    // If non-headteacher, notify Headteacher
    if (!isHeadteacherUpload) {
      const notif: ProfileNotification = {
        id: `notif-${Date.now()}`,
        timestamp: new Date().toISOString(),
        recipientRole: 'headteacher',
        titleBangla: language === 'bn' ? 'নতুন নথি আপলোড প্রস্তাব' : 'New Document Upload Submission',
        messageBangla: language === 'bn'
          ? `${doc.userNameBangla} (${doc.userRole}) "${doc.title}" নথিটি আপলোড করেছেন। অনুমোদনের জন্য পর্যালোচনা করুন।`
          : `${doc.userNameBangla} (${doc.userRole}) uploaded document "${doc.title}". Please review for approval.`,
        type: 'document_pending',
        referenceId: docId,
        isRead: false,
      };
      setProfileNotifications((prev) => [notif, ...prev]);
    }

    // Server upload
    try {
      await fetch('/api/documents/managed/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...doc,
          uploadedBy: getActorName(),
          uploaderRole: currentRole,
        }),
      });
    } catch {}

    return {
      success: true,
      document: newDoc,
      message: isHeadteacherUpload
        ? (language === 'bn' ? 'নথিপত্র সফলভাবে সংরক্ষিত এবং অনুমোদিত হয়েছে।' : 'Document saved and approved successfully.')
        : (language === 'bn' ? 'নথিপত্র সফলভাবে আপলোড হয়েছে এবং প্রধান শিক্ষকের অনুমোদনের অপেক্ষায় রয়েছে।' : 'Document uploaded successfully and is pending Headteacher approval.'),
    };
  };

  // Approve Document
  const approveDocument = async (
    docId: string,
    approverName: string = getActorName()
  ): Promise<{ success: boolean; message: string }> => {
    const doc = managedDocuments.find((d) => d.id === docId);
    if (!doc) return { success: false, message: language === 'bn' ? 'নথিটি পাওয়া যায়নি।' : 'Document not found.' };

    const updatedDoc: ManagedDocument = {
      ...doc,
      status: 'approved',
      approvedBy: 't-1',
      approvedByName: approverName,
      approvedAt: new Date().toISOString(),
      rejectionReason: undefined,
      correctionRequested: false,
    };

    setManagedDocuments((prev) =>
      prev.map((d) => (d.id === docId ? updatedDoc : d))
    );

    // If document is signature, update the target user's signatureUrl!
    if (doc.category === 'signature') {
      if (doc.userRole === 'teacher' || doc.userRole === 'assistant_headteacher' || doc.userRole === 'headteacher') {
        updateTeacher(doc.userId, { signatureUrl: doc.fileUrl });
      } else if (doc.userRole === 'staff') {
        updateStaffMember(doc.userId, { signatureUrl: doc.fileUrl });
      }
    }

    // Notify user
    const userNotif: ProfileNotification = {
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: doc.userRole,
      recipientUserId: doc.userId,
      titleBangla: language === 'bn' ? 'নথিপত্র অনুমোদিত হয়েছে' : 'Document Approved',
      messageBangla: language === 'bn'
        ? `আপনার "${doc.title}" নথিটি প্রধান শিক্ষক কর্তৃক অনুমোদিত হয়েছে এবং অফিশিয়াল আর্কাইভে সংরক্ষিত হয়েছে।`
        : `Your document "${doc.title}" has been approved by the Headteacher and archived.`,
      type: 'document_approved',
      referenceId: doc.id,
      isRead: false,
    };
    setProfileNotifications((prev) => [userNotif, ...prev]);

    try {
      await fetch(`/api/documents/managed/${docId}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve', approverName }),
      });
    } catch {}

    return { success: true, message: language === 'bn' ? 'নথিপত্রটি সফলভাবে অনুমোদিত হয়েছে।' : 'Document approved successfully.' };
  };

  // Reject & Permanently Delete Document
  const rejectDocument = async (
    docId: string,
    reason: string = 'প্রত্যাখ্যান ও অপসারণ করা হয়েছে'
  ): Promise<{ success: boolean; message: string }> => {
    const cleanReason = String(reason || '').trim() || 'প্রত্যাখ্যান ও অপসারণ করা হয়েছে';
    const doc = managedDocuments.find((d) => d.id === docId);
    if (!doc) return { success: false, message: language === 'bn' ? 'নথিটি পাওয়া যায়নি।' : 'Document not found.' };

    try {
      await fetch(`/api/documents/managed/${docId}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject', reason: cleanReason }),
      });
    } catch {}

    setManagedDocuments((prev) => {
      const next = prev.filter((d) => d.id !== docId);
      try {
        localStorage.setItem(`${LOCAL_STORAGE_KEY}_managed_documents`, JSON.stringify(next));
      } catch {}
      writeMirrorSyncAndIdb(MIRROR_KEYS.managedDocuments, next);
      return next;
    });

    setProfileNotifications((prev) => {
      const next = prev.filter((n) => n.referenceId !== docId);
      try {
        localStorage.setItem(`${LOCAL_STORAGE_KEY}_profile_notifications`, JSON.stringify(next));
      } catch {}
      writeMirrorSyncAndIdb(MIRROR_KEYS.profileNotifications, next);
      return next;
    });

    return {
      success: true,
      message: language === 'bn' ? 'নথিপত্রটি স্থায়ীভাবে মুছে ফেলা হয়েছে।' : 'Document permanently deleted.',
    };
  };

  // Request Document Correction
  const requestDocumentCorrection = async (
    docId: string,
    notes: string
  ): Promise<{ success: boolean; message: string }> => {
    const doc = managedDocuments.find((d) => d.id === docId);
    if (!doc) return { success: false, message: language === 'bn' ? 'নথিটি পাওয়া যায়নি।' : 'Document not found.' };

    const updatedDoc: ManagedDocument = {
      ...doc,
      correctionRequested: true,
      correctionNotes: notes,
    };

    setManagedDocuments((prev) =>
      prev.map((d) => (d.id === docId ? updatedDoc : d))
    );

    const userNotif: ProfileNotification = {
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: doc.userRole,
      recipientUserId: doc.userId,
      titleBangla: language === 'bn' ? 'নথিপত্র সংশোধনের নির্দেশ' : 'Document Correction Required',
      messageBangla: language === 'bn'
        ? `আপনার "${doc.title}" নথির বিষয়ে প্রধান শিক্ষকের নির্দেশনা: ${notes}। স্পষ্ট ও সঠিক কপি পুনরায় আপলোড করুন।`
        : `Headteacher instructions for "${doc.title}": ${notes}. Please upload a clear and accurate copy again.`,
      type: 'correction_requested',
      referenceId: doc.id,
      isRead: false,
    };
    setProfileNotifications((prev) => [userNotif, ...prev]);

    try {
      await fetch(`/api/documents/managed/${docId}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'correction', notes }),
      });
    } catch {}

    return { success: true, message: language === 'bn' ? 'সংশোধনের নির্দেশ পাঠানো হয়েছে।' : 'Correction instructions sent.' };
  };

  // Delete Managed Document
  const deleteManagedDocument = async (docId: string): Promise<{ success: boolean; message: string }> => {
    setManagedDocuments((prev) => prev.filter((d) => d.id !== docId));
    try {
      await fetch(`/api/documents/managed/${docId}`, { method: 'DELETE' });
    } catch {}
    return { success: true, message: language === 'bn' ? 'নথিটি স্থায়ীভাবে মুছে ফেলা হয়েছে।' : 'Document deleted permanently.' };
  };


  // Helper Translation & Localized Formatters
  const t = (key: TranslationKey, params?: Record<string, string | number>): string => {
    return translateKey(language, key, params);
  };

  const pickLang = (bn?: string | null, en?: string | null): string =>
    pickLocalized(language, bn, en);

  const formatDateLoc = (d?: string | Date | null): string =>
    formatDateLocalized(d, language);

  const formatNumLoc = (v: number | string, decimals?: number): string =>
    formatNumberLocalized(v, language, decimals);

  const formatMoneyLoc = (v: number | string, withSpace?: boolean): string =>
    formatCurrencyLocalized(v, language, withSpace);

  const getActorName = () => {
    if (currentRole === 'admin') return currentUser?.name || 'Admin (01792997726)';
    if (currentRole === 'headteacher') return `${headteacherProfile?.nameEnglish || 'Md. Sohel Rana'} (Headteacher)`;
    if (currentRole === 'assistant_headteacher') return 'Begum Rokeya (Asst Headteacher)';
    if (currentRole === 'teacher') return 'Jannatul Ferdous (Teacher)';
    if (currentRole === 'student') return 'Abdullah Al Maruf (Student)';
    return 'Guardian';
  };

  const addAudit = (action: string, module: AuditLog['module'], details: string) => {
    const now = new Date();
    const formatted = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const newLog: AuditLog = {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: formatted,
      userRole: currentRole,
      userName: getActorName(),
      action,
      module,
      details,
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  // Actions
  const addStudent = (studentData: Omit<Student, 'id'>) => {
    // Check duplicate admission number
    const existing = students.find(
      (s) => s.admissionNo.trim().toLowerCase() === studentData.admissionNo.trim().toLowerCase()
    );
    if (existing) {
      return {
        success: false,
        message: language === 'bn' 
          ? `ভর্তি নম্বর "${studentData.admissionNo}" ইতিমধ্যে ব্যবহৃত হয়েছে!`
          : `Admission number "${studentData.admissionNo}" is already taken!`,
      };
    }

    const rawStuMob = studentData.mobile || (studentData as any).studentMobile || '';
    if (String(rawStuMob).trim()) {
      const dupMob = findDuplicateMobileInRecords(rawStuMob, {
        adminMobile: adminAccountInfo?.mobile,
        headteacherMobile: headteacherProfile.mobile,
        teachers,
        teacherAccounts,
        staffMembers,
        students,
        guardianAccounts: guardianAccountsList,
        guardianProfiles,
        pendingRegistrations,
        accountStatuses,
        deletedAccounts,
      });
      if (dupMob.exists) {
        return { success: false, message: DUPLICATE_MOBILE_ERROR };
      }
    }

    const normMob = normalizeMobile(studentData.mobile);
    const normGuardianMob = normalizeMobile(studentData.guardianMobile);

    const newStudent: Student = {
      ...studentData,
      mobile: normMob.length === 11 && normMob.startsWith('01') ? normMob : studentData.mobile,
      ...(studentData.guardianMobile
        ? {
            guardianMobile:
              normGuardianMob.length === 11 && normGuardianMob.startsWith('01')
                ? normGuardianMob
                : studentData.guardianMobile,
          }
        : {}),
      id: `s-${Date.now()}`,
    };

    setStudents((prev) => [...prev, newStudent]);
    // Sync new student to server database
    fetch('/api/students', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(currentUser?.token ? { Authorization: `Bearer ${currentUser.token}` } : {}),
      },
      body: JSON.stringify(newStudent),
    }).catch((e) => console.warn('Failed to push student to server:', e));

    addAudit(
      'New Student Admission',
      'admission',
      `Admitted ${newStudent.nameEnglish} (${newStudent.admissionNo}) in Class ${newStudent.classId}, Roll ${newStudent.rollNo}`
    );

    return {
      success: true,
      message: language === 'bn' ? 'শিক্ষার্থী ভর্তি সফলভাবে সম্পন্ন হয়েছে!' : 'Student successfully admitted!',
      id: newStudent.id,
    };
  };

  // Hydrate student photos from IndexedDB if available
  useEffect(() => {
    let isMounted = true;
    const hydratePhotos = async () => {
      try {
        let changed = false;
        const updatedStudents = await Promise.all(
          students.map(async (st) => {
            const idbPhoto = await getStudentPhoto(st.id);
            if (idbPhoto && idbPhoto !== st.photoUrl) {
              changed = true;
              return { ...st, photoUrl: idbPhoto };
            }
            return st;
          })
        );
        if (changed && isMounted) {
          setStudents(updatedStudents);
        }
      } catch (e) {
        console.error('Failed to hydrate student photos from IDB:', e);
      }
    };
    hydratePhotos();
    return () => {
      isMounted = false;
    };
  }, []);

  const updateStudent = (id: string, updated: Partial<Student>): { success: boolean; message: string } => {
    const rawStuMob = updated.mobile ?? (updated as any).studentMobile;
    let normalizedUpdates = { ...updated };
    if (rawStuMob !== undefined && String(rawStuMob).trim()) {
      const dupMob = findDuplicateMobileInRecords(
        String(rawStuMob),
        {
          adminMobile: adminAccountInfo?.mobile,
          headteacherMobile: headteacherProfile.mobile,
          teachers,
          teacherAccounts,
          staffMembers,
          students,
          guardianAccounts: guardianAccountsList,
          guardianProfiles,
          pendingRegistrations,
          accountStatuses,
          deletedAccounts,
        },
        { type: 'student', id }
      );
      if (dupMob.exists) {
        return { success: false, message: DUPLICATE_MOBILE_ERROR };
      }
      const norm = normalizeMobile(String(rawStuMob));
      if (norm.length === 11 && norm.startsWith('01')) {
        if (updated.mobile !== undefined) normalizedUpdates.mobile = norm;
        if ((updated as any).studentMobile !== undefined) (normalizedUpdates as any).studentMobile = norm;
      }
    }
    if (updated.guardianMobile !== undefined && String(updated.guardianMobile).trim()) {
      const normG = normalizeMobile(updated.guardianMobile);
      if (normG.length === 11 && normG.startsWith('01')) {
        normalizedUpdates.guardianMobile = normG;
      }
    }

    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...normalizedUpdates } : s))
    );
    if (normalizedUpdates.photoUrl !== undefined) {
      if (normalizedUpdates.photoUrl) {
        saveStudentPhoto(id, normalizedUpdates.photoUrl).catch((e) =>
          console.error('Failed to save student photo to IDB:', e)
        );
      } else {
        deleteStudentPhoto(id).catch((e) =>
          console.error('Failed to remove student photo from IDB:', e)
        );
      }
    }
    const token = getActiveAuthToken();
    fetch(`/api/students/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(normalizedUpdates),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});
    addAudit('Student Record Updated', 'admission', `Updated record for student ID: ${id}`);
    return {
      success: true,
      message: language === 'bn' ? 'শিক্ষার্থীর তথ্য সফলভাবে আপডেট করা হয়েছে।' : 'Student record updated successfully.',
    };
  };

  const deleteStudent = (id: string, reason: string): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message: language === 'bn'
          ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক শিক্ষার্থী রেকর্ড মুছে ফেলতে পারেন।'
          : 'Unauthorized: Only Admin or Headteacher can delete a student record.',
      };
    }
    const student = students.find((s) => s.id === id);
    if (!student) {
      return { success: false, message: language === 'bn' ? 'শিক্ষার্থী পাওয়া যায়নি' : 'Student not found' };
    }
    setStudents((prev) => prev.filter((s) => s.id !== id));
    setAccountStatuses((prev) => ({
      ...prev,
      [id]: { isActive: false, status: 'deleted', reason },
    }));
    const token = getActiveAuthToken();
    fetch(`/api/students/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ reason }),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});
    addAudit(
      'Student Record Deleted',
      'admission',
      `Deleted student ${student.nameEnglish} (${student.admissionNo}), Class ${student.classId}, Roll ${student.rollNo}. Reason: ${reason}`
    );
    return {
      success: true,
      message: language === 'bn' ? 'শিক্ষার্থীর রেকর্ড সফলভাবে অপসারিত হয়েছে।' : 'Student record successfully deleted.',
    };
  };

  const saveAdmissionApplication = (
    appData: Omit<AdmissionApplication, 'id' | 'applicationId' | 'submittedAt'>
  ): AdmissionApplication => {
    const count = admissionApplications.length + 45;
    const appId = `ADM-2026-${String(count).padStart(4, '0')}`;
    const now = new Date();
    const submittedAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const newApp: AdmissionApplication = {
      ...appData,
      id: `adm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      applicationId: appId,
      submittedAt,
    };

    setAdmissionApplications((prev) => [newApp, ...prev]);
    const applicantFullName = newApp.studentName || newApp.studentNameEnglish || 'Applicant';
    const optimisticAdmNotif: InAppNotification = {
      id: `notif-adm-${newApp.id}`,
      type: 'admission_application',
      targetRole: 'headteacher',
      titleBangla: `নতুন ভর্তি আবেদন: ${applicantFullName}`,
      titleEnglish: `New Admission Application: ${newApp.studentNameEnglish || applicantFullName}`,
      messageBangla: `${applicantFullName} (${newApp.classId || ''}) • মোবাইল: ${newApp.mobile || ''}`,
      messageEnglish: `${newApp.studentNameEnglish || applicantFullName} (${newApp.classId || ''}) • Mobile: ${newApp.mobile || ''}`,
      applicationId: newApp.id,
      applicantName: applicantFullName,
      applicantClassId: newApp.classId,
      applicantMobile: newApp.mobile,
      submittedAt,
      actionStatus: 'pending',
      isReadBy: [],
      createdAt: new Date().toISOString(),
    };
    setInAppNotifications((prev) => [
      optimisticAdmNotif,
      ...prev.filter((n) => n.id !== optimisticAdmNotif.id && n.applicationId !== newApp.id),
    ]);
    const token = getActiveAuthToken();
    fetch('/api/applications/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ applications: [newApp] }),
    })
      .then(() => refreshLeaveAndNotifications())
      .catch(() => {});
    addAudit(
      'Online Admission Application Received',
      'admission',
      `Received application #${appId} for ${appData.studentName} (${appData.studentNameEnglish || ''}) into Class ${appData.classId}. Fees: Tuition BDT ${appData.tuitionFee}, Exam BDT ${appData.examinationFee}, Other BDT ${appData.otherFees}.`
    );
    return newApp;
  };

  const updateAdmissionApplication = (id: string, updates: Partial<AdmissionApplication>) => {
    setAdmissionApplications((prev) =>
      prev.map((app) => (app.id === id ? { ...app, ...updates } : app))
    );
    addAudit('Admission Application Updated', 'admission', `Updated application ID: ${id}`);
  };

  const approveAdmissionApplication = (
    appId: string,
    classId: string,
    section: string,
    rollNo: number,
    session?: string
  ): { success: boolean; message: string; studentId?: string } => {
    const app = admissionApplications.find((a) => a.id === appId);
    if (!app) return { success: false, message: 'Application not found' };

    const cleanSection = String(section || '').trim();
    const cleanSession = String(session || schoolInfo.currentSession || new Date().getFullYear()).trim();
    const parsedRoll = Number(rollNo);

    if (!Number.isInteger(parsedRoll) || parsedRoll < 1 || parsedRoll > 9999) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অনুমোদনের আগে সঠিক রোল নম্বর প্রদান করুন (১ বা ততোধিক সংখ্যা)।'
            : 'Please enter a valid positive Roll Number before approving.',
      };
    }

    if (!cleanSection) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অনুমোদনের আগে শাখা (Section) নির্ধারণ করুন।'
            : 'Please select or enter a Section before approving.',
      };
    }

    if (!cleanSession) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অনুমোদনের আগে শিক্ষাবর্ষ (Session) প্রদান করুন।'
            : 'Please enter an Academic Session before approving.',
      };
    }

    // Prevent duplicate enrollment
    if (app.status === 'approved' && app.approvedStudentId) {
      const alreadyExists = students.find((s) => s.id === app.approvedStudentId);
      if (alreadyExists) {
        return {
          success: false,
          message: language === 'bn'
            ? 'এই আবেদনটি ইতিমধ্যে অনুমোদিত হয়ে শিক্ষার্থী তালিকায় যুক্ত রয়েছে!'
            : 'This application is already approved and enrolled in the student list!',
        };
      }
    }

    // Prevent duplicate roll number within the same class, section, and session
    const duplicateRollStudent = students.find(
      (s) =>
        s.status === 'active' &&
        s.classId === classId &&
        String(s.section || '').trim().toLowerCase() === cleanSection.toLowerCase() &&
        String(s.session || '').trim() === cleanSession &&
        Number(s.rollNo) === parsedRoll
    );
    if (duplicateRollStudent) {
      return {
        success: false,
        message:
          language === 'bn'
            ? `এই শ্রেণি, শাখা (${cleanSection}) ও সেশনে (${cleanSession}) রোল নম্বর ${parsedRoll} ইতিমধ্যে ব্যবহৃত হয়েছে। অনুগ্রহ করে অন্য রোল নম্বর দিন।`
            : `Roll Number ${parsedRoll} is already assigned in this class, section (${cleanSection}), and session (${cleanSession}). Please enter a different Roll Number.`,
      };
    }

    if (String(app.mobile || '').trim()) {
      const dupMob = findDuplicateMobileInRecords(app.mobile, {
        adminMobile: adminAccountInfo?.mobile,
        headteacherMobile: headteacherProfile.mobile,
        teachers,
        teacherAccounts,
        staffMembers,
        students,
        guardianAccounts: guardianAccountsList,
        guardianProfiles,
        pendingRegistrations,
        accountStatuses,
        deletedAccounts,
      });
      if (dupMob.exists) {
        return { success: false, message: DUPLICATE_MOBILE_ERROR };
      }
    }

    const normAppMob = normalizeMobile(app.mobile);
    const count = students.length + 10;
    const admissionNo = `CCS-${cleanSession}-${String(count).padStart(3, '0')}`;
    const resolvedGuardianName =
      app.guardianName?.trim() ||
      app.fatherNameBangla ||
      app.fatherNameEnglish ||
      app.fatherName ||
      app.motherNameBangla ||
      app.motherNameEnglish ||
      app.motherName ||
      '';

    const newStudent: Student = {
      id: `s-${Date.now()}`,
      admissionNo,
      rollNo: parsedRoll,
      nameBangla: app.studentName,
      nameEnglish: app.studentNameEnglish || app.studentName,
      classId,
      section: cleanSection,
      session: cleanSession,
      gender: app.gender,
      dob: app.dob,
      bloodGroup: app.bloodGroup || 'A+',
      admissionDate: app.admissionDate || new Date().toISOString().split('T')[0],
      fatherName: app.fatherNameEnglish || app.fatherName,
      fatherNameBangla: app.fatherNameBangla,
      fatherNameEnglish: app.fatherNameEnglish || app.fatherName,
      motherName: app.motherNameEnglish || app.motherName,
      motherNameBangla: app.motherNameBangla,
      motherNameEnglish: app.motherNameEnglish || app.motherName,
      fatherNid: app.fatherNid,
      motherNid: app.motherNid,
      fatherNidImage: app.fatherNidImage,
      motherNidImage: app.motherNidImage,
      birthCertificateImage: app.birthCertificateImage,
      birthRegNo: app.birthRegNo,
      guardianName: resolvedGuardianName,
      guardianRelation: 'Guardian (অভিভাবক)',
      mobile: normAppMob.length === 11 && normAppMob.startsWith('01') ? normAppMob : app.mobile,
      presentAddress: app.presentAddress,
      permanentAddress: app.permanentAddress,
      presentAddressObj: app.presentAddressObj,
      permanentAddressObj: app.permanentAddressObj,
      status: 'active',
      religion: app.religion,
      nationality: app.nationality,
      isDisabled: app.isDisabled,
      previouslyStudiedElsewhere: app.previouslyStudiedElsewhere,
      previousSchoolName: app.previousSchoolName,
      tuitionFee: app.tuitionFee,
      examinationFee: app.examinationFee,
      otherFees: app.otherFees,
      applicationId: app.applicationId,
    };

    setStudents((prev) => [...prev, newStudent]);
    setAdmissionApplications((prev) =>
      prev.map((a) =>
        a.id === appId
          ? {
              ...a,
              status: 'approved',
              approvedStudentId: newStudent.id,
              classId,
              section: cleanSection,
              rollNo: parsedRoll,
              session: cleanSession,
            }
          : a
      )
    );
    setInAppNotifications((prev) =>
      prev.map((n) => (n.applicationId === appId ? { ...n, actionStatus: 'approved' } : n))
    );

    const token = getActiveAuthToken();
    fetch('/api/students', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(newStudent),
    })
      .then(() => {
        if (token) {
          return fetch(`/api/applications/${encodeURIComponent(appId)}/review`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              status: 'approved',
              approvedStudentId: newStudent.id,
              classId,
              section: cleanSection,
              rollNo: parsedRoll,
              session: cleanSession,
            }),
          });
        }
        return undefined;
      })
      .then(() => {
        const docsToUpload: Array<{ docType: string; fileData?: string; fileName: string }> = [
          { docType: 'birth_certificate', fileData: app.birthCertificateImage, fileName: 'birth_certificate' },
          { docType: 'father_nid', fileData: app.fatherNidImage, fileName: 'father_nid' },
          { docType: 'mother_nid', fileData: app.motherNidImage, fileName: 'mother_nid' },
        ];
        docsToUpload.forEach((doc) => {
          if (doc.fileData && doc.fileData.startsWith('data:')) {
            fetch(`/api/students/${encodeURIComponent(newStudent.id)}/documents`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
              body: JSON.stringify({
                docType: doc.docType,
                fileData: doc.fileData,
                fileName: doc.fileName,
                uploadedBy: getActorName(),
              }),
            }).catch(() => {});
          }
        });
      })
      .then(() => refreshDashboardSummary())
      .catch(() => {});

    addAudit(
      'Admission Application Approved & Enrolled',
      'admission',
      `Approved application #${app.applicationId}. Enrolled as Student ${newStudent.nameEnglish} (${admissionNo}) in Class ${classId}, Section ${cleanSection}, Roll ${parsedRoll}, Session ${cleanSession}.`
    );

    return {
      success: true,
      message: language === 'bn'
        ? `আবেদনটি সফলভাবে অনুমোদিত হয়েছে এবং শিক্ষার্থী তালিকায় যুক্ত করা হয়েছে (ভর্তি নম্বর: ${admissionNo})!`
        : `Application successfully approved and enrolled (Admission No: ${admissionNo})!`,
      studentId: newStudent.id,
    };
  };

  const addTeacher = (teacherData: Omit<Teacher, 'id' | 'employeeId'>): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message: language === 'bn'
          ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক নতুন শিক্ষক অ্যাকাউন্ট তৈরি করতে পারেন।'
          : 'Unauthorized: Only Admin or Headteacher can create teacher sub-accounts.',
      };
    }

    const rawMob = teacherData.mobile || teacherData.phone || '';
    if (String(rawMob).trim()) {
      const dup = findDuplicateMobileInRecords(rawMob, {
        adminMobile: adminAccountInfo?.mobile,
        headteacherMobile: headteacherProfile.mobile,
        teachers,
        teacherAccounts,
        staffMembers,
        students,
        guardianAccounts: guardianAccountsList,
        guardianProfiles,
        pendingRegistrations,
        accountStatuses,
        deletedAccounts,
      });
      if (dup.exists) {
        return { success: false, message: DUPLICATE_MOBILE_ERROR };
      }
    }

    const normMob = normalizeMobile(rawMob);
    const canonicalMob = normMob.length === 11 && normMob.startsWith('01') ? normMob : rawMob;

    const count = teachers.length + 1;
    const employeeId = `CCS-EMP-${String(count).padStart(3, '0')}`;
    const newTeacher: Teacher = {
      ...teacherData,
      mobile: canonicalMob,
      ...(teacherData.phone ? { phone: canonicalMob } : {}),
      id: `t-${Date.now()}`,
      employeeId,
      role: teacherData.role || 'teacher',
      status: teacherData.status || 'active',
      isSubAccountDisabled: false,
      permissions: teacherData.permissions || {
        canMarkAttendance: true,
        canInputMarks: true,
        canCollectFees: false,
        canManageSchedule: false,
      },
    };
    setTeachers((prev) => [...prev, newTeacher]);
    const token = getActiveAuthToken();
    fetch('/api/teachers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(newTeacher),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});
    addAudit(
      'Teacher Sub-Account Created',
      'settings',
      `Created teacher account for ${newTeacher.nameEnglish} (${employeeId}) with role: ${newTeacher.role}.`
    );
    return {
      success: true,
      message: language === 'bn' ? 'শিক্ষক অ্যাকাউন্ট সফলভাবে তৈরি করা হয়েছে!' : 'Teacher account successfully created!',
    };
  };

  const updateTeacher = (id: string, updates: Partial<Teacher>): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin' && id !== activeTeacherId) {
      return {
        success: false,
        message: language === 'bn'
          ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক অ্যাকাউন্ট তথ্য বা পারমিশন পরিবর্তন করতে পারেন।'
          : 'Unauthorized: Only Admin or Headteacher can update teacher permissions or accounts.',
      };
    }

    const rawMob = updates.mobile ?? updates.phone;
    let normalizedUpdates = { ...updates };
    if (rawMob !== undefined && String(rawMob).trim()) {
      const dup = findDuplicateMobileInRecords(
        String(rawMob),
        {
          adminMobile: adminAccountInfo?.mobile,
          headteacherMobile: headteacherProfile.mobile,
          teachers,
          teacherAccounts,
          staffMembers,
          students,
          guardianAccounts: guardianAccountsList,
          guardianProfiles,
          pendingRegistrations,
          accountStatuses,
          deletedAccounts,
        },
        { type: 'teacher', id }
      );
      if (dup.exists) {
        return { success: false, message: DUPLICATE_MOBILE_ERROR };
      }
      const norm = normalizeMobile(String(rawMob));
      if (norm.length === 11 && norm.startsWith('01')) {
        if (updates.mobile !== undefined) normalizedUpdates.mobile = norm;
        if (updates.phone !== undefined) normalizedUpdates.phone = norm;
      }
    }

    setTeachers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...normalizedUpdates } : t))
    );
    if (id === 't-1') {
      const nextQual =
        normalizedUpdates.qualification !== undefined
          ? normalizedUpdates.qualification
          : normalizedUpdates.qualifications !== undefined
          ? normalizedUpdates.qualifications
          : undefined;
      setHeadteacherProfile((prev) => ({
        ...prev,
        ...(normalizedUpdates.nameBangla !== undefined ? { nameBangla: normalizedUpdates.nameBangla } : {}),
        ...(normalizedUpdates.nameEnglish !== undefined ? { nameEnglish: normalizedUpdates.nameEnglish } : {}),
        ...(normalizedUpdates.email !== undefined ? { email: normalizedUpdates.email } : {}),
        ...(normalizedUpdates.joiningDate !== undefined ? { joiningDate: normalizedUpdates.joiningDate } : {}),
        ...(nextQual !== undefined ? { qualification: nextQual } : {}),
        ...(normalizedUpdates.publicBio !== undefined ? { bio: normalizedUpdates.publicBio } : {}),
      }));
    }
    const token = getActiveAuthToken();
    fetch(`/api/teachers/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(normalizedUpdates),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});
    addAudit('Teacher Account Updated', 'settings', `Updated details for teacher ID: ${id}`);
    return { success: true, message: 'Teacher account successfully updated' };
  };

  const toggleTeacherStatus = (id: string, disable: boolean): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message: language === 'bn' ? 'শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক অ্যাকাউন্ট নিষ্ক্রিয় বা সক্রিয় করতে পারেন।' : 'Unauthorized: Only Admin or Headteacher can disable/enable accounts.',
      };
    }
    const nextStatus = disable ? 'inactive' : 'active';
    setTeachers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isSubAccountDisabled: disable, status: nextStatus } : t))
    );
    setAccountStatuses((prev) => ({
      ...prev,
      [id]: { isActive: !disable, status: nextStatus },
    }));
    const token = getActiveAuthToken();
    fetch(`/api/accounts/teacher/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        isActive: !disable,
        status: nextStatus,
        updatedBy: getActorName(),
      }),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});
    addAudit('Teacher Sub-Account Status Toggled', 'settings', `${disable ? 'Disabled' : 'Enabled'} sub-account for teacher ID: ${id}`);
    return {
      success: true,
      message: language === 'bn'
        ? `শিক্ষক অ্যাকাউন্ট সফলভাবে ${disable ? 'নিষ্ক্রিয়' : 'সক্রিয়'} করা হয়েছে!`
        : `Teacher sub-account successfully ${disable ? 'disabled' : 'enabled'}!`,
    };
  };

  const deleteTeacher = (id: string): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message: language === 'bn' ? 'শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক শিক্ষক অ্যাকাউন্ট মুছতে পারেন।' : 'Unauthorized: Only Admin or Headteacher can delete accounts.',
      };
    }
    const t = teachers.find((tech) => tech.id === id);
    if (!t) return { success: false, message: 'Teacher not found' };
    if (t.id === 't-1' || t.role === 'headteacher' || t.employeeId === 'CCS-EMP-001') {
      return {
        success: false,
        message: language === 'bn' ? 'প্রধান শিক্ষক অ্যাকাউন্ট ডিলিট করা যাবে না।' : 'Headteacher account cannot be deleted.',
      };
    }
    setTeachers((prev) => {
      const next = prev.filter((tech) => tech.id !== id);
      writeMirrorSyncAndIdb(MIRROR_KEYS.teachers, next);
      return next;
    });
    setTeacherAccounts((prev) => {
      const next = prev.filter((acc) => acc.teacherId !== id && acc.id !== id);
      writeMirrorSyncAndIdb(MIRROR_KEYS.teacherAccounts, next);
      return next;
    });
    setPendingRegistrations((prev) => {
      const next = prev.filter((r) => !(r.accountType === 'teacher' && (r.teacherId === id || (t.mobile && r.mobile === t.mobile))));
      writeMirrorSyncAndIdb(MIRROR_KEYS.pendingRegistrations, next);
      return next;
    });
    setAccountStatuses((prev) => ({
      ...prev,
      [id]: { isActive: false, status: 'deleted' },
    }));
    const token = getActiveAuthToken();
    fetch(`/api/teachers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});
    addAudit('Teacher Sub-Account Deleted', 'settings', `Deleted teacher account for ${t.nameEnglish} (${t.employeeId})`);
    return {
      success: true,
      message: language === 'bn' ? 'শিক্ষক অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলা হয়েছে!' : 'Teacher account permanently deleted!',
    };
  };

  const deleteStaffMember = async (id: string): Promise<{ success: boolean; message: string }> => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message: language === 'bn' ? 'শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক স্টাফ বা হিসাবরক্ষক অ্যাকাউন্ট ডিলিট করতে পারবেন।' : 'Unauthorized: Only Admin or Headteacher can delete staff or accountant accounts.',
      };
    }
    const target = staffMembers.find((s) => s.id === id || s.employeeId === id);
    if (!target) {
      return {
        success: false,
        message: language === 'bn' ? 'স্টাফ বা হিসাবরক্ষক খুঁজে পাওয়া যায়নি।' : 'Staff or accountant account not found.',
      };
    }
    const cleanTargetMob = String(target.mobile || '').replace(/\D/g, '').slice(-11);
    if (
      target.id === 'ht-sohel-rana' ||
      target.id === 't-1' ||
      target.id === 'CCS-EMP-001' ||
      target.id === 'admin-01792997726' ||
      cleanTargetMob === '01324221733' ||
      cleanTargetMob === '01792997726'
    ) {
      return {
        success: false,
        message: language === 'bn' ? 'প্রধান শিক্ষক ও অ্যাডমিন অ্যাকাউন্ট ডিলিট করা যাবে না।' : 'Headteacher and Admin accounts cannot be deleted.',
      };
    }

    const token = getActiveAuthToken();
    try {
      const res = await fetch(`/api/staff/${encodeURIComponent(target.id)}`, {
        method: 'DELETE',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        return {
          success: false,
          message: data.error || (language === 'bn' ? 'ডিলিট করা ব্যর্থ হয়েছে।' : 'Failed to delete account.'),
        };
      }

      setStaffMembers((prev) => {
        const next = prev.filter((s) => s.id !== target.id && s.employeeId !== target.employeeId);
        writeMirrorSyncAndIdb(MIRROR_KEYS.staffMembers, next);
        return next;
      });
      setPendingRegistrations((prev) => {
        const next = prev.filter(
          (r) =>
            !(
              r.accountType === 'staff' &&
              (r.staffId === target.id ||
                r.employeeId === target.employeeId ||
                (cleanTargetMob && String(r.mobile || '').replace(/\D/g, '').slice(-11) === cleanTargetMob))
            )
        );
        writeMirrorSyncAndIdb(MIRROR_KEYS.pendingRegistrations, next);
        return next;
      });
      setAccountStatuses((prev) => {
        const next = {
          ...prev,
          [target.id]: { isActive: false, status: 'deleted' as const },
        };
        writeMirrorSyncAndIdb(MIRROR_KEYS.accountStatuses, next);
        return next;
      });
      addAudit(
        'Staff/Accountant Deleted',
        'settings',
        `Permanently deleted staff/accountant account for ${target.nameEnglish || target.nameBangla} (${target.employeeId || target.id})`
      );
      await refreshDashboardSummary();
      return {
        success: true,
        message: data.message || (language === 'bn' ? 'স্টাফ/হিসাবরক্ষক অ্যাকাউন্ট স্থায়ীভাবে ডিলিট করা হয়েছে।' : 'Staff/Accountant account permanently deleted.'),
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || (language === 'bn' ? 'সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।' : 'Server connection error.'),
      };
    }
  };

  const saveStudentAttendance = async (
    date: string,
    classId: string,
    section: string,
    records: Array<{ studentId: string; rollNo: number; status: AttendanceStatus; timeIn?: string; remarks?: string; classId?: string; section?: string }>,
    auditReason?: string
  ): Promise<{ success: boolean; smsDeliverySummary?: any }> => {
    const dhakaNow = getDhakaNow();
    const actor = getActorName();
    const submittedStudentIds = new Set(records.map((r) => r.studentId));
    const existingByStudentId = new Map<string, StudentAttendanceRecord>();
    studentAttendance.forEach((r) => {
      if (r.date === date) existingByStudentId.set(r.studentId, r);
    });

    const newRecords: StudentAttendanceRecord[] = records.map((rec) => {
      const existing = existingByStudentId.get(rec.studentId);
      const studentObj = students.find((s) => s.id === rec.studentId);
      let auditTrail = existing?.auditTrail ? [...existing.auditTrail] : [];
      const effectiveTimeIn =
        rec.status === 'present' || rec.status === 'late' ? rec.timeIn || dhakaNow.timeHHMM : undefined;
      const evalRes =
        rec.status === 'late' && effectiveTimeIn
          ? evaluateAttendanceStatus(effectiveTimeIn, schedule.studentLateCutoff || '08:10', schedule.studentAttendanceDeadline || '08:30')
          : null;

      if (existing && existing.status !== rec.status) {
        auditTrail.push({
          modifiedBy: actor,
          oldStatus: existing.status,
          newStatus: rec.status,
          timestamp: new Date().toISOString(),
          reason:
            auditReason ||
            (existing.status === 'absent'
              ? `পূর্ববর্তী অনুপস্থিতি অডিট লগে সংরক্ষিত রেখে ${rec.status} হিসেবে আপডেট`
              : 'Attendance updated during verification'),
        });
      }

      const wasOriginallyAutoAbsent = Boolean(
        existing?.wasOriginallyAutoAbsent || existing?.verifiedBy === 'auto_absence'
      );

      const resolvedClassId =
        rec.classId && rec.classId !== 'all'
          ? rec.classId
          : classId && classId !== 'all'
          ? classId
          : studentObj?.classId || existing?.classId || 'class_1';

      const resolvedSection =
        rec.section && rec.section !== 'all'
          ? rec.section
          : section && section !== 'all'
          ? section
          : studentObj?.section || existing?.section || 'A';

      return {
        id: existing ? existing.id : `att-${rec.studentId}-${date}`,
        date,
        classId: resolvedClassId,
        section: resolvedSection,
        group: studentObj?.group || existing?.group,
        studentId: rec.studentId,
        rollNo: rec.rollNo,
        status: rec.status,
        timeIn: effectiveTimeIn,
        lateMinutes: rec.status === 'late' ? (evalRes?.lateMinutes ?? existing?.lateMinutes ?? 0) : 0,
        wasOriginallyAutoAbsent: wasOriginallyAutoAbsent || undefined,
        originalAbsenceAt: existing?.originalAbsenceAt || (wasOriginallyAutoAbsent ? existing?.verifiedAt : undefined),
        remarks: rec.remarks,
        markedBy: actor,
        verifiedBy: existing?.verifiedBy === 'auto_absence' && existing.status === rec.status ? 'auto_absence' : 'manual',
        verifiedAt: new Date().toISOString(),
        auditTrail,
      };
    });

    setStudentAttendance((prev) => {
      const others = prev.filter((r) => !(r.date === date && submittedStudentIds.has(r.studentId)));
      return dedupeRecordsByCompositeKey([...others, ...newRecords], 'studentId');
    });

    const presentCount = records.filter((r) => r.status === 'present' || r.status === 'late').length;
    addAudit(
      'Student Attendance Saved',
      'attendance',
      `Class ${classId} Sec ${section} on ${date}: ${presentCount}/${records.length} present. Reason/Note: ${auditReason || 'Routine Daily Roll Call'}`
    );

    let smsDeliverySummary: any = null;
    let syncSuccess = true;
    if (newRecords.length > 0) {
      const token = getActiveAuthToken();
      if (token) {
        try {
          const res = await fetch('/api/attendance/records/sync', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ studentRecords: newRecords }),
          });
          if (res.ok) {
            const data = await res.json().catch(() => ({}));
            smsDeliverySummary = data?.smsDeliverySummary || null;
            refreshAttendanceRecords(date).catch(() => {});
          } else if (res.status === 401) {
            syncSuccess = false;
            localStorage.removeItem('ccs_auth_session');
            setCurrentUser(null);
            setCurrentRole('guardian');
            setAttendanceSyncMeta((prev) => ({ ...prev, error: null }));
          } else {
            syncSuccess = false;
            setAttendanceSyncMeta((prev) => ({
              ...prev,
              error: `Attendance sync failed (HTTP ${res.status})`,
            }));
          }
        } catch (err: any) {
          syncSuccess = false;
          setAttendanceSyncMeta((prev) => ({
            ...prev,
            error: err?.message || 'Network error while saving attendance',
          }));
        }
      }
    }

    return { success: syncSuccess, smsDeliverySummary };
  };

  const teacherCheckIn = (teacherId: string, customTime?: string, date?: string) => {
    const dhakaNow = getDhakaNow();
    const targetDate = date || dhakaNow.dateISO;
    const teacher = teachers.find((t) => t.id === teacherId);
    if (!teacher) return;

    const timeStr = customTime || dhakaNow.timeHHMM;
    const evalRes = evaluateAttendanceStatus(
      timeStr,
      schedule.teacherLateCutoff || '08:10',
      schedule.teacherAttendanceDeadline || '08:30'
    );
    const existing = teacherAttendance.find((r) => r.date === targetDate && r.teacherId === teacherId);
    const actor = getActorName();
    const wasAutoAbsent = Boolean(existing?.verifiedBy === 'auto_absence' || existing?.wasOriginallyAutoAbsent);
    const priorAudit = Array.isArray(existing?.auditTrail) ? [...existing.auditTrail] : [];
    const nextAudit =
      existing && existing.status === 'absent'
        ? [
            ...priorAudit,
            {
              modifiedBy: actor,
              oldStatus: 'absent',
              newStatus: evalRes.status,
              timestamp: new Date().toISOString(),
              reason: `পূর্ববর্তী অনুপস্থিতি অডিট লগে রেখে ${timeStr} সময়ে শিক্ষক চেক-ইন (${evalRes.isLate ? `${evalRes.lateMinutes} মি. দেরি` : 'যথাসময়ে'})`,
            },
          ]
        : [
            ...priorAudit,
            {
              modifiedBy: actor,
              oldStatus: existing?.status || 'not_marked',
              newStatus: evalRes.status,
              timestamp: new Date().toISOString(),
              reason: `শিক্ষক চেক-ইন (${timeStr})`,
            },
          ];

    const syncedRec: TeacherAttendanceRecord = {
      id: existing?.id || `t-att-${teacherId}-${targetDate}`,
      date: targetDate,
      teacherId,
      teacherName: `${teacher.nameEnglish} (${teacher.designation})`,
      checkInTime: timeStr,
      timeIn: timeStr,
      status: evalRes.status,
      lateMinutes: evalRes.lateMinutes,
      durationHours: existing?.durationHours || 6.0,
      wasOriginallyAutoAbsent: wasAutoAbsent || undefined,
      originalAbsenceAt: existing?.originalAbsenceAt,
      verifiedBy: 'manual',
      auditTrail: nextAudit,
    };

    setTeacherAttendance((prev) =>
      dedupeRecordsByCompositeKey(
        [...prev.filter((r) => !(r.date === targetDate && r.teacherId === teacherId)), syncedRec],
        'teacherId'
      )
    );

    const authToken = getActiveAuthToken();
    if (authToken) {
      fetch('/api/attendance/teacher-checkin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          teacherId,
          date: targetDate,
          overrideTimeHHMM: customTime,
          markedBy: actor,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.success && d.record) {
            setTeacherAttendance((prev) =>
              dedupeRecordsByCompositeKey(
                [...prev.filter((r) => !(r.date === d.record.date && r.teacherId === d.record.teacherId)), d.record],
                'teacherId'
              )
            );
          }
        })
        .catch(() => {});
    }

    addAudit(
      'Teacher Check-In',
      'attendance',
      `${teacher.nameEnglish} checked in at ${timeStr} on ${targetDate} (${evalRes.isLate ? `${evalRes.lateMinutes} mins Late` : 'On Time'})`
    );
  };

  const teacherCheckOut = (teacherId: string, customTime?: string, date?: string) => {
    const dhakaNow = getDhakaNow();
    const targetDate = date || dhakaNow.dateISO;
    const timeStr = customTime || dhakaNow.timeHHMM;
    const expectedClosing = schedule.teacherClosingTime || schedule.closingTime || '15:00';
    const teacherObj = teachers.find((t) => t.id === teacherId);
    const actor = getActorName();

    let updatedRec: TeacherAttendanceRecord | null = null;
    setTeacherAttendance((prev) => {
      const existing = prev.find((r) => r.date === targetDate && r.teacherId === teacherId);
      const inTime = existing?.checkInTime || existing?.timeIn || schedule.teacherOpeningTime || schedule.openingTime || '08:00';
      const metrics = calculateOutTimeMetrics(inTime, timeStr, expectedClosing);
      if (existing) {
        updatedRec = {
          ...existing,
          checkInTime: existing.checkInTime || existing.timeIn || inTime,
          timeIn: existing.timeIn || existing.checkInTime || inTime,
          checkOutTime: timeStr,
          durationHours: metrics.durationHours,
          overtimeMinutes: metrics.overtimeMinutes,
          overtimeHours: metrics.overtimeHours,
          expectedClosingTime: metrics.expectedClosingTime,
        };
      } else {
        updatedRec = {
          id: `t-att-${teacherId}-${targetDate}`,
          date: targetDate,
          teacherId,
          teacherName: teacherObj ? `${teacherObj.nameEnglish || teacherObj.nameBangla} (${teacherObj.designation})` : teacherId,
          checkInTime: inTime,
          timeIn: inTime,
          checkOutTime: timeStr,
          status: 'present',
          lateMinutes: 0,
          durationHours: metrics.durationHours,
          overtimeMinutes: metrics.overtimeMinutes,
          overtimeHours: metrics.overtimeHours,
          expectedClosingTime: metrics.expectedClosingTime,
          verifiedBy: 'manual',
          auditTrail: [],
        };
      }
      const next = dedupeRecordsByCompositeKey(
        [...prev.filter((r) => !(r.date === targetDate && r.teacherId === teacherId)), updatedRec],
        'teacherId'
      );
      writeMirrorSyncAndIdb(MIRROR_KEYS.teacherAttendance, next);
      return next;
    });

    const authToken = getActiveAuthToken();
    fetch('/api/attendance/teacher-checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        teacherId,
        date: targetDate,
        overrideTimeHHMM: customTime,
        checkOutTime: timeStr,
        markedBy: actor,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (d?.success && d.record) {
          setTeacherAttendance((prev) => {
            const next = dedupeRecordsByCompositeKey(
              [...prev.filter((r) => !(r.date === d.record.date && r.teacherId === d.record.teacherId)), d.record],
              'teacherId'
            );
            writeMirrorSyncAndIdb(MIRROR_KEYS.teacherAttendance, next);
            return next;
          });
        }
      })
      .catch(() => {});

    addAudit('Teacher Check-Out', 'attendance', `Teacher ${teacherId} checked out at ${timeStr} on ${targetDate}`);
  };

  const markTeacherStatus = (
    teacherId: string,
    status: 'present' | 'late' | 'absent' | 'on_leave',
    date?: string,
    customTime?: string,
    remarks?: string
  ) => {
    const dhakaNow = getDhakaNow();
    const targetDate = date || dhakaNow.dateISO;
    const teacher = teachers.find((t) => t.id === teacherId);
    if (!teacher) return;
    const actor = getActorName();
    const timeStr =
      status === 'present' || status === 'late'
        ? customTime || dhakaNow.timeHHMM
        : undefined;

    let lateMinutes = 0;
    if (status === 'late' && timeStr) {
      const [h, m] = timeStr.split(':').map(Number);
      const [cutoffH, cutoffM] = (schedule.teacherLateCutoff || '08:10').split(':').map(Number);
      lateMinutes = Math.max(0, h * 60 + m - (cutoffH * 60 + cutoffM));
    }

    const existing = teacherAttendance.find((r) => r.date === targetDate && r.teacherId === teacherId);
    const wasAutoAbsent = Boolean(existing?.verifiedBy === 'auto_absence' || existing?.wasOriginallyAutoAbsent);
    const nextAudit = [
      ...(existing?.auditTrail || []),
      {
        modifiedBy: actor,
        oldStatus: existing?.status || 'not_marked',
        newStatus: status,
        timestamp: new Date().toISOString(),
        reason: remarks || `Manual status set to ${status}`,
      },
    ];

    const syncedRec: TeacherAttendanceRecord = {
      id: existing?.id || `t-att-${teacherId}-${targetDate}`,
      date: targetDate,
      teacherId,
      teacherName: `${teacher.nameEnglish} (${teacher.designation})`,
      checkInTime: status === 'absent' || status === 'on_leave' ? undefined : timeStr || existing?.checkInTime,
      timeIn: status === 'absent' || status === 'on_leave' ? undefined : timeStr || existing?.timeIn || existing?.checkInTime,
      checkOutTime: status === 'absent' || status === 'on_leave' ? undefined : existing?.checkOutTime,
      status,
      lateMinutes: status === 'late' ? lateMinutes : 0,
      durationHours: status === 'absent' || status === 'on_leave' ? 0 : existing?.durationHours || 6.0,
      wasOriginallyAutoAbsent: wasAutoAbsent || undefined,
      originalAbsenceAt: existing?.originalAbsenceAt,
      verifiedBy: 'manual',
      remarks: remarks || existing?.remarks,
      auditTrail: nextAudit,
    };

    setTeacherAttendance((prev) =>
      dedupeRecordsByCompositeKey(
        [...prev.filter((r) => !(r.date === targetDate && r.teacherId === teacherId)), syncedRec],
        'teacherId'
      )
    );

    const authToken = getActiveAuthToken();
    if (authToken) {
      fetch('/api/attendance/records/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ teacherRecords: [syncedRec] }),
      })
        .then((res) => {
          if (res.ok) {
            refreshAttendanceRecords(targetDate).catch(() => {});
          }
        })
        .catch(() => {});
    }

    addAudit(
      'Teacher Manual Attendance Marked',
      'attendance',
      `${teacher.nameEnglish} marked ${status} for ${targetDate} by ${actor}`
    );
  };

  const staffCheckIn = (staffId: string, customTime?: string, date?: string) => {
    const dhakaNow = getDhakaNow();
    const targetDate = date || dhakaNow.dateISO;
    const staff = staffMembers.find((s) => s.id === staffId);
    if (!staff) return;

    const timeStr = customTime || dhakaNow.timeHHMM;
    const evalRes = evaluateAttendanceStatus(
      timeStr,
      schedule.teacherLateCutoff || '08:10',
      schedule.teacherAttendanceDeadline || '08:30'
    );
    const existing = staffAttendance.find((r) => r.date === targetDate && r.staffId === staffId);
    const actor = getActorName();
    const wasAutoAbsent = Boolean(existing?.verifiedBy === 'auto_absence' || existing?.wasOriginallyAutoAbsent);
    const priorAudit = Array.isArray(existing?.auditTrail) ? [...existing.auditTrail] : [];
    const nextAudit = [
      ...priorAudit,
      {
        modifiedBy: actor,
        oldStatus: existing?.status || 'not_marked',
        newStatus: evalRes.status,
        timestamp: new Date().toISOString(),
        reason: `কর্মচারী চেক-ইন (${timeStr})`,
      },
    ];

    const syncedRec: StaffAttendanceRecord = {
      id: existing?.id || `stf-att-${staffId}-${targetDate}`,
      date: targetDate,
      staffId,
      staffName: `${staff.nameEnglish || staff.nameBangla} (${staff.designation})`,
      designation: staff.designation,
      checkInTime: timeStr,
      timeIn: timeStr,
      status: evalRes.status,
      lateMinutes: evalRes.lateMinutes,
      durationHours: existing?.durationHours || 7.0,
      wasOriginallyAutoAbsent: wasAutoAbsent || undefined,
      originalAbsenceAt: existing?.originalAbsenceAt,
      verifiedBy: 'manual',
      auditTrail: nextAudit,
    };

    setStaffAttendance((prev) => {
      const next = dedupeRecordsByCompositeKey(
        [...prev.filter((r) => !(r.date === targetDate && r.staffId === staffId)), syncedRec],
        'staffId'
      );
      writeMirrorSyncAndIdb(MIRROR_KEYS.staffAttendance, next);
      return next;
    });

    const authToken = getActiveAuthToken();
    if (authToken) {
      fetch('/api/attendance/staff-checkin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          staffId,
          date: targetDate,
          overrideTimeHHMM: customTime,
          markedBy: actor,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.success && d.record) {
            setStaffAttendance((prev) =>
              dedupeRecordsByCompositeKey(
                [...prev.filter((r) => !(r.date === d.record.date && r.staffId === d.record.staffId)), d.record],
                'staffId'
              )
            );
          }
        })
        .catch(() => {});
    }

    addAudit(
      'Staff Check-In',
      'attendance',
      `${staff.nameEnglish || staff.nameBangla} checked in at ${timeStr} on ${targetDate}`
    );
  };

  const staffCheckOut = (staffId: string, customTime?: string, date?: string) => {
    const dhakaNow = getDhakaNow();
    const targetDate = date || dhakaNow.dateISO;
    const timeStr = customTime || dhakaNow.timeHHMM;
    const expectedClosing = schedule.teacherClosingTime || schedule.closingTime || '15:00';
    const staffObj = staffMembers.find((s) => s.id === staffId);
    const actor = getActorName();

    let updatedRec: StaffAttendanceRecord | null = null;
    setStaffAttendance((prev) => {
      const existing = prev.find((r) => r.date === targetDate && r.staffId === staffId);
      const inTime = existing?.checkInTime || existing?.timeIn || schedule.teacherOpeningTime || schedule.openingTime || '08:00';
      const metrics = calculateOutTimeMetrics(inTime, timeStr, expectedClosing);
      if (existing) {
        updatedRec = {
          ...existing,
          checkInTime: existing.checkInTime || existing.timeIn || inTime,
          timeIn: existing.timeIn || existing.checkInTime || inTime,
          checkOutTime: timeStr,
          durationHours: metrics.durationHours,
          overtimeMinutes: metrics.overtimeMinutes,
          overtimeHours: metrics.overtimeHours,
          expectedClosingTime: metrics.expectedClosingTime,
        };
      } else {
        updatedRec = {
          id: `stf-att-${staffId}-${targetDate}`,
          date: targetDate,
          staffId,
          staffName: staffObj ? `${staffObj.nameEnglish || staffObj.nameBangla} (${staffObj.designation})` : staffId,
          designation: staffObj?.designation,
          checkInTime: inTime,
          timeIn: inTime,
          checkOutTime: timeStr,
          status: 'present',
          lateMinutes: 0,
          durationHours: metrics.durationHours,
          overtimeMinutes: metrics.overtimeMinutes,
          overtimeHours: metrics.overtimeHours,
          expectedClosingTime: metrics.expectedClosingTime,
          verifiedBy: 'manual',
          auditTrail: [],
        };
      }
      const next = dedupeRecordsByCompositeKey(
        [...prev.filter((r) => !(r.date === targetDate && r.staffId === staffId)), updatedRec],
        'staffId'
      );
      writeMirrorSyncAndIdb(MIRROR_KEYS.staffAttendance, next);
      return next;
    });

    const authToken = getActiveAuthToken();
    if (authToken) {
      fetch('/api/attendance/staff-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          staffId,
          date: targetDate,
          overrideTimeHHMM: customTime,
          checkOutTime: timeStr,
          markedBy: actor,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((d) => {
          if (d?.success && d.record) {
            setStaffAttendance((prev) => {
              const next = dedupeRecordsByCompositeKey(
                [...prev.filter((r) => !(r.date === d.record.date && r.staffId === d.record.staffId)), d.record],
                'staffId'
              );
              writeMirrorSyncAndIdb(MIRROR_KEYS.staffAttendance, next);
              return next;
            });
          }
        })
        .catch(() => {});
    }

    addAudit('Staff Check-Out', 'attendance', `Staff ${staffId} checked out at ${timeStr} on ${targetDate}`);
  };

  const markStaffStatus = (
    staffId: string,
    status: 'present' | 'late' | 'absent' | 'on_leave',
    date?: string,
    customTime?: string,
    remarks?: string
  ) => {
    const dhakaNow = getDhakaNow();
    const targetDate = date || dhakaNow.dateISO;
    const staff = staffMembers.find((s) => s.id === staffId);
    if (!staff) return;
    const actor = getActorName();
    const timeStr =
      status === 'present' || status === 'late'
        ? customTime || dhakaNow.timeHHMM
        : undefined;

    let lateMinutes = 0;
    if (status === 'late' && timeStr) {
      const [h, m] = timeStr.split(':').map(Number);
      const [cutoffH, cutoffM] = (schedule.teacherLateCutoff || '08:10').split(':').map(Number);
      lateMinutes = Math.max(0, h * 60 + m - (cutoffH * 60 + cutoffM));
    }

    const existing = staffAttendance.find((r) => r.date === targetDate && r.staffId === staffId);
    const wasAutoAbsent = Boolean(existing?.verifiedBy === 'auto_absence' || existing?.wasOriginallyAutoAbsent);
    const nextAudit = [
      ...(existing?.auditTrail || []),
      {
        modifiedBy: actor,
        oldStatus: existing?.status || 'not_marked',
        newStatus: status,
        timestamp: new Date().toISOString(),
        reason: remarks || `Manual staff status set to ${status}`,
      },
    ];

    const syncedRec: StaffAttendanceRecord = {
      id: existing?.id || `stf-att-${staffId}-${targetDate}`,
      date: targetDate,
      staffId,
      staffName: `${staff.nameEnglish || staff.nameBangla} (${staff.designation})`,
      designation: staff.designation,
      checkInTime: status === 'absent' || status === 'on_leave' ? undefined : timeStr || existing?.checkInTime,
      timeIn: status === 'absent' || status === 'on_leave' ? undefined : timeStr || existing?.timeIn || existing?.checkInTime,
      checkOutTime: status === 'absent' || status === 'on_leave' ? undefined : existing?.checkOutTime,
      status,
      lateMinutes: status === 'late' ? lateMinutes : 0,
      durationHours: status === 'absent' || status === 'on_leave' ? 0 : existing?.durationHours || 7.0,
      wasOriginallyAutoAbsent: wasAutoAbsent || undefined,
      originalAbsenceAt: existing?.originalAbsenceAt,
      verifiedBy: 'manual',
      remarks: remarks || existing?.remarks,
      auditTrail: nextAudit,
    };

    setStaffAttendance((prev) => {
      const next = dedupeRecordsByCompositeKey(
        [...prev.filter((r) => !(r.date === targetDate && r.staffId === staffId)), syncedRec],
        'staffId'
      );
      writeMirrorSyncAndIdb(MIRROR_KEYS.staffAttendance, next);
      return next;
    });

    const authToken = getActiveAuthToken();
    if (authToken) {
      fetch('/api/attendance/records/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ staffRecords: [syncedRec] }),
      })
        .then((res) => {
          if (res.ok) refreshAttendanceRecords(targetDate).catch(() => {});
        })
        .catch(() => {});
    }

    addAudit(
      'Staff Manual Attendance Marked',
      'attendance',
      `${staff.nameEnglish || staff.nameBangla} marked ${status} for ${targetDate} by ${actor}`
    );
  };

  const saveStudentResult = (res: Omit<StudentResult, 'id'>) => {
    const newRes: StudentResult = {
      ...res,
      id: `res-${res.studentId}-${res.examId}`,
    };
    setResults((prev) => {
      const filtered = prev.filter((r) => !(r.examId === res.examId && r.studentId === res.studentId));
      return [...filtered, newRes];
    });
    const token = getActiveAuthToken();
    fetch('/api/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(newRes),
    }).catch(() => {});
    addAudit(
      'Examination Marksheet Updated',
      'examination',
      `Saved result for ${res.studentNameEnglish} in exam ${res.examId}. GPA: ${res.gpa.toFixed(2)}, Grade: ${res.grade}`
    );
  };

  const bulkSaveResults = (resultsList: Array<Omit<StudentResult, 'id'>>) => {
    if (resultsList.length === 0) return;
    const examId = resultsList[0].examId;
    const studentIds = new Set(resultsList.map((r) => r.studentId));

    // Sort by total marks to assign merit positions
    const sorted = [...resultsList].sort((a, b) => b.totalMarks - a.totalMarks);
    const withMerit = sorted.map((item, index) => ({
      ...item,
      id: `res-${item.studentId}-${item.examId}`,
      meritPosition: item.passStatus ? index + 1 : undefined,
    }));

    setResults((prev) => {
      const rest = prev.filter((r) => !(r.examId === examId && studentIds.has(r.studentId)));
      return [...rest, ...withMerit];
    });

    const token = getActiveAuthToken();
    fetch('/api/results/bulk', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ results: withMerit }),
    }).catch(() => {});

    addAudit(
      'Bulk Examination Marks Saved',
      'examination',
      `Saved ${resultsList.length} student results with automated GPA and merit positions for Exam ID: ${examId}`
    );
  };

  const addSubject = async (
    newSub: Omit<SubjectConfig, 'id'>,
    academicYear = '2026',
    examId = 'all',
    reason = 'নতুন বিষয় সংযোজন'
  ) => {
    try {
      const res = await fetch('/api/academic-subjects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newSub,
          academicYear,
          examId,
          changeReason: reason,
          editorName: 'Md. Sohel Rana (Headteacher)',
          editorRole: currentRole || 'headmaster',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || (language === 'bn' ? 'বিষয় যুক্ত করতে ব্যর্থ হয়েছে।' : 'Failed to add subject.') };
      }

      setSubjects((prev) => [...prev, data.subject]);
      addAudit('Subject Added', 'examination', `Added subject ${data.subject.nameBangla} (${data.subject.code})`);
      return { success: true, message: data.message, id: data.subject.id };
    } catch (e: any) {
      // Local fallback
      const id = `sub-${newSub.classId}-${Date.now()}`;
      const subjectItem: SubjectConfig = { ...newSub, id, academicYear, examId };
      setSubjects((prev) => [...prev, subjectItem]);
      return { success: true, message: language === 'bn' ? 'বিষয় যুক্ত হয়েছে (লোকাল ব্যাকআপ)' : 'Subject added (local backup)', id };
    }
  };

  const updateSubject = async (
    id: string,
    updates: Partial<SubjectConfig>,
    reason = 'Subject and full marks update'
  ) => {
    try {
      const res = await fetch(`/api/academic-subjects/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...updates,
          changeReason: reason,
          editorName: 'Md. Sohel Rana (Headteacher)',
          editorRole: currentRole || 'headmaster',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || (language === 'bn' ? 'বিষয় হালনাগাদ করতে ব্যর্থ হয়েছে।' : 'Failed to update subject.') };
      }

      setSubjects((prev) => prev.map((s) => (s.id === id ? data.subject : s)));
      setClassSubjectExamConfigs((prev) => {
        const next: Record<string, SubjectConfig[]> = {};
        for (const [k, list] of Object.entries(prev)) {
          next[k] = list.map((s) =>
            s.id === id
              ? {
                  ...s,
                  nameBangla: data.subject.nameBangla,
                  nameEnglish: data.subject.nameEnglish,
                  code: data.subject.code,
                  subjectType: data.subject.subjectType,
                  isOptional: data.subject.isOptional,
                  groupScope: data.subject.groupScope,
                  isActive: data.subject.isActive,
                }
              : s
          );
        }
        return next;
      });
      addAudit('Subject Updated', 'examination', `Updated subject ${id} (${data.subject?.nameBangla})`);
      return { success: true, message: data.message };
    } catch (e: any) {
      setSubjects((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
      return { success: true, message: language === 'bn' ? 'বিষয় হালনাগাদ হয়েছে (লোকাল ব্যাকআপ)' : 'Subject updated (local backup)' };
    }
  };

  const deleteSubject = async (id: string, reason = 'Removed from class syllabus') => {
    try {
      const res = await fetch(`/api/academic-subjects/${id}?reason=${encodeURIComponent(reason)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || (language === 'bn' ? 'বিষয় অপসারণ করতে ব্যর্থ হয়েছে।' : 'Failed to remove subject.') };
      }

      setSubjects((prev) => prev.filter((s) => s.id !== id));
      setClassSubjectExamConfigs((prev) => {
        const next: Record<string, SubjectConfig[]> = {};
        for (const [k, list] of Object.entries(prev)) {
          next[k] = list.filter((s) => s.id !== id);
        }
        return next;
      });
      addAudit('Subject Deleted', 'examination', `Deleted subject ${id} from active configuration`);
      return { success: true, message: data.message };
    } catch (e: any) {
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      return { success: true, message: language === 'bn' ? 'বিষয়টি অপসারণ করা হয়েছে।' : 'Subject removed successfully.' };
    }
  };

  const getSubjectsForClassAndExam = (
    classId: string,
    examId: string = 'all',
    includeInactive: boolean = false
  ): SubjectConfig[] => {
    const year = selectedAcademicYear || '2026';
    const baseSubjects = subjects.filter((s) => s.classId === classId);
    const activeMap = new Map<string, boolean>();
    baseSubjects.forEach((s) => {
      activeMap.set(s.id, s.isActive !== false);
      if (s.code) activeMap.set(`code:${s.code}`, s.isActive !== false);
    });

    const examKey = `${year}_${classId}_${examId}`;
    const allKey = `${year}_${classId}_all`;

    let list: SubjectConfig[] = [];
    if (examId && examId !== 'all' && Array.isArray(classSubjectExamConfigs[examKey]) && classSubjectExamConfigs[examKey].length > 0) {
      const examList = classSubjectExamConfigs[examKey].map((item) => {
        const baseActive = activeMap.has(item.id)
          ? activeMap.get(item.id)
          : item.code && activeMap.has(`code:${item.code}`)
          ? activeMap.get(`code:${item.code}`)
          : item.isActive !== false;
        return { ...item, isActive: item.isActive !== undefined ? item.isActive && (baseActive !== false) : baseActive !== false };
      });
      const existingIds = new Set(examList.map((s) => s.id));
      const missingFromExam = baseSubjects.filter((s) => !existingIds.has(s.id));
      list = [...examList, ...missingFromExam];
    } else if (Array.isArray(classSubjectExamConfigs[allKey]) && classSubjectExamConfigs[allKey].length > 0) {
      const allList = classSubjectExamConfigs[allKey];
      const existingIds = new Set(allList.map((s) => s.id));
      const missingFromAll = baseSubjects.filter((s) => !existingIds.has(s.id));
      list = [...allList, ...missingFromAll];
    } else {
      list = baseSubjects;
    }

    return includeInactive ? list : list.filter((s) => s.isActive !== false);
  };

  const bulkSaveClassSubjects = async (
    classId: string,
    updatedSubjects: SubjectConfig[],
    academicYear = selectedAcademicYear || '2026',
    examId = 'all',
    reason = 'Class-wise full subject and marks save'
  ) => {
    try {
      const res = await fetch('/api/academic-subjects/bulk-save-class', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId,
          academicYear,
          examId,
          subjects: updatedSubjects,
          changeReason: reason,
          editorName: 'Md. Sohel Rana (Headteacher)',
          editorRole: currentRole || 'headmaster',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || (language === 'bn' ? 'সংরক্ষণ ব্যর্থ হয়েছে।' : 'Failed to save subjects.') };
      }

      const key = `${academicYear}_${classId}_${examId}`;
      setClassSubjectExamConfigs((prev) => ({
        ...prev,
        [key]: data.subjects,
      }));

      // Only update base subjects list when saving the 'all' class syllabus
      if (examId === 'all') {
        setSubjects((prev) => {
          const others = prev.filter((s) => s.classId !== classId);
          return [...others, ...data.subjects];
        });
      }

      addAudit('Class Subjects Bulk Saved', 'examination', `Saved ${data.totalSubjects} subjects for ${classId} (${academicYear}, ${examId})`);
      return { success: true, message: data.message };
    } catch (e: any) {
      const key = `${academicYear}_${classId}_${examId}`;
      setClassSubjectExamConfigs((prev) => ({
        ...prev,
        [key]: updatedSubjects,
      }));
      if (examId === 'all') {
        setSubjects((prev) => {
          const others = prev.filter((s) => s.classId !== classId);
          return [...others, ...updatedSubjects];
        });
      }
      return { success: true, message: language === 'bn' ? 'শ্রেণির বিষয়সমূহ সফলভাবে সংরক্ষিত হয়েছে (অফলাইন মোড)।' : 'Class subjects saved locally (offline mode).' };
    }
  };

  const copySubjectsFromClass = async (
    sourceClassId: string,
    targetClassId: string,
    academicYear = selectedAcademicYear || '2026',
    examId = 'all',
    overwriteExisting = false
  ) => {
    try {
      const res = await fetch('/api/academic-subjects/copy-from-class', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceClassId,
          targetClassId,
          academicYear,
          examId,
          overwriteExisting,
          editorName: 'Md. Sohel Rana (Headteacher)',
          editorRole: currentRole || 'headmaster',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || (language === 'bn' ? 'কপি কার্যক্রম ব্যর্থ হয়েছে।' : 'Copy operation failed.') };
      }

      const key = `${academicYear}_${targetClassId}_${examId}`;
      setClassSubjectExamConfigs((prev) => ({
        ...prev,
        [key]: data.subjects,
      }));

      if (examId === 'all') {
        setSubjects((prev) => {
          const others = prev.filter((s) => s.classId !== targetClassId);
          return [...others, ...data.subjects];
        });
      }

      addAudit('Class Subjects Copied', 'examination', `Copied subjects from ${sourceClassId} to ${targetClassId} (${examId})`);
      return { success: true, message: data.message };
    } catch (e: any) {
      return { success: false, message: (language === 'bn' ? 'কপি কার্যক্রমে ব্যর্থ: ' : 'Copy failed: ') + e.message };
    }
  };

  const copyForwardAcademicYear = async (sourceYear = '2026', targetYear = '2027') => {
    try {
      const res = await fetch('/api/academic-subjects/copy-academic-year', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceYear,
          targetYear,
          editorName: 'Md. Sohel Rana (Headteacher)',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || (language === 'bn' ? 'শিক্ষাবর্ষ অনুলিপি ব্যর্থ হয়েছে।' : 'Academic year copy failed.') };
      }

      if (!academicYears.includes(targetYear)) {
        setAcademicYears((prev) => [...prev, targetYear]);
      }
      setSelectedAcademicYear(targetYear);

      // Refresh subjects
      const subRes = await fetch(`/api/academic-subjects?academicYear=${targetYear}`).then((r) => r.json());
      if (subRes.success && Array.isArray(subRes.subjects)) {
        setSubjects((prev) => [...prev, ...subRes.subjects]);
      }

      addAudit('Academic Year Copied', 'examination', `Copied curriculum from ${sourceYear} to ${targetYear}`);
      return { success: true, message: data.message, copiedCount: data.copiedCount };
    } catch (e: any) {
      return { success: false, message: (language === 'bn' ? 'অনুলিপিতে ত্রুটি: ' : 'Copy error: ') + e.message };
    }
  };

  const fetchSubjectChangeHistory = async (classId?: string, subjectId?: string, academicYear?: string) => {
    try {
      const params = new URLSearchParams();
      if (classId) params.append('classId', classId);
      if (subjectId) params.append('subjectId', subjectId);
      if (academicYear) params.append('academicYear', academicYear);

      const res = await fetch(`/api/academic-subjects/change-history?${params.toString()}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.history)) {
        setSubjectChangeHistory(data.history);
        return data.history;
      }
      return [];
    } catch {
      return [];
    }
  };

  const assignSubjectsToClass = (classId: string, subjectKeys: string[]) => {
    const officialMap = new Map(OFFICIAL_11_SUBJECTS.map((s) => [s.key, s]));
    const currentClassSubjects = subjects.filter((s) => s.classId === classId);
    const updatedClassSubjects = [...currentClassSubjects];

    subjectKeys.forEach((key) => {
      const official = officialMap.get(key);
      if (!official) return;

      const existingIdx = updatedClassSubjects.findIndex(
        (s) =>
          s.nameEnglish.toLowerCase() === official.nameEnglish.toLowerCase() ||
          s.code === official.code ||
          s.id === `sub-${classId}-${official.key}`
      );

      if (existingIdx >= 0) {
        updatedClassSubjects[existingIdx] = {
          ...updatedClassSubjects[existingIdx],
          isActive: true,
        };
      } else {
        updatedClassSubjects.push({
          ...createSubjectConfig(official, classId),
          academicYear: selectedAcademicYear || '2026',
          examId: 'all',
          isActive: true,
        });
      }
    });

    setSubjects((prev) => {
      const otherClassSubjects = prev.filter((s) => s.classId !== classId);
      return [...otherClassSubjects, ...updatedClassSubjects];
    });

    // Sync to backend silently
    bulkSaveClassSubjects(
      classId,
      updatedClassSubjects,
      selectedAcademicYear || '2026',
      'all',
      'শ্রেণিভিত্তিক বিষয় নির্বাচন সংরক্ষণ'
    );

    addAudit('Subjects Assigned to Class', 'examination', `Assigned ${subjectKeys.length} subjects to class ${classId}`);
    return {
      success: true,
      message:
        language === 'bn'
          ? 'শ্রেণির বিষয়সমূহ সফলভাবে সংরক্ষিত ও আপডেট হয়েছে।'
          : 'Class subjects saved and updated successfully.',
    };
  };

  const updateSubjectFullMarks = (
    subjectId: string,
    fullMarks: number,
    passMarks: number,
    componentBreakdown?: {
      hasCq: boolean;
      cqFull?: number;
      cqPass?: number;
      hasMcq: boolean;
      mcqFull?: number;
      mcqPass?: number;
      hasPractical: boolean;
      practicalFull?: number;
      practicalPass?: number;
      hasContinuousAssessment?: boolean;
      continuousAssessmentFull?: number;
      continuousAssessmentPass?: number;
      hasOral?: boolean;
      oralFull?: number;
      oralPass?: number;
    }
  ) => {
    if (!fullMarks || fullMarks <= 0) {
      return {
        success: false,
        message: language === 'bn' ? 'পূর্ণমান শূন্য বা খালি হতে পারবে না!' : 'Full marks cannot be zero or empty!',
      };
    }
    if (passMarks < 0 || passMarks > fullMarks) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'পাস নম্বর অবশ্যই ০ থেকে পূর্ণমানের মধ্যে হতে হবে!'
            : 'Pass marks must be between 0 and full marks!',
      };
    }

    if (componentBreakdown) {
      const {
        hasCq,
        cqFull,
        hasMcq,
        mcqFull,
        hasPractical,
        practicalFull,
        hasContinuousAssessment,
        continuousAssessmentFull,
        hasOral,
        oralFull,
      } = componentBreakdown;

      if (hasCq || hasMcq || hasPractical || hasContinuousAssessment || hasOral) {
        const sum =
          (hasCq ? Number(cqFull || 0) : 0) +
          (hasMcq ? Number(mcqFull || 0) : 0) +
          (hasPractical ? Number(practicalFull || 0) : 0) +
          (hasContinuousAssessment ? Number(continuousAssessmentFull || 0) : 0) +
          (hasOral ? Number(oralFull || 0) : 0);

        if (sum > fullMarks) {
          return {
            success: false,
            message:
              language === 'bn'
                ? `অংশভিত্তিক পূর্ণমানের যোগফল (${sum}) মোট পূর্ণমান (${fullMarks})-এর বেশি হতে পারবে না!`
                : `Sum of component full marks (${sum}) cannot exceed total full marks (${fullMarks})!`,
          };
        }
      }
    }

    setSubjects((prev) =>
      prev.map((s) => {
        if (s.id === subjectId) {
          return {
            ...s,
            fullMarks,
            passMarks,
            ...(componentBreakdown || {}),
          };
        }
        return s;
      })
    );

    // Call backend async update
    updateSubject(subjectId, {
      fullMarks,
      passMarks,
      ...(componentBreakdown || {}),
    });

    addAudit('Subject Full Marks Updated', 'examination', `Updated full marks for subject ${subjectId} to ${fullMarks}`);
    return {
      success: true,
      message:
        language === 'bn'
          ? 'বিষয়ের পূর্ণমান ও পাস নম্বর সফলভাবে সংরক্ষিত হয়েছে।'
          : 'Subject full marks and pass marks saved successfully.',
    };
  };

  const computeNctbGradeAndGpa = (marks: number, fullMarks: number, passMarks: number, isIncomplete?: boolean) => {
    if (isIncomplete) {
      return { grade: 'Pending', gpa: 0, pass: false, isIncomplete: true };
    }
    if (marks < passMarks) {
      return { grade: 'F', gpa: 0.0, pass: false, isIncomplete: false };
    }
    const pct = fullMarks > 0 ? (marks / fullMarks) * 100 : 0;
    if (pct >= 80) return { grade: 'A+', gpa: 5.0, pass: true, isIncomplete: false };
    if (pct >= 70) return { grade: 'A', gpa: 4.0, pass: true, isIncomplete: false };
    if (pct >= 60) return { grade: 'A-', gpa: 3.5, pass: true, isIncomplete: false };
    if (pct >= 50) return { grade: 'B', gpa: 3.0, pass: true, isIncomplete: false };
    if (pct >= 40) return { grade: 'C', gpa: 2.0, pass: true, isIncomplete: false };
    if (pct >= 33) return { grade: 'D', gpa: 1.0, pass: true, isIncomplete: false };
    return { grade: 'F', gpa: 0.0, pass: false, isIncomplete: false };
  };

  const saveSubjectMarksForClass = (
    examId: string,
    classId: string,
    session: string,
    subjectId: string,
    marksMap: Record<
      string,
      {
        cq?: number;
        mcq?: number;
        practical?: number;
        continuousAssessment?: number;
        oral?: number;
        isIncomplete?: boolean;
      }
    >
  ) => {
    const classAllSubjects = getSubjectsForClassAndExam(classId, examId, false);
    const targetSubject = classAllSubjects.find((s) => s.id === subjectId) || subjects.find((s) => s.id === subjectId);
    let updatedCount = 0;

    setResults((prev) => {
      const nextResults = [...prev];

      Object.entries(marksMap).forEach(([studentId, markData]) => {
        const student = students.find((s) => s.id === studentId);
        if (!student) return;

        const existingResIndex = nextResults.findIndex(
          (r) => r.examId === examId && r.studentId === studentId
        );
        const existingRes = existingResIndex >= 0 ? nextResults[existingResIndex] : undefined;

        // Calculate single subject mark
        const fullMarks = targetSubject?.fullMarks || 100;
        const passMarks = targetSubject?.passMarks || 33;
        const cq = markData.cq !== undefined ? Number(markData.cq) : undefined;
        const mcq = markData.mcq !== undefined ? Number(markData.mcq) : undefined;
        const practical = markData.practical !== undefined ? Number(markData.practical) : undefined;
        const continuousAssessment =
          markData.continuousAssessment !== undefined ? Number(markData.continuousAssessment) : undefined;
        const oral = markData.oral !== undefined ? Number(markData.oral) : undefined;

        const total =
          (cq || 0) +
          (mcq || 0) +
          (practical || 0) +
          (continuousAssessment || 0) +
          (oral || 0);

        const { grade, gpa, pass, isIncomplete } = computeNctbGradeAndGpa(
          total,
          fullMarks,
          passMarks,
          markData.isIncomplete
        );

        const updatedSubjectMarks: Record<string, SubjectMarks> = {
          ...(existingRes?.subjectMarks || {}),
          [subjectId]: {
            cq,
            written: cq,
            mcq,
            practical,
            continuousAssessment,
            oral,
            total,
            fullMarks,
            passMarks,
            grade,
            gpa,
            pass,
            isIncomplete,
          },
        };

        // Recalculate overall student result
        let grandTotal = 0;
        let grandGpa = 0;
        let countGraded = 0;
        let anyFailed = false;
        let anyPending = false;

        classAllSubjects.forEach((sub) => {
          const sm = updatedSubjectMarks[sub.id];
          if (sm) {
            if (sm.isIncomplete) {
              anyPending = true;
            } else {
              grandTotal += sm.total;
              grandGpa += sm.gpa;
              countGraded += 1;
              if (!sm.pass) anyFailed = true;
            }
          }
        });

        const avgGpa = countGraded > 0 ? Number((grandGpa / countGraded).toFixed(2)) : 0.0;
        let overallGrade = 'F';
        let passStatus = false;
        let remarks = '';

        if (anyPending && countGraded === 0) {
          overallGrade = 'Pending';
          passStatus = false;
          remarks = 'পরীক্ষার ফলাফল অপেক্ষমান (Pending)';
        } else if (anyFailed) {
          overallGrade = 'F';
          passStatus = false;
          remarks = anyPending ? 'অনুত্তীর্ণ (কিছু বিষয়ে নম্বর অপেক্ষমান)' : 'এক বা একাধিক বিষয়ে অনুত্তীর্ণ (Fail)';
        } else {
          passStatus = true;
          if (avgGpa >= 5.0) overallGrade = 'A+';
          else if (avgGpa >= 4.0) overallGrade = 'A';
          else if (avgGpa >= 3.5) overallGrade = 'A-';
          else if (avgGpa >= 3.0) overallGrade = 'B';
          else if (avgGpa >= 2.0) overallGrade = 'C';
          else if (avgGpa >= 1.0) overallGrade = 'D';
          remarks = anyPending ? 'আংশিক ফলাফল প্রস্তুত (বাকি বিষয় অপেক্ষমান)' : 'কৃতকার্য (Passed)';
        }

        const newResult: StudentResult = {
          id: existingRes ? existingRes.id : `res-${student.id}-${examId}`,
          examId,
          studentId: student.id,
          studentNameBangla: student.nameBangla,
          studentNameEnglish: student.nameEnglish,
          rollNo: student.rollNo,
          classId: student.classId,
          section: student.section,
          session,
          subjectMarks: updatedSubjectMarks,
          totalMarks: grandTotal,
          gpa: passStatus ? avgGpa : 0.0,
          grade: overallGrade,
          passStatus,
          remarks,
          publishedDate: new Date().toISOString().split('T')[0],
        };

        if (existingResIndex >= 0) {
          nextResults[existingResIndex] = newResult;
        } else {
          nextResults.push(newResult);
        }
        updatedCount++;
      });

      // Recalculate merit positions for this exam & class
      const classExamResults = nextResults
        .filter((r) => r.examId === examId && r.classId === classId)
        .sort((a, b) => b.totalMarks - a.totalMarks);

      classExamResults.forEach((res, index) => {
        res.meritPosition = res.passStatus ? index + 1 : undefined;
      });

      // Immediately push updated class/exam results to server persistent storage
      const token = getActiveAuthToken();
      if (token && classExamResults.length > 0) {
        fetch('/api/results/bulk', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ results: classExamResults }),
        }).catch(() => {});
      }

      return nextResults;
    });

    addAudit(
      'Subject Examination Marks Saved',
      'examination',
      `Saved marks for subject ${targetSubject?.nameBangla || subjectId} in Exam ${examId} (Class: ${classId}, Students: ${updatedCount})`
    );

    return {
      success: true,
      message:
        language === 'bn'
          ? `${updatedCount} জন শিক্ষার্থীর নম্বর সফলভাবে সংরক্ষিত হয়েছে!`
          : `Marks for ${updatedCount} students saved successfully!`,
      updatedCount,
    };
  };

  const saveSingleStudentSubjectMarks = (
    examId: string,
    studentId: string,
    subjectId: string,
    marks: {
      cq?: number;
      mcq?: number;
      practical?: number;
      continuousAssessment?: number;
      oral?: number;
      isIncomplete?: boolean;
    }
  ) => {
    const student = students.find((s) => s.id === studentId);
    if (!student) return { success: false, message: language === 'bn' ? 'শিক্ষার্থী পাওয়া যায়নি' : 'Student not found' };

    const res = saveSubjectMarksForClass(
      examId,
      student.classId,
      INITIAL_SCHOOL_INFO.currentSession,
      subjectId,
      { [studentId]: marks }
    );
    return {
      success: res.success,
      message: language === 'bn' ? 'নম্বর সফলভাবে সংরক্ষিত ও আপডেট হয়েছে' : 'Marks saved and updated successfully',
    };
  };

  const promoteStudents = (
    sourceClassId: string,
    targetClassId: string,
    items: Array<{ studentId: string; action: 'promote' | 'repeat' | 'transfer'; newRoll: number }>
  ) => {
    const currentSession = INITIAL_SCHOOL_INFO.currentSession;
    const nextSession = String(Number(currentSession) + 1);

    setStudents((prev) =>
      prev.map((student) => {
        const item = items.find((i) => i.studentId === student.id);
        if (!item) return student;

        const previousRolls = {
          ...(student.previousRolls || {}),
          [currentSession]: student.rollNo,
        };

        if (item.action === 'promote') {
          return {
            ...student,
            classId: targetClassId,
            rollNo: item.newRoll,
            session: nextSession,
            status: 'active',
            previousRolls,
          };
        } else if (item.action === 'repeat') {
          return {
            ...student,
            rollNo: item.newRoll,
            session: nextSession,
            status: 'active',
            previousRolls,
          };
        } else {
          return {
            ...student,
            status: 'transferred',
            previousRolls,
          };
        }
      })
    );

    addAudit(
      'Annual Class Promotion Executed',
      'promotion',
      `Processed promotion for ${items.length} students from Class ${sourceClassId} to ${targetClassId} for session ${nextSession}`
    );
  };

  const collectFee = (
    receiptData: Omit<FeeReceipt, 'id' | 'receiptNo'>,
    options?: { onSmsDelivery?: (smsDelivery: any) => void }
  ): FeeReceipt => {
    if (!isAuthenticated || currentRole !== 'headteacher') {
      throw new Error(
        language === 'bn'
          ? 'শুধুমাত্র প্রধান শিক্ষক ফি আদায় ও নতুন রসিদ তৈরি করতে পারবেন।'
          : 'Only the Head Teacher can collect fees and issue new receipts.'
      );
    }
    // Prevent duplicate transaction ID if provided
    if (receiptData.transactionId && receiptData.transactionId.trim()) {
      const trimmedTxn = receiptData.transactionId.trim().toLowerCase();
      const duplicate = feeReceipts.find(
        (r) => !r.isReversed && r.transactionId && r.transactionId.trim().toLowerCase() === trimmedTxn
      );
      if (duplicate) {
        throw new Error(
          language === 'bn'
            ? `ট্রানজ্যাকশন আইডি "${receiptData.transactionId}" ইতিপূর্বে রসিদ নং #${duplicate.receiptNo} তে ব্যবহৃত হয়েছে!`
            : `Transaction ID "${receiptData.transactionId}" has already been used in receipt #${duplicate.receiptNo}!`
        );
      }
    }

    // Generate strictly unique receipt number by checking all existing receipts
    let counter = feeReceipts.length + 1;
    let candidateReceiptNo = `CCS-REC-2026-${String(counter).padStart(4, '0')}`;
    while (feeReceipts.some((r) => r.receiptNo === candidateReceiptNo)) {
      counter += 1;
      candidateReceiptNo = `CCS-REC-2026-${String(counter).padStart(4, '0')}`;
    }

    const paymentStatus = receiptData.paymentStatus || (receiptData.paymentMethod === 'bkash' ? 'pending' : 'verified');

    const newReceipt: FeeReceipt = {
      ...receiptData,
      id: `rcpt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      receiptNo: candidateReceiptNo,
      paymentStatus,
    };

    setFeeReceipts((prev) => [newReceipt, ...prev]);

    const token = getActiveAuthToken();
    fetch('/api/fee-receipts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(newReceipt),
    })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data?.smsDelivery && options?.onSmsDelivery) {
            options.onSmsDelivery(data.smsDelivery);
          }
        }
        refreshDashboardSummary();
      })
      .catch(() => {});

    // If verified immediately, record into verified finance revenue
    if (paymentStatus === 'verified') {
      let finCounter = financeTransactions.length + 1;
      let finVoucherNo = `FIN-INC-2026-${String(finCounter).padStart(3, '0')}`;
      while (financeTransactions.some((tx) => tx.voucherNo === finVoucherNo)) {
        finCounter += 1;
        finVoucherNo = `FIN-INC-2026-${String(finCounter).padStart(3, '0')}`;
      }
      const finTx: SchoolFinanceTransaction = {
        id: `fin-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        voucherNo: finVoucherNo,
        type: 'income',
        category:
          receiptData.feeType === 'examination'
            ? 'Exam Fee'
            : receiptData.feeType === 'admission'
            ? 'Admission Fee'
            : 'Tuition Fee',
        amount: receiptData.amount,
        date: receiptData.paymentDateRaw || getDhakaNow().dateISO,
        description: `Fee received from ${receiptData.studentName} (${receiptData.admissionNo}) via ${receiptData.paymentMethod}`,
        enteredBy: receiptData.collectorName,
        isVerified: true,
        paymentMethod: receiptData.paymentMethod as any,
        referenceId: candidateReceiptNo,
      };
      setFinanceTransactions((prev) => [finTx, ...prev]);
    }

    addAudit(
      'Fee Collection Receipt Issued',
      'fees',
      `Receipt #${candidateReceiptNo} issued for ${receiptData.studentName} (Roll ${receiptData.rollNo}). Received: BDT ${receiptData.amount} via ${receiptData.paymentMethod} (Status: ${paymentStatus}). Collected by ${receiptData.collectorName}.`
    );

    return newReceipt;
  };

  const verifyFeeReceipt = (
    receiptId: string,
    options?: { onSmsDelivery?: (smsDelivery: any) => void }
  ): { success: boolean; message: string } => {
    if (!isAuthenticated || currentRole !== 'headteacher') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'শুধুমাত্র প্রধান শিক্ষক পেমেন্ট রসিদ যাচাই করতে পারবেন।'
            : 'Only the Head Teacher can verify payment receipts.',
      };
    }
    const rcpt = feeReceipts.find((r) => r.id === receiptId);
    if (!rcpt) return { success: false, message: 'Receipt not found' };

    setFeeReceipts((prev) =>
      prev.map((r) => (r.id === receiptId ? { ...r, paymentStatus: 'verified' } : r))
    );

    const token = getActiveAuthToken();
    fetch(`/api/fee-receipts/${encodeURIComponent(receiptId)}/verify`, {
      method: 'PUT',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data?.smsDelivery && options?.onSmsDelivery) {
            options.onSmsDelivery(data.smsDelivery);
          }
        }
        refreshDashboardSummary();
      })
      .catch(() => {});

    // Add to verified finance transactions
    const finTx: SchoolFinanceTransaction = {
      id: `fin-${Date.now()}`,
      voucherNo: `FIN-INC-2026-${String(financeTransactions.length + 10).padStart(3, '0')}`,
      type: 'income',
      category:
        rcpt.feeType === 'examination'
          ? 'Exam Fee'
          : rcpt.feeType === 'admission'
          ? 'Admission Fee'
          : 'Tuition Fee',
      amount: rcpt.amount,
      date: rcpt.paymentDateRaw || getDhakaNow().dateISO,
      description: `Verified fee from ${rcpt.studentName} (${rcpt.admissionNo}) via ${rcpt.paymentMethod} (TrxID: ${rcpt.transactionId || 'N/A'})`,
      enteredBy: getActorName(),
      isVerified: true,
      paymentMethod: rcpt.paymentMethod as any,
      referenceId: rcpt.receiptNo,
    };
    setFinanceTransactions((prev) => [finTx, ...prev]);

    addAudit(
      'Fee Receipt Verified',
      'fees',
      `Verified receipt #${rcpt.receiptNo} for ${rcpt.studentName}. Amount: BDT ${rcpt.amount} added to verified school revenue.`
    );

    return {
      success: true,
      message: language === 'bn'
        ? 'ফি রসিদটি সফলভাবে যাচাইকৃত ও প্রাতিষ্ঠানিক আয়ে যুক্ত করা হয়েছে!'
        : 'Fee receipt verified and added to verified school revenue!',
    };
  };

  const reverseFeeReceipt = (receiptId: string, reason: string) => {
    if (!isAuthenticated || currentRole !== 'headteacher') return;
    const rcpt = feeReceipts.find((r) => r.id === receiptId);
    if (!rcpt) return;

    setFeeReceipts((prev) =>
      prev.map((r) =>
        r.id === receiptId
          ? {
              ...r,
              isReversed: true,
              reverseReason: reason,
              reversedBy: getActorName(),
              reversedAt: new Date().toISOString(),
            }
          : r
      )
    );

    const token = getActiveAuthToken();
    fetch(`/api/fee-receipts/${encodeURIComponent(receiptId)}/reverse`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ reason }),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});

    // Ledger Safety: Reconcile verified financeTransactions without duplicate subtractions
    if (rcpt.paymentStatus === 'verified') {
      setFinanceTransactions((prev) =>
        prev.filter((tx) => tx.referenceId !== rcpt.receiptNo && tx.referenceId !== rcpt.id)
      );
    }

    addAudit('Fee Receipt Reversed', 'fees', `Reversed receipt #${rcpt.receiptNo} for ${rcpt.studentName} (BDT ${rcpt.amount}). Reason: ${reason}`);
  };

  const deleteFeeReceipt = (receiptId: string, reason: string): { success: boolean; message: string } => {
    if (!isAuthenticated || currentRole !== 'headteacher') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'শুধুমাত্র প্রধান শিক্ষক ফি রসিদ মুছে ফেলতে পারবেন।'
            : 'Only the Head Teacher can delete fee receipts.',
      };
    }
    const rcpt = feeReceipts.find((r) => r.id === receiptId);
    if (!rcpt) return { success: false, message: 'রসিদ পাওয়া যায়নি!' };

    const actor = getActorName();
    const timestamp = new Date().toISOString();

    setFeeReceipts((prev) =>
      prev.map((r) =>
        r.id === receiptId
          ? {
              ...r,
              isDeleted: true,
              deletedAt: timestamp,
              deletedBy: actor,
              deletionReason: reason,
            }
          : r
      )
    );

    const token = getActiveAuthToken();
    fetch(`/api/fee-receipts/${encodeURIComponent(receiptId)}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ reason }),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});

    // Ledger Safety: Cleanly remove corresponding verified finance transactions so there is no duplicate subtraction or phantom income
    if (rcpt.paymentStatus === 'verified') {
      setFinanceTransactions((prev) =>
        prev.filter((tx) => tx.referenceId !== rcpt.receiptNo && tx.referenceId !== rcpt.id)
      );
    }

    addAudit(
      'Fee Receipt Deleted (Soft Delete)',
      'fees',
      `Deleted receipt #${rcpt.receiptNo} for ${rcpt.studentName} (BDT ${rcpt.amount}). Reason: ${reason}. Executed by: ${actor}. Student profile and attendance preserved.`
    );

    return {
      success: true,
      message: language === 'bn'
        ? `রসিদ #${rcpt.receiptNo} সফলভাবে মুছে ফেলা হয়েছে এবং লেজার সমন্বয় করা হয়েছে!`
        : `Receipt #${rcpt.receiptNo} deleted and ledger reconciled!`,
    };
  };

  const restoreFeeReceipt = (receiptId: string): { success: boolean; message: string } => {
    if (!isAuthenticated || currentRole !== 'headteacher') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'শুধুমাত্র প্রধান শিক্ষক ফি রসিদ পুনরুদ্ধার করতে পারবেন।'
            : 'Only the Head Teacher can restore fee receipts.',
      };
    }
    const rcpt = feeReceipts.find((r) => r.id === receiptId);
    if (!rcpt) return { success: false, message: language === 'bn' ? 'রসিদ পাওয়া যায়নি!' : 'Receipt not found!' };

    const actor = getActorName();

    setFeeReceipts((prev) =>
      prev.map((r) =>
        r.id === receiptId
          ? {
              ...r,
              isDeleted: false,
              deletedAt: undefined,
              deletedBy: undefined,
              deletionReason: undefined,
            }
          : r
      )
    );

    const token = getActiveAuthToken();
    fetch(`/api/fee-receipts/${encodeURIComponent(receiptId)}/restore`, {
      method: 'PUT',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});

    // Ledger Safety: If previously verified, restore the finance transaction if not already present
    if (rcpt.paymentStatus === 'verified') {
      const alreadyInFinance = financeTransactions.some(
        (tx) => tx.referenceId === rcpt.receiptNo || tx.referenceId === rcpt.id
      );
      if (!alreadyInFinance) {
        const finTx: SchoolFinanceTransaction = {
          id: `fin-${Date.now()}`,
          voucherNo: `FIN-INC-2026-${String(financeTransactions.length + 10).padStart(3, '0')}`,
          type: 'income',
          category:
            rcpt.feeType === 'examination'
              ? 'Exam Fee'
              : rcpt.feeType === 'admission'
              ? 'Admission Fee'
              : 'Tuition Fee',
          amount: rcpt.amount,
          date: rcpt.paymentDateRaw || getDhakaNow().dateISO,
          description: `Restored verified fee from ${rcpt.studentName} (${rcpt.admissionNo}) via ${rcpt.paymentMethod}`,
          enteredBy: actor,
          isVerified: true,
          paymentMethod: rcpt.paymentMethod as any,
          referenceId: rcpt.receiptNo,
        };
        setFinanceTransactions((prev) => [finTx, ...prev]);
      }
    }

    addAudit(
      'Fee Receipt Restored',
      'fees',
      `Restored receipt #${rcpt.receiptNo} for ${rcpt.studentName} (BDT ${rcpt.amount}). Executed by: ${actor}.`
    );

    return {
      success: true,
      message: language === 'bn'
        ? `রসিদ #${rcpt.receiptNo} সফলভাবে পুনরুদ্ধার করা হয়েছে এবং লেজার পুনর্প্রতিষ্ঠিত হয়েছে!`
        : `Receipt #${rcpt.receiptNo} restored and ledger reinstated!`,
    };
  };

  const bulkDeleteFeeReceipts = (
    receiptIds: string[],
    reason: string
  ): { success: boolean; count: number; message: string } => {
    if (!isAuthenticated || currentRole !== 'headteacher') {
      return {
        success: false,
        count: 0,
        message:
          language === 'bn'
            ? 'শুধুমাত্র প্রধান শিক্ষক ফি রসিদ মুছে ফেলতে পারবেন।'
            : 'Only the Head Teacher can delete fee receipts.',
      };
    }
    if (!receiptIds.length) return { success: false, count: 0, message: language === 'bn' ? 'কোনো রসিদ নির্বাচিত হয়নি!' : 'No receipts selected!' };

    const actor = getActorName();
    const timestamp = new Date().toISOString();
    const targetSet = new Set(receiptIds);

    const deletedReceiptNos: string[] = [];
    setFeeReceipts((prev) =>
      prev.map((r) => {
        if (targetSet.has(r.id) && !r.isDeleted) {
          deletedReceiptNos.push(r.receiptNo);
          return {
            ...r,
            isDeleted: true,
            deletedAt: timestamp,
            deletedBy: actor,
            deletionReason: reason,
          };
        }
        return r;
      })
    );

    const token = getActiveAuthToken();
    fetch('/api/fee-receipts/bulk-delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ receiptIds, reason }),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});

    // Reconcile finance transactions
    setFinanceTransactions((prev) =>
      prev.filter((tx) => !deletedReceiptNos.includes(tx.referenceId || ''))
    );

    addAudit(
      'Bulk Fee Receipts Deleted',
      'fees',
      `Bulk deleted ${deletedReceiptNos.length} receipts: ${deletedReceiptNos.join(', ')}. Reason: ${reason}. Executed by: ${actor}. Student records preserved.`
    );

    return {
      success: true,
      count: deletedReceiptNos.length,
      message: language === 'bn'
        ? `${deletedReceiptNos.length} টি রসিদ সফলভাবে মুছে ফেলা হয়েছে এবং লেজার সমন্বয় করা হয়েছে!`
        : `Successfully deleted ${deletedReceiptNos.length} receipts and reconciled ledger!`,
    };
  };

  const disburseSalary = (paymentData: Omit<TeacherSalaryPayment, 'id' | 'voucherNo'>): TeacherSalaryPayment => {
    let voucherCounter = salaryPayments.length + 1;
    let voucherNo = `CCS-PAY-2026-${String(voucherCounter).padStart(3, '0')}`;
    while (salaryPayments.some((p) => p.voucherNo === voucherNo)) {
      voucherCounter += 1;
      voucherNo = `CCS-PAY-2026-${String(voucherCounter).padStart(3, '0')}`;
    }

    // Centralized Salary Calculation
    const breakdown = calculateSalaryBreakdown(paymentData);

    const newPayment: TeacherSalaryPayment = {
      ...paymentData,
      basicSalary: breakdown.basicSalary,
      houseRent: breakdown.houseRent,
      medicalAllowance: breakdown.medicalAllowance,
      travelAllowance: breakdown.travelAllowance,
      otherAllowance: breakdown.otherAllowance,
      allowances: breakdown.totalAllowances,
      grossSalary: breakdown.grossSalary,
      deductions: breakdown.deductions,
      netPayable: breakdown.netSalary,
      id: `sal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      voucherNo,
    };

    setSalaryPayments((prev) => [newPayment, ...prev]);

    // Record expense in finance transactions
    let expCounter = financeTransactions.length + 1;
    let expVoucherNo = `FIN-EXP-2026-${String(expCounter).padStart(3, '0')}`;
    while (financeTransactions.some((tx) => tx.voucherNo === expVoucherNo)) {
      expCounter += 1;
      expVoucherNo = `FIN-EXP-2026-${String(expCounter).padStart(3, '0')}`;
    }
    const finTx: SchoolFinanceTransaction = {
      id: `fin-exp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      voucherNo: expVoucherNo,
      type: 'expense',
      category: 'Teacher Salary',
      amount: paymentData.paidAmount,
      date: paymentData.paymentDate || new Date().toISOString().split('T')[0],
      description: `Salary disbursement to ${paymentData.teacherName} for ${paymentData.monthYear}`,
      enteredBy: getActorName(),
      isVerified: true,
      paymentMethod: paymentData.paymentMethod === 'bkash' ? 'bkash' : paymentData.paymentMethod === 'bank' ? 'bank' : 'cash',
      referenceId: voucherNo,
    };
    setFinanceTransactions((prev) => [finTx, ...prev]);

    const token = getActiveAuthToken();
    fetch('/api/salary-payments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(newPayment),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});

    addAudit(
      'Teacher Salary Disbursed',
      'payroll',
      `Voucher #${voucherNo} for ${paymentData.teacherName}. Amount: BDT ${paymentData.paidAmount} (${paymentData.monthYear}). Gross: BDT ${breakdown.grossSalary}, Net: BDT ${breakdown.netSalary}.`
    );

    return newPayment;
  };

  const addClassRoutineItem = (item: Omit<ClassRoutineItem, 'id'>): { success: boolean; message: string } => {
    // Block scheduling on Friday (weekly holiday)
    if (item.dayOfWeek === 'Friday' as any) {
      return {
        success: false,
        message: language === 'bn'
          ? 'শুক্রবার সাপ্তাহিক ছুটির দিন! শুক্রবারে কোনো নিয়মিত ক্লাস রুটিন তৈরি করা যাবে না।'
          : 'Friday is the official weekly holiday! Cannot schedule classes on Friday.',
      };
    }

    const toMin = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    const startMin = toMin(item.startTime);
    const endMin = toMin(item.endTime);

    if (startMin >= endMin) {
      return {
        success: false,
        message: language === 'bn' ? 'শুরুর সময় সমাপ্তির সময়ের পূর্বে হতে হবে!' : 'Start time must be before end time!',
      };
    }

    // Teacher Collision Check: Same teacher scheduled in another class at overlapping time
    const teacherConflict = classRoutines.find(
      (r) =>
        r.dayOfWeek === item.dayOfWeek &&
        r.teacherId === item.teacherId &&
        toMin(r.startTime) < endMin &&
        toMin(r.endTime) > startMin
    );
    if (teacherConflict) {
      return {
        success: false,
        message: language === 'bn'
          ? `শিক্ষক সংঘর্ষ (Teacher Collision): ${item.teacherName} ইতিমধ্যে ${teacherConflict.dayOfWeek} তারিখে (${teacherConflict.startTime} - ${teacherConflict.endTime}) অন্য শ্রেণিতে নির্ধারিত আছেন!`
          : `Teacher Collision: ${item.teacherName} is already assigned on ${teacherConflict.dayOfWeek} from ${teacherConflict.startTime} to ${teacherConflict.endTime}!`,
      };
    }

    // Class Collision Check: Same class and section has another subject at overlapping time
    const classConflict = classRoutines.find(
      (r) =>
        r.dayOfWeek === item.dayOfWeek &&
        r.classId === item.classId &&
        r.section === item.section &&
        toMin(r.startTime) < endMin &&
        toMin(r.endTime) > startMin
    );
    if (classConflict) {
      return {
        success: false,
        message: language === 'bn'
          ? `শ্রেণি সংঘর্ষ (Class Collision): এই শ্রেণিতে একই সময়ে (${classConflict.startTime} - ${classConflict.endTime}) ${classConflict.subjectName} এর ক্লাস নির্ধারিত রয়েছে!`
          : `Class Collision: Class ${item.classId} (${item.section}) already has ${classConflict.subjectName} from ${classConflict.startTime} to ${classConflict.endTime}!`,
      };
    }

    const newItem: ClassRoutineItem = {
      ...item,
      id: `rt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    };

    setClassRoutines((prev) => [...prev, newItem]);
    addAudit(
      'Class Routine Item Added',
      'routine',
      `Scheduled ${item.subjectName} for Class ${item.classId} (${item.section}) on ${item.dayOfWeek} ${item.startTime}-${item.endTime} with ${item.teacherName}.`
    );

    return {
      success: true,
      message: language === 'bn' ? 'ক্লাস রুটিন সফলভাবে সংরক্ষিত হয়েছে!' : 'Class routine successfully saved!',
    };
  };

  const removeClassRoutineItem = (id: string) => {
    setClassRoutines((prev) => prev.filter((r) => r.id !== id));
    addAudit('Class Routine Item Removed', 'routine', `Removed routine item ID: ${id}`);
  };

  const addExamRoutineItem = (item: Omit<ExamRoutineItem, 'id'>): { success: boolean; message: string } => {
    const newItem: ExamRoutineItem = {
      ...item,
      id: `ex-rt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    };
    setExamRoutines((prev) => [...prev, newItem]);
    const token = getActiveAuthToken();
    if (token) {
      fetch('/api/exam-routines', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newItem),
      }).catch(() => {});
    }
    addAudit(
      'Exam Routine Item Added',
      'examination',
      `Exam routine for Class ${item.classId}, Subject ${item.subjectName} on ${item.date} (${item.startTime}-${item.endTime}).`
    );
    return {
      success: true,
      message: language === 'bn' ? 'পরীক্ষার রুটিন সফলভাবে সংরক্ষিত হয়েছে!' : 'Exam routine successfully saved!',
    };
  };

  const removeExamRoutineItem = (id: string) => {
    setExamRoutines((prev) => prev.filter((r) => r.id !== id));
    const token = getActiveAuthToken();
    if (token) {
      fetch(`/api/exam-routines/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    addAudit('Exam Routine Item Removed', 'examination', `Removed exam routine ID: ${id}`);
  };

  const saveExamRoutineBatch = async (
    examId: string,
    classId: string,
    slots: ExamRoutineItem[],
    examName?: string
  ): Promise<{ success: boolean; message: string }> => {
    const cleanSlots: ExamRoutineItem[] = slots
      .filter((s) => s && s.date && (s.subjectName || s.subjectBangla || s.subjectEnglish))
      .map((s, idx) => ({
        ...s,
        id: s.id || `er-${examId}-${classId}-${Date.now()}-${idx}`,
        examId,
        examName: examName || s.examName,
        classId,
        subjectName: s.subjectName || s.subjectBangla || s.subjectEnglish || '',
      }));

    setExamRoutines((prev) => [
      ...prev.filter((r) => !(r.examId === examId && r.classId === classId)),
      ...cleanSlots,
    ]);

    try {
      const token = getActiveAuthToken();
      const res = await examRoutineApiService.saveBatch(
        { examId, examName, classId, slots: cleanSlots },
        token,
        language
      );
      if (Array.isArray(res?.examRoutines)) {
        setExamRoutines(res.examRoutines);
      }
      addAudit(
        'Exam Routine Batch Saved',
        'examination',
        `Saved ${cleanSlots.length} routine slots for exam ${examId}, class ${classId}.`
      );
      return {
        success: true,
        message:
          res?.message ||
          (language === 'bn'
            ? 'পরীক্ষার রুটিন সফলভাবে সংরক্ষিত হয়েছে এবং অ্যাডমিট কার্ডে সংযুক্ত হয়েছে।'
            : 'Exam routine saved and synced to Admit Cards.'),
      };
    } catch (err: any) {
      return {
        success: true,
        message:
          language === 'bn'
            ? 'পরীক্ষার রুটিন লোকালভাবে সংরক্ষিত হয়েছে।'
            : 'Exam routine saved locally.',
      };
    }
  };

  const updateExamRoutineItem = async (
    id: string,
    updates: Partial<ExamRoutineItem>
  ): Promise<{ success: boolean; message: string }> => {
    setExamRoutines((prev) => prev.map((r) => (r.id === id ? { ...r, ...updates } : r)));
    const token = getActiveAuthToken();
    if (token) {
      try {
        await fetch(`/api/exam-routines/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(updates),
        });
      } catch {}
    }
    return {
      success: true,
      message: language === 'bn' ? 'রুটিন এন্ট্রি হালনাগাদ হয়েছে।' : 'Exam routine item updated.',
    };
  };

  const findClassRoutineConfig = useCallback(
    (examId: string, classId?: string): ExamRoutineMasterConfig | undefined => {
      if (!examId) return undefined;
      if (classId) {
        const classMatch = examRoutineConfigs.find(
          (c) => c.examId === examId && c.classId === classId
        );
        if (classMatch) return classMatch;
      }
      return examRoutineConfigs.find((c) => c.examId === examId && !c.classId);
    },
    [examRoutineConfigs]
  );

  const upsertNoticeFromRoutineResponse = (schoolNotice?: any) => {
    if (!schoolNotice || !schoolNotice.id) return;
    setNotices((prev) => {
      if (prev.some((n) => n.id === schoolNotice.id)) return prev;
      const mapped: Notice = {
        id: schoolNotice.id,
        titleBangla: schoolNotice.titleBangla || '',
        titleEnglish: schoolNotice.titleEnglish || schoolNotice.titleBangla || '',
        contentBangla: schoolNotice.contentBangla || '',
        contentEnglish: schoolNotice.contentEnglish || schoolNotice.contentBangla || '',
        date: schoolNotice.date || new Date().toISOString().split('T')[0],
        createdAt: schoolNotice.createdAt,
        category: schoolNotice.category,
        targetAudience: schoolNotice.targetAudience || 'all',
        targetClass: schoolNotice.specificClass || schoolNotice.targetClass,
        isUrgent: Boolean(schoolNotice.isUrgent),
        authorName: schoolNotice.publishedBy || 'অধ্যক্ষ মহোদয়ের কার্যালয়',
        approvalStatus: schoolNotice.approvalStatus || 'approved',
      };
      return [mapped, ...prev];
    });
  };

  const upsertRoutineConfigState = (config: ExamRoutineMasterConfig) => {
    setExamRoutineConfigs((prev) => {
      const idx = prev.findIndex(
        (c) =>
          c.id === config.id ||
          (c.examId === config.examId && (c.classId || '') === (config.classId || ''))
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = config;
        return copy;
      }
      return [config, ...prev];
    });
  };

  const refreshExamRoutineConfigs = async () => {
    try {
      const token = getActiveAuthToken();
      const res = await examRoutineConfigApiService.getAll(language, token);
      if (res?.success) {
        if (Array.isArray(res.configs)) setExamRoutineConfigs(res.configs);
        if (Array.isArray(res.examRoutines)) setExamRoutines(res.examRoutines);
        if (Array.isArray(res.routineAuditLogs)) setRoutineAuditLogs(res.routineAuditLogs);
      }
    } catch {}
  };

  const saveExamRoutineConfig = async (
    payload: Record<string, any>
  ): Promise<{ success: boolean; config?: ExamRoutineMasterConfig; message: string }> => {
    try {
      const token = getActiveAuthToken();
      const res = await examRoutineConfigApiService.saveConfig(payload, token, language);
      if (res?.config) {
        upsertRoutineConfigState(res.config);
      }
      if (Array.isArray(res?.examRoutines)) {
        setExamRoutines(res.examRoutines);
      }
      if (res?.exam) {
        setExams((prev) => {
          const exists = prev.some((e) => e.id === res.exam.id);
          return exists ? prev.map((e) => (e.id === res.exam.id ? { ...e, ...res.exam } : e)) : [...prev, res.exam];
        });
      }
      if (res?.auditLog) {
        setRoutineAuditLogs((prev) => [res.auditLog, ...prev]);
        setAuditLogs((prev) => [res.auditLog, ...prev]);
      }
      if (res?.notification) {
        setInAppNotifications((prev) => [res.notification, ...prev]);
      }
      upsertNoticeFromRoutineResponse(res?.schoolNotice);
      refreshDashboardSummary();
      return {
        success: true,
        config: res?.config,
        message:
          res?.message ||
          (language === 'bn'
            ? 'পরীক্ষার রুটিন সফলভাবে সংরক্ষিত হয়েছে।'
            : 'Exam routine configuration saved.'),
      };
    } catch (err: any) {
      return {
        success: false,
        message: localizeServerMessage(err?.message || 'Save failed', language),
      };
    }
  };

  const transitionExamRoutineWorkflow = async (
    id: string,
    payload: {
      action:
        | 'review'
        | 'submit_approval'
        | 'approve'
        | 'publish'
        | 'approve_and_publish'
        | 'postpone'
        | 'reopen_draft'
        | 'request_revision';
      note?: string;
      sendNotification?: boolean;
      classId?: string;
    }
  ): Promise<{ success: boolean; config?: ExamRoutineMasterConfig; message: string }> => {
    try {
      const token = getActiveAuthToken();
      const res = await examRoutineConfigApiService.workflow(id, payload, token, language);
      if (res?.config) {
        upsertRoutineConfigState(res.config);
      }
      if (Array.isArray(res?.examRoutines)) {
        setExamRoutines(res.examRoutines);
      }
      if (res?.auditLog) {
        setRoutineAuditLogs((prev) => [res.auditLog, ...prev]);
        setAuditLogs((prev) => [res.auditLog, ...prev]);
      }
      if (res?.notification) {
        setInAppNotifications((prev) => [res.notification, ...prev]);
      }
      upsertNoticeFromRoutineResponse(res?.schoolNotice);
      refreshDashboardSummary();
      return {
        success: true,
        config: res?.config,
        message:
          res?.message ||
          (language === 'bn' ? 'রুটিন ওয়ার্কফ্লো সফলভাবে হালনাগাদ হয়েছে।' : 'Routine workflow updated.'),
      };
    } catch (err: any) {
      return {
        success: false,
        message: localizeServerMessage(err?.message || 'Workflow action failed', language),
      };
    }
  };

  const publishExamRoutineConfig = async (
    id: string,
    payload: { sendNotification?: boolean; note?: string; classId?: string } = {}
  ): Promise<{ success: boolean; config?: ExamRoutineMasterConfig; message: string }> => {
    try {
      const token = getActiveAuthToken();
      const res = await examRoutineConfigApiService.publish(id, payload, token, language);
      if (res?.config) {
        upsertRoutineConfigState(res.config);
      }
      if (Array.isArray(res?.examRoutines)) {
        setExamRoutines(res.examRoutines);
      }
      if (res?.auditLog) {
        setRoutineAuditLogs((prev) => [res.auditLog, ...prev]);
        setAuditLogs((prev) => [res.auditLog, ...prev]);
      }
      if (res?.notification) {
        setInAppNotifications((prev) => [res.notification, ...prev]);
      }
      upsertNoticeFromRoutineResponse(res?.schoolNotice);
      refreshDashboardSummary();
      return {
        success: true,
        config: res?.config,
        message:
          res?.message ||
          (language === 'bn'
            ? 'প্রধান শিক্ষকের অনুমোদনে রুটিন প্রকাশিত হয়েছে!'
            : 'Exam routine approved and published by Headteacher!'),
      };
    } catch (err: any) {
      return {
        success: false,
        message: localizeServerMessage(err?.message || 'Publish failed', language),
      };
    }
  };

  const controlClassExamStatus = async (
    examId: string,
    payload: {
      classId: string;
      action: 'off' | 'postpone' | 'resume';
      reason: string;
      effectiveDate: string;
      resumeNewStartDate?: string;
      sendNotification?: boolean;
    }
  ): Promise<{ success: boolean; config?: ExamRoutineMasterConfig; message: string }> => {
    try {
      const token = getActiveAuthToken();
      const res = await examRoutineConfigApiService.classControl(examId, payload, token, language);
      if (res?.config) {
        upsertRoutineConfigState(res.config);
      }
      if (Array.isArray(res?.examRoutines)) {
        setExamRoutines(res.examRoutines);
      }
      if (res?.auditLog) {
        setRoutineAuditLogs((prev) => [res.auditLog, ...prev]);
        setAuditLogs((prev) => [res.auditLog, ...prev]);
      }
      if (res?.notification) {
        setInAppNotifications((prev) => [res.notification, ...prev]);
      }
      upsertNoticeFromRoutineResponse(res?.schoolNotice);
      refreshDashboardSummary();
      return {
        success: true,
        config: res?.config,
        message:
          res?.message ||
          (language === 'bn'
            ? 'নির্বাচিত শ্রেণির পরীক্ষার অবস্থান সফলভাবে হালনাগাদ হয়েছে।'
            : 'Class examination control updated successfully.'),
      };
    } catch (err: any) {
      return {
        success: false,
        message: localizeServerMessage(err?.message || 'Control failed', language),
      };
    }
  };

  const applySpecialSubjectExamChange = async (
    examId: string,
    payload: {
      classId: string;
      subjectId?: string;
      slotId?: string;
      newDate: string;
      newStartTime: string;
      newEndTime: string;
      newRoomNo?: string;
      reason: string;
      sendNotification?: boolean;
    }
  ): Promise<{ success: boolean; config?: ExamRoutineMasterConfig; message: string }> => {
    try {
      const token = getActiveAuthToken();
      const res = await examRoutineConfigApiService.specialSubjectChange(examId, payload, token, language);
      if (res?.config) {
        upsertRoutineConfigState(res.config);
      }
      if (Array.isArray(res?.examRoutines)) {
        setExamRoutines(res.examRoutines);
      }
      if (res?.auditLog) {
        setRoutineAuditLogs((prev) => [res.auditLog, ...prev]);
        setAuditLogs((prev) => [res.auditLog, ...prev]);
      }
      if (res?.notification) {
        setInAppNotifications((prev) => [res.notification, ...prev]);
      }
      upsertNoticeFromRoutineResponse(res?.schoolNotice);
      refreshDashboardSummary();
      return {
        success: true,
        config: res?.config,
        message:
          res?.message ||
          (language === 'bn'
            ? 'বিশেষ বিষয়ের পরীক্ষার তারিখ ও সময় সফলভাবে পরিবর্তিত হয়েছে।'
            : 'Special subject exam schedule updated successfully.'),
      };
    } catch (err: any) {
      return {
        success: false,
        message: localizeServerMessage(err?.message || 'Special change failed', language),
      };
    }
  };

  const deleteExamRoutineConfig = async (
    id: string
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const token = getActiveAuthToken();
      const res = await examRoutineConfigApiService.deleteConfig(id, token, language);
      if (Array.isArray(res?.configs)) setExamRoutineConfigs(res.configs);
      if (Array.isArray(res?.examRoutines)) setExamRoutines(res.examRoutines);
      refreshDashboardSummary();
      return {
        success: true,
        message: language === 'bn' ? 'পরীক্ষার রুটিন মুছে ফেলা হয়েছে।' : 'Exam routine config deleted.',
      };
    } catch (err: any) {
      return {
        success: false,
        message: localizeServerMessage(err?.message || 'Delete failed', language),
      };
    }
  };

  const addFinanceTransaction = (
    txData: Omit<SchoolFinanceTransaction, 'id' | 'voucherNo'>
  ): SchoolFinanceTransaction => {
    let count = financeTransactions.length + 1;
    const prefix = txData.type === 'income' ? 'FIN-INC-2026' : 'FIN-EXP-2026';
    let voucherNo = `${prefix}-${String(count).padStart(3, '0')}`;
    while (financeTransactions.some((tx) => tx.voucherNo === voucherNo)) {
      count += 1;
      voucherNo = `${prefix}-${String(count).padStart(3, '0')}`;
    }

    const newTx: SchoolFinanceTransaction = {
      ...txData,
      id: `fin-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      voucherNo,
    };

    setFinanceTransactions((prev) => [newTx, ...prev]);
    const token = getActiveAuthToken();
    fetch('/api/finance/transactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(newTx),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});
    addAudit(
      'Finance Transaction Recorded',
      'finance',
      `${txData.type.toUpperCase()}: BDT ${txData.amount} under ${txData.category} - ${txData.description}`
    );

    return newTx;
  };

  const getNoticeReaderKey = (): string => {
    if (currentUser?.userId) return currentUser.userId;
    if (currentUser?.mobile) return `${currentRole}:${currentUser.mobile}`;
    return `role:${currentRole || 'guest'}`;
  };

  const isNoticeAuthorizedForRole = (notice: Notice, role: UserRole): boolean => {
    if (!notice) return false;
    // Public/Dashboard visibility requires notice approval
    const approvalStatus = notice.approvalStatus || 'approved';
    if (approvalStatus !== 'approved') return false;
    if (role === 'admin' || role === 'headteacher' || role === 'assistant_headteacher') return true;
    if (!notice.targetAudience || notice.targetAudience === 'all') return true;
    if (role === 'teacher' || role === 'staff') {
      return notice.targetAudience === 'teachers';
    }
    if (role === 'guardian') {
      return (
        notice.targetAudience === 'guardians' ||
        notice.targetAudience === 'students' ||
        notice.targetAudience === 'class'
      );
    }
    if (role === 'student') {
      return notice.targetAudience === 'students' || notice.targetAudience === 'class';
    }
    return true;
  };

  const authorizedNotices = React.useMemo(() => {
    const deletedSet = new Set(deletedNoticeIds);
    return [...notices]
      .filter((n) => n && !deletedSet.has(n.id) && isNoticeAuthorizedForRole(n, currentRole))
      .sort((a, b) => {
        const tB = new Date(b.republishedAt || b.createdAt || b.date || 0).getTime();
        const tA = new Date(a.republishedAt || a.createdAt || a.date || 0).getTime();
        return tB - tA;
      });
  }, [notices, deletedNoticeIds, currentRole]);

  // Role-scoped Notice Board list:
  // - Admin & Headteacher see ALL notices (Pending, Approved, Rejected).
  // - Assistant Headteacher & Teachers see Approved notices (matching audience) + their own submitted Pending/Rejected notices.
  // - Students, Guardians, Staff see ONLY Approved notices matching their audience.
  const boardNotices = React.useMemo(() => {
    const deletedSet = new Set(deletedNoticeIds);
    const isAuthority = currentRole === 'admin' || currentRole === 'headteacher';
    const uid = currentUser?.userId;

    return [...notices]
      .filter((n) => {
        if (!n || deletedSet.has(n.id)) return false;
        if (isAuthority) return true;
        const status = n.approvalStatus || 'approved';
        if (status === 'approved') {
          return isNoticeAuthorizedForRole(n, currentRole);
        }
        if (currentRole === 'assistant_headteacher') {
          return (
            n.submittedByRole === 'assistant_headteacher' ||
            Boolean(uid && n.submittedByUserId === uid)
          );
        }
        if (currentRole === 'teacher') {
          return Boolean(uid && n.submittedByUserId === uid);
        }
        return false;
      })
      .sort((a, b) => {
        const tB = new Date(b.republishedAt || b.createdAt || b.date || 0).getTime();
        const tA = new Date(a.republishedAt || a.createdAt || a.date || 0).getTime();
        return tB - tA;
      });
  }, [notices, deletedNoticeIds, currentRole, currentUser?.userId]);

  const isNoticeRead = (noticeId: string): boolean => {
    const readerKey = getNoticeReaderKey();
    return Boolean(noticeReadMap[readerKey]?.[noticeId]);
  };

  const unreadLeaveNotificationsCount = React.useMemo(() => {
    if (!isAuthenticated || !currentUser) return 0;
    const readerKeys = [currentUser.userId, currentRole || ''].filter(Boolean);
    const isHT = currentRole === 'headteacher' || currentRole === 'admin';
    return (inAppNotifications || []).filter((n) => {
      if (!n) return false;
      if (isHT) {
        if (n.type !== 'leave_request' && n.type !== 'admission_application' && n.type !== 'system_alert') {
          return false;
        }
      } else {
        if (n.type !== 'leave_approved' && n.type !== 'leave_rejected') return false;
      }
      const readBy = Array.isArray(n.isReadBy) ? n.isReadBy : [];
      return !readerKeys.some((k) => readBy.includes(k));
    }).length;
  }, [inAppNotifications, isAuthenticated, currentUser, currentRole]);

  const unreadNoticesCount = React.useMemo(() => {
    const readerKey = getNoticeReaderKey();
    const userReads = noticeReadMap[readerKey] || {};
    const visibleNotices =
      currentRole === 'admin' || currentRole === 'headteacher' ? boardNotices : authorizedNotices;
    return visibleNotices.filter((n) => !userReads[n.id]).length + unreadLeaveNotificationsCount;
  }, [boardNotices, authorizedNotices, noticeReadMap, currentUser?.userId, currentUser?.mobile, currentRole, unreadLeaveNotificationsCount]);

  const markNoticeAsRead = async (noticeId: string): Promise<void> => {
    if (!noticeId) return;
    const readerKey = getNoticeReaderKey();
    const nowIso = new Date().toISOString();

    setNoticeReadMap((prev) => {
      if (prev[readerKey]?.[noticeId]) return prev;
      const next: Record<string, Record<string, string>> = {
        ...prev,
        [readerKey]: {
          ...(prev[readerKey] || {}),
          [noticeId]: nowIso,
        },
      };
      try {
        localStorage.setItem('ccs_notice_read_status_v1', JSON.stringify(next));
      } catch {}
      return next;
    });

    try {
      const res = await fetch(`/api/school-notices/${encodeURIComponent(noticeId)}/read`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(getActiveAuthToken() ? { Authorization: `Bearer ${getActiveAuthToken()}` } : {}),
        },
        body: JSON.stringify({ userId: readerKey }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.noticeReadStatusByUser && typeof data.noticeReadStatusByUser === 'object') {
          setNoticeReadMap((prev) => {
            const next = { ...prev, ...data.noticeReadStatusByUser };
            try {
              localStorage.setItem('ccs_notice_read_status_v1', JSON.stringify(next));
            } catch {}
            return next;
          });
        }
      }
    } catch {
      // Offline resilient: localStorage already persisted read status
    }
  };

  const publishNotice = async (
    noticeData: Omit<Notice, 'id'> & { sendSms?: boolean }
  ): Promise<{ success: boolean; notice?: Notice; smsDeliverySummary?: any; message: string }> => {
    if (currentRole !== 'admin' && currentRole !== 'headteacher' && currentRole !== 'assistant_headteacher') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন, প্রধান শিক্ষক বা সহকারী প্রধান শিক্ষক নোটিশ প্রকাশ করতে পারবেন।'
            : 'Unauthorized: Only Admin, Headteacher, or Assistant Headteacher can publish notices.',
      };
    }

    const primaryTitle = (noticeData.titleBangla || noticeData.titleEnglish || '').trim();
    const primaryContent = (noticeData.contentBangla || noticeData.contentEnglish || '').trim();
    if (!primaryTitle || !primaryContent) {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'নোটিশের শিরোনাম এবং বিস্তারিত বিবরণ প্রদান করুন।'
            : 'Notice title and content are required.',
      };
    }

    const isAuthority = currentRole === 'admin' || currentRole === 'headteacher';
    const nowIso = new Date().toISOString();
    const fallbackNotice: Notice = {
      ...noticeData,
      id: `not-${Date.now()}`,
      approvalStatus: isAuthority ? 'approved' : 'pending',
      submittedByRole: currentRole,
      submittedByUserId: currentUser?.userId || '',
      sendSmsRequested: Boolean(noticeData.sendSms),
      ...(isAuthority ? { approvedBy: getActorName(), approvedAt: nowIso } : {}),
      createdAt: noticeData.createdAt || nowIso,
      updatedAt: nowIso,
    };

    try {
      const token = currentUser?.token || getActiveAuthToken();
      const response = await fetch('/api/school-notices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          titleBangla: noticeData.titleBangla || primaryTitle,
          titleEnglish: noticeData.titleEnglish || primaryTitle,
          contentBangla: noticeData.contentBangla || primaryContent,
          contentEnglish: noticeData.contentEnglish || primaryContent,
          date: noticeData.date,
          targetAudience: noticeData.targetAudience,
          specificClass: noticeData.targetClass,
          isUrgent: noticeData.isUrgent,
          publishedBy: noticeData.authorName,
          sendSms: Boolean(noticeData.sendSms),
        }),
      });
      if (response.ok) {
        const data = await response.json();
        const serverNotice: Notice = data?.notice
          ? {
              id: data.notice.id,
              titleBangla: data.notice.titleBangla,
              titleEnglish: data.notice.titleEnglish || data.notice.titleBangla,
              contentBangla: data.notice.contentBangla,
              contentEnglish: data.notice.contentEnglish || data.notice.contentBangla,
              date: data.notice.date,
              createdAt: data.notice.createdAt || nowIso,
              updatedAt: data.notice.updatedAt || nowIso,
              targetAudience: data.notice.targetAudience || noticeData.targetAudience,
              targetClass: data.notice.specificClass,
              isUrgent: Boolean(data.notice.isUrgent),
              authorName: data.notice.publishedBy || noticeData.authorName,
              attachmentName: data.notice.attachmentName,
              approvalStatus: data.notice.approvalStatus || (isAuthority ? 'approved' : 'pending'),
              approvedBy: data.notice.approvedBy,
              approvedAt: data.notice.approvedAt,
              submittedByRole: data.notice.submittedByRole || currentRole,
              submittedByUserId: data.notice.submittedByUserId || currentUser?.userId || '',
              sendSmsRequested: Boolean(data.notice.sendSmsRequested),
              smsSentAt: data.notice.smsSentAt,
            }
          : fallbackNotice;
        setNotices((prev) => [serverNotice, ...prev]);
        if (data?.notification) {
          setInAppNotifications((prev) => [data.notification, ...prev]);
        }
        addAudit('Notice Published (Verified & Allowed)', 'settings', `Notice ${serverNotice.approvalStatus}: ${serverNotice.titleBangla}`);
        return {
          success: true,
          notice: serverNotice,
          smsDeliverySummary: data?.smsDeliverySummary || null,
          message:
            data?.message ||
            (isAuthority
              ? (language === 'bn' ? 'অনুমোদন যাচাইকৃত ও নোটিশ সফলভাবে প্রকাশিত হয়েছে।' : 'Authorization verified and notice published successfully.')
              : (language === 'bn' ? 'নোটিশটি অনুমোদনের জন্য জমা হয়েছে।' : 'Notice submitted for Admin/Headteacher approval.')),
        };
      }
    } catch {
      // Fallback to local state when offline
    }

    setNotices((prev) => [fallbackNotice, ...prev]);
    addAudit('Notice Published (Verified & Allowed)', 'settings', `Notice ${fallbackNotice.approvalStatus}: ${fallbackNotice.titleBangla}`);
    return {
      success: true,
      notice: fallbackNotice,
      message: isAuthority
        ? (language === 'bn' ? 'অনুমোদন যাচাইকৃত ও নোটিশ সফলভাবে প্রকাশিত হয়েছে।' : 'Authorization verified and notice published successfully.')
        : (language === 'bn' ? 'নোটিশটি অনুমোদনের জন্য জমা হয়েছে।' : 'Notice submitted for approval.'),
    };
  };

  const reviewNoticeApproval = async (
    noticeId: string,
    action: 'approve' | 'reject',
    reason?: string
  ): Promise<{ success: boolean; message: string; smsDeliverySummary?: any }> => {
    if (currentRole !== 'admin' && currentRole !== 'headteacher') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক নোটিশ অনুমোদন করতে পারবেন।'
            : 'Unauthorized: Only Admin or Headteacher can approve or reject notices.',
      };
    }
    const target = notices.find((n) => n.id === noticeId);
    if (!target) {
      return {
        success: false,
        message: language === 'bn' ? 'নোটিশ খুঁজে পাওয়া যায়নি।' : 'Notice not found.',
      };
    }

    const token = getActiveAuthToken();
    try {
      const res = await fetch(`/api/school-notices/${encodeURIComponent(noticeId)}/review`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action, reason }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.notice) {
          setNotices((prev) =>
            prev.map((n) =>
              n.id === noticeId
                ? {
                    ...n,
                    ...data.notice,
                    authorName: data.notice.publishedBy || n.authorName,
                  }
                : n
            )
          );
          if (action === 'approve' && data?.notification) {
            setInAppNotifications((prev) =>
              prev.some((n) => n.noticeId === noticeId) ? prev : [data.notification, ...prev]
            );
          } else if (action === 'reject') {
            setInAppNotifications((prev) => prev.filter((n) => n.noticeId !== noticeId));
          }
          addAudit(
            action === 'approve' ? 'Notice Approved' : 'Notice Rejected',
            'settings',
            `${action.toUpperCase()} notice: ${target.titleBangla}`
          );
          return {
            success: true,
            smsDeliverySummary: data?.smsDeliverySummary || null,
            message:
              data.message ||
              (action === 'approve'
                ? (language === 'bn' ? 'নোটিশটি অনুমোদিত ও ড্যাশবোর্ডে প্রকাশিত হয়েছে!' : 'Notice approved and published to Dashboard!')
                : (language === 'bn' ? 'নোটিশটি প্রত্যাখ্যান করা হয়েছে।' : 'Notice rejected.')),
          };
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        return {
          success: false,
          message: errData?.error || (language === 'bn' ? 'অনুমোদন প্রক্রিয়া ব্যর্থ হয়েছে।' : 'Failed to review notice.'),
        };
      }
    } catch {}

    const nowIso = new Date().toISOString();
    setNotices((prev) =>
      prev.map((n) =>
        n.id === noticeId
          ? {
              ...n,
              approvalStatus: action === 'approve' ? 'approved' : 'rejected',
              approvedBy: action === 'approve' ? getActorName() : n.approvedBy,
              approvedAt: action === 'approve' ? nowIso : n.approvedAt,
              rejectedBy: action === 'reject' ? getActorName() : undefined,
              rejectedAt: action === 'reject' ? nowIso : undefined,
              rejectionReason: action === 'reject' ? (reason || 'Rejected') : undefined,
              updatedAt: nowIso,
            }
          : n
      )
    );
    if (action === 'reject') {
      setInAppNotifications((prev) => prev.filter((n) => n.noticeId !== noticeId));
    }
    return {
      success: true,
      message:
        action === 'approve'
          ? (language === 'bn' ? 'নোটিশটি অনুমোদিত ও প্রকাশিত হয়েছে!' : 'Notice approved and published!')
          : (language === 'bn' ? 'নোটিশটি প্রত্যাখ্যান করা হয়েছে।' : 'Notice rejected.'),
    };
  };

  const editNotice = async (
    noticeId: string,
    updates: Partial<Omit<Notice, 'id'>>,
    republishAsNew: boolean = false
  ): Promise<{ success: boolean; notice?: Notice; message: string }> => {
    if (currentRole !== 'admin' && currentRole !== 'headteacher' && currentRole !== 'assistant_headteacher') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন, প্রধান শিক্ষক বা সহকারী প্রধান শিক্ষক নোটিশ সম্পাদনা করতে পারবেন।'
            : 'Unauthorized: Only Admin, Headteacher, or Assistant Headteacher can edit notices.',
      };
    }

    const existing = notices.find((n) => n.id === noticeId);
    if (!existing) {
      return {
        success: false,
        message: language === 'bn' ? 'নোটিশ খুঁজে পাওয়া যায়নি।' : 'Notice not found.',
      };
    }

    const nowIso = new Date().toISOString();
    const mergedNotice: Notice = {
      ...existing,
      ...updates,
      updatedAt: nowIso,
      ...(republishAsNew
        ? {
            republishedAt: nowIso,
            date: updates.date || nowIso.split('T')[0],
          }
        : {}),
    };

    try {
      const token = currentUser?.token || getActiveAuthToken();
      const response = await fetch(`/api/school-notices/${encodeURIComponent(noticeId)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          titleBangla: mergedNotice.titleBangla,
          titleEnglish: mergedNotice.titleEnglish,
          contentBangla: mergedNotice.contentBangla,
          contentEnglish: mergedNotice.contentEnglish,
          targetAudience: mergedNotice.targetAudience,
          specificClass: mergedNotice.targetClass,
          isUrgent: mergedNotice.isUrgent,
          date: mergedNotice.date,
          publishedBy: mergedNotice.authorName,
          republishAsNew,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        const updatedFromServer: Notice = data?.notice
          ? {
              ...mergedNotice,
              ...data.notice,
              authorName: data.notice.publishedBy || mergedNotice.authorName,
            }
          : mergedNotice;
        setNotices((prev) => prev.map((n) => (n.id === noticeId ? updatedFromServer : n)));
        if (republishAsNew) {
          setNoticeReadMap((prev) => {
            const next: Record<string, Record<string, string>> = {};
            Object.entries(prev).forEach(([uKey, map]) => {
              const copy = { ...map };
              delete copy[noticeId];
              next[uKey] = copy;
            });
            try {
              localStorage.setItem('ccs_notice_read_status_v1', JSON.stringify(next));
            } catch {}
            return next;
          });
        }
        addAudit(
          republishAsNew ? 'Notice Republished' : 'Notice Edited',
          'settings',
          `${republishAsNew ? 'Republished' : 'Updated'} notice: ${updatedFromServer.titleBangla}`
        );
        return {
          success: true,
          notice: updatedFromServer,
          message:
            republishAsNew
              ? language === 'bn'
                ? 'নোটিশটি নতুন নোটিশ হিসেবে পুনঃপ্রকাশিত হয়েছে।'
                : 'Notice republished as a new unread notice.'
              : language === 'bn'
              ? 'নোটিশের তথ্য সফলভাবে হালনাগাদ করা হয়েছে।'
              : 'Notice updated successfully.',
        };
      }
    } catch {
      // Fallback to local state update
    }

    setNotices((prev) => prev.map((n) => (n.id === noticeId ? mergedNotice : n)));
    if (republishAsNew) {
      setNoticeReadMap((prev) => {
        const next: Record<string, Record<string, string>> = {};
        Object.entries(prev).forEach(([uKey, map]) => {
          const copy = { ...map };
          delete copy[noticeId];
          next[uKey] = copy;
        });
        try {
          localStorage.setItem('ccs_notice_read_status_v1', JSON.stringify(next));
        } catch {}
        return next;
      });
    }
    return {
      success: true,
      notice: mergedNotice,
      message:
        language === 'bn' ? 'নোটিশের তথ্য সফলভাবে হালনাগাদ করা হয়েছে।' : 'Notice updated successfully.',
    };
  };

  const deleteNotice = async (noticeId: string): Promise<{ success: boolean; message: string }> => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অননুমোদিত: শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক নোটিশ মুছে ফেলতে পারবেন।'
            : 'Unauthorized: Only Admin or Headteacher can delete notices.',
      };
    }

    const target = notices.find((n) => n.id === noticeId);
    try {
      const token = currentUser?.token || getActiveAuthToken();
      await fetch(`/api/school-notices/${encodeURIComponent(noticeId)}`, {
        method: 'DELETE',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    } catch {
      // Offline fallback continues cleanly
    }

    setNotices((prev) => prev.filter((n) => n.id !== noticeId));
    setDeletedNoticeIds((prev) => {
      const next = prev.includes(noticeId) ? prev : [...prev, noticeId];
      try {
        localStorage.setItem('ccs_deleted_notice_ids_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
    setInAppNotifications((prev) => prev.filter((n) => n.noticeId !== noticeId));
    addAudit('Notice Deleted', 'settings', `Deleted notice: ${target?.titleBangla || noticeId}`);

    return {
      success: true,
      message: language === 'bn' ? 'নোটিশটি সফলভাবে মুছে ফেলা হয়েছে।' : 'Notice deleted successfully.',
    };
  };

  const authorizeNoticeDirective = (payload: {
    noticeId?: string;
    titleBangla: string;
    actionType: string;
  }): { success: boolean; message: string } => {
    addAudit(
      `Notice Directive Allowed (${payload.actionType})`,
      'settings',
      `User ${currentUser?.name || currentRole} verified and allowed notice action: ${payload.titleBangla}`
    );
    return {
      success: true,
      message:
        language === 'bn'
          ? 'নোটিশের নির্দেশনা সফলভাবে যাচাই ও অনুমোদিত হয়েছে।'
          : 'Notice directive verified and authorized successfully.',
    };
  };

  const updateSchedule = (newSchedule: Partial<SchoolSchedule>): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message: language === 'bn'
          ? 'অননুমোদিত অ্যাক্সেস: শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক বিদ্যালয় সময়সূচি পরিবর্তন করতে পারবেন।'
          : 'Unauthorized: Only Admin or Headteacher can modify school schedule settings.',
      };
    }

    const updated: SchoolSchedule = {
      ...schedule,
      ...newSchedule,
      teacherClosingTime: newSchedule.teacherClosingTime || newSchedule.closingTime || schedule.teacherClosingTime || schedule.closingTime || '15:00',
      updatedBy: getActorName(),
      updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
    };
    setSchedule(updated);
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_schedule`, JSON.stringify(updated));
    writeMirrorSyncAndIdb(MIRROR_KEYS.schedule, updated);
    fetch('/api/schedule', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${currentUser?.token || getActiveAuthToken() || 'session-ht-default'}`,
      },
      body: JSON.stringify(updated),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data.schedule) {
          setSchedule(data.schedule);
          try {
            localStorage.setItem(`${LOCAL_STORAGE_KEY}_schedule`, JSON.stringify(data.schedule));
          } catch {}
          writeMirrorSyncAndIdb(MIRROR_KEYS.schedule, data.schedule);
        }
      })
      .catch(() => {});

    addAudit(
      'School Schedule Updated',
      'settings',
      `Updated schedule timings: Open ${updated.openingTime}, Late Cutoff ${updated.studentLateCutoff}, Student Deadline ${updated.studentAttendanceDeadline}, Teacher Deadline ${updated.teacherAttendanceDeadline || '08:30'}, Close ${updated.closingTime}, Holidays: ${updated.weeklyHolidays.join(', ')}.`
    );
    return {
      success: true,
      message: language === 'bn'
        ? 'বিদ্যালয়ের নতুন সময়সূচি সফলভাবে সংরক্ষিত ও কার্যকর করা হয়েছে!'
        : 'School schedule successfully updated and persisted!',
    };
  };

  const resetScheduleToOfficial = () => {
    setSchedule(INITIAL_SCHEDULE);
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_schedule`, JSON.stringify(INITIAL_SCHEDULE));
    writeMirrorSyncAndIdb(MIRROR_KEYS.schedule, INITIAL_SCHEDULE);
    fetch('/api/schedule', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${currentUser?.token || 'session-ht-default'}`,
      },
      body: JSON.stringify(INITIAL_SCHEDULE),
    }).catch(() => {});
    addAudit('School Schedule Reset', 'settings', 'Reset schedule to official timings (Open 08:00 AM, Late 08:10 AM, Deadline 08:30 AM, Close 03:00 PM, Friday only).');
  };

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_school_profile`, JSON.stringify(schoolInfo));
    localStorage.setItem('ccs_school_profile', JSON.stringify(schoolInfo));
  }, [schoolInfo]);

  const updateSchoolProfile = (updates: Partial<SchoolProfile>): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অননুমোদিত অ্যাক্সেস: শুধুমাত্র প্রধান শিক্ষক বিদ্যালয় পরিচিতি ও তথ্য পরিবর্তন করতে পারবেন।'
            : 'Unauthorized: Only the Headteacher can update school profile information.',
      };
    }

    if (updates.nameBangla !== undefined && !updates.nameBangla.trim()) {
      return {
        success: false,
        message: language === 'bn' ? 'বিদ্যালয়ের বাংলা নাম খালি রাখা যাবে না।' : 'School Bangla name cannot be empty.',
      };
    }
    if (updates.schoolCode !== undefined && !updates.schoolCode.trim()) {
      return {
        success: false,
        message: language === 'bn' ? 'স্কুল কোড খালি রাখা যাবে না।' : 'School code cannot be empty.',
      };
    }
    if (updates.emisCode !== undefined && !updates.emisCode.trim()) {
      return {
        success: false,
        message: language === 'bn' ? 'ইএমআইএস (EMIS) কোড খালি রাখা যাবে না।' : 'EMIS code cannot be empty.',
      };
    }

    const actor = getActorName();
    setSchoolInfo((prev) => {
      const updated: SchoolProfile = {
        ...prev,
        ...updates,
        updatedAt: getDhakaNow().dateISO,
        updatedBy: actor,
      };
      return updated;
    });

    const token = getActiveAuthToken();
    fetch('/api/school-profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(updates),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});

    addAudit(
      'School Profile Updated',
      'settings',
      `Updated school configuration: School Code ${updates.schoolCode || schoolInfo.schoolCode}, EMIS ${updates.emisCode || schoolInfo.emisCode}, Type: ${updates.institutionTypeBangla || schoolInfo.institutionTypeBangla}`
    );

    return {
      success: true,
      message:
        language === 'bn'
          ? 'বিদ্যালয় পরিচিতি ও তথ্য সফলভাবে সংরক্ষিত ও আপডেট হয়েছে!'
          : 'School profile updated successfully!',
    };
  };

  const resetSchoolProfileToOfficial = () => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') return;
    setSchoolInfo(INITIAL_SCHOOL_INFO);
    const token = getActiveAuthToken();
    fetch('/api/school-profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(INITIAL_SCHOOL_INFO),
    })
      .then(() => refreshDashboardSummary())
      .catch(() => {});
    addAudit('School Profile Reset', 'settings', 'Reset school profile to official government registry baseline.');
  };

  const exportBackupJson = () => {
    const state = {
      schoolInfo,
      exportedAt: new Date().toISOString(),
      students,
      teachers,
      subjects,
      exams,
      results,
      studentAttendance,
      teacherAttendance,
      feeReceipts,
      salaryPayments,
      schedule,
      notices,
      auditLogs,
      admissionApplications,
      classRoutines,
      examRoutines,
      financeTransactions,
    };
    return JSON.stringify(state, null, 2);
  };

  const importBackupJson = (jsonStr: string): boolean => {
    try {
      const data = JSON.parse(jsonStr);
      if (data.schoolInfo) setSchoolInfo(data.schoolInfo);
      if (data.students) setStudents(data.students);
      if (data.teachers) setTeachers(data.teachers);
      if (data.results) setResults(data.results);
      if (data.studentAttendance) setStudentAttendance(data.studentAttendance);
      if (data.teacherAttendance) setTeacherAttendance(data.teacherAttendance);
      if (data.feeReceipts) setFeeReceipts(data.feeReceipts);
      if (data.salaryPayments) setSalaryPayments(data.salaryPayments);
      if (data.schedule) setSchedule(data.schedule);
      if (data.notices) setNotices(data.notices);
      if (data.auditLogs) setAuditLogs(data.auditLogs);
      if (data.admissionApplications) setAdmissionApplications(data.admissionApplications);
      if (data.classRoutines) setClassRoutines(data.classRoutines);
      if (data.examRoutines) setExamRoutines(data.examRoutines);
      if (data.financeTransactions) setFinanceTransactions(data.financeTransactions);
      addAudit('System Restore', 'settings', 'Full database restored from external JSON backup.');
      return true;
    } catch (err) {
      console.error('Failed to parse backup JSON', err);
      return false;
    }
  };

  const resetToDefaultData = () => {
    setSchoolInfo(INITIAL_SCHOOL_INFO);
    setStudents([]);
    setTeachers(INITIAL_TEACHERS.filter((t) => t.id === 't-1'));
    setSubjects(INITIAL_SUBJECTS);
    setExams(INITIAL_EXAMS);
    setResults([]);
    setStudentAttendance([]);
    setTeacherAttendance(INITIAL_TEACHER_ATTENDANCE);
    setFeeReceipts([]);
    setSalaryPayments([]);
    setSchedule(INITIAL_SCHEDULE);
    setNotices(INITIAL_NOTICES);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setAdmissionApplications([]);
    setClassRoutines(INITIAL_CLASS_ROUTINES);
    setExamRoutines(INITIAL_EXAM_ROUTINES);
    setFinanceTransactions([]);
    addAudit('System Reset', 'settings', 'Reset database to clean baseline (no dummy students).');
  };

  const performFinancialReset = async (
    confirmText: string,
    reason?: string
  ): Promise<{
    success: boolean;
    message: string;
    backupFile?: string;
    preRestoreSnapshotId?: string;
    financialResetVersion?: number;
  }> => {
    try {
      const token = getActiveAuthToken();
      if (!token) {
        return {
          success: false,
          message:
            language === 'bn'
              ? 'অননুমোদিত: প্রধান শিক্ষক হিসেবে লগইন থাকা আবশ্যক।'
              : 'Unauthorized: Please login as Headteacher.',
        };
      }
      const res = await fetch('/api/finance/reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ confirmText, reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        return {
          success: false,
          message: localizeServerMessage(
            data?.error || data?.message || 'Financial reset failed',
            language
          ),
        };
      }

      setFeeReceipts([]);
      setFinanceTransactions([]);
      setSalaryPayments([]);
      setFeeWaivers([]);
      setStudents((prev) =>
        prev.map((stu) => ({
          ...stu,
          previousDue: 0,
          feePaid: 0,
          totalReceived: 0,
          remainingDue: 0,
        }))
      );
      setTeachers((prev) =>
        prev.map((tch: any) => ({
          ...tch,
          salaryPaid: 0,
          totalSalaryPaid: 0,
          advanceBalance: 0,
        }))
      );

      localStorage.setItem(`${LOCAL_STORAGE_KEY}_fee_receipts`, '[]');
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_finance_transactions`, '[]');
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_salary_payments`, '[]');
      localStorage.setItem(`${LOCAL_STORAGE_KEY}_fee_waivers`, '[]');
      localStorage.removeItem('ccs_school_management_state_v1_fee_receipts');
      localStorage.removeItem('ccs_school_management_state_v1_salary_payments');
      if (data.financialResetVersion) {
        localStorage.setItem('ccs_financial_reset_version', String(data.financialResetVersion));
      }

      await refreshDashboardSummary();

      addAudit(
        'Complete Financial Reset',
        'finance',
        `All financial records reset to 00. Backup: ${data.backupFile || 'saved'}. Reason: ${reason || 'Fresh Start'}`
      );

      return {
        success: true,
        message: localizeServerMessage(data.message, language),
        backupFile: data.backupFile,
        preRestoreSnapshotId: data.preRestoreSnapshotId,
        financialResetVersion: data.financialResetVersion,
      };
    } catch (err: any) {
      return {
        success: false,
        message: localizeServerMessage(err?.message || 'Financial reset error', language),
      };
    }
  };

  // Certificate Actions
  const saveCertificateDraft = async (cert: Partial<OfficialCertificate>) => {
    const existingIdx = certificates.findIndex((c) => c.id === cert.id || (cert.serialNo && c.serialNo === cert.serialNo));
    let targetCert: OfficialCertificate;
    
    // Dhaka formatted issue date helper (DD/MM/YYYY)
    const getDhakaDateString = () => {
      try {
        return new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Dhaka',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        }).format(new Date());
      } catch {
        const d = new Date();
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
      }
    };

    if (existingIdx >= 0) {
      targetCert = { ...certificates[existingIdx], ...cert } as OfficialCertificate;
      const updated = [...certificates];
      updated[existingIdx] = targetCert;
      setCertificates(updated);
    } else {
      const year = new Date().getFullYear();
      const serialNum = (certificates.length + 1).toString().padStart(3, '0');
      const serialNo = cert.serialNo || `CCS-CERT-${year}-${serialNum}`;
      targetCert = {
        id: cert.id || `cert-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        serialNo,
        type: cert.type || 'study_certificate',
        studentId: cert.studentId || '',
        gender: cert.gender,
        studentNameBangla: cert.studentNameBangla || '',
        studentNameEnglish: cert.studentNameEnglish || '',
        fatherNameBangla: cert.fatherNameBangla || '',
        fatherNameEnglish: cert.fatherNameEnglish || '',
        motherNameBangla: cert.motherNameBangla || '',
        motherNameEnglish: cert.motherNameEnglish || '',
        village: cert.village || (language === 'bn' ? 'কাউন্সিল বাজার' : 'Council Bazar'),
        postOffice: cert.postOffice || (language === 'bn' ? 'রাণীশংকৈল' : 'Ranishankail'),
        upazila: cert.upazila || (language === 'bn' ? 'রাণীশংকৈল' : 'Ranishankail'),
        district: cert.district || (language === 'bn' ? 'ঠাকুরগাঁও' : 'Thakurgaon'),
        dob: cert.dob || '',
        birthRegNo: cert.birthRegNo || '',
        rollNo: cert.rollNo || 1,
        classId: cert.classId || 'class_5',
        classNameBangla: cert.classNameBangla || '',
        section: cert.section || 'A',
        session: cert.session || `${year}`,
        passingYear: cert.passingYear || `${year}`,
        examName: cert.examName || '',
        examResult: cert.examResult || '',
        customBodyText: cert.customBodyText || '',
        gpa: cert.gpa || 5.0,
        conduct: cert.conduct || 'অত্যন্ত উত্তম',
        issueDate: cert.issueDate || getDhakaDateString(),
        headteacherName:
          language === 'bn'
            ? schoolInfo.headteacherNameBangla || 'মোঃ সোহেল রানা'
            : schoolInfo.headteacherNameEnglish || 'Md. Sohel Rana',
        headteacherDesignation: language === 'bn' ? 'প্রধান শিক্ষক' : 'Headteacher',
        status: cert.status || 'draft',
        purpose:
          cert.purpose ||
          (language === 'bn' ? 'প্রাতিষ্ঠানিক প্রত্যয়নপত্র' : 'Official Institutional Studentship Certificate'),
        ...cert,
      } as OfficialCertificate;
      setCertificates([targetCert, ...certificates]);
    }

    try {
      await fetch('/api/certificates/save-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getActiveAuthToken() || ''}`,
        },
        body: JSON.stringify(targetCert),
      });
    } catch {
      // Local fallback is already updated
    }

    addAudit('Save Certificate Draft', 'settings', `প্রত্যয়নপত্র খসড়া সংরক্ষিত: ${targetCert.serialNo}`);
    return {
      success: true,
      certificate: targetCert,
      message:
        language === 'bn'
          ? 'প্রত্যয়নপত্রের খসড়া সফলভাবে সংরক্ষিত হয়েছে।'
          : 'Certificate draft saved successfully.',
    };
  };

  const approveCertificate = async (certificateId: string) => {
    const cert = certificates.find((c) => c.id === certificateId);
    if (!cert) return { success: false, message: language === 'bn' ? 'সনদ পাওয়া যায়নি।' : 'Certificate not found.' };

    const approvedAt = new Date().toISOString();
    const approvedBy = 'মোঃ সোহেল রানা (Md. Sohel Rana)';

    const approvedCert: OfficialCertificate = {
      ...cert,
      status: 'approved',
      approvedBy,
      approvedAt,
    };

    setCertificates(certificates.map((c) => (c.id === certificateId ? approvedCert : c)));

    try {
      await fetch('/api/certificates/approve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getActiveAuthToken() || ''}`,
        },
        body: JSON.stringify({ certificateId }),
      });
    } catch {
      // Local state is already updated
    }

    addAudit(
      'Approve Certificate',
      'settings',
      `প্রধান শিক্ষক (${approvedBy}) কর্তৃক প্রত্যয়নপত্র পর্যালোচনাপূর্বক অনুমোদিত হয়েছে (স্মারক: ${cert.serialNo}, শিক্ষার্থী: ${cert.studentNameBangla}) | স্ট্যাটাস: Approved | তারিখ: ${approvedAt.split('T')[0]}`
    );
    return {
      success: true,
      message:
        language === 'bn'
          ? 'প্রধান শিক্ষক কর্তৃক প্রত্যয়নপত্র সফলভাবে অনুমোদিত হয়েছে।'
          : 'Certificate approved by Headteacher successfully.',
    };
  };

  const deleteCertificate = async (certificateId: string) => {
    const cert = certificates.find((c) => c.id === certificateId);
    if (!cert) return { success: false, message: language === 'bn' ? 'সনদ পাওয়া যায়নি।' : 'Certificate not found.' };

    setCertificates(certificates.filter((c) => c.id !== certificateId));

    try {
      await fetch(`/api/certificates/${certificateId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${getActiveAuthToken() || ''}`,
        },
      });
    } catch {
      // Local state updated
    }

    addAudit('Delete Certificate', 'settings', `প্রত্যয়নপত্র মুছে ফেলা হয়েছে (স্মারক: ${cert.serialNo}, শিক্ষার্থী: ${cert.studentNameBangla})`);
    return {
      success: true,
      message: language === 'bn' ? 'প্রত্যয়নপত্র সফলভাবে মুছে ফেলা হয়েছে।' : 'Certificate deleted successfully.',
    };
  };

  const generateClass5CertificatesBatch = async () => {
    const class5Students = students.filter((s) => s.classId === 'class_5');
    if (class5Students.length === 0) {
      return {
        success: false,
        count: 0,
        message: language === 'bn' ? 'পঞ্চম শ্রেণিতে কোনো শিক্ষার্থী নিবন্ধিত পাওয়া যায়নি।' : 'No enrolled students found in Class Five.',
      };
    }

    const year = new Date().getFullYear();
    const newDrafts: OfficialCertificate[] = [];

    class5Students.forEach((std) => {
      const existing = certificates.find(
        (c) => c.studentId === std.id && c.type === 'class_five_six_transfer' && c.session === (std.session || `${year}`)
      );
      if (!existing) {
        const serialNum = (certificates.length + newDrafts.length + 1).toString().padStart(3, '0');
        const serialNo = `CCS-C5-${year}-${serialNum}`;
        newDrafts.push({
          id: `cert-c5-${std.id}-${Date.now()}`,
          serialNo,
          type: 'class_five_six_transfer',
          studentId: std.id,
          gender: std.gender,
          studentNameBangla: std.nameBangla,
          studentNameEnglish: std.nameEnglish || '',
          fatherNameBangla: std.fatherNameBangla || std.fatherName,
          fatherNameEnglish: std.fatherNameEnglish || '',
          motherNameBangla: std.motherNameBangla || std.motherName,
          motherNameEnglish: std.motherNameEnglish || '',
          dob: std.dob,
          birthRegNo: std.birthRegNo || '',
          rollNo: std.rollNo,
          classId: 'class_5',
          section: std.section || 'A',
          session: std.session || `${year}`,
          passingYear: `${year}`,
          gpa: 5.0,
          grade: 'A+',
          conduct: 'অত্যন্ত উত্তম',
          issueDate: new Date().toISOString().split('T')[0],
          headteacherName: 'মোঃ সোহেল রানা',
          headteacherDesignation: 'প্রধান শিক্ষক',
          status: 'draft',
          purpose: 'উচ্চতর শ্রেণিতে ভর্তির প্রত্যয়ন ও প্রশংসাপত্র',
        });
      }
    });

    if (newDrafts.length > 0) {
      setCertificates([...newDrafts, ...certificates]);
    }

    addAudit('Class 5 Batch Certificates', 'settings', `${newDrafts.length} টি পঞ্চম শ্রেণির প্রত্যয়নপত্র ব্যাচ ড্রাফট তৈরি করা হয়েছে।`);
    return {
      success: true,
      count: newDrafts.length,
      message:
        language === 'bn'
          ? `${newDrafts.length} টি পঞ্চম শ্রেণির প্রশংসাপত্র ও প্রত্যয়নপত্রের খসড়া তৈরি করা হয়েছে। প্রধান শিক্ষক অনুমোদন দিলে প্রিন্ট করা যাবে।`
          : `Generated ${newDrafts.length} Class Five testimonial & certificate drafts. They can be printed once approved by the Headteacher.`,
    };
  };

  const approveFeeWaiver = async (waiver: Omit<FeeWaiver, 'id' | 'approvedAt' | 'approvedBy'>) => {
    const newWaiver: FeeWaiver = {
      ...waiver,
      id: `waiver-${Date.now()}`,
      approvedBy: 'Md. Sohel Rana',
      approvedAt: new Date().toISOString(),
      status: 'active',
    };
    setFeeWaivers([newWaiver, ...feeWaivers]);

    try {
      await fetch('/api/fees/waiver/approve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getActiveAuthToken() || ''}`,
        },
        body: JSON.stringify(newWaiver),
      });
    } catch {
      // Local state is already updated
    }

    addAudit('Fee Waiver Approved', 'fees', `${waiver.studentName}-এর জন্য বিশেষ ফি মওকুফ অনুমোদিত।`);
    return {
      success: true,
      message: language === 'bn' ? 'ফি মওকুফ সফলভাবে অনুমোদিত হয়েছে।' : 'Fee waiver approved successfully.',
    };
  };

  const verifyExamFeeEligibility = async (studentId: string, examId: string) => {
    // 1. Check if waiver exists
    const waiver = feeWaivers.find(
      (w) => w.studentId === studentId && (w.examId === examId || !w.examId) && w.status === 'active'
    );
    if (waiver) {
      return {
        eligible: true,
        reason:
          language === 'bn'
            ? `প্রধান শিক্ষক কর্তৃক বিশেষ ফি মওকুফ অনুমোদিত (${waiver.reason})।`
            : `Special fee waiver approved by Headteacher (${waiver.reason}).`,
        isWaiver: true,
      };
    }

    // 2. Check if exam fee is paid in fee receipts
    const receipt = feeReceipts.find(
      (r) =>
        r.studentId === studentId &&
        (r.feeType === 'examination' || r.feeCategoryNames.some((c) => c.includes('পরীক্ষা') || c.toLowerCase().includes('exam'))) &&
        !r.isReversed
    );

    if (receipt) {
      return {
        eligible: true,
        reason:
          language === 'bn'
            ? `পরীক্ষার ফি পরিশোধিত (রসিদ নং: ${receipt.receiptNo})।`
            : `Exam fee paid (Receipt No: ${receipt.receiptNo}).`,
        isWaiver: false,
      };
    }

    return {
      eligible: false,
      reason:
        language === 'bn'
          ? 'পরীক্ষার ফি বকেয়া রয়েছে অথবা ফি মওকুফ অনুমোদন করা হয়নি। ফি পরিশোধ সাপেক্ষে প্রবেশপত্র আনলক হবে।'
          : 'Exam fee is due or fee waiver has not been approved. Admit card unlocks upon fee payment.',
      isWaiver: false,
    };
  };

  const autoGenerateClassRoutine = (classId: string, section: string) => {
    const classSubjects = subjects.filter((s) => s.classId === classId);
    if (classSubjects.length === 0) {
      return {
        success: false,
        generatedCount: 0,
        conflictReport: null,
        message: language === 'bn' ? 'এই শ্রেণির কোনো বিষয় কনফিগার করা নেই।' : 'No subjects configured for this class.',
      };
    }

    const days: Array<'Saturday' | 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday'> = [
      'Saturday',
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
    ];

    const periodTimings = [
      { period: 1, startTime: '08:30', endTime: '09:15' },
      { period: 2, startTime: '09:15', endTime: '10:00' },
      { period: 3, startTime: '10:00', endTime: '10:45' },
      { period: 4, startTime: '11:15', endTime: '12:00' },
      { period: 5, startTime: '12:00', endTime: '12:45' },
      { period: 6, startTime: '12:45', endTime: '01:30' },
    ];

    const conflicts: any[] = [];
    const generated: ClassRoutineItem[] = [];
    const existingOtherClassRoutines = classRoutines.filter((r) => !(r.classId === classId && r.section === section));

    let subjectIdx = 0;
    days.forEach((day) => {
      periodTimings.forEach((timing) => {
        const sub = classSubjects[subjectIdx % classSubjects.length];
        subjectIdx++;

        const assignedTeacher = teachers.find(
          (t) =>
            t.assignedClasses?.some((ac) => ac.classId === classId && ac.subject.toLowerCase() === sub.nameEnglish.toLowerCase()) ||
            t.subjectsTaught?.some((st) => st.toLowerCase().includes(sub.nameEnglish.toLowerCase()))
        ) || teachers[subjectIdx % teachers.length];

        const roomNo = `Room-${classId.replace('class_', '') || '101'}`;

        const teacherOverlap = existingOtherClassRoutines.find(
          (r) => r.dayOfWeek === day && r.period === timing.period && r.teacherId === assignedTeacher.id
        );

        if (teacherOverlap) {
          conflicts.push({
            day,
            period: timing.period,
            teacherName: language === 'bn' ? assignedTeacher.nameBangla : (assignedTeacher.nameEnglish || assignedTeacher.nameBangla),
            otherClass: teacherOverlap.classId,
            message: language === 'bn'
              ? `${assignedTeacher.nameBangla} শিক্ষক ${day} দিন ${timing.period} পিরিয়ডে অন্য শ্রেণিতে নির্ধারিত রয়েছেন।`
              : `${assignedTeacher.nameEnglish || assignedTeacher.nameBangla} is already assigned to another class on ${day} period ${timing.period}.`,
          });
        }

        generated.push({
          id: `cr-${classId}-${section}-${day}-${timing.period}`,
          classId,
          section,
          dayOfWeek: day,
          period: timing.period,
          startTime: timing.startTime,
          endTime: timing.endTime,
          subjectId: sub.id,
          subjectName: sub.nameBangla,
          teacherId: assignedTeacher.id,
          teacherName: assignedTeacher.nameBangla,
          roomNo,
        });
      });
    });

    setClassRoutines([...existingOtherClassRoutines, ...generated]);
    addAudit('Auto Class Routine', 'routine', `Auto-generated weekly routine for ${classId} (${section}).`);

    return {
      success: true,
      generatedCount: generated.length,
      conflictReport: conflicts.length > 0 ? { hasConflicts: true, conflicts } : { hasConflicts: false, conflicts: [] },
      message: language === 'bn'
        ? `${generated.length} টি পিরিয়ডের স্বয়ংক্রিয় রুটিন তৈরি করা হয়েছে। ${conflicts.length > 0 ? `(${conflicts.length} টি সম্ভাব্য শিক্ষক সংঘর্ষ চিহ্নিত)` : ''}`
        : `Auto-generated routine for ${generated.length} periods. ${conflicts.length > 0 ? `(${conflicts.length} potential teacher conflict(s) detected)` : ''}`,
    };
  };

  const updateTabulationPrivacy = (examId: string, classId: string, settings: Partial<TabulationPrivacySettings>) => {
    const key = `${examId}_${classId}`;
    const updated = {
      ...(tabulationSettings[key] || {
        examId,
        classId,
        isPublishedToPublic: false,
        allowGuardianViewAnonymized: true,
        assignedRollsCompleted: false,
        updatedAt: new Date().toISOString(),
      }),
      ...settings,
      updatedAt: new Date().toISOString(),
    };
    setTabulationSettings({ ...tabulationSettings, [key]: updated });
  };

  const assignMeritRollsForClass = (examId: string, classId: string, session: string) => {
    const classResults = results.filter((r) => r.examId === examId && r.classId === classId && r.session === session);
    if (classResults.length === 0) {
      return {
        success: false,
        updatedCount: 0,
        message: language === 'bn' ? 'এই শ্রেণির কোনো ফলাফল পাওয়া যায়নি।' : 'No results found for this class.',
      };
    }

    const sorted = [...classResults].sort((a, b) => {
      if (b.totalMarks !== a.totalMarks) return b.totalMarks - a.totalMarks;
      return b.gpa - a.gpa;
    });

    const studentUpdates: Record<string, number> = {};
    sorted.forEach((res, index) => {
      studentUpdates[res.studentId] = index + 1;
    });

    setStudents(
      students.map((s) => {
        if (studentUpdates[s.id] !== undefined) {
          const oldRoll = s.rollNo;
          const newRoll = studentUpdates[s.id];
          return {
            ...s,
            rollNo: newRoll,
            previousRolls: {
              ...(s.previousRolls || {}),
              [session]: oldRoll,
            },
          };
        }
        return s;
      })
    );

    setResults(
      results.map((r) => {
        if (r.examId === examId && r.classId === classId && studentUpdates[r.studentId] !== undefined) {
          return {
            ...r,
            meritPosition: studentUpdates[r.studentId],
          };
        }
        return r;
      })
    );

    updateTabulationPrivacy(examId, classId, { assignedRollsCompleted: true });
    addAudit('Assign Merit Rolls', 'examination', `Assigned new merit roll numbers for ${classId}.`);

    return {
      success: true,
      updatedCount: sorted.length,
      message: language === 'bn'
        ? `${sorted.length} জন শিক্ষার্থীর মেধানুযায়ী নতুন রোল নম্বর সফলভাবে নির্ধারণ করা হয়েছে।`
        : `New merit-based roll numbers successfully assigned for ${sorted.length} student(s).`,
    };
  };

  // ---------------- HAND NOTES & NCTB ACTIONS ----------------
  const generateChapterHandNote = async (params: {
    classId: string;
    classNameBangla: string;
    classNameEnglish: string;
    subjectId: string;
    subjectNameBangla: string;
    subjectNameEnglish: string;
    academicYear: string;
    textbookTitle: string;
    textbookEdition: string;
    chapterNo: number;
    chapterTitleBangla: string;
    chapterTitleEnglish: string;
    noteLanguage: 'bangla' | 'english' | 'both';
    customPrompt?: string;
    supplementaryText?: string;
  }) => {
    try {
      const res = await fetch('/api/hand-notes/generate-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'হ্যান্ডনোট তৈরিতে সমস্যা হয়েছে।' };
      }
      return { success: true, generatedNote: data.generatedNote, message: data.message };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
    }
  };

  const saveChapterHandNote = async (
    note: Partial<ChapterHandNote> & { allowOverwrite?: boolean; isNewVersion?: boolean }
  ) => {
    try {
      const res = await fetch('/api/hand-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(note),
      });
      const data = await res.json();

      if (res.status === 409) {
        return {
          success: false,
          duplicate: true,
          existingNote: data.existingNote,
          message: data.message || 'এই অধ্যায়ের জন্য ইতিমধ্যে একটি হ্যান্ডনোট বিদ্যমান।',
        };
      }

      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'হ্যান্ডনোট সংরক্ষণে সমস্যা হয়েছে।' };
      }

      setChapterHandNotes((prev) => {
        const others = prev.filter((n) => n.id !== data.note.id);
        return [data.note, ...others];
      });

      addAudit(
        'Save Hand Note',
        'routine',
        `হ্যান্ডনোট সংরক্ষিত: ${data.note.classNameBangla} - ${data.note.subjectNameBangla} (অধ্যায় ${data.note.chapterNo})`
      );

      return { success: true, note: data.note, message: data.message };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
    }
  };

  const updateChapterHandNote = async (id: string, updates: Partial<ChapterHandNote>) => {
    try {
      const res = await fetch(`/api/hand-notes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'আপডেট ব্যর্থ হয়েছে।' };
      }

      setChapterHandNotes((prev) => prev.map((n) => (n.id === id ? data.note : n)));
      return { success: true, note: data.note, message: data.message };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
    }
  };

  const updateHandNoteWorkflowStatus = async (
    id: string,
    action: 'submit' | 'approve' | 'reject' | 'publish',
    options?: { rejectionReason?: string; reviewerName?: string; reviewerId?: string }
  ) => {
    try {
      const reviewerName =
        options?.reviewerName ||
        (currentRole === 'headteacher'
          ? `${headteacherProfile?.nameBangla || 'মোঃ সোহেল রানা'} (প্রধান শিক্ষক)`
          : currentRole === 'admin'
          ? `${currentUser?.name || 'অ্যাডমিন'} (অ্যাডমিন)`
          : 'পর্যালোচক');
      const reviewerId = options?.reviewerId || currentUser?.userId || 'ht-sohel-rana';

      const res = await fetch(`/api/hand-notes/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          reviewerName,
          reviewerId,
          rejectionReason: options?.rejectionReason,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'স্ট্যাটাস আপডেট ব্যর্থ হয়েছে।' };
      }

      setChapterHandNotes((prev) => prev.map((n) => (n.id === id ? data.note : n)));
      addAudit(
        'Hand Note Status Update',
        'routine',
        `হ্যান্ডনোট স্ট্যাটাস: ${action.toUpperCase()} - ${data.note.classNameBangla} ${data.note.subjectNameBangla}`
      );
      return { success: true, note: data.note, message: data.message };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
    }
  };

  const uploadTeachingMaterialFile = async (data: {
    classId: string;
    className: string;
    subjectId: string;
    subjectName: string;
    chapterNo: number;
    chapterTitle: string;
    materialType: 'pdf' | 'jpg' | 'jpeg' | 'png' | 'doc' | 'docx';
    fileName: string;
    fileExtension?: string;
    fileSize: number;
    mimeType: string;
    base64Data: string;
    notes?: string;
  }) => {
    try {
      const res = await fetch('/api/teaching-materials/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          uploaderId: currentUser?.userId || 'usr-1',
          uploaderName: currentUser?.name || 'শিক্ষক',
          uploaderRole: currentRole,
        }),
      });
      const respData = await res.json();
      if (!res.ok || !respData.success) {
        return { success: false, message: respData.error || 'উপকরণ আপলোড ব্যর্থ হয়েছে।' };
      }

      setTeachingMaterials((prev) => [respData.material, ...prev]);
      addAudit(
        'Upload Teaching Material',
        'routine',
        `শিক্ষা উপকরণ আপলোড: ${data.fileName} (${data.className} - ${data.subjectName})`
      );
      return { success: true, material: respData.material, message: respData.message };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
    }
  };

  const deleteTeachingMaterialFile = async (id: string) => {
    try {
      const res = await fetch(`/api/teaching-materials/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'ডিলিট ব্যর্থ হয়েছে।' };
      }
      setTeachingMaterials((prev) => prev.filter((m) => m.id !== id));
      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
    }
  };

  const updateNctbTextbookEdition = async (id: string, updates: Partial<NctbTextbook>) => {
    try {
      const res = await fetch(`/api/nctb-textbooks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'পাঠ্যবই আপডেট ব্যর্থ হয়েছে।' };
      }
      setNctbTextbooks((prev) => prev.map((b) => (b.id === id ? data.textbook : b)));
      addAudit('Update NCTB Edition', 'settings', `পাঠ্যবই সংস্করণ আপডেট: ${data.textbook.bookTitleBangla}`);
      return { success: true, textbook: data.textbook, message: data.message };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
    }
  };

  const addNctbTextbookRecord = async (book: Partial<NctbTextbook>) => {
    try {
      const res = await fetch('/api/nctb-textbooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(book),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'পাঠ্যবই যোগ ব্যর্থ হয়েছে।' };
      }
      setNctbTextbooks((prev) => [...prev, data.textbook]);
      return { success: true, textbook: data.textbook, message: data.message };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
    }
  };

  const trackHandNoteActivity = async (id: string, type: 'view' | 'download') => {
    try {
      await fetch(`/api/hand-notes/${id}/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      setChapterHandNotes((prev) =>
        prev.map((n) => {
          if (n.id === id) {
            return {
              ...n,
              viewsCount: type === 'view' ? (n.viewsCount || 0) + 1 : n.viewsCount,
              downloadCount: type === 'download' ? (n.downloadCount || 0) + 1 : n.downloadCount,
            };
          }
          return n;
        })
      );
    } catch {
      // ignore
    }
  };


  // Computed, de-duplicated, mutually exclusive active status counts & filtered lists
  const activeStudentsList = React.useMemo(
    () =>
      students.filter(
        (s) => resolveStudentAccountStatus(s, accountStatuses, deletedAccounts) === 'active'
      ),
    [students, accountStatuses, deletedAccounts]
  );

  const activeTeachersList = React.useMemo(
    () =>
      mergeUniqueTeachers(teachers, teacherAccounts).filter(
        (t) => resolveTeacherAccountStatus(t, accountStatuses, deletedAccounts, teacherAccounts) === 'active'
      ),
    [teachers, teacherAccounts, accountStatuses, deletedAccounts]
  );

  const activeStatusSummary = React.useMemo(() => {
    const computed = computeActiveStatusSummary({
      students,
      teachers,
      teacherAccounts,
      staffMembers,
      guardianAccounts: guardianAccountsList,
      guardianProfiles,
      pendingRegistrations,
      accountStatuses,
      deletedAccounts,
      adminAccount: adminAccountInfo
        ? { userId: adminAccountInfo.userId, mobile: adminAccountInfo.mobile }
        : { userId: 'admin-01792997726', mobile: '01792997726' },
      headteacherAccount: headteacherProfile
        ? {
            mobile: headteacherProfile.mobile,
            name: headteacherProfile.nameEnglish || headteacherProfile.nameBangla,
          }
        : { mobile: '01324221733', name: 'Md. Sohel Rana' },
    });
    if (serverAccountSummary && guardianAccountsList.length === 0 && guardianProfiles.length === 0) {
      return {
        ...computed,
        activeGuardians: Math.max(computed.activeGuardians, serverAccountSummary.activeGuardians),
        activeAdmin: serverAccountSummary.activeAdmin ?? computed.activeAdmin,
        activeHeadteacher: serverAccountSummary.activeHeadteacher ?? computed.activeHeadteacher,
      };
    }
    return computed;
  }, [
    students,
    teachers,
    teacherAccounts,
    staffMembers,
    guardianAccountsList,
    guardianProfiles,
    pendingRegistrations,
    accountStatuses,
    deletedAccounts,
    adminAccountInfo,
    headteacherProfile,
    serverAccountSummary,
  ]);

  return (
    <SchoolContext.Provider
      value={{
        schoolInfo,
        updateSchoolProfile,
        resetSchoolProfileToOfficial,
        classes: INITIAL_CLASSES,
        sections: INITIAL_SECTIONS,
        language,
        setLanguage,
        currentRole,
        lastAuthTransition,
        viewMode,
        setViewMode,
        activeStudentId,
        setActiveStudentId,
        activeTeacherId,
        setActiveTeacherId,

        students,
        teachers,
        subjects,
        exams,
        results,
        studentAttendance,
        teacherAttendance,
        feeReceipts,
        salaryPayments,
        schedule,
        notices,
        auditLogs,
        admissionApplications,
        classRoutines,
        examRoutines,
        examRoutineConfigs,
        routineAuditLogs,
        financeTransactions,

        certificates,
        feeWaivers,
        tabulationSettings,
        guardianUser,
        setGuardianUser,
        backupSessionToken,
        setBackupSessionToken,

        saveCertificateDraft,
        approveCertificate,
        deleteCertificate,
        generateClass5CertificatesBatch,
        approveFeeWaiver,
        verifyExamFeeEligibility,
        autoGenerateClassRoutine,
        updateTabulationPrivacy,
        assignMeritRollsForClass,

        addStudent,
        updateStudent,
        deleteStudent,
        saveAdmissionApplication,
        updateAdmissionApplication,
        approveAdmissionApplication,
        addTeacher,
        updateTeacher,
        toggleTeacherStatus,
        deleteTeacher,
        deleteStaffMember,
        saveStudentAttendance,
        teacherCheckIn,
        teacherCheckOut,
        markTeacherStatus,
        staffCheckIn,
        staffCheckOut,
        markStaffStatus,
        saveStudentResult,
        bulkSaveResults,
        saveSubjectMarksForClass,
        saveSingleStudentSubjectMarks,
        addSubject,
        updateSubject,
        deleteSubject,
        assignSubjectsToClass,
        updateSubjectFullMarks,
        academicYears,
        selectedAcademicYear,
        setSelectedAcademicYear,
        classSubjectExamConfigs,
        getSubjectsForClassAndExam,
        bulkSaveClassSubjects,
        copySubjectsFromClass,
        copyForwardAcademicYear,
        subjectChangeHistory,
        fetchSubjectChangeHistory,
        notificationSettings,
        updateNotificationSettings,
        promoteStudents,
        collectFee,
        verifyFeeReceipt,
        reverseFeeReceipt,
        deleteFeeReceipt,
        restoreFeeReceipt,
        bulkDeleteFeeReceipts,
        disburseSalary,
        addClassRoutineItem,
        removeClassRoutineItem,
        addExamRoutineItem,
        removeExamRoutineItem,
        saveExamRoutineBatch,
        updateExamRoutineItem,
        refreshExamRoutineConfigs,
        findClassRoutineConfig,
        saveExamRoutineConfig,
        transitionExamRoutineWorkflow,
        publishExamRoutineConfig,
        controlClassExamStatus,
        applySpecialSubjectExamChange,
        deleteExamRoutineConfig,
        addFinanceTransaction,
        publishNotice,
        editNotice,
        deleteNotice,
        reviewNoticeApproval,
        markNoticeAsRead,
        isNoticeRead,
        noticeReadMap,
        authorizedNotices,
        boardNotices,
        unreadNoticesCount,
        unreadLeaveNotificationsCount,
        authorizeNoticeDirective,
        updateSchedule,
        resetScheduleToOfficial,
        customLogoUrl,
        setCustomLogoUrl,
        uploadSchoolLogo,
        resetSchoolLogo,
        dashboardImages,
        uploadDashboardImage,
        removeDashboardImage,
        refreshSchoolBranding,
        getScreenState,
        setScreenState,
        currentUser,
        isAuthenticated,
        isAuthChecking,
        authSessionNotice,
        clearAuthSessionNotice,
        loginUser,
        logoutUser,
        refreshCurrentUserSession,
        teacherAccounts,
        toggleTeacherAccountStatus,
        exportBackupJson,
        importBackupJson,
        resetToDefaultData,
        performFinancialReset,

        // Headteacher Profile, Photo & Digital Signature Management
        headteacherProfile,
        refreshHeadteacherProfile,
        updateHeadteacherProfileDirect,
        uploadHeadteacherPhoto,
        deleteHeadteacherPhoto,
        uploadHeadteacherSignature,
        deleteHeadteacherSignature,

        // Profile Management & Document Vault
        staffMembers,
        guardianProfiles,
        managedDocuments,
        pendingProfileSubmissions,
        profileNotifications,
        pendingRegistrations,
        registerAccount,
        approveRegistration,
        rejectRegistration,
        leaveApplications,
        addLeaveApplication,
        reviewLeaveApplication,
        refreshLeaveAndNotifications,
        guardianLinkRequests,
        submitGuardianLinkRequest,
        reviewGuardianLinkRequest,
        refreshGuardianLinkRequests,
        submitAdmissionApplicationApi,
        editAdmissionApplicationApi,
        reviewAdmissionApplicationControl,
        fetchDailyAbsenceReport,
        fetchDailyAttendanceReports,
        fetchMonthlyAbsenceReport,
        submitProfileEdit,
        approveProfileSubmission,
        rejectProfileSubmission,
        requestProfileCorrection,
        uploadManagedDocument,
        approveDocument,
        rejectDocument,
        requestDocumentCorrection,
        deleteManagedDocument,
        markNotificationRead,
        markAllNotificationsRead,
        updateStaffMember,
        updateGuardianProfile,

        // Advanced Attendance & Geofencing
        campusConfig,
        updateCampusConfig,
        autoAbsenceLogs,
        attendanceSyncMeta,
        refreshAttendanceRecords,
        runAutoAbsenceScheduleNow,
        correctAttendanceRecord,
        assignStudentGroup,
        bulkAssignStudentGroup,

        // Automatic Hand Note Generator & NCTB Integration
        nctbTextbooks,
        teachingMaterials,
        chapterHandNotes,
        generateChapterHandNote,
        saveChapterHandNote,
        updateChapterHandNote,
        updateHandNoteWorkflowStatus,
        uploadTeachingMaterialFile,
        deleteTeachingMaterialFile,
        updateNctbTextbookEdition,
        addNctbTextbookRecord,
        trackHandNoteActivity,

        // Exam Schedule, Result Publication & Academic Government Holidays
        academicHolidays,
        holidayDocuments,
        weeklyHolidayPolicy,
        addAcademicHoliday,
        updateAcademicHoliday,
        deleteAcademicHoliday,
        importOfficialHolidays,
        uploadHolidayDocument,
        deleteHolidayDocument,
        updateWeeklyHolidayPolicy,
        addExamSchedule,
        updateExamSchedule,
        publishExamResultsSchedule,
        cancelExamSchedule,
        isDateHolidayOrOff,

        // Photos
        studentPhotos,
        teacherPhotos,
        uploadStudentPhoto,
        deleteStudentPhoto: deleteStudentPhotoAction,
        uploadTeacherPhoto,
        deleteTeacherPhoto: deleteTeacherPhotoAction,

        // Student Profile Documents
        studentDocuments,
        getStudentDocuments,
        saveStudentDocument,
        deleteStudentDocument: deleteStudentDocumentAction,
        verifyStudentDocument: verifyStudentDocumentAction,

        // Account Status & Archival
        accountStatuses,
        deletedAccounts,
        activeStatusSummary,
        activeStudentsList,
        activeTeachersList,
        guardianAccountsList,
        adminAccountInfo,
        serverDashboardSummary,
        refreshDashboardSummary,
        updateAccountStatus,
        deleteAccountArchival,
        deleteAssistantTeacherAccount,
        deleteAllAssistantTeachers,
        requestAssistantDeletionOtp,

        // Notifications
        inAppNotifications,
        markInAppNotificationRead,
        markAllInAppNotificationsRead,

        // Staff & QR Attendance
        staffAttendance,
        scanQRAttendance,
        verifyQRProfile,
        getUserQRData,
        regenerateUserQR,
        batchGetQRTokens,

        t,
        pickLang,
        formatDateLoc,
        formatNumLoc,
        formatMoneyLoc,
      }}
    >
      {children}
    </SchoolContext.Provider>
  );
};

export const useSchool = () => {
  const context = useContext(SchoolContext);
  if (!context) {
    throw new Error('useSchool must be used within a SchoolProvider');
  }
  return context;
};
