import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { Student, SubjectConfig, SubjectMarks } from '../../types';
import {
  Save,
  FileSpreadsheet,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  Check,
  RefreshCw,
  Info,
  BookOpen,
  Sliders,
  ArrowRight,
} from 'lucide-react';

interface RowState {
  cq: string;
  mcq: string;
  practical: string;
  continuousAssessment?: string;
  oral?: string;
  isIncomplete: boolean;
  isSaved?: boolean;
}

interface ExamMarksUploadTabProps {
  initialClassId?: string;
  initialSubjectId?: string;
  onNavigateToFullMarks?: (classId: string, subjectId: string) => void;
  onNavigateToSubjectSelection?: (classId: string) => void;
}

export const ExamMarksUploadTab: React.FC<ExamMarksUploadTabProps> = ({
  initialClassId,
  initialSubjectId,
  onNavigateToFullMarks,
  onNavigateToSubjectSelection,
}) => {
  const {
    classes,
    exams,
    subjects,
    students,
    results,
    saveSubjectMarksForClass,
    saveSingleStudentSubjectMarks,
    schoolInfo,
    language,
    t,
  } = useSchool();

  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId || 'class_6');
  const [selectedExamId, setSelectedExamId] = useState<string>('exam-2026-term1');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(initialSubjectId || '');
  const [sessionYear, setSessionYear] = useState<string>('2026');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Row input state: studentId -> RowState
  const [rowInputs, setRowInputs] = useState<Record<string, RowState>>({});
  const [actionMessage, setActionMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [csvRawText, setCsvRawText] = useState('');
  const [csvParseError, setCsvParseError] = useState<string | null>(null);

  // Filtered class subjects
  const classSubjects = useMemo(() => {
    return subjects.filter((s) => s.classId === selectedClassId);
  }, [subjects, selectedClassId]);

  // Active Subject
  const currentSubject = useMemo(() => {
    return classSubjects.find((s) => s.id === selectedSubjectId) || classSubjects[0];
  }, [classSubjects, selectedSubjectId]);

  useEffect(() => {
    if (classSubjects.length > 0 && (!selectedSubjectId || !classSubjects.some((s) => s.id === selectedSubjectId))) {
      setSelectedSubjectId(classSubjects[0].id);
    }
  }, [classSubjects, selectedSubjectId]);

  // Active class students
  const classStudents = useMemo(() => {
    return students
      .filter((s) => s.classId === selectedClassId && s.status === 'active')
      .sort((a, b) => a.rollNo - b.rollNo);
  }, [students, selectedClassId]);

  // Sync inputs with existing results in SchoolContext whenever class, exam, or subject changes
  useEffect(() => {
    if (!currentSubject) return;

    const initialInputs: Record<string, RowState> = {};
    classStudents.forEach((student) => {
      const existingRes = results.find(
        (r) => r.examId === selectedExamId && r.studentId === student.id
      );
      const subMark: SubjectMarks | undefined = existingRes?.subjectMarks?.[currentSubject.id];

      if (subMark) {
        initialInputs[student.id] = {
          cq: subMark.cq !== undefined ? String(subMark.cq) : '',
          mcq: subMark.mcq !== undefined ? String(subMark.mcq) : '',
          practical: subMark.practical !== undefined ? String(subMark.practical) : '',
          continuousAssessment: subMark.continuousAssessment !== undefined ? String(subMark.continuousAssessment) : '',
          oral: subMark.oral !== undefined ? String(subMark.oral) : '',
          isIncomplete: Boolean(subMark.isIncomplete),
          isSaved: true,
        };
      } else {
        initialInputs[student.id] = {
          cq: '',
          mcq: '',
          practical: '',
          continuousAssessment: '',
          oral: '',
          isIncomplete: false,
          isSaved: false,
        };
      }
    });

    setRowInputs(initialInputs);
  }, [selectedClassId, selectedExamId, currentSubject?.id, classStudents.length, results]);

  // Helpers to calculate grade and GPA
  const computeGrade = (total: number, fullMarks: number, passMarks: number, isIncomplete: boolean) => {
    if (isIncomplete) return { grade: 'Pending', gpa: 0, pass: false };
    if (total < passMarks) return { grade: 'F', gpa: 0.0, pass: false };
    const pct = fullMarks > 0 ? (total / fullMarks) * 100 : 0;
    if (pct >= 80) return { grade: 'A+', gpa: 5.0, pass: true };
    if (pct >= 70) return { grade: 'A', gpa: 4.0, pass: true };
    if (pct >= 60) return { grade: 'A-', gpa: 3.5, pass: true };
    if (pct >= 50) return { grade: 'B', gpa: 3.0, pass: true };
    if (pct >= 40) return { grade: 'C', gpa: 2.0, pass: true };
    if (pct >= 33) return { grade: 'D', gpa: 1.0, pass: true };
    return { grade: 'F', gpa: 0.0, pass: false };
  };

  // Validation function for a student's row
  const validateRow = (row: RowState | undefined, sub: SubjectConfig) => {
    if (!row) return null;
    if (row.isIncomplete) return null;

    const cqNum = row.cq === '' ? 0 : Number(row.cq);
    const mcqNum = row.mcq === '' ? 0 : Number(row.mcq);
    const pracNum = row.practical === '' ? 0 : Number(row.practical);
    const caNum = row.continuousAssessment === '' || row.continuousAssessment === undefined ? 0 : Number(row.continuousAssessment);
    const oralNum = row.oral === '' || row.oral === undefined ? 0 : Number(row.oral);

    if (isNaN(cqNum) || isNaN(mcqNum) || isNaN(pracNum) || isNaN(caNum) || isNaN(oralNum)) {
      return 'নম্বর সঠিক সংখ্যা হতে হবে';
    }
    if (cqNum < 0 || mcqNum < 0 || pracNum < 0 || caNum < 0 || oralNum < 0) {
      return 'ঋণাত্মক নম্বর গ্রহণযোগ্য নয়';
    }
    if (sub.hasCq && sub.cqFull && cqNum > sub.cqFull) {
      return `CQ নম্বর পূর্ণমান ${sub.cqFull}-এর বেশি হতে পারবে না`;
    }
    if (sub.hasMcq && sub.mcqFull && mcqNum > sub.mcqFull) {
      return `MCQ নম্বর পূর্ণমান ${sub.mcqFull}-এর বেশি হতে পারবে না`;
    }
    if (sub.hasPractical && sub.practicalFull && pracNum > sub.practicalFull) {
      return `ব্যবহারিক নম্বর পূর্ণমান ${sub.practicalFull}-এর বেশি হতে পারবে না`;
    }
    if (sub.hasContinuousAssessment && sub.continuousAssessmentFull && caNum > sub.continuousAssessmentFull) {
      return `ধারাবাহিক মূল্যায়ন নম্বর পূর্ণমান ${sub.continuousAssessmentFull}-এর বেশি হতে পারবে না`;
    }
    if (sub.hasOral && sub.oralFull && oralNum > sub.oralFull) {
      return `মৌখিক / ভাইভা নম্বর পূর্ণমান ${sub.oralFull}-এর বেশি হতে পারবে না`;
    }

    const total =
      (sub.hasCq ? cqNum : 0) +
      (sub.hasMcq ? mcqNum : 0) +
      (sub.hasPractical ? pracNum : 0) +
      (sub.hasContinuousAssessment ? caNum : 0) +
      (sub.hasOral ? oralNum : 0);

    if (total > sub.fullMarks) {
      return `মোট নম্বর পূর্ণমান ${sub.fullMarks}-এর বেশি হতে পারবে না`;
    }

    return null;
  };

  // Individual Student Save / Update
  const handleSaveIndividual = (studentId: string) => {
    if (!currentSubject) return;
    const row = rowInputs[studentId];
    if (!row) return;

    const error = validateRow(row, currentSubject);
    if (error) {
      setActionMessage({ text: `ভুল: ${error}`, isError: true });
      return;
    }

    const cq = row.cq === '' ? undefined : Number(row.cq);
    const mcq = row.mcq === '' ? undefined : Number(row.mcq);
    const practical = row.practical === '' ? undefined : Number(row.practical);
    const continuousAssessment = row.continuousAssessment === '' || row.continuousAssessment === undefined ? undefined : Number(row.continuousAssessment);
    const oral = row.oral === '' || row.oral === undefined ? undefined : Number(row.oral);

    const res = saveSingleStudentSubjectMarks(
      selectedExamId,
      studentId,
      currentSubject.id,
      { cq, mcq, practical, continuousAssessment, oral, isIncomplete: row.isIncomplete }
    );

    setRowInputs((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], isSaved: true },
    }));

    setActionMessage({ text: res.message, isError: !res.success });
  };

  // Save All Marks for the class
  const handleSaveAll = () => {
    if (!currentSubject) return;

    // Check for any validation error in non-empty rows
    for (const st of classStudents) {
      const row = rowInputs[st.id];
      if (row && (row.cq || row.mcq || row.practical || row.continuousAssessment || row.oral || row.isIncomplete)) {
        const err = validateRow(row, currentSubject);
        if (err) {
          setActionMessage({
            text: `শিক্ষার্থী রোল ${st.rollNo} (${st.nameBangla}): ${err}`,
            isError: true,
          });
          return;
        }
      }
    }

    const marksMap: Record<
      string,
      { cq?: number; mcq?: number; practical?: number; continuousAssessment?: number; oral?: number; isIncomplete?: boolean }
    > = {};

    classStudents.forEach((st) => {
      const row = rowInputs[st.id];
      if (row) {
        marksMap[st.id] = {
          cq: row.cq === '' ? undefined : Number(row.cq),
          mcq: row.mcq === '' ? undefined : Number(row.mcq),
          practical: row.practical === '' ? undefined : Number(row.practical),
          continuousAssessment: row.continuousAssessment === '' || row.continuousAssessment === undefined ? undefined : Number(row.continuousAssessment),
          oral: row.oral === '' || row.oral === undefined ? undefined : Number(row.oral),
          isIncomplete: Boolean(row.isIncomplete),
        };
      }
    });

    const res = saveSubjectMarksForClass(
      selectedExamId,
      selectedClassId,
      sessionYear,
      currentSubject.id,
      marksMap
    );

    // Mark all as saved
    setRowInputs((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        next[k] = { ...next[k], isSaved: true };
      });
      return next;
    });

    setActionMessage({ text: res.message, isError: !res.success });
  };

  // Generate Sample CSV with actual students
  const handleDownloadCsvTemplate = () => {
    if (!currentSubject) return;

    let csv = `Roll,Student_Name,CQ_Marks,MCQ_Marks,Practical_Marks,Is_Pending\n`;
    classStudents.forEach((st) => {
      const row = rowInputs[st.id];
      csv += `${st.rollNo},"${st.nameBangla}",${row?.cq || ''},${row?.mcq || ''},${row?.practical || ''},${row?.isIncomplete ? 'YES' : 'NO'}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `CCS_Marks_${selectedClassId}_${currentSubject.code || currentSubject.id}_${selectedExamId}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Parse CSV text and apply to table
  const handleApplyCsv = () => {
    if (!csvRawText.trim() || !currentSubject) return;
    setCsvParseError(null);

    const lines = csvRawText.trim().split(/\r?\n/);
    if (lines.length < 2) {
      setCsvParseError('CSV ফাইলে পর্যাপ্ত তথ্য পাওয়া যায়নি (কমপক্ষে হেডার ও ১টি রেকর্ড আবশ্যক)');
      return;
    }

    const updated = { ...rowInputs };
    let successCount = 0;

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      // Match CSV columns handling potential quotes
      const parts = line.split(',').map((p) => p.replace(/^"|"$/g, '').trim());
      const roll = Number(parts[0]);
      if (isNaN(roll)) continue;

      const student = classStudents.find((s) => s.rollNo === roll);
      if (!student) continue;

      const cq = parts[2] !== undefined ? parts[2] : '';
      const mcq = parts[3] !== undefined ? parts[3] : '';
      const practical = parts[4] !== undefined ? parts[4] : '';
      const isPending = (parts[5] || '').toUpperCase() === 'YES' || (parts[5] || '') === '1';

      updated[student.id] = {
        cq: cq,
        mcq: mcq,
        practical: practical,
        isIncomplete: isPending,
        isSaved: false,
      };
      successCount++;
    }

    setRowInputs(updated);
    setIsCsvModalOpen(false);
    setCsvRawText('');
    setActionMessage({
      text: `সফল! CSV ফাইল হতে ${successCount} জন শিক্ষার্থীর নম্বর টেবিলে লোড করা হয়েছে। এখন "সকল নম্বর সংরক্ষণ করুন" বাটনে ক্লিক করুন।`,
      isError: false,
    });
  };

  // Filter students by search
  const filteredStudents = classStudents.filter(
    (s) =>
      s.nameBangla.includes(searchQuery) ||
      s.nameEnglish.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(s.rollNo).includes(searchQuery)
  );

  return (
    <div className="space-y-4">
      {/* Action Notification Toast */}
      {actionMessage && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between no-print shadow-sm ${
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

      {/* FILTER & SELECTOR BAR */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {/* Class */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ১. শ্রেণি নির্বাচন করুন
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameBangla} ({c.nameEnglish})
                </option>
              ))}
            </select>
          </div>

          {/* Exam */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ২. পরীক্ষা নির্বাচন করুন
            </label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.nameBangla} ({ex.session})
                </option>
              ))}
            </select>
          </div>

          {/* Session / Year */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ৩. শিক্ষাবর্ষ (Year)
            </label>
            <input
              type="text"
              value={sessionYear}
              onChange={(e) => setSessionYear(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg font-mono font-bold"
              placeholder="2026"
            />
          </div>

          {/* Subject */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ৪. বিষয় নির্বাচন করুন *
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-emerald-600 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold bg-emerald-50 text-emerald-950"
            >
              {classSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameBangla} ({s.code}) — পূর্ণমান: {s.fullMarks}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Selected Subject Info Header Card */}
        {currentSubject ? (
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-800 text-white flex items-center justify-center font-bold">
                <BookOpen className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="font-bold text-slate-900 text-sm">
                  {currentSubject.nameBangla}
                </span>
                <span className="text-slate-500 font-serif ml-1.5">
                  ({currentSubject.nameEnglish}) • কোড: <b className="font-mono">{currentSubject.code}</b>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 font-semibold text-slate-700 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-200">
                মোট পূর্ণমান: <b>{currentSubject.fullMarks}</b>
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                পাস নম্বর: <b>{currentSubject.passMarks}</b>
              </span>
              {currentSubject.hasCq && (
                <span className="text-[11px] text-slate-600">
                  CQ: <b>{currentSubject.cqFull}</b> (পাস: {currentSubject.cqPass || 23})
                </span>
              )}
              {currentSubject.hasMcq && (
                <span className="text-[11px] text-slate-600">
                  MCQ: <b>{currentSubject.mcqFull}</b> (পাস: {currentSubject.mcqPass || 10})
                </span>
              )}
              {currentSubject.hasPractical && (
                <span className="text-[11px] text-slate-600">
                  ব্যবহারিক: <b>{currentSubject.practicalFull}</b>
                </span>
              )}

              {onNavigateToFullMarks && (
                <button
                  type="button"
                  onClick={() => onNavigateToFullMarks(selectedClassId, currentSubject.id)}
                  className="px-2.5 py-1 bg-white hover:bg-slate-100 text-emerald-950 border border-emerald-300 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ml-auto shadow-xs"
                >
                  <Sliders className="w-3 h-3 text-emerald-800" />
                  <span>পূর্ণমান পরিবর্তন করুন</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 flex items-center justify-between text-xs text-amber-900 flex-wrap gap-2">
            <span>এই শ্রেণির জন্য কোনো বিষয় নির্ধারিত নেই। "বিষয় নির্বাচন (Subject Selection)" থেকে বিষয় যোগ করুন।</span>
            {onNavigateToSubjectSelection && (
              <button
                type="button"
                onClick={() => onNavigateToSubjectSelection(selectedClassId)}
                className="px-3 py-1 bg-amber-800 hover:bg-amber-900 text-white rounded-lg text-xs font-bold"
              >
                বিষয় নির্বাচন প্যানেলে যান
              </button>
            )}
          </div>
        )}
      </div>

      {/* TABLE CONTROLS & CSV IMPORT TOOLBAR */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="রোল বা নাম দিয়ে খুঁজুন..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Download Sample CSV */}
          <button
            onClick={handleDownloadCsvTemplate}
            className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5"
            title="শ্রেণির শিক্ষার্থীদের রোলসহ এক্সেল টেমপ্লেট ডাউনলোড করুন"
          >
            <Download className="w-3.5 h-3.5 text-emerald-800" />
            <span>CSV টেমপ্লেট</span>
          </button>

          {/* Import CSV Modal Button */}
          <button
            onClick={() => setIsCsvModalOpen(true)}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Excel / CSV ইম্পোর্ট</span>
          </button>

          {/* Save All Marks Button */}
          <button
            onClick={handleSaveAll}
            className="px-4 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-sm"
          >
            <Save className="w-4 h-4 text-amber-300" />
            <span>সকল নম্বর সংরক্ষণ করুন (Save All)</span>
          </button>
        </div>
      </div>

      {/* MARKS ENTRY DATA TABLE */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
              <tr>
                <th className="p-2.5 w-14 text-center">রোল</th>
                <th className="p-2.5 w-44">শিক্ষার্থীর নাম</th>
                {currentSubject?.hasCq && (
                  <th className="p-2.5 text-center w-24">
                    CQ (সৃজনশীল)
                    <span className="block text-[10px] text-slate-500 font-normal">
                      পূর্ণমান {currentSubject.cqFull}
                    </span>
                  </th>
                )}
                {currentSubject?.hasMcq && (
                  <th className="p-2.5 text-center w-24">
                    MCQ (নৈর্ব্যক্তিক)
                    <span className="block text-[10px] text-slate-500 font-normal">
                      পূর্ণমান {currentSubject.mcqFull}
                    </span>
                  </th>
                )}
                {currentSubject?.hasPractical && (
                  <th className="p-2.5 text-center w-24">
                    ব্যবহারিক (Practical)
                    <span className="block text-[10px] text-slate-500 font-normal">
                      পূর্ণমান {currentSubject.practicalFull}
                    </span>
                  </th>
                )}
                {currentSubject?.hasContinuousAssessment && (
                  <th className="p-2.5 text-center w-24">
                    ধারাবাহিক (CA)
                    <span className="block text-[10px] text-slate-500 font-normal">
                      পূর্ণমান {currentSubject.continuousAssessmentFull}
                    </span>
                  </th>
                )}
                {currentSubject?.hasOral && (
                  <th className="p-2.5 text-center w-24">
                    মৌখিক (Viva)
                    <span className="block text-[10px] text-slate-500 font-normal">
                      পূর্ণমান {currentSubject.oralFull}
                    </span>
                  </th>
                )}
                <th className="p-2.5 text-center w-20">মোট নম্বর</th>
                <th className="p-2.5 text-center w-24">গ্রেড ও জিপিএ</th>
                <th className="p-2.5 text-center w-28">অসম্পূর্ণ / পেন্ডিং</th>
                <th className="p-2.5 text-right w-24 pr-4">সংরক্ষণ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-slate-400">
                    কোন শিক্ষার্থী পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => {
                  const row = rowInputs[student.id] || {
                    cq: '',
                    mcq: '',
                    practical: '',
                    continuousAssessment: '',
                    oral: '',
                    isIncomplete: false,
                    isSaved: false,
                  };

                  const cqVal = row.cq === '' ? 0 : Number(row.cq);
                  const mcqVal = row.mcq === '' ? 0 : Number(row.mcq);
                  const pracVal = row.practical === '' ? 0 : Number(row.practical);
                  const caVal = row.continuousAssessment === '' || row.continuousAssessment === undefined ? 0 : Number(row.continuousAssessment);
                  const oralVal = row.oral === '' || row.oral === undefined ? 0 : Number(row.oral);
                  const total =
                    (currentSubject?.hasCq ? cqVal : 0) +
                    (currentSubject?.hasMcq ? mcqVal : 0) +
                    (currentSubject?.hasPractical ? pracVal : 0) +
                    (currentSubject?.hasContinuousAssessment ? caVal : 0) +
                    (currentSubject?.hasOral ? oralVal : 0);

                  const { grade, gpa, pass } = computeGrade(
                    total,
                    currentSubject?.fullMarks || 100,
                    currentSubject?.passMarks || 33,
                    row.isIncomplete
                  );

                  const validationErr = currentSubject ? validateRow(row, currentSubject) : null;

                  return (
                    <tr
                      key={student.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        validationErr ? 'bg-rose-50/40' : ''
                      }`}
                    >
                      {/* Roll */}
                      <td className="p-2.5 text-center font-mono font-bold text-slate-900">
                        {student.rollNo}
                      </td>

                      {/* Name */}
                      <td className="p-2.5">
                        <div className="font-bold text-slate-900">{student.nameBangla}</div>
                        <div className="text-[10px] text-slate-500">{student.nameEnglish}</div>
                      </td>

                      {/* CQ Input */}
                      {currentSubject?.hasCq && (
                        <td className="p-2.5 text-center">
                          <input
                            type="number"
                            min="0"
                            max={currentSubject.cqFull || 70}
                            disabled={row.isIncomplete}
                            value={row.cq}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRowInputs((prev) => ({
                                ...prev,
                                [student.id]: {
                                  ...(prev[student.id] || row),
                                  cq: val,
                                  isSaved: false,
                                },
                              }));
                            }}
                            className={`w-16 p-1.5 text-center font-mono border rounded-lg text-xs font-bold ${
                              currentSubject.cqFull && Number(row.cq) > currentSubject.cqFull
                                ? 'border-rose-500 bg-rose-50 text-rose-700'
                                : 'border-slate-300'
                            }`}
                            placeholder="0"
                          />
                        </td>
                      )}

                      {/* MCQ Input */}
                      {currentSubject?.hasMcq && (
                        <td className="p-2.5 text-center">
                          <input
                            type="number"
                            min="0"
                            max={currentSubject.mcqFull || 30}
                            disabled={row.isIncomplete}
                            value={row.mcq}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRowInputs((prev) => ({
                                ...prev,
                                [student.id]: {
                                  ...(prev[student.id] || row),
                                  mcq: val,
                                  isSaved: false,
                                },
                              }));
                            }}
                            className={`w-16 p-1.5 text-center font-mono border rounded-lg text-xs font-bold ${
                              currentSubject.mcqFull && Number(row.mcq) > currentSubject.mcqFull
                                ? 'border-rose-500 bg-rose-50 text-rose-700'
                                : 'border-slate-300'
                            }`}
                            placeholder="0"
                          />
                        </td>
                      )}

                      {/* Practical Input */}
                      {currentSubject?.hasPractical && (
                        <td className="p-2.5 text-center">
                          <input
                            type="number"
                            min="0"
                            max={currentSubject.practicalFull || 25}
                            disabled={row.isIncomplete}
                            value={row.practical}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRowInputs((prev) => ({
                                ...prev,
                                [student.id]: {
                                  ...(prev[student.id] || row),
                                  practical: val,
                                  isSaved: false,
                                },
                              }));
                            }}
                            className={`w-16 p-1.5 text-center font-mono border rounded-lg text-xs font-bold ${
                              currentSubject.practicalFull && Number(row.practical) > currentSubject.practicalFull
                                ? 'border-rose-500 bg-rose-50 text-rose-700'
                                : 'border-slate-300'
                            }`}
                            placeholder="0"
                          />
                        </td>
                      )}

                      {/* Continuous Assessment Input */}
                      {currentSubject?.hasContinuousAssessment && (
                        <td className="p-2.5 text-center">
                          <input
                            type="number"
                            min="0"
                            max={currentSubject.continuousAssessmentFull || 20}
                            disabled={row.isIncomplete}
                            value={row.continuousAssessment || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRowInputs((prev) => ({
                                ...prev,
                                [student.id]: {
                                  ...(prev[student.id] || row),
                                  continuousAssessment: val,
                                  isSaved: false,
                                },
                              }));
                            }}
                            className={`w-16 p-1.5 text-center font-mono border rounded-lg text-xs font-bold ${
                              currentSubject.continuousAssessmentFull && Number(row.continuousAssessment) > currentSubject.continuousAssessmentFull
                                ? 'border-rose-500 bg-rose-50 text-rose-700'
                                : 'border-slate-300'
                            }`}
                            placeholder="0"
                          />
                        </td>
                      )}

                      {/* Oral / Viva Input */}
                      {currentSubject?.hasOral && (
                        <td className="p-2.5 text-center">
                          <input
                            type="number"
                            min="0"
                            max={currentSubject.oralFull || 10}
                            disabled={row.isIncomplete}
                            value={row.oral || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRowInputs((prev) => ({
                                ...prev,
                                [student.id]: {
                                  ...(prev[student.id] || row),
                                  oral: val,
                                  isSaved: false,
                                },
                              }));
                            }}
                            className={`w-16 p-1.5 text-center font-mono border rounded-lg text-xs font-bold ${
                              currentSubject.oralFull && Number(row.oral) > currentSubject.oralFull
                                ? 'border-rose-500 bg-rose-50 text-rose-700'
                                : 'border-slate-300'
                            }`}
                            placeholder="0"
                          />
                        </td>
                      )}

                      {/* Calculated Total */}
                      <td className="p-2.5 text-center font-mono font-black text-sm text-slate-900">
                        {row.isIncomplete ? (
                          <span className="text-slate-400 font-normal text-xs">—</span>
                        ) : (
                          total
                        )}
                      </td>

                      {/* Grade & GPA */}
                      <td className="p-2.5 text-center">
                        {row.isIncomplete ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900">
                            পেন্ডিং
                          </span>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded font-black text-xs ${
                                grade === 'F'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-emerald-100 text-emerald-900'
                              }`}
                            >
                              {grade}
                            </span>
                            <span className="font-mono text-slate-500 font-bold">
                              {gpa.toFixed(2)}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Incomplete / Pending Checkbox */}
                      <td className="p-2.5 text-center">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-700">
                          <input
                            type="checkbox"
                            checked={row.isIncomplete}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setRowInputs((prev) => ({
                                ...prev,
                                [student.id]: {
                                  ...(prev[student.id] || row),
                                  isIncomplete: checked,
                                  isSaved: false,
                                },
                              }));
                            }}
                            className="rounded text-amber-600 focus:ring-amber-500"
                          />
                          <span>পেন্ডিং</span>
                        </label>
                      </td>

                      {/* Row Action: Save / Saved Indicator */}
                      <td className="p-2.5 text-right pr-4">
                        <button
                          onClick={() => handleSaveIndividual(student.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ml-auto shadow-sm transition-colors ${
                            row.isSaved
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-slate-800 text-white hover:bg-slate-900'
                          }`}
                        >
                          {row.isSaved ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>সংরক্ষিত</span>
                            </>
                          ) : (
                            <>
                              <Save className="w-3 h-3 text-amber-300" />
                              <span>সেভ</span>
                            </>
                          )}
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

      {/* CSV IMPORT MODAL */}
      {isCsvModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-800" />
                <h3 className="text-sm font-bold text-slate-900">
                  Excel / CSV ফাইল থেকে নম্বর ইম্পোর্ট করুন
                </h3>
              </div>
              <button
                onClick={() => setIsCsvModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600">
              নিচে আপনার এক্সেল বা CSV ফাইলের ডাটা পেস্ট করুন অথবা ফাইল আপলোড করুন। ফরম্যাট:{' '}
              <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">
                Roll, Name, CQ, MCQ, Practical, Is_Pending
              </code>
            </p>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                CSV ডেটা টেক্সট (Direct Paste):
              </label>
              <textarea
                rows={6}
                value={csvRawText}
                onChange={(e) => setCsvRawText(e.target.value)}
                placeholder={`Roll,Student_Name,CQ_Marks,MCQ_Marks,Practical_Marks,Is_Pending\n1,"মাহফুজুর রহমান",55,22,20,NO\n2,"সুমাইয়া আক্তার",60,25,23,NO`}
                className="w-full p-3 font-mono text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 bg-slate-50"
              />
            </div>

            {csvParseError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {csvParseError}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t flex-wrap gap-2">
              <button
                onClick={handleDownloadCsvTemplate}
                className="text-xs font-bold text-emerald-800 hover:underline flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>বর্তমান রোলসহ স্যাম্পল CSV নামান</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsCsvModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  বাতিল
                </button>
                <button
                  onClick={handleApplyCsv}
                  disabled={!csvRawText.trim()}
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>টেবিলে প্রয়োগ করুন</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
