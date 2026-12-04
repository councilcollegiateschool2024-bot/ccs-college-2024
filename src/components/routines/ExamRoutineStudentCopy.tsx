import React, { useMemo, useRef, useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { ExamRoutineItem, ExamRoutineMasterConfig, Student } from '../../types';
import { OfficialLogo } from '../OfficialLogo';
import { exportElementsBatchToPdf, exportElementToPdf } from '../../utils/pdfExport';
import {
  formatDateLocalized,
  formatTime12HourLocalized,
  getWeekdayName,
  localizeDigits,
} from '../../utils/dateUtils';
import { getClassNameLocalized, getSectionNameLocalized } from '../../data/translations';
import { Download, Printer, RefreshCw, AlertTriangle, Users, UserCheck, Search, Clock } from 'lucide-react';

interface ExamRoutineStudentCopyProps {
  examId: string;
  config?: ExamRoutineMasterConfig;
  /** When provided (e.g. Guardian/Student Portal), strictly locks UI to this student only. */
  restrictedStudentId?: string;
}

interface SingleStudentSheetProps {
  student: Student;
  examId: string;
  config?: ExamRoutineMasterConfig;
  isPublished: boolean;
  slotsForClass: ExamRoutineItem[];
  resolvedPhoto?: string;
}

const SingleStudentRoutineSheet: React.FC<SingleStudentSheetProps> = ({
  student,
  examId,
  config,
  isPublished,
  slotsForClass,
  resolvedPhoto,
}) => {
  const { schoolInfo, classes, exams, subjects, language, pickLang } = useSchool();

  const matchedExam = exams.find((e) => e.id === examId);
  const examNameTitle = config
    ? pickLang(config.examNameBangla, config.examNameEnglish)
    : matchedExam
    ? pickLang(matchedExam.nameBangla, matchedExam.nameEnglish || matchedExam.nameBangla)
    : pickLang('টার্ম ও বার্ষিক পরীক্ষা', 'Term Examination');

  const sessionText = config?.session || student.session || schoolInfo.currentSession || '2026';
  const classStatus = config?.classStatuses?.[student.classId];
  const isClassStopped = isPublished && (classStatus?.status === 'off' || classStatus?.status === 'postponed');

  const classFee = isPublished ? (config?.examFee ?? config?.classFees?.[student.classId]) : undefined;
  const assignedRoom =
    config?.classRoomMap?.[student.classId] || config?.defaultRoomNo || slotsForClass[0]?.roomNo || 'Room 101';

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

  const instructions =
    language === 'bn'
      ? config?.instructionsBangla?.length
        ? config.instructionsBangla
        : [
            'পরীক্ষা শুরুর অন্তত ৩০ মিনিট পূর্বে পরীক্ষা কেন্দ্রে উপস্থিত হতে হবে।',
            'বৈধ প্রবেশপত্র (Admit Card) সাথে আনা বাধ্যতামূলক।',
            'পরীক্ষার হলে মোবাইল ফোন বা ইলেকট্রনিক ডিভাইস বহন সম্পূর্ণ নিষিদ্ধ।',
            'প্রশ্নপত্র ও উত্তরপত্রে সঠিক রোল নম্বর ও শ্রেণি পরিষ্কারভাবে লিখতে হবে।',
          ]
      : config?.instructionsEnglish?.length
      ? config.instructionsEnglish
      : [
          'Report to the examination center at least 30 minutes before the start time.',
          'Carrying the official Admit Card is mandatory for every exam.',
          'Mobile phones and electronic devices are strictly prohibited inside the exam hall.',
          'Write your Roll Number and Class clearly on the answer script.',
        ];

  const photoSafe =
    resolvedPhoto && !resolvedPhoto.includes('images.unsplash.com') ? resolvedPhoto : '';

  return (
    <div className="w-[794px] mx-auto bg-white text-slate-900 p-7 border border-slate-300 font-['Noto_Sans_Bengali','Hind_Siliguri',sans-serif]">
      {/* Header */}
      <div className="border-b-2 border-emerald-900 pb-3.5 mb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <OfficialLogo size={54} />
          <div>
            <h1 className="text-lg font-extrabold text-emerald-950 leading-tight">
              {schoolInfo.nameEnglish || 'Council Collegiate School and College'}
            </h1>
            <p className="text-xs font-bold text-slate-700">
              {schoolInfo.nameBangla} · {pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish)}
            </p>
            <p className="text-[10px] text-slate-600 tabular-nums">
              School Code: {schoolInfo.schoolCode} · EMIS: {schoolInfo.emisCode}
              {config?.routineCode ? ` · ${config.routineCode} (v${config.publishedVersion || config.currentVersion || 1})` : ''}
            </p>
          </div>
        </div>

        <div className="text-right">
          <div className="text-sm font-black tracking-wide text-emerald-950 uppercase">
            STUDENT EXAMINATION ROUTINE
          </div>
          <div className="text-xs font-bold text-slate-800">{examNameTitle}</div>
          <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
            {pickLang('শিক্ষাবর্ষ:', 'Session:')} {localizeDigits(sessionText, language)}
          </div>
        </div>
      </div>

      {/* Individual Student Identity Block (Zero Mixing) */}
      <div className="border border-slate-300 bg-slate-50/60 p-3.5 mb-4 flex items-center justify-between gap-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs flex-1">
          <div>
            <span className="text-slate-500 font-medium">
              {pickLang('শিক্ষার্থীর নাম:', 'Student Name:')}{' '}
            </span>
            <span className="font-bold text-slate-900">
              {pickLang(student.nameBangla, student.nameEnglish || student.nameBangla)}
            </span>
          </div>
          <div className="tabular-nums">
            <span className="text-slate-500 font-medium">
              {pickLang('শিক্ষার্থী আইডি:', 'Student ID:')}{' '}
            </span>
            <span className="font-bold font-mono text-slate-900">{student.admissionNo}</span>
          </div>
          <div>
            <span className="text-slate-500 font-medium">{pickLang('শ্রেণি:', 'Class:')} </span>
            <span className="font-bold text-emerald-950">
              {getClassNameLocalized(student.classId, language, classes)}
            </span>
          </div>
          <div className="tabular-nums">
            <span className="text-slate-500 font-medium">
              {pickLang('শাখা ও রোল নং:', 'Section & Roll:')}{' '}
            </span>
            <span className="font-bold text-slate-900">
              {getSectionNameLocalized(student.section, language)} ·{' '}
              {pickLang('রোল', 'Roll')} {localizeDigits(student.rollNo, language)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 font-medium">
              {pickLang('পরীক্ষা কেন্দ্র:', 'Exam Center:')}{' '}
            </span>
            <span className="font-semibold text-slate-800">
              {pickLang(
                config?.examCenterBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস',
                config?.examCenterEnglish || 'Council Collegiate School and College Campus'
              )}
            </span>
          </div>
          <div className="tabular-nums">
            <span className="text-slate-500 font-medium">
              {pickLang('কক্ষ ও প্রবেশের সময়:', 'Room & Entry:')}{' '}
            </span>
            <span className="font-semibold text-slate-800">
              {assignedRoom} ·{' '}
              {formatTime12HourLocalized(config?.entryTime || '09:30 AM', language)}
            </span>
          </div>
        </div>

        {/* Student Photo Box */}
        <div className="w-[74px] h-[88px] border border-slate-400 bg-white flex items-center justify-center overflow-hidden flex-shrink-0">
          {photoSafe ? (
            <img
              src={photoSafe}
              alt={student.nameEnglish || student.nameBangla}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-[10px] text-slate-400 font-semibold text-center px-1">
              {pickLang('ছবি', 'PHOTO')}
            </span>
          )}
        </div>
      </div>

      {/* Not Published Notice Banner */}
      {!isPublished ? (
        <div className="border border-dashed border-amber-400 bg-amber-50/70 rounded-lg p-8 text-center space-y-2 my-4">
          <Clock className="w-7 h-7 text-amber-700 mx-auto" />
          <div className="text-sm font-bold text-amber-950">
            {pickLang(
              `${getClassNameLocalized(student.classId, language, classes)}-এর পরীক্ষার রুটিন এখনো প্রকাশিত হয়নি`,
              `Exam routine for ${getClassNameLocalized(student.classId, language, classes)} has not been published yet`
            )}
          </div>
          <p className="text-xs text-amber-800 max-w-md mx-auto">
            {pickLang(
              'প্রধান শিক্ষকের চূড়ান্ত অনুমোদন ও প্রকাশনার পর এই শ্রেণির বিষয়ভিত্তিক পরীক্ষার রুটিন স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।',
              'Once approved and published by the Headteacher, the subject-wise examination schedule will appear here automatically.'
            )}
          </p>
        </div>
      ) : (
        <>
          {/* Class Off / Postpone Banner (if Option 1 active for this student's class) */}
          {isClassStopped && classStatus && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-300 text-rose-950 text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-700" />
                <span>
                  {classStatus.status === 'off'
                    ? pickLang(
                        `${getClassNameLocalized(student.classId, language, classes)}-এর পরীক্ষা সাময়িকভাবে বন্ধ ঘোষণা করা হয়েছে`,
                        `Examinations for ${getClassNameLocalized(student.classId, language, classes)} have been turned OFF`
                      )
                    : pickLang(
                        `${getClassNameLocalized(student.classId, language, classes)}-এর পরীক্ষা স্থগিত (Postponed) ঘোষণা করা হয়েছে`,
                        `Examinations for ${getClassNameLocalized(student.classId, language, classes)} have been POSTPONED`
                      )}
                </span>
              </div>
              <p className="text-[11px] text-rose-900">
                {pickLang('কার্যকর তারিখ:', 'Effective Date:')}{' '}
                <b>{formatDateLocalized(classStatus.effectiveDate, language)}</b> ·{' '}
                {pickLang('কারণ:', 'Reason:')} {classStatus.reason}
              </p>
            </div>
          )}

          {/* Student's Class-Only Subject Schedule Table */}
          <table className="w-full border-collapse border border-slate-400 text-xs">
            <thead>
              <tr className="bg-emerald-950 text-white">
                <th className="border border-slate-400 px-3 py-2 text-center w-12">
                  {pickLang('ক্রম', 'SL')}
                </th>
                <th className="border border-slate-400 px-3 py-2 text-center w-28">
                  {pickLang('তারিখ', 'Date')}
                </th>
                <th className="border border-slate-400 px-3 py-2 text-center w-24">
                  {pickLang('বার', 'Day')}
                </th>
                <th className="border border-slate-400 px-3 py-2 text-left">
                  {pickLang('বিষয়ের নাম', 'Subject Name')}
                </th>
                <th className="border border-slate-400 px-3 py-2 text-center w-24">
                  {pickLang('শুরুর সময়', 'Start Time')}
                </th>
                <th className="border border-slate-400 px-3 py-2 text-center w-24">
                  {pickLang('শেষের সময়', 'End Time')}
                </th>
                <th className="border border-slate-400 px-3 py-2 text-center w-20">
                  {pickLang('কক্ষ', 'Room')}
                </th>
              </tr>
            </thead>
            <tbody>
              {slotsForClass.length === 0 ? (
                <tr>
                  <td colSpan={7} className="border border-slate-400 p-6 text-center text-slate-500">
                    {pickLang(
                      'এই শ্রেণির জন্য নির্ধারিত পরীক্ষার বিষয় এখনো যুক্ত করা হয়নি।',
                      'No exam schedule slots found for this class yet.'
                    )}
                  </td>
                </tr>
              ) : (
                slotsForClass.map((slot, index) => {
                  const isStoppedSlot = slot.status === 'off' || slot.status === 'postponed';
                  return (
                    <tr
                      key={slot.id}
                      className={
                        isStoppedSlot
                          ? 'bg-rose-50/70'
                          : slot.isSpecialChanged
                          ? 'bg-amber-50/60'
                          : index % 2 === 1
                          ? 'bg-slate-50/70'
                          : 'bg-white'
                      }
                    >
                      <td className="border border-slate-400 px-2 py-2 text-center font-semibold tabular-nums">
                        {localizeDigits(index + 1, language)}
                      </td>
                      <td className="border border-slate-400 px-2 py-2 text-center font-bold tabular-nums">
                        <div>{formatDateLocalized(slot.date, language)}</div>
                        {slot.previousDate && slot.previousDate !== slot.date && (
                          <div className="text-[9px] text-slate-400 line-through">
                            {formatDateLocalized(slot.previousDate, language)}
                          </div>
                        )}
                      </td>
                      <td className="border border-slate-400 px-2 py-2 text-center font-semibold">
                        {getWeekdayName(slot.date, language)}
                      </td>
                      <td className="border border-slate-400 px-3 py-2 font-bold text-slate-900">
                        <span className={isStoppedSlot ? 'line-through text-rose-800' : ''}>
                          {getSubjectLabel(slot)}
                        </span>
                        {isStoppedSlot && (
                          <span className="ml-2 text-[10px] font-bold text-rose-700 uppercase">
                            ({slot.status === 'off' ? pickLang('বন্ধ', 'OFF') : pickLang('স্থগিত', 'POSTPONED')})
                          </span>
                        )}
                        {slot.isSpecialChanged && !isStoppedSlot && (
                          <span className="ml-2 text-[10px] font-bold text-amber-800">
                            ({pickLang('বিশেষ পরিবর্তিত সময়', 'Rescheduled')})
                          </span>
                        )}
                      </td>
                      <td className="border border-slate-400 px-2 py-2 text-center font-semibold tabular-nums">
                        {formatTime12HourLocalized(slot.startTime, language)}
                      </td>
                      <td className="border border-slate-400 px-2 py-2 text-center font-semibold tabular-nums">
                        {formatTime12HourLocalized(slot.endTime, language)}
                      </td>
                      <td className="border border-slate-400 px-2 py-2 text-center tabular-nums">
                        {slot.roomNo || assignedRoom}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </>
      )}

      {/* Fee Summary & Instructions & Signature */}
      <div className="mt-5 grid grid-cols-12 gap-4 pt-3 border-t border-slate-300 text-[11px]">
        <div className="col-span-8 space-y-2">
          {classFee !== undefined && (
            <div className="text-xs font-bold text-slate-800 tabular-nums">
              {pickLang('নির্ধারিত পরীক্ষার ফি:', 'Applicable Examination Fee:')}{' '}
              <span className="text-emerald-900">৳{localizeDigits(classFee, language)}</span>
            </div>
          )}
          <div>
            <div className="font-bold text-slate-900 mb-1">
              {pickLang('পরীক্ষার্থীর জন্য নির্দেশাবলি:', 'Instructions for Examinee:')}
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-[10.5px] text-slate-700">
              {instructions.map((ins, i) => (
                <li key={i}>{ins}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="col-span-4 flex flex-col justify-end text-center pt-6">
          <div className="font-bold text-xs text-slate-900">
            {pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish)}
          </div>
          <div className="border-t border-slate-600 mt-1 pt-1 text-[10.5px] font-semibold text-slate-700">
            {pickLang('প্রধান শিক্ষক', 'Headteacher')}
            <br />
            {schoolInfo.nameEnglish || 'Council Collegiate School and College'}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ExamRoutineStudentCopy: React.FC<ExamRoutineStudentCopyProps> = ({
  examId,
  config: propConfig,
  restrictedStudentId,
}) => {
  const {
    classes,
    students,
    studentPhotos,
    examRoutines,
    findClassRoutineConfig,
    exams,
    language,
    pickLang,
  } = useSchool();

  // Active students only
  const activeStudents = useMemo(
    () =>
      students.filter(
        (s) => !s.status || s.status === 'active'
      ),
    [students]
  );

  const lockedStudent = useMemo(() => {
    if (!restrictedStudentId) return undefined;
    return activeStudents.find((s) => s.id === restrictedStudentId) ||
      students.find((s) => s.id === restrictedStudentId);
  }, [restrictedStudentId, activeStudents, students]);

  const [selectedClassId, setSelectedClassId] = useState<string>(() => {
    if (lockedStudent) return lockedStudent.classId;
    return activeStudents[0]?.classId || 'class_5';
  });
  const [selectedSection, setSelectedSection] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');

  const [isExportingSingle, setIsExportingSingle] = useState(false);
  const [isExportingClassBatch, setIsExportingClassBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);

  const singleSheetRef = useRef<HTMLDivElement>(null);
  const batchContainerRef = useRef<HTMLDivElement>(null);

  const classStudents = useMemo(() => {
    if (lockedStudent) return [lockedStudent];
    return activeStudents
      .filter((s) => s.classId === selectedClassId)
      .filter((s) => selectedSection === 'ALL' || s.section === selectedSection)
      .filter((s) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          s.nameBangla.toLowerCase().includes(q) ||
          (s.nameEnglish || '').toLowerCase().includes(q) ||
          (s.admissionNo || '').toLowerCase().includes(q) ||
          String(s.rollNo).includes(q)
        );
      })
      .sort((a, b) => a.rollNo - b.rollNo);
  }, [lockedStudent, activeStudents, selectedClassId, selectedSection, searchQuery]);

  const currentStudent: Student | undefined = useMemo(() => {
    if (lockedStudent) return lockedStudent;
    return (
      classStudents.find((s) => s.id === selectedStudentId) || classStudents[0]
    );
  }, [lockedStudent, classStudents, selectedStudentId]);

  const resolveClassRoutine = (classId: string) => {
    const clsCfg = propConfig && (!propConfig.classId || propConfig.classId === classId)
      ? propConfig
      : findClassRoutineConfig(examId, classId);
    const isPublished = propConfig
      ? true
      : Boolean(clsCfg && (clsCfg.status === 'published' || clsCfg.publishedVersion));
    if (!isPublished) {
      return { config: clsCfg, isPublished: false, slots: [] as ExamRoutineItem[] };
    }
    const rawSlots =
      clsCfg?.publishedSlots && clsCfg.publishedSlots.length > 0
        ? clsCfg.publishedSlots
        : clsCfg?.slots && clsCfg.slots.length > 0 && propConfig
        ? clsCfg.slots
        : examRoutines.filter((r) => r.classId === classId && r.examId === examId);
    return {
      config: clsCfg,
      isPublished: true,
      slots: [...rawSlots].filter((s) => s.date).sort((a, b) => String(a.date).localeCompare(String(b.date))),
    };
  };

  const currentResolution = useMemo(
    () => (currentStudent ? resolveClassRoutine(currentStudent.classId) : { config: undefined, isPublished: false, slots: [] }),
    [currentStudent, propConfig, findClassRoutineConfig, examId, examRoutines]
  );

  const matchedExam = exams.find((e) => e.id === examId);
  const examSlug = (
    currentResolution.config?.examNameEnglish ||
    matchedExam?.nameEnglish ||
    'Exam'
  )
    .replace(/\s+/g, '_')
    .replace(/[^\w-]/g, '');

  const handleDownloadSinglePdf = async () => {
    if (!singleSheetRef.current || !currentStudent) return;
    setIsExportingSingle(true);
    try {
      const stuName = (currentStudent.nameEnglish || currentStudent.nameBangla)
        .replace(/\s+/g, '_')
        .replace(/[^\w\u0980-\u09FF_-]/g, '');
      await exportElementToPdf({
        element: singleSheetRef.current,
        filename: `CCS_Student_Routine_${stuName}_Roll_${currentStudent.rollNo}_${examSlug}.pdf`,
        orientation: 'portrait',
        format: 'a4',
        pixelRatio: 2,
        quality: 0.98,
        margin: 5,
      });
    } finally {
      setIsExportingSingle(false);
    }
  };

  const handleDownloadClassAllPdf = async () => {
    if (!batchContainerRef.current || classStudents.length === 0) return;
    setIsExportingClassBatch(true);
    setBatchProgress({ done: 0, total: classStudents.length });
    try {
      await new Promise((r) => setTimeout(r, 120));
      const nodes = Array.from(
        batchContainerRef.current.querySelectorAll<HTMLElement>('[data-batch-student-card="true"]')
      );
      const clsName = getClassNameLocalized(selectedClassId, 'en', classes).replace(/\s+/g, '_');
      await exportElementsBatchToPdf({
        elements: nodes,
        filename: `CCS_Class_${clsName}_All_Students_Routine_${examSlug}.pdf`,
        orientation: 'portrait',
        format: 'a4',
        pixelRatio: 1.75,
        quality: 0.95,
        margin: 5,
        onProgress: (done, total) => setBatchProgress({ done, total }),
      });
    } finally {
      setIsExportingClassBatch(false);
      setBatchProgress(null);
    }
  };

  const handlePrintPortrait = () => {
    const styleId = 'ccs-temp-portrait-print-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `
      @media print {
        @page { size: A4 portrait; margin: 6mm; }
      }
    `;
    window.print();
    setTimeout(() => {
      styleEl?.remove();
    }, 1000);
  };

  const uniqueSections = useMemo(() => {
    const set = new Set<string>();
    activeStudents
      .filter((s) => s.classId === selectedClassId)
      .forEach((s) => {
        if (s.section) set.add(s.section);
      });
    return Array.from(set);
  }, [activeStudents, selectedClassId]);

  return (
    <div className="space-y-4">
      {/* Control Toolbar (Hidden in Print & PDF) */}
      <div
        data-pdf-ignore="true"
        className="no-print bg-white border border-slate-200 rounded-xl p-4 space-y-3"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-800" />
              <span>
                {pickLang(
                  "শিক্ষার্থী কপি — একক শিক্ষার্থীর পরীক্ষার রুটিন (A4 Portrait)",
                  "Student's Copy — Individual Examination Routine (A4 Portrait)"
                )}
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              {lockedStudent
                ? pickLang(
                    'শুধুমাত্র নির্বাচিত শিক্ষার্থীর নিজস্ব শ্রেণির প্রকাশিত পরীক্ষার সময়সূচি প্রদর্শিত হচ্ছে।',
                    'Strictly isolated to the linked student and their published class examination schedule.'
                  )
                : pickLang(
                    'প্রতিটি শ্রেণির নিজস্ব প্রকাশিত রুটিন আলাদাভাবে প্রদর্শিত হয়—অন্য কোনো শ্রেণির তথ্য মিশ্রিত হবে না।',
                    'Displays strictly the published routine for each student’s own class without cross-class mixing.'
                  )}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={!currentStudent || isExportingSingle || !currentResolution.isPublished}
              onClick={handleDownloadSinglePdf}
              className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isExportingSingle ? (
                <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
              ) : (
                <Download className="w-4 h-4 text-amber-300" />
              )}
              <span>
                {isExportingSingle
                  ? pickLang('PDF তৈরি হচ্ছে...', 'Generating PDF...')
                  : pickLang('একক PDF ডাউনলোড (Portrait)', 'Download Individual PDF')}
              </span>
            </button>

            {!lockedStudent && classStudents.length > 0 && (
              <button
                type="button"
                disabled={isExportingClassBatch || !currentResolution.isPublished}
                onClick={handleDownloadClassAllPdf}
                className="min-h-[44px] px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isExportingClassBatch ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                ) : (
                  <Users className="w-4 h-4 text-amber-300" />
                )}
                <span>
                  {isExportingClassBatch && batchProgress
                    ? pickLang(
                        `PDF তৈরি হচ্ছে (${localizeDigits(batchProgress.done, 'bn')}/${localizeDigits(batchProgress.total, 'bn')})`,
                        `Exporting (${batchProgress.done}/${batchProgress.total})...`
                      )
                    : pickLang(
                        `শ্রেণির সকল শিক্ষার্থীর PDF (${localizeDigits(classStudents.length, 'bn')} জন)`,
                        `Download Class All Students PDF (${classStudents.length})`
                      )}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={!currentStudent || !currentResolution.isPublished}
              onClick={handlePrintPortrait}
              className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-emerald-800" />
              <span>{pickLang('প্রিন্ট (Portrait)', 'Print (Portrait)')}</span>
            </button>
          </div>
        </div>

        {/* Selector Filters (Hidden when locked to 1 student in Guardian/Student Portal) */}
        {!lockedStudent && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('শ্রেণি নির্বাচন', 'Select Class')}
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setSelectedSection('ALL');
                  setSelectedStudentId('');
                }}
                className="w-full min-h-[40px] px-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 font-bold"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getClassNameLocalized(c, language, classes)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('শাখা (Section)', 'Section')}
              </label>
              <select
                value={selectedSection}
                onChange={(e) => {
                  setSelectedSection(e.target.value);
                  setSelectedStudentId('');
                }}
                className="w-full min-h-[40px] px-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 font-bold"
              >
                <option value="ALL">{pickLang('সকল শাখা', 'All Sections')}</option>
                {uniqueSections.map((sec) => (
                  <option key={sec} value={sec}>
                    {getSectionNameLocalized(sec, language)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('শিক্ষার্থী খুঁজুন', 'Search Student')}
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={pickLang('নাম বা রোল...', 'Name or roll...')}
                  className="w-full min-h-[40px] pl-8 pr-2.5 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('নির্বাচিত শিক্ষার্থী', 'Selected Student')}
              </label>
              <select
                value={currentStudent?.id || ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 font-bold"
              >
                {classStudents.length === 0 ? (
                  <option value="">{pickLang('কোনো শিক্ষার্থী নেই', 'No students found')}</option>
                ) : (
                  classStudents.map((stu) => (
                    <option key={stu.id} value={stu.id}>
                      {pickLang('রোল', 'Roll')} {localizeDigits(stu.rollNo, language)} —{' '}
                      {pickLang(stu.nameBangla, stu.nameEnglish || stu.nameBangla)}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Preview Sheet (Scrollable on Mobile so 794px A4 Portrait stays crisp & unclipped) */}
      {currentStudent ? (
        <div className="bg-slate-100 border border-slate-200 rounded-xl p-2 sm:p-4 overflow-x-auto print:bg-white print:border-none print:p-0 print:overflow-visible">
          <div ref={singleSheetRef} data-testid="student-copy-sheet">
            <SingleStudentRoutineSheet
              student={currentStudent}
              examId={examId}
              config={currentResolution.config}
              isPublished={currentResolution.isPublished}
              slotsForClass={currentResolution.slots}
              resolvedPhoto={studentPhotos[currentStudent.id] || currentStudent.photoUrl}
            />
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
          {pickLang(
            'নির্বাচিত শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।',
            'No active students found in the selected class.'
          )}
        </div>
      )}

      {/* Offscreen DOM Container for Class-Wise All Students Batch Multi-Page PDF Export */}
      {!lockedStudent && classStudents.length > 0 && currentResolution.isPublished && (
        <div
          ref={batchContainerRef}
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '-99999px',
            top: 0,
            pointerEvents: 'none',
            zIndex: -1,
          }}
        >
          {classStudents.map((stu) => {
            const res = resolveClassRoutine(stu.classId);
            return (
              <div key={stu.id} data-batch-student-card="true">
                <SingleStudentRoutineSheet
                  student={stu}
                  examId={examId}
                  config={res.config}
                  isPublished={res.isPublished}
                  slotsForClass={res.slots}
                  resolvedPhoto={studentPhotos[stu.id] || stu.photoUrl}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
