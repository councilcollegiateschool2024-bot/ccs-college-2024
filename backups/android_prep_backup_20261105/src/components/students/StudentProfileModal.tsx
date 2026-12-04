import React, { useState, useEffect } from 'react';
import { useSchool } from '../../context/SchoolContext';
import {
  Student,
  StudentCertificate,
  GuardianIdCard,
  CertificateType,
  GuardianType,
  CardDocType,
} from '../../types';
import {
  getCertificatesByStudent,
  saveCertificate,
  deleteCertificate,
  getGuardianCardsByStudent,
  saveGuardianCard,
  deleteGuardianCard,
  compressImageFile,
  compressPassportPhoto,
} from '../../utils/idbStorage';
import { OfficialLogo } from '../OfficialLogo';
import {
  X,
  User,
  Award,
  Receipt,
  FileText,
  CreditCard,
  Upload,
  Download,
  Trash2,
  Eye,
  CheckCircle2,
  AlertTriangle,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RefreshCw,
  Plus,
  Shield,
  ShieldCheck,
  Calendar,
  Lock,
  Camera,
  Image as ImageIcon,
} from 'lucide-react';

interface Props {
  student: Student;
  onClose: () => void;
  onEditStudent?: (student: Student) => void;
}

type TabKey = 'personal' | 'marks' | 'certificates' | 'guardian_id';

export const StudentProfileModal: React.FC<Props> = ({
  student,
  onClose,
  onEditStudent,
}) => {
  const {
    classes,
    results,
    feeReceipts,
    currentRole,
    schoolInfo,
    language,
    t,
    updateStudent,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<TabKey>('personal');
  const [photoUrl, setPhotoUrl] = useState<string>(student.photoUrl || '');
  const [isPhotoUploading, setIsPhotoUploading] = useState<boolean>(false);

  // Sync photoUrl if student prop changes
  useEffect(() => {
    setPhotoUrl(student.photoUrl || '');
  }, [student.photoUrl, student.id]);

  // Handle Student Photo Upload & Compression
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setActionFeedback({ text: 'অনুগ্রহ করে একটি ছবি ফাইল (JPG, PNG, WebP) নির্বাচন করুন', isError: true });
      return;
    }

    setIsPhotoUploading(true);
    try {
      // Compress and crop to passport standard (300x360 px)
      const compressed = await compressPassportPhoto(file, 300, 360, 0.88);
      updateStudent(student.id, { photoUrl: compressed.dataUrl });
      setPhotoUrl(compressed.dataUrl);
      setActionFeedback({
        text: `শিক্ষার্থীর পাসপোর্ট ছবি সফলভাবে সংরক্ষিত হয়েছে (${Math.round(compressed.size / 1024)} KB)!`,
        isError: false,
      });
    } catch (err) {
      console.error('Failed to process student photo:', err);
      setActionFeedback({ text: 'ছবি প্রসেস করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', isError: true });
    } finally {
      setIsPhotoUploading(false);
      e.target.value = '';
    }
  };

  const handlePhotoRemove = async () => {
    if (!window.confirm('আপনি কি নিশ্চিত যে শিক্ষার্থীর ছবি মুছে ফেলতে চান?')) return;
    try {
      updateStudent(student.id, { photoUrl: undefined });
      setPhotoUrl('');
      setActionFeedback({ text: 'শিক্ষার্থীর ছবি মুছে ফেলা হয়েছে।', isError: false });
    } catch (err) {
      console.error(err);
      setActionFeedback({ text: 'ছবি মুছতে ব্যর্থ হয়েছে', isError: true });
    }
  };

  // Documents state from IndexedDB
  const [certificates, setCertificates] = useState<StudentCertificate[]>([]);
  const [guardianCards, setGuardianCards] = useState<GuardianIdCard[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState<boolean>(true);
  const [actionFeedback, setActionFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  // Lightbox / Image Viewer State
  const [lightboxData, setLightboxData] = useState<{
    title: string;
    url: string;
    mimeType: string;
    downloadName: string;
  } | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  // Upload Certificate Modal State
  const [isUploadCertModalOpen, setIsUploadCertModalOpen] = useState<boolean>(false);
  const [certTitle, setCertTitle] = useState<string>('');
  const [certType, setCertType] = useState<CertificateType>('birth_certificate');
  const [certIssueDate, setCertIssueDate] = useState<string>('');
  const [certNotes, setCertNotes] = useState<string>('');
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certFilePreview, setCertFilePreview] = useState<string | null>(null);
  const [isUploadingCert, setIsUploadingCert] = useState<boolean>(false);

  // Upload / Edit Guardian Card Modal State
  const [isGuardianModalOpen, setIsGuardianModalOpen] = useState<boolean>(false);
  const [guardianType, setGuardianType] = useState<GuardianType>('father');
  const [guardianName, setGuardianName] = useState<string>('');
  const [relationship, setRelationship] = useState<string>('পিতা (Father)');
  const [cardDocType, setCardDocType] = useState<CardDocType>('smart_card');
  const [cardNumber, setCardNumber] = useState<string>('');
  const [frontImagePreview, setFrontImagePreview] = useState<string | null>(null);
  const [backImagePreview, setBackImagePreview] = useState<string | null>(null);
  const [guardianNotes, setGuardianNotes] = useState<string>('');
  const [isUploadingGuardian, setIsUploadingGuardian] = useState<boolean>(false);

  // RBAC permissions check: only Headteacher or Teacher can upload/delete
  const canManageDocs = currentRole === 'headteacher' || currentRole === 'teacher';

  // Load documents for this student
  const refreshDocuments = async () => {
    setIsLoadingDocs(true);
    try {
      const [certs, cards] = await Promise.all([
        getCertificatesByStudent(student.id),
        getGuardianCardsByStudent(student.id),
      ]);
      setCertificates(certs);
      setGuardianCards(cards);
    } catch (err) {
      console.error('Failed to load student documents:', err);
    } finally {
      setIsLoadingDocs(false);
    }
  };

  useEffect(() => {
    refreshDocuments();
  }, [student.id]);

  // Handle Certificate Upload
  const handleSaveCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageDocs) {
      setActionFeedback({ text: 'আপনার সনদ আপলোড করার অনুমতি নেই', isError: true });
      return;
    }
    if (!certTitle.trim() || !certFilePreview) {
      setActionFeedback({ text: 'সনদের শিরোনাম ও ফাইল নির্বাচন করুন', isError: true });
      return;
    }

    setIsUploadingCert(true);
    try {
      const newCert: StudentCertificate = {
        id: `cert-${student.id}-${Date.now()}`,
        studentId: student.id,
        title: certTitle,
        type: certType,
        fileData: certFilePreview,
        fileName: certFile?.name || 'certificate.jpg',
        fileSize: certFile?.size || 150000,
        mimeType: certFile?.type || 'image/jpeg',
        issueDate: certIssueDate || undefined,
        uploadDate: new Date().toISOString().split('T')[0],
        notes: certNotes,
        uploadedBy: 'মোঃ সোহেল রানা (Headteacher)',
      };

      await saveCertificate(newCert);
      await refreshDocuments();
      setIsUploadCertModalOpen(false);
      setCertTitle('');
      setCertNotes('');
      setCertFile(null);
      setCertFilePreview(null);
      setActionFeedback({ text: 'সনদ সফলভাবে আপলোড ও সংরক্ষণ করা হয়েছে!', isError: false });
    } catch (err) {
      console.error(err);
      setActionFeedback({ text: 'সনদ সংরক্ষণ করতে ব্যর্থ হয়েছে', isError: true });
    } finally {
      setIsUploadingCert(false);
    }
  };

  const handleDeleteCert = async (id: string, title: string) => {
    if (!canManageDocs) return;
    if (!window.confirm(`আপনি কি "${title}" সনদটি মুছে ফেলতে চান?`)) return;

    try {
      await deleteCertificate(id);
      await refreshDocuments();
      setActionFeedback({ text: 'সনদ মুছে ফেলা হয়েছে', isError: false });
    } catch (err) {
      console.error(err);
      setActionFeedback({ text: 'সনদ মুছতে সমস্যা হয়েছে', isError: true });
    }
  };

  // Handle Guardian ID Card Upload
  const handleSaveGuardianCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageDocs) {
      setActionFeedback({ text: 'আইডি কার্ড আপলোড করার অনুমতি নেই', isError: true });
      return;
    }
    if (!guardianName.trim() || !frontImagePreview) {
      setActionFeedback({ text: 'অভিভাবকের নাম এবং কার্ডের সামনের অংশের ছবি আবশ্যক', isError: true });
      return;
    }

    setIsUploadingGuardian(true);
    try {
      const newCard: GuardianIdCard = {
        id: `gid-${student.id}-${guardianType}-${Date.now()}`,
        studentId: student.id,
        guardianType,
        guardianName,
        relationship,
        cardType: cardDocType,
        cardNumber,
        frontImage: frontImagePreview,
        backImage: backImagePreview || undefined,
        notes: guardianNotes,
        uploadDate: new Date().toISOString().split('T')[0],
        uploadedBy: 'মোঃ সোহেল রানা (Headteacher)',
      };

      await saveGuardianCard(newCard);
      await refreshDocuments();
      setIsGuardianModalOpen(false);
      setFrontImagePreview(null);
      setBackImagePreview(null);
      setCardNumber('');
      setGuardianNotes('');
      setActionFeedback({ text: 'অভিভাবকের আইডি কার্ড সফলভাবে সংরক্ষিত হয়েছে!', isError: false });
    } catch (err) {
      console.error(err);
      setActionFeedback({ text: 'আইডি কার্ড সংরক্ষণ করতে ব্যর্থ হয়েছে', isError: true });
    } finally {
      setIsUploadingGuardian(false);
    }
  };

  const handleDeleteGuardianCard = async (id: string) => {
    if (!canManageDocs) return;
    if (!window.confirm('আপনি কি এই অভিভাবকের পরিচয়পত্রটি মুছে ফেলতে চান?')) return;

    try {
      await deleteGuardianCard(id);
      await refreshDocuments();
      setActionFeedback({ text: 'পরিচয়পত্র মুছে ফেলা হয়েছে', isError: false });
    } catch (err) {
      console.error(err);
    }
  };

  // Certificate Type Labels
  const certTypeNames: Record<CertificateType, string> = {
    birth_certificate: 'জন্ম নিবন্ধন সনদ (Birth Certificate)',
    transfer_certificate: 'ছাড়পত্র / প্রশংসাপত্র (Transfer Certificate / TC)',
    testimonial: 'প্রশংসাপত্র (Testimonial)',
    character_certificate: 'চারিত্রিক সনদপত্র (Character Certificate)',
    achievement: 'মেধা ও কৃতিত্ব সনদ (Academic Achievement)',
    sports: 'খেলাধুলা ও সহপাঠ্য সনদ (Sports / Co-curricular)',
    medical: 'স্বাস্থ্য ও চিকিৎসা সনদ (Medical Certificate)',
    marksheet: 'পূর্ববর্তী মার্কশীট (Previous Marksheet)',
    other: 'অন্যান্য প্রয়োজনীয় নথি (Other Document)',
  };

  const studentResults = results.filter((r) => r.studentId === student.id);
  const studentReceipts = feeReceipts.filter((r) => r.studentId === student.id);
  const classObj = classes.find((c) => c.id === student.classId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl my-6 border border-slate-200 max-h-[94vh] flex flex-col">
        {/* MODAL HEADER */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="relative group w-12 h-12 rounded-xl bg-slate-100 border border-slate-300 overflow-hidden flex items-center justify-center flex-shrink-0 shadow-xs">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={student.nameBangla}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-6 h-6 text-slate-400" />
              )}
              <label
                title="ছবি পরিবর্তন বা আপলোড করুন"
                className="absolute inset-0 bg-black/60 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity"
              >
                <Camera className="w-4 h-4 text-amber-300" />
                <span className="text-[8px] font-bold mt-0.5">ছবি দিন</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/jpg"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
              </label>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 leading-tight">
                  {student.nameBangla}
                </h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  সক্রিয় শিক্ষার্থী
                </span>
              </div>
              <div className="text-xs text-slate-500 font-serif">
                {student.nameEnglish} • রোল: <b className="font-mono text-emerald-900">{student.rollNo}</b> • শ্রেণি:{' '}
                <b>{classObj?.nameBangla || student.classId}</b> ({student.section})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onEditStudent && (
              <button
                onClick={() => onEditStudent(student)}
                className="px-3 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-bold"
              >
                এডিট করুন
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* FEEDBACK TOAST */}
        {actionFeedback && (
          <div
            className={`mt-2 p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between ${
              actionFeedback.isError
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {actionFeedback.isError ? (
                <AlertTriangle className="w-4 h-4 text-rose-600" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              )}
              <span>{actionFeedback.text}</span>
            </div>
            <button
              onClick={() => setActionFeedback(null)}
              className="text-xs opacity-70 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}

        {/* PROFILE TAB NAVIGATION */}
        <div className="flex items-center gap-1 sm:gap-2 border-b border-slate-200 mt-3 overflow-x-auto text-xs font-bold">
          <button
            onClick={() => setActiveTab('personal')}
            className={`px-3.5 py-2 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'personal'
                ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <User className="w-4 h-4" />
            ব্যক্তিগত তথ্য (Personal Info)
          </button>

          <button
            onClick={() => setActiveTab('marks')}
            className={`px-3.5 py-2 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'marks'
                ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Award className="w-4 h-4" />
            পরীক্ষার ফলাফল ও মার্কস ({studentResults.length})
          </button>

          <button
            onClick={() => setActiveTab('certificates')}
            className={`px-3.5 py-2 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'certificates'
                ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4 text-emerald-700" />
            সনদপত্র ও ডকুমেন্টস ({certificates.length})
          </button>

          <button
            onClick={() => setActiveTab('guardian_id')}
            className={`px-3.5 py-2 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'guardian_id'
                ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <CreditCard className="w-4 h-4 text-blue-700" />
            অভিভাবকের আইডি কার্ড ({guardianCards.length})
          </button>
        </div>

        {/* TAB CONTENTS (SCROLLABLE BODY) */}
        <div className="flex-1 overflow-y-auto mt-4 pr-1 space-y-4">
          {/* TAB 1: PERSONAL INFORMATION */}
          {activeTab === 'personal' && (
            <div className="space-y-4 text-xs">
              {/* Photo Management Card */}
              <div className="bg-gradient-to-r from-slate-50 to-emerald-50/40 p-4 rounded-xl border border-emerald-900/20 flex flex-col sm:flex-row items-center gap-4">
                <div className="relative w-24 h-28 rounded-lg border-2 border-emerald-900/60 bg-white overflow-hidden shadow-xs flex-shrink-0 flex items-center justify-center">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={student.nameBangla}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center text-slate-400 p-2 text-center">
                      <User className="w-10 h-10 text-slate-300" />
                      <span className="text-[9px] text-slate-400 mt-1">ছবি নেই</span>
                    </div>
                  )}
                  <div className="absolute bottom-0 inset-x-0 bg-emerald-950/80 text-white text-[8px] text-center py-0.5 font-bold">
                    {photoUrl ? 'সংরক্ষিত' : 'খালি'}
                  </div>
                </div>

                <div className="flex-1 text-left space-y-1.5 w-full">
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <h3 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-emerald-800" />
                      <span>শিক্ষার্থীর পাসপোর্ট ছবি (Passport Size Photo)</span>
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 bg-slate-200 text-slate-700 rounded font-semibold">
                      ID: {student.admissionNo} • Roll: {student.rollNo}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-normal">
                    এই ছবি অ্যাডমিট কার্ড, স্টুডেন্ট আইডি ও প্রশংসাপত্রে প্রদর্শিত হবে। স্বয়ংক্রিয়ভাবে পাসপোর্ট অনুপাতে (৩০০x৩৬০ পিক্সেল) ক্রপ ও অপ্টিমাইজড হয়ে IndexedDB ডাটাবেজে স্থায়ীভাবে সংরক্ষিত থাকবে।
                  </p>
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <label className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors">
                      <Camera className="w-3.5 h-3.5 text-amber-300" />
                      <span>{isPhotoUploading ? 'প্রসেসিং হচ্ছে...' : photoUrl ? 'ছবি পরিবর্তন করুন' : 'নতুন ছবি আপলোড করুন'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/jpg"
                        onChange={handlePhotoSelect}
                        disabled={isPhotoUploading}
                        className="hidden"
                      />
                    </label>

                    {photoUrl && (
                      <button
                        onClick={handlePhotoRemove}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ছবি মুছে ফেলুন</span>
                      </button>
                    )}

                    <span className="text-[10px] text-slate-500">
                      সমর্থিত: JPG, JPEG, PNG, WebP
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block">স্টুডেন্ট আইডি / ভর্তি নং:</span>
                  <span className="font-mono font-bold text-slate-900">{student.admissionNo}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">জন্ম তারিখ (DOB):</span>
                  <span className="font-bold text-slate-900">{student.dob}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">রক্তের গ্রুপ:</span>
                  <span className="font-bold text-slate-900">{student.bloodGroup || 'A+'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">মোবাইল নম্বর:</span>
                  <span className="font-bold font-mono text-slate-900">{student.mobile}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">ধর্ম:</span>
                  <span className="font-bold text-slate-900">{student.religion || 'Islam'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">জাতীয়তা:</span>
                  <span className="font-bold text-slate-900">{student.nationality || 'Bangladeshi'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">বিশেষ চাহিদা:</span>
                  <span className="font-bold text-slate-900">
                    {student.isDisabled ? 'হ্যাঁ (Yes)' : 'না (No)'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">পূর্ববর্তী প্রতিষ্ঠান:</span>
                  <span className="font-bold text-slate-900">
                    {student.previouslyStudiedElsewhere ? student.previousSchoolName || 'হ্যাঁ' : 'প্রযোজ্য নয়'}
                  </span>
                </div>
              </div>

              {/* Parents & Address */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block">পিতা ও মাতার নাম:</span>
                  <span className="font-bold text-slate-900">
                    {student.fatherName} • {student.motherName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">বর্তমান ও স্থায়ী ঠিকানা:</span>
                  <span className="font-bold text-slate-900">{student.presentAddress}</span>
                </div>
              </div>

              {/* Fee Receipts History */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-100 px-3.5 py-2 font-bold text-xs text-slate-800 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-emerald-700" />
                    ফি পরিশোধের বিবরণ (Fee Receipts History)
                  </span>
                  <span className="text-[11px] font-mono font-bold text-slate-600">
                    মোট আদায়: ৳{' '}
                    {studentReceipts
                      .reduce((sum, r) => sum + r.amount, 0)
                      .toLocaleString()}
                  </span>
                </div>
                <div className="p-3 divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {studentReceipts.length === 0 ? (
                    <p className="text-slate-500 py-3 text-center">কোনো ফি পরিশোধের রেকর্ড পাওয়া যায়নি।</p>
                  ) : (
                    studentReceipts.map((r) => (
                      <div key={r.id} className="py-2 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono font-bold text-slate-900">#{r.receiptNo}</span>
                          <span className="text-slate-500 ml-2">({r.date})</span>
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-slate-100 text-slate-700">
                            {r.paymentMethod}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-emerald-800">
                          ৳ {r.amount.toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EXAM MARKS & RESULTS */}
          {activeTab === 'marks' && (
            <div className="space-y-4 text-xs">
              {studentResults.length === 0 ? (
                <div className="py-10 text-center text-slate-400 border rounded-xl bg-slate-50">
                  এই শিক্ষার্থীর কোনো পরীক্ষার ফলাফল এখনো যুক্ত করা হয়নি।
                </div>
              ) : (
                studentResults.map((res) => (
                  <div key={res.id} className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
                    <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between flex-wrap gap-2 border-b">
                      <div>
                        <span className="font-bold text-slate-900 text-sm">
                          {res.examId}
                        </span>
                        <span className="text-slate-500 ml-2 font-mono">({res.session})</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-slate-700">
                          মোট নম্বর: <b>{res.totalMarks}</b>
                        </span>
                        <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                          GPA {res.gpa.toFixed(2)} ({res.grade})
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            res.passStatus
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                              : 'bg-rose-50 text-rose-800 border border-rose-300'
                          }`}
                        >
                          {res.passStatus ? 'কৃতকার্য' : 'অনুত্তীর্ণ'}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 overflow-x-auto">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead>
                          <tr className="border-b text-slate-500 font-semibold">
                            <th className="py-1">বিষয় আইডি</th>
                            <th className="py-1 text-center">CQ</th>
                            <th className="py-1 text-center">MCQ</th>
                            <th className="py-1 text-center">ব্যবহারিক</th>
                            <th className="py-1 text-center">মোট নম্বর</th>
                            <th className="py-1 text-center">গ্রেড</th>
                            <th className="py-1 text-center">জিপিএ</th>
                            <th className="py-1 text-center">স্ট্যাটাস</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {Object.entries(res.subjectMarks).map(([subId, sm]) => (
                            <tr key={subId} className="hover:bg-slate-50">
                              <td className="py-1.5 font-bold text-slate-800">{subId}</td>
                              <td className="py-1.5 text-center font-mono">{sm.cq ?? '-'}</td>
                              <td className="py-1.5 text-center font-mono">{sm.mcq ?? '-'}</td>
                              <td className="py-1.5 text-center font-mono">{sm.practical ?? '-'}</td>
                              <td className="py-1.5 text-center font-mono font-bold">{sm.total}</td>
                              <td className="py-1.5 text-center">
                                <span
                                  className={`px-1.5 py-0.5 rounded font-black text-[10px] ${
                                    sm.grade === 'F'
                                      ? 'bg-rose-100 text-rose-700'
                                      : sm.grade === 'Pending'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-100 text-emerald-900'
                                  }`}
                                >
                                  {sm.grade}
                                </span>
                              </td>
                              <td className="py-1.5 text-center font-mono">{sm.gpa.toFixed(2)}</td>
                              <td className="py-1.5 text-center font-bold">
                                {sm.isIncomplete ? (
                                  <span className="text-amber-700">পেন্ডিং</span>
                                ) : sm.pass ? (
                                  <span className="text-emerald-700">উত্তীর্ণ</span>
                                ) : (
                                  <span className="text-rose-700">অনুত্তীর্ণ</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: CERTIFICATES & DOCUMENTS */}
          {activeTab === 'certificates' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b flex-wrap gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-800">
                    শিক্ষার্থীর সার্টিফিকেট ও অফিসিয়াল সনদপত্র তালিকা
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    জন্ম নিবন্ধন, প্রশংসাপত্র, ছাড়পত্র ও পুরস্কার সনদ (সরাসরি IndexedDB-তে সংরক্ষিত)
                  </p>
                </div>
                {canManageDocs && (
                  <button
                    onClick={() => {
                      setCertTitle('');
                      setCertType('birth_certificate');
                      setCertFile(null);
                      setCertFilePreview(null);
                      setIsUploadCertModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4 text-amber-300" />
                    <span>নতুন সনদ আপলোড করুন</span>
                  </button>
                )}
              </div>

              {isLoadingDocs ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-700" />
                  সনদপত্র লোড হচ্ছে...
                </div>
              ) : certificates.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs border-2 border-dashed rounded-xl bg-slate-50">
                  এখনো কোনো সনদপত্র আপলোড করা হয়নি। "নতুন সনদ আপলোড করুন" বাটনে ক্লিক করুন।
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {certificates.map((cert) => (
                    <div
                      key={cert.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                    >
                      <div className="p-3 space-y-2">
                        {/* Thumbnail / Preview Box */}
                        <div
                          onClick={() =>
                            setLightboxData({
                              title: cert.title,
                              url: cert.fileData,
                              mimeType: cert.mimeType,
                              downloadName: cert.fileName || 'certificate.jpg',
                            })
                          }
                          className="h-32 bg-slate-100 rounded-lg overflow-hidden cursor-pointer relative group flex items-center justify-center border border-slate-200"
                        >
                          {cert.mimeType === 'application/pdf' ? (
                            <div className="text-center p-3">
                              <FileText className="w-10 h-10 text-rose-500 mx-auto" />
                              <span className="text-[10px] font-bold text-slate-700 mt-1 block">
                                PDF Document
                              </span>
                            </div>
                          ) : (
                            <img
                              src={cert.fileData}
                              alt={cert.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          )}
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1">
                            <Eye className="w-4 h-4" />
                            <span>বড় করে দেখুন</span>
                          </div>
                        </div>

                        {/* Title & Metadata */}
                        <div>
                          <div className="font-bold text-slate-900 text-xs line-clamp-1">
                            {cert.title}
                          </div>
                          <span className="inline-block mt-0.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-900 font-semibold border border-emerald-200">
                            {certTypeNames[cert.type] || cert.type}
                          </span>
                          {cert.notes && (
                            <p className="text-[10px] text-slate-500 mt-1 line-clamp-2">
                              {cert.notes}
                            </p>
                          )}
                          <div className="text-[9px] text-slate-400 mt-1 flex items-center justify-between">
                            <span>আপলোড: {cert.uploadDate}</span>
                            <span>{(cert.fileSize / 1024).toFixed(0)} KB</span>
                          </div>
                        </div>
                      </div>

                      {/* Card Action Bar */}
                      <div className="p-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                        <button
                          onClick={() =>
                            setLightboxData({
                              title: cert.title,
                              url: cert.fileData,
                              mimeType: cert.mimeType,
                              downloadName: cert.fileName || 'certificate.jpg',
                            })
                          }
                          className="text-emerald-800 hover:text-emerald-950 font-bold text-[11px] flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>প্রিভিউ</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <a
                            href={cert.fileData}
                            download={cert.fileName || 'certificate.jpg'}
                            className="p-1 text-slate-600 hover:text-emerald-800 rounded"
                            title="ডাউনলোড"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                          {canManageDocs && (
                            <button
                              onClick={() => handleDeleteCert(cert.id, cert.title)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                              title="মুছে ফেলুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PARENT / GUARDIAN ID CARDS */}
          {activeTab === 'guardian_id' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b flex-wrap gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <h3 className="text-xs font-bold text-slate-900">
                      অভিভাবকের জাতীয় পরিচয়পত্র ও আইডি কার্ড
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    পিতা, মাতা ও বৈধ অভিভাবকের NID/স্মার্ট কার্ড/পাসপোর্টের উভয় পাশ (উচ্চ নিরাপত্তা সংরক্ষিত)
                  </p>
                </div>

                {canManageDocs && (
                  <button
                    onClick={() => {
                      setGuardianType('father');
                      setGuardianName(student.fatherName || '');
                      setRelationship('পিতা (Father)');
                      setCardDocType('smart_card');
                      setCardNumber('');
                      setFrontImagePreview(null);
                      setBackImagePreview(null);
                      setGuardianNotes('');
                      setIsGuardianModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4 text-amber-300" />
                    <span>আইডি কার্ড যুক্ত করুন</span>
                  </button>
                )}
              </div>

              {/* RBAC Notice */}
              <div className="bg-amber-50 border border-amber-200 p-2.5 rounded-xl text-[11px] text-amber-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-700 flex-shrink-0" />
                <span>
                  <b>সংবেদনশীল নথি সুরক্ষা:</b> এই পরিচয়পত্রগুলো সম্পূর্ণ সুরক্ষিত এবং কেবল অনুমোদিত শিক্ষক ও প্রধান শিক্ষকের প্রবেশাধিকার রয়েছে।
                </span>
              </div>

              {isLoadingDocs ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-700" />
                  পরিচয়পত্র লোড হচ্ছে...
                </div>
              ) : guardianCards.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs border-2 border-dashed rounded-xl bg-slate-50">
                  এখনো কোনো অভিভাবকের পরিচয়পত্র আপলোড করা হয়নি। "আইডি কার্ড যুক্ত করুন" বাটনে ক্লিক করুন।
                </div>
              ) : (
                <div className="space-y-4">
                  {guardianCards.map((card) => (
                    <div
                      key={card.id}
                      className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3"
                    >
                      <div className="flex items-center justify-between pb-2 border-b">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              {card.guardianName}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-800">
                              {card.relationship}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                            কার্ড নম্বর: <b className="text-slate-900">{card.cardNumber || '—'}</b> • ধরন:{' '}
                            <b>{card.cardType.toUpperCase()}</b>
                          </div>
                        </div>

                        {canManageDocs && (
                          <button
                            onClick={() => handleDeleteGuardianCard(card.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded"
                            title="মুছে ফেলুন"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {/* Front and Back Images Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Front Side */}
                        <div className="border border-slate-200 rounded-xl p-2 bg-slate-50 space-y-1.5">
                          <span className="text-[10px] font-bold text-slate-700 block">
                            সামনের দিক (Front Side):
                          </span>
                          <div
                            onClick={() =>
                              setLightboxData({
                                title: `${card.guardianName} - NID Front`,
                                url: card.frontImage,
                                mimeType: 'image/jpeg',
                                downloadName: `${card.guardianType}_nid_front.jpg`,
                              })
                            }
                            className="h-40 bg-white rounded-lg overflow-hidden cursor-pointer relative group flex items-center justify-center border"
                          >
                            <img
                              src={card.frontImage}
                              alt="Front"
                              className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1">
                              <Eye className="w-4 h-4" />
                              <span>জুম ও প্রিভিউ</span>
                            </div>
                          </div>
                        </div>

                        {/* Back Side */}
                        <div className="border border-slate-200 rounded-xl p-2 bg-slate-50 space-y-1.5">
                          <span className="text-[10px] font-bold text-slate-700 block">
                            পেছনের দিক (Back Side):
                          </span>
                          {card.backImage ? (
                            <div
                              onClick={() =>
                                setLightboxData({
                                  title: `${card.guardianName} - NID Back`,
                                  url: card.backImage!,
                                  mimeType: 'image/jpeg',
                                  downloadName: `${card.guardianType}_nid_back.jpg`,
                                })
                              }
                              className="h-40 bg-white rounded-lg overflow-hidden cursor-pointer relative group flex items-center justify-center border"
                            >
                              <img
                                src={card.backImage}
                                alt="Back"
                                className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                              />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1">
                                <Eye className="w-4 h-4" />
                                <span>জুম ও প্রিভিউ</span>
                              </div>
                            </div>
                          ) : (
                            <div className="h-40 bg-white rounded-lg border flex items-center justify-center text-slate-400 text-xs">
                              পেছনের অংশ প্রযোজ্য নয়
                            </div>
                          )}
                        </div>
                      </div>

                      {card.notes && (
                        <p className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-200">
                          {card.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="flex justify-between items-center mt-4 pt-3 border-t border-slate-200">
          <div className="text-[11px] text-slate-400">
            কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ • Student Profile ID: {student.id}
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition-colors"
          >
            বন্ধ করুন (Close)
          </button>
        </div>
      </div>

      {/* UPLOAD CERTIFICATE MODAL */}
      {isUploadCertModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b">
              <h3 className="text-sm font-bold text-slate-900">
                নতুন সনদপত্র আপলোড করুন (Upload Certificate)
              </h3>
              <button
                onClick={() => setIsUploadCertModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCertificate} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">সনদের শিরোনাম *</label>
                <input
                  type="text"
                  required
                  value={certTitle}
                  onChange={(e) => setCertTitle(e.target.value)}
                  placeholder="যেমন: ডিজিটাল জন্ম নিবন্ধন সনদপত্র"
                  className="w-full py-2 px-3 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">সনদের ধরন *</label>
                  <select
                    value={certType}
                    onChange={(e) => setCertType(e.target.value as CertificateType)}
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl font-medium"
                  >
                    {Object.entries(certTypeNames).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">ইস্যুর তারিখ</label>
                  <input
                    type="date"
                    value={certIssueDate}
                    onChange={(e) => setCertIssueDate(e.target.value)}
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  সনদের ফাইল নির্বাচন করুন (JPG, PNG, WebP, PDF) *
                </label>
                <input
                  type="file"
                  required
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setCertFile(file);
                      const compressed = await compressImageFile(file);
                      setCertFilePreview(compressed.dataUrl);
                    }
                  }}
                  className="w-full py-1.5 px-2 border border-slate-300 rounded-xl text-xs"
                />
                {certFilePreview && (
                  <div className="mt-2 h-28 bg-slate-100 rounded-xl overflow-hidden border flex items-center justify-center">
                    <img
                      src={certFilePreview}
                      alt="Preview"
                      className="h-full object-contain"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">সংক্ষিপ্ত বিবরণ / মন্তব্য</label>
                <textarea
                  rows={2}
                  value={certNotes}
                  onChange={(e) => setCertNotes(e.target.value)}
                  placeholder="সনদ সংক্রান্ত কোনো বিশেষ বিবরণ বা নোট..."
                  className="w-full py-2 px-3 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setIsUploadCertModalOpen(false)}
                  className="px-4 py-2 border rounded-xl font-semibold text-slate-700 hover:bg-slate-50"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isUploadingCert}
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center gap-1.5 shadow"
                >
                  {isUploadingCert ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPLOAD GUARDIAN ID CARD MODAL */}
      {isGuardianModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b">
              <h3 className="text-sm font-bold text-slate-900">
                অভিভাবকের পরিচয়পত্র আপলোড (Upload Guardian ID Card)
              </h3>
              <button
                onClick={() => setIsGuardianModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveGuardianCard} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">অভিভাবকের ধরন *</label>
                  <select
                    value={guardianType}
                    onChange={(e) => {
                      const val = e.target.value as GuardianType;
                      setGuardianType(val);
                      if (val === 'father') {
                        setGuardianName(student.fatherName);
                        setRelationship('পিতা (Father)');
                      } else if (val === 'mother') {
                        setGuardianName(student.motherName);
                        setRelationship('মাতা (Mother)');
                      } else {
                        setGuardianName(student.guardianName || '');
                        setRelationship('অভিভাবক (Guardian)');
                      }
                    }}
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl font-bold"
                  >
                    <option value="father">পিতা (Father)</option>
                    <option value="mother">মাতা (Mother)</option>
                    <option value="guardian">অন্যান্য অভিভাবক (Other Guardian)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">সম্পর্ক *</label>
                  <input
                    type="text"
                    required
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">অভিভাবকের পূর্ণ নাম *</label>
                <input
                  type="text"
                  required
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  className="w-full py-2 px-3 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">কার্ডের ধরন *</label>
                  <select
                    value={cardDocType}
                    onChange={(e) => setCardDocType(e.target.value as CardDocType)}
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl"
                  >
                    <option value="smart_card">স্মার্ট এনআইডি (Smart Card)</option>
                    <option value="nid">সাধারণ এনআইডি (Old NID)</option>
                    <option value="passport">পাসপোর্ট (Passport)</option>
                    <option value="birth_registration">জন্ম নিবন্ধন (Birth Reg)</option>
                    <option value="other">অন্যান্য (Other)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">কার্ড / এনআইডি নম্বর</label>
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="e.g. 5928371948"
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              {/* Front Image Input */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  কার্ডের সামনের অংশের ছবি (Front Side) *
                </label>
                <input
                  type="file"
                  required
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const compressed = await compressImageFile(file);
                      setFrontImagePreview(compressed.dataUrl);
                    }
                  }}
                  className="w-full py-1.5 px-2 border border-slate-300 rounded-xl text-xs"
                />
                {frontImagePreview && (
                  <div className="mt-2 h-28 bg-slate-100 rounded-xl overflow-hidden border flex items-center justify-center">
                    <img
                      src={frontImagePreview}
                      alt="Front Preview"
                      className="h-full object-contain"
                    />
                  </div>
                )}
              </div>

              {/* Back Image Input */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  কার্ডের পেছনের অংশের ছবি (Back Side - ঐচ্ছিক)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const compressed = await compressImageFile(file);
                      setBackImagePreview(compressed.dataUrl);
                    }
                  }}
                  className="w-full py-1.5 px-2 border border-slate-300 rounded-xl text-xs"
                />
                {backImagePreview && (
                  <div className="mt-2 h-28 bg-slate-100 rounded-xl overflow-hidden border flex items-center justify-center">
                    <img
                      src={backImagePreview}
                      alt="Back Preview"
                      className="h-full object-contain"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setIsGuardianModalOpen(false)}
                  className="px-4 py-2 border rounded-xl font-semibold text-slate-700 hover:bg-slate-50"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isUploadingGuardian}
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center gap-1.5 shadow"
                >
                  {isUploadingGuardian ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LIGHTBOX / FULL-SCREEN ZOOM MODAL */}
      {lightboxData && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-3 backdrop-blur-md">
          <div className="max-w-4xl w-full h-[90vh] flex flex-col bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
            {/* Toolbar */}
            <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white text-xs">
              <span className="font-bold truncate max-w-sm">{lightboxData.title}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.2))}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200"
                  title="জুম আউট"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="font-mono text-slate-400 text-[11px] w-12 text-center">
                  {(zoomLevel * 100).toFixed(0)}%
                </span>
                <button
                  onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.2))}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200"
                  title="জুম ইন"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <a
                  href={lightboxData.url}
                  download={lightboxData.downloadName}
                  className="p-1.5 bg-emerald-800 hover:bg-emerald-700 rounded-lg text-white font-bold flex items-center gap-1 text-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>ডাউনলোড</span>
                </a>
                <button
                  onClick={() => {
                    setLightboxData(null);
                    setZoomLevel(1);
                  }}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Viewer Stage */}
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
              {lightboxData.mimeType === 'application/pdf' ? (
                <iframe
                  src={lightboxData.url}
                  className="w-full h-full rounded-xl bg-white"
                  title={lightboxData.title}
                />
              ) : (
                <img
                  src={lightboxData.url}
                  alt={lightboxData.title}
                  style={{ transform: `scale(${zoomLevel})`, transition: 'transform 0.15s ease' }}
                  className="max-h-full max-w-full object-contain rounded-lg shadow-2xl"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
