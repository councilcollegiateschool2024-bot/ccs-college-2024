import React, { useState, useRef } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { OfficialLogo } from '../OfficialLogo';
import { processImageFileToDataUrl } from '../../utils/imageUpload';
import {
  Image as ImageIcon,
  Upload,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  ShieldCheck,
  Lock,
  RefreshCw,
} from 'lucide-react';

export const SchoolLogoSettingsPanel: React.FC = () => {
  const {
    customLogoUrl,
    uploadSchoolLogo,
    resetSchoolLogo,
    currentRole,
    isAuthenticated,
    language,
    schoolInfo,
    pickLang,
  } = useSchool();

  const isHeadteacher = isAuthenticated && (currentRole === 'headteacher' || currentRole === 'admin');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const isCustomActive =
    Boolean(customLogoUrl) && customLogoUrl !== '/assets/images/ccs_official_logo.jpg';

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedback(null);

    try {
      const processedUrl = await processImageFileToDataUrl(file, {
        maxDimension: 800,
        maxFileSizeMB: 8,
        preserveTransparency: true,
        quality: 0.9,
      });
      setPendingPreviewUrl(processedUrl);
      setSelectedFileName(file.name);
    } catch (err: any) {
      setFeedback({
        text: err?.message || pickLang('ছবি প্রসেস করা যায়নি।', 'Could not process image file.'),
        isError: true,
      });
    }
  };

  const handleSaveLogo = async () => {
    if (!pendingPreviewUrl || !isHeadteacher) return;
    setIsSaving(true);
    setFeedback(null);
    const res = await uploadSchoolLogo(pendingPreviewUrl);
    setIsSaving(false);

    if (res.success) {
      setPendingPreviewUrl(null);
      setSelectedFileName('');
      setFeedback({
        text: pickLang(
          'অফিসিয়াল স্কুল লোগো সফলভাবে সংরক্ষিত ও সম্পূর্ণ অ্যাপে আপডেট হয়েছে।',
          'Official school logo saved and updated across the entire app.'
        ),
        isError: false,
      });
    } else {
      setFeedback({
        text: res.message,
        isError: true,
      });
    }
  };

  const handleResetDefault = async () => {
    if (!isHeadteacher) return;
    setIsSaving(true);
    setFeedback(null);
    const res = await resetSchoolLogo();
    setIsSaving(false);

    if (res.success) {
      setPendingPreviewUrl(null);
      setSelectedFileName('');
      setFeedback({
        text: pickLang(
          'অফিসিয়াল ডিফল্ট স্কুল লোগো সফলভাবে পুনরুদ্ধার করা হয়েছে।',
          'Official default school logo restored successfully.'
        ),
        isError: false,
      });
    } else {
      setFeedback({
        text: res.message,
        isError: true,
      });
    }
  };

  const activePreviewSrc =
    pendingPreviewUrl || customLogoUrl || '/assets/images/ccs_official_logo.jpg';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {pickLang('প্রতিষ্ঠানের লোগো সেটিংস', 'School Logo Settings')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {pickLang(
                'সম্পূর্ণ বৃত্তাকার ফ্রেমে প্রতিষ্ঠানের অফিসিয়াল লোগো প্রিভিউ, আপলোড ও পরিবর্তন',
                'Preview, upload, and replace the official circular school logo across header, dashboard, login, and profile'
              )}
            </p>
          </div>
        </div>

        <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 inline-flex items-center gap-1.5 self-start sm:self-auto">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
          <span>{pickLang('শুধুমাত্র প্রধান শিক্ষক', 'Headteacher Only')}</span>
        </span>
      </div>

      {!isHeadteacher && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-amber-700 flex-shrink-0" />
          <span>
            {pickLang(
              'নিরাপত্তা নীতিমালা অনুযায়ী শুধুমাত্র প্রধান শিক্ষক (Headteacher) প্রতিষ্ঠানের লোগো আপলোড বা পরিবর্তন করতে পারেন।',
              'Access restricted: only an authenticated Headteacher/Admin can upload, replace, or reset the school logo.'
            )}
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
            feedback.isError
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.isError ? (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs opacity-70 hover:opacity-100 px-1"
            aria-label={pickLang('বন্ধ করুন', 'Close')}
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Live Circular Preview Card */}
        <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">
              {pendingPreviewUrl
                ? pickLang('নতুন লোগো প্রিভিউ (সংরক্ষণের পূর্বে)', 'New Logo Preview (Unsaved)')
                : pickLang('বর্তমান সক্রিয় বৃত্তাকার লোগো', 'Current Active Circular Logo')}
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              {isCustomActive || pendingPreviewUrl
                ? pickLang('কাস্টম আপলোড', 'Custom Logo')
                : pickLang('অফিসিয়াল ডিফল্ট', 'Official Default')}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 py-2">
            <div
              style={{ width: 112, height: 112, borderRadius: '50%' }}
              className="rounded-full bg-white border-2 border-emerald-700/80 shadow-sm overflow-hidden flex items-center justify-center p-[4%] flex-shrink-0"
            >
              <img
                src={activePreviewSrc}
                alt={language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
                style={{ objectFit: 'contain', borderRadius: '50%' }}
                className="w-full h-full object-contain block"
              />
            </div>

            <div className="space-y-2.5 text-center sm:text-left min-w-0">
              <div>
                <div className="text-xs font-bold text-slate-900">
                  {language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  {pickLang(
                    'বৃত্তাকার ফ্রেমে (border-radius: 50%, object-fit: contain) সম্পূর্ণ লোগোটি কাটা বা বিকৃত না হয়ে প্রদর্শিত হচ্ছে।',
                    'Full logo rendered inside a 50% circular frame with object-fit: contain and zero cropping or distortion.'
                  )}
                </div>
              </div>

              {/* Header Mini Preview */}
              <div className="inline-flex items-center gap-2.5 px-3 py-1.5 bg-emerald-900 text-white rounded-xl shadow-xs">
                <OfficialLogo size={32} customSrc={activePreviewSrc} />
                <span className="text-[11px] font-bold truncate max-w-[180px]">
                  {pickLang('হেডার প্রিভিউ', 'Header Preview')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Upload / Replace / Reset Controls (Headteacher Only) */}
        <div className="space-y-4">
          {isHeadteacher ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png, image/jpeg, image/jpg, image/webp"
                onChange={handleFileSelected}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSaving}
                className="w-full border-2 border-dashed border-emerald-700/60 hover:border-emerald-700 bg-emerald-50/40 hover:bg-emerald-50/80 p-6 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors text-center"
              >
                <Upload className="w-7 h-7 text-emerald-800 mb-2" />
                <span className="font-bold text-slate-900 text-sm">
                  {pendingPreviewUrl || isCustomActive
                    ? pickLang('নতুন লোগো নির্বাচন / পরিবর্তন করুন', 'Select or Replace School Logo')
                    : pickLang('নতুন স্কুল লোগো আপলোড করুন', 'Upload New School Logo')}
                </span>
                <span className="text-[11px] text-slate-500 mt-1">
                  {pickLang('PNG, JPG অথবা WEBP ফরম্যাট (স্বয়ংক্রিয় বৃত্তাকার ফ্রেম)', 'PNG, JPG, or WEBP format (fits full circular frame cleanly)')}
                </span>
                {selectedFileName && (
                  <span className="mt-2.5 text-xs font-mono font-bold text-emerald-900 bg-white px-2.5 py-1 rounded-md border border-emerald-300 max-w-full truncate">
                    {selectedFileName}
                  </span>
                )}
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                {pendingPreviewUrl && (
                  <>
                    <button
                      type="button"
                      onClick={handleSaveLogo}
                      disabled={isSaving}
                      className="px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      {isSaving ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-amber-300" />
                      )}
                      <span>{pickLang('লোগো সংরক্ষণ ও প্রয়োগ করুন', 'Save & Apply Logo')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPendingPreviewUrl(null);
                        setSelectedFileName('');
                      }}
                      disabled={isSaving}
                      className="px-3.5 py-2.5 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                    >
                      {pickLang('বাতিল', 'Cancel')}
                    </button>
                  </>
                )}

                {isCustomActive && (
                  <button
                    type="button"
                    onClick={handleResetDefault}
                    disabled={isSaving}
                    className="px-3.5 py-2.5 bg-slate-100 hover:bg-rose-50 hover:text-rose-800 hover:border-rose-200 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{pickLang('অফিসিয়াল ডিফল্ট লোগোতে ফিরুন', 'Reset to Official Logo')}</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 space-y-1">
              <div className="font-bold text-slate-800">
                {pickLang('অফিসিয়াল লোগো তথ্য', 'Official Logo Status')}
              </div>
              <p>
                {pickLang(
                  'বর্তমান অফিসিয়াল লোগোটি সম্পূর্ণ অ্যাপ্লিকেশন (হেডার, ড্যাশবোর্ড, লগইন ও প্রোফাইল) জুড়ে প্রদর্শিত হচ্ছে।',
                  'The active official circular logo is displayed consistently across Header, Dashboard, Login, and School Profile.'
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
