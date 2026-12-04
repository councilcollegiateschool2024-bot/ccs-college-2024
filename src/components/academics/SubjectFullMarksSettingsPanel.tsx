import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { getClassNameLocalized, localizeServerMessage } from '../../data/translations';
import { localizeDigits } from '../../utils/dateUtils';
import {
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Save,
  ArrowRight,
  Info,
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
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId || 'class_5');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(initialSubjectId || '');
  const [actionMessage, setActionMessage] = useState<{ text: string; isError?: boolean } | null>(
    null
  );

  const classSubjects = useMemo(() => {
    return subjects.filter((s) => s.classId === selectedClassId);
  }, [subjects, selectedClassId]);

  const currentSubject = useMemo(() => {
    return classSubjects.find((s) => s.id === selectedSubjectId) || classSubjects[0];
  }, [classSubjects, selectedSubjectId]);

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

  useEffect(() => {
    if (
      classSubjects.length > 0 &&
      (!selectedSubjectId || !classSubjects.some((s) => s.id === selectedSubjectId))
    ) {
      setSelectedSubjectId(classSubjects[0].id);
    }
  }, [classSubjects, selectedSubjectId]);

  const componentSum = useMemo(() => {
    let sum = 0;
    if (hasCq) sum += Number(cqFull || 0);
    if (hasMcq) sum += Number(mcqFull || 0);
    if (hasPractical) sum += Number(practicalFull || 0);
    return sum;
  }, [hasCq, cqFull, hasMcq, mcqFull, hasPractical, practicalFull]);

  const hasComponents = hasCq || hasMcq || hasPractical;
  const isComponentSumValid = !hasComponents || componentSum === Number(totalMarks);

  const handleSaveFullMarks = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSubject) return;

    if (!totalMarks || totalMarks <= 0) {
      setActionMessage({
        text: pickLang('পূর্ণমান শূন্য বা খালি হতে পারবে না!', 'Total marks cannot be zero or empty!'),
        isError: true,
      });
      return;
    }

    if (passMarks < 0 || passMarks > totalMarks) {
      setActionMessage({
        text: pickLang(
          'পাস নম্বর অবশ্যই ০ থেকে মোট পূর্ণমানের মধ্যে হতে হবে!',
          'Pass marks must be between 0 and total marks!'
        ),
        isError: true,
      });
      return;
    }

    if (hasComponents && componentSum !== Number(totalMarks)) {
      setActionMessage({
        text: pickLang(
          `ত্রুটি: অংশভিত্তিক পূর্ণমানের যোগফল (${formatNumLoc(componentSum)}) মোট পূর্ণমান (${formatNumLoc(totalMarks)})-এর সমান নয়!`,
          `Error: Sum of component full marks (${componentSum}) does not match total marks (${totalMarks})!`
        ),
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

    setActionMessage({
      text: localizeServerMessage(res.message, language),
      isError: !res.success,
    });
  };

  const currentClassLabel = getClassNameLocalized(selectedClassId, language);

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
                {pickLang(
                  'বিষয়ভিত্তিক পূর্ণমান ও পাস নম্বর নির্ধারণ',
                  'Subject Full Marks & Pass Marks Settings'
                )}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang(
                  'শ্রেণি ও বিষয়ভিত্তিক মোট পূর্ণমান, পাস নম্বর এবং CQ, MCQ ও ব্যবহারিক নম্বর বণ্টন কনফিগার করুন',
                  'Configure total marks, pass marks, and CQ, MCQ, and Practical breakdowns per class & subject'
                )}
              </p>
            </div>
          </div>
        </div>

        {onNavigateToMarksEntry && currentSubject && (
          <button
            onClick={() => onNavigateToMarksEntry(selectedClassId, currentSubject.id)}
            className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <span>{pickLang('নম্বর এন্ট্রিতে যান', 'Go to Marks Entry')}</span>
            <ArrowRight className="w-4 h-4 text-amber-300" />
          </button>
        )}
      </div>

      {/* MAIN SETTINGS FORM & CLASS SUBJECT SUMMARY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
          <form onSubmit={handleSaveFullMarks} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-200">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('১. শ্রেণি নির্বাচন করুন *', '1. Select Class *')}
                </label>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getClassNameLocalized(c.id, language)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('২. বিষয় নির্বাচন করুন *', '2. Select Subject *')}
                </label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="w-full py-2 px-3 text-xs border-2 border-emerald-600 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-emerald-50 text-emerald-950"
                >
                  {classSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {pickLang(s.nameBangla, s.nameEnglish)} — {pickLang('কোড:', 'Code:')}{' '}
                      {localizeDigits(s.code, language)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {currentSubject ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">
                      {pickLang('মোট পূর্ণমান *', 'Total Full Marks *')}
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
                      {pickLang('এই বিষয়ের সর্বোচ্চ প্রাপ্তব্য নম্বর', 'Maximum obtainable marks')}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">
                      {pickLang('পাস নম্বর *', 'Pass Marks *')}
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
                      {pickLang(
                        'কৃতকার্য হতে ন্যূনতম নম্বর',
                        'Minimum marks required to pass'
                      )}
                    </span>
                  </div>
                </div>

                {/* Component Breakdown */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      {pickLang(
                        'অংশভিত্তিক পূর্ণমান বিভাজন:',
                        'Component Marks Breakdown:'
                      )}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {pickLang('বর্তমান যোগফল:', 'Current Sum:')}{' '}
                      <b>{formatNumLoc(componentSum)}</b> / <b>{formatNumLoc(totalMarks)}</b>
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
                        <span>{pickLang('সৃজনশীল / লিখিত', 'Creative / Written CQ')}</span>
                      </label>
                      {hasCq && (
                        <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-slate-100 text-slate-700">
                          {pickLang('CQ পূর্ণমান:', 'CQ Full:')} {formatNumLoc(cqFull)}
                        </span>
                      )}
                    </div>

                    {hasCq && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {pickLang('CQ পূর্ণমান:', 'CQ Full Marks:')}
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
                            {pickLang('CQ পাস নম্বর:', 'CQ Pass Marks:')}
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
                        <span>{pickLang('নৈর্ব্যক্তিক MCQ', 'Multiple Choice MCQ')}</span>
                      </label>
                      {hasMcq && (
                        <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-slate-100 text-slate-700">
                          {pickLang('MCQ পূর্ণমান:', 'MCQ Full:')} {formatNumLoc(mcqFull)}
                        </span>
                      )}
                    </div>

                    {hasMcq && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {pickLang('MCQ পূর্ণমান:', 'MCQ Full Marks:')}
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
                            {pickLang('MCQ পাস নম্বর:', 'MCQ Pass Marks:')}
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
                        <span>{pickLang('ব্যবহারিক', 'Practical / Lab')}</span>
                      </label>
                      {hasPractical && (
                        <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-slate-100 text-slate-700">
                          {pickLang('ব্যবহারিক পূর্ণমান:', 'Practical Full:')}{' '}
                          {formatNumLoc(practicalFull)}
                        </span>
                      )}
                    </div>

                    {hasPractical && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {pickLang('ব্যবহারিক পূর্ণমান:', 'Practical Full Marks:')}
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
                            {pickLang('ব্যবহারিক পাস নম্বর:', 'Practical Pass Marks:')}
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
                          {pickLang(
                            `✓ অংশভিত্তিক পূর্ণমানের যোগফল (${formatNumLoc(componentSum)}) মোট পূর্ণমান (${formatNumLoc(totalMarks)})-এর সাথে নিখুঁতভাবে মিলেছে।`,
                            `✓ Component sum (${componentSum}) matches Total Full Marks (${totalMarks}).`
                          )}
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4 text-rose-700 flex-shrink-0" />
                        <span>
                          {pickLang(
                            `সতর্কতা: অংশভিত্তিক পূর্ণমানের যোগফল (${formatNumLoc(componentSum)}) মোট পূর্ণমান (${formatNumLoc(totalMarks)})-এর সমান নয়!`,
                            `Warning: Component sum (${componentSum}) does not match Total Marks (${totalMarks})!`
                          )}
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
                    <span>{pickLang('পূর্ণমান সংরক্ষণ ও আপডেট করুন', 'Save & Update Full Marks')}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                {pickLang('এই শ্রেণিতে কোনো বিষয় পাওয়া যায়নি।', 'No subjects found in this class.')}
              </div>
            )}
          </form>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang(
                  `${currentClassLabel}-এর পূর্ণমান সামারি`,
                  `Full Marks Summary — ${currentClassLabel}`
                )}
              </h3>
              <p className="text-[11px] text-slate-500">
                {pickLang(
                  'সকল বিষয়ের নির্ধারিত পূর্ণমান ও পাস নম্বর',
                  'Configured full marks and pass marks for all subjects'
                )}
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
                    <span className="font-bold text-xs text-slate-900">
                      {pickLang(s.nameBangla, s.nameEnglish)}
                    </span>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded font-bold bg-emerald-100 text-emerald-900">
                      {pickLang('পূর্ণমান:', 'Full:')} {formatNumLoc(s.fullMarks)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {pickLang('কোড:', 'Code:')}{' '}
                    <b className="font-mono">{localizeDigits(s.code, language)}</b>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-600 font-mono mt-2 pt-2 border-t border-slate-100 flex-wrap">
                    <span>
                      {pickLang('পাস:', 'Pass:')} <b>{formatNumLoc(s.passMarks)}</b>
                    </span>
                    {s.hasCq && <span>CQ: {formatNumLoc(s.cqFull || 0)}</span>}
                    {s.hasMcq && <span>MCQ: {formatNumLoc(s.mcqFull || 0)}</span>}
                    {s.hasPractical && (
                      <span>
                        {pickLang('ব্যবহারিক:', 'Prac:')} {formatNumLoc(s.practicalFull || 0)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
            <div className="font-bold text-slate-800 flex items-center gap-1">
              <Info className="w-3.5 h-3.5 text-emerald-800" />
              <span>{pickLang('স্বয়ংক্রিয় প্রতিফলন:', 'Automatic Sync:')}</span>
            </div>
            <p>
              {pickLang(
                'এখানে সংরক্ষিত পূর্ণমান নম্বর এন্ট্রি, মার্কশীট এবং টেবুলেশন শীটে স্বয়ংক্রিয়ভাবে কার্যকর হবে।',
                'Full marks saved here automatically sync to Marks Entry, Marksheets, and Tabulation Sheets.'
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
