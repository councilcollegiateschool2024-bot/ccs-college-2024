import React, { useEffect, useMemo, useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { LeaveApplication, StaffMember, Student, Teacher } from '../../types';
import {
  getClassNameLocalized,
  getDesignationLocalized,
  getSectionNameLocalized,
  localizeServerMessage,
} from '../../data/translations';
import {
  ApplicantLeaveHistoryList,
  formatDhakaTimestamp,
  formatLeaveDurationText,
  getLeaveTypeLabelLocalized,
  LeaveApplicationFormCard,
  LeaveAttachmentBadge,
  LeaveNotificationsPanel,
} from './LeaveManagementWidgets';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Send,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';

interface HomeLeaveSummaryCardProps {
  mode: 'review' | 'apply';
  pendingCount: number;
  totalCount: number;
  onOpenModal: () => void;
  className?: string;
}

export const HomeLeaveSummaryCard: React.FC<HomeLeaveSummaryCardProps> = ({
  mode,
  pendingCount,
  totalCount,
  onOpenModal,
  className = '',
}) => {
  const { pickLang, formatNumLoc } = useSchool();

  return (
    <div
      className={`bg-white p-4 rounded-2xl border border-slate-200 hover:border-emerald-700/50 transition-colors flex flex-col justify-between gap-2.5 ${className}`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600 truncate">
            {pickLang('ছুটির আবেদন', 'Leave Applications')}
          </span>
          <CalendarClock className="w-4 h-4 text-emerald-800 flex-shrink-0" />
        </div>

        <div className="mt-2 flex items-baseline gap-2 flex-wrap">
          <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {formatNumLoc(pendingCount)}
          </span>
          <span
            className={`text-xs font-bold font-mono tabular-nums ${
              pendingCount > 0 ? 'text-amber-700' : 'text-slate-500'
            }`}
          >
            {pickLang('টি অপেক্ষমাণ', 'Pending')}
          </span>
          {totalCount > 0 && (
            <>
              <span className="text-slate-300 text-xs" aria-hidden="true">·</span>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                {formatNumLoc(totalCount)} {pickLang('মোট', 'total')}
              </span>
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenModal}
        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
      >
        {mode === 'review' ? (
          <>
            <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">{pickLang('অনুমোদন দেখুন', 'Review & Approve')}</span>
          </>
        ) : (
          <>
            <Send className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">{pickLang('ছুটির আবেদন করুন', 'Apply for Leave')}</span>
          </>
        )}
      </button>
    </div>
  );
};

interface HomeLeaveQuickModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'review' | 'apply';
  applicantMode?: 'student' | 'teacher' | 'staff' | 'guardian';
  student?: Student | null;
  teacher?: Teacher | null;
  staff?: StaffMember | null;
  guardianChildren?: Student[];
  defaultChildId?: string;
  applicantApplications?: LeaveApplication[];
  onOpenNotifications?: () => void;
}

export const HomeLeaveQuickModal: React.FC<HomeLeaveQuickModalProps> = ({
  isOpen,
  onClose,
  mode,
  applicantMode = 'student',
  student,
  teacher,
  staff,
  guardianChildren = [],
  defaultChildId,
  applicantApplications = [],
  onOpenNotifications,
}) => {
  const {
    leaveApplications,
    reviewLeaveApplication,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
  } = useSchool();

  const [applyTab, setApplyTab] = useState<'form' | 'history'>('form');
  const [reviewStatusFilter, setReviewStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [reviewRoleFilter, setReviewRoleFilter] = useState<'all' | 'teacher' | 'staff' | 'student'>('all');
  const [remarksById, setRemarksById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reviewFeedback, setReviewFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setApplyTab('form');
      setReviewFeedback(null);
    }
  }, [isOpen]);

  const reviewCounts = useMemo(() => {
    const roleFiltered =
      reviewRoleFilter === 'all'
        ? leaveApplications
        : leaveApplications.filter((a) => a.applicantType === reviewRoleFilter);
    return {
      all: roleFiltered.length,
      pending: roleFiltered.filter((a) => a.status === 'pending').length,
      approved: roleFiltered.filter((a) => a.status === 'approved').length,
      rejected: roleFiltered.filter((a) => a.status === 'rejected').length,
    };
  }, [leaveApplications, reviewRoleFilter]);

  const filteredReviewItems = useMemo(() => {
    return leaveApplications.filter((item) => {
      if (reviewRoleFilter !== 'all' && item.applicantType !== reviewRoleFilter) return false;
      if (reviewStatusFilter !== 'all' && item.status !== reviewStatusFilter) return false;
      return true;
    });
  }, [leaveApplications, reviewRoleFilter, reviewStatusFilter]);

  const handleReviewDecision = async (item: LeaveApplication, decision: 'approved' | 'rejected') => {
    const remark = (remarksById[item.id] || '').trim();
    setBusyId(item.id);
    setReviewFeedback(null);
    const res = await reviewLeaveApplication(
      item.id,
      decision,
      remark || undefined,
      decision === 'rejected' ? remark || undefined : undefined
    );
    setBusyId(null);
    setReviewFeedback({
      type: res.success ? 'success' : 'error',
      text: localizeServerMessage(res.message, language),
    });
    if (res.success) {
      setRemarksById((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  if (!isOpen) return null;

  const getApplicantRoleText = (item: LeaveApplication) => {
    if (item.applicantType === 'teacher') return pickLang('শিক্ষক', 'Teacher');
    if (item.applicantType === 'staff') return pickLang('কর্মচারী', 'Staff');
    return item.submittedByRole === 'guardian'
      ? pickLang('শিক্ষার্থী (অভিভাবক আবেদন)', 'Student (via Guardian)')
      : pickLang('শিক্ষার্থী', 'Student');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        mode === 'review'
          ? pickLang('ছুটির আবেদন পর্যালোচনা ও অনুমোদন', 'Review & Approve Leave Applications')
          : pickLang('ছুটির আবেদন', 'Leave Application')
      }
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 flex-shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2 truncate">
              <FileText className="w-5 h-5 text-emerald-800 flex-shrink-0" />
              <span className="truncate">
                {mode === 'review'
                  ? pickLang('ছুটির আবেদন পর্যালোচনা ও অনুমোদন', 'Leave Applications — Review & Approve')
                  : pickLang('ছুটির আবেদন', 'Leave Applications')}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {mode === 'review'
                ? pickLang(
                    'আবেদনকারীর কারণ, তারিখ ও ডকুমেন্ট দেখে অনুমোদন বা প্রত্যাখ্যান করুন',
                    'Inspect applicant dates, reason, and attachments to approve or reject'
                  )
                : pickLang(
                    'নতুন ছুটির আবেদন জমা দিন অথবা আপনার পূর্বের আবেদনের অবস্থা দেখুন',
                    'Submit a new leave request or track status & Headteacher remarks'
                  )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang('বন্ধ করুন', 'Close')}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {mode === 'apply' ? (
            <>
              {/* Segmented Switcher: Apply vs My Applications */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setApplyTab('form')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      applyTab === 'form'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {pickLang('নতুন আবেদন করুন', 'Apply for Leave')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setApplyTab('history')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      applyTab === 'history'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {pickLang('আমার আবেদনসমূহ', 'My Applications')}{' '}
                    <span className="font-mono tabular-nums">
                      ({formatNumLoc(applicantApplications.length)})
                    </span>
                  </button>
                </div>
              </div>

              {applyTab === 'form' ? (
                <LeaveApplicationFormCard
                  mode={applicantMode}
                  student={student}
                  teacher={teacher}
                  staff={staff}
                  guardianChildren={guardianChildren}
                  defaultChildId={defaultChildId}
                  compact={true}
                />
              ) : (
                <div className="space-y-4">
                  <LeaveNotificationsPanel compact={true} />
                  <ApplicantLeaveHistoryList
                    applications={applicantApplications}
                    compact={true}
                    title={pickLang('আমার ছুটির আবেদনের ইতিহাস', 'My Leave Request History')}
                  />
                </div>
              )}
            </>
          ) : (
            <>
              {/* Reviewer Mode Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                  {(
                    [
                      { id: 'pending', labelBn: 'অপেক্ষমাণ', labelEn: 'Pending', count: reviewCounts.pending },
                      { id: 'approved', labelBn: 'অনুমোদিত', labelEn: 'Approved', count: reviewCounts.approved },
                      { id: 'rejected', labelBn: 'প্রত্যাখ্যাত', labelEn: 'Rejected', count: reviewCounts.rejected },
                      { id: 'all', labelBn: 'সকল', labelEn: 'All', count: reviewCounts.all },
                    ] as const
                  ).map((tab) => {
                    const active = reviewStatusFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setReviewStatusFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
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

                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                  {(
                    [
                      { id: 'all', labelBn: 'সবাই', labelEn: 'All' },
                      { id: 'teacher', labelBn: 'শিক্ষক', labelEn: 'Teachers' },
                      { id: 'staff', labelBn: 'কর্মচারী', labelEn: 'Staff' },
                      { id: 'student', labelBn: 'শিক্ষার্থী', labelEn: 'Students' },
                    ] as const
                  ).map((rf) => (
                    <button
                      key={rf.id}
                      type="button"
                      onClick={() => setReviewRoleFilter(rf.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        reviewRoleFilter === rf.id
                          ? 'bg-emerald-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {pickLang(rf.labelBn, rf.labelEn)}
                    </button>
                  ))}
                </div>
              </div>

              {reviewFeedback && (
                <div
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                    reviewFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  {reviewFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-700 flex-shrink-0" />
                  )}
                  <span>{reviewFeedback.text}</span>
                </div>
              )}

              {filteredReviewItems.length === 0 ? (
                <div className="py-10 text-center space-y-2 border border-slate-200 rounded-xl bg-slate-50/50">
                  <Clock className="w-6 h-6 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold text-slate-800">
                    {reviewStatusFilter === 'pending'
                      ? pickLang('কোনো অপেক্ষমাণ ছুটির আবেদন নেই', 'No Pending Leave Applications')
                      : pickLang('এই ফিল্টারে কোনো আবেদন পাওয়া যায়নি', 'No Leave Applications Found')}
                  </p>
                  <p className="text-xs text-slate-500">
                    {pickLang(
                      'নতুন ছুটির আবেদন জমা হলে এখানে এবং নোটিফিকেশন ইনবক্সে তাৎক্ষণিক দেখা যাবে।',
                      'New requests from teachers, staff, students, or guardians will appear here immediately.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
                  {filteredReviewItems.map((item) => {
                    const isBusy = busyId === item.id;
                    const hasMultiDay = item.endDate && item.startDate && item.endDate > item.startDate;
                    const remarkVal = remarksById[item.id] ?? '';
                    const decisionRemark =
                      item.rejectionReason || item.reviewRemarks;

                    return (
                      <div key={item.id} className="p-4 space-y-2.5 text-xs">
                        {/* Header row: Applicant identity + Status */}
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="text-sm font-bold text-slate-900">
                                {item.applicantName}
                              </span>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="font-semibold text-emerald-900">
                                {getApplicantRoleText(item)}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              {item.applicantType === 'student' ? (
                                <>
                                  {item.classId && (
                                    <span>
                                      {getClassNameLocalized(item.classId, language)}
                                      {item.section ? ` (${getSectionNameLocalized(item.section, language)})` : ''}
                                    </span>
                                  )}
                                  {item.rollNo && (
                                    <>
                                      <span className="text-slate-300" aria-hidden="true">·</span>
                                      <span className="font-mono tabular-nums">
                                        {pickLang('রোল:', 'Roll:')} {formatNumLoc(item.rollNo)}
                                      </span>
                                    </>
                                  )}
                                  {item.submittedByRole === 'guardian' && item.submittedByName && (
                                    <>
                                      <span className="text-slate-300" aria-hidden="true">·</span>
                                      <span>
                                        {pickLang('অভিভাবক:', 'Guardian:')} {item.submittedByName}
                                      </span>
                                    </>
                                  )}
                                </>
                              ) : (
                                item.designation && (
                                  <span>{getDesignationLocalized(item.designation, language)}</span>
                                )
                              )}
                            </div>
                          </div>

                          <span
                            className={`text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap ${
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

                        {/* Metadata line: Dates · Duration · Type · Applied Timestamp */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600">
                          <span className="font-mono tabular-nums font-bold text-slate-800">
                            {formatDateLoc(item.startDate || item.leaveDate || '')}
                            {hasMultiDay ? ` – ${formatDateLoc(item.endDate)}` : ''}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums font-bold text-emerald-900">
                            {formatLeaveDurationText(item, language)}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span>{getLeaveTypeLabelLocalized(item.leaveType, pickLang)}</span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {formatDhakaTimestamp(item.applicationTime || item.appliedAt, language)}
                          </span>
                        </div>

                        {/* Reason */}
                        <p className="text-slate-800 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 leading-relaxed">
                          {item.reason}
                        </p>

                        {/* Optional Supporting Attachment */}
                        <LeaveAttachmentBadge
                          documentUrl={item.documentUrl}
                          attachmentName={item.attachmentName}
                          attachmentMimeType={item.attachmentMimeType}
                        />

                        {/* Action Area for Pending Requests */}
                        {item.status === 'pending' ? (
                          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="text"
                              value={remarkVal}
                              onChange={(e) =>
                                setRemarksById((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                              placeholder={pickLang(
                                'ঐচ্ছিক মন্তব্য লিখুন (যেমন: অনুমোদিত / কারণ)...',
                                'Optional remark for applicant...'
                              )}
                              className="flex-1 min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                            />
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleReviewDecision(item, 'approved')}
                                className="flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{pickLang('অনুমোদন', 'Approve')}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleReviewDecision(item, 'rejected')}
                                className="flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 disabled:opacity-60 text-rose-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>{pickLang('প্রত্যাখ্যান', 'Reject')}</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="pt-1.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                            <span>
                              <strong>{pickLang('সিদ্ধান্তকারী:', 'Reviewed by:')}</strong>{' '}
                              {item.reviewedBy || pickLang('প্রধান শিক্ষক', 'Headteacher')}
                              {decisionRemark ? ` — "${decisionRemark}"` : ''}
                            </span>
                            {item.reviewedAt && (
                              <span className="font-mono tabular-nums text-slate-500">
                                {formatDhakaTimestamp(item.reviewedAt, language)}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {onOpenNotifications && (
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenNotifications();
                    }}
                    className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline underline-offset-2 cursor-pointer"
                  >
                    {pickLang('সম্পূর্ণ নোটিফিকেশন ইনবক্স খুলুন →', 'Open Full Notifications Inbox →')}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
