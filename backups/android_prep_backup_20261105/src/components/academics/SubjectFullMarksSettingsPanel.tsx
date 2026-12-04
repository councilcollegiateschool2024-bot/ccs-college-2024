import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { SubjectConfig } from '../../types';
import {
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Save,
  BookOpen,
  ArrowRight,
  Sparkles,
  Info,
  Check,
  Edit2,
} from 'lucide-react';

interface Props {
  initialClassId?: string;
  initialSubjectId?: string;
  onNavigateToMarksEntry?: (classId: string, subjectId: string) => void;
}

export const SubjectFullMarksSettingsPanel: React.FC<Props> = ({
  initialClassId,
  initialSubjectId,
  onNavigateToMarksEntry,
}) => {
  const {
    classes,
    subjects,
    updateSubjectFullMarks,
    currentRole,
    language,
    t,
  } = useSchool();

  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId || 'class_6');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(initialSubjectId || '');
  const [actionMessage, setActionMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  // Active class subjects
  const classSubjects = useMemo(() => {
    return subjects.filter((s) => s.classId === selectedClassId);
  }, [subjects, selectedClassId]);

  // Selected subject object
  const currentSubject = useMemo(() => {
    return classSubjects.find((s) => s.id === selectedSubjectId) || classSubjects[0];
  }, [classSubjects, selectedSubjectId]);

  // Form State
  const [totalMarks, setTotalMarks] = useState<number>(100);
  const [passMarks, setPassMarks] = useState<number>(33);
  const [hasCq, setHasCq] = useState<boolean>(true);
  const [cqFull, setCqFull] = useState<number>(70);
  const [cqPass, setCqPass] = useState<number>(23);
  const [hasMcq, setHasMcq] = useState<boolean>(true);
  const [mcqFull, setMcqFull] = useState<number>(30);
  const [mcqPass, setMcqPass] = useState<number>(10);
  const [hasPractical, setHasPractical] = useState<boolean>(false);
  const [practicalFull, setPracticalFull] = useState<number>(25);
  const [practicalPass, setPracticalPass] = useState<number>(8);

  // Update form inputs when selected subject changes
  useEffect(() => {
    if (currentSubject) {
      setSelectedSubjectId(currentSubject.id);
      setTotalMarks(currentSubject.fullMarks || 100);
      setPassMarks(currentSubject.passMarks || 33);
      setHasCq(Boolean(currentSubject.hasCq));
      setCqFull(currentSubject.cqFull ?? (currentSubject.hasCq ? 70 : 0));
      setCqPass(currentSubject.cqPass ?? (currentSubject.hasCq ? 23 : 0));
      setHasMcq(Boolean(currentSubject.hasMcq));
      setMcqFull(currentSubject.mcqFull ?? (currentSubject.hasMcq ? 30 : 0));
      setMcqPass(currentSubject.mcqPass ?? (currentSubject.hasMcq ? 10 : 0));
      setHasPractical(Boolean(currentSubject.hasPractical));
      setPracticalFull(currentSubject.practicalFull ?? (currentSubject.hasPractical ? 25 : 0));
      setPracticalPass(currentSubject.practicalPass ?? (currentSubject.hasPractical ? 8 : 0));
    }
  }, [currentSubject?.id, selectedClassId]);

  // Auto-select first subject if current selection is invalid
  useEffect(() => {
    if (classSubjects.length > 0 && (!selectedSubjectId || !classSubjects.some((s) => s.id === selectedSubjectId))) {
      setSelectedSubjectId(classSubjects[0].id);
    }
  }, [classSubjects, selectedSubjectId]);

  // Component breakdown sum
  const componentSum = useMemo(() => {
    let sum = 0;
    if (hasCq) sum += Number(cqFull || 0);
    if (hasMcq) sum += Number(mcqFull || 0);
    if (hasPractical) sum += Number(practicalFull || 0);
    return sum;
  }, [hasCq, cqFull, hasMcq, mcqFull, hasPractical, practicalFull]);

  const hasComponents = hasCq || hasMcq || hasPractical;
  const isComponentSumValid = !hasComponents || componentSum === Number(totalMarks);

  // Handle Form Submit / Update
  const handleSaveFullMarks = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSubject) return;

    if (!totalMarks || totalMarks <= 0) {
      setActionMessage({ text: 'পূর্ণমান (Total Marks) শূন্য বা খালি হতে পারবে না!', isError: true });
      return;
    }

    if (passMarks < 0 || passMarks > totalMarks) {
      setActionMessage({
        text: 'পাস নম্বর অবশ্যই ০ থেকে মোট পূর্ণমানের মধ্যে হতে হবে!',
        isError: true,
      });
      return;
    }

    if (hasComponents && componentSum !== Number(totalMarks)) {
      setActionMessage({
        text: `ত্রুটি: অংশভিত্তিক পূর্ণমানের যোগফল (${componentSum}) মোট পূর্ণমান (${totalMarks})-এর সমান নয়! অনুগ্রহ করে অংশভিত্তিক পূর্ণমান সমন্বয় করুন।`,
        isError: true,
      });
      return;
    }

    const res = updateSubjectFullMarks(currentSubject.id, Number(totalMarks), Number(passMarks), {
      hasCq,
      cqFull: hasCq ? Number(cqFull) : undefined,
      cqPass: hasCq ? Number(cqPass) : undefined,
      hasMcq,
      mcqFull: hasMcq ? Number(mcqFull) : undefined,
      mcqPass: hasMcq ? Number(mcqPass) : undefined,
      hasPractical,
      practicalFull: hasPractical ? Number(practicalFull) : undefined,
      practicalPass: hasPractical ? Number(practicalPass) : undefined,
    });

    setActionMessage({ text: res.message, isError: !res.success });
  };

  const currentClassObj = classes.find((c) => c.id === selectedClassId);

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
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
              <AlertTriangle className="w-4 h-4 text-rose-600" />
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
              <Sliders className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Subject Full Marks Settings (বিষয়ভিত্তিক পূর্ণমান ও পাস নম্বর নির্ধারণ)
              </h2>
              <p className="text-xs text-slate-500">
                শ্রেণি ও বিষয়ভিত্তিক Total Marks, Pass Marks এবং CQ, MCQ, Practical-এর অংশভিত্তিক পূর্ণমান কনফিগার করুন
              </p>
            </div>
          </div>
        </div>

        {onNavigateToMarksEntry && currentSubject && (
          <button
            onClick={() => onNavigateToMarksEntry(selectedClassId, currentSubject.id)}
            className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <span>নম্বর এন্ট্রিতে যান</span>
            <ArrowRight className="w-4 h-4 text-amber-300" />
          </button>
        )}
      </div>

      {/* MAIN SETTINGS FORM & CLASS SUBJECT SUMMARY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT COLUMN: FULL MARKS CONFIGURATION FORM (7 Cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
          <form onSubmit={handleSaveFullMarks} className="space-y-4">
            {/* Step 1 & 2: Class & Subject Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-200">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ১. শ্রেণি নির্বাচন করুন (Class) *
                </label>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBangla} ({c.nameEnglish})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ২. বিষয় নির্বাচন করুন (Subject) *
                </label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="w-full py-2 px-3 text-xs border-2 border-emerald-600 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-emerald-50 text-emerald-950"
                >
                  {classSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameBangla} ({s.nameEnglish}) — কোড: {s.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {currentSubject ? (
              <>
                {/* Step 3: Total Marks & Pass Marks Input Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">
                      মোট পূর্ণমান (Total Marks) *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      max="200"
                      value={totalMarks}
                      onChange={(e) => setTotalMarks(Number(e.target.value))}
                      className="w-full py-2 px-3 text-base font-mono font-black border-2 border-slate-300 rounded-xl focus:border-emerald-600 bg-white"
                      placeholder="100"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">
                      এই বিষয়ের সর্বোচ্চ প্রাপ্তব্য নম্বর
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">
                      পাস নম্বর (Pass Marks) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      max={totalMarks}
                      value={passMarks}
                      onChange={(e) => setPassMarks(Number(e.target.value))}
                      className="w-full py-2 px-3 text-base font-mono font-black border-2 border-slate-300 rounded-xl focus:border-emerald-600 bg-white"
                      placeholder="33"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">
                      কৃতকার্য হতে ন্যুনতম নম্বর (যেমন: ১০০ তে ৩৩, ৫০ এ ১৭)
                    </span>
                  </div>
                </div>

                {/* Step 4: Component Breakdown Section (CQ, MCQ, Practical) */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      অংশভিত্তিক পূর্ণমান বিভাজন (CQ, MCQ, Practical):
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      বর্তমান যোগফল: <b>{componentSum}</b> / <b>{totalMarks}</b>
                    </span>
                  </div>

                  {/* CQ Section */}
                  <div className="p-3 border border-slate-200 rounded-xl bg-white space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-slate-900">
                        <input
                          type="checkbox"
                          checked={hasCq}
                          onChange={(e) => setHasCq(e.target.checked)}
                          className="rounded text-emerald-800 focus:ring-emerald-700 w-4 h-4"
                        />
                        <span>সৃজনশীল / লিখিত (Creative / CQ)</span>
                      </label>
                      {hasCq && (
                        <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-slate-100 text-slate-700">
                          CQ পূর্ণমান: {cqFull}
                        </span>
                      )}
                    </div>

                    {hasCq && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            CQ পূর্ণমান:
                          </label>
                          <input
                            type="number"
                            min="1"
                            max={totalMarks}
                            value={cqFull}
                            onChange={(e) => setCqFull(Number(e.target.value))}
                            className="w-full py-1.5 px-2.5 text-xs font-mono font-bold border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            CQ পাস নম্বর:
                          </label>
                          <input
                            type="number"
                            min="0"
                            max={cqFull}
                            value={cqPass}
                            onChange={(e) => setCqPass(Number(e.target.value))}
                            className="w-full py-1.5 px-2.5 text-xs font-mono font-bold border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* MCQ Section */}
                  <div className="p-3 border border-slate-200 rounded-xl bg-white space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-slate-900">
                        <input
                          type="checkbox"
                          checked={hasMcq}
                          onChange={(e) => setHasMcq(e.target.checked)}
                          className="rounded text-emerald-800 focus:ring-emerald-700 w-4 h-4"
                        />
                        <span>নৈর্ব্যক্তিক (Multiple Choice / MCQ)</span>
                      </label>
                      {hasMcq && (
                        <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-slate-100 text-slate-700">
                          MCQ পূর্ণমান: {mcqFull}
                        </span>
                      )}
                    </div>

                    {hasMcq && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            MCQ পূর্ণমান:
                          </label>
                          <input
                            type="number"
                            min="1"
                            max={totalMarks}
                            value={mcqFull}
                            onChange={(e) => setMcqFull(Number(e.target.value))}
                            className="w-full py-1.5 px-2.5 text-xs font-mono font-bold border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            MCQ পাস নম্বর:
                          </label>
                          <input
                            type="number"
                            min="0"
                            max={mcqFull}
                            value={mcqPass}
                            onChange={(e) => setMcqPass(Number(e.target.value))}
                            className="w-full py-1.5 px-2.5 text-xs font-mono font-bold border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Practical Section */}
                  <div className="p-3 border border-slate-200 rounded-xl bg-white space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-slate-900">
                        <input
                          type="checkbox"
                          checked={hasPractical}
                          onChange={(e) => setHasPractical(e.target.checked)}
                          className="rounded text-emerald-800 focus:ring-emerald-700 w-4 h-4"
                        />
                        <span>ব্যবহারিক (Practical / Lab)</span>
                      </label>
                      {hasPractical && (
                        <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-slate-100 text-slate-700">
                          ব্যবহারিক পূর্ণমান: {practicalFull}
                        </span>
                      )}
                    </div>

                    {hasPractical && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            ব্যবহারিক পূর্ণমান:
                          </label>
                          <input
                            type="number"
                            min="1"
                            max={totalMarks}
                            value={practicalFull}
                            onChange={(e) => setPracticalFull(Number(e.target.value))}
                            className="w-full py-1.5 px-2.5 text-xs font-mono font-bold border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            ব্যবহারিক পাস নম্বর:
                          </label>
                          <input
                            type="number"
                            min="0"
                            max={practicalFull}
                            value={practicalPass}
                            onChange={(e) => setPracticalPass(Number(e.target.value))}
                            className="w-full py-1.5 px-2.5 text-xs font-mono font-bold border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Validation Indicator Box */}
                {hasComponents && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                      isComponentSumValid
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                        : 'bg-rose-50 text-rose-900 border-rose-300'
                    }`}
                  >
                    {isComponentSumValid ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                        <span>
                          ✓ অংশভিত্তিক পূর্ণমানের যোগফল ({componentSum}) মোট পূর্ণমান ({totalMarks})-এর সাথে নিখুঁতভাবে মিলেছে।
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4 text-rose-700 flex-shrink-0" />
                        <span>
                          সতর্কতা: অংশভিত্তিক পূর্ণমানের যোগফল (CQ: {hasCq ? cqFull : 0} + MCQ: {hasMcq ? mcqFull : 0} + Practical: {hasPractical ? practicalFull : 0} = {componentSum}) মোট পূর্ণমান ({totalMarks})-এর সমান নয়!
                        </span>
                      </>
                    )}
                  </div>
                )}

                {/* Save Button */}
                <div className="pt-2 border-t border-slate-200 flex justify-end">
                  <button
                    type="submit"
                    disabled={!isComponentSumValid}
                    className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md transition-all active:scale-95"
                  >
                    <Save className="w-4 h-4 text-amber-300" />
                    <span>পূর্ণমান সংরক্ষণ ও আপডেট করুন (Save Full Marks)</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                এই শ্রেণিতে কোনো বিষয় পাওয়া যায়নি।
              </div>
            )}
          </form>
        </div>

        {/* RIGHT COLUMN: CLASS SUBJECTS FULL MARKS OVERVIEW (5 Cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {currentClassObj?.nameBangla} - এর পূর্ণমান সামারি
              </h3>
              <p className="text-[11px] text-slate-500">
                সকল বিষয়ের নির্ধারিত পূর্ণমান ও পাস নম্বর
              </p>
            </div>
          </div>

          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {classSubjects.map((s) => {
              const isCurrent = s.id === selectedSubjectId;

              return (
                <div
                  key={s.id}
                  onClick={() => setSelectedSubjectId(s.id)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    isCurrent
                      ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900">{s.nameBangla}</span>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded font-bold bg-emerald-100 text-emerald-900">
                      পূর্ণমান: {s.fullMarks}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-serif mt-0.5">
                    {s.nameEnglish} • কোড: <b className="font-mono">{s.code}</b>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-600 font-mono mt-2 pt-2 border-t border-slate-100 flex-wrap">
                    <span>পাস: <b>{s.passMarks}</b></span>
                    {s.hasCq && <span>CQ: {s.cqFull}</span>}
                    {s.hasMcq && <span>MCQ: {s.mcqFull}</span>}
                    {s.hasPractical && <span>Prac: {s.practicalFull}</span>}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
            <div className="font-bold text-slate-800 flex items-center gap-1">
              <Info className="w-3.5 h-3.5 text-emerald-800" />
              <span>স্বয়ংক্রিয় প্রতিফলন:</span>
            </div>
            <p>
              এখানে সংরক্ষিত পূর্ণমান Exam Marks Entry, মার্কশীট (Marksheet) এবং টেবুলেশন শীট (Tabulation Sheet)-এ স্বয়ংক্রিয়ভাবে কার্যকর হবে।
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
