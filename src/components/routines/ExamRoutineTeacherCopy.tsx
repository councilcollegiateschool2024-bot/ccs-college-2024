import React, { useMemo, useRef, useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { ExamRoutineItem, ExamRoutineMasterConfig } from '../../types';
import { OfficialLogo } from '../OfficialLogo';
import { exportElementToPdf } from '../../utils/pdfExport';
import {
  formatDateLocalized,
  formatTime12HourLocalized,
  getWeekdayName,
  localizeDigits,
} from '../../utils/dateUtils';
import { getClassNameLocalized } from '../../data/translations';
import { Download, Printer, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';

interface ExamRoutineTeacherCopyProps {
  examId: string;
  config?: ExamRoutineMasterConfig;
  slots?: ExamRoutineItem[];
  onPublishSuccess?: (msg: string) => void;
}

export const ExamRoutineTeacherCopy: React.FC<ExamRoutineTeacherCopyProps> = ({
  examId,
  config: propConfig,
  slots: propSlots,
  onPublishSuccess,
}) => {
  const {
    schoolInfo,
    classes,
    exams,
    examRoutines,
    examRoutineConfigs,
    findClassRoutineConfig,
    subjects,
    currentRole,
    language,
    pickLang,
    publishExamRoutineConfig,
  } = useSchool();

  const sheetRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const isSinglePreviewMode = Boolean(propConfig && propSlots);

  const examClassConfigs = useMemo(
    () => examRoutineConfigs.filter((c) => c.examId === examId && Boolean(c.classId)),
    [examRoutineConfigs, examId]
  );

  const legacyExamConfig = useMemo(
    () => examRoutineConfigs.find((c) => (c.examId === examId || c.id === examId) && !c.classId),
    [examRoutineConfigs, examId]
  );

  const activeConfig = useMemo(
    () => propConfig || examClassConfigs[0] || legacyExamConfig,
    [propConfig, examClassConfigs, legacyExamConfig]
  );

  const matchedExam = useMemo(
    () => exams.find((e) => e.id === examId),
    [exams, examId]
  );

  // Per-class publication lookup across all 12 official classes
  const classPublicationMap = useMemo(() => {
    const map: Record<
      string,
      {
        published: boolean;
        config?: ExamRoutineMasterConfig;
        slots: ExamRoutineItem[];
        fee?: number;
        classStatus?: { status: string; effectiveDate?: string; reason?: string };
      }
    > = {};

    classes.forEach((cls) => {
      if (isSinglePreviewMode && propConfig && propSlots) {
        const isTarget = !propConfig.classId || propConfig.classId === cls.id;
        const clsSlots = isTarget ? propSlots.filter((s) => s.classId === cls.id) : [];
        map[cls.id] = {
          published: isTarget,
          config: isTarget ? propConfig : undefined,
          slots: clsSlots,
          fee: isTarget ? (propConfig.examFee ?? propConfig.classFees?.[cls.id]) : undefined,
          classStatus: propConfig.classStatuses?.[cls.id],
        };
        return;
      }

      const clsCfg = findClassRoutineConfig(examId, cls.id);
      if (clsCfg && clsCfg.classId === cls.id) {
        const isPostponedStatus =
          clsCfg.status === 'postponed' || clsCfg.classStatuses?.[cls.id]?.status === 'postponed';
        const isClsPublished =
          clsCfg.status === 'published' ||
          (Boolean(clsCfg.publishedVersion) && clsCfg.status !== 'postponed');
        const rawSlots = isClsPublished
          ? clsCfg.publishedSlots && clsCfg.publishedSlots.length > 0
            ? clsCfg.publishedSlots
            : clsCfg.slots || examRoutines.filter((r) => r.examId === examId && r.classId === cls.id)
          : [];
        map[cls.id] = {
          published: isClsPublished,
          config: clsCfg,
          slots: rawSlots.filter((s) => s.date),
          fee: isClsPublished ? (clsCfg.examFee ?? clsCfg.classFees?.[cls.id]) : undefined,
          classStatus:
            isPostponedStatus
              ? clsCfg.classStatuses?.[cls.id] || { status: 'postponed' }
              : isClsPublished
              ? clsCfg.classStatuses?.[cls.id]
              : undefined,
        };
      } else if (legacyExamConfig) {
        const isLegacyPublished =
          legacyExamConfig.status === 'published' || Boolean(legacyExamConfig.publishedVersion);
        const rawSlots = isLegacyPublished
          ? (legacyExamConfig.publishedSlots?.length
              ? legacyExamConfig.publishedSlots
              : examRoutines
            ).filter((r) => r.examId === examId && r.classId === cls.id)
          : [];
        map[cls.id] = {
          published: isLegacyPublished && rawSlots.length > 0,
          config: legacyExamConfig,
          slots: rawSlots.filter((s) => s.date),
          fee: isLegacyPublished ? legacyExamConfig.classFees?.[cls.id] : undefined,
          classStatus: isLegacyPublished ? legacyExamConfig.classStatuses?.[cls.id] : undefined,
        };
      } else {
        map[cls.id] = { published: false, slots: [] };
      }
    });

    return map;
  }, [classes, isSinglePreviewMode, propConfig, propSlots, findClassRoutineConfig, examId, examRoutines, legacyExamConfig]);

  const publishedClassesCount = useMemo(
    () => classes.filter((c) => classPublicationMap[c.id]?.published).length,
    [classes, classPublicationMap]
  );

  const pendingPublishConfigs = useMemo(
    () =>
      examRoutineConfigs.filter(
        (c) =>
          c.examId === examId &&
          (c.status === 'pending_approval' || c.status === 'approved' || c.status === 'review')
      ),
    [examRoutineConfigs, examId]
  );

  // Combined slots ONLY from published classes (or preview slots if propSlots supplied)
  const examSlots = useMemo(() => {
    const collected: ExamRoutineItem[] = [];
    classes.forEach((cls) => {
      const entry = classPublicationMap[cls.id];
      if (entry?.published && entry.slots.length > 0) {
        collected.push(...entry.slots);
      }
    });
    return collected.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }, [classes, classPublicationMap]);

  // Always show all 7 official classes (Play to Class Five) in Teacher's Combined Matrix
  const displayClasses = useMemo(() => classes, [classes]);

  const uniqueDates = useMemo(() => {
    const dateSet = new Set<string>();
    examSlots.forEach((s) => {
      if (s.date) dateSet.add(s.date);
    });
    return Array.from(dateSet).sort((a, b) => a.localeCompare(b));
  }, [examSlots]);

  const combinedDateBounds = useMemo(() => {
    if (uniqueDates.length > 0) {
      return { start: uniqueDates[0], end: uniqueDates[uniqueDates.length - 1] };
    }
    if (activeConfig) {
      return { start: activeConfig.startDate, end: activeConfig.endDate };
    }
    return null;
  }, [uniqueDates, activeConfig]);

  const getSubjectLabel = (slot: ExamRoutineItem): string => {
    if (language === 'bn') {
      if (slot.subjectBangla) return slot.subjectBangla;
      const found = subjects.find((s) => s.id === slot.subjectId);
      if (found?.nameBangla) return found.nameBangla;
      return slot.subjectName || slot.subjectEnglish || '';
    }
    if (slot.subjectEnglish) return slot.subjectEnglish;
    const found = subjects.find((s) => s.id === slot.subjectId);
    if (found?.nameEnglish) return found.nameEnglish;
    return slot.subjectName || slot.subjectBangla || '';
  };

  const examNameTitle = useMemo(() => {
    if (matchedExam) {
      return pickLang(matchedExam.nameBangla, matchedExam.nameEnglish || matchedExam.nameBangla);
    }
    if (activeConfig) {
      return pickLang(activeConfig.examNameBangla, activeConfig.examNameEnglish);
    }
    return pickLang('বার্ষিক ও সাময়িক পরীক্ষা', 'Term Examination');
  }, [activeConfig, matchedExam, pickLang]);

  const sessionText = activeConfig?.session || matchedExam?.session || schoolInfo.currentSession || '2026';

  const applicableClassesText = useMemo(() => {
    if (isSinglePreviewMode && propConfig?.classId) {
      return getClassNameLocalized(propConfig.classId, language, classes);
    }
    const pubIds = classes.filter((c) => classPublicationMap[c.id]?.published).map((c) => c.id);
    if (pubIds.length === classes.length) {
      return pickLang('প্লে থেকে পঞ্চম শ্রেণি (সকল ৭টি শ্রেণি প্রকাশিত)', 'Play to Class Five (All 7 Classes Published)');
    }
    if (pubIds.length === 0) {
      return pickLang('এখনো কোনো শ্রেণির রুটিন প্রকাশিত হয়নি', 'No class routine published yet');
    }
    return `${pubIds.map((id) => getClassNameLocalized(id, language, classes)).join(', ')} (${localizeDigits(pubIds.length, language)}/${localizeDigits(classes.length, language)})`;
  }, [isSinglePreviewMode, propConfig, classes, classPublicationMap, language, pickLang]);

  const handleDownloadPdf = async () => {
    if (!sheetRef.current) return;
    setIsExporting(true);
    try {
      const safeName = examNameTitle.replace(/\s+/g, '_').replace(/[^\w\u0980-\u09FF_-]/g, '');
      await exportElementToPdf({
        element: sheetRef.current,
        filename: `CCS_Teachers_Copy_${safeName}_${sessionText}.pdf`,
        orientation: 'landscape',
        format: 'a4',
        pixelRatio: 2,
        quality: 0.98,
        margin: 4,
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintLandscape = () => {
    const styleId = 'ccs-temp-landscape-print-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `
      @media print {
        @page { size: A4 landscape; margin: 5mm; }
      }
    `;
    window.print();
    setTimeout(() => {
      styleEl?.remove();
    }, 1000);
  };

  const handlePublishNextPending = async () => {
    const target = pendingPublishConfigs[0];
    if (!target) return;
    setIsPublishing(true);
    try {
      const res = await publishExamRoutineConfig(target.id, {
        sendNotification: true,
        note: 'প্রধান শিক্ষকের অনুমোদন ও প্রকাশনা',
        classId: target.classId,
      });
      if (onPublishSuccess && res.message) {
        onPublishSuccess(res.message);
      }
    } finally {
      setIsPublishing(false);
    }
  };

  const defaultInstructions =
    language === 'bn'
      ? activeConfig?.instructionsBangla?.length
        ? activeConfig.instructionsBangla
        : [
            'পরীক্ষার্থীদের পরীক্ষা শুরুর অন্তত ৩০ মিনিট পূর্বে নিজ নিজ আসনে অবস্থান নিতে হবে।',
            'অফিসিয়াল প্রবেশপত্র (Admit Card) ছাড়া কোনো পরীক্ষার্থী পরীক্ষায় অংশগ্রহণ করতে পারবে না।',
            'পরীক্ষার হলে মোবাইল ফোন, স্মার্ট ওয়াচ বা অননুমোদিত কাগজপত্র বহন সম্পূর্ণ নিষিদ্ধ।',
            'কর্তৃপক্ষ জরুরি প্রয়োজনে পরীক্ষার তারিখ বা সময়সূচি পরিবর্তনের অধিকার সংরক্ষণ করে।',
          ]
      : activeConfig?.instructionsEnglish?.length
      ? activeConfig.instructionsEnglish
      : [
          'Examinees must take their seats at least 30 minutes before the examination starts.',
          'No student is allowed inside the exam hall without an official Admit Card.',
          'Mobile phones, smartwatches, and unauthorized materials are strictly prohibited.',
          'The school authority reserves the right to reschedule any exam if unavoidable.',
        ];

  const activeStoppedClasses = useMemo(() => {
    const items: Array<{ classId: string; status: string; effectiveDate?: string; reason?: string }> = [];
    classes.forEach((cls) => {
      const st = classPublicationMap[cls.id]?.classStatus;
      if (st && (st.status === 'off' || st.status === 'postponed')) {
        items.push({
          classId: cls.id,
          status: st.status,
          effectiveDate: st.effectiveDate,
          reason: st.reason,
        });
      }
    });
    return items;
  }, [classes, classPublicationMap]);

  const isAnyPublished = isSinglePreviewMode ? examSlots.length > 0 : publishedClassesCount > 0;

  return (
    <div className="space-y-4">
      {/* Control Strip (Hidden in Print & PDF) */}
      <div
        data-pdf-ignore="true"
        className="no-print bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
      >
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-slate-900">
              {pickLang("শিক্ষক কপি — সম্মিলিত পরীক্ষার রুটিন (A4 Landscape)", "Teacher's Copy — Combined Routine (A4 Landscape)")}
            </h3>
            <span
              className={`text-[11px] font-semibold tabular-nums ${
                publishedClassesCount > 0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              •{' '}
              {isSinglePreviewMode
                ? pickLang('রুটিন প্রিভিউ মোড', 'Routine Preview Mode')
                : pickLang(
                    `প্রকাশিত শ্রেণি: ${localizeDigits(publishedClassesCount, language)}/${localizeDigits(classes.length, language)}টি`,
                    `Published Classes: ${publishedClassesCount}/${classes.length}`
                  )}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {pickLang(
              'কেবল প্রধান শিক্ষক কর্তৃক প্রকাশিত শ্রেণির রুটিনগুলো এখানে একসাথে প্রদর্শিত হয়; অপ্রকাশিত শ্রেণিতে "প্রকাশিত নয়" দেখানো হয়।',
              'Aggregates only Headteacher-published class routines side-by-side; unpublished classes remain clearly marked.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          {!isSinglePreviewMode && currentRole === 'headteacher' && pendingPublishConfigs.length > 0 && (
            <button
              type="button"
              disabled={isPublishing}
              onClick={handlePublishNextPending}
              className="min-h-[44px] px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4 text-amber-300" />
              <span>
                {isPublishing
                  ? pickLang('প্রকাশ হচ্ছে...', 'Publishing...')
                  : pickLang(
                      `অনুমোদন ও প্রকাশ (${getClassNameLocalized(pendingPublishConfigs[0].classId || '', language, classes)})`,
                      `Approve & Publish (${getClassNameLocalized(pendingPublishConfigs[0].classId || '', language, classes)})`
                    )}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={isExporting || uniqueDates.length === 0}
            onClick={handleDownloadPdf}
            className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isExporting ? (
              <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
            ) : (
              <Download className="w-4 h-4 text-amber-300" />
            )}
            <span>
              {isExporting
                ? pickLang('PDF তৈরি হচ্ছে...', 'Generating PDF...')
                : pickLang('PDF ডাউনলোড (Landscape)', 'Download PDF (Landscape)')}
            </span>
          </button>

          <button
            type="button"
            disabled={uniqueDates.length === 0}
            onClick={handlePrintLandscape}
            className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4 text-emerald-800" />
            <span>{pickLang('প্রিন্ট (Landscape)', 'Print (Landscape)')}</span>
          </button>
        </div>
      </div>

      {/* Horizontal Scroll Container so 1122px A4 Landscape never clips on mobile */}
      <div className="bg-slate-100 border border-slate-200 rounded-xl p-2 sm:p-4 overflow-x-auto print:bg-white print:border-none print:p-0 print:overflow-visible">
        <div
          ref={sheetRef}
          data-testid="teacher-copy-sheet"
          className="w-[1122px] mx-auto bg-white text-slate-900 p-5 border border-slate-300 print:w-full print:border-slate-400 print:p-3 font-['Noto_Sans_Bengali','Hind_Siliguri',sans-serif]"
        >
          {/* Official School Header */}
          <div className="border-b-2 border-emerald-900 pb-3 mb-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <OfficialLogo size={54} />
              <div>
                <h1 className="text-lg font-extrabold text-emerald-950 tracking-tight leading-tight">
                  {schoolInfo.nameEnglish || 'Council Collegiate School and College'}
                </h1>
                <p className="text-xs font-bold text-slate-700">
                  {schoolInfo.nameBangla} • {pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish)}
                </p>
                <p className="text-[10px] text-slate-600 tabular-nums">
                  School Code: {schoolInfo.schoolCode} · EMIS: {schoolInfo.emisCode} ·{' '}
                  {pickLang('কেন্দ্র:', 'Center:')}{' '}
                  {pickLang(
                    activeConfig?.examCenterBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস',
                    activeConfig?.examCenterEnglish || 'Council Collegiate School and College Campus'
                  )}
                </p>
              </div>
            </div>

            <div className="text-right">
              <div className="text-base font-black tracking-wide text-emerald-950 uppercase">
                EXAMINATION ROUTINE
              </div>
              <div className="text-xs font-bold text-slate-800">{examNameTitle}</div>
              <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
                {pickLang('শিক্ষাবর্ষ:', 'Session:')} {localizeDigits(sessionText, language)} ·{' '}
                {pickLang('কপি:', 'Copy:')}{' '}
                <span className="text-emerald-900 font-bold">
                  {pickLang("শিক্ষক কপি (সম্মিলিত)", "Teacher's Copy (Combined)")}
                </span>
              </div>
            </div>
          </div>

          {/* Applicable Classes & Metadata Line */}
          <div className="mb-3 px-2.5 py-1.5 bg-slate-50 border border-slate-200 text-[11px] flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold text-slate-700">
                {pickLang('প্রকাশিত শ্রেণিসমূহ:', 'Published Classes:')}{' '}
              </span>
              <span className="text-slate-900 font-semibold">{applicableClassesText}</span>
            </div>
            <div className="tabular-nums text-slate-700 font-semibold">
              {combinedDateBounds ? (
                <>
                  {pickLang('সময়কাল:', 'Dates:')}{' '}
                  {formatDateLocalized(combinedDateBounds.start, language)} —{' '}
                  {formatDateLocalized(combinedDateBounds.end, language)} ·{' '}
                  {pickLang('হলে প্রবেশ:', 'Entry:')}{' '}
                  {formatTime12HourLocalized(activeConfig?.entryTime || '09:30 AM', language)} ·{' '}
                  {pickLang('মোট পরীক্ষার দিন:', 'Total Days:')}{' '}
                  {localizeDigits(uniqueDates.length, language)}
                </>
              ) : (
                <>
                  {pickLang('মোট পরীক্ষার দিন:', 'Total Exam Days:')}{' '}
                  {localizeDigits(uniqueDates.length, language)}
                </>
              )}
            </div>
          </div>

          {/* Main 14-Column Combined Matrix Table */}
          {uniqueDates.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-lg py-12 text-center text-xs text-slate-600 space-y-1">
              <div className="font-bold text-slate-800">
                {pickLang(
                  'এই পরীক্ষার জন্য কোনো শ্রেণির রুটিন এখনো প্রকাশিত হয়নি।',
                  'No class exam routine has been published for this examination yet.'
                )}
              </div>
              <div className="text-[11px] text-slate-500">
                {pickLang(
                  'রুটিন তৈরি ও সম্পাদনা ট্যাব থেকে প্রতিটি শ্রেণির রুটিন সংরক্ষণ করে প্রধান শিক্ষকের অনুমোদন ও প্রকাশনা সম্পন্ন করুন।',
                  'Create class-wise schedules in the Routine Builder tab and publish them as Headteacher to populate the Combined Copy.'
                )}
              </div>
            </div>
          ) : (
            <table className="w-full border-collapse border border-slate-400 text-[9.5px] leading-tight">
              <thead>
                <tr className="bg-emerald-950 text-white">
                  <th className="border border-slate-400 px-1.5 py-1.5 w-[72px] text-center font-bold">
                    {pickLang('তারিখ', 'Date')}
                  </th>
                  <th className="border border-slate-400 px-1 py-1.5 w-[56px] text-center font-bold">
                    {pickLang('বার', 'Day')}
                  </th>
                  {displayClasses.map((cls) => {
                    const clsEntry = classPublicationMap[cls.id];
                    const isClsPublished = Boolean(clsEntry?.published);
                    const clsStatus = clsEntry?.classStatus;
                    const isStopped = clsStatus?.status === 'off' || clsStatus?.status === 'postponed';
                    return (
                      <th
                        key={cls.id}
                        className={`border border-slate-400 px-1 py-1.5 text-center font-bold ${
                          isStopped
                            ? 'bg-rose-900 text-amber-200'
                            : !isClsPublished
                            ? 'bg-slate-700 text-slate-300'
                            : ''
                        }`}
                      >
                        <div>{getClassNameLocalized(cls, language, classes)}</div>
                        {isStopped ? (
                          <div className="text-[8px] font-normal text-amber-200 uppercase">
                            {clsStatus?.status === 'off'
                              ? pickLang('(বন্ধ)', '(OFF)')
                              : pickLang('(স্থগিত)', '(POSTPONED)')}
                          </div>
                        ) : !isClsPublished ? (
                          <div className="text-[7.5px] font-normal text-slate-300 leading-tight">
                            {pickLang('রুটিন প্রকাশিত হয়নি', 'Routine Not Published')}
                          </div>
                        ) : null}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {uniqueDates.map((dateStr, rowIdx) => (
                  <tr key={dateStr} className={rowIdx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                    <td className="border border-slate-400 px-1 py-1.5 text-center font-bold tabular-nums align-middle whitespace-nowrap">
                      {formatDateLocalized(dateStr, language)}
                    </td>
                    <td className="border border-slate-400 px-1 py-1.5 text-center font-semibold text-slate-700 align-middle">
                      {getWeekdayName(dateStr, language)}
                    </td>
                    {displayClasses.map((cls) => {
                      const clsEntry = classPublicationMap[cls.id];
                      const clsStatus = clsEntry?.classStatus;
                      if (!clsEntry?.published) {
                        return (
                          <td
                            key={cls.id}
                            className="border border-slate-400 px-1 py-1.5 text-center text-slate-400 bg-slate-50/80 align-middle"
                            title={pickLang('রুটিন প্রকাশিত হয়নি', 'Routine Not Published')}
                          >
                            {rowIdx === 0 ? (
                              <span className="text-[7.5px] font-medium text-slate-400 leading-tight block">
                                {pickLang('রুটিন প্রকাশিত হয়নি', 'Routine Not Published')}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                        );
                      }

                      const cellSlots = clsEntry.slots.filter((s) => s.date === dateStr);

                      if (cellSlots.length === 0) {
                        return (
                          <td
                            key={cls.id}
                            className={`border border-slate-400 px-1 py-1.5 text-center text-slate-300 align-middle ${
                              clsStatus?.status === 'off' || clsStatus?.status === 'postponed'
                                ? 'bg-rose-50/50'
                                : ''
                            }`}
                          >
                            —
                          </td>
                        );
                      }

                      return (
                        <td
                          key={cls.id}
                          className={`border border-slate-400 px-1 py-1 text-center align-top ${
                            cellSlots.some((c) => c.status === 'off' || c.status === 'postponed')
                              ? 'bg-rose-50 text-rose-900'
                              : cellSlots.some((c) => c.isSpecialChanged)
                              ? 'bg-amber-50/70'
                              : ''
                          }`}
                        >
                          <div className="space-y-1">
                            {cellSlots.map((slot) => (
                              <div key={slot.id}>
                                <div
                                  className={`font-bold ${
                                    slot.status === 'off' || slot.status === 'postponed'
                                      ? 'line-through text-rose-800'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {getSubjectLabel(slot)}
                                </div>
                                <div className="text-[8px] text-slate-600 tabular-nums">
                                  {formatTime12HourLocalized(slot.startTime, language)} -{' '}
                                  {formatTime12HourLocalized(slot.endTime, language)}
                                </div>
                                {(slot.status === 'off' || slot.status === 'postponed') && (
                                  <div className="text-[7.5px] font-bold text-rose-700 uppercase">
                                    {slot.status === 'off'
                                      ? pickLang('পরীক্ষা বন্ধ', 'EXAM OFF')
                                      : pickLang('স্থগিত', 'POSTPONED')}
                                  </div>
                                )}
                                {slot.isSpecialChanged &&
                                  slot.status !== 'off' &&
                                  slot.status !== 'postponed' && (
                                    <div className="text-[7.5px] font-bold text-amber-800">
                                      {pickLang('পরিবর্তিত', 'Rescheduled')}
                                    </div>
                                  )}
                              </div>
                            ))}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Active Class Pause / Postpone Alert Summary if any published class is affected */}
          {activeStoppedClasses.length > 0 && (
            <div className="mt-2.5 p-2 bg-rose-50 border border-rose-300 text-[10px] text-rose-900 space-y-0.5">
              <div className="font-bold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-700" />
                <span>
                  {pickLang(
                    'প্রধান শিক্ষকের বিশেষ নির্দেশনা (শ্রেণিভিত্তিক স্থগিত/বন্ধ):',
                    'Headteacher Special Notice (Class Off / Postponed):'
                  )}
                </span>
              </div>
              {activeStoppedClasses.map((st) => (
                <div key={st.classId}>
                  • <b>{getClassNameLocalized(st.classId, language, classes)}</b>:{' '}
                  {st.status === 'off'
                    ? pickLang('পরীক্ষা বন্ধ', 'Examination Off')
                    : pickLang('পরীক্ষা স্থগিত', 'Examination Postponed')}{' '}
                  ({pickLang('কার্যকর:', 'Effective:')} {formatDateLocalized(st.effectiveDate || '', language)}) —{' '}
                  {st.reason}
                </div>
              ))}
            </div>
          )}

          {/* Footer: Fees, Timing, Instructions, Headteacher Signature */}
          <div className="mt-3 grid grid-cols-12 gap-3 pt-2.5 border-t border-slate-300 text-[9.5px]">
            {/* Class-Wise Exam Fees */}
            <div className="col-span-5 border border-slate-300 p-2 bg-slate-50/50">
              <div className="font-bold text-slate-900 border-b border-slate-200 pb-1 mb-1.5">
                {pickLang('শ্রেণিভিত্তিক পরীক্ষার ফি তালিকা (প্রকাশিত শ্রেণি)', 'Class-Wise Examination Fees (Published)')}
              </div>
              <div className="grid grid-cols-3 gap-x-2 gap-y-0.5 tabular-nums">
                {displayClasses.map((cls) => {
                  const entry = classPublicationMap[cls.id];
                  const fee = entry?.published ? entry.fee : undefined;
                  return (
                    <div key={cls.id} className="flex items-center justify-between text-[9px]">
                      <span className="text-slate-600 truncate">
                        {getClassNameLocalized(cls, language, classes)}:
                      </span>
                      <span className="font-bold text-slate-900 ml-1">
                        {fee !== undefined
                          ? `৳${localizeDigits(fee, language)}`
                          : pickLang('রুটিন প্রকাশিত হয়নি', 'Routine Not Published')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Instructions & Timing */}
            <div className="col-span-4 border border-slate-300 p-2">
              <div className="font-bold text-slate-900 border-b border-slate-200 pb-1 mb-1">
                {pickLang('পরীক্ষার সাধারণ নির্দেশাবলি', 'Examination Instructions')}
              </div>
              <ul className="space-y-0.5 list-disc list-inside text-[9px] text-slate-700 leading-snug">
                {defaultInstructions.slice(0, 4).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>

            {/* Headteacher Approval & Signature */}
            <div className="col-span-3 border border-slate-300 p-2 flex flex-col justify-between text-center">
              <div className="text-[9px] font-bold text-emerald-900">
                {isAnyPublished
                  ? pickLang('অনুমোদিত ও প্রকাশিত', 'APPROVED & PUBLISHED')
                  : pickLang('অপ্রকাশিত / অনুমোদন অপেক্ষমাণ', 'NOT PUBLISHED YET')}
              </div>
              <div className="pt-5">
                <div className="font-bold text-[10px] text-slate-900">
                  {pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish)}
                </div>
                <div className="border-t border-slate-500 mt-1 pt-0.5 text-[9px] font-semibold text-slate-700">
                  {pickLang('প্রধান শিক্ষক', 'Headteacher')}
                  <br />
                  {schoolInfo.nameEnglish || 'Council Collegiate School and College'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
