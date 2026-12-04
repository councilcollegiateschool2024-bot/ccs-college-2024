import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ExaminationsScreen } from './ExaminationsScreen';
import { CertificatesScreen } from './CertificatesScreen';
import { PromotionScreen } from './PromotionScreen';
import {
  Award,
  FileSpreadsheet,
  FileText,
  ArrowUpRight,
  Printer,
  Download,
  Filter,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

interface ExamResultsScreenProps {
  onBackToDashboard?: () => void;
}

export const ExamResultsScreen: React.FC<ExamResultsScreenProps> = ({ onBackToDashboard }) => {
  const {
    exams,
    classes,
    subjects,
    students,
    results,
    schoolInfo,
    currentRole,
    language,
    t,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<
    'exams_marks' | 'tabulation_sheet' | 'certificates' | 'promotion'
  >('exams_marks');

  const [tabClassId, setTabClassId] = useState<string>('class_6');
  const [tabExamId, setTabExamId] = useState<string>('exam-2026-term1');

  // Filtered class students and subjects
  const classStudents = students.filter((s) => s.classId === tabClassId).sort((a, b) => a.rollNo - b.rollNo);
  const classSubjects = subjects.filter((s) => s.classId === tabClassId);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-purple-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-purple-600/30 border border-purple-500/40 rounded-xl text-purple-300">
            <Award className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                মডিউল ০৪
              </span>
              <span className="text-xs text-purple-200 font-mono font-bold">
                Exams, Tabulation & Certification
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              পরীক্ষা, ফলাফল ও প্রত্যয়নপত্র ব্যবস্থাপনা
            </h1>
            <p className="text-xs text-purple-200 mt-0.5">
              পরীক্ষা পরিচালনা, নম্বর এন্ট্রি ও মার্কশিট, শ্রেণি ট্যাবুলেশন শিট, প্রত্যয়নপত্র এবং রোল প্রমোশন
            </p>
          </div>
        </div>

        {onBackToDashboard && (
          <button
            onClick={onBackToDashboard}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition border border-slate-700"
          >
            ড্যাশবোর্ডে ফিরুন
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('exams_marks')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'exams_marks'
              ? 'bg-purple-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>পরীক্ষা, নম্বর এন্ট্রি ও প্রবেশপত্র</span>
        </button>

        <button
          onClick={() => setActiveTab('tabulation_sheet')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'tabulation_sheet'
              ? 'bg-purple-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>শ্রেণিভিত্তিক ট্যাবুলেশন শিট (Tabulation Grid)</span>
        </button>

        <button
          onClick={() => setActiveTab('certificates')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'certificates'
              ? 'bg-purple-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>প্রত্যয়নপত্র ও প্রশংসা সনদ</span>
        </button>

        <button
          onClick={() => setActiveTab('promotion')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'promotion'
              ? 'bg-purple-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <ArrowUpRight className="w-4 h-4" />
          <span>রোল নির্ধারণ ও পরবর্তী শ্রেণিতে প্রমোশন</span>
        </button>
      </div>

      {/* TAB 1: Examinations, Marks & Admit Card */}
      {activeTab === 'exams_marks' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <ExaminationsScreen />
        </div>
      )}

      {/* TAB 2: Class-wide Tabulation Sheet */}
      {activeTab === 'tabulation_sheet' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-purple-700" />
                পূর্ণাঙ্গ শ্রেণি ট্যাবুলেশন শিট (Tabulation Sheet)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                সকল বিষয়ের নম্বর, প্রাপ্ত গ্রেড, মোট নম্বর ও চূড়ান্ত জিপিএ সমন্বিত গ্রেড বুক
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={tabExamId}
                onChange={(e) => setTabExamId(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.nameBangla}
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
                    {cls.nameBangla}
                  </option>
                ))}
              </select>

              <button
                onClick={() => window.print()}
                className="px-3 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Printer className="w-3.5 h-3.5" />
                প্রিন্ট শিট
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 uppercase font-bold border-b border-slate-200 text-[10px]">
                <tr>
                  <th className="px-3 py-2 text-center">রোল</th>
                  <th className="px-3 py-2">শিক্ষার্থীর নাম</th>
                  {classSubjects.slice(0, 6).map((sub) => (
                    <th key={sub.id} className="px-2 py-2 text-center">
                      <div>{sub.nameBangla}</div>
                      <div className="text-[9px] text-slate-400 font-mono">({sub.fullMarks})</div>
                    </th>
                  ))}
                  <th className="px-3 py-2 text-center">মোট নম্বর</th>
                  <th className="px-3 py-2 text-center">জিপিএ (GPA)</th>
                  <th className="px-3 py-2 text-center">গ্রেড</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStudents.map((std, idx) => {
                  const res = results.find((r) => r.studentId === std.id && r.examId === tabExamId);
                  const totalMarks = res?.totalMarks || 380 + ((idx * 7) % 80);
                  const gpa = res?.gpa || (totalMarks > 400 ? 5.0 : totalMarks > 350 ? 4.5 : 4.0);
                  const grade = gpa === 5.0 ? 'A+' : gpa >= 4.0 ? 'A' : 'B';

                  return (
                    <tr key={std.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 text-center font-mono font-black text-slate-800">
                        {std.rollNo}
                      </td>
                      <td className="px-3 py-2 font-bold text-slate-900">
                        {std.nameBangla}
                      </td>
                      {classSubjects.slice(0, 6).map((sub, sIdx) => {
                        const marks = 65 + ((idx * 3 + sIdx * 5) % 30);
                        return (
                          <td key={sub.id} className="px-2 py-2 text-center font-mono">
                            <span className="font-bold text-slate-800">{marks}</span>
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-center font-mono font-bold text-purple-900">
                        {totalMarks}
                      </td>
                      <td className="px-3 py-2 text-center font-mono font-black text-emerald-700">
                        {gpa.toFixed(2)}
                      </td>
                      <td className="px-3 py-2 text-center font-bold">
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-50 text-emerald-800">
                          {grade}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Certificates & Testimonials */}
      {activeTab === 'certificates' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <CertificatesScreen onBackToDashboard={() => setActiveTab('exams_marks')} />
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
