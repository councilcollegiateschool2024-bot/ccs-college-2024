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
} from '../../utils/idbStorage';
import { ProfilePhotoEditorModal } from '../common/ProfilePhotoEditorModal';
import { UserAvatar } from '../common/UserAvatar';
import { QRAttendanceService } from '../../services/qrAttendanceService';
import { VerticalMenuBox } from '../common/VerticalMenuBox';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  localizeServerMessage,
} from '../../data/translations';
import { localizeDigits } from '../../utils/dateUtils';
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
  Check,
  CheckCircle2,
  AlertTriangle,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Plus,
  ShieldCheck,
  Lock,
  Camera,
  Image as ImageIcon,
  QrCode,
  Printer,
} from 'lucide-react';

interface Props {
  student: Student;
  onClose: () => void;
  onEditStudent?: (student: Student) => void;
  initialTab?: TabKey;
}

type TabKey = 'personal' | 'marks' | 'certificates' | 'guardian_id' | 'attendance_qr';

interface PendingConfirmAction {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
}

export const StudentProfileModal: React.FC<Props> = ({
  student,
  onClose,
  onEditStudent,
  initialTab = 'personal',
}) => {
  const {
    classes,
    subjects,
    exams,
    results,
    feeReceipts,
    currentRole,
    schoolInfo,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
    formatMoneyLoc,
    updateStudent,
    uploadStudentPhoto,
    deleteStudentPhoto,
    getStudentDocuments,
    saveStudentDocument,
    deleteStudentDocument,
    verifyStudentDocument,
    getUserQRData,
    regenerateUserQR,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, student.id]);
  const [photoUrl, setPhotoUrl] = useState<string>(student.photoUrl || '');
  const [isPhotoEditorOpen, setIsPhotoEditorOpen] = useState<boolean>(false);

  // Inline confirmation modal (replaces window.confirm)
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  // Student Attendance QR Code State
  const [studentQRData, setStudentQRData] = useState<{ tokenData: any; dataUrl: string } | null>(null);
  const [isLoadingQR, setIsLoadingQR] = useState(false);
  const [isRegeneratingQR, setIsRegeneratingQR] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchStudentQR = async () => {
      setIsLoadingQR(true);
      try {
        const token: any = await getUserQRData(student.id, 'student');
        const resolvedQrString =
          typeof token?.qrString === 'string' && token.qrString.trim()
            ? token.qrString.trim()
            : typeof token?.qrData?.qrString === 'string' && token.qrData.qrString.trim()
            ? token.qrData.qrString.trim()
            : '';

        if (!token || token.success === false || !resolvedQrString) {
          if (isMounted) {
            setStudentQRData(null);
          }
          return;
        }

        const dataUrl = await QRAttendanceService.generateQRCodeDataUrl(resolvedQrString, {
          width: 300,
          margin: 1,
        });
        if (isMounted) {
          setStudentQRData({ tokenData: token, dataUrl });
        }
      } catch {
        if (isMounted) {
          setStudentQRData(null);
        }
      } finally {
        if (isMounted) setIsLoadingQR(false);
      }
    };

    fetchStudentQR();
    return () => {
      isMounted = false;
    };
  }, [student.id, getUserQRData]);

  // Sync photoUrl if student prop changes
  useEffect(() => {
    setPhotoUrl(student.photoUrl || '');
  }, [student.photoUrl, student.id]);

  // Documents state from IndexedDB
  const [certificates, setCertificates] = useState<StudentCertificate[]>([]);
  const [guardianCards, setGuardianCards] = useState<GuardianIdCard[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState<boolean>(true);
  const [actionFeedback, setActionFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const handleSavePhotoFromEditor = async (photoBase64: string) => {
    const res = await uploadStudentPhoto(student.id, photoBase64);
    if (res.success) {
      updateStudent(student.id, { photoUrl: photoBase64 });
      setPhotoUrl(photoBase64);
      setActionFeedback({
        text: pickLang('শিক্ষার্থীর ছবি ডাটাবেজে স্থায়ীভাবে সংরক্ষিত হয়েছে!', 'Student photo saved permanently!'),
        isError: false,
      });
    }
    return res;
  };

  const handleDeletePhotoFromEditor = async () => {
    const res = await deleteStudentPhoto(student.id);
    if (res.success) {
      updateStudent(student.id, { photoUrl: undefined });
      setPhotoUrl('');
      setActionFeedback({
        text: pickLang('শিক্ষার্থীর ছবি সফলভাবে মুছে ফেলা হয়েছে।', 'Student photo removed successfully.'),
        isError: false,
      });
    }
    return res;
  };

  const handlePhotoRemove = () => {
    setPendingConfirm({
      title: pickLang('ছবি অপসারণ নিশ্চিত করুন', 'Confirm Photo Removal'),
      message: pickLang(
        'আপনি কি নিশ্চিত যে শিক্ষার্থীর পাসপোর্ট ছবিটি মুছে ফেলতে চান?',
        'Are you sure you want to remove this student photo?'
      ),
      confirmLabel: pickLang('ছবি মুছুন', 'Remove Photo'),
      onConfirm: async () => {
        try {
          await deleteStudentPhoto(student.id);
          updateStudent(student.id, { photoUrl: undefined });
          setPhotoUrl('');
          setActionFeedback({
            text: pickLang('শিক্ষার্থীর ছবি ডাটাবেজ থেকে মুছে ফেলা হয়েছে।', 'Student photo deleted from database.'),
            isError: false,
          });
        } catch (err) {
          console.error(err);
          setActionFeedback({
            text: pickLang('ছবি মুছতে ব্যর্থ হয়েছে।', 'Failed to remove photo.'),
            isError: true,
          });
        }
      },
    });
  };

  // Core 3 Verification Documents State (Birth Certificate, Father NID, Mother NID)
  const [profileDocs, setProfileDocs] = useState<Record<string, any>>({});
  const [isLoadingProfileDocs, setIsLoadingProfileDocs] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    setIsLoadingProfileDocs(true);
    getStudentDocuments(student.id)
      .then((docs) => {
        if (isMounted && Array.isArray(docs)) {
          const map: Record<string, any> = {};
          docs.forEach((d) => {
            map[d.docType] = d;
          });
          setProfileDocs(map);
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingProfileDocs(false);
      });
    return () => {
      isMounted = false;
    };
  }, [student.id]);

  const handleUploadProfileDoc = async (
    docType: 'birth_certificate' | 'father_nid' | 'mother_nid',
    file: File
  ) => {
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        const res = await saveStudentDocument(
          student.id,
          docType,
          base64,
          file.name,
          file.type,
          file.size
        );
        if (res.success && res.document) {
          setProfileDocs((prev) => ({ ...prev, [docType]: res.document }));
          setActionFeedback({ text: localizeServerMessage(res.message, language), isError: false });
        } else {
          setActionFeedback({ text: localizeServerMessage(res.message, language), isError: true });
        }
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setActionFeedback({
        text: pickLang(`ডকুমেন্ট আপলোড ব্যর্থ হয়েছে: ${err.message}`, `Document upload failed: ${err.message}`),
        isError: true,
      });
    }
  };

  const handleDeleteProfileDoc = (docType: 'birth_certificate' | 'father_nid' | 'mother_nid') => {
    setPendingConfirm({
      title: pickLang('নথি মুছে ফেলার নিশ্চিতকরণ', 'Confirm Document Deletion'),
      message: pickLang(
        'আপনি কি নিশ্চিত যে এই যাচাইকরণ নথিটি মুছে ফেলতে চান?',
        'Are you sure you want to delete this verification document?'
      ),
      confirmLabel: pickLang('মুছে ফেলুন', 'Delete'),
      onConfirm: async () => {
        try {
          const res = await deleteStudentDocument(student.id, docType);
          if (res.success) {
            setProfileDocs((prev) => {
              const next = { ...prev };
              delete next[docType];
              return next;
            });
            setActionFeedback({ text: localizeServerMessage(res.message, language), isError: false });
          } else {
            setActionFeedback({ text: localizeServerMessage(res.message, language), isError: true });
          }
        } catch (err: any) {
          setActionFeedback({ text: localizeServerMessage(err.message, language), isError: true });
        }
      },
    });
  };

  const handleVerifyProfileDoc = async (docType: 'birth_certificate' | 'father_nid' | 'mother_nid') => {
    try {
      const res = await verifyStudentDocument(student.id, docType);
      if (res.success && res.document) {
        setProfileDocs((prev) => ({ ...prev, [docType]: res.document }));
        setActionFeedback({ text: localizeServerMessage(res.message, language), isError: false });
      } else {
        setActionFeedback({ text: localizeServerMessage(res.message, language), isError: true });
      }
    } catch (err: any) {
      setActionFeedback({ text: localizeServerMessage(err.message, language), isError: true });
    }
  };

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
  const [relationship, setRelationship] = useState<string>(pickLang('পিতা', 'Father'));
  const [cardDocType, setCardDocType] = useState<CardDocType>('smart_card');
  const [cardNumber, setCardNumber] = useState<string>('');
  const [frontImagePreview, setFrontImagePreview] = useState<string | null>(null);
  const [backImagePreview, setBackImagePreview] = useState<string | null>(null);
  const [guardianNotes, setGuardianNotes] = useState<string>('');
  const [isUploadingGuardian, setIsUploadingGuardian] = useState<boolean>(false);

  // RBAC permissions check: Headteacher, Admin or Teacher can upload/delete
  const canManageDocs = currentRole === 'headteacher' || currentRole === 'admin' || currentRole === 'teacher';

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
      setActionFeedback({
        text: pickLang('আপনার সনদ আপলোড করার অনুমতি নেই।', 'You do not have permission to upload certificates.'),
        isError: true,
      });
      return;
    }
    if (!certTitle.trim() || !certFilePreview) {
      setActionFeedback({
        text: pickLang('সনদের শিরোনাম ও ফাইল নির্বাচন করুন।', 'Please provide certificate title and file.'),
        isError: true,
      });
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
        uploadedBy: pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish),
      };

      await saveCertificate(newCert);
      await refreshDocuments();
      setIsUploadCertModalOpen(false);
      setCertTitle('');
      setCertNotes('');
      setCertFile(null);
      setCertFilePreview(null);
      setActionFeedback({
        text: pickLang('সনদ সফলভাবে আপলোড ও সংরক্ষণ করা হয়েছে!', 'Certificate uploaded and saved successfully!'),
        isError: false,
      });
    } catch (err) {
      console.error(err);
      setActionFeedback({
        text: pickLang('সনদ সংরক্ষণ করতে ব্যর্থ হয়েছে।', 'Failed to save certificate.'),
        isError: true,
      });
    } finally {
      setIsUploadingCert(false);
    }
  };

  const handleDeleteCert = (id: string, title: string) => {
    if (!canManageDocs) return;
    setPendingConfirm({
      title: pickLang('সনদপত্র মুছে ফেলা', 'Delete Certificate'),
      message: pickLang(`আপনি কি "${title}" সনদটি মুছে ফেলতে চান?`, `Are you sure you want to delete "${title}"?`),
      confirmLabel: pickLang('মুছে ফেলুন', 'Delete'),
      onConfirm: async () => {
        try {
          await deleteCertificate(id);
          await refreshDocuments();
          setActionFeedback({ text: pickLang('সনদ মুছে ফেলা হয়েছে।', 'Certificate deleted.'), isError: false });
        } catch (err) {
          console.error(err);
          setActionFeedback({ text: pickLang('সনদ মুছতে সমস্যা হয়েছে।', 'Failed to delete certificate.'), isError: true });
        }
      },
    });
  };

  // Handle Guardian ID Card Upload
  const handleSaveGuardianCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageDocs) {
      setActionFeedback({
        text: pickLang('আইডি কার্ড আপলোড করার অনুমতি নেই।', 'You do not have permission to upload ID cards.'),
        isError: true,
      });
      return;
    }
    if (!guardianName.trim() || !frontImagePreview) {
      setActionFeedback({
        text: pickLang(
          'অভিভাবকের নাম এবং কার্ডের সামনের অংশের ছবি আবশ্যক।',
          'Guardian name and front side card image are required.'
        ),
        isError: true,
      });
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
        uploadedBy: pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish),
      };

      await saveGuardianCard(newCard);
      await refreshDocuments();
      setIsGuardianModalOpen(false);
      setFrontImagePreview(null);
      setBackImagePreview(null);
      setCardNumber('');
      setGuardianNotes('');
      setActionFeedback({
        text: pickLang('অভিভাবকের আইডি কার্ড সফলভাবে সংরক্ষিত হয়েছে!', 'Guardian ID card saved successfully!'),
        isError: false,
      });
    } catch (err) {
      console.error(err);
      setActionFeedback({
        text: pickLang('আইডি কার্ড সংরক্ষণ করতে ব্যর্থ হয়েছে।', 'Failed to save ID card.'),
        isError: true,
      });
    } finally {
      setIsUploadingGuardian(false);
    }
  };

  const handleDeleteGuardianCard = (id: string) => {
    if (!canManageDocs) return;
    setPendingConfirm({
      title: pickLang('পরিচয়পত্র মুছে ফেলা', 'Delete Guardian ID Card'),
      message: pickLang(
        'আপনি কি এই অভিভাবকের পরিচয়পত্রটি মুছে ফেলতে চান?',
        'Are you sure you want to delete this guardian ID card?'
      ),
      confirmLabel: pickLang('মুছে ফেলুন', 'Delete'),
      onConfirm: async () => {
        try {
          await deleteGuardianCard(id);
          await refreshDocuments();
          setActionFeedback({ text: pickLang('পরিচয়পত্র মুছে ফেলা হয়েছে।', 'ID card deleted.'), isError: false });
        } catch (err) {
          console.error(err);
        }
      },
    });
  };

  const certTypeNames: Record<CertificateType, string> = {
    birth_certificate: pickLang('জন্ম নিবন্ধন সনদ', 'Birth Certificate'),
    transfer_certificate: pickLang('ছাড়পত্র / প্রশংসাপত্র', 'Transfer Certificate'),
    testimonial: pickLang('প্রশংসাপত্র', 'Testimonial'),
    character_certificate: pickLang('চারিত্রিক সনদপত্র', 'Character Certificate'),
    achievement: pickLang('মেধা ও কৃতিত্ব সনদ', 'Academic Achievement'),
    sports: pickLang('খেলাধুলা ও সহপাঠ্য সনদ', 'Sports & Co-curricular'),
    medical: pickLang('স্বাস্থ্য ও চিকিৎসা সনদ', 'Medical Certificate'),
    marksheet: pickLang('পূর্ববর্তী মার্কশিট', 'Previous Marksheet'),
    other: pickLang('অন্যান্য প্রয়োজনীয় নথি', 'Other Document'),
  };

  const getReligionLabel = (rel?: string) => {
    switch (rel) {
      case 'Hinduism':
        return pickLang('হিন্দু', 'Hinduism');
      case 'Christianity':
        return pickLang('খ্রিস্টান', 'Christianity');
      case 'Buddhism':
        return pickLang('বৌদ্ধ', 'Buddhism');
      case 'Other':
        return pickLang('অন্যান্য', 'Other');
      case 'Islam':
      default:
        return pickLang('ইসলাম', 'Islam');
    }
  };

  const getNationalityLabel = (nat?: string) => {
    if (!nat || nat.toLowerCase() === 'bangladeshi') {
      return pickLang('বাংলাদেশি', 'Bangladeshi');
    }
    return nat;
  };

  const getExamTitle = (examId: string) => {
    const ex = exams.find((e) => e.id === examId);
    if (!ex) return examId;
    return pickLang(ex.nameBangla || ex.nameEnglish, ex.nameEnglish || ex.nameBangla);
  };

  const getSubjectTitle = (subId: string) => {
    const sub = subjects.find((s) => s.id === subId);
    if (!sub) return subId;
    return pickLang(sub.nameBangla, sub.nameEnglish);
  };

  const getPaymentMethodLabel = (method: string) => {
    switch (method.toLowerCase()) {
      case 'cash':
        return pickLang('নগদ', 'Cash');
      case 'bkash':
        return pickLang('বিকাশ', 'bKash');
      case 'nagad':
        return pickLang('নগদ অ্যাপ', 'Nagad');
      case 'bank':
        return pickLang('ব্যাংক', 'Bank');
      default:
        return method;
    }
  };

  const studentResults = results.filter((r) => r.studentId === student.id);
  const studentReceipts = feeReceipts.filter((r) => r.studentId === student.id);
  const classObj = classes.find((c) => c.id === student.classId);
  const classNameLabel = getClassNameLocalized(classObj || student.classId, language);
  const sectionLabel = getSectionNameLocalized(student.section, language);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl my-6 border border-slate-200 max-h-[94vh] flex flex-col">
        {/* MODAL HEADER */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div
              onClick={() => setIsPhotoEditorOpen(true)}
              className="relative group w-12 h-12 rounded-xl bg-slate-100 border border-slate-300 overflow-hidden flex items-center justify-center flex-shrink-0 shadow-xs cursor-pointer"
              title={pickLang('শিক্ষার্থীর ছবি আপলোড বা পরিবর্তন করতে ক্লিক করুন', 'Click to upload or change student photo')}
            >
              <UserAvatar
                type="student"
                id={student.id}
                name={pickLang(student.nameBangla, student.nameEnglish)}
                photoUrl={photoUrl}
                size="md"
                border={false}
                shape="rounded"
              />
              <div className="absolute inset-0 bg-black/60 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera className="w-4 h-4 text-amber-300" />
                <span className="text-[8px] font-bold mt-0.5">{pickLang('ছবি দিন', 'Photo')}</span>
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 leading-tight">
                  {pickLang(student.nameBangla, student.nameEnglish)}
                </h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  {pickLang('সক্রিয় শিক্ষার্থী', 'Active Student')}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-serif">
                {language === 'bn' ? student.nameEnglish : student.nameBangla} •{' '}
                {pickLang('রোল:', 'Roll:')} <b className="font-mono text-emerald-900">{formatNumLoc(student.rollNo)}</b> •{' '}
                {pickLang('শ্রেণি:', 'Class:')} <b>{classNameLabel}</b> ({sectionLabel})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onEditStudent && (
              <button
                onClick={() => onEditStudent(student)}
                className="px-3 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-bold"
              >
                {pickLang('সম্পাদনা করুন', 'Edit')}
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
        <div className="mt-3">
          <VerticalMenuBox
            compact
            activeId={activeTab}
            ariaLabel={pickLang('প্রোফাইল মেনু', 'Profile Navigation')}
            items={[
              {
                id: 'personal',
                label: pickLang('ব্যক্তিগত তথ্য', 'Personal Info'),
                icon: User,
                onClick: () => setActiveTab('personal'),
              },
              {
                id: 'marks',
                label: pickLang('পরীক্ষার ফলাফল ও মার্কস', 'Exam Results & Marks'),
                icon: Award,
                meta: formatNumLoc(studentResults.length),
                onClick: () => setActiveTab('marks'),
              },
              {
                id: 'certificates',
                label: pickLang('সনদপত্র ও ডকুমেন্টস', 'Certificates & Docs'),
                icon: FileText,
                meta: formatNumLoc(certificates.length),
                onClick: () => setActiveTab('certificates'),
              },
              {
                id: 'guardian_id',
                label: pickLang('অভিভাবকের আইডি কার্ড', 'Guardian ID Cards'),
                icon: CreditCard,
                meta: formatNumLoc(guardianCards.length),
                onClick: () => setActiveTab('guardian_id'),
              },
              {
                id: 'attendance_qr',
                label: pickLang('অফিসিয়াল কিউআর কোড', 'Attendance QR Code'),
                icon: QrCode,
                onClick: () => setActiveTab('attendance_qr'),
              },
            ]}
          />
        </div>

        {/* TAB CONTENTS (SCROLLABLE BODY) */}
        <div className="flex-1 overflow-y-auto mt-4 pr-1 space-y-4">
          {/* TAB 1: PERSONAL INFORMATION */}
          {activeTab === 'personal' && (
            <div className="space-y-4 text-xs">
              <div className="bg-gradient-to-r from-slate-50 to-emerald-50/40 p-4 rounded-xl border border-emerald-900/20 flex flex-col sm:flex-row items-center gap-4">
                <div className="relative w-24 h-28 rounded-lg border-2 border-emerald-900/60 bg-white overflow-hidden shadow-xs flex-shrink-0 flex items-center justify-center">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={pickLang(student.nameBangla, student.nameEnglish)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center text-slate-400 p-2 text-center">
                      <User className="w-10 h-10 text-slate-300" />
                      <span className="text-[9px] text-slate-400 mt-1">{pickLang('ছবি নেই', 'No Photo')}</span>
                    </div>
                  )}
                  <div className="absolute bottom-0 inset-x-0 bg-emerald-950/80 text-white text-[8px] text-center py-0.5 font-bold">
                    {photoUrl ? pickLang('সংরক্ষিত', 'Saved') : pickLang('খালি', 'Empty')}
                  </div>
                </div>

                <div className="flex-1 text-left space-y-1.5 w-full">
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <h3 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-emerald-800" />
                      <span>{pickLang('শিক্ষার্থীর পাসপোর্ট ছবি', 'Student Passport Photo')}</span>
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 bg-slate-200 text-slate-700 rounded font-semibold">
                      {pickLang('আইডি:', 'ID:')} {student.admissionNo} • {pickLang('রোল:', 'Roll:')}{' '}
                      {formatNumLoc(student.rollNo)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-normal">
                    {pickLang(
                      'এই ছবি প্রবেশপত্র, স্টুডেন্ট আইডি ও প্রশংসাপত্রে প্রদর্শিত হবে। স্বয়ংক্রিয়ভাবে পাসপোর্ট অনুপাতে ক্রপ হয়ে স্থায়ীভাবে সংরক্ষিত থাকবে।',
                      'This photo appears on Admit Cards, Student IDs, and Certificates. Automatically cropped to passport aspect ratio and stored persistently.'
                    )}
                  </p>
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setIsPhotoEditorOpen(true)}
                      className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5 text-amber-300" />
                      <span>
                        {photoUrl
                          ? pickLang('ছবি পরিবর্তন বা ক্রপ করুন', 'Change or Crop Photo')
                          : pickLang('নতুন ছবি আপলোড / ক্যামেরা', 'Upload Photo / Camera')}
                      </span>
                    </button>

                    {photoUrl && (
                      <button
                        type="button"
                        onClick={handlePhotoRemove}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{pickLang('ছবি মুছে ফেলুন', 'Remove Photo')}</span>
                      </button>
                    )}

                    <span className="text-[10px] text-slate-500">
                      {pickLang('সমর্থিত ফরম্যাট: JPG, JPEG, PNG, WebP', 'Supported: JPG, JPEG, PNG, WebP')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block">{pickLang('ভর্তি নং:', 'Admission No.:')}</span>
                  <span className="font-mono font-bold text-slate-900">{student.admissionNo}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">{pickLang('জন্ম তারিখ:', 'Date of Birth:')}</span>
                  <span className="font-bold text-slate-900">{formatDateLoc(student.dob)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">{pickLang('রক্তের গ্রুপ:', 'Blood Group:')}</span>
                  <span className="font-bold text-slate-900">{student.bloodGroup || 'A+'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">{pickLang('মোবাইল নম্বর:', 'Mobile Number:')}</span>
                  <span className="font-bold font-mono text-slate-900">{localizeDigits(student.mobile, language)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">{pickLang('ধর্ম:', 'Religion:')}</span>
                  <span className="font-bold text-slate-900">{getReligionLabel(student.religion)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">{pickLang('জাতীয়তা:', 'Nationality:')}</span>
                  <span className="font-bold text-slate-900">{getNationalityLabel(student.nationality)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">{pickLang('বিশেষ চাহিদা:', 'Special Needs:')}</span>
                  <span className="font-bold text-slate-900">
                    {student.isDisabled ? pickLang('হ্যাঁ', 'Yes') : pickLang('না', 'No')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">{pickLang('পূর্ববর্তী প্রতিষ্ঠান:', 'Previous School:')}</span>
                  <span className="font-bold text-slate-900">
                    {student.previouslyStudiedElsewhere
                      ? student.previousSchoolName || pickLang('হ্যাঁ', 'Yes')
                      : pickLang('প্রযোজ্য নয়', 'Not Applicable')}
                  </span>
                </div>
              </div>

              {/* Parents & Address */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block">{pickLang('পিতা ও মাতার নাম:', "Father & Mother's Name:")}</span>
                  <span className="font-bold text-slate-900">
                    {student.fatherName} • {student.motherName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">{pickLang('বর্তমান ঠিকানা:', 'Present Address:')}</span>
                  <span className="font-bold text-slate-900">{student.presentAddress}</span>
                </div>
              </div>

              {/* Fee Receipts History */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-100 px-3.5 py-2 font-bold text-xs text-slate-800 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-emerald-700" />
                    {pickLang('ফি পরিশোধের বিবরণ', 'Fee Receipts History')}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-slate-600">
                    {pickLang('মোট আদায়:', 'Total Paid:')}{' '}
                    {formatMoneyLoc(
                      studentReceipts.reduce((sum, r) => sum + r.amount, 0),
                      true
                    )}
                  </span>
                </div>
                <div className="p-3 divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {studentReceipts.length === 0 ? (
                    <p className="text-slate-500 py-3 text-center">
                      {pickLang('কোনো ফি পরিশোধের রেকর্ড পাওয়া যায়নি।', 'No fee payment records found.')}
                    </p>
                  ) : (
                    studentReceipts.map((r) => (
                      <div key={r.id} className="py-2 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono font-bold text-slate-900">#{r.receiptNo}</span>
                          <span className="text-slate-500 ml-2">({formatDateLoc(r.date)})</span>
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-slate-100 text-slate-700">
                            {getPaymentMethodLabel(r.paymentMethod)}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-emerald-800">
                          {formatMoneyLoc(r.amount, true)}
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
                  {pickLang(
                    'এই শিক্ষার্থীর কোনো পরীক্ষার ফলাফল এখনো যুক্ত করা হয়নি।',
                    'No examination results have been recorded for this student yet.'
                  )}
                </div>
              ) : (
                studentResults.map((res) => (
                  <div key={res.id} className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
                    <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between flex-wrap gap-2 border-b">
                      <div>
                        <span className="font-bold text-slate-900 text-sm">
                          {getExamTitle(res.examId)}
                        </span>
                        <span className="text-slate-500 ml-2 font-mono">({localizeDigits(res.session, language)})</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-slate-700">
                          {pickLang('মোট নম্বর:', 'Total Marks:')} <b>{formatNumLoc(res.totalMarks)}</b>
                        </span>
                        <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                          GPA {formatNumLoc(res.gpa, 2)} ({res.grade})
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            res.passStatus
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                              : 'bg-rose-50 text-rose-800 border border-rose-300'
                          }`}
                        >
                          {res.passStatus ? pickLang('কৃতকার্য', 'Passed') : pickLang('অনুত্তীর্ণ', 'Failed')}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 overflow-x-auto">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead>
                          <tr className="border-b text-slate-500 font-semibold">
                            <th className="py-1">{pickLang('বিষয়', 'Subject')}</th>
                            <th className="py-1 text-center">CQ</th>
                            <th className="py-1 text-center">MCQ</th>
                            <th className="py-1 text-center">{pickLang('ব্যবহারিক', 'Practical')}</th>
                            <th className="py-1 text-center">{pickLang('মোট নম্বর', 'Total Marks')}</th>
                            <th className="py-1 text-center">{pickLang('গ্রেড', 'Grade')}</th>
                            <th className="py-1 text-center">{pickLang('জিপিএ', 'GPA')}</th>
                            <th className="py-1 text-center">{pickLang('স্ট্যাটাস', 'Status')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {Object.entries(res.subjectMarks).map(([subId, sm]) => (
                            <tr key={subId} className="hover:bg-slate-50">
                              <td className="py-1.5 font-bold text-slate-800">{getSubjectTitle(subId)}</td>
                              <td className="py-1.5 text-center font-mono">
                                {sm.cq !== undefined && sm.cq !== null ? formatNumLoc(sm.cq) : '-'}
                              </td>
                              <td className="py-1.5 text-center font-mono">
                                {sm.mcq !== undefined && sm.mcq !== null ? formatNumLoc(sm.mcq) : '-'}
                              </td>
                              <td className="py-1.5 text-center font-mono">
                                {sm.practical !== undefined && sm.practical !== null ? formatNumLoc(sm.practical) : '-'}
                              </td>
                              <td className="py-1.5 text-center font-mono font-bold">{formatNumLoc(sm.total)}</td>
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
                                  {sm.grade === 'Pending' ? pickLang('অপেক্ষমান', 'Pending') : sm.grade}
                                </span>
                              </td>
                              <td className="py-1.5 text-center font-mono">{formatNumLoc(sm.gpa, 2)}</td>
                              <td className="py-1.5 text-center font-bold">
                                {sm.isIncomplete ? (
                                  <span className="text-amber-700">{pickLang('অপেক্ষমান', 'Pending')}</span>
                                ) : sm.pass ? (
                                  <span className="text-emerald-700">{pickLang('উত্তীর্ণ', 'Passed')}</span>
                                ) : (
                                  <span className="text-rose-700">{pickLang('অনুত্তীর্ণ', 'Failed')}</span>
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
            <div className="space-y-5">
              {/* CORE 3 VERIFICATION DOCUMENTS */}
              <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 p-4 rounded-2xl border border-emerald-200 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      {pickLang(
                        'শিক্ষার্থী ও অভিভাবকের মূল ৩টি যাচাইকরণ নথি',
                        'Core 3 Student & Guardian Verification Documents'
                      )}
                    </h3>
                    <p className="text-[11px] text-emerald-800">
                      {pickLang(
                        'ডাটাবেজে স্থায়ীভাবে সংরক্ষিত: ডিজিটাল জন্ম নিবন্ধন সনদপত্র ও পিতা-মাতার জাতীয় পরিচয়পত্র',
                        'Persistently archived: Birth Registration Certificate & Father/Mother National ID Cards'
                      )}
                    </p>
                  </div>
                  {isLoadingProfileDocs && (
                    <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                      <RefreshCw className="w-3 h-3 animate-spin" /> {pickLang('নথি লোড হচ্ছে...', 'Loading documents...')}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  {[
                    {
                      type: 'birth_certificate' as const,
                      title: pickLang('শিক্ষার্থীর জন্ম নিবন্ধন সনদ', 'Student Birth Certificate'),
                      icon: FileText,
                    },
                    {
                      type: 'father_nid' as const,
                      title: pickLang('পিতার জাতীয় পরিচয়পত্র', "Father's National ID"),
                      icon: CreditCard,
                    },
                    {
                      type: 'mother_nid' as const,
                      title: pickLang('মাতার জাতীয় পরিচয়পত্র', "Mother's National ID"),
                      icon: CreditCard,
                    },
                  ].map((card) => {
                    const doc = profileDocs[card.type];
                    const isUploaded = Boolean(doc?.fileData);
                    const isVerified = doc?.status === 'verified';

                    return (
                      <div
                        key={card.type}
                        className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col justify-between shadow-xs hover:shadow-sm transition"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-1.5">
                            <div>
                              <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                                <card.icon className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                                <span>{card.title}</span>
                              </h4>
                            </div>

                            {isVerified ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                {pickLang('যাচাইকৃত', 'Verified')}
                              </span>
                            ) : isUploaded ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300 flex items-center gap-1">
                                <Check className="w-3 h-3 text-blue-600" />
                                {pickLang('আপলোডকৃত', 'Uploaded')}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                                {pickLang('আপলোড বাকি', 'Missing')}
                              </span>
                            )}
                          </div>

                          <div
                            onClick={() => {
                              if (isUploaded) {
                                setLightboxData({
                                  title: card.title,
                                  url: doc.fileData,
                                  mimeType: doc.mimeType || 'image/jpeg',
                                  downloadName: doc.fileName || `${card.type}_${student.admissionNo}.jpg`,
                                });
                              }
                            }}
                            className={`h-28 rounded-lg overflow-hidden border border-slate-200 flex items-center justify-center relative group ${
                              isUploaded ? 'bg-slate-100 cursor-pointer' : 'bg-slate-50 border-dashed'
                            }`}
                          >
                            {isUploaded ? (
                              doc.mimeType === 'application/pdf' ? (
                                <div className="text-center p-2">
                                  <FileText className="w-8 h-8 text-rose-500 mx-auto" />
                                  <span className="text-[10px] font-bold text-slate-700 mt-1 block">
                                    {pickLang('পিডিএফ নথি', 'PDF Document')}
                                  </span>
                                </div>
                              ) : (
                                <>
                                  <img
                                    src={doc.fileData}
                                    alt={card.title}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                  />
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold gap-1 transition-opacity">
                                    <Eye className="w-4 h-4" /> {pickLang('বড় করে দেখুন', 'Zoom Preview')}
                                  </div>
                                </>
                              )
                            ) : (
                              <div className="text-center p-3 text-slate-400">
                                <card.icon className="w-8 h-8 mx-auto opacity-40 mb-1" />
                                <span className="text-[10px] font-medium block">
                                  {pickLang('নথি সংযুক্ত নেই', 'No Document Attached')}
                                </span>
                              </div>
                            )}
                          </div>

                          {isUploaded && doc.uploadedAt && (
                            <div className="text-[10px] text-slate-500 font-mono">
                              {pickLang('তারিখ:', 'Date:')} {formatDateLoc(doc.uploadedAt.split('T')[0])} •{' '}
                              {pickLang('আকার:', 'Size:')} {formatNumLoc(Math.round(doc.fileSize / 1024))} KB
                              {doc.verifiedBy && (
                                <div className="text-emerald-700 font-semibold mt-0.5">
                                  {pickLang('যাচাইকারী:', 'Verified by:')} {doc.verifiedBy}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="pt-2.5 mt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5 text-xs">
                          {isUploaded ? (
                            <>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightboxData({
                                      title: card.title,
                                      url: doc.fileData,
                                      mimeType: doc.mimeType || 'image/jpeg',
                                      downloadName: doc.fileName || `${card.type}_${student.admissionNo}.jpg`,
                                    })
                                  }
                                  title={pickLang('প্রিভিউ দেখুন', 'View Preview')}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <a
                                  href={doc.fileData}
                                  download={doc.fileName || `${card.type}_${student.admissionNo}.jpg`}
                                  title={pickLang('ডাউনলোড করুন', 'Download')}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                                {canManageDocs && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProfileDoc(card.type)}
                                    title={pickLang('মুছে ফেলুন', 'Delete')}
                                    className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>

                              {(currentRole === 'headteacher' || currentRole === 'admin') && !isVerified && (
                                <button
                                  type="button"
                                  onClick={() => handleVerifyProfileDoc(card.type)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-xs flex items-center gap-1"
                                >
                                  <Check className="w-3 h-3" /> {pickLang('যাচাই করুন', 'Verify')}
                                </button>
                              )}
                            </>
                          ) : (
                            canManageDocs && (
                              <div className="flex items-center gap-1.5 w-full">
                                <label className="flex-1 cursor-pointer py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-center text-[11px] font-bold transition flex items-center justify-center gap-1">
                                  <Upload className="w-3 h-3 text-slate-600" />
                                  <span>{pickLang('ফাইল আপলোড', 'Upload File')}</span>
                                  <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleUploadProfileDoc(card.type, f);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                                <label className="cursor-pointer py-1.5 px-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-center text-[11px] font-bold transition flex items-center justify-center gap-1 shadow-xs">
                                  <Camera className="w-3 h-3" />
                                  <span>{pickLang('ক্যামেরা', 'Camera')}</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleUploadProfileDoc(card.type, f);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* GENERAL CERTIFICATES & AWARDS */}
              <div className="flex items-center justify-between pb-2 border-b flex-wrap gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-800">
                    {pickLang(
                      'অন্যান্য সার্টিফিকেট ও অফিসিয়াল সনদপত্র তালিকা',
                      'Other Certificates & Official Documents'
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {pickLang('প্রশংসাপত্র, ছাড়পত্র ও পুরস্কার সনদ', 'Testimonials, Transfer Certificates & Awards')}
                  </p>
                </div>
                {canManageDocs && (
                  <button
                    onClick={() => {
                      setCertTitle('');
                      setCertType('character_certificate');
                      setCertFile(null);
                      setCertFilePreview(null);
                      setIsUploadCertModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4 text-amber-300" />
                    <span>{pickLang('নতুন সনদ আপলোড করুন', 'Upload New Certificate')}</span>
                  </button>
                )}
              </div>

              {isLoadingDocs ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-700" />
                  {pickLang('সনদপত্র লোড হচ্ছে...', 'Loading certificates...')}
                </div>
              ) : certificates.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs border-2 border-dashed rounded-xl bg-slate-50">
                  {pickLang(
                    'এখনো কোনো অতিরিক্ত সনদপত্র আপলোড করা হয়নি।',
                    'No additional certificates have been uploaded yet.'
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {certificates.map((cert) => (
                    <div
                      key={cert.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                    >
                      <div className="p-3 space-y-2">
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
                                {pickLang('পিডিএফ নথি', 'PDF Document')}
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
                            <span>{pickLang('বড় করে দেখুন', 'Zoom Preview')}</span>
                          </div>
                        </div>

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
                            <span>{pickLang('আপলোড:', 'Uploaded:')} {formatDateLoc(cert.uploadDate)}</span>
                            <span>{formatNumLoc(Math.round(cert.fileSize / 1024))} KB</span>
                          </div>
                        </div>
                      </div>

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
                          <span>{pickLang('প্রিভিউ', 'Preview')}</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <a
                            href={cert.fileData}
                            download={cert.fileName || 'certificate.jpg'}
                            className="p-1 text-slate-600 hover:text-emerald-800 rounded"
                            title={pickLang('ডাউনলোড', 'Download')}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                          {canManageDocs && (
                            <button
                              onClick={() => handleDeleteCert(cert.id, cert.title)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                              title={pickLang('মুছে ফেলুন', 'Delete')}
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
                      {pickLang('অভিভাবকের জাতীয় পরিচয়পত্র ও আইডি কার্ড', 'Guardian National ID & Identification Cards')}
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {pickLang(
                      'পিতা, মাতা ও বৈধ অভিভাবকের NID, স্মার্ট কার্ড বা পাসপোর্টের উভয় পাশ',
                      'Front and back copies of NID, Smart Card, or Passport for parents and authorized guardians'
                    )}
                  </p>
                </div>

                {canManageDocs && (
                  <button
                    onClick={() => {
                      setGuardianType('father');
                      setGuardianName(student.fatherName || '');
                      setRelationship(pickLang('পিতা', 'Father'));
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
                    <span>{pickLang('আইডি কার্ড যুক্ত করুন', 'Add ID Card')}</span>
                  </button>
                )}
              </div>

              <div className="bg-amber-50 border border-amber-200 p-2.5 rounded-xl text-[11px] text-amber-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-700 flex-shrink-0" />
                <span>
                  <b>{pickLang('সংবেদনশীল নথি সুরক্ষা:', 'Sensitive Document Security:')}</b>{' '}
                  {pickLang(
                    'এই পরিচয়পত্রগুলো সম্পূর্ণ সুরক্ষিত এবং কেবল অনুমোদিত শিক্ষক ও প্রধান শিক্ষকের প্রবেশাধিকার রয়েছে।',
                    'These ID cards are protected and accessible only to authorized teachers and the Headteacher.'
                  )}
                </span>
              </div>

              {isLoadingDocs ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-700" />
                  {pickLang('পরিচয়পত্র লোড হচ্ছে...', 'Loading ID cards...')}
                </div>
              ) : guardianCards.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs border-2 border-dashed rounded-xl bg-slate-50">
                  {pickLang(
                    'এখনো কোনো অভিভাবকের পরিচয়পত্র আপলোড করা হয়নি।',
                    'No guardian ID cards have been uploaded yet.'
                  )}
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
                            {pickLang('কার্ড নম্বর:', 'Card No.:')}{' '}
                            <b className="text-slate-900">{localizeDigits(card.cardNumber || '—', language)}</b> •{' '}
                            {pickLang('ধরন:', 'Type:')} <b>{card.cardType.toUpperCase()}</b>
                          </div>
                        </div>

                        {canManageDocs && (
                          <button
                            onClick={() => handleDeleteGuardianCard(card.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded"
                            title={pickLang('মুছে ফেলুন', 'Delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="border border-slate-200 rounded-xl p-2 bg-slate-50 space-y-1.5">
                          <span className="text-[10px] font-bold text-slate-700 block">
                            {pickLang('সামনের দিক:', 'Front Side:')}
                          </span>
                          <div
                            onClick={() =>
                              setLightboxData({
                                title: `${card.guardianName} - ${pickLang('সামনের অংশ', 'NID Front')}`,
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
                              <span>{pickLang('জুম ও প্রিভিউ', 'Zoom & Preview')}</span>
                            </div>
                          </div>
                        </div>

                        <div className="border border-slate-200 rounded-xl p-2 bg-slate-50 space-y-1.5">
                          <span className="text-[10px] font-bold text-slate-700 block">
                            {pickLang('পেছনের দিক:', 'Back Side:')}
                          </span>
                          {card.backImage ? (
                            <div
                              onClick={() =>
                                setLightboxData({
                                  title: `${card.guardianName} - ${pickLang('পেছনের অংশ', 'NID Back')}`,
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
                                <span>{pickLang('জুম ও প্রিভিউ', 'Zoom & Preview')}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="h-40 bg-white rounded-lg border flex items-center justify-center text-slate-400 text-xs">
                              {pickLang('পেছনের অংশ প্রযোজ্য নয়', 'Back Side Not Applicable')}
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

          {/* TAB 5: OFFICIAL ATTENDANCE QR CODE */}
          {activeTab === 'attendance_qr' && (
            <div className="space-y-5 text-xs">
              <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 rounded-2xl shadow-sm border border-indigo-700/50 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded-xl">
                    <QrCode className="w-8 h-8" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] bg-emerald-500 text-slate-950 px-2 py-0.5 rounded font-bold uppercase">
                        {pickLang('সক্রিয় কিউআর আইডি', 'Active QR ID')}
                      </span>
                      <span className="text-xs text-indigo-300 font-mono">
                        {pickLang('যাচাইকরণ:', 'Verification:')} HMAC-SHA256
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white mt-0.5">
                      {pickLang(student.nameBangla, student.nameEnglish)} —{' '}
                      {pickLang('অফিসিয়াল ডিজিটাল হাজিরা কিউআর', 'Official Digital Attendance QR')}
                    </h3>
                    <p className="text-xs text-indigo-200 mt-0.5">
                      {pickLang('শ্রেণি:', 'Class:')} {classNameLabel} • {pickLang('শাখা:', 'Section:')} {sectionLabel} •{' '}
                      {pickLang('রোল:', 'Roll:')} {formatNumLoc(student.rollNo)} • {pickLang('আইডি:', 'ID:')} {student.id}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (!studentQRData) return;
                      QRAttendanceService.printQRCodeCard({
                        personName: pickLang(student.nameBangla, student.nameEnglish),
                        roleTitle: pickLang('শিক্ষার্থী', 'Student'),
                        idNumber: `${pickLang('শ্রেণি:', 'Class:')} ${classNameLabel} • ${pickLang('রোল:', 'Roll:')} ${formatNumLoc(student.rollNo)}`,
                        qrDataUrl: studentQRData.dataUrl,
                        photoUrl: photoUrl || student.photoUrl,
                        schoolName: pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish),
                        language,
                        headteacherSignatureUrl: schoolInfo.headteacherSignatureUrl,
                        headteacherName: pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish),
                      });
                    }}
                    disabled={!studentQRData}
                    className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold border border-slate-600 flex items-center gap-1.5 transition"
                  >
                    <Printer className="w-4 h-4" />
                    <span>{pickLang('প্রিন্ট কার্ড', 'Print Card')}</span>
                  </button>

                  <button
                    onClick={() => {
                      if (!studentQRData) return;
                      const sName = (student.nameEnglish || student.nameBangla || 'Student').replace(/\s+/g, '_');
                      const fileName = `Student_QR_${student.classId}_Roll_${student.rollNo}_${sName}.png`;
                      QRAttendanceService.downloadQRCodeImage(studentQRData.dataUrl, fileName);
                    }}
                    disabled={!studentQRData}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow flex items-center gap-1.5 transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>{pickLang('ছবি ডাউনলোড', 'Download PNG')}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center bg-slate-50 p-6 rounded-2xl border border-slate-200">
                <div className="md:col-span-5 flex flex-col items-center">
                  <div className="bg-white p-4 rounded-2xl shadow-md border-2 border-slate-300 flex flex-col items-center">
                    {isLoadingQR ? (
                      <div className="w-56 h-56 flex items-center justify-center">
                        <RefreshCw className="w-8 h-8 animate-spin text-indigo-600" />
                      </div>
                    ) : studentQRData ? (
                      <img
                        src={studentQRData.dataUrl}
                        alt="Student QR Code"
                        className="w-56 h-56 object-contain"
                      />
                    ) : (
                      <div className="w-56 h-56 flex items-center justify-center text-slate-400">
                        {pickLang('কিউআর পাওয়া যায়নি', 'QR Code Not Found')}
                      </div>
                    )}
                    <span className="text-[10px] text-slate-500 font-mono font-bold mt-2">
                      CCS-ATT:student:{student.id}
                    </span>
                  </div>
                </div>

                <div className="md:col-span-7 space-y-3">
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-slate-900">
                      {pickLang('স্বয়ংক্রিয় উপস্থিতির নির্দেশিকা', 'Automated Attendance Guidelines')}
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {pickLang(
                        'বিদ্যালয়ে প্রবেশের সময় এই কিউআর কোডটি প্রতিষ্ঠানের ডিজিটাল উপস্থিতি স্ক্যানারে প্রদর্শন করতে হবে। কোডটি স্ক্যান হওয়ামাত্র স্বয়ংক্রিয়ভাবে সার্ভারে হাজিরা সংরক্ষিত হবে।',
                        'Present this QR code at the school attendance scanner upon arrival. Attendance is recorded automatically on the server as soon as it is scanned.'
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-3 bg-white rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">
                        {pickLang('বর্তমান স্ট্যাটাস', 'Current Status')}
                      </span>
                      {studentQRData ? (
                        <span className="text-emerald-700 font-bold flex items-center gap-1 mt-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {pickLang('সক্রিয় ও বৈধ', 'Active & Valid')}
                        </span>
                      ) : (
                        <span className="text-amber-700 font-bold flex items-center gap-1 mt-0.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {pickLang('অনুপলব্ধ', 'Unavailable')}
                        </span>
                      )}
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">
                        {pickLang('টোকেন সংস্করণ', 'Token Version')}
                      </span>
                      <span className="text-slate-800 font-mono font-bold block mt-0.5">
                        v{formatNumLoc(studentQRData?.tokenData?.version || 1)} (
                        {studentQRData?.tokenData?.token ? `${studentQRData.tokenData.token.slice(0, 10)}...` : '---'})
                      </span>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      onClick={() => {
                        setPendingConfirm({
                          title: pickLang('নতুন কিউআর কোড তৈরি করুন', 'Regenerate QR Code'),
                          message: pickLang(
                            'আপনি কি এই শিক্ষার্থীর পূর্ববর্তী কিউআর কোডটি বাতিল করে নতুন কোড তৈরি করতে চান? পূর্বের মুদ্রিত কার্ডটি আর কাজ করবে না।',
                            'Are you sure you want to revoke the current QR code and generate a new one? The previously printed card will stop working.'
                          ),
                          confirmLabel: pickLang('নতুন কোড তৈরি করুন', 'Regenerate QR'),
                          onConfirm: async () => {
                            setIsRegeneratingQR(true);
                            try {
                              const updated: any = await regenerateUserQR(student.id, 'student');
                              const updatedQrString =
                                typeof updated?.qrString === 'string' && updated.qrString.trim()
                                  ? updated.qrString.trim()
                                  : typeof updated?.qrData?.qrString === 'string' && updated.qrData.qrString.trim()
                                  ? updated.qrData.qrString.trim()
                                  : '';

                              if (!updated || updated.success === false || !updatedQrString) {
                                throw new Error(
                                  updated?.error ||
                                    pickLang('নতুন কিউআর কোড তৈরি করা যায়নি।', 'Could not generate new QR code.')
                                );
                              }

                              const dataUrl = await QRAttendanceService.generateQRCodeDataUrl(updatedQrString, {
                                width: 300,
                                margin: 1,
                              });
                              setStudentQRData({ tokenData: updated, dataUrl });
                              setActionFeedback({
                                text: pickLang(
                                  'নতুন কিউআর কোড তৈরি করা হয়েছে এবং পূর্বের কিউআর কোড বাতিল করা হয়েছে!',
                                  'New QR code generated and the previous QR code has been revoked!'
                                ),
                                isError: false,
                              });
                            } catch (err: any) {
                              setActionFeedback({
                                text: pickLang(`ব্যর্থ হয়েছে: ${err.message}`, `Failed: ${err.message}`),
                                isError: true,
                              });
                            } finally {
                              setIsRegeneratingQR(false);
                            }
                          },
                        });
                      }}
                      disabled={isRegeneratingQR}
                      className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRegeneratingQR ? 'animate-spin' : ''}`} />
                      <span>{pickLang('নতুন কিউআর কোড পুনর্নির্মাণ করুন', 'Regenerate New QR Code')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="flex justify-between items-center mt-4 pt-3 border-t border-slate-200">
          <div className="text-[11px] text-slate-400">
            {pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish)} • {pickLang('প্রোফাইল আইডি:', 'Profile ID:')} {student.id}
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition-colors"
          >
            {pickLang('বন্ধ করুন', 'Close')}
          </button>
        </div>
      </div>

      {/* INLINE CONFIRMATION DIALOG (replaces window.confirm) */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <span>{pendingConfirm.title}</span>
            </h3>
            <p className="text-slate-600 leading-relaxed">{pendingConfirm.message}</p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-700 hover:bg-slate-50"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = pendingConfirm.onConfirm;
                  setPendingConfirm(null);
                  await action();
                }}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-bold shadow"
              >
                {pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UPLOAD CERTIFICATE MODAL */}
      {isUploadCertModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b">
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang('নতুন সনদপত্র আপলোড করুন', 'Upload New Certificate')}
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
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('সনদের শিরোনাম', 'Certificate Title')} *
                </label>
                <input
                  type="text"
                  required
                  value={certTitle}
                  onChange={(e) => setCertTitle(e.target.value)}
                  placeholder={pickLang('যেমন: ডিজিটাল জন্ম নিবন্ধন সনদপত্র', 'e.g. Digital Birth Certificate')}
                  className="w-full py-2 px-3 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('সনদের ধরন', 'Certificate Type')} *
                  </label>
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
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('ইস্যুর তারিখ', 'Issue Date')}
                  </label>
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
                  {pickLang('সনদের ফাইল নির্বাচন করুন — JPG, PNG, WebP, PDF', 'Select File — JPG, PNG, WebP, PDF')} *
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
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('সংক্ষিপ্ত বিবরণ ও মন্তব্য', 'Notes & Description')}
                </label>
                <textarea
                  rows={2}
                  value={certNotes}
                  onChange={(e) => setCertNotes(e.target.value)}
                  placeholder={pickLang('সনদ সংক্রান্ত কোনো বিশেষ বিবরণ বা নোট...', 'Optional notes about this certificate...')}
                  className="w-full py-2 px-3 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setIsUploadCertModalOpen(false)}
                  className="px-4 py-2 border rounded-xl font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {pickLang('বাতিল', 'Cancel')}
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
                  <span>{pickLang('সংরক্ষণ করুন', 'Save')}</span>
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
                {pickLang('অভিভাবকের পরিচয়পত্র আপলোড', 'Upload Guardian ID Card')}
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
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('অভিভাবকের ধরন', 'Guardian Type')} *
                  </label>
                  <select
                    value={guardianType}
                    onChange={(e) => {
                      const val = e.target.value as GuardianType;
                      setGuardianType(val);
                      if (val === 'father') {
                        setGuardianName(student.fatherName);
                        setRelationship(pickLang('পিতা', 'Father'));
                      } else if (val === 'mother') {
                        setGuardianName(student.motherName);
                        setRelationship(pickLang('মাতা', 'Mother'));
                      } else {
                        setGuardianName(student.guardianName || '');
                        setRelationship(pickLang('অভিভাবক', 'Guardian'));
                      }
                    }}
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl font-bold"
                  >
                    <option value="father">{pickLang('পিতা', 'Father')}</option>
                    <option value="mother">{pickLang('মাতা', 'Mother')}</option>
                    <option value="guardian">{pickLang('অন্যান্য অভিভাবক', 'Other Guardian')}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('সম্পর্ক', 'Relationship')} *
                  </label>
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
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('অভিভাবকের পূর্ণ নাম', 'Guardian Full Name')} *
                </label>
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
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('কার্ডের ধরন', 'Card Type')} *
                  </label>
                  <select
                    value={cardDocType}
                    onChange={(e) => setCardDocType(e.target.value as CardDocType)}
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl"
                  >
                    <option value="smart_card">{pickLang('স্মার্ট এনআইডি', 'Smart NID Card')}</option>
                    <option value="nid">{pickLang('সাধারণ এনআইডি', 'Standard NID')}</option>
                    <option value="passport">{pickLang('পাসপোর্ট', 'Passport')}</option>
                    <option value="birth_registration">{pickLang('জন্ম নিবন্ধন', 'Birth Registration')}</option>
                    <option value="other">{pickLang('অন্যান্য', 'Other')}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {pickLang('কার্ড / এনআইডি নম্বর', 'Card / NID Number')}
                  </label>
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="5928371948"
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('কার্ডের সামনের অংশের ছবি', 'Front Side Image')} *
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

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('কার্ডের পেছনের অংশের ছবি — ঐচ্ছিক', 'Back Side Image — Optional')}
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
                  {pickLang('বাতিল', 'Cancel')}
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
                  <span>{pickLang('সংরক্ষণ করুন', 'Save')}</span>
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
            <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white text-xs">
              <span className="font-bold truncate max-w-sm">{lightboxData.title}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.2))}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200"
                  title={pickLang('জুম আউট', 'Zoom Out')}
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="font-mono text-slate-400 text-[11px] w-12 text-center">
                  {formatNumLoc(Math.round(zoomLevel * 100))}%
                </span>
                <button
                  onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.2))}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200"
                  title={pickLang('জুম ইন', 'Zoom In')}
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <a
                  href={lightboxData.url}
                  download={lightboxData.downloadName}
                  className="p-1.5 bg-emerald-800 hover:bg-emerald-700 rounded-lg text-white font-bold flex items-center gap-1 text-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>{pickLang('ডাউনলোড', 'Download')}</span>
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

      {/* Profile Photo Editor Modal */}
      {isPhotoEditorOpen && (
        <ProfilePhotoEditorModal
          isOpen={isPhotoEditorOpen}
          onClose={() => setIsPhotoEditorOpen(false)}
          targetType="student"
          targetId={student.id}
          targetName={pickLang(student.nameBangla, student.nameEnglish)}
          subtitle={`${pickLang('শ্রেণি:', 'Class:')} ${classNameLabel} • ${pickLang('রোল:', 'Roll:')} ${formatNumLoc(student.rollNo)} • ${pickLang('আইডি:', 'ID:')} ${student.admissionNo || student.id}`}
          currentPhotoUrl={photoUrl}
          onSave={handleSavePhotoFromEditor}
          onDelete={handleDeletePhotoFromEditor}
        />
      )}
    </div>
  );
};
