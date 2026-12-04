import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { getDhakaNow } from '../../utils/dateUtils';
import {
  Clock,
  Play,
  CheckCircle2,
  AlertTriangle,
  History,
  XCircle,
  RefreshCw,
  ShieldCheck,
  Calendar,
} from 'lucide-react';

interface AutoAbsenceReportModalProps {
  onClose: () => void;
}

export const AutoAbsenceReportModal: React.FC<AutoAbsenceReportModalProps> = ({ onClose }) => {
  const { autoAbsenceLogs, runAutoAbsenceScheduleNow, schedule } = useSchool();
  const dhakaNow = getDhakaNow();

  const [isRunning, setIsRunning] = useState(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);

  const handleRunNow = async () => {
    setIsRunning(true);
    setResultMessage(null);

    const res = await runAutoAbsenceScheduleNow(true);
    setIsRunning(false);
    setResultMessage(res.message);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-red-800 to-rose-950 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Clock className="w-6 h-6 text-rose-300" />
            <div>
              <h3 className="font-bold text-base">স্বয়ংক্রিয় অনুপস্থিতি নির্ধারণ রিপোর্ট (Auto-Absence)</h3>
              <p className="text-xs text-rose-100">০৮:৩০ পূর্বাহ্ন ডেডলাইনে স্বয়ংক্রিয় অনুপস্থিত রেকর্ড তৈরি</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1">
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Policy Overview Card */}
          <div className="p-3.5 bg-rose-50 rounded-xl border border-rose-100 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-rose-950 flex items-center">
                <ShieldCheck className="w-4 h-4 mr-1 text-rose-700" />
                অটো-অ্যাবসেন্ট নির্ধারণ নীতিমালা
              </span>
              <span className="text-[11px] font-mono font-bold text-rose-800 bg-rose-200/60 px-2 py-0.5 rounded">
                ডেডলাইন: {schedule.studentAttendanceDeadline || '08:30'} AM
              </span>
            </div>
            <ul className="text-[11px] text-slate-700 space-y-1 list-disc list-inside">
              <li>
                <strong>০৮:৩০ এর পূর্বে কাউকে অনুপস্থিত করা হয় না:</strong> শিক্ষার্থীরা ০৮:৩০ পর্যন্ত উপস্থিত হতে পারে।
              </li>
              <li>
                <strong>ডেডলাইনে স্বয়ংক্রিয় নির্ধারণ:</strong> ০৮:৩০ অতিক্রান্ত হলে কোনো প্রকার হাজিরা না দেওয়া শিক্ষার্থীরা স্বয়ংক্রিয়ভাবে <span className="font-bold text-red-600">Absent</span> চিহ্নিত হয়।
              </li>
              <li>
                <strong>অনুমোদিত ছুটির সুরক্ষা:</strong> পূর্বে আবেদনকৃত ও প্রধান শিক্ষক কর্তৃক অনুমোদিত ছুটি থাকলে তারা <span className="font-bold text-blue-600">Leave Approved</span> চিহ্নিত হয়, অনুপস্থিত নয়।
              </li>
              <li>
                <strong>শুক্রবার ছুটির দিন:</strong> শুক্রবারে কোনো অনুপস্থিতি রেকর্ড বা পেনাল্টি তৈরি হয় না। শনিবার থেকে বৃহস্পতিবার নিয়মিত কর্মদিবস।
              </li>
            </ul>
          </div>

          {/* Real-time Schedule Status */}
          <div className="p-3 bg-slate-50 border rounded-xl flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-500 block">বর্তমান ঢাকা সময় (Asia/Dhaka):</span>
              <span className="font-bold font-mono text-sm text-slate-800">
                {dhakaNow.timeHHMMSS} — {dhakaNow.dateISO}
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
                  <span>প্রক্রিয়া চলছে...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>এখনই চালান (Run Now)</span>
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
              পূর্ববর্তী শিডিউলার এক্সিকিউশন হিস্ট্রি ({autoAbsenceLogs.length})
            </h4>

            {autoAbsenceLogs.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-xs bg-slate-50 rounded-xl border">
                এখনও কোনো স্বয়ংক্রিয় অনুপস্থিতি রান রেকর্ড নেই। "এখনই চালান" বোতামে চাপুন।
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {autoAbsenceLogs.map((log) => (
                  <div key={log.id} className="p-2.5 rounded-lg border border-slate-200 bg-white text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{log.date}</span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {log.timestamp.split('T')[1]?.slice(0, 8)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{log.details}</p>
                    <div className="flex items-center space-x-2 text-[10px] pt-0.5">
                      <span className="text-red-700 font-bold bg-red-50 px-1.5 py-0.5 rounded">
                        অনুপস্থিত: {log.markedAbsent} জন
                      </span>
                      <span className="text-blue-700 font-bold bg-blue-50 px-1.5 py-0.5 rounded">
                        ছুটি: {log.markedLeave} জন
                      </span>
                      <span className="text-slate-400">নির্বাহক: {log.executedBy}</span>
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
              বন্ধ করুন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
