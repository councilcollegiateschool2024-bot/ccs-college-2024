import type { AuthUser, Language, RegisterAccountPayload } from '../types';
import { isOfflineApkEnvironment, offlineAuthApi } from '../lib/authApi';

export interface ApiResponseErrorDetails {
  status: number;
  url: string;
  isHtml: boolean;
  isCookieGate: boolean;
  isNetworkError: boolean;
}

export class ApiClientError extends Error {
  status: number;
  url: string;
  isHtml: boolean;
  isCookieGate: boolean;
  isNetworkError: boolean;
  data?: any;

  constructor(message: string, details: ApiResponseErrorDetails, data?: any) {
    super(message);
    this.name = 'ApiClientError';
    this.status = details.status;
    this.url = details.url;
    this.isHtml = details.isHtml;
    this.isCookieGate = details.isCookieGate;
    this.isNetworkError = details.isNetworkError;
    this.data = data;
  }
}

function pickErr(language: Language | undefined, bn: string, en: string): string {
  return language === 'en' ? en : bn;
}

export function getStoredAuthToken(): string | null {
  try {
    const raw = localStorage.getItem('ccs_auth_session');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return typeof parsed?.token === 'string' && parsed.token !== 'session-ht-default'
      ? parsed.token
      : parsed?.token || null;
  } catch {
    return null;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: any;
  language?: Language;
  token?: string | null;
  timeoutMs?: number;
}

/**
 * Shared JSON API client:
 * - Enforces same-origin cookies & JSON headers
 * - Reads response text BEFORE parsing JSON so HTML error/proxy pages
 *   never leak "Unexpected token '<', \"<!doctype \"... is not valid JSON"
 */
export async function apiRequest<T = any>(
  url: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    body,
    language = 'bn',
    token,
    timeoutMs = 20000,
    headers: customHeaders,
    ...rest
  } = options;

  const resolvedHeaders: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    'x-app-language': language,
    ...(customHeaders as Record<string, string> | undefined),
  };

  let serializedBody: BodyInit | undefined;
  if (body !== undefined) {
    if (typeof body === 'string' || body instanceof FormData) {
      serializedBody = body;
    } else {
      serializedBody = JSON.stringify(body);
      if (!resolvedHeaders['Content-Type']) {
        resolvedHeaders['Content-Type'] = 'application/json';
      }
    }
  } else if (!resolvedHeaders['Content-Type'] && (rest.method || 'GET').toUpperCase() !== 'GET') {
    resolvedHeaders['Content-Type'] = 'application/json';
  }

  if (token && !resolvedHeaders['Authorization']) {
    resolvedHeaders['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = typeof window !== 'undefined' ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      credentials: 'same-origin',
      headers: resolvedHeaders,
      body: serializedBody,
      signal: options.signal ?? controller.signal,
    });
  } catch (err: any) {
    if (timer) window.clearTimeout(timer);
    if (err?.name === 'AbortError') {
      throw new ApiClientError(
        pickErr(
          language,
          'সার্ভার সাড়া দিতে বেশি সময় নিচ্ছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
          'Server request timed out. Please try again.'
        ),
        { status: 408, url, isHtml: false, isCookieGate: false, isNetworkError: true }
      );
    }
    throw new ApiClientError(
      pickErr(
        language,
        'সার্ভারের সাথে সংযোগ স্থাপন করা যাচ্ছে না। অনুগ্রহ করে ইন্টারনেট সংযোগ পরীক্ষা করুন।',
        'Unable to reach server. Please check your internet connection.'
      ),
      { status: 0, url, isHtml: false, isCookieGate: false, isNetworkError: true }
    );
  } finally {
    if (timer) window.clearTimeout(timer);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawText = await res.text();
  const trimmed = rawText.trim();

  if (!trimmed) {
    if (!res.ok) {
      throw new ApiClientError(
        pickErr(
          language,
          `সার্ভার থেকে খালি ত্রুটি উত্তর পাওয়া গেছে (HTTP ${res.status})।`,
          `Empty error response from server (HTTP ${res.status}).`
        ),
        { status: res.status, url, isHtml: false, isCookieGate: false, isNetworkError: false }
      );
    }
    return {} as T;
  }

  const looksLikeHtml =
    contentType.includes('text/html') ||
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<');

  if (looksLikeHtml) {
    const isCookieGate =
      res.url.includes('__cookie_check') ||
      trimmed.includes('__cookie_check') ||
      trimmed.includes('aistudio_auth_flow');

    if (isCookieGate) {
      throw new ApiClientError(
        pickErr(
          language,
          'সেশন নিরাপত্তা কুকি মেয়াদোত্তীর্ণ হয়েছে বা যাচাই প্রয়োজন। অনুগ্রহ করে ব্রাউজার পেজটি একবার রিলোড (Refresh) করে আবার চেষ্টা করুন।',
          'Browser security session check is required. Please reload the page once and try again.'
        ),
        { status: res.status || 401, url, isHtml: true, isCookieGate: true, isNetworkError: false }
      );
    }

    throw new ApiClientError(
      pickErr(
        language,
        `সার্ভার API রুট থেকে JSON-এর পরিবর্তে HTML পেজ ফিরে এসেছে (HTTP ${res.status})। অনুগ্রহ করে পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।`,
        `Server API returned an HTML page instead of JSON (HTTP ${res.status}). Please refresh the page and try again.`
      ),
      { status: res.status || 502, url, isHtml: true, isCookieGate: false, isNetworkError: false }
    );
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new ApiClientError(
      pickErr(
        language,
        `সার্ভার থেকে অবৈধ তথ্য ফরম্যাট পাওয়া গেছে (HTTP ${res.status})।`,
        `Invalid response format received from server (HTTP ${res.status}).`
      ),
      { status: res.status || 500, url, isHtml: false, isCookieGate: false, isNetworkError: false }
    );
  }

  if (!res.ok) {
    if (
      res.status === 401 &&
      typeof window !== 'undefined' &&
      !url.includes('/api/auth/login') &&
      !url.includes('/api/auth/teacher/login') &&
      !url.includes('/api/auth/guardian/') &&
      !url.includes('/api/auth/admin/') &&
      !url.includes('/api/auth/headteacher/forgot-password') &&
      !url.includes('/api/auth/forgot-password') &&
      !url.includes('/api/auth/logout') &&
      !url.includes('/api/auth/register')
    ) {
      window.dispatchEvent(new CustomEvent('ccs-session-expired', { detail: { url } }));
    }
    throw new ApiClientError(
      parsed?.error ||
        parsed?.message ||
        pickErr(language, `অনুরোধ ব্যর্থ হয়েছে (HTTP ${res.status})।`, `Request failed (HTTP ${res.status}).`),
      { status: res.status, url, isHtml: false, isCookieGate: false, isNetworkError: false },
      parsed
    );
  }

  return parsed as T;
}

// ==========================================
// SHARED AUTHENTICATION SERVICE METHODS
// ==========================================

export interface LoginResponse {
  success: boolean;
  token: string;
  user: AuthUser;
  message?: string;
}

async function runAuthWithOfflineFallback<T>(
  remoteCall: () => Promise<T>,
  offlineCall: () => Promise<T>
): Promise<T> {
  if (isOfflineApkEnvironment()) {
    return offlineCall();
  }
  try {
    return await remoteCall();
  } catch (err: any) {
    const shouldFallback =
      err instanceof ApiClientError
        ? err.isNetworkError || err.isHtml || err.status === 0 || err.status === 404 || err.status === 408 || err.status >= 500
        : err?.name === 'TypeError' || err?.name === 'AbortError';
    if (shouldFallback) {
      return offlineCall();
    }
    throw err;
  }
}

export const authService = {
  loginWithPassword(mobile: string, password: string, language: Language = 'bn') {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<LoginResponse>('/api/auth/login', {
          method: 'POST',
          language,
          body: { mobile, password },
        }),
      () => offlineAuthApi.loginWithPassword(mobile, password, language)
    );
  },

  loginTeacher(mobile: string, password: string, language: Language = 'bn') {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<LoginResponse>('/api/auth/teacher/login', {
          method: 'POST',
          language,
          body: { mobile, password },
        }),
      () => offlineAuthApi.loginTeacher(mobile, password, language)
    );
  },

  requestGuardianOtp(mobile: string, language: Language = 'bn') {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<{
          success: boolean;
          mobile: string;
          smsGatewayConfigured?: boolean;
          simulatedOtp?: string;
          expiresInSeconds?: number;
          message?: string;
        }>('/api/auth/guardian/request-otp', {
          method: 'POST',
          language,
          body: { mobile },
        }),
      () => offlineAuthApi.requestGuardianOtp(mobile, language)
    );
  },

  verifyGuardianOtp(
    payload: { mobile: string; otp: string; fullName?: string },
    language: Language = 'bn'
  ) {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<LoginResponse>('/api/auth/guardian/verify-otp', {
          method: 'POST',
          language,
          body: payload,
        }),
      () => offlineAuthApi.verifyGuardianOtp(payload, language)
    );
  },

  requestRegistrationOtp(
    mobile: string,
    name: string,
    language: Language = 'bn',
    accountType?: string
  ) {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<{
          success: boolean;
          mobile: string;
          smsGatewayConfigured?: boolean;
          simulatedOtp?: string;
          expiresInSeconds?: number;
          message?: string;
        }>('/api/auth/register/request-otp', {
          method: 'POST',
          language,
          body: { mobile, name, accountType },
        }),
      () => offlineAuthApi.requestRegistrationOtp(mobile, name, language, accountType)
    );
  },

  requestGuardianRegisterOtp(mobile: string, name: string, language: Language = 'bn') {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<{
          success: boolean;
          mobile: string;
          smsGatewayConfigured?: boolean;
          simulatedOtp?: string;
          expiresInSeconds?: number;
          message?: string;
        }>('/api/auth/register/request-otp', {
          method: 'POST',
          language,
          body: { mobile, name, accountType: 'guardian' },
        }),
      () => offlineAuthApi.requestRegistrationOtp(mobile, name, language, 'guardian')
    );
  },

  registerAccount(
    payload: RegisterAccountPayload & { verificationMode?: 'password' | 'otp'; otp?: string },
    language: Language = 'bn'
  ) {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<{
          success: boolean;
          isImmediateActive?: boolean;
          token?: string;
          user?: AuthUser;
          registration?: any;
          message?: string;
          error?: string;
        }>('/api/auth/register', {
          method: 'POST',
          language,
          body: payload,
        }),
      () => offlineAuthApi.registerAccount(payload, language)
    );
  },

  forgotPasswordRequest(
    identifier: string,
    method: 'mobile' | 'email',
    language: Language = 'bn'
  ) {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<{
          success: boolean;
          maskedTarget?: string;
          targetType?: 'mobile' | 'email';
          expiresInSeconds?: number;
          smsGatewayConfigured?: boolean;
          emailGatewayConfigured?: boolean;
          requiresGatewayConfig?: boolean;
          simulatedOtp?: string;
          resetToken?: string;
          message?: string;
        }>('/api/auth/forgot-password/request', {
          method: 'POST',
          language,
          body: { identifier, method },
        }),
      () => offlineAuthApi.forgotPasswordRequest(identifier, method, language)
    );
  },

  forgotPasswordVerifyReset(
    identifier: string,
    otp: string,
    newPassword: string,
    language: Language = 'bn'
  ) {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<{ success: boolean; message?: string; role?: string }>(
          '/api/auth/forgot-password/verify-reset',
          {
            method: 'POST',
            language,
            body: { identifier, otp, newPassword },
          }
        ),
      () => offlineAuthApi.forgotPasswordVerifyReset(identifier, otp, newPassword, language)
    );
  },

  getMe(token: string, language: Language = 'bn') {
    if (token.startsWith('offline-')) {
      return offlineAuthApi.getMe(token);
    }
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<{ user: AuthUser }>('/api/auth/me', {
          method: 'GET',
          token,
          language,
        }),
      () => offlineAuthApi.getMe(token)
    );
  },

  logout(token: string, language: Language = 'bn') {
    if (token.startsWith('offline-')) {
      return offlineAuthApi.logout(token, language);
    }
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<{ success: boolean; message?: string }>('/api/auth/logout', {
          method: 'POST',
          token,
          language,
          body: {},
        }),
      () => offlineAuthApi.logout(token, language)
    );
  },

  getAdminAccountStatus(language: Language = 'bn') {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<{
          success: boolean;
          role: 'admin';
          mobile: string;
          hasPassword: boolean;
          otpRequiredForSetup: boolean;
          requiresAdminSetup: boolean;
          smsGatewayConfigured?: boolean;
        }>('/api/auth/admin/account-status', {
          method: 'GET',
          language,
        }),
      () => offlineAuthApi.getAdminAccountStatus()
    );
  },

  requestAdminOtp(mobile: string, language: Language = 'bn') {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<{
          success: boolean;
          mobile: string;
          maskedMobile?: string;
          smsGatewayConfigured?: boolean;
          simulatedOtp?: string;
          expiresInSeconds?: number;
          message?: string;
        }>('/api/auth/admin/request-otp', {
          method: 'POST',
          language,
          body: { mobile },
        }),
      () => offlineAuthApi.requestAdminOtp(mobile, language)
    );
  },

  verifyAdminOtpSetup(
    payload: { mobile: string; otp: string; newPassword: string },
    language: Language = 'bn'
  ) {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<LoginResponse>('/api/auth/admin/verify-otp-setup', {
          method: 'POST',
          language,
          body: payload,
        }),
      () => offlineAuthApi.verifyAdminOtpSetup(payload, language)
    );
  },

  changeAdminPassword(
    payload: { currentPassword?: string; newPassword: string },
    token: string,
    language: Language = 'bn'
  ) {
    return runAuthWithOfflineFallback(
      () =>
        apiRequest<{ success: boolean; message?: string }>('/api/auth/admin/change-password', {
          method: 'POST',
          token,
          language,
          body: payload,
        }),
      () => offlineAuthApi.changeAdminPassword(payload, token, language)
    );
  },
};

export const headteacherProfileService = {
  getProfile(language: Language = 'bn') {
    return apiRequest<{ success: boolean; profile: any }>('/api/headteacher-profile', {
      method: 'GET',
      language,
    });
  },

  updateProfile(payload: Record<string, any>, token: string, language: Language = 'bn') {
    return apiRequest<{ success: boolean; profile: any; message?: string }>('/api/headteacher-profile', {
      method: 'PUT',
      token,
      language,
      body: payload,
    });
  },

  uploadPhoto(photoData: string, token: string, language: Language = 'bn') {
    return apiRequest<{ success: boolean; photoUrl: string; profile: any; message?: string }>(
      '/api/headteacher-profile/photo',
      {
        method: 'PUT',
        token,
        language,
        body: { photoData },
      }
    );
  },

  deletePhoto(token: string, language: Language = 'bn') {
    return apiRequest<{ success: boolean; profile: any; message?: string }>(
      '/api/headteacher-profile/photo',
      {
        method: 'DELETE',
        token,
        language,
      }
    );
  },

  uploadSignature(signatureData: string, token: string, language: Language = 'bn') {
    return apiRequest<{ success: boolean; signatureUrl: string; profile: any; message?: string }>(
      '/api/headteacher-profile/signature',
      {
        method: 'PUT',
        token,
        language,
        body: { signatureData },
      }
    );
  },

  deleteSignature(token: string, language: Language = 'bn') {
    return apiRequest<{ success: boolean; profile: any; message?: string }>(
      '/api/headteacher-profile/signature',
      {
        method: 'DELETE',
        token,
        language,
      }
    );
  },
};

export const examRoutineApiService = {
  getAll(language: Language = 'bn', token?: string | null) {
    return apiRequest<{ success: boolean; examRoutines: any[] }>('/api/exam-routines', {
      method: 'GET',
      token: token || undefined,
      language,
    });
  },

  saveBatch(
    payload: {
      examId: string;
      examName?: string;
      classId: string;
      slots: any[];
    },
    token: string | null,
    language: Language = 'bn'
  ) {
    return apiRequest<{ success: boolean; examRoutines: any[]; message?: string }>(
      '/api/exam-routines/batch',
      {
        method: 'POST',
        token: token || undefined,
        language,
        body: payload,
      }
    );
  },
};

export const examRoutineConfigApiService = {
  getAll(language: Language = 'bn', token?: string | null) {
    return apiRequest<{
      success: boolean;
      configs: any[];
      examRoutines: any[];
      routineAuditLogs: any[];
    }>('/api/exam-routine-configs', {
      method: 'GET',
      token: token || undefined,
      language,
    });
  },

  getAuditLogs(language: Language = 'bn', token?: string | null) {
    return apiRequest<{ success: boolean; logs: any[] }>('/api/exam-routine-audit-logs', {
      method: 'GET',
      token: token || undefined,
      language,
    });
  },

  saveConfig(payload: Record<string, any>, token: string | null, language: Language = 'bn') {
    return apiRequest<{
      success: boolean;
      config: any;
      examRoutines: any[];
      exam?: any;
      auditLog?: any;
      notification?: any;
      schoolNotice?: any;
      message?: string;
    }>('/api/exam-routine-configs', {
      method: 'POST',
      token: token || undefined,
      language,
      body: payload,
    });
  },

  workflow(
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
    },
    token: string | null,
    language: Language = 'bn'
  ) {
    return apiRequest<{
      success: boolean;
      config: any;
      examRoutines: any[];
      auditLog?: any;
      notification?: any;
      schoolNotice?: any;
      message?: string;
    }>(`/api/exam-routine-configs/${encodeURIComponent(id)}/workflow`, {
      method: 'POST',
      token: token || undefined,
      language,
      body: payload,
    });
  },

  publish(
    id: string,
    payload: { sendNotification?: boolean; note?: string },
    token: string | null,
    language: Language = 'bn'
  ) {
    return apiRequest<{
      success: boolean;
      config: any;
      examRoutines?: any[];
      auditLog?: any;
      notification?: any;
      schoolNotice?: any;
      message?: string;
    }>(`/api/exam-routine-configs/${encodeURIComponent(id)}/publish`, {
      method: 'POST',
      token: token || undefined,
      language,
      body: payload,
    });
  },

  classControl(
    examId: string,
    payload: {
      classId: string;
      action: 'off' | 'postpone' | 'resume';
      reason: string;
      effectiveDate: string;
      resumeNewStartDate?: string;
      sendNotification?: boolean;
    },
    token: string | null,
    language: Language = 'bn'
  ) {
    return apiRequest<{
      success: boolean;
      config: any;
      examRoutines: any[];
      auditLog?: any;
      notification?: any;
      schoolNotice?: any;
      message?: string;
    }>(`/api/exam-routine-configs/${encodeURIComponent(examId)}/class-control`, {
      method: 'POST',
      token: token || undefined,
      language,
      body: payload,
    });
  },

  specialSubjectChange(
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
    },
    token: string | null,
    language: Language = 'bn'
  ) {
    return apiRequest<{
      success: boolean;
      updatedSlot: any;
      config: any;
      examRoutines: any[];
      auditLog?: any;
      notification?: any;
      schoolNotice?: any;
      message?: string;
    }>(`/api/exam-routine-configs/${encodeURIComponent(examId)}/special-subject-change`, {
      method: 'POST',
      token: token || undefined,
      language,
      body: payload,
    });
  },

  deleteConfig(id: string, token: string | null, language: Language = 'bn') {
    return apiRequest<{
      success: boolean;
      configs: any[];
      examRoutines: any[];
    }>(`/api/exam-routine-configs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token: token || undefined,
      language,
    });
  },
};

export const dashboardApiService = {
  getSummary(token: string | null, language: Language = 'bn') {
    return apiRequest<any>('/api/dashboard/summary', {
      method: 'GET',
      token: token || undefined,
      language,
    });
  },
};

export interface SmsDispatchLogItem {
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
}

export interface SmsGatewaySettingsResponse {
  success: boolean;
  configured: boolean;
  source: 'admin_settings' | 'env' | 'none';
  hasApiKey: boolean;
  maskedApiKey: string;
  senderId: string;
  automatedSmsEnabled: boolean;
  autoAbsentSmsEnabled: boolean;
  autoFeeSmsEnabled: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
  recentLogs: SmsDispatchLogItem[];
  message?: string;
}

export interface SmsTestResponse {
  success: boolean;
  upstreamStatus: number;
  recipient: string;
  sender_id: string;
  apiResponse: any;
  error?: string;
  recentLogs?: SmsDispatchLogItem[];
  message?: string;
}

export interface SmsSendPayload {
  message: string;
  targetType: 'custom' | 'students' | 'class' | 'all_students' | 'teachers' | 'all_teachers' | 'notice_audience';
  classId?: string;
  studentIds?: string[];
  teacherIds?: string[];
  customPhones?: string[] | string;
  audience?: 'all' | 'teachers' | 'students' | 'guardians';
  triggerType?: 'manual' | 'notice';
}

export interface SmsSendBatchResponse {
  success: boolean;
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
  message?: string;
}

export const smsService = {
  getSettings(token: string | null, language: Language = 'bn') {
    return apiRequest<SmsGatewaySettingsResponse>('/api/sms/settings', {
      method: 'GET',
      token: token || getStoredAuthToken(),
      language,
    });
  },

  saveSettings(
    payload: {
      apiKey?: string;
      clearApiKey?: boolean;
      senderId?: string;
      automatedSmsEnabled?: boolean;
      autoAbsentSmsEnabled?: boolean;
      autoFeeSmsEnabled?: boolean;
    },
    token: string | null,
    language: Language = 'bn'
  ) {
    return apiRequest<SmsGatewaySettingsResponse>('/api/sms/settings', {
      method: 'PUT',
      token: token || getStoredAuthToken(),
      language,
      body: payload,
    });
  },

  sendTestSms(
    payload: {
      phone: string;
      message?: string;
      apiKeyOverride?: string;
      senderIdOverride?: string;
    },
    token: string | null,
    language: Language = 'bn'
  ) {
    return apiRequest<SmsTestResponse>('/api/sms/test', {
      method: 'POST',
      token: token || getStoredAuthToken(),
      language,
      body: payload,
    });
  },

  sendSms(payload: SmsSendPayload, token: string | null, language: Language = 'bn') {
    return apiRequest<SmsSendBatchResponse>('/api/sms/send', {
      method: 'POST',
      token: token || getStoredAuthToken(),
      language,
      body: payload,
    });
  },
};




