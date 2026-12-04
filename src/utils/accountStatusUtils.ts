import type {
  Student,
  Teacher,
  StaffMember,
  GuardianProfile,
  PendingRegistration,
  DeletedAccountRecord,
} from '../types.ts';

export type ResolvedAccountStatus =
  | 'active'
  | 'inactive'
  | 'suspended'
  | 'pending'
  | 'archived'
  | 'deleted';

export interface AccountStatusEntry {
  isActive?: boolean;
  status?: string;
  reason?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface TeacherAccountLite {
  id: string;
  teacherId: string;
  name: string;
  mobile: string;
  isActive: boolean;
  status?: string;
  permissions?: string[];
  createdAt?: string;
}

export interface GuardianAccountLite {
  userId?: string;
  id?: string;
  name?: string;
  nameBangla?: string;
  nameEnglish?: string;
  mobile?: string;
  status?: string;
  linkingStatus?: string;
  childrenIds?: string[];
  studentId?: string;
}

export interface ActiveStatusSummary {
  activeStudents: number;
  totalStudentRecords: number;
  activeTeachers: number; // Active non-headteacher teachers (mutually exclusive from Headteacher)
  activeTeachingFacultyTotal: number; // Active teachers including Headteacher (for attendance/roster totals)
  activeGuardians: number;
  activeStaff: number;
  activeAdmin: number;
  activeHeadteacher: number;
  inactiveAccounts: number;
  pendingApprovalAccounts: number;
  suspendedAccounts: number;
  archivedDeletedAccounts: number;
  totalActiveAccounts: number;
}

const BENGALI_TO_ASCII_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export const DUPLICATE_MOBILE_ERROR = 'Already have an account with this mobile number.';

export function normalizeMobile(mobile?: string): string {
  const ascii = String(mobile || '').replace(/[০-৯]/g, (d) => BENGALI_TO_ASCII_DIGITS[d] || d);
  let digits = ascii.replace(/[^0-9]/g, '');
  if (digits.startsWith('0088001') && digits.length === 16) {
    digits = digits.slice(5);
  } else if (digits.startsWith('008801') && digits.length === 15) {
    digits = digits.slice(4);
  } else if (digits.startsWith('88001') && digits.length === 14) {
    digits = digits.slice(3);
  } else if (digits.startsWith('8801') && digits.length === 13) {
    digits = digits.slice(2);
  } else if (digits.startsWith('1') && digits.length === 10) {
    digits = `0${digits}`;
  }
  return digits;
}

export function isHeadteacherEntity(t: Partial<Teacher> | any): boolean {
  if (!t) return false;
  const cleanMob = normalizeMobile(t.mobile || t.phone);
  return (
    t.id === 't-1' ||
    t.id === 'ht-sohel-rana' ||
    t.role === 'headteacher' ||
    t.employeeId === 'CCS-EMP-001' ||
    cleanMob === '01324221733'
  );
}

export function resolveStudentAccountStatus(
  student: Student,
  accountStatuses: Record<string, AccountStatusEntry> = {},
  deletedAccounts: DeletedAccountRecord[] = []
): ResolvedAccountStatus {
  const statusRec = accountStatuses[student.id] || accountStatuses[student.admissionNo];
  const rawStudentStatus = String(student.status || 'active').toLowerCase();
  const rawRecStatus = String(statusRec?.status || '').toLowerCase();

  const inDeleted = (deletedAccounts || []).some(
    (d) => d.targetType === 'student' && d.targetId === student.id
  );

  if ((student as any).accountDeleted === true || rawStudentStatus === 'deleted' || rawRecStatus === 'deleted') {
    return 'deleted';
  }
  if (
    rawRecStatus === 'archived' ||
    rawStudentStatus === 'archived' ||
    rawStudentStatus === 'graduated' ||
    rawStudentStatus === 'transferred' ||
    rawStudentStatus === 'withdrawn' ||
    (inDeleted && rawRecStatus !== 'active')
  ) {
    return 'archived';
  }
  if (rawRecStatus === 'suspended' || rawStudentStatus === 'suspended') {
    return 'suspended';
  }
  if (rawRecStatus === 'pending' || rawStudentStatus === 'pending') {
    return 'pending';
  }
  if (
    rawRecStatus === 'inactive' ||
    statusRec?.isActive === false ||
    rawStudentStatus === 'inactive'
  ) {
    return 'inactive';
  }
  return 'active';
}

export function resolveTeacherAccountStatus(
  teacher: Teacher,
  accountStatuses: Record<string, AccountStatusEntry> = {},
  deletedAccounts: DeletedAccountRecord[] = [],
  teacherAccounts: TeacherAccountLite[] = []
): ResolvedAccountStatus {
  const statusRec =
    accountStatuses[teacher.id] ||
    (teacher.employeeId ? accountStatuses[teacher.employeeId] : undefined);
  const rawTeacherStatus = String(teacher.status || 'active').toLowerCase();
  const rawRecStatus = String(statusRec?.status || '').toLowerCase();

  if (isHeadteacherEntity(teacher)) {
    if (rawRecStatus === 'suspended') return 'suspended';
    if (rawRecStatus === 'inactive' || statusRec?.isActive === false) return 'inactive';
    return 'active';
  }

  const cleanMob = normalizeMobile(teacher.mobile || teacher.phone);
  const inDeleted = (deletedAccounts || []).some(
    (d) =>
      d.targetType === 'teacher' &&
      (d.targetId === teacher.id ||
        (teacher.employeeId && d.employeeId === teacher.employeeId) ||
        (cleanMob && normalizeMobile(d.mobile) === cleanMob))
  );

  if (teacher.accountDeleted === true || rawTeacherStatus === 'deleted' || rawRecStatus === 'deleted') {
    return 'deleted';
  }
  if (rawRecStatus === 'archived' || rawTeacherStatus === 'archived' || (inDeleted && rawRecStatus !== 'active')) {
    return 'archived';
  }
  if (rawRecStatus === 'suspended' || rawTeacherStatus === 'suspended') {
    return 'suspended';
  }

  const linkedAcc = (teacherAccounts || []).find(
    (a) =>
      a.teacherId === teacher.id ||
      a.id === teacher.id ||
      (cleanMob && normalizeMobile(a.mobile) === cleanMob)
  );
  const linkedAccStatus = String(linkedAcc?.status || '').toLowerCase();
  if (linkedAccStatus === 'suspended') return 'suspended';
  if (linkedAccStatus === 'deleted') return 'deleted';
  if (linkedAccStatus === 'archived') return 'archived';

  if (
    rawRecStatus === 'inactive' ||
    statusRec?.isActive === false ||
    teacher.isSubAccountDisabled === true ||
    rawTeacherStatus === 'inactive' ||
    (linkedAcc && linkedAcc.isActive === false)
  ) {
    return 'inactive';
  }

  return 'active';
}

export function resolveStaffAccountStatus(
  staff: StaffMember,
  accountStatuses: Record<string, AccountStatusEntry> = {},
  deletedAccounts: DeletedAccountRecord[] = []
): ResolvedAccountStatus {
  const statusRec =
    accountStatuses[staff.id] ||
    (staff.employeeId ? accountStatuses[staff.employeeId] : undefined);
  const rawStaffStatus = String(staff.status || 'active').toLowerCase();
  const rawRecStatus = String(statusRec?.status || '').toLowerCase();
  const inDeleted = (deletedAccounts || []).some((d) => d.targetId === staff.id);

  if ((staff as any).accountDeleted === true || rawStaffStatus === 'deleted' || rawRecStatus === 'deleted') {
    return 'deleted';
  }
  if (rawRecStatus === 'archived' || rawStaffStatus === 'archived' || (inDeleted && rawRecStatus !== 'active')) {
    return 'archived';
  }
  if (rawRecStatus === 'suspended' || rawStaffStatus === 'suspended') {
    return 'suspended';
  }
  if (rawRecStatus === 'inactive' || statusRec?.isActive === false || rawStaffStatus === 'inactive') {
    return 'inactive';
  }
  return 'active';
}

export function resolveGuardianAccountStatus(
  guardian: GuardianAccountLite,
  accountStatuses: Record<string, AccountStatusEntry> = {},
  deletedAccounts: DeletedAccountRecord[] = []
): ResolvedAccountStatus {
  const gid = guardian.userId || guardian.id || '';
  const statusRec = gid ? accountStatuses[gid] : undefined;
  const rawStatus = String(guardian.status || 'active').toLowerCase();
  const rawRecStatus = String(statusRec?.status || '').toLowerCase();
  const inDeleted = gid ? (deletedAccounts || []).some((d) => d.targetId === gid) : false;

  if ((guardian as any).accountDeleted === true || rawStatus === 'deleted' || rawRecStatus === 'deleted') {
    return 'deleted';
  }
  if (rawRecStatus === 'archived' || rawStatus === 'archived' || (inDeleted && rawRecStatus !== 'active')) {
    return 'archived';
  }
  if (rawRecStatus === 'suspended' || rawStatus === 'suspended') {
    return 'suspended';
  }
  if (rawRecStatus === 'pending' || rawStatus === 'pending' || guardian.linkingStatus === 'pending') {
    return 'pending';
  }
  if (rawRecStatus === 'inactive' || statusRec?.isActive === false || rawStatus === 'inactive') {
    return 'inactive';
  }
  return 'active';
}

/**
 * Reconciles `teachers` and `teacherAccounts` without duplicating any teacher
 * who appears in both arrays (or only in `teacherAccounts`).
 */
export function mergeUniqueTeachers(
  teachers: Teacher[] = [],
  teacherAccounts: TeacherAccountLite[] = []
): Teacher[] {
  const result: Teacher[] = [];
  const seenIds = new Set<string>();
  const seenMobiles = new Set<string>();

  for (const t of teachers) {
    if (!t || !t.id) continue;
    const cleanMob = normalizeMobile(t.mobile || t.phone);
    if (seenIds.has(t.id)) continue;
    if (cleanMob && seenMobiles.has(cleanMob)) continue;
    seenIds.add(t.id);
    if (cleanMob) seenMobiles.add(cleanMob);
    result.push(t);
  }

  for (const acc of teacherAccounts) {
    if (!acc) continue;
    const tid = acc.teacherId || acc.id;
    const cleanMob = normalizeMobile(acc.mobile);
    if (!tid) continue;
    if (seenIds.has(tid) || (cleanMob && seenMobiles.has(cleanMob))) continue;
    if (cleanMob === '01324221733' || cleanMob === '01792997726') continue;

    seenIds.add(tid);
    if (cleanMob) seenMobiles.add(cleanMob);
    result.push({
      id: tid,
      employeeId: `CCS-EMP-${String(result.length + 1).padStart(3, '0')}`,
      nameBangla: acc.name,
      nameEnglish: acc.name,
      designation: 'সহকারী শিক্ষক (Assistant Teacher)',
      mobile: acc.mobile,
      email: '',
      joiningDate: (acc.createdAt || '').split('T')[0] || new Date().toISOString().split('T')[0],
      subjectsTaught: [],
      basicSalary: 20000,
      houseRent: 6000,
      medicalAllowance: 1500,
      otherAllowance: 500,
      deductions: 0,
      status: acc.isActive ? 'active' : 'inactive',
      role: 'teacher',
      isSubAccountDisabled: !acc.isActive,
      isPubliclyVisible: acc.isActive,
      permissions: {
        canMarkAttendance: true,
        canInputMarks: true,
        canCollectFees: false,
        canManageSchedule: false,
      },
    });
  }

  return result;
}

/**
 * Deduplicates guardians across `guardianAccounts` and `guardianProfiles`
 * keyed by normalized mobile (fallback to id).
 */
export function mergeUniqueGuardians(
  guardianAccounts: GuardianAccountLite[] = [],
  guardianProfiles: GuardianProfile[] = []
): GuardianAccountLite[] {
  const byKey = new Map<string, GuardianAccountLite>();

  for (const acc of guardianAccounts) {
    if (!acc) continue;
    const cleanMob = normalizeMobile(acc.mobile);
    const key = cleanMob || acc.userId || acc.id || '';
    if (!key) continue;
    byKey.set(key, { ...acc });
  }

  for (const prof of guardianProfiles) {
    if (!prof) continue;
    const cleanMob = normalizeMobile(prof.mobile);
    const key = cleanMob || prof.id || '';
    if (!key) continue;
    if (byKey.has(key)) {
      const existing = byKey.get(key)!;
      byKey.set(key, {
        ...prof,
        ...existing,
        id: existing.id || prof.id,
      });
    } else {
      byKey.set(key, { ...prof });
    }
  }

  return Array.from(byKey.values());
}

export function computeActiveStatusSummary(params: {
  students?: Student[];
  teachers?: Teacher[];
  teacherAccounts?: TeacherAccountLite[];
  staffMembers?: StaffMember[];
  guardianAccounts?: GuardianAccountLite[];
  guardianProfiles?: GuardianProfile[];
  pendingRegistrations?: PendingRegistration[];
  accountStatuses?: Record<string, AccountStatusEntry>;
  deletedAccounts?: DeletedAccountRecord[];
  adminAccount?: { userId?: string; mobile?: string; isVerified?: boolean } | null;
  headteacherAccount?: { mobile?: string; name?: string } | null;
}): ActiveStatusSummary {
  const {
    students = [],
    teachers = [],
    teacherAccounts = [],
    staffMembers = [],
    guardianAccounts = [],
    guardianProfiles = [],
    pendingRegistrations = [],
    accountStatuses = {},
    deletedAccounts = [],
    adminAccount,
    headteacherAccount,
  } = params;

  let activeStudents = 0;
  let activeTeachers = 0; // non-headteacher
  let activeHeadteacher = 0;
  let activeGuardians = 0;
  let activeStaff = 0;
  let activeAdmin = 0;
  let inactiveAccounts = 0;
  let suspendedAccounts = 0;
  let archivedDeletedAccounts = 0;
  let pendingFromEntities = 0;

  // 1. Students (deduplicated by ID)
  const seenStudentIds = new Set<string>();
  for (const s of students) {
    if (!s || !s.id || seenStudentIds.has(s.id)) continue;
    seenStudentIds.add(s.id);
    const st = resolveStudentAccountStatus(s, accountStatuses, deletedAccounts);
    if (st === 'active') activeStudents++;
    else if (st === 'inactive') inactiveAccounts++;
    else if (st === 'suspended') suspendedAccounts++;
    else if (st === 'pending') pendingFromEntities++;
    else if (st === 'archived' || st === 'deleted') archivedDeletedAccounts++;
  }

  // 2. Teachers + Headteacher (merged & deduplicated cleanly, no overlap between HT and Teachers)
  const mergedTeachers = mergeUniqueTeachers(teachers, teacherAccounts);
  let hasHeadteacherInTeachers = false;
  for (const t of mergedTeachers) {
    const st = resolveTeacherAccountStatus(t, accountStatuses, deletedAccounts, teacherAccounts);
    const isHT = isHeadteacherEntity(t);
    if (isHT) {
      hasHeadteacherInTeachers = true;
      if (st === 'active') activeHeadteacher = 1;
      else if (st === 'inactive') inactiveAccounts++;
      else if (st === 'suspended') suspendedAccounts++;
    } else {
      if (st === 'active') activeTeachers++;
      else if (st === 'inactive') inactiveAccounts++;
      else if (st === 'suspended') suspendedAccounts++;
      else if (st === 'pending') pendingFromEntities++;
      else if (st === 'archived' || st === 'deleted') archivedDeletedAccounts++;
    }
  }

  if (!hasHeadteacherInTeachers && headteacherAccount?.mobile) {
    const htStatus = accountStatuses['ht-sohel-rana'] || accountStatuses['t-1'];
    const st = String(htStatus?.status || 'active').toLowerCase();
    if (st === 'suspended') suspendedAccounts++;
    else if (st === 'inactive' || htStatus?.isActive === false) inactiveAccounts++;
    else activeHeadteacher = 1;
  }

  // 3. Dedicated Admin Account (01792997726) - strictly 1 account when active, never double-counted
  const adminUid = adminAccount?.userId || 'admin-01792997726';
  const adminStatusRec = accountStatuses[adminUid];
  const adminRaw = String(adminStatusRec?.status || 'active').toLowerCase();
  if (adminRaw === 'suspended') {
    suspendedAccounts++;
  } else if (adminRaw === 'inactive' || adminStatusRec?.isActive === false) {
    inactiveAccounts++;
  } else if (adminAccount === null) {
    // explicitly null means none
  } else {
    activeAdmin = 1;
  }

  // 4. Guardians (deduplicated across guardianAccounts & guardianProfiles)
  const uniqueGuardians = mergeUniqueGuardians(guardianAccounts, guardianProfiles);
  for (const g of uniqueGuardians) {
    const st = resolveGuardianAccountStatus(g, accountStatuses, deletedAccounts);
    if (st === 'active') activeGuardians++;
    else if (st === 'inactive') inactiveAccounts++;
    else if (st === 'suspended') suspendedAccounts++;
    else if (st === 'pending') pendingFromEntities++;
    else if (st === 'archived' || st === 'deleted') archivedDeletedAccounts++;
  }

  // 5. Staff members
  const seenStaffIds = new Set<string>();
  for (const stf of staffMembers) {
    if (!stf || !stf.id || seenStaffIds.has(stf.id)) continue;
    seenStaffIds.add(stf.id);
    const st = resolveStaffAccountStatus(stf, accountStatuses, deletedAccounts);
    if (st === 'active') activeStaff++;
    else if (st === 'inactive') inactiveAccounts++;
    else if (st === 'suspended') suspendedAccounts++;
    else if (st === 'archived' || st === 'deleted') archivedDeletedAccounts++;
  }

  // 6. Pending Approval Registrations (strictly status === 'pending', deduplicated by id/mobile)
  const seenPendingKeys = new Set<string>();
  let pendingRegsCount = 0;
  for (const reg of pendingRegistrations) {
    if (!reg || reg.status !== 'pending') continue;
    const pKey = `${reg.accountType}:${normalizeMobile(reg.mobile) || reg.id}`;
    if (seenPendingKeys.has(pKey)) continue;
    seenPendingKeys.add(pKey);
    pendingRegsCount++;
  }

  const pendingApprovalAccounts = pendingRegsCount + pendingFromEntities;
  const activeTeachingFacultyTotal = activeTeachers + activeHeadteacher;
  const totalActiveAccounts =
    activeStudents +
    activeTeachers +
    activeGuardians +
    activeStaff +
    activeAdmin +
    activeHeadteacher;

  return {
    activeStudents,
    totalStudentRecords: seenStudentIds.size,
    activeTeachers,
    activeTeachingFacultyTotal,
    activeGuardians,
    activeStaff,
    activeAdmin,
    activeHeadteacher,
    inactiveAccounts,
    pendingApprovalAccounts,
    suspendedAccounts,
    archivedDeletedAccounts,
    totalActiveAccounts,
  };
}

export interface DuplicateMobileCheckResult {
  exists: boolean;
  source?: 'admin' | 'headteacher' | 'teacher' | 'staff' | 'student' | 'guardian' | 'pending';
  matchedId?: string;
  message?: string;
}

export function findDuplicateMobileInRecords(
  rawMobile: string | undefined,
  stores: {
    adminMobile?: string;
    headteacherMobile?: string;
    teachers?: Teacher[];
    teacherAccounts?: TeacherAccountLite[];
    staffMembers?: StaffMember[];
    students?: Student[];
    guardianAccounts?: GuardianAccountLite[];
    guardianProfiles?: GuardianProfile[];
    pendingRegistrations?: PendingRegistration[];
    accountStatuses?: Record<string, AccountStatusEntry>;
    deletedAccounts?: DeletedAccountRecord[];
  },
  exclude?: {
    type?: 'student' | 'teacher' | 'staff' | 'guardian' | 'pending';
    id?: string;
  }
): DuplicateMobileCheckResult {
  const clean = normalizeMobile(rawMobile);
  if (!clean || clean.length < 10) return { exists: false };

  const adminMob = normalizeMobile(stores.adminMobile || '01792997726') || '01792997726';
  if (clean === adminMob || clean === '01792997726') {
    return { exists: true, source: 'admin', matchedId: 'admin', message: DUPLICATE_MOBILE_ERROR };
  }

  const htMob = normalizeMobile(stores.headteacherMobile || '01324221733') || '01324221733';
  if ((exclude?.type !== 'teacher' || exclude?.id !== 't-1') && (clean === htMob || clean === '01324221733')) {
    return { exists: true, source: 'headteacher', matchedId: 't-1', message: DUPLICATE_MOBILE_ERROR };
  }

  for (const acc of stores.teacherAccounts || []) {
    if (!acc) continue;
    if (exclude?.type === 'teacher' && (acc.teacherId === exclude.id || acc.id === exclude.id)) continue;
    const st = stores.accountStatuses?.[acc.teacherId]?.status;
    if (st === 'deleted') continue;
    if (normalizeMobile(acc.mobile) === clean) {
      return { exists: true, source: 'teacher', matchedId: acc.teacherId, message: DUPLICATE_MOBILE_ERROR };
    }
  }

  for (const t of stores.teachers || []) {
    if (!t) continue;
    if (exclude?.type === 'teacher' && (t.id === exclude.id || t.employeeId === exclude.id)) continue;
    if (t.accountDeleted || String(t.status || '').toLowerCase() === 'deleted') continue;
    if (normalizeMobile(t.mobile || t.phone) === clean) {
      return { exists: true, source: 'teacher', matchedId: t.id, message: DUPLICATE_MOBILE_ERROR };
    }
  }

  for (const stf of stores.staffMembers || []) {
    if (!stf) continue;
    if (exclude?.type === 'staff' && (stf.id === exclude.id || stf.employeeId === exclude.id)) continue;
    if ((stf as any).accountDeleted || String(stf.status || '').toLowerCase() === 'deleted') continue;
    if (normalizeMobile(stf.mobile || (stf as any).phone) === clean) {
      return { exists: true, source: 'staff', matchedId: stf.id, message: DUPLICATE_MOBILE_ERROR };
    }
  }

  for (const stu of stores.students || []) {
    if (!stu) continue;
    if (exclude?.type === 'student' && (stu.id === exclude.id || stu.admissionNo === exclude.id)) continue;
    const st = resolveStudentAccountStatus(stu, stores.accountStatuses || {}, stores.deletedAccounts || []);
    if (st === 'deleted') continue;
    if (normalizeMobile(stu.mobile) === clean || normalizeMobile((stu as any).studentMobile) === clean) {
      return { exists: true, source: 'student', matchedId: stu.id, message: DUPLICATE_MOBILE_ERROR };
    }
  }

  for (const g of stores.guardianAccounts || []) {
    if (!g) continue;
    if (exclude?.type === 'guardian' && (g.userId === exclude.id || g.id === exclude.id)) continue;
    if (String(g.status || '').toLowerCase() === 'deleted') continue;
    if (normalizeMobile(g.mobile) === clean) {
      return { exists: true, source: 'guardian', matchedId: g.userId || g.id, message: DUPLICATE_MOBILE_ERROR };
    }
  }

  for (const gp of stores.guardianProfiles || []) {
    if (!gp) continue;
    if (exclude?.type === 'guardian' && gp.id === exclude.id) continue;
    if (String(gp.status || '').toLowerCase() === 'deleted') continue;
    if (normalizeMobile(gp.mobile) === clean) {
      return { exists: true, source: 'guardian', matchedId: gp.id, message: DUPLICATE_MOBILE_ERROR };
    }
  }

  for (const reg of stores.pendingRegistrations || []) {
    if (!reg || reg.status !== 'pending') continue;
    if (exclude?.type === 'pending' && reg.id === exclude.id) continue;
    if (normalizeMobile(reg.mobile) === clean) {
      return { exists: true, source: 'pending', matchedId: reg.id, message: DUPLICATE_MOBILE_ERROR };
    }
  }

  return { exists: false };
}

