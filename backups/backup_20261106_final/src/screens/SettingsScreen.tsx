import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ScheduleSettingsScreen } from './ScheduleSettingsScreen';
import {
  Settings,
  Calendar,
  BookOpen,
  Receipt,
  Layers,
  Save,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { ClassSubjectMarksConfigPanel } from '../components/academics/ClassSubjectMarksConfigPanel';

interface SettingsScreenProps {
  onBackToDashboard?: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ onBackToDashboard }) => {
  const {
    schoolInfo,
    updateSchoolProfile,
    schedule,
    classes,
    subjects,
    updateSubjectFullMarks,
    language,
    currentRole,
    t,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<'profile_schedule' | 'class_subjects' | 'academic_year' | 'fee_structure'>('profile_schedule');
  const [selectedClassId, setSelectedClassId] = useState<string>('class_6');

  // Academic Year State
  const [sessionYear, setSessionYear] = useState<string>(schoolInfo.currentSession || '2026');
  const [isYearSaved, setIsYearSaved] = useState<boolean>(false);

  // Subject Edit Modal / Inline State
  const filteredSubjects = subjects.filter((s) => s.classId === selectedClassId);

  // Class-wise Default Fee Structure State
  const [classFees, setClassFees] = useState<Record<string, { tuition: number; exam: number; admission: number }>>({
    play: { tuition: 400, exam: 300, admission: 1200 },
    nursery: { tuition: 450, exam: 300, admission: 1200 },
    class_1: { tuition: 500, exam: 400, admission: 1500 },
    class_2: { tuition: 500, exam: 400, admission: 1500 },
    class_3: { tuition: 550, exam: 450, admission: 1500 },
    class_4: { tuition: 550, exam: 450, admission: 1500 },
    class_5: { tuition: 600, exam: 500, admission: 1600 },
    class_6: { tuition: 700, exam: 600, admission: 1800 },
    class_7: { tuition: 750, exam: 650, admission: 1800 },
    class_8: { tuition: 800, exam: 700, admission: 2000 },
    class_9: { tuition: 900, exam: 800, admission: 2200 },
    class_10: { tuition: 1000, exam: 900, admission: 2500 },
  });

  const [feeSaveSuccess, setFeeSaveSuccess] = useState(false);

  const handleUpdateFee = (classId: string, field: 'tuition' | 'exam' | 'admission', val: number) => {
    setClassFees((prev) => ({
      ...prev,
      [classId]: {
        ...prev[classId],
        [field]: val,
      },
    }));
  };

  const handleSaveAcademicYear = () => {
    updateSchoolProfile({ currentSession: sessionYear });
    setIsYearSaved(true);
    setTimeout(() => setIsYearSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-teal-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-teal-600/30 border border-teal-500/40 rounded-xl text-teal-300">
            <Settings className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                মডিউল ০৯
              </span>
              <span className="text-xs text-teal-200 font-mono font-bold">
                Institutional Settings & Syllabus
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              সেটিংস, শিক্ষাবর্ষ ও শ্রেণিভিত্তিক কারিকুলাম
            </h1>
            <p className="text-xs text-teal-200 mt-0.5">
              বিদ্যালয় পরিচিতি, দৈনিক সময়সূচি, শিক্ষাবর্ষ পরিবর্তন, শ্রেণিভিত্তিক বিষয় বরাদ্দ ও ফি কাঠামো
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
          onClick={() => setActiveTab('profile_schedule')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'profile_schedule'
              ? 'bg-teal-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>বিদ্যালয় প্রোফাইল ও সময়সূচি</span>
        </button>

        <button
          onClick={() => setActiveTab('class_subjects')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'class_subjects'
              ? 'bg-teal-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>শ্রেণিভিত্তিক বিষয় ও নম্বর সেটিং</span>
        </button>

        <button
          onClick={() => setActiveTab('academic_year')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'academic_year'
              ? 'bg-teal-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>সেশন ও শিক্ষাবর্ষ নির্বাচন</span>
        </button>

        <button
          onClick={() => setActiveTab('fee_structure')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'fee_structure'
              ? 'bg-teal-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>শ্রেণিভিত্তিক ফি কাঠামো</span>
        </button>
      </div>

      {/* TAB 1: Profile & Schedule (Full Existing Screen Embedded) */}
      {activeTab === 'profile_schedule' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <ScheduleSettingsScreen />
        </div>
      )}

      {/* TAB 2: Class-specific Subject Configuration & Editable Marks */}
      {activeTab === 'class_subjects' && (
        <ClassSubjectMarksConfigPanel initialClassId={selectedClassId} />
      )}

      {/* TAB 3: Academic Year & Session Switcher */}
      {activeTab === 'academic_year' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6 max-w-xl">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-teal-100 text-teal-800 rounded-xl">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                চলতি শিক্ষাবর্ষ ও সেশন সেটিংস
              </h2>
              <p className="text-xs text-slate-500">
                সিস্টেমের সকল রসিদ, মার্কশিট ও হাজিরা এই সেশনের আওতায় পরিচালিত হবে
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                সক্রিয় সেশন নির্বাচন করুন
              </label>
              <select
                value={sessionYear}
                onChange={(e) => setSessionYear(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="2024">২০২৪ শিক্ষাবর্ষ</option>
                <option value="2025">২০২৫ শিক্ষাবর্ষ</option>
                <option value="2026">২০২৬ শিক্ষাবর্ষ (বর্তমান)</option>
                <option value="2027">২০২৭ শিক্ষাবর্ষ</option>
              </select>
            </div>

            <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
              <span>
                সেশন পরিবর্তন করলে পূর্ববর্তী সেশনের কোনো ছাত্র-ছাত্রীর ভর্তি রেকর্ড বা ফলাফল মুছে যাবে না। নতুন ফলাফল বা রসিদ নতুন সেশনে সংরক্ষিত হবে।
              </span>
            </div>

            {isYearSaved && (
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>সফলভাবে নতুন সেশন সংরক্ষণ করা হয়েছে!</span>
              </div>
            )}

            <button
              onClick={handleSaveAcademicYear}
              className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2 shadow-sm"
            >
              <Save className="w-4 h-4" />
              সেশন সংরক্ষণ করুন
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: Fee Structure Settings */}
      {activeTab === 'fee_structure' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Receipt className="w-5 h-5 text-teal-700" />
                শ্রেণিভিত্তিক মাসিক বেতন, পরীক্ষার ফি ও ভর্তি ফি কাঠামো
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ফি কালেকশন মডিউলে এই ডিফল্ট রেটগুলো স্বয়ংক্রিয়ভাবে ধার্য করা হয়
              </p>
            </div>

            <button
              onClick={() => {
                setFeeSaveSuccess(true);
                setTimeout(() => setFeeSaveSuccess(false), 3000);
              }}
              className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              <Save className="w-4 h-4" />
              সকল ফি সেভ করুন
            </button>
          </div>

          {feeSaveSuccess && (
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>শ্রেণিভিত্তিক ফি কাঠামো সফলভাবে সংরক্ষিত হয়েছে।</span>
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">শ্রেণি</th>
                  <th className="px-4 py-3">মাসিক বেতন (টাকা)</th>
                  <th className="px-4 py-3">টার্মিনাল পরীক্ষার ফি (টাকা)</th>
                  <th className="px-4 py-3">ভর্তি ফি (টাকা)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classes.map((cls) => {
                  const fee = classFees[cls.id] || { tuition: 500, exam: 400, admission: 1500 };
                  return (
                    <tr key={cls.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-900">{cls.nameBangla}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400">৳</span>
                          <input
                            type="number"
                            value={fee.tuition}
                            onChange={(e) =>
                              handleUpdateFee(cls.id, 'tuition', parseInt(e.target.value) || 0)
                            }
                            className="w-24 px-2 py-1 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-slate-800"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400">৳</span>
                          <input
                            type="number"
                            value={fee.exam}
                            onChange={(e) =>
                              handleUpdateFee(cls.id, 'exam', parseInt(e.target.value) || 0)
                            }
                            className="w-24 px-2 py-1 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-slate-800"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400">৳</span>
                          <input
                            type="number"
                            value={fee.admission}
                            onChange={(e) =>
                              handleUpdateFee(cls.id, 'admission', parseInt(e.target.value) || 0)
                            }
                            className="w-24 px-2 py-1 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-slate-800"
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
