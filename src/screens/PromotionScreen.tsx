import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { getClassNameLocalized } from '../data/translations';
import {
  AlertCircle,
  RefreshCw,
  Eye,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface PromotionScreenProps {
  onBack?: () => void;
}

export const PromotionScreen: React.FC<PromotionScreenProps> = ({ onBack }) => {
  const {
    students,
    classes,
    promoteStudents,
    results,
    language,
    pickLang,
    formatNumLoc,
    t,
  } = useSchool();

  const [sourceClass, setSourceClass] = useState<string>('class_4');
  const [targetClass, setTargetClass] = useState<string>('class_5');
  const [promotionList, setPromotionList] = useState<
    Array<{
      studentId: string;
      nameBangla: string;
      nameEnglish: string;
      currentRoll: number;
      action: 'promote' | 'repeat' | 'transfer';
      newRoll: number;
      annualTotalMarks?: number;
      annualGpa?: number;
    }>
  >([]);

  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLoadStudents = () => {
    setErrorMessage(null);
    const list = students
      .filter((s) => s.classId === sourceClass && s.status === 'active')
      .map((student) => {
        const res = results.find((r) => r.studentId === student.id);
        return {
          studentId: student.id,
          nameBangla: student.nameBangla,
          nameEnglish: student.nameEnglish,
          currentRoll: student.rollNo,
          action: 'promote' as const,
          newRoll: student.rollNo,
          annualTotalMarks: res?.totalMarks,
          annualGpa: res?.gpa,
        };
      })
      .sort((a, b) => a.currentRoll - b.currentRoll);

    setPromotionList(list);
  };

  const handleSortByMerit = () => {
    const sorted = [...promotionList].sort((a, b) => {
      const marksA = a.annualTotalMarks || 0;
      const marksB = b.annualTotalMarks || 0;
      return marksB - marksA;
    });

    let currentRollCounter = 1;
    const withNewRolls = sorted.map((item) => {
      if (item.action === 'promote') {
        const itemWithRoll = { ...item, newRoll: currentRollCounter };
        currentRollCounter += 1;
        return itemWithRoll;
      }
      return item;
    });

    setPromotionList(withNewRolls);
  };

  const handleActionChange = (studentId: string, action: 'promote' | 'repeat' | 'transfer') => {
    setPromotionList((prev) =>
      prev.map((item) => (item.studentId === studentId ? { ...item, action } : item))
    );
  };

  const handleNewRollChange = (studentId: string, newRoll: number) => {
    setPromotionList((prev) =>
      prev.map((item) => (item.studentId === studentId ? { ...item, newRoll } : item))
    );
  };

  const handleApplyPromotion = () => {
    const promotedRolls = promotionList
      .filter((i) => i.action === 'promote')
      .map((i) => i.newRoll);
    const hasDuplicates = new Set(promotedRolls).size !== promotedRolls.length;

    if (hasDuplicates) {
      setShowConfirmModal(false);
      setErrorMessage(
        pickLang(
          'একই শ্রেণিতে একাধিক শিক্ষার্থীর জন্য একই রোল নম্বর বরাদ্দ করা যাবে না!',
          'Cannot assign duplicate roll numbers to multiple promoted students in the same class!'
        )
      );
      return;
    }

    promoteStudents(sourceClass, targetClass, promotionList);
    setShowConfirmModal(false);
    setErrorMessage(null);
    setSuccessMessage(
      pickLang(
        'বার্ষিক শ্রেণি প্রমোশন ও রোল নম্বর সফলভাবে কার্যকর করা হয়েছে!',
        'Annual class promotion and roll assignments applied successfully!'
      )
    );
    setTimeout(() => setSuccessMessage(null), 4000);
  };

  const sourceLabel = getClassNameLocalized(sourceClass, language);
  const targetLabel = getClassNameLocalized(targetClass, language);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SubPageBackButton onBack={onBack} />
          <div>
            <h1 className="text-lg font-bold text-slate-900">{t('promotionTitle')}</h1>
            <p className="text-xs text-slate-500">
              {pickLang(
                'বার্ষিক পরীক্ষার মেধার ভিত্তিতে নতুন রোল নম্বর বরাদ্দ এবং পরবর্তী শ্রেণিতে প্রমোশন',
                'Merit-based roll number generation and bulk class promotion workflow'
              )}
            </p>
          </div>
        </div>
      </div>

      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold rounded-lg flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-700" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-rose-700 hover:text-rose-900"
          >
            ✕
          </button>
        </div>
      )}

      {/* Class Selection & Controls */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {pickLang('বর্তমান শ্রেণি', 'Source Class')}
            </label>
            <select
              value={sourceClass}
              onChange={(e) => setSourceClass(e.target.value)}
              className="w-full p-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {getClassNameLocalized(c.id, language)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {pickLang('প্রমোশনের পরবর্তী শ্রেণি', 'Target Class')}
            </label>
            <select
              value={targetClass}
              onChange={(e) => setTargetClass(e.target.value)}
              className="w-full p-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {getClassNameLocalized(c.id, language)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleLoadStudents}
              className="flex-1 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition-colors shadow-sm"
            >
              {pickLang('শিক্ষার্থী তালিকা লোড করুন', 'Load Students')}
            </button>
            <button
              onClick={handleSortByMerit}
              disabled={promotionList.length === 0}
              className="py-2 px-3 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-sm"
              title={pickLang('মেধা তালিকার ভিত্তিতে রোল সাজান', 'Assign roll numbers by merit')}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {pickLang('মেধানুযায়ী রোল', 'Sort by Merit')}
            </button>
          </div>
        </div>
      </div>

      {/* Promotion List Table */}
      {promotionList.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-3 bg-slate-50 border-b flex items-center justify-between text-xs flex-wrap gap-2">
            <span className="font-bold text-slate-800">
              {pickLang(
                `প্রমোশন প্রত্যাশী শিক্ষার্থীর সংখ্যা: ${formatNumLoc(promotionList.length)} জন`,
                `Promotion Candidates: ${formatNumLoc(promotionList.length)} students`
              )}
            </span>
            <button
              onClick={() => setShowConfirmModal(true)}
              className="px-4 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold shadow-sm flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" />
              {pickLang('প্রমোশন প্রিভিউ ও নিশ্চিতকরণ', 'Preview & Confirm Promotion')}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                <tr>
                  <th className="p-3 w-20 text-center">
                    {pickLang('বর্তমান রোল', 'Current Roll')}
                  </th>
                  <th className="p-3">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                  <th className="p-3 text-center">
                    {pickLang('বার্ষিক মোট নম্বর', 'Annual Total')}
                  </th>
                  <th className="p-3 text-center">{pickLang('বার্ষিক জিপিএ', 'Annual GPA')}</th>
                  <th className="p-3 text-center w-48">
                    {pickLang('প্রমোশন সিদ্ধান্ত', 'Promotion Decision')}
                  </th>
                  <th className="p-3 text-center w-28">
                    {pickLang('প্রস্তাবিত নতুন রোল', 'Proposed Roll')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {promotionList.map((item) => (
                  <tr key={item.studentId} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 text-center font-mono font-bold text-slate-800">
                      {formatNumLoc(item.currentRoll)}
                    </td>
                    <td className="p-3 font-semibold text-slate-900">
                      {pickLang(item.nameBangla, item.nameEnglish)}
                    </td>
                    <td className="p-3 text-center font-mono font-bold text-slate-700">
                      {item.annualTotalMarks !== undefined
                        ? formatNumLoc(item.annualTotalMarks)
                        : '—'}
                    </td>
                    <td className="p-3 text-center font-mono font-black text-emerald-800">
                      {item.annualGpa !== undefined ? formatNumLoc(item.annualGpa, 2) : '—'}
                    </td>
                    <td className="p-3 text-center">
                      <select
                        value={item.action}
                        onChange={(e) => handleActionChange(item.studentId, e.target.value as any)}
                        className="p-1.5 border border-slate-300 rounded font-semibold text-xs focus:ring-1 focus:ring-emerald-600"
                      >
                        <option value="promote">
                          {pickLang('পরবর্তী ক্লাসে প্রমোশন', 'Promote to Next Class')}
                        </option>
                        <option value="repeat">
                          {pickLang('একই ক্লাসে পুনরধ্যয়ন', 'Repeat Same Class')}
                        </option>
                        <option value="transfer">
                          {pickLang('ছাড়পত্র / টিসি', 'Transfer / TC')}
                        </option>
                      </select>
                    </td>
                    <td className="p-3 text-center">
                      <input
                        type="number"
                        min="1"
                        value={item.newRoll}
                        onChange={(e) => handleNewRollChange(item.studentId, Number(e.target.value))}
                        disabled={item.action === 'transfer'}
                        className="w-16 p-1 text-center font-mono font-bold border border-slate-300 rounded text-xs focus:ring-1 focus:ring-emerald-600 disabled:bg-slate-100"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 text-xs">
            <div className="flex items-center gap-2 mb-3 text-emerald-900">
              <ShieldCheck className="w-5 h-5 text-emerald-700" />
              <h3 className="text-sm font-bold">
                {pickLang('চূড়ান্ত প্রমোশন নিশ্চিতকরণ', 'Confirm Annual Promotion')}
              </h3>
            </div>
            <p className="text-slate-600 mb-3">
              {pickLang(
                `আপনি কি নিশ্চিত যে ${sourceLabel} হতে ${targetLabel} শ্রেণিতে ${formatNumLoc(
                  promotionList.filter((i) => i.action === 'promote').length
                )} জন শিক্ষার্থীর প্রমোশন এবং নতুন রোল নম্বর কার্যকর করতে চান?`,
                `Are you sure you want to promote ${formatNumLoc(
                  promotionList.filter((i) => i.action === 'promote').length
                )} students from ${sourceLabel} to ${targetLabel} and apply their new roll numbers?`
              )}
            </p>
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-[11px] mb-4">
              {pickLang(
                'পূর্বের শিক্ষাবর্ষের সকল রোল ও ক্লাস হিস্ট্রি অপরিবর্তিত রেখে সংরক্ষিত থাকবে।',
                'Previous academic year roll numbers and class histories will remain preserved.'
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-600"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                onClick={handleApplyPromotion}
                className="px-4 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold shadow-sm"
              >
                {pickLang('হ্যাঁ, প্রমোশন কার্যকর করুন', 'Yes, Apply Promotion')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
