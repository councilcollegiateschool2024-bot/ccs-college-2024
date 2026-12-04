import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { SubjectConfig, SubjectMarks } from '../../types';
import { getClassNameLocalized, localizeServerMessage } from '../../data/translations';
import { localizeDigits } from '../../utils/dateUtils';
import {
  Save,
  FileSpreadsheet,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  Search,
  Check,
  BookOpen,
  Sliders,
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
    getSubjectsForClassAndExam,
    students,
    results,
    saveSubjectMarksForClass,
    saveSingleStudentSubjectMarks,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId || 'class_5');
  const [selectedExamId, setSelectedExamId] = useState<string>('exam-2026-term1');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(initialSubjectId || '');
  const [sessionYear, setSessionYear] = useState<string>('2026');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [rowInputs, setRowInputs] = useState<Record<string, RowState>>({});
  const [actionMessage, setActionMessage] = useState<{ text: string; isError?: boolean } | null>(
    null
  );
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [csvRawText, setCsvRawText] = useState('');
  const [csvParseError, setCsvParseError] = useState<string | null>(null);

  const classSubjects = useMemo(() => {
    return getSubjectsForClassAndExam(selectedClassId, selectedExamId, false);
  }, [getSubjectsForClassAndExam, selectedClassId, selectedExamId]);

  const currentSubject = useMemo(() => {
    return classSubjects.find((s) => s.id === selectedSubjectId) || classSubjects[0];
  }, [classSubjects, selectedSubjectId]);

  useEffect(() => {
    if (
      classSubjects.length > 0 &&
      (!selectedSubjectId || !classSubjects.some((s) => s.id === selectedSubjectId))
    ) {
      setSelectedSubjectId(classSubjects[0].id);
    }
  }, [classSubjects, selectedSubjectId]);

  const classStudents = useMemo(() => {
    return students
      .filter((s) => s.classId === selectedClassId && s.status === 'active')
      .sort((a, b) => a.rollNo - b.rollNo);
  }, [students, selectedClassId]);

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
          continuousAssessment:
            subMark.continuousAssessment !== undefined
              ? String(subMark.continuousAssessment)
              : '',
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

  const computeGrade = (
    total: number,
    fullMarks: number,
    passMarks: number,
    isIncomplete: boolean
  ) => {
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

  const validateRow = (row: RowState | undefined, sub: SubjectConfig) => {
    if (!row) return null;
    if (row.isIncomplete) return null;

    const cqNum = row.cq === '' ? 0 : Number(row.cq);
    const mcqNum = row.mcq === '' ? 0 : Number(row.mcq);
    const pracNum = row.practical === '' ? 0 : Number(row.practical);
    const caNum =
      row.continuousAssessment === '' || row.continuousAssessment === undefined
        ? 0
        : Number(row.continuousAssessment);
    const oralNum = row.oral === '' || row.oral === undefined ? 0 : Number(row.oral);

    if (isNaN(cqNum) || isNaN(mcqNum) || isNaN(pracNum) || isNaN(caNum) || isNaN(oralNum)) {
      return pickLang('নম্বর সঠিক সংখ্যা হতে হবে', 'Marks must be a valid number');
    }
    if (cqNum < 0 || mcqNum < 0 || pracNum < 0 || caNum < 0 || oralNum < 0) {
      return pickLang('ঋণাত্মক নম্বর গ্রহণযোগ্য নয়', 'Negative marks are not allowed');
    }
    if (sub.hasCq && sub.cqFull && cqNum > sub.cqFull) {
      return pickLang(
        `CQ নম্বর পূর্ণমান ${formatNumLoc(sub.cqFull)}-এর বেশি হতে পারবে না`,
        `CQ marks cannot exceed full marks (${sub.cqFull})`
      );
    }
    if (sub.hasMcq && sub.mcqFull && mcqNum > sub.mcqFull) {
      return pickLang(
        `MCQ নম্বর পূর্ণমান ${formatNumLoc(sub.mcqFull)}-এর বেশি হতে পারবে না`,
        `MCQ marks cannot exceed full marks (${sub.mcqFull})`
      );
    }
    if (sub.hasPractical && sub.practicalFull && pracNum > sub.practicalFull) {
      return pickLang(
        `ব্যবহারিক নম্বর পূর্ণমান ${formatNumLoc(sub.practicalFull)}-এর বেশি হতে পারবে না`,
        `Practical marks cannot exceed full marks (${sub.practicalFull})`
      );
    }
    if (
      sub.hasContinuousAssessment &&
      sub.continuousAssessmentFull &&
      caNum > sub.continuousAssessmentFull
    ) {
      return pickLang(
        `ধারাবাহিক মূল্যায়ন নম্বর পূর্ণমান ${formatNumLoc(sub.continuousAssessmentFull)}-এর বেশি হতে পারবে না`,
        `CA marks cannot exceed full marks (${sub.continuousAssessmentFull})`
      );
    }
    if (sub.hasOral && sub.oralFull && oralNum > sub.oralFull) {
      return pickLang(
        `মৌখিক নম্বর পূর্ণমান ${formatNumLoc(sub.oralFull)}-এর বেশি হতে পারবে না`,
        `Viva marks cannot exceed full marks (${sub.oralFull})`
      );
    }

    const total =
      (sub.hasCq ? cqNum : 0) +
      (sub.hasMcq ? mcqNum : 0) +
      (sub.hasPractical ? pracNum : 0) +
      (sub.hasContinuousAssessment ? caNum : 0) +
      (sub.hasOral ? oralNum : 0);

    if (total > sub.fullMarks) {
      return pickLang(
        `মোট নম্বর পূর্ণমান ${formatNumLoc(sub.fullMarks)}-এর বেশি হতে পারবে না`,
        `Total marks cannot exceed full marks (${sub.fullMarks})`
      );
    }

    return null;
  };

  const handleSaveIndividual = (studentId: string) => {
    if (!currentSubject) return;
    const row = rowInputs[studentId];
    if (!row) return;

    const error = validateRow(row, currentSubject);
    if (error) {
      setActionMessage({ text: pickLang(`ত্রুটি: ${error}`, `Error: ${error}`), isError: true });
      return;
    }

    const cq = row.cq === '' ? undefined : Number(row.cq);
    const mcq = row.mcq === '' ? undefined : Number(row.mcq);
    const practical = row.practical === '' ? undefined : Number(row.practical);
    const continuousAssessment =
      row.continuousAssessment === '' || row.continuousAssessment === undefined
        ? undefined
        : Number(row.continuousAssessment);
    const oral = row.oral === '' || row.oral === undefined ? undefined : Number(row.oral);

    const res = saveSingleStudentSubjectMarks(selectedExamId, studentId, currentSubject.id, {
      cq,
      mcq,
      practical,
      continuousAssessment,
      oral,
      isIncomplete: row.isIncomplete,
    });

    setRowInputs((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], isSaved: true },
    }));

    setActionMessage({
      text: localizeServerMessage(res.message, language),
      isError: !res.success,
    });
  };

  const handleSaveAll = () => {
    if (!currentSubject) return;

    for (const st of classStudents) {
      const row = rowInputs[st.id];
      if (
        row &&
        (row.cq ||
          row.mcq ||
          row.practical ||
          row.continuousAssessment ||
          row.oral ||
          row.isIncomplete)
      ) {
        const err = validateRow(row, currentSubject);
        if (err) {
          const stName = pickLang(st.nameBangla, st.nameEnglish);
          setActionMessage({
            text: pickLang(
              `শিক্ষার্থী রোল ${formatNumLoc(st.rollNo)} (${stName}): ${err}`,
              `Student Roll ${st.rollNo} (${stName}): ${err}`
            ),
            isError: true,
          });
          return;
        }
      }
    }

    const marksMap: Record<
      string,
      {
        cq?: number;
        mcq?: number;
        practical?: number;
        continuousAssessment?: number;
        oral?: number;
        isIncomplete?: boolean;
      }
    > = {};

    classStudents.forEach((st) => {
      const row = rowInputs[st.id];
      if (row) {
        marksMap[st.id] = {
          cq: row.cq === '' ? undefined : Number(row.cq),
          mcq: row.mcq === '' ? undefined : Number(row.mcq),
          practical: row.practical === '' ? undefined : Number(row.practical),
          continuousAssessment:
            row.continuousAssessment === '' || row.continuousAssessment === undefined
              ? undefined
              : Number(row.continuousAssessment),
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

    setRowInputs((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        next[k] = { ...next[k], isSaved: true };
      });
      return next;
    });

    setActionMessage({
      text: localizeServerMessage(res.message, language),
      isError: !res.success,
    });
  };

  const handleDownloadCsvTemplate = () => {
    if (!currentSubject) return;

    let csv = `Roll,Student_Name,CQ_Marks,MCQ_Marks,Practical_Marks,Is_Pending\n`;
    classStudents.forEach((st) => {
      const row = rowInputs[st.id];
      const stName = pickLang(st.nameBangla, st.nameEnglish);
      csv += `${st.rollNo},"${stName}",${row?.cq || ''},${row?.mcq || ''},${row?.practical || ''},${
        row?.isIncomplete ? 'YES' : 'NO'
      }\n`;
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
    URL.revokeObjectURL(url);
  };

  const handleApplyCsv = () => {
    if (!csvRawText.trim() || !currentSubject) return;
    setCsvParseError(null);

    const lines = csvRawText.trim().split(/\r?\n/);
    if (lines.length < 2) {
      setCsvParseError(
        pickLang(
          'CSV ফাইলে পর্যাপ্ত তথ্য পাওয়া যায়নি (কমপক্ষে হেডার ও ১টি রেকর্ড আবশ্যক)',
          'Insufficient CSV data (header and at least 1 record row required)'
        )
      );
      return;
    }

    const updated = { ...rowInputs };
    let successCount = 0;

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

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
        cq,
        mcq,
        practical,
        isIncomplete: isPending,
        isSaved: false,
      };
      successCount++;
    }

    setRowInputs(updated);
    setIsCsvModalOpen(false);
    setCsvRawText('');
    setActionMessage({
      text: pickLang(
        `সফল! CSV ফাইল হতে ${formatNumLoc(successCount)} জন শিক্ষার্থীর নম্বর টেবিলে লোড করা হয়েছে। এখন "সকল নম্বর সংরক্ষণ করুন" বাটনে ক্লিক করুন।`,
        `Success! Loaded marks for ${formatNumLoc(successCount)} students from CSV. Now click "Save All Marks" to save.`
      ),
      isError: false,
    });
  };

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
              {pickLang('১. শ্রেণি নির্বাচন করুন', '1. Select Class')}
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {getClassNameLocalized(c.id, language)}
                </option>
              ))}
            </select>
          </div>

          {/* Exam */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {pickLang('২. পরীক্ষা নির্বাচন করুন', '2. Select Exam')}
            </label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {pickLang(ex.nameBangla, ex.nameEnglish)} ({localizeDigits(ex.session, language)})
                </option>
              ))}
            </select>
          </div>

          {/* Session / Year */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {pickLang('৩. শিক্ষাবর্ষ', '3. Academic Year')}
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
              {pickLang('৪. বিষয় নির্বাচন করুন *', '4. Select Subject *')}
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-emerald-600 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold bg-emerald-50 text-emerald-950"
            >
              {classSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {pickLang(s.nameBangla, s.nameEnglish)} ({localizeDigits(s.code, language)}) —{' '}
                  {pickLang('পূর্ণমান:', 'Full:')} {formatNumLoc(s.fullMarks)}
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
                  {pickLang(currentSubject.nameBangla, currentSubject.nameEnglish)}
                </span>
                <span className="text-slate-500 ml-1.5">
                  • {pickLang('কোড:', 'Code:')}{' '}
                  <b className="font-mono">{localizeDigits(currentSubject.code, language)}</b>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 font-semibold text-slate-700 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-200">
                {pickLang('মোট পূর্ণমান:', 'Full Marks:')}{' '}
                <b>{formatNumLoc(currentSubject.fullMarks)}</b>
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                {pickLang('পাস নম্বর:', 'Pass Marks:')}{' '}
                <b>{formatNumLoc(currentSubject.passMarks)}</b>
              </span>
              {currentSubject.hasCq && (
                <span className="text-[11px] text-slate-600">
                  CQ: <b>{formatNumLoc(currentSubject.cqFull || 0)}</b> (
                  {pickLang('পাস:', 'Pass:')} {formatNumLoc(currentSubject.cqPass || 23)})
                </span>
              )}
              {currentSubject.hasMcq && (
                <span className="text-[11px] text-slate-600">
                  MCQ: <b>{formatNumLoc(currentSubject.mcqFull || 0)}</b> (
                  {pickLang('পাস:', 'Pass:')} {formatNumLoc(currentSubject.mcqPass || 10)})
                </span>
              )}
              {currentSubject.hasPractical && (
                <span className="text-[11px] text-slate-600">
                  {pickLang('ব্যবহারিক:', 'Practical:')}{' '}
                  <b>{formatNumLoc(currentSubject.practicalFull || 0)}</b>
                </span>
              )}

              {onNavigateToFullMarks ? (
                <button
                  type="button"
                  onClick={() => onNavigateToFullMarks(selectedClassId, currentSubject.id)}
                  className="px-2.5 py-1 bg-white hover:bg-slate-100 text-emerald-950 border border-emerald-300 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ml-auto shadow-xs"
                >
                  <Sliders className="w-3 h-3 text-emerald-800" />
                  <span>{pickLang('পূর্ণমান পরিবর্তন করুন', 'Edit Full Marks')}</span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-500 ml-auto">
                  {pickLang('পূর্ণমান পরিবর্তন: সেটিংস → বিষয় ব্যবস্থাপনা', 'Configure marks in Settings → Subject Management')}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 flex items-center justify-between text-xs text-amber-900 flex-wrap gap-2">
            <span>
              {pickLang(
                'এই শ্রেণির জন্য কোনো সক্রিয় বিষয় নির্ধারিত নেই। "সেটিংস → বিষয় ব্যবস্থাপনা → বিষয় নির্বাচন" থেকে বিষয় যুক্ত বা সক্রিয় করুন।',
                'No active subjects assigned for this class/exam. Add or activate subjects in Settings → Subject Management → Subject Selection.'
              )}
            </span>
            {onNavigateToSubjectSelection && (
              <button
                type="button"
                onClick={() => onNavigateToSubjectSelection(selectedClassId)}
                className="px-3 py-1 bg-amber-800 hover:bg-amber-900 text-white rounded-lg text-xs font-bold"
              >
                {pickLang('বিষয় নির্বাচন প্যানেলে যান', 'Go to Subject Selection')}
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
            placeholder={pickLang('রোল বা নাম দিয়ে খুঁজুন...', 'Search by roll or name...')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleDownloadCsvTemplate}
            className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5"
            title={pickLang(
              'শ্রেণির শিক্ষার্থীদের রোলসহ এক্সেল টেমপ্লেট ডাউনলোড করুন',
              'Download CSV template with student rolls'
            )}
          >
            <Download className="w-3.5 h-3.5 text-emerald-800" />
            <span>{pickLang('CSV টেমপ্লেট', 'CSV Template')}</span>
          </button>

          <button
            onClick={() => setIsCsvModalOpen(true)}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>{pickLang('CSV ইম্পোর্ট', 'CSV Import')}</span>
          </button>

          <button
            onClick={handleSaveAll}
            className="px-4 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-sm"
          >
            <Save className="w-4 h-4 text-amber-300" />
            <span>{pickLang('সকল নম্বর সংরক্ষণ করুন', 'Save All Marks')}</span>
          </button>
        </div>
      </div>

      {/* MARKS ENTRY DATA TABLE */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
              <tr>
                <th className="p-2.5 w-14 text-center">{pickLang('রোল', 'Roll')}</th>
                <th className="p-2.5 w-44">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                {currentSubject?.hasCq && (
                  <th className="p-2.5 text-center w-24">
                    {pickLang('সৃজনশীল CQ', 'Written CQ')}
                    <span className="block text-[10px] text-slate-500 font-normal">
                      {pickLang('পূর্ণমান', 'Full')} {formatNumLoc(currentSubject.cqFull || 0)}
                    </span>
                  </th>
                )}
                {currentSubject?.hasMcq && (
                  <th className="p-2.5 text-center w-24">
                    {pickLang('নৈর্ব্যক্তিক MCQ', 'MCQ')}
                    <span className="block text-[10px] text-slate-500 font-normal">
                      {pickLang('পূর্ণমান', 'Full')} {formatNumLoc(currentSubject.mcqFull || 0)}
                    </span>
                  </th>
                )}
                {currentSubject?.hasPractical && (
                  <th className="p-2.5 text-center w-24">
                    {pickLang('ব্যবহারিক', 'Practical')}
                    <span className="block text-[10px] text-slate-500 font-normal">
                      {pickLang('পূর্ণমান', 'Full')} {formatNumLoc(currentSubject.practicalFull || 0)}
                    </span>
                  </th>
                )}
                {currentSubject?.hasContinuousAssessment && (
                  <th className="p-2.5 text-center w-24">
                    {pickLang('ধারাবাহিক CA', 'Continuous CA')}
                    <span className="block text-[10px] text-slate-500 font-normal">
                      {pickLang('পূর্ণমান', 'Full')}{' '}
                      {formatNumLoc(currentSubject.continuousAssessmentFull || 0)}
                    </span>
                  </th>
                )}
                {currentSubject?.hasOral && (
                  <th className="p-2.5 text-center w-24">
                    {pickLang('মৌখিক', 'Viva')}
                    <span className="block text-[10px] text-slate-500 font-normal">
                      {pickLang('পূর্ণমান', 'Full')} {formatNumLoc(currentSubject.oralFull || 0)}
                    </span>
                  </th>
                )}
                <th className="p-2.5 text-center w-20">{pickLang('মোট নম্বর', 'Total')}</th>
                <th className="p-2.5 text-center w-24">{pickLang('গ্রেড ও জিপিএ', 'Grade & GPA')}</th>
                <th className="p-2.5 text-center w-28">{pickLang('অবস্থা', 'Pending')}</th>
                <th className="p-2.5 text-right w-24 pr-4">{pickLang('সংরক্ষণ', 'Save')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-slate-400">
                    {pickLang('কোনো শিক্ষার্থী পাওয়া যায়নি।', 'No students found.')}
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
                  const caVal =
                    row.continuousAssessment === '' || row.continuousAssessment === undefined
                      ? 0
                      : Number(row.continuousAssessment);
                  const oralVal =
                    row.oral === '' || row.oral === undefined ? 0 : Number(row.oral);
                  const total =
                    (currentSubject?.hasCq ? cqVal : 0) +
                    (currentSubject?.hasMcq ? mcqVal : 0) +
                    (currentSubject?.hasPractical ? pracVal : 0) +
                    (currentSubject?.hasContinuousAssessment ? caVal : 0) +
                    (currentSubject?.hasOral ? oralVal : 0);

                  const { grade, gpa } = computeGrade(
                    total,
                    currentSubject?.fullMarks || 100,
                    currentSubject?.passMarks || 33,
                    row.isIncomplete
                  );

                  const validationErr = currentSubject ? validateRow(row, currentSubject) : null;
                  const stDisplayName = pickLang(student.nameBangla, student.nameEnglish);

                  return (
                    <tr
                      key={student.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        validationErr ? 'bg-rose-50/40' : ''
                      }`}
                    >
                      <td className="p-2.5 text-center font-mono font-bold text-slate-900">
                        {formatNumLoc(student.rollNo)}
                      </td>

                      <td className="p-2.5">
                        <div className="font-bold text-slate-900">{stDisplayName}</div>
                        <div className="text-[10px] text-slate-500">
                          {localizeDigits(student.admissionNo, language)}
                        </div>
                      </td>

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
                              currentSubject.practicalFull &&
                              Number(row.practical) > currentSubject.practicalFull
                                ? 'border-rose-500 bg-rose-50 text-rose-700'
                                : 'border-slate-300'
                            }`}
                            placeholder="0"
                          />
                        </td>
                      )}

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
                              currentSubject.continuousAssessmentFull &&
                              Number(row.continuousAssessment) >
                                currentSubject.continuousAssessmentFull
                                ? 'border-rose-500 bg-rose-50 text-rose-700'
                                : 'border-slate-300'
                            }`}
                            placeholder="0"
                          />
                        </td>
                      )}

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

                      <td className="p-2.5 text-center font-mono font-black text-sm text-slate-900">
                        {row.isIncomplete ? (
                          <span className="text-slate-400 font-normal text-xs">—</span>
                        ) : (
                          formatNumLoc(total)
                        )}
                      </td>

                      <td className="p-2.5 text-center">
                        {row.isIncomplete ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900">
                            {pickLang('পেন্ডিং', 'Pending')}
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
                              {formatNumLoc(gpa, 2)}
                            </span>
                          </div>
                        )}
                      </td>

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
                          <span>{pickLang('অসম্পূর্ণ', 'Incomplete')}</span>
                        </label>
                      </td>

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
                              <span>{pickLang('সংরক্ষিত', 'Saved')}</span>
                            </>
                          ) : (
                            <>
                              <Save className="w-3 h-3 text-amber-300" />
                              <span>{pickLang('সেভ', 'Save')}</span>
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
                  {pickLang('CSV ফাইল থেকে নম্বর ইম্পোর্ট করুন', 'Import Marks from CSV')}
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
              {pickLang(
                'নিচে আপনার এক্সেল বা CSV ফাইলের ডেটা পেস্ট করুন। ফরম্যাট:',
                'Paste your Excel or CSV data below. Format:'
              )}{' '}
              <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">
                Roll, Name, CQ, MCQ, Practical, Is_Pending
              </code>
            </p>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                {pickLang('CSV ডেটা পেস্ট করুন:', 'Paste CSV Data:')}
              </label>
              <textarea
                rows={6}
                value={csvRawText}
                onChange={(e) => setCsvRawText(e.target.value)}
                placeholder={pickLang(
                  'Roll,Student_Name,CQ_Marks,MCQ_Marks,Practical_Marks,Is_Pending\n1,"মাহফুজুর রহমান",55,22,20,NO\n2,"সুমাইয়া আক্তার",60,25,23,NO',
                  'Roll,Student_Name,CQ_Marks,MCQ_Marks,Practical_Marks,Is_Pending\n1,"Mahfuzur Rahman",55,22,20,NO\n2,"Sumaiya Akter",60,25,23,NO'
                )}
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
                <span>{pickLang('বর্তমান রোলসহ স্যাম্পল CSV নামান', 'Download Sample CSV')}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsCsvModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  onClick={handleApplyCsv}
                  disabled={!csvRawText.trim()}
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{pickLang('টেবিলে প্রয়োগ করুন', 'Apply to Table')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
