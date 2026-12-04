import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { AdmissionScreen } from './AdmissionScreen';
import { RoutinesScreen } from './RoutinesScreen';
import {
  CalendarDays,
  UserPlus,
  Clock,
  Sparkles,
  FileCheck,
  CheckCircle2,
} from 'lucide-react';

interface AdmissionRoutineScreenProps {
  onBackToDashboard?: () => void;
}

export const AdmissionRoutineScreen: React.FC<AdmissionRoutineScreenProps> = ({
  onBackToDashboard,
}) => {
  const { currentRole, language, t } = useSchool();
  const [activeTab, setActiveTab] = useState<'admission' | 'class_routine'>('admission');

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-indigo-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-indigo-600/30 border border-indigo-500/40 rounded-xl text-indigo-300">
            <CalendarDays className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                মডিউল ০৫
              </span>
              <span className="text-xs text-indigo-200 font-mono font-bold">
                Admissions & Class Schedule
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              ভর্তি ও ক্লাস রুটিন ব্যবস্থাপনা
            </h1>
            <p className="text-xs text-indigo-200 mt-0.5">
              অনলাইন শিক্ষার্থী ভর্তি ও নথি যাচাই, শ্রেণিভিত্তিক সাপ্তাহিক রুটিন ও পরীক্ষার সময়সূচি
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
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('admission')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
            activeTab === 'admission'
              ? 'bg-indigo-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>অনলাইন ভর্তি ও নথি যাচাই (OCR)</span>
        </button>

        <button
          onClick={() => setActiveTab('class_routine')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
            activeTab === 'class_routine'
              ? 'bg-indigo-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>ক্লাস রুটিন ও পরীক্ষার সময়সূচি</span>
        </button>
      </div>

      {/* Embedded Screens */}
      {activeTab === 'admission' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <AdmissionScreen />
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <RoutinesScreen />
        </div>
      )}
    </div>
  );
};
