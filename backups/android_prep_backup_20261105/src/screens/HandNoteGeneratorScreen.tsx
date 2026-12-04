import React, { useState, useMemo, useRef } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ChapterHandNote, NctbTextbook, TeachingMaterialUpload } from '../types';
import { INITIAL_CLASS_SUBJECTS } from '../data/classSubjectsData';
import {
  BookOpen,
  Sparkles,
  FileText,
  Upload,
  CheckCircle2,
  Clock,
  AlertCircle,
  AlertTriangle,
  Download,
  Printer,
  Search,
  Filter,
  Plus,
  Trash2,
  Edit3,
  Eye,
  Send,
  Layers,
  ChevronDown,
  ChevronRight,
  BookMarked,
  FileCheck,
  RotateCcw,
  ExternalLink,
  ShieldCheck,
  Check,
  X,
  RefreshCw,
  FolderOpen,
  HelpCircle,
  Tag,
  Share2,
} from 'lucide-react';

interface HandNoteGeneratorScreenProps {
  onBackToDashboard?: () => void;
  initialClassId?: string;
  initialSubjectId?: string;
}

export const HandNoteGeneratorScreen: React.FC<HandNoteGeneratorScreenProps> = ({
  onBackToDashboard,
  initialClassId,
  initialSubjectId,
}) => {
  const {
    classes,
    subjects,
    schoolInfo,
    currentRole,
    currentUser,
    nctbTextbooks,
    teachingMaterials,
    chapterHandNotes,
    generateChapterHandNote,
    saveChapterHandNote,
    updateChapterHandNote,
    updateHandNoteWorkflowStatus,
    uploadTeachingMaterialFile,
    deleteTeachingMaterialFile,
    updateNctbTextbookEdition,
    addNctbTextbookRecord,
    trackHandNoteActivity,
    t,
  } = useSchool();

  // Active module tab
  const [activeTab, setActiveTab] = useState<
    'generator' | 'nctb_vault' | 'materials_upload' | 'handnotes_vault'
  >('generator');

  // Generator selections
  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId || 'class_6');
  
  // Available subjects for selected class (strictly from INITIAL_CLASS_SUBJECTS & context)
  const availableSubjects = useMemo(() => {
    const list = subjects.filter((s) => s.classId === selectedClassId);
    if (list.length > 0) return list;
    return INITIAL_CLASS_SUBJECTS.filter((s) => s.classId === selectedClassId);
  }, [subjects, selectedClassId]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    initialSubjectId || availableSubjects[0]?.id || ''
  );

  // Sync subject if class changes
  React.useEffect(() => {
    if (availableSubjects.length > 0 && !availableSubjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(availableSubjects[0].id);
    }
  }, [availableSubjects, selectedSubjectId]);

  const selectedSubjectObj = useMemo(() => {
    return availableSubjects.find((s) => s.id === selectedSubjectId) || availableSubjects[0];
  }, [availableSubjects, selectedSubjectId]);

  const [academicYear, setAcademicYear] = useState<string>('2026');
  const [noteLanguage, setNoteLanguage] = useState<'bangla' | 'english' | 'both'>('both');

  // Matching NCTB Textbook for class & subject
  const matchingTextbooks = useMemo(() => {
    return nctbTextbooks.filter(
      (b) =>
        b.classId === selectedClassId &&
        (b.subjectId === selectedSubjectId ||
          b.subjectNameBangla.toLowerCase().includes(selectedSubjectObj?.nameBangla?.toLowerCase() || '') ||
          selectedSubjectObj?.nameBangla?.toLowerCase().includes(b.subjectNameBangla?.toLowerCase() || ''))
    );
  }, [nctbTextbooks, selectedClassId, selectedSubjectId, selectedSubjectObj]);

  const activeTextbook = useMemo(() => {
    return matchingTextbooks[0] || nctbTextbooks.find((b) => b.classId === selectedClassId) || null;
  }, [matchingTextbooks, nctbTextbooks, selectedClassId]);

  // Selected Chapter
  const [selectedChapterNo, setSelectedChapterNo] = useState<number>(1);
  const activeChapterData = useMemo(() => {
    return (
      activeTextbook?.chapters.find((c) => Number(c.chapterNo) === Number(selectedChapterNo)) ||
      activeTextbook?.chapters[0] ||
      null
    );
  }, [activeTextbook, selectedChapterNo]);

  // Uploaded materials matching current class, subject, chapter
  const matchingMaterials = useMemo(() => {
    return teachingMaterials.filter(
      (m) =>
        m.classId === selectedClassId &&
        (m.subjectId === selectedSubjectId || m.subjectName === selectedSubjectObj?.nameBangla)
    );
  }, [teachingMaterials, selectedClassId, selectedSubjectId, selectedSubjectObj]);

  const [selectedMaterialIds, setSelectedMaterialIds] = useState<string[]>([]);
  const [customTeacherPrompt, setCustomTeacherPrompt] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationFeedback, setGenerationFeedback] = useState<string | null>(null);

  // Active Draft / Edited Hand Note
  const [currentNote, setCurrentNote] = useState<Partial<ChapterHandNote> | null>(null);

  // Duplicate Note Detection
  const existingDuplicateNote = useMemo(() => {
    return chapterHandNotes.find(
      (n) =>
        n.classId === selectedClassId &&
        (n.subjectId === selectedSubjectId || n.subjectNameBangla === selectedSubjectObj?.nameBangla) &&
        n.academicYear === academicYear &&
        Number(n.chapterNo) === Number(selectedChapterNo)
    );
  }, [chapterHandNotes, selectedClassId, selectedSubjectId, selectedSubjectObj, academicYear, selectedChapterNo]);

  // Print & PDF modal state
  const [printNoteModal, setPrintNoteModal] = useState<ChapterHandNote | null>(null);

  // Headteacher Rejection Modal
  const [rejectionModalNote, setRejectionModalNote] = useState<ChapterHandNote | null>(null);
  const [rejectionReasonText, setRejectionReasonText] = useState<string>('');

  // New Edition Modal
  const [showNewEditionModal, setShowNewEditionModal] = useState<boolean>(false);
  const [editingTextbook, setEditingTextbook] = useState<NctbTextbook | null>(null);
  const [newEditionName, setNewEditionName] = useState<string>('');

  // Material Upload Form
  const [uploadClassId, setUploadClassId] = useState<string>('class_6');
  const [uploadSubjectName, setUploadSubjectName] = useState<string>('বাংলা');
  const [uploadChapterNo, setUploadChapterNo] = useState<number>(1);
  const [uploadChapterTitle, setUploadChapterTitle] = useState<string>('অধ্যায় ১');
  const [uploadNotes, setUploadNotes] = useState<string>('');
  const [selectedUploadFile, setSelectedUploadFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);

  // Vault Filter states
  const [vaultClassFilter, setVaultClassFilter] = useState<string>('all');
  const [vaultStatusFilter, setVaultStatusFilter] = useState<string>('all');
  const [vaultSearchQuery, setVaultSearchQuery] = useState<string>('');

  // Handle Generate Note
  const handleGenerate = async () => {
    setIsGenerating(true);
    setGenerationFeedback(null);

    const supplementaryText = matchingMaterials
      .filter((m) => selectedMaterialIds.includes(m.id))
      .map((m) => `[উপকরণ: ${m.fileName}]:\n${m.extractedText}`)
      .join('\n\n');

    const result = await generateChapterHandNote({
      classId: selectedClassId,
      classNameBangla: classes.find((c) => c.id === selectedClassId)?.nameBangla || 'শ্রেণি',
      classNameEnglish: classes.find((c) => c.id === selectedClassId)?.nameEnglish || 'Class',
      subjectId: selectedSubjectId,
      subjectNameBangla: selectedSubjectObj?.nameBangla || 'বিষয়',
      subjectNameEnglish: selectedSubjectObj?.nameEnglish || 'Subject',
      academicYear,
      textbookTitle: activeTextbook?.bookTitleBangla || 'এনসিটিবি নির্ধারিত পাঠ্যবই',
      textbookEdition: activeTextbook?.edition || '২০২৬ শিক্ষাক্রম',
      chapterNo: selectedChapterNo,
      chapterTitleBangla: activeChapterData?.chapterTitleBangla || `অধ্যায় ${selectedChapterNo}`,
      chapterTitleEnglish: activeChapterData?.chapterTitleEnglish || `Chapter ${selectedChapterNo}`,
      noteLanguage,
      customPrompt: customTeacherPrompt,
      supplementaryText,
    });

    setIsGenerating(false);

    if (result.success && result.generatedNote) {
      const gen = result.generatedNote;
      const initialHandNote: Partial<ChapterHandNote> = {
        classId: selectedClassId,
        classNameBangla: classes.find((c) => c.id === selectedClassId)?.nameBangla || 'শ্রেণি',
        classNameEnglish: classes.find((c) => c.id === selectedClassId)?.nameEnglish || 'Class',
        subjectId: selectedSubjectId,
        subjectNameBangla: selectedSubjectObj?.nameBangla || 'বিষয়',
        subjectNameEnglish: selectedSubjectObj?.nameEnglish || 'Subject',
        academicYear,
        textbookId: activeTextbook?.id || 'nctb-default',
        textbookTitle: activeTextbook?.bookTitleBangla || 'এনসিটিবি নির্ধারিত পাঠ্যবই',
        textbookEdition: activeTextbook?.edition || '২০২৬ শিক্ষাক্রম',
        chapterNo: selectedChapterNo,
        chapterTitleBangla: activeChapterData?.chapterTitleBangla || `অধ্যায় ${selectedChapterNo}`,
        chapterTitleEnglish: activeChapterData?.chapterTitleEnglish || `Chapter ${selectedChapterNo}`,
        noteLanguage,
        version: existingDuplicateNote ? (existingDuplicateNote.version || 1) + 1 : 1,
        status: 'draft',
        authorId: currentUser?.userId || 't-4',
        authorName: currentUser?.name || 'জান্নাতুল ফেরদৌস',
        authorDesignation: 'সহকারী শিক্ষক (Assistant Teacher)',
        chapterIntroduction: gen.chapterIntroduction || '',
        learningObjectives: gen.learningObjectives || [],
        importantTopics: gen.importantTopics || [],
        easyExplanation: gen.easyExplanation || '',
        keyPoints: gen.keyPoints || [],
        definitions: gen.definitions || [],
        wordMeanings: gen.wordMeanings || [],
        verbConjugations: gen.verbConjugations || [],
        mathFormulas: gen.mathFormulas || [],
        solvedExamples: gen.solvedExamples || [],
        earlyChildhoodActivities: gen.earlyChildhoodActivities || [],
        shortQuestions: gen.shortQuestions || [],
        broadQuestions: gen.broadQuestions || [],
        fillInBlanks: gen.fillInBlanks || [],
        mcqs: gen.mcqs || [],
        trueFalse: gen.trueFalse || [],
        matchingPairs: gen.matchingPairs || [],
        grammarExercises: gen.grammarExercises || [],
        exercises: gen.exercises || [],
        chapterSummary: gen.chapterSummary || '',
        examPrepNotes: gen.examPrepNotes || [],
        teacherAdditions: '',
      };

      setCurrentNote(initialHandNote);
      setGenerationFeedback('স্বয়ংক্রিয় হ্যান্ডনোট সফলভাবে তৈরি হয়েছে! নিচের এডিটরে পর্যালোচনা করে সংরক্ষণ করুন।');
    } else {
      setGenerationFeedback(result.message || 'হ্যান্ডনোট তৈরিতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    }
  };

  // Handle Save Draft
  const handleSaveDraft = async (allowOverwrite = false, isNewVersion = false) => {
    if (!currentNote) return;
    const res = await saveChapterHandNote({
      ...currentNote,
      status: 'draft',
      allowOverwrite,
      isNewVersion,
    });

    if (res.success && res.note) {
      setCurrentNote(res.note);
      setGenerationFeedback(`হ্যান্ডনোট সফলভাবে ড্রাফট হিসেবে সংরক্ষিত হয়েছে (সংস্করণ: v${res.note.version})।`);
    } else if (res.duplicate) {
      setGenerationFeedback(`বিদ্যমান হ্যান্ডনোট পাওয়া গেছে। ওভাররাইট করতে চাইলে নিচের বাটন ব্যবহার করুন।`);
    } else {
      setGenerationFeedback(res.message);
    }
  };

  // Handle Submit for Approval
  const handleSubmitForApproval = async () => {
    if (!currentNote) return;
    // Save first if no id
    let noteId = currentNote.id;
    if (!noteId) {
      const saved = await saveChapterHandNote({
        ...currentNote,
        status: 'draft',
      });
      if (saved.success && saved.note) {
        noteId = saved.note.id;
        setCurrentNote(saved.note);
      } else {
        setGenerationFeedback(saved.message);
        return;
      }
    }

    if (noteId) {
      const res = await updateHandNoteWorkflowStatus(noteId, 'submit');
      if (res.success && res.note) {
        setCurrentNote(res.note);
        setGenerationFeedback('হ্যান্ডনোটটি সফলভাবে প্রধান শিক্ষকের পর্যালোচনার জন্য জমা দেওয়া হয়েছে।');
      } else {
        setGenerationFeedback(res.message);
      }
    }
  };

  // Handle Headteacher Approve
  const handleApprove = async (noteId: string) => {
    const res = await updateHandNoteWorkflowStatus(noteId, 'approve');
    if (res.success) {
      if (currentNote && currentNote.id === noteId && res.note) {
        setCurrentNote(res.note);
      }
      setGenerationFeedback('হ্যান্ডনোটটি অনুমোদিত হয়েছে। এখন এটি প্রকাশ (Publish) করতে পারেন।');
    }
  };

  // Handle Headteacher Publish
  const handlePublish = async (noteId: string) => {
    const res = await updateHandNoteWorkflowStatus(noteId, 'publish');
    if (res.success) {
      if (currentNote && currentNote.id === noteId && res.note) {
        setCurrentNote(res.note);
      }
      setGenerationFeedback('হ্যান্ডনোটটি প্রকাশিত হয়েছে এবং শিক্ষার্থী ও অভিভাবকদের জন্য উন্মুক্ত করা হয়েছে।');
    }
  };

  // Handle Headteacher Reject
  const handleReject = async () => {
    if (!rejectionModalNote) return;
    const res = await updateHandNoteWorkflowStatus(rejectionModalNote.id, 'reject', {
      rejectionReason: rejectionReasonText || 'সংশোধন আবশ্যক।',
    });
    if (res.success) {
      setRejectionModalNote(null);
      setRejectionReasonText('');
      setGenerationFeedback('হ্যান্ডনোটটি সংশোধনের জন্য ফেরত পাঠানো হয়েছে।');
    }
  };

  // Handle Upload Material
  const handleMaterialFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUploadFile) return;

    setIsUploading(true);
    setUploadSuccessMsg(null);

    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = reader.result as string;
      const fileExt = selectedUploadFile.name.split('.').pop()?.toLowerCase() || 'pdf';
      let materialType: 'pdf' | 'jpg' | 'jpeg' | 'png' | 'doc' | 'docx' = 'pdf';
      if (['jpg', 'jpeg', 'png'].includes(fileExt)) {
        materialType = fileExt as any;
      } else if (['doc', 'docx'].includes(fileExt)) {
        materialType = fileExt as any;
      }

      const res = await uploadTeachingMaterialFile({
        classId: uploadClassId,
        className: classes.find((c) => c.id === uploadClassId)?.nameBangla || 'শ্রেণি',
        subjectId: `sub-${uploadClassId}-${uploadSubjectName}`,
        subjectName: uploadSubjectName,
        chapterNo: Number(uploadChapterNo),
        chapterTitle: uploadChapterTitle,
        materialType,
        fileName: selectedUploadFile.name,
        fileExtension: fileExt,
        fileSize: selectedUploadFile.size,
        mimeType: selectedUploadFile.type || 'application/octet-stream',
        base64Data,
        notes: uploadNotes,
      });

      setIsUploading(false);
      if (res.success) {
        setUploadSuccessMsg('শিক্ষা উপকরণ সফলভাবে আপলোড ও টেক্সট নিষ্কাশন করা হয়েছে!');
        setSelectedUploadFile(null);
        setUploadNotes('');
      } else {
        setUploadSuccessMsg(res.message);
      }
    };

    reader.readAsDataURL(selectedUploadFile);
  };

  // Filtered Hand Notes in Vault
  const vaultFilteredNotes = useMemo(() => {
    return chapterHandNotes.filter((n) => {
      // Role enforcement: Students & Guardians ONLY see published!
      if ((currentRole === 'student' || currentRole === 'guardian') && n.status !== 'published') {
        return false;
      }

      if (vaultClassFilter !== 'all' && n.classId !== vaultClassFilter) return false;
      if (vaultStatusFilter !== 'all' && n.status !== vaultStatusFilter) return false;

      if (vaultSearchQuery.trim()) {
        const q = vaultSearchQuery.toLowerCase();
        const matchesName =
          n.classNameBangla.toLowerCase().includes(q) ||
          n.subjectNameBangla.toLowerCase().includes(q) ||
          n.chapterTitleBangla.toLowerCase().includes(q) ||
          n.authorName.toLowerCase().includes(q) ||
          (n.chapterIntroduction || '').toLowerCase().includes(q);
        if (!matchesName) return false;
      }
      return true;
    });
  }, [chapterHandNotes, currentRole, vaultClassFilter, vaultStatusFilter, vaultSearchQuery]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-['Hind_Siliguri',sans-serif]">
      {/* Top Header Card */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
              NCTB কারিকুলাম সমন্বিত
            </span>
            <span className="text-xs text-slate-500 font-semibold">
              প্লে থেকে দশম শ্রেণি (১২টি অনুমোদিত শ্রেণি)
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <BookOpen className="w-7 h-7 text-emerald-600" />
            স্বয়ংক্রিয় হ্যান্ডনোট জেনারেটর ও এনসিটিবি ভাণ্ডার
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            পাঠ্যবইয়ের অধ্যায়ভিত্তিক স্বয়ংক্রিয় হ্যান্ডনোট তৈরি, শিক্ষা উপকরণ আপলোড, ওসিআর টেক্সট প্রসেসিং এবং প্রধান শিক্ষকের অনুমোদন ও প্রকাশনা ব্যবস্থা।
          </p>
        </div>

        {onBackToDashboard && (
          <button
            onClick={onBackToDashboard}
            className="self-start md:self-auto px-4 py-2 border border-slate-300 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
          >
            ← ড্যাশবোর্ডে ফিরুন
          </button>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('generator')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
            activeTab === 'generator'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          স্বয়ংক্রিয় হ্যান্ডনোট তৈরি (Generate)
        </button>

        <button
          onClick={() => setActiveTab('nctb_vault')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
            activeTab === 'nctb_vault'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <BookMarked className="w-4 h-4" />
          পাঠ্যবই সংগ্রহ ও এনসিটিবি ভাণ্ডার ({nctbTextbooks.length})
        </button>

        <button
          onClick={() => setActiveTab('materials_upload')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
            activeTab === 'materials_upload'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Upload className="w-4 h-4" />
          শিক্ষা উপকরণ আপলোড ও ওসিআর ({teachingMaterials.length})
        </button>

        <button
          onClick={() => setActiveTab('handnotes_vault')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
            activeTab === 'handnotes_vault'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          হ্যান্ডনোট ভাণ্ডার ও অনুমোদন ({vaultFilteredNotes.length})
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: AUTOMATIC HAND NOTE GENERATOR */}
      {/* ========================================================================= */}
      {activeTab === 'generator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Configuration Panel (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
                <Filter className="w-4 h-4 text-emerald-600" />
                ১. বিষয় ও অধ্যায় নির্বাচন করুন
              </h2>

              {/* 1. Class Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  শ্রেণি (Class) <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedClassId}
                  onChange={(e) => {
                    setSelectedClassId(e.target.value);
                    setSelectedChapterNo(1);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBangla} ({c.nameEnglish})
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  প্লে, নার্সারি, ১ম থেকে ১০ম শ্রেণি (প্রাক ক/খ অন্তর্ভুক্ত নয়)
                </span>
              </div>

              {/* 2. Subject Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  বিষয় (Subject) <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => {
                    setSelectedSubjectId(e.target.value);
                    setSelectedChapterNo(1);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {availableSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameBangla} ({s.nameEnglish})
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Academic Year & Language */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    শিক্ষাবর্ষ (Year)
                  </label>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="2026">২০২৬ (Current)</option>
                    <option value="2025">২০২৫</option>
                    <option value="2024">২০২৪</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    নোটের ভাষা
                  </label>
                  <select
                    value={noteLanguage}
                    onChange={(e) => setNoteLanguage(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="both">উভয় ভাষা (Bilingual)</option>
                    <option value="bangla">বাংলা (Bangla)</option>
                    <option value="english">ইংরেজি (English)</option>
                  </select>
                </div>
              </div>

              {/* 4. NCTB Textbook Reference */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="font-bold flex items-center gap-1 text-emerald-700">
                    <BookMarked className="w-3.5 h-3.5" />
                    এনসিটিবি অনুমোদিত পাঠ্যবই:
                  </span>
                  <span className="text-[11px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                    Official NCTB
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  {activeTextbook?.bookTitleBangla || 'জাতীয় শিক্ষাক্রম ও পাঠ্যপুস্তক বোর্ড প্রণীত বই'}
                </p>
                <p className="text-xs text-slate-500">
                  সংস্করণ: {activeTextbook?.edition || '২০২৬ সংস্করণ'} | মোট অধ্যায়: {activeTextbook?.chapters?.length || 0}টি
                </p>
              </div>

              {/* 5. Chapter Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  অধ্যায় নির্বাচন (Chapter) <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedChapterNo}
                  onChange={(e) => setSelectedChapterNo(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {activeTextbook?.chapters && activeTextbook.chapters.length > 0 ? (
                    activeTextbook.chapters.map((ch) => (
                      <option key={ch.chapterNo} value={ch.chapterNo}>
                        অধ্যায় {ch.chapterNo}: {ch.chapterTitleBangla} (পৃষ্ঠা {ch.pageRange})
                      </option>
                    ))
                  ) : (
                    <option value={1}>অধ্যায় ১: প্রারম্ভিক অধ্যায়</option>
                  )}
                </select>
              </div>

              {/* Chapter Details Preview Card */}
              {activeChapterData && (
                <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-lg text-xs space-y-1.5 text-slate-700">
                  <p className="font-bold text-emerald-900">
                    অধ্যায় {activeChapterData.chapterNo}: {activeChapterData.chapterTitleBangla} ({activeChapterData.chapterTitleEnglish})
                  </p>
                  <p className="text-slate-600">
                    <span className="font-semibold">পৃষ্ঠা পরিসীমা:</span> {activeChapterData.pageRange}
                  </p>
                  <p className="text-slate-600">
                    <span className="font-semibold">মূল বিষয়বস্তু:</span> {activeChapterData.summary}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {activeChapterData.keyTopics?.map((t, i) => (
                      <span key={i} className="bg-white border border-emerald-200 px-2 py-0.5 rounded text-[11px] text-emerald-800">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Duplicate Warning Box */}
              {existingDuplicateNote && (
                <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-900 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        এই অধ্যায়ের জন্য ইতিমধ্যে একটি হ্যান্ডনোট প্রস্তুত রয়েছে!
                      </p>
                      <p className="text-amber-800 mt-0.5">
                        সংস্করণ: v{existingDuplicateNote.version || 1} | স্ট্যাটাস: {existingDuplicateNote.status === 'published' ? 'প্রকাশিত' : existingDuplicateNote.status} | প্রস্তুতকারক: {existingDuplicateNote.authorName}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => setCurrentNote(existingDuplicateNote)}
                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded font-bold text-xs shadow-sm"
                    >
                      বিদ্যমান হ্যান্ডনোট দেখুন
                    </button>
                    <button
                      onClick={() => handleSaveDraft(false, true)}
                      className="px-2.5 py-1 bg-white border border-amber-400 text-amber-900 hover:bg-amber-100 rounded font-bold text-xs"
                    >
                      নতুন সংস্করণ (Revision) করুন
                    </button>
                  </div>
                </div>
              )}

              {/* Supplementary Materials Selection */}
              {matchingMaterials.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-slate-100">
                  <label className="block text-xs font-bold text-slate-700">
                    সংযুক্ত শিক্ষা উপকরণ (ঐচ্ছিক):
                  </label>
                  <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                    {matchingMaterials.map((mat) => (
                      <label
                        key={mat.id}
                        className="flex items-center gap-2 p-1.5 rounded hover:bg-slate-50 border border-slate-100 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedMaterialIds.includes(mat.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedMaterialIds([...selectedMaterialIds, mat.id]);
                            } else {
                              setSelectedMaterialIds(selectedMaterialIds.filter((id) => id !== mat.id));
                            }
                          }}
                          className="rounded text-emerald-600"
                        />
                        <span className="font-semibold text-slate-800 truncate flex-1">
                          {mat.fileName}
                        </span>
                        <span className="text-[10px] text-slate-500 uppercase px-1 bg-slate-200 rounded">
                          {mat.materialType}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Custom Teacher Prompt */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  শিক্ষকের বিশেষ নির্দেশনা (ঐচ্ছিক)
                </label>
                <textarea
                  value={customTeacherPrompt}
                  onChange={(e) => setCustomTeacherPrompt(e.target.value)}
                  placeholder="যেমন: অনুবাদের ওপর বিশেষ গুরুত্ব দাও, সহজে মনে রাখার ছন্দ যুক্ত করো..."
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Generation Button */}
              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white rounded-lg font-bold text-sm shadow-md flex items-center justify-center gap-2 disabled:opacity-50 transition-all cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    হ্যান্ডনোট জেনারেট হচ্ছে...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    ✨ স্বয়ংক্রিয় হ্যান্ডনোট তৈরি করুন (Generate)
                  </>
                )}
              </button>

              {generationFeedback && (
                <div className="p-3 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <p>{generationFeedback}</p>
                </div>
              )}
            </div>
          </div>

          {/* Right Editor & Note Viewer Panel (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {currentNote ? (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                {/* Action Bar Header */}
                <div className="bg-slate-900 text-white p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2 py-0.5 rounded font-bold uppercase tracking-wider bg-emerald-500 text-slate-900">
                        সংস্করণ v{currentNote.version || 1}
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded font-bold ${
                          currentNote.status === 'published'
                            ? 'bg-emerald-600 text-white'
                            : currentNote.status === 'submitted'
                            ? 'bg-amber-500 text-slate-900'
                            : currentNote.status === 'approved'
                            ? 'bg-blue-500 text-white'
                            : 'bg-slate-700 text-slate-200'
                        }`}
                      >
                        স্ট্যাটাস: {currentNote.status}
                      </span>
                    </div>
                    <h3 className="text-base font-bold mt-1 text-emerald-400">
                      {currentNote.classNameBangla} • {currentNote.subjectNameBangla} • অধ্যায় {currentNote.chapterNo}: {currentNote.chapterTitleBangla}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleSaveDraft(true, false)}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded text-xs font-bold border border-slate-700 flex items-center gap-1.5"
                    >
                      খসড়া সংরক্ষণ (Save)
                    </button>

                    {currentRole === 'teacher' && currentNote.status !== 'published' && (
                      <button
                        onClick={handleSubmitForApproval}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-900 rounded text-xs font-bold flex items-center gap-1.5 shadow"
                      >
                        <Send className="w-3.5 h-3.5" />
                        অনুমোদনের জন্য জমা দিন
                      </button>
                    )}

                    {currentRole === 'headteacher' && currentNote.id && (
                      <>
                        {currentNote.status !== 'published' && (
                          <button
                            onClick={() => handlePublish(currentNote.id!)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold flex items-center gap-1.5 shadow"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            প্রকাশ করুন (Publish)
                          </button>
                        )}
                        <button
                          onClick={() => setRejectionModalNote(currentNote as ChapterHandNote)}
                          className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-bold flex items-center gap-1.5"
                        >
                          <X className="w-3.5 h-3.5" />
                          বাতিল / সংশোধন
                        </button>
                      </>
                    )}

                    <button
                      onClick={() => {
                        setPrintNoteModal(currentNote as ChapterHandNote);
                        if (currentNote.id) trackHandNoteActivity(currentNote.id, 'view');
                      }}
                      className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-xs font-bold flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      প্রিন্ট ও পিডিএফ
                    </button>
                  </div>
                </div>

                {/* Structured Sections Preview and In-place Editor */}
                <div className="p-5 space-y-6 max-h-[750px] overflow-y-auto">
                  {/* Legend of Source Tags */}
                  <div className="flex flex-wrap items-center gap-2 p-2 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-600">
                    <span className="font-bold text-slate-700">উপাদান উৎস নির্দেশক:</span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-semibold border border-sky-200">
                      পাঠ্যবই মূল অংশ (Textbook Material)
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 font-semibold border border-purple-200">
                      AI ব্যাখ্যা (AI Explanation)
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold border border-emerald-200">
                      AI অনুশীলন প্রশ্ন (AI Practice Questions)
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold border border-amber-200">
                      শিক্ষকের কাস্টম নোট (Teacher Notes)
                    </span>
                  </div>

                  {/* Section 1: Introduction */}
                  <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm text-slate-800">
                        ১. অধ্যায় পরিচিতি ও প্রাসঙ্গিকতা
                      </h4>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-semibold">
                        AI ব্যাখ্যা
                      </span>
                    </div>
                    <textarea
                      value={currentNote.chapterIntroduction || ''}
                      onChange={(e) =>
                        setCurrentNote({ ...currentNote, chapterIntroduction: e.target.value })
                      }
                      rows={3}
                      className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  {/* Section 2: Learning Objectives */}
                  <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm text-slate-800">
                        ২. শিখনফল (Learning Objectives)
                      </h4>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-semibold">
                        পাঠ্যবই মূল অংশ
                      </span>
                    </div>
                    <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                      {currentNote.learningObjectives?.map((obj, i) => (
                        <li key={i}>{obj}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Section 3: Easy Explanation & Key Points */}
                  <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm text-slate-800">
                        ৩. সহজ ভাষায় বিশদ ব্যাখ্যা ও ধারণাসমূহ
                      </h4>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-semibold">
                        AI ব্যাখ্যা
                      </span>
                    </div>
                    <textarea
                      value={currentNote.easyExplanation || ''}
                      onChange={(e) =>
                        setCurrentNote({ ...currentNote, easyExplanation: e.target.value })
                      }
                      rows={5}
                      className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
                    />
                    <div className="pt-2">
                      <p className="text-xs font-bold text-slate-700 mb-1">স্মরণীয় মূল পয়েন্টসমূহ:</p>
                      <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                        {currentNote.keyPoints?.map((kp, i) => (
                          <li key={i}>{kp}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Section 4: Word Meanings (Every English word has Bangla meaning) */}
                  {currentNote.wordMeanings && currentNote.wordMeanings.length > 0 && (
                    <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm text-slate-800">
                          ৪. গুরুত্বপূর্ণ শব্দার্থ ও পরিভাষা (Word Meanings with Bengali)
                        </h4>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-semibold">
                          পাঠ্যবই মূল অংশ
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border border-slate-200">
                          <thead className="bg-slate-100 text-slate-700 font-bold">
                            <tr>
                              <th className="p-2 border border-slate-200 text-left">শব্দ (Word)</th>
                              <th className="p-2 border border-slate-200 text-left">বাংলা অর্থ (Bangla Meaning)</th>
                              <th className="p-2 border border-slate-200 text-left">পদ (Part of Speech)</th>
                              <th className="p-2 border border-slate-200 text-left">বাক্য প্রয়োগ (Example)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {currentNote.wordMeanings.map((wm, i) => (
                              <tr key={i} className="hover:bg-slate-50">
                                <td className="p-2 border border-slate-200 font-semibold text-slate-800">
                                  {wm.word}
                                </td>
                                <td className="p-2 border border-slate-200 text-emerald-800 font-medium">
                                  {wm.banglaMeaning}
                                </td>
                                <td className="p-2 border border-slate-200 text-slate-600">
                                  {wm.partOfSpeech || '-'}
                                </td>
                                <td className="p-2 border border-slate-200 text-slate-600">
                                  {wm.example || '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Section 5: Verb Conjugation 6-Form Table (For English) */}
                  {currentNote.verbConjugations && currentNote.verbConjugations.length > 0 && (
                    <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm text-slate-800">
                          ৫. ক্রিয়ার ৬টি রূপ রূপান্তর ছক (Verb Conjugation 6-Form Table)
                        </h4>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-semibold">
                          AI ব্যাখ্যা
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-[11px] border border-slate-300">
                          <thead className="bg-emerald-900 text-white font-bold">
                            <tr>
                              <th className="p-2 border border-emerald-800">Base (V1)</th>
                              <th className="p-2 border border-emerald-800">Past (V2)</th>
                              <th className="p-2 border border-emerald-800">P. Participle (V3)</th>
                              <th className="p-2 border border-emerald-800">-ing (V4)</th>
                              <th className="p-2 border border-emerald-800">s/es (V5)</th>
                              <th className="p-2 border border-emerald-800">বাংলা অর্থ</th>
                              <th className="p-2 border border-emerald-800">উদাহরণ বাক্য</th>
                            </tr>
                          </thead>
                          <tbody>
                            {currentNote.verbConjugations.map((v, i) => (
                              <tr key={i} className="hover:bg-slate-50 border-b border-slate-200">
                                <td className="p-2 font-bold text-slate-900">{v.base}</td>
                                <td className="p-2 text-slate-700">{v.past}</td>
                                <td className="p-2 text-slate-700">{v.pastParticiple}</td>
                                <td className="p-2 text-slate-700">{v.presentParticiple}</td>
                                <td className="p-2 text-slate-700">{v.thirdPersonSingular}</td>
                                <td className="p-2 text-emerald-800 font-semibold">{v.banglaMeaning}</td>
                                <td className="p-2 text-slate-600 italic">{v.example}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Section 6: Mathematical Formulas & Solved Examples */}
                  {currentNote.mathFormulas && currentNote.mathFormulas.length > 0 && (
                    <div className="border border-slate-200 rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm text-slate-800">
                          ৬. গণিতের সূত্রাবলি ও ধাপে ধাপে সমাধান (Formulas & Solved Steps)
                        </h4>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-semibold">
                          পাঠ্যবই মূল অংশ
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {currentNote.mathFormulas.map((mf, i) => (
                          <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded text-xs space-y-1">
                            <p className="font-bold text-slate-800">{mf.name}</p>
                            <p className="font-mono text-emerald-800 text-sm font-bold bg-white p-1.5 rounded border border-slate-200">
                              {mf.formula}
                            </p>
                            <p className="text-slate-600">{mf.explanation}</p>
                          </div>
                        ))}
                      </div>

                      {currentNote.solvedExamples && currentNote.solvedExamples.length > 0 && (
                        <div className="pt-2 space-y-2">
                          <p className="text-xs font-bold text-slate-800">নমুনা সমাধানকৃত সমস্যা:</p>
                          {currentNote.solvedExamples.map((se, i) => (
                            <div key={i} className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs space-y-1">
                              <p className="font-bold text-emerald-950">প্রশ্ন: {se.problem}</p>
                              <div className="pl-3 border-l-2 border-emerald-400 space-y-0.5 text-slate-700">
                                {se.steps.map((st, si) => (
                                  <p key={si}>• {st}</p>
                                ))}
                              </div>
                              <p className="font-bold text-emerald-800 pt-1">উত্তর: {se.solution}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Section 7: Play / Nursery Activities */}
                  {currentNote.earlyChildhoodActivities && currentNote.earlyChildhoodActivities.length > 0 && (
                    <div className="border border-slate-200 rounded-lg p-4 space-y-2 bg-amber-50/40">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm text-slate-800">
                          ৭. প্রাক-প্রাথমিক ছড়া ও খেলার ছলে শিক্ষামূলক কাজ
                        </h4>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                          শিশুবান্ধব অ্যাক্টিভিটি
                        </span>
                      </div>
                      {currentNote.earlyChildhoodActivities.map((act, i) => (
                        <div key={i} className="p-3 bg-white border border-amber-200 rounded text-xs space-y-1">
                          <p className="font-bold text-amber-900">{act.activityName}</p>
                          <p className="text-slate-700"><span className="font-semibold">নির্দেশনা:</span> {act.instructions}</p>
                          <p className="text-slate-600"><span className="font-semibold">ছবির বিবরণ:</span> {act.visualAidDescription}</p>
                          {act.rhymeOrLetters && (
                            <p className="text-emerald-800 font-bold bg-amber-100/60 p-1.5 rounded">
                              ছড়া / বর্ণ: {act.rhymeOrLetters}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Section 8: Short Answer Questions */}
                  {currentNote.shortQuestions && currentNote.shortQuestions.length > 0 && (
                    <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm text-slate-800">
                          ৮. সংক্ষিপ্ত প্রশ্নোত্তর (Short Questions & Answers)
                        </h4>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                          AI অনুশীলন প্রশ্ন
                        </span>
                      </div>
                      <div className="space-y-2">
                        {currentNote.shortQuestions.map((sq, i) => (
                          <div key={i} className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs space-y-1">
                            <p className="font-bold text-slate-800">
                              প্রশ্ন {i + 1}: {sq.question} <span className="text-emerald-700">[{sq.marks || 2} নম্বর]</span>
                            </p>
                            <p className="text-slate-700 pl-3 border-l-2 border-emerald-500">
                              <span className="font-semibold">উত্তর:</span> {sq.answer}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Section 9: Broad Questions */}
                  {currentNote.broadQuestions && currentNote.broadQuestions.length > 0 && (
                    <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm text-slate-800">
                          ৯. বর্ণনামূলক ও সৃজনশীল প্রশ্নোত্তর (Broad Questions)
                        </h4>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                          AI অনুশীলন প্রশ্ন
                        </span>
                      </div>
                      <div className="space-y-3">
                        {currentNote.broadQuestions.map((bq, i) => (
                          <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded text-xs space-y-1.5">
                            <p className="font-bold text-slate-900">
                              প্রশ্ন {i + 1}: {bq.question} <span className="text-emerald-700">[{bq.marks || 5} নম্বর]</span>
                            </p>
                            <div className="text-slate-700 whitespace-pre-line pl-3 border-l-2 border-emerald-600 bg-white p-2 rounded">
                              {bq.answer}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Section 10: Fill in the Blanks, MCQs, True/False, Matching */}
                  <div className="border border-slate-200 rounded-lg p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm text-slate-800">
                        ১০. শূন্যস্থান পূরণ, বহুনির্বাচনী ও মিলকরণ
                      </h4>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                        AI অনুশীলন প্রশ্ন
                      </span>
                    </div>

                    {/* Fill in the Blanks */}
                    {currentNote.fillInBlanks && currentNote.fillInBlanks.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-bold text-slate-800">ক) শূন্যস্থান পূরণ করো:</p>
                        <ol className="list-decimal list-inside text-xs text-slate-700 space-y-1 pl-2">
                          {currentNote.fillInBlanks.map((fib, i) => (
                            <li key={i}>
                              {fib.sentenceWithBlank} <span className="font-bold text-emerald-800">[উত্তর: {fib.answer}]</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* MCQs */}
                    {currentNote.mcqs && currentNote.mcqs.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <p className="text-xs font-bold text-slate-800">খ) সঠিক উত্তরটি খাতায় লেখো (MCQ):</p>
                        <div className="space-y-2">
                          {currentNote.mcqs.map((mcq, i) => (
                            <div key={i} className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs space-y-1">
                              <p className="font-bold text-slate-800">{i + 1}. {mcq.question}</p>
                              <div className="grid grid-cols-2 gap-1.5 pl-2">
                                {mcq.options.map((opt, oi) => (
                                  <span
                                    key={oi}
                                    className={`p-1 rounded text-[11px] ${
                                      oi === mcq.answerIndex
                                        ? 'bg-emerald-100 font-bold text-emerald-900 border border-emerald-300'
                                        : 'text-slate-600'
                                    }`}
                                  >
                                    {String.fromCharCode(65 + oi)}) {opt}
                                  </span>
                                ))}
                              </div>
                              {mcq.explanation && (
                                <p className="text-[11px] text-slate-500 italic pl-2">
                                  ব্যাখ্যা: {mcq.explanation}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Matching */}
                    {currentNote.matchingPairs && currentNote.matchingPairs.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <p className="text-xs font-bold text-slate-800">গ) বাম পাশের সাথে ডান পাশের বাক্যাংশ মিলকরণ:</p>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="space-y-1">
                            <p className="font-bold text-slate-700 border-b pb-1">বাম পাশ (Column A)</p>
                            {currentNote.matchingPairs.map((mp, i) => (
                              <p key={i} className="p-1 bg-slate-50 rounded border border-slate-200">
                                {i + 1}. {mp.left}
                              </p>
                            ))}
                          </div>
                          <div className="space-y-1">
                            <p className="font-bold text-slate-700 border-b pb-1">ডান পাশ (Column B)</p>
                            {currentNote.matchingPairs.map((mp, i) => (
                              <p key={i} className="p-1 bg-emerald-50 rounded border border-emerald-200 font-semibold text-emerald-900">
                                → {mp.right}
                              </p>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 11: Summary & Exam Prep Tips */}
                  <div className="border border-slate-200 rounded-lg p-4 space-y-2 bg-teal-50/40">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm text-slate-800">
                        ১১. অধ্যায় সারসংক্ষেপ ও পরীক্ষার প্রস্তুতিমূলক দিকনির্দেশনা
                      </h4>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-semibold">
                        AI পরামর্শ
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{currentNote.chapterSummary}</p>
                    <div className="pt-1">
                      <p className="text-xs font-bold text-emerald-900 mb-1">পরীক্ষায় সর্বোচ্চ নম্বরের টিপস:</p>
                      <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                        {currentNote.examPrepNotes?.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Section 12: Teacher's Custom Additions */}
                  <div className="border border-amber-300 rounded-lg p-4 space-y-2 bg-amber-50/30">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                        <Edit3 className="w-4 h-4 text-amber-600" />
                        ১২. শিক্ষকের নিজস্ব সংযোজন ও কাস্টম নোট (Teacher Custom Notes)
                      </h4>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-amber-200 text-amber-900 font-semibold">
                        শিক্ষকের কাস্টম নোট
                      </span>
                    </div>
                    <textarea
                      value={currentNote.teacherAdditions || ''}
                      onChange={(e) =>
                        setCurrentNote({ ...currentNote, teacherAdditions: e.target.value })
                      }
                      placeholder="এখানে আপনার ব্যক্তিগত অভিজ্ঞতা, ক্লাসে দেওয়া বিশেষ হোমওয়ার্ক, বা বোর্ডের জন্য বিশেষ দাগানো প্রশ্ন যুক্ত করুন..."
                      rows={3}
                      className="w-full text-xs p-2.5 border border-amber-300 rounded focus:ring-2 focus:ring-amber-500 bg-white"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center space-y-3">
                <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-slate-800">
                  কোনো হ্যান্ডনোট এখনো নির্বাচিত বা তৈরি হয়নি
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  বাম পাশের প্যানেল থেকে শ্রেণি, বিষয়, শিক্ষাবর্ষ ও অধ্যায় নির্বাচন করে "স্বয়ংক্রিয় হ্যান্ডনোট তৈরি করুন" বাটনে ক্লিক করুন। অথবা বিদ্যমান হ্যান্ডনোট ভাণ্ডার থেকে যেকোনো নোট পর্যালোচনা করুন।
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: NCTB TEXTBOOKS VAULT */}
      {/* ========================================================================= */}
      {activeTab === 'nctb_vault' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <BookMarked className="w-5 h-5 text-emerald-600" />
                জাতীয় শিক্ষাক্রম ও পাঠ্যপুস্তক বোর্ড (NCTB) পাঠ্যবই সংগ্রহ ভাণ্ডার
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                প্লে থেকে দশম শ্রেণির প্রতিটি বিষয়ের অনুমোদিত পাঠ্যবই, অধ্যায় তালিকা, পৃষ্ঠা পরিসীমা ও সংস্করণ ইতিহাস।
              </p>
            </div>

            {currentRole === 'headteacher' && (
              <button
                onClick={() => {
                  setEditingTextbook(null);
                  setShowNewEditionModal(true);
                }}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                নতুন সংস্করণ যোগ করুন
              </button>
            )}
          </div>

          {/* Textbooks Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {nctbTextbooks.map((book) => (
              <div
                key={book.id}
                className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-3 flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      {book.classNameBangla}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">v{book.version || 1}</span>
                  </div>

                  <h3 className="font-bold text-slate-800 text-sm">{book.bookTitleBangla}</h3>
                  <p className="text-xs text-slate-500">{book.subjectNameBangla} ({book.subjectNameEnglish})</p>

                  <div className="text-xs bg-slate-50 p-2.5 rounded border border-slate-100 space-y-1">
                    <p className="text-slate-600">
                      <span className="font-semibold">সংস্করণ:</span> {book.edition}
                    </p>
                    <p className="text-slate-600">
                      <span className="font-semibold">মোট অধ্যায়:</span> {book.chapters?.length || 0}টি
                    </p>
                    <p className="text-slate-500 text-[11px]">
                      হালনাগাদ: {book.lastUpdated?.split('T')[0]}
                    </p>
                  </div>

                  {/* Chapter Highlights */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-600">অন্তর্ভুক্ত অধ্যায়সমূহ:</span>
                    <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                      {book.chapters?.map((ch) => (
                        <div
                          key={ch.chapterNo}
                          className="text-[11px] text-slate-700 bg-white border border-slate-100 px-2 py-1 rounded flex justify-between"
                        >
                          <span className="truncate">
                            {ch.chapterNo}. {ch.chapterTitleBangla}
                          </span>
                          <span className="text-slate-400 shrink-0 font-mono">পৃ. {ch.pageRange}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  {book.sourceUrl && (
                    <a
                      href={book.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-emerald-700 hover:underline flex items-center gap-1 font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      অফিসিয়াল সোর্স
                    </a>
                  )}

                  <button
                    onClick={() => {
                      setSelectedClassId(book.classId);
                      setSelectedSubjectId(book.subjectId);
                      setSelectedChapterNo(1);
                      setActiveTab('generator');
                    }}
                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold"
                  >
                    হ্যান্ডনোট তৈরি করুন →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: UPLOAD TEACHING MATERIALS & OCR */}
      {/* ========================================================================= */}
      {activeTab === 'materials_upload' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Upload Form (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-4">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2 border-b pb-2">
                <Upload className="w-4 h-4 text-emerald-600" />
                নতুন শিক্ষা উপকরণ আপলোড ও ওসিআর
              </h3>

              <form onSubmit={handleMaterialFileUpload} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    শ্রেণি (Class)
                  </label>
                  <select
                    value={uploadClassId}
                    onChange={(e) => setUploadClassId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameBangla}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    বিষয় (Subject Name)
                  </label>
                  <input
                    type="text"
                    value={uploadSubjectName}
                    onChange={(e) => setUploadSubjectName(e.target.value)}
                    placeholder="যেমন: বাংলা, ইংরেজি, গণিত..."
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      অধ্যায় নং
                    </label>
                    <input
                      type="number"
                      value={uploadChapterNo}
                      onChange={(e) => setUploadChapterNo(Number(e.target.value))}
                      min={1}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      অধ্যায়ের শিরোনাম
                    </label>
                    <input
                      type="text"
                      value={uploadChapterTitle}
                      onChange={(e) => setUploadChapterTitle(e.target.value)}
                      placeholder="যেমন: সততার পুরস্কার"
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                </div>

                {/* File Picker */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ফাইল নির্বাচন করুন (PDF, JPG, PNG, DOC, DOCX)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setSelectedUploadFile(e.target.files[0]);
                      }
                    }}
                    required
                    className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    নোট বা অতিরিক্ত তথ্য
                  </label>
                  <textarea
                    value={uploadNotes}
                    onChange={(e) => setUploadNotes(e.target.value)}
                    placeholder="যেমন: বিগত বছরের বোর্ডের প্রশ্নোত্তর..."
                    rows={2}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isUploading || !selectedUploadFile}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-sm shadow flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isUploading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      ওসিআর ও টেক্সট নিষ্কাশন হচ্ছে...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      উপকরণ আপলোড ও ওসিআর করুন
                    </>
                  )}
                </button>

                {uploadSuccessMsg && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-800">
                    {uploadSuccessMsg}
                  </div>
                )}
              </form>
            </div>
          </div>

          {/* Uploaded Materials List (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-3">
              <h3 className="font-bold text-slate-800 text-sm flex items-center justify-between border-b pb-2">
                <span className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  আপলোডকৃত শিক্ষা উপকরণ তালিকা ({teachingMaterials.length})
                </span>
              </h3>

              {teachingMaterials.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  কোনো শিক্ষা উপকরণ এখনো আপলোড করা হয়নি।
                </p>
              ) : (
                <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                  {teachingMaterials.map((mat) => (
                    <div
                      key={mat.id}
                      className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                              {mat.materialType}
                            </span>
                            <span className="text-xs font-bold text-slate-800">
                              {mat.fileName}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {mat.className} • {mat.subjectName} • অধ্যায় {mat.chapterNo} ({mat.chapterTitle})
                          </p>
                        </div>

                        <button
                          onClick={() => deleteTeachingMaterialFile(mat.id)}
                          className="text-red-500 hover:text-red-700 p-1"
                          title="মুছে ফেলুন"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Extracted Text Preview */}
                      <div className="bg-white p-2.5 rounded border border-slate-200 text-xs text-slate-700 space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 border-b pb-1">
                          <span>নিষ্কাশিত টেক্সট (Method: {mat.extractionMethod})</span>
                          <span>আকার: {(mat.fileSize / 1024).toFixed(1)} KB</span>
                        </div>
                        <p className="text-slate-600 line-clamp-3 italic">
                          {mat.extractedText || 'টেক্সট নেই'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: HAND NOTES VAULT & HEADTEACHER APPROVAL FLOW */}
      {/* ========================================================================= */}
      {activeTab === 'handnotes_vault' && (
        <div className="space-y-5">
          {/* Filter Bar */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="নোট খুঁজুন (বিষয়, অধ্যায়, শিক্ষক)..."
                  value={vaultSearchQuery}
                  onChange={(e) => setVaultSearchQuery(e.target.value)}
                  className="pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs w-60 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <select
                value={vaultClassFilter}
                onChange={(e) => setVaultClassFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
              >
                <option value="all">সকল শ্রেণি (All Classes)</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameBangla}
                  </option>
                ))}
              </select>

              <select
                value={vaultStatusFilter}
                onChange={(e) => setVaultStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
              >
                <option value="all">সকল স্ট্যাটাস</option>
                <option value="published">প্রকাশিত (Published)</option>
                <option value="submitted">অনুমোদনের অপেক্ষায় (Submitted)</option>
                <option value="approved">অনুমোদিত (Approved)</option>
                <option value="draft">খসড়া (Draft)</option>
                <option value="rejected">সংশোধনে ফেরত (Rejected)</option>
              </select>
            </div>

            <span className="text-xs font-semibold text-slate-500">
              মোট নোট: {vaultFilteredNotes.length}টি
            </span>
          </div>

          {/* Notes Cards */}
          {vaultFilteredNotes.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center text-slate-500 text-xs">
              কোনো হ্যান্ডনোট পাওয়া যায়নি।
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {vaultFilteredNotes.map((note) => (
                <div
                  key={note.id}
                  className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-3 flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {note.classNameBangla}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                          note.status === 'published'
                            ? 'bg-emerald-100 text-emerald-800'
                            : note.status === 'submitted'
                            ? 'bg-amber-100 text-amber-800'
                            : note.status === 'approved'
                            ? 'bg-blue-100 text-blue-800'
                            : note.status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {note.status === 'published'
                          ? 'প্রকাশিত (Published)'
                          : note.status === 'submitted'
                          ? 'অপেক্ষমান (Submitted)'
                          : note.status === 'approved'
                          ? 'অনুমোদিত'
                          : note.status === 'rejected'
                          ? 'সংশোধন প্রয়োজন'
                          : 'খসড়া'}
                      </span>
                    </div>

                    <h3 className="font-bold text-slate-900 text-sm">
                      অধ্যায় {note.chapterNo}: {note.chapterTitleBangla}
                    </h3>
                    <p className="text-xs text-slate-600">{note.subjectNameBangla} ({note.academicYear})</p>

                    <div className="text-[11px] text-slate-500 space-y-0.5 bg-slate-50 p-2 rounded">
                      <p>শিক্ষক: {note.authorName} ({note.authorDesignation})</p>
                      <p>সংস্করণ: v{note.version || 1} • তারিখ: {note.createdAt?.split('T')[0]}</p>
                      {note.approvedByName && (
                        <p className="text-emerald-700 font-semibold">
                          অনুমোদনকারী: {note.approvedByName}
                        </p>
                      )}
                    </div>

                    {note.rejectionReason && (
                      <div className="p-2 bg-red-50 border border-red-200 rounded text-[11px] text-red-800">
                        <span className="font-bold">সংশোধনের কারণ:</span> {note.rejectionReason}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setCurrentNote(note);
                          setActiveTab('generator');
                        }}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-bold"
                      >
                        দেখুন / সম্পাদনা
                      </button>

                      <button
                        onClick={() => {
                          setPrintNoteModal(note);
                          trackHandNoteActivity(note.id, 'view');
                        }}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold flex items-center gap-1"
                      >
                        <Printer className="w-3 h-3" />
                        প্রিন্ট
                      </button>
                    </div>

                    {/* Headteacher Controls */}
                    {currentRole === 'headteacher' && (
                      <div className="flex items-center gap-1">
                        {note.status === 'submitted' && (
                          <button
                            onClick={() => handleApprove(note.id)}
                            className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold"
                            title="অনুমোদন করুন"
                          >
                            অনুমোদন
                          </button>
                        )}
                        {note.status !== 'published' && (
                          <button
                            onClick={() => handlePublish(note.id)}
                            className="px-2 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-xs font-bold"
                            title="প্রকাশ করুন"
                          >
                            প্রকাশ
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: PROFESSIONAL A4 PRINT & PDF VIEWER */}
      {/* ========================================================================= */}
      {printNoteModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Top Controls */}
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between no-print">
              <div>
                <h3 className="font-bold text-sm text-emerald-400">
                  কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ - অফিসিয়াল হ্যান্ডনোট
                </h3>
                <p className="text-xs text-slate-300">
                  {printNoteModal.classNameBangla} • {printNoteModal.subjectNameBangla} • অধ্যায় {printNoteModal.chapterNo}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow"
                >
                  <Printer className="w-3.5 h-3.5" />
                  মুদ্রণ করুন (Print)
                </button>
                <button
                  onClick={() => setPrintNoteModal(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable A4 Body */}
            <div className="p-8 overflow-y-auto space-y-6 text-slate-800 print:p-0">
              {/* Official School Header */}
              <div className="text-center border-b-2 border-emerald-900 pb-4 space-y-1">
                <h1 className="text-xl sm:text-2xl font-extrabold text-emerald-950 font-['Hind_Siliguri']">
                  কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ
                </h1>
                <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wide">
                  Council Collegiate School and College
                </h2>
                <p className="text-xs text-slate-600">
                  বিদ্যালয় কোড: <span className="font-bold">491957</span> | ইএমআইএস কোড: <span className="font-bold">00702040143</span>
                </p>
                <p className="text-xs text-slate-600">
                  কাউন্সিল বাজার, ১নং ধর্মগড়, রানীশংকৈল, ঠাকুরগাঁও | প্রধান শিক্ষক: মোঃ সোহেল রানা (01324221733, 01792997726)
                </p>
              </div>

              {/* Hand Note Information Strip */}
              <div className="bg-slate-50 border border-slate-300 rounded p-3 text-xs grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <span className="font-bold text-slate-700 block">শ্রেণি:</span>
                  <span>{printNoteModal.classNameBangla} ({printNoteModal.classNameEnglish})</span>
                </div>
                <div>
                  <span className="font-bold text-slate-700 block">বিষয়:</span>
                  <span>{printNoteModal.subjectNameBangla}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-700 block">অধ্যায়:</span>
                  <span>অধ্যায় {printNoteModal.chapterNo}: {printNoteModal.chapterTitleBangla}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-700 block">শিক্ষাবর্ষ ও সংস্করণ:</span>
                  <span>{printNoteModal.academicYear} (v{printNoteModal.version || 1})</span>
                </div>
              </div>

              {/* Introduction & Objectives */}
              <div className="space-y-2">
                <h3 className="font-bold text-sm text-emerald-900 border-b border-emerald-200 pb-1">
                  ১. অধ্যায় পরিচিতি ও মূল বক্তব্য
                </h3>
                <p className="text-xs leading-relaxed text-slate-700">
                  {printNoteModal.chapterIntroduction}
                </p>

                {printNoteModal.learningObjectives && printNoteModal.learningObjectives.length > 0 && (
                  <div className="pt-1">
                    <p className="text-xs font-bold text-slate-800">শিখনফলসমূহ:</p>
                    <ul className="list-disc list-inside text-xs text-slate-700 space-y-0.5 pl-2">
                      {printNoteModal.learningObjectives.map((lo, i) => (
                        <li key={i}>{lo}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Easy Explanation & Key Points */}
              <div className="space-y-2">
                <h3 className="font-bold text-sm text-emerald-900 border-b border-emerald-200 pb-1">
                  ২. বিষয়বস্তুর সহজ ব্যাখ্যা ও ধারণাসমূহ
                </h3>
                <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                  {printNoteModal.easyExplanation}
                </p>
                {printNoteModal.keyPoints && printNoteModal.keyPoints.length > 0 && (
                  <div className="bg-slate-50 p-3 rounded border border-slate-200 mt-2">
                    <p className="text-xs font-bold text-slate-800 mb-1">স্মরণীয় মূল পয়েন্টসমূহ:</p>
                    <ul className="list-disc list-inside text-xs text-slate-700 space-y-0.5">
                      {printNoteModal.keyPoints.map((kp, i) => (
                        <li key={i}>{kp}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Word Meanings Table */}
              {printNoteModal.wordMeanings && printNoteModal.wordMeanings.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-bold text-sm text-emerald-900 border-b border-emerald-200 pb-1">
                    ৩. শব্দার্থ ও পরিভাষা (Word Meanings with Bengali)
                  </h3>
                  <table className="w-full text-xs border border-slate-300">
                    <thead className="bg-slate-100 font-bold text-slate-800">
                      <tr>
                        <th className="p-1.5 border border-slate-300 text-left">শব্দ</th>
                        <th className="p-1.5 border border-slate-300 text-left">বাংলা অর্থ</th>
                        <th className="p-1.5 border border-slate-300 text-left">পদ</th>
                        <th className="p-1.5 border border-slate-300 text-left">বাক্য প্রয়োগ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {printNoteModal.wordMeanings.map((wm, i) => (
                        <tr key={i} className="border-b border-slate-200">
                          <td className="p-1.5 border border-slate-300 font-bold">{wm.word}</td>
                          <td className="p-1.5 border border-slate-300 font-semibold text-emerald-900">{wm.banglaMeaning}</td>
                          <td className="p-1.5 border border-slate-300 text-slate-600">{wm.partOfSpeech || '-'}</td>
                          <td className="p-1.5 border border-slate-300 text-slate-600">{wm.example || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* English 6-Form Verb Table */}
              {printNoteModal.verbConjugations && printNoteModal.verbConjugations.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-bold text-sm text-emerald-900 border-b border-emerald-200 pb-1">
                    ৪. ক্রিয়ার ৬টি রূপ রূপান্তর ছক (Verb Conjugation 6-Form Table)
                  </h3>
                  <table className="w-full text-[11px] border border-slate-300">
                    <thead className="bg-emerald-950 text-white font-bold">
                      <tr>
                        <th className="p-1.5 border border-emerald-900">Base</th>
                        <th className="p-1.5 border border-emerald-900">Past</th>
                        <th className="p-1.5 border border-emerald-900">Past Part.</th>
                        <th className="p-1.5 border border-emerald-900">-ing</th>
                        <th className="p-1.5 border border-emerald-900">s/es</th>
                        <th className="p-1.5 border border-emerald-900">বাংলা অর্থ</th>
                        <th className="p-1.5 border border-emerald-900">উদাহরণ বাক্য</th>
                      </tr>
                    </thead>
                    <tbody>
                      {printNoteModal.verbConjugations.map((v, i) => (
                        <tr key={i} className="border-b border-slate-300">
                          <td className="p-1.5 border border-slate-300 font-bold">{v.base}</td>
                          <td className="p-1.5 border border-slate-300">{v.past}</td>
                          <td className="p-1.5 border border-slate-300">{v.pastParticiple}</td>
                          <td className="p-1.5 border border-slate-300">{v.presentParticiple}</td>
                          <td className="p-1.5 border border-slate-300">{v.thirdPersonSingular}</td>
                          <td className="p-1.5 border border-slate-300 font-semibold text-emerald-900">{v.banglaMeaning}</td>
                          <td className="p-1.5 border border-slate-300 italic text-slate-600">{v.example}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Questions Section */}
              {printNoteModal.shortQuestions && printNoteModal.shortQuestions.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-bold text-sm text-emerald-900 border-b border-emerald-200 pb-1">
                    ৫. সংক্ষিপ্ত প্রশ্নোত্তর
                  </h3>
                  <div className="space-y-2">
                    {printNoteModal.shortQuestions.map((sq, i) => (
                      <div key={i} className="text-xs space-y-0.5">
                        <p className="font-bold text-slate-900">প্রশ্ন {i + 1}: {sq.question}</p>
                        <p className="text-slate-700 pl-3">উত্তর: {sq.answer}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Broad Questions */}
              {printNoteModal.broadQuestions && printNoteModal.broadQuestions.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-bold text-sm text-emerald-900 border-b border-emerald-200 pb-1">
                    ৬. বর্ণনামূলক ও সৃজনশীল প্রশ্নোত্তর
                  </h3>
                  <div className="space-y-3">
                    {printNoteModal.broadQuestions.map((bq, i) => (
                      <div key={i} className="text-xs space-y-1">
                        <p className="font-bold text-slate-900">প্রশ্ন {i + 1}: {bq.question}</p>
                        <p className="text-slate-700 pl-3 whitespace-pre-line border-l border-slate-300">
                          {bq.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Teacher Notes */}
              {printNoteModal.teacherAdditions && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded text-xs space-y-1">
                  <p className="font-bold text-amber-950">শিক্ষকের বিশেষ নোট ও নির্দেশনা:</p>
                  <p className="text-slate-700 whitespace-pre-line">{printNoteModal.teacherAdditions}</p>
                </div>
              )}

              {/* Signatures */}
              <div className="pt-10 flex items-center justify-between text-xs text-slate-700 border-t border-slate-300">
                <div className="text-center space-y-1">
                  <div className="w-40 border-b border-slate-400 mx-auto"></div>
                  <p className="font-bold">{printNoteModal.authorName}</p>
                  <p className="text-slate-500">{printNoteModal.authorDesignation || 'বিষয় শিক্ষক'}</p>
                </div>

                <div className="text-center space-y-1">
                  <div className="w-40 border-b border-slate-400 mx-auto"></div>
                  <p className="font-bold">{printNoteModal.approvedByName || 'মোঃ সোহেল রানা'}</p>
                  <p className="text-slate-500">প্রধান শিক্ষক, কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: HEADTEACHER REJECTION WITH REASON */}
      {/* ========================================================================= */}
      {rejectionModalNote && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4">
            <h3 className="font-bold text-base text-slate-800 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              হ্যান্ডনোট সংশোধনের জন্য ফেরত পাঠান
            </h3>

            <p className="text-xs text-slate-600">
              {rejectionModalNote.classNameBangla} • {rejectionModalNote.subjectNameBangla} • অধ্যায় {rejectionModalNote.chapterNo}
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                সংশোধনের সুনির্দিষ্ট কারণ বা মন্তব্য লিখুন:
              </label>
              <textarea
                value={rejectionReasonText}
                onChange={(e) => setRejectionReasonText(e.target.value)}
                placeholder="যেমন: শব্দার্থ অংশে আরও ৫টি শব্দ যুক্ত করুন, সৃজনশীল প্রশ্নের সমাধান আরও স্পষ্ট করুন..."
                rows={3}
                required
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-red-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => setRejectionModalNote(null)}
                className="px-3 py-1.5 border border-slate-300 rounded text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                বাতিল
              </button>
              <button
                onClick={handleReject}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-bold shadow"
              >
                সংশোধন নির্দেশ পাঠান
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
