import React, { useState, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { OFFICIAL_11_SUBJECTS, OfficialSubjectDefinition } from '../../data/officialSubjects';
import { SubjectConfig } from '../../types';
import { getClassNameLocalized, localizeServerMessage } from '../../data/translations';
import { localizeDigits } from '../../utils/dateUtils';
import {
  BookOpen,
  CheckCircle2,
  Plus,
  Trash2,
  AlertCircle,
  Check,
  Layers,
  ArrowRight,
  Sliders,
  Edit2,
  Power,
  X,
  Save,
} from 'lucide-react';

interface Props {
  initialClassId?: string;
  onNavigateToFullMarks?: (classId: string, subjectId: string) => void;
}

export const SubjectSelectionPanel: React.FC<Props> = ({
  initialClassId = 'class_5',
  onNavigateToFullMarks,
}) => {
  const {
    classes,
    subjects,
    academicYears,
    selectedAcademicYear,
    setSelectedAcademicYear,
    assignSubjectsToClass,
    addSubject,
    updateSubject,
    deleteSubject,
    currentRole,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const canManage = currentRole === 'headteacher' || currentRole === 'admin' || currentRole === 'assistant_headteacher';

  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId || 'class_5');
  const [actionMessage, setActionMessage] = useState<{ text: string; isError?: boolean } | null>(
    null
  );

  // Add Custom Subject Drawer State
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customForm, setCustomForm] = useState({
    nameBangla: '',
    nameEnglish: '',
    code: '',
    subjectType: 'compulsory' as 'compulsory' | 'optional' | 'additional',
    groupScope: 'all' as 'all' | 'Group A' | 'Group B',
    fullMarks: 100,
    passMarks: 33,
  });

  // Edit Subject Modal State
  const [editingSubject, setEditingSubject] = useState<SubjectConfig | null>(null);
  const [editForm, setEditForm] = useState({
    nameBangla: '',
    nameEnglish: '',
    code: '',
    subjectType: 'compulsory' as 'compulsory' | 'optional' | 'additional',
    groupScope: 'all' as 'all' | 'Group A' | 'Group B',
  });

  // Remove confirmation modal
  const [pendingRemoveSubject, setPendingRemoveSubject] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const classSubjects = useMemo(() => {
    return subjects.filter(
      (s) =>
        s.classId === selectedClassId &&
        (!s.academicYear || s.academicYear === selectedAcademicYear)
    );
  }, [subjects, selectedClassId, selectedAcademicYear]);

  const activeSubjectsCount = useMemo(
    () => classSubjects.filter((s) => s.isActive !== false).length,
    [classSubjects]
  );

  const findMatchedSubject = (official: OfficialSubjectDefinition) => {
    return classSubjects.find(
      (s) =>
        s.code === official.code ||
        s.nameEnglish.toLowerCase() === official.nameEnglish.toLowerCase() ||
        s.nameBangla.trim() === official.nameBangla.trim()
    );
  };

  const currentClassLabel = getClassNameLocalized(selectedClassId, language);

  const handleToggleOfficialSubject = async (official: OfficialSubjectDefinition) => {
    if (!canManage) return;
    const matched = findMatchedSubject(official);
    const officialName = pickLang(official.nameBangla, official.nameEnglish);

    if (matched) {
      if (matched.isActive === false) {
        const res = await updateSubject(
          matched.id,
          { isActive: true },
          'Reactivated via Subject Selection'
        );
        setActionMessage({
          text: res.success
            ? pickLang(
                `"${officialName}" বিষয়টি পুনরায় সক্রিয় করা হয়েছে।`,
                `"${officialName}" reactivated for ${currentClassLabel}.`
              )
            : localizeServerMessage(res.message, language),
          isError: !res.success,
        });
      } else {
        const res = await deleteSubject(matched.id, 'Unselected in Subject Selection');
        setActionMessage({
          text: res.success
            ? pickLang(
                `"${officialName}" বিষয়টি ${currentClassLabel} থেকে বাদ দেওয়া হয়েছে (পুরোনো ফলাফল অক্ষত থাকবে)।`,
                `"${officialName}" unselected from ${currentClassLabel} (historical results preserved).`
              )
            : localizeServerMessage(res.message, language),
          isError: !res.success,
        });
      }
    } else {
      assignSubjectsToClass(selectedClassId, [official.key]);
      setActionMessage({
        text: pickLang(
          `সফল! "${officialName}" বিষয়টি ${currentClassLabel}-এ যুক্ত হয়েছে।`,
          `Success! "${officialName}" added to ${currentClassLabel}.`
        ),
        isError: false,
      });
    }
  };

  const handleSelectAll11 = async () => {
    if (!canManage) return;
    const inactiveMatched = OFFICIAL_11_SUBJECTS.map((o) => findMatchedSubject(o)).filter(
      (s): s is SubjectConfig => Boolean(s && s.isActive === false)
    );
    for (const item of inactiveMatched) {
      await updateSubject(item.id, { isActive: true }, 'Reactivated via Select All 11');
    }

    const unassignedKeys = OFFICIAL_11_SUBJECTS.filter((o) => !findMatchedSubject(o)).map(
      (o) => o.key
    );

    if (unassignedKeys.length === 0 && inactiveMatched.length === 0) {
      setActionMessage({
        text: pickLang(
          '১১টি বিষয়ের সবগুলোই ইতিমধ্যে এই শ্রেণিতে সক্রিয় আছে।',
          'All 11 official subjects are already active for this class.'
        ),
        isError: false,
      });
      return;
    }

    if (unassignedKeys.length > 0) {
      assignSubjectsToClass(selectedClassId, unassignedKeys);
    }

    setActionMessage({
      text: pickLang(
        `সফল! সকল ১১টি বিষয় ${currentClassLabel}-এর জন্য সক্রিয় করা হয়েছে।`,
        `Success! All 11 official subjects are now active for ${currentClassLabel}.`
      ),
      isError: false,
    });
  };

  const handleAddCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;

    const bn = (customForm.nameBangla || customForm.nameEnglish).trim();
    const en = (customForm.nameEnglish || customForm.nameBangla).trim();
    const code = customForm.code.trim();

    if (!bn || !code) {
      setActionMessage({
        text: pickLang('বিষয়ের নাম ও কোড অবশ্যই দিতে হবে।', 'Subject name and code are required.'),
        isError: true,
      });
      return;
    }

    if (Number(customForm.passMarks) > Number(customForm.fullMarks)) {
      setActionMessage({
        text: pickLang('পাস নম্বর পূর্ণমানের বেশি হতে পারবে না।', 'Pass marks cannot exceed full marks.'),
        isError: true,
      });
      return;
    }

    const res = await addSubject(
      {
        nameBangla: bn,
        nameEnglish: en,
        code,
        classId: selectedClassId,
        fullMarks: Number(customForm.fullMarks),
        passMarks: Number(customForm.passMarks),
        hasCq: true,
        cqFull: Number(customForm.fullMarks),
        cqPass: Number(customForm.passMarks),
        hasWritten: true,
        writtenFull: Number(customForm.fullMarks),
        writtenPass: Number(customForm.passMarks),
        hasMcq: false,
        hasPractical: false,
        isOptional: customForm.subjectType === 'optional',
        subjectType: customForm.subjectType,
        groupScope: customForm.groupScope,
        isActive: true,
      },
      selectedAcademicYear,
      'all',
      'Added custom subject from Subject Selection'
    );

    setActionMessage({
      text: localizeServerMessage(res.message, language),
      isError: !res.success,
    });

    if (res.success) {
      setCustomForm({
        nameBangla: '',
        nameEnglish: '',
        code: '',
        subjectType: 'compulsory',
        groupScope: 'all',
        fullMarks: 100,
        passMarks: 33,
      });
      setShowCustomForm(false);
    }
  };

  const openEditModal = (sub: SubjectConfig) => {
    setEditingSubject(sub);
    setEditForm({
      nameBangla: sub.nameBangla,
      nameEnglish: sub.nameEnglish,
      code: sub.code,
      subjectType: sub.subjectType || (sub.isOptional ? 'optional' : 'compulsory'),
      groupScope: sub.groupScope || 'all',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject || !canManage) return;
    if (!editForm.nameBangla.trim() && !editForm.nameEnglish.trim()) {
      setActionMessage({
        text: pickLang('বিষয়ের নাম খালি রাখা যাবে না।', 'Subject name cannot be empty.'),
        isError: true,
      });
      return;
    }

    const res = await updateSubject(
      editingSubject.id,
      {
        nameBangla: (editForm.nameBangla || editForm.nameEnglish).trim(),
        nameEnglish: (editForm.nameEnglish || editForm.nameBangla).trim(),
        code: editForm.code.trim() || editingSubject.code,
        subjectType: editForm.subjectType,
        isOptional: editForm.subjectType === 'optional',
        groupScope: editForm.groupScope,
      },
      'Edited subject details in Subject Selection'
    );

    setActionMessage({
      text: localizeServerMessage(res.message, language),
      isError: !res.success,
    });
    if (res.success) setEditingSubject(null);
  };

  const handleToggleActive = async (sub: SubjectConfig) => {
    if (!canManage) return;
    const nextActive = sub.isActive === false ? true : false;
    const res = await updateSubject(
      sub.id,
      { isActive: nextActive },
      nextActive ? 'Reactivated subject' : 'Deactivated subject'
    );
    const name = pickLang(sub.nameBangla, sub.nameEnglish);
    setActionMessage({
      text: res.success
        ? nextActive
          ? pickLang(`"${name}" সক্রিয় করা হয়েছে।`, `"${name}" activated.`)
          : pickLang(
              `"${name}" নিষ্ক্রিয় করা হয়েছে। পুরোনো মার্কশিট ও ফলাফল অক্ষত রয়েছে।`,
              `"${name}" deactivated. Historical marksheets & results remain intact.`
            )
        : localizeServerMessage(res.message, language),
      isError: !res.success,
    });
  };

  const handleConfirmRemove = async () => {
    if (!pendingRemoveSubject || !canManage) return;
    const res = await deleteSubject(pendingRemoveSubject.id, 'Removed from Subject Selection');
    setActionMessage({
      text: res.success
        ? pickLang(
            `"${pendingRemoveSubject.name}" বিষয়টি শ্রেণি থেকে সরানো হয়েছে (পুরোনো ফলাফল অক্ষত রয়েছে)।`,
            `"${pendingRemoveSubject.name}" removed from class (historical results preserved).`
          )
        : localizeServerMessage(res.message, language),
      isError: !res.success,
    });
    setPendingRemoveSubject(null);
  };

  return (
    <div className="space-y-5" data-testid="subject-selection-panel">
      {/* Feedback Banner */}
      {actionMessage && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between shadow-xs ${
            actionMessage.isError
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMessage.isError ? (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span>{actionMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Controls Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-800 text-amber-300 flex items-center justify-center flex-shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              {pickLang('শ্রেণিভিত্তিক বিষয় নির্বাচন ও ব্যবস্থাপনা', 'Class Subject Selection & Management')}
            </h2>
            <p className="text-xs text-slate-500">
              {pickLang(
                '১১টি নির্ধারিত বিষয় সিলেক্ট/আনসিলেক্ট করুন, কাস্টম বিষয় যোগ করুন অথবা নিষ্ক্রিয়/সক্রিয় করুন',
                'Select/unselect official 11 subjects, add custom subjects, edit details, or deactivate without affecting past results'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full lg:w-auto">
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            data-testid="subject-selection-class-select"
            className="px-3 py-2 text-xs border border-emerald-600 rounded-xl font-bold bg-emerald-50 text-emerald-950 focus:ring-2 focus:ring-emerald-600"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {getClassNameLocalized(c.id, language)}
              </option>
            ))}
          </select>

          <select
            value={selectedAcademicYear}
            onChange={(e) => setSelectedAcademicYear(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono font-bold bg-white"
          >
            {(academicYears.length > 0 ? academicYears : ['2026']).map((yr) => (
              <option key={yr} value={yr}>
                {localizeDigits(yr, language)}
              </option>
            ))}
          </select>

          {canManage && (
            <>
              <button
                type="button"
                onClick={handleSelectAll11}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 text-amber-300" />
                <span>{pickLang('সকল ১১টি যুক্ত করুন', 'Select All 11')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCustomForm(!showCustomForm)}
                data-testid="toggle-custom-subject-btn"
                className="px-3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-amber-300" />
                <span>{pickLang('নতুন কাস্টম বিষয়', 'Add Custom Subject')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Add Custom Subject Collapsible Form */}
      {showCustomForm && canManage && (
        <form
          onSubmit={handleAddCustomSubmit}
          data-testid="custom-subject-form"
          className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 sm:p-5 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between border-b border-emerald-200 pb-2">
            <h3 className="font-bold text-sm text-emerald-950">
              {pickLang(`${currentClassLabel}-এ নতুন কাস্টম বিষয় যোগ করুন`, `Add Custom Subject to ${currentClassLabel}`)}
            </h3>
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('বিষয়ের নাম (বাংলা) *', 'Subject Name (Bangla) *')}
              </label>
              <input
                type="text"
                required
                value={customForm.nameBangla}
                onChange={(e) => setCustomForm((p) => ({ ...p, nameBangla: e.target.value }))}
                placeholder={pickLang('যেমন: তথ্য ও যোগাযোগ প্রযুক্তি', 'e.g. ICT')}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('বিষয়ের নাম (ইংরেজি)', 'Subject Name (English)')}
              </label>
              <input
                type="text"
                value={customForm.nameEnglish}
                onChange={(e) => setCustomForm((p) => ({ ...p, nameEnglish: e.target.value }))}
                placeholder="Information & Comm. Tech"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('বিষয় কোড *', 'Subject Code *')}
              </label>
              <input
                type="text"
                required
                value={customForm.code}
                onChange={(e) => setCustomForm((p) => ({ ...p, code: e.target.value }))}
                placeholder="154"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('বিষয়ের ধরন ও গ্রুপ', 'Type & Group')}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={customForm.subjectType}
                  onChange={(e) =>
                    setCustomForm((p) => ({ ...p, subjectType: e.target.value as any }))
                  }
                  className="px-2 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  <option value="compulsory">{pickLang('আবশ্যিক', 'Compulsory')}</option>
                  <option value="optional">{pickLang('ঐচ্ছিক', 'Optional')}</option>
                  <option value="additional">{pickLang('অতিরিক্ত', 'Additional')}</option>
                </select>
                <select
                  value={customForm.groupScope}
                  onChange={(e) =>
                    setCustomForm((p) => ({ ...p, groupScope: e.target.value as any }))
                  }
                  className="px-2 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  <option value="all">{pickLang('সকল', 'All')}</option>
                  <option value="Group A">{pickLang('গ্রুপ A', 'Group A')}</option>
                  <option value="Group B">{pickLang('গ্রুপ B', 'Group B')}</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('পূর্ণমান', 'Full Marks')}
              </label>
              <input
                type="number"
                min={1}
                value={customForm.fullMarks}
                onChange={(e) =>
                  setCustomForm((p) => ({ ...p, fullMarks: Math.max(1, Number(e.target.value)) }))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('পাস নম্বর', 'Pass Marks')}
              </label>
              <input
                type="number"
                min={0}
                value={customForm.passMarks}
                onChange={(e) =>
                  setCustomForm((p) => ({ ...p, passMarks: Math.max(0, Number(e.target.value)) }))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono font-bold"
              />
            </div>
            <div className="col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCustomForm(false)}
                className="px-4 py-2 border border-slate-300 bg-white rounded-xl font-semibold text-slate-700 cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-amber-300" />
                <span>{pickLang('কাস্টম বিষয় সংরক্ষণ করুন', 'Save Custom Subject')}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT COLUMN: Official 11 Subjects Interactive Checklist */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
          <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-800" />
              <span>{pickLang('প্রাথমিক ও মাধ্যমিক ১১টি বিষয়', 'Official 11 Subjects Checklist')}</span>
            </h3>
            <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              {formatNumLoc(activeSubjectsCount)} {pickLang('সক্রিয়', 'active')}
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            {pickLang(
              'চেকবক্সে টিক দিয়ে শ্রেণিতে বিষয় সক্রিয়/যুক্ত করুন বা টিক তুলে বাদ দিন।',
              'Check to select/activate a subject for this class or uncheck to unselect.'
            )}
          </p>

          <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1 text-xs">
            {OFFICIAL_11_SUBJECTS.map((sub, idx) => {
              const matched = findMatchedSubject(sub);
              const isSelectedAndActive = Boolean(matched && matched.isActive !== false);
              const isInactiveExisting = Boolean(matched && matched.isActive === false);

              return (
                <label
                  key={sub.key}
                  className={`flex items-center justify-between p-2.5 rounded-xl border transition-colors ${
                    canManage ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isSelectedAndActive
                      ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950 font-semibold'
                      : isInactiveExisting
                      ? 'bg-amber-50/70 border-amber-200 text-slate-600'
                      : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={isSelectedAndActive}
                      onChange={() => handleToggleOfficialSubject(sub)}
                      className="rounded text-emerald-800 focus:ring-emerald-700 w-4 h-4 flex-shrink-0"
                    />
                    <span className="truncate">
                      {formatNumLoc(idx + 1)}. {pickLang(sub.nameBangla, sub.nameEnglish)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="font-mono text-[10px] text-slate-500">
                      {localizeDigits(sub.code, language)}
                    </span>
                    {isSelectedAndActive && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-200/70 text-emerald-900 font-bold">
                        {pickLang('সক্রিয়', 'Active')}
                      </span>
                    )}
                    {isInactiveExisting && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 font-bold">
                        {pickLang('নিষ্ক্রিয়', 'Inactive')}
                      </span>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Class Assigned Subjects with Edit, Activate/Deactivate, Remove */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-800" />
                <span>
                  {pickLang(
                    `${currentClassLabel}-এর নির্ধারিত বিষয়সমূহ (${formatNumLoc(classSubjects.length)})`,
                    `Assigned Subjects for ${currentClassLabel} (${formatNumLoc(classSubjects.length)})`
                  )}
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                {pickLang(
                  'শুধুমাত্র সক্রিয় বিষয়গুলো নম্বর এন্ট্রি, মার্কশিট ও টেবুলেশন শীটে প্রদর্শিত হবে।',
                  'Only active subjects appear in Marks Entry, Marksheets & Tabulation Sheets.'
                )}
              </p>
            </div>

            {classSubjects.length > 0 && onNavigateToFullMarks && (
              <button
                type="button"
                onClick={() => onNavigateToFullMarks(selectedClassId, classSubjects[0].id)}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span>{pickLang('সাবজেক্টিভ নম্বর বিন্যাস', 'Subjective Marks')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {classSubjects.length === 0 ? (
            <div className="py-14 text-center text-slate-400 text-xs border-2 border-dashed rounded-xl bg-slate-50 space-y-2">
              <BookOpen className="w-8 h-8 mx-auto text-slate-300" />
              <p>
                {pickLang(
                  'এই শ্রেণিতে এখনো কোনো বিষয় যুক্ত করা হয়নি।',
                  'No subjects have been added to this class yet.'
                )}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto pr-1">
              {classSubjects.map((sub, index) => {
                const subName = pickLang(sub.nameBangla, sub.nameEnglish);
                const isActive = sub.isActive !== false;

                return (
                  <div
                    key={sub.id}
                    className={`py-3 px-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl transition-colors ${
                      isActive ? 'hover:bg-slate-50' : 'bg-slate-50/80 opacity-80'
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-lg font-bold text-xs flex items-center justify-center flex-shrink-0 ${
                          isActive
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {formatNumLoc(index + 1)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900 text-xs">{subName}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                              isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {isActive ? pickLang('সক্রিয়', 'Active') : pickLang('নিষ্ক্রিয়', 'Inactive')}
                          </span>
                          {sub.subjectType && sub.subjectType !== 'compulsory' && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-800 font-semibold">
                              {sub.subjectType === 'optional'
                                ? pickLang('ঐচ্ছিক', 'Optional')
                                : pickLang('অতিরিক্ত', 'Additional')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5 font-mono flex-wrap">
                          <span>
                            {pickLang('কোড:', 'Code:')}{' '}
                            <b>{localizeDigits(sub.code, language)}</b>
                          </span>
                          <span>•</span>
                          <span className="text-emerald-900 font-bold">
                            {pickLang('পূর্ণমান:', 'Full:')} {formatNumLoc(sub.fullMarks)}
                          </span>
                          <span>•</span>
                          <span>
                            {pickLang('পাস:', 'Pass:')} {formatNumLoc(sub.passMarks)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-1.5 flex-wrap flex-shrink-0">
                        {onNavigateToFullMarks && (
                          <button
                            type="button"
                            onClick={() => onNavigateToFullMarks(selectedClassId, sub.id)}
                            className="px-2 py-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition-colors cursor-pointer"
                          >
                            {pickLang('নম্বর', 'Marks')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(sub)}
                          className="px-2 py-1 text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1 cursor-pointer"
                          title={pickLang('বিষয় সম্পাদনা', 'Edit Subject')}
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>{pickLang('এডিট', 'Edit')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(sub)}
                          className={`px-2 py-1 text-[11px] font-bold rounded-lg border flex items-center gap-1 cursor-pointer ${
                            isActive
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
                              : 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-800'
                          }`}
                          title={
                            isActive
                              ? pickLang('নিষ্ক্রিয় করুন', 'Deactivate')
                              : pickLang('পুনরায় সক্রিয় করুন', 'Reactivate')
                          }
                        >
                          <Power className="w-3 h-3" />
                          <span>
                            {isActive
                              ? pickLang('নিষ্ক্রিয়', 'Deactivate')
                              : pickLang('সক্রিয় করুন', 'Activate')}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingRemoveSubject({ id: sub.id, name: subName })}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                          title={pickLang('শ্রেণি থেকে সরান', 'Remove from class')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Edit Subject Modal */}
      {editingSubject && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang('বিষয়ের তথ্য সম্পাদনা', 'Edit Subject Information')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('বিষয়ের নাম (বাংলা) *', 'Subject Name (Bangla) *')}
                </label>
                <input
                  type="text"
                  required
                  value={editForm.nameBangla}
                  onChange={(e) => setEditForm((p) => ({ ...p, nameBangla: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('বিষয়ের নাম (ইংরেজি) *', 'Subject Name (English) *')}
                </label>
                <input
                  type="text"
                  required
                  value={editForm.nameEnglish}
                  onChange={(e) => setEditForm((p) => ({ ...p, nameEnglish: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('কোড', 'Code')}
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.code}
                    onChange={(e) => setEditForm((p) => ({ ...p, code: e.target.value }))}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('ধরন', 'Type')}
                  </label>
                  <select
                    value={editForm.subjectType}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, subjectType: e.target.value as any }))
                    }
                    className="w-full px-2 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="compulsory">{pickLang('আবশ্যিক', 'Compulsory')}</option>
                    <option value="optional">{pickLang('ঐচ্ছিক', 'Optional')}</option>
                    <option value="additional">{pickLang('অতিরিক্ত', 'Additional')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('গ্রুপ', 'Group')}
                  </label>
                  <select
                    value={editForm.groupScope}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, groupScope: e.target.value as any }))
                    }
                    className="w-full px-2 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="all">{pickLang('সকল', 'All')}</option>
                    <option value="Group A">{pickLang('গ্রুপ A', 'Group A')}</option>
                    <option value="Group B">{pickLang('গ্রুপ B', 'Group B')}</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-semibold cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{pickLang('পরিবর্তন সংরক্ষণ', 'Save Changes')}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Removal Confirmation Modal */}
      {pendingRemoveSubject && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              {pickLang('বিষয় অপসারণ নিশ্চিতকরণ', 'Confirm Subject Removal')}
            </h3>
            <p className="text-slate-600">
              {pickLang(
                `আপনি কি "${pendingRemoveSubject.name}" বিষয়টি এই শ্রেণি থেকে সরাতে চান? পূর্ববর্তী পরীক্ষার প্রকাশিত ফলাফল ও মার্কশিট সম্পূর্ণ অক্ষত থাকবে।`,
                `Do you want to remove "${pendingRemoveSubject.name}" from this class? Existing exam results & marksheets remain completely intact.`
              )}
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setPendingRemoveSubject(null)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-semibold cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmRemove}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold cursor-pointer"
              >
                {pickLang('হ্যাঁ, সরিয়ে দিন', 'Yes, Remove')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
