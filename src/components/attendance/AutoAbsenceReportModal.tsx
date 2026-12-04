import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { getDhakaNow, formatTime12HourLocalized, localizeDigits } from '../../utils/dateUtils';
import { localizeServerMessage } from '../../data/translations';
import {
  Clock,
  Play,
  CheckCircle2,
  History,
  XCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

interface AutoAbsenceReportModalProps {
  onClose: () => void;
}

export const AutoAbsenceReportModal: React.FC<AutoAbsenceReportModalProps> = ({ onClose }) => {
  const {
    autoAbsenceLogs,
    runAutoAbsenceScheduleNow,
    schedule,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
  } = useSchool();
  const dhakaNow = getDhakaNow();

  const [isRunning, setIsRunning] = useState(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);

  const studentDeadlineFormatted = formatTime12HourLocalized(
    schedule.studentAttendanceDeadline || '08:30',
    language
  );
  const teacherDeadlineFormatted = formatTime12HourLocalized(
    schedule.teacherAttendanceDeadline || '08:30',
    language
  );

  const handleRunNow = async () => {
    setIsRunning(true);
    setResultMessage(null);

    const res = await runAutoAbsenceScheduleNow(true);
    setIsRunning(false);
    setResultMessage(localizeServerMessage(res.message, language));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-red-800 to-rose-950 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Clock className="w-6 h-6 text-rose-300" />
            <div>
              <h3 className="font-bold text-base">
                {pickLang('স্বয়ংক্রিয় অনুপস্থিতি নির্ধারণ রিপোর্ট', 'Auto-Absence Determination Report')}
              </h3>
              <p className="text-xs text-rose-100">
                {pickLang(
                  `শিক্ষার্থী: ${studentDeadlineFormatted} · শিক্ষক/কর্মচারী: ${teacherDeadlineFormatted}`,
                  `Students: ${studentDeadlineFormatted} · Teachers & Staff: ${teacherDeadlineFormatted}`
                )}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1">
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Policy Overview Card */}
          <div className="p-3.5 bg-rose-50 rounded-xl border border-rose-100 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold text-rose-950 flex items-center">
                <ShieldCheck className="w-4 h-4 mr-1 text-rose-700" />
                {pickLang('অটো-অ্যাবসেন্ট নির্ধারণ নীতিমালা', 'Auto-Absence Policy Rules')}
              </span>
              <span className="text-[11px] font-mono font-bold text-rose-800 bg-rose-200/60 px-2 py-0.5 rounded">
                {pickLang(
                  `শিক্ষার্থী ${studentDeadlineFormatted} · শিক্ষক/স্টাফ ${teacherDeadlineFormatted}`,
                  `Students ${studentDeadlineFormatted} · Teachers/Staff ${teacherDeadlineFormatted}`
                )}
              </span>
            </div>
            <ul className="text-[11px] text-slate-700 space-y-1 list-disc list-inside">
              <li>
                <strong>
                  {pickLang('সময়সীমার পূর্বে অনুপস্থিত করা হয় না:', 'Never marked before deadline:')}
                </strong>{' '}
                {pickLang(
                  `শিক্ষার্থী ${studentDeadlineFormatted} এবং শিক্ষক/কর্মচারীরা ${teacherDeadlineFormatted} পর্যন্ত উপস্থিত হতে পারেন।`,
                  `Students may check in until ${studentDeadlineFormatted} and teachers/staff until ${teacherDeadlineFormatted}.`
                )}
              </li>
              <li>
                <strong>
                  {pickLang('সময়সীমার পর স্বয়ংক্রিয় নির্ধারণ:', 'Automatic marking after deadline:')}
                </strong>{' '}
                {pickLang(
                  'নির্ধারিত সময়সীমা অতিক্রান্ত হলে হাজিরা না দেওয়া শিক্ষার্থী, শিক্ষক ও কর্মচারীরা স্বয়ংক্রিয়ভাবে',
                  'After the respective deadline, unmarked students, teachers, and staff are automatically marked'
                )}{' '}
                <span className="font-bold text-red-600">{pickLang('অনুপস্থিত', 'Absent')}</span>{' '}
                {pickLang('চিহ্নিত হয়। ম্যানুয়াল রেকর্ড কখনোই পরিবর্তন করা হয় না।', '(manual records are never overwritten).')}
              </li>
              <li>
                <strong>
                  {pickLang('অনুমোদিত ছুটির সুরক্ষা:', 'Approved leave protection:')}
                </strong>{' '}
                {pickLang(
                  'প্রধান শিক্ষক কর্তৃক অনুমোদিত ছুটি থাকলে তারা',
                  'Individuals with approved leave are marked as'
                )}{' '}
                <span className="font-bold text-blue-600">
                  {pickLang('অনুমোদিত ছুটি', 'Approved Leave')}
                </span>{' '}
                {pickLang('চিহ্নিত হয়, অনুপস্থিত নয়।', 'and never marked absent.')}
              </li>
              <li>
                <strong>{pickLang('সাপ্তাহিক ও সরকারি ছুটি:', 'Holidays & Closures:')}</strong>{' '}
                {pickLang(
                  'শুক্রবার, সরকারি ছুটি বা বন্ধের দিনে কোনো অনুপস্থিতি রেকর্ড তৈরি হয় না।',
                  'No absence records are created on Fridays, official holidays, or school closures.'
                )}
              </li>
            </ul>
          </div>

          {/* Real-time Schedule Status */}
          <div className="p-3 bg-slate-50 border rounded-xl flex items-center justify-between gap-3 flex-wrap">
            <div>
              <span className="text-[11px] text-slate-500 block">
                {pickLang('বর্তমান ঢাকা সময়:', 'Current Dhaka Time:')}
              </span>
              <span className="font-bold font-mono text-sm text-slate-800">
                {localizeDigits(dhakaNow.timeHHMMSS, language)} — {formatDateLoc(dhakaNow.dateISO)}
              </span>
            </div>
            <button
              type="button"
              onClick={handleRunNow}
              disabled={isRunning}
              className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold flex items-center space-x-1.5 shadow-sm transition-all"
            >
              {isRunning ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{pickLang('প্রক্রিয়া চলছে...', 'Processing...')}</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>{pickLang('এখনই চালান', 'Run Now')}</span>
                </>
              )}
            </button>
          </div>

          {resultMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center">
              <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600 flex-shrink-0" />
              <span>{resultMessage}</span>
            </div>
          )}

          {/* Execution History */}
          <div>
            <h4 className="font-bold text-slate-800 mb-2 flex items-center">
              <History className="w-4 h-4 text-slate-500 mr-1.5" />
              {pickLang('পূর্ববর্তী অটো-অ্যাবসেন্ট ইতিহাস', 'Previous Scheduler Execution History')} (
              {formatNumLoc(autoAbsenceLogs.length)})
            </h4>

            {autoAbsenceLogs.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-xs bg-slate-50 rounded-xl border">
                {pickLang(
                  'এখনও কোনো স্বয়ংক্রিয় অনুপস্থিতি রান রেকর্ড নেই। শুরু করতে "এখনই চালান" বোতামে চাপুন।',
                  'No auto-absence execution records yet. Click "Run Now" to execute.'
                )}
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {autoAbsenceLogs.map((log) => (
                  <div key={log.id} className="p-2.5 rounded-lg border border-slate-200 bg-white text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{formatDateLoc(log.date)}</span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {localizeDigits(log.timestamp.split('T')[1]?.slice(0, 8) || '', language)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{localizeServerMessage(log.details, language)}</p>
                    <div className="flex items-center space-x-2 text-[10px] pt-0.5 flex-wrap gap-1">
                      <span className="text-red-700 font-bold bg-red-50 px-1.5 py-0.5 rounded">
                        {pickLang(`অনুপস্থিত: ${formatNumLoc(log.markedAbsent)} জন`, `Absent: ${formatNumLoc(log.markedAbsent)}`)}
                      </span>
                      <span className="text-blue-700 font-bold bg-blue-50 px-1.5 py-0.5 rounded">
                        {pickLang(`ছুটি: ${formatNumLoc(log.markedLeave)} জন`, `Leave: ${formatNumLoc(log.markedLeave)}`)}
                      </span>
                      <span className="text-slate-400">
                        {pickLang('নির্বাহক:', 'Executed by:')} {log.executedBy}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-200 text-xs"
            >
              {pickLang('বন্ধ করুন', 'Close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
