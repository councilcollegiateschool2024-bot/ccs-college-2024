import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { OfficialLogo } from '../OfficialLogo';
import { getRoleLabelLocalized } from '../../data/translations';
import { localizeDigits } from '../../utils/dateUtils';
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Users,
  Calendar,
  UserCheck,
  ArrowLeft,
  Info,
  Printer,
  Send,
} from 'lucide-react';

export type NoticePermissionActionType =
  | 'publish_notice'
  | 'execute_directive'
  | 'broadcast_urgent'
  | 'print_notice';

export interface NoticePermissionRequest {
  id: string;
  actionType: NoticePermissionActionType;
  noticeId?: string;
  titleBangla: string;
  titleEnglish: string;
  contentBangla: string;
  contentEnglish: string;
  targetAudience: 'all' | 'teachers' | 'students' | 'guardians' | 'class';
  date: string;
  isUrgent: boolean;
  authorName: string;
  sendSms?: boolean;
  instructionsBangla?: string;
  instructionsEnglish?: string;
}

interface NoticePermissionPageProps {
  request: NoticePermissionRequest | null;
  onAllow: (request: NoticePermissionRequest) => Promise<{ success: boolean; message: string }> | { success: boolean; message: string };
  onCancel: () => void;
}

export const NoticePermissionPage: React.FC<NoticePermissionPageProps> = ({
  request,
  onAllow,
  onCancel,
}) => {
  const { currentRole, currentUser, schoolInfo, language, pickLang, formatDateLoc, formatNumLoc } = useSchool();
  const [isProcessing, setIsProcessing] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);

  if (!request) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 max-w-2xl mx-auto text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
          <Info className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          {pickLang('কোনো নোটিশ অনুমোদন অনুরোধ সক্রিয় নেই', 'No Active Notice Permission Request')}
        </h2>
        <p className="text-xs sm:text-sm text-slate-600">
          {pickLang(
            'অনুগ্রহ করে নোটিশ বোর্ড বা ড্যাশবোর্ড থেকে একটি নোটিশ বা কার্যক্রম নির্বাচন করুন।',
            'Please select a notice or action from the Notice Board or Dashboard to review and authorize.'
          )}
        </p>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{pickLang('আগের পেজে ফিরে যান', 'Return to Previous Page')}</span>
        </button>
      </div>
    );
  }

  const displayTitle =
    language === 'bn'
      ? request.titleBangla || request.titleEnglish
      : request.titleEnglish || request.titleBangla;

  const secondaryTitle =
    language === 'bn'
      ? request.titleEnglish && request.titleEnglish !== request.titleBangla
        ? request.titleEnglish
        : ''
      : request.titleBangla && request.titleBangla !== request.titleEnglish
      ? request.titleBangla
      : '';

  const displayContent =
    language === 'bn'
      ? request.contentBangla || request.contentEnglish
      : request.contentEnglish || request.contentBangla;

  const getAudienceLabel = (aud: string) => {
    switch (aud) {
      case 'all':
        return pickLang('সকল শিক্ষক, শিক্ষার্থী ও অভিভাবক', 'All Teachers, Students & Guardians');
      case 'teachers':
        return pickLang('শুধুমাত্র শিক্ষকবৃন্দ', 'Teachers Only');
      case 'students':
        return pickLang('শুধুমাত্র শিক্ষার্থীবৃন্দ', 'Students Only');
      case 'guardians':
        return pickLang('শুধুমাত্র অভিভাবকবৃন্দ', 'Guardians Only');
      default:
        return pickLang('নির্ধারিত শ্রেণি ও অভিভাবক', 'Designated Class & Guardians');
    }
  };

  const getActionMeta = (type: NoticePermissionActionType) => {
    switch (type) {
      case 'publish_notice':
        return {
          label: pickLang('নতুন অফিসিয়াল নোটিশ প্রকাশ ও প্রচার', 'Publish & Broadcast New Official Notice'),
          instructions:
            pickLang(
              request.instructionsBangla ||
                '১. এই নোটিশটি বিদ্যালয়ের অফিসিয়াল নোটিশ বোর্ডে স্থায়ীভাবে প্রকাশিত হবে।\n২. নির্বাচিত লক্ষ্য শ্রেণির (শিক্ষক/শিক্ষার্থী/অভিভাবক) ড্যাশবোর্ড ও নোটিফিকেশন বারে এটি প্রদর্শিত হবে।\n৩. অনুমোদন দেওয়ার আগে শিরোনাম, সম্পূর্ণ নির্দেশনা ও প্রাপক তথ্য যাচাই করা বাধ্যতামূলক।',
              request.instructionsEnglish ||
                '1. This notice will be officially published on the school Notice Board.\n2. It will become visible in the dashboards and notification feed of the selected target audience.\n3. Please verify the title, complete instructions, and target audience before authorizing.'
            ),
          icon: Send,
        };
      case 'broadcast_urgent':
        return {
          label: pickLang('জরুরি বিজ্ঞপ্তি সতর্কবার্তা প্রচার', 'Broadcast Urgent Notice Alert'),
          instructions:
            pickLang(
              request.instructionsBangla ||
                '১. এই জরুরি বিজ্ঞপ্তিটি উচ্চ-অগ্রাধিকার সতর্কবার্তা হিসেবে তালিকাভুক্ত হবে।\n২. সংশ্লিষ্ট সকল ব্যবহারকারীর জন্য নোটিফিকেশন এবং নিরাপত্তা অডিট লগ রেকর্ড তৈরি হবে।\n৩. কোনো স্বয়ংক্রিয় পরিবর্তন করার আগে অনুমোদন নিশ্চিত করুন।',
              request.instructionsEnglish ||
                '1. This urgent notice alert will be flagged with high-priority visibility.\n2. An authorization and audit entry will be recorded for accountability.\n3. Review all instructions carefully before clicking ALLOW.'
            ),
          icon: ShieldAlert,
        };
      case 'print_notice':
        return {
          label: pickLang('অফিসিয়াল নোটিশ প্রিন্ট ও অনুমোদন', 'Authorize & Open Official Notice Print'),
          instructions:
            pickLang(
              request.instructionsBangla ||
                '১. অফিসিয়াল প্রিন্ট কপি জারি করার পূর্বে নোটিশের স্মারক, তারিখ ও বিষয়বস্তু যাচাই করা হবে।\n২. ALLOW চাপলে নোটিশটির যাচাইকরণ লগ সংরক্ষণ করে প্রিন্ট প্রিভিউ খোলা হবে।',
              request.instructionsEnglish ||
                '1. Memo number, effective date, and official notice content will be verified before printing.\n2. Clicking ALLOW logs this verification and opens the official print preview.'
            ),
          icon: Printer,
        };
      default:
        return {
          label: pickLang('নোটিশ নির্দেশনা পর্যালোচনা ও অনুমোদন', 'Review & Authorize Notice Directive'),
          instructions:
            pickLang(
              request.instructionsBangla ||
                '১. এই নোটিশের সম্পূর্ণ নির্দেশনা পাঠ করে অনুমোদন ও কার্যকারিতা যাচাই করুন।\n২. ALLOW বাটনে ক্লিক করলে প্রয়োজনীয় যাচাই সম্পন্ন করে অনুমোদিত কার্যক্রম ও অডিট লগ সংরক্ষিত হবে।\n৩. CANCEL বাটনে ক্লিক করলে কোনো পরিবর্তন ছাড়াই পূর্ববর্তী পেজে ফিরে যাবেন।',
              request.instructionsEnglish ||
                '1. Read the complete notice instructions below and verify all required details.\n2. Clicking ALLOW runs pre-flight verification and confirms execution of this directive.\n3. Clicking CANCEL makes zero changes and returns immediately to the previous page.'
            ),
          icon: ShieldCheck,
        };
    }
  };

  const actionMeta = getActionMeta(request.actionType);
  const ActionIcon = actionMeta.icon;

  // Required Verification Checks
  const hasValidTitle = Boolean((request.titleBangla || request.titleEnglish || '').trim().length >= 2);
  const hasValidContent = Boolean((request.contentBangla || request.contentEnglish || '').trim().length >= 3);
  const hasValidAudience = Boolean(request.targetAudience);
  const hasValidDate = Boolean(request.date);
  const isPublisherAction = request.actionType === 'publish_notice' || request.actionType === 'broadcast_urgent';
  const hasAuthorizedRole = isPublisherAction
    ? currentRole === 'headteacher' || currentRole === 'admin' || currentRole === 'assistant_headteacher'
    : true;

  const allChecksPassed = hasValidTitle && hasValidContent && hasValidAudience && hasValidDate && hasAuthorizedRole;

  const verificationItems = [
    {
      label: pickLang('নোটিশের শিরোনাম ও নির্দেশনা সম্পূর্ণ আছে', 'Notice title and full instructions are complete'),
      passed: hasValidTitle && hasValidContent,
    },
    {
      label: pickLang('প্রাপক শ্রেণি ও কার্যকর তারিখ যাচাইকৃত', 'Target audience and effective date are valid'),
      passed: hasValidAudience && hasValidDate,
    },
    {
      label: isPublisherAction
        ? pickLang('প্রকাশনার অনুমোদিত প্রশাসনিক ভূমিকা (প্রধান/সহকারী প্রধান শিক্ষক)', 'Authorized publishing role verified (Headteacher / Assistant Headteacher)')
        : pickLang('ব্যবহারকারীর অনুমোদিত ভূমিকা যাচাইকৃত', 'Authorized user role verified'),
      passed: hasAuthorizedRole,
    },
  ];

  const handleAllowClick = async () => {
    setVerificationError(null);

    if (!allChecksPassed) {
      setVerificationError(
        !hasAuthorizedRole
          ? pickLang(
              'যাচাইকরণ ব্যর্থ: শুধুমাত্র প্রধান শিক্ষক বা সহকারী প্রধান শিক্ষক নতুন নোটিশ প্রকাশের অনুমোদন দিতে পারবেন।',
              'Verification failed: Only Headteacher or Assistant Headteacher can authorize publishing notices.'
            )
          : pickLang(
              'যাচাইকরণ ব্যর্থ: নোটিশের শিরোনাম, নির্দেশনা ও প্রাপক তথ্য অসম্পূর্ণ।',
              'Verification failed: Notice title, instructions, or audience details are incomplete.'
            )
      );
      return;
    }

    setIsProcessing(true);
    try {
      const result = await onAllow(request);
      if (!result.success) {
        setVerificationError(
          result.message ||
            pickLang('যাচাইকরণ ও অনুমোদন সম্পন্ন করা যায়নি।', 'Verification and authorization could not be completed.')
        );
      }
    } catch (err: any) {
      setVerificationError(
        err?.message || pickLang('কার্যক্রম সম্পাদনের সময় ত্রুটি ঘটেছে।', 'An error occurred while executing the action.')
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Top Institutional Confirmation Header */}
      <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 text-white rounded-2xl p-5 sm:p-6 shadow-md border border-emerald-700/60">
        <div className="flex items-start sm:items-center justify-between gap-4 flex-col sm:flex-row">
          <div className="flex items-center gap-3.5 min-w-0">
            <OfficialLogo size={52} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded">
                  <ShieldAlert className="w-3 h-3" />
                  {pickLang('অনুমোদন ও যাচাইকরণ পেজ', 'Permission Confirmation Required')}
                </span>
                {request.isUrgent && (
                  <span className="text-[10px] font-black uppercase bg-rose-500 text-white px-2 py-0.5 rounded">
                    {pickLang('জরুরি', 'URGENT')}
                  </span>
                )}
              </div>
              <h1 className="text-lg sm:text-xl font-black text-white mt-1.5 leading-snug">
                {actionMeta.label}
              </h1>
              <p className="text-xs text-emerald-200 mt-0.5 truncate">
                {language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
              </p>
            </div>
          </div>

          <div className="bg-emerald-950/70 border border-emerald-700/70 rounded-xl px-3.5 py-2 text-xs flex-shrink-0">
            <div className="text-[10px] text-emerald-300 font-bold uppercase">
              {pickLang('বর্তমান স্থিতি', 'Current Status')}
            </div>
            <div className="font-bold text-amber-300 mt-0.5 flex items-center gap-1.5">
              <ActionIcon className="w-3.5 h-3.5" />
              <span>{pickLang('অনুমোদনের অপেক্ষায়', 'Awaiting ALLOW')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Notice Content & Instructions Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Notice Title */}
        <div className="p-5 sm:p-6 border-b border-slate-100 bg-slate-50/70">
          <div className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            <span>{pickLang('নোটিশের শিরোনাম', 'Notice Title')}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-1.5 leading-snug">
            {displayTitle}
          </h2>
          {secondaryTitle && (
            <p className="text-xs font-semibold text-slate-500 mt-1">{secondaryTitle}</p>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Full Notice Message / Complete Directive */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-emerald-700" />
              <span>{pickLang('নোটিশের মূল বার্তা ও বিস্তারিত', 'Notice Details & Official Message')}</span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
              {displayContent}
            </div>
          </div>

          {/* Complete Instructions */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>{pickLang('সম্পূর্ণ নির্দেশনা ও কার্যকারিতা', 'Full Instructions & Action Scope')}</span>
            </div>
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 text-xs sm:text-sm text-amber-950 leading-relaxed whitespace-pre-line font-medium">
              {actionMeta.instructions}
            </div>
          </div>

          {/* Required Metadata Details Grid */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800">
              {pickLang('প্রয়োজনীয় তথ্য ও বিবরণ', 'Required Details')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-slate-200 bg-white flex items-start gap-2.5">
                <Users className="w-4 h-4 text-emerald-700 mt-0.5 flex-shrink-0" />
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">
                    {pickLang('প্রাপক / লক্ষ্য শ্রেণি', 'Target Audience')}
                  </span>
                  <span className="font-bold text-slate-900 mt-0.5 block">
                    {getAudienceLabel(request.targetAudience)}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 bg-white flex items-start gap-2.5">
                <Calendar className="w-4 h-4 text-emerald-700 mt-0.5 flex-shrink-0" />
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">
                    {pickLang('কার্যকর তারিখ', 'Effective Date')}
                  </span>
                  <span className="font-bold text-slate-900 font-mono mt-0.5 block">
                    {formatDateLoc(request.date)} ({localizeDigits(request.date, language)})
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 bg-white flex items-start gap-2.5">
                <UserCheck className="w-4 h-4 text-emerald-700 mt-0.5 flex-shrink-0" />
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">
                    {pickLang('জারি ও অনুমোদনকারী', 'Issuer & Authorizer')}
                  </span>
                  <span className="font-bold text-slate-900 mt-0.5 block">
                    {currentUser?.name || request.authorName} ({getRoleLabelLocalized(currentRole, language)})
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 bg-white flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700 mt-0.5 flex-shrink-0" />
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">
                    {pickLang('অগ্রাধিকার ও রেফারেন্স', 'Priority & Reference')}
                  </span>
                  <span className={`font-bold mt-0.5 block ${request.isUrgent ? 'text-rose-700' : 'text-emerald-800'}`}>
                    {request.isUrgent
                      ? pickLang('জরুরি অগ্রাধিকার', 'Urgent Priority')
                      : pickLang('সাধারণ প্রাতিষ্ঠানিক', 'Standard Institutional')}{' '}
                    • #{formatNumLoc(request.id.slice(-4))}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Pre-Flight Verification Checklist */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2.5">
            <div className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>{pickLang('প্রাক-অনুমোদন যাচাইকরণ (Pre-Action Verification)', 'Pre-Action Verification Checks')}</span>
            </div>
            <div className="space-y-2">
              {verificationItems.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs">
                  {item.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  )}
                  <span className={item.passed ? 'text-slate-800 font-medium' : 'text-rose-800 font-bold'}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {verificationError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2"
            >
              <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{verificationError}</span>
            </div>
          )}

          {/* Action Buttons: ALLOW vs CANCEL */}
          <div className="pt-4 border-t border-slate-200 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={isProcessing}
              data-testid="notice-permission-cancel"
              className="min-h-[48px] px-6 py-3 rounded-xl border-2 border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-800 hover:text-rose-800 text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-4 h-4" />
              <span>{pickLang('বাতিল (CANCEL)', 'CANCEL')}</span>
            </button>

            <button
              type="button"
              onClick={handleAllowClick}
              disabled={isProcessing}
              data-testid="notice-permission-allow"
              className="min-h-[48px] px-8 py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4 text-amber-300" />
              <span>
                {isProcessing
                  ? pickLang('যাচাই ও কার্যকর হচ্ছে...', 'Verifying & Executing...')
                  : pickLang('অনুমোদন দিন (ALLOW)', 'ALLOW')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
