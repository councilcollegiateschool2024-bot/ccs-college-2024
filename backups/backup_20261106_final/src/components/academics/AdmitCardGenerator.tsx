import React, { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import { getElementImageDataUrl } from '../../utils/pdfExport';
import { useSchool } from '../../context/SchoolContext';
import { Student, AdmitCardRecord, AdmitCardLayout } from '../../types';
import { OfficialLogo } from '../OfficialLogo';
import { SchoolHeader } from '../SchoolHeader';
import {
  getAdmitCardsHistory,
  saveAdmitCardsBatch,
  deleteAdmitCardRecord,
  compressPassportPhoto,
} from '../../utils/idbStorage';
import {
  Printer,
  Download,
  Award,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Eye,
  Trash2,
  Calendar,
  Building,
  User,
  Layers,
  FileText,
  Clock,
  Sparkles,
  Camera,
  Image as ImageIcon,
  Check,
  FileDown,
} from 'lucide-react';

const DEFAULT_INSTRUCTIONS = [
  '১. পরীক্ষার্থীদের অবশ্যই পরীক্ষার শুরুর অন্তত ৩০ মিনিট পূর্বে নিজ নিজ আসন গ্রহণ করতে হবে।',
  '২. এই প্রবেশপত্র (Admit Card) ব্যতীত কোনো অবস্থাতেই পরীক্ষা কক্ষে প্রবেশ করতে দেওয়া হবে না।',
  '৩. পরীক্ষা কক্ষে মোবাইল ফোন, ক্যালকুলেটর (অননুমোদিত) বা কোনো প্রকার অসদুপায় সংক্রান্ত সামগ্রী বহন সম্পূর্ণ নিষিদ্ধ।',
  '৪. উত্তরপত্রের কভার পৃষ্ঠায় রোল নম্বর, শ্রেণি ও অন্যান্য তথ্য সতর্কতার সাথে সঠিকভাবে পূরণ করতে হবে।',
  '৫. প্রবেশপত্রটি যত্নসহকারে সংরক্ষণ করতে হবে এবং পরীক্ষা চলাকালীন প্রত্যহ পরিদর্শকের নিকট প্রদর্শন করতে হবে।',
];

export const AdmitCardGenerator: React.FC = () => {
  const {
    students,
    classes,
    exams,
    subjects,
    examRoutines,
    schoolInfo,
    currentRole,
    language,
    t,
    updateStudent,
    feeReceipts,
    feeWaivers,
    approveFeeWaiver,
  } = useSchool();

  const [selectedClassId, setSelectedClassId] = useState<string>('class_6');
  const [selectedExamId, setSelectedExamId] = useState<string>('exam-2026-term1');
  const [sessionYear, setSessionYear] = useState<string>('2026');
  const [examCenter, setExamCenter] = useState<string>(
    'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস, রানীশংকৈল, ঠাকুরগাঁও'
  );
  const [startDate, setStartDate] = useState<string>('2026-04-15');
  const [endDate, setEndDate] = useState<string>('2026-04-30');
  const [layoutMode, setLayoutMode] = useState<AdmitCardLayout>('two_per_page');
  const [includeRoutine, setIncludeRoutine] = useState<boolean>(true);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('all');
  const [customInstructions, setCustomInstructions] = useState<string[]>(DEFAULT_INSTRUCTIONS);
  const [generatedCards, setGeneratedCards] = useState<AdmitCardRecord[]>([]);
  const [archivedCards, setArchivedCards] = useState<AdmitCardRecord[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'generate' | 'preview' | 'archive'>('generate');
  const [actionMessage, setActionMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [downloadingCardId, setDownloadingCardId] = useState<string | null>(null);
  const [isBulkDownloading, setIsBulkDownloading] = useState<boolean>(false);

  // Sync dates from selected exam
  useEffect(() => {
    const exam = exams.find((e) => e.id === selectedExamId);
    if (exam) {
      if (exam.startDate) setStartDate(exam.startDate);
      if (exam.endDate) setEndDate(exam.endDate);
      if (exam.session) setSessionYear(exam.session);
    }
  }, [selectedExamId, exams]);

  // Load archive history from IndexedDB
  const loadArchive = async () => {
    try {
      const records = await getAdmitCardsHistory();
      setArchivedCards(records);
    } catch (err) {
      console.error('Failed to load admit card archive:', err);
    }
  };

  useEffect(() => {
    loadArchive();
  }, []);

  const classStudents = students
    .filter((s) => s.classId === selectedClassId && s.status === 'active')
    .sort((a, b) => a.rollNo - b.rollNo);

  const currentExam = exams.find((e) => e.id === selectedExamId) || exams[0];
  const currentClass = classes.find((c) => c.id === selectedClassId);

  // Get matching routine items for this class and exam if available
  const routineSlots = examRoutines.filter(
    (r) => r.classId === selectedClassId && (r.examId === selectedExamId || !r.examId)
  );

  // Generate Admit Cards
  const handleGenerate = async () => {
    // Validation
    if (!startDate || !endDate) {
      setActionMessage({ text: 'সতর্কতা: পরীক্ষার শুরুর ও শেষের তারিখ নির্ধারণ করুন!', isError: true });
      return;
    }
    if (classStudents.length === 0) {
      setActionMessage({ text: 'সতর্কতা: নির্বাচিত শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি!', isError: true });
      return;
    }

    setIsGenerating(true);
    setActionMessage(null);

    const targetStudents =
      selectedStudentId === 'all'
        ? classStudents
        : classStudents.filter((s) => s.id === selectedStudentId);

    const classCode = selectedClassId.replace('class_', '').padStart(2, '0');
    const newCards: AdmitCardRecord[] = targetStudents.map((st) => {
      const rollPadded = String(st.rollNo).padStart(3, '0');
      const admitCardNo = `ADM-${sessionYear}-C${classCode}-${rollPadded}`;

      return {
        id: `admit-${st.id}-${selectedExamId}-${sessionYear}`,
        admitCardNo,
        studentId: st.id,
        studentNameBangla: st.nameBangla,
        studentNameEnglish: st.nameEnglish,
        rollNo: st.rollNo,
        classId: selectedClassId,
        section: st.section || 'A',
        session: sessionYear,
        examId: selectedExamId,
        examNameBangla: currentExam?.nameBangla || 'সাময়িক পরীক্ষা',
        examNameEnglish: currentExam?.nameEnglish || 'Terminal Examination',
        startDate,
        endDate,
        examCenter,
        roomNo: `কক্ষ-${100 + Math.ceil(st.rollNo / 25)}`,
        instructions: customInstructions,
        photoUrl: st.photoUrl,
        generatedAt: new Date().toISOString(),
        generatedBy: 'মোঃ সোহেল রানা (Md. Sohel Rana)',
      };
    });

    try {
      await saveAdmitCardsBatch(newCards);
      await loadArchive();
      setGeneratedCards(newCards);
      setActiveSubTab('preview');
      setActionMessage({
        text: `সফল! ${newCards.length} টি ডিজিটাল প্রবেশপত্র প্রস্তুত করা হয়েছে।`,
        isError: false,
      });
    } catch (err) {
      console.error(err);
      setActionMessage({ text: 'প্রবেশপত্র সংরক্ষণ করতে সমস্যা হয়েছে', isError: true });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteArchived = async (id: string) => {
    if (!window.confirm('আপনি কি এই সংরক্ষিত প্রবেশপত্রটি মুছে ফেলতে চান?')) return;
    try {
      await deleteAdmitCardRecord(id);
      await loadArchive();
      setActionMessage({ text: 'সংরক্ষিত প্রবেশপত্রটি মুছে ফেলা হয়েছে।', isError: false });
    } catch (err) {
      console.error(err);
      setActionMessage({ text: 'প্রবেশপত্র মুছতে সমস্যা হয়েছে', isError: true });
    }
  };

  // Upload or Update Student Photo directly from Admit Card
  const handleUploadCardPhoto = async (studentId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setActionMessage({ text: 'অনুগ্রহ করে ছবি ফরম্যাটের ফাইল (JPG, PNG, WebP) নির্বাচন করুন', isError: true });
      return;
    }

    try {
      setActionMessage({ text: 'ছবি পাসপোর্ট মাপে ক্রপ ও অপ্টিমাইজ করা হচ্ছে...', isError: false });
      const compressed = await compressPassportPhoto(file, 300, 360, 0.88);
      
      // Update persistent student state in context and IndexedDB
      updateStudent(studentId, { photoUrl: compressed.dataUrl });

      // Update current generated cards view
      setGeneratedCards((prev) =>
        prev.map((c) => (c.studentId === studentId ? { ...c, photoUrl: compressed.dataUrl } : c))
      );

      // Also persist updated batch in IndexedDB
      const updatedBatch = generatedCards.map((c) =>
        c.studentId === studentId ? { ...c, photoUrl: compressed.dataUrl } : c
      );
      await saveAdmitCardsBatch(updatedBatch);
      await loadArchive();

      setActionMessage({
        text: 'সফল! শিক্ষার্থীর পাসপোর্ট ছবি প্রবেশপত্রে আপডেট ও স্থায়ীভাবে সংরক্ষণ করা হয়েছে।',
        isError: false,
      });
    } catch (err) {
      console.error('Failed to update student photo on admit card:', err);
      setActionMessage({ text: 'ছবি আপলোড করতে ব্যর্থ হয়েছে। আবার চেষ্টা করুন।', isError: true });
    } finally {
      e.target.value = '';
    }
  };

  // Real PDF Download for Individual Student Admit Card
  const handleDownloadSingleCardPDF = async (card: AdmitCardRecord) => {
    const cardEl = document.getElementById(`admit-card-${card.id}`);
    if (!cardEl) {
      setActionMessage({ text: 'প্রবেশপত্রের উপাদান খুঁজে পাওয়া যায়নি!', isError: true });
      return;
    }

    setDownloadingCardId(card.id);
    setActionMessage({
      text: `${card.studentNameBangla} (রোল ${card.rollNo})-এর অফিসিয়াল প্রবেশপত্র PDF তৈরি হচ্ছে...`,
      isError: false,
    });

    try {
      const imgData = await getElementImageDataUrl(cardEl, { pixelRatio: 2.2, quality: 0.95 });
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 12;
      const printableWidth = pageWidth - margin * 2;
      const originalW = cardEl.offsetWidth || 700;
      const originalH = cardEl.offsetHeight || 500;
      const imgHeight = (originalH * printableWidth) / originalW;

      let posY = margin;
      if (imgHeight < pageHeight - margin * 2) {
        posY = (pageHeight - imgHeight) / 2;
      }

      pdf.addImage(imgData, 'PNG', margin, posY, printableWidth, Math.min(imgHeight, pageHeight - margin * 2));

      const classCode = card.classId.replace('class_', '').padStart(2, '0');
      const fileName = `AdmitCard_Class_${classCode}_Roll_${card.rollNo}.pdf`;
      pdf.save(fileName);

      setActionMessage({
        text: `সফল! ${card.studentNameBangla}-এর প্রবেশপত্র PDF সফলভাবে ডাউনলোড হয়েছে (${fileName})।`,
        isError: false,
      });
    } catch (err) {
      console.error('Failed to generate single admit card PDF:', err);
      setActionMessage({ text: 'PDF ডাউনলোড তৈরি করতে সমস্যা হয়েছে। দয়া করে আবার চেষ্টা করুন।', isError: true });
    } finally {
      setDownloadingCardId(null);
    }
  };

  // Real Bulk PDF Download for All Generated Admit Cards
  const handleDownloadBulkPDF = async () => {
    if (generatedCards.length === 0) {
      setActionMessage({ text: 'কোনো প্রবেশপত্র প্রস্তুত নেই!', isError: true });
      return;
    }

    setIsBulkDownloading(true);
    setActionMessage({
      text: `সকল প্রবেশপত্র PDF রূপান্তর শুরু হয়েছে (মোট ${generatedCards.length} টি)... অনুগ্রহ করে অপেক্ষা করুন।`,
      isError: false,
    });

    try {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 10;
      const printableWidth = pageWidth - margin * 2;

      if (layoutMode === 'two_per_page') {
        // Group 2 cards per A4 page
        const totalPages = Math.ceil(generatedCards.length / 2);
        for (let p = 0; p < totalPages; p++) {
          if (p > 0) pdf.addPage();

          const card1 = generatedCards[p * 2];
          const card2 = generatedCards[p * 2 + 1];

          // Render card 1
          const el1 = document.getElementById(`admit-card-${card1.id}`);
          if (el1) {
            const img1 = await getElementImageDataUrl(el1, { pixelRatio: 2, quality: 0.92 });
            const w1 = el1.offsetWidth || 700;
            const h1 = ((el1.offsetHeight || 450) * printableWidth) / w1;
            pdf.addImage(img1, 'PNG', margin, 10, printableWidth, Math.min(h1, 134));
          }

          // Render card 2 (if exists)
          if (card2) {
            const el2 = document.getElementById(`admit-card-${card2.id}`);
            if (el2) {
              const img2 = await getElementImageDataUrl(el2, { pixelRatio: 2, quality: 0.92 });
              const w2 = el2.offsetWidth || 700;
              const h2 = ((el2.offsetHeight || 450) * printableWidth) / w2;

              // Draw middle cutting guide line
              pdf.setDrawColor(180, 180, 180);
              pdf.setLineDashPattern([2, 2], 0);
              pdf.line(margin, 148, pageWidth - margin, 148);

              pdf.addImage(img2, 'PNG', margin, 153, printableWidth, Math.min(h2, 134));
            }
          }
        }
      } else {
        // 1 card per page
        for (let i = 0; i < generatedCards.length; i++) {
          if (i > 0) pdf.addPage();
          const card = generatedCards[i];
          const el = document.getElementById(`admit-card-${card.id}`);
          if (el) {
            const imgData = await getElementImageDataUrl(el, { pixelRatio: 2, quality: 0.92 });
            const w = el.offsetWidth || 700;
            const imgHeight = ((el.offsetHeight || 500) * printableWidth) / w;
            const posY = imgHeight < pageHeight - margin * 2 ? (pageHeight - imgHeight) / 2 : margin;
            pdf.addImage(imgData, 'PNG', margin, posY, printableWidth, Math.min(imgHeight, pageHeight - margin * 2));
          }
        }
      }

      const classCode = selectedClassId.replace('class_', '').padStart(2, '0');
      const bulkFileName = `AdmitCards_Class_${classCode}_Exam_${sessionYear}.pdf`;
      pdf.save(bulkFileName);

      setActionMessage({
        text: `সফল! ${generatedCards.length} টি প্রবেশপত্রের কমপ্লিট PDF ফাইল ডাউনলোড সম্পন্ন হয়েছে (${bulkFileName})।`,
        isError: false,
      });
    } catch (err) {
      console.error('Failed to generate bulk PDF:', err);
      setActionMessage({ text: 'বাল্ক PDF ডাউনলোড তৈরি করতে সমস্যা হয়েছে। দয়া করে আবার চেষ্টা করুন।', isError: true });
    } finally {
      setIsBulkDownloading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Action and feedback message toast */}
      {actionMessage && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between no-print shadow-sm ${
            actionMessage.isError
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMessage.isError ? (
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            )}
            <span>{actionMessage.text}</span>
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-xs opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Header & Sub-Tabs */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-800 text-white flex items-center justify-center font-bold">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                স্বয়ংক্রিয় ডিজিটাল প্রবেশপত্র প্রস্তুতকারী (Automated Admit Card Maker)
              </h2>
              <p className="text-xs text-slate-500">
                স্কুলের অফিসিয়াল লোগো, এনআইডি ও রোল যাচাইসহ একক বা পুরো শ্রেণির প্রবেশপত্র তৈরি ও প্রিন্ট
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1 border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setActiveSubTab('generate')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeSubTab === 'generate'
                  ? 'bg-emerald-800 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              সেটিংস ও জেনারেট
            </button>
            <button
              onClick={() => setActiveSubTab('preview')}
              disabled={generatedCards.length === 0}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeSubTab === 'preview'
                  ? 'bg-emerald-800 text-white shadow-sm'
                  : generatedCards.length === 0
                  ? 'text-slate-400 cursor-not-allowed'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              প্রিভিউ ও প্রিন্ট ({generatedCards.length})
            </button>
            <button
              onClick={() => {
                loadArchive();
                setActiveSubTab('archive');
              }}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeSubTab === 'archive'
                  ? 'bg-emerald-800 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              আর্কাইভ / পূর্বের তালিকা ({archivedCards.length})
            </button>
          </div>

          {generatedCards.length > 0 && activeSubTab === 'preview' && (
            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span>প্রিন্ট / PDF ডাউনলোড</span>
            </button>
          )}
        </div>
      </div>

      {/* SUB-TAB 1: GENERATE CONFIGURATION FORM */}
      {activeSubTab === 'generate' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-6 no-print">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {/* Class Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                শ্রেণি নির্বাচন করুন *
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setSelectedStudentId('all');
                }}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameBangla} ({c.nameEnglish})
                  </option>
                ))}
              </select>
            </div>

            {/* Exam Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                পরীক্ষা নির্বাচন করুন *
              </label>
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.nameBangla} ({ex.session})
                  </option>
                ))}
              </select>
            </div>

            {/* Session Year */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                শিক্ষাবর্ষ (Session) *
              </label>
              <input
                type="text"
                value={sessionYear}
                onChange={(e) => setSessionYear(e.target.value)}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl font-mono font-bold"
                placeholder="2026"
              />
            </div>

            {/* Student Scope (All vs Single) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                শিক্ষার্থী স্কোপ *
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 font-bold bg-white"
              >
                <option value="all">পুরো শ্রেণির সকল শিক্ষার্থী ({classStudents.length} জন)</option>
                {classStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    রোল {st.rollNo}: {st.nameBangla}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            {/* Start Date */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                পরীক্ষা শুরুর তারিখ *
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl font-mono"
              />
            </div>

            {/* End Date */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                পরীক্ষা শেষের তারিখ *
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl font-mono"
              />
            </div>

            {/* Exam Center */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                পরীক্ষা কেন্দ্র (Exam Center) *
              </label>
              <input
                type="text"
                value={examCenter}
                onChange={(e) => setExamCenter(e.target.value)}
                className="w-full py-2 px-3 text-xs border border-slate-300 rounded-xl text-xs"
              />
            </div>
          </div>

          {/* Layout Options */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <span className="text-xs font-bold text-slate-800 block">
              প্রিন্ট লেআউট ও প্রদর্শন কনফিগারেশন:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label
                className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition-colors ${
                  layoutMode === 'two_per_page'
                    ? 'border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600'
                    : 'border-slate-300 bg-white hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="layoutMode"
                  checked={layoutMode === 'two_per_page'}
                  onChange={() => setLayoutMode('two_per_page')}
                  className="text-emerald-700"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    প্রতি পৃষ্ঠায় ২টি Admit Card (২-ইন-১)
                  </div>
                  <div className="text-[10px] text-slate-500">
                    A4 পাতায় সাশ্রয়ী কাটিং লাইনসহ পাশাপাশি বা উপর-নিচে ২টি
                  </div>
                </div>
              </label>

              <label
                className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition-colors ${
                  layoutMode === 'single_per_page'
                    ? 'border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600'
                    : 'border-slate-300 bg-white hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="layoutMode"
                  checked={layoutMode === 'single_per_page'}
                  onChange={() => setLayoutMode('single_per_page')}
                  className="text-emerald-700"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    প্রতি পৃষ্ঠায় ১টি Admit Card (ফুল পেজ)
                  </div>
                  <div className="text-[10px] text-slate-500">
                    A4 সম্পূর্ণ পেজে বড় ও রুটিন টেবিলসহ বিস্তারিত
                  </div>
                </div>
              </label>

              <label className="p-3 rounded-xl border border-slate-300 bg-white flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeRoutine}
                  onChange={(e) => setIncludeRoutine(e.target.checked)}
                  className="w-4 h-4 text-emerald-700 rounded"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    বিষয়ভিত্তিক সময়সূচি অন্তর্ভুক্ত করুন
                  </div>
                  <div className="text-[10px] text-slate-500">
                    প্রবেশপত্রের ভেতরে বিষয়ভিত্তিক পরীক্ষার তারিখ টেবিল
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* Validation Checklist Banner */}
          <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-xl text-xs space-y-1">
            <div className="font-bold text-emerald-950 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>স্বয়ংক্রিয় যাচাইকরণ (Pre-Generation Validation):</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-emerald-900 pt-1">
              <div>• নিবন্ধিত সক্রিয় শিক্ষার্থী: <b>{classStudents.length} জন</b></div>
              <div>• নির্ধারিত পরীক্ষার তারিখ: <b>{startDate} হতে {endDate}</b></div>
              <div>• ইস্যুকারী কর্তৃপক্ষ: <b>মোঃ সোহেল রানা (প্রধান শিক্ষক)</b></div>
            </div>
          </div>

          {/* Submit / Generate Button */}
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md transition-all active:scale-95"
            >
              {isGenerating ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-300" />
              )}
              <span>
                {selectedStudentId === 'all'
                  ? `পুরো শ্রেণির জন্য Admit Card জেনারেট করুন (${classStudents.length} টি)`
                  : 'নির্বাচিত শিক্ষার্থীর Admit Card তৈরি করুন'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PRINTABLE ADMIT CARD PREVIEW CANVAS */}
      {activeSubTab === 'preview' && (
        <div className="space-y-4">
          {/* Action Bar for Preview */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between no-print flex-wrap gap-2">
            <div className="text-xs text-slate-700">
              প্রস্তুতকৃত প্রবেশপত্র: <b className="font-mono text-emerald-900">{generatedCards.length} টি</b> •
              লেআউট: <b>{layoutMode === 'two_per_page' ? 'A4 প্রতি পৃষ্ঠায় ২টি' : 'A4 প্রতি পৃষ্ঠায় ১টি'}</b>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setLayoutMode((m) => (m === 'two_per_page' ? 'single_per_page' : 'two_per_page'))}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5 text-emerald-800" />
                <span>লেআউট বদলান ({layoutMode === 'two_per_page' ? '২-ইন-১' : '১-ইন-১'})</span>
              </button>
              <button
                onClick={handleDownloadBulkPDF}
                disabled={isBulkDownloading}
                className="px-4 py-2 bg-gradient-to-r from-emerald-800 to-teal-800 hover:from-emerald-900 hover:to-teal-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow"
              >
                {isBulkDownloading ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                ) : (
                  <Download className="w-4 h-4 text-amber-300" />
                )}
                <span>{isBulkDownloading ? 'PDF তৈরি হচ্ছে...' : 'সকল প্রবেশপত্র PDF ডাউনলোড'}</span>
              </button>
              <button
                onClick={() => window.print()}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow"
              >
                <Printer className="w-4 h-4 text-amber-300" />
                <span>প্রিন্ট করুন</span>
              </button>
            </div>
          </div>

          {/* PRINT VIEW CONTAINER */}
          <div
            className={`font-['Noto_Sans_Bengali','Hind_Siliguri',sans-serif] bg-slate-100 p-2 sm:p-6 print:p-0 print:bg-white ${
              layoutMode === 'two_per_page' ? 'admit-two-per-page' : 'admit-single-per-page'
            }`}
          >
            <div className="space-y-6 print:space-y-0">
              {generatedCards.map((card, idx) => {
                const student = students.find((s) => s.id === card.studentId);
                const classObj = classes.find((c) => c.id === card.classId);

                return (
                  <div
                    key={card.id}
                    id={`admit-card-${card.id}`}
                    className={`bg-white rounded-xl border-2 border-emerald-950/80 p-4 sm:p-5 shadow-sm print:shadow-none print:rounded-none relative overflow-hidden ${
                      layoutMode === 'two_per_page'
                        ? 'max-w-3xl mx-auto my-3 print:m-0 print:border-emerald-950 print:break-inside-avoid print:page-break-after-auto'
                        : 'max-w-3xl mx-auto my-4 print:m-0 print:h-[98vh] print:page-break-after-always'
                    }`}
                    style={{ pageBreakInside: 'avoid' }}
                  >
                    {/* Individual Card Action Toolbar (Ignored during PDF capture and printing) */}
                    {(() => {
                      const isWaiver = feeWaivers.some(
                        (w) => w.studentId === card.studentId && (w.examId === card.examId || !w.examId) && w.status === 'active'
                      );
                      const isPaidReceipt = feeReceipts.some(
                        (r) => r.studentId === card.studentId && !r.isReversed
                      );
                      const isEligible = isWaiver || isPaidReceipt;

                      return (
                        <div
                          data-html2canvas-ignore="true"
                          className="no-print -mx-4 -mt-4 sm:-mx-5 sm:-mt-5 mb-3 px-3 py-2 bg-slate-900 text-white flex items-center justify-between text-xs font-bold rounded-t-lg flex-wrap gap-2"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-amber-400">রোল: {card.rollNo}</span>
                            <span>•</span>
                            <span className="truncate max-w-[160px]">{card.studentNameBangla}</span>
                            {isEligible ? (
                              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
                                <Check className="w-3 h-3 text-emerald-400" />
                                {isWaiver ? 'মওকুফ অনুমোদিত' : 'ফি পরিশোধিত'}
                              </span>
                            ) : (
                              <span className="bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 text-rose-400" />
                                ফি বকেয়া
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {!isEligible && currentRole === 'headteacher' && (
                              <button
                                onClick={() =>
                                  approveFeeWaiver({
                                    studentId: card.studentId,
                                    studentName: card.studentNameBangla,
                                    classId: card.classId,
                                    rollNo: card.rollNo,
                                    examId: card.examId,
                                    waiverType: 'exam_fee',
                                    waiverPercentage: 100,
                                    reason: 'প্রধান শিক্ষক কর্তৃক বিশেষ অনুমোদন',
                                    status: 'active',
                                  })
                                }
                                className="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded text-[10px] font-bold transition shadow"
                                title="প্রধান শিক্ষক হিসেবে এই শিক্ষার্থীর ফি মওকুফ অনুমোদন করুন"
                              >
                                ফি মওকুফ অনুমোদন
                              </button>
                            )}

                            <label
                              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                              title="এই শিক্ষার্থীর ছবি আপলোড বা পরিবর্তন করুন"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span>ছবি {card.photoUrl ? 'বদলান' : 'যুক্ত করুন'}</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/jpg"
                                onChange={(e) => handleUploadCardPhoto(card.studentId, e)}
                                className="hidden"
                              />
                            </label>
                            <button
                              onClick={() => {
                                if (!isEligible) {
                                  alert('সতর্কতা: এই শিক্ষার্থীর পরীক্ষার ফি বকেয়া রয়েছে। প্রধান শিক্ষকের অনুমোদন বা ফি পরিশোধ ব্যতিরেকে প্রবেশপত্র প্রদান করা যাবে না।');
                                  return;
                                }
                                handleDownloadSingleCardPDF(card);
                              }}
                              disabled={downloadingCardId === card.id}
                              className={`px-3 py-1 rounded text-[11px] font-bold flex items-center gap-1 transition-colors shadow-xs ${
                                isEligible
                                  ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                                  : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              {downloadingCardId === card.id ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <FileDown className="w-3.5 h-3.5 text-amber-300" />
                              )}
                              <span>{downloadingCardId === card.id ? 'তৈরি হচ্ছে...' : 'PDF ডাউনলোড'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                    {/* Watermark Logo Background */}
                    <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none">
                      <OfficialLogo size={280} />
                    </div>

                    {/* Official CCS Header */}
                    <div className="border-b-2 border-emerald-900 pb-2.5 mb-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <OfficialLogo size={52} />
                        <div>
                          <h1 className="text-base sm:text-lg font-black text-emerald-950 tracking-tight leading-tight">
                            কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ
                          </h1>
                          <div className="text-xs font-serif font-bold text-slate-800">
                            Council Collegiate School and College
                          </div>
                          <div className="text-[10px] text-slate-600 mt-0.5">
                            স্কুল কোড: <b>491957</b> • EMIS কোড: <b>00702040143</b> • রানীশংকৈল, ঠাকুরগাঁও
                          </div>
                        </div>
                      </div>

                      {/* Admit Card Badge */}
                      <div className="text-right">
                        <div className="inline-block bg-emerald-900 text-white text-[11px] sm:text-xs font-black px-3 py-1 rounded-md uppercase tracking-wider shadow-sm">
                          প্রবেশপত্র (ADMIT CARD)
                        </div>
                        <div className="text-[10px] font-mono font-bold text-slate-700 mt-1">
                          নং: <span className="text-emerald-950 font-black">{card.admitCardNo}</span>
                        </div>
                      </div>
                    </div>

                    {/* Exam Name Banner */}
                    <div className="bg-slate-100 rounded-lg px-3 py-1.5 mb-3 border border-slate-200 flex items-center justify-between flex-wrap gap-2 text-xs">
                      <div>
                        <span className="font-bold text-slate-900">{card.examNameBangla}</span>
                        <span className="text-slate-600 font-serif ml-1.5">({card.examNameEnglish})</span>
                      </div>
                      <div className="font-semibold text-slate-700">
                        শিক্ষাবর্ষ: <b className="font-mono">{card.session}</b> • শুরুর তারিখ: <b className="font-mono">{card.startDate}</b>
                      </div>
                    </div>

                    {/* Student Identity Grid with Photo */}
                    <div className="grid grid-cols-12 gap-3 mb-3">
                      {/* Details (9 cols) */}
                      <div className="col-span-9 sm:col-span-10 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                        <div className="border-b border-slate-100 pb-1">
                          <span className="text-slate-500 text-[10px] block">শিক্ষার্থীর নাম (Bangla):</span>
                          <span className="font-black text-slate-900 text-sm">{card.studentNameBangla}</span>
                        </div>
                        <div className="border-b border-slate-100 pb-1">
                          <span className="text-slate-500 text-[10px] block">Student Name (English):</span>
                          <span className="font-bold text-slate-800 text-xs font-serif">{card.studentNameEnglish}</span>
                        </div>
                        <div className="border-b border-slate-100 pb-1">
                          <span className="text-slate-500 text-[10px] block">শ্রেণি ও শাখা (Class & Section):</span>
                          <span className="font-bold text-emerald-950">
                            {classObj?.nameBangla || card.classId} • শাখা: {card.section}
                          </span>
                        </div>
                        <div className="border-b border-slate-100 pb-1">
                          <span className="text-slate-500 text-[10px] block">রোল নম্বর (Class Roll):</span>
                          <span className="font-mono font-black text-base text-emerald-900">{card.rollNo}</span>
                        </div>
                        <div className="border-b border-slate-100 pb-1">
                          <span className="text-slate-500 text-[10px] block">স্টুডেন্ট আইডি (Admission No):</span>
                          <span className="font-mono font-bold text-slate-800">{student?.admissionNo || `ST-${card.rollNo}`}</span>
                        </div>
                        <div className="border-b border-slate-100 pb-1">
                          <span className="text-slate-500 text-[10px] block">পরীক্ষা কেন্দ্র ও কক্ষ:</span>
                          <span className="font-semibold text-slate-800 text-[11px] truncate block">
                            {card.examCenter} ({card.roomNo})
                          </span>
                        </div>
                      </div>

                      {/* Photo Box (3 cols) */}
                      <div className="col-span-3 sm:col-span-2 flex flex-col items-center justify-center">
                        <div className="w-20 h-24 border-2 border-slate-300 rounded-md bg-slate-50 overflow-hidden flex items-center justify-center shadow-inner relative group">
                          {card.photoUrl ? (
                            <img
                              src={card.photoUrl}
                              alt={card.studentNameBangla}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-slate-400 p-1 text-center">
                              <User className="w-8 h-8 text-slate-300" />
                              <span className="text-[8px] text-slate-400 mt-0.5">ছবি সংযুক্ত করুন</span>
                            </div>
                          )}
                          <div className="absolute bottom-0 inset-x-0 bg-slate-900/60 text-white text-[7px] text-center py-0.5">
                            CCS VERIFIED
                          </div>
                          {/* Interactive Hover Camera Button for Card Photo */}
                          <label
                            data-html2canvas-ignore="true"
                            title="শিক্ষার্থীর ছবি আপলোড বা পরিবর্তন করুন"
                            className="absolute inset-0 bg-emerald-950/75 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity no-print"
                          >
                            <Camera className="w-4 h-4 text-amber-300" />
                            <span className="text-[8px] font-bold mt-0.5">ছবি দিন</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/jpg"
                              onChange={(e) => handleUploadCardPhoto(card.studentId, e)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    {/* Optional Subject Exam Routine Table */}
                    {includeRoutine && routineSlots.length > 0 && (
                      <div className="mb-3">
                        <div className="text-[10px] font-bold text-slate-800 uppercase tracking-wide mb-1 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-emerald-800" />
                          <span>পরীক্ষার সময়সূচি (Schedule):</span>
                        </div>
                        <table className="w-full text-[10px] border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 px-1.5 py-0.5 text-left">তারিখ</th>
                              <th className="border border-slate-300 px-1.5 py-0.5 text-left">বার</th>
                              <th className="border border-slate-300 px-1.5 py-0.5 text-left">বিষয়</th>
                              <th className="border border-slate-300 px-1.5 py-0.5 text-center">সময়</th>
                              <th className="border border-slate-300 px-1.5 py-0.5 text-center">কক্ষ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {routineSlots.slice(0, 4).map((slot) => (
                              <tr key={slot.id} className="border-b border-slate-200">
                                <td className="border border-slate-300 px-1.5 py-0.5 font-mono">{slot.date}</td>
                                <td className="border border-slate-300 px-1.5 py-0.5">{slot.dayName || 'দিন'}</td>
                                <td className="border border-slate-300 px-1.5 py-0.5 font-bold">{slot.subjectName}</td>
                                <td className="border border-slate-300 px-1.5 py-0.5 text-center font-mono">{slot.startTime} - {slot.endTime}</td>
                                <td className="border border-slate-300 px-1.5 py-0.5 text-center font-mono">{slot.roomNo}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* General Instructions Box */}
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-[9px] text-slate-700 space-y-0.5 mb-3 leading-tight">
                      <div className="font-bold text-slate-900 text-[10px] mb-0.5">
                        পরীক্ষার্থীদের জন্য বিশেষ নির্দেশনাবলী:
                      </div>
                      {card.instructions.slice(0, 3).map((ins, i) => (
                        <div key={i}>{ins}</div>
                      ))}
                    </div>

                    {/* Official Signatures Bar */}
                    <div className="flex justify-between items-end pt-5 text-[11px] text-slate-800">
                      <div className="text-center">
                        <div className="border-t border-slate-700 w-32 pt-0.5 font-semibold">
                          শ্রেণি শিক্ষক
                        </div>
                      </div>

                      <div className="text-center">
                        <div className="border-t border-slate-700 w-32 pt-0.5 font-semibold">
                          পরীক্ষা নিয়ন্ত্রক
                        </div>
                      </div>

                      <div className="text-center">
                        <div className="font-serif font-black text-slate-900 text-xs tracking-tight">
                          Md. Sohel Rana
                        </div>
                        <div className="border-t border-slate-700 w-44 pt-0.5 font-bold text-emerald-950">
                          প্রধান শিক্ষক (Headteacher)
                        </div>
                        <div className="text-[9px] text-slate-500">মোঃ সোহেল রানা</div>
                      </div>
                    </div>

                    {/* Cut line helper for 2-in-1 layout */}
                    {layoutMode === 'two_per_page' && idx % 2 === 0 && idx < generatedCards.length - 1 && (
                      <div className="hidden print:block my-4 border-b border-dashed border-slate-400 text-center relative">
                        <span className="bg-white px-2 text-[8px] text-slate-400 absolute top-[-7px] left-1/2 -translate-x-1/2">
                          ✂ কাটার দাগ (Cut Line)
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: ARCHIVED ADMIT CARDS HISTORY */}
      {activeSubTab === 'archive' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 no-print">
          <div className="flex items-center justify-between pb-3 border-b flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                সংরক্ষিত প্রবেশপত্র আর্কাইভ (Admit Cards Archive History)
              </h3>
              <p className="text-xs text-slate-500">
                পূর্বে প্রস্তুতকৃত প্রবেশপত্রসমূহ ব্রাউজার লোকাল ডাটাবেজে (IndexedDB) সংরক্ষিত আছে
              </p>
            </div>
            <button
              onClick={loadArchive}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5 text-emerald-800" />
              <span>রিফ্রেশ করুন</span>
            </button>
          </div>

          {archivedCards.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              এখনও কোনো প্রবেশপত্র আর্কাইভে পাওয়া যায়নি। "সেটিংস ও জেনারেট" ট্যাব থেকে নতুন প্রবেশপত্র তৈরি করুন।
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                  <tr>
                    <th className="p-2.5">প্রবেশপত্র নং</th>
                    <th className="p-2.5">শিক্ষার্থীর নাম</th>
                    <th className="p-2.5">শ্রেণি ও রোল</th>
                    <th className="p-2.5">পরীক্ষার নাম</th>
                    <th className="p-2.5">তারিখ</th>
                    <th className="p-2.5 text-right">পদক্ষেপ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {archivedCards.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="p-2.5 font-mono font-bold text-emerald-950">{c.admitCardNo}</td>
                      <td className="p-2.5">
                        <div className="font-bold text-slate-900">{c.studentNameBangla}</div>
                        <div className="text-[10px] text-slate-500">{c.studentNameEnglish}</div>
                      </td>
                      <td className="p-2.5">
                        <span className="font-bold">{c.classId.replace('class_', 'Class ')}</span> • রোল: <span className="font-mono font-bold">{c.rollNo}</span>
                      </td>
                      <td className="p-2.5">{c.examNameBangla} ({c.session})</td>
                      <td className="p-2.5 font-mono text-slate-500 text-[11px]">{c.startDate} হতে {c.endDate}</td>
                      <td className="p-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setGeneratedCards([c]);
                              setActiveSubTab('preview');
                            }}
                            className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 rounded font-bold text-[11px] flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>দেখুন</span>
                          </button>
                          <button
                            onClick={() => handleDeleteArchived(c.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                            title="মুছে ফেলুন"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
