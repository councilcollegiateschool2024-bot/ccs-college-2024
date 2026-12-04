import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import { StudentResult, Student } from '../types';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  localizeServerMessage,
} from '../data/translations';
import { localizeDigits } from '../utils/dateUtils';
import { PrintableMarksheet } from '../components/PrintableMarksheet';
import { OfficialLogo } from '../components/OfficialLogo';
import { SchoolHeader } from '../components/SchoolHeader';
import { ExamMarksUploadTab } from '../components/academics/ExamMarksUploadTab';
import { AdmitCardGenerator } from '../components/academics/AdmitCardGenerator';
import { UserAvatar } from '../components/common/UserAvatar';
import {
  Award,
  Search,
  Printer,
  Edit3,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

export type ExaminationTab =
  | 'merit'
  | 'entry'
  | 'admit_card'
  | 'rules';

interface ExaminationsScreenProps {
  initialTab?: ExaminationTab;
  onBack?: () => void;
}

export const ExaminationsScreen: React.FC<ExaminationsScreenProps> = ({ initialTab, onBack }) => {
  const {
    schoolInfo,
    exams,
    classes,
    subjects,
    getSubjectsForClassAndExam,
    students,
    results,
    language,
    currentRole,
    t,
    pickLang,
    formatNumLoc,
    tabulationSettings,
    updateTabulationPrivacy,
    assignMeritRollsForClass,
    getScreenState,
    setScreenState,
  } = useSchool();

  const savedExamState = getScreenState('examinations_screen', {
    selectedExamId: 'exam-2026-term1',
    selectedClassId: 'class_5',
    activeTab: 'merit' as ExaminationTab,
    searchQuery: '',
  });

  const normalizeExamTab = (tab?: string): ExaminationTab => {
    if (tab === 'entry' || tab === 'admit_card' || tab === 'rules' || tab === 'merit') {
      return tab;
    }
    return 'merit';
  };

  const [selectedExamId, setSelectedExamId] = useState<string>(savedExamState.selectedExamId);
  const [selectedClassId, setSelectedClassId] = useState<string>(savedExamState.selectedClassId);
  const [activeTab, setActiveTab] = useState<ExaminationTab>(
    normalizeExamTab(initialTab || savedExamState.activeTab)
  );
  const [showMeritRollConfirm, setShowMeritRollConfirm] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ text: string; isError?: boolean } | null>(
    null
  );

  useEffect(() => {
    if (initialTab) setActiveTab(normalizeExamTab(initialTab));
  }, [initialTab]);
  const [navSubjectId] = useState<string>('');

  const [searchQuery, setSearchQuery] = useState<string>(savedExamState.searchQuery);

  useEffect(() => {
    setScreenState('examinations_screen', {
      selectedExamId,
      selectedClassId,
      activeTab,
      searchQuery,
    });
  }, [selectedExamId, selectedClassId, activeTab, searchQuery, setScreenState]);

  const [viewingMarksheet, setViewingMarksheet] = useState<{
    result: StudentResult;
    student?: Student;
  } | null>(null);

  const currentExam = exams.find((e) => e.id === selectedExamId) || exams[0];
  const classSubjects = useMemo(
    () => getSubjectsForClassAndExam(selectedClassId, selectedExamId, false),
    [getSubjectsForClassAndExam, selectedClassId, selectedExamId]
  );

  // Merge active subjects with any legacy/deactivated subjects recorded in the viewed result
  const marksheetSubjects = useMemo(() => {
    if (!viewingMarksheet) return classSubjects;
    const resultKeys = Object.keys(viewingMarksheet.result.subjectMarks || {});
    const merged = [...classSubjects];
    resultKeys.forEach((subId) => {
      if (!merged.some((s) => s.id === subId)) {
        const known = subjects.find((s) => s.id === subId);
        if (known) {
          merged.push(known);
        } else {
          const m = viewingMarksheet.result.subjectMarks[subId];
          merged.push({
            id: subId,
            classId: viewingMarksheet.result.classId,
            nameBangla: subId,
            nameEnglish: subId,
            code: '---',
            fullMarks: m?.fullMarks ?? 100,
            passMarks: 33,
            hasCq: m?.cq !== undefined,
            hasMcq: m?.mcq !== undefined,
            hasPractical: m?.practical !== undefined,
          });
        }
      }
    });
    return merged;
  }, [classSubjects, viewingMarksheet, subjects]);

  const classStudents = students
    .filter((s) => s.classId === selectedClassId && s.status === 'active')
    .sort((a, b) => a.rollNo - b.rollNo);

  const examResults = results.filter(
    (r) => r.examId === selectedExamId && r.classId === selectedClassId
  );

  const filteredResults = examResults.filter(
    (r) =>
      r.studentNameBangla.includes(searchQuery) ||
      r.studentNameEnglish.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(r.rollNo).includes(searchQuery)
  );

  const handleConfirmMeritRollAssign = () => {
    const res = assignMeritRollsForClass(
      selectedExamId,
      selectedClassId,
      currentExam?.session || '2026'
    );
    setShowMeritRollConfirm(false);
    setActionNotice({
      text: localizeServerMessage(res.message, language),
      isError: !res.success,
    });
    setTimeout(() => setActionNotice(null), 5000);
  };

  const currentExamName = currentExam
    ? pickLang(currentExam.nameBangla, currentExam.nameEnglish)
    : '';
  const currentClassLabel = getClassNameLocalized(selectedClassId, language);
  const schoolDisplayName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);
  const schoolDisplayAddress = pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish);
  const headteacherDisplayName = pickLang(
    schoolInfo.headteacherNameBangla,
    schoolInfo.headteacherNameEnglish
  );

  const formatMerit = (pos?: number) => {
    if (!pos) return '—';
    if (language === 'bn') return `${formatNumLoc(pos)}ম`;
    const mod100 = pos % 100;
    let suffix = 'th';
    if (mod100 < 11 || mod100 > 13) {
      if (pos % 10 === 1) suffix = 'st';
      else if (pos % 10 === 2) suffix = 'nd';
      else if (pos % 10 === 3) suffix = 'rd';
    }
    return `${pos}${suffix}`;
  };

  const passedCount = examResults.filter((r) => r.passStatus).length;
  const failedCount = examResults.filter((r) => !r.passStatus).length;
  const passRate = classStudents.length > 0 ? (passedCount / classStudents.length) * 100 : 0;
  const gpa5Count = examResults.filter((r) => r.gpa >= 5.0 && r.passStatus).length;
  const highestMarks = examResults.reduce((max, r) => (r.totalMarks > max ? r.totalMarks : max), 0);

  return (
    <div className="space-y-5">
      {/* Action Notice Banner */}
      {actionNotice && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 no-print ${
            actionNotice.isError
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionNotice.isError ? (
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            )}
            <span>{actionNotice.text}</span>
          </div>
          <button onClick={() => setActionNotice(null)} className="text-xs opacity-70 hover:opacity-100">
            ✕
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SubPageBackButton onBack={onBack} />
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {activeTab === 'admit_card'
                ? pickLang('প্রবেশপত্র (Admit Card)', 'Admit Card Generator')
                : activeTab === 'entry'
                ? pickLang('নম্বর এন্ট্রি ও আপলোড', 'Exam Marks Entry')
                : t('examTitle')}
            </h1>
            <p className="text-xs text-slate-500">
              {pickLang(
                'এনসিটিবি গ্রেডিং নীতি অনুযায়ী জিপিএ ও মেধাতালিকা নির্ধারণ',
                'NCTB grading scale, automated marksheet generation, and class tabulation'
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {(() => {
            const currentSetting = tabulationSettings[`${selectedExamId}_${selectedClassId}`];
            const isPub = currentSetting?.isPublishedToPublic ?? false;
            return (
              <button
                onClick={() =>
                  updateTabulationPrivacy(selectedExamId, selectedClassId, {
                    isPublishedToPublic: !isPub,
                  })
                }
                className={`px-3 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 border transition no-print ${
                  isPub
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-amber-50 border-amber-300 text-amber-800'
                }`}
                title={pickLang(
                  'ফলাফল সর্বজনীন প্রকাশনা বা গোপনীয়তা টগল করুন',
                  'Toggle public or private result visibility'
                )}
              >
                <span>
                  {isPub
                    ? pickLang('প্রকাশিত ✓', 'Published ✓')
                    : pickLang('গোপন / খসড়া', 'Private / Draft')}
                </span>
              </button>
            );
          })()}

          {(currentRole === 'headteacher' || currentRole === 'admin') && (
            <button
              onClick={() => setShowMeritRollConfirm(true)}
              className="px-3 py-2 bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-sm no-print"
              title={pickLang(
                'মেধা স্থান অনুযায়ী স্বয়ংক্রিয় রোল নির্ধারণ',
                'Auto-assign roll numbers by merit position'
              )}
            >
              <Award className="w-4 h-4 text-amber-300" />
              <span>{pickLang('মেধানুসারে রোল নির্ধারণ', 'Assign Merit Rolls')}</span>
            </button>
          )}

          <button
            onClick={() => window.print()}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 border border-slate-300 no-print"
          >
            <Printer className="w-4 h-4 text-emerald-800" />
            <span>{pickLang('টেবুলেশন শীট প্রিন্ট', 'Print Tabulation Sheet')}</span>
          </button>
        </div>
      </div>

      {/* Selectors Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-sm no-print">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {t('selectExam')}
          </label>
          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-bold"
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {pickLang(ex.nameBangla, ex.nameEnglish)} ({localizeDigits(ex.session, language)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {t('selectClass')}
          </label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-bold"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {getClassNameLocalized(c.id, language)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Printable Class Tabulation Sheet */}
      <div className="hidden print:block font-['Hind_Siliguri',sans-serif] p-6 text-slate-900 bg-white">
        <div className="text-center border-b-2 border-emerald-900 pb-3 mb-4">
          <div className="flex items-center justify-center gap-3">
            <OfficialLogo size={48} />
            <div>
              <h1 className="text-xl font-black text-emerald-950 font-serif">{schoolDisplayName}</h1>
              <p className="text-xs text-slate-600">
                {schoolDisplayAddress} • {pickLang('প্রধান শিক্ষক:', 'Headteacher:')}{' '}
                {headteacherDisplayName}
              </p>
            </div>
          </div>
          <div className="text-sm font-bold text-slate-800 mt-2 uppercase tracking-wider">
            {pickLang('শ্রেণিভিত্তিক ফলাফল টেবুলেশন শীট', 'Class Tabulation Sheet')} —{' '}
            {currentExamName} ({localizeDigits(currentExam?.session || '2026', language)})
          </div>
          <div className="text-xs font-semibold text-emerald-900 mt-0.5">
            {pickLang('শ্রেণি:', 'Class:')} {currentClassLabel} •{' '}
            {pickLang('শাখা:', 'Section:')} {getSectionNameLocalized('A', language)}
          </div>
        </div>

        <table className="w-full text-[10px] border-collapse border border-slate-400">
          <thead>
            <tr className="bg-slate-100 text-slate-800 font-bold text-center">
              <th className="border border-slate-400 p-1 w-10">{pickLang('রোল', 'Roll')}</th>
              <th className="border border-slate-400 p-1 text-left w-36">
                {pickLang('শিক্ষার্থীর নাম', 'Student Name')}
              </th>
              {classSubjects.map((sub) => (
                <th key={sub.id} className="border border-slate-400 p-1">
                  <div>{pickLang(sub.nameBangla, sub.nameEnglish)}</div>
                  <span className="text-[8px] text-slate-500 font-normal">
                    ({formatNumLoc(sub.fullMarks)})
                  </span>
                </th>
              ))}
              <th className="border border-slate-400 p-1 font-bold">{pickLang('মোট', 'Total')}</th>
              <th className="border border-slate-400 p-1 font-bold">GPA</th>
              <th className="border border-slate-400 p-1 font-bold">
                {pickLang('গ্রেড', 'Grade')}
              </th>
              <th className="border border-slate-400 p-1 font-bold">
                {pickLang('মেধাক্রম', 'Merit')}
              </th>
              <th className="border border-slate-400 p-1 font-bold">
                {pickLang('ফলাফল', 'Result')}
              </th>
            </tr>
          </thead>
          <tbody>
            {classStudents.map((student) => {
              const res = examResults.find((r) => r.studentId === student.id);
              return (
                <tr key={student.id} className="text-center">
                  <td className="border border-slate-400 p-1 font-bold font-mono">
                    {formatNumLoc(student.rollNo)}
                  </td>
                  <td className="border border-slate-400 p-1 text-left font-semibold">
                    {pickLang(student.nameBangla, student.nameEnglish)}
                  </td>
                  {classSubjects.map((sub) => {
                    const sm = res?.subjectMarks?.[sub.id];
                    return (
                      <td key={sub.id} className="border border-slate-400 p-1 font-mono">
                        {sm ? (
                          <div>
                            <span className="font-bold">{formatNumLoc(sm.total)}</span>
                            <span className="text-[8px] text-slate-500 block">({sm.grade})</span>
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                    );
                  })}
                  <td className="border border-slate-400 p-1 font-bold font-mono">
                    {res ? formatNumLoc(res.totalMarks) : '-'}
                  </td>
                  <td className="border border-slate-400 p-1 font-bold font-mono text-emerald-950">
                    {res ? formatNumLoc(res.gpa, 2) : '-'}
                  </td>
                  <td className="border border-slate-400 p-1 font-bold">{res ? res.grade : '-'}</td>
                  <td className="border border-slate-400 p-1 font-mono">
                    {res?.meritPosition ? formatMerit(res.meritPosition) : '-'}
                  </td>
                  <td className="border border-slate-400 p-1 font-bold">
                    {res ? (
                      res.passStatus ? (
                        <span className="text-emerald-900">{pickLang('উত্তীর্ণ', 'Pass')}</span>
                      ) : (
                        <span className="text-rose-700">{pickLang('অনুত্তীর্ণ', 'Fail')}</span>
                      )
                    ) : (
                      '-'
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-8 flex justify-between items-end pt-6 text-xs text-slate-700">
          <div className="text-center">
            <div className="border-t border-slate-600 w-36 pt-1 font-semibold">
              {pickLang('শ্রেণি শিক্ষক', 'Class Teacher')}
            </div>
          </div>
          <div className="text-center">
            <div className="border-t border-slate-600 w-36 pt-1 font-semibold">
              {pickLang('পরীক্ষা নিয়ন্ত্রক', 'Exam Controller')}
            </div>
          </div>
          <div className="text-center">
            <div className="font-serif font-bold text-slate-900">{headteacherDisplayName}</div>
            <div className="border-t border-slate-600 w-44 pt-1 font-semibold">
              {pickLang('প্রধান শিক্ষক', 'Headteacher')}
            </div>
          </div>
        </div>
      </div>

      {/* Class Statistics KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 no-print">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-semibold text-slate-500">
            {pickLang('মোট পরীক্ষার্থী', 'Total Candidates')}
          </span>
          <div className="text-2xl font-black text-slate-900 font-mono mt-0.5">
            {formatNumLoc(classStudents.length)} {pickLang('জন', 'students')}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {pickLang('শ্রেণির নিবন্ধিত শিক্ষার্থী', 'Registered students in class')}
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-emerald-200 shadow-sm bg-gradient-to-br from-emerald-50/50 to-white">
          <span className="text-[11px] font-semibold text-emerald-900">
            {pickLang('কৃতকার্য ও পাসের হার', 'Passed & Pass Rate')}
          </span>
          <div className="text-2xl font-black text-emerald-900 font-mono mt-0.5">
            {formatNumLoc(passedCount)} ({formatNumLoc(passRate, 1)}%)
          </div>
          <div className="text-[10px] text-emerald-700 mt-0.5">
            {pickLang('অনুত্তীর্ণ:', 'Failed:')} {formatNumLoc(failedCount)}{' '}
            {pickLang('জন', 'students')}
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-sm bg-gradient-to-br from-amber-50/50 to-white">
          <span className="text-[11px] font-semibold text-amber-900">
            {pickLang('জিপিএ ৫.০০ অর্জনকারী', 'GPA 5.00 Achievers')}
          </span>
          <div className="text-2xl font-black text-amber-900 font-mono mt-0.5">
            {formatNumLoc(gpa5Count)} {pickLang('জন', 'students')}
          </div>
          <div className="text-[10px] text-amber-700 mt-0.5">
            {pickLang('A+ প্রাপ্ত কৃতি শিক্ষার্থী', 'Meritorious A+ students')}
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-blue-200 shadow-sm bg-gradient-to-br from-blue-50/50 to-white">
          <span className="text-[11px] font-semibold text-blue-900">
            {pickLang('সর্বোচ্চ প্রাপ্ত নম্বর', 'Highest Score')}
          </span>
          <div className="text-2xl font-black text-blue-900 font-mono mt-0.5">
            {formatNumLoc(highestMarks)}
          </div>
          <div className="text-[10px] text-blue-700 mt-0.5">
            {pickLang('শ্রেণির সর্বোচ্চ সংগ্রহ', 'Top score in class')}
          </div>
        </div>
      </div>

      {/* Single-Box Vertical Menu */}
      <div className="no-print">
        <VerticalMenuBox
          title={pickLang('পরীক্ষা ও ফলাফল মেনু', 'Examinations & Marks Menu')}
          activeId={activeTab}
          items={[
            {
              id: 'merit',
              label: t('tabulationSheet'),
              subtitle: pickLang('মেধা তালিকা, জিপিএ ও পূর্ণাঙ্গ ফলাফল বিবরণী', 'Merit list, GPA & full result statement'),
              meta: formatNumLoc(filteredResults.length),
              icon: Award,
              onClick: () => setActiveTab('merit'),
            },
            {
              id: 'entry',
              label: pickLang('পরীক্ষার নম্বর এন্ট্রি', 'Marks Entry'),
              subtitle: pickLang('বিষয়ভিত্তিক নম্বর এন্ট্রি ও আপডেট', 'Subject-wise marks entry and update'),
              icon: Edit3,
              onClick: () => setActiveTab('entry'),
            },
            {
              id: 'admit_card',
              label: pickLang('স্বয়ংক্রিয় প্রবেশপত্র', 'Admit Card Generator'),
              subtitle: pickLang('টার্মিনাল পরীক্ষার রঙিন প্রবেশপত্র তৈরি ও প্রিন্ট', 'Generate and print exam admit cards'),
              icon: FileText,
              onClick: () => setActiveTab('admit_card'),
            },
          ]}
        />
      </div>

      {/* Tab 1: Merit List & Results */}
      {activeTab === 'merit' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden p-4 sm:p-5">
          <div className="hidden print:block mb-4">
            <SchoolHeader
              variant="document"
              title={pickLang(
                'পরীক্ষার মেধা তালিকা ও ফলাফল বিবরণী',
                'Examination Merit List & Result Statement'
              )}
              subtitle={`${pickLang('পরীক্ষা:', 'Exam:')} ${currentExamName} • ${pickLang(
                'শ্রেণি:',
                'Class:'
              )} ${currentClassLabel} • ${pickLang('সেশন:', 'Session:')} ${localizeDigits(
                currentExam?.session || '2026',
                language
              )}`}
            />
          </div>
          <div className="p-3 bg-slate-50 border-b flex items-center justify-between gap-3 flex-wrap">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder={pickLang(
                  'রোল বা নাম দিয়ে ফলাফল খুঁজুন...',
                  'Search result by roll or name...'
                )}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium">
              {pickLang('সর্বোচ্চ জিপিএ:', 'Maximum GPA:')}{' '}
              <b className="text-emerald-800 font-mono">{formatNumLoc(5, 2)}</b>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                <tr>
                  <th className="p-3 w-16 text-center">{t('meritPosition')}</th>
                  <th className="p-3 w-14 text-center">{t('rollNo')}</th>
                  <th className="p-3">{t('studentName')}</th>
                  <th className="p-3 text-center">{t('totalMarks')}</th>
                  <th className="p-3 text-center">{t('gpa')}</th>
                  <th className="p-3 text-center">{t('grade')}</th>
                  <th className="p-3 text-center">{t('passFail')}</th>
                  <th className="p-3 text-right no-print">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredResults.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      {pickLang(
                        'এই পরীক্ষা ও শ্রেণির কোনো ফলাফল এখনও সংরক্ষিত হয়নি। অনুগ্রহ করে "পরীক্ষার নম্বর এন্ট্রি" ট্যাবে গিয়ে নম্বর সংরক্ষণ করুন।',
                        'No results saved yet for this exam and class. Please enter and save marks in the Marks Entry tab.'
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredResults.map((res) => {
                    const student = students.find((s) => s.id === res.studentId);
                    const studentDisplayName = pickLang(
                      res.studentNameBangla,
                      res.studentNameEnglish
                    );
                    return (
                      <tr key={res.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3 text-center">
                          {res.meritPosition ? (
                            <span className="inline-block px-2 py-0.5 rounded-full font-bold text-xs bg-amber-100 text-amber-900 border border-amber-300">
                              {formatMerit(res.meritPosition)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-slate-800">
                          {formatNumLoc(res.rollNo)}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              type="student"
                              id={res.studentId}
                              name={studentDisplayName}
                              size="sm"
                            />
                            <div>
                              <div className="font-bold text-slate-900">{studentDisplayName}</div>
                              <div className="text-[11px] text-slate-500">
                                {getClassNameLocalized(res.classId, language)} •{' '}
                                {getSectionNameLocalized(res.section, language)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-slate-900">
                          {formatNumLoc(res.totalMarks)}
                        </td>
                        <td className="p-3 text-center font-mono font-black text-emerald-800 text-sm">
                          {formatNumLoc(res.gpa, 2)}
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`font-black text-xs px-2 py-0.5 rounded ${
                              res.grade === 'F'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {res.grade}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              res.passStatus
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {res.passStatus
                              ? pickLang('উত্তীর্ণ', 'Passed')
                              : pickLang('অনুত্তীর্ণ', 'Failed')}
                          </span>
                        </td>
                        <td className="p-3 text-right no-print">
                          <button
                            onClick={() =>
                              setViewingMarksheet({
                                result: res,
                                student,
                              })
                            }
                            className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1 shadow-sm transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            {t('viewMarksheetBtn')}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Marks Entry & Upload System */}
      {activeTab === 'entry' && (
        <ExamMarksUploadTab
          initialClassId={selectedClassId}
          initialSubjectId={navSubjectId}
        />
      )}

      {/* Tab 3: Automated Admit Card Maker */}
      {activeTab === 'admit_card' && <AdmitCardGenerator />}

      {/* Merit Roll Assignment Confirmation Modal */}
      {showMeritRollConfirm && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-indigo-900">
              <ShieldCheck className="w-5 h-5 text-indigo-700" />
              <h3 className="text-sm font-bold">
                {pickLang('মেধানুসারে রোল পুনর্বিন্যাস নিশ্চিতকরণ', 'Confirm Merit Roll Assignment')}
              </h3>
            </div>
            <p className="text-slate-600">
              {pickLang(
                `আপনি কি "${currentExamName}" পরীক্ষার ফলাফলের মেধানুযায়ী ${currentClassLabel}-এর শিক্ষার্থীদের রোল নম্বর পুনর্বিন্যাস করতে চান?`,
                `Do you want to reassign roll numbers for ${currentClassLabel} based on merit positions in "${currentExamName}"?`
              )}
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => setShowMeritRollConfirm(false)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 font-semibold"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                onClick={handleConfirmMeritRollAssign}
                className="px-4 py-1.5 bg-indigo-700 hover:bg-indigo-800 text-white rounded-lg font-bold"
              >
                {pickLang('হ্যাঁ, রোল নির্ধারণ করুন', 'Yes, Assign Rolls')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Marksheet Full Modal */}
      {viewingMarksheet && (
        <PrintableMarksheet
          result={viewingMarksheet.result}
          student={viewingMarksheet.student}
          subjects={marksheetSubjects}
          examName={currentExamName}
          onClose={() => setViewingMarksheet(null)}
        />
      )}
    </div>
  );
};
