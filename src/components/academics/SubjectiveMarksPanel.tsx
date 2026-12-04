import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { SubjectConfig, SubjectChangeHistoryRecord } from '../../types';
import { getClassNameLocalized, localizeServerMessage } from '../../data/translations';
import { localizeDigits } from '../../utils/dateUtils';
import {
  Sliders,
  Save,
  Copy,
  History,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  ShieldCheck,
} from 'lucide-react';

interface SubjectiveMarksPanelProps {
  initialClassId?: string;
  initialSubjectId?: string;
}

export const SubjectiveMarksPanel: React.FC<SubjectiveMarksPanelProps> = ({
  initialClassId = 'class_5',
  initialSubjectId,
}) => {
  const {
    classes,
    exams,
    academicYears,
    selectedAcademicYear,
    setSelectedAcademicYear,
    getSubjectsForClassAndExam,
    bulkSaveClassSubjects,
    copySubjectsFromClass,
    fetchSubjectChangeHistory,
    currentRole,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const canManage = currentRole === 'headteacher' || currentRole === 'admin' || currentRole === 'assistant_headteacher';

  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId || 'class_5');
  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(initialSubjectId || '');

  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Copy modal & history modal
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [copySourceClassId, setCopySourceClassId] = useState<string>('class_5');
  const [copyOverwrite, setCopyOverwrite] = useState<boolean>(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyList, setHistoryList] = useState<SubjectChangeHistoryRecord[]>([]);

  // Active subjects for the selected Class + Exam
  const activeSubjects = useMemo(() => {
    return getSubjectsForClassAndExam(selectedClassId, selectedExamId, false);
  }, [getSubjectsForClassAndExam, selectedClassId, selectedExamId]);

  useEffect(() => {
    if (
      activeSubjects.length > 0 &&
      (!selectedSubjectId || !activeSubjects.some((s) => s.id === selectedSubjectId))
    ) {
      setSelectedSubjectId(activeSubjects[0].id);
    }
  }, [activeSubjects, selectedSubjectId]);

  const currentSubject: SubjectConfig | undefined = useMemo(() => {
    return activeSubjects.find((s) => s.id === selectedSubjectId) || activeSubjects[0];
  }, [activeSubjects, selectedSubjectId]);

  // Editable form state for current subject
  const [formState, setFormState] = useState({
    fullMarks: 100,
    passMarks: 33,
    hasWritten: true,
    writtenFull: 70,
    writtenPass: 23,
    hasMcq: true,
    mcqFull: 30,
    mcqPass: 10,
    hasPractical: false,
    practicalFull: 0,
    practicalPass: 0,
    hasContinuousAssessment: false,
    continuousAssessmentFull: 0,
    continuousAssessmentPass: 0,
    hasOral: false,
    oralFull: 0,
    oralPass: 0,
  });

  useEffect(() => {
    if (!currentSubject) return;
    const isW = Boolean(currentSubject.hasWritten ?? currentSubject.hasCq);
    setFormState({
      fullMarks: Number(currentSubject.fullMarks || 100),
      passMarks: Number(currentSubject.passMarks ?? 33),
      hasWritten: isW,
      writtenFull: isW ? Number(currentSubject.writtenFull ?? currentSubject.cqFull ?? 0) : 0,
      writtenPass: isW ? Number(currentSubject.writtenPass ?? currentSubject.cqPass ?? 0) : 0,
      hasMcq: Boolean(currentSubject.hasMcq),
      mcqFull: currentSubject.hasMcq ? Number(currentSubject.mcqFull || 0) : 0,
      mcqPass: currentSubject.hasMcq ? Number(currentSubject.mcqPass || 0) : 0,
      hasPractical: Boolean(currentSubject.hasPractical),
      practicalFull: currentSubject.hasPractical ? Number(currentSubject.practicalFull || 0) : 0,
      practicalPass: currentSubject.hasPractical ? Number(currentSubject.practicalPass || 0) : 0,
      hasContinuousAssessment: Boolean(currentSubject.hasContinuousAssessment),
      continuousAssessmentFull: currentSubject.hasContinuousAssessment
        ? Number(currentSubject.continuousAssessmentFull || 0)
        : 0,
      continuousAssessmentPass: currentSubject.hasContinuousAssessment
        ? Number(currentSubject.continuousAssessmentPass || 0)
        : 0,
      hasOral: Boolean(currentSubject.hasOral),
      oralFull: currentSubject.hasOral ? Number(currentSubject.oralFull || 0) : 0,
      oralPass: currentSubject.hasOral ? Number(currentSubject.oralPass || 0) : 0,
    });
  }, [currentSubject?.id, selectedClassId, selectedExamId, activeSubjects]);

  const componentSum = useMemo(() => {
    return (
      (formState.hasWritten ? Number(formState.writtenFull || 0) : 0) +
      (formState.hasMcq ? Number(formState.mcqFull || 0) : 0) +
      (formState.hasPractical ? Number(formState.practicalFull || 0) : 0) +
      (formState.hasContinuousAssessment ? Number(formState.continuousAssessmentFull || 0) : 0) +
      (formState.hasOral ? Number(formState.oralFull || 0) : 0)
    );
  }, [formState]);

  const isComponentSumExceeding = componentSum > Number(formState.fullMarks || 0);
  const isPassExceeding = Number(formState.passMarks || 0) > Number(formState.fullMarks || 0);
  const hasNegative =
    formState.fullMarks <= 0 ||
    formState.passMarks < 0 ||
    formState.writtenFull < 0 ||
    formState.mcqFull < 0 ||
    formState.practicalFull < 0 ||
    formState.continuousAssessmentFull < 0 ||
    formState.oralFull < 0;

  const validationError = useMemo(() => {
    if (formState.fullMarks <= 0) {
      return pickLang('পূর্ণমান শূন্যের চেয়ে বড় হতে হবে।', 'Full marks must be greater than zero.');
    }
    if (hasNegative) {
      return pickLang('ঋণাত্মক নম্বর গ্রহণযোগ্য নয়।', 'Negative marks are not allowed.');
    }
    if (isPassExceeding) {
      return pickLang(
        'পাস নম্বর মোট পূর্ণমানের চেয়ে বেশি হতে পারবে না।',
        'Pass marks cannot exceed Full Marks.'
      );
    }
    if (isComponentSumExceeding) {
      return pickLang(
        `লিখিত, MCQ, ব্যবহারিক ও অন্যান্য অংশের মোট (${formatNumLoc(componentSum)}) পূর্ণমান (${formatNumLoc(formState.fullMarks)}) অতিক্রম করতে পারবে না!`,
        `Total component marks (${componentSum}) MUST NOT exceed Full Marks (${formState.fullMarks})!`
      );
    }
    return null;
  }, [formState, componentSum, isComponentSumExceeding, isPassExceeding, hasNegative, pickLang, formatNumLoc]);

  const handleSaveSubjectConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSubject || !canManage) return;

    if (validationError) {
      setToast({ text: validationError, isError: true });
      return;
    }

    setIsSaving(true);
    try {
      const updatedSubject: SubjectConfig = {
        ...currentSubject,
        examId: selectedExamId,
        academicYear: selectedAcademicYear,
        fullMarks: Number(formState.fullMarks),
        passMarks: Number(formState.passMarks),
        hasCq: formState.hasWritten,
        cqFull: formState.hasWritten ? Number(formState.writtenFull || 0) : 0,
        cqPass: formState.hasWritten ? Number(formState.writtenPass || 0) : 0,
        hasWritten: formState.hasWritten,
        writtenFull: formState.hasWritten ? Number(formState.writtenFull || 0) : 0,
        writtenPass: formState.hasWritten ? Number(formState.writtenPass || 0) : 0,
        hasMcq: formState.hasMcq,
        mcqFull: formState.hasMcq ? Number(formState.mcqFull || 0) : 0,
        mcqPass: formState.hasMcq ? Number(formState.mcqPass || 0) : 0,
        hasPractical: formState.hasPractical,
        practicalFull: formState.hasPractical ? Number(formState.practicalFull || 0) : 0,
        practicalPass: formState.hasPractical ? Number(formState.practicalPass || 0) : 0,
        hasContinuousAssessment: formState.hasContinuousAssessment,
        continuousAssessmentFull: formState.hasContinuousAssessment
          ? Number(formState.continuousAssessmentFull || 0)
          : 0,
        continuousAssessmentPass: formState.hasContinuousAssessment
          ? Number(formState.continuousAssessmentPass || 0)
          : 0,
        hasOral: formState.hasOral,
        oralFull: formState.hasOral ? Number(formState.oralFull || 0) : 0,
        oralPass: formState.hasOral ? Number(formState.oralPass || 0) : 0,
      };

      const nextList = activeSubjects.map((s) =>
        s.id === currentSubject.id ? updatedSubject : s
      );

      const res = await bulkSaveClassSubjects(
        selectedClassId,
        nextList,
        selectedAcademicYear,
        selectedExamId,
        `Configured ${updatedSubject.nameEnglish} marks for exam ${selectedExamId}`
      );

      setToast({
        text: res.success
          ? pickLang(
              `"${currentSubject.nameBangla}" বিষয়ের নম্বর কাঠামো সংরক্ষিত হয়েছে (${selectedExamId === 'all' ? 'ডিফল্ট' : exams.find((x) => x.id === selectedExamId)?.nameBangla || selectedExamId})।`,
              `Saved "${currentSubject.nameEnglish}" marks breakdown for selected class and exam.`
            )
          : localizeServerMessage(res.message, language),
        isError: !res.success,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenHistory = async () => {
    const list = await fetchSubjectChangeHistory(selectedClassId, undefined, selectedAcademicYear);
    setHistoryList(list);
    setIsHistoryModalOpen(true);
  };

  const handleCopySubmit = async () => {
    const res = await copySubjectsFromClass(
      copySourceClassId,
      selectedClassId,
      selectedAcademicYear,
      selectedExamId,
      copyOverwrite
    );
    setToast({ text: localizeServerMessage(res.message, language), isError: !res.success });
    if (res.success) setIsCopyModalOpen(false);
  };

  const currentClassLabel = getClassNameLocalized(selectedClassId, language);
  const selectedExamObj = exams.find((x) => x.id === selectedExamId);

  return (
    <div className="space-y-5" data-testid="subjective-marks-panel">
      {/* Feedback Alert */}
      {toast && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between shadow-xs ${
            toast.isError
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.isError ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header & Class / Exam / Year Selectors */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-800 text-amber-300 flex items-center justify-center flex-shrink-0">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {pickLang('বিষয়ভিত্তিক নম্বর বণ্টন ও পূর্ণমান কনফিগারেশন', 'Subjective Marks Configuration')}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang(
                  'শ্রেণি ও পরীক্ষা অনুযায়ী প্রতিটি বিষয়ের পূর্ণমান, লিখিত, MCQ, ব্যবহারিক ও পাস নম্বর নির্ধারণ করুন',
                  'Configure Full Marks, Written, MCQ, Practical & Pass Marks per Class and per Exam'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {canManage && (
              <button
                type="button"
                onClick={() => setIsCopyModalOpen(true)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{pickLang('অন্য শ্রেণি থেকে কপি', 'Copy from Class')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenHistory}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span>{pickLang('ইতিহাস', 'Audit History')}</span>
            </button>
          </div>
        </div>

        {/* 4 Selectors Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {pickLang('১. শ্রেণি নির্বাচন *', '1. Select Class *')}
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              data-testid="subjective-class-select"
              className="w-full py-2 px-3 border border-slate-300 rounded-xl font-bold bg-white focus:ring-2 focus:ring-emerald-600"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {getClassNameLocalized(c.id, language)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {pickLang('২. পরীক্ষা নির্বাচন *', '2. Select Exam *')}
            </label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              data-testid="subjective-exam-select"
              className="w-full py-2 px-3 border border-emerald-500 rounded-xl font-bold bg-emerald-50 text-emerald-950 focus:ring-2 focus:ring-emerald-600"
            >
              <option value="all">
                {pickLang('ডিফল্ট / সকল পরীক্ষা (Base)', 'Default / All Exams (Base)')}
              </option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {pickLang(ex.nameBangla, ex.nameEnglish)} ({localizeDigits(ex.session, language)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {pickLang('৩. সক্রিয় বিষয় নির্বাচন *', '3. Select Subject *')}
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              data-testid="subjective-subject-select"
              className="w-full py-2 px-3 border border-slate-300 rounded-xl font-bold bg-white focus:ring-2 focus:ring-emerald-600"
            >
              {activeSubjects.length === 0 ? (
                <option value="">{pickLang('কোনো সক্রিয় বিষয় নেই', 'No active subjects')}</option>
              ) : (
                activeSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {pickLang(s.nameBangla, s.nameEnglish)} ({localizeDigits(s.code, language)})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {pickLang('৪. শিক্ষাবর্ষ', '4. Academic Year')}
            </label>
            <select
              value={selectedAcademicYear}
              onChange={(e) => setSelectedAcademicYear(e.target.value)}
              className="w-full py-2 px-3 border border-slate-300 rounded-xl font-mono font-bold bg-white"
            >
              {(academicYears.length > 0 ? academicYears : ['2026']).map((yr) => (
                <option key={yr} value={yr}>
                  {localizeDigits(yr, language)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Editor Form for Selected Class + Exam + Subject */}
      {!currentSubject ? (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center text-xs text-amber-900 space-y-2">
          <BookOpen className="w-8 h-8 mx-auto text-amber-500" />
          <p className="font-bold">
            {pickLang(
              `${currentClassLabel}-এর জন্য কোনো সক্রিয় বিষয় নেই। আগে "বিষয় নির্বাচন" ট্যাব থেকে বিষয় যুক্ত/সক্রিয় করুন।`,
              `No active subjects found for ${currentClassLabel}. Please select or activate subjects in Subject Selection first.`
            )}
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleSaveSubjectConfig}
          data-testid="subjective-marks-form"
          className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5 text-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <span className="text-[11px] font-bold uppercase text-emerald-700">
                {currentClassLabel} •{' '}
                {selectedExamObj
                  ? pickLang(selectedExamObj.nameBangla, selectedExamObj.nameEnglish)
                  : pickLang('ডিফল্ট কাঠামো', 'Default Configuration')}
              </span>
              <h3 className="text-base font-black text-slate-900">
                {pickLang(currentSubject.nameBangla, currentSubject.nameEnglish)}{' '}
                <span className="font-mono text-xs text-slate-500">
                  ({localizeDigits(currentSubject.code, language)})
                </span>
              </h3>
            </div>

            <div
              className={`px-3 py-1.5 rounded-xl border font-mono font-bold text-xs flex items-center gap-2 ${
                isComponentSumExceeding
                  ? 'bg-rose-50 border-rose-300 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
              data-testid="component-sum-indicator"
            >
              <span>
                {pickLang('অংশসমূহের যোগফল:', 'Component Total:')}{' '}
                {formatNumLoc(componentSum)} / {formatNumLoc(formState.fullMarks)}
              </span>
            </div>
          </div>

          {/* Primary Full Marks & Pass Marks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {pickLang('পূর্ণমান (Full Marks) *', 'Full Marks *')}
              </label>
              <input
                type="number"
                min={1}
                disabled={!canManage}
                value={formState.fullMarks}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, fullMarks: Number(e.target.value) || 0 }))
                }
                data-testid="input-full-marks"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono font-black text-sm text-emerald-950 focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">
                {pickLang('সর্বনিম্ন পাস নম্বর (Pass Marks) *', 'Pass Marks *')}
              </label>
              <input
                type="number"
                min={0}
                disabled={!canManage}
                value={formState.passMarks}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, passMarks: Number(e.target.value) || 0 }))
                }
                data-testid="input-pass-marks"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono font-black text-sm text-slate-900 focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {/* Written, MCQ, Practical Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Written */}
            <div
              className={`p-4 rounded-xl border space-y-3 ${
                formState.hasWritten ? 'bg-white border-emerald-300' : 'bg-slate-50 border-slate-200 opacity-75'
              }`}
            >
              <label className="flex items-center justify-between font-bold text-slate-900 cursor-pointer">
                <span>{pickLang('লিখিত / সৃজনশীল (Written)', 'Written / CQ')}</span>
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={formState.hasWritten}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      hasWritten: e.target.checked,
                      writtenFull: e.target.checked ? p.writtenFull || 70 : 0,
                      writtenPass: e.target.checked ? p.writtenPass || 23 : 0,
                    }))
                  }
                  className="rounded text-emerald-700 w-4 h-4"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {pickLang('পূর্ণমান', 'Marks')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!canManage || !formState.hasWritten}
                    value={formState.writtenFull}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, writtenFull: Number(e.target.value) || 0 }))
                    }
                    data-testid="input-written-marks"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono font-bold bg-white disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {pickLang('পাস', 'Pass')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!canManage || !formState.hasWritten}
                    value={formState.writtenPass}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, writtenPass: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono font-bold bg-white disabled:bg-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* MCQ */}
            <div
              className={`p-4 rounded-xl border space-y-3 ${
                formState.hasMcq ? 'bg-white border-emerald-300' : 'bg-slate-50 border-slate-200 opacity-75'
              }`}
            >
              <label className="flex items-center justify-between font-bold text-slate-900 cursor-pointer">
                <span>{pickLang('বহুনির্বাচনী (MCQ)', 'MCQ')}</span>
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={formState.hasMcq}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      hasMcq: e.target.checked,
                      mcqFull: e.target.checked ? p.mcqFull || 30 : 0,
                      mcqPass: e.target.checked ? p.mcqPass || 10 : 0,
                    }))
                  }
                  className="rounded text-emerald-700 w-4 h-4"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {pickLang('পূর্ণমান', 'Marks')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!canManage || !formState.hasMcq}
                    value={formState.mcqFull}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, mcqFull: Number(e.target.value) || 0 }))
                    }
                    data-testid="input-mcq-marks"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono font-bold bg-white disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {pickLang('পাস', 'Pass')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!canManage || !formState.hasMcq}
                    value={formState.mcqPass}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, mcqPass: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono font-bold bg-white disabled:bg-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* Practical */}
            <div
              className={`p-4 rounded-xl border space-y-3 ${
                formState.hasPractical ? 'bg-white border-emerald-300' : 'bg-slate-50 border-slate-200 opacity-75'
              }`}
            >
              <label className="flex items-center justify-between font-bold text-slate-900 cursor-pointer">
                <span>{pickLang('ব্যবহারিক (Practical)', 'Practical')}</span>
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={formState.hasPractical}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      hasPractical: e.target.checked,
                      practicalFull: e.target.checked ? p.practicalFull || 25 : 0,
                      practicalPass: e.target.checked ? p.practicalPass || 8 : 0,
                    }))
                  }
                  className="rounded text-emerald-700 w-4 h-4"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {pickLang('পূর্ণমান', 'Marks')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!canManage || !formState.hasPractical}
                    value={formState.practicalFull}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, practicalFull: Number(e.target.value) || 0 }))
                    }
                    data-testid="input-practical-marks"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono font-bold bg-white disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {pickLang('পাস', 'Pass')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!canManage || !formState.hasPractical}
                    value={formState.practicalPass}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, practicalPass: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono font-bold bg-white disabled:bg-slate-100"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Optional CA / Viva Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={formState.hasContinuousAssessment}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      hasContinuousAssessment: e.target.checked,
                      continuousAssessmentFull: e.target.checked
                        ? p.continuousAssessmentFull || 20
                        : 0,
                    }))
                  }
                  className="rounded text-emerald-700"
                />
                <span>{pickLang('ধারাবাহিক মূল্যায়ন (CA)', 'Continuous Assessment (CA)')}</span>
              </label>
              <input
                type="number"
                min={0}
                disabled={!canManage || !formState.hasContinuousAssessment}
                value={formState.continuousAssessmentFull}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    continuousAssessmentFull: Number(e.target.value) || 0,
                  }))
                }
                className="w-20 px-2.5 py-1 border border-slate-300 rounded-lg font-mono font-bold bg-white disabled:bg-slate-100 text-right"
              />
            </div>

            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={formState.hasOral}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      hasOral: e.target.checked,
                      oralFull: e.target.checked ? p.oralFull || 10 : 0,
                    }))
                  }
                  className="rounded text-emerald-700"
                />
                <span>{pickLang('মৌখিক পরীক্ষা (Viva)', 'Oral / Viva')}</span>
              </label>
              <input
                type="number"
                min={0}
                disabled={!canManage || !formState.hasOral}
                value={formState.oralFull}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, oralFull: Number(e.target.value) || 0 }))
                }
                className="w-20 px-2.5 py-1 border border-slate-300 rounded-lg font-mono font-bold bg-white disabled:bg-slate-100 text-right"
              />
            </div>
          </div>

          {/* Live Validation Error Alert */}
          {validationError && (
            <div
              data-testid="subjective-marks-validation-error"
              className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl font-bold flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Policy & Submit */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-700 flex-shrink-0" />
              <span>
                {pickLang(
                  'পূর্ববর্তী প্রকাশিত পরীক্ষার ফলাফল পরিবর্তিত হবে না।',
                  'Historical published exam results are strictly preserved.'
                )}
              </span>
            </div>

            {canManage && (
              <button
                type="submit"
                disabled={isSaving || Boolean(validationError)}
                data-testid="save-subjective-marks-btn"
                className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4 text-amber-300" />
                <span>
                  {isSaving
                    ? pickLang('সংরক্ষণ হচ্ছে...', 'Saving...')
                    : pickLang('নম্বর কাঠামো সংরক্ষণ করুন', 'Save Subjective Marks')}
                </span>
              </button>
            )}
          </div>
        </form>
      )}

      {/* Class & Exam Summary Table */}
      {activeSubjects.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800">
              {pickLang(
                `${currentClassLabel} • ${selectedExamObj ? selectedExamObj.nameBangla : 'ডিফল্ট'} বিষয় তালিকা`,
                `${currentClassLabel} • ${selectedExamObj ? selectedExamObj.nameEnglish : 'Default'} Subject Overview`
              )}
            </span>
            <span className="text-[11px] text-slate-500">
              {pickLang('সম্পাদনা করতে সারিতে ক্লিক করুন', 'Click a row to edit')}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-700 font-bold text-[11px] uppercase">
                <tr>
                  <th className="p-2.5">{pickLang('বিষয়', 'Subject')}</th>
                  <th className="p-2.5 text-center">{pickLang('কোড', 'Code')}</th>
                  <th className="p-2.5 text-center">{pickLang('পূর্ণমান', 'Full')}</th>
                  <th className="p-2.5 text-center">{pickLang('লিখিত', 'Written')}</th>
                  <th className="p-2.5 text-center">MCQ</th>
                  <th className="p-2.5 text-center">{pickLang('ব্যবহারিক', 'Practical')}</th>
                  <th className="p-2.5 text-center">{pickLang('পাস', 'Pass')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeSubjects.map((sub) => {
                  const isSelected = currentSubject?.id === sub.id;
                  return (
                    <tr
                      key={sub.id}
                      onClick={() => setSelectedSubjectId(sub.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-emerald-50/90 font-semibold' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="p-2.5 text-slate-900">
                        {pickLang(sub.nameBangla, sub.nameEnglish)}
                      </td>
                      <td className="p-2.5 text-center font-mono text-slate-600">
                        {localizeDigits(sub.code, language)}
                      </td>
                      <td className="p-2.5 text-center font-mono font-black text-emerald-900">
                        {formatNumLoc(sub.fullMarks)}
                      </td>
                      <td className="p-2.5 text-center font-mono">
                        {sub.hasWritten || sub.hasCq
                          ? formatNumLoc(sub.writtenFull ?? sub.cqFull ?? 0)
                          : '—'}
                      </td>
                      <td className="p-2.5 text-center font-mono">
                        {sub.hasMcq ? formatNumLoc(sub.mcqFull || 0) : '—'}
                      </td>
                      <td className="p-2.5 text-center font-mono">
                        {sub.hasPractical ? formatNumLoc(sub.practicalFull || 0) : '—'}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-slate-700">
                        {formatNumLoc(sub.passMarks)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Copy From Class Modal */}
      {isCopyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              {pickLang('অন্য শ্রেণি থেকে বিষয় কপি করুন', 'Copy Subject Marks From Another Class')}
            </h3>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('উৎস শ্রেণি নির্বাচন করুন', 'Source Class')}
              </label>
              <select
                value={copySourceClassId}
                onChange={(e) => setCopySourceClassId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-bold"
              >
                {classes
                  .filter((c) => c.id !== selectedClassId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {getClassNameLocalized(c.id, language)}
                    </option>
                  ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={copyOverwrite}
                onChange={(e) => setCopyOverwrite(e.target.checked)}
                className="rounded text-emerald-700"
              />
              <span>
                {pickLang('বিদ্যমান বিষয় প্রতিস্থাপন করুন (Overwrite)', 'Overwrite existing class subjects')}
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setIsCopyModalOpen(false)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg font-semibold cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleCopySubmit}
                className="px-4 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold cursor-pointer"
              >
                {pickLang('কপি করুন', 'Copy')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 space-y-3 text-xs max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between border-b pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang('বিষয় ও পূর্ণমান পরিবর্তনের ইতিহাস', 'Subject & Marks Configuration History')}
              </h3>
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="overflow-y-auto space-y-2 flex-1">
              {historyList.length === 0 ? (
                <p className="text-slate-500 text-center py-8">
                  {pickLang('কোনো পরিবর্তনের ইতিহাস নেই।', 'No configuration changes recorded yet.')}
                </p>
              ) : (
                historyList.map((h) => (
                  <div key={h.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="font-bold text-slate-900">
                      {h.subjectNameBangla} • <span className="text-emerald-800">{h.fieldNameBangla || h.fieldName}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      {String(h.oldValue ?? '—')} → <span className="font-bold text-slate-900">{String(h.newValue ?? '—')}</span>
                      {h.reason ? ` (${h.reason})` : ''}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono mt-1">
                      {h.editorName} ({h.editorRole}) • {h.timestamp?.slice(0, 16).replace('T', ' ')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
