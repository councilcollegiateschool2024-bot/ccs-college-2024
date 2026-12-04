export type UserRole = 
  | 'admin'
  | 'headteacher' 
  | 'assistant_headteacher' 
  | 'teacher' 
  | 'staff'
  | 'student' 
  | 'guardian';

export type Language = 'bn' | 'en';

export interface BangladeshAddress {
  division: string;
  district: string;
  upazila: string;
  postOffice: string;
  village: string;
}

export interface Student {
  id: string;
  admissionNo: string;
  rollNo: number;
  nameBangla: string;
  nameEnglish: string;
  classId: string;
  section: string;
  group?: 'Group A' | 'Group B' | null;
  session: string; // e.g. "2025", "2026"
  gender: 'male' | 'female' | 'other';
  dob: string; // YYYY-MM-DD
  bloodGroup?: string;
  admissionDate: string;
  photoUrl?: string;
  fatherName: string;
  fatherNameBangla?: string;
  fatherNameEnglish?: string;
  motherName: string;
  motherNameBangla?: string;
  motherNameEnglish?: string;
  birthRegNo?: string;
  birthCertificateImage?: string;
  birthCertificateFileName?: string;
  fatherNid?: string; // পিতার জাতীয় পরিচয়পত্র
  fatherNidImage?: string;
  motherNid?: string; // মাতার জাতীয় পরিচয়পত্র
  motherNidImage?: string;
  signatureUrl?: string;
  guardianName: string;
  guardianRelation: string;
  mobile: string;
  studentMobile?: string;
  guardianMobile?: string;
  presentAddress: string;
  permanentAddress: string;
  presentAddressObj?: BangladeshAddress;
  permanentAddressObj?: BangladeshAddress;
  sameAsPresentAddress?: boolean;
  status: 'active' | 'inactive' | 'suspended' | 'archived' | 'deleted' | 'graduated' | 'transferred' | 'withdrawn' | 'repeated';
  previousRolls?: Record<string, number>; // session -> roll
  religion?: 'Islam' | 'Hinduism' | 'Christianity' | 'Buddhism' | 'Other';
  nationality?: string;
  isDisabled?: boolean;
  previouslyStudiedElsewhere?: boolean;
  previousSchoolName?: string;
  tuitionFee?: number;
  examinationFee?: number;
  otherFees?: number;
  applicationId?: string;
}

export interface TeacherPermissions {
  canMarkAttendance: boolean;
  canInputMarks: boolean;
  canCollectFees: boolean;
  canManageSchedule: boolean;
}

export interface Teacher {
  id: string;
  employeeId: string;
  nameBangla: string;
  nameEnglish: string;
  designation: string; // 'Headteacher', 'Senior Teacher', 'Assistant Teacher', etc.
  mobile: string;
  phone?: string;
  email: string;
  nidNo?: string;
  birthCertificateNo?: string;
  signatureUrl?: string;
  presentAddress?: string;
  permanentAddress?: string;
  presentAddressObj?: BangladeshAddress;
  permanentAddressObj?: BangladeshAddress;
  sameAsPresentAddress?: boolean;
  joiningDate?: string;
  joinDate?: string;
  department?: string;
  bankAccountNo?: string;
  qualification?: string;
  photoUrl?: string;
  subjectsTaught?: string[];
  qualifications?: string;
  publicBio?: string;
  isPubliclyVisible?: boolean;
  isPhonePublic?: boolean;
  passwordHash?: string;
  lastLogin?: string;
  assignedClasses?: Array<{
    classId: string;
    section: string;
    group?: 'Group A' | 'Group B' | null;
    subject: string;
  }>;
  basicSalary: number;
  houseRent: number;
  medicalAllowance: number;
  travelAllowance?: number; // যাতায়াত ভাতা
  otherAllowance: number;
  deductions: number;
  status?: 'active' | 'inactive' | 'suspended' | 'archived' | 'deleted';
  role?: UserRole;
  isSubAccountDisabled?: boolean;
  permissions?: TeacherPermissions;
  accountDeleted?: boolean;
  deletedAt?: string;
}

export type AttendanceStatus = 'not_marked' | 'present' | 'absent' | 'late' | 'excused' | 'leave';

export interface StudentAttendanceAudit {
  modifiedBy: string;
  modifiedById?: string;
  oldStatus: AttendanceStatus;
  newStatus: AttendanceStatus;
  timestamp: string;
  reason: string;
}

export type AttendanceSource = 'QR Attendance' | 'Manual Attendance';

export interface StudentAttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  classId: string;
  section: string;
  group?: 'Group A' | 'Group B' | null;
  studentId: string;
  studentName?: string;
  rollNo: number;
  status: AttendanceStatus;
  timeIn?: string;
  remarks?: string;
  markedBy: string;
  verifiedBy?: 'qr_scan' | 'qr_gps' | 'headteacher_override' | 'auto_absence' | 'manual';
  source?: AttendanceSource;
  gpsDistanceMeters?: number;
  gpsAccuracyMeters?: number;
  deviceLat?: number;
  deviceLng?: number;
  verifiedAt?: string;
  lateMinutes?: number;
  wasOriginallyAutoAbsent?: boolean;
  originalAbsenceAt?: string;
  auditTrail?: StudentAttendanceAudit[];
}

export interface TeacherAttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  teacherId: string;
  teacherName: string;
  checkInTime?: string; // HH:mm
  timeIn?: string; // alias for compatibility
  checkOutTime?: string; // HH:mm
  status: 'not_marked' | 'present' | 'late' | 'absent' | 'on_leave';
  lateMinutes: number;
  durationHours: number;
  overtimeMinutes?: number;
  overtimeHours?: number;
  expectedClosingTime?: string;
  verifiedBy?: 'qr_scan' | 'qr_gps' | 'headteacher_override' | 'auto_absence' | 'manual';
  source?: AttendanceSource;
  gpsDistanceMeters?: number;
  remarks?: string;
  wasOriginallyAutoAbsent?: boolean;
  originalAbsenceAt?: string;
  auditTrail?: Array<{
    modifiedBy: string;
    modifiedById?: string;
    oldStatus?: string;
    newStatus?: string;
    timestamp: string;
    reason: string;
  }>;
}

export interface StaffAttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  staffId: string;
  staffName: string;
  designation?: string;
  checkInTime?: string; // HH:mm
  timeIn?: string; // alias for compatibility
  checkOutTime?: string; // HH:mm
  status: 'not_marked' | 'present' | 'late' | 'absent' | 'on_leave';
  lateMinutes: number;
  durationHours: number;
  overtimeMinutes?: number;
  overtimeHours?: number;
  expectedClosingTime?: string;
  verifiedBy?: 'qr_scan' | 'qr_gps' | 'headteacher_override' | 'auto_absence' | 'manual';
  gpsDistanceMeters?: number;
  remarks?: string;
  wasOriginallyAutoAbsent?: boolean;
  originalAbsenceAt?: string;
  auditTrail?: Array<{
    modifiedBy: string;
    oldStatus?: string;
    newStatus?: string;
    timestamp: string;
    reason: string;
  }>;
}

export interface UserQRCodeData {
  userId: string;
  userType: 'student' | 'teacher' | 'staff';
  token: string;
  qrString: string;
  hash: string;
  version: number;
  generatedAt: string;
  isRevoked: boolean;
}

export interface CampusLocationConfig {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  campusName: string;
  campusNameBn: string;
  address: string;
  gpsEnabled?: boolean;
  officialBypassEnabled?: boolean;
  bypassAllowedRoles?: Array<'headteacher' | 'admin' | 'assistant_headteacher'>;
  lastUpdated?: string;
  updatedBy?: string;
}

export interface AutoAbsenceLog {
  id: string;
  timestamp: string;
  date: string;
  target: 'students' | 'teachers' | 'staff' | 'all';
  unmarkedFound: number;
  markedAbsent: number;
  markedLeave: number;
  teacherUnmarkedFound?: number;
  teacherMarkedAbsent?: number;
  teacherMarkedLeave?: number;
  staffUnmarkedFound?: number;
  staffMarkedAbsent?: number;
  staffMarkedLeave?: number;
  details: string;
  executedBy: string;
}

export interface SubjectMarks {
  cq?: number; // Creative Question / Written (লিখিত)
  written?: number; // Written alias
  mcq?: number; // Multiple Choice (এমসিকিউ)
  practical?: number; // Practical (ব্যবহারিক)
  continuousAssessment?: number; // Continuous Assessment (ধারাবাহিক মূল্যায়ন)
  oral?: number; // Oral / Viva (মৌখিক)
  total: number;
  fullMarks?: number; // Stored historical full marks at the time of the exam
  passMarks?: number;
  grade: string; // A+, A, A-, B, C, D, F, or 'Pending'
  gpa: number; // 5.0, 4.0, etc.
  pass: boolean;
  isIncomplete?: boolean; // When marks are pending or not yet entered
}

export interface StudentResult {
  id: string;
  examId: string;
  studentId: string;
  studentNameBangla: string;
  studentNameEnglish: string;
  rollNo: number;
  classId: string;
  section: string;
  session: string;
  subjectMarks: Record<string, SubjectMarks>; // subjectId -> marks
  totalMarks: number;
  gpa: number;
  grade: string;
  meritPosition?: number;
  passStatus: boolean;
  remarks: string;
  publishedDate: string;
}

export type ExamScheduleStatus = 'draft' | 'scheduled' | 'ongoing' | 'completed' | 'published' | 'postponed' | 'cancelled';
export type ResultPublicationStatus = 'draft' | 'scheduled' | 'published' | 'postponed';

export interface ExamDateChangeRecord {
  id: string;
  timestamp: string;
  changedBy: string;
  field: string;
  fieldNameBangla: string;
  oldValue: string;
  newValue: string;
  reason: string;
}

export interface ResultPublicationAuditRecord {
  id: string;
  timestamp: string;
  status: ResultPublicationStatus;
  authorizedBy: string;
  reason?: string;
  note?: string;
}

export interface Exam {
  id: string;
  nameBangla: string;
  nameEnglish: string;
  session: string;
  term: 'first_terminal' | 'second_terminal' | 'pre_test' | 'annual' | 'test' | 'model_test' | 'half_yearly' | 'other';
  startDate: string;
  endDate: string;
  status: ExamScheduleStatus;
  classes: string[];

  // Comprehensive Date Management (All 10 required dates)
  routinePublicationDate?: string;
  admitCardDistributionDate?: string;
  marksEntryStartDate?: string;
  marksEntryDeadline?: string;
  resultPreparationDate?: string;
  resultPublicationDate?: string;

  // Publication State
  publicationStatus?: ResultPublicationStatus;
  isResultPublished?: boolean;
  publishedAt?: string;
  publishedBy?: string;

  // Cancellation & Postponement
  isCancelled?: boolean;
  cancellationReason?: string;
  cancellationDate?: string;
  cancellationBy?: string;

  isPostponed?: boolean;
  postponementReason?: string;
  postponementDate?: string;
  postponedBy?: string;

  // Conflict Overrides
  hasHolidayConflict?: boolean;
  holidayConflictOverrideReason?: string;
  hasScheduleOverlap?: boolean;
  scheduleOverlapOverrideReason?: string;

  // Audit Trails
  changeHistory?: ExamDateChangeRecord[];
  publicationHistory?: ResultPublicationAuditRecord[];
}

export interface SubjectConfig {
  id: string;
  nameBangla: string;
  nameEnglish: string;
  code: string;
  classId: string;
  academicYear?: string; // '2026', '2025', '2027'
  examId?: string; // 'all' or specific exam ID
  fullMarks: number;
  passMarks: number;
  // Assessment Components
  hasCq: boolean; // Creative / Written
  cqFull?: number;
  cqPass?: number;
  hasWritten?: boolean; // Synonym for hasCq
  writtenFull?: number;
  writtenPass?: number;
  hasMcq: boolean; // Multiple Choice
  mcqFull?: number;
  mcqPass?: number;
  hasPractical: boolean; // Practical Lab
  practicalFull?: number;
  practicalPass?: number;
  hasContinuousAssessment?: boolean; // ধারাবাহিক মূল্যায়ন
  continuousAssessmentFull?: number;
  continuousAssessmentPass?: number;
  hasOral?: boolean; // মৌখিক / ভাইভা
  oralFull?: number;
  oralPass?: number;
  // Attributes & Groups
  isOptional?: boolean;
  subjectType?: 'compulsory' | 'optional' | 'additional';
  groupScope?: 'all' | 'Group A' | 'Group B';
  order?: number;
  isActive?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SubjectChangeHistoryRecord {
  id: string;
  timestamp: string;
  editorName: string;
  editorRole: string;
  classId: string;
  academicYear: string;
  examId?: string;
  subjectId: string;
  subjectNameBangla: string;
  fieldName: string;
  fieldNameBangla: string;
  oldValue: any;
  newValue: any;
  reason?: string;
}

export interface ClassSubjectExamConfig {
  id: string; // e.g. "cfg-2026-class_6-all"
  academicYear: string;
  classId: string;
  examId: string; // 'all' or specific exam id
  subjects: SubjectConfig[];
  updatedAt: string;
  updatedBy: string;
  history?: SubjectChangeHistoryRecord[];
}

export interface FeeItemBreakdown {
  name: string;
  amount: number;
}

export interface FeeReceipt {
  id: string;
  receiptNo: string; // e.g. "CCS-REC-2026-0182"
  studentId: string;
  studentName: string;
  studentNameEnglish?: string;
  admissionNo: string;
  classId: string;
  section: string;
  rollNo: number;
  session?: string;
  date: string; // DD-MM-YYYY formatted
  paymentDateRaw?: string; // YYYY-MM-DD
  
  // Financial breakdown required by school audit
  feeItems?: FeeItemBreakdown[];
  feeCategoryNames: string[];
  totalCharged: number; // মোট ধার্যকৃত ফি
  previousDue: number; // পূর্ববর্তী বকেয়া
  discountOrWaiver: number; // অনুমোদিত বিশেষ ছাড় / মওকুফ
  grossPayable: number; // মোট প্রদেয়
  amount: number; // বর্তমান আদায়কৃত অর্থ
  remainingDue: number; // অবশিষ্ট বকেয়া
  
  // Specific Fee categories
  feeType?: 'tuition' | 'examination' | 'admission' | 'other' | 'composite';
  tuitionAmount?: number;
  examinationAmount?: number;
  otherAmount?: number;

  // Payment Details
  paymentMethod: 'cash' | 'bkash' | 'nagad' | 'rocket' | 'bank';
  paymentStatus?: 'verified' | 'pending';
  transactionId?: string;
  senderPhone?: string;
  senderName?: string;
  note?: string;

  // Actual Authorized Collector Information
  collectorName: string;
  collectorDesignation: string;
  collectorSchool: string;
  collectorRole: string;

  isReversed?: boolean;
  reverseReason?: string;
  reversedBy?: string;
  reversedAt?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
  deletionReason?: string;
}

export interface AdmissionApplication {
  id: string;
  applicationId: string; // e.g. "ADM-2026-0042"
  studentName: string;
  studentNameEnglish?: string;
  birthRegNo?: string;
  birthCertificateImage?: string;
  birthCertificateFileName?: string;
  fatherName: string;
  fatherNameEnglish?: string;
  fatherNameBangla?: string;
  fatherNid?: string;
  fatherNidImage?: string;
  motherName: string;
  motherNameEnglish?: string;
  motherNameBangla?: string;
  motherNid?: string;
  motherNidImage?: string;
  guardianName?: string;
  photoUrl?: string;
  dob: string;
  presentAddress: string;
  permanentAddress: string;
  presentAddressObj?: BangladeshAddress;
  permanentAddressObj?: BangladeshAddress;
  sameAsPresentAddress?: boolean;
  religion: 'Islam' | 'Hinduism' | 'Christianity' | 'Buddhism' | 'Other';
  nationality: string;
  mobile: string;
  gender: 'male' | 'female' | 'other';
  bloodGroup?: string;
  isDisabled: boolean;
  previouslyStudiedElsewhere: boolean;
  previousSchoolName?: string;
  tuitionFee: number;
  examinationFee: number;
  otherFees: number;
  totalAdmissionFees: number;
  admissionDate: string;
  classId: string;
  section?: string;
  rollNo?: number;
  session?: string;
  status: 'pending' | 'under_review' | 'approved' | 'rejected';
  submittedAt: string;
  approvedStudentId?: string;
  applicantUserId?: string;
  applicantMobile?: string;
  allowApplicantEdit?: boolean;
  reviewedBy?: string;
  reviewedAt?: string;
  decisionNotes?: string;
  receivedDocuments?: {
    birthCertificate: boolean;
    guardianNid?: boolean;
    previousTcOrReport: boolean;
    passportPhotos: boolean;
  };
  remarks?: string;
}

export interface ClassRoutineItem {
  id: string;
  classId: string;
  section: string;
  dayOfWeek: 'Saturday' | 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday';
  period: number;
  periodNumber?: number;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  roomNo: string;
}

export interface ExamRoutineItem {
  id: string;
  examId: string;
  examName?: string;
  classId: string;
  date: string; // YYYY-MM-DD
  dayName?: string;
  startTime: string; // HH:mm or HH:mm AM/PM
  endTime: string; // HH:mm or HH:mm AM/PM
  subjectId: string;
  subjectName: string;
  subjectBangla?: string;
  subjectEnglish?: string;
  roomNo: string;
  invigilatorTeacherId?: string;
  invigilatorTeacherName?: string;
  status?: 'scheduled' | 'off' | 'postponed' | 'rescheduled';
  isPostponed?: boolean;
  isSpecialChanged?: boolean;
  specialChangeReason?: string;
  previousDate?: string;
  previousStartTime?: string;
  previousEndTime?: string;
}

export interface ExamRoutineClassStatus {
  status: 'active' | 'off' | 'postponed';
  reason?: string;
  effectiveDate?: string;
  resumedNewStartDate?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export type ExamRoutineWorkflowStatus =
  | 'draft'
  | 'review'
  | 'pending_approval'
  | 'approved'
  | 'published'
  | 'postponed';

export interface ExamRoutineApprovalHistoryEntry {
  id: string;
  timestamp: string;
  fromStatus: string;
  toStatus: ExamRoutineWorkflowStatus | string;
  version: number;
  actorName: string;
  actorRole: UserRole;
  note: string;
}

export interface ExamRoutineVersionSnapshot {
  version: number;
  routineCode: string;
  status: ExamRoutineWorkflowStatus;
  createdAt: string;
  createdBy: string;
  approvedAt?: string;
  approvedBy?: string;
  publishedAt?: string;
  publishedBy?: string;
  reason: string;
  startDate: string;
  endDate: string;
  defaultStartTime: string;
  defaultEndTime: string;
  entryTime: string;
  examCenterBangla: string;
  examCenterEnglish: string;
  defaultRoomNo: string;
  classId?: string;
  examFee?: number;
  classIds: string[];
  classFees: Record<string, number>;
  classRoomMap?: Record<string, string>;
  instructionsBangla: string[];
  instructionsEnglish: string[];
  classStatuses: Record<string, ExamRoutineClassStatus>;
  slots: ExamRoutineItem[];
}

export interface ExamRoutineRevisionEntry {
  id: string;
  timestamp: string;
  actionType:
    | 'create'
    | 'update'
    | 'review'
    | 'submit_approval'
    | 'approve'
    | 'publish'
    | 'new_revision'
    | 'class_off'
    | 'class_postpone'
    | 'class_resume'
    | 'special_subject_change';
  classId?: string;
  subjectId?: string;
  subjectName?: string;
  version?: number;
  summary: string;
  reason: string;
  changedBy: string;
  oldValue?: string;
  newValue?: string;
  notifySent?: boolean;
}

export interface ExamRoutineMasterConfig {
  id: string;
  routineCode?: string; // Unique Routine ID e.g. CCS-RTN-2026-001
  examId: string;
  classId?: string; // When set, represents an independent class-wise routine record
  examFee?: number;
  examNameBangla: string;
  examNameEnglish: string;
  session: string;
  startDate: string;
  endDate: string;
  defaultStartTime: string;
  defaultEndTime: string;
  entryTime: string;
  examCenterBangla: string;
  examCenterEnglish: string;
  defaultRoomNo: string;
  classIds: string[];
  classFees: Record<string, number>;
  classRoomMap?: Record<string, string>;
  instructionsBangla: string[];
  instructionsEnglish: string[];
  status: ExamRoutineWorkflowStatus;
  currentVersion?: number;
  approvedVersion?: number;
  publishedVersion?: number;
  createdBy: string;
  createdByRole: UserRole;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  submittedBy?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  publishedBy?: string;
  publishedAt?: string;
  lastRevisionReason?: string;
  slots?: ExamRoutineItem[];
  publishedSlots?: ExamRoutineItem[];
  classStatuses: Record<string, ExamRoutineClassStatus>;
  revisionHistory: ExamRoutineRevisionEntry[];
  approvalHistory?: ExamRoutineApprovalHistoryEntry[];
  versions?: ExamRoutineVersionSnapshot[];
}

export interface SchoolFinanceTransaction {
  id: string;
  voucherNo: string;
  type: 'income' | 'expense';
  category: string;
  amount: number;
  date: string;
  description: string;
  enteredBy: string;
  isVerified: boolean;
  paymentMethod: 'cash' | 'bkash' | 'nagad' | 'bank';
  referenceId?: string;
  referenceNo?: string;
}

export interface TeacherSalaryPayment {
  id: string;
  voucherNo: string;
  teacherId: string;
  teacherName: string;
  designation: string;
  monthYear: string; // "May 2026"
  paymentDate: string;
  basicSalary: number;
  houseRent?: number;
  medicalAllowance?: number;
  travelAllowance?: number;
  otherAllowance?: number;
  allowances: number;
  grossSalary?: number;
  deductions: number;
  netPayable: number;
  paidAmount: number;
  paymentMethod: 'cash' | 'bank' | 'bkash';
  status: 'paid' | 'partial' | 'pending';
  remarks?: string;
}

export interface SchoolSchedule {
  openingTime: string; // "08:00"
  teacherOpeningTime?: string; // "08:00"
  closingTime: string; // "15:00" (03:00 PM)
  teacherClosingTime?: string; // "15:00" (03:00 PM)
  dailyWorkingHours?: number; // Derived or explicit daily hours
  studentAttendanceStart: string; // "07:30"
  studentLateCutoff: string; // "08:10"
  teacherLateCutoff: string; // "08:10"
  studentAttendanceDeadline: string; // "08:30"
  teacherAttendanceDeadline: string; // "08:30"
  qrStartTime?: string; // "07:30"
  qrEndTime?: string; // "08:30"
  qrTimeLimitEnabled?: boolean;
  weeklyHolidays: string[]; // ["Friday"]
  timeZone: string; // "Asia/Dhaka"
  effectiveDate: string;
  updatedBy: string;
  updatedAt: string;
}

export interface Notice {
  id: string;
  titleBangla: string;
  titleEnglish: string;
  contentBangla: string;
  contentEnglish: string;
  date: string;
  createdAt?: string;
  updatedAt?: string;
  republishedAt?: string;
  category?: string;
  targetAudience: 'all' | 'teachers' | 'students' | 'guardians' | 'class';
  targetClass?: string;
  isUrgent: boolean;
  authorName: string;
  attachmentName?: string;
  approvalStatus?: 'approved' | 'pending' | 'rejected';
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  submittedByRole?: UserRole;
  submittedByUserId?: string;
  sendSmsRequested?: boolean;
  smsSentAt?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userRole: UserRole;
  userName: string;
  action: string;
  module:
    | 'admission'
    | 'attendance'
    | 'examination'
    | 'fees'
    | 'payroll'
    | 'settings'
    | 'promotion'
    | 'finance'
    | 'routine';
  details: string;
}

export interface ApprovedPost {
  id: string;
  designationBangla: string; // 'প্রধান শিক্ষক'
  designationEnglish: string; // 'Headteacher'
  postCount: number; // 1
  scaleGrade?: string;
  category?: 'administrative' | 'teaching' | 'support' | string;
  remarks?: string;
}

export interface SchoolProfile {
  nameBangla: string; // "কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ"
  nameEnglish: string; // "Council Collegiate School and College"
  shortName: string; // "CCS"
  schoolCode: string; // "491957"
  emisCode: string; // "00702040143"
  divisionBangla: string; // "রংপুর"
  divisionEnglish: string; // "Rangpur"
  districtBangla: string; // "ঠাকুরগাঁও"
  districtEnglish: string; // "Thakurgaon"
  upazilaBangla: string; // "রাণীশংকৈল"
  upazilaEnglish: string; // "Ranishankail"
  clusterBangla: string; // "কাদিহাট"
  clusterEnglish: string; // "Kadihat"
  unionWardBangla: string; // "১নং ধর্মগড়"
  unionWardEnglish: string; // "No. 1 Dharmagarh"
  institutionTypeBangla: string; // "কিন্ডারগার্টেন"
  institutionTypeEnglish: string; // "Kindergarten"
  headteacherNameBangla: string; // "মোঃ সোহেল রানা"
  headteacherNameEnglish: string; // "Md. Sohel Rana"
  established: number; // 2024
  addressBangla: string;
  addressEnglish: string;
  phone: string;
  mobile: string;
  bkashSendMoney: string;
  email: string;
  currency: string;
  currentSession: string;
  approvedPosts: ApprovedPost[];
  latitude?: number;
  longitude?: number;
  geofenceRadiusMeters?: number;
  headteacherSignatureUrl?: string | null;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ReceivedDocumentItem {
  id: string;
  nameBangla: string;
  nameEnglish: string;
  received: boolean;
  required: boolean;
  notes?: string;
}

export interface ReceivedDocumentRecord {
  id: string;
  trackingNumber: string; // e.g. "CCS-DOC-2026-0042"
  applicationId?: string;
  studentId?: string;
  studentNameBangla: string;
  studentNameEnglish: string;
  fatherName: string;
  motherName?: string;
  mobile: string;
  classId: string;
  section?: string;
  session: string;
  receivedDate: string; // YYYY-MM-DD
  receiverName: string;
  receiverDesignation: string;
  verifiedByHeadteacher: boolean;
  documents: {
    birthCertificate: boolean;
    guardianNid: boolean;
    previousTcOrReport: boolean;
    passportPhotos: boolean;
    characterCertificate?: boolean;
    previousMarksheet?: boolean;
    medicalFitness?: boolean;
  };
  customDocuments?: ReceivedDocumentItem[];
  copy1Title: string; // "OFFICE COPY (অফিস কপি)"
  copy2Title: string; // "STUDENT / GUARDIAN COPY (শিক্ষার্থী / অভিভাবক কপি)"
  remarks: string;
  status: 'verified' | 'provisional' | 'incomplete';
  history: Array<{
    timestamp: string;
    action: string;
    modifiedBy: string;
    details: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface LocationVerificationResult {
  latitude: number;
  longitude: number;
  accuracy: number;
  distanceMeters: number;
  isWithinGeofence: boolean;
  schoolLatitude: number;
  schoolLongitude: number;
  allowedRadiusMeters: number;
  timestamp: string;
  status: 'verified' | 'outside_area' | 'permission_denied' | 'gps_unavailable' | 'manual_override';
  message: string;
  manualOverrideReason?: string;
}

export type OfficialExamType =
  | '1st Terminal Examination'
  | '2nd Terminal Examination'
  | 'Pre-test Examination'
  | 'Final Examination';

export interface AutomatedExamConfig {
  id: string;
  examType: OfficialExamType;
  session: string;
  classIds: string[];
  selectedSubjectIds: string[];
  startDate: string;
  endDate: string;
  startTime: string; // e.g. "10:00 AM"
  durationMinutes: number; // e.g. 150
  breakMinutes: number; // e.g. 15
  excludeFriday: boolean;
  status: 'draft' | 'pending_approval' | 'published';
  slots: ExamRoutineSlot[];
}

export interface ExamRoutineSlot {
  id: string;
  examType: OfficialExamType;
  classId: string;
  subjectId: string;
  subjectName: string;
  date: string;
  dayName: string;
  startTime: string;
  endTime: string;
  roomNo: string;
  invigilatorTeacherId?: string;
  invigilatorName?: string;
  conflictWarning?: string;
}

export interface AutomatedClassRoutineConfig {
  classId: string;
  section: string;
  selectedSubjectIds: string[];
  periodsPerDay: number; // 6
  startTime: string; // "08:30"
  periodDurationMinutes: number; // 45
  tiffinBreakAfterPeriod: number; // 3
  tiffinDurationMinutes: number; // 30
  status: 'draft' | 'pending_approval' | 'published';
}

export interface RoutineConflictReport {
  hasConflicts: boolean;
  conflicts: Array<{
    id: string;
    type: 'teacher_double_booking' | 'overlapping_period' | 'missing_subject' | 'duplicate_subject';
    message: string;
    severity: 'error' | 'warning';
    affectedIds: string[];
  }>;
}

export interface AuthSession {
  token: string;
  userId: string;
  name: string;
  role: UserRole;
  mobile: string;
  loginTime: string;
  expiresAt: string;
}

export interface LoginHistoryItem {
  id: string;
  timestamp: string;
  mobile: string;
  userName: string;
  role: UserRole;
  ip: string;
  device: string;
  action: 'login' | 'logout' | 'mobile_change' | 'password_change' | 'failed_attempt';
  status: 'success' | 'failed';
  details?: string;
}

// Student Certificates & Documents
export type CertificateType =
  | 'birth_certificate'
  | 'transfer_certificate'
  | 'testimonial'
  | 'character_certificate'
  | 'achievement'
  | 'sports'
  | 'medical'
  | 'marksheet'
  | 'other';

export interface StudentCertificate {
  id: string;
  studentId: string;
  title: string;
  type: CertificateType;
  fileData: string; // Base64 data URL
  fileName: string;
  fileSize: number;
  mimeType: string; // 'image/jpeg', 'image/png', 'image/webp', 'application/pdf'
  issueDate?: string;
  uploadDate: string;
  notes?: string;
  uploadedBy: string;
}

// Parent / Guardian ID Cards
export type GuardianType = 'father' | 'mother' | 'guardian';
export type CardDocType = 'nid' | 'smart_card' | 'passport' | 'birth_registration' | 'other';

export interface GuardianIdCard {
  id: string;
  studentId: string;
  guardianType: GuardianType;
  guardianName: string;
  relationship: string;
  cardType: CardDocType;
  cardNumber?: string;
  frontImage: string; // Base64 data URL
  backImage?: string; // Base64 data URL (optional)
  notes?: string;
  uploadDate: string;
  uploadedBy: string;
}

// Automated Admit Card Maker
export type AdmitCardLayout = 'single_per_page' | 'two_per_page';

export interface AdmitCardRecord {
  id: string;
  admitCardNo: string; // e.g. "ADM-2026-06-001"
  studentId: string;
  admissionNo?: string;
  dob?: string;
  studentNameBangla: string;
  studentNameEnglish: string;
  fatherNameBangla?: string;
  fatherNameEnglish?: string;
  motherNameBangla?: string;
  motherNameEnglish?: string;
  rollNo: number;
  classId: string;
  section: string;
  session: string;
  examId: string;
  examNameBangla: string;
  examNameEnglish: string;
  examTypeBangla?: string;
  examTypeEnglish?: string;
  startDate: string;
  endDate: string;
  examCenter: string;
  roomNo?: string;
  instructions: string[];
  includeRoutine?: boolean;
  routineSlots?: ExamRoutineItem[];
  photoUrl?: string;
  generatedAt: string;
  generatedBy: string;
}

// ---------------- OFFICIAL CERTIFICATES & ADMISSION TESTIMONIALS ----------------
export type OfficialCertificateType =
  | 'study_certificate'
  | 'general_testimonial'
  | 'character_certificate'
  | 'transfer_certificate'
  | 'class_five_six_transfer';

export interface OfficialCertificate {
  id: string;
  serialNo: string; // e.g. "CCS-CERT-2026-001" or "CCS-C5-2026-001"
  type: OfficialCertificateType;
  studentId: string;
  gender?: 'male' | 'female' | 'other' | string;
  studentNameBangla: string;
  studentNameEnglish: string;
  fatherNameBangla: string;
  fatherNameEnglish?: string;
  motherNameBangla: string;
  motherNameEnglish?: string;
  village?: string;
  postOffice?: string;
  upazila?: string;
  district?: string;
  dob: string;
  birthRegNo?: string;
  rollNo: number;
  classId: string;
  classNameBangla?: string;
  section: string;
  session: string;
  passingYear?: string;
  examName?: string;
  examResult?: string;
  customBodyText?: string;
  gpa?: number;
  grade?: string;
  conduct: 'অত্যন্ত উত্তম' | 'উত্তম' | 'সন্তোষজনক';
  issueDate: string; // DD/MM/YYYY
  headteacherName: string;
  headteacherDesignation: string;
  status: 'draft' | 'approved' | 'issued';
  approvedBy?: string;
  approvedAt?: string;
  remarks?: string;
  purpose?: string;
}

// ---------------- FEE WAIVERS & SPECIAL DISCOUNTS ----------------
export interface FeeWaiver {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  rollNo: number;
  examId?: string;
  waiverType: 'exam_fee' | 'tuition_fee' | 'full_free' | 'partial';
  waiverPercentage: number;
  approvedAmount?: number;
  approvedBy: string;
  approvedAt: string;
  reason: string;
  status: 'active' | 'revoked';
}

// ---------------- TABULATION PRIVACY & MERIT SETTINGS ----------------
export interface TabulationPrivacySettings {
  examId: string;
  classId: string;
  isPublishedToPublic: boolean;
  allowGuardianViewAnonymized: boolean;
  assignedRollsCompleted: boolean;
  updatedAt: string;
}

// ---------------- AUTHENTICATION & SESSION USER ----------------
export interface AuthUser {
  userId: string;
  role: UserRole;
  name: string;
  mobile: string;
  email?: string;
  token?: string;
  teacherId?: string;
  permissions?: string[];
  childrenIds?: string[];
  suspendedChildrenIds?: string[];
  accountType?: string;
  linkingStatus?: 'none' | 'unlinked' | 'pending' | 'approved' | 'suspended';
  isHeadteacher?: boolean;
}

// ---------------- LEAVE MANAGEMENT ----------------
export type LeaveApplicantType = 'teacher' | 'student' | 'staff';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export interface LeaveApplication {
  id: string;
  applicantType: LeaveApplicantType;
  applicantId: string;
  applicantName: string;
  classId?: string; // For students
  section?: string; // For students
  rollNo?: number;  // For students
  designation?: string; // For teachers/staff
  leaveType: 'sick' | 'casual' | 'emergency' | 'maternity' | 'study' | 'other';
  leaveDurationType?: 'full_day' | 'partial_hours';
  leaveDate?: string; // YYYY-MM-DD (preferred single-day hourly leave field)
  leaveDurationHours?: number;
  leaveHours?: number;
  leaveDurationLabel?: string;
  startTime?: string; // HH:mm (optional partial leave start)
  endTime?: string;   // HH:mm (optional partial leave end)
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  totalDays: number;
  reason: string;
  documentUrl?: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  submittedByRole?: 'teacher' | 'assistant_headteacher' | 'staff' | 'student' | 'guardian' | 'headteacher' | 'admin';
  submittedByUserId?: string;
  submittedByName?: string;
  status: LeaveStatus;
  appliedAt: string;
  applicationTime?: string; // Full ISO timestamp of application submission
  reviewedBy?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  rejectionReason?: string;
}

export type HolidayCategory =
  | 'government'
  | 'religious'
  | 'national'
  | 'school'
  | 'emergency'
  | 'other';

export interface AcademicHoliday {
  id: string;
  titleBangla: string;
  titleEnglish: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  totalDays: number;
  year: string; // "2026", "2025"
  category: HolidayCategory;
  type?: 'government' | 'religious' | 'school_vacation' | 'national' | 'emergency' | 'other';
  isOfficial: boolean;
  description?: string;
  remarks?: string;
  officialGazetteRef?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt?: string;
  createdBy?: string;
}

export interface HolidayDocumentRecord {
  id: string;
  year: string;
  title: string;
  fileName: string;
  fileData: string; // Base64 data URL or path
  fileSize: number;
  mimeType: string;
  uploadDate: string;
  uploadedBy: string;
  gazetteNumber?: string;
  description?: string;
}

export interface WeeklyHolidayPolicy {
  weeklyHolidays: string[]; // e.g. ['Friday']
  regularSchoolDays: string[]; // e.g. ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday']
  effectiveSession: string; // "2026"
  lastUpdated: string;
  updatedBy: string;
  policyNote?: string;
}

// ---------------- CHAPTER SUGGESTIONS & QUESTION GENERATOR ----------------
export interface ChapterSuggestion {
  id: string;
  classId: string;
  subjectId: string;
  chapterNo: number;
  chapterTitleBangla: string;
  chapterTitleEnglish: string;
  importance: 'high' | 'medium' | 'standard';
  keyTopics: string[];
  suggestedQuestions: Array<{
    type: 'cq' | 'mcq' | 'short_answer';
    marks: number;
    questionText: string;
    options?: string[];
    answer?: string;
  }>;
  textbookReference?: string;
  pdfAttachmentUrl?: string;
  updatedAt: string;
}

export interface QuestionPaper {
  id: string;
  titleBangla: string;
  titleEnglish: string;
  classId: string;
  subjectId: string;
  examId?: string;
  session: string;
  totalMarks: number;
  timeAllowed: string;
  layout: 'A4' | 'Half-A4';
  instructions: string[];
  sections: Array<{
    sectionName: string; // e.g. "ক-বিভাগ (সৃজনশীল)"
    marks: number;
    questions: Array<{
      qNumber: string;
      stem?: string;
      subQuestions?: Array<{
        label: string; // 'ক', 'খ', 'গ', 'ঘ'
        text: string;
        marks: number;
      }>;
      mcqQuestion?: string;
      mcqOptions?: string[];
      mcqAnswer?: string;
    }>;
  }>;
  createdAt: string;
  createdBy: string;
}

export interface VerbConjugationItem {
  id: string;
  baseForm: string; // V1 (e.g. go)
  pastForm: string; // V2 (e.g. went)
  pastParticiple: string; // V3 (e.g. gone)
  presentParticiple: string; // V4 / -ing (e.g. going)
  thirdPersonSingular: string; // V5 / -s/es (e.g. goes)
  banglaMeaning: string; // e.g. যাওয়া
  exampleSentence?: string;
  category?: 'regular' | 'irregular';
}

// ---------------- SALARY ADVANCE & DEDUCTIONS ----------------
export interface SalaryAdvance {
  id: string;
  teacherId: string;
  teacherName: string;
  amount: number;
  advanceDate: string;
  reason: string;
  monthlyDeductionAmount: number;
  repaidAmount: number;
  status: 'active' | 'cleared';
  approvedBy: string;
  approvedAt: string;
}

// ---------------- TEACHER DOCUMENTS & DEGREES ----------------
export interface TeacherDocument {
  id: string;
  teacherId: string;
  title: string;
  docType: 'nid' | 'degree_certificate' | 'training_certificate' | 'appointment_letter' | 'joining_report' | 'other';
  fileName: string;
  fileData: string; // Base64 data URL
  fileSize: number;
  mimeType: string;
  uploadDate: string;
}

// ---------------- OFFICIAL DOCUMENT MANAGEMENT & APPROVAL TYPES ----------------
export type DocumentCategory =
  | 'ssc_certificate'
  | 'hsc_certificate'
  | 'honours_certificate'
  | 'masters_certificate'
  | 'training_certificate'
  | 'experience_certificate'
  | 'other_education'
  | 'nid'
  | 'birth_certificate'
  | 'father_nid'
  | 'mother_nid'
  | 'signature'
  | 'other';

export type DocumentApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface ManagedDocument {
  id: string;
  userId: string; // Target user id (e.g. 't-1', 's-1', 'stf-1', 'g-1')
  userRole: UserRole;
  userNameBangla: string;
  userIdentifier?: string; // Roll / Employee ID / Admission No
  title: string;
  category: DocumentCategory;
  fileName: string;
  fileSize: number;
  mimeType: string;
  fileUrl: string; // Base64 data or server route /api/documents/:id/file
  uploadDate: string;
  uploadedBy: string;
  uploaderRole: UserRole;
  status: DocumentApprovalStatus;
  approvedBy?: string;
  approvedByName?: string;
  approvedAt?: string;
  rejectionReason?: string;
  correctionRequested?: boolean;
  correctionNotes?: string;
  version: number;
  previousVersionId?: string;
}

export type ProfileSubmissionType = 'profile_edit' | 'new_profile';

export type RegistrationAccountType = 'teacher' | 'staff' | 'student' | 'guardian';

export interface PendingRegistration {
  id: string;
  accountType: RegistrationAccountType;
  name: string;
  mobile: string;
  email?: string;
  designation?: string;
  employeeId?: string;
  teacherId?: string;
  staffId?: string;
  studentId?: string;
  linkedStudentId?: string;
  linkedStudentName?: string;
  classId?: string;
  section?: string;
  rollNo?: number;
  sessionYear?: string;
  guardianRelation?: string;
  guardianName?: string;
  photoUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectionReason?: string;
}

export interface RegisterAccountPayload {
  accountType: RegistrationAccountType;
  name: string;
  mobile: string;
  password: string;
  email?: string;
  designation?: string;
  qualification?: string;
  employeeId?: string;
  studentId?: string;
  classId?: string;
  section?: string;
  rollNo?: number;
  sessionYear?: string;
  guardianRelation?: string;
  guardianName?: string;
  photoUrl?: string;
}

export interface PendingProfileSubmission {
  id: string;
  userId: string;
  userRole: UserRole;
  userNameBangla: string;
  userMobile?: string;
  userIdentifier?: string; // Roll or Employee ID
  submissionType: ProfileSubmissionType;
  submittedAt: string;
  submittedBy: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  correctionNotes?: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  // Snapshot of approved original data before edits
  originalData: Record<string, any>;
  // Proposed changed fields
  proposedData: Record<string, any>;
  // Explicit changed keys for diff highlighting
  changedFields: string[];
}

export interface ProfileNotification {
  id: string;
  timestamp: string;
  recipientRole: UserRole | 'all';
  recipientUserId?: string;
  titleBangla: string;
  titleEnglish?: string;
  messageBangla: string;
  messageEnglish?: string;
  type:
    | 'profile_pending'
    | 'profile_approved'
    | 'profile_rejected'
    | 'document_pending'
    | 'document_approved'
    | 'document_rejected'
    | 'correction_requested';
  referenceId?: string; // submission id or document id
  isRead: boolean;
}

export interface StaffMember {
  id: string;
  employeeId: string; // e.g. CCS-STF-001
  nameBangla: string;
  nameEnglish: string;
  designation: string; // 'হিসাবরক্ষক (Accountant)', 'অফিস সহকারী', 'ল্যাব সহকারী', 'গ্রন্থাগারিক', 'সহায়ক কর্মী'
  mobile: string;
  email?: string;
  joiningDate: string;
  salary: number;
  nidNo?: string;
  birthCertificateNo?: string;
  education?: string;
  signatureUrl?: string;
  photoUrl?: string;
  status: 'active' | 'inactive' | 'suspended' | 'archived' | 'deleted';
  role: 'staff';
}

export interface GuardianProfile {
  id: string; // 'g-1'
  studentId: string;
  studentNameBangla: string;
  nameBangla: string;
  nameEnglish: string;
  relation: 'father' | 'mother' | 'guardian';
  mobile: string;
  occupation: string;
  monthlyIncome?: number;
  nidNo: string;
  email?: string;
  address: string;
  status: 'active' | 'inactive' | 'suspended' | 'archived' | 'deleted';
}

export interface GuardianLinkRequest {
  id: string;
  guardianUserId: string;
  guardianName: string;
  guardianMobile: string;
  studentId?: string;
  admissionNo?: string;
  studentName: string;
  classId: string;
  section?: string;
  rollNo?: number;
  relation: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewRemarks?: string;
}

export interface DailyAttendanceAuditEntry {
  modifiedBy: string;
  oldStatus?: string;
  newStatus?: string;
  timestamp: string;
  reason: string;
}

export interface DailyReportStudentItem {
  recordId: string;
  studentId: string;
  admissionNo: string;
  nameBangla: string;
  nameEnglish: string;
  classId: string;
  section: string;
  rollNo: number;
  photoUrl?: string;
  guardianName: string;
  guardianMobile: string;
  status: 'present' | 'late' | 'absent';
  timeIn?: string;
  lateMinutes?: number;
  absenceOrigin?: 'auto' | 'manual';
  wasOriginallyAutoAbsent?: boolean;
  verifiedBy?: string;
  markedBy?: string;
  remarks?: string;
  auditTrail?: DailyAttendanceAuditEntry[];
}

export interface DailyReportTeacherItem {
  recordId: string;
  entityId: string;
  entityType: 'teacher' | 'staff';
  employeeId: string;
  nameBangla: string;
  nameEnglish: string;
  designation: string;
  mobile: string;
  photoUrl?: string;
  status: 'present' | 'late' | 'absent';
  timeIn?: string;
  lateMinutes?: number;
  absenceOrigin?: 'auto' | 'manual';
  wasOriginallyAutoAbsent?: boolean;
  verifiedBy?: string;
  remarks?: string;
  auditTrail?: DailyAttendanceAuditEntry[];
}

export interface DailyAbsenceReportStudentItem extends DailyReportStudentItem {
  status: 'absent';
  absenceOrigin: 'auto' | 'manual';
}

export interface DailyAbsenceReportTeacherItem extends DailyReportTeacherItem {
  status: 'absent';
  absenceOrigin: 'auto' | 'manual';
}

export interface ClassWiseAttendanceSummaryItem {
  classId: string;
  enrolled: number;
  present: number;
  late: number;
  absent: number;
  leave: number;
  notMarked: number;
}

export interface DailyAbsenceReportData {
  date: string;
  isHoliday: boolean;
  holidayReason?: string;
  studentOpeningTime?: string;
  studentLateCutoff?: string;
  studentDeadline: string;
  teacherOpeningTime?: string;
  teacherLateCutoff?: string;
  teacherDeadline: string;
  invariantValid?: boolean;
  summary: {
    totalStudents: number;
    studentsPresent: number;
    studentsLate: number;
    studentsAbsent: number;
    studentsOnLeave: number;
    studentsNotMarked: number;
    totalTeachers: number;
    teachersPresent: number;
    teachersLate: number;
    teachersAbsent: number;
    teachersOnLeave: number;
    teachersNotMarked: number;
    totalStaff: number;
    staffPresent: number;
    staffLate: number;
    staffAbsent: number;
    staffOnLeave: number;
    staffNotMarked?: number;
    totalAbsenceCount: number;
    totalLateCount?: number;
    totalPresentCount?: number;
    totalStudentsPresentCombined?: number;
  };
  classWiseSummary?: ClassWiseAttendanceSummaryItem[];
  presentStudents?: DailyReportStudentItem[];
  presentTeachers?: DailyReportTeacherItem[];
  lateStudents?: DailyReportStudentItem[];
  lateTeachers?: DailyReportTeacherItem[];
  absentStudents: DailyAbsenceReportStudentItem[];
  absentTeachers: DailyAbsenceReportTeacherItem[];
}

export interface MonthlyAbsenceStudentItem {
  studentId: string;
  admissionNo: string;
  nameBangla: string;
  nameEnglish: string;
  classId: string;
  section: string;
  rollNo: number;
  photoUrl?: string;
  guardianName: string;
  guardianMobile: string;
  absentDays: number;
  absentDates: string[];
  leaveDays: number;
  presentDays?: number;
  lateDays?: number;
}

export interface MonthlyClassAbsenceSummaryItem {
  classId: string;
  enrolledStudents: number;
  absentStudentsCount: number;
  totalAbsentDays: number;
  leaveDays: number;
}

export interface MonthlyAbsenceReportData {
  year: number;
  month: number; // 1-12
  totalWorkingDays: number;
  totalEnrolledStudents: number;
  totalAbsentStudents: number;
  totalAbsenceDays: number;
  totalApprovedLeaveDays: number;
  classWiseSummary: MonthlyClassAbsenceSummaryItem[];
  absentStudents: MonthlyAbsenceStudentItem[];
}

// ---------------- AUTOMATIC HAND NOTE GENERATOR & NCTB INTEGRATION ----------------
export interface NctbChapter {
  chapterNo: number;
  chapterTitleBangla: string;
  chapterTitleEnglish: string;
  pageRange: string;
  summary: string;
  textbookExcerpt: string; // Real or verified textbook excerpt
  keyTopics: string[];
  keyFormulasOrVocabulary?: string[];
}

export interface NctbTextbook {
  id: string;
  classId: string; // 'play' | 'nursery' | 'class_1' ... 'class_10'
  classNameBangla: string;
  classNameEnglish: string;
  subjectId: string;
  subjectNameBangla: string;
  subjectNameEnglish: string;
  bookTitleBangla: string;
  bookTitleEnglish: string;
  academicYear: string; // e.g. "2026", "2025"
  edition: string;
  sourceUrl: string; // e.g. "http://www.nctb.gov.bd" or "https://dpe.gov.bd"
  sourceStatus: 'official_nctb' | 'teacher_uploaded' | 'curriculum_board';
  fileUrl?: string;
  fileName?: string;
  fileSizeBytes?: number;
  chapters: NctbChapter[];
  version: number;
  lastUpdated: string;
  updatedBy: string;
}

export type MaterialFileType =
  | 'nctb_textbook'
  | 'chapter_pdf'
  | 'book_page_image'
  | 'handwritten_note'
  | 'word_doc'
  | 'existing_hand_note'
  | 'educational_image'
  | 'other';

export interface TeachingMaterialUpload {
  id: string;
  title: string;
  classId: string;
  className?: string;
  subjectId: string;
  subjectName?: string;
  academicYear: string;
  chapterNo?: number;
  chapterTitle?: string;
  materialType: MaterialFileType;
  fileName: string;
  fileExtension: string;
  fileSize: number;
  mimeType: string;
  fileUrl?: string; // Data URL or storage link
  extractedText: string;
  extractionMethod: 'pdf_text_parser' | 'gemini_vision_ocr' | 'docx_parser' | 'manual_verified';
  ocrConfidence?: number;
  uploadedBy: string;
  uploaderRole: UserRole;
  uploaderName: string;
  uploadedAt: string;
  status: 'verified' | 'pending_verification';
  notes?: string;
}

export interface HandNoteSection {
  title: string;
  type:
    | 'textbook_content'
    | 'introduction'
    | 'learning_objectives'
    | 'important_topics'
    | 'easy_explanation'
    | 'key_points'
    | 'definitions'
    | 'word_meanings'
    | 'short_qa'
    | 'broad_qa'
    | 'fill_blanks'
    | 'mcq'
    | 'true_false'
    | 'matching'
    | 'grammar_exercises'
    | 'examples_exercises'
    | 'early_childhood_activities'
    | 'math_formulas'
    | 'chapter_summary'
    | 'exam_preparation'
    | 'teacher_notes';
  sourceTag: 'Textbook Material' | 'AI Explanation' | 'AI Practice Questions' | 'Teacher Custom Notes';
  content: string;
  items?: any[];
}

export interface ChapterHandNote {
  id: string;
  classId: string;
  classNameBangla: string;
  classNameEnglish: string;
  subjectId: string;
  subjectNameBangla: string;
  subjectNameEnglish: string;
  academicYear: string;
  textbookId: string;
  textbookTitle: string;
  textbookEdition: string;
  chapterNo: number;
  chapterTitleBangla: string;
  chapterTitleEnglish: string;
  noteLanguage: 'bangla' | 'english' | 'both';
  version: number;
  versionHistory: Array<{
    version: number;
    updatedAt: string;
    updatedBy: string;
    changeNote: string;
  }>;
  status: 'draft' | 'submitted' | 'approved' | 'published' | 'rejected';
  rejectionReason?: string;
  authorId: string;
  authorName: string;
  authorDesignation: string;
  createdAt: string;
  updatedAt: string;
  approvedBy?: string;
  approvedByName?: string;
  approvedAt?: string;
  publishedAt?: string;
  viewsCount: number;
  downloadCount: number;

  // Generated Structured Content
  chapterIntroduction: string;
  learningObjectives: string[];
  importantTopics: string[];
  easyExplanation: string;
  keyPoints: string[];
  definitions: Array<{ term: string; definition: string }>;
  wordMeanings: Array<{ word: string; banglaMeaning: string; partOfSpeech?: string; example?: string }>;
  
  // English Verb Forms (where applicable)
  verbConjugations?: Array<{
    base: string;
    past: string;
    pastParticiple: string;
    presentParticiple: string; // -ing
    thirdPersonSingular: string; // s/es
    banglaMeaning: string;
    example: string;
  }>;

  // Math Formulas (where applicable)
  mathFormulas?: Array<{ name: string; formula: string; explanation: string }>;
  solvedExamples?: Array<{ problem: string; solution: string; steps: string[] }>;

  // Play/Nursery Activities
  earlyChildhoodActivities?: Array<{
    activityName: string;
    instructions: string;
    visualAidDescription: string;
    rhymeOrLetters?: string;
  }>;

  // Questions
  shortQuestions: Array<{ question: string; answer: string; marks?: number }>;
  broadQuestions: Array<{ question: string; answer: string; marks?: number }>;
  fillInBlanks: Array<{ sentenceWithBlank: string; answer: string; clues?: string[] }>;
  mcqs: Array<{ question: string; options: string[]; answerIndex: number; explanation?: string }>;
  trueFalse: Array<{ statement: string; isTrue: boolean; correction?: string }>;
  matchingPairs: Array<{ left: string; right: string }>;
  grammarExercises?: Array<{ prompt: string; sampleAnswer: string }>;
  exercises: string[];
  chapterSummary: string;
  examPrepNotes: string[];

  // Teacher custom added additions
  teacherAdditions?: string;
}

export interface StudentProfileDoc {
  id: string;
  studentId: string;
  docType: 'birth_certificate' | 'father_nid' | 'mother_nid';
  fileData: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  status: 'uploaded' | 'verified';
  uploadedAt: string;
  uploadedBy: string;
  verifiedAt?: string;
  verifiedBy?: string;
}

export interface InAppNotification {
  id: string;
  title?: string;
  titleBangla?: string;
  titleEnglish?: string;
  message?: string;
  messageBangla?: string;
  messageEnglish?: string;
  targetAudience?: string;
  targetRole?: string;
  targetUserId?: string;
  submittedByUserId?: string;
  type?: 'notice' | 'leave_request' | 'leave_approved' | 'leave_rejected' | 'admission_application' | 'system_alert';
  applicantType?: 'student' | 'teacher' | 'staff';
  leaveId?: string;
  applicationId?: string;
  applicantName?: string;
  applicantClassId?: string;
  applicantMobile?: string;
  submittedAt?: string;
  actionStatus?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  specificClass?: string;
  date?: string;
  isReadBy: string[];
  noticeId?: string;
  createdAt: string;
}

export interface DeletedAccountRecord {
  id: string;
  targetId: string;
  targetType: 'student' | 'teacher';
  name: string;
  reason: string;
  deletedAt: string;
  deletedBy: string;
  mobile?: string;
  employeeId?: string;
  role?: string;
  authMethodUsed?: 'password' | 'otp';
  revokedSessionsCount?: number;
  historicalDataPreserved?: boolean;
  archivedRecordSummary?: any;
}

export interface DashboardImageSlot {
  slot: 0 | 1 | 2;
  id: string;
  imageData: string;
  captionBn?: string;
  captionEn?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface HeadteacherProfile {
  userId: string;
  teacherId: string;
  nameBangla: string;
  nameEnglish: string;
  designationBangla: string;
  designationEnglish: string;
  mobile: string;
  email: string;
  institutionBangla: string;
  institutionEnglish: string;
  joiningDate: string;
  qualification: string;
  bio: string;
  photoUrl: string | null;
  signatureUrl?: string | null;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ClassWiseStudentCount {
  classId: string;
  classNameBangla: string;
  classNameEnglish: string;
  activeCount: number;
  totalCount: number;
}

export interface PendingRoutineApprovalSummary {
  id: string;
  routineCode?: string;
  examId: string;
  classId?: string;
  examNameBangla: string;
  examNameEnglish: string;
  session: string;
  startDate: string;
  endDate: string;
  status: ExamRoutineWorkflowStatus;
  currentVersion: number;
  submittedBy?: string;
  updatedAt: string;
}

export interface HeadteacherFinancialOverview {
  todayFeeCollection: number;
  totalFeeCollection: number;
  pendingReceiptsCount: number;
  totalDueFees: number;
  dueStudentsCount: number;
  totalSalaryPaid: number;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
}

export interface DashboardRoutineOverviewItem {
  id: string;
  routineCode?: string;
  examId: string;
  classId?: string;
  examNameBangla: string;
  examNameEnglish: string;
  session: string;
  startDate: string;
  endDate: string;
  status: ExamRoutineWorkflowStatus;
  classStatus?: string;
  currentVersion: number;
  approvedVersion?: number;
  publishedVersion?: number;
  slotsCount: number;
  updatedAt: string;
}

export interface ScopedPublishedExamRoutineSummary {
  id: string;
  routineCode?: string;
  examId: string;
  classId?: string;
  examNameBangla: string;
  examNameEnglish: string;
  session: string;
  startDate: string;
  endDate: string;
  currentVersion: number;
  slots: ExamRoutineItem[];
}

export interface GuardianChildDashboardSummary {
  studentId: string;
  attendanceSummary: { total: number; present: number; late: number; absent: number; percentage: number };
  latestPublishedResult?: StudentResult;
  publishedExamRoutinesCount: number;
  publishedExamRoutines: ScopedPublishedExamRoutineSummary[];
  verifiedReceiptsCount: number;
  totalPaid: number;
  remainingDue: number;
  admitCardEligible: boolean;
}

export interface AccountDashboardSummary {
  success: boolean;
  role: UserRole;
  dhakaDate: string;
  financialRestricted: boolean;
  financialResetVersion?: number;
  schoolInfo: SchoolProfile;
  headteacherProfile?: HeadteacherProfile;
  adminInfo?: any;
  accountSummary?: any;
  classWiseStudentCounts?: ClassWiseStudentCount[];
  allExaminationRoutines?: DashboardRoutineOverviewItem[];
  pendingRoutineApprovals?: PendingRoutineApprovalSummary[];
  pendingRoutineCount?: number;
  attendance?: any;
  headteacherFinancials?: HeadteacherFinancialOverview;
  fees?: {
    todayCollectedVerified: number;
    totalCollectedVerified: number;
    pendingReceiptsCount: number;
    totalActiveReceiptsCount: number;
    verifiedReceiptsCountToday: number;
  };
  exams?: {
    total: number;
    upcoming: number;
    published: number;
  };
  notices?: {
    totalApproved: number;
    pendingCount: number;
    latest3: Notice[];
  };
  teacherScope?: {
    teacher: Teacher;
    assignedClasses: Array<{ classId: string; section: string; subject: string }>;
    assignedSubjects?: string[];
    assignedStudentsCount: number;
    presentAssignedToday: number;
    absentAssignedToday: number;
    publishedRoutinesCount: number;
    publishedExamRoutines?: ScopedPublishedExamRoutineSummary[];
    myAttendanceToday?: { status: string; checkInTime?: string; checkOutTime?: string; durationHours?: number };
    classWiseStudentCounts?: ClassWiseStudentCount[];
  };
  studentScope?: {
    student: Student;
    attendanceSummary: { total: number; present: number; late: number; absent: number; percentage: number };
    latestPublishedResult?: StudentResult;
    publishedExamRoutinesCount: number;
    publishedExamRoutines?: ScopedPublishedExamRoutineSummary[];
    admitCardEligible?: boolean;
  };
  guardianScope?: {
    childrenCount: number;
    children: Student[];
    verifiedReceiptsCount: number;
    totalPaidByChildren: number;
    totalDueByChildren: number;
    childrenSummaries?: GuardianChildDashboardSummary[];
  };
}

// ---------------- HEADTEACHER APPROVAL NOTIFICATION SYSTEM ----------------
export type ApprovalNotificationSourceType =
  | 'teacher_profile_update'
  | 'student_profile_update'
  | 'new_teacher_account'
  | 'new_student_account'
  | 'certificate_approval'
  | 'exam_routine_approval'
  | 'notice_approval'
  | 'leave_application'
  | 'guardian_link_request';

export interface ApprovalDecisionRecord {
  id: string;
  sourceType: ApprovalNotificationSourceType;
  sourceId: string;
  decision: 'approved' | 'rejected';
  decisionById: string;
  decisionByName: string;
  decisionAt: string;
  decisionDate: string;
  decisionTime: string;
  reason?: string;
}

export interface ApprovalSupportingDocument {
  id: string;
  title: string;
  fileName?: string;
  mimeType?: string;
  fileData?: string;
  url?: string;
}

export interface ApprovalNotificationItem {
  id: string;
  sourceType: ApprovalNotificationSourceType;
  sourceId: string;
  title: string;
  titleBangla: string;
  requesterName: string;
  requesterId?: string;
  requesterMobile?: string;
  accountType: string;
  createdAt: string;
  requestDate: string;
  requestTime: string;
  status: 'pending' | 'approved' | 'rejected';
  isUnread: boolean;
  summary: string;
  details: Record<string, any>;
  documents?: ApprovalSupportingDocument[];
  decision?: ApprovalDecisionRecord;
}

export interface HeadteacherApprovalsResponse {
  success: boolean;
  items: ApprovalNotificationItem[];
  counts: {
    unreadCount: number;
    pendingCount: number;
    approvedCount: number;
    rejectedCount: number;
    allCount: number;
  };
}

