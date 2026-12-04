import {
  getAllPersistentCollections,
  getPersistentCollection,
  savePersistentCollection,
  savePersistentCollectionsBatch,
} from './idbStorage';

/**
 * Fixed, version-independent storage prefix.
 * Never tied to preview URLs, build hashes, or temporary version flags.
 */
export const PERSISTENT_MIRROR_PREFIX = 'ccs_persistent_';

export const MIRROR_KEYS = {
  students: 'students',
  teachers: 'teachers',
  teacherAccounts: 'teacher_accounts',
  results: 'results',
  subjects: 'subjects',
  exams: 'exams',
  studentAttendance: 'student_attendance',
  teacherAttendance: 'teacher_attendance',
  staffAttendance: 'staff_attendance',
  feeReceipts: 'fee_receipts',
  financeTransactions: 'finance_transactions',
  salaryPayments: 'salary_payments',
  feeWaivers: 'fee_waivers',
  notices: 'notices',
  deletedNoticeIds: 'deleted_notice_ids',
  noticeReadMap: 'notice_read_map',
  certificates: 'certificates',
  leaveApplications: 'leave_applications',
  admissionApplications: 'admission_applications',
  staffMembers: 'staff_members',
  guardianProfiles: 'guardian_profiles',
  pendingRegistrations: 'pending_registrations',
  classRoutines: 'class_routines',
  examRoutines: 'exam_routines',
  examRoutineConfigs: 'exam_routine_configs',
  schoolProfile: 'school_profile',
  headteacherProfile: 'headteacher_profile',
  schedule: 'schedule',
  campusConfig: 'campus_config',
  academicHolidays: 'academic_holidays',
  holidayDocuments: 'holiday_documents',
  weeklyHolidayPolicy: 'weekly_holiday_policy',
  smsSettings: 'sms_settings',
  accountStatuses: 'account_statuses',
  deletedAccounts: 'deleted_accounts',
  auditLogs: 'audit_logs',
  managedDocuments: 'managed_documents',
  pendingProfileSubmissions: 'pending_profile_submissions',
  profileNotifications: 'profile_notifications',
  inAppNotifications: 'in_app_notifications',
  financialResetVersion: 'financial_reset_version',
  studentsCleared: 'students_cleared',
} as const;

export function getMirrorStorageKey(key: string): string {
  return `${PERSISTENT_MIRROR_PREFIX}${key}`;
}

export function readMirrorJson<T>(
  key: string,
  legacyLocalStorageKeys: string[],
  fallback: T
): T {
  if (typeof window === 'undefined') return fallback;
  const fixedKey = getMirrorStorageKey(key);
  try {
    const fixedRaw = window.localStorage.getItem(fixedKey);
    if (fixedRaw !== null && fixedRaw !== undefined) {
      return JSON.parse(fixedRaw) as T;
    }
  } catch {
    // ignore corrupt JSON and try legacy keys
  }

  for (const legKey of legacyLocalStorageKeys) {
    try {
      const legRaw = window.localStorage.getItem(legKey);
      if (legRaw !== null && legRaw !== undefined) {
        const parsed = JSON.parse(legRaw) as T;
        // One-time silent migration into the fixed persistent key
        try {
          window.localStorage.setItem(fixedKey, JSON.stringify(parsed));
        } catch {}
        return parsed;
      }
    } catch {
      // continue checking next legacy key
    }
  }

  return fallback;
}

export function writeMirrorLocalStorage(key: string, value: any): void {
  if (typeof window === 'undefined') return;
  const fixedKey = getMirrorStorageKey(key);
  try {
    window.localStorage.setItem(fixedKey, JSON.stringify(value));
  } catch {
    // Handle QuotaExceededError gracefully; IndexedDB continues storing full dataset
  }
}

export function writeMirrorSyncAndIdb(key: string, value: any): void {
  writeMirrorLocalStorage(key, value);
  savePersistentCollection(key, value).catch(() => {});
}

export async function writeMirrorBatch(
  entries: Array<{ key: string; value: any }>
): Promise<void> {
  entries.forEach(({ key, value }) => {
    writeMirrorLocalStorage(key, value);
  });
  await savePersistentCollectionsBatch(entries);
}

export async function readAllMirrorFromIdb(): Promise<Record<string, any>> {
  return getAllPersistentCollections();
}

export async function readMirrorFromIdb<T = any>(key: string): Promise<T | null> {
  return getPersistentCollection<T>(key);
}

/**
 * Deterministic ID-based collection merge.
 * Preserves server fields as primary on conflict unless client item has a newer updatedAt/verifiedAt,
 * while guaranteeing no non-deleted local/IndexedDB item is dropped if missing on a fresh server.
 */
export function mergeRecordsById<T extends Record<string, any>>(
  serverItems: T[] | null | undefined,
  localItems: T[] | null | undefined,
  getKey: (item: T) => string,
  deletedIds?: Set<string>
): T[] {
  const map = new Map<string, T>();
  const isDeleted = (item: T, id: string) =>
    Boolean(deletedIds?.has(id) || (item as any)?.accountDeleted || (item as any)?.status === 'deleted');

  if (Array.isArray(localItems)) {
    for (const item of localItems) {
      if (!item || typeof item !== 'object') continue;
      const k = getKey(item);
      if (!k || deletedIds?.has(k)) continue;
      map.set(k, item);
    }
  }

  if (Array.isArray(serverItems)) {
    for (const item of serverItems) {
      if (!item || typeof item !== 'object') continue;
      const k = getKey(item);
      if (!k) continue;
      if (isDeleted(item, k) && deletedIds?.has(k)) {
        map.delete(k);
        continue;
      }
      const existing = map.get(k);
      if (!existing) {
        map.set(k, item);
      } else {
        const srvTs = Date.parse(String(item.updatedAt || item.verifiedAt || item.createdAt || '')) || 0;
        const locTs = Date.parse(String(existing.updatedAt || existing.verifiedAt || existing.createdAt || '')) || 0;
        if (locTs > srvTs) {
          map.set(k, { ...item, ...existing });
        } else {
          map.set(k, { ...existing, ...item });
        }
      }
    }
  }

  return Array.from(map.values());
}

/**
 * Merge student/teacher/staff attendance records cleanly without wiping local scans
 * that have not yet been uploaded to a freshly restarted server.
 */
export function mergeAttendanceLists<T extends Record<string, any>>(
  serverRecords: T[] | null | undefined,
  localRecords: T[] | null | undefined,
  entityKey: 'studentId' | 'teacherId' | 'staffId'
): T[] {
  const map = new Map<string, T>();
  const makeKey = (r: T) => {
    const eid = String(r?.[entityKey] || '').trim();
    const d = String(r?.date || '').trim();
    return eid && d ? `${eid}__${d}` : String(r?.id || '');
  };

  if (Array.isArray(localRecords)) {
    for (const r of localRecords) {
      if (!r || typeof r !== 'object') continue;
      const k = makeKey(r);
      if (k) map.set(k, r);
    }
  }

  if (Array.isArray(serverRecords)) {
    for (const r of serverRecords) {
      if (!r || typeof r !== 'object') continue;
      const k = makeKey(r);
      if (!k) continue;
      const existing = map.get(k);
      if (!existing) {
        map.set(k, r);
      } else {
        const srvTs = Date.parse(String(r.verifiedAt || r.updatedAt || '')) || 0;
        const locTs = Date.parse(String(existing.verifiedAt || existing.updatedAt || '')) || 0;
        // Prefer manual/QR check-in over stale auto-absence if timestamps tie
        if (locTs > srvTs && existing.verifiedBy !== 'auto_absence') {
          map.set(k, { ...r, ...existing });
        } else {
          map.set(k, { ...existing, ...r });
        }
      }
    }
  }

  return Array.from(map.values());
}
