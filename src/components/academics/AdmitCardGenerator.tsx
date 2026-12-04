import React, { useState, useEffect, useMemo } from 'react';
import jsPDF from 'jspdf';
import { getElementImageDataUrl } from '../../utils/pdfExport';
import { useSchool } from '../../context/SchoolContext';
import { AdmitCardRecord, ExamRoutineItem } from '../../types';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
} from '../../data/translations';
import {
  localizeDigits,
  getWeekdayName,
  formatTime12HourLocalized,
} from '../../utils/dateUtils';
import { OfficialLogo } from '../OfficialLogo';
import { HeadteacherSignatureBlock } from '../common/HeadteacherSignatureBlock';
import {
  getAdmitCardsHistory,
  saveAdmitCardsBatch,
  deleteAdmitCardRecord,
  compressPassportPhoto,
} from '../../utils/idbStorage';
import {
  Printer,
  Download,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Eye,
  Trash2,
  User,
  Clock,
  Sparkles,
  Camera,
  Check,
  FileDown,
  Plus,
  CalendarPlus,
  Save,
  RotateCcw,
} from 'lucide-react';
import { VerticalMenuBox } from '../common/VerticalMenuBox';

const DEFAULT_INSTRUCTIONS_BN = [
  '১. পরীক্ষার্থীদের পরীক্ষার শুরুর অন্তত ৩০ মিনিট পূর্বে পরীক্ষা কক্ষে নিজ নিজ আসন গ্রহণ করতে হবে।',
  '২. এই প্রবেশপত্র ব্যতীত কোনো অবস্থাতেই পরীক্ষা কক্ষে প্রবেশের অনুমতি দেওয়া হবে না।',
  '৩. পরীক্ষা কক্ষে মোবাইল ফোন বা কোনো ধরনের অননুমোদিত সামগ্রী বহন সম্পূর্ণ নিষিদ্ধ।',
  '৪. উত্তরপত্রে রোল নম্বর, শ্রেণি ও অন্যান্য তথ্য সতর্কতার সাথে সঠিকভাবে লিখতে হবে।',
];

const DEFAULT_INSTRUCTIONS_EN = [
  '1. Examinees must take their assigned seats at least 30 minutes before the examination begins.',
  '2. Entry into the examination hall is strictly prohibited without this Admit Card.',
  '3. Mobile phones and unauthorized materials are strictly forbidden inside the exam hall.',
  '4. Write your Roll Number, Class, and Student ID accurately on the answer script cover.',
];

const normalizeTimeTo24h = (timeStr?: string): string => {
  if (!timeStr) return '10:00';
  const raw = timeStr.trim();
  const match12 = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let hour = parseInt(match12[1], 10);
    const min = match12[2];
    const period = match12[3].toUpperCase();
    if (period === 'PM' && hour < 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${min}`;
  }
  const match24 = raw.match(/^(\d{1,2}):(\d{2})/);
  if (match24) {
    return `${String(parseInt(match24[1], 10)).padStart(2, '0')}:${match24[2]}`;
  }
  return '10:00';
};

const addDaysSkippingFriday = (startDateStr: string, offsetDays: number): string => {
  const base = startDateStr ? new Date(`${startDateStr}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return new Date().toISOString().split('T')[0];
  let added = 0;
  const cursor = new Date(base);
  while (added < offsetDays || cursor.getDay() === 5) {
    if (cursor.getDay() !== 5 && added < offsetDays) {
      added += 1;
    }
    if (added < offsetDays || cursor.getDay() === 5) {
      cursor.setDate(cursor.getDate() + 1);
    }
  }
  return cursor.toISOString().split('T')[0];
};

const sortRoutineChronologically = (slots: ExamRoutineItem[]): ExamRoutineItem[] => {
  return [...slots].sort((a, b) => {
    const dateDiff = (a.date || '').localeCompare(b.date || '');
    if (dateDiff !== 0) return dateDiff;
    return normalizeTimeTo24h(a.startTime).localeCompare(normalizeTimeTo24h(b.startTime));
  });
};

const getAdmitClassCode = (classId: string): string => {
  if (classId === 'play') return 'PL';
  if (classId === 'nursery') return 'NU';
  const cleaned = classId.replace(/^class_/, '').toUpperCase();
  return /^\d+$/.test(cleaned) ? cleaned.padStart(2, '0') : cleaned.slice(0, 4);
};

const getExamTypeLabels = (term?: string): { bn: string; en: string } => {
  switch (term) {
    case 'first_terminal':
      return { bn: '১ম সাময়িক পরীক্ষা', en: 'First Terminal Exam' };
    case 'second_terminal':
      return { bn: '২য় সাময়িক পরীক্ষা', en: 'Second Terminal Exam' };
    case 'half_yearly':
      return { bn: 'অর্ধ-বার্ষিক পরীক্ষা', en: 'Half Yearly Exam' };
    case 'annual':
      return { bn: 'বার্ষিক / চূড়ান্ত পরীক্ষা', en: 'Annual / Final Exam' };
    case 'pre_test':
      return { bn: 'প্রাক-নির্বাচনী পরীক্ষা', en: 'Pre-Test Exam' };
    case 'test':
      return { bn: 'নির্বাচনী পরীক্ষা', en: 'Test Exam' };
    case 'model_test':
      return { bn: 'মডেল টেস্ট', en: 'Model Test' };
    default:
      return { bn: 'প্রাতিষ্ঠানিক পরীক্ষা', en: 'Institutional Exam' };
  }
};

export const AdmitCardGenerator: React.FC = () => {
  const {
    students,
    guardianProfiles,
    classes,
    exams,
    subjects,
    getSubjectsForClassAndExam,
    examRoutines,
    findClassRoutineConfig,
    saveExamRoutineBatch,
    schoolInfo,
    currentRole,
    language,
    pickLang,
    formatNumLoc,
    formatDateLoc,
    updateStudent,
    feeReceipts,
    feeWaivers,
    approveFeeWaiver,
    studentPhotos,
    uploadStudentPhoto,
  } = useSchool();

  const isAdminOrHead = currentRole === 'headteacher' || currentRole === 'admin';
  const canEditRoutine =
    currentRole === 'admin' ||
    currentRole === 'headteacher' ||
    currentRole === 'assistant_headteacher' ||
    currentRole === 'teacher';

  const defaultCenterBn = `${schoolInfo.nameBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ'} ক্যাম্পাস, ${schoolInfo.addressBangla || 'কাউন্সিল বাজার, ১নং ধর্মগড়, রাণীশংকৈল, ঠাকুরগাঁও'}`;
  const defaultCenterEn = `${schoolInfo.nameEnglish || 'Council Collegiate School and College'} Campus, ${schoolInfo.addressEnglish || 'Council Bazar, No. 1 Dharmagarh, Ranishankail, Thakurgaon'}`;

  const [selectedClassId, setSelectedClassId] = useState<string>('class_5');
  const [selectedExamId, setSelectedExamId] = useState<string>(
    () => exams[0]?.id || 'exam-2026-term1'
  );
  const [sessionYear, setSessionYear] = useState<string>('2026');
  const [examCenter, setExamCenter] = useState<string>(
    language === 'bn' ? defaultCenterBn : defaultCenterEn
  );
  const [centerEdited, setCenterEdited] = useState<boolean>(false);
  const [startDate, setStartDate] = useState<string>('2026-04-15');
  const [endDate, setEndDate] = useState<string>('2026-04-30');
  const layoutMode = 'two_per_page' as const;
  const includeRoutine = true;
  const [selectedStudentId, setSelectedStudentId] = useState<string>('all');

  // Inline Exam Routine Editor state
  const [draftRoutineSlots, setDraftRoutineSlots] = useState<ExamRoutineItem[]>([]);
  const [routineDirty, setRoutineDirty] = useState<boolean>(false);
  const [isSavingRoutine, setIsSavingRoutine] = useState<boolean>(false);

  // Editable Special Instructions
  const [customInstructionsBn, setCustomInstructionsBn] = useState<string[]>(DEFAULT_INSTRUCTIONS_BN);
  const [customInstructionsEn, setCustomInstructionsEn] = useState<string[]>(DEFAULT_INSTRUCTIONS_EN);
  const [instructionsEdited, setInstructionsEdited] = useState<boolean>(false);

  const [generatedCards, setGeneratedCards] = useState<AdmitCardRecord[]>([]);
  const [archivedCards, setArchivedCards] = useState<AdmitCardRecord[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'generate' | 'preview' | 'archive'>('generate');
  const [actionMessage, setActionMessage] = useState<{ text: string; isError?: boolean } | null>(
    null
  );
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [downloadingCardId, setDownloadingCardId] = useState<string | null>(null);
  const [isBulkDownloading, setIsBulkDownloading] = useState<boolean>(false);
  const [pendingDeleteCardId, setPendingDeleteCardId] = useState<string | null>(null);

  useEffect(() => {
    if (!centerEdited) {
      setExamCenter(language === 'bn' ? defaultCenterBn : defaultCenterEn);
    }
  }, [language, centerEdited, defaultCenterBn, defaultCenterEn]);

  const currentExam = useMemo(
    () => exams.find((e) => e.id === selectedExamId) || exams[0],
    [exams, selectedExamId]
  );

  useEffect(() => {
    if (currentExam) {
      if (currentExam.startDate) setStartDate(currentExam.startDate);
      if (currentExam.endDate) setEndDate(currentExam.endDate);
      if (currentExam.session) setSessionYear(currentExam.session);
    }
  }, [currentExam]);

  const classRoutineCfg = useMemo(
    () => findClassRoutineConfig(selectedExamId, selectedClassId),
    [findClassRoutineConfig, selectedExamId, selectedClassId]
  );

  useEffect(() => {
    if (classRoutineCfg?.startDate) setStartDate(classRoutineCfg.startDate);
    if (classRoutineCfg?.endDate) setEndDate(classRoutineCfg.endDate);
    if (!instructionsEdited && classRoutineCfg?.instructionsBangla?.length) {
      setCustomInstructionsBn(classRoutineCfg.instructionsBangla);
    }
    if (!instructionsEdited && classRoutineCfg?.instructionsEnglish?.length) {
      setCustomInstructionsEn(classRoutineCfg.instructionsEnglish);
    }
  }, [classRoutineCfg, instructionsEdited]);

  // Match exam routine items strictly for (examId, classId), preferring published class routine config
  const moduleRoutineForClassAndExam = useMemo(() => {
    if (classRoutineCfg) {
      const hasPublished = classRoutineCfg.status === 'published' || Boolean(classRoutineCfg.publishedVersion);
      if (hasPublished && classRoutineCfg.publishedSlots && classRoutineCfg.publishedSlots.length > 0) {
        return sortRoutineChronologically(classRoutineCfg.publishedSlots);
      }
      if (canEditRoutine && classRoutineCfg.slots && classRoutineCfg.slots.length > 0) {
        return sortRoutineChronologically(classRoutineCfg.slots);
      }
    }
    const matched = examRoutines.filter((r) => {
      if (r.classId !== selectedClassId) return false;
      if (r.examId === selectedExamId) return true;
      if (
        !r.examId &&
        r.examName &&
        currentExam &&
        (r.examName === currentExam.nameBangla || r.examName === currentExam.nameEnglish)
      ) {
        return true;
      }
      return false;
    });
    return sortRoutineChronologically(matched);
  }, [classRoutineCfg, canEditRoutine, examRoutines, selectedClassId, selectedExamId, currentExam]);

  // Auto-sync draft routine whenever Class, Exam, or saved module routines update (unless actively dirty)
  useEffect(() => {
    setDraftRoutineSlots(moduleRoutineForClassAndExam);
    setRoutineDirty(false);
  }, [selectedClassId, selectedExamId, moduleRoutineForClassAndExam]);

  const classSubjects = useMemo(() => {
    try {
      const configured = getSubjectsForClassAndExam(selectedClassId, selectedExamId, false);
      if (configured && configured.length > 0) return configured;
    } catch {}
    return subjects.slice(0, 8);
  }, [getSubjectsForClassAndExam, selectedClassId, selectedExamId, subjects]);

  const loadArchive = async () => {
    try {
      const records = await getAdmitCardsHistory();
      setArchivedCards(records);
    } catch (err) {
      console.error('Failed to load admit card archive:', err);
    }
  };

  useEffect(() => {
    loadArchive();
  }, []);

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === selectedClassId && s.status === 'active')
        .sort((a, b) => a.rollNo - b.rollNo),
    [students, selectedClassId]
  );

  const headteacherDisplayName = pickLang(
    schoolInfo.headteacherNameBangla,
    schoolInfo.headteacherNameEnglish
  );
  const schoolDisplayName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);
  const schoolDisplayAddress = pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish);

  const activeInstructions =
    language === 'bn' ? customInstructionsBn : customInstructionsEn;

  const getSubjectLocalizedName = (subjectId?: string, fallbackName?: string): string => {
    const cfgMatch = classSubjects.find(
      (s) =>
        s.id === subjectId ||
        s.code === subjectId ||
        s.nameBangla === fallbackName ||
        s.nameEnglish === fallbackName
    );
    if (cfgMatch) return pickLang(cfgMatch.nameBangla, cfgMatch.nameEnglish);

    const subMatch = subjects.find(
      (s) =>
        s.id === subjectId ||
        s.nameBangla === fallbackName ||
        s.nameEnglish === fallbackName
    );
    if (subMatch) return pickLang(subMatch.nameBangla, subMatch.nameEnglish);

    return fallbackName || '—';
  };

  const getStudentParentNames = (card: AdmitCardRecord) => {
    const st = students.find((s) => s.id === card.studentId);
    const linkedGuardian = guardianProfiles.find((g) => g.studentId === card.studentId);

    const fatherBn = card.fatherNameBangla || st?.fatherNameBangla || st?.fatherName || '—';
    const fatherEn =
      card.fatherNameEnglish ||
      st?.fatherNameEnglish ||
      (linkedGuardian?.relation === 'father' ? linkedGuardian.nameEnglish : '') ||
      st?.fatherName ||
      '—';

    const motherBn = card.motherNameBangla || st?.motherNameBangla || st?.motherName || '—';
    const motherEn =
      card.motherNameEnglish ||
      st?.motherNameEnglish ||
      (linkedGuardian?.relation === 'mother' ? linkedGuardian.nameEnglish : '') ||
      st?.motherName ||
      '—';

    return {
      father: language === 'bn' ? fatherBn : fatherEn,
      mother: language === 'bn' ? motherBn : motherEn,
    };
  };

  // Routine editor actions
  const handleAddRoutineRow = () => {
    const firstSub = classSubjects[draftRoutineSlots.length % Math.max(1, classSubjects.length)];
    const lastDate =
      draftRoutineSlots.length > 0
        ? draftRoutineSlots[draftRoutineSlots.length - 1].date
        : startDate || new Date().toISOString().split('T')[0];
    const nextDate = addDaysSkippingFriday(lastDate, draftRoutineSlots.length > 0 ? 2 : 0);

    const newRow: ExamRoutineItem = {
      id: `er-${selectedExamId}-${selectedClassId}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      examId: selectedExamId,
      examName: currentExam ? pickLang(currentExam.nameBangla, currentExam.nameEnglish) : '',
      classId: selectedClassId,
      date: nextDate,
      dayName: getWeekdayName(nextDate, 'en'),
      startTime: '10:00',
      endTime: '13:00',
      subjectId: firstSub?.id || '',
      subjectName: firstSub?.nameEnglish || firstSub?.nameBangla || '',
      subjectBangla: firstSub?.nameBangla || '',
      subjectEnglish: firstSub?.nameEnglish || '',
      roomNo: `10${(draftRoutineSlots.length % 4) + 1}`,
    };
    setDraftRoutineSlots((prev) => sortRoutineChronologically([...prev, newRow]));
    setRoutineDirty(true);
  };

  const handlePopulateFromClassSubjects = () => {
    if (classSubjects.length === 0) return;
    const baseDate = startDate || new Date().toISOString().split('T')[0];
    let currentCursor = baseDate;
    const built: ExamRoutineItem[] = classSubjects.map((sub, idx) => {
      if (idx === 0) {
        currentCursor = addDaysSkippingFriday(baseDate, 0);
      } else {
        currentCursor = addDaysSkippingFriday(currentCursor, 1);
      }
      return {
        id: `er-${selectedExamId}-${selectedClassId}-${sub.id}-${idx}`,
        examId: selectedExamId,
        examName: currentExam ? pickLang(currentExam.nameBangla, currentExam.nameEnglish) : '',
        classId: selectedClassId,
        date: currentCursor,
        dayName: getWeekdayName(currentCursor, 'en'),
        startTime: '10:00',
        endTime: '13:00',
        subjectId: sub.id,
        subjectName: sub.nameEnglish || sub.nameBangla,
        subjectBangla: sub.nameBangla,
        subjectEnglish: sub.nameEnglish,
        roomNo: '101',
      };
    });
    setDraftRoutineSlots(built);
    setRoutineDirty(true);
    setActionMessage({
      text: pickLang(
        `${formatNumLoc(built.length)}টি বিষয়ের রুটিন তালিকা থেকে তৈরি হয়েছে। সংরক্ষণ বা প্রবেশপত্র তৈরি করুন।`,
        `Populated ${built.length} subjects from class curriculum. Save or generate Admit Cards.`
      ),
      isError: false,
    });
  };

  const handleUpdateRoutineRow = (
    rowId: string,
    patch: Partial<ExamRoutineItem>
  ) => {
    setDraftRoutineSlots((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const nextRow = { ...row, ...patch };
        if (patch.date) {
          nextRow.dayName = getWeekdayName(patch.date, 'en');
        }
        return nextRow;
      })
    );
    setRoutineDirty(true);
  };

  const handleDeleteRoutineRow = (rowId: string) => {
    setDraftRoutineSlots((prev) => prev.filter((r) => r.id !== rowId));
    setRoutineDirty(true);
  };

  const handleSyncFromModule = () => {
    setDraftRoutineSlots(moduleRoutineForClassAndExam);
    setRoutineDirty(false);
    setActionMessage({
      text:
        moduleRoutineForClassAndExam.length > 0
          ? pickLang(
              `পরীক্ষার রুটিন মডিউল থেকে ${formatNumLoc(moduleRoutineForClassAndExam.length)}টি বিষয় লোড হয়েছে।`,
              `Synced ${moduleRoutineForClassAndExam.length} subjects from Examination Routine Module.`
            )
          : pickLang(
              'এই শ্রেণি ও পরীক্ষার জন্য রুটিন মডিউলে কোনো নির্ধারিত রুটিন পাওয়া যায়নি।',
              'No pre-saved routine found in Examination Routine Module for this class and exam.'
            ),
      isError: false,
    });
  };

  const handleSaveRoutineToModule = async (quiet = false): Promise<ExamRoutineItem[]> => {
    const validSlots = sortRoutineChronologically(
      draftRoutineSlots.filter(
        (s) => s.date && (s.subjectName?.trim() || s.subjectBangla?.trim() || s.subjectEnglish?.trim())
      )
    );
    setIsSavingRoutine(true);
    try {
      const res = await saveExamRoutineBatch(
        selectedExamId,
        selectedClassId,
        validSlots,
        currentExam?.nameEnglish || currentExam?.nameBangla
      );
      setRoutineDirty(false);
      if (!quiet) {
        setActionMessage({ text: res.message, isError: !res.success });
      }
      return validSlots;
    } finally {
      setIsSavingRoutine(false);
    }
  };

  const handleGenerate = async () => {
    if (!startDate || !endDate) {
      setActionMessage({
        text: pickLang(
          'সতর্কতা: পরীক্ষার শুরুর ও শেষের তারিখ নির্ধারণ করুন!',
          'Warning: Please set examination start and end dates!'
        ),
        isError: true,
      });
      return;
    }
    if (classStudents.length === 0) {
      setActionMessage({
        text: pickLang(
          'সতর্কতা: নির্বাচিত শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি!',
          'Warning: No active students found in the selected class!'
        ),
        isError: true,
      });
      return;
    }

    setIsGenerating(true);
    setActionMessage(null);

    // Sync edited routine slots back into Examination Routine Module automatically
    let resolvedSlots = sortRoutineChronologically(
      draftRoutineSlots.filter(
        (s) => s.date && (s.subjectName?.trim() || s.subjectBangla?.trim() || s.subjectEnglish?.trim())
      )
    );
    if (routineDirty && canEditRoutine) {
      resolvedSlots = await handleSaveRoutineToModule(true);
    }

    const targetStudents =
      selectedStudentId === 'all'
        ? classStudents
        : classStudents.filter((s) => s.id === selectedStudentId);

    const classCode = getAdmitClassCode(selectedClassId);
    const examTypeLabels = getExamTypeLabels(currentExam?.term);
    const newCards: AdmitCardRecord[] = targetStudents.map((st) => {
      const rollPadded = String(st.rollNo).padStart(3, '0');
      const admitCardNo = `ADM-${sessionYear}-${classCode}-${rollPadded}`;
      const linkedGuardian = guardianProfiles.find((g) => g.studentId === st.id);

      return {
        id: `admit-${st.id}-${selectedExamId}-${sessionYear}`,
        admitCardNo,
        studentId: st.id,
        admissionNo: st.admissionNo || `ST-${rollPadded}`,
        dob: st.dob || '',
        studentNameBangla: st.nameBangla,
        studentNameEnglish: st.nameEnglish,
        fatherNameBangla: st.fatherNameBangla || st.fatherName || '',
        fatherNameEnglish:
          st.fatherNameEnglish ||
          (linkedGuardian?.relation === 'father' ? linkedGuardian.nameEnglish : '') ||
          st.fatherName ||
          '',
        motherNameBangla: st.motherNameBangla || st.motherName || '',
        motherNameEnglish:
          st.motherNameEnglish ||
          (linkedGuardian?.relation === 'mother' ? linkedGuardian.nameEnglish : '') ||
          st.motherName ||
          '',
        rollNo: st.rollNo,
        classId: selectedClassId,
        section: st.section || 'A',
        session: sessionYear,
        examId: selectedExamId,
        examNameBangla: currentExam?.nameBangla || 'সাময়িক পরীক্ষা',
        examNameEnglish: currentExam?.nameEnglish || 'Terminal Examination',
        examTypeBangla: examTypeLabels.bn,
        examTypeEnglish: examTypeLabels.en,
        startDate,
        endDate,
        examCenter: centerEdited ? examCenter : '',
        roomNo: `${100 + Math.ceil(st.rollNo / 25)}`,
        instructions: activeInstructions,
        includeRoutine,
        routineSlots: resolvedSlots,
        photoUrl: studentPhotos[st.id] || st.photoUrl,
        generatedAt: new Date().toISOString(),
        generatedBy: headteacherDisplayName,
      };
    });

    try {
      await saveAdmitCardsBatch(newCards);
      await loadArchive();
      setGeneratedCards(newCards);
      setActiveSubTab('preview');
      setActionMessage({
        text: pickLang(
          `সফল! ${formatNumLoc(newCards.length)} টি ডিজিটাল প্রবেশপত্র প্রস্তুত করা হয়েছে।`,
          `Success! Generated ${formatNumLoc(newCards.length)} digital admit cards.`
        ),
        isError: false,
      });
    } catch (err) {
      console.error(err);
      setActionMessage({
        text: pickLang('প্রবেশপত্র সংরক্ষণ করতে সমস্যা হয়েছে', 'Failed to save admit cards'),
        isError: true,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const confirmDeleteArchived = async () => {
    if (!pendingDeleteCardId) return;
    try {
      await deleteAdmitCardRecord(pendingDeleteCardId);
      await loadArchive();
      setActionMessage({
        text: pickLang('সংরক্ষিত প্রবেশপত্রটি মুছে ফেলা হয়েছে।', 'Archived admit card deleted.'),
        isError: false,
      });
    } catch (err) {
      console.error(err);
      setActionMessage({
        text: pickLang('প্রবেশপত্র মুছতে সমস্যা হয়েছে', 'Failed to delete admit card'),
        isError: true,
      });
    } finally {
      setPendingDeleteCardId(null);
    }
  };

  const handleUploadCardPhoto = async (
    studentId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!isAdminOrHead) return;
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setActionMessage({
        text: pickLang(
          'অনুগ্রহ করে ছবি ফরম্যাটের ফাইল (JPG, PNG, WebP) নির্বাচন করুন',
          'Please select a valid image file (JPG, PNG, WebP)'
        ),
        isError: true,
      });
      return;
    }

    try {
      setActionMessage({
        text: pickLang(
          'ছবি পাসপোর্ট মাপে ক্রপ ও অপ্টিমাইজ করা হচ্ছে...',
          'Cropping and optimizing passport photo...'
        ),
        isError: false,
      });
      const compressed = await compressPassportPhoto(file, 300, 360, 0.88);

      updateStudent(studentId, { photoUrl: compressed.dataUrl });
      await uploadStudentPhoto(studentId, compressed.dataUrl);

      setGeneratedCards((prev) =>
        prev.map((c) => (c.studentId === studentId ? { ...c, photoUrl: compressed.dataUrl } : c))
      );

      const updatedBatch = generatedCards.map((c) =>
        c.studentId === studentId ? { ...c, photoUrl: compressed.dataUrl } : c
      );
      if (updatedBatch.length > 0) {
        await saveAdmitCardsBatch(updatedBatch);
      }
      await loadArchive();

      setActionMessage({
        text: pickLang(
          'সফল! শিক্ষার্থীর পাসপোর্ট ছবি প্রবেশপত্রে আপডেট ও সংরক্ষণ করা হয়েছে।',
          'Success! Student photo updated and saved on the admit card.'
        ),
        isError: false,
      });
    } catch (err) {
      console.error('Failed to update student photo on admit card:', err);
      setActionMessage({
        text: pickLang(
          'ছবি আপলোড করতে ব্যর্থ হয়েছে। আবার চেষ্টা করুন।',
          'Failed to upload photo. Please try again.'
        ),
        isError: true,
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadSingleCardPDF = async (card: AdmitCardRecord) => {
    const cardEl = document.getElementById(`admit-card-${card.id}`);
    if (!cardEl) {
      setActionMessage({
        text: pickLang('প্রবেশপত্রের উপাদান খুঁজে পাওয়া যায়নি!', 'Admit card element not found!'),
        isError: true,
      });
      return;
    }

    const stName = pickLang(card.studentNameBangla, card.studentNameEnglish);
    setDownloadingCardId(card.id);
    setActionMessage({
      text: pickLang(
        `${stName} (রোল ${formatNumLoc(card.rollNo)})-এর প্রবেশপত্র PDF তৈরি হচ্ছে...`,
        `Generating PDF admit card for ${stName} (Roll ${card.rollNo})...`
      ),
      isError: false,
    });

    try {
      const imgData = await getElementImageDataUrl(cardEl, { pixelRatio: 3, quality: 0.98 });
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 297;
      const pageHeight = 210;
      const margin = 8;
      const maxPrintableWidth = pageWidth - margin * 2;
      const maxPrintableHeight = pageHeight - margin * 2;
      const originalW = cardEl.offsetWidth || 980;
      const originalH = cardEl.offsetHeight || 600;
      const naturalHeight = (originalH * maxPrintableWidth) / originalW;

      let drawWidth = maxPrintableWidth;
      let drawHeight = naturalHeight;
      if (drawHeight > maxPrintableHeight) {
        const scale = maxPrintableHeight / drawHeight;
        drawHeight = maxPrintableHeight;
        drawWidth = maxPrintableWidth * scale;
      }
      const posX = (pageWidth - drawWidth) / 2;
      const posY =
        drawHeight < maxPrintableHeight
          ? Math.max(margin, (pageHeight - drawHeight) / 2)
          : margin;

      pdf.addImage(imgData, 'PNG', posX, posY, drawWidth, drawHeight);

      const classCode = getAdmitClassCode(card.classId);
      const fileName = `AdmitCard_Class_${classCode}_Roll_${card.rollNo}.pdf`;
      pdf.save(fileName);

      setActionMessage({
        text: pickLang(
          `সফল! ${stName}-এর প্রবেশপত্র PDF ডাউনলোড সম্পন্ন হয়েছে (${fileName})।`,
          `Success! Admit card PDF downloaded for ${stName} (${fileName}).`
        ),
        isError: false,
      });
    } catch (err) {
      console.error('Failed to generate single admit card PDF:', err);
      setActionMessage({
        text: pickLang(
          'PDF তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
          'Failed to generate PDF. Please try again.'
        ),
        isError: true,
      });
    } finally {
      setDownloadingCardId(null);
    }
  };

  const handleDownloadBulkPDF = async () => {
    if (generatedCards.length === 0) {
      setActionMessage({
        text: pickLang('কোনো প্রবেশপত্র প্রস্তুত নেই!', 'No admit cards generated yet!'),
        isError: true,
      });
      return;
    }

    setIsBulkDownloading(true);
    setActionMessage({
      text: pickLang(
        `সকল প্রবেশপত্র PDF রূপান্তর শুরু হয়েছে (মোট ${formatNumLoc(generatedCards.length)} টি)... অনুগ্রহ করে অপেক্ষা করুন।`,
        `Converting ${formatNumLoc(generatedCards.length)} admit cards to PDF... Please wait.`
      ),
      isError: false,
    });

    try {
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 297;
      const pageHeight = 210;
      const margin = 8;
      const maxPrintableWidth = pageWidth - margin * 2;
      const maxPrintableHeight = pageHeight - margin * 2;

      const captureCard = async (card: AdmitCardRecord) => {
        const el = document.getElementById(`admit-card-${card.id}`);
        if (!el) return null;
        const img = await getElementImageDataUrl(el, { pixelRatio: 3, quality: 0.96 });
        const w = el.offsetWidth || 980;
        const h = el.offsetHeight || 600;
        const scaledH = (h * maxPrintableWidth) / w;
        return { img, scaledH };
      };

      let pageOpened = false;
      const addSinglePageCard = (captured: { img: string; scaledH: number }) => {
        if (pageOpened) pdf.addPage();
        pageOpened = true;
        let drawW = maxPrintableWidth;
        let drawH = captured.scaledH;
        if (drawH > maxPrintableHeight) {
          const scale = maxPrintableHeight / drawH;
          drawH = maxPrintableHeight;
          drawW = maxPrintableWidth * scale;
        }
        const posX = (pageWidth - drawW) / 2;
        const posY =
          drawH < maxPrintableHeight ? Math.max(margin, (pageHeight - drawH) / 2) : margin;
        pdf.addImage(captured.img, 'PNG', posX, posY, drawW, drawH);
      };

      let i = 0;
      const halfSlotHeight = 93; // Fixed 2 Admit Cards per A4 landscape page (210mm height)
      while (i < generatedCards.length) {
        const cap1 = await captureCard(generatedCards[i]);
        if (!cap1) {
          i += 1;
          continue;
        }
        const cap2 =
          i + 1 < generatedCards.length ? await captureCard(generatedCards[i + 1]) : null;

        if (pageOpened) pdf.addPage();
        pageOpened = true;

        const scale1 = cap1.scaledH > 0 ? Math.min(1, halfSlotHeight / cap1.scaledH) : 1;
        const w1 = maxPrintableWidth * scale1;
        const h1 = cap1.scaledH * scale1;
        const x1 = (pageWidth - w1) / 2;
        pdf.addImage(cap1.img, 'PNG', x1, margin, w1, h1);

        if (cap2) {
          pdf.setDrawColor(180, 180, 180);
          pdf.setLineDashPattern([2, 2], 0);
          pdf.line(margin, pageHeight / 2, pageWidth - margin, pageHeight / 2);

          const scale2 = cap2.scaledH > 0 ? Math.min(1, halfSlotHeight / cap2.scaledH) : 1;
          const w2 = maxPrintableWidth * scale2;
          const h2 = cap2.scaledH * scale2;
          const x2 = (pageWidth - w2) / 2;
          pdf.addImage(cap2.img, 'PNG', x2, pageHeight / 2 + 4, w2, h2);
          i += 2;
        } else {
          i += 1;
        }
      }

      const classCode = getAdmitClassCode(selectedClassId);
      const bulkFileName = `AdmitCards_Class_${classCode}_Exam_${sessionYear}.pdf`;
      pdf.save(bulkFileName);

      setActionMessage({
        text: pickLang(
          `সফল! ${formatNumLoc(generatedCards.length)} টি প্রবেশপত্রের PDF ডাউনলোড সম্পন্ন হয়েছে (${bulkFileName})।`,
          `Success! Downloaded bulk PDF with ${formatNumLoc(generatedCards.length)} admit cards (${bulkFileName}).`
        ),
        isError: false,
      });
    } catch (err) {
      console.error('Failed to generate bulk PDF:', err);
      setActionMessage({
        text: pickLang(
          'বাল্ক PDF ডাউনলোড তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
          'Failed to generate bulk PDF. Please try again.'
        ),
        isError: true,
      });
    } finally {
      setIsBulkDownloading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Action Message Toast */}
      {actionMessage && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between no-print shadow-sm ${
            actionMessage.isError
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMessage.isError ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span>{actionMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-xs opacity-70 hover:opacity-100 cursor-pointer px-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Header & Sub-Tabs */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-800 text-white flex items-center justify-center font-bold flex-shrink-0">
            <Sparkles className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {pickLang('স্বয়ংক্রিয় ডিজিটাল প্রবেশপত্র প্রস্তুতকারী', 'Automated Admit Card Maker')}
            </h2>
            <p className="text-xs text-slate-500">
              {pickLang(
                'স্কুলের একক অফিসিয়াল লোগো, শিক্ষার্থীর ছবি ও সম্পূর্ণ পরীক্ষার রুটিনসহ একক বা শ্রেণিভিত্তিক প্রবেশপত্র',
                'Generate and print class-wide or individual admit cards with official logo, student photo & complete exam routine'
              )}
            </p>
          </div>
        </div>

        {generatedCards.length > 0 && activeSubTab === 'preview' && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span>{pickLang('প্রিন্ট / PDF', 'Print / PDF')}</span>
            </button>
          </div>
        )}
      </div>

      <VerticalMenuBox
        compact
        activeId={activeSubTab}
        ariaLabel={pickLang('প্রবেশপত্র মেনু', 'Admit Card Menu')}
        items={[
          {
            id: 'generate',
            label: pickLang('সেটিংস ও রুটিন জেনারেটর', 'Configure & Exam Routine'),
            icon: Sparkles,
            onClick: () => setActiveSubTab('generate'),
          },
          {
            id: 'preview',
            label: pickLang('প্রিভিউ ও প্রিন্ট / PDF', 'Preview & Print / PDF'),
            icon: Eye,
            meta: formatNumLoc(generatedCards.length),
            disabled: generatedCards.length === 0,
            onClick: () => setActiveSubTab('preview'),
          },
          {
            id: 'archive',
            label: pickLang('আর্কাইভ তালিকা', 'Archive History'),
            icon: Clock,
            meta: formatNumLoc(archivedCards.length),
            onClick: () => {
              loadArchive();
              setActiveSubTab('archive');
            },
          },
        ]}
      />

      {/* SUB-TAB 1: GENERATE CONFIGURATION + INLINE EXAM ROUTINE EDITOR */}
      {activeSubTab === 'generate' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-6 no-print">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {/* Class Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {pickLang('শ্রেণি নির্বাচন করুন *', 'Select Class *')}
              </label>
              <select
                data-testid="admit-class-select"
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setSelectedStudentId('all');
                }}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getClassNameLocalized(c.id, language, classes)}
                  </option>
                ))}
              </select>
            </div>

            {/* Exam Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {pickLang('পরীক্ষা নির্বাচন করুন *', 'Select Exam *')}
              </label>
              <select
                data-testid="admit-exam-select"
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {pickLang(ex.nameBangla, ex.nameEnglish)} ({localizeDigits(ex.session, language)})
                  </option>
                ))}
              </select>
            </div>

            {/* Session Year */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {pickLang('শিক্ষাবর্ষ *', 'Academic Session *')}
              </label>
              <input
                type="text"
                value={sessionYear}
                onChange={(e) => setSessionYear(e.target.value)}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl font-mono font-bold"
                placeholder="2026"
              />
            </div>

            {/* Student Scope */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {pickLang('শিক্ষার্থী নির্বাচন *', 'Student Scope *')}
              </label>
              <select
                data-testid="admit-student-select"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
              >
                <option value="all">
                  {pickLang(
                    `পুরো শ্রেণির সকল শিক্ষার্থী (${formatNumLoc(classStudents.length)} জন)`,
                    `All Students in Class (${formatNumLoc(classStudents.length)})`
                  )}
                </option>
                {classStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    {pickLang('রোল', 'Roll')} {formatNumLoc(st.rollNo)}:{' '}
                    {pickLang(st.nameBangla, st.nameEnglish)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {pickLang('পরীক্ষা শুরুর তারিখ *', 'Exam Start Date *')}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {pickLang('পরীক্ষা শেষের তারিখ *', 'Exam End Date *')}
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {pickLang('পরীক্ষা কেন্দ্র *', 'Examination Center *')}
              </label>
              <input
                type="text"
                value={examCenter}
                onChange={(e) => {
                  setExamCenter(e.target.value);
                  setCenterEdited(true);
                }}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          {/* Inline Subject-wise Exam Routine Editor (Synced with Examination Routine Module) */}
          {includeRoutine && (
            <div
              data-testid="admit-routine-editor"
              className="bg-emerald-50/35 border border-emerald-200 rounded-2xl p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xs sm:text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                      <CalendarPlus className="w-4 h-4 text-emerald-800" />
                      <span>
                        {pickLang(
                          `পরীক্ষার বিষয়ভিত্তিক রুটিন (${getClassNameLocalized(selectedClassId, language, classes)})`,
                          `Subject-wise Exam Routine (${getClassNameLocalized(selectedClassId, language, classes)})`
                        )}
                      </span>
                    </h3>
                    {classRoutineCfg && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border tabular-nums ${
                          classRoutineCfg.status === 'published' || Boolean(classRoutineCfg.publishedVersion)
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                            : 'bg-amber-100 text-amber-900 border-amber-300'
                        }`}
                      >
                        {classRoutineCfg.status === 'published' || Boolean(classRoutineCfg.publishedVersion)
                          ? pickLang(
                              `প্রকাশিত রুটিন সংযুক্ত (${classRoutineCfg.routineCode || ''} v${classRoutineCfg.publishedVersion || classRoutineCfg.currentVersion || 1})`,
                              `Published Routine Synced (${classRoutineCfg.routineCode || ''} v${classRoutineCfg.publishedVersion || classRoutineCfg.currentVersion || 1})`
                            )
                          : pickLang(
                              `খসড়া / অনুমোদন অপেক্ষমাণ (v${classRoutineCfg.currentVersion || 1})`,
                              `Draft / Pending Approval (v${classRoutineCfg.currentVersion || 1})`
                            )}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {pickLang(
                      'এই রুটিনটি শ্রেণির সকল শিক্ষার্থীর প্রবেশপত্রে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে এবং রুটিন মডিউলের সাথে সিঙ্ক থাকবে।',
                      'Applies automatically to every student in this class and stays synced with the Examination Routine Module.'
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="admit-sync-routine-btn"
                    onClick={handleSyncFromModule}
                    className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{pickLang('রুটিন মডিউল থেকে লোড', 'Sync from Module')}</span>
                  </button>

                  {canEditRoutine && (
                    <>
                      <button
                        type="button"
                        data-testid="admit-populate-subjects-btn"
                        onClick={handlePopulateFromClassSubjects}
                        className="px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                        <span>{pickLang('শ্রেণির বিষয় থেকে তৈরি', 'Auto-Fill Class Subjects')}</span>
                      </button>

                      <button
                        type="button"
                        data-testid="admit-add-routine-row-btn"
                        onClick={handleAddRoutineRow}
                        className="px-2.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-amber-300" />
                        <span>{pickLang('বিষয় যোগ করুন', 'Add Subject Row')}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSavingRoutine}
                        data-testid="admit-save-routine-btn"
                        onClick={() => handleSaveRoutineToModule(false)}
                        className="px-2.5 py-1.5 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>
                          {isSavingRoutine
                            ? pickLang('সংরক্ষণ হচ্ছে...', 'Saving...')
                            : pickLang('রুটিন সংরক্ষণ করুন', 'Save Routine')}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {draftRoutineSlots.length === 0 ? (
                <div className="bg-white rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                  {pickLang(
                    'এই শ্রেণি ও পরীক্ষার জন্য এখনও কোনো রুটিন যুক্ত করা হয়নি। প্রবেশপত্রে রুটিন টেবিল দেখাতে "বিষয় যোগ করুন" অথবা "শ্রেণির বিষয় থেকে তৈরি" বাটনে ক্লিক করুন (রুটিন না থাকলে প্রবেশপত্রে কোনো খালি টেবিল দেখাবে না)।',
                    'No exam routine subjects added for this class & exam yet. Click "Add Subject Row" or "Auto-Fill Class Subjects" to include a schedule (if empty, no blank routine table will appear on the Admit Card).'
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
                  <table className="w-full text-xs border-collapse min-w-[640px]">
                    <thead className="bg-slate-100 text-slate-700 font-bold">
                      <tr>
                        <th className="p-2 text-left">{pickLang('পরীক্ষার তারিখ', 'Exam Date')}</th>
                        <th className="p-2 text-left">{pickLang('বার', 'Day')}</th>
                        <th className="p-2 text-left">{pickLang('বিষয়ের নাম', 'Subject')}</th>
                        <th className="p-2 text-left">{pickLang('শুরুর সময়', 'Start Time')}</th>
                        <th className="p-2 text-left">{pickLang('শেষের সময়', 'End Time')}</th>
                        <th className="p-2 text-left">{pickLang('কক্ষ', 'Room')}</th>
                        {canEditRoutine && (
                          <th className="p-2 text-center w-12">{pickLang('মুছুন', 'Del')}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {draftRoutineSlots.map((slot) => {
                        const matchingSubjectId =
                          classSubjects.find(
                            (cs) =>
                              cs.id === slot.subjectId ||
                              cs.nameBangla === slot.subjectName ||
                              cs.nameEnglish === slot.subjectName
                          )?.id || '';

                        return (
                          <tr key={slot.id} className="hover:bg-slate-50/70">
                            <td className="p-1.5">
                              <input
                                type="date"
                                value={slot.date}
                                disabled={!canEditRoutine}
                                onChange={(e) =>
                                  handleUpdateRoutineRow(slot.id, { date: e.target.value })
                                }
                                className="px-2 py-1 border border-slate-300 rounded-lg text-xs font-mono bg-white"
                              />
                            </td>
                            <td className="p-1.5 font-semibold text-slate-700 whitespace-nowrap">
                              {getWeekdayName(slot.date, language)}
                            </td>
                            <td className="p-1.5 min-w-[170px]">
                              {classSubjects.length > 0 && (
                                <select
                                  value={matchingSubjectId || '__custom__'}
                                  disabled={!canEditRoutine}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === '__custom__') return;
                                    const chosen = classSubjects.find((s) => s.id === val);
                                    if (chosen) {
                                      handleUpdateRoutineRow(slot.id, {
                                        subjectId: chosen.id,
                                        subjectName: chosen.nameEnglish || chosen.nameBangla,
                                        subjectBangla: chosen.nameBangla,
                                        subjectEnglish: chosen.nameEnglish,
                                      });
                                    }
                                  }}
                                  className="w-full px-2 py-1 border border-slate-300 rounded-lg text-xs font-bold bg-white"
                                >
                                  {classSubjects.map((sub) => (
                                    <option key={sub.id} value={sub.id}>
                                      {pickLang(sub.nameBangla, sub.nameEnglish)}
                                    </option>
                                  ))}
                                  <option value="__custom__">
                                    {pickLang('নিজস্ব বিষয় লিখুন...', 'Custom Subject Name...')}
                                  </option>
                                </select>
                              )}
                              {(!matchingSubjectId || classSubjects.length === 0) && (
                                <input
                                  type="text"
                                  value={slot.subjectName}
                                  disabled={!canEditRoutine}
                                  onChange={(e) =>
                                    handleUpdateRoutineRow(slot.id, {
                                      subjectName: e.target.value,
                                      subjectBangla: e.target.value,
                                      subjectEnglish: e.target.value,
                                    })
                                  }
                                  placeholder={pickLang('বিষয়ের নাম লিখুন', 'Subject name')}
                                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded-lg text-xs"
                                />
                              )}
                            </td>
                            <td className="p-1.5">
                              <input
                                type="time"
                                value={normalizeTimeTo24h(slot.startTime)}
                                disabled={!canEditRoutine}
                                onChange={(e) =>
                                  handleUpdateRoutineRow(slot.id, { startTime: e.target.value })
                                }
                                className="px-2 py-1 border border-slate-300 rounded-lg text-xs font-mono bg-white"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="time"
                                value={normalizeTimeTo24h(slot.endTime)}
                                disabled={!canEditRoutine}
                                onChange={(e) =>
                                  handleUpdateRoutineRow(slot.id, { endTime: e.target.value })
                                }
                                className="px-2 py-1 border border-slate-300 rounded-lg text-xs font-mono bg-white"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="text"
                                value={slot.roomNo || ''}
                                disabled={!canEditRoutine}
                                onChange={(e) =>
                                  handleUpdateRoutineRow(slot.id, { roomNo: e.target.value })
                                }
                                className="w-16 px-2 py-1 border border-slate-300 rounded-lg text-xs font-mono text-center bg-white"
                                placeholder="101"
                              />
                            </td>
                            {canEditRoutine && (
                              <td className="p-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRoutineRow(slot.id)}
                                  className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                                  title={pickLang('সারি মুছুন', 'Remove Row')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Special Instructions Customization */}
          <details className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
            <summary className="cursor-pointer font-bold text-slate-800 select-none">
              {pickLang(
                'বিশেষ নির্দেশনাবলী সম্পাদনা করুন (ঐচ্ছিক)',
                'Customize Special Instructions (Optional)'
              )}
            </summary>
            <div className="mt-3 space-y-2">
              <textarea
                rows={4}
                value={activeInstructions.join('\n')}
                onChange={(e) => {
                  const lines = e.target.value
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean);
                  setInstructionsEdited(true);
                  if (language === 'bn') setCustomInstructionsBn(lines);
                  else setCustomInstructionsEn(lines);
                }}
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs bg-white leading-relaxed"
              />
              {instructionsEdited && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomInstructionsBn(DEFAULT_INSTRUCTIONS_BN);
                    setCustomInstructionsEn(DEFAULT_INSTRUCTIONS_EN);
                    setInstructionsEdited(false);
                  }}
                  className="text-[11px] font-bold text-emerald-800 hover:underline cursor-pointer"
                >
                  {pickLang('ডিফল্ট নির্দেশনাবলী ফিরিয়ে আনুন', 'Reset to Default Instructions')}
                </button>
              )}
            </div>
          </details>

          {/* Validation Checklist Banner */}
          <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-xl text-xs space-y-1">
            <div className="font-bold text-emerald-950 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>{pickLang('প্রস্তুত-পূর্ব যাচাইকরণ:', 'Pre-Generation Check:')}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-emerald-900 pt-1">
              <div>
                • {pickLang('নিবন্ধিত সক্রিয় শিক্ষার্থী:', 'Active Students:')}{' '}
                <b>
                  {formatNumLoc(classStudents.length)} {pickLang('জন', 'students')}
                </b>
              </div>
              <div>
                • {pickLang('পরীক্ষার তারিখ:', 'Exam Dates:')}{' '}
                <b>
                  {formatDateLoc(startDate)} — {formatDateLoc(endDate)}
                </b>
              </div>
              <div>
                • {pickLang('যুক্তকৃত রুটিন বিষয়:', 'Routine Subjects:')}{' '}
                <b>
                  {includeRoutine
                    ? `${formatNumLoc(draftRoutineSlots.length)} ${pickLang('টি', 'subjects')}`
                    : pickLang('বন্ধ', 'Hidden')}
                </b>
              </div>
            </div>
          </div>

          {/* Generate Button */}
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              data-testid="generate-admit-cards-btn"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer"
            >
              {isGenerating ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-300" />
              )}
              <span>
                {selectedStudentId === 'all'
                  ? pickLang(
                      `পুরো শ্রেণির জন্য প্রবেশপত্র জেনারেট করুন (${formatNumLoc(classStudents.length)} টি)`,
                      `Generate Admit Cards for Class (${formatNumLoc(classStudents.length)})`
                    )
                  : pickLang(
                      'নির্বাচিত শিক্ষার্থীর প্রবেশপত্র তৈরি করুন',
                      'Generate Admit Card for Student'
                    )}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: HORIZONTAL SSC-STYLE PRINTABLE ADMIT CARD PREVIEW CANVAS */}
      {activeSubTab === 'preview' && (
        <div className="space-y-4">
          <style>{`@media print { @page { size: A4 landscape; margin: 6mm; } }`}</style>
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between no-print flex-wrap gap-2">
            <div className="text-xs text-slate-700">
              {pickLang('প্রস্তুতকৃত প্রবেশপত্র:', 'Generated Cards:')}{' '}
              <b className="font-mono text-emerald-900">{formatNumLoc(generatedCards.length)}</b> •{' '}
              {pickLang('ফরম্যাট:', 'Format:')}{' '}
              <b className="text-emerald-900">
                {pickLang('A4 (প্রতি পৃষ্ঠায় ২টি কার্ড ও পরীক্ষার রুটিন)', 'A4 (2 Cards per Page with Exam Routine)')}
              </b>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                data-testid="admit-bulk-pdf-btn"
                onClick={handleDownloadBulkPDF}
                disabled={isBulkDownloading}
                className="px-4 py-2 bg-gradient-to-r from-emerald-800 to-teal-800 hover:from-emerald-900 hover:to-teal-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer"
              >
                {isBulkDownloading ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                ) : (
                  <Download className="w-4 h-4 text-amber-300" />
                )}
                <span>
                  {isBulkDownloading
                    ? pickLang('PDF তৈরি হচ্ছে...', 'Generating PDF...')
                    : pickLang('সকল প্রবেশপত্র PDF ডাউনলোড', 'Download All PDF (Landscape)')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer"
              >
                <Printer className="w-4 h-4 text-amber-300" />
                <span>{pickLang('প্রিন্ট করুন', 'Print')}</span>
              </button>
            </div>
          </div>

          <div
            className={`${
              language === 'bn'
                ? "font-['Noto_Sans_Bengali','Hind_Siliguri',sans-serif]"
                : 'font-sans'
            } bg-slate-100 p-2 sm:p-5 print:p-0 print:bg-white overflow-x-auto print:overflow-visible`}
          >
            <div className="space-y-6 print:space-y-2 min-w-[980px] print:min-w-0">
              {generatedCards.map((card, idx) => {
                const student = students.find((s) => s.id === card.studentId);
                const cardStudentName = pickLang(card.studentNameBangla, card.studentNameEnglish);
                const parents = getStudentParentNames(card);
                const cardExamName = pickLang(card.examNameBangla, card.examNameEnglish);
                const matchedExam = exams.find((e) => e.id === card.examId);
                const derivedExamType = getExamTypeLabels(matchedExam?.term);
                const cardExamType = pickLang(
                  card.examTypeBangla || derivedExamType.bn,
                  card.examTypeEnglish || derivedExamType.en
                );
                const cardClassLabel = getClassNameLocalized(card.classId, language, classes);
                const cardSectionLabel = getSectionNameLocalized(card.section, language);
                const cardAdmissionNo = card.admissionNo || student?.admissionNo || `ST-${String(card.rollNo).padStart(3, '0')}`;
                const cardDob = card.dob || student?.dob || '';
                const cardCenterDisplay =
                  card.examCenter?.trim() || (language === 'bn' ? defaultCenterBn : defaultCenterEn);
                const roomDigitsOnly = String(card.roomNo || '101').replace(/^(কক্ষ|Room)-?\s*/i, '');

                const rawPhoto =
                  studentPhotos[card.studentId] || student?.photoUrl || card.photoUrl || '';
                const resolvedPhoto =
                  rawPhoto && !rawPhoto.includes('images.unsplash.com') ? rawPhoto : '';

                // Resolve exam routine slots strictly for this card's class and exam (preferring published class routine)
                const cardClassRoutineCfg = findClassRoutineConfig(card.examId, card.classId);
                const liveModuleSlots =
                  cardClassRoutineCfg &&
                  (cardClassRoutineCfg.status === 'published' || cardClassRoutineCfg.publishedVersion) &&
                  cardClassRoutineCfg.publishedSlots &&
                  cardClassRoutineCfg.publishedSlots.length > 0
                    ? sortRoutineChronologically(cardClassRoutineCfg.publishedSlots)
                    : sortRoutineChronologically(
                        examRoutines.filter(
                          (r) =>
                            r.classId === card.classId &&
                            (r.examId === card.examId ||
                              (!r.examId &&
                                (r.examName === card.examNameBangla ||
                                  r.examName === card.examNameEnglish)))
                        )
                      );
                const effectiveRoutineSlots =
                  liveModuleSlots.length > 0
                    ? liveModuleSlots
                    : sortRoutineChronologically(card.routineSlots || []);

                const showRoutineOnCard =
                  (card.includeRoutine !== undefined ? card.includeRoutine : includeRoutine) &&
                  effectiveRoutineSlots.length > 0;

                const usesDefaultInstructions =
                  !card.instructions ||
                  card.instructions.length === 0 ||
                  card.instructions.every((ins, i) => ins === DEFAULT_INSTRUCTIONS_BN[i]) ||
                  card.instructions.every((ins, i) => ins === DEFAULT_INSTRUCTIONS_EN[i]);

                const cardInstructions = instructionsEdited
                  ? activeInstructions
                  : usesDefaultInstructions
                  ? language === 'bn'
                    ? DEFAULT_INSTRUCTIONS_BN
                    : DEFAULT_INSTRUCTIONS_EN
                  : card.instructions;

                const isWaiver = feeWaivers.some(
                  (w) =>
                    w.studentId === card.studentId &&
                    (w.examId === card.examId || !w.examId) &&
                    w.status === 'active'
                );
                const isPaidReceipt = feeReceipts.some(
                  (r) => r.studentId === card.studentId && !r.isReversed
                );
                const isEligible = isWaiver || isPaidReceipt;

                const isCompactRoutine = effectiveRoutineSlots.length >= 7;

                return (
                  <div
                    key={card.id}
                    data-testid={`admit-card-preview-${card.studentId}`}
                    className={`w-[980px] mx-auto bg-white print:w-[277mm] print:mx-auto print:shadow-none shadow-md my-3 print:my-0 print:mb-1.5 print:break-inside-avoid ${
                      idx % 2 === 1 ? 'print:page-break-after-always' : 'print:page-break-after-auto'
                    }`}
                    style={{ pageBreakInside: 'avoid' }}
                  >
                    {/* Screen Control Strip (Hidden in Print and PDF Export) */}
                    <div
                      data-html2canvas-ignore="true"
                      className="no-print px-3.5 py-2 bg-slate-900 text-white flex items-center justify-between text-xs font-bold rounded-t-lg flex-wrap gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-amber-400">
                          {pickLang('শ্রেণি:', 'Class:')} {cardClassLabel} • {pickLang('রোল:', 'Roll:')} {formatNumLoc(card.rollNo)}
                        </span>
                        <span>•</span>
                        <span className="truncate max-w-[220px]">{cardStudentName}</span>
                        {isEligible ? (
                          <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] px-2 py-0.5 rounded flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-400" />
                            {isWaiver
                              ? pickLang('মওকুফ অনুমোদিত', 'Waiver Approved')
                              : pickLang('ফি পরিশোধিত', 'Fee Paid')}
                          </span>
                        ) : (
                          <span className="bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] px-2 py-0.5 rounded flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-rose-400" />
                            {pickLang('ফি বকেয়া', 'Fee Due')}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {!isEligible && isAdminOrHead && (
                          <button
                            type="button"
                            onClick={() =>
                              approveFeeWaiver({
                                studentId: card.studentId,
                                studentName: card.studentNameBangla,
                                classId: card.classId,
                                rollNo: card.rollNo,
                                examId: card.examId,
                                waiverType: 'exam_fee',
                                waiverPercentage: 100,
                                reason: pickLang(
                                  'প্রধান শিক্ষক / অ্যাডমিন কর্তৃক অনুমোদন',
                                  'Approved by Headteacher / Admin'
                                ),
                                status: 'active',
                              })
                            }
                            className="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded text-[10px] font-bold transition shadow cursor-pointer"
                            title={pickLang('ফি মওকুফ অনুমোদন করুন', 'Approve exam fee waiver')}
                          >
                            {pickLang('ফি মওকুফ অনুমোদন', 'Approve Fee Waiver')}
                          </button>
                        )}

                        {isAdminOrHead && (
                          <label
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                            title={pickLang(
                              'এই শিক্ষার্থীর ছবি আপলোড বা পরিবর্তন করুন',
                              'Upload or change student photo'
                            )}
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>
                              {resolvedPhoto
                                ? pickLang('ছবি বদলান', 'Change Photo')
                                : pickLang('ছবি যুক্ত করুন', 'Attach Photo')}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/jpg"
                              onChange={(e) => handleUploadCardPhoto(card.studentId, e)}
                              className="hidden"
                            />
                          </label>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (!isEligible) {
                              setActionMessage({
                                text: pickLang(
                                  'সতর্কতা: এই শিক্ষার্থীর পরীক্ষার ফি বকেয়া রয়েছে। ফি পরিশোধ বা অনুমোদন ছাড়া প্রবেশপত্র ডাউনলোড করা যাবে না।',
                                  'Warning: Exam fee is due for this student. Fee payment or waiver approval is required.'
                                ),
                                isError: true,
                              });
                              return;
                            }
                            handleDownloadSingleCardPDF(card);
                          }}
                          disabled={downloadingCardId === card.id}
                          className={`px-3 py-1 rounded text-[11px] font-bold flex items-center gap-1 transition-colors shadow-xs cursor-pointer ${
                            isEligible
                              ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                              : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {downloadingCardId === card.id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <FileDown className="w-3.5 h-3.5 text-amber-300" />
                          )}
                          <span>
                            {downloadingCardId === card.id
                              ? pickLang('তৈরি হচ্ছে...', 'Creating...')
                              : pickLang('PDF ডাউনলোড', 'Download PDF')}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* OFFICIAL HORIZONTAL SSC-STYLE ADMIT CARD FRAME (Emerald Outer + Gold Inner Border) */}
                    <div
                      id={`admit-card-${card.id}`}
                      className="bg-white border-[3px] border-emerald-950 p-[3px]"
                    >
                      <div className="border-[1.5px] border-amber-500 p-4 print:p-3.5 relative bg-white">
                        {/* Corner Brackets (Subtle Editorial Frame Accents) */}
                        <div className="pointer-events-none absolute top-1 left-1 w-3 h-3 border-t-2 border-l-2 border-emerald-900" />
                        <div className="pointer-events-none absolute top-1 right-1 w-3 h-3 border-t-2 border-r-2 border-emerald-900" />
                        <div className="pointer-events-none absolute bottom-1 left-1 w-3 h-3 border-b-2 border-l-2 border-emerald-900" />
                        <div className="pointer-events-none absolute bottom-1 right-1 w-3 h-3 border-b-2 border-r-2 border-emerald-900" />

                        {/* 1. HEADER SECTION: Left Official Logo + Center Institutional Details + Right Admit Title & Serial */}
                        <div className="grid grid-cols-12 items-center gap-3 border-b-2 border-emerald-950 pb-2.5 mb-2.5">
                          <div className="col-span-2 flex items-center justify-start">
                            <OfficialLogo size={68} />
                          </div>

                          <div className="col-span-7 text-center px-1">
                            <h1 className="text-lg font-black text-emerald-950 tracking-tight uppercase leading-tight">
                              {schoolDisplayName}
                            </h1>
                            <div className="text-[11px] font-semibold text-slate-700 mt-0.5 leading-snug">
                              {schoolDisplayAddress}
                            </div>
                            <div className="text-[11px] font-bold text-emerald-900 mt-0.5 tabular-nums">
                              {pickLang('স্কুল কোড:', 'School Code:')}{' '}
                              <span className="font-mono font-black text-slate-950">
                                {localizeDigits(schoolInfo.schoolCode || '491957', language)}
                              </span>
                              <span className="mx-2 text-amber-600">•</span>
                              {pickLang('ইএমআইএস:', 'EMIS:')}{' '}
                              <span className="font-mono font-black text-slate-950">
                                {localizeDigits(schoolInfo.emisCode || '00702040143', language)}
                              </span>
                            </div>
                          </div>

                          <div className="col-span-3 flex flex-col items-end justify-center text-right">
                            <div className="bg-emerald-950 text-amber-300 border border-amber-400/70 px-4 py-1 text-sm font-black uppercase tracking-wider">
                              {pickLang('প্রবেশপত্র', 'ADMIT CARD')}
                            </div>
                            <div className="text-[11px] font-bold text-slate-700 mt-1 tabular-nums">
                              {pickLang('ক্রমিক নং:', 'Serial No:')}{' '}
                              <span className="font-mono font-black text-emerald-950">
                                {localizeDigits(card.admitCardNo, language)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 2. EXAMINATION INFORMATION STRIP */}
                        <div className="bg-emerald-50/75 border border-emerald-800/35 px-3 py-1.5 mb-2.5 grid grid-cols-12 items-center gap-2 text-xs">
                          <div className="col-span-5 font-black text-emerald-950 text-sm">
                            {cardExamName}
                          </div>
                          <div className="col-span-7 flex items-center justify-end flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-800 font-semibold tabular-nums">
                            <span>
                              {pickLang('ধরন:', 'Type:')}{' '}
                              <b className="text-emerald-950">{cardExamType}</b>
                            </span>
                            <span className="text-emerald-700">|</span>
                            <span>
                              {pickLang('শিক্ষাবর্ষ:', 'Session:')}{' '}
                              <b className="font-mono text-slate-950">
                                {localizeDigits(card.session, language)}
                              </b>
                            </span>
                            <span className="text-emerald-700">|</span>
                            <span>
                              {pickLang('শুরু:', 'Starts:')}{' '}
                              <b className="font-mono text-slate-950">
                                {formatDateLoc(card.startDate)}
                              </b>
                            </span>
                            {card.endDate && (
                              <>
                                <span className="text-emerald-700">|</span>
                                <span>
                                  {pickLang('শেষ:', 'Ends:')}{' '}
                                  <b className="font-mono text-slate-950">
                                    {formatDateLoc(card.endDate)}
                                  </b>
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* 3. HORIZONTAL STUDENT IDENTITY GRID (LEFT/CENTER) + PORTRAIT PHOTO BOX (RIGHT) */}
                        <div className="grid grid-cols-12 gap-3 mb-2.5 items-stretch">
                          <div className="col-span-10 border border-slate-300 bg-white divide-y divide-slate-200 text-xs">
                            {/* Row 1 */}
                            <div className="grid grid-cols-12 divide-x divide-slate-200">
                              <div className="col-span-8 px-2.5 py-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                                  {pickLang('পরীক্ষার্থীর নাম', "Examinee's Name")}
                                </span>
                                <span className="font-black text-slate-950 text-sm leading-tight">
                                  {cardStudentName}
                                </span>
                              </div>
                              <div className="col-span-4 px-2.5 py-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                                  {pickLang('স্টুডেন্ট আইডি', 'Student ID')}
                                </span>
                                <span className="font-mono font-bold text-slate-900 text-xs tabular-nums">
                                  {localizeDigits(cardAdmissionNo, language)}
                                </span>
                              </div>
                            </div>

                            {/* Row 2 */}
                            <div className="grid grid-cols-12 divide-x divide-slate-200">
                              <div className="col-span-4 px-2.5 py-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                                  {pickLang('পিতার নাম', "Father's Name")}
                                </span>
                                <span className="font-bold text-slate-900 text-xs leading-tight">
                                  {parents.father}
                                </span>
                              </div>
                              <div className="col-span-4 px-2.5 py-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                                  {pickLang('মাতার নাম', "Mother's Name")}
                                </span>
                                <span className="font-bold text-slate-900 text-xs leading-tight">
                                  {parents.mother}
                                </span>
                              </div>
                              <div className="col-span-4 px-2.5 py-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                                  {pickLang('জন্ম তারিখ', 'Date of Birth')}
                                </span>
                                <span className="font-mono font-bold text-slate-900 text-xs tabular-nums">
                                  {cardDob ? formatDateLoc(cardDob) : '—'}
                                </span>
                              </div>
                            </div>

                            {/* Row 3 */}
                            <div className="grid grid-cols-12 divide-x divide-slate-200">
                              <div className="col-span-3 px-2.5 py-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                                  {pickLang('শ্রেণি ও শাখা', 'Class & Section')}
                                </span>
                                <span className="font-bold text-emerald-950 text-xs">
                                  {cardClassLabel} ({cardSectionLabel})
                                </span>
                              </div>
                              <div className="col-span-2 px-2.5 py-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                                  {pickLang('রোল নম্বর', 'Roll Number')}
                                </span>
                                <span className="font-mono font-black text-sm text-emerald-950 tabular-nums">
                                  {formatNumLoc(card.rollNo)}
                                </span>
                              </div>
                              <div className="col-span-5 px-2.5 py-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                                  {pickLang('পরীক্ষা কেন্দ্র', 'Examination Center')}
                                </span>
                                <span className="font-semibold text-slate-900 text-[11px] leading-tight block">
                                  {cardCenterDisplay}
                                </span>
                              </div>
                              <div className="col-span-2 px-2.5 py-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                                  {pickLang('কক্ষ নং', 'Room No')}
                                </span>
                                <span className="font-mono font-bold text-slate-950 text-xs tabular-nums">
                                  {localizeDigits(roomDigitsOnly, language)}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Right-Anchored Portrait Photo Frame */}
                          <div className="col-span-2 flex flex-col items-end justify-center">
                            <div className="w-[100px] h-[122px] border-2 border-emerald-950/75 bg-slate-50 overflow-hidden flex items-center justify-center relative group">
                              {resolvedPhoto ? (
                                <img
                                  src={resolvedPhoto}
                                  alt={cardStudentName}
                                  className="w-full h-full object-cover object-top"
                                />
                              ) : (
                                <div className="flex flex-col items-center justify-center text-slate-300 p-1 text-center">
                                  <User className="w-10 h-10 text-slate-300" />
                                  {isAdminOrHead && (
                                    <span
                                      data-html2canvas-ignore="true"
                                      className="no-print text-[9px] font-bold text-slate-500 mt-1 leading-tight"
                                    >
                                      {pickLang('ছবি সংযুক্ত করুন', 'Attach Photo')}
                                    </span>
                                  )}
                                </div>
                              )}

                              {isAdminOrHead && (
                                <label
                                  data-html2canvas-ignore="true"
                                  title={pickLang(
                                    'শিক্ষার্থীর ছবি আপলোড বা পরিবর্তন করুন',
                                    'Upload or change student photo'
                                  )}
                                  className="absolute inset-0 bg-emerald-950/80 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity no-print"
                                >
                                  <Camera className="w-4 h-4 text-amber-300" />
                                  <span className="text-[9px] font-bold mt-0.5">
                                    {pickLang('ছবি দিন', 'Upload')}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/jpg"
                                    onChange={(e) => handleUploadCardPhoto(card.studentId, e)}
                                    className="hidden"
                                  />
                                </label>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* 4. FULL 4-COLUMN EXAMINATION ROUTINE TABLE (Hidden cleanly when empty) */}
                        {showRoutineOnCard && (
                          <div className="mb-2.5" data-testid={`admit-routine-table-${card.studentId}`}>
                            <div className="text-[11px] font-extrabold text-emerald-950 uppercase tracking-wide mb-1 flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-emerald-800" />
                              <span>{pickLang('পরীক্ষার সময়সূচি:', 'Examination Schedule:')}</span>
                            </div>
                            <table
                              className={`w-full border-collapse border border-slate-400 ${
                                isCompactRoutine ? 'text-[10px]' : 'text-[11px]'
                              }`}
                            >
                              <thead>
                                <tr className="bg-emerald-900/10 text-emerald-950 font-bold">
                                  <th className="border border-slate-400 px-2.5 py-1 text-left w-[17%]">
                                    {pickLang('তারিখ', 'Date')}
                                  </th>
                                  <th className="border border-slate-400 px-2.5 py-1 text-left w-[15%]">
                                    {pickLang('দিন', 'Day')}
                                  </th>
                                  <th className="border border-slate-400 px-2.5 py-1 text-left w-[42%]">
                                    {pickLang('বিষয়', 'Subject')}
                                  </th>
                                  <th className="border border-slate-400 px-2.5 py-1 text-center w-[26%]">
                                    {pickLang('পরীক্ষার সময়', 'Exam Time')}
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {effectiveRoutineSlots.map((slot) => {
                                  const subLabel =
                                    language === 'bn'
                                      ? slot.subjectBangla ||
                                        getSubjectLocalizedName(slot.subjectId, slot.subjectName)
                                      : slot.subjectEnglish ||
                                        getSubjectLocalizedName(slot.subjectId, slot.subjectName);
                                  const isStopped =
                                    slot.status === 'off' || slot.status === 'postponed';

                                  return (
                                    <tr key={slot.id} className={isStopped ? 'bg-rose-50' : 'bg-white'}>
                                      <td
                                        className={`border border-slate-400 px-2.5 ${
                                          isCompactRoutine ? 'py-0.5' : 'py-1'
                                        } font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums`}
                                      >
                                        {formatDateLoc(slot.date)}
                                      </td>
                                      <td
                                        className={`border border-slate-400 px-2.5 ${
                                          isCompactRoutine ? 'py-0.5' : 'py-1'
                                        } text-slate-800 whitespace-nowrap`}
                                      >
                                        {getWeekdayName(slot.date, language)}
                                      </td>
                                      <td
                                        className={`border border-slate-400 px-2.5 ${
                                          isCompactRoutine ? 'py-0.5' : 'py-1'
                                        } font-bold text-slate-950 break-words`}
                                      >
                                        <span className={isStopped ? 'line-through text-rose-700' : ''}>
                                          {subLabel}
                                        </span>
                                        {isStopped && (
                                          <span className="ml-1.5 text-[8.5px] font-bold text-rose-700 uppercase">
                                            ({slot.status === 'off' ? pickLang('বন্ধ', 'OFF') : pickLang('স্থগিত', 'POSTPONED')})
                                          </span>
                                        )}
                                        {slot.isSpecialChanged && !isStopped && (
                                          <span className="ml-1.5 text-[8.5px] font-bold text-amber-800">
                                            ({pickLang('পরিবর্তিত', 'Rescheduled')})
                                          </span>
                                        )}
                                      </td>
                                      <td
                                        className={`border border-slate-400 px-2.5 ${
                                          isCompactRoutine ? 'py-0.5' : 'py-1'
                                        } text-center font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums`}
                                      >
                                        {formatTime12HourLocalized(slot.startTime, language)} —{' '}
                                        {formatTime12HourLocalized(slot.endTime, language)}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* 5. SPECIAL INSTRUCTIONS */}
                        <div className="bg-slate-50 border border-slate-300 px-3 py-1.5 text-[10px] text-slate-800 space-y-0.5 mb-2 leading-snug">
                          <div className="font-extrabold text-slate-950">
                            {pickLang('পরীক্ষার্থীদের জন্য বিশেষ নির্দেশাবলী:', 'Special Instructions for Examinees:')}
                          </div>
                          {cardInstructions.slice(0, 4).map((ins, i) => (
                            <div key={i}>{ins}</div>
                          ))}
                        </div>

                        {/* 6. 3-COLUMN AUTHORIZED SIGNATURES ROW WITH DIGITAL SIGNATURE */}
                        <div className="grid grid-cols-3 gap-6 items-end pt-3 text-[11px] text-slate-900">
                          <div className="text-center flex flex-col items-center">
                            <div className="h-10" />
                            <div className="w-40 border-t border-slate-800 pt-1 font-bold">
                              {pickLang('শ্রেণি শিক্ষক', 'Class Teacher')}
                            </div>
                          </div>

                          <div className="text-center flex flex-col items-center">
                            <div className="h-10" />
                            <div className="w-48 border-t border-slate-800 pt-1 font-bold">
                              {pickLang('পরীক্ষা নিয়ন্ত্রক / অনুমোদিত কর্তৃপক্ষ', 'Exam Controller / Authorized Authority')}
                            </div>
                          </div>

                          <div className="text-center flex flex-col items-center">
                            <HeadteacherSignatureBlock
                              compact
                              signatureUrl={schoolInfo.headteacherSignatureUrl}
                              headteacherName={headteacherDisplayName}
                              designation={pickLang('প্রধান শিক্ষক', 'Headteacher')}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Cut guide indicator between cards in Print View */}
                    {idx % 2 === 0 && idx < generatedCards.length - 1 && (
                      <div className="hidden print:block my-1.5 border-b border-dashed border-slate-400 text-center relative">
                        <span className="bg-white px-2 text-[8px] text-slate-400 absolute top-[-7px] left-1/2 -translate-x-1/2">
                          {pickLang('✂ কাটার দাগ', '✂ Cut Line')}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: ARCHIVED ADMIT CARDS HISTORY */}
      {activeSubTab === 'archive' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 no-print">
          <div className="flex items-center justify-between pb-3 border-b flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang('সংরক্ষিত প্রবেশপত্র আর্কাইভ', 'Archived Admit Cards History')}
              </h3>
              <p className="text-xs text-slate-500">
                {pickLang(
                  'পূর্বে প্রস্তুতকৃত প্রবেশপত্রসমূহ লোকাল ডাটাবেজে সংরক্ষিত আছে',
                  'Previously generated admit cards are saved in local storage'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={loadArchive}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-emerald-800" />
              <span>{pickLang('রিফ্রেশ করুন', 'Refresh')}</span>
            </button>
          </div>

          {archivedCards.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              {pickLang(
                'এখনও কোনো প্রবেশপত্র আর্কাইভে পাওয়া যায়নি। "সেটিংস ও রুটিন জেনারেটর" ট্যাব থেকে নতুন প্রবেশপত্র তৈরি করুন।',
                'No admit cards in archive yet. Generate new admit cards from the Configure tab.'
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                  <tr>
                    <th className="p-2.5">{pickLang('প্রবেশপত্র নং', 'Admit Card No')}</th>
                    <th className="p-2.5">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                    <th className="p-2.5">{pickLang('শ্রেণি ও রোল', 'Class & Roll')}</th>
                    <th className="p-2.5">{pickLang('পরীক্ষার নাম', 'Exam Name')}</th>
                    <th className="p-2.5">{pickLang('তারিখ', 'Dates')}</th>
                    <th className="p-2.5 text-right">{pickLang('পদক্ষেপ', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {archivedCards.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="p-2.5 font-mono font-bold text-emerald-950">
                        {localizeDigits(c.admitCardNo, language)}
                      </td>
                      <td className="p-2.5">
                        <div className="font-bold text-slate-900">
                          {pickLang(c.studentNameBangla, c.studentNameEnglish)}
                        </div>
                      </td>
                      <td className="p-2.5">
                        <span className="font-bold">
                          {getClassNameLocalized(c.classId, language, classes)}
                        </span>{' '}
                        • {pickLang('রোল:', 'Roll:')}{' '}
                        <span className="font-mono font-bold">{formatNumLoc(c.rollNo)}</span>
                      </td>
                      <td className="p-2.5">
                        {pickLang(c.examNameBangla, c.examNameEnglish)} (
                        {localizeDigits(c.session, language)})
                      </td>
                      <td className="p-2.5 font-mono text-slate-500 text-[11px]">
                        {formatDateLoc(c.startDate)} — {formatDateLoc(c.endDate)}
                      </td>
                      <td className="p-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setGeneratedCards([c]);
                              setActiveSubTab('preview');
                            }}
                            className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 rounded font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>{pickLang('দেখুন', 'View')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteCardId(c.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                            title={pickLang('মুছে ফেলুন', 'Delete')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDeleteCardId && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              {pickLang('প্রবেশপত্র অপসারণ নিশ্চিতকরণ', 'Confirm Deletion')}
            </h3>
            <p className="text-slate-600">
              {pickLang(
                'আপনি কি এই সংরক্ষিত প্রবেশপত্রটি মুছে ফেলতে চান?',
                'Are you sure you want to delete this archived admit card?'
              )}
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setPendingDeleteCardId(null)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-semibold cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={confirmDeleteArchived}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold cursor-pointer"
              >
                {pickLang('হ্যাঁ, মুছে ফেলুন', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
