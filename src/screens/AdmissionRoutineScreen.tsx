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
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface AdmissionRoutineScreenProps {
  onBack?: () => void;
}

export const AdmissionRoutineScreen: React.FC<AdmissionRoutineScreenProps> = ({ onBack }) => {
  const { pickLang } = useSchool();
  const [activeTab, setActiveTab] = useState<'admission' | 'class_routine'>('admission');

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-indigo-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <SubPageBackButton onBack={onBack} tone="dark" />
          <div className="p-3 bg-indigo-600/30 border border-indigo-500/40 rounded-xl text-indigo-300">
            <CalendarDays className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                {pickLang('মডিউল ০৭', 'Module 07')}
              </span>
              <span className="text-xs text-indigo-200 font-mono font-bold">
                {pickLang('ভর্তি ও সাপ্তাহিক ক্লাস সূচি', 'Admissions & Class Schedule')}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              {pickLang('ভর্তি ও ক্লাস রুটিন ব্যবস্থাপনা', 'Admission & Class Routine Management')}
            </h1>
            <p className="text-xs text-indigo-200 mt-0.5">
              {pickLang(
                'অনলাইন শিক্ষার্থী ভর্তি ও নথি যাচাই, শ্রেণিভিত্তিক সাপ্তাহিক রুটিন ও পরীক্ষার সময়সূচি',
                'Online student admission, document verification, weekly class routines, and exam schedules'
              )}
            </p>
          </div>
        </div>

      </div>

      {/* Single-Box Vertical Menu */}
      <VerticalMenuBox
        title={pickLang('ভর্তি ও রুটিন কার্যক্রম', 'Admission & Routine Options')}
        activeId={activeTab}
        items={[
          {
            id: 'admission',
            label: pickLang('অনলাইন ভর্তি ও নথি যাচাই', 'Online Admission & Verification'),
            subtitle: pickLang('নতুন আবেদন গ্রহণ ও শিক্ষার্থী তালিকা', 'Manage online applications & enrolled students'),
            icon: UserPlus,
            onClick: () => setActiveTab('admission'),
          },
          {
            id: 'class_routine',
            label: pickLang('ক্লাস রুটিন ও পরীক্ষার সময়সূচি', 'Class Routine & Exam Schedule'),
            subtitle: pickLang('সাপ্তাহিক পিরিয়ড ও অটো রুটিন জেনারেটর', 'Weekly class periods & exam schedule'),
            icon: Clock,
            onClick: () => setActiveTab('class_routine'),
          },
        ]}
      />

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
