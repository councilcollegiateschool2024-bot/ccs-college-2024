import React, { useState, useMemo, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import { AcademicHoliday, Exam, HolidayCategory } from '../types';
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
  Upload,
  FileText,
  FileDown,
  Lock,
  Unlock,
  AlertCircle,
  X,
  FileCheck2,
  CalendarClock,
  Ban,
  Search,
  ArrowRight,
  Info,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { localizeDigits, getWeekdayName } from '../utils/dateUtils';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  localizeServerMessage,
} from '../data/translations';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface CalendarLeaveScreenProps {
  initialTab?: 'exam_schedule' | 'result_publication' | 'govt_holidays' | 'weekly_policy';
  onBack?: () => void;
}

export const CalendarLeaveScreen: React.FC<CalendarLeaveScreenProps> = ({
  initialTab,
  onBack,
}) => {
  const {
    exams,
    examRoutineConfigs,
    results,
    classes,
    schoolInfo,
    currentRole,
    currentUser,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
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
  } = useSchool();

  const isHeadteacher = currentRole === 'headteacher' || currentRole === 'admin' || currentUser?.isHeadteacher;

  const [activeTab, setActiveTab] = useState<
    'exam_schedule' | 'result_publication' | 'govt_holidays' | 'weekly_policy'
  >(initialTab || 'exam_schedule');

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const [selectedYear, setSelectedYear] = useState<string>('2026');

  // Top-level action & error banners + modal validation + delete confirmation modal
  const [actionSuccessNotice, setActionSuccessNotice] = useState<string | null>(null);
  const [actionErrorNotice, setActionErrorNotice] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [pendingDeleteTarget, setPendingDeleteTarget] = useState<{
    type: 'holiday' | 'doc';
    id: string;
    title: string;
  } | null>(null);

  const showSuccess = (msg: string, duration = 4000) => {
    setActionErrorNotice(null);
    setActionSuccessNotice(msg);
    setTimeout(() => setActionSuccessNotice(null), duration);
  };

  const showError = (msg: string, duration = 5000) => {
    setActionErrorNotice(msg);
    setTimeout(() => setActionErrorNotice(null), duration);
  };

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

  const [formExamNamePreset, setFormExamNamePreset] = useState('১ম সাময়িক পরীক্ষা');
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
  ]);
  const [formChangeReason, setFormChangeReason] = useState('');
  const [validationWarning, setValidationWarning] = useState<string | null>(null);
  const [overlapWarningInfo, setOverlapWarningInfo] = useState<{
    overlap: boolean;
    exam?: any;
  } | null>(null);
  const [holidayConflictInfo, setHolidayConflictInfo] = useState<{
    conflict: boolean;
    holiday?: any;
  } | null>(null);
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
  const [publishReasonInput, setPublishReasonInput] = useState('');
  const [showPostponeModal, setShowPostponeModal] = useState<Exam | null>(null);
  const [postponeReasonInput, setPostponeReasonInput] = useState('');
  const [broadcastNotification, setBroadcastNotification] = useState(true);

  // --------------------------------------------------------------------------
  // TAB 3: GOVERNMENT HOLIDAY CALENDAR STATE
  // --------------------------------------------------------------------------
  const [holidayCategoryFilter, setHolidayCategoryFilter] = useState<string>('all');
  const [holidaySearchQuery, setHolidaySearchQuery] = useState('');
  const [showAddHolidayModal, setShowAddHolidayModal] = useState(false);
  const [showEditHolidayModal, setShowEditHolidayModal] = useState<AcademicHoliday | null>(null);
  const [showUploadDocModal, setShowUploadDocModal] = useState(false);
  const [isImportingGazette, setIsImportingGazette] = useState(false);

  const [holTitleBangla, setHolTitleBangla] = useState('');
  const [holTitleEnglish, setHolTitleEnglish] = useState('');
  const [holStartDate, setHolStartDate] = useState('2026-03-26');
  const [holEndDate, setHolEndDate] = useState('2026-03-26');
  const [holCategory, setHolCategory] = useState<HolidayCategory>('government');
  const [holDescription, setHolDescription] = useState('');
  const [holGazetteRef, setHolGazetteRef] = useState('');
  const [holAttachmentName, setHolAttachmentName] = useState('');
  const [holAttachmentUrl, setHolAttachmentUrl] = useState('');

  const [docTitle, setDocTitle] = useState('');
  const [docGazetteNo, setDocGazetteNo] = useState('');
  const [docYear] = useState('2026');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docBase64, setDocBase64] = useState('');

  // --------------------------------------------------------------------------
  // TAB 4: WEEKLY HOLIDAY POLICY STATE
  // --------------------------------------------------------------------------
  const [policyDays, setPolicyDays] = useState<string[]>(
    weeklyHolidayPolicy?.weeklyHolidays || ['Friday']
  );
  const [policyNoteInput, setPolicyNoteInput] = useState(
    weeklyHolidayPolicy?.policyNote ||
      pickLang(
        'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজে সরকারি নীতিমালা অনুযায়ী শুক্রবার সাপ্তাহিক পূর্ণ দিবস ছুটি থাকবে। শনিবার থেকে বৃহস্পতিবার নিয়মিত ক্লাস কার্যক্রম চলবে।',
        'At Council Collegiate School and College, Friday is observed as the official full-day weekly holiday. Regular classes run from Saturday through Thursday.'
      )
  );
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);

  const headName = pickLang(
    schoolInfo.headteacherNameBangla,
    schoolInfo.headteacherNameEnglish
  );
  const instName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case 'government':
        return pickLang('সরকারি ছুটি', 'Government Holiday');
      case 'religious':
        return pickLang('ধর্মীয় ছুটি', 'Religious Holiday');
      case 'national':
        return pickLang('জাতীয় দিবস', 'National Day');
      case 'school':
        return pickLang('বিদ্যালয় অবকাশ', 'School Vacation');
      case 'emergency':
        return pickLang('জরুরি ছুটি', 'Emergency Closure');
      default:
        return pickLang('অন্যান্য', 'Other');
    }
  };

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
      const matchYear =
        !selectedYear ||
        h.year === selectedYear ||
        (h.startDate && h.startDate.startsWith(selectedYear));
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
    setFormExamNamePreset('১ম সাময়িক পরীক্ষা');
    setFormNameBangla(`১ম সাময়িক পরীক্ষা ${selectedYear || '2026'}`);
    setFormNameEnglish(`1st Terminal Examination ${selectedYear || '2026'}`);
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
    setFormClasses(['play', 'nursery', 'class_1', 'class_2', 'class_3', 'class_4', 'class_5']);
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

  const validateExamDates = () => {
    if (!formStartDate || !formEndDate) {
      setValidationWarning(
        pickLang(
          'পরীক্ষা শুরু ও সমাপ্তির তারিখ নির্বাচন করা বাধ্যতামূলক।',
          'Start and end dates for the exam are required.'
        )
      );
      return false;
    }
    if (new Date(formEndDate).getTime() < new Date(formStartDate).getTime()) {
      setValidationWarning(
        pickLang(
          'পরীক্ষা সমাপ্তির তারিখ শুরুর তারিখের পূর্ববর্তী হতে পারে না!',
          'Exam end date cannot be earlier than the start date!'
        )
      );
      return false;
    }
    if (formResultPubDate && formMarksDeadline) {
      if (new Date(formResultPubDate).getTime() < new Date(formMarksDeadline).getTime()) {
        setValidationWarning(
          pickLang(
            'ফলাফল প্রকাশের তারিখ অবশ্যই নম্বর এন্ট্রির শেষ সময়সীমার পরবর্তী হতে হবে!',
            'Result publication date must be after the marks entry deadline!'
          )
        );
        return false;
      }
    }
    if (formRoutinePubDate && formStartDate) {
      if (new Date(formRoutinePubDate).getTime() > new Date(formStartDate).getTime()) {
        setValidationWarning(
          pickLang(
            'পরীক্ষার রুটিন প্রকাশের তারিখ পরীক্ষা শুরুর তারিখের পূর্বে হতে হবে।',
            'Routine publication date must be before the exam start date.'
          )
        );
        return false;
      }
    }
    setValidationWarning(null);
    return true;
  };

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
      if (res.overlap) setOverlapWarningInfo({ overlap: true, exam: res.overlappingExam });
      if (res.holidayConflict) setHolidayConflictInfo({ conflict: true, holiday: res.holiday });
      setValidationWarning(localizeServerMessage(res.message, language));
      return;
    }

    setShowAddExamModal(false);
    showSuccess(
      pickLang(
        'নতুন পরীক্ষার সময়সূচি সফলভাবে তৈরি ও সংরক্ষিত হয়েছে!',
        'New exam schedule created and saved successfully!'
      )
    );
  };

  const handleUpdateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showEditExamModal) return;
    if (!validateExamDates()) return;

    if (!formChangeReason.trim()) {
      setValidationWarning(
        pickLang(
          'তারিখ বা সময়সূচি পরিবর্তনের কারণ উল্লেখ করা বাধ্যতামূলক।',
          'A reason for changing the exam dates or schedule is required for audit logging.'
        )
      );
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
      if (res.overlap) setOverlapWarningInfo({ overlap: true, exam: res.overlappingExam });
      if (res.holidayConflict) setHolidayConflictInfo({ conflict: true, holiday: res.holiday });
      setValidationWarning(localizeServerMessage(res.message, language));
      return;
    }

    setShowEditExamModal(null);
    showSuccess(
      pickLang(
        'পরীক্ষার সময়সূচি সফলভাবে হালনাগাদ হয়েছে এবং অডিট লগে সংরক্ষিত হয়েছে!',
        'Exam schedule updated and recorded in the audit log!'
      )
    );
  };

  const handleConfirmCancelExam = async () => {
    if (!showCancelModal) return;
    if (!cancelReasonInput.trim()) {
      setModalError(
        pickLang(
          'পরীক্ষা বাতিলের সুনির্দিষ্ট কারণ উল্লেখ করা বাধ্যতামূলক!',
          'Please provide a reason for cancelling the examination!'
        )
      );
      return;
    }
    setModalError(null);
    const res = await cancelExamSchedule(showCancelModal.id, cancelReasonInput.trim());
    if (res.success) {
      setShowCancelModal(null);
      setCancelReasonInput('');
      showSuccess(
        pickLang(
          'পরীক্ষা বাতিলের প্রক্রিয়া সফলভাবে সম্পন্ন হয়েছে।',
          'Examination cancelled successfully.'
        )
      );
    } else {
      setModalError(localizeServerMessage(res.message, language));
    }
  };

  const handlePublishResults = async () => {
    if (!showPublishConfirmModal) return;
    setModalError(null);
    const defaultPublishNote = pickLang(
      'প্রধান শিক্ষকের অনুমোদনক্রমে ফলাফল উন্মুক্ত করা হলো',
      'Results officially published with Headteacher approval'
    );
    const res = await publishExamResultsSchedule(
      showPublishConfirmModal.id,
      'published',
      publishReasonInput.trim() || defaultPublishNote
    );
    if (res.success) {
      setShowPublishConfirmModal(null);
      showSuccess(
        broadcastNotification
          ? pickLang(
              'ফলাফল আনুষ্ঠানিকভাবে প্রকাশিত হয়েছে! শিক্ষক ও অভিভাবক পোর্টালে নোটিফিকেশন পাঠানো হয়েছে।',
              'Results officially published! Notifications sent to Teacher and Guardian portals.'
            )
          : pickLang(
              'ফলাফল আনুষ্ঠানিকভাবে প্রকাশিত হয়েছে! এখন শিক্ষার্থী ও অভিভাবকরা ফলাফল দেখতে পাবেন।',
              'Results officially published! Students and guardians can now view their results.'
            ),
        5000
      );
    } else {
      setModalError(localizeServerMessage(res.message, language));
    }
  };

  const handlePostponeResults = async () => {
    if (!showPostponeModal) return;
    if (!postponeReasonInput.trim()) {
      setModalError(
        pickLang(
          'ফলাফল প্রকাশ স্থগিতকরণের কারণ উল্লেখ করা বাধ্যতামূলক!',
          'A reason for postponing result publication is required!'
        )
      );
      return;
    }
    setModalError(null);
    const res = await publishExamResultsSchedule(
      showPostponeModal.id,
      'postponed',
      postponeReasonInput.trim()
    );
    if (res.success) {
      setShowPostponeModal(null);
      setPostponeReasonInput('');
      showSuccess(
        pickLang(
          'ফলাফল প্রকাশনা সাময়িকভাবে স্থগিত করা হয়েছে। শিক্ষার্থী ও অভিভাবক পোর্টাল থেকে ফলাফল গোপন থাকবে।',
          'Result publication postponed. Results remain hidden from Student and Guardian portals.'
        ),
        5000
      );
    } else {
      setModalError(localizeServerMessage(res.message, language));
    }
  };

  // Holiday handlers
  const openAddHolidayModal = () => {
    setModalError(null);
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
    setModalError(null);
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
      setModalError(
        pickLang(
          'ছুটির শিরোনাম এবং শুরু ও সমাপ্তির তারিখ প্রদান করা বাধ্যতামূলক।',
          'Holiday title along with start and end dates are required.'
        )
      );
      return;
    }
    setModalError(null);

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
        showSuccess(
          pickLang(
            'সরকারি ছুটির তথ্য সফলভাবে হালনাগাদ করা হয়েছে!',
            'Holiday information updated successfully!'
          )
        );
      } else {
        setModalError(localizeServerMessage(res.message, language));
      }
    } else {
      const res = await addAcademicHoliday({
        titleBangla: holTitleBangla.trim(),
        titleEnglish: holTitleEnglish.trim() || holTitleBangla.trim(),
        startDate: holStartDate,
        endDate: holEndDate,
        totalDays: 1,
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
        showSuccess(
          pickLang(
            'নতুন সরকারি ছুটি সফলভাবে অন্তর্ভুক্ত করা হয়েছে!',
            'New official holiday added successfully!'
          )
        );
      } else {
        setModalError(localizeServerMessage(res.message, language));
      }
    }
  };

  const executePendingDelete = async () => {
    if (!pendingDeleteTarget) return;
    if (pendingDeleteTarget.type === 'holiday') {
      const res = await deleteAcademicHoliday(pendingDeleteTarget.id);
      setPendingDeleteTarget(null);
      if (res.success) {
        showSuccess(
          pickLang('ছুটির রেকর্ড সফলভাবে মুছে ফেলা হয়েছে।', 'Holiday record deleted successfully.'),
          3000
        );
      } else {
        showError(localizeServerMessage(res.message, language));
      }
    } else {
      await deleteHolidayDocument(pendingDeleteTarget.id);
      setPendingDeleteTarget(null);
      showSuccess(
        pickLang('পরিপত্র ডকুমেন্ট সফলভাবে মুছে ফেলা হয়েছে।', 'Circular document deleted successfully.'),
        3000
      );
    }
  };

  const handleImportOfficialGazette = async () => {
    setIsImportingGazette(true);
    const res = await importOfficialHolidays();
    setIsImportingGazette(false);
    if (res.success) {
      showSuccess(
        pickLang(
          `সরকারি গেজেট ২০২৬-এর ছুটির তালিকা সমন্বয় সফল হয়েছে (${formatNumLoc(res.addedCount)}টি নতুন যুক্ত)।`,
          `2026 Government Gazette holidays synchronized (${res.addedCount} new holidays added).`
        )
      );
    } else {
      showError(localizeServerMessage(res.message, language));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setDocFile(file);
      const reader = new FileReader();
      reader.onload = () => setDocBase64(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleUploadCircularDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docFile || !docBase64) {
      setModalError(
        pickLang(
          'অনুগ্রহ করে পরিপত্রের শিরোনাম এবং ফাইল নির্বাচন করুন।',
          'Please enter the circular title and choose a file.'
        )
      );
      return;
    }
    setModalError(null);
    const res = await uploadHolidayDocument({
      title: docTitle.trim(),
      fileName: docFile.name,
      fileData: docBase64,
      fileSize: docFile.size,
      mimeType: docFile.type,
      year: docYear,
      gazetteNumber: docGazetteNo.trim(),
      description: pickLang(
        'জনপ্রশাসন ও শিক্ষা মন্ত্রণালয় প্রকাশিত সরকারি বাৎসরিক ছুটির পরিপত্র',
        'Annual official holiday circular published by Ministry of Public Administration & Education'
      ),
    });
    if (res.success) {
      setShowUploadDocModal(false);
      setDocTitle('');
      setDocGazetteNo('');
      setDocFile(null);
      setDocBase64('');
      showSuccess(
        pickLang(
          'সরকারি ছুটির পরিপত্র ডকুমেন্ট সফলভাবে সংরক্ষিত হয়েছে!',
          'Official holiday circular document saved successfully!'
        )
      );
    } else {
      setModalError(localizeServerMessage(res.message, language));
    }
  };

  const handleSaveWeeklyPolicy = async () => {
    if (!isHeadteacher) {
      showError(
        pickLang(
          'অননুমোদিত: শুধুমাত্র প্রধান শিক্ষক সাপ্তাহিক ছুটির পলিসি পরিবর্তন করতে পারেন।',
          'Unauthorized: Only the Headteacher can modify the weekly holiday policy.'
        )
      );
      return;
    }
    setIsSavingPolicy(true);
    const res = await updateWeeklyHolidayPolicy({
      weeklyHolidays: policyDays,
      policyNote: policyNoteInput,
    });
    setIsSavingPolicy(false);
    if (res.success) {
      showSuccess(
        pickLang(
          'সাপ্তাহিক ছুটির প্রাতিষ্ঠানিক পলিসি সফলভাবে সংরক্ষিত ও কার্যকর হয়েছে!',
          'Weekly holiday policy saved and applied successfully!'
        )
      );
    } else {
      showError(localizeServerMessage(res.message, language));
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-sky-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3.5">
          <SubPageBackButton onBack={onBack} tone="dark" />
          <div className="p-3 bg-sky-600/30 border border-sky-500/40 rounded-xl text-sky-300">
            <CalendarDays className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                {pickLang('মডিউল ০৭', 'Module 07')}
              </span>
              <span className="text-xs text-sky-200 font-bold">
                {pickLang(
                  'পরীক্ষা, ফলাফল প্রকাশ ও সরকারি ছুটি নিয়ন্ত্রণ',
                  'Exam Schedule, Result Publication & Government Holidays'
                )}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              {pickLang(
                'পরীক্ষার সময়সূচি, ফলাফল শিডিউল ও সরকারি ছুটির ব্যবস্থাপনা',
                'Exam Schedules, Result Control & Holiday Calendar'
              )}
            </h1>
            <p className="text-xs text-sky-200 mt-0.5">
              {pickLang(
                'টার্মিনাল পরীক্ষার ১০-দফা তারিখ নিয়ন্ত্রণ, অডিট ট্রেইল, ফলাফল গোপনীয়তা ও বার্ষিক ছুটির ক্যালেন্ডার',
                '10-point exam milestone tracking, audit trail, result confidentiality & annual government holiday calendar'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
            <span className="text-slate-400">{pickLang('শিক্ষাবর্ষ:', 'Session:')}</span>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="bg-transparent font-bold text-amber-300 focus:outline-none cursor-pointer"
            >
              <option value="2026" className="bg-slate-900 text-white">
                {localizeDigits('2026', language)}
              </option>
              <option value="2025" className="bg-slate-900 text-white">
                {localizeDigits('2025', language)}
              </option>
              <option value="2027" className="bg-slate-900 text-white">
                {localizeDigits('2027', language)}
              </option>
            </select>
          </div>

        </div>
      </div>

      {/* Action Success Alert Banner */}
      {actionSuccessNotice && (
        <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-900 p-4 rounded-xl flex items-center justify-between gap-3 transition-all no-print">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <span className="text-sm font-semibold">{actionSuccessNotice}</span>
          </div>
          <button
            onClick={() => setActionSuccessNotice(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Action Error Alert Banner */}
      {actionErrorNotice && (
        <div className="bg-rose-500/15 border border-rose-500/40 text-rose-900 p-4 rounded-xl flex items-center justify-between gap-3 transition-all no-print">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
            <span className="text-sm font-semibold">{actionErrorNotice}</span>
          </div>
          <button
            onClick={() => setActionErrorNotice(null)}
            className="text-rose-700 hover:text-rose-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Single-Box Vertical Menu */}
      <div className="no-print">
        <VerticalMenuBox
          title={pickLang('ক্যালেন্ডার ও ছুটি ব্যবস্থাপনা মেনু', 'Calendar & Holiday Management Menu')}
          activeId={activeTab}
          items={[
            {
              id: 'exam_schedule',
              label: pickLang('পরীক্ষার সময়সূচি ও তারিখ ব্যবস্থাপনা', 'Exam Schedules & Dates'),
              subtitle: pickLang('টার্মিনাল পরীক্ষা ও মূল্যায়ন তারিখ নির্ধারণ', 'Manage exam dates & schedules'),
              meta: formatNumLoc(filteredExams.length),
              icon: CalendarClock,
              onClick: () => setActiveTab('exam_schedule'),
            },
            ...(['headteacher', 'admin', 'assistant_headteacher'].includes(currentRole)
              ? [
                  {
                    id: 'result_publication',
                    label: pickLang('ফলাফল প্রকাশনা নিয়ন্ত্রণ ও শিডিউল', 'Result Publication Control'),
                    subtitle: pickLang('প্রকাশিত ফলাফল ও প্রকাশনা সময়সূচি নিয়ন্ত্রণ', 'Control result visibility & publication schedule'),
                    icon: FileCheck2,
                    onClick: () => setActiveTab('result_publication'),
                  },
                ]
              : []),
            {
              id: 'govt_holidays',
              label: pickLang('বাৎসরিক সরকারি ছুটির ক্যালেন্ডার', 'Government Holiday Calendar'),
              subtitle: pickLang('বার্ষিক শিক্ষাপঞ্জি ও সরকারি ছুটি তালিকা', 'Annual academic holiday calendar'),
              meta: pickLang(
                `${formatNumLoc(holidayStats.totalCount)} ছুটি`,
                `${holidayStats.totalCount} holidays`
              ),
              icon: Calendar,
              onClick: () => setActiveTab('govt_holidays'),
            },
            ...(['headteacher', 'admin', 'assistant_headteacher'].includes(currentRole)
              ? [
                  {
                    id: 'weekly_policy',
                    label: pickLang('সাপ্তাহিক ছুটি ও প্রাতিষ্ঠানিক পলিসি', 'Weekly Holiday & Policy'),
                    subtitle: pickLang('সাপ্তাহিক বন্ধ ও প্রতিষ্ঠান ছুটি নীতিমালা', 'Weekly holidays & institution leave rules'),
                    icon: ShieldCheck,
                    onClick: () => setActiveTab('weekly_policy'),
                  },
                ]
              : []),
          ]}
        />
      </div>

      {/* TAB 1: EXAM SCHEDULE MANAGEMENT */}
      {activeTab === 'exam_schedule' && (
        <div className="space-y-6">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <div className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder={pickLang('পরীক্ষার নাম দিয়ে খুঁজুন...', 'Search by exam name...')}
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
                <span>{pickLang('ক্যালেন্ডার প্রিন্ট / PDF', 'Print Calendar / PDF')}</span>
              </button>

              {isHeadteacher && (
                <button
                  onClick={openAddExamModal}
                  className="px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>{pickLang('নতুন পরীক্ষার সময়সূচি যোগ করুন', 'Add Exam Schedule')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredExams.map((exam) => {
              const isCancelled = exam.status === 'cancelled' || exam.isCancelled;
              const isPostponed = exam.status === 'postponed' || exam.isPostponed;
              const isPublished = exam.publicationStatus === 'published' || exam.isResultPublished;

              const publishedClassRoutinesCount = examRoutineConfigs.filter(
                (c) =>
                  c.examId === exam.id &&
                  Boolean(c.classId) &&
                  (c.status === 'published' || Boolean(c.publishedVersion))
              ).length;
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
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-mono font-bold bg-sky-100 text-sky-800 px-2 py-0.5 rounded">
                            {pickLang(
                              `সেশন ${localizeDigits(exam.session, 'bn')}`,
                              `Session ${exam.session}`
                            )}
                          </span>
                          {isCancelled ? (
                            <span className="text-[10px] font-bold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Ban className="w-3 h-3" /> {pickLang('বাতিলকৃত', 'Cancelled')}
                            </span>
                          ) : isPostponed ? (
                            <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {pickLang('স্থগিতকৃত', 'Postponed')}
                            </span>
                          ) : (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                exam.status === 'ongoing'
                                  ? 'bg-emerald-100 text-emerald-800 animate-pulse'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {exam.status === 'ongoing'
                                ? pickLang('চলমান পরীক্ষা', 'Ongoing')
                                : pickLang('নির্ধারিত', 'Scheduled')}
                            </span>
                          )}

                          {isPublished ? (
                            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />{' '}
                              {pickLang('ফলাফল প্রকাশিত', 'Results Published')}
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Lock className="w-3 h-3 text-slate-500" />{' '}
                              {pickLang('ফলাফল অপ্রকাশিত', 'Unpublished')}
                            </span>
                          )}

                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                              publishedClassRoutinesCount > 0
                                ? 'bg-teal-100 text-teal-900'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {pickLang(
                              `প্রকাশিত রুটিন: ${formatNumLoc(publishedClassRoutinesCount)} / ${formatNumLoc(classes.length)} শ্রেণি`,
                              `Published Routines: ${publishedClassRoutinesCount}/${classes.length} Classes`
                            )}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-slate-900 mt-2">
                          {pickLang(exam.nameBangla, exam.nameEnglish)}
                        </h3>
                      </div>

                      {(exam.changeHistory?.length || 0) > 0 && (
                        <button
                          onClick={() => setShowAuditHistoryModal(exam)}
                          title={pickLang(
                            'তারিখ পরিবর্তনের ইতিহাস ও অডিট ট্রেইল দেখুন',
                            'View date change history and audit trail'
                          )}
                          className="flex items-center gap-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-1 rounded-lg border border-slate-200 transition"
                        >
                          <History className="w-3.5 h-3.5 text-sky-600" />
                          <span>
                            {pickLang(
                              `${formatNumLoc(exam.changeHistory?.length || 0)}টি পরিবর্তন`,
                              `${exam.changeHistory?.length || 0} Changes`
                            )}
                          </span>
                        </button>
                      )}
                    </div>

                    {isCancelled && (
                      <div className="mb-4 bg-rose-100/70 border border-rose-300 p-3 rounded-xl text-xs text-rose-900">
                        <p className="font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-rose-600" />{' '}
                          {pickLang('পরীক্ষা বাতিলের কারণ:', 'Cancellation Reason:')}
                        </p>
                        <p className="mt-1">
                          {exam.cancellationReason ||
                            pickLang(
                              'প্রশাসনিক নির্দেশনায় পরীক্ষা বাতিল করা হয়েছে।',
                              'Exam cancelled per administrative order.'
                            )}
                        </p>
                        <p className="text-[10px] text-rose-700 mt-1">
                          {pickLang('তারিখ:', 'Date:')}{' '}
                          {exam.cancellationDate ? formatDateLoc(exam.cancellationDate) : ''} |{' '}
                          {pickLang('অনুমোদনকারী:', 'Authorized By:')}{' '}
                          {exam.cancellationBy || pickLang('প্রধান শিক্ষক', 'Headteacher')}
                        </p>
                      </div>
                    )}

                    {/* 10-Date Schedule Grid */}
                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100 mb-4">
                      <div>
                        <span className="text-slate-400 block text-[10px]">
                          {pickLang('১. পরীক্ষা শুরুর তারিখ:', '1. Exam Start Date:')}
                        </span>
                        <span className="font-bold text-slate-800 font-mono">
                          {formatDateLoc(exam.startDate)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">
                          {pickLang('২. পরীক্ষা সমাপ্তির তারিখ:', '2. Exam End Date:')}
                        </span>
                        <span className="font-bold text-slate-800 font-mono">
                          {formatDateLoc(exam.endDate)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">
                          {pickLang('৩. রুটিন প্রকাশের তারিখ:', '3. Routine Publication:')}
                        </span>
                        <span className="font-medium text-slate-700 font-mono">
                          {exam.routinePublicationDate
                            ? formatDateLoc(exam.routinePublicationDate)
                            : pickLang('নির্ধারিত হয়নি', 'Not Set')}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">
                          {pickLang('৪. প্রবেশপত্র বিতরণ:', '4. Admit Card Issue:')}
                        </span>
                        <span className="font-medium text-slate-700 font-mono">
                          {exam.admitCardDistributionDate
                            ? formatDateLoc(exam.admitCardDistributionDate)
                            : pickLang('নির্ধারিত হয়নি', 'Not Set')}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">
                          {pickLang('৫. নম্বর এন্ট্রি শুরু:', '5. Marks Entry Start:')}
                        </span>
                        <span className="font-medium text-slate-700 font-mono">
                          {exam.marksEntryStartDate
                            ? formatDateLoc(exam.marksEntryStartDate)
                            : pickLang('নির্ধারিত হয়নি', 'Not Set')}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">
                          {pickLang('৬. নম্বর এন্ট্রি শেষ সময়সীমা:', '6. Marks Entry Deadline:')}
                        </span>
                        <span className="font-bold text-rose-700 font-mono">
                          {exam.marksEntryDeadline
                            ? formatDateLoc(exam.marksEntryDeadline)
                            : pickLang('নির্ধারিত হয়নি', 'Not Set')}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">
                          {pickLang('৭. ফলাফল প্রস্তুতের তারিখ:', '7. Result Preparation:')}
                        </span>
                        <span className="font-medium text-slate-700 font-mono">
                          {exam.resultPreparationDate
                            ? formatDateLoc(exam.resultPreparationDate)
                            : pickLang('নির্ধারিত হয়নি', 'Not Set')}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">
                          {pickLang('৮. ফলাফল প্রকাশের তারিখ:', '8. Result Publication:')}
                        </span>
                        <span className="font-bold text-purple-700 font-mono">
                          {exam.resultPublicationDate
                            ? formatDateLoc(exam.resultPublicationDate)
                            : pickLang('নির্ধারিত হয়নি', 'Not Set')}
                        </span>
                      </div>
                    </div>

                    {/* Classes Coverage */}
                    <div className="mb-4">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">
                        {pickLang(
                          `পরীক্ষার্থী শ্রেণি সমূহ (${formatNumLoc(exam.classes?.length || 0)}টি শ্রেণি):`,
                          `Participating Classes (${exam.classes?.length || 0} Classes):`
                        )}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {(exam.classes || []).map((cid) => (
                          <span
                            key={cid}
                            className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium"
                          >
                            {getClassNameLocalized(cid, language, classes)}
                          </span>
                        ))}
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
                        <span>{pickLang('ফলাফল শিডিউল', 'Result Schedule')}</span>
                      </button>

                      <button
                        onClick={() => setShowAuditHistoryModal(exam)}
                        className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-medium transition flex items-center gap-1 border border-slate-200"
                      >
                        <History className="w-3.5 h-3.5 text-slate-500" />
                        <span>{pickLang('অডিট হিস্টোরি', 'Audit History')}</span>
                      </button>
                    </div>

                    {isHeadteacher && !isCancelled && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openEditExamModal(exam)}
                          className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-bold transition"
                        >
                          {pickLang('তারিখ সম্পাদনা', 'Edit Dates')}
                        </button>

                        <button
                          onClick={() => {
                            setModalError(null);
                            setShowCancelModal(exam);
                            setCancelReasonInput('');
                          }}
                          className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-bold transition border border-rose-200"
                        >
                          {pickLang('বাতিল', 'Cancel')}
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

      {/* TAB 2: RESULT PUBLICATION CONTROL */}
      {activeTab === 'result_publication' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-purple-900 to-indigo-950 text-white p-5 rounded-2xl shadow-sm border border-purple-700/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-purple-500/30 rounded-xl text-purple-200">
                <Lock className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                  <span>{pickLang('ফলাফল প্রকাশনা নিয়ন্ত্রণ ও গোপনীয়তা নীতি', 'Result Publication Control & Confidentiality')}</span>
                  <span className="bg-amber-400 text-slate-950 text-[10px] px-2 py-0.5 rounded font-black uppercase">
                    {pickLang('কঠোর গোপনীয়তা', 'Strict Confidentiality')}
                  </span>
                </h3>
                <p className="text-xs text-purple-200 mt-1 max-w-2xl leading-relaxed">
                  {pickLang(
                    'পরীক্ষার নম্বর বা গ্রেড সিস্টেমে এন্ট্রি করা হলেও, প্রধান শিক্ষকের সরাসরি ‘ফলাফল প্রকাশ করুন’ অনুমোদন ব্যতীত শিক্ষার্থী বা অভিভাবক পোর্টালে ফলাফল সম্পূর্ণরূপে গোপন ও অপ্রকাশিত থাকে।',
                    'Even after marks are entered, results remain strictly hidden from Student and Guardian portals until explicitly approved and published by the Headteacher.'
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-purple-800/80 px-3.5 py-2 rounded-xl text-xs border border-purple-600">
              <span className="text-purple-300">{pickLang('পরীক্ষা নির্বাচন:', 'Select Exam:')}</span>
              <select
                value={selectedPubExamId}
                onChange={(e) => setSelectedPubExamId(e.target.value)}
                className="bg-transparent font-bold text-amber-300 focus:outline-none cursor-pointer"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id} className="bg-slate-900 text-white">
                    {pickLang(ex.nameBangla, ex.nameEnglish)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(() => {
            const currentPubExam = exams.find((e) => e.id === selectedPubExamId) || exams[0];
            if (!currentPubExam) return null;

            const examResultsList = results.filter((r) => r.examId === currentPubExam.id);
            const isPublished =
              currentPubExam.publicationStatus === 'published' || currentPubExam.isResultPublished;
            const isPostponed =
              currentPubExam.publicationStatus === 'postponed' || currentPubExam.isPostponed;

            return (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b pb-5">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded">
                        {pickLang(
                          `সেশন ${localizeDigits(currentPubExam.session, 'bn')}`,
                          `Session ${currentPubExam.session}`
                        )}
                      </span>
                      {isPublished ? (
                        <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          {pickLang(
                            'ফলাফল প্রকাশিত (শিক্ষার্থী ও অভিভাবকের জন্য উন্মুক্ত)',
                            'Published to Students & Guardians'
                          )}
                        </span>
                      ) : isPostponed ? (
                        <span className="text-xs font-bold bg-amber-100 text-amber-900 px-3 py-1 rounded-full flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-amber-600" />
                          {pickLang('ফলাফল প্রকাশনা স্থগিত', 'Result Publication Postponed')}
                        </span>
                      ) : (
                        <span className="text-xs font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full flex items-center gap-1.5">
                          <Lock className="w-4 h-4 text-slate-500" />
                          {pickLang(
                            'খসড়া / অপেক্ষমান (শিক্ষার্থীর জন্য অদৃশ্য)',
                            'Draft - Not Visible to Students'
                          )}
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl font-bold text-slate-900">
                      {pickLang(currentPubExam.nameBangla, currentPubExam.nameEnglish)}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => setShowPreviewResultsModal(currentPubExam)}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-200"
                    >
                      <Eye className="w-4 h-4 text-purple-700" />
                      <span>
                        {pickLang(
                          `ফলাফল প্রিভিউ দেখুন (${formatNumLoc(examResultsList.length)})`,
                          `Preview Results (${examResultsList.length})`
                        )}
                      </span>
                    </button>

                    {isHeadteacher && !isPublished && (
                      <button
                        onClick={() => {
                          setModalError(null);
                          setPublishReasonInput(
                            pickLang(
                              'একাডেমিক কমিটির পূর্ণ অনুমোদনে ফলাফল আনুষ্ঠানিকভাবে প্রকাশ করা হলো',
                              'Results officially published with full approval of the Academic Committee'
                            )
                          );
                          setShowPublishConfirmModal(currentPubExam);
                        }}
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
                      >
                        <Unlock className="w-4 h-4" />
                        <span>{pickLang('ফলাফল উন্মুক্ত করুন', 'Publish Results')}</span>
                      </button>
                    )}

                    {isHeadteacher && isPublished && (
                      <button
                        onClick={() => {
                          setModalError(null);
                          setPostponeReasonInput('');
                          setShowPostponeModal(currentPubExam);
                        }}
                        className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-amber-300"
                      >
                        <Clock className="w-4 h-4" />
                        <span>{pickLang('ফলাফল স্থগিত করুন', 'Postpone Results')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Status Timeline & Dates */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-bold block uppercase">
                      {pickLang('নম্বর এন্ট্রি শেষ সময়সীমা', 'Marks Entry Deadline')}
                    </span>
                    <span className="text-sm font-bold text-slate-800 font-mono mt-1 block">
                      {currentPubExam.marksEntryDeadline
                        ? formatDateLoc(currentPubExam.marksEntryDeadline)
                        : pickLang('নির্ধারিত হয়নি', 'Not Set')}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-bold block uppercase">
                      {pickLang('ফলাফল প্রস্তুতের তারিখ', 'Result Preparation Date')}
                    </span>
                    <span className="text-sm font-bold text-slate-800 font-mono mt-1 block">
                      {currentPubExam.resultPreparationDate
                        ? formatDateLoc(currentPubExam.resultPreparationDate)
                        : pickLang('নির্ধারিত হয়নি', 'Not Set')}
                    </span>
                  </div>

                  <div className="bg-purple-50 p-4 rounded-xl border border-purple-100">
                    <span className="text-[10px] text-purple-700 font-bold block uppercase">
                      {pickLang('প্রকাশনার শিডিউল তারিখ', 'Scheduled Publication Date')}
                    </span>
                    <span className="text-sm font-bold text-purple-900 font-mono mt-1 block">
                      {currentPubExam.resultPublicationDate
                        ? formatDateLoc(currentPubExam.resultPublicationDate)
                        : pickLang('নির্ধারিত হয়নি', 'Not Set')}
                    </span>
                  </div>

                  <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
                    <span className="text-[10px] text-emerald-700 font-bold block uppercase">
                      {pickLang('প্রস্তুতকৃত ফলাফল রেকর্ড', 'Prepared Result Records')}
                    </span>
                    <span className="text-sm font-bold text-emerald-900 font-mono mt-1 block">
                      {pickLang(
                        `${formatNumLoc(examResultsList.length)} জন শিক্ষার্থীর নম্বর`,
                        `${examResultsList.length} Student Records`
                      )}
                    </span>
                  </div>
                </div>

                {/* Publication Audit History Table */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <History className="w-4 h-4 text-purple-700" />
                    {pickLang(
                      'ফলাফল প্রকাশনা অনুমোদন ও পরিবর্তন ইতিহাস',
                      'Result Publication Approval & History Log'
                    )}
                  </h4>

                  {(currentPubExam.publicationHistory?.length || 0) === 0 ? (
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                      {pickLang(
                        'এখনও এই পরীক্ষার কোনো প্রকাশনা ইতিহাস নেই। ফলাফল প্রকাশের পর এখানে পূর্ণ বিবরণ সংরক্ষিত হবে।',
                        'No publication history yet for this examination. Full audit details will be logged once published.'
                      )}
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                          <tr>
                            <th className="p-3">{pickLang('তারিখ ও সময়', 'Date & Time')}</th>
                            <th className="p-3">{pickLang('অবস্থা', 'Status')}</th>
                            <th className="p-3">{pickLang('অনুমোদনকারী', 'Authorized By')}</th>
                            <th className="p-3">{pickLang('কারণ / প্রাতিষ্ঠানিক মন্তব্য', 'Reason / Remarks')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {currentPubExam.publicationHistory?.map((h) => (
                            <tr key={h.id} className="hover:bg-slate-50/80">
                              <td className="p-3 font-mono text-slate-600">
                                {formatDateLoc(h.timestamp)}
                              </td>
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
                                  {h.status === 'published'
                                    ? pickLang('প্রকাশিত', 'PUBLISHED')
                                    : h.status === 'postponed'
                                    ? pickLang('স্থগিত', 'POSTPONED')
                                    : pickLang('খসড়া', 'DRAFT')}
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

      {/* TAB 3: YEARLY GOVERNMENT HOLIDAY CALENDAR */}
      {activeTab === 'govt_holidays' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">
                {pickLang('মোট ছুটি', 'Total Holidays')}
              </span>
              <span className="text-xl font-black text-slate-900 mt-0.5 block">
                {formatNumLoc(holidayStats.totalCount)} {pickLang('টি', '')}
              </span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">
                {pickLang('মোট বন্ধের দিন', 'Total Days Closed')}
              </span>
              <span className="text-xl font-black text-emerald-700 mt-0.5 block">
                {formatNumLoc(holidayStats.totalDays)} {pickLang('দিন', 'Days')}
              </span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">
                {pickLang('সরকারি সাধারণ ছুটি', 'Public Holidays')}
              </span>
              <span className="text-xl font-black text-blue-700 mt-0.5 block">
                {formatNumLoc(holidayStats.govtCount)} {pickLang('টি', '')}
              </span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">
                {pickLang('ধর্মীয় উৎসব ছুটি', 'Religious Holidays')}
              </span>
              <span className="text-xl font-black text-amber-700 mt-0.5 block">
                {formatNumLoc(holidayStats.religiousCount)} {pickLang('টি', '')}
              </span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">
                {pickLang('জাতীয় দিবস সমূহ', 'National Days')}
              </span>
              <span className="text-xl font-black text-rose-700 mt-0.5 block">
                {formatNumLoc(holidayStats.nationalCount)} {pickLang('টি', '')}
              </span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] text-slate-500 font-bold block">
                {pickLang('বিদ্যালয়ের অবকাশ', 'School Vacations')}
              </span>
              <span className="text-xl font-black text-purple-700 mt-0.5 block">
                {formatNumLoc(holidayStats.schoolCount)} {pickLang('টি', '')}
              </span>
            </div>
          </div>

          {/* Controls & Filter Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-2 flex-1 flex-wrap">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder={pickLang('ছুটির নাম দিয়ে খুঁজুন...', 'Search by holiday name...')}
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
                <option value="all">{pickLang('সব ক্যাটাগরি', 'All Categories')}</option>
                <option value="government">{pickLang('সরকারি সাধারণ ছুটি', 'Government Holiday')}</option>
                <option value="religious">{pickLang('ধর্মীয় উৎসব ছুটি', 'Religious Holiday')}</option>
                <option value="national">{pickLang('জাতীয় দিবস', 'National Day')}</option>
                <option value="school">{pickLang('বিদ্যালয় অবকাশ', 'School Vacation')}</option>
                <option value="emergency">
                  {pickLang('জরুরি ছুটি / প্রাকৃতিক দুর্যোগ', 'Emergency Closure')}
                </option>
                <option value="other">{pickLang('অন্যান্য', 'Other')}</option>
              </select>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => window.print()}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-200"
              >
                <Printer className="w-4 h-4 text-slate-600" />
                <span>{pickLang('প্রিন্ট / PDF', 'Print / PDF')}</span>
              </button>

              <button
                onClick={() => {
                  setModalError(null);
                  setShowUploadDocModal(true);
                }}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-200"
              >
                <Upload className="w-4 h-4 text-slate-600" />
                <span>{pickLang('সরকারি পরিপত্র আপলোড', 'Upload Official Circular')}</span>
              </button>

              {isHeadteacher && (
                <>
                  <button
                    onClick={handleImportOfficialGazette}
                    disabled={isImportingGazette}
                    className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-emerald-300 disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>
                      {isImportingGazette
                        ? pickLang('আমদানি হচ্ছে...', 'Importing...')
                        : pickLang(
                            'সরকারি গেজেট ২০২৬ ছুটির তালিকা আমদানি',
                            'Import 2026 Govt Gazette Holidays'
                          )}
                    </span>
                  </button>

                  <button
                    onClick={openAddHolidayModal}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{pickLang('নতুন ছুটি যোগ করুন', 'Add Holiday')}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Uploaded Circular Documents Section */}
          {holidayDocuments.length > 0 && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-emerald-700" />
                {pickLang(
                  `সংযুক্ত সরকারি ছুটির অফিশিয়াল গেজেট ও পরিপত্র ফাইল (${formatNumLoc(holidayDocuments.length)}টি)`,
                  `Attached Official Gazette & Holiday Circulars (${holidayDocuments.length})`
                )}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {holidayDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
                        <FileCheck2 className="w-5 h-5 flex-shrink-0" />
                      </div>
                      <div className="overflow-hidden">
                        <p className="text-xs font-bold text-slate-800 truncate" title={doc.title}>
                          {doc.title}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {doc.fileName}
                          {doc.gazetteNumber
                            ? ` • ${pickLang('স্মারক:', 'Memo:')} ${doc.gazetteNumber}`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <a
                        href={doc.fileData}
                        download={doc.fileName}
                        className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded-lg transition"
                        title={pickLang('ডকুমেন্ট ডাউনলোড', 'Download Document')}
                      >
                        <FileDown className="w-4 h-4" />
                      </a>
                      {isHeadteacher && (
                        <button
                          onClick={() =>
                            setPendingDeleteTarget({
                              type: 'doc',
                              id: doc.id,
                              title: doc.title,
                            })
                          }
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition"
                          title={pickLang('মুছে ফেলুন', 'Delete')}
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
                    <th className="p-3.5">{pickLang('ছুটির বিবরণ ও শিরোনাম', 'Holiday Title & Description')}</th>
                    <th className="p-3.5">{pickLang('ক্যাটাগরি', 'Category')}</th>
                    <th className="p-3.5">{pickLang('শুরুর তারিখ', 'Start Date')}</th>
                    <th className="p-3.5">{pickLang('সমাপ্তির তারিখ', 'End Date')}</th>
                    <th className="p-3.5 text-center">{pickLang('মোট দিন', 'Total Days')}</th>
                    <th className="p-3.5">{pickLang('সরকারি গেজেট / রেফারেন্স', 'Gazette Reference')}</th>
                    {isHeadteacher && (
                      <th className="p-3.5 text-right no-print">{pickLang('কার্যক্রম', 'Actions')}</th>
                    )}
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
                          <p className="font-bold text-slate-900 text-xs sm:text-sm">
                            {pickLang(holiday.titleBangla, holiday.titleEnglish)}
                          </p>
                          {holiday.description && (
                            <p className="text-[10px] text-slate-400 mt-0.5">{holiday.description}</p>
                          )}
                        </td>
                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${catBadge}`}>
                            {getCategoryLabel(holiday.category)}
                          </span>
                        </td>
                        <td className="p-3.5 font-mono text-slate-700 font-medium">
                          {formatDateLoc(holiday.startDate)}
                        </td>
                        <td className="p-3.5 font-mono text-slate-700 font-medium">
                          {formatDateLoc(holiday.endDate)}
                        </td>
                        <td className="p-3.5 text-center">
                          <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded font-mono">
                            {formatNumLoc(holiday.totalDays)} {pickLang('দিন', 'Days')}
                          </span>
                        </td>
                        <td
                          className="p-3.5 text-slate-500 text-[11px] max-w-xs truncate"
                          title={holiday.officialGazetteRef}
                        >
                          {holiday.officialGazetteRef ||
                            pickLang(
                              'শিক্ষা মন্ত্রণালয় শিক্ষাপঞ্জি',
                              'Ministry of Education Academic Calendar'
                            )}
                        </td>
                        {isHeadteacher && (
                          <td className="p-3.5 text-right no-print">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => openEditHolidayModal(holiday)}
                                className="p-1.5 text-sky-700 hover:bg-sky-50 rounded-lg transition font-bold"
                                title={pickLang('সম্পাদনা', 'Edit')}
                              >
                                {pickLang('সম্পাদনা', 'Edit')}
                              </button>
                              <button
                                onClick={() =>
                                  setPendingDeleteTarget({
                                    type: 'holiday',
                                    id: holiday.id,
                                    title: pickLang(holiday.titleBangla, holiday.titleEnglish),
                                  })
                                }
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title={pickLang('মুছে ফেলুন', 'Delete')}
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

      {/* TAB 4: WEEKLY HOLIDAY & POLICY */}
      {activeTab === 'weekly_policy' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div className="border-b pb-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              {pickLang(
                'সাপ্তাহিক ছুটি ও প্রাতিষ্ঠানিক ক্যালেন্ডার নীতিমালা',
                'Weekly Holiday & Academic Calendar Policy'
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {pickLang(
                'বাংলাদেশ শিক্ষা মন্ত্রণালয় ও মাধ্যমিক শিক্ষা অধিদপ্তরের নির্দেশনামূলক সাপ্তাহিক ছুটির রূপরেখা',
                'Weekly closure guidelines aligned with the Ministry of Education directives'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-2">
                  {pickLang('সাপ্তাহিক ছুটির দিন নির্বাচন:', 'Select Weekly Holiday(s):')}
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    'Friday',
                    'Saturday',
                    'Sunday',
                    'Monday',
                    'Tuesday',
                    'Wednesday',
                    'Thursday',
                  ].map((day) => {
                    const isChecked = policyDays.includes(day);
                    const label =
                      day === 'Friday'
                        ? pickLang(
                            `${getWeekdayName(day, 'bn')} — নির্ধারিত ছুটি`,
                            `${getWeekdayName(day, 'en')} — Default Holiday`
                          )
                        : getWeekdayName(day, language);

                    return (
                      <label
                        key={day}
                        className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition ${
                          isChecked
                            ? 'bg-sky-50 border-sky-300 font-bold text-sky-950'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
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
                                showError(
                                  pickLang(
                                    'কমপক্ষে একটি সাপ্তাহিক ছুটির দিন নির্ধারণ করতে হবে!',
                                    'At least one weekly holiday must remain selected!'
                                  )
                                );
                                return;
                              }
                              setPolicyDays(policyDays.filter((d) => d !== day));
                            }
                          }}
                          className="rounded text-sky-600 focus:ring-sky-500 cursor-pointer"
                        />
                        <span>{label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {pickLang(
                    'প্রাতিষ্ঠানিক পলিসি নোট ও প্রশাসনিক নোটিশ:',
                    'Institutional Policy Note & Administrative Notice:'
                  )}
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
                  {isSavingPolicy
                    ? pickLang('সংরক্ষণ হচ্ছে...', 'Saving...')
                    : pickLang('সাপ্তাহিক পলিসি সংরক্ষণ করুন', 'Save Weekly Policy')}
                </button>
              )}
            </div>

            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Info className="w-4 h-4 text-sky-700" />
                {pickLang('বর্তমান কার্যকর প্রাতিষ্ঠানিক ক্যালেন্ডার রুলস', 'Active Institutional Calendar Rules')}
              </h3>

              <div className="space-y-2.5 text-xs text-slate-700">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <b>{pickLang('সাপ্তাহিক ছুটি:', 'Weekly Holiday:')}</b>{' '}
                    {pickLang('প্রতি', 'Every')}{' '}
                    <b>{policyDays.map((d) => getWeekdayName(d, language)).join(', ')}</b>{' '}
                    {pickLang(
                      'প্রাতিষ্ঠানিক পূর্ণ দিবস সাপ্তাহিক ছুটি হিসেবে গণ্য হবে।',
                      'will be observed as a full-day official institutional holiday.'
                    )}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <b>{pickLang('হাজিরা ও অটো-অনুপস্থিতি:', 'Attendance & Auto-Absence:')}</b>{' '}
                    {pickLang(
                      'ছুটির দিনসমূহে কোনো শিক্ষার্থী বা শিক্ষকের অনুপস্থিত রেকর্ড স্বয়ংক্রিয়ভাবে তৈরি হবে না।',
                      'No absent records will be auto-generated for students or teachers on holidays.'
                    )}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <b>{pickLang('মাসিক কার্যদিবস গণনা:', 'Monthly Working Days Calculation:')}</b>{' '}
                    {pickLang(
                      'মাসিক রিপোর্ট তৈরির সময় সাপ্তাহিক ছুটি ও অনুমোদিত সরকারি ছুটির দিনগুলো মোট কার্যদিবসের হিসাব থেকে স্বয়ংক্রিয়ভাবে বাদ দেওয়া হয়।',
                      'Weekly holidays and approved public holidays are automatically excluded from the eligible working-day denominator in monthly reports.'
                    )}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <b>{pickLang('পলিসি নিয়ন্ত্রক:', 'Policy Authority:')}</b>{' '}
                    {pickLang(
                      `শুধুমাত্র বিদ্যালয়ের প্রধান শিক্ষক (${headName}) এই পলিসি পরিবর্তন করতে পারেন।`,
                      `Only the Headteacher (${headName}) is authorized to modify this policy.`
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1. ADD / EDIT EXAM MODAL */}
      {(showAddExamModal || showEditExamModal) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {showEditExamModal
                    ? pickLang('পরীক্ষার সময়সূচি ও তারিখ সম্পাদনা', 'Edit Exam Schedule & Dates')
                    : pickLang('নতুন পরীক্ষার সময়সূচি যোগ', 'Add New Exam Schedule')}
                </h3>
                <p className="text-xs text-slate-500">
                  {pickLang(
                    '১০-দফা পূর্ণাঙ্গ তারিখ ও এনসিটিবি শিক্ষাবর্ষ নিয়ন্ত্রণ',
                    '10-point milestone dates & academic calendar control'
                  )}
                </p>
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

            {validationWarning && (
              <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>{validationWarning}</span>
              </div>
            )}

            {overlapWarningInfo?.overlap && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 space-y-2">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  {pickLang('সময়সূচি সমাপতন সনাক্ত হয়েছে:', 'Schedule Overlap Detected:')}
                </p>
                <p>
                  {pickLang(
                    'অন্য একটি পরীক্ষার সাথে তারিখের সমাপতন পাওয়া গেছে। প্রধান শিক্ষকের অনুমতি সাপেক্ষে ওভাররাইড করতে পারেন।',
                    'Dates overlap with another scheduled exam. You may override with Headteacher approval.'
                  )}
                </p>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowOverlapOverride}
                    onChange={(e) => setAllowOverlapOverride(e.target.checked)}
                    className="rounded text-amber-600"
                  />
                  <span>
                    {pickLang(
                      'প্রধান শিক্ষক হিসেবে এই সমাপতন অনুমোদন করছি',
                      'Approve this schedule overlap as Headteacher'
                    )}
                  </span>
                </label>
                {allowOverlapOverride && (
                  <input
                    type="text"
                    placeholder={pickLang(
                      'অনুমোদনের সুনির্দিষ্ট কারণ লিখুন...',
                      'Enter specific reason for override approval...'
                    )}
                    value={overlapOverrideReason}
                    onChange={(e) => setOverlapOverrideReason(e.target.value)}
                    className="w-full p-2 border border-amber-300 rounded-lg text-xs bg-white"
                  />
                )}
              </div>
            )}

            {holidayConflictInfo?.conflict && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 space-y-2">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  {pickLang('সরকারি ছুটির দিনে শিডিউল:', 'Holiday Collision Detected:')}
                </p>
                <p>
                  {pickLang(
                    'ফলাফল প্রকাশের তারিখ সরকারি ছুটির দিনে পড়েছে। ওভাররাইড করতে অনুমোদন কারণ প্রদান করুন।',
                    'Result publication date falls on a public holiday. Provide an override reason to proceed.'
                  )}
                </p>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowHolidayOverride}
                    onChange={(e) => setAllowHolidayOverride(e.target.checked)}
                    className="rounded text-amber-600"
                  />
                  <span>
                    {pickLang(
                      'সরকারি ছুটির দিনেও প্রকাশনা অনুমোদন করছি',
                      'Approve publication on public holiday'
                    )}
                  </span>
                </label>
                {allowHolidayOverride && (
                  <input
                    type="text"
                    placeholder={pickLang(
                      'ছুটির দিনে প্রকাশনার বিশেষ কারণ লিখুন...',
                      'Enter special reason for holiday publication...'
                    )}
                    value={holidayOverrideReason}
                    onChange={(e) => setHolidayOverrideReason(e.target.value)}
                    className="w-full p-2 border border-amber-300 rounded-lg text-xs bg-white"
                  />
                )}
              </div>
            )}

            <form
              onSubmit={showEditExamModal ? handleUpdateExam : handleCreateExam}
              className="space-y-4"
            >
              {!showEditExamModal && (
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    {pickLang('পরীক্ষার ধরন নির্বাচন:', 'Select Exam Preset:')}
                  </label>
                  <select
                    value={formExamNamePreset}
                    onChange={(e) => handleExamPresetChange(e.target.value)}
                    className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium"
                  >
                    <option value="১ম সাময়িক পরীক্ষা">
                      {pickLang('১ম সাময়িক পরীক্ষা', '1st Terminal Examination')}
                    </option>
                    <option value="২য় সাময়িক পরীক্ষা">
                      {pickLang('২য় সাময়িক পরীক্ষা', '2nd Terminal Examination')}
                    </option>
                    <option value="অর্ধ-বার্ষিক পরীক্ষা">
                      {pickLang('অর্ধ-বার্ষিক পরীক্ষা', 'Half-Yearly Examination')}
                    </option>
                    <option value="প্রাক-নির্বাচনী পরীক্ষা">
                      {pickLang('প্রাক-নির্বাচনী পরীক্ষা', 'Pre-test Examination')}
                    </option>
                    <option value="বার্ষিক ও চূড়ান্ত পরীক্ষা">
                      {pickLang('বার্ষিক ও চূড়ান্ত পরীক্ষা', 'Annual & Final Examination')}
                    </option>
                    <option value="মডেল টেস্ট পরীক্ষা">
                      {pickLang('মডেল টেস্ট পরীক্ষা', 'Model Test Examination')}
                    </option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    {pickLang('পরীক্ষার বাংলা নাম:', 'Exam Name (Bangla):')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formNameBangla}
                    onChange={(e) => setFormNameBangla(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    {pickLang('পরীক্ষার ইংরেজি নাম:', 'Exam Name (English):')}
                  </label>
                  <input
                    type="text"
                    value={formNameEnglish}
                    onChange={(e) => setFormNameEnglish(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/60 space-y-3">
                <span className="text-[11px] font-bold text-slate-700 block uppercase">
                  {pickLang('পরীক্ষার সময়সূচির ১০-দফা তারিখসমূহ:', 'Exam Schedule Milestone Dates:')}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      {pickLang('১. পরীক্ষা শুরুর তারিখ:', '1. Exam Start Date:')}
                    </label>
                    <input
                      type="date"
                      required
                      value={formStartDate}
                      onChange={(e) => setFormStartDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      {pickLang('২. পরীক্ষা সমাপ্তির তারিখ:', '2. Exam End Date:')}
                    </label>
                    <input
                      type="date"
                      required
                      value={formEndDate}
                      onChange={(e) => setFormEndDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      {pickLang('৩. রুটিন প্রকাশের তারিখ:', '3. Routine Publication Date:')}
                    </label>
                    <input
                      type="date"
                      value={formRoutinePubDate}
                      onChange={(e) => setFormRoutinePubDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      {pickLang('৪. প্রবেশপত্র বিতরণের তারিখ:', '4. Admit Card Distribution:')}
                    </label>
                    <input
                      type="date"
                      value={formAdmitCardDate}
                      onChange={(e) => setFormAdmitCardDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      {pickLang('৫. নম্বর এন্ট্রি শুরু:', '5. Marks Entry Start:')}
                    </label>
                    <input
                      type="date"
                      value={formMarksStartDate}
                      onChange={(e) => setFormMarksStartDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-rose-700 block mb-1">
                      {pickLang('৬. নম্বর এন্ট্রি শেষ সময়সীমা:', '6. Marks Entry Deadline:')}
                    </label>
                    <input
                      type="date"
                      value={formMarksDeadline}
                      onChange={(e) => setFormMarksDeadline(e.target.value)}
                      className="w-full p-2 text-xs border border-rose-300 rounded-xl bg-white text-rose-900 font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      {pickLang('৭. ফলাফল প্রস্তুতের তারিখ:', '7. Result Preparation Date:')}
                    </label>
                    <input
                      type="date"
                      value={formResultPrepDate}
                      onChange={(e) => setFormResultPrepDate(e.target.value)}
                      className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-purple-700 block mb-1">
                      {pickLang('৮. ফলাফল প্রকাশের তারিখ:', '8. Result Publication Date:')}
                    </label>
                    <input
                      type="date"
                      value={formResultPubDate}
                      onChange={(e) => setFormResultPubDate(e.target.value)}
                      className="w-full p-2 text-xs border border-purple-300 rounded-xl bg-white text-purple-900 font-bold"
                    />
                  </div>
                </div>
              </div>

              {showEditExamModal && (
                <div>
                  <label className="text-xs font-bold text-rose-800 block mb-1">
                    {pickLang(
                      'তারিখ বা সময়সূচি পরিবর্তনের কারণ (অডিট ট্রেইল সংরক্ষণের জন্য বাধ্যতামূলক):',
                      'Reason for Schedule Change (Mandatory for Audit Trail):'
                    )}
                  </label>
                  <textarea
                    required
                    rows={2}
                    placeholder={pickLang(
                      'যেমন: শিক্ষা মন্ত্রণালয়ের নতুন নোটিশ বা প্রাকৃতিক কারণে রুটিন পুনর্নির্ধারণ...',
                      'e.g. Rescheduled per new Ministry of Education notice...'
                    )}
                    value={formChangeReason}
                    onChange={(e) => setFormChangeReason(e.target.value)}
                    className="w-full p-2 text-xs border border-rose-300 rounded-xl focus:ring-2 focus:ring-rose-500 bg-rose-50/30"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {pickLang('পরীক্ষার্থী শ্রেণি সমূহ:', 'Participating Classes:')}
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-xs">
                  {classes.map((cls) => {
                    const isChecked = formClasses.includes(cls.id);
                    return (
                      <label
                        key={cls.id}
                        className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-slate-200 cursor-pointer"
                      >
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
                        <span className="truncate">
                          {getClassNameLocalized(cls, language, classes)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddExamModal(false);
                    setShowEditExamModal(null);
                  }}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-sky-700 text-white rounded-xl text-xs font-bold hover:bg-sky-800 shadow-sm"
                >
                  {showEditExamModal
                    ? pickLang('পরিবর্তন সংরক্ষণ করুন', 'Save Changes')
                    : pickLang('সময়সূচি তৈরি করুন', 'Create Schedule')}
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
                <h3 className="text-base font-bold text-slate-900">
                  {pickLang('পরীক্ষা বাতিলকরণ নিশ্চিতকরণ', 'Confirm Exam Cancellation')}
                </h3>
                <p className="text-xs text-slate-500">
                  {pickLang(showCancelModal.nameBangla, showCancelModal.nameEnglish)}
                </p>
              </div>
            </div>

            {modalError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
                {modalError}
              </div>
            )}

            <p className="text-xs text-slate-600 leading-relaxed">
              {pickLang(
                'আপনি কি নিশ্চিত যে এই পরীক্ষাটি বাতিল করতে চান? বাতিলকৃত পরীক্ষার নম্বর এন্ট্রি ও ফলাফল প্রকাশনা স্বয়ংক্রিয়ভাবে বন্ধ থাকবে।',
                'Are you sure you want to cancel this examination? Marks entry and result publication will be disabled.'
              )}
            </p>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                {pickLang('বাতিলকরণের কারণ (বাধ্যতামূলক):', 'Cancellation Reason (Required):')}
              </label>
              <textarea
                required
                rows={3}
                placeholder={pickLang(
                  'বাতিলকরণের প্রশাসনিক কারণ উল্লেখ করুন...',
                  'Enter the administrative reason for cancellation...'
                )}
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
                {pickLang('ফিরে যান', 'Go Back')}
              </button>
              <button
                onClick={handleConfirmCancelExam}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm"
              >
                {pickLang('হ্যাঁ, বাতিল নিশ্চিত করুন', 'Confirm Cancellation')}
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
                  {pickLang('তারিখ পরিবর্তনের ইতিহাস ও অডিট ট্রেইল', 'Date Change History & Audit Trail')}
                </h3>
                <p className="text-xs text-slate-500">
                  {pickLang(showAuditHistoryModal.nameBangla, showAuditHistoryModal.nameEnglish)}
                </p>
              </div>
              <button
                onClick={() => setShowAuditHistoryModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-3 pr-1">
              {(showAuditHistoryModal.changeHistory?.length || 0) === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  {pickLang(
                    'এখনও এই পরীক্ষার কোনো তারিখ পরিবর্তন বা সংশোধন রেকর্ড করা হয়নি।',
                    'No date changes or modifications have been recorded for this exam yet.'
                  )}
                </div>
              ) : (
                showAuditHistoryModal.changeHistory?.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sky-900 bg-sky-100 px-2 py-0.5 rounded text-[10px]">
                        {language === 'bn' ? log.fieldNameBangla || log.field : log.field}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {formatDateLoc(log.timestamp)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-slate-700 font-mono text-[11px]">
                      <span className="line-through text-slate-400">
                        {log.oldValue || pickLang('(খালি)', '(empty)')}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                      <span className="font-bold text-emerald-700">
                        {log.newValue || pickLang('(খালি)', '(empty)')}
                      </span>
                    </div>

                    <p className="text-slate-600 text-[11px]">
                      <b>{pickLang('কারণ:', 'Reason:')}</b> {log.reason}
                    </p>
                    <p className="text-slate-400 text-[10px]">
                      {pickLang('পরিবর্তনকারী:', 'Changed By:')} {log.changedBy}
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
                {pickLang('বন্ধ করুন', 'Close')}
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
                  {pickLang(
                    'ফলাফল পূর্বরূপ ও প্রশাসনিক যাচাইকরণ',
                    'Result Preview & Administrative Verification'
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {pickLang(showPreviewResultsModal.nameBangla, showPreviewResultsModal.nameEnglish)}
                </p>
              </div>
              <button
                onClick={() => setShowPreviewResultsModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const resList = results.filter((r) => r.examId === showPreviewResultsModal.id);
              return (
                <div className="overflow-y-auto flex-1">
                  {resList.length === 0 ? (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      {pickLang(
                        'এই পরীক্ষার জন্য এখনও কোনো নম্বর এন্ট্রি বা ফলাফল প্রস্তুত করা হয়নি।',
                        'No marks have been entered or results prepared for this exam yet.'
                      )}
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                          <tr>
                            <th className="p-3">{pickLang('রোল', 'Roll')}</th>
                            <th className="p-3">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                            <th className="p-3">{pickLang('শ্রেণি ও শাখা', 'Class & Section')}</th>
                            <th className="p-3 text-center">{pickLang('মোট নম্বর', 'Total Marks')}</th>
                            <th className="p-3 text-center">GPA</th>
                            <th className="p-3 text-center">{pickLang('গ্রেড', 'Grade')}</th>
                            <th className="p-3 text-center">{pickLang('অবস্থা', 'Status')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {resList.map((r) => (
                            <tr key={r.id} className="hover:bg-slate-50">
                              <td className="p-3 font-mono font-bold text-slate-800">
                                {localizeDigits(r.rollNo, language)}
                              </td>
                              <td className="p-3 font-bold text-slate-900">
                                {pickLang(r.studentNameBangla, r.studentNameEnglish || r.studentNameBangla)}
                              </td>
                              <td className="p-3 text-slate-600">
                                {getClassNameLocalized(r.classId, language, classes)} (
                                {getSectionNameLocalized(r.section, language)})
                              </td>
                              <td className="p-3 text-center font-mono font-bold text-slate-800">
                                {formatNumLoc(r.totalMarks)}
                              </td>
                              <td className="p-3 text-center font-mono font-bold text-purple-700">
                                {formatNumLoc(r.gpa, 2)}
                              </td>
                              <td className="p-3 text-center font-bold text-slate-800">{r.grade}</td>
                              <td className="p-3 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                    r.passStatus
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {r.passStatus
                                    ? pickLang('উত্তীর্ণ', 'Passed')
                                    : pickLang('অনুত্তীর্ণ', 'Failed')}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="pt-3 border-t flex items-center justify-between">
              <span className="text-xs text-slate-500">
                {pickLang('মোট পরীক্ষার্থী:', 'Total Examinees:')}{' '}
                {formatNumLoc(
                  results.filter((r) => r.examId === showPreviewResultsModal.id).length
                )}{' '}
                {pickLang('জন', 'Students')}
              </span>
              <button
                onClick={() => setShowPreviewResultsModal(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
              >
                {pickLang('বন্ধ করুন', 'Close')}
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
                <h3 className="text-base font-bold text-slate-900">
                  {pickLang('ফলাফল প্রকাশনা অনুমোদন', 'Result Publication Approval')}
                </h3>
                <p className="text-xs text-slate-500">
                  {pickLang(
                    showPublishConfirmModal.nameBangla,
                    showPublishConfirmModal.nameEnglish
                  )}
                </p>
              </div>
            </div>

            {modalError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
                {modalError}
              </div>
            )}

            <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs text-emerald-950 space-y-1.5">
              <p className="font-bold">{pickLang('গুরুত্বপূর্ণ অনুমোদন:', 'Important Approval:')}</p>
              <p>
                {pickLang(
                  'অনুমোদনের পর ফলাফল শিক্ষার্থী এবং তাদের অভিভাবক পোর্টালে সরাসরি উন্মুক্ত হবে এবং রেজাল্ট কার্ড দৃশ্যমান হবে।',
                  'Once approved, results become immediately visible in the Student and Guardian portals.'
                )}
              </p>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                {pickLang('প্রকাশনা অনুমোদন মন্তব্য / রেফারেন্স:', 'Approval Note / Reference:')}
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
              <span>
                {pickLang(
                  'শিক্ষক ও অভিভাবকদের সিস্টেমে ইন-অ্যাপ / এসএমএস নোটিফিকেশন পাঠান',
                  'Send in-app / SMS notifications to Teachers and Guardians'
                )}
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowPublishConfirmModal(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                onClick={handlePublishResults}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-sm"
              >
                {pickLang('হ্যাঁ, প্রকাশ করুন', 'Publish Now')}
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
                <h3 className="text-base font-bold text-slate-900">
                  {pickLang('ফলাফল প্রকাশ স্থগিতকরণ', 'Postpone Result Publication')}
                </h3>
                <p className="text-xs text-slate-500">
                  {pickLang(showPostponeModal.nameBangla, showPostponeModal.nameEnglish)}
                </p>
              </div>
            </div>

            {modalError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
                {modalError}
              </div>
            )}

            <p className="text-xs text-slate-600 leading-relaxed">
              {pickLang(
                'ফলাফল স্থগিত করলে শিক্ষার্থী ও অভিভাবক পোর্টাল থেকে ফলাফল পুনরায় গোপন করা হবে। পরবর্তীতে যে কোনো সময় পুনরায় উন্মুক্ত করা যাবে।',
                'Postponing hides the results from Student and Guardian portals until you choose to re-publish them.'
              )}
            </p>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                {pickLang('স্থগিতকরণের সুনির্দিষ্ট কারণ (বাধ্যতামূলক):', 'Reason for Postponement (Required):')}
              </label>
              <textarea
                required
                rows={3}
                placeholder={pickLang(
                  'যেমন: উত্তরপত্র পুনর্নিরীক্ষণ বা বিশেষ প্রশাসনিক সমন্বয়...',
                  'e.g. Answer script re-scrutiny or administrative review...'
                )}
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
                {pickLang('ফিরে যান', 'Go Back')}
              </button>
              <button
                onClick={handlePostponeResults}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-sm"
              >
                {pickLang('স্থগিত নিশ্চিত করুন', 'Confirm Postponement')}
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
                  {showEditHolidayModal
                    ? pickLang('সরকারি ছুটির তথ্য সম্পাদনা', 'Edit Official Holiday')
                    : pickLang('নতুন সরকারি ছুটি অন্তর্ভুক্তি', 'Add New Official Holiday')}
                </h3>
                <p className="text-xs text-slate-500">
                  {pickLang(
                    'বাংলাদেশ সরকারের বাৎসরিক ছুটির গেজেট তালিকা',
                    'Annual Government Holiday Gazette List'
                  )}
                </p>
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

            {modalError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveHoliday} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {pickLang('ছুটির বাংলা শিরোনাম:', 'Holiday Title (Bangla):')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={pickLang('যেমন: স্বাধীনতা ও জাতীয় দিবস', 'e.g. স্বাধীনতা ও জাতীয় দিবস')}
                  value={holTitleBangla}
                  onChange={(e) => setHolTitleBangla(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {pickLang('ছুটির ইংরেজি শিরোনাম:', 'Holiday Title (English):')}
                </label>
                <input
                  type="text"
                  placeholder={pickLang(
                    'ইংরেজি নাম লিখুন...',
                    'e.g. Independence & National Day'
                  )}
                  value={holTitleEnglish}
                  onChange={(e) => setHolTitleEnglish(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    {pickLang('শুরুর তারিখ:', 'Start Date:')}
                  </label>
                  <input
                    type="date"
                    required
                    value={holStartDate}
                    onChange={(e) => setHolStartDate(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    {pickLang('সমাপ্তির তারিখ:', 'End Date:')}
                  </label>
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
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {pickLang('ছুটির ক্যাটাগরি:', 'Holiday Category:')}
                </label>
                <select
                  value={holCategory}
                  onChange={(e) => setHolCategory(e.target.value as HolidayCategory)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="government">{pickLang('সরকারি সাধারণ ছুটি', 'Government Holiday')}</option>
                  <option value="religious">{pickLang('ধর্মীয় উৎসব ছুটি', 'Religious Holiday')}</option>
                  <option value="national">{pickLang('জাতীয় দিবস', 'National Day')}</option>
                  <option value="school">{pickLang('বিদ্যালয় অবকাশ', 'School Vacation')}</option>
                  <option value="emergency">
                    {pickLang('জরুরি ছুটি / প্রাকৃতিক দুর্যোগ', 'Emergency Closure')}
                  </option>
                  <option value="other">{pickLang('অন্যান্য', 'Other')}</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {pickLang('সরকারি গেজেট / পরিপত্র রেফারেন্স:', 'Official Gazette / Circular Ref:')}
                </label>
                <input
                  type="text"
                  placeholder={pickLang(
                    'যেমন: জনপ্রশাসন মন্ত্রণালয় প্রজ্ঞাপন নং ০৫.০০.০০০০...',
                    'e.g. Ministry of Public Administration Notification No...'
                  )}
                  value={holGazetteRef}
                  onChange={(e) => setHolGazetteRef(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {pickLang('বিবরণ / নির্দেশনা:', 'Description / Notes:')}
                </label>
                <textarea
                  rows={2}
                  placeholder={pickLang(
                    'ছুটির নিয়মাবলি বা জাতীয় পতাকা উত্তোলন নির্দেশনা...',
                    'Holiday rules or national flag hoisting instructions...'
                  )}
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
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-sm"
                >
                  {pickLang('সংরক্ষণ করুন', 'Save Holiday')}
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
                <h3 className="text-base font-bold text-slate-900">
                  {pickLang('সরকারি ছুটির পরিপত্র / গেজেট আপলোড', 'Upload Official Circular / Gazette')}
                </h3>
                <p className="text-xs text-slate-500">
                  {pickLang(
                    'পিডিএফ বা ছবি ফরম্যাটের অফিশিয়াল নথি সংরক্ষণ',
                    'Archive official documents in PDF or Image format'
                  )}
                </p>
              </div>
              <button
                onClick={() => setShowUploadDocModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
                {modalError}
              </div>
            )}

            <form onSubmit={handleUploadCircularDoc} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {pickLang('পরিপত্রের শিরোনাম:', 'Circular Title:')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={pickLang(
                    'যেমন: সরকারি ছুটি তালিকা গেজেট ২০২৬',
                    'e.g. Official Government Holiday Gazette 2026'
                  )}
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {pickLang('গেজেট / পরিপত্র স্মারক নং:', 'Gazette / Circular Memo No:')}
                </label>
                <input
                  type="text"
                  placeholder={pickLang(
                    'স্মারক নং: ০৫.০০.০০০০.১৭৩.০৮.০১২...',
                    'Memo No: 05.00.0000.173.08.012...'
                  )}
                  value={docGazetteNo}
                  onChange={(e) => setDocGazetteNo(e.target.value)}
                  className="w-full p-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {pickLang('ফাইল নির্বাচন (পিডিএফ / ছবি):', 'Choose File (PDF / Image):')}
                </label>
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
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-sm"
                >
                  {pickLang('আপলোড করুন', 'Upload Document')}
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
                {pickLang(
                  `বাৎসরিক পরীক্ষা সময়সূচি ও একাডেমিক ক্যালেন্ডার ${localizeDigits(selectedYear, 'bn')}`,
                  `Annual Exam Schedule & Academic Calendar ${selectedYear}`
                )}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 bg-sky-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <Printer className="w-4 h-4" /> {pickLang('প্রিন্ট করুন', 'Print')}
                </button>
                <button
                  onClick={() => setShowPrintExamCalendarModal(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-4 border rounded-xl bg-white print:border-none print:p-0">
              <div className="text-center border-b pb-4 mb-4">
                <h1 className="text-xl font-black text-slate-900 font-serif">{instName}</h1>
                <p className="text-xs text-slate-600 font-medium">
                  {pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish)} |{' '}
                  {pickLang('স্কুল কোড:', 'School Code:')}{' '}
                  {localizeDigits(schoolInfo.schoolCode, language)} | EMIS:{' '}
                  {localizeDigits(schoolInfo.emisCode, language)}
                </p>
                <h2 className="text-sm font-bold text-sky-900 mt-2 bg-sky-50 py-1 rounded">
                  {pickLang(
                    `বাৎসরিক পরীক্ষা সময়সূচি ও ফলাফল প্রকাশের ক্যালেন্ডার – সেশন ${localizeDigits(selectedYear, 'bn')}`,
                    `Annual Exam Schedule & Result Publication Calendar – Session ${selectedYear}`
                  )}
                </h2>
              </div>

              <table className="w-full text-left text-xs border border-slate-200">
                <thead className="bg-slate-100 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-2 border-r">{pickLang('পরীক্ষার নাম', 'Exam Name')}</th>
                    <th className="p-2 border-r">{pickLang('পরীক্ষা শুরু', 'Start Date')}</th>
                    <th className="p-2 border-r">{pickLang('পরীক্ষা শেষ', 'End Date')}</th>
                    <th className="p-2 border-r">{pickLang('রুটিন প্রকাশ', 'Routine Date')}</th>
                    <th className="p-2 border-r">{pickLang('প্রবেশপত্র বিতরণ', 'Admit Card')}</th>
                    <th className="p-2 border-r">{pickLang('নম্বর এন্ট্রি শেষ', 'Marks Deadline')}</th>
                    <th className="p-2">{pickLang('ফলাফল প্রকাশ', 'Result Pub')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredExams.map((ex) => (
                    <tr key={ex.id}>
                      <td className="p-2 border-r font-bold text-slate-800">
                        {pickLang(ex.nameBangla, ex.nameEnglish)}
                      </td>
                      <td className="p-2 border-r font-mono">{formatDateLoc(ex.startDate)}</td>
                      <td className="p-2 border-r font-mono">{formatDateLoc(ex.endDate)}</td>
                      <td className="p-2 border-r font-mono">
                        {ex.routinePublicationDate ? formatDateLoc(ex.routinePublicationDate) : '-'}
                      </td>
                      <td className="p-2 border-r font-mono">
                        {ex.admitCardDistributionDate
                          ? formatDateLoc(ex.admitCardDistributionDate)
                          : '-'}
                      </td>
                      <td className="p-2 border-r font-mono font-bold text-rose-700">
                        {ex.marksEntryDeadline ? formatDateLoc(ex.marksEntryDeadline) : '-'}
                      </td>
                      <td className="p-2 font-mono font-bold text-purple-800">
                        {ex.resultPublicationDate ? formatDateLoc(ex.resultPublicationDate) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-12 flex justify-between text-center pt-8 border-t text-xs">
                <div>
                  <div className="w-40 border-t border-slate-400 pt-1 font-bold">
                    {pickLang('আহ্বায়ক, পরীক্ষা কমিটি', 'Convener, Exam Committee')}
                  </div>
                </div>
                <div>
                  <div className="w-44 border-t border-slate-400 pt-1 font-bold">
                    {headName}
                  </div>
                  <p className="text-[10px] text-slate-500">
                    {pickLang('প্রধান শিক্ষক', 'Headteacher')} • {instName}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 10. INLINE CONFIRMATION MODAL FOR HOLIDAY / CIRCULAR DELETE */}
      {pendingDeleteTarget && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2.5 bg-rose-100 rounded-xl">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {pickLang('রেকর্ড মুছে ফেলার নিশ্চিতকরণ', 'Confirm Deletion')}
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {pendingDeleteTarget.type === 'holiday'
                ? pickLang(
                    `আপনি কি নিশ্চিত যে "${pendingDeleteTarget.title}" ছুটির রেকর্ডটি মুছে ফেলতে চান?`,
                    `Are you sure you want to delete the holiday record "${pendingDeleteTarget.title}"?`
                  )
                : pickLang(
                    `আপনি কি নিশ্চিত যে "${pendingDeleteTarget.title}" পরিপত্রটি মুছে ফেলতে চান?`,
                    `Are you sure you want to delete the circular "${pendingDeleteTarget.title}"?`
                  )}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteTarget(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={executePendingDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm"
              >
                {pickLang('হ্যাঁ, মুছে ফেলুন', 'Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
