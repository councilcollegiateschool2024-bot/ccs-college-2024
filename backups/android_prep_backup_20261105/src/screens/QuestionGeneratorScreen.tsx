import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ChapterSuggestion, QuestionPaper, VerbConjugationItem } from '../types';
import {
  BookOpen,
  Sparkles,
  FileText,
  Printer,
  Download,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  Layers,
  ArrowRight,
  Filter,
  Copy,
} from 'lucide-react';

interface QuestionGeneratorScreenProps {
  onBackToDashboard?: () => void;
}

export const QuestionGeneratorScreen: React.FC<QuestionGeneratorScreenProps> = ({
  onBackToDashboard,
}) => {
  const { classes, subjects, schoolInfo, language, t } = useSchool();

  const [activeTab, setActiveTab] = useState<'suggestions' | 'generator' | 'verb_engine'>('suggestions');

  // Selected filters
  const [selectedClassId, setSelectedClassId] = useState<string>('class_6');
  const classSubjects = subjects.filter((s) => s.classId === selectedClassId);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(classSubjects[0]?.id || '');

  // Keep selectedSubjectId updated if class changes
  React.useEffect(() => {
    if (classSubjects.length > 0 && (!selectedSubjectId || !classSubjects.some((s) => s.id === selectedSubjectId))) {
      setSelectedSubjectId(classSubjects[0].id);
    }
  }, [classSubjects, selectedSubjectId]);

  // Active Subject Configuration
  const selectedSubjectObj = React.useMemo(() => {
    return classSubjects.find((s) => s.id === selectedSubjectId) || classSubjects[0];
  }, [classSubjects, selectedSubjectId]);

  // Suggestions Mock State
  const [suggestions, setSuggestions] = useState<ChapterSuggestion[]>([
    {
      id: 'sug-1',
      classId: 'class_6',
      subjectId: 'sub-c6-ban',
      chapterNo: 1,
      chapterTitleBangla: 'সততার পুরস্কার (গল্প)',
      chapterTitleEnglish: 'Reward of Honesty',
      importance: 'high',
      keyTopics: ['সততার মূল্য', 'মুহাম্মদ শহীদুল্লাহর জীবনী', 'তিনজন ইহুদির পরীক্ষা', 'নৈতিক শিক্ষা'],
      suggestedQuestions: [
        {
          type: 'cq',
          marks: 10,
          questionText: 'উদ্দীপক পড়ে সৃজনশীল প্রশ্নের উত্তর দাও: রহিম একজন দরিদ্র ভ্যানচালক...',
        },
        {
          type: 'mcq',
          marks: 1,
          questionText: 'মুহাম্মদ শহীদুল্লাহ কত সালে জন্মগ্রহণ করেন?',
          options: ['১৮৮৫', '১৮৮৬', '১৮৮৭', '১৮৮৮'],
          answer: '১৮৮৫',
        },
      ],
      textbookReference: 'আনন্দপাঠ ও বাংলা ব্যাকরণ (পৃষ্ঠা ১-৮)',
      updatedAt: '2026-10-20',
    },
    {
      id: 'sug-2',
      classId: 'class_6',
      subjectId: 'sub-c6-ban',
      chapterNo: 2,
      chapterTitleBangla: 'মিনু (গল্প - বনফুল)',
      chapterTitleEnglish: 'Meenu',
      importance: 'high',
      keyTopics: ['বোবা ও বধির বালিকা', 'প্রকৃতির সাথে সখ্যতা', 'হলুদ পাখি ও বাবার স্মৃতি'],
      suggestedQuestions: [
        {
          type: 'cq',
          marks: 10,
          questionText: 'মিনুর অনুভূতির সাথে প্রাকৃতিক পরিবেশের সম্পর্ক ব্যাখ্যা করো।',
        },
      ],
      textbookReference: 'বাংলা পাঠ্যবই (পৃষ্ঠা ৯-১৫)',
      updatedAt: '2026-10-20',
    },
  ]);

  // Question Paper Generator State
  const [paperTitle, setPaperTitle] = useState('১ম সাময়িক পরীক্ষা - ২০২৬');
  const [paperTime, setPaperTime] = useState('২ ঘণ্টা ৩০ মিনিট');
  const [paperLayout, setPaperLayout] = useState<'A4' | 'Half-A4'>('A4');
  const [newQuestionModalOpen, setNewQuestionModalOpen] = useState(false);
  const [newStem, setNewStem] = useState('');
  const [newA, setNewA] = useState('');
  const [newB, setNewB] = useState('');
  const [newC, setNewC] = useState('');
  const [newD, setNewD] = useState('');
  const [newMarks, setNewMarks] = useState<number>(10);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  // Automatically sync paperTotalMarks with configured subject fullMarks
  const configuredFullMarks = selectedSubjectObj?.fullMarks || 100;
  const configuredPassMarks = selectedSubjectObj?.passMarks || 33;

  const [cqQuestions, setCqQuestions] = useState<
    Array<{ id: string; stem: string; a: string; b: string; c: string; d: string; marks: number }>
  >([
    {
      id: 'q-1',
      stem: 'সোহাগ একজন সপ্তম শ্রেণির ছাত্র। সে প্রতিদিন বিদ্যালয়ে আসার পথে ফুটপাতে বসে থাকা এক অন্ধ বৃদ্ধকে রাস্তা পার হতে সাহায্য করে। একদিন এক লোক অন্ধ বৃদ্ধের ঝুড়ি থেকে একটি আপেল চুরি করে পালিয়ে যায়। সোহাগ দৌড়ে গিয়ে লোকটিকে ধরে এবং আপেল ফিরিয়ে দেয়।',
      a: 'মুহাম্মদ শহীদুল্লাহর সম্পাদিত পত্রিকার নাম কী? (১)',
      b: '‘সততার পুরস্কার’ গল্পে ফেরেশতা কেন মানুষের রূপ ধারণ করেছিলেন? বুঝিয়ে লেখো। (২)',
      c: 'উদ্দীপকের সোহাগের কাজের সাথে ‘সততার পুরস্কার’ গল্পের কোন দিকটির মিল রয়েছে? ব্যাখ্যা করো। (৩)',
      d: '“সোহাগের নৈতিক সততাই সমাজকে আলোকিত করে”—গল্পের আলোকে উক্তিটির যথার্থতা মূল্যায়ন করো। (৪)',
      marks: 10,
    },
    {
      id: 'q-2',
      stem: 'করিম সাহেব গ্রামের একজন সচ্ছল ব্যক্তি। বন্যায় গ্রামের অনেকের ঘরবাড়ি নষ্ট হয়ে গেলে তিনি তার গুদাম খুলে দেন এবং অসহায় মানুষদের মাঝে চাল-ডাল বিতরণ করেন। তিনি কোনো প্রতিদান চাননি।',
      a: 'স্বর্গের দূত কার কাছে প্রথম গিয়েছিলেন? (১)',
      b: 'তৃতীয় ব্যক্তি কেন ফেরেশতাকে সাহায্য করতে রাজি হয়েছিল? (২)',
      c: 'করিম সাহেবের মাঝে ‘সততার পুরস্কার’ গল্পের কোন ব্যক্তির প্রতিফলন দেখা যায়? (৩)',
      d: 'উদ্দীপকের করিম সাহেবের মতো মানুষেরাই সমাজে প্রকৃত দানশীল—মন্তব্যটি বিশ্লেষণ করো। (৪)',
      marks: 10,
    },
  ]);

  // Calculate total marks of current questions
  const totalQuestionsMarks = cqQuestions.reduce((acc, q) => acc + (q.marks || 10), 0);

  const handleAddQuestion = () => {
    if (!newStem.trim()) {
      setWarningMessage('উদ্দীপক বা প্রশ্নের মূল বক্তব্য লিখুন।');
      return;
    }
    if (totalQuestionsMarks + newMarks > configuredFullMarks) {
      setWarningMessage(
        `সতর্কতা: নতুন প্রশ্ন যোগ করলে মোট নম্বর (${totalQuestionsMarks + newMarks}) কনফিগারকৃত পূর্ণমান (${configuredFullMarks})-এর বেশি হয়ে যাবে!`
      );
      return;
    }
    setCqQuestions((prev) => [
      ...prev,
      {
        id: `q-${Date.now()}`,
        stem: newStem,
        a: newA || 'জ্ঞানমূলক প্রশ্ন (১)',
        b: newB || 'অনুধাবনমূলক প্রশ্ন (২)',
        c: newC || 'প্রয়োগমূলক প্রশ্ন (৩)',
        d: newD || 'উচ্চতর দক্ষতামূলক প্রশ্ন (৪)',
        marks: newMarks,
      },
    ]);
    setNewStem('');
    setNewA('');
    setNewB('');
    setNewC('');
    setNewD('');
    setNewQuestionModalOpen(false);
    setWarningMessage(null);
  };

  const handleDeleteQuestion = (id: string) => {
    setCqQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  // Verb Conjugation Engine State
  const [samplePassage, setSamplePassage] = useState(
    'A good student reads attentively every day. He goes to school regularly and writes down lessons carefully. Good students have achieved great success because they worked hard.'
  );

  const [verbList, setVerbList] = useState<VerbConjugationItem[]>([
    {
      id: 'v-1',
      baseForm: 'read',
      pastForm: 'read',
      pastParticiple: 'read',
      presentParticiple: 'reading',
      thirdPersonSingular: 'reads',
      banglaMeaning: 'পড়া',
      exampleSentence: 'He reads attentively.',
      category: 'irregular',
    },
    {
      id: 'v-2',
      baseForm: 'go',
      pastForm: 'went',
      pastParticiple: 'gone',
      presentParticiple: 'going',
      thirdPersonSingular: 'goes',
      banglaMeaning: 'যাওয়া',
      exampleSentence: 'She goes to school regularly.',
      category: 'irregular',
    },
    {
      id: 'v-3',
      baseForm: 'write',
      pastForm: 'wrote',
      pastParticiple: 'written',
      presentParticiple: 'writing',
      thirdPersonSingular: 'writes',
      banglaMeaning: 'লেখা',
      exampleSentence: 'He writes down lessons carefully.',
      category: 'irregular',
    },
    {
      id: 'v-4',
      baseForm: 'achieve',
      pastForm: 'achieved',
      pastParticiple: 'achieved',
      presentParticiple: 'achieving',
      thirdPersonSingular: 'achieves',
      banglaMeaning: 'অর্জন করা',
      exampleSentence: 'They have achieved great success.',
      category: 'regular',
    },
    {
      id: 'v-5',
      baseForm: 'work',
      pastForm: 'worked',
      pastParticiple: 'worked',
      presentParticiple: 'working',
      thirdPersonSingular: 'works',
      banglaMeaning: 'কাজ করা',
      exampleSentence: 'They worked hard.',
      category: 'regular',
    },
  ]);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-rose-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-rose-600/30 border border-rose-500/40 rounded-xl text-rose-300">
            <BookOpen className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                মডিউল ০৬
              </span>
              <span className="text-xs text-rose-200 font-mono font-bold">
                NCTB Suggestions & Question Maker
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              অধ্যায়ভিত্তিক সাজেশন ও প্রশ্নপত্র জেনারেটর
            </h1>
            <p className="text-xs text-rose-200 mt-0.5">
              NCTB পাঠ্যবই ভিত্তিক অধ্যায় সাজেশন, A4 ও Half-A4 প্রিন্টযোগ্য প্রশ্নপত্র এবং ইংরেজি ভার্ব রূপান্তর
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
          onClick={() => setActiveTab('suggestions')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'suggestions'
              ? 'bg-rose-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>অধ্যায়ভিত্তিক সাজেশন (NCTB)</span>
        </button>

        <button
          onClick={() => setActiveTab('generator')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'generator'
              ? 'bg-rose-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Printer className="w-4 h-4" />
          <span>প্রশ্নপত্র তৈরি ও লেআউট (A4 / Half-A4)</span>
        </button>

        <button
          onClick={() => setActiveTab('verb_engine')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'verb_engine'
              ? 'bg-rose-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>ইংরেজি ভার্ব রূপান্তর (৬ ফর্ম ও বাংলা অর্থ)</span>
        </button>
      </div>

      {/* TAB 1: NCTB Chapter Suggestions */}
      {activeTab === 'suggestions' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-rose-700" />
                শ্রেণি ও বিষয়ভিত্তিক অধ্যায় সাজেশন ব্যাংক
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                শিক্ষার্থীদের পরীক্ষার প্রস্তুতির জন্য গুরুত্বপূর্ণ টপিক ও সম্ভাব্য সৃজনশীল প্রশ্নাবলী
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.nameBangla}
                  </option>
                ))}
              </select>

              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
              >
                {classSubjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.nameBangla}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {suggestions.map((sug) => (
              <div
                key={sug.id}
                className="p-4 rounded-xl border border-slate-200 hover:border-rose-300 bg-slate-50/50 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                    অধ্যায় {sug.chapterNo}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                    {sug.importance === 'high' ? '★★★ অতি গুরুত্বপূর্ণ' : 'স্ট্যান্ডার্ড'}
                  </span>
                </div>

                <h3 className="font-bold text-slate-900 text-sm">{sug.chapterTitleBangla}</h3>

                <div className="text-xs text-slate-600 space-y-1">
                  <div className="font-semibold text-slate-700">মূল বিষয়বস্তু:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {sug.keyTopics.map((topic, i) => (
                      <span key={i} className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[11px]">
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/80 text-xs text-slate-500">
                  <span>রেফারেন্স: {sug.textbookReference}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Question Paper Generator */}
      {activeTab === 'generator' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-6">
          {/* Top Controls Toolbar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 no-print">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Printer className="w-5 h-5 text-rose-700" />
                অফিসিয়াল প্রশ্নপত্র লেআউট ও প্রিন্টার ভিউ
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                কনফিগারকৃত পূর্ণমান ও বিষয়ভিত্তিক বণ্টন অনুযায়ী প্রশ্ন তৈরি করুন (A4 / Half-A4 প্রিন্ট)
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setPaperLayout('A4')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  paperLayout === 'A4'
                    ? 'bg-rose-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                A4 পূর্ণ পৃষ্ঠা
              </button>
              <button
                onClick={() => setPaperLayout('Half-A4')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  paperLayout === 'Half-A4'
                    ? 'bg-rose-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Half-A4 পাতা সাশ্রয়ী
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                প্রশ্নপত্র প্রিন্ট
              </button>
            </div>
          </div>

          {/* Configuration Selection Bar */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 no-print">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  শ্রেণি নির্বাচন করুন
                </label>
                <select
                  value={selectedClassId}
                  onChange={(e) => {
                    setSelectedClassId(e.target.value);
                    setSelectedSubjectId('');
                  }}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-600 font-bold bg-white"
                >
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.nameBangla}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  বিষয় নির্বাচন করুন
                </label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-rose-600 rounded-lg focus:ring-2 focus:ring-rose-600 font-bold bg-white text-rose-950"
                >
                  {classSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameBangla} ({s.code}) — পূর্ণমান: {s.fullMarks}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  পরীক্ষার নাম
                </label>
                <input
                  type="text"
                  value={paperTitle}
                  onChange={(e) => setPaperTitle(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg font-bold bg-white"
                  placeholder="১ম সাময়িক পরীক্ষা - ২০২৬"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  সময়
                </label>
                <input
                  type="text"
                  value={paperTime}
                  onChange={(e) => setPaperTime(e.target.value)}
                  className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg font-bold bg-white"
                  placeholder="২ ঘণ্টা ৩০ মিনিট"
                />
              </div>
            </div>

            {/* Subject Marks Configuration Info & Question Tally */}
            {selectedSubjectObj && (
              <div className="pt-2 border-t border-slate-200/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-800">
                    বিষয়: {selectedSubjectObj.nameBangla} ({selectedSubjectObj.code})
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-200 font-bold">
                    বরাদ্দকৃত পূর্ণমান: {configuredFullMarks}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-bold">
                    পাস নম্বর: {configuredPassMarks}
                  </span>
                  {selectedSubjectObj.hasCq && (
                    <span className="text-slate-600">CQ: {selectedSubjectObj.cqFull}</span>
                  )}
                  {selectedSubjectObj.hasMcq && (
                    <span className="text-slate-600">MCQ: {selectedSubjectObj.mcqFull}</span>
                  )}
                  {selectedSubjectObj.hasPractical && (
                    <span className="text-slate-600">ব্যবহারিক: {selectedSubjectObj.practicalFull}</span>
                  )}
                  {selectedSubjectObj.hasContinuousAssessment && (
                    <span className="text-slate-600">ধারাবাহিক: {selectedSubjectObj.continuousAssessmentFull}</span>
                  )}
                  {selectedSubjectObj.hasOral && (
                    <span className="text-slate-600">মৌখিক: {selectedSubjectObj.oralFull}</span>
                  )}
                </div>

                {/* Progress Tally */}
                <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end">
                  <div
                    className={`px-3 py-1 rounded-lg font-bold text-xs flex items-center gap-1.5 ${
                      totalQuestionsMarks === configuredFullMarks
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : totalQuestionsMarks > configuredFullMarks
                        ? 'bg-rose-100 text-rose-800 border border-rose-300'
                        : 'bg-amber-100 text-amber-800 border border-amber-300'
                    }`}
                  >
                    <span>
                      প্রশ্নপত্রের মোট নম্বর: <b>{totalQuestionsMarks}</b> / {configuredFullMarks}
                    </span>
                    {totalQuestionsMarks === configuredFullMarks && <span>(যথাযথ)</span>}
                    {totalQuestionsMarks < configuredFullMarks && (
                      <span>(বাকি {configuredFullMarks - totalQuestionsMarks})</span>
                    )}
                    {totalQuestionsMarks > configuredFullMarks && <span>(বেশি!)</span>}
                  </div>

                  <button
                    onClick={() => {
                      setNewMarks(10);
                      setNewQuestionModalOpen(true);
                      setWarningMessage(null);
                    }}
                    className="px-3 py-1 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-bold text-xs flex items-center gap-1 shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>প্রশ্ন যোগ করুন</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Warning Message Toast */}
          {warningMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold no-print">
              {warningMessage}
            </div>
          )}

          {/* Printable Question Paper Sheet Container */}
          <div
            className={`p-6 sm:p-8 bg-white border border-slate-300 rounded-xl shadow-inner font-['Hind_Siliguri',sans-serif] ${
              paperLayout === 'Half-A4' ? 'max-w-xl mx-auto' : 'max-w-3xl mx-auto'
            }`}
          >
            {/* Header */}
            <div className="text-center border-b-2 border-slate-800 pb-4 space-y-1">
              <h1 className="text-xl font-black text-slate-950">
                {schoolInfo.nameBangla}
              </h1>
              <p className="text-xs text-slate-700">
                কাউন্সিল বাজার, ১নং ধর্মগড়, কাদিহাট, রাণীশংকৈল, ঠাকুরগাঁও • স্কুল কোড: {schoolInfo.schoolCode}
              </p>
              <h2 className="text-base font-extrabold text-slate-900 mt-2">
                {paperTitle}
              </h2>
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 pt-2 px-2 flex-wrap gap-2">
                <span>শ্রেণি: {classes.find((c) => c.id === selectedClassId)?.nameBangla}</span>
                <span>বিষয়: {selectedSubjectObj?.nameBangla || 'বাংলা'}</span>
                <span>সময়: {paperTime}</span>
                <span>পূর্ণমান: {configuredFullMarks}</span>
              </div>
            </div>

            {/* Instruction */}
            <div className="mt-3 text-xs italic text-slate-600 text-center">
              [বিশেষ দ্রষ্টব্য: ডান পাশের সংখ্যা প্রশ্নের পূর্ণমান জ্ঞাপক। প্রতিটি সৃজনশীল প্রশ্নের উত্তর ক্রমানুসারে লেখো।]
            </div>

            {/* Section A: Creative Questions (সৃজনশীল অংশ) */}
            <div className="mt-6 space-y-6">
              <div className="font-black text-sm text-center border-b border-dashed border-slate-300 pb-1">
                সৃজনশীল প্রশ্নাবলি (মোট নম্বর: {totalQuestionsMarks} / {configuredFullMarks})
              </div>

              {cqQuestions.map((q, idx) => (
                <div key={q.id} className="space-y-2 text-xs relative group p-2 rounded hover:bg-slate-50/60">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-slate-900 leading-relaxed flex-1">
                      <span className="font-black mr-1">{idx + 1}।</span>
                      {q.stem}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[11px]">
                        [{q.marks || 10} নম্বর]
                      </span>
                      <button
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="text-slate-400 hover:text-rose-600 no-print p-1"
                        title="প্রশ্নটি অপসারণ করুন"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="pl-4 space-y-1 text-slate-800">
                    <div>ক. {q.a}</div>
                    <div>খ. {q.b}</div>
                    <div>গ. {q.c}</div>
                    <div>ঘ. {q.d}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Add Question Modal */}
          {newQuestionModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm no-print">
              <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b">
                  <h3 className="text-sm font-bold text-slate-900">
                    নতুন সৃজনশীল প্রশ্ন যোগ করুন
                  </h3>
                  <button
                    onClick={() => setNewQuestionModalOpen(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      প্রশ্নের মান (Marks):
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={configuredFullMarks}
                      value={newMarks}
                      onChange={(e) => setNewMarks(Number(e.target.value) || 10)}
                      className="w-full py-1.5 px-3 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      উদ্দীপক (Stem):
                    </label>
                    <textarea
                      rows={3}
                      value={newStem}
                      onChange={(e) => setNewStem(e.target.value)}
                      placeholder="উদ্দীপকের বিবরণ লিখুন..."
                      className="w-full p-2.5 border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-0.5">ক. জ্ঞানমূলক (১)</label>
                      <input
                        type="text"
                        value={newA}
                        onChange={(e) => setNewA(e.target.value)}
                        placeholder="প্রশ্ন লিখুন..."
                        className="w-full p-1.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-0.5">খ. অনুধাবনমূলক (২)</label>
                      <input
                        type="text"
                        value={newB}
                        onChange={(e) => setNewB(e.target.value)}
                        placeholder="প্রশ্ন লিখুন..."
                        className="w-full p-1.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-0.5">গ. প্রয়োগমূলক (৩)</label>
                      <input
                        type="text"
                        value={newC}
                        onChange={(e) => setNewC(e.target.value)}
                        placeholder="প্রশ্ন লিখুন..."
                        className="w-full p-1.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-0.5">ঘ. উচ্চতর দক্ষতামূলক (৪)</label>
                      <input
                        type="text"
                        value={newD}
                        onChange={(e) => setNewD(e.target.value)}
                        placeholder="প্রশ্ন লিখুন..."
                        className="w-full p-1.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t">
                  <button
                    onClick={() => setNewQuestionModalOpen(false)}
                    className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    বাতিল
                  </button>
                  <button
                    onClick={handleAddQuestion}
                    className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold"
                  >
                    প্রশ্ন যোগ করুন
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: English Passage & 6-Form Verb Conjugation Engine */}
      {activeTab === 'verb_engine' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-rose-700" />
                ইংরেজি প্যাসেজ ও ৬-ফর্ম ভার্ব রূপান্তর ইঞ্জিন (Verb Conjugation)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                প্যাসেজের যে কোনো ভার্ব থেকে Base Form (V1), Past (V2), Past Participle (V3), Present Participle (V4), s/es (V5) এবং সঠিক বাংলা অর্থ স্বয়ংক্রিয়ভাবে তৈরি
              </p>
            </div>

            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              ভার্ব শিট প্রিন্ট
            </button>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-700">
              ইংরেজি প্যাসেজ বা অনুচ্ছেদ প্রদান করুন:
            </label>
            <textarea
              rows={3}
              value={samplePassage}
              onChange={(e) => setSamplePassage(e.target.value)}
              className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          {/* 6-Form Verb Conjugation Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-xs uppercase tracking-wide text-slate-700">
                ভার্ব রূপান্তর তালিকা (৬টি রূপ ও বাংলা অর্থ)
              </h3>
              <span className="text-[11px] text-emerald-700 font-bold">
                মোট {verbList.length} টি প্রধান ক্রিয়াপদ চিহ্নিত
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs font-sans">
                <thead className="bg-rose-50 text-rose-950 uppercase font-bold border-b border-rose-200 text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">ক্র.</th>
                    <th className="px-3 py-2.5">বাংলা অর্থ (Meaning)</th>
                    <th className="px-3 py-2.5">Base Form (V1)</th>
                    <th className="px-3 py-2.5">Past Form (V2)</th>
                    <th className="px-3 py-2.5">Past Participle (V3)</th>
                    <th className="px-3 py-2.5">Pres. Participle (-ing / V4)</th>
                    <th className="px-3 py-2.5">3rd Person (-s/es / V5)</th>
                    <th className="px-3 py-2.5">উদাহরণ বাক্য</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {verbList.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-mono font-bold text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5 font-bold text-slate-900 font-['Hind_Siliguri']">
                        {item.banglaMeaning}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-bold text-rose-700">
                        {item.baseForm}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-800">
                        {item.pastForm}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-800">
                        {item.pastParticiple}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-600">
                        {item.presentParticiple}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-600">
                        {item.thirdPersonSingular}
                      </td>
                      <td className="px-3 py-2.5 text-slate-500 italic text-[11px]">
                        {item.exampleSentence}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
