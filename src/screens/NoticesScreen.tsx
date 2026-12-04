import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import { AdmissionApplication, InAppNotification, LeaveApplication, Notice } from '../types';
import { OfficialLogo } from '../components/OfficialLogo';
import { NoticePermissionRequest } from '../components/notices/NoticePermissionPage';
import { HeadteacherSignatureBlock } from '../components/common/HeadteacherSignatureBlock';
import { getClassNameLocalized, localizeServerMessage } from '../data/translations';
import { localizeDigits } from '../utils/dateUtils';
import { AdmissionApproveModal } from '../components/admission/AdmissionApproveModal';
import {
  formatDhakaTimestamp,
  formatLeaveDurationText,
  getLeaveTypeLabelLocalized,
} from '../components/leave/LeaveManagementWidgets';
import {
  Bell,
  Plus,
  Printer,
  X,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Clock,
  Calendar,
  User,
  Users,
  Edit3,
  Trash2,
  CheckCheck,
  AlertTriangle,
  XCircle,
  MessageSquare,
  UserPlus,
  FileText,
  ChevronRight,
  Megaphone,
} from 'lucide-react';
import { DirectSmsModal } from '../components/notices/DirectSmsModal';
import { ConfirmRejectModal } from '../components/common/ConfirmRejectModal';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface NoticesScreenProps {
  mode?: 'board' | 'notifications';
  onBack?: () => void;
  onRequestNoticePermission?: (req: NoticePermissionRequest) => void;
  noticeFeedback?: { text: string; isError?: boolean } | null;
  onClearNoticeFeedback?: () => void;
  authorizedNoticeIds?: string[];
  authorizedPrintNoticeId?: string | null;
  onClearAuthorizedPrintNotice?: () => void;
  initialNoticeId?: string;
  onClearInitialNoticeId?: () => void;
}

type DetailTarget =
  | { kind: 'notice'; noticeId: string }
  | { kind: 'admission'; applicationId: string; notifId?: string }
  | { kind: 'leave'; leaveId: string; notifId?: string }
  | { kind: 'alert'; notifId: string };

interface UnifiedFeedItem {
  id: string;
  kind: 'notice' | 'admission' | 'leave' | 'alert';
  title: string;
  subtitle: string;
  timestampMs: number;
  timeText: string;
  isUnread: boolean;
  statusLabel?: string;
  statusTone?: 'pending' | 'approved' | 'rejected';
  detailTarget: DetailTarget;
}

export const NoticesScreen: React.FC<NoticesScreenProps> = ({
  mode = 'notifications',
  onBack,
  onRequestNoticePermission,
  noticeFeedback,
  onClearNoticeFeedback,
  authorizedNoticeIds = [],
  authorizedPrintNoticeId,
  onClearAuthorizedPrintNotice,
  initialNoticeId,
  onClearInitialNoticeId,
}) => {
  const isNoticeBoardMode = mode === 'board';
  const {
    classes,
    students,
    boardNotices,
    publishNotice,
    editNotice,
    deleteNotice,
    reviewNoticeApproval,
    markNoticeAsRead,
    isNoticeRead,
    inAppNotifications,
    markInAppNotificationRead,
    markAllNotificationsRead,
    admissionApplications,
    reviewAdmissionApplicationControl,
    leaveApplications,
    reviewLeaveApplication,
    currentRole,
    currentUser,
    schoolInfo,
    language,
    t,
    pickLang,
    formatDateLoc,
    formatNumLoc,
    formatMoneyLoc,
  } = useSchool();

  const isAdminOrHead = currentRole === 'headteacher' || currentRole === 'admin';
  const canPublishOrEdit = isAdminOrHead || currentRole === 'assistant_headteacher';
  const canDelete = isAdminOrHead;

  const [boardStatusFilter, setBoardStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [selectedDetail, setSelectedDetail] = useState<DetailTarget | null>(
    initialNoticeId ? { kind: 'notice', noticeId: initialNoticeId } : null
  );

  const [isNewNoticeOpen, setIsNewNoticeOpen] = useState<boolean>(false);
  const [isDirectSmsOpen, setIsDirectSmsOpen] = useState<boolean>(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [pendingDeleteNotice, setPendingDeleteNotice] = useState<Notice | null>(null);
  const [selectedNoticeForPrint, setSelectedNoticeForPrint] = useState<Notice | null>(null);
  const [localActionFeedback, setLocalActionFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  // Reject state for Notice / Admission / Leave detail pages
  const [isRejectPanelOpen, setIsRejectPanelOpen] = useState(false);
  const [rejectReasonText, setRejectReasonText] = useState('');
  const [pendingConfirmReject, setPendingConfirmReject] = useState<
    | { kind: 'admission'; app: AdmissionApplication }
    | { kind: 'leave'; leave: LeaveApplication }
    | null
  >(null);

  // Popup modal state for Headteacher Admission Approval (Roll Number, Section, Session)
  const [approvingAdmissionApp, setApprovingAdmissionApp] = useState<AdmissionApplication | null>(null);

  // Create Notice Form State
  const [titleBangla, setTitleBangla] = useState<string>('');
  const [titleEnglish, setTitleEnglish] = useState<string>('');
  const [contentBangla, setContentBangla] = useState<string>('');
  const [contentEnglish, setContentEnglish] = useState<string>('');
  const [targetAudience, setTargetAudience] = useState<'all' | 'teachers' | 'students' | 'guardians' | 'class'>('all');
  const [isUrgent, setIsUrgent] = useState<boolean>(false);
  const [sendSmsWithNotice, setSendSmsWithNotice] = useState<boolean>(false);

  // Edit Notice Form State
  const [editTitleBn, setEditTitleBn] = useState('');
  const [editTitleEn, setEditTitleEn] = useState('');
  const [editContentBn, setEditContentBn] = useState('');
  const [editContentEn, setEditContentEn] = useState('');
  const [editAudience, setEditAudience] = useState<'all' | 'teachers' | 'students' | 'guardians' | 'class'>('all');
  const [editIsUrgent, setEditIsUrgent] = useState(false);
  const [editRepublishAsNew, setEditRepublishAsNew] = useState(false);

  useEffect(() => {
    if (initialNoticeId) {
      setSelectedDetail({ kind: 'notice', noticeId: initialNoticeId });
      onClearInitialNoticeId?.();
    }
  }, [initialNoticeId, onClearInitialNoticeId]);

  useEffect(() => {
    if (!authorizedPrintNoticeId) return;
    const found = boardNotices.find((n) => n.id === authorizedPrintNoticeId);
    if (found) {
      setSelectedNoticeForPrint(found);
      onClearAuthorizedPrintNotice?.();
    }
  }, [authorizedPrintNoticeId, boardNotices, onClearAuthorizedPrintNotice]);

  const readerKeys = useMemo(
    () => [currentUser?.userId || '', currentRole || ''].filter(Boolean),
    [currentUser?.userId, currentRole]
  );

  const isInAppNotifUnread = (notif: InAppNotification): boolean => {
    const readBy = Array.isArray(notif.isReadBy) ? notif.isReadBy : [];
    return !readerKeys.some((k) => readBy.includes(k));
  };

  const formatNoticeDateTime = (notice: Notice) => {
    const iso = notice.republishedAt || notice.createdAt || (notice.date ? `${notice.date}T09:00:00.000Z` : '');
    const datePart = formatDateLoc(notice.date || iso.slice(0, 10));
    let timePart = '';
    if (iso && iso.includes('T')) {
      try {
        const parsed = new Date(iso);
        if (!Number.isNaN(parsed.getTime())) {
          const formatted = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Dhaka',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          }).format(parsed);
          timePart = localizeDigits(
            language === 'bn'
              ? formatted.replace('AM', 'পূর্বাহ্ণ').replace('PM', 'অপরাহ্ণ')
              : formatted,
            language
          );
        }
      } catch {
        timePart = '';
      }
    }
    return { datePart, timePart };
  };

  const getLocalizedAuthorName = (authorName: string) => {
    if (!authorName) return pickLang('অধ্যক্ষ মহোদয়ের কার্যালয়', 'Office of the Principal');
    if (language === 'en') {
      if (authorName.includes('অ্যাডমিন') || authorName.toLowerCase() === 'admin') return 'Administration';
      if (authorName.includes('অধ্যক্ষ') || authorName.includes('প্রধান শিক্ষক')) {
        if (authorName.includes('সহকারী')) return 'Assistant Headteacher';
        return 'Office of the Principal';
      }
    } else {
      if (authorName.toLowerCase().includes('administration') || authorName.toLowerCase() === 'admin') {
        return 'অ্যাডমিন ও পরিচালনা পর্ষদ';
      }
      if (authorName.toLowerCase().includes('office of the principal') || authorName.toLowerCase() === 'headteacher') {
        return 'অধ্যক্ষ মহোদয়ের কার্যালয়';
      }
      if (authorName.toLowerCase().includes('assistant headteacher')) {
        return 'সহকারী প্রধান শিক্ষক';
      }
    }
    return authorName;
  };

  const getAudienceLabel = (aud: string) => {
    switch (aud) {
      case 'all':
        return pickLang('সকল', 'All');
      case 'teachers':
        return pickLang('শিক্ষকবৃন্দ', 'Teachers');
      case 'students':
        return pickLang('শিক্ষার্থীবৃন্দ', 'Students');
      case 'guardians':
        return pickLang('অভিভাবকবৃন্দ', 'Guardians');
      default:
        return pickLang('শিক্ষার্থী ও অভিভাবক', 'Students & Guardians');
    }
  };

  const getStatusText = (status?: string) => {
    if (status === 'pending') return pickLang('অপেক্ষমাণ', 'Pending');
    if (status === 'rejected') return pickLang('প্রত্যাখ্যাত', 'Rejected');
    if (status === 'approved') return pickLang('অনুমোদিত', 'Approved');
    return undefined;
  };

  // Build unified Facebook-style chronological notification stream
  const unifiedFeed = useMemo<UnifiedFeedItem[]>(() => {
    const items: UnifiedFeedItem[] = [];
    const seenAppIds = new Set<string>();

    // 1. In-App Notifications (Admissions, Leave Requests/Decisions, Alerts — exclude duplicate 'notice' records)
    (inAppNotifications || []).forEach((n) => {
      if (!n || n.type === 'notice') return;
      if (isAdminOrHead) {
        if (n.type !== 'leave_request' && n.type !== 'admission_application' && n.type !== 'system_alert') {
          return;
        }
      } else {
        if (n.type !== 'leave_approved' && n.type !== 'leave_rejected') return;
        if (n.targetUserId && currentUser?.userId && n.targetUserId !== currentUser.userId) return;
      }

      const rawTime = n.submittedAt || n.createdAt || '';
      const ts = rawTime ? new Date(rawTime).getTime() : 0;
      const validTs = Number.isNaN(ts) ? 0 : ts;

      if (n.type === 'admission_application' && n.applicationId) {
        seenAppIds.add(n.applicationId);
        const matchedApp = admissionApplications.find((a) => a.id === n.applicationId);
        const effStatus = matchedApp?.status || n.actionStatus || 'pending';
        const statusTone: 'pending' | 'approved' | 'rejected' =
          effStatus === 'approved' ? 'approved' : effStatus === 'rejected' ? 'rejected' : 'pending';
        const classLabel = n.applicantClassId ? getClassNameLocalized(n.applicantClassId, language) : '';
        items.push({
          id: n.id,
          kind: 'admission',
          title: pickLang(
            n.titleBangla || `নতুন ভর্তি আবেদন: ${n.applicantName || ''}`,
            n.titleEnglish || `New Admission Application: ${n.applicantName || ''}`
          ),
          subtitle: [classLabel, n.applicantMobile ? localizeDigits(n.applicantMobile, language) : '']
            .filter(Boolean)
            .join(' · '),
          timestampMs: validTs,
          timeText: rawTime ? formatDhakaTimestamp(rawTime, language) : '',
          isUnread: isInAppNotifUnread(n),
          statusLabel: getStatusText(statusTone),
          statusTone,
          detailTarget: { kind: 'admission', applicationId: n.applicationId, notifId: n.id },
        });
        return;
      }

      if (
        (n.type === 'leave_request' || n.type === 'leave_approved' || n.type === 'leave_rejected') &&
        n.leaveId
      ) {
        const matchedLeave = leaveApplications.find((l) => l.id === n.leaveId);
        const effStatus =
          matchedLeave?.status ||
          n.actionStatus ||
          (n.type === 'leave_approved' ? 'approved' : n.type === 'leave_rejected' ? 'rejected' : 'pending');
        const statusTone: 'pending' | 'approved' | 'rejected' =
          effStatus === 'approved' ? 'approved' : effStatus === 'rejected' ? 'rejected' : 'pending';
        items.push({
          id: n.id,
          kind: 'leave',
          title: pickLang(n.titleBangla || 'ছুটির আবেদন', n.titleEnglish || 'Leave Request'),
          subtitle: pickLang(n.messageBangla, n.messageEnglish || n.messageBangla),
          timestampMs: validTs,
          timeText: rawTime ? formatDhakaTimestamp(rawTime, language) : '',
          isUnread: isInAppNotifUnread(n),
          statusLabel: getStatusText(statusTone),
          statusTone,
          detailTarget: { kind: 'leave', leaveId: n.leaveId, notifId: n.id },
        });
        return;
      }

      if (n.type === 'system_alert') {
        items.push({
          id: n.id,
          kind: 'alert',
          title: pickLang(n.titleBangla, n.titleEnglish || n.titleBangla),
          subtitle: pickLang(n.messageBangla, n.messageEnglish || n.messageBangla),
          timestampMs: validTs,
          timeText: rawTime ? formatDhakaTimestamp(rawTime, language) : '',
          isUnread: isInAppNotifUnread(n),
          detailTarget: { kind: 'alert', notifId: n.id },
        });
      }
    });

    // 2. Fallback for any pending Admission Applications not yet mirrored into inAppNotifications
    if (isAdminOrHead) {
      admissionApplications.forEach((app) => {
        if (!app || seenAppIds.has(app.id)) return;
        const rawTime = app.submittedAt || '';
        const parsedTs = rawTime ? new Date(rawTime.replace(' ', 'T')).getTime() : 0;
        const effStatus = app.status === 'approved' ? 'approved' : app.status === 'rejected' ? 'rejected' : 'pending';
        items.push({
          id: `adm-fallback-${app.id}`,
          kind: 'admission',
          title: pickLang(
            `নতুন ভর্তি আবেদন: ${app.studentName}`,
            `New Admission Application: ${app.studentNameEnglish || app.studentName}`
          ),
          subtitle: [
            getClassNameLocalized(app.classId, language),
            app.mobile ? localizeDigits(app.mobile, language) : '',
          ]
            .filter(Boolean)
            .join(' · '),
          timestampMs: Number.isNaN(parsedTs) ? 0 : parsedTs,
          timeText: rawTime ? localizeDigits(rawTime, language) : '',
          isUnread: effStatus === 'pending',
          statusLabel: getStatusText(effStatus),
          statusTone: effStatus,
          detailTarget: { kind: 'admission', applicationId: app.id },
        });
      });
    }

    // 3. Notices (Admin & HT see Pending/Approved/Rejected; Teachers see Approved + own; Students/Parents see Approved)
    boardNotices.forEach((notice) => {
      const { datePart, timePart } = formatNoticeDateTime(notice);
      const iso = notice.republishedAt || notice.createdAt || (notice.date ? `${notice.date}T09:00:00.000Z` : '');
      const parsedTs = iso ? new Date(iso).getTime() : 0;
      const status = notice.approvalStatus || 'approved';
      items.push({
        id: `notice-${notice.id}`,
        kind: 'notice',
        title:
          language === 'bn'
            ? notice.titleBangla || notice.titleEnglish
            : notice.titleEnglish || notice.titleBangla,
        subtitle:
          language === 'bn'
            ? notice.contentBangla || notice.contentEnglish
            : notice.contentEnglish || notice.contentBangla,
        timestampMs: Number.isNaN(parsedTs) ? 0 : parsedTs,
        timeText: [datePart, timePart].filter(Boolean).join(' · '),
        isUnread: !isNoticeRead(notice.id),
        statusLabel:
          isAdminOrHead || status !== 'approved' ? getStatusText(status) : undefined,
        statusTone: status === 'pending' ? 'pending' : status === 'rejected' ? 'rejected' : 'approved',
        detailTarget: { kind: 'notice', noticeId: notice.id },
      });
    });

    return items.sort((a, b) => b.timestampMs - a.timestampMs);
  }, [
    inAppNotifications,
    admissionApplications,
    leaveApplications,
    boardNotices,
    isAdminOrHead,
    currentUser?.userId,
    language,
    readerKeys,
    isNoticeRead,
  ]);

  const unreadFeedCount = useMemo(
    () => unifiedFeed.filter((item) => item.isUnread).length,
    [unifiedFeed]
  );

  // Mark selected notice or notification read when detail view opens
  useEffect(() => {
    if (!selectedDetail) return;
    if (selectedDetail.kind === 'notice' && !isNoticeRead(selectedDetail.noticeId)) {
      markNoticeAsRead(selectedDetail.noticeId);
    } else if ('notifId' in selectedDetail && selectedDetail.notifId) {
      const targetNotif = inAppNotifications.find((n) => n.id === selectedDetail.notifId);
      if (targetNotif && isInAppNotifUnread(targetNotif)) {
        markInAppNotificationRead(targetNotif.id);
      }
    }
  }, [selectedDetail]);

  const handleOpenFeedItem = (item: UnifiedFeedItem) => {
    setIsRejectPanelOpen(false);
    setRejectReasonText('');
    if (item.detailTarget.kind === 'notice') {
      markNoticeAsRead(item.detailTarget.noticeId);
    } else if ('notifId' in item.detailTarget && item.detailTarget.notifId) {
      markInAppNotificationRead(item.detailTarget.notifId);
    }
    setSelectedDetail(item.detailTarget);
  };

  const handleMarkAllAsRead = async () => {
    await markAllNotificationsRead(currentRole);
    const unreadNoticeIds = boardNotices
      .filter((n) => !isNoticeRead(n.id))
      .map((n) => n.id);
    await Promise.all(unreadNoticeIds.map((nid) => markNoticeAsRead(nid)));
    setLocalActionFeedback({
      text: pickLang('সকল নোটিফিকেশন পঠিত হিসেবে চিহ্নিত হয়েছে।', 'All notifications marked as read.'),
      isError: false,
    });
  };

  const handleReviewNotice = async (noticeId: string, action: 'approve' | 'reject', reason?: string) => {
    setIsMutating(true);
    const res = await reviewNoticeApproval(noticeId, action, reason);
    setIsMutating(false);
    const smsSuffix =
      res.smsDeliverySummary && res.smsDeliverySummary.sentCount > 0
        ? ` (SMSGat: ${res.smsDeliverySummary.sentCount} SMS sent)`
        : '';
    setLocalActionFeedback({ text: `${res.message}${smsSuffix}`, isError: !res.success });
    if (res.success) {
      setIsRejectPanelOpen(false);
      setRejectReasonText('');
    }
  };

  const handleConfirmPermanentReject = async () => {
    if (!pendingConfirmReject) return;
    setIsMutating(true);
    if (pendingConfirmReject.kind === 'admission') {
      const res = await reviewAdmissionApplicationControl(pendingConfirmReject.app.id, {
        status: 'rejected',
      });
      setIsMutating(false);
      setLocalActionFeedback({ text: res.message, isError: !res.success });
      if (res.success) {
        setPendingConfirmReject(null);
        setSelectedDetail(null);
      }
      return;
    }
    const res = await reviewLeaveApplication(
      pendingConfirmReject.leave.id,
      'rejected'
    );
    setIsMutating(false);
    setLocalActionFeedback({ text: res.message, isError: !res.success });
    if (res.success) {
      setPendingConfirmReject(null);
      setSelectedDetail(null);
    }
  };

  const handleReviewLeave = async (leave: LeaveApplication, action: 'approved' | 'rejected') => {
    setIsMutating(true);
    const res = await reviewLeaveApplication(
      leave.id,
      action,
      action === 'approved' ? pickLang('অনুমোদিত', 'Approved') : rejectReasonText.trim(),
      action === 'rejected' ? rejectReasonText.trim() : undefined
    );
    setIsMutating(false);
    setLocalActionFeedback({ text: res.message, isError: !res.success });
    if (res.success) {
      setIsRejectPanelOpen(false);
      setRejectReasonText('');
      if (action === 'rejected') {
        setSelectedDetail(null);
      }
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const primaryTitle = titleBangla.trim() || titleEnglish.trim();
    const primaryContent = contentBangla.trim() || contentEnglish.trim();
    if (!primaryTitle || !primaryContent) return;

    const todayDate = new Date().toISOString().split('T')[0];
    const author =
      currentRole === 'admin'
        ? 'অ্যাডমিন ও পরিচালনা পর্ষদ'
        : currentRole === 'headteacher'
        ? 'অধ্যক্ষ মহোদয়ের কার্যালয়'
        : 'সহকারী প্রধান শিক্ষক';

    if (onRequestNoticePermission) {
      setIsNewNoticeOpen(false);
      onRequestNoticePermission({
        id: `perm-pub-${Date.now()}`,
        actionType: isUrgent ? 'broadcast_urgent' : 'publish_notice',
        titleBangla: titleBangla.trim() || titleEnglish.trim(),
        titleEnglish: titleEnglish.trim() || titleBangla.trim(),
        contentBangla: contentBangla.trim() || contentEnglish.trim(),
        contentEnglish: contentEnglish.trim() || contentBangla.trim(),
        targetAudience,
        date: todayDate,
        isUrgent,
        authorName: author,
        sendSms: isAdminOrHead ? sendSmsWithNotice : false,
      });
      setTitleBangla('');
      setTitleEnglish('');
      setContentBangla('');
      setContentEnglish('');
      setIsUrgent(false);
      setSendSmsWithNotice(false);
      return;
    }

    const res = await publishNotice({
      titleBangla: titleBangla.trim() || titleEnglish.trim(),
      titleEnglish: titleEnglish.trim() || titleBangla.trim(),
      contentBangla: contentBangla.trim() || contentEnglish.trim(),
      contentEnglish: contentEnglish.trim() || contentBangla.trim(),
      date: todayDate,
      targetAudience,
      isUrgent,
      authorName: author,
      sendSms: isAdminOrHead ? sendSmsWithNotice : false,
    });
    const smsSuffix =
      res.smsDeliverySummary && res.smsDeliverySummary.sentCount > 0
        ? ` (SMSGat: ${res.smsDeliverySummary.sentCount} SMS sent)`
        : '';
    setLocalActionFeedback({ text: `${res.message}${smsSuffix}`, isError: !res.success });
    setIsNewNoticeOpen(false);
    setTitleBangla('');
    setTitleEnglish('');
    setContentBangla('');
    setContentEnglish('');
    setIsUrgent(false);
    setSendSmsWithNotice(false);
  };

  const openEditModal = (notice: Notice) => {
    setEditingNotice(notice);
    setEditTitleBn(notice.titleBangla || '');
    setEditTitleEn(notice.titleEnglish || '');
    setEditContentBn(notice.contentBangla || '');
    setEditContentEn(notice.contentEnglish || '');
    setEditAudience(notice.targetAudience || 'all');
    setEditIsUrgent(Boolean(notice.isUrgent));
    setEditRepublishAsNew(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNotice) return;
    if (!editTitleBn.trim() && !editTitleEn.trim()) return;
    if (!editContentBn.trim() && !editContentEn.trim()) return;

    setIsMutating(true);
    const res = await editNotice(
      editingNotice.id,
      {
        titleBangla: editTitleBn.trim() || editTitleEn.trim(),
        titleEnglish: editTitleEn.trim() || editTitleBn.trim(),
        contentBangla: editContentBn.trim() || editContentEn.trim(),
        contentEnglish: editContentEn.trim() || editContentBn.trim(),
        targetAudience: editAudience,
        isUrgent: editIsUrgent,
      },
      editRepublishAsNew
    );
    setIsMutating(false);
    setLocalActionFeedback({ text: res.message, isError: !res.success });
    if (res.success) {
      setEditingNotice(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteNotice) return;
    const idToDelete = pendingDeleteNotice.id;
    setIsMutating(true);
    const res = await deleteNotice(idToDelete);
    setIsMutating(false);
    setPendingDeleteNotice(null);
    setLocalActionFeedback({ text: res.message, isError: !res.success });
    if (res.success && selectedDetail?.kind === 'notice' && selectedDetail.noticeId === idToDelete) {
      setSelectedDetail(null);
    }
  };

  const handleOpenPermissionForNotice = (notice: Notice, actionType: 'execute_directive' | 'print_notice') => {
    if (onRequestNoticePermission) {
      onRequestNoticePermission({
        id: `perm-${notice.id}-${actionType}`,
        actionType,
        noticeId: notice.id,
        titleBangla: notice.titleBangla,
        titleEnglish: notice.titleEnglish,
        contentBangla: notice.contentBangla,
        contentEnglish: notice.contentEnglish,
        targetAudience: notice.targetAudience,
        date: notice.date,
        isUrgent: notice.isUrgent,
        authorName: notice.authorName,
      });
    } else if (actionType === 'print_notice') {
      setSelectedNoticeForPrint(notice);
    }
  };

  const activeNoticeDetail = useMemo(
    () => (selectedDetail?.kind === 'notice' ? boardNotices.find((n) => n.id === selectedDetail.noticeId) || null : null),
    [selectedDetail, boardNotices]
  );

  const activeAdmissionDetail = useMemo(
    () =>
      selectedDetail?.kind === 'admission'
        ? admissionApplications.find((a) => a.id === selectedDetail.applicationId) || null
        : null,
    [selectedDetail, admissionApplications]
  );

  const activeLeaveDetail = useMemo(
    () =>
      selectedDetail?.kind === 'leave'
        ? leaveApplications.find((l) => l.id === selectedDetail.leaveId) || null
        : null,
    [selectedDetail, leaveApplications]
  );

  const activeAlertDetail = useMemo(
    () =>
      selectedDetail?.kind === 'alert'
        ? inAppNotifications.find((n) => n.id === selectedDetail.notifId) || null
        : null,
    [selectedDetail, inAppNotifications]
  );

  const renderFeedbackBanner = () => {
    const activeMsg = noticeFeedback || localActionFeedback;
    if (!activeMsg) return null;
    return (
      <div
        role="status"
        className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
          activeMsg.isError
            ? 'bg-rose-50 border-rose-200 text-rose-800'
            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
        }`}
      >
        <span className="flex items-center gap-2">
          {activeMsg.isError ? (
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-700" />
          )}
          <span>{activeMsg.text}</span>
        </span>
        <button
          type="button"
          onClick={() => {
            onClearNoticeFeedback?.();
            setLocalActionFeedback(null);
          }}
          className="p-1 rounded hover:bg-black/5 cursor-pointer"
          aria-label={pickLang('বন্ধ করুন', 'Close')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  };

  const renderDetailView = () => {
    if (!selectedDetail) return null;

    if (selectedDetail.kind === 'admission') {
      const app = activeAdmissionDetail;
      const fallbackNotif = selectedDetail.notifId
        ? inAppNotifications.find((n) => n.id === selectedDetail.notifId)
        : undefined;

      if (!app) {
        return (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <button
              type="button"
              onClick={() => setSelectedDetail(null)}
              className="min-h-[40px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{pickLang('নোটিফিকেশন তালিকায় ফিরে যান', 'Back to Notifications')}</span>
            </button>
            <p className="text-sm font-semibold text-slate-700">
              {fallbackNotif
                ? pickLang(fallbackNotif.messageBangla, fallbackNotif.messageEnglish)
                : pickLang('ভর্তি আবেদনের বিস্তারিত পাওয়া যায়নি।', 'Admission application record not found.')}
            </p>
          </div>
        );
      }

      const appStatus = app.status === 'approved' ? 'approved' : app.status === 'rejected' ? 'rejected' : 'pending';

      return (
        <article
          data-testid="admission-notification-detail"
          className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <button
              type="button"
              onClick={() => {
                setIsRejectPanelOpen(false);
                setSelectedDetail(null);
              }}
              className="min-h-[42px] px-3.5 py-2 bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-900 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{pickLang('নোটিফিকেশনে ফিরে যান', 'Back to Notifications')}</span>
            </button>

            <span
              className={`text-xs font-bold ${
                appStatus === 'approved'
                  ? 'text-emerald-700'
                  : appStatus === 'rejected'
                  ? 'text-rose-700'
                  : 'text-amber-700'
              }`}
            >
              {getStatusText(appStatus)} · #{app.applicationId}
            </span>
          </div>

          <div className="flex flex-wrap items-start gap-4">
            {app.photoUrl && (
              <img
                src={app.photoUrl}
                alt={app.studentNameEnglish || app.studentName}
                className="w-20 h-24 object-cover rounded-xl border border-slate-200 flex-shrink-0"
              />
            )}
            <div className="space-y-1 flex-1 min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {app.studentName} {app.studentNameEnglish ? `(${app.studentNameEnglish})` : ''}
              </h2>
              <p className="text-xs text-slate-600">
                {pickLang('আবেদিত শ্রেণি:', 'Applied Class:')}{' '}
                <strong className="text-slate-900">{getClassNameLocalized(app.classId, language)}</strong>
                {' · '}
                {pickLang('মোবাইল:', 'Mobile:')}{' '}
                <strong className="font-mono text-slate-900">{localizeDigits(app.mobile, language)}</strong>
                {' · '}
                {pickLang('জমাদানের সময়:', 'Submitted:')}{' '}
                <span className="font-mono">{localizeDigits(app.submittedAt, language)}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs bg-slate-50 rounded-xl p-4">
            <div>
              <span className="text-slate-500 block">{pickLang('পিতার নাম (ইংরেজি)', "Father's Name (English)")}</span>
              <span className="font-semibold text-slate-900">{app.fatherNameEnglish || app.fatherName || '—'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">{pickLang('পিতার নাম (বাংলায়)', "Father's Name (Bangla)")}</span>
              <span className="font-semibold text-slate-900">{app.fatherNameBangla || app.fatherName || '—'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">{pickLang('পিতার এনআইডি (NID)', "Father's NID")}</span>
              <span className="font-mono font-semibold text-slate-900">{app.fatherNid || '—'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">{pickLang('মাতার নাম (ইংরেজি)', "Mother's Name (English)")}</span>
              <span className="font-semibold text-slate-900">{app.motherNameEnglish || app.motherName || '—'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">{pickLang('মাতার নাম (বাংলায়)', "Mother's Name (Bangla)")}</span>
              <span className="font-semibold text-slate-900">{app.motherNameBangla || app.motherName || '—'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">{pickLang('মাতার এনআইডি (NID)', "Mother's NID")}</span>
              <span className="font-mono font-semibold text-slate-900">{app.motherNid || '—'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">{pickLang('অভিভাবকের নাম', "Guardian's Name")}</span>
              <span className="font-semibold text-slate-900">
                {app.guardianName || app.fatherNameBangla || app.fatherName || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">{pickLang('জন্ম তারিখ ও লিঙ্গ', 'DOB & Gender')}</span>
              <span className="font-semibold text-slate-900">
                {formatDateLoc(app.dob)} ·{' '}
                {app.gender === 'female'
                  ? pickLang('ছাত্রী', 'Female')
                  : app.gender === 'other'
                  ? pickLang('অন্যান্য', 'Other')
                  : pickLang('ছাত্র', 'Male')}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">{pickLang('পূর্ববর্তী বিদ্যালয়', 'Previous School')}</span>
              <span className="font-semibold text-slate-900">{app.previousSchoolName || '—'}</span>
            </div>
            {(app.rollNo || app.section || app.session) && (
              <div>
                <span className="text-slate-500 block">{pickLang('ভর্তি তথ্য (সেশন / শাখা / রোল)', 'Enrollment (Session / Section / Roll)')}</span>
                <span className="font-mono font-semibold text-emerald-800">
                  {[
                    app.session ? `${pickLang('সেশন', 'Session')}: ${localizeDigits(app.session, language)}` : '',
                    app.section ? `${pickLang('শাখা', 'Section')}: ${app.section}` : '',
                    app.rollNo ? `${pickLang('রোল', 'Roll')}: ${localizeDigits(app.rollNo, language)}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
            )}
            <div className="sm:col-span-2 lg:col-span-3">
              <span className="text-slate-500 block">{pickLang('বর্তমান ঠিকানা', 'Present Address')}</span>
              <span className="font-semibold text-slate-900">{app.presentAddress || '—'}</span>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <span className="text-slate-500 block">{pickLang('স্থায়ী ঠিকানা', 'Permanent Address')}</span>
              <span className="font-semibold text-slate-900">{app.permanentAddress || '—'}</span>
            </div>
          </div>

          {(app.fatherNidImage || app.motherNidImage || app.birthCertificateImage) && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-800">
                {pickLang('সংযুক্ত কাগজপত্র (এনআইডি ও জন্মনিবন্ধন)', 'Uploaded Documents (NID & Birth Certificate)')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {app.fatherNidImage && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                    <span className="text-[11px] font-semibold text-slate-700 block">
                      {pickLang('পিতার এনআইডি কপি', "Father's NID Copy")}
                    </span>
                    <img src={app.fatherNidImage} alt="Father NID" className="w-full h-32 object-contain rounded bg-white" />
                  </div>
                )}
                {app.motherNidImage && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                    <span className="text-[11px] font-semibold text-slate-700 block">
                      {pickLang('মাতার এনআইডি কপি', "Mother's NID Copy")}
                    </span>
                    <img src={app.motherNidImage} alt="Mother NID" className="w-full h-32 object-contain rounded bg-white" />
                  </div>
                )}
                {app.birthCertificateImage && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                    <span className="text-[11px] font-semibold text-slate-700 block">
                      {pickLang('জন্মনিবন্ধন সনদ', 'Birth Certificate')}
                    </span>
                    {app.birthCertificateImage.startsWith('data:application/pdf') ? (
                      <a
                        href={app.birthCertificateImage}
                        download={`${app.applicationId}_birth_certificate.pdf`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-emerald-800"
                      >
                        <FileText className="w-4 h-4" />
                        <span>{pickLang('PDF ডাউনলোড করুন', 'Download PDF')}</span>
                      </a>
                    ) : (
                      <img src={app.birthCertificateImage} alt="Birth Certificate" className="w-full h-32 object-contain rounded bg-white" />
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {app.decisionNotes && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800">
              <strong>{pickLang('মন্তব্য:', 'Decision Notes:')}</strong> {app.decisionNotes}
            </div>
          )}

          {isAdminOrHead && appStatus !== 'approved' && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isMutating}
                  data-testid="admission-detail-approve-btn"
                  onClick={() => setApprovingAdmissionApp(app)}
                  className="min-h-[44px] px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{pickLang('অনুমোদন করুন (রোল, শাখা ও সেশন দিন)', 'Approve (Assign Roll, Section & Session)')}</span>
                </button>

                {appStatus !== 'rejected' && (
                  <button
                    type="button"
                    disabled={isMutating}
                    data-testid="admission-detail-reject-btn"
                    onClick={() => setPendingConfirmReject({ kind: 'admission', app })}
                    className="min-h-[44px] px-5 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>{pickLang('প্রত্যাখ্যান করুন (Reject)', 'Reject')}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </article>
      );
    }

    if (selectedDetail.kind === 'leave') {
      const leave = activeLeaveDetail;
      const fallbackNotif = selectedDetail.notifId
        ? inAppNotifications.find((n) => n.id === selectedDetail.notifId)
        : undefined;

      if (!leave) {
        return (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <button
              type="button"
              onClick={() => setSelectedDetail(null)}
              className="min-h-[40px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{pickLang('নোটিফিকেশনে ফিরে যান', 'Back to Notifications')}</span>
            </button>
            <h2 className="text-base font-bold text-slate-900">
              {fallbackNotif ? pickLang(fallbackNotif.titleBangla, fallbackNotif.titleEnglish) : pickLang('ছুটির আবেদন', 'Leave Request')}
            </h2>
            <p className="text-sm text-slate-700">
              {fallbackNotif
                ? pickLang(fallbackNotif.messageBangla, fallbackNotif.messageEnglish)
                : pickLang('বিস্তারিত তথ্য পাওয়া যায়নি।', 'Leave record not found.')}
            </p>
          </div>
        );
      }

      return (
        <article
          data-testid="leave-notification-detail"
          className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <button
              type="button"
              onClick={() => {
                setIsRejectPanelOpen(false);
                setSelectedDetail(null);
              }}
              className="min-h-[42px] px-3.5 py-2 bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-900 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{pickLang('নোটিফিকেশনে ফিরে যান', 'Back to Notifications')}</span>
            </button>
            <span
              className={`text-xs font-bold ${
                leave.status === 'approved'
                  ? 'text-emerald-700'
                  : leave.status === 'rejected'
                  ? 'text-rose-700'
                  : 'text-amber-700'
              }`}
            >
              {getStatusText(leave.status)}
            </span>
          </div>

          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              {leave.applicantName} (
              {leave.applicantType === 'teacher'
                ? pickLang('শিক্ষক', 'Teacher')
                : leave.applicantType === 'staff'
                ? pickLang('কর্মচারী', 'Staff')
                : pickLang('শিক্ষার্থী', 'Student')}
              )
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {getLeaveTypeLabelLocalized(leave.leaveType, pickLang)} ·{' '}
              {formatLeaveDurationText(leave, language)} ·{' '}
              <span className="font-mono">{formatDateLoc(leave.startDate)} – {formatDateLoc(leave.endDate)}</span>
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 text-sm text-slate-800 whitespace-pre-line">
            <span className="text-xs font-bold text-slate-500 block mb-1">{pickLang('ছুটির কারণ:', 'Reason:')}</span>
            {leave.reason}
          </div>

          {(leave.reviewRemarks || leave.rejectionReason) && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800">
              <strong>{pickLang('মন্তব্য:', 'Remarks:')}</strong> {leave.rejectionReason || leave.reviewRemarks}
            </div>
          )}

          {isAdminOrHead && leave.status === 'pending' && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isMutating}
                  data-testid="leave-detail-approve-btn"
                  onClick={() => handleReviewLeave(leave, 'approved')}
                  className="min-h-[44px] px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{pickLang('অনুমোদন করুন (Approve)', 'Approve')}</span>
                </button>
                <button
                  type="button"
                  disabled={isMutating}
                  data-testid="leave-detail-reject-btn"
                  onClick={() => setPendingConfirmReject({ kind: 'leave', leave })}
                  className="min-h-[44px] px-5 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{pickLang('প্রত্যাখ্যান করুন (Reject)', 'Reject')}</span>
                </button>
              </div>
            </div>
          )}
        </article>
      );
    }

    if (selectedDetail.kind === 'alert' && activeAlertDetail) {
      return (
        <article className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-4">
          <button
            type="button"
            onClick={() => setSelectedDetail(null)}
            className="min-h-[42px] px-3.5 py-2 bg-slate-100 hover:bg-emerald-50 text-slate-800 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{pickLang('নোটিফিকেশনে ফিরে যান', 'Back to Notifications')}</span>
          </button>
          <h2 className="text-lg font-bold text-slate-900">
            {pickLang(activeAlertDetail.titleBangla, activeAlertDetail.titleEnglish)}
          </h2>
          <p className="text-xs text-slate-500 font-mono">
            {formatDhakaTimestamp(activeAlertDetail.createdAt, language)}
          </p>
          <p className="text-sm text-slate-800 whitespace-pre-line bg-slate-50 p-4 rounded-xl">
            {pickLang(activeAlertDetail.messageBangla, activeAlertDetail.messageEnglish)}
          </p>
        </article>
      );
    }

    if (selectedDetail.kind === 'notice' && activeNoticeDetail) {
      const { datePart, timePart } = formatNoticeDateTime(activeNoticeDetail);
      const noticeStatus = activeNoticeDetail.approvalStatus || 'approved';
      const primaryTitle =
        language === 'bn'
          ? activeNoticeDetail.titleBangla || activeNoticeDetail.titleEnglish
          : activeNoticeDetail.titleEnglish || activeNoticeDetail.titleBangla;
      const secondaryTitle =
        language === 'bn'
          ? activeNoticeDetail.titleEnglish && activeNoticeDetail.titleEnglish !== activeNoticeDetail.titleBangla
            ? activeNoticeDetail.titleEnglish
            : ''
          : activeNoticeDetail.titleBangla && activeNoticeDetail.titleBangla !== activeNoticeDetail.titleEnglish
          ? activeNoticeDetail.titleBangla
          : '';

      return (
        <article
          data-testid="notice-detail-page"
          className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <button
              type="button"
              data-testid="notice-detail-back-btn"
              onClick={() => {
                setIsRejectPanelOpen(false);
                setRejectReasonText('');
                setSelectedDetail(null);
              }}
              className="min-h-[42px] px-3.5 py-2 bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>
                {isNoticeBoardMode
                  ? pickLang('নোটিশ বোর্ডে ফিরে যান', 'Back to Notice Board')
                  : pickLang('নোটিফিকেশনে ফিরে যান', 'Back to Notifications')}
              </span>
            </button>

            <span
              data-testid="notice-detail-approval-badge"
              className={`text-xs font-bold ${
                noticeStatus === 'pending'
                  ? 'text-amber-700'
                  : noticeStatus === 'rejected'
                  ? 'text-rose-700'
                  : 'text-emerald-700'
              }`}
            >
              {getStatusText(noticeStatus)}
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <h2
                data-testid="notice-detail-title"
                className="text-lg sm:text-2xl font-black text-slate-900 leading-snug font-serif"
              >
                {primaryTitle}
              </h2>
              {secondaryTitle && (
                <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">{secondaryTitle}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-slate-50 rounded-xl p-3.5">
              <div className="flex items-center gap-2 text-slate-700">
                <Calendar className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-500 block">
                    {pickLang('প্রকাশের তারিখ ও সময়', 'Date & Time')}
                  </span>
                  <span className="font-bold font-mono text-slate-900">
                    {datePart}
                    {timePart ? ` · ${timePart}` : ''}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-slate-700">
                <Users className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-500 block">
                    {pickLang('প্রাপক শ্রেণি', 'Target Audience')}
                  </span>
                  <span className="font-bold text-emerald-900">
                    {getAudienceLabel(activeNoticeDetail.targetAudience)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-slate-700">
                <User className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-500 block">
                    {pickLang('প্রকাশকারী / প্রেরক', 'Author / Sender')}
                  </span>
                  <span className="font-bold text-slate-900">
                    {getLocalizedAuthorName(activeNoticeDetail.authorName)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-amber-50/30 border border-amber-200/70 rounded-2xl p-5 sm:p-6">
            <p
              data-testid="notice-detail-body"
              className="text-sm sm:text-[15px] text-slate-800 leading-relaxed whitespace-pre-line"
            >
              {language === 'bn'
                ? activeNoticeDetail.contentBangla || activeNoticeDetail.contentEnglish
                : activeNoticeDetail.contentEnglish || activeNoticeDetail.contentBangla}
            </p>
          </div>

          {(activeNoticeDetail.approvalStatus === 'rejected' ||
            (activeNoticeDetail.approvalStatus === 'approved' && activeNoticeDetail.approvedBy)) && (
            <div
              className={`rounded-xl border p-3.5 text-xs ${
                activeNoticeDetail.approvalStatus === 'rejected'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              }`}
            >
              {activeNoticeDetail.approvalStatus === 'rejected' ? (
                <div className="space-y-0.5">
                  <div className="font-bold flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-rose-600" />
                    <span>
                      {pickLang('প্রত্যাখ্যানকারী:', 'Rejected by:')}{' '}
                      {activeNoticeDetail.rejectedBy || pickLang('প্রশাসনিক কর্তৃপক্ষ', 'Administration')}
                    </span>
                  </div>
                  {activeNoticeDetail.rejectionReason && (
                    <p className="text-rose-800 pl-5">
                      {pickLang('কারণ:', 'Reason:')} {activeNoticeDetail.rejectionReason}
                    </p>
                  )}
                </div>
              ) : (
                <div className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>
                    {pickLang('অনুমোদনকারী:', 'Approved by:')} {activeNoticeDetail.approvedBy}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenPermissionForNotice(activeNoticeDetail, 'execute_directive')}
                className="min-h-[40px] px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>{pickLang('অনুমোদন ও নির্দেশনা', 'Review & Authorize')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenPermissionForNotice(activeNoticeDetail, 'print_notice')}
                className="min-h-[40px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{t('print')}</span>
              </button>
            </div>

            {(canPublishOrEdit || canDelete) && (
              <div className="flex items-center gap-2">
                {canPublishOrEdit && (
                  <button
                    type="button"
                    data-testid="notice-detail-edit-btn"
                    onClick={() => openEditModal(activeNoticeDetail)}
                    className="min-h-[40px] px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>{pickLang('সম্পাদনা করুন', 'Edit Notice')}</span>
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    data-testid="notice-detail-delete-btn"
                    onClick={() => setPendingDeleteNotice(activeNoticeDetail)}
                    className="min-h-[40px] px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{pickLang('মুছে ফেলুন', 'Delete')}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {isAdminOrHead && (
            <div data-testid="notice-detail-approval-actions" className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 rounded-2xl p-4">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    {pickLang('প্রশাসনিক অনুমোদন সিদ্ধান্ত', 'Notice Approval Decision')}
                  </h3>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {pickLang(
                      'অনুমোদন করলে নোটিশটি সবার জন্য প্রকাশিত হবে; প্রত্যাখ্যান করলে তা সংরক্ষিত তালিকায় থাকবে।',
                      'Approving publishes this notice; rejecting keeps it archived for Head Teacher / Admin.'
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
                  <button
                    type="button"
                    disabled={isMutating || activeNoticeDetail.approvalStatus === 'approved'}
                    data-testid="notice-detail-approve-btn"
                    onClick={() => handleReviewNotice(activeNoticeDetail.id, 'approve')}
                    className={`min-h-[44px] px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
                      activeNoticeDetail.approvalStatus === 'approved'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default'
                        : 'bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {activeNoticeDetail.approvalStatus === 'approved'
                        ? pickLang('অনুমোদিত', 'Approved')
                        : pickLang('অনুমোদন করুন (Approve)', 'Approve')}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isMutating || activeNoticeDetail.approvalStatus === 'rejected'}
                    data-testid="notice-detail-reject-btn"
                    onClick={() => {
                      setIsRejectPanelOpen(true);
                      setRejectReasonText(activeNoticeDetail.rejectionReason || '');
                    }}
                    className={`min-h-[44px] px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
                      activeNoticeDetail.approvalStatus === 'rejected'
                        ? 'bg-rose-100 text-rose-700 border border-rose-300 cursor-default'
                        : 'bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50'
                    }`}
                  >
                    <XCircle className="w-4 h-4" />
                    <span>
                      {activeNoticeDetail.approvalStatus === 'rejected'
                        ? pickLang('প্রত্যাখ্যাত', 'Rejected')
                        : pickLang('প্রত্যাখ্যান করুন (Reject)', 'Reject')}
                    </span>
                  </button>
                </div>
              </div>

              {isRejectPanelOpen && (
                <div
                  data-testid="notice-detail-reject-panel"
                  className="bg-rose-50/70 border border-rose-200 rounded-xl p-3.5 flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={rejectReasonText}
                    onChange={(e) => setRejectReasonText(e.target.value)}
                    placeholder={pickLang('প্রত্যাখ্যানের কারণ লিখুন (ঐচ্ছিক)...', 'Enter rejection reason (optional)...')}
                    data-testid="notice-detail-reject-reason-input"
                    className="flex-1 px-3 py-2 text-xs bg-white border border-rose-300 rounded-lg"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isMutating}
                      data-testid="notice-detail-confirm-reject-btn"
                      onClick={() => handleReviewNotice(activeNoticeDetail.id, 'reject', rejectReasonText.trim())}
                      className="min-h-[38px] px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      {pickLang('প্রত্যাখ্যান নিশ্চিত করুন', 'Confirm Reject')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsRejectPanelOpen(false);
                        setRejectReasonText('');
                      }}
                      className="min-h-[38px] px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      {t('cancel')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </article>
      );
    }

    return null;
  };

  const filteredBoardNotices = useMemo(() => {
    const sorted = [...boardNotices].sort((a, b) => {
      const ta = new Date(a.republishedAt || a.createdAt || a.date || 0).getTime();
      const tb = new Date(b.republishedAt || b.createdAt || b.date || 0).getTime();
      return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
    });
    if (!isAdminOrHead || boardStatusFilter === 'all') return sorted;
    return sorted.filter((n) => (n.approvalStatus || 'approved') === boardStatusFilter);
  }, [boardNotices, isAdminOrHead, boardStatusFilter]);

  return (
    <div className="space-y-4">
      {/* Clean Header Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SubPageBackButton onBack={onBack} />
          <div className="w-10 h-10 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-800 flex-shrink-0">
            {isNoticeBoardMode ? <Megaphone className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isNoticeBoardMode
                ? pickLang('স্কুল নোটিশ বোর্ড', 'Official School Notice Board')
                : pickLang('নোটিফিকেশন', 'Notifications')}
            </h1>
            <p className="text-xs text-slate-500">
              {isNoticeBoardMode
                ? pickLang(
                    `মোট ${formatNumLoc(boardNotices.length)}টি নোটিশ · অফিসিয়াল ঘোষণা ফিড`,
                    `${boardNotices.length} official school notice${boardNotices.length === 1 ? '' : 's'}`
                  )
                : unreadFeedCount > 0
                ? pickLang(
                    `${formatNumLoc(unreadFeedCount)}টি নতুন অপঠিত নোটিফিকেশন`,
                    `${unreadFeedCount} unread notification${unreadFeedCount > 1 ? 's' : ''}`
                  )
                : pickLang('সব নোটিফিকেশন পঠিত', 'All caught up')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isNoticeBoardMode && unreadFeedCount > 0 && !selectedDetail && (
            <button
              type="button"
              onClick={handleMarkAllAsRead}
              data-testid="mark-all-notifications-read-btn"
              className="min-h-[42px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CheckCheck className="w-4 h-4 text-emerald-700" />
              <span>{pickLang('সব পঠিত চিহ্নিত করুন', 'Mark all as read')}</span>
            </button>
          )}
          {isNoticeBoardMode && (canPublishOrEdit || currentRole === 'teacher' || currentRole === 'staff') && (
            <button
              type="button"
              onClick={() => setIsDirectSmsOpen(true)}
              data-testid="open-direct-sms-btn"
              className="min-h-[42px] px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{pickLang('এসএমএস পাঠান', 'Send SMS')}</span>
            </button>
          )}
          {isNoticeBoardMode && canPublishOrEdit && (
            <button
              type="button"
              onClick={() => setIsNewNoticeOpen(true)}
              data-testid="new-notice-btn"
              className="min-h-[42px] px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{pickLang('নোটিশ জারি', 'Issue Notice')}</span>
            </button>
          )}
        </div>
      </div>

      {renderFeedbackBanner()}

      {selectedDetail ? (
        renderDetailView()
      ) : isNoticeBoardMode ? (
        <div className="space-y-3" data-testid="facebook-notice-board-feed">
          {/* Status Filter Strip for Head Teacher / Admin */}
          {isAdminOrHead && (
            <div className="flex flex-wrap items-center gap-2 bg-white p-2.5 rounded-2xl border border-slate-200">
              {(
                [
                  { id: 'all', bn: 'সকল', en: 'All', count: boardNotices.length },
                  {
                    id: 'approved',
                    bn: 'অনুমোদিত',
                    en: 'Approved',
                    count: boardNotices.filter((n) => (n.approvalStatus || 'approved') === 'approved').length,
                  },
                  {
                    id: 'pending',
                    bn: 'অপেক্ষমাণ',
                    en: 'Pending',
                    count: boardNotices.filter((n) => n.approvalStatus === 'pending').length,
                  },
                  {
                    id: 'rejected',
                    bn: 'প্রত্যাখ্যাত',
                    en: 'Rejected',
                    count: boardNotices.filter((n) => n.approvalStatus === 'rejected').length,
                  },
                ] as const
              ).map((pill) => {
                const isActive = boardStatusFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setBoardStatusFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-emerald-900 text-amber-300'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {pickLang(pill.bn, pill.en)} ({formatNumLoc(pill.count)})
                  </button>
                );
              })}
            </div>
          )}

          {filteredBoardNotices.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
              <Megaphone className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">
                {pickLang('এই মুহূর্তে কোনো নোটিশ নেই।', 'No notices posted yet.')}
              </p>
            </div>
          ) : (
            filteredBoardNotices.map((notice) => {
              const { datePart, timePart } = formatNoticeDateTime(notice);
              const noticeStatus = notice.approvalStatus || 'approved';
              const titleText =
                language === 'bn'
                  ? notice.titleBangla || notice.titleEnglish
                  : notice.titleEnglish || notice.titleBangla;
              const bodyText =
                language === 'bn'
                  ? notice.contentBangla || notice.contentEnglish
                  : notice.contentEnglish || notice.contentBangla;
              const isUnread = !isNoticeRead(notice.id);

              return (
                <article
                  key={notice.id}
                  data-testid={`notice-board-card-${notice.id}`}
                  className={`bg-white rounded-2xl border shadow-xs p-4 sm:p-5 space-y-3 transition-colors ${
                    noticeStatus === 'rejected'
                      ? 'border-rose-200 bg-rose-50/20'
                      : isUnread
                      ? 'border-emerald-300'
                      : 'border-slate-200'
                  }`}
                >
                  {/* Post Author Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-emerald-900 text-amber-300 flex items-center justify-center flex-shrink-0">
                        <Megaphone className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-900">
                            {getLocalizedAuthorName(notice.authorName)}
                          </span>
                          {notice.isUrgent && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-extrabold uppercase">
                              {t('urgentTag')}
                            </span>
                          )}
                          {(isAdminOrHead || noticeStatus !== 'approved') && (
                            <span
                              data-testid={`notice-card-status-${notice.id}`}
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${
                                noticeStatus === 'rejected'
                                  ? 'bg-rose-100 text-rose-800 border-rose-300'
                                  : noticeStatus === 'pending'
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              {getStatusText(noticeStatus)}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap mt-0.5">
                          <span className="font-mono">{[datePart, timePart].filter(Boolean).join(' · ')}</span>
                          <span>·</span>
                          <span>{getAudienceLabel(notice.targetAudience)}</span>
                        </div>
                      </div>
                    </div>

                    {isUnread && (
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-emerald-600 mt-1.5 flex-shrink-0"
                        title={pickLang('অপঠিত', 'Unread')}
                      />
                    )}
                  </div>

                  {/* Post Content */}
                  <button
                    type="button"
                    onClick={() => {
                      markNoticeAsRead(notice.id);
                      setSelectedDetail({ kind: 'notice', noticeId: notice.id });
                    }}
                    className="w-full text-left space-y-1.5 cursor-pointer group"
                  >
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-emerald-900 leading-snug">
                      {titleText}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line line-clamp-4">
                      {bodyText}
                    </p>
                  </button>

                  {noticeStatus === 'rejected' && notice.rejectionReason && (
                    <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                      <strong>{pickLang('প্রত্যাখ্যানের কারণ:', 'Rejection Reason:')}</strong>{' '}
                      {notice.rejectionReason}
                    </div>
                  )}

                  {/* Post Action Footer */}
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          markNoticeAsRead(notice.id);
                          setSelectedDetail({ kind: 'notice', noticeId: notice.id });
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-900 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>{pickLang('বিস্তারিত দেখুন', 'View Details')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenPermissionForNotice(notice, 'print_notice')}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{pickLang('প্রিন্ট', 'Print')}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isAdminOrHead && noticeStatus === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => handleReviewNotice(notice.id, 'approve')}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{pickLang('অনুমোদন', 'Approve')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => {
                              markNoticeAsRead(notice.id);
                              setSelectedDetail({ kind: 'notice', noticeId: notice.id });
                              setIsRejectPanelOpen(true);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{pickLang('বাতিল', 'Reject')}</span>
                          </button>
                        </>
                      )}

                      {canPublishOrEdit && (
                        <button
                          type="button"
                          onClick={() => openEditModal(notice)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{pickLang('সম্পাদনা', 'Edit')}</span>
                        </button>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteNotice(notice)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{pickLang('মুছুন', 'Delete')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div
          data-testid="facebook-notification-feed"
          className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden divide-y divide-slate-100"
        >
          {unifiedFeed.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Bell className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">
                {pickLang('এই মুহূর্তে কোনো নোটিফিকেশন নেই।', 'No notifications at this moment.')}
              </p>
            </div>
          ) : (
            unifiedFeed.map((item) => {
              const IconComp =
                item.kind === 'admission'
                  ? UserPlus
                  : item.kind === 'leave'
                  ? Clock
                  : Bell;
              const iconBgClass =
                item.kind === 'admission'
                  ? 'bg-sky-50 text-sky-700'
                  : item.kind === 'leave'
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700';

              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`notification-row-${item.id}`}
                  onClick={() => handleOpenFeedItem(item)}
                  className={`w-full text-left px-4 sm:px-5 py-3.5 flex items-start gap-3.5 transition-colors cursor-pointer ${
                    item.isUnread ? 'bg-emerald-50/50 hover:bg-emerald-50/80' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${iconBgClass}`}>
                    <IconComp className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm leading-snug text-slate-900 ${item.isUnread ? 'font-bold' : 'font-semibold'}`}>
                        {item.title}
                      </p>
                      <div className="flex items-center gap-2 flex-shrink-0 pt-1">
                        {item.isUnread && (
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-emerald-600"
                            aria-label={pickLang('অপঠিত', 'Unread')}
                          />
                        )}
                        <ChevronRight className="w-4 h-4 text-slate-300" />
                      </div>
                    </div>

                    {item.subtitle && (
                      <p className="text-xs text-slate-600 line-clamp-2">{item.subtitle}</p>
                    )}

                    <div className="text-[11px] text-slate-500 flex items-center flex-wrap gap-x-1.5">
                      {item.timeText && <span className="font-mono">{item.timeText}</span>}
                      {item.statusLabel && (
                        <>
                          <span>·</span>
                          <span
                            className={`font-semibold ${
                              item.statusTone === 'pending'
                                ? 'text-amber-700'
                                : item.statusTone === 'rejected'
                                ? 'text-rose-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {item.statusLabel}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}

      {/* New Notice Modal (Proceeds to Notice Permission Confirmation Page) */}
      {isNewNoticeOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full my-8 p-6 text-xs">
            <div className="flex justify-between items-center pb-3 border-b mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-emerald-800" />
                <h2 className="text-base font-bold text-slate-900">
                  {pickLang('নতুন বিদ্যালয় নোটিশ জারি', 'Issue New School Notice')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsNewNoticeOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublish} className="space-y-4">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('নোটিশের শিরোনাম (বাংলা) *', 'Notice Title (Bangla) *')}
                </label>
                <input
                  type="text"
                  required={language === 'bn' || !titleEnglish.trim()}
                  value={titleBangla}
                  onChange={(e) => setTitleBangla(e.target.value)}
                  placeholder={pickLang('যেমন: পবিত্র ঈদুল ফিতরের ছুটির নোটিশ', 'e.g. Eid-ul-Fitr Holiday Notice in Bangla')}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('নোটিশের শিরোনাম (ইংরেজি - ঐচ্ছিক)', 'Notice Title (English - Optional)')}
                </label>
                <input
                  type="text"
                  value={titleEnglish}
                  onChange={(e) => setTitleEnglish(e.target.value)}
                  placeholder="e.g. Eid Vacation Notice 2026"
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('নোটিশের বিস্তারিত (বাংলা) *', 'Notice Content (Bangla) *')}
                </label>
                <textarea
                  rows={3}
                  required={language === 'bn' || !contentEnglish.trim()}
                  value={contentBangla}
                  onChange={(e) => setContentBangla(e.target.value)}
                  placeholder={pickLang('নোটিশের বিস্তারিত বার্তা এখানে লিখুন...', 'Write detailed notice content in Bangla...')}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('নোটিশের বিস্তারিত (ইংরেজি - ঐচ্ছিক)', 'Notice Content (English - Optional)')}
                </label>
                <textarea
                  rows={3}
                  value={contentEnglish}
                  onChange={(e) => setContentEnglish(e.target.value)}
                  placeholder={pickLang('ইংরেজি বিবরণ (ঐচ্ছিক)...', 'Write detailed notice content in English...')}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('প্রাপক / লক্ষ্য শ্রেণি *', 'Target Audience *')}
                  </label>
                  <select
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value as 'all' | 'teachers' | 'students' | 'guardians' | 'class')}
                    className="w-full p-2 border border-slate-300 rounded-lg font-medium"
                  >
                    <option value="all">{pickLang('সবার জন্য', 'Everyone')}</option>
                    <option value="teachers">{pickLang('শুধুমাত্র শিক্ষকবৃন্দ', 'Teachers Only')}</option>
                    <option value="students">{pickLang('শুধুমাত্র শিক্ষার্থী', 'Students Only')}</option>
                    <option value="guardians">{pickLang('শুধুমাত্র অভিভাবক', 'Guardians Only')}</option>
                  </select>
                </div>

                <div className="pt-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isUrgent}
                      onChange={(e) => setIsUrgent(e.target.checked)}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                    <span className="font-bold text-rose-700">
                      {pickLang('জরুরি নোটিশ হিসেবে চিহ্নিত করুন', 'Mark as Urgent Notice')}
                    </span>
                  </label>
                </div>
              </div>

              {isAdminOrHead && (
                <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendSmsWithNotice}
                      onChange={(e) => setSendSmsWithNotice(e.target.checked)}
                      className="rounded text-sky-700 focus:ring-sky-600"
                    />
                    <span className="font-bold text-sky-900">
                      {pickLang(
                        'নোটিশ প্রকাশের সাথে সাথে SMSGat দিয়ে প্রাপকদের মোবাইলে তাৎক্ষণিক SMS পাঠান',
                        'Also send immediate SMS to target recipients via SMSGat on publish'
                      )}
                    </span>
                  </label>
                </div>
              )}

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewNoticeOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-semibold cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  data-testid="proceed-notice-permission"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                  <span>{pickLang('পর্যালোচনা ও অনুমোদন পেজে যান', 'Review & Authorize')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Notice Modal */}
      {editingNotice && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full my-8 p-6 text-xs">
            <div className="flex justify-between items-center pb-3 border-b mb-4">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-indigo-700" />
                <h2 className="text-base font-bold text-slate-900">
                  {pickLang('নোটিশ সম্পাদনা ও আপডেট', 'Edit & Update Notice')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingNotice(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('শিরোনাম (বাংলা)', 'Notice Title (Bangla)')}
                </label>
                <input
                  type="text"
                  value={editTitleBn}
                  onChange={(e) => setEditTitleBn(e.target.value)}
                  required={!editTitleEn.trim()}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('শিরোনাম (ইংরেজি)', 'Notice Title (English)')}
                </label>
                <input
                  type="text"
                  value={editTitleEn}
                  onChange={(e) => setEditTitleEn(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('বিস্তারিত বিবরণ (বাংলা)', 'Notice Content (Bangla)')}
                </label>
                <textarea
                  rows={3}
                  value={editContentBn}
                  onChange={(e) => setEditContentBn(e.target.value)}
                  required={!editContentEn.trim()}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('বিস্তারিত বিবরণ (ইংরেজি)', 'Notice Content (English)')}
                </label>
                <textarea
                  rows={3}
                  value={editContentEn}
                  onChange={(e) => setEditContentEn(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('প্রাপক শ্রেণি', 'Target Audience')}
                  </label>
                  <select
                    value={editAudience}
                    onChange={(e) => setEditAudience(e.target.value as any)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-medium bg-white"
                  >
                    <option value="all">{pickLang('সবার জন্য', 'Everyone')}</option>
                    <option value="teachers">{pickLang('শুধুমাত্র শিক্ষকবৃন্দ', 'Teachers Only')}</option>
                    <option value="students">{pickLang('শুধুমাত্র শিক্ষার্থী', 'Students Only')}</option>
                    <option value="guardians">{pickLang('শুধুমাত্র অভিভাবক', 'Guardians Only')}</option>
                  </select>
                </div>

                <div className="pt-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editIsUrgent}
                      onChange={(e) => setEditIsUrgent(e.target.checked)}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                    <span className="font-bold text-rose-700">
                      {pickLang('জরুরি নোটিশ', 'Urgent Notice')}
                    </span>
                  </label>
                </div>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editRepublishAsNew}
                    onChange={(e) => setEditRepublishAsNew(e.target.checked)}
                    className="rounded text-emerald-700 mt-0.5"
                  />
                  <div>
                    <span className="font-bold text-amber-950 block">
                      {pickLang('নতুন নোটিফিকেশন হিসেবে পুনঃপ্রকাশ করুন', 'Republish as New Notification')}
                    </span>
                    <span className="text-[11px] text-amber-800">
                      {pickLang(
                        'চালু করলে সকল ব্যবহারকারীর জন্য এটি পুনরায় অপঠিত তালিকায় যাবে।',
                        'If checked, all users will see this updated notice as Unread again.'
                      )}
                    </span>
                  </div>
                </label>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingNotice(null)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-semibold cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  data-testid="save-notice-edit-btn"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white rounded-lg font-bold shadow-sm cursor-pointer"
                >
                  {pickLang('পরিবর্তন সংরক্ষণ করুন', 'Save Changes')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDeleteNotice && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-100 text-rose-700">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {pickLang('নোটিশ মুছে ফেলার নিশ্চিতকরণ', 'Confirm Notice Deletion')}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                    {language === 'bn'
                      ? pendingDeleteNotice.titleBangla
                      : pendingDeleteNotice.titleEnglish || pendingDeleteNotice.titleBangla}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingDeleteNotice(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-700">
              {pickLang(
                'আপনি কি নিশ্চিত যে এই নোটিশটি স্থায়ীভাবে মুছে ফেলতে চান?',
                'Are you sure you want to permanently delete this notice?'
              )}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteNotice(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={isMutating}
                data-testid="confirm-delete-notice-btn"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm cursor-pointer"
              >
                {pickLang('হ্যাঁ, মুছে ফেলুন', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print Notice Modal */}
      {selectedNoticeForPrint && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full my-8 p-6 printable-area relative">
            <div className="flex justify-between items-center pb-3 border-b mb-4 no-print">
              <span className="font-bold text-sm text-slate-900">
                {pickLang('অফিসিয়াল নোটিশ প্রিন্ট প্রিভিউ', 'Official Notice Print Preview')}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> {pickLang('প্রিন্ট নোটিশ', 'Print Notice')}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedNoticeForPrint(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="border-2 border-emerald-900 p-8 rounded-lg text-xs">
              <div className="flex items-center gap-4 border-b-2 border-emerald-900 pb-4 mb-4">
                <OfficialLogo size={60} />
                <div>
                  <h2 className="text-xl font-bold text-emerald-950 font-serif">
                    {language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
                  </h2>
                  {language === 'bn' && (
                    <p className="text-xs text-slate-700 uppercase font-semibold">{schoolInfo.nameEnglish}</p>
                  )}
                  <p className="text-[11px] text-slate-600">
                    {language === 'bn' ? schoolInfo.addressBangla : schoolInfo.addressEnglish} ·{' '}
                    {pickLang(
                      `স্থাপিত: ${localizeDigits(schoolInfo.established || 2024, 'bn')}`,
                      `Estd: ${schoolInfo.established || 2024}`
                    )}
                  </p>
                </div>
              </div>

              <div className="flex justify-between text-slate-600 mb-6 font-mono text-[11px]">
                <span>
                  {pickLang(
                    `স্মারক নং: সিসিএস/বিজ্ঞপ্তি/${localizeDigits(new Date(selectedNoticeForPrint.date || Date.now()).getFullYear(), 'bn')}/${localizeDigits(selectedNoticeForPrint.id.slice(-4), 'bn')}`,
                    `Memo No: CCS/Notice/${new Date(selectedNoticeForPrint.date || Date.now()).getFullYear()}/${selectedNoticeForPrint.id.slice(-4)}`
                  )}
                </span>
                <span>
                  {pickLang('তারিখ:', 'Date:')} {formatDateLoc(selectedNoticeForPrint.date)}
                </span>
              </div>

              <div className="text-center my-4">
                <h3 className="text-base font-extrabold text-slate-900 underline underline-offset-4">
                  {language === 'bn'
                    ? selectedNoticeForPrint.titleBangla
                    : selectedNoticeForPrint.titleEnglish || selectedNoticeForPrint.titleBangla}
                </h3>
              </div>

              <div className="text-slate-800 text-sm leading-relaxed my-6 whitespace-pre-line text-justify">
                {language === 'bn'
                  ? selectedNoticeForPrint.contentBangla
                  : selectedNoticeForPrint.contentEnglish || selectedNoticeForPrint.contentBangla}
              </div>

              <div className="pt-10 flex justify-end">
                <HeadteacherSignatureBlock
                  signatureUrl={schoolInfo.headteacherSignatureUrl}
                  headteacherName={getLocalizedAuthorName(selectedNoticeForPrint.authorName)}
                  designation={pickLang('প্রধান শিক্ষক', 'Headteacher')}
                  institutionName={language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
                  lineWidthClass="w-48"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <DirectSmsModal
        isOpen={isDirectSmsOpen}
        onClose={() => setIsDirectSmsOpen(false)}
        onSuccessToast={(msg) => setLocalActionFeedback({ text: msg, isError: false })}
      />

      <AdmissionApproveModal
        application={approvingAdmissionApp}
        onClose={() => setApprovingAdmissionApp(null)}
        onApproved={(res) => {
          setLocalActionFeedback({
            text: localizeServerMessage(res.message, language),
            isError: !res.success,
          });
        }}
      />

      <ConfirmRejectModal
        isOpen={Boolean(pendingConfirmReject)}
        itemLabel={
          pendingConfirmReject?.kind === 'admission'
            ? pickLang(
                pendingConfirmReject.app.studentName,
                pendingConfirmReject.app.studentNameEnglish || pendingConfirmReject.app.studentName
              )
            : pendingConfirmReject?.kind === 'leave'
            ? pendingConfirmReject.leave.applicantName
            : undefined
        }
        isSubmitting={isMutating}
        onCancel={() => {
          if (!isMutating) setPendingConfirmReject(null);
        }}
        onConfirm={handleConfirmPermanentReject}
      />
    </div>
  );
};
