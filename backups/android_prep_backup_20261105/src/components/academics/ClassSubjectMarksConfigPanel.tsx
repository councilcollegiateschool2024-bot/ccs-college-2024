import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { SubjectConfig, SubjectChangeHistoryRecord } from '../../types';
import { OFFICIAL_11_SUBJECTS } from '../../data/officialSubjects';
import {
  BookOpen,
  Plus,
  Trash2,
  Edit2,
  Save,
  Copy,
  History,
  CheckCircle2,
  AlertTriangle,
  Info,
  Calendar,
  Layers,
  Sparkles,
  Search,
  Check,
  X,
  Sliders,
  ShieldCheck,
  Printer,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';

interface Props {
  initialClassId?: string;
  onNavigateToMarksEntry?: (classId: string, subjectId: string) => void;
}

export const ClassSubjectMarksConfigPanel: React.FC<Props> = ({
  initialClassId = 'class_6',
  onNavigateToMarksEntry,
}) => {
  const {
    classes,
    exams,
    subjects,
    academicYears,
    selectedAcademicYear,
    setSelectedAcademicYear,
    addSubject,
    updateSubject,
    deleteSubject,
    bulkSaveClassSubjects,
    copySubjectsFromClass,
    copyForwardAcademicYear,
    fetchSubjectChangeHistory,
    currentRole,
    schoolInfo,
    language,
    t,
  } = useSchool();

  // Role permissions
  const isHeadteacher = currentRole === 'headteacher' || currentRole === 'assistant_headteacher';
  const isTeacher = currentRole === 'teacher';

  // Active filters
  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId);
  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Local working copy of subjects for the selected class to enable live editing and bulk save
  const [localSubjects, setLocalSubjects] = useState<SubjectConfig[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectConfig | null>(null);
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [isYearCopyModalOpen, setIsYearCopyModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyList, setHistoryList] = useState<SubjectChangeHistoryRecord[]>([]);
  const [isConfirmSaveOpen, setIsConfirmSaveOpen] = useState(false);

  // Source class for copying
  const [copySourceClassId, setCopySourceClassId] = useState<string>('class_6');
  const [copyOverwrite, setCopyOverwrite] = useState<boolean>(false);

  // New academic year copy target
  const [targetCopyYear, setTargetCopyYear] = useState<string>('2027');

  // Load class subjects from global state into local working copy when class, exam, or year changes
  useEffect(() => {
    const filtered = subjects.filter((s) => {
      if (s.classId !== selectedClassId) return false;
      if (s.academicYear && s.academicYear !== selectedAcademicYear) return false;
      if (selectedExamId !== 'all' && s.examId && s.examId !== 'all' && s.examId !== selectedExamId) {
        return false;
      }
      return true;
    });

    // Deep clone to allow safe inline edits
    setLocalSubjects(JSON.parse(JSON.stringify(filtered)));
    setHasUnsavedChanges(false);
  }, [selectedClassId, selectedAcademicYear, selectedExamId, subjects]);

  // Toast auto-clear
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Selected Class details
  const currentClassObj = useMemo(() => {
    return classes.find((c) => c.id === selectedClassId) || classes[0];
  }, [classes, selectedClassId]);

  // Add Subject Form State
  const [addForm, setAddForm] = useState({
    nameBangla: '',
    nameEnglish: '',
    code: '',
    fullMarks: 100,
    passMarks: 33,
    hasWritten: true,
    writtenFull: 70,
    writtenPass: 23,
    hasMcq: true,
    mcqFull: 30,
    mcqPass: 10,
    hasPractical: false,
    practicalFull: 25,
    practicalPass: 8,
    hasContinuousAssessment: false,
    continuousAssessmentFull: 20,
    continuousAssessmentPass: 7,
    hasOral: false,
    oralFull: 10,
    oralPass: 4,
    subjectType: 'compulsory' as 'compulsory' | 'optional' | 'additional',
    groupScope: 'all' as 'all' | 'Group A' | 'Group B',
  });

  // Reset add form
  const resetAddForm = () => {
    setAddForm({
      nameBangla: '',
      nameEnglish: '',
      code: '',
      fullMarks: 100,
      passMarks: 33,
      hasWritten: true,
      writtenFull: 70,
      writtenPass: 23,
      hasMcq: true,
      mcqFull: 30,
      mcqPass: 10,
      hasPractical: false,
      practicalFull: 25,
      practicalPass: 8,
      hasContinuousAssessment: false,
      continuousAssessmentFull: 20,
      continuousAssessmentPass: 7,
      hasOral: false,
      oralFull: 10,
      oralPass: 4,
      subjectType: 'compulsory',
      groupScope: 'all',
    });
  };

  // Helper to calculate total component marks for a subject
  const calculateComponentTotal = (sub: Partial<SubjectConfig>) => {
    const isW = sub.hasWritten || sub.hasCq;
    const w = isW ? Number(sub.writtenFull ?? sub.cqFull ?? 0) : 0;
    const m = sub.hasMcq ? Number(sub.mcqFull || 0) : 0;
    const p = sub.hasPractical ? Number(sub.practicalFull || 0) : 0;
    const ca = sub.hasContinuousAssessment ? Number(sub.continuousAssessmentFull || 0) : 0;
    const oral = sub.hasOral ? Number(sub.oralFull || 0) : 0;
    return w + m + p + ca + oral;
  };

  // Check if component sum matches fullMarks
  const checkMarksValidity = (sub: SubjectConfig) => {
    const hasAnyComponent =
      sub.hasWritten ||
      sub.hasCq ||
      sub.hasMcq ||
      sub.hasPractical ||
      sub.hasContinuousAssessment ||
      sub.hasOral;

    if (!hasAnyComponent) return { isValid: true, diff: 0, sum: sub.fullMarks };

    const sum = calculateComponentTotal(sub);
    const diff = Number(sub.fullMarks) - sum;
    return {
      isValid: sum === Number(sub.fullMarks),
      diff,
      sum,
    };
  };

  // Auto-fix component marks to match fullMarks
  const handleAutoFixSubjectMarks = (index: number) => {
    setLocalSubjects((prev) => {
      const updated = [...prev];
      const target = { ...updated[index] };
      const currentSum = calculateComponentTotal(target);
      const diff = Number(target.fullMarks) - currentSum;

      // Adjust written marks if active, otherwise adjust first active component
      if (target.hasWritten || target.hasCq) {
        const currentW = target.writtenFull ?? target.cqFull ?? 0;
        const newW = Math.max(0, currentW + diff);
        target.writtenFull = newW;
        target.cqFull = newW;
      } else if (target.hasMcq) {
        target.mcqFull = Math.max(0, (target.mcqFull || 0) + diff);
      } else if (target.hasPractical) {
        target.practicalFull = Math.max(0, (target.practicalFull || 0) + diff);
      }

      updated[index] = target;
      return updated;
    });
    setHasUnsavedChanges(true);
    setToastMessage({ text: 'অংশভিত্তিক নম্বর স্বয়ংক্রিয়ভাবে পূর্ণমানের সাথে সমন্বয় করা হয়েছে।', isError: false });
  };

  // Update inline row field
  const handleInlineChange = (index: number, field: keyof SubjectConfig, value: any) => {
    setLocalSubjects((prev) => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        [field]: value,
      };
      return updated;
    });
    setHasUnsavedChanges(true);
  };

  // Toggle component for a row
  const handleToggleComponent = (
    index: number,
    component: 'cq' | 'mcq' | 'practical' | 'continuous' | 'oral'
  ) => {
    setLocalSubjects((prev) => {
      const updated = [...prev];
      const target = { ...updated[index] };

      if (component === 'cq') {
        const nextState = !target.hasCq;
        target.hasCq = nextState;
        target.hasWritten = nextState;
        if (!nextState) {
          target.cqFull = 0;
          target.writtenFull = 0;
        } else if (!target.cqFull) {
          target.cqFull = 70;
          target.writtenFull = 70;
        }
      } else if (component === 'mcq') {
        const nextState = !target.hasMcq;
        target.hasMcq = nextState;
        if (!nextState) target.mcqFull = 0;
        else if (!target.mcqFull) target.mcqFull = 30;
      } else if (component === 'practical') {
        const nextState = !target.hasPractical;
        target.hasPractical = nextState;
        if (!nextState) target.practicalFull = 0;
        else if (!target.practicalFull) target.practicalFull = 25;
      } else if (component === 'continuous') {
        const nextState = !target.hasContinuousAssessment;
        target.hasContinuousAssessment = nextState;
        if (!nextState) target.continuousAssessmentFull = 0;
        else if (!target.continuousAssessmentFull) target.continuousAssessmentFull = 20;
      } else if (component === 'oral') {
        const nextState = !target.hasOral;
        target.hasOral = nextState;
        if (!nextState) target.oralFull = 0;
        else if (!target.oralFull) target.oralFull = 10;
      }

      updated[index] = target;
      return updated;
    });
    setHasUnsavedChanges(true);
  };

  // Remove Subject from local working copy
  const handleRemoveSubjectRow = (index: number) => {
    const target = localSubjects[index];
    if (
      !window.confirm(
        `আপনি কি নিশ্চিত যে "${target.nameBangla}" বিষয়টি ${currentClassObj.nameBangla} হতে অপসারণ করতে চান?\n\n(দ্রষ্টব্য: পূর্ববর্তী পরীক্ষার ফলাফল ও মার্কশিট রেকর্ড সম্পূর্ণ অপরিবর্তিত থাকবে)`
      )
    ) {
      return;
    }

    setLocalSubjects((prev) => prev.filter((_, idx) => idx !== index));
    setHasUnsavedChanges(true);
    setToastMessage({
      text: `"${target.nameBangla}" অপসারণ করা হয়েছে। স্থায়ী করতে "সংরক্ষণ" বাটনে ক্লিক করুন।`,
      isError: false,
    });
  };

  // Add new subject submit
  const handleAddSubjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.nameBangla.trim()) {
      setToastMessage({ text: 'বিষয়ের বাংলা নাম প্রদান করুন।', isError: true });
      return;
    }
    if (!addForm.code.trim()) {
      setToastMessage({ text: 'বিষয় কোড প্রদান করুন।', isError: true });
      return;
    }

    const full = Number(addForm.fullMarks);
    const pass = Number(addForm.passMarks);

    if (pass > full) {
      setToastMessage({ text: 'পাস নম্বর পূর্ণমানের চেয়ে বেশি হতে পারে না।', isError: true });
      return;
    }

    const calculatedTotal =
      (addForm.hasWritten ? Number(addForm.writtenFull) : 0) +
      (addForm.hasMcq ? Number(addForm.mcqFull) : 0) +
      (addForm.hasPractical ? Number(addForm.practicalFull) : 0) +
      (addForm.hasContinuousAssessment ? Number(addForm.continuousAssessmentFull) : 0) +
      (addForm.hasOral ? Number(addForm.oralFull) : 0);

    const hasAnyComp =
      addForm.hasWritten ||
      addForm.hasMcq ||
      addForm.hasPractical ||
      addForm.hasContinuousAssessment ||
      addForm.hasOral;

    if (hasAnyComp && calculatedTotal !== full) {
      setToastMessage({
        text: `অংশভিত্তিক নম্বরের যোগফল (${calculatedTotal}) মোট পূর্ণমান (${full})-এর সাথে মিলছে না! সমন্বয় করুন।`,
        isError: true,
      });
      return;
    }

    const res = await addSubject(
      {
        nameBangla: addForm.nameBangla.trim(),
        nameEnglish: (addForm.nameEnglish || addForm.nameBangla).trim(),
        code: addForm.code.trim(),
        classId: selectedClassId,
        fullMarks: full,
        passMarks: pass,
        hasCq: addForm.hasWritten,
        cqFull: addForm.hasWritten ? Number(addForm.writtenFull) : 0,
        cqPass: addForm.hasWritten ? Number(addForm.writtenPass) : 0,
        hasWritten: addForm.hasWritten,
        writtenFull: addForm.hasWritten ? Number(addForm.writtenFull) : 0,
        writtenPass: addForm.hasWritten ? Number(addForm.writtenPass) : 0,
        hasMcq: addForm.hasMcq,
        mcqFull: addForm.hasMcq ? Number(addForm.mcqFull) : 0,
        mcqPass: addForm.hasMcq ? Number(addForm.mcqPass) : 0,
        hasPractical: addForm.hasPractical,
        practicalFull: addForm.hasPractical ? Number(addForm.practicalFull) : 0,
        practicalPass: addForm.hasPractical ? Number(addForm.practicalPass) : 0,
        hasContinuousAssessment: addForm.hasContinuousAssessment,
        continuousAssessmentFull: addForm.hasContinuousAssessment
          ? Number(addForm.continuousAssessmentFull)
          : 0,
        continuousAssessmentPass: addForm.hasContinuousAssessment
          ? Number(addForm.continuousAssessmentPass)
          : 0,
        hasOral: addForm.hasOral,
        oralFull: addForm.hasOral ? Number(addForm.oralFull) : 0,
        oralPass: addForm.hasOral ? Number(addForm.oralPass) : 0,
        isOptional: addForm.subjectType === 'optional',
        subjectType: addForm.subjectType,
        groupScope: addForm.groupScope,
        isActive: true,
      },
      selectedAcademicYear,
      selectedExamId
    );

    if (res.success) {
      setToastMessage({ text: res.message, isError: false });
      setIsAddModalOpen(false);
      resetAddForm();
    } else {
      setToastMessage({ text: res.message, isError: true });
    }
  };

  // Permanent Bulk Save
  const handleSaveAllPermanently = async () => {
    // Validate all subjects before saving
    for (const sub of localSubjects) {
      const v = checkMarksValidity(sub);
      if (!v.isValid) {
        setToastMessage({
          text: `ত্রুটি: "${sub.nameBangla}" এর অংশভিত্তিক যোগফল (${v.sum}) পূর্ণমান (${sub.fullMarks})-এর সমান নয়! স্বয়ংক্রিয় সমন্বয় করুন।`,
          isError: true,
        });
        setIsConfirmSaveOpen(false);
        return;
      }
    }

    const res = await bulkSaveClassSubjects(
      selectedClassId,
      localSubjects,
      selectedAcademicYear,
      selectedExamId,
      'প্রধান শিক্ষকের অনুমোদনে শ্রেণিভিত্তিক বিষয় ও পূর্ণমান সমন্বয়'
    );

    setIsConfirmSaveOpen(false);
    if (res.success) {
      setHasUnsavedChanges(false);
      setToastMessage({ text: res.message, isError: false });
    } else {
      setToastMessage({ text: res.message, isError: true });
    }
  };

  // Copy from another class submit
  const handleCopyFromClassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await copySubjectsFromClass(
      copySourceClassId,
      selectedClassId,
      selectedAcademicYear,
      selectedExamId,
      copyOverwrite
    );
    if (res.success) {
      setIsCopyModalOpen(false);
      setToastMessage({ text: res.message, isError: false });
    } else {
      setToastMessage({ text: res.message, isError: true });
    }
  };

  // Copy academic year submit
  const handleCopyYearSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await copyForwardAcademicYear(selectedAcademicYear, targetCopyYear);
    if (res.success) {
      setIsYearCopyModalOpen(false);
      setToastMessage({ text: res.message, isError: false });
    } else {
      setToastMessage({ text: res.message, isError: true });
    }
  };

  // View audit history
  const handleOpenHistory = async () => {
    const list = await fetchSubjectChangeHistory(selectedClassId, undefined, selectedAcademicYear);
    setHistoryList(list);
    setIsHistoryModalOpen(true);
  };

  // Quick preset assignment from official NCTB
  const handleAssignNctbPresets = () => {
    const existingCodes = new Set(localSubjects.map((s) => s.code));
    const newItems: SubjectConfig[] = [];

    // Filter by class level (Primary for Play-5, Secondary for 6-10)
    const isPrimary = ['play', 'nursery', 'class_1', 'class_2', 'class_3', 'class_4', 'class_5'].includes(
      selectedClassId
    );

    OFFICIAL_11_SUBJECTS.forEach((off, idx) => {
      if (!existingCodes.has(off.code)) {
        newItems.push({
          id: `sub-${selectedClassId}-${Date.now()}-${idx}`,
          nameBangla: off.nameBangla,
          nameEnglish: off.nameEnglish,
          code: off.code,
          classId: selectedClassId,
          academicYear: selectedAcademicYear,
          examId: selectedExamId,
          fullMarks: isPrimary ? 50 : 100,
          passMarks: isPrimary ? 17 : 33,
          hasCq: true,
          cqFull: isPrimary ? 35 : 70,
          cqPass: isPrimary ? 12 : 23,
          hasWritten: true,
          writtenFull: isPrimary ? 35 : 70,
          writtenPass: isPrimary ? 12 : 23,
          hasMcq: !isPrimary,
          mcqFull: isPrimary ? 0 : 30,
          mcqPass: isPrimary ? 0 : 10,
          hasPractical: off.hasPractical,
          practicalFull: off.hasPractical ? 25 : 0,
          practicalPass: off.hasPractical ? 8 : 0,
          hasContinuousAssessment: true,
          continuousAssessmentFull: isPrimary ? 15 : 0,
          continuousAssessmentPass: isPrimary ? 5 : 0,
          hasOral: isPrimary,
          oralFull: isPrimary ? 10 : 0,
          oralPass: isPrimary ? 4 : 0,
          isOptional: false,
          subjectType: 'compulsory',
          groupScope: 'all',
          isActive: true,
        });
      }
    });

    if (newItems.length === 0) {
      setToastMessage({ text: 'সকল এনসিটিবি বিষয় ইতিমধ্যে এই শ্রেণিতে যুক্ত রয়েছে।', isError: false });
      return;
    }

    setLocalSubjects((prev) => [...prev, ...newItems]);
    setHasUnsavedChanges(true);
    setToastMessage({
      text: `${newItems.length} টি এনসিটিবি পাঠ্য বিষয় যুক্ত হয়েছে। স্থায়ী করতে "সংরক্ষণ" করুন।`,
      isError: false,
    });
  };

  // Filtered displayed subjects based on search query
  const filteredDisplaySubjects = useMemo(() => {
    if (!searchQuery.trim()) return localSubjects;
    const q = searchQuery.toLowerCase().trim();
    return localSubjects.filter(
      (s) =>
        s.nameBangla.toLowerCase().includes(q) ||
        s.nameEnglish.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q)
    );
  }, [localSubjects, searchQuery]);

  return (
    <div className="space-y-5 font-['Hind_Siliguri',sans-serif]">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between shadow-md transition-all ${
            toastMessage.isError
              ? 'bg-rose-50 text-rose-900 border-rose-300'
              : 'bg-emerald-50 text-emerald-900 border-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {toastMessage.isError ? (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="p-1 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Configuration Bar: Year & Exam Selector */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] bg-teal-100 text-teal-800 font-mono font-bold px-2 py-0.5 rounded uppercase">
              NCTB কারিকুলাম ২০২৬
            </span>
            <span className="text-xs text-slate-500 font-semibold">
              কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ • কোড: {schoolInfo.schoolCode}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 mt-1 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-teal-700" />
            শ্রেণিভিত্তিক বিষয় বরাদ্দ ও পূর্ণমান কনফিগারেশন
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            প্লে থেকে দশম শ্রেণি পর্যন্ত বিষয় নির্বাচন, পূর্ণমান, পাস নম্বর, লিখিত, এমসিকিউ, ব্যবহারিক ও ধারাবাহিক মূল্যায়ন নির্ধারণ
          </p>
        </div>

        {/* Global Selectors & Actions */}
        <div className="flex items-center gap-2 flex-wrap w-full lg:w-auto">
          {/* Academic Year Dropdown */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs">
            <Calendar className="w-3.5 h-3.5 text-teal-700" />
            <span className="font-bold text-slate-700">শিক্ষাবর্ষ:</span>
            <select
              value={selectedAcademicYear}
              onChange={(e) => setSelectedAcademicYear(e.target.value)}
              className="bg-transparent font-bold text-slate-900 focus:outline-none"
            >
              {academicYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr} শিক্ষাবর্ষ
                </option>
              ))}
            </select>
          </div>

          {/* Exam Scope Dropdown */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs">
            <Sliders className="w-3.5 h-3.5 text-indigo-700" />
            <span className="font-bold text-slate-700">পরীক্ষা:</span>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="bg-transparent font-bold text-slate-900 focus:outline-none max-w-[150px] truncate"
            >
              <option value="all">সাধারণ (ডিফল্ট / সকল পরীক্ষা)</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.nameBangla}
                </option>
              ))}
            </select>
          </div>

          {/* Change History Button */}
          <button
            onClick={handleOpenHistory}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition border border-slate-200"
            title="বিষয় পরিবর্তনের অডিট ইতিহাস"
          >
            <History className="w-3.5 h-3.5 text-slate-600" />
            <span>অডিট হিস্ট্রি</span>
          </button>

          {/* Copy to Next Year Button */}
          {isHeadteacher && (
            <button
              onClick={() => setIsYearCopyModalOpen(true)}
              className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition border border-indigo-200"
              title="নতুন শিক্ষাবর্ষে সম্পূর্ণ পাঠ্য কাঠামো অনুলিপি"
            >
              <Copy className="w-3.5 h-3.5 text-indigo-600" />
              <span>নতুন বর্ষে কপি</span>
            </button>
          )}
        </div>
      </div>

      {/* Class Selector Bar: Exact 12 classes Play to Ten (No প্রাক ক or প্রাক খ) */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-teal-700" />
            শ্রেণি নির্বাচন করুন (Play to Class Ten):
          </span>
          <span className="text-[11px] text-slate-500 font-mono">
            বর্তমান নির্বাচন: <b>{currentClassObj.nameBangla}</b>
          </span>
        </div>

        <div className="flex items-center gap-1.5 min-w-max pb-1">
          {classes.map((cls) => {
            const classSubCount = subjects.filter(
              (s) => s.classId === cls.id && (s.academicYear || '2026') === selectedAcademicYear
            ).length;
            const isSelected = selectedClassId === cls.id;

            return (
              <button
                key={cls.id}
                onClick={() => setSelectedClassId(cls.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap border ${
                  isSelected
                    ? 'bg-teal-700 text-white border-teal-800 shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <span>{cls.nameBangla}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    isSelected ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {classSubCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Action Toolbar for Selected Class */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search & Info */}
        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="বিষয়ের নাম বা কোড দিয়ে খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Add Subject Button */}
          {isHeadteacher && (
            <button
              onClick={() => {
                resetAddForm();
                setIsAddModalOpen(true);
              }}
              className="px-3.5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন বিষয় যুক্ত করুন</span>
            </button>
          )}

          {/* Copy from Another Class */}
          {isHeadteacher && (
            <button
              onClick={() => setIsCopyModalOpen(true)}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition border border-slate-300"
              title="অন্য শ্রেণির বিষয় কাঠামো হুবহু কপি করুন"
            >
              <Copy className="w-3.5 h-3.5 text-teal-700" />
              <span>অন্য শ্রেণি থেকে কপি</span>
            </button>
          )}

          {/* Assign NCTB Standard */}
          {isHeadteacher && (
            <button
              onClick={handleAssignNctbPresets}
              className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-xl text-xs font-bold flex items-center gap-1.5 transition border border-amber-300"
              title="এনসিটিবি স্ট্যান্ডার্ড ১১টি বিষয় অটো-অ্যাসাইন"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-700" />
              <span>NCTB স্ট্যান্ডার্ড</span>
            </button>
          )}

          {/* Save Permanently Button */}
          {isHeadteacher && (
            <button
              onClick={() => setIsConfirmSaveOpen(true)}
              disabled={!hasUnsavedChanges}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition ${
                hasUnsavedChanges
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white animate-pulse'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>পরিবর্তন সংরক্ষণ করুন {hasUnsavedChanges && '●'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Unsaved changes alert */}
      {hasUnsavedChanges && (
        <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl flex items-center justify-between text-xs text-amber-950 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 flex-shrink-0" />
            <span>
              আপনার টেবিলে অসংরক্ষিত পরিবর্তন রয়েছে। স্থায়ী করার জন্য <b>"পরিবর্তন সংরক্ষণ করুন"</b> বাটনে চাপুন।
            </span>
          </div>
          <button
            onClick={() => setIsConfirmSaveOpen(true)}
            className="px-3 py-1 bg-amber-700 hover:bg-amber-800 text-white font-bold rounded-lg text-xs"
          >
            এখনই সংরক্ষণ করুন
          </button>
        </div>
      )}

      {/* Main Subjects Table & Editable Marks Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {currentClassObj.nameBangla} — বিষয় ও নম্বর বণ্টন তালিকা ({filteredDisplaySubjects.length} টি বিষয়)
            </h2>
            <p className="text-[11px] text-slate-500">
              প্রতিটি বিষয়ের পূর্ণমান, পাস নম্বর এবং সংশ্লিষ্ট পরীক্ষা উপাদান (লিখিত, MCQ, ব্যবহারিক, ধারাবাহিক, ভাইভা) সরাসরি সম্পাদনাযোগ্য
            </p>
          </div>

          <span className="text-[11px] bg-slate-200 text-slate-800 font-mono font-bold px-2 py-0.5 rounded">
            সেশন: {selectedAcademicYear} • {selectedExamId === 'all' ? 'সকল পরীক্ষা' : 'বিশেষ পরীক্ষা শিডিউল'}
          </span>
        </div>

        {/* Responsive Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 text-slate-700 uppercase font-black text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-3 py-3 w-12 text-center">কোড</th>
                <th className="px-3 py-3 min-w-[180px]">বিষয়ের নাম (বাংলা ও ইংরেজি)</th>
                <th className="px-2 py-3 text-center w-24">ধরন ও গ্রুপ</th>
                <th className="px-2 py-3 text-center w-20">পূর্ণমান</th>
                <th className="px-2 py-3 text-center w-20">পাস নম্বর</th>
                <th className="px-3 py-3 text-center min-w-[280px]">
                  মূল্যায়ন উপাদান (লিখিত / MCQ / ব্যবহারিক / ধারাবাহিক / মৌখিক)
                </th>
                <th className="px-2 py-3 text-center w-20">মোট যোগফল</th>
                <th className="px-3 py-3 text-center w-28">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDisplaySubjects.length > 0 ? (
                filteredDisplaySubjects.map((sub, idx) => {
                  const check = checkMarksValidity(sub);

                  return (
                    <tr
                      key={sub.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        !check.isValid ? 'bg-amber-50/40' : ''
                      }`}
                    >
                      {/* Code */}
                      <td className="px-3 py-3 text-center">
                        {isHeadteacher ? (
                          <input
                            type="text"
                            value={sub.code}
                            onChange={(e) => handleInlineChange(idx, 'code', e.target.value)}
                            className="w-14 px-1.5 py-1 text-center font-mono font-bold text-slate-800 border border-slate-300 rounded-lg text-xs bg-white focus:ring-1 focus:ring-teal-500"
                          />
                        ) : (
                          <span className="font-mono font-bold text-slate-800">{sub.code}</span>
                        )}
                      </td>

                      {/* Subject Names */}
                      <td className="px-3 py-3">
                        {isHeadteacher ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={sub.nameBangla}
                              onChange={(e) => handleInlineChange(idx, 'nameBangla', e.target.value)}
                              className="w-full px-2 py-0.5 font-bold text-slate-900 border border-slate-300 rounded text-xs bg-white focus:ring-1 focus:ring-teal-500"
                              placeholder="বাংলা নাম"
                            />
                            <input
                              type="text"
                              value={sub.nameEnglish}
                              onChange={(e) => handleInlineChange(idx, 'nameEnglish', e.target.value)}
                              className="w-full px-2 py-0.5 text-[11px] text-slate-600 border border-slate-200 rounded bg-white focus:ring-1 focus:ring-teal-500"
                              placeholder="English name"
                            />
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-slate-900">{sub.nameBangla}</div>
                            <div className="text-[11px] text-slate-500">{sub.nameEnglish}</div>
                          </div>
                        )}
                      </td>

                      {/* Subject Type & Group Scope */}
                      <td className="px-2 py-3 text-center">
                        {isHeadteacher ? (
                          <div className="space-y-1 text-[10px]">
                            <select
                              value={sub.subjectType || (sub.isOptional ? 'optional' : 'compulsory')}
                              onChange={(e) => {
                                const val = e.target.value as any;
                                handleInlineChange(idx, 'subjectType', val);
                                handleInlineChange(idx, 'isOptional', val === 'optional');
                              }}
                              className="w-full px-1 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700"
                            >
                              <option value="compulsory">আবশ্যিক</option>
                              <option value="optional">ঐচ্ছিক</option>
                              <option value="additional">অতিরিক্ত</option>
                            </select>

                            <select
                              value={sub.groupScope || 'all'}
                              onChange={(e) => handleInlineChange(idx, 'groupScope', e.target.value)}
                              className="w-full px-1 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700"
                            >
                              <option value="all">উভয় গ্রুপ</option>
                              <option value="Group A">গ্রুপ এ</option>
                              <option value="Group B">গ্রুপ বি</option>
                            </select>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-1">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                sub.subjectType === 'optional' || sub.isOptional
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {sub.subjectType === 'optional' || sub.isOptional ? 'ঐচ্ছিক' : 'আবশ্যিক'}
                            </span>
                            {sub.groupScope && sub.groupScope !== 'all' && (
                              <span className="px-1.5 py-0.2 bg-blue-100 text-blue-800 rounded text-[9px] font-bold">
                                {sub.groupScope}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Full Marks */}
                      <td className="px-2 py-3 text-center">
                        {isHeadteacher ? (
                          <input
                            type="number"
                            min="1"
                            max="200"
                            value={sub.fullMarks}
                            onChange={(e) => handleInlineChange(idx, 'fullMarks', Number(e.target.value))}
                            className="w-16 px-1.5 py-1 text-center font-mono font-black text-teal-800 border border-slate-300 rounded-lg text-xs bg-white focus:ring-1 focus:ring-teal-500"
                          />
                        ) : (
                          <span className="font-mono font-bold text-teal-800 text-sm">
                            {sub.fullMarks}
                          </span>
                        )}
                      </td>

                      {/* Pass Marks */}
                      <td className="px-2 py-3 text-center">
                        {isHeadteacher ? (
                          <input
                            type="number"
                            min="0"
                            max={sub.fullMarks}
                            value={sub.passMarks}
                            onChange={(e) => handleInlineChange(idx, 'passMarks', Number(e.target.value))}
                            className="w-16 px-1.5 py-1 text-center font-mono font-bold text-slate-700 border border-slate-300 rounded-lg text-xs bg-white focus:ring-1 focus:ring-teal-500"
                          />
                        ) : (
                          <span className="font-mono text-slate-700 text-xs">{sub.passMarks}</span>
                        )}
                      </td>

                      {/* Component Assessment Toggles and Marks */}
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          {/* Written / CQ */}
                          <div
                            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] ${
                              sub.hasWritten || sub.hasCq
                                ? 'bg-blue-50/80 border-blue-200 text-blue-900 font-bold'
                                : 'bg-slate-50 border-slate-200 text-slate-400'
                            }`}
                          >
                            {isHeadteacher && (
                              <input
                                type="checkbox"
                                checked={Boolean(sub.hasWritten || sub.hasCq)}
                                onChange={() => handleToggleComponent(idx, 'cq')}
                                className="w-3.5 h-3.5 text-blue-600 rounded cursor-pointer"
                              />
                            )}
                            <span>লিখিত:</span>
                            {isHeadteacher && (sub.hasWritten || sub.hasCq) ? (
                              <input
                                type="number"
                                min="0"
                                max={sub.fullMarks}
                                value={sub.writtenFull ?? sub.cqFull ?? 0}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  handleInlineChange(idx, 'writtenFull', val);
                                  handleInlineChange(idx, 'cqFull', val);
                                }}
                                className="w-11 px-1 py-0 text-center font-mono text-xs bg-white border border-blue-300 rounded"
                              />
                            ) : (
                              <span className="font-mono">
                                {sub.hasWritten || sub.hasCq ? sub.writtenFull ?? sub.cqFull : '-'}
                              </span>
                            )}
                          </div>

                          {/* MCQ */}
                          <div
                            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] ${
                              sub.hasMcq
                                ? 'bg-amber-50/80 border-amber-200 text-amber-900 font-bold'
                                : 'bg-slate-50 border-slate-200 text-slate-400'
                            }`}
                          >
                            {isHeadteacher && (
                              <input
                                type="checkbox"
                                checked={Boolean(sub.hasMcq)}
                                onChange={() => handleToggleComponent(idx, 'mcq')}
                                className="w-3.5 h-3.5 text-amber-600 rounded cursor-pointer"
                              />
                            )}
                            <span>MCQ:</span>
                            {isHeadteacher && sub.hasMcq ? (
                              <input
                                type="number"
                                min="0"
                                max={sub.fullMarks}
                                value={sub.mcqFull || 0}
                                onChange={(e) => handleInlineChange(idx, 'mcqFull', Number(e.target.value))}
                                className="w-11 px-1 py-0 text-center font-mono text-xs bg-white border border-amber-300 rounded"
                              />
                            ) : (
                              <span className="font-mono">{sub.hasMcq ? sub.mcqFull : '-'}</span>
                            )}
                          </div>

                          {/* Practical */}
                          <div
                            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] ${
                              sub.hasPractical
                                ? 'bg-purple-50/80 border-purple-200 text-purple-900 font-bold'
                                : 'bg-slate-50 border-slate-200 text-slate-400'
                            }`}
                          >
                            {isHeadteacher && (
                              <input
                                type="checkbox"
                                checked={Boolean(sub.hasPractical)}
                                onChange={() => handleToggleComponent(idx, 'practical')}
                                className="w-3.5 h-3.5 text-purple-600 rounded cursor-pointer"
                              />
                            )}
                            <span>ব্যবহারিক:</span>
                            {isHeadteacher && sub.hasPractical ? (
                              <input
                                type="number"
                                min="0"
                                max={sub.fullMarks}
                                value={sub.practicalFull || 0}
                                onChange={(e) => handleInlineChange(idx, 'practicalFull', Number(e.target.value))}
                                className="w-11 px-1 py-0 text-center font-mono text-xs bg-white border border-purple-300 rounded"
                              />
                            ) : (
                              <span className="font-mono">{sub.hasPractical ? sub.practicalFull : '-'}</span>
                            )}
                          </div>

                          {/* Continuous Assessment (ধারাবাহিক মূল্যায়ন) */}
                          <div
                            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] ${
                              sub.hasContinuousAssessment
                                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900 font-bold'
                                : 'bg-slate-50 border-slate-200 text-slate-400'
                            }`}
                          >
                            {isHeadteacher && (
                              <input
                                type="checkbox"
                                checked={Boolean(sub.hasContinuousAssessment)}
                                onChange={() => handleToggleComponent(idx, 'continuous')}
                                className="w-3.5 h-3.5 text-emerald-600 rounded cursor-pointer"
                              />
                            )}
                            <span>ধারাবাহিক:</span>
                            {isHeadteacher && sub.hasContinuousAssessment ? (
                              <input
                                type="number"
                                min="0"
                                max={sub.fullMarks}
                                value={sub.continuousAssessmentFull || 0}
                                onChange={(e) =>
                                  handleInlineChange(idx, 'continuousAssessmentFull', Number(e.target.value))
                                }
                                className="w-11 px-1 py-0 text-center font-mono text-xs bg-white border border-emerald-300 rounded"
                              />
                            ) : (
                              <span className="font-mono">
                                {sub.hasContinuousAssessment ? sub.continuousAssessmentFull : '-'}
                              </span>
                            )}
                          </div>

                          {/* Oral / Viva (মৌখিক) */}
                          <div
                            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] ${
                              sub.hasOral
                                ? 'bg-rose-50/80 border-rose-200 text-rose-900 font-bold'
                                : 'bg-slate-50 border-slate-200 text-slate-400'
                            }`}
                          >
                            {isHeadteacher && (
                              <input
                                type="checkbox"
                                checked={Boolean(sub.hasOral)}
                                onChange={() => handleToggleComponent(idx, 'oral')}
                                className="w-3.5 h-3.5 text-rose-600 rounded cursor-pointer"
                              />
                            )}
                            <span>মৌখিক:</span>
                            {isHeadteacher && sub.hasOral ? (
                              <input
                                type="number"
                                min="0"
                                max={sub.fullMarks}
                                value={sub.oralFull || 0}
                                onChange={(e) => handleInlineChange(idx, 'oralFull', Number(e.target.value))}
                                className="w-11 px-1 py-0 text-center font-mono text-xs bg-white border border-rose-300 rounded"
                              />
                            ) : (
                              <span className="font-mono">{sub.hasOral ? sub.oralFull : '-'}</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Calculated Total & Validation Badge */}
                      <td className="px-2 py-3 text-center">
                        <div className="flex flex-col items-center">
                          <span
                            className={`font-mono font-black text-xs ${
                              check.isValid ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {check.sum}
                          </span>

                          {check.isValid ? (
                            <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-0.5">
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>সঠিক</span>
                            </span>
                          ) : (
                            <div className="flex flex-col items-center mt-0.5">
                              <span className="text-[9px] bg-rose-100 text-rose-800 font-bold px-1 rounded">
                                {check.diff > 0 ? `+${check.diff} কম` : `${Math.abs(check.diff)} বেশি`}
                              </span>
                              {isHeadteacher && (
                                <button
                                  onClick={() => handleAutoFixSubjectMarks(idx)}
                                  className="text-[9px] text-teal-700 underline font-bold mt-0.5 hover:text-teal-900"
                                >
                                  অটো ফিক্স
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Row Actions */}
                      <td className="px-3 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {onNavigateToMarksEntry && (
                            <button
                              onClick={() => onNavigateToMarksEntry(selectedClassId, sub.id)}
                              className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded text-[11px] font-bold transition flex items-center gap-1"
                              title="নম্বর এন্ট্রি স্ক্রিনে যান"
                            >
                              <span>নম্বর</span>
                            </button>
                          )}

                          {isHeadteacher && (
                            <button
                              onClick={() => handleRemoveSubjectRow(idx)}
                              className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition"
                              title="শ্রেণি হতে বিষয় অপসারণ করুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    <BookOpen className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <div className="font-bold text-slate-700">এই শ্রেণির জন্য কোনো বিষয় পাওয়া যায়নি</div>
                    <p className="text-xs text-slate-500 mt-1">
                      উপরে "নতুন বিষয় যুক্ত করুন" বা "NCTB স্ট্যান্ডার্ড" বাটনে চাপুন।
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: ADD NEW SUBJECT */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-2xl border border-slate-200 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-teal-700" />
                  নতুন বিষয় যুক্ত করুন — {currentClassObj.nameBangla}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedAcademicYear} শিক্ষাবর্ষের জন্য নতুন পাঠ্য বিষয় ও পূর্ণমান নির্ধারণ করুন
                </p>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubjectSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    বিষয়ের নাম (বাংলা) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="উদা: বাংলা ১ম পত্র"
                    value={addForm.nameBangla}
                    onChange={(e) => setAddForm({ ...addForm, nameBangla: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-slate-900 focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject Name (English)</label>
                  <input
                    type="text"
                    placeholder="e.g. Bangla 1st Paper"
                    value={addForm.nameEnglish}
                    onChange={(e) => setAddForm({ ...addForm, nameEnglish: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold text-slate-900 focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    বিষয় কোড <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="উদা: 101"
                    value={addForm.code}
                    onChange={(e) => setAddForm({ ...addForm, code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold text-slate-900 focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">মোট পূর্ণমান</label>
                  <input
                    type="number"
                    min="1"
                    max="200"
                    required
                    value={addForm.fullMarks}
                    onChange={(e) => setAddForm({ ...addForm, fullMarks: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold text-teal-800 focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">পাস নম্বর</label>
                  <input
                    type="number"
                    min="0"
                    max={addForm.fullMarks}
                    required
                    value={addForm.passMarks}
                    onChange={(e) => setAddForm({ ...addForm, passMarks: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold text-slate-900 focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">বিষয়ের ধরন</label>
                  <select
                    value={addForm.subjectType}
                    onChange={(e) => setAddForm({ ...addForm, subjectType: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-slate-800 bg-white"
                  >
                    <option value="compulsory">আবশ্যিক (Compulsory)</option>
                    <option value="optional">ঐচ্ছিক (Optional / ৪র্থ বিষয়)</option>
                    <option value="additional">অতিরিক্ত (Additional)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">গ্রুপ বরাদ্দ</label>
                  <select
                    value={addForm.groupScope}
                    onChange={(e) => setAddForm({ ...addForm, groupScope: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-slate-800 bg-white"
                  >
                    <option value="all">উভয় গ্রুপ (Group A & B)</option>
                    <option value="Group A">শুধুমাত্র গ্রুপ এ (Group A)</option>
                    <option value="Group B">শুধুমাত্র গ্রুপ বি (Group B)</option>
                  </select>
                </div>
              </div>

              {/* Assessment Components Breakdown */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
                <span className="block font-bold text-slate-800 text-xs mb-1">
                  মূল্যায়ন উপাদান ও নম্বর বণ্টন:
                </span>

                {/* Written */}
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addForm.hasWritten}
                      onChange={(e) => setAddForm({ ...addForm, hasWritten: e.target.checked })}
                      className="w-4 h-4 text-blue-600 rounded"
                    />
                    <span className="font-semibold text-slate-700">লিখিত / সৃজনশীল (Written)</span>
                  </label>
                  {addForm.hasWritten && (
                    <div className="flex items-center gap-1 font-mono">
                      <span>পূর্ণমান:</span>
                      <input
                        type="number"
                        min="0"
                        value={addForm.writtenFull}
                        onChange={(e) => setAddForm({ ...addForm, writtenFull: Number(e.target.value) })}
                        className="w-14 px-1.5 py-0.5 border rounded text-center bg-white"
                      />
                    </div>
                  )}
                </div>

                {/* MCQ */}
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addForm.hasMcq}
                      onChange={(e) => setAddForm({ ...addForm, hasMcq: e.target.checked })}
                      className="w-4 h-4 text-amber-600 rounded"
                    />
                    <span className="font-semibold text-slate-700">বহুনির্বাচনী (MCQ)</span>
                  </label>
                  {addForm.hasMcq && (
                    <div className="flex items-center gap-1 font-mono">
                      <span>পূর্ণমান:</span>
                      <input
                        type="number"
                        min="0"
                        value={addForm.mcqFull}
                        onChange={(e) => setAddForm({ ...addForm, mcqFull: Number(e.target.value) })}
                        className="w-14 px-1.5 py-0.5 border rounded text-center bg-white"
                      />
                    </div>
                  )}
                </div>

                {/* Practical */}
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addForm.hasPractical}
                      onChange={(e) => setAddForm({ ...addForm, hasPractical: e.target.checked })}
                      className="w-4 h-4 text-purple-600 rounded"
                    />
                    <span className="font-semibold text-slate-700">ব্যবহারিক (Practical)</span>
                  </label>
                  {addForm.hasPractical && (
                    <div className="flex items-center gap-1 font-mono">
                      <span>পূর্ণমান:</span>
                      <input
                        type="number"
                        min="0"
                        value={addForm.practicalFull}
                        onChange={(e) => setAddForm({ ...addForm, practicalFull: Number(e.target.value) })}
                        className="w-14 px-1.5 py-0.5 border rounded text-center bg-white"
                      />
                    </div>
                  )}
                </div>

                {/* Continuous Assessment */}
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addForm.hasContinuousAssessment}
                      onChange={(e) => setAddForm({ ...addForm, hasContinuousAssessment: e.target.checked })}
                      className="w-4 h-4 text-emerald-600 rounded"
                    />
                    <span className="font-semibold text-slate-700">ধারাবাহিক মূল্যায়ন (CA)</span>
                  </label>
                  {addForm.hasContinuousAssessment && (
                    <div className="flex items-center gap-1 font-mono">
                      <span>পূর্ণমান:</span>
                      <input
                        type="number"
                        min="0"
                        value={addForm.continuousAssessmentFull}
                        onChange={(e) =>
                          setAddForm({ ...addForm, continuousAssessmentFull: Number(e.target.value) })
                        }
                        className="w-14 px-1.5 py-0.5 border rounded text-center bg-white"
                      />
                    </div>
                  )}
                </div>

                {/* Oral / Viva */}
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addForm.hasOral}
                      onChange={(e) => setAddForm({ ...addForm, hasOral: e.target.checked })}
                      className="w-4 h-4 text-rose-600 rounded"
                    />
                    <span className="font-semibold text-slate-700">মৌখিক / ভাইভা (Oral/Viva)</span>
                  </label>
                  {addForm.hasOral && (
                    <div className="flex items-center gap-1 font-mono">
                      <span>পূর্ণমান:</span>
                      <input
                        type="number"
                        min="0"
                        value={addForm.oralFull}
                        onChange={(e) => setAddForm({ ...addForm, oralFull: Number(e.target.value) })}
                        className="w-14 px-1.5 py-0.5 border rounded text-center bg-white"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold shadow-sm transition flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>বিষয় সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: COPY FROM ANOTHER CLASS */}
      {isCopyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Copy className="w-5 h-5 text-teal-700" />
                  অন্য শ্রেণি থেকে বিষয় কাঠামো কপি
                </h3>
                <p className="text-xs text-slate-500">
                  নির্বাচিত উৎস শ্রেণির বিষয় ও নম্বর বণ্টন হুবহু <b>{currentClassObj.nameBangla}</b>-এ কপি করুন
                </p>
              </div>
              <button onClick={() => setIsCopyModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCopyFromClassSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">উৎস শ্রেণি নির্বাচন করুন (Source Class):</label>
                <select
                  value={copySourceClassId}
                  onChange={(e) => setCopySourceClassId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-slate-800 bg-white"
                >
                  {classes
                    .filter((c) => c.id !== selectedClassId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameBangla}
                      </option>
                    ))}
                </select>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700">
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={copyOverwrite}
                    onChange={(e) => setCopyOverwrite(e.target.checked)}
                    className="w-4 h-4 text-teal-600 rounded"
                  />
                  <span>বর্তমান তালিকা প্রতিস্থাপন (Overwrite Existing)</span>
                </label>
                <p className="text-[11px] text-slate-500 mt-1 pl-6">
                  চিহ্নিত না থাকলে কেবল নতুন বিষয়গুলো যোগ হবে, বিদ্যমান বিষয় অপরিবর্তিত থাকবে।
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCopyModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold shadow-sm transition flex items-center gap-1.5"
                >
                  <Copy className="w-4 h-4" />
                  <span>কপি নিশ্চিত করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: COPY TO NEW ACADEMIC YEAR */}
      {isYearCopyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-indigo-700" />
                  নতুন শিক্ষাবর্ষে কারিকুলাম অনুলিপি
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedAcademicYear} শিক্ষাবর্ষের সকল শ্রেণির বিষয় ও নম্বর কাঠামো অপরিবর্তিত রেখে নতুন বর্ষ তৈরি করুন
                </p>
              </div>
              <button
                onClick={() => setIsYearCopyModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCopyYearSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">নতুন শিক্ষাবর্ষ (Target Year):</label>
                <select
                  value={targetCopyYear}
                  onChange={(e) => setTargetCopyYear(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-slate-800 bg-white"
                >
                  <option value="2027">২০২৭ শিক্ষাবর্ষ</option>
                  <option value="2028">২০২৮ শিক্ষাবর্ষ</option>
                  <option value="2029">২০২৯ শিক্ষাবর্ষ</option>
                </select>
              </div>

              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-900 text-xs">
                <b>নিরাপত্তা নিশ্চিতকরণ:</b> পূর্ববর্তী শিক্ষাবর্ষের কোনো ছাত্র-ছাত্রীর মার্কশিট বা ফলাফল পরিবর্তিত হবে না। নতুন বর্ষে পৃথক সংরক্ষিত ডাটাবেজ তৈরি হবে।
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsYearCopyModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl font-bold shadow-sm transition flex items-center gap-1.5"
                >
                  <Copy className="w-4 h-4" />
                  <span>অনুলিপি করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: AUDIT CHANGE HISTORY */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 shadow-2xl border border-slate-200 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <History className="w-5 h-5 text-teal-700" />
                  বিষয় ও পূর্ণমান পরিবর্তনের অডিট লগ
                </h3>
                <p className="text-xs text-slate-500">
                  {currentClassObj.nameBangla} • {selectedAcademicYear} শিক্ষাবর্ষ
                </p>
              </div>
              <button
                onClick={() => setIsHistoryModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 text-xs">
              {historyList.length > 0 ? (
                historyList.map((item) => (
                  <div key={item.id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-slate-900">
                        {item.subjectNameBangla} •{' '}
                        <span className="text-teal-700">{item.fieldNameBangla || item.fieldName}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(item.timestamp).toLocaleString('bn-BD')}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 p-2 rounded-lg font-mono">
                      <div>
                        <span className="text-slate-400">পূর্বের মান:</span>{' '}
                        <span className="text-rose-700 font-bold">{item.oldValue}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">নতুন মান:</span>{' '}
                        <span className="text-emerald-700 font-bold">{item.newValue}</span>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-600 flex items-center justify-between">
                      <span>
                        সম্পাদক: <b>{item.editorName}</b>
                      </span>
                      {item.reason && <span className="italic text-slate-500">কারণ: {item.reason}</span>}
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-slate-400">কোনো পরিবর্তনের ইতিহাস রেকর্ড পাওয়া যায়নি।</div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setIsHistoryModalOpen(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: CONFIRM PERMANENT SAVE */}
      {isConfirmSaveOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-100 text-emerald-800 rounded-xl flex-shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  স্থায়ী সংরক্ষণ নিশ্চিতকরণ
                </h3>
                <p className="text-xs text-slate-500">
                  কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ডাটাবেজ
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-700 space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <p>
                আপনি <b>{currentClassObj.nameBangla}</b>-এর <b>{localSubjects.length}</b> টি বিষয়ের নম্বর বণ্টন এবং উপাদান কাঠামো স্থায়ীভাবে সংরক্ষণ করতে যাচ্ছেন।
              </p>
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-[11px]">
                <b>ঐতিহাসিক তথ্য সুরক্ষা:</b> এই পরিবর্তনের ফলে পূর্ববর্তী পরীক্ষায় রেকর্ডকৃত শিক্ষার্থীদের কোনো নম্বর বা মার্কশিট পরিবর্তিত হবে না। নতুন পরীক্ষা ও রুটিনে এই কাঠামো কার্যকর হবে।
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 text-xs">
              <button
                onClick={() => setIsConfirmSaveOpen(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold"
              >
                ফিরে যান
              </button>
              <button
                onClick={handleSaveAllPermanently}
                className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold shadow-sm transition flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>হ্যাঁ, স্থায়ীভাবে সংরক্ষণ করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
