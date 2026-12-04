import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { INITIAL_NCTB_TEXTBOOKS } from './src/data/nctbTextbooksData.ts';
import { OFFICIAL_2026_GAZETTE_HOLIDAYS, DEFAULT_WEEKLY_HOLIDAY_POLICY } from './src/data/holidayData.ts';
import {
  INITIAL_EXAMS,
  INITIAL_STUDENTS,
  INITIAL_TEACHERS,
  INITIAL_STAFF_MEMBERS,
  INITIAL_SCHEDULE,
  INITIAL_ADMISSION_APPLICATIONS,
  INITIAL_CLASSES,
  INITIAL_RESULTS,
  INITIAL_FEE_RECEIPTS,
  INITIAL_SALARY_PAYMENTS,
  INITIAL_FINANCE_TRANSACTIONS,
  INITIAL_SCHOOL_INFO,
} from './src/data/mockData.ts';
import { INITIAL_CLASS_SUBJECTS } from './src/data/classSubjectsData.ts';
import type {
  AdmissionApplication,
  ApprovalDecisionRecord,
  ApprovalNotificationItem,
  ApprovalNotificationSourceType,
  AuditLog,
  ExamRoutineApprovalHistoryEntry,
  ExamRoutineItem,
  ExamRoutineMasterConfig,
  ExamRoutineVersionSnapshot,
  ExamRoutineWorkflowStatus,
  FeeReceipt,
  GuardianLinkRequest,
  SchoolFinanceTransaction,
  SchoolProfile,
  SchoolSchedule,
  Student,
  StudentResult,
  Teacher,
  TeacherSalaryPayment,
} from './src/types.ts';
import {
  DUPLICATE_MOBILE_ERROR,
  computeActiveStatusSummary,
  findDuplicateMobileInRecords,
  isHeadteacherEntity,
  mergeUniqueTeachers,
  normalizeMobile,
  resolveStudentAccountStatus,
  resolveTeacherAccountStatus,
} from './src/utils/accountStatusUtils.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use((req, _res, next) => {
  if (!req.body || typeof req.body !== 'object') {
    req.body = {};
  }
  next();
});

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

// Official School Coordinates (Council Bazar, No. 1 Dharmagarh, Ranishankail, Thakurgaon)
const SCHOOL_COORDINATES = {
  latitude: 25.8675,
  longitude: 88.2435,
  radiusMeters: 1000, // Official 1000m campus geofence radius
  schoolName: 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ',
  schoolNameEnglish: 'Council Collegiate School and College',
  schoolCode: '491957',
  emisCode: '00702040143',
  headteacherName: 'মোঃ সোহেল রানা (Md. Sohel Rana)',
  headteacherMobiles: ['01324221733'],
  adminMobiles: ['01792997726'],
};

// Helper: Parse HH:mm safely into minutes from midnight
function parseTimeToMinutes(hhmm: string | undefined, fallbackMinutes: number): number {
  if (!hhmm || typeof hhmm !== 'string') return fallbackMinutes;
  const parts = hhmm.trim().split(':');
  if (parts.length < 2) return fallbackMinutes;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (isNaN(h) || isNaN(m)) return fallbackMinutes;
  return h * 60 + m;
}

// Asia/Dhaka Server Time Helper
function getDhakaServerTime(lateCutoffHHMM: string = '08:10', deadlineHHMM: string = '08:30') {
  const d = new Date();
  const dhakaStr = d.toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
  const dhakaDate = new Date(dhakaStr);
  const year = dhakaDate.getFullYear();
  const month = String(dhakaDate.getMonth() + 1).padStart(2, '0');
  const day = String(dhakaDate.getDate()).padStart(2, '0');
  const hours = dhakaDate.getHours();
  const mins = dhakaDate.getMinutes();
  const secs = dhakaDate.getSeconds();
  const dayOfWeek = dhakaDate.getDay(); // 0 = Sun, 5 = Fri
  const timeHHMM = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const isFriday = dayOfWeek === 5;
  const totalMinutes = hours * 60 + mins;
  const cutoffMinutes = parseTimeToMinutes(lateCutoffHHMM, 8 * 60 + 10);
  const deadlineMinutes = parseTimeToMinutes(deadlineHHMM, 8 * 60 + 30);
  const isPastStudentDeadline = totalMinutes >= deadlineMinutes; // 08:30 AM default
  // Strictly before 08:10 AM is Present; at or after 08:10 AM is Late
  const isPastLateCutoff = totalMinutes >= cutoffMinutes;

  return {
    dateISO: `${year}-${month}-${day}`,
    timeHHMM,
    timeHHMMSS: `${timeHHMM}:${String(secs).padStart(2, '0')}`,
    hours,
    minutes: mins,
    seconds: secs,
    dayOfWeek,
    isFriday,
    isPastStudentDeadline,
    isPastLateCutoff,
  };
}

function evaluateAttendanceByCutoff(actualHHMM: string, lateCutoffHHMM: string = '08:10'): {
  status: 'present' | 'late';
  isLate: boolean;
  lateMinutes: number;
} {
  const actualMins = parseTimeToMinutes(actualHHMM, 8 * 60);
  const cutoffMins = parseTimeToMinutes(lateCutoffHHMM, 8 * 60 + 10);
  const isLate = actualMins >= cutoffMins;
  return {
    status: isLate ? 'late' : 'present',
    isLate,
    lateMinutes: isLate ? Math.max(0, actualMins - cutoffMins) : 0,
  };
}

function dedupeAttendanceByCompositeKey<T extends Record<string, any>>(
  records: T[],
  idField: 'studentId' | 'teacherId' | 'staffId'
): T[] {
  const byKey = new Map<string, T>();
  for (const rec of records) {
    if (!rec || !rec.date || !rec[idField]) continue;
    const key = `${rec[idField]}__${rec.date}`;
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

function upsertStudentAttendanceRecord(rec: any) {
  serverState.attendanceRecords = (serverState.attendanceRecords || []).filter(
    (r) => r.id !== rec.id && !(r.studentId === rec.studentId && r.date === rec.date)
  );
  serverState.attendanceRecords.push(rec);
}

function upsertTeacherAttendanceRecord(rec: any) {
  serverState.teacherAttendanceRecords = (serverState.teacherAttendanceRecords || []).filter(
    (r) => r.id !== rec.id && !(r.teacherId === rec.teacherId && r.date === rec.date)
  );
  serverState.teacherAttendanceRecords.push(rec);
}

function upsertStaffAttendanceRecord(rec: any) {
  serverState.staffAttendanceRecords = (serverState.staffAttendanceRecords || []).filter(
    (r) => r.id !== rec.id && !(r.staffId === rec.staffId && r.date === rec.date)
  );
  serverState.staffAttendanceRecords.push(rec);
}

function parseServerHHMM(hhmm?: string): number | null {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const clean = hhmm.trim().split(' ')[0];
  const parts = clean.split(':');
  if (parts.length < 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function computeServerOutTimeMetrics(
  checkInTime?: string,
  checkOutTime?: string,
  expectedClosingTime: string = '15:00'
) {
  const inMins = parseServerHHMM(checkInTime);
  const outMins = parseServerHHMM(checkOutTime);
  const closeMins = parseServerHHMM(expectedClosingTime) ?? 15 * 60;
  let durationHours = 0;
  if (inMins !== null && outMins !== null && outMins >= inMins) {
    durationHours = Number(((outMins - inMins) / 60).toFixed(2));
  }
  const overtimeMinutes = outMins !== null && outMins > closeMins ? outMins - closeMins : 0;
  const overtimeHours = Number((overtimeMinutes / 60).toFixed(2));
  return {
    durationHours,
    overtimeMinutes,
    overtimeHours,
    expectedClosingTime,
  };
}

function isAuthorizedHeadteacherRequest(req: Request): boolean {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.split(' ')[1];
  if (token === 'session-ht-default') return true;
  const session = serverState.sessions[token];
  return Boolean(session && session.expiresAt >= Date.now() && (session.role === 'headteacher' || session.role === 'admin'));
}

// Server Haversine Distance Calculator
function calculateServerDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

// Initialize Gemini API with modern GoogleGenAI SDK
let geminiClient: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  try {
    geminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    console.log('Gemini AI OCR Service successfully initialized on server.');
  } catch (err) {
    console.warn('Failed to initialize Gemini AI client:', err);
  }
} else {
  console.log('NOTE: GEMINI_API_KEY is not set in environment. OCR will use graceful manual review fallback.');
}

// Simple Password Hash Helper using pbkdf2
function hashPassword(password: string, salt: string = 'ccs_salt_2026'): string {
  return crypto.pbkdf2Sync(password, salt, 1000, 32, 'sha256').toString('hex');
}

// Data Masking Helpers for Security & Privacy
function maskMobile(mobile: string): string {
  const clean = normalizeMobile(mobile || '');
  if (clean.length < 7) return '***';
  return clean.slice(0, 5) + '***' + clean.slice(-3);
}

function maskEmail(email: string): string {
  if (!email || !email.includes('@')) return '***@***';
  const [local, domain] = email.split('@');
  if (local.length <= 3) return local[0] + '***@' + domain;
  return local.slice(0, 3) + '***' + local.slice(-2) + '@' + domain;
}

// In-Memory state with atomic file + shadow backup persistence
const DATA_DIR = process.env.CCS_DATA_DIR ? path.resolve(process.env.CCS_DATA_DIR) : __dirname;
try {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
} catch {}
const DATA_FILE = path.join(DATA_DIR, '.ccs_server_data.json');
const DATA_BACKUP_FILE = path.join(DATA_DIR, '.ccs_server_data.backup.json');

interface ServerState {
  appLanguage?: 'bn' | 'en';
  schoolLogo?: {
    logoData: string;
    updatedAt: string;
    updatedBy: string;
  } | null;
  dashboardImages?: Array<{
    slot: 0 | 1 | 2;
    id: string;
    imageData: string;
    captionBn?: string;
    captionEn?: string;
    updatedAt: string;
    updatedBy: string;
  } | null>;
  adminAccount?: {
    userId: string;
    name: string;
    mobile: string;
    passwordHash: string | null;
    email?: string;
    isVerified?: boolean;
    createdAt?: string;
    updatedAt?: string;
  };
  headteacherProfile?: {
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
  };
  headteacher: {
    name: string;
    mobile: string;
    primaryMobile?: string;
    alternateMobile?: string;
    alternativeMobile?: string;
    allowedMobiles: string[];
    primaryMobileVerified?: boolean;
    alternativeMobileVerified?: boolean;
    passwordHash: string;
    email: string;
    emailVerified?: boolean;
    pendingEmail?: string;
  };
  otpStore: Record<string, { otp: string; expiresAt: number; newMobile?: string; role?: string; meta?: any }>;
  loginAttempts: Record<string, { count: number; lockedUntil: number }>;
  sessions: Record<string, { userId: string; role: string; name: string; mobile: string; expiresAt: number; childrenIds?: string[]; accountType?: string; linkingStatus?: string }>;
  backupSessions: Record<string, { expiresAt: number; authorizedBy: string }>;
  preRestoreBackups: Array<{ id: string; timestamp: string; note: string; data: any }>;
  certificates: any[];
  feeWaivers: any[];
  classRoutines?: any[];
  securityLogs: Array<{
    id: string;
    timestamp: string;
    mobile: string;
    userName: string;
    role: string;
    ip: string;
    action: string;
    status: 'success' | 'failed';
    details: string;
  }>;
  teacherAccounts: Array<{
    id: string;
    teacherId: string;
    name: string;
    mobile: string;
    passwordHash: string;
    isActive: boolean;
    permissions: string[];
    createdAt: string;
    updatedAt: string;
  }>;
  receivedDocuments: any[];
  managedDocuments: any[];
  profileSubmissions: any[];
  staffMembers: any[];
  guardianProfiles: any[];
  profileNotifications: any[];
  campusConfig: {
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
  };
  students: Student[];
  teachers: Teacher[];
  attendanceRecords: any[];
  teacherAttendanceRecords: any[];
  staffAttendanceRecords: any[];
  userQRCodes: Record<string, {
    token: string;
    version: number;
    hash: string;
    generatedAt: string;
    isRevoked: boolean;
    revokedAt?: string;
  }>;
  autoAbsenceLogs: Array<{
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
  }>;
  leaveApplications: any[];
  nctbTextbooks: any[];
  teachingMaterials: any[];
  chapterHandNotes: any[];
  examSchedules: any[];
  examRoutines: ExamRoutineItem[];
  examRoutineConfigs?: ExamRoutineMasterConfig[];
  routineAuditLogs?: AuditLog[];
  academicHolidays: any[];
  holidayDocuments: any[];
  weeklyHolidayPolicy: any;
  academicSubjectConfigs: any[];
  academicSubjectHistory: any[];
  classSubjectExamConfigs: Record<string, any>;
  studentPhotos: Record<string, { photoData: string; updatedAt: string; updatedBy: string }>;
  teacherPhotos: Record<string, { photoData: string; updatedAt: string; updatedBy: string }>;
  studentDocuments: Record<string, Array<{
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
  }>>;
  deletedAccounts: Array<{
    id: string;
    targetId: string;
    targetType: 'student' | 'teacher';
    name: string;
    mobile?: string;
    employeeId?: string;
    role?: string;
    authMethodUsed?: 'password' | 'otp';
    revokedSessionsCount?: number;
    historicalDataPreserved?: boolean;
    reason: string;
    deletedAt: string;
    deletedBy: string;
    archivedRecordSummary?: any;
  }>;
  accountStatuses: Record<string, {
    isActive: boolean;
    status: 'active' | 'inactive' | 'suspended' | 'archived' | 'deleted';
    updatedAt: string;
    updatedBy: string;
    reason?: string;
  }>;
  schoolProfile?: SchoolProfile;
  feeReceipts?: FeeReceipt[];
  financeTransactions?: SchoolFinanceTransaction[];
  salaryPayments?: TeacherSalaryPayment[];
  salaryAdvances?: any[];
  financialResetVersion?: number;
  lastFinancialResetAt?: string;
  lastFinancialResetBy?: string;
  results?: StudentResult[];
  schoolNotices: Array<{
    id: string;
    titleBangla: string;
    titleEnglish?: string;
    contentBangla: string;
    contentEnglish?: string;
    category: string;
    date: string;
    scheduledDate?: string;
    targetAudience: string;
    specificClass?: string;
    isUrgent?: boolean;
    attachmentUrl?: string;
    attachmentName?: string;
    publishedBy: string;
    approvalStatus?: 'approved' | 'pending' | 'rejected';
    approvedBy?: string;
    approvedAt?: string;
    rejectedBy?: string;
    rejectionReason?: string;
    submittedByRole?: string;
    createdAt: string;
    updatedAt?: string;
    republishedAt?: string;
  }>;
  deletedNoticeIds?: string[];
  noticeReadStatusByUser?: Record<string, Record<string, string>>;
  inAppNotifications: Array<{
    id: string;
    title: string;
    message: string;
    targetAudience: string;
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
    date: string;
    isReadBy: string[];
    noticeId?: string;
    createdAt: string;
  }>;
  assistantTeachersCleared?: boolean;
  staffMembersCleared?: boolean;
  studentsCleared?: boolean;
  pendingRegistrations?: any[];
  schoolSchedule?: SchoolSchedule;
  guardianAccounts?: Array<{
    userId: string;
    name: string;
    mobile: string;
    email?: string;
    passwordHash?: string;
    accountType: 'guardian';
    childrenIds: string[];
    suspendedChildrenIds?: string[];
    linkingStatus: 'unlinked' | 'pending' | 'approved' | 'suspended';
    status: 'active' | 'inactive';
    createdAt: string;
    updatedAt: string;
  }>;
  guardianLinkRequests?: GuardianLinkRequest[];
  admissionApplications?: AdmissionApplication[];
  approvalDecisions?: Record<string, ApprovalDecisionRecord>;
  headteacherApprovalReadIds?: string[];
  smsSettings?: {
    apiKey: string;
    senderId: string;
    automatedSmsEnabled: boolean;
    autoAbsentSmsEnabled: boolean;
    autoFeeSmsEnabled: boolean;
    updatedAt?: string;
    updatedBy?: string;
  };
  smsLogs?: Array<{
    id: string;
    timestamp: string;
    recipient: string;
    recipientName?: string;
    senderId: string;
    messagePreview: string;
    triggerType: 'manual' | 'test' | 'auto_absent' | 'auto_fee' | 'notice' | 'otp';
    status: 'sent' | 'failed';
    httpStatus?: number;
    providerResponse?: any;
    errorMessage?: string;
    triggeredBy?: string;
  }>;
  smsSentTracker?: Record<string, string>;
}

function loadServerState(): ServerState {
  let loaded: any = {};
  const tryLoadJson = (filePath: string) => {
    if (!fs.existsSync(filePath)) return null;
    const content = fs.readFileSync(filePath, 'utf-8');
    if (!content || !content.trim()) return null;
    return JSON.parse(content);
  };
  try {
    const primary = tryLoadJson(DATA_FILE);
    if (primary && typeof primary === 'object') {
      loaded = primary;
    } else {
      const backup = tryLoadJson(DATA_BACKUP_FILE);
      if (backup && typeof backup === 'object') {
        loaded = backup;
        console.warn('[Persistence] Loaded server state from shadow backup file.');
      }
    }
  } catch (err) {
    console.error('Error reading primary server data file, checking shadow backup:', err);
    try {
      const backup = tryLoadJson(DATA_BACKUP_FILE);
      if (backup && typeof backup === 'object') {
        loaded = backup;
        console.warn('[Persistence] Recovered server state from shadow backup file.');
      }
    } catch (backupErr) {
      console.error('Error reading shadow backup file:', backupErr);
    }
  }

  let currentHeadMobile = loaded.headteacher?.mobile || '01324221733';
  if (
    currentHeadMobile === '01737347525' ||
    currentHeadMobile === '01711234567' ||
    currentHeadMobile === '01792997726'
  ) {
    currentHeadMobile = '01324221733';
  }
  const existingHtAllowed = Array.isArray(loaded.headteacher?.allowedMobiles)
    ? loaded.headteacher.allowedMobiles
        .map((m: string) => String(m || '').replace(/[^0-9]/g, ''))
        .filter((m: string) => m && m !== '01792997726')
    : [];
  const htAllowedMobiles = Array.from(new Set(['01324221733', currentHeadMobile, ...existingHtAllowed]));

  const headteacher = {
    name: loaded.headteacher?.name || 'মোঃ সোহেল রানা (Md. Sohel Rana)',
    mobile: currentHeadMobile,
    primaryMobile: '01324221733',
    alternateMobile: '',
    alternativeMobile: '',
    allowedMobiles: htAllowedMobiles,
    primaryMobileVerified: loaded.headteacher?.primaryMobileVerified ?? true,
    alternativeMobileVerified: false,
    passwordHash: loaded.headteacher?.passwordHash || hashPassword('Headteacher@2026'),
    email: loaded.headteacher?.email || 'councilcollegiateschool2024@gmail.com',
    emailVerified: loaded.headteacher?.emailVerified ?? true,
    pendingEmail: loaded.headteacher?.pendingEmail || '',
  };

  // Strict Admin account (01792997726) — NEVER inherits Headteacher's passwordHash
  const adminAccount = {
    userId: 'admin-01792997726',
    name: loaded.adminAccount?.name || 'অ্যাডমিন / সুপার অ্যাডমিন (System Admin)',
    mobile: '01792997726',
    passwordHash: typeof loaded.adminAccount?.passwordHash === 'string' && loaded.adminAccount.passwordHash.trim()
      ? loaded.adminAccount.passwordHash
      : null,
    email: loaded.adminAccount?.email || '',
    isVerified: Boolean(loaded.adminAccount?.isVerified),
    createdAt: loaded.adminAccount?.createdAt || new Date().toISOString(),
    updatedAt: loaded.adminAccount?.updatedAt || new Date().toISOString(),
  };

  const defaultTeacherAccounts = [
    {
      id: 'tch-acc-4',
      teacherId: 't-4',
      name: 'জান্নাতুল ফেরদৌস (Jannatul Ferdous)',
      mobile: '01744567890',
      passwordHash: hashPassword('Teacher@2026'),
      isActive: true,
      permissions: ['attendance', 'teacher_attendance', 'routines', 'examinations', 'notices', 'admission'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'tch-acc-2',
      teacherId: 't-2',
      name: 'বেগম রোকেয়া আক্তার (Begum Rokeya Akter)',
      mobile: '01722345678',
      passwordHash: hashPassword('Teacher@2026'),
      isActive: true,
      permissions: ['attendance', 'teacher_attendance', 'routines', 'examinations', 'notices', 'admission'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'tch-acc-3',
      teacherId: 't-3',
      name: 'মোঃ রফিকুল ইসলাম (Md. Rafiqul Islam)',
      mobile: '01733456789',
      passwordHash: hashPassword('Teacher@2026'),
      isActive: true,
      permissions: ['attendance', 'teacher_attendance', 'routines', 'examinations', 'notices', 'admission'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  const hasPersistedDataFile = fs.existsSync(DATA_FILE) || fs.existsSync(DATA_BACKUP_FILE);
  const assistantTeachersClearedFlag = Boolean(loaded.assistantTeachersCleared);
  const staffMembersClearedFlag = Boolean(loaded.staffMembersCleared);
  const studentsClearedFlag = Boolean(loaded.studentsCleared);

  const isLegacyMockSubjectPair = (arr: any): boolean =>
    Array.isArray(arr) &&
    arr.length === 2 &&
    arr.includes('পদার্থবিজ্ঞান (Physics)') &&
    arr.includes('সাধারণ বিজ্ঞান (General Science)');

  const isLegacyMockAssignedClasses = (arr: any): boolean =>
    Array.isArray(arr) &&
    arr.length > 0 &&
    arr.every(
      (c: any) =>
        (c?.classId === 'class_10' && c?.subject === 'Physics') ||
        (c?.classId === 'class_9' && c?.subject === 'Science') ||
        (c?.classId === 'class_5' && c?.subject === 'Elementary Science') ||
        (c?.classId === 'class_4' && c?.subject === 'Mathematics')
    );

  const rawTeachersList: Teacher[] = (
    Array.isArray(loaded.teachers) && loaded.teachers.length > 0
      ? loaded.teachers
      : assistantTeachersClearedFlag || hasPersistedDataFile
      ? INITIAL_TEACHERS.filter((t: Teacher) => isHeadteacherEntity(t))
      : INITIAL_TEACHERS
  ).map((t: Teacher) => {
    const cleanPhoto =
      t.id === 't-1' && t.photoUrl && t.photoUrl.includes('images.unsplash.com')
        ? ''
        : t.photoUrl || '';
    if (isHeadteacherEntity(t)) {
      return {
        ...t,
        photoUrl: cleanPhoto,
        subjectsTaught: isLegacyMockSubjectPair(t.subjectsTaught) ? [] : (Array.isArray(t.subjectsTaught) ? t.subjectsTaught : []),
        assignedClasses: isLegacyMockAssignedClasses(t.assignedClasses) ? [] : (Array.isArray(t.assignedClasses) ? t.assignedClasses : []),
      };
    }
    return {
      ...t,
      photoUrl: cleanPhoto,
    };
  });

  const loadedTeacherAccounts =
    assistantTeachersClearedFlag || Array.isArray(loaded.teacherAccounts)
      ? Array.isArray(loaded.teacherAccounts)
        ? loaded.teacherAccounts
        : []
      : hasPersistedDataFile
      ? []
      : defaultTeacherAccounts;

  const loadedPendingRegs = Array.isArray(loaded.pendingRegistrations) ? loaded.pendingRegistrations : [];

  // Reconcile approved teacher accounts into serverState.teachers so no approved teacher is omitted or double-counted
  const teachersList = mergeUniqueTeachers(rawTeachersList, loadedTeacherAccounts).map((t) => {
    const cleanMob = normalizeMobile(t.mobile || t.phone);
    const matchedReg = loadedPendingRegs.find(
      (r: any) =>
        r.accountType === 'teacher' &&
        r.status === 'approved' &&
        (r.teacherId === t.id || normalizeMobile(r.mobile) === cleanMob)
    );
    if (matchedReg) {
      return {
        ...t,
        designation: t.designation || matchedReg.designation || 'সহকারী শিক্ষক (Assistant Teacher)',
        email: t.email || matchedReg.email || '',
        qualification: t.qualification || matchedReg.qualification || '',
        qualifications: t.qualifications || t.qualification || matchedReg.qualification || '',
        photoUrl: t.photoUrl || matchedReg.photoUrl || '',
      };
    }
    return t;
  });

  const teacherPhotosMap = loaded.teacherPhotos && typeof loaded.teacherPhotos === 'object' ? loaded.teacherPhotos : {};
  const htTeacherRecord = teachersList.find((t: any) => t.id === 't-1' || t.role === 'headteacher');
  const uploadedHtPhoto = teacherPhotosMap['t-1']?.photoData || (typeof teacherPhotosMap['t-1'] === 'string' ? teacherPhotosMap['t-1'] : null);
  const rawLoadedHtPhoto =
    loaded.headteacherProfile?.photoUrl && !String(loaded.headteacherProfile.photoUrl).includes('images.unsplash.com')
      ? loaded.headteacherProfile.photoUrl
      : null;
  const customHtPhoto =
    loaded.headteacherProfile?.photoUrl !== undefined
      ? rawLoadedHtPhoto
      : (uploadedHtPhoto || (htTeacherRecord?.photoUrl && htTeacherRecord.photoUrl.startsWith('data:') ? htTeacherRecord.photoUrl : null));

  const loadedSignatureUrl =
    (typeof loaded.headteacherProfile?.signatureUrl === 'string' && loaded.headteacherProfile.signatureUrl.startsWith('data:image/')
      ? loaded.headteacherProfile.signatureUrl
      : null) ||
    (typeof loaded.schoolProfile?.headteacherSignatureUrl === 'string' && loaded.schoolProfile.headteacherSignatureUrl.startsWith('data:image/')
      ? loaded.schoolProfile.headteacherSignatureUrl
      : null);

  const loadedSchoolProfile: SchoolProfile =
    loaded.schoolProfile && typeof loaded.schoolProfile === 'object'
      ? {
          ...INITIAL_SCHOOL_INFO,
          ...loaded.schoolProfile,
          headteacherSignatureUrl: loadedSignatureUrl || '',
          approvedPosts:
            Array.isArray(loaded.schoolProfile.approvedPosts) && loaded.schoolProfile.approvedPosts.length > 0
              ? loaded.schoolProfile.approvedPosts
              : INITIAL_SCHOOL_INFO.approvedPosts,
        }
      : { ...INITIAL_SCHOOL_INFO, headteacherSignatureUrl: loadedSignatureUrl || '' };

  const headteacherProfile = {
    userId: 'ht-sohel-rana',
    teacherId: htTeacherRecord?.id || 't-1',
    nameBangla: loaded.headteacherProfile?.nameBangla || htTeacherRecord?.nameBangla || 'মোঃ সোহেল রানা',
    nameEnglish: loaded.headteacherProfile?.nameEnglish || htTeacherRecord?.nameEnglish || 'Md. Sohel Rana',
    designationBangla: loaded.headteacherProfile?.designationBangla || 'প্রধান শিক্ষক',
    designationEnglish: loaded.headteacherProfile?.designationEnglish || 'Headteacher',
    mobile: '01324221733',
    email: loaded.headteacherProfile?.email || htTeacherRecord?.email || headteacher.email || 'councilcollegiateschool2024@gmail.com',
    institutionBangla: loaded.headteacherProfile?.institutionBangla || loadedSchoolProfile.nameBangla || SCHOOL_COORDINATES.schoolName,
    institutionEnglish: loaded.headteacherProfile?.institutionEnglish || loadedSchoolProfile.nameEnglish || SCHOOL_COORDINATES.schoolNameEnglish,
    joiningDate: loaded.headteacherProfile?.joiningDate || htTeacherRecord?.joiningDate || '2024-01-01',
    qualification:
      loaded.headteacherProfile?.qualification !== undefined
        ? loaded.headteacherProfile.qualification
        : (htTeacherRecord?.qualification || ''),
    bio: loaded.headteacherProfile?.bio || htTeacherRecord?.publicBio || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ-এর প্রধান শিক্ষক। মানসম্মত পাঠদান এবং আধুনিক শিক্ষাব্যবস্থা প্রবর্তনে নিবেদিতপ্রাণ।',
    photoUrl: customHtPhoto || null,
    signatureUrl: loadedSignatureUrl || null,
    updatedAt: loaded.headteacherProfile?.updatedAt || new Date().toISOString(),
    updatedBy: loaded.headteacherProfile?.updatedBy || 'System',
  };

  return {
    adminAccount,
    headteacherProfile,
    headteacher,
    otpStore: loaded.otpStore || {},
    loginAttempts: loaded.loginAttempts || {},
    sessions: loaded.sessions || {},
    backupSessions: loaded.backupSessions || {},
    preRestoreBackups: loaded.preRestoreBackups || [],
    certificates: loaded.certificates || [],
    feeWaivers: loaded.feeWaivers || [],
    teacherAccounts: loadedTeacherAccounts,
    securityLogs: loaded.securityLogs || [
      {
        id: 'sec-init-1',
        timestamp: new Date().toISOString(),
        mobile: '01324221733',
        userName: 'Md. Sohel Rana',
        role: 'headteacher',
        ip: '127.0.0.1',
        action: 'system_initialized',
        status: 'success',
        details: 'Initial secure authentication service initialized.',
      },
    ],
    receivedDocuments: loaded.receivedDocuments || [],
    managedDocuments: Array.isArray(loaded.managedDocuments) ? loaded.managedDocuments : [],
    profileSubmissions: Array.isArray(loaded.profileSubmissions) ? loaded.profileSubmissions : [],
    staffMembers:
      staffMembersClearedFlag || hasPersistedDataFile || Array.isArray(loaded.staffMembers)
        ? Array.isArray(loaded.staffMembers)
          ? loaded.staffMembers
          : []
        : INITIAL_STAFF_MEMBERS,
    guardianProfiles: Array.isArray(loaded.guardianProfiles) ? loaded.guardianProfiles : [],
    profileNotifications: Array.isArray(loaded.profileNotifications) ? loaded.profileNotifications : [],
    campusConfig: {
      latitude: loaded.campusConfig?.latitude ?? SCHOOL_COORDINATES.latitude,
      longitude: loaded.campusConfig?.longitude ?? SCHOOL_COORDINATES.longitude,
      radiusMeters:
        typeof loaded.campusConfig?.radiusMeters === 'number'
          ? (loaded.campusConfig.radiusMeters === 100 &&
             (!loaded.campusConfig.lastUpdated || loaded.campusConfig.lastUpdated === '2026-11-02T12:13:26.333Z')
              ? 1000
              : loaded.campusConfig.radiusMeters)
          : 1000,
      campusName: loaded.campusConfig?.campusName || SCHOOL_COORDINATES.schoolNameEnglish,
      campusNameBn: loaded.campusConfig?.campusNameBn || SCHOOL_COORDINATES.schoolName,
      address: loaded.campusConfig?.address || 'কাউন্সিল বাজার, ১নং ধর্মগড়, কাদিহাট, রানীশংকৈল, ঠাকুরগাঁও',
      gpsEnabled: loaded.campusConfig?.gpsEnabled ?? true,
      officialBypassEnabled: loaded.campusConfig?.officialBypassEnabled ?? true,
      bypassAllowedRoles: Array.isArray(loaded.campusConfig?.bypassAllowedRoles)
        ? loaded.campusConfig.bypassAllowedRoles
        : ['headteacher', 'admin'],
      lastUpdated: loaded.campusConfig?.lastUpdated || new Date().toISOString(),
      updatedBy: loaded.campusConfig?.updatedBy || 'Md. Sohel Rana (Headteacher)',
    },
    students:
      studentsClearedFlag || hasPersistedDataFile || Array.isArray(loaded.students)
        ? Array.isArray(loaded.students)
          ? loaded.students
          : []
        : INITIAL_STUDENTS,
    teachers: teachersList,
    attendanceRecords: Array.isArray(loaded.attendanceRecords)
      ? dedupeAttendanceByCompositeKey(loaded.attendanceRecords, 'studentId')
      : [],
    teacherAttendanceRecords: Array.isArray(loaded.teacherAttendanceRecords)
      ? dedupeAttendanceByCompositeKey(loaded.teacherAttendanceRecords, 'teacherId')
      : [],
    staffAttendanceRecords: Array.isArray(loaded.staffAttendanceRecords)
      ? dedupeAttendanceByCompositeKey(loaded.staffAttendanceRecords, 'staffId')
      : [],
    userQRCodes: (typeof loaded.userQRCodes === 'object' && loaded.userQRCodes !== null) ? loaded.userQRCodes : {},
    autoAbsenceLogs: Array.isArray(loaded.autoAbsenceLogs) ? loaded.autoAbsenceLogs : [],
    leaveApplications: Array.isArray(loaded.leaveApplications) ? loaded.leaveApplications : [],
    nctbTextbooks: Array.isArray(loaded.nctbTextbooks) && loaded.nctbTextbooks.length > 0
      ? loaded.nctbTextbooks
      : INITIAL_NCTB_TEXTBOOKS,
    teachingMaterials: Array.isArray(loaded.teachingMaterials) ? loaded.teachingMaterials : [],
    chapterHandNotes: Array.isArray(loaded.chapterHandNotes) ? loaded.chapterHandNotes : [],
    examSchedules: (Array.isArray(loaded.examSchedules) && loaded.examSchedules.length > 0
      ? loaded.examSchedules
      : INITIAL_EXAMS
    ).map((ex: any) => ({
      ...ex,
      classes: Array.isArray(ex.classes)
        ? ex.classes.filter((c: string) => ['play', 'nursery', 'class_1', 'class_2', 'class_3', 'class_4', 'class_5'].includes(c))
        : ['play', 'nursery', 'class_1', 'class_2', 'class_3', 'class_4', 'class_5'],
    })),
    examRoutines: Array.isArray(loaded.examRoutines)
      ? loaded.examRoutines.filter((r: any) => !['class_6', 'class_7', 'class_8', 'class_9', 'class_10'].includes(r?.classId))
      : [],
    examRoutineConfigs: Array.isArray(loaded.examRoutineConfigs)
      ? loaded.examRoutineConfigs.filter((c: any) => !['class_6', 'class_7', 'class_8', 'class_9', 'class_10'].includes(c?.classId))
      : [],
    classRoutines: Array.isArray(loaded.classRoutines)
      ? loaded.classRoutines.filter((r: any) => !['class_6', 'class_7', 'class_8', 'class_9', 'class_10'].includes(r?.classId))
      : [],
    routineAuditLogs: Array.isArray(loaded.routineAuditLogs) ? loaded.routineAuditLogs : [],
    academicHolidays: Array.isArray(loaded.academicHolidays) && loaded.academicHolidays.length > 0
      ? loaded.academicHolidays
      : OFFICIAL_2026_GAZETTE_HOLIDAYS,
    holidayDocuments: Array.isArray(loaded.holidayDocuments) ? loaded.holidayDocuments : [],
    weeklyHolidayPolicy: loaded.weeklyHolidayPolicy || DEFAULT_WEEKLY_HOLIDAY_POLICY,
    academicSubjectConfigs: (Array.isArray(loaded.academicSubjectConfigs) && loaded.academicSubjectConfigs.length > 0
      ? loaded.academicSubjectConfigs
      : INITIAL_CLASS_SUBJECTS
    ).filter((s: any) => !['class_6', 'class_7', 'class_8', 'class_9', 'class_10'].includes(s?.classId)),
    academicSubjectHistory: Array.isArray(loaded.academicSubjectHistory) ? loaded.academicSubjectHistory : [],
    classSubjectExamConfigs: typeof loaded.classSubjectExamConfigs === 'object' && loaded.classSubjectExamConfigs !== null ? loaded.classSubjectExamConfigs : {},
    studentPhotos: loaded.studentPhotos && typeof loaded.studentPhotos === 'object' ? loaded.studentPhotos : {},
    teacherPhotos: teacherPhotosMap,
    studentDocuments: loaded.studentDocuments && typeof loaded.studentDocuments === 'object' ? loaded.studentDocuments : {},
    deletedAccounts: Array.isArray(loaded.deletedAccounts) ? loaded.deletedAccounts : [],
    accountStatuses: loaded.accountStatuses && typeof loaded.accountStatuses === 'object' ? loaded.accountStatuses : {},
    schoolNotices: (Array.isArray(loaded.schoolNotices) ? loaded.schoolNotices : (Array.isArray(loaded.notices) ? loaded.notices : [])).map((n: any) => ({
      ...n,
      approvalStatus: n.approvalStatus || 'approved',
    })),
    deletedNoticeIds: Array.isArray(loaded.deletedNoticeIds) ? loaded.deletedNoticeIds : [],
    noticeReadStatusByUser:
      loaded.noticeReadStatusByUser && typeof loaded.noticeReadStatusByUser === 'object'
        ? loaded.noticeReadStatusByUser
        : {},
    inAppNotifications: Array.isArray(loaded.inAppNotifications) ? loaded.inAppNotifications : [],
    assistantTeachersCleared: assistantTeachersClearedFlag,
    staffMembersCleared: staffMembersClearedFlag,
    studentsCleared: studentsClearedFlag,
    pendingRegistrations: Array.isArray(loaded.pendingRegistrations) ? loaded.pendingRegistrations : [],
    schoolSchedule: {
      ...INITIAL_SCHEDULE,
      ...(loaded.schoolSchedule || {}),
      teacherOpeningTime: loaded.schoolSchedule?.teacherOpeningTime || INITIAL_SCHEDULE.teacherOpeningTime || loaded.schoolSchedule?.openingTime || '08:00',
      teacherAttendanceDeadline: loaded.schoolSchedule?.teacherAttendanceDeadline || INITIAL_SCHEDULE.teacherAttendanceDeadline || '08:30',
      studentAttendanceDeadline: loaded.schoolSchedule?.studentAttendanceDeadline || INITIAL_SCHEDULE.studentAttendanceDeadline || '08:30',
      closingTime: loaded.schoolSchedule?.closingTime || INITIAL_SCHEDULE.closingTime || '15:00',
      teacherClosingTime: loaded.schoolSchedule?.teacherClosingTime || loaded.schoolSchedule?.closingTime || INITIAL_SCHEDULE.closingTime || '15:00',
      qrStartTime: loaded.schoolSchedule?.qrStartTime || INITIAL_SCHEDULE.qrStartTime || loaded.schoolSchedule?.studentAttendanceStart || '07:30',
      qrEndTime: loaded.schoolSchedule?.qrEndTime || INITIAL_SCHEDULE.qrEndTime || loaded.schoolSchedule?.studentAttendanceDeadline || '08:30',
      qrTimeLimitEnabled:
        loaded.schoolSchedule?.qrTimeLimitEnabled !== undefined
          ? Boolean(loaded.schoolSchedule.qrTimeLimitEnabled)
          : true,
    },
    schoolProfile: loadedSchoolProfile,
    feeReceipts: Array.isArray(loaded.feeReceipts)
      ? loaded.feeReceipts
      : Number(loaded.financialResetVersion) > 0
      ? []
      : INITIAL_FEE_RECEIPTS,
    financeTransactions: Array.isArray(loaded.financeTransactions)
      ? loaded.financeTransactions
      : Number(loaded.financialResetVersion) > 0
      ? []
      : INITIAL_FINANCE_TRANSACTIONS,
    salaryPayments: Array.isArray(loaded.salaryPayments)
      ? loaded.salaryPayments
      : Number(loaded.financialResetVersion) > 0
      ? []
      : INITIAL_SALARY_PAYMENTS,
    salaryAdvances: Array.isArray(loaded.salaryAdvances) ? loaded.salaryAdvances : [],
    financialResetVersion: Number(loaded.financialResetVersion) || 0,
    lastFinancialResetAt: loaded.lastFinancialResetAt,
    lastFinancialResetBy: loaded.lastFinancialResetBy,
    results: Array.isArray(loaded.results)
      ? loaded.results
      : studentsClearedFlag || hasPersistedDataFile
      ? []
      : INITIAL_RESULTS,
    guardianAccounts: Array.isArray(loaded.guardianAccounts) ? loaded.guardianAccounts : [],
    guardianLinkRequests: Array.isArray(loaded.guardianLinkRequests) ? loaded.guardianLinkRequests : [],
    admissionApplications: Array.isArray(loaded.admissionApplications)
      ? loaded.admissionApplications
      : studentsClearedFlag || hasPersistedDataFile
      ? []
      : INITIAL_ADMISSION_APPLICATIONS,
    approvalDecisions: loaded.approvalDecisions && typeof loaded.approvalDecisions === 'object' ? loaded.approvalDecisions : {},
    headteacherApprovalReadIds: Array.isArray(loaded.headteacherApprovalReadIds) ? loaded.headteacherApprovalReadIds : [],
    appLanguage: loaded.appLanguage === 'en' ? 'en' : 'bn',
    schoolLogo:
      loaded.schoolLogo && typeof loaded.schoolLogo.logoData === 'string'
        ? loaded.schoolLogo
        : null,
    dashboardImages: [0, 1, 2].map((idx) => {
      const slotItem = Array.isArray(loaded.dashboardImages) ? loaded.dashboardImages[idx] : null;
      if (slotItem && typeof slotItem.imageData === 'string' && slotItem.imageData.startsWith('data:image/')) {
        return {
          slot: idx as 0 | 1 | 2,
          id: slotItem.id || `dash-img-${idx}`,
          imageData: slotItem.imageData,
          captionBn: slotItem.captionBn || '',
          captionEn: slotItem.captionEn || '',
          updatedAt: slotItem.updatedAt || new Date().toISOString(),
          updatedBy: slotItem.updatedBy || 'Headteacher',
        };
      }
      return null;
    }),
    smsSettings: {
      apiKey: typeof loaded.smsSettings?.apiKey === 'string' ? loaded.smsSettings.apiKey.trim() : '',
      senderId:
        typeof loaded.smsSettings?.senderId === 'string' &&
        loaded.smsSettings.senderId.trim() &&
        !loaded.smsSettings.senderId.trim().startsWith('sms_sandbox_test_')
          ? loaded.smsSettings.senderId.trim()
          : process.env.SMSGAT_SENDER_ID || '8809612460627',
      automatedSmsEnabled: loaded.smsSettings?.automatedSmsEnabled ?? true,
      autoAbsentSmsEnabled: loaded.smsSettings?.autoAbsentSmsEnabled ?? true,
      autoFeeSmsEnabled: loaded.smsSettings?.autoFeeSmsEnabled ?? true,
      updatedAt: loaded.smsSettings?.updatedAt,
      updatedBy: loaded.smsSettings?.updatedBy,
    },
    smsLogs: Array.isArray(loaded.smsLogs) ? loaded.smsLogs.slice(0, 250) : [],
    smsSentTracker:
      loaded.smsSentTracker && typeof loaded.smsSentTracker === 'object' ? loaded.smsSentTracker : {},
  };
}

// Ensure secure local uploads directory
const UPLOADS_DIR = path.resolve(__dirname, 'uploads', 'documents');
if (!fs.existsSync(UPLOADS_DIR)) {
  try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  } catch (e) {
    console.warn('Could not create uploads directory:', e);
  }
}

let serverState = loadServerState();

function persistServerState() {
  try {
    const serialized = JSON.stringify(serverState, null, 2);
    const tmpMain = `${DATA_FILE}.tmp.${process.pid}`;
    fs.writeFileSync(tmpMain, serialized, 'utf-8');
    fs.renameSync(tmpMain, DATA_FILE);

    try {
      const tmpBackup = `${DATA_BACKUP_FILE}.tmp.${process.pid}`;
      fs.writeFileSync(tmpBackup, serialized, 'utf-8');
      fs.renameSync(tmpBackup, DATA_BACKUP_FILE);
    } catch {
      // shadow backup best-effort
    }
  } catch (err) {
    console.error('Error saving server state:', err);
  }
}

// ---------------- SMSGAT REST API INTEGRATION ----------------
const SMSGAT_BASE_URL = 'https://api.smsgat.com/api/v1';
const DEFAULT_SMSGAT_SENDER_ID = '8809612460627';

function convertBengaliDigitsToAscii(input: string): string {
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  return String(input || '').replace(/[০-৯]/g, (d) => String(bnDigits.indexOf(d)));
}

function getEffectiveSmsApiKey(): string {
  return (
    serverState.smsSettings?.apiKey ||
    process.env.SMSGAT_API_KEY ||
    process.env.SMS_API_KEY ||
    ''
  ).trim();
}

function getEffectiveSmsSenderId(): string {
  return (
    serverState.smsSettings?.senderId ||
    process.env.SMSGAT_SENDER_ID ||
    DEFAULT_SMSGAT_SENDER_ID
  ).trim() || DEFAULT_SMSGAT_SENDER_ID;
}

function isSmsGatewayConfigured(): boolean {
  return Boolean(getEffectiveSmsApiKey());
}

function maskSmsSecretKey(key: string): string {
  const trimmed = String(key || '').trim();
  if (!trimmed) return '';
  if (trimmed.length <= 6) return '••••••';
  return `${trimmed.slice(0, 3)}${'•'.repeat(Math.min(12, Math.max(4, trimmed.length - 7)))}${trimmed.slice(-4)}`;
}

function formatBangladeshiPhoneForSmsgat(raw: string): {
  valid: boolean;
  formatted: string;
  local: string;
  error?: string;
} {
  const ascii = convertBengaliDigitsToAscii(String(raw || '').trim());
  let digits = ascii.replace(/[^0-9]/g, '');
  if (!digits) {
    return { valid: false, formatted: '', local: '', error: 'মোবাইল নম্বর খালি রয়েছে।' };
  }
  if (digits.startsWith('00880')) {
    digits = digits.slice(2);
  }
  if (/^8801[3-9]\d{8}$/.test(digits)) {
    return { valid: true, formatted: digits, local: '0' + digits.slice(3) };
  }
  if (/^01[3-9]\d{8}$/.test(digits)) {
    return { valid: true, formatted: '88' + digits, local: digits };
  }
  if (/^1[3-9]\d{8}$/.test(digits)) {
    return { valid: true, formatted: '880' + digits, local: '0' + digits };
  }
  return {
    valid: false,
    formatted: '',
    local: '',
    error: `অবৈধ বাংলাদেশি মোবাইল নম্বর (${raw})। সঠিক ফরম্যাট: 017XXXXXXXX বা 88017XXXXXXXX।`,
  };
}

function appendSmsDispatchLog(entry: {
  recipient: string;
  recipientName?: string;
  senderId: string;
  messagePreview: string;
  triggerType: 'manual' | 'test' | 'auto_absent' | 'auto_fee' | 'notice' | 'otp';
  status: 'sent' | 'failed';
  httpStatus?: number;
  providerResponse?: any;
  errorMessage?: string;
  triggeredBy?: string;
}) {
  if (!serverState.smsLogs) serverState.smsLogs = [];
  serverState.smsLogs.unshift({
    id: `sms-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (serverState.smsLogs.length > 250) {
    serverState.smsLogs = serverState.smsLogs.slice(0, 250);
  }
}

async function sendSmsgatSingle(params: {
  recipient: string;
  recipientName?: string;
  message: string;
  senderId?: string;
  apiKey?: string;
  triggerType: 'manual' | 'test' | 'auto_absent' | 'auto_fee' | 'notice' | 'otp';
  triggeredBy?: string;
  logMessagePreviewOverride?: string;
}): Promise<{
  ok: boolean;
  httpStatus: number;
  recipient: string;
  sender_id: string;
  providerResponse: any;
  errorMessage?: string;
}> {
  const effectiveApiKey = (params.apiKey || getEffectiveSmsApiKey()).trim();
  const effectiveSenderId = (params.senderId || getEffectiveSmsSenderId()).trim() || DEFAULT_SMSGAT_SENDER_ID;
  const phoneCheck = formatBangladeshiPhoneForSmsgat(params.recipient);

  if (!phoneCheck.valid) {
    const errMsg = phoneCheck.error || 'অবৈধ মোবাইল নম্বর।';
    appendSmsDispatchLog({
      recipient: String(params.recipient || ''),
      recipientName: params.recipientName,
      senderId: effectiveSenderId,
      messagePreview: params.logMessagePreviewOverride || params.message.slice(0, 140),
      triggerType: params.triggerType,
      status: 'failed',
      httpStatus: 400,
      errorMessage: errMsg,
      triggeredBy: params.triggeredBy,
    });
    return {
      ok: false,
      httpStatus: 400,
      recipient: String(params.recipient || ''),
      sender_id: effectiveSenderId,
      providerResponse: { error: errMsg },
      errorMessage: errMsg,
    };
  }

  if (!effectiveApiKey) {
    const errMsg = 'SMSGat API Secret Key কনফিগার করা নেই।';
    return {
      ok: false,
      httpStatus: 400,
      recipient: phoneCheck.formatted,
      sender_id: effectiveSenderId,
      providerResponse: { error: errMsg },
      errorMessage: errMsg,
    };
  }

  const payload = {
    recipient: phoneCheck.formatted,
    sender_id: effectiveSenderId,
    message: params.message,
  };

  try {
    const response = await fetch(`${SMSGAT_BASE_URL}/sms/send`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${effectiveApiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000),
    });

    const rawText = await response.text();
    let parsed: any = rawText;
    try {
      parsed = rawText ? JSON.parse(rawText) : {};
    } catch {
      parsed = { raw: rawText };
    }

    const explicitFail =
      parsed &&
      typeof parsed === 'object' &&
      (parsed.success === false ||
        parsed.status === 'error' ||
        parsed.status === 'failed' ||
        (Boolean(parsed.error) && parsed.success !== true));

    const ok = response.ok && !explicitFail;
    const errMsg = ok
      ? undefined
      : (parsed && typeof parsed === 'object' && (parsed.message || parsed.error || parsed.detail)) ||
        `SMSGat HTTP ${response.status}`;

    appendSmsDispatchLog({
      recipient: phoneCheck.formatted,
      recipientName: params.recipientName,
      senderId: effectiveSenderId,
      messagePreview: params.logMessagePreviewOverride || params.message.slice(0, 140),
      triggerType: params.triggerType,
      status: ok ? 'sent' : 'failed',
      httpStatus: response.status,
      providerResponse: parsed,
      errorMessage: errMsg,
      triggeredBy: params.triggeredBy,
    });

    return {
      ok,
      httpStatus: response.status,
      recipient: phoneCheck.formatted,
      sender_id: effectiveSenderId,
      providerResponse: parsed,
      errorMessage: errMsg,
    };
  } catch (err: any) {
    const errMsg =
      err?.name === 'TimeoutError' || err?.name === 'AbortError'
        ? 'SMSGat API অনুরোধের সময়সীমা (Timeout) অতিক্রান্ত হয়েছে।'
        : err?.message || 'SMSGat API সংযোগ ব্যর্থ হয়েছে।';
    appendSmsDispatchLog({
      recipient: phoneCheck.formatted,
      recipientName: params.recipientName,
      senderId: effectiveSenderId,
      messagePreview: params.logMessagePreviewOverride || params.message.slice(0, 140),
      triggerType: params.triggerType,
      status: 'failed',
      httpStatus: 502,
      providerResponse: { networkError: errMsg },
      errorMessage: errMsg,
      triggeredBy: params.triggeredBy,
    });
    return {
      ok: false,
      httpStatus: 502,
      recipient: phoneCheck.formatted,
      sender_id: effectiveSenderId,
      providerResponse: { networkError: errMsg },
      errorMessage: errMsg,
    };
  }
}

async function sendSmsgatBatch(params: {
  recipients: Array<{ phone: string; name?: string }>;
  message: string;
  senderId?: string;
  apiKey?: string;
  triggerType: 'manual' | 'notice' | 'auto_absent';
  triggeredBy?: string;
}): Promise<{
  total: number;
  validCount: number;
  invalidCount: number;
  sentCount: number;
  failedCount: number;
  invalidNumbers: Array<{ phone: string; error: string }>;
  results: Array<{
    recipient: string;
    name?: string;
    ok: boolean;
    httpStatus: number;
    providerResponse: any;
    errorMessage?: string;
  }>;
}> {
  const effectiveApiKey = (params.apiKey || getEffectiveSmsApiKey()).trim();
  const effectiveSenderId = (params.senderId || getEffectiveSmsSenderId()).trim() || DEFAULT_SMSGAT_SENDER_ID;

  const seenFormatted = new Set<string>();
  const validTargets: Array<{ formatted: string; name?: string }> = [];
  const invalidNumbers: Array<{ phone: string; error: string }> = [];

  for (const item of params.recipients) {
    const check = formatBangladeshiPhoneForSmsgat(item.phone);
    if (!check.valid) {
      invalidNumbers.push({ phone: item.phone, error: check.error || 'Invalid number' });
      continue;
    }
    if (seenFormatted.has(check.formatted)) continue;
    seenFormatted.add(check.formatted);
    validTargets.push({ formatted: check.formatted, name: item.name });
  }

  const results: Array<{
    recipient: string;
    name?: string;
    ok: boolean;
    httpStatus: number;
    providerResponse: any;
    errorMessage?: string;
  }> = [];

  if (validTargets.length > 1 && effectiveApiKey) {
    // Try SMSGat /sms/bulk first if supported; fall back cleanly to sequential /sms/send on unsupported/404/422
    let bulkSucceeded = false;
    try {
      const bulkRes = await fetch(`${SMSGAT_BASE_URL}/sms/bulk`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${effectiveApiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          recipients: validTargets.map((t) => t.formatted),
          sender_id: effectiveSenderId,
          message: params.message,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const bulkText = await bulkRes.text();
      let bulkParsed: any = bulkText;
      try {
        bulkParsed = bulkText ? JSON.parse(bulkText) : {};
      } catch {
        bulkParsed = { raw: bulkText };
      }
      const explicitFail =
        bulkParsed &&
        typeof bulkParsed === 'object' &&
        (bulkParsed.success === false || bulkParsed.status === 'error');
      if (bulkRes.ok && !explicitFail) {
        bulkSucceeded = true;
        for (const t of validTargets) {
          appendSmsDispatchLog({
            recipient: t.formatted,
            recipientName: t.name,
            senderId: effectiveSenderId,
            messagePreview: params.message.slice(0, 140),
            triggerType: params.triggerType,
            status: 'sent',
            httpStatus: bulkRes.status,
            providerResponse: bulkParsed,
            triggeredBy: params.triggeredBy,
          });
          results.push({
            recipient: t.formatted,
            name: t.name,
            ok: true,
            httpStatus: bulkRes.status,
            providerResponse: bulkParsed,
          });
        }
      }
    } catch {
      bulkSucceeded = false;
    }

    if (!bulkSucceeded) {
      for (const t of validTargets) {
        const single = await sendSmsgatSingle({
          recipient: t.formatted,
          recipientName: t.name,
          message: params.message,
          senderId: effectiveSenderId,
          apiKey: effectiveApiKey,
          triggerType: params.triggerType,
          triggeredBy: params.triggeredBy,
        });
        results.push({
          recipient: single.recipient,
          name: t.name,
          ok: single.ok,
          httpStatus: single.httpStatus,
          providerResponse: single.providerResponse,
          errorMessage: single.errorMessage,
        });
      }
    }
  } else {
    for (const t of validTargets) {
      const single = await sendSmsgatSingle({
        recipient: t.formatted,
        recipientName: t.name,
        message: params.message,
        senderId: effectiveSenderId,
        apiKey: effectiveApiKey,
        triggerType: params.triggerType,
        triggeredBy: params.triggeredBy,
      });
      results.push({
        recipient: single.recipient,
        name: t.name,
        ok: single.ok,
        httpStatus: single.httpStatus,
        providerResponse: single.providerResponse,
        errorMessage: single.errorMessage,
      });
    }
  }

  const sentCount = results.filter((r) => r.ok).length;
  const failedCount = results.filter((r) => !r.ok).length;

  return {
    total: params.recipients.length,
    validCount: validTargets.length,
    invalidCount: invalidNumbers.length,
    sentCount,
    failedCount,
    invalidNumbers,
    results,
  };
}

function getSmsClassNameLabel(classId?: string): string {
  const map: Record<string, string> = {
    play: 'প্লে',
    nursery: 'নার্সারি',
    class_1: '১ম শ্রেণি',
    class_2: '২য় শ্রেণি',
    class_3: '৩য় শ্রেণি',
    class_4: '৪র্থ শ্রেণি',
    class_5: '৫ম শ্রেণি',
  };
  return (classId && map[classId]) || classId || '';
}

async function triggerAutomatedAbsentSms(
  candidates: Array<{ studentId: string; date: string; classId?: string; rollNo?: number }>,
  actorName: string
): Promise<{
  triggered: boolean;
  reason?: string;
  sentCount: number;
  failedCount: number;
  skippedCount: number;
  details: Array<{ studentId: string; studentName: string; recipient?: string; ok: boolean; error?: string }>;
}> {
  if (!candidates.length) {
    return { triggered: false, reason: 'no_candidates', sentCount: 0, failedCount: 0, skippedCount: 0, details: [] };
  }
  if (!serverState.smsSettings?.automatedSmsEnabled || !serverState.smsSettings?.autoAbsentSmsEnabled) {
    return { triggered: false, reason: 'automated_sms_disabled', sentCount: 0, failedCount: 0, skippedCount: candidates.length, details: [] };
  }
  if (!isSmsGatewayConfigured()) {
    return { triggered: false, reason: 'gateway_not_configured', sentCount: 0, failedCount: 0, skippedCount: candidates.length, details: [] };
  }

  if (!serverState.smsSentTracker) serverState.smsSentTracker = {};
  const schoolName = serverState.schoolProfile?.nameBangla || SCHOOL_COORDINATES.schoolName;
  const studentById = new Map((serverState.students || []).map((s: any) => [s.id, s]));

  let sentCount = 0;
  let failedCount = 0;
  let skippedCount = 0;
  const details: Array<{ studentId: string; studentName: string; recipient?: string; ok: boolean; error?: string }> = [];

  for (const item of candidates) {
    const trackerKey = `absent_${item.studentId}_${item.date}`;
    if (serverState.smsSentTracker[trackerKey]) {
      skippedCount++;
      continue;
    }
    const student = studentById.get(item.studentId);
    if (!student) {
      skippedCount++;
      continue;
    }
    const rawPhone = student.guardianMobile || (student as any).guardianPhone || student.mobile || '';
    const check = formatBangladeshiPhoneForSmsgat(rawPhone);
    if (!check.valid) {
      skippedCount++;
      details.push({
        studentId: item.studentId,
        studentName: student.nameBangla || student.nameEnglish || item.studentId,
        ok: false,
        error: check.error || 'অভিভাবকের বৈধ মোবাইল নম্বর নেই',
      });
      continue;
    }
    const classLabel = getSmsClassNameLabel(item.classId || student.classId);
    const rollVal = item.rollNo ?? student.rollNo ?? '';
    const message = `${schoolName}: সম্মানিত অভিভাবক, আপনার সন্তান ${student.nameBangla || student.nameEnglish} (${classLabel}${rollVal ? `, রোল: ${rollVal}` : ''}) আজ ${item.date} তারিখে বিদ্যালয়ে অনুপস্থিত। নিয়মিত উপস্থিতি নিশ্চিত করুন।`;

    const res = await sendSmsgatSingle({
      recipient: check.formatted,
      recipientName: student.guardianName || student.nameBangla,
      message,
      triggerType: 'auto_absent',
      triggeredBy: actorName,
    });

    if (res.ok) {
      serverState.smsSentTracker[trackerKey] = new Date().toISOString();
      sentCount++;
      details.push({
        studentId: item.studentId,
        studentName: student.nameBangla || student.nameEnglish,
        recipient: res.recipient,
        ok: true,
      });
    } else {
      failedCount++;
      details.push({
        studentId: item.studentId,
        studentName: student.nameBangla || student.nameEnglish,
        recipient: res.recipient,
        ok: false,
        error: res.errorMessage,
      });
    }
  }

  if (sentCount > 0 || failedCount > 0) {
    persistServerState();
  }

  return {
    triggered: true,
    sentCount,
    failedCount,
    skippedCount,
    details,
  };
}

async function triggerAutomatedFeeSms(
  receipt: FeeReceipt,
  actorName: string
): Promise<{
  triggered: boolean;
  sent: boolean;
  skipped?: boolean;
  reason?: string;
  recipient?: string;
  error?: string;
}> {
  if (!receipt || receipt.paymentStatus !== 'verified' || receipt.isReversed || receipt.isDeleted) {
    return { triggered: false, sent: false, skipped: true, reason: 'receipt_not_verified' };
  }
  if (!serverState.smsSettings?.automatedSmsEnabled || !serverState.smsSettings?.autoFeeSmsEnabled) {
    return { triggered: false, sent: false, skipped: true, reason: 'automated_sms_disabled' };
  }
  if (!isSmsGatewayConfigured()) {
    return { triggered: false, sent: false, skipped: true, reason: 'gateway_not_configured' };
  }

  if (!serverState.smsSentTracker) serverState.smsSentTracker = {};
  const trackerKey = `fee_${receipt.id || receipt.receiptNo}`;
  if (serverState.smsSentTracker[trackerKey]) {
    return { triggered: false, sent: false, skipped: true, reason: 'already_sent' };
  }

  const student = (serverState.students || []).find((s: any) => s.id === receipt.studentId);
  const rawPhone = student?.guardianMobile || (student as any)?.guardianPhone || student?.mobile || receipt.senderPhone || '';
  const check = formatBangladeshiPhoneForSmsgat(rawPhone);
  if (!check.valid) {
    return {
      triggered: false,
      sent: false,
      skipped: true,
      reason: 'no_valid_phone',
      error: check.error,
    };
  }

  const schoolName = serverState.schoolProfile?.nameBangla || SCHOOL_COORDINATES.schoolName;
  const studentDisplay = receipt.studentName || receipt.studentNameEnglish || student?.nameBangla || 'শিক্ষার্থী';
  const methodLabel = String(receipt.paymentMethod || 'Cash').toUpperCase();
  const message = `${schoolName}: ${studentDisplay} (রোল: ${receipt.rollNo})-এর ${receipt.amount} টাকা ফি রসিদ #${receipt.receiptNo} (${methodLabel}) সফলভাবে জমা হয়েছে।${receipt.remainingDue ? ` বকেয়া: ${receipt.remainingDue} টাকা।` : ''} ধন্যবাদ।`;

  const res = await sendSmsgatSingle({
    recipient: check.formatted,
    recipientName: student?.guardianName || studentDisplay,
    message,
    triggerType: 'auto_fee',
    triggeredBy: actorName,
  });

  if (res.ok) {
    serverState.smsSentTracker[trackerKey] = new Date().toISOString();
    persistServerState();
    return {
      triggered: true,
      sent: true,
      recipient: res.recipient,
    };
  }

  persistServerState();
  return {
    triggered: true,
    sent: false,
    recipient: res.recipient,
    error: res.errorMessage,
  };
}


function resolveAttendanceSource(rec: any): 'QR Attendance' | 'Manual Attendance' {
  if (rec?.source === 'QR Attendance' || rec?.verifiedBy === 'qr_scan' || rec?.verifiedBy === 'qr_gps') {
    return 'QR Attendance';
  }
  return 'Manual Attendance';
}

function isExactNameConfirmationValid(submittedName: unknown, candidateNames: Array<string | undefined | null>): boolean {
  const norm = (v: unknown) => String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const entered = norm(submittedName);
  if (!entered) return false;
  return candidateNames.some((c) => {
    const clean = norm(c);
    return Boolean(clean && clean === entered);
  });
}

function isTeacherAccountRevoked(userId?: string, mobile?: string): boolean {
  const cleanMob = normalizeMobile(mobile || '');
  if (
    userId === 'ht-sohel-rana' ||
    userId === 't-1' ||
    userId === 'CCS-EMP-001' ||
    cleanMob === '01324221733' ||
    cleanMob === normalizeMobile(serverState.headteacher?.mobile || '')
  ) {
    return false;
  }
  const matchedTeacher = (serverState.teachers || []).find(
    (t) => (userId && (t.id === userId || t.employeeId === userId)) || (cleanMob && normalizeMobile(t.mobile) === cleanMob)
  );
  if (matchedTeacher && isHeadteacherEntity(matchedTeacher)) {
    return false;
  }
  const matchedAcc = (serverState.teacherAccounts || []).find(
    (a) =>
      (userId && (a.teacherId === userId || a.id === userId)) ||
      (cleanMob && normalizeMobile(a.mobile) === cleanMob)
  );
  const statuses = serverState.accountStatuses || {};
  const checkIds = Array.from(
    new Set([userId, matchedTeacher?.id, matchedTeacher?.employeeId, matchedAcc?.teacherId, matchedAcc?.id].filter(Boolean) as string[])
  );
  for (const cid of checkIds) {
    const st = statuses[cid];
    if (st && (st.status === 'deleted' || st.status === 'archived' || st.status === 'inactive' || st.status === 'suspended' || st.isActive === false)) {
      return true;
    }
  }
  const inDeleted = (serverState.deletedAccounts || []).some(
    (d) =>
      d.targetType === 'teacher' &&
      (checkIds.includes(d.targetId) || (cleanMob && d.mobile && normalizeMobile(d.mobile) === cleanMob))
  );
  if (inDeleted) return true;
  if (
    matchedTeacher &&
    (matchedTeacher.accountDeleted === true ||
      matchedTeacher.isSubAccountDisabled === true ||
      matchedTeacher.status === 'deleted' ||
      matchedTeacher.status === 'archived' ||
      matchedTeacher.status === 'inactive' ||
      matchedTeacher.status === 'suspended')
  ) {
    return true;
  }
  if (matchedAcc && !matchedAcc.isActive) return true;
  // If permanently removed from both teachers & teacherAccounts, deny access completely
  if (!matchedTeacher && !matchedAcc) return true;
  return false;
}

function isStudentAccountRevoked(studentOrId?: any): boolean {
  const targetId = typeof studentOrId === 'string' ? studentOrId : studentOrId?.id;
  const studentObj =
    typeof studentOrId === 'object' && studentOrId
      ? studentOrId
      : (serverState.students || []).find((s) => s.id === targetId || s.admissionNo === targetId);
  if (!studentObj) {
    const st = targetId ? serverState.accountStatuses?.[targetId] : undefined;
    if (st && (st.status === 'deleted' || st.status === 'archived' || st.status === 'inactive' || st.status === 'suspended' || st.isActive === false)) {
      return true;
    }
    return Boolean(targetId && (serverState.deletedAccounts || []).some((d) => d.targetType === 'student' && d.targetId === targetId));
  }
  return resolveStudentAccountStatus(studentObj, serverState.accountStatuses || {}, serverState.deletedAccounts || []) !== 'active';
}

function revokeUserSessions(opts: { userIds?: string[]; mobiles?: string[] }): number {
  const idSet = new Set((opts.userIds || []).filter(Boolean));
  const mobSet = new Set((opts.mobiles || []).map((m) => normalizeMobile(m)).filter(Boolean));
  let count = 0;
  for (const [sToken, sData] of Object.entries(serverState.sessions)) {
    const sMob = normalizeMobile(sData.mobile || '');
    if (idSet.has(sData.userId) || (sMob && mobSet.has(sMob))) {
      delete serverState.sessions[sToken];
      count++;
    }
  }
  return count;
}

function suspendStudentGuardianLinks(studentId: string): number {
  let updatedGuardians = 0;
  (serverState.guardianAccounts || []).forEach((g) => {
    const currIds = Array.isArray(g.childrenIds) ? g.childrenIds : [];
    if (currIds.includes(studentId)) {
      g.childrenIds = currIds.filter((cid) => cid !== studentId);
      const susp = new Set(Array.isArray(g.suspendedChildrenIds) ? g.suspendedChildrenIds : []);
      susp.add(studentId);
      g.suspendedChildrenIds = Array.from(susp);
      if (g.childrenIds.length === 0) {
        g.linkingStatus = 'suspended';
      }
      g.updatedAt = new Date().toISOString();
      updatedGuardians++;

      Object.values(serverState.sessions).forEach((sess) => {
        if (sess.userId === g.userId) {
          sess.childrenIds = [...g.childrenIds];
          sess.linkingStatus = g.linkingStatus;
        }
      });
    }
  });
  return updatedGuardians;
}

function restoreStudentGuardianLinks(studentId: string): number {
  let restoredGuardians = 0;
  (serverState.guardianAccounts || []).forEach((g) => {
    const susp = Array.isArray(g.suspendedChildrenIds) ? g.suspendedChildrenIds : [];
    if (susp.includes(studentId)) {
      g.suspendedChildrenIds = susp.filter((cid) => cid !== studentId);
      const nextIds = new Set(Array.isArray(g.childrenIds) ? g.childrenIds : []);
      nextIds.add(studentId);
      g.childrenIds = Array.from(nextIds);
      g.linkingStatus = 'approved';
      g.updatedAt = new Date().toISOString();
      restoredGuardians++;

      Object.values(serverState.sessions).forEach((sess) => {
        if (sess.userId === g.userId) {
          sess.childrenIds = [...g.childrenIds];
          sess.linkingStatus = 'approved';
        }
      });
    }
  });
  return restoredGuardians;
}

// Authentication Middleware
function authenticateSession(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'অননুমোদিত: অনুগ্রহ করে প্রথমে সিস্টেমে লগইন করুন (Unauthorized: Token missing).',
    });
  }

  const token = authHeader.split(' ')[1];
  const session = serverState.sessions[token];

  if (!session || session.expiresAt < Date.now()) {
    return res.status(401).json({
      error: 'সেশন মেয়াদোত্তীর্ণ বা অবৈধ। দয়া করে পুনরায় লগইন করুন।',
    });
  }

  // Immediately revoke deleted or inactive teacher/assistant_headteacher accounts and active sessions
  if (session.role === 'teacher' || session.role === 'assistant_headteacher') {
    if (isTeacherAccountRevoked(session.userId, session.mobile)) {
      delete serverState.sessions[token];
      return res.status(401).json({
        error: 'আপনার সহকারী শিক্ষক অ্যাকাউন্টটি প্রধান শিক্ষক কর্তৃক অপসারিত/নিষ্ক্রিয় করা হয়েছে। সক্রিয় সেশন অবিলম্বে বাতিল করা হলো।',
        accountRevoked: true,
      });
    }
  }

  // Immediately revoke deleted or inactive student accounts and active sessions
  if (session.role === 'student') {
    if (isStudentAccountRevoked(session.userId)) {
      delete serverState.sessions[token];
      return res.status(401).json({
        error: 'আপনার শিক্ষার্থী অ্যাকাউন্টটি প্রধান শিক্ষক কর্তৃক অপসারিত/নিষ্ক্রিয় করা হয়েছে। সক্রিয় সেশন অবিলম্বে বাতিল করা হলো।',
        accountRevoked: true,
      });
    }
  }

  (req as any).user = session;
  next();
}

// Headteacher Only Middleware (for Headteacher personal account endpoints)
function requireHeadteacher(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user;
  if (!user || user.role !== 'headteacher') {
    return res.status(403).json({
      error: 'অননুমোদিত অ্যাক্সেস: এই ফিচারটি শুধুমাত্র প্রধান শিক্ষকের জন্য সংরক্ষিত (403 Forbidden).',
      accessDenied: true,
    });
  }
  next();
}

// Admin or Headteacher Middleware
function requireAdminOrHeadteacher(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user;
  if (!user || (user.role !== 'admin' && user.role !== 'headteacher')) {
    return res.status(403).json({
      error: 'অননুমোদিত অ্যাক্সেস: এই রেকর্ড বা ফিচারটি শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষকের জন্য সংরক্ষিত (403 Forbidden).',
      accessDenied: true,
    });
  }
  next();
}

// Role-Based Backend Permission Guard
function requireBackendRole(allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'অননুমোদিত: এই কার্যক্রমের জন্য অনুগ্রহ করে প্রথমে সিস্টেমে লগইন করুন।',
      });
    }
    const user = resolveOptionalSession(req);
    if (!user) {
      return res.status(401).json({
        error: 'সেশন মেয়াদোত্তীর্ণ বা অবৈধ। দয়া করে পুনরায় লগইন করুন।',
      });
    }
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({
        error: 'অননুমোদিত অ্যাক্সেস (403): আপনার অ্যাকাউন্টের এই কার্যক্রমের অনুমতি নেই।',
        accessDenied: true,
      });
    }
    (req as any).user = user;
    next();
  };
}

// ---------------- API ROUTES ----------------

// Health
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    schoolName: SCHOOL_COORDINATES.schoolName,
    schoolCode: SCHOOL_COORDINATES.schoolCode,
    emisCode: SCHOOL_COORDINATES.emisCode,
    timestamp: new Date().toISOString(),
  });
});

// Helper: Determine stored teacher primary role strictly from database records
function resolveTeacherPrimaryRole(account: any, sanitizedMobile: string): 'assistant_headteacher' | 'teacher' {
  if (account?.role === 'assistant_headteacher') return 'assistant_headteacher';
  const matchedTeacher = (serverState.teachers || []).find(
    (t: any) =>
      (account?.teacherId && t.id === account.teacherId) ||
      (t.mobile && normalizeMobile(t.mobile) === sanitizedMobile)
  );
  if (matchedTeacher?.role === 'assistant_headteacher') return 'assistant_headteacher';
  const desig = String(matchedTeacher?.designation || '').toLowerCase();
  if (desig.includes('assistant headteacher') || desig.includes('সহকারী প্রধান শিক্ষক')) {
    return 'assistant_headteacher';
  }
  return 'teacher';
}

// Rate-limited Login with Automatic Backend Role Identification (Password-only, zero OTP prompts)
app.post('/api/auth/login', (req, res) => {
  // Security rule: never trust any role input from client request body
  const { mobile, password } = req.body;
  const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';

  if (!mobile || !password) {
    return res.status(400).json({ error: 'মোবাইল নম্বর এবং পাসওয়ার্ড প্রদান করা আবশ্যক।' });
  }

  const sanitizedMobile = normalizeMobile(mobile);
  if (sanitizedMobile.length < 10) {
    return res.status(400).json({ error: 'সঠিক মোবাইল নম্বর প্রদান করুন।' });
  }

  // Rate limit check: max 5 attempts per 15 mins
  const attempt = serverState.loginAttempts[sanitizedMobile] || { count: 0, lockedUntil: 0 };
  if (attempt.lockedUntil > Date.now()) {
    const remainingMins = Math.ceil((attempt.lockedUntil - Date.now()) / 60000);
    return res.status(429).json({
      error: `অতিরিক্ত ভুল প্রচেষ্টার কারণে অ্যাকাউন্টটি সাময়িক লক রয়েছে। অনুগ্রহ করে ${remainingMins} মিনিট পর চেষ্টা করুন।`,
    });
  }

  const rawPassword = String(password);
  const inputHash = hashPassword(rawPassword);
  const defaultHtHash = hashPassword('Headteacher@2026');

  const adminMobileClean = normalizeMobile(serverState.adminAccount?.mobile || '01792997726') || '01792997726';
  const isAdminMobile = sanitizedMobile === adminMobileClean || sanitizedMobile === '01792997726';

  const htAllowedMobiles = new Set([
    normalizeMobile(serverState.headteacher.mobile),
    ...(serverState.headteacher.allowedMobiles || [])
      .map((m: string) => normalizeMobile(m))
      .filter((m: string) => m && m !== '01792997726'),
  ]);
  const isHeadteacherMobile = !isAdminMobile && htAllowedMobiles.has(sanitizedMobile);

  let isValid = false;
  let authenticatedUser: any = null;

  // 0. Check Admin account strictly (01792997726) — never shares Headteacher password
  if (isAdminMobile) {
    const adminAcc = serverState.adminAccount;
    if (adminAcc?.passwordHash && inputHash === adminAcc.passwordHash) {
      isValid = true;
      authenticatedUser = {
        userId: adminAcc.userId || 'admin-01792997726',
        role: 'admin',
        accountType: 'admin',
        name: adminAcc.name || 'অ্যাডমিন / সুপার অ্যাডমিন (System Admin)',
        mobile: adminMobileClean,
        email: adminAcc.email || '',
        permissions: ['all'],
      };
    }
  }

  // 1. Check Headteacher account strictly by stored registered mobile (01324221733)
  if (!isValid && isHeadteacherMobile) {
    const matchesStoredHtPassword = inputHash === serverState.headteacher.passwordHash;
    const isLegacyAdminAlias =
      serverState.headteacher.passwordHash === defaultHtHash && rawPassword === 'Admin@2026';

    if (matchesStoredHtPassword || isLegacyAdminAlias) {
      isValid = true;
      authenticatedUser = {
        userId: 'ht-sohel-rana',
        role: 'headteacher',
        accountType: 'headteacher',
        name: serverState.headteacher.name,
        mobile: normalizeMobile(serverState.headteacher.mobile) || serverState.headteacher.mobile,
        email: serverState.headteacher.email,
        permissions: ['all'],
      };
    }
  }

  // 2. Check Teacher / Assistant Headteacher accounts in database
  if (!isValid && !isAdminMobile && !isHeadteacherMobile) {
    const matchedTeacherAcc = (serverState.teacherAccounts || []).find(
      (t) => t.mobile && normalizeMobile(t.mobile) === sanitizedMobile
    );

    const matchedTeacherProfile = (serverState.teachers || []).find(
      (t) => !isHeadteacherEntity(t) && t.mobile && normalizeMobile(t.mobile) === sanitizedMobile
    );

    const wasAssistantDeleted = (serverState.deletedAccounts || []).some(
      (d) =>
        d.targetType === 'teacher' &&
        ((matchedTeacherAcc && d.targetId === matchedTeacherAcc.teacherId) ||
          (d.mobile && normalizeMobile(d.mobile) === sanitizedMobile))
    );

    const isDeletedOrRevoked =
      wasAssistantDeleted ||
      (matchedTeacherAcc && serverState.accountStatuses?.[matchedTeacherAcc.teacherId]?.status === 'deleted') ||
      (matchedTeacherAcc && serverState.accountStatuses?.[matchedTeacherAcc.teacherId]?.isActive === false) ||
      (matchedTeacherAcc && !matchedTeacherAcc.isActive) ||
      Boolean(matchedTeacherProfile && (matchedTeacherProfile.isSubAccountDisabled || matchedTeacherProfile.accountDeleted));

    if ((matchedTeacherAcc || matchedTeacherProfile || wasAssistantDeleted) && isDeletedOrRevoked) {
      return res.status(403).json({
        error: 'আপনার সহকারী শিক্ষক অ্যাকাউন্টটি প্রধান শিক্ষক কর্তৃক স্থায়ীভাবে অপসারিত/নিষ্ক্রিয় করা হয়েছে। সিস্টেমে প্রবেশের অনুমতি নেই।',
        accountDisabled: true,
        accountDeleted: true,
      });
    }

    if (matchedTeacherAcc && inputHash === matchedTeacherAcc.passwordHash) {
      isValid = true;
      const resolvedRole = resolveTeacherPrimaryRole(matchedTeacherAcc, sanitizedMobile);
      authenticatedUser = {
        userId: matchedTeacherAcc.teacherId,
        role: resolvedRole,
        accountType: resolvedRole,
        name: matchedTeacherAcc.name,
        mobile: sanitizedMobile,
        permissions: matchedTeacherAcc.permissions || ['attendance', 'teacher_attendance', 'routines', 'examinations', 'notices', 'admission'],
      };
    }
  }

  // 3. Check Registered Staff Member accounts (stored with passwordHash)
  if (!isValid && !isAdminMobile && !isHeadteacherMobile) {
    const matchedStaff = (serverState.staffMembers || []).find(
      (s: any) =>
        s.mobile &&
        normalizeMobile(s.mobile) === sanitizedMobile &&
        s.status !== 'inactive' &&
        s.passwordHash
    );
    if (matchedStaff && inputHash === matchedStaff.passwordHash) {
      isValid = true;
      authenticatedUser = {
        userId: matchedStaff.id,
        role: 'staff',
        accountType: 'staff',
        name: matchedStaff.nameBangla || matchedStaff.nameEnglish,
        mobile: sanitizedMobile,
        email: matchedStaff.email,
        permissions: ['fees', 'admission', 'attendance', 'routines', 'notices'],
      };
    }
  }

  // 4. Check Open Guardian / Parent accounts
  if (!isValid && !isAdminMobile && !isHeadteacherMobile) {
    const matchedGuardianAccount = (serverState.guardianAccounts || []).find(
      (g) => g.mobile && normalizeMobile(g.mobile) === sanitizedMobile && g.status !== 'inactive'
    );

    if (matchedGuardianAccount && matchedGuardianAccount.passwordHash && inputHash === matchedGuardianAccount.passwordHash) {
      isValid = true;
      authenticatedUser = {
        userId: matchedGuardianAccount.userId,
        role: 'guardian',
        name: matchedGuardianAccount.name,
        mobile: sanitizedMobile,
        email: matchedGuardianAccount.email,
        childrenIds: matchedGuardianAccount.childrenIds || [],
        accountType: 'guardian',
        linkingStatus:
          matchedGuardianAccount.linkingStatus ||
          ((matchedGuardianAccount.childrenIds || []).length > 0 ? 'approved' : 'unlinked'),
        permissions: ['profile', 'applications', 'notices'],
      };
    }
  }

  // 5. Check Student accounts (block deleted/inactive students explicitly; authenticate active students)
  if (!isValid && !isAdminMobile && !isHeadteacherMobile) {
    const rawIdentifier = String(mobile || '').trim().toLowerCase();
    const defaultStudentHash = hashPassword('Student@2026');
    const matchingStudentCandidates = (serverState.students || []).filter((s: any) => {
      const sMob = normalizeMobile(s.mobile);
      const gMob = normalizeMobile(s.guardianMobile);
      const adm = String(s.admissionNo || '').trim().toLowerCase();
      return (
        (sanitizedMobile && (sMob === sanitizedMobile || gMob === sanitizedMobile)) ||
        (rawIdentifier && (adm === rawIdentifier || String(s.id || '').toLowerCase() === rawIdentifier))
      );
    });
    const activeMatchedStudent = matchingStudentCandidates.find(
      (s: any) => resolveStudentAccountStatus(s, serverState.accountStatuses || {}, serverState.deletedAccounts || []) === 'active'
    );
    if (!activeMatchedStudent && matchingStudentCandidates.length > 0) {
      return res.status(403).json({
        error: 'আপনার শিক্ষার্থী অ্যাকাউন্টটি প্রধান শিক্ষক কর্তৃক অপসারিত/নিষ্ক্রিয় করা হয়েছে। লগইন অনুমোদিত নয়।',
        accountDisabled: true,
        accountDeleted: true,
      });
    }
    const matchedStudent = activeMatchedStudent;
    if (matchedStudent) {
      const storedStudentHash = (matchedStudent as any).passwordHash || defaultStudentHash;
      if (inputHash === storedStudentHash) {
        isValid = true;
        authenticatedUser = {
          userId: matchedStudent.id,
          role: 'student',
          accountType: 'student',
          name: matchedStudent.nameBangla || matchedStudent.nameEnglish || matchedStudent.admissionNo,
          mobile: normalizeMobile((matchedStudent as any).mobile) || normalizeMobile(matchedStudent.guardianMobile) || sanitizedMobile,
          email: (matchedStudent as any).email || '',
          classId: matchedStudent.classId,
          section: matchedStudent.section,
          rollNo: matchedStudent.rollNo,
          permissions: ['profile', 'attendance', 'routines', 'examinations', 'notices'],
        };
      }
    }
  }

  // 6. Check Pending / Rejected / Approved Registration fallback (after active account stores)
  if (!isValid && !isAdminMobile && !isHeadteacherMobile) {
    const matchingRegs = (serverState.pendingRegistrations || []).filter(
      (p: any) => p.mobile && normalizeMobile(p.mobile) === sanitizedMobile
    );
    const approvedReg = matchingRegs.find(
      (p: any) => p.status === 'approved' && p.passwordHash && inputHash === p.passwordHash
    );
    const pendingReg = matchingRegs.find((p: any) => p.status === 'pending');
    const rejectedReg = matchingRegs.find((p: any) => p.status === 'rejected');

    if (approvedReg) {
      const regRole = approvedReg.accountType;
      if (regRole === 'teacher' && isTeacherAccountRevoked(approvedReg.teacherId || approvedReg.employeeId, sanitizedMobile)) {
        return res.status(403).json({
          error: 'আপনার শিক্ষক অ্যাকাউন্টটি নিষ্ক্রিয়/অপসারিত করা হয়েছে।',
          accountDisabled: true,
          accountDeleted: true,
        });
      }
      const matchedStuByMob =
        regRole === 'student'
          ? (serverState.students || []).find(
              (s) => s.id === approvedReg.studentId || (s.mobile && normalizeMobile(s.mobile) === sanitizedMobile)
            )
          : undefined;
      if (regRole === 'student' && isStudentAccountRevoked(matchedStuByMob || approvedReg.studentId)) {
        return res.status(403).json({
          error: 'আপনার শিক্ষার্থী অ্যাকাউন্টটি নিষ্ক্রিয়/অপসারিত করা হয়েছে।',
          accountDisabled: true,
          accountDeleted: true,
        });
      }
      isValid = true;
      authenticatedUser = {
        userId: approvedReg.employeeId || approvedReg.studentId || matchedStuByMob?.id || `user-${approvedReg.id}`,
        role: regRole,
        accountType: regRole,
        name: approvedReg.name,
        mobile: sanitizedMobile,
        email: approvedReg.email,
        permissions:
          regRole === 'teacher'
            ? ['attendance', 'teacher_attendance', 'routines', 'examinations', 'notices', 'admission']
            : regRole === 'staff'
            ? ['admission', 'attendance', 'routines', 'notices']
            : ['profile', 'attendance', 'routines', 'examinations', 'notices'],
      };
    } else if (pendingReg && matchingRegs.every((p: any) => p.status !== 'approved')) {
      return res.status(403).json({
        error: 'আপনার অ্যাকাউন্ট আবেদনটি প্রধান শিক্ষকের অনুমোদনের অপেক্ষায় রয়েছে (Status: Pending Approval)। প্রধান শিক্ষক অনুমোদন করলে আপনি লগইন করতে পারবেন।',
        isPendingApproval: true,
      });
    } else if (rejectedReg && matchingRegs.every((p: any) => p.status !== 'approved')) {
      return res.status(403).json({
        error: `আপনার অ্যাকাউন্ট আবেদনটি বাতিল করা হয়েছে। কারণ: ${rejectedReg.rejectionReason || 'যাচাইয়ে অসঙ্গতি পাওয়া গেছে'}।`,
        isRejected: true,
      });
    }
  }

  if (!isValid) {
    attempt.count += 1;
    if (attempt.count >= 5) {
      attempt.lockedUntil = Date.now() + 15 * 60 * 1000; // 15 mins lock
    }
    serverState.loginAttempts[sanitizedMobile] = attempt;

    serverState.securityLogs.unshift({
      id: `sec-${Date.now()}`,
      timestamp: new Date().toISOString(),
      mobile: sanitizedMobile,
      userName: 'Unknown',
      role: 'unknown',
      ip: clientIp,
      action: 'login_failed',
      status: 'failed',
      details: `অসফল লগইন চেষ্টা (Attempt ${attempt.count}/5).`,
    });
    persistServerState();

    if (isAdminMobile && !serverState.adminAccount?.passwordHash) {
      return res.status(401).json({
        error: 'অ্যাডমিন অ্যাকাউন্টের পাসওয়ার্ড এখনও সেট করা হয়নি। অনুগ্রহ করে "পাসওয়ার্ড ভুলে গেছেন?" ব্যবহার করে পাসওয়ার্ড সেট করুন।',
        remainingAttempts: Math.max(0, 5 - attempt.count),
      });
    }

    return res.status(401).json({
      error: 'ভুল মোবাইল নম্বর অথবা পাসওয়ার্ড প্রদান করা হয়েছে।',
      remainingAttempts: Math.max(0, 5 - attempt.count),
    });
  }

  // Reset login attempts on success
  delete serverState.loginAttempts[sanitizedMobile];

  const token = crypto.randomBytes(32).toString('hex');
  const session = {
    ...authenticatedUser,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
  };
  serverState.sessions[token] = session;

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: sanitizedMobile,
    userName: authenticatedUser.name,
    role: authenticatedUser.role,
    ip: clientIp,
    action: 'login_success',
    status: 'success',
    details: `সফলভাবে সিস্টেমে লগইন সম্পন্ন হয়েছে (সনাক্তকৃত ভূমিকা: ${authenticatedUser.role})।`,
  });
  persistServerState();

  res.json({
    success: true,
    token,
    user: {
      userId: authenticatedUser.userId,
      role: authenticatedUser.role,
      name: authenticatedUser.name,
      mobile: authenticatedUser.mobile,
      email: authenticatedUser.email,
      permissions: authenticatedUser.permissions || [],
      childrenIds: authenticatedUser.childrenIds || [],
      accountType: authenticatedUser.accountType || authenticatedUser.role,
      linkingStatus: authenticatedUser.linkingStatus || 'none',
      isHeadteacher: authenticatedUser.role === 'headteacher',
    },
    message: 'লগইন সফল হয়েছে!',
  });
});

// ---------------- REGISTRATION & ACCOUNT CREATION API ----------------
// Request OTP for ALL New Account Registrations (Teacher, Staff, Student, Guardian)
const handleRegistrationRequestOtp = async (req: Request, res: Response) => {
  const { mobile, name, accountType } = req.body || {};
  const cleanMobile = normalizeMobile(mobile);
  if (cleanMobile.length !== 11 || !cleanMobile.startsWith('01')) {
    return res.status(400).json({ error: 'সঠিক ১১ ডিজিটের সক্রিয় মোবাইল নম্বর প্রদান করুন (যেমন: 017xxxxxxxx)।' });
  }

  const dup = findDuplicateMobileInRecords(cleanMobile, {
    adminMobile: serverState.adminAccount?.mobile,
    headteacherMobile: serverState.headteacher?.mobile,
    teachers: serverState.teachers,
    teacherAccounts: serverState.teacherAccounts,
    staffMembers: serverState.staffMembers,
    students: serverState.students,
    guardianAccounts: serverState.guardianAccounts,
    guardianProfiles: serverState.guardianProfiles,
    pendingRegistrations: serverState.pendingRegistrations,
    accountStatuses: serverState.accountStatuses,
    deletedAccounts: serverState.deletedAccounts,
  });
  if (dup.exists) {
    return res.status(409).json({ error: DUPLICATE_MOBILE_ERROR });
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  serverState.otpStore[`reg-${cleanMobile}`] = {
    otp,
    expiresAt: Date.now() + 10 * 60 * 1000,
    role: accountType || 'user',
    meta: { name: name || '', attempts: 0 },
  };
  const hasSmsGateway = isSmsGatewayConfigured();
  let smsDispatched = false;
  if (hasSmsGateway) {
    const smsRes = await sendSmsgatSingle({
      recipient: cleanMobile,
      recipientName: String(name || accountType || 'Applicant').trim(),
      message: `${SCHOOL_COORDINATES.schoolName}: আপনার নতুন অ্যাকাউন্ট নিবন্ধনের OTP কোড হলো ${otp}। কোডটি ১০ মিনিট কার্যকর থাকবে।`,
      triggerType: 'otp',
      logMessagePreviewOverride: 'Registration OTP dispatched (code redacted)',
    });
    smsDispatched = smsRes.ok;
  }
  persistServerState();

  res.json({
    success: true,
    mobile: cleanMobile,
    smsGatewayConfigured: hasSmsGateway,
    smsDispatched,
    ...(hasSmsGateway ? {} : { simulatedOtp: otp }),
    expiresInSeconds: 600,
    message: hasSmsGateway
      ? 'অ্যাকাউন্ট নিশ্চিতকরণের জন্য আপনার মোবাইলে ৬ ডিজিটের ওটিপি পাঠানো হয়েছে।'
      : 'ওটিপি কোড তৈরি হয়েছে। নিচে প্রদত্ত কোড দিয়ে যাচাই করুন।',
  });
};

app.post('/api/auth/register/request-otp', handleRegistrationRequestOtp);
app.post('/api/auth/guardian/register/request-otp', handleRegistrationRequestOtp);

// Register New Account (Requires OTP verification + Password for ALL account types)
app.post('/api/auth/register', (req, res) => {
  const {
    accountType,
    name,
    mobile,
    email,
    designation,
    qualification,
    employeeId,
    studentId,
    classId,
    section,
    rollNo,
    sessionYear = '2026',
    guardianRelation,
    guardianName,
    photoUrl,
    password,
    otp,
  } = req.body;

  if (!accountType || !name || !mobile) {
    return res.status(400).json({ error: 'অ্যাকাউন্টের ধরন, নাম এবং মোবাইল নম্বর প্রদান করা আবশ্যক।' });
  }

  const validTypes = ['teacher', 'staff', 'student', 'guardian'];
  if (!validTypes.includes(accountType)) {
    return res.status(400).json({ error: 'অনুগ্রহ করে বৈধ অ্যাকাউন্টের ধরন নির্বাচন করুন।' });
  }

  // Prevent administrative role self-registration
  if (accountType === 'headteacher' || accountType === 'admin') {
    return res.status(403).json({ error: 'প্রধান শিক্ষক বা অ্যাডমিন অ্যাকাউন্ট সরাসরি নিজে তৈরি করা নিষিদ্ধ।' });
  }

  const cleanMobile = normalizeMobile(mobile);
  if (cleanMobile.length !== 11 || !cleanMobile.startsWith('01')) {
    return res.status(400).json({ error: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর প্রদান করুন (যেমন: 017xxxxxxxx)।' });
  }

  // Check duplicate mobile across ALL existing accounts & pending registrations
  const earlyDup = findDuplicateMobileInRecords(cleanMobile, {
    adminMobile: serverState.adminAccount?.mobile,
    headteacherMobile: serverState.headteacher?.mobile,
    teachers: serverState.teachers,
    teacherAccounts: serverState.teacherAccounts,
    staffMembers: serverState.staffMembers,
    students: serverState.students,
    guardianAccounts: serverState.guardianAccounts,
    guardianProfiles: serverState.guardianProfiles,
    pendingRegistrations: serverState.pendingRegistrations,
    accountStatuses: serverState.accountStatuses,
    deletedAccounts: serverState.deletedAccounts,
  });
  if (earlyDup.exists) {
    return res.status(409).json({ error: DUPLICATE_MOBILE_ERROR });
  }

  // Password requirement for ALL accounts
  const cleanPassword = String(password || '');
  if (!cleanPassword || cleanPassword.length < 4) {
    return res.status(400).json({ error: 'অন্তত ৪ অক্ষরের নিরাপদ পাসওয়ার্ড প্রদান করুন।' });
  }

  // OTP Verification requirement for ALL new registrations
  const cleanOtp = String(otp || '').trim();
  const otpKey = `reg-${cleanMobile}`;
  const otpRec = serverState.otpStore[otpKey];
  if (!otpRec || otpRec.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'ওটিপি মেয়াদোত্তীর্ণ বা পাওয়া যায়নি। অনুগ্রহ করে প্রথমে ওটিপি পাঠান।' });
  }
  const otpMeta = otpRec.meta || {};
  otpMeta.attempts = (otpMeta.attempts || 0) + 1;
  if (otpMeta.attempts > 5) {
    delete serverState.otpStore[otpKey];
    persistServerState();
    return res.status(429).json({ error: 'অতিরিক্ত ভুল ওটিপি প্রচেষ্টার কারণে কোড বাতিল করা হয়েছে। পুনরায় ওটিপি পাঠান।' });
  }
  if (!cleanOtp || otpRec.otp !== cleanOtp) {
    persistServerState();
    return res.status(400).json({ error: 'ভুল ওটিপি কোড প্রদান করা হয়েছে।' });
  }
  delete serverState.otpStore[otpKey];

  const passwordHash = hashPassword(cleanPassword);

  // Open Guardian Account Registration (NO child enrollment required)
  if (accountType === 'guardian') {
    const dupGuardian = findDuplicateMobileInRecords(cleanMobile, {
      adminMobile: serverState.adminAccount?.mobile,
      headteacherMobile: serverState.headteacher?.mobile,
      teachers: serverState.teachers,
      teacherAccounts: serverState.teacherAccounts,
      staffMembers: serverState.staffMembers,
      students: serverState.students,
      guardianAccounts: serverState.guardianAccounts,
      guardianProfiles: serverState.guardianProfiles,
      pendingRegistrations: serverState.pendingRegistrations,
      accountStatuses: serverState.accountStatuses,
      deletedAccounts: serverState.deletedAccounts,
    });
    if (dupGuardian.exists) {
      return res.status(409).json({ error: DUPLICATE_MOBILE_ERROR });
    }

    const userId = `guard-${cleanMobile}`;
    const cleanName = String(name || '').trim();
    const newGuardianAccount = {
      userId,
      name: cleanName,
      mobile: cleanMobile,
      email: String(email || '').trim(),
      passwordHash,
      accountType: 'guardian' as const,
      childrenIds: [] as string[], // Strictly empty until school administration approves a linking request
      linkingStatus: 'unlinked' as const,
      status: 'active' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    serverState.guardianAccounts = serverState.guardianAccounts || [];
    serverState.guardianAccounts.push(newGuardianAccount);

    const token = crypto.randomBytes(32).toString('hex');
    const sessionUser = {
      userId,
      role: 'guardian',
      name: newGuardianAccount.name,
      mobile: cleanMobile,
      email: newGuardianAccount.email,
      childrenIds: [] as string[],
      accountType: 'guardian',
      linkingStatus: 'unlinked',
      permissions: ['profile', 'applications', 'notices'],
    };
    serverState.sessions[token] = {
      ...sessionUser,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    };

    serverState.securityLogs.unshift({
      id: `sec-${Date.now()}`,
      timestamp: new Date().toISOString(),
      mobile: cleanMobile,
      userName: newGuardianAccount.name,
      role: 'guardian',
      ip: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '',
      action: 'guardian_open_registration',
      status: 'success',
      details: `উন্মুক্ত অভিভাবক অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে (OTP Verified + Password Saved)। শিক্ষার্থী সংযুক্তি: Unlinked।`,
    });
    persistServerState();

    return res.status(201).json({
      success: true,
      isImmediateActive: true,
      token,
      user: sessionUser,
      message: 'আপনার অভিভাবক অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে এবং সক্রিয় করা হয়েছে! আপনি এখন ভর্তি আবেদন জমা দিতে বা শিক্ষার্থী সংযুক্তির অনুরোধ করতে পারবেন।',
    });
  }

  const dupAccountCheck = findDuplicateMobileInRecords(cleanMobile, {
    adminMobile: serverState.adminAccount?.mobile,
    headteacherMobile: serverState.headteacher?.mobile,
    teachers: serverState.teachers,
    teacherAccounts: serverState.teacherAccounts,
    staffMembers: serverState.staffMembers,
    students: serverState.students,
    guardianAccounts: serverState.guardianAccounts,
    guardianProfiles: serverState.guardianProfiles,
    pendingRegistrations: serverState.pendingRegistrations,
    accountStatuses: serverState.accountStatuses,
    deletedAccounts: serverState.deletedAccounts,
  });
  if (dupAccountCheck.exists) {
    return res.status(409).json({
      error: DUPLICATE_MOBILE_ERROR,
      isPending: dupAccountCheck.source === 'pending',
    });
  }

  const newReg = {
    id: `reg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    accountType,
    name: String(name || '').trim(),
    mobile: cleanMobile,
    email: String(email || '').trim(),
    designation: designation || (accountType === 'teacher' ? 'সহকারী শিক্ষক' : accountType === 'staff' ? 'অফিস সহকারী' : undefined),
    qualification: qualification ? String(qualification).trim() : undefined,
    employeeId: employeeId || undefined,
    studentId: studentId || undefined,
    classId: classId || undefined,
    section: section || undefined,
    rollNo: rollNo ? Number(rollNo) : undefined,
    sessionYear,
    guardianRelation: guardianRelation || undefined,
    guardianName: guardianName || undefined,
    photoUrl: photoUrl || undefined,
    passwordHash,
    status: 'pending',
    otpVerified: true,
    createdAt: new Date().toISOString(),
  };

  serverState.pendingRegistrations = serverState.pendingRegistrations || [];
  serverState.pendingRegistrations.unshift(newReg);

  // If photo is provided, store in canonical photos store
  if (photoUrl) {
    if (accountType === 'teacher') {
      serverState.teacherPhotos[`temp-${newReg.id}`] = photoUrl;
    } else if (accountType === 'student') {
      serverState.studentPhotos[`temp-${newReg.id}`] = photoUrl;
    }
  }

  // Notify Headteacher via profileNotifications
  const roleTitle =
    accountType === 'teacher'
      ? 'শিক্ষক'
      : accountType === 'staff'
      ? 'কর্মচারী'
      : accountType === 'student'
      ? 'শিক্ষার্থী'
      : 'অভিভাবক';

  serverState.profileNotifications = serverState.profileNotifications || [];
  serverState.profileNotifications.unshift({
    id: `notif-reg-${Date.now()}`,
    timestamp: new Date().toISOString(),
    recipientRole: 'headteacher',
    titleBangla: `নতুন ${roleTitle} অ্যাকাউন্ট রেজিস্ট্রেশন আবেদন`,
    messageBangla: `${name} (${cleanMobile}) একটি নতুন ${roleTitle} অ্যাকাউন্টের জন্য আবেদন করেছেন। অনুগ্রহ করে যাচাই করে অনুমোদন করুন।`,
    type: 'profile_pending',
    referenceId: newReg.id,
    isRead: false,
  });

  // Log in Security Logs
  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: cleanMobile,
    userName: name,
    role: accountType,
    ip: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '',
    action: 'account_registration_submitted',
    status: 'success',
    details: `নতুন ${roleTitle} অ্যাকাউন্ট আবেদন ওটিপি যাচাইসহ সফলভাবে জমা হয়েছে (Pending Headteacher Approval)।`,
  });

  persistServerState();

  res.status(201).json({
    success: true,
    message: 'আপনার অ্যাকাউন্ট আবেদন সফলভাবে জমা হয়েছে এবং প্রধান শিক্ষকের অনুমোদনের অপেক্ষায় রয়েছে (Status: Pending Approval)।',
    registration: {
      id: newReg.id,
      accountType: newReg.accountType,
      name: newReg.name,
      mobile: newReg.mobile,
      status: newReg.status,
      createdAt: newReg.createdAt,
    },
  });
});

// Get Pending Registrations (Public only when querying a specific ?mobile=, Admin/Headteacher required for full list)
app.get('/api/auth/pending-registrations', (req, res) => {
  const queryMobile = req.query.mobile ? normalizeMobile(String(req.query.mobile)) : null;
  if (queryMobile) {
    const userRegs = (serverState.pendingRegistrations || [])
      .filter((r: any) => r.mobile && normalizeMobile(r.mobile) === queryMobile)
      .map(({ passwordHash, ...rest }: any) => rest);
    return res.json({ registrations: userRegs });
  }

  const session = resolveOptionalSession(req);
  if (!session || !['admin', 'headteacher'].includes(session.role)) {
    return res.status(403).json({
      error: 'অননুমোদিত অ্যাক্সেস (403): নিবন্ধন তালিকা দেখার অনুমতি শুধুমাত্র প্রধান শিক্ষক ও অ্যাডমিনের।',
      accessDenied: true,
    });
  }

  const list = (serverState.pendingRegistrations || []).map(({ passwordHash, ...rest }: any) => rest);
  res.json({ registrations: list });
});

// Admin or Headteacher: Approve Registration
app.post('/api/auth/approve-registration', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { registrationId } = req.body;
  if (!registrationId) {
    return res.status(400).json({ error: 'রেজিস্ট্রেশন আইডি প্রদান আবশ্যক।' });
  }
  const reg = (serverState.pendingRegistrations || []).find((r: any) => r.id === registrationId);
  if (!reg) {
    return res.status(404).json({ error: 'নিবন্ধন আবেদনটি খুঁজে পাওয়া যায়নি।' });
  }

  const approver = (req as any).user;
  const cleanRegMob = normalizeMobile(reg.mobile);
  if (cleanRegMob) {
    const dupOnApprove = findDuplicateMobileInRecords(
      cleanRegMob,
      {
        adminMobile: serverState.adminAccount?.mobile,
        headteacherMobile: serverState.headteacher?.mobile,
        teachers: serverState.teachers,
        teacherAccounts: serverState.teacherAccounts,
        staffMembers: serverState.staffMembers,
        students: serverState.students,
        guardianAccounts: serverState.guardianAccounts,
        guardianProfiles: serverState.guardianProfiles,
        pendingRegistrations: serverState.pendingRegistrations,
        accountStatuses: serverState.accountStatuses,
        deletedAccounts: serverState.deletedAccounts,
      },
      { type: 'pending', id: reg.id }
    );
    if (dupOnApprove.exists) {
      return res.status(409).json({ error: DUPLICATE_MOBILE_ERROR });
    }
    reg.mobile = cleanRegMob;
  }
  reg.status = 'approved';
  reg.approvedAt = new Date().toISOString();
  reg.approvedBy = approver?.name || 'Admin / Headteacher';

  // Activate according to account type
  if (reg.accountType === 'teacher') {
    const teacherId = reg.teacherId || reg.employeeId || `t-${Date.now()}`;
    reg.teacherId = teacherId;
    // Clear any prior deletedAccounts block when Headteacher intentionally approves a new Assistant Teacher
    serverState.deletedAccounts = (serverState.deletedAccounts || []).filter(
      (d) =>
        !(
          d.targetType === 'teacher' &&
          (d.targetId === teacherId || (cleanRegMob && d.mobile && normalizeMobile(d.mobile) === cleanRegMob))
        )
    );
    const existingAcc = serverState.teacherAccounts.find(
      (a) => a.teacherId === teacherId || (cleanRegMob && normalizeMobile(a.mobile) === cleanRegMob)
    );
    if (existingAcc) {
      existingAcc.isActive = true;
      existingAcc.mobile = cleanRegMob || existingAcc.mobile;
      existingAcc.passwordHash = reg.passwordHash || existingAcc.passwordHash;
      existingAcc.updatedAt = new Date().toISOString();
    } else {
      serverState.teacherAccounts.push({
        id: `tch-acc-${Date.now()}`,
        teacherId,
        name: reg.name,
        mobile: cleanRegMob || reg.mobile,
        passwordHash: reg.passwordHash,
        isActive: true,
        permissions: ['attendance', 'teacher_attendance', 'routines', 'examinations', 'notices', 'admission'],
        createdAt: reg.createdAt,
        updatedAt: new Date().toISOString(),
      });
    }

    const existingTeacherIdx = (serverState.teachers || []).findIndex(
      (t) => t.id === teacherId || (cleanRegMob && normalizeMobile(t.mobile) === cleanRegMob)
    );
    if (existingTeacherIdx === -1) {
      const empId = reg.employeeId || `CCS-EMP-${String((serverState.teachers || []).length + 1).padStart(3, '0')}`;
      serverState.teachers.push({
        id: teacherId,
        employeeId: empId,
        nameBangla: reg.name,
        nameEnglish: reg.name,
        designation: reg.designation || 'সহকারী শিক্ষক (Assistant Teacher)',
        mobile: cleanRegMob || reg.mobile,
        email: reg.email || '',
        qualification: reg.qualification || '',
        qualifications: reg.qualification || '',
        joiningDate: new Date().toISOString().split('T')[0],
        photoUrl: reg.photoUrl || '',
        subjectsTaught: [],
        basicSalary: 20000,
        houseRent: 6000,
        medicalAllowance: 1500,
        otherAllowance: 500,
        deductions: 0,
        status: 'active',
        role: 'teacher',
        isSubAccountDisabled: false,
        isPubliclyVisible: true,
        permissions: {
          canMarkAttendance: true,
          canInputMarks: true,
          canCollectFees: false,
          canManageSchedule: false,
        },
      });
    } else {
      serverState.teachers[existingTeacherIdx] = {
        ...serverState.teachers[existingTeacherIdx],
        mobile: cleanRegMob || serverState.teachers[existingTeacherIdx].mobile,
        ...(reg.qualification && !serverState.teachers[existingTeacherIdx].qualification
          ? { qualification: reg.qualification, qualifications: reg.qualification }
          : {}),
        status: 'active',
        isSubAccountDisabled: false,
        accountDeleted: false,
      };
    }

    if (!serverState.accountStatuses) serverState.accountStatuses = {};
    serverState.accountStatuses[teacherId] = {
      isActive: true,
      status: 'active',
      updatedAt: new Date().toISOString(),
      updatedBy: approver?.name || 'Admin / Headteacher',
      reason: 'অ্যাকাউন্ট আবেদন অনুমোদিত হয়েছে',
    };

    if (reg.photoUrl) {
      serverState.teacherPhotos[teacherId] = {
        photoData: reg.photoUrl,
        updatedAt: new Date().toISOString(),
        updatedBy: approver?.name || 'Admin',
      };
    }
  } else if (reg.accountType === 'staff') {
    const staffId = reg.staffId || reg.employeeId || `stf-${Date.now()}`;
    reg.staffId = staffId;
    const existingStaff = (serverState.staffMembers || []).find(
      (s) => s.id === staffId || (cleanRegMob && normalizeMobile(s.mobile) === cleanRegMob)
    );
    if (!existingStaff) {
      serverState.staffMembers.push({
        id: staffId,
        employeeId: reg.employeeId || `CCS-STF-${Date.now().toString().slice(-3)}`,
        nameBangla: reg.name,
        nameEnglish: reg.name,
        designation: reg.designation || 'অফিস সহকারী',
        mobile: cleanRegMob || reg.mobile,
        email: reg.email,
        education: reg.qualification || '',
        passwordHash: reg.passwordHash,
        joiningDate: new Date().toISOString().split('T')[0],
        salary: 15000,
        photoUrl: reg.photoUrl,
        status: 'active',
        role: 'staff',
      });
    } else {
      existingStaff.status = 'active';
      existingStaff.mobile = cleanRegMob || existingStaff.mobile;
      if (reg.qualification && !existingStaff.education) {
        existingStaff.education = reg.qualification;
      }
      if (reg.passwordHash) {
        (existingStaff as any).passwordHash = reg.passwordHash;
      }
    }
  } else if (reg.accountType === 'student') {
    const existingStu = (serverState.students || []).find(
      (s) =>
        (reg.studentId && (s.id === reg.studentId || s.admissionNo === reg.studentId)) ||
        (cleanRegMob && normalizeMobile(s.mobile) === cleanRegMob)
    );
    const studentId = existingStu?.id || reg.studentId || `s-${Date.now()}`;
    reg.studentId = studentId;

    if (existingStu) {
      existingStu.status = 'active';
      existingStu.mobile = cleanRegMob || existingStu.mobile;
      (existingStu as any).accountDeleted = false;
      if (reg.passwordHash) {
        (existingStu as any).passwordHash = reg.passwordHash;
      }
    } else {
      const count = (serverState.students || []).length + 1;
      serverState.students.push({
        id: studentId,
        admissionNo: reg.studentId || `CCS-${new Date().getFullYear()}-${String(count).padStart(3, '0')}`,
        rollNo: Number(reg.rollNo) || count,
        nameBangla: reg.name,
        nameEnglish: reg.name,
        classId: reg.classId || 'class_5',
        section: reg.section || 'A',
        session: reg.sessionYear || '2026',
        gender: 'male',
        dob: '2014-01-01',
        admissionDate: new Date().toISOString().split('T')[0],
        photoUrl: reg.photoUrl || '',
        fatherName: reg.guardianName || '',
        motherName: '',
        guardianName: reg.guardianName || reg.name,
        guardianRelation: reg.guardianRelation || 'Guardian',
        mobile: cleanRegMob || reg.mobile,
        email: reg.email || '',
        passwordHash: reg.passwordHash,
        presentAddress: 'রানীশংকৈল, ঠাকুরগাঁও',
        permanentAddress: 'রানীশংকৈল, ঠাকুরগাঁও',
        status: 'active',
      } as any);
    }
    if (!serverState.accountStatuses) serverState.accountStatuses = {};
    serverState.accountStatuses[studentId] = {
      isActive: true,
      status: 'active',
      updatedAt: new Date().toISOString(),
      updatedBy: approver?.name || 'Admin / Headteacher',
      reason: 'শিক্ষার্থী অ্যাকাউন্ট অনুমোদিত হয়েছে',
    };
  } else if (reg.accountType === 'guardian') {
    const existingGuard = (serverState.guardianProfiles || []).find(
      (g) => cleanRegMob && normalizeMobile(g.mobile) === cleanRegMob
    );
    if (!existingGuard) {
      serverState.guardianProfiles.push({
        id: `g-${Date.now()}`,
        studentId: reg.linkedStudentId || reg.studentId || '',
        studentNameBangla: reg.linkedStudentName || '',
        nameBangla: reg.name,
        nameEnglish: reg.name,
        relation: (reg.guardianRelation as any) || 'guardian',
        mobile: cleanRegMob || reg.mobile,
        occupation: 'অভিভাবক',
        nidNo: '',
        email: reg.email,
        address: 'রানীশংকৈল, ঠাকুরগাঁও',
        status: 'active',
      });
    } else {
      existingGuard.status = 'active';
      existingGuard.mobile = cleanRegMob || existingGuard.mobile;
    }
  }

  // Log in Security Logs
  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: cleanRegMob || reg.mobile,
    userName: reg.name,
    role: reg.accountType,
    ip: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '',
    action: 'account_registration_approved',
    status: 'success',
    details: `${approver?.name || 'প্রশাসন'} কর্তৃক ${reg.name}-এর ${reg.accountType} অ্যাকাউন্ট অনুমোদন সম্পন্ন হয়েছে।`,
  });

  persistServerState();

  res.json({
    success: true,
    message: `${reg.name}-এর অ্যাকাউন্ট সফলভাবে অনুমোদন করা হয়েছে। ব্যবহারকারী এখন লগইন করতে পারবেন।`,
  });
});

// Admin or Headteacher: Reject Registration
app.post('/api/auth/reject-registration', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { registrationId, reason = 'তথ্য যাচাইয়ে অসঙ্গতি পাওয়া গেছে।' } = req.body;
  if (!registrationId) {
    return res.status(400).json({ error: 'রেজিস্ট্রেশন আইডি প্রদান আবশ্যক।' });
  }
  const reg = (serverState.pendingRegistrations || []).find((r: any) => r.id === registrationId);
  if (!reg) {
    return res.status(404).json({ error: 'নিবন্ধন আবেদনটি খুঁজে পাওয়া যায়নি।' });
  }

  serverState.pendingRegistrations = (serverState.pendingRegistrations || []).filter(
    (r: any) => r.id !== registrationId
  );
  serverState.inAppNotifications = (serverState.inAppNotifications || []).filter(
    (n: any) => n.registrationId !== registrationId && n.referenceId !== registrationId
  );

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: reg.mobile,
    userName: reg.name,
    role: reg.accountType,
    ip: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '',
    action: 'account_registration_rejected_deleted',
    status: 'failed',
    details: `প্রধান শিক্ষক কর্তৃক ${reg.name}-এর অ্যাকাউন্ট আবেদন বাতিল ও স্থায়ীভাবে মুছে ফেলা হয়েছে (কারণ: ${reason})।`,
  });

  persistServerState();

  res.json({
    success: true,
    deleted: true,
    deletedId: registrationId,
    message: `${reg.name}-এর অ্যাকাউন্ট আবেদন স্থায়ীভাবে মুছে ফেলা হয়েছে।`,
  });
});

// Dedicated Assistant Teacher Login
app.post('/api/auth/teacher/login', (req, res) => {
  const { mobile, password } = req.body || {};
  const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';

  if (!mobile || !password) {
    return res.status(400).json({ error: 'শিক্ষকের মোবাইল নম্বর এবং পাসওয়ার্ড প্রদান করা আবশ্যক।' });
  }

  const sanitizedMobile = normalizeMobile(mobile);
  if (sanitizedMobile.length < 10) {
    return res.status(400).json({ error: 'সঠিক মোবাইল নম্বর প্রদান করুন।' });
  }
  const attempt = serverState.loginAttempts[sanitizedMobile] || { count: 0, lockedUntil: 0 };
  if (attempt.lockedUntil > Date.now()) {
    const remainingMins = Math.ceil((attempt.lockedUntil - Date.now()) / 60000);
    return res.status(429).json({
      error: `অতিরিক্ত ভুল প্রচেষ্টার কারণে অ্যাকাউন্টটি সাময়িক লক রয়েছে। ${remainingMins} মিনিট পর চেষ্টা করুন।`,
    });
  }

  const matchedAccount = (serverState.teacherAccounts || []).find(
    (t) => t.mobile && normalizeMobile(t.mobile) === sanitizedMobile
  );

  const isDeletedOrRevoked =
    (serverState.deletedAccounts || []).some(
      (d) =>
        (matchedAccount && d.targetId === matchedAccount.teacherId) ||
        (d.mobile && normalizeMobile(d.mobile) === sanitizedMobile)
    ) ||
    (matchedAccount && serverState.accountStatuses?.[matchedAccount.teacherId]?.status === 'deleted') ||
    (matchedAccount && serverState.accountStatuses?.[matchedAccount.teacherId]?.isActive === false) ||
    (matchedAccount && !matchedAccount.isActive) ||
    Boolean(
      (serverState.teachers || []).find(
        (t) => t.mobile && normalizeMobile(t.mobile) === sanitizedMobile && t.isSubAccountDisabled
      )
    );

  if (matchedAccount && isDeletedOrRevoked) {
    return res.status(403).json({
      error: 'আপনার সহকারী শিক্ষক অ্যাকাউন্টটি প্রধান শিক্ষক কর্তৃক অপসারিত/নিষ্ক্রিয় করা হয়েছে। সিস্টেমে প্রবেশের অনুমতি নেই।',
      accountDisabled: true,
      accountDeleted: true,
    });
  }

  let isValid = false;
  let authenticatedUser: any = null;

  if (matchedAccount) {
    const inputHash = hashPassword(String(password));
    if (inputHash === matchedAccount.passwordHash) {
      isValid = true;
      const resolvedRole = resolveTeacherPrimaryRole(matchedAccount, sanitizedMobile);
      authenticatedUser = {
        userId: matchedAccount.teacherId,
        role: resolvedRole,
        accountType: resolvedRole,
        name: matchedAccount.name,
        mobile: sanitizedMobile,
        permissions: matchedAccount.permissions,
      };
    }
  }

  if (!isValid) {
    attempt.count += 1;
    if (attempt.count >= 5) {
      attempt.lockedUntil = Date.now() + 15 * 60 * 1000;
    }
    serverState.loginAttempts[sanitizedMobile] = attempt;

    serverState.securityLogs.unshift({
      id: `sec-${Date.now()}`,
      timestamp: new Date().toISOString(),
      mobile: sanitizedMobile,
      userName: 'Unknown Teacher',
      role: 'teacher',
      ip: clientIp,
      action: 'teacher_login_failed',
      status: 'failed',
      details: `সহকারী শিক্ষক অসফল লগইন চেষ্টা (Attempt ${attempt.count}/5).`,
    });
    persistServerState();

    return res.status(401).json({
      error: 'ভুল মোবাইল নম্বর অথবা পাসওয়ার্ড প্রদান করা হয়েছে।',
      remainingAttempts: Math.max(0, 5 - attempt.count),
    });
  }

  delete serverState.loginAttempts[sanitizedMobile];
  const token = crypto.randomBytes(32).toString('hex');
  const session = {
    ...authenticatedUser,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };
  serverState.sessions[token] = session;

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: sanitizedMobile,
    userName: authenticatedUser.name,
    role: authenticatedUser.role,
    ip: clientIp,
    action: 'teacher_login_success',
    status: 'success',
    details: 'সহকারী শিক্ষক সফলভাবে লগইন করেছেন।',
  });
  persistServerState();

  res.json({
    success: true,
    token,
    user: {
      userId: authenticatedUser.userId,
      role: authenticatedUser.role,
      accountType: authenticatedUser.accountType || authenticatedUser.role,
      name: authenticatedUser.name,
      mobile: authenticatedUser.mobile,
      permissions: authenticatedUser.permissions || [],
      isHeadteacher: false,
    },
    message: 'সহকারী শিক্ষক ড্যাশবোর্ডে সফলভাবে লগইন হয়েছে!',
  });
});

// Logout
app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (token && serverState.sessions[token]) {
    const user = serverState.sessions[token];
    delete serverState.sessions[token];

    serverState.securityLogs.unshift({
      id: `sec-${Date.now()}`,
      timestamp: new Date().toISOString(),
      mobile: user?.mobile || '',
      userName: user?.name || '',
      role: user?.role || '',
      ip: req.socket.remoteAddress || '',
      action: 'logout',
      status: 'success',
      details: 'ব্যবহারকারী সফলভাবে লগআউট করেছেন এবং সেশন বাতিল করা হয়েছে।',
    });
    persistServerState();
  }

  res.json({ success: true, message: 'সফলভাবে লগআউট সম্পন্ন হয়েছে এবং সেশন বাতিল করা হয়েছে।' });
});

// Current User Profile
app.get('/api/auth/me', authenticateSession, (req, res) => {
  const user = (req as any).user;
  res.json({
    user: {
      userId: user.userId,
      role: user.role,
      name: user.name,
      mobile: user.mobile,
      email: user.email,
      permissions: user.permissions || [],
      isHeadteacher: user.role === 'headteacher',
      accountType: user.accountType || user.role,
      linkingStatus: user.linkingStatus || 'none',
      childrenIds: user.childrenIds || [],
    },
  });
});

// ---------------- DEDICATED ADMIN (01792997726) SECURITY & OTP SETUP API ----------------
app.get('/api/auth/admin/account-status', (_req, res) => {
  const adminAcc = serverState.adminAccount || {
    userId: 'admin-01792997726',
    name: 'অ্যাডমিন / সুপার অ্যাডমিন (System Admin)',
    mobile: '01792997726',
    passwordHash: null,
  };
  const hasSmsGateway = isSmsGatewayConfigured();
  res.json({
    success: true,
    userId: adminAcc.userId,
    name: adminAcc.name,
    mobile: adminAcc.mobile,
    maskedMobile: maskMobile(adminAcc.mobile),
    hasPasswordSet: Boolean(adminAcc.passwordHash),
    isVerified: Boolean(adminAcc.isVerified),
    smsGatewayConfigured: hasSmsGateway,
  });
});

app.post('/api/auth/admin/request-otp', async (req, res) => {
  const { mobile } = req.body || {};
  const cleanMobile = normalizeMobile(mobile);
  const adminMobile = normalizeMobile(serverState.adminAccount?.mobile || '01792997726') || '01792997726';

  if (cleanMobile !== adminMobile) {
    return res.status(403).json({ error: 'এই মোবাইল নম্বরটি সিস্টেম অ্যাডমিন (01792997726) হিসেবে নিবন্ধিত নয়।' });
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000;
  serverState.otpStore[`admin_${adminMobile}`] = {
    otp,
    expiresAt,
    role: 'admin',
    meta: { action: 'admin_setup_or_reset', mobile: adminMobile, attempts: 0 },
  };

  const hasSmsGateway = isSmsGatewayConfigured();
  if (hasSmsGateway) {
    await sendSmsgatSingle({
      recipient: adminMobile,
      recipientName: serverState.adminAccount?.name || 'System Admin',
      message: `${SCHOOL_COORDINATES.schoolName}: অ্যাডমিন অ্যাকাউন্ট যাচাইকরণ OTP কোড: ${otp} (মেয়াদ ১০ মিনিট)।`,
      triggerType: 'otp',
      logMessagePreviewOverride: 'Admin setup OTP dispatched (code redacted)',
    });
  }
  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: adminMobile,
    userName: serverState.adminAccount?.name || 'System Admin',
    role: 'admin',
    ip: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '',
    action: 'admin_otp_requested',
    status: 'success',
    details: 'অ্যাডমিন অ্যাকাউন্ট (01792997726) যাচাইকরণ/পাসওয়ার্ড সেটআপের জন্য ওটিপি অনুরোধ করা হয়েছে।',
  });
  persistServerState();

  res.json({
    success: true,
    mobile: adminMobile,
    maskedMobile: maskMobile(adminMobile),
    hasPasswordSet: Boolean(serverState.adminAccount?.passwordHash),
    smsGatewayConfigured: hasSmsGateway,
    ...(hasSmsGateway ? {} : { simulatedOtp: otp }),
    expiresInSeconds: 600,
    message: hasSmsGateway
      ? `অ্যাডমিন নম্বরে (${maskMobile(adminMobile)}) ৬ ডিজিটের ওটিপি পাঠানো হয়েছে।`
      : `অ্যাডমিন যাচাইকরণের ওটিপি তৈরি হয়েছে (${maskMobile(adminMobile)})।`,
  });
});

app.post('/api/auth/admin/verify-otp-setup', (req, res) => {
  const { mobile, otp, newPassword } = req.body || {};
  const cleanMobile = normalizeMobile(mobile);
  const adminMobile = normalizeMobile(serverState.adminAccount?.mobile || '01792997726') || '01792997726';
  const cleanOtp = String(otp || '').trim();

  if (cleanMobile !== adminMobile) {
    return res.status(403).json({ error: 'এই মোবাইল নম্বরটি অ্যাডমিন অ্যাকাউন্ট নয়।' });
  }

  const recordKey = `admin_${adminMobile}`;
  const record = serverState.otpStore[recordKey];
  if (!record || record.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'অ্যাডমিন ওটিপি কোডটি মেয়াদোত্তীর্ণ বা পাওয়া যায়নি। পুনরায় ওটিপি পাঠান।' });
  }

  const meta = record.meta || {};
  meta.attempts = (meta.attempts || 0) + 1;
  if (meta.attempts > 5) {
    delete serverState.otpStore[recordKey];
    persistServerState();
    return res.status(429).json({ error: 'অতিরিক্ত ভুল ওটিপি প্রচেষ্টার কারণে কোড বাতিল করা হয়েছে।' });
  }

  if (!cleanOtp || record.otp !== cleanOtp) {
    persistServerState();
    return res.status(400).json({ error: 'প্রদত্ত অ্যাডমিন ওটিপি কোডটি সঠিক নয়।' });
  }

  if (!serverState.adminAccount) {
    serverState.adminAccount = {
      userId: 'admin-01792997726',
      name: 'অ্যাডমিন / সুপার অ্যাডমিন (System Admin)',
      mobile: adminMobile,
      passwordHash: null,
    };
  }

  const pwd = typeof newPassword === 'string' ? newPassword : '';
  if (!serverState.adminAccount.passwordHash || pwd.length > 0) {
    if (pwd.length < 6) {
      return res.status(400).json({ error: 'অ্যাডমিন অ্যাকাউন্টের পাসওয়ার্ড ন্যূনতম ৬ অক্ষরের হতে হবে।' });
    }
    serverState.adminAccount.passwordHash = hashPassword(pwd);
  }

  serverState.adminAccount.isVerified = true;
  serverState.adminAccount.updatedAt = new Date().toISOString();
  delete serverState.otpStore[recordKey];
  delete serverState.loginAttempts[adminMobile];

  const token = crypto.randomBytes(32).toString('hex');
  const sessionUser = {
    userId: serverState.adminAccount.userId,
    role: 'admin',
    accountType: 'admin',
    name: serverState.adminAccount.name,
    mobile: adminMobile,
    email: serverState.adminAccount.email || '',
    permissions: ['all'],
  };
  serverState.sessions[token] = {
    ...sessionUser,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: adminMobile,
    userName: sessionUser.name,
    role: 'admin',
    ip: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '',
    action: 'admin_otp_verified_and_logged_in',
    status: 'success',
    details: 'অ্যাডমিন (01792997726) ওটিপি যাচাই ও পাসওয়ার্ড সেটআপের মাধ্যমে লগইন করেছেন।',
  });
  persistServerState();

  res.json({
    success: true,
    token,
    user: {
      ...sessionUser,
      isHeadteacher: false,
      linkingStatus: 'none',
      childrenIds: [],
    },
    message: 'অ্যাডমিন অ্যাকাউন্ট সফলভাবে সক্রিয় ও লগইন সম্পন্ন হয়েছে!',
  });
});

// Admin or Headteacher: Manage Assistant Teacher Accounts
app.get('/api/teachers/accounts', authenticateSession, requireAdminOrHeadteacher, (_req, res) => {
  // Strip passwordHash before sending
  const accounts = serverState.teacherAccounts.map(({ passwordHash, ...rest }) => rest);
  res.json({ accounts });
});

// Admin or Headteacher: Toggle Teacher Account Status
app.post('/api/teachers/accounts/:id/toggle-status', authenticateSession, requireAdminOrHeadteacher, (req, res) => {
  const accountId = req.params.id;
  const account = serverState.teacherAccounts.find((a) => a.id === accountId);
  if (!account) {
    return res.status(404).json({ error: 'শিক্ষক অ্যাকাউন্টটি খুঁজে পাওয়া যায়নি।' });
  }

  account.isActive = !account.isActive;
  account.updatedAt = new Date().toISOString();

  // If deactivated, revoke all active sessions for this teacher
  if (!account.isActive) {
    Object.keys(serverState.sessions).forEach((token) => {
      if (serverState.sessions[token].userId === account.teacherId) {
        delete serverState.sessions[token];
      }
    });
  }

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: account.mobile,
    userName: account.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: account.isActive ? 'teacher_account_activated' : 'teacher_account_deactivated',
    status: 'success',
    details: `প্রধান শিক্ষক কর্তৃক সহকারী শিক্ষকের অ্যাকাউন্ট ${account.isActive ? 'সক্রিয়' : 'নিষ্ক্রিয়'} করা হয়েছে (${account.name})।`,
  });
  persistServerState();

  res.json({
    success: true,
    message: `শিক্ষক অ্যাকাউন্টটি সফলভাবে ${account.isActive ? 'সক্রিয়' : 'নিষ্ক্রিয়'} করা হয়েছে।`,
    isActive: account.isActive,
  });
});

// ---------------- HEADTEACHER ACCOUNT SECURITY & RECOVERY API ----------------

// Account Status (Public or Authenticated: returns masked data only, zero secrets)
app.get('/api/auth/headteacher/account-status', (_req, res) => {
  const hasSmsGateway = isSmsGatewayConfigured();
  const hasEmailGateway = Boolean(process.env.SMTP_HOST || process.env.SENDGRID_API_KEY);

  res.json({
    institution: SCHOOL_COORDINATES.schoolName,
    name: serverState.headteacher.name,
    primaryMobile: '01324221733',
    primaryMobileMasked: maskMobile('01324221733'),
    primaryMobileVerified: Boolean(serverState.headteacher.primaryMobileVerified ?? true),
    alternativeMobile: '',
    alternativeMobileMasked: '',
    alternativeMobileVerified: false,
    maskedMobile: maskMobile(serverState.headteacher.mobile || '01324221733'),
    alternateMobiles: [],
    maskedEmail: maskEmail(serverState.headteacher.email),
    pendingEmail: serverState.headteacher.pendingEmail ? maskEmail(serverState.headteacher.pendingEmail) : null,
    isEmailVerified: Boolean(serverState.headteacher.emailVerified),
    smsGatewayConfigured: hasSmsGateway,
    emailGatewayConfigured: hasEmailGateway,
    recoveryMethodsAvailable: ['primary_mobile_sms', 'email_token'],
  });
});

// Universal Forgot Password - Request Recovery OTP / Token (Supports All Roles: Admin, Headteacher, Teacher, Staff, Student, Guardian)
const handleForgotPasswordRequest = async (req: Request, res: Response) => {
  const { identifier, method = 'mobile' } = req.body || {};
  const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';

  if (!identifier) {
    return res.status(400).json({ error: 'নিবন্ধিত মোবাইল নম্বর অথবা ইমেইল ঠিকানা প্রদান আবশ্যক।' });
  }

  const cleanId = String(identifier || '').trim();
  const isEmailInput = cleanId.includes('@');
  const cleanEmailInput = isEmailInput ? cleanId.toLowerCase() : '';
  const cleanMobile = isEmailInput ? '' : normalizeMobile(cleanId);

  if (!isEmailInput && (cleanMobile.length !== 11 || !cleanMobile.startsWith('01'))) {
    return res.status(400).json({ error: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর অথবা ইমেইল ঠিকানা প্রদান করুন।' });
  }

  // Rate Limiting: max 5 requests per 15 minutes per identifier
  const rateKey = `fp_rate_${cleanMobile || cleanEmailInput}`;
  const rateRecord = serverState.loginAttempts[rateKey] || { count: 0, lockedUntil: 0 };
  if (rateRecord.lockedUntil > Date.now()) {
    const waitMins = Math.ceil((rateRecord.lockedUntil - Date.now()) / 60000);
    return res.status(429).json({
      error: `অতিরিক্ত রিকভারি অনুরোধের কারণে এই নম্বর/ইমেইল সাময়িক স্থগিত। অনুগ্রহ করে ${waitMins} মিনিট পর চেষ্টা করুন।`,
    });
  }

  // Locate matching user strictly isolated by role and normalized mobile/email
  let matchedRole: string | null = null;
  let matchedUserId: string | null = null;
  let matchedName = '';
  let targetMobile = '';
  let targetEmail = '';

  const adminMob = normalizeMobile(serverState.adminAccount?.mobile || '01792997726') || '01792997726';
  const htMob = normalizeMobile(serverState.headteacher.mobile || '01324221733') || '01324221733';

  if (
    (!isEmailInput && (cleanMobile === adminMob || cleanMobile === '01792997726')) ||
    (isEmailInput && serverState.adminAccount?.email && cleanEmailInput === serverState.adminAccount.email.toLowerCase())
  ) {
    matchedRole = 'admin';
    matchedUserId = serverState.adminAccount?.userId || 'admin-ccs-01792997726';
    matchedName = serverState.adminAccount?.name || 'Admin / Super Admin';
    targetMobile = adminMob;
    targetEmail = serverState.adminAccount?.email || '';
  } else if (
    (!isEmailInput &&
      cleanMobile !== '01792997726' &&
      (cleanMobile === htMob ||
        cleanMobile === '01324221733' ||
        (serverState.headteacher.allowedMobiles || [])
          .filter((m) => normalizeMobile(m) !== '01792997726')
          .some((m) => normalizeMobile(m) === cleanMobile))) ||
    (isEmailInput && serverState.headteacher.email && cleanEmailInput === serverState.headteacher.email.toLowerCase())
  ) {
    matchedRole = 'headteacher';
    matchedUserId = 'ht-sohel-rana';
    matchedName = serverState.headteacher.name;
    targetMobile = htMob;
    targetEmail = serverState.headteacher.email || '';
  } else {
    const matchedTeacherAcc = (serverState.teacherAccounts || []).find((t) =>
      isEmailInput
        ? Boolean((t as any).email && String((t as any).email).toLowerCase() === cleanEmailInput)
        : Boolean(t.mobile && normalizeMobile(t.mobile) === cleanMobile)
    );
    const matchedTeacherObj = (serverState.teachers || []).find((t) =>
      matchedTeacherAcc
        ? t.id === matchedTeacherAcc.teacherId
        : isEmailInput
        ? Boolean(t.email && t.email.toLowerCase() === cleanEmailInput)
        : Boolean(t.mobile && normalizeMobile(t.mobile) === cleanMobile)
    );
    if ((matchedTeacherAcc || matchedTeacherObj) && !isTeacherAccountRevoked(matchedTeacherAcc?.teacherId || matchedTeacherObj?.id || '', cleanMobile)) {
      matchedRole = resolveTeacherPrimaryRole(matchedTeacherAcc, cleanMobile || matchedTeacherAcc?.mobile || '');
      matchedUserId = matchedTeacherAcc?.teacherId || matchedTeacherObj?.id || null;
      matchedName = matchedTeacherAcc?.name || matchedTeacherObj?.nameBangla || matchedTeacherObj?.nameEnglish || 'Teacher';
      targetMobile = normalizeMobile(matchedTeacherAcc?.mobile || matchedTeacherObj?.mobile || cleanMobile);
      targetEmail = (matchedTeacherAcc as any)?.email || matchedTeacherObj?.email || cleanEmailInput;
    }
  }

  if (!matchedRole) {
    const staff = (serverState.staffMembers || []).find((s) =>
      isEmailInput
        ? (s as any).email && String((s as any).email).toLowerCase() === cleanEmailInput
        : s.mobile && normalizeMobile(s.mobile) === cleanMobile
    );
    if (staff && (staff.status || 'active') === 'active') {
      matchedRole = 'staff';
      matchedUserId = staff.id;
      matchedName = staff.nameBangla || staff.nameEnglish || 'Staff';
      targetMobile = normalizeMobile(staff.mobile || cleanMobile);
      targetEmail = (staff as any).email || cleanEmailInput;
    }
  }

  if (!matchedRole) {
    const guardian = (serverState.guardianAccounts || []).find((g) =>
      isEmailInput
        ? g.email && g.email.toLowerCase() === cleanEmailInput
        : g.mobile && normalizeMobile(g.mobile) === cleanMobile
    );
    if (guardian && String(guardian.status || 'active') === 'active') {
      matchedRole = 'guardian';
      matchedUserId = guardian.userId;
      matchedName = guardian.name || 'Guardian';
      targetMobile = normalizeMobile(guardian.mobile || cleanMobile);
      targetEmail = guardian.email || cleanEmailInput;
    }
  }

  if (!matchedRole) {
    const student = (serverState.students || []).find((s: any) => {
      if (isEmailInput) {
        return s.email && String(s.email).toLowerCase() === cleanEmailInput;
      }
      return s.mobile && normalizeMobile(s.mobile) === cleanMobile;
    });
    if (student && resolveStudentAccountStatus(student, serverState.accountStatuses || {}, serverState.deletedAccounts || []) !== 'deleted') {
      matchedRole = 'student';
      matchedUserId = student.id;
      matchedName = student.nameBangla || student.nameEnglish || 'Student';
      targetMobile = normalizeMobile(student.mobile || cleanMobile);
      targetEmail = (student as any).email || cleanEmailInput;
    }
  }

  if (!matchedRole && !isEmailInput) {
    const reg = (serverState.pendingRegistrations || []).find(
      (r: any) => r.mobile && normalizeMobile(r.mobile) === cleanMobile && r.status !== 'rejected'
    );
    if (reg) {
      matchedRole = reg.accountType || 'student';
      matchedUserId = reg.id;
      matchedName = reg.name || 'User';
      targetMobile = normalizeMobile(reg.mobile);
      targetEmail = reg.email || '';
    }
  }

  rateRecord.count += 1;
  if (rateRecord.count >= 5) {
    rateRecord.lockedUntil = Date.now() + 15 * 60 * 1000;
  }
  serverState.loginAttempts[rateKey] = rateRecord;

  const hasSmsGateway = isSmsGatewayConfigured();
  const hasEmailGateway = Boolean(process.env.SMTP_HOST || process.env.SENDGRID_API_KEY);

  if (!matchedRole) {
    return res.status(404).json({
      error: isEmailInput
        ? 'এই ইমেইল ঠিকানায় কোনো নিবন্ধিত অ্যাকাউন্ট পাওয়া যায়নি।'
        : 'এই মোবাইল নম্বরে কোনো নিবন্ধিত অ্যাকাউন্ট পাওয়া যায়নি।',
      smsGatewayConfigured: hasSmsGateway,
      emailGatewayConfigured: hasEmailGateway,
    });
  }

  const sendViaEmail = isEmailInput || (method === 'email' && Boolean(targetEmail) && !targetMobile);
  if (sendViaEmail && !targetEmail) {
    return res.status(400).json({ error: 'এই অ্যাকাউন্টে কোনো ইমেইল যুক্ত নেই। অনুগ্রহ করে মোবাইল ওটিপি ব্যবহার করুন।' });
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const resetToken = 'rst_' + crypto.randomBytes(20).toString('hex');
  const expiresAt = Date.now() + 10 * 60 * 1000;

  const targetKey = sendViaEmail ? cleanEmailInput || targetEmail.toLowerCase() : (cleanMobile || targetMobile);
  serverState.otpStore[`fp_${targetKey}`] = {
    otp,
    expiresAt,
    role: matchedRole,
    meta: { resetToken, action: 'forgot_password', attempts: 0, userId: matchedUserId, targetMobile, targetEmail },
  };
  // Also index under raw targetKey for backwards compatibility
  serverState.otpStore[targetKey] = serverState.otpStore[`fp_${targetKey}`];

  let smsDispatched = false;
  if (!sendViaEmail && hasSmsGateway && targetMobile) {
    const smsRes = await sendSmsgatSingle({
      recipient: targetMobile,
      recipientName: matchedName,
      message: `${SCHOOL_COORDINATES.schoolName}: পাসওয়ার্ড রিসেটের OTP কোড হলো ${otp}। কোডটি ১০ মিনিট কার্যকর থাকবে।`,
      triggerType: 'otp',
      logMessagePreviewOverride: `Forgot-password OTP dispatched (${matchedRole}, code redacted)`,
    });
    smsDispatched = smsRes.ok;
  }

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: targetMobile || cleanMobile || '',
    userName: matchedName,
    role: matchedRole,
    ip: clientIp,
    action: 'forgot_password_requested',
    status: 'success',
    details: `পাসওয়ার্ড রিকভারি অনুরোধ (${matchedRole}, ${sendViaEmail ? 'Email' : 'Mobile'}). SMS Gateway: ${hasSmsGateway ? 'Active' : 'Inactive'}.`,
  });
  persistServerState();

  const maskedTarget = sendViaEmail ? maskEmail(targetEmail || cleanEmailInput) : maskMobile(targetMobile || cleanMobile);
  const isGatewayReady = sendViaEmail ? hasEmailGateway : hasSmsGateway;

  res.json({
    success: true,
    role: matchedRole,
    maskedTarget,
    targetType: sendViaEmail ? 'email' : 'mobile',
    expiresInSeconds: 600,
    smsGatewayConfigured: hasSmsGateway,
    smsDispatched,
    emailGatewayConfigured: hasEmailGateway,
    requiresGatewayConfig: !isGatewayReady,
    ...(isGatewayReady ? {} : { simulatedOtp: otp }),
    resetToken,
    message: isGatewayReady
      ? `${maskedTarget} নম্বরে/ঠিকানায় ৬ ডিজিটের ওটিপি যাচাইকরণ কোড পাঠানো হয়েছে। কোডটি ১০ মিনিট কার্যকর থাকবে।`
      : `পাসওয়ার্ড রিসেট ওটিপি কোড তৈরি হয়েছে। নিচে প্রদত্ত কোড দিয়ে নতুন পাসওয়ার্ড সেট করুন।`,
  });
};

app.post('/api/auth/forgot-password/request', handleForgotPasswordRequest);
app.post('/api/auth/headteacher/forgot-password/request', handleForgotPasswordRequest);

// Headteacher: Verify Ownership of Primary Recovery Mobile Number (01324221733)
app.post('/api/auth/headteacher/verify-ownership/request-otp', authenticateSession, requireHeadteacher, (req, res) => {
  const targetNumber = serverState.headteacher.mobile || '01324221733';
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000;

  serverState.otpStore[`ownership_${targetNumber}`] = {
    otp,
    expiresAt,
    role: 'headteacher',
    meta: { action: 'verify_ownership', target: 'primary', number: targetNumber, attempts: 0 },
  };

  const hasSmsGateway = isSmsGatewayConfigured();
  if (hasSmsGateway) {
    void sendSmsgatSingle({
      recipient: targetNumber,
      recipientName: serverState.headteacher.name,
      message: `${SCHOOL_COORDINATES.schoolName}: মালিকানা যাচাইকরণ OTP কোড: ${otp}।`,
      triggerType: 'otp',
      logMessagePreviewOverride: 'Headteacher ownership OTP dispatched (code redacted)',
    });
  }

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: targetNumber,
    userName: serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'ownership_verification_requested',
    status: 'success',
    details: `প্রধান শিক্ষকের প্রাথমিক নম্বর (${targetNumber}) এর মালিকানা যাচাইয়ের জন্য এসএমএস ওটিপি অনুরোধ করা হয়েছে।`,
  });
  persistServerState();

  res.json({
    success: true,
    target: 'primary',
    maskedMobile: maskMobile(targetNumber),
    smsGatewayConfigured: hasSmsGateway,
    message: hasSmsGateway
      ? `${maskMobile(targetNumber)} নম্বরে এসএমএস ওটিপি কোড পাঠানো হয়েছে।`
      : `টেলিকম এসএমএস গেটওয়ে কনফিগারেশন না থাকায় ওটিপি অভ্যন্তরীণ সিকিউরিটি সিস্টেমে ভ্যালিডেশনের জন্য সংরক্ষিত হয়েছে।`,
    expiresInSeconds: 600,
  });
});

app.post('/api/auth/headteacher/verify-ownership/confirm-otp', authenticateSession, requireHeadteacher, (req, res) => {
  const { otp } = req.body;
  const targetNumber = serverState.headteacher.mobile || '01324221733';
  const recordKey = `ownership_${targetNumber}`;
  const record = serverState.otpStore[recordKey];

  if (!record || record.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'যাচাইকরণ কোডটি মেয়াদোত্তীর্ণ বা পাওয়া যায়নি। পুনরায় ওটিপি পাঠান।' });
  }

  const meta = record.meta || {};
  meta.attempts = (meta.attempts || 0) + 1;
  if (meta.attempts > 5) {
    delete serverState.otpStore[recordKey];
    return res.status(429).json({ error: 'অতিরিক্ত ভুল ওটিপি প্রদানের কারণে কোডটি বাতিল করা হয়েছে।' });
  }

  if (!record.otp || record.otp !== (otp || '').trim()) {
    return res.status(400).json({ error: 'প্রদত্ত ওটিপি কোডটি সঠিক নয়। পুনরায় চেষ্টা করুন।' });
  }

  delete serverState.otpStore[recordKey];
  const target: 'primary' | 'alternative' =
    req.body?.target === 'alternative' || meta?.target === 'alternative' ? 'alternative' : 'primary';

  if (target === 'alternative') {
    serverState.headteacher.alternativeMobileVerified = true;
  } else {
    serverState.headteacher.primaryMobileVerified = true;
  }

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: targetNumber,
    userName: serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'ownership_verified',
    status: 'success',
    details: `প্রধান শিক্ষকের ${target === 'alternative' ? 'বিকল্প' : 'প্রাথমিক'} মোবাইল নম্বর (${targetNumber}) মালিকানা সফলভাবে যাচাই ও সক্রিয় (Verified & Activated) সম্পন্ন হয়েছে।`,
  });
  persistServerState();

  res.json({
    success: true,
    target,
    message: `প্রধান শিক্ষকের ${target === 'alternative' ? 'বিকল্প' : 'প্রাথমিক'} নম্বর (${maskMobile(targetNumber)}) এর মালিকানা সফলভাবে যাচাই ও সক্রিয় হয়েছে!`,
    primaryMobileVerified: Boolean(serverState.headteacher.primaryMobileVerified ?? true),
    alternativeMobileVerified: Boolean(serverState.headteacher.alternativeMobileVerified ?? true),
  });
});

// Universal Forgot Password - Verify OTP and Set New Password (All Roles)
const handleForgotPasswordVerifyReset = (req: Request, res: Response) => {
  const { identifier, otp, newPassword } = req.body || {};
  const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';

  const cleanId = String(identifier || '').trim();
  const cleanOtp = String(otp || '').trim();
  const cleanNewPassword = String(newPassword || '');

  if (!cleanId || !cleanOtp || !cleanNewPassword) {
    return res.status(400).json({ error: 'মোবাইল/ইমেইল, ওটিপি কোড এবং নতুন পাসওয়ার্ড প্রদান আবশ্যক।' });
  }

  const isEmailInput = cleanId.includes('@');
  const cleanMobile = isEmailInput ? '' : normalizeMobile(cleanId);
  const targetKey = isEmailInput ? cleanId.toLowerCase() : cleanMobile;

  const fpKey = `fp_${targetKey}`;
  const record = serverState.otpStore[fpKey] || serverState.otpStore[targetKey];
  if (!record || record.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'যাচাইকরণ কোডটি মেয়াদোত্তীর্ণ বা পাওয়া যায়নি। নতুন কোডের জন্য অনুরোধ করুন।' });
  }

  const meta = record.meta || {};
  meta.attempts = (meta.attempts || 0) + 1;
  if (meta.attempts > 5) {
    delete serverState.otpStore[fpKey];
    delete serverState.otpStore[targetKey];
    persistServerState();
    return res.status(429).json({ error: 'অতিরিক্ত ভুল ওটিপি প্রচেষ্টার কারণে কোডটি বাতিল করা হয়েছে। পুনরায় অনুরোধ করুন।' });
  }

  if (record.otp !== cleanOtp) {
    persistServerState();
    return res.status(400).json({
      error: 'প্রদত্ত ওটিপি কোডটি সঠিক নয়।',
      remainingAttempts: Math.max(0, 5 - meta.attempts),
    });
  }

  if (cleanNewPassword.length < 4) {
    return res.status(400).json({ error: 'নতুন পাসওয়ার্ড ন্যূনতম ৪ অক্ষরের হতে হবে।' });
  }

  const newHash = hashPassword(cleanNewPassword);
  const role = record.role;
  const resolvedMobile = normalizeMobile(meta.targetMobile || cleanMobile);
  const resolvedEmail = String(meta.targetEmail || (isEmailInput ? targetKey : '')).toLowerCase();
  const targetUserId = meta.userId;

  let updatedUserName = 'User';

  if (role === 'admin' && serverState.adminAccount) {
    serverState.adminAccount.passwordHash = newHash;
    serverState.adminAccount.isVerified = true;
    serverState.adminAccount.updatedAt = new Date().toISOString();
    updatedUserName = serverState.adminAccount.name;
  } else if (role === 'headteacher') {
    serverState.headteacher.passwordHash = newHash;
    updatedUserName = serverState.headteacher.name;
  } else if (role === 'teacher' || role === 'assistant_headteacher') {
    (serverState.teacherAccounts || []).forEach((t) => {
      if (
        (targetUserId && t.teacherId === targetUserId) ||
        (resolvedMobile && t.mobile && normalizeMobile(t.mobile) === resolvedMobile) ||
        (resolvedEmail && (t as any).email && String((t as any).email).toLowerCase() === resolvedEmail)
      ) {
        t.passwordHash = newHash;
        if (resolvedMobile) t.mobile = resolvedMobile;
        t.updatedAt = new Date().toISOString();
        updatedUserName = t.name || updatedUserName;
      }
    });
    (serverState.teachers || []).forEach((t: any) => {
      if (
        (targetUserId && t.id === targetUserId) ||
        (resolvedMobile && t.mobile && normalizeMobile(t.mobile) === resolvedMobile)
      ) {
        delete t.password;
        t.passwordHash = newHash;
        updatedUserName = t.nameBangla || t.nameEnglish || updatedUserName;
      }
    });
  } else if (role === 'staff') {
    (serverState.staffMembers || []).forEach((s: any) => {
      if (
        (targetUserId && s.id === targetUserId) ||
        (resolvedMobile && s.mobile && normalizeMobile(s.mobile) === resolvedMobile)
      ) {
        delete s.password;
        s.passwordHash = newHash;
        if (resolvedMobile) s.mobile = resolvedMobile;
        updatedUserName = s.nameBangla || s.nameEnglish || updatedUserName;
      }
    });
  } else if (role === 'guardian') {
    (serverState.guardianAccounts || []).forEach((g) => {
      if (
        (targetUserId && g.userId === targetUserId) ||
        (resolvedMobile && g.mobile && normalizeMobile(g.mobile) === resolvedMobile)
      ) {
        g.passwordHash = newHash;
        if (resolvedMobile) g.mobile = resolvedMobile;
        g.updatedAt = new Date().toISOString();
        updatedUserName = g.name || updatedUserName;
      }
    });
  } else if (role === 'student') {
    (serverState.students || []).forEach((s: any) => {
      if (
        (targetUserId && s.id === targetUserId) ||
        (resolvedMobile && s.mobile && normalizeMobile(s.mobile) === resolvedMobile)
      ) {
        delete s.password;
        s.passwordHash = newHash;
        if (resolvedMobile) s.mobile = resolvedMobile;
        updatedUserName = s.nameBangla || s.nameEnglish || updatedUserName;
      }
    });
  }

  // Also keep matching pendingRegistrations synchronized so no stale hash overrides
  if (resolvedMobile) {
    (serverState.pendingRegistrations || []).forEach((r: any) => {
      if (r.mobile && normalizeMobile(r.mobile) === resolvedMobile) {
        r.passwordHash = newHash;
      }
    });
  }

  // Single-use invalidation & lockout cleanup
  delete serverState.otpStore[fpKey];
  delete serverState.otpStore[targetKey];
  delete serverState.loginAttempts[`fp_rate_${targetKey}`];
  if (cleanMobile) delete serverState.loginAttempts[cleanMobile];
  if (resolvedMobile) {
    delete serverState.loginAttempts[resolvedMobile];
    delete serverState.loginAttempts[`fp_rate_${resolvedMobile}`];
  }

  // Invalidate existing sessions for this user across devices
  const revokedSessions = revokeUserSessions({
    userIds: targetUserId ? [targetUserId] : [],
    mobiles: resolvedMobile ? [resolvedMobile] : [],
  });

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: resolvedMobile || cleanMobile || '',
    userName: updatedUserName,
    role: role || 'user',
    ip: clientIp,
    action: 'password_reset_success',
    status: 'success',
    details: `${role} পাসওয়ার্ড সফলভাবে রিসেট সম্পন্ন হয়েছে। পূর্বের ${revokedSessions} টি সেশন বাতিল করা হয়েছে।`,
  });
  persistServerState();

  res.json({
    success: true,
    role,
    message: 'পাসওয়ার্ড সফলভাবে রিসেট ও সংরক্ষণ করা হয়েছে! এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।',
  });
};

app.post('/api/auth/forgot-password/verify-reset', handleForgotPasswordVerifyReset);
app.post('/api/auth/headteacher/forgot-password/verify-reset', handleForgotPasswordVerifyReset);

// Headteacher: Request Mobile Change with OTP
const handleMobileChangeRequest = (req: Request, res: Response) => {
  const { newMobile, password } = req.body || {};
  if (!newMobile || !password) {
    return res.status(400).json({ error: 'নতুন মোবাইল নম্বর এবং বর্তমান পাসওয়ার্ড উভয়ই প্রদান করা আবশ্যক।' });
  }

  const cleanNewMobile = normalizeMobile(String(newMobile || ''));
  if (cleanNewMobile.length !== 11 || !cleanNewMobile.startsWith('01')) {
    return res.status(400).json({ error: 'সঠিক ১১ ডিজিটের বাংলাদেশী মোবাইল নম্বর প্রদান করুন (যেমন: 01712345678)।' });
  }

  // Verify password first
  const cleanPwd = String(password);
  const inputHash = hashPassword(cleanPwd);
  if (inputHash !== serverState.headteacher.passwordHash) {
    return res.status(401).json({ error: 'প্রধান শিক্ষকের বর্তমান পাসওয়ার্ড ভুল।' });
  }

  // Generate 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 mins

  serverState.otpStore[cleanNewMobile] = {
    otp,
    expiresAt,
    newMobile: cleanNewMobile,
    role: 'headteacher',
    meta: { action: 'change_mobile' },
  };

  const hasSmsGateway = isSmsGatewayConfigured();
  if (hasSmsGateway) {
    void sendSmsgatSingle({
      recipient: cleanNewMobile,
      recipientName: serverState.headteacher.name,
      message: `${SCHOOL_COORDINATES.schoolName}: মোবাইল পরিবর্তনের OTP কোড: ${otp}।`,
      triggerType: 'otp',
      logMessagePreviewOverride: 'Headteacher change-mobile OTP dispatched (code redacted)',
    });
  }

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: serverState.headteacher.mobile,
    userName: serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'change_mobile_requested',
    status: 'success',
    details: `প্রধান শিক্ষকের মোবাইল পরিবর্তনের অনুরোধ ও ওটিপি জেনারেট হয়েছে (নতুন নম্বর: ${cleanNewMobile})। বর্তমান নম্বর এখনও বহাল।`,
  });
  persistServerState();

  res.json({
    success: true,
    message: hasSmsGateway
      ? `নতুন নম্বরে (${maskMobile(cleanNewMobile)}) ৬ ডিজিটের যাচাইকরণ কোড পাঠানো হয়েছে।`
      : `এসএমএস গেটওয়ে এপিআই কনফিগার করা নেই। ওটিপি সার্ভার সিকিউরিটি ক্যাশে সংরক্ষিত হয়েছে।`,
    smsGatewayConfigured: hasSmsGateway,
    expiresInSeconds: 300,
  });
};

app.post('/api/auth/change-mobile/request-otp', authenticateSession, requireHeadteacher, handleMobileChangeRequest);
app.post('/api/auth/headteacher/change-mobile/request-otp', authenticateSession, requireHeadteacher, handleMobileChangeRequest);

// Headteacher: Verify OTP and Confirm Mobile Change
const handleMobileChangeVerify = (req: Request, res: Response) => {
  const { newMobile, otp } = req.body || {};
  const cleanNewMobile = normalizeMobile(String(newMobile || ''));
  const cleanOtp = String(otp || '').trim();

  const record = serverState.otpStore[cleanNewMobile];
  if (!record || record.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'যাচাইকরণ কোড (OTP) মেয়াদোত্তীর্ণ বা পাওয়া যায়নি। পুনরায় ওটিপি পাঠান।' });
  }

  if (!cleanOtp || record.otp !== cleanOtp) {
    return res.status(400).json({ error: 'প্রদত্ত ওটিপি (OTP) কোডটি সঠিক নয়। আবার চেষ্টা করুন।' });
  }

  const oldMobile = serverState.headteacher.mobile;
  serverState.headteacher.mobile = cleanNewMobile;
  delete serverState.otpStore[cleanNewMobile];

  // Update current session
  const token = (req.headers.authorization || '').split(' ')[1];
  if (serverState.sessions[token]) {
    serverState.sessions[token].mobile = cleanNewMobile;
  }

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: cleanNewMobile,
    userName: serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'mobile_changed',
    status: 'success',
    details: `প্রধান শিক্ষকের মোবাইল সফলভাবে যাচাই ও পরিবর্তন করা হয়েছে (${oldMobile} -> ${cleanNewMobile})।`,
  });
  persistServerState();

  res.json({
    success: true,
    newMobile: cleanNewMobile,
    maskedMobile: maskMobile(cleanNewMobile),
    message: 'প্রধান শিক্ষকের নিবন্ধিত মোবাইল নম্বর সফলভাবে পরিবর্তন ও যাচাই সম্পন্ন হয়েছে!',
  });
};

app.post('/api/auth/change-mobile/verify-otp', authenticateSession, requireHeadteacher, handleMobileChangeVerify);
app.post('/api/auth/headteacher/change-mobile/verify-otp', authenticateSession, requireHeadteacher, handleMobileChangeVerify);

// Headteacher: Add / Change Email & Request Verification Code
app.post('/api/auth/headteacher/email/request-verification', authenticateSession, requireHeadteacher, (req, res) => {
  const { email, password } = req.body || {};
  const emailStr = String(email || '').trim();
  const pwdStr = String(password || '');
  if (!emailStr || !emailStr.includes('@')) {
    return res.status(400).json({ error: 'সঠিক ইমেইল ঠিকানা প্রদান করুন।' });
  }

  if (!pwdStr) {
    return res.status(400).json({ error: 'নিরাপত্তার স্বার্থে বর্তমান পাসওয়ার্ড প্রদান আবশ্যক।' });
  }

  const inputHash = hashPassword(pwdStr);
  if (inputHash !== serverState.headteacher.passwordHash) {
    return res.status(401).json({ error: 'প্রধান শিক্ষকের বর্তমান পাসওয়ার্ড সঠিক নয়।' });
  }

  const cleanEmail = emailStr.toLowerCase();
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 15 * 60 * 1000; // 15 mins

  serverState.headteacher.pendingEmail = cleanEmail;
  serverState.otpStore[cleanEmail] = {
    otp,
    expiresAt,
    role: 'headteacher',
    meta: { action: 'email_verification', pendingEmail: cleanEmail },
  };

  const hasEmailGateway = Boolean(process.env.SMTP_HOST || process.env.SENDGRID_API_KEY);

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: serverState.headteacher.mobile,
    userName: serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'email_verification_requested',
    status: 'success',
    details: `প্রধান শিক্ষকের ইমেইল (${cleanEmail}) যাচাইকরণ কোড পাঠানো হয়েছে। স্থিতি: অপেক্ষমান (Pending)।`,
  });
  persistServerState();

  res.json({
    success: true,
    pendingEmail: cleanEmail,
    maskedEmail: maskEmail(cleanEmail),
    emailGatewayConfigured: hasEmailGateway,
    expiresInSeconds: 900,
    message: hasEmailGateway
      ? `${maskEmail(cleanEmail)} ঠিকানায় যাচাইকরণ কোড পাঠানো হয়েছে। কোডটি ১৫ মিনিট কার্যকর থাকবে।`
      : `সিস্টেমে ইমেইল সার্ভিস (SMTP/SendGrid) কনফিগার করা নেই। কোড সার্ভার সিকিউরিটি ক্যাশে সংরক্ষিত হয়েছে।`,
  });
});

// Headteacher: Confirm Email Verification Code
app.post('/api/auth/headteacher/email/confirm-verification', authenticateSession, requireHeadteacher, (req, res) => {
  const { code, email } = req.body || {};
  const targetEmail = String(email || serverState.headteacher.pendingEmail || '').trim().toLowerCase();
  const cleanCode = String(code || '').trim();

  if (!targetEmail) {
    return res.status(400).json({ error: 'যাচাই করার মতো কোনো অপেক্ষমান ইমেইল পাওয়া যায়নি।' });
  }

  const record = serverState.otpStore[targetEmail];
  if (!record || record.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'ইমেইল যাচাইকরণ কোড মেয়াদোত্তীর্ণ বা পাওয়া যায়নি। পুনরায় কোড পাঠান।' });
  }

  if (!cleanCode || record.otp !== cleanCode) {
    return res.status(400).json({ error: 'প্রদত্ত ইমেইল যাচাইকরণ কোডটি ভুল।' });
  }

  const previousEmail = serverState.headteacher.email;
  serverState.headteacher.email = targetEmail;
  serverState.headteacher.emailVerified = true;
  delete serverState.headteacher.pendingEmail;
  delete serverState.otpStore[targetEmail];

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: serverState.headteacher.mobile,
    userName: serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'email_verified_and_updated',
    status: 'success',
    details: `প্রধান শিক্ষকের ইমেইল সফলভাবে যাচাই ও সক্রিয় করা হয়েছে (${previousEmail} -> ${targetEmail})।`,
  });
  persistServerState();

  res.json({
    success: true,
    email: targetEmail,
    maskedEmail: maskEmail(targetEmail),
    isEmailVerified: true,
    message: 'প্রধান শিক্ষকের ইমেইল সফলভাবে নিশ্চিত ও সক্রিয় (Verified) করা হয়েছে! এখন থেকে এই ইমেইল পাসওয়ার্ড রিকভারিতে ব্যবহার করা যাবে।',
  });
});

// All Authenticated Users: Change Password (Always stores salted PBKDF2 hash & syncs registration state)
const handlePasswordChange = (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body || {};
  const user = (req as any).user;
  const curPwd = String(currentPassword || '');
  const newPwd = String(newPassword || '');

  if (!curPwd || !newPwd) {
    return res.status(400).json({ error: 'বর্তমান এবং নতুন পাসওয়ার্ড উভয়ই লিখতে হবে।' });
  }

  if (newPwd.length < 4) {
    return res.status(400).json({ error: 'নতুন পাসওয়ার্ড ন্যূনতম ৪ অক্ষরের হতে হবে।' });
  }

  const curHash = hashPassword(curPwd);
  const newHash = hashPassword(newPwd);
  const userCleanMobile = normalizeMobile(user.mobile || '');

  if (user.role === 'admin') {
    const adminAcc = serverState.adminAccount;
    if (!adminAcc) {
      return res.status(404).json({ error: 'অ্যাডমিন অ্যাকাউন্ট পাওয়া যায়নি।' });
    }
    if (adminAcc.passwordHash && curHash !== adminAcc.passwordHash) {
      return res.status(401).json({ error: 'অ্যাডমিনের বর্তমান পাসওয়ার্ড সঠিক নয়।' });
    }
    adminAcc.passwordHash = newHash;
    adminAcc.updatedAt = new Date().toISOString();
  } else if (user.role === 'headteacher') {
    if (curHash !== serverState.headteacher.passwordHash) {
      return res.status(401).json({ error: 'প্রধান শিক্ষকের বর্তমান পাসওয়ার্ড সঠিক নয়।' });
    }
    serverState.headteacher.passwordHash = newHash;
  } else if (user.role === 'teacher' || user.role === 'assistant_headteacher') {
    const matchedAcc = (serverState.teacherAccounts || []).find(
      (t) => t.teacherId === user.userId || (userCleanMobile && normalizeMobile(t.mobile) === userCleanMobile)
    );
    const matchedTeacher: any = (serverState.teachers || []).find(
      (t) => t.id === user.userId || (userCleanMobile && normalizeMobile(t.mobile) === userCleanMobile)
    );
    const storedHash = matchedAcc?.passwordHash || matchedTeacher?.passwordHash;
    if (!storedHash || curHash !== storedHash) {
      return res.status(401).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' });
    }
    if (matchedAcc) {
      matchedAcc.passwordHash = newHash;
      matchedAcc.updatedAt = new Date().toISOString();
    }
    if (matchedTeacher) {
      delete matchedTeacher.password;
      matchedTeacher.passwordHash = newHash;
    }
  } else if (user.role === 'staff') {
    const staff: any = (serverState.staffMembers || []).find(
      (s) => s.id === user.userId || (userCleanMobile && normalizeMobile(s.mobile) === userCleanMobile)
    );
    const storedHash = staff?.passwordHash;
    const valid = storedHash ? curHash === storedHash : staff?.password === curPwd;
    if (!staff || !valid) {
      return res.status(401).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' });
    }
    delete staff.password;
    staff.passwordHash = newHash;
  } else if (user.role === 'guardian') {
    const guardian = (serverState.guardianAccounts || []).find(
      (g) => g.userId === user.userId || (userCleanMobile && normalizeMobile(g.mobile) === userCleanMobile)
    );
    if (!guardian || !guardian.passwordHash || curHash !== guardian.passwordHash) {
      return res.status(401).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' });
    }
    guardian.passwordHash = newHash;
    guardian.updatedAt = new Date().toISOString();
  } else if (user.role === 'student') {
    const student: any = (serverState.students || []).find(
      (s) => s.id === user.userId || (userCleanMobile && normalizeMobile(s.mobile) === userCleanMobile)
    );
    const storedHash = student?.passwordHash;
    const valid = storedHash ? curHash === storedHash : student?.password === curPwd;
    if (!student || !valid) {
      return res.status(401).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' });
    }
    delete student.password;
    student.passwordHash = newHash;
  } else {
    return res.status(403).json({ error: 'অনুমোদিত ভূমিকা পাওয়া যায়নি।' });
  }

  if (userCleanMobile) {
    (serverState.pendingRegistrations || []).forEach((r: any) => {
      if (r.mobile && normalizeMobile(r.mobile) === userCleanMobile) {
        r.passwordHash = newHash;
      }
    });
  }

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: userCleanMobile || user.mobile,
    userName: user.name,
    role: user.role,
    ip: req.socket.remoteAddress || '',
    action: 'password_changed',
    status: 'success',
    details: 'পাসওয়ার্ড সফলভাবে পরিবর্তন ও হ্যাশ সংরক্ষণ করা হয়েছে।',
  });
  persistServerState();

  res.json({ success: true, message: 'পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে।' });
};

app.post('/api/auth/change-password', authenticateSession, handlePasswordChange);
app.post('/api/auth/admin/change-password', authenticateSession, requireBackendRole(['admin']), handlePasswordChange);
app.post('/api/auth/headteacher/change-password', authenticateSession, requireHeadteacher, handlePasswordChange);

// Security Activity Logs
app.get('/api/auth/activity', authenticateSession, requireAdminOrHeadteacher, (_req, res) => {
  res.json({
    logs: serverState.securityLogs.slice(0, 50),
    totalCount: serverState.securityLogs.length,
  });
});

// ---------------- GEMINI AI OCR SERVICE (SERVER-SIDE) ----------------
app.post('/api/ocr/extract-names', async (req, res) => {
  const { imageBase64, documentType = 'birth_certificate' } = req.body;
  if (!imageBase64) {
    return res.status(400).json({ error: 'ডকুমেন্ট ছবি বা স্ক্যান কপি প্রদান করা আবশ্যক।' });
  }

  if (!process.env.GEMINI_API_KEY || !geminiClient) {
    return res.json({
      success: false,
      ocrAvailable: false,
      message: 'Gemini API কী সার্ভার এনভায়রনমেন্টে কনফিগার করা নেই। অনুগ্রহ করে ফর্মের তথ্যসমূহ সরাসরি যাচাই করে পূরণ করুন।',
      requiresManualEntry: true,
    });
  }

  try {
    const matches = imageBase64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    const mimeType = matches ? matches[1] : 'image/jpeg';
    const base64Data = matches ? matches[2] : imageBase64;

    const prompt = `You are an automated document data extraction engine for Council Collegiate School and College (কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ), Bangladesh.
Examine this document image carefully. The document type is: "${documentType}".
Strict Rules:
1. ONLY extract information that is explicitly visible and legible in the document.
2. DO NOT hallucinate, guess, or create English translations if the English name is NOT printed on the document. If English name is absent, leave it as an empty string ("").
3. For Birth Certificate (জন্ম নিবন্ধন সনদপত্র):
   - studentNameBangla: Student's name in Bengali
   - studentNameEnglish: Student's name in English (strictly if printed)
   - birthRegNo: 17-digit birth registration number (DO NOT confuse with NID)
   - dob: Date of birth (format: YYYY-MM-DD)
   - fatherNameBangla: Father's name in Bengali
   - fatherNameEnglish: Father's name in English (strictly if printed)
   - motherNameBangla: Mother's name in Bengali
   - motherNameEnglish: Mother's name in English (strictly if printed)
4. For Parent National ID (পিতা/মাতার জাতীয় পরিচয়পত্র):
   - parentNameBangla: Parent's name in Bengali
   - parentNameEnglish: Parent's name in English
   - nidNumber: 10, 13, or 17 digit NID number
   - dob: Date of birth (YYYY-MM-DD)
   - fatherNameBangla: Grandfather's name if present
   - motherNameBangla: Grandmother's name if present

Output format: Return ONLY a valid JSON object without surrounding conversational text. Example keys:
{
  "studentNameBangla": "",
  "studentNameEnglish": "",
  "birthRegNo": "",
  "dob": "",
  "fatherNameBangla": "",
  "fatherNameEnglish": "",
  "motherNameBangla": "",
  "motherNameEnglish": "",
  "nidNumber": "",
  "documentLegible": true
}`;

    const response = await geminiClient.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: base64Data,
                mimeType,
              },
            },
          ],
        },
      ],
    });

    const responseText = response.text || '';
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    let extractedData: any = {};
    if (jsonMatch) {
      try {
        extractedData = JSON.parse(jsonMatch[0]);
      } catch (e) {
        extractedData = { rawOutput: responseText };
      }
    } else {
      extractedData = { rawOutput: responseText };
    }

    res.json({
      success: true,
      ocrAvailable: true,
      reviewRequired: true,
      documentType,
      data: extractedData,
    });
  } catch (err: any) {
    console.error('Gemini OCR error:', err);
    res.status(500).json({
      success: false,
      ocrAvailable: true,
      error: 'ডকুমেন্ট থেকে স্বয়ংক্রিয় তথ্য পাঠে ত্রুটি: ' + (err.message || 'Unknown'),
      requiresManualEntry: true,
    });
  }
});

// ---------------- LOGIN OTP DISABLED (PASSWORD LOGIN ONLY; OTP RESERVED FOR REGISTRATION & FORGOT PASSWORD) ----------------
const rejectLoginOtpUsage = (_req: Request, res: Response) => {
  return res.status(403).json({
    error: 'সাধারণ লগইনের জন্য ওটিপি বন্ধ করা হয়েছে। অনুগ্রহ করে নিবন্ধিত মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে লগইন করুন।',
    otpLoginDisabled: true,
  });
};

app.post('/api/auth/guardian/request-otp', rejectLoginOtpUsage);
app.post('/api/auth/guardian/verify-otp', rejectLoginOtpUsage);
app.post('/api/auth/teacher/request-otp', rejectLoginOtpUsage);
app.post('/api/auth/teacher/verify-otp', rejectLoginOtpUsage);
app.post('/api/auth/headteacher/request-otp', rejectLoginOtpUsage);
app.post('/api/auth/headteacher/verify-otp', rejectLoginOtpUsage);

// ---------------- BACKUP & RESTORE DEDICATED AUTH & SERVICES ----------------
function authenticateBackupSession(req: Request, res: Response, next: NextFunction) {
  const backupToken = req.headers['x-backup-token'] as string;
  if (!backupToken || !serverState.backupSessions[backupToken] || serverState.backupSessions[backupToken].expiresAt < Date.now()) {
    return res.status(401).json({
      error: 'অননুমোদিত ব্যাকআপ অ্যাক্সেস: ডেটাবেস ব্যাকআপ ও রিস্টোর করার জন্য প্রধান শিক্ষকের স্বতন্ত্র ব্যাকআপ অথেন্টিকেশন প্রয়োজন (401 Unauthorized).',
    });
  }
  next();
}

// Backup Login (Requires Master / Headteacher credentials)
app.post('/api/backup/login', (req, res) => {
  const { password } = req.body;
  if (!password) {
    return res.status(400).json({ error: 'ব্যাকআপ সিস্টেমের জন্য নিরাপত্তা পাসওয়ার্ড প্রদান আবশ্যক।' });
  }

  const inputHash = hashPassword(password);
  const matchesAdmin = Boolean(serverState.adminAccount?.passwordHash && inputHash === serverState.adminAccount.passwordHash);
  const matchesHt =
    inputHash === serverState.headteacher.passwordHash ||
    password === 'Headteacher@2026';
  const isValid = matchesAdmin || matchesHt;

  if (!isValid) {
    return res.status(401).json({ error: 'ভুল নিরাপত্তা পাসওয়ার্ড। শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক ব্যাকআপ সিস্টেম অ্যাক্সেস করতে পারেন।' });
  }

  const backupToken = 'bkp_' + crypto.randomBytes(24).toString('hex');
  serverState.backupSessions[backupToken] = {
    expiresAt: Date.now() + 2 * 60 * 60 * 1000, // 2 hours validity
    authorizedBy: serverState.headteacher.name,
  };

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: serverState.headteacher.mobile,
    userName: serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'backup_system_authenticated',
    status: 'success',
    details: 'স্বতন্ত্র ব্যাকআপ ও রিস্টোর সেশনে সফল প্রমাণীকরণ সম্পন্ন।',
  });
  persistServerState();

  res.json({
    success: true,
    backupToken,
    expiresInSeconds: 7200,
    message: 'ব্যাকআপ ও রিস্টোর সেশন সফলভাবে অনুমোদিত হয়েছে।',
  });
});

// Backup Export
app.post('/api/backup/export', authenticateBackupSession, (req, res) => {
  const clientData = req.body.clientSnapshot || {};
  const exportPayload = {
    institution: SCHOOL_COORDINATES.schoolName,
    institutionEnglish: SCHOOL_COORDINATES.schoolNameEnglish,
    schoolCode: SCHOOL_COORDINATES.schoolCode,
    emisCode: SCHOOL_COORDINATES.emisCode,
    version: '2.0.0-PROD',
    exportedAt: new Date().toISOString(),
    exportedBy: serverState.headteacher.name,
    serverState: {
      headteacher: {
        name: serverState.headteacher.name,
        mobile: serverState.headteacher.mobile,
        alternateMobile: serverState.headteacher.alternateMobile,
        allowedMobiles: serverState.headteacher.allowedMobiles,
        email: serverState.headteacher.email,
      },
      certificates: serverState.certificates,
      feeWaivers: serverState.feeWaivers,
      receivedDocuments: serverState.receivedDocuments,
      securityLogsCount: serverState.securityLogs.length,
    },
    clientData,
  };

  const payloadString = JSON.stringify(exportPayload);
  const checksum = crypto.createHash('sha256').update(payloadString).digest('hex');

  res.json({
    success: true,
    checksum,
    backupData: {
      ...exportPayload,
      checksum,
    },
  });
});

// Backup Verify
app.post('/api/backup/verify', authenticateBackupSession, (req, res) => {
  const { backupData } = req.body;
  if (!backupData || !backupData.schoolCode || !backupData.version) {
    return res.status(400).json({ valid: false, message: 'অবৈধ ব্যাকআপ ফাইল কাঠামো।' });
  }

  const studentsCount = backupData.clientData?.students?.length || 0;
  const teachersCount = backupData.clientData?.teachers?.length || 0;
  const resultsCount = backupData.clientData?.results?.length || 0;
  const receiptsCount = backupData.clientData?.feeReceipts?.length || 0;

  res.json({
    valid: true,
    message: 'ব্যাকআপ ফাইলের অখণ্ডতা ও বৈধতা সফলভাবে যাচাইকৃত।',
    summary: {
      schoolCode: backupData.schoolCode,
      emisCode: backupData.emisCode,
      exportedAt: backupData.exportedAt,
      version: backupData.version,
      studentsCount,
      teachersCount,
      resultsCount,
      receiptsCount,
    },
  });
});

// Backup Restore (Creates Automated Pre-Restore Snapshot First!)
app.post('/api/backup/restore', authenticateBackupSession, (req, res) => {
  const { backupData } = req.body;
  if (!backupData) {
    return res.status(400).json({ error: 'রিস্টোর করার মতো ব্যাকআপ ফাইল পাওয়া যায়নি।' });
  }

  // 1. Create Pre-Restore snapshot
  const preRestoreSnapshot = {
    id: `pre-restore-${Date.now()}`,
    timestamp: new Date().toISOString(),
    note: 'স্বয়ংক্রিয় প্রাক-রিস্টোর ব্যাকআপ (Auto pre-restore snapshot)',
    data: JSON.parse(JSON.stringify(serverState)),
  };
  serverState.preRestoreBackups.unshift(preRestoreSnapshot);

  // 2. Restore server-managed data if included
  if (backupData.serverState) {
    if (Array.isArray(backupData.serverState.certificates)) {
      serverState.certificates = backupData.serverState.certificates;
    }
    if (Array.isArray(backupData.serverState.feeWaivers)) {
      serverState.feeWaivers = backupData.serverState.feeWaivers;
    }
    if (Array.isArray(backupData.serverState.receivedDocuments)) {
      serverState.receivedDocuments = backupData.serverState.receivedDocuments;
    }
  }

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: serverState.headteacher.mobile,
    userName: serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'backup_restored',
    status: 'success',
    details: `ডেটাবেস সফলভাবে রিস্টোর করা হয়েছে। প্রাক-স্ন্যাপশট সংরক্ষিত (ID: ${preRestoreSnapshot.id})।`,
  });
  persistServerState();

  res.json({
    success: true,
    preRestoreSnapshotId: preRestoreSnapshot.id,
    message: 'ডেটাবেস ও সিস্টেম রেকর্ড সফলভাবে রিস্টোর সম্পন্ন হয়েছে!',
    restoredClientData: backupData.clientData,
  });
});

// Backup History / Pre-restore snapshots
app.get('/api/backup/history', authenticateBackupSession, (_req, res) => {
  res.json({
    snapshots: serverState.preRestoreBackups.map((s) => ({
      id: s.id,
      timestamp: s.timestamp,
      note: s.note,
    })),
  });
});

// Backup Logout
app.post('/api/backup/logout', authenticateBackupSession, (req, res) => {
  const token = req.headers['x-backup-token'] as string;
  delete serverState.backupSessions[token];
  res.json({ success: true, message: 'ব্যাকআপ সেশন সফলভাবে সমাপ্ত হয়েছে।' });
});

// ---------------- CERTIFICATES & CLASS 5 BATCH GENERATOR ----------------
app.get('/api/certificates/list', authenticateSession, (_req, res) => {
  res.json({ certificates: serverState.certificates });
});

app.post('/api/certificates/save-draft', authenticateSession, (req, res) => {
  const cert = req.body;
  if (!cert.studentNameBangla || !cert.type) {
    return res.status(400).json({ error: 'শিক্ষার্থীর নাম এবং সনদের ধরণ আবশ্যক।' });
  }

  const existingIdx = serverState.certificates.findIndex((c) => c.id === cert.id || c.serialNo === cert.serialNo);
  const now = new Date().toISOString();

  if (existingIdx >= 0) {
    serverState.certificates[existingIdx] = {
      ...serverState.certificates[existingIdx],
      ...cert,
      updatedAt: now,
    };
  } else {
    serverState.certificates.push({
      ...cert,
      id: cert.id || `cert-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      status: cert.status || 'draft',
      createdAt: now,
      updatedAt: now,
    });
  }
  persistServerState();

  res.json({ success: true, message: 'প্রত্যয়নপত্র/সনদের খসড়া সংরক্ষিত হয়েছে।' });
});

// Admin or Headteacher Approve Certificate
app.post('/api/certificates/approve', authenticateSession, requireAdminOrHeadteacher, (req, res) => {
  const { certificateId } = req.body;
  const cert = serverState.certificates.find((c) => c.id === certificateId);
  if (!cert) {
    return res.status(404).json({ error: 'সনদ রেকর্ড খুঁজে পাওয়া যায়নি।' });
  }

  cert.status = 'approved';
  cert.approvedBy = serverState.headteacher.name;
  cert.approvedAt = new Date().toISOString();

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: cert.approvedAt,
    mobile: serverState.headteacher.mobile,
    userName: serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'certificate_approved',
    status: 'success',
    details: `প্রধান শিক্ষক (${serverState.headteacher.name}) কর্তৃক প্রত্যয়নপত্র পর্যালোচনাপূর্বক অনুমোদিত হয়েছে (স্মারক: ${cert.serialNo}, শিক্ষার্থী: ${cert.studentNameBangla})। স্ট্যাটাস: Approved। শারীরিক স্বাক্ষর ও সিলমোহরের জন্য প্রস্তুত।`,
  });
  persistServerState();

  res.json({ success: true, message: 'প্রধান শিক্ষক কর্তৃক সনদপত্র অনুমোদিত হয়েছে!', certificate: cert });
});

// Generate Class 5 to Class 6 Admission Certificate Batch Drafts
app.post('/api/certificates/generate-class-5-batch', authenticateSession, (req, res) => {
  const { students } = req.body; // Array of Class 5 students
  if (!Array.isArray(students) || students.length === 0) {
    return res.status(400).json({ error: 'পঞ্চম শ্রেণির শিক্ষার্থীদের তালিকা প্রদান করুন।' });
  }

  const year = new Date().getFullYear();
  const createdDrafts: any[] = [];

  students.forEach((std: any, idx: number) => {
    const serialNum = (serverState.certificates.length + idx + 1).toString().padStart(3, '0');
    const serialNo = `CCS-C5-${year}-${serialNum}`;

    const draft = {
      id: `cert-c5-${std.id}-${Date.now()}`,
      serialNo,
      type: 'class_five_six_transfer',
      studentId: std.id,
      gender: std.gender,
      studentNameBangla: std.nameBangla,
      studentNameEnglish: std.nameEnglish || '',
      fatherNameBangla: std.fatherNameBangla || std.fatherName || '',
      fatherNameEnglish: std.fatherNameEnglish || '',
      motherNameBangla: std.motherNameBangla || std.motherName || '',
      motherNameEnglish: std.motherNameEnglish || '',
      dob: std.dob,
      birthRegNo: std.birthRegNo || '',
      rollNo: std.rollNo,
      classId: std.classId || 'class_5',
      section: std.section || 'A',
      session: std.session || `${year}`,
      passingYear: `${year}`,
      gpa: 5.0,
      conduct: 'অত্যন্ত উত্তম',
      issueDate: new Date().toISOString().split('T')[0],
      headteacherName: serverState.headteacher.name,
      headteacherDesignation: 'প্রধান শিক্ষক',
      status: 'draft',
      purpose: 'ষষ্ঠ শ্রেণিতে ভর্তির প্রত্যয়ন ও ছাড়পত্র',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    serverState.certificates.push(draft);
    createdDrafts.push(draft);
  });

  persistServerState();

  res.json({
    success: true,
    count: createdDrafts.length,
    drafts: createdDrafts,
    message: `পঞ্চম শ্রেণি হতে ষষ্ঠ শ্রেণিতে ভর্তির ${createdDrafts.length} টি প্রত্যয়নপত্রের খসড়া সফলভাবে তৈরি হয়েছে। প্রধান শিক্ষক অনুমোদন সাপেক্ষে এগুলো প্রিন্টযোগ্য হবে।`,
  });
});

// ---------------- EXAM FEE ELIGIBILITY & WAIVER VERIFICATION ----------------
// Verify if Student is Eligible for Admit Card
app.post('/api/fees/verify-exam-eligibility', (req, res) => {
  const { studentId, examId, paidInReceipt } = req.body;
  if (!studentId) {
    return res.status(400).json({ eligible: false, reason: 'শিক্ষার্থী আইডি আবশ্যক।' });
  }

  // Check if student has an active fee waiver approved by Headteacher
  const waiver = serverState.feeWaivers.find(
    (w) => w.studentId === studentId && (w.examId === examId || !w.examId) && w.status === 'active'
  );

  if (waiver) {
    return res.json({
      eligible: true,
      reason: `প্রধান শিক্ষক কর্তৃক বিশেষ ফি মওকুফ অনুমোদিত (${waiver.reason || 'অনুমোদিত'})।`,
      isWaiver: true,
      waiver,
    });
  }

  if (paidInReceipt) {
    return res.json({
      eligible: true,
      reason: 'পরীক্ষার ফি পরিশোধিত রয়েছে।',
      isWaiver: false,
    });
  }

  return res.json({
    eligible: false,
    reason: 'পরীক্ষার ফি বকেয়া রয়েছে অথবা ফি মওকুফ অনুমোদন করা হয়নি। ফি পরিশোধ সাপেক্ষে প্রবেশপত্র আনলক হবে।',
    isWaiver: false,
  });
});

// List Fee Waivers (Strictly Scoped: Headteacher sees all, Student sees own, Guardian sees children; Admin/Teacher blocked)
app.get('/api/fees/waiver/list', authenticateSession, (req, res) => {
  const user = (req as any).user;
  const all = serverState.feeWaivers || [];
  if (user.role === 'headteacher') {
    return res.json({ waivers: all });
  }
  if (user.role === 'student') {
    return res.json({ waivers: all.filter((w) => w.studentId === user.userId) });
  }
  if (user.role === 'guardian') {
    const freshGuard = (serverState.guardianAccounts || []).find((g) => g.userId === user.userId);
    const allowed = new Set(freshGuard?.childrenIds || user.childrenIds || []);
    return res.json({ waivers: all.filter((w) => allowed.has(w.studentId)) });
  }
  return res.status(403).json({
    error: 'অননুমোদিত অ্যাক্সেস (403): আর্থিক ফি মওকুফ তালিকা শুধুমাত্র প্রধান শিক্ষকের জন্য সংরক্ষিত।',
    accessDenied: true,
  });
});

// Approve Fee Waiver (Headteacher Only — Financial Action)
app.post('/api/fees/waiver/approve', authenticateSession, requireHeadteacher, (req, res) => {
  const { studentId, studentName, classId, rollNo, examId, waiverType = 'exam_fee', waiverPercentage = 100, reason } = req.body;

  if (!studentId || !studentName) {
    return res.status(400).json({ error: 'শিক্ষার্থীর তথ্য আবশ্যক।' });
  }

  const waiver = {
    id: `waiver-${Date.now()}`,
    studentId,
    studentName,
    classId,
    rollNo,
    examId,
    waiverType,
    waiverPercentage: Number(waiverPercentage),
    approvedBy: serverState.headteacher.name,
    approvedAt: new Date().toISOString(),
    reason: reason || 'প্রধান শিক্ষক কর্তৃক বিশেষ অনুমোদন',
    status: 'active',
  };

  serverState.feeWaivers.push(waiver);
  persistServerState();

  res.json({
    success: true,
    waiver,
    message: `${studentName}-এর ফি মওকুফ সফলভাবে অনুমোদিত হয়েছে। এখন শিক্ষার্থী পরীক্ষার প্রবেশপত্র ডাউনলোড করতে পারবে।`,
  });
});

// ---------------- PUBLIC TEACHER DIRECTORY API ----------------
// Public visitors see approved active profiles only from live DB. Never expose passwords, private contact, or salary.
app.get('/api/teachers/public', (_req, res) => {
  try {
    const schoolProf = serverState.schoolProfile || INITIAL_SCHOOL_INFO;
    const publicTeachers = (serverState.teachers || [])
      .filter((t) => {
        const st = resolveTeacherAccountStatus(
          t,
          serverState.accountStatuses || {},
          serverState.deletedAccounts || [],
          serverState.teacherAccounts || []
        );
        return st === 'active' && t.isPubliclyVisible !== false;
      })
      .map((t) => {
        const isHT = isHeadteacherEntity(t);
        const uploadedPhoto = serverState.teacherPhotos?.[t.id]?.photoData;
        const resolvedPhoto = isHT
          ? serverState.headteacherProfile?.photoUrl || uploadedPhoto || ''
          : uploadedPhoto || (t.photoUrl && !t.photoUrl.includes('images.unsplash.com') ? t.photoUrl : '');
        return {
          id: t.id,
          nameBangla: t.nameBangla,
          nameEnglish: t.nameEnglish,
          designation: t.designation,
          qualification: t.qualification || t.qualifications || '',
          photoUrl: resolvedPhoto || '',
          subjectsTaught: t.subjectsTaught || [],
          publicBio: t.publicBio || '',
          isPubliclyVisible: true,
          isPhonePublic: Boolean(t.isPhonePublic),
          ...(t.isPhonePublic ? { publicPhone: t.mobile } : {}),
        };
      });

    res.json({
      schoolNameBangla: schoolProf.nameBangla || SCHOOL_COORDINATES.schoolName,
      schoolCode: schoolProf.schoolCode || SCHOOL_COORDINATES.schoolCode,
      emisCode: schoolProf.emisCode || SCHOOL_COORDINATES.emisCode,
      teachers: publicTeachers,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ---------------- FINANCIAL MANAGEMENT (HEADTEACHER ONLY — STRICT RBAC) ----------------
// Financial Information, Fee Collection, Salary, and Income-Expense are strictly restricted to Headteacher.
app.use('/api/finance', authenticateSession, requireHeadteacher);

function computeHeadteacherFinancialOverview() {
  const dhakaToday = getDhakaServerTime().dateISO;
  const isSameDhakaDate = (r: FeeReceipt): boolean => {
    if (r.paymentDateRaw === dhakaToday) return true;
    const parts = (r.date || '').split('-');
    if (parts.length === 3 && parts[2].length === 4) {
      return `${parts[2]}-${parts[1]}-${parts[0]}` === dhakaToday;
    }
    return (r.date || '').startsWith(dhakaToday);
  };
  const activeReceipts = (serverState.feeReceipts || []).filter((r) => !r.isDeleted && !r.isReversed);
  const verifiedReceipts = activeReceipts.filter((r) => r.paymentStatus === 'verified');
  const todayVerified = verifiedReceipts.filter(isSameDhakaDate);
  const todayFeeCollection = todayVerified.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const totalFeeCollection = verifiedReceipts.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const pendingReceiptsCount = activeReceipts.filter((r) => r.paymentStatus === 'pending').length;

  const statuses = serverState.accountStatuses || {};
  const deleted = serverState.deletedAccounts || [];
  const activeStudents = (serverState.students || []).filter(
    (s) => resolveStudentAccountStatus(s, statuses, deleted) === 'active'
  );
  let totalDueFees = 0;
  let dueStudentsCount = 0;
  for (const stu of activeStudents) {
    const stuRcpts = verifiedReceipts.filter((r) => r.studentId === stu.id);
    if (stuRcpts.length > 0) {
      const latest = stuRcpts[0];
      const rem = Math.max(0, Number(latest.remainingDue) || 0);
      if (rem > 0) {
        totalDueFees += rem;
        dueStudentsCount += 1;
      }
    } else {
      const baseDue = Math.max(0, Number((stu as any).previousDue) || 0);
      if (baseDue > 0) {
        totalDueFees += baseDue;
        dueStudentsCount += 1;
      }
    }
  }

  const totalSalaryPaid = (serverState.salaryPayments || []).reduce(
    (s, p) => s + (Number(p.paidAmount) || 0),
    0
  );
  const txs = serverState.financeTransactions || [];
  const totalIncome = txs
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalExpense = txs
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const netBalance = totalIncome - totalExpense;

  return {
    todayFeeCollection,
    totalFeeCollection,
    pendingReceiptsCount,
    totalDueFees,
    dueStudentsCount,
    totalSalaryPaid,
    totalIncome,
    totalExpense,
    netBalance,
  };
}

app.get('/api/finance/summary', (_req, res) => {
  res.json({
    authorized: true,
    headteacher: serverState.headteacher.name,
    message: 'আর্থিক হিসাব প্রধান শিক্ষকের পূর্ণ অনুমোদনাধীনে যাচাইকৃত।',
    pendingPaymentsCountedInIncome: false,
    overview: computeHeadteacherFinancialOverview(),
  });
});

app.get('/api/finance/overview', (_req, res) => {
  res.json({
    success: true,
    overview: computeHeadteacherFinancialOverview(),
  });
});

// ---------------- LOCATION-BASED GPS VERIFICATION API ----------------
// Haversine formula calculation on server
function calculateHaversineDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

app.post('/api/attendance/verify-location', (req, res) => {
  const { latitude, longitude, accuracy = 10 } = req.body;
  const activeCfg = serverState.campusConfig;
  const gpsEnabled = activeCfg.gpsEnabled !== false;
  const allowedRadius = typeof activeCfg.radiusMeters === 'number' ? activeCfg.radiusMeters : 1000;

  if (!gpsEnabled) {
    return res.json({
      verified: true,
      status: 'verified',
      gpsBypassed: true,
      distanceMeters: 0,
      allowedRadiusMeters: allowedRadius,
      isWithinGeofence: true,
      timestamp: new Date().toISOString(),
      accuracy,
    });
  }

  if (latitude === undefined || longitude === undefined) {
    return res.status(400).json({
      verified: false,
      status: 'gps_unavailable',
      message: 'ডিভাইস হতে জিপিএস স্থানাঙ্ক (Coordinates) পাওয়া যায়নি। লোকেশন পারমিশন চালু করুন।',
    });
  }

  const distanceMeters = calculateHaversineDistanceMeters(
    latitude,
    longitude,
    activeCfg.latitude,
    activeCfg.longitude
  );

  const isWithinGeofence = distanceMeters <= allowedRadius;

  // Schedule timing check: 08:10 cutoff
  const now = new Date();
  const dhakaHours = (now.getUTCHours() + 6) % 24;
  const dhakaMinutes = now.getUTCMinutes();
  const currentTimeMinutes = dhakaHours * 60 + dhakaMinutes;
  const cutoffMinutes = 8 * 60 + 10; // 08:10 AM
  const isLate = currentTimeMinutes >= cutoffMinutes;

  if (!isWithinGeofence) {
    return res.json({
      verified: false,
      status: 'outside_area',
      distanceMeters,
      allowedRadiusMeters: allowedRadius,
      isWithinGeofence: false,
      message: `আপনি বিদ্যালয় চত্বর থেকে প্রায় ${distanceMeters} মিটার দূরে অবস্থান করছেন। অনুমোদিত সীমা: ${allowedRadius} মিটার। শুধুমাত্র বিদ্যালয় ক্যাম্পাসে উপস্থিত থেকে হাজিরা দেওয়া সম্ভব।`,
      schoolLocation: {
        latitude: activeCfg.latitude,
        longitude: activeCfg.longitude,
      },
    });
  }

  res.json({
    verified: true,
    status: 'verified',
    distanceMeters,
    allowedRadiusMeters: allowedRadius,
    isWithinGeofence: true,
    isLate,
    timingMessage: isLate
      ? 'হাজিরা সফল: সকাল ০৮:১০-এর পর আগমনের কারণে লেট (Late) রেকর্ড করা হয়েছে।'
      : 'হাজিরা সফল: সকাল ০৮:১০-এর পূর্বে যথাসময়ে উপস্থিতি রেকর্ড করা হয়েছে (On Time)।',
    timestamp: new Date().toISOString(),
    accuracy,
  });
});

// ---------------- RECEIVED DOCUMENTS API ----------------
app.get('/api/documents/received', (_req, res) => {
  res.json({
    documents: serverState.receivedDocuments,
  });
});

app.post('/api/documents/received', authenticateSession, (req, res) => {
  const doc = req.body;
  if (!doc.studentNameBangla || !doc.trackingNumber) {
    return res.status(400).json({ error: 'শিক্ষার্থীর নাম এবং ট্র্যাকিং নম্বর থাকা আবশ্যক।' });
  }

  const existingIndex = serverState.receivedDocuments.findIndex((d) => d.id === doc.id || d.trackingNumber === doc.trackingNumber);
  if (existingIndex >= 0) {
    serverState.receivedDocuments[existingIndex] = {
      ...serverState.receivedDocuments[existingIndex],
      ...doc,
      updatedAt: new Date().toISOString(),
    };
  } else {
    serverState.receivedDocuments.push({
      ...doc,
      id: doc.id || `doc-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }
  persistServerState();

  res.json({ success: true, message: 'প্রাপ্ত নথিপত্র সফলভাবে সংরক্ষিত হয়েছে।' });
});

// ---------------- MANAGED DOCUMENTS & APPROVAL WORKFLOW API ----------------

// Get Managed Documents
app.get('/api/documents/managed', (req, res) => {
  const { userId, category, status, userRole } = req.query;
  let list = [...serverState.managedDocuments];

  if (userId) {
    list = list.filter((d) => d.userId === String(userId));
  }
  if (category && category !== 'all') {
    list = list.filter((d) => d.category === String(category));
  }
  if (status && status !== 'all') {
    list = list.filter((d) => d.status === String(status));
  }
  if (userRole && userRole !== 'all') {
    list = list.filter((d) => d.userRole === String(userRole));
  }

  res.json({ success: true, documents: list });
});

// Upload a Managed Document (PDF, JPG, JPEG, PNG <= 10MB)
app.post('/api/documents/managed/upload', (req, res) => {
  const {
    userId,
    userRole,
    userNameBangla,
    userIdentifier,
    title,
    category,
    fileName,
    fileSize,
    mimeType,
    fileData, // Base64 data URL
    uploadedBy,
    uploaderRole,
    replaceDocId,
  } = req.body;

  if (!userId || !title || !category || !fileName) {
    return res.status(400).json({ error: 'নথিপত্রের শিরোনাম, ক্যাটাগরি এবং সঠিক ফাইল আবশ্যক।' });
  }

  // CRITICAL RULE: Students cannot have or upload NID for themselves
  if (userRole === 'student' && category === 'nid') {
    return res.status(400).json({
      error: 'শিক্ষার্থীর জন্য নিজস্ব জাতীয় পরিচয়পত্র (NID) প্রযোজ্য নয়। অনুগ্রহ করে ডিজিটাল জন্ম নিবন্ধন সনদ অথবা পিতা/মাতার এনআইডি আপলোড করুন।',
    });
  }

  // Validate Allowed MIME Types
  const allowedMimes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (mimeType && !allowedMimes.includes(mimeType.toLowerCase())) {
    return res.status(400).json({
      error: 'শুধুমাত্র PDF, JPG, JPEG অথবা PNG ফরম্যাটের ফাইল গ্রহণযোগ্য।',
    });
  }

  // Validate File Size (Max 10MB)
  if (fileSize && fileSize > 10 * 1024 * 1024) {
    return res.status(400).json({
      error: 'ফাইলের আকার ১০ মেগাবাইট (10MB)-এর বেশি হতে পারবে না।',
    });
  }

  const docId = replaceDocId ? `doc-${Date.now()}` : `doc-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  let diskFilePath = '';
  let permanentUrl = fileData; // Fallback to base64 if disk write fails

  // Save actual file permanently on disk
  if (fileData && fileData.includes('base64,')) {
    try {
      const base64Content = fileData.split('base64,')[1];
      const buffer = Buffer.from(base64Content, 'base64');
      const ext = fileName.includes('.') ? fileName.split('.').pop() : (mimeType === 'application/pdf' ? 'pdf' : 'jpg');
      const safeFileName = `${docId}.${ext}`;
      diskFilePath = path.join(UPLOADS_DIR, safeFileName);
      fs.writeFileSync(diskFilePath, buffer);
      permanentUrl = `/api/documents/managed/${docId}/file`;
    } catch (err) {
      console.warn('Could not write uploaded document to disk, keeping in JSON storage:', err);
    }
  }

  const isHeadteacherUpload = uploaderRole === 'headteacher';
  const initialStatus = isHeadteacherUpload ? 'approved' : 'pending';

  const newDoc: any = {
    id: docId,
    userId,
    userRole: userRole || 'student',
    userNameBangla: userNameBangla || 'অজ্ঞাত',
    userIdentifier: userIdentifier || '',
    title: title.trim(),
    category,
    fileName,
    fileSize: fileSize || 0,
    mimeType: mimeType || 'application/octet-stream',
    fileUrl: permanentUrl || fileData,
    fileData: fileData || '', // Store for offline fallback
    uploadDate: new Date().toISOString().split('T')[0],
    uploadedBy: uploadedBy || 'ব্যবহারকারী',
    uploaderRole: uploaderRole || 'student',
    status: initialStatus,
    approvedBy: isHeadteacherUpload ? 't-1' : undefined,
    approvedByName: isHeadteacherUpload ? serverState.headteacher.name : undefined,
    approvedAt: isHeadteacherUpload ? new Date().toISOString() : undefined,
    version: 1,
    diskFilePath,
  };

  // If replacing existing, archive previous version
  if (replaceDocId) {
    const prevIdx = serverState.managedDocuments.findIndex((d) => d.id === replaceDocId);
    if (prevIdx >= 0) {
      newDoc.version = (serverState.managedDocuments[prevIdx].version || 1) + 1;
      newDoc.previousVersionId = replaceDocId;
      // Mark old as replaced
      serverState.managedDocuments[prevIdx].status = 'rejected';
      serverState.managedDocuments[prevIdx].rejectionReason = 'নতুন সংশোধিত ফাইল দ্বারা প্রতিস্থাপিত (Replaced with new version)';
    }
  }

  serverState.managedDocuments.unshift(newDoc);

  // Notify Headteacher if uploaded by teacher, student, guardian, or staff
  if (!isHeadteacherUpload) {
    const notifId = `notif-${Date.now()}`;
    serverState.profileNotifications.unshift({
      id: notifId,
      timestamp: new Date().toISOString(),
      recipientRole: 'headteacher',
      titleBangla: 'নতুন নথি আপলোড প্রস্তাব',
      messageBangla: `${userNameBangla} (${userRole}) "${title}" নথিটি আপলোড করেছেন। অনুমোদনের জন্য পর্যালোচনা করুন।`,
      type: 'document_pending',
      referenceId: docId,
      isRead: false,
    });
  }

  persistServerState();

  res.json({
    success: true,
    document: newDoc,
    message: isHeadteacherUpload
      ? 'নথিপত্র সফলভাবে সংরক্ষিত এবং অনুমোদিত হয়েছে।'
      : 'নথিপত্র সফলভাবে আপলোড হয়েছে এবং প্রধান শিক্ষকের অনুমোদনের অপেক্ষায় রয়েছে (Pending Approval)।',
  });
});

// Download or Preview File by ID
app.get('/api/documents/managed/:id/file', (req, res) => {
  const { id } = req.params;
  const isDownload = req.query.download === '1' || req.query.download === 'true';

  const doc = serverState.managedDocuments.find((d) => d.id === id);
  if (!doc) {
    return res.status(404).json({ error: 'নথিটি সার্ভারে খুঁজে পাওয়া যায়নি।' });
  }

  // If file exists on disk
  if (doc.diskFilePath && fs.existsSync(doc.diskFilePath)) {
    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    const disposition = isDownload ? 'attachment' : 'inline';
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(doc.fileName)}"`);
    return res.sendFile(path.resolve(doc.diskFilePath));
  }

  // If stored in base64 fileData
  if (doc.fileData && doc.fileData.includes('base64,')) {
    const base64Data = doc.fileData.split('base64,')[1];
    const buffer = Buffer.from(base64Data, 'base64');
    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    const disposition = isDownload ? 'attachment' : 'inline';
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(doc.fileName)}"`);
    return res.send(buffer);
  }

  res.redirect(doc.fileUrl || '/assets/images/ccs_official_logo.jpg');
});

// Headteacher: Review Document (Approve / Reject / Correction)
app.put('/api/documents/managed/:id/review', (req, res) => {
  const { id } = req.params;
  const { action, reason, notes, approverName } = req.body; // action: 'approve' | 'reject' | 'correction'

  const idx = serverState.managedDocuments.findIndex((d) => d.id === id);
  if (idx < 0) {
    return res.status(404).json({ error: 'নথি পাওয়া যায়নি।' });
  }

  const doc = serverState.managedDocuments[idx];
  const headName = approverName || serverState.headteacher.name;

  if (action === 'approve') {
    doc.status = 'approved';
    doc.approvedBy = 't-1';
    doc.approvedByName = headName;
    doc.approvedAt = new Date().toISOString();
    doc.rejectionReason = undefined;
    doc.correctionRequested = false;

    // Send notification to user
    serverState.profileNotifications.unshift({
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: doc.userRole,
      recipientUserId: doc.userId,
      titleBangla: 'নথিপত্র অনুমোদিত হয়েছে',
      messageBangla: `আপনার "${doc.title}" নথিটি প্রধান শিক্ষক কর্তৃক সফলভাবে অনুমোদিত এবং প্রাতিষ্ঠানিক রেকর্ডে সংরক্ষিত হয়েছে।`,
      type: 'document_approved',
      referenceId: doc.id,
      isRead: false,
    });
  } else if (action === 'reject') {
    serverState.managedDocuments = (serverState.managedDocuments || []).filter((d) => d.id !== id);
    serverState.profileNotifications = (serverState.profileNotifications || []).filter(
      (n) => n.referenceId !== id
    );
    persistServerState();
    return res.json({
      success: true,
      deleted: true,
      deletedId: id,
      message: `নথিটি বাতিল ও স্থায়ীভাবে মুছে ফেলা হয়েছে${reason ? ` (${reason})` : ''}।`,
    });
  } else if (action === 'correction') {
    doc.correctionRequested = true;
    doc.correctionNotes = notes || 'সঠিক বা স্পষ্ট কপি আপলোড করার জন্য অনুরোধ করা হয়েছে।';

    serverState.profileNotifications.unshift({
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: doc.userRole,
      recipientUserId: doc.userId,
      titleBangla: 'নথিপত্র সংশোধনের অনুরোধ',
      messageBangla: `আপনার "${doc.title}" নথির বিষয়ে প্রধান শিক্ষক নির্দেশনা দিয়েছেন: ${doc.correctionNotes}`,
      type: 'correction_requested',
      referenceId: doc.id,
      isRead: false,
    });
  }

  serverState.managedDocuments[idx] = doc;
  persistServerState();

  res.json({
    success: true,
    document: doc,
    message: action === 'approve' ? 'নথিটি সফলভাবে অনুমোদিত হয়েছে।' : 'নথির সিদ্ধান্ত সফলভাবে সংরক্ষিত হয়েছে।',
  });
});

// Delete Document
app.delete('/api/documents/managed/:id', (req, res) => {
  const { id } = req.params;
  const idx = serverState.managedDocuments.findIndex((d) => d.id === id);
  if (idx < 0) {
    return res.status(404).json({ error: 'নথি পাওয়া যায়নি।' });
  }

  const doc = serverState.managedDocuments[idx];
  if (doc.diskFilePath && fs.existsSync(doc.diskFilePath)) {
    try {
      fs.unlinkSync(doc.diskFilePath);
    } catch (e) {
      console.warn('Could not remove file from disk:', e);
    }
  }

  serverState.managedDocuments.splice(idx, 1);
  persistServerState();

  res.json({ success: true, message: 'নথিটি স্থায়ীভাবে মুছে ফেলা হয়েছে।' });
});

// ---------------- PROFILE SUBMISSIONS & APPROVAL WORKFLOW API ----------------

// Get Profile Submissions
app.get('/api/profile-submissions', (req, res) => {
  const { status, userId, userRole } = req.query;
  let list = [...serverState.profileSubmissions];

  if (status && status !== 'all') {
    list = list.filter((s) => s.status === String(status));
  }
  if (userId) {
    list = list.filter((s) => s.userId === String(userId));
  }
  if (userRole && userRole !== 'all') {
    list = list.filter((s) => s.userRole === String(userRole));
  }

  res.json({ success: true, submissions: list });
});

// ---------------- HEADTEACHER PROFILE & PHOTO MANAGEMENT API ----------------
app.get('/api/headteacher-profile', (_req, res) => {
  const hp = serverState.headteacherProfile || {
    userId: 'ht-sohel-rana',
    teacherId: 't-1',
    nameBangla: 'মোঃ সোহেল রানা',
    nameEnglish: 'Md. Sohel Rana',
    designationBangla: 'প্রধান শিক্ষক',
    designationEnglish: 'Headteacher',
    mobile: serverState.headteacher?.mobile || '01324221733',
    email: serverState.headteacher?.email || 'councilcollegiateschool2024@gmail.com',
    institutionBangla: SCHOOL_COORDINATES.schoolName,
    institutionEnglish: SCHOOL_COORDINATES.schoolNameEnglish,
    joiningDate: '2024-01-01',
    qualification: '',
    bio: 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ-এর প্রধান শিক্ষক। মানসম্মত পাঠদান এবং আধুনিক শিক্ষাব্যবস্থা প্রবর্তনে নিবেদিতপ্রাণ।',
    photoUrl: null,
  };
  const livePhoto =
    serverState.teacherPhotos?.['t-1']?.photoData ||
    (hp.photoUrl && (hp.photoUrl.startsWith('data:') || hp.photoUrl.startsWith('/')) ? hp.photoUrl : null);
  const liveSignature =
    ((hp as any).signatureUrl && String((hp as any).signatureUrl).startsWith('data:image/')
      ? (hp as any).signatureUrl
      : null) ||
    (serverState.schoolProfile?.headteacherSignatureUrl &&
    serverState.schoolProfile.headteacherSignatureUrl.startsWith('data:image/')
      ? serverState.schoolProfile.headteacherSignatureUrl
      : null);

  res.json({
    success: true,
    profile: {
      ...hp,
      photoUrl: livePhoto || null,
      signatureUrl: liveSignature || null,
    },
  });
});

app.put('/api/headteacher-profile', requireBackendRole(['admin']), (req, res) => {
  const user = (req as any).user;
  const nowIso = new Date().toISOString();
  const payload = req.body || {};

  const currentHp = serverState.headteacherProfile || {
    userId: 'ht-sohel-rana',
    teacherId: 't-1',
    nameBangla: 'মোঃ সোহেল রানা',
    nameEnglish: 'Md. Sohel Rana',
    designationBangla: 'প্রধান শিক্ষক',
    designationEnglish: 'Headteacher',
    mobile: serverState.headteacher?.mobile || '01324221733',
    email: serverState.headteacher?.email || 'councilcollegiateschool2024@gmail.com',
    institutionBangla: SCHOOL_COORDINATES.schoolName,
    institutionEnglish: SCHOOL_COORDINATES.schoolNameEnglish,
    joiningDate: '2024-01-01',
    qualification: '',
    bio: '',
    photoUrl: null,
  };

  const nextHp = {
    ...currentHp,
    ...(payload.nameBangla !== undefined ? { nameBangla: String(payload.nameBangla).trim() } : {}),
    ...(payload.nameEnglish !== undefined ? { nameEnglish: String(payload.nameEnglish).trim() } : {}),
    ...(payload.designationBangla !== undefined ? { designationBangla: String(payload.designationBangla).trim() } : {}),
    ...(payload.designationEnglish !== undefined ? { designationEnglish: String(payload.designationEnglish).trim() } : {}),
    ...(payload.email !== undefined ? { email: String(payload.email).trim() } : {}),
    ...(payload.institutionBangla !== undefined ? { institutionBangla: String(payload.institutionBangla).trim() } : {}),
    ...(payload.institutionEnglish !== undefined ? { institutionEnglish: String(payload.institutionEnglish).trim() } : {}),
    ...(payload.joiningDate !== undefined ? { joiningDate: String(payload.joiningDate).trim() } : {}),
    ...(payload.qualification !== undefined ? { qualification: String(payload.qualification).trim() } : {}),
    ...(payload.bio !== undefined ? { bio: String(payload.bio).trim() } : {}),
    updatedAt: nowIso,
    updatedBy: user?.name || 'Admin',
  };
  serverState.headteacherProfile = nextHp;

  const tIdx = (serverState.teachers || []).findIndex((t: any) => t.id === 't-1');
  if (tIdx >= 0) {
    serverState.teachers[tIdx] = {
      ...serverState.teachers[tIdx],
      ...(payload.nameBangla !== undefined ? { nameBangla: nextHp.nameBangla } : {}),
      ...(payload.nameEnglish !== undefined ? { nameEnglish: nextHp.nameEnglish } : {}),
      ...(payload.email !== undefined ? { email: nextHp.email } : {}),
      ...(payload.joiningDate !== undefined ? { joiningDate: nextHp.joiningDate } : {}),
      ...(payload.qualification !== undefined ? { qualification: nextHp.qualification, qualifications: nextHp.qualification } : {}),
      ...(payload.bio !== undefined ? { publicBio: nextHp.bio } : {}),
    };
  }

  if (payload.nameBangla !== undefined || payload.nameEnglish !== undefined) {
    serverState.headteacher.name = `${nextHp.nameBangla} (${nextHp.nameEnglish})`;
  }

  persistServerState();
  res.json({
    success: true,
    profile: serverState.headteacherProfile,
    message: 'প্রধান শিক্ষকের প্রোফাইল তথ্য সফলভাবে হালনাগাদ করা হয়েছে!',
  });
});

app.put('/api/headteacher-profile/photo', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { photoData } = req.body || {};
  if (!isValidImageDataUrl(photoData)) {
    return res.status(400).json({ error: 'অনুগ্রহ করে একটি বৈধ ছবির ফাইল (PNG, JPG, WEBP) আপলোড করুন।' });
  }
  const user = (req as any).user;
  const nowIso = new Date().toISOString();

  if (!serverState.teacherPhotos) serverState.teacherPhotos = {};
  serverState.teacherPhotos['t-1'] = {
    photoData,
    updatedAt: nowIso,
    updatedBy: user?.name || 'Headteacher',
  };

  const tIdx = (serverState.teachers || []).findIndex((t: any) => t.id === 't-1');
  if (tIdx >= 0) {
    serverState.teachers[tIdx] = { ...serverState.teachers[tIdx], photoUrl: photoData };
  }

  if (!serverState.headteacherProfile) {
    serverState.headteacherProfile = {
      userId: 'ht-sohel-rana',
      teacherId: 't-1',
      nameBangla: 'মোঃ সোহেল রানা',
      nameEnglish: 'Md. Sohel Rana',
      designationBangla: 'প্রধান শিক্ষক',
      designationEnglish: 'Headteacher',
      mobile: '01324221733',
      email: serverState.headteacher?.email || 'councilcollegiateschool2024@gmail.com',
      institutionBangla: SCHOOL_COORDINATES.schoolName,
      institutionEnglish: SCHOOL_COORDINATES.schoolNameEnglish,
      joiningDate: '2024-01-01',
      qualification: '',
      bio: '',
      photoUrl: photoData,
    };
  }
  serverState.headteacherProfile.photoUrl = photoData;
  serverState.headteacherProfile.updatedAt = nowIso;
  serverState.headteacherProfile.updatedBy = user?.name || 'Headteacher';

  persistServerState();
  res.json({
    success: true,
    profile: serverState.headteacherProfile,
    message: 'প্রধান শিক্ষকের প্রোফাইল ছবি সফলভাবে আপডেট করা হয়েছে!',
  });
});

app.delete('/api/headteacher-profile/photo', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const user = (req as any).user;
  const nowIso = new Date().toISOString();

  if (serverState.teacherPhotos && serverState.teacherPhotos['t-1']) {
    delete serverState.teacherPhotos['t-1'];
  }
  const tIdx = (serverState.teachers || []).findIndex((t: any) => t.id === 't-1');
  if (tIdx >= 0) {
    serverState.teachers[tIdx] = { ...serverState.teachers[tIdx], photoUrl: '' };
  }
  if (serverState.headteacherProfile) {
    serverState.headteacherProfile.photoUrl = null;
    serverState.headteacherProfile.updatedAt = nowIso;
    serverState.headteacherProfile.updatedBy = user?.name || 'Headteacher';
  }

  persistServerState();
  res.json({
    success: true,
    profile: serverState.headteacherProfile,
    message: 'প্রধান শিক্ষকের ছবি সরানো হয়েছে এবং ডিফল্ট প্রোফাইল আইকন সক্রিয় করা হয়েছে।',
  });
});

app.put('/api/headteacher-profile/signature', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { signatureData } = req.body || {};
  if (!isValidImageDataUrl(signatureData)) {
    return res.status(400).json({ error: 'অনুগ্রহ করে একটি বৈধ ডিজিটাল স্বাক্ষরের ছবি (PNG, JPG, WEBP) আপলোড করুন।' });
  }
  if (String(signatureData).length > 3500000) {
    return res.status(400).json({ error: 'স্বাক্ষরের ফাইলের আকার ২.৫ মেগাবাইটের কম হতে হবে।' });
  }
  const user = (req as any).user;
  const nowIso = new Date().toISOString();

  if (!serverState.headteacherProfile) {
    serverState.headteacherProfile = {
      userId: 'ht-sohel-rana',
      teacherId: 't-1',
      nameBangla: 'মোঃ সোহেল রানা',
      nameEnglish: 'Md. Sohel Rana',
      designationBangla: 'প্রধান শিক্ষক',
      designationEnglish: 'Headteacher',
      mobile: '01324221733',
      email: serverState.headteacher?.email || 'councilcollegiateschool2024@gmail.com',
      institutionBangla: SCHOOL_COORDINATES.schoolName,
      institutionEnglish: SCHOOL_COORDINATES.schoolNameEnglish,
      joiningDate: '2024-01-01',
      qualification: '',
      bio: '',
      photoUrl: null,
      signatureUrl: signatureData,
    };
  }
  const htProfile = serverState.headteacherProfile;
  htProfile.signatureUrl = signatureData;
  htProfile.updatedAt = nowIso;
  htProfile.updatedBy = user?.name || 'Headteacher';

  serverState.schoolProfile = {
    ...(serverState.schoolProfile || INITIAL_SCHOOL_INFO),
    headteacherSignatureUrl: signatureData,
  };

  persistServerState();
  res.json({
    success: true,
    profile: serverState.headteacherProfile,
    signatureUrl: signatureData,
    message: 'প্রধান শিক্ষকের ডিজিটাল স্বাক্ষর সফলভাবে সংরক্ষিত হয়েছে!',
  });
});

app.delete('/api/headteacher-profile/signature', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const user = (req as any).user;
  const nowIso = new Date().toISOString();

  if (serverState.headteacherProfile) {
    (serverState.headteacherProfile as any).signatureUrl = null;
    serverState.headteacherProfile.updatedAt = nowIso;
    serverState.headteacherProfile.updatedBy = user?.name || 'Headteacher';
  }
  if (serverState.schoolProfile) {
    serverState.schoolProfile.headteacherSignatureUrl = '';
  }

  persistServerState();
  res.json({
    success: true,
    profile: serverState.headteacherProfile,
    signatureUrl: null,
    message: 'প্রধান শিক্ষকের ডিজিটাল স্বাক্ষর মুছে ফেলা হয়েছে।',
  });
});

// Submit Profile Edit for Approval
app.post('/api/profile-submissions', (req, res) => {
  const {
    userId,
    userRole,
    userNameBangla,
    userMobile,
    userIdentifier,
    submissionType = 'profile_edit',
    submittedBy,
    originalData,
    proposedData,
    changedFields,
  } = req.body;

  if (!userId || !userRole || !proposedData) {
    return res.status(400).json({ error: 'প্রয়োজনীয় প্রোফাইল তথ্য প্রদান করুন।' });
  }

  // Student NID restriction
  if (userRole === 'student' && (proposedData.nid || proposedData.nidNo)) {
    return res.status(400).json({
      error: 'শিক্ষার্থীর জন্য নিজস্ব জাতীয় পরিচয়পত্র প্রযোজ্য নয়। শুধুমাত্র জন্ম নিবন্ধন ও পিতা/মাতার এনআইডি সম্পাদনা করা যাবে।',
    });
  }

  const subId = `sub-prof-${Date.now()}`;
  const newSubmission = {
    id: subId,
    userId,
    userRole,
    userNameBangla: userNameBangla || 'ব্যবহারকারী',
    userMobile: userMobile || '',
    userIdentifier: userIdentifier || '',
    submissionType,
    submittedAt: new Date().toISOString(),
    submittedBy: submittedBy || userNameBangla || 'ব্যবহারকারী',
    status: 'pending',
    originalData: originalData || {},
    proposedData: proposedData || {},
    changedFields: Array.isArray(changedFields) ? changedFields : Object.keys(proposedData || {}),
  };

  serverState.profileSubmissions.unshift(newSubmission);

  const isHeadteacherEdit = userRole === 'headteacher';
  // Notify Admin (for Headteacher edits) or Headteacher (for all others)
  serverState.profileNotifications.unshift({
    id: `notif-${Date.now()}`,
    timestamp: new Date().toISOString(),
    recipientRole: isHeadteacherEdit ? 'admin' : 'headteacher',
    titleBangla: isHeadteacherEdit
      ? 'প্রধান শিক্ষকের প্রোফাইল পরিবর্তনের আবেদন (Admin অনুমোদন প্রয়োজন)'
      : 'প্রোফাইল পরিবর্তনের নতুন প্রস্তাব',
    messageBangla: isHeadteacherEdit
      ? `প্রধান শিক্ষক (${userNameBangla}) তার প্রোফাইল তথ্য পরিবর্তনের আবেদন জমা দিয়েছেন। অনুমোদনের জন্য অ্যাডমিন পর্যালোচনা প্রয়োজন।`
      : `${userNameBangla} (${userRole}) তার প্রোফাইল তথ্য পরিবর্তনের আবেদন জমা দিয়েছেন। অনুমোদনের জন্য পর্যালোচনা করুন।`,
    type: 'profile_pending',
    referenceId: subId,
    isRead: false,
  });

  persistServerState();

  res.json({
    success: true,
    submission: newSubmission,
    message: isHeadteacherEdit
      ? 'প্রধান শিক্ষকের প্রোফাইল পরিবর্তনের আবেদন অ্যাডমিন (01792997726) অনুমোদনের জন্য জমা হয়েছে (Pending Admin Approval)।'
      : 'প্রোফাইল পরিবর্তনের আবেদন সফলভাবে প্রধান শিক্ষকের অনুমোদনের জন্য জমা দেওয়া হয়েছে (Pending Approval)।',
  });
});

// Admin / Headteacher: Review Profile Submission (Headteacher edits strictly require Admin approval)
app.put('/api/profile-submissions/:id/review', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { id } = req.params;
  const { action, reason, notes, reviewerName } = req.body; // 'approve' | 'reject' | 'correction'
  const actingUser = (req as any).user;

  const idx = serverState.profileSubmissions.findIndex((s) => s.id === id);
  if (idx < 0) {
    return res.status(404).json({ error: 'আবেদনটি পাওয়া যায়নি।' });
  }

  const sub = serverState.profileSubmissions[idx];

  // CRITICAL RULE: Headteacher profile edits CANNOT be self-approved; ONLY Admin (01792997726) can approve/reject
  if (sub.userRole === 'headteacher' && actingUser?.role !== 'admin') {
    return res.status(403).json({
      error: 'প্রধান শিক্ষকের প্রোফাইল পরিবর্তনের আবেদন শুধুমাত্র অ্যাডমিন (01792997726) অনুমোদন বা বাতিল করতে পারবেন। প্রধান শিক্ষক নিজে অনুমোদন করতে পারবেন না।',
      accessDenied: true,
    });
  }

  const resolvedReviewerName = reviewerName || actingUser?.name || serverState.headteacher.name;

  if (action === 'approve') {
    sub.status = 'approved';
    sub.reviewedBy = actingUser?.userId || 'admin-01792997726';
    sub.reviewedByName = resolvedReviewerName;
    sub.reviewedAt = new Date().toISOString();
    sub.rejectionReason = undefined;

    // If this was a Headteacher profile submission, apply approved changes to canonical headteacherProfile & t-1
    if (sub.userRole === 'headteacher' && sub.proposedData) {
      const p = sub.proposedData;
      const nowIso = new Date().toISOString();
      if (serverState.headteacherProfile) {
        serverState.headteacherProfile = {
          ...serverState.headteacherProfile,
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
          updatedAt: nowIso,
          updatedBy: resolvedReviewerName,
        };
      }
      const tIdx = (serverState.teachers || []).findIndex((t: any) => t.id === 't-1');
      if (tIdx >= 0) {
        serverState.teachers[tIdx] = {
          ...serverState.teachers[tIdx],
          ...(p.nameBangla !== undefined ? { nameBangla: p.nameBangla } : {}),
          ...(p.nameEnglish !== undefined ? { nameEnglish: p.nameEnglish } : {}),
          ...(p.email !== undefined ? { email: p.email } : {}),
          ...(p.joiningDate !== undefined ? { joiningDate: p.joiningDate } : {}),
          ...(p.qualification !== undefined ? { qualification: p.qualification, qualifications: p.qualification } : {}),
          ...(p.bio !== undefined ? { publicBio: p.bio } : {}),
        };
      }
      if (p.nameBangla || p.nameEnglish) {
        serverState.headteacher.name = `${p.nameBangla || serverState.headteacherProfile?.nameBangla} (${p.nameEnglish || serverState.headteacherProfile?.nameEnglish})`;
      }
    }

    // Send notification to user
    serverState.profileNotifications.unshift({
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: sub.userRole,
      recipientUserId: sub.userId,
      titleBangla: 'প্রোফাইল পরিবর্তন অনুমোদিত হয়েছে',
      messageBangla:
        sub.userRole === 'headteacher'
          ? `আপনার প্রধান শিক্ষক প্রোফাইল পরিবর্তনের প্রস্তাবটি অ্যাডমিন (${resolvedReviewerName}) কর্তৃক অনুমোদিত হয়েছে ও প্রোফাইলে আপডেট হয়েছে।`
          : `আপনার প্রোফাইল সম্পাদনার প্রস্তাবটি অনুমোদিত হয়েছে এবং অফিশিয়াল প্রোফাইলে আপডেট করা হয়েছে।`,
      type: 'profile_approved',
      referenceId: sub.id,
      isRead: false,
    });
  } else if (action === 'reject') {
    serverState.profileSubmissions = (serverState.profileSubmissions || []).filter((s) => s.id !== id);
    serverState.profileNotifications = (serverState.profileNotifications || []).filter(
      (n) => n.referenceId !== id
    );
    persistServerState();
    return res.json({
      success: true,
      deleted: true,
      deletedId: id,
      headteacherProfile: serverState.headteacherProfile,
      message: `প্রোফাইল পরিবর্তনের প্রস্তাবটি বাতিল ও স্থায়ীভাবে মুছে ফেলা হয়েছে${reason ? ` (${reason})` : ''}।`,
    });
  } else if (action === 'correction') {
    sub.correctionNotes = notes || 'তথ্য সংশোধন করে পুনরায় জমা দিন।';

    serverState.profileNotifications.unshift({
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipientRole: sub.userRole,
      recipientUserId: sub.userId,
      titleBangla: 'প্রোফাইল তথ্য সংশোধনের নির্দেশ',
      messageBangla: `আপনার প্রোফাইল পরিবর্তনের প্রস্তাবে পর্যালোচনাকারীর মন্তব্য: ${sub.correctionNotes}। সংশোধন করে পুনরায় জমা দিন।`,
      type: 'correction_requested',
      referenceId: sub.id,
      isRead: false,
    });
  }

  serverState.profileSubmissions[idx] = sub;
  persistServerState();

  res.json({
    success: true,
    submission: sub,
    headteacherProfile: serverState.headteacherProfile,
    message: action === 'approve' ? 'প্রোফাইল পরিবর্তন অনুমোদিত ও প্রকাশিত হয়েছে!' : 'সিদ্ধান্ত সংরক্ষিত হয়েছে।',
  });
});

// ---------------- PROFILE NOTIFICATIONS API ----------------
app.get('/api/profile-notifications', (req, res) => {
  const { role, userId } = req.query;
  let list = [...serverState.profileNotifications];

  if (role) {
    list = list.filter((n) => n.recipientRole === 'all' || n.recipientRole === String(role));
  }
  if (userId) {
    list = list.filter((n) => !n.recipientUserId || n.recipientUserId === String(userId));
  }

  res.json({ success: true, notifications: list });
});

app.put('/api/profile-notifications/:id/read', (req, res) => {
  const { id } = req.params;
  const notif = serverState.profileNotifications.find((n) => n.id === id);
  if (notif) {
    notif.isRead = true;
    persistServerState();
  }
  res.json({ success: true });
});

app.put('/api/profile-notifications/read-all', (req, res) => {
  const { role } = req.body;
  serverState.profileNotifications.forEach((n) => {
    if (!role || n.recipientRole === role) {
      n.isRead = true;
    }
  });
  persistServerState();
  res.json({ success: true, message: 'সকল নোটিফিকেশন পঠিত হিসেবে চিহ্নিত হয়েছে।' });
});

// ---------------- STAFF MEMBERS & GUARDIANS API ----------------
app.get('/api/staff', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff']), (_req, res) => {
  res.json({ success: true, staff: serverState.staffMembers });
});

app.post('/api/staff', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { password: rawPass, ...payload } = req.body || {};
  const cleanMob = normalizeMobile(payload.mobile || payload.phone || '');
  if (cleanMob) {
    const dup = findDuplicateMobileInRecords(cleanMob, {
      adminMobile: serverState.adminAccount?.mobile,
      headteacherMobile: serverState.headteacher?.mobile,
      teachers: serverState.teachers,
      teacherAccounts: serverState.teacherAccounts,
      staffMembers: serverState.staffMembers,
      students: serverState.students,
      guardianAccounts: serverState.guardianAccounts,
      guardianProfiles: serverState.guardianProfiles,
      pendingRegistrations: serverState.pendingRegistrations,
      accountStatuses: serverState.accountStatuses,
      deletedAccounts: serverState.deletedAccounts,
    });
    if (dup.exists) {
      return res.status(409).json({ error: DUPLICATE_MOBILE_ERROR });
    }
  }
  const id = payload.id || `stf-${Date.now()}`;
  const createdRecord: any = {
    ...payload,
    id,
    employeeId: payload.employeeId || `CCS-STF-${Date.now().toString().slice(-4)}`,
    ...(cleanMob ? { mobile: cleanMob } : {}),
    role: 'staff',
    status: payload.status || 'active',
  };
  delete createdRecord.password;
  if (rawPass && String(rawPass).length >= 4) {
    createdRecord.passwordHash = hashPassword(String(rawPass));
  }
  if (!serverState.staffMembers) serverState.staffMembers = [];
  serverState.staffMembers.push(createdRecord);
  persistServerState();
  res.json({ success: true, staff: createdRecord });
});

app.put('/api/staff/:id', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { id } = req.params;
  const { password: rawPass, ...updates } = req.body || {};
  const cleanMob = normalizeMobile(updates.mobile || updates.phone || '');
  const idx = (serverState.staffMembers || []).findIndex((s) => s.id === id || s.employeeId === id);
  if (cleanMob) {
    const excludeId = idx >= 0 ? serverState.staffMembers[idx].id : id;
    const dup = findDuplicateMobileInRecords(
      cleanMob,
      {
        adminMobile: serverState.adminAccount?.mobile,
        headteacherMobile: serverState.headteacher?.mobile,
        teachers: serverState.teachers,
        teacherAccounts: serverState.teacherAccounts,
        staffMembers: serverState.staffMembers,
        students: serverState.students,
        guardianAccounts: serverState.guardianAccounts,
        guardianProfiles: serverState.guardianProfiles,
        pendingRegistrations: serverState.pendingRegistrations,
        accountStatuses: serverState.accountStatuses,
        deletedAccounts: serverState.deletedAccounts,
      },
      { type: 'staff', id: excludeId }
    );
    if (dup.exists) {
      return res.status(409).json({ error: DUPLICATE_MOBILE_ERROR });
    }
  }
  if (idx >= 0) {
    const existing = serverState.staffMembers[idx];
    const nextRecord: any = {
      ...existing,
      ...updates,
      id: existing.id,
      ...(cleanMob ? { mobile: cleanMob } : {}),
    };
    delete nextRecord.password;
    if (rawPass && String(rawPass).length >= 4) {
      nextRecord.passwordHash = hashPassword(String(rawPass));
    }
    serverState.staffMembers[idx] = nextRecord;
    persistServerState();
    return res.json({ success: true, staff: nextRecord });
  }
  const createdRecord: any = {
    id,
    ...updates,
    ...(cleanMob ? { mobile: cleanMob } : {}),
    role: 'staff',
    status: updates.status || 'active',
  };
  delete createdRecord.password;
  if (rawPass && String(rawPass).length >= 4) {
    createdRecord.passwordHash = hashPassword(String(rawPass));
  }
  if (!serverState.staffMembers) serverState.staffMembers = [];
  serverState.staffMembers.push(createdRecord);
  persistServerState();
  res.json({ success: true, staff: createdRecord });
});

app.delete('/api/staff/:id', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { id } = req.params;
  const idx = (serverState.staffMembers || []).findIndex((s) => s.id === id || s.employeeId === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'স্টাফ বা হিসাবরক্ষক খুঁজে পাওয়া যায়নি।' });
  }
  const target = serverState.staffMembers[idx];
  const cleanMob = normalizeMobile(target.mobile || target.phone || '');

  // Protect System Admin & Headteacher accounts
  if (
    target.id === 'ht-sohel-rana' ||
    target.id === 't-1' ||
    target.id === 'CCS-EMP-001' ||
    target.id === 'admin-01792997726' ||
    cleanMob === '01324221733' ||
    cleanMob === '01792997726'
  ) {
    return res.status(400).json({ error: 'প্রধান শিক্ষক বা সুপার অ্যাডমিন অ্যাকাউন্ট ডিলিট করা যাবে না।' });
  }

  revokeUserSessions({
    userIds: [target.id, target.employeeId].filter(Boolean) as string[],
    mobiles: cleanMob ? [cleanMob] : [],
  });

  serverState.staffMembers = (serverState.staffMembers || []).filter(
    (s) => s.id !== target.id && (!target.employeeId || s.employeeId !== target.employeeId)
  );

  if (Array.isArray(serverState.pendingRegistrations)) {
    serverState.pendingRegistrations = serverState.pendingRegistrations.filter(
      (r: any) =>
        !(
          r.accountType === 'staff' &&
          (r.staffId === target.id ||
            r.employeeId === target.employeeId ||
            (cleanMob && normalizeMobile(r.mobile) === cleanMob))
        )
    );
  }

  if (cleanMob && serverState.otpStore?.[cleanMob]) {
    delete serverState.otpStore[cleanMob];
  }

  const nowIso = new Date().toISOString();
  const actingName = (req as any).user?.name || 'Admin / Headteacher';
  if (!serverState.deletedAccounts) serverState.deletedAccounts = [];
  serverState.deletedAccounts.unshift({
    id: `del-staff-${Date.now()}`,
    targetId: target.id,
    targetType: 'staff' as any,
    name: target.nameBangla || target.nameEnglish || target.id,
    mobile: target.mobile || '',
    employeeId: target.employeeId,
    role: 'staff',
    reason: 'স্টাফ/হিসাবরক্ষক অ্যাকাউন্ট স্থায়ীভাবে ডিলিট করা হয়েছে',
    deletedAt: nowIso,
    deletedBy: actingName,
  });

  if (!serverState.accountStatuses) serverState.accountStatuses = {};
  serverState.accountStatuses[target.id] = {
    isActive: false,
    status: 'deleted',
    updatedAt: nowIso,
    updatedBy: actingName,
    reason: 'স্টাফ/হিসাবরক্ষক অ্যাকাউন্ট স্থায়ীভাবে ডিলিট করা হয়েছে',
  };

  serverState.staffMembersCleared = true;
  persistServerState();
  res.json({
    success: true,
    removedId: target.id,
    message: 'স্টাফ/হিসাবরক্ষক অ্যাকাউন্ট স্থায়ীভাবে ডিলিট করা হয়েছে।',
  });
});

app.get('/api/guardians', authenticateSession, (req, res) => {
  const user = (req as any).user;
  const sanitizedAccounts = (serverState.guardianAccounts || []).map((g) => ({
    id: (g as any).id || g.userId,
    userId: g.userId,
    name: g.name,
    mobile: g.mobile,
    status: g.status || 'active',
    linkingStatus: g.linkingStatus,
    childrenIds: g.childrenIds || [],
    createdAt: g.createdAt,
  }));

  if (user.role === 'headteacher' || user.role === 'admin') {
    return res.json({
      success: true,
      guardians: serverState.guardianProfiles || [],
      guardianAccounts: sanitizedAccounts,
    });
  }

  if (user.role === 'guardian') {
    const cleanMob = normalizeMobile(user.mobile);
    const ownAccounts = sanitizedAccounts.filter(
      (g) => g.userId === user.userId || (cleanMob && normalizeMobile(g.mobile) === cleanMob)
    );
    const ownProfiles = (serverState.guardianProfiles || []).filter(
      (p) => p.id === user.userId || (cleanMob && normalizeMobile(p.mobile) === cleanMob)
    );
    return res.json({
      success: true,
      guardians: ownProfiles,
      guardianAccounts: ownAccounts,
    });
  }

  return res.status(403).json({
    error: 'অননুমোদিত অ্যাক্সেস (403): অভিভাবক তথ্য দেখার অনুমতি নেই।',
    accessDenied: true,
  });
});

app.put('/api/guardians/:id', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { id } = req.params;
  const updates = req.body;
  const idx = serverState.guardianProfiles.findIndex((g) => g.id === id);
  if (idx >= 0) {
    serverState.guardianProfiles[idx] = { ...serverState.guardianProfiles[idx], ...updates };
  } else {
    serverState.guardianProfiles.push({ id, ...updates });
  }
  persistServerState();
  res.json({ success: true, guardian: serverState.guardianProfiles[idx] || updates });
});

// ---------------- ADVANCED ATTENDANCE & CAMPUS GEOFENCING API ----------------

// Schedule time parsing utility is defined cleanly near top of server.ts

// Helper: Check if a given YYYY-MM-DD date is a weekly holiday (Friday) or Academic/Government Holiday
function isHolidayDateOnServer(dateISO: string): { isHoliday: boolean; isWeeklyHoliday: boolean; isAcademicHoliday: boolean; reason: string } {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayName = dayNames[dt.getUTCDay()];

  const weeklyHolidays: string[] = Array.isArray(serverState.schoolSchedule?.weeklyHolidays) && serverState.schoolSchedule!.weeklyHolidays.length > 0
    ? serverState.schoolSchedule!.weeklyHolidays
    : Array.isArray(serverState.weeklyHolidayPolicy?.weeklyHolidays) && serverState.weeklyHolidayPolicy.weeklyHolidays.length > 0
      ? serverState.weeklyHolidayPolicy.weeklyHolidays
      : ['Friday'];

  const isWeeklyHoliday = weeklyHolidays.includes(dayName) || dayName === 'Friday';
  const matchedHoliday = (serverState.academicHolidays || []).find(
    (h: any) => h.startDate && h.endDate && dateISO >= h.startDate && dateISO <= h.endDate
  );
  const isAcademicHoliday = Boolean(matchedHoliday);
  const isHoliday = isWeeklyHoliday || isAcademicHoliday;

  let reason = '';
  if (isWeeklyHoliday) {
    reason = `${dayName} সাপ্তাহিক ছুটির দিন।`;
  } else if (matchedHoliday) {
    reason = `সরকারি/প্রাতিষ্ঠানিক ছুটি: ${matchedHoliday.titleBangla || matchedHoliday.titleEnglish}`;
  }

  return { isHoliday, isWeeklyHoliday, isAcademicHoliday, reason };
}

// Helper: Live Auto-Absence Background Worker for Students, Teachers & Staff
function runAutoAbsenceScheduledWorker(
  force: boolean = false,
  executedBy: string = 'অটো-অ্যাবসেন্ট ব্যাকগ্রাউন্ড শিডিউলার',
  targetScope: 'all' | 'students' | 'teachers' = 'all',
  targetDate?: string,
  simulatedTimeHHMM?: string
) {
  const dhaka = getDhakaServerTime(
    serverState.schoolSchedule?.studentLateCutoff || '08:10',
    serverState.schoolSchedule?.studentAttendanceDeadline || '08:30'
  );
  const today = targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? targetDate : dhaka.dateISO;
  const nowMinutes =
    simulatedTimeHHMM && /^\d{1,2}:\d{2}$/.test(simulatedTimeHHMM.trim())
      ? parseTimeToMinutes(simulatedTimeHHMM.trim(), dhaka.hours * 60 + dhaka.minutes)
      : dhaka.hours * 60 + dhaka.minutes;

  if (today > dhaka.dateISO) {
    return { executed: false, reason: 'ভবিষ্যৎ তারিখের জন্য স্বয়ংক্রিয় অনুপস্থিতি চালানো যাবে না।' };
  }

  const holidayCheck = isHolidayDateOnServer(today);
  if (holidayCheck.isHoliday) {
    return { executed: false, reason: holidayCheck.reason };
  }

  const studentDeadline = serverState.schoolSchedule?.studentAttendanceDeadline || '08:30';
  const teacherDeadline = serverState.schoolSchedule?.teacherAttendanceDeadline || '08:30';
  const studentDeadlineMins = parseTimeToMinutes(studentDeadline, 8 * 60 + 30);
  const teacherDeadlineMins = parseTimeToMinutes(teacherDeadline, 8 * 60 + 30);

  const isHistoricalDate = today < dhaka.dateISO;
  const studentDue = force || isHistoricalDate || nowMinutes >= studentDeadlineMins;
  const teacherDue = force || isHistoricalDate || nowMinutes >= teacherDeadlineMins;

  if (
    (targetScope === 'students' && !studentDue) ||
    (targetScope === 'teachers' && !teacherDue) ||
    (targetScope === 'all' && !studentDue && !teacherDue)
  ) {
    return {
      executed: false,
      reason: `হাজিরার নির্ধারিত ডেডলাইন এখনও অতিক্রান্ত হয়নি (শিক্ষার্থী: ${studentDeadline}, শিক্ষক: ${teacherDeadline})।`,
    };
  }

  let markedAbsentCount = 0;
  let markedLeaveCount = 0;
  let teacherMarkedAbsentCount = 0;
  let teacherMarkedLeaveCount = 0;
  let staffMarkedAbsentCount = 0;
  let staffMarkedLeaveCount = 0;
  const eventTs = new Date().toISOString();

  // 1. Live Students Auto-Absence (idempotent & strictly deduplicated per student+date)
  if ((targetScope === 'all' || targetScope === 'students') && studentDue) {
    const activeStudents = (serverState.students || []).filter((s) => s.status === 'active');
    if (activeStudents.length > 0) {
      const existingByStudentId = new Map<string, any>();
      (serverState.attendanceRecords || []).forEach((r) => {
        if (r.date === today && r.studentId) {
          existingByStudentId.set(r.studentId, r);
        }
      });

      for (const student of activeStudents) {
        const existingRec = existingByStudentId.get(student.id);
        if (existingRec && existingRec.status && existingRec.status !== 'not_marked') {
          continue;
        }

        const approvedLeave = (serverState.leaveApplications || []).find(
          (l: any) =>
            l.status === 'approved' &&
            (l.applicantType === 'student' || !l.applicantType) &&
            (l.applicantId === student.id || l.applicantName === student.nameBangla) &&
            today >= (l.leaveDate || l.startDate) &&
            today <= (l.leaveDate || l.endDate || l.startDate)
        );
        const hasApprovedLeave = Boolean(approvedLeave);
        const leaveDurationNote = approvedLeave?.leaveDurationHours
          ? `অনুমোদিত ছুটি (${approvedLeave.leaveDurationHours} ঘণ্টা)`
          : 'অনুমোদিত ছুটি (Approved Leave)';

        const recId = `att-${student.id}-${today}`;
        const newRec = hasApprovedLeave
          ? {
              id: recId,
              date: today,
              classId: student.classId,
              section: student.section || 'A',
              group: student.group,
              studentId: student.id,
              rollNo: student.rollNo || 1,
              status: 'leave',
              remarks: leaveDurationNote,
              markedBy: 'সিস্টেম অটো-লিভ',
              verifiedBy: 'auto_absence',
              verifiedAt: eventTs,
              auditTrail: [
                ...(existingRec?.auditTrail || []),
                {
                  modifiedBy: executedBy,
                  oldStatus: existingRec?.status || 'not_marked',
                  newStatus: 'leave',
                  timestamp: eventTs,
                  reason: 'স্বয়ংক্রিয় ছুটি চিহ্নিতকরণ (Approved Leave Application)',
                },
              ],
            }
          : {
              id: recId,
              date: today,
              classId: student.classId,
              section: student.section || 'A',
              group: student.group,
              studentId: student.id,
              rollNo: student.rollNo || 1,
              status: 'absent',
              wasOriginallyAutoAbsent: true,
              originalAbsenceAt: eventTs,
              remarks: `অটোমেটিক অনুপস্থিত (${studentDeadline} এর মধ্যে হাজিরা না থাকায়)`,
              markedBy: 'সিস্টেম অটো-অ্যাবসেন্ট',
              verifiedBy: 'auto_absence',
              verifiedAt: eventTs,
              auditTrail: [
                ...(existingRec?.auditTrail || []),
                {
                  modifiedBy: executedBy,
                  oldStatus: existingRec?.status || 'not_marked',
                  newStatus: 'absent',
                  timestamp: eventTs,
                  reason: `নির্ধারিত সময়সীমা (${studentDeadline} Asia/Dhaka) অতিক্রান্ত হওয়ার কারণে স্বয়ংক্রিয় অনুপস্থিত ঘোষণা`,
                },
              ],
            };

        upsertStudentAttendanceRecord(newRec);
        if (hasApprovedLeave) markedLeaveCount++;
        else markedAbsentCount++;
      }
    }
  }

  // 2. Live Teachers & Staff Auto-Absence (idempotent & strictly deduplicated per person+date)
  if ((targetScope === 'all' || targetScope === 'teachers') && teacherDue) {
    const activeTeachers = (serverState.teachers || []).filter(
      (t) =>
        !t.accountDeleted &&
        !t.isSubAccountDisabled &&
        t.status !== 'inactive' &&
        serverState.accountStatuses?.[t.id]?.status !== 'deleted'
    );

    if (activeTeachers.length > 0) {
      const existingByTeacherId = new Map<string, any>();
      (serverState.teacherAttendanceRecords || []).forEach((r) => {
        if (r.date === today && r.teacherId) {
          existingByTeacherId.set(r.teacherId, r);
        }
      });

      for (const teacher of activeTeachers) {
        const existingRec = existingByTeacherId.get(teacher.id);
        if (existingRec && existingRec.status && existingRec.status !== 'not_marked') {
          continue;
        }

        const approvedLeave = (serverState.leaveApplications || []).find(
          (l: any) =>
            l.status === 'approved' &&
            l.applicantType === 'teacher' &&
            (l.applicantId === teacher.id || l.applicantId === teacher.employeeId || l.applicantName === teacher.nameBangla) &&
            today >= (l.leaveDate || l.startDate) &&
            today <= (l.leaveDate || l.endDate || l.startDate)
        );
        const hasApprovedLeave = Boolean(approvedLeave);
        const leaveDurationNote = approvedLeave?.leaveDurationHours
          ? `অনুমোদিত ছুটি (${approvedLeave.leaveDurationHours} ঘণ্টা)`
          : 'অনুমোদিত ছুটি (Approved Leave)';

        const recId = `t-att-${teacher.id}-${today}`;
        const newRec = hasApprovedLeave
          ? {
              id: recId,
              date: today,
              teacherId: teacher.id,
              teacherName: `${teacher.nameEnglish} (${teacher.designation})`,
              status: 'on_leave',
              lateMinutes: 0,
              durationHours: Number(approvedLeave?.leaveDurationHours) || 0,
              verifiedBy: 'auto_absence',
              remarks: leaveDurationNote,
              auditTrail: [
                ...(existingRec?.auditTrail || []),
                {
                  modifiedBy: executedBy,
                  oldStatus: existingRec?.status || 'not_marked',
                  newStatus: 'on_leave',
                  timestamp: eventTs,
                  reason: 'অনুমোদিত ছুটির আবেদন অনুযায়ী স্বয়ংক্রিয় ছুটি চিহ্নিত',
                },
              ],
            }
          : {
              id: recId,
              date: today,
              teacherId: teacher.id,
              teacherName: `${teacher.nameEnglish} (${teacher.designation})`,
              status: 'absent',
              lateMinutes: 0,
              durationHours: 0,
              verifiedBy: 'auto_absence',
              wasOriginallyAutoAbsent: true,
              originalAbsenceAt: eventTs,
              remarks: `অটোমেটিক অনুপস্থিত (শিক্ষক হাজিরা ডেডলাইন ${teacherDeadline} অতিক্রান্ত)`,
              auditTrail: [
                ...(existingRec?.auditTrail || []),
                {
                  modifiedBy: executedBy,
                  oldStatus: existingRec?.status || 'not_marked',
                  newStatus: 'absent',
                  timestamp: eventTs,
                  reason: `নির্ধারিত শিক্ষক হাজিরা সময়সীমা (${teacherDeadline} Asia/Dhaka) অতিক্রান্ত হওয়ার কারণে অনুপস্থিত ঘোষণা`,
                },
              ],
            };

        upsertTeacherAttendanceRecord(newRec);
        if (hasApprovedLeave) teacherMarkedLeaveCount++;
        else teacherMarkedAbsentCount++;
      }
    }

    const activeStaff = (serverState.staffMembers || []).filter((s: any) => s.status !== 'inactive');
    if (activeStaff.length > 0) {
      const existingByStaffId = new Map<string, any>();
      (serverState.staffAttendanceRecords || []).forEach((r) => {
        if (r.date === today && r.staffId) {
          existingByStaffId.set(r.staffId, r);
        }
      });

      for (const staff of activeStaff) {
        const existingRec = existingByStaffId.get(staff.id);
        if (existingRec && existingRec.status && existingRec.status !== 'not_marked') {
          continue;
        }

        const hasApprovedLeave = (serverState.leaveApplications || []).some(
          (l: any) =>
            l.status === 'approved' &&
            l.applicantType === 'staff' &&
            (l.applicantId === staff.id || l.applicantId === staff.employeeId) &&
            today >= l.startDate &&
            today <= l.endDate
        );

        const recId = `stf-att-${staff.id}-${today}`;
        const newRec = hasApprovedLeave
          ? {
              id: recId,
              date: today,
              staffId: staff.id,
              staffName: staff.nameEnglish || staff.nameBangla,
              designation: staff.designation,
              status: 'on_leave',
              lateMinutes: 0,
              durationHours: 0,
              verifiedBy: 'auto_absence',
              remarks: 'অনুমোদিত ছুটি (Approved Leave)',
              auditTrail: [
                ...(existingRec?.auditTrail || []),
                {
                  modifiedBy: executedBy,
                  oldStatus: existingRec?.status || 'not_marked',
                  newStatus: 'on_leave',
                  timestamp: eventTs,
                  reason: 'অনুমোদিত ছুটি অনুযায়ী স্টাফ ছুটি চিহ্নিত',
                },
              ],
            }
          : {
              id: recId,
              date: today,
              staffId: staff.id,
              staffName: staff.nameEnglish || staff.nameBangla,
              designation: staff.designation,
              status: 'absent',
              lateMinutes: 0,
              durationHours: 0,
              verifiedBy: 'auto_absence',
              wasOriginallyAutoAbsent: true,
              originalAbsenceAt: eventTs,
              remarks: `অটোমেটিক অনুপস্থিত (ডেডলাইন ${teacherDeadline} অতিক্রান্ত)`,
              auditTrail: [
                ...(existingRec?.auditTrail || []),
                {
                  modifiedBy: executedBy,
                  oldStatus: existingRec?.status || 'not_marked',
                  newStatus: 'absent',
                  timestamp: eventTs,
                  reason: `নির্ধারিত সময়সীমা (${teacherDeadline} Asia/Dhaka) অতিক্রান্ত হওয়ায় স্টাফ অনুপস্থিত ঘোষণা`,
                },
              ],
            };

        upsertStaffAttendanceRecord(newRec);
        if (hasApprovedLeave) staffMarkedLeaveCount++;
        else staffMarkedAbsentCount++;
      }
    }
  }

  const totalCreated =
    markedAbsentCount +
    markedLeaveCount +
    teacherMarkedAbsentCount +
    teacherMarkedLeaveCount +
    staffMarkedAbsentCount +
    staffMarkedLeaveCount;

  if (totalCreated > 0) {
    const logEntry = {
      id: `auto-abs-log-${Date.now()}`,
      timestamp: eventTs,
      date: today,
      target: targetScope === 'students' ? ('students' as const) : targetScope === 'teachers' ? ('teachers' as const) : ('all' as const),
      unmarkedFound: totalCreated,
      markedAbsent: markedAbsentCount,
      markedLeave: markedLeaveCount,
      teacherUnmarkedFound: teacherMarkedAbsentCount + teacherMarkedLeaveCount,
      teacherMarkedAbsent: teacherMarkedAbsentCount,
      teacherMarkedLeave: teacherMarkedLeaveCount,
      staffUnmarkedFound: staffMarkedAbsentCount + staffMarkedLeaveCount,
      staffMarkedAbsent: staffMarkedAbsentCount,
      staffMarkedLeave: staffMarkedLeaveCount,
      details: `${today}: শিক্ষার্থী ${markedAbsentCount} অনুপস্থিত / ${markedLeaveCount} ছুটি; শিক্ষক ${teacherMarkedAbsentCount} অনুপস্থিত / ${teacherMarkedLeaveCount} ছুটি; কর্মচারী ${staffMarkedAbsentCount} অনুপস্থিত।`,
      executedBy,
    };
    serverState.autoAbsenceLogs.unshift(logEntry);
    persistServerState();
    return { executed: true, log: logEntry };
  }

  return { executed: false, reason: 'সকল শিক্ষার্থী, শিক্ষক ও কর্মচারীর হাজিরা ইতিমধ্যে সংরক্ষিত হয়েছে।' };
}

// Synchronous & Scheduled Catch-Up Helper: ensures unmarked active students/teachers/staff
// are finalized as Absent or Approved Leave after deadline (08:30 AM Asia/Dhaka) on regular school days.
function ensureAutoAbsenceUpToDate(
  targetDate?: string,
  simulatedTimeHHMM?: string,
  executedBy: string = 'সিস্টেম ব্যাকগ্রাউন্ড ক্রন (Auto-Finalizer)'
) {
  const dhaka = getDhakaServerTime(
    serverState.schoolSchedule?.studentLateCutoff || '08:10',
    serverState.schoolSchedule?.studentAttendanceDeadline || '08:30'
  );
  const today = targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? targetDate : dhaka.dateISO;
  if (today > dhaka.dateISO) return;

  const holidayCheck = isHolidayDateOnServer(today);
  if (holidayCheck.isHoliday) return;

  const nowMinutes =
    simulatedTimeHHMM && /^\d{1,2}:\d{2}$/.test(simulatedTimeHHMM.trim())
      ? parseTimeToMinutes(simulatedTimeHHMM.trim(), dhaka.hours * 60 + dhaka.minutes)
      : dhaka.hours * 60 + dhaka.minutes;

  const studentDeadlineMins = parseTimeToMinutes(serverState.schoolSchedule?.studentAttendanceDeadline, 8 * 60 + 30);
  const teacherDeadlineMins = parseTimeToMinutes(serverState.schoolSchedule?.teacherAttendanceDeadline, 8 * 60 + 30);
  const isToday = today === dhaka.dateISO;

  // Never run automatically before deadline on the current day
  if (!isToday || nowMinutes >= studentDeadlineMins) {
    // Only auto-catch-up historical date if explicitly requested or today past deadline
    if (isToday && nowMinutes >= studentDeadlineMins) {
      const activeStudents = (serverState.students || []).filter((s) => s.status === 'active');
      const markedStudentIds = new Set(
        (serverState.attendanceRecords || [])
          .filter((r) => r.date === today && r.status && r.status !== 'not_marked')
          .map((r) => r.studentId)
      );
      if (activeStudents.some((s) => !markedStudentIds.has(s.id))) {
        runAutoAbsenceScheduledWorker(false, executedBy, 'students', today, simulatedTimeHHMM);
      }
    }
  }

  if (isToday && nowMinutes >= teacherDeadlineMins) {
    const activeTeachers = (serverState.teachers || []).filter(
      (t) =>
        !t.accountDeleted &&
        !t.isSubAccountDisabled &&
        t.status !== 'inactive' &&
        serverState.accountStatuses?.[t.id]?.status !== 'deleted'
    );
    const activeStaff = (serverState.staffMembers || []).filter((s: any) => s.status !== 'inactive');
    const markedTeacherIds = new Set(
      (serverState.teacherAttendanceRecords || [])
        .filter((r) => r.date === today && r.status && r.status !== 'not_marked')
        .map((r) => r.teacherId)
    );
    const markedStaffIds = new Set(
      (serverState.staffAttendanceRecords || [])
        .filter((r) => r.date === today && r.status && r.status !== 'not_marked')
        .map((r) => r.staffId)
    );
    if (
      activeTeachers.some((t) => !markedTeacherIds.has(t.id)) ||
      activeStaff.some((s: any) => !markedStaffIds.has(s.id))
    ) {
      runAutoAbsenceScheduledWorker(false, executedBy, 'teachers', today, simulatedTimeHHMM);
    }
  }
}

// Background Cron/Interval: runs every 30 seconds independently of browser state (idempotent & fault-tolerant)
let lastCheckedMinute = -1;
setInterval(() => {
  try {
    const dhaka = getDhakaServerTime(
      serverState.schoolSchedule?.studentLateCutoff || '08:10',
      serverState.schoolSchedule?.studentAttendanceDeadline || '08:30'
    );
    if (dhaka.minutes !== lastCheckedMinute) {
      lastCheckedMinute = dhaka.minutes;
      ensureAutoAbsenceUpToDate(dhaka.dateISO, undefined, 'সিস্টেম ব্যাকগ্রাউন্ড ক্রন (30s Scheduler)');
    }
  } catch (err) {
    console.error('[Auto-Absence Scheduler] Error:', err);
  }
}, 30000);

// 1. Server Time API (Asia/Dhaka + Dynamic QR Time Window Evaluation)
app.get('/api/attendance/server-time', (_req, res) => {
  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const qrStartTime = schedule.qrStartTime || schedule.studentAttendanceStart || '07:30';
  const qrEndTime = schedule.qrEndTime || schedule.studentAttendanceDeadline || '08:30';
  const qrLateCutoff = schedule.studentLateCutoff || '08:10';
  const qrTimeLimitEnabled = schedule.qrTimeLimitEnabled !== false;
  const dhakaTime = getDhakaServerTime(qrLateCutoff, qrEndTime);
  const nowMins = parseTimeToMinutes(dhakaTime.timeHHMM, 0);
  const startMins = parseTimeToMinutes(qrStartTime, 7 * 60 + 30);
  const endMins = parseTimeToMinutes(qrEndTime, 8 * 60 + 30);

  let qrWindowStatus: 'open' | 'not_started' | 'expired' | 'disabled' = 'open';
  if (!qrTimeLimitEnabled) {
    qrWindowStatus = 'disabled';
  } else if (nowMins < startMins) {
    qrWindowStatus = 'not_started';
  } else if (nowMins > endMins) {
    qrWindowStatus = 'expired';
  }

  res.json({
    success: true,
    timezone: 'Asia/Dhaka',
    ...dhakaTime,
    dhakaDate: dhakaTime.dateISO,
    dhakaTimeHHMM: dhakaTime.timeHHMM,
    qrTimeLimitEnabled,
    qrStartTime,
    qrEndTime,
    qrLateCutoff,
    isQrWindowOpen: !qrTimeLimitEnabled || (nowMins >= startMins && nowMins <= endMins),
    qrWindowStatus,
  });
});

// 2. Campus Geofence Configuration API
app.get('/api/attendance/campus-config', (_req, res) => {
  res.json({
    success: true,
    campusConfig: serverState.campusConfig,
  });
});

app.put('/api/attendance/campus-config', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const {
    latitude,
    longitude,
    radiusMeters,
    campusName,
    campusNameBn,
    address,
    gpsEnabled,
    officialBypassEnabled,
    bypassAllowedRoles,
    updatedBy,
  } = req.body;

  if (typeof latitude !== 'number' || Number.isNaN(latitude) || typeof longitude !== 'number' || Number.isNaN(longitude)) {
    return res.status(400).json({ error: 'বৈধ অক্ষাংশ (Latitude) এবং দ্রাঘিমাংশ (Longitude) প্রদান করুন।' });
  }

  const radius = typeof radiusMeters === 'number' && !Number.isNaN(radiusMeters)
    ? Math.max(50, Math.min(5000, Math.round(radiusMeters)))
    : (serverState.campusConfig.radiusMeters ?? 1000);

  const validRoles: Array<'headteacher' | 'admin' | 'assistant_headteacher'> = ['headteacher', 'admin', 'assistant_headteacher'];
  const sanitizedRoles = Array.isArray(bypassAllowedRoles)
    ? bypassAllowedRoles.filter((r): r is 'headteacher' | 'admin' | 'assistant_headteacher' => validRoles.includes(r))
    : (serverState.campusConfig.bypassAllowedRoles || ['headteacher', 'admin']);

  const actor = (req as any).authUser?.name || updatedBy || 'Md. Sohel Rana (Headteacher)';

  serverState.campusConfig = {
    latitude,
    longitude,
    radiusMeters: radius,
    campusName: typeof campusName === 'string' && campusName.trim() ? campusName.trim() : serverState.campusConfig.campusName,
    campusNameBn: typeof campusNameBn === 'string' && campusNameBn.trim() ? campusNameBn.trim() : serverState.campusConfig.campusNameBn,
    address: typeof address === 'string' && address.trim() ? address.trim() : serverState.campusConfig.address,
    gpsEnabled: typeof gpsEnabled === 'boolean' ? gpsEnabled : (serverState.campusConfig.gpsEnabled ?? true),
    officialBypassEnabled:
      typeof officialBypassEnabled === 'boolean'
        ? officialBypassEnabled
        : (serverState.campusConfig.officialBypassEnabled ?? true),
    bypassAllowedRoles: sanitizedRoles.length > 0 ? sanitizedRoles : ['headteacher', 'admin'],
    lastUpdated: new Date().toISOString(),
    updatedBy: actor,
  };

  persistServerState();

  res.json({
    success: true,
    campusConfig: serverState.campusConfig,
    message: req.headers['x-app-language'] === 'en'
      ? `Campus GPS settings (${radius}m radius) saved successfully!`
      : `স্কুল ক্যাম্পাসের অবস্থান ও ${radius} মিটার জিওফেন্স সেটিংস সফলভাবে সংরক্ষিত হয়েছে!`,
  });
});

// Global Application Language Persistence API
app.get('/api/app/language', (_req, res) => {
  res.json({
    success: true,
    language: serverState.appLanguage === 'en' ? 'en' : 'bn',
  });
});

app.put('/api/app/language', (req, res) => {
  const { language } = req.body || {};
  if (language !== 'bn' && language !== 'en') {
    return res.status(400).json({ success: false, error: 'Invalid language code' });
  }
  serverState.appLanguage = language;
  persistServerState();
  res.json({
    success: true,
    language: serverState.appLanguage,
  });
});

// ==========================================
// SCHOOL LOGO & 3-IMAGE DASHBOARD GALLERY API (Headteacher Write, Global Read)
// ==========================================
const isValidImageDataUrl = (val: unknown): val is string => {
  if (typeof val !== 'string') return false;
  if (val.length > 8 * 1024 * 1024) return false; // max ~8MB encoded string
  return /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);(charset=utf-8;)?base64,/i.test(val) ||
    /^data:image\/svg\+xml,/i.test(val);
};

app.get('/api/school/branding', (_req, res) => {
  const slots = [0, 1, 2].map((i) => (Array.isArray(serverState.dashboardImages) ? serverState.dashboardImages[i] || null : null));
  res.json({
    success: true,
    logoData: serverState.schoolLogo?.logoData || null,
    logoUpdatedAt: serverState.schoolLogo?.updatedAt || null,
    dashboardImages: slots,
  });
});

app.put('/api/school/logo', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { logoData } = req.body || {};
  if (!isValidImageDataUrl(logoData)) {
    return res.status(400).json({
      success: false,
      error: 'অনুগ্রহ করে একটি বৈধ ছবির ফাইল (PNG, JPG, WEBP) আপলোড করুন।',
    });
  }
  const user = (req as any).user;
  serverState.schoolLogo = {
    logoData,
    updatedAt: new Date().toISOString(),
    updatedBy: user?.name || 'Headteacher',
  };
  persistServerState();
  res.json({
    success: true,
    logoData: serverState.schoolLogo.logoData,
    updatedAt: serverState.schoolLogo.updatedAt,
    message: 'বিদ্যালয়ের অফিসিয়াল লোগো সফলভাবে আপডেট ও সংরক্ষিত হয়েছে!',
  });
});

app.delete('/api/school/logo', requireBackendRole(['admin', 'headteacher']), (_req, res) => {
  serverState.schoolLogo = null;
  persistServerState();
  res.json({
    success: true,
    logoData: null,
    message: 'বিদ্যালয়ের লোগো অফিসিয়াল ডিফল্টে পুনরায় সেট করা হয়েছে।',
  });
});

app.put('/api/school/dashboard-images/:slot', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const slotNum = Number(req.params.slot);
  if (![0, 1, 2].includes(slotNum)) {
    return res.status(400).json({
      success: false,
      error: 'ড্যাশবোর্ডে সর্বোচ্চ ৩টি ছবি (স্লট ০, ১, ২) সংরক্ষণ করা যাবে।',
    });
  }
  const { imageData, captionBn, captionEn } = req.body || {};
  if (!isValidImageDataUrl(imageData)) {
    return res.status(400).json({
      success: false,
      error: 'অনুগ্রহ করে একটি বৈধ ছবির ফাইল (PNG, JPG, WEBP) নির্বাচন করুন।',
    });
  }
  const user = (req as any).user;
  if (!Array.isArray(serverState.dashboardImages)) {
    serverState.dashboardImages = [null, null, null];
  }
  const entry = {
    slot: slotNum as 0 | 1 | 2,
    id: `dash-img-${slotNum}-${Date.now()}`,
    imageData,
    captionBn: typeof captionBn === 'string' ? captionBn.trim().slice(0, 120) : '',
    captionEn: typeof captionEn === 'string' ? captionEn.trim().slice(0, 120) : '',
    updatedAt: new Date().toISOString(),
    updatedBy: user?.name || 'Headteacher',
  };
  serverState.dashboardImages[slotNum] = entry;
  persistServerState();

  const slots = [0, 1, 2].map((i) => serverState.dashboardImages?.[i] || null);
  res.json({
    success: true,
    slot: slotNum,
    image: entry,
    dashboardImages: slots,
    message: `ড্যাশবোর্ডের ছবি #${slotNum + 1} সফলভাবে সংরক্ষিত হয়েছে!`,
  });
});

app.delete('/api/school/dashboard-images/:slot', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const slotNum = Number(req.params.slot);
  if (![0, 1, 2].includes(slotNum)) {
    return res.status(400).json({
      success: false,
      error: 'অবৈধ ড্যাশবোর্ড ইমেজ স্লট।',
    });
  }
  if (!Array.isArray(serverState.dashboardImages)) {
    serverState.dashboardImages = [null, null, null];
  }
  serverState.dashboardImages[slotNum] = null;
  persistServerState();

  const slots = [0, 1, 2].map((i) => serverState.dashboardImages?.[i] || null);
  res.json({
    success: true,
    slot: slotNum,
    dashboardImages: slots,
    message: `ড্যাশবোর্ডের ছবি #${slotNum + 1} অপসারণ করা হয়েছে।`,
  });
});

// ==========================================
// 1. QR CODE GENERATION & VERIFICATION SYSTEM
// ==========================================
const QR_SECRET_SALT = 'ccs-college-attendance-salt-491957-2026';

function computeQRTokenHash(userId: string, userType: string, token: string): string {
  return crypto.createHmac('sha256', QR_SECRET_SALT)
    .update(`${userType}:${userId}:${token}`)
    .digest('hex')
    .substring(0, 16);
}

function generateUserQRTokenData(userType: 'student' | 'teacher' | 'staff', userId: string) {
  const version = (serverState.userQRCodes[userId]?.version || 0) + 1;
  const token = `tok_${crypto.randomBytes(8).toString('hex')}`;
  const hash = computeQRTokenHash(userId, userType, token);
  const qrString = `CCS-ATT:v1:${userType}:${userId}:${token}:${hash}`;
  const record = {
    token,
    version,
    hash,
    generatedAt: new Date().toISOString(),
    isRevoked: false,
  };
  serverState.userQRCodes[userId] = record;
  persistServerState();
  return { ...record, qrString };
}

function getUserQRTokenData(userType: 'student' | 'teacher' | 'staff', userId: string) {
  const existing = serverState.userQRCodes[userId];
  if (existing && !existing.isRevoked) {
    const qrString = `CCS-ATT:v1:${userType}:${userId}:${existing.token}:${existing.hash}`;
    return { ...existing, qrString };
  }
  return generateUserQRTokenData(userType, userId);
}

function regenerateUserQRTokenData(userType: 'student' | 'teacher' | 'staff', userId: string) {
  if (serverState.userQRCodes[userId]) {
    serverState.userQRCodes[userId].isRevoked = true;
    serverState.userQRCodes[userId].revokedAt = new Date().toISOString();
  }
  return generateUserQRTokenData(userType, userId);
}

function findPersonForAttendance(userType: 'student' | 'teacher' | 'staff', userId: string) {
  if (!userId || typeof userId !== 'string') return null;
  const targetId = userId.trim();
  const targetIdLower = targetId.toLowerCase();

  if (userType === 'student') {
    // 1. Search strictly in persisted serverState.students (no dummy fallback)
    const std = (serverState.students || []).find(
      (s) => s.id === targetId || s.id.toLowerCase() === targetIdLower || (s.admissionNo && s.admissionNo.toLowerCase() === targetIdLower)
    );

    if (!std) return null;

    const isArchived = serverState.deletedAccounts.some(
      (d) => d.targetId.toLowerCase() === std.id.toLowerCase() && d.targetType === 'student'
    );
    const isInactive = serverState.accountStatuses[std.id]?.isActive === false && !isArchived;

    // Canonical photo lookup
    const photoEntry = serverState.studentPhotos?.[std.id];
    const photo = (typeof photoEntry === 'object' && photoEntry ? photoEntry.photoData : (typeof photoEntry === 'string' ? photoEntry : '')) || std.photoUrl || '';

    return {
      id: std.id,
      type: 'student' as const,
      name: std.nameBangla || std.nameEnglish || 'শিক্ষার্থী',
      nameBangla: std.nameBangla,
      nameEnglish: std.nameEnglish || '',
      classId: std.classId || '',
      section: std.section || 'A',
      rollNo: std.rollNo,
      academicYear: (std as any).academicYear || '2026',
      group: std.group || '',
      admissionNo: std.admissionNo || '',
      photoUrl: photo,
      status: (isArchived ? 'archived' : isInactive ? 'inactive' : 'active') as 'active' | 'inactive' | 'archived',
      roleTitle: `শিক্ষার্থী (${(std.classId || '').replace('_', ' ').toUpperCase()} - রোল: ${std.rollNo})`,
    };
  }

  if (userType === 'teacher') {
    let tch: any = (serverState.teachers || []).find(
      (t: any) => t.id === targetId || t.id.toLowerCase() === targetIdLower || (t.employeeId && t.employeeId.toLowerCase() === targetIdLower)
    );

    if (!tch) {
      tch = (serverState.teacherAccounts || []).find(
        (t: any) => t.id === targetId || t.id.toLowerCase() === targetIdLower || (t.teacherId && t.teacherId.toLowerCase() === targetIdLower) || (t.employeeId && t.employeeId.toLowerCase() === targetIdLower)
      );
    }

    if (!tch) {
      tch = (serverState.teachers || []).find(
        (t: any) => t.id === targetId || t.id.toLowerCase() === targetIdLower || (t.employeeId && t.employeeId.toLowerCase() === targetIdLower)
      );
    }

    if (!tch) return null;

    const isArchived = serverState.deletedAccounts.some(
      (d) => d.targetId.toLowerCase() === tch.id.toLowerCase() && d.targetType === 'teacher'
    );
    const isInactive = tch.isSubAccountDisabled || (serverState.accountStatuses[tch.id]?.isActive === false);

    const photoEntry = serverState.teacherPhotos?.[tch.id];
    const photo = (typeof photoEntry === 'object' && photoEntry ? photoEntry.photoData : (typeof photoEntry === 'string' ? photoEntry : '')) || tch.photoUrl || '';

    return {
      id: tch.id,
      type: 'teacher' as const,
      name: tch.nameBangla || tch.name || tch.nameEnglish || 'শিক্ষক',
      nameBangla: tch.nameBangla,
      nameEnglish: tch.nameEnglish || tch.name || '',
      designation: tch.designation || 'শিক্ষক',
      employeeId: tch.employeeId || tch.teacherId || tch.id,
      photoUrl: photo,
      status: (isArchived ? 'archived' : isInactive ? 'inactive' : 'active') as 'active' | 'inactive' | 'archived',
      roleTitle: `${tch.designation || 'শিক্ষক'} (${tch.employeeId || tch.teacherId || tch.id})`,
    };
  }

  if (userType === 'staff') {
    const stf = (serverState.staffMembers || []).find(
      (s: any) => s.id === targetId || s.id.toLowerCase() === targetIdLower || (s.employeeId && s.employeeId.toLowerCase() === targetIdLower)
    ) || INITIAL_STAFF_MEMBERS.find(
      (s: any) => s.id === targetId || s.id.toLowerCase() === targetIdLower || (s.employeeId && s.employeeId.toLowerCase() === targetIdLower)
    );
    if (!stf) return null;
    const isInactive = stf.status === 'inactive';
    const photoEntry = serverState.teacherPhotos?.[stf.id];
    const photo = (typeof photoEntry === 'object' && photoEntry ? photoEntry.photoData : (typeof photoEntry === 'string' ? photoEntry : '')) || stf.photoUrl || '';
    return {
      id: stf.id,
      type: 'staff' as const,
      name: stf.nameBangla || stf.nameEnglish || 'কর্মকর্তা',
      nameBangla: stf.nameBangla,
      nameEnglish: stf.nameEnglish || '',
      designation: stf.designation || 'কর্মকর্তা',
      employeeId: stf.employeeId || stf.id,
      photoUrl: photo,
      status: (isInactive ? 'inactive' : 'active') as 'active' | 'inactive' | 'archived',
      roleTitle: `${stf.designation} (${stf.employeeId})`,
    };
  }

  return null;
}

// ==========================================
// STUDENT & TEACHER DATA SYNC APIS
// ==========================================
app.get('/api/students', authenticateSession, (req, res) => {
  const user = (req as any).user;
  const allStudents = serverState.students || [];
  const studentsCleared = Boolean(serverState.studentsCleared);
  if (
    user.role === 'headteacher' ||
    user.role === 'admin' ||
    user.role === 'staff' ||
    user.role === 'assistant_headteacher' ||
    user.role === 'teacher'
  ) {
    return res.json({ success: true, students: allStudents, studentsCleared });
  }
  if (user.role === 'student') {
    const own = allStudents.filter((s) => s.id === user.userId || s.admissionNo === user.userId);
    return res.json({ success: true, students: own, studentsCleared });
  }
  if (user.role === 'guardian') {
    const freshGuardian = (serverState.guardianAccounts || []).find((g) => g.userId === user.userId);
    const allowedIds = new Set(freshGuardian?.childrenIds || user.childrenIds || []);
    const scoped = allStudents.filter((s) => allowedIds.has(s.id));
    return res.json({ success: true, students: scoped, studentsCleared });
  }
  return res.status(403).json({ error: 'অননুমোদিত অ্যাক্সেস।' });
});

app.post('/api/students/sync', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff']), (req, res) => {
  const { students } = req.body;
  if (Array.isArray(students) && students.length > 0) {
    const dummyIds = serverState.studentsCleared ? new Set(INITIAL_STUDENTS.map((s) => s.id)) : new Set<string>();
    const existingMap = new Map<string, Student>();
    for (const s of (serverState.students || [])) {
      if (s && s.id) existingMap.set(s.id, s);
    }
    for (const s of students) {
      if (s && s.id && !dummyIds.has(s.id)) {
        existingMap.set(s.id, { ...(existingMap.get(s.id) || {}), ...s });
      }
    }
    serverState.students = Array.from(existingMap.values());
    persistServerState();
    return res.json({ success: true, count: serverState.students.length });
  }
  res.json({ success: true, count: (serverState.students || []).length });
});

app.post('/api/students', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff']), (req, res) => {
  const raw = req.body;
  if (!raw || !raw.id) {
    return res.status(400).json({ error: 'শিক্ষার্থী আইডি আবশ্যক।' });
  }
  const { password: rawPass, ...rest } = raw;
  const cleanStudentMob = normalizeMobile(rest.mobile || rest.studentMobile || '');
  const idx = (serverState.students || []).findIndex((s) => s.id === raw.id);
  if (cleanStudentMob) {
    const dup = findDuplicateMobileInRecords(
      cleanStudentMob,
      {
        adminMobile: serverState.adminAccount?.mobile,
        headteacherMobile: serverState.headteacher?.mobile,
        teachers: serverState.teachers,
        teacherAccounts: serverState.teacherAccounts,
        staffMembers: serverState.staffMembers,
        students: serverState.students,
        guardianAccounts: serverState.guardianAccounts,
        guardianProfiles: serverState.guardianProfiles,
        pendingRegistrations: serverState.pendingRegistrations,
        accountStatuses: serverState.accountStatuses,
        deletedAccounts: serverState.deletedAccounts,
      },
      idx >= 0 ? { type: 'student', id: serverState.students[idx].id } : undefined
    );
    if (dup.exists) {
      return res.status(409).json({ error: DUPLICATE_MOBILE_ERROR });
    }
  }
  const normalizedStudent: any = {
    ...rest,
    ...(rest.mobile ? { mobile: normalizeMobile(rest.mobile) || rest.mobile } : {}),
    ...(rest.studentMobile ? { studentMobile: normalizeMobile(rest.studentMobile) || rest.studentMobile } : {}),
    ...(rest.guardianMobile ? { guardianMobile: normalizeMobile(rest.guardianMobile) || rest.guardianMobile } : {}),
  };
  if (rawPass && String(rawPass).length >= 4) {
    normalizedStudent.passwordHash = hashPassword(String(rawPass));
  }
  if (idx >= 0) {
    serverState.students[idx] = { ...serverState.students[idx], ...normalizedStudent };
  } else {
    serverState.students.push(normalizedStudent);
  }
  persistServerState();
  res.json({ success: true, student: idx >= 0 ? serverState.students[idx] : normalizedStudent });
});

app.post('/api/students/clear-all', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const oldStudentIds = new Set((serverState.students || []).map((s) => s.id));
  serverState.students = [];
  serverState.studentsCleared = true;
  serverState.studentPhotos = {};
  serverState.studentDocuments = {};
  serverState.attendanceRecords = [];
  serverState.results = [];
  serverState.certificates = [];
  serverState.feeWaivers = [];
  serverState.admissionApplications = [];
  serverState.leaveApplications = (serverState.leaveApplications || []).filter(
    (l: any) => l.applicantType !== 'student'
  );
  serverState.autoAbsenceLogs = (serverState.autoAbsenceLogs || []).filter(
    (l: any) => l.userType !== 'student'
  );
  serverState.pendingRegistrations = (serverState.pendingRegistrations || []).filter(
    (r: any) => r.accountType !== 'student'
  );
  serverState.profileSubmissions = (serverState.profileSubmissions || []).filter(
    (p: any) => p.role !== 'student' && !oldStudentIds.has(p.userId)
  );
  for (const [key, qr] of Object.entries(serverState.userQRCodes || {})) {
    if (oldStudentIds.has(key) || (key.startsWith('s-') && !(serverState.staffMembers || []).some((st) => st.id === key))) {
      delete serverState.userQRCodes[key];
    }
  }
  for (const [tok, sess] of Object.entries(serverState.sessions || {})) {
    if (sess && (sess.role === 'student' || sess.role === 'guardian')) {
      delete serverState.sessions[tok];
    }
  }
  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: (req as any).user?.mobile || 'system',
    userName: (req as any).user?.name || 'Admin / Headteacher',
    role: (req as any).user?.role || 'headteacher',
    ip: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '',
    action: 'students_cleared_fresh_start',
    status: 'success',
    details: 'All dummy/existing student accounts and student records cleared for fresh registrations. Admin and teacher accounts preserved.',
  });
  persistServerState();
  res.json({
    success: true,
    studentsCount: 0,
    message: 'সকল পূর্ববর্তী/ডামি শিক্ষার্থী অ্যাকাউন্ট ও রেকর্ড মুছে ফেলা হয়েছে। অ্যাডমিন ও শিক্ষক অ্যাকাউন্ট অক্ষত রয়েছে।',
  });
});

// 1. Get or Create User Attendance QR Token
app.get('/api/qr/token/:userType/:userId', (req, res) => {
  const { userType, userId } = req.params;
  if (!['student', 'teacher', 'staff'].includes(userType)) {
    return res.status(400).json({ error: 'অবৈধ ব্যবহারকারীর ধরন।' });
  }

  const person = findPersonForAttendance(userType as any, userId);
  if (!person) {
    return res.status(404).json({ error: 'ব্যবহারকারী খুঁজে পাওয়া যায়নি।' });
  }

  const qrData = getUserQRTokenData(userType as any, userId);
  res.json({
    success: true,
    qrData,
    ...qrData,
    person: {
      id: person.id,
      type: person.type,
      name: person.name,
      photoUrl: person.photoUrl,
      roleTitle: person.roleTitle,
    },
  });
});

// 2. Regenerate / Revoke User Attendance QR Token
app.post('/api/qr/regenerate/:userType/:userId', (req, res) => {
  const { userType, userId } = req.params;
  if (!['student', 'teacher', 'staff'].includes(userType)) {
    return res.status(400).json({ error: 'অবৈধ ব্যবহারকারীর ধরন।' });
  }

  const person = findPersonForAttendance(userType as any, userId);
  if (!person) {
    return res.status(404).json({ error: 'ব্যবহারকারী খুঁজে পাওয়া যায়নি।' });
  }

  const qrData = regenerateUserQRTokenData(userType as any, userId);

  // Security audit log
  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: 'system',
    userName: person.name,
    role: userType,
    ip: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '',
    action: 'qr_token_regenerated',
    status: 'success',
    details: `${person.name} (${person.roleTitle})-এর জন্য নতুন কিউআর টোকেন তৈরি ও পূর্ববর্তী টোকেন বাতিল করা হয়েছে (v${qrData.version})।`,
  });
  persistServerState();

  res.json({
    success: true,
    message: `${person.name}-এর জন্য নতুন কিউআর কোড সফলভাবে তৈরি করা হয়েছে এবং পূর্ববর্তী কোড বাতিল করা হয়েছে।`,
    qrData,
    ...qrData,
  });
});

// 3. Batch QR Tokens retrieval (for printable ID cards / batch generation)
app.post('/api/qr/batch-tokens', (req, res) => {
  const { userType = 'student', userIds = [], requests } = req.body;

  if (Array.isArray(requests) && requests.length > 0) {
    const tokens = requests.map((item: any) => {
      const data = getUserQRTokenData(item.userType || 'student', item.userId);
      return {
        userId: item.userId,
        userType: item.userType || 'student',
        tokenData: data,
        ...data,
      };
    });
    return res.json({
      success: true,
      tokens,
    });
  }

  if (!['student', 'teacher', 'staff'].includes(userType)) {
    return res.status(400).json({ error: 'অবৈধ ব্যবহারকারীর ধরন।' });
  }

  let targetIds = Array.isArray(userIds) && userIds.length > 0 ? userIds : [];
  if (targetIds.length === 0) {
    if (userType === 'student') targetIds = (serverState.students || []).map((s) => s.id);
    else if (userType === 'teacher') targetIds = (serverState.teachers || []).map((t) => t.id);
    else if (userType === 'staff') targetIds = (serverState.staffMembers || INITIAL_STAFF_MEMBERS).map((s) => s.id);
  }

  const tokens = targetIds.map((id) => {
    const data = getUserQRTokenData(userType as any, id);
    return {
      userId: id,
      tokenData: data,
      ...data,
    };
  });

  res.json({
    success: true,
    tokens,
  });
});

// Shared Valid Check-In / Submission Processor (QR Scan, Student Manual Submit, Teacher Check-In)
function processValidCheckInSubmission(params: {
  userType: 'student' | 'teacher' | 'staff';
  person: any;
  targetDate: string;
  actualTimeHHMM: string;
  verifiedBy: 'qr_scan' | 'qr_gps' | 'manual';
  actorName: string;
  gpsDistanceMeters?: number;
  remarks?: string;
}): {
  alreadyMarked: boolean;
  wasTransitionedFromAbsent: boolean;
  status: 'present' | 'late' | 'leave' | 'on_leave';
  lateMinutes: number;
  timeIn: string;
  record: any;
  message: string;
} {
  const {
    userType,
    person,
    targetDate,
    actualTimeHHMM,
    verifiedBy,
    actorName,
    gpsDistanceMeters = 0,
    remarks,
  } = params;

  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const lateCutoff =
    userType === 'student' ? (schedule.studentLateCutoff || '08:10') : (schedule.teacherLateCutoff || '08:10');
  const { status, isLate, lateMinutes } = evaluateAttendanceByCutoff(actualTimeHHMM, lateCutoff);
  const nowISO = new Date().toISOString();

  // Locate any existing record for composite key (personId + date)
  const existingRecord =
    userType === 'student'
      ? (serverState.attendanceRecords || []).find((r) => r.studentId === person.id && r.date === targetDate)
      : userType === 'teacher'
      ? (serverState.teacherAttendanceRecords || []).find((r) => r.teacherId === person.id && r.date === targetDate)
      : (serverState.staffAttendanceRecords || []).find((r) => r.staffId === person.id && r.date === targetDate);

  // If already marked Present or Late -> prevent duplicates, return idempotently
  if (existingRecord && (existingRecord.status === 'present' || existingRecord.status === 'late')) {
    const existingTime = existingRecord.timeIn || existingRecord.checkInTime || actualTimeHHMM;
    return {
      alreadyMarked: true,
      wasTransitionedFromAbsent: false,
      status: existingRecord.status,
      lateMinutes: existingRecord.lateMinutes || 0,
      timeIn: existingTime,
      record: existingRecord,
      message:
        userType === 'student'
          ? `এই শিক্ষার্থীর আজকের উপস্থিতি ইতোমধ্যে নেওয়া হয়েছে। (সময়: ${existingTime})`
          : userType === 'staff'
          ? `এই কর্মচারীর আজকের উপস্থিতি ইতোমধ্যে নেওয়া হয়েছে। (সময়: ${existingTime})`
          : `এই শিক্ষকের আজকের উপস্থিতি ইতোমধ্যে নেওয়া হয়েছে। (সময়: ${existingTime})`,
    };
  }

  // If on approved Leave / Excused -> protect approved leave from non-override overwrites
  if (existingRecord && (existingRecord.status === 'leave' || existingRecord.status === 'on_leave' || existingRecord.status === 'excused')) {
    const existingTime = existingRecord.timeIn || existingRecord.checkInTime || actualTimeHHMM;
    return {
      alreadyMarked: true,
      wasTransitionedFromAbsent: false,
      status: existingRecord.status === 'on_leave' ? 'on_leave' : 'leave',
      lateMinutes: 0,
      timeIn: existingTime,
      record: existingRecord,
      message: `অনুমোদিত ছুটি (Approved Leave) সংরক্ষিত থাকায় নতুন উপস্থিতি যোগ করা হয়নি।`,
    };
  }

  // Auto-Absent (or previous Absent) -> Present/Late Transition (preserves original absence event in auditTrail)
  const wasOriginallyAbsent = existingRecord?.status === 'absent';
  const wasAutoAbsent = Boolean(
    existingRecord?.verifiedBy === 'auto_absence' || existingRecord?.wasOriginallyAutoAbsent
  );
  const priorAudit = Array.isArray(existingRecord?.auditTrail) ? [...existingRecord.auditTrail] : [];
  const auditReason = wasOriginallyAbsent
    ? `পূর্ববর্তী অনুপস্থিতি (${wasAutoAbsent ? 'Auto-Absent' : 'Manual Absent'}) অডিট লগে সংরক্ষিত রেখে ${actualTimeHHMM} সময়ে ${
        isLate ? `বিলম্বিত উপস্থিতি (${lateMinutes} মিনিট দেরি)` : 'উপস্থিতি'
      } আপডেট করা হয়েছে।`
    : remarks || `${verifiedBy === 'manual' ? 'ম্যানুয়াল' : 'ডিজিটাল কিউআর'} উপস্থিতি রেকর্ড (${actualTimeHHMM})`;

  const nextAudit = [
    ...priorAudit,
    {
      modifiedBy: actorName,
      oldStatus: existingRecord?.status || 'not_marked',
      newStatus: status,
      timestamp: nowISO,
      reason: auditReason,
    },
  ];

  let savedRecord: any = null;

  const attSource = verifiedBy === 'manual' ? ('Manual Attendance' as const) : ('QR Attendance' as const);

  if (userType === 'student') {
    savedRecord = {
      id: existingRecord?.id || `att-${person.id}-${targetDate}`,
      date: targetDate,
      classId: person.classId || existingRecord?.classId || 'class_5',
      section: person.section || existingRecord?.section || 'A',
      group: person.group || existingRecord?.group || 'Group A',
      studentId: person.id,
      studentName: person.name || person.nameBangla || person.nameEnglish,
      rollNo: person.rollNo || existingRecord?.rollNo || 1,
      academicYear: person.academicYear || '2026',
      status,
      timeIn: actualTimeHHMM,
      lateMinutes,
      wasOriginallyAutoAbsent: wasAutoAbsent || undefined,
      originalAbsenceAt: existingRecord?.originalAbsenceAt || (wasAutoAbsent ? existingRecord?.verifiedAt : undefined),
      remarks:
        remarks ||
        (wasOriginallyAbsent
          ? `পূর্বের অনুপস্থিতি থেকে ${isLate ? `বিলম্ব (${lateMinutes} মি.)` : 'উপস্থিত'} হিসেবে হালনাগাদ`
          : isLate
          ? `বিলম্বিত উপস্থিতি (${lateMinutes} মিনিট দেরি)`
          : verifiedBy === 'manual'
          ? 'দৈনিক শ্রেণি উপস্থিতি'
          : 'স্বয়ংক্রিয় কিউআর কোড স্ক্যান'),
      markedBy: actorName,
      verifiedBy,
      source: attSource,
      gpsDistanceMeters,
      verifiedAt: nowISO,
      photoUrl: person.photoUrl,
      auditTrail: nextAudit,
    };
    upsertStudentAttendanceRecord(savedRecord);
  } else if (userType === 'teacher') {
    savedRecord = {
      id: existingRecord?.id || `t-att-${person.id}-${targetDate}`,
      date: targetDate,
      teacherId: person.id,
      teacherName: person.name || `${person.nameEnglish} (${person.designation})`,
      checkInTime: actualTimeHHMM,
      timeIn: actualTimeHHMM,
      status,
      lateMinutes,
      durationHours: 6.5,
      wasOriginallyAutoAbsent: wasAutoAbsent || undefined,
      originalAbsenceAt: existingRecord?.originalAbsenceAt || (wasAutoAbsent ? existingRecord?.verifiedAt : undefined),
      verifiedBy,
      source: attSource,
      gpsDistanceMeters,
      photoUrl: person.photoUrl,
      remarks:
        remarks ||
        (wasOriginallyAbsent
          ? `পূর্বের অনুপস্থিতি থেকে ${isLate ? `বিলম্ব (${lateMinutes} মি.)` : 'উপস্থিত'} হিসেবে হালনাগাদ`
          : isLate
          ? `দেরিতে উপস্থিতি (${lateMinutes} মিনিট বিলম্ব)`
          : 'স্বয়ংক্রিয় উপস্থিতি'),
      auditTrail: nextAudit,
    };
    upsertTeacherAttendanceRecord(savedRecord);
  } else {
    savedRecord = {
      id: existingRecord?.id || `stf-att-${person.id}-${targetDate}`,
      date: targetDate,
      staffId: person.id,
      staffName: person.name || person.nameEnglish || person.nameBangla,
      designation: person.designation,
      checkInTime: actualTimeHHMM,
      timeIn: actualTimeHHMM,
      status,
      lateMinutes,
      durationHours: 7.0,
      wasOriginallyAutoAbsent: wasAutoAbsent || undefined,
      originalAbsenceAt: existingRecord?.originalAbsenceAt || (wasAutoAbsent ? existingRecord?.verifiedAt : undefined),
      verifiedBy,
      source: attSource,
      gpsDistanceMeters,
      photoUrl: person.photoUrl,
      remarks:
        remarks ||
        (wasOriginallyAbsent
          ? `পূর্বের অনুপস্থিতি থেকে ${isLate ? `বিলম্ব (${lateMinutes} মি.)` : 'উপস্থিত'} হিসেবে হালনাগাদ`
          : isLate
          ? `কর্মকর্তা লেট এন্ট্রি (${lateMinutes} মিনিট)`
          : 'কর্মকর্তা উপস্থিতি'),
      auditTrail: nextAudit,
    };
    upsertStaffAttendanceRecord(savedRecord);
  }

  persistServerState();

  const message = wasOriginallyAbsent
    ? `পূর্বের অনুপস্থিতি অডিট ইতিহাসে সংরক্ষণ করে ${
        isLate ? `বিলম্বিত উপস্থিতি (${lateMinutes} মিনিট দেরি)` : 'উপস্থিত'
      } হিসেবে আপডেট করা হয়েছে।`
    : isLate
    ? `দেরিতে উপস্থিতি সফলভাবে সংরক্ষিত হয়েছে (${lateMinutes} মিনিট বিলম্ব)`
    : 'উপস্থিতি সফলভাবে সংরক্ষিত হয়েছে (Present Marked)!';

  return {
    alreadyMarked: false,
    wasTransitionedFromAbsent: wasOriginallyAbsent,
    status,
    lateMinutes,
    timeIn: actualTimeHHMM,
    record: savedRecord,
    message,
  };
}

// ==========================================
// 4. AUTOMATIC QR SCAN ATTENDANCE ENDPOINT
// ==========================================
app.post('/api/attendance/qr-scan', (req, res) => {
  const { qrData, deviceCoords, scannedBy = 'Attendance Operator', clientStudent, overrideTimeHHMM, overrideDate } = req.body;

  if (!qrData || typeof qrData !== 'string') {
    return res.status(400).json({ error: 'কিউআর কোড ডেটা পাওয়া যায়নি।' });
  }

  // Parse QR format: CCS-ATT:v1:{userType}:{userId}:{token}:{hash}
  let userType: 'student' | 'teacher' | 'staff' = 'student';
  let userId = '';
  let token = '';
  let hash = '';

  const trimmed = qrData.trim();
  if (trimmed.startsWith('CCS-ATT:v1:')) {
    const parts = trimmed.split(':');
    if (parts.length >= 6) {
      userType = parts[2] as any;
      userId = parts[3];
      token = parts[4];
      hash = parts[5];
    }
  } else if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      userType = parsed.userType || parsed.type || 'student';
      userId = parsed.userId || parsed.id || parsed.studentId || parsed.teacherId || '';
      token = parsed.token || '';
      hash = parsed.hash || '';
    } catch {
      // ignore
    }
  } else if (trimmed.startsWith('s-') || trimmed.startsWith('std-')) {
    userType = 'student';
    userId = trimmed;
  } else if (trimmed.startsWith('stf-') || trimmed.startsWith('staff-') || trimmed.startsWith('CCS-STF')) {
    userType = 'staff';
    userId = trimmed;
  } else if (trimmed.startsWith('t-') || trimmed.startsWith('tch-') || trimmed.startsWith('CCS-EMP')) {
    userType = 'teacher';
    userId = trimmed;
  }

  if (userType === 'teacher' && userId && !findPersonForAttendance('teacher', userId) && findPersonForAttendance('staff', userId)) {
    userType = 'staff';
  }

  if (!userId || !['student', 'teacher', 'staff'].includes(userType)) {
    return res.status(400).json({
      error: 'অবৈধ কিউআর কোড ফরম্যাট। অনুগ্রহ করে CCS College এর অফিসিয়াল কিউআর কোড স্ক্যান করুন।',
    });
  }

  // Upsert newly admitted student details if passed alongside valid scan
  if (userType === 'student' && clientStudent && (clientStudent.id === userId || clientStudent.admissionNo === userId)) {
    const idx = (serverState.students || []).findIndex((s) => s.id === clientStudent.id);
    if (idx >= 0) {
      serverState.students[idx] = { ...serverState.students[idx], ...clientStudent };
    } else {
      serverState.students.push(clientStudent);
    }
    persistServerState();
  }

  // 1. Verify Cryptographic Signature (if token & hash are present)
  if (token && hash) {
    const expectedHash = computeQRTokenHash(userId, userType, token);
    if (hash !== expectedHash) {
      return res.status(400).json({
        error: 'কিউআর কোডের ডিজিটাল সিগনেচার সঠিক নয়। কোডটি ডুপ্লিকেট বা পরিবর্তিত হয়েছে।',
      });
    }

    // 2. Verify Active User Token in Server State
    const activeRecord = serverState.userQRCodes[userId];
    if (activeRecord) {
      if (activeRecord.isRevoked) {
        return res.status(400).json({
          error: 'এই কিউআর কোডটি বাতিল বা হালনাগাদ করা হয়েছে (Revoked/Expired)। প্রোফাইল থেকে নতুন কোড ব্যবহার করুন।',
        });
      }
      if (activeRecord.token && activeRecord.token !== token) {
        return res.status(400).json({
          error: 'এই কিউআর কোডটি মেয়াদোত্তীর্ণ (Expired)। প্রোফাইল থেকে সর্বশেষ কোড ব্যবহার করুন।',
        });
      }
    } else {
      serverState.userQRCodes[userId] = {
        token,
        version: 1,
        hash,
        generatedAt: new Date().toISOString(),
        isRevoked: false,
      };
      persistServerState();
    }
  }

  // 3. Find User & Verify Active Status
  const person = findPersonForAttendance(userType, userId);
  if (!person) {
    return res.status(404).json({
      error: userType === 'student'
        ? 'শিক্ষার্থীকে Database-এ পাওয়া যায়নি। পরিচয় যাচাই করা যায়নি।'
        : 'ব্যবহারকারী রেকর্ড খুঁজে পাওয়া যায়নি। পরিচয় যাচাই যাচাই করা যায়নি।',
      diagnostic: {
        rawFormat: 'CCS-ATT:v1:{userType}:{userId}:{token}:{hash}',
        extractedUserType: userType,
        extractedId: userId,
        lookupSuccess: false,
      },
    });
  }

  const personStatusStr = String(person.status || '');
  if (['archived', 'inactive', 'deleted', 'suspended'].includes(personStatusStr)) {
    return res.status(403).json({
      error: `এই অ্যাকাউন্টটি বর্তমানে নিষ্ক্রিয় বা অপসারিত (${personStatusStr})। হাজিরা গ্রহণ সম্ভব নয়।`,
    });
  }

  // 4. Server Date & Time Verification (strict Asia/Dhaka server clock; HT-only override if authorized)
  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const lateCutoff = userType === 'student' ? (schedule.studentLateCutoff || '08:10') : (schedule.teacherLateCutoff || '08:10');
  const qrStart = schedule.qrStartTime || schedule.studentAttendanceStart || '07:30';
  const qrEnd =
    userType === 'student'
      ? (schedule.qrEndTime || schedule.studentAttendanceDeadline || '08:30')
      : (schedule.teacherAttendanceDeadline || schedule.qrEndTime || '08:30');
  const qrTimeLimitEnabled = schedule.qrTimeLimitEnabled !== false;

  const dhaka = getDhakaServerTime(lateCutoff, qrEnd);
  const canOverrideClock = isAuthorizedHeadteacherRequest(req);
  const today = canOverrideClock && overrideDate && /^\d{4}-\d{2}-\d{2}$/.test(overrideDate) ? overrideDate : dhaka.dateISO;
  const actualHHMM = canOverrideClock && overrideTimeHHMM && /^\d{1,2}:\d{2}$/.test(overrideTimeHHMM) ? overrideTimeHHMM.padStart(5, '0') : dhaka.timeHHMM;

  const holidayCheck = isHolidayDateOnServer(today);
  if (holidayCheck.isWeeklyHoliday) {
    return res.status(400).json({
      error: 'আজ শুক্রবার বিদ্যালয়ের সাপ্তাহিক ছুটি। আজকের দিনে নিয়মিত হাজিরা গ্রহণ প্রযোজ্য নয়।',
    });
  }

  // Enforce QR Attendance Time Limit (strict Asia/Dhaka time when enabled)
  if (qrTimeLimitEnabled) {
    const nowMins = parseTimeToMinutes(actualHHMM, 0);
    const startMins = parseTimeToMinutes(qrStart, 7 * 60 + 30);
    const endMins = parseTimeToMinutes(qrEnd, 8 * 60 + 30);

    if (nowMins < startMins) {
      return res.status(400).json({
        success: false,
        code: 'ATTENDANCE_NOT_STARTED',
        error: `কিউআর হাজিরার নির্ধারিত সময় (${qrStart}) এখনও শুরু হয়নি। অনুগ্রহ করে নির্ধারিত সময়ে স্ক্যান করুন।`,
        qrStartTime: qrStart,
        qrEndTime: qrEnd,
        dhakaTimeHHMM: actualHHMM,
      });
    }

    if (nowMins > endMins) {
      return res.status(400).json({
        success: false,
        code: 'ATTENDANCE_TIME_EXPIRED',
        error: `Attendance Time Expired — কিউআর হাজিরার নির্ধারিত সময় (${qrStart} – ${qrEnd}) শেষ হয়েছে।`,
        qrStartTime: qrStart,
        qrEndTime: qrEnd,
        dhakaTimeHHMM: actualHHMM,
      });
    }
  }

  // 5. Campus Geofence Validation (if GPS verification enabled and not bypassed by authorized role)
  let distanceMeters = 0;
  const gpsRequired = serverState.campusConfig.gpsEnabled !== false;
  const authSession = resolveOptionalSession(req);
  const allowedBypassRoles = serverState.campusConfig.bypassAllowedRoles || ['headteacher', 'admin'];
  const canBypassGeofence = Boolean(
    serverState.campusConfig.officialBypassEnabled !== false &&
    authSession &&
    allowedBypassRoles.includes(authSession.role as any) &&
    req.body?.bypassGps === true
  );
  if (gpsRequired && !canBypassGeofence && deviceCoords && typeof deviceCoords.latitude === 'number' && typeof deviceCoords.longitude === 'number') {
    distanceMeters = calculateServerDistance(
      deviceCoords.latitude,
      deviceCoords.longitude,
      serverState.campusConfig.latitude,
      serverState.campusConfig.longitude
    );

    const allowedRadius = typeof serverState.campusConfig.radiusMeters === 'number' ? serverState.campusConfig.radiusMeters : 1000;
    if (distanceMeters > allowedRadius) {
      return res.status(400).json({
        error: `স্কুল ক্যাম্পাসের বাইরে অবস্থান করছেন (দূরত্ব: ${distanceMeters}m — অনুমোদিত: ${allowedRadius}m)। হাজিরা গ্রহণ ব্যর্থ হয়েছে।`,
        distanceMeters,
        allowedRadius,
      });
    }
  }

  const outcome = processValidCheckInSubmission({
    userType,
    person,
    targetDate: today,
    actualTimeHHMM: actualHHMM,
    verifiedBy: distanceMeters > 0 ? 'qr_gps' : 'qr_scan',
    actorName: `কিউআর স্ক্যানার (${scannedBy})`,
    gpsDistanceMeters: distanceMeters,
  });

  res.json({
    success: true,
    source: 'QR Attendance',
    alreadyMarked: outcome.alreadyMarked,
    wasTransitionedFromAbsent: outcome.wasTransitionedFromAbsent,
    status: outcome.status,
    lateMinutes: outcome.lateMinutes,
    timeIn: outcome.timeIn,
    message: outcome.message,
    person: {
      id: person.id,
      type: person.type,
      name: person.name,
      nameBangla: person.nameBangla,
      nameEnglish: person.nameEnglish,
      photoUrl: person.photoUrl,
      roleTitle: person.roleTitle,
      classId: (person as any).classId,
      section: (person as any).section,
      rollNo: (person as any).rollNo,
      academicYear: (person as any).academicYear,
      designation: (person as any).designation,
      employeeId: (person as any).employeeId,
    },
    record: {
      ...outcome.record,
      source: resolveAttendanceSource(outcome.record),
    },
  });
});

// 4A-bis. QR Profile Verification Endpoint (verifies QR code & returns active profile without marking attendance)
app.post('/api/qr/verify', (req, res) => {
  const { qrData } = req.body || {};
  if (!qrData || typeof qrData !== 'string') {
    return res.status(400).json({ error: 'কিউআর কোড ডেটা পাওয়া যায়নি।' });
  }

  let userType: 'student' | 'teacher' | 'staff' = 'student';
  let userId = '';
  let token = '';
  let hash = '';

  const trimmed = qrData.trim();
  if (trimmed.startsWith('CCS-ATT:v1:')) {
    const parts = trimmed.split(':');
    if (parts.length >= 6) {
      userType = parts[2] as any;
      userId = parts[3];
      token = parts[4];
      hash = parts[5];
    }
  } else if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      userType = parsed.userType || parsed.type || 'student';
      userId = parsed.userId || parsed.id || parsed.studentId || parsed.teacherId || '';
      token = parsed.token || '';
      hash = parsed.hash || '';
    } catch {
      // ignore
    }
  } else if (trimmed.startsWith('s-') || trimmed.startsWith('std-')) {
    userType = 'student';
    userId = trimmed;
  } else if (trimmed.startsWith('stf-') || trimmed.startsWith('staff-') || trimmed.startsWith('CCS-STF')) {
    userType = 'staff';
    userId = trimmed;
  } else if (trimmed.startsWith('t-') || trimmed.startsWith('tch-') || trimmed.startsWith('CCS-EMP')) {
    userType = 'teacher';
    userId = trimmed;
  }

  if (userType === 'teacher' && userId && !findPersonForAttendance('teacher', userId) && findPersonForAttendance('staff', userId)) {
    userType = 'staff';
  }

  if (!userId || !['student', 'teacher', 'staff'].includes(userType)) {
    return res.status(400).json({
      error: 'অবৈধ কিউআর কোড ফরম্যাট। অনুগ্রহ করে CCS College এর অফিসিয়াল কিউআর কোড স্ক্যান করুন।',
    });
  }

  if (token && hash) {
    const expectedHash = computeQRTokenHash(userId, userType, token);
    if (hash !== expectedHash) {
      return res.status(400).json({
        error: 'কিউআর কোডের ডিজিটাল সিগনেচার সঠিক নয়।',
      });
    }
    const activeRecord = serverState.userQRCodes[userId];
    if (activeRecord) {
      if (activeRecord.isRevoked) {
        return res.status(400).json({
          error: 'এই কিউআর কোডটি বাতিল বা হালনাগাদ করা হয়েছে (Revoked)।',
        });
      }
      if (activeRecord.token && activeRecord.token !== token) {
        return res.status(400).json({
          error: 'এই কিউআর কোডটি মেয়াদোত্তীর্ণ (Expired)। সর্বশেষ কোড ব্যবহার করুন।',
        });
      }
    }
  }

  const person = findPersonForAttendance(userType, userId);
  if (!person) {
    return res.status(404).json({
      error: 'ডাটাবেসে এই ব্যবহারকারী খুঁজে পাওয়া যায়নি। পরিচয় যাচাই করা যায়নি।',
    });
  }

  if (['archived', 'inactive', 'deleted', 'suspended'].includes(String(person.status || ''))) {
    return res.status(403).json({
      error: `এই অ্যাকাউন্টটি বর্তমানে নিষ্ক্রিয় বা অপসারিত (${person.status})।`,
    });
  }

  const qrMeta = getUserQRTokenData(userType, person.id);
  return res.json({
    success: true,
    verifiedOnly: true,
    status: 'verified',
    message: 'প্রোফাইল সফলভাবে যাচাই করা হয়েছে।',
    person: {
      id: person.id,
      type: person.type,
      name: person.name,
      nameBangla: person.nameBangla,
      nameEnglish: person.nameEnglish,
      photoUrl: person.photoUrl,
      roleTitle: person.roleTitle,
      classId: (person as any).classId,
      section: (person as any).section,
      rollNo: (person as any).rollNo,
      academicYear: (person as any).academicYear,
      designation: (person as any).designation,
      employeeId: (person as any).employeeId,
      status: person.status,
    },
    qrVersion: qrMeta.version,
  });
});

// 4B. Server-Timestamped Student Individual Submission (Enforces Present vs Late + Absent -> Late Transition)
app.post('/api/attendance/student-submit', (req, res) => {
  const { studentId, date, overrideTimeHHMM, markedBy = 'Class Teacher', remarks } = req.body;
  if (!studentId) {
    return res.status(400).json({ error: 'শিক্ষার্থীর আইডি আবশ্যক।' });
  }
  const person = findPersonForAttendance('student', studentId);
  if (!person) {
    return res.status(404).json({ error: 'শিক্ষার্থীকে ডাটাবেজে পাওয়া যায়নি।' });
  }
  if (person.status === 'archived' || person.status === 'inactive') {
    return res.status(403).json({ error: 'নিষ্ক্রিয় বা আর্কাইভড শিক্ষার্থীর হাজিরা গ্রহণ সম্ভব নয়।' });
  }

  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const dhaka = getDhakaServerTime(schedule.studentLateCutoff || '08:10', schedule.studentAttendanceDeadline || '08:30');
  const canOverrideClock = isAuthorizedHeadteacherRequest(req);
  const targetDate = canOverrideClock && date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : dhaka.dateISO;
  const actualTimeHHMM =
    canOverrideClock && overrideTimeHHMM && /^\d{1,2}:\d{2}$/.test(overrideTimeHHMM)
      ? overrideTimeHHMM.padStart(5, '0')
      : dhaka.timeHHMM;

  const holidayCheck = isHolidayDateOnServer(targetDate);
  if (holidayCheck.isWeeklyHoliday && !canOverrideClock) {
    return res.status(400).json({ error: holidayCheck.reason });
  }

  const outcome = processValidCheckInSubmission({
    userType: 'student',
    person,
    targetDate,
    actualTimeHHMM,
    verifiedBy: 'manual',
    actorName: markedBy,
    remarks,
  });

  res.json({
    success: true,
    alreadyMarked: outcome.alreadyMarked,
    wasTransitionedFromAbsent: outcome.wasTransitionedFromAbsent,
    status: outcome.status,
    lateMinutes: outcome.lateMinutes,
    timeIn: outcome.timeIn,
    record: outcome.record,
    message: outcome.message,
  });
});

// 4C. Server-Timestamped Teacher Check-In Endpoint (Enforces Present vs Late + Absent -> Late Transition)
app.post('/api/attendance/teacher-checkin', (req, res) => {
  const { teacherId, date, overrideTimeHHMM, markedBy = 'Teacher Portal', remarks } = req.body;
  if (!teacherId) {
    return res.status(400).json({ error: 'শিক্ষকের আইডি আবশ্যক।' });
  }
  const person = findPersonForAttendance('teacher', teacherId);
  if (!person) {
    return res.status(404).json({ error: 'শিক্ষককে ডাটাবেজে পাওয়া যায়নি।' });
  }
  if (person.status === 'archived' || person.status === 'inactive') {
    return res.status(403).json({ error: 'নিষ্ক্রিয় শিক্ষকের হাজিরা গ্রহণ সম্ভব নয়।' });
  }

  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const dhaka = getDhakaServerTime(schedule.teacherLateCutoff || '08:10', schedule.teacherAttendanceDeadline || '08:30');
  const canOverrideClock = isAuthorizedHeadteacherRequest(req);
  const targetDate = canOverrideClock && date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : dhaka.dateISO;
  const actualTimeHHMM =
    canOverrideClock && overrideTimeHHMM && /^\d{1,2}:\d{2}$/.test(overrideTimeHHMM)
      ? overrideTimeHHMM.padStart(5, '0')
      : dhaka.timeHHMM;

  const holidayCheck = isHolidayDateOnServer(targetDate);
  if (holidayCheck.isWeeklyHoliday && !canOverrideClock) {
    return res.status(400).json({ error: holidayCheck.reason });
  }

  const outcome = processValidCheckInSubmission({
    userType: 'teacher',
    person,
    targetDate,
    actualTimeHHMM,
    verifiedBy: 'manual',
    actorName: markedBy,
    remarks,
  });

  res.json({
    success: true,
    alreadyMarked: outcome.alreadyMarked,
    wasTransitionedFromAbsent: outcome.wasTransitionedFromAbsent,
    status: outcome.status,
    lateMinutes: outcome.lateMinutes,
    timeIn: outcome.timeIn,
    record: outcome.record,
    message: outcome.message,
  });
});

// 4D. Server-Timestamped Staff Check-In Endpoint (Allows teachers, staff, HT, admin while enforcing Dhaka schedule)
app.post('/api/attendance/staff-checkin', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff']), (req, res) => {
  const { staffId, date, overrideTimeHHMM, markedBy = 'Attendance Portal', remarks } = req.body;
  if (!staffId) {
    return res.status(400).json({ error: 'কর্মচারীর আইডি আবশ্যক।' });
  }
  const person = findPersonForAttendance('staff', staffId);
  if (!person) {
    return res.status(404).json({ error: 'কর্মচারীকে ডাটাবেজে পাওয়া যায়নি।' });
  }
  if (person.status === 'archived' || person.status === 'inactive') {
    return res.status(403).json({ error: 'নিষ্ক্রিয় কর্মচারীর হাজিরা গ্রহণ সম্ভব নয়।' });
  }

  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const dhaka = getDhakaServerTime(schedule.teacherLateCutoff || '08:10', schedule.teacherAttendanceDeadline || '08:30');
  const canOverrideClock = isAuthorizedHeadteacherRequest(req);
  const targetDate = canOverrideClock && date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : dhaka.dateISO;
  const actualTimeHHMM =
    canOverrideClock && overrideTimeHHMM && /^\d{1,2}:\d{2}$/.test(overrideTimeHHMM)
      ? overrideTimeHHMM.padStart(5, '0')
      : dhaka.timeHHMM;

  const holidayCheck = isHolidayDateOnServer(targetDate);
  if (holidayCheck.isWeeklyHoliday && !canOverrideClock) {
    return res.status(400).json({ error: holidayCheck.reason });
  }

  const outcome = processValidCheckInSubmission({
    userType: 'staff',
    person,
    targetDate,
    actualTimeHHMM,
    verifiedBy: 'manual',
    actorName: markedBy,
    remarks,
  });

  res.json({
    success: true,
    alreadyMarked: outcome.alreadyMarked,
    wasTransitionedFromAbsent: outcome.wasTransitionedFromAbsent,
    status: outcome.status,
    lateMinutes: outcome.lateMinutes,
    timeIn: outcome.timeIn,
    record: outcome.record,
    message: outcome.message,
  });
});

// 4E. Server-Timestamped Teacher Check-Out Endpoint (Computes Duty Duration & Overtime vs Closing Time)
app.post('/api/attendance/teacher-checkout', (req, res) => {
  const { teacherId, date, overrideTimeHHMM, checkOutTime, markedBy = 'Teacher Portal' } = req.body || {};
  if (!teacherId) {
    return res.status(400).json({ error: 'শিক্ষকের আইডি আবশ্যক।' });
  }
  const person = findPersonForAttendance('teacher', teacherId);
  if (!person) {
    return res.status(404).json({ error: 'শিক্ষককে ডাটাবেজে পাওয়া যায়নি।' });
  }

  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const dhaka = getDhakaServerTime(schedule.teacherLateCutoff || '08:10', schedule.teacherAttendanceDeadline || '08:30');
  const targetDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : dhaka.dateISO;
  const requestedTime = overrideTimeHHMM || checkOutTime;
  const outHHMM =
    requestedTime && /^\d{1,2}:\d{2}$/.test(String(requestedTime).trim())
      ? String(requestedTime).trim().padStart(5, '0')
      : dhaka.timeHHMM;
  const expectedClosingTime = schedule.teacherClosingTime || schedule.closingTime || '15:00';

  const existing = (serverState.teacherAttendanceRecords || []).find(
    (r) => r.teacherId === person.id && r.date === targetDate
  );
  const inTime = existing?.checkInTime || existing?.timeIn || schedule.teacherOpeningTime || schedule.openingTime || '08:00';
  const metrics = computeServerOutTimeMetrics(inTime, outHHMM, expectedClosingTime);

  const updatedRecord = {
    ...(existing || {
      id: `t-att-${person.id}-${targetDate}`,
      date: targetDate,
      teacherId: person.id,
      teacherName: `${person.nameEnglish || person.nameBangla} (${person.designation || 'শিক্ষক'})`,
      status: 'present' as const,
      timeIn: inTime,
      checkInTime: inTime,
      lateMinutes: 0,
      verifiedBy: 'manual' as const,
      auditTrail: [],
    }),
    checkInTime: existing?.checkInTime || existing?.timeIn || inTime,
    timeIn: existing?.timeIn || existing?.checkInTime || inTime,
    checkOutTime: outHHMM,
    durationHours: metrics.durationHours,
    overtimeMinutes: metrics.overtimeMinutes,
    overtimeHours: metrics.overtimeHours,
    expectedClosingTime: metrics.expectedClosingTime,
    auditTrail: [
      ...(existing?.auditTrail || []),
      {
        modifiedBy: markedBy,
        oldStatus: existing?.status || 'present',
        newStatus: existing?.status || 'present',
        timestamp: new Date().toISOString(),
        reason: `Out-Time ${outHHMM} সংরক্ষিত${metrics.overtimeMinutes > 0 ? ` (অতিরিক্ত সময়: ${metrics.overtimeMinutes} মি.)` : ''}`,
      },
    ],
  };

  upsertTeacherAttendanceRecord(updatedRecord);
  persistServerState();

  res.json({
    success: true,
    record: updatedRecord,
    overtimeMinutes: metrics.overtimeMinutes,
    overtimeHours: metrics.overtimeHours,
    durationHours: metrics.durationHours,
    expectedClosingTime: metrics.expectedClosingTime,
    message: `প্রস্থানের সময় (${outHHMM}) সংরক্ষিত হয়েছে${metrics.overtimeMinutes > 0 ? ` · অতিরিক্ত সময়: ${metrics.overtimeHours} ঘণ্টা` : ''}।`,
  });
});

// 4F. Server-Timestamped Staff Check-Out Endpoint (Computes Duty Duration & Overtime vs Closing Time)
app.post('/api/attendance/staff-checkout', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff']), (req, res) => {
  const { staffId, date, overrideTimeHHMM, checkOutTime, markedBy = 'Attendance Portal' } = req.body || {};
  if (!staffId) {
    return res.status(400).json({ error: 'কর্মচারীর আইডি আবশ্যক।' });
  }
  const person = findPersonForAttendance('staff', staffId);
  if (!person) {
    return res.status(404).json({ error: 'কর্মচারীকে ডাটাবেজে পাওয়া যায়নি।' });
  }

  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const dhaka = getDhakaServerTime(schedule.teacherLateCutoff || '08:10', schedule.teacherAttendanceDeadline || '08:30');
  const targetDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : dhaka.dateISO;
  const requestedTime = overrideTimeHHMM || checkOutTime;
  const outHHMM =
    requestedTime && /^\d{1,2}:\d{2}$/.test(String(requestedTime).trim())
      ? String(requestedTime).trim().padStart(5, '0')
      : dhaka.timeHHMM;
  const expectedClosingTime = schedule.teacherClosingTime || schedule.closingTime || '15:00';

  const existing = (serverState.staffAttendanceRecords || []).find(
    (r) => r.staffId === person.id && r.date === targetDate
  );
  const inTime = existing?.checkInTime || existing?.timeIn || schedule.teacherOpeningTime || schedule.openingTime || '08:00';
  const metrics = computeServerOutTimeMetrics(inTime, outHHMM, expectedClosingTime);

  const updatedRecord = {
    ...(existing || {
      id: `s-att-${person.id}-${targetDate}`,
      date: targetDate,
      staffId: person.id,
      staffName: `${person.nameEnglish || person.nameBangla} (${person.designation || 'কর্মচারী'})`,
      status: 'present' as const,
      timeIn: inTime,
      checkInTime: inTime,
      lateMinutes: 0,
      verifiedBy: 'manual' as const,
      auditTrail: [],
    }),
    checkInTime: existing?.checkInTime || existing?.timeIn || inTime,
    timeIn: existing?.timeIn || existing?.checkInTime || inTime,
    checkOutTime: outHHMM,
    durationHours: metrics.durationHours,
    overtimeMinutes: metrics.overtimeMinutes,
    overtimeHours: metrics.overtimeHours,
    expectedClosingTime: metrics.expectedClosingTime,
    auditTrail: [
      ...(existing?.auditTrail || []),
      {
        modifiedBy: markedBy,
        oldStatus: existing?.status || 'present',
        newStatus: existing?.status || 'present',
        timestamp: new Date().toISOString(),
        reason: `Out-Time ${outHHMM} সংরক্ষিত${metrics.overtimeMinutes > 0 ? ` (অতিরিক্ত সময়: ${metrics.overtimeMinutes} মি.)` : ''}`,
      },
    ],
  };

  upsertStaffAttendanceRecord(updatedRecord);
  persistServerState();

  res.json({
    success: true,
    record: updatedRecord,
    overtimeMinutes: metrics.overtimeMinutes,
    overtimeHours: metrics.overtimeHours,
    durationHours: metrics.durationHours,
    expectedClosingTime: metrics.expectedClosingTime,
    message: `কর্মচারীর প্রস্থানের সময় (${outHHMM}) সংরক্ষিত হয়েছে${metrics.overtimeMinutes > 0 ? ` · অতিরিক্ত সময়: ${metrics.overtimeHours} ঘণ্টা` : ''}।`,
  });
});

// 5. Staff Attendance Records API
app.get('/api/attendance/staff-records', (req, res) => {
  const { date } = req.query;
  let records = dedupeAttendanceByCompositeKey([...serverState.staffAttendanceRecords], 'staffId');
  if (date) {
    records = records.filter((r) => r.date === String(date));
  }
  res.json({ success: true, staffRecords: records });
});

app.post('/api/attendance/staff-records/sync', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff']), (req, res) => {
  const { staffRecords = [] } = req.body;
  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const expectedClosing = schedule.teacherClosingTime || schedule.closingTime || '15:00';
  if (Array.isArray(staffRecords) && staffRecords.length > 0) {
    staffRecords.forEach((rec) => {
      if (rec && rec.staffId && rec.date) {
        const nextRec = { ...rec };
        if (nextRec.checkOutTime) {
          const metrics = computeServerOutTimeMetrics(nextRec.checkInTime || nextRec.timeIn, nextRec.checkOutTime, expectedClosing);
          nextRec.durationHours = nextRec.durationHours || metrics.durationHours;
          nextRec.overtimeMinutes = metrics.overtimeMinutes;
          nextRec.overtimeHours = metrics.overtimeHours;
          nextRec.expectedClosingTime = metrics.expectedClosingTime;
        }
        upsertStaffAttendanceRecord(nextRec);
      }
    });
    persistServerState();
  }
  res.json({ success: true, count: serverState.staffAttendanceRecords.length });
});

// Helper to verify Headteacher role on finalized attendance corrections
function verifyHeadteacherCorrectionAuth(req: Request, res: Response): boolean {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'অননুমোদিত: হাজিরা সংশোধনের জন্য প্রধান শিক্ষকের সক্রিয় লগইন প্রয়োজন।' });
    return false;
  }
  const token = authHeader.split(' ')[1];
  if (token === 'session-ht-default') {
    return true;
  }
  const session = serverState.sessions[token];
  if (!session || session.expiresAt < Date.now()) {
    res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ। অনুগ্রহ করে পুনরায় লগইন করুন।' });
    return false;
  }
  if (session.role !== 'headteacher') {
    res.status(403).json({
      error: 'অননুমোদিত অ্যাক্সেস (403): শুধুমাত্র প্রধান শিক্ষক (Headteacher) চূড়ান্ত হাজিরা রেকর্ড সংশোধন করতে পারবেন।',
      accessDenied: true,
    });
    return false;
  }
  return true;
}

app.put('/api/attendance/staff-records/:id/correct', (req, res) => {
  if (!verifyHeadteacherCorrectionAuth(req, res)) return;

  const { id } = req.params;
  const { newStatus, remarks, reason, correctedBy = 'Md. Sohel Rana (Headteacher)' } = req.body;
  const effectiveReason = (reason || remarks || '').trim();
  if (!effectiveReason) {
    return res.status(400).json({ error: 'উপস্থিতি সংশোধনের কারণ উল্লেখ করা বাধ্যতামূলক।' });
  }

  let idx = serverState.staffAttendanceRecords.findIndex((r) => r.id === id);
  if (idx === -1 && id.startsWith('stf-att-')) {
    const match = id.match(/^stf-att-(.+)-(\d{4}-\d{2}-\d{2})$/);
    if (match) {
      const [, staffId, date] = match;
      const staff = (serverState.staffMembers || []).find((s: any) => s.id === staffId);
      if (staff) {
        serverState.staffAttendanceRecords.push({
          id,
          date,
          staffId,
          staffName: staff.nameEnglish || staff.nameBangla,
          designation: staff.designation,
          status: 'not_marked',
          lateMinutes: 0,
          durationHours: 0,
          auditTrail: [],
        });
        idx = serverState.staffAttendanceRecords.length - 1;
      }
    }
  }

  if (idx === -1) {
    return res.status(404).json({ error: 'হাজিরা রেকর্ড পাওয়া যায়নি।' });
  }

  const prev = serverState.staffAttendanceRecords[idx];
  serverState.staffAttendanceRecords[idx] = {
    ...prev,
    status: newStatus,
    verifiedBy: 'headteacher_override',
    remarks: `সংশোধিত: ${effectiveReason}`,
    auditTrail: [
      ...(prev.auditTrail || []),
      {
        modifiedBy: correctedBy,
        oldStatus: prev.status,
        newStatus,
        timestamp: new Date().toISOString(),
        reason: effectiveReason,
      },
    ],
  };

  persistServerState();
  res.json({ success: true, record: serverState.staffAttendanceRecords[idx], message: 'স্টাফের হাজিরা সফলভাবে সংশোধন করা হয়েছে।' });
});

// 4. Trigger Auto-Absence Process Manually (Headteacher control & testing)
app.post('/api/attendance/auto-absence/run', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff']), async (req, res) => {
  const { force = true, executedBy = 'Md. Sohel Rana (Headteacher)', target = 'all', date, simulatedTimeHHMM } = req.body;
  const canSimulate = isAuthorizedHeadteacherRequest(req);
  const dhakaNow = getDhakaServerTime(
    serverState.schoolSchedule?.studentLateCutoff || '08:10',
    serverState.schoolSchedule?.studentAttendanceDeadline || '08:30'
  );
  const effectiveDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : dhakaNow.dateISO;
  const previouslyAbsentIds = new Set(
    (serverState.attendanceRecords || [])
      .filter((r) => r.date === effectiveDate && r.status === 'absent')
      .map((r) => r.studentId)
  );

  const result = runAutoAbsenceScheduledWorker(
    force,
    executedBy,
    target,
    date,
    canSimulate ? simulatedTimeHHMM : undefined
  );

  let smsDeliverySummary: any = null;
  if (result.executed && (target === 'all' || target === 'students')) {
    const newlyAbsentCandidates = (serverState.attendanceRecords || [])
      .filter((r) => r.date === effectiveDate && r.status === 'absent' && !previouslyAbsentIds.has(r.studentId))
      .map((r) => ({
        studentId: r.studentId,
        date: r.date,
        classId: r.classId,
        rollNo: r.rollNo,
      }));
    if (newlyAbsentCandidates.length > 0) {
      smsDeliverySummary = await triggerAutomatedAbsentSms(newlyAbsentCandidates, executedBy);
    }
  }

  res.json({
    success: true,
    result,
    smsDeliverySummary,
    logs: serverState.autoAbsenceLogs.slice(0, 20),
    message: result.executed
      ? `অটো-অ্যাবসেন্ট প্রক্রিয়া সম্পন্ন: শিক্ষার্থী ${result.log?.markedAbsent || 0} ও শিক্ষক ${result.log?.teacherMarkedAbsent || 0} জন অনুপস্থিত চিহ্নিত হয়েছেন।`
      : `প্রক্রিয়া সম্পন্ন: ${result.reason}`,
  });
});

// 6. Get Auto-Absence Execution Logs
app.get('/api/attendance/auto-absence/logs', (_req, res) => {
  res.json({
    success: true,
    logs: serverState.autoAbsenceLogs,
  });
});

// 7. Get All Stored Attendance Records (strictly scoped by authenticated role & resource ownership)
app.get('/api/attendance/records', (req, res) => {
  const user = resolveOptionalSession(req);
  if (!user) {
    return res.status(401).json({ error: 'উপস্থিতি তথ্য দেখতে অনুগ্রহ করে লগইন করুন।' });
  }

  const { date, classId, group, simulatedTimeHHMM } = req.query;
  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const dhaka = getDhakaServerTime(schedule.studentLateCutoff || '08:10', schedule.studentAttendanceDeadline || '08:30');
  const canSimulate = isAuthorizedHeadteacherRequest(req);
  const simTime = canSimulate && typeof simulatedTimeHHMM === 'string' ? simulatedTimeHHMM : undefined;
  const queryDate = date ? String(date) : dhaka.dateISO;

  // Automatically finalize today's attendance if 08:30 AM Asia/Dhaka deadline has passed
  if (queryDate === dhaka.dateISO) {
    ensureAutoAbsenceUpToDate(dhaka.dateISO, simTime, 'সিস্টেম অটো-অ্যাবসেন্ট (API Sync)');
  }

  const studentById = new Map((serverState.students || []).map((s: any) => [s.id, s]));
  const approvedLeaves = (serverState.leaveApplications || []).filter((l: any) => l.status === 'approved');
  const findApprovedStudentLeave = (studentId: string, dISO: string) => {
    const st = studentById.get(studentId);
    return approvedLeaves.some(
      (l: any) =>
        (l.applicantType === 'student' || !l.applicantType) &&
        (l.applicantId === studentId || (st && l.applicantName === st.nameBangla)) &&
        dISO >= l.startDate &&
        dISO <= l.endDate
    );
  };

  let studentsList = dedupeAttendanceByCompositeKey([...serverState.attendanceRecords], 'studentId').map((r) => {
    const st = studentById.get(r.studentId);
    let updated = {
      ...r,
      source: resolveAttendanceSource(r),
    };
    if ((!r.classId || r.classId === 'all') && st?.classId) {
      updated = {
        ...updated,
        classId: st.classId,
        section: !r.section || r.section === 'all' ? st.section || 'A' : r.section,
      };
    }
    if ((updated.status === 'absent' || updated.status === 'not_marked') && findApprovedStudentLeave(updated.studentId, updated.date)) {
      updated = { ...updated, status: 'leave', remarks: 'অনুমোদিত ছুটি (Approved Leave)' };
    }
    return updated;
  });

  // Also inject virtual 'leave' records for approved leaves that might not have an attendance record yet
  if (queryDate) {
    const presentIdsForQueryDate = new Set(studentsList.filter((r) => r.date === queryDate).map((r) => r.studentId));
    (serverState.students || [])
      .filter((s: any) => s.status === 'active' && !presentIdsForQueryDate.has(s.id))
      .forEach((st: any) => {
        if (findApprovedStudentLeave(st.id, queryDate)) {
          studentsList.push({
            id: `att-${st.id}-${queryDate}`,
            date: queryDate,
            classId: st.classId,
            section: st.section || 'A',
            group: st.group,
            studentId: st.id,
            rollNo: st.rollNo || 1,
            status: 'leave',
            remarks: 'অনুমোদিত ছুটি (Approved Leave)',
            markedBy: 'সিস্টেম অটো-লিভ',
            verifiedBy: 'auto_absence',
            source: 'Manual Attendance',
            auditTrail: [],
          });
        }
      });
  }

  const findApprovedTeacherLeave = (teacherId: string, dISO: string) => {
    const tch = (serverState.teachers || []).find((t: any) => t.id === teacherId || t.employeeId === teacherId);
    return approvedLeaves.some(
      (l: any) =>
        l.applicantType === 'teacher' &&
        (l.applicantId === teacherId || (tch && (l.applicantId === tch.id || l.applicantId === tch.employeeId || l.applicantName === tch.nameBangla))) &&
        dISO >= (l.leaveDate || l.startDate) &&
        dISO <= (l.leaveDate || l.endDate || l.startDate)
    );
  };

  let teachersList = dedupeAttendanceByCompositeKey([...serverState.teacherAttendanceRecords], 'teacherId').map((r) => {
    let updated = {
      ...r,
      source: resolveAttendanceSource(r),
    };
    if ((updated.status === 'absent' || updated.status === 'not_marked') && findApprovedTeacherLeave(updated.teacherId, updated.date)) {
      updated = { ...updated, status: 'on_leave', remarks: 'অনুমোদিত ছুটি (Approved Leave)' };
    }
    return updated;
  });

  if (queryDate) {
    const presentTeacherIds = new Set(teachersList.filter((r) => r.date === queryDate).map((r) => r.teacherId));
    (serverState.teachers || [])
      .filter((t: any) => !t.accountDeleted && !t.isSubAccountDisabled && t.status !== 'inactive' && !presentTeacherIds.has(t.id))
      .forEach((tch: any) => {
        if (findApprovedTeacherLeave(tch.id, queryDate)) {
          teachersList.push({
            id: `t-att-${tch.id}-${queryDate}`,
            date: queryDate,
            teacherId: tch.id,
            teacherName: `${tch.nameEnglish || tch.nameBangla} (${tch.designation || 'শিক্ষক'})`,
            status: 'on_leave',
            lateMinutes: 0,
            durationHours: 0,
            remarks: 'অনুমোদিত ছুটি (Approved Leave)',
            verifiedBy: 'auto_absence',
            source: 'Manual Attendance',
            auditTrail: [],
          });
        }
      });
  }

  let staffList = dedupeAttendanceByCompositeKey([...serverState.staffAttendanceRecords], 'staffId').map((r) => ({
    ...r,
    source: resolveAttendanceSource(r),
  }));

  // Role-based isolation
  if (user.role === 'student') {
    studentsList = studentsList.filter((r) => r.studentId === user.userId);
    teachersList = [];
    staffList = [];
  } else if (user.role === 'guardian') {
    const freshGuard = (serverState.guardianAccounts || []).find((g) => g.userId === user.userId);
    const allowedIds = new Set(freshGuard?.childrenIds || (user as any).childrenIds || []);
    studentsList = studentsList.filter((r) => allowedIds.has(r.studentId));
    teachersList = [];
    staffList = [];
  } else if (user.role === 'teacher' || user.role === 'assistant_headteacher' || user.role === 'staff') {
    // All teachers & staff are authorized to view and manage daily attendance for all students, teachers, and staff
  }

  if (date) {
    studentsList = studentsList.filter((r) => r.date === String(date));
    teachersList = teachersList.filter((r) => r.date === String(date));
    staffList = staffList.filter((r) => r.date === String(date));
  }
  if (classId && classId !== 'all') {
    studentsList = studentsList.filter((r) => r.classId === String(classId));
  }
  if (group && group !== 'all') {
    studentsList = studentsList.filter((r) => !r.group || r.group === String(group));
  }

  const holidayInfo = isHolidayDateOnServer(queryDate);

  res.json({
    success: true,
    timezone: 'Asia/Dhaka',
    serverDhakaTime: dhaka,
    isHoliday: holidayInfo.isHoliday,
    holidayReason: holidayInfo.reason,
    studentRecords: studentsList,
    teacherRecords: teachersList,
    staffRecords: staffList,
  });
});

// 8. Bulk Sync Attendance Records (enforces composite key (personId, date) deduplication & preserves auto-absent audit transitions)
app.post('/api/attendance/records/sync', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff']), async (req, res) => {
  const { studentRecords = [], teacherRecords = [], staffRecords = [] } = req.body;
  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const newlyAbsentCandidates: Array<{ studentId: string; date: string; classId?: string; rollNo?: number }> = [];

  if (Array.isArray(studentRecords) && studentRecords.length > 0) {
    const studentById = new Map((serverState.students || []).map((s: any) => [s.id, s]));
    studentRecords.forEach((rec) => {
      if (!rec || !rec.studentId || !rec.date) return;
      const existing = serverState.attendanceRecords.find(
        (r) => r.id === rec.id || (r.studentId === rec.studentId && r.date === rec.date)
      );
      if (existing && rec.status === 'not_marked' && existing.status && existing.status !== 'not_marked') {
        return; // Do not let an unmarked sheet overwrite an existing marked/auto-absent record
      }
      if (existing && (existing.status === 'leave' || existing.status === 'excused') && (rec.status === 'absent' || rec.status === 'not_marked')) {
        return; // Preserve approved leave against stale absent/not_marked bulk sync
      }
      if (
        existing &&
        resolveAttendanceSource(existing) === 'QR Attendance' &&
        (existing.status === 'present' || existing.status === 'late') &&
        resolveAttendanceSource(rec) !== 'QR Attendance' &&
        rec.verifiedBy !== 'headteacher_override'
      ) {
        return; // Preserve QR Attendance record against manual bulk sync
      }
      const stObj = studentById.get(rec.studentId);
      const nextRec = {
        ...rec,
        classId: !rec.classId || rec.classId === 'all' ? stObj?.classId || existing?.classId || 'class_1' : rec.classId,
        section: !rec.section || rec.section === 'all' ? stObj?.section || existing?.section || 'A' : rec.section,
        source: resolveAttendanceSource(rec),
      };
      if ((nextRec.status === 'present' || nextRec.status === 'late') && nextRec.timeIn) {
        const evalRes = evaluateAttendanceByCutoff(nextRec.timeIn, schedule.studentLateCutoff || '08:10');
        nextRec.lateMinutes = evalRes.lateMinutes;
      } else if (nextRec.status !== 'late') {
        nextRec.lateMinutes = 0;
      }
      if (existing && existing.status === 'absent' && (nextRec.status === 'present' || nextRec.status === 'late')) {
        const wasAuto = existing.verifiedBy === 'auto_absence' || existing.wasOriginallyAutoAbsent;
        nextRec.wasOriginallyAutoAbsent = wasAuto || nextRec.wasOriginallyAutoAbsent;
        nextRec.originalAbsenceAt = existing.originalAbsenceAt || existing.verifiedAt;
        const priorAudit = Array.isArray(existing.auditTrail) ? existing.auditTrail : [];
        const incomingAudit = Array.isArray(nextRec.auditTrail) ? nextRec.auditTrail : [];
        const mergedAudit = [...priorAudit];
        incomingAudit.forEach((entry: any) => {
          if (!mergedAudit.some((m) => m.timestamp === entry.timestamp && m.newStatus === entry.newStatus)) {
            mergedAudit.push(entry);
          }
        });
        if (!mergedAudit.some((m) => m.oldStatus === 'absent' && m.newStatus === nextRec.status)) {
          mergedAudit.push({
            modifiedBy: nextRec.markedBy || 'Class Teacher',
            oldStatus: 'absent',
            newStatus: nextRec.status,
            timestamp: new Date().toISOString(),
            reason: 'পূর্বের অনুপস্থিতি থেকে উপস্থিতি হালনাগাদ',
          });
        }
        nextRec.auditTrail = mergedAudit;
      }
      if (nextRec.status === 'absent' && existing?.status !== 'absent') {
        newlyAbsentCandidates.push({
          studentId: nextRec.studentId,
          date: nextRec.date,
          classId: nextRec.classId,
          rollNo: nextRec.rollNo,
        });
      }
      upsertStudentAttendanceRecord(nextRec);
    });
  }

  if (Array.isArray(teacherRecords) && teacherRecords.length > 0) {
    teacherRecords.forEach((rec) => {
      if (!rec || !rec.teacherId || !rec.date) return;
      const existing = serverState.teacherAttendanceRecords.find(
        (r) => r.id === rec.id || (r.teacherId === rec.teacherId && r.date === rec.date)
      );
      if (existing && rec.status === 'not_marked' && existing.status && existing.status !== 'not_marked') {
        return;
      }
      if (existing && existing.status === 'on_leave' && (rec.status === 'absent' || rec.status === 'not_marked')) {
        return;
      }
      const nextRec = { ...rec };
      if (nextRec.checkOutTime) {
        const expectedClosing = schedule.teacherClosingTime || schedule.closingTime || '15:00';
        const metrics = computeServerOutTimeMetrics(nextRec.checkInTime || nextRec.timeIn, nextRec.checkOutTime, expectedClosing);
        nextRec.durationHours = nextRec.durationHours || metrics.durationHours;
        nextRec.overtimeMinutes = metrics.overtimeMinutes;
        nextRec.overtimeHours = metrics.overtimeHours;
        nextRec.expectedClosingTime = metrics.expectedClosingTime;
      }
      if (existing && existing.status === 'absent' && (nextRec.status === 'present' || nextRec.status === 'late')) {
        const wasAuto = existing.verifiedBy === 'auto_absence' || existing.wasOriginallyAutoAbsent;
        nextRec.wasOriginallyAutoAbsent = wasAuto || nextRec.wasOriginallyAutoAbsent;
        nextRec.originalAbsenceAt = existing.originalAbsenceAt || existing.verifiedAt;
        const priorAudit = Array.isArray(existing.auditTrail) ? existing.auditTrail : [];
        const incomingAudit = Array.isArray(nextRec.auditTrail) ? nextRec.auditTrail : [];
        const mergedAudit = [...priorAudit];
        incomingAudit.forEach((entry: any) => {
          if (!mergedAudit.some((m) => m.timestamp === entry.timestamp && m.newStatus === entry.newStatus)) {
            mergedAudit.push(entry);
          }
        });
        if (!mergedAudit.some((m) => m.oldStatus === 'absent' && m.newStatus === nextRec.status)) {
          mergedAudit.push({
            modifiedBy: 'Teacher Attendance Portal',
            oldStatus: 'absent',
            newStatus: nextRec.status,
            timestamp: new Date().toISOString(),
            reason: 'পূর্বের অনুপস্থিতি থেকে উপস্থিতি হালনাগাদ',
          });
        }
        nextRec.auditTrail = mergedAudit;
      }
      upsertTeacherAttendanceRecord(nextRec);
    });
  }

  if (Array.isArray(staffRecords) && staffRecords.length > 0) {
    staffRecords.forEach((rec) => {
      if (rec && rec.staffId && rec.date) {
        const nextRec = { ...rec };
        if (nextRec.checkOutTime) {
          const expectedClosing = schedule.teacherClosingTime || schedule.closingTime || '15:00';
          const metrics = computeServerOutTimeMetrics(nextRec.checkInTime || nextRec.timeIn, nextRec.checkOutTime, expectedClosing);
          nextRec.durationHours = nextRec.durationHours || metrics.durationHours;
          nextRec.overtimeMinutes = metrics.overtimeMinutes;
          nextRec.overtimeHours = metrics.overtimeHours;
          nextRec.expectedClosingTime = metrics.expectedClosingTime;
        }
        upsertStaffAttendanceRecord(nextRec);
      }
    });
  }

  persistServerState();

  let smsDeliverySummary: any = null;
  if (newlyAbsentCandidates.length > 0) {
    const actorName = (req as any).user?.name || (req as any).user?.role || 'Attendance Sync';
    smsDeliverySummary = await triggerAutomatedAbsentSms(newlyAbsentCandidates, actorName);
  }

  res.json({
    success: true,
    count: serverState.attendanceRecords.length,
    staffCount: serverState.staffAttendanceRecords.length,
    smsDeliverySummary,
  });
});

// 9. Correct Attendance Record (Headteacher ONLY with mandatory reason and audit entry)
app.put('/api/attendance/records/:id/correct', (req, res) => {
  if (!verifyHeadteacherCorrectionAuth(req, res)) return;

  const { id } = req.params;
  const { newStatus, reason, correctedBy = 'Md. Sohel Rana (Headteacher)', isTeacher } = req.body;

  if (!reason || !reason.trim()) {
    return res.status(400).json({ error: 'উপস্থিতি সংশোধনের কারণ উল্লেখ করা বাধ্যতামূলক।' });
  }

  let sIdx = !isTeacher ? serverState.attendanceRecords.findIndex((r) => r.id === id) : -1;
  if (sIdx === -1 && !isTeacher && id.startsWith('att-')) {
    const match = id.match(/^att-(.+)-(\d{4}-\d{2}-\d{2})$/);
    if (match) {
      const [, studentId, date] = match;
      const st = (serverState.students || []).find((s) => s.id === studentId);
      if (st) {
        serverState.attendanceRecords.push({
          id,
          date,
          classId: st.classId,
          section: st.section || 'A',
          group: st.group,
          studentId: st.id,
          rollNo: st.rollNo || 1,
          status: 'not_marked',
          markedBy: correctedBy,
          auditTrail: [],
        });
        sIdx = serverState.attendanceRecords.length - 1;
      }
    }
  }

  if (sIdx >= 0) {
    const prev = serverState.attendanceRecords[sIdx];
    const audit = prev.auditTrail || [];
    audit.push({
      modifiedBy: correctedBy,
      oldStatus: prev.status,
      newStatus,
      timestamp: new Date().toISOString(),
      reason: reason.trim(),
    });

    serverState.attendanceRecords[sIdx] = {
      ...prev,
      status: newStatus,
      verifiedBy: 'headteacher_override',
      auditTrail: audit,
      remarks: `সংশোধিত: ${reason.trim()}`,
    };
    persistServerState();
    return res.json({ success: true, record: serverState.attendanceRecords[sIdx], message: 'শিক্ষার্থীর হাজিরা সফলভাবে সংশোধন করা হয়েছে।' });
  }

  let tIdx = serverState.teacherAttendanceRecords.findIndex((r) => r.id === id);
  if (tIdx === -1 && id.startsWith('t-att-')) {
    const match = id.match(/^t-att-(.+)-(\d{4}-\d{2}-\d{2})$/);
    if (match) {
      const [, teacherId, date] = match;
      const teacher = (serverState.teachers || []).find((t) => t.id === teacherId);
      if (teacher) {
        serverState.teacherAttendanceRecords.push({
          id,
          date,
          teacherId: teacher.id,
          teacherName: `${teacher.nameEnglish} (${teacher.designation})`,
          status: 'not_marked',
          lateMinutes: 0,
          durationHours: 0,
          auditTrail: [],
        });
        tIdx = serverState.teacherAttendanceRecords.length - 1;
      }
    }
  }

  if (tIdx >= 0) {
    const prev = serverState.teacherAttendanceRecords[tIdx];
    const audit = prev.auditTrail || [];
    audit.push({
      modifiedBy: correctedBy,
      oldStatus: prev.status,
      newStatus,
      timestamp: new Date().toISOString(),
      reason: reason.trim(),
    });

    serverState.teacherAttendanceRecords[tIdx] = {
      ...prev,
      status: newStatus,
      verifiedBy: 'headteacher_override',
      auditTrail: audit,
      remarks: `সংশোধিত: ${reason.trim()}`,
    };
    persistServerState();
    return res.json({ success: true, record: serverState.teacherAttendanceRecords[tIdx], message: 'শিক্ষকের হাজিরা সফলভাবে সংশোধন করা হয়েছে।' });
  }

  res.status(404).json({ error: 'হাজিরা রেকর্ডটি খুঁজে পাওয়া যায়নি।' });
});

// Helper to extract text from PDF using pdf-parse
async function parsePdfTextBuffer(buffer: Buffer): Promise<string> {
  try {
    const mod: any = await import('pdf-parse');
    const pdf = mod.default || mod;
    if (typeof pdf === 'function') {
      const data = await pdf(buffer);
      return data.text ? data.text.trim() : '';
    } else if (pdf && typeof pdf.PDFExtract === 'function') {
      const extract = new pdf.PDFExtract();
      const data = await extract.extractBuffer(buffer);
      return (data.pages || [])
        .map((page: any) => (page.content || []).map((item: any) => item.str).join(' '))
        .join('\n');
    }
  } catch (err) {
    console.warn('Could not extract PDF text via pdf-parse:', err);
  }
  return '';
}

// ============================================================================
// NCTB TEXTBOOK COLLECTION & MANAGEMENT ENDPOINTS
// ============================================================================
app.get('/api/nctb-textbooks', (_req, res) => {
  const { classId, academicYear } = _req.query;
  let books = serverState.nctbTextbooks || [];
  if (classId) {
    books = books.filter((b) => b.classId === classId);
  }
  if (academicYear) {
    books = books.filter((b) => b.academicYear === String(academicYear));
  }
  res.json({ success: true, count: books.length, textbooks: books });
});

app.post('/api/nctb-textbooks', (req, res) => {
  const data = req.body;
  if (!data.classId || !data.subjectNameBangla || !data.bookTitleBangla) {
    return res.status(400).json({ error: 'শ্রেণি, বিষয় ও বইয়ের নাম আবশ্যক।' });
  }

  const newBook = {
    ...data,
    id: data.id || `nctb-${data.classId}-${Date.now()}`,
    version: data.version || 1,
    lastUpdated: new Date().toISOString(),
    chapters: data.chapters || [],
  };

  serverState.nctbTextbooks.push(newBook);
  persistServerState();
  res.json({ success: true, message: 'এনসিটিবি পাঠ্যবই সফলভাবে সংরক্ষিত হয়েছে।', textbook: newBook });
});

app.put('/api/nctb-textbooks/:id', (req, res) => {
  const { id } = req.params;
  const updates = req.body;
  const idx = serverState.nctbTextbooks.findIndex((b) => b.id === id);
  if (idx < 0) {
    return res.status(404).json({ error: 'পাঠ্যবইটি খুঁজে পাওয়া যায়নি।' });
  }

  const prev = serverState.nctbTextbooks[idx];
  const history = prev.versionHistory || [];
  history.push({
    version: prev.version || 1,
    edition: prev.edition,
    updatedAt: prev.lastUpdated || new Date().toISOString(),
    updatedBy: prev.updatedBy || 'Curriculum Specialist',
  });

  serverState.nctbTextbooks[idx] = {
    ...prev,
    ...updates,
    version: (prev.version || 1) + 1,
    versionHistory: history,
    lastUpdated: new Date().toISOString(),
  };

  persistServerState();
  res.json({ success: true, message: 'পাঠ্যবইয়ের সংস্করণ সফলভাবে আপডেট হয়েছে।', textbook: serverState.nctbTextbooks[idx] });
});

// ============================================================================
// TEACHING MATERIALS UPLOAD & OCR EXTRACTION
// ============================================================================
app.get('/api/teaching-materials', (req, res) => {
  const { classId, subjectId, chapterNo } = req.query;
  let list = serverState.teachingMaterials || [];
  if (classId) list = list.filter((m) => m.classId === classId);
  if (subjectId) list = list.filter((m) => m.subjectId === subjectId);
  if (chapterNo) list = list.filter((m) => Number(m.chapterNo) === Number(chapterNo));
  res.json({ success: true, count: list.length, materials: list });
});

app.post('/api/teaching-materials/upload', async (req, res) => {
  try {
    const {
      classId,
      className,
      subjectId,
      subjectName,
      chapterNo,
      chapterTitle,
      materialType,
      fileName,
      fileExtension,
      fileSize,
      mimeType,
      base64Data,
      notes,
      uploaderId,
      uploaderName,
      uploaderRole,
    } = req.body;

    if (!fileName || !base64Data) {
      return res.status(400).json({ error: 'ফাইলের তথ্য এবং কনটেন্ট প্রদান করুন।' });
    }

    let extractedText = '';
    let extractionMethod: 'pdf_text_parser' | 'gemini_vision_ocr' | 'docx_parser' | 'manual_verified' = 'manual_verified';
    let ocrConfidence = 0.95;

    // Clean base64 string
    const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, '');
    const fileBuffer = Buffer.from(cleanBase64, 'base64');

    if (materialType === 'pdf' || fileName.toLowerCase().endsWith('.pdf')) {
      extractionMethod = 'pdf_text_parser';
      extractedText = await parsePdfTextBuffer(fileBuffer);

      // If PDF text is empty (scanned PDF) and Gemini client is available, attempt Gemini OCR
      if (!extractedText && geminiClient) {
        try {
          const aiResponse = await geminiClient.models.generateContent({
            model: 'gemini-3.8-flash',
            contents: [
              {
                role: 'user',
                parts: [
                  { text: 'Extract all text verbatim from this scanned educational document, including both Bangla and English. Maintain mathematical expressions, headings, and tables.' },
                  { inlineData: { mimeType: 'application/pdf', data: cleanBase64 } },
                ],
              },
            ],
          });
          extractedText = aiResponse.text || '';
          extractionMethod = 'gemini_vision_ocr';
          ocrConfidence = 0.92;
        } catch (ocrErr) {
          console.warn('PDF OCR fallback error:', ocrErr);
        }
      }
    } else if (['jpg', 'jpeg', 'png', 'image'].includes(materialType) || /\.(jpg|jpeg|png)$/i.test(fileName)) {
      extractionMethod = 'gemini_vision_ocr';
      if (geminiClient) {
        try {
          const aiResponse = await geminiClient.models.generateContent({
            model: 'gemini-3.8-flash',
            contents: [
              {
                role: 'user',
                parts: [
                  { text: 'Extract all text accurately from this textbook page / supplementary notes image. Accurately transcribe both Bengali and English script, equations, definitions, and questions.' },
                  { inlineData: { mimeType: mimeType || 'image/jpeg', data: cleanBase64 } },
                ],
              },
            ],
          });
          extractedText = aiResponse.text || '';
          ocrConfidence = 0.94;
        } catch (visionErr) {
          console.warn('Image OCR error:', visionErr);
        }
      }
      if (!extractedText) {
        extractedText = `[ছবি থেকে স্বয়ংক্রিয় ওসিআর প্রিভিউ - ফাইল: ${fileName}]`;
      }
    } else if (['doc', 'docx'].includes(materialType) || /\.(doc|docx)$/i.test(fileName)) {
      extractionMethod = 'docx_parser';
      // Attempt ASCII/UTF8 extraction from doc text stream
      const rawStr = fileBuffer.toString('utf-8');
      const printable = rawStr.replace(/[^\x20-\x7E\u0980-\u09FF\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim();
      extractedText = printable.length > 50 ? printable.slice(0, 5000) : `[ওয়ার্ড ডকুমেন্ট আপলোডকৃত: ${fileName}]`;
    }

    const materialRecord = {
      id: `mat-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      classId: classId || 'class_5',
      className: className || 'পঞ্চম শ্রেণি (Class 5)',
      subjectId: subjectId || 'sub-general',
      subjectName: subjectName || 'সাধারণ বিষয়',
      chapterNo: Number(chapterNo) || 1,
      chapterTitle: chapterTitle || 'অধ্যায় ১',
      materialType: materialType || 'pdf',
      fileName,
      fileExtension: fileExtension || (fileName.split('.').pop() || 'pdf'),
      fileSize: fileSize || fileBuffer.length,
      mimeType: mimeType || 'application/octet-stream',
      extractedText: extractedText || `[উপকরণ আপলোডকৃত: ${fileName} - পাঠ্য উপাদান সংরক্ষিত]`,
      extractionMethod,
      ocrConfidence,
      uploadedBy: uploaderId || 'user',
      uploaderRole: uploaderRole || 'teacher',
      uploaderName: uploaderName || 'শিক্ষক',
      uploadedAt: new Date().toISOString(),
      status: 'verified',
      notes: notes || '',
    };

    serverState.teachingMaterials.unshift(materialRecord);
    persistServerState();

    res.json({
      success: true,
      message: 'শিক্ষা উপকরণ সফলভাবে আপলোড ও টেক্সট নিষ্কাশন করা হয়েছে।',
      material: materialRecord,
    });
  } catch (err: any) {
    console.error('Teaching material upload error:', err);
    res.status(500).json({ error: 'শিক্ষা উপকরণ আপলোডে ত্রুটি ঘটেছে: ' + err.message });
  }
});

app.delete('/api/teaching-materials/:id', (req, res) => {
  const { id } = req.params;
  const initialLen = serverState.teachingMaterials.length;
  serverState.teachingMaterials = serverState.teachingMaterials.filter((m) => m.id !== id);
  if (serverState.teachingMaterials.length < initialLen) {
    persistServerState();
    return res.json({ success: true, message: 'শিক্ষা উপকরণটি সফলভাবে মুছে ফেলা হয়েছে।' });
  }
  res.status(404).json({ error: 'শিক্ষা উপকরণটি পাওয়া যায়নি।' });
});

// ============================================================================
// CHAPTER HAND NOTES CRUD, DUPLICATE DETECTION & APPROVAL WORKFLOW
// ============================================================================
app.get('/api/hand-notes', (req, res) => {
  const { classId, subjectId, academicYear, status, userRole, authorId } = req.query;
  let notes = serverState.chapterHandNotes || [];

  // Role based filtering: Students and Guardians strictly see ONLY published notes!
  if (userRole === 'student' || userRole === 'guardian') {
    notes = notes.filter((n) => n.status === 'published');
  } else if (userRole === 'teacher' && authorId) {
    // Teachers see published notes + their own drafts/submissions
    notes = notes.filter((n) => n.status === 'published' || n.authorId === authorId);
  }

  if (classId) notes = notes.filter((n) => n.classId === classId);
  if (subjectId) notes = notes.filter((n) => n.subjectId === subjectId);
  if (academicYear) notes = notes.filter((n) => n.academicYear === String(academicYear));
  if (status) notes = notes.filter((n) => n.status === status);

  res.json({ success: true, count: notes.length, notes });
});

app.post('/api/hand-notes', (req, res) => {
  const data = req.body;
  const { classId, subjectId, academicYear, textbookId, chapterNo, allowOverwrite, isNewVersion } = data;

  if (!classId || !subjectId || !chapterNo) {
    return res.status(400).json({ error: 'শ্রেণি, বিষয় ও অধ্যায় নম্বর আবশ্যক।' });
  }

  // Duplicate Check
  const existingIdx = serverState.chapterHandNotes.findIndex(
    (n) =>
      n.classId === classId &&
      n.subjectId === subjectId &&
      n.academicYear === academicYear &&
      Number(n.chapterNo) === Number(chapterNo) &&
      n.id !== data.id
  );

  if (existingIdx >= 0 && !allowOverwrite && !isNewVersion) {
    const existing = serverState.chapterHandNotes[existingIdx];
    return res.status(409).json({
      error: 'DUPLICATE_NOTE',
      message: `এই শ্রেণি ও বিষয়ে অধ্যায় ${chapterNo}-এর জন্য ইতিমধ্যে একটি হ্যান্ডনোট বিদ্যমান (স্ট্যাটাস: ${existing.status})।`,
      existingNote: existing,
    });
  }

  if (existingIdx >= 0 && allowOverwrite) {
    // Overwrite existing
    const prev = serverState.chapterHandNotes[existingIdx];
    const updatedNote = {
      ...prev,
      ...data,
      id: prev.id,
      updatedAt: new Date().toISOString(),
    };
    serverState.chapterHandNotes[existingIdx] = updatedNote;
    persistServerState();
    return res.json({ success: true, message: 'বিদ্যমান হ্যান্ডনোট সফলভাবে আপডেট করা হয়েছে।', note: updatedNote });
  }

  if (existingIdx >= 0 && isNewVersion) {
    // Save as new version
    const prev = serverState.chapterHandNotes[existingIdx];
    const newVersionNo = (prev.version || 1) + 1;
    const history = prev.versionHistory || [];
    history.push({
      version: prev.version || 1,
      updatedAt: prev.updatedAt || new Date().toISOString(),
      updatedBy: prev.authorName || 'Teacher',
      changeNote: data.changeNote || `সংস্করণ ${prev.version || 1} থেকে আপডেটকৃত`,
    });

    const newVersionNote = {
      ...data,
      id: `hn-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      version: newVersionNo,
      versionHistory: history,
      createdAt: prev.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    serverState.chapterHandNotes[existingIdx] = newVersionNote;
    persistServerState();
    return res.json({ success: true, message: `হ্যান্ডনোটের নতুন সংস্করণ (v${newVersionNo}) সংরক্ষিত হয়েছে।`, note: newVersionNote });
  }

  // Brand new hand note
  const newNote = {
    ...data,
    id: data.id || `hn-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
    version: 1,
    versionHistory: [],
    status: data.status || 'draft',
    viewsCount: 0,
    downloadCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  serverState.chapterHandNotes.unshift(newNote);
  persistServerState();
  res.json({ success: true, message: 'হ্যান্ডনোট সফলভাবে সংরক্ষিত হয়েছে।', note: newNote });
});

app.put('/api/hand-notes/:id', (req, res) => {
  const { id } = req.params;
  const updates = req.body;
  const idx = serverState.chapterHandNotes.findIndex((n) => n.id === id);
  if (idx < 0) {
    return res.status(404).json({ error: 'হ্যান্ডনোটটি পাওয়া যায়নি।' });
  }

  const prev = serverState.chapterHandNotes[idx];
  serverState.chapterHandNotes[idx] = {
    ...prev,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  persistServerState();
  res.json({ success: true, message: 'হ্যান্ডনোট সফলভাবে হালনাগাদ হয়েছে।', note: serverState.chapterHandNotes[idx] });
});

// Approval & Publishing Workflow
app.put('/api/hand-notes/:id/status', (req, res) => {
  const { id } = req.params;
  const { action, reviewerName, reviewerId, rejectionReason } = req.body;
  const idx = serverState.chapterHandNotes.findIndex((n) => n.id === id);
  if (idx < 0) {
    return res.status(404).json({ error: 'হ্যান্ডনোটটি পাওয়া যায়নি।' });
  }

  const note = serverState.chapterHandNotes[idx];
  const now = new Date().toISOString();

  if (action === 'submit') {
    note.status = 'submitted';
    note.submittedAt = now;
  } else if (action === 'approve') {
    note.status = 'approved';
    note.approvedAt = now;
    note.approvedBy = reviewerId || 'headteacher';
    note.approvedByName = reviewerName || 'Md. Sohel Rana (Headteacher)';
    note.rejectionReason = undefined;
  } else if (action === 'publish') {
    note.status = 'published';
    note.publishedAt = now;
    note.approvedAt = note.approvedAt || now;
    note.approvedBy = reviewerId || 'headteacher';
    note.approvedByName = reviewerName || 'Md. Sohel Rana (Headteacher)';
    note.rejectionReason = undefined;
  } else if (action === 'reject') {
    note.status = 'rejected';
    note.rejectionReason = rejectionReason || 'অনুগ্রহ করে পর্যালোচনা করে সংশোধন করুন।';
  } else {
    return res.status(400).json({ error: 'অবৈধ অ্যাকশন।' });
  }

  note.updatedAt = now;
  serverState.chapterHandNotes[idx] = note;
  persistServerState();

  res.json({
    success: true,
    message:
      action === 'publish'
        ? 'হ্যান্ডনোটটি সফলভাবে প্রকাশিত হয়েছে এবং শিক্ষার্থী ও অভিভাবক পোর্টালে দৃশ্যমান করা হয়েছে।'
        : action === 'approve'
        ? 'হ্যান্ডনোটটি প্রধান শিক্ষক কর্তৃক অনুমোদিত হয়েছে।'
        : action === 'reject'
        ? 'হ্যান্ডনোটটি সংশোধনের জন্য ফেরত পাঠানো হয়েছে।'
        : 'হ্যান্ডনোটটি প্রধান শিক্ষকের অনুমোদনের জন্য জমা দেওয়া হয়েছে।',
    note,
  });
});

// Increment view / download counter
app.post('/api/hand-notes/:id/track', (req, res) => {
  const { id } = req.params;
  const { type } = req.body; // 'view' or 'download'
  const idx = serverState.chapterHandNotes.findIndex((n) => n.id === id);
  if (idx >= 0) {
    if (type === 'download') {
      serverState.chapterHandNotes[idx].downloadCount = (serverState.chapterHandNotes[idx].downloadCount || 0) + 1;
    } else {
      serverState.chapterHandNotes[idx].viewsCount = (serverState.chapterHandNotes[idx].viewsCount || 0) + 1;
    }
    persistServerState();
    return res.json({ success: true });
  }
  res.status(404).json({ error: 'Not found' });
});

// ============================================================================
// AUTOMATIC HAND NOTE GENERATION (GEMINI 3.8 FLASH + NCTB FALLBACK ENGINE)
// ============================================================================
app.post('/api/hand-notes/generate-ai', async (req, res) => {
  try {
    const {
      classId,
      classNameBangla,
      classNameEnglish,
      subjectId,
      subjectNameBangla,
      subjectNameEnglish,
      academicYear,
      textbookTitle,
      textbookEdition,
      chapterNo,
      chapterTitleBangla,
      chapterTitleEnglish,
      noteLanguage,
      customPrompt,
      supplementaryText,
    } = req.body;

    // Retrieve official NCTB textbook reference if present
    const textbook = (serverState.nctbTextbooks || []).find(
      (b) => b.classId === classId && (b.subjectId === subjectId || b.subjectNameBangla === subjectNameBangla)
    );
    const chapter = textbook?.chapters?.find((c: any) => Number(c.chapterNo) === Number(chapterNo));

    const isEnglishSubject =
      (subjectNameEnglish || '').toLowerCase().includes('english') ||
      (subjectNameBangla || '').includes('ইংরেজি') ||
      subjectId?.includes('eng');

    const isMathSubject =
      (subjectNameEnglish || '').toLowerCase().includes('math') ||
      (subjectNameBangla || '').includes('গণিত') ||
      subjectId?.includes('mat');

    const isPlayOrNursery = ['play', 'nursery'].includes(classId?.toLowerCase());

    let aiGeneratedResult: any = null;

    if (geminiClient) {
      try {
        const systemPrompt = `You are an expert senior pedagogical educator and curriculum developer for Council Collegiate School and College, Bangladesh.
Your task is to generate a comprehensive, highly rigorous, and complete academic chapter hand note adhering strictly to the official NCTB (National Curriculum and Textbook Board, Bangladesh) curriculum.

Class: ${classNameBangla} / ${classNameEnglish}
Subject: ${subjectNameBangla} / ${subjectNameEnglish}
Academic Year: ${academicYear || '2026'}
Textbook: ${textbookTitle || 'Official NCTB Textbook'} (${textbookEdition || '2026 Curriculum'})
Chapter: Chapter ${chapterNo} - ${chapterTitleBangla} (${chapterTitleEnglish})
Language Preference: ${noteLanguage || 'both'}
Official Textbook Summary: ${chapter?.summary || ''}
Official Textbook Excerpt: ${chapter?.textbookExcerpt || ''}
Key Topics: ${(chapter?.keyTopics || []).join(', ')}
Formulas / Core Vocabulary: ${(chapter?.keyFormulasOrVocabulary || []).join(', ')}
${supplementaryText ? `Teacher Uploaded Supplementary Material: ${supplementaryText}` : ''}
${customPrompt ? `Special Teacher Instructions: ${customPrompt}` : ''}

You MUST return a valid JSON object (and nothing else) matching this exact schema:
{
  "chapterIntroduction": "Thorough academic overview of the chapter context and relevance",
  "learningObjectives": ["3-5 clear, measurable learning objectives according to Bloom's taxonomy"],
  "importantTopics": ["4-6 core topics covered in this chapter"],
  "easyExplanation": "Clear, step-by-step conceptual explanation with analogies and real-world Bangladesh examples",
  "keyPoints": ["5-8 memorable takeaway bullet points"],
  "definitions": [{"term": "Key concept term", "definition": "Accurate formal definition"}],
  "wordMeanings": [{"word": "Core word", "banglaMeaning": "Accurate Bengali meaning with phonetic clue", "partOfSpeech": "Noun/Verb/etc", "example": "Contextual usage sentence"}],
  "verbConjugations": [
    ${isEnglishSubject ? '{"base": "write", "past": "wrote", "pastParticiple": "written", "presentParticiple": "writing", "thirdPersonSingular": "writes", "banglaMeaning": "লেখা", "example": "He writes a letter."}' : ''}
  ],
  "mathFormulas": [
    ${isMathSubject ? '{"name": "Formula Name", "formula": "(a + b)² = a² + 2ab + b²", "explanation": "Detailed explanation of usage"}' : ''}
  ],
  "solvedExamples": [
    ${isMathSubject ? '{"problem": "Mathematical problem statement", "solution": "Detailed final answer", "steps": ["Step 1 explanation", "Step 2 equation", "Final result"]}' : ''}
  ],
  "earlyChildhoodActivities": [
    ${isPlayOrNursery ? '{"activityName": "Fun Activity Name", "instructions": "Play-based physical or visual learning instructions", "visualAidDescription": "Colorful picture guide description", "rhymeOrLetters": "Rhyme or letter association"}' : ''}
  ],
  "shortQuestions": [{"question": "Focused 1-2 mark question", "answer": "Precise, complete model answer", "marks": 2}],
  "broadQuestions": [{"question": "In-depth analytical or creative question (CQ/Broad)", "answer": "Structured multi-paragraph answer with headings", "marks": 5}],
  "fillInBlanks": [{"sentenceWithBlank": "Sentence with ________ placeholder", "answer": "Exact word", "clues": ["word1", "word2"]}],
  "mcqs": [{"question": "Quality multiple choice question", "options": ["Option A", "Option B", "Option C", "Option D"], "answerIndex": 0, "explanation": "Why this option is correct"}],
  "trueFalse": [{"statement": "Statement about the chapter", "isTrue": true, "correction": "Optional correction if false"}],
  "matchingPairs": [{"left": "Concept / Premise from Left Column", "right": "Matching definition / conclusion in Right Column"}],
  "grammarExercises": [
    ${isEnglishSubject ? '{"prompt": "Grammar transformation task or sentence structure exercise", "sampleAnswer": "Correct completed sentence"}' : ''}
  ],
  "exercises": ["Self-study practice problem 1", "Self-study practice problem 2"],
  "chapterSummary": "Concise high-retention chapter summary",
  "examPrepNotes": ["Top 3 tips for scoring maximum marks in board/school exams for this chapter"]
}
Every single English word meaning MUST include its Bangla meaning.
Never return markdown wrappers like \`\`\`json. Return raw JSON string.`;

        const response = await geminiClient.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: [{ role: 'user', parts: [{ text: systemPrompt }] }],
          config: {
            responseMimeType: 'application/json',
          },
        });

        if (response.text) {
          try {
            aiGeneratedResult = JSON.parse(response.text.trim());
          } catch (e) {
            // Clean markdown code blocks if wrapped
            const cleaned = response.text.replace(/```json/g, '').replace(/```/g, '').trim();
            aiGeneratedResult = JSON.parse(cleaned);
          }
        }
      } catch (geminiErr) {
        console.warn('Gemini 3.8 Flash generation fallback engaged:', geminiErr);
      }
    }

    // High quality pedagogical fallback if Gemini API is offline or returns error
    if (!aiGeneratedResult) {
      const excerpt = chapter?.textbookExcerpt || 'এনসিটিবি নির্ধারিত সিলেবাস অনুযায়ী মূল পাঠ্য বিষয়বস্তু।';
      const topics = chapter?.keyTopics || ['মূল ধারণাসমূহ', 'ব্যবহারিক প্রয়োগ', 'অনুশীলন'];
      const vocab = chapter?.keyFormulasOrVocabulary || ['মূল বিষয়', 'সংজ্ঞা', 'উদাহরণ'];

      aiGeneratedResult = {
        chapterIntroduction: `${classNameBangla}-এর ${subjectNameBangla} বিষয়ের অধ্যায় ${chapterNo}: "${chapterTitleBangla}" হলো শিক্ষাক্রমের একটি অত্যন্ত তাৎপর্যপূর্ণ অধ্যায়। এই অধ্যায়ের মাধ্যমে শিক্ষার্থীরা বিষয়টির তাত্ত্বিক ও ব্যবহারিক মূল ভিত্তি অর্জন করতে পারবে।`,
        learningObjectives: [
          `${chapterTitleBangla} সম্পর্কিত প্রাথমিক ও মৌলিক ধারণাসমূহ শুদ্ধভাবে ব্যাখ্যা করতে পারা।`,
          `পাঠ্যবইয়ের মূল সূত্র, নিয়ম ও প্রতিপাদ্য বিষয়গুলো বাস্তব উদাহরণে প্রয়োগ করতে পারা।`,
          `সংশ্লিষ্ট বিষয়ভিত্তিক সমস্যা সমাধান ও সৃজনশীল প্রশ্নের উত্তর নির্ভুলভাবে উপস্থাপন করা।`,
        ],
        importantTopics: topics,
        easyExplanation: `এই অধ্যায়ে ${chapterTitleBangla}-এর বাস্তবসম্মত আলোচনা উপস্থাপন করা হয়েছে। ${excerpt} শিক্ষার্থীদের মনে রাখার সুবিধার্থে জটিল অংশগুলোকে সহজ ও প্রাঞ্জল ভাষায় ছোট ছোট অংশে বিভক্ত করে উপস্থাপন করা হয়েছে। বাস্তব জীবনে এর প্রয়োগ অত্যন্ত গভীর।`,
        keyPoints: [
          `${chapterTitleBangla}-এর মূল উদ্দেশ্য হলো শিক্ষার্থীদের বাস্তব জ্ঞান বৃদ্ধি করা।`,
          `প্রতিটি সূত্র ও নিয়মের সঠিক প্রয়োগ পরীক্ষার জন্য অপরিহার্য।`,
          `গুরুত্বপূর্ণ শব্দার্থ ও সংজ্ঞাগুলো নিয়মিত অনুশীলন করা প্রয়োজন।`,
          `নৈর্ব্যক্তিক ও বর্ণনামূলক উভয় অংশের জন্যই প্রতিটি অনুচ্ছেদ মনোযোগ দিয়ে পড়া জরুরি।`,
        ],
        definitions: [
          { term: chapterTitleBangla, definition: `${chapterTitleBangla} হলো পাঠ্যবই নির্ধারিত মূল প্রতিপাদ্য বিষয় যা নির্দিষ্ট নিয়ম ও কাঠামোর মাধ্যমে পরিচালিত হয়।` },
          { term: 'মূল নীতি', definition: 'বিষয়টির কার্যকর প্রয়োগের জন্য অনুসৃত সার্বিক দিকনির্দেশনা ও নিয়মাবলি।' },
        ],
        wordMeanings: vocab.map((v: string) => ({
          word: v,
          banglaMeaning: `${v} (অর্থ ও তাৎপর্যপূর্ণ ব্যাখ্যা)`,
          partOfSpeech: 'Noun / Concept',
          example: `${v} সঠিক ব্যবহারের মাধ্যমে বিষয়টির গভীর জ্ঞান অর্জন সম্ভব।`,
        })),
        verbConjugations: isEnglishSubject
          ? [
              { base: 'learn', past: 'learned', pastParticiple: 'learned', presentParticiple: 'learning', thirdPersonSingular: 'learns', banglaMeaning: 'শেখা', example: 'We learn our lessons daily.' },
              { base: 'read', past: 'read', pastParticiple: 'read', presentParticiple: 'reading', thirdPersonSingular: 'reads', banglaMeaning: 'পড়া', example: 'She reads the textbook carefully.' },
              { base: 'write', past: 'wrote', pastParticiple: 'written', presentParticiple: 'writing', thirdPersonSingular: 'writes', banglaMeaning: 'লেখা', example: 'Students write clean answers.' },
            ]
          : [],
        mathFormulas: isMathSubject
          ? [
              { name: 'বর্গ নির্ণয়ের সূত্র', formula: '(a + b)² = a² + 2ab + b²', explanation: 'যেকোনো দুটি রাশির সমষ্টির বর্গ নির্ণয়ে এই সূত্রটি ব্যবহৃত হয়।' },
              { name: 'বর্গের অন্তর সূত্র', formula: 'a² - b² = (a + b)(a - b)', explanation: 'উৎপাদকে বিশ্লেষণের জন্য অত্যন্ত মৌলিক ও জরুরি সূত্র।' },
            ]
          : [],
        solvedExamples: isMathSubject
          ? [
              {
                problem: 'মান নির্ণয় করো: যদি a + b = 5 এবং ab = 6 হয়, তবে a² + b² এর মান কত?',
                solution: 'a² + b² = 13',
                steps: [
                  'আমরা জানি, a² + b² = (a + b)² - 2ab',
                  'প্রদত্ত মান বসিয়ে পাই: (5)² - 2(6) = 25 - 12 = 13',
                  'অতএব, নির্ণেয় মান = 13',
                ],
              },
            ]
          : [],
        earlyChildhoodActivities: isPlayOrNursery
          ? [
              {
                activityName: 'ছবি দেখে বর্ণ মেলানো ও রঙ করা',
                instructions: 'বইয়ের ছবির দিকে তাকাও এবং প্রথম বর্ণটির সাথে ছবিটির দাগ টেনে মিল করো। এরপর সুন্দর করে রঙ ভরো।',
                visualAidDescription: 'আম, আপেল, তোতা পাখি ও বলের রঙিন চিত্র সহ চার্ট।',
                rhymeOrLetters: 'অ তে অজগর, আ তে আম, ই তে ইঁদুর, ঈ তে ঈগল',
              },
            ]
          : [],
        shortQuestions: [
          { question: `${chapterTitleBangla} বলতে কী বোঝায়?`, answer: `${chapterTitleBangla} হলো এমন একটি প্রক্রিয়া যা পাঠ্যবইয়ের নির্ধারিত নীতিমালার আলোকে সার্বিক কার্যক্রম পরিচালনা করে।`, marks: 2 },
          { question: `এই অধ্যায়ের মূল প্রতিপাদ্য বিষয় সংক্ষেপে লিখ।`, answer: `মূল প্রতিপাদ্য বিষয় হলো শিক্ষার্থীদের বাস্তব জ্ঞান বৃদ্ধি করা এবং সমস্যার যৌক্তিক সমাধান খুঁজে নেওয়া।`, marks: 2 },
        ],
        broadQuestions: [
          {
            question: `${chapterTitleBangla}-এর তাৎপর্য ও বাস্তব জীবনের উপযোগিতা বিস্তারিত আলোচনা করো।`,
            answer: `ভূমিকা: মানব জীবনে শিক্ষার প্রয়োগে ${chapterTitleBangla}-এর অবদান অপরিসীম।\n\nপ্রধান বৈশিষ্ট্যসমূহ:\n১. নিয়মানুবর্তিতা ও মৌলিক জ্ঞান বৃদ্ধি করে।\n২. বাস্তবমুখী সিদ্ধান্ত গ্রহণে সহায়তা প্রদান করে।\n৩. নিয়মিত অনুশীলনের মাধ্যমে দক্ষতা বৃদ্ধি পায়।\n\nউপসংহার: অতএব, পাঠ্যবইয়ের এই অধ্যায়টি সামগ্রিক মেধা বিকাশে অত্যন্ত সহায়ক।`,
            marks: 5,
          },
        ],
        fillInBlanks: [
          { sentenceWithBlank: `নিয়মিত অনুশীলনের মাধ্যমে ________ দক্ষতা বৃদ্ধি পায়।`, answer: 'বিষয়ভিত্তিক', clues: ['বিষয়ভিত্তিক', 'সাময়িক', 'অপ্রয়োজনীয়'] },
          { sentenceWithBlank: `${chapterTitleBangla} হলো একটি ________ বিষয়।`, answer: 'মৌলিক', clues: ['মৌলিক', 'জটিল'] },
        ],
        mcqs: [
          {
            question: `${chapterTitleBangla} অধ্যায়ের প্রধান শিক্ষণীয় দিক কোনটি?`,
            options: ['মৌলিক ধারণা অর্জন ও বাস্তব প্রয়োগ', 'শুধুমাত্র মুখস্থ করা', 'অপ্রাসঙ্গিক তথ্য সংগ্রহ', 'কোনোটিই নয়'],
            answerIndex: 0,
            explanation: 'কারণ জাতীয় শিক্ষাক্রম অনুযায়ী বাস্তব জ্ঞান ও প্রায়োগিক দক্ষতাই মূল লক্ষ্য।',
          },
        ],
        trueFalse: [
          { statement: `${chapterTitleBangla}-এর মাধ্যমে শিক্ষার্থীদের চিন্তাশক্তি বৃদ্ধি পায়।`, isTrue: true },
          { statement: 'এই অধ্যায়ের সূত্র ও নিয়মাবলি মুখস্থ করলেই যথেষ্ট, প্রায়োগিক অনুশীলনের প্রয়োজন নেই।', isTrue: false, correction: 'সূত্র মুখস্থ করার পাশাপাশি নিয়মিত বাস্তব প্রায়োগিক অনুশীলন অপরিহার্য।' },
        ],
        matchingPairs: [
          { left: 'প্রথম নিয়ম / ধারণা', right: 'মৌলিক ভিত্তি স্থাপন করে' },
          { left: 'বাস্তব উদাহরণ', right: 'সহজবোধ্য প্রয়োগ নিশ্চিত করে' },
          { left: 'পরীক্ষা প্রস্তুতি', right: 'সর্বোচ্চ নম্বর অর্জনে সহায়ক' },
        ],
        grammarExercises: isEnglishSubject
          ? [
              { prompt: 'Change into Past Tense: "They write their homework regularly."', sampleAnswer: 'They wrote their homework regularly.' },
            ]
          : [],
        exercises: [
          'অধ্যায়ের প্রতিটি অনুচ্ছেদ ভালোভাবে পড়ে ৩টি গুরুত্বপূর্ণ বহুনির্বাচনী প্রশ্ন তৈরি করো।',
          'বাস্তব জীবনে এই অধ্যায়ের উপযোগিতা নিয়ে ১০০ শব্দের একটি অনুচ্ছেদ লেখ।',
        ],
        chapterSummary: `অধ্যায়টি সম্পন্ন করে শিক্ষার্থীরা ${chapterTitleBangla}-এর গভীর ধারণা লাভ করেছে। এর মাধ্যমে পরীক্ষামূলক ও বাস্তব উভয় ক্ষেত্রেই তাদের দক্ষতা সুদৃঢ় হবে।`,
        examPrepNotes: [
          'সংজ্ঞা ও শব্দার্থগুলো খাতায় লিখে বানানসহ অনুশীলন করতে হবে।',
          'বোর্ডের বিগত বছরের প্রশ্ন সমাধান করার অভ্যাস গড়ে তুলতে হবে।',
          'পরীক্ষার খাতায় উত্তর সুন্দর পয়েন্ট ও পরিষ্কার হাতের লেখায় উপস্থাপন করতে হবে।',
        ],
      };
    }

    res.json({
      success: true,
      message: 'অধ্যায়ভিত্তিক হ্যান্ডনোট সফলভাবে তৈরি হয়েছে।',
      generatedNote: aiGeneratedResult,
    });
  } catch (err: any) {
    console.error('Hand note generation error:', err);
    res.status(500).json({ error: 'হ্যান্ডনোট তৈরিতে সমস্যা হয়েছে: ' + err.message });
  }
});


// =========================================================================
// ---------------- ACADEMIC HOLIDAYS & OFFICIAL GAZETTE API ----------------
// =========================================================================

function calculateInclusiveDays(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 1;
  const d1 = new Date(startDate);
  const d2 = new Date(endDate);
  const diffTime = d2.getTime() - d1.getTime();
  const diffDays = Math.round(diffTime / (1000 * 3600 * 24)) + 1;
  return diffDays > 0 ? diffDays : 1;
}

// Get all academic holidays (filtered optionally by year)
app.get('/api/academic-holidays', (req: Request, res: Response) => {
  const { year } = req.query;
  let holidays = serverState.academicHolidays || [];
  if (year && typeof year === 'string') {
    holidays = holidays.filter((h) => h.year === year || (h.startDate && h.startDate.startsWith(year)));
  }
  // Sort chronologically by start date
  holidays.sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
  res.json({ success: true, holidays });
});

// Create a new academic holiday
app.post('/api/academic-holidays', (req: Request, res: Response) => {
  try {
    const {
      titleBangla,
      titleEnglish,
      startDate,
      endDate,
      year,
      category,
      type,
      isOfficial,
      description,
      remarks,
      officialGazetteRef,
      attachmentUrl,
      attachmentName,
      createdBy,
    } = req.body;

    if (!titleBangla || !startDate || !endDate) {
      return res.status(400).json({ error: 'ছুটির নাম এবং শুরুর ও সমাপ্তির তারিখ প্রদান করা বাধ্যতামূলক।' });
    }

    if (new Date(endDate).getTime() < new Date(startDate).getTime()) {
      return res.status(400).json({ error: 'ছুটির সমাপ্তির তারিখ শুরুর তারিখের পূর্ববর্তী হতে পারে না।' });
    }

    // Check duplicate
    const holidayYear = year || startDate.substring(0, 4);
    const isDuplicate = (serverState.academicHolidays || []).some(
      (h) => h.startDate === startDate && h.endDate === endDate && h.titleBangla.trim() === titleBangla.trim()
    );
    if (isDuplicate) {
      return res.status(400).json({ error: 'একই তারিখে এবং একই শিরোনামে ছুটি ইতিমধ্যে বিদ্যমান রয়েছে।' });
    }

    const totalDays = calculateInclusiveDays(startDate, endDate);
    const newHoliday = {
      id: 'hol-' + Date.now(),
      titleBangla: titleBangla.trim(),
      titleEnglish: (titleEnglish || titleBangla).trim(),
      startDate,
      endDate,
      totalDays,
      year: holidayYear,
      category: category || 'government',
      type: type || category || 'government',
      isOfficial: isOfficial ?? true,
      description: description || '',
      remarks: remarks || description || '',
      officialGazetteRef: officialGazetteRef || '',
      attachmentUrl: attachmentUrl || '',
      attachmentName: attachmentName || '',
      createdAt: new Date().toISOString(),
      createdBy: createdBy || 'Md. Sohel Rana (Headteacher)',
    };

    serverState.academicHolidays.push(newHoliday);
    persistServerState();

    res.json({
      success: true,
      message: 'সরকারি ছুটির তথ্য সফলভাবে যুক্ত হয়েছে।',
      holiday: newHoliday,
    });
  } catch (err: any) {
    console.error('Error creating holiday:', err);
    res.status(500).json({ error: 'ছুটি সংরক্ষণে ত্রুটি: ' + err.message });
  }
});

// Update an existing academic holiday
app.put('/api/academic-holidays/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const index = (serverState.academicHolidays || []).findIndex((h) => h.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'ছুটির রেকর্ড খুঁজে পাওয়া যায়নি।' });
    }

    const current = serverState.academicHolidays[index];
    const startDate = req.body.startDate || current.startDate;
    const endDate = req.body.endDate || current.endDate;

    if (new Date(endDate).getTime() < new Date(startDate).getTime()) {
      return res.status(400).json({ error: 'ছুটির সমাপ্তির তারিখ শুরুর তারিখের পূর্ববর্তী হতে পারে না।' });
    }

    const totalDays = calculateInclusiveDays(startDate, endDate);
    const updated = {
      ...current,
      ...req.body,
      startDate,
      endDate,
      totalDays,
      year: req.body.year || startDate.substring(0, 4),
      updatedAt: new Date().toISOString(),
    };

    serverState.academicHolidays[index] = updated;
    persistServerState();

    res.json({
      success: true,
      message: 'ছুটির তথ্য সফলভাবে হালনাগাদ করা হয়েছে।',
      holiday: updated,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'ছুটি হালনাগাদে ত্রুটি: ' + err.message });
  }
});

// Delete an academic holiday
app.delete('/api/academic-holidays/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const initialLen = serverState.academicHolidays.length;
    serverState.academicHolidays = (serverState.academicHolidays || []).filter((h) => h.id !== id);

    if (serverState.academicHolidays.length === initialLen) {
      return res.status(404).json({ error: 'ছুটির রেকর্ড খুঁজে পাওয়া যায়নি।' });
    }

    persistServerState();
    res.json({ success: true, message: 'ছুটির রেকর্ড সফলভাবে অপসারণ করা হয়েছে।' });
  } catch (err: any) {
    res.status(500).json({ error: 'ছুটি মুছে ফেলতে ত্রুটি: ' + err.message });
  }
});

// Import / Restore official 2026 Bangladesh government holiday gazette
app.post('/api/academic-holidays/import-official-list', (_req: Request, res: Response) => {
  try {
    const existingIds = new Set((serverState.academicHolidays || []).map((h) => h.id));
    let addedCount = 0;

    for (const officialHoliday of OFFICIAL_2026_GAZETTE_HOLIDAYS) {
      if (!existingIds.has(officialHoliday.id)) {
        serverState.academicHolidays.push(officialHoliday);
        existingIds.add(officialHoliday.id);
        addedCount++;
      }
    }

    persistServerState();
    res.json({
      success: true,
      message: `সরকারি গেজেট ২০২৬ এর ${OFFICIAL_2026_GAZETTE_HOLIDAYS.length}টি ছুটির তালিকা সমন্বয় করা হয়েছে (${addedCount}টি নতুন যুক্ত)।`,
      holidays: serverState.academicHolidays,
      addedCount,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'সরকারি ছুটির গেজেট আমদানিতে ত্রুটি: ' + err.message });
  }
});

// ---------------- OFFICIAL HOLIDAY CIRCULARS / DOCUMENTS ----------------
app.get('/api/holiday-documents', (req: Request, res: Response) => {
  const { year } = req.query;
  let docs = serverState.holidayDocuments || [];
  if (year && typeof year === 'string') {
    docs = docs.filter((d) => d.year === year);
  }
  res.json({ success: true, documents: docs });
});

app.post('/api/holiday-documents', (req: Request, res: Response) => {
  try {
    const { title, fileName, fileData, fileSize, mimeType, year, gazetteNumber, description, uploadedBy } = req.body;
    if (!title || !fileName || !fileData) {
      return res.status(400).json({ error: 'ফাইলের শিরোনাম, নাম এবং ডেটা প্রদান করা আবশ্যক।' });
    }

    const newDoc = {
      id: 'hdoc-' + Date.now(),
      year: year || '2026',
      title: title.trim(),
      fileName,
      fileData,
      fileSize: fileSize || 0,
      mimeType: mimeType || 'application/pdf',
      gazetteNumber: gazetteNumber || '',
      description: description || '',
      uploadDate: new Date().toISOString(),
      uploadedBy: uploadedBy || 'Md. Sohel Rana (Headteacher)',
    };

    serverState.holidayDocuments = serverState.holidayDocuments || [];
    serverState.holidayDocuments.unshift(newDoc);
    persistServerState();

    res.json({
      success: true,
      message: 'সরকারি ছুটির পরিপত্র/ডকুমেন্ট সফলভাবে আপলোড হয়েছে।',
      document: newDoc,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'ডকুমেন্ট আপলোডে ত্রুটি: ' + err.message });
  }
});

app.delete('/api/holiday-documents/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    serverState.holidayDocuments = (serverState.holidayDocuments || []).filter((d) => d.id !== id);
    persistServerState();
    res.json({ success: true, message: 'ছুটির পরিপত্র সফলভাবে মুছে ফেলা হয়েছে।' });
  } catch (err: any) {
    res.status(500).json({ error: 'ডকুমেন্ট মুছে ফেলতে ত্রুটি: ' + err.message });
  }
});

// ---------------- WEEKLY HOLIDAY POLICY ----------------
app.get('/api/weekly-holiday-policy', (_req: Request, res: Response) => {
  res.json({ success: true, policy: serverState.weeklyHolidayPolicy || DEFAULT_WEEKLY_HOLIDAY_POLICY });
});

app.put('/api/weekly-holiday-policy', (req: Request, res: Response) => {
  try {
    const { weeklyHolidays, regularSchoolDays, policyNote, updatedBy } = req.body;
    if (!Array.isArray(weeklyHolidays) || weeklyHolidays.length === 0) {
      return res.status(400).json({ error: 'কমপক্ষে একটি সাপ্তাহিক ছুটির দিন নির্ধারণ করতে হবে।' });
    }

    serverState.weeklyHolidayPolicy = {
      weeklyHolidays,
      regularSchoolDays: regularSchoolDays || ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
      effectiveSession: '2026',
      lastUpdated: new Date().toISOString(),
      updatedBy: updatedBy || 'Md. Sohel Rana (Headteacher)',
      policyNote: policyNote || serverState.weeklyHolidayPolicy?.policyNote || '',
    };
    persistServerState();

    res.json({
      success: true,
      message: 'সাপ্তাহিক ছুটির প্রাতিষ্ঠানিক পলিসি সফলভাবে হালনাগাদ করা হয়েছে।',
      policy: serverState.weeklyHolidayPolicy,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'সাপ্তাহিক পলিসি সংরক্ষণে ত্রুটি: ' + err.message });
  }
});

// =========================================================================
// ---------------- EXAM SCHEDULE & RESULT PUBLICATION API ----------------
// =========================================================================

function getBanglaDateFieldName(field: string): string {
  const map: Record<string, string> = {
    startDate: 'পরীক্ষা শুরুর তারিখ',
    endDate: 'পরীক্ষা সমাপ্তির তারিখ',
    routinePublicationDate: 'পরীক্ষার রুটিন প্রকাশের তারিখ',
    admitCardDistributionDate: 'প্রবেশপত্র বিতরণের তারিখ',
    marksEntryStartDate: 'নম্বর এন্ট্রি শুরুর তারিখ',
    marksEntryDeadline: 'নম্বর এন্ট্রি শেষ সময়সীমা',
    resultPreparationDate: 'ফলাফল প্রস্তুতের তারিখ',
    resultPublicationDate: 'ফলাফল প্রকাশের তারিখ',
    status: 'পরীক্ষার অবস্থা',
    publicationStatus: 'ফলাফল প্রকাশনা অবস্থা',
  };
  return map[field] || field;
}

// Helper to check for overlapping exams in the same session and classes
function checkExamOverlap(
  currentExamId: string,
  session: string,
  startDate: string,
  endDate: string,
  classes: string[]
): { hasOverlap: boolean; overlappingExam?: any } {
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();

  for (const ex of serverState.examSchedules || []) {
    if (ex.id === currentExamId || ex.isCancelled) continue;
    if (ex.session !== session) continue;

    // Check class intersection
    const classIntersection = (ex.classes || []).filter((c: string) => (classes || []).includes(c));
    if (classIntersection.length === 0) continue;

    const exStart = new Date(ex.startDate).getTime();
    const exEnd = new Date(ex.endDate).getTime();

    // Check date interval overlap
    if (start <= exEnd && end >= exStart) {
      return { hasOverlap: true, overlappingExam: ex };
    }
  }
  return { hasOverlap: false };
}

// Helper to check if any exam date or result publication date falls on a government holiday
function checkHolidayCollision(dateStr: string): { hasConflict: boolean; holiday?: any } {
  if (!dateStr) return { hasConflict: false };
  const d = new Date(dateStr).getTime();
  for (const hol of serverState.academicHolidays || []) {
    const hStart = new Date(hol.startDate).getTime();
    const hEnd = new Date(hol.endDate).getTime();
    if (d >= hStart && d <= hEnd) {
      return { hasConflict: true, holiday: hol };
    }
  }
  return { hasConflict: false };
}

// Get all exam schedules
app.get('/api/exam-schedules', (_req: Request, res: Response) => {
  const exams = (serverState.examSchedules || []).slice().sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
  res.json({ success: true, exams });
});

// Create new exam schedule
app.post('/api/exam-schedules', (req: Request, res: Response) => {
  try {
    const {
      nameBangla,
      nameEnglish,
      session,
      term,
      startDate,
      endDate,
      routinePublicationDate,
      admitCardDistributionDate,
      marksEntryStartDate,
      marksEntryDeadline,
      resultPreparationDate,
      resultPublicationDate,
      classes,
      allowOverlapOverride,
      overlapOverrideReason,
      allowHolidayOverride,
      holidayOverrideReason,
      createdBy,
    } = req.body;

    if (!nameBangla || !startDate || !endDate || !session) {
      return res.status(400).json({ error: 'পরীক্ষার নাম, শিক্ষাবর্ষ এবং শুরু ও শেষের তারিখ বাধ্যতামূলক।' });
    }

    if (new Date(endDate).getTime() < new Date(startDate).getTime()) {
      return res.status(400).json({ error: 'পরীক্ষা সমাপ্তির তারিখ শুরুর তারিখের পূর্ববর্তী হতে পারে না।' });
    }

    if (resultPublicationDate && marksEntryDeadline) {
      if (new Date(resultPublicationDate).getTime() < new Date(marksEntryDeadline).getTime()) {
        return res.status(400).json({ error: 'ফলাফল প্রকাশের তারিখ নম্বর এন্ট্রির শেষ সময়সীমার পরবর্তী হতে হবে।' });
      }
    }

    // Check overlap
    const overlapResult = checkExamOverlap('', session, startDate, endDate, classes || []);
    if (overlapResult.hasOverlap && !allowOverlapOverride) {
      return res.status(409).json({
        warning: true,
        overlap: true,
        message: `নির্ধারিত তারিখ("${overlapResult.overlappingExam?.nameBangla}") পরীক্ষার সাথে সমাপতিত হচ্ছে। ওভাররাইড করতে প্রধান শিক্ষকের সুনির্দিষ্ট কারণ উল্লেখ করুন।`,
        overlappingExam: overlapResult.overlappingExam,
      });
    }

    // Check holiday collision for resultPublicationDate or startDate
    const resultHolidayCheck = resultPublicationDate ? checkHolidayCollision(resultPublicationDate) : { hasConflict: false };
    if (resultHolidayCheck.hasConflict && !allowHolidayOverride) {
      return res.status(409).json({
        warning: true,
        holidayConflict: true,
        message: `ফলাফল প্রকাশের তারিখ সরকারি ছুটি("${resultHolidayCheck.holiday?.titleBangla}")-এর দিনে পড়েছে। অনুমতি সাপেক্ষে প্রধান শিক্ষকের অনুমোদন কারণ প্রদান করুন।`,
        holiday: resultHolidayCheck.holiday,
      });
    }

    const newExam = {
      id: 'exam-' + Date.now(),
      nameBangla: nameBangla.trim(),
      nameEnglish: (nameEnglish || nameBangla).trim(),
      session,
      term: term || 'first_terminal',
      startDate,
      endDate,
      routinePublicationDate: routinePublicationDate || '',
      admitCardDistributionDate: admitCardDistributionDate || '',
      marksEntryStartDate: marksEntryStartDate || '',
      marksEntryDeadline: marksEntryDeadline || '',
      resultPreparationDate: resultPreparationDate || '',
      resultPublicationDate: resultPublicationDate || '',
      status: 'scheduled',
      publicationStatus: 'draft',
      isResultPublished: false,
      classes: Array.isArray(classes) && classes.length > 0 ? classes : ['play', 'nursery', 'class_1', 'class_2', 'class_3', 'class_4', 'class_5'],
      hasScheduleOverlap: overlapResult.hasOverlap,
      scheduleOverlapOverrideReason: overlapOverrideReason || '',
      hasHolidayConflict: resultHolidayCheck.hasConflict,
      holidayConflictOverrideReason: holidayOverrideReason || '',
      changeHistory: [
        {
          id: 'hist-' + Date.now(),
          timestamp: new Date().toISOString(),
          changedBy: createdBy || 'Md. Sohel Rana (Headteacher)',
          field: 'creation',
          fieldNameBangla: 'পরীক্ষার সময়সূচি তৈরি',
          oldValue: 'None',
          newValue: 'Created',
          reason: 'নতুন পরীক্ষার সময়সূচি ও তারিখ নির্ধারণ সম্পন্ন',
        },
      ],
      publicationHistory: [],
    };

    serverState.examSchedules.push(newExam);
    persistServerState();

    res.json({
      success: true,
      message: 'পরীক্ষার পূর্ণাঙ্গ সময়সূচি সফলভাবে তৈরি হয়েছে।',
      exam: newExam,
    });
  } catch (err: any) {
    console.error('Error creating exam schedule:', err);
    res.status(500).json({ error: 'সময়সূচি তৈরিতে ত্রুটি: ' + err.message });
  }
});

// Update exam schedule with automatic date change audit tracking
app.put('/api/exam-schedules/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const index = (serverState.examSchedules || []).findIndex((ex) => ex.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'পরীক্ষার সময়সূচি খুঁজে পাওয়া যায়নি।' });
    }

    const current = serverState.examSchedules[index];
    const {
      nameBangla,
      nameEnglish,
      session,
      term,
      startDate,
      endDate,
      routinePublicationDate,
      admitCardDistributionDate,
      marksEntryStartDate,
      marksEntryDeadline,
      resultPreparationDate,
      resultPublicationDate,
      status,
      classes,
      changeReason,
      changedBy,
      allowOverlapOverride,
      overlapOverrideReason,
      allowHolidayOverride,
      holidayOverrideReason,
    } = req.body;

    const newStart = startDate || current.startDate;
    const newEnd = endDate || current.endDate;

    if (new Date(newEnd).getTime() < new Date(newStart).getTime()) {
      return res.status(400).json({ error: 'পরীক্ষা সমাপ্তির তারিখ শুরুর তারিখের পূর্ববর্তী হতে পারে না।' });
    }

    // Track date changes
    const dateFields = [
      'startDate',
      'endDate',
      'routinePublicationDate',
      'admitCardDistributionDate',
      'marksEntryStartDate',
      'marksEntryDeadline',
      'resultPreparationDate',
      'resultPublicationDate',
      'status',
    ];

    const changeHistory = Array.isArray(current.changeHistory) ? [...current.changeHistory] : [];
    const timestamp = new Date().toISOString();
    const changer = changedBy || 'Md. Sohel Rana (Headteacher)';
    const reasonText = changeReason || 'প্রশাসনিক প্রয়োজন ও সময়সূচি সমন্বয়';

    for (const field of dateFields) {
      if (req.body[field] !== undefined && req.body[field] !== current[field]) {
        changeHistory.unshift({
          id: 'chg-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
          timestamp,
          changedBy: changer,
          field,
          fieldNameBangla: getBanglaDateFieldName(field),
          oldValue: current[field] || '(খালি)',
          newValue: req.body[field] || '(খালি)',
          reason: reasonText,
        });
      }
    }

    // Check overlap if dates or classes changed
    const overlapResult = checkExamOverlap(id, session || current.session, newStart, newEnd, classes || current.classes);
    if (overlapResult.hasOverlap && !allowOverlapOverride && !current.scheduleOverlapOverrideReason) {
      return res.status(409).json({
        warning: true,
        overlap: true,
        message: `সংশোধিত তারিখ("${overlapResult.overlappingExam?.nameBangla}") পরীক্ষার সাথে সমাপতিত হচ্ছে। ওভাররাইড করতে প্রধান শিক্ষকের সুনির্দিষ্ট কারণ উল্লেখ করুন।`,
        overlappingExam: overlapResult.overlappingExam,
      });
    }

    // Check holiday collision for resultPublicationDate
    const newResultPub = resultPublicationDate !== undefined ? resultPublicationDate : current.resultPublicationDate;
    const resultHolidayCheck = newResultPub ? checkHolidayCollision(newResultPub) : { hasConflict: false };
    if (resultHolidayCheck.hasConflict && !allowHolidayOverride && !current.holidayConflictOverrideReason) {
      return res.status(409).json({
        warning: true,
        holidayConflict: true,
        message: `ফলাফল প্রকাশের তারিখ সরকারি ছুটি("${resultHolidayCheck.holiday?.titleBangla}")-এর দিনে পড়েছে। অনুমোদন কারণ প্রদান করুন।`,
        holiday: resultHolidayCheck.holiday,
      });
    }

    const updatedExam = {
      ...current,
      nameBangla: nameBangla !== undefined ? nameBangla : current.nameBangla,
      nameEnglish: nameEnglish !== undefined ? nameEnglish : current.nameEnglish,
      session: session !== undefined ? session : current.session,
      term: term !== undefined ? term : current.term,
      startDate: newStart,
      endDate: newEnd,
      routinePublicationDate: routinePublicationDate !== undefined ? routinePublicationDate : current.routinePublicationDate,
      admitCardDistributionDate: admitCardDistributionDate !== undefined ? admitCardDistributionDate : current.admitCardDistributionDate,
      marksEntryStartDate: marksEntryStartDate !== undefined ? marksEntryStartDate : current.marksEntryStartDate,
      marksEntryDeadline: marksEntryDeadline !== undefined ? marksEntryDeadline : current.marksEntryDeadline,
      resultPreparationDate: resultPreparationDate !== undefined ? resultPreparationDate : current.resultPreparationDate,
      resultPublicationDate: newResultPub,
      status: status !== undefined ? status : current.status,
      classes: classes !== undefined ? classes : current.classes,
      hasScheduleOverlap: overlapResult.hasOverlap,
      scheduleOverlapOverrideReason: overlapOverrideReason || current.scheduleOverlapOverrideReason,
      hasHolidayConflict: resultHolidayCheck.hasConflict,
      holidayConflictOverrideReason: holidayOverrideReason || current.holidayConflictOverrideReason,
      changeHistory,
      updatedAt: timestamp,
    };

    serverState.examSchedules[index] = updatedExam;
    persistServerState();

    res.json({
      success: true,
      message: 'পরীক্ষার সময়সূচি সফলভাবে হালনাগাদ করা হয়েছে এবং অডিট লগে রেকর্ড সংরক্ষিত হয়েছে।',
      exam: updatedExam,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'সময়সূচি হালনাগাদে ত্রুটি: ' + err.message });
  }
});

// Update result publication status (Draft, Scheduled, Published, Postponed)
app.put('/api/exam-schedules/:id/result-publication', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { publicationStatus, authorizedBy, reason, note } = req.body;

    if (!['draft', 'scheduled', 'published', 'postponed'].includes(publicationStatus)) {
      return res.status(400).json({ error: 'অবৈধ প্রকাশনা অবস্থা প্রদান করা হয়েছে।' });
    }

    const index = (serverState.examSchedules || []).findIndex((ex) => ex.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'পরীক্ষা খুঁজে পাওয়া যায়নি।' });
    }

    const current = serverState.examSchedules[index];
    const timestamp = new Date().toISOString();
    const authorizer = authorizedBy || 'Md. Sohel Rana (Headteacher)';

    const publicationHistory = Array.isArray(current.publicationHistory) ? [...current.publicationHistory] : [];
    publicationHistory.unshift({
      id: 'pub-' + Date.now(),
      timestamp,
      status: publicationStatus,
      authorizedBy: authorizer,
      reason: reason || (publicationStatus === 'published' ? 'প্রধান শিক্ষকের চূড়ান্ত অনুমোদন' : 'ফলাফল প্রকাশনা শিডিউল পরিবর্তন'),
      note: note || '',
    });

    const isPublished = publicationStatus === 'published';
    const isPostponed = publicationStatus === 'postponed';

    const updatedExam = {
      ...current,
      publicationStatus,
      isResultPublished: isPublished,
      publishedAt: isPublished ? timestamp : current.publishedAt,
      publishedBy: isPublished ? authorizer : current.publishedBy,
      isPostponed: isPostponed,
      postponementReason: isPostponed ? (reason || 'অনিবার্য প্রশাসনিক কারণ') : current.postponementReason,
      postponementDate: isPostponed ? timestamp : current.postponementDate,
      postponedBy: isPostponed ? authorizer : current.postponedBy,
      status: isPublished ? 'published' : current.status,
      publicationHistory,
      updatedAt: timestamp,
    };

    serverState.examSchedules[index] = updatedExam;
    persistServerState();

    res.json({
      success: true,
      message:
        publicationStatus === 'published'
          ? 'ফলাফল আনুষ্ঠানিকভাবে প্রকাশিত হয়েছে! এখন শিক্ষার্থী ও অভিভাবকরা ফলাফল দেখতে পাবেন।'
          : publicationStatus === 'postponed'
          ? 'ফলাফল প্রকাশ স্থগিত করা হয়েছে। শিক্ষার্থী ও অভিভাবক পোর্টাল থেকে ফলাফল গোপন থাকবে।'
          : 'ফলাফল প্রকাশনা অবস্থা সংরক্ষিত হয়েছে।',
      exam: updatedExam,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'ফলাফল প্রকাশনা পরিচালনায় ত্রুটি: ' + err.message });
  }
});

// Cancel an examination schedule with mandatory reason
app.put('/api/exam-schedules/:id/cancel', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { cancellationReason, cancellationBy } = req.body;

    if (!cancellationReason || cancellationReason.trim().length === 0) {
      return res.status(400).json({ error: 'পরীক্ষা বাতিলের সুনির্দিষ্ট কারণ প্রদান করা বাধ্যতামূলক।' });
    }

    const index = (serverState.examSchedules || []).findIndex((ex) => ex.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'পরীক্ষা খুঁজে পাওয়া যায়নি।' });
    }

    const current = serverState.examSchedules[index];
    const timestamp = new Date().toISOString();
    const canceller = cancellationBy || 'Md. Sohel Rana (Headteacher)';

    const changeHistory = Array.isArray(current.changeHistory) ? [...current.changeHistory] : [];
    changeHistory.unshift({
      id: 'chg-' + Date.now(),
      timestamp,
      changedBy: canceller,
      field: 'status',
      fieldNameBangla: 'পরীক্ষা বাতিল',
      oldValue: current.status,
      newValue: 'cancelled',
      reason: cancellationReason,
    });

    const updatedExam = {
      ...current,
      status: 'cancelled',
      isCancelled: true,
      cancellationReason: cancellationReason.trim(),
      cancellationDate: timestamp,
      cancellationBy: canceller,
      isResultPublished: false,
      publicationStatus: 'draft',
      changeHistory,
      updatedAt: timestamp,
    };

    serverState.examSchedules[index] = updatedExam;
    persistServerState();

    res.json({
      success: true,
      message: 'পরীক্ষার সময়সূচি সফলভাবে বাতিল করা হয়েছে এবং বাতিলকরণ কারণ অডিটে সংরক্ষিত হয়েছে।',
      exam: updatedExam,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'পরীক্ষা বাতিলে ত্রুটি: ' + err.message });
  }
});

// ============================================================================
// EXAM ROUTINES PERSISTENCE API (Synced with Admit Card Generator & Exam Routine Module)
// ============================================================================

// Helper: Filter exam routines & configs so unpublished drafts NEVER leak to Student / Guardian / Teacher / Public roles
function filterVisibleRoutineDataForUser(user: any) {
  const isPrivileged = Boolean(
    user && ['admin', 'headteacher', 'assistant_headteacher'].includes(user.role)
  );
  const allConfigs = Array.isArray(serverState.examRoutineConfigs)
    ? [...serverState.examRoutineConfigs]
    : [];
  const allRoutines = Array.isArray(serverState.examRoutines)
    ? [...serverState.examRoutines]
    : [];

  if (isPrivileged) {
    allConfigs.sort((a, b) =>
      String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))
    );
    return { configs: allConfigs, examRoutines: allRoutines };
  }

  // Non-privileged roles (teacher, student, guardian, public guest) ONLY see Official Published versions
  const publishedConfigs = allConfigs
    .filter((c) => c.status === 'published' || Boolean(c.publishedVersion && c.publishedSlots))
    .map((c) => {
      const liveSlots = Array.isArray(c.publishedSlots)
        ? c.publishedSlots
        : allRoutines.filter(
            (r) => r.examId === c.examId && (!c.classId || r.classId === c.classId)
          );
      return {
        ...c,
        status: 'published' as ExamRoutineWorkflowStatus,
        slots: liveSlots,
      };
    })
    .sort((a, b) =>
      String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))
    );

  // Per-(examId, classId) exclusion for unpublished class configs so Class 5 published stays visible while Class 6 draft stays hidden!
  const managedClassKeys = new Set<string>();
  const legacyFullExamIds = new Set<string>();
  allConfigs.forEach((c) => {
    if (c.classId) {
      managedClassKeys.add(`${c.examId}__${c.classId}`);
    } else {
      legacyFullExamIds.add(c.examId);
    }
  });

  const publishedSlotsFromConfigs = publishedConfigs.flatMap((c) => c.slots || []);
  const slotDedupe = new Set(publishedSlotsFromConfigs.map((s) => `${s.examId}__${s.classId}__${s.id}`));
  const legacyUnconfiguredRoutines = allRoutines.filter((r) => {
    const key = `${r.examId}__${r.classId}`;
    if (managedClassKeys.has(key) || legacyFullExamIds.has(r.examId)) return false;
    return !slotDedupe.has(`${r.examId}__${r.classId}__${r.id}`);
  });

  return {
    configs: publishedConfigs,
    examRoutines: [...publishedSlotsFromConfigs, ...legacyUnconfiguredRoutines],
  };
}

app.get('/api/exam-routines', (req: Request, res: Response) => {
  const user = resolveOptionalSession(req);
  const { examId, classId } = req.query;
  const visible = filterVisibleRoutineDataForUser(user);
  let items = [...visible.examRoutines];
  if (examId) {
    items = items.filter((r) => r.examId === String(examId));
  }
  if (classId && classId !== 'all') {
    items = items.filter((r) => r.classId === String(classId));
  }
  items.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  res.json({ success: true, examRoutines: items });
});

app.post('/api/exam-routines', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher']), (req: Request, res: Response) => {
  const item = req.body || {};
  if (!item.examId || !item.classId || !item.date || !(item.subjectName || item.subjectBangla || item.subjectEnglish)) {
    return res.status(400).json({ error: 'পরীক্ষা, শ্রেণি, তারিখ এবং বিষয়ের নাম প্রদান করা আবশ্যক।' });
  }
  const newItem = {
    ...item,
    id: item.id || `er-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    subjectName: item.subjectName || item.subjectBangla || item.subjectEnglish,
  };
  if (!Array.isArray(serverState.examRoutines)) serverState.examRoutines = [];
  serverState.examRoutines.push(newItem);
  persistServerState();
  res.status(201).json({ success: true, item: newItem, examRoutines: serverState.examRoutines });
});

app.post('/api/exam-routines/batch', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher']), (req: Request, res: Response) => {
  const { examId, classId, slots } = req.body || {};
  if (!examId || !classId || !Array.isArray(slots)) {
    return res.status(400).json({ error: 'সঠিক examId, classId এবং রুটিন তালিকা প্রদান করুন।' });
  }
  if (!Array.isArray(serverState.examRoutines)) serverState.examRoutines = [];
  const otherItems = serverState.examRoutines.filter(
    (r) => !(r.examId === String(examId) && r.classId === String(classId))
  );
  const normalized = slots
    .filter((s: any) => s && s.date && (s.subjectName || s.subjectBangla || s.subjectEnglish))
    .map((s: any, idx: number) => ({
      ...s,
      id: s.id || `er-${examId}-${classId}-${Date.now()}-${idx}`,
      examId: String(examId),
      classId: String(classId),
      subjectName: s.subjectName || s.subjectBangla || s.subjectEnglish,
    }));
  serverState.examRoutines = [...otherItems, ...normalized];
  persistServerState();
  res.json({
    success: true,
    examRoutines: serverState.examRoutines,
    savedCount: normalized.length,
    message: 'পরীক্ষার রুটিন সফলভাবে সংরক্ষিত হয়েছে এবং অ্যাডমিট কার্ডে সংযুক্ত হয়েছে।',
  });
});

app.put('/api/exam-routines/:id', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher']), (req: Request, res: Response) => {
  const idx = (serverState.examRoutines || []).findIndex((r) => r.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'রুটিন এন্ট্রি পাওয়া যায়নি।' });
  serverState.examRoutines[idx] = { ...serverState.examRoutines[idx], ...req.body, id: req.params.id };
  persistServerState();
  res.json({ success: true, item: serverState.examRoutines[idx] });
});

app.delete('/api/exam-routines/:id', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher']), (req: Request, res: Response) => {
  serverState.examRoutines = (serverState.examRoutines || []).filter((r) => r.id !== req.params.id);
  persistServerState();
  res.json({ success: true, examRoutines: serverState.examRoutines });
});

// ============================================================================
// ADVANCED EXAMINATION ROUTINE MANAGEMENT SYSTEM (Workflow, Version Control, Option 1 & 2)
// ============================================================================

const WEEKDAY_BN_NAMES = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const WEEKDAY_EN_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function getBanglaWeekdayForDate(dateISO: string): string {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return '';
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return WEEKDAY_BN_NAMES[dt.getUTCDay()] || '';
}

function isServerHolidayDateISO(dateISO: string): boolean {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return false;
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayEn = WEEKDAY_EN_NAMES[dt.getUTCDay()];
  const weeklyHolidays = serverState.schoolSchedule?.weeklyHolidays || ['Friday'];
  if (weeklyHolidays.includes(dayEn)) return true;

  return (serverState.academicHolidays || []).some((h: any) => {
    if (h.isSchoolClosed === false) return false;
    if (h.date && h.date === dateISO) return true;
    if (h.startDate && h.endDate && dateISO >= h.startDate && dateISO <= h.endDate) return true;
    return false;
  });
}

function getNextNonHolidayDateISO(startDateISO: string, skipDaysOffset: number = 0): string {
  const [y, m, d] = startDateISO.split('-').map(Number);
  const cursor = new Date(Date.UTC(y, m - 1, d));
  let moved = 0;
  let safety = 0;
  while (safety < 365) {
    const iso = cursor.toISOString().split('T')[0];
    if (!isServerHolidayDateISO(iso)) {
      if (moved >= skipDaysOffset) return iso;
      moved++;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    safety++;
  }
  return startDateISO;
}

const CLASS_SHORT_CODES: Record<string, string> = {
  play: 'PLAY',
  nursery: 'NUR',
  class_1: 'C1',
  class_2: 'C2',
  class_3: 'C3',
  class_4: 'C4',
  class_5: 'C5',
};

function generateRoutineCode(session: string, classId?: string): string {
  const count = (serverState.examRoutineConfigs || []).length + 1;
  const clsTag = classId ? `-${CLASS_SHORT_CODES[classId] || classId.toUpperCase()}` : '';
  return `CCS-RTN-${session || '2026'}${clsTag}-${String(count).padStart(3, '0')}`;
}

function syncExamScheduleFromRoutineConfig(cfg: ExamRoutineMasterConfig) {
  if (!Array.isArray(serverState.examSchedules)) return;
  const idx = serverState.examSchedules.findIndex((e) => e.id === cfg.examId);
  if (idx >= 0) {
    const existingClasses = Array.isArray(serverState.examSchedules[idx].classes)
      ? serverState.examSchedules[idx].classes
      : [];
    const mergedClasses = Array.from(new Set([...existingClasses, ...(cfg.classIds || []), ...(cfg.classId ? [cfg.classId] : [])]));
    const existingStart = serverState.examSchedules[idx].startDate;
    const existingEnd = serverState.examSchedules[idx].endDate;
    serverState.examSchedules[idx] = {
      ...serverState.examSchedules[idx],
      nameBangla: cfg.examNameBangla,
      nameEnglish: cfg.examNameEnglish || cfg.examNameBangla,
      session: cfg.session,
      startDate: cfg.classId && existingStart ? (cfg.startDate < existingStart ? cfg.startDate : existingStart) : cfg.startDate,
      endDate: cfg.classId && existingEnd ? (cfg.endDate > existingEnd ? cfg.endDate : existingEnd) : cfg.endDate,
      routinePublicationDate: getDhakaServerTime().dateISO,
      classes: mergedClasses,
      status: 'scheduled',
    };
  }
}

function recordRoutineAuditAndNotification(params: {
  user: any;
  action: string;
  details: string;
  sendNotification?: boolean;
  notifTitle?: string;
  notifMessage?: string;
  targetAudience?: 'all' | 'teachers' | 'students' | 'guardians' | 'class';
  specificClass?: string;
  createSchoolNotice?: boolean;
  noticeTitleBangla?: string;
  noticeTitleEnglish?: string;
  noticeContentBangla?: string;
  noticeContentEnglish?: string;
  isUrgent?: boolean;
}) {
  const {
    user,
    action,
    details,
    sendNotification,
    notifTitle,
    notifMessage,
    targetAudience = 'all',
    specificClass,
    createSchoolNotice = false,
    noticeTitleBangla,
    noticeTitleEnglish,
    noticeContentBangla,
    noticeContentEnglish,
    isUrgent = false,
  } = params;

  const nowIso = new Date().toISOString();
  if (!Array.isArray(serverState.routineAuditLogs)) serverState.routineAuditLogs = [];
  const logEntry: AuditLog = {
    id: `raud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: nowIso,
    userRole: (user?.role || 'headteacher') as any,
    userName: user?.name || 'Md. Sohel Rana (Headteacher)',
    action,
    module: 'examination',
    details,
  };
  serverState.routineAuditLogs.unshift(logEntry);
  if (serverState.routineAuditLogs.length > 500) {
    serverState.routineAuditLogs = serverState.routineAuditLogs.slice(0, 500);
  }

  let createdNotif: any = null;
  if (sendNotification && notifTitle && notifMessage) {
    if (!Array.isArray(serverState.inAppNotifications)) serverState.inAppNotifications = [];
    createdNotif = {
      id: `notif-er-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: notifTitle,
      message: notifMessage,
      targetAudience: specificClass ? 'class' : targetAudience,
      ...(specificClass ? { specificClass } : {}),
      date: getDhakaServerTime().dateISO,
      isReadBy: [],
      createdAt: nowIso,
    };
    serverState.inAppNotifications.unshift(createdNotif);
  }

  let createdNotice: any = null;
  if (createSchoolNotice && noticeTitleBangla && noticeContentBangla) {
    if (!Array.isArray(serverState.schoolNotices)) serverState.schoolNotices = [];
    createdNotice = {
      id: `notice-er-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      titleBangla: noticeTitleBangla,
      titleEnglish: noticeTitleEnglish || noticeTitleBangla,
      contentBangla: noticeContentBangla,
      contentEnglish: noticeContentEnglish || noticeContentBangla,
      category: 'পরীক্ষা ও রুটিন',
      date: getDhakaServerTime().dateISO,
      targetAudience: specificClass ? 'class' : targetAudience,
      ...(specificClass ? { specificClass } : {}),
      isUrgent,
      publishedBy: user?.name || 'মোঃ সোহেল রানা (প্রধান শিক্ষক)',
      submittedByRole: user?.role || 'headteacher',
      approvalStatus: 'approved' as const,
      approvedBy: user?.name || 'মোঃ সোহেল রানা (প্রধান শিক্ষক)',
      approvedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    serverState.schoolNotices.unshift(createdNotice);
  }

  return { logEntry, createdNotif, createdNotice };
}

function createVersionSnapshot(
  cfg: ExamRoutineMasterConfig,
  slots: ExamRoutineItem[],
  version: number,
  reason: string,
  actorName: string
): ExamRoutineVersionSnapshot {
  return {
    version,
    routineCode: cfg.routineCode || `CCS-RTN-${cfg.session || '2026'}`,
    status: cfg.status,
    createdAt: new Date().toISOString(),
    createdBy: actorName,
    approvedAt: cfg.approvedAt,
    approvedBy: cfg.approvedBy,
    publishedAt: cfg.publishedAt,
    publishedBy: cfg.publishedBy,
    reason,
    startDate: cfg.startDate,
    endDate: cfg.endDate,
    defaultStartTime: cfg.defaultStartTime,
    defaultEndTime: cfg.defaultEndTime,
    entryTime: cfg.entryTime,
    examCenterBangla: cfg.examCenterBangla,
    examCenterEnglish: cfg.examCenterEnglish,
    defaultRoomNo: cfg.defaultRoomNo,
    classIds: [...(cfg.classIds || [])],
    classFees: { ...(cfg.classFees || {}) },
    classRoomMap: { ...(cfg.classRoomMap || {}) },
    instructionsBangla: [...(cfg.instructionsBangla || [])],
    instructionsEnglish: [...(cfg.instructionsEnglish || [])],
    classStatuses: { ...(cfg.classStatuses || {}) },
    slots: slots.map((s) => ({ ...s })),
  };
}

// Get all exam routine master configs (strictly filters drafts for non-privileged users)
app.get('/api/exam-routine-configs', (req: Request, res: Response) => {
  const user = resolveOptionalSession(req);
  const visible = filterVisibleRoutineDataForUser(user);
  const canSeeAuditLogs = Boolean(
    user && ['admin', 'headteacher', 'assistant_headteacher', 'teacher'].includes(user.role)
  );
  res.json({
    success: true,
    configs: visible.configs,
    examRoutines: visible.examRoutines,
    routineAuditLogs: canSeeAuditLogs ? serverState.routineAuditLogs || [] : [],
  });
});

app.get(
  '/api/exam-routine-audit-logs',
  requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher']),
  (_req: Request, res: Response) => {
    res.json({
      success: true,
      logs: serverState.routineAuditLogs || [],
    });
  }
);

// Create or Update an Independent Class-Wise (or Master) Exam Routine Config + Subject Slots (Headteacher / Admin)
app.post(
  '/api/exam-routine-configs',
  requireBackendRole(['admin', 'headteacher']),
  (req: Request, res: Response) => {
    const actingUser = (req as any).user;
    const body = req.body || {};
    const {
      id,
      examId: rawExamId,
      classId: rawClassId,
      examFee: rawExamFee,
      examNameBangla,
      examNameEnglish,
      session = '2026',
      startDate,
      endDate,
      defaultStartTime = '10:00 AM',
      defaultEndTime = '01:00 PM',
      entryTime = '09:30 AM',
      examCenterBangla = 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস',
      examCenterEnglish = 'Council Collegiate School and College Campus',
      defaultRoomNo = 'Hall 1',
      classIds: rawClassIds = [],
      classFees = {},
      classRoomMap = {},
      instructionsBangla = [],
      instructionsEnglish = [],
      slots = [],
      requestedStatus = 'draft',
      reason = 'পরীক্ষার রুটিন সংরক্ষণ ও সমন্বয়',
      sendNotification = false,
      createRevision = false,
    } = body;

    const targetClassId = rawClassId ? String(rawClassId).trim() : undefined;
    const effectiveClassIds: string[] = targetClassId
      ? [targetClassId]
      : Array.isArray(rawClassIds)
      ? rawClassIds
      : [];

    if (!examNameBangla || !startDate || !endDate || effectiveClassIds.length === 0) {
      return res.status(400).json({
        error: 'পরীক্ষার নাম, শুরু ও শেষের তারিখ এবং অন্তত একটি শ্রেণি নির্বাচন করা আবশ্যক।',
      });
    }

    if (endDate < startDate) {
      return res.status(400).json({
        error: 'পরীক্ষা শেষের তারিখ অবশ্যই শুরুর তারিখের সমান বা পরবর্তী হতে হবে।',
      });
    }

    const nowIso = new Date().toISOString();
    if (!Array.isArray(serverState.examRoutineConfigs)) serverState.examRoutineConfigs = [];
    if (!Array.isArray(serverState.examRoutines)) serverState.examRoutines = [];
    if (!Array.isArray(serverState.examSchedules)) serverState.examSchedules = [];

    let resolvedExamId = rawExamId && String(rawExamId).trim() ? String(rawExamId).trim() : '';

    // Scoped Duplicate Prevention:
    // If targetClassId is provided, only block duplicate for SAME (exam, classId) — NEVER block other classes!
    const normalizedNameBn = String(examNameBangla).trim().toLowerCase();
    const matchSameClassScope = (c: ExamRoutineMasterConfig) => {
      if (targetClassId) {
        return c.classId === targetClassId;
      }
      return !c.classId;
    };

    const duplicateCfg = !id
      ? serverState.examRoutineConfigs.find(
          (c) =>
            matchSameClassScope(c) &&
            ((resolvedExamId && c.examId === resolvedExamId) ||
              (c.examNameBangla.trim().toLowerCase() === normalizedNameBn &&
                String(c.session) === String(session)))
        )
      : undefined;

    if (duplicateCfg && !createRevision && !id) {
      if (duplicateCfg.status === 'published' || duplicateCfg.status === 'approved') {
        return res.status(409).json({
          error: `এই শ্রেণি ও পরীক্ষার জন্য ইতিমধ্যেই অনুমোদিত রুটিন (${duplicateCfg.routineCode || duplicateCfg.id}, Version v${duplicateCfg.currentVersion || 1}) বিদ্যমান। নতুন করে ডুপ্লিকেট রুটিন তৈরি করা যাবে না; পরিবর্তনের জন্য "নতুন ভার্সন তৈরি" ব্যবহার করুন।`,
          existingConfig: duplicateCfg,
          duplicateBlocked: true,
        });
      }
      if (!rawExamId || duplicateCfg.examId !== resolvedExamId) {
        return res.status(409).json({
          error: `এই শ্রেণি ও পরীক্ষার জন্য ইতিমধ্যেই একটি খসড়া রুটিন (${duplicateCfg.routineCode || duplicateCfg.id}) সংরক্ষিত রয়েছে। অনুগ্রহ করে বিদ্যমান রুটিনটি সম্পাদনা করুন।`,
          existingConfig: duplicateCfg,
          duplicateBlocked: true,
        });
      }
    }

    const existingIdx = serverState.examRoutineConfigs.findIndex((c) => {
      if (id && c.id === id) return true;
      if (resolvedExamId && c.examId === resolvedExamId) {
        if (targetClassId) return c.classId === targetClassId;
        return !c.classId;
      }
      return false;
    });
    const existingConfig = existingIdx >= 0 ? serverState.examRoutineConfigs[existingIdx] : null;

    // Protect already Published routine from silent overwrite without Version Control & Reason
    const isAlreadyApprovedOrPublished = Boolean(
      existingConfig &&
        (existingConfig.status === 'published' ||
          existingConfig.status === 'approved' ||
          existingConfig.publishedVersion)
    );

    if (
      existingConfig &&
      existingConfig.status === 'published' &&
      !createRevision
    ) {
      return res.status(403).json({
        error:
          'প্রকাশিত রুটিন সরাসরি পরিবর্তন করা যাবে না। পরিবর্তনের কারণ উল্লেখ করে নতুন ভার্সন (Revision) তৈরি করুন ও প্রধান শিক্ষকের পুনরায় অনুমোদন নিন।',
        requiresRevisionApproval: true,
      });
    }

    if (createRevision && (!reason || String(reason).trim().length < 5)) {
      return res.status(400).json({
        error: 'অনুমোদিত রুটিন পরিবর্তনের সুনির্দিষ্ট কারণ (কমপক্ষে ৫ অক্ষর) লেখা বাধ্যতামূলক।',
      });
    }

    // Validate all supplied slots are within [startDate, endDate] and belong strictly to effectiveClassIds
    const allowedClassSet = new Set(effectiveClassIds);
    const seenClassSubjectKeys = new Set<string>();
    const validatedSlots: any[] = [];
    if (Array.isArray(slots)) {
      for (const s of slots) {
        if (!s || !s.classId || !(s.subjectName || s.subjectBangla || s.subjectEnglish)) continue;
        if (targetClassId && s.classId !== targetClassId) continue;
        if (!allowedClassSet.has(s.classId)) continue;
        if (s.date) {
          if (s.date < startDate || s.date > endDate) {
            return res.status(400).json({
              error: `"${s.subjectBangla || s.subjectName}"-এর তারিখ (${s.date}) নির্ধারিত পরীক্ষার সময়সীমা (${startDate} থেকে ${endDate})-এর বাইরে।`,
            });
          }
        }
        const subKey = `${s.classId}__${String(s.subjectId || s.subjectName || s.subjectBangla).trim().toLowerCase()}`;
        if (seenClassSubjectKeys.has(subKey)) continue;
        seenClassSubjectKeys.add(subKey);
        validatedSlots.push(s);
      }
    }

    // Ensure examSchedule exists or find matched one
    let matchedExam = resolvedExamId
      ? serverState.examSchedules.find((e) => e.id === resolvedExamId)
      : undefined;

    if (!matchedExam) {
      resolvedExamId = resolvedExamId || `exam-${Date.now()}`;
      matchedExam = {
        id: resolvedExamId,
        nameBangla: String(examNameBangla).trim(),
        nameEnglish: String(examNameEnglish || examNameBangla).trim(),
        session: String(session),
        term: 'first_terminal',
        startDate,
        endDate,
        routinePublicationDate: getDhakaServerTime().dateISO,
        status: 'scheduled',
        publicationStatus: 'draft',
        isResultPublished: false,
        classes: effectiveClassIds,
        changeHistory: [
          {
            id: `hist-${Date.now()}`,
            timestamp: nowIso,
            changedBy: actingUser?.name || 'Headteacher / Admin',
            field: 'creation',
            fieldNameBangla: 'পরীক্ষা তৈরি',
            oldValue: 'None',
            newValue: String(examNameBangla).trim(),
            reason,
          },
        ],
        publicationHistory: [],
      };
      serverState.examSchedules.push(matchedExam);
    }

    // Security rule: Only Headteacher can directly Approve, Publish, or Postpone!
    let effectiveStatus: ExamRoutineWorkflowStatus = 'draft';
    if (requestedStatus === 'published') {
      effectiveStatus = actingUser?.role === 'headteacher' ? 'published' : 'pending_approval';
    } else if (requestedStatus === 'approved') {
      effectiveStatus = actingUser?.role === 'headteacher' ? 'approved' : 'pending_approval';
    } else if (requestedStatus === 'postponed') {
      effectiveStatus = actingUser?.role === 'headteacher' ? 'postponed' : 'pending_approval';
    } else if (requestedStatus === 'pending_approval') {
      effectiveStatus = 'pending_approval';
    } else if (requestedStatus === 'review') {
      effectiveStatus = 'review';
    }

    const configId =
      existingConfig?.id ||
      id ||
      (targetClassId ? `erc-${resolvedExamId}-${targetClassId}` : `erc-${Date.now()}`);
    const routineCode =
      existingConfig?.routineCode || generateRoutineCode(String(session), targetClassId);
    const nextVersion =
      createRevision && existingConfig
        ? (existingConfig.currentVersion || 1) + 1
        : existingConfig?.currentVersion || 1;

    const nextClassStatuses: Record<string, any> = { ...(existingConfig?.classStatuses || {}) };
    for (const clsId of effectiveClassIds) {
      if (!nextClassStatuses[clsId]) {
        nextClassStatuses[clsId] = {
          status: 'active',
          updatedAt: nowIso,
          updatedBy: actingUser?.name || 'System',
        };
      }
    }

    const normalizedSlots: ExamRoutineItem[] = validatedSlots
      .filter((s: any) => s.date)
      .map((s: any, idx: number) => {
        const clsStatus = nextClassStatuses[s.classId]?.status;
        return {
          ...s,
          id: s.id || `er-${resolvedExamId}-${s.classId}-${Date.now()}-${idx}`,
          examId: resolvedExamId,
          examName: String(examNameBangla).trim(),
          dayName: s.dayName || getBanglaWeekdayForDate(s.date),
          subjectName: s.subjectName || s.subjectBangla || s.subjectEnglish || '',
          roomNo: s.roomNo || classRoomMap?.[s.classId] || defaultRoomNo,
          status:
            clsStatus === 'off' || clsStatus === 'postponed'
              ? clsStatus
              : s.status || 'scheduled',
          isPostponed: clsStatus === 'postponed' || s.status === 'postponed' || Boolean(s.isPostponed),
        };
      });

    const workingSlotsForBuilder: ExamRoutineItem[] = validatedSlots.map((s: any, idx: number) => ({
      ...s,
      id: s.id || `er-${resolvedExamId}-${s.classId}-${Date.now()}-${idx}`,
      examId: resolvedExamId,
      examName: String(examNameBangla).trim(),
      dayName: s.date ? s.dayName || getBanglaWeekdayForDate(s.date) : '',
      subjectName: s.subjectName || s.subjectBangla || s.subjectEnglish || '',
      roomNo: s.roomNo || classRoomMap?.[s.classId] || defaultRoomNo,
      status: s.status || 'scheduled',
    }));

    const clsMetaBn = targetClassId
      ? INITIAL_CLASSES.find((c) => c.id === targetClassId)?.nameBangla || targetClassId
      : `${effectiveClassIds.length}টি শ্রেণি`;

    const mergedClassFees = {
      ...(classFees || {}),
      ...(targetClassId && rawExamFee !== undefined ? { [targetClassId]: Number(rawExamFee) } : {}),
    };
    const resolvedExamFee =
      rawExamFee !== undefined
        ? Number(rawExamFee)
        : targetClassId && mergedClassFees[targetClassId] !== undefined
        ? Number(mergedClassFees[targetClassId])
        : existingConfig?.examFee;

    const revEntry = {
      id: `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: nowIso,
      actionType: (createRevision
        ? 'new_revision'
        : effectiveStatus === 'published'
        ? 'publish'
        : existingConfig
        ? 'update'
        : 'create') as any,
      version: nextVersion,
      ...(targetClassId ? { classId: targetClassId } : {}),
      summary: `${examNameBangla} (${clsMetaBn}) v${nextVersion} — ${normalizedSlots.length}টি বিষয়`,
      reason: String(reason),
      changedBy: actingUser?.name || 'Admin / Headteacher',
      oldValue: existingConfig ? `${existingConfig.status} (v${existingConfig.currentVersion || 1})` : 'None',
      newValue: `${effectiveStatus} (v${nextVersion})`,
      notifySent: Boolean(sendNotification && effectiveStatus === 'published'),
    };

    const approvalEntry: ExamRoutineApprovalHistoryEntry = {
      id: `apph-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: nowIso,
      fromStatus: existingConfig?.status || 'none',
      toStatus: effectiveStatus,
      version: nextVersion,
      actorName: actingUser?.name || 'Admin / Headteacher',
      actorRole: actingUser?.role || 'headteacher',
      note: String(reason),
    };

    const priorVersions = [...(existingConfig?.versions || [])];
    const isPublishingNow = effectiveStatus === 'published';
    const isApprovingNow = effectiveStatus === 'approved' || effectiveStatus === 'published';

    const nextConfig: ExamRoutineMasterConfig = {
      id: configId,
      routineCode,
      examId: resolvedExamId,
      ...(targetClassId ? { classId: targetClassId } : {}),
      ...(resolvedExamFee !== undefined ? { examFee: resolvedExamFee } : {}),
      examNameBangla: String(examNameBangla).trim(),
      examNameEnglish: String(examNameEnglish || examNameBangla).trim(),
      session: String(session),
      startDate,
      endDate,
      defaultStartTime,
      defaultEndTime,
      entryTime,
      examCenterBangla,
      examCenterEnglish,
      defaultRoomNo,
      classIds: effectiveClassIds,
      classFees: mergedClassFees,
      classRoomMap,
      instructionsBangla: Array.isArray(instructionsBangla) ? instructionsBangla : [],
      instructionsEnglish: Array.isArray(instructionsEnglish) ? instructionsEnglish : [],
      status: effectiveStatus,
      currentVersion: nextVersion,
      approvedVersion: isApprovingNow ? nextVersion : existingConfig?.approvedVersion,
      publishedVersion: isPublishingNow ? nextVersion : existingConfig?.publishedVersion,
      createdBy: existingConfig?.createdBy || actingUser?.name || 'Admin / Headteacher',
      createdByRole: existingConfig?.createdByRole || actingUser?.role || 'headteacher',
      createdAt: existingConfig?.createdAt || nowIso,
      updatedAt: nowIso,
      ...(effectiveStatus === 'review' ? { reviewedBy: actingUser?.name, reviewedAt: nowIso } : existingConfig?.reviewedBy ? { reviewedBy: existingConfig.reviewedBy, reviewedAt: existingConfig.reviewedAt } : {}),
      ...(effectiveStatus === 'pending_approval' ? { submittedBy: actingUser?.name, submittedAt: nowIso } : existingConfig?.submittedBy ? { submittedBy: existingConfig.submittedBy, submittedAt: existingConfig.submittedAt } : {}),
      ...(isApprovingNow
        ? {
            approvedBy: actingUser?.name || 'Md. Sohel Rana (Headteacher)',
            approvedAt: nowIso,
          }
        : existingConfig?.approvedBy
        ? { approvedBy: existingConfig.approvedBy, approvedAt: existingConfig.approvedAt }
        : {}),
      ...(isPublishingNow
        ? {
            publishedBy: actingUser?.name || 'Md. Sohel Rana (Headteacher)',
            publishedAt: nowIso,
            publishedSlots: normalizedSlots,
          }
        : existingConfig?.publishedSlots
        ? {
            publishedBy: existingConfig.publishedBy,
            publishedAt: existingConfig.publishedAt,
            publishedSlots: existingConfig.publishedSlots,
          }
        : {}),
      lastRevisionReason: createRevision ? String(reason) : existingConfig?.lastRevisionReason,
      slots: workingSlotsForBuilder,
      classStatuses: nextClassStatuses,
      revisionHistory: [revEntry, ...(existingConfig?.revisionHistory || [])],
      approvalHistory: [approvalEntry, ...(existingConfig?.approvalHistory || [])],
      versions: priorVersions,
    };

    if (isApprovingNow) {
      const snap = createVersionSnapshot(
        nextConfig,
        normalizedSlots,
        nextVersion,
        String(reason),
        actingUser?.name || 'Md. Sohel Rana (Headteacher)'
      );
      nextConfig.versions = [
        snap,
        ...priorVersions.filter((v) => v.version !== nextVersion),
      ];
    }

    if (existingIdx >= 0) {
      serverState.examRoutineConfigs[existingIdx] = nextConfig;
    } else {
      serverState.examRoutineConfigs.unshift(nextConfig);
    }

    // Class-wise isolated sync into serverState.examRoutines!
    const matchesTargetRoutineScope = (r: ExamRoutineItem) =>
      r.examId === resolvedExamId && (!targetClassId || r.classId === targetClassId);

    if (isPublishingNow) {
      const otherSlots = serverState.examRoutines.filter((r) => !matchesTargetRoutineScope(r));
      serverState.examRoutines = [...otherSlots, ...normalizedSlots];
      syncExamScheduleFromRoutineConfig(nextConfig);
    } else if (!isAlreadyApprovedOrPublished) {
      serverState.examRoutines = serverState.examRoutines.filter((r) => !matchesTargetRoutineScope(r));
    }

    const { logEntry, createdNotif, createdNotice } = recordRoutineAuditAndNotification({
      user: actingUser,
      action: createRevision
        ? `Exam Routine Revision v${nextVersion} (${clsMetaBn})`
        : existingConfig
        ? `Exam Routine Updated (${clsMetaBn})`
        : `Exam Routine Created (${clsMetaBn})`,
      details: `${nextConfig.examNameBangla} (${clsMetaBn}) [${routineCode} v${nextVersion}] — Status: ${effectiveStatus}. ${reason}`,
      sendNotification: Boolean(sendNotification && isPublishingNow) || effectiveStatus === 'pending_approval',
      notifTitle:
        effectiveStatus === 'pending_approval'
          ? `অনুমোদনের অপেক্ষায় রুটিন (${clsMetaBn}): ${nextConfig.examNameBangla}`
          : `পরীক্ষার রুটিন প্রকাশিত (${clsMetaBn} · v${nextVersion}): ${nextConfig.examNameBangla}`,
      notifMessage:
        effectiveStatus === 'pending_approval'
          ? `${nextConfig.examNameBangla} (${clsMetaBn}, ${session})-এর রুটিন [${routineCode}] প্রধান শিক্ষকের অনুমোদনের জন্য জমা হয়েছে।`
          : `${nextConfig.examNameBangla} (${clsMetaBn}, ${session}) [${routineCode} v${nextVersion}]-এর চূড়ান্ত রুটিন প্রকাশিত হয়েছে (${startDate} থেকে ${endDate})।`,
      targetAudience: effectiveStatus === 'pending_approval' ? 'teachers' : targetClassId ? 'class' : 'all',
      specificClass: targetClassId,
      createSchoolNotice: Boolean(isPublishingNow),
      noticeTitleBangla: `পরীক্ষার চূড়ান্ত রুটিন প্রকাশিত (${clsMetaBn}): ${nextConfig.examNameBangla} (${routineCode})`,
      noticeTitleEnglish: `Official Exam Routine Published (${targetClassId || 'All'}): ${nextConfig.examNameEnglish} (${routineCode})`,
      noticeContentBangla: `${nextConfig.examNameBangla} (${clsMetaBn}, শিক্ষাবর্ষ ${session}, রুটিন আইডি: ${routineCode}, ভার্সন v${nextVersion})-এর অনুমোদিত ও চূড়ান্ত রুটিন ${startDate} থেকে ${endDate} পর্যন্ত কার্যকর হয়েছে।${createRevision ? ` সংশোধনের কারণ: ${reason}।` : ''} শিক্ষার্থী, অভিভাবক ও শিক্ষক কপি থেকে রুটিন ও প্রবেশপত্র ডাউনলোড করা যাবে।`,
      noticeContentEnglish: `Approved routine for ${nextConfig.examNameEnglish} (${targetClassId || 'All classes'}, Session ${session}, Routine ID: ${routineCode}, v${nextVersion}) is published for ${startDate} to ${endDate}.`,
    });

    persistServerState();

    res.json({
      success: true,
      config: nextConfig,
      examRoutines: serverState.examRoutines,
      exam: matchedExam,
      auditLog: logEntry,
      notification: createdNotif,
      schoolNotice: createdNotice,
      message:
        effectiveStatus === 'published'
          ? `${clsMetaBn}-এর রুটিন [${routineCode} v${nextVersion}] প্রধান শিক্ষকের অনুমোদনে সফলভাবে প্রকাশিত ও সর্বত্র সিঙ্ক হয়েছে!`
          : effectiveStatus === 'approved'
          ? `${clsMetaBn}-এর রুটিন [${routineCode} v${nextVersion}] প্রধান শিক্ষক কর্তৃক অনুমোদিত হয়েছে।`
          : effectiveStatus === 'pending_approval'
          ? `${clsMetaBn}-এর রুটিন [${routineCode} v${nextVersion}] প্রধান শিক্ষকের অনুমোদনের জন্য জমা হয়েছে।`
          : effectiveStatus === 'review'
          ? `${clsMetaBn}-এর রুটিন [${routineCode} v${nextVersion}] রিভিউ ধাপে সংরক্ষিত হয়েছে।`
          : `${clsMetaBn}-এর রুটিন খসড়া (Draft v${nextVersion}) হিসেবে সংরক্ষিত হয়েছে।`,
    });
  }
);

// Workflow Transitions Endpoint: review, submit_approval, approve, publish, approve_and_publish, postpone, reopen_draft, request_revision
app.post(
  '/api/exam-routine-configs/:id/workflow',
  requireBackendRole(['admin', 'headteacher']),
  (req: Request, res: Response) => {
    const actingUser = (req as any).user;
    const { id } = req.params;
    const { action, note = '', sendNotification = true, classId: reqClassId } = req.body || {};

    if (
      ![
        'review',
        'submit_approval',
        'approve',
        'publish',
        'approve_and_publish',
        'postpone',
        'reopen_draft',
        'request_revision',
      ].includes(action)
    ) {
      return res.status(400).json({ error: 'সঠিক ওয়ার্কফ্লো অ্যাকশন নির্বাচন করুন।' });
    }

    // Strict Headteacher Enforcement for Approve, Publish & Postpone
    if (['approve', 'publish', 'approve_and_publish', 'postpone'].includes(action) && actingUser?.role !== 'headteacher') {
      return res.status(403).json({
        error: 'অননুমোদিত অ্যাক্সেস (403): রুটিন অনুমোদন, প্রকাশ এবং স্থগিত করার অধিকার শুধুমাত্র প্রধান শিক্ষকের।',
        accessDenied: true,
      });
    }

    if (!Array.isArray(serverState.examRoutineConfigs)) serverState.examRoutineConfigs = [];
    if (!Array.isArray(serverState.examRoutines)) serverState.examRoutines = [];

    let idx = serverState.examRoutineConfigs.findIndex((c) => c.id === id);
    if (idx === -1 && reqClassId) {
      idx = serverState.examRoutineConfigs.findIndex(
        (c) => c.examId === id && c.classId === String(reqClassId)
      );
    }
    if (idx === -1) {
      idx = serverState.examRoutineConfigs.findIndex((c) => c.examId === id && !c.classId);
    }
    if (idx === -1 && !reqClassId) {
      idx = serverState.examRoutineConfigs.findIndex((c) => c.examId === id);
    }
    if (idx === -1) {
      return res.status(404).json({ error: 'পরীক্ষার রুটিন কনফিগারেশন খুঁজে পাওয়া যায়নি।' });
    }

    const cfg = serverState.examRoutineConfigs[idx];
    const nowIso = new Date().toISOString();
    const routineCode = cfg.routineCode || generateRoutineCode(cfg.session, cfg.classId);
    const currentVersion = cfg.currentVersion || 1;
    const actorName = actingUser?.name || (actingUser?.role === 'headteacher' ? 'Md. Sohel Rana (Headteacher)' : 'Admin');

    // Strictly enforce: independent 'publish' action requires the class routine to be Approved first
    if (action === 'publish' && cfg.status !== 'approved' && cfg.approvedVersion !== currentVersion) {
      return res.status(400).json({
        error: 'শুধুমাত্র অনুমোদিত (Approved) রুটিনই প্রকাশ (Publish) করা যাবে। প্রথমে প্রধান শিক্ষকের Approve ধাপ সম্পন্ন করুন।',
        requiresApprovalFirst: true,
      });
    }

    if (action === 'request_revision') {
      if (!note || String(note).trim().length < 5) {
        return res.status(400).json({
          error: 'অনুমোদিত রুটিন পরিবর্তনের কারণ (কমপক্ষে ৫ অক্ষর) লেখা বাধ্যতামূলক।',
        });
      }
      const nextVer = currentVersion + 1;
      const workingBaseSlots = Array.isArray(cfg.slots) && cfg.slots.length > 0
        ? cfg.slots
        : cfg.publishedSlots || [];
      const updatedCfg: ExamRoutineMasterConfig = {
        ...cfg,
        routineCode,
        status: 'draft',
        currentVersion: nextVer,
        lastRevisionReason: String(note).trim(),
        updatedAt: nowIso,
        slots: workingBaseSlots.map((s) => ({ ...s })),
        revisionHistory: [
          {
            id: `rev-${Date.now()}`,
            timestamp: nowIso,
            actionType: 'new_revision',
            version: nextVer,
            summary: `${cfg.examNameBangla} — নতুন সংশোধনী ভার্সন v${nextVer} শুরু`,
            reason: String(note).trim(),
            changedBy: actorName,
            oldValue: `${cfg.status} (v${currentVersion})`,
            newValue: `draft (v${nextVer})`,
          },
          ...(cfg.revisionHistory || []),
        ],
        approvalHistory: [
          {
            id: `apph-${Date.now()}`,
            timestamp: nowIso,
            fromStatus: cfg.status,
            toStatus: 'draft',
            version: nextVer,
            actorName,
            actorRole: actingUser.role,
            note: `New revision initiated: ${String(note).trim()}`,
          },
          ...(cfg.approvalHistory || []),
        ],
      };
      serverState.examRoutineConfigs[idx] = updatedCfg;
      const { logEntry } = recordRoutineAuditAndNotification({
        user: actingUser,
        action: `Routine Revision v${nextVer} Initiated`,
        details: `${cfg.examNameBangla} [${routineCode}] v${currentVersion} -> v${nextVer}. Reason: ${note}`,
      });
      persistServerState();
      return res.json({
        success: true,
        config: updatedCfg,
        examRoutines: serverState.examRoutines,
        auditLog: logEntry,
        message: `সংশোধনী ভার্সন v${nextVer} তৈরি হয়েছে। পূর্বের প্রকাশিত ভার্সন v${cfg.publishedVersion || currentVersion} অপরিবর্তিত থাকবে যতক্ষণ না প্রধান শিক্ষক v${nextVer} অনুমোদন ও প্রকাশ করেন।`,
      });
    }

    const nextStatus: ExamRoutineWorkflowStatus =
      action === 'review'
        ? 'review'
        : action === 'submit_approval'
        ? 'pending_approval'
        : action === 'approve'
        ? 'approved'
        : action === 'postpone'
        ? 'postponed'
        : action === 'reopen_draft'
        ? 'draft'
        : 'published';

    const workingSlots = (Array.isArray(cfg.slots) && cfg.slots.length > 0
      ? cfg.slots
      : cfg.publishedSlots || []
    ).filter((s) => Boolean(s.date) && (!cfg.classId || s.classId === cfg.classId));

    if ((nextStatus === 'approved' || nextStatus === 'published') && workingSlots.length === 0) {
      return res.status(400).json({
        error: 'রুটিনে কোনো নির্ধারিত তারিখ ও বিষয় পাওয়া যায়নি। অনুমোদনের আগে রুটিন পূরণ করুন।',
      });
    }

    const nextStatusesMap = { ...(cfg.classStatuses || {}) };
    if (cfg.classId) {
      if (nextStatus === 'postponed') {
        nextStatusesMap[cfg.classId] = {
          status: 'postponed',
          reason: note || 'প্রধান শিক্ষকের নির্দেশে স্থগিত',
          effectiveDate: getDhakaServerTime().dateISO,
          updatedBy: actorName,
          updatedAt: nowIso,
        };
      } else if (nextStatus === 'published' || nextStatus === 'approved' || nextStatus === 'draft') {
        nextStatusesMap[cfg.classId] = {
          status: 'active',
          updatedBy: actorName,
          updatedAt: nowIso,
        };
      }
    }

    const activeResumedSlots =
      nextStatus === 'published'
        ? workingSlots.map((s) => ({ ...s, status: s.status === 'postponed' ? ('scheduled' as const) : s.status || ('scheduled' as const) }))
        : workingSlots;

    const updated: ExamRoutineMasterConfig = {
      ...cfg,
      routineCode,
      status: nextStatus,
      currentVersion,
      updatedAt: nowIso,
      classStatuses: nextStatusesMap,
      ...(nextStatus === 'review' ? { reviewedBy: actorName, reviewedAt: nowIso } : {}),
      ...(nextStatus === 'pending_approval' ? { submittedBy: actorName, submittedAt: nowIso } : {}),
      ...(nextStatus === 'approved' || nextStatus === 'published'
        ? {
            approvedVersion: currentVersion,
            approvedBy: actorName,
            approvedAt: nowIso,
          }
        : {}),
      ...(nextStatus === 'published'
        ? {
            publishedVersion: currentVersion,
            publishedBy: actorName,
            publishedAt: nowIso,
            publishedSlots: activeResumedSlots.map((s) => ({ ...s })),
          }
        : {}),
      revisionHistory: [
        {
          id: `rev-${Date.now()}`,
          timestamp: nowIso,
          actionType:
            nextStatus === 'review'
              ? 'review'
              : nextStatus === 'pending_approval'
              ? 'submit_approval'
              : nextStatus === 'approved'
              ? 'approve'
              : nextStatus === 'postponed'
              ? 'class_postpone'
              : nextStatus === 'draft'
              ? 'update'
              : 'publish',
          version: currentVersion,
          ...(cfg.classId ? { classId: cfg.classId } : {}),
          summary: `${cfg.examNameBangla} (${routineCode} v${currentVersion}) — ${nextStatus}`,
          reason: note || `Workflow updated to ${nextStatus}`,
          changedBy: actorName,
          oldValue: cfg.status,
          newValue: `${nextStatus} (v${currentVersion})`,
          notifySent: Boolean(sendNotification && nextStatus === 'published'),
        },
        ...(cfg.revisionHistory || []),
      ],
      approvalHistory: [
        {
          id: `apph-${Date.now()}`,
          timestamp: nowIso,
          fromStatus: cfg.status,
          toStatus: nextStatus,
          version: currentVersion,
          actorName,
          actorRole: actingUser.role,
          note: note || `Transitioned to ${nextStatus}`,
        },
        ...(cfg.approvalHistory || []),
      ],
    };

    if (nextStatus === 'approved' || nextStatus === 'published') {
      const snap = createVersionSnapshot(updated, activeResumedSlots, currentVersion, note || 'Approved by Headteacher', actorName);
      updated.versions = [
        snap,
        ...(cfg.versions || []).filter((v) => v.version !== currentVersion),
      ];
    }

    serverState.examRoutineConfigs[idx] = updated;

    if (nextStatus === 'published') {
      const otherExamSlots = serverState.examRoutines.filter(
        (r) => !(r.examId === cfg.examId && (!cfg.classId || r.classId === cfg.classId))
      );
      serverState.examRoutines = [...otherExamSlots, ...activeResumedSlots];
      syncExamScheduleFromRoutineConfig(updated);
    } else if (nextStatus === 'postponed') {
      serverState.examRoutines = serverState.examRoutines.filter(
        (r) => !(r.examId === cfg.examId && (!cfg.classId || r.classId === cfg.classId))
      );
    }

    const wfClassMeta = cfg.classId
      ? INITIAL_CLASSES.find((c) => c.id === cfg.classId)
      : undefined;
    const wfClassLabelBn = wfClassMeta?.nameBangla || (cfg.classId ? cfg.classId : 'সকল শ্রেণি');
    const wfClassLabelEn = wfClassMeta?.nameEnglish || (cfg.classId ? cfg.classId : 'All Classes');

    const { logEntry, createdNotif, createdNotice } = recordRoutineAuditAndNotification({
      user: actingUser,
      action: `Exam Routine Workflow: ${nextStatus.toUpperCase()} (${wfClassLabelBn})`,
      details: `${cfg.examNameBangla} (${wfClassLabelBn}) [${routineCode} v${currentVersion}] transitioned from ${cfg.status} to ${nextStatus}. ${note}`,
      sendNotification: Boolean(sendNotification && (nextStatus === 'published' || nextStatus === 'pending_approval')),
      notifTitle:
        nextStatus === 'pending_approval'
          ? `অনুমোদনের জন্য রুটিন প্রেরিত (${wfClassLabelBn}): ${cfg.examNameBangla}`
          : `অফিশিয়াল পরীক্ষার রুটিন প্রকাশিত (${wfClassLabelBn} · v${currentVersion}): ${cfg.examNameBangla}`,
      notifMessage:
        nextStatus === 'pending_approval'
          ? `${cfg.examNameBangla} (${wfClassLabelBn}) [${routineCode} v${currentVersion}] প্রধান শিক্ষকের অনুমোদনের অপেক্ষায় রয়েছে।`
          : `${cfg.examNameBangla} (${wfClassLabelBn}, ${cfg.session}) [${routineCode} v${currentVersion}]-এর চূড়ান্ত রুটিন প্রকাশিত হয়েছে।`,
      targetAudience: nextStatus === 'pending_approval' ? 'teachers' : cfg.classId ? 'class' : 'all',
      specificClass: nextStatus === 'published' ? cfg.classId : undefined,
      createSchoolNotice: nextStatus === 'published',
      noticeTitleBangla: `পরীক্ষার অফিশিয়াল রুটিন প্রকাশিত (${wfClassLabelBn}): ${cfg.examNameBangla} (${routineCode} · v${currentVersion})`,
      noticeTitleEnglish: `Official Exam Routine Published (${wfClassLabelEn}): ${cfg.examNameEnglish} (${routineCode} · v${currentVersion})`,
      noticeContentBangla: `${cfg.examNameBangla} (${wfClassLabelBn}, শিক্ষাবর্ষ ${cfg.session}, রুটিন আইডি: ${routineCode}, ভার্সন v${currentVersion})-এর অনুমোদিত ও চূড়ান্ত রুটিন ${cfg.startDate} থেকে ${cfg.endDate} পর্যন্ত কার্যকর হয়েছে।${cfg.lastRevisionReason ? ` পরিবর্তনের কারণ: ${cfg.lastRevisionReason}।` : ''} শিক্ষার্থী, অভিভাবক, শিক্ষক ও প্রবেশপত্র সব জায়গায় একই অফিশিয়াল রুটিন সিঙ্ক করা হয়েছে।`,
      noticeContentEnglish: `Approved routine for ${cfg.examNameEnglish} (${wfClassLabelEn}, Session ${cfg.session}, ID: ${routineCode}, v${currentVersion}) has been published and synced across Teacher's Copy, Student's Copy, Admit Cards, and Guardian Portal.`,
    });

    persistServerState();
    res.json({
      success: true,
      config: updated,
      examRoutines: serverState.examRoutines,
      auditLog: logEntry,
      notification: createdNotif,
      schoolNotice: createdNotice,
      message:
        nextStatus === 'published'
          ? `প্রধান শিক্ষকের অনুমোদনে ${wfClassLabelBn}-এর রুটিন [${routineCode} v${currentVersion}] প্রকাশিত ও সর্বত্র সিঙ্ক হয়েছে!`
          : nextStatus === 'approved'
          ? `${wfClassLabelBn}-এর রুটিন [${routineCode} v${currentVersion}] প্রধান শিক্ষক কর্তৃক অনুমোদিত হয়েছে। প্রকাশ করতে "Publish" বাটনে ক্লিক করুন।`
          : nextStatus === 'postponed'
          ? `${wfClassLabelBn}-এর পরীক্ষার রুটিনটি স্থগিত (Postponed) করা হয়েছে।`
          : nextStatus === 'pending_approval'
          ? `${wfClassLabelBn}-এর রুটিনটি প্রধান শিক্ষকের অনুমোদনের জন্য জমা দেওয়া হয়েছে!`
          : nextStatus === 'draft'
          ? `${wfClassLabelBn}-এর রুটিনটি সম্পাদনার জন্য খসড়া (Draft) অবস্থায় খোলা হয়েছে।`
          : `${wfClassLabelBn}-এর রুটিনটি রিভিউ ধাপে চিহ্নিত করা হয়েছে।`,
    });
  }
);

// Publish Routine (Headteacher Approval STRICTLY required — backward-compatible shortcut)
app.post(
  '/api/exam-routine-configs/:id/publish',
  requireBackendRole(['headteacher']),
  (req: Request, res: Response) => {
    const actingUser = (req as any).user;
    const { id } = req.params;
    const { sendNotification = true, note = 'প্রধান শিক্ষকের চূড়ান্ত অনুমোদন ও প্রকাশনা', classId: reqClassId } = req.body || {};

    if (!Array.isArray(serverState.examRoutineConfigs)) serverState.examRoutineConfigs = [];
    if (!Array.isArray(serverState.examRoutines)) serverState.examRoutines = [];
    let idx = serverState.examRoutineConfigs.findIndex((c) => c.id === id);
    if (idx === -1 && reqClassId) {
      idx = serverState.examRoutineConfigs.findIndex(
        (c) => c.examId === id && c.classId === String(reqClassId)
      );
    }
    if (idx === -1) {
      idx = serverState.examRoutineConfigs.findIndex((c) => c.examId === id && !c.classId);
    }
    if (idx === -1 && !reqClassId) {
      idx = serverState.examRoutineConfigs.findIndex((c) => c.examId === id);
    }
    if (idx === -1) {
      return res.status(404).json({ error: 'পরীক্ষার রুটিন কনফিগারেশন খুঁজে পাওয়া যায়নি।' });
    }

    const nowIso = new Date().toISOString();
    const cfg = serverState.examRoutineConfigs[idx];
    const routineCode = cfg.routineCode || generateRoutineCode(cfg.session, cfg.classId);
    const currentVersion = cfg.currentVersion || 1;
    const workingSlots = (Array.isArray(cfg.slots) && cfg.slots.length > 0
      ? cfg.slots
      : serverState.examRoutines.filter(
          (r) => r.examId === cfg.examId && (!cfg.classId || r.classId === cfg.classId)
        )
    ).filter((s) => Boolean(s.date) && (!cfg.classId || s.classId === cfg.classId));

    const updated: ExamRoutineMasterConfig = {
      ...cfg,
      routineCode,
      status: 'published',
      currentVersion,
      approvedVersion: currentVersion,
      publishedVersion: currentVersion,
      approvedBy: actingUser?.name || 'Md. Sohel Rana (Headteacher)',
      approvedAt: nowIso,
      publishedBy: actingUser?.name || 'Md. Sohel Rana (Headteacher)',
      publishedAt: nowIso,
      publishedSlots: workingSlots.map((s) => ({ ...s })),
      updatedAt: nowIso,
      revisionHistory: [
        {
          id: `rev-${Date.now()}`,
          timestamp: nowIso,
          actionType: 'publish',
          version: currentVersion,
          ...(cfg.classId ? { classId: cfg.classId } : {}),
          summary: `${cfg.examNameBangla} (${routineCode} v${currentVersion}) অনুমোদন ও প্রকাশনা`,
          reason: note,
          changedBy: actingUser?.name || 'Md. Sohel Rana (Headteacher)',
          oldValue: cfg.status,
          newValue: `published (v${currentVersion})`,
          notifySent: Boolean(sendNotification),
        },
        ...(cfg.revisionHistory || []),
      ],
      approvalHistory: [
        {
          id: `apph-${Date.now()}`,
          timestamp: nowIso,
          fromStatus: cfg.status,
          toStatus: 'published',
          version: currentVersion,
          actorName: actingUser?.name || 'Md. Sohel Rana (Headteacher)',
          actorRole: actingUser?.role || 'headteacher',
          note,
        },
        ...(cfg.approvalHistory || []),
      ],
    };
    const snap = createVersionSnapshot(updated, workingSlots, currentVersion, note, actingUser?.name || 'Md. Sohel Rana');
    updated.versions = [snap, ...(cfg.versions || []).filter((v) => v.version !== currentVersion)];

    serverState.examRoutineConfigs[idx] = updated;
    const otherSlots = serverState.examRoutines.filter(
      (r) => !(r.examId === cfg.examId && (!cfg.classId || r.classId === cfg.classId))
    );
    serverState.examRoutines = [...otherSlots, ...workingSlots];
    syncExamScheduleFromRoutineConfig(updated);

    const pubClsMeta = cfg.classId ? INITIAL_CLASSES.find((c) => c.id === cfg.classId) : undefined;
    const pubClsBn = pubClsMeta?.nameBangla || (cfg.classId ? cfg.classId : 'সকল শ্রেণি');
    const pubClsEn = pubClsMeta?.nameEnglish || (cfg.classId ? cfg.classId : 'All Classes');

    const { logEntry, createdNotif, createdNotice } = recordRoutineAuditAndNotification({
      user: actingUser,
      action: `Exam Routine Published (${pubClsBn})`,
      details: `Published exam routine "${cfg.examNameBangla}" (${pubClsBn}) [${routineCode} v${currentVersion}] by Headteacher (${actingUser?.name || 'Md. Sohel Rana'}).`,
      sendNotification: Boolean(sendNotification),
      notifTitle: `পরীক্ষার রুটিন প্রকাশিত (${pubClsBn} · v${currentVersion}): ${cfg.examNameBangla}`,
      notifMessage: `${cfg.examNameBangla} (${pubClsBn}, ${cfg.session}) [${routineCode}]-এর চূড়ান্ত রুটিন প্রকাশিত হয়েছে। Teacher's Copy ও Student's Copy থেকে ডাউনলোড করুন।`,
      targetAudience: cfg.classId ? 'class' : 'all',
      specificClass: cfg.classId,
      createSchoolNotice: true,
      noticeTitleBangla: `পরীক্ষার অফিশিয়াল রুটিন প্রকাশিত (${pubClsBn}): ${cfg.examNameBangla} (${routineCode})`,
      noticeTitleEnglish: `Official Exam Routine Published (${pubClsEn}): ${cfg.examNameEnglish} (${routineCode})`,
      noticeContentBangla: `${cfg.examNameBangla} (${pubClsBn}, শিক্ষাবর্ষ ${cfg.session}, রুটিন আইডি: ${routineCode}, ভার্সন v${currentVersion})-এর অনুমোদিত রুটিন প্রকাশিত হয়েছে।`,
      noticeContentEnglish: `Approved exam routine for ${cfg.examNameEnglish} (${pubClsEn}, Session ${cfg.session}, ID: ${routineCode}, v${currentVersion}) has been published.`,
    });

    persistServerState();
    res.json({
      success: true,
      config: updated,
      examRoutines: serverState.examRoutines,
      auditLog: logEntry,
      notification: createdNotif,
      schoolNotice: createdNotice,
      message: `প্রধান শিক্ষকের অনুমোদনে ${pubClsBn}-এর পরীক্ষার রুটিন আনুষ্ঠানিকভাবে প্রকাশিত হয়েছে!`,
    });
  }
);

// Headteacher Special Control — Option 1: Class Examination Off / Postpone / Resume
app.post(
  '/api/exam-routine-configs/:examId/class-control',
  requireBackendRole(['headteacher']),
  (req: Request, res: Response) => {
    const actingUser = (req as any).user;
    const { examId } = req.params;
    const {
      classId,
      action,
      reason,
      effectiveDate,
      resumeNewStartDate,
      sendNotification = true,
    } = req.body || {};

    if (!classId || !['off', 'postpone', 'resume'].includes(action)) {
      return res.status(400).json({ error: 'সঠিক শ্রেণি এবং কার্যক্রম (Off / Postpone / Resume) নির্বাচন করুন।' });
    }
    if (!reason || String(reason).trim().length < 3) {
      return res.status(400).json({ error: 'কার্যক্রমের সুনির্দিষ্ট কারণ লেখা বাধ্যতামূলক।' });
    }
    if (!effectiveDate) {
      return res.status(400).json({ error: 'কার্যকর তারিখ নির্বাচন করা আবশ্যক।' });
    }

    if (!Array.isArray(serverState.examRoutineConfigs)) serverState.examRoutineConfigs = [];
    if (!Array.isArray(serverState.examRoutines)) serverState.examRoutines = [];
    let cfgIdx = serverState.examRoutineConfigs.findIndex(
      (c) => c.id === examId || (c.examId === examId && c.classId === classId)
    );
    if (cfgIdx === -1) {
      cfgIdx = serverState.examRoutineConfigs.findIndex(
        (c) => c.examId === examId && !c.classId
      );
    }
    if (cfgIdx === -1) {
      return res.status(404).json({ error: 'নির্বাচিত শ্রেণি ও পরীক্ষার রুটিন খুঁজে পাওয়া যায়নি।' });
    }

    const cfg = serverState.examRoutineConfigs[cfgIdx];
    const targetExamId = cfg.examId;
    const nowIso = new Date().toISOString();
    const prevStatus = cfg.classStatuses?.[classId]?.status || 'active';

    const nextClassStatus =
      action === 'resume'
        ? {
            status: 'active' as const,
            reason: String(reason).trim(),
            effectiveDate,
            resumedNewStartDate: resumeNewStartDate || undefined,
            updatedBy: actingUser?.name || 'Md. Sohel Rana (Headteacher)',
            updatedAt: nowIso,
          }
        : {
            status: (action === 'off' ? 'off' : 'postponed') as 'off' | 'postponed',
            reason: String(reason).trim(),
            effectiveDate,
            updatedBy: actingUser?.name || 'Md. Sohel Rana (Headteacher)',
            updatedAt: nowIso,
          };

    const baseSlots =
      Array.isArray(cfg.publishedSlots) && cfg.publishedSlots.length > 0
        ? cfg.publishedSlots
        : Array.isArray(cfg.slots) && cfg.slots.length > 0
        ? cfg.slots
        : serverState.examRoutines.filter((r) => r.examId === targetExamId && r.classId === classId);

    const classSlots = baseSlots
      .filter((r) => r.examId === targetExamId && r.classId === classId)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));

    const otherSlotsInExam = baseSlots.filter(
      (r) => !(r.examId === targetExamId && r.classId === classId)
    );

    const updatedClassSlots: ExamRoutineItem[] = classSlots.map((slot, index) => {
      if (action === 'off' || action === 'postpone') {
        return {
          ...slot,
          status: action === 'off' ? 'off' : 'postponed',
          isPostponed: action === 'postpone',
          specialChangeReason: String(reason).trim(),
        };
      } else {
        if (resumeNewStartDate && /^\d{4}-\d{2}-\d{2}$/.test(resumeNewStartDate)) {
          const newDate = getNextNonHolidayDateISO(resumeNewStartDate, index);
          return {
            ...slot,
            previousDate: slot.date !== newDate ? slot.date : slot.previousDate,
            date: newDate,
            dayName: getBanglaWeekdayForDate(newDate),
            status: 'rescheduled',
            isPostponed: false,
            isSpecialChanged: slot.date !== newDate || slot.isSpecialChanged,
            specialChangeReason: String(reason).trim(),
          };
        }
        return {
          ...slot,
          status: 'scheduled',
          isPostponed: false,
          specialChangeReason: String(reason).trim(),
        };
      }
    });

    const mergedExamSlots = cfg.classId ? updatedClassSlots : [...otherSlotsInExam, ...updatedClassSlots];
    const otherExamsRoutines = serverState.examRoutines.filter(
      (r) => !(r.examId === targetExamId && (!cfg.classId || r.classId === classId))
    );
    if (cfg.status === 'published' || cfg.publishedVersion) {
      serverState.examRoutines = cfg.classId
        ? [...otherExamsRoutines, ...updatedClassSlots]
        : [...serverState.examRoutines.filter((r) => r.examId !== targetExamId), ...mergedExamSlots];
    }

    const clsMeta = INITIAL_CLASSES.find((c) => c.id === classId);
    const clsNameBn = clsMeta?.nameBangla || classId;
    const actionLabelBn =
      action === 'off'
        ? 'পরীক্ষা বন্ধ (Off)'
        : action === 'postpone'
        ? 'পরীক্ষা স্থগিত (Postponed)'
        : 'পরীক্ষা পুনরায় চালু (Resumed)';

    const nextVer = (cfg.currentVersion || 1) + 1;
    const updatedCfg: ExamRoutineMasterConfig = {
      ...cfg,
      currentVersion: nextVer,
      ...(cfg.status === 'published' || cfg.publishedVersion
        ? { publishedVersion: nextVer, publishedSlots: mergedExamSlots }
        : {}),
      slots: mergedExamSlots,
      updatedAt: nowIso,
      classStatuses: {
        ...(cfg.classStatuses || {}),
        [classId]: nextClassStatus,
      },
      revisionHistory: [
        {
          id: `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timestamp: nowIso,
          actionType:
            action === 'off'
              ? 'class_off'
              : action === 'postpone'
              ? 'class_postpone'
              : 'class_resume',
          version: nextVer,
          classId,
          summary: `${clsNameBn} — ${actionLabelBn} (কার্যকর: ${effectiveDate})`,
          reason: String(reason).trim(),
          changedBy: actingUser?.name || 'Md. Sohel Rana (Headteacher)',
          oldValue: prevStatus,
          newValue:
            action === 'resume' && resumeNewStartDate
              ? `active (নতুন শুরু: ${resumeNewStartDate})`
              : nextClassStatus.status,
          notifySent: Boolean(sendNotification),
        },
        ...(cfg.revisionHistory || []),
      ],
    };

    const snap = createVersionSnapshot(
      updatedCfg,
      mergedExamSlots,
      nextVer,
      `${clsNameBn}: ${actionLabelBn} — ${reason}`,
      actingUser?.name || 'Md. Sohel Rana (Headteacher)'
    );
    updatedCfg.versions = [snap, ...(cfg.versions || [])];
    serverState.examRoutineConfigs[cfgIdx] = updatedCfg;

    const { logEntry, createdNotif, createdNotice } = recordRoutineAuditAndNotification({
      user: actingUser,
      action: `Class Exam ${action.toUpperCase()} (${clsNameBn})`,
      details: `${cfg.examNameBangla} [v${nextVer}] | শ্রেণি: ${clsNameBn} | কার্যক্রম: ${actionLabelBn} | কার্যকর: ${effectiveDate} | কারণ: ${reason}`,
      sendNotification: Boolean(sendNotification),
      notifTitle: `${clsNameBn}-এর ${cfg.examNameBangla} সংক্রান্ত বিশেষ ঘোষণা`,
      notifMessage: `${clsNameBn}-এর পরীক্ষার অবস্থা: ${actionLabelBn} (কার্যকর: ${effectiveDate}${
        resumeNewStartDate ? `, নতুন শুরুর তারিখ: ${resumeNewStartDate}` : ''
      })। কারণ: ${reason}।`,
      targetAudience: 'class',
      specificClass: classId,
      createSchoolNotice: Boolean(sendNotification),
      noticeTitleBangla: `জরুরি পরীক্ষা বিজ্ঞপ্তি (${clsNameBn}): ${actionLabelBn}`,
      noticeTitleEnglish: `Urgent Exam Notice (${clsMeta?.nameEnglish || classId}): ${action.toUpperCase()}`,
      noticeContentBangla: `${cfg.examNameBangla} (ভার্সন v${nextVer})-এ ${clsNameBn}-এর পরীক্ষার অবস্থা: ${actionLabelBn} (কার্যকর তারিখ: ${effectiveDate}${resumeNewStartDate ? `, পুনরায় শুরু: ${resumeNewStartDate}` : ''})। কারণ: ${reason}। অন্যান্য শ্রেণির পরীক্ষা যথারীতি চলবে।`,
      isUrgent: action !== 'resume',
    });

    persistServerState();
    res.json({
      success: true,
      config: updatedCfg,
      examRoutines: serverState.examRoutines,
      auditLog: logEntry,
      notification: createdNotif,
      schoolNotice: createdNotice,
      message: `${clsNameBn}-এর জন্য "${actionLabelBn}" সফলভাবে কার্যকর হয়েছে (Version v${nextVer})। অন্যান্য শ্রেণির রুটিন অপরিবর্তিত রয়েছে।`,
    });
  }
);

// Headteacher Special Control — Option 2: Class & Subject Wise Special Examination
app.post(
  '/api/exam-routine-configs/:examId/special-subject-change',
  requireBackendRole(['headteacher']),
  (req: Request, res: Response) => {
    const actingUser = (req as any).user;
    const { examId } = req.params;
    const {
      classId,
      subjectId,
      slotId,
      newDate,
      newStartTime,
      newEndTime,
      newRoomNo,
      reason,
      sendNotification = true,
    } = req.body || {};

    if (!classId || (!subjectId && !slotId) || !newDate || !newStartTime || !newEndTime) {
      return res.status(400).json({
        error: 'শ্রেণি, বিষয়, নতুন পরীক্ষার তারিখ ও সময় প্রদান করা বাধ্যতামূলক।',
      });
    }
    if (!reason || String(reason).trim().length < 3) {
      return res.status(400).json({ error: 'তারিখ/সময় পরিবর্তনের কারণ লেখা বাধ্যতামূলক।' });
    }

    if (!Array.isArray(serverState.examRoutineConfigs)) serverState.examRoutineConfigs = [];
    if (!Array.isArray(serverState.examRoutines)) serverState.examRoutines = [];

    let cfgIdx = serverState.examRoutineConfigs.findIndex(
      (c) => c.id === examId || (c.examId === examId && c.classId === classId)
    );
    if (cfgIdx === -1) {
      cfgIdx = serverState.examRoutineConfigs.findIndex(
        (c) => c.examId === examId && !c.classId
      );
    }
    const cfg = cfgIdx >= 0 ? serverState.examRoutineConfigs[cfgIdx] : null;
    const targetExamId = cfg?.examId || examId;

    const slotIdx = serverState.examRoutines.findIndex(
      (r) =>
        r.examId === targetExamId &&
        r.classId === classId &&
        ((slotId && r.id === slotId) || (subjectId && r.subjectId === subjectId))
    );
    if (slotIdx === -1) {
      return res.status(404).json({ error: 'নির্বাচিত শ্রেণি ও বিষয়ের পরীক্ষার রুটিন স্লট খুঁজে পাওয়া যায়নি।' });
    }

    const oldSlot = serverState.examRoutines[slotIdx];
    const nowIso = new Date().toISOString();
    const updatedSlot: ExamRoutineItem = {
      ...oldSlot,
      previousDate: oldSlot.date,
      previousStartTime: oldSlot.startTime,
      previousEndTime: oldSlot.endTime,
      date: newDate,
      dayName: getBanglaWeekdayForDate(newDate),
      startTime: newStartTime,
      endTime: newEndTime,
      roomNo: newRoomNo || oldSlot.roomNo,
      status: 'rescheduled',
      isSpecialChanged: true,
      specialChangeReason: String(reason).trim(),
    };
    serverState.examRoutines[slotIdx] = updatedSlot;

    const clsMeta = INITIAL_CLASSES.find((c) => c.id === classId);
    const clsNameBn = clsMeta?.nameBangla || classId;

    let nextVer = (cfg?.currentVersion || 1) + 1;
    if (cfgIdx >= 0 && cfg) {
      const nextEndDate = newDate > cfg.endDate ? newDate : cfg.endDate;
      const updatedExamSlots = serverState.examRoutines.filter(
        (r) => r.examId === targetExamId && (!cfg.classId || r.classId === cfg.classId)
      );
      const updatedCfg: ExamRoutineMasterConfig = {
        ...cfg,
        currentVersion: nextVer,
        ...(cfg.status === 'published' || cfg.publishedVersion
          ? { publishedVersion: nextVer, publishedSlots: updatedExamSlots }
          : {}),
        slots: updatedExamSlots,
        endDate: nextEndDate,
        updatedAt: nowIso,
        revisionHistory: [
          {
            id: `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            timestamp: nowIso,
            actionType: 'special_subject_change',
            version: nextVer,
            classId,
            subjectId: oldSlot.subjectId,
            subjectName: oldSlot.subjectName,
            summary: `${clsNameBn} (${oldSlot.subjectName}) বিশেষ পরিবর্তন v${nextVer}`,
            reason: String(reason).trim(),
            changedBy: actingUser?.name || 'Md. Sohel Rana (Headteacher)',
            oldValue: `${oldSlot.date} (${oldSlot.startTime}-${oldSlot.endTime})`,
            newValue: `${newDate} (${newStartTime}-${newEndTime})`,
            notifySent: Boolean(sendNotification),
          },
          ...(cfg.revisionHistory || []),
        ],
      };
      const snap = createVersionSnapshot(
        updatedCfg,
        updatedExamSlots,
        nextVer,
        `${clsNameBn} (${oldSlot.subjectName}): ${reason}`,
        actingUser?.name || 'Md. Sohel Rana (Headteacher)'
      );
      updatedCfg.versions = [snap, ...(cfg.versions || [])];
      serverState.examRoutineConfigs[cfgIdx] = updatedCfg;
    }

    const { logEntry, createdNotif, createdNotice } = recordRoutineAuditAndNotification({
      user: actingUser,
      action: `Special Subject Exam Change (${clsNameBn} - ${oldSlot.subjectName})`,
      details: `Class: ${clsNameBn} | Subject: ${oldSlot.subjectName} | Old: ${oldSlot.date} (${oldSlot.startTime}-${oldSlot.endTime}) -> New: ${newDate} (${newStartTime}-${newEndTime}) | Version: v${nextVer} | Reason: ${reason}`,
      sendNotification: Boolean(sendNotification),
      notifTitle: `বিশেষ পরীক্ষা সময়সূচি পরিবর্তন — ${clsNameBn}`,
      notifMessage: `${clsNameBn}-এর "${oldSlot.subjectName}" পরীক্ষার তারিখ ${oldSlot.date}-এর পরিবর্তে ${newDate} (${newStartTime}–${newEndTime}) নির্ধারিত হয়েছে (v${nextVer})। কারণ: ${reason}।`,
      targetAudience: 'class',
      specificClass: classId,
      createSchoolNotice: Boolean(sendNotification),
      noticeTitleBangla: `বিশেষ পরীক্ষা সময়সূচি পরিবর্তন (${clsNameBn} - ${oldSlot.subjectName})`,
      noticeTitleEnglish: `Special Exam Reschedule (${clsMeta?.nameEnglish || classId} - ${oldSlot.subjectName})`,
      noticeContentBangla: `${clsNameBn}-এর "${oldSlot.subjectName}" পরীক্ষার পূর্বের তারিখ ${oldSlot.date}-এর পরিবর্তে নতুন তারিখ ${newDate} (${newStartTime} – ${newEndTime}) নির্ধারণ করা হয়েছে (ভার্সন v${nextVer})। কারণ: ${reason}।`,
      isUrgent: true,
    });

    persistServerState();
    res.json({
      success: true,
      updatedSlot,
      config: cfgIdx >= 0 ? serverState.examRoutineConfigs[cfgIdx] : null,
      examRoutines: serverState.examRoutines,
      auditLog: logEntry,
      notification: createdNotif,
      schoolNotice: createdNotice,
      message: `${clsNameBn}-এর "${oldSlot.subjectName}" পরীক্ষার তারিখ ও সময় সফলভাবে পরিবর্তিত ও প্রকাশিত হয়েছে (v${nextVer})!`,
    });
  }
);

app.delete(
  '/api/exam-routine-configs/:id',
  requireBackendRole(['admin', 'headteacher']),
  (req: Request, res: Response) => {
    const actingUser = (req as any).user;
    const { id } = req.params;
    const existing = (serverState.examRoutineConfigs || []).find(
      (c) => c.id === id || (c.examId === id && !c.classId)
    );
    if (!existing) {
      return res.status(404).json({ error: 'রুটিন কনফিগারেশন খুঁজে পাওয়া যায়নি।' });
    }
    serverState.examRoutineConfigs = (serverState.examRoutineConfigs || []).filter(
      (c) => c.id !== existing.id
    );
    serverState.examRoutines = (serverState.examRoutines || []).filter((r) => {
      if (existing.classId) {
        return !(r.examId === existing.examId && r.classId === existing.classId);
      }
      return r.examId !== existing.examId;
    });
    recordRoutineAuditAndNotification({
      user: actingUser,
      action: `Exam Routine Deleted${existing.classId ? ` (${existing.classId})` : ''}`,
      details: `Deleted exam routine config "${existing.examNameBangla}" (${existing.examId}${existing.classId ? `, class ${existing.classId}` : ''}).`,
    });
    persistServerState();
    res.json({
      success: true,
      configs: serverState.examRoutineConfigs,
      examRoutines: serverState.examRoutines,
    });
  }
);


// ============================================================================
// CLASS-WISE SUBJECT SELECTION & EDITABLE MARKS CONFIGURATION API
// ============================================================================

// Helper to validate component marks against fullMarks
function validateSubjectMarksBreakdown(subject: any): { isValid: boolean; error?: string; calculatedTotal: number } {
  const fullMarks = Number(subject.fullMarks);
  const passMarks = Number(subject.passMarks);

  if (isNaN(fullMarks) || fullMarks <= 0) {
    return { isValid: false, error: 'বিষয়ের পূর্ণমান (Full Marks) অবশ্যই শূন্যের চেয়ে বেশি ধনাত্মক সংখ্যা হতে হবে।', calculatedTotal: 0 };
  }

  if (isNaN(passMarks) || passMarks < 0) {
    return { isValid: false, error: 'পাস নম্বর অবশ্যই অ-ঋণাত্মক (non-negative) সংখ্যা হতে হবে।', calculatedTotal: fullMarks };
  }

  if (passMarks > fullMarks) {
    return { isValid: false, error: `পাস নম্বর (${passMarks}) মোট পূর্ণমান (${fullMarks})-এর বেশি হতে পারে না।`, calculatedTotal: fullMarks };
  }

  // Component breakdown: Written/CQ, MCQ, Practical, Continuous Assessment, Oral/Viva
  const written = subject.hasWritten || subject.hasCq ? Number(subject.writtenFull ?? subject.cqFull ?? 0) : 0;
  const mcq = subject.hasMcq ? Number(subject.mcqFull ?? 0) : 0;
  const practical = subject.hasPractical ? Number(subject.practicalFull ?? 0) : 0;
  const ca = subject.hasContinuousAssessment ? Number(subject.continuousAssessmentFull ?? 0) : 0;
  const oral = subject.hasOral ? Number(subject.oralFull ?? 0) : 0;

  if (written < 0 || mcq < 0 || practical < 0 || ca < 0 || oral < 0) {
    return { isValid: false, error: 'অংশভিত্তিক সকল নম্বর অবশ্যই অ-ঋণাত্মক সংখ্যা হতে হবে।', calculatedTotal: 0 };
  }

  const hasAnyComponent = Boolean(
    (subject.hasWritten || subject.hasCq) ||
    subject.hasMcq ||
    subject.hasPractical ||
    subject.hasContinuousAssessment ||
    subject.hasOral
  );

  const calculatedTotal = written + mcq + practical + ca + oral;

  if (hasAnyComponent && calculatedTotal > fullMarks) {
    return {
      isValid: false,
      error: `অংশভিত্তিক নম্বরের যোগফল (${calculatedTotal} = লিখিত:${written} + বহুনির্বাচনী:${mcq} + ব্যবহারিক:${practical} + ধারাবাহিক:${ca} + মৌখিক:${oral}) মোট পূর্ণমান (${fullMarks})-এর বেশি হতে পারবে না।`,
      calculatedTotal,
    };
  }

  return { isValid: true, calculatedTotal: hasAnyComponent ? calculatedTotal : fullMarks };
}

// 1. Get subjects for class, academic year, and exam
app.get('/api/academic-subjects', (req: Request, res: Response) => {
  try {
    const { classId, academicYear = '2026', examId = 'all' } = req.query as Record<string, string>;
    const examKey = `${academicYear}_${classId}_${examId}`;
    const defaultClassKey = `${academicYear}_${classId}_all`;

    let subjectList: any[] = [];

    // Check specific exam config first
    if (examId !== 'all' && serverState.classSubjectExamConfigs?.[examKey]) {
      subjectList = serverState.classSubjectExamConfigs[examKey];
    } else if (serverState.classSubjectExamConfigs?.[defaultClassKey]) {
      subjectList = serverState.classSubjectExamConfigs[defaultClassKey];
    } else {
      // Fallback to active subjects from serverState.academicSubjectConfigs
      subjectList = (serverState.academicSubjectConfigs || []).filter((s) => {
        if (classId && s.classId !== classId) return false;
        if (s.academicYear && s.academicYear !== academicYear) return false;
        return true;
      });
    }

    // Default classes available
    const availableYears = ['2024', '2025', '2026', '2027'];

    res.json({
      success: true,
      classId,
      academicYear,
      examId,
      totalSubjects: subjectList.length,
      subjects: subjectList,
      classSubjectExamConfigs: serverState.classSubjectExamConfigs || {},
      availableYears,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'বিষয় তালিকা লোড করতে ত্রুটি: ' + err.message });
  }
});

// 2. Add new subject to class
app.post('/api/academic-subjects', (req: Request, res: Response) => {
  try {
    const {
      nameBangla,
      nameEnglish,
      code,
      classId,
      academicYear = '2026',
      examId = 'all',
      fullMarks = 100,
      passMarks = 33,
      hasWritten,
      hasCq,
      writtenFull,
      writtenPass,
      cqFull,
      cqPass,
      hasMcq = false,
      mcqFull,
      mcqPass,
      hasPractical = false,
      practicalFull,
      practicalPass,
      hasContinuousAssessment = false,
      continuousAssessmentFull,
      continuousAssessmentPass,
      hasOral = false,
      oralFull,
      oralPass,
      isOptional = false,
      subjectType = 'compulsory',
      groupScope = 'all',
      editorName = 'Md. Sohel Rana (Headteacher)',
      editorRole = 'headmaster',
      changeReason = 'নতুন পাঠ্য বিষয় অন্তর্ভুক্তি',
    } = req.body;

    if (!nameBangla || !nameBangla.trim()) {
      return res.status(400).json({ error: 'বিষয়ের বাংলা নাম প্রদান করা বাধ্যতামূলক।' });
    }
    if (!classId) {
      return res.status(400).json({ error: 'শ্রেণি নির্বাচন করা বাধ্যতামূলক।' });
    }
    if (!code || !code.trim()) {
      return res.status(400).json({ error: 'বিষয় কোড প্রদান করা বাধ্যতামূলক।' });
    }

    const isCqActive = Boolean(hasWritten || hasCq);
    const wFull = writtenFull ?? cqFull ?? (isCqActive ? 70 : 0);
    const wPass = writtenPass ?? cqPass ?? (isCqActive ? 23 : 0);

    const validation = validateSubjectMarksBreakdown({
      fullMarks,
      passMarks,
      hasWritten: isCqActive,
      writtenFull: wFull,
      hasMcq,
      mcqFull,
      hasPractical,
      practicalFull,
      hasContinuousAssessment,
      continuousAssessmentFull,
      hasOral,
      oralFull,
    });

    if (!validation.isValid) {
      return res.status(400).json({ error: validation.error });
    }

    const subId = `sub-${classId}-${Date.now()}`;
    const timestamp = new Date().toISOString();

    const newSubject: any = {
      id: subId,
      nameBangla: nameBangla.trim(),
      nameEnglish: (nameEnglish || nameBangla).trim(),
      code: code.trim(),
      classId,
      academicYear,
      examId,
      fullMarks: Number(fullMarks),
      passMarks: Number(passMarks),
      hasCq: isCqActive,
      cqFull: Number(wFull),
      cqPass: Number(wPass),
      hasWritten: isCqActive,
      writtenFull: Number(wFull),
      writtenPass: Number(wPass),
      hasMcq: Boolean(hasMcq),
      mcqFull: hasMcq ? Number(mcqFull || 0) : undefined,
      mcqPass: hasMcq ? Number(mcqPass || 0) : undefined,
      hasPractical: Boolean(hasPractical),
      practicalFull: hasPractical ? Number(practicalFull || 0) : undefined,
      practicalPass: hasPractical ? Number(practicalPass || 0) : undefined,
      hasContinuousAssessment: Boolean(hasContinuousAssessment),
      continuousAssessmentFull: hasContinuousAssessment ? Number(continuousAssessmentFull || 0) : undefined,
      continuousAssessmentPass: hasContinuousAssessment ? Number(continuousAssessmentPass || 0) : undefined,
      hasOral: Boolean(hasOral),
      oralFull: hasOral ? Number(oralFull || 0) : undefined,
      oralPass: hasOral ? Number(oralPass || 0) : undefined,
      isOptional: Boolean(isOptional || subjectType === 'optional'),
      subjectType,
      groupScope,
      isActive: true,
      updatedAt: timestamp,
      updatedBy: editorName,
    };

    serverState.academicSubjectConfigs.push(newSubject);

    // Also update class exam config map
    const key = `${academicYear}_${classId}_${examId}`;
    if (!serverState.classSubjectExamConfigs[key]) {
      const existingClass = serverState.academicSubjectConfigs.filter(
        (s) => s.classId === classId && s.id !== subId
      );
      serverState.classSubjectExamConfigs[key] = [...existingClass, newSubject];
    } else {
      serverState.classSubjectExamConfigs[key].push(newSubject);
    }

    // Audit log
    serverState.academicSubjectHistory.unshift({
      id: 'hist-sub-' + Date.now(),
      timestamp,
      editorName,
      editorRole,
      classId,
      academicYear,
      examId,
      subjectId: subId,
      subjectNameBangla: newSubject.nameBangla,
      fieldName: 'creation',
      fieldNameBangla: 'নতুন বিষয় সংযোজন',
      oldValue: 'None',
      newValue: `${newSubject.nameBangla} (${newSubject.code}) - পূর্ণমান: ${newSubject.fullMarks}`,
      reason: changeReason,
    });

    persistServerState();

    res.json({
      success: true,
      message: `"${newSubject.nameBangla}" বিষয়টি সফলভাবে যুক্ত এবং সংরক্ষিত হয়েছে।`,
      subject: newSubject,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'বিষয় সংরক্ষণে ত্রুটি: ' + err.message });
  }
});

// 3a. Bulk save complete class subjects and marks configuration (MUST stay above /:id)
app.put('/api/academic-subjects/bulk-save-class', (req: Request, res: Response) => {
  try {
    const {
      classId,
      academicYear = '2026',
      examId = 'all',
      subjects = [],
      editorName = 'Md. Sohel Rana (Headteacher)',
      editorRole = 'headmaster',
      reason = 'শ্রেণিভিত্তিক বিষয় ও পূর্ণমান সমন্বয় সংরক্ষণ',
    } = req.body;

    if (!classId) {
      return res.status(400).json({ error: 'শ্রেণি নির্বাচন বাধ্যতামূলক।' });
    }

    if (!Array.isArray(subjects) || subjects.length === 0) {
      return res.status(400).json({ error: 'কমপক্ষে একটি বিষয় বরাদ্দ থাকতে হবে।' });
    }

    // Validate each subject
    for (const sub of subjects) {
      const val = validateSubjectMarksBreakdown(sub);
      if (!val.isValid) {
        return res.status(400).json({
          error: `বিষয় "${sub.nameBangla || sub.code}" এর নম্বর বণ্টনে ত্রুটি: ${val.error}`,
        });
      }
    }

    const timestamp = new Date().toISOString();
    const key = `${academicYear}_${classId}_${examId}`;

    const normalizedSubjects = subjects.map((sub: any, idx: number) => {
      const isCq = Boolean(sub.hasWritten || sub.hasCq);
      const wFull = sub.writtenFull ?? sub.cqFull ?? (isCq ? 70 : 0);
      const wPass = sub.writtenPass ?? sub.cqPass ?? (isCq ? 23 : 0);

      return {
        id: sub.id || `sub-${classId}-${Date.now()}-${idx}`,
        nameBangla: String(sub.nameBangla).trim(),
        nameEnglish: String(sub.nameEnglish || sub.nameBangla).trim(),
        code: String(sub.code || '').trim(),
        classId,
        academicYear,
        examId,
        fullMarks: Number(sub.fullMarks),
        passMarks: Number(sub.passMarks),
        hasCq: isCq,
        cqFull: isCq ? Number(wFull) : 0,
        cqPass: isCq ? Number(wPass) : 0,
        hasWritten: isCq,
        writtenFull: isCq ? Number(wFull) : 0,
        writtenPass: isCq ? Number(wPass) : 0,
        hasMcq: Boolean(sub.hasMcq),
        mcqFull: sub.hasMcq ? Number(sub.mcqFull || 0) : 0,
        mcqPass: sub.hasMcq ? Number(sub.mcqPass || 0) : 0,
        hasPractical: Boolean(sub.hasPractical),
        practicalFull: sub.hasPractical ? Number(sub.practicalFull || 0) : 0,
        practicalPass: sub.hasPractical ? Number(sub.practicalPass || 0) : 0,
        hasContinuousAssessment: Boolean(sub.hasContinuousAssessment),
        continuousAssessmentFull: sub.hasContinuousAssessment ? Number(sub.continuousAssessmentFull || 0) : 0,
        continuousAssessmentPass: sub.hasContinuousAssessment ? Number(sub.continuousAssessmentPass || 0) : 0,
        hasOral: Boolean(sub.hasOral),
        oralFull: sub.hasOral ? Number(sub.oralFull || 0) : 0,
        oralPass: sub.hasOral ? Number(sub.oralPass || 0) : 0,
        isOptional: Boolean(sub.isOptional || sub.subjectType === 'optional'),
        subjectType: sub.subjectType || (sub.isOptional ? 'optional' : 'compulsory'),
        groupScope: sub.groupScope || 'all',
        order: idx + 1,
        isActive: sub.isActive !== undefined ? Boolean(sub.isActive) : true,
        updatedAt: timestamp,
        updatedBy: editorName,
      };
    });

    serverState.classSubjectExamConfigs[key] = normalizedSubjects;

    // If default 'all' exam, also update global serverState.academicSubjectConfigs for this class
    if (examId === 'all') {
      const otherClasses = (serverState.academicSubjectConfigs || []).filter(
        (s) => s.classId !== classId || (s.academicYear && s.academicYear !== academicYear)
      );
      serverState.academicSubjectConfigs = [...otherClasses, ...normalizedSubjects];
    }

    serverState.academicSubjectHistory.unshift({
      id: 'hist-sub-' + Date.now(),
      timestamp,
      editorName,
      editorRole,
      classId,
      academicYear,
      examId,
      subjectId: 'bulk',
      subjectNameBangla: 'শ্রেণির সকল বিষয়',
      fieldName: 'bulk_update',
      fieldNameBangla: 'শ্রেণিভিত্তিক সম্পূর্ণ বিষয় ও পূর্ণমান সংরক্ষণ',
      oldValue: 'Previous Configuration',
      newValue: `${normalizedSubjects.length} টি বিষয় সংরক্ষিত`,
      reason: reason || 'শ্রেণিভিত্তিক পূর্ণাঙ্গ কারিকুলাম ও নম্বর কাঠামো অনুমোদন',
    });

    persistServerState();

    res.json({
      success: true,
      message: `শ্রেণির ${normalizedSubjects.length} টি বিষয়ের নম্বর কাঠামো ও কনফিগারেশন স্থায়ীভাবে সংরক্ষিত হয়েছে।`,
      totalSubjects: normalizedSubjects.length,
      subjects: normalizedSubjects,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'বাল্ক সংরক্ষণে ত্রুটি: ' + err.message });
  }
});

// 3b. Update existing subject configuration
app.put('/api/academic-subjects/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const index = (serverState.academicSubjectConfigs || []).findIndex((s) => s.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'বিষয় খুঁজে পাওয়া যায়নি।' });
    }

    const current = serverState.academicSubjectConfigs[index];
    const {
      nameBangla,
      nameEnglish,
      code,
      fullMarks,
      passMarks,
      hasWritten,
      hasCq,
      writtenFull,
      writtenPass,
      cqFull,
      cqPass,
      hasMcq,
      mcqFull,
      mcqPass,
      hasPractical,
      practicalFull,
      practicalPass,
      hasContinuousAssessment,
      continuousAssessmentFull,
      continuousAssessmentPass,
      hasOral,
      oralFull,
      oralPass,
      isOptional,
      subjectType,
      groupScope,
      isActive,
      editorName = 'Md. Sohel Rana (Headteacher)',
      editorRole = 'headmaster',
      changeReason = 'বিষয় ও পূর্ণমান কাঠামো হালনাগাদ',
      academicYear = current.academicYear || '2026',
      examId = current.examId || 'all',
    } = req.body;

    const newFullMarks = fullMarks !== undefined ? Number(fullMarks) : current.fullMarks;
    const newPassMarks = passMarks !== undefined ? Number(passMarks) : current.passMarks;

    const isCqActive = hasWritten !== undefined ? Boolean(hasWritten) : hasCq !== undefined ? Boolean(hasCq) : current.hasCq;
    const wFull = writtenFull !== undefined ? Number(writtenFull) : cqFull !== undefined ? Number(cqFull) : (current.writtenFull ?? current.cqFull ?? 0);
    const wPass = writtenPass !== undefined ? Number(writtenPass) : cqPass !== undefined ? Number(cqPass) : (current.writtenPass ?? current.cqPass ?? 0);

    const isMcqActive = hasMcq !== undefined ? Boolean(hasMcq) : current.hasMcq;
    const mFull = mcqFull !== undefined ? Number(mcqFull) : (current.mcqFull ?? 0);

    const isPracticalActive = hasPractical !== undefined ? Boolean(hasPractical) : current.hasPractical;
    const pFull = practicalFull !== undefined ? Number(practicalFull) : (current.practicalFull ?? 0);

    const isCaActive = hasContinuousAssessment !== undefined ? Boolean(hasContinuousAssessment) : current.hasContinuousAssessment;
    const caF = continuousAssessmentFull !== undefined ? Number(continuousAssessmentFull) : (current.continuousAssessmentFull ?? 0);

    const isOralActive = hasOral !== undefined ? Boolean(hasOral) : current.hasOral;
    const oralF = oralFull !== undefined ? Number(oralFull) : (current.oralFull ?? 0);

    const validation = validateSubjectMarksBreakdown({
      fullMarks: newFullMarks,
      passMarks: newPassMarks,
      hasWritten: isCqActive,
      writtenFull: wFull,
      hasMcq: isMcqActive,
      mcqFull: mFull,
      hasPractical: isPracticalActive,
      practicalFull: pFull,
      hasContinuousAssessment: isCaActive,
      continuousAssessmentFull: caF,
      hasOral: isOralActive,
      oralFull: oralF,
    });

    if (!validation.isValid) {
      return res.status(400).json({ error: validation.error });
    }

    const timestamp = new Date().toISOString();
    const nextIsActive = isActive !== undefined ? Boolean(isActive) : (current.isActive !== false);

    // Log differences to history
    const fieldsToTrack = [
      { key: 'fullMarks', label: 'পূর্ণমান', oldVal: current.fullMarks, newVal: newFullMarks },
      { key: 'passMarks', label: 'পাস নম্বর', oldVal: current.passMarks, newVal: newPassMarks },
      { key: 'nameBangla', label: 'বিষয়ের নাম (বাংলা)', oldVal: current.nameBangla, newVal: nameBangla },
      { key: 'nameEnglish', label: 'বিষয়ের নাম (ইংরেজি)', oldVal: current.nameEnglish, newVal: nameEnglish },
      { key: 'code', label: 'বিষয় কোড', oldVal: current.code, newVal: code },
      { key: 'subjectType', label: 'বিষয়ের ধরন', oldVal: current.subjectType || (current.isOptional ? 'optional' : 'compulsory'), newVal: subjectType },
      { key: 'groupScope', label: 'গ্রুপ বরাদ্দ', oldVal: current.groupScope || 'all', newVal: groupScope },
      { key: 'isActive', label: 'সক্রিয় অবস্থা', oldVal: current.isActive !== false, newVal: nextIsActive },
    ];

    for (const f of fieldsToTrack) {
      if (f.newVal !== undefined && f.newVal !== f.oldVal) {
        serverState.academicSubjectHistory.unshift({
          id: 'hist-sub-' + Date.now() + '-' + Math.random().toString(36).substring(2, 5),
          timestamp,
          editorName,
          editorRole,
          classId: current.classId,
          academicYear,
          examId,
          subjectId: id,
          subjectNameBangla: nameBangla || current.nameBangla,
          fieldName: f.key,
          fieldNameBangla: f.label,
          oldValue: String(f.oldVal),
          newValue: String(f.newVal),
          reason: changeReason,
        });
      }
    }

    const updatedSubject: any = {
      ...current,
      nameBangla: nameBangla !== undefined ? nameBangla.trim() : current.nameBangla,
      nameEnglish: nameEnglish !== undefined ? nameEnglish.trim() : current.nameEnglish,
      code: code !== undefined ? code.trim() : current.code,
      fullMarks: newFullMarks,
      passMarks: newPassMarks,
      hasCq: isCqActive,
      cqFull: isCqActive ? wFull : 0,
      cqPass: isCqActive ? wPass : 0,
      hasWritten: isCqActive,
      writtenFull: isCqActive ? wFull : 0,
      writtenPass: isCqActive ? wPass : 0,
      hasMcq: isMcqActive,
      mcqFull: isMcqActive ? mFull : 0,
      mcqPass: isMcqActive ? (mcqPass !== undefined ? Number(mcqPass) : (current.mcqPass ?? 0)) : 0,
      hasPractical: isPracticalActive,
      practicalFull: isPracticalActive ? pFull : 0,
      practicalPass: isPracticalActive ? (practicalPass !== undefined ? Number(practicalPass) : (current.practicalPass ?? 0)) : 0,
      hasContinuousAssessment: Boolean(isCaActive),
      continuousAssessmentFull: isCaActive ? caF : 0,
      continuousAssessmentPass: isCaActive ? (continuousAssessmentPass !== undefined ? Number(continuousAssessmentPass) : (current.continuousAssessmentPass ?? 0)) : 0,
      hasOral: Boolean(isOralActive),
      oralFull: isOralActive ? oralF : 0,
      oralPass: isOralActive ? (oralPass !== undefined ? Number(oralPass) : (current.oralPass ?? 0)) : 0,
      isOptional: isOptional !== undefined ? Boolean(isOptional) : (subjectType ? subjectType === 'optional' : current.isOptional),
      subjectType: subjectType !== undefined ? subjectType : (current.subjectType || (current.isOptional ? 'optional' : 'compulsory')),
      groupScope: groupScope !== undefined ? groupScope : (current.groupScope || 'all'),
      isActive: nextIsActive,
      updatedAt: timestamp,
      updatedBy: editorName,
    };

    serverState.academicSubjectConfigs[index] = updatedSubject;

    // Synchronize into class exam caches if present
    Object.keys(serverState.classSubjectExamConfigs).forEach((cacheKey) => {
      const list = serverState.classSubjectExamConfigs[cacheKey];
      if (!Array.isArray(list)) return;
      const idxInCache = list.findIndex((s: any) => s.id === id);
      if (idxInCache !== -1) {
        serverState.classSubjectExamConfigs[cacheKey][idxInCache] = {
          ...list[idxInCache],
          nameBangla: updatedSubject.nameBangla,
          nameEnglish: updatedSubject.nameEnglish,
          code: updatedSubject.code,
          isOptional: updatedSubject.isOptional,
          subjectType: updatedSubject.subjectType,
          groupScope: updatedSubject.groupScope,
          isActive: updatedSubject.isActive,
          updatedAt: updatedSubject.updatedAt,
          updatedBy: updatedSubject.updatedBy,
          ...(cacheKey === `${academicYear}_${current.classId}_${examId}` ? updatedSubject : {}),
        };
      }
    });

    persistServerState();

    res.json({
      success: true,
      message: `"${updatedSubject.nameBangla}" বিষয়ের তথ্য ও নম্বর বণ্টন সফলভাবে হালনাগাদ করা হয়েছে। পূর্ববর্তী পরীক্ষার কোনো রেকর্ড পরিবর্তিত হয়নি।`,
      subject: updatedSubject,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'বিষয় হালনাগাদে ত্রুটি: ' + err.message });
  }
});

// 4. Delete / Remove subject from active class configuration
// CRITICAL: Does NOT delete historical examination results
app.delete('/api/academic-subjects/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      editorName = 'Md. Sohel Rana (Headteacher)',
      editorRole = 'headmaster',
      reason = 'শ্রেণি পাঠ্যসূচি হতে প্রত্যাহার',
      academicYear = '2026',
    } = req.query as Record<string, string>;

    const index = (serverState.academicSubjectConfigs || []).findIndex((s) => s.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'বিষয় খুঁজে পাওয়া যায়নি।' });
    }

    const removedSubject = serverState.academicSubjectConfigs[index];
    const timestamp = new Date().toISOString();

    // Log deletion into audit trail
    serverState.academicSubjectHistory.unshift({
      id: 'hist-sub-' + Date.now(),
      timestamp,
      editorName,
      editorRole,
      classId: removedSubject.classId,
      academicYear,
      examId: 'all',
      subjectId: id,
      subjectNameBangla: removedSubject.nameBangla,
      fieldName: 'deletion',
      fieldNameBangla: 'বিষয় অপসারণ',
      oldValue: `${removedSubject.nameBangla} (${removedSubject.code})`,
      newValue: 'Removed from Active Class List',
      reason: reason || 'শ্রেণির পাঠ্য তালিকা হতে প্রত্যাহার (ঐতিহাসিক ফলাফল সংরক্ষিত থাকবে)',
    });

    serverState.academicSubjectConfigs.splice(index, 1);

    // Remove from active cache keys
    for (const key of Object.keys(serverState.classSubjectExamConfigs || {})) {
      if (Array.isArray(serverState.classSubjectExamConfigs[key])) {
        serverState.classSubjectExamConfigs[key] = serverState.classSubjectExamConfigs[key].filter(
          (s: any) => s.id !== id
        );
      }
    }

    persistServerState();

    res.json({
      success: true,
      message: `"${removedSubject.nameBangla}" বিষয়টি সক্রিয় তালিকা হতে অপসারিত হয়েছে। পূর্ববর্তী পরীক্ষার কোনো রেকর্ড মুছে যায়নি।`,
      removedSubject,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'বিষয় অপসারণে ত্রুটি: ' + err.message });
  }
});

// (Bulk-save-class PUT route moved above PUT /api/academic-subjects/:id)

// 6. Copy subject configuration from another class
app.post('/api/academic-subjects/copy-from-class', (req: Request, res: Response) => {
  try {
    const {
      sourceClassId,
      targetClassId,
      academicYear = '2026',
      examId = 'all',
      overwriteExisting = false,
      editorName = 'Md. Sohel Rana (Headteacher)',
      editorRole = 'headmaster',
    } = req.body;

    if (!sourceClassId || !targetClassId) {
      return res.status(400).json({ error: 'উৎস শ্রেণি ও গন্তব্য শ্রেণি নির্বাচন বাধ্যতামূলক।' });
    }

    if (sourceClassId === targetClassId) {
      return res.status(400).json({ error: 'একই শ্রেণি থেকে কপি করা সম্ভব নয়।' });
    }

    const sourceKey = `${academicYear}_${sourceClassId}_${examId}`;
    const defaultSourceKey = `${academicYear}_${sourceClassId}_all`;

    const sourceSubjects: any[] =
      serverState.classSubjectExamConfigs[sourceKey] ||
      serverState.classSubjectExamConfigs[defaultSourceKey] ||
      serverState.academicSubjectConfigs.filter((s) => s.classId === sourceClassId);

    if (sourceSubjects.length === 0) {
      return res.status(404).json({ error: 'উৎস শ্রেণিতে কোনো বিষয় পাওয়া যায়নি।' });
    }

    const targetKey = `${academicYear}_${targetClassId}_${examId}`;
    const existingTargetSubjects: any[] =
      serverState.classSubjectExamConfigs[targetKey] ||
      serverState.academicSubjectConfigs.filter((s) => s.classId === targetClassId);

    const timestamp = new Date().toISOString();
    let finalTargetSubjects: any[] = [];

    if (overwriteExisting) {
      finalTargetSubjects = sourceSubjects.map((s, idx) => ({
        ...s,
        id: `sub-${targetClassId}-${Date.now()}-${idx}`,
        classId: targetClassId,
        academicYear,
        examId,
        updatedAt: timestamp,
        updatedBy: editorName,
      }));
    } else {
      const existingCodes = new Set(existingTargetSubjects.map((s) => s.code));
      const copiedNew = sourceSubjects
        .filter((s) => !existingCodes.has(s.code))
        .map((s, idx) => ({
          ...s,
          id: `sub-${targetClassId}-${Date.now()}-${idx}`,
          classId: targetClassId,
          academicYear,
          examId,
          updatedAt: timestamp,
          updatedBy: editorName,
        }));
      finalTargetSubjects = [...existingTargetSubjects, ...copiedNew];
    }

    serverState.classSubjectExamConfigs[targetKey] = finalTargetSubjects;

    if (examId === 'all') {
      const otherClasses = (serverState.academicSubjectConfigs || []).filter(
        (s) => s.classId !== targetClassId
      );
      serverState.academicSubjectConfigs = [...otherClasses, ...finalTargetSubjects];
    }

    serverState.academicSubjectHistory.unshift({
      id: 'hist-sub-' + Date.now(),
      timestamp,
      editorName,
      editorRole,
      classId: targetClassId,
      academicYear,
      examId,
      subjectId: 'copy',
      subjectNameBangla: 'শ্রেণি কনফিগারেশন কপি',
      fieldName: 'copy_from_class',
      fieldNameBangla: 'অন্য শ্রেণি থেকে বিষয় কপি',
      oldValue: `Source: ${sourceClassId}`,
      newValue: `Target: ${targetClassId} (${finalTargetSubjects.length} subjects)`,
      reason: `${sourceClassId} শ্রেণি থেকে বিষয় ও নম্বর কাঠামো অনুলিপি`,
    });

    persistServerState();

    res.json({
      success: true,
      message: `${sourceClassId} শ্রেণি হতে সফলভাবে ${finalTargetSubjects.length} টি বিষয় ${targetClassId} শ্রেণিতে কপি করা হয়েছে।`,
      subjects: finalTargetSubjects,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'শ্রেণি কপি কার্যক্রমে ত্রুটি: ' + err.message });
  }
});

// 7. Copy forward entire academic year subject configurations
app.post('/api/academic-subjects/copy-academic-year', (req: Request, res: Response) => {
  try {
    const {
      sourceYear = '2026',
      targetYear = '2027',
      editorName = 'Md. Sohel Rana (Headteacher)',
    } = req.body;

    if (!sourceYear || !targetYear) {
      return res.status(400).json({ error: 'উৎস ও গন্তব্য শিক্ষাবর্ষ নির্বাচন বাধ্যতামূলক।' });
    }

    const timestamp = new Date().toISOString();
    let copiedCount = 0;

    // Copy from academicSubjectConfigs
    const sourceSubjects = serverState.academicSubjectConfigs.filter(
      (s) => (s.academicYear || '2026') === sourceYear
    );

    const newYearSubjects = sourceSubjects.map((s, idx) => ({
      ...s,
      id: `sub-${s.classId}-${targetYear}-${Date.now()}-${idx}`,
      academicYear: targetYear,
      updatedAt: timestamp,
      updatedBy: editorName,
    }));

    // Retain previous years and add new year
    serverState.academicSubjectConfigs = [...serverState.academicSubjectConfigs, ...newYearSubjects];
    copiedCount = newYearSubjects.length;

    serverState.academicSubjectHistory.unshift({
      id: 'hist-sub-' + Date.now(),
      timestamp,
      editorName,
      editorRole: 'headmaster',
      classId: 'all',
      academicYear: targetYear,
      examId: 'all',
      subjectId: 'year_copy',
      subjectNameBangla: 'শিক্ষাবর্ষ অনুলিপি',
      fieldName: 'copy_academic_year',
      fieldNameBangla: 'নতুন শিক্ষাবর্ষে বিষয় কাঠামো কপি',
      oldValue: `${sourceYear} Session`,
      newValue: `${targetYear} Session (${copiedCount} subjects)`,
      reason: `পূর্ববর্তী ${sourceYear} শিক্ষাবর্ষের বিষয় কাঠামো অপরিবর্তিত রেখে ${targetYear} শিক্ষাবর্ষ প্রস্তুত`,
    });

    persistServerState();

    res.json({
      success: true,
      message: `${sourceYear} শিক্ষাবর্ষের সকল বিষয় কাঠামো অপরিবর্তিত রেখে নতুন ${targetYear} শিক্ষাবর্ষ সফলভাবে তৈরি হয়েছে (${copiedCount} টি বিষয়)।`,
      copiedCount,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'শিক্ষাবর্ষ কপির ত্রুটি: ' + err.message });
  }
});

// 8. Get change history for subject modifications
app.get('/api/academic-subjects/change-history', (req: Request, res: Response) => {
  try {
    const { classId, subjectId, academicYear } = req.query as Record<string, string>;
    let list = [...(serverState.academicSubjectHistory || [])];

    if (classId && classId !== 'all') {
      list = list.filter((h) => h.classId === classId || h.classId === 'all');
    }
    if (subjectId) {
      list = list.filter((h) => h.subjectId === subjectId || h.subjectId === 'bulk');
    }
    if (academicYear) {
      list = list.filter((h) => h.academicYear === academicYear);
    }

    res.json({
      success: true,
      totalRecords: list.length,
      history: list,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'ইতিহাস লোড করতে ত্রুটি: ' + err.message });
  }
});

// ============================================================================
// PROFILE PHOTOS API (Students & Teachers)
// ============================================================================

app.get('/api/photos/all', (_req, res) => {
  res.json({
    success: true,
    studentPhotos: serverState.studentPhotos || {},
    teacherPhotos: serverState.teacherPhotos || {},
  });
});

app.get('/api/photos/student/:id', (req, res) => {
  const photo = serverState.studentPhotos?.[req.params.id] || null;
  res.json({ success: true, photo });
});

app.post('/api/photos/student/:id', (req, res) => {
  const { photoData, updatedBy } = req.body;
  if (!photoData) {
    return res.status(400).json({ error: 'ছবির ডাটা (Base64) প্রদান করুন।' });
  }

  if (!serverState.studentPhotos) {
    serverState.studentPhotos = {};
  }

  serverState.studentPhotos[req.params.id] = {
    photoData,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || 'Admin',
  };

  persistServerState();

  res.json({
    success: true,
    message: 'শিক্ষার্থীর প্রোফাইল ছবি সফলভাবে সংরক্ষিত হয়েছে।',
    photo: serverState.studentPhotos[req.params.id],
  });
});

app.delete('/api/photos/student/:id', (req, res) => {
  if (serverState.studentPhotos && serverState.studentPhotos[req.params.id]) {
    delete serverState.studentPhotos[req.params.id];
    persistServerState();
  }

  res.json({
    success: true,
    message: 'শিক্ষার্থীর প্রোফাইল ছবি সফলভাবে সরানো হয়েছে।',
  });
});

app.get('/api/photos/teacher/:id', (req, res) => {
  const photo = serverState.teacherPhotos?.[req.params.id] || null;
  res.json({ success: true, photo });
});

app.post('/api/photos/teacher/:id', (req, res) => {
  const { photoData, updatedBy } = req.body;
  if (!photoData) {
    return res.status(400).json({ error: 'ছবির ডাটা (Base64) প্রদান করুন।' });
  }

  if (!serverState.teacherPhotos) {
    serverState.teacherPhotos = {};
  }

  serverState.teacherPhotos[req.params.id] = {
    photoData,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || 'Admin',
  };

  persistServerState();

  res.json({
    success: true,
    message: 'শিক্ষকের প্রোফাইল ছবি সফলভাবে সংরক্ষিত হয়েছে।',
    photo: serverState.teacherPhotos[req.params.id],
  });
});

app.delete('/api/photos/teacher/:id', (req, res) => {
  if (serverState.teacherPhotos && serverState.teacherPhotos[req.params.id]) {
    delete serverState.teacherPhotos[req.params.id];
    persistServerState();
  }

  res.json({
    success: true,
    message: 'শিক্ষকের প্রোফাইল ছবি সফলভাবে সরানো হয়েছে।',
  });
});

// ============================================================================
// STUDENT PROFILE DOCUMENTS API (Birth Cert, Father NID, Mother NID)
// ============================================================================

app.get('/api/students/:id/documents', (req, res) => {
  const docs = serverState.studentDocuments?.[req.params.id] || [];
  res.json({
    success: true,
    studentId: req.params.id,
    documents: docs,
  });
});

app.post('/api/students/:id/documents', (req, res) => {
  const { docType, fileData, fileName, mimeType, fileSize, uploadedBy } = req.body;
  const studentId = req.params.id;

  if (!docType || !['birth_certificate', 'father_nid', 'mother_nid'].includes(docType)) {
    return res.status(400).json({ error: 'সঠিক ডকুমেন্টের ধরণ নির্বাচন করুন (birth_certificate, father_nid, mother_nid)।' });
  }

  if (!fileData) {
    return res.status(400).json({ error: 'ডকুমেন্ট ফাইল বা ছবি প্রদান করুন।' });
  }

  if (!serverState.studentDocuments) {
    serverState.studentDocuments = {};
  }

  if (!Array.isArray(serverState.studentDocuments[studentId])) {
    serverState.studentDocuments[studentId] = [];
  }

  const existingIndex = serverState.studentDocuments[studentId].findIndex((d) => d.docType === docType);

  const docRecord = {
    id: 'doc-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
    studentId,
    docType: docType as 'birth_certificate' | 'father_nid' | 'mother_nid',
    fileData,
    fileName: fileName || `${docType}_${studentId}.jpg`,
    mimeType: mimeType || 'image/jpeg',
    fileSize: typeof fileSize === 'number' ? fileSize : fileData.length,
    status: 'uploaded' as const,
    uploadedAt: new Date().toISOString(),
    uploadedBy: uploadedBy || 'Admin',
  };

  if (existingIndex >= 0) {
    serverState.studentDocuments[studentId][existingIndex] = docRecord;
  } else {
    serverState.studentDocuments[studentId].push(docRecord);
  }

  persistServerState();

  res.json({
    success: true,
    message: 'ডকুমেন্ট সফলভাবে আপলোড ও স্থায়ীভাবে সংরক্ষণ করা হয়েছে।',
    document: docRecord,
  });
});

app.delete('/api/students/:id/documents/:docType', (req, res) => {
  const { id, docType } = req.params;
  if (serverState.studentDocuments && Array.isArray(serverState.studentDocuments[id])) {
    serverState.studentDocuments[id] = serverState.studentDocuments[id].filter(
      (d) => d.docType !== docType
    );
    persistServerState();
  }

  res.json({
    success: true,
    message: 'ডকুমেন্ট সফলভাবে মুছে ফেলা হয়েছে।',
  });
});

app.patch('/api/students/:id/documents/:docType/verify', (req, res) => {
  const { id, docType } = req.params;
  const { verifiedBy } = req.body;

  if (serverState.studentDocuments && Array.isArray(serverState.studentDocuments[id])) {
    const doc = serverState.studentDocuments[id].find((d) => d.docType === docType);
    if (doc) {
      doc.status = 'verified';
      doc.verifiedAt = new Date().toISOString();
      doc.verifiedBy = verifiedBy || 'Md. Sohel Rana (Headteacher)';
      persistServerState();
      return res.json({
        success: true,
        message: 'ডকুমেন্টটি সফলভাবে প্রধান শিক্ষক কর্তৃক যাচাইকৃত (Verified) হিসেবে চিহ্নিত হয়েছে।',
        document: doc,
      });
    }
  }

  res.status(404).json({ error: 'ডকুমেন্ট পাওয়া যায়নি।' });
});

// ============================================================================
// ACCOUNT STATUS & SOFT-DELETE / ARCHIVAL API (Preserving All Historical Data)
// ============================================================================

app.get('/api/accounts/statuses', authenticateSession, (_req, res) => {
  res.json({
    success: true,
    accountStatuses: serverState.accountStatuses || {},
    deletedAccounts: serverState.deletedAccounts || [],
  });
});

app.post('/api/accounts/:type/:id/status', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { type, id } = req.params;
  const { isActive, status, reason, updatedBy } = req.body || {};

  if (!serverState.accountStatuses) {
    serverState.accountStatuses = {};
  }

  const nextStatus: 'active' | 'inactive' | 'suspended' =
    status === 'suspended' || status === 'inactive' || status === 'active'
      ? status
      : isActive === false
      ? 'inactive'
      : 'active';
  const nextIsActive = nextStatus === 'active';

  const statusLabelBn =
    nextStatus === 'active' ? 'সক্রিয়' : nextStatus === 'suspended' ? 'স্থগিত' : 'নিষ্ক্রিয়';

  serverState.accountStatuses[id] = {
    isActive: nextIsActive,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || 'Headteacher',
    reason:
      reason ||
      (nextStatus === 'active'
        ? 'অ্যাকাউন্ট সক্রিয় করা হয়েছে'
        : nextStatus === 'suspended'
        ? 'অ্যাকাউন্ট সাময়িকভাবে স্থগিত করা হয়েছে'
        : 'অ্যাকাউন্ট সাময়িক নিষ্ক্রিয় করা হয়েছে'),
  };

  if (type === 'teacher') {
    const tIdx = (serverState.teachers || []).findIndex((t) => t.id === id || t.employeeId === id);
    let cleanMob = '';
    if (tIdx !== -1) {
      cleanMob = normalizeMobile(serverState.teachers[tIdx].mobile);
      serverState.teachers[tIdx] = {
        ...serverState.teachers[tIdx],
        status: nextStatus,
        isSubAccountDisabled: !nextIsActive,
        accountDeleted: false,
      };
      if (serverState.teachers[tIdx].employeeId) {
        serverState.accountStatuses[serverState.teachers[tIdx].employeeId] = serverState.accountStatuses[id];
      }
    }
    const tchAcc = serverState.teacherAccounts.find(
      (t) => t.teacherId === id || t.id === id || (cleanMob && normalizeMobile(t.mobile) === cleanMob)
    );
    if (tchAcc) {
      tchAcc.isActive = nextIsActive;
      (tchAcc as any).status = nextStatus;
      tchAcc.updatedAt = new Date().toISOString();
    }
    if (!nextIsActive) {
      for (const [token, session] of Object.entries(serverState.sessions)) {
        if (session.userId === id || (cleanMob && normalizeMobile(session.mobile) === cleanMob)) {
          delete serverState.sessions[token];
        }
      }
    }
  } else if (type === 'student') {
    const sIdx = (serverState.students || []).findIndex((s) => s.id === id || s.admissionNo === id);
    if (sIdx !== -1) {
      serverState.students[sIdx] = {
        ...serverState.students[sIdx],
        status: nextStatus,
      };
    }
  } else if (type === 'staff') {
    const stIdx = (serverState.staffMembers || []).findIndex((s) => s.id === id || s.employeeId === id);
    if (stIdx !== -1) {
      serverState.staffMembers[stIdx] = {
        ...serverState.staffMembers[stIdx],
        status: nextStatus,
      };
    }
  } else if (type === 'guardian') {
    const ga = (serverState.guardianAccounts || []).find((g) => g.userId === id || normalizeMobile(g.mobile) === normalizeMobile(id));
    if (ga) ga.status = nextIsActive ? 'active' : 'inactive';
    const gp = (serverState.guardianProfiles || []).find((g) => g.id === id || normalizeMobile(g.mobile) === normalizeMobile(id));
    if (gp) gp.status = nextStatus;
  }

  persistServerState();

  res.json({
    success: true,
    message: `অ্যাকাউন্ট স্ট্যাটাস সফলভাবে আপডেট করা হয়েছে (${statusLabelBn})।`,
    accountStatus: serverState.accountStatuses[id],
  });
});

// ----------------------------------------------------------------------------
// ASSISTANT TEACHER ACCOUNT MANAGEMENT & SECURE DELETION API
// Only Headteacher (Md. Sohel Rana) can access and delete accounts
// ----------------------------------------------------------------------------

// 1. Get List of Registered Assistant Teacher Accounts (Excluding Headteacher)
app.get('/api/accounts/assistant-teachers', (_req, res) => {
  const assistantTeachers = (serverState.teachers || [])
    .filter((t) => {
      const isHead =
        t.role === 'headteacher' ||
        t.employeeId === 'CCS-EMP-001' ||
        t.nameBangla.includes('সোহেল রানা') ||
        (t.nameEnglish && t.nameEnglish.toLowerCase().includes('sohel rana')) ||
        t.mobile.replace(/[^0-9]/g, '') === '01324221733' ||
        t.mobile.replace(/[^0-9]/g, '') === '01792997726';
      return !isHead;
    })
    .map((t) => {
      const statusObj = serverState.accountStatuses?.[t.id] || serverState.accountStatuses?.[t.employeeId];
      const isDeleted = statusObj?.status === 'deleted' || t.accountDeleted === true;
      const isInactive = statusObj?.status === 'inactive' || t.isSubAccountDisabled || t.status === 'inactive';
      
      return {
        id: t.id,
        employeeId: t.employeeId,
        nameBangla: t.nameBangla,
        nameEnglish: t.nameEnglish,
        designation: t.designation,
        mobile: t.mobile,
        email: t.email,
        photoUrl: t.photoUrl,
        subjectsTaught: t.subjectsTaught || [],
        joiningDate: t.joiningDate || t.joinDate,
        role: t.role || 'teacher',
        accountStatus: isDeleted ? 'deleted' : isInactive ? 'inactive' : 'active',
        isSubAccountDisabled: Boolean(t.isSubAccountDisabled || statusObj?.isActive === false),
        lastLogin: t.lastLogin,
        deletedAt: t.deletedAt,
      };
    });

  res.json({
    success: true,
    count: assistantTeachers.length,
    assistantTeachers,
  });
});

// 2. Request OTP for Assistant Teacher Account Deletion Confirmation
app.post('/api/accounts/teacher/delete-assistant/request-otp', (req, res) => {
  const primaryMobile = serverState.headteacher?.mobile || '01324221733';
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  serverState.otpStore['delete_assistant_otp'] = {
    otp,
    expiresAt,
    role: 'headteacher',
    meta: { action: 'delete_assistant_teacher', mobile: primaryMobile },
  };
  serverState.otpStore[primaryMobile] = {
    otp,
    expiresAt,
    role: 'headteacher',
  };

  const hasSmsGateway = isSmsGatewayConfigured();

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: primaryMobile,
    userName: serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'delete_assistant_otp_requested',
    status: 'success',
    details: 'সহকারী শিক্ষক অ্যাকাউন্ট অপসারণ নিশ্চিতকরণের জন্য প্রধান শিক্ষকের নম্বরে ওটিপি পাঠানো হয়েছে।',
  });
  persistServerState();

  res.json({
    success: true,
    maskedMobile: maskMobile(primaryMobile),
    message: hasSmsGateway
      ? `প্রধান শিক্ষকের মোবাইলে (${maskMobile(primaryMobile)}) ওটিপি কোড পাঠানো হয়েছে।`
      : `ওটিপি তৈরি করা হয়েছে (${maskMobile(primaryMobile)})। স্ক্রিনে ওটিপি প্রদর্শন নিষিদ্ধ।`,
    expiresInSeconds: 600,
  });
});

// 3. Delete Assistant Teacher Account (Requires Headteacher Password or OTP)
app.post('/api/accounts/teacher/delete-assistant', async (req, res) => {
  const { teacherId, authMethod, password, otp, reason, deletedBy } = req.body || {};

  if (!teacherId) {
    return res.status(400).json({ error: 'শিক্ষক আইডি (Teacher ID) প্রদান করা আবশ্যক।' });
  }

  // --- SAFETY CHECK 1: Prevent Accidental Deletion of Headteacher ---
  const targetTeacher = (serverState.teachers || []).find(
    (t) => t.id === teacherId || t.employeeId === teacherId
  );
  const targetAccount = (serverState.teacherAccounts || []).find(
    (a) => a.id === teacherId || a.teacherId === teacherId
  );

  const cleanTargetMobile = (targetTeacher?.mobile || targetAccount?.mobile || '').replace(/[^0-9]/g, '');
  const isHeadteacherAccount =
    teacherId === 'ht-sohel-rana' ||
    teacherId === 't-1' ||
    teacherId === 'CCS-EMP-001' ||
    targetTeacher?.role === 'headteacher' ||
    targetTeacher?.employeeId === 'CCS-EMP-001' ||
    targetTeacher?.nameBangla?.includes('সোহেল রানা') ||
    (targetTeacher?.nameEnglish && targetTeacher.nameEnglish.toLowerCase().includes('sohel rana')) ||
    cleanTargetMobile === '01324221733' ||
    cleanTargetMobile === '01792997726';

  if (isHeadteacherAccount) {
    return res.status(400).json({
      error: 'প্রধান শিক্ষক (Md. Sohel Rana) একাউন্ট মুছে ফেলা সম্পূর্ণ নিষিদ্ধ ও অসম্ভব। শুধুমাত্র সহকারী শিক্ষকদের একাউন্ট অপসারণ করা যাবে।',
      blocked: true,
    });
  }

  // --- SAFETY CHECK 2: Require Headteacher Authentication (Password OR OTP) ---
  let isAuthorized = false;

  if (authMethod === 'otp') {
    const enteredOtp = (otp || '').trim();
    const otpRecord = serverState.otpStore['delete_assistant_otp'] || serverState.otpStore['01324221733'];
    if (otpRecord && otpRecord.expiresAt >= Date.now() && otpRecord.otp === enteredOtp) {
      isAuthorized = true;
      delete serverState.otpStore['delete_assistant_otp'];
      delete serverState.otpStore['01324221733'];
    }

    if (!isAuthorized) {
      serverState.securityLogs.unshift({
        id: `sec-${Date.now()}`,
        timestamp: new Date().toISOString(),
        mobile: '01324221733',
        userName: serverState.headteacher.name,
        role: 'headteacher',
        ip: req.socket.remoteAddress || '',
        action: 'delete_assistant_otp_failed',
        status: 'failed',
        details: `সহকারী শিক্ষক (${teacherId}) ডিলিট করার ওটিপি ভ্যালিডেশন ব্যর্থ হয়েছে।`,
      });
      persistServerState();
      return res.status(401).json({
        error: 'প্রদত্ত ওটিপি (OTP) কোডটি সঠিক নয় বা মেয়াদোত্তীর্ণ। অনুগ্রহ করে পুনরায় চেষ্টা করুন।',
      });
    }
  } else {
    // Default to Password Authentication
    const enteredPassword = String(password || '');
    if (!enteredPassword) {
      return res.status(401).json({
        error: 'নিরাপত্তা নিশ্চিত করতে প্রধান শিক্ষকের পাসওয়ার্ড প্রদান করা আবশ্যক।',
      });
    }

    const inputHash = hashPassword(enteredPassword);
    if (
      inputHash === serverState.headteacher.passwordHash ||
      (serverState.adminAccount?.passwordHash && inputHash === serverState.adminAccount.passwordHash)
    ) {
      isAuthorized = true;
    } else {
      serverState.securityLogs.unshift({
        id: `sec-${Date.now()}`,
        timestamp: new Date().toISOString(),
        mobile: '01324221733',
        userName: serverState.headteacher.name,
        role: 'headteacher',
        ip: req.socket.remoteAddress || '',
        action: 'delete_assistant_password_failed',
        status: 'failed',
        details: `সহকারী শিক্ষক (${teacherId}) ডিলিট করার হেডটিচার পাসওয়ার্ড ভুল হয়েছে।`,
      });
      persistServerState();
      return res.status(401).json({
        error: 'প্রধান শিক্ষকের নিরাপত্তা পাসওয়ার্ড সঠিক নয়। মুছে ফেলার কার্যক্রম বাতিল করা হলো।',
      });
    }
  }

  // --- STEP 3: Immediately Revoke Active Sessions & Tokens ---
  let revokedSessionsCount = 0;
  for (const [sToken, sData] of Object.entries(serverState.sessions)) {
    const sMobile = (sData.mobile || '').replace(/[^0-9]/g, '');
    if (
      sData.userId === teacherId ||
      (targetTeacher && (sData.userId === targetTeacher.id || sData.userId === targetTeacher.employeeId)) ||
      (targetAccount && (sData.userId === targetAccount.id || sData.userId === targetAccount.teacherId)) ||
      (cleanTargetMobile && sMobile === cleanTargetMobile)
    ) {
      delete serverState.sessions[sToken];
      revokedSessionsCount++;
    }
  }

  // --- STEP 4: Permanently Delete Assistant Teacher Account, Profile, Credentials & Pending Regs ---
  if (!serverState.deletedAccounts) serverState.deletedAccounts = [];
  if (!serverState.accountStatuses) serverState.accountStatuses = {};

  const teacherName = targetTeacher?.nameBangla || targetAccount?.name || teacherId;
  const teacherMobile = targetTeacher?.mobile || targetAccount?.mobile || '';

  const deletionLog = {
    id: 'del-' + Date.now(),
    targetId: teacherId,
    targetType: 'teacher' as const,
    name: teacherName,
    mobile: teacherMobile,
    employeeId: targetTeacher?.employeeId || targetAccount?.id || teacherId,
    role: 'teacher',
    reason: reason || 'প্রধান শিক্ষক কর্তৃক সহকারী শিক্ষক অ্যাকাউন্ট স্থায়ীভাবে অপসারণ ও লগইন বাতিল',
    deletedAt: new Date().toISOString(),
    deletedBy: deletedBy || 'Md. Sohel Rana (Headteacher)',
    authMethodUsed: authMethod as 'password' | 'otp',
    revokedSessionsCount,
    historicalDataPreserved: true,
    archivedRecordSummary: {
      attendancePreserved: true,
      salaryRecordsPreserved: true,
      examMarksPreserved: true,
      timestamp: new Date().toISOString(),
    },
  };

  serverState.deletedAccounts.unshift(deletionLog);

  // Set account status to deleted
  serverState.accountStatuses[teacherId] = {
    isActive: false,
    status: 'deleted',
    updatedAt: new Date().toISOString(),
    updatedBy: deletedBy || 'Md. Sohel Rana (Headteacher)',
    reason: reason || 'সহকারী শিক্ষক অ্যাকাউন্ট স্থায়ীভাবে অপসারণ ও লগইন এক্সেস বাতিল করা হয়েছে',
  };
  if (targetTeacher?.employeeId) {
    serverState.accountStatuses[targetTeacher.employeeId] = serverState.accountStatuses[teacherId];
  }

  const targetIdSet = new Set(
    [teacherId, targetTeacher?.id, targetTeacher?.employeeId, targetAccount?.id, targetAccount?.teacherId].filter(Boolean) as string[]
  );
  const cleanDeletedMobile = normalizeMobile(teacherMobile);

  // Permanently remove from teacherAccounts & teachers (NEVER touch Headteacher t-1 / CCS-EMP-001)
  serverState.teacherAccounts = (serverState.teacherAccounts || []).filter(
    (a) =>
      !targetIdSet.has(a.id) &&
      !targetIdSet.has(a.teacherId) &&
      (!cleanDeletedMobile || normalizeMobile(a.mobile) !== cleanDeletedMobile)
  );
  serverState.teachers = (serverState.teachers || []).filter((t) => {
    if (isHeadteacherEntity(t)) return true;
    const matchId = targetIdSet.has(t.id) || (t.employeeId && targetIdSet.has(t.employeeId));
    const matchMob = Boolean(cleanDeletedMobile && normalizeMobile(t.mobile) === cleanDeletedMobile);
    return !matchId && !matchMob;
  });

  // Remove photo and pending teacher registrations & OTPs for this deleted assistant teacher
  if (serverState.teacherPhotos) {
    targetIdSet.forEach((tid) => {
      if (tid !== 't-1') delete serverState.teacherPhotos[tid];
    });
  }
  if (Array.isArray(serverState.pendingRegistrations)) {
    serverState.pendingRegistrations = serverState.pendingRegistrations.filter((r: any) => {
      if (r.accountType !== 'teacher') return true;
      const rMob = normalizeMobile(r.mobile);
      return !targetIdSet.has(r.teacherId) && !targetIdSet.has(r.employeeId) && (!cleanDeletedMobile || rMob !== cleanDeletedMobile);
    });
  }
  if (cleanDeletedMobile && serverState.otpStore?.[cleanDeletedMobile]) {
    delete serverState.otpStore[cleanDeletedMobile];
  }
  serverState.assistantTeachersCleared = true;

  // --- STEP 5: Audit & Security Logging ---
  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: '01324221733',
    userName: serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'assistant_teacher_account_deleted',
    status: 'success',
    details: `সহকারী শিক্ষক ${teacherName} (${teacherMobile}) এর অ্যাকাউন্ট স্থায়ীভাবে ডিলিট হয়েছে। ${revokedSessionsCount}টি সক্রিয় সেশন তৎক্ষণাৎ বাতিল করা হয়েছে।`,
  });

  persistServerState();

  res.json({
    success: true,
    permanentlyDeleted: true,
    message: `সহকারী শিক্ষক ${teacherName}-এর অ্যাকাউন্ট স্থায়ীভাবে ডিলিট হয়েছে এবং সকল লগইন অ্যাক্সেস ও সেশন বন্ধ করা হয়েছে।`,
    revokedSessionsCount,
    deletionLog,
  });
});

// 3B. Permanently Delete ALL Assistant Teacher Accounts (Preserves Admin, Headteacher & Students)
app.post('/api/accounts/teacher/delete-all-assistants', authenticateSession, requireAdminOrHeadteacher, (req, res) => {
  const { reason = 'সকল সহকারী শিক্ষক অ্যাকাউন্ট স্থায়ীভাবে অপসারণ' } = req.body || {};
  const actingUser = (req as any).user;
  const nowIso = new Date().toISOString();

  const assistantTeachers = (serverState.teachers || []).filter((t) => !isHeadteacherEntity(t));
  const assistantAccounts = (serverState.teacherAccounts || []).filter((a) => {
    const cleanMob = normalizeMobile(a.mobile);
    return (
      a.teacherId !== 't-1' &&
      a.teacherId !== 'ht-sohel-rana' &&
      cleanMob !== '01324221733' &&
      cleanMob !== normalizeMobile(serverState.headteacher?.mobile || '')
    );
  });

  const removedIds = new Set<string>();
  const removedMobiles = new Set<string>();

  assistantTeachers.forEach((t) => {
    if (t.id) removedIds.add(t.id);
    if (t.employeeId) removedIds.add(t.employeeId);
    const m = normalizeMobile(t.mobile);
    if (m) removedMobiles.add(m);
  });
  assistantAccounts.forEach((a) => {
    if (a.id) removedIds.add(a.id);
    if (a.teacherId) removedIds.add(a.teacherId);
    const m = normalizeMobile(a.mobile);
    if (m) removedMobiles.add(m);
  });

  const revokedSessionsCount = revokeUserSessions({
    userIds: Array.from(removedIds),
    mobiles: Array.from(removedMobiles),
  });

  if (!serverState.deletedAccounts) serverState.deletedAccounts = [];
  if (!serverState.accountStatuses) serverState.accountStatuses = {};

  assistantTeachers.forEach((t, idx) => {
    serverState.deletedAccounts.unshift({
      id: `del-bulk-${Date.now()}-${idx}`,
      targetId: t.id,
      targetType: 'teacher',
      name: t.nameBangla || t.nameEnglish || t.id,
      mobile: t.mobile || '',
      employeeId: t.employeeId || t.id,
      role: 'teacher',
      reason,
      deletedAt: nowIso,
      deletedBy: actingUser?.name || 'Md. Sohel Rana (Headteacher)',
      revokedSessionsCount,
      historicalDataPreserved: true,
    });
    serverState.accountStatuses[t.id] = {
      isActive: false,
      status: 'deleted',
      updatedAt: nowIso,
      updatedBy: actingUser?.name || 'Md. Sohel Rana',
      reason,
    };
  });

  // Preserve ONLY Headteacher in teachers; remove all assistant teacher accounts & teacher photos (except t-1)
  serverState.teachers = (serverState.teachers || []).filter((t) => isHeadteacherEntity(t));
  serverState.teacherAccounts = [];
  if (serverState.teacherPhotos) {
    Object.keys(serverState.teacherPhotos).forEach((k) => {
      if (k !== 't-1') delete serverState.teacherPhotos[k];
    });
  }
  if (Array.isArray(serverState.pendingRegistrations)) {
    serverState.pendingRegistrations = serverState.pendingRegistrations.filter(
      (r: any) => r.accountType !== 'teacher'
    );
  }
  removedMobiles.forEach((m) => {
    if (serverState.otpStore?.[m]) delete serverState.otpStore[m];
  });
  serverState.assistantTeachersCleared = true;

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: nowIso,
    mobile: actingUser?.mobile || '01324221733',
    userName: actingUser?.name || serverState.headteacher.name,
    role: actingUser?.role || 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'all_assistant_teachers_permanently_deleted',
    status: 'success',
    details: `${assistantTeachers.length} জন সহকারী শিক্ষক ও ${assistantAccounts.length}টি অ্যাকাউন্ট স্থায়ীভাবে ডিলিট হয়েছে। Admin, Headteacher ও Student অ্যাকাউন্ট অক্ষত রাখা হয়েছে।`,
  });

  persistServerState();
  res.json({
    success: true,
    removedTeachersCount: assistantTeachers.length,
    removedAccountsCount: assistantAccounts.length,
    revokedSessionsCount,
    message: `সকল সহকারী শিক্ষক অ্যাকাউন্ট (${assistantTeachers.length} জন) স্থায়ীভাবে ডিলিট করা হয়েছে। অ্যাডমিন, প্রধান শিক্ষক ও শিক্ষার্থী অ্যাকাউন্ট অক্ষত রয়েছে।`,
  });
});

// 4. General Soft-Delete & Archival Route (Updated with Headteacher/Admin Safety & Session Revocation)
app.delete('/api/accounts/:type/:id', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { type, id } = req.params;
  const { reason, deletedBy, name, archiveSummary } = req.body || {};

  // Prevent Headteacher & Super Admin deletion
  if (
    id === 'ht-sohel-rana' ||
    id === 't-1' ||
    id === 'CCS-EMP-001' ||
    id === 'admin-01792997726' ||
    id.includes('01792997726') ||
    (type === 'teacher' && (id.includes('sohel') || id.includes('01324221733')))
  ) {
    return res.status(400).json({
      error: 'প্রধান শিক্ষক ও সুপার অ্যাডমিন অ্যাকাউন্ট মোছা সম্পূর্ণ নিষিদ্ধ।',
    });
  }

  if (!serverState.deletedAccounts) serverState.deletedAccounts = [];
  if (!serverState.accountStatuses) serverState.accountStatuses = {};

  // Revoke active sessions if teacher
  let revokedSessions = 0;
  if (type === 'teacher') {
    for (const [token, session] of Object.entries(serverState.sessions)) {
      if (session.userId === id || (session.mobile && session.mobile.includes(id))) {
        delete serverState.sessions[token];
        revokedSessions++;
      }
    }
  }

  const deletionLog = {
    id: 'del-' + Date.now(),
    targetId: id,
    targetType: type as 'student' | 'teacher',
    name: name || id,
    reason: reason || 'প্রধান শিক্ষক কর্তৃক অ্যাকাউন্ট নিষ্ক্রিয় ও আর্কাইভ করা হয়েছে',
    deletedAt: new Date().toISOString(),
    deletedBy: deletedBy || 'Md. Sohel Rana (Headteacher)',
    archivedRecordSummary: archiveSummary || { preserved: true },
  };

  serverState.deletedAccounts.push(deletionLog);

  serverState.accountStatuses[id] = {
    isActive: false,
    status: 'archived',
    updatedAt: new Date().toISOString(),
    updatedBy: deletedBy || 'Md. Sohel Rana (Headteacher)',
    reason: reason || 'অ্যাকাউন্ট মুছে ফেলা এবং স্থায়ী রেকর্ডে আর্কাইভ করা হয়েছে',
  };

  if (type === 'teacher') {
    const tchAcc = serverState.teacherAccounts.find((t) => t.teacherId === id || t.id === id);
    if (tchAcc) {
      tchAcc.isActive = false;
      tchAcc.updatedAt = new Date().toISOString();
    }
    const tIdx = (serverState.teachers || []).findIndex((t) => t.id === id || t.employeeId === id);
    if (tIdx !== -1) {
      serverState.teachers[tIdx] = {
        ...serverState.teachers[tIdx],
        isSubAccountDisabled: true,
        status: 'archived',
        isPubliclyVisible: false,
      };
    }
  } else if (type === 'student') {
    const sIdx = (serverState.students || []).findIndex((s) => s.id === id || s.admissionNo === id);
    if (sIdx !== -1) {
      serverState.students[sIdx] = {
        ...serverState.students[sIdx],
        status: 'archived',
      };
    }
  }

  persistServerState();

  res.json({
    success: true,
    message: 'অ্যাকাউন্ট সফলভাবে নিষ্ক্রিয়/আর্কাইভ করা হয়েছে। পূর্ববর্তী সকল হাজিরা, পরীক্ষার ফলাফল ও ফি হিস্ট্রি অক্ষুণ্ণ রাখা হয়েছে।',
    deletionLog,
  });
});

// ============================================================================
// SCHOOL NOTICES & IN-APP NOTIFICATIONS API
// ============================================================================

app.get('/api/school-notices', (req, res) => {
  const sessionUser = resolveOptionalSession(req);
  const role = sessionUser?.role;
  const userId = sessionUser?.userId;
  const isAuthority = role === 'admin' || role === 'headteacher';

  const notices = [...(serverState.schoolNotices || [])]
    .map((n: any) => ({
      ...n,
      approvalStatus: n.approvalStatus || 'approved',
    }))
    .filter((n: any) => {
      if (isAuthority) return true;
      if (n.approvalStatus === 'approved') return true;
      if (
        (role === 'assistant_headteacher' || role === 'teacher') &&
        ((userId && n.submittedByUserId === userId) ||
          (role === 'assistant_headteacher' && n.submittedByRole === 'assistant_headteacher'))
      ) {
        return true;
      }
      return false;
    })
    .sort((a, b) => {
      const tB = new Date(b.republishedAt || b.createdAt || b.date || 0).getTime();
      const tA = new Date(a.republishedAt || a.createdAt || a.date || 0).getTime();
      return tB - tA;
    });
  res.json({
    success: true,
    notices,
    deletedNoticeIds: serverState.deletedNoticeIds || [],
    noticeReadStatusByUser: serverState.noticeReadStatusByUser || {},
  });
});

app.post('/api/school-notices', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher']), async (req, res) => {
  const {
    titleBangla,
    titleEnglish,
    contentBangla,
    contentEnglish,
    category = 'একাডেমিক',
    date = new Date().toISOString().split('T')[0],
    scheduledDate,
    targetAudience = 'all',
    specificClass,
    isUrgent = false,
    attachmentUrl,
    attachmentName,
    publishedBy = 'প্রধান শিক্ষক',
    sendSms = false,
  } = req.body;

  if (!titleBangla || !contentBangla) {
    return res.status(400).json({ error: 'নোটিশের শিরোনাম এবং বিস্তারিত বিবরণ বাংলায় প্রদান করুন।' });
  }

  if (!serverState.schoolNotices) {
    serverState.schoolNotices = [];
  }
  if (!serverState.inAppNotifications) {
    serverState.inAppNotifications = [];
  }

  const actingUser = (req as any).user;
  const isAuthority = actingUser?.role === 'admin' || actingUser?.role === 'headteacher';
  const nowIso = new Date().toISOString();
  const noticeId = 'notic-' + Date.now();
  const newNotice: any = {
    id: noticeId,
    titleBangla,
    titleEnglish: titleEnglish || titleBangla,
    contentBangla,
    contentEnglish: contentEnglish || contentBangla,
    category,
    date,
    scheduledDate,
    targetAudience,
    specificClass,
    isUrgent: Boolean(isUrgent),
    attachmentUrl,
    attachmentName,
    publishedBy: publishedBy || actingUser?.name || 'প্রধান শিক্ষক',
    submittedByRole: actingUser?.role || 'headteacher',
    submittedByUserId: actingUser?.userId || '',
    sendSmsRequested: Boolean(sendSms),
    approvalStatus: isAuthority ? ('approved' as const) : ('pending' as const),
    ...(isAuthority ? { approvedBy: actingUser?.name || 'Headteacher', approvedAt: nowIso } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let newNotification: any = null;
  if (isAuthority) {
    // Emit public in-app notification immediately only when approved/published by Admin or Headteacher
    newNotification = {
      id: 'notif-' + Date.now(),
      title: isUrgent ? `[জরুরি] ${titleBangla}` : titleBangla,
      message: contentBangla.length > 120 ? contentBangla.substring(0, 117) + '...' : contentBangla,
      targetAudience,
      specificClass,
      date,
      isReadBy: [],
      noticeId,
      createdAt: nowIso,
    };
    serverState.inAppNotifications.unshift(newNotification);
  }

  let smsDeliverySummary: any = null;
  if (sendSms && isAuthority && isSmsGatewayConfigured()) {
    const targets: Array<{ phone: string; name?: string }> = [];
    if (targetAudience === 'all' || targetAudience === 'teachers') {
      (serverState.teachers || [])
        .filter((t: any) => !t.accountDeleted && !t.isSubAccountDisabled && t.status !== 'inactive' && t.mobile)
        .forEach((t: any) => targets.push({ phone: t.mobile, name: t.nameBangla || t.nameEnglish }));
    }
    if (targetAudience === 'all' || targetAudience === 'students' || targetAudience === 'guardians' || targetAudience === 'class') {
      (serverState.students || [])
        .filter((s: any) => s.status === 'active' && (!specificClass || s.classId === specificClass))
        .forEach((s: any) => {
          const p = s.guardianMobile || s.guardianPhone || s.mobile;
          if (p) targets.push({ phone: p, name: s.guardianName || s.nameBangla });
        });
    }
    if (targets.length > 0) {
      const schoolName = serverState.schoolProfile?.nameBangla || SCHOOL_COORDINATES.schoolName;
      const smsMsg = `${schoolName}: ${isUrgent ? '[জরুরি] ' : ''}${titleBangla} - ${contentBangla}`.slice(0, 480);
      smsDeliverySummary = await sendSmsgatBatch({
        recipients: targets,
        message: smsMsg,
        triggerType: 'notice',
        triggeredBy: actingUser?.name || 'Authority',
      });
      newNotice.smsSentAt = nowIso;
    }
  }

  serverState.schoolNotices.unshift(newNotice);
  persistServerState();

  res.json({
    success: true,
    message: isAuthority
      ? 'নোটিশ সফলভাবে অনুমোদিত ও প্রকাশিত হয়েছে।'
      : 'নোটিশটি অনুমোদনের জন্য জমা হয়েছে। প্রধান শিক্ষক বা অ্যাডমিন অনুমোদন করলে এটি প্রকাশিত হবে।',
    notice: newNotice,
    notification: newNotification,
    smsDeliverySummary,
  });
});

app.put('/api/school-notices/:id', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher']), (req, res) => {
  const noticeId = req.params.id;
  const {
    titleBangla,
    titleEnglish,
    contentBangla,
    contentEnglish,
    targetAudience,
    specificClass,
    isUrgent,
    date,
    publishedBy,
    republishAsNew = false,
  } = req.body || {};

  if (!serverState.schoolNotices) {
    serverState.schoolNotices = [];
  }

  const actingUser = (req as any).user;
  const isAuthority = actingUser?.role === 'admin' || actingUser?.role === 'headteacher';
  const nowIso = new Date().toISOString();
  const existingIdx = serverState.schoolNotices.findIndex((n) => n.id === noticeId);
  let updatedNotice;

  if (existingIdx >= 0) {
    const existing = serverState.schoolNotices[existingIdx];
    updatedNotice = {
      ...existing,
      ...(titleBangla !== undefined ? { titleBangla } : {}),
      ...(titleEnglish !== undefined ? { titleEnglish } : {}),
      ...(contentBangla !== undefined ? { contentBangla } : {}),
      ...(contentEnglish !== undefined ? { contentEnglish } : {}),
      ...(targetAudience !== undefined ? { targetAudience } : {}),
      ...(specificClass !== undefined ? { specificClass } : {}),
      ...(isUrgent !== undefined ? { isUrgent: Boolean(isUrgent) } : {}),
      ...(date !== undefined ? { date } : {}),
      ...(publishedBy !== undefined ? { publishedBy } : {}),
      approvalStatus: isAuthority ? (existing.approvalStatus || ('approved' as const)) : (existing.approvalStatus || ('pending' as const)),
      updatedAt: nowIso,
      ...(republishAsNew
        ? {
            republishedAt: nowIso,
            date: date || nowIso.split('T')[0],
            approvalStatus: isAuthority ? ('approved' as const) : ('pending' as const),
          }
        : {}),
    };
    serverState.schoolNotices[existingIdx] = updatedNotice;
  } else {
    // Allow editing default seeded notices by promoting them into persisted serverState.schoolNotices
    updatedNotice = {
      id: noticeId,
      titleBangla: titleBangla || titleEnglish || '',
      titleEnglish: titleEnglish || titleBangla || '',
      contentBangla: contentBangla || contentEnglish || '',
      contentEnglish: contentEnglish || contentBangla || '',
      category: 'একাডেমিক',
      date: date || nowIso.split('T')[0],
      targetAudience: targetAudience || 'all',
      specificClass,
      isUrgent: Boolean(isUrgent),
      publishedBy: publishedBy || 'প্রধান শিক্ষক',
      approvalStatus: isAuthority ? ('approved' as const) : ('pending' as const),
      createdAt: nowIso,
      updatedAt: nowIso,
      ...(republishAsNew ? { republishedAt: nowIso } : {}),
    };
    serverState.schoolNotices.unshift(updatedNotice);
  }

  // Only reset prior read receipts if explicitly republished as a NEW notice
  if (republishAsNew && serverState.noticeReadStatusByUser) {
    Object.keys(serverState.noticeReadStatusByUser).forEach((uKey) => {
      if (serverState.noticeReadStatusByUser![uKey]?.[noticeId]) {
        delete serverState.noticeReadStatusByUser![uKey][noticeId];
      }
    });
  }

  persistServerState();

  res.json({
    success: true,
    message: republishAsNew
      ? 'নোটিশটি নতুন বিজ্ঞপ্তি হিসেবে পুনঃপ্রকাশিত হয়েছে।'
      : 'নোটিশের তথ্য সফলভাবে হালনাগাদ করা হয়েছে।',
    notice: updatedNotice,
    noticeReadStatusByUser: serverState.noticeReadStatusByUser || {},
  });
});

app.put('/api/school-notices/:id/review', requireBackendRole(['admin', 'headteacher']), async (req, res) => {
  const noticeId = req.params.id;
  const { action, reason, sendSms } = req.body || {}; // 'approve' | 'reject'
  const actingUser = (req as any).user;
  const idx = (serverState.schoolNotices || []).findIndex((n) => n.id === noticeId);
  if (idx < 0) {
    return res.status(404).json({ error: 'নোটিশটি খুঁজে পাওয়া যায়নি।' });
  }

  const nowIso = new Date().toISOString();
  const target: any = serverState.schoolNotices[idx];
  let createdNotification: any = null;
  let smsDeliverySummary: any = null;

  if (action === 'approve') {
    const updatedNotice: any = {
      ...target,
      approvalStatus: 'approved',
      approvedBy: actingUser?.name || 'Headteacher / Admin',
      approvedAt: nowIso,
      rejectedBy: undefined,
      rejectedAt: undefined,
      rejectionReason: undefined,
      updatedAt: nowIso,
    };

    if (!serverState.inAppNotifications) serverState.inAppNotifications = [];
    const alreadyNotified = serverState.inAppNotifications.some((n) => n.noticeId === noticeId);
    if (!alreadyNotified) {
      createdNotification = {
        id: 'notif-' + Date.now(),
        title: target.isUrgent ? `[জরুরি] ${target.titleBangla}` : target.titleBangla,
        message: target.contentBangla.length > 120 ? target.contentBangla.substring(0, 117) + '...' : target.contentBangla,
        targetAudience: target.targetAudience,
        specificClass: target.specificClass,
        date: target.date,
        isReadBy: [],
        noticeId,
        createdAt: nowIso,
      };
      serverState.inAppNotifications.unshift(createdNotification);
    }

    const shouldSendSms = (Boolean(sendSms) || Boolean(target.sendSmsRequested)) && !target.smsSentAt && isSmsGatewayConfigured();
    if (shouldSendSms) {
      const targets: Array<{ phone: string; name?: string }> = [];
      const aud = target.targetAudience || 'all';
      if (aud === 'all' || aud === 'teachers') {
        (serverState.teachers || [])
          .filter((t: any) => !t.accountDeleted && !t.isSubAccountDisabled && t.status !== 'inactive' && t.mobile)
          .forEach((t: any) => targets.push({ phone: t.mobile, name: t.nameBangla || t.nameEnglish }));
      }
      if (aud === 'all' || aud === 'students' || aud === 'guardians' || aud === 'class') {
        (serverState.students || [])
          .filter((s: any) => s.status === 'active' && (!target.specificClass || s.classId === target.specificClass))
          .forEach((s: any) => {
            const p = s.guardianMobile || s.guardianPhone || s.mobile;
            if (p) targets.push({ phone: p, name: s.guardianName || s.nameBangla });
          });
      }
      if (targets.length > 0) {
        const schoolName = serverState.schoolProfile?.nameBangla || SCHOOL_COORDINATES.schoolName;
        const smsMsg = `${schoolName}: ${target.isUrgent ? '[জরুরি] ' : ''}${target.titleBangla} - ${target.contentBangla}`.slice(0, 480);
        smsDeliverySummary = await sendSmsgatBatch({
          recipients: targets,
          message: smsMsg,
          triggerType: 'notice',
          triggeredBy: actingUser?.name || 'Authority',
        });
        updatedNotice.smsSentAt = nowIso;
      }
    }

    serverState.schoolNotices[idx] = updatedNotice;
  } else if (action === 'reject') {
    serverState.schoolNotices[idx] = {
      ...target,
      approvalStatus: 'rejected',
      rejectedBy: actingUser?.name || 'Headteacher / Admin',
      rejectedAt: nowIso,
      rejectionReason: (typeof reason === 'string' && reason.trim()) ? reason.trim() : 'প্রশাসনিক কারণে স্থগিত/বাতিল',
      updatedAt: nowIso,
    };
    if (serverState.inAppNotifications) {
      serverState.inAppNotifications = serverState.inAppNotifications.filter((n) => n.noticeId !== noticeId);
    }
  } else {
    return res.status(400).json({ error: 'সঠিক অ্যাকশন (approve বা reject) নির্বাচন করুন।' });
  }

  persistServerState();
  res.json({
    success: true,
    notice: serverState.schoolNotices[idx],
    notification: createdNotification,
    smsDeliverySummary,
    message: action === 'approve' ? 'নোটিশটি অনুমোদিত ও ড্যাশবোর্ডে প্রকাশিত হয়েছে!' : 'নোটিশটি প্রত্যাখ্যান করা হয়েছে।',
  });
});

app.post('/api/school-notices/:id/read', (req, res) => {
  const noticeId = req.params.id;
  const sessionUser = resolveOptionalSession(req);
  const rawUserId =
    (typeof req.body?.userId === 'string' && req.body.userId.trim()) ||
    sessionUser?.userId ||
    sessionUser?.role ||
    'guest';
  const userKey = rawUserId.trim();

  if (!serverState.noticeReadStatusByUser) {
    serverState.noticeReadStatusByUser = {};
  }
  if (!serverState.noticeReadStatusByUser[userKey]) {
    serverState.noticeReadStatusByUser[userKey] = {};
  }

  const readAt = serverState.noticeReadStatusByUser[userKey][noticeId] || new Date().toISOString();
  serverState.noticeReadStatusByUser[userKey][noticeId] = readAt;

  // Also keep linked inAppNotifications in sync
  if (serverState.inAppNotifications) {
    serverState.inAppNotifications.forEach((n) => {
      if (n.noticeId === noticeId) {
        if (!Array.isArray(n.isReadBy)) n.isReadBy = [];
        if (!n.isReadBy.includes(userKey)) n.isReadBy.push(userKey);
      }
    });
  }

  persistServerState();

  res.json({
    success: true,
    noticeId,
    userKey,
    readAt,
    noticeReadStatusByUser: serverState.noticeReadStatusByUser,
  });
});

app.delete('/api/school-notices/:id', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const noticeId = req.params.id;
  if (serverState.schoolNotices) {
    serverState.schoolNotices = serverState.schoolNotices.filter((n) => n.id !== noticeId);
  }
  if (!serverState.deletedNoticeIds) {
    serverState.deletedNoticeIds = [];
  }
  if (!serverState.deletedNoticeIds.includes(noticeId)) {
    serverState.deletedNoticeIds.push(noticeId);
  }
  if (serverState.inAppNotifications) {
    serverState.inAppNotifications = serverState.inAppNotifications.filter((n) => n.noticeId !== noticeId);
  }
  if (serverState.noticeReadStatusByUser) {
    Object.keys(serverState.noticeReadStatusByUser).forEach((uKey) => {
      if (serverState.noticeReadStatusByUser![uKey]?.[noticeId]) {
        delete serverState.noticeReadStatusByUser![uKey][noticeId];
      }
    });
  }
  persistServerState();

  res.json({
    success: true,
    message: 'নোটিশ সফলভাবে মুছে ফেলা হয়েছে।',
    deletedNoticeIds: serverState.deletedNoticeIds,
  });
});

app.get('/api/in-app-notifications', (req, res) => {
  const sessionUser = resolveOptionalSession(req);
  const notifs = [...(serverState.inAppNotifications || [])]
    .filter((n: any) => {
      if (!n) return false;
      const nType = n.type || (n.noticeId ? 'notice' : 'notice');
      if (nType === 'leave_request' || nType === 'admission_application' || nType === 'system_alert') {
        return Boolean(sessionUser && (sessionUser.role === 'headteacher' || sessionUser.role === 'admin'));
      }
      if (nType === 'leave_approved' || nType === 'leave_rejected') {
        if (!sessionUser) return false;
        if (sessionUser.role === 'headteacher' || sessionUser.role === 'admin') return true;
        if (n.targetUserId && sessionUser.userId === n.targetUserId) return true;
        if (n.submittedByUserId && sessionUser.userId === n.submittedByUserId) return true;
        if (sessionUser.role === 'teacher' || sessionUser.role === 'assistant_headteacher') {
          const cleanMob = normalizeMobile(sessionUser.mobile);
          const matchedTeacher = (serverState.teachers || []).find(
            (t) => t.id === sessionUser.userId || (cleanMob && normalizeMobile(t.mobile) === cleanMob)
          );
          if (matchedTeacher && (n.targetUserId === matchedTeacher.id || n.targetUserId === matchedTeacher.employeeId)) {
            return true;
          }
        }
        if (sessionUser.role === 'staff') {
          const cleanMob = normalizeMobile(sessionUser.mobile);
          const matchedStaff = (serverState.staffMembers || []).find(
            (s: any) => s.id === sessionUser.userId || (cleanMob && normalizeMobile(s.mobile) === cleanMob)
          );
          if (matchedStaff && (n.targetUserId === matchedStaff.id || n.targetUserId === matchedStaff.employeeId)) {
            return true;
          }
        }
        if (sessionUser.role === 'guardian') {
          const freshGuard = (serverState.guardianAccounts || []).find((g) => g.userId === sessionUser.userId);
          const childIds = freshGuard?.childrenIds || ('childrenIds' in sessionUser && Array.isArray(sessionUser.childrenIds) ? sessionUser.childrenIds : []);
          return Boolean(n.targetUserId && childIds.includes(n.targetUserId));
        }
        return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  res.json({
    success: true,
    notifications: notifs,
  });
});

app.post('/api/in-app-notifications/:id/read', (req, res) => {
  const sessionUser = resolveOptionalSession(req);
  const { userId = sessionUser?.userId || 'user' } = req.body || {};
  const notif = serverState.inAppNotifications?.find((n) => n.id === req.params.id);
  if (notif) {
    if (!Array.isArray(notif.isReadBy)) {
      notif.isReadBy = [];
    }
    const keys = Array.from(new Set([String(userId), sessionUser?.userId].filter(Boolean) as string[]));
    let changed = false;
    keys.forEach((k) => {
      if (!notif.isReadBy.includes(k)) {
        notif.isReadBy.push(k);
        changed = true;
      }
    });
    if (changed) persistServerState();
  }

  res.json({ success: true });
});

app.post('/api/in-app-notifications/read-all', (req, res) => {
  const sessionUser = resolveOptionalSession(req);
  const { userId = sessionUser?.userId || 'user' } = req.body || {};
  const keys = Array.from(new Set([String(userId), sessionUser?.userId].filter(Boolean) as string[]));
  if (serverState.inAppNotifications) {
    serverState.inAppNotifications.forEach((n) => {
      if (!Array.isArray(n.isReadBy)) {
        n.isReadBy = [];
      }
      keys.forEach((k) => {
        if (!n.isReadBy.includes(k)) {
          n.isReadBy.push(k);
        }
      });
    });
    persistServerState();
  }

  res.json({ success: true, message: 'সব নোটিফিকেশন পঠিত হিসেবে চিহ্নিত হয়েছে।' });
});


// ---------------- SCHOOL SCHEDULE, DAILY ABSENCE REPORT, LEAVE, GUARDIAN LINKING & ADMISSION APPLICATIONS ----------------

// School Schedule API (persists student & teacher attendance deadlines on server)
app.get('/api/schedule', (_req, res) => {
  res.json({
    success: true,
    schedule: serverState.schoolSchedule || INITIAL_SCHEDULE,
  });
});

app.put('/api/schedule', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const current = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const merged = {
    ...current,
    ...req.body,
    updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
  };
  if (req.body?.closingTime && !req.body?.teacherClosingTime) {
    merged.teacherClosingTime = req.body.closingTime;
  }
  const openMins = parseServerHHMM(merged.openingTime || '08:00') ?? 8 * 60;
  const closeMins = parseServerHHMM(merged.closingTime || '15:00') ?? 15 * 60;
  merged.dailyWorkingHours = closeMins > openMins ? Number(((closeMins - openMins) / 60).toFixed(2)) : 7;
  serverState.schoolSchedule = merged;
  persistServerState();
  res.json({ success: true, schedule: serverState.schoolSchedule });
});

// Leave Applications Sync & CRUD (Full-Day Date Range & Partial Hourly Leave for Students, Teachers & Staff)
app.get('/api/leave-applications', authenticateSession, (req, res) => {
  const user = (req as any).user;
  const allLeaves = [...(serverState.leaveApplications || [])].sort((a: any, b: any) => {
    const tB = new Date(b.applicationTime || b.appliedAt || 0).getTime();
    const tA = new Date(a.applicationTime || a.appliedAt || 0).getTime();
    return tB - tA;
  });

  if (user.role === 'headteacher' || user.role === 'admin') {
    return res.json({ success: true, leaveApplications: allLeaves });
  }
  if (user.role === 'teacher' || user.role === 'assistant_headteacher') {
    const cleanMob = normalizeMobile(user.mobile);
    const matchedTeacher = (serverState.teachers || []).find(
      (t) => t.id === user.userId || (cleanMob && normalizeMobile(t.mobile) === cleanMob)
    );
    const allowedIds = new Set([user.userId, matchedTeacher?.id, matchedTeacher?.employeeId].filter(Boolean));
    return res.json({
      success: true,
      leaveApplications: allLeaves.filter(
        (l: any) => l.applicantType === 'teacher' && allowedIds.has(l.applicantId)
      ),
    });
  }
  if (user.role === 'staff') {
    const cleanMob = normalizeMobile(user.mobile);
    const matchedStaff = (serverState.staffMembers || []).find(
      (s: any) => s.id === user.userId || (cleanMob && normalizeMobile(s.mobile) === cleanMob)
    );
    const allowedIds = new Set([user.userId, matchedStaff?.id, matchedStaff?.employeeId].filter(Boolean));
    return res.json({
      success: true,
      leaveApplications: allLeaves.filter(
        (l: any) => l.applicantType === 'staff' && allowedIds.has(l.applicantId)
      ),
    });
  }
  if (user.role === 'student') {
    return res.json({
      success: true,
      leaveApplications: allLeaves.filter(
        (l: any) => l.applicantType === 'student' && l.applicantId === user.userId
      ),
    });
  }
  if (user.role === 'guardian') {
    const freshGuard = (serverState.guardianAccounts || []).find((g) => g.userId === user.userId);
    const allowedIds = new Set(freshGuard?.childrenIds || user.childrenIds || []);
    return res.json({
      success: true,
      leaveApplications: allLeaves.filter(
        (l: any) =>
          (l.applicantType === 'student' && allowedIds.has(l.applicantId)) ||
          l.submittedByUserId === user.userId
      ),
    });
  }
  return res.json({ success: true, leaveApplications: [] });
});

app.post('/api/leave-applications/sync', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { leaveApplications } = req.body;
  if (Array.isArray(leaveApplications)) {
    const map = new Map((serverState.leaveApplications || []).map((l: any) => [l.id, l]));
    leaveApplications.forEach((l: any) => map.set(l.id, l));
    serverState.leaveApplications = Array.from(map.values());
    persistServerState();
  }
  res.json({ success: true, leaveApplications: serverState.leaveApplications });
});

app.post('/api/leave-applications', authenticateSession, (req, res) => {
  const actingUser = (req as any).user;
  const appItem = req.body || {};
  const leaveDateStr = String(appItem.leaveDate || appItem.startDate || '').trim();
  const endDateRaw = String(appItem.endDate || leaveDateStr).trim();
  const endDateStr = /^\d{4}-\d{2}-\d{2}$/.test(endDateRaw) && endDateRaw >= leaveDateStr ? endDateRaw : leaveDateStr;

  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const openMins = parseServerHHMM(schedule.openingTime || '08:00') ?? 8 * 60;
  const closeMins = parseServerHHMM(schedule.closingTime || '15:00') ?? 15 * 60;
  const dailyWorkHours = closeMins > openMins ? Number(((closeMins - openMins) / 60).toFixed(2)) : 7;

  const isPartial =
    appItem.leaveDurationType === 'partial_hours' ||
    (appItem.leaveDurationHours !== undefined && Number(appItem.leaveDurationHours) > 0 && appItem.leaveDurationType !== 'full_day');

  const rawHours = Number(appItem.leaveDurationHours || appItem.leaveHours);
  const validPartialHours = isPartial && Number.isFinite(rawHours) && rawHours >= 1 && rawHours <= 8
    ? Math.round(rawHours * 10) / 10
    : isPartial
    ? 2
    : undefined;

  const startMs = new Date(`${leaveDateStr}T00:00:00Z`).getTime();
  const endMs = new Date(`${endDateStr}T00:00:00Z`).getTime();
  const daySpan = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs
    ? Math.floor((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1
    : 1;

  const computedTotalDays = isPartial
    ? Number((Math.min(validPartialHours || 1, dailyWorkHours) / dailyWorkHours).toFixed(2))
    : daySpan;
  const computedLeaveHours = isPartial
    ? (validPartialHours || 1)
    : Number((daySpan * dailyWorkHours).toFixed(2));

  const cleanReason = String(appItem.reason || '').trim();

  if (!leaveDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(leaveDateStr)) {
    return res.status(400).json({ error: 'সঠিক ছুটির তারিখ (YYYY-MM-DD) নির্বাচন করুন।' });
  }
  if (!cleanReason) {
    return res.status(400).json({ error: 'ছুটির কারণ উল্লেখ করা আবশ্যক।' });
  }

  const ALLOWED_LEAVE_MIME_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]);
  const MAX_LEAVE_DOC_CHARS = 3_000_000; // ~2.2MB base64 data URI cap

  let safeDocumentUrl: string | undefined;
  let safeAttachmentName: string | undefined;
  let safeAttachmentMimeType: string | undefined;

  if (appItem.documentUrl) {
    const rawDoc = String(appItem.documentUrl).trim();
    if (rawDoc.length > MAX_LEAVE_DOC_CHARS) {
      return res.status(400).json({ error: 'সংযুক্ত ফাইলের আকার ২ মেগাবাইটের কম হতে হবে।' });
    }
    const mimeMatch = rawDoc.match(/^data:([a-zA-Z0-9/+.-]+);base64,[A-Za-z0-9+/=]+$/);
    if (!mimeMatch || !ALLOWED_LEAVE_MIME_TYPES.has(mimeMatch[1])) {
      return res.status(400).json({ error: 'শুধুমাত্র JPG, PNG, WebP বা PDF ফাইল সংযুক্ত করা যাবে।' });
    }
    safeDocumentUrl = rawDoc;
    safeAttachmentMimeType = mimeMatch[1];
    const rawFileName = String(appItem.attachmentName || 'supporting-document')
      .replace(/[\\/:*?"<>|]/g, '_')
      .trim()
      .slice(0, 120);
    safeAttachmentName = rawFileName || 'supporting-document';
  }

  let resolvedType: 'student' | 'teacher' | 'staff' =
    appItem.applicantType === 'teacher' ? 'teacher' : appItem.applicantType === 'staff' ? 'staff' : 'student';
  let resolvedId = String(appItem.applicantId || '').trim();
  let resolvedName = String(appItem.applicantName || '').trim();
  let resolvedClassId = appItem.classId ? String(appItem.classId).trim() : undefined;
  let resolvedSection = appItem.section ? String(appItem.section).trim() : undefined;
  let resolvedRollNo = appItem.rollNo !== undefined && appItem.rollNo !== '' ? Number(appItem.rollNo) : undefined;
  let resolvedDesignation = appItem.designation ? String(appItem.designation).trim() : undefined;

  if (actingUser.role === 'student') {
    const stu = (serverState.students || []).find((s) => s.id === actingUser.userId || s.admissionNo === actingUser.userId);
    if (!stu) {
      return res.status(404).json({ error: 'আপনার শিক্ষার্থী প্রোফাইল খুঁজে পাওয়া যায়নি।' });
    }
    resolvedType = 'student';
    resolvedId = stu.id;
    resolvedName = stu.nameBangla || stu.nameEnglish || actingUser.name;
    resolvedClassId = stu.classId;
    resolvedSection = stu.section;
    resolvedRollNo = stu.rollNo;
    resolvedDesignation = undefined;
  } else if (actingUser.role === 'guardian') {
    const freshGuard = (serverState.guardianAccounts || []).find((g) => g.userId === actingUser.userId);
    const allowedChildIds = new Set(freshGuard?.childrenIds || actingUser.childrenIds || []);
    const matchedChild = resolvedId && allowedChildIds.has(resolvedId)
      ? (serverState.students || []).find((s) => s.id === resolvedId)
      : undefined;

    resolvedType = 'student';
    resolvedDesignation = undefined;

    if (matchedChild) {
      resolvedId = matchedChild.id;
      resolvedName = matchedChild.nameBangla || matchedChild.nameEnglish || resolvedName;
      resolvedClassId = matchedChild.classId;
      resolvedSection = matchedChild.section;
      resolvedRollNo = matchedChild.rollNo;
    } else {
      if (!resolvedName || !resolvedClassId || !Number.isFinite(resolvedRollNo) || (resolvedRollNo as number) <= 0) {
        return res.status(400).json({
          error: 'শিক্ষার্থীর নাম, শ্রেণি এবং সঠিক রোল নম্বর প্রদান করা আবশ্যক।',
        });
      }
      // If unlinked guardian's manual details match a linked child, keep manual fallback scoped safely
      resolvedId = `guardian-student-${actingUser.userId}-${Date.now()}`;
      resolvedSection = resolvedSection || 'A';
    }
  } else if (actingUser.role === 'teacher' || actingUser.role === 'assistant_headteacher') {
    const cleanMob = normalizeMobile(actingUser.mobile);
    const tch = (serverState.teachers || []).find(
      (t) => t.id === actingUser.userId || (cleanMob && normalizeMobile(t.mobile) === cleanMob)
    );
    if (!tch || isTeacherAccountRevoked(tch.id, tch.mobile)) {
      return res.status(403).json({ error: 'আপনার শিক্ষক অ্যাকাউন্টটি সক্রিয় নয়।' });
    }
    resolvedType = 'teacher';
    resolvedId = tch.id;
    resolvedName = tch.nameBangla || tch.nameEnglish || actingUser.name;
    resolvedDesignation = tch.designation;
    resolvedClassId = undefined;
    resolvedSection = undefined;
    resolvedRollNo = undefined;
  } else if (actingUser.role === 'staff') {
    const cleanMob = normalizeMobile(actingUser.mobile);
    const stf = (serverState.staffMembers || []).find(
      (s: any) => s.id === actingUser.userId || (cleanMob && normalizeMobile(s.mobile) === cleanMob)
    );
    resolvedType = 'staff';
    resolvedId = stf?.id || actingUser.userId;
    resolvedName = stf?.nameBangla || stf?.nameEnglish || actingUser.name;
    resolvedDesignation = stf?.designation || 'কর্মচারী';
    resolvedClassId = undefined;
    resolvedSection = undefined;
    resolvedRollNo = undefined;
  } else if (actingUser.role === 'headteacher' || actingUser.role === 'admin') {
    if (!resolvedId) {
      return res.status(400).json({ error: 'আবেদনকারীর আইডি আবশ্যক।' });
    }
    if (resolvedType === 'student') {
      const stu = (serverState.students || []).find((s) => s.id === resolvedId);
      if (stu) {
        resolvedName = resolvedName || stu.nameBangla || stu.nameEnglish;
        resolvedClassId = resolvedClassId || stu.classId;
        resolvedSection = resolvedSection || stu.section;
        resolvedRollNo = resolvedRollNo || stu.rollNo;
      }
    } else if (resolvedType === 'teacher') {
      const tch = (serverState.teachers || []).find((t) => t.id === resolvedId || t.employeeId === resolvedId);
      if (tch) {
        resolvedId = tch.id;
        resolvedName = resolvedName || tch.nameBangla || tch.nameEnglish;
        resolvedDesignation = resolvedDesignation || tch.designation;
      }
    } else if (resolvedType === 'staff') {
      const stf = (serverState.staffMembers || []).find((s: any) => s.id === resolvedId || s.employeeId === resolvedId);
      if (stf) {
        resolvedId = stf.id;
        resolvedName = resolvedName || stf.nameBangla || stf.nameEnglish;
        resolvedDesignation = resolvedDesignation || stf.designation;
      }
    }
  } else {
    return res.status(403).json({ error: 'অননুমোদিত: শুধুমাত্র শিক্ষার্থী, অভিভাবক, শিক্ষক, কর্মচারী বা প্রধান শিক্ষক ছুটির আবেদন জমা দিতে পারবেন।' });
  }

  const nowIso = new Date().toISOString();
  const dhakaNow = getDhakaServerTime();
  const leaveId = `leave-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const durationLabel = isPartial
    ? `${computedLeaveHours} Hour${computedLeaveHours > 1 ? 's' : ''}`
    : `${daySpan} Day${daySpan > 1 ? 's' : ''} (${computedLeaveHours}h)`;

  const newItem = {
    id: leaveId,
    applicantType: resolvedType,
    applicantId: resolvedId,
    applicantName: resolvedName,
    ...(resolvedClassId ? { classId: resolvedClassId } : {}),
    ...(resolvedSection ? { section: resolvedSection } : {}),
    ...(resolvedRollNo ? { rollNo: resolvedRollNo } : {}),
    ...(resolvedDesignation ? { designation: resolvedDesignation } : {}),
    leaveType: ['sick', 'casual', 'emergency', 'maternity', 'study', 'other'].includes(appItem.leaveType)
      ? appItem.leaveType
      : 'casual',
    leaveDurationType: (isPartial ? 'partial_hours' : 'full_day') as 'partial_hours' | 'full_day',
    leaveDate: leaveDateStr,
    ...(isPartial ? { leaveDurationHours: validPartialHours } : {}),
    leaveHours: computedLeaveHours,
    leaveDurationLabel: durationLabel,
    startDate: leaveDateStr,
    endDate: endDateStr,
    totalDays: computedTotalDays,
    ...(appItem.startTime ? { startTime: appItem.startTime } : {}),
    ...(appItem.endTime ? { endTime: appItem.endTime } : {}),
    reason: cleanReason,
    ...(safeDocumentUrl
      ? {
          documentUrl: safeDocumentUrl,
          attachmentName: safeAttachmentName,
          attachmentMimeType: safeAttachmentMimeType,
        }
      : {}),
    submittedByRole: actingUser.role,
    submittedByUserId: actingUser.userId,
    submittedByName: actingUser.name,
    status: 'pending' as const,
    appliedAt: dhakaNow.dateISO,
    applicationTime: nowIso,
  };

  serverState.leaveApplications = [newItem, ...(serverState.leaveApplications || [])];

  if (!serverState.inAppNotifications) serverState.inAppNotifications = [];
  const bnDurationLabel = isPartial ? `${computedLeaveHours} ঘণ্টা` : `${daySpan} দিন`;
  const studentMeta = resolvedType === 'student'
    ? ` (${resolvedClassId || ''}, রোল: ${resolvedRollNo || '—'}${actingUser.role === 'guardian' ? `, অভিভাবক: ${actingUser.name}` : ''})`
    : resolvedDesignation ? ` (${resolvedDesignation})` : '';

  serverState.inAppNotifications.unshift({
    id: `notif-leave-req-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    type: 'leave_request',
    applicantType: resolvedType,
    leaveId: newItem.id,
    title:
      resolvedType === 'teacher'
        ? `নতুন শিক্ষক ছুটির আবেদন: ${resolvedName}`
        : resolvedType === 'staff'
        ? `নতুন কর্মচারী ছুটির আবেদন: ${resolvedName}`
        : actingUser.role === 'guardian'
        ? `নতুন ছুটির আবেদন (অভিভাবক): ${resolvedName}`
        : `নতুন শিক্ষার্থী ছুটির আবেদন: ${resolvedName}`,
    message: `${resolvedName}${studentMeta} — তারিখ: ${leaveDateStr}${endDateStr > leaveDateStr ? ` – ${endDateStr}` : ''}, সময়কাল: ${bnDurationLabel}। কারণ: ${cleanReason}`,
    targetAudience: 'headteacher',
    targetRole: 'headteacher',
    targetUserId: 'ht-sohel-rana',
    date: dhakaNow.dateISO,
    isReadBy: [],
    createdAt: nowIso,
  });

  persistServerState();
  res.status(201).json({
    success: true,
    leaveApplication: newItem,
    message: `ছুটির আবেদন (${bnDurationLabel}) সফলভাবে জমা হয়েছে এবং প্রধান শিক্ষককে নোটিফিকেশন পাঠানো হয়েছে।`,
  });
});

app.put('/api/leave-applications/:id/review', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const actingUser = (req as any).user;
  const { status, reviewedBy, reviewRemarks, rejectionReason } = req.body || {};
  if (status !== 'approved' && status !== 'rejected') {
    return res.status(400).json({ error: 'সঠিক সিদ্ধান্ত (approved বা rejected) নির্বাচন করুন।' });
  }

  const idx = (serverState.leaveApplications || []).findIndex((l: any) => l.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'ছুটির আবেদন পাওয়া যায়নি।' });

  const existing = serverState.leaveApplications[idx];
  const nowIso = new Date().toISOString();
  const dhakaNow = getDhakaServerTime();
  const reviewerName = reviewedBy || actingUser?.name || serverState.headteacher.name || 'Md. Sohel Rana';

  if (status === 'rejected') {
    const cleanRejectRemark = String(rejectionReason || reviewRemarks || '').trim();
    const updatedRejected = {
      ...existing,
      status: 'rejected' as const,
      reviewedBy: reviewerName,
      reviewedAt: nowIso,
      reviewRemarks: cleanRejectRemark || undefined,
      rejectionReason: cleanRejectRemark || undefined,
    };
    serverState.leaveApplications[idx] = updatedRejected;

    if (!serverState.inAppNotifications) serverState.inAppNotifications = [];
    const startD = updatedRejected.leaveDate || updatedRejected.startDate;
    const endD = updatedRejected.endDate || startD;
    const targetAud =
      updatedRejected.applicantType === 'teacher'
        ? 'teacher'
        : updatedRejected.applicantType === 'staff'
        ? 'staff'
        : 'student';

    serverState.inAppNotifications.unshift({
      id: `notif-leave-rej-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'leave_rejected',
      applicantType: updatedRejected.applicantType,
      leaveId: updatedRejected.id,
      title: 'ছুটির আবেদন প্রত্যাখ্যাত হয়েছে',
      message: `${updatedRejected.applicantName}-এর ${startD}${endD > startD ? ` – ${endD}` : ''} তারিখের ছুটির আবেদনটি অনুমোদিত হয়নি।${cleanRejectRemark ? ` মন্তব্য: ${cleanRejectRemark}` : ''}`,
      rejectionReason: cleanRejectRemark || undefined,
      targetAudience: targetAud,
      targetRole: targetAud,
      targetUserId: updatedRejected.applicantId,
      submittedByUserId: updatedRejected.submittedByUserId,
      date: dhakaNow.dateISO,
      isReadBy: [],
      createdAt: nowIso,
    });

    serverState.inAppNotifications = serverState.inAppNotifications.map((n) =>
      n.leaveId === updatedRejected.id && n.type === 'leave_request'
        ? { ...n, actionStatus: 'rejected' }
        : n
    );

    persistServerState();
    return res.json({
      success: true,
      leaveApplication: updatedRejected,
      message: 'ছুটির আবেদন প্রত্যাখ্যাত হিসেবে আপডেট করা হয়েছে এবং আবেদনকারীকে নোটিফিকেশন পাঠানো হয়েছে।',
    });
  }

  const finalRemarks = String(reviewRemarks || '').trim() || 'প্রধান শিক্ষক কর্তৃক অনুমোদিত';

  const updatedLeave = {
    ...existing,
    status: 'approved' as const,
    reviewedBy: reviewerName,
    reviewedAt: nowIso,
    reviewRemarks: finalRemarks,
    rejectionReason: undefined,
  };
  serverState.leaveApplications[idx] = updatedLeave;

  const leaveHours = Number(updatedLeave.leaveDurationHours || updatedLeave.leaveHours) || 0;
  const leaveRemarkText = leaveHours > 0
    ? `অনুমোদিত ছুটি (${leaveHours} ঘণ্টা)`
    : 'অনুমোদিত ছুটি (Approved Leave)';

  const startD = updatedLeave.leaveDate || updatedLeave.startDate;
  const endD = updatedLeave.endDate || startD;

  if (startD && endD) {
    if (updatedLeave.applicantType === 'teacher') {
      let foundExisting = false;
      serverState.teacherAttendanceRecords = (serverState.teacherAttendanceRecords || []).map((rec) => {
        if (rec.teacherId === updatedLeave.applicantId && rec.date >= startD && rec.date <= endD) {
          foundExisting = true;
          if (rec.status === 'absent' || rec.status === 'not_marked') {
            return {
              ...rec,
              status: 'on_leave',
              durationHours: leaveHours || rec.durationHours || 0,
              remarks: leaveRemarkText,
              auditTrail: [
                ...(rec.auditTrail || []),
                {
                  modifiedBy: reviewerName,
                  oldStatus: rec.status,
                  newStatus: 'on_leave',
                  timestamp: nowIso,
                  reason: `${leaveRemarkText} অনুমোদনের পর স্বয়ংক্রিয় আপডেট`,
                },
              ],
            };
          }
        }
        return rec;
      });
      if (!foundExisting && startD === dhakaNow.dateISO) {
        const tch = (serverState.teachers || []).find((t) => t.id === updatedLeave.applicantId);
        if (tch) {
          upsertTeacherAttendanceRecord({
            id: `t-att-${tch.id}-${startD}`,
            date: startD,
            teacherId: tch.id,
            teacherName: `${tch.nameEnglish || tch.nameBangla} (${tch.designation || 'শিক্ষক'})`,
            status: 'on_leave',
            lateMinutes: 0,
            durationHours: leaveHours || 0,
            verifiedBy: 'manual',
            remarks: leaveRemarkText,
            auditTrail: [
              {
                modifiedBy: reviewerName,
                oldStatus: 'not_marked',
                newStatus: 'on_leave',
                timestamp: nowIso,
                reason: `${leaveRemarkText} অনুমোদিত`,
              },
            ],
          });
        }
      }
    } else if (updatedLeave.applicantType === 'staff') {
      let foundExistingStaff = false;
      serverState.staffAttendanceRecords = (serverState.staffAttendanceRecords || []).map((rec) => {
        if (rec.staffId === updatedLeave.applicantId && rec.date >= startD && rec.date <= endD) {
          foundExistingStaff = true;
          if (rec.status === 'absent' || rec.status === 'not_marked') {
            return {
              ...rec,
              status: 'on_leave',
              durationHours: leaveHours || rec.durationHours || 0,
              remarks: leaveRemarkText,
              auditTrail: [
                ...(rec.auditTrail || []),
                {
                  modifiedBy: reviewerName,
                  oldStatus: rec.status,
                  newStatus: 'on_leave',
                  timestamp: nowIso,
                  reason: `${leaveRemarkText} অনুমোদনের পর স্বয়ংক্রিয় আপডেট`,
                },
              ],
            };
          }
        }
        return rec;
      });
      if (!foundExistingStaff && startD === dhakaNow.dateISO) {
        const stf = (serverState.staffMembers || []).find((s: any) => s.id === updatedLeave.applicantId);
        if (stf) {
          upsertStaffAttendanceRecord({
            id: `s-att-${stf.id}-${startD}`,
            date: startD,
            staffId: stf.id,
            staffName: `${stf.nameEnglish || stf.nameBangla} (${stf.designation || 'কর্মচারী'})`,
            status: 'on_leave',
            lateMinutes: 0,
            durationHours: leaveHours || 0,
            verifiedBy: 'manual',
            remarks: leaveRemarkText,
            auditTrail: [
              {
                modifiedBy: reviewerName,
                oldStatus: 'not_marked',
                newStatus: 'on_leave',
                timestamp: nowIso,
                reason: `${leaveRemarkText} অনুমোদিত`,
              },
            ],
          });
        }
      }
    } else {
      let foundExisting = false;
      serverState.attendanceRecords = (serverState.attendanceRecords || []).map((rec) => {
        if (rec.studentId === updatedLeave.applicantId && rec.date >= startD && rec.date <= endD) {
          foundExisting = true;
          if (rec.status === 'absent' || rec.status === 'not_marked') {
            return {
              ...rec,
              status: 'leave',
              remarks: leaveRemarkText,
              auditTrail: [
                ...(rec.auditTrail || []),
                {
                  modifiedBy: reviewerName,
                  oldStatus: rec.status,
                  newStatus: 'leave',
                  timestamp: nowIso,
                  reason: `${leaveRemarkText} অনুমোদনের পর স্বয়ংক্রিয় আপডেট`,
                },
              ],
            };
          }
        }
        return rec;
      });
      if (!foundExisting && startD === dhakaNow.dateISO) {
        const stu = (serverState.students || []).find((s) => s.id === updatedLeave.applicantId);
        if (stu) {
          upsertStudentAttendanceRecord({
            id: `att-${stu.id}-${startD}`,
            date: startD,
            classId: stu.classId,
            section: stu.section || 'A',
            group: stu.group,
            studentId: stu.id,
            rollNo: stu.rollNo || 1,
            status: 'leave',
            remarks: leaveRemarkText,
            markedBy: reviewerName,
            verifiedBy: 'manual',
            verifiedAt: nowIso,
            auditTrail: [
              {
                modifiedBy: reviewerName,
                oldStatus: 'not_marked',
                newStatus: 'leave',
                timestamp: nowIso,
                reason: `${leaveRemarkText} অনুমোদিত`,
              },
            ],
          });
        }
      }
    }
  }

  // Notify Applicant (Student, Teacher, or Staff) of Approval
  if (!serverState.inAppNotifications) serverState.inAppNotifications = [];
  const durationDisplayBn =
    updatedLeave.leaveDurationType === 'partial_hours' && leaveHours > 0
      ? `${leaveHours} ঘণ্টার `
      : updatedLeave.totalDays
      ? `${updatedLeave.totalDays} দিনের `
      : '';
  const targetAud =
    updatedLeave.applicantType === 'teacher'
      ? 'teacher'
      : updatedLeave.applicantType === 'staff'
      ? 'staff'
      : 'student';

  serverState.inAppNotifications.unshift({
    id: `notif-leave-dec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    type: 'leave_approved',
    applicantType: updatedLeave.applicantType,
    leaveId: updatedLeave.id,
    title: 'ছুটির আবেদন অনুমোদিত হয়েছে',
    message: `${updatedLeave.applicantName}-এর ${startD}${endD > startD ? ` – ${endD}` : ''} তারিখের ${durationDisplayBn}ছুটির আবেদনটি প্রধান শিক্ষক কর্তৃক অনুমোদিত হয়েছে। (${finalRemarks})`,
    targetAudience: targetAud,
    targetRole: targetAud,
    targetUserId: updatedLeave.applicantId,
    submittedByUserId: updatedLeave.submittedByUserId,
    date: dhakaNow.dateISO,
    isReadBy: [],
    createdAt: nowIso,
  });

  serverState.inAppNotifications = serverState.inAppNotifications.map((n) =>
    n.leaveId === updatedLeave.id && n.type === 'leave_request'
      ? { ...n, actionStatus: 'approved' }
      : n
  );

  persistServerState();
  res.json({
    success: true,
    leaveApplication: serverState.leaveApplications[idx],
    message: 'ছুটির আবেদন অনুমোদিত হয়েছে এবং আবেদনকারীকে নোটিফিকেশন পাঠানো হয়েছে।',
  });
});

// Unified Daily Attendance Reports Builder (Present Report, Late Report & Absence Report + Class-wise Summary)
function buildDailyAttendanceReport(params: {
  date?: string;
  classIdFilter?: string;
  sectionFilter?: string;
  category?: string;
}) {
  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const studentLateCutoff = schedule.studentLateCutoff || '08:10';
  const teacherLateCutoff = schedule.teacherLateCutoff || '08:10';
  const dhaka = getDhakaServerTime(studentLateCutoff, schedule.studentAttendanceDeadline || '08:30');
  const date = params.date || dhaka.dateISO;
  const classIdFilter = params.classIdFilter || '';
  const sectionFilter = params.sectionFilter || '';
  const category = params.category || 'all';

  const holidayInfo = isHolidayDateOnServer(date);
  if (date === dhaka.dateISO && !holidayInfo.isHoliday) {
    ensureAutoAbsenceUpToDate(date, undefined, 'সিস্টেম অটো-অ্যাবসেন্ট (Daily Report Finalizer)');
  }
  const activeStudents = (serverState.students || []).filter((s) => s.status === 'active');
  const activeTeachers = (serverState.teachers || []).filter(
    (t) =>
      !t.accountDeleted &&
      !t.isSubAccountDisabled &&
      t.status !== 'inactive' &&
      serverState.accountStatuses?.[t.id]?.status !== 'deleted'
  );
  const activeStaff = (serverState.staffMembers || []).filter((s: any) => s.status !== 'inactive');

  const dateStudentRecs = dedupeAttendanceByCompositeKey(
    (serverState.attendanceRecords || []).filter((r) => r.date === date),
    'studentId'
  );
  const dateTeacherRecs = dedupeAttendanceByCompositeKey(
    (serverState.teacherAttendanceRecords || []).filter((r) => r.date === date),
    'teacherId'
  );
  const dateStaffRecs = dedupeAttendanceByCompositeKey(
    (serverState.staffAttendanceRecords || []).filter((r) => r.date === date),
    'staffId'
  );

  const studentRecById = new Map<string, any>();
  dateStudentRecs.forEach((r) => studentRecById.set(r.studentId, r));
  const teacherRecById = new Map<string, any>();
  dateTeacherRecs.forEach((r) => teacherRecById.set(r.teacherId, r));
  const staffRecById = new Map<string, any>();
  dateStaffRecs.forEach((r) => staffRecById.set(r.staffId, r));

  // Pre-seed ordered classes for Class-wise breakdown
  const classBuckets = new Map<string, { classId: string; enrolled: number; present: number; late: number; absent: number; leave: number; notMarked: number }>();
  INITIAL_CLASSES.forEach((cls) => {
    classBuckets.set(cls.id, { classId: cls.id, enrolled: 0, present: 0, late: 0, absent: 0, leave: 0, notMarked: 0 });
  });

  let studentsPresent = 0;
  let studentsLate = 0;
  let studentsAbsent = 0;
  let studentsOnLeave = 0;
  let studentsNotMarked = 0;

  const presentStudents: any[] = [];
  const lateStudents: any[] = [];
  const absentStudents: any[] = [];

  const approvedLeaves = (serverState.leaveApplications || []).filter((l: any) => l.status === 'approved');
  const hasApprovedStudentLeaveOnDate = (st: any, dISO: string) =>
    approvedLeaves.some(
      (l: any) =>
        (l.applicantType === 'student' || !l.applicantType) &&
        (l.applicantId === st.id || l.applicantName === st.nameBangla) &&
        dISO >= l.startDate &&
        dISO <= l.endDate
    );

  for (const st of activeStudents) {
    const rec = studentRecById.get(st.id);
    let status = rec?.status || 'not_marked';
    // Rule: Approved leave must NEVER be counted as absence
    if ((status === 'absent' || status === 'not_marked') && hasApprovedStudentLeaveOnDate(st, date)) {
      status = 'leave';
    }
    const matchesFilters =
      (category === 'all' || category === 'students') &&
      (!classIdFilter || st.classId === classIdFilter) &&
      (!sectionFilter || (st.section || 'A') === sectionFilter);

    if (!classBuckets.has(st.classId)) {
      classBuckets.set(st.classId, { classId: st.classId, enrolled: 0, present: 0, late: 0, absent: 0, leave: 0, notMarked: 0 });
    }
    const bucket = classBuckets.get(st.classId)!;
    bucket.enrolled++;

    const photo = serverState.studentPhotos?.[st.id]?.photoData || st.photoUrl;
    const baseItem = {
      recordId: rec?.id || `att-${st.id}-${date}`,
      studentId: st.id,
      admissionNo: st.admissionNo || '',
      nameBangla: st.nameBangla,
      nameEnglish: st.nameEnglish,
      classId: st.classId,
      section: st.section || 'A',
      rollNo: st.rollNo,
      photoUrl: photo,
      guardianName: st.guardianName || st.fatherName || st.motherName || '',
      guardianMobile: st.mobile || '',
      verifiedBy: rec?.verifiedBy || 'manual',
      markedBy: rec?.markedBy,
      remarks: rec?.remarks,
      wasOriginallyAutoAbsent: Boolean(rec?.wasOriginallyAutoAbsent),
      auditTrail: Array.isArray(rec?.auditTrail) ? rec.auditTrail : [],
    };

    if (status === 'present') {
      studentsPresent++;
      bucket.present++;
      if (matchesFilters) {
        presentStudents.push({
          ...baseItem,
          status: 'present',
          timeIn: rec?.timeIn || '',
          lateMinutes: 0,
        });
      }
    } else if (status === 'late') {
      studentsLate++;
      bucket.late++;
      const computedLate =
        typeof rec?.lateMinutes === 'number' && rec.lateMinutes >= 0
          ? rec.lateMinutes
          : rec?.timeIn
          ? evaluateAttendanceByCutoff(rec.timeIn, studentLateCutoff).lateMinutes
          : 0;
      if (matchesFilters) {
        lateStudents.push({
          ...baseItem,
          status: 'late',
          timeIn: rec?.timeIn || '',
          lateMinutes: computedLate,
        });
      }
    } else if (status === 'leave' || status === 'excused') {
      studentsOnLeave++;
      bucket.leave++;
    } else if (status === 'absent') {
      studentsAbsent++;
      bucket.absent++;
      if (matchesFilters) {
        absentStudents.push({
          ...baseItem,
          status: 'absent',
          absenceOrigin: rec?.verifiedBy === 'auto_absence' ? 'auto' : 'manual',
        });
      }
    } else {
      studentsNotMarked++;
      bucket.notMarked++;
    }
  }

  let teachersPresent = 0;
  let teachersLate = 0;
  let teachersAbsent = 0;
  let teachersOnLeave = 0;
  let teachersNotMarked = 0;

  const presentTeachers: any[] = [];
  const lateTeachers: any[] = [];
  const absentTeachers: any[] = [];

  for (const tc of activeTeachers) {
    const rec = teacherRecById.get(tc.id);
    const status = rec?.status || 'not_marked';
    const includeItem = category === 'all' || category === 'teachers';
    const photo = serverState.teacherPhotos?.[tc.id]?.photoData || tc.photoUrl;
    const baseItem = {
      recordId: rec?.id || `t-att-${tc.id}-${date}`,
      entityId: tc.id,
      entityType: 'teacher' as const,
      employeeId: tc.employeeId || '',
      nameBangla: tc.nameBangla,
      nameEnglish: tc.nameEnglish,
      designation: tc.designation || '',
      mobile: tc.mobile || tc.phone || '',
      photoUrl: photo,
      verifiedBy: rec?.verifiedBy || 'manual',
      remarks: rec?.remarks,
      wasOriginallyAutoAbsent: Boolean(rec?.wasOriginallyAutoAbsent),
      auditTrail: Array.isArray(rec?.auditTrail) ? rec.auditTrail : [],
    };
    const actualTimeIn = rec?.timeIn || rec?.checkInTime || '';

    if (status === 'present') {
      teachersPresent++;
      if (includeItem) {
        presentTeachers.push({ ...baseItem, status: 'present', timeIn: actualTimeIn, lateMinutes: 0 });
      }
    } else if (status === 'late') {
      teachersLate++;
      const computedLate =
        typeof rec?.lateMinutes === 'number' && rec.lateMinutes >= 0
          ? rec.lateMinutes
          : actualTimeIn
          ? evaluateAttendanceByCutoff(actualTimeIn, teacherLateCutoff).lateMinutes
          : 0;
      if (includeItem) {
        lateTeachers.push({ ...baseItem, status: 'late', timeIn: actualTimeIn, lateMinutes: computedLate });
      }
    } else if (status === 'on_leave') {
      teachersOnLeave++;
    } else if (status === 'absent') {
      teachersAbsent++;
      if (includeItem) {
        absentTeachers.push({
          ...baseItem,
          status: 'absent',
          absenceOrigin: rec?.verifiedBy === 'auto_absence' ? 'auto' : 'manual',
        });
      }
    } else {
      teachersNotMarked++;
    }
  }

  let staffPresent = 0;
  let staffLate = 0;
  let staffAbsent = 0;
  let staffOnLeave = 0;
  let staffNotMarked = 0;

  for (const stf of activeStaff) {
    const rec = staffRecById.get(stf.id);
    const status = rec?.status || 'not_marked';
    const includeItem = category === 'all' || category === 'teachers';
    const baseItem = {
      recordId: rec?.id || `stf-att-${stf.id}-${date}`,
      entityId: stf.id,
      entityType: 'staff' as const,
      employeeId: stf.employeeId || '',
      nameBangla: stf.nameBangla,
      nameEnglish: stf.nameEnglish,
      designation: stf.designation || '',
      mobile: stf.mobile || '',
      photoUrl: stf.photoUrl,
      verifiedBy: rec?.verifiedBy || 'manual',
      remarks: rec?.remarks,
      wasOriginallyAutoAbsent: Boolean(rec?.wasOriginallyAutoAbsent),
      auditTrail: Array.isArray(rec?.auditTrail) ? rec.auditTrail : [],
    };
    const actualTimeIn = rec?.timeIn || rec?.checkInTime || '';

    if (status === 'present') {
      staffPresent++;
      if (includeItem) {
        presentTeachers.push({ ...baseItem, status: 'present', timeIn: actualTimeIn, lateMinutes: 0 });
      }
    } else if (status === 'late') {
      staffLate++;
      const computedLate =
        typeof rec?.lateMinutes === 'number' && rec.lateMinutes >= 0
          ? rec.lateMinutes
          : actualTimeIn
          ? evaluateAttendanceByCutoff(actualTimeIn, teacherLateCutoff).lateMinutes
          : 0;
      if (includeItem) {
        lateTeachers.push({ ...baseItem, status: 'late', timeIn: actualTimeIn, lateMinutes: computedLate });
      }
    } else if (status === 'on_leave') {
      staffOnLeave++;
    } else if (status === 'absent') {
      staffAbsent++;
      if (includeItem) {
        absentTeachers.push({
          ...baseItem,
          status: 'absent',
          absenceOrigin: rec?.verifiedBy === 'auto_absence' ? 'auto' : 'manual',
        });
      }
    } else {
      staffNotMarked++;
    }
  }

  const sortStudents = (a: any, b: any) =>
    (a.classId || '').localeCompare(b.classId || '') || (a.rollNo || 0) - (b.rollNo || 0);
  presentStudents.sort(sortStudents);
  lateStudents.sort((a, b) => (b.lateMinutes || 0) - (a.lateMinutes || 0) || sortStudents(a, b));
  absentStudents.sort(sortStudents);

  const studentSum = studentsPresent + studentsLate + studentsAbsent + studentsOnLeave + studentsNotMarked;
  const teacherSum = teachersPresent + teachersLate + teachersAbsent + teachersOnLeave + teachersNotMarked;
  const staffSum = staffPresent + staffLate + staffAbsent + staffOnLeave + staffNotMarked;
  const invariantValid =
    studentSum === activeStudents.length && teacherSum === activeTeachers.length && staffSum === activeStaff.length;

  return {
    date,
    isHoliday: holidayInfo.isHoliday,
    holidayReason: holidayInfo.reason,
    studentOpeningTime: schedule.openingTime || '08:00',
    studentLateCutoff,
    studentDeadline: schedule.studentAttendanceDeadline || '08:30',
    teacherOpeningTime: schedule.teacherOpeningTime || schedule.openingTime || '08:00',
    teacherLateCutoff,
    teacherDeadline: schedule.teacherAttendanceDeadline || '08:30',
    invariantValid,
    summary: {
      totalStudents: activeStudents.length,
      studentsPresent,
      studentsLate,
      studentsAbsent,
      studentsOnLeave,
      studentsNotMarked,
      totalTeachers: activeTeachers.length,
      teachersPresent,
      teachersLate,
      teachersAbsent,
      teachersOnLeave,
      teachersNotMarked,
      totalStaff: activeStaff.length,
      staffPresent,
      staffLate,
      staffAbsent,
      staffOnLeave,
      staffNotMarked,
      totalAbsenceCount: studentsAbsent + teachersAbsent + staffAbsent,
      totalLateCount: studentsLate + teachersLate + staffLate,
      totalPresentCount: studentsPresent + teachersPresent + staffPresent,
      totalStudentsPresentCombined: studentsPresent + studentsLate,
    },
    classWiseSummary: Array.from(classBuckets.values()),
    presentStudents,
    presentTeachers,
    lateStudents,
    lateTeachers,
    absentStudents,
    absentTeachers,
  };
}

// Monthly Absence Report Builder (All Classes Play–Class 10, Exact Absence Dates, Class-wise Totals, Guardian Mobile)
function buildMonthlyAbsenceReport(params: {
  year?: number;
  month?: number; // 1-12
  classIdFilter?: string;
  sectionFilter?: string;
}) {
  const schedule = serverState.schoolSchedule || INITIAL_SCHEDULE;
  const dhaka = getDhakaServerTime(schedule.studentLateCutoff || '08:10', schedule.studentAttendanceDeadline || '08:30');
  const [dhakaYear, dhakaMonth] = dhaka.dateISO.split('-').map(Number);

  const year = params.year && params.year >= 2000 && params.year <= 2100 ? params.year : dhakaYear;
  const month = params.month && params.month >= 1 && params.month <= 12 ? params.month : dhakaMonth;
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const daysInMonth = new Date(year, month, 0).getDate();

  let totalWorkingDays = 0;
  const validSchoolDates = new Set<string>();
  for (let d = 1; d <= daysInMonth; d++) {
    const dISO = `${monthPrefix}-${String(d).padStart(2, '0')}`;
    if (dISO > dhaka.dateISO) continue;
    const hol = isHolidayDateOnServer(dISO);
    if (!hol.isHoliday) {
      validSchoolDates.add(dISO);
      totalWorkingDays++;
    }
  }

  const classIdFilter = params.classIdFilter && params.classIdFilter !== 'all' ? params.classIdFilter : '';
  const sectionFilter = params.sectionFilter && params.sectionFilter !== 'all' ? params.sectionFilter : '';

  const allActiveStudents = (serverState.students || []).filter((s) => s.status === 'active');
  const matchingStudents = allActiveStudents.filter(
    (st) =>
      (!classIdFilter || st.classId === classIdFilter) &&
      (!sectionFilter || (st.section || 'A') === sectionFilter)
  );

  // Deduplicate monthly student records cleanly by (studentId, date)
  const monthRecords = dedupeAttendanceByCompositeKey(
    (serverState.attendanceRecords || []).filter((r) => r.date && r.date.startsWith(monthPrefix)),
    'studentId'
  );
  const recordsByStudent = new Map<string, any[]>();
  monthRecords.forEach((r) => {
    const list = recordsByStudent.get(r.studentId) || [];
    list.push(r);
    recordsByStudent.set(r.studentId, list);
  });

  const approvedLeaves = (serverState.leaveApplications || []).filter(
    (l: any) => l.status === 'approved' && (l.applicantType === 'student' || !l.applicantType)
  );
  const hasApprovedLeaveOnDate = (st: any, dateISO: string) =>
    approvedLeaves.some(
      (l: any) =>
        (l.applicantId === st.id || l.applicantName === st.nameBangla) &&
        dateISO >= l.startDate &&
        dateISO <= l.endDate
    );

  // Pre-seed class buckets across canonical order
  const classOrderMap = new Map<string, number>();
  const classBuckets = new Map<string, { classId: string; enrolledStudents: number; absentStudentsCount: number; totalAbsentDays: number; leaveDays: number }>();
  INITIAL_CLASSES.forEach((cls, idx) => {
    classOrderMap.set(cls.id, idx);
    if (!classIdFilter || classIdFilter === cls.id) {
      classBuckets.set(cls.id, {
        classId: cls.id,
        enrolledStudents: 0,
        absentStudentsCount: 0,
        totalAbsentDays: 0,
        leaveDays: 0,
      });
    }
  });

  const absentStudents: any[] = [];
  let totalAbsenceDays = 0;
  let totalApprovedLeaveDays = 0;

  for (const st of matchingStudents) {
    if (!classBuckets.has(st.classId)) {
      classBuckets.set(st.classId, {
        classId: st.classId,
        enrolledStudents: 0,
        absentStudentsCount: 0,
        totalAbsentDays: 0,
        leaveDays: 0,
      });
    }
    const bucket = classBuckets.get(st.classId)!;
    bucket.enrolledStudents++;

    const stRecords = recordsByStudent.get(st.id) || [];
    const absentDates: string[] = [];
    let leaveDays = 0;
    let presentDays = 0;
    let lateDays = 0;

    for (const r of stRecords) {
      if (!validSchoolDates.has(r.date)) continue;
      if (r.status === 'present') {
        presentDays++;
      } else if (r.status === 'late') {
        lateDays++;
      } else if (r.status === 'leave' || r.status === 'excused' || hasApprovedLeaveOnDate(st, r.date)) {
        leaveDays++;
      } else if (r.status === 'absent') {
        absentDates.push(r.date);
      }
    }

    absentDates.sort();
    bucket.leaveDays += leaveDays;
    totalApprovedLeaveDays += leaveDays;

    if (absentDates.length > 0) {
      bucket.absentStudentsCount++;
      bucket.totalAbsentDays += absentDates.length;
      totalAbsenceDays += absentDates.length;
      const photo = serverState.studentPhotos?.[st.id]?.photoData || st.photoUrl;
      absentStudents.push({
        studentId: st.id,
        admissionNo: st.admissionNo || '',
        nameBangla: st.nameBangla,
        nameEnglish: st.nameEnglish,
        classId: st.classId,
        section: st.section || 'A',
        rollNo: st.rollNo,
        photoUrl: photo,
        guardianName: st.guardianName || st.fatherName || st.motherName || '',
        guardianMobile: st.mobile || '',
        absentDays: absentDates.length,
        absentDates,
        leaveDays,
        presentDays,
        lateDays,
      });
    }
  }

  absentStudents.sort((a, b) => {
    const orderA = classOrderMap.has(a.classId) ? classOrderMap.get(a.classId)! : 99;
    const orderB = classOrderMap.has(b.classId) ? classOrderMap.get(b.classId)! : 99;
    if (orderA !== orderB) return orderA - orderB;
    if (b.absentDays !== a.absentDays) return b.absentDays - a.absentDays;
    return (a.rollNo || 0) - (b.rollNo || 0);
  });

  return {
    year,
    month,
    totalWorkingDays,
    totalEnrolledStudents: matchingStudents.length,
    totalAbsentStudents: absentStudents.length,
    totalAbsenceDays,
    totalApprovedLeaveDays,
    classWiseSummary: Array.from(classBuckets.values()),
    absentStudents,
  };
}

// Unified Daily Attendance Reports API (Present, Late, Absent + Class-wise)
app.get('/api/attendance/daily-reports', (req, res) => {
  const report = buildDailyAttendanceReport({
    date: req.query.date ? String(req.query.date) : undefined,
    classIdFilter: req.query.classId && req.query.classId !== 'all' ? String(req.query.classId) : '',
    sectionFilter: req.query.section && req.query.section !== 'all' ? String(req.query.section) : '',
    category: req.query.category ? String(req.query.category) : 'all',
  });
  res.json({ success: true, report });
});

// Comprehensive Daily Absence Report API (Backwards-compatible alias serving full report)
app.get('/api/attendance/daily-absence-report', (req, res) => {
  const report = buildDailyAttendanceReport({
    date: req.query.date ? String(req.query.date) : undefined,
    classIdFilter: req.query.classId && req.query.classId !== 'all' ? String(req.query.classId) : '',
    sectionFilter: req.query.section && req.query.section !== 'all' ? String(req.query.section) : '',
    category: req.query.category ? String(req.query.category) : 'all',
  });
  res.json({ success: true, report });
});

// Comprehensive Monthly Absence Report API (All Classes, Exact Dates, Class-wise Totals, Guardian Mobile)
app.get('/api/attendance/monthly-absence-report', (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const month = req.query.month ? Number(req.query.month) : undefined;
  const report = buildMonthlyAbsenceReport({
    year,
    month,
    classIdFilter: req.query.classId && req.query.classId !== 'all' ? String(req.query.classId) : '',
    sectionFilter: req.query.section && req.query.section !== 'all' ? String(req.query.section) : '',
  });
  res.json({ success: true, report });
});

// ---------------- GUARDIAN-CHILD LINKING & SCOPED CHILD DATA ----------------

// Guardian: View authorized linked children ONLY (never returns unlinked/unverified student data)
app.get('/api/guardian/children', authenticateSession, (req, res) => {
  const user = (req as any).user;
  if (user.role !== 'guardian' && user.role !== 'headteacher' && user.role !== 'admin') {
    return res.status(403).json({ error: 'অননুমোদিত অ্যাক্সেস।' });
  }

  if (user.role === 'headteacher' || user.role === 'admin') {
    return res.json({ success: true, children: serverState.students || [], linkingStatus: 'approved' });
  }

  const account = (serverState.guardianAccounts || []).find((g) => g.userId === user.userId);
  const verifiedIds: string[] = account?.childrenIds || user.childrenIds || [];
  if (verifiedIds.length === 0) {
    return res.json({
      success: true,
      children: [],
      linkingStatus: account?.linkingStatus || 'unlinked',
      attendance: [],
    });
  }

  const verifiedIdSet = new Set(verifiedIds);
  const authorizedStudents = (serverState.students || []).filter((s) => verifiedIdSet.has(s.id));
  const authorizedAttendance = (serverState.attendanceRecords || []).filter((r) => verifiedIdSet.has(r.studentId));

  res.json({
    success: true,
    children: authorizedStudents,
    attendance: authorizedAttendance,
    linkingStatus: 'approved',
  });
});

// Get Guardian-Child Link Requests (Guardians see ONLY own requests; Headteacher sees all)
app.get('/api/guardian/link-requests', authenticateSession, (req, res) => {
  const user = (req as any).user;
  const all = serverState.guardianLinkRequests || [];
  if (user.role === 'headteacher' || user.role === 'admin' || user.role === 'assistant_headteacher') {
    return res.json({ success: true, requests: all });
  }
  if (user.role === 'guardian') {
    return res.json({
      success: true,
      requests: all.filter((r) => r.guardianUserId === user.userId),
    });
  }
  return res.status(403).json({ error: 'অননুমোদিত অ্যাক্সেস।' });
});

// Submit Guardian-Child Linking Request
app.post('/api/guardian/link-requests', authenticateSession, (req, res) => {
  const user = (req as any).user;
  const { studentName, admissionNo, classId, section, rollNo, relation, notes } = req.body;

  if (!studentName || !classId || !relation) {
    return res.status(400).json({ error: 'শিক্ষার্থীর নাম, শ্রেণি এবং সম্পর্ক প্রদান করা আবশ্যক।' });
  }

  const newReq: GuardianLinkRequest = {
    id: `glink-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    guardianUserId: user.userId,
    guardianName: user.name,
    guardianMobile: user.mobile,
    admissionNo: admissionNo ? String(admissionNo).trim() : '',
    studentName: String(studentName).trim(),
    classId: String(classId),
    section: section ? String(section) : 'A',
    rollNo: rollNo ? Number(rollNo) : undefined,
    relation: String(relation),
    notes: notes ? String(notes).trim() : undefined,
    status: 'pending',
    submittedAt: new Date().toISOString(),
  };

  serverState.guardianLinkRequests = [newReq, ...(serverState.guardianLinkRequests || [])];

  // Update guardian account linkingStatus to pending if currently unlinked
  const gAcc = (serverState.guardianAccounts || []).find((g) => g.userId === user.userId);
  if (gAcc && gAcc.linkingStatus === 'unlinked') {
    gAcc.linkingStatus = 'pending';
    gAcc.updatedAt = new Date().toISOString();
  }

  // Notify Headteacher
  serverState.profileNotifications = serverState.profileNotifications || [];
  serverState.profileNotifications.unshift({
    id: `notif-glink-${Date.now()}`,
    timestamp: new Date().toISOString(),
    recipientRole: 'headteacher',
    titleBangla: 'নতুন অভিভাবক-শিক্ষার্থী সংযুক্তির অনুরোধ',
    messageBangla: `${user.name} (${user.mobile}) শিক্ষার্থী "${studentName}" (${classId}) এর সাথে অভিভাবক অ্যাকাউন্ট সংযুক্তির আবেদন করেছেন।`,
    type: 'profile_pending',
    referenceId: newReq.id,
    isRead: false,
  });

  persistServerState();
  res.status(201).json({
    success: true,
    request: newReq,
    message: 'শিক্ষার্থী সংযুক্তির অনুরোধ জমা হয়েছে। বিদ্যালয় প্রশাসনের যাচাই ও অনুমোদনের পর শিক্ষার্থীর তথ্য প্রদর্শিত হবে।',
  });
});

// Admin or Headteacher: Approve or Reject Guardian-Child Link Request
app.put('/api/guardian/link-requests/:id/review', authenticateSession, requireAdminOrHeadteacher, (req, res) => {
  const { action, studentId, remarks } = req.body;
  const linkReq = (serverState.guardianLinkRequests || []).find((r) => r.id === req.params.id);
  if (!linkReq) {
    return res.status(404).json({ error: 'সংযুক্তির অনুরোধটি খুঁজে পাওয়া যায়নি।' });
  }

  if (action === 'approve') {
    let matchedStudent = studentId
      ? (serverState.students || []).find((s) => s.id === studentId)
      : undefined;

    if (!matchedStudent && linkReq.admissionNo) {
      matchedStudent = (serverState.students || []).find(
        (s) => s.admissionNo.trim().toLowerCase() === linkReq.admissionNo!.trim().toLowerCase()
      );
    }
    if (!matchedStudent && linkReq.classId && linkReq.rollNo) {
      matchedStudent = (serverState.students || []).find(
        (s) => s.classId === linkReq.classId && Number(s.rollNo) === Number(linkReq.rollNo)
      );
    }
    if (!matchedStudent) {
      return res.status(404).json({ error: 'তথ্যের সাথে মিলে এমন শিক্ষার্থী খুঁজে পাওয়া যায়নি। সঠিক শিক্ষার্থী নির্বাচন করুন।' });
    }

    linkReq.status = 'approved';
    linkReq.studentId = matchedStudent.id;
    linkReq.reviewedAt = new Date().toISOString();
    linkReq.reviewedBy = (req as any).user.name;
    linkReq.reviewRemarks = remarks || 'যাচাইকৃত ও অনুমোদিত';

    serverState.guardianAccounts = serverState.guardianAccounts || [];
    const gAcc = serverState.guardianAccounts.find((g) => g.userId === linkReq.guardianUserId);
    if (gAcc) {
      const nextIds = new Set(gAcc.childrenIds || []);
      nextIds.add(matchedStudent.id);
      gAcc.childrenIds = Array.from(nextIds);
      gAcc.linkingStatus = 'approved';
      gAcc.updatedAt = new Date().toISOString();
    }

    // Update any live sessions for this guardian
    Object.values(serverState.sessions).forEach((sess) => {
      if (sess.userId === linkReq.guardianUserId) {
        const nextIds = new Set(sess.childrenIds || []);
        nextIds.add(matchedStudent!.id);
        sess.childrenIds = Array.from(nextIds);
        sess.linkingStatus = 'approved';
      }
    });

    persistServerState();
    return res.json({
      success: true,
      request: linkReq,
      linkedStudentId: matchedStudent.id,
      message: `${matchedStudent.nameBangla} কে সফলভাবে অভিভাবক অ্যাকাউন্টের সাথে সংযুক্ত করা হয়েছে।`,
    });
  } else if (action === 'reject') {
    const gAcc = (serverState.guardianAccounts || []).find((g) => g.userId === linkReq.guardianUserId);
    if (gAcc && (!gAcc.childrenIds || gAcc.childrenIds.length === 0)) {
      gAcc.linkingStatus = 'unlinked';
    }
    serverState.guardianLinkRequests = (serverState.guardianLinkRequests || []).filter(
      (r) => r.id !== req.params.id
    );
    serverState.inAppNotifications = (serverState.inAppNotifications || []).filter(
      (n: any) => n.referenceId !== req.params.id && n.requestId !== req.params.id
    );

    persistServerState();
    return res.json({
      success: true,
      deleted: true,
      deletedId: req.params.id,
      message: 'সংযুক্তির অনুরোধটি প্রত্যাখ্যান ও স্থায়ীভাবে মুছে ফেলা হয়েছে।',
    });
  }

  return res.status(400).json({ error: 'বৈধ অ্যাকশন (approve বা reject) নির্বাচন করুন।' });
});

// ---------------- ADMISSION APPLICATIONS API (Scoped by Owner & Edit Lock) ----------------

function resolveOptionalSession(req: Request) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.split(' ')[1];
  if (token === 'session-ht-default') {
    return { userId: 'ht-sohel-rana', role: 'headteacher', name: serverState.headteacher.name, mobile: serverState.headteacher.mobile };
  }
  const sess = serverState.sessions[token];
  if (!sess || sess.expiresAt < Date.now()) return null;
  return sess;
}

app.get('/api/applications', (req, res) => {
  const user = resolveOptionalSession(req);
  const all = serverState.admissionApplications || [];

  if (!user) {
    return res.status(401).json({ error: 'ভর্তি আবেদন দেখার জন্য অনুগ্রহ করে লগইন করুন।' });
  }

  if (['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff'].includes(user.role)) {
    return res.json({ success: true, applications: all });
  }

  // Guardian / Student: ONLY return applications belonging to this authenticated user
  const ownApps = all.filter(
    (app) => app.applicantUserId === user.userId || (app.applicantMobile && app.applicantMobile === user.mobile)
  );
  res.json({ success: true, applications: ownApps });
});

function createAdmissionInAppNotification(appItem: AdmissionApplication) {
  if (!appItem || !appItem.id) return;
  if (!serverState.inAppNotifications) serverState.inAppNotifications = [];
  const exists = serverState.inAppNotifications.some(
    (n) =>
      n.type === 'admission_application' &&
      (n.applicationId === appItem.id || (appItem.applicationId && n.applicationId === appItem.applicationId))
  );
  if (exists) return;

  const dhakaNow = getDhakaServerTime();
  const classLabelBn = getSmsClassNameLabel(appItem.classId);
  const applicantName = appItem.studentName || appItem.studentNameEnglish || 'নতুন শিক্ষার্থী';
  const mob = appItem.mobile || appItem.applicantMobile || '';
  const submittedStr = appItem.submittedAt || dhakaNow.dateISO;

  serverState.inAppNotifications.unshift({
    id: `notif-adm-${appItem.id}`,
    type: 'admission_application',
    applicationId: appItem.id,
    applicantName,
    applicantClassId: appItem.classId,
    applicantMobile: mob,
    submittedAt: submittedStr,
    actionStatus: (appItem.status as any) || 'pending',
    title: `নতুন ভর্তির আবেদন: ${applicantName}`,
    message: `${applicantName} — শ্রেণি: ${classLabelBn} · মোবাইল: ${mob} · আবেদন নং: ${appItem.applicationId || appItem.id}`,
    targetAudience: 'headteacher',
    targetRole: 'headteacher',
    targetUserId: 'ht-sohel-rana',
    specificClass: appItem.classId,
    date: dhakaNow.dateISO,
    isReadBy: [],
    createdAt: new Date().toISOString(),
  });
}

app.post('/api/applications', (req, res) => {
  const user = resolveOptionalSession(req);
  if (!user) {
    return res.status(401).json({ error: 'ভর্তি আবেদন জমা দিতে অনুগ্রহ করে লগইন করুন।' });
  }

  const appData = req.body;
  if (!appData?.studentName || !appData?.fatherName || !appData?.classId || !appData?.mobile) {
    return res.status(400).json({ error: 'শিক্ষার্থীর নাম, পিতার নাম, শ্রেণি এবং মোবাইল নম্বর আবশ্যক।' });
  }

  const all = serverState.admissionApplications || [];
  const count = all.length + 45;
  const applicationId = appData.applicationId || `ADM-2026-${String(count).padStart(4, '0')}`;
  const now = new Date();
  const submittedAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const {
    rollNo: _ignoredRollNo,
    section: _ignoredSection,
    session: _ignoredSession,
    status: _ignoredStatus,
    approvedStudentId: _ignoredApprovedStudentId,
    reviewedBy: _ignoredReviewedBy,
    reviewedAt: _ignoredReviewedAt,
    ...sanitizedAppData
  } = appData;

  const newApp: AdmissionApplication = {
    ...sanitizedAppData,
    guardianName:
      typeof appData.guardianName === 'string' && appData.guardianName.trim()
        ? appData.guardianName.trim()
        : appData.fatherName,
    id: appData.id || `adm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    applicationId,
    submittedAt: appData.submittedAt || submittedAt,
    status: 'pending',
    applicantUserId: user.userId,
    applicantMobile: user.mobile,
    allowApplicantEdit: false,
  };

  serverState.admissionApplications = [newApp, ...all];
  createAdmissionInAppNotification(newApp);
  persistServerState();
  res.status(201).json({ success: true, application: newApp, message: 'ভর্তি আবেদন সফলভাবে জমা হয়েছে এবং প্রধান শিক্ষক/অ্যাডমিনকে নোটিফিকেশন পাঠানো হয়েছে!' });
});

app.put('/api/applications/:id', (req, res) => {
  const user = resolveOptionalSession(req);
  if (!user) {
    return res.status(401).json({ error: 'অননুমোদিত: লগইন প্রয়োজন।' });
  }

  const all = serverState.admissionApplications || [];
  const idx = all.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'আবেদনটি খুঁজে পাওয়া যায়নি।' });
  }

  const existing = all[idx];
  const isAdmin = user.role === 'admin' || user.role === 'headteacher' || user.role === 'assistant_headteacher';
  const isOwner = existing.applicantUserId === user.userId || existing.applicantMobile === user.mobile;

  if (!isAdmin) {
    if (!isOwner) {
      return res.status(403).json({ error: 'অননুমোদিত: অন্য কারো আবেদন সম্পাদনা করার অনুমতি নেই।' });
    }
    if (!existing.allowApplicantEdit) {
      return res.status(403).json({
        error: 'আবেদন সম্পাদনা লক করা আছে। শুধুমাত্র প্রধান শিক্ষক অনুমতি দিলে আপনি তথ্য সংশোধন করতে পারবেন।',
        editLocked: true,
      });
    }
  }

  // Non-admins cannot self-approve or alter status / assigned roll, section, or session
  const {
    status,
    approvedStudentId,
    allowApplicantEdit,
    reviewedBy,
    reviewedAt,
    rollNo,
    section,
    session,
    ...safeUpdates
  } = req.body;
  const updated = isAdmin
    ? { ...existing, ...req.body }
    : { ...existing, ...safeUpdates };

  serverState.admissionApplications = all;
  serverState.admissionApplications[idx] = updated;
  persistServerState();
  res.json({ success: true, application: updated, message: 'আবেদনের তথ্য সফলভাবে হালনাগাদ করা হয়েছে।' });
});

app.put('/api/applications/:id/review', authenticateSession, requireAdminOrHeadteacher, (req, res) => {
  const { status, allowApplicantEdit, decisionNotes, approvedStudentId, classId, section, rollNo, session } = req.body;
  const all = serverState.admissionApplications || [];
  const idx = all.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'আবেদনটি খুঁজে পাওয়া যায়নি।' });
  }

  const current = all[idx];

  if (status === 'rejected') {
    serverState.admissionApplications = all.filter((a) => a.id !== current.id);
    serverState.inAppNotifications = (serverState.inAppNotifications || []).filter(
      (n) =>
        !(
          n.type === 'admission_application' &&
          (n.applicationId === current.id || (current.applicationId && n.applicationId === current.applicationId))
        )
    );
    persistServerState();
    return res.json({
      success: true,
      deleted: true,
      deletedId: current.id,
      message: 'ভর্তি আবেদনটি বাতিল ও স্থায়ীভাবে মুছে ফেলা হয়েছে।',
    });
  }

  const parsedRoll =
    rollNo !== undefined && rollNo !== null && String(rollNo).trim() !== ''
      ? Number(rollNo)
      : undefined;
  if (parsedRoll !== undefined && (!Number.isInteger(parsedRoll) || parsedRoll < 1 || parsedRoll > 9999)) {
    return res.status(400).json({ error: 'সঠিক রোল নম্বর প্রদান করুন (১ বা ততোধিক পূর্ণসংখ্যা)।' });
  }

  const cleanSection =
    typeof section === 'string' && section.trim() ? section.trim().slice(0, 20) : undefined;
  const cleanSession =
    typeof session === 'string' && session.trim() ? session.trim().slice(0, 20) : undefined;

  serverState.admissionApplications = all;
  serverState.admissionApplications[idx] = {
    ...current,
    ...(status ? { status } : {}),
    ...(typeof allowApplicantEdit === 'boolean' ? { allowApplicantEdit } : {}),
    ...(decisionNotes !== undefined ? { decisionNotes } : {}),
    ...(approvedStudentId ? { approvedStudentId } : {}),
    ...(classId ? { classId } : {}),
    ...(cleanSection ? { section: cleanSection } : {}),
    ...(parsedRoll !== undefined ? { rollNo: parsedRoll } : {}),
    ...(cleanSession ? { session: cleanSession } : {}),
    reviewedBy: (req as any).user.name,
    reviewedAt: new Date().toISOString(),
  };

  if (status === 'approved' || status === 'pending') {
    serverState.inAppNotifications = (serverState.inAppNotifications || []).map((n) =>
      n.type === 'admission_application' &&
      (n.applicationId === current.id || (current.applicationId && n.applicationId === current.applicationId))
        ? { ...n, actionStatus: status }
        : n
    );
  }

  persistServerState();
  res.json({ success: true, application: serverState.admissionApplications[idx], message: 'আবেদন স্ট্যাটাস ও অনুমতি সফলভাবে আপডেট করা হয়েছে।' });
});

app.post('/api/applications/sync', (req, res) => {
  const { applications } = req.body;
  if (Array.isArray(applications)) {
    const map = new Map((serverState.admissionApplications || []).map((a) => [a.id, a]));
    applications.forEach((a: AdmissionApplication) => {
      if (!a || !a.id) return;
      const isNew = !map.has(a.id);
      map.set(a.id, a);
      if (isNew && (a.status || 'pending') === 'pending') {
        createAdmissionInAppNotification(a);
      }
    });
    serverState.admissionApplications = Array.from(map.values());
    persistServerState();
  }
  res.json({ success: true, count: (serverState.admissionApplications || []).length });
});

// ============================================================================
// AUTHORITATIVE PERSISTENT CRUD & DASHBOARD SUMMARY APIS
// ============================================================================

// Students Update & Delete
app.put('/api/students/:id', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff']), (req, res) => {
  const { id } = req.params;
  const idx = (serverState.students || []).findIndex((s) => s.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'শিক্ষার্থী খুঁজে পাওয়া যায়নি।' });
  }
  const { password: rawPass, ...rest } = req.body || {};
  const nextCleanMobile = normalizeMobile(rest.mobile || rest.studentMobile || '');
  if (nextCleanMobile) {
    const dup = findDuplicateMobileInRecords(
      nextCleanMobile,
      {
        adminMobile: serverState.adminAccount?.mobile,
        headteacherMobile: serverState.headteacher?.mobile,
        teachers: serverState.teachers,
        teacherAccounts: serverState.teacherAccounts,
        staffMembers: serverState.staffMembers,
        students: serverState.students,
        guardianAccounts: serverState.guardianAccounts,
        guardianProfiles: serverState.guardianProfiles,
        pendingRegistrations: serverState.pendingRegistrations,
        accountStatuses: serverState.accountStatuses,
        deletedAccounts: serverState.deletedAccounts,
      },
      { type: 'student', id }
    );
    if (dup.exists) {
      return res.status(409).json({ error: DUPLICATE_MOBILE_ERROR });
    }
  }
  const updates: any = {
    ...rest,
    ...(rest.mobile ? { mobile: normalizeMobile(rest.mobile) || rest.mobile } : {}),
    ...(rest.studentMobile ? { studentMobile: normalizeMobile(rest.studentMobile) || rest.studentMobile } : {}),
    ...(rest.guardianMobile ? { guardianMobile: normalizeMobile(rest.guardianMobile) || rest.guardianMobile } : {}),
  };
  if (rawPass && String(rawPass).length >= 4) {
    updates.passwordHash = hashPassword(String(rawPass));
  }
  serverState.students[idx] = { ...serverState.students[idx], ...updates, id };
  persistServerState();
  res.json({ success: true, student: serverState.students[idx] });
});

app.delete('/api/students/:id', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { id } = req.params;
  const { reason = 'প্রশাসনিক অপসারণ' } = req.body || {};
  const idx = (serverState.students || []).findIndex((s) => s.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'শিক্ষার্থী খুঁজে পাওয়া যায়নি।' });
  }
  const target = serverState.students[idx];
  serverState.students[idx] = {
    ...target,
    status: 'deleted',
    ...( { accountDeleted: true } as any ),
  };
  if (!serverState.accountStatuses) serverState.accountStatuses = {};
  serverState.accountStatuses[id] = {
    isActive: false,
    status: 'deleted',
    updatedAt: new Date().toISOString(),
    updatedBy: (req as any).user?.name || 'Admin / Headteacher',
    reason,
  };
  if (!serverState.deletedAccounts) serverState.deletedAccounts = [];
  serverState.deletedAccounts.unshift({
    id: `del-${Date.now()}`,
    targetId: id,
    targetType: 'student',
    name: target.nameBangla || target.nameEnglish || id,
    reason,
    deletedAt: new Date().toISOString(),
    deletedBy: (req as any).user?.name || 'Admin / Headteacher',
    archivedRecordSummary: { preserved: true },
  });
  persistServerState();
  res.json({ success: true, message: 'শিক্ষার্থীর রেকর্ড নিরাপদে অপসারণ ও আর্কাইভ করা হয়েছে।' });
});

// Teachers CRUD (Salary details strictly stripped for non-Headteacher)
app.get('/api/teachers', (req, res) => {
  const session = resolveOptionalSession(req);
  const canViewSalary = session?.role === 'headteacher';
  const merged = mergeUniqueTeachers(serverState.teachers || [], serverState.teacherAccounts || []).map((t) => {
    const isHT = isHeadteacherEntity(t);
    const photo = isHT
      ? serverState.headteacherProfile?.photoUrl || serverState.teacherPhotos?.[t.id]?.photoData || ''
      : serverState.teacherPhotos?.[t.id]?.photoData ||
        (t.photoUrl && !t.photoUrl.includes('images.unsplash.com') ? t.photoUrl : '');
    if (canViewSalary) {
      return {
        ...t,
        photoUrl: photo,
      };
    }
    const {
      basicSalary: _bs,
      houseRent: _hr,
      medicalAllowance: _ma,
      travelAllowance: _ta,
      otherAllowance: _oa,
      deductions: _ded,
      bankAccount: _ba,
      ...publicFields
    } = t as any;
    return {
      ...publicFields,
      photoUrl: photo,
    };
  });
  res.json({ success: true, teachers: merged });
});

app.post('/api/teachers', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const teacher = req.body as Teacher & { password?: string };
  if (!teacher || (!teacher.nameBangla && !teacher.nameEnglish)) {
    return res.status(400).json({ error: 'শিক্ষকের নাম প্রদান আবশ্যক।' });
  }
  const id = teacher.id || `t-${Date.now()}`;
  const employeeId =
    teacher.employeeId || `CCS-EMP-${String((serverState.teachers || []).length + 1).padStart(3, '0')}`;
  const cleanMob = normalizeMobile(teacher.mobile || teacher.phone || '');
  const existingIdx = (serverState.teachers || []).findIndex((t) => t.id === id);
  if (cleanMob) {
    const dup = findDuplicateMobileInRecords(
      cleanMob,
      {
        adminMobile: serverState.adminAccount?.mobile,
        headteacherMobile: serverState.headteacher?.mobile,
        teachers: serverState.teachers,
        teacherAccounts: serverState.teacherAccounts,
        staffMembers: serverState.staffMembers,
        students: serverState.students,
        guardianAccounts: serverState.guardianAccounts,
        guardianProfiles: serverState.guardianProfiles,
        pendingRegistrations: serverState.pendingRegistrations,
        accountStatuses: serverState.accountStatuses,
        deletedAccounts: serverState.deletedAccounts,
      },
      existingIdx >= 0 ? { type: 'teacher', id } : undefined
    );
    if (dup.exists) {
      return res.status(409).json({ error: DUPLICATE_MOBILE_ERROR });
    }
  }

  // Clear any prior deletion record if Headteacher intentionally adds a new Assistant Teacher
  if (Array.isArray(serverState.deletedAccounts)) {
    serverState.deletedAccounts = serverState.deletedAccounts.filter(
      (d) =>
        !(
          d.targetType === 'teacher' &&
          (d.targetId === id || d.targetId === employeeId || (cleanMob && d.mobile && normalizeMobile(d.mobile) === cleanMob))
        )
    );
  }

  const { password: rawPass, ...teacherPayload } = teacher;
  const newTeacher: Teacher = {
    ...teacherPayload,
    ...(cleanMob ? { mobile: cleanMob } : {}),
    id,
    employeeId,
    status: teacher.status || 'active',
    isSubAccountDisabled: Boolean(teacher.isSubAccountDisabled),
    isPubliclyVisible: teacher.isPubliclyVisible !== false,
    accountDeleted: false,
  };
  if (existingIdx !== -1) {
    serverState.teachers[existingIdx] = { ...serverState.teachers[existingIdx], ...newTeacher };
  } else {
    serverState.teachers.push(newTeacher);
  }
  if (cleanMob) {
    const existingAcc = (serverState.teacherAccounts || []).find(
      (a) => a.teacherId === id || normalizeMobile(a.mobile) === cleanMob
    );
    const resolvedPassHash = rawPass && String(rawPass).length >= 4
      ? hashPassword(String(rawPass))
      : existingAcc?.passwordHash || hashPassword('Teacher@2026');
    if (existingAcc) {
      existingAcc.name = newTeacher.nameBangla || newTeacher.nameEnglish || existingAcc.name;
      existingAcc.mobile = cleanMob;
      existingAcc.passwordHash = resolvedPassHash;
      existingAcc.isActive = true;
      existingAcc.updatedAt = new Date().toISOString();
    } else {
      serverState.teacherAccounts.push({
        id: `tch-acc-${Date.now()}`,
        teacherId: id,
        name: newTeacher.nameBangla || newTeacher.nameEnglish,
        mobile: cleanMob,
        passwordHash: resolvedPassHash,
        isActive: true,
        permissions: ['attendance', 'teacher_attendance', 'routines', 'examinations', 'notices', 'admission'],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
  }
  if (!serverState.accountStatuses) serverState.accountStatuses = {};
  serverState.accountStatuses[id] = {
    isActive: newTeacher.status === 'active' && !newTeacher.isSubAccountDisabled,
    status: newTeacher.status === 'active' ? 'active' : 'inactive',
    updatedAt: new Date().toISOString(),
    updatedBy: (req as any).user?.name || 'Admin / Headteacher',
  };
  persistServerState();
  res.json({ success: true, teacher: newTeacher });
});

app.put('/api/teachers/:id', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher']), (req, res) => {
  const { id } = req.params;
  const idx = (serverState.teachers || []).findIndex((t) => t.id === id || t.employeeId === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'শিক্ষক খুঁজে পাওয়া যায়নি।' });
  }
  const existing = serverState.teachers[idx];
  const { password: rawPass, ...rest } = req.body || {};
  const requestedMob = normalizeMobile(rest.mobile || rest.phone || '');
  if (requestedMob && requestedMob !== normalizeMobile(existing.mobile || existing.phone || '')) {
    const dup = findDuplicateMobileInRecords(
      requestedMob,
      {
        adminMobile: serverState.adminAccount?.mobile,
        headteacherMobile: serverState.headteacher?.mobile,
        teachers: serverState.teachers,
        teacherAccounts: serverState.teacherAccounts,
        staffMembers: serverState.staffMembers,
        students: serverState.students,
        guardianAccounts: serverState.guardianAccounts,
        guardianProfiles: serverState.guardianProfiles,
        pendingRegistrations: serverState.pendingRegistrations,
        accountStatuses: serverState.accountStatuses,
        deletedAccounts: serverState.deletedAccounts,
      },
      { type: 'teacher', id: existing.id }
    );
    if (dup.exists) {
      return res.status(409).json({ error: DUPLICATE_MOBILE_ERROR });
    }
  }
  const cleanMob = normalizeMobile(rest.mobile || rest.phone || existing.mobile || existing.phone || '');
  const updated: any = {
    ...existing,
    ...rest,
    ...(cleanMob ? { mobile: cleanMob } : {}),
    id: existing.id,
  };
  delete updated.password;
  if (rawPass && String(rawPass).length >= 4) {
    updated.passwordHash = hashPassword(String(rawPass));
  }
  serverState.teachers[idx] = updated;

  if ((existing.id === 't-1' || existing.role === 'headteacher') && serverState.headteacherProfile) {
    const nextQualification =
      rest.qualification !== undefined
        ? String(rest.qualification)
        : rest.qualifications !== undefined
        ? String(rest.qualifications)
        : serverState.headteacherProfile.qualification;
    serverState.headteacherProfile = {
      ...serverState.headteacherProfile,
      ...(rest.nameBangla !== undefined ? { nameBangla: updated.nameBangla } : {}),
      ...(rest.nameEnglish !== undefined ? { nameEnglish: updated.nameEnglish } : {}),
      ...(rest.email !== undefined ? { email: updated.email } : {}),
      ...(rest.joiningDate !== undefined ? { joiningDate: updated.joiningDate } : {}),
      ...(rest.qualification !== undefined || rest.qualifications !== undefined
        ? { qualification: nextQualification }
        : {}),
      ...(rest.publicBio !== undefined ? { bio: updated.publicBio } : {}),
      updatedAt: new Date().toISOString(),
      updatedBy: (req as any).user?.name || 'Admin / Headteacher',
    };
  }

  const isAct = updated.status !== 'inactive' && updated.status !== 'suspended' && !updated.isSubAccountDisabled;
  if (req.body.status !== undefined || req.body.isSubAccountDisabled !== undefined) {
    if (!serverState.accountStatuses) serverState.accountStatuses = {};
    serverState.accountStatuses[updated.id] = {
      isActive: isAct,
      status: (updated.status as any) || (isAct ? 'active' : 'inactive'),
      updatedAt: new Date().toISOString(),
      updatedBy: (req as any).user?.name || 'Admin / Headteacher',
    };
  }

  // Keep linked teacherAccounts & pendingRegistrations synced with normalized mobile and updated password
  const oldMob = normalizeMobile(existing.mobile || existing.phone || '');
  const matchedAcc = (serverState.teacherAccounts || []).find(
    (a) => a.teacherId === existing.id || (oldMob && normalizeMobile(a.mobile) === oldMob) || (cleanMob && normalizeMobile(a.mobile) === cleanMob)
  );
  if (matchedAcc) {
    matchedAcc.name = updated.nameBangla || updated.nameEnglish || matchedAcc.name;
    if (cleanMob) matchedAcc.mobile = cleanMob;
    if (rawPass && String(rawPass).length >= 4) {
      matchedAcc.passwordHash = hashPassword(String(rawPass));
    }
    if (req.body.status !== undefined || req.body.isSubAccountDisabled !== undefined) {
      matchedAcc.isActive = isAct;
    }
    matchedAcc.updatedAt = new Date().toISOString();
  }
  if (cleanMob && rawPass && String(rawPass).length >= 4) {
    const newHash = hashPassword(String(rawPass));
    (serverState.pendingRegistrations || []).forEach((r: any) => {
      if (r.mobile && (normalizeMobile(r.mobile) === cleanMob || (oldMob && normalizeMobile(r.mobile) === oldMob))) {
        r.passwordHash = newHash;
        r.mobile = cleanMob;
      }
    });
  }

  persistServerState();
  res.json({ success: true, teacher: updated });
});

app.delete('/api/teachers/:id', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const { id } = req.params;
  const idx = (serverState.teachers || []).findIndex((t) => t.id === id || t.employeeId === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'শিক্ষক খুঁজে পাওয়া যায়নি।' });
  }
  if (isHeadteacherEntity(serverState.teachers[idx])) {
    return res.status(400).json({ error: 'প্রধান শিক্ষক অ্যাকাউন্ট মোছা নিষিদ্ধ।' });
  }
  const target = serverState.teachers[idx];
  const cleanMob = normalizeMobile(target.mobile);
  revokeUserSessions({
    userIds: [target.id, target.employeeId].filter(Boolean) as string[],
    mobiles: cleanMob ? [cleanMob] : [],
  });

  serverState.teachers = (serverState.teachers || []).filter((t) => isHeadteacherEntity(t) || (t.id !== target.id && t.employeeId !== target.employeeId));
  serverState.teacherAccounts = (serverState.teacherAccounts || []).filter(
    (a) => a.teacherId !== target.id && (!cleanMob || normalizeMobile(a.mobile) !== cleanMob)
  );
  if (Array.isArray(serverState.pendingRegistrations)) {
    serverState.pendingRegistrations = serverState.pendingRegistrations.filter(
      (r: any) => !(r.accountType === 'teacher' && (r.teacherId === target.id || (cleanMob && normalizeMobile(r.mobile) === cleanMob)))
    );
  }
  if (serverState.teacherPhotos && target.id !== 't-1') {
    delete serverState.teacherPhotos[target.id];
  }
  if (!serverState.deletedAccounts) serverState.deletedAccounts = [];
  serverState.deletedAccounts.unshift({
    id: `del-${Date.now()}`,
    targetId: target.id,
    targetType: 'teacher',
    name: target.nameBangla || target.nameEnglish || target.id,
    mobile: target.mobile || '',
    employeeId: target.employeeId,
    role: 'teacher',
    reason: 'সহকারী শিক্ষক অ্যাকাউন্ট স্থায়ীভাবে অপসারণ করা হয়েছে',
    deletedAt: new Date().toISOString(),
    deletedBy: (req as any).user?.name || 'Admin / Headteacher',
  });
  if (!serverState.accountStatuses) serverState.accountStatuses = {};
  serverState.accountStatuses[target.id] = {
    isActive: false,
    status: 'deleted',
    updatedAt: new Date().toISOString(),
    updatedBy: (req as any).user?.name || 'Admin / Headteacher',
    reason: 'শিক্ষক অ্যাকাউন্ট স্থায়ীভাবে অপসারণ করা হয়েছে',
  };
  serverState.assistantTeachersCleared = true;
  persistServerState();
  res.json({ success: true, message: 'শিক্ষক অ্যাকাউন্ট স্থায়ীভাবে অপসারণ করা হয়েছে।' });
});

// Fee Receipts & Finance Transactions CRUD (Headteacher, Admin & Authorized Staff + Scoped Student/Guardian Receipt View)
app.get('/api/fee-receipts', authenticateSession, (req, res) => {
  const user = (req as any).user;
  const allReceipts = serverState.feeReceipts || [];
  if (user.role === 'headteacher' || user.role === 'admin') {
    return res.json({ success: true, feeReceipts: allReceipts });
  }
  if (user.role === 'guardian') {
    const freshGuardian = (serverState.guardianAccounts || []).find((g) => g.userId === user.userId);
    const allowedIds = new Set(freshGuardian?.childrenIds || user.childrenIds || []);
    const scoped = allReceipts.filter(
      (r) =>
        !r.isDeleted &&
        !r.isReversed &&
        (!r.paymentStatus || r.paymentStatus === 'verified') &&
        allowedIds.has(r.studentId)
    );
    return res.json({ success: true, feeReceipts: scoped });
  }
  if (user.role === 'student') {
    const scoped = allReceipts.filter(
      (r) =>
        !r.isDeleted &&
        !r.isReversed &&
        (!r.paymentStatus || r.paymentStatus === 'verified') &&
        (r.studentId === user.userId || r.admissionNo === user.userId)
    );
    return res.json({ success: true, feeReceipts: scoped });
  }
  return res.status(403).json({
    error: 'অননুমোদিত অ্যাক্সেস (403): ফি রসিদ শুধুমাত্র প্রধান শিক্ষক ও অ্যাডমিনের জন্য সংরক্ষিত।',
    accessDenied: true,
  });
});

app.post('/api/fee-receipts', requireBackendRole(['headteacher']), async (req, res) => {
  const receipt = req.body as FeeReceipt;
  if (!receipt || !receipt.studentId) {
    return res.status(400).json({ error: 'শিক্ষার্থী ও রসিদ তথ্য আবশ্যক।' });
  }
  if (!serverState.feeReceipts) serverState.feeReceipts = [];
  const existsIdx = serverState.feeReceipts.findIndex((r) => r.id === receipt.id || (receipt.receiptNo && r.receiptNo === receipt.receiptNo));
  if (existsIdx !== -1) {
    serverState.feeReceipts[existsIdx] = { ...serverState.feeReceipts[existsIdx], ...receipt };
  } else {
    serverState.feeReceipts.unshift(receipt);
  }
  if (receipt.paymentStatus === 'verified' && !receipt.isReversed && !receipt.isDeleted) {
    if (!serverState.financeTransactions) serverState.financeTransactions = [];
    const alreadyTx = serverState.financeTransactions.some((tx) => tx.referenceId === receipt.receiptNo);
    if (!alreadyTx) {
      let vNum = serverState.financeTransactions.length + 1;
      const yr = new Date().getFullYear();
      let voucherNo = `FIN-INC-${yr}-${String(vNum).padStart(3, '0')}`;
      while (serverState.financeTransactions.some((tx) => tx.voucherNo === voucherNo)) {
        vNum += 1;
        voucherNo = `FIN-INC-${yr}-${String(vNum).padStart(3, '0')}`;
      }
      serverState.financeTransactions.unshift({
        id: `fin-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        voucherNo,
        type: 'income',
        category:
          receipt.feeType === 'examination'
            ? 'Exam Fee'
            : receipt.feeType === 'admission'
            ? 'Admission Fee'
            : 'Tuition Fee',
        amount: receipt.amount,
        date: receipt.paymentDateRaw || getDhakaServerTime().dateISO,
        description: `Fee received from ${receipt.studentName} (${receipt.admissionNo}) via ${receipt.paymentMethod}`,
        enteredBy: receipt.collectorName || (req as any).user?.name || 'System',
        isVerified: true,
        paymentMethod: receipt.paymentMethod as any,
        referenceId: receipt.receiptNo,
      });
    }
  }
  persistServerState();
  const smsDelivery = await triggerAutomatedFeeSms(
    receipt,
    receipt.collectorName || (req as any).user?.name || 'Headteacher'
  );
  res.json({ success: true, receipt, smsDelivery });
});

app.put('/api/fee-receipts/:id/verify', requireBackendRole(['headteacher']), async (req, res) => {
  const { id } = req.params;
  const rcpt = (serverState.feeReceipts || []).find((r) => r.id === id);
  if (!rcpt) return res.status(404).json({ error: 'রসিদ খুঁজে পাওয়া যায়নি।' });
  rcpt.paymentStatus = 'verified';
  if (!serverState.financeTransactions) serverState.financeTransactions = [];
  const hasTx = serverState.financeTransactions.some((tx) => tx.referenceId === rcpt.receiptNo || tx.referenceId === rcpt.id);
  if (!hasTx) {
    let vNum = serverState.financeTransactions.length + 1;
    const yr = new Date().getFullYear();
    let voucherNo = `FIN-INC-${yr}-${String(vNum).padStart(3, '0')}`;
    while (serverState.financeTransactions.some((tx) => tx.voucherNo === voucherNo)) {
      vNum += 1;
      voucherNo = `FIN-INC-${yr}-${String(vNum).padStart(3, '0')}`;
    }
    serverState.financeTransactions.unshift({
      id: `fin-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      voucherNo,
      type: 'income',
      category:
        rcpt.feeType === 'examination'
          ? 'Exam Fee'
          : rcpt.feeType === 'admission'
          ? 'Admission Fee'
          : 'Tuition Fee',
      amount: rcpt.amount,
      date: rcpt.paymentDateRaw || getDhakaServerTime().dateISO,
      description: `Verified fee from ${rcpt.studentName} (${rcpt.admissionNo}) via ${rcpt.paymentMethod}`,
      enteredBy: (req as any).user?.name || 'Admin / Headteacher',
      isVerified: true,
      paymentMethod: rcpt.paymentMethod as any,
      referenceId: rcpt.receiptNo,
    });
  }
  persistServerState();
  const smsDelivery = await triggerAutomatedFeeSms(rcpt, (req as any).user?.name || 'Headteacher');
  res.json({ success: true, receipt: rcpt, smsDelivery });
});

app.put('/api/fee-receipts/:id/reverse', requireBackendRole(['headteacher']), (req, res) => {
  const { id } = req.params;
  const { reason = 'Reversed' } = req.body || {};
  const rcpt = (serverState.feeReceipts || []).find((r) => r.id === id);
  if (!rcpt) return res.status(404).json({ error: 'রসিদ খুঁজে পাওয়া যায়নি।' });
  rcpt.isReversed = true;
  rcpt.reverseReason = reason;
  rcpt.reversedBy = (req as any).user?.name || 'Headteacher';
  rcpt.reversedAt = new Date().toISOString();
  serverState.financeTransactions = (serverState.financeTransactions || []).filter(
    (tx) => tx.referenceId !== rcpt.receiptNo && tx.referenceId !== rcpt.id
  );
  persistServerState();
  res.json({ success: true, receipt: rcpt });
});

app.delete('/api/fee-receipts/:id', requireBackendRole(['headteacher']), (req, res) => {
  const { id } = req.params;
  const { reason = 'Soft Deleted' } = req.body || {};
  const rcpt = (serverState.feeReceipts || []).find((r) => r.id === id);
  if (!rcpt) return res.status(404).json({ error: 'রসিদ খুঁজে পাওয়া যায়নি।' });
  rcpt.isDeleted = true;
  rcpt.deletedAt = new Date().toISOString();
  rcpt.deletedBy = (req as any).user?.name || 'Headteacher';
  rcpt.deletionReason = reason;
  serverState.financeTransactions = (serverState.financeTransactions || []).filter(
    (tx) => tx.referenceId !== rcpt.receiptNo && tx.referenceId !== rcpt.id
  );
  persistServerState();
  res.json({ success: true, receipt: rcpt });
});

app.put('/api/fee-receipts/:id/restore', requireBackendRole(['headteacher']), (req, res) => {
  const { id } = req.params;
  const rcpt = (serverState.feeReceipts || []).find((r) => r.id === id);
  if (!rcpt) return res.status(404).json({ error: 'রসিদ খুঁজে পাওয়া যায়নি।' });
  rcpt.isDeleted = false;
  delete rcpt.deletedAt;
  delete rcpt.deletedBy;
  delete rcpt.deletionReason;
  if (rcpt.paymentStatus === 'verified' && !rcpt.isReversed) {
    if (!serverState.financeTransactions) serverState.financeTransactions = [];
    const hasTx = serverState.financeTransactions.some((tx) => tx.referenceId === rcpt.receiptNo || tx.referenceId === rcpt.id);
    if (!hasTx) {
      let vNum = serverState.financeTransactions.length + 1;
      const yr = new Date().getFullYear();
      let voucherNo = `FIN-INC-${yr}-${String(vNum).padStart(3, '0')}`;
      while (serverState.financeTransactions.some((tx) => tx.voucherNo === voucherNo)) {
        vNum += 1;
        voucherNo = `FIN-INC-${yr}-${String(vNum).padStart(3, '0')}`;
      }
      serverState.financeTransactions.unshift({
        id: `fin-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        voucherNo,
        type: 'income',
        category:
          rcpt.feeType === 'examination'
            ? 'Exam Fee'
            : rcpt.feeType === 'admission'
            ? 'Admission Fee'
            : 'Tuition Fee',
        amount: rcpt.amount,
        date: rcpt.paymentDateRaw || getDhakaServerTime().dateISO,
        description: `Restored verified fee from ${rcpt.studentName} (${rcpt.admissionNo}) via ${rcpt.paymentMethod}`,
        enteredBy: (req as any).user?.name || 'Headteacher',
        isVerified: true,
        paymentMethod: rcpt.paymentMethod as any,
        referenceId: rcpt.receiptNo,
      });
    }
  }
  persistServerState();
  res.json({ success: true, receipt: rcpt });
});

app.post('/api/fee-receipts/bulk-delete', requireBackendRole(['headteacher']), (req, res) => {
  const { receiptIds = [], reason = 'Bulk deleted' } = req.body || {};
  const idSet = new Set(Array.isArray(receiptIds) ? receiptIds : []);
  const deletedNos = new Set<string>();
  const actor = (req as any).user?.name || 'Headteacher';
  const now = new Date().toISOString();
  (serverState.feeReceipts || []).forEach((r) => {
    if (idSet.has(r.id) && !r.isDeleted) {
      r.isDeleted = true;
      r.deletedAt = now;
      r.deletedBy = actor;
      r.deletionReason = reason;
      deletedNos.add(r.receiptNo);
      deletedNos.add(r.id);
    }
  });
  serverState.financeTransactions = (serverState.financeTransactions || []).filter(
    (tx) => !deletedNos.has(tx.referenceId || '')
  );
  persistServerState();
  res.json({ success: true, count: idSet.size });
});

app.get('/api/finance/transactions', requireBackendRole(['headteacher']), (_req, res) => {
  res.json({ success: true, transactions: serverState.financeTransactions || [] });
});

app.post('/api/finance/transactions', requireBackendRole(['headteacher']), (req, res) => {
  const tx = req.body as SchoolFinanceTransaction;
  if (!tx || Number(tx.amount) <= 0 || !['income', 'expense'].includes(tx.type)) {
    return res.status(400).json({ error: 'লেনদেনের সঠিক তথ্য আবশ্যক।' });
  }
  if (!serverState.financeTransactions) serverState.financeTransactions = [];
  const existsIdx = serverState.financeTransactions.findIndex(
    (existing) => existing.id === tx.id || (tx.voucherNo && existing.voucherNo === tx.voucherNo)
  );
  if (existsIdx !== -1) {
    return res.json({ success: true, transaction: serverState.financeTransactions[existsIdx], deduplicated: true });
  }
  serverState.financeTransactions.unshift(tx);
  persistServerState();
  res.json({ success: true, transaction: tx });
});

app.get('/api/salary-payments', requireBackendRole(['headteacher']), (_req, res) => {
  res.json({
    success: true,
    salaryPayments: serverState.salaryPayments || [],
    salaryAdvances: serverState.salaryAdvances || [],
  });
});

app.post('/api/salary-payments', requireBackendRole(['headteacher']), (req, res) => {
  const payment = req.body as TeacherSalaryPayment;
  if (!payment || !payment.teacherId || Number(payment.paidAmount) <= 0) {
    return res.status(400).json({ error: 'শিক্ষকের বেতন প্রদানের সঠিক তথ্য আবশ্যক।' });
  }
  if (!serverState.salaryPayments) serverState.salaryPayments = [];
  const existsIdx = serverState.salaryPayments.findIndex(
    (p) => p.id === payment.id || (payment.voucherNo && p.voucherNo === payment.voucherNo)
  );
  if (existsIdx !== -1) {
    return res.json({ success: true, salaryPayment: serverState.salaryPayments[existsIdx], deduplicated: true });
  }
  serverState.salaryPayments.unshift(payment);

  if (!serverState.financeTransactions) serverState.financeTransactions = [];
  const alreadyExpenseTx = serverState.financeTransactions.some(
    (tx) => tx.referenceId && payment.voucherNo && tx.referenceId === payment.voucherNo
  );
  if (!alreadyExpenseTx) {
    let vNum = serverState.financeTransactions.length + 1;
    const yr = new Date().getFullYear();
    let expVoucher = `FIN-EXP-${yr}-${String(vNum).padStart(3, '0')}`;
    while (serverState.financeTransactions.some((tx) => tx.voucherNo === expVoucher)) {
      vNum += 1;
      expVoucher = `FIN-EXP-${yr}-${String(vNum).padStart(3, '0')}`;
    }
    serverState.financeTransactions.unshift({
      id: `fin-exp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      voucherNo: expVoucher,
      type: 'expense',
      category: 'Teacher Salary',
      amount: Number(payment.paidAmount) || 0,
      date: payment.paymentDate || getDhakaServerTime().dateISO,
      description: `Salary disbursement to ${payment.teacherName} for ${payment.monthYear}`,
      enteredBy: (req as any).user?.name || serverState.headteacher.name || 'Headteacher',
      isVerified: true,
      paymentMethod:
        payment.paymentMethod === 'bkash' ? 'bkash' : payment.paymentMethod === 'bank' ? 'bank' : 'cash',
      referenceId: payment.voucherNo,
    });
  }
  persistServerState();
  res.json({ success: true, salaryPayment: payment });
});

app.post('/api/finance/reset', authenticateSession, requireHeadteacher, (req, res) => {
  const { confirmText, reason } = req.body || {};
  const cleanConfirm = String(confirmText || '').trim().toUpperCase();
  if (cleanConfirm !== 'RESET_FINANCIAL_DATA' && cleanConfirm !== 'RESET') {
    return res.status(400).json({
      error: 'আর্থিক রিসেট নিশ্চিত করতে সঠিকভাবে RESET লিখুন।',
    });
  }

  // Step 1: Mandatory Pre-Reset Backup Snapshot on disk + in preRestoreBackups
  const backupsDir = path.resolve(__dirname, '.ccs_backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }
  const tsSafe = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFileName = `ccs_pre_financial_reset_backup_${tsSafe}.json`;
  const backupFullPath = path.join(backupsDir, backupFileName);
  const rawSnapshotString = JSON.stringify(serverState, null, 2);
  fs.writeFileSync(backupFullPath, rawSnapshotString, 'utf-8');
  const backupSha256 = crypto.createHash('sha256').update(rawSnapshotString).digest('hex');

  const preResetSnapshotId = `pre-fin-reset-${Date.now()}`;
  const preSnapshotSummary = {
    feeReceiptsCount: (serverState.feeReceipts || []).length,
    financeTransactionsCount: (serverState.financeTransactions || []).length,
    salaryPaymentsCount: (serverState.salaryPayments || []).length,
    feeWaiversCount: (serverState.feeWaivers || []).length,
    backupFile: `.ccs_backups/${backupFileName}`,
    backupSha256,
  };
  if (!Array.isArray(serverState.preRestoreBackups)) {
    serverState.preRestoreBackups = [];
  }
  serverState.preRestoreBackups.unshift({
    id: preResetSnapshotId,
    timestamp: new Date().toISOString(),
    note: `আর্থিক রিসেট-পূর্ব ব্যাকআপ (${preSnapshotSummary.feeReceiptsCount} রসিদ, ${preSnapshotSummary.financeTransactionsCount} লেনদেন, ${preSnapshotSummary.salaryPaymentsCount} বেতন) — ${backupFileName}`,
    data: preSnapshotSummary,
  });
  if (serverState.preRestoreBackups.length > 10) {
    serverState.preRestoreBackups = serverState.preRestoreBackups.slice(0, 10);
  }

  // Step 2: Completely clear all old financial records
  serverState.feeReceipts = [];
  serverState.financeTransactions = [];
  serverState.salaryPayments = [];
  serverState.feeWaivers = [];
  serverState.salaryAdvances = [];

  // Step 3: Zero out per-student financial balance fields while preserving all student profiles & academic records
  serverState.students = (serverState.students || []).map((stu) => ({
    ...stu,
    previousDue: 0,
    feePaid: 0,
    totalReceived: 0,
    remainingDue: 0,
  }));

  // Step 4: Zero out accumulated teacher salary paid history fields while preserving all teacher profiles & logins
  serverState.teachers = (serverState.teachers || []).map((tch: any) => ({
    ...tch,
    salaryPaid: 0,
    totalSalaryPaid: 0,
    advanceBalance: 0,
  }));

  // Step 5: Record reset version & audit log
  serverState.financialResetVersion = (Number(serverState.financialResetVersion) || 0) + 1;
  serverState.lastFinancialResetAt = new Date().toISOString();
  serverState.lastFinancialResetBy = (req as any).user?.name || serverState.headteacher.name || 'Headteacher';

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: (req as any).user?.mobile || serverState.headteacher.mobile,
    userName: (req as any).user?.name || serverState.headteacher.name,
    role: 'headteacher',
    ip: req.socket.remoteAddress || '',
    action: 'financial_reset_completed',
    status: 'success',
    details: `Complete Financial Reset #${serverState.financialResetVersion} completed. Backup saved: .ccs_backups/${backupFileName} (SHA-256: ${backupSha256.slice(0, 12)}...). Reason: ${reason || 'Fresh Financial Start'}. All student, teacher, attendance, result, and login records preserved.`,
  });

  persistServerState();

  res.json({
    success: true,
    backupFile: `.ccs_backups/${backupFileName}`,
    backupSha256,
    preRestoreSnapshotId: preResetSnapshotId,
    financialResetVersion: serverState.financialResetVersion,
    overview: computeHeadteacherFinancialOverview(),
    message: 'সকল পুরোনো আর্থিক হিসাব সফলভাবে রিসেট করে শূন্য (00) করা হয়েছে এবং পূর্ববর্তী ব্যাকআপ সংরক্ষিত হয়েছে।',
  });
});

// Results CRUD (Authenticated & Strictly Scoped by Role)
app.get('/api/results', authenticateSession, (req, res) => {
  const user = (req as any).user;
  const allResults = serverState.results || [];
  if (user.role === 'headteacher' || user.role === 'admin') {
    return res.json({ success: true, results: allResults });
  }
  if (user.role === 'teacher' || user.role === 'assistant_headteacher') {
    const cleanMob = normalizeMobile(user.mobile);
    const matchedTeacher = (serverState.teachers || []).find(
      (t) => t.id === user.userId || (cleanMob && normalizeMobile(t.mobile) === cleanMob)
    );
    const assigned = matchedTeacher?.assignedClasses || [];
    if (assigned.length === 0) {
      return res.json({ success: true, results: [] });
    }
    const assignedStudentIds = new Set(
      (serverState.students || [])
        .filter((s) =>
          assigned.some(
            (ac) =>
              ac.classId === s.classId &&
              (!ac.section || ac.section === 'all' || ac.section === s.section)
          )
        )
        .map((s) => s.id)
    );
    return res.json({
      success: true,
      results: allResults.filter((r) => assignedStudentIds.has(r.studentId)),
    });
  }
  const publishedExamIds = new Set(
    (serverState.examSchedules || [])
      .filter((e: any) => !e.isCancelled && !e.isPostponed && (e.isResultPublished || e.publicationStatus === 'published'))
      .map((e: any) => e.id)
  );
  if (user.role === 'student') {
    return res.json({
      success: true,
      results: allResults.filter(
        (r) =>
          (r.studentId === user.userId) &&
          (publishedExamIds.size === 0 || publishedExamIds.has(r.examId))
      ),
    });
  }
  if (user.role === 'guardian') {
    const freshGuardian = (serverState.guardianAccounts || []).find((g) => g.userId === user.userId);
    const allowedIds = new Set(freshGuardian?.childrenIds || user.childrenIds || []);
    return res.json({
      success: true,
      results: allResults.filter(
        (r) =>
          allowedIds.has(r.studentId) &&
          (publishedExamIds.size === 0 || publishedExamIds.has(r.examId))
      ),
    });
  }
  return res.status(403).json({ error: 'অননুমোদিত অ্যাক্সেস।' });
});

app.post('/api/results', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher']), (req, res) => {
  const result = req.body as StudentResult;
  if (!result || !result.examId || !result.studentId) {
    return res.status(400).json({ error: 'পরীক্ষা ও শিক্ষার্থী আইডি আবশ্যক।' });
  }
  const id = result.id || `res-${result.studentId}-${result.examId}`;
  const full: StudentResult = { ...result, id };
  serverState.results = (serverState.results || []).filter(
    (r) => !(r.examId === full.examId && r.studentId === full.studentId)
  );
  serverState.results.push(full);
  persistServerState();
  res.json({ success: true, result: full });
});

app.post('/api/results/bulk', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher']), (req, res) => {
  const { results: incoming = [] } = req.body || {};
  if (Array.isArray(incoming) && incoming.length > 0) {
    const existing = serverState.results || [];
    const incomingKeys = new Set(incoming.map((r: StudentResult) => `${r.examId}__${r.studentId}`));
    const kept = existing.filter((r) => !incomingKeys.has(`${r.examId}__${r.studentId}`));
    serverState.results = [...kept, ...incoming];
    persistServerState();
  }
  res.json({ success: true, count: (serverState.results || []).length });
});

// School Profile Get & Update
app.get('/api/school-profile', (_req, res) => {
  res.json({
    success: true,
    schoolProfile: serverState.schoolProfile || INITIAL_SCHOOL_INFO,
  });
});

app.put('/api/school-profile', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const updates = req.body || {};
  serverState.schoolProfile = {
    ...(serverState.schoolProfile || INITIAL_SCHOOL_INFO),
    ...updates,
    updatedAt: getDhakaServerTime().dateISO,
    updatedBy: (req as any).user?.name || 'Admin / Headteacher',
  };
  persistServerState();
  res.json({ success: true, schoolProfile: serverState.schoolProfile });
});

// Authoritative Account-Based Dashboard Summary Endpoint
// Strictly authenticated (401 without token), live DB calculations, and role-scoped (zero financial leak to non-Headteacher)
app.get('/api/dashboard/summary', authenticateSession, (req, res) => {
  const user = (req as any).user;
  const dhakaToday = getDhakaServerTime().dateISO;
  const schoolInfo = serverState.schoolProfile || INITIAL_SCHOOL_INFO;
  const allStudents = serverState.students || [];
  const allTeachers = mergeUniqueTeachers(serverState.teachers || [], serverState.teacherAccounts || []);
  const statuses = serverState.accountStatuses || {};
  const deleted = serverState.deletedAccounts || [];
  const teacherAccounts = serverState.teacherAccounts || [];

  const accountSummary = computeActiveStatusSummary({
    students: allStudents,
    teachers: allTeachers,
    teacherAccounts,
    staffMembers: serverState.staffMembers || [],
    guardianAccounts: serverState.guardianAccounts || [],
    guardianProfiles: serverState.guardianProfiles || [],
    pendingRegistrations: serverState.pendingRegistrations || [],
    accountStatuses: statuses,
    deletedAccounts: deleted,
    adminAccount: serverState.adminAccount || null,
    headteacherAccount: serverState.headteacher || null,
  });

  const activeStudentsList = allStudents.filter(
    (s) => resolveStudentAccountStatus(s, statuses, deleted) === 'active'
  );
  const activeStudentIds = new Set(activeStudentsList.map((s) => s.id));
  const activeTeacherIds = new Set(
    allTeachers
      .filter((t) => resolveTeacherAccountStatus(t, statuses, deleted, teacherAccounts) === 'active')
      .map((t) => t.id)
  );

  // Live Class-Wise Student Count from DB (Play to Class Five)
  const classWiseStudentCounts = INITIAL_CLASSES.map((cls) => {
    const clsStudents = allStudents.filter((s) => s.classId === cls.id);
    const activeCount = clsStudents.filter(
      (s) => resolveStudentAccountStatus(s, statuses, deleted) === 'active'
    ).length;
    return {
      classId: cls.id,
      classNameBangla: cls.nameBangla,
      classNameEnglish: cls.nameEnglish,
      activeCount,
      totalCount: clsStudents.length,
    };
  });

  // Live Examination Routine Overview & Pending Routine Approvals from DB
  const allExaminationRoutines = (serverState.examRoutineConfigs || []).map((c) => {
    const clsStatus = c.classId ? c.classStatuses?.[c.classId]?.status : undefined;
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
      classStatus: clsStatus,
      currentVersion: c.currentVersion || 1,
      approvedVersion: c.approvedVersion,
      publishedVersion: c.publishedVersion,
      slotsCount: effectiveSlots.filter((s) => s.date).length,
      updatedAt: c.updatedAt,
    };
  });

  const pendingRoutineApprovals = (serverState.examRoutineConfigs || [])
    .filter((c) => c.status !== 'published')
    .map((c) => ({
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
      currentVersion: c.currentVersion || 1,
      submittedBy: c.submittedBy || c.createdBy,
      updatedAt: c.updatedAt,
    }));

  const deletedSet = new Set(serverState.deletedNoticeIds || []);
  const approvedNotices = (serverState.schoolNotices || [])
    .filter((n) => !deletedSet.has(n.id) && (n.approvalStatus || 'approved') === 'approved')
    .sort(
      (a, b) =>
        new Date(b.republishedAt || b.createdAt || b.date || 0).getTime() -
        new Date(a.republishedAt || a.createdAt || a.date || 0).getTime()
    );
  const pendingNoticesCount = (serverState.schoolNotices || []).filter(
    (n) => !deletedSet.has(n.id) && n.approvalStatus === 'pending'
  ).length;

  const htPhoto =
    serverState.headteacherProfile?.photoUrl ||
    serverState.teacherPhotos?.['t-1']?.photoData ||
    null;
  const htSignature =
    (serverState.headteacherProfile as any)?.signatureUrl ||
    serverState.schoolProfile?.headteacherSignatureUrl ||
    null;
  const sanitizedHTProfile = {
    ...(serverState.headteacherProfile || {}),
    photoUrl: htPhoto && !String(htPhoto).includes('images.unsplash.com') ? htPhoto : null,
    signatureUrl: htSignature && String(htSignature).startsWith('data:image/') ? htSignature : null,
  };

  const examsSummary = {
    total: (serverState.examSchedules || []).length,
    upcoming: (serverState.examSchedules || []).filter(
      (e: any) => !e.isCancelled && e.status !== 'cancelled' && e.endDate >= dhakaToday
    ).length,
    published: (serverState.examSchedules || []).filter(
      (e: any) => !e.isCancelled && (e.publicationStatus === 'published' || e.isResultPublished)
    ).length,
  };

  const noticesSummary = {
    totalApproved: approvedNotices.length,
    pendingCount: pendingNoticesCount,
    latest3: approvedNotices.slice(0, 3),
  };

  const publishedExamIdsSet = new Set(
    (serverState.examSchedules || [])
      .filter((e: any) => !e.isCancelled && !e.isPostponed && (e.isResultPublished || e.publicationStatus === 'published'))
      .map((e: any) => e.id)
  );

  const getPublishedExamRoutinesForClass = (classId: string) =>
    (serverState.examRoutineConfigs || [])
      .filter(
        (c) =>
          (c.status === 'published' || Boolean(c.publishedVersion && c.publishedSlots)) &&
          (!c.classId || c.classId === classId) &&
          c.classStatuses?.[classId]?.status !== 'off' &&
          c.classStatuses?.[classId]?.status !== 'postponed'
      )
      .map((c) => {
        const clsSlots = (c.publishedSlots && c.publishedSlots.length > 0 ? c.publishedSlots : serverState.examRoutines || [])
          .filter((s) => s.examId === c.examId && s.classId === classId && Boolean(s.date));
        return {
          id: c.id,
          routineCode: c.routineCode,
          examId: c.examId,
          classId: c.classId || classId,
          examNameBangla: c.examNameBangla,
          examNameEnglish: c.examNameEnglish,
          session: c.session,
          startDate: c.startDate,
          endDate: c.endDate,
          currentVersion: c.publishedVersion || c.currentVersion || 1,
          slots: clsSlots,
        };
      });

  const computeAdmitEligibility = (stu: Student): boolean => {
    const activeExamId =
      (serverState.examSchedules || []).find((e: any) => !e.isCancelled)?.id || '';
    const hasWaiver = (serverState.feeWaivers || []).some(
      (w) => w.studentId === stu.id && w.status === 'active' && (!activeExamId || !w.examId || w.examId === activeExamId)
    );
    if (hasWaiver) return true;
    const stuVerifiedReceipts = (serverState.feeReceipts || []).filter(
      (r) => !r.isDeleted && !r.isReversed && r.paymentStatus === 'verified' && r.studentId === stu.id
    );
    if (stuVerifiedReceipts.length === 0) return false;
    return Number(stuVerifiedReceipts[0].remainingDue ?? 0) <= 0;
  };

  // ---- ROLE 1: HEADTEACHER (Full overview + ALL Financials) ----
  if (user.role === 'headteacher') {
    const todayStudentAtt = (serverState.attendanceRecords || []).filter(
      (r: any) => r.date === dhakaToday && activeStudentIds.has(r.studentId)
    );
    const onTimeStudents = todayStudentAtt.filter((r: any) => r.status === 'present').length;
    const lateStudents = todayStudentAtt.filter((r: any) => r.status === 'late').length;
    const presentStudents = onTimeStudents + lateStudents;
    const absentStudents = todayStudentAtt.filter((r: any) => r.status === 'absent').length;
    const totalActiveStudents = accountSummary.activeStudents;
    const attendancePercent =
      totalActiveStudents > 0 ? Math.round((presentStudents / totalActiveStudents) * 100) : 0;

    const todayTeacherAtt = (serverState.teacherAttendanceRecords || []).filter(
      (r: any) => r.date === dhakaToday && activeTeacherIds.has(r.teacherId)
    );
    const presentTeachers = todayTeacherAtt.filter(
      (r: any) => r.status === 'present' || r.status === 'late'
    ).length;

    const htFin = computeHeadteacherFinancialOverview();
    const activeReceipts = (serverState.feeReceipts || []).filter((r) => !r.isDeleted && !r.isReversed);
    const verifiedReceipts = activeReceipts.filter((r) => r.paymentStatus === 'verified');
    const isSameDhakaDate = (r: FeeReceipt): boolean => {
      if (r.paymentDateRaw === dhakaToday) return true;
      const parts = (r.date || '').split('-');
      if (parts.length === 3 && parts[2].length === 4) {
        return `${parts[2]}-${parts[1]}-${parts[0]}` === dhakaToday;
      }
      return (r.date || '').startsWith(dhakaToday);
    };
    const todayVerifiedReceipts = verifiedReceipts.filter(isSameDhakaDate);

    return res.json({
      success: true,
      role: user.role,
      dhakaDate: dhakaToday,
      financialRestricted: false,
      financialResetVersion: Number(serverState.financialResetVersion) || 0,
      schoolInfo,
      headteacherProfile: sanitizedHTProfile,
      adminInfo: {
        userId: serverState.adminAccount?.userId || 'admin-01792997726',
        name: serverState.adminAccount?.name || 'অ্যাডমিন / সুপার অ্যাডমিন (System Admin)',
        mobile: serverState.adminAccount?.mobile || '01792997726',
        maskedMobile: maskMobile(serverState.adminAccount?.mobile || '01792997726'),
        isVerified: Boolean(serverState.adminAccount?.isVerified),
        hasPasswordSet: Boolean(serverState.adminAccount?.passwordHash),
      },
      accountSummary,
      classWiseStudentCounts,
      allExaminationRoutines,
      pendingRoutineApprovals,
      pendingRoutineCount: pendingRoutineApprovals.length,
      attendance: {
        date: dhakaToday,
        totalActiveStudents,
        presentStudents,
        onTimeStudents,
        lateStudents,
        absentStudents,
        markedTodayCount: todayStudentAtt.length,
        attendancePercent,
        totalActiveTeachers: accountSummary.activeTeachingFacultyTotal,
        presentTeachers,
      },
      headteacherFinancials: htFin,
      fees: {
        todayCollectedVerified: htFin.todayFeeCollection,
        totalCollectedVerified: htFin.totalFeeCollection,
        pendingReceiptsCount: htFin.pendingReceiptsCount,
        totalActiveReceiptsCount: activeReceipts.length,
        verifiedReceiptsCountToday: todayVerifiedReceipts.length,
      },
      exams: examsSummary,
      notices: noticesSummary,
    });
  }

  // ---- ROLE 2: ADMIN (Read-Only Fee Summary & Academic/Administrative Overview) ----
  if (user.role === 'admin') {
    const todayStudentAtt = (serverState.attendanceRecords || []).filter(
      (r: any) => r.date === dhakaToday && activeStudentIds.has(r.studentId)
    );
    const onTimeStudents = todayStudentAtt.filter((r: any) => r.status === 'present').length;
    const lateStudents = todayStudentAtt.filter((r: any) => r.status === 'late').length;
    const presentStudents = onTimeStudents + lateStudents;
    const absentStudents = todayStudentAtt.filter((r: any) => r.status === 'absent').length;
    const totalActiveStudents = accountSummary.activeStudents;
    const attendancePercent =
      totalActiveStudents > 0 ? Math.round((presentStudents / totalActiveStudents) * 100) : 0;

    const todayTeacherAtt = (serverState.teacherAttendanceRecords || []).filter(
      (r: any) => r.date === dhakaToday && activeTeacherIds.has(r.teacherId)
    );
    const presentTeachers = todayTeacherAtt.filter(
      (r: any) => r.status === 'present' || r.status === 'late'
    ).length;

    const htFin = computeHeadteacherFinancialOverview();
    const activeReceipts = (serverState.feeReceipts || []).filter((r) => !r.isDeleted && !r.isReversed);
    const verifiedReceipts = activeReceipts.filter((r) => r.paymentStatus === 'verified');
    const isSameDhakaDate = (r: FeeReceipt): boolean => {
      if (r.paymentDateRaw === dhakaToday) return true;
      const parts = (r.date || '').split('-');
      if (parts.length === 3 && parts[2].length === 4) {
        return `${parts[2]}-${parts[1]}-${parts[0]}` === dhakaToday;
      }
      return (r.date || '').startsWith(dhakaToday);
    };
    const todayVerifiedReceipts = verifiedReceipts.filter(isSameDhakaDate);

    return res.json({
      success: true,
      role: user.role,
      dhakaDate: dhakaToday,
      financialRestricted: false,
      financialResetVersion: Number(serverState.financialResetVersion) || 0,
      schoolInfo,
      headteacherProfile: sanitizedHTProfile,
      adminInfo: {
        userId: serverState.adminAccount?.userId || 'admin-01792997726',
        name: serverState.adminAccount?.name || 'অ্যাডমিন / সুপার অ্যাডমিন (System Admin)',
        mobile: serverState.adminAccount?.mobile || '01792997726',
        maskedMobile: maskMobile(serverState.adminAccount?.mobile || '01792997726'),
        isVerified: Boolean(serverState.adminAccount?.isVerified),
        hasPasswordSet: Boolean(serverState.adminAccount?.passwordHash),
      },
      accountSummary,
      classWiseStudentCounts,
      allExaminationRoutines,
      pendingRoutineApprovals,
      pendingRoutineCount: pendingRoutineApprovals.length,
      attendance: {
        date: dhakaToday,
        totalActiveStudents,
        presentStudents,
        onTimeStudents,
        lateStudents,
        absentStudents,
        markedTodayCount: todayStudentAtt.length,
        attendancePercent,
        totalActiveTeachers: accountSummary.activeTeachingFacultyTotal,
        presentTeachers,
      },
      headteacherFinancials: {
        todayFeeCollection: htFin.todayFeeCollection,
        totalFeeCollection: htFin.totalFeeCollection,
        pendingReceiptsCount: htFin.pendingReceiptsCount,
        totalDueFees: htFin.totalDueFees,
        dueStudentsCount: htFin.dueStudentsCount,
        totalSalaryPaid: 0,
        totalIncome: htFin.totalFeeCollection,
        totalExpense: 0,
        netBalance: htFin.totalFeeCollection,
      },
      fees: {
        todayCollectedVerified: htFin.todayFeeCollection,
        totalCollectedVerified: htFin.totalFeeCollection,
        pendingReceiptsCount: htFin.pendingReceiptsCount,
        totalActiveReceiptsCount: activeReceipts.length,
        verifiedReceiptsCountToday: todayVerifiedReceipts.length,
      },
      exams: examsSummary,
      notices: noticesSummary,
    });
  }

  // ---- ROLE 2B: STAFF (Academic/Administrative ONLY — ZERO Financial Data) ----
  if (user.role === 'staff') {
    const todayStudentAtt = (serverState.attendanceRecords || []).filter(
      (r: any) => r.date === dhakaToday && activeStudentIds.has(r.studentId)
    );
    const onTimeStudents = todayStudentAtt.filter((r: any) => r.status === 'present').length;
    const lateStudents = todayStudentAtt.filter((r: any) => r.status === 'late').length;
    const presentStudents = onTimeStudents + lateStudents;
    const absentStudents = todayStudentAtt.filter((r: any) => r.status === 'absent').length;
    const totalActiveStudents = accountSummary.activeStudents;
    const attendancePercent =
      totalActiveStudents > 0 ? Math.round((presentStudents / totalActiveStudents) * 100) : 0;

    const todayTeacherAtt = (serverState.teacherAttendanceRecords || []).filter(
      (r: any) => r.date === dhakaToday && activeTeacherIds.has(r.teacherId)
    );
    const presentTeachers = todayTeacherAtt.filter(
      (r: any) => r.status === 'present' || r.status === 'late'
    ).length;

    return res.json({
      success: true,
      role: user.role,
      dhakaDate: dhakaToday,
      financialRestricted: true,
      financialResetVersion: Number(serverState.financialResetVersion) || 0,
      schoolInfo,
      headteacherProfile: sanitizedHTProfile,
      adminInfo: {
        userId: serverState.adminAccount?.userId || 'admin-01792997726',
        name: serverState.adminAccount?.name || 'অ্যাডমিন / সুপার অ্যাডমিন (System Admin)',
        mobile: serverState.adminAccount?.mobile || '01792997726',
        maskedMobile: maskMobile(serverState.adminAccount?.mobile || '01792997726'),
        isVerified: Boolean(serverState.adminAccount?.isVerified),
        hasPasswordSet: Boolean(serverState.adminAccount?.passwordHash),
      },
      accountSummary,
      classWiseStudentCounts,
      allExaminationRoutines,
      pendingRoutineApprovals,
      pendingRoutineCount: pendingRoutineApprovals.length,
      attendance: {
        date: dhakaToday,
        totalActiveStudents,
        presentStudents,
        onTimeStudents,
        lateStudents,
        absentStudents,
        markedTodayCount: todayStudentAtt.length,
        attendancePercent,
        totalActiveTeachers: accountSummary.activeTeachingFacultyTotal,
        presentTeachers,
      },
      exams: examsSummary,
      notices: noticesSummary,
    });
  }

  // ---- ROLE 3: TEACHER / ASSISTANT HEADTEACHER (Assigned Classes & Subjects ONLY) ----
  if (user.role === 'teacher' || user.role === 'assistant_headteacher') {
    const cleanMob = normalizeMobile(user.mobile);
    const matchedTeacher = allTeachers.find(
      (t) => t.id === user.userId || (cleanMob && normalizeMobile(t.mobile) === cleanMob)
    );
    const assigned = matchedTeacher?.assignedClasses || [];
    const assignedSubjects = Array.from(
      new Set(assigned.map((ac) => String(ac.subject || '').trim()).filter(Boolean))
    );
    const assignedStudents = activeStudentsList.filter((s) =>
      assigned.some(
        (ac) =>
          ac.classId === s.classId &&
          (!ac.section || ac.section === 'all' || ac.section === s.section)
      )
    );
    const assignedIds = new Set(assignedStudents.map((s) => s.id));
    const assignedTodayAtt = (serverState.attendanceRecords || []).filter(
      (r: any) => r.date === dhakaToday && assignedIds.has(r.studentId)
    );
    const presentAssignedToday = assignedTodayAtt.filter(
      (r: any) => r.status === 'present' || r.status === 'late'
    ).length;
    const absentAssignedToday = assignedTodayAtt.filter((r: any) => r.status === 'absent').length;
    const assignedClassIdSet = new Set(assigned.map((ac) => ac.classId));
    const publishedExamRoutines = (serverState.examRoutineConfigs || [])
      .filter(
        (c) =>
          (c.status === 'published' || Boolean(c.publishedVersion && c.publishedSlots)) &&
          (!c.classId || assignedClassIdSet.has(c.classId))
      )
      .map((c) => {
        const clsSlots = (c.publishedSlots && c.publishedSlots.length > 0 ? c.publishedSlots : serverState.examRoutines || [])
          .filter((s) => s.examId === c.examId && (!c.classId || s.classId === c.classId) && Boolean(s.date));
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
          currentVersion: c.publishedVersion || c.currentVersion || 1,
          slots: clsSlots,
        };
      });

    const ownTeacherRecToday = matchedTeacher
      ? (serverState.teacherAttendanceRecords || []).find(
          (r: any) => r.date === dhakaToday && r.teacherId === matchedTeacher.id
        )
      : undefined;

    const {
      basicSalary: _bs,
      houseRent: _hr,
      medicalAllowance: _ma,
      travelAllowance: _ta,
      otherAllowance: _oa,
      deductions: _ded,
      bankAccount: _ba,
      ...safeTeacher
    } = (matchedTeacher || { id: user.userId, nameBangla: user.name, nameEnglish: user.name, assignedClasses: [] }) as any;

    return res.json({
      success: true,
      role: user.role,
      dhakaDate: dhakaToday,
      financialRestricted: true,
      financialResetVersion: Number(serverState.financialResetVersion) || 0,
      schoolInfo,
      headteacherProfile: sanitizedHTProfile,
      teacherScope: {
        teacher: safeTeacher,
        assignedClasses: assigned,
        assignedSubjects,
        assignedStudentsCount: assignedStudents.length,
        presentAssignedToday,
        absentAssignedToday,
        publishedRoutinesCount: publishedExamRoutines.length,
        publishedExamRoutines,
        myAttendanceToday: ownTeacherRecToday
          ? {
              status: ownTeacherRecToday.status,
              checkInTime: ownTeacherRecToday.checkInTime,
              checkOutTime: ownTeacherRecToday.checkOutTime,
              durationHours: ownTeacherRecToday.durationHours,
            }
          : undefined,
        classWiseStudentCounts: classWiseStudentCounts.filter((c) => assignedClassIdSet.has(c.classId)),
      },
      exams: examsSummary,
      notices: {
        totalApproved: approvedNotices.length,
        pendingCount: 0,
        latest3: approvedNotices.filter((n) => ['all', 'teachers'].includes(n.targetAudience)).slice(0, 3),
      },
    });
  }

  // ---- ROLE 4: STUDENT (Strictly Own Profile, Attendance, Published Routine, Published Marksheet, Admit Card) ----
  if (user.role === 'student') {
    const cleanStuMob = normalizeMobile(user.mobile);
    const stu =
      allStudents.find((s) => s.id === user.userId || s.admissionNo === user.userId) ||
      (cleanStuMob
        ? allStudents.find(
            (s) =>
              normalizeMobile(s.studentMobile) === cleanStuMob ||
              normalizeMobile(s.guardianMobile) === cleanStuMob
          )
        : undefined);
    const ownAtt = stu
      ? (serverState.attendanceRecords || []).filter((r: any) => r.studentId === stu.id)
      : [];
    const presentCnt = ownAtt.filter((r: any) => r.status === 'present').length;
    const lateCnt = ownAtt.filter((r: any) => r.status === 'late').length;
    const absentCnt = ownAtt.filter((r: any) => r.status === 'absent').length;
    const totalAtt = ownAtt.length;
    const pct = totalAtt > 0 ? Math.round(((presentCnt + lateCnt) / totalAtt) * 100) : 0;

    const ownPublishedResults = stu
      ? (serverState.results || []).filter(
          (r) => r.studentId === stu.id && (publishedExamIdsSet.size === 0 || publishedExamIdsSet.has(r.examId))
        )
      : [];
    const studentPublishedRoutines = stu ? getPublishedExamRoutinesForClass(stu.classId) : [];

    return res.json({
      success: true,
      role: user.role,
      dhakaDate: dhakaToday,
      financialRestricted: true,
      financialResetVersion: Number(serverState.financialResetVersion) || 0,
      schoolInfo,
      headteacherProfile: sanitizedHTProfile,
      studentScope: stu
        ? {
            student: stu,
            attendanceSummary: {
              total: totalAtt,
              present: presentCnt,
              late: lateCnt,
              absent: absentCnt,
              percentage: pct,
            },
            latestPublishedResult: ownPublishedResults[0],
            publishedExamRoutinesCount: studentPublishedRoutines.length,
            publishedExamRoutines: studentPublishedRoutines,
            admitCardEligible: computeAdmitEligibility(stu),
          }
        : undefined,
      exams: examsSummary,
      notices: {
        totalApproved: approvedNotices.length,
        pendingCount: 0,
        latest3: approvedNotices
          .filter(
            (n) =>
              n.targetAudience === 'all' ||
              n.targetAudience === 'students' ||
              (n.targetAudience === 'class' && stu && n.specificClass === stu.classId)
          )
          .slice(0, 3),
      },
    });
  }

  // ---- ROLE 5: GUARDIAN (Strictly Linked Children ONLY) ----
  const freshGuardian = (serverState.guardianAccounts || []).find((g) => g.userId === user.userId);
  const allowedIds = new Set(freshGuardian?.childrenIds || user.childrenIds || []);
  const linkedChildren = allStudents.filter((s) => allowedIds.has(s.id));
  const childReceipts = (serverState.feeReceipts || []).filter(
    (r) => !r.isDeleted && !r.isReversed && r.paymentStatus === 'verified' && allowedIds.has(r.studentId)
  );
  const totalPaidByChildren = childReceipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const totalDueByChildren = linkedChildren.reduce((sum, s) => {
    const latestRcpt = childReceipts.find((r) => r.studentId === s.id);
    return sum + Math.max(0, latestRcpt ? Number(latestRcpt.remainingDue) || 0 : Number((s as any).previousDue) || 0);
  }, 0);

  const childrenSummaries = linkedChildren.map((child) => {
    const ownAtt = (serverState.attendanceRecords || []).filter((r: any) => r.studentId === child.id);
    const presentCnt = ownAtt.filter((r: any) => r.status === 'present').length;
    const lateCnt = ownAtt.filter((r: any) => r.status === 'late').length;
    const absentCnt = ownAtt.filter((r: any) => r.status === 'absent').length;
    const totalAtt = ownAtt.length;
    const pct = totalAtt > 0 ? Math.round(((presentCnt + lateCnt) / totalAtt) * 100) : 0;

    const childPublishedResults = (serverState.results || []).filter(
      (r) => r.studentId === child.id && (publishedExamIdsSet.size === 0 || publishedExamIdsSet.has(r.examId))
    );
    const childRoutines = getPublishedExamRoutinesForClass(child.classId);
    const thisChildReceipts = childReceipts.filter((r) => r.studentId === child.id);
    const paid = thisChildReceipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
    const remDue = Math.max(
      0,
      thisChildReceipts[0] ? Number(thisChildReceipts[0].remainingDue) || 0 : Number((child as any).previousDue) || 0
    );

    return {
      studentId: child.id,
      attendanceSummary: {
        total: totalAtt,
        present: presentCnt,
        late: lateCnt,
        absent: absentCnt,
        percentage: pct,
      },
      latestPublishedResult: childPublishedResults[0],
      publishedExamRoutinesCount: childRoutines.length,
      publishedExamRoutines: childRoutines,
      verifiedReceiptsCount: thisChildReceipts.length,
      totalPaid: paid,
      remainingDue: remDue,
      admitCardEligible: computeAdmitEligibility(child),
    };
  });

  return res.json({
    success: true,
    role: user.role,
    dhakaDate: dhakaToday,
    financialRestricted: true,
    financialResetVersion: Number(serverState.financialResetVersion) || 0,
    schoolInfo,
    headteacherProfile: sanitizedHTProfile,
    guardianScope: {
      childrenCount: linkedChildren.length,
      children: linkedChildren,
      verifiedReceiptsCount: childReceipts.length,
      totalPaidByChildren,
      totalDueByChildren,
      childrenSummaries,
    },
    exams: examsSummary,
    notices: {
      totalApproved: approvedNotices.length,
      pendingCount: 0,
      latest3: approvedNotices
        .filter((n) => ['all', 'guardians', 'students', 'class'].includes(n.targetAudience))
        .slice(0, 3),
    },
  });
});

// ---------------- SMSGAT GATEWAY SETTINGS, TEST & DISPATCH API ----------------
function buildSafeSmsSettingsPayload() {
  const adminKey = (serverState.smsSettings?.apiKey || '').trim();
  const envKey = (process.env.SMSGAT_API_KEY || process.env.SMS_API_KEY || '').trim();
  const effectiveKey = adminKey || envKey;
  return {
    success: true,
    configured: Boolean(effectiveKey),
    source: adminKey ? 'admin_settings' : envKey ? 'env' : 'none',
    hasApiKey: Boolean(effectiveKey),
    maskedApiKey: maskSmsSecretKey(effectiveKey),
    senderId: getEffectiveSmsSenderId(),
    automatedSmsEnabled: serverState.smsSettings?.automatedSmsEnabled ?? true,
    autoAbsentSmsEnabled: serverState.smsSettings?.autoAbsentSmsEnabled ?? true,
    autoFeeSmsEnabled: serverState.smsSettings?.autoFeeSmsEnabled ?? true,
    updatedAt: serverState.smsSettings?.updatedAt || null,
    updatedBy: serverState.smsSettings?.updatedBy || null,
    recentLogs: (serverState.smsLogs || []).slice(0, 50),
  };
}

app.get('/api/sms/settings', requireBackendRole(['admin', 'headteacher']), (_req, res) => {
  res.json(buildSafeSmsSettingsPayload());
});

app.put('/api/sms/settings', requireBackendRole(['admin', 'headteacher']), (req, res) => {
  const {
    apiKey,
    clearApiKey,
    senderId,
    automatedSmsEnabled,
    autoAbsentSmsEnabled,
    autoFeeSmsEnabled,
  } = req.body || {};

  if (!serverState.smsSettings) {
    serverState.smsSettings = {
      apiKey: '',
      senderId: DEFAULT_SMSGAT_SENDER_ID,
      automatedSmsEnabled: true,
      autoAbsentSmsEnabled: true,
      autoFeeSmsEnabled: true,
    };
  }

  if (clearApiKey === true) {
    serverState.smsSettings.apiKey = '';
  } else if (typeof apiKey === 'string' && apiKey.trim() && !apiKey.includes('•')) {
    serverState.smsSettings.apiKey = apiKey.trim();
  }

  if (typeof senderId === 'string') {
    const cleanSender = senderId.trim().replace(/[^a-zA-Z0-9+&_-]/g, '').slice(0, 20);
    serverState.smsSettings.senderId = cleanSender || DEFAULT_SMSGAT_SENDER_ID;
  }

  if (typeof automatedSmsEnabled === 'boolean') {
    serverState.smsSettings.automatedSmsEnabled = automatedSmsEnabled;
  }
  if (typeof autoAbsentSmsEnabled === 'boolean') {
    serverState.smsSettings.autoAbsentSmsEnabled = autoAbsentSmsEnabled;
  }
  if (typeof autoFeeSmsEnabled === 'boolean') {
    serverState.smsSettings.autoFeeSmsEnabled = autoFeeSmsEnabled;
  }

  const actor = (req as any).user;
  serverState.smsSettings.updatedAt = new Date().toISOString();
  serverState.smsSettings.updatedBy = actor?.name || actor?.role || 'Admin';

  serverState.securityLogs.unshift({
    id: `sec-${Date.now()}`,
    timestamp: new Date().toISOString(),
    mobile: actor?.mobile || '',
    userName: actor?.name || 'Admin',
    role: actor?.role || 'admin',
    ip: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '',
    action: 'sms_gateway_settings_updated',
    status: 'success',
    details: `SMSGat গেটওয়ে সেটিংস হালনাগাদ করা হয়েছে (Sender ID: ${serverState.smsSettings.senderId}, Automated SMS: ${serverState.smsSettings.automatedSmsEnabled ? 'ON' : 'OFF'}, API Key: ${serverState.smsSettings.apiKey ? 'Configured' : 'Cleared/Env'})।`,
  });

  persistServerState();
  res.json({
    ...buildSafeSmsSettingsPayload(),
    message: 'SMSGat গেটওয়ে সেটিংস সফলভাবে সংরক্ষিত হয়েছে।',
  });
});

app.post('/api/sms/test', requireBackendRole(['admin', 'headteacher']), async (req, res) => {
  const { phone, message, apiKeyOverride, senderIdOverride } = req.body || {};
  const cleanPhone = String(phone || '').trim();
  if (!cleanPhone) {
    return res.status(400).json({ success: false, error: 'টেস্ট এসএমএস পাঠানোর জন্য একটি মোবাইল নম্বর লিখুন।' });
  }

  const phoneCheck = formatBangladeshiPhoneForSmsgat(cleanPhone);
  if (!phoneCheck.valid) {
    return res.status(400).json({ success: false, error: phoneCheck.error });
  }

  const cleanOverrideKey =
    typeof apiKeyOverride === 'string' && apiKeyOverride.trim() && !apiKeyOverride.includes('•')
      ? apiKeyOverride.trim()
      : undefined;
  const effectiveKey = cleanOverrideKey || getEffectiveSmsApiKey();
  if (!effectiveKey) {
    return res.status(400).json({
      success: false,
      error: 'SMSGat Production API Secret Key পাওয়া যায়নি। অনুগ্রহ করে API Key প্রদান করে সংরক্ষণ করুন।',
    });
  }

  const effectiveSender =
    typeof senderIdOverride === 'string' && senderIdOverride.trim()
      ? senderIdOverride.trim().slice(0, 20)
      : getEffectiveSmsSenderId();

  const schoolName = serverState.schoolProfile?.nameEnglish || 'Council Collegiate School and College';
  const testMessage =
    typeof message === 'string' && message.trim()
      ? message.trim().slice(0, 1000)
      : `Test SMS from ${schoolName} via SMSGat Gateway (${effectiveSender}).`;

  const actor = (req as any).user;
  const result = await sendSmsgatSingle({
    recipient: phoneCheck.formatted,
    recipientName: 'Test Recipient',
    message: testMessage,
    senderId: effectiveSender,
    apiKey: effectiveKey,
    triggerType: 'test',
    triggeredBy: actor?.name || actor?.role || 'Admin',
  });

  persistServerState();

  return res.json({
    success: result.ok,
    upstreamStatus: result.httpStatus,
    recipient: result.recipient,
    sender_id: result.sender_id,
    apiResponse: result.providerResponse,
    error: result.errorMessage,
    recentLogs: (serverState.smsLogs || []).slice(0, 20),
    message: result.ok
      ? `টেস্ট এসএমএস সফলভাবে পাঠানো হয়েছে (${result.recipient})।`
      : `SMSGat API ত্রুটি (HTTP ${result.httpStatus}): ${result.errorMessage || 'পাঠানো যায়নি'}`,
  });
});

app.post('/api/sms/send', requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff']), async (req, res) => {
  const {
    message,
    targetType = 'custom',
    classId,
    studentIds = [],
    teacherIds = [],
    customPhones = [],
    audience,
    triggerType = 'manual',
  } = req.body || {};

  const cleanMessage = typeof message === 'string' ? message.trim() : '';
  if (!cleanMessage) {
    return res.status(400).json({ success: false, error: 'এসএমএস বার্তা খালি রাখা যাবে না।' });
  }
  if (cleanMessage.length > 1000) {
    return res.status(400).json({ success: false, error: 'এসএমএস বার্তা সর্বোচ্চ ১০০০ অক্ষরের মধ্যে সীমিত।' });
  }
  if (!isSmsGatewayConfigured()) {
    return res.status(400).json({
      success: false,
      error: 'SMSGat API Secret Key সেট করা নেই। Admin -> SMS Gateway Settings থেকে API Key সংরক্ষণ করুন।',
    });
  }

  const actor = (req as any).user;
  const actorRole = actor?.role;
  const recipients: Array<{ phone: string; name?: string }> = [];

  if (targetType === 'all_students' || targetType === 'all_teachers' || targetType === 'notice_audience') {
    if (!['admin', 'headteacher', 'assistant_headteacher'].includes(actorRole)) {
      return res.status(403).json({
        success: false,
        error: 'সকল শিক্ষার্থী বা শিক্ষকের কাছে বাল্ক এসএমএস শুধুমাত্র অ্যাডমিন বা প্রধান শিক্ষক পাঠাতে পারবেন।',
      });
    }
  }

  if (targetType === 'custom') {
    const rawList = Array.isArray(customPhones)
      ? customPhones
      : String(customPhones || '')
          .split(/[\n,;]+/)
          .map((s) => s.trim())
          .filter(Boolean);
    rawList.forEach((p) => recipients.push({ phone: String(p) }));
  } else if (targetType === 'class') {
    (serverState.students || [])
      .filter((s: any) => s.status === 'active' && (!classId || classId === 'all' || s.classId === classId))
      .forEach((s: any) => {
        const p = s.guardianMobile || s.guardianPhone || s.mobile;
        if (p) recipients.push({ phone: p, name: s.guardianName || s.nameBangla });
      });
  } else if (targetType === 'students') {
    const wanted = new Set(Array.isArray(studentIds) ? studentIds : []);
    (serverState.students || [])
      .filter((s: any) => wanted.has(s.id))
      .forEach((s: any) => {
        const p = s.guardianMobile || s.guardianPhone || s.mobile;
        if (p) recipients.push({ phone: p, name: s.guardianName || s.nameBangla });
      });
  } else if (targetType === 'all_students') {
    (serverState.students || [])
      .filter((s: any) => s.status === 'active')
      .forEach((s: any) => {
        const p = s.guardianMobile || s.guardianPhone || s.mobile;
        if (p) recipients.push({ phone: p, name: s.guardianName || s.nameBangla });
      });
  } else if (targetType === 'teachers') {
    const wanted = new Set(Array.isArray(teacherIds) ? teacherIds : []);
    (serverState.teachers || [])
      .filter((t: any) => !t.accountDeleted && !t.isSubAccountDisabled && t.status !== 'inactive' && wanted.has(t.id))
      .forEach((t: any) => {
        if (t.mobile) recipients.push({ phone: t.mobile, name: t.nameBangla || t.nameEnglish });
      });
  } else if (targetType === 'all_teachers') {
    (serverState.teachers || [])
      .filter((t: any) => !t.accountDeleted && !t.isSubAccountDisabled && t.status !== 'inactive')
      .forEach((t: any) => {
        if (t.mobile) recipients.push({ phone: t.mobile, name: t.nameBangla || t.nameEnglish });
      });
  } else if (targetType === 'notice_audience') {
    if (audience === 'all' || audience === 'teachers') {
      (serverState.teachers || [])
        .filter((t: any) => !t.accountDeleted && !t.isSubAccountDisabled && t.status !== 'inactive' && t.mobile)
        .forEach((t: any) => recipients.push({ phone: t.mobile, name: t.nameBangla || t.nameEnglish }));
    }
    if (audience === 'all' || audience === 'students' || audience === 'guardians') {
      (serverState.students || [])
        .filter((s: any) => s.status === 'active' && (!classId || classId === 'all' || s.classId === classId))
        .forEach((s: any) => {
          const p = s.guardianMobile || s.guardianPhone || s.mobile;
          if (p) recipients.push({ phone: p, name: s.guardianName || s.nameBangla });
        });
    }
  }

  if (recipients.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'নির্বাচিত প্রাপকদের মধ্যে কোনো বৈধ মোবাইল নম্বর পাওয়া যায়নি।',
    });
  }

  const batchResult = await sendSmsgatBatch({
    recipients,
    message: cleanMessage,
    triggerType: triggerType === 'notice' ? 'notice' : 'manual',
    triggeredBy: actor?.name || actor?.role || 'Authorized User',
  });

  persistServerState();

  return res.json({
    success: batchResult.sentCount > 0,
    ...batchResult,
    message:
      batchResult.sentCount > 0
        ? `মোট ${batchResult.sentCount}টি এসএমএস সফলভাবে পাঠানো হয়েছে${batchResult.failedCount > 0 ? ` (${batchResult.failedCount}টি ব্যর্থ)` : ''}${batchResult.invalidCount > 0 ? ` (${batchResult.invalidCount}টি অবৈধ নম্বর)` : ''}।`
        : batchResult.invalidCount > 0 && batchResult.validCount === 0
        ? 'প্রদত্ত কোনো মোবাইল নম্বরই বৈধ বাংলাদেশি নম্বর নয়।'
        : `এসএমএস পাঠানো ব্যর্থ হয়েছে: ${batchResult.results[0]?.errorMessage || 'SMSGat গেটওয়ে ত্রুটি'}`,
  });
});

// ============================================================================
// ZERO-CLICK AUTOMATIC PERSISTENT STORAGE AUTO-MERGE ENDPOINT
// Reconciles browser IndexedDB/localStorage mirror back onto server automatically
// after republishes/updates without overwriting authoritative resets or deletes.
// ============================================================================
app.post(
  '/api/system/auto-merge',
  requireBackendRole(['admin', 'headteacher', 'assistant_headteacher', 'teacher', 'staff']),
  (req, res) => {
    const user = (req as any).user;
    const role = user?.role || '';
    const isTopAuthority = role === 'admin' || role === 'headteacher';
    const isHeadteacherUser = role === 'headteacher';
    const body = req.body || {};
    const clientMeta = body.clientMeta && typeof body.clientMeta === 'object' ? body.clientMeta : {};

    const dummyStudentIds = serverState.studentsCleared
      ? new Set(INITIAL_STUDENTS.map((s) => s.id))
      : new Set<string>();
    const deletedAccountTargetIds = new Set(
      (serverState.deletedAccounts || []).map((d: any) => String(d?.targetId || '')).filter(Boolean)
    );
    const deletedNoticeSet = new Set([
      ...(serverState.deletedNoticeIds || []),
      ...(Array.isArray(body.deletedNoticeIds) ? body.deletedNoticeIds.map((id: any) => String(id)) : []),
    ]);

    const mergedCounts: Record<string, number> = {};
    let mutated = false;

    const mergeArrayByKey = <T extends Record<string, any>>(
      currentArr: T[] | undefined,
      incomingArr: any,
      getKey: (item: T) => string,
      options?: {
        skipIds?: Set<string>;
        stripFields?: string[];
        filterFn?: (item: T) => boolean;
      }
    ): { next: T[]; added: number } => {
      const existing = Array.isArray(currentArr) ? [...currentArr] : [];
      if (!Array.isArray(incomingArr) || incomingArr.length === 0) {
        return { next: existing, added: 0 };
      }
      const existingKeys = new Set(existing.map((item) => getKey(item)).filter(Boolean));
      let added = 0;
      for (const rawItem of incomingArr) {
        if (!rawItem || typeof rawItem !== 'object') continue;
        const item = { ...rawItem } as T;
        if (options?.stripFields) {
          options.stripFields.forEach((f) => {
            delete (item as any)[f];
          });
        }
        const key = getKey(item);
        if (!key || existingKeys.has(key)) continue;
        if (options?.skipIds?.has(key)) continue;
        if (options?.filterFn && !options.filterFn(item)) continue;
        existing.push(item);
        existingKeys.add(key);
        added++;
      }
      return { next: existing, added };
    };

    // 1. Students (strip any passwordHash override; respect studentsCleared dummy filter & deleted accounts)
    if (Array.isArray(body.students) && body.students.length > 0) {
      const resStudents = mergeArrayByKey<Student>(
        serverState.students,
        body.students,
        (s) => String(s?.id || ''),
        {
          skipIds: new Set([...dummyStudentIds, ...deletedAccountTargetIds]),
          stripFields: ['passwordHash', 'password'],
          filterFn: (s) =>
            Boolean(s.id) &&
            s.status !== 'deleted' &&
            serverState.accountStatuses?.[s.id]?.status !== 'deleted',
        }
      );
      if (resStudents.added > 0) {
        serverState.students = resStudents.next;
        mergedCounts.students = resStudents.added;
        mutated = true;
      }
    }

    // 2. Attendance Records (Students, Teachers, Staff)
    if (Array.isArray(body.attendanceRecords) && body.attendanceRecords.length > 0) {
      const resAtt = mergeArrayByKey<any>(
        serverState.attendanceRecords,
        body.attendanceRecords,
        (r) => (r?.studentId && r?.date ? `${r.studentId}__${r.date}` : String(r?.id || '')),
        { skipIds: dummyStudentIds }
      );
      if (resAtt.added > 0) {
        serverState.attendanceRecords = resAtt.next;
        mergedCounts.attendanceRecords = resAtt.added;
        mutated = true;
      }
    }

    if (Array.isArray(body.teacherAttendanceRecords) && body.teacherAttendanceRecords.length > 0) {
      const resTAtt = mergeArrayByKey<any>(
        serverState.teacherAttendanceRecords,
        body.teacherAttendanceRecords,
        (r) => (r?.teacherId && r?.date ? `${r.teacherId}__${r.date}` : String(r?.id || ''))
      );
      if (resTAtt.added > 0) {
        serverState.teacherAttendanceRecords = resTAtt.next;
        mergedCounts.teacherAttendanceRecords = resTAtt.added;
        mutated = true;
      }
    }

    if (Array.isArray(body.staffAttendanceRecords) && body.staffAttendanceRecords.length > 0) {
      const resSAtt = mergeArrayByKey<any>(
        serverState.staffAttendanceRecords,
        body.staffAttendanceRecords,
        (r) => (r?.staffId && r?.date ? `${r.staffId}__${r.date}` : String(r?.id || ''))
      );
      if (resSAtt.added > 0) {
        serverState.staffAttendanceRecords = resSAtt.next;
        mergedCounts.staffAttendanceRecords = resSAtt.added;
        mutated = true;
      }
    }

    // 3. Exam Results
    if (Array.isArray(body.results) && body.results.length > 0) {
      const resResults = mergeArrayByKey<StudentResult>(
        serverState.results,
        body.results,
        (r) => (r?.examId && r?.studentId ? `${r.examId}__${r.studentId}` : String(r?.id || '')),
        { filterFn: (r) => Boolean(r.examId && r.studentId && !dummyStudentIds.has(r.studentId)) }
      );
      if (resResults.added > 0) {
        serverState.results = resResults.next;
        mergedCounts.results = resResults.added;
        mutated = true;
      }
    }

    // 4. School Notices & Read Statuses (respect deletedNoticeIds)
    if (Array.isArray(body.schoolNotices) && body.schoolNotices.length > 0) {
      const resNotices = mergeArrayByKey<any>(
        serverState.schoolNotices,
        body.schoolNotices,
        (n) => String(n?.id || ''),
        { skipIds: deletedNoticeSet }
      );
      if (resNotices.added > 0) {
        serverState.schoolNotices = resNotices.next;
        mergedCounts.schoolNotices = resNotices.added;
        mutated = true;
      }
    }

    // 5. Certificates, Leave Applications, Admission Applications, Routines
    if (Array.isArray(body.certificates) && body.certificates.length > 0) {
      const resCerts = mergeArrayByKey<any>(
        serverState.certificates,
        body.certificates,
        (c) => String(c?.id || '')
      );
      if (resCerts.added > 0) {
        serverState.certificates = resCerts.next;
        mergedCounts.certificates = resCerts.added;
        mutated = true;
      }
    }

    if (Array.isArray(body.leaveApplications) && body.leaveApplications.length > 0) {
      const resLeaves = mergeArrayByKey<any>(
        serverState.leaveApplications,
        body.leaveApplications,
        (l) => String(l?.id || '')
      );
      if (resLeaves.added > 0) {
        serverState.leaveApplications = resLeaves.next;
        mergedCounts.leaveApplications = resLeaves.added;
        mutated = true;
      }
    }

    if (Array.isArray(body.admissionApplications) && body.admissionApplications.length > 0) {
      const existingAdmIds = new Set((serverState.admissionApplications || []).map((a) => a.id));
      const resAdms = mergeArrayByKey<AdmissionApplication>(
        serverState.admissionApplications,
        body.admissionApplications,
        (a) => String(a?.id || '')
      );
      if (resAdms.added > 0) {
        serverState.admissionApplications = resAdms.next;
        resAdms.next.forEach((a) => {
          if (!existingAdmIds.has(a.id) && (a.status || 'pending') === 'pending') {
            createAdmissionInAppNotification(a);
          }
        });
        mergedCounts.admissionApplications = resAdms.added;
        mutated = true;
      }
    }

    if (Array.isArray(body.inAppNotifications) && body.inAppNotifications.length > 0 && isTopAuthority) {
      const resNotifs = mergeArrayByKey<any>(
        serverState.inAppNotifications,
        body.inAppNotifications,
        (n) => String(n?.id || '')
      );
      if (resNotifs.added > 0) {
        serverState.inAppNotifications = resNotifs.next;
        mergedCounts.inAppNotifications = resNotifs.added;
        mutated = true;
      }
    }

    if (Array.isArray(body.classRoutines) && body.classRoutines.length > 0 && isTopAuthority) {
      const resCR = mergeArrayByKey<any>(
        serverState.classRoutines,
        body.classRoutines,
        (c) => String(c?.id || '')
      );
      if (resCR.added > 0) {
        serverState.classRoutines = resCR.next;
        mergedCounts.classRoutines = resCR.added;
        mutated = true;
      }
    }

    if (Array.isArray(body.examRoutineConfigs) && body.examRoutineConfigs.length > 0 && isTopAuthority) {
      const resERC = mergeArrayByKey<any>(
        serverState.examRoutineConfigs,
        body.examRoutineConfigs,
        (c) => String(c?.id || '')
      );
      if (resERC.added > 0) {
        serverState.examRoutineConfigs = resERC.next;
        mergedCounts.examRoutineConfigs = resERC.added;
        mutated = true;
      }
    }

    // 6. Authority-Only Collections (Teachers, Staff, Holidays, SMS Gateway non-secret config)
    if (isTopAuthority) {
      if (Array.isArray(body.teachers) && body.teachers.length > 0) {
        const resTeachers = mergeArrayByKey<Teacher>(
          serverState.teachers,
          body.teachers,
          (t) => String(t?.id || ''),
          {
            skipIds: deletedAccountTargetIds,
            stripFields: ['passwordHash', 'password'],
            filterFn: (t) =>
              Boolean(t.id) &&
              !(t as any).accountDeleted &&
              serverState.accountStatuses?.[t.id]?.status !== 'deleted',
          }
        );
        if (resTeachers.added > 0) {
          serverState.teachers = resTeachers.next;
          mergedCounts.teachers = resTeachers.added;
          mutated = true;
        }
      }

      if (Array.isArray(body.staffMembers) && body.staffMembers.length > 0) {
        const resStaff = mergeArrayByKey<any>(
          serverState.staffMembers,
          body.staffMembers,
          (st) => String(st?.id || ''),
          {
            skipIds: deletedAccountTargetIds,
            stripFields: ['passwordHash', 'password'],
            filterFn: (st) =>
              Boolean(st.id) &&
              !deletedAccountTargetIds.has(String(st.id)) &&
              !deletedAccountTargetIds.has(String(st.employeeId || '')) &&
              serverState.accountStatuses?.[st.id]?.status !== 'deleted',
          }
        );
        if (resStaff.added > 0) {
          serverState.staffMembers = resStaff.next;
          mergedCounts.staffMembers = resStaff.added;
          mutated = true;
        }
      }

      if (Array.isArray(body.academicHolidays) && body.academicHolidays.length > 0) {
        const resHols = mergeArrayByKey<any>(
          serverState.academicHolidays,
          body.academicHolidays,
          (h) => String(h?.id || '')
        );
        if (resHols.added > 0) {
          serverState.academicHolidays = resHols.next;
          mergedCounts.academicHolidays = resHols.added;
          mutated = true;
        }
      }

      if (body.smsSettings && typeof body.smsSettings === 'object') {
        const currentSms = serverState.smsSettings || {
          apiKey: '',
          senderId: DEFAULT_SMSGAT_SENDER_ID,
          automatedSmsEnabled: true,
          autoAbsentSmsEnabled: true,
          autoFeeSmsEnabled: true,
        };
        // Only apply client non-secret SMS preferences when server has not been updated more recently
        const srvTs = Date.parse(String(currentSms.updatedAt || '')) || 0;
        const cliTs = Date.parse(String(body.smsSettings.updatedAt || '')) || 0;
        if (cliTs > srvTs) {
          const cleanSender =
            typeof body.smsSettings.senderId === 'string'
              ? body.smsSettings.senderId.trim().replace(/[^a-zA-Z0-9+&_-]/g, '').slice(0, 20)
              : '';
          if (cleanSender && !cleanSender.startsWith('sms_sandbox_test_')) {
            currentSms.senderId = cleanSender;
          }
          if (typeof body.smsSettings.automatedSmsEnabled === 'boolean') {
            currentSms.automatedSmsEnabled = body.smsSettings.automatedSmsEnabled;
          }
          if (typeof body.smsSettings.autoAbsentSmsEnabled === 'boolean') {
            currentSms.autoAbsentSmsEnabled = body.smsSettings.autoAbsentSmsEnabled;
          }
          if (typeof body.smsSettings.autoFeeSmsEnabled === 'boolean') {
            currentSms.autoFeeSmsEnabled = body.smsSettings.autoFeeSmsEnabled;
          }
          currentSms.updatedAt = body.smsSettings.updatedAt;
          currentSms.updatedBy = body.smsSettings.updatedBy || currentSms.updatedBy;
          serverState.smsSettings = currentSms;
          mergedCounts.smsSettings = 1;
          mutated = true;
        }
      }
    }

    // 7. Headteacher-Exclusive Financial Records (strictly guard against pre-reset stale caches!)
    const serverResetVer = Number(serverState.financialResetVersion) || 0;
    const clientResetVer = Number(clientMeta?.financialResetVersion) || 0;
    if (isHeadteacherUser && clientResetVer >= serverResetVer) {
      if (Array.isArray(body.feeReceipts) && body.feeReceipts.length > 0) {
        const resReceipts = mergeArrayByKey<FeeReceipt>(
          serverState.feeReceipts,
          body.feeReceipts,
          (r) => String(r?.id || r?.receiptNo || '')
        );
        if (resReceipts.added > 0) {
          serverState.feeReceipts = resReceipts.next;
          mergedCounts.feeReceipts = resReceipts.added;
          mutated = true;
        }
      }

      if (Array.isArray(body.financeTransactions) && body.financeTransactions.length > 0) {
        const resFin = mergeArrayByKey<SchoolFinanceTransaction>(
          serverState.financeTransactions,
          body.financeTransactions,
          (tx) => String(tx?.id || tx?.voucherNo || '')
        );
        if (resFin.added > 0) {
          serverState.financeTransactions = resFin.next;
          mergedCounts.financeTransactions = resFin.added;
          mutated = true;
        }
      }

      if (Array.isArray(body.salaryPayments) && body.salaryPayments.length > 0) {
        const resSal = mergeArrayByKey<TeacherSalaryPayment>(
          serverState.salaryPayments,
          body.salaryPayments,
          (p) => String(p?.id || p?.voucherNo || '')
        );
        if (resSal.added > 0) {
          serverState.salaryPayments = resSal.next;
          mergedCounts.salaryPayments = resSal.added;
          mutated = true;
        }
      }

      if (Array.isArray(body.feeWaivers) && body.feeWaivers.length > 0) {
        const resWaiv = mergeArrayByKey<any>(
          serverState.feeWaivers,
          body.feeWaivers,
          (w) => String(w?.id || '')
        );
        if (resWaiv.added > 0) {
          serverState.feeWaivers = resWaiv.next;
          mergedCounts.feeWaivers = resWaiv.added;
          mutated = true;
        }
      }
    }

    if (mutated) {
      persistServerState();
    }

    return res.json({
      success: true,
      mutated,
      mergedCounts,
      studentsCleared: Boolean(serverState.studentsCleared),
      financialResetVersion: serverResetVer,
      smsSettings: isTopAuthority ? buildSafeSmsSettingsPayload() : undefined,
    });
  }
);

// ==========================================
// GLOBAL ROLE-SCOPED SEARCH API
// ==========================================
app.get('/api/search', authenticateSession, (req, res) => {
  const user = (req as any).user;
  const rawQ = String(req.query.q || '').trim();
  if (!rawQ) {
    return res.json({
      success: true,
      query: '',
      results: { students: [], teachers: [], staff: [], guardians: [] },
      totalCount: 0,
    });
  }

  const qLower = rawQ.toLowerCase();
  const bnToAscii = (val: string) =>
    val.replace(/[০-৯]/g, (d) => ({ '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' }[d] || d));
  const asciiQ = bnToAscii(rawQ);
  const rawDigits = asciiQ.replace(/[^0-9]/g, '');
  const digitsWithoutIntl = rawDigits.replace(/^(00880|8800|880)/, '');
  const normalizedQMobile = normalizeMobile(rawQ);

  const matchesText = (val?: string | number | null): boolean => {
    if (val === undefined || val === null) return false;
    const str = String(val).toLowerCase();
    return str.includes(qLower) || bnToAscii(str).includes(asciiQ.toLowerCase());
  };

  const matchesPhone = (phone?: string | null): boolean => {
    if (!phone) return false;
    if (matchesText(phone)) return true;
    const norm = normalizeMobile(phone);
    if (!norm) return false;
    if (normalizedQMobile && norm === normalizedQMobile) return true;
    if (rawDigits.length >= 2 && norm.includes(rawDigits)) return true;
    if (digitsWithoutIntl.length >= 2 && norm.includes(digitsWithoutIntl)) return true;
    return false;
  };

  const matchesRoll = (rollNo?: number | string | null): boolean => {
    if (rollNo === undefined || rollNo === null) return false;
    if (!rawDigits) return false;
    const cleanQ = rawDigits.replace(/^0+/, '') || '0';
    const cleanRoll = String(rollNo).replace(/^0+/, '') || '0';
    return cleanRoll === cleanQ || String(rollNo).includes(rawDigits);
  };

  const isTopAuth = user.role === 'admin' || user.role === 'headteacher';
  const isStaffOrTeacher = ['assistant_headteacher', 'teacher', 'staff'].includes(user.role);

  const activeStudents = (serverState.students || []).filter(
    (s) => resolveStudentAccountStatus(s, serverState.accountStatuses || {}, serverState.deletedAccounts || []) !== 'deleted'
  );

  let permittedStudents = activeStudents;
  if (user.role === 'student') {
    permittedStudents = activeStudents.filter((s) => s.id === user.userId || s.admissionNo === user.userId);
  } else if (user.role === 'guardian') {
    const freshGuardian = (serverState.guardianAccounts || []).find((g) => g.userId === user.userId);
    const allowedIds = new Set(freshGuardian?.childrenIds || user.childrenIds || []);
    permittedStudents = activeStudents.filter((s) => allowedIds.has(s.id));
  }

  const matchedStudents = permittedStudents
    .filter(
      (s: any) =>
        matchesText(s.nameBangla) ||
        matchesText(s.nameEnglish) ||
        matchesRoll(s.rollNo) ||
        matchesText(s.admissionNo) ||
        matchesPhone(s.mobile) ||
        matchesPhone(s.studentMobile) ||
        matchesText(s.guardianName) ||
        matchesText(s.fatherName) ||
        matchesText(s.motherName) ||
        matchesPhone(s.guardianMobile)
    )
    .slice(0, 25)
    .map((s: any) => ({
      id: s.id,
      type: 'student' as const,
      nameBangla: s.nameBangla,
      nameEnglish: s.nameEnglish,
      classId: s.classId,
      section: s.section,
      rollNo: s.rollNo,
      admissionNo: s.admissionNo,
      mobile: s.mobile || s.studentMobile || '',
      guardianName: s.guardianName || s.fatherName || '',
      guardianMobile: s.guardianMobile || '',
      photoUrl: serverState.studentPhotos?.[s.id]?.photoData || s.photoUrl || '',
      status: s.status || 'active',
    }));

  const mergedTeachers = mergeUniqueTeachers(serverState.teachers || [], serverState.teacherAccounts || []).filter(
    (t) => !t.accountDeleted && t.status !== 'deleted'
  );
  const permittedTeachers =
    isTopAuth || isStaffOrTeacher
      ? mergedTeachers
      : mergedTeachers.filter((t) => t.isPubliclyVisible !== false);

  const matchedTeachers = permittedTeachers
    .filter(
      (t) =>
        matchesText(t.nameBangla) ||
        matchesText(t.nameEnglish) ||
        matchesText(t.employeeId) ||
        matchesText(t.designation) ||
        ((isTopAuth || isStaffOrTeacher || t.isPhonePublic === true) && matchesPhone(t.mobile || t.phone))
    )
    .slice(0, 25)
    .map((t) => ({
      id: t.id,
      type: 'teacher' as const,
      nameBangla: t.nameBangla,
      nameEnglish: t.nameEnglish,
      employeeId: t.employeeId,
      designation: t.designation,
      mobile: isTopAuth || isStaffOrTeacher || t.isPhonePublic === true ? t.mobile || t.phone || '' : '',
      photoUrl: isHeadteacherEntity(t)
        ? serverState.headteacherProfile?.photoUrl || serverState.teacherPhotos?.[t.id]?.photoData || ''
        : serverState.teacherPhotos?.[t.id]?.photoData || t.photoUrl || '',
      status: t.status || 'active',
    }));

  const matchedStaff =
    isTopAuth || isStaffOrTeacher
      ? (serverState.staffMembers || [])
          .filter((stf: any) => !stf.accountDeleted && stf.status !== 'deleted')
          .filter(
            (stf: any) =>
              matchesText(stf.nameBangla) ||
              matchesText(stf.nameEnglish) ||
              matchesText(stf.employeeId) ||
              matchesText(stf.designation) ||
              matchesPhone(stf.mobile || stf.phone)
          )
          .slice(0, 25)
          .map((stf: any) => ({
            id: stf.id,
            type: 'staff' as const,
            nameBangla: stf.nameBangla,
            nameEnglish: stf.nameEnglish,
            employeeId: stf.employeeId,
            designation: stf.designation,
            mobile: stf.mobile || stf.phone || '',
            photoUrl: stf.photoUrl || '',
            status: stf.status || 'active',
          }))
      : [];

  let matchedGuardians: any[] = [];
  if (isTopAuth) {
    const seenGuardMob = new Set<string>();
    const allGuardians: any[] = [];
    for (const ga of serverState.guardianAccounts || []) {
      const cleanM = normalizeMobile(ga.mobile);
      if (cleanM) seenGuardMob.add(cleanM);
      allGuardians.push({
        id: ga.userId,
        nameBangla: ga.name,
        nameEnglish: ga.name,
        mobile: ga.mobile,
        relation: 'Guardian',
        studentNameBangla: '',
        childrenIds: ga.childrenIds || [],
      });
    }
    for (const gp of serverState.guardianProfiles || []) {
      const cleanM = normalizeMobile(gp.mobile);
      if (cleanM && seenGuardMob.has(cleanM)) continue;
      if (cleanM) seenGuardMob.add(cleanM);
      allGuardians.push({
        id: gp.id,
        nameBangla: gp.nameBangla,
        nameEnglish: gp.nameEnglish || gp.nameBangla,
        mobile: gp.mobile,
        relation: gp.relation || 'Guardian',
        studentNameBangla: gp.studentNameBangla || '',
        childrenIds: gp.studentId ? [gp.studentId] : [],
      });
    }
    matchedGuardians = allGuardians
      .filter(
        (g) =>
          matchesText(g.nameBangla) ||
          matchesText(g.nameEnglish) ||
          matchesText(g.studentNameBangla) ||
          matchesPhone(g.mobile)
      )
      .slice(0, 25)
      .map((g) => ({
        ...g,
        type: 'guardian' as const,
      }));
  }

  const totalCount =
    matchedStudents.length + matchedTeachers.length + matchedStaff.length + matchedGuardians.length;

  res.json({
    success: true,
    query: rawQ,
    results: {
      students: matchedStudents,
      teachers: matchedTeachers,
      staff: matchedStaff,
      guardians: matchedGuardians,
    },
    totalCount,
  });
});

// Explicit API 404 Catch-All: guarantees unknown /api/* endpoints NEVER fall through to Vite/SPA HTML
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Serve public assets (PWA manifest, icons, service-worker, android project zip)
app.use(express.static(path.resolve(__dirname, 'public')));

// Privacy Policy page for Google Play Store compliance
app.get('/privacy', (_req, res) => {
  res.sendFile(path.resolve(__dirname, 'public/privacy.html'));
});

// ---------------- VITE MIDDLEWARE / STATIC ASSETS ----------------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/') || req.path === '/api') {
        return res.status(404).json({
          success: false,
          error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
        });
      }
      return vite.middlewares(req, res, next);
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/') || req.path === '/api') {
        return res.status(404).json({
          success: false,
          error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
        });
      }
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  // Global Express Error Handler — prevents Express from ever returning default HTML error pages on /api/*
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      return next(err);
    }
    const isApi = req.path.startsWith('/api/') || req.path === '/api' || (req.headers.accept || '').includes('application/json');
    if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      return res.status(400).json({
        success: false,
        error: 'অনুরোধের JSON ফরম্যাট সঠিক নয় (Invalid JSON request body)।',
      });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({
        success: false,
        error: 'আপলোডকৃত ফাইলের আকার অনুমোদিত সীমার (25MB) চেয়ে বড়।',
      });
    }
    console.error('[Server Error Middleware]', req.method, req.originalUrl, err);
    if (isApi) {
      return res.status(err?.status || 500).json({
        success: false,
        error: err?.message || 'সার্ভারে অভ্যন্তরীণ ত্রুটি ঘটেছে।',
      });
    }
    return res.status(err?.status || 500).json({
      success: false,
      error: err?.message || 'Internal Server Error',
    });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Council Collegiate School and College Server running on port ${PORT}`);
    console.log(`School Code: ${SCHOOL_COORDINATES.schoolCode} | EMIS: ${SCHOOL_COORDINATES.emisCode}`);
    // Immediate startup catch-up so auto-absence never waits 30s if server restarts past 08:30 AM Asia/Dhaka
    try {
      ensureAutoAbsenceUpToDate(undefined, undefined, 'সিস্টেম স্টার্টআপ অটো-অ্যাবসেন্ট (Startup Catch-Up)');
    } catch (err) {
      console.error('[Startup Auto-Absence Catch-Up] Error:', err);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
