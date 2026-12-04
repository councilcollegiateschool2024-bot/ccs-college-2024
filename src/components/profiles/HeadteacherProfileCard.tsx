import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { ImageCropModal } from '../common/ImageCropModal';
import { localizeDigits } from '../../utils/dateUtils';
import { localizeServerMessage } from '../../data/translations';
import {
  User,
  Camera,
  Trash2,
  Edit3,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Phone,
  Mail,
  Building2,
  CalendarDays,
  GraduationCap,
  X,
  Check,
  Upload,
  PenTool,
} from 'lucide-react';
import { HeadteacherSignatureBlock } from '../common/HeadteacherSignatureBlock';
import { ConfirmRejectModal } from '../common/ConfirmRejectModal';

interface HeadteacherProfileCardProps {
  compact?: boolean;
}

export const HeadteacherProfileCard: React.FC<HeadteacherProfileCardProps> = ({ compact = false }) => {
  const {
    headteacherProfile,
    schoolInfo,
    teacherPhotos,
    uploadHeadteacherPhoto,
    deleteHeadteacherPhoto,
    uploadHeadteacherSignature,
    deleteHeadteacherSignature,
    pendingProfileSubmissions,
    submitProfileEdit,
    updateHeadteacherProfileDirect,
    approveProfileSubmission,
    rejectProfileSubmission,
    currentRole,
    isAuthenticated,
    language,
    pickLang,
    formatDateLoc,
  } = useSchool();

  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);
  const [confirmRemoveSig, setConfirmRemoveSig] = useState(false);
  const [isSigUploading, setIsSigUploading] = useState(false);
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [showConfirmRejectModal, setShowConfirmRejectModal] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editForm, setEditForm] = useState({
    nameBangla: headteacherProfile.nameBangla,
    nameEnglish: headteacherProfile.nameEnglish,
    email: headteacherProfile.email,
    institutionBangla: headteacherProfile.institutionBangla,
    institutionEnglish: headteacherProfile.institutionEnglish,
    joiningDate: headteacherProfile.joiningDate,
    qualification: headteacherProfile.qualification,
    bio: headteacherProfile.bio,
  });

  const canUploadPhoto = isAuthenticated && (currentRole === 'admin' || currentRole === 'headteacher');
  const canEditProfileInfo = isAuthenticated && (currentRole === 'headteacher' || currentRole === 'admin');
  const isAdmin = isAuthenticated && currentRole === 'admin';

  // Ensure placeholder stock URLs are never treated as real uploaded Headteacher photos
  const contextHtPhoto = teacherPhotos['t-1'];
  const rawPhoto = headteacherProfile.photoUrl || contextHtPhoto || null;
  const resolvedPhoto =
    rawPhoto && !rawPhoto.includes('images.unsplash.com') ? rawPhoto : null;

  const pendingHtSubmission = pendingProfileSubmissions.find(
    (s) =>
      s.status === 'pending' &&
      (s.userRole === 'headteacher' ||
        s.userId === 'ht-sohel-rana' ||
        s.userId === headteacherProfile.userId ||
        s.userId === 't-1')
  );

  const rejectedHtSubmission = !pendingHtSubmission
    ? pendingProfileSubmissions.find(
        (s) =>
          s.status === 'rejected' &&
          (s.userRole === 'headteacher' ||
            s.userId === 'ht-sohel-rana' ||
            s.userId === headteacherProfile.userId ||
            s.userId === 't-1')
      )
    : undefined;

  const openEditModal = () => {
    setEditForm({
      nameBangla: headteacherProfile.nameBangla,
      nameEnglish: headteacherProfile.nameEnglish,
      email: headteacherProfile.email,
      institutionBangla: headteacherProfile.institutionBangla,
      institutionEnglish: headteacherProfile.institutionEnglish,
      joiningDate: headteacherProfile.joiningDate,
      qualification: headteacherProfile.qualification,
      bio: headteacherProfile.bio,
    });
    setFeedback(null);
    setIsEditingInfo(true);
  };

  const handleSubmitProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const fields: Array<keyof typeof editForm> = [
      'nameBangla',
      'nameEnglish',
      'email',
      'institutionBangla',
      'institutionEnglish',
      'joiningDate',
      'qualification',
      'bio',
    ];
    const changedFields = fields.filter(
      (f) => String(editForm[f] || '').trim() !== String((headteacherProfile as any)[f] || '').trim()
    );

    if (changedFields.length === 0) {
      setFeedback({
        type: 'error',
        text: pickLang('কোনো তথ্য পরিবর্তন করা হয়নি।', 'No fields were modified.'),
      });
      setIsEditingInfo(false);
      return;
    }

    setIsSubmitting(true);
    const res = isAdmin
      ? await updateHeadteacherProfileDirect(editForm)
      : await submitProfileEdit({
          userId: headteacherProfile.userId || 'ht-sohel-rana',
          userRole: 'headteacher',
          userNameBangla: headteacherProfile.nameBangla,
          userMobile: headteacherProfile.mobile,
          userIdentifier: 'CCS-HT-001',
          originalData: { ...headteacherProfile },
          proposedData: { ...headteacherProfile, ...editForm },
          changedFields,
          submittedBy: `${headteacherProfile.nameBangla} (${pickLang('প্রধান শিক্ষক', 'Headteacher')})`,
        });
    setIsSubmitting(false);

    setFeedback({
      type: res.success ? 'success' : 'error',
      text: localizeServerMessage(res.message, language),
    });
    if (res.success) {
      setIsEditingInfo(false);
    }
  };

  const handleSaveCroppedPhoto = async (dataUrl: string) => {
    const res = await uploadHeadteacherPhoto(dataUrl);
    setFeedback({
      type: res.success ? 'success' : 'error',
      text: localizeServerMessage(res.message, language),
    });
  };

  const handleDeletePhoto = async () => {
    const res = await deleteHeadteacherPhoto();
    setConfirmRemovePhoto(false);
    setFeedback({
      type: res.success ? 'success' : 'error',
      text: localizeServerMessage(res.message, language),
    });
  };

  const resolvedSignature =
    headteacherProfile.signatureUrl || schoolInfo.headteacherSignatureUrl || null;

  const handleSignatureFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      setFeedback({
        type: 'error',
        text: pickLang('অনুগ্রহ করে PNG বা JPG ফরম্যাটের স্বাক্ষরের ছবি আপলোড করুন।', 'Please upload a PNG or JPG signature image.'),
      });
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setFeedback({
        type: 'error',
        text: pickLang('স্বাক্ষরের ছবির আকার ২.৫ মেগাবাইটের কম হতে হবে।', 'Signature image must be smaller than 2.5 MB.'),
      });
      return;
    }
    setIsSigUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl.startsWith('data:image/')) {
        setIsSigUploading(false);
        return;
      }
      const res = await uploadHeadteacherSignature(dataUrl);
      setIsSigUploading(false);
      setFeedback({
        type: res.success ? 'success' : 'error',
        text: localizeServerMessage(res.message, language),
      });
    };
    reader.onerror = () => {
      setIsSigUploading(false);
      setFeedback({
        type: 'error',
        text: pickLang('ফাইলটি পড়া যায়নি।', 'Failed to read signature file.'),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteSignature = async () => {
    setIsSigUploading(true);
    const res = await deleteHeadteacherSignature();
    setIsSigUploading(false);
    setConfirmRemoveSig(false);
    setFeedback({
      type: res.success ? 'success' : 'error',
      text: localizeServerMessage(res.message, language),
    });
  };

  const handleAdminApprove = async () => {
    if (!pendingHtSubmission) return;
    setIsSubmitting(true);
    const res = await approveProfileSubmission(pendingHtSubmission.id);
    setIsSubmitting(false);
    setFeedback({
      type: res.success ? 'success' : 'error',
      text: localizeServerMessage(res.message, language),
    });
  };

  const handleAdminReject = async () => {
    if (!pendingHtSubmission) return;
    setIsSubmitting(true);
    const res = await rejectProfileSubmission(pendingHtSubmission.id, 'Rejected');
    setIsSubmitting(false);
    setShowConfirmRejectModal(false);
    setFeedback({
      type: res.success ? 'success' : 'error',
      text: localizeServerMessage(res.message, language),
    });
  };

  const displayName = pickLang(headteacherProfile.nameBangla, headteacherProfile.nameEnglish);
  const displayDesignation = pickLang(
    headteacherProfile.designationBangla,
    headteacherProfile.designationEnglish
  );
  const displayInstitution = pickLang(
    headteacherProfile.institutionBangla,
    headteacherProfile.institutionEnglish
  );

  return (
    <section
      data-testid="headteacher-profile-card"
      className="bg-white rounded-2xl border border-emerald-200 shadow-xs p-4 sm:p-5 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-4 min-w-0">
          {/* Circular Headteacher Avatar — Clean default User icon when no photo uploaded */}
          <div className="relative flex-shrink-0">
            <div
              data-testid="headteacher-avatar-frame"
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-emerald-700 bg-emerald-50 flex items-center justify-center overflow-hidden shadow-xs"
            >
              {resolvedPhoto ? (
                <img
                  src={resolvedPhoto}
                  alt={displayName}
                  data-testid="headteacher-avatar-img"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User
                  data-testid="headteacher-default-icon"
                  className="w-9 h-9 text-emerald-700"
                />
              )}
            </div>
            {canUploadPhoto && (
              <button
                type="button"
                data-testid="headteacher-photo-edit-badge"
                onClick={() => setIsCropModalOpen(true)}
                title={pickLang('ছবি আপলোড ও ক্রপ করুন', 'Upload & Crop Photo')}
                className="absolute -bottom-0.5 -right-0.5 p-1.5 bg-amber-400 hover:bg-amber-500 text-slate-950 rounded-full border-2 border-white shadow-sm cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-900 text-amber-300">
                {displayDesignation}
              </span>
              {pendingHtSubmission && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {pickLang('অ্যাডমিন অনুমোদন অপেক্ষমাণ', 'Pending Admin Approval')}
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 mt-1 truncate">
              {displayName}
            </h2>
            <p className="text-xs text-slate-600 truncate">
              {language === 'bn' ? headteacherProfile.nameEnglish : headteacherProfile.nameBangla}
            </p>
            <p className="text-[11px] text-emerald-800 font-semibold mt-0.5 truncate">
              {displayInstitution}
            </p>
          </div>
        </div>

        {/* Actions */}
        {(canUploadPhoto || canEditProfileInfo) && (
          <div className="flex items-center gap-2 flex-wrap">
            {canUploadPhoto && (
              <button
                type="button"
                data-testid="headteacher-upload-photo-btn"
                onClick={() => setIsCropModalOpen(true)}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  {resolvedPhoto
                    ? pickLang('ছবি পরিবর্তন ও ক্রপ', 'Change & Crop Photo')
                    : pickLang('ছবি আপলোড ও ক্রপ', 'Upload & Crop Photo')}
                </span>
              </button>
            )}

            {canUploadPhoto && resolvedPhoto && !confirmRemovePhoto && (
              <button
                type="button"
                data-testid="headteacher-remove-photo-btn"
                onClick={() => setConfirmRemovePhoto(true)}
                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{pickLang('ছবি সরান', 'Remove Photo')}</span>
              </button>
            )}

            {confirmRemovePhoto && (
              <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-xl text-[11px]">
                <span className="font-bold text-rose-900">{pickLang('নিশ্চিত?', 'Remove?')}</span>
                <button
                  type="button"
                  data-testid="headteacher-confirm-remove-photo"
                  onClick={handleDeletePhoto}
                  className="px-2 py-0.5 bg-rose-700 text-white rounded font-bold cursor-pointer"
                >
                  {pickLang('হ্যাঁ', 'Yes')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRemovePhoto(false)}
                  className="px-2 py-0.5 bg-white border border-slate-300 text-slate-700 rounded font-bold cursor-pointer"
                >
                  {pickLang('না', 'No')}
                </button>
              </div>
            )}

            {canEditProfileInfo && (
              <button
                type="button"
                data-testid="headteacher-edit-info-btn"
                onClick={openEditModal}
                className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-amber-300" />
                <span>{pickLang('তথ্য সম্পাদনা', 'Edit Profile')}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Inline Feedback */}
      {feedback && (
        <div
          className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <span className="flex items-center gap-1.5">
            {feedback.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Details Grid */}
      {!compact && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2">
            <Phone className="w-4 h-4 text-emerald-700 mt-0.5 flex-shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] text-slate-500 block font-semibold">
                {pickLang('দাপ্তরিক মোবাইল', 'Official Mobile')}
              </span>
              <span className="font-mono font-bold text-slate-900">
                {localizeDigits(headteacherProfile.mobile, language)}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2">
            <Mail className="w-4 h-4 text-emerald-700 mt-0.5 flex-shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] text-slate-500 block font-semibold">
                {pickLang('ইমেইল ঠিকানা', 'Email Address')}
              </span>
              <span className="font-semibold text-slate-900 truncate block">
                {headteacherProfile.email}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2">
            <CalendarDays className="w-4 h-4 text-emerald-700 mt-0.5 flex-shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] text-slate-500 block font-semibold">
                {pickLang('যোগদানের তারিখ', 'Joining Date')}
              </span>
              <span className="font-mono font-bold text-slate-900">
                {formatDateLoc(headteacherProfile.joiningDate)}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2">
            <GraduationCap className="w-4 h-4 text-emerald-700 mt-0.5 flex-shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] text-slate-500 block font-semibold">
                {pickLang('শিক্ষাগত যোগ্যতা', 'Qualification')}
              </span>
              <span className="font-semibold text-slate-900 truncate block" data-testid="ht-profile-qualification">
                {headteacherProfile.qualification?.trim() || pickLang('উল্লেখ করা হয়নি', 'Not specified')}
              </span>
            </div>
          </div>
        </div>
      )}

      {!compact && headteacherProfile.bio && (
        <div className="p-3 bg-emerald-50/40 border border-emerald-100 rounded-xl text-xs text-slate-700 leading-relaxed flex items-start gap-2">
          <Building2 className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
          <p>{headteacherProfile.bio}</p>
        </div>
      )}

      {/* Headteacher Digital Signature Management */}
      {!compact && canUploadPhoto && (
        <div
          data-testid="headteacher-digital-signature-panel"
          className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <PenTool className="w-4 h-4 text-emerald-700" />
              <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                {pickLang('প্রধান শিক্ষকের ডিজিটাল স্বাক্ষর (Headteacher Digital Signature)', 'Head Teacher Digital Signature')}
              </h3>
            </div>
            <p className="text-[11px] text-slate-600 max-w-xl">
              {pickLang(
                'সকল প্রবেশপত্র, নম্বরপত্র, সার্টিফিকেট, মানি রসিদ ও প্রাতিষ্ঠানিক ডকুমেন্টের স্বাক্ষরের লাইনের উপরে এই স্বাক্ষরটি স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে। স্বচ্ছ PNG ছবি উত্তম।',
                'Automatically renders above the signature line on all Admit Cards, Marksheets, Certificates, Fee Receipts, QR Cards, and Notices. Transparent PNG recommended.'
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label className="min-h-[40px] px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {isSigUploading
                    ? pickLang('আপলোড হচ্ছে...', 'Uploading...')
                    : resolvedSignature
                    ? pickLang('নতুন স্বাক্ষর আপলোড করুন', 'Replace Signature')
                    : pickLang('স্বাক্ষর আপলোড করুন (PNG/JPG)', 'Upload Signature (PNG/JPG)')}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  disabled={isSigUploading}
                  onChange={handleSignatureFileChange}
                  className="hidden"
                />
              </label>

              {resolvedSignature && !confirmRemoveSig && (
                <button
                  type="button"
                  onClick={() => setConfirmRemoveSig(true)}
                  className="min-h-[40px] px-3 py-2 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{pickLang('স্বাক্ষর মুছুন', 'Remove')}</span>
                </button>
              )}

              {confirmRemoveSig && (
                <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-xl text-xs">
                  <span className="font-bold text-rose-900">{pickLang('মুছবেন?', 'Delete?')}</span>
                  <button
                    type="button"
                    onClick={handleDeleteSignature}
                    className="px-2.5 py-1 bg-rose-700 text-white rounded-lg font-bold cursor-pointer"
                  >
                    {pickLang('হ্যাঁ', 'Yes')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveSig(false)}
                    className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 rounded-lg font-bold cursor-pointer"
                  >
                    {pickLang('না', 'No')}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-col items-center justify-center shrink-0">
            <span className="text-[10px] font-semibold text-slate-400 mb-1">
              {pickLang('ডকুমেন্ট প্রিভিউ', 'Document Preview')}
            </span>
            <HeadteacherSignatureBlock
              compact
              signatureUrl={resolvedSignature}
              headteacherName={displayName}
              designation={pickLang('প্রধান শিক্ষক', 'Headteacher')}
            />
          </div>
        </div>
      )}

      {/* Pending Change Banner (Visible to Headteacher & Admin — ONLY Admin sees Approve/Reject) */}
      {pendingHtSubmission && (
        <div
          data-testid="headteacher-pending-approval-box"
          className="p-3.5 rounded-xl border border-amber-300 bg-amber-50/70 space-y-2.5 text-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-amber-950">
              <ShieldCheck className="w-4 h-4 text-amber-700 flex-shrink-0" />
              <span>
                {isAdmin
                  ? pickLang(
                      'প্রধান শিক্ষকের প্রোফাইল পরিবর্তনের আবেদন — আপনার অনুমোদন প্রয়োজন',
                      'Headteacher Profile Update Request — Admin Review Required'
                    )
                  : pickLang(
                      'আপনার প্রোফাইল পরিবর্তনের আবেদন অ্যাডমিন (০১৭৯২৯৯৭৭২৬)-এর অনুমোদনের অপেক্ষায় আছে',
                      'Your profile update request is pending Admin (01792997726) approval'
                    )}
              </span>
            </div>
            <span className="text-[11px] font-mono text-amber-800">
              {formatDateLoc(pendingHtSubmission.submittedAt.slice(0, 10))}
            </span>
          </div>

          <div className="bg-white rounded-lg border border-amber-200 overflow-hidden">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-amber-100/60 text-amber-950 font-bold">
                <tr>
                  <th className="p-2">{pickLang('ফিল্ড', 'Field')}</th>
                  <th className="p-2">{pickLang('বর্তমান তথ্য', 'Current')}</th>
                  <th className="p-2">{pickLang('প্রস্তাবিত নতুন তথ্য', 'Proposed')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100">
                {pendingHtSubmission.changedFields.map((field) => (
                  <tr key={field}>
                    <td className="p-2 font-bold text-slate-700">{field}</td>
                    <td className="p-2 text-slate-500 line-through">
                      {String(pendingHtSubmission.originalData?.[field] ?? '—')}
                    </td>
                    <td className="p-2 font-bold text-emerald-900">
                      {String(pendingHtSubmission.proposedData?.[field] ?? '—')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ONLY Admin (01792997726) can approve or reject Headteacher profile edits */}
          {isAdmin && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowConfirmRejectModal(true)}
                  data-testid="admin-reject-ht-profile-btn"
                  className="px-3.5 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>{pickLang('বাতিল করুন', 'Reject')}</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  data-testid="admin-approve-ht-profile-btn"
                  onClick={handleAdminApprove}
                  className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center gap-1 shadow-xs cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 text-amber-300" />
                  <span>{pickLang('অনুমোদন ও প্রকাশ করুন', 'Approve & Publish')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {rejectedHtSubmission && (currentRole === 'headteacher' || currentRole === 'admin') && (
        <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-900 flex items-center justify-between gap-2">
          <div>
            <strong>{pickLang('সর্বশেষ প্রোফাইল পরিবর্তনের আবেদন বাতিল হয়েছে:', 'Latest Profile Edit Rejected:')}</strong>{' '}
            <span>{rejectedHtSubmission.rejectionReason}</span>
          </div>
        </div>
      )}

      {/* Profile Info Edit Modal */}
      {isEditingInfo && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900">
                {pickLang('প্রধান শিক্ষক প্রোফাইল তথ্য সম্পাদনা', 'Edit Headteacher Profile')}
              </h3>
              <button
                type="button"
                onClick={() => setIsEditingInfo(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!isAdmin && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-950 font-semibold">
                {pickLang(
                  'নিরাপত্তা নীতি: প্রোফাইল তথ্য পরিবর্তন জমা দেওয়ার পর অ্যাডমিন (০১৭৯২৯৯৭৭২৬) অনুমোদন না দেওয়া পর্যন্ত পূর্বের অনুমোদিত তথ্য অপরিবর্তিত থাকবে।',
                  'Security Policy: Changes remain pending until approved by Admin (01792997726). Current approved profile stays active.'
                )}
              </div>
            )}

            <form onSubmit={handleSubmitProfileUpdate} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {pickLang('নাম (বাংলা) *', 'Name (Bangla) *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.nameBangla}
                    onChange={(e) => setEditForm((f) => ({ ...f, nameBangla: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {pickLang('নাম (ইংরেজি) *', 'Name (English) *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.nameEnglish}
                    onChange={(e) => setEditForm((f) => ({ ...f, nameEnglish: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {pickLang('ইমেইল ঠিকানা', 'Email Address')}
                  </label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {pickLang('যোগদানের তারিখ', 'Joining Date')}
                  </label>
                  <input
                    type="date"
                    value={editForm.joiningDate}
                    onChange={(e) => setEditForm((f) => ({ ...f, joiningDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {pickLang('শিক্ষাগত যোগ্যতা', 'Academic Qualification')}
                </label>
                <input
                  type="text"
                  value={editForm.qualification}
                  onChange={(e) => setEditForm((f) => ({ ...f, qualification: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {pickLang('সংক্ষিপ্ত পরিচিতি / বায়ো', 'Short Bio / Remarks')}
                </label>
                <textarea
                  rows={2}
                  value={editForm.bio}
                  onChange={(e) => setEditForm((f) => ({ ...f, bio: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditingInfo(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-bold text-slate-700"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  data-testid="submit-ht-profile-edit-btn"
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  {isAdmin
                    ? pickLang('সংরক্ষণ করুন', 'Save Changes')
                    : pickLang('অ্যাডমিন অনুমোদনের জন্য জমা দিন', 'Submit for Admin Approval')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Crop Modal for Headteacher Photo */}
      <ImageCropModal
        isOpen={isCropModalOpen}
        initialImageSrc={resolvedPhoto}
        title={pickLang('প্রধান শিক্ষকের ছবি আপলোড ও ক্রপ', 'Headteacher Photo Upload & Crop')}
        aspectRatio={1}
        outputSize={512}
        circularPreview
        onClose={() => setIsCropModalOpen(false)}
        onSaveCrop={handleSaveCroppedPhoto}
      />
      <ConfirmRejectModal
        isOpen={showConfirmRejectModal}
        itemLabel={displayName}
        isSubmitting={isSubmitting}
        onCancel={() => {
          if (!isSubmitting) setShowConfirmRejectModal(false);
        }}
        onConfirm={handleAdminReject}
      />
    </section>
  );
};
