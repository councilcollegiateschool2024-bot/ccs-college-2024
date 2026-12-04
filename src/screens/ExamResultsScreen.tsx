import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import { getClassNameLocalized } from '../data/translations';
import { ExaminationsScreen } from './ExaminationsScreen';
import { CertificatesScreen } from './CertificatesScreen';
import { PromotionScreen } from './PromotionScreen';
import { ExamRoutineManagementWorkspace } from '../components/routines/ExamRoutineManagementWorkspace';
import {
  Award,
  FileSpreadsheet,
  FileText,
  ArrowUpRight,
  Printer,
  Clock,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface ExamResultsScreenProps {
  initialTab?: 'exams_marks' | 'exam_routine' | 'tabulation_sheet' | 'certificates' | 'promotion';
  onBack?: () => void;
}

export const ExamResultsScreen: React.FC<ExamResultsScreenProps> = ({
  initialTab,
  onBack,
}) => {
  const {
    exams,
    classes,
    getSubjectsForClassAndExam,
    students,
    results,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<
    'exams_marks' | 'exam_routine' | 'tabulation_sheet' | 'certificates' | 'promotion'
  >(initialTab || 'exams_marks');

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const [tabClassId, setTabClassId] = useState<string>('class_5');
  const [tabExamId, setTabExamId] = useState<string>('exam-2026-term1');

  const classStudents = students
    .filter((s) => s.classId === tabClassId && s.status === 'active')
    .sort((a, b) => a.rollNo - b.rollNo);
  const classSubjects = getSubjectsForClassAndExam(tabClassId, tabExamId, false);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-purple-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <SubPageBackButton onBack={onBack} tone="dark" />
          <div className="p-3 bg-purple-600/30 border border-purple-500/40 rounded-xl text-purple-300">
            <Award className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                {pickLang('মডিউল ০৪', 'Module 04')}
              </span>
              <span className="text-xs text-purple-200 font-bold">
                {pickLang('পরীক্ষা ও সনদপত্র', 'Exams & Certification')}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              {pickLang(
                'পরীক্ষা, ফলাফল ও প্রত্যয়নপত্র ব্যবস্থাপনা',
                'Examinations, Results & Certification'
              )}
            </h1>
            <p className="text-xs text-purple-200 mt-0.5">
              {pickLang(
                'পরীক্ষা পরিচালনা, নম্বর এন্ট্রি ও মার্কশিট, শ্রেণি ট্যাবুলেশন শিট, প্রত্যয়নপত্র এবং রোল প্রমোশন',
                'Exam management, marks entry, marksheets, class tabulation sheets, certificates, and student promotion'
              )}
            </p>
          </div>
        </div>

      </div>

      {/* Single-Box Vertical Menu */}
      <VerticalMenuBox
        title={pickLang('পরীক্ষা ও ফলাফল মেনু', 'Exam & Results Menu')}
        activeId={activeTab}
        items={[
          {
            id: 'exams_marks',
            label: pickLang('নম্বর এন্ট্রি, মার্কশিট ও ফলাফল', 'Marks Entry, Marksheets & Results'),
            subtitle: pickLang('নম্বর এন্ট্রি, মার্কশিট ও স্বয়ংক্রিয় প্রবেশপত্র', 'Marks entry, marksheets & admit card generator'),
            icon: Award,
            onClick: () => setActiveTab('exams_marks'),
          },
          {
            id: 'exam_routine',
            label: pickLang('পরীক্ষার রুটিন ও সময়সূচি', 'Exam Routine & Schedules'),
            subtitle: pickLang('সকল শ্রেণির পরীক্ষার রুটিন তৈরি ও প্রিন্ট', 'Create, manage and print official exam schedules'),
            icon: Clock,
            onClick: () => setActiveTab('exam_routine'),
          },
          {
            id: 'tabulation_sheet',
            label: pickLang('শ্রেণিভিত্তিক ট্যাবুলেশন শিট', 'Class Tabulation Grid'),
            subtitle: pickLang('শ্রেণি ও পরীক্ষা অনুযায়ী পূর্ণাঙ্গ ট্যাবুলেশন শিট', 'Full class tabulation grid and print'),
            icon: FileSpreadsheet,
            onClick: () => setActiveTab('tabulation_sheet'),
          },
          {
            id: 'certificates',
            label: pickLang('প্রত্যয়নপত্র ও প্রশংসা সনদ', 'Certificates & Testimonials'),
            subtitle: pickLang('এ৪ ল্যান্ডস্কেপ প্রত্যয়নপত্র ও প্রশংসাপত্র', 'A4 Landscape certificates & testimonials'),
            icon: FileText,
            onClick: () => setActiveTab('certificates'),
          },
          {
            id: 'promotion',
            label: pickLang('রোল নির্ধারণ ও শ্রেণি প্রমোশন', 'Merit Rolls & Class Promotion'),
            subtitle: pickLang('মেধাক্রম অনুযায়ী পরবর্তী শ্রেণিতে উত্তীর্ণ', 'Merit-based roll assignment and class promotion'),
            icon: ArrowUpRight,
            onClick: () => setActiveTab('promotion'),
          },
        ]}
      />

      {/* TAB 1: Examinations, Marks & Admit Card */}
      {activeTab === 'exams_marks' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <ExaminationsScreen />
        </div>
      )}

      {/* TAB 1B: Exam Routine & Schedules */}
      {activeTab === 'exam_routine' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <ExamRoutineManagementWorkspace />
        </div>
      )}

      {/* TAB 2: Class-wide Tabulation Sheet */}
      {activeTab === 'tabulation_sheet' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-purple-700" />
                {pickLang('পূর্ণাঙ্গ শ্রেণি ট্যাবুলেশন শিট', 'Full Class Tabulation Sheet')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {pickLang(
                  'সকল বিষয়ের নম্বর, প্রাপ্ত গ্রেড, মোট নম্বর ও চূড়ান্ত জিপিএ সমন্বিত গ্রেড বুক',
                  'Consolidated grade book showing subject marks, grades, totals, and final GPA'
                )}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={tabExamId}
                onChange={(e) => setTabExamId(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {pickLang(ex.nameBangla, ex.nameEnglish)}
                  </option>
                ))}
              </select>

              <select
                value={tabClassId}
                onChange={(e) => setTabClassId(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {getClassNameLocalized(cls.id, language)}
                  </option>
                ))}
              </select>

              <button
                onClick={() => window.print()}
                className="px-3 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Printer className="w-3.5 h-3.5" />
                {pickLang('প্রিন্ট শিট', 'Print Sheet')}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 uppercase font-bold border-b border-slate-200 text-[10px]">
                <tr>
                  <th className="px-3 py-2 text-center">{pickLang('রোল', 'Roll')}</th>
                  <th className="px-3 py-2">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                  {classSubjects.map((sub) => (
                    <th key={sub.id} className="px-2 py-2 text-center whitespace-nowrap">
                      <div>{pickLang(sub.nameBangla, sub.nameEnglish)}</div>
                      <div className="text-[9px] text-slate-400 font-mono">
                        ({formatNumLoc(sub.fullMarks)})
                      </div>
                    </th>
                  ))}
                  <th className="px-3 py-2 text-center">{pickLang('মোট নম্বর', 'Total')}</th>
                  <th className="px-3 py-2 text-center">GPA</th>
                  <th className="px-3 py-2 text-center">{pickLang('গ্রেড', 'Grade')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStudents.length === 0 ? (
                  <tr>
                    <td colSpan={classSubjects.length + 5} className="px-4 py-8 text-center text-slate-400">
                      {pickLang(
                        'এই শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি।',
                        'No students found in this class.'
                      )}
                    </td>
                  </tr>
                ) : (
                  classStudents.map((std) => {
                    const res = results.find(
                      (r) => r.studentId === std.id && r.examId === tabExamId
                    );

                    return (
                      <tr key={std.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-center font-mono font-black text-slate-800">
                          {formatNumLoc(std.rollNo)}
                        </td>
                        <td className="px-3 py-2 font-bold text-slate-900">
                          {pickLang(std.nameBangla, std.nameEnglish)}
                        </td>
                        {classSubjects.map((sub) => {
                          const sm = res?.subjectMarks?.[sub.id];
                          return (
                            <td key={sub.id} className="px-2 py-2 text-center font-mono">
                              <span className="font-bold text-slate-800">
                                {sm ? formatNumLoc(sm.total) : '—'}
                              </span>
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-center font-mono font-bold text-purple-900">
                          {res ? formatNumLoc(res.totalMarks) : '—'}
                        </td>
                        <td className="px-3 py-2 text-center font-mono font-black text-emerald-700">
                          {res ? formatNumLoc(res.gpa, 2) : '—'}
                        </td>
                        <td className="px-3 py-2 text-center font-bold">
                          {res ? (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] ${
                                res.grade === 'F'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              {res.grade}
                            </span>
                          ) : (
                            '—'
                          )}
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

      {/* TAB 3: Certificates & Testimonials */}
      {activeTab === 'certificates' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <CertificatesScreen />
        </div>
      )}

      {/* TAB 4: Promotion */}
      {activeTab === 'promotion' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <PromotionScreen />
        </div>
      )}
    </div>
  );
};
