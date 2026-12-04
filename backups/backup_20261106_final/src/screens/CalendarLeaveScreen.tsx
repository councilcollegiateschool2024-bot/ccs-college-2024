import React, { useState, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import { AcademicHoliday, Exam, HolidayCategory, ResultPublicationStatus, HolidayDocumentRecord } from '../types';
import {
  CalendarDays,
  Calendar,
  Clock,
  Plus,
  Trash2,
  CheckCircle2,
  Printer,
  Sparkles,
  AlertTriangle,
  History,
  ShieldCheck,
  Eye,
  Send,
  Upload,
  FileText,
  FileDown,
  Lock,
  Unlock,
  AlertCircle,
  HelpCircle,
  X,
  FileCheck2,
  CalendarClock,
  Ban,
  Filter,
  Search,
  BookOpen,
  ArrowRight,
  ChevronRight,
  Info,
} from 'lucide-react';
import { formatDateDDMMYYYY } from '../utils/dateUtils';

interface CalendarLeaveScreenProps {
  onBackToDashboard?: () => void;
}

export const CalendarLeaveScreen: React.FC<CalendarLeaveScreenProps> = ({ onBackToDashboard }) => {
  const {
    exams,
    results,
    students,
    classes,
    schoolInfo,
    currentRole,
    currentUser,
    language,
    t,
    // Exam & Holiday actions from context
    academicHolidays,
    holidayDocuments,
    weeklyHolidayPolicy,
    addAcademicHoliday,
    updateAcademicHoliday,
    deleteAcademicHoliday,
    importOfficialHolidays,
    uploadHolidayDocument,
    deleteHolidayDocument,
    updateWeeklyHolidayPolicy,
    addExamSchedule,
    updateExamSchedule,
    publishExamResultsSchedule,
    cancelExamSchedule,
    isDateHolidayOrOff,
  } = useSchool();

  const isHeadteacher = currentRole === 'headteacher' || currentUser?.isHeadteacher;

  // Active Main Tabs
  const [activeTab, setActiveTab] = useState<
    'exam_schedule' | 'result_publication' | 'govt_holidays' | 'weekly_policy'
  >('exam_schedule');

  // Year filter for holidays & exams
  const [selectedYear, setSelectedYear] = useState<string>('2026');

  // --------------------------------------------------------------------------
  // TAB 1: EXAM SCHEDULE MANAGEMENT STATE
  // --------------------------------------------------------------------------
  const [examSearch, setExamSearch] = useState('');
  const [showAddExamModal, setShowAddExamModal] = useState(false);
  const [showEditExamModal, setShowEditExamModal] = useState<Exam | null>(null);
  const [showCancelModal, setShowCancelModal] = useState<Exam | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState('');
  const [showAuditHistoryModal, setShowAuditHistoryModal] = useState<Exam | null>(null);
  const [showPrintExamCalendarModal, setShowPrintExamCalendarModal] = useState(false);

  // Form State for Add / Edit Exam
  const [formExamNamePreset, setFormExamNamePreset] = useState('১ম সাময়িক পরীক্ষা ২০২৬');
  const [formNameBangla, setFormNameBangla] = useState('');
  const [formNameEnglish, setFormNameEnglish] = useState('');
  const [formSession, setFormSession] = useState('2026');
  const [formTerm, setFormTerm] = useState<Exam['term']>('first_terminal');
  const [formStartDate, setFormStartDate] = useState('2026-04-10');
  const [formEndDate, setFormEndDate] = useState('2026-04-22');
  const [formRoutinePubDate, setFormRoutinePubDate] = useState('2026-03-25');
  const [formAdmitCardDate, setFormAdmitCardDate] = useState('2026-04-02');
  const [formMarksStartDate, setFormMarksStartDate] = useState('2026-04-12');
  const [formMarksDeadline, setFormMarksDeadline] = useState('2026-04-28');
  const [formResultPrepDate, setFormResultPrepDate] = useState('2026-04-30');
  const [formResultPubDate, setFormResultPubDate] = useState('2026-05-05');
  const [formStatus, setFormStatus] = useState<Exam['status']>('scheduled');
  const [formClasses, setFormClasses] = useState<string[]>([
    'play',
    'nursery',
    'class_1',
    'class_2',
    'class_3',
    'class_4',
    'class_5',
    'class_6',
    'class_7',
    'class_8',
    'class_9',
    'class_10',
  ]);
  const [formChangeReason, setFormChangeReason] = useState('');
  const [validationWarning, setValidationWarning] = useState<string | null>(null);
  const [overlapWarningInfo, setOverlapWarningInfo] = useState<{ overlap: boolean; exam?: any } | null>(null);
  const [holidayConflictInfo, setHolidayConflictInfo] = useState<{ conflict: boolean; holiday?: any } | null>(null);
  const [allowOverlapOverride, setAllowOverlapOverride] = useState(false);
  const [overlapOverrideReason, setOverlapOverrideReason] = useState('');
  const [allowHolidayOverride, setAllowHolidayOverride] = useState(false);
  const [holidayOverrideReason, setHolidayOverrideReason] = useState('');

  // --------------------------------------------------------------------------
  // TAB 2: RESULT PUBLICATION CONTROL STATE
  // --------------------------------------------------------------------------
  const [selectedPubExamId, setSelectedPubExamId] = useState<string>('exam-2026-term1');
  const [showPreviewResultsModal, setShowPreviewResultsModal] = useState<Exam | null>(null);
  const [showPublishConfirmModal, setShowPublishConfirmModal] = useState<Exam | null>(null);
  const [publishReasonInput, setPublishReasonInput] = useState('একাডেমিক কমিটির পূর্ণ অনুমোদনে ফলাফল আনুষ্ঠানিকভাবে প্রকাশ করা হলো');
  const [showPostponeModal, setShowPostponeModal] = useState<Exam | null>(null);
  const [postponeReasonInput, setPostponeReasonInput] = useState('');
  const [broadcastNotification, setBroadcastNotification] = useState(true);
  const [actionSuccessNotice, setActionSuccessNotice] = useState<string | null>(null);

  // --------------------------------------------------------------------------
  // TAB 3: GOVERNMENT HOLIDAY CALENDAR STATE
  // --------------------------------------------------------------------------
  const [holidayCategoryFilter, setHolidayCategoryFilter] = useState<string>('all');
  const [holidaySearchQuery, setHolidaySearchQuery] = useState('');
  const [holidayViewMode, setHolidayViewMode] = useState<'table' | 'calendar'>('table');
  const [showAddHolidayModal, setShowAddHolidayModal] = useState(false);
  const [showEditHolidayModal, setShowEditHolidayModal] = useState<AcademicHoliday | null>(null);
  const [showUploadDocModal, setShowUploadDocModal] = useState(false);
  const [isImportingGazette, setIsImportingGazette] = useState(false);

  // Holiday Form State
  const [holTitleBangla, setHolTitleBangla] = useState('');
  const [holTitleEnglish, setHolTitleEnglish] = useState('');
  const [holStartDate, setHolStartDate] = useState('2026-03-26');
  const [holEndDate, setHolEndDate] = useState('2026-03-26');
  const [holCategory, setHolCategory] = useState<HolidayCategory>('government');
  const [holDescription, setHolDescription] = useState('');
  const [holGazetteRef, setHolGazetteRef] = useState('');
  const [holAttachmentName, setHolAttachmentName] = useState('');
  const [holAttachmentUrl, setHolAttachmentUrl] = useState('');

  // Circular Document Upload State
  const [docTitle, setDocTitle] = useState('');
  const [docGazetteNo, setDocGazetteNo] = useState('');
  const [docYear, setDocYear] = useState('2026');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docBase64, setDocBase64] = useState('');

  // --------------------------------------------------------------------------
  // TAB 4: WEEKLY HOLIDAY POLICY STATE
  // --------------------------------------------------------------------------
  const [policyDays, setPolicyDays] = useState<string[]>(weeklyHolidayPolicy?.weeklyHolidays || ['Friday']);
  const [policyNoteInput, setPolicyNoteInput] = useState(
    weeklyHolidayPolicy?.policyNote ||
      'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজে সরকারি নীতিমালা অনুযায়ী শুক্রবার সাপ্তাহিক পূর্ণ দিবস ছুটি থাকবে। শনিবার থেকে বৃহস্পতিবার নিয়মিত ক্লাস কার্যক্রম চলবে।'
  );
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);

  // Filtered Exams
  const filteredExams = useMemo(() => {
    return exams.filter((ex) => {
      const matchSession = !selectedYear || ex.session === selectedYear;
      const matchSearch =
        !examSearch ||
        ex.nameBangla.toLowerCase().includes(examSearch.toLowerCase()) ||
        ex.nameEnglish.toLowerCase().includes(examSearch.toLowerCase());
      return matchSession && matchSearch;
    });
  }, [exams, selectedYear, examSearch]);

  // Filtered Holidays
  const filteredHolidays = useMemo(() => {
    return academicHolidays.filter((h) => {
      const matchYear = !selectedYear || h.year === selectedYear || (h.startDate && h.startDate.startsWith(selectedYear));
      const matchCat = holidayCategoryFilter === 'all' || h.category === holidayCategoryFilter;
      const matchSearch =
        !holidaySearchQuery ||
        h.titleBangla.toLowerCase().includes(holidaySearchQuery.toLowerCase()) ||
        h.titleEnglish.toLowerCase().includes(holidaySearchQuery.toLowerCase());
      return matchYear && matchCat && matchSearch;
    });
  }, [academicHolidays, selectedYear, holidayCategoryFilter, holidaySearchQuery]);

  // Holiday Stats
  const holidayStats = useMemo(() => {
    const list = academicHolidays.filter((h) => !selectedYear || h.year === selectedYear);
    const totalCount = list.length;
    const totalDays = list.reduce((sum, h) => sum + (h.totalDays || 1), 0);
    const govtCount = list.filter((h) => h.category === 'government').length;
    const religiousCount = list.filter((h) => h.category === 'religious').length;
    const nationalCount = list.filter((h) => h.category === 'national').length;
    const schoolCount = list.filter((h) => h.category === 'school').length;
    return { totalCount, totalDays, govtCount, religiousCount, nationalCount, schoolCount };
  }, [academicHolidays, selectedYear]);

  // Reset Add Exam Form
  const resetExamForm = () => {
    setFormExamNamePreset('১ম সাময়িক পরীক্ষা ২০২৬');
    setFormNameBangla('১ম সাময়িক পরীক্ষা ২০২৬');
    setFormNameEnglish('1st Terminal Examination 2026');
    setFormSession(selectedYear || '2026');
    setFormTerm('first_terminal');
    setFormStartDate('2026-04-10');
    setFormEndDate('2026-04-22');
    setFormRoutinePubDate('2026-03-25');
    setFormAdmitCardDate('2026-04-02');
    setFormMarksStartDate('2026-04-12');
    setFormMarksDeadline('2026-04-28');
    setFormResultPrepDate('2026-04-30');
    setFormResultPubDate('2026-05-05');
    setFormStatus('scheduled');
    setFormClasses(['class_6', 'class_7', 'class_8', 'class_9', 'class_10']);
    setFormChangeReason('');
    setValidationWarning(null);
    setOverlapWarningInfo(null);
    setHolidayConflictInfo(null);
    setAllowOverlapOverride(false);
    setOverlapOverrideReason('');
    setAllowHolidayOverride(false);
    setHolidayOverrideReason('');
  };

  const openAddExamModal = () => {
    resetExamForm();
    setShowAddExamModal(true);
  };

  const openEditExamModal = (exam: Exam) => {
    setFormNameBangla(exam.nameBangla);
    setFormNameEnglish(exam.nameEnglish);
    setFormSession(exam.session);
    setFormTerm(exam.term);
    setFormStartDate(exam.startDate);
    setFormEndDate(exam.endDate);
    setFormRoutinePubDate(exam.routinePublicationDate || '');
    setFormAdmitCardDate(exam.admitCardDistributionDate || '');
    setFormMarksStartDate(exam.marksEntryStartDate || '');
    setFormMarksDeadline(exam.marksEntryDeadline || '');
    setFormResultPrepDate(exam.resultPreparationDate || '');
    setFormResultPubDate(exam.resultPublicationDate || '');
    setFormStatus(exam.status);
    setFormClasses(exam.classes || []);
    setFormChangeReason('');
    setValidationWarning(null);
    setOverlapWarningInfo(null);
    setHolidayConflictInfo(null);
    setAllowOverlapOverride(false);
    setOverlapOverrideReason(exam.scheduleOverlapOverrideReason || '');
    setAllowHolidayOverride(false);
    setHolidayOverrideReason(exam.holidayConflictOverrideReason || '');
    setShowEditExamModal(exam);
  };

  // Handle Preset Selection for Exam Names
  const handleExamPresetChange = (preset: string) => {
    setFormExamNamePreset(preset);
    const year = formSession || '2026';
    if (preset === '১ম সাময়িক পরীক্ষা') {
      setFormNameBangla(`১ম সাময়িক পরীক্ষা ${year}`);
      setFormNameEnglish(`1st Terminal Examination ${year}`);
      setFormTerm('first_terminal');
    } else if (preset === '২য় সাময়িক পরীক্ষা') {
      setFormNameBangla(`২য় সাময়িক পরীক্ষা ${year}`);
      setFormNameEnglish(`2nd Terminal Examination ${year}`);
      setFormTerm('second_terminal');
    } else if (preset === 'অর্ধ-বার্ষিক পরীক্ষা') {
      setFormNameBangla(`অর্ধ-বার্ষিক পরীক্ষা ${year}`);
      setFormNameEnglish(`Half-Yearly Examination ${year}`);
      setFormTerm('half_yearly');
    } else if (preset === 'প্রাক-নির্বাচনী পরীক্ষা') {
      setFormNameBangla(`প্রাক-নির্বাচনী পরীক্ষা ${year}`);
      setFormNameEnglish(`Pre-test Examination ${year}`);
      setFormTerm('pre_test');
    } else if (preset === 'বার্ষিক ও চূড়ান্ত পরীক্ষা') {
      setFormNameBangla(`বার্ষিক ও চূড়ান্ত পরীক্ষা ${year}`);
      setFormNameEnglish(`Annual & Final Examination ${year}`);
      setFormTerm('annual');
    } else if (preset === 'মডেল টেস্ট পরীক্ষা') {
      setFormNameBangla(`মডেল টেস্ট পরীক্ষা ${year}`);
      setFormNameEnglish(`Model Test Examination ${year}`);
      setFormTerm('model_test');
    }
  };

  // Client-side Date Validation
  const validateExamDates = () => {
    if (!formStartDate || !formEndDate) {
      setValidationWarning('পরীক্ষা শুরু ও সমাপ্তির তারিখ নির্বাচন করা বাধ্যতামূলক।');
      return false;
    }
    if (new Date(formEndDate).getTime() < new Date(formStartDate).getTime()) {
      setValidationWarning('পরীক্ষা সমাপ্তির তারিখ শুরুর তারিখের পূর্ববর্তী হতে পারে না!');
      return false;
    }
    if (formResultPubDate && formMarksDeadline) {
      if (new Date(formResultPubDate).getTime() < new Date(formMarksDeadline).getTime()) {
        setValidationWarning('ফলাফল প্রকাশের তারিখ অবশ্যই নম্বর এন্ট্রির শেষ সময়সীমার পরবর্তী হতে হবে!');
        return false;
      }
    }
    if (formRoutinePubDate && formStartDate) {
      if (new Date(formRoutinePubDate).getTime() > new Date(formStartDate).getTime()) {
        setValidationWarning('পরীক্ষার রুটিন প্রকাশের তারিখ পরীক্ষা শুরুর তারিখের পূর্বে হতে হবে।');
        return false;
      }
    }
    setValidationWarning(null);
    return true;
  };

  // Submit Add Exam
  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateExamDates()) return;

    const res = await addExamSchedule(
      {
        nameBangla: formNameBangla.trim(),
        nameEnglish: formNameEnglish.trim() || formNameBangla.trim(),
        session: formSession,
        term: formTerm,
        startDate: formStartDate,
        endDate: formEndDate,
        routinePublicationDate: formRoutinePubDate,
        admitCardDistributionDate: formAdmitCardDate,
        marksEntryStartDate: formMarksStartDate,
        marksEntryDeadline: formMarksDeadline,
        resultPreparationDate: formResultPrepDate,
        resultPublicationDate: formResultPubDate,
        classes: formClasses,
      },
      {
        allowOverlapOverride,
        overlapOverrideReason,
        allowHolidayOverride,
        holidayOverrideReason,
      }
    );

    if (!res.success) {
      if (res.overlap) {
        setOverlapWarningInfo({ overlap: true, exam: res.overlappingExam });
      }
      if (res.holidayConflict) {
        setHolidayConflictInfo({ conflict: true, holiday: res.holiday });
      }
      setValidationWarning(res.message);
      return;
    }

    setShowAddExamModal(false);
    setActionSuccessNotice('নতুন পরীক্ষার সময়সূচি সফলভাবে তৈরি ও সংরক্ষিত হয়েছে!');
    setTimeout(() => setActionSuccessNotice(null), 4000);
  };

  // Submit Edit Exam
  const handleUpdateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showEditExamModal) return;
    if (!validateExamDates()) return;

    if (!formChangeReason.trim()) {
      setValidationWarning('তারিখ বা সময়সূচি পরিবর্তনের কারণ উল্লেখ করা বাধ্যতামূলক (অডিট ট্রেইল সংরক্ষণের জন্য)।');
      return;
    }

    const res = await updateExamSchedule(
      showEditExamModal.id,
      {
        nameBangla: formNameBangla.trim(),
        nameEnglish: formNameEnglish.trim(),
        session: formSession,
        term: formTerm,
        startDate: formStartDate,
        endDate: formEndDate,
        routinePublicationDate: formRoutinePubDate,
        admitCardDistributionDate: formAdmitCardDate,
        marksEntryStartDate: formMarksStartDate,
        marksEntryDeadline: formMarksDeadline,
        resultPreparationDate: formResultPrepDate,
        resultPublicationDate: formResultPubDate,
        status: formStatus,
        classes: formClasses,
      },
      formChangeReason.trim(),
      {
        allowOverlapOverride,
        overlapOverrideReason,
        allowHolidayOverride,
        holidayOverrideReason,
      }
    );

    if (!res.success) {
      if (res.overlap) {
        setOverlapWarningInfo({ overlap: true, exam: res.overlappingExam });
      }
      if (res.holidayConflict) {
        setHolidayConflictInfo({ conflict: true, holiday: res.holiday });
      }
      setValidationWarning(res.message);
      return;
    }

    setShowEditExamModal(null);
    setActionSuccessNotice('পরীক্ষার সময়সূচি সফলভাবে হালনাগাদ হয়েছে এবং অডিট লগে সংরক্ষিত হয়েছে!');
    setTimeout(() => setActionSuccessNotice(null), 4000);
  };

  // Submit Cancel Exam
  const handleConfirmCancelExam = async () => {
    if (!showCancelModal) return;
    if (!cancelReasonInput.trim()) {
      alert('পরীক্ষা বাতিলের সুনির্দিষ্ট কারণ উল্লেখ করা বাধ্যতামূলক!');
      return;
    }
    const res = await cancelExamSchedule(showCancelModal.id, cancelReasonInput.trim());
    if (res.success) {
      setShowCancelModal(null);
      setCancelReasonInput('');
      setActionSuccessNotice('পরীক্ষা বাতিলের প্রক্রিয়া সফলভাবে সম্পন্ন হয়েছে।');
      setTimeout(() => setActionSuccessNotice(null), 4000);
    } else {
      alert(res.message);
    }
  };

  // Handle Result Publication Actions
  const handlePublishResults = async () => {
    if (!showPublishConfirmModal) return;
    const res = await publishExamResultsSchedule(
      showPublishConfirmModal.id,
      'published',
      publishReasonInput.trim() || 'প্রধান শিক্ষকের অনুমোদনক্রমে ফলাফল উন্মুক্ত করা হলো'
    );
    if (res.success) {
      setShowPublishConfirmModal(null);
      setActionSuccessNotice(
        broadcastNotification
          ? 'ফলাফল আনুষ্ঠানিকভাবে প্রকাশিত হয়েছে! শিক্ষক ও অভিভাবক পোর্টালে নোটিফিকেশন এলার্ট পাঠানো হয়েছে।'
          : 'ফলাফল আনুষ্ঠানিকভাবে প্রকাশিত হয়েছে! এখন শিক্ষার্থী ও অভিভাবকরা ফলাফল দেখতে পাবেন।'
      );
      setTimeout(() => setActionSuccessNotice(null), 5000);
    } else {
      alert(res.message);
    }
  };

  const handlePostponeResults = async () => {
    if (!showPostponeModal) return;
    if (!postponeReasonInput.trim()) {
      alert('ফলাফল প্রকাশ স্থগিতকরণের কারণ উল্লেখ করা বাধ্যতামূলক!');
      return;
    }
    const res = await publishExamResultsSchedule(
      showPostponeModal.id,
      'postponed',
      postponeReasonInput.trim()
    );
    if (res.success) {
      setShowPostponeModal(null);
      setPostponeReasonInput('');
      setActionSuccessNotice('ফলাফল প্রকাশনা সাময়িকভাবে স্থগিত করা হয়েছে। শিক্ষার্থী ও অভিভাবক পোর্টাল থেকে ফলাফল গোপন থাকবে।');
      setTimeout(() => setActionSuccessNotice(null), 5000);
    } else {
      alert(res.message);
    }
  };

  // --------------------------------------------------------------------------
  // TAB 3: HOLIDAY HANDLERS
  // --------------------------------------------------------------------------
  const openAddHolidayModal = () => {
    setHolTitleBangla('');
    setHolTitleEnglish('');
    setHolStartDate(`${selectedYear}-03-26`);
    setHolEndDate(`${selectedYear}-03-26`);
    setHolCategory('government');
    setHolDescription('');
    setHolGazetteRef('');
    setHolAttachmentName('');
    setHolAttachmentUrl('');
    setShowAddHolidayModal(true);
  };

  const openEditHolidayModal = (hol: AcademicHoliday) => {
    setHolTitleBangla(hol.titleBangla);
    setHolTitleEnglish(hol.titleEnglish);
    setHolStartDate(hol.startDate);
    setHolEndDate(hol.endDate);
    setHolCategory(hol.category || 'government');
    setHolDescription(hol.description || hol.remarks || '');
    setHolGazetteRef(hol.officialGazetteRef || '');
    setHolAttachmentName(hol.attachmentName || '');
    setHolAttachmentUrl(hol.attachmentUrl || '');
    setShowEditHolidayModal(hol);
  };

  const handleSaveHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holTitleBangla.trim() || !holStartDate || !holEndDate) {
      alert('ছুটির শিরোনাম এবং শুরু ও সমাপ্তির তারিখ প্রদান করা বাধ্যতামূলক।');
      return;
    }

    if (showEditHolidayModal) {
      const res = await updateAcademicHoliday(showEditHolidayModal.id, {
        titleBangla: holTitleBangla.trim(),
        titleEnglish: holTitleEnglish.trim() || holTitleBangla.trim(),
        startDate: holStartDate,
        endDate: holEndDate,
        year: holStartDate.substring(0, 4),
        category: holCategory,
        description: holDescription.trim(),
        remarks: holDescription.trim(),
        officialGazetteRef: holGazetteRef.trim(),
        attachmentName: holAttachmentName,
        attachmentUrl: holAttachmentUrl,
      });
      if (res.success) {
        setShowEditHolidayModal(null);
        setActionSuccessNotice('সরকারি ছুটির তথ্য সফলভাবে হালনাগাদ করা হয়েছে!');
        setTimeout(() => setActionSuccessNotice(null), 4000);
      } else {
        alert(res.message);
      }
    } else {
      const res = await addAcademicHoliday({
        titleBangla: holTitleBangla.trim(),
        titleEnglish: holTitleEnglish.trim() || holTitleBangla.trim(),
        startDate: holStartDate,
        endDate: holEndDate,
        totalDays: 1, // Recalculated by server
        year: holStartDate.substring(0, 4),
        category: holCategory,
        isOfficial: true,
        description: holDescription.trim(),
        remarks: holDescription.trim(),
        officialGazetteRef: holGazetteRef.trim(),
        attachmentName: holAttachmentName,
        attachmentUrl: holAttachmentUrl,
      });
      if (res.success) {
        setShowAddHolidayModal(false);
        setActionSuccessNotice('নতুন সরকারি ছুটি সফলভাবে অন্তর্ভুক্ত করা হয়েছে!');
        setTimeout(() => setActionSuccessNotice(null), 4000);
      } else {
        alert(res.message);
      }
    }
  };

  const handleDeleteHolidayConfirm = async (id: string, title: string) => {
    if (!confirm(`আপনি কি নিশ্চিত যে "${title}" ছুটির রেকর্ডটি মুছে ফেলতে চান?`)) return;
    const res = await deleteAcademicHoliday(id);
    if (res.success) {
      setActionSuccessNotice('ছুটির রেকর্ড সফলভাবে মুছে ফেলা হয়েছে।');
      setTimeout(() => setActionSuccessNotice(null), 3000);
    } else {
      alert(res.message);
    }
  };

  const handleImportOfficialGazette = async () => {
    setIsImportingGazette(true);
    const res = await importOfficialHolidays();
    setIsImportingGazette(false);
    if (res.success) {
      setActionSuccessNotice(`সরকারি গেজেট ২০২৬-এর ছুটির তালিকা সমন্বয় সফল হয়েছে (${res.addedCount}টি নতুন যুক্ত)।`);
      setTimeout(() => setActionSuccessNotice(null), 4000);
    } else {
      alert(res.message);
    }
  };

  // Circular File Upload Handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setDocFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        setDocBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUploadCircularDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docFile || !docBase64) {
      alert('অনুগ্রহ করে পরিপত্রের শিরোনাম এবং ফাইল নির্বাচন করুন।');
      return;
    }
    const res = await uploadHolidayDocument({
      title: docTitle.trim(),
      fileName: docFile.name,
      fileData: docBase64,
      fileSize: docFile.size,
      mimeType: docFile.type,
      year: docYear,
      gazetteNumber: docGazetteNo.trim(),
      description: 'জনপ্রশাসন ও শিক্ষা মন্ত্রণালয় প্রকাশিত সরকারি বাৎসরিক ছুটির পরিপত্র',
    });
    if (res.success) {
      setShowUploadDocModal(false);
      setDocTitle('');
      setDocGazetteNo('');
      setDocFile(null);
      setDocBase64('');
      setActionSuccessNotice('সরকারি ছুটির পরিপত্র ডকুমেন্ট সফলভাবে সংরক্ষিত হয়েছে!');
      setTimeout(() => setActionSuccessNotice(null), 4000);
    } else {
      alert(res.message);
    }
  };

  // Save Weekly Policy
  const handleSaveWeeklyPolicy = async () => {
    if (!isHeadteacher) {
      alert('অননুমোদিত: শুধুমাত্র প্রধান শিক্ষক সাপ্তাহিক ছুটির পলিসি পরিবর্তন করতে পারেন।');
      return;
    }
    setIsSavingPolicy(true);
    const res = await updateWeeklyHolidayPolicy({
      weeklyHolidays: policyDays,
      policyNote: policyNoteInput,
    });
    setIsSavingPolicy(false);
    if (res.success) {
      setActionSuccessNotice('সাপ্তাহিক ছুটির প্রাতিষ্ঠানিক পলিসি সফলভাবে সংরক্ষিত ও কার্যকর হয়েছে!');
      setTimeout(() => setActionSuccessNotice(null), 4000);
    } else {
      alert(res.message);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-sky-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-sky-600/30 border border-sky-500/40 rounded-xl text-sky-300">
            <CalendarDays className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                মডিউল ০৭
              </span>
              <span className="text-xs text-sky-200 font-mono font-bold">
                Exam Schedule, Result Publication & Government Holidays
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              পরীক্ষার সময়সূচি, ফলাফল শিডিউল ও সরকারি ছুটির ব্যবস্থাপনা
            </h1>
            <p className="text-xs text-sky-200 mt-0.5">
              টার্মিনাল পরীক্ষার ১০-দফা তারিখ নিয়ন্ত্রণ, অডিট ট্রেইল, ফলাফল গোপনীয়তা ও বাংলাদেশ সরকারের বার্ষিক ছুটির ক্যালেন্ডার
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
            <span className="text-slate-400">শিক্ষাবর্ষ:</span>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="bg-transparent font-bold text-amber-300 focus:outline-none cursor-pointer"
            >
              <option value="2026" className="bg-slate-900 text-white">২০২৬ (2026)</option>
              <option value="2025" className="bg-slate-900 text-white">২০২৫ (2025)</option>
              <option value="2027" className="bg-slate-900 text-white">২০২৭ (2027)</option>
            </select>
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
      </div>

      {/* Action Success Alert Banner */}
      {actionSuccessNotice && (
        <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-900 dark:text-emerald-200 p-4 rounded-xl flex items-center justify-between gap-3 transition-all animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <span className="text-sm font-semibold">{actionSuccessNotice}</span>
          </div>
          <button onClick={() => setActionSuccessNotice(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-2">
        <button
          onClick={() => setActiveTab('exam_schedule')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'exam_schedule'
              ? 'bg-sky-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <CalendarClock className="w-4 h-4" />
          <span>পরীক্ষার সময়সূচি ও তারিখ ব্যবস্থাপনা</span>
          <span className="bg-sky-100 text-sky-800 text-[10px] px-2 py-0.5 rounded-full font-black">
            {filteredExams.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('result_publication')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'result_publication'
              ? 'bg-purple-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <FileCheck2 className="w-4 h-4" />
          <span>ফলাফল প্রকাশনা নিয়ন্ত্রণ ও শিডিউল</span>
          <span className="bg-purple-100 text-purple-800 text-[10px] px-2 py-0.5 rounded-full font-black">
            গোপনীয়
          </span>
        </button>

        <button
          onClick={() => setActiveTab('govt_holidays')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'govt_holidays'
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>বাৎসরিক সরকারি ছুটির ক্যালেন্ডার</span>
          <span className="bg-emerald-100 text-emerald-800 text-[10px] px-2 py-0.5 rounded-full font-black">
            {holidayStats.totalCount} ছুটি ({holidayStats.totalDays} দিন)
          </span>
        </button>

        <button
          onClick={() => setActiveTab('weekly_policy')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'weekly_policy'
              ? 'bg-slate-800 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>সাপ্তাহিক ছুটি ও প্রাতিষ্ঠানিক পলিসি</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* ---------------- TAB 1: EXAM SCHEDULE MANAGEMENT ------------------------ */}
      {/* ========================================================================= */}
      {activeTab === 'exam_schedule' && (
        <div className="space-y-6">
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <div className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="পরীক্ষার নাম দিয়ে খুঁজুন..."
                  value={examSearch}
                  onChange={(e) => setExamSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setShowPrintExamCalendarModal(true)}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-200"
              >
                <Printer className="w-4 h-4 text-slate-600" />
                <span>ক্যালেন্ডার প্রিন্ট / PDF</span>
              </button>

              {isHeadteacher && (
                <button
                  onClick={openAddExamModal}
                  className="px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>নতুন পরীক্ষার সময়সূচি যোগ করুন</span>
                </button>
              )}
            </div>
          </div>

          {/* Exam Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredExams.map((exam) => {
              const isCancelled = exam.status === 'cancelled' || exam.isCancelled;
              const isPostponed = exam.status === 'postponed' || exam.isPostponed;
              const isPublished = exam.publicationStatus === 'published' || exam.isResultPublished;

              return (
                <div
                  key={exam.id}
                  className={`bg-white rounded-2xl border p-5 shadow-sm transition-all hover:shadow-md relative overflow-hidden flex flex-col justify-between ${
                    isCancelled
                      ? 'border-rose-200 bg-rose-50/20'
                      : isPostponed
                      ? 'border-amber-200 bg-amber-50/20'
                      : 'border-slate-200'
                  }`}
                >
                  {/* Top Header */}
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-mono font-bold bg-sky-100 text-sky-800 px-2 py-0.5 rounded">
                            সেশন {exam.session}
                          </span>
                          {isCancelled ? (
                            <span className="text-[10px] font-bold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Ban className="w-3 h-3" /> বাতিলকৃত
                            </span>
                          ) : isPostponed ? (
                            <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Clock className="w-3 h-3" /> স্থগিতকৃত
                            </span>
                          ) : (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                exam.status === 'ongoing'
                                  ? 'bg-emerald-100 text-emerald-800 animate-pulse'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {exam.status === 'ongoing' ? 'চলমান পরীক্ষা' : 'নির্ধারিত (Scheduled)'}
                            </span>
                          )}

                          {isPublished ? (
                            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> ফলাফল প্রকাশিত
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Lock className="w-3 h-3 text-slate-500" /> ফলাফল অপ্রকাশিত
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-slate-900 mt-2">{exam.nameBangla}</h3>
                        <p className="text-xs text-slate-500">{exam.nameEnglish}</p>
                      </div>

                      {/* History counter button */}
                      {(exam.changeHistory?.length || 0) > 0 && (
                        <button
                          onClick={() => setShowAuditHistoryModal(exam)}
                          title="তারিখ পরিবর্তনের ইতিহাস ও অডিট ট্রেইল দেখুন"
                          className="flex items-center gap-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded-lg border border-slate-200 transition"
                        >
                          <History className="w-3.5 h-3.5 text-sky-600" />
                          <span>{exam.changeHistory?.length}টি পরিবর্তন</span>
                        </button>
                      )}
                    </div>

                    {/* Cancellation Notice if cancelled */}
                    {isCancelled && (
                      <div className="mb-4 bg-rose-100/70 border border-rose-300 p-3 rounded-xl text-xs text-rose-900">
                        <p className="font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-rose-600" /> পরীক্ষা বাতিলের কারণ:
                        </p>
                        <p className="mt-1">{exam.cancellationReason || 'প্রশাসনিক নির্দেশনায় পরীক্ষা বাতিল করা হয়েছে।'}</p>
                        <p className="text-[10px] text-rose-700 mt-1">
                          তারিখ: {exam.cancellationDate ? formatDateDDMMYYYY(exam.cancellationDate) : ''} | অনুমোদনকারী: {exam.cancellationBy || 'প্রধান শিক্ষক'}
                        </p>
                      </div>
                    )}

                    {/* 10-Date Schedule Grid */}
                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100 mb-4">
                      <div>
                        <span className="text-slate-400 block text-[10px]">১. পরীক্ষা শুরুর তারিখ:</span>
                        <span className="font-bold text-slate-800 font-mono">{formatDateDDMMYYYY(exam.startDate)}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">২. পরীক্ষা সমাপ্তির তারিখ:</span>
                        <span className="font-bold text-slate-800 font-mono">{formatDateDDMMYYYY(exam.endDate)}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">৩. রুটিন প্রকাশের তারিখ:</span>
                        <span className="font-medium text-slate-700 font-mono">
                          {exam.routinePublicationDate ? formatDateDDMMYYYY(exam.routinePublicationDate) : 'নির্ধারিত হয়নি'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">৪. প্রবেশপত্র বিতরণ:</span>
                        <span className="font-medium text-slate-700 font-mono">
                          {exam.admitCardDistributionDate ? formatDateDDMMYYYY(exam.admitCardDistributionDate) : 'নির্ধারিত হয়নি'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">৫. নম্বর এন্ট্রি শুরু:</span>
                        <span className="font-medium text-slate-700 font-mono">
                          {exam.marksEntryStartDate ? formatDateDDMMYYYY(exam.marksEntryStartDate) : 'নির্ধারিত হয়নি'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">৬. নম্বর এন্ট্রি শেষ সময়সীমা:</span>
                        <span className="font-bold text-rose-700 font-mono">
                          {exam.marksEntryDeadline ? formatDateDDMMYYYY(exam.marksEntryDeadline) : 'নির্ধারিত হয়নি'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">৭. ফলাফল প্রস্তুতের তারিখ:</span>
                        <span className="font-medium text-slate-700 font-mono">
                          {exam.resultPreparationDate ? formatDateDDMMYYYY(exam.resultPreparationDate) : 'নির্ধারিত হয়নি'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">৮. ফলাফল প্রকাশের তারিখ:</span>
                        <span className="font-bold text-purple-700 font-mono">
                          {exam.resultPublicationDate ? formatDateDDMMYYYY(exam.resultPublicationDate) : 'নির্ধারিত হয়নি'}
                        </span>
                      </div>
                    </div>

                    {/* Classes Coverage */}
                    <div className="mb-4">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">
                        পরীক্ষার্থী শ্রেণি সমূহ ({exam.classes?.length || 0}টি শ্রেণি):
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {(exam.classes || []).map((cid) => {
                          const cname = classes.find((c) => c.id === cid)?.nameBangla || cid;
                          return (
                            <span key={cid} className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">
                              {cname}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setSelectedPubExamId(exam.id);
                          setActiveTab('result_publication');
                        }}
                        className="px-2.5 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg text-xs font-bold transition flex items-center gap-1 border border-purple-200"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        <span>ফলাফল শিডিউল</span>
                      </button>

                      <button
                        onClick={() => setShowAuditHistoryModal(exam)}
                        className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-medium transition flex items-center gap-1 border border-slate-200"
                      >
                        <History className="w-3.5 h-3.5 text-slate-500" />
                        <span>অডিট হিস্টোরি</span>
                      </button>
                    </div>

                    {isHeadteacher && !isCancelled && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openEditExamModal(exam)}
                          className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-bold transition"
                        >
                          তারিখ সম্পাদনা
                        </button>

                        <button
                          onClick={() => {
                            setShowCancelModal(exam);
                            setCancelReasonInput('');
                          }}
                          className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-bold transition border border-rose-200"
                        >
                          বাতিল
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ---------------- TAB 2: RESULT PUBLICATION CONTROL ---------------------- */}
      {/* ========================================================================= */}
      {activeTab === 'result_publication' && (
        <div className="space-y-6">
          {/* Privacy Security Banner */}
          <div className="bg-gradient-to-r from-purple-900 to-indigo-950 text-white p-5 rounded-2xl shadow-sm border border-purple-700/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-purple-500/30 rounded-xl text-purple-200">
                <Lock className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  ফলাফল প্রকাশনা নিয়ন্ত্রণ ও গোপনীয়তা নীতি
                  <span className="bg-amber-400 text-slate-950 text-[10px] px-2 py-0.5 rounded font-black uppercase">
                    Strict Confidentiality
                  </span>
                </h3>
                <p className="text-xs text-purple-200 mt-1 max-w-2xl leading-relaxed">
                  পরীক্ষার নম্বর বা গ্রেড সিস্টেমে এন্ট্রি করা হলেও, প্রধান শিক্ষকের সরাসরি ‘ফলাফল প্রকাশ করুন’ অনুমোদন ব্যতীত
                  শিক্ষার্থী বা অভিভাবক পোর্টালে ফলাফল সম্পূর্ণরূপে গোপন ও অপ্রকাশিত থাকে। শুধুমাত্র অনুমোদিত প্রকাশনাতেই তা দৃশ্যমান হয়।
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-purple-800/80 px-3.5 py-2 rounded-xl text-xs border border-purple-600">
              <span className="text-purple-300">পরীক্ষা নির্বাচন:</span>
              <select
                value={selectedPubExamId}
                onChange={(e) => setSelectedPubExamId(e.target.value)}
                className="bg-transparent font-bold text-amber-300 focus:outline-none cursor-pointer"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id} className="bg-slate-900 text-white">
                    {ex.nameBangla}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Detailed Selected Exam Publication Manager Card */}
          {(() => {
            const currentPubExam = exams.find((e) => e.id === selectedPubExamId) || exams[0];
            if (!currentPubExam) return null;

            const examResultsList = results.filter((r) => r.examId === currentPubExam.id);
            const isPublished = currentPubExam.publicationStatus === 'published' || currentPubExam.isResultPublished;
            const isPostponed = currentPubExam.publicationStatus === 'postponed' || currentPubExam.isPostponed;

            return (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b pb-5">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded">
                        সেশন {currentPubExam.session}
                      </span>
                      {isPublished ? (
                        <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ফলাফল প্রকাশিত (Published to Students & Guardians)
                        </span>
                      ) : isPostponed ? (
                        <span className="text-xs font-bold bg-amber-100 text-amber-900 px-3 py-1 rounded-full flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-amber-600" />
                          ফলাফল প্রকাশনা স্থগিত (Postponed)
                        </span>
                      ) : (
                        <span className="text-xs font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full flex items-center gap-1.5">
                          <Lock className="w-4 h-4 text-slate-500" />
                          খসড়া / অপেক্ষমান (Draft - Not Visible to Students)
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl font-bold text-slate-900">{currentPubExam.nameBangla}</h2>
                    <p className="text-xs text-slate-500">{currentPubExam.nameEnglish}</p>
                  </div>

                  {/* Actions for Headteacher */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => setShowPreviewResultsModal(currentPubExam)}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-200"
                    >
                      <Eye className="w-4 h-4 text-purple-700" />
                      <span>ফলাফল প্রিভিউ দেখুন ({examResultsList.length})</span>
                    </button>

                    {isHeadteacher && !isPublished && (
                      <button
                        onClick={() => setShowPublishConfirmModal(currentPubExam)}
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
                      >
                        <Unlock className="w-4 h-4" />
                        <span>ফলাফল উন্মুক্ত করুন (Publish Results)</span>
                      </button>
                    )}

                    {isHeadteacher && isPublished && (
                      <button
                        onClick={() => setShowPostponeModal(currentPubExam)}
                        className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-amber-300"
                      >
                        <Clock className="w-4 h-4" />
                        <span>ফলাফল স্থগিত করুন (Postpone)</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Status Timeline & Dates */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-bold block uppercase">নম্বর এন্ট্রি শেষ সময়সীমা</span>
                    <span className="text-sm font-bold text-slate-800 font-mono mt-1 block">
                      {currentPubExam.marksEntryDeadline ? formatDateDDMMYYYY(currentPubExam.marksEntryDeadline) : 'নির্ধারিত হয়নি'}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-bold block uppercase">ফলাফল প্রস্তুতের তারিখ</span>
                    <span className="text-sm font-bold text-slate-800 font-mono mt-1 block">
                      {currentPubExam.resultPreparationDate ? formatDateDDMMYYYY(currentPubExam.resultPreparationDate) : 'নির্ধারিত হয়নি'}
                    </span>
                  </div>

                  <div className="bg-purple-50 p-4 rounded-xl border border-purple-100">
                    <span className="text-[10px] text-purple-700 font-bold block uppercase">প্রকাশনার শিডিউল তারিখ</span>
                    <span className="text-sm font-bold text-purple-900 font-mono mt-1 block">
                      {currentPubExam.resultPublicationDate ? formatDateDDMMYYYY(currentPubExam.resultPublicationDate) : 'নির্ধারিত হয়নি'}
                    </span>
                  </div>

                  <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
                    <span className="text-[10px] text-emerald-700 font-bold block uppercase">প্রস্তুতকৃত ফলাফল রেকর্ড</span>
                    <span className="text-sm font-bold text-emerald-900 font-mono mt-1 block">
                      {examResultsList.length} জন শিক্ষার্থীর নম্বর
                    </span>
                  </div>
                </div>

                {/* Publication Audit History Table */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <History className="w-4 h-4 text-purple-700" />
                    ফলাফল প্রকাশনা অনুমোদন ও পরিবর্তন ইতিহাস (Publication History Log)
                  </h4>

                  {(currentPubExam.publicationHistory?.length || 0) === 0 ? (
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                      এখনও এই পরীক্ষার কোনো প্রকাশনা ইতিহাস নেই। ফলাফল প্রকাশের পর এখানে পূর্ণ বিবরণ সংরক্ষিত হবে।
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                          <tr>
                            <th className="p-3">তারিখ ও সময়</th>
                            <th className="p-3">অবস্থা</th>
                            <th className="p-3">অনুমোদনকারী</th>
                            <th className="p-3">কারণ / প্রাতিষ্ঠানিক মন্তব্য</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {currentPubExam.publicationHistory?.map((h) => (
                            <tr key={h.id} className="hover:bg-slate-50/80">
                              <td className="p-3 font-mono text-slate-600">{formatDateDDMMYYYY(h.timestamp)}</td>
                              <td className="p-3">
                                <span
                                  className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                    h.status === 'published'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : h.status === 'postponed'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-slate-100 text-slate-800'
                                  }`}
                                >
                                  {h.status.toUpperCase()}
                                </span>
                              </td>
                              <td className="p-3 font-bold text-slate-800">{h.authorizedBy}</td>
                              <td className="p-3 text-slate-600">{h.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ========================================================================= */}
      {/* ---------------- TAB 3: YEARLY GOVERNMENT HOLIDAY CALENDAR -------------- */}
      {/* ========================================================================= */}
      {activeTab === 'govt_holidays' && (
        <div className="space-y-6">
          {/* Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">মোট ছুটি</span>
              <span className="text-xl font-black text-slate-900 mt-0.5 block">{holidayStats.totalCount}টি</span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">মোট বন্ধের দিন</span>
              <span className="text-xl font-black text-emerald-700 mt-0.5 block">{holidayStats.totalDays} দিন</span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">সরকারি সাধারণ ছুটি</span>
              <span className="text-xl font-black text-blue-700 mt-0.5 block">{holidayStats.govtCount}টি</span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">ধর্মীয় উৎসব ছুটি</span>
              <span className="text-xl font-black text-amber-700 mt-0.5 block">{holidayStats.religiousCount}টি</span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">জাতীয় দিবস সমূহ</span>
              <span className="text-xl font-black text-rose-700 mt-0.5 block">{holidayStats.nationalCount}টি</span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">বিদ্যালয়ের অবকাশ</span>
              <span className="text-xl font-black text-purple-700 mt-0.5 block">{holidayStats.schoolCount}টি</span>
            </div>
          </div>

          {/* Controls & Filter Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 flex-wrap">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="ছুটির নাম দিয়ে খুঁজুন..."
                  value={holidaySearchQuery}
                  onChange={(e) => setHolidaySearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <select
                value={holidayCategoryFilter}
                onChange={(e) => setHolidayCategoryFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="all">সব ক্যাটাগরি (All Categories)</option>
                <option value="government">সরকারি সাধারণ ছুটি</option>
                <option value="religious">ধর্মীয় উৎসব ছুটি</option>
                <option value="national">জাতীয় দিবস</option>
                <option value="school">বিদ্যালয় অবকাশ</option>
                <option value="emergency">জরুরি ছুটি / প্রাকৃতিক দুর্যোগ</option>
                <option value="other">অন্যান্য</option>
              </select>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => window.print()}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-200"
              >
                <Printer className="w-4 h-4 text-slate-600" />
                <span>প্রিন্ট / PDF</span>
              </button>

              <button
                onClick={() => setShowUploadDocModal(true)}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-200"
              >
                <Upload className="w-4 h-4 text-slate-600" />
                <span>সরকারি পরিপত্র আপলোড</span>
              </button>

              {isHeadteacher && (
                <>
                  <button
                    onClick={handleImportOfficialGazette}
                    disabled={isImportingGazette}
                    className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-emerald-300 disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>{isImportingGazette ? 'আমদানি হচ্ছে...' : 'সরকারি গেজেট ২০২৬ ছুটির তালিকা আমদানি'}</span>
                  </button>

                  <button
                    onClick={openAddHolidayModal}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>নতুন ছুটি যোগ করুন</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Uploaded Circular Documents Section if any */}
          {holidayDocuments.length > 0 && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-emerald-700" />
                সংযুক্ত সরকারি ছুটির অফিশিয়াল গেজেট ও পরিপত্র ফাইল ({holidayDocuments.length}টি)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {holidayDocuments.map((doc) => (
                  <div key={doc.id} className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
                        <FileCheck2 className="w-5 h-5 flex-shrink-0" />
                      </div>
                      <div className="overflow-hidden">
                        <p className="text-xs font-bold text-slate-800 truncate" title={doc.title}>
                          {doc.title}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {doc.fileName} • {doc.gazetteNumber ? `স্মারক: ${doc.gazetteNumber}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <a
                        href={doc.fileData}
                        download={doc.fileName}
                        className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded-lg transition"
                        title="ডকুমেন্ট ডাউনলোড"
                      >
                        <FileDown className="w-4 h-4" />
                      </a>
                      {isHeadteacher && (
                        <button
                          onClick={async () => {
                            if (confirm('আপনি কি এই পরিপত্রটি মুছে ফেলতে চান?')) {
                              await deleteHolidayDocument(doc.id);
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition"
                          title="মুছে ফেলুন"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Holidays List Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="p-3.5">ছুটির বিবরণ ও শিরোনাম</th>
                    <th className="p-3.5">ক্যাটাগরি</th>
                    <th className="p-3.5">শুরুর তারিখ</th>
                    <th className="p-3.5">সমাপ্তির তারিখ</th>
                    <th className="p-3.5 text-center">মোট দিন</th>
                    <th className="p-3.5">সরকারি গেজেট / রেফারেন্স</th>
                    {isHeadteacher && <th className="p-3.5 text-right">কার্যক্রম</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredHolidays.map((holiday) => {
                    const catBadge =
                      holiday.category === 'government'
                        ? 'bg-blue-100 text-blue-800'
                        : holiday.category === 'religious'
                        ? 'bg-amber-100 text-amber-800'
                        : holiday.category === 'national'
                        ? 'bg-rose-100 text-rose-800'
                        : holiday.category === 'school'
                        ? 'bg-purple-100 text-purple-800'
                        : 'bg-slate-100 text-slate-800';

                    return (
                      <tr key={holiday.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-3.5">
                          <p className="font-bold text-slate-900 text-xs sm:text-sm">{holiday.titleBangla}</p>
                          <p className="text-[11px] text-slate-500">{holiday.titleEnglish}</p>
                          {holiday.description && (
                            <p className="text-[10px] text-slate-400 mt-0.5">{holiday.description}</p>
                          )}
                        </td>
                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${catBadge}`}>
                            {holiday.category === 'government'
                              ? 'সরকারি ছুটি'
                              : holiday.category === 'religious'
                              ? 'ধর্মীয় ছুটি'
                              : holiday.category === 'national'
                              ? 'জাতীয় দিবস'
                              : holiday.category === 'school'
                              ? 'বিদ্যালয় অবকাশ'
                              : holiday.category}
                          </span>
                        </td>
                        <td className="p-3.5 font-mono text-slate-700 font-medium">
                          {formatDateDDMMYYYY(holiday.startDate)}
                        </td>
                        <td className="p-3.5 font-mono text-slate-700 font-medium">
                          {formatDateDDMMYYYY(holiday.endDate)}
                        </td>
                        <td className="p-3.5 text-center">
                          <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded font-mono">
                            {holiday.totalDays} দিন
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-500 text-[11px] max-w-xs truncate" title={holiday.officialGazetteRef}>
                          {holiday.officialGazetteRef || 'শিক্ষা মন্ত্রণালয় শিক্ষাপঞ্জি'}
                        </td>
                        {isHeadteacher && (
                          <td className="p-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => openEditHolidayModal(holiday)}
                                className="p-1.5 text-sky-700 hover:bg-sky-50 rounded-lg transition"
                                title="সম্পাদনা"
                              >
                                সম্পাদনা
                              </button>
                              <button
                                onClick={() => handleDeleteHolidayConfirm(holiday.id, holiday.titleBangla)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title="মুছে ফেলুন"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ---------------- TAB 4: WEEKLY HOLIDAY & POLICY ------------------------- */}
      {/* ========================================================================= */}
      {activeTab === 'weekly_policy' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div className="border-b pb-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              সাপ্তাহিক ছুটি ও প্রাতিষ্ঠানিক ক্যালেন্ডার নীতিমালা
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              বাংলাদেশ শিক্ষা মন্ত্রণালয় ও প্রাথমিক/মাধ্যমিক শিক্ষা অধিদপ্তরের নির্দেশনামূলক সাপ্তাহিক ছুটির রূপরেখা
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-2">
                  সাপ্তাহিক ছুটির দিন নির্বাচন (Weekly Holidays):
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {['Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'].map((day) => {
                    const isChecked = policyDays.includes(day);
                    const dayBn: Record<string, string> = {
                      Friday: 'শুক্রবার (Friday - ডিফল্ট ছুটি)',
                      Saturday: 'শনিবার (Saturday)',
                      Sunday: 'রবিবার (Sunday)',
                      Monday: 'সোমবার (Monday)',
                      Tuesday: 'মঙ্গলবার (Tuesday)',
                      Wednesday: 'বুধবার (Wednesday)',
                      Thursday: 'বৃহস্পতিবার (Thursday)',
                    };

                    return (
                      <label
                        key={day}
                        className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition ${
                          isChecked ? 'bg-sky-50 border-sky-300 font-bold text-sky-950' : 'bg-slate-50 border-slate-200 text-slate-600'
                        } ${!isHeadteacher ? 'opacity-70 cursor-not-allowed' : ''}`}
                      >
                        <input
                          type="checkbox"
                          disabled={!isHeadteacher}
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setPolicyDays([...policyDays, day]);
                            } else {
                              if (policyDays.length === 1) {
                                alert('কমপক্ষে একটি সাপ্তাহিক ছুটির দিন নির্ধারণ করতে হবে!');
                                return;
                              }
                              setPolicyDays(policyDays.filter((d) => d !== day));
                            }
                          }}
                          className="rounded text-sky-600 focus:ring-sky-500 cursor-pointer"
                        />
                        <span>{dayBn[day]}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  প্রাতিষ্ঠানিক পলিসি নোট ও প্রশাসনিক নোটিশ:
                </label>
                <textarea
                  disabled={!isHeadteacher}
                  rows={4}
                  value={policyNoteInput}
                  onChange={(e) => setPolicyNoteInput(e.target.value)}
                  className="w-full p-3 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:bg-slate-50"
                />
              </div>

              {isHeadteacher && (
                <button
                  onClick={handleSaveWeeklyPolicy}
                  disabled={isSavingPolicy}
                  className="px-5 py-2.5 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold transition shadow-sm disabled:opacity-50"
                >
                  {isSavingPolicy ? 'সংরক্ষণ হচ্ছে...' : 'সাপ্তাহিক পলিসি সংরক্ষণ করুন'}
                </button>
              )}
            </div>

            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Info className="w-4 h-4 text-sky-700" />
                বর্তমান কার্যকর প্রাতিষ্ঠানিক ক্যালেন্ডার রুলস
              </h3>

              <div className="space-y-2.5 text-xs text-slate-700">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <b>সাপ্তাহিক ছুটি:</b> প্রতি <b>{policyDays.join(', ')}</b> প্রাতিষ্ঠানিক পূর্ণ দিবস সাপ্তাহিক ছুটি হিসেবে গণ্য হবে।
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <b>হাজিরা ও অটো-অনুপস্থিতি:</b> ছুটির দিনসমূহে কোনো শিক্ষার্থী বা শিক্ষকের অনুপস্থিত রেকর্ড স্বয়ংক্রিয়ভাবে তৈরি হবে না।
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <b>মাসিক কার্যদিবস গণনা:</b> মাসিক রিপোর্ট তৈরির সময় সাপ্তাহিক ছুটি ও অনুমোদিত সরকারি ছুটির দিনগুলো মোট কার্যদিবসের হর (Denominator) থেকে স্বয়ংক্রিয়ভাবে বাদ দেওয়া হয়।
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <b>পলিসি নিয়ন্ত্রক:</b> শুধুমাত্র বিদ্যালয়ের প্রধান শিক্ষক (Md. Sohel Rana) এই পলিসি পরিবর্তন করতে পারেন।
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ---------------- MODALS & POPUPS ---------------------------------------- */}
      {/* ========================================================================= */}

      {/* 1. ADD / EDIT EXAM MODAL */}
      {(showAddExamModal || showEditExamModal) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {showEditExamModal ? 'পরীক্ষার সময়সূচি ও তারিখ সম্পাদনা' : 'নতুন পরীক্ষার সময়সূচি যোগ'}
                </h3>
                <p className="text-xs text-slate-500">১০-দফা পূর্ণাঙ্গ তারিখ ও এনসিটিবি শিক্ষাবর্ষ নিয়ন্ত্রণ</p>
              </div>
              <button
                onClick={() => {
                  setShowAddExamModal(false);
                  setShowEditExamModal(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Warning Message if any */}
            {validationWarning && (
              <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>{validationWarning}</span>
              </div>
            )}

            {/* Overlap override prompt */}
            {overlapWarningInfo?.overlap && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 space-y-2">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  সময়সূচি সমাপতন (Overlap Detected):
                </p>
                <p>অন্য একটি পরীক্ষার সাথে তারিখের সমাপতন পাওয়া গেছে। প্রধান শিক্ষকের অনুমতি সাপেক্ষে ওভাররাইড করতে পারেন।</p>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowOverlapOverride}
                    onChange={(e) => setAllowOverlapOverride(e.target.checked)}
                    className="rounded text-amber-600"
                  />
                  <span>প্রধান শিক্ষক হিসেবে এই সমাপতন অনুমোদন করছি</span>
                </label>
                {allowOverlapOverride && (
                  <input
                    type="text"
                    placeholder="অনুমোদনের সুনির্দিষ্ট কারণ লিখুন..."
                    value={overlapOverrideReason}
                    onChange={(e) => setOverlapOverrideReason(e.target.value)}
                    className="w-full p-2 border border-amber-300 rounded-lg text-xs bg-white"
                  />
                )}
              </div>
            )}

            {/* Holiday conflict override prompt */}
            {holidayConflictInfo?.conflict && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 space-y-2">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  সরকারি ছুটির দিনে শিডিউল (Holiday Collision):
                </p>
                <p>ফলাফল প্রকাশের তারিখ সরকারি ছুটির দিনে পড়েছে। ওভাররাইড করতে অনুমোদন কারণ প্রদান করুন।</p>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowHolidayOverride}
                    onChange={(e) => setAllowHolidayOverride(e.target.checked)}
                    className="rounded text-amber-600"
                  />
                  <span>সরকারি ছুটির দিনেও প্রকাশনা অনুমোদন করছি</span>
                </label>
                {allowHolidayOverride && (
                  <input
                    type="text"
                    placeholder="ছুটির দিনে প্রকাশনার বিশেষ কারণ লিখুন..."
                    value={holidayOverrideReason}
                    onChange={(e) => setHolidayOverrideReason(e.target.value)}
                    className="w-full p-2 border border-amber-300 rounded-lg text-xs bg-white"
                  />
                )}
              </div>
            )}

            <form onSubmit={showEditExamModal ? handleUpdateExam : handleCreateExam} className="space-y-4">
              {/* Presets and Name */}
              {!showEditExamModal && (
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">পরীক্ষার নাম নির্বাচন (Preset):</label>
                  <select
                    value={formExamNamePreset}
                    onChange={(e) => handleExamPresetChange(e.target.value)}
                    className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium"
                  >
                    <option value="১ম সাময়িক পরীক্ষা">১ম সাময়িক পরীক্ষা (1st Terminal)</option>
                    <option value="২য় সাময়িক পরীক্ষা">২য় সাময়িক পরীক্ষা (2nd Terminal)</option>
                    <option value="অর্ধ-বার্ষিক পরীক্ষা">অর্ধ-বার্ষিক পরীক্ষা (Half-Yearly)</option>
                    <option value="প্রাক-নির্বাচনী পরীক্ষা">প্রাক-নির্বাচনী পরীক্ষা (Pre-test)</option>
                    <option value="বার্ষিক ও চূড়ান্ত পরীক্ষা">বার্ষিক ও চূড়ান্ত পরীক্ষা (Annual / Final)</option>
                    <option value="মডেল টেস্ট পরীক্ষা">মডেল টেস্ট পরীক্ষা (Model Test)</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">পরীক্ষার নাম (বাংলা):</label>
                  <input
                    type="text"
                    required
                    value={formNameBangla}
                    onChange={(e) => setFormNameBangla(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">পরীক্ষার নাম (English):</label>
                  <input
                    type="text"
                    value={formNameEnglish}
                    onChange={(e) => setFormNameEnglish(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* 10 Dates Grid */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/60 space-y-3">
                <span className="text-[11px] font-bold text-slate-700 block uppercase">
                  পরীক্ষার সময়সূচির ১০-দফা তারিখসমূহ:
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">১. পরীক্ষা শুরুর তারিখ:</label>
                    <input
                      type="date"
                      required
                      value={formStartDate}
                      onChange={(e) => setFormStartDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">২. পরীক্ষা সমাপ্তির তারিখ:</label>
                    <input
                      type="date"
                      required
                      value={formEndDate}
                      onChange={(e) => setFormEndDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">৩. রুটিন প্রকাশের তারিখ:</label>
                    <input
                      type="date"
                      value={formRoutinePubDate}
                      onChange={(e) => setFormRoutinePubDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">৪. প্রবেশপত্র বিতরণের তারিখ:</label>
                    <input
                      type="date"
                      value={formAdmitCardDate}
                      onChange={(e) => setFormAdmitCardDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">৫. নম্বর এন্ট্রি শুরু:</label>
                    <input
                      type="date"
                      value={formMarksStartDate}
                      onChange={(e) => setFormMarksStartDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-rose-700 block mb-1">৬. নম্বর এন্ট্রি শেষ সময়সীমা:</label>
                    <input
                      type="date"
                      value={formMarksDeadline}
                      onChange={(e) => setFormMarksDeadline(e.target.value)}
                      className="w-full p-2 text-xs border border-rose-300 rounded-xl bg-white text-rose-900 font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">৭. ফলাফল প্রস্তুতের তারিখ:</label>
                    <input
                      type="date"
                      value={formResultPrepDate}
                      onChange={(e) => setFormResultPrepDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-purple-700 block mb-1">৮. ফলাফল প্রকাশের তারিখ:</label>
                    <input
                      type="date"
                      value={formResultPubDate}
                      onChange={(e) => setFormResultPubDate(e.target.value)}
                      className="w-full p-2 text-xs border border-purple-300 rounded-xl bg-white text-purple-900 font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Edit Mode Change Reason Requirement */}
              {showEditExamModal && (
                <div>
                  <label className="text-xs font-bold text-rose-800 block mb-1">
                    তারিখ বা সময়সূচি পরিবর্তনের কারণ (অডিট ট্রেইল সংরক্ষণের জন্য বাধ্যতামূলক):
                  </label>
                  <textarea
                    required
                    rows={2}
                    placeholder="যেমন: শিক্ষা মন্ত্রণালয়ের নতুন নোটিশ বা প্রাকৃতিক কারণে রুটিন পুনর্নির্ধারণ..."
                    value={formChangeReason}
                    onChange={(e) => setFormChangeReason(e.target.value)}
                    className="w-full p-2 text-xs border border-rose-300 rounded-xl focus:ring-2 focus:ring-rose-500 bg-rose-50/30"
                  />
                </div>
              )}

              {/* Class Selection */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">পরীক্ষার্থী শ্রেণি সমূহ:</label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-xs">
                  {classes.map((cls) => {
                    const isChecked = formClasses.includes(cls.id);
                    return (
                      <label key={cls.id} className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormClasses([...formClasses, cls.id]);
                            } else {
                              setFormClasses(formClasses.filter((c) => c !== cls.id));
                            }
                          }}
                          className="rounded text-sky-600"
                        />
                        <span className="truncate">{cls.nameBangla}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddExamModal(false);
                    setShowEditExamModal(null);
                  }}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-sky-700 text-white rounded-xl text-xs font-bold hover:bg-sky-800 shadow-sm"
                >
                  {showEditExamModal ? 'পরিবর্তন সংরক্ষণ করুন' : 'সময়সূচি তৈরি করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. CANCEL EXAM MODAL */}
      {showCancelModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2.5 bg-rose-100 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">পরীক্ষা বাতিলকরণ নিশ্চিতকরণ</h3>
                <p className="text-xs text-slate-500">{showCancelModal.nameBangla}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              আপনি কি নিশ্চিত যে এই পরীক্ষাটি বাতিল করতে চান? বাতিলকৃত পরীক্ষার নম্বর এন্ট্রি ও ফলাফল প্রকাশনা স্বয়ংক্রিয়ভাবে বন্ধ থাকবে।
            </p>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                বাতিলকরণের কারণ (বাধ্যতামূলক):
              </label>
              <textarea
                required
                rows={3}
                placeholder="বাতিলকরণের প্রশাসনিক কারণ উল্লেখ করুন..."
                value={cancelReasonInput}
                onChange={(e) => setCancelReasonInput(e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowCancelModal(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
              >
                ফিরে যান
              </button>
              <button
                onClick={handleConfirmCancelExam}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm"
              >
                হ্যাঁ, বাতিল নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. AUDIT HISTORY MODAL */}
      {showAuditHistoryModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <History className="w-5 h-5 text-sky-700" />
                  তারিখ পরিবর্তনের ইতিহাস ও অডিট ট্রেইল
                </h3>
                <p className="text-xs text-slate-500">{showAuditHistoryModal.nameBangla}</p>
              </div>
              <button onClick={() => setShowAuditHistoryModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-3 pr-1">
              {(showAuditHistoryModal.changeHistory?.length || 0) === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  এখনও এই পরীক্ষার কোনো তারিখ পরিবর্তন বা সংশোধন রেকর্ড করা হয়নি।
                </div>
              ) : (
                showAuditHistoryModal.changeHistory?.map((log) => (
                  <div key={log.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sky-900 bg-sky-100 px-2 py-0.5 rounded text-[10px]">
                        {log.fieldNameBangla || log.field}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {formatDateDDMMYYYY(log.timestamp)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-slate-700 font-mono text-[11px]">
                      <span className="line-through text-slate-400">{log.oldValue || '(খালি)'}</span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                      <span className="font-bold text-emerald-700">{log.newValue || '(খালি)'}</span>
                    </div>

                    <p className="text-slate-600 text-[11px]">
                      <b>কারণ:</b> {log.reason}
                    </p>
                    <p className="text-slate-400 text-[10px]">
                      পরিবর্তনকারী: {log.changedBy}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t text-right">
              <button
                onClick={() => setShowAuditHistoryModal(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. PREVIEW RESULTS BEFORE PUBLISHING MODAL */}
      {showPreviewResultsModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Eye className="w-5 h-5 text-purple-700" />
                  ফলাফল পূর্বরূপ ও প্রশাসনিক যাচাইকরণ (Result Preview)
                </h3>
                <p className="text-xs text-slate-500">{showPreviewResultsModal.nameBangla}</p>
              </div>
              <button onClick={() => setShowPreviewResultsModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const resList = results.filter((r) => r.examId === showPreviewResultsModal.id);
              return (
                <div className="overflow-y-auto flex-1">
                  {resList.length === 0 ? (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      এই পরীক্ষার জন্য এখনও কোনো নম্বর এন্ট্রি বা ফলাফল প্রস্তুত করা হয়নি।
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                          <tr>
                            <th className="p-3">রোল</th>
                            <th className="p-3">শিক্ষার্থীর নাম</th>
                            <th className="p-3">শ্রেণি ও শাখা</th>
                            <th className="p-3 text-center">মোট নম্বর</th>
                            <th className="p-3 text-center">জিপিএ (GPA)</th>
                            <th className="p-3 text-center">গ্রেড</th>
                            <th className="p-3 text-center">অবস্থা</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {resList.map((r) => {
                            const clsName = classes.find((c) => c.id === r.classId)?.nameBangla || r.classId;
                            return (
                              <tr key={r.id} className="hover:bg-slate-50">
                                <td className="p-3 font-mono font-bold text-slate-800">{r.rollNo}</td>
                                <td className="p-3 font-bold text-slate-900">{r.studentNameBangla}</td>
                                <td className="p-3 text-slate-600">{clsName} ({r.section})</td>
                                <td className="p-3 text-center font-mono font-bold text-slate-800">{r.totalMarks}</td>
                                <td className="p-3 text-center font-mono font-bold text-purple-700">{r.gpa.toFixed(2)}</td>
                                <td className="p-3 text-center font-bold text-slate-800">{r.grade}</td>
                                <td className="p-3 text-center">
                                  <span
                                    className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                      r.passStatus ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    {r.passStatus ? 'উত্তীর্ণ' : 'অনুত্তীর্ণ'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="pt-3 border-t flex items-center justify-between">
              <span className="text-xs text-slate-500">
                মোট পরীক্ষার্থী: {results.filter((r) => r.examId === showPreviewResultsModal.id).length} জন
              </span>
              <button
                onClick={() => setShowPreviewResultsModal(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. PUBLISH RESULTS CONFIRMATION MODAL */}
      {showPublishConfirmModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-emerald-600">
              <div className="p-2.5 bg-emerald-100 rounded-xl">
                <Unlock className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ফলাফল প্রকাশনা অনুমোদন</h3>
                <p className="text-xs text-slate-500">{showPublishConfirmModal.nameBangla}</p>
              </div>
            </div>

            <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs text-emerald-950 space-y-1.5">
              <p className="font-bold">গুরুত্বপূর্ণ অনুমোদন:</p>
              <p>
                অনুমোদনের পর ফলাফল শিক্ষার্থী এবং তাদের অভিভাবক পোর্টালে সরাসরি উন্মুক্ত হবে এবং রেজাল্ট কার্ড দৃশ্যমান হবে।
              </p>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                প্রকাশনা অনুমোদন মন্তব্য / রেফারেন্স:
              </label>
              <textarea
                rows={2}
                value={publishReasonInput}
                onChange={(e) => setPublishReasonInput(e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={broadcastNotification}
                onChange={(e) => setBroadcastNotification(e.target.checked)}
                className="rounded text-emerald-600"
              />
              <span>শিক্ষক ও অভিভাবকদের সিস্টেমে ইন-অ্যাপ / এসএমএস নোটিফিকেশন পাঠান</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowPublishConfirmModal(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
              >
                বাতিল
              </button>
              <button
                onClick={handlePublishResults}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-sm"
              >
                হ্যাঁ, প্রকাশ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. POSTPONE RESULTS MODAL */}
      {showPostponeModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="p-2.5 bg-amber-100 rounded-xl">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ফলাফল প্রকাশ স্থগিতকরণ</h3>
                <p className="text-xs text-slate-500">{showPostponeModal.nameBangla}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              ফলাফল স্থগিত করলে শিক্ষার্থী ও অভিভাবক পোর্টাল থেকে ফলাফল পুনরায় গোপন করা হবে। পরবর্তীতে যে কোনো সময় পুনরায় উন্মুক্ত করা যাবে।
            </p>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                স্থগিতকরণের সুনির্দিষ্ট কারণ (বাধ্যতামূলক):
              </label>
              <textarea
                required
                rows={3}
                placeholder="যেমন: উত্তরপত্র পুনর্নিরীক্ষণ বা বিশেষ প্রশাসনিক সমন্বয়..."
                value={postponeReasonInput}
                onChange={(e) => setPostponeReasonInput(e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowPostponeModal(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
              >
                ফিরে যান
              </button>
              <button
                onClick={handlePostponeResults}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-sm"
              >
                স্থগিত নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. ADD / EDIT HOLIDAY MODAL */}
      {(showAddHolidayModal || showEditHolidayModal) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {showEditHolidayModal ? 'সরকারি ছুটির তথ্য সম্পাদনা' : 'নতুন সরকারি ছুটি অন্তর্ভুক্তি'}
                </h3>
                <p className="text-xs text-slate-500">বাংলাদেশ সরকারের বাৎসরিক ছুটির গেজেট তালিকা</p>
              </div>
              <button
                onClick={() => {
                  setShowAddHolidayModal(false);
                  setShowEditHolidayModal(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHoliday} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">ছুটির শিরোনাম (বাংলা):</label>
                <input
                  type="text"
                  required
                  placeholder="যেমন: স্বাধীনতা ও জাতীয় দিবস"
                  value={holTitleBangla}
                  onChange={(e) => setHolTitleBangla(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">ছুটির শিরোনাম (English):</label>
                <input
                  type="text"
                  placeholder="e.g. Independence & National Day"
                  value={holTitleEnglish}
                  onChange={(e) => setHolTitleEnglish(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">শুরুর তারিখ:</label>
                  <input
                    type="date"
                    required
                    value={holStartDate}
                    onChange={(e) => setHolStartDate(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">সমাপ্তির তারিখ:</label>
                  <input
                    type="date"
                    required
                    value={holEndDate}
                    onChange={(e) => setHolEndDate(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">ছুটির ক্যাটাগরি:</label>
                <select
                  value={holCategory}
                  onChange={(e) => setHolCategory(e.target.value as HolidayCategory)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="government">সরকারি সাধারণ ছুটি</option>
                  <option value="religious">ধর্মীয় উৎসব ছুটি</option>
                  <option value="national">জাতীয় দিবস</option>
                  <option value="school">বিদ্যালয় অবকাশ</option>
                  <option value="emergency">জরুরি ছুটি / প্রাকৃতিক দুর্যোগ</option>
                  <option value="other">অন্যান্য</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">সরকারি গেজেট / পরিপত্র রেফারেন্স:</label>
                <input
                  type="text"
                  placeholder="যেমন: জনপ্রশাসন মন্ত্রণালয় প্রজ্ঞাপন নং ০৫.০০.০০০০..."
                  value={holGazetteRef}
                  onChange={(e) => setHolGazetteRef(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">বিবরণ / নির্দেশনা:</label>
                <textarea
                  rows={2}
                  placeholder="ছুটির নিয়মাবলি বা জাতীয় পতাকা উত্তোলন নির্দেশনা..."
                  value={holDescription}
                  onChange={(e) => setHolDescription(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div className="pt-3 border-t flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddHolidayModal(false);
                    setShowEditHolidayModal(null);
                  }}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-sm"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. UPLOAD OFFICIAL CIRCULAR DOCUMENT MODAL */}
      {showUploadDocModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">সরকারি ছুটির পরিপত্র / গেজেট আপলোড</h3>
                <p className="text-xs text-slate-500">PDF বা ছবি ফরম্যাটের অফিসিয়াল নথি সংরক্ষণ</p>
              </div>
              <button onClick={() => setShowUploadDocModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadCircularDoc} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">পরিপত্রের শিরোনাম:</label>
                <input
                  type="text"
                  required
                  placeholder="যেমন: সরকারি ছুটি তালিকা গেজেট ২০২৬"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">গেজেট / পরিপত্র স্মারক নং:</label>
                <input
                  type="text"
                  placeholder="স্মারক নং: ০৫.০০.০০০০.১৭৩.০৮.০১২..."
                  value={docGazetteNo}
                  onChange={(e) => setDocGazetteNo(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">ফাইল নির্বাচন (PDF / Image):</label>
                <input
                  type="file"
                  required
                  accept=".pdf,image/*"
                  onChange={handleFileChange}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
                />
              </div>

              <div className="pt-3 border-t flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUploadDocModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-sm"
                >
                  আপলোড করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 9. PRINTABLE EXAM CALENDAR MODAL */}
      {showPrintExamCalendarModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b pb-3 print:hidden">
              <h3 className="text-base font-bold text-slate-900">
                বাৎসরিক পরীক্ষা সময়সূচি ও একাডেমিক ক্যালেন্ডার ২০২৬
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 bg-sky-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <Printer className="w-4 h-4" /> প্রিন্ট করুন
                </button>
                <button onClick={() => setShowPrintExamCalendarModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-4 border rounded-xl bg-white print:border-none print:p-0">
              {/* Header */}
              <div className="text-center border-b pb-4 mb-4">
                <h1 className="text-xl font-black text-slate-900 font-serif">{schoolInfo.nameBangla}</h1>
                <p className="text-xs text-slate-600 font-medium">
                  {schoolInfo.addressBangla} | স্কুল কোড: {schoolInfo.schoolCode} | EMIS: {schoolInfo.emisCode}
                </p>
                <h2 className="text-sm font-bold text-sky-900 mt-2 bg-sky-50 py-1 rounded">
                  বাৎসরিক পরীক্ষা সময়সূচি ও ফলাফল প্রকাশের ক্যালেন্ডার – সেশন ২০২৬
                </h2>
              </div>

              {/* Table */}
              <table className="w-full text-left text-xs border border-slate-200">
                <thead className="bg-slate-100 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-2 border-r">পরীক্ষার নাম</th>
                    <th className="p-2 border-r">পরীক্ষা শুরু</th>
                    <th className="p-2 border-r">পরীক্ষা শেষ</th>
                    <th className="p-2 border-r">রুটিন প্রকাশ</th>
                    <th className="p-2 border-r">প্রবেশপত্র বিতরণ</th>
                    <th className="p-2 border-r">নম্বর এন্ট্রি শেষ</th>
                    <th className="p-2">ফলাফল প্রকাশ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredExams.map((ex) => (
                    <tr key={ex.id}>
                      <td className="p-2 border-r font-bold text-slate-800">{ex.nameBangla}</td>
                      <td className="p-2 border-r font-mono">{formatDateDDMMYYYY(ex.startDate)}</td>
                      <td className="p-2 border-r font-mono">{formatDateDDMMYYYY(ex.endDate)}</td>
                      <td className="p-2 border-r font-mono">{formatDateDDMMYYYY(ex.routinePublicationDate)}</td>
                      <td className="p-2 border-r font-mono">{formatDateDDMMYYYY(ex.admitCardDistributionDate)}</td>
                      <td className="p-2 border-r font-mono font-bold text-rose-700">{formatDateDDMMYYYY(ex.marksEntryDeadline)}</td>
                      <td className="p-2 font-mono font-bold text-purple-800">{formatDateDDMMYYYY(ex.resultPublicationDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Signatures */}
              <div className="mt-12 flex justify-between text-center pt-8 border-t text-xs">
                <div>
                  <div className="w-36 border-t border-slate-400 pt-1 font-bold">আহ্বায়ক, পরীক্ষা কমিটি</div>
                </div>
                <div>
                  <div className="w-36 border-t border-slate-400 pt-1 font-bold">প্রধান শিক্ষক</div>
                  <p className="text-[10px] text-slate-500">কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
