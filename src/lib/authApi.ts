import type { AuthUser, Language, PendingRegistration, RegisterAccountPayload, UserRole } from '../types';

/**
 * 100% Offline-Capable Authentication & Account Store (`localStorage`)
 *
 * - Works completely offline inside the bundled Android APK (`https://localhost`,
 *   `file:///android_asset/...`, or `CCSCollegeAndroidApp` WebView) as well as when
 *   a remote backend is unreachable.
 * - Pre-seeds the default Headteacher account (`01324221733` / `Headteacher@2024`)
 *   using salted SHA-256 password hashing so plaintext passwords are never stored.
 * - Supports password login, new account registration (immediate for Guardians,
 *   pending Headteacher approval for Teacher/Staff/Student), OTP simulation,
 *   session verification (`getMe`), logout, and password reset — never throwing
 *   server connection errors in offline/APK mode.
 */

const ACCOUNTS_KEY = 'ccs_offline_auth_accounts_v1';
const SESSIONS_KEY = 'ccs_offline_auth_sessions_v1';
const OTPS_KEY = 'ccs_offline_auth_otps_v1';
const PENDING_REGISTRATIONS_KEY = 'ccs_offline_pending_registrations_v1';

// Default Headteacher bootstrap credentials (normalized BD mobile)
const DEFAULT_HT_MOBILE = '01324221733';
const DEFAULT_HT_PASSWORD_INITIAL = 'Headteacher@2024';
const DEFAULT_HT_EMAIL = 'councilcollegiateschool2024@gmail.com';
const DEFAULT_HT_NAME = 'মোঃ সোহেল রানা (Md. Sohel Rana)';

export interface OfflineAuthAccount {
  userId: string;
  name: string;
  mobile: string;
  email?: string;
  role: UserRole;
  accountType: 'headteacher' | 'admin' | 'teacher' | 'staff' | 'student' | 'guardian';
  passwordSalt: string;
  passwordHash: string;
  status: 'active' | 'pending' | 'suspended';
  permissions: string[];
  childrenIds: string[];
  linkingStatus: 'none' | 'unlinked' | 'pending' | 'approved' | 'suspended';
  designation?: string;
  classId?: string;
  section?: string;
  rollNo?: number;
  createdAt: string;
  updatedAt: string;
}

interface OfflineSessionRecord {
  token: string;
  userId: string;
  createdAt: string;
}

interface OfflineOtpRecord {
  identifier: string;
  code: string;
  purpose: 'register' | 'guardian_login' | 'forgot_password' | 'admin_setup';
  expiresAt: number;
}

export interface OfflineLoginResult {
  success: boolean;
  token: string;
  user: AuthUser;
  message?: string;
}

export function isOfflineApkEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const protocol = window.location?.protocol || '';
  const hostname = (window.location?.hostname || '').toLowerCase();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';

  if (protocol === 'file:' || protocol === 'capacitor:' || protocol === 'ionic:') {
    return true;
  }
  if (ua.includes('CCSCollegeAndroidApp')) {
    return true;
  }
  // Android WebViewAssetLoader serves bundled local assets over https://localhost,
  // and GitHub Pages serves static frontend assets without an Express backend.
  if ((protocol === 'https:' && hostname === 'localhost') || hostname.endsWith('.github.io')) {
    return true;
  }
  return false;
}

export function normalizeBdMobile(raw?: string | null): string {
  if (!raw) return '';
  let digits = String(raw).replace(/[\s\-()]/g, '');
  if (digits.startsWith('+88')) digits = digits.slice(3);
  else if (digits.startsWith('880') && digits.length >= 13) digits = digits.slice(2);
  digits = digits.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('1')) {
    digits = `0${digits}`;
  }
  return digits;
}

function pickMsg(language: Language | undefined, bn: string, en: string): string {
  return language === 'en' ? en : bn;
}

// Pure-JS SHA-256 fallback so password hashing works even if crypto.subtle is unavailable on file://
function sha256Fallback(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const k = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + k[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }

  return Array.from(h)
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fall back to pure-JS SHA-256 when subtle crypto is unavailable
  }
  return sha256Fallback(input);
}

function generateSalt(): string {
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const arr = new Uint8Array(12);
      crypto.getRandomValues(arr);
      return Array.from(arr)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // ignore
  }
  return `salt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function generateOfflineToken(role: UserRole): string {
  const rand = generateSalt();
  return `offline-${role}-${Date.now().toString(36)}-${rand}`;
}

function generateSixDigitOtp(): string {
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return String(100000 + (buf[0] % 900000));
    }
  } catch {
    // ignore
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function defaultPermissionsForRole(role: UserRole): string[] {
  if (role === 'headteacher' || role === 'admin') {
    return ['*'];
  }
  if (role === 'teacher' || role === 'assistant_headteacher') {
    return ['attendance', 'exams', 'notices', 'leave', 'students'];
  }
  if (role === 'staff') {
    return ['attendance', 'notices', 'leave'];
  }
  if (role === 'student') {
    return ['profile', 'notices', 'leave', 'academics'];
  }
  return ['guardian_portal', 'admission', 'notices', 'leave'];
}

function toAuthUser(account: OfflineAuthAccount, token: string): AuthUser {
  return {
    userId: account.userId,
    role: account.role,
    name: account.name,
    mobile: account.mobile,
    email: account.email,
    token,
    permissions: account.permissions,
    childrenIds: account.childrenIds || [],
    accountType: account.accountType,
    linkingStatus: account.linkingStatus || 'none',
    isHeadteacher: account.role === 'headteacher',
  };
}

/**
 * Ensures the default Headteacher account (`01324221733` / `Headteacher@2024`)
 * is always pre-seeded in `localStorage` so offline login works out of the box.
 */
export async function ensureDefaultAccountsSeeded(): Promise<OfflineAuthAccount[]> {
  const accounts = safeReadJson<OfflineAuthAccount[]>(ACCOUNTS_KEY, []);
  const hasHeadteacher = accounts.some(
    (acc) => normalizeBdMobile(acc.mobile) === DEFAULT_HT_MOBILE || acc.role === 'headteacher'
  );

  if (!hasHeadteacher) {
    const salt = 'ccs_ht_seed_v1';
    const passwordHash = await hashPassword(DEFAULT_HT_PASSWORD_INITIAL, salt);
    const now = new Date().toISOString();
    const headteacherAccount: OfflineAuthAccount = {
      userId: 'ht-default-01324221733',
      name: DEFAULT_HT_NAME,
      mobile: DEFAULT_HT_MOBILE,
      email: DEFAULT_HT_EMAIL,
      role: 'headteacher',
      accountType: 'headteacher',
      passwordSalt: salt,
      passwordHash,
      status: 'active',
      permissions: ['*'],
      childrenIds: [],
      linkingStatus: 'none',
      designation: 'প্রধান শিক্ষক (Headteacher)',
      createdAt: now,
      updatedAt: now,
    };
    const next = [headteacherAccount, ...accounts];
    safeWriteJson(ACCOUNTS_KEY, next);
    return next;
  }

  return accounts;
}

function createOfflineSession(account: OfflineAuthAccount): OfflineLoginResult & { token: string } {
  const token = generateOfflineToken(account.role);
  const sessions = safeReadJson<OfflineSessionRecord[]>(SESSIONS_KEY, []);
  const filtered = sessions.filter((s) => s.userId !== account.userId).slice(-19);
  filtered.push({ token, userId: account.userId, createdAt: new Date().toISOString() });
  safeWriteJson(SESSIONS_KEY, filtered);
  return {
    success: true,
    token,
    user: toAuthUser(account, token),
  };
}

function saveOtp(identifier: string, purpose: OfflineOtpRecord['purpose']): string {
  const code = generateSixDigitOtp();
  const normalized = identifier.includes('@') ? identifier.trim().toLowerCase() : normalizeBdMobile(identifier);
  const records = safeReadJson<OfflineOtpRecord[]>(OTPS_KEY, []).filter(
    (r) => r.expiresAt > Date.now() && !(r.identifier === normalized && r.purpose === purpose)
  );
  records.push({
    identifier: normalized,
    code,
    purpose,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });
  safeWriteJson(OTPS_KEY, records);
  return code;
}

function verifyOtp(identifier: string, purpose: OfflineOtpRecord['purpose'], otp: string): boolean {
  const normalized = identifier.includes('@') ? identifier.trim().toLowerCase() : normalizeBdMobile(identifier);
  const cleanOtp = String(otp || '').trim();
  if (!cleanOtp) return false;
  const records = safeReadJson<OfflineOtpRecord[]>(OTPS_KEY, []);
  const matched = records.find(
    (r) =>
      r.identifier === normalized &&
      r.purpose === purpose &&
      r.code === cleanOtp &&
      r.expiresAt >= Date.now()
  );
  if (!matched) return false;
  const remaining = records.filter((r) => r !== matched && r.expiresAt >= Date.now());
  safeWriteJson(OTPS_KEY, remaining);
  return true;
}

export function getOfflinePendingRegistrations(): PendingRegistration[] {
  return safeReadJson<PendingRegistration[]>(PENDING_REGISTRATIONS_KEY, []);
}

export const offlineAuthApi = {
  async loginWithPassword(
    mobileOrEmail: string,
    password: string,
    language: Language = 'bn'
  ): Promise<OfflineLoginResult> {
    const accounts = await ensureDefaultAccountsSeeded();
    const rawId = String(mobileOrEmail || '').trim();
    const cleanMobile = normalizeBdMobile(rawId);
    const cleanEmail = rawId.toLowerCase();

    const account = accounts.find(
      (acc) =>
        (cleanMobile && normalizeBdMobile(acc.mobile) === cleanMobile) ||
        (cleanEmail.includes('@') && (acc.email || '').toLowerCase() === cleanEmail)
    );

    if (!account) {
      throw new Error(
        pickMsg(
          language,
          'এই মোবাইল নম্বর বা ইমেইল দিয়ে কোনো অ্যাকাউন্ট পাওয়া যায়নি। নতুন অ্যাকাউন্ট তৈরি করুন অথবা সঠিক নম্বর দিন।',
          'No account found with this mobile number or email. Please check your number or create a new account.'
        )
      );
    }

    if (account.status === 'pending') {
      throw new Error(
        pickMsg(
          language,
          'আপনার অ্যাকাউন্টটি এখনও প্রধান শিক্ষকের অনুমোদনের অপেক্ষায় রয়েছে।',
          'Your account is still pending Headteacher approval.'
        )
      );
    }

    if (account.status === 'suspended') {
      throw new Error(
        pickMsg(
          language,
          'আপনার অ্যাকাউন্টটি সাময়িকভাবে স্থগিত রয়েছে। প্রধান শিক্ষকের সাথে যোগাযোগ করুন।',
          'Your account is currently suspended. Please contact the Headteacher.'
        )
      );
    }

    const candidateHash = await hashPassword(password, account.passwordSalt);
    if (candidateHash !== account.passwordHash) {
      throw new Error(
        pickMsg(
          language,
          'মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।',
          'Invalid mobile number or password.'
        )
      );
    }

    const session = createOfflineSession(account);
    return {
      ...session,
      message: pickMsg(language, 'সফলভাবে লগইন সম্পন্ন হয়েছে!', 'Logged in successfully!'),
    };
  },

  async loginTeacher(mobile: string, password: string, language: Language = 'bn'): Promise<OfflineLoginResult> {
    return this.loginWithPassword(mobile, password, language);
  },

  async requestRegistrationOtp(
    mobile: string,
    _name: string,
    language: Language = 'bn',
    _accountType?: string
  ) {
    await ensureDefaultAccountsSeeded();
    const cleanMobile = normalizeBdMobile(mobile);
    if (cleanMobile.length !== 11 || !cleanMobile.startsWith('01')) {
      throw new Error(
        pickMsg(
          language,
          'সঠিক ১১ ডিজিটের বাংলাদেশী মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
          'Please enter a valid 11-digit Bangladeshi mobile number (e.g. 017XXXXXXXX).'
        )
      );
    }
    const simulatedOtp = saveOtp(cleanMobile, 'register');
    return {
      success: true,
      mobile: cleanMobile,
      smsGatewayConfigured: false,
      simulatedOtp,
      expiresInSeconds: 300,
      message: pickMsg(
        language,
        `অফলাইন যাচাইকরণ কোড (OTP) তৈরি হয়েছে: ${simulatedOtp}`,
        `Offline verification code (OTP) generated: ${simulatedOtp}`
      ),
    };
  },

  async registerAccount(
    payload: RegisterAccountPayload & { verificationMode?: 'password' | 'otp'; otp?: string },
    language: Language = 'bn'
  ): Promise<{
    success: boolean;
    isImmediateActive?: boolean;
    token?: string;
    user?: AuthUser;
    registration?: PendingRegistration;
    message?: string;
    error?: string;
  }> {
    const accounts = await ensureDefaultAccountsSeeded();
    const cleanMobile = normalizeBdMobile(payload.mobile);
    const trimmedName = String(payload.name || '').trim();
    const rawPassword = String(payload.password || '');

    if (!trimmedName) {
      throw new Error(pickMsg(language, 'পূর্ণ নাম লিখুন।', 'Please enter your full name.'));
    }
    if (cleanMobile.length !== 11 || !cleanMobile.startsWith('01')) {
      throw new Error(
        pickMsg(
          language,
          'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
          'Please enter a valid 11-digit mobile number (e.g. 017XXXXXXXX).'
        )
      );
    }
    if (rawPassword.length < 6) {
      throw new Error(
        pickMsg(
          language,
          'পাসওয়ার্ড ন্যূনতম ৬ অক্ষরের হতে হবে।',
          'Password must be at least 6 characters long.'
        )
      );
    }
    if (payload.verificationMode === 'otp' && payload.otp) {
      const ok = verifyOtp(cleanMobile, 'register', payload.otp);
      if (!ok) {
        throw new Error(
          pickMsg(
            language,
            'যাচাইকরণ কোড (OTP) সঠিক নয় বা মেয়াদ শেষ হয়েছে।',
            'Verification code (OTP) is invalid or expired.'
          )
        );
      }
    }

    const existing = accounts.find((acc) => normalizeBdMobile(acc.mobile) === cleanMobile);
    if (existing) {
      throw new Error(
        pickMsg(
          language,
          'এই মোবাইল নম্বর দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট রয়েছে। সরাসরি লগইন করুন।',
          'An account with this mobile number already exists. Please sign in directly.'
        )
      );
    }

    const reqType = payload.accountType || 'guardian';
    const roleMap: Record<RegisterAccountPayload['accountType'], UserRole> = {
      teacher: 'teacher',
      staff: 'staff',
      student: 'student',
      guardian: 'guardian',
    };
    const role = roleMap[reqType] || 'guardian';
    const isImmediateActive = reqType === 'guardian';

    const salt = generateSalt();
    const passwordHash = await hashPassword(rawPassword, salt);
    const now = new Date().toISOString();
    const userId = `offline-${role}-${Date.now().toString(36)}`;

    const newAccount: OfflineAuthAccount = {
      userId,
      name: trimmedName,
      mobile: cleanMobile,
      email: payload.email?.trim() || undefined,
      role,
      accountType: reqType,
      passwordSalt: salt,
      passwordHash,
      status: isImmediateActive ? 'active' : 'pending',
      permissions: defaultPermissionsForRole(role),
      childrenIds: [],
      linkingStatus: 'none',
      designation: payload.designation?.trim() || undefined,
      classId: payload.classId || undefined,
      section: payload.section || undefined,
      rollNo: payload.rollNo ? Number(payload.rollNo) : undefined,
      createdAt: now,
      updatedAt: now,
    };

    safeWriteJson(ACCOUNTS_KEY, [newAccount, ...accounts]);

    if (isImmediateActive) {
      const session = createOfflineSession(newAccount);
      return {
        success: true,
        isImmediateActive: true,
        token: session.token,
        user: session.user,
        message: pickMsg(
          language,
          'অভিভাবক অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে এবং লগইন সম্পন্ন হয়েছে!',
          'Guardian account created and signed in successfully!'
        ),
      };
    }

    const pendingRecord: PendingRegistration = {
      id: `reg-${Date.now().toString(36)}`,
      name: trimmedName,
      mobile: cleanMobile,
      email: payload.email?.trim() || undefined,
      accountType: reqType,
      designation: payload.designation?.trim() || undefined,
      employeeId: payload.employeeId?.trim() || undefined,
      studentId: payload.studentId?.trim() || undefined,
      classId: payload.classId || undefined,
      section: payload.section || undefined,
      rollNo: payload.rollNo ? Number(payload.rollNo) : undefined,
      sessionYear: payload.sessionYear?.trim() || undefined,
      guardianRelation: payload.guardianRelation?.trim() || undefined,
      guardianName: payload.guardianName?.trim() || undefined,
      photoUrl: payload.photoUrl || undefined,
      status: 'pending',
      createdAt: now,
    };
    const pendingList = getOfflinePendingRegistrations();
    safeWriteJson(PENDING_REGISTRATIONS_KEY, [pendingRecord, ...pendingList]);

    return {
      success: true,
      isImmediateActive: false,
      registration: pendingRecord,
      message: pickMsg(
        language,
        'আপনার নিবন্ধন আবেদন জমা হয়েছে। প্রধান শিক্ষকের অনুমোদনের পর আপনি লগইন করতে পারবেন।',
        'Your registration request has been submitted. You can sign in once approved by the Headteacher.'
      ),
    };
  },

  async approveRegistration(registrationId: string, language: Language = 'bn') {
    const pendingList = getOfflinePendingRegistrations();
    const target = pendingList.find((r) => r.id === registrationId);
    const now = new Date().toISOString();

    if (target) {
      const accounts = await ensureDefaultAccountsSeeded();
      const updatedAccounts = accounts.map((acc) =>
        normalizeBdMobile(acc.mobile) === normalizeBdMobile(target.mobile)
          ? { ...acc, status: 'active' as const, updatedAt: now }
          : acc
      );
      safeWriteJson(ACCOUNTS_KEY, updatedAccounts);
      const updatedPending = pendingList.map((r) =>
        r.id === registrationId ? { ...r, status: 'approved' as const, approvedAt: now } : r
      );
      safeWriteJson(PENDING_REGISTRATIONS_KEY, updatedPending);
    }

    return {
      success: true,
      message: pickMsg(
        language,
        'অ্যাকাউন্ট নিবন্ধন অনুমোদন করা হয়েছে। ব্যবহারকারী এখন লগইন করতে পারবেন।',
        'Account registration approved. The user can now sign in.'
      ),
    };
  },

  async rejectRegistration(registrationId: string, _reason?: string, language: Language = 'bn') {
    const pendingList = getOfflinePendingRegistrations();
    const target = pendingList.find((r) => r.id === registrationId);

    if (target) {
      const accounts = await ensureDefaultAccountsSeeded();
      const remainingAccounts = accounts.filter(
        (acc) => !(normalizeBdMobile(acc.mobile) === normalizeBdMobile(target.mobile) && acc.status === 'pending')
      );
      safeWriteJson(ACCOUNTS_KEY, remainingAccounts);
      const remainingPending = pendingList.filter((r) => r.id !== registrationId);
      safeWriteJson(PENDING_REGISTRATIONS_KEY, remainingPending);
    }

    return {
      success: true,
      message: pickMsg(
        language,
        'নিবন্ধন আবেদন বাতিল ও অপসারণ করা হয়েছে।',
        'Registration request rejected and removed.'
      ),
    };
  },

  async requestGuardianOtp(mobile: string, language: Language = 'bn') {
    await ensureDefaultAccountsSeeded();
    const cleanMobile = normalizeBdMobile(mobile);
    if (cleanMobile.length !== 11 || !cleanMobile.startsWith('01')) {
      throw new Error(
        pickMsg(
          language,
          'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।',
          'Please enter a valid 11-digit mobile number.'
        )
      );
    }
    const simulatedOtp = saveOtp(cleanMobile, 'guardian_login');
    return {
      success: true,
      mobile: cleanMobile,
      smsGatewayConfigured: false,
      simulatedOtp,
      expiresInSeconds: 300,
      message: pickMsg(
        language,
        `অফলাইন লগইন কোড (OTP) তৈরি হয়েছে: ${simulatedOtp}`,
        `Offline login code (OTP) generated: ${simulatedOtp}`
      ),
    };
  },

  async verifyGuardianOtp(
    payload: { mobile: string; otp: string; fullName?: string },
    language: Language = 'bn'
  ): Promise<OfflineLoginResult> {
    const accounts = await ensureDefaultAccountsSeeded();
    const cleanMobile = normalizeBdMobile(payload.mobile);
    if (!verifyOtp(cleanMobile, 'guardian_login', payload.otp)) {
      throw new Error(
        pickMsg(language, 'সঠিক ওটিপি কোড দিন।', 'Invalid or expired OTP code.')
      );
    }

    let account = accounts.find((acc) => normalizeBdMobile(acc.mobile) === cleanMobile);
    if (!account) {
      const now = new Date().toISOString();
      const salt = generateSalt();
      const passwordHash = await hashPassword(generateSalt(), salt);
      account = {
        userId: `offline-guardian-${Date.now().toString(36)}`,
        name: payload.fullName?.trim() || `অভিভাবক (${cleanMobile})`,
        mobile: cleanMobile,
        role: 'guardian',
        accountType: 'guardian',
        passwordSalt: salt,
        passwordHash,
        status: 'active',
        permissions: defaultPermissionsForRole('guardian'),
        childrenIds: [],
        linkingStatus: 'none',
        createdAt: now,
        updatedAt: now,
      };
      safeWriteJson(ACCOUNTS_KEY, [account, ...accounts]);
    }

    const session = createOfflineSession(account);
    return {
      ...session,
      message: pickMsg(language, 'সফলভাবে লগইন সম্পন্ন হয়েছে!', 'Logged in successfully!'),
    };
  },

  async forgotPasswordRequest(identifier: string, method: 'mobile' | 'email', language: Language = 'bn') {
    const accounts = await ensureDefaultAccountsSeeded();
    const raw = String(identifier || '').trim();
    const cleanMobile = normalizeBdMobile(raw);
    const cleanEmail = raw.toLowerCase();

    const account = accounts.find((acc) =>
      method === 'email'
        ? (acc.email || '').toLowerCase() === cleanEmail
        : normalizeBdMobile(acc.mobile) === cleanMobile
    );

    if (!account) {
      throw new Error(
        pickMsg(
          language,
          'এই মোবাইল নম্বর বা ইমেইল দিয়ে কোনো অ্যাকাউন্ট খুঁজে পাওয়া যায়নি।',
          'No account found matching that mobile number or email.'
        )
      );
    }

    const otpKey = method === 'email' ? cleanEmail : cleanMobile;
    const simulatedOtp = saveOtp(otpKey, 'forgot_password');
    return {
      success: true,
      maskedTarget: method === 'email' ? cleanEmail : `${cleanMobile.slice(0, 3)}*****${cleanMobile.slice(-3)}`,
      targetType: method,
      expiresInSeconds: 300,
      smsGatewayConfigured: false,
      emailGatewayConfigured: false,
      simulatedOtp,
      message: pickMsg(
        language,
        `পাসওয়ার্ড রিসেট কোড (OTP) তৈরি হয়েছে: ${simulatedOtp}`,
        `Password reset code (OTP) generated: ${simulatedOtp}`
      ),
    };
  },

  async forgotPasswordVerifyReset(
    identifier: string,
    otp: string,
    newPassword: string,
    language: Language = 'bn'
  ) {
    const accounts = await ensureDefaultAccountsSeeded();
    const raw = String(identifier || '').trim();
    const cleanMobile = normalizeBdMobile(raw);
    const cleanEmail = raw.toLowerCase();
    const otpKey = raw.includes('@') ? cleanEmail : cleanMobile;

    if (newPassword.length < 6) {
      throw new Error(
        pickMsg(language, 'নতুন পাসওয়ার্ড ন্যূনতম ৬ অক্ষরের হতে হবে।', 'New password must be at least 6 characters long.')
      );
    }

    if (!verifyOtp(otpKey, 'forgot_password', otp)) {
      throw new Error(
        pickMsg(language, 'যাচাইকরণ কোড (OTP) সঠিক নয় বা মেয়াদ শেষ হয়েছে।', 'Verification code (OTP) is invalid or expired.')
      );
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(newPassword, salt);
    const now = new Date().toISOString();
    let matchedRole: string | undefined;

    const updated = accounts.map((acc) => {
      const isMatch = raw.includes('@')
        ? (acc.email || '').toLowerCase() === cleanEmail
        : normalizeBdMobile(acc.mobile) === cleanMobile;
      if (isMatch) {
        matchedRole = acc.role;
        return { ...acc, passwordSalt: salt, passwordHash, updatedAt: now };
      }
      return acc;
    });

    if (!matchedRole) {
      throw new Error(
        pickMsg(language, 'অ্যাকাউন্টটি খুঁজে পাওয়া যায়নি।', 'Account not found.')
      );
    }

    safeWriteJson(ACCOUNTS_KEY, updated);
    return {
      success: true,
      role: matchedRole,
      message: pickMsg(
        language,
        'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে! এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।',
        'Password updated successfully! You can now sign in with your new password.'
      ),
    };
  },

  async getMe(token: string): Promise<{ user: AuthUser }> {
    const accounts = await ensureDefaultAccountsSeeded();
    const sessions = safeReadJson<OfflineSessionRecord[]>(SESSIONS_KEY, []);
    const session = sessions.find((s) => s.token === token);
    if (session) {
      const account = accounts.find((a) => a.userId === session.userId);
      if (account && account.status === 'active') {
        return { user: toAuthUser(account, token) };
      }
    }

    // Also preserve an already stored `ccs_auth_session` when offline
    const storedSession = safeReadJson<AuthUser | null>('ccs_auth_session', null);
    if (storedSession && (!token || storedSession.token === token)) {
      return { user: storedSession };
    }

    const err: any = new Error('Session expired');
    err.status = 401;
    throw err;
  },

  async logout(token: string, language: Language = 'bn') {
    const sessions = safeReadJson<OfflineSessionRecord[]>(SESSIONS_KEY, []);
    safeWriteJson(
      SESSIONS_KEY,
      sessions.filter((s) => s.token !== token)
    );
    return {
      success: true,
      message: pickMsg(language, 'সফলভাবে লগআউট হয়েছে।', 'Logged out successfully.'),
    };
  },

  async getAdminAccountStatus() {
    const accounts = await ensureDefaultAccountsSeeded();
    const admin = accounts.find((a) => a.role === 'admin' || a.role === 'headteacher');
    return {
      success: true,
      role: 'admin' as const,
      mobile: admin?.mobile || DEFAULT_HT_MOBILE,
      hasPassword: Boolean(admin?.passwordHash),
      otpRequiredForSetup: false,
      requiresAdminSetup: false,
      smsGatewayConfigured: false,
    };
  },

  async requestAdminOtp(mobile: string, language: Language = 'bn') {
    await ensureDefaultAccountsSeeded();
    const cleanMobile = normalizeBdMobile(mobile || DEFAULT_HT_MOBILE);
    const simulatedOtp = saveOtp(cleanMobile, 'admin_setup');
    return {
      success: true,
      mobile: cleanMobile,
      maskedMobile: `${cleanMobile.slice(0, 3)}*****${cleanMobile.slice(-3)}`,
      smsGatewayConfigured: false,
      simulatedOtp,
      expiresInSeconds: 300,
      message: pickMsg(
        language,
        `অ্যাডমিন যাচাইকরণ কোড (OTP): ${simulatedOtp}`,
        `Admin verification code (OTP): ${simulatedOtp}`
      ),
    };
  },

  async verifyAdminOtpSetup(
    payload: { mobile: string; otp: string; newPassword: string },
    language: Language = 'bn'
  ): Promise<OfflineLoginResult> {
    const accounts = await ensureDefaultAccountsSeeded();
    const cleanMobile = normalizeBdMobile(payload.mobile || DEFAULT_HT_MOBILE);
    if (!verifyOtp(cleanMobile, 'admin_setup', payload.otp)) {
      throw new Error(pickMsg(language, 'সঠিক ওটিপি কোড দিন।', 'Invalid or expired OTP code.'));
    }
    const salt = generateSalt();
    const passwordHash = await hashPassword(payload.newPassword, salt);
    const now = new Date().toISOString();

    let target = accounts.find((a) => normalizeBdMobile(a.mobile) === cleanMobile);
    if (target) {
      target = { ...target, passwordSalt: salt, passwordHash, status: 'active', updatedAt: now };
      safeWriteJson(
        ACCOUNTS_KEY,
        accounts.map((a) => (a.userId === target!.userId ? target! : a))
      );
    } else {
      target = {
        userId: `offline-admin-${Date.now().toString(36)}`,
        name: DEFAULT_HT_NAME,
        mobile: cleanMobile,
        email: DEFAULT_HT_EMAIL,
        role: 'headteacher',
        accountType: 'headteacher',
        passwordSalt: salt,
        passwordHash,
        status: 'active',
        permissions: ['*'],
        childrenIds: [],
        linkingStatus: 'none',
        createdAt: now,
        updatedAt: now,
      };
      safeWriteJson(ACCOUNTS_KEY, [target, ...accounts]);
    }
    const session = createOfflineSession(target);
    return {
      ...session,
      message: pickMsg(language, 'পাসওয়ার্ড সেটআপ সম্পন্ন হয়েছে!', 'Password setup completed!'),
    };
  },

  async changeAdminPassword(
    payload: { currentPassword?: string; newPassword: string },
    token: string,
    language: Language = 'bn'
  ) {
    const accounts = await ensureDefaultAccountsSeeded();
    const { user } = await this.getMe(token);
    const account = accounts.find((a) => a.userId === user.userId);
    if (!account) {
      throw new Error(pickMsg(language, 'অ্যাকাউন্ট পাওয়া যায়নি।', 'Account not found.'));
    }
    if (payload.currentPassword) {
      const currentHash = await hashPassword(payload.currentPassword, account.passwordSalt);
      if (currentHash !== account.passwordHash) {
        throw new Error(pickMsg(language, 'বর্তমান পাসওয়ার্ড সঠিক নয়।', 'Current password is incorrect.'));
      }
    }
    const salt = generateSalt();
    const passwordHash = await hashPassword(payload.newPassword, salt);
    safeWriteJson(
      ACCOUNTS_KEY,
      accounts.map((a) =>
        a.userId === account.userId
          ? { ...a, passwordSalt: salt, passwordHash, updatedAt: new Date().toISOString() }
          : a
      )
    );
    return {
      success: true,
      message: pickMsg(language, 'পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে।', 'Password changed successfully.'),
    };
  },
};

// Seed the default Headteacher account proactively on client load
if (typeof window !== 'undefined') {
  ensureDefaultAccountsSeeded().catch(() => {});
}
