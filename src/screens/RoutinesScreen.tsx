import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import { OfficialExamType, ExamRoutineSlot } from '../types';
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
  CalendarDays,
  Sparkles,
  Download,
  Check,
  AlertTriangle,
  Users,
  FileCheck,
} from 'lucide-react';
import { ExamRoutineManagementWorkspace } from '../components/routines/ExamRoutineManagementWorkspace';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import {
  isWeeklyHolidayDate,
  localizeDigits,
  getWeekdayName,
} from '../utils/dateUtils';
import {
  getClassNameLocalized,
  getDesignationLocalized,
  localizeServerMessage,
} from '../data/translations';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface RoutinesScreenProps {
  initialTab?: 'class_routine' | 'exam_routine' | 'auto_generator';
  onBack?: () => void;
}

export const RoutinesScreen: React.FC<RoutinesScreenProps> = ({ initialTab, onBack }) => {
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
    pickLang,
    formatDateLoc,
    formatNumLoc,
    autoGenerateClassRoutine,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<'class_routine' | 'exam_routine' | 'auto_generator'>(
    initialTab || 'class_routine'
  );

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const [selectedClassId, setSelectedClassId] = useState<string>('class_5');
  const [selectedDay, setSelectedDay] = useState<string>('Saturday');
  const [isAddClassModalOpen, setIsAddClassModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [screenError, setScreenError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // New Class Routine Item Form
  const [periodNumber, setPeriodNumber] = useState<number>(1);
  const [startTime, setStartTime] = useState<string>('08:30');
  const [endTime, setEndTime] = useState<string>('09:15');
  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.id || '');
  const [teacherId, setTeacherId] = useState<string>(teachers[0]?.id || '');
  const [roomNo, setRoomNo] = useState<string>('Room 101');

  const regularDays = [
    'Saturday',
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
  ] as const;

  const currentClass = classes.find((c) => c.id === selectedClassId) || classes[0];
  const currentClassName = getClassNameLocalized(currentClass, language, classes);

  const getSubjectDisplayName = (subjId?: string, fallbackName?: string): string => {
    if (subjId) {
      const fromCatalog = subjects.find((s) => s.id === subjId);
      if (fromCatalog) {
        return pickLang(fromCatalog.nameBangla, fromCatalog.nameEnglish);
      }
    }
    if (fallbackName) {
      const cleanFallback = fallbackName.replace(/\s*\([^)]*\)/g, '').trim();
      const matchedCatalog = subjects.find(
        (s) =>
          s.nameBangla === fallbackName ||
          s.nameBangla === cleanFallback ||
          s.nameEnglish === fallbackName
      );
      if (matchedCatalog) return pickLang(matchedCatalog.nameBangla, matchedCatalog.nameEnglish);
      return cleanFallback;
    }
    return '';
  };

  const getTeacherDisplayName = (tId?: string, fallbackName?: string): string => {
    if (tId) {
      const tch = teachers.find((t) => t.id === tId);
      if (tch) return pickLang(tch.nameBangla, tch.nameEnglish);
    }
    if (fallbackName) {
      const tch = teachers.find(
        (t) => t.nameBangla === fallbackName || t.nameEnglish === fallbackName
      );
      if (tch) return pickLang(tch.nameBangla, tch.nameEnglish);
      return fallbackName;
    }
    return pickLang('অনির্ধারিত', 'Unassigned');
  };

  const formatRoomDisplay = (room?: string): string => {
    if (!room) return '';
    if (language === 'bn') {
      return localizeDigits(
        room.replace(/^Room\s+/i, 'কক্ষ ').replace(/^Hall\s+/i, 'হল '),
        'bn'
      );
    }
    return localizeDigits(
      room.replace(/^কক্ষ\s+/i, 'Room ').replace(/^হল\s+/i, 'Hall '),
      'en'
    );
  };

  const periodSlots = [
    { num: 1, rangeEn: '08:30-09:15' },
    { num: 2, rangeEn: '09:15-10:00' },
    { num: 3, rangeEn: '10:00-10:45' },
    { num: 4, rangeEn: '11:15-12:00' },
    { num: 5, rangeEn: '12:00-12:45' },
    { num: 6, rangeEn: '12:45-01:30' },
  ];

  const filteredClassRoutines = classRoutines
    .filter((r) => r.classId === selectedClassId)
    .sort((a, b) => (a.periodNumber || a.period) - (b.periodNumber || b.period));

  const handleCreateClassRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const sub = subjects.find((s) => s.id === subjectId);
    const tch = teachers.find((t) => t.id === teacherId);

    if (!sub || !tch) {
      setErrorMessage(
        pickLang('বিষয় ও শিক্ষক সঠিকভাবে নির্বাচন করুন।', 'Please select a valid subject and teacher.')
      );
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
      setSuccessToast(localizeServerMessage(res.message, language));
      setTimeout(() => setSuccessToast(null), 4000);
    } else {
      setErrorMessage(localizeServerMessage(res.message, language));
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const instName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);
  const headName = pickLang(
    schoolInfo.headteacherNameBangla,
    schoolInfo.headteacherNameEnglish
  );

  return (
    <div className="space-y-5">
      {/* Printable Sheet ONLY for Class Routine */}
      {activeTab === 'class_routine' && (
        <div className="hidden print:block font-['Noto_Sans_Bengali','Hind_Siliguri',sans-serif] p-6 text-slate-900 bg-white">
          <SchoolHeader
            variant="document"
            logoSize={52}
            title={pickLang(
              `শ্রেণি পাঠদান রুটিন ২০২৬ — ${currentClassName}`,
              `Class Routine 2026 — ${currentClassName}`
            )}
            subtitle={pickLang(
              `শিক্ষাবর্ষ: ২০২৬ • ${schoolInfo.nameBangla} • কোড: ${localizeDigits(schoolInfo.schoolCode, 'bn')} • EMIS: ${localizeDigits(schoolInfo.emisCode, 'bn')}`,
              `Academic Year: 2026 • ${schoolInfo.nameEnglish} • Code: ${schoolInfo.schoolCode} • EMIS: ${schoolInfo.emisCode}`
            )}
          />

          <table className="w-full text-xs border-collapse border border-slate-400">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-bold">
                <th className="border border-slate-400 p-2">{pickLang('বার', 'Day')}</th>
                {periodSlots.slice(0, 3).map((p) => (
                  <th key={p.num} className="border border-slate-400 p-2">
                    {pickLang(
                      `পিরিয়ড ${formatNumLoc(p.num)} (${localizeDigits(p.rangeEn, 'bn')})`,
                      `Period ${p.num} (${p.rangeEn})`
                    )}
                  </th>
                ))}
                <th className="border border-slate-400 p-2">
                  {pickLang('টিফিন (১০:৪৫-১১:১৫)', 'Tiffin (10:45-11:15)')}
                </th>
                {periodSlots.slice(3).map((p) => (
                  <th key={p.num} className="border border-slate-400 p-2">
                    {pickLang(
                      `পিরিয়ড ${formatNumLoc(p.num)} (${localizeDigits(p.rangeEn, 'bn')})`,
                      `Period ${p.num} (${p.rangeEn})`
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {regularDays.map((dayKey) => {
                const dayItems = filteredClassRoutines.filter((r) => r.dayOfWeek === dayKey);
                return (
                  <tr key={dayKey} className="text-center">
                    <td className="border border-slate-400 p-2 font-bold bg-slate-50">
                      {getWeekdayName(dayKey, language)}
                    </td>
                    {[1, 2, 3].map((pNum) => {
                      const item = dayItems.find((r) => (r.periodNumber ?? r.period) === pNum);
                      return (
                        <td key={pNum} className="border border-slate-400 p-2">
                          {item ? (
                            <div>
                              <div className="font-bold text-slate-900">
                                {getSubjectDisplayName(item.subjectId, item.subjectName)}
                              </div>
                              <div className="text-[10px] text-slate-600">
                                {getTeacherDisplayName(item.teacherId, item.teacherName)}
                              </div>
                              <div className="text-[9px] text-slate-500 font-mono">
                                {formatRoomDisplay(item.roomNo)}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="border border-slate-400 p-2 font-bold bg-amber-50 text-amber-900 text-[10px]">
                      {pickLang('বিরতি', 'Break')}
                    </td>
                    {[4, 5, 6].map((pNum) => {
                      const item = dayItems.find((r) => (r.periodNumber ?? r.period) === pNum);
                      return (
                        <td key={pNum} className="border border-slate-400 p-2">
                          {item ? (
                            <div>
                              <div className="font-bold text-slate-900">
                                {getSubjectDisplayName(item.subjectId, item.subjectName)}
                              </div>
                              <div className="text-[10px] text-slate-600">
                                {getTeacherDisplayName(item.teacherId, item.teacherName)}
                              </div>
                              <div className="text-[9px] text-slate-500 font-mono">
                                {formatRoomDisplay(item.roomNo)}
                              </div>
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
                <td className="border border-slate-400 p-2">{getWeekdayName('Friday', language)}</td>
                <td colSpan={7} className="border border-slate-400 p-2">
                  {pickLang(
                    'সাপ্তাহিক ছুটি — বিদ্যালয় সম্পূর্ণ বন্ধ থাকবে',
                    'Official Weekly Holiday — School Closed'
                  )}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="mt-8 flex justify-between items-end pt-6 text-xs text-slate-700">
            <div className="text-center">
              <div className="border-t border-slate-600 w-36 pt-1">
                {pickLang('রুটিন সমন্বয়কারী', 'Routine Coordinator')}
              </div>
            </div>
            <div className="text-center">
              <div className="font-serif font-bold text-slate-900">{headName}</div>
              <div className="border-t border-slate-600 w-48 pt-1 font-semibold">
                {pickLang('প্রধান শিক্ষক', 'Headteacher')}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Screen Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <SubPageBackButton onBack={onBack} />
          <div>
            <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-emerald-800" />
              <span>
                {pickLang('ক্লাস ও পরীক্ষার রুটিন ব্যবস্থাপনা', 'Class & Exam Routines Management')}
              </span>
            </h1>
            <p className="text-xs text-slate-500">
              {instName} • {pickLang('কোড', 'Code')}: {localizeDigits(schoolInfo.schoolCode, language)} • EMIS:{' '}
              {localizeDigits(schoolInfo.emisCode, language)} • {pickLang('প্রধান শিক্ষক', 'Headteacher')}:{' '}
              {headName}
            </p>
          </div>
        </div>

        {activeTab === 'class_routine' && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 border border-slate-300 shadow-xs"
            >
              <Printer className="w-4 h-4 text-emerald-800" />
              <span>{pickLang('প্রিন্ট রুটিন', 'Print Routine')}</span>
            </button>

            {(currentRole === 'headteacher' || currentRole === 'admin') && (
              <>
                <button
                  onClick={() => {
                    const res = autoGenerateClassRoutine(selectedClassId, 'A');
                    setSuccessToast(localizeServerMessage(res.message, language));
                    setTimeout(() => setSuccessToast(null), 5000);
                  }}
                  className="px-3.5 py-1.5 bg-indigo-700 hover:bg-indigo-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>{pickLang('অটো ক্লাস রুটিন তৈরি', 'Auto Generate Class Routine')}</span>
                </button>
                <button
                  onClick={() => {
                    setErrorMessage(null);
                    setIsAddClassModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-4 h-4 text-amber-300" />
                  <span>{pickLang('নতুন ক্লাস পিরিয়ড যোগ', 'Add Class Period')}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Inline Error Banner */}
      {screenError && (
        <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 text-xs flex items-center justify-between gap-2 shadow-xs no-print">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{screenError}</span>
          </div>
          <button
            type="button"
            onClick={() => setScreenError(null)}
            className="text-rose-700 hover:text-rose-900 font-bold px-1.5"
          >
            ✕
          </button>
        </div>
      )}

      {/* Notification Toast */}
      {successToast && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs flex items-center gap-2 shadow-xs no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Single-Box Vertical Menu */}
      <div className="no-print">
        <VerticalMenuBox
          title={pickLang('রুটিন ব্যবস্থাপনা মেনু', 'Routines & Schedule Menu')}
          activeId={activeTab}
          items={[
            {
              id: 'class_routine',
              label: pickLang('শ্রেণিভিত্তিক সাপ্তাহিক রুটিন', 'Weekly Class Routine'),
              subtitle: pickLang('শ্রেণি ও বার অনুযায়ী পিরিয়ড এবং শিক্ষক সূচি', 'Weekly periods & teacher schedule by class'),
              icon: Clock,
              onClick: () => setActiveTab('class_routine'),
            },
            {
              id: 'exam_routine',
              label: pickLang('বিদ্যমান পরীক্ষার রুটিন', 'Existing Exam Routine'),
              subtitle: pickLang('নির্ধারিত পরীক্ষার তারিখ, সময় ও প্রিন্ট কপি', 'Scheduled exam dates, timings & print sheet'),
              icon: CalendarDays,
              onClick: () => setActiveTab('exam_routine'),
            },
            {
              id: 'auto_generator',
              label: pickLang('স্বয়ংক্রিয় পরীক্ষার রুটিন প্রস্তুতকারক', 'Automatic Exam Routine Generator'),
              subtitle: pickLang('কনফ্লিক্ট-মুক্ত স্বয়ংক্রিয় পরীক্ষার সূচি তৈরি', 'Conflict-free automated exam timetable builder'),
              icon: Sparkles,
              tone: 'amber',
              onClick: () => setActiveTab('auto_generator'),
            },
          ]}
        />
      </div>

      {/* TAB 1: Class Routine Weekly Matrix */}
      {activeTab === 'class_routine' && (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between gap-3 flex-wrap no-print">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-700">
                {pickLang('শ্রেণি নির্বাচন:', 'Select Class:')}
              </span>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="p-1.5 text-xs font-bold bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getClassNameLocalized(c, language, classes)}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
              {pickLang(
                'সময়সূচি: সকাল ০৮:০০ - দুপুর ০৩:০০ • শুক্রবার সাপ্তাহিক ছুটি',
                'Hours: 08:00 AM - 03:00 PM • Friday Weekly Holiday'
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden no-print">
            <div className="p-3 bg-slate-50 border-b flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-900">
                {currentClassName} —{' '}
                {pickLang(
                  'সাপ্তাহিক ক্লাস সময়সূচি (শনিবার থেকে বৃহস্পতিবার)',
                  'Weekly Class Schedule (Saturday to Thursday)'
                )}
              </h2>
              <span className="text-[11px] text-slate-500">
                {pickLang('মোট নির্ধারিত পিরিয়ড:', 'Total Scheduled Periods:')}{' '}
                <b>{formatNumLoc(filteredClassRoutines.length)}</b>{' '}
                {pickLang('টি', '')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                  <tr>
                    <th className="p-3 w-28 text-left">{pickLang('বার', 'Day')}</th>
                    <th className="p-3 text-center">{pickLang('পিরিয়ড ১', 'Period 1')}</th>
                    <th className="p-3 text-center">{pickLang('পিরিয়ড ২', 'Period 2')}</th>
                    <th className="p-3 text-center">{pickLang('পিরিয়ড ৩', 'Period 3')}</th>
                    <th className="p-3 text-center bg-amber-100/60 w-20">
                      {pickLang('টিফিন', 'Tiffin')}
                    </th>
                    <th className="p-3 text-center">{pickLang('পিরিয়ড ৪', 'Period 4')}</th>
                    <th className="p-3 text-center">{pickLang('পিরিয়ড ৫', 'Period 5')}</th>
                    <th className="p-3 text-center">{pickLang('পিরিয়ড ৬', 'Period 6')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {regularDays.map((dayKey) => {
                    const dayItems = filteredClassRoutines.filter((r) => r.dayOfWeek === dayKey);
                    return (
                      <tr key={dayKey} className="hover:bg-slate-50/70">
                        <td className="p-3 font-bold text-slate-900 bg-slate-50 border-r">
                          {getWeekdayName(dayKey, language)}
                        </td>
                        {[1, 2, 3].map((pNum) => {
                          const item = dayItems.find((r) => (r.periodNumber ?? r.period) === pNum);
                          return (
                            <td key={pNum} className="p-2.5 text-center border-r align-top">
                              {item ? (
                                <div className="p-2 bg-emerald-50/80 rounded-lg border border-emerald-200 text-left relative group">
                                  <div className="font-bold text-emerald-950 text-xs truncate">
                                    {getSubjectDisplayName(item.subjectId, item.subjectName)}
                                  </div>
                                  <div className="text-[10px] text-emerald-800 truncate">
                                    {getTeacherDisplayName(item.teacherId, item.teacherName)}
                                  </div>
                                  <div className="text-[9px] text-slate-500 font-mono mt-0.5 flex items-center justify-between gap-1">
                                    <span>
                                      {localizeDigits(item.startTime, language)} -{' '}
                                      {localizeDigits(item.endTime, language)}
                                    </span>
                                    <span className="bg-white px-1 rounded">
                                      {formatRoomDisplay(item.roomNo)}
                                    </span>
                                  </div>
                                  {(currentRole === 'headteacher' || currentRole === 'admin') && (
                                    <button
                                      onClick={() => removeClassRoutineItem(item.id)}
                                      title={pickLang('পিরিয়ড মুছুন', 'Remove Period')}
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
                          <span className="text-[10px] font-bold text-amber-800 block">
                            {pickLang('১০:৪৫ - ১১:১৫', '10:45 - 11:15')}
                          </span>
                          <span className="text-[9px] text-amber-600">
                            {pickLang('বিরতি', 'Break')}
                          </span>
                        </td>

                        {[4, 5, 6].map((pNum) => {
                          const item = dayItems.find((r) => (r.periodNumber ?? r.period) === pNum);
                          return (
                            <td key={pNum} className="p-2.5 text-center border-r align-top">
                              {item ? (
                                <div className="p-2 bg-emerald-50/80 rounded-lg border border-emerald-200 text-left relative group">
                                  <div className="font-bold text-emerald-950 text-xs truncate">
                                    {getSubjectDisplayName(item.subjectId, item.subjectName)}
                                  </div>
                                  <div className="text-[10px] text-emerald-800 truncate">
                                    {getTeacherDisplayName(item.teacherId, item.teacherName)}
                                  </div>
                                  <div className="text-[9px] text-slate-500 font-mono mt-0.5 flex items-center justify-between gap-1">
                                    <span>
                                      {localizeDigits(item.startTime, language)} -{' '}
                                      {localizeDigits(item.endTime, language)}
                                    </span>
                                    <span className="bg-white px-1 rounded">
                                      {formatRoomDisplay(item.roomNo)}
                                    </span>
                                  </div>
                                  {(currentRole === 'headteacher' || currentRole === 'admin') && (
                                    <button
                                      onClick={() => removeClassRoutineItem(item.id)}
                                      title={pickLang('পিরিয়ড মুছুন', 'Remove Period')}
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
                    <td className="p-3 font-bold text-rose-900 bg-rose-100/50 border-r">
                      {getWeekdayName('Friday', language)}
                    </td>
                    <td colSpan={7} className="p-3 text-center font-bold text-rose-700 text-xs">
                      {pickLang(
                        'সাপ্তাহিক ছুটির দিন — বিদ্যালয় সম্পূর্ণ বন্ধ থাকবে।',
                        'Official Weekly Holiday — School remains closed.'
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2 & 3: Advanced Examination Routine System */}
      {(activeTab === 'exam_routine' || activeTab === 'auto_generator') && (
        <ExamRoutineManagementWorkspace
          key={activeTab}
          defaultSubView={activeTab === 'auto_generator' ? 'builder' : 'teachers_copy'}
        />
      )}

      {/* Modal: Add Class Routine Item */}
      {isAddClassModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 text-xs">
            <div className="flex justify-between items-center pb-3 border-b mb-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-800" />
                <span>
                  {pickLang(
                    `নতুন ক্লাস রুটিন পিরিয়ড যোগ (${currentClassName})`,
                    `Add Class Routine Period (${currentClassName})`
                  )}
                </span>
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
                  <div className="font-bold">{pickLang('সতর্কতা:', 'Alert:')}</div>
                  <div>{errorMessage}</div>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateClassRoutine} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('বার*', 'Day*')}
                  </label>
                  <select
                    value={selectedDay}
                    onChange={(e) => setSelectedDay(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    {regularDays.map((dayKey) => (
                      <option key={dayKey} value={dayKey}>
                        {getWeekdayName(dayKey, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('পিরিয়ড নম্বর*', 'Period Number*')}
                  </label>
                  <select
                    value={periodNumber}
                    onChange={(e) => setPeriodNumber(Number(e.target.value))}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    {[1, 2, 3, 4, 5, 6].map((num) => (
                      <option key={num} value={num}>
                        {pickLang(`পিরিয়ড ${formatNumLoc(num)}`, `Period ${num}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('শুরুর সময়*', 'Start Time*')}
                  </label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('শেষের সময়*', 'End Time*')}
                  </label>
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
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('বিষয়*', 'Subject*')}
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {pickLang(s.nameBangla, s.nameEnglish)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('শিক্ষক*', 'Teacher*')}
                </label>
                <select
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {pickLang(t.nameBangla, t.nameEnglish)} —{' '}
                      {getDesignationLocalized(t.designation, language)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('কক্ষ নম্বর', 'Room No')}
                </label>
                <input
                  type="text"
                  value={roomNo}
                  onChange={(e) => setRoomNo(e.target.value)}
                  placeholder={pickLang('যেমন: কক্ষ ১০১', 'e.g. Room 101')}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                />
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddClassModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold"
                >
                  {pickLang('রুটিনে সেভ করুন', 'Save to Routine')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* End of Modals */}
    </div>
  );
};
