import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { StudentResult, SubjectMarks, Student } from '../types';
import { PrintableMarksheet } from '../components/PrintableMarksheet';
import { OfficialLogo } from '../components/OfficialLogo';
import { SchoolHeader } from '../components/SchoolHeader';
import { ExamMarksUploadTab } from '../components/academics/ExamMarksUploadTab';
import { AdmitCardGenerator } from '../components/academics/AdmitCardGenerator';
import { SubjectSelectionPanel } from '../components/academics/SubjectSelectionPanel';
import { SubjectFullMarksSettingsPanel } from '../components/academics/SubjectFullMarksSettingsPanel';
import { ClassSubjectMarksConfigPanel } from '../components/academics/ClassSubjectMarksConfigPanel';
import {
  Award,
  Search,
  Printer,
  Download,
  Edit3,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Save,
  BookOpen,
  FileText,
  Plus,
  Trash2,
  Sliders,
  Layers,
} from 'lucide-react';

export const ExaminationsScreen: React.FC = () => {
  const {
    exams,
    classes,
    subjects,
    students,
    results,
    bulkSaveResults,
    addSubject,
    updateSubject,
    deleteSubject,
    language,
    currentRole,
    t,
    tabulationSettings,
    updateTabulationPrivacy,
    assignMeritRollsForClass,
  } = useSchool();

  const [selectedExamId, setSelectedExamId] = useState<string>('exam-2026-term1');
  const [selectedClassId, setSelectedClassId] = useState<string>('class_6');
  const [activeTab, setActiveTab] = useState<
    'merit' | 'entry' | 'subject_selection' | 'full_marks_settings' | 'admit_card' | 'rules'
  >('merit');
  const [navSubjectId, setNavSubjectId] = useState<string>('');

  const handleNavigateToFullMarks = (classId: string, subjectId: string) => {
    setSelectedClassId(classId);
    setNavSubjectId(subjectId);
    setActiveTab('full_marks_settings');
  };

  const handleNavigateToMarksEntry = (classId: string, subjectId: string) => {
    setSelectedClassId(classId);
    setNavSubjectId(subjectId);
    setActiveTab('entry');
  };

  const handleNavigateToSubjectSelection = (classId: string) => {
    setSelectedClassId(classId);
    setActiveTab('subject_selection');
  };

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewingMarksheet, setViewingMarksheet] = useState<{
    result: StudentResult;
    student?: Student;
  } | null>(null);

  // Active exam and subjects
  const currentExam = exams.find((e) => e.id === selectedExamId) || exams[0];
  const classSubjects = subjects.filter((s) => s.classId === selectedClassId);
  const classStudents = students
    .filter((s) => s.classId === selectedClassId && s.status === 'active')
    .sort((a, b) => a.rollNo - b.rollNo);

  // Results for this exam & class
  const examResults = results.filter(
    (r) => r.examId === selectedExamId && r.classId === selectedClassId
  );

  // State for marks entry grid
  const [marksGrid, setMarksGrid] = useState<
    Record<
      string, // studentId
      Record<string, { cq: number; mcq: number; practical: number }> // subjectId -> parts
    >
  >(() => {
    const initial: Record<string, any> = {};
    classStudents.forEach((student) => {
      const existingRes = results.find(
        (r) => r.examId === selectedExamId && r.studentId === student.id
      );
      initial[student.id] = {};
      classSubjects.forEach((sub) => {
        const subData = existingRes?.subjectMarks[sub.id];
        initial[student.id][sub.id] = {
          cq: subData?.cq ?? (sub.hasCq ? 50 : 0),
          mcq: subData?.mcq ?? (sub.hasMcq ? 20 : 0),
          practical: subData?.practical ?? (sub.hasPractical ? 20 : 0),
        };
      });
    });
    return initial;
  });

  // Calculate NCTB Grade and GPA from total marks out of 100 or 50
  const calculateGradeAndGpa = (marks: number, fullMarks: number) => {
    const percentage = (marks / fullMarks) * 100;
    if (percentage >= 80) return { grade: 'A+', gpa: 5.0, pass: true };
    if (percentage >= 70) return { grade: 'A', gpa: 4.0, pass: true };
    if (percentage >= 60) return { grade: 'A-', gpa: 3.5, pass: true };
    if (percentage >= 50) return { grade: 'B', gpa: 3.0, pass: true };
    if (percentage >= 40) return { grade: 'C', gpa: 2.0, pass: true };
    if (percentage >= 33) return { grade: 'D', gpa: 1.0, pass: true };
    return { grade: 'F', gpa: 0.0, pass: false };
  };

  const handleSaveMarksGrid = () => {
    const compiledResults: Array<Omit<StudentResult, 'id'>> = [];

    classStudents.forEach((student) => {
      const subjectMarks: Record<string, SubjectMarks> = {};
      let totalMarks = 0;
      let totalGpa = 0;
      let allPass = true;

      classSubjects.forEach((sub) => {
        const studentSub = marksGrid[student.id]?.[sub.id] || { cq: 0, mcq: 0, practical: 0 };
        const subTotal = (sub.hasCq ? Number(studentSub.cq) : 0) +
          (sub.hasMcq ? Number(studentSub.mcq) : 0) +
          (sub.hasPractical ? Number(studentSub.practical) : 0);

        const { grade, gpa, pass } = calculateGradeAndGpa(subTotal, sub.fullMarks);
        if (!pass) allPass = false;

        subjectMarks[sub.id] = {
          cq: sub.hasCq ? Number(studentSub.cq) : undefined,
          mcq: sub.hasMcq ? Number(studentSub.mcq) : undefined,
          practical: sub.hasPractical ? Number(studentSub.practical) : undefined,
          total: subTotal,
          grade,
          gpa,
          pass,
        };

        totalMarks += subTotal;
        totalGpa += gpa;
      });

      const avgGpa = classSubjects.length > 0 ? Number((totalGpa / classSubjects.length).toFixed(2)) : 0.0;
      let overallGrade = 'F';
      if (allPass) {
        if (avgGpa >= 5.0) overallGrade = 'A+';
        else if (avgGpa >= 4.0) overallGrade = 'A';
        else if (avgGpa >= 3.5) overallGrade = 'A-';
        else if (avgGpa >= 3.0) overallGrade = 'B';
        else if (avgGpa >= 2.0) overallGrade = 'C';
        else if (avgGpa >= 1.0) overallGrade = 'D';
      }

      compiledResults.push({
        examId: selectedExamId,
        studentId: student.id,
        studentNameBangla: student.nameBangla,
        studentNameEnglish: student.nameEnglish,
        rollNo: student.rollNo,
        classId: selectedClassId,
        section: student.section,
        session: currentExam.session,
        subjectMarks,
        totalMarks,
        gpa: allPass ? avgGpa : 0.0,
        grade: overallGrade,
        passStatus: allPass,
        remarks: allPass ? 'সফলভাবে উত্তীর্ণ হয়েছে।' : 'এক বা একাধিক বিষয়ে অনুত্তীর্ণ।',
        publishedDate: new Date().toISOString().split('T')[0],
      });
    });

    bulkSaveResults(compiledResults);
    alert('সকল শিক্ষার্থীর নম্বর ও জিপিএ সফলভাবে সংরক্ষিত ও মেধা তালিকা আপডেট হয়েছে!');
    setActiveTab('merit');
  };

  const filteredResults = examResults.filter(
    (r) =>
      r.studentNameBangla.includes(searchQuery) ||
      r.studentNameEnglish.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(r.rollNo).includes(searchQuery)
  );

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">{t('examTitle')}</h1>
          <p className="text-xs text-slate-500">
            {language === 'bn'
              ? 'এনসিটিবি (NCTB) গ্রেডিং নীতি অনুযায়ী জিপিএ ও মেধাতালিকা নির্ধারণ'
              : 'NCTB grading scale, automated marksheet generation, and class tabulation'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Privacy & Publish Toggle */}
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
                title="ফলাফল সর্বজনীন প্রকাশনা বা গোপনীয়তা টগল করুন"
              >
                <span>{isPub ? 'প্রকাশিত (Public) ✓' : 'গোপন / ড্রাফট (Private)'}</span>
              </button>
            );
          })()}

          {/* Assign Merit Rolls */}
          {currentRole === 'headteacher' && (
            <button
              onClick={() => {
                if (window.confirm('আপনি কি এই পরীক্ষার ফলাফলের মেধানুযায়ী শিক্ষার্থীদের রোল নম্বর পুনর্বিন্যাস করতে চান?')) {
                  const res = assignMeritRollsForClass(selectedExamId, selectedClassId, currentExam.session || '2026');
                  alert(res.message);
                }
              }}
              className="px-3 py-2 bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-sm no-print"
              title="মেধা স্থান অনুযায়ী স্বয়ংক্রিয় রোল নির্ধারণ"
            >
              <Award className="w-4 h-4 text-amber-300" />
              <span>মেধানুসারে রোল নির্ধারণ</span>
            </button>
          )}

          <button
            onClick={() => window.print()}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 border border-slate-300 no-print"
          >
            <Printer className="w-4 h-4 text-emerald-800" />
            <span>টেবুলেশন শীট প্রিন্ট</span>
          </button>
        </div>
      </div>

      {/* Selectors Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-sm no-print">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">{t('selectExam')}</label>
          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-bold"
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {language === 'bn' ? ex.nameBangla : ex.nameEnglish} ({ex.session})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">{t('selectClass')}</label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-bold"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {language === 'bn' ? c.nameBangla : c.nameEnglish}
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
              <h1 className="text-xl font-black text-emerald-950 font-serif">
                Council Collegiate School and College
              </h1>
              <p className="text-xs text-slate-600">
                স্থাপিত: ২০২৪ • রানীশংকৈল, ঠাকুরগাঁও • প্রধান শিক্ষক: মোঃ সোহেল রানা
              </p>
            </div>
          </div>
          <div className="text-sm font-bold text-slate-800 mt-2 uppercase tracking-wider">
            শ্রেণিভিত্তিক ফলাফল টেবুলেশন শীট (Class Tabulation Sheet) — {currentExam?.nameBangla} ({currentExam?.session})
          </div>
          <div className="text-xs font-semibold text-emerald-900 mt-0.5">
            শ্রেণি: {classes.find((c) => c.id === selectedClassId)?.nameBangla || selectedClassId} • শাখা: A
          </div>
        </div>

        <table className="w-full text-[10px] border-collapse border border-slate-400">
          <thead>
            <tr className="bg-slate-100 text-slate-800 font-bold text-center">
              <th className="border border-slate-400 p-1 w-10">রোল</th>
              <th className="border border-slate-400 p-1 text-left w-36">শিক্ষার্থীর নাম</th>
              {classSubjects.map((sub) => (
                <th key={sub.id} className="border border-slate-400 p-1">
                  <div>{sub.nameBangla}</div>
                  <span className="text-[8px] text-slate-500 font-normal">({sub.fullMarks})</span>
                </th>
              ))}
              <th className="border border-slate-400 p-1 font-bold">মোট</th>
              <th className="border border-slate-400 p-1 font-bold">GPA</th>
              <th className="border border-slate-400 p-1 font-bold">গ্রেড</th>
              <th className="border border-slate-400 p-1 font-bold">মেধাক্রম</th>
              <th className="border border-slate-400 p-1 font-bold">ফলাফল</th>
            </tr>
          </thead>
          <tbody>
            {classStudents.map((student) => {
              const res = examResults.find((r) => r.studentId === student.id);
              return (
                <tr key={student.id} className="text-center">
                  <td className="border border-slate-400 p-1 font-bold font-mono">{student.rollNo}</td>
                  <td className="border border-slate-400 p-1 text-left font-semibold">{student.nameBangla}</td>
                  {classSubjects.map((sub) => {
                    const sm = res?.subjectMarks?.[sub.id];
                    return (
                      <td key={sub.id} className="border border-slate-400 p-1 font-mono">
                        {sm ? (
                          <div>
                            <span className="font-bold">{sm.total}</span>
                            <span className="text-[8px] text-slate-500 block">({sm.grade})</span>
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                    );
                  })}
                  <td className="border border-slate-400 p-1 font-bold font-mono">{res ? res.totalMarks : '-'}</td>
                  <td className="border border-slate-400 p-1 font-bold font-mono text-emerald-950">
                    {res ? res.gpa.toFixed(2) : '-'}
                  </td>
                  <td className="border border-slate-400 p-1 font-bold">{res ? res.grade : '-'}</td>
                  <td className="border border-slate-400 p-1 font-mono">{res?.meritPosition ? `${res.meritPosition}ম` : '-'}</td>
                  <td className="border border-slate-400 p-1 font-bold">
                    {res ? (
                      res.passStatus ? (
                        <span className="text-emerald-900">Pass</span>
                      ) : (
                        <span className="text-rose-700">Fail</span>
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
            <div className="border-t border-slate-600 w-36 pt-1 font-semibold">শ্রেণি শিক্ষক</div>
          </div>
          <div className="text-center">
            <div className="border-t border-slate-600 w-36 pt-1 font-semibold">পরীক্ষা নিয়ন্ত্রক</div>
          </div>
          <div className="text-center">
            <div className="font-serif font-bold text-slate-900">Md. Sohel Rana</div>
            <div className="border-t border-slate-600 w-44 pt-1 font-semibold">
              প্রধান শিক্ষক (Headteacher)
            </div>
          </div>
        </div>
      </div>

      {/* Class Statistics KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 no-print">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-semibold text-slate-500">মোট পরীক্ষার্থী (Appeared)</span>
          <div className="text-2xl font-black text-slate-900 font-mono mt-0.5">
            {classStudents.length} জন
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">শ্রেণির নিবন্ধিত শিক্ষার্থী</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-emerald-200 shadow-sm bg-gradient-to-br from-emerald-50/50 to-white">
          <span className="text-[11px] font-semibold text-emerald-900">কৃতকার্য ও পাসের হার</span>
          <div className="text-2xl font-black text-emerald-900 font-mono mt-0.5">
            {examResults.filter((r) => r.passStatus).length} জন ({classStudents.length > 0 ? ((examResults.filter((r) => r.passStatus).length / classStudents.length) * 100).toFixed(1) : 0}%)
          </div>
          <div className="text-[10px] text-emerald-700 mt-0.5">অনুত্তীর্ণ: {examResults.filter((r) => !r.passStatus).length} জন</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-sm bg-gradient-to-br from-amber-50/50 to-white">
          <span className="text-[11px] font-semibold text-amber-900">জিপিএ ৫.০০ (GPA 5.0)</span>
          <div className="text-2xl font-black text-amber-900 font-mono mt-0.5">
            {examResults.filter((r) => r.gpa >= 5.0 && r.passStatus).length} জন
          </div>
          <div className="text-[10px] text-amber-700 mt-0.5">A+ প্রাপ্ত কৃতি শিক্ষার্থী</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-blue-200 shadow-sm bg-gradient-to-br from-blue-50/50 to-white">
          <span className="text-[11px] font-semibold text-blue-900">সর্বোচ্চ প্রাপ্ত নম্বর</span>
          <div className="text-2xl font-black text-blue-900 font-mono mt-0.5">
            {examResults.reduce((max, r) => (r.totalMarks > max ? r.totalMarks : max), 0)}
          </div>
          <div className="text-[10px] text-blue-700 mt-0.5">প্রথম স্থান অর্জনকারী</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 sm:gap-2 border-b border-slate-200 no-print overflow-x-auto text-xs font-bold">
        <button
          onClick={() => setActiveTab('merit')}
          className={`px-3 sm:px-4 py-2 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'merit'
              ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Award className="w-4 h-4" />
          {t('tabulationSheet')} ({filteredResults.length})
        </button>

        <button
          onClick={() => setActiveTab('entry')}
          className={`px-3 sm:px-4 py-2 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'entry'
              ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Edit3 className="w-4 h-4" />
          পরীক্ষার নম্বর এন্ট্রি (Marks Entry)
        </button>

        <button
          onClick={() => setActiveTab('subject_selection')}
          className={`px-3 sm:px-4 py-2 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'subject_selection'
              ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <BookOpen className="w-4 h-4 text-emerald-700" />
          বিষয় নির্বাচন (Subject Selection)
        </button>

        <button
          onClick={() => setActiveTab('full_marks_settings')}
          className={`px-3 sm:px-4 py-2 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'full_marks_settings'
              ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sliders className="w-4 h-4 text-amber-600" />
          Subject Full Marks Settings (পূর্ণমান নির্ধারণ)
        </button>

        <button
          onClick={() => setActiveTab('admit_card')}
          className={`px-3 sm:px-4 py-2 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'admit_card'
              ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-4 h-4 text-emerald-800" />
          স্বয়ংক্রিয় প্রবেশপত্র (Admit Card)
        </button>
      </div>

      {/* Tab 1: Merit List & Results */}
      {activeTab === 'merit' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden p-4 sm:p-5">
          <div className="hidden print:block mb-4">
            <SchoolHeader
              variant="document"
              title={`পরীক্ষার মেধা তালিকা ও ফলাফল বিবরণী (Class Tabulation Sheet)`}
              subtitle={`পরীক্ষা: ${currentExam?.nameBangla || ''} • শ্রেণি: ${selectedClassId.replace('class_', 'Class ')} • সেশন: ${currentExam?.session || '২০২৬'}`}
            />
          </div>
          <div className="p-3 bg-slate-50 border-b flex items-center justify-between gap-3 flex-wrap">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="রোল বা নাম দিয়ে ফলাফল খুঁজুন..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium">
              সর্বোচ্চ জিপিএ: <b className="text-emerald-800 font-mono">৫.০০</b>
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
                      এই পরীক্ষা ও শ্রেণির কোন ফলাফল এখনও সংরক্ষিত হয়নি। দয়া করে "নম্বর এন্ট্রি ও এডিট" ট্যাবে গিয়ে নম্বর সংরক্ষণ করুন।
                    </td>
                  </tr>
                ) : (
                  filteredResults.map((res) => {
                    const student = students.find((s) => s.id === res.studentId);
                    return (
                      <tr key={res.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3 text-center">
                          {res.meritPosition ? (
                            <span className="inline-block px-2 py-0.5 rounded-full font-bold text-xs bg-amber-100 text-amber-900 border border-amber-300">
                              {res.meritPosition}ম
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-slate-800">
                          {res.rollNo}
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{res.studentNameBangla}</div>
                          <div className="text-[11px] text-slate-500">{res.studentNameEnglish}</div>
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-slate-900">
                          {res.totalMarks}
                        </td>
                        <td className="p-3 text-center font-mono font-black text-emerald-800 text-sm">
                          {res.gpa.toFixed(2)}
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
                            {res.passStatus ? 'উত্তীর্ণ (Pass)' : 'অনুত্তীর্ণ (Fail)'}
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
          onNavigateToFullMarks={handleNavigateToFullMarks}
          onNavigateToSubjectSelection={handleNavigateToSubjectSelection}
        />
      )}

      {/* Tab 3: Subject Selection Panel */}
      {activeTab === 'subject_selection' && (
        <ClassSubjectMarksConfigPanel
          initialClassId={selectedClassId}
          onNavigateToMarksEntry={handleNavigateToMarksEntry}
        />
      )}

      {/* Tab 4: Subject Full Marks Settings Panel */}
      {activeTab === 'full_marks_settings' && (
        <ClassSubjectMarksConfigPanel
          initialClassId={selectedClassId}
          onNavigateToMarksEntry={handleNavigateToMarksEntry}
        />
      )}

      {/* Tab 5: Automated Admit Card Maker */}
      {activeTab === 'admit_card' && <AdmitCardGenerator />}

      {/* Marksheet Full Modal */}
      {viewingMarksheet && (
        <PrintableMarksheet
          result={viewingMarksheet.result}
          student={viewingMarksheet.student}
          subjects={classSubjects}
          examName={currentExam.nameBangla}
          onClose={() => setViewingMarksheet(null)}
        />
      )}
    </div>
  );
};
