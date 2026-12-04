import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import { FeeReceipt } from '../types';
import { PrintableReceipt } from '../components/PrintableReceipt';
import { UserAvatar } from '../components/common/UserAvatar';
import { BangladeshPhoneInput } from '../components/common/BangladeshPhoneInput';
import {
  formatDateDDMMYYYY,
  formatDateLocalized,
  getTodayISODate,
  localizeDigits,
} from '../utils/dateUtils';
import {
  LanguageCode,
  getClassNameLocalized,
  getDesignationLocalized,
  localizeServerMessage,
} from '../data/translations';
import {
  Receipt,
  Plus,
  Search,
  Printer,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  X,
  ShieldCheck,
  Trash2,
  Archive,
  CheckSquare,
  Square,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface FeeHeadOption {
  id: string;
  name: string;
  defaultAmount: number;
}

const getAvailableFeeHeads = (language: LanguageCode): FeeHeadOption[] => [
  { id: 'tuition', name: language === 'bn' ? 'মাসিক বেতন' : 'Monthly Tuition Fee', defaultAmount: 0 },
  { id: 'exam_1st', name: language === 'bn' ? '১ম সাময়িক পরীক্ষার ফি' : '1st Terminal Examination Fee', defaultAmount: 600 },
  { id: 'exam', name: language === 'bn' ? '২য় সাময়িক পরীক্ষার ফি' : '2nd Terminal Examination Fee', defaultAmount: 600 },
  { id: 'exam_pre_test', name: language === 'bn' ? 'প্রাক-নির্বাচনী পরীক্ষার ফি' : 'Pre-Test Examination Fee', defaultAmount: 700 },
  { id: 'exam_final', name: language === 'bn' ? 'বার্ষিক / চূড়ান্ত পরীক্ষার ফি' : 'Final Examination Fee', defaultAmount: 800 },
  { id: 'lab', name: language === 'bn' ? 'আইসিটি ও কম্পিউটার ল্যাব ফি' : 'ICT & Computer Lab Fee', defaultAmount: 300 },
  { id: 'sports', name: language === 'bn' ? 'বার্ষিক ক্রীড়া ও সাংস্কৃতিক ফি' : 'Annual Sports & Cultural Fee', defaultAmount: 300 },
  { id: 'session', name: language === 'bn' ? 'সেশন চার্জ ও উন্নয়ন ফি' : 'Session Charge & Development Fee', defaultAmount: 1200 },
  { id: 'admission', name: language === 'bn' ? 'নতুন ভর্তি ফি' : 'New Admission Fee', defaultAmount: 2500 },
  { id: 'transport', name: language === 'bn' ? 'বিদ্যালয় পরিবহন ফি' : 'School Transport Fee', defaultAmount: 1000 },
  { id: 'coaching', name: language === 'bn' ? 'বিশেষ মডেল টেস্ট ও কোচিং ফি' : 'Special Model Test & Coaching Fee', defaultAmount: 500 },
];

interface FeeCollectionScreenProps {
  initialTab?: 'active' | 'deleted';
  onBack?: () => void;
}

export const FeeCollectionScreen: React.FC<FeeCollectionScreenProps> = ({ initialTab, onBack }) => {
  const {
    students,
    classes,
    feeReceipts,
    collectFee,
    verifyFeeReceipt,
    reverseFeeReceipt,
    deleteFeeReceipt,
    restoreFeeReceipt,
    bulkDeleteFeeReceipts,
    updateStudent,
    currentRole,
    currentUser,
    isAuthenticated,
    teachers,
    schoolInfo,
    language,
    t,
    pickLang,
    formatNumLoc,
    formatMoneyLoc,
    getScreenState,
    setScreenState,
  } = useSchool();

  const canCollectOrEditFees = isAuthenticated && currentRole === 'headteacher';
  const isAdminReadOnly = isAuthenticated && currentRole === 'admin';
  const isStudentOrGuardian = isAuthenticated && (currentRole === 'student' || currentRole === 'guardian');
  const canAccessFeeReceipts = canCollectOrEditFees || isAdminReadOnly || isStudentOrGuardian;

  const savedFeeState = getScreenState('fee_collection_screen', {
    searchQuery: '',
    activeTab: 'active' as 'active' | 'deleted',
  });

  const availableFeeHeads = useMemo(() => getAvailableFeeHeads(language), [language]);

  const authorizedCollectors = useMemo(() => {
    const htTeacher = teachers.find((tch) => tch.role === 'headteacher');
    return [
      {
        name: pickLang(
          htTeacher?.nameBangla || schoolInfo.headteacherNameBangla || 'মোঃ সোহেল রানা',
          htTeacher?.nameEnglish || schoolInfo.headteacherNameEnglish || 'Md. Sohel Rana'
        ),
        designation: getDesignationLocalized('headteacher', language),
        role: 'headteacher',
      },
    ];
  }, [teachers, schoolInfo, language]);

  const [searchQuery, setSearchQuery] = useState<string>(savedFeeState.searchQuery);
  const [activeTab, setActiveTab] = useState<'active' | 'deleted'>(
    canCollectOrEditFees ? initialTab || savedFeeState.activeTab : 'active'
  );

  useEffect(() => {
    if (initialTab) {
      setActiveTab(canCollectOrEditFees ? initialTab : 'active');
    }
  }, [initialTab, canCollectOrEditFees]);

  useEffect(() => {
    if (!canCollectOrEditFees && activeTab !== 'active') {
      setActiveTab('active');
    }
  }, [canCollectOrEditFees, activeTab]);

  useEffect(() => {
    setScreenState('fee_collection_screen', {
      searchQuery,
      activeTab,
    });
  }, [searchQuery, activeTab, setScreenState]);

  const [selectedReceiptIds, setSelectedReceiptIds] = useState<string[]>([]);
  const [deletingReceipt, setDeletingReceipt] = useState<FeeReceipt | null>(null);
  const [deleteReason, setDeleteReason] = useState<string>('');
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState<boolean>(false);
  const [bulkDeleteReason, setBulkDeleteReason] = useState<string>('');
  const [bulkDeleteError, setBulkDeleteError] = useState<string | null>(null);
  const [isNewReceiptOpen, setIsNewReceiptOpen] = useState<boolean>(false);
  const [selectedReceiptForPrint, setSelectedReceiptForPrint] = useState<FeeReceipt | null>(null);
  const [reversingReceiptId, setReversingReceiptId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState<string>('');
  const [reverseError, setReverseError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [formErrorMessage, setFormErrorMessage] = useState<string | null>(null);

  const showErrorToast = (msg: string) => {
    setErrorToast(msg);
    setTimeout(() => setErrorToast(null), 5000);
  };

  // Form State: 1. Class -> 2. Student Name -> 3. Roll Number
  const [selectedClassId, setSelectedClassId] = useState<string>(() => {
    if (students.length > 0 && students[0].classId) {
      return students[0].classId;
    }
    return classes[0]?.id || 'play';
  });

  // Students belonging strictly to selected class
  const classStudents = useMemo(() => {
    return students.filter((s) => s.classId === selectedClassId);
  }, [students, selectedClassId]);

  const [selectedStudentId, setSelectedStudentId] = useState<string>(() => {
    const initialClassId = students[0]?.classId || classes[0]?.id || 'play';
    const initialClassStudents = students.filter((s) => s.classId === initialClassId);
    return initialClassStudents[0]?.id || students[0]?.id || '';
  });

  useEffect(() => {
    if (classStudents.length > 0) {
      if (!classStudents.some((s) => s.id === selectedStudentId)) {
        setSelectedStudentId(classStudents[0].id);
      }
    } else {
      setSelectedStudentId('');
    }
  }, [selectedClassId, classStudents, selectedStudentId]);

  const selectedStudent = useMemo(() => {
    return students.find((s) => s.id === selectedStudentId && s.classId === selectedClassId);
  }, [students, selectedStudentId, selectedClassId]);

  const [selectedHeadIds, setSelectedHeadIds] = useState<string[]>(['tuition']);
  const selectedHeads = useMemo(
    () => availableFeeHeads.filter((h) => selectedHeadIds.includes(h.id)),
    [availableFeeHeads, selectedHeadIds]
  );

  const [customItemAmounts, setCustomItemAmounts] = useState<Record<string, number | string>>({});
  const [previousDue, setPreviousDue] = useState<number>(0);
  const [discountOrWaiver, setDiscountOrWaiver] = useState<number>(0);
  const [currentReceivedAmount, setCurrentReceivedAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bkash' | 'nagad' | 'rocket' | 'bank'>('cash');
  const [paymentDateRaw, setPaymentDateRaw] = useState<string>(getTodayISODate());
  const [transactionId, setTransactionId] = useState<string>('');
  const [senderPhone, setSenderPhone] = useState<string>('');
  const [senderName, setSenderName] = useState<string>('');
  const [paymentStatus, setPaymentStatus] = useState<'verified' | 'pending'>('verified');
  const [note, setNote] = useState<string>('');
  const [saveTuitionToProfile, setSaveTuitionToProfile] = useState<boolean>(true);

  const [selectedCollectorIndex, setSelectedCollectorIndex] = useState<number>(() => {
    if (currentRole === 'headteacher' || currentRole === 'admin') return 0;
    if (currentRole === 'assistant_headteacher') return 1;
    if (currentRole === 'teacher') return 2;
    return 0;
  });

  useEffect(() => {
    if (currentRole === 'headteacher' || currentRole === 'admin') setSelectedCollectorIndex(0);
    else if (currentRole === 'assistant_headteacher') setSelectedCollectorIndex(1);
    else if (currentRole === 'teacher') setSelectedCollectorIndex(2);
  }, [currentRole]);

  // Initialize fee amounts dynamically when selectedStudent changes
  useEffect(() => {
    if (!selectedStudent) return;

    const savedTuition = selectedStudent.tuitionFee;
    setCustomItemAmounts((prev) => {
      const updated = { ...prev };
      if (savedTuition !== undefined && savedTuition !== null) {
        updated['tuition'] = Number(savedTuition);
      } else {
        delete updated['tuition'];
      }
      return updated;
    });

    const studentReceipts = feeReceipts.filter(
      (r) => r.studentId === selectedStudent.id && !r.isReversed && !r.isDeleted
    );
    if (studentReceipts.length > 0) {
      const latestReceipt = studentReceipts[0];
      setPreviousDue(Math.max(0, Number(latestReceipt.remainingDue) || 0));
    } else {
      setPreviousDue(Math.max(0, Number((selectedStudent as any).previousDue) || 0));
    }
  }, [selectedStudentId, feeReceipts, students]);

  const totalCharged = selectedHeads.reduce((sum, head) => {
    const rawVal = customItemAmounts[head.id];
    const val = rawVal !== undefined && rawVal !== '' ? Number(rawVal) : head.id === 'tuition' ? 0 : head.defaultAmount;
    return sum + (isNaN(val) ? 0 : val);
  }, 0);

  const grossPayable = Math.max(0, totalCharged + previousDue - discountOrWaiver);

  useEffect(() => {
    setCurrentReceivedAmount(grossPayable);
  }, [grossPayable]);

  const remainingBalance = Math.max(0, grossPayable - currentReceivedAmount);

  const handleToggleHead = (head: FeeHeadOption) => {
    const isPresent = selectedHeadIds.includes(head.id);
    if (isPresent) {
      setSelectedHeadIds(selectedHeadIds.filter((id) => id !== head.id));
      const newAmounts = { ...customItemAmounts };
      delete newAmounts[head.id];
      setCustomItemAmounts(newAmounts);
    } else {
      setSelectedHeadIds([...selectedHeadIds, head.id]);
      setCustomItemAmounts({
        ...customItemAmounts,
        [head.id]:
          head.id === 'tuition'
            ? selectedStudent?.tuitionFee !== undefined
              ? Number(selectedStudent.tuitionFee)
              : ''
            : head.defaultAmount,
      });
    }
  };

  const handleItemAmountChange = (headId: string, val: number | string) => {
    setCustomItemAmounts((prev) => ({
      ...prev,
      [headId]: val,
    }));
  };

  const handleCreateReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || selectedStudent.classId !== selectedClassId) {
      setFormErrorMessage(
        pickLang(
          'ত্রুটি: শিক্ষার্থী ও শ্রেণির তথ্য সঠিক নয় অথবা কোনো শিক্ষার্থী নির্বাচিত নেই।',
          'Error: Invalid or mismatched student record.'
        )
      );
      return;
    }
    if (isSubmitting) return;

    if (currentReceivedAmount < 0) {
      setFormErrorMessage(
        pickLang('আদায়কৃত অর্থ শূন্য বা ধনাত্মক হতে হবে।', 'Received amount must be zero or positive.')
      );
      return;
    }

    if (selectedHeads.length === 0 && previousDue <= 0) {
      setFormErrorMessage(
        pickLang(
          'কমপক্ষে একটি ফি খাত নির্বাচন করুন অথবা পূর্ববর্তী বকেয়া নির্ধারণ করুন।',
          'Please select at least one fee head or enter a previous due amount.'
        )
      );
      return;
    }

    if (selectedHeads.some((h) => h.id === 'tuition')) {
      const tuitionVal = customItemAmounts['tuition'];
      if (tuitionVal === undefined || tuitionVal === '' || isNaN(Number(tuitionVal)) || Number(tuitionVal) < 0) {
        setFormErrorMessage(
          pickLang(
            'ত্রুটি: মাসিক বেতন নির্ধারণ করা আবশ্যক। শূন্য বা খালি মান দিয়ে রসিদ তৈরি করা যাবে না।',
            'Error: Monthly Tuition Fee is required and cannot be blank.'
          )
        );
        return;
      }

      if (saveTuitionToProfile || selectedStudent.tuitionFee !== Number(tuitionVal)) {
        updateStudent(selectedStudent.id, { tuitionFee: Number(tuitionVal) });
      }
    }

    setIsSubmitting(true);

    const activeCollector = authorizedCollectors[selectedCollectorIndex] || authorizedCollectors[0];

    const feeItems = selectedHeads.map((h) => {
      const customVal = customItemAmounts[h.id];
      const val =
        customVal !== undefined && customVal !== '' ? Number(customVal) : h.id === 'tuition' ? 0 : h.defaultAmount;
      return {
        name: h.name,
        amount: isNaN(val) ? 0 : Math.max(0, val),
      };
    });

    const calculatedTotalCharged = feeItems.reduce((sum, item) => sum + item.amount, 0);
    const calculatedGrossPayable = Math.max(0, calculatedTotalCharged + previousDue - discountOrWaiver);
    const calculatedRemainingDue = Math.max(0, calculatedGrossPayable - currentReceivedAmount);

    const formattedPaymentDate = formatDateDDMMYYYY(paymentDateRaw);
    const schoolDisplayName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);

    try {
      setFormErrorMessage(null);
      const newReceipt = collectFee(
        {
          studentId: selectedStudent.id,
          studentName: selectedStudent.nameBangla,
          studentNameEnglish: selectedStudent.nameEnglish,
          admissionNo: selectedStudent.admissionNo,
          classId: selectedStudent.classId,
          section: selectedStudent.section,
          rollNo: selectedStudent.rollNo,
          session: selectedStudent.session || '2026',
          date: formattedPaymentDate,
          paymentDateRaw: paymentDateRaw,
          feeItems,
          feeCategoryNames: selectedHeads.map((h) => h.name),
          totalCharged: calculatedTotalCharged,
          previousDue,
          discountOrWaiver,
          grossPayable: calculatedGrossPayable,
          amount: currentReceivedAmount,
          remainingDue: calculatedRemainingDue,
          paymentMethod,
          paymentStatus,
          transactionId: transactionId.trim() || undefined,
          senderPhone: senderPhone.trim() || undefined,
          senderName: senderName.trim() || undefined,
          note: note
            ? `${note} ${transactionId ? `(${transactionId})` : ''}`
            : transactionId
            ? transactionId
            : undefined,
          collectorName: activeCollector.name,
          collectorDesignation: activeCollector.designation,
          collectorSchool: schoolDisplayName,
          collectorRole: activeCollector.role,
        },
        {
          onSmsDelivery: (sms) => {
            if (sms?.triggered && sms?.sent) {
              setSuccessToast(
                pickLang(
                  `রসিদ #${newReceipt.receiptNo} সংরক্ষিত · অভিভাবকের নম্বরে (${sms.recipient}) স্বয়ংক্রিয় ফি পরিশোধ SMS পাঠানো হয়েছে ✓`,
                  `Receipt #${newReceipt.receiptNo} saved · Automated Fee SMS sent to ${sms.recipient} ✓`
                )
              );
              setTimeout(() => setSuccessToast(null), 6000);
            } else if (sms?.triggered && !sms?.sent && sms?.error) {
              showErrorToast(
                pickLang(
                  `রসিদ সংরক্ষিত হয়েছে, তবে স্বয়ংক্রিয় ফি SMS ব্যর্থ হয়েছে: ${sms.error}`,
                  `Receipt saved, but automated Fee SMS failed: ${sms.error}`
                )
              );
            }
          },
        }
      );

      setIsNewReceiptOpen(false);
      setIsSubmitting(false);
      setSelectedReceiptForPrint(newReceipt);
      setSuccessToast(
        paymentStatus === 'pending'
          ? pickLang(
              `মানি রসিদ #${newReceipt.receiptNo} অপেক্ষমান হিসেবে সংরক্ষিত হয়েছে। যাচাইয়ের পূর্বে প্রাতিষ্ঠানিক আয়ে যুক্ত হবে না।`,
              `Money Receipt #${newReceipt.receiptNo} saved as pending. It will not enter revenue until verified.`
            )
          : pickLang(
              `মানি রসিদ #${newReceipt.receiptNo} সফলভাবে তৈরি ও প্রাতিষ্ঠানিক রাজস্ব হিসেবে সংরক্ষিত হয়েছে।`,
              `Money Receipt #${newReceipt.receiptNo} created and recorded as verified revenue.`
            )
      );
      setTimeout(() => setSuccessToast(null), 5000);
    } catch (err: any) {
      setIsSubmitting(false);
      setFormErrorMessage(
        err?.message || pickLang('রসিদ সংরক্ষণকালে একটি ত্রুটি ঘটেছে।', 'An error occurred while saving the receipt.')
      );
    }
  };

  const handleVerifyReceipt = (receiptId: string) => {
    const res = verifyFeeReceipt(receiptId, {
      onSmsDelivery: (sms) => {
        if (sms?.triggered && sms?.sent) {
          setSuccessToast(
            pickLang(
              `রসিদ যাচাইকৃত · অভিভাবকের নম্বরে (${sms.recipient}) স্বয়ংক্রিয় ফি SMS পাঠানো হয়েছে ✓`,
              `Receipt verified · Automated Fee SMS sent to ${sms.recipient} ✓`
            )
          );
          setTimeout(() => setSuccessToast(null), 6000);
        } else if (sms?.triggered && !sms?.sent && sms?.error) {
          showErrorToast(
            pickLang(
              `রসিদ যাচাইকৃত, তবে স্বয়ংক্রিয় ফি SMS ব্যর্থ হয়েছে: ${sms.error}`,
              `Receipt verified, but automated Fee SMS failed: ${sms.error}`
            )
          );
        }
      },
    });
    if (res.success) {
      setSuccessToast(localizeServerMessage(res.message, language));
      setTimeout(() => setSuccessToast(null), 4000);
    } else {
      showErrorToast(localizeServerMessage(res.message, language));
    }
  };

  const handleConfirmReversal = () => {
    if (!reversingReceiptId || !reverseReason.trim()) {
      setReverseError(
        pickLang('রসিদ বাতিলের সুনির্দিষ্ট কারণ উল্লেখ করতে হবে।', 'Please provide a specific reason for reversal.')
      );
      return;
    }
    setReverseError(null);
    reverseFeeReceipt(reversingReceiptId, reverseReason.trim());
    setReversingReceiptId(null);
    setReverseReason('');
  };

  const handleConfirmSingleDelete = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletingReceipt) return;
    if (!deleteReason.trim()) {
      setDeleteModalError(
        pickLang('রসিদ মুছে ফেলার সুনির্দিষ্ট কারণ উল্লেখ করা বাধ্যতামূলক।', 'Deletion reason is mandatory.')
      );
      return;
    }
    setDeleteModalError(null);
    const res = deleteFeeReceipt(deletingReceipt.id, deleteReason.trim());
    if (res.success) {
      setSuccessToast(localizeServerMessage(res.message, language));
      setTimeout(() => setSuccessToast(null), 4000);
      setDeletingReceipt(null);
      setDeleteReason('');
      setSelectedReceiptIds((prev) => prev.filter((id) => id !== deletingReceipt.id));
    } else {
      setDeleteModalError(localizeServerMessage(res.message, language));
    }
  };

  const handleConfirmBulkDelete = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReceiptIds.length) return;
    if (!bulkDeleteReason.trim()) {
      setBulkDeleteError(
        pickLang('একযোগে রসিদ মুছে ফেলার সুনির্দিষ্ট কারণ উল্লেখ করা বাধ্যতামূলক।', 'Bulk deletion reason is mandatory.')
      );
      return;
    }
    setBulkDeleteError(null);
    const res = bulkDeleteFeeReceipts(selectedReceiptIds, bulkDeleteReason.trim());
    if (res.success) {
      setSuccessToast(localizeServerMessage(res.message, language));
      setTimeout(() => setSuccessToast(null), 4000);
      setIsBulkDeleteModalOpen(false);
      setBulkDeleteReason('');
      setSelectedReceiptIds([]);
    } else {
      setBulkDeleteError(localizeServerMessage(res.message, language));
    }
  };

  const handleRestoreReceipt = (receiptId: string) => {
    const res = restoreFeeReceipt(receiptId);
    if (res.success) {
      setSuccessToast(localizeServerMessage(res.message, language));
      setTimeout(() => setSuccessToast(null), 4000);
    } else {
      showErrorToast(localizeServerMessage(res.message, language));
    }
  };

  const scopedReceipts = useMemo(() => {
    if (canCollectOrEditFees || isAdminReadOnly) return feeReceipts;
    if (currentRole === 'guardian') {
      const allowedIds = new Set(currentUser?.childrenIds || []);
      return feeReceipts.filter(
        (r) =>
          !r.isDeleted &&
          !r.isReversed &&
          (!r.paymentStatus || r.paymentStatus === 'verified') &&
          allowedIds.has(r.studentId)
      );
    }
    if (currentRole === 'student') {
      const cleanMob = (currentUser?.mobile || '').replace(/[^0-9]/g, '');
      const matchingStudentIds = new Set(
        students
          .filter(
            (s) =>
              (currentUser?.userId && (s.id === currentUser.userId || s.admissionNo === currentUser.userId)) ||
              (cleanMob &&
                ((s.studentMobile || '').replace(/[^0-9]/g, '') === cleanMob ||
                  (s.guardianMobile || '').replace(/[^0-9]/g, '') === cleanMob))
          )
          .map((s) => s.id)
      );
      return feeReceipts.filter(
        (r) =>
          !r.isDeleted &&
          !r.isReversed &&
          (!r.paymentStatus || r.paymentStatus === 'verified') &&
          (matchingStudentIds.has(r.studentId) ||
            (currentUser?.userId && (r.studentId === currentUser.userId || r.admissionNo === currentUser.userId)))
      );
    }
    return [];
  }, [feeReceipts, canCollectOrEditFees, isAdminReadOnly, currentRole, currentUser, students]);

  const activeReceipts = scopedReceipts.filter((r) => !r.isDeleted);
  const deletedReceipts = canCollectOrEditFees ? scopedReceipts.filter((r) => r.isDeleted) : [];

  const validReceipts = activeReceipts.filter((r) => !r.isReversed);
  const verifiedReceipts = validReceipts.filter((r) => r.paymentStatus !== 'pending');
  const pendingReceipts = validReceipts.filter((r) => r.paymentStatus === 'pending');

  const totalVerifiedRevenue = verifiedReceipts.reduce((sum, r) => sum + r.amount, 0);
  const totalPendingAmount = pendingReceipts.reduce((sum, r) => sum + r.amount, 0);
  const totalOutstandingArrears = validReceipts.reduce((sum, r) => sum + (r.remainingDue || 0), 0);

  const todayRaw = formatDateDDMMYYYY(new Date());
  const todayFormatted = formatDateLocalized(new Date(), language);
  const todayVerifiedTotal = verifiedReceipts
    .filter((r) => formatDateDDMMYYYY(r.date) === todayRaw || r.paymentDateRaw === getTodayISODate())
    .reduce((sum, r) => sum + r.amount, 0);

  const currentList = activeTab === 'active' ? activeReceipts : deletedReceipts;

  const filteredReceipts = currentList.filter(
    (r) =>
      r.receiptNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.studentNameEnglish || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.admissionNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.collectorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.transactionId && r.transactionId.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (r.senderPhone && r.senderPhone.includes(searchQuery)) ||
      String(r.rollNo).includes(searchQuery)
  );

  const handleSelectAll = () => {
    if (selectedReceiptIds.length === filteredReceipts.length) {
      setSelectedReceiptIds([]);
    } else {
      setSelectedReceiptIds(filteredReceipts.map((r) => r.id));
    }
  };

  const handleToggleSelectRow = (id: string) => {
    setSelectedReceiptIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const getPaymentMethodBadge = (method: string) => {
    switch (method) {
      case 'cash':
        return pickLang('নগদ', 'Cash');
      case 'bkash':
        return pickLang('বিকাশ', 'bKash');
      case 'nagad':
        return pickLang('নগদ মোবাইল', 'Nagad');
      case 'rocket':
        return pickLang('রকেট', 'Rocket');
      case 'bank':
        return pickLang('ব্যাংক', 'Bank');
      default:
        return method.toUpperCase();
    }
  };

  if (!canAccessFeeReceipts) {
    return null;
  }

  return (
    <div className="space-y-5">
      {/* Top Header Card */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SubPageBackButton onBack={onBack} />
          <div>
            <h1 className="text-lg font-bold text-slate-900">{t('feeCollectionTitle')}</h1>
            <p className="text-xs text-slate-500">
              {pickLang(
                `${schoolInfo.nameBangla}-এর হিসাব ও ফি রসিদ ব্যবস্থাপনা`,
                `${schoolInfo.nameEnglish} Accounting & Fee Receipt Management`
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isAdminReadOnly && (
            <span className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold">
              {pickLang('শুধুমাত্র দেখার অনুমতি', 'Read-Only View')}
            </span>
          )}
          {canCollectOrEditFees && (
            <button
              onClick={() => {
                setFormErrorMessage(null);
                setTransactionId('');
                setSenderPhone('');
                setSenderName('');
                setPaymentStatus('verified');
                setIsNewReceiptOpen(true);
              }}
              className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>{t('newReceiptBtn')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Toasts */}
      {successToast && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
          <span>{successToast}</span>
        </div>
      )}
      {errorToast && (
        <div className="p-3 bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-700 flex-shrink-0" />
          <span>{errorToast}</span>
        </div>
      )}

      {/* KPI Stats Cards (Full Summary for Head Teacher & Admin Read-Only; Own Summary for Student/Guardian) */}
      {!isStudentOrGuardian && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500">
              {pickLang('আজকের নিশ্চিত ফি আদায়', "Today's Verified Collection")}
            </span>
            <div className="text-2xl font-black text-emerald-800 font-mono mt-1">
              {formatMoneyLoc(todayVerifiedTotal)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {pickLang('তারিখ:', 'Date:')} <span className="font-mono font-semibold text-slate-600">{todayFormatted}</span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-emerald-300 shadow-sm bg-gradient-to-br from-emerald-50/50 to-white">
            <span className="text-xs font-bold text-emerald-900">
              {pickLang('মোট কার্যকর প্রাতিষ্ঠানিক আয়', 'Total Verified Revenue')}
            </span>
            <div className="text-2xl font-black text-emerald-900 font-mono mt-1">
              {formatMoneyLoc(totalVerifiedRevenue)}
            </div>
            <div className="text-[11px] text-emerald-700 mt-1 font-semibold">
              {pickLang('অনুমোদিত রসিদ:', 'Verified receipts:')} {formatNumLoc(verifiedReceipts.length)}
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-amber-300 shadow-sm bg-gradient-to-br from-amber-50/50 to-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-900">
                {pickLang('অপেক্ষমান যাচাইকরণ', 'Pending Verification')}
              </span>
              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                {pickLang('আয়ে অপ্রবেশকৃত', 'Unverified')}
              </span>
            </div>
            <div className="text-2xl font-black text-amber-900 font-mono mt-1">
              {formatMoneyLoc(totalPendingAmount)}
            </div>
            <div className="text-[11px] text-amber-700 mt-1">
              {pickLang('অপেক্ষমান ভাউচার:', 'Pending vouchers:')} {formatNumLoc(pendingReceipts.length)}
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-sm bg-gradient-to-br from-rose-50/50 to-white">
            <span className="text-xs font-bold text-rose-900">
              {pickLang('অবশিষ্ট বকেয়া পাওনা', 'Total Outstanding Arrears')}
            </span>
            <div className="text-2xl font-black text-rose-700 font-mono mt-1">
              {formatMoneyLoc(totalOutstandingArrears)}
            </div>
            <div className="text-[11px] text-rose-600 mt-1">
              {pickLang('শিক্ষার্থীদের মোট বকেয়া', 'Total student balances due')}
            </div>
          </div>
        </div>
      )}

      {/* Single-Box Vertical Menu for Receipts View (Deleted Archive strictly Head Teacher-only) */}
      {canCollectOrEditFees && (
        <div className="no-print">
          <VerticalMenuBox
            title={pickLang('ফি রসিদ তালিকা মেনু', 'Fee Receipts View Menu')}
            activeId={activeTab}
            items={[
              {
                id: 'active',
                label: pickLang('সক্রিয় ফি রসিদ', 'Active Receipts'),
                subtitle: pickLang('বৈধ ও চলমান শিক্ষার্থীর ফি রসিদ সমূহ', 'Valid and active student fee receipts'),
                meta: formatNumLoc(activeReceipts.length),
                icon: Receipt,
                onClick: () => {
                  setActiveTab('active');
                  setSelectedReceiptIds([]);
                },
              },
              {
                id: 'deleted',
                label: pickLang('মুছে ফেলা রসিদ আর্কাইভ', 'Deleted Receipts Archive'),
                subtitle: pickLang('বাতিল ও আর্কাইভকৃত ফি রসিদ অডিট লগ', 'Archived and deleted fee receipts audit log'),
                meta: formatNumLoc(deletedReceipts.length),
                tone: deletedReceipts.length > 0 ? 'danger' : 'default',
                icon: Archive,
                onClick: () => {
                  setActiveTab('deleted');
                  setSelectedReceiptIds([]);
                },
              },
            ]}
          />
        </div>
      )}

      {/* Receipts Table Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {activeTab === 'active' && canCollectOrEditFees && selectedReceiptIds.length > 0 && (
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 bg-rose-50/70">
            <span className="text-xs font-bold text-slate-700">
              {pickLang('নির্বাচিত:', 'Selected:')}{' '}
              <b className="text-emerald-900 font-mono">{formatNumLoc(selectedReceiptIds.length)}</b>
            </span>
            <button
              onClick={() => {
                setBulkDeleteReason('');
                setBulkDeleteError(null);
                setIsBulkDeleteModalOpen(true);
              }}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-sm transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{pickLang('নির্বাচিত রসিদ মুছুন', 'Delete Selected')}</span>
            </button>
          </div>
        )}

        {/* Search bar & Record Count */}
        <div className="p-3 bg-white border-b flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder={pickLang('রসিদ নং, শিক্ষার্থী বা আদায়কারীর নাম...', 'Search receipt no, student, or collector...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600 font-medium"
            />
          </div>
          <span className="text-xs text-slate-500 font-medium">
            {pickLang('মোট প্রদর্শিত:', 'Total displayed:')}{' '}
            <b className="text-slate-900 font-mono">{formatNumLoc(filteredReceipts.length)}</b>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
              <tr>
                {activeTab === 'active' && canCollectOrEditFees && (
                  <th className="p-3 w-10 text-center">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-slate-600 hover:text-emerald-800"
                      title={pickLang('সব নির্বাচন করুন', 'Select all')}
                    >
                      {selectedReceiptIds.length > 0 && selectedReceiptIds.length === filteredReceipts.length ? (
                        <CheckSquare className="w-4 h-4 text-emerald-800" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                  </th>
                )}
                <th className="p-3 w-36">{pickLang('রসিদ নম্বর ও তারিখ', 'Receipt No & Date')}</th>
                <th className="p-3">{pickLang('শিক্ষার্থী ও শ্রেণি', 'Student & Class')}</th>
                <th className="p-3">{pickLang('আদায়কারী কর্মকর্তা', 'Collector')}</th>
                <th className="p-3 text-right">{pickLang('ধার্যকৃত ফি', 'Charged Fee')}</th>
                <th className="p-3 text-right">{pickLang('আদায়কৃত অর্থ', 'Received')}</th>
                <th className="p-3 text-right">{pickLang('অবশিষ্ট বকেয়া', 'Due Balance')}</th>
                <th className="p-3 text-center">{pickLang('মাধ্যম', 'Method')}</th>
                <th className="p-3 text-center">{pickLang('অবস্থা', 'Status')}</th>
                <th className="p-3 text-right">{pickLang('কার্যক্রম', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReceipts.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-slate-400">
                    {activeTab === 'active'
                      ? pickLang('কোনো সক্রিয় ফি রসিদ পাওয়া যায়নি।', 'No active fee receipts found.')
                      : pickLang('মুছে ফেলা রসিদের আর্কাইভে কোনো রেকর্ড নেই।', 'No deleted fee receipts in archive.')}
                  </td>
                </tr>
              ) : (
                filteredReceipts.map((rcpt) => {
                  const isSelected = selectedReceiptIds.includes(rcpt.id);
                  const studentDisp = pickLang(
                    rcpt.studentName || rcpt.studentNameEnglish,
                    rcpt.studentNameEnglish || rcpt.studentName
                  );
                  return (
                    <tr
                      key={rcpt.id}
                      className={`hover:bg-slate-50 transition-colors ${
                        rcpt.isDeleted
                          ? 'bg-rose-50/40 text-slate-600'
                          : rcpt.isReversed
                          ? 'bg-rose-50/50 opacity-75'
                          : isSelected
                          ? 'bg-emerald-50/60'
                          : ''
                      }`}
                    >
                      {activeTab === 'active' && canCollectOrEditFees && (
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleSelectRow(rcpt.id)}
                            className="text-slate-600 hover:text-emerald-800"
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-emerald-800" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400" />
                            )}
                          </button>
                        </td>
                      )}

                      <td className="p-3 font-mono font-bold text-emerald-950">
                        <span className="text-emerald-900 font-black">{rcpt.receiptNo}</span>
                        <div className="text-[10px] text-slate-500 font-normal">
                          {formatDateLocalized(rcpt.date, language)}
                        </div>
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <UserAvatar type="student" id={rcpt.studentId} name={studentDisp} size="xs" />
                          <div>
                            <div className="font-bold text-slate-900">{studentDisp}</div>
                            <div className="text-[11px] text-slate-500">
                              {getClassNameLocalized(rcpt.classId, language)} - {rcpt.section} (
                              {pickLang('রোল', 'Roll')} {formatNumLoc(rcpt.rollNo)})
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="p-3">
                        <div className="font-bold text-slate-900">{rcpt.collectorName}</div>
                        <div className="text-[10px] text-emerald-800 font-medium">
                          {rcpt.collectorDesignation}
                        </div>
                      </td>

                      <td className="p-3 text-right font-mono text-slate-600">
                        {formatMoneyLoc(rcpt.totalCharged ?? rcpt.amount)}
                      </td>

                      <td className="p-3 text-right font-mono font-black text-emerald-900 text-sm">
                        {formatMoneyLoc(rcpt.amount)}
                      </td>

                      <td className="p-3 text-right font-mono font-bold">
                        {rcpt.remainingDue && rcpt.remainingDue > 0 ? (
                          <span className="text-rose-600">{formatMoneyLoc(rcpt.remainingDue)}</span>
                        ) : (
                          <span className="text-emerald-700 font-normal text-[11px]">
                            {pickLang('পরিশোধিত', 'Paid')}
                          </span>
                        )}
                      </td>

                      <td className="p-3 text-center">
                        <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-slate-100 text-slate-800 uppercase border border-slate-200">
                          {getPaymentMethodBadge(rcpt.paymentMethod)}
                        </span>
                        {rcpt.transactionId && (
                          <div className="font-mono text-[9px] text-pink-700 font-bold mt-0.5" title={rcpt.transactionId}>
                            {pickLang('আইডি:', 'Tx:')} {rcpt.transactionId}
                          </div>
                        )}
                        {rcpt.senderPhone && (
                          <div className="font-mono text-[9px] text-slate-500">
                            {localizeDigits(rcpt.senderPhone, language)}
                          </div>
                        )}
                      </td>

                      <td className="p-3 text-center">
                        {rcpt.isDeleted ? (
                          <div>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-200 text-rose-900">
                              {pickLang('মুছে ফেলা হয়েছে', 'Deleted')}
                            </span>
                            <div className="text-[9px] text-rose-700 mt-0.5 max-w-[130px] truncate" title={rcpt.deletionReason}>
                              {pickLang('কারণ:', 'Reason:')} {rcpt.deletionReason}
                            </div>
                            <div className="text-[9px] text-slate-500">
                              {pickLang('কর্তৃক:', 'By:')} {rcpt.deletedBy || pickLang('প্রধান শিক্ষক', 'Headteacher')}
                            </div>
                          </div>
                        ) : rcpt.isReversed ? (
                          <div>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                              {pickLang('বাতিলকৃত', 'Reversed')}
                            </span>
                            <div className="text-[9px] text-rose-600 mt-0.5 max-w-[120px] truncate" title={rcpt.reverseReason}>
                              {rcpt.reverseReason}
                            </div>
                          </div>
                        ) : rcpt.paymentStatus === 'pending' ? (
                          <div>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                              {pickLang('যাচাই অপেক্ষমান', 'Pending')}
                            </span>
                            <div className="text-[9px] text-amber-700 font-medium mt-0.5">
                              {pickLang('আয়ে অন্তর্ভুক্ত নয়', 'Excluded from income')}
                            </div>
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            {pickLang('যাচাইকৃত', 'Verified')}
                          </span>
                        )}
                      </td>

                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {activeTab === 'deleted' ? (
                            canCollectOrEditFees && (
                              <button
                                onClick={() => handleRestoreReceipt(rcpt.id)}
                                title={pickLang('রসিদ পুনরুদ্ধার করুন', 'Restore receipt to ledger')}
                                className="px-2.5 py-1 bg-emerald-800 hover:bg-emerald-900 text-white rounded font-bold text-xs flex items-center gap-1 shadow-xs transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>{pickLang('পুনরুদ্ধার', 'Restore')}</span>
                              </button>
                            )
                          ) : (
                            <>
                              {canCollectOrEditFees && rcpt.paymentStatus === 'pending' && !rcpt.isReversed && (
                                <button
                                  onClick={() => handleVerifyReceipt(rcpt.id)}
                                  title={pickLang('পেমেন্ট যাচাই অনুমোদন করুন', 'Approve payment verification')}
                                  className="px-2 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded font-bold text-xs flex items-center gap-1 shadow-xs transition-colors"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>{pickLang('যাচাই', 'Verify')}</span>
                                </button>
                              )}
                              <button
                                onClick={() => setSelectedReceiptForPrint(rcpt)}
                                title={pickLang('মানি রসিদ দেখুন ও প্রিন্ট করুন', 'View & Print Money Receipt')}
                                className="px-2.5 py-1 bg-emerald-800 hover:bg-emerald-900 text-white rounded font-bold text-xs flex items-center gap-1 shadow-xs transition-colors"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>{pickLang('প্রিন্ট', 'Print')}</span>
                              </button>
                              {!rcpt.isReversed && canCollectOrEditFees && (
                                <button
                                  onClick={() => {
                                    setReverseError(null);
                                    setReverseReason('');
                                    setReversingReceiptId(rcpt.id);
                                  }}
                                  title={pickLang('রসিদ বাতিল ও রিভার্স', 'Reverse Receipt')}
                                  className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded font-bold"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canCollectOrEditFees && (
                                <button
                                  onClick={() => {
                                    setDeleteReason('');
                                    setDeleteModalError(null);
                                    setDeletingReceipt(rcpt);
                                  }}
                                  title={pickLang('রসিদ মুছে ফেলুন', 'Delete Receipt')}
                                  className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded font-bold transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Fee Receipt Modal (Head Teacher Exclusive) */}
      {canCollectOrEditFees && isNewReceiptOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-2 sm:p-4 overflow-y-auto min-h-screen">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full my-4 sm:my-8 p-4 sm:p-6 text-xs animate-in fade-in duration-150">
            <div className="flex justify-between items-center pb-3 border-b mb-4">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-800" />
                <h2 className="text-base font-bold text-slate-900">
                  {pickLang('নতুন মানি রসিদ ও ফি আদায় ফরম', 'New Money Receipt & Fee Collection')}
                </h2>
              </div>
              <button
                onClick={() => setIsNewReceiptOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formErrorMessage && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">{pickLang('ত্রুটি / সতর্কতা:', 'Error / Warning:')}</div>
                  <div>{formErrorMessage}</div>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateReceipt} className="space-y-4">
              {/* 1. Class -> 2. Student Name -> 3. Roll Number */}
              <div className="p-3.5 bg-emerald-50/60 border border-emerald-200/80 rounded-xl space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-800 font-bold text-xs mb-1">
                      {pickLang('১. শ্রেণি *', '1. Class *')}
                    </label>
                    <select
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold text-xs"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {getClassNameLocalized(c.id, language)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-800 font-bold text-xs mb-1">
                      {pickLang('২. শিক্ষার্থীর নাম *', '2. Student Name *')}
                    </label>
                    <select
                      value={selectedStudentId}
                      onChange={(e) => setSelectedStudentId(e.target.value)}
                      disabled={classStudents.length === 0}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold text-xs disabled:bg-slate-100"
                    >
                      {classStudents.length === 0 ? (
                        <option value="">{pickLang('এই শ্রেণিতে কোনো শিক্ষার্থী নেই', 'No students in this class')}</option>
                      ) : (
                        classStudents.map((s) => (
                          <option key={s.id} value={s.id}>
                            {pickLang(s.nameBangla || s.nameEnglish, s.nameEnglish || s.nameBangla)}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-800 font-bold text-xs mb-1">
                      {pickLang('৩. রোল নম্বর', '3. Roll Number')}
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={
                        selectedStudent
                          ? pickLang(
                              `রোল: ${localizeDigits(selectedStudent.rollNo, 'bn')} (ভর্তি: ${selectedStudent.admissionNo})`,
                              `Roll: ${selectedStudent.rollNo} (Adm: ${selectedStudent.admissionNo})`
                            )
                          : pickLang('রোল পাওয়া যায়নি', 'No roll found')
                      }
                      className="w-full p-2.5 bg-slate-100 border border-slate-300 rounded-lg font-mono font-bold text-slate-800 text-xs cursor-not-allowed select-none"
                    />
                  </div>
                </div>

                {selectedStudent && (
                  <div className="p-3 bg-white rounded-xl border border-emerald-300 shadow-sm flex items-center gap-3">
                    <UserAvatar
                      type="student"
                      id={selectedStudent.id}
                      name={pickLang(selectedStudent.nameBangla || selectedStudent.nameEnglish, selectedStudent.nameEnglish || selectedStudent.nameBangla)}
                      size="md"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                          {pickLang(selectedStudent.nameBangla || selectedStudent.nameEnglish, selectedStudent.nameEnglish || selectedStudent.nameBangla)}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold text-[10px]">
                          {pickLang('রোল', 'Roll')} #{formatNumLoc(selectedStudent.rollNo)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {pickLang('ভর্তি নং:', 'Adm No:')} {selectedStudent.admissionNo} • {pickLang('পিতা:', 'Father:')}{' '}
                        {pickLang(selectedStudent.fatherNameBangla || selectedStudent.fatherName, selectedStudent.fatherNameEnglish || selectedStudent.fatherName) || '—'}
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-emerald-200/60">
                  <div>
                    <label className="block text-slate-700 font-semibold text-xs mb-1">
                      {pickLang('পরিশোধের তারিখ *', 'Payment Date *')}
                    </label>
                    <input
                      type="date"
                      required
                      value={paymentDateRaw}
                      onChange={(e) => setPaymentDateRaw(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg font-mono font-bold focus:ring-2 focus:ring-emerald-600 text-xs"
                    />
                    <span className="text-[10px] text-slate-500 block mt-0.5">
                      {pickLang('রসিদে তারিখ:', 'Receipt Date:')} <b>{formatDateLocalized(paymentDateRaw, language)}</b>
                    </span>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold text-xs mb-1">
                      {pickLang('শিক্ষা সেশন', 'Academic Session')}
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={pickLang('২০২৬ শিক্ষাবর্ষ', 'Academic Year 2026')}
                      className="w-full p-2 bg-slate-100 border border-slate-300 rounded-lg font-bold text-slate-700 text-xs cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              {/* Fee Heads Selection */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  {pickLang('ফি খাতসমূহ ও পরিমাণ নির্ধারণ *', 'Fee Heads & Charged Amounts *')}
                </label>
                <div className="border border-slate-200 rounded-xl bg-slate-50/80 p-2 sm:p-2.5 max-h-80 sm:max-h-88 overflow-y-auto space-y-2">
                  {availableFeeHeads.map((head) => {
                    const isChecked = selectedHeadIds.includes(head.id);
                    const currentItemVal =
                      customItemAmounts[head.id] !== undefined
                        ? customItemAmounts[head.id]
                        : head.id === 'tuition'
                        ? selectedStudent?.tuitionFee ?? ''
                        : head.defaultAmount;

                    return (
                      <div
                        key={head.id}
                        className={`p-2.5 sm:p-3 border rounded-xl flex items-center justify-between gap-3 transition-colors ${
                          isChecked
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-950 shadow-xs'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <label className="flex items-center gap-2.5 sm:gap-3 cursor-pointer flex-1 min-w-0 select-none py-0.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleHead(head)}
                            className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-600 flex-shrink-0 cursor-pointer"
                          />
                          <div className="flex-1 min-w-0">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 block leading-snug">
                              {head.name}
                            </span>
                            {head.id === 'tuition' && (
                              <span className="text-[10px] text-slate-500 block mt-0.5">
                                {selectedStudent?.tuitionFee !== undefined &&
                                selectedStudent?.tuitionFee !== null &&
                                selectedStudent.tuitionFee !== ('' as any)
                                  ? `${pickLang('সংরক্ষিত বেতন:', 'Saved Tuition:')} ${formatMoneyLoc(selectedStudent.tuitionFee)}`
                                  : pickLang('বেতন খালি — মান লিখুন', 'Blank — please enter amount')}
                              </span>
                            )}
                          </div>
                        </label>

                        {isChecked && (
                          <div className="flex items-center gap-1.5 flex-shrink-0 bg-white px-2 py-1 rounded-lg border border-slate-300 shadow-2xs">
                            <span className="text-xs font-bold text-slate-500">৳</span>
                            <input
                              type="number"
                              min="0"
                              placeholder={head.id === 'tuition' ? pickLang('বেতন', 'Tuition') : pickLang('টাকা', 'Amount')}
                              value={currentItemVal === '' ? '' : currentItemVal}
                              onChange={(e) =>
                                handleItemAmountChange(head.id, e.target.value === '' ? '' : Number(e.target.value))
                              }
                              className="w-20 sm:w-24 p-1 border border-slate-300 rounded font-mono font-bold text-right text-xs focus:ring-2 focus:ring-emerald-600"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dedicated Monthly Tuition Fee manual input & profile save */}
              {selectedHeads.some((h) => h.id === 'tuition') && (
                <div className="p-3 bg-amber-50/90 border border-amber-300 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-amber-800" />
                      <span>{pickLang('মাসিক বেতন *', 'Monthly Tuition Fee *')}</span>
                    </label>
                    {selectedStudent?.tuitionFee ? (
                      <span className="text-[10px] text-amber-900 font-semibold bg-amber-100/80 px-2 py-0.5 rounded border border-amber-200">
                        {pickLang('প্রোফাইলে সংরক্ষিত:', 'Saved in Profile:')} {formatMoneyLoc(selectedStudent.tuitionFee)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-300">
                        {pickLang('বেতন নির্ধারণ আবশ্যক', 'Required')}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500">৳</span>
                      <input
                        type="number"
                        min="0"
                        required
                        placeholder={pickLang('মাসিক বেতনের পরিমাণ লিখুন...', 'Enter monthly tuition amount...')}
                        value={customItemAmounts['tuition'] ?? ''}
                        onChange={(e) =>
                          handleItemAmountChange('tuition', e.target.value === '' ? '' : Number(e.target.value))
                        }
                        className="w-full pl-8 pr-3 py-2 bg-white border border-amber-400 rounded-lg font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500 text-xs"
                      />
                    </div>

                    {canCollectOrEditFees && selectedStudent && (
                      <button
                        type="button"
                        onClick={() => {
                          const amt = Number(customItemAmounts['tuition']);
                          if (isNaN(amt) || amt < 0 || customItemAmounts['tuition'] === '') {
                            setFormErrorMessage(pickLang('সঠিক মাসিক বেতনের অঙ্ক লিখুন।', 'Enter a valid tuition amount.'));
                            return;
                          }
                          setFormErrorMessage(null);
                          updateStudent(selectedStudent.id, { tuitionFee: amt });
                          setSuccessToast(
                            pickLang(
                              `শিক্ষার্থী ${selectedStudent.nameBangla}-এর মাসিক বেতন ${formatMoneyLoc(amt)} হিসেবে সংরক্ষিত হয়েছে।`,
                              `Monthly tuition saved as ${formatMoneyLoc(amt)} for ${selectedStudent.nameEnglish}.`
                            )
                          );
                          setTimeout(() => setSuccessToast(null), 3500);
                        }}
                        className="px-3 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1 shadow-xs transition-colors flex-shrink-0"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{pickLang('প্রোফাইলে সংরক্ষণ', 'Save to Profile')}</span>
                      </button>
                    )}
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-amber-900 cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={saveTuitionToProfile}
                      onChange={(e) => setSaveTuitionToProfile(e.target.checked)}
                      className="w-3.5 h-3.5 rounded text-amber-700"
                    />
                    <span>
                      {pickLang(
                        'এই শিক্ষার্থীর জন্য মাসিক বেতন স্থায়ীভাবে সংরক্ষণ করুন',
                        'Save this monthly tuition fee permanently to student profile'
                      )}
                    </span>
                  </label>
                </div>
              )}

              {/* Financial Calculation Section */}
              <div className="p-3.5 bg-slate-100 rounded-xl border border-slate-200 space-y-2">
                <div className="font-bold text-slate-800 text-xs border-b pb-1 flex justify-between">
                  <span>{pickLang('আর্থিক হিসাব বিবরণী', 'Financial Calculation')}</span>
                  <span className="text-[11px] text-slate-500 font-normal">
                    {pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">
                      {pickLang('মোট ধার্যকৃত ফি:', 'Total Fees Charged:')}
                    </label>
                    <div className="p-2 bg-white border rounded-lg font-mono font-bold text-sm text-slate-900">
                      {formatMoneyLoc(totalCharged)}
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">
                      {pickLang('পূর্ববর্তী বকেয়া:', 'Previous Due:')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={previousDue}
                      onChange={(e) => setPreviousDue(Number(e.target.value))}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg font-mono font-bold text-sm text-amber-800 focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">
                      {pickLang('অনুমোদিত ছাড়:', 'Approved Waiver:')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={discountOrWaiver}
                      onChange={(e) => setDiscountOrWaiver(Number(e.target.value))}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg font-mono font-bold text-sm text-emerald-800 focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 items-end">
                  <div>
                    <span className="text-[10px] text-slate-500 font-semibold block uppercase">
                      {pickLang('মোট সমন্বিত প্রদেয়', 'Gross Total Payable')}
                    </span>
                    <div className="text-base font-black font-mono text-slate-900 mt-0.5">
                      {formatMoneyLoc(grossPayable)}
                    </div>
                  </div>

                  <div>
                    <label className="block text-emerald-950 font-bold mb-1 text-xs">
                      {pickLang('বর্তমান আদায়কৃত অর্থ *', 'Amount Received *')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={currentReceivedAmount}
                      onChange={(e) => setCurrentReceivedAmount(Number(e.target.value))}
                      className="w-full p-2 bg-emerald-50 border-2 border-emerald-600 rounded-lg font-mono font-black text-sm text-emerald-950 focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-500 font-semibold block uppercase">
                      {pickLang('অবশিষ্ট বকেয়া', 'Remaining Balance')}
                    </span>
                    <div
                      className={`text-base font-black font-mono mt-0.5 ${
                        remainingBalance > 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {remainingBalance > 0
                        ? formatMoneyLoc(remainingBalance)
                        : `${formatMoneyLoc(0)} (${pickLang('পরিশোধিত', 'Paid')})`}
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment Method, Trx ID, Note */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('পরিশোধের মাধ্যম *', 'Payment Method *')}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="cash">{pickLang('নগদ ক্যাশ', 'Cash')}</option>
                    <option value="nagad">{pickLang('নগদ মোবাইল ব্যাংকিং', 'Nagad')}</option>
                    <option value="rocket">{pickLang('রকেট', 'Rocket')}</option>
                    <option value="bank">{pickLang('ব্যাংক ট্রান্সফার', 'Bank Transfer')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('ট্রানজেকশন আইডি', 'Transaction ID')}
                  </label>
                  <input
                    type="text"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="TRX-99120"
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold focus:ring-2 focus:ring-emerald-600 uppercase"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('বিশেষ নোট / মন্তব্য', 'Remarks / Note')}
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={pickLang('যেমন: অক্টোবর মাসিক বেতন', 'e.g. October tuition & lab fee')}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              {(paymentMethod === 'nagad' || paymentMethod === 'rocket') && (
                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-900 border-b border-emerald-200 pb-1">
                    <span>{pickLang('মোবাইল ব্যাংকিং ও যাচাইকরণ তথ্য', 'Mobile Banking Verification Details')}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1 text-[11px]">
                        {pickLang('প্রেরকের মোবাইল নম্বর *', 'Payer Mobile No. *')}
                      </label>
                      <BangladeshPhoneInput
                        value={senderPhone}
                        onChange={(val) => setSenderPhone(val)}
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1 text-[11px]">
                        {pickLang('প্রেরকের নাম', 'Sender Name')}
                      </label>
                      <input
                        type="text"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder={pickLang('যেমন: মোঃ কামরুল হাসান', 'e.g. Md. Kamrul Hasan')}
                        className="w-full p-2 bg-white border border-pink-300 rounded-lg focus:ring-2 focus:ring-pink-500 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1 text-[11px]">
                        {pickLang('পেমেন্ট অবস্থা *', 'Payment Status *')}
                      </label>
                      <select
                        value={paymentStatus}
                        onChange={(e) => setPaymentStatus(e.target.value as any)}
                        className="w-full p-2 bg-white border border-pink-300 rounded-lg font-bold text-xs focus:ring-2 focus:ring-pink-500"
                      >
                        <option value="verified">
                          {pickLang('যাচাইকৃত — আয়ে অন্তর্ভুক্ত হবে', 'Verified — include in revenue')}
                        </option>
                        <option value="pending">
                          {pickLang('অপেক্ষমান — যাচাই সাপেক্ষে', 'Pending — await verification')}
                        </option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsNewReceiptOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-semibold hover:bg-slate-50 transition-colors"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white rounded-lg font-bold shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4 text-amber-300" />
                  <span>
                    {isSubmitting
                      ? pickLang('সংরক্ষণ হচ্ছে...', 'Saving...')
                      : pickLang('রসিদ অনুমোদন ও প্রিন্ট', 'Approve & Print Receipt')}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Auditable Reversal Modal */}
      {reversingReceiptId && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 text-xs">
            <div className="flex items-center gap-2 mb-3 text-rose-700">
              <RotateCcw className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang('অর্থ প্রাপ্তির রসিদ বাতিলকরণ', 'Reverse Money Receipt')}
              </h3>
            </div>
            <p className="text-slate-600 mb-3">
              {pickLang(
                'আর্থিক স্বচ্ছতা রক্ষায় কোনো ট্রানজেকশন সম্পূর্ণ মোছা যায় না। এটি বাতিল হিসেবে সংরক্ষিত হবে এবং অডিট লগে কারণ স্থায়ীভাবে লিপিবদ্ধ থাকবে।',
                'For financial audit compliance, receipts are reversed rather than erased, and your reason is logged.'
              )}
            </p>
            {reverseError && (
              <div className="mb-3 p-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg font-semibold">
                {reverseError}
              </div>
            )}
            <textarea
              rows={3}
              required
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder={pickLang('বাতিলকরণের সুনির্দিষ্ট কারণ লিখুন...', 'Enter reason for reversal...')}
              className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:outline-none mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setReversingReceiptId(null)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-600"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                onClick={handleConfirmReversal}
                className="px-4 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-bold shadow-sm"
              >
                {pickLang('হ্যাঁ, রসিদ বাতিল করুন', 'Confirm Reversal')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single Receipt Deletion Modal */}
      {deletingReceipt && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 text-xs">
            <div className="flex items-center gap-2 mb-3 text-rose-700">
              <Trash2 className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang('ফি কালেকশন রসিদ মুছে ফেলা', 'Delete Fee Collection Receipt')}
              </h3>
            </div>

            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 mb-3.5 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">{pickLang('রসিদ নম্বর:', 'Receipt No:')}</span>
                <span className="font-mono font-bold text-emerald-900">{deletingReceipt.receiptNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{pickLang('শিক্ষার্থী:', 'Student:')}</span>
                <span className="font-bold text-slate-800">
                  {pickLang(deletingReceipt.studentName, deletingReceipt.studentNameEnglish || deletingReceipt.studentName)} (
                  {pickLang('রোল', 'Roll')} {formatNumLoc(deletingReceipt.rollNo)})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{pickLang('আদায়কৃত অর্থ:', 'Amount Received:')}</span>
                <span className="font-mono font-black text-rose-700">{formatMoneyLoc(deletingReceipt.amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{pickLang('মাধ্যম ও তারিখ:', 'Method & Date:')}</span>
                <span className="font-medium text-slate-700">
                  {getPaymentMethodBadge(deletingReceipt.paymentMethod)} • {formatDateLocalized(deletingReceipt.date, language)}
                </span>
              </div>
            </div>

            <p className="text-slate-600 mb-3 text-[11px] leading-relaxed">
              {pickLang(
                'সতর্কতা: রসিদটি মুছে ফেললে প্রাতিষ্ঠানিক লেজার থেকে আয় সমন্বয় হবে। শিক্ষার্থীর প্রোফাইল অক্ষত থাকবে এবং প্রয়োজনে আর্কাইভ থেকে পুনরুদ্ধার করা যাবে।',
                'Notice: Deleting removes this receipt from active income and moves it to the Deleted Archive for restoration or audit.'
              )}
            </p>

            {deleteModalError && (
              <div className="mb-3 p-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg font-semibold">
                {deleteModalError}
              </div>
            )}

            <form onSubmit={handleConfirmSingleDelete} className="space-y-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {pickLang('মুছে ফেলার সুনির্দিষ্ট কারণ *', 'Deletion Reason *')}
                </label>
                <textarea
                  rows={2}
                  required
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder={pickLang('উদা: ভুল এন্ট্রি / ডুপ্লিকেট রসিদ...', 'e.g. Duplicate entry / Audit correction...')}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingReceipt(null)}
                  className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-600 font-medium"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-bold shadow-sm flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{pickLang('হ্যাঁ, রসিদটি মুছুন', 'Confirm Delete')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Receipt Deletion Modal */}
      {isBulkDeleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 text-xs">
            <div className="flex items-center gap-2 mb-3 text-rose-700">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang('একযোগে একাধিক রসিদ মুছে ফেলা', 'Bulk Delete Selected Receipts')}
              </h3>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-3 text-slate-800 space-y-1">
              <div className="flex justify-between font-bold">
                <span>{pickLang('নির্বাচিত রসিদ সংখ্যা:', 'Selected Receipts:')}</span>
                <span className="font-mono text-rose-700">{formatNumLoc(selectedReceiptIds.length)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>{pickLang('মোট সমন্বয়যোগ্য অর্থ:', 'Total Adjusted Amount:')}</span>
                <span className="font-mono text-emerald-900">
                  {formatMoneyLoc(
                    activeReceipts
                      .filter((r) => selectedReceiptIds.includes(r.id))
                      .reduce((sum, r) => sum + r.amount, 0)
                  )}
                </span>
              </div>
            </div>

            {bulkDeleteError && (
              <div className="mb-3 p-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg font-semibold">
                {bulkDeleteError}
              </div>
            )}

            <form onSubmit={handleConfirmBulkDelete} className="space-y-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {pickLang('একযোগে মুছে ফেলার কারণ *', 'Bulk Deletion Reason *')}
                </label>
                <textarea
                  rows={2}
                  required
                  value={bulkDeleteReason}
                  onChange={(e) => setBulkDeleteReason(e.target.value)}
                  placeholder={pickLang('উদা: ভুল ব্যাচ এন্ট্রি সমন্বয়...', 'e.g. Incorrect batch entry adjustment...')}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBulkDeleteModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-600 font-medium"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-bold shadow-sm flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {pickLang(
                      `নির্বাচিত ${formatNumLoc(selectedReceiptIds.length)} টি রসিদ মুছুন`,
                      `Delete ${selectedReceiptIds.length} Selected Receipts`
                    )}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {selectedReceiptForPrint && (
        <PrintableReceipt
          receipt={selectedReceiptForPrint}
          onClose={() => setSelectedReceiptForPrint(null)}
        />
      )}
    </div>
  );
};
