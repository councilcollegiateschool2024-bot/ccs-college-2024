import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  UserRole,
  Language,
  Student,
  Teacher,
  StudentAttendanceRecord,
  TeacherAttendanceRecord,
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
  DocumentCategory,
  DocumentApprovalStatus,
  AttendanceStatus,
  FaceIdentityEnrollment,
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
} from '../types';
import { INITIAL_NCTB_TEXTBOOKS } from '../data/nctbTextbooksData';
import { OFFICIAL_2026_GAZETTE_HOLIDAYS, DEFAULT_WEEKLY_HOLIDAY_POLICY } from '../data/holidayData';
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
import { translations } from '../data/translations';
import {
  saveStudentPhoto,
  getStudentPhoto,
  deleteStudentPhoto,
} from '../utils/idbStorage';

interface SchoolContextType {
  schoolInfo: SchoolProfile;
  updateSchoolProfile: (updates: Partial<SchoolProfile>) => { success: boolean; message: string };
  resetSchoolProfileToOfficial: () => void;
  classes: typeof INITIAL_CLASSES;
  sections: typeof INITIAL_SECTIONS;
  language: Language;
  setLanguage: (lang: Language) => void;
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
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
  financeTransactions: SchoolFinanceTransaction[];

  // Actions
  addStudent: (student: Omit<Student, 'id'>) => { success: boolean; message: string; id?: string };
  updateStudent: (id: string, student: Partial<Student>) => void;
  deleteStudent: (id: string, reason: string) => { success: boolean; message: string };
  saveAdmissionApplication: (app: Omit<AdmissionApplication, 'id' | 'applicationId' | 'submittedAt'>) => AdmissionApplication;
  updateAdmissionApplication: (id: string, updates: Partial<AdmissionApplication>) => void;
  approveAdmissionApplication: (appId: string, classId: string, section: string, rollNo: number) => { success: boolean; message: string; studentId?: string };
  addTeacher: (teacher: Omit<Teacher, 'id' | 'employeeId'>) => { success: boolean; message: string };
  updateTeacher: (id: string, updates: Partial<Teacher>) => { success: boolean; message: string };
  toggleTeacherStatus: (id: string, disable: boolean) => { success: boolean; message: string };
  deleteTeacher: (id: string) => { success: boolean; message: string };
  saveStudentAttendance: (
    date: string,
    classId: string,
    section: string,
    records: Array<{ studentId: string; rollNo: number; status: AttendanceStatus; timeIn?: string; remarks?: string }>,
    auditReason?: string
  ) => void;
  teacherCheckIn: (teacherId: string, customTime?: string) => void;
  teacherCheckOut: (teacherId: string, customTime?: string) => void;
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
  promoteStudents: (
    sourceClassId: string,
    targetClassId: string,
    items: Array<{ studentId: string; action: 'promote' | 'repeat' | 'transfer'; newRoll: number }>
  ) => void;
  collectFee: (receipt: Omit<FeeReceipt, 'id' | 'receiptNo'>) => FeeReceipt;
  verifyFeeReceipt: (receiptId: string) => { success: boolean; message: string };
  reverseFeeReceipt: (receiptId: string, reason: string) => void;
  disburseSalary: (payment: Omit<TeacherSalaryPayment, 'id' | 'voucherNo'>) => TeacherSalaryPayment;
  addClassRoutineItem: (item: Omit<ClassRoutineItem, 'id'>) => { success: boolean; message: string };
  removeClassRoutineItem: (id: string) => void;
  addExamRoutineItem: (item: Omit<ExamRoutineItem, 'id'>) => { success: boolean; message: string };
  removeExamRoutineItem: (id: string) => void;
  addFinanceTransaction: (tx: Omit<SchoolFinanceTransaction, 'id' | 'voucherNo'>) => SchoolFinanceTransaction;
  publishNotice: (notice: Omit<Notice, 'id'>) => void;
  updateSchedule: (newSchedule: Partial<SchoolSchedule>) => { success: boolean; message: string };
  resetScheduleToOfficial: () => void;
  customLogoUrl: string | null;
  setCustomLogoUrl: (url: string | null) => void;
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
  loginUser: (user: AuthUser, token?: string) => void;
  logoutUser: () => Promise<void>;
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
  generateClass5CertificatesBatch: () => Promise<{ success: boolean; count: number; message: string }>;
  approveFeeWaiver: (waiver: Omit<FeeWaiver, 'id' | 'approvedAt' | 'approvedBy'>) => Promise<{ success: boolean; message: string }>;
  verifyExamFeeEligibility: (studentId: string, examId: string) => Promise<{ eligible: boolean; reason: string; isWaiver: boolean }>;
  autoGenerateClassRoutine: (classId: string, section: string) => { success: boolean; generatedCount: number; conflictReport: any; message: string };
  updateTabulationPrivacy: (examId: string, classId: string, settings: Partial<TabulationPrivacySettings>) => void;
  assignMeritRollsForClass: (examId: string, classId: string, session: string) => { success: boolean; updatedCount: number; message: string };
  exportBackupJson: () => string;
  importBackupJson: (jsonStr: string) => boolean;
  resetToDefaultData: () => void;

  // Profile Management, Document Vault & Headteacher Approval Workflow
  staffMembers: StaffMember[];
  guardianProfiles: GuardianProfile[];
  managedDocuments: ManagedDocument[];
  pendingProfileSubmissions: PendingProfileSubmission[];
  profileNotifications: ProfileNotification[];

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

  markNotificationRead: (notifId: string) => void;
  markAllNotificationsRead: (role?: UserRole) => void;

  updateStaffMember: (id: string, updates: Partial<StaffMember>) => { success: boolean; message: string };
  updateGuardianProfile: (id: string, updates: Partial<GuardianProfile>) => { success: boolean; message: string };

  // Advanced Attendance, Face Biometrics & Geofencing
  faceEnrollments: FaceIdentityEnrollment[];
  enrollFaceIdentity: (enrollment: Omit<FaceIdentityEnrollment, 'id' | 'registeredAt'>) => Promise<{ success: boolean; message: string }>;
  deleteFaceIdentity: (personId: string) => Promise<{ success: boolean; message: string }>;
  campusConfig: CampusLocationConfig;
  updateCampusConfig: (updates: Partial<CampusLocationConfig>) => Promise<{ success: boolean; message: string }>;
  autoAbsenceLogs: AutoAbsenceLog[];
  runAutoAbsenceScheduleNow: (force?: boolean) => Promise<{ success: boolean; message: string; markedAbsent?: number; markedLeave?: number }>;
  correctAttendanceRecord: (recordId: string, isTeacher: boolean, newStatus: AttendanceStatus, reason: string) => Promise<{ success: boolean; message: string }>;
  assignStudentGroup: (studentId: string, group: 'Group A' | 'Group B') => void;
  bulkAssignStudentGroup: (studentIds: string[], group: 'Group A' | 'Group B') => void;
  recordVerifiedAttendance: (data: {
    personId: string;
    personType: 'student' | 'teacher';
    personName: string;
    classId?: string;
    section?: string;
    group?: 'Group A' | 'Group B' | null;
    rollNo?: number;
    deviceCoords?: { latitude: number; longitude: number; accuracy: number };
    faceDescriptor?: number[];
    overrideByHeadteacher?: boolean;
    overrideReason?: string;
    remarks?: string;
  }) => Promise<{ success: boolean; message: string; status?: AttendanceStatus; record?: any }>;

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

  isDateHolidayOrOff: (dateStr: string) => { isOff: boolean; isWeeklyHoliday: boolean; isAcademicHoliday: boolean; holidayTitle?: string; holidayCategory?: string };

  t: (key: keyof typeof translations.bn) => string;
}

const SchoolContext = createContext<SchoolContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'ccs_school_management_state_v2';

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>('bn');
  const [currentRole, setCurrentRole] = useState<UserRole>('headteacher');
  const [viewMode, setViewMode] = useState<'android' | 'desktop'>('desktop');
  const [activeStudentId, setActiveStudentId] = useState<string>('s-1');
  const [activeTeacherId, setActiveTeacherId] = useState<string>('t-4');

  // Official Uploaded Logo State
  const [customLogoUrl, setCustomLogoUrlState] = useState<string | null>(() => {
    return localStorage.getItem('ccs_official_school_logo') || '/assets/images/ccs_official_logo.jpg';
  });

  const setCustomLogoUrl = (url: string | null) => {
    if (url) {
      localStorage.setItem('ccs_official_school_logo', url);
    } else {
      localStorage.removeItem('ccs_official_school_logo');
    }
    setCustomLogoUrlState(url);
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
    const saved =
      localStorage.getItem(`${LOCAL_STORAGE_KEY}_school_profile`) ||
      localStorage.getItem('ccs_school_profile') ||
      (legacyData?.schoolInfo ? JSON.stringify(legacyData.schoolInfo) : null);

    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          ...INITIAL_SCHOOL_INFO,
          ...parsed,
          nameBangla: 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ',
          nameEnglish: 'Council Collegiate School and College',
          schoolCode: '491957',
          emisCode: '00702040143',
          divisionBangla: 'রংপুর',
          divisionEnglish: 'Rangpur',
          districtBangla: 'ঠাকুরগাঁও',
          districtEnglish: 'Thakurgaon',
          upazilaBangla: 'রাণীশংকৈল',
          upazilaEnglish: 'Ranishankail',
          clusterBangla: 'কাদিহাট',
          clusterEnglish: 'Kadihat',
          unionWardBangla: '১নং ধর্মগড়',
          unionWardEnglish: 'No. 1 Dharmagarh',
          institutionTypeBangla: 'কিন্ডারগার্টেন',
          institutionTypeEnglish: 'Kindergarten',
          headteacherNameBangla: 'মোঃ সোহেল রানা',
          headteacherNameEnglish: 'Md. Sohel Rana',
          approvedPosts:
            Array.isArray(parsed.approvedPosts) && parsed.approvedPosts.length > 0
              ? parsed.approvedPosts
              : INITIAL_SCHOOL_INFO.approvedPosts,
        };
      } catch {
        return INITIAL_SCHOOL_INFO;
      }
    }
    return INITIAL_SCHOOL_INFO;
  });

  // Database States with fallback to legacy keys so previous user data is preserved
  const [students, setStudents] = useState<Student[]>(() => {
    const saved =
      localStorage.getItem(`${LOCAL_STORAGE_KEY}_students`) ||
      localStorage.getItem('ccs_school_management_state_v1_students') ||
      (legacyData?.students ? JSON.stringify(legacyData.students) : null);
    return saved ? JSON.parse(saved) : INITIAL_STUDENTS;
  });

  const [teachers, setTeachers] = useState<Teacher[]>(() => {
    const saved =
      localStorage.getItem(`${LOCAL_STORAGE_KEY}_teachers`) ||
      localStorage.getItem('ccs_school_management_state_v1_teachers') ||
      (legacyData?.teachers ? JSON.stringify(legacyData.teachers) : null);
    return saved ? JSON.parse(saved) : INITIAL_TEACHERS;
  });

  const [subjects, setSubjects] = useState<SubjectConfig[]>(() => {
    const saved =
      localStorage.getItem(`${LOCAL_STORAGE_KEY}_subjects`) ||
      localStorage.getItem('ccs_school_management_state_v1_subjects') ||
      (legacyData?.subjects ? JSON.stringify(legacyData.subjects) : null);
    return saved ? JSON.parse(saved) : INITIAL_SUBJECTS;
  });

  const [academicYears, setAcademicYears] = useState<string[]>(['2024', '2025', '2026', '2027']);
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>(() => {
    return localStorage.getItem(`${LOCAL_STORAGE_KEY}_selected_academic_year`) || '2026';
  });
  const [subjectChangeHistory, setSubjectChangeHistory] = useState<SubjectChangeHistoryRecord[]>([]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_selected_academic_year`, selectedAcademicYear);
  }, [selectedAcademicYear]);

  const [exams, setExams] = useState<Exam[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_exams`) || localStorage.getItem('ccs_school_management_state_v1_exams');
    return saved ? JSON.parse(saved) : INITIAL_EXAMS;
  });

  const [results, setResults] = useState<StudentResult[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_results`) || localStorage.getItem('ccs_school_management_state_v1_results');
    return saved ? JSON.parse(saved) : INITIAL_RESULTS;
  });

  const [studentAttendance, setStudentAttendance] = useState<StudentAttendanceRecord[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_student_attendance`) || localStorage.getItem('ccs_school_management_state_v1_student_attendance');
    return saved ? JSON.parse(saved) : INITIAL_STUDENT_ATTENDANCE;
  });

  const [teacherAttendance, setTeacherAttendance] = useState<TeacherAttendanceRecord[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_teacher_attendance`) || localStorage.getItem('ccs_school_management_state_v1_teacher_attendance');
    return saved ? JSON.parse(saved) : INITIAL_TEACHER_ATTENDANCE;
  });

  const [feeReceipts, setFeeReceipts] = useState<FeeReceipt[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_fee_receipts`) || localStorage.getItem('ccs_school_management_state_v1_fee_receipts');
    return saved ? JSON.parse(saved) : INITIAL_FEE_RECEIPTS;
  });

  const [salaryPayments, setSalaryPayments] = useState<TeacherSalaryPayment[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_salary_payments`) || localStorage.getItem('ccs_school_management_state_v1_salary_payments');
    return saved ? JSON.parse(saved) : INITIAL_SALARY_PAYMENTS;
  });

  // Schedule State - automatically sanitize and enforce official CCS timings:
  // Open 08:00 AM, Student/Teacher Late 08:10 AM, Student Deadline 08:30 AM, Close 03:00 PM, Friday only holiday, Asia/Dhaka
  const [schedule, setSchedule] = useState<SchoolSchedule>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_schedule`) || localStorage.getItem('ccs_school_management_state_v1_schedule');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // If stale 09:00, 09:15, 08:15 or Saturday holidays exist, sanitize to official schedule
        const isStale =
          parsed.openingTime === '09:00' ||
          parsed.studentLateCutoff === '09:15' ||
          parsed.studentLateCutoff === '08:15' ||
          parsed.closingTime === '16:00' ||
          !parsed.studentAttendanceDeadline ||
          (Array.isArray(parsed.weeklyHolidays) && parsed.weeklyHolidays.includes('Saturday'));

        if (isStale) {
          const sanitized: SchoolSchedule = {
            ...INITIAL_SCHEDULE,
            ...parsed,
            openingTime: '08:00',
            studentLateCutoff: '08:10',
            teacherLateCutoff: '08:10',
            studentAttendanceDeadline: '08:30',
            closingTime: '15:00',
            weeklyHolidays: ['Friday'],
            timeZone: 'Asia/Dhaka',
            updatedBy: 'Md. Sohel Rana (Headteacher)',
          };
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_schedule`, JSON.stringify(sanitized));
          return sanitized;
        }
        return {
          ...INITIAL_SCHEDULE,
          ...parsed,
          studentAttendanceDeadline: parsed.studentAttendanceDeadline || '08:30',
          timeZone: parsed.timeZone || 'Asia/Dhaka',
        };
      } catch {
        return INITIAL_SCHEDULE;
      }
    }
    return INITIAL_SCHEDULE;
  });

  const [notices, setNotices] = useState<Notice[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_notices`);
    return saved ? JSON.parse(saved) : INITIAL_NOTICES;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_audit_logs`);
    return saved ? JSON.parse(saved) : INITIAL_AUDIT_LOGS;
  });

  const [admissionApplications, setAdmissionApplications] = useState<AdmissionApplication[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_admission_applications`);
    return saved ? JSON.parse(saved) : INITIAL_ADMISSION_APPLICATIONS;
  });

  const [classRoutines, setClassRoutines] = useState<ClassRoutineItem[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_class_routines`);
    return saved ? JSON.parse(saved) : INITIAL_CLASS_ROUTINES;
  });

  const [examRoutines, setExamRoutines] = useState<ExamRoutineItem[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_exam_routines`);
    return saved ? JSON.parse(saved) : INITIAL_EXAM_ROUTINES;
  });

  const [financeTransactions, setFinanceTransactions] = useState<SchoolFinanceTransaction[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_finance_transactions`);
    return saved ? JSON.parse(saved) : INITIAL_FINANCE_TRANSACTIONS;
  });

  const [certificates, setCertificates] = useState<OfficialCertificate[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_certificates`);
    return saved ? JSON.parse(saved) : INITIAL_CERTIFICATES;
  });

  const [feeWaivers, setFeeWaivers] = useState<FeeWaiver[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_fee_waivers`);
    return saved ? JSON.parse(saved) : INITIAL_FEE_WAIVERS;
  });

  const [tabulationSettings, setTabulationSettings] = useState<Record<string, TabulationPrivacySettings>>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_tabulation_settings`);
    return saved ? JSON.parse(saved) : {};
  });

  const [guardianUser, setGuardianUserState] = useState<{ mobile: string; name: string } | null>(() => {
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

  // Real Auth Session State
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem('ccs_auth_session');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // ignore
      }
    }
    // Default initial session for Headteacher
    return {
      userId: 'ht-sohel-rana',
      role: 'headteacher',
      name: 'মোঃ সোহেল রানা (Md. Sohel Rana)',
      mobile: '01324221733',
      token: 'session-ht-default',
      permissions: ['all'],
      isHeadteacher: true,
    };
  });

  const isAuthenticated = currentUser !== null;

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
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_teacher_accounts`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // ignore
      }
    }
    return [
      {
        id: 'tch-acc-4',
        teacherId: 't-4',
        name: 'জান্নাতুল ফেরদৌস (Jannatul Ferdous)',
        mobile: '01744-567890',
        isActive: true,
        permissions: ['attendance', 'teacher_attendance', 'routines', 'examinations', 'notices', 'admission'],
        createdAt: '2026-01-01',
      },
      {
        id: 'tch-acc-2',
        teacherId: 't-2',
        name: 'বেগম রোকেয়া আক্তার (Begum Rokeya Akter)',
        mobile: '01722-345678',
        isActive: true,
        permissions: ['attendance', 'teacher_attendance', 'routines', 'examinations', 'notices', 'admission'],
        createdAt: '2026-01-01',
      },
      {
        id: 'tch-acc-3',
        teacherId: 't-3',
        name: 'মোঃ রফিকুল ইসলাম (Md. Rafiqul Islam)',
        mobile: '01733-456789',
        isActive: true,
        permissions: ['attendance', 'teacher_attendance', 'routines', 'examinations', 'notices', 'admission'],
        createdAt: '2026-01-01',
      },
    ];
  });

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_teacher_accounts`, JSON.stringify(teacherAccounts));
  }, [teacherAccounts]);

  const loginUser = (user: AuthUser, token?: string) => {
    const sessionUser: AuthUser = {
      ...user,
      token: token || user.token,
    };
    setCurrentUser(sessionUser);
    setCurrentRole(user.role);
    localStorage.setItem('ccs_auth_session', JSON.stringify(sessionUser));
    if (user.role === 'guardian') {
      setGuardianUserState({ mobile: user.mobile, name: user.name });
    }
  };

  const logoutUser = async () => {
    const token = currentUser?.token;
    try {
      if (token) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
        });
      }
    } catch (e) {
      console.warn('Logout network notice:', e);
    }
    localStorage.removeItem('ccs_auth_session');
    localStorage.removeItem(`${LOCAL_STORAGE_KEY}_guardian_user`);
    sessionStorage.removeItem('ccs_backup_session_token');
    setCurrentUser(null);
    setGuardianUserState(null);
    setBackupSessionTokenState(null);
    setCurrentRole('headteacher');
  };

  const toggleTeacherAccountStatus = async (accountId: string) => {
    const target = teacherAccounts.find((a) => a.id === accountId);
    if (!target) return { success: false, message: 'অ্যাকাউন্ট পাওয়া যায়নি।' };
    const nextStatus = !target.isActive;

    setTeacherAccounts((prev) =>
      prev.map((a) => (a.id === accountId ? { ...a, isActive: nextStatus } : a))
    );

    try {
      if (currentUser?.token) {
        await fetch(`/api/teachers/accounts/${accountId}/toggle-status`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${currentUser.token}`,
          },
        });
      }
    } catch (e) {
      console.warn('Backend toggle account call error:', e);
    }

    return {
      success: true,
      message: `শিক্ষক অ্যাকাউন্ট সফলভাবে ${nextStatus ? 'সক্রিয়' : 'নিষ্ক্রিয়'} করা হয়েছে।`,
      isActive: nextStatus,
    };
  };

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_certificates`, JSON.stringify(certificates));
  }, [certificates]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_fee_waivers`, JSON.stringify(feeWaivers));
  }, [feeWaivers]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_tabulation_settings`, JSON.stringify(tabulationSettings));
  }, [tabulationSettings]);

  // Sync to local storage
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_students`, JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_teachers`, JSON.stringify(teachers));
  }, [teachers]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_results`, JSON.stringify(results));
  }, [results]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_subjects`, JSON.stringify(subjects));
  }, [subjects]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_exams`, JSON.stringify(exams));
  }, [exams]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_student_attendance`, JSON.stringify(studentAttendance));
  }, [studentAttendance]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_teacher_attendance`, JSON.stringify(teacherAttendance));
  }, [teacherAttendance]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_fee_receipts`, JSON.stringify(feeReceipts));
  }, [feeReceipts]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_salary_payments`, JSON.stringify(salaryPayments));
  }, [salaryPayments]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_schedule`, JSON.stringify(schedule));
  }, [schedule]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_notices`, JSON.stringify(notices));
  }, [notices]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_audit_logs`, JSON.stringify(auditLogs));
  }, [auditLogs]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_admission_applications`, JSON.stringify(admissionApplications));
  }, [admissionApplications]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_class_routines`, JSON.stringify(classRoutines));
  }, [classRoutines]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_exam_routines`, JSON.stringify(examRoutines));
  }, [examRoutines]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_finance_transactions`, JSON.stringify(financeTransactions));
  }, [financeTransactions]);

  // ---------------- PROFILE MANAGEMENT & DOCUMENT VAULT STATES ----------------
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_staff_members`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return INITIAL_STAFF_MEMBERS;
  });

  const [guardianProfiles, setGuardianProfiles] = useState<GuardianProfile[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_guardian_profiles`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return INITIAL_GUARDIAN_PROFILES;
  });

  const [managedDocuments, setManagedDocuments] = useState<ManagedDocument[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_managed_documents`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return INITIAL_MANAGED_DOCUMENTS;
  });

  const [pendingProfileSubmissions, setPendingProfileSubmissions] = useState<PendingProfileSubmission[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_pending_profile_submissions`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return INITIAL_PENDING_SUBMISSIONS;
  });

  const [profileNotifications, setProfileNotifications] = useState<ProfileNotification[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_profile_notifications`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return INITIAL_PROFILE_NOTIFICATIONS;
  });

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_staff_members`, JSON.stringify(staffMembers));
  }, [staffMembers]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_guardian_profiles`, JSON.stringify(guardianProfiles));
  }, [guardianProfiles]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_managed_documents`, JSON.stringify(managedDocuments));
  }, [managedDocuments]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_pending_profile_submissions`, JSON.stringify(pendingProfileSubmissions));
  }, [pendingProfileSubmissions]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_profile_notifications`, JSON.stringify(profileNotifications));
  }, [profileNotifications]);

  // Sync with backend API on mount
  useEffect(() => {
    const fetchServerProfileData = async () => {
      try {
        const [docsRes, subsRes, notifsRes, staffRes, guardsRes] = await Promise.allSettled([
          fetch('/api/documents/managed'),
          fetch('/api/profile-submissions'),
          fetch('/api/profile-notifications'),
          fetch('/api/staff'),
          fetch('/api/guardians'),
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

        if (staffRes.status === 'fulfilled' && staffRes.value.ok) {
          const data = await staffRes.value.json();
          if (Array.isArray(data.staff) && data.staff.length > 0) {
            setStaffMembers(data.staff);
          }
        }

        if (guardsRes.status === 'fulfilled' && guardsRes.value.ok) {
          const data = await guardsRes.value.json();
          if (Array.isArray(data.guardians) && data.guardians.length > 0) {
            setGuardianProfiles(data.guardians);
          }
        }
      } catch (err) {
        console.warn('Backend sync failed, continuing with client persistent state:', err);
      }
    };

    fetchServerProfileData();
  }, []);

  // ---------------- ADVANCED ATTENDANCE & BIOMETRIC STATE ----------------
  const [faceEnrollments, setFaceEnrollments] = useState<FaceIdentityEnrollment[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_face_enrollments`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return [];
  });

  const [campusConfig, setCampusConfig] = useState<CampusLocationConfig>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_campus_config`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return {
      latitude: 25.8675,
      longitude: 88.2435,
      radiusMeters: 100, // Strictly 100 meters
      campusName: 'Council Collegiate School and College Campus',
      campusNameBn: 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস',
      address: 'কাউন্সিল বাজার, ১নং ধর্মগড়, কাদিহাট, রানীশংকৈল, ঠাকুরগাঁও',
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
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_face_enrollments`, JSON.stringify(faceEnrollments));
  }, [faceEnrollments]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_campus_config`, JSON.stringify(campusConfig));
  }, [campusConfig]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_auto_absence_logs`, JSON.stringify(autoAbsenceLogs));
  }, [autoAbsenceLogs]);

  // Sync attendance, campus & biometrics from backend
  useEffect(() => {
    const syncAttendanceAndBiometrics = async () => {
      try {
        const [campRes, enrRes, logsRes, attRes] = await Promise.allSettled([
          fetch('/api/attendance/campus-config'),
          fetch('/api/biometrics/enrollments'),
          fetch('/api/attendance/auto-absence/logs'),
          fetch('/api/attendance/records'),
        ]);

        if (campRes.status === 'fulfilled' && campRes.value.ok) {
          const d = await campRes.value.json();
          if (d.campusConfig) setCampusConfig(d.campusConfig);
        }

        if (enrRes.status === 'fulfilled' && enrRes.value.ok) {
          const d = await enrRes.value.json();
          if (Array.isArray(d.enrollments)) setFaceEnrollments(d.enrollments);
        }

        if (logsRes.status === 'fulfilled' && logsRes.value.ok) {
          const d = await logsRes.value.json();
          if (Array.isArray(d.logs)) setAutoAbsenceLogs(d.logs);
        }

        if (attRes.status === 'fulfilled' && attRes.value.ok) {
          const d = await attRes.value.json();
          if (Array.isArray(d.studentRecords) && d.studentRecords.length > 0) {
            setStudentAttendance((prev) => {
              const map = new Map(prev.map((r) => [r.id, r]));
              d.studentRecords.forEach((r: any) => map.set(r.id, r));
              return Array.from(map.values());
            });
          }
          if (Array.isArray(d.teacherRecords) && d.teacherRecords.length > 0) {
            setTeacherAttendance((prev) => {
              const map = new Map(prev.map((r) => [r.id, r]));
              d.teacherRecords.forEach((r: any) => map.set(r.id, r));
              return Array.from(map.values());
            });
          }
        }
      } catch (e) {
        console.warn('Attendance sync notice:', e);
      }
    };

    syncAttendanceAndBiometrics();
  }, []);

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

  // Sync Hand Notes, Textbooks and Materials from backend
  useEffect(() => {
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
  }, []);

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
  }, [academicHolidays]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_holiday_documents`, JSON.stringify(holidayDocuments));
  }, [holidayDocuments]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_weekly_holiday_policy`, JSON.stringify(weeklyHolidayPolicy));
  }, [weeklyHolidayPolicy]);

  // Sync Holidays, Documents, Policy & Exams from server
  useEffect(() => {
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
  }, []);

  const isDateHolidayOrOff = (dateStr: string) => {
    if (!dateStr) return { isOff: false, isWeeklyHoliday: false, isAcademicHoliday: false };
    const dateObj = new Date(dateStr);
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayOfWeek = dayNames[dateObj.getDay()];

    const isWeeklyHoliday = (weeklyHolidayPolicy?.weeklyHolidays || ['Friday']).includes(dayOfWeek);

    const targetTime = new Date(dateStr).getTime();
    const matchedHoliday = (academicHolidays || []).find((h) => {
      const start = new Date(h.startDate).getTime();
      const end = new Date(h.endDate).getTime();
      return targetTime >= start && targetTime <= end;
    });

    const isAcademicHoliday = !!matchedHoliday;
    const isOff = isWeeklyHoliday || isAcademicHoliday;

    return {
      isOff,
      isWeeklyHoliday,
      isAcademicHoliday,
      holidayTitle: matchedHoliday?.titleBangla,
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
        return { success: false, message: data.error || 'ছুটি যুক্ত করা ব্যর্থ হয়েছে।' };
      }
      setAcademicHolidays((prev) => [...prev, data.holiday].sort((a, b) => a.startDate.localeCompare(b.startDate)));
      addAudit('Academic Holiday Added', 'settings', `সরকারি ছুটি যোগ: ${data.holiday.titleBangla} (${data.holiday.startDate} থেকে ${data.holiday.endDate})`);
      return { success: true, message: data.message, holiday: data.holiday };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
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
        return { success: false, message: data.error || 'ছুটি হালনাগাদ ব্যর্থ হয়েছে।' };
      }
      setAcademicHolidays((prev) => prev.map((h) => (h.id === id ? data.holiday : h)).sort((a, b) => a.startDate.localeCompare(b.startDate)));
      addAudit('Academic Holiday Updated', 'settings', `ছুটি হালনাগাদ: ${data.holiday.titleBangla}`);
      return { success: true, message: data.message, holiday: data.holiday };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
    }
  };

  const deleteAcademicHoliday = async (id: string) => {
    try {
      const res = await fetch(`/api/academic-holidays/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'ছুটি মুছে ফেলা ব্যর্থ হয়েছে।' };
      }
      setAcademicHolidays((prev) => prev.filter((h) => h.id !== id));
      addAudit('Academic Holiday Deleted', 'settings', `ছুটি মুছে ফেলা হয়েছে (ID: ${id})`);
      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
    }
  };

  const importOfficialHolidays = async () => {
    try {
      const res = await fetch('/api/academic-holidays/import-official-list', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'গেজেট আমদানি ব্যর্থ হয়েছে।', addedCount: 0 };
      }
      if (Array.isArray(data.holidays)) {
        setAcademicHolidays(data.holidays);
      }
      addAudit('Official Gazette Holidays Imported', 'settings', `সরকারি গেজেট ২০২৬ ছুটির তালিকা আমদানি (${data.addedCount}টি নতুন যুক্ত)`);
      return { success: true, message: data.message, addedCount: data.addedCount || 0 };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message, addedCount: 0 };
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
        return { success: false, message: data.error || 'পরিপত্র আপলোড ব্যর্থ হয়েছে।' };
      }
      setHolidayDocuments((prev) => [data.document, ...prev]);
      addAudit('Holiday Circular Uploaded', 'settings', `সরকারি ছুটির পরিপত্র আপলোড: ${doc.title} (${doc.fileName})`);
      return { success: true, message: data.message, document: data.document };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
    }
  };

  const deleteHolidayDocument = async (id: string) => {
    try {
      const res = await fetch(`/api/holiday-documents/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'পরিপত্র অপসারণ ব্যর্থ হয়েছে।' };
      }
      setHolidayDocuments((prev) => prev.filter((d) => d.id !== id));
      addAudit('Holiday Circular Deleted', 'settings', `সরকারি ছুটির পরিপত্র মুছে ফেলা হয়েছে (ID: ${id})`);
      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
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
        return { success: false, message: data.error || 'সাপ্তাহিক ছুটির পলিসি আপডেট ব্যর্থ হয়েছে।' };
      }
      setWeeklyHolidayPolicy(data.policy);
      addAudit('Weekly Holiday Policy Updated', 'settings', `সাপ্তাহিক ছুটির দিন: ${data.policy.weeklyHolidays.join(', ')}`);
      return { success: true, message: data.message, policy: data.policy };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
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
          message: data.message || data.error || 'পরীক্ষার সময়সূচি তৈরি ব্যর্থ হয়েছে।',
          warning: data.warning,
          overlap: data.overlap,
          holidayConflict: data.holidayConflict,
          overlappingExam: data.overlappingExam,
          holiday: data.holiday,
        };
      }
      setExams((prev) => [...prev, data.exam].sort((a, b) => (a.startDate || '').localeCompare(b.startDate || '')));
      addAudit('Exam Schedule Created', 'examination', `পরীক্ষার সময়সূচি তৈরি: ${data.exam.nameBangla} (${data.exam.startDate} - ${data.exam.endDate})`);
      return { success: true, message: data.message, exam: data.exam };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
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
          message: data.message || data.error || 'পরীক্ষার সময়সূচি হালনাগাদ ব্যর্থ হয়েছে।',
          warning: data.warning,
          overlap: data.overlap,
          holidayConflict: data.holidayConflict,
          overlappingExam: data.overlappingExam,
          holiday: data.holiday,
        };
      }
      setExams((prev) => prev.map((ex) => (ex.id === id ? data.exam : ex)).sort((a, b) => (a.startDate || '').localeCompare(b.startDate || '')));
      addAudit('Exam Schedule Updated', 'examination', `পরীক্ষার সময়সূচি তারিখ পরিবর্তন/সংশোধন: ${data.exam.nameBangla}`);
      return { success: true, message: data.message, exam: data.exam };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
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
        return { success: false, message: data.error || 'ফলাফল প্রকাশনা প্রক্রিয়া ব্যর্থ হয়েছে।' };
      }
      setExams((prev) => prev.map((ex) => (ex.id === id ? data.exam : ex)));
      addAudit(
        'Result Publication Status Changed',
        'examination',
        `ফলাফল প্রকাশনা অবস্থা: ${publicationStatus.toUpperCase()} - ${data.exam.nameBangla} (অনুমোদনকারী: ${getActorName()})`
      );
      return { success: true, message: data.message, exam: data.exam };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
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
        return { success: false, message: data.error || 'পরীক্ষা বাতিল ব্যর্থ হয়েছে।' };
      }
      setExams((prev) => prev.map((ex) => (ex.id === id ? data.exam : ex)));
      addAudit('Exam Schedule Cancelled', 'examination', `পরীক্ষা বাতিল: ${data.exam.nameBangla}। কারণ: ${cancellationReason}`);
      return { success: true, message: data.message, exam: data.exam };
    } catch (err: any) {
      return { success: false, message: 'সার্ভার সংযোগে ত্রুটি: ' + err.message };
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

  // Enroll Face Identity
  const enrollFaceIdentity = async (
    enrollmentData: Omit<FaceIdentityEnrollment, 'id' | 'registeredAt'>
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch('/api/biometrics/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(enrollmentData),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'বায়োমেট্রিক নিবন্ধন ব্যর্থ হয়েছে।' };
      }

      setFaceEnrollments((prev) => {
        const others = prev.filter((e) => e.personId !== enrollmentData.personId);
        return [...others, data.enrollment];
      });

      addAudit(
        'Face Identity Enrolled',
        'attendance',
        `Enrolled face biometric identity for ${enrollmentData.personName} (${enrollmentData.personType})`
      );

      return { success: true, message: data.message || 'বায়োমেট্রিক সফলভাবে সংরক্ষিত হয়েছে।' };
    } catch (err: any) {
      return { success: false, message: err.message || 'সার্ভার সংযোগ সমস্যা।' };
    }
  };

  // Delete Face Identity
  const deleteFaceIdentity = async (personId: string): Promise<{ success: boolean; message: string }> => {
    try {
      await fetch(`/api/biometrics/enrollments/${personId}`, { method: 'DELETE' });
      setFaceEnrollments((prev) => prev.filter((e) => e.personId !== personId));
      addAudit('Face Identity Deleted', 'attendance', `Removed face biometric template for person ID: ${personId}`);
      return { success: true, message: 'বায়োমেট্রিক প্রোফাইল অপসারিত হয়েছে।' };
    } catch (err: any) {
      return { success: false, message: err.message || 'অপসারণ ব্যর্থ হয়েছে।' };
    }
  };

  // Update Campus Geofence Configuration
  const updateCampusConfig = async (updates: Partial<CampusLocationConfig>): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch('/api/attendance/campus-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'ক্যাম্পাস তথ্য হালনাগাদ ব্যর্থ হয়েছে।' };
      }
      setCampusConfig(data.campusConfig);
      addAudit(
        'Campus Geofence Calibrated',
        'settings',
        `Calibrated campus GPS: Lat ${data.campusConfig.latitude}, Lng ${data.campusConfig.longitude}, Radius ${data.campusConfig.radiusMeters}m`
      );
      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, message: err.message || 'সার্ভার সমস্যা।' };
    }
  };

  // Run Auto-Absence Schedule Now
  const runAutoAbsenceScheduleNow = async (force: boolean = true): Promise<{ success: boolean; message: string; markedAbsent?: number; markedLeave?: number }> => {
    try {
      const res = await fetch('/api/attendance/auto-absence/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force, executedBy: getActorName() }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || 'অটো-অ্যাবসেন্ট প্রক্রিয়া সম্পন্ন হয়নি।' };
      }

      if (Array.isArray(data.logs)) {
        setAutoAbsenceLogs(data.logs);
      }

      // Refresh records
      const attRes = await fetch('/api/attendance/records');
      if (attRes.ok) {
        const attData = await attRes.json();
        if (Array.isArray(attData.studentRecords)) {
          setStudentAttendance((prev) => {
            const map = new Map(prev.map((r) => [r.id, r]));
            attData.studentRecords.forEach((r: any) => map.set(r.id, r));
            return Array.from(map.values());
          });
        }
      }

      addAudit(
        'Auto-Absence Triggered',
        'attendance',
        `Executed automatic absence evaluation for today: ${data.message}`
      );

      return {
        success: true,
        message: data.message,
        markedAbsent: data.result?.log?.markedAbsent || 0,
        markedLeave: data.result?.log?.markedLeave || 0,
      };
    } catch (err: any) {
      return { success: false, message: err.message || 'অটো-অ্যাবসেন্ট চালাতে সমস্যা হয়েছে।' };
    }
  };

  // Correct Attendance Record (Headteacher with mandatory audit trail)
  const correctAttendanceRecord = async (
    recordId: string,
    isTeacher: boolean,
    newStatus: AttendanceStatus,
    reason: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!reason || !reason.trim()) {
      return { success: false, message: 'উপস্থিতি সংশোধনের জন্য সুনির্দিষ্ট কারণ উল্লেখ করা বাধ্যতামূলক।' };
    }

    try {
      const res = await fetch(`/api/attendance/records/${recordId}/correct`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newStatus, reason, correctedBy: getActorName() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'সংশোধন ব্যর্থ হয়েছে।' };
      }

      if (isTeacher) {
        setTeacherAttendance((prev) =>
          prev.map((r) => (r.id === recordId ? data.record : r))
        );
      } else {
        setStudentAttendance((prev) =>
          prev.map((r) => (r.id === recordId ? data.record : r))
        );
      }

      addAudit(
        'Attendance Corrected',
        'attendance',
        `Corrected attendance record ${recordId} to ${newStatus}. Reason: ${reason}`
      );

      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, message: err.message || 'সার্ভার সমস্যা।' };
    }
  };

  // Record Verified Attendance via GPS & Face Biometric
  const recordVerifiedAttendance = async (data: {
    personId: string;
    personType: 'student' | 'teacher';
    personName: string;
    classId?: string;
    section?: string;
    group?: 'Group A' | 'Group B' | null;
    rollNo?: number;
    deviceCoords?: { latitude: number; longitude: number; accuracy: number };
    faceDescriptor?: number[];
    overrideByHeadteacher?: boolean;
    overrideReason?: string;
    remarks?: string;
  }): Promise<{ success: boolean; message: string; status?: AttendanceStatus; record?: any }> => {
    try {
      const res = await fetch('/api/attendance/verify-and-record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const resData = await res.json();
      if (!res.ok || !resData.success) {
        return {
          success: false,
          message: resData.error || 'হাজিরা গ্রহণ করা যায়নি।',
        };
      }

      // Update local state immediately
      if (data.personType === 'teacher') {
        setTeacherAttendance((prev) => {
          const filtered = prev.filter((r) => r.id !== resData.record.id && !(r.teacherId === data.personId && r.date === resData.record.date));
          return [...filtered, resData.record];
        });
      } else {
        setStudentAttendance((prev) => {
          const filtered = prev.filter((r) => r.id !== resData.record.id && !(r.studentId === data.personId && r.date === resData.record.date));
          return [...filtered, resData.record];
        });
      }

      addAudit(
        'Attendance Verified & Recorded',
        'attendance',
        `${data.personName} (${data.personType}) marked ${resData.status}. Method: ${data.overrideByHeadteacher ? 'Headteacher Override' : 'GPS + Face Biometric'}. Distance: ${resData.distanceMeters}m.`
      );

      return {
        success: true,
        status: resData.status,
        record: resData.record,
        message: resData.message,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'সার্ভার সংযোগ সমস্যা।',
      };
    }
  };

  // Update Staff Member
  const updateStaffMember = (id: string, updates: Partial<StaffMember>) => {
    setStaffMembers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updates } : s))
    );
    try {
      fetch(`/api/staff/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
    } catch {}
    return { success: true, message: 'কর্মচারীর তথ্য সফলভাবে আপডেট করা হয়েছে।' };
  };

  // Update Guardian Profile
  const updateGuardianProfile = (id: string, updates: Partial<GuardianProfile>) => {
    setGuardianProfiles((prev) =>
      prev.map((g) => (g.id === id ? { ...g, ...updates } : g))
    );
    try {
      fetch(`/api/guardians/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
    } catch {}
    return { success: true, message: 'অভিভাবকের তথ্য সফলভাবে আপডেট করা হয়েছে।' };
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
    // If Headteacher is editing themselves, we can immediately approve and record
    const isHeadteacherEditing = currentRole === 'headteacher';

    if (isHeadteacherEditing && submission.userRole === 'headteacher') {
      if (submission.userId === 't-1') {
        updateTeacher('t-1', submission.proposedData);
      }
      return {
        success: true,
        message: 'প্রধান শিক্ষকের তথ্য সরাসরি অফিশিয়াল প্রোফাইলে হালনাগাদ করা হয়েছে।',
        isApprovedImmediately: true,
      };
    }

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

    setPendingProfileSubmissions((prev) => [newSubmission, ...prev]);

    // Create Notification for Headteacher
    const notif: ProfileNotification = {
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: 'headteacher',
      titleBangla: 'নতুন প্রোফাইল সম্পাদনা প্রস্তাব',
      messageBangla: `${submission.userNameBangla} (${submission.userRole}) তার প্রোফাইল তথ্য পরিবর্তনের আবেদন করেছেন। অনুমোদনের জন্য পর্যালোচনা করুন।`,
      type: 'profile_pending',
      referenceId: subId,
      isRead: false,
    };
    setProfileNotifications((prev) => [notif, ...prev]);

    // Send to server
    try {
      await fetch('/api/profile-submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSubmission),
      });
    } catch {}

    return {
      success: true,
      message: 'প্রোফাইল পরিবর্তনের আবেদনটি প্রধান শিক্ষকের অনুমোদনের জন্য সফলভাবে প্রেরণ করা হয়েছে (Pending Approval)। অনুমোদন না হওয়া পর্যন্ত পূর্বের তথ্য অপরিবর্তিত থাকবে।',
      isApprovedImmediately: false,
    };
  };

  // Approve Profile Submission
  const approveProfileSubmission = async (
    submissionId: string,
    reviewerName: string = 'মোঃ সোহেল রানা (প্রধান শিক্ষক)'
  ): Promise<{ success: boolean; message: string }> => {
    const sub = pendingProfileSubmissions.find((s) => s.id === submissionId);
    if (!sub) return { success: false, message: 'আবেদনটি খুঁজে পাওয়া যায়নি।' };

    // 1. Update the official record based on role
    if (sub.userRole === 'teacher' || sub.userRole === 'assistant_headteacher') {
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
      reviewedBy: 't-1',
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
      titleBangla: 'প্রোফাইল পরিবর্তন অনুমোদিত হয়েছে',
      messageBangla: `আপনার প্রোফাইল সম্পাদনার প্রস্তাবটি প্রধান শিক্ষক কর্তৃক অনুমোদিত হয়েছে এবং অফিশিয়াল প্রোফাইলে প্রকাশিত হয়েছে।`,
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
        userRole: 'headteacher',
        userName: reviewerName,
        action: 'PROFILE_CHANGE_APPROVED',
        module: 'settings',
        details: `${sub.userNameBangla} (${sub.userRole})-এর প্রোফাইল পরিবর্তন অনুমোদন ও প্রকাশ করা হয়েছে।`,
      },
      ...prev,
    ]);

    // 5. Send review to server
    try {
      await fetch(`/api/profile-submissions/${submissionId}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve', reviewerName }),
      });
    } catch {}

    return {
      success: true,
      message: `${sub.userNameBangla}-এর প্রোফাইল তথ্য সফলভাবে অনুমোদিত এবং প্রকাশিত হয়েছে।`,
    };
  };

  // Reject Profile Submission
  const rejectProfileSubmission = async (
    submissionId: string,
    reason: string,
    reviewerName: string = 'মোঃ সোহেল রানা (প্রধান শিক্ষক)'
  ): Promise<{ success: boolean; message: string }> => {
    if (!reason?.trim()) {
      return { success: false, message: 'প্রত্যাখ্যানের কারণ উল্লেখ করা বাধ্যতামূলক।' };
    }

    const sub = pendingProfileSubmissions.find((s) => s.id === submissionId);
    if (!sub) return { success: false, message: 'আবেদনটি খুঁজে পাওয়া যায়নি।' };

    const updatedSub: PendingProfileSubmission = {
      ...sub,
      status: 'rejected',
      rejectionReason: reason.trim(),
      reviewedBy: 't-1',
      reviewedByName: reviewerName,
      reviewedAt: new Date().toISOString(),
    };

    setPendingProfileSubmissions((prev) =>
      prev.map((s) => (s.id === submissionId ? updatedSub : s))
    );

    // Notify user
    const userNotif: ProfileNotification = {
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: sub.userRole,
      recipientUserId: sub.userId,
      titleBangla: 'প্রোফাইল পরিবর্তনের আবেদন বাতিল',
      messageBangla: `আপনার প্রোফাইল পরিবর্তনের প্রস্তাবটি প্রধান শিক্ষক কর্তৃক বাতিল করা হয়েছে। কারণ: ${reason}। পূর্বের অনুমোদিত তথ্য অপরিবর্তিত রাখা হয়েছে।`,
      type: 'profile_rejected',
      referenceId: sub.id,
      isRead: false,
    };
    setProfileNotifications((prev) => [userNotif, ...prev]);

    // Send review to server
    try {
      await fetch(`/api/profile-submissions/${submissionId}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject', reason, reviewerName }),
      });
    } catch {}

    return {
      success: true,
      message: 'প্রোফাইল পরিবর্তনের আবেদনটি বাতিল করা হয়েছে এবং পূর্বের তথ্য অক্ষুণ্ণ রাখা হয়েছে।',
    };
  };

  // Request Profile Correction
  const requestProfileCorrection = async (
    submissionId: string,
    notes: string
  ): Promise<{ success: boolean; message: string }> => {
    const sub = pendingProfileSubmissions.find((s) => s.id === submissionId);
    if (!sub) return { success: false, message: 'আবেদনটি পাওয়া যায়নি।' };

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
      titleBangla: 'প্রোফাইল তথ্য সংশোধনের নির্দেশ',
      messageBangla: `আপনার প্রোফাইল আবেদন সম্পর্কে প্রধান শিক্ষকের নির্দেশনা: ${notes}। সংশোধন করে পুনরায় জমা দিন।`,
      type: 'correction_requested',
      referenceId: sub.id,
      isRead: false,
    };
    setProfileNotifications((prev) => [userNotif, ...prev]);

    try {
      await fetch(`/api/profile-submissions/${submissionId}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'correction', notes }),
      });
    } catch {}

    return { success: true, message: 'সংশোধনের নির্দেশ সফলভাবে পাঠানো হয়েছে।' };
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
        message: 'শিক্ষার্থীর জন্য নিজস্ব জাতীয় পরিচয়পত্র (NID) প্রযোজ্য নয়। অনুগ্রহ করে ডিজিটাল জন্ম নিবন্ধন বা পিতা/মাতার এনআইডি আপলোড করুন।',
      };
    }

    const isHeadteacherUpload = currentRole === 'headteacher';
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
      approvedByName: isHeadteacherUpload ? 'মোঃ সোহেল রানা (প্রধান শিক্ষক)' : undefined,
      approvedAt: isHeadteacherUpload ? new Date().toISOString() : undefined,
      version: 1,
    };

    if (doc.replaceDocId) {
      newDoc.previousVersionId = doc.replaceDocId;
      setManagedDocuments((prev) =>
        prev.map((d) =>
          d.id === doc.replaceDocId
            ? { ...d, status: 'rejected', rejectionReason: 'নতুন সংস্করণ দ্বারা প্রতিস্থাপিত' }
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
        titleBangla: 'নতুন নথি আপলোড প্রস্তাব',
        messageBangla: `${doc.userNameBangla} (${doc.userRole}) "${doc.title}" নথিটি আপলোড করেছেন। অনুমোদনের জন্য পর্যালোচনা করুন।`,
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
        ? 'নথিপত্র সফলভাবে সংরক্ষিত এবং অনুমোদিত হয়েছে।'
        : 'নথিপত্র সফলভাবে আপলোড হয়েছে এবং প্রধান শিক্ষকের অনুমোদনের অপেক্ষায় রয়েছে (Pending Approval)।',
    };
  };

  // Approve Document
  const approveDocument = async (
    docId: string,
    approverName: string = 'মোঃ সোহেল রানা (প্রধান শিক্ষক)'
  ): Promise<{ success: boolean; message: string }> => {
    const doc = managedDocuments.find((d) => d.id === docId);
    if (!doc) return { success: false, message: 'নথিটি পাওয়া যায়নি।' };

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
      titleBangla: 'নথিপত্র অনুমোদিত হয়েছে',
      messageBangla: `আপনার "${doc.title}" নথিটি প্রধান শিক্ষক কর্তৃক অনুমোদিত হয়েছে এবং অফিশিয়াল আর্কাইভে সংরক্ষিত হয়েছে।`,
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

    return { success: true, message: 'নথিপত্রটি সফলভাবে অনুমোদিত হয়েছে।' };
  };

  // Reject Document
  const rejectDocument = async (
    docId: string,
    reason: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!reason?.trim()) {
      return { success: false, message: 'বাতিলের কারণ উল্লেখ করা আবশ্যক।' };
    }

    const doc = managedDocuments.find((d) => d.id === docId);
    if (!doc) return { success: false, message: 'নথিটি পাওয়া যায়নি।' };

    const updatedDoc: ManagedDocument = {
      ...doc,
      status: 'rejected',
      rejectionReason: reason.trim(),
    };

    setManagedDocuments((prev) =>
      prev.map((d) => (d.id === docId ? updatedDoc : d))
    );

    const userNotif: ProfileNotification = {
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: doc.userRole,
      recipientUserId: doc.userId,
      titleBangla: 'নথিপত্র বাতিল করা হয়েছে',
      messageBangla: `আপনার "${doc.title}" নথিটি বাতিল করা হয়েছে। কারণ: ${reason}। পুনরায় সঠিক নথি আপলোড করুন।`,
      type: 'document_rejected',
      referenceId: doc.id,
      isRead: false,
    };
    setProfileNotifications((prev) => [userNotif, ...prev]);

    try {
      await fetch(`/api/documents/managed/${docId}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject', reason }),
      });
    } catch {}

    return { success: true, message: 'নথিপত্রটি বাতিল করা হয়েছে।' };
  };

  // Request Document Correction
  const requestDocumentCorrection = async (
    docId: string,
    notes: string
  ): Promise<{ success: boolean; message: string }> => {
    const doc = managedDocuments.find((d) => d.id === docId);
    if (!doc) return { success: false, message: 'নথিটি পাওয়া যায়নি।' };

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
      titleBangla: 'নথিপত্র সংশোধনের নির্দেশ',
      messageBangla: `আপনার "${doc.title}" নথির বিষয়ে প্রধান শিক্ষকের নির্দেশনা: ${notes}। স্পষ্ট ও সঠিক কপি পুনরায় আপলোড করুন।`,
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

    return { success: true, message: 'সংশোধনের নির্দেশ পাঠানো হয়েছে।' };
  };

  // Delete Managed Document
  const deleteManagedDocument = async (docId: string): Promise<{ success: boolean; message: string }> => {
    setManagedDocuments((prev) => prev.filter((d) => d.id !== docId));
    try {
      await fetch(`/api/documents/managed/${docId}`, { method: 'DELETE' });
    } catch {}
    return { success: true, message: 'নথিটি স্থায়ীভাবে মুছে ফেলা হয়েছে।' };
  };

  // Notification methods
  const markNotificationRead = (notifId: string) => {
    setProfileNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
    );
    try {
      fetch(`/api/profile-notifications/${notifId}/read`, { method: 'PUT' });
    } catch {}
  };

  const markAllNotificationsRead = (role?: UserRole) => {
    setProfileNotifications((prev) =>
      prev.map((n) => (!role || n.recipientRole === role ? { ...n, isRead: true } : n))
    );
    try {
      fetch('/api/profile-notifications/read-all', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
    } catch {}
  };

  // Helper Translation
  const t = (key: keyof typeof translations.bn): string => {
    const dict = translations[language] || translations.bn;
    return dict[key] || translations.bn[key] || key;
  };

  const getActorName = () => {
    if (currentRole === 'headteacher') return 'Md. Sohel Rana (Headteacher)';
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

    const newStudent: Student = {
      ...studentData,
      id: `s-${Date.now()}`,
    };

    setStudents((prev) => [...prev, newStudent]);
    addAudit(
      'New Student Admission',
      'admission',
      `Admitted ${newStudent.nameEnglish} (${newStudent.admissionNo}) in Class ${newStudent.classId}, Roll ${newStudent.rollNo}`
    );

    return { success: true, message: 'Student successfully admitted', id: newStudent.id };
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

  const updateStudent = (id: string, updated: Partial<Student>) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updated } : s))
    );
    if (updated.photoUrl !== undefined) {
      if (updated.photoUrl) {
        saveStudentPhoto(id, updated.photoUrl).catch((e) =>
          console.error('Failed to save student photo to IDB:', e)
        );
      } else {
        deleteStudentPhoto(id).catch((e) =>
          console.error('Failed to remove student photo from IDB:', e)
        );
      }
    }
    addAudit('Student Record Updated', 'admission', `Updated record for student ID: ${id}`);
  };

  const deleteStudent = (id: string, reason: string): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher') {
      return {
        success: false,
        message: language === 'bn'
          ? 'অননুমোদিত: শুধুমাত্র প্রধান শিক্ষক শিক্ষার্থী রেকর্ড মুছে ফেলতে পারেন।'
          : 'Unauthorized: Only the Headteacher can delete a student record.',
      };
    }
    const student = students.find((s) => s.id === id);
    if (!student) {
      return { success: false, message: 'Student not found' };
    }
    setStudents((prev) => prev.filter((s) => s.id !== id));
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
    rollNo: number
  ): { success: boolean; message: string; studentId?: string } => {
    const app = admissionApplications.find((a) => a.id === appId);
    if (!app) return { success: false, message: 'Application not found' };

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

    const count = students.length + 10;
    const admissionNo = `CCS-2026-${String(count).padStart(3, '0')}`;

    const newStudent: Student = {
      id: `s-${Date.now()}`,
      admissionNo,
      rollNo,
      nameBangla: app.studentName,
      nameEnglish: app.studentNameEnglish || app.studentName,
      classId,
      section,
      session: '2026',
      gender: app.gender,
      dob: app.dob,
      bloodGroup: app.bloodGroup || 'A+',
      admissionDate: app.admissionDate || new Date().toISOString().split('T')[0],
      fatherName: app.fatherName,
      motherName: app.motherName,
      guardianName: app.fatherName || app.motherName,
      guardianRelation: 'Father (পিতা)',
      mobile: app.mobile,
      presentAddress: app.presentAddress,
      permanentAddress: app.permanentAddress,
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
      prev.map((a) => (a.id === appId ? { ...a, status: 'approved', approvedStudentId: newStudent.id, classId, section } : a))
    );

    addAudit(
      'Admission Application Approved & Enrolled',
      'admission',
      `Approved application #${app.applicationId}. Enrolled as Student ${newStudent.nameEnglish} (${admissionNo}) in Class ${classId} Section ${section}, Roll ${rollNo}.`
    );

    return {
      success: true,
      message: language === 'bn'
        ? `আবেদনটি সফলভাবে অনুমোদিত হয়েছে এবং শিক্ষার্থী তালিকায় যুক্ত করা হয়েছে (ভর্তি নম্বর: ${admissionNo})!`
        : `Application successfully approved and enrolled (Admission No: ${admissionNo})!`,
      studentId: newStudent.id,
    };
  };

  const addTeacher = (teacherData: Omit<Teacher, 'id' | 'employeeId'>): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher') {
      return {
        success: false,
        message: language === 'bn'
          ? 'অননুমোদিত: শুধুমাত্র প্রধান শিক্ষক নতুন শিক্ষক অ্যাকাউন্ট তৈরি করতে পারেন।'
          : 'Unauthorized: Only the Headteacher can create teacher sub-accounts.',
      };
    }
    const count = teachers.length + 1;
    const employeeId = `CCS-EMP-${String(count).padStart(3, '0')}`;
    const newTeacher: Teacher = {
      ...teacherData,
      id: `t-${Date.now()}`,
      employeeId,
      role: teacherData.role || 'teacher',
      isSubAccountDisabled: false,
      permissions: teacherData.permissions || {
        canMarkAttendance: true,
        canInputMarks: true,
        canCollectFees: false,
        canManageSchedule: false,
      },
    };
    setTeachers((prev) => [...prev, newTeacher]);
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
    if (currentRole !== 'headteacher' && id !== activeTeacherId) {
      return {
        success: false,
        message: language === 'bn'
          ? 'অননুমোদিত: শুধুমাত্র প্রধান শিক্ষক অ্যাকাউন্ট তথ্য বা পারমিশন পরিবর্তন করতে পারেন।'
          : 'Unauthorized: Only the Headteacher can update teacher permissions or accounts.',
      };
    }
    setTeachers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );
    addAudit('Teacher Account Updated', 'settings', `Updated details for teacher ID: ${id}`);
    return { success: true, message: 'Teacher account successfully updated' };
  };

  const toggleTeacherStatus = (id: string, disable: boolean): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher') {
      return {
        success: false,
        message: language === 'bn' ? 'শুধুমাত্র প্রধান শিক্ষক অ্যাকাউন্ট নিষ্ক্রিয় বা সক্রিয় করতে পারেন।' : 'Unauthorized: Only Headteacher can disable/enable accounts.',
      };
    }
    setTeachers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isSubAccountDisabled: disable, status: disable ? 'inactive' : 'active' } : t))
    );
    addAudit('Teacher Sub-Account Status Toggled', 'settings', `${disable ? 'Disabled' : 'Enabled'} sub-account for teacher ID: ${id}`);
    return {
      success: true,
      message: language === 'bn'
        ? `শিক্ষক অ্যাকাউন্ট সফলভাবে ${disable ? 'নিষ্ক্রিয়' : 'সক্রিয়'} করা হয়েছে!`
        : `Teacher sub-account successfully ${disable ? 'disabled' : 'enabled'}!`,
    };
  };

  const deleteTeacher = (id: string): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher') {
      return {
        success: false,
        message: language === 'bn' ? 'শুধুমাত্র প্রধান শিক্ষক শিক্ষক অ্যাকাউন্ট মুছতে পারেন।' : 'Unauthorized: Only Headteacher can delete accounts.',
      };
    }
    const t = teachers.find((tech) => tech.id === id);
    if (!t) return { success: false, message: 'Teacher not found' };
    setTeachers((prev) => prev.filter((tech) => tech.id !== id));
    addAudit('Teacher Sub-Account Deleted', 'settings', `Deleted teacher account for ${t.nameEnglish} (${t.employeeId})`);
    return {
      success: true,
      message: language === 'bn' ? 'শিক্ষক অ্যাকাউন্ট সফলভাবে মুছে ফেলা হয়েছে!' : 'Teacher account successfully deleted!',
    };
  };

  const saveStudentAttendance = (
    date: string,
    classId: string,
    section: string,
    records: Array<{ studentId: string; rollNo: number; status: AttendanceStatus; timeIn?: string; remarks?: string }>,
    auditReason?: string
  ) => {
    const now = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
    const actor = getActorName();

    setStudentAttendance((prev) => {
      // Filter out existing records for this date, class, section
      const others = prev.filter((r) => !(r.date === date && r.classId === classId && r.section === section));
      
      const newRecords: StudentAttendanceRecord[] = records.map((rec) => {
        const existing = prev.find((r) => r.date === date && r.studentId === rec.studentId);
        let auditTrail = existing?.auditTrail || [];

        if (existing && existing.status !== rec.status) {
          auditTrail = [
            ...auditTrail,
            {
              modifiedBy: actor,
              oldStatus: existing.status,
              newStatus: rec.status,
              timestamp: new Date().toISOString(),
              reason: auditReason || 'Attendance updated during verification',
            },
          ];
        }

        return {
          id: existing ? existing.id : `att-${rec.studentId}-${date}`,
          date,
          classId,
          section,
          studentId: rec.studentId,
          rollNo: rec.rollNo,
          status: rec.status,
          timeIn: rec.status === 'present' || rec.status === 'late' ? now : undefined,
          remarks: rec.remarks,
          markedBy: actor,
          auditTrail,
        };
      });

      return [...others, ...newRecords];
    });

    const presentCount = records.filter((r) => r.status === 'present' || r.status === 'late').length;
    addAudit(
      'Student Attendance Saved',
      'attendance',
      `Class ${classId} Sec ${section} on ${date}: ${presentCount}/${records.length} present. Reason/Note: ${auditReason || 'Routine Daily Roll Call'}`
    );
  };

  const teacherCheckIn = (teacherId: string, customTime?: string) => {
    const today = new Date().toISOString().split('T')[0];
    const teacher = teachers.find((t) => t.id === teacherId);
    if (!teacher) return;

    const timeStr = customTime || new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
    const [h, m] = timeStr.split(':').map(Number);
    const [cutoffH, cutoffM] = schedule.teacherLateCutoff.split(':').map(Number);
    const diffMinutes = h * 60 + m - (cutoffH * 60 + cutoffM);
    const isLate = diffMinutes > 0;

    setTeacherAttendance((prev) => {
      const existing = prev.find((r) => r.date === today && r.teacherId === teacherId);
      if (existing) {
        return prev.map((r) =>
          r.id === existing.id
            ? { ...r, checkInTime: timeStr, status: isLate ? 'late' : 'present', lateMinutes: Math.max(0, diffMinutes) }
            : r
        );
      }
      const newRec: TeacherAttendanceRecord = {
        id: `t-att-${teacherId}-${today}`,
        date: today,
        teacherId,
        teacherName: `${teacher.nameEnglish} (${teacher.designation})`,
        checkInTime: timeStr,
        status: isLate ? 'late' : 'present',
        lateMinutes: Math.max(0, diffMinutes),
        durationHours: 6.0,
      };
      return [...prev, newRec];
    });

    addAudit(
      'Teacher Check-In',
      'attendance',
      `${teacher.nameEnglish} checked in at ${timeStr} (${isLate ? `${diffMinutes} mins Late` : 'On Time'})`
    );
  };

  const teacherCheckOut = (teacherId: string, customTime?: string) => {
    const today = new Date().toISOString().split('T')[0];
    const timeStr = customTime || new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });

    setTeacherAttendance((prev) =>
      prev.map((r) => {
        if (r.date === today && r.teacherId === teacherId) {
          let duration = 6.0;
          if (r.checkInTime) {
            const [inH, inM] = r.checkInTime.split(':').map(Number);
            const [outH, outM] = timeStr.split(':').map(Number);
            duration = Math.max(0, (outH * 60 + outM - (inH * 60 + inM)) / 60);
          }
          return { ...r, checkOutTime: timeStr, durationHours: Number(duration.toFixed(1)) };
        }
        return r;
      })
    );

    addAudit('Teacher Check-Out', 'attendance', `Teacher ${teacherId} checked out at ${timeStr}`);
  };

  const saveStudentResult = (res: Omit<StudentResult, 'id'>) => {
    setResults((prev) => {
      const filtered = prev.filter((r) => !(r.examId === res.examId && r.studentId === res.studentId));
      const newRes: StudentResult = {
        ...res,
        id: `res-${res.studentId}-${res.examId}`,
      };
      return [...filtered, newRes];
    });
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
        return { success: false, message: data.error || 'বিষয় যুক্ত করতে ব্যর্থ হয়েছে।' };
      }

      setSubjects((prev) => [...prev, data.subject]);
      addAudit('Subject Added', 'examination', `Added subject ${data.subject.nameBangla} (${data.subject.code})`);
      return { success: true, message: data.message, id: data.subject.id };
    } catch (e: any) {
      // Local fallback
      const id = `sub-${newSub.classId}-${Date.now()}`;
      const subjectItem: SubjectConfig = { ...newSub, id, academicYear, examId };
      setSubjects((prev) => [...prev, subjectItem]);
      return { success: true, message: 'বিষয় যুক্ত হয়েছে (লোকাল ব্যাকআপ)', id };
    }
  };

  const updateSubject = async (
    id: string,
    updates: Partial<SubjectConfig>,
    reason = 'বিষয় ও পূর্ণমান হালনাগাদ'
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
        return { success: false, message: data.error || 'বিষয় হালনাগাদ করতে ব্যর্থ হয়েছে।' };
      }

      setSubjects((prev) => prev.map((s) => (s.id === id ? data.subject : s)));
      addAudit('Subject Updated', 'examination', `Updated subject ${id} (${data.subject?.nameBangla})`);
      return { success: true, message: data.message };
    } catch (e: any) {
      setSubjects((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
      return { success: true, message: 'বিষয় হালনাগাদ হয়েছে (লোকাল ব্যাকআপ)' };
    }
  };

  const deleteSubject = async (id: string, reason = 'শ্রেণির পাঠ্য তালিকা হতে প্রত্যাহার') => {
    try {
      const res = await fetch(`/api/academic-subjects/${id}?reason=${encodeURIComponent(reason)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || 'বিষয় অপসারণ করতে ব্যর্থ হয়েছে।' };
      }

      setSubjects((prev) => prev.filter((s) => s.id !== id));
      addAudit('Subject Deleted', 'examination', `Deleted subject ${id} from active configuration`);
      return { success: true, message: data.message };
    } catch (e: any) {
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      return { success: true, message: 'বিষয়টি অপসারণ করা হয়েছে।' };
    }
  };

  const bulkSaveClassSubjects = async (
    classId: string,
    updatedSubjects: SubjectConfig[],
    academicYear = selectedAcademicYear || '2026',
    examId = 'all',
    reason = 'শ্রেণিভিত্তিক সম্পূর্ণ বিষয় ও পূর্ণমান সংরক্ষণ'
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
        return { success: false, message: data.error || 'সংরক্ষণ ব্যর্থ হয়েছে।' };
      }

      // Update state
      setSubjects((prev) => {
        const others = prev.filter((s) => s.classId !== classId);
        return [...others, ...data.subjects];
      });

      addAudit('Class Subjects Bulk Saved', 'examination', `Saved ${data.totalSubjects} subjects for ${classId} (${academicYear})`);
      return { success: true, message: data.message };
    } catch (e: any) {
      setSubjects((prev) => {
        const others = prev.filter((s) => s.classId !== classId);
        return [...others, ...updatedSubjects];
      });
      return { success: true, message: 'শ্রেণির বিষয়সমূহ সফলভাবে সংরক্ষিত হয়েছে (অফলাইন মোড)।' };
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
        return { success: false, message: data.error || 'কপি কার্যক্রম ব্যর্থ হয়েছে।' };
      }

      setSubjects((prev) => {
        const others = prev.filter((s) => s.classId !== targetClassId);
        return [...others, ...data.subjects];
      });

      addAudit('Class Subjects Copied', 'examination', `Copied subjects from ${sourceClassId} to ${targetClassId}`);
      return { success: true, message: data.message };
    } catch (e: any) {
      return { success: false, message: 'কপি কার্যক্রমে ব্যর্থ: ' + e.message };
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
        return { success: false, message: data.error || 'শিক্ষাবর্ষ অনুলিপি ব্যর্থ হয়েছে।' };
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
      return { success: false, message: 'অনুলিপিতে ত্রুটি: ' + e.message };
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

    setSubjects((prev) => {
      const currentClassSubjects = prev.filter((s) => s.classId === classId);
      const otherClassSubjects = prev.filter((s) => s.classId !== classId);
      const updatedClassSubjects = [...currentClassSubjects];

      subjectKeys.forEach((key) => {
        const official = officialMap.get(key);
        if (!official) return;

        // Check if subject already exists to prevent duplicate
        const exists = updatedClassSubjects.some(
          (s) =>
            s.nameEnglish.toLowerCase() === official.nameEnglish.toLowerCase() ||
            s.code === official.code ||
            s.id === `sub-${classId}-${official.key}`
        );

        if (!exists) {
          updatedClassSubjects.push(createSubjectConfig(official, classId));
        }
      });

      return [...otherClassSubjects, ...updatedClassSubjects];
    });

    addAudit('Subjects Assigned to Class', 'examination', `Assigned ${subjectKeys.length} subjects to class ${classId}`);
    return { success: true, message: 'শ্রেণির বিষয়সমূহ সফলভাবে সংরক্ষিত ও আপডেট হয়েছে।' };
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
      return { success: false, message: 'পূর্ণমান শূন্য বা খালি হতে পারবে না!' };
    }
    if (passMarks < 0 || passMarks > fullMarks) {
      return { success: false, message: 'পাস নম্বর অবশ্যই ০ থেকে পূর্ণমানের মধ্যে হতে হবে!' };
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

        if (sum !== fullMarks) {
          return {
            success: false,
            message: `অংশভিত্তিক পূর্ণমানের যোগফল (${sum}) মোট পূর্ণমান (${fullMarks})-এর সমান নয়!`,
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
    return { success: true, message: 'বিষয়ের পূর্ণমান ও পাস নম্বর সফলভাবে সংরক্ষিত হয়েছে।' };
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
    const targetSubject = subjects.find((s) => s.id === subjectId);
    const classAllSubjects = subjects.filter((s) => s.classId === classId);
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

      return nextResults;
    });

    addAudit(
      'Subject Examination Marks Saved',
      'examination',
      `Saved marks for subject ${targetSubject?.nameBangla || subjectId} in Exam ${examId} (Class: ${classId}, Students: ${updatedCount})`
    );

    return {
      success: true,
      message: `${updatedCount} জন শিক্ষার্থীর নম্বর সফলভাবে সংরক্ষিত হয়েছে!`,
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
    if (!student) return { success: false, message: 'শিক্ষার্থী পাওয়া যায়নি' };

    const res = saveSubjectMarksForClass(
      examId,
      student.classId,
      INITIAL_SCHOOL_INFO.currentSession,
      subjectId,
      { [studentId]: marks }
    );
    return { success: res.success, message: 'নম্বর সফলভাবে সংরক্ষিত ও আপডেট হয়েছে' };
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

  const collectFee = (receiptData: Omit<FeeReceipt, 'id' | 'receiptNo'>): FeeReceipt => {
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
    let counter = feeReceipts.length + 185;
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

    // If verified immediately, record into verified finance revenue
    if (paymentStatus === 'verified') {
      const finTx: SchoolFinanceTransaction = {
        id: `fin-${Date.now()}`,
        voucherNo: `FIN-INC-2026-${String(financeTransactions.length + 10).padStart(3, '0')}`,
        type: 'income',
        category:
          receiptData.feeType === 'examination'
            ? 'Exam Fee'
            : receiptData.feeType === 'admission'
            ? 'Admission Fee'
            : 'Tuition Fee',
        amount: receiptData.amount,
        date: receiptData.paymentDateRaw || new Date().toISOString().split('T')[0],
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

  const verifyFeeReceipt = (receiptId: string): { success: boolean; message: string } => {
    const rcpt = feeReceipts.find((r) => r.id === receiptId);
    if (!rcpt) return { success: false, message: 'Receipt not found' };

    setFeeReceipts((prev) =>
      prev.map((r) => (r.id === receiptId ? { ...r, paymentStatus: 'verified' } : r))
    );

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
      date: new Date().toISOString().split('T')[0],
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
    addAudit('Fee Receipt Reversed', 'fees', `Reversed receipt ID ${receiptId}. Reason: ${reason}`);
  };

  const disburseSalary = (paymentData: Omit<TeacherSalaryPayment, 'id' | 'voucherNo'>): TeacherSalaryPayment => {
    const voucherCounter = salaryPayments.length + 10;
    const voucherNo = `CCS-PAY-2026-${String(voucherCounter).padStart(3, '0')}`;
    const newPayment: TeacherSalaryPayment = {
      ...paymentData,
      id: `sal-${Date.now()}`,
      voucherNo,
    };

    setSalaryPayments((prev) => [newPayment, ...prev]);

    // Record expense in finance transactions
    const finTx: SchoolFinanceTransaction = {
      id: `fin-exp-${Date.now()}`,
      voucherNo: `FIN-EXP-2026-${String(financeTransactions.length + 10).padStart(3, '0')}`,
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

    addAudit(
      'Teacher Salary Disbursed',
      'payroll',
      `Voucher #${voucherNo} for ${paymentData.teacherName}. Amount: BDT ${paymentData.paidAmount} (${paymentData.monthYear}).`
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
    addAudit(
      'Exam Routine Item Added',
      'examination',
      `Exam routine for Class ${item.classId}, Subject ${item.subjectName} on ${item.date} (${item.startTime}-${item.endTime}).`
    );
    return {
      success: true,
      message: language === 'bn' ? 'পরীক্ষার রুটিন সফলভাবে সংরক্ষিত হয়েছে!' : 'Exam routine successfully saved!',
    };
  };

  const removeExamRoutineItem = (id: string) => {
    setExamRoutines((prev) => prev.filter((r) => r.id !== id));
    addAudit('Exam Routine Item Removed', 'examination', `Removed exam routine ID: ${id}`);
  };

  const addFinanceTransaction = (
    txData: Omit<SchoolFinanceTransaction, 'id' | 'voucherNo'>
  ): SchoolFinanceTransaction => {
    const count = financeTransactions.length + 10;
    const prefix = txData.type === 'income' ? 'FIN-INC-2026' : 'FIN-EXP-2026';
    const voucherNo = `${prefix}-${String(count).padStart(3, '0')}`;

    const newTx: SchoolFinanceTransaction = {
      ...txData,
      id: `fin-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      voucherNo,
    };

    setFinanceTransactions((prev) => [newTx, ...prev]);
    addAudit(
      'Finance Transaction Recorded',
      'finance',
      `${txData.type.toUpperCase()}: BDT ${txData.amount} under ${txData.category} - ${txData.description}`
    );

    return newTx;
  };

  const publishNotice = (noticeData: Omit<Notice, 'id'>) => {
    const newNotice: Notice = {
      ...noticeData,
      id: `not-${Date.now()}`,
    };
    setNotices((prev) => [newNotice, ...prev]);
    addAudit('Notice Published', 'settings', `Published notice: ${noticeData.titleBangla}`);
  };

  const updateSchedule = (newSchedule: Partial<SchoolSchedule>): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher') {
      return {
        success: false,
        message: language === 'bn'
          ? 'অননুমোদিত অ্যাক্সেস: শুধুমাত্র প্রধান শিক্ষক (Md. Sohel Rana) বা অনুমোদিত প্রশাসক বিদ্যালয় সময়সূচি পরিবর্তন করতে পারবেন।'
          : 'Unauthorized: Only the Headteacher (Md. Sohel Rana) can modify school schedule settings.',
      };
    }

    const updated: SchoolSchedule = {
      ...schedule,
      ...newSchedule,
      updatedBy: 'Md. Sohel Rana (Headteacher)',
      updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
    };
    setSchedule(updated);
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_schedule`, JSON.stringify(updated));
    addAudit(
      'School Schedule Updated',
      'settings',
      `Updated schedule timings: Open ${updated.openingTime}, Late Cutoff ${updated.studentLateCutoff}, Deadline ${updated.studentAttendanceDeadline}, Close ${updated.closingTime}, Holidays: ${updated.weeklyHolidays.join(', ')}.`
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
    addAudit('School Schedule Reset', 'settings', 'Reset schedule to official timings (Open 08:00 AM, Late 08:10 AM, Deadline 08:30 AM, Close 03:00 PM, Friday only).');
  };

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_school_profile`, JSON.stringify(schoolInfo));
    localStorage.setItem('ccs_school_profile', JSON.stringify(schoolInfo));
  }, [schoolInfo]);

  const updateSchoolProfile = (updates: Partial<SchoolProfile>): { success: boolean; message: string } => {
    if (currentRole !== 'headteacher') {
      return {
        success: false,
        message:
          language === 'bn'
            ? 'অননুমোদিত অ্যাক্সেস: শুধুমাত্র প্রধান শিক্ষক বিদ্যালয় পরিচিতি ও তথ্য পরিবর্তন করতে পারবেন।'
            : 'Unauthorized: Only the Headteacher can update school profile information.',
      };
    }

    if (updates.nameBangla !== undefined && !updates.nameBangla.trim()) {
      return { success: false, message: 'বিদ্যালয়ের বাংলা নাম খালি রাখা যাবে না।' };
    }
    if (updates.schoolCode !== undefined && !updates.schoolCode.trim()) {
      return { success: false, message: 'স্কুল কোড খালি রাখা যাবে না।' };
    }
    if (updates.emisCode !== undefined && !updates.emisCode.trim()) {
      return { success: false, message: 'ইএমআইএস (EMIS) কোড খালি রাখা যাবে না।' };
    }

    setSchoolInfo((prev) => {
      const updated: SchoolProfile = {
        ...prev,
        ...updates,
        updatedAt: new Date().toISOString().split('T')[0],
        updatedBy: 'Md. Sohel Rana (Headteacher)',
      };
      return updated;
    });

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
    if (currentRole !== 'headteacher') return;
    setSchoolInfo(INITIAL_SCHOOL_INFO);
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
    setStudents(INITIAL_STUDENTS);
    setTeachers(INITIAL_TEACHERS);
    setSubjects(INITIAL_SUBJECTS);
    setExams(INITIAL_EXAMS);
    setResults(INITIAL_RESULTS);
    setStudentAttendance(INITIAL_STUDENT_ATTENDANCE);
    setTeacherAttendance(INITIAL_TEACHER_ATTENDANCE);
    setFeeReceipts(INITIAL_FEE_RECEIPTS);
    setSalaryPayments(INITIAL_SALARY_PAYMENTS);
    setSchedule(INITIAL_SCHEDULE);
    setNotices(INITIAL_NOTICES);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setAdmissionApplications(INITIAL_ADMISSION_APPLICATIONS);
    setClassRoutines(INITIAL_CLASS_ROUTINES);
    setExamRoutines(INITIAL_EXAM_ROUTINES);
    setFinanceTransactions(INITIAL_FINANCE_TRANSACTIONS);
    addAudit('System Reset', 'settings', 'Reset database to factory seed data.');
  };

  // Certificate Actions
  const saveCertificateDraft = async (cert: Partial<OfficialCertificate>) => {
    const existingIdx = certificates.findIndex((c) => c.id === cert.id || (cert.serialNo && c.serialNo === cert.serialNo));
    let targetCert: OfficialCertificate;
    const now = new Date().toISOString();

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
        type: cert.type || 'general_testimonial',
        studentId: cert.studentId || '',
        studentNameBangla: cert.studentNameBangla || '',
        studentNameEnglish: cert.studentNameEnglish || '',
        fatherNameBangla: cert.fatherNameBangla || '',
        fatherNameEnglish: cert.fatherNameEnglish || '',
        motherNameBangla: cert.motherNameBangla || '',
        motherNameEnglish: cert.motherNameEnglish || '',
        dob: cert.dob || '',
        birthRegNo: cert.birthRegNo || '',
        rollNo: cert.rollNo || 1,
        classId: cert.classId || 'class_5',
        section: cert.section || 'A',
        session: cert.session || `${year}`,
        passingYear: cert.passingYear || `${year}`,
        gpa: cert.gpa || 5.0,
        conduct: cert.conduct || 'অত্যন্ত উত্তম',
        issueDate: cert.issueDate || now.split('T')[0],
        headteacherName: schoolInfo.headteacherNameBangla || 'মোঃ সোহেল রানা',
        headteacherDesignation: 'প্রধান শিক্ষক',
        status: cert.status || 'draft',
        purpose: cert.purpose || 'প্রাতিষ্ঠানিক প্রত্যয়নপত্র',
        ...cert,
      } as OfficialCertificate;
      setCertificates([targetCert, ...certificates]);
    }

    try {
      await fetch('/api/certificates/save-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('ccs_auth_token') || ''}`,
        },
        body: JSON.stringify(targetCert),
      });
    } catch {
      // Local fallback is already updated
    }

    addAudit('Save Certificate Draft', 'settings', `প্রত্যয়নপত্র খসড়া সংরক্ষিত: ${targetCert.serialNo}`);
    return { success: true, certificate: targetCert, message: 'প্রত্যয়নপত্রের খসড়া সফলভাবে সংরক্ষিত হয়েছে।' };
  };

  const approveCertificate = async (certificateId: string) => {
    const cert = certificates.find((c) => c.id === certificateId);
    if (!cert) return { success: false, message: 'সনদ পাওয়া যায়নি।' };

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
          Authorization: `Bearer ${localStorage.getItem('ccs_auth_token') || ''}`,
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
    return { success: true, message: 'প্রধান শিক্ষক কর্তৃক প্রত্যয়নপত্র সফলভাবে অনুমোদিত হয়েছে।' };
  };

  const generateClass5CertificatesBatch = async () => {
    const class5Students = students.filter((s) => s.classId === 'class_5');
    if (class5Students.length === 0) {
      return { success: false, count: 0, message: 'পঞ্চম শ্রেণিতে কোনো শিক্ষার্থী নিবন্ধিত পাওয়া যায়নি।' };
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
          purpose: 'ষষ্ঠ শ্রেণিতে ভর্তির প্রত্যয়ন ও প্রশংসাপত্র',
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
      message: `${newDrafts.length} টি পঞ্চম শ্রেণির প্রশংসাপত্র ও প্রত্যয়নপত্রের খসড়া তৈরি করা হয়েছে। প্রধান শিক্ষক অনুমোদন দিলে প্রিন্ট করা যাবে।`,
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
          Authorization: `Bearer ${localStorage.getItem('ccs_auth_token') || ''}`,
        },
        body: JSON.stringify(newWaiver),
      });
    } catch {
      // Local state is already updated
    }

    addAudit('Fee Waiver Approved', 'fees', `${waiver.studentName}-এর জন্য বিশেষ ফি মওকুফ অনুমোদিত।`);
    return { success: true, message: 'ফি মওকুফ সফলভাবে অনুমোদিত হয়েছে।' };
  };

  const verifyExamFeeEligibility = async (studentId: string, examId: string) => {
    // 1. Check if waiver exists
    const waiver = feeWaivers.find(
      (w) => w.studentId === studentId && (w.examId === examId || !w.examId) && w.status === 'active'
    );
    if (waiver) {
      return { eligible: true, reason: `প্রধান শিক্ষক কর্তৃক বিশেষ ফি মওকুফ অনুমোদিত (${waiver.reason})।`, isWaiver: true };
    }

    // 2. Check if exam fee is paid in fee receipts
    const receipt = feeReceipts.find(
      (r) =>
        r.studentId === studentId &&
        (r.feeType === 'examination' || r.feeCategoryNames.some((c) => c.includes('পরীক্ষা') || c.toLowerCase().includes('exam'))) &&
        !r.isReversed
    );

    if (receipt) {
      return { eligible: true, reason: `পরীক্ষার ফি পরিশোধিত (রসিদ নং: ${receipt.receiptNo})।`, isWaiver: false };
    }

    return {
      eligible: false,
      reason: 'পরীক্ষার ফি বকেয়া রয়েছে অথবা ফি মওকুফ অনুমোদন করা হয়নি। ফি পরিশোধ সাপেক্ষে প্রবেশপত্র আনলক হবে।',
      isWaiver: false,
    };
  };

  const autoGenerateClassRoutine = (classId: string, section: string) => {
    const classSubjects = subjects.filter((s) => s.classId === classId);
    if (classSubjects.length === 0) {
      return { success: false, generatedCount: 0, conflictReport: null, message: 'এই শ্রেণির কোনো বিষয় কনফিগার করা নেই।' };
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
            teacherName: assignedTeacher.nameBangla,
            otherClass: teacherOverlap.classId,
            message: `${assignedTeacher.nameBangla} শিক্ষক ${day} দিন ${timing.period} পিরিয়ডে অন্য শ্রেণিতে নির্ধারিত রয়েছেন।`,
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
    addAudit('Auto Class Routine', 'routine', `${classId} (${section}) শ্রেণির সাপ্তাহিক রুটিন অটো-জেনারেট করা হয়েছে।`);

    return {
      success: true,
      generatedCount: generated.length,
      conflictReport: conflicts.length > 0 ? { hasConflicts: true, conflicts } : { hasConflicts: false, conflicts: [] },
      message: `${generated.length} টি পিরিয়ডের স্বয়ংক্রিয় রুটিন তৈরি করা হয়েছে। ${conflicts.length > 0 ? `(${conflicts.length} টি সম্ভাব্য শিক্ষক সংঘর্ষ চিহ্নিত)` : ''}`,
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
      return { success: false, updatedCount: 0, message: 'এই শ্রেণির কোনো ফলাফল পাওয়া যায়নি।' };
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
    addAudit('Assign Merit Rolls', 'examination', `${classId} শ্রেণিতে মেধা অনুসারে নতুন রোল নম্বর নির্ধারিত হয়েছে।`);

    return {
      success: true,
      updatedCount: sorted.length,
      message: `${sorted.length} জন শিক্ষার্থীর মেধানুযায়ী নতুন রোল নম্বর সফলভাবে নির্ধারণ করা হয়েছে।`,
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
      const reviewerName = options?.reviewerName || (currentRole === 'headteacher' ? 'মোঃ সোহেল রানা (প্রধান শিক্ষক)' : 'পর্যালোচক');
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
        setCurrentRole,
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
        saveStudentAttendance,
        teacherCheckIn,
        teacherCheckOut,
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
        bulkSaveClassSubjects,
        copySubjectsFromClass,
        copyForwardAcademicYear,
        subjectChangeHistory,
        fetchSubjectChangeHistory,
        promoteStudents,
        collectFee,
        verifyFeeReceipt,
        reverseFeeReceipt,
        disburseSalary,
        addClassRoutineItem,
        removeClassRoutineItem,
        addExamRoutineItem,
        removeExamRoutineItem,
        addFinanceTransaction,
        publishNotice,
        updateSchedule,
        resetScheduleToOfficial,
        customLogoUrl,
        setCustomLogoUrl,
        currentUser,
        isAuthenticated,
        loginUser,
        logoutUser,
        teacherAccounts,
        toggleTeacherAccountStatus,
        exportBackupJson,
        importBackupJson,
        resetToDefaultData,

        // Profile Management & Document Vault
        staffMembers,
        guardianProfiles,
        managedDocuments,
        pendingProfileSubmissions,
        profileNotifications,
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

        // Advanced Attendance, Face Biometrics & Geofencing
        faceEnrollments,
        enrollFaceIdentity,
        deleteFaceIdentity,
        campusConfig,
        updateCampusConfig,
        autoAbsenceLogs,
        runAutoAbsenceScheduleNow,
        correctAttendanceRecord,
        assignStudentGroup,
        bulkAssignStudentGroup,
        recordVerifiedAttendance,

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

        t,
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
