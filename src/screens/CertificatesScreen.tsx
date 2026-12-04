import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useSchool } from '../context/SchoolContext';
import { OfficialCertificate, OfficialCertificateType, Student } from '../types';
import { exportElementToPdf } from '../utils/pdfExport';
import { OfficialLogo } from '../components/OfficialLogo';
import { LanguageCode, getClassNameLocalized, getSectionNameLocalized, localizeServerMessage } from '../data/translations';
import { localizeDigits } from '../utils/dateUtils';
import {
  localizeLocationTerm,
  localizeAddressFull,
  localizeExamNameText,
  localizeExamResultText,
  transliterateBanglaToLatin,
  containsBanglaScript,
} from '../utils/localizationHelpers';
import {
  buildStandardCertificateBody,
  normalizeCertificateFirstPerson,
  resolveCertificateGender,
  NormalizedCertificateGender,
} from '../utils/certificateGrammar';
export { buildStandardCertificateBody, resolveCertificateGender };
import {
  FileText,
  CheckCircle,
  Clock,
  Printer,
  Download,
  Plus,
  Search,
  Check,
  RefreshCw,
  Sparkles,
  Trash2,
  Edit3,
  Eye,
  RotateCcw,
  CheckCircle2,
  MapPin,
  GraduationCap,
  Award,
  Maximize2,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
  X,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { HeadteacherSignatureBlock } from '../components/common/HeadteacherSignatureBlock';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

// Format Dhaka timezone date: DD/MM/YYYY
export const getDhakaFormattedDate = (date: Date = new Date(), language: LanguageCode = 'bn'): string => {
  let formatted = '';
  try {
    formatted = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  } catch {
    const d = date;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    formatted = `${day}/${month}/${year}`;
  }
  return localizeDigits(formatted, language);
};

// Map class id to localized class name
export const getBanglaClassName = (classId: string, language: LanguageCode = 'bn'): string => {
  return getClassNameLocalized(classId, language);
};

// Map certificate type to localized title banner
export const getCertificateTypeTitle = (
  type: OfficialCertificateType,
  language: LanguageCode = 'bn'
): string => {
  if (language === 'en') {
    switch (type) {
      case 'study_certificate':
        return 'Studentship Certificate';
      case 'general_testimonial':
        return 'Testimonial';
      case 'character_certificate':
        return 'Character Certificate';
      case 'transfer_certificate':
        return 'Transfer Certificate';
      case 'class_five_six_transfer':
        return 'Class 5 Completion & Higher Study Testimonial';
      default:
        return 'Studentship Certificate';
    }
  }
  switch (type) {
    case 'study_certificate':
      return 'প্রত্যয়ন পত্র';
    case 'general_testimonial':
      return 'প্রশংসাপত্র';
    case 'character_certificate':
      return 'চারিত্রিক সনদপত্র';
    case 'transfer_certificate':
      return 'ছাড়পত্র';
    case 'class_five_six_transfer':
      return 'পঞ্চম শ্রেণি সমাপনী ও উচ্চতর শ্রেণিতে ভর্তির প্রশংসাপত্র';
    default:
      return 'প্রত্যয়ন পত্র';
  }
};

// Robust helper to extract full father name without single-letter initials
export const getStudentFullFatherName = (
  student?: Student | null,
  language: LanguageCode = 'bn'
): string => {
  if (!student) return '';
  const fb = student.fatherNameBangla?.trim();
  const fe = student.fatherNameEnglish?.trim();
  const f = student.fatherName?.trim();
  if (language === 'en') {
    if (fe && fe.length > 2 && !/^[A-Za-z]$/.test(fe)) return fe;
    if (f && f.length > 2 && !/^[A-Za-z]$/.test(f)) return f;
    if (fb && fb.length > 2 && !/^[A-Za-z]$/.test(fb)) return fb;
    return fe || f || fb || '';
  }
  if (fb && fb.length > 2 && !/^[A-Za-z]$/.test(fb)) return fb;
  if (f && f.length > 2 && !/^[A-Za-z]$/.test(f)) return f;
  if (fe && fe.length > 2 && !/^[A-Za-z]$/.test(fe)) return fe;
  return fb || f || fe || '';
};

// Robust helper to extract full mother name without single-letter initials
export const getStudentFullMotherName = (
  student?: Student | null,
  language: LanguageCode = 'bn'
): string => {
  if (!student) return '';
  const mb = student.motherNameBangla?.trim();
  const me = student.motherNameEnglish?.trim();
  const m = student.motherName?.trim();
  if (language === 'en') {
    if (me && me.length > 2 && !/^[A-Za-z]$/.test(me)) return me;
    if (m && m.length > 2 && !/^[A-Za-z]$/.test(m)) return m;
    if (mb && mb.length > 2 && !/^[A-Za-z]$/.test(mb)) return mb;
    return me || m || mb || '';
  }
  if (mb && mb.length > 2 && !/^[A-Za-z]$/.test(mb)) return mb;
  if (m && m.length > 2 && !/^[A-Za-z]$/.test(m)) return m;
  if (me && me.length > 2 && !/^[A-Za-z]$/.test(me)) return me;
  return mb || m || me || '';
};

// Intelligently parse raw address into village, post office, upazila, district
export const parseAddressParts = (addressStr?: string, language: LanguageCode = 'bn') => {
  const defaultAddress =
    language === 'en'
      ? {
          village: 'Council Bazar',
          postOffice: 'Ranishankail',
          upazila: 'Ranishankail',
          district: 'Thakurgaon',
        }
      : {
          village: 'কাউন্সিল বাজার',
          postOffice: 'রাণীশংকৈল',
          upazila: 'রাণীশংকৈল',
          district: 'ঠাকুরগাঁও',
        };
  if (!addressStr || typeof addressStr !== 'string') return defaultAddress;

  const cleaned = addressStr
    .replace(/গ্রাম\s*:\s*/g, '')
    .replace(/ডাকঘর\s*:\s*/g, '')
    .replace(/উপজেলা\s*:\s*/g, '')
    .replace(/জেলা\s*:\s*/g, '')
    .replace(/Village\s*:\s*/gi, '')
    .replace(/Post\s*Office\s*:\s*/gi, '')
    .replace(/Upazila\s*:\s*/gi, '')
    .replace(/District\s*:\s*/gi, '');

  const parts = cleaned
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length >= 4) {
    return {
      village: parts[0] || defaultAddress.village,
      postOffice: parts[1] || defaultAddress.postOffice,
      upazila: parts[2] || defaultAddress.upazila,
      district: parts[3] || defaultAddress.district,
    };
  } else if (parts.length === 3) {
    return {
      village: parts[0] || defaultAddress.village,
      postOffice: parts[1] || defaultAddress.postOffice,
      upazila: parts[1] || defaultAddress.upazila,
      district: parts[2] || defaultAddress.district,
    };
  } else if (parts.length === 2) {
    return {
      village: parts[0] || defaultAddress.village,
      postOffice: parts[1] || defaultAddress.postOffice,
      upazila: parts[1] || defaultAddress.upazila,
      district: defaultAddress.district,
    };
  } else if (parts.length === 1 && parts[0]) {
    return {
      village: parts[0],
      postOffice: defaultAddress.postOffice,
      upazila: defaultAddress.upazila,
      district: defaultAddress.district,
    };
  }

  return defaultAddress;
};

interface CertificatesScreenProps {
  onBack?: () => void;
}

export const CertificatesScreen: React.FC<CertificatesScreenProps> = ({ onBack }) => {
  const {
    schoolInfo,
    students,
    certificates,
    results,
    exams,
    saveCertificateDraft,
    approveCertificate,
    deleteCertificate,
    generateClass5CertificatesBatch,
    currentRole,
    classes,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<'new_certificate' | 'all_certificates' | 'class_five_batch'>('new_certificate');
  const [selectedCertificate, setSelectedCertificate] = useState<OfficialCertificate | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'approved'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);
  const [pendingDeleteCert, setPendingDeleteCert] = useState<{ id: string; serialNo: string } | null>(null);

  // Preview Scale Control
  const [previewScale, setPreviewScale] = useState<number>(0.65);
  const [autoFitPreview, setAutoFitPreview] = useState<boolean>(true);
  const previewWrapperRef = useRef<HTMLDivElement>(null);

  // Form State for Single Certificate Generator (Default: A4 Landscape)
  const [formClassId, setFormClassId] = useState<string>('class_5');
  const [formStudentId, setFormStudentId] = useState<string>('');
  const [formType, setFormType] = useState<OfficialCertificateType>('study_certificate');
  const [formGender, setFormGender] = useState<NormalizedCertificateGender>('male');
  const [formSerialNo, setFormSerialNo] = useState<string>('');
  const [formIssueDate, setFormIssueDate] = useState<string>(getDhakaFormattedDate(new Date(), language));

  // Student Profile Fields (Auto-populated & Editable)
  const [formStudentNameBangla, setFormStudentNameBangla] = useState('');
  const [formStudentNameEnglish, setFormStudentNameEnglish] = useState('');
  const [formFatherNameBangla, setFormFatherNameBangla] = useState('');
  const [formFatherNameEnglish, setFormFatherNameEnglish] = useState('');
  const [formMotherNameBangla, setFormMotherNameBangla] = useState('');
  const [formMotherNameEnglish, setFormMotherNameEnglish] = useState('');
  const [formVillage, setFormVillage] = useState(pickLang('কাউন্সিল বাজার', 'Council Bazar'));
  const [formPostOffice, setFormPostOffice] = useState(pickLang('রাণীশংকৈল', 'Ranishankail'));
  const [formUpazila, setFormUpazila] = useState(pickLang('রাণীশংকৈল', 'Ranishankail'));
  const [formDistrict, setFormDistrict] = useState(pickLang('ঠাকুরগাঁও', 'Thakurgaon'));
  const [formRollNo, setFormRollNo] = useState<number>(1);
  const [formSection, setFormSection] = useState('A');
  const [formSession, setFormSession] = useState(`${new Date().getFullYear()}`);
  const [formDob, setFormDob] = useState('');
  const [formBirthRegNo, setFormBirthRegNo] = useState('');

  // Exam & Result fields
  const [hasActualExamResult, setHasActualExamResult] = useState<boolean>(false);
  const [formExamName, setFormExamName] = useState('');
  const [formExamResult, setFormExamResult] = useState('');
  const [formConduct, setFormConduct] = useState<'অত্যন্ত উত্তম' | 'উত্তম' | 'সন্তোষজনক'>('অত্যন্ত উত্তম');
  const [formGpa, setFormGpa] = useState<number>(5.0);
  const [formPurpose, setFormPurpose] = useState('');
  const [formRemarks, setFormRemarks] = useState('');

  // Dynamic Body Text & Custom Override
  const [customBodyText, setCustomBodyText] = useState<string>('');
  const [formSuccessMessage, setFormSuccessMessage] = useState<string | null>(null);
  const [formErrorMessage, setFormErrorMessage] = useState<string | null>(null);

  const headteacherDisplayName = pickLang(
    schoolInfo.headteacherNameBangla || 'মোঃ সোহেল রানা',
    schoolInfo.headteacherNameEnglish || 'Md. Sohel Rana'
  );
  const schoolDisplayName = pickLang(
    schoolInfo.nameBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ',
    schoolInfo.nameEnglish || 'Council Collegiate School and College'
  );

  // Generate next sequential serial number
  const generateNextSerial = () => {
    const year = new Date().getFullYear();
    const count = certificates.length + 1;
    return `CCS-CERT-${year}-${count.toString().padStart(3, '0')}`;
  };

  // Initialize serial number on mount
  useEffect(() => {
    if (!formSerialNo) {
      setFormSerialNo(generateNextSerial());
    }
  }, [certificates.length]);

  // Keep default issueDate, address fields, and exam info synced when language toggles
  useEffect(() => {
    setFormIssueDate(getDhakaFormattedDate(new Date(), language));
    setFormVillage((prev) => localizeLocationTerm(prev, language) || (language === 'bn' ? 'কাউন্সিল বাজার' : 'Council Bazar'));
    setFormPostOffice((prev) => localizeLocationTerm(prev, language) || (language === 'bn' ? 'রাণীশংকৈল' : 'Ranishankail'));
    setFormUpazila((prev) => localizeLocationTerm(prev, language) || (language === 'bn' ? 'রাণীশংকৈল' : 'Ranishankail'));
    setFormDistrict((prev) => localizeLocationTerm(prev, language) || (language === 'bn' ? 'ঠাকুরগাঁও' : 'Thakurgaon'));
    setFormExamName((prev) => (prev ? localizeExamNameText(prev, language) : prev));
    setFormExamResult((prev) => (prev ? localizeExamResultText(prev, language) : prev));
    setCustomBodyText('');
  }, [language]);

  // Adjust preview scaling to fit container smoothly
  useEffect(() => {
    if (!autoFitPreview || !previewWrapperRef.current) return;
    const updateScale = () => {
      if (previewWrapperRef.current) {
        const availableWidth = previewWrapperRef.current.clientWidth - 32;
        const baseWidth = 1123;
        const computedScale = Math.min(1, Math.max(0.45, availableWidth / baseWidth));
        setPreviewScale(computedScale);
      }
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [autoFitPreview, activeTab]);

  // Students in selected class
  const classStudents = useMemo(() => {
    if (!formClassId) return students;
    return students.filter((s) => s.classId === formClassId);
  }, [students, formClassId]);

  // Handle student selection & auto-fill with database field mapping
  const handleSelectStudent = (studentId: string) => {
    setFormStudentId(studentId);
    if (!studentId) return;

    const std = students.find((s) => s.id === studentId);
    if (!std) return;

    const fullFatherBn = getStudentFullFatherName(std, 'bn');
    const fullFatherEn = getStudentFullFatherName(std, 'en');
    const fullMotherBn = getStudentFullMotherName(std, 'bn');
    const fullMotherEn = getStudentFullMotherName(std, 'en');

    setFormStudentNameBangla(std.nameBangla?.trim() || '');
    setFormStudentNameEnglish(std.nameEnglish?.trim() || '');
    setFormGender(resolveCertificateGender(std.gender, std));
    setFormFatherNameBangla(fullFatherBn);
    setFormFatherNameEnglish(fullFatherEn || std.fatherNameEnglish?.trim() || '');
    setFormMotherNameBangla(fullMotherBn);
    setFormMotherNameEnglish(fullMotherEn || std.motherNameEnglish?.trim() || '');
    setFormRollNo(std.rollNo || 1);
    setFormSection(std.section || 'A');
    setFormSession(std.session || `${new Date().getFullYear()}`);
    setFormDob(std.dob || '');
    setFormBirthRegNo(std.birthRegNo || '');

    const parsedAddr = parseAddressParts(std.presentAddress || std.permanentAddress, language);
    setFormVillage(localizeLocationTerm(parsedAddr.village, language) || (language === 'bn' ? 'কাউন্সিল বাজার' : 'Council Bazar'));
    setFormPostOffice(localizeLocationTerm(parsedAddr.postOffice, language) || (language === 'bn' ? 'রাণীশংকৈল' : 'Ranishankail'));
    setFormUpazila(localizeLocationTerm(parsedAddr.upazila, language) || (language === 'bn' ? 'রাণীশংকৈল' : 'Ranishankail'));
    setFormDistrict(localizeLocationTerm(parsedAddr.district, language) || (language === 'bn' ? 'ঠাকুরগাঁও' : 'Thakurgaon'));

    // Retrieve actual exam result from database if available
    const studentPassedResults = results.filter((r) => r.studentId === std.id && r.passStatus);
    if (studentPassedResults.length > 0) {
      const latest = studentPassedResults[studentPassedResults.length - 1];
      const examObj = exams.find((e) => e.id === latest.examId);
      const examNameStr = pickLang(
        examObj?.nameBangla || examObj?.nameEnglish || 'বার্ষিক মূল্যায়ন',
        examObj?.nameEnglish || examObj?.nameBangla || 'Annual Assessment'
      );
      const resultStr = latest.gpa
        ? language === 'bn'
          ? `জিপিএ-${localizeDigits(latest.gpa.toFixed(2), 'bn')}${latest.grade ? ` (${latest.grade})` : ''}`
          : `GPA-${latest.gpa.toFixed(2)}${latest.grade ? ` (${latest.grade})` : ''}`
        : pickLang('উত্তীর্ণ', 'Passed');
      setFormExamName(examNameStr);
      setFormExamResult(resultStr);
      setHasActualExamResult(true);
      setFormGpa(latest.gpa || 5.0);
    } else {
      setFormExamName('');
      setFormExamResult('');
      setHasActualExamResult(false);
    }

    setCustomBodyText('');
  };

  // If class changes, auto-select first student if none selected
  useEffect(() => {
    if (classStudents.length > 0 && (!formStudentId || !classStudents.some((s) => s.id === formStudentId))) {
      handleSelectStudent(classStudents[0].id);
    }
  }, [formClassId]);

  const activeStudentNameRaw = pickLang(
    formStudentNameBangla || formStudentNameEnglish,
    formStudentNameEnglish || formStudentNameBangla
  );
  const activeStudentName =
    language === 'en' && containsBanglaScript(activeStudentNameRaw)
      ? transliterateBanglaToLatin(activeStudentNameRaw)
      : activeStudentNameRaw;

  const activeFatherNameRaw = pickLang(
    formFatherNameBangla || formFatherNameEnglish,
    formFatherNameEnglish || formFatherNameBangla
  );
  const activeFatherName =
    language === 'en' && containsBanglaScript(activeFatherNameRaw)
      ? transliterateBanglaToLatin(activeFatherNameRaw)
      : activeFatherNameRaw;

  const activeMotherNameRaw = pickLang(
    formMotherNameBangla || formMotherNameEnglish,
    formMotherNameEnglish || formMotherNameBangla
  );
  const activeMotherName =
    language === 'en' && containsBanglaScript(activeMotherNameRaw)
      ? transliterateBanglaToLatin(activeMotherNameRaw)
      : activeMotherNameRaw;

  // Validation: Check for missing information or single-letter initials
  const missingDataErrors = useMemo(() => {
    const list: string[] = [];
    if (!activeStudentName || activeStudentName.trim().length <= 2) {
      list.push(pickLang('শিক্ষার্থীর পূর্ণ নাম', "Student's full name"));
    }
    if (!activeFatherName || activeFatherName.trim().length <= 2 || /^[A-Za-z]$/.test(activeFatherName.trim())) {
      list.push(
        pickLang(
          'পিতার পূর্ণ নাম (একক আদ্যক্ষর গ্রহণযোগ্য নয়)',
          "Father's full name (single initial is not allowed)"
        )
      );
    }
    if (!activeMotherName || activeMotherName.trim().length <= 2 || /^[A-Za-z]$/.test(activeMotherName.trim())) {
      list.push(
        pickLang(
          'মাতার পূর্ণ নাম (একক আদ্যক্ষর গ্রহণযোগ্য নয়)',
          "Mother's full name (single initial is not allowed)"
        )
      );
    }
    if (!formVillage || !formVillage.trim()) list.push(pickLang('গ্রাম', 'Village'));
    if (!formPostOffice || !formPostOffice.trim()) list.push(pickLang('ডাকঘর', 'Post Office'));
    if (!formUpazila || !formUpazila.trim()) list.push(pickLang('উপজেলা', 'Upazila'));
    if (!formDistrict || !formDistrict.trim()) list.push(pickLang('জেলা', 'District'));
    return list;
  }, [activeStudentName, activeFatherName, activeMotherName, formVillage, formPostOffice, formUpazila, formDistrict, language]);

  // Computed standard body text in active language
  const currentStandardBody = useMemo(() => {
    return buildStandardCertificateBody({
      name: activeStudentName || pickLang('শিক্ষার্থীর পূর্ণ নাম', "Student's Full Name"),
      father: activeFatherName || pickLang('পিতার পূর্ণ নাম', "Father's Full Name"),
      mother: activeMotherName || pickLang('মাতার পূর্ণ নাম', "Mother's Full Name"),
      village: localizeLocationTerm(formVillage, language) || pickLang('কাউন্সিল বাজার', 'Council Bazar'),
      postOffice: localizeLocationTerm(formPostOffice, language) || pickLang('রাণীশংকৈল', 'Ranishankail'),
      upazila: localizeLocationTerm(formUpazila, language) || pickLang('রাণীশংকৈল', 'Ranishankail'),
      district: localizeLocationTerm(formDistrict, language) || pickLang('ঠাকুরগাঁও', 'Thakurgaon'),
      className: getClassNameLocalized(formClassId, language),
      schoolName: schoolDisplayName,
      examName: localizeExamNameText(formExamName, language),
      examResult: localizeExamResultText(formExamResult, language),
      hasConfirmedExamResult: hasActualExamResult,
      type: formType,
      dob: formDob,
      birthRegNo: formBirthRegNo,
      rollNo: formRollNo,
      section: formSection,
      session: formSession,
      gender: formGender,
      language,
    });
  }, [
    activeStudentName,
    activeFatherName,
    activeMotherName,
    formVillage,
    formPostOffice,
    formUpazila,
    formDistrict,
    formClassId,
    schoolDisplayName,
    formExamName,
    formExamResult,
    hasActualExamResult,
    formType,
    formDob,
    formBirthRegNo,
    formRollNo,
    formSection,
    formSession,
    formGender,
    language,
  ]);

  // Active body text in preview (custom if modified, otherwise standard)
  const activeBodyText = customBodyText.trim()
    ? normalizeCertificateFirstPerson(customBodyText)
    : currentStandardBody;

  const handleResetBodyText = () => {
    setCustomBodyText('');
  };

  // Save Certificate (Draft or Approved)
  const handleSaveCertificate = async (statusToSet: 'draft' | 'approved') => {
    if (!formStudentId) {
      setFormErrorMessage(pickLang('অনুগ্রহ করে একজন শিক্ষার্থী নির্বাচন করুন।', 'Please select a student first.'));
      setTimeout(() => setFormErrorMessage(null), 3000);
      return;
    }

    if (missingDataErrors.length > 0) {
      setFormErrorMessage(
        pickLang(
          `অনুমোদন ও ইস্যু করার পূর্বে আবশ্যক তথ্য পূরণ করুন: ${missingDataErrors.join(', ')}। পিতা ও মাতার সংক্ষিপ্ত আদ্যক্ষর গ্রহণযোগ্য নয়।`,
          `Please complete all required information before issuing: ${missingDataErrors.join(', ')}. Single-letter initials for parents are not accepted.`
        )
      );
      setTimeout(() => setFormErrorMessage(null), 6000);
      return;
    }

    const payload: Partial<OfficialCertificate> = {
      serialNo: formSerialNo.trim() || generateNextSerial(),
      type: formType,
      studentId: formStudentId,
      gender: formGender,
      studentNameBangla: formStudentNameBangla.trim() || formStudentNameEnglish.trim(),
      studentNameEnglish: formStudentNameEnglish.trim() || formStudentNameBangla.trim(),
      fatherNameBangla: formFatherNameBangla.trim() || formFatherNameEnglish.trim(),
      fatherNameEnglish: formFatherNameEnglish.trim() || formFatherNameBangla.trim(),
      motherNameBangla: formMotherNameBangla.trim() || formMotherNameEnglish.trim(),
      motherNameEnglish: formMotherNameEnglish.trim() || formMotherNameBangla.trim(),
      village: formVillage.trim(),
      postOffice: formPostOffice.trim(),
      upazila: formUpazila.trim(),
      district: formDistrict.trim(),
      dob: formDob,
      birthRegNo: formBirthRegNo,
      rollNo: formRollNo,
      classId: formClassId,
      classNameBangla: getClassNameLocalized(formClassId, 'bn'),
      section: formSection,
      session: formSession,
      examName: hasActualExamResult ? formExamName : undefined,
      examResult: hasActualExamResult ? formExamResult : undefined,
      customBodyText: customBodyText.trim() ? customBodyText.trim() : undefined,
      passingYear: formSession,
      gpa: formGpa,
      conduct: formConduct,
      issueDate: formIssueDate.trim() || getDhakaFormattedDate(new Date(), language),
      headteacherName: headteacherDisplayName,
      headteacherDesignation: pickLang('প্রধান শিক্ষক', 'Headteacher'),
      purpose: formPurpose || getCertificateTypeTitle(formType, language),
      remarks: formRemarks,
      status: statusToSet,
      ...(statusToSet === 'approved'
        ? {
            approvedBy: headteacherDisplayName,
            approvedAt: new Date().toISOString(),
          }
        : {}),
    };

    const res = await saveCertificateDraft(payload);
    if (res.success && res.certificate) {
      setFormSuccessMessage(
        statusToSet === 'approved'
          ? pickLang(
              `প্রত্যয়নপত্র অনুমোদিত ও ইস্যু করা হয়েছে (স্মারক নং: ${res.certificate.serialNo})`,
              `Certificate approved and issued (Ref. No: ${res.certificate.serialNo})`
            )
          : pickLang(
              `প্রত্যয়নপত্রের খসড়া সংরক্ষিত হয়েছে (স্মারক নং: ${res.certificate.serialNo})`,
              `Certificate draft saved (Ref. No: ${res.certificate.serialNo})`
            )
      );
      setSelectedCertificate(res.certificate);
      setFormSerialNo(generateNextSerial());
      setTimeout(() => setFormSuccessMessage(null), 5000);
    } else {
      setFormErrorMessage(
        res.message
          ? localizeServerMessage(res.message, language)
          : pickLang('সংরক্ষণ ব্যর্থ হয়েছে।', 'Failed to save certificate.')
      );
      setTimeout(() => setFormErrorMessage(null), 4000);
    }
  };

  // Filtered Certificates for Register tab
  const filteredCertificates = useMemo(() => {
    return certificates.filter((c) => {
      const q = searchTerm.toLowerCase();
      const matchSearch =
        (c.studentNameBangla || '').toLowerCase().includes(q) ||
        (c.studentNameEnglish || '').toLowerCase().includes(q) ||
        c.serialNo.toLowerCase().includes(q) ||
        c.rollNo.toString().includes(searchTerm) ||
        (c.village && c.village.toLowerCase().includes(q));
      const matchStatus = statusFilter === 'all' || c.status === statusFilter;
      const matchType = typeFilter === 'all' || c.type === typeFilter;
      const matchClass = classFilter === 'all' || c.classId === classFilter;
      return matchSearch && matchStatus && matchType && matchClass;
    });
  }, [certificates, searchTerm, statusFilter, typeFilter, classFilter]);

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
      setBatchNotice(localizeServerMessage(result.message, language));
    } catch (e: any) {
      setBatchNotice(
        pickLang('ব্যাচ জেনারেশন প্রক্রিয়ায় সমস্যা হয়েছে: ', 'Batch generation error: ') +
          (e?.message || '')
      );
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
        approvedBy: headteacherDisplayName,
        approvedAt: new Date().toISOString(),
      });
    }
  };

  // Handle Delete Certificate (Headteacher only via React Confirmation Modal)
  const handleConfirmDeleteCert = async () => {
    if (!pendingDeleteCert) return;
    const { id } = pendingDeleteCert;
    setPendingDeleteCert(null);
    const res = await deleteCertificate(id);
    if (res.success && selectedCertificate?.id === id) {
      setSelectedCertificate(null);
    } else if (!res.success && res.message) {
      setFormErrorMessage(localizeServerMessage(res.message, language));
      setTimeout(() => setFormErrorMessage(null), 4000);
    }
  };

  // Load Certificate into Form for Editing
  const handleEditCertificate = (cert: OfficialCertificate) => {
    const matchedStd = students.find((s) => s.id === cert.studentId);
    setFormClassId(cert.classId);
    setFormStudentId(cert.studentId);
    setFormType(cert.type);
    setFormGender(resolveCertificateGender(cert.gender, matchedStd));
    setFormSerialNo(cert.serialNo);
    setFormIssueDate(cert.issueDate || getDhakaFormattedDate(new Date(), language));
    setFormStudentNameBangla(cert.studentNameBangla || matchedStd?.nameBangla || '');
    setFormStudentNameEnglish(cert.studentNameEnglish || matchedStd?.nameEnglish || '');

    const resolvedFatherBn =
      cert.fatherNameBangla && cert.fatherNameBangla.length > 2 && !/^[A-Za-z]$/.test(cert.fatherNameBangla)
        ? cert.fatherNameBangla
        : getStudentFullFatherName(matchedStd, 'bn');
    const resolvedMotherBn =
      cert.motherNameBangla && cert.motherNameBangla.length > 2 && !/^[A-Za-z]$/.test(cert.motherNameBangla)
        ? cert.motherNameBangla
        : getStudentFullMotherName(matchedStd, 'bn');

    setFormFatherNameBangla(resolvedFatherBn);
    setFormFatherNameEnglish(cert.fatherNameEnglish || getStudentFullFatherName(matchedStd, 'en') || '');
    setFormMotherNameBangla(resolvedMotherBn);
    setFormMotherNameEnglish(cert.motherNameEnglish || getStudentFullMotherName(matchedStd, 'en') || '');
    setFormVillage(localizeLocationTerm(cert.village, language) || pickLang('কাউন্সিল বাজার', 'Council Bazar'));
    setFormPostOffice(localizeLocationTerm(cert.postOffice, language) || pickLang('রাণীশংকৈল', 'Ranishankail'));
    setFormUpazila(localizeLocationTerm(cert.upazila, language) || pickLang('রাণীশংকৈল', 'Ranishankail'));
    setFormDistrict(localizeLocationTerm(cert.district, language) || pickLang('ঠাকুরগাঁও', 'Thakurgaon'));
    setFormRollNo(cert.rollNo);
    setFormSection(cert.section || 'A');
    setFormSession(cert.session || `${new Date().getFullYear()}`);
    setFormDob(cert.dob || matchedStd?.dob || '');
    setFormBirthRegNo(cert.birthRegNo || matchedStd?.birthRegNo || '');
    setFormExamName(localizeExamNameText(cert.examName, language));
    setFormExamResult(localizeExamResultText(cert.examResult, language));
    setHasActualExamResult(Boolean(cert.examName && cert.examResult));
    setFormConduct(cert.conduct || 'অত্যন্ত উত্তম');
    setFormGpa(cert.gpa || 5.0);
    setFormPurpose(cert.purpose || '');
    setFormRemarks(cert.remarks || '');
    setCustomBodyText(
      cert.customBodyText && !(language === 'en' && containsBanglaScript(cert.customBodyText))
        ? cert.customBodyText
        : ''
    );
    setActiveTab('new_certificate');
    setSelectedCertificate(cert);
  };

  // Mandatory A4 Landscape Print function
  const handlePrint = () => {
    window.print();
  };

  // Mandatory A4 Landscape PDF Download function (297 x 210 mm)
  const handleDownloadPdf = async (cert: OfficialCertificate) => {
    const element = document.getElementById('official-certificate-landscape-paper');
    if (!element) return;
    setIsDownloadingPdf(true);
    try {
      const studentName = (cert.studentNameEnglish || cert.studentNameBangla || 'Student')
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9_\u0980-\u09FF]/g, '');
      const serial = cert.serialNo.replace(/[^a-zA-Z0-9_-]/g, '_');
      await exportElementToPdf({
        element,
        filename: `CCS_Certificate_A4_Landscape_${studentName}_${serial}.pdf`,
        orientation: 'landscape',
        format: 'a4',
        pixelRatio: 2.5,
        quality: 0.98,
        margin: 0,
      });
    } catch (err) {
      console.error('PDF export error, falling back to print:', err);
      window.print();
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Live preview certificate object
  const livePreviewCert: OfficialCertificate = useMemo(() => {
    return {
      id: selectedCertificate?.id || 'live-preview-id',
      serialNo: formSerialNo.trim() || generateNextSerial(),
      type: formType,
      studentId: formStudentId,
      gender: formGender,
      studentNameBangla: formStudentNameBangla.trim() || 'শিক্ষার্থীর পূর্ণ নাম',
      studentNameEnglish: formStudentNameEnglish.trim() || formStudentNameBangla.trim() || "Student's Full Name",
      fatherNameBangla: formFatherNameBangla.trim() || 'পিতার পূর্ণ নাম',
      fatherNameEnglish: formFatherNameEnglish.trim() || formFatherNameBangla.trim() || "Father's Full Name",
      motherNameBangla: formMotherNameBangla.trim() || 'মাতার পূর্ণ নাম',
      motherNameEnglish: formMotherNameEnglish.trim() || formMotherNameBangla.trim() || "Mother's Full Name",
      village: formVillage.trim() || pickLang('কাউন্সিল বাজার', 'Council Bazar'),
      postOffice: formPostOffice.trim() || pickLang('রাণীশংকৈল', 'Ranishankail'),
      upazila: formUpazila.trim() || pickLang('রাণীশংকৈল', 'Ranishankail'),
      district: formDistrict.trim() || pickLang('ঠাকুরগাঁও', 'Thakurgaon'),
      dob: formDob || '01/01/2015',
      birthRegNo: formBirthRegNo || '',
      rollNo: formRollNo || 1,
      classId: formClassId,
      classNameBangla: getClassNameLocalized(formClassId, 'bn'),
      section: formSection || 'A',
      session: formSession || `${new Date().getFullYear()}`,
      examName: hasActualExamResult ? formExamName : undefined,
      examResult: hasActualExamResult ? formExamResult : undefined,
      customBodyText: customBodyText.trim() ? customBodyText.trim() : undefined,
      passingYear: formSession,
      gpa: formGpa,
      conduct: formConduct,
      issueDate: formIssueDate.trim() || getDhakaFormattedDate(new Date(), language),
      headteacherName: headteacherDisplayName,
      headteacherDesignation: pickLang('প্রধান শিক্ষক', 'Headteacher'),
      status: selectedCertificate?.status || 'draft',
      approvedBy: selectedCertificate?.approvedBy,
      approvedAt: selectedCertificate?.approvedAt,
    };
  }, [
    selectedCertificate,
    formSerialNo,
    formType,
    formStudentId,
    formGender,
    formStudentNameBangla,
    formStudentNameEnglish,
    formFatherNameBangla,
    formFatherNameEnglish,
    formMotherNameBangla,
    formMotherNameEnglish,
    formVillage,
    formPostOffice,
    formUpazila,
    formDistrict,
    formDob,
    formBirthRegNo,
    formRollNo,
    formClassId,
    formSection,
    formSession,
    hasActualExamResult,
    formExamName,
    formExamResult,
    customBodyText,
    formGpa,
    formConduct,
    formIssueDate,
    headteacherDisplayName,
    language,
  ]);

  const landscapeLabel = pickLang('এ৪ ল্যান্ডস্কেপ (২৯৭ × ২১০ মি.মি.)', 'A4 Landscape (297 × 210 mm)');

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Strict Print CSS: Strictly A4 Landscape (297 × 210 mm) with margin: 8mm */}
      <style>{`
        @page {
          size: A4 landscape;
          margin: 8mm;
        }
        @media print {
          html, body {
            width: 100% !important;
            height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden;
          }
          #official-certificate-landscape-paper,
          #official-certificate-landscape-paper * {
            visibility: visible;
          }
          #official-certificate-landscape-paper {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: calc(297mm - 16mm) !important;
            height: calc(210mm - 16mm) !important;
            max-width: calc(297mm - 16mm) !important;
            max-height: calc(210mm - 16mm) !important;
            margin: 0 !important;
            padding: 24px !important;
            box-shadow: none !important;
            border-width: 4px !important;
            border-color: #1e3a8a !important;
            page-break-inside: avoid !important;
            page-break-before: avoid !important;
            page-break-after: avoid !important;
            break-inside: avoid !important;
            break-after: avoid !important;
            overflow: hidden !important;
            background: #fdfcf7 !important;
            box-sizing: border-box !important;
            transform: none !important;
          }
          .no-print, nav, header, aside, button, .no-print-area {
            display: none !important;
          }
        }
      `}</style>

      {/* Screen Header & Top Bar */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SubPageBackButton onBack={onBack} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight font-serif">
                  {pickLang('প্রত্যয়নপত্র ও প্রশংসাপত্র সিস্টেম', 'Certificates & Testimonials System')}
                </h1>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-100 text-blue-900 border border-blue-300 flex items-center gap-1">
                  <span>{landscapeLabel}</span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {schoolDisplayName} — {pickLang('প্রাতিষ্ঠানিক সনদ ও অটোমেশন জেনারেটর', 'Institutional Certificate Generator')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Single-Box Vertical Menu */}
      <div className="no-print">
        <VerticalMenuBox
          title={pickLang('প্রত্যয়নপত্র ও প্রশংসাপত্র মেনু', 'Certificates & Testimonials Menu')}
          activeId={activeTab}
          items={[
            {
              id: 'new_certificate',
              label: pickLang('নতুন সনদ তৈরি', 'Create Certificate'),
              subtitle: pickLang('এ৪ ল্যান্ডস্কেপ প্রত্যয়নপত্র বা প্রশংসাপত্র ইস্যু করুন', 'Issue A4 Landscape certificate or testimonial'),
              icon: Plus,
              onClick: () => setActiveTab('new_certificate'),
            },
            {
              id: 'all_certificates',
              label: pickLang('সনদ রেজিস্টার', 'Certificate Register'),
              subtitle: pickLang('সকল ইস্যুকৃত সনদ দেখুন, প্রিন্ট ও পিডিএফ করুন', 'View, print & export PDF for issued certificates'),
              meta: formatNumLoc(certificates.length),
              icon: FileText,
              onClick: () => setActiveTab('all_certificates'),
            },
            {
              id: 'class_five_batch',
              label: pickLang('পঞ্চম শ্রেণি ব্যাচ সনদ', 'Class 5 Batch Certificates'),
              subtitle: pickLang('সমাপনী ব্যাচ অনুযায়ী একত্রে প্রত্যয়নপত্র তৈরি ও মুদ্রণ', 'Batch certificate generation for Class 5 graduating students'),
              meta: formatNumLoc(class5Certificates.length),
              icon: Sparkles,
              tone: 'amber',
              onClick: () => setActiveTab('class_five_batch'),
            },
          ]}
        />
      </div>

      {/* Notifications / Alerts */}
      {formSuccessMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl flex items-center justify-between text-sm shadow-sm animate-fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-medium">{formSuccessMessage}</span>
          </div>
          <button
            onClick={() => setFormSuccessMessage(null)}
            className="text-xs text-emerald-700 hover:text-emerald-900 font-bold"
          >
            {pickLang('বন্ধ করুন', 'Close')}
          </button>
        </div>
      )}

      {formErrorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-300 text-rose-900 rounded-xl flex items-center justify-between text-sm shadow-sm animate-fade-in">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <span className="font-medium">{formErrorMessage}</span>
          </div>
          <button
            onClick={() => setFormErrorMessage(null)}
            className="text-xs text-rose-700 hover:text-rose-900 font-bold"
          >
            {pickLang('বন্ধ করুন', 'Close')}
          </button>
        </div>
      )}

      {/* Missing Information Banner Alert */}
      {missingDataErrors.length > 0 && activeTab === 'new_certificate' && (
        <div className="p-3.5 bg-amber-50 border border-amber-300 text-amber-900 rounded-xl flex items-start gap-3 text-xs sm:text-sm">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">
              {pickLang('সতর্কতা: শিক্ষার্থীর তথ্যে ঘাটতি রয়েছে', 'Warning: Missing student information')}
            </span>
            <p className="mt-0.5 text-xs opacity-90">
              {pickLang(
                'নিম্নলিখিত তথ্য অনুপস্থিত বা সংক্ষিপ্ত আদ্যক্ষরে সীমাবদ্ধ:',
                'The following fields are missing or contain single-letter initials:'
              )}{' '}
              <b className="text-amber-950">{missingDataErrors.join(', ')}</b>।{' '}
              {pickLang(
                'সনদ ইস্যু করার পূর্বে সঠিক পূর্ণ নাম ও তথ্য প্রদান করুন।',
                'Please enter full names and valid details before issuing the certificate.'
              )}
            </p>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: NEW CERTIFICATE GENERATOR WITH LIVE A4 LANDSCAPE PREVIEW           */}
      {/* ========================================================================= */}
      {activeTab === 'new_certificate' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Input Form & Controls (5 Cols on large) */}
          <div className="lg:col-span-5 bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-blue-700" />
                  {pickLang('শিক্ষার্থী ও সনদের বিবরণ', 'Student & Certificate Details')}
                </h2>
                <p className="text-xs text-slate-500">
                  {pickLang(
                    'শ্রেণি ও শিক্ষার্থী নির্বাচন করলেই সকল তথ্য স্বয়ংক্রিয়ভাবে যুক্ত হবে।',
                    'Select class and student to auto-fill all certificate details.'
                  )}
                </p>
              </div>
            </div>

            {/* Step 1: Class Selection */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('১. শ্রেণি নির্বাচন করুন *', '1. Select Class *')}
                </label>
                <select
                  value={formClassId}
                  onChange={(e) => setFormClassId(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getClassNameLocalized(c.id, language)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 2: Student Selection by Name / Roll */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('২. শিক্ষার্থী নির্বাচন করুন (রোল অথবা নাম) *', '2. Select Student (Roll or Name) *')}
                </label>
                <select
                  value={formStudentId}
                  onChange={(e) => handleSelectStudent(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                >
                  <option value="">
                    {pickLang(
                      `শিক্ষার্থী নির্বাচন করুন (${formatNumLoc(classStudents.length)} জন)...`,
                      `Select student (${classStudents.length})...`
                    )}
                  </option>
                  {classStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {pickLang(
                        `রোল: ${localizeDigits(s.rollNo, 'bn')} — ${s.nameBangla || s.nameEnglish}`,
                        `Roll: ${s.rollNo} — ${s.nameEnglish || s.nameBangla}`
                      )}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 3: Certificate Type */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {pickLang('৩. সনদের ধরন *', '3. Certificate Type *')}
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as OfficialCertificateType)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none font-semibold text-blue-900"
                  >
                    <option value="study_certificate">{getCertificateTypeTitle('study_certificate', language)}</option>
                    <option value="general_testimonial">{getCertificateTypeTitle('general_testimonial', language)}</option>
                    <option value="character_certificate">{getCertificateTypeTitle('character_certificate', language)}</option>
                    <option value="transfer_certificate">{getCertificateTypeTitle('transfer_certificate', language)}</option>
                    <option value="class_five_six_transfer">{getCertificateTypeTitle('class_five_six_transfer', language)}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {pickLang('লিঙ্গ (সর্বনাম) *', 'Gender (Pronouns) *')}
                  </label>
                  <select
                    data-testid="certificate-gender-select"
                    value={formGender}
                    onChange={(e) => {
                      setFormGender(resolveCertificateGender(e.target.value));
                      setCustomBodyText('');
                    }}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none font-semibold text-slate-800"
                  >
                    <option value="male">{pickLang('ছাত্র (Male · He/His)', 'Male (He/Him/His)')}</option>
                    <option value="female">{pickLang('ছাত্রী (Female · She/Her)', 'Female (She/Her)')}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Serial & Date Controls */}
            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    {pickLang('স্মারক / ক্রমিক নং', 'Ref. / Serial No')}
                  </label>
                  <button
                    type="button"
                    onClick={() => setFormSerialNo(generateNextSerial())}
                    className="text-[11px] text-blue-600 hover:text-blue-800 flex items-center gap-0.5"
                    title={pickLang('নতুন সিরিয়াল তৈরি করুন', 'Generate new serial')}
                  >
                    <RefreshCw className="w-3 h-3" /> {pickLang('রিফ্রেশ', 'Refresh')}
                  </button>
                </div>
                <input
                  type="text"
                  value={formSerialNo}
                  onChange={(e) => setFormSerialNo(e.target.value)}
                  placeholder="CCS-CERT-2026-001"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-800 bg-slate-50 focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('ইস্যু তারিখ', 'Issue Date')}
                </label>
                <input
                  type="text"
                  value={formIssueDate}
                  onChange={(e) => setFormIssueDate(e.target.value)}
                  placeholder="20/02/2026"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-800 bg-slate-50 focus:bg-white outline-none"
                />
              </div>
            </div>

            {/* Student & Parent Full Names */}
            <div className="space-y-3 pt-1 border-t border-slate-100">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <span>
                  {pickLang(
                    'শিক্ষার্থী ও পিতা-মাতার পূর্ণ নাম (সম্পাদনযোগ্য)',
                    'Student & Parent Full Names (Editable)'
                  )}
                </span>
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    {pickLang('শিক্ষার্থীর পূর্ণ নাম (বাংলা) *', "Student's Full Name (Bangla)")}
                  </label>
                  <input
                    type="text"
                    value={formStudentNameBangla}
                    onChange={(e) => setFormStudentNameBangla(e.target.value)}
                    className="w-full border rounded-lg px-2.5 py-1.5 font-bold text-slate-900 bg-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    {pickLang('শিক্ষার্থীর নাম (ইংরেজি)', "Student's Full Name (English) *")}
                  </label>
                  <input
                    type="text"
                    value={formStudentNameEnglish}
                    onChange={(e) => setFormStudentNameEnglish(e.target.value)}
                    className="w-full border rounded-lg px-2.5 py-1.5 text-slate-700 bg-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    {pickLang('পিতার পূর্ণ নাম (বাংলা) *', "Father's Full Name (Bangla)")}
                  </label>
                  <input
                    type="text"
                    value={formFatherNameBangla}
                    onChange={(e) => setFormFatherNameBangla(e.target.value)}
                    placeholder={pickLang('যেমন: মোঃ আনোয়ার হোসেন', 'Bangla full name')}
                    className={`w-full border rounded-lg px-2.5 py-1.5 font-semibold text-slate-800 bg-white ${
                      language === 'bn' && (!formFatherNameBangla || formFatherNameBangla.length <= 2)
                        ? 'border-amber-400 bg-amber-50/50'
                        : ''
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    {pickLang('পিতার পূর্ণ নাম (ইংরেজি)', "Father's Full Name (English) *")}
                  </label>
                  <input
                    type="text"
                    value={formFatherNameEnglish}
                    onChange={(e) => setFormFatherNameEnglish(e.target.value)}
                    placeholder={pickLang('ইংরেজিতে পূর্ণ নাম', 'e.g. Md. Anwar Hossain')}
                    className={`w-full border rounded-lg px-2.5 py-1.5 font-semibold text-slate-800 bg-white ${
                      language === 'en' && (!formFatherNameEnglish || formFatherNameEnglish.length <= 2)
                        ? 'border-amber-400 bg-amber-50/50'
                        : ''
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    {pickLang('মাতার পূর্ণ নাম (বাংলা) *', "Mother's Full Name (Bangla)")}
                  </label>
                  <input
                    type="text"
                    value={formMotherNameBangla}
                    onChange={(e) => setFormMotherNameBangla(e.target.value)}
                    placeholder={pickLang('যেমন: মরিয়ম বেগম', 'Bangla full name')}
                    className={`w-full border rounded-lg px-2.5 py-1.5 font-semibold text-slate-800 bg-white ${
                      language === 'bn' && (!formMotherNameBangla || formMotherNameBangla.length <= 2)
                        ? 'border-amber-400 bg-amber-50/50'
                        : ''
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    {pickLang('মাতার পূর্ণ নাম (ইংরেজি)', "Mother's Full Name (English) *")}
                  </label>
                  <input
                    type="text"
                    value={formMotherNameEnglish}
                    onChange={(e) => setFormMotherNameEnglish(e.target.value)}
                    placeholder={pickLang('ইংরেজিতে পূর্ণ নাম', 'e.g. Mst. Morium Begum')}
                    className={`w-full border rounded-lg px-2.5 py-1.5 font-semibold text-slate-800 bg-white ${
                      language === 'en' && (!formMotherNameEnglish || formMotherNameEnglish.length <= 2)
                        ? 'border-amber-400 bg-amber-50/50'
                        : ''
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Address Details (Village, Post Office, Upazila, District) */}
            <div className="space-y-2 pt-1 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <MapPin className="w-3.5 h-3.5 text-rose-600" />
                <span>
                  {pickLang(
                    'স্থায়ী ঠিকানা বিভাজন (গ্রাম, ডাকঘর, উপজেলা, জেলা)',
                    'Permanent Address Breakdown'
                  )}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[11px] text-slate-500">{pickLang('গ্রাম:', 'Village:')}</label>
                  <input
                    type="text"
                    value={formVillage}
                    onChange={(e) => setFormVillage(e.target.value)}
                    placeholder={pickLang('কাউন্সিল বাজার', 'Council Bazar')}
                    className="w-full border rounded-lg px-2.5 py-1.5 text-slate-800 bg-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">{pickLang('ডাকঘর:', 'Post Office:')}</label>
                  <input
                    type="text"
                    value={formPostOffice}
                    onChange={(e) => setFormPostOffice(e.target.value)}
                    placeholder={pickLang('রাণীশংকৈল', 'Ranishankail')}
                    className="w-full border rounded-lg px-2.5 py-1.5 text-slate-800 bg-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">{pickLang('উপজেলা:', 'Upazila:')}</label>
                  <input
                    type="text"
                    value={formUpazila}
                    onChange={(e) => setFormUpazila(e.target.value)}
                    placeholder={pickLang('রাণীশংকৈল', 'Ranishankail')}
                    className="w-full border rounded-lg px-2.5 py-1.5 text-slate-800 bg-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">{pickLang('জেলা:', 'District:')}</label>
                  <input
                    type="text"
                    value={formDistrict}
                    onChange={(e) => setFormDistrict(e.target.value)}
                    placeholder={pickLang('ঠাকুরগাঁও', 'Thakurgaon')}
                    className="w-full border rounded-lg px-2.5 py-1.5 text-slate-800 bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Academic Info & Exam Results */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs pt-1 border-t border-slate-100">
              <div>
                <label className="text-[11px] text-slate-600 font-semibold">{pickLang('রোল নম্বর', 'Roll No.')}</label>
                <input
                  type="number"
                  value={formRollNo}
                  onChange={(e) => setFormRollNo(parseInt(e.target.value) || 1)}
                  className="w-full border rounded-lg px-2 py-1.5 text-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 font-semibold">{pickLang('শাখা', 'Section')}</label>
                <input
                  type="text"
                  value={formSection}
                  onChange={(e) => setFormSection(e.target.value)}
                  className="w-full border rounded-lg px-2 py-1.5 text-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 font-semibold">{pickLang('শিক্ষাবর্ষ', 'Session')}</label>
                <input
                  type="text"
                  value={formSession}
                  onChange={(e) => setFormSession(e.target.value)}
                  className="w-full border rounded-lg px-2 py-1.5 text-slate-800"
                />
              </div>
            </div>

            {/* Actual Exam Result Info (Only if confirmed) */}
            <div className="space-y-2 pt-1 border-t border-slate-100 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700">
                  {pickLang('পরীক্ষার ফলাফল অন্তর্ভুক্তি (প্রকৃত রেকর্ড)', 'Include Exam Result (Verified Record)')}
                </span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600">
                  <input
                    type="checkbox"
                    checked={hasActualExamResult}
                    onChange={(e) => setHasActualExamResult(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>{pickLang('ফলাফল যুক্ত করুন', 'Include result')}</span>
                </label>
              </div>
              {hasActualExamResult && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-600 font-semibold">{pickLang('পরীক্ষার নাম', 'Exam Name')}</label>
                    <input
                      type="text"
                      value={formExamName}
                      onChange={(e) => setFormExamName(e.target.value)}
                      placeholder={pickLang('বার্ষিক পরীক্ষা ২০২৫', 'Annual Examination 2025')}
                      className="w-full border rounded-lg px-2.5 py-1.5 text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 font-semibold">{pickLang('অর্জিত ফলাফল', 'Result / GPA')}</label>
                    <input
                      type="text"
                      value={formExamResult}
                      onChange={(e) => setFormExamResult(e.target.value)}
                      placeholder={pickLang('জিপিএ-৫.০০ (A+)', 'GPA-5.00 (A+)')}
                      className="w-full border rounded-lg px-2.5 py-1.5 text-slate-800"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Dynamic Body Text Editor with Reset */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                  <span>
                    {pickLang('সনদের মূল বক্তব্য (অনুমোদনের পূর্বে সম্পাদনযোগ্য)', 'Certificate Body Text (Editable)')}
                  </span>
                </label>
                {customBodyText.trim() && (
                  <button
                    type="button"
                    onClick={handleResetBodyText}
                    className="text-[11px] text-amber-700 hover:text-amber-900 font-semibold flex items-center gap-1 bg-amber-50 px-2 py-0.5 rounded border border-amber-200"
                  >
                    <RotateCcw className="w-3 h-3" /> {pickLang('ডিফল্ট টেক্সটে রিসেট', 'Reset to Default')}
                  </button>
                )}
              </div>
              <textarea
                rows={4}
                value={activeBodyText}
                onChange={(e) => {
                  setCustomBodyText(e.target.value);
                }}
                className="w-full border border-slate-300 rounded-xl p-3 text-xs sm:text-sm text-slate-800 leading-relaxed font-serif focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50/70 focus:bg-white"
              />
              <p className="text-[11px] text-slate-500">
                {pickLang(
                  'টিপস: উপরের যেকোনো পরিবর্তন সনদের লাইভ প্রিভিউতে সাথে সাথে প্রতিফলিত হবে।',
                  'Tip: Any edits above reflect immediately in the live A4 Landscape preview.'
                )}
              </p>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 border-t border-slate-200 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveCertificate('draft')}
                  className="w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold rounded-xl transition flex items-center justify-center gap-1.5 border border-slate-300"
                >
                  <Clock className="w-4 h-4 text-slate-600" />
                  {pickLang('খসড়া সংরক্ষণ করুন', 'Save Draft')}
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveCertificate('approved')}
                  className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {pickLang('অনুমোদন ও ইস্যু করুন', 'Approve & Issue')}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="w-full py-2 px-3 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 border border-blue-200"
                >
                  <Printer className="w-4 h-4 text-blue-700" />
                  {pickLang('প্রিন্ট করুন', 'Print Landscape')}
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(livePreviewCert)}
                  disabled={isDownloadingPdf}
                  className="w-full py-2 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 border border-indigo-200 disabled:opacity-50"
                >
                  <Download className={`w-4 h-4 text-indigo-700 ${isDownloadingPdf ? 'animate-bounce' : ''}`} />
                  {isDownloadingPdf
                    ? pickLang('পিডিএফ তৈরি...', 'Generating PDF...')
                    : pickLang('PDF ডাউনলোড', 'Download PDF')}
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Live A4 Landscape Certificate Canvas (7 Cols on large) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-100 px-4 py-2.5 rounded-xl border border-slate-200">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                  {pickLang('লাইভ প্রিভিউ', 'Live Preview')} — {landscapeLabel}
                </h3>
              </div>

              {/* Zoom & Scale Controls for Comfortable Screen View */}
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  onClick={() => {
                    setAutoFitPreview(false);
                    setPreviewScale((prev) => Math.max(0.4, Number((prev - 0.05).toFixed(2))));
                  }}
                  className="p-1 hover:bg-white rounded border border-slate-200 text-slate-600"
                  title={pickLang('জুম আউট', 'Zoom out')}
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-slate-700 px-1 font-semibold">
                  {formatNumLoc(Math.round(previewScale * 100))}%
                </span>
                <button
                  onClick={() => {
                    setAutoFitPreview(false);
                    setPreviewScale((prev) => Math.min(1.2, Number((prev + 0.05).toFixed(2))));
                  }}
                  className="p-1 hover:bg-white rounded border border-slate-200 text-slate-600"
                  title={pickLang('জুম ইন', 'Zoom in')}
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    setAutoFitPreview(true);
                    if (previewWrapperRef.current) {
                      const available = previewWrapperRef.current.clientWidth - 32;
                      setPreviewScale(Math.min(1, Math.max(0.45, available / 1123)));
                    }
                  }}
                  className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold border border-blue-200 text-[11px]"
                >
                  {pickLang('স্ক্রিনে ফিট করুন', 'Fit to Screen')}
                </button>
                <button
                  onClick={() => {
                    setAutoFitPreview(false);
                    setPreviewScale(1.0);
                  }}
                  className="px-2 py-0.5 rounded bg-white text-slate-700 hover:bg-slate-50 font-semibold border border-slate-200 text-[11px]"
                >
                  {formatNumLoc(100)}%
                </button>
                <button
                  onClick={() => setSelectedCertificate(livePreviewCert)}
                  className="p-1 hover:bg-blue-50 text-blue-700 rounded border border-blue-200 ml-1"
                  title={pickLang('পূর্ণ পর্দায় দেখুন', 'Fullscreen view')}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Scaled Responsive Container for the 297mm × 210mm Certificate */}
            <div
              ref={previewWrapperRef}
              className="overflow-auto bg-slate-200/80 p-3 sm:p-5 rounded-2xl border border-slate-300 shadow-inner flex justify-center items-start min-h-[500px]"
            >
              <div
                style={{
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top center',
                  marginBottom: `calc((210mm * ${previewScale}) - 210mm)`,
                  marginRight: `calc((297mm * ${previewScale}) - 297mm)`,
                }}
                className="transition-transform duration-150"
              >
                <A4LandscapeCertificate
                  cert={livePreviewCert}
                  schoolInfo={schoolInfo}
                  students={students}
                  customBody={activeBodyText}
                  language={language}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: CERTIFICATE REGISTER & HISTORY TABLE                               */}
      {/* ========================================================================= */}
      {activeTab === 'all_certificates' && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-5">
          {/* Header & Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-[280px] max-w-md">
              <div className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={pickLang(
                    'শিক্ষার্থীর নাম, রোল বা স্মারক নং দিয়ে খুঁজুন...',
                    'Search by student name, roll, or reference no...'
                  )}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="border border-slate-300 rounded-xl px-3 py-2 bg-white outline-none font-medium text-slate-700"
              >
                <option value="all">{pickLang('সকল অবস্থা', 'All Status')}</option>
                <option value="approved">{pickLang('অনুমোদিত', 'Approved')}</option>
                <option value="draft">{pickLang('খসড়া', 'Draft')}</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-2 bg-white outline-none font-medium text-slate-700"
              >
                <option value="all">{pickLang('সকল ধরন', 'All Types')}</option>
                <option value="study_certificate">{getCertificateTypeTitle('study_certificate', language)}</option>
                <option value="general_testimonial">{getCertificateTypeTitle('general_testimonial', language)}</option>
                <option value="character_certificate">{getCertificateTypeTitle('character_certificate', language)}</option>
                <option value="transfer_certificate">{getCertificateTypeTitle('transfer_certificate', language)}</option>
                <option value="class_five_six_transfer">{getCertificateTypeTitle('class_five_six_transfer', language)}</option>
              </select>

              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-2 bg-white outline-none font-medium text-slate-700"
              >
                <option value="all">{pickLang('সকল শ্রেণি', 'All Classes')}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getClassNameLocalized(c.id, language)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Table */}
          {filteredCertificates.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-3">
              <FileText className="w-12 h-12 mx-auto text-slate-300" />
              <p className="font-semibold text-slate-700">
                {pickLang('কোনো প্রত্যয়নপত্র বা প্রশংসাপত্র পাওয়া যায়নি।', 'No certificates or testimonials found.')}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {pickLang(
                  '"নতুন সনদ তৈরি" ট্যাবে গিয়ে যেকোনো শিক্ষার্থীর জন্য নতুন প্রত্যয়নপত্র তৈরি করতে পারেন।',
                  'Go to "Create Certificate" tab to generate a new certificate for any student.'
                )}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs sm:text-sm text-slate-700">
                <thead className="bg-slate-50 text-xs text-slate-600 uppercase font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-3">{pickLang('স্মারক / ক্রমিক নং', 'Ref. / Serial No')}</th>
                    <th className="p-3">{pickLang('তারিখ', 'Date')}</th>
                    <th className="p-3">{pickLang('শিক্ষার্থী ও রোল', 'Student & Roll')}</th>
                    <th className="p-3">{pickLang('শ্রেণি ও শাখা', 'Class & Section')}</th>
                    <th className="p-3">{pickLang('সনদের ধরন', 'Certificate Type')}</th>
                    <th className="p-3">{pickLang('পিতা ও ঠিকানা', 'Father & Address')}</th>
                    <th className="p-3">{pickLang('অবস্থা', 'Status')}</th>
                    <th className="p-3 text-right">{pickLang('কার্যক্রম', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filteredCertificates.map((cert) => {
                    const matched = students.find((s) => s.id === cert.studentId);
                    const dispStudentRaw = pickLang(
                      cert.studentNameBangla || cert.studentNameEnglish,
                      cert.studentNameEnglish || cert.studentNameBangla
                    );
                    const dispStudent =
                      language === 'en' && containsBanglaScript(dispStudentRaw)
                        ? transliterateBanglaToLatin(dispStudentRaw)
                        : dispStudentRaw;
                    const dispFatherBn =
                      cert.fatherNameBangla && cert.fatherNameBangla.length > 2 && !/^[A-Za-z]$/.test(cert.fatherNameBangla)
                        ? cert.fatherNameBangla
                        : getStudentFullFatherName(matched, 'bn');
                    const dispFatherEn =
                      cert.fatherNameEnglish && cert.fatherNameEnglish.length > 2 && !/^[A-Za-z]$/.test(cert.fatherNameEnglish)
                        ? cert.fatherNameEnglish
                        : getStudentFullFatherName(matched, 'en');
                    const dispFatherRaw = pickLang(dispFatherBn || dispFatherEn, dispFatherEn || dispFatherBn);
                    const dispFather =
                      language === 'en' && containsBanglaScript(dispFatherRaw)
                        ? transliterateBanglaToLatin(dispFatherRaw)
                        : dispFatherRaw;
                    return (
                      <tr key={cert.id} className="hover:bg-blue-50/30 transition">
                        <td className="p-3 font-mono font-bold text-blue-900 whitespace-nowrap">
                          {cert.serialNo}
                        </td>
                        <td className="p-3 font-mono text-xs whitespace-nowrap">
                          {localizeDigits(cert.issueDate, language)}
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{dispStudent}</div>
                          <div className="text-[11px] text-slate-500">
                            {pickLang('রোল:', 'Roll:')} {formatNumLoc(cert.rollNo)}
                          </div>
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <span className="font-semibold text-slate-800">
                            {getClassNameLocalized(cert.classId, language)}
                          </span>{' '}
                          ({pickLang('রোল:', 'Roll:')} {formatNumLoc(cert.rollNo)}, {getSectionNameLocalized(cert.section, language)})
                        </td>
                        <td className="p-3 text-xs">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 font-medium text-slate-800">
                            {getCertificateTypeTitle(cert.type, language)}
                          </span>
                        </td>
                        <td className="p-3 text-xs">
                          <div className="font-medium text-slate-900">
                            {pickLang('পিতা:', 'Father:')} {dispFather || '—'}
                          </div>
                          <div className="text-slate-500 text-[11px]">
                            {localizeLocationTerm(cert.village, language)}, {localizeLocationTerm(cert.upazila, language)}
                          </div>
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          {cert.status === 'approved' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              <CheckCircle className="w-3.5 h-3.5" />
                              {pickLang('অনুমোদিত', 'Approved')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                              <Clock className="w-3.5 h-3.5" />
                              {pickLang('খসড়া', 'Draft')}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {cert.status === 'draft' && (currentRole === 'headteacher' || currentRole === 'admin') && (
                              <button
                                onClick={() => handleApprove(cert.id)}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium transition"
                                title={pickLang('অনুমোদন করুন', 'Approve')}
                              >
                                {pickLang('অনুমোদন', 'Approve')}
                              </button>
                            )}
                            <button
                              onClick={() => setSelectedCertificate(cert)}
                              className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold transition flex items-center gap-1"
                              title={pickLang('প্রিভিউ ও প্রিন্ট', 'Preview & Print')}
                            >
                              <Eye className="w-3.5 h-3.5" /> {pickLang('প্রিভিউ', 'Preview')}
                            </button>
                            <button
                              onClick={() => handleEditCertificate(cert)}
                              className="p-1 hover:bg-slate-100 rounded-lg text-slate-600 transition"
                              title={pickLang('সম্পাদনা করুন', 'Edit')}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {(currentRole === 'headteacher' || currentRole === 'admin') && (
                              <button
                                onClick={() => setPendingDeleteCert({ id: cert.id, serialNo: cert.serialNo })}
                                className="p-1 hover:bg-rose-50 text-rose-600 rounded-lg transition"
                                title={pickLang('মুছে ফেলুন', 'Delete')}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: CLASS 5 COMPLETION BATCH CERTIFICATES                              */}
      {/* ========================================================================= */}
      {activeTab === 'class_five_batch' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-6 shadow-md relative overflow-hidden">
            <div className="relative z-10 max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 bg-blue-700/60 px-3 py-1 rounded-full text-xs font-medium text-blue-200">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                {pickLang(
                  'পঞ্চম শ্রেণি সমাপনী প্রত্যয়ন ও প্রশংসাপত্র ব্যাচ অটোমেশন',
                  'Class 5 Completion Certificate Batch Automation'
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-serif">
                {pickLang(
                  'পঞ্চম শ্রেণি উত্তীর্ণ শিক্ষার্থীদের সমাপনী ও উচ্চতর ভর্তির সনদপত্র',
                  'Class 5 Graduating Students Completion & Higher Study Certificates'
                )}
              </h2>
              <p className="text-blue-200 text-xs sm:text-sm leading-relaxed">
                {pickLang(
                  'পঞ্চম শ্রেণির সকল নিবন্ধিত শিক্ষার্থীর তথ্য যাচাই করে স্বয়ংক্রিয়ভাবে অনন্য স্মারক নম্বর ও ঠিকানাসহ ব্যাচ ড্রাফট তৈরি করুন। প্রধান শিক্ষকের এক ক্লিকে অনুমোদন ও প্রিন্ট ব্যবস্থা।',
                  'Verify all registered Class 5 student details to generate batch drafts with unique reference numbers. One-click Headteacher approval and A4 Landscape printing.'
                )}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  onClick={handleBatchGenerate}
                  disabled={isBatchGenerating}
                  className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl shadow-lg transition disabled:opacity-50 text-xs sm:text-sm"
                >
                  <RefreshCw className={`w-4 h-4 ${isBatchGenerating ? 'animate-spin' : ''}`} />
                  {isBatchGenerating
                    ? pickLang('ব্যাচ ড্রাফট তৈরি হচ্ছে...', 'Generating batch drafts...')
                    : pickLang(
                        'পঞ্চম শ্রেণির সকল শিক্ষার্থীর ব্যাচ ড্রাফট তৈরি করুন',
                        'Generate Batch Drafts for All Class 5 Students'
                      )}
                </button>
                <div className="text-xs text-blue-200 bg-blue-800/80 px-3 py-2 rounded-lg border border-blue-700">
                  {pickLang('পঞ্চম শ্রেণিতে মোট শিক্ষার্থী:', 'Total Class 5 Students:')}{' '}
                  <b className="text-white">{formatNumLoc(class5StudentsCount)}</b> |{' '}
                  {pickLang('তৈরি সনদ:', 'Generated Certificates:')}{' '}
                  <b className="text-amber-300">{formatNumLoc(class5Certificates.length)}</b>
                </div>
              </div>

              {batchNotice && (
                <div className="p-3 bg-white/10 rounded-xl text-xs text-amber-200 border border-amber-400/30">
                  {batchNotice}
                </div>
              )}
            </div>
          </div>

          {/* List of Class 5 Certificates */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                {pickLang('পঞ্চম শ্রেণির প্রত্যয়ন ও প্রশংসাপত্র তালিকা', 'Class 5 Certificates List')} (
                {formatNumLoc(class5Certificates.length)})
              </h3>
            </div>

            {class5Certificates.length === 0 ? (
              <div className="p-12 text-center text-slate-500 space-y-3">
                <FileText className="w-12 h-12 mx-auto text-slate-300" />
                <p className="font-semibold text-slate-700">
                  {pickLang('এখনও পঞ্চম শ্রেণির কোনো প্রত্যয়নপত্র তৈরি করা হয়নি।', 'No Class 5 certificates generated yet.')}
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {pickLang(
                    'উপরের বাটনে ক্লিক করে স্বয়ংক্রিয়ভাবে সকল শিক্ষার্থীর সনদ তৈরি করুন।',
                    'Click the batch generation button above to automatically create certificates for all students.'
                  )}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm text-slate-700">
                  <thead className="bg-slate-100 text-xs text-slate-600 uppercase font-semibold">
                    <tr>
                      <th className="p-3">{pickLang('স্মারক / সিরিয়াল নং', 'Ref. / Serial No')}</th>
                      <th className="p-3">{pickLang('রোল', 'Roll')}</th>
                      <th className="p-3">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                      <th className="p-3">{pickLang('পিতা ও মাতা', 'Father & Mother')}</th>
                      <th className="p-3">{pickLang('জন্মনিবন্ধন নং', 'Birth Reg. No')}</th>
                      <th className="p-3">{pickLang('অবস্থা', 'Status')}</th>
                      <th className="p-3 text-right">{pickLang('কার্যক্রম', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {class5Certificates.map((cert) => {
                      const matched = students.find((s) => s.id === cert.studentId);
                      const dispStudent = pickLang(
                        cert.studentNameBangla || cert.studentNameEnglish,
                        cert.studentNameEnglish || cert.studentNameBangla
                      );
                      const dispFather = pickLang(
                        cert.fatherNameBangla && cert.fatherNameBangla.length > 2 && !/^[A-Za-z]$/.test(cert.fatherNameBangla)
                          ? cert.fatherNameBangla
                          : getStudentFullFatherName(matched, 'bn'),
                        cert.fatherNameEnglish && cert.fatherNameEnglish.length > 2 && !/^[A-Za-z]$/.test(cert.fatherNameEnglish)
                          ? cert.fatherNameEnglish
                          : getStudentFullFatherName(matched, 'en')
                      );
                      const dispMother = pickLang(
                        cert.motherNameBangla && cert.motherNameBangla.length > 2 && !/^[A-Za-z]$/.test(cert.motherNameBangla)
                          ? cert.motherNameBangla
                          : getStudentFullMotherName(matched, 'bn'),
                        cert.motherNameEnglish && cert.motherNameEnglish.length > 2 && !/^[A-Za-z]$/.test(cert.motherNameEnglish)
                          ? cert.motherNameEnglish
                          : getStudentFullMotherName(matched, 'en')
                      );
                      return (
                        <tr key={cert.id} className="hover:bg-blue-50/30 transition">
                          <td className="p-3 font-mono font-bold text-blue-900">{cert.serialNo}</td>
                          <td className="p-3 font-bold">{formatNumLoc(cert.rollNo)}</td>
                          <td className="p-3 font-bold text-slate-900">{dispStudent}</td>
                          <td className="p-3 text-xs">
                            <div className="font-medium text-slate-900">
                              {pickLang('পিতা:', 'Father:')} {dispFather || '—'}
                            </div>
                            <div className="text-slate-600">
                              {pickLang('মাতা:', 'Mother:')} {dispMother || '—'}
                            </div>
                          </td>
                          <td className="p-3 font-mono text-xs">{cert.birthRegNo || '—'}</td>
                          <td className="p-3">
                            {cert.status === 'approved' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <CheckCircle className="w-3.5 h-3.5" />
                                {pickLang('অনুমোদিত', 'Approved')}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                                <Clock className="w-3.5 h-3.5" />
                                {pickLang('খসড়া', 'Draft')}
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {cert.status === 'draft' && (currentRole === 'headteacher' || currentRole === 'admin') && (
                                <button
                                  onClick={() => handleApprove(cert.id)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium transition"
                                >
                                  {pickLang('অনুমোদন', 'Approve')}
                                </button>
                              )}
                              <button
                                onClick={() => setSelectedCertificate(cert)}
                                className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold transition"
                              >
                                {pickLang('প্রিভিউ ও প্রিন্ট', 'Preview & Print')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DELETE CONFIRMATION MODAL (No native window.confirm)                      */}
      {/* ========================================================================= */}
      {pendingDeleteCert && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-100 text-rose-700">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {pickLang('প্রত্যয়নপত্র মুছে ফেলার নিশ্চিতকরণ', 'Confirm Certificate Deletion')}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono">{pendingDeleteCert.serialNo}</p>
                </div>
              </div>
              <button
                onClick={() => setPendingDeleteCert(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-700">
              {pickLang(
                `আপনি কি নিশ্চিত যে স্মারক নং: ${pendingDeleteCert.serialNo} প্রত্যয়নপত্রটি স্থায়ীভাবে মুছে ফেলতে চান?`,
                `Are you sure you want to permanently delete certificate Ref. No: ${pendingDeleteCert.serialNo}?`
              )}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setPendingDeleteCert(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold"
              >
                {pickLang('বাতিল করুন', 'Cancel')}
              </button>
              <button
                onClick={handleConfirmDeleteCert}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm"
              >
                {pickLang('হ্যাঁ, মুছে ফেলুন', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: FULLSCREEN A4 LANDSCAPE CERTIFICATE PREVIEW & PRINT DIALOG         */}
      {/* ========================================================================= */}
      {selectedCertificate && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs overflow-y-auto p-2 sm:p-6 flex justify-center items-start print:p-0 print:bg-white print:static print:inset-auto print:block">
          <div className="my-2 sm:my-4 bg-slate-900 rounded-2xl max-w-6xl w-full p-4 sm:p-6 shadow-2xl space-y-4 print:shadow-none print:p-0 print:rounded-none print:m-0 print:w-full print:bg-transparent">
            {/* Modal Action Header (Hidden on print) */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-3 print:hidden">
              <div className="flex items-center gap-2.5 text-white">
                <Award className="w-6 h-6 text-amber-400" />
                <div>
                  <h3 className="text-base sm:text-lg font-bold">
                    {getCertificateTypeTitle(selectedCertificate.type, language)} —{' '}
                    {pickLang('প্রিভিউ', 'Preview')}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {pickLang('স্মারক নং:', 'Ref. No:')} {selectedCertificate.serialNo} •{' '}
                    {pickLang('তারিখ:', 'Date:')} {localizeDigits(selectedCertificate.issueDate, language)} •{' '}
                    {landscapeLabel}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedCertificate.status === 'draft' && (currentRole === 'headteacher' || currentRole === 'admin') && (
                  <button
                    onClick={() => handleApprove(selectedCertificate.id)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition font-bold text-xs shadow-sm"
                  >
                    <Check className="w-4 h-4" />
                    {pickLang('প্রধান শিক্ষক হিসেবে অনুমোদন', 'Approve as Headteacher')}
                  </button>
                )}

                <button
                  onClick={() => handleDownloadPdf(selectedCertificate)}
                  disabled={isDownloadingPdf}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs bg-indigo-600 text-white hover:bg-indigo-700 transition shadow-sm disabled:opacity-50"
                  title={landscapeLabel}
                >
                  <Download className={`w-4 h-4 ${isDownloadingPdf ? 'animate-bounce' : ''}`} />
                  <span>
                    {isDownloadingPdf
                      ? pickLang('পিডিএফ তৈরি হচ্ছে...', 'Generating PDF...')
                      : pickLang('PDF ডাউনলোড', 'Download PDF')}
                  </span>
                </button>

                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs bg-blue-600 text-white hover:bg-blue-700 transition shadow-sm"
                  title={landscapeLabel}
                >
                  <Printer className="w-4 h-4" />
                  <span>{pickLang('প্রিন্ট করুন', 'Print Landscape')}</span>
                </button>

                <button
                  onClick={() => setSelectedCertificate(null)}
                  className="px-3.5 py-2 bg-slate-700 text-slate-200 rounded-xl hover:bg-slate-600 transition font-bold text-xs"
                >
                  {pickLang('বন্ধ করুন', 'Close')}
                </button>
              </div>
            </div>

            {/* Certificate Frame Container in Modal */}
            <div className="overflow-x-auto flex justify-center py-2 bg-slate-950/60 rounded-xl p-3 print:p-0 print:bg-transparent">
              <A4LandscapeCertificate
                cert={selectedCertificate}
                schoolInfo={schoolInfo}
                students={students}
                language={language}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// STANDALONE PURE A4 LANDSCAPE CERTIFICATE COMPONENT (297 × 210 mm)
// ============================================================================
interface A4LandscapeCertificateProps {
  cert: OfficialCertificate;
  schoolInfo: any;
  students?: Student[];
  customBody?: string;
  language?: LanguageCode;
}

export const A4LandscapeCertificate: React.FC<A4LandscapeCertificateProps> = ({
  cert,
  schoolInfo,
  students = [],
  customBody,
  language = 'bn',
}) => {
  const titleText = getCertificateTypeTitle(cert.type, language);

  // Address parts localized strictly to active language (never mixing scripts)
  const village =
    localizeLocationTerm(cert.village, language) ||
    (language === 'bn' ? 'কাউন্সিল বাজার' : 'Council Bazar');
  const postOffice =
    localizeLocationTerm(cert.postOffice, language) ||
    (language === 'bn' ? 'রাণীশংকৈল' : 'Ranishankail');
  const upazila =
    localizeLocationTerm(cert.upazila, language) ||
    (language === 'bn' ? 'রাণীশংকৈল' : 'Ranishankail');
  const district =
    localizeLocationTerm(cert.district, language) ||
    (language === 'bn' ? 'ঠাকুরগাঁও' : 'Thakurgaon');
  const className = getClassNameLocalized(cert.classId, language);

  const schoolDisplayNameRaw =
    language === 'bn'
      ? schoolInfo.nameBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ'
      : schoolInfo.nameEnglish || 'Council Collegiate School and College';
  const schoolDisplayName =
    language === 'en' && containsBanglaScript(schoolDisplayNameRaw)
      ? transliterateBanglaToLatin(schoolDisplayNameRaw)
      : schoolDisplayNameRaw;

  const schoolAddressDisplay = localizeAddressFull(
    language === 'bn'
      ? schoolInfo.addressBangla || 'কাউন্সিল বাজার, রাণীশংকৈল, ঠাকুরগাঁও, বাংলাদেশ।'
      : schoolInfo.addressEnglish || 'Council Bazar, Ranishankail, Thakurgaon, Bangladesh.',
    language
  );

  // Match student from database to ensure full names without initials
  const matchedStd = students.find((s) => s.id === cert.studentId);
  const studentNameRaw =
    language === 'bn'
      ? cert.studentNameBangla || matchedStd?.nameBangla || cert.studentNameEnglish || 'শিক্ষার্থীর পূর্ণ নাম'
      : cert.studentNameEnglish || matchedStd?.nameEnglish || cert.studentNameBangla || "Student's Full Name";
  const studentName =
    language === 'en' && containsBanglaScript(studentNameRaw)
      ? transliterateBanglaToLatin(studentNameRaw)
      : studentNameRaw;

  const fatherCandidate =
    language === 'bn'
      ? cert.fatherNameBangla || cert.fatherNameEnglish
      : cert.fatherNameEnglish || cert.fatherNameBangla;
  const fatherNameRaw =
    fatherCandidate && fatherCandidate.trim().length > 2 && !/^[A-Za-z]$/.test(fatherCandidate.trim())
      ? fatherCandidate.trim()
      : getStudentFullFatherName(matchedStd, language) ||
        (language === 'bn' ? 'পিতার পূর্ণ নাম' : "Father's Full Name");
  const fatherName =
    language === 'en' && containsBanglaScript(fatherNameRaw)
      ? transliterateBanglaToLatin(fatherNameRaw)
      : fatherNameRaw;

  const motherCandidate =
    language === 'bn'
      ? cert.motherNameBangla || cert.motherNameEnglish
      : cert.motherNameEnglish || cert.motherNameBangla;
  const motherNameRaw =
    motherCandidate && motherCandidate.trim().length > 2 && !/^[A-Za-z]$/.test(motherCandidate.trim())
      ? motherCandidate.trim()
      : getStudentFullMotherName(matchedStd, language) ||
        (language === 'bn' ? 'মাতার পূর্ণ নাম' : "Mother's Full Name");
  const motherName =
    language === 'en' && containsBanglaScript(motherNameRaw)
      ? transliterateBanglaToLatin(motherNameRaw)
      : motherNameRaw;

  const localizedExamName = localizeExamNameText(cert.examName, language);
  const localizedExamResult = localizeExamResultText(cert.examResult, language);
  const localizedSession = localizeDigits(cert.session, language);

  const resolvedGender = resolveCertificateGender(cert.gender, matchedStd);

  const standardBody = buildStandardCertificateBody({
    name: studentName,
    father: fatherName,
    mother: motherName,
    village,
    postOffice,
    upazila,
    district,
    className,
    schoolName: schoolDisplayName,
    examName: localizedExamName,
    examResult: localizedExamResult,
    hasConfirmedExamResult: Boolean(localizedExamName && localizedExamResult),
    type: cert.type,
    dob: cert.dob,
    birthRegNo: cert.birthRegNo,
    rollNo: cert.rollNo,
    section: cert.section,
    session: localizedSession,
    gender: resolvedGender,
    language,
  });

  // Final body text to render: prevent stale Bangla customBodyText from leaking in English mode
  const rawOverrideCandidate = customBody?.trim() || cert.customBodyText?.trim();
  const overrideCandidate = rawOverrideCandidate
    ? normalizeCertificateFirstPerson(rawOverrideCandidate)
    : undefined;
  const canUseOverride = Boolean(
    overrideCandidate &&
      !(language === 'en' && containsBanglaScript(overrideCandidate)) &&
      !(language === 'bn' && /^[A-Za-z0-9\s.,;:'"()-]+$/.test(overrideCandidate))
  );
  const bodyText = canUseOverride ? overrideCandidate! : standardBody;

  const schoolCodeRaw = schoolInfo.schoolCode || '491957';
  const emisCodeRaw = schoolInfo.emisCode || '00702040143';
  const schoolCodeDisplay = localizeDigits(schoolCodeRaw, language);
  const emisCodeDisplay = localizeDigits(emisCodeRaw, language);
  const issueDateDisplay = localizeDigits(
    cert.issueDate || getDhakaFormattedDate(new Date(), language),
    language
  );

  return (
    <div
      id="official-certificate-landscape-paper"
      style={{
        width: '297mm',
        height: '210mm',
        minWidth: '297mm',
        minHeight: '210mm',
        maxWidth: '297mm',
        maxHeight: '210mm',
        boxSizing: 'border-box',
        fontFamily:
          language === 'bn'
            ? "'Hind Siliguri', 'Noto Sans Bengali', sans-serif"
            : "'Georgia', 'Times New Roman', serif",
      }}
      className="bg-[#fdfcf7] text-slate-900 p-8 sm:p-10 relative flex flex-col justify-between shadow-2xl print:shadow-none print:w-full print:min-w-0 print:min-h-0 print:p-6 overflow-hidden select-none"
    >
      {/* Outer Royal Blue Double Border with Corner Accents (Landscape) */}
      <div className="absolute inset-3 sm:inset-4 border-4 border-[#1e3a8a] pointer-events-none rounded-sm">
        <div className="absolute inset-1 sm:inset-1.5 border border-[#1e3a8a]/70">
          <div className="absolute -top-1 -left-1 w-5 h-5 border-t-4 border-l-4 border-amber-500" />
          <div className="absolute -top-1 -right-1 w-5 h-5 border-t-4 border-r-4 border-amber-500" />
          <div className="absolute -bottom-1 -left-1 w-5 h-5 border-b-4 border-l-4 border-amber-500" />
          <div className="absolute -bottom-1 -right-1 w-5 h-5 border-b-4 border-r-4 border-amber-500" />
        </div>
      </div>

      {/* Institutional Faint Watermark Emblem in Background */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.035] select-none">
        <div className="text-center">
          <p className="text-9xl font-black text-[#1e3a8a] font-serif uppercase tracking-widest">
            CCS
          </p>
          <p className="text-2xl font-bold text-[#1e3a8a] font-serif mt-2 tracking-wide">
            {schoolDisplayName}
          </p>
        </div>
      </div>

      {/* Content Wrapper inside the border margins (Strictly Landscape Layout) */}
      <div className="relative z-10 px-4 sm:px-6 flex flex-col justify-between h-full space-y-3">
        {/* =================================================================== */}
        {/* 1. TOP INSTITUTIONAL HEADER & LOGO (NO PHONE NUMBERS)               */}
        {/* =================================================================== */}
        <div>
          {/* School Code (Left) & EMIS Code (Right) Bar */}
          <div className="flex items-center justify-between text-xs font-bold text-[#1e3a8a] mb-2 px-2">
            <div className="flex items-center gap-1.5 bg-blue-50/90 px-3 py-1 rounded-md border border-blue-200 shadow-2xs font-mono">
              <span className="font-semibold text-slate-700">
                {language === 'bn' ? 'স্কুল কোড:' : 'School Code:'}
              </span>
              <span className="font-bold text-blue-900 tracking-wider">{schoolCodeDisplay}</span>
            </div>
            <div className="flex items-center gap-1.5 bg-blue-50/90 px-3 py-1 rounded-md border border-blue-200 shadow-2xs font-mono">
              <span className="font-semibold text-slate-700">
                {language === 'bn' ? 'EMIS কোড:' : 'EMIS Code:'}
              </span>
              <span className="font-bold text-blue-900 tracking-wider">{emisCodeDisplay}</span>
            </div>
          </div>

          {/* Institutional Crest & Titles Lockup */}
          <div className="flex items-center justify-between gap-4 pt-0.5">
            <div className="flex-shrink-0 w-24 flex justify-center items-center">
              <OfficialLogo size={80} />
            </div>

            <div className="text-center flex-1">
              <h1 className="text-2xl sm:text-3xl font-black text-[#1e3a8a] tracking-tight leading-tight font-serif uppercase">
                {schoolDisplayName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-700 font-medium mt-1.5">
                {schoolAddressDisplay}
              </p>
            </div>

            <div className="flex-shrink-0 w-24 flex justify-center items-center opacity-0 select-none">
              <div className="w-[80px] h-[80px]" />
            </div>
          </div>

          {/* Double Gold/Blue Separator Line */}
          <div className="mt-2.5 relative">
            <div className="border-t-2 border-[#1e3a8a]" />
            <div className="border-t border-amber-500 mt-0.5" />
          </div>

          {/* Centered Dark Blue Certificate Title Banner */}
          <div className="flex justify-center -mt-3.5 relative z-10">
            <div className="bg-[#1e3a8a] text-white px-8 py-1.5 rounded-md shadow-md border-2 border-amber-400 flex items-center justify-center">
              <span className="text-base sm:text-lg font-bold font-serif text-amber-200 tracking-wide">
                {titleText}
              </span>
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* 2. SERIAL NUMBER & ISSUE DATE ROW                                   */}
        {/* =================================================================== */}
        <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-slate-800 px-2 pt-1">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-700">
              {language === 'bn' ? 'স্মারক নং / ক্রমিক নং:' : 'Reference / Serial No:'}
            </span>
            <span className="font-mono font-bold text-[#1e3a8a] bg-blue-50/90 px-3 py-0.5 rounded border border-blue-200">
              {cert.serialNo}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-700">{language === 'bn' ? 'তারিখ:' : 'Date:'}</span>
            <span className="font-mono font-bold text-slate-900 bg-slate-100 px-3 py-0.5 rounded border border-slate-300">
              {issueDateDisplay}
            </span>
          </div>
        </div>

        {/* =================================================================== */}
        {/* 3. CERTIFICATE BODY                                                 */}
        {/* =================================================================== */}
        <div className="my-auto py-3 px-3 sm:px-6">
          <div className="text-base sm:text-[17px] leading-[1.85] text-slate-800 text-justify tracking-normal whitespace-pre-line space-y-2">
            {bodyText}
          </div>
        </div>

        {/* =================================================================== */}
        {/* 4. SIGNATURE SECTION (Clean bottom-left open space, NO seal text)   */}
        {/* =================================================================== */}
        <div className="pt-6 border-t border-dashed border-slate-300 flex items-end justify-between px-6 sm:px-10">
          {/* Left: Clean open blank space for physical manual stamping (No text, no dashed box) */}
          <div className="w-36 h-20" />

          {/* Right: Headteacher Digital Signature & Designation Area */}
          <HeadteacherSignatureBlock
            signatureUrl={schoolInfo?.headteacherSignatureUrl}
            headteacherName={
              language === 'bn'
                ? schoolInfo?.headteacherNameBangla || 'মোঃ সোহেল রানা'
                : schoolInfo?.headteacherNameEnglish || 'Md. Sohel Rana'
            }
            designation={language === 'bn' ? 'প্রধান শিক্ষক' : 'Headteacher'}
            institutionName={schoolDisplayName}
            className="min-w-[260px]"
            lineWidthClass="w-60"
            signatureHeightClass="h-14"
          />
        </div>
      </div>
    </div>
  );
};
