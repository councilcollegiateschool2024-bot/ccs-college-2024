import React, { useState, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import { OfficialCertificate, OfficialCertificateType } from '../types';
import { exportElementToPdf } from '../utils/pdfExport';
import { OfficialLogo } from '../components/OfficialLogo';
import {
  Award,
  FileText,
  CheckCircle,
  Clock,
  Printer,
  Download,
  Plus,
  Search,
  Filter,
  Check,
  RefreshCw,
  Sparkles,
  ArrowLeft,
  Home,
  UserCheck,
  ShieldCheck,
  AlertCircle,
  FileCheck,
} from 'lucide-react';
import { SchoolHeader } from '../components/SchoolHeader';

interface CertificatesScreenProps {
  onBackToDashboard?: () => void;
}

export const CertificatesScreen: React.FC<CertificatesScreenProps> = ({ onBackToDashboard }) => {
  const {
    schoolInfo,
    students,
    certificates,
    saveCertificateDraft,
    approveCertificate,
    generateClass5CertificatesBatch,
    currentRole,
    classes,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<'class_five_batch' | 'all_certificates' | 'new_certificate'>('class_five_batch');
  const [selectedCertificate, setSelectedCertificate] = useState<OfficialCertificate | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'approved'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);

  // Form State for Single Certificate
  const [formStudentId, setFormStudentId] = useState('');
  const [formType, setFormType] = useState<OfficialCertificateType>('class_five_six_transfer');
  const [formPurpose, setFormPurpose] = useState('');
  const [formConduct, setFormConduct] = useState<'অত্যন্ত উত্তম' | 'উত্তম' | 'সন্তোষজনক'>('অত্যন্ত উত্তম');
  const [formGpa, setFormGpa] = useState<number>(5.0);
  const [formRemarks, setFormRemarks] = useState('');
  const [formSuccessMessage, setFormSuccessMessage] = useState<string | null>(null);

  // Filtered Certificates
  const filteredCertificates = useMemo(() => {
    return certificates.filter((c) => {
      const matchSearch =
        c.studentNameBangla.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.studentNameEnglish.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.serialNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.rollNo.toString().includes(searchTerm);
      const matchStatus = statusFilter === 'all' || c.status === statusFilter;
      const matchType = typeFilter === 'all' || c.type === typeFilter;
      return matchSearch && matchStatus && matchType;
    });
  }, [certificates, searchTerm, statusFilter, typeFilter]);

  // Class 5 Certificates specifically
  const class5Certificates = useMemo(() => {
    return certificates.filter((c) => c.type === 'class_five_six_transfer');
  }, [certificates]);

  const class5StudentsCount = useMemo(() => {
    return students.filter((s) => s.classId === 'class_5').length;
  }, [students]);

  // Handle Batch Generation for Class 5
  const handleBatchGenerate = async () => {
    setIsBatchGenerating(true);
    setBatchNotice(null);
    try {
      const result = await generateClass5CertificatesBatch();
      setBatchNotice(result.message);
    } catch (e: any) {
      setBatchNotice('ব্যাচ জেনারেশন প্রক্রিয়ায় সমস্যা হয়েছে: ' + e.message);
    } finally {
      setIsBatchGenerating(false);
    }
  };

  // Handle Approve Certificate
  const handleApprove = async (certId: string) => {
    const res = await approveCertificate(certId);
    if (res.success && selectedCertificate?.id === certId) {
      setSelectedCertificate({
        ...selectedCertificate,
        status: 'approved',
        approvedBy: 'মোঃ সোহেল রানা (Md. Sohel Rana)',
        approvedAt: new Date().toISOString(),
      });
    }
  };

  // Handle Single Create
  const handleCreateSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formStudentId) {
      alert('অনুগ্রহ করে একজন শিক্ষার্থী নির্বাচন করুন।');
      return;
    }
    const std = students.find((s) => s.id === formStudentId);
    if (!std) return;

    const res = await saveCertificateDraft({
      type: formType,
      studentId: std.id,
      studentNameBangla: std.nameBangla,
      studentNameEnglish: std.nameEnglish || '',
      fatherNameBangla: std.fatherNameBangla || std.fatherName || '',
      fatherNameEnglish: std.fatherNameEnglish || '',
      motherNameBangla: std.motherNameBangla || std.motherName || '',
      motherNameEnglish: std.motherNameEnglish || '',
      dob: std.dob,
      birthRegNo: std.birthRegNo || '',
      rollNo: std.rollNo,
      classId: std.classId,
      section: std.section || 'A',
      session: std.session || `${new Date().getFullYear()}`,
      passingYear: `${new Date().getFullYear()}`,
      gpa: formGpa,
      conduct: formConduct,
      purpose: formPurpose || (formType === 'class_five_six_transfer' ? 'ষষ্ঠ শ্রেণিতে ভর্তির প্রত্যয়ন ও প্রশংসাপত্র' : 'প্রাতিষ্ঠানিক প্রত্যয়নপত্র'),
      remarks: formRemarks,
      status: 'draft',
    });

    if (res.success) {
      setFormSuccessMessage(`সনদ খসড়া সংরক্ষিত হয়েছে (সিরিয়াল নং: ${res.certificate?.serialNo})`);
      if (res.certificate) {
        setSelectedCertificate(res.certificate);
      }
      setTimeout(() => setFormSuccessMessage(null), 4000);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!selectedCertificate) return;
    const element = document.getElementById('official-certificate-paper');
    if (!element) return;
    setIsDownloadingPdf(true);
    try {
      const studentName = (selectedCertificate.studentNameBangla || selectedCertificate.studentNameEnglish || 'Student')
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9_\u0980-\u09FF]/g, '');
      const roll = selectedCertificate.rollNo;
      await exportElementToPdf({
        element,
        filename: `CCS_Certificate_${studentName}_Roll_${roll}.pdf`,
        pixelRatio: 2,
        quality: 0.98,
      });
    } catch (err) {
      console.error('PDF export error, falling back to print:', err);
      window.print();
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Printable Certificate Modal/View - Full Display & Non-Clipped */}
      {selectedCertificate && (
        <div className="fixed inset-0 z-50 bg-black/80 overflow-y-auto p-2 sm:p-6 flex justify-center items-start print:p-0 print:bg-white print:static print:inset-auto print:block">
          <div className="my-2 sm:my-6 bg-white rounded-2xl max-w-4xl w-full p-4 sm:p-8 shadow-2xl space-y-6 print:shadow-none print:p-0 print:rounded-none print:m-0 print:w-full">
            {/* Action Bar (Hidden on print) */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4 print:hidden">
              <div className="flex items-center gap-2">
                <FileCheck className="w-6 h-6 text-emerald-600" />
                <div>
                  <h3 className="text-lg font-bold text-gray-900">
                    প্রত্যয়নপত্র প্রিভিউ, ডাউনলোড ও প্রিন্ট
                  </h3>
                  <p className="text-xs text-gray-500">
                    স্মারক নং: {selectedCertificate.serialNo} • {selectedCertificate.status === 'approved' ? 'অনুমোদিত' : 'খসড়া'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedCertificate.status === 'draft' && currentRole === 'headteacher' && (
                  <button
                    onClick={() => handleApprove(selectedCertificate.id)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition font-bold text-xs shadow-sm"
                  >
                    <Check className="w-4 h-4" />
                    প্রধান শিক্ষক হিসেবে অনুমোদন
                  </button>
                )}

                <button
                  onClick={handleDownloadPdf}
                  disabled={selectedCertificate.status === 'draft' || isDownloadingPdf}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-bold text-xs transition ${
                    selectedCertificate.status === 'draft'
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed border'
                      : 'bg-emerald-800 text-white hover:bg-emerald-900 shadow-sm'
                  }`}
                  title={selectedCertificate.status === 'draft' ? 'ডাউনলোড করতে প্রথমে প্রধান শিক্ষকের অনুমোদন প্রয়োজন' : 'পিডিএফ ডাউনলোড করুন'}
                >
                  <Download className={`w-4 h-4 ${isDownloadingPdf ? 'animate-bounce' : ''}`} />
                  <span>{isDownloadingPdf ? 'পিডিএফ তৈরি হচ্ছে...' : 'PDF ডাউনলোড'}</span>
                </button>

                <button
                  onClick={handlePrint}
                  disabled={selectedCertificate.status === 'draft'}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-bold text-xs transition ${
                    selectedCertificate.status === 'draft'
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed border'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm'
                  }`}
                  title={selectedCertificate.status === 'draft' ? 'প্রিন্ট করতে প্রথমে অনুমোদন প্রয়োজন' : 'প্রিন্ট করুন'}
                >
                  <Printer className="w-4 h-4" />
                  <span>প্রিন্ট করুন</span>
                </button>

                <button
                  onClick={() => setSelectedCertificate(null)}
                  className="px-3.5 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition font-bold text-xs"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>

            {/* Official Institutional Certificate Template (Print & Canvas Area) */}
            <div
              id="official-certificate-paper"
              className="border-4 border-double border-indigo-950/40 p-6 sm:p-12 rounded-xl bg-gradient-to-b from-amber-50/20 via-white to-amber-50/20 relative shadow-sm min-h-[920px] flex flex-col justify-between"
              style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', sans-serif" }}
            >
              {/* Institutional Watermark */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04] select-none">
                <div className="text-center">
                  <p className="text-8xl font-black text-indigo-950 uppercase tracking-widest font-serif">
                    CCS COLLEGE
                  </p>
                  <p className="text-2xl font-bold text-indigo-950 mt-2 font-serif">
                    Council Collegiate School & College
                  </p>
                </div>
              </div>

              {/* Top Institutional Header */}
              <div className="relative text-center border-b-2 border-indigo-900/30 pb-5 mb-6">
                <div className="flex items-center justify-between text-xs font-bold text-gray-700 mb-3 px-1">
                  <span className="font-mono bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    স্কুল কোড: <b>{schoolInfo.schoolCode}</b>
                  </span>
                  <span className="font-mono bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    ইএমআইএস (EMIS): <b>{schoolInfo.emisCode}</b>
                  </span>
                </div>

                <div className="flex items-center justify-center gap-3 mb-2">
                  <OfficialLogo size={56} />
                </div>

                <h1 className="text-2xl sm:text-3xl font-black text-indigo-950 font-serif tracking-tight mb-1">
                  {schoolInfo.nameBangla}
                </h1>
                <p className="text-sm sm:text-base font-bold text-indigo-900 tracking-wide font-serif">
                  {schoolInfo.nameEnglish}
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  {schoolInfo.addressBangla} | স্থাপিত: {schoolInfo.established}
                </p>

                <div className="mt-4 inline-block bg-indigo-950 text-amber-300 px-6 py-1.5 rounded-full text-sm sm:text-base font-bold shadow-sm border border-indigo-900">
                  {selectedCertificate.type === 'class_five_six_transfer'
                    ? 'পঞ্চম শ্রেণি হতে ষষ্ঠ শ্রেণিতে ভর্তির প্রত্যয়ন ও প্রশংসাপত্র'
                    : selectedCertificate.type === 'character_certificate'
                    ? 'চারিত্রিক সনদপত্র'
                    : selectedCertificate.type === 'study_certificate'
                    ? 'অধ্যয়নরত প্রত্যয়নপত্র'
                    : 'সাধারণ প্রশংসাপত্র / প্রাতিষ্ঠানিক প্রত্যয়নপত্র'}
                </div>
              </div>

              {/* Serial & Date Row */}
              <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-gray-700 mb-6 px-1">
                <div>
                  স্মারক নং: <span className="font-mono font-bold text-indigo-950 bg-indigo-50 px-2.5 py-1 rounded border border-indigo-200">{selectedCertificate.serialNo}</span>
                </div>
                <div>
                  ইস্যু তারিখ: <span className="font-mono font-bold text-gray-900 bg-gray-50 px-2 py-1 rounded border border-gray-200">{selectedCertificate.issueDate}</span>
                </div>
              </div>

              {/* Certificate Body Text - Full Visibility */}
              <div className="text-base sm:text-lg leading-relaxed text-gray-800 space-y-4 text-justify px-1 my-auto">
                <p>
                  এই মর্মে প্রত্যয়ন করা যাইতেছে যে,{' '}
                  <strong className="text-indigo-950 font-bold px-1 text-lg sm:text-xl underline decoration-indigo-300 underline-offset-4">
                    {selectedCertificate.studentNameBangla}
                  </strong>
                  {selectedCertificate.studentNameEnglish && (
                    <span className="text-gray-700 font-semibold"> ({selectedCertificate.studentNameEnglish})</span>
                  )}
                  , পিতা:{' '}
                  <strong className="text-gray-950 font-bold">{selectedCertificate.fatherNameBangla}</strong>
                  {selectedCertificate.fatherNameEnglish && (
                    <span className="text-gray-600"> ({selectedCertificate.fatherNameEnglish})</span>
                  )}
                  , মাতা:{' '}
                  <strong className="text-gray-950 font-bold">{selectedCertificate.motherNameBangla}</strong>
                  {selectedCertificate.motherNameEnglish && (
                    <span className="text-gray-600"> ({selectedCertificate.motherNameEnglish})</span>
                  )}
                  , জন্ম তারিখ: <strong className="font-mono font-bold text-indigo-900">{selectedCertificate.dob}</strong>
                  {selectedCertificate.birthRegNo && (
                    <span>, অনলাইন জন্মনিবন্ধন নম্বর: <strong className="font-mono font-bold text-indigo-950">{selectedCertificate.birthRegNo}</strong></span>
                  )}
                  । সে এই বিদ্যালয়ের{' '}
                  <strong className="text-indigo-950 font-bold">
                    {selectedCertificate.classId === 'class_5' ? 'পঞ্চম' : selectedCertificate.classId}
                  </strong>{' '}
                  শ্রেণির শাখা- <strong className="font-bold">{selectedCertificate.section}</strong>, রোল নম্বর-{' '}
                  <strong className="font-mono font-bold text-indigo-950">{selectedCertificate.rollNo}</strong>-এর একজন নিয়মিত ও সফল শিক্ষার্থী ছিল।
                </p>

                {selectedCertificate.type === 'class_five_six_transfer' ? (
                  <p>
                    সে {selectedCertificate.session} শিক্ষাবর্ষে কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ হতে পঞ্চম শ্রেণির সমাপনী মূল্যায়ন সফলতার সাথে সম্পন্ন করিয়াছে এবং জিপিএ-{' '}
                    <strong className="font-mono text-indigo-950 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                      {selectedCertificate.gpa?.toFixed(2) || '5.00'}
                    </strong>{' '}
                    (গ্রেড: {selectedCertificate.grade || 'A+'}) অর্জন করিয়াছে। বর্তমানে সে এই বিদ্যালয়ে অথবা সরকারি শিক্ষাবিধির নিয়মানুযায়ী ষষ্ঠ শ্রেণিতে (Class Six) ভর্তির জন্য উপযুক্ত বিবেচিত হইয়াছে।
                  </p>
                ) : (
                  <p>
                    বিদ্যালয়ে অধ্যয়নকালীন সময়ে সে অত্যন্ত নিষ্ঠাবান ও সময়নিষ্ঠ ছিল। তাহার আচরণ ও স্বভাব{' '}
                    <strong className="text-indigo-950 font-bold">{selectedCertificate.conduct}</strong>। বিদ্যালয়ের নিয়ম-শৃঙ্খলা পরিপন্থী কোনো কার্যে সে কখনো জড়িত ছিল না।
                  </p>
                )}

                <p>
                  সনদ প্রদানের উদ্দেশ্য:{' '}
                  <span className="font-semibold text-gray-800">
                    {selectedCertificate.purpose || 'ষষ্ঠ শ্রেণিতে ভর্তি ও ভবিষ্যৎ শিক্ষাকার্যক্রমের জন্য প্রদত্ত'}
                  </span>
                  । আমি তাহার জীবনের সর্বাঙ্গীন মঙ্গল, সুস্বাস্থ্য ও উত্তরোত্তর ভবিষ্যৎ শিক্ষাজীবনের সার্বিক সাফল্য কামনা করি।
                </p>
              </div>

              {/* Status Notice (Hidden on print) */}
              <div className={`my-4 p-3.5 rounded-xl text-xs sm:text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 print:hidden ${
                selectedCertificate.status === 'approved'
                  ? 'bg-emerald-50 border border-emerald-300 text-emerald-900'
                  : 'bg-amber-50 border border-amber-300 text-amber-900'
              }`}>
                <div className="flex items-center gap-2.5">
                  {selectedCertificate.status === 'approved' ? (
                    <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  ) : (
                    <Clock className="w-5 h-5 text-amber-600 flex-shrink-0" />
                  )}
                  <div>
                    <span className="font-bold text-sm">
                      {selectedCertificate.status === 'approved'
                        ? 'প্রধান শিক্ষক কর্তৃক প্রত্যয়নপত্র অনুমোদিত (Approved)'
                        : 'প্রত্যয়নপত্র খসড়া অবস্থা (Pending Headteacher Approval)'}
                    </span>
                    <p className="text-xs opacity-90 mt-0.5">
                      {selectedCertificate.status === 'approved'
                        ? `অনুমোদনকারী: ${selectedCertificate.approvedBy || 'মোঃ সোহেল রানা (প্রধান শিক্ষক)'} | তারিখ: ${selectedCertificate.approvedAt ? selectedCertificate.approvedAt.split('T')[0] : selectedCertificate.issueDate}। প্রিন্ট বা PDF ডাউনলোডের পর সিল ও স্বাক্ষরের জন্য নির্ধারিত স্থান খালি রাখা হয়েছে।`
                        : 'প্রধান শিক্ষক মহোদয় সম্পূর্ণ সনদপত্র পর্যালোচনা করে অনুমোদন দিলে এটি প্রিন্ট বা PDF ডাউনলোড করা যাবে।'}
                    </p>
                  </div>
                </div>

                {selectedCertificate.status === 'draft' && currentRole === 'headteacher' && (
                  <button
                    onClick={() => handleApprove(selectedCertificate.id)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow transition flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Check className="w-4 h-4" />
                    পর্যালোচনা শেষে অনুমোদন করুন
                  </button>
                )}
              </div>

              {/* Bottom Signatures & Seal Section - Official Headteacher Physical Signing & Stamping Area */}
              <div className="pt-10 sm:pt-14 mt-6 flex items-end justify-between border-t border-dashed border-gray-300 px-4 sm:px-6">
                {/* Left: Clean Blank Area for Official Physical Seal */}
                <div className="text-center">
                  <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 border-dashed border-gray-300 mx-auto flex flex-col items-center justify-center p-2 text-gray-400 bg-gray-50/20 print:bg-transparent">
                    <span className="text-[11px] font-semibold text-gray-400">
                      অফিসিয়াল সিলমোহর
                    </span>
                    <span className="text-[9px] text-gray-400 mt-0.5">(সিলমোহরের স্থান)</span>
                  </div>
                </div>

                {/* Right: Clean Blank Area for Headteacher's Physical Signature & Exact Designation */}
                <div className="text-center min-w-[220px] sm:min-w-[260px]">
                  {/* Clean blank space for Headteacher's physical signature */}
                  <div className="h-24 sm:h-28 flex items-end justify-center pb-2">
                    {/* Intentionally left blank for physical signature */}
                  </div>
                  <div className="w-56 sm:w-64 border-t-2 border-gray-900 mx-auto pt-2">
                    <p className="text-base sm:text-lg font-bold text-gray-900 leading-tight">
                      প্রধান শিক্ষক
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-gray-800 mt-1 leading-snug">
                      কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ
                    </p>
                  </div>
                </div>
              </div>

              {/* Certificate Footer Official Contact Numbers */}
              <div className="mt-8 pt-3 border-t border-indigo-950/20 flex flex-wrap items-center justify-between text-xs sm:text-sm text-gray-700 font-medium px-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-indigo-950">যোগাযোগ:</span>
                  <span className="font-mono font-bold text-gray-900">01324221733</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-indigo-950">প্রধান শিক্ষকের মোবাইল:</span>
                  <span className="font-mono font-bold text-gray-900">01792997726</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Screen Navigation Header */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {onBackToDashboard && (
            <button
              onClick={onBackToDashboard}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition"
            >
              <ArrowLeft className="w-4 h-4" />
              ফিরে যান
            </button>
          )}
          {onBackToDashboard && (
            <button
              onClick={onBackToDashboard}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-sm font-medium transition"
            >
              <Home className="w-4 h-4" />
              হোম ড্যাশবোর্ড
            </button>
          )}
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Award className="w-6 h-6 text-indigo-600" />
              প্রত্যয়নপত্র ও প্রশংসাপত্র ব্যবস্থাপনা
            </h1>
            <p className="text-xs text-gray-500">
              পঞ্চম শ্রেণি হতে ষষ্ঠ শ্রেণিতে ভর্তির প্রত্যয়ন ও প্রাতিষ্ঠানিক সনদ সিস্টেম
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('class_five_batch')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              activeTab === 'class_five_batch'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            পঞ্চম হতে ষষ্ঠ শ্রেণি প্রশংসাপত্র ({class5Certificates.length})
          </button>
          <button
            onClick={() => setActiveTab('all_certificates')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              activeTab === 'all_certificates'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            সকল প্রত্যয়নপত্র ({certificates.length})
          </button>
          <button
            onClick={() => setActiveTab('new_certificate')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition ${
              activeTab === 'new_certificate'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            <Plus className="w-4 h-4" />
            নতুন প্রত্যয়নপত্র তৈরি
          </button>
        </div>
      </div>

      {/* Class 5 to Class 6 Dedicated Admission Certificate Dashboard */}
      {activeTab === 'class_five_batch' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-indigo-950 text-white rounded-2xl p-6 shadow-md relative overflow-hidden">
            <div className="relative z-10 max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 bg-indigo-700/60 px-3 py-1 rounded-full text-xs font-medium text-indigo-200">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                ষষ্ঠ শ্রেণিতে ভর্তির সনদপত্র তৈরি ও অটো-ড্রাফট
              </div>
              <h2 className="text-2xl font-bold">
                পঞ্চম শ্রেণি উত্তীর্ণ শিক্ষার্থীদের ষষ্ঠ শ্রেণিতে ভর্তির প্রত্যয়নপত্র
              </h2>
              <p className="text-indigo-200 text-sm leading-relaxed">
                পঞ্চম শ্রেণির সকল শিক্ষার্থীর তথ্য (বাংলা ও ইংরেজি নাম, পিতা-মাতার নাম, জন্মনিবন্ধন নম্বর) যাচাই করে স্বয়ংক্রিয়ভাবে অনন্য সিরিয়াল নম্বরসহ ব্যাচ খসড়া তৈরি করুন। প্রধান শিক্ষকের এক ক্লিকে অনুমোদন এবং প্রিন্ট করার ব্যবস্থা।
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  onClick={handleBatchGenerate}
                  disabled={isBatchGenerating}
                  className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-gray-950 font-bold rounded-xl shadow-lg transition disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isBatchGenerating ? 'animate-spin' : ''}`} />
                  {isBatchGenerating ? 'ব্যাচ ড্রাফট তৈরি হচ্ছে...' : 'পঞ্চম শ্রেণির সকল শিক্ষার্থীর ব্যাচ ড্রাফট তৈরি করুন'}
                </button>
                <div className="text-xs text-indigo-300 bg-indigo-800/80 px-3 py-2 rounded-lg">
                  পঞ্চম শ্রেণিতে মোট শিক্ষার্থী: <b className="text-white">{class5StudentsCount}</b> জন | তৈরি সনদ: <b className="text-amber-300">{class5Certificates.length}</b> টি
                </div>
              </div>

              {batchNotice && (
                <div className="p-3 bg-white/10 rounded-lg text-xs text-amber-200 border border-amber-400/30">
                  {batchNotice}
                </div>
              )}
            </div>
          </div>

          {/* List of Class 5 Certificates */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 bg-gray-50/50">
              <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-600" />
                পঞ্চম শ্রেণির প্রশংসাপত্র ও প্রত্যয়নপত্রের তালিকা ({class5Certificates.length})
              </h3>
            </div>

            {class5Certificates.length === 0 ? (
              <div className="p-12 text-center text-gray-500 space-y-3">
                <FileText className="w-12 h-12 mx-auto text-gray-300" />
                <p className="font-semibold text-gray-700">এখনও পঞ্চম শ্রেণির কোনো প্রত্যয়নপত্র তৈরি করা হয়নি।</p>
                <p className="text-xs text-gray-500 max-w-md mx-auto">
                  উপরের "পঞ্চম শ্রেণির সকল শিক্ষার্থীর ব্যাচ ড্রাফট তৈরি করুন" বাটনে ক্লিক করে স্বয়ংক্রিয়ভাবে সকল শিক্ষার্থীর সনদ তৈরি করুন।
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-700">
                  <thead className="bg-gray-100 text-xs text-gray-600 uppercase font-semibold">
                    <tr>
                      <th className="p-3">স্মারক / সিরিয়াল নং</th>
                      <th className="p-3">রোল</th>
                      <th className="p-3">শিক্ষার্থীর নাম</th>
                      <th className="p-3">পিতা ও মাতার নাম</th>
                      <th className="p-3">অনলাইন জন্মনিবন্ধন নং</th>
                      <th className="p-3">জিপিএ</th>
                      <th className="p-3">অনুমোদন অবস্থা</th>
                      <th className="p-3 text-right">কার্যক্রম</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {class5Certificates.map((cert) => (
                      <tr key={cert.id} className="hover:bg-indigo-50/30 transition">
                        <td className="p-3 font-mono font-bold text-indigo-900">{cert.serialNo}</td>
                        <td className="p-3 font-bold">{cert.rollNo}</td>
                        <td className="p-3">
                          <div className="font-bold text-gray-900">{cert.studentNameBangla}</div>
                          {cert.studentNameEnglish && (
                            <div className="text-xs text-gray-500">{cert.studentNameEnglish}</div>
                          )}
                        </td>
                        <td className="p-3 text-xs">
                          <div>পিতা: {cert.fatherNameBangla}</div>
                          <div>মাতা: {cert.motherNameBangla}</div>
                        </td>
                        <td className="p-3 font-mono text-xs">{cert.birthRegNo || '-'}</td>
                        <td className="p-3 font-bold text-emerald-700">{cert.gpa?.toFixed(2) || '5.00'}</td>
                        <td className="p-3">
                          {cert.status === 'approved' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                              <CheckCircle className="w-3.5 h-3.5" />
                              অনুমোদিত
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                              <Clock className="w-3.5 h-3.5" />
                              খসড়া (অপেক্ষমান)
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {cert.status === 'draft' && currentRole === 'headteacher' && (
                              <button
                                onClick={() => handleApprove(cert.id)}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-medium transition"
                              >
                                অনুমোদন
                              </button>
                            )}
                            <button
                              onClick={() => setSelectedCertificate(cert)}
                              className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-xs font-semibold transition"
                            >
                              প্রিভিউ / প্রিন্ট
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
        </div>
      )}

      {/* All Certificates Tab */}
      {activeTab === 'all_certificates' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 max-w-md">
              <div className="relative w-full">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="শিক্ষার্থীর নাম, রোল বা সনদ সিরিয়াল দিয়ে খুঁজুন..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="border rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="all">সকল অবস্থা</option>
                <option value="approved">অনুমোদিত</option>
                <option value="draft">খসড়া</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="border rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="all">সকল সনদ ক্যাটাগরি</option>
                <option value="class_five_six_transfer">পঞ্চম হতে ষষ্ঠ শ্রেণি প্রত্যয়ন</option>
                <option value="general_testimonial">সাধারণ প্রশংসাপত্র</option>
                <option value="character_certificate">চারিত্রিক সনদ</option>
                <option value="study_certificate">অধ্যয়নরত প্রত্যয়নপত্র</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-700">
              <thead className="bg-gray-100 text-xs text-gray-600 uppercase font-semibold">
                <tr>
                  <th className="p-3">সিরিয়াল নং</th>
                  <th className="p-3">সনদের ধরণ</th>
                  <th className="p-3">শ্রেণি ও রোল</th>
                  <th className="p-3">শিক্ষার্থীর নাম</th>
                  <th className="p-3">পিতার নাম</th>
                  <th className="p-3">ইস্যু তারিখ</th>
                  <th className="p-3">অবস্থা</th>
                  <th className="p-3 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredCertificates.map((cert) => (
                  <tr key={cert.id} className="hover:bg-gray-50 transition">
                    <td className="p-3 font-mono font-bold text-indigo-900">{cert.serialNo}</td>
                    <td className="p-3 text-xs">
                      {cert.type === 'class_five_six_transfer'
                        ? 'পঞ্চম-ষষ্ঠ শ্রেণি ছাড়পত্র'
                        : cert.type === 'character_certificate'
                        ? 'চারিত্রিক সনদ'
                        : cert.type === 'study_certificate'
                        ? 'অধ্যয়নরত সনদ'
                        : 'প্রশংসাপত্র'}
                    </td>
                    <td className="p-3">
                      <span className="font-semibold">{cert.classId}</span> (রোল: {cert.rollNo})
                    </td>
                    <td className="p-3 font-bold text-gray-900">{cert.studentNameBangla}</td>
                    <td className="p-3 text-gray-600">{cert.fatherNameBangla}</td>
                    <td className="p-3 font-mono text-xs">{cert.issueDate}</td>
                    <td className="p-3">
                      {cert.status === 'approved' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                          <CheckCircle className="w-3.5 h-3.5" />
                          অনুমোদিত
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                          <Clock className="w-3.5 h-3.5" />
                          খসড়া
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {cert.status === 'draft' && currentRole === 'headteacher' && (
                          <button
                            onClick={() => handleApprove(cert.id)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-medium transition"
                          >
                            অনুমোদন
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedCertificate(cert)}
                          className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-xs font-semibold transition"
                        >
                          প্রিভিউ
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Single Certificate Tab */}
      {activeTab === 'new_certificate' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 max-w-2xl mx-auto space-y-6">
          <div>
            <h3 className="text-lg font-bold text-gray-900">একক প্রত্যয়নপত্র / প্রশংসাপত্র তৈরি</h3>
            <p className="text-xs text-gray-500">
              যেকোনো শ্রেণির শিক্ষার্থীর জন্য কাস্টম প্রত্যয়নপত্র তৈরি করে খসড়া সংরক্ষণ করুন।
            </p>
          </div>

          {formSuccessMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-sm flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
              <span>{formSuccessMessage}</span>
            </div>
          )}

          <form onSubmit={handleCreateSingle} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">শিক্ষার্থী নির্বাচন করুন *</label>
              <select
                value={formStudentId}
                onChange={(e) => setFormStudentId(e.target.value)}
                required
                className="w-full border rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                <option value="">শিক্ষার্থী সিলেক্ট করুন...</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameBangla} ({s.classId}, রোল: {s.rollNo})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">সনদের ধরণ *</label>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value as any)}
                  className="w-full border rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="class_five_six_transfer">পঞ্চম হতে ষষ্ঠ শ্রেণি ভর্তি প্রত্যয়ন</option>
                  <option value="general_testimonial">সাধারণ প্রশংসাপত্র</option>
                  <option value="character_certificate">চারিত্রিক সনদপত্র</option>
                  <option value="study_certificate">অধ্যয়নরত প্রত্যয়নপত্র</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">আচরণ / চরিত্র</label>
                <select
                  value={formConduct}
                  onChange={(e) => setFormConduct(e.target.value as any)}
                  className="w-full border rounded-lg p-2.5 text-sm bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="অত্যন্ত উত্তম">অত্যন্ত উত্তম</option>
                  <option value="উত্তম">উত্তম</option>
                  <option value="সন্তোষজনক">সন্তোষজনক</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">অর্জিত জিপিএ (GPA)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="5.0"
                  value={formGpa}
                  onChange={(e) => setFormGpa(parseFloat(e.target.value) || 0)}
                  className="w-full border rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">উদ্দেশ্য / কার্যাবলী</label>
                <input
                  type="text"
                  placeholder="যেমন: ষষ্ঠ শ্রেণিতে ভর্তি / সাধারণ প্রত্যয়ন"
                  value={formPurpose}
                  onChange={(e) => setFormPurpose(e.target.value)}
                  className="w-full border rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">বিশেষ মন্তব্য (ঐচ্ছিক)</label>
              <textarea
                rows={2}
                placeholder="প্রয়োজনে বিশেষ নোট লিখুন..."
                value={formRemarks}
                onChange={(e) => setFormRemarks(e.target.value)}
                className="w-full border rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition shadow-md flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                খসড়া তৈরি ও সংরক্ষণ করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
