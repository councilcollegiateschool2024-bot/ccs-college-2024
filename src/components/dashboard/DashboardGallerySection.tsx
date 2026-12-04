import React, { useState, useRef, useEffect } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { DashboardImageSlot, Notice } from '../../types';
import { processImageFileToDataUrl } from '../../utils/imageUpload';
import { localizeDigits } from '../../utils/dateUtils';
import {
  Images,
  Upload,
  Trash2,
  Maximize2,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  Clock,
  ArrowRight,
  Edit3,
} from 'lucide-react';

interface DashboardGallerySectionProps {
  readOnly?: boolean;
  showRecentNoticeSlot?: boolean;
  onOpenNotice?: (noticeId: string) => void;
  onOpenNoticesPage?: () => void;
}

export const DashboardGallerySection: React.FC<DashboardGallerySectionProps> = ({
  readOnly = false,
  showRecentNoticeSlot = true,
  onOpenNotice,
  onOpenNoticesPage,
}) => {
  const {
    dashboardImages,
    uploadDashboardImage,
    removeDashboardImage,
    authorizedNotices,
    isNoticeRead,
    currentRole,
    isAuthenticated,
    language,
    pickLang,
    formatNumLoc,
    formatDateLoc,
  } = useSchool();

  const canManage = !readOnly && isAuthenticated && (currentRole === 'headteacher' || currentRole === 'admin');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetSlot, setTargetSlot] = useState<0 | 1 | 2>(0);
  const [busySlot, setBusySlot] = useState<0 | 1 | 2 | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [lightboxItem, setLightboxItem] = useState<DashboardImageSlot | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const [noticeSlideIndex, setNoticeSlideIndex] = useState(0);
  const [isNoticeHovered, setIsNoticeHovered] = useState(false);

  // Caption edit / upload confirmation state
  const [pendingUpload, setPendingUpload] = useState<{
    slot: 0 | 1 | 2;
    imageData: string;
    captionBn: string;
    captionEn: string;
  } | null>(null);

  const normalizedSlots: Array<DashboardImageSlot | null> = [0, 1, 2].map(
    (idx) => dashboardImages?.[idx] || null
  );
  const uploadedItems = normalizedSlots.filter((item): item is DashboardImageSlot =>
    Boolean(item?.imageData)
  );

  const sliderNotices: Notice[] = showRecentNoticeSlot ? authorizedNotices.slice(0, 3) : [];
  const hasNoticeSlider = showRecentNoticeSlot && sliderNotices.length > 0;
  const latestNotice: Notice | null = sliderNotices[0] || null;

  // 2-Second Automatic Notice Slider (when approved notices exist)
  useEffect(() => {
    if (!hasNoticeSlider || sliderNotices.length <= 1 || isNoticeHovered || lightboxItem || pendingUpload) {
      return;
    }
    const timer = window.setInterval(() => {
      setNoticeSlideIndex((prev) => (prev + 1) % sliderNotices.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [hasNoticeSlider, sliderNotices.length, isNoticeHovered, lightboxItem, pendingUpload]);

  useEffect(() => {
    if (sliderNotices.length === 0) {
      setNoticeSlideIndex(0);
    } else if (noticeSlideIndex >= sliderNotices.length) {
      setNoticeSlideIndex(0);
    }
  }, [sliderNotices.length, noticeSlideIndex]);

  // 2-Second Automatic Image Slider (fallback when 0 approved notices exist)
  useEffect(() => {
    if (!showRecentNoticeSlot || hasNoticeSlider) return;
    if (uploadedItems.length <= 1 || lightboxItem || pendingUpload) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % uploadedItems.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [uploadedItems.length, lightboxItem, pendingUpload, showRecentNoticeSlot, hasNoticeSlider]);

  useEffect(() => {
    if (uploadedItems.length > 0 && slideIndex >= uploadedItems.length) {
      setSlideIndex(0);
    }
  }, [uploadedItems.length, slideIndex]);

  // If neither photos nor recent notice exist and user is not Headteacher/Admin, hide section
  if (!canManage && uploadedItems.length === 0 && !latestNotice) {
    return null;
  }

  const triggerSlotPicker = (slot: 0 | 1 | 2) => {
    setTargetSlot(slot);
    setFeedback(null);
    fileInputRef.current?.click();
  };

  const openCaptionEditor = (slot: 0 | 1 | 2) => {
    const existing = normalizedSlots[slot];
    if (!existing?.imageData) {
      triggerSlotPicker(slot);
      return;
    }
    setPendingUpload({
      slot,
      imageData: existing.imageData,
      captionBn: existing.captionBn || '',
      captionEn: existing.captionEn || '',
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFeedback(null);
    setBusySlot(targetSlot);
    try {
      const dataUrl = await processImageFileToDataUrl(file, {
        maxDimension: 1400,
        maxFileSizeMB: 10,
        quality: 0.86,
      });
      const existing = normalizedSlots[targetSlot];
      setPendingUpload({
        slot: targetSlot,
        imageData: dataUrl,
        captionBn: existing?.captionBn || '',
        captionEn: existing?.captionEn || '',
      });
    } catch (err: any) {
      setFeedback({
        text: err?.message || pickLang('ছবিটি আপলোড করা যায়নি।', 'Failed to load image file.'),
        isError: true,
      });
    } finally {
      setBusySlot(null);
    }
  };

  const confirmUpload = async () => {
    if (!pendingUpload) return;
    const { slot, imageData, captionBn, captionEn } = pendingUpload;
    setBusySlot(slot);
    setFeedback(null);
    const res = await uploadDashboardImage(
      slot,
      imageData,
      captionBn.trim() || undefined,
      captionEn.trim() || undefined
    );
    setBusySlot(null);
    if (res.success) {
      setPendingUpload(null);
      setFeedback({
        text: res.message || pickLang('ড্যাশবোর্ড ছবি সফলভাবে সংরক্ষিত হয়েছে।', 'Dashboard image saved successfully.'),
        isError: false,
      });
    } else {
      setFeedback({ text: res.message, isError: true });
    }
  };

  const handleRemove = async (slot: 0 | 1 | 2) => {
    setBusySlot(slot);
    setFeedback(null);
    const res = await removeDashboardImage(slot);
    setBusySlot(null);
    setFeedback({
      text: res.message,
      isError: !res.success,
    });
  };

  const getCaption = (item: DashboardImageSlot | null) => {
    if (!item) return '';
    if (language === 'bn') return item.captionBn || item.captionEn || '';
    return item.captionEn || item.captionBn || '';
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

  const getSlideImageForDisplaySlot = (slotOffset: number): DashboardImageSlot | null => {
    if (uploadedItems.length === 0) return null;
    if (uploadedItems.length === 1) return slotOffset === 0 ? uploadedItems[0] : null;
    return uploadedItems[(slideIndex + slotOffset) % uploadedItems.length] || null;
  };

  const renderPhotoDisplayCard = (
    item: DashboardImageSlot | null,
    slotIndex: 0 | 1 | 2,
    testId: string,
    showSliderArrows = false
  ) => {
    const caption = getCaption(item);
    const isBusy = busySlot === slotIndex;

    return (
      <div
        key={testId}
        data-testid={testId}
        className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden flex flex-col justify-between group h-full"
      >
        {item ? (
          <>
            <div
              onClick={() => setLightboxItem(item)}
              className="relative aspect-[4/3] bg-slate-900/5 overflow-hidden cursor-pointer flex items-center justify-center"
            >
              <img
                key={`${testId}-${item.slot}-${item.updatedAt || ''}`}
                src={item.imageData}
                alt={caption || `Campus Gallery ${item.slot + 1}`}
                className="w-full h-full object-contain transition-opacity duration-500"
              />
              <span className="absolute top-2 left-2 bg-slate-900/70 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                {pickLang(`ছবি ${formatNumLoc(item.slot + 1)}`, `Photo ${item.slot + 1}`)}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxItem(item);
                }}
                title={pickLang('বড় করে দেখুন', 'View full image')}
                className="absolute top-2 right-2 p-1.5 bg-slate-900/70 hover:bg-slate-900 text-white rounded-lg opacity-85 group-hover:opacity-100 transition cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>

              {showSliderArrows && uploadedItems.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSlideIndex((prev) => (prev - 1 + uploadedItems.length) % uploadedItems.length);
                    }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 bg-black/50 hover:bg-black/75 text-white rounded-full cursor-pointer"
                    aria-label={pickLang('পূর্ববর্তী ছবি', 'Previous photo')}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSlideIndex((prev) => (prev + 1) % uploadedItems.length);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-black/50 hover:bg-black/75 text-white rounded-full cursor-pointer"
                    aria-label={pickLang('পরবর্তী ছবি', 'Next photo')}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {caption && (
              <div className="px-3 py-2 bg-white border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-800 line-clamp-1">{caption}</p>
              </div>
            )}
          </>
        ) : canManage ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => triggerSlotPicker(slotIndex)}
            className="aspect-[4/3] w-full flex flex-col items-center justify-center gap-2 p-4 text-slate-500 hover:text-emerald-800 hover:bg-emerald-50/60 border-2 border-dashed border-slate-300 hover:border-emerald-400 rounded-xl transition cursor-pointer"
          >
            {isBusy ? (
              <RefreshCw className="w-7 h-7 animate-spin text-emerald-700" />
            ) : (
              <Camera className="w-7 h-7 text-slate-400 group-hover:text-emerald-700" />
            )}
            <span className="text-xs font-bold">
              {pickLang(`ছবি ${formatNumLoc(slotIndex + 1)} যোগ করুন`, `Add Photo ${slotIndex + 1}`)}
            </span>
            <span className="text-[10px] text-slate-400">
              {pickLang('PNG, JPG বা WEBP আপলোড', 'Upload PNG, JPG or WEBP')}
            </span>
          </button>
        ) : (
          <div className="aspect-[4/3] w-full flex flex-col items-center justify-center gap-2 p-4 text-slate-400 bg-slate-50">
            <Images className="w-7 h-7 text-slate-300" />
            <span className="text-xs font-semibold text-slate-500">
              {pickLang('ক্যাম্পাস ছবি স্লট', 'Campus Photo Slot')}
            </span>
          </div>
        )}
      </div>
    );
  };

  const renderRecentNoticeCard = (notice: Notice, testId: string) => {
    const unread = !isNoticeRead(notice.id);
    const { datePart, timePart } = formatNoticeDateTime(notice);
    const title = language === 'bn' ? notice.titleBangla || notice.titleEnglish : notice.titleEnglish || notice.titleBangla;
    const content =
      language === 'bn' ? notice.contentBangla || notice.contentEnglish : notice.contentEnglish || notice.contentBangla;

    return (
      <div
        data-testid={testId}
        onClick={() => (onOpenNotice ? onOpenNotice(notice.id) : onOpenNoticesPage?.())}
        className="aspect-[4/3] w-full rounded-xl border border-amber-300 bg-gradient-to-br from-amber-50/90 via-white to-emerald-50/70 p-4 flex flex-col justify-between shadow-xs hover:border-emerald-600 hover:shadow-md transition-all cursor-pointer group overflow-hidden"
      >
        <div className="space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 bg-emerald-900 text-amber-300 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">
              <Megaphone className="w-3 h-3" />
              {pickLang('সর্বশেষ নোটিশ', 'Recent Notice')}
            </span>
            <div className="flex items-center gap-1">
              {unread && (
                <span className="bg-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                  {pickLang('নতুন', 'New')}
                </span>
              )}
              {notice.isUrgent && (
                <span className="bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {pickLang('জরুরি', 'Urgent')}
                </span>
              )}
            </div>
          </div>

          <h3 className="text-sm font-black text-slate-900 group-hover:text-emerald-900 line-clamp-2 leading-snug">
            {title}
          </h3>
          <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
            {content}
          </p>
        </div>

        <div className="pt-2.5 border-t border-amber-200/70 flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 font-mono text-slate-600 truncate">
            <Clock className="w-3 h-3 text-emerald-700 flex-shrink-0" />
            <span className="truncate">
              {datePart}
              {timePart ? ` • ${timePart}` : ''}
            </span>
          </span>
          <span className="font-bold text-emerald-800 group-hover:text-emerald-950 inline-flex items-center gap-1 flex-shrink-0">
            <span>{pickLang('বিস্তারিত', 'Read Notice')}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </span>
        </div>
      </div>
    );
  };

  return (
    <section
      data-testid="dashboard-gallery-section"
      className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800">
            {hasNoticeSlider ? <Megaphone className="w-5 h-5" /> : <Images className="w-5 h-5" />}
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              {showRecentNoticeSlot
                ? hasNoticeSlider
                  ? pickLang('স্বয়ংক্রিয় নোটিশ স্লাইডার ও ক্যাম্পাস বোর্ড', 'Latest Official Notices & Showcase')
                  : pickLang('ক্যাম্পাস ছবি স্লাইডার (৩টি স্লট)', 'Campus Photo Showcase (3 Slots)')
                : pickLang('ড্যাশবোর্ড ছবি ব্যবস্থাপনা (৩টি স্লট)', 'Dashboard Image Management (3 Slots)')}
            </h2>
            <p className="text-[11px] text-slate-500">
              {showRecentNoticeSlot
                ? hasNoticeSlider
                  ? pickLang(
                      `অনুমোদিত সর্বশেষ ${formatNumLoc(sliderNotices.length)}টি নোটিশ প্রতি ২ সেকেন্ড পরপর স্বয়ংক্রিয়ভাবে পরিবর্তিত হচ্ছে`,
                      `Latest ${sliderNotices.length} approved notices auto-slide every 2 seconds (newest first)`
                    )
                  : pickLang(
                      'কোনো অনুমোদিত নোটিশ না থাকায় ৩টি স্লটেই ক্যাম্পাসের ছবি প্রদর্শিত হচ্ছে',
                      'Displaying the 3 uploaded campus photos while no approved notice is active'
                    )
                : pickLang(
                    'ড্যাশবোর্ডের ৩টি ছবির স্লট আপলোড, সম্পাদনা বা মুছে ফেলুন',
                    'Upload, replace captions, or delete the 3 featured dashboard images'
                  )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {showRecentNoticeSlot && hasNoticeSlider && onOpenNoticesPage && (
            <button
              type="button"
              onClick={onOpenNoticesPage}
              className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 flex items-center gap-1 cursor-pointer transition"
            >
              <span>{pickLang('সকল নোটিশ আর্কাইভ', 'All Notices Archive')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {showRecentNoticeSlot && !hasNoticeSlider && uploadedItems.length > 1 && (
            <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
              {pickLang('২ সে. অটো স্লাইডার', '2s Auto-Slide')}
            </span>
          )}
          {(!showRecentNoticeSlot || !hasNoticeSlider) && (
            <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
              {pickLang(
                `${formatNumLoc(uploadedItems.length)} / ${formatNumLoc(3)}টি ছবি`,
                `${uploadedItems.length} / 3 Photos`
              )}
            </span>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.isError
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <span className="flex items-center gap-1.5">
            {feedback.isError ? <AlertCircle className="w-4 h-4 flex-shrink-0" /> : <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold opacity-70 hover:opacity-100">
            ✕
          </button>
        </div>
      )}

      {/* SETTINGS MODE: Pure 3-Photo Upload / Edit / Delete Grid */}
      {!showRecentNoticeSlot ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {([0, 1, 2] as const).map((slot) => {
            const item = normalizedSlots[slot];
            const caption = getCaption(item);
            const isBusy = busySlot === slot;
            return (
              <div
                key={`settings-photo-slot-${slot}`}
                className="rounded-xl border border-slate-200 bg-slate-50/60 overflow-hidden flex flex-col justify-between"
              >
                {item ? (
                  <>
                    <div
                      onClick={() => setLightboxItem(item)}
                      className="relative aspect-[4/3] bg-slate-900/5 overflow-hidden cursor-pointer flex items-center justify-center"
                    >
                      <img
                        src={item.imageData}
                        alt={caption || `Slot ${slot + 1}`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="p-3 bg-white border-t border-slate-100 space-y-2">
                      <p className="text-xs font-semibold text-slate-800 line-clamp-1">
                        {caption || pickLang(`ছবি #${formatNumLoc(slot + 1)}`, `Photo #${slot + 1}`)}
                      </p>
                      {canManage && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => triggerSlotPicker(slot)}
                            className="flex-1 py-1.5 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Upload className="w-3 h-3" />
                            <span>{pickLang('পরিবর্তন', 'Replace')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openCaptionEditor(slot)}
                            className="py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                            title={pickLang('ক্যাপশন সম্পাদনা', 'Edit caption')}
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRemove(slot)}
                            className="py-1.5 px-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => triggerSlotPicker(slot)}
                    className="aspect-[4/3] w-full flex flex-col items-center justify-center gap-2 p-4 text-slate-500 hover:text-emerald-800 hover:bg-emerald-50/60 border-2 border-dashed border-slate-300 rounded-xl transition cursor-pointer"
                  >
                    {isBusy ? <RefreshCw className="w-6 h-6 animate-spin text-emerald-700" /> : <Camera className="w-6 h-6 text-slate-400" />}
                    <span className="text-xs font-bold">
                      {pickLang(`ছবি ${formatNumLoc(slot + 1)} যোগ করুন`, `Add Photo ${slot + 1}`)}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : hasNoticeSlider ? (
        <>
          {/* DASHBOARD MODE — AUTOMATIC 3-NOTICE SLIDER (2s interval, newest first) */}
          {(() => {
            const safeIdx = noticeSlideIndex % sliderNotices.length;
            const activeNotice = sliderNotices[safeIdx];
            const unread = !isNoticeRead(activeNotice.id);
            const { datePart, timePart } = formatNoticeDateTime(activeNotice);
            const noticeTitle =
              language === 'bn'
                ? activeNotice.titleBangla || activeNotice.titleEnglish
                : activeNotice.titleEnglish || activeNotice.titleBangla;
            const noticeExcerpt =
              language === 'bn'
                ? activeNotice.contentBangla || activeNotice.contentEnglish
                : activeNotice.contentEnglish || activeNotice.contentBangla;

            return (
              <div
                data-testid="dashboard-notice-auto-slider"
                onMouseEnter={() => setIsNoticeHovered(true)}
                onMouseLeave={() => setIsNoticeHovered(false)}
                className="space-y-3"
              >
                <div
                  data-testid={`notice-slider-card-${activeNotice.id}`}
                  onClick={() => (onOpenNotice ? onOpenNotice(activeNotice.id) : onOpenNoticesPage?.())}
                  className="rounded-2xl border-2 border-emerald-800/20 bg-gradient-to-br from-emerald-50/60 via-white to-amber-50/60 p-4 sm:p-5 hover:border-emerald-700 hover:shadow-md transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 bg-emerald-900 text-amber-300 text-[11px] font-bold px-2.5 py-1 rounded-lg">
                        <Megaphone className="w-3.5 h-3.5" />
                        <span>{pickLang('অফিসিয়াল নোটিশ', 'Official Notice')}</span>
                      </span>
                      {unread && (
                        <span className="bg-amber-400 text-slate-950 text-[11px] font-black px-2 py-0.5 rounded-md">
                          {pickLang('নতুন', 'New')}
                        </span>
                      )}
                      {activeNotice.isUrgent && (
                        <span className="bg-rose-100 text-rose-800 border border-rose-200 text-[11px] font-bold px-2 py-0.5 rounded-md">
                          {pickLang('জরুরি', 'Urgent')}
                        </span>
                      )}
                    </div>

                    <div
                      className="flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span
                        data-testid="notice-slider-counter"
                        className="text-[11px] font-mono font-bold text-slate-600 bg-white border border-slate-200 px-2 py-1 rounded-lg"
                      >
                        {formatNumLoc(safeIdx + 1)} / {formatNumLoc(sliderNotices.length)}
                      </span>
                      {sliderNotices.length > 1 && (
                        <>
                          <button
                            type="button"
                            data-testid="notice-slider-prev"
                            onClick={() =>
                              setNoticeSlideIndex((prev) => (prev - 1 + sliderNotices.length) % sliderNotices.length)
                            }
                            aria-label={pickLang('পূর্ববর্তী নোটিশ', 'Previous notice')}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 cursor-pointer transition"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            data-testid="notice-slider-next"
                            onClick={() => setNoticeSlideIndex((prev) => (prev + 1) % sliderNotices.length)}
                            aria-label={pickLang('পরবর্তী নোটিশ', 'Next notice')}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 cursor-pointer transition"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <h3
                    data-testid="notice-slider-active-title"
                    className="text-base sm:text-lg font-black text-slate-900 group-hover:text-emerald-900 leading-snug mb-1.5"
                  >
                    {noticeTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 sm:line-clamp-3 leading-relaxed">
                    {noticeExcerpt}
                  </p>

                  <div className="pt-3 mt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-mono text-slate-600">
                      <Clock className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0" />
                      <span>
                        {datePart}
                        {timePart ? ` • ${timePart}` : ''}
                      </span>
                    </span>
                    <span className="font-bold text-emerald-800 group-hover:text-emerald-950 inline-flex items-center gap-1">
                      <span>{pickLang('সম্পূর্ণ নোটিশ পড়ুন', 'Read Full Notice')}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>

                {/* Slide Quick Selector Tabs + Dots (showing latest 3 titles cleanly) */}
                {sliderNotices.length > 1 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1">
                      {sliderNotices.map((n, idx) => {
                        const isActive = idx === safeIdx;
                        const label =
                          language === 'bn'
                            ? n.titleBangla || n.titleEnglish
                            : n.titleEnglish || n.titleBangla;
                        return (
                          <button
                            key={n.id}
                            type="button"
                            data-testid={`notice-slider-tab-${idx}`}
                            onClick={() => setNoticeSlideIndex(idx)}
                            className={`text-left px-3 py-2 rounded-xl border text-xs transition cursor-pointer flex items-center gap-2 min-w-0 ${
                              isActive
                                ? 'bg-emerald-900 text-white border-emerald-900 shadow-xs'
                                : 'bg-slate-50 hover:bg-emerald-50/70 text-slate-700 border-slate-200'
                            }`}
                          >
                            <span
                              className={`font-mono text-[10px] font-black px-1.5 py-0.5 rounded flex-shrink-0 ${
                                isActive ? 'bg-amber-400 text-slate-950' : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {formatNumLoc(idx + 1)}
                            </span>
                            <span className="truncate font-semibold">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Admin / Headteacher Direct 3-Photo Upload / Edit / Delete Control Strip */}
          {canManage && (
            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-700">
                  {pickLang('ক্যাম্পাস ছবি ব্যবস্থাপনা (নোটিশ না থাকলে ৩টি ছবি দেখায়)', 'Campus Photo Slots (Shown when 0 notices are active)')}
                </span>
                <span className="text-[10px] text-slate-400">
                  {pickLang('আপলোড, পরিবর্তন ও মুছুন', 'Upload, Replace & Delete')}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {([0, 1, 2] as const).map((slot) => {
                  const item = normalizedSlots[slot];
                  const isBusy = busySlot === slot;
                  return (
                    <div
                      key={`ht-manage-slot-${slot}`}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl border border-slate-200 bg-slate-50/80 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {item ? (
                          <img
                            src={item.imageData}
                            alt={`Slot ${slot + 1}`}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 flex-shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-400 flex-shrink-0">
                            <Camera className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 text-[11px]">
                            {pickLang(`ছবি #${formatNumLoc(slot + 1)}`, `Photo #${slot + 1}`)}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {item ? getCaption(item) || pickLang('আপলোডকৃত', 'Uploaded') : pickLang('খালি', 'Empty')}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          data-testid={`manage-photo-upload-${slot}`}
                          onClick={() => triggerSlotPicker(slot)}
                          className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-lg text-[10px] font-bold cursor-pointer"
                          title={item ? pickLang('পরিবর্তন', 'Replace') : pickLang('আপলোড', 'Upload')}
                        >
                          {item ? pickLang('পরিবর্তন', 'Replace') : pickLang('আপলোড', 'Upload')}
                        </button>
                        {item && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openCaptionEditor(slot)}
                              className="p-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg cursor-pointer"
                              title={pickLang('সম্পাদনা', 'Edit caption')}
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              data-testid={`manage-photo-delete-${slot}`}
                              onClick={() => handleRemove(slot)}
                              className="p-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg cursor-pointer"
                              title={pickLang('মুছুন', 'Delete')}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* DASHBOARD FALLBACK MODE (0 Approved Notices) — 3 Campus Photo Slots */}
          <div data-testid="dashboard-photo-fallback-grid" className="hidden md:grid md:grid-cols-3 gap-4 items-stretch">
            {renderPhotoDisplayCard(getSlideImageForDisplaySlot(0) || normalizedSlots[0], 0, 'dashboard-slot-1', true)}
            {renderPhotoDisplayCard(getSlideImageForDisplaySlot(1) || normalizedSlots[1], 1, 'dashboard-slot-2', false)}
            {renderPhotoDisplayCard(getSlideImageForDisplaySlot(2) || normalizedSlots[2], 2, 'dashboard-slot-3-photo-fallback', false)}
          </div>

          {uploadedItems.length > 1 && (
            <div className="hidden md:flex items-center justify-center gap-1.5">
              {uploadedItems.map((entry, idx) => (
                <button
                  key={`desk-dot-${entry.slot}`}
                  type="button"
                  onClick={() => setSlideIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    slideIndex % uploadedItems.length === idx ? 'w-6 bg-emerald-700' : 'w-2 bg-slate-300'
                  }`}
                  aria-label={`Slide ${idx + 1}`}
                />
              ))}
            </div>
          )}

          {/* Mobile Responsive Photo Slider Fallback */}
          <div className="md:hidden space-y-3">
            {uploadedItems.length > 0 ? (
              <div className="space-y-2">
                {renderPhotoDisplayCard(
                  uploadedItems[slideIndex % uploadedItems.length],
                  uploadedItems[slideIndex % uploadedItems.length].slot,
                  'dashboard-mobile-slider',
                  true
                )}
                {uploadedItems.length > 1 && (
                  <div className="flex items-center justify-center gap-2">
                    {uploadedItems.map((entry, idx) => (
                      <button
                        key={`mob-dot-${entry.slot}`}
                        type="button"
                        onClick={() => setSlideIndex(idx)}
                        className={`h-2 rounded-full transition-all ${
                          slideIndex % uploadedItems.length === idx ? 'w-6 bg-emerald-700' : 'w-2 bg-slate-300'
                        }`}
                        aria-label={`Photo ${idx + 1}`}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : canManage ? (
              renderPhotoDisplayCard(null, 0, 'dashboard-mobile-empty-photo', false)
            ) : null}
          </div>

          {/* Headteacher / Admin Direct 3-Photo Upload / Edit / Delete Control Strip */}
          {canManage && (
            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-700">
                  {pickLang('প্রধান শিক্ষক ছবি ব্যবস্থাপনা (৩টি স্লট)', 'Headteacher Photo Controls (3 Slots)')}
                </span>
                <span className="text-[10px] text-slate-400">
                  {pickLang('আপলোড, পরিবর্তন ও মুছুন', 'Upload, Replace & Delete')}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {([0, 1, 2] as const).map((slot) => {
                  const item = normalizedSlots[slot];
                  const isBusy = busySlot === slot;
                  return (
                    <div
                      key={`ht-manage-slot-${slot}`}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl border border-slate-200 bg-slate-50/80 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {item ? (
                          <img
                            src={item.imageData}
                            alt={`Slot ${slot + 1}`}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 flex-shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-400 flex-shrink-0">
                            <Camera className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 text-[11px]">
                            {pickLang(`ছবি #${formatNumLoc(slot + 1)}`, `Photo #${slot + 1}`)}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {item ? getCaption(item) || pickLang('আপলোডকৃত', 'Uploaded') : pickLang('খালি', 'Empty')}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          data-testid={`manage-photo-upload-${slot}`}
                          onClick={() => triggerSlotPicker(slot)}
                          className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-lg text-[10px] font-bold cursor-pointer"
                          title={item ? pickLang('পরিবর্তন', 'Replace') : pickLang('আপলোড', 'Upload')}
                        >
                          {item ? pickLang('পরিবর্তন', 'Replace') : pickLang('আপলোড', 'Upload')}
                        </button>
                        {item && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openCaptionEditor(slot)}
                              className="p-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg cursor-pointer"
                              title={pickLang('সম্পাদনা', 'Edit caption')}
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              data-testid={`manage-photo-delete-${slot}`}
                              onClick={() => handleRemove(slot)}
                              className="p-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg cursor-pointer"
                              title={pickLang('মুছুন', 'Delete')}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Caption & Save Confirmation Modal (Headteacher Upload / Edit) */}
      {pendingUpload && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang(
                  `ড্যাশবোর্ড ছবি #${formatNumLoc(pendingUpload.slot + 1)} সংরক্ষণ`,
                  `Save Dashboard Photo #${pendingUpload.slot + 1}`
                )}
              </h3>
              <button
                type="button"
                onClick={() => setPendingUpload(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="aspect-[4/3] bg-slate-100 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center">
              <img
                src={pendingUpload.imageData}
                alt="Preview"
                className="w-full h-full object-contain"
              />
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('ক্যাপশন (বাংলা) - ঐচ্ছিক', 'Caption (Bangla) - Optional')}
                </label>
                <input
                  type="text"
                  value={pendingUpload.captionBn}
                  onChange={(e) => setPendingUpload((p) => (p ? { ...p, captionBn: e.target.value } : p))}
                  placeholder={pickLang('যেমন: বার্ষিক ক্রীড়া ও পুরস্কার বিতরণী...', 'e.g. Annual Sports Ceremony...')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('ক্যাপশন (ইংরেজি) - ঐচ্ছিক', 'Caption (English) - Optional')}
                </label>
                <input
                  type="text"
                  value={pendingUpload.captionEn}
                  onChange={(e) => setPendingUpload((p) => (p ? { ...p, captionEn: e.target.value } : p))}
                  placeholder="e.g. School Campus Morning Assembly..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPendingUpload(null)}
                className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={busySlot === pendingUpload.slot}
                onClick={confirmUpload}
                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
              >
                {busySlot === pendingUpload.slot ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>{pickLang('সংরক্ষণ করুন', 'Save Photo')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Full Image Viewer */}
      {lightboxItem && (
        <div
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              className="absolute top-3 right-3 z-10 p-2 bg-black/60 hover:bg-black text-white rounded-full cursor-pointer"
              aria-label={pickLang('বন্ধ করুন', 'Close')}
            >
              <X className="w-5 h-5" />
            </button>
            <div className="max-h-[78vh] flex items-center justify-center bg-black p-2">
              <img
                src={lightboxItem.imageData}
                alt={getCaption(lightboxItem) || 'Campus Photo'}
                className="max-h-[74vh] w-auto object-contain"
              />
            </div>
            {getCaption(lightboxItem) && (
              <div className="p-3.5 bg-slate-900 text-white text-xs sm:text-sm font-semibold text-center border-t border-slate-800">
                {getCaption(lightboxItem)}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
