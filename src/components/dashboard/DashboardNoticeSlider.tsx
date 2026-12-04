import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { Notice } from '../../types';
import { localizeDigits } from '../../utils/dateUtils';
import {
  Megaphone,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  BellOff,
} from 'lucide-react';

interface DashboardNoticeSliderProps {
  onOpenNotice?: (noticeId: string) => void;
  onOpenNoticesPage?: () => void;
}

export const DashboardNoticeSlider: React.FC<DashboardNoticeSliderProps> = ({
  onOpenNotice,
  onOpenNoticesPage,
}) => {
  const {
    authorizedNotices,
    isNoticeRead,
    language,
    pickLang,
    formatNumLoc,
    formatDateLoc,
  } = useSchool();

  const [slideIndex, setSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Latest 3 published (approved, non-deleted) notices, newest first
  const sliderNotices: Notice[] = useMemo(() => {
    return (authorizedNotices || [])
      .filter((n) => n && (!n.approvalStatus || n.approvalStatus === 'approved'))
      .slice(0, 3);
  }, [authorizedNotices]);

  // Keep slideIndex in bounds when notices update dynamically
  useEffect(() => {
    if (sliderNotices.length === 0) {
      setSlideIndex(0);
    } else if (slideIndex >= sliderNotices.length) {
      setSlideIndex(0);
    }
  }, [sliderNotices.length, slideIndex]);

  // Automatic 3-second rotation: 1 -> 2 -> 3 -> 1
  useEffect(() => {
    if (sliderNotices.length <= 1 || isPaused) {
      return;
    }
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % sliderNotices.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [sliderNotices.length, isPaused]);

  const formatNoticeDate = (notice: Notice): string => {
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
    return timePart ? `${datePart} · ${timePart}` : datePart;
  };

  const safeIdx = sliderNotices.length > 0 ? slideIndex % sliderNotices.length : 0;
  const activeNotice = sliderNotices[safeIdx] || null;

  return (
    <section
      data-testid="dashboard-notice-slider"
      aria-label={pickLang('নোটিশ বোর্ড স্লাইডার', 'Notice Board Slider')}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="bg-white rounded-2xl border border-emerald-900/15 shadow-sm overflow-hidden"
    >
      {/* School-Themed Dark Green Header Strip */}
      <div className="bg-emerald-900 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 border-b border-emerald-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-800 border border-amber-400/35 text-amber-300 flex items-center justify-center flex-shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-white leading-tight truncate">
              {pickLang('অফিসিয়াল নোটিশ বোর্ড', 'Official Notice Board')}
            </h2>
            <p className="text-[11px] text-emerald-200 truncate mt-0.5">
              {sliderNotices.length > 0
                ? pickLang(
                    `সর্বশেষ প্রকাশিত ${formatNumLoc(sliderNotices.length)}টি নোটিশ`,
                    `Latest ${sliderNotices.length} published notices`
                  )
                : pickLang('সর্বশেষ প্রকাশিত বিজ্ঞপ্তিসমূহ', 'Latest school announcements')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {sliderNotices.length > 0 && (
            <span
              data-testid="notice-slider-counter"
              className="text-xs font-mono tabular-nums font-bold text-amber-300 bg-emerald-950/60 border border-emerald-700/80 px-2.5 py-1 rounded-lg"
            >
              {formatNumLoc(safeIdx + 1)} / {formatNumLoc(sliderNotices.length)}
            </span>
          )}
          {onOpenNoticesPage && (
            <button
              type="button"
              onClick={onOpenNoticesPage}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{pickLang('সকল নোটিশ', 'All Notices')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {!activeNotice ? (
        <div
          data-testid="notice-slider-empty"
          className="px-6 py-12 text-center flex flex-col items-center justify-center gap-3 bg-white"
        >
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center">
            <BellOff className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-bold text-slate-800">
              {pickLang('কোনো প্রকাশিত নোটিশ নেই', 'No Notices Available')}
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {pickLang(
                'নতুন কোনো নোটিশ প্রকাশিত হলে তা এখানে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।',
                'When a notice is published, it will appear here automatically.'
              )}
            </p>
          </div>
        </div>
      ) : (
        <div className="p-4 sm:p-6 bg-gradient-to-b from-white to-emerald-50/25">
          {/* Active Single Notice Slide */}
          <div
            key={`${activeNotice.id}-${safeIdx}-${activeNotice.updatedAt || activeNotice.republishedAt || ''}`}
            data-testid={`notice-slider-card-${activeNotice.id}`}
            onClick={() => (onOpenNotice ? onOpenNotice(activeNotice.id) : onOpenNoticesPage?.())}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (onOpenNotice) onOpenNotice(activeNotice.id);
                else onOpenNoticesPage?.();
              }
            }}
            className="notice-slide-enter min-h-[176px] sm:min-h-[188px] rounded-2xl border border-emerald-900/12 bg-white p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-emerald-700/50 hover:shadow-sm transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <div className="space-y-2.5">
              {/* Unboxed Metadata Line */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums font-semibold text-emerald-900">
                  <Calendar className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0" />
                  <span>{formatNoticeDate(activeNotice)}</span>
                </span>
                {activeNotice.isUrgent && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-rose-700">
                      {pickLang('জরুরি নোটিশ', 'Urgent Notice')}
                    </span>
                  </>
                )}
                {!isNoticeRead(activeNotice.id) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-amber-700">
                      {pickLang('নতুন প্রকাশিত', 'New')}
                    </span>
                  </>
                )}
              </div>

              {/* Notice Title */}
              <h3
                data-testid="notice-slider-active-title"
                className="text-base sm:text-xl font-bold text-slate-900 group-hover:text-emerald-900 leading-snug line-clamp-2"
              >
                {language === 'bn'
                  ? activeNotice.titleBangla || activeNotice.titleEnglish
                  : activeNotice.titleEnglish || activeNotice.titleBangla}
              </h3>

              {/* Short Description */}
              <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                {language === 'bn'
                  ? activeNotice.contentBangla || activeNotice.contentEnglish
                  : activeNotice.contentEnglish || activeNotice.contentBangla}
              </p>
            </div>

            {/* Bottom Read More & Controls */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-bold text-emerald-800 group-hover:text-emerald-950 inline-flex items-center gap-1.5">
                <span>{pickLang('সম্পূর্ণ নোটিশ পড়ুন', 'Read Full Notice')}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </span>

              {sliderNotices.length > 1 && (
                <div
                  className="flex items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    data-testid="notice-slider-prev"
                    onClick={() =>
                      setSlideIndex((prev) => (prev - 1 + sliderNotices.length) % sliderNotices.length)
                    }
                    aria-label={pickLang('পূর্ববর্তী নোটিশ', 'Previous notice')}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    data-testid="notice-slider-next"
                    onClick={() => setSlideIndex((prev) => (prev + 1) % sliderNotices.length)}
                    aria-label={pickLang('পরবর্তী নোটিশ', 'Next notice')}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Clean Slide Indicator Dots / Bars */}
          {sliderNotices.length > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              {sliderNotices.map((n, idx) => {
                const isActive = idx === safeIdx;
                return (
                  <button
                    key={n.id}
                    type="button"
                    data-testid={`notice-slider-dot-${idx}`}
                    onClick={() => setSlideIndex(idx)}
                    aria-label={pickLang(`নোটিশ ${formatNumLoc(idx + 1)}`, `Notice ${idx + 1}`)}
                    aria-current={isActive ? 'true' : undefined}
                    className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                      isActive
                        ? 'w-8 bg-emerald-800 ring-2 ring-amber-400/70'
                        : 'w-2.5 bg-slate-300 hover:bg-emerald-400'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
