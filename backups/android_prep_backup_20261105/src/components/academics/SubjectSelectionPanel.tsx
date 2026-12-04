import React, { useState, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { OFFICIAL_11_SUBJECTS, OfficialSubjectDefinition } from '../../data/officialSubjects';
import { SubjectConfig } from '../../types';
import {
  BookOpen,
  CheckCircle2,
  Plus,
  Trash2,
  AlertCircle,
  Check,
  Layers,
  ArrowRight,
  ShieldCheck,
  Sliders,
} from 'lucide-react';

interface Props {
  onNavigateToFullMarks?: (classId: string, subjectId: string) => void;
}

export const SubjectSelectionPanel: React.FC<Props> = ({ onNavigateToFullMarks }) => {
  const {
    classes,
    subjects,
    assignSubjectsToClass,
    deleteSubject,
    language,
    currentRole,
    t,
  } = useSchool();

  const [selectedClassId, setSelectedClassId] = useState<string>('class_6');
  const [selectedSubjectKey, setSelectedSubjectKey] = useState<string>('bangla');
  const [multiSelectedKeys, setMultiSelectedKeys] = useState<string[]>([]);
  const [actionMessage, setActionMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  // Active subjects for the selected class
  const classSubjects = useMemo(() => {
    return subjects.filter((s) => s.classId === selectedClassId);
  }, [subjects, selectedClassId]);

  // Set of names or codes already assigned to prevent duplicates
  const assignedCodes = useMemo(() => {
    return new Set(classSubjects.map((s) => s.code));
  }, [classSubjects]);

  const assignedEnglishNames = useMemo(() => {
    return new Set(classSubjects.map((s) => s.nameEnglish.toLowerCase()));
  }, [classSubjects]);

  // Check if a specific official subject is already assigned to this class
  const isAssigned = (official: OfficialSubjectDefinition) => {
    return (
      assignedCodes.has(official.code) ||
      assignedEnglishNames.has(official.nameEnglish.toLowerCase())
    );
  };

  // Add single subject from dropdown
  const handleAddSingleSubject = () => {
    const official = OFFICIAL_11_SUBJECTS.find((s) => s.key === selectedSubjectKey);
    if (!official) return;

    if (isAssigned(official)) {
      setActionMessage({
        text: `"${official.nameBangla} (${official.nameEnglish})" বিষয়টি ইতিমধ্যেই এই শ্রেণিতে যুক্ত আছে। কোনো ডুপ্লিকেট তৈরি করা হবে না।`,
        isError: true,
      });
      return;
    }

    const res = assignSubjectsToClass(selectedClassId, [official.key]);
    setActionMessage({
      text: `সফল! "${official.nameBangla} (${official.nameEnglish})" বিষয়টি ${selectedClassId.replace('class_', 'Class ')}-এ যুক্ত হয়েছে।`,
      isError: false,
    });
  };

  // Add multiple selected subjects
  const handleAddMultipleSubjects = () => {
    if (multiSelectedKeys.length === 0) {
      setActionMessage({ text: 'অনুগ্রহ করে অন্তত একটি বিষয় নির্বাচন করুন।', isError: true });
      return;
    }

    const keysToAdd = multiSelectedKeys.filter((key) => {
      const official = OFFICIAL_11_SUBJECTS.find((s) => s.key === key);
      return official && !isAssigned(official);
    });

    if (keysToAdd.length === 0) {
      setActionMessage({
        text: 'নির্বাচিত সকল বিষয় ইতিমধ্যেই এই শ্রেণিতে যুক্ত আছে। ডুপ্লিকেট এড়ানো হয়েছে।',
        isError: true,
      });
      return;
    }

    assignSubjectsToClass(selectedClassId, keysToAdd);
    setMultiSelectedKeys([]);
    setActionMessage({
      text: `সফল! ${keysToAdd.length} টি নতুন বিষয় শ্রেণিতে সংরক্ষিত ও যুক্ত হয়েছে।`,
      isError: false,
    });
  };

  // Select all 11 subjects
  const handleSelectAll11 = () => {
    const unassignedKeys = OFFICIAL_11_SUBJECTS.filter((s) => !isAssigned(s)).map((s) => s.key);
    if (unassignedKeys.length === 0) {
      setActionMessage({
        text: 'এই ১১টি বিষয়ের সবগুলোই ইতিমধ্যে এই শ্রেণির জন্য যুক্ত রয়েছে।',
        isError: false,
      });
      return;
    }
    assignSubjectsToClass(selectedClassId, unassignedKeys);
    setActionMessage({
      text: `সফল! অবশিষ্ট ${unassignedKeys.length} টি বিষয় সহ মোট ১১টি বিষয় শ্রেণিতে সংরক্ষিত হয়েছে।`,
      isError: false,
    });
  };

  // Remove subject
  const handleRemoveSubject = (id: string, name: string) => {
    if (!window.confirm(`আপনি কি "${name}" বিষয়টি এই শ্রেণি থেকে অপসারণ করতে চান?`)) return;
    deleteSubject(id);
    setActionMessage({
      text: `"${name}" বিষয়টি শ্রেণি থেকে অপসারণ করা হয়েছে।`,
      isError: false,
    });
  };

  const currentClassObj = classes.find((c) => c.id === selectedClassId);

  return (
    <div className="space-y-5">
      {/* Toast Alert */}
      {actionMessage && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between shadow-sm ${
            actionMessage.isError
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMessage.isError ? (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            )}
            <span>{actionMessage.text}</span>
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-xs opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* HEADER CARD */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-800 text-white flex items-center justify-center font-bold">
              <BookOpen className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                বিষয় নির্বাচন ও শ্রেণি ব্যবস্থাপনা (Subject Selection & Management)
              </h2>
              <p className="text-xs text-slate-500">
                শুধুমাত্র অনুমোদিত ১১টি বিষয় থেকে শ্রেণিভিত্তিক বিষয় নির্বাচন ও সংরক্ষণ করুন
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSelectAll11}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Check className="w-4 h-4 text-amber-300" />
            <span>সকল ১১টি বিষয় যুক্ত করুন (All 11)</span>
          </button>
        </div>
      </div>

      {/* SELECTION WORKSPACE GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT COLUMN: CLASS & SUBJECT DROPDOWN PICKER (5 Cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 pb-2 border-b flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-800" />
            <span>শ্রেণি ও বিষয় ড্রপডাউন নির্বাচন</span>
          </h3>

          {/* 1. Class Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              ১. শ্রেণি নির্বাচন করুন (Select Class) *
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full py-2.5 px-3 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameBangla} ({c.nameEnglish})
                </option>
              ))}
            </select>
            <span className="text-[10px] text-slate-500 mt-1 block">
              নির্বাচিত শ্রেণি: <b>{currentClassObj?.nameBangla}</b> • বর্তমান বিষয়: <b>{classSubjects.length} টি</b>
            </span>
          </div>

          {/* 2. Official 11 Subjects Dropdown */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              ২. বিষয় নির্বাচন করুন (Select Subject from 11 Official Subjects) *
            </label>
            <select
              value={selectedSubjectKey}
              onChange={(e) => setSelectedSubjectKey(e.target.value)}
              className="w-full py-2.5 px-3 text-xs border-2 border-emerald-600 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-emerald-50 text-emerald-950"
            >
              {OFFICIAL_11_SUBJECTS.map((sub, index) => {
                const already = isAssigned(sub);
                return (
                  <option key={sub.key} value={sub.key}>
                    {index + 1}. {sub.nameEnglish} ({sub.nameBangla}) {already ? '✓ [ইতিমধ্যে যুক্ত]' : ''}
                  </option>
                );
              })}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">
              * নীতিমালার নির্দেশনা অনুযায়ী ড্রপডাউনে শুধুমাত্র নির্ধারিত ১১টি বিষয় প্রদর্শিত হচ্ছে।
            </p>
          </div>

          {/* Add Single Subject Button */}
          <button
            onClick={handleAddSingleSubject}
            className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4 text-amber-300" />
            <span>নির্বাচিত বিষয় শ্রেণিতে যুক্ত করুন (Add Subject)</span>
          </button>

          {/* Multiple Selection Dropdown / Checkbox Group */}
          <div className="pt-3 border-t border-slate-200">
            <span className="text-xs font-bold text-slate-800 block mb-2">
              অথবা একসাথে একাধিক বিষয় নির্বাচন করুন:
            </span>
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1 text-xs">
              {OFFICIAL_11_SUBJECTS.map((sub, i) => {
                const already = isAssigned(sub);
                const isChecked = multiSelectedKeys.includes(sub.key);

                return (
                  <label
                    key={sub.key}
                    className={`flex items-center justify-between p-2 rounded-lg border cursor-pointer transition-colors ${
                      already
                        ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
                        : isChecked
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={already}
                        checked={already || isChecked}
                        onChange={(e) => {
                          if (already) return;
                          if (e.target.checked) {
                            setMultiSelectedKeys((prev) => [...prev, sub.key]);
                          } else {
                            setMultiSelectedKeys((prev) => prev.filter((k) => k !== sub.key));
                          }
                        }}
                        className="rounded text-emerald-800 focus:ring-emerald-700 w-3.5 h-3.5"
                      />
                      <span>
                        {i + 1}. {sub.nameEnglish} ({sub.nameBangla})
                      </span>
                    </div>
                    {already && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 font-bold">
                        যুক্ত আছে
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            <button
              onClick={handleAddMultipleSubjects}
              disabled={multiSelectedKeys.length === 0}
              className="w-full mt-3 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
            >
              <Check className="w-4 h-4 text-emerald-400" />
              <span>একসাথে নির্বাচিত ({multiSelectedKeys.length}) টি বিষয় যুক্ত করুন</span>
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: ACTIVE ASSIGNED SUBJECTS LIST (7 Cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-800" />
                <span>
                  {currentClassObj?.nameBangla} - এর নির্ধারিত বিষয়ের তালিকা ({classSubjects.length})
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                এই বিষয়গুলো পরীক্ষার নম্বর এন্ট্রি, টেবুলেশন শীট ও প্রবেশপত্রে প্রদর্শিত হবে
              </p>
            </div>

            {classSubjects.length > 0 && onNavigateToFullMarks && (
              <button
                onClick={() => onNavigateToFullMarks(selectedClassId, classSubjects[0].id)}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <span>পূর্ণমান সেটিংসে যান</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {classSubjects.length === 0 ? (
            <div className="py-14 text-center text-slate-400 text-xs border-2 border-dashed rounded-xl bg-slate-50 space-y-2">
              <BookOpen className="w-8 h-8 mx-auto text-slate-300" />
              <p>এই শ্রেণিতে এখনো কোনো বিষয় যুক্ত করা হয়নি।</p>
              <p className="text-[11px] text-slate-500">
                বাম পাশের ড্রপডাউন থেকে বিষয় নির্বাচন করে "যুক্ত করুন" বাটনে ক্লিক করুন।
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto pr-1">
              {classSubjects.map((sub, index) => (
                <div
                  key={sub.id}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-900 font-bold text-xs flex items-center justify-center flex-shrink-0">
                      {index + 1}
                    </div>
                    <div>
                      <div className="font-bold text-slate-900 text-xs">
                        {sub.nameBangla}
                        <span className="text-slate-500 font-serif ml-1.5 font-normal">
                          ({sub.nameEnglish})
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5 font-mono flex-wrap">
                        <span>কোড: <b>{sub.code}</b></span>
                        <span>•</span>
                        <span className="text-emerald-900 font-bold">পূর্ণমান: {sub.fullMarks}</span>
                        <span>•</span>
                        <span>পাস: {sub.passMarks}</span>
                        {sub.hasCq && <span className="bg-slate-100 px-1 rounded text-slate-700">CQ: {sub.cqFull}</span>}
                        {sub.hasMcq && <span className="bg-slate-100 px-1 rounded text-slate-700">MCQ: {sub.mcqFull}</span>}
                        {sub.hasPractical && <span className="bg-slate-100 px-1 rounded text-slate-700">Prac: {sub.practicalFull}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {onNavigateToFullMarks && (
                      <button
                        onClick={() => onNavigateToFullMarks(selectedClassId, sub.id)}
                        className="px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition-colors"
                        title="পূর্ণমান ও পাস নম্বর নির্ধারণ করুন"
                      >
                        পূর্ণমান এডিট
                      </button>
                    )}
                    <button
                      onClick={() => handleRemoveSubject(sub.id, sub.nameBangla)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                      title="শ্রেণি থেকে সরান"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
