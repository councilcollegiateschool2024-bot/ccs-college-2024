import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { Notice } from '../types';
import { OfficialLogo } from '../components/OfficialLogo';
import {
  Bell,
  Plus,
  Printer,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  FileText,
  X,
  Share2,
} from 'lucide-react';

export const NoticesScreen: React.FC = () => {
  const { notices, publishNotice, currentRole, language, t } = useSchool();

  const [filterAudience, setFilterAudience] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isNewNoticeOpen, setIsNewNoticeOpen] = useState<boolean>(false);
  const [selectedNoticeForPrint, setSelectedNoticeForPrint] = useState<Notice | null>(null);

  // Form State
  const [titleBangla, setTitleBangla] = useState<string>('');
  const [titleEnglish, setTitleEnglish] = useState<string>('');
  const [contentBangla, setContentBangla] = useState<string>('');
  const [contentEnglish, setContentEnglish] = useState<string>('');
  const [targetAudience, setTargetAudience] = useState<'all' | 'teachers' | 'students' | 'guardians' | 'class'>('all');
  const [isUrgent, setIsUrgent] = useState<boolean>(false);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleBangla || !contentBangla) return;

    publishNotice({
      titleBangla,
      titleEnglish: titleEnglish || titleBangla,
      contentBangla,
      contentEnglish: contentEnglish || contentBangla,
      date: new Date().toISOString().split('T')[0],
      targetAudience,
      isUrgent,
      authorName: currentRole === 'headteacher' ? 'অধ্যক্ষ মহোদয়ের কার্যালয়' : 'সহকারী প্রধান শিক্ষক',
    });

    setIsNewNoticeOpen(false);
    setTitleBangla('');
    setTitleEnglish('');
    setContentBangla('');
    setContentEnglish('');
  };

  const filteredNotices = notices.filter((n) => {
    const matchesAudience = filterAudience === 'all' || n.targetAudience === filterAudience || n.targetAudience === 'all';
    const matchesSearch =
      n.titleBangla.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.titleEnglish.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.contentBangla.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesAudience && matchesSearch;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">{t('noticesTitle')}</h1>
          <p className="text-xs text-slate-500">
            {language === 'bn'
              ? 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজের শিক্ষক, শিক্ষার্থী ও অভিভাবকদের জন্য অফিসিয়াল নোটিশ'
              : 'School notice board, targeted announcements, and Firebase Cloud Messaging alerts'}
          </p>
        </div>
        {(currentRole === 'headteacher' || currentRole === 'assistant_headteacher') && (
          <button
            onClick={() => setIsNewNoticeOpen(true)}
            className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4 text-amber-300" />
            <span>{t('newNoticeBtn')}</span>
          </button>
        )}
      </div>

      {/* Filter / Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="নোটিশের শিরোনাম বা বিষয়বস্তু খুঁজুন..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div>
          <select
            value={filterAudience}
            onChange={(e) => setFilterAudience(e.target.value)}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium"
          >
            <option value="all">সকল নোটিশ (All Notices)</option>
            <option value="teachers">কেবল শিক্ষকবৃন্দের জন্য</option>
            <option value="students">কেবল শিক্ষার্থীদের জন্য</option>
            <option value="guardians">কেবল অভিভাবকদের জন্য</option>
          </select>
        </div>
      </div>

      {/* Notices Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredNotices.map((notice) => (
          <div
            key={notice.id}
            className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between hover:border-emerald-600 transition-colors relative"
          >
            {notice.isUrgent && (
              <span className="absolute top-4 right-4 bg-rose-100 text-rose-700 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border border-rose-200 animate-pulse">
                জরুরি নোটিশ
              </span>
            )}

            <div>
              <div className="flex items-center gap-2 mb-2 text-xs text-slate-500">
                <span className="font-mono">{notice.date}</span>
                <span>•</span>
                <span className="capitalize font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                  {notice.targetAudience === 'all'
                    ? 'সকলের জন্য'
                    : notice.targetAudience === 'teachers'
                    ? 'শিক্ষকবৃন্দ'
                    : 'শিক্ষার্থী ও অভিভাবক'}
                </span>
              </div>

              <h2 className="text-base font-bold text-slate-900 leading-snug mb-1">
                {language === 'bn' ? notice.titleBangla : notice.titleEnglish}
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed mt-2 whitespace-pre-line">
                {language === 'bn' ? notice.contentBangla : notice.contentEnglish}
              </p>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-700">{notice.authorName}</span>
              <button
                onClick={() => setSelectedNoticeForPrint(notice)}
                className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                প্রিন্ট
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* New Notice Modal */}
      {isNewNoticeOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full my-8 p-6 text-xs">
            <div className="flex justify-between items-center pb-3 border-b mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-emerald-800" />
                <h2 className="text-base font-bold text-slate-900">নতুন বিদ্যালয় নোটিশ জারি</h2>
              </div>
              <button onClick={() => setIsNewNoticeOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublish} className="space-y-4">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">নোটিশের শিরোনাম (বাংলা)*</label>
                <input
                  type="text"
                  required
                  value={titleBangla}
                  onChange={(e) => setTitleBangla(e.target.value)}
                  placeholder="উদা: পবিত্র ঈদুল ফিতরের ছুটির নোটিশ"
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Title (English - Optional)</label>
                <input
                  type="text"
                  value={titleEnglish}
                  onChange={(e) => setTitleEnglish(e.target.value)}
                  placeholder="e.g. Eid Vacation Notice 2026"
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">নোটিশের বিস্তারিত বক্তব্য*</label>
                <textarea
                  rows={4}
                  required
                  value={contentBangla}
                  onChange={(e) => setContentBangla(e.target.value)}
                  placeholder="নোটিশের বিস্তারিত বার্তা এখানে লিখুন..."
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 leading-relaxed"
                ></textarea>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">প্রাপক / টার্গেট অডিয়েন্স*</label>
                  <select
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value as any)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-medium"
                  >
                    <option value="all">সবার জন্য (সকল অভিভাবক ও শিক্ষক)</option>
                    <option value="teachers">শুধুমাত্র শিক্ষকবৃন্দ</option>
                    <option value="students">শুধুমাত্র শিক্ষার্থী</option>
                    <option value="guardians">শুধুমাত্র অভিভাবক</option>
                  </select>
                </div>

                <div className="pt-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isUrgent}
                      onChange={(e) => setIsUrgent(e.target.checked)}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                    <span className="font-bold text-rose-700">জরুরি নোটিশ হিসেবে চিহ্নিত করুন</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewNoticeOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold shadow-sm"
                >
                  নোটিশ প্রকাশ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print Notice Modal */}
      {selectedNoticeForPrint && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full my-8 p-6 printable-area relative">
            <div className="flex justify-between items-center pb-3 border-b mb-4 no-print">
              <span className="font-bold text-sm text-slate-900">অফিসিয়াল নোটিশ প্রিন্ট প্রিভিউ</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> প্রিন্ট নোটিশ
                </button>
                <button
                  onClick={() => setSelectedNoticeForPrint(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="border-2 border-emerald-900 p-8 rounded-lg text-xs">
              <div className="flex items-center gap-4 border-b-2 border-emerald-900 pb-4 mb-4">
                <OfficialLogo size={60} />
                <div>
                  <h2 className="text-xl font-bold text-emerald-950 font-serif">
                    কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ
                  </h2>
                  <p className="text-xs text-slate-700 uppercase font-semibold">
                    Council Collegiate School & College
                  </p>
                  <p className="text-[11px] text-slate-600">
                    কাউন্সিল বাজার, রানীশংকৈল, ঠাকুরগাঁও • স্থাপিত: ২০২৪
                  </p>
                </div>
              </div>

              <div className="flex justify-between text-slate-600 mb-6 font-mono text-[11px]">
                <span>স্মারক নং: সিসিএস/বিজ্ঞপ্তি/২০২৬/{selectedNoticeForPrint.id.slice(-4)}</span>
                <span>তারিখ: {selectedNoticeForPrint.date}</span>
              </div>

              <div className="text-center my-4">
                <h3 className="text-base font-extrabold text-slate-900 underline underline-offset-4">
                  {selectedNoticeForPrint.titleBangla}
                </h3>
              </div>

              <div className="text-slate-800 text-sm leading-relaxed my-6 whitespace-pre-line text-justify">
                {selectedNoticeForPrint.contentBangla}
              </div>

              <div className="pt-16 flex justify-end">
                <div className="text-center">
                  <div className="w-44 border-t border-slate-700"></div>
                  <span className="font-bold text-xs text-slate-900 block mt-1">
                    {selectedNoticeForPrint.authorName}
                  </span>
                  <span className="text-[10px] text-slate-500">কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
