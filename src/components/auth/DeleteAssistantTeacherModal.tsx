import React, { useState, useEffect } from 'react';
import { Teacher, DeletedAccountRecord } from '../../types';
import { UserAvatar } from '../common/UserAvatar';
import { useSchool } from '../../context/SchoolContext';
import { getDesignationLocalized } from '../../data/translations';
import {
  AlertTriangle,
  Lock,
  Smartphone,
  ShieldAlert,
  CheckCircle2,
  X,
  Trash2,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';

interface DeleteAssistantTeacherModalProps {
  isOpen: boolean;
  teacher: Teacher | null;
  onClose: () => void;
  onSuccess: (deletionLog: DeletedAccountRecord, message: string) => void;
  deleteAssistantTeacherAccount: (
    teacherId: string,
    authData: { authMethod: 'password' | 'otp'; password?: string; otp?: string; reason: string }
  ) => Promise<{ success: boolean; message: string; deletionLog?: DeletedAccountRecord }>;
  requestAssistantDeletionOtp: () => Promise<{ success: boolean; message: string; maskedMobile?: string }>;
}

export const DeleteAssistantTeacherModal: React.FC<DeleteAssistantTeacherModalProps> = ({
  isOpen,
  teacher,
  onClose,
  onSuccess,
  deleteAssistantTeacherAccount,
  requestAssistantDeletionOtp,
}) => {
  const { language, t } = useSchool();
  const [authMethod, setAuthMethod] = useState<'password' | 'otp'>('password');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [reason, setReason] = useState(t('delTeacherReasonDefault'));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpFeedback, setOtpFeedback] = useState<string | null>(null);
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);

  useEffect(() => {
    setReason(t('delTeacherReasonDefault'));
  }, [language]);

  if (!isOpen || !teacher) return null;

  const isHeadteacherAccount =
    teacher.role === 'headteacher' ||
    teacher.employeeId === 'CCS-EMP-001' ||
    teacher.nameBangla.includes('সোহেল রানা') ||
    (teacher.nameEnglish && teacher.nameEnglish.toLowerCase().includes('sohel rana')) ||
    teacher.mobile.replace(/[^0-9]/g, '') === '01324221733';

  const handleSendOtp = async () => {
    setIsRequestingOtp(true);
    setErrorMessage(null);
    setOtpFeedback(null);
    try {
      const res = await requestAssistantDeletionOtp();
      if (res.success) {
        setOtpRequested(true);
        setOtpFeedback(res.message);
      } else {
        setErrorMessage(res.message);
      }
    } catch (err: any) {
      setErrorMessage(err.message || t('authRecoveryCodeError'));
    } finally {
      setIsRequestingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isHeadteacherAccount) {
      setErrorMessage(t('delTeacherHeadForbiddenTitle'));
      return;
    }

    if (!reason.trim()) {
      setErrorMessage(t('delTeacherErrReason'));
      return;
    }

    if (authMethod === 'password' && !password.trim()) {
      setErrorMessage(t('delTeacherErrPass'));
      return;
    }

    if (authMethod === 'otp' && !otp.trim()) {
      setErrorMessage(t('delTeacherErrOtp'));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await deleteAssistantTeacherAccount(teacher.id, {
        authMethod,
        password: password.trim(),
        otp: otp.trim(),
        reason: reason.trim(),
      });

      if (result.success && result.deletionLog) {
        onSuccess(result.deletionLog, result.message);
        onClose();
      } else {
        setErrorMessage(result.message || t('delTeacherErrFailed'));
      }
    } catch (err: any) {
      setErrorMessage(err.message || t('delTeacherErrFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const teacherDisplayName =
    language === 'bn'
      ? teacher.nameBangla || teacher.nameEnglish
      : teacher.nameEnglish || teacher.nameBangla;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-rose-300 overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-gradient-to-r from-rose-900 via-rose-800 to-slate-900 text-white px-6 py-4.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-700/60 rounded-xl border border-rose-500/50">
              <ShieldAlert className="w-6 h-6 text-rose-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-rose-500 text-white">
                  {t('delTeacherAuthBadge')}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
                {t('delTeacherTitle')}
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg text-rose-200 hover:text-white hover:bg-rose-700/50 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs text-slate-700">
          {isHeadteacherAccount ? (
            <div className="p-4 bg-rose-100 border border-rose-300 rounded-xl text-rose-900 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm">{t('delTeacherHeadForbiddenTitle')}</p>
                <p className="text-xs text-rose-800 mt-1">
                  {t('delTeacherHeadForbiddenDesc')}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-4">
                <div className="relative">
                  <UserAvatar
                    type="teacher"
                    id={teacher.id}
                    name={teacherDisplayName}
                    photoUrl={teacher.photoUrl}
                    size="lg"
                    className="ring-2 ring-rose-300"
                  />
                  <span className="absolute -bottom-1 -right-1 px-1.5 py-0.2 bg-rose-600 text-white text-[9px] font-bold rounded-full">
                    {t('delTeacherAssistantBadge')}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-slate-900 truncate">
                      {teacherDisplayName}
                    </span>
                    <span className="px-2 py-0.5 text-[10px] font-mono bg-indigo-50 text-indigo-700 rounded border border-indigo-200 font-bold">
                      {teacher.employeeId}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 font-medium">
                    {getDesignationLocalized(teacher.designation, language)}
                  </p>
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-800 mt-1">
                    <Smartphone className="w-3.5 h-3.5 text-slate-500" />
                    <span>{teacher.mobile}</span>
                  </div>
                </div>

                <div className="text-right">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      teacher.isSubAccountDisabled || teacher.status === 'inactive'
                        ? 'bg-amber-100 text-amber-800 border border-amber-200'
                        : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {teacher.isSubAccountDisabled || teacher.status === 'inactive'
                      ? t('inactive')
                      : t('active')}
                  </span>
                </div>
              </div>

              <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>{t('delTeacherDataSafetyTitle')}</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-[11px] text-amber-950/85 pl-1">
                  <li>
                    <b>{t('delTeacherDataSafety1Title')}</b> {t('delTeacherDataSafety1Desc')}
                  </li>
                  <li>
                    <b>{t('delTeacherDataSafety2Title')}</b> {t('delTeacherDataSafety2Desc')}
                  </li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  {t('delTeacherReasonLabel')} <span className="text-rose-500">*</span>:
                </label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t('delTeacherReasonPlaceholder')}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>

              <div className="space-y-3 pt-1">
                <label className="block font-bold text-slate-800">
                  {t('delTeacherAuthMethodLabel')} <span className="text-rose-500">*</span>:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('password');
                      setErrorMessage(null);
                    }}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                      authMethod === 'password'
                        ? 'bg-rose-50 border-rose-400 text-rose-800 shadow-2xs ring-1 ring-rose-400'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{t('delTeacherPassMethod')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('otp');
                      setErrorMessage(null);
                    }}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                      authMethod === 'otp'
                        ? 'bg-rose-50 border-rose-400 text-rose-800 shadow-2xs ring-1 ring-rose-400'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>{t('delTeacherOtpMethod')}</span>
                  </button>
                </div>

                {authMethod === 'password' && (
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <label className="block font-semibold text-slate-700 text-[11px]">
                      {t('delTeacherPassInputLabel')}
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t('delTeacherPassInputPlaceholder')}
                        className="w-full pl-3 pr-10 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-500">
                      {t('delTeacherPassHint')}
                    </p>
                  </div>
                )}

                {authMethod === 'otp' && (
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-800 text-[11px]">
                          {t('delTeacherHeadMobileLabel')}
                        </p>
                        <p className="font-mono text-xs font-bold text-slate-900">01324***733</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={isRequestingOtp}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition shadow-2xs disabled:opacity-50"
                      >
                        {isRequestingOtp
                          ? t('delTeacherOtpSending')
                          : otpRequested
                          ? t('delTeacherOtpResend')
                          : t('authSendOtpBtn')}
                      </button>
                    </div>

                    {otpFeedback && (
                      <p className="text-[11px] text-emerald-700 font-medium bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                        {otpFeedback}
                      </p>
                    )}

                    <div>
                      <label className="block font-semibold text-slate-700 text-[11px] mb-1">
                        {t('delTeacherOtpInputLabel')}
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder={t('delTeacherOtpPlaceholder')}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold tracking-widest text-center focus:ring-2 focus:ring-rose-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-800 font-semibold text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition"
                >
                  {t('cancel')}
                </button>

                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting || isHeadteacherAccount}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold rounded-xl shadow-md transition flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isSubmitting ? t('delTeacherSubmitting') : t('delTeacherConfirmBtn')}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
