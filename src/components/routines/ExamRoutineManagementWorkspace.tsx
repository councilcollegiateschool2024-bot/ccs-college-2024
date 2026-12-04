import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { ExamRoutineItem, ExamRoutineMasterConfig } from '../../types';
import { ExamRoutineTeacherCopy } from './ExamRoutineTeacherCopy';
import { ExamRoutineStudentCopy } from './ExamRoutineStudentCopy';
import { OfficialLogo } from '../OfficialLogo';
import { exportElementToPdf } from '../../utils/pdfExport';
import { getClassNameLocalized, getDesignationLocalized } from '../../data/translations';
import {
  formatDateLocalized,
  formatTime12HourLocalized,
  getWeekdayName,
  isWeeklyHolidayDate,
  localizeDigits,
} from '../../utils/dateUtils';
import {
  CalendarDays,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  FileSpreadsheet,
  UserCheck,
  ShieldAlert,
  History,
  Plus,
  Trash2,
  Lock,
  Save,
  Send,
  PauseCircle,
  PlayCircle,
  CalendarClock,
  ArrowUp,
  ArrowDown,
  Eye,
  Download,
  Printer,
  RotateCcw,
  Edit3,
  X,
} from 'lucide-react';

interface ExamRoutineManagementWorkspaceProps {
  defaultSubView?: 'teachers_copy' | 'students_copy' | 'builder' | 'special_controls' | 'audit_history';
}

const DEFAULT_INSTRUCTIONS_BN = [
  'পরীক্ষার্থীদের পরীক্ষা শুরুর অন্তত ৩০ মিনিট পূর্বে পরীক্ষা কেন্দ্রে প্রবেশ করতে হবে।',
  'অফিসিয়াল প্রবেশপত্র (Admit Card) ব্যতীত কোনো শিক্ষার্থী পরীক্ষায় অংশগ্রহণ করতে পারবে না।',
  'পরীক্ষার হলে মোবাইল ফোন, স্মার্ট ওয়াচ বা কোনো প্রকার অননুমোদিত কাগজপত্র বহন সম্পূর্ণ নিষিদ্ধ।',
  'অনিবার্য কারণবশত বিদ্যালয় কর্তৃপক্ষ পরীক্ষার সময়সূচি পরিবর্তনের অধিকার সংরক্ষণ করে।',
];

const DEFAULT_INSTRUCTIONS_EN = [
  'Examinees must enter the examination center at least 30 minutes before the exam starts.',
  'No student is allowed inside the examination hall without an official Admit Card.',
  'Mobile phones, smartwatches, and unauthorized papers are strictly prohibited.',
  'The school authority reserves the right to reschedule any examination if unavoidable.',
];

interface ClassFormMeta {
  startDate: string;
  endDate: string;
  defaultStartTime: string;
  defaultEndTime: string;
  entryTime: string;
  examCenterBangla: string;
  examCenterEnglish: string;
  roomNo: string;
  examFee: number;
  instructionsBangla: string;
  instructionsEnglish: string;
}

export const ExamRoutineManagementWorkspace: React.FC<ExamRoutineManagementWorkspaceProps> = ({
  defaultSubView,
}) => {
  const {
    schoolInfo,
    classes,
    teachers,
    exams,
    examRoutines,
    examRoutineConfigs,
    routineAuditLogs,
    academicHolidays,
    weeklyHolidayPolicy,
    getSubjectsForClassAndExam,
    findClassRoutineConfig,
    saveExamRoutineConfig,
    transitionExamRoutineWorkflow,
    controlClassExamStatus,
    applySpecialSubjectExamChange,
    currentRole,
    currentUser,
    language,
    pickLang,
  } = useSchool();

  const canBuild = currentRole === 'headteacher' || currentRole === 'admin';
  const isHeadteacher = currentRole === 'headteacher';
  const isLockedStudentOrGuardian = currentRole === 'guardian' || currentRole === 'student';
  const lockedStudentId = useMemo(() => {
    if (currentRole === 'guardian') return currentUser?.childrenIds?.[0];
    if (currentRole === 'student') return currentUser?.userId;
    return undefined;
  }, [currentRole, currentUser]);

  const [subView, setSubView] = useState<
    'teachers_copy' | 'students_copy' | 'builder' | 'special_controls' | 'audit_history'
  >(defaultSubView || (isLockedStudentOrGuardian ? 'students_copy' : 'teachers_copy'));

  const [selectedExamId, setSelectedExamId] = useState<string>(() => {
    if (examRoutineConfigs.length > 0) return examRoutineConfigs[0].examId;
    return exams[0]?.id || 'exam-2026-term1';
  });

  useEffect(() => {
    if (examRoutineConfigs.length > 0 && !exams.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(examRoutineConfigs[0].examId);
    }
  }, [examRoutineConfigs, exams, selectedExamId]);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 6500);
  };

  const [builderActiveClassId, setBuilderActiveClassId] = useState<string>('play');

  const activeClassConfig: ExamRoutineMasterConfig | undefined = useMemo(
    () => findClassRoutineConfig(selectedExamId, builderActiveClassId),
    [findClassRoutineConfig, selectedExamId, builderActiveClassId]
  );

  // =========================================================================
  // CLASS-WISE INDEPENDENT BUILDER STATE
  // =========================================================================
  const [isNewExamMode, setIsNewExamMode] = useState(false);
  const [formExamNameBn, setFormExamNameBn] = useState('');
  const [formExamNameEn, setFormExamNameEn] = useState('');
  const [formSession, setFormSession] = useState(schoolInfo.currentSession || '2026');
  const [formStartDate, setFormStartDate] = useState('2026-11-15');
  const [formEndDate, setFormEndDate] = useState('2026-11-28');
  const [formStartTime, setFormStartTime] = useState('10:00 AM');
  const [formEndTime, setFormEndTime] = useState('01:00 PM');
  const [formEntryTime, setFormEntryTime] = useState('09:30 AM');
  const [formCenterBn, setFormCenterBn] = useState('কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস');
  const [formCenterEn, setFormCenterEn] = useState('Council Collegiate School and College Campus');
  const [formRoomNo, setFormRoomNo] = useState('Room 101');
  const [formExamFee, setFormExamFee] = useState<number>(250);
  const [formInstructionsBn, setFormInstructionsBn] = useState(DEFAULT_INSTRUCTIONS_BN.join('\n'));
  const [formInstructionsEn, setFormInstructionsEn] = useState(DEFAULT_INSTRUCTIONS_EN.join('\n'));

  const [formSlotsByClass, setFormSlotsByClass] = useState<Record<string, ExamRoutineItem[]>>({});
  const [dirtyMetaByClass, setDirtyMetaByClass] = useState<Record<string, ClassFormMeta>>({});
  const [builderNotify, setBuilderNotify] = useState<boolean>(true);
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [isSavingBuilder, setIsSavingBuilder] = useState(false);

  // Overwrite confirmation modal state (NO window.confirm)
  const [pendingOverwriteClassIds, setPendingOverwriteClassIds] = useState<string[] | null>(null);

  // Revision request modal state (Headteacher creates vX+1)
  const [isRevisionModalOpen, setIsRevisionModalOpen] = useState(false);
  const [revisionReason, setRevisionReason] = useState('');
  const [isSubmittingRevision, setIsSubmittingRevision] = useState(false);

  // Single-Class Routine Preview Modal & PDF Ref
  const [isClassPreviewOpen, setIsClassPreviewOpen] = useState(false);
  const [isExportingClassPdf, setIsExportingClassPdf] = useState(false);
  const classPreviewRef = useRef<HTMLDivElement>(null);

  // Helper for default fee by class index
  const getDefaultFeeForClass = (clsId: string) => {
    const idx = classes.findIndex((c) => c.id === clsId);
    if (idx < 0) return 250;
    return idx < 2 ? 200 : idx < 7 ? 250 : 350;
  };

  // Hydrate exam-level info + per-class slots when exam changes
  useEffect(() => {
    if (isNewExamMode) return;
    const matchedExam = exams.find((e) => e.id === selectedExamId);
    const anyClassCfg = examRoutineConfigs.find((c) => c.examId === selectedExamId);

    if (matchedExam) {
      setFormExamNameBn(matchedExam.nameBangla);
      setFormExamNameEn(matchedExam.nameEnglish || matchedExam.nameBangla);
      setFormSession(matchedExam.session || schoolInfo.currentSession || '2026');
    } else if (anyClassCfg) {
      setFormExamNameBn(anyClassCfg.examNameBangla);
      setFormExamNameEn(anyClassCfg.examNameEnglish);
      setFormSession(anyClassCfg.session || '2026');
    }

    const map: Record<string, ExamRoutineItem[]> = {};
    classes.forEach((cls, clsIdx) => {
      const clsCfg = findClassRoutineConfig(selectedExamId, cls.id);
      const clsCfgSlots =
        clsCfg && clsCfg.classId === cls.id && clsCfg.slots?.length
          ? clsCfg.slots
          : examRoutines.filter((r) => r.examId === selectedExamId && r.classId === cls.id);

      if (clsCfgSlots.length > 0) {
        map[cls.id] = clsCfgSlots;
      } else {
        const clsSubjects = getSubjectsForClassAndExam(cls.id, selectedExamId, false);
        map[cls.id] = clsSubjects.map((sub, i) => ({
          id: `draft-${cls.id}-${sub.id}-${i}`,
          examId: selectedExamId,
          classId: cls.id,
          date: '',
          startTime: clsCfg?.defaultStartTime || '10:00 AM',
          endTime: clsCfg?.defaultEndTime || '01:00 PM',
          subjectId: sub.id,
          subjectName: sub.nameBangla,
          subjectBangla: sub.nameBangla,
          subjectEnglish: sub.nameEnglish,
          roomNo: clsCfg?.classRoomMap?.[cls.id] || clsCfg?.defaultRoomNo || `Room ${101 + clsIdx}`,
          status: 'scheduled',
        }));
      }
    });
    setFormSlotsByClass(map);
    setDirtyMetaByClass({});
  }, [
    selectedExamId,
    isNewExamMode,
    exams,
    examRoutines,
    examRoutineConfigs,
    classes,
    schoolInfo.currentSession,
    findClassRoutineConfig,
    getSubjectsForClassAndExam,
  ]);

  // Hydrate class-specific metadata (Dates, Fee, Room, Instructions) strictly for builderActiveClassId
  useEffect(() => {
    if (isNewExamMode) return;
    const cached = dirtyMetaByClass[builderActiveClassId];
    if (cached) {
      setFormStartDate(cached.startDate);
      setFormEndDate(cached.endDate);
      setFormStartTime(cached.defaultStartTime);
      setFormEndTime(cached.defaultEndTime);
      setFormEntryTime(cached.entryTime);
      setFormCenterBn(cached.examCenterBangla);
      setFormCenterEn(cached.examCenterEnglish);
      setFormRoomNo(cached.roomNo);
      setFormExamFee(cached.examFee);
      setFormInstructionsBn(cached.instructionsBangla);
      setFormInstructionsEn(cached.instructionsEnglish);
      return;
    }

    const matchedExam = exams.find((e) => e.id === selectedExamId);
    const clsIdx = Math.max(0, classes.findIndex((c) => c.id === builderActiveClassId));
    if (activeClassConfig && activeClassConfig.classId === builderActiveClassId) {
      setFormStartDate(activeClassConfig.startDate || matchedExam?.startDate || '2026-11-15');
      setFormEndDate(activeClassConfig.endDate || matchedExam?.endDate || '2026-11-28');
      setFormStartTime(activeClassConfig.defaultStartTime || '10:00 AM');
      setFormEndTime(activeClassConfig.defaultEndTime || '01:00 PM');
      setFormEntryTime(activeClassConfig.entryTime || '09:30 AM');
      setFormCenterBn(
        activeClassConfig.examCenterBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস'
      );
      setFormCenterEn(
        activeClassConfig.examCenterEnglish || 'Council Collegiate School and College Campus'
      );
      setFormRoomNo(
        activeClassConfig.classRoomMap?.[builderActiveClassId] ||
          activeClassConfig.defaultRoomNo ||
          `Room ${101 + clsIdx}`
      );
      setFormExamFee(
        activeClassConfig.examFee ??
          activeClassConfig.classFees?.[builderActiveClassId] ??
          getDefaultFeeForClass(builderActiveClassId)
      );
      setFormInstructionsBn(
        activeClassConfig.instructionsBangla?.length
          ? activeClassConfig.instructionsBangla.join('\n')
          : DEFAULT_INSTRUCTIONS_BN.join('\n')
      );
      setFormInstructionsEn(
        activeClassConfig.instructionsEnglish?.length
          ? activeClassConfig.instructionsEnglish.join('\n')
          : DEFAULT_INSTRUCTIONS_EN.join('\n')
      );
    } else {
      setFormStartDate(matchedExam?.startDate || '');
      setFormEndDate(matchedExam?.endDate || '');
      setFormStartTime('10:00 AM');
      setFormEndTime('01:00 PM');
      setFormEntryTime('09:30 AM');
      setFormCenterBn('কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস');
      setFormCenterEn('Council Collegiate School and College Campus');
      setFormRoomNo(`Room ${101 + clsIdx}`);
      setFormExamFee(getDefaultFeeForClass(builderActiveClassId));
      setFormInstructionsBn(DEFAULT_INSTRUCTIONS_BN.join('\n'));
      setFormInstructionsEn(DEFAULT_INSTRUCTIONS_EN.join('\n'));
    }
  }, [
    builderActiveClassId,
    activeClassConfig,
    selectedExamId,
    isNewExamMode,
    exams,
    classes,
    dirtyMetaByClass,
  ]);

  const updateCurrentClassMeta = (patch: Partial<ClassFormMeta>) => {
    const nextMeta: ClassFormMeta = {
      startDate: patch.startDate ?? formStartDate,
      endDate: patch.endDate ?? formEndDate,
      defaultStartTime: patch.defaultStartTime ?? formStartTime,
      defaultEndTime: patch.defaultEndTime ?? formEndTime,
      entryTime: patch.entryTime ?? formEntryTime,
      examCenterBangla: patch.examCenterBangla ?? formCenterBn,
      examCenterEnglish: patch.examCenterEnglish ?? formCenterEn,
      roomNo: patch.roomNo ?? formRoomNo,
      examFee: patch.examFee ?? formExamFee,
      instructionsBangla: patch.instructionsBangla ?? formInstructionsBn,
      instructionsEnglish: patch.instructionsEnglish ?? formInstructionsEn,
    };
    setDirtyMetaByClass((prev) => ({
      ...prev,
      [builderActiveClassId]: nextMeta,
    }));
  };

  // Holiday & Working Day Calculation
  const isHolidayDate = (isoDate: string): boolean => {
    if (!isoDate) return false;
    const weekly = weeklyHolidayPolicy?.weeklyHolidays || ['Friday'];
    if (isWeeklyHolidayDate(isoDate, weekly)) return true;
    return academicHolidays.some((h) => isoDate >= h.startDate && isoDate <= h.endDate);
  };

  const getWorkingDatesInRange = (startIso: string, endIso: string): string[] => {
    const out: string[] = [];
    if (!startIso || !endIso || endIso < startIso) return out;
    const cursor = new Date(`${startIso}T00:00:00`);
    const endDt = new Date(`${endIso}T00:00:00`);
    if (isNaN(cursor.getTime()) || isNaN(endDt.getTime())) return out;
    let safety = 0;
    while (cursor <= endDt && safety < 200) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      const d = String(cursor.getDate()).padStart(2, '0');
      const iso = `${y}-${m}-${d}`;
      if (!isHolidayDate(iso)) {
        out.push(iso);
      }
      cursor.setDate(cursor.getDate() + 1);
      safety++;
    }
    return out;
  };

  const isDateRangeValid = Boolean(formStartDate && formEndDate && formEndDate >= formStartDate);
  const workingDatesInRange = useMemo(
    () => (isDateRangeValid ? getWorkingDatesInRange(formStartDate, formEndDate) : []),
    [isDateRangeValid, formStartDate, formEndDate, academicHolidays, weeklyHolidayPolicy]
  );

  const currentBuilderClassSlots = formSlotsByClass[builderActiveClassId] || [];

  const insufficientWorkingDays =
    isDateRangeValid &&
    currentBuilderClassSlots.length > 0 &&
    workingDatesInRange.length < currentBuilderClassSlots.length;

  const executeAutoFill = (targetClassIds: string[]) => {
    if (!isDateRangeValid) {
      showFeedback(
        'error',
        pickLang(
          'স্বয়ংক্রিয় তারিখ পূরণের আগে পরীক্ষার শুরু ও শেষের তারিখ সঠিকভাবে নির্বাচন করুন।',
          'Please select valid Examination Start Date and End Date before using Auto-Fill.'
        )
      );
      return;
    }

    let minDatesCount = Infinity;
    let maxNeeded = 0;

    setFormSlotsByClass((prev) => {
      const next = { ...prev };
      targetClassIds.forEach((clsId, clsOrder) => {
        const clsSubjects = getSubjectsForClassAndExam(clsId, selectedExamId, false);
        const defaultRoom =
          clsId === builderActiveClassId
            ? formRoomNo
            : `Room ${101 + Math.max(0, classes.findIndex((c) => c.id === clsId))}`;

        const existing =
          next[clsId] && next[clsId].length > 0
            ? next[clsId]
            : clsSubjects.map((sub, i) => ({
                id: `draft-${clsId}-${sub.id}-${i}`,
                examId: selectedExamId,
                classId: clsId,
                date: '',
                startTime: formStartTime,
                endTime: formEndTime,
                subjectId: sub.id,
                subjectName: sub.nameBangla,
                subjectBangla: sub.nameBangla,
                subjectEnglish: sub.nameEnglish,
                roomNo: defaultRoom,
                status: 'scheduled' as const,
              }));

        minDatesCount = Math.min(minDatesCount, workingDatesInRange.length);
        maxNeeded = Math.max(maxNeeded, existing.length);

        next[clsId] = existing.map((slot, idx) => {
          const dt = workingDatesInRange[idx] || '';
          return {
            ...slot,
            date: dt,
            dayName: dt ? getWeekdayName(dt, 'bn') : '',
            startTime: slot.startTime || formStartTime,
            endTime: slot.endTime || formEndTime,
            roomNo: slot.roomNo || defaultRoom || `Room ${101 + clsOrder}`,
          };
        });
      });
      return next;
    });

    if (workingDatesInRange.length < maxNeeded) {
      showFeedback(
        'error',
        pickLang(
          `সতর্কতা: নির্বাচিত সময়ে মাত্র ${localizeDigits(workingDatesInRange.length, 'bn')} টি কর্মদিবস রয়েছে, কিন্তু ${localizeDigits(maxNeeded, 'bn')} টি বিষয় আছে। শেষের তারিখ বাড়িয়ে দিন অথবা অবশিষ্ট বিষয় হাতে নির্ধারণ করুন।`,
          `Warning: Only ${workingDatesInRange.length} working day(s) available in range for ${maxNeeded} subjects. Extend End Date or assign remaining dates manually.`
        )
      );
    } else {
      showFeedback(
        'success',
        pickLang(
          'শুক্রবার ও সরকারি ছুটি বাদ দিয়ে নির্বাচিত সময়সীমার মধ্যে স্বয়ংক্রিয়ভাবে তারিখ পূরণ করা হয়েছে।',
          'Conflict-free exam dates auto-filled within your selected Start & End dates (Fridays & holidays excluded).'
        )
      );
    }
  };

  const requestAutoFill = (targetClassIds: string[]) => {
    if (!isDateRangeValid) {
      showFeedback(
        'error',
        pickLang(
          'প্রথমে উপরের পরীক্ষার শুরু ও শেষের তারিখ নির্বাচন করুন।',
          'Select valid Examination Start Date and End Date first.'
        )
      );
      return;
    }

    const hasExistingDates = targetClassIds.some((cid) =>
      (formSlotsByClass[cid] || []).some((s) => Boolean(s.date))
    );
    if (hasExistingDates) {
      setPendingOverwriteClassIds(targetClassIds);
      return;
    }
    executeAutoFill(targetClassIds);
  };

  // Save/Submit/Approve/Publish ONLY the active class (builderActiveClassId) independently
  const handleSaveClassRoutine = async (
    requestedStatus: 'draft' | 'pending_approval' | 'approved' | 'published' | 'postponed'
  ) => {
    if (!formExamNameBn.trim() || !isDateRangeValid) {
      showFeedback(
        'error',
        pickLang(
          'পরীক্ষার নাম এবং সঠিক শুরু ও শেষের তারিখ নির্বাচন করুন।',
          'Exam name and valid Start/End dates are required.'
        )
      );
      return;
    }

    const clsSlots = (formSlotsByClass[builderActiveClassId] || []).filter(
      (s) => s.date && (s.subjectName || s.subjectBangla || s.subjectEnglish)
    );

    if (clsSlots.length === 0) {
      showFeedback(
        'error',
        pickLang(
          `${getClassNameLocalized(builderActiveClassId, language, classes)}-এর অন্তত একটি বিষয়ে পরীক্ষার তারিখ নির্ধারণ করুন।`,
          `Please assign exam dates to at least one subject in ${getClassNameLocalized(builderActiveClassId, language, classes)}.`
        )
      );
      return;
    }

    const outOfBoundsSlot = clsSlots.find((s) => s.date < formStartDate || s.date > formEndDate);
    if (outOfBoundsSlot) {
      showFeedback(
        'error',
        pickLang(
          `সতর্কতা: "${outOfBoundsSlot.subjectBangla || outOfBoundsSlot.subjectName}" বিষয়ের তারিখ নির্ধারিত পরীক্ষা সময়সীমার (${formatDateLocalized(formStartDate, 'bn')} - ${formatDateLocalized(formEndDate, 'bn')}) বাইরে রয়েছে।`,
          `Error: Date for "${outOfBoundsSlot.subjectEnglish || outOfBoundsSlot.subjectName}" falls outside the allowed range (${formStartDate} to ${formEndDate}).`
        )
      );
      return;
    }

    setIsSavingBuilder(true);
    try {
      const resolvedExamId = isNewExamMode ? `exam-${Date.now()}` : selectedExamId;
      const clsLabel = getClassNameLocalized(builderActiveClassId, 'bn', classes);
      const res = await saveExamRoutineConfig({
        id: !isNewExamMode && activeClassConfig?.classId === builderActiveClassId ? activeClassConfig.id : undefined,
        examId: resolvedExamId,
        classId: builderActiveClassId,
        examNameBangla: formExamNameBn.trim(),
        examNameEnglish: (formExamNameEn || formExamNameBn).trim(),
        session: formSession,
        startDate: formStartDate,
        endDate: formEndDate,
        defaultStartTime: formStartTime,
        defaultEndTime: formEndTime,
        entryTime: formEntryTime,
        examCenterBangla: formCenterBn,
        examCenterEnglish: formCenterEn,
        defaultRoomNo: formRoomNo,
        examFee: Number(formExamFee) || 0,
        classIds: [builderActiveClassId],
        classFees: { [builderActiveClassId]: Number(formExamFee) || 0 },
        classRoomMap: { [builderActiveClassId]: formRoomNo },
        instructionsBangla: formInstructionsBn.split('\n').map((x) => x.trim()).filter(Boolean),
        instructionsEnglish: formInstructionsEn.split('\n').map((x) => x.trim()).filter(Boolean),
        slots: clsSlots.map((s) => ({ ...s, classId: builderActiveClassId })),
        requestedStatus,
        sendNotification: builderNotify,
        reason:
          requestedStatus === 'published'
            ? `প্রধান শিক্ষক কর্তৃক ${clsLabel}-এর রুটিন প্রকাশনা`
            : requestedStatus === 'approved'
            ? `প্রধান শিক্ষক কর্তৃক ${clsLabel}-এর রুটিন অনুমোদন (Approved)`
            : requestedStatus === 'postponed'
            ? `প্রধান শিক্ষক কর্তৃক ${clsLabel}-এর রুটিন স্থগিত`
            : requestedStatus === 'pending_approval'
            ? `${clsLabel}-এর রুটিন প্রধান শিক্ষকের অনুমোদনের জন্য প্রেরিত`
            : `${clsLabel}-এর রুটিন খসড়া সংরক্ষণ`,
      });

      if (res.success) {
        if (isNewExamMode && res.config?.examId) {
          setSelectedExamId(res.config.examId);
          setIsNewExamMode(false);
        }
        setDirtyMetaByClass((prev) => {
          const copy = { ...prev };
          delete copy[builderActiveClassId];
          return copy;
        });
        showFeedback('success', res.message);
      } else {
        showFeedback('error', res.message);
      }
    } finally {
      setIsSavingBuilder(false);
    }
  };

  const handleIndependentWorkflowStep = async (
    action: 'publish' | 'postpone' | 'reopen_draft'
  ) => {
    if (!activeClassConfig || activeClassConfig.classId !== builderActiveClassId) {
      showFeedback(
        'error',
        pickLang(
          'অনুগ্রহ করে প্রথমে এই শ্রেণির রুটিনটি সংরক্ষণ করুন।',
          'Please save or approve this class routine first.'
        )
      );
      return;
    }
    setIsSavingBuilder(true);
    try {
      const clsLabel = getClassNameLocalized(builderActiveClassId, 'bn', classes);
      const res = await transitionExamRoutineWorkflow(activeClassConfig.id, {
        action,
        classId: builderActiveClassId,
        sendNotification: builderNotify,
        note:
          action === 'publish'
            ? `অনুমোদিত ${clsLabel} রুটিন আনুষ্ঠানিকভাবে প্রকাশ`
            : action === 'postpone'
            ? `প্রধান শিক্ষক কর্তৃক ${clsLabel} রুটিন স্থগিত ঘোষণা`
            : `${clsLabel} রুটিন সম্পাদনার জন্য খসড়া অবস্থায় খোলা হয়েছে`,
      });
      if (res.success) {
        showFeedback('success', res.message);
      } else {
        showFeedback('error', res.message);
      }
    } finally {
      setIsSavingBuilder(false);
    }
  };

  const handleRequestClassRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isHeadteacher || !activeClassConfig || activeClassConfig.classId !== builderActiveClassId) return;
    if (revisionReason.trim().length < 3) {
      showFeedback(
        'error',
        pickLang('সংশোধনের কারণ কমপক্ষে ৩ অক্ষরে লিখুন।', 'Revision reason must be at least 3 characters.')
      );
      return;
    }
    setIsSubmittingRevision(true);
    try {
      const res = await transitionExamRoutineWorkflow(activeClassConfig.id, {
        action: 'request_revision',
        classId: builderActiveClassId,
        note: revisionReason.trim(),
        sendNotification: builderNotify,
      });
      if (res.success) {
        setRevisionReason('');
        setIsRevisionModalOpen(false);
        showFeedback('success', res.message);
      } else {
        showFeedback('error', res.message);
      }
    } finally {
      setIsSubmittingRevision(false);
    }
  };

  const moveClassSlot = (index: number, delta: -1 | 1) => {
    setFormSlotsByClass((prev) => {
      const list = [...(prev[builderActiveClassId] || [])];
      const target = index + delta;
      if (target < 0 || target >= list.length) return prev;
      const [item] = list.splice(index, 1);
      list.splice(target, 0, item);
      return { ...prev, [builderActiveClassId]: list };
    });
  };

  const handleExportSingleClassPdf = async () => {
    if (!classPreviewRef.current) return;
    setIsExportingClassPdf(true);
    try {
      const clsSlug = getClassNameLocalized(builderActiveClassId, 'en', classes).replace(/\s+/g, '_');
      await exportElementToPdf({
        element: classPreviewRef.current,
        filename: `CCS_Routine_${clsSlug}_${formSession}.pdf`,
        orientation: 'portrait',
        format: 'a4',
        pixelRatio: 2,
        quality: 0.98,
        margin: 6,
      });
    } finally {
      setIsExportingClassPdf(false);
    }
  };

  // =========================================================================
  // HEADTEACHER SPECIAL CONTROL — OPTION 1 & OPTION 2 STATE
  // =========================================================================
  const [opt1ClassId, setOpt1ClassId] = useState<string>('class_5');
  const [opt1Action, setOpt1Action] = useState<'off' | 'postpone' | 'resume'>('postpone');
  const [opt1EffectiveDate, setOpt1EffectiveDate] = useState<string>('2026-11-16');
  const [opt1ResumeDate, setOpt1ResumeDate] = useState<string>('2026-12-01');
  const [opt1Reason, setOpt1Reason] = useState<string>('');
  const [opt1Notify, setOpt1Notify] = useState<boolean>(true);
  const [isSubmittingOpt1, setIsSubmittingOpt1] = useState(false);

  const opt1ClassConfig = useMemo(
    () => findClassRoutineConfig(selectedExamId, opt1ClassId),
    [findClassRoutineConfig, selectedExamId, opt1ClassId]
  );

  const handleOption1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isHeadteacher) return;
    if (opt1Reason.trim().length < 3) {
      showFeedback(
        'error',
        pickLang('কারণ কমপক্ষে ৩ অক্ষরে লিখুন।', 'Please provide a clear reason (min 3 characters).')
      );
      return;
    }
    setIsSubmittingOpt1(true);
    try {
      const res = await controlClassExamStatus(selectedExamId, {
        classId: opt1ClassId,
        action: opt1Action,
        effectiveDate: opt1EffectiveDate,
        resumeNewStartDate: opt1Action === 'resume' ? opt1ResumeDate : undefined,
        reason: opt1Reason.trim(),
        sendNotification: opt1Notify,
      });
      if (res.success) {
        setOpt1Reason('');
        showFeedback('success', res.message);
      } else {
        showFeedback('error', res.message);
      }
    } finally {
      setIsSubmittingOpt1(false);
    }
  };

  const [opt2ClassId, setOpt2ClassId] = useState<string>('class_5');
  const [opt2SlotId, setOpt2SlotId] = useState<string>('');
  const [opt2NewDate, setOpt2NewDate] = useState<string>('2026-12-02');
  const [opt2NewStartTime, setOpt2NewStartTime] = useState<string>('10:00 AM');
  const [opt2NewEndTime, setOpt2NewEndTime] = useState<string>('01:00 PM');
  const [opt2NewRoomNo, setOpt2NewRoomNo] = useState<string>('');
  const [opt2Reason, setOpt2Reason] = useState<string>('');
  const [opt2Notify, setOpt2Notify] = useState<boolean>(true);
  const [isSubmittingOpt2, setIsSubmittingOpt2] = useState(false);

  const opt2ClassSlots = useMemo(() => {
    const cfg = findClassRoutineConfig(selectedExamId, opt2ClassId);
    const list =
      cfg?.slots && cfg.slots.length > 0
        ? cfg.slots.filter((s) => s.classId === opt2ClassId)
        : examRoutines.filter((r) => r.examId === selectedExamId && r.classId === opt2ClassId);
    return [...list].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }, [findClassRoutineConfig, examRoutines, selectedExamId, opt2ClassId]);

  useEffect(() => {
    if (opt2ClassSlots.length > 0 && !opt2ClassSlots.some((s) => s.id === opt2SlotId)) {
      const first = opt2ClassSlots[0];
      setOpt2SlotId(first.id);
      setOpt2NewStartTime(first.startTime);
      setOpt2NewEndTime(first.endTime);
      setOpt2NewRoomNo(first.roomNo || '');
    } else if (opt2ClassSlots.length === 0) {
      setOpt2SlotId('');
    }
  }, [opt2ClassSlots, opt2SlotId]);

  const selectedOpt2Slot = useMemo(
    () => opt2ClassSlots.find((s) => s.id === opt2SlotId),
    [opt2ClassSlots, opt2SlotId]
  );

  const handleOption2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isHeadteacher || !selectedOpt2Slot) return;
    if (opt2Reason.trim().length < 3) {
      showFeedback(
        'error',
        pickLang('পরিবর্তনের কারণ লেখা বাধ্যতামূলক।', 'Reason for special rescheduling is required.')
      );
      return;
    }
    setIsSubmittingOpt2(true);
    try {
      const res = await applySpecialSubjectExamChange(selectedExamId, {
        classId: opt2ClassId,
        slotId: selectedOpt2Slot.id,
        subjectId: selectedOpt2Slot.subjectId,
        newDate: opt2NewDate,
        newStartTime: opt2NewStartTime,
        newEndTime: opt2NewEndTime,
        newRoomNo: opt2NewRoomNo || undefined,
        reason: opt2Reason.trim(),
        sendNotification: opt2Notify,
      });
      if (res.success) {
        setOpt2Reason('');
        showFeedback('success', res.message);
      } else {
        showFeedback('error', res.message);
      }
    } finally {
      setIsSubmittingOpt2(false);
    }
  };

  // Aggregated revisions across all classes for selectedExamId
  const examAllRevisions = useMemo(() => {
    const items: Array<{
      id: string;
      classId?: string;
      timestamp: string;
      summary: string;
      reason: string;
      oldValue?: string;
      newValue?: string;
      changedBy: string;
    }> = [];
    examRoutineConfigs
      .filter((c) => c.examId === selectedExamId)
      .forEach((cfg) => {
        (cfg.revisionHistory || []).forEach((rev) => {
          items.push({ ...rev, classId: cfg.classId });
        });
      });
    return items.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
  }, [examRoutineConfigs, selectedExamId]);

  const activeClassIsPublished =
    Boolean(activeClassConfig) &&
    activeClassConfig?.classId === builderActiveClassId &&
    activeClassConfig?.status === 'published';

  const activeClassIsApproved =
    Boolean(activeClassConfig) &&
    activeClassConfig?.classId === builderActiveClassId &&
    activeClassConfig?.status === 'approved';

  return (
    <div className="space-y-4">
      {/* Top Exam Picker & View Switcher Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-emerald-800" />
              <span>
                {pickLang('পরীক্ষার রুটিন ম্যানেজমেন্ট সিস্টেম', 'Examination Routine Management System')}
              </span>
            </h2>
            <p className="text-xs text-slate-500">
              {pickLang(
                'প্রতিটি শ্রেণির (Play – Class 5) সম্পূর্ণ স্বতন্ত্র রুটিন তৈরি, অনুমোদন, সংস্করণ নিয়ন্ত্রণ ও প্রবেশপত্র সংযোগ।',
                'Independent class-wise routine setup (Play – Class 5), approval workflow, revision control & Admit Card sync.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={isNewExamMode ? '__NEW__' : selectedExamId}
              onChange={(e) => {
                if (e.target.value === '__NEW__') {
                  setIsNewExamMode(true);
                  setFormExamNameBn('');
                  setFormExamNameEn('');
                  setSubView('builder');
                } else {
                  setIsNewExamMode(false);
                  setSelectedExamId(e.target.value);
                }
              }}
              className="min-h-[42px] px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-900"
            >
              {exams.map((ex) => {
                const pubCount = classes.filter((cls) => {
                  const cfg = findClassRoutineConfig(ex.id, cls.id);
                  return Boolean(cfg && (cfg.status === 'published' || cfg.publishedVersion));
                }).length;
                return (
                  <option key={ex.id} value={ex.id}>
                    {pickLang(ex.nameBangla, ex.nameEnglish || ex.nameBangla)} ({localizeDigits(pubCount, language)}/{localizeDigits(classes.length, language)}{' '}
                    {pickLang('প্রকাশিত', 'Published')})
                  </option>
                );
              })}
              {canBuild && (
                <option value="__NEW__">
                  {pickLang('+ নতুন পরীক্ষার রুটিন তৈরি করুন', '+ Create New Examination Routine')}
                </option>
              )}
            </select>

            {canBuild && (
              <button
                type="button"
                onClick={() => {
                  setIsNewExamMode(true);
                  setFormExamNameBn('');
                  setFormExamNameEn('');
                  setSubView('builder');
                }}
                className="min-h-[42px] px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-amber-300" />
                <span>{pickLang('নতুন পরীক্ষার রুটিন', 'New Exam Routine')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean Tab Bar */}
        <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100">
          {!isLockedStudentOrGuardian && (
            <button
              type="button"
              onClick={() => setSubView('teachers_copy')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors ${
                subView === 'teachers_copy'
                  ? 'bg-emerald-900 text-white border-emerald-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{pickLang('শিক্ষক কপি (সম্মিলিত)', "Teacher's Copy (Combined)")}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSubView('students_copy')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors ${
              subView === 'students_copy'
                ? 'bg-emerald-900 text-white border-emerald-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>{pickLang('শিক্ষার্থী কপি (একক ও ব্যাচ)', "Student's Copy (Individual)")}</span>
          </button>

          {canBuild && (
            <button
              type="button"
              onClick={() => setSubView('builder')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors ${
                subView === 'builder'
                  ? 'bg-emerald-900 text-white border-emerald-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{pickLang('রুটিন তৈরি ও সম্পাদনা', 'Create & Edit Routine')}</span>
            </button>
          )}

          {isHeadteacher && (
            <button
              type="button"
              onClick={() => setSubView('special_controls')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors ${
                subView === 'special_controls'
                  ? 'bg-slate-900 text-amber-300 border-slate-900'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{pickLang('প্রধান শিক্ষকের বিশেষ নিয়ন্ত্রণ', 'Headteacher Special Controls')}</span>
            </button>
          )}

          {!isLockedStudentOrGuardian && (
            <button
              type="button"
              onClick={() => setSubView('audit_history')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors ${
                subView === 'audit_history'
                  ? 'bg-emerald-900 text-white border-emerald-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>{pickLang('পরিবর্তনের ইতিহাস', 'Revision & Audit History')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          className={`no-print p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-700 flex-shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* VIEW 1: TEACHER'S COPY (COMBINED PUBLISHED MATRIX) */}
      {subView === 'teachers_copy' && !isLockedStudentOrGuardian && (
        <ExamRoutineTeacherCopy
          examId={selectedExamId}
          onPublishSuccess={(msg) => showFeedback('success', msg)}
        />
      )}

      {/* VIEW 2: STUDENT'S COPY (INDIVIDUAL & BATCH) */}
      {subView === 'students_copy' && (
        <ExamRoutineStudentCopy
          examId={selectedExamId}
          restrictedStudentId={isLockedStudentOrGuardian ? lockedStudentId : undefined}
        />
      )}

      {/* VIEW 3: CLASS-WISE INDEPENDENT ROUTINE BUILDER */}
      {subView === 'builder' && canBuild && (
        <div className="space-y-4 no-print">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            {/* TOP SECTION: START & END DATE PICKERS FIRST */}
            <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-emerald-950">
                    {pickLang(
                      'ধাপ ১: পরীক্ষার সময়সীমা (শুরু ও শেষের তারিখ) ও সাধারণ তথ্য নির্ধারণ',
                      'Step 1: Examination Start & End Dates and Header Info'
                    )}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {pickLang(
                      'প্রথমে পরীক্ষার শুরু ও শেষের তারিখ নির্বাচন করুন — তারিখ নির্ধারণের পরই Auto-Fill বাটন কার্যকর হবে এবং সকল বিষয় এই সীমার মধ্যে থাকবে।',
                      'Select Examination Start & End Dates first to unlock Auto-Fill and enforce date range bounds for all subjects.'
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!isDateRangeValid}
                  onClick={() => requestAutoFill(classes.map((c) => c.id))}
                  className="min-h-[40px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-amber-300 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{pickLang('সকল শ্রেণিতে Auto-Fill', 'Auto-Fill All 7 Classes')}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    {pickLang('পরীক্ষা শুরুর তারিখ *', 'Exam Start Date *')}
                  </label>
                  <input
                    data-testid="routine-start-date-input"
                    type="date"
                    value={formStartDate}
                    onChange={(e) => {
                      setFormStartDate(e.target.value);
                      updateCurrentClassMeta({ startDate: e.target.value });
                    }}
                    className="w-full min-h-[40px] px-3 py-1.5 border border-emerald-400 bg-white rounded-lg font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    {pickLang('পরীক্ষা শেষের তারিখ *', 'Exam End Date *')}
                  </label>
                  <input
                    data-testid="routine-end-date-input"
                    type="date"
                    min={formStartDate || undefined}
                    value={formEndDate}
                    onChange={(e) => {
                      setFormEndDate(e.target.value);
                      updateCurrentClassMeta({ endDate: e.target.value });
                    }}
                    className="w-full min-h-[40px] px-3 py-1.5 border border-emerald-400 bg-white rounded-lg font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('পরীক্ষার নাম (বাংলা)*', 'Exam Name (Bangla)*')}
                  </label>
                  <input
                    type="text"
                    value={formExamNameBn}
                    onChange={(e) => setFormExamNameBn(e.target.value)}
                    placeholder="যেমন: ১ম সাময়িক পরীক্ষা ২০২৬"
                    className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 bg-white rounded-lg font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('পরীক্ষার নাম (ইংরেজি)', 'Exam Name (English)')}
                  </label>
                  <input
                    type="text"
                    value={formExamNameEn}
                    onChange={(e) => setFormExamNameEn(e.target.value)}
                    placeholder="e.g. 1st Terminal Exam 2026"
                    className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 bg-white rounded-lg font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('শিক্ষাবর্ষ (Session)', 'Academic Session')}
                  </label>
                  <input
                    type="text"
                    value={formSession}
                    onChange={(e) => setFormSession(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 bg-white rounded-lg font-bold tabular-nums"
                  />
                </div>
              </div>

              {!isDateRangeValid ? (
                <div className="text-[11px] font-bold text-rose-700 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>
                    {pickLang(
                      'অনুগ্রহ করে বৈধ শুরুর ও শেষের তারিখ নির্বাচন করুন (শেষের তারিখ অবশ্যই শুরুর তারিখের সমান বা পরের হতে হবে)।',
                      'Please select valid Start & End Dates (End Date must be on or after Start Date).'
                    )}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-emerald-900 tabular-nums">
                    {pickLang(
                      `নির্বাচিত সময়সীমায় মোট কর্মদিবস (শুক্রবার ও সরকারি ছুটি বাদে): ${localizeDigits(workingDatesInRange.length, 'bn')} দিন`,
                      `Working exam days inside range (excluding Fridays & holidays): ${workingDatesInRange.length} day(s)`
                    )}
                  </span>
                  {insufficientWorkingDays && (
                    <span className="font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded">
                      {pickLang(
                        `সতর্কতা: বিষয় সংখ্যা (${localizeDigits(currentBuilderClassSlots.length, 'bn')}) কর্মদিবসের চেয়ে বেশি! শেষের তারিখ বাড়ান।`,
                        `Warning: Subjects (${currentBuilderClassSlots.length}) exceed working days in range (${workingDatesInRange.length}).`
                      )}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* STEP 2: 7 INDEPENDENT CLASS TABS (PLAY - CLASS FIVE) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                    {pickLang(
                      'ধাপ ২: শ্রেণিভিত্তিক স্বতন্ত্র রুটিন নির্বাচন (Play – Class Five)',
                      'Step 2: Select Class for Independent Routine Setup (Play – Class Five)'
                    )}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {pickLang(
                      'প্রতিটি শ্রেণির রুটিন, ফি, কক্ষ, সংস্করণ (v1/v2) এবং অনুমোদন সম্পূর্ণ আলাদাভাবে সংরক্ষিত হয়।',
                      'Each class saves its own independent routine, exam fee, room, approval status & version.'
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!isDateRangeValid}
                    onClick={() => requestAutoFill([builderActiveClassId])}
                    className="min-h-[38px] px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>
                      {pickLang(
                        `${getClassNameLocalized(builderActiveClassId, language, classes)}-এ Auto-Fill`,
                        `Auto-Fill ${getClassNameLocalized(builderActiveClassId, language, classes)}`
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsClassPreviewOpen(true)}
                    className="min-h-[38px] px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{pickLang('শ্রেণির রুটিন প্রিভিউ', 'Preview Class')}</span>
                  </button>
                </div>
              </div>

              {/* 12 Class Selector Tabs with Independent Status */}
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1.5">
                {classes.map((cls) => {
                  const cfg = findClassRoutineConfig(selectedExamId, cls.id);
                  const hasOwnCfg = Boolean(cfg && cfg.classId === cls.id);
                  const clsStop = hasOwnCfg ? cfg?.classStatuses?.[cls.id] : undefined;
                  const scheduledCount = (formSlotsByClass[cls.id] || []).filter((s) => s.date).length;
                  const isActive = builderActiveClassId === cls.id;

                  let statusText = pickLang('তৈরি হয়নি', 'No Routine');
                  let badgeCls = 'bg-slate-200 text-slate-700';
                  if (hasOwnCfg && cfg) {
                    if (cfg.status === 'postponed' || clsStop?.status === 'off' || clsStop?.status === 'postponed') {
                      statusText =
                        clsStop?.status === 'off'
                          ? pickLang('বন্ধ', 'Off')
                          : pickLang('স্থগিত', 'Postponed');
                      badgeCls = 'bg-rose-100 text-rose-800';
                    } else if (cfg.status === 'published') {
                      statusText = `${pickLang('প্রকাশিত', 'Published')} v${cfg.currentVersion || 1}`;
                      badgeCls = 'bg-emerald-100 text-emerald-900';
                    } else if (cfg.status === 'pending_approval') {
                      statusText = `${pickLang('অপেক্ষমাণ', 'Pending Approval')} v${cfg.currentVersion || 1}`;
                      badgeCls = 'bg-amber-100 text-amber-900';
                    } else if (cfg.status === 'approved') {
                      statusText = `${pickLang('অনুমোদিত', 'Approved')} v${cfg.currentVersion || 1}`;
                      badgeCls = 'bg-sky-100 text-sky-900';
                    } else {
                      statusText = `${pickLang('খসড়া', 'Draft')} v${cfg.currentVersion || 1}`;
                      badgeCls = 'bg-slate-200 text-slate-800';
                    }
                  }

                  return (
                    <button
                      key={cls.id}
                      type="button"
                      data-testid={`class-routine-tab-${cls.id}`}
                      onClick={() => setBuilderActiveClassId(cls.id)}
                      className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-emerald-900 text-white border-emerald-900 shadow-sm'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold truncate">
                          {getClassNameLocalized(cls, language, classes)}
                        </span>
                        <span
                          className={`text-[10px] font-mono font-bold tabular-nums ${
                            isActive ? 'text-amber-300' : 'text-slate-500'
                          }`}
                        >
                          {localizeDigits(scheduledCount, language)}
                        </span>
                      </div>
                      <div
                        className={`mt-1 inline-block text-[9px] font-bold px-1.5 py-0.5 rounded ${
                          isActive ? 'bg-white/15 text-amber-200' : badgeCls
                        }`}
                      >
                        {statusText}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STEP 3: ACTIVE CLASS METADATA (Independent Fee, Room, Default Times, Code & Version) */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-black text-emerald-950">
                    {getClassNameLocalized(builderActiveClassId, language, classes)}
                  </span>
                  {activeClassConfig && activeClassConfig.classId === builderActiveClassId ? (
                    <>
                      {activeClassConfig.routineCode && (
                        <span className="text-[10px] font-mono font-bold bg-white border border-slate-300 px-2 py-0.5 rounded text-slate-700">
                          {activeClassConfig.routineCode}
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          activeClassConfig.status === 'published'
                            ? 'bg-emerald-100 text-emerald-900'
                            : activeClassConfig.status === 'approved'
                            ? 'bg-sky-100 text-sky-900'
                            : activeClassConfig.status === 'postponed'
                            ? 'bg-rose-100 text-rose-900'
                            : activeClassConfig.status === 'pending_approval'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        {activeClassConfig.status.replace('_', ' ').toUpperCase()} · v{activeClassConfig.currentVersion || 1}
                      </span>
                    </>
                  ) : (
                    <span className="text-[10px] font-semibold text-slate-500">
                      {pickLang('নতুন শ্রেণির রুটিন (সংরক্ষিত নয়)', 'New Unsaved Class Routine')}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {activeClassConfig && activeClassConfig.classId === builderActiveClassId && (
                    <button
                      type="button"
                      onClick={() => {
                        if (activeClassIsPublished) {
                          setIsRevisionModalOpen(true);
                        } else {
                          handleIndependentWorkflowStep('reopen_draft');
                        }
                      }}
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-emerald-800" />
                      <span>
                        {activeClassIsPublished
                          ? pickLang(
                              `সম্পাদনা / নতুন ভার্সন (v${(activeClassConfig?.currentVersion || 1) + 1})`,
                              `Edit / Revision (v${(activeClassConfig?.currentVersion || 1) + 1})`
                            )
                          : pickLang('সম্পাদনা (Edit)', 'Edit')}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsClassPreviewOpen(true)}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-700" />
                    <span>{pickLang('PDF / প্রিন্ট', 'Download PDF / Print')}</span>
                  </button>

                  {isHeadteacher && activeClassConfig && activeClassConfig.classId === builderActiveClassId && activeClassConfig.status !== 'postponed' && (
                    <button
                      type="button"
                      disabled={isSavingBuilder}
                      onClick={() => handleIndependentWorkflowStep('postpone')}
                      className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>{pickLang('স্থগিত (Postpone)', 'Postpone')}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('শ্রেণির পরীক্ষার ফি (৳)', 'Class Exam Fee (৳)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formExamFee}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setFormExamFee(val);
                      updateCurrentClassMeta({ examFee: val });
                    }}
                    className="w-full min-h-[38px] px-2.5 py-1 border border-slate-300 bg-white rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('শ্রেণির কক্ষ নং', 'Class Room No')}
                  </label>
                  <input
                    type="text"
                    value={formRoomNo}
                    onChange={(e) => {
                      setFormRoomNo(e.target.value);
                      updateCurrentClassMeta({ roomNo: e.target.value });
                    }}
                    className="w-full min-h-[38px] px-2.5 py-1 border border-slate-300 bg-white rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('শুরুর সময়', 'Start Time')}
                  </label>
                  <input
                    type="text"
                    value={formStartTime}
                    onChange={(e) => {
                      setFormStartTime(e.target.value);
                      updateCurrentClassMeta({ defaultStartTime: e.target.value });
                    }}
                    className="w-full min-h-[38px] px-2.5 py-1 border border-slate-300 bg-white rounded-lg font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('শেষের সময়', 'End Time')}
                  </label>
                  <input
                    type="text"
                    value={formEndTime}
                    onChange={(e) => {
                      setFormEndTime(e.target.value);
                      updateCurrentClassMeta({ defaultEndTime: e.target.value });
                    }}
                    className="w-full min-h-[38px] px-2.5 py-1 border border-slate-300 bg-white rounded-lg font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('হলে প্রবেশ', 'Entry Time')}
                  </label>
                  <input
                    type="text"
                    value={formEntryTime}
                    onChange={(e) => {
                      setFormEntryTime(e.target.value);
                      updateCurrentClassMeta({ entryTime: e.target.value });
                    }}
                    className="w-full min-h-[38px] px-2.5 py-1 border border-slate-300 bg-white rounded-lg font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('পরীক্ষা কেন্দ্র (বাংলা)', 'Exam Center')}
                  </label>
                  <input
                    type="text"
                    value={formCenterBn}
                    onChange={(e) => {
                      setFormCenterBn(e.target.value);
                      updateCurrentClassMeta({ examCenterBangla: e.target.value });
                    }}
                    className="w-full min-h-[38px] px-2.5 py-1 border border-slate-300 bg-white rounded-lg"
                  />
                </div>
              </div>
            </div>

            {/* Active Class Subject Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700 font-bold">
                  <tr>
                    <th className="p-2 text-center w-14">{pickLang('ক্রম', 'Order')}</th>
                    <th className="p-2 text-left">{pickLang('বিষয়', 'Subject')}</th>
                    <th className="p-2 text-center w-36">{pickLang('তারিখ', 'Date')}</th>
                    <th className="p-2 text-center w-24">{pickLang('শুরু', 'Start')}</th>
                    <th className="p-2 text-center w-24">{pickLang('শেষ', 'End')}</th>
                    <th className="p-2 text-center w-24">{pickLang('কক্ষ', 'Room')}</th>
                    <th className="p-2 text-left w-36">{pickLang('পরিদর্শক', 'Invigilator')}</th>
                    <th className="p-2 text-center w-24">{pickLang('অবস্থা', 'Status')}</th>
                    <th className="p-2 text-center w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentBuilderClassSlots.map((slot, idx) => {
                    const onHoliday = slot.date ? isHolidayDate(slot.date) : false;
                    const outOfRange = Boolean(
                      slot.date && isDateRangeValid && (slot.date < formStartDate || slot.date > formEndDate)
                    );
                    return (
                      <tr
                        key={slot.id}
                        className={
                          onHoliday || outOfRange
                            ? 'bg-rose-50/70'
                            : slot.status === 'off' || slot.status === 'postponed'
                            ? 'bg-amber-50/60'
                            : 'hover:bg-slate-50/60'
                        }
                      >
                        <td className="p-1.5 text-center">
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveClassSlot(idx, -1)}
                              className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                              title={pickLang('উপরে নিন', 'Move Up')}
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === currentBuilderClassSlots.length - 1}
                              onClick={() => moveClassSlot(idx, 1)}
                              className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                              title={pickLang('নিচে নিন', 'Move Down')}
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="p-2 font-bold text-slate-900">
                          <div>
                            {pickLang(
                              slot.subjectBangla || slot.subjectName,
                              slot.subjectEnglish || slot.subjectName
                            )}
                          </div>
                          {onHoliday && (
                            <div className="text-[10px] font-semibold text-rose-700">
                              {pickLang('সতর্কতা: শুক্রবার/ছুটির দিন', 'Warning: Holiday/Friday')}
                            </div>
                          )}
                          {outOfRange && (
                            <div className="text-[10px] font-semibold text-rose-700">
                              {pickLang('সময়সীমার বাইরে!', 'Outside Start/End Date Range!')}
                            </div>
                          )}
                        </td>
                        <td className="p-2">
                          <input
                            type="date"
                            min={formStartDate || undefined}
                            max={formEndDate || undefined}
                            value={slot.date}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val && isDateRangeValid && (val < formStartDate || val > formEndDate)) {
                                showFeedback(
                                  'error',
                                  pickLang(
                                    'তারিখটি পরীক্ষার শুরু ও শেষের তারিখের মধ্যে হতে হবে।',
                                    'Subject exam date must stay within Start and End Dates.'
                                  )
                                );
                                return;
                              }
                              setFormSlotsByClass((prev) => ({
                                ...prev,
                                [builderActiveClassId]: (prev[builderActiveClassId] || []).map((x) =>
                                  x.id === slot.id
                                    ? { ...x, date: val, dayName: val ? getWeekdayName(val, 'bn') : '' }
                                    : x
                                ),
                              }));
                            }}
                            className="w-full px-2 py-1 border border-slate-300 rounded font-mono"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={slot.startTime}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormSlotsByClass((prev) => ({
                                ...prev,
                                [builderActiveClassId]: (prev[builderActiveClassId] || []).map((x) =>
                                  x.id === slot.id ? { ...x, startTime: val } : x
                                ),
                              }));
                            }}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-center tabular-nums"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={slot.endTime}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormSlotsByClass((prev) => ({
                                ...prev,
                                [builderActiveClassId]: (prev[builderActiveClassId] || []).map((x) =>
                                  x.id === slot.id ? { ...x, endTime: val } : x
                                ),
                              }));
                            }}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-center tabular-nums"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={slot.roomNo}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormSlotsByClass((prev) => ({
                                ...prev,
                                [builderActiveClassId]: (prev[builderActiveClassId] || []).map((x) =>
                                  x.id === slot.id ? { ...x, roomNo: val } : x
                                ),
                              }));
                            }}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-center"
                          />
                        </td>
                        <td className="p-2">
                          <select
                            value={slot.invigilatorTeacherId || ''}
                            onChange={(e) => {
                              const tId = e.target.value;
                              const tch = teachers.find((t) => t.id === tId);
                              setFormSlotsByClass((prev) => ({
                                ...prev,
                                [builderActiveClassId]: (prev[builderActiveClassId] || []).map((x) =>
                                  x.id === slot.id
                                    ? {
                                        ...x,
                                        invigilatorTeacherId: tId,
                                        invigilatorTeacherName: tch?.nameBangla,
                                      }
                                    : x
                                ),
                              }));
                            }}
                            className="w-full px-1.5 py-1 border border-slate-300 rounded bg-white"
                          >
                            <option value="">{pickLang('নির্বাচন...', 'Select...')}</option>
                            {teachers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {pickLang(t.nameBangla, t.nameEnglish)} (
                                {getDesignationLocalized(t.designation, language)})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2 text-center">
                          <select
                            value={slot.status || 'scheduled'}
                            onChange={(e) => {
                              const st = e.target.value as 'scheduled' | 'off' | 'postponed';
                              setFormSlotsByClass((prev) => ({
                                ...prev,
                                [builderActiveClassId]: (prev[builderActiveClassId] || []).map((x) =>
                                  x.id === slot.id ? { ...x, status: st } : x
                                ),
                              }));
                            }}
                            className="px-1.5 py-1 border border-slate-300 rounded bg-white text-[11px] font-bold"
                          >
                            <option value="scheduled">{pickLang('নির্ধারিত', 'Scheduled')}</option>
                            <option value="postponed">{pickLang('স্থগিত', 'Postponed')}</option>
                            <option value="off">{pickLang('বন্ধ', 'Off')}</option>
                          </select>
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setFormSlotsByClass((prev) => ({
                                ...prev,
                                [builderActiveClassId]: (prev[builderActiveClassId] || []).filter(
                                  (x) => x.id !== slot.id
                                ),
                              }));
                            }}
                            title={pickLang('বিষয় বাদ দিন', 'Remove Subject')}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Add Extra Subject to Active Class */}
            <div className="flex items-center gap-2 text-xs">
              <input
                type="text"
                value={customSubjectName}
                onChange={(e) => setCustomSubjectName(e.target.value)}
                placeholder={pickLang(
                  'এই শ্রেণির জন্য নতুন বিষয়ের নাম যোগ করুন...',
                  'Add custom subject to this class...'
                )}
                className="flex-1 min-h-[38px] px-3 py-1.5 border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={() => {
                  const nm = customSubjectName.trim();
                  if (!nm) return;
                  const defaultDt = isDateRangeValid ? formStartDate : '';
                  const newSlot: ExamRoutineItem = {
                    id: `custom-${builderActiveClassId}-${Date.now()}`,
                    examId: selectedExamId,
                    classId: builderActiveClassId,
                    date: defaultDt,
                    dayName: defaultDt ? getWeekdayName(defaultDt, 'bn') : '',
                    startTime: formStartTime,
                    endTime: formEndTime,
                    subjectId: `sub-custom-${Date.now()}`,
                    subjectName: nm,
                    subjectBangla: nm,
                    subjectEnglish: nm,
                    roomNo: formRoomNo,
                    status: 'scheduled',
                  };
                  setFormSlotsByClass((prev) => ({
                    ...prev,
                    [builderActiveClassId]: [...(prev[builderActiveClassId] || []), newSlot],
                  }));
                  setCustomSubjectName('');
                }}
                className="min-h-[38px] px-3.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-bold cursor-pointer"
              >
                {pickLang('+ বিষয় যোগ', '+ Add Subject')}
              </button>
            </div>

            {/* Class-Wise Instructions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang(
                    `${getClassNameLocalized(builderActiveClassId, 'bn', classes)} নির্দেশনা (বাংলা — প্রতি লাইনে একটি)`,
                    'Class Instructions (Bangla — 1 per line)'
                  )}
                </label>
                <textarea
                  rows={3}
                  value={formInstructionsBn}
                  onChange={(e) => {
                    setFormInstructionsBn(e.target.value);
                    updateCurrentClassMeta({ instructionsBangla: e.target.value });
                  }}
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang(
                    `${getClassNameLocalized(builderActiveClassId, 'bn', classes)} নির্দেশনা (ইংরেজি — প্রতি লাইনে একটি)`,
                    'Class Instructions (English — 1 per line)'
                  )}
                </label>
                <textarea
                  rows={3}
                  value={formInstructionsEn}
                  onChange={(e) => {
                    setFormInstructionsEn(e.target.value);
                    updateCurrentClassMeta({ instructionsEnglish: e.target.value });
                  }}
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* Save & Publish Footer (Per-Class Independent Actions) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={builderNotify}
                  onChange={(e) => setBuilderNotify(e.target.checked)}
                  className="accent-emerald-800 w-4 h-4"
                />
                <span>
                  {pickLang(
                    'প্রকাশনার সাথে সাথে এই শ্রেণির শিক্ষার্থী ও অভিভাবকদের নোটিফিকেশন পাঠান',
                    'Send in-app notification to this class upon publication'
                  )}
                </span>
              </label>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={isSavingBuilder || activeClassIsPublished}
                  onClick={() => handleSaveClassRoutine('draft')}
                  className="min-h-[42px] px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{pickLang('খসড়া সংরক্ষণ (Save Draft)', 'Save Draft')}</span>
                </button>

                <button
                  type="button"
                  disabled={isSavingBuilder || activeClassIsPublished}
                  onClick={() => handleSaveClassRoutine('pending_approval')}
                  className="min-h-[42px] px-3.5 py-2 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{pickLang('অনুমোদনের জন্য জমা (Submit)', 'Submit for Approval')}</span>
                </button>

                {isHeadteacher && (
                  <>
                    <button
                      type="button"
                      disabled={isSavingBuilder || activeClassIsPublished}
                      onClick={() => handleSaveClassRoutine('approved')}
                      className="min-h-[42px] px-4 py-2 bg-sky-800 hover:bg-sky-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4 text-sky-200" />
                      <span>
                        {activeClassIsApproved
                          ? pickLang('অনুমোদিত (Approved) ✓', 'Approved ✓')
                          : pickLang('অনুমোদন করুন (Approve)', 'Approve')}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isSavingBuilder || !activeClassIsApproved}
                      title={
                        !activeClassIsApproved
                          ? pickLang(
                              'প্রথমে এই শ্রেণির রুটিন Approve করুন, তারপর Publish করা যাবে।',
                              'Approve this class routine first before Publishing.'
                            )
                          : undefined
                      }
                      onClick={() => handleIndependentWorkflowStep('publish')}
                      className="min-h-[42px] px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-4 h-4 text-amber-300" />
                      <span>
                        {activeClassIsPublished
                          ? pickLang('প্রকাশিত (Published)', 'Published')
                          : pickLang('প্রকাশ করুন (Publish)', 'Publish')}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 4: HEADTEACHER SPECIAL CONTROLS (STRICTLY HEADTEACHER ONLY) */}
      {subView === 'special_controls' && (
        <div className="no-print">
          {!isHeadteacher ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
              <Lock className="w-8 h-8 text-rose-700 mx-auto" />
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang('প্রবেশাধিকার সংরক্ষিত (শুধুমাত্র প্রধান শিক্ষক)', 'Restricted to Headteacher Only')}
              </h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                {pickLang(
                  'কোনো শ্রেণির পরীক্ষা সাময়িকভাবে বন্ধ/স্থগিত করা কিংবা শ্রেণি ও বিষয়ভিত্তিক বিশেষ পরীক্ষার তারিখ নির্ধারণের ক্ষমতা শুধুমাত্র প্রধান শিক্ষকের জন্য সংরক্ষিত।',
                  'Only the Headteacher is authorized to pause/postpone a class examination or apply special subject-wise rescheduling.'
                )}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* OPTION 1: Class Examination Off / Postpone / Resume */}
              <form
                onSubmit={handleOption1Submit}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="border-b border-slate-100 pb-3">
                  <div className="text-[11px] font-bold text-rose-700 uppercase tracking-wide">
                    {pickLang('অপশন ১ — প্রধান শিক্ষক বিশেষ নিয়ন্ত্রণ', 'Option 1 — Headteacher Control')}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                    <PauseCircle className="w-4 h-4 text-rose-700" />
                    <span>
                      {pickLang(
                        'শ্রেণিভিত্তিক পরীক্ষা বন্ধ / স্থগিত / পুনরায় চালু',
                        'Class Examination Off / Postpone / Resume'
                      )}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {pickLang(
                      'শুধুমাত্র নির্বাচিত শ্রেণির পরীক্ষা বন্ধ বা স্থগিত হবে; অন্যান্য শ্রেণির পরীক্ষা স্বাভাবিকভাবে চলমান থাকবে।',
                      'Affects ONLY the selected class; all other classes continue unaffected.'
                    )}
                  </p>
                </div>

                {!opt1ClassConfig && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                    {pickLang(
                      'এই শ্রেণির জন্য এখনো রুটিন সংরক্ষিত হয়নি। প্রথমে "রুটিন তৈরি ও সম্পাদনা" থেকে শ্রেণিটির রুটিন সংরক্ষণ করুন।',
                      'Please save a routine for this class first before applying class controls.'
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {pickLang('শ্রেণি নির্বাচন*', 'Select Class*')}
                    </label>
                    <select
                      value={opt1ClassId}
                      onChange={(e) => setOpt1ClassId(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg font-bold bg-slate-50"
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
                      {pickLang('কার্যক্রম নির্বাচন*', 'Select Action*')}
                    </label>
                    <select
                      value={opt1Action}
                      onChange={(e) => setOpt1Action(e.target.value as any)}
                      className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg font-bold bg-slate-50"
                    >
                      <option value="postpone">{pickLang('স্থগিত করুন (Postpone)', 'Postpone Class Exam')}</option>
                      <option value="off">{pickLang('পরীক্ষা বন্ধ রাখুন (Off)', 'Turn Class Exam OFF')}</option>
                      <option value="resume">{pickLang('পুনরায় চালু করুন (Resume)', 'Resume Class Exam')}</option>
                    </select>
                  </div>
                </div>

                {opt1ClassConfig?.classStatuses?.[opt1ClassId] && (
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs flex items-center justify-between">
                    <span className="text-slate-600">{pickLang('বর্তমান অবস্থা:', 'Current Status:')}</span>
                    <span className="font-bold text-slate-900 uppercase">
                      {opt1ClassConfig.classStatuses[opt1ClassId].status}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {pickLang('কার্যকর তারিখ*', 'Effective Date*')}
                    </label>
                    <input
                      type="date"
                      required
                      value={opt1EffectiveDate}
                      onChange={(e) => setOpt1EffectiveDate(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>

                  {opt1Action === 'resume' && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {pickLang('পুনরায় শুরুর নতুন তারিখ', 'New Start Date (Optional)')}
                      </label>
                      <input
                        type="date"
                        value={opt1ResumeDate}
                        onChange={(e) => setOpt1ResumeDate(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                  )}
                </div>

                <div className="text-xs">
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('সিদ্ধান্তের কারণ (বাধ্যতামূলক)*', 'Mandatory Reason*')}
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={opt1Reason}
                    onChange={(e) => setOpt1Reason(e.target.value)}
                    placeholder={pickLang(
                      'যেমন: প্রাকৃতিক দুর্যোগ / অনিবার্য কারণে উক্ত শ্রেণির পরীক্ষা স্থগিত করা হলো...',
                      'e.g. Postponed due to unavoidable circumstances...'
                    )}
                    className="w-full p-2.5 border border-slate-300 rounded-lg"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={opt1Notify}
                    onChange={(e) => setOpt1Notify(e.target.checked)}
                    className="accent-emerald-800 w-4 h-4"
                  />
                  <span>
                    {pickLang('সংশ্লিষ্ট শ্রেণির শিক্ষার্থী ও অভিভাবকদের নোটিফিকেশন পাঠান', 'Send notification to class')}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={isSubmittingOpt1 || !opt1ClassConfig}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {opt1Action === 'resume' ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
                  <span>
                    {isSubmittingOpt1
                      ? pickLang('কার্যকর হচ্ছে...', 'Applying...')
                      : pickLang('প্রধান শিক্ষক হিসেবে নিশ্চিত ও কার্যকর করুন', 'Confirm & Apply Class Control')}
                  </span>
                </button>
              </form>

              {/* OPTION 2: Class & Subject Wise Special Examination */}
              <form
                onSubmit={handleOption2Submit}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="border-b border-slate-100 pb-3">
                  <div className="text-[11px] font-bold text-amber-700 uppercase tracking-wide">
                    {pickLang('অপশন ২ — প্রধান শিক্ষক বিশেষ নিয়ন্ত্রণ', 'Option 2 — Headteacher Control')}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                    <CalendarClock className="w-4 h-4 text-amber-700" />
                    <span>
                      {pickLang(
                        'শ্রেণি ও বিষয়ভিত্তিক বিশেষ পরীক্ষার সময়সূচি পরিবর্তন',
                        'Class & Subject Wise Special Examination Reschedule'
                      )}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {pickLang(
                      'শুধুমাত্র নির্বাচিত শ্রেণি ও বিষয়ের পরীক্ষার তারিখ/সময় পরিবর্তিত হবে এবং স্বয়ংক্রিয়ভাবে শিক্ষক কপি, শিক্ষার্থী কপি ও প্রবেশপত্রে হালনাগাদ হবে।',
                      "Updates ONLY the selected class & subject slot and auto-syncs Teacher's Copy, Student's Copy, and Admit Cards."
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {pickLang('শ্রেণি নির্বাচন*', 'Select Class*')}
                    </label>
                    <select
                      value={opt2ClassId}
                      onChange={(e) => {
                        setOpt2ClassId(e.target.value);
                        setOpt2SlotId('');
                      }}
                      className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg font-bold bg-slate-50"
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
                      {pickLang('বিষয় নির্বাচন*', 'Select Subject*')}
                    </label>
                    <select
                      value={opt2SlotId}
                      onChange={(e) => {
                        const chosen = opt2ClassSlots.find((s) => s.id === e.target.value);
                        setOpt2SlotId(e.target.value);
                        if (chosen) {
                          setOpt2NewStartTime(chosen.startTime);
                          setOpt2NewEndTime(chosen.endTime);
                          setOpt2NewRoomNo(chosen.roomNo || '');
                        }
                      }}
                      className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg font-bold bg-slate-50"
                    >
                      {opt2ClassSlots.length === 0 ? (
                        <option value="">{pickLang('কোনো বিষয় স্লট নেই', 'No subject slots')}</option>
                      ) : (
                        opt2ClassSlots.map((slot) => (
                          <option key={slot.id} value={slot.id}>
                            {pickLang(
                              slot.subjectBangla || slot.subjectName,
                              slot.subjectEnglish || slot.subjectName
                            )}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {selectedOpt2Slot && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                    <div className="font-bold text-slate-700">
                      {pickLang('বর্তমান নির্ধারিত সময়সূচি:', 'Existing Exam Schedule:')}
                    </div>
                    <div className="text-slate-900 font-semibold tabular-nums">
                      {formatDateLocalized(selectedOpt2Slot.date, language)} (
                      {getWeekdayName(selectedOpt2Slot.date, language)}) ·{' '}
                      {formatTime12HourLocalized(selectedOpt2Slot.startTime, language)} -{' '}
                      {formatTime12HourLocalized(selectedOpt2Slot.endTime, language)} · {selectedOpt2Slot.roomNo}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {pickLang('নতুন পরীক্ষার তারিখ*', 'New Exam Date*')}
                    </label>
                    <input
                      type="date"
                      required
                      value={opt2NewDate}
                      onChange={(e) => setOpt2NewDate(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {pickLang('নতুন কক্ষ (ঐচ্ছিক)', 'New Room (Optional)')}
                    </label>
                    <input
                      type="text"
                      value={opt2NewRoomNo}
                      onChange={(e) => setOpt2NewRoomNo(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {pickLang('নতুন শুরুর সময়*', 'New Start Time*')}
                    </label>
                    <input
                      type="text"
                      required
                      value={opt2NewStartTime}
                      onChange={(e) => setOpt2NewStartTime(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {pickLang('নতুন শেষের সময়*', 'New End Time*')}
                    </label>
                    <input
                      type="text"
                      required
                      value={opt2NewEndTime}
                      onChange={(e) => setOpt2NewEndTime(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="text-xs">
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('বিশেষ পরীক্ষার কারণ (বাধ্যতামূলক)*', 'Mandatory Reason*')}
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={opt2Reason}
                    onChange={(e) => setOpt2Reason(e.target.value)}
                    placeholder={pickLang(
                      'যেমন: প্রশ্নপত্র বা অনিবার্য কারণে শুধুমাত্র এই বিষয়ের পরীক্ষা পুনঃনির্ধারণ...',
                      'e.g. Rescheduled due to special academic reasons...'
                    )}
                    className="w-full p-2.5 border border-slate-300 rounded-lg"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={opt2Notify}
                    onChange={(e) => setOpt2Notify(e.target.checked)}
                    className="accent-emerald-800 w-4 h-4"
                  />
                  <span>
                    {pickLang('সংশ্লিষ্ট শ্রেণিতে নোটিফিকেশন পাঠান', 'Send notification to affected class')}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={isSubmittingOpt2 || !selectedOpt2Slot}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-amber-300 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CalendarClock className="w-4 h-4" />
                  <span>
                    {isSubmittingOpt2
                      ? pickLang('সংরক্ষণ ও প্রকাশ হচ্ছে...', 'Saving & Publishing...')
                      : pickLang('বিশেষ পরীক্ষার রুটিন সংরক্ষণ ও প্রকাশ করুন', 'Save & Publish Special Subject Exam')}
                  </span>
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* VIEW 5: REVISION & AUDIT HISTORY */}
      {subView === 'audit_history' && !isLockedStudentOrGuardian && (
        <div className="no-print bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-800" />
              <span>{pickLang('শ্রেণিভিত্তিক রুটিন পরিবর্তন ও অডিট লগ', 'Class-Wise Routine Revision & Audit History')}</span>
            </h3>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {localizeDigits(examAllRevisions.length + routineAuditLogs.length, language)}{' '}
              {pickLang('টি রেকর্ড', 'records')}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-700 font-bold">
                <tr>
                  <th className="p-3 text-left">{pickLang('সময়', 'Timestamp')}</th>
                  <th className="p-3 text-left">{pickLang('শ্রেণি / কার্যক্রম', 'Class & Action')}</th>
                  <th className="p-3 text-left">{pickLang('বিবরণ ও কারণ', 'Details & Reason')}</th>
                  <th className="p-3 text-left">{pickLang('সম্পাদনকারী', 'Authorized By')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {examAllRevisions.map((rev) => (
                  <tr key={rev.id} className="hover:bg-slate-50/70">
                    <td className="p-3 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                      {new Date(rev.timestamp).toLocaleString()}
                    </td>
                    <td className="p-3 font-bold text-emerald-900">
                      {rev.classId && (
                        <span className="inline-block mr-1.5 px-1.5 py-0.5 bg-emerald-100 text-emerald-900 rounded text-[10px]">
                          {getClassNameLocalized(rev.classId, language, classes)}
                        </span>
                      )}
                      {rev.summary}
                    </td>
                    <td className="p-3 text-slate-700">
                      <div>{rev.reason}</div>
                      {(rev.oldValue || rev.newValue) && (
                        <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {rev.oldValue} → <b>{rev.newValue}</b>
                        </div>
                      )}
                    </td>
                    <td className="p-3 font-semibold text-slate-800">{rev.changedBy}</td>
                  </tr>
                ))}

                {routineAuditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="p-3 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="p-3 font-bold text-slate-900">{log.action}</td>
                    <td className="p-3 text-slate-700">{log.details}</td>
                    <td className="p-3 font-semibold text-slate-800">{log.userName}</td>
                  </tr>
                ))}

                {examAllRevisions.length === 0 && routineAuditLogs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-slate-400">
                      {pickLang('এখনো কোনো পরিবর্তনের ইতিহাস সংরক্ষিত হয়নি।', 'No revision history recorded yet.')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* IN-APP AUTO-FILL OVERWRITE CONFIRMATION MODAL */}
      {pendingOverwriteClassIds && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              {pickLang('পূর্বনির্ধারিত তারিখ প্রতিস্থাপন করবেন?', 'Overwrite Existing Scheduled Dates?')}
            </h3>
            <p className="text-xs text-slate-600">
              {pickLang(
                'নির্বাচিত শ্রেণিগুলোতে ইতোমধ্যে পরীক্ষার তারিখ নির্ধারিত রয়েছে। Auto-Fill চালালে পূর্বের তারিখগুলো পরিবর্তন হয়ে নতুন তারিখ বসে যাবে।',
                'Selected class(es) already have scheduled exam dates. Running Auto-Fill will replace existing dates with conflict-free working days.'
              )}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingOverwriteClassIds(null)}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold cursor-pointer"
              >
                {pickLang('বাতিল করুন', 'Keep Existing')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const ids = pendingOverwriteClassIds;
                  setPendingOverwriteClassIds(null);
                  executeAutoFill(ids);
                }}
                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                {pickLang('হ্যাঁ, প্রতিস্থাপন করুন', 'Yes, Overwrite')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HEADTEACHER REVISION REQUEST MODAL (vX+1) */}
      {isRevisionModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleRequestClassRevision}
            className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang(
                  `${getClassNameLocalized(builderActiveClassId, language, classes)} রুটিন সংশোধনী তৈরি (v${(activeClassConfig?.currentVersion || 1) + 1})`,
                  `Create Revision for ${getClassNameLocalized(builderActiveClassId, language, classes)} (v${(activeClassConfig?.currentVersion || 1) + 1})`
                )}
              </h3>
              <button
                type="button"
                onClick={() => setIsRevisionModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              {pickLang(
                'সংশোধনী চালু হলে কেবল এই শ্রেণির রুটিন নতুন সংস্করণের খসড়ায় ফিরবে; অন্যান্য শ্রেণির প্রকাশিত রুটিন সম্পূর্ণ অক্ষুণ্ণ থাকবে।',
                'Starting a revision unlocks ONLY this class routine into a new draft version while keeping all other classes untouched.'
              )}
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {pickLang('সংশোধনের কারণ *', 'Revision Reason *')}
              </label>
              <textarea
                rows={3}
                required
                value={revisionReason}
                onChange={(e) => setRevisionReason(e.target.value)}
                placeholder={pickLang(
                  'যেমন: গণিত পরীক্ষার তারিখ পরিবর্তনের জন্য নতুন সংস্করণ...',
                  'e.g. Updating Mathematics schedule for Class...'
                )}
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsRevisionModalOpen(false)}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={isSubmittingRevision}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isSubmittingRevision
                  ? pickLang('চালু হচ্ছে...', 'Creating...')
                  : pickLang('নতুন সংস্করণ চালু করুন', 'Start Revision Draft')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SINGLE-CLASS ROUTINE PREVIEW & PRINT/PDF MODAL */}
      {isClassPreviewOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 space-y-4 my-auto">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang(
                  `${getClassNameLocalized(builderActiveClassId, language, classes)} — একক শ্রেণির পরীক্ষার রুটিন প্রিভিউ`,
                  `${getClassNameLocalized(builderActiveClassId, language, classes)} — Single-Class Routine Preview`
                )}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isExportingClassPdf}
                  onClick={handleExportSingleClassPdf}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isExportingClassPdf ? pickLang('তৈরি হচ্ছে...', 'Exporting...') : pickLang('PDF ডাউনলোড', 'Download PDF')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{pickLang('প্রিন্ট', 'Print')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsClassPreviewOpen(false)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto bg-slate-50 p-2 rounded-xl border border-slate-200">
              <div
                ref={classPreviewRef}
                className="w-[720px] mx-auto bg-white p-6 border border-slate-300 text-slate-900 font-['Noto_Sans_Bengali','Hind_Siliguri',sans-serif]"
              >
                <div className="border-b-2 border-emerald-900 pb-3 mb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <OfficialLogo size={48} />
                    <div>
                      <h2 className="text-base font-extrabold text-emerald-950">
                        {schoolInfo.nameEnglish || 'Council Collegiate School and College'}
                      </h2>
                      <p className="text-xs font-bold text-slate-700">
                        {schoolInfo.nameBangla} · {pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black text-emerald-950 uppercase">CLASS EXAM ROUTINE</div>
                    <div className="text-xs font-bold text-slate-800">{formExamNameBn || formExamNameEn}</div>
                    <div className="text-[11px] font-bold text-emerald-800">
                      {getClassNameLocalized(builderActiveClassId, language, classes)} ·{' '}
                      {pickLang('শিক্ষাবর্ষ:', 'Session:')} {localizeDigits(formSession, language)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mb-3 p-2.5 bg-slate-50 border border-slate-200 text-xs tabular-nums">
                  <div>
                    <span className="text-slate-500">{pickLang('সময়কাল:', 'Dates:')} </span>
                    <b>
                      {formStartDate ? formatDateLocalized(formStartDate, language) : '—'} –{' '}
                      {formEndDate ? formatDateLocalized(formEndDate, language) : '—'}
                    </b>
                  </div>
                  <div>
                    <span className="text-slate-500">{pickLang('কক্ষ:', 'Room:')} </span>
                    <b>{formRoomNo}</b>
                  </div>
                  <div>
                    <span className="text-slate-500">{pickLang('পরীক্ষার ফি:', 'Exam Fee:')} </span>
                    <b>৳{localizeDigits(formExamFee, language)}</b>
                  </div>
                </div>

                <table className="w-full border-collapse border border-slate-400 text-xs">
                  <thead>
                    <tr className="bg-emerald-950 text-white">
                      <th className="border border-slate-400 px-2.5 py-2 text-center w-10">{pickLang('ক্রম', 'SL')}</th>
                      <th className="border border-slate-400 px-2.5 py-2 text-center">{pickLang('তারিখ ও বার', 'Date & Day')}</th>
                      <th className="border border-slate-400 px-2.5 py-2 text-left">{pickLang('বিষয়ের নাম', 'Subject')}</th>
                      <th className="border border-slate-400 px-2.5 py-2 text-center">{pickLang('সময়', 'Time')}</th>
                      <th className="border border-slate-400 px-2.5 py-2 text-center">{pickLang('কক্ষ', 'Room')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentBuilderClassSlots.filter((s) => s.date).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="border border-slate-400 p-6 text-center text-slate-400">
                          {pickLang('কোনো নির্ধারিত পরীক্ষার তারিখ যুক্ত করা হয়নি।', 'No exam dates scheduled yet.')}
                        </td>
                      </tr>
                    ) : (
                      currentBuilderClassSlots
                        .filter((s) => s.date)
                        .sort((a, b) => a.date.localeCompare(b.date))
                        .map((s, idx) => (
                          <tr key={s.id} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                            <td className="border border-slate-400 px-2 py-1.5 text-center tabular-nums">
                              {localizeDigits(idx + 1, language)}
                            </td>
                            <td className="border border-slate-400 px-2 py-1.5 text-center tabular-nums">
                              <b>{formatDateLocalized(s.date, language)}</b> ({getWeekdayName(s.date, language)})
                            </td>
                            <td className="border border-slate-400 px-2.5 py-1.5 font-bold">
                              {pickLang(s.subjectBangla || s.subjectName, s.subjectEnglish || s.subjectName)}
                            </td>
                            <td className="border border-slate-400 px-2 py-1.5 text-center tabular-nums">
                              {formatTime12HourLocalized(s.startTime, language)} -{' '}
                              {formatTime12HourLocalized(s.endTime, language)}
                            </td>
                            <td className="border border-slate-400 px-2 py-1.5 text-center">{s.roomNo || formRoomNo}</td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
