import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ClassRoutineItem, ExamRoutineItem, OfficialExamType, ExamRoutineSlot } from '../types';
import { OfficialLogo } from '../components/OfficialLogo';
import { SchoolHeader } from '../components/SchoolHeader';
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  Printer,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  UserCheck,
  Building2,
  CalendarDays,
  ShieldAlert,
  Sparkles,
  Download,
  Check,
  AlertTriangle,
  Users,
  Layers,
  FileCheck,
} from 'lucide-react';
import { formatTime12Hour, isWeeklyHolidayDate } from '../utils/dateUtils';

export const RoutinesScreen: React.FC = () => {
  const {
    classes,
    subjects,
    teachers,
    exams,
    classRoutines,
    examRoutines,
    addClassRoutineItem,
    removeClassRoutineItem,
    addExamRoutineItem,
    removeExamRoutineItem,
    currentRole,
    schoolInfo,
    language,
    autoGenerateClassRoutine,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<'class_routine' | 'exam_routine' | 'auto_generator'>('class_routine');
  const [selectedClassId, setSelectedClassId] = useState<string>('class_6');
  const [selectedDay, setSelectedDay] = useState<string>('Saturday');
  const [isAddClassModalOpen, setIsAddClassModalOpen] = useState(false);
  const [isAddExamModalOpen, setIsAddExamModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // New Class Routine Item Form
  const [periodNumber, setPeriodNumber] = useState<number>(1);
  const [startTime, setStartTime] = useState<string>('08:30');
  const [endTime, setEndTime] = useState<string>('09:15');
  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.id || '');
  const [teacherId, setTeacherId] = useState<string>(teachers[0]?.id || '');
  const [roomNo, setRoomNo] = useState<string>('Room 101');

  // New Exam Routine Item Form
  const [selectedExamId, setSelectedExamId] = useState<string>(exams[0]?.id || '');
  const [examDate, setExamDate] = useState<string>('2026-11-15');
  const [examStartTime, setExamStartTime] = useState<string>('10:00 AM');
  const [examEndTime, setExamEndTime] = useState<string>('01:00 PM');
  const [examSubjectId, setExamSubjectId] = useState<string>(subjects[0]?.id || '');
  const [examRoomNo, setExamRoomNo] = useState<string>('Hall 1');
  const [invigilatorTeacherId, setInvigilatorTeacherId] = useState<string>(teachers[0]?.id || '');

  // ==========================================
  // AUTOMATIC EXAM ROUTINE GENERATOR STATE
  // ==========================================
  const OFFICIAL_EXAM_TYPES: Array<{ id: OfficialExamType; bn: string }> = [
    { id: '1st Terminal Examination', bn: '১ম সাময়িক পরীক্ষা ২০২৬' },
    { id: '2nd Terminal Examination', bn: '২য় সাময়িক পরীক্ষা ২০২৬' },
    { id: 'Pre-test Examination', bn: 'প্রাক-নির্বাচনী পরীক্ষা ২০২৬' },
    { id: 'Final Examination', bn: 'বার্ষিক ও চূড়ান্ত পরীক্ষা ২০২৬' },
  ];

  const OFFICIAL_10_SUBJECTS = [
    { id: 'sub-bangla', nameBn: 'বাংলা (Bangla)', code: '101' },
    { id: 'sub-english', nameBn: 'ইংরেজি (English)', code: '107' },
    { id: 'sub-math', nameBn: 'গণিত (Mathematics)', code: '109' },
    { id: 'sub-science', nameBn: 'বিজ্ঞান (Science)', code: '127' },
    { id: 'sub-bgs', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয় (BGS)', code: '150' },
    { id: 'sub-religion', nameBn: 'ইসলাম ও নৈতিক শিক্ষা (Moral Ed)', code: '111' },
    { id: 'sub-gk', nameBn: 'সাধারণ জ্ঞান (General Knowledge)', code: '112' },
    { id: 'sub-arts', nameBn: 'চারু ও কারুকলা (Arts)', code: '148' },
    { id: 'sub-arabic', nameBn: 'আরবি (Arabic)', code: '134' },
    { id: 'sub-ict', nameBn: 'কম্পিউটার শিক্ষা ও আইসিটি (ICT)', code: '154' },
  ];

  const [genExamType, setGenExamType] = useState<OfficialExamType>('1st Terminal Examination');
  const [genStartDate, setGenStartDate] = useState<string>('2026-11-15');
  const [genStartTime, setGenStartTime] = useState<string>('10:00 AM');
  const [genDurationMinutes, setGenDurationMinutes] = useState<number>(150); // 2 hours 30 mins
  const [genSelectedClasses, setGenSelectedClasses] = useState<string[]>(classes.map((c) => c.id));
  const [genSelectedSubjects, setGenSelectedSubjects] = useState<string[]>(
    OFFICIAL_10_SUBJECTS.map((s) => s.id)
  );

  const [generatedDraftSlots, setGeneratedDraftSlots] = useState<ExamRoutineSlot[]>([]);
  const [generatorStatus, setGeneratorStatus] = useState<'idle' | 'draft' | 'published'>('idle');
  const [routineConflicts, setRoutineConflicts] = useState<string[]>([]);

  const regularDays = [
    { key: 'Saturday', bn: 'শনিবার' },
    { key: 'Sunday', bn: 'রবিবার' },
    { key: 'Monday', bn: 'সোমবার' },
    { key: 'Tuesday', bn: 'মঙ্গলবার' },
    { key: 'Wednesday', bn: 'বুধবার' },
    { key: 'Thursday', bn: 'বৃহস্পতিবার' },
  ];

  const currentClass = classes.find((c) => c.id === selectedClassId) || classes[0];
  const filteredClassRoutines = classRoutines
    .filter((r) => r.classId === selectedClassId)
    .sort((a, b) => (a.periodNumber || a.period) - (b.periodNumber || b.period));

  const filteredExamRoutines = examRoutines
    .filter((r) => r.examId === selectedExamId && r.classId === selectedClassId)
    .sort((a, b) => a.date.localeCompare(b.date));

  const handleCreateClassRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const sub = subjects.find((s) => s.id === subjectId);
    const tch = teachers.find((t) => t.id === teacherId);

    if (!sub || !tch) {
      setErrorMessage('বিষয় ও শিক্ষক সঠিকভাবে নির্বাচন করুন।');
      return;
    }

    const res = addClassRoutineItem({
      classId: selectedClassId,
      section: 'A',
      dayOfWeek: selectedDay as any,
      period: Number(periodNumber),
      periodNumber: Number(periodNumber),
      startTime,
      endTime,
      subjectId,
      subjectName: sub.nameBangla,
      teacherId,
      teacherName: tch.nameBangla,
      roomNo,
    });

    if (res.success) {
      setIsAddClassModalOpen(false);
      setSuccessToast(res.message);
      setTimeout(() => setSuccessToast(null), 4000);
    } else {
      setErrorMessage(res.message);
    }
  };

  const handleCreateExamRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const sub = subjects.find((s) => s.id === examSubjectId);
    const tch = teachers.find((t) => t.id === invigilatorTeacherId);

    if (!sub) {
      setErrorMessage('বিষয় নির্বাচন করুন।');
      return;
    }

    const res = addExamRoutineItem({
      examId: selectedExamId,
      classId: selectedClassId,
      date: examDate,
      dayName: new Date(examDate).toLocaleDateString('bn-BD', { weekday: 'long' }),
      startTime: examStartTime,
      endTime: examEndTime,
      subjectId: examSubjectId,
      subjectName: sub.nameBangla,
      roomNo: examRoomNo,
      invigilatorTeacherId,
      invigilatorTeacherName: tch ? tch.nameBangla : undefined,
    });

    if (res.success) {
      setIsAddExamModalOpen(false);
      setSuccessToast(res.message);
      setTimeout(() => setSuccessToast(null), 4000);
    } else {
      setErrorMessage(res.message);
    }
  };

  // ==========================================
  // AUTOMATIC EXAM ROUTINE GENERATOR LOGIC
  // ==========================================
  const handleGenerateAutomatedRoutine = () => {
    if (!genStartDate) {
      alert('অনুগ্রহ করে পরীক্ষার শুরুর তারিখ নির্বাচন করুন।');
      return;
    }

    if (genSelectedClasses.length === 0) {
      alert('অনুগ্রহ করে অন্তত একটি শ্রেণি নির্বাচন করুন।');
      return;
    }

    if (genSelectedSubjects.length === 0) {
      alert('অনুগ্রহ করে অন্তত একটি বিষয় নির্বাচন করুন।');
      return;
    }

    // Calculate end time
    const [startHStr, rest] = genStartTime.split(':');
    const [startMStr, ampm] = rest.split(' ');
    let startH = parseInt(startHStr, 10);
    const startM = parseInt(startMStr, 10);
    if (ampm === 'PM' && startH !== 12) startH += 12;
    if (ampm === 'AM' && startH === 12) startH = 0;

    const totalStartMinutes = startH * 60 + startM;
    const totalEndMinutes = totalStartMinutes + genDurationMinutes;
    let endH = Math.floor(totalEndMinutes / 60);
    const endM = totalEndMinutes % 60;
    const endAmpm = endH >= 12 ? 'PM' : 'AM';
    endH = endH % 12 || 12;
    const calculatedEndTime = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')} ${endAmpm}`;

    // Generate slots: 1 subject per exam day per class, STRICTLY avoiding Fridays
    const generatedSlots: ExamRoutineSlot[] = [];
    const chosenSubjects = OFFICIAL_10_SUBJECTS.filter((s) => genSelectedSubjects.includes(s.id));

    let currentDate = new Date(genStartDate);
    const dayNamesBn = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

    chosenSubjects.forEach((subj, subjIdx) => {
      // If current day is Friday (day 5), skip to Saturday (add 1 day)
      while (currentDate.getDay() === 5) {
        currentDate.setDate(currentDate.getDate() + 1);
      }

      const dateStr = currentDate.toISOString().split('T')[0];
      const dayBn = dayNamesBn[currentDate.getDay()];

      genSelectedClasses.forEach((clsId, clsIdx) => {
        const assignedTeacher = teachers[clsIdx % teachers.length];
        const assignedRoom = clsIdx < 4 ? `Hall ${clsIdx + 1}` : `Room ${100 + clsIdx}`;

        generatedSlots.push({
          id: `gen-slot-${clsId}-${subj.id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          examType: genExamType,
          classId: clsId,
          subjectId: subj.id,
          subjectName: subj.nameBn,
          date: dateStr,
          dayName: dayBn,
          startTime: genStartTime,
          endTime: calculatedEndTime,
          roomNo: assignedRoom,
          invigilatorTeacherId: assignedTeacher?.id,
          invigilatorName: assignedTeacher?.nameBangla,
        });
      });

      // Advance to next day for next subject
      currentDate.setDate(currentDate.getDate() + 1);
      while (currentDate.getDay() === 5) {
        // Strictly avoid Friday
        currentDate.setDate(currentDate.getDate() + 1);
      }
    });

    // Run conflict detection on generated slots
    const conflicts: string[] = [];

    // 1. Check for Friday violation
    const fridaySlots = generatedSlots.filter((s) => isWeeklyHolidayDate(s.date, ['Friday']));
    if (fridaySlots.length > 0) {
      conflicts.push(`সতর্কতা: ${fridaySlots.length}টি পরীক্ষা শুক্রবারে পড়েছে! এটি অটো-এড়িয়ে যাওয়া উচিত।`);
    }

    // 2. Check for duplicate subjects per class
    genSelectedClasses.forEach((cId) => {
      const classSlots = generatedSlots.filter((s) => s.classId === cId);
      const subSet = new Set<string>();
      classSlots.forEach((s) => {
        if (subSet.has(s.subjectId)) {
          conflicts.push(`শ্রেণি ${cId} এ একই বিষয় (${s.subjectName}) একাধিকবার নির্ধারিত হয়েছে।`);
        }
        subSet.add(s.subjectId);
      });
    });

    setGeneratedDraftSlots(generatedSlots);
    setRoutineConflicts(conflicts);
    setGeneratorStatus('draft');
  };

  // Headteacher Approval & Publication
  const handleApproveAndPublish = () => {
    if (currentRole !== 'headteacher') {
      alert('অনুমোদনের ক্ষমতা শুধুমাত্র প্রধান শিক্ষক (Md. Sohel Rana) এর জন্য সংরক্ষিত।');
      return;
    }

    // Save into actual exam routines
    generatedDraftSlots.forEach((slot) => {
      addExamRoutineItem({
        examId: selectedExamId,
        classId: slot.classId,
        date: slot.date,
        dayName: slot.dayName,
        startTime: slot.startTime,
        endTime: slot.endTime,
        subjectId: slot.subjectId,
        subjectName: slot.subjectName,
        roomNo: slot.roomNo,
        invigilatorTeacherId: slot.invigilatorTeacherId,
        invigilatorTeacherName: slot.invigilatorName,
      });
    });

    setGeneratorStatus('published');
    setSuccessToast(
      'প্রধান শিক্ষক কর্তৃক স্বয়ংক্রিয় পরীক্ষার রুটিন সফলভাবে অনুমোদিত ও প্রকাশিত হয়েছে!'
    );
    setTimeout(() => setSuccessToast(null), 5000);
  };

  // Download Routine HTML
  const handleDownloadRoutineHtml = () => {
    const routineRows = generatedDraftSlots
      .map(
        (s) => `
      <tr>
        <td style="border: 1px solid #ccc; padding: 6px; text-align: center;">${s.date} (${s.dayName})</td>
        <td style="border: 1px solid #ccc; padding: 6px; text-align: center;">${s.startTime} - ${s.endTime}</td>
        <td style="border: 1px solid #ccc; padding: 6px;"><b>${classes.find((c) => c.id === s.classId)?.nameBangla || s.classId}</b></td>
        <td style="border: 1px solid #ccc; padding: 6px;"><b>${s.subjectName}</b></td>
        <td style="border: 1px solid #ccc; padding: 6px; text-align: center;">${s.roomNo}</td>
        <td style="border: 1px solid #ccc; padding: 6px;">${s.invigilatorName || 'অনির্ধারিত'}</td>
      </tr>
    `
      )
      .join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="utf-8">
        <title>পরীক্ষার সময়সূচি - ${schoolInfo.nameEnglish}</title>
        <style>
          body { font-family: sans-serif; padding: 24px; color: #1e293b; }
          .header { text-align: center; border-bottom: 2px solid #065f46; padding-bottom: 12px; margin-bottom: 16px; }
          h1 { margin: 0; color: #065f46; font-size: 20px; }
          h2 { margin: 4px 0; color: #1e293b; font-size: 15px; }
          p { margin: 2px 0; font-size: 12px; color: #475569; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 12px; }
          th { background: #f1f5f9; padding: 8px; border: 1px solid #cbd5e1; }
          .footer { margin-top: 36px; display: flex; justify-content: space-between; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${schoolInfo.nameBangla}</h1>
          <h2>${schoolInfo.nameEnglish}</h2>
          <p>বিদ্যালয় কোড: ${schoolInfo.schoolCode} • EMIS: ${schoolInfo.emisCode} • ১নং ধর্মগড়, রাণীশংকৈল, ঠাকুরগাঁও</p>
          <h3 style="margin-top: 8px; color: #0f766e;">${genExamType} সময়সূচি (Exam Routine 2026)</h3>
        </div>
        <table>
          <thead>
            <tr>
              <th>তারিখ ও বার</th>
              <th>সময়</th>
              <th>শ্রেণি</th>
              <th>বিষয়</th>
              <th>কক্ষ</th>
              <th>দায়িত্বরত শিক্ষক</th>
            </tr>
          </thead>
          <tbody>
            ${routineRows}
          </tbody>
        </table>
        <div class="footer" style="margin-top: 40px; display: flex; justify-content: space-between;">
          <div style="text-align: center; width: 150px; border-top: 1px solid #333; padding-top: 4px;">রুটিন সমন্বয়কারী</div>
          <div style="text-align: center; width: 220px; border-top: 1px solid #333; padding-top: 4px;">
            <b>${schoolInfo.headteacherNameBangla} (${schoolInfo.headteacherNameEnglish})</b><br>
            প্রধান শিক্ষক • কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ
          </div>
        </div>
      </body>
      </html>
    `;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Exam-Routine-${genExamType.replace(/\s+/g, '-')}-2026.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Printable Sheet for Class Routine & Exam Routine */}
      <div className="hidden print:block font-['Hind_Siliguri',sans-serif] p-6 text-slate-900 bg-white">
        <SchoolHeader
          variant="document"
          logoSize={52}
          title={
            activeTab === 'class_routine'
              ? `শ্রেণি পাঠদান রুটিন (Class Routine 2026) — শ্রেণি: ${currentClass?.nameBangla || ''}`
              : `পরীক্ষার সময়সূচি (${genExamType} 2026)`
          }
          subtitle={`শিক্ষাবর্ষ: ২০২৬ • কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ • কোড: ${schoolInfo.schoolCode} • EMIS: ${schoolInfo.emisCode}`}
        />

        {activeTab === 'class_routine' ? (
          <table className="w-full text-xs border-collapse border border-slate-400">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-bold">
                <th className="border border-slate-400 p-2">বার (Day)</th>
                <th className="border border-slate-400 p-2">পিরিয়ড ১ (08:30-09:15)</th>
                <th className="border border-slate-400 p-2">পিরিয়ড ২ (09:15-10:00)</th>
                <th className="border border-slate-400 p-2">পিরিয়ড ৩ (10:00-10:45)</th>
                <th className="border border-slate-400 p-2">টিফিন (10:45-11:15)</th>
                <th className="border border-slate-400 p-2">পিরিয়ড ৪ (11:15-12:00)</th>
                <th className="border border-slate-400 p-2">পিরিয়ড ৫ (12:00-12:45)</th>
                <th className="border border-slate-400 p-2">পিরিয়ড ৬ (12:45-01:30)</th>
              </tr>
            </thead>
            <tbody>
              {regularDays.map((d) => {
                const dayItems = filteredClassRoutines.filter((r) => r.dayOfWeek === d.key);
                return (
                  <tr key={d.key} className="text-center">
                    <td className="border border-slate-400 p-2 font-bold bg-slate-50">{d.bn}</td>
                    {[1, 2, 3].map((pNum) => {
                      const item = dayItems.find((r) => (r.periodNumber ?? r.period) === pNum);
                      return (
                        <td key={pNum} className="border border-slate-400 p-2">
                          {item ? (
                            <div>
                              <div className="font-bold text-slate-900">{item.subjectName}</div>
                              <div className="text-[10px] text-slate-600">{item.teacherName}</div>
                              <div className="text-[9px] text-slate-500 font-mono">{item.roomNo}</div>
                            </div>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="border border-slate-400 p-2 font-bold bg-amber-50 text-amber-900 text-[10px]">
                      বিরতি
                    </td>
                    {[4, 5, 6].map((pNum) => {
                      const item = dayItems.find((r) => (r.periodNumber ?? r.period) === pNum);
                      return (
                        <td key={pNum} className="border border-slate-400 p-2">
                          {item ? (
                            <div>
                              <div className="font-bold text-slate-900">{item.subjectName}</div>
                              <div className="text-[10px] text-slate-600">{item.teacherName}</div>
                              <div className="text-[9px] text-slate-500 font-mono">{item.roomNo}</div>
                            </div>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              <tr className="bg-rose-50 text-rose-800 font-bold text-center">
                <td className="border border-slate-400 p-2">শুক্রবার</td>
                <td colSpan={7} className="border border-slate-400 p-2">
                  সাপ্তাহিক ছুটি (Weekly Holiday - School Closed)
                </td>
              </tr>
            </tbody>
          </table>
        ) : (
          <table className="w-full text-xs border-collapse border border-slate-400">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-bold">
                <th className="border border-slate-400 p-2">তারিখ ও বার</th>
                <th className="border border-slate-400 p-2">সময়</th>
                <th className="border border-slate-400 p-2">শ্রেণি</th>
                <th className="border border-slate-400 p-2">বিষয়</th>
                <th className="border border-slate-400 p-2">কক্ষ নং</th>
                <th className="border border-slate-400 p-2">দায়িত্বরত শিক্ষক</th>
              </tr>
            </thead>
            <tbody>
              {(generatedDraftSlots.length > 0 ? generatedDraftSlots : filteredExamRoutines).map((ex) => (
                <tr key={ex.id} className="text-center">
                  <td className="border border-slate-400 p-2 font-mono">
                    {ex.date} ({ex.dayName})
                  </td>
                  <td className="border border-slate-400 p-2 font-mono">
                    {ex.startTime} - {ex.endTime}
                  </td>
                  <td className="border border-slate-400 p-2 font-bold">
                    {classes.find((c) => c.id === ex.classId)?.nameBangla || ex.classId}
                  </td>
                  <td className="border border-slate-400 p-2 font-bold">{ex.subjectName}</td>
                  <td className="border border-slate-400 p-2 font-mono">{ex.roomNo}</td>
                  <td className="border border-slate-400 p-2">
                    {(ex as any).invigilatorName || (ex as any).invigilatorTeacherName || 'অনির্ধারিত'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="mt-8 flex justify-between items-end pt-6 text-xs text-slate-700">
          <div className="text-center">
            <div className="border-t border-slate-600 w-36 pt-1">রুটিন সমন্বয়কারী</div>
          </div>
          <div className="text-center">
            <div className="font-serif font-bold text-slate-900">
              {schoolInfo.headteacherNameEnglish} ({schoolInfo.headteacherNameBangla})
            </div>
            <div className="border-t border-slate-600 w-48 pt-1 font-semibold">
              প্রধান শিক্ষক (Headteacher)
            </div>
          </div>
        </div>
      </div>

      {/* Screen Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-800" />
            <span>ক্লাস ও পরীক্ষার রুটিন ব্যবস্থাপনা (Routines & Schedules)</span>
          </h1>
          <p className="text-xs text-slate-500">
            কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ • কোড: {schoolInfo.schoolCode} • EMIS: {schoolInfo.emisCode} • প্রধান শিক্ষক: {schoolInfo.headteacherNameBangla}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handlePrint}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 border border-slate-300 shadow-xs"
          >
            <Printer className="w-4 h-4 text-emerald-800" />
            <span>প্রিন্ট রুটিন</span>
          </button>

          {activeTab === 'auto_generator' && generatedDraftSlots.length > 0 && (
            <button
              onClick={handleDownloadRoutineHtml}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold flex items-center gap-1.5 border border-slate-300 shadow-xs"
            >
              <Download className="w-4 h-4 text-emerald-700" />
              <span>ডাউনলোড HTML</span>
            </button>
          )}

          {currentRole === 'headteacher' && (
            activeTab === 'class_routine' ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const res = autoGenerateClassRoutine(selectedClassId, 'A');
                    setSuccessToast(res.message);
                    setTimeout(() => setSuccessToast(null), 5000);
                  }}
                  className="px-3.5 py-1.5 bg-indigo-700 hover:bg-indigo-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>অটো ক্লাস রুটিন জেনারেটর (Auto)</span>
                </button>
                <button
                  onClick={() => {
                    setErrorMessage(null);
                    setIsAddClassModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-4 h-4 text-amber-300" />
                  <span>নতুন ক্লাস পিরিয়ড যোগ</span>
                </button>
              </div>
            ) : activeTab === 'exam_routine' ? (
              <button
                onClick={() => {
                  setErrorMessage(null);
                  setIsAddExamModalOpen(true);
                }}
                className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
              >
                <Plus className="w-4 h-4 text-amber-300" />
                <span>পরীক্ষার সূচি যোগ</span>
              </button>
            ) : null
          )}
        </div>
      </div>

      {/* Notification Toast */}
      {successToast && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs flex items-center gap-2 shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 bg-white p-1 rounded-xl shadow-xs no-print flex-wrap">
        <button
          onClick={() => setActiveTab('class_routine')}
          className={`flex-1 min-w-[140px] py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'class_routine'
              ? 'bg-emerald-800 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>শ্রেণিভিত্তিক সাপ্তাহিক রুটিন</span>
        </button>

        <button
          onClick={() => setActiveTab('exam_routine')}
          className={`flex-1 min-w-[140px] py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'exam_routine'
              ? 'bg-emerald-800 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>বিদ্যমান পরীক্ষার রুটিন</span>
        </button>

        <button
          onClick={() => setActiveTab('auto_generator')}
          className={`flex-1 min-w-[160px] py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'auto_generator'
              ? 'bg-emerald-800 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>স্বয়ংক্রিয় পরীক্ষার রুটিন প্রস্তুতকারক</span>
        </button>
      </div>

      {/* TAB 1: Class Routine Weekly Matrix */}
      {activeTab === 'class_routine' && (
        <div className="space-y-4">
          {/* Class Selector */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between gap-3 flex-wrap no-print">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-700">শ্রেণি নির্বাচন:</span>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="p-1.5 text-xs font-bold bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameBangla} ({c.nameEnglish})
                  </option>
                ))}
              </select>
            </div>
            <div className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
              সময়সূচি: সকাল ০৮:০০ - দুপুর ০৩:০০ • শুক্রবার সাপ্তাহিক ছুটি
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden no-print">
            <div className="p-3 bg-slate-50 border-b flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-900">
                {currentClass?.nameBangla} — সাপ্তাহিক ক্লাস সময়সূচি (শনিবার থেকে বৃহস্পতিবার)
              </h2>
              <span className="text-[11px] text-slate-500">
                মোট নির্ধারিত পিরিয়ড: <b>{filteredClassRoutines.length}</b> টি
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                  <tr>
                    <th className="p-3 w-28 text-left">বার (Day)</th>
                    <th className="p-3 text-center">পিরিয়ড ১</th>
                    <th className="p-3 text-center">পিরিয়ড ২</th>
                    <th className="p-3 text-center">পিরিয়ড ৩</th>
                    <th className="p-3 text-center bg-amber-100/60 w-20">টিফিন</th>
                    <th className="p-3 text-center">পিরিয়ড ৪</th>
                    <th className="p-3 text-center">পিরিয়ড ৫</th>
                    <th className="p-3 text-center">পিরিয়ড ৬</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {regularDays.map((d) => {
                    const dayItems = filteredClassRoutines.filter((r) => r.dayOfWeek === d.key);
                    return (
                      <tr key={d.key} className="hover:bg-slate-50/70">
                        <td className="p-3 font-bold text-slate-900 bg-slate-50 border-r">{d.bn}</td>
                        {[1, 2, 3].map((pNum) => {
                          const item = dayItems.find((r) => (r.periodNumber ?? r.period) === pNum);
                          return (
                            <td key={pNum} className="p-2.5 text-center border-r align-top">
                              {item ? (
                                <div className="p-2 bg-emerald-50/80 rounded-lg border border-emerald-200 text-left relative group">
                                  <div className="font-bold text-emerald-950 text-xs truncate">
                                    {item.subjectName}
                                  </div>
                                  <div className="text-[10px] text-emerald-800 truncate">{item.teacherName}</div>
                                  <div className="text-[9px] text-slate-500 font-mono mt-0.5 flex items-center justify-between">
                                    <span>
                                      {item.startTime} - {item.endTime}
                                    </span>
                                    <span className="bg-white px-1 rounded">{item.roomNo}</span>
                                  </div>
                                  {currentRole === 'headteacher' && (
                                    <button
                                      onClick={() => removeClassRoutineItem(item.id)}
                                      title="পিরিয়ড মুছুন"
                                      className="opacity-0 group-hover:opacity-100 absolute top-1 right-1 p-1 text-rose-600 hover:bg-rose-100 rounded transition-opacity"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-300 text-[11px]">-</span>
                              )}
                            </td>
                          );
                        })}

                        {/* Tiffin Break */}
                        <td className="p-2 text-center bg-amber-50/60 border-r align-middle">
                          <span className="text-[10px] font-bold text-amber-800 block">১০:৪৫ - ১১:১৫</span>
                          <span className="text-[9px] text-amber-600">বিরতি</span>
                        </td>

                        {[4, 5, 6].map((pNum) => {
                          const item = dayItems.find((r) => (r.periodNumber ?? r.period) === pNum);
                          return (
                            <td key={pNum} className="p-2.5 text-center border-r align-top">
                              {item ? (
                                <div className="p-2 bg-emerald-50/80 rounded-lg border border-emerald-200 text-left relative group">
                                  <div className="font-bold text-emerald-950 text-xs truncate">
                                    {item.subjectName}
                                  </div>
                                  <div className="text-[10px] text-emerald-800 truncate">{item.teacherName}</div>
                                  <div className="text-[9px] text-slate-500 font-mono mt-0.5 flex items-center justify-between">
                                    <span>
                                      {item.startTime} - {item.endTime}
                                    </span>
                                    <span className="bg-white px-1 rounded">{item.roomNo}</span>
                                  </div>
                                  {currentRole === 'headteacher' && (
                                    <button
                                      onClick={() => removeClassRoutineItem(item.id)}
                                      title="পিরিয়ড মুছুন"
                                      className="opacity-0 group-hover:opacity-100 absolute top-1 right-1 p-1 text-rose-600 hover:bg-rose-100 rounded transition-opacity"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-300 text-[11px]">-</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}

                  {/* Friday Holiday Notice Row */}
                  <tr className="bg-rose-50/50">
                    <td className="p-3 font-bold text-rose-900 bg-rose-100/50 border-r">শুক্রবার</td>
                    <td colSpan={7} className="p-3 text-center font-bold text-rose-700 text-xs">
                      🚫 সাপ্তাহিক ছুটির দিন (Official Weekly Holiday) — বিদ্যালয় সম্পূর্ণ বন্ধ থাকবে।
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Existing Exam Routine */}
      {activeTab === 'exam_routine' && (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between gap-3 flex-wrap no-print">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700">শ্রেণি:</span>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="p-1.5 text-xs font-bold bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBangla}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700">পরীক্ষা:</span>
                <select
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  className="p-1.5 text-xs font-bold bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600"
                >
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.nameBangla}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="text-xs text-slate-500">
              মোট পরীক্ষার বিষয়: <b>{filteredExamRoutines.length}</b> টি
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden no-print">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                  <tr>
                    <th className="p-3 text-left">তারিখ ও বার</th>
                    <th className="p-3 text-center">পরীক্ষার সময়</th>
                    <th className="p-3 text-left">বিষয়</th>
                    <th className="p-3 text-center">কক্ষ নম্বর</th>
                    <th className="p-3 text-left">দায়িত্বরত পরিদর্শক</th>
                    {currentRole === 'headteacher' && <th className="p-3 text-center w-16">একশন</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExamRoutines.length > 0 ? (
                    filteredExamRoutines.map((ex) => (
                      <tr key={ex.id} className="hover:bg-slate-50">
                        <td className="p-3 font-mono font-bold text-slate-800">
                          {ex.date} <span className="text-slate-500 font-normal">({ex.dayName})</span>
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-emerald-800">
                          {ex.startTime} - {ex.endTime}
                        </td>
                        <td className="p-3 font-bold text-slate-900">{ex.subjectName}</td>
                        <td className="p-3 text-center font-mono font-bold">{ex.roomNo}</td>
                        <td className="p-3 text-slate-700">{ex.invigilatorTeacherName || 'অনির্ধারিত'}</td>
                        {currentRole === 'headteacher' && (
                          <td className="p-3 text-center">
                            <button
                              onClick={() => removeExamRoutineItem(ex.id)}
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                              title="পরীক্ষার সূচি মুছুন"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400">
                        এই শ্রেণির জন্য কোনো পরীক্ষার সূচি পাওয়া যায়নি। স্বয়ংক্রিয় জেনারেটর ব্যবহার করে সূচি তৈরি করুন।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AUTOMATIC EXAM ROUTINE GENERATOR */}
      {activeTab === 'auto_generator' && (
        <div className="space-y-5">
          {/* Generator Configuration Panel */}
          <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-4 no-print">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-700" />
                  <span>স্বয়ংক্রিয় পরীক্ষার রুটিন কনফিগারেশন (10 Subjects & 12 Classes)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ব্যবহারকারীর নির্ধারিত শুরুর তারিখ, ১০টি বিষয় এবং ১২টি শ্রেণির জন্য সংঘাতহীন সময়সূচি স্বয়ংক্রিয়ভাবে তৈরি করুন (শুক্রবার ব্যতিরেকে)।
                </p>
              </div>
              <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2.5 py-1 rounded-full border border-emerald-200">
                Friday Auto-Skip
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              {/* Exam Type Selector (4 Types) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  পরীক্ষার ধরন (Exam Type)*
                </label>
                <select
                  value={genExamType}
                  onChange={(e) => setGenExamType(e.target.value as OfficialExamType)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-bold"
                >
                  {OFFICIAL_EXAM_TYPES.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.bn}
                    </option>
                  ))}
                </select>
              </div>

              {/* Exam Start Date (Required) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  পরীক্ষা শুরুর তারিখ (Start Date)*
                </label>
                <input
                  type="date"
                  required
                  value={genStartDate}
                  onChange={(e) => setGenStartDate(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono font-bold"
                />
              </div>

              {/* Start Time */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  প্রতিদিনের শুরুর সময়
                </label>
                <input
                  type="text"
                  value={genStartTime}
                  onChange={(e) => setGenStartTime(e.target.value)}
                  placeholder="10:00 AM"
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-bold"
                />
              </div>

              {/* Duration */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  পরীক্ষার স্থায়িত্ব (Duration)
                </label>
                <select
                  value={genDurationMinutes}
                  onChange={(e) => setGenDurationMinutes(Number(e.target.value))}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-bold"
                >
                  <option value={120}>২ ঘণ্টা (১২০ মিনিট)</option>
                  <option value={150}>২ ঘণ্টা ৩০ মিনিট (১৫০ মিনিট)</option>
                  <option value={180}>৩ ঘণ্টা (১৮০ মিনিট)</option>
                </select>
              </div>
            </div>

            {/* 10 Official Subjects Multi-selector */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-emerald-800" />
                  <span>১০টি অফিশিয়াল বিষয় (10 Official Subjects):</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (genSelectedSubjects.length === OFFICIAL_10_SUBJECTS.length) {
                      setGenSelectedSubjects([]);
                    } else {
                      setGenSelectedSubjects(OFFICIAL_10_SUBJECTS.map((s) => s.id));
                    }
                  }}
                  className="text-[11px] text-emerald-700 font-bold hover:underline"
                >
                  {genSelectedSubjects.length === OFFICIAL_10_SUBJECTS.length
                    ? 'সব আনচেক করুন'
                    : 'সব ১০টি নির্বাচন করুন'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                {OFFICIAL_10_SUBJECTS.map((sub) => {
                  const isChecked = genSelectedSubjects.includes(sub.id);
                  return (
                    <label
                      key={sub.id}
                      className={`flex items-center gap-2 p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          setGenSelectedSubjects((prev) =>
                            prev.includes(sub.id) ? prev.filter((id) => id !== sub.id) : [...prev, sub.id]
                          );
                        }}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="truncate">{sub.nameBn}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* 12 Classes Multi-selector */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-emerald-800" />
                  <span>১২টি শ্রেণি (Play to Class 10):</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (genSelectedClasses.length === classes.length) {
                      setGenSelectedClasses([]);
                    } else {
                      setGenSelectedClasses(classes.map((c) => c.id));
                    }
                  }}
                  className="text-[11px] text-emerald-700 font-bold hover:underline"
                >
                  {genSelectedClasses.length === classes.length
                    ? 'সব আনচেক করুন'
                    : 'সব ১২টি শ্রেণি নির্বাচন করুন'}
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                {classes.map((cls) => {
                  const isChecked = genSelectedClasses.includes(cls.id);
                  return (
                    <label
                      key={cls.id}
                      className={`flex items-center gap-1.5 p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          setGenSelectedClasses((prev) =>
                            prev.includes(cls.id) ? prev.filter((id) => id !== cls.id) : [...prev, cls.id]
                          );
                        }}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="truncate">{cls.nameBangla}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Generator Action Button */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleGenerateAutomatedRoutine}
                className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>স্বয়ংক্রিয় সংঘাতহীন রুটিন তৈরি করুন (Generate Routine)</span>
              </button>
            </div>
          </div>

          {/* Conflict Warnings Box */}
          {routineConflicts.length > 0 && (
            <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-950 space-y-1">
              <div className="font-bold flex items-center gap-2 text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <span>রুটিন সংঘাত সনাক্তকরণ (Conflict Detection Report):</span>
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-amber-900">
                {routineConflicts.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Generated Routine Preview & Headteacher Approval */}
          {generatedDraftSlots.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-4 no-print">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      খসড়া পরীক্ষার রুটিন প্রিভিউ (Generated Slots: {generatedDraftSlots.length} টি)
                    </h3>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${
                        generatorStatus === 'published'
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                      }`}
                    >
                      {generatorStatus === 'published' ? 'PUBLISHED' : 'DRAFT'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {genExamType} • শুরু: {genStartDate} • শুক্রবারে কোনো পরীক্ষা রাখা হয়নি
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {generatorStatus === 'draft' && (
                    <button
                      type="button"
                      onClick={handleApproveAndPublish}
                      className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
                    >
                      <FileCheck className="w-4 h-4 text-amber-300" />
                      <span>প্রধান শিক্ষক (মোঃ সোহেল রানা) অনুমোদন ও প্রকাশ</span>
                    </button>
                  )}
                  {generatorStatus === 'published' && (
                    <div className="px-3 py-1.5 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1">
                      <Check className="w-4 h-4 text-emerald-700" />
                      <span>প্রধান শিক্ষক কর্তৃক অনুমোদিত ও রুটিনে যুক্ত</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Slot Table */}
              <div className="overflow-x-auto max-h-[500px]">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-slate-100 text-slate-700 uppercase font-semibold sticky top-0">
                    <tr>
                      <th className="p-2.5 text-left">তারিখ ও বার</th>
                      <th className="p-2.5 text-center">সময়</th>
                      <th className="p-2.5 text-left">শ্রেণি</th>
                      <th className="p-2.5 text-left">বিষয়</th>
                      <th className="p-2.5 text-center">কক্ষ নং</th>
                      <th className="p-2.5 text-left">দায়িত্বরত পরিদর্শক</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {generatedDraftSlots.map((slot) => (
                      <tr key={slot.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono font-bold text-slate-800">
                          {slot.date} <span className="text-slate-500 font-normal">({slot.dayName})</span>
                        </td>
                        <td className="p-2.5 text-center font-mono font-bold text-emerald-800">
                          {slot.startTime} - {slot.endTime}
                        </td>
                        <td className="p-2.5 font-bold text-slate-900">
                          {classes.find((c) => c.id === slot.classId)?.nameBangla || slot.classId}
                        </td>
                        <td className="p-2.5 font-bold text-slate-900">{slot.subjectName}</td>
                        <td className="p-2.5 text-center font-mono font-bold">
                          <input
                            type="text"
                            value={slot.roomNo}
                            onChange={(e) => {
                              const val = e.target.value;
                              setGeneratedDraftSlots((prev) =>
                                prev.map((s) => (s.id === slot.id ? { ...s, roomNo: val } : s))
                              );
                            }}
                            className="w-20 p-1 text-center border border-slate-200 rounded font-bold"
                          />
                        </td>
                        <td className="p-2.5 text-slate-700">
                          <select
                            value={slot.invigilatorTeacherId || ''}
                            onChange={(e) => {
                              const tId = e.target.value;
                              const tName = teachers.find((t) => t.id === tId)?.nameBangla;
                              setGeneratedDraftSlots((prev) =>
                                prev.map((s) =>
                                  s.id === slot.id
                                    ? { ...s, invigilatorTeacherId: tId, invigilatorName: tName }
                                    : s
                                )
                              );
                            }}
                            className="p-1 border border-slate-200 rounded text-xs"
                          >
                            {teachers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.nameBangla}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal: Add Class Routine Item */}
      {isAddClassModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 text-xs">
            <div className="flex justify-between items-center pb-3 border-b mb-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-800" />
                <span>নতুন ক্লাস রুটিন পিরিয়ড যোগ ({currentClass?.nameBangla})</span>
              </h2>
              <button
                onClick={() => setIsAddClassModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            {errorMessage && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">ভুল / সতর্কতা:</div>
                  <div>{errorMessage}</div>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateClassRoutine} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">বার (Day)*</label>
                  <select
                    value={selectedDay}
                    onChange={(e) => setSelectedDay(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    {regularDays.map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.bn} ({d.key})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">পিরিয়ড নম্বর*</label>
                  <select
                    value={periodNumber}
                    onChange={(e) => setPeriodNumber(Number(e.target.value))}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    {[1, 2, 3, 4, 5, 6].map((num) => (
                      <option key={num} value={num}>
                        পিরিয়ড {num}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">শুরুর সময়*</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">শেষের সময়*</label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">বিষয় (Subject)*</label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameBangla} ({s.nameEnglish})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">শিক্ষক (Teacher)*</label>
                <select
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nameBangla} — {t.designation}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">কক্ষ নম্বর (Room No)</label>
                <input
                  type="text"
                  value={roomNo}
                  onChange={(e) => setRoomNo(e.target.value)}
                  placeholder="Room 101"
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                />
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddClassModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold"
                >
                  রুটিনে সেভ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Exam Routine Item */}
      {isAddExamModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 text-xs">
            <div className="flex justify-between items-center pb-3 border-b mb-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-emerald-800" />
                <span>নতুন পরীক্ষার সময়সূচি যোগ</span>
              </h2>
              <button
                onClick={() => setIsAddExamModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            {errorMessage && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">ভুল / সতর্কতা:</div>
                  <div>{errorMessage}</div>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateExamRoutine} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">তারিখ (Exam Date)*</label>
                  <input
                    type="date"
                    required
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">কক্ষ নম্বর (Room No)</label>
                  <input
                    type="text"
                    value={examRoomNo}
                    onChange={(e) => setExamRoomNo(e.target.value)}
                    placeholder="Hall 1"
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">শুরুর সময়*</label>
                  <input
                    type="text"
                    required
                    value={examStartTime}
                    onChange={(e) => setExamStartTime(e.target.value)}
                    placeholder="10:00 AM"
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">শেষের সময়*</label>
                  <input
                    type="text"
                    required
                    value={examEndTime}
                    onChange={(e) => setExamEndTime(e.target.value)}
                    placeholder="01:00 PM"
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">বিষয় (Subject)*</label>
                <select
                  value={examSubjectId}
                  onChange={(e) => setExamSubjectId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameBangla} ({s.nameEnglish})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">দায়িত্বরত পরিদর্শক শিক্ষক</label>
                <select
                  value={invigilatorTeacherId}
                  onChange={(e) => setInvigilatorTeacherId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nameBangla} — {t.designation}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddExamModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
