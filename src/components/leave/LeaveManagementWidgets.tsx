import React, { useEffect, useMemo, useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { InAppNotification, LeaveApplication, StaffMember, Student, Teacher } from '../../types';
import {
  calculateDailyWorkingHours,
  computeLeaveDaysAndHours,
  getDhakaNow,
  localizeDigits,
} from '../../utils/dateUtils';
import {
  getClassNameLocalized,
  getDesignationLocalized,
  getSectionNameLocalized,
  localizeServerMessage,
} from '../../data/translations';
import {
  AlertCircle,
  Bell,
  Briefcase,
  Calendar,
  CheckCheck,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Paperclip,
  Send,
  Timer,
  Upload,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';

const LEAVE_HOURS: Array<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8> = [1, 2, 3, 4, 5, 6, 7, 8];

export function formatDhakaTimestamp(iso?: string, language: 'bn' | 'en' = 'bn'): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return localizeDigits(iso, language);
  }
  try {
    const dateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(parsed);
    const timeStr = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(parsed);
    const localizedTime =
      language === 'bn'
        ? timeStr.replace('AM', 'পূর্বাহ্ণ').replace('PM', 'অপরাহ্ণ')
        : timeStr;
    return localizeDigits(`${dateStr} · ${localizedTime}`, language);
  } catch {
    return localizeDigits(iso, language);
  }
}

export function formatLeaveDurationText(
  item: Pick<
    LeaveApplication,
    | 'leaveDurationType'
    | 'leaveDurationHours'
    | 'leaveHours'
    | 'leaveDurationLabel'
    | 'totalDays'
    | 'startDate'
    | 'endDate'
  >,
  language: 'bn' | 'en',
  dailyWorkingHours: number = 7
): string {
  const { days, hours, isPartial } = computeLeaveDaysAndHours(item, dailyWorkingHours);
  if (isPartial) {
    return language === 'bn'
      ? `${localizeDigits(hours, 'bn')} ঘণ্টা (${localizeDigits(days, 'bn')} দিন)`
      : `${hours} Hr${hours > 1 ? 's' : ''} (${days} day)`;
  }
  return language === 'bn'
    ? `${localizeDigits(days, 'bn')} দিন (${localizeDigits(hours, 'bn')} ঘণ্টা)`
    : `${days} day${days > 1 ? 's' : ''} (${hours} hrs)`;
}

export function getLeaveTypeLabelLocalized(
  lt: LeaveApplication['leaveType'],
  pickLang: (bn?: string | null, en?: string | null) => string
): string {
  switch (lt) {
    case 'sick':
      return pickLang('অসুস্থতাজনিত ছুটি', 'Sick Leave');
    case 'casual':
      return pickLang('ব্যক্তিগত / নৈমিত্তিক ছুটি', 'Casual / Personal Leave');
    case 'emergency':
      return pickLang('জরুরি ছুটি', 'Emergency Leave');
    default:
      return pickLang('অন্যান্য', 'Other');
  }
}

interface LeaveNotificationsPanelProps {
  title?: string;
  compact?: boolean;
  onSelectLeaveNotification?: (notif: InAppNotification) => void;
}

export const LeaveNotificationsPanel: React.FC<LeaveNotificationsPanelProps> = ({
  title,
  compact = false,
  onSelectLeaveNotification,
}) => {
  const {
    inAppNotifications,
    currentUser,
    currentRole,
    language,
    pickLang,
    markInAppNotificationRead,
    markAllInAppNotificationsRead,
  } = useSchool();

  const isHT = currentRole === 'headteacher' || currentRole === 'admin';
  const readerKeys = useMemo(
    () => [currentUser?.userId, currentRole || ''].filter(Boolean) as string[],
    [currentUser?.userId, currentRole]
  );

  const leaveNotifications = useMemo(() => {
    return (inAppNotifications || []).filter((n) => {
      if (!n) return false;
      const isLeave =
        n.type === 'leave_request' || n.type === 'leave_approved' || n.type === 'leave_rejected';
      if (!isLeave) return false;
      if (isHT) return n.type === 'leave_request';
      return n.type === 'leave_approved' || n.type === 'leave_rejected';
    });
  }, [inAppNotifications, isHT]);

  const unreadItems = useMemo(
    () =>
      leaveNotifications.filter((n) => {
        const readBy = Array.isArray(n.isReadBy) ? n.isReadBy : [];
        return !readerKeys.some((k) => readBy.includes(k));
      }),
    [leaveNotifications, readerKeys]
  );

  if (leaveNotifications.length === 0) {
    return null;
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-700">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span>{title || pickLang('ছুটি সংক্রান্ত নোটিফিকেশন', 'Leave Notifications')}</span>
              {unreadItems.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white">
                  {localizeDigits(unreadItems.length, language)} {pickLang('নতুন', 'New')}
                </span>
              )}
            </h3>
            <p className="text-[11px] text-slate-500">
              {isHT
                ? pickLang('শিক্ষার্থী, শিক্ষক ও কর্মচারীদের নতুন ছুটির আবেদনের তাৎক্ষণিক বার্তা', 'Instant alerts when students, teachers, or staff submit leave requests')
                : pickLang('প্রধান শিক্ষকের অনুমোদন বা বাতিলের সিদ্ধান্ত ও কারণ', 'Approval or rejection decisions from the Headteacher')}
            </p>
          </div>
        </div>

        {unreadItems.length > 0 && (
          <button
            type="button"
            onClick={() => void markAllInAppNotificationsRead()}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>{pickLang('সব পঠিত করুন', 'Mark All Read')}</span>
          </button>
        )}
      </div>

      <div className={`space-y-2.5 ${compact ? 'max-h-64 overflow-y-auto pr-1' : 'max-h-80 overflow-y-auto pr-1'}`}>
        {leaveNotifications.slice(0, compact ? 5 : 15).map((notif) => {
          const readBy = Array.isArray(notif.isReadBy) ? notif.isReadBy : [];
          const isUnread = !readerKeys.some((k) => readBy.includes(k));
          const isApproved = notif.type === 'leave_approved';
          const isRejected = notif.type === 'leave_rejected';

          return (
            <div
              key={notif.id}
              onClick={() => {
                if (isUnread) void markInAppNotificationRead(notif.id);
                onSelectLeaveNotification?.(notif);
              }}
              className={`p-3 rounded-xl border text-xs transition cursor-pointer ${
                isRejected
                  ? isUnread
                    ? 'bg-rose-50/90 border-rose-300 ring-1 ring-rose-200'
                    : 'bg-rose-50/40 border-rose-200'
                  : isApproved
                  ? isUnread
                    ? 'bg-emerald-50/90 border-emerald-300 ring-1 ring-emerald-200'
                    : 'bg-emerald-50/40 border-emerald-200'
                  : isUnread
                  ? 'bg-amber-50/90 border-amber-300 ring-1 ring-amber-200'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isApproved ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                  ) : isRejected ? (
                    <XCircle className="w-4 h-4 text-rose-700 flex-shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-700 flex-shrink-0" />
                  )}
                  <span className="font-bold text-slate-900">{notif.title}</span>
                  {isUnread && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black uppercase">
                      {pickLang('নতুন', 'New')}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-mono text-slate-500">
                  {formatDhakaTimestamp(notif.createdAt, language)}
                </span>
              </div>

              <p className="text-slate-700 mt-1.5 leading-relaxed">{notif.message}</p>

              {isRejected && notif.rejectionReason && (
                <div className="mt-2 p-2 rounded-lg bg-white border border-rose-200 text-rose-900 text-[11px]">
                  <span className="font-bold">{pickLang('বাতিলের কারণ:', 'Rejection Reason:')}</span>{' '}
                  <span>{notif.rejectionReason}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ALLOWED_ATTACHMENT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB

export function isSafeLeaveDocumentUrl(url?: string): boolean {
  if (!url) return false;
  return /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(url.trim());
}

export function triggerSafeDocumentDownload(dataUrl: string, fileName?: string): void {
  if (!isSafeLeaveDocumentUrl(dataUrl)) return;
  try {
    const [header, b64] = dataUrl.split(',');
    const mimeMatch = header.match(/^data:([^;]+);base64$/);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mime });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = (fileName || 'leave-supporting-document').replace(/[\\/:*?"<>|]/g, '_');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
  } catch {
    // ignore malformed data URL
  }
}

export const LeaveAttachmentBadge: React.FC<{
  documentUrl?: string;
  attachmentName?: string;
  attachmentMimeType?: string;
}> = ({ documentUrl, attachmentName, attachmentMimeType }) => {
  const { pickLang } = useSchool();
  const [previewOpen, setPreviewOpen] = useState(false);

  if (!documentUrl || !isSafeLeaveDocumentUrl(documentUrl)) return null;
  const isImage =
    (attachmentMimeType && attachmentMimeType.startsWith('image/')) ||
    documentUrl.startsWith('data:image/');
  const displayName = attachmentName || pickLang('সংযুক্ত ডকুমেন্ট', 'Supporting Document');

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1 font-medium text-slate-700 truncate max-w-[220px]">
          <Paperclip className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0" />
          <span className="truncate">{displayName}</span>
        </span>
        {isImage && (
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:text-emerald-950 underline underline-offset-2 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{pickLang('দেখুন', 'Preview')}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => triggerSafeDocumentDownload(documentUrl, displayName)}
          className="inline-flex items-center gap-1 font-bold text-slate-700 hover:text-slate-950 underline underline-offset-2 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{pickLang('ডাউনলোড', 'Download')}</span>
        </button>
      </div>

      {previewOpen && isImage && (
        <div
          className="fixed inset-0 z-[80] bg-slate-950/75 flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 truncate">{displayName}</span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                aria-label={pickLang('বন্ধ করুন', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-50 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={documentUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[65vh] rounded-lg object-contain border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface LeaveApplicationFormCardProps {
  mode: 'student' | 'teacher' | 'staff' | 'guardian';
  student?: Student | null;
  teacher?: Teacher | null;
  staff?: StaffMember | null;
  guardianChildren?: Student[];
  defaultChildId?: string;
  compact?: boolean;
  onSubmitted?: () => void;
}

export const LeaveApplicationFormCard: React.FC<LeaveApplicationFormCardProps> = ({
  mode,
  student,
  teacher,
  staff,
  guardianChildren = [],
  defaultChildId,
  compact = false,
  onSubmitted,
}) => {
  const {
    addLeaveApplication,
    classes,
    currentUser,
    schedule,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const dailyWorkingHours = useMemo(
    () =>
      schedule.dailyWorkingHours ||
      calculateDailyWorkingHours(
        schedule.openingTime || '08:00',
        schedule.teacherClosingTime || schedule.closingTime || '15:00'
      ),
    [schedule.dailyWorkingHours, schedule.openingTime, schedule.teacherClosingTime, schedule.closingTime]
  );

  // Default to Full Day / Date Range (keeping Hourly as optional toggle)
  const [durationType, setDurationType] = useState<'full_day' | 'partial_hours'>('full_day');
  const [startDate, setStartDate] = useState<string>(() => getDhakaNow().dateISO);
  const [endDate, setEndDate] = useState<string>(() => getDhakaNow().dateISO);
  const [leaveDurationHours, setLeaveDurationHours] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8>(2);
  const [leaveType, setLeaveType] = useState<LeaveApplication['leaveType']>('sick');
  const [reason, setReason] = useState<string>('');

  // Guardian mode state: linked child selector or manual student entry fallback
  const [selectedChildId, setSelectedChildId] = useState<string>(
    defaultChildId || guardianChildren[0]?.id || ''
  );
  const [manualStudentName, setManualStudentName] = useState<string>('');
  const [manualClassId, setManualClassId] = useState<string>(classes[0]?.id || 'class_1');
  const [manualSection, setManualSection] = useState<string>('A');
  const [manualRollNo, setManualRollNo] = useState<string>('');

  // Optional supporting document upload
  const [attachmentName, setAttachmentName] = useState<string>('');
  const [attachmentMimeType, setAttachmentMimeType] = useState<string>('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string>('');
  const [attachmentSizeLabel, setAttachmentSizeLabel] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [liveTimeLabel, setLiveTimeLabel] = useState<string>(() =>
    formatDhakaTimestamp(new Date().toISOString(), language)
  );

  useEffect(() => {
    if (defaultChildId) {
      setSelectedChildId(defaultChildId);
    } else if (guardianChildren.length > 0 && !guardianChildren.some((c) => c.id === selectedChildId)) {
      setSelectedChildId(guardianChildren[0].id);
    }
  }, [defaultChildId, guardianChildren, selectedChildId]);

  useEffect(() => {
    const updateClock = () => setLiveTimeLabel(formatDhakaTimestamp(new Date().toISOString(), language));
    updateClock();
    const timer = window.setInterval(updateClock, 30000);
    return () => window.clearInterval(timer);
  }, [language]);

  const activeGuardianChild = useMemo(() => {
    if (mode !== 'guardian' || guardianChildren.length === 0) return null;
    return guardianChildren.find((c) => c.id === selectedChildId) || guardianChildren[0];
  }, [mode, guardianChildren, selectedChildId]);

  const computedTotals = useMemo(
    () =>
      computeLeaveDaysAndHours(
        {
          leaveDurationType: durationType,
          startDate,
          endDate: durationType === 'full_day' ? endDate : startDate,
          leaveDurationHours: durationType === 'partial_hours' ? leaveDurationHours : undefined,
        },
        dailyWorkingHours
      ),
    [durationType, startDate, endDate, leaveDurationHours, dailyWorkingHours]
  );

  const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_ATTACHMENT_TYPES.has(file.type)) {
      setFeedback({
        type: 'error',
        text: pickLang(
          'শুধুমাত্র JPG, PNG, WebP ছবি বা PDF ডকুমেন্ট সংযুক্ত করা যাবে।',
          'Only JPG, PNG, WebP images or PDF documents are supported.'
        ),
      });
      e.target.value = '';
      return;
    }

    if (file.size > MAX_ATTACHMENT_BYTES) {
      setFeedback({
        type: 'error',
        text: pickLang(
          'ফাইলের আকার সর্বোচ্চ ২ মেগাবাইট (2 MB) হতে পারবে।',
          'Supporting file must be 2 MB or smaller.'
        ),
      });
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!isSafeLeaveDocumentUrl(result)) {
        setFeedback({
          type: 'error',
          text: pickLang('ফাইলটি পাঠযোগ্য নয়। আবার চেষ্টা করুন।', 'Could not read attachment file. Please try again.'),
        });
        return;
      }
      setAttachmentName(file.name);
      setAttachmentMimeType(file.type);
      setAttachmentDataUrl(result);
      const kb = Math.max(1, Math.round(file.size / 1024));
      setAttachmentSizeLabel(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
    };
    reader.onerror = () => {
      setFeedback({
        type: 'error',
        text: pickLang('ফাইল আপলোড ব্যর্থ হয়েছে।', 'Failed to read file.'),
      });
    };
    reader.readAsDataURL(file);
  };

  const clearAttachment = () => {
    setAttachmentName('');
    setAttachmentMimeType('');
    setAttachmentDataUrl('');
    setAttachmentSizeLabel('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!startDate) {
      setFeedback({ type: 'error', text: pickLang('ছুটির তারিখ নির্বাচন করুন।', 'Please select a start date.') });
      return;
    }
    if (durationType === 'full_day' && (!endDate || endDate < startDate)) {
      setFeedback({
        type: 'error',
        text: pickLang(
          'শেষের তারিখ শুরুর তারিখের সমান বা পরবর্তী হতে হবে।',
          'End date must be on or after the start date.'
        ),
      });
      return;
    }
    if (!reason.trim()) {
      setFeedback({ type: 'error', text: pickLang('ছুটির বিস্তারিত কারণ লিখুন।', 'Please enter a detailed reason for leave.') });
      return;
    }

    if (mode === 'student' && !student) {
      setFeedback({ type: 'error', text: pickLang('শিক্ষার্থী প্রোফাইল পাওয়া যায়নি।', 'Student profile not found.') });
      return;
    }
    if (mode === 'teacher' && !teacher) {
      setFeedback({ type: 'error', text: pickLang('শিক্ষক প্রোফাইল পাওয়া যায়নি।', 'Teacher profile not found.') });
      return;
    }
    if (mode === 'staff' && !staff) {
      setFeedback({ type: 'error', text: pickLang('কর্মচারী প্রোফাইল পাওয়া যায়নি।', 'Staff profile not found.') });
      return;
    }
    if (mode === 'guardian' && !activeGuardianChild) {
      const parsedRoll = Number(manualRollNo);
      if (!manualStudentName.trim() || !manualClassId || !Number.isFinite(parsedRoll) || parsedRoll <= 0) {
        setFeedback({
          type: 'error',
          text: pickLang(
            'শিক্ষার্থীর নাম, শ্রেণি এবং সঠিক রোল নম্বর লিখুন।',
            'Please enter the student name, class, and a valid roll number.'
          ),
        });
        return;
      }
    }

    const effectiveEndDate = durationType === 'full_day' ? endDate : startDate;
    const isGuardianMode = mode === 'guardian';
    const applicantType: LeaveApplication['applicantType'] = isGuardianMode ? 'student' : mode;

    const resolvedApplicantId = isGuardianMode
      ? activeGuardianChild?.id || `guardian-manual-${currentUser?.userId || 'g'}`
      : mode === 'student'
      ? student!.id
      : mode === 'teacher'
      ? teacher!.id
      : staff!.id;

    const resolvedApplicantName = isGuardianMode
      ? activeGuardianChild
        ? pickLang(activeGuardianChild.nameBangla, activeGuardianChild.nameEnglish || activeGuardianChild.nameBangla)
        : manualStudentName.trim()
      : mode === 'student'
      ? pickLang(student!.nameBangla, student!.nameEnglish || student!.nameBangla)
      : mode === 'teacher'
      ? pickLang(teacher!.nameBangla, teacher!.nameEnglish || teacher!.nameBangla)
      : pickLang(staff!.nameBangla, staff!.nameEnglish || staff!.nameBangla);

    setIsSubmitting(true);
    const res = await addLeaveApplication({
      applicantType,
      applicantId: resolvedApplicantId,
      applicantName: resolvedApplicantName,
      ...(applicantType === 'student'
        ? isGuardianMode
          ? activeGuardianChild
            ? {
                classId: activeGuardianChild.classId,
                section: activeGuardianChild.section,
                rollNo: activeGuardianChild.rollNo,
              }
            : {
                classId: manualClassId,
                section: manualSection || 'A',
                rollNo: Number(manualRollNo),
              }
          : {
              classId: student!.classId,
              section: student!.section,
              rollNo: student!.rollNo,
            }
        : mode === 'teacher'
        ? {
            designation: teacher!.designation,
          }
        : {
            designation: staff!.designation,
          }),
      leaveType,
      leaveDurationType: durationType,
      leaveDate: startDate,
      leaveDurationHours: durationType === 'partial_hours' ? leaveDurationHours : undefined,
      leaveHours: computedTotals.hours,
      leaveDurationLabel:
        durationType === 'partial_hours'
          ? `${leaveDurationHours} Hour${leaveDurationHours > 1 ? 's' : ''}`
          : `${computedTotals.days} Day${computedTotals.days > 1 ? 's' : ''} (${computedTotals.hours} hrs)`,
      startDate,
      endDate: effectiveEndDate,
      totalDays: computedTotals.days,
      reason: reason.trim(),
      ...(attachmentDataUrl
        ? {
            documentUrl: attachmentDataUrl,
            attachmentName: attachmentName || 'supporting-document',
            attachmentMimeType: attachmentMimeType || undefined,
          }
        : {}),
      ...(isGuardianMode
        ? {
            submittedByRole: 'guardian',
            submittedByUserId: currentUser?.userId,
            submittedByName: currentUser?.name,
          }
        : {}),
    });
    setIsSubmitting(false);

    if (res.success) {
      setReason('');
      setLeaveDurationHours(2);
      setEndDate(startDate);
      clearAttachment();
      if (isGuardianMode && !activeGuardianChild) {
        setManualStudentName('');
        setManualRollNo('');
      }
      setFeedback({
        type: 'success',
        text: localizeServerMessage(res.message, language),
      });
      onSubmitted?.();
      window.setTimeout(() => setFeedback(null), 5000);
    } else {
      setFeedback({
        type: 'error',
        text: localizeServerMessage(res.message, language),
      });
    }
  };

  return (
    <div
      className={
        compact
          ? 'space-y-4'
          : 'bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4'
      }
    >
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-800" />
              <span>
                {mode === 'guardian'
                  ? pickLang('শিক্ষার্থীর পক্ষে ছুটির আবেদন (অভিভাবক)', 'Leave Application on Behalf of Student')
                  : mode === 'student'
                  ? pickLang('শিক্ষার্থীর ছুটির আবেদন', 'Student Leave Application')
                  : mode === 'staff'
                  ? pickLang('কর্মচারী ছুটির আবেদন', 'Staff Leave Application')
                  : pickLang('শিক্ষক ছুটির আবেদন', 'Teacher Leave Application')}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {pickLang(
                'আবেদন জমা দেওয়ার সাথে সাথে প্রধান শিক্ষকের নোটিফিকেশন ইনবক্সে তাৎক্ষণিক বার্তা পৌঁছাবে।',
                'Submitting sends an instant notification to the Headteacher for review and approval.'
              )}
            </p>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-500">
            {liveTimeLabel}
          </span>
        </div>
      )}

      {/* Auto-bound Applicant Identity Box or Guardian Child Selector / Manual Entry */}
      {mode === 'guardian' ? (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Users className="w-4 h-4 text-emerald-800 flex-shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-500">{pickLang('অভিভাবক:', 'Guardian:')} </span>
                <span className="font-bold text-slate-900">
                  {currentUser?.name?.split('(')[0].trim() || pickLang('অভিভাবক', 'Guardian')}
                </span>
                <span className="text-slate-400 mx-1.5" aria-hidden="true">·</span>
                <span className="text-emerald-800 font-semibold">
                  {pickLang('শিক্ষার্থীর পক্ষে আবেদন', 'Applying for Student')}
                </span>
              </div>
            </div>
            {compact && (
              <span className="text-[11px] font-mono tabular-nums text-slate-500">{liveTimeLabel}</span>
            )}
          </div>

          {guardianChildren.length > 0 ? (
            <div className="space-y-2">
              {guardianChildren.length > 1 && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {pickLang('শিক্ষার্থী নির্বাচন করুন:', 'Select Student:')}
                  </label>
                  <select
                    value={activeGuardianChild?.id || ''}
                    onChange={(e) => setSelectedChildId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {guardianChildren.map((child) => (
                      <option key={child.id} value={child.id}>
                        {pickLang(child.nameBangla, child.nameEnglish || child.nameBangla)} —{' '}
                        {getClassNameLocalized(child.classId, language)} ({pickLang('রোল', 'Roll')}{' '}
                        {formatNumLoc(child.rollNo)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeGuardianChild && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700 pt-0.5">
                  <span>
                    <strong className="text-slate-900">
                      {pickLang(
                        activeGuardianChild.nameBangla,
                        activeGuardianChild.nameEnglish || activeGuardianChild.nameBangla
                      )}
                    </strong>
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span>
                    {getClassNameLocalized(activeGuardianChild.classId, language)}{' '}
                    ({getSectionNameLocalized(activeGuardianChild.section, language)})
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {pickLang('রোল:', 'Roll:')} {formatNumLoc(activeGuardianChild.rollNo)}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 pt-1 border-t border-slate-200/80">
              <p className="text-[11px] text-slate-600">
                {pickLang(
                  'আপনার অ্যাকাউন্টে এখনও সন্তান সংযুক্ত নেই — শিক্ষার্থীর নাম, শ্রেণি ও রোল লিখে সরাসরি আবেদন করুন।',
                  'No linked child yet — enter the student name, class, and roll number below.'
                )}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {pickLang('শিক্ষার্থীর নাম *', 'Student Full Name *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={manualStudentName}
                    onChange={(e) => setManualStudentName(e.target.value)}
                    placeholder={pickLang('শিক্ষার্থীর পূর্ণ নাম লিখুন...', 'Enter student full name...')}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {pickLang('শ্রেণি *', 'Class *')}
                  </label>
                  <select
                    value={manualClassId}
                    onChange={(e) => setManualClassId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {getClassNameLocalized(cls, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {pickLang('শাখা', 'Section')}
                  </label>
                  <select
                    value={manualSection}
                    onChange={(e) => setManualSection(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="A">{getSectionNameLocalized('A', language)}</option>
                    <option value="B">{getSectionNameLocalized('B', language)}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {pickLang('রোল নম্বর *', 'Roll No *')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={manualRollNo}
                    onChange={(e) => setManualRollNo(e.target.value)}
                    placeholder={pickLang('যেমন: ১২', 'e.g. 12')}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
            {mode === 'student' ? (
              <GraduationCap className="w-4 h-4 text-emerald-800 flex-shrink-0" />
            ) : mode === 'staff' ? (
              <Briefcase className="w-4 h-4 text-emerald-800 flex-shrink-0" />
            ) : (
              <UserCheck className="w-4 h-4 text-emerald-800 flex-shrink-0" />
            )}
            <span className="font-bold text-slate-900 truncate">
              {mode === 'student'
                ? pickLang(student?.nameBangla, student?.nameEnglish || student?.nameBangla)
                : mode === 'staff'
                ? pickLang(staff?.nameBangla, staff?.nameEnglish || staff?.nameBangla)
                : pickLang(teacher?.nameBangla, teacher?.nameEnglish || teacher?.nameBangla)}
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            {mode === 'student' && student ? (
              <span className="text-slate-600 font-mono tabular-nums">
                {getClassNameLocalized(student.classId, language)} ({getSectionNameLocalized(student.section, language)}) ·{' '}
                {pickLang('রোল', 'Roll')} {formatNumLoc(student.rollNo)}
              </span>
            ) : mode === 'staff' && staff ? (
              <span className="text-slate-600">{getDesignationLocalized(staff.designation, language)}</span>
            ) : (
              teacher && (
                <span className="text-slate-600">{getDesignationLocalized(teacher.designation, language)}</span>
              )
            )}
          </div>
          {compact && (
            <span className="text-[11px] font-mono tabular-nums text-slate-500">{liveTimeLabel}</span>
          )}
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-700 flex-shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Duration Mode Segmented Toggle — Full Day Default, Hourly Optional */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-slate-700 font-bold">
            {pickLang('ছুটির ধরন ও মেয়াদ', 'Leave Duration Mode')}
          </label>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setDurationType('full_day')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                durationType === 'full_day'
                  ? 'bg-emerald-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {pickLang('পূর্ণ দিবস / তারিখ', 'Full Day / Dates')}
            </button>
            <button
              type="button"
              onClick={() => setDurationType('partial_hours')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                durationType === 'partial_hours'
                  ? 'bg-emerald-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {pickLang('ঘণ্টাভিত্তিক (১–৮ ঘণ্টা)', 'Hourly (1–8 Hrs)')}
            </button>
          </div>
        </div>

        <div className={`grid grid-cols-1 ${durationType === 'full_day' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
          <div>
            <label className="block text-slate-700 font-bold mb-1">
              {pickLang('ছুটির ধরন *', 'Leave Type *')}
            </label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as LeaveApplication['leaveType'])}
              className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="sick">{pickLang('অসুস্থতাজনিত ছুটি', 'Sick Leave')}</option>
              <option value="casual">{pickLang('ব্যক্তিগত / নৈমিত্তিক ছুটি', 'Casual / Personal Leave')}</option>
              <option value="emergency">{pickLang('জরুরি ছুটি', 'Emergency Leave')}</option>
              <option value="other">{pickLang('অন্যান্য', 'Other')}</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-bold mb-1">
              {durationType === 'full_day'
                ? pickLang('শুরুর তারিখ *', 'Start Date *')
                : pickLang('ছুটির তারিখ *', 'Leave Date *')}
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  const v = e.target.value;
                  setStartDate(v);
                  if (endDate < v) setEndDate(v);
                }}
                className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl font-semibold font-mono tabular-nums text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {durationType === 'full_day' && (
            <div>
              <label className="block text-slate-700 font-bold mb-1">
                {pickLang('শেষের তারিখ *', 'End Date *')}
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  required
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl font-semibold font-mono tabular-nums text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>
          )}
        </div>

        {/* Optional 1 to 8 Hour Selector for partial_hours */}
        {durationType === 'partial_hours' && (
          <div>
            <label className="block text-slate-700 font-bold mb-1.5 flex items-center gap-1.5">
              <Timer className="w-4 h-4 text-emerald-700" />
              <span>{pickLang('ছুটির সময়কাল নির্বাচন করুন (১–৮ ঘণ্টা):', 'Select Duration (1–8 Hours):')}</span>
            </label>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {LEAVE_HOURS.map((hrs) => {
                const selected = leaveDurationHours === hrs;
                return (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => setLeaveDurationHours(hrs)}
                    className={`py-2 px-1.5 rounded-xl border text-center font-bold transition-colors cursor-pointer ${
                      selected
                        ? 'bg-emerald-900 border-emerald-900 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-300'
                    }`}
                  >
                    <div className="text-sm font-black font-mono tabular-nums">{formatNumLoc(hrs)}</div>
                    <div className="text-[10px]">
                      {language === 'bn' ? 'ঘণ্টা' : hrs === 1 ? 'Hr' : 'Hrs'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Auto-calculated Total Days & Hours Summary Bar */}
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-emerald-950">
            {pickLang('মোট হিসাবকৃত ছুটি:', 'Auto-Calculated Duration:')}
          </span>
          <span className="font-mono tabular-nums font-extrabold text-emerald-900">
            {durationType === 'full_day'
              ? pickLang(
                  `${formatNumLoc(computedTotals.days)} দিন (${formatNumLoc(computedTotals.hours)} কর্মঘণ্টা)`,
                  `${computedTotals.days} day${computedTotals.days > 1 ? 's' : ''} (${computedTotals.hours} hrs)`
                )
              : pickLang(
                  `${formatNumLoc(computedTotals.hours)} ঘণ্টা (${formatNumLoc(computedTotals.days)} দিন)`,
                  `${computedTotals.hours} hr${computedTotals.hours > 1 ? 's' : ''} (${computedTotals.days} day)`
                )}
          </span>
        </div>

        {/* Detailed Reason */}
        <div>
          <label className="block text-slate-700 font-bold mb-1">
            {pickLang('ছুটির বিস্তারিত কারণ *', 'Detailed Reason for Leave *')}
          </label>
          <textarea
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={pickLang(
              'ছুটি গ্রহণের সুনির্দিষ্ট কারণ বিস্তারিত লিখুন...',
              'Provide a clear reason for your leave request...'
            )}
            className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        {/* Optional Supporting Document Upload */}
        <div className="space-y-1.5">
          <label className="block text-slate-700 font-bold">
            {pickLang(
              'সহায়ক ডকুমেন্ট / চিকিৎসা সনদ সংযুক্তি (ঐচ্ছিক)',
              'Supporting Attachment / Document (Optional)'
            )}
          </label>
          {attachmentDataUrl ? (
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-2 min-w-0">
                <Paperclip className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{attachmentName}</div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {attachmentSizeLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={clearAttachment}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>{pickLang('মুছুন', 'Remove')}</span>
              </button>
            </div>
          ) : (
            <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 hover:bg-emerald-50/40 hover:border-emerald-400 transition-colors cursor-pointer">
              <span className="flex items-center gap-2 text-slate-600 font-medium">
                <Upload className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                <span>
                  {pickLang(
                    'ডকুমেন্ট বা ছবি নির্বাচন করুন (JPG, PNG, PDF · সর্বোচ্চ ২ MB)',
                    'Attach medical slip or document (JPG, PNG, PDF · max 2 MB)'
                  )}
                </span>
              </span>
              <span className="text-[11px] font-bold text-emerald-800 whitespace-nowrap">
                {pickLang('ফাইল বাছাই', 'Choose File')}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleAttachmentChange}
                className="sr-only"
              />
            </label>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[44px] py-2.5 px-4 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>
            {isSubmitting
              ? pickLang('আবেদন পাঠানো হচ্ছে...', 'Submitting Application...')
              : pickLang(
                  `ছুটির আবেদন জমা দিন (${
                    durationType === 'full_day'
                      ? `${formatNumLoc(computedTotals.days)} দিন`
                      : `${formatNumLoc(computedTotals.hours)} ঘণ্টা`
                  })`,
                  `Submit Leave Application (${
                    durationType === 'full_day'
                      ? `${computedTotals.days} day${computedTotals.days > 1 ? 's' : ''}`
                      : `${computedTotals.hours} hr${computedTotals.hours > 1 ? 's' : ''}`
                  })`
                )}
          </span>
        </button>
      </form>
    </div>
  );
};

interface ApplicantLeaveHistoryListProps {
  applications: LeaveApplication[];
  title?: string;
  compact?: boolean;
}

export const ApplicantLeaveHistoryList: React.FC<ApplicantLeaveHistoryListProps> = ({
  applications,
  title,
  compact = false,
}) => {
  const { language, pickLang, formatDateLoc, formatNumLoc } = useSchool();
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  const counts = useMemo(
    () => ({
      all: applications.length,
      pending: applications.filter((a) => a.status === 'pending').length,
      approved: applications.filter((a) => a.status === 'approved').length,
      rejected: applications.filter((a) => a.status === 'rejected').length,
    }),
    [applications]
  );

  const filtered = useMemo(
    () =>
      statusFilter === 'all'
        ? applications
        : applications.filter((a) => a.status === statusFilter),
    [applications, statusFilter]
  );

  return (
    <div
      className={
        compact
          ? 'space-y-4'
          : 'bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <Clock className="w-4 h-4 text-emerald-800" />
          <span>{title || pickLang('আমার ছুটির আবেদনের তালিকা', 'My Leave Applications')}</span>
        </h3>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
          {(
            [
              { id: 'all', labelBn: 'সকল', labelEn: 'All', count: counts.all },
              { id: 'pending', labelBn: 'অপেক্ষমাণ', labelEn: 'Pending', count: counts.pending },
              { id: 'approved', labelBn: 'অনুমোদিত', labelEn: 'Approved', count: counts.approved },
              { id: 'rejected', labelBn: 'প্রত্যাখ্যাত', labelEn: 'Rejected', count: counts.rejected },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {pickLang(tab.labelBn, tab.labelEn)}{' '}
                <span className="font-mono tabular-nums">({formatNumLoc(tab.count)})</span>
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-8 text-xs text-slate-500">
          {pickLang('এই ক্যাটাগরিতে কোনো ছুটির আবেদন নেই।', 'No leave applications found in this category.')}
        </div>
      ) : (
        <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
          {filtered.map((item) => {
            const rejectText =
              item.rejectionReason || (item.status === 'rejected' ? item.reviewRemarks : undefined);
            const hasMultiDay = item.endDate && item.startDate && item.endDate > item.startDate;
            return (
              <div key={item.id} className="p-3.5 text-xs space-y-2 hover:bg-slate-50/70 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-700">
                    <span className="font-bold text-slate-900 font-mono tabular-nums">
                      {formatDateLoc(item.startDate || item.leaveDate || '')}
                      {hasMultiDay ? ` – ${formatDateLoc(item.endDate)}` : ''}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="font-semibold text-emerald-900 font-mono tabular-nums">
                      {formatLeaveDurationText(item, language)}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-600">
                      {getLeaveTypeLabelLocalized(item.leaveType, pickLang)}
                    </span>
                  </div>

                  <span
                    className={`text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap ${
                      item.status === 'approved'
                        ? 'text-emerald-800'
                        : item.status === 'rejected'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {item.status === 'approved' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> {pickLang('অনুমোদিত', 'Approved')}
                      </>
                    ) : item.status === 'rejected' ? (
                      <>
                        <XCircle className="w-3.5 h-3.5" /> {pickLang('প্রত্যাখ্যাত', 'Rejected')}
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5" /> {pickLang('অপেক্ষমাণ', 'Pending')}
                      </>
                    )}
                  </span>
                </div>

                {item.submittedByRole === 'guardian' && (
                  <div className="text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-800">{item.applicantName}</span>
                    {item.classId ? ` · ${getClassNameLocalized(item.classId, language)}` : ''}
                    {item.rollNo ? ` · ${pickLang('রোল', 'Roll')} ${formatNumLoc(item.rollNo)}` : ''}
                  </div>
                )}

                <p className="text-slate-700 leading-relaxed">{item.reason}</p>

                <LeaveAttachmentBadge
                  documentUrl={item.documentUrl}
                  attachmentName={item.attachmentName}
                  attachmentMimeType={item.attachmentMimeType}
                />

                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {pickLang('আবেদনের সময়:', 'Applied:')}{' '}
                  {formatDhakaTimestamp(item.applicationTime || item.appliedAt, language)}
                </div>

                {item.status === 'approved' && item.reviewedBy && (
                  <div className="pt-1.5 border-t border-slate-100 text-emerald-900 text-[11px]">
                    <span className="font-bold">{pickLang('অনুমোদনকারী:', 'Approved by:')}</span>{' '}
                    {item.reviewedBy}
                    {item.reviewRemarks ? ` — "${item.reviewRemarks}"` : ''}
                  </div>
                )}

                {item.status === 'rejected' && (
                  <div className="pt-1.5 border-t border-rose-100 text-rose-900 text-[11px] space-y-0.5">
                    {rejectText && (
                      <div>
                        <span className="font-bold">{pickLang('মন্তব্য / কারণ:', 'Remark:')}</span>{' '}
                        <span>{rejectText}</span>
                      </div>
                    )}
                    {item.reviewedBy && (
                      <div className="text-[10px] text-rose-700">
                        {pickLang('সিদ্ধান্তকারী:', 'Reviewed by:')} {item.reviewedBy}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

