import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import { FeeReceipt, Student } from '../types';
import { PrintableReceipt } from '../components/PrintableReceipt';
import { formatDateDDMMYYYY, getTodayISODate } from '../utils/dateUtils';
import {
  Receipt,
  Plus,
  Search,
  Printer,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  DollarSign,
  X,
  FileSpreadsheet,
  UserCheck,
  Calendar,
  Layers,
  ShieldCheck,
} from 'lucide-react';

interface FeeHeadOption {
  id: string;
  name: string;
  defaultAmount: number;
}

const AVAILABLE_FEE_HEADS: FeeHeadOption[] = [
  { id: 'tuition', name: 'মাসিক বেতন (Monthly Tuition Fee)', defaultAmount: 0 },
  { id: 'exam_1st', name: '১ম সাময়িক পরীক্ষার ফি (1st Terminal Examination Fee)', defaultAmount: 600 },
  { id: 'exam', name: '২য় সাময়িক পরীক্ষা ফি (2nd Terminal Examination Fee)', defaultAmount: 600 },
  { id: 'exam_pre_test', name: 'প্রাক-নির্বাচনী পরীক্ষার ফি (Pre-Test Examination Fee)', defaultAmount: 700 },
  { id: 'exam_final', name: 'ফাইনাল পরীক্ষার ফি (Final Examination Fee)', defaultAmount: 800 },
  { id: 'lab', name: 'আইসিটি ও কম্পিউটার ল্যাব ফি', defaultAmount: 300 },
  { id: 'sports', name: 'বার্ষিক ক্রীড়া ও সাংস্কৃতিক ফি', defaultAmount: 300 },
  { id: 'session', name: 'সেশন চার্জ ও উন্নয়ন ফি', defaultAmount: 1200 },
  { id: 'admission', name: 'নতুন ভর্তি ফি', defaultAmount: 2500 },
  { id: 'transport', name: 'স্কুল পরিবহন ফি', defaultAmount: 1000 },
  { id: 'coaching', name: 'বিশেষ মডেল টেস্ট ও কোচিং ফি', defaultAmount: 500 },
];

interface AuthorizedCollectorOption {
  name: string;
  designation: string;
  role: string;
}

const AUTHORIZED_COLLECTORS: AuthorizedCollectorOption[] = [
  {
    name: 'Md. Sohel Rana',
    designation: 'প্রধান শিক্ষক (Headteacher)',
    role: 'headteacher',
  },
  {
    name: 'বেগম রোকেয়া আক্তার',
    designation: 'সহকারী প্রধান শিক্ষক (Assistant Headteacher)',
    role: 'assistant_headteacher',
  },
  {
    name: 'জান্নাতুল ফেরদৌস',
    designation: 'সহকারী শিক্ষক (Assistant Teacher)',
    role: 'teacher',
  },
  {
    name: 'মোঃ রফিকুল ইসলাম',
    designation: 'সিনিয়র শিক্ষক (Senior Teacher)',
    role: 'teacher',
  },
  {
    name: 'মুহাম্মদ আলী হোসেন',
    designation: 'সহকারী শিক্ষক (Assistant Teacher)',
    role: 'teacher',
  },
];

export const FeeCollectionScreen: React.FC = () => {
  const {
    students,
    classes,
    feeReceipts,
    collectFee,
    verifyFeeReceipt,
    reverseFeeReceipt,
    updateStudent,
    currentRole,
    teachers,
    language,
    t,
  } = useSchool();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isNewReceiptOpen, setIsNewReceiptOpen] = useState<boolean>(false);
  const [selectedReceiptForPrint, setSelectedReceiptForPrint] = useState<FeeReceipt | null>(null);
  const [reversingReceiptId, setReversingReceiptId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [formErrorMessage, setFormErrorMessage] = useState<string | null>(null);

  // Form State: 1. Class -> 2. Student Name -> 3. Roll Number
  const [selectedClassId, setSelectedClassId] = useState<string>(() => {
    if (students.length > 0 && students[0].classId) {
      return students[0].classId;
    }
    return classes[0]?.id || 'class_play';
  });

  // Students belonging strictly to selected class
  const classStudents = useMemo(() => {
    return students.filter((s) => s.classId === selectedClassId);
  }, [students, selectedClassId]);

  const [selectedStudentId, setSelectedStudentId] = useState<string>(() => {
    const initialClassId = students[0]?.classId || classes[0]?.id || 'class_play';
    const initialClassStudents = students.filter((s) => s.classId === initialClassId);
    return initialClassStudents[0]?.id || students[0]?.id || '';
  });

  // Automatically sync student selection when class changes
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

  const [selectedHeads, setSelectedHeads] = useState<FeeHeadOption[]>([AVAILABLE_FEE_HEADS[0]]);
  const [customItemAmounts, setCustomItemAmounts] = useState<Record<string, number | string>>({});
  const [previousDue, setPreviousDue] = useState<number>(0);
  const [discountOrWaiver, setDiscountOrWaiver] = useState<number>(0);
  const [currentReceivedAmount, setCurrentReceivedAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bkash' | 'nagad' | 'rocket' | 'bank'>('bkash');
  const [paymentDateRaw, setPaymentDateRaw] = useState<string>(getTodayISODate());
  const [transactionId, setTransactionId] = useState<string>('');
  const [senderPhone, setSenderPhone] = useState<string>('017');
  const [senderName, setSenderName] = useState<string>('');
  const [paymentStatus, setPaymentStatus] = useState<'verified' | 'pending'>('verified');
  const [note, setNote] = useState<string>('');
  const [saveTuitionToProfile, setSaveTuitionToProfile] = useState<boolean>(true);

  // Selected Collector state
  const [selectedCollectorIndex, setSelectedCollectorIndex] = useState<number>(() => {
    if (currentRole === 'headteacher') return 0;
    if (currentRole === 'assistant_headteacher') return 1;
    if (currentRole === 'teacher') return 2;
    return 0;
  });

  // Automatically update collector based on role
  useEffect(() => {
    if (currentRole === 'headteacher') setSelectedCollectorIndex(0);
    else if (currentRole === 'assistant_headteacher') setSelectedCollectorIndex(1);
    else if (currentRole === 'teacher') setSelectedCollectorIndex(2);
  }, [currentRole]);

  // Initialize fee amounts dynamically when selectedStudent changes
  useEffect(() => {
    if (!selectedStudent) return;

    // Use student's saved tuition fee if available; otherwise leave empty (do NOT hardcode 800 or assume 0)
    const savedTuition = selectedStudent.tuitionFee;
    setCustomItemAmounts((prev) => {
      const updated = { ...prev };
      if (savedTuition !== undefined && savedTuition !== null) {
        updated['tuition'] = Number(savedTuition);
      } else {
        // Leave tuition empty until authorized user enters it manually
        delete updated['tuition'];
      }
      return updated;
    });

    const studentReceipts = feeReceipts.filter(
      (r) => r.studentId === selectedStudent.id && !r.isReversed
    );
    if (studentReceipts.length > 0) {
      const latestReceipt = studentReceipts[studentReceipts.length - 1];
      setPreviousDue(latestReceipt.remainingDue || 0);
    } else {
      if (selectedStudent.id === 's-2') {
        setPreviousDue(300);
      } else {
        setPreviousDue(0);
      }
    }
  }, [selectedStudentId, feeReceipts, students]);

  // Total fees charged for selected items
  const totalCharged = selectedHeads.reduce((sum, head) => {
    const rawVal = customItemAmounts[head.id];
    const val = rawVal !== undefined && rawVal !== '' ? Number(rawVal) : (head.id === 'tuition' ? 0 : head.defaultAmount);
    return sum + (isNaN(val) ? 0 : val);
  }, 0);

  // Gross total payable = totalCharged + previousDue - discountOrWaiver
  const grossPayable = Math.max(0, totalCharged + previousDue - discountOrWaiver);

  // Auto-align received amount when grossPayable changes
  useEffect(() => {
    setCurrentReceivedAmount(grossPayable);
  }, [grossPayable]);

  // Remaining balance after current received payment
  const remainingBalance = Math.max(0, grossPayable - currentReceivedAmount);

  const handleToggleHead = (head: FeeHeadOption) => {
    const isPresent = selectedHeads.some((h) => h.id === head.id);
    if (isPresent) {
      setSelectedHeads(selectedHeads.filter((h) => h.id !== head.id));
      const newAmounts = { ...customItemAmounts };
      delete newAmounts[head.id];
      setCustomItemAmounts(newAmounts);
    } else {
      setSelectedHeads([...selectedHeads, head]);
      setCustomItemAmounts({
        ...customItemAmounts,
        [head.id]: head.id === 'tuition'
          ? (selectedStudent?.tuitionFee !== undefined ? Number(selectedStudent.tuitionFee) : '')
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
      setFormErrorMessage('ত্রুটি: শিক্ষার্থী ও শ্রেণির তথ্য সঠিক নয় অথবা কোনো শিক্ষার্থী নির্বাচিত নেই (Invalid or mismatched student record)');
      return;
    }
    if (isSubmitting) return;

    if (currentReceivedAmount < 0) {
      setFormErrorMessage('আদায়কৃত অর্থ শূন্য বা ধনাত্মক হতে হবে!');
      return;
    }

    if (selectedHeads.length === 0 && previousDue <= 0) {
      setFormErrorMessage('কমপক্ষে একটি ফি খাত নির্বাচন করুন অথবা বকেয়া নির্ধারণ করুন!');
      return;
    }

    // Validate Monthly Tuition Fee if selected
    if (selectedHeads.some((h) => h.id === 'tuition')) {
      const tuitionVal = customItemAmounts['tuition'];
      if (
        tuitionVal === undefined ||
        tuitionVal === '' ||
        isNaN(Number(tuitionVal)) ||
        Number(tuitionVal) < 0
      ) {
        setFormErrorMessage(
          'ত্রুটি: মাসিক বেতন (Monthly Tuition Fee) নির্ধারণ করা আবশ্যক! শূন্য বা কোনো মান ছাড়া রসিদ চূড়ান্ত করা যাবে না।'
        );
        return;
      }

      // Save entered monthly tuition amount to existing student record if requested or not set
      if (saveTuitionToProfile || selectedStudent.tuitionFee !== Number(tuitionVal)) {
        updateStudent(selectedStudent.id, { tuitionFee: Number(tuitionVal) });
      }
    }

    setIsSubmitting(true);

    const activeCollector = AUTHORIZED_COLLECTORS[selectedCollectorIndex] || AUTHORIZED_COLLECTORS[0];

    // Build line items
    const feeItems = selectedHeads.map((h) => {
      const customVal = customItemAmounts[h.id];
      const val = customVal !== undefined && customVal !== '' ? Number(customVal) : (h.id === 'tuition' ? 0 : h.defaultAmount);
      return {
        name: h.name,
        amount: isNaN(val) ? 0 : Math.max(0, val),
      };
    });

    const calculatedTotalCharged = feeItems.reduce((sum, item) => sum + item.amount, 0);
    const calculatedGrossPayable = Math.max(0, calculatedTotalCharged + previousDue - discountOrWaiver);
    const calculatedRemainingDue = Math.max(0, calculatedGrossPayable - currentReceivedAmount);

    const formattedPaymentDate = formatDateDDMMYYYY(paymentDateRaw);

    try {
      setFormErrorMessage(null);
      const newReceipt = collectFee({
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
        note: note ? `${note} ${transactionId ? `(Txn: ${transactionId})` : ''}` : transactionId ? `Txn: ${transactionId}` : undefined,
        collectorName: activeCollector.name,
        collectorDesignation: activeCollector.designation,
        collectorSchool: 'Council Collegiate School and College',
        collectorRole: activeCollector.role,
      });

      setIsNewReceiptOpen(false);
      setIsSubmitting(false);
      setSelectedReceiptForPrint(newReceipt);
      setSuccessToast(
        paymentStatus === 'pending'
          ? `মানি রসিদ #${newReceipt.receiptNo} অপেক্ষমান (Pending) হিসেবে সংরক্ষিত হয়েছে। যাচাইয়ের পূর্বে প্রাতিষ্ঠানিক আয়ে যুক্ত হবে না।`
          : `মানি রসিদ #${newReceipt.receiptNo} সফলভাবে তৈরি ও প্রাতিষ্ঠানিক রাজস্ব হিসেবে সংরক্ষিত হয়েছে!`
      );
      setTimeout(() => setSuccessToast(null), 5000);
    } catch (err: any) {
      setIsSubmitting(false);
      setFormErrorMessage(err.message || 'রসিদ সংরক্ষণকালে একটি ত্রুটি ঘটেছে!');
    }
  };

  const handleVerifyReceipt = (receiptId: string) => {
    const res = verifyFeeReceipt(receiptId);
    if (res.success) {
      setSuccessToast(res.message);
      setTimeout(() => setSuccessToast(null), 4000);
    } else {
      alert(res.message);
    }
  };

  const handleConfirmReversal = () => {
    if (!reversingReceiptId || !reverseReason.trim()) {
      alert('রসিদ বাতিলের সুনির্দিষ্ট কারণ উল্লেখ করতে হবে!');
      return;
    }
    reverseFeeReceipt(reversingReceiptId, reverseReason);
    setReversingReceiptId(null);
    setReverseReason('');
  };

  // Financial summary - CRITICAL: Pending payments are STRICTLY EXCLUDED from verified income!
  const validReceipts = feeReceipts.filter((r) => !r.isReversed);
  const verifiedReceipts = validReceipts.filter((r) => r.paymentStatus !== 'pending');
  const pendingReceipts = validReceipts.filter((r) => r.paymentStatus === 'pending');

  const totalVerifiedRevenue = verifiedReceipts.reduce((sum, r) => sum + r.amount, 0);
  const totalPendingAmount = pendingReceipts.reduce((sum, r) => sum + r.amount, 0);
  const totalOutstandingArrears = validReceipts.reduce((sum, r) => sum + (r.remainingDue || 0), 0);

  const todayFormatted = formatDateDDMMYYYY(new Date());
  const todayVerifiedTotal = verifiedReceipts
    .filter((r) => formatDateDDMMYYYY(r.date) === todayFormatted || r.paymentDateRaw === getTodayISODate())
    .reduce((sum, r) => sum + r.amount, 0);

  const filteredReceipts = feeReceipts.filter(
    (r) =>
      r.receiptNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.admissionNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.collectorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.transactionId && r.transactionId.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (r.senderPhone && r.senderPhone.includes(searchQuery)) ||
      String(r.rollNo).includes(searchQuery)
  );

  return (
    <div className="space-y-5">
      {/* Official bKash Send Money Prominent Banner */}
      <div className="bg-gradient-to-r from-pink-600 via-rose-600 to-pink-700 text-white p-4 rounded-2xl shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 bg-white/20 backdrop-blur-xs rounded-xl flex items-center justify-center font-black text-sm tracking-wider shadow-inner">
            bKash
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider bg-white/25 px-2 py-0.5 rounded-full">
                Official Account
              </span>
              <span className="text-xs text-pink-100 font-semibold">Council Collegiate School and College</span>
            </div>
            <div className="text-sm font-bold text-pink-100 mt-0.5">বিকাশ সেন্ড মানি (Send Money):</div>
            <div className="text-2xl font-black font-mono tracking-wider text-white">01324221733</div>
          </div>
        </div>

        <div className="text-right text-xs bg-white/10 p-3 rounded-xl border border-white/20">
          <div className="font-semibold text-pink-50">কারেন্সি: <b>BDT (৳)</b> • টাইমজোন: <b>Asia/Dhaka</b></div>
          <div className="text-[11px] text-pink-200 mt-0.5">
            অপেক্ষমান (Pending) বিকাশ পেমেন্ট যাচাইয়ের পূর্বে মোট রাজস্বে অন্তর্ভুক্ত নয়
          </div>
        </div>
      </div>

      {/* Top Header Card */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">{t('feeCollectionTitle')}</h1>
          <p className="text-xs text-slate-500">
            কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজের হিসাব ও ফি রসিদ ব্যবস্থাপনা • স্থাপিত: ২০২৪
          </p>
        </div>
        <div className="flex items-center gap-2">
          {currentRole !== 'student' && currentRole !== 'guardian' && (
            <button
              onClick={() => {
                setFormErrorMessage(null);
                setTransactionId('');
                setSenderPhone('017');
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

      {/* Success Toast */}
      {successToast && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-lg flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* KPI Stats Cards - Clearly separate Verified Received vs Pending & Arrears */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">আজকের নিশ্চিত ফি আদায় (Today Verified)</span>
          <div className="text-2xl font-black text-emerald-800 font-mono mt-1">
            ৳{todayVerifiedTotal.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            তারিখ: <span className="font-mono font-semibold text-slate-600">{todayFormatted}</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-300 shadow-sm bg-gradient-to-br from-emerald-50/50 to-white">
          <span className="text-xs font-bold text-emerald-900">মোট কার্যকর প্রাতিষ্ঠানিক আয় (Total Verified)</span>
          <div className="text-2xl font-black text-emerald-900 font-mono mt-1">
            ৳{totalVerifiedRevenue.toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-700 mt-1 font-semibold">
            অনুমোদিত রসিদ: {verifiedReceipts.length} টি
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-300 shadow-sm bg-gradient-to-br from-amber-50/50 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-900">অপেক্ষমান যাচাইকরণ (Pending)</span>
            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
              আয়ে অপ্রবেশকৃত
            </span>
          </div>
          <div className="text-2xl font-black text-amber-900 font-mono mt-1">
            ৳{totalPendingAmount.toLocaleString()}
          </div>
          <div className="text-[11px] text-amber-700 mt-1">
            অপেক্ষমান ভাউচার: {pendingReceipts.length} টি (যাচাই সাপেক্ষ)
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-sm bg-gradient-to-br from-rose-50/50 to-white">
          <span className="text-xs font-bold text-rose-900">অবশিষ্ট বকেয়া পাওনা (Total Arrears)</span>
          <div className="text-2xl font-black text-rose-700 font-mono mt-1">
            ৳{totalOutstandingArrears.toLocaleString()}
          </div>
          <div className="text-[11px] text-rose-600 mt-1">
            শিক্ষার্থীদের মোট বকেয়া
          </div>
        </div>
      </div>

      {/* Receipts Register Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3 bg-slate-50 border-b flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="রসিদ নং, শিক্ষার্থী বা আদায়কারীর নাম..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600 font-medium"
            />
          </div>
          <span className="text-xs text-slate-500 font-medium">
            মোট রসিদ: <b className="text-slate-900 font-mono">{filteredReceipts.length}</b> টি
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
              <tr>
                <th className="p-3 w-36">রসিদ নম্বর ও তারিখ</th>
                <th className="p-3">শিক্ষার্থী ও শ্রেণি</th>
                <th className="p-3">আদায়কারী কর্মকর্তা (Collector)</th>
                <th className="p-3 text-right">ধার্যকৃত ফি</th>
                <th className="p-3 text-right">আদায়কৃত অর্থ</th>
                <th className="p-3 text-right">অবশিষ্ট বকেয়া</th>
                <th className="p-3 text-center">মাধ্যম</th>
                <th className="p-3 text-center">স্থিতি</th>
                <th className="p-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReceipts.map((rcpt) => (
                <tr
                  key={rcpt.id}
                  className={`hover:bg-slate-50 ${rcpt.isReversed ? 'bg-rose-50/50 opacity-75' : ''}`}
                >
                  {/* Receipt No & DD-MM-YYYY Date */}
                  <td className="p-3 font-mono font-bold text-emerald-950">
                    <span className="text-emerald-900 font-black">{rcpt.receiptNo}</span>
                    <div className="text-[10px] text-slate-500 font-normal">
                      {formatDateDDMMYYYY(rcpt.date)}
                    </div>
                  </td>

                  {/* Student particulars */}
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{rcpt.studentName}</div>
                    <div className="text-[11px] text-slate-500">
                      {rcpt.classId.replace('class_', 'Class ')} - {rcpt.section} (রোল {rcpt.rollNo})
                    </div>
                  </td>

                  {/* Actual Logged-in Collector */}
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{rcpt.collectorName}</div>
                    <div className="text-[10px] text-emerald-800 font-medium">
                      {rcpt.collectorDesignation}
                    </div>
                  </td>

                  {/* Total Charged */}
                  <td className="p-3 text-right font-mono text-slate-600">
                    ৳{(rcpt.totalCharged ?? rcpt.amount).toLocaleString()}
                  </td>

                  {/* Current Payment Received */}
                  <td className="p-3 text-right font-mono font-black text-emerald-900 text-sm">
                    ৳{rcpt.amount.toLocaleString()}
                  </td>

                  {/* Remaining Due */}
                  <td className="p-3 text-right font-mono font-bold">
                    {rcpt.remainingDue && rcpt.remainingDue > 0 ? (
                      <span className="text-rose-600">৳{rcpt.remainingDue.toLocaleString()}</span>
                    ) : (
                      <span className="text-emerald-700 font-normal text-[11px]">পরিশোধিত</span>
                    )}
                  </td>

                  {/* Payment Method & Transaction */}
                  <td className="p-3 text-center">
                    <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-slate-100 text-slate-800 uppercase border border-slate-200">
                      {rcpt.paymentMethod}
                    </span>
                    {rcpt.transactionId && (
                      <div className="font-mono text-[9px] text-pink-700 font-bold mt-0.5" title={rcpt.transactionId}>
                        Tx: {rcpt.transactionId}
                      </div>
                    )}
                    {rcpt.senderPhone && (
                      <div className="font-mono text-[9px] text-slate-500">
                        {rcpt.senderPhone}
                      </div>
                    )}
                  </td>

                  {/* Status */}
                  <td className="p-3 text-center">
                    {rcpt.isReversed ? (
                      <div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                          বাতিল / রিভার্সড
                        </span>
                        <div
                          className="text-[9px] text-rose-600 mt-0.5 max-w-[120px] truncate"
                          title={rcpt.reverseReason}
                        >
                          {rcpt.reverseReason}
                        </div>
                      </div>
                    ) : rcpt.paymentStatus === 'pending' ? (
                      <div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                          যাচাই অপেক্ষমান (Pending)
                        </span>
                        <div className="text-[9px] text-amber-700 font-medium mt-0.5">
                          আয়ে অন্তর্ভুক্ত নয়
                        </div>
                      </div>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        যাচাইকৃত (Verified)
                      </span>
                    )}
                  </td>

                  {/* Action buttons */}
                  <td className="p-3 text-right">
                    <div className="flex items-center justify-end gap-1.5 flex-wrap">
                      {rcpt.paymentStatus === 'pending' && !rcpt.isReversed && (
                        <button
                          onClick={() => handleVerifyReceipt(rcpt.id)}
                          title="বিকাশ / নগদ পেমেন্ট যাচাই ও আয়ে অন্তর্ভুক্তি অনুমোদন"
                          className="px-2 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded font-bold text-xs flex items-center gap-1 shadow-xs transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>যাচাই ও অনুমোদন</span>
                        </button>
                      )}
                      <button
                        onClick={() => setSelectedReceiptForPrint(rcpt)}
                        title="মানি রসিদ প্রিন্ট বা PDF সংরক্ষণ"
                        className="px-2.5 py-1 bg-emerald-800 hover:bg-emerald-900 text-white rounded font-bold text-xs flex items-center gap-1 shadow-xs transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>প্রিন্ট</span>
                      </button>
                      {!rcpt.isReversed && currentRole === 'headteacher' && (
                        <button
                          onClick={() => setReversingReceiptId(rcpt.id)}
                          title="রসিদ বাতিল ও রিভার্স (অডিট প্রযোজ্য)"
                          className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded font-bold"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Fee Receipt Modal */}
      {isNewReceiptOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-2 sm:p-4 overflow-y-auto min-h-screen">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full my-4 sm:my-8 p-4 sm:p-6 text-xs animate-in fade-in duration-150">
            <div className="flex justify-between items-center pb-3 border-b mb-4">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-800" />
                <h2 className="text-base font-bold text-slate-900">
                  নতুন মানি রসিদ ও ফি আদায় ফরম (Money Receipt)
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
                  <div className="font-bold">ভুল / সতর্কতা (Error):</div>
                  <div>{formErrorMessage}</div>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateReceipt} className="space-y-4">
              {/* Strict Required Order: 1. Class -> 2. Student Name -> 3. Roll Number (Read-only) */}
              <div className="p-3.5 bg-emerald-50/60 border border-emerald-200/80 rounded-xl space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* 1. Class — শ্রেণি */}
                  <div>
                    <label className="block text-slate-800 font-bold text-xs mb-1">
                      ১. শ্রেণি (Class)*
                    </label>
                    <select
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold text-xs"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nameBangla} ({c.nameEnglish})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 2. Student Name — শিক্ষার্থীর নাম */}
                  <div>
                    <label className="block text-slate-800 font-bold text-xs mb-1">
                      ২. শিক্ষার্থীর নাম (Student Name)*
                    </label>
                    <select
                      value={selectedStudentId}
                      onChange={(e) => setSelectedStudentId(e.target.value)}
                      disabled={classStudents.length === 0}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 font-bold text-xs disabled:bg-slate-100"
                    >
                      {classStudents.length === 0 ? (
                        <option value="">এই শ্রেণিতে কোন শিক্ষার্থী নেই</option>
                      ) : (
                        classStudents.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nameBangla} ({s.nameEnglish})
                          </option>
                        ))
                      )}
                    </select>
                    {classStudents.length === 0 && (
                      <span className="text-[10px] text-rose-600 font-medium block mt-0.5">
                        নির্বাচিত শ্রেণিতে শিক্ষার্থী পাওয়া যায়নি
                      </span>
                    )}
                  </div>

                  {/* 3. Roll Number — রোল (Read-Only) */}
                  <div>
                    <label className="block text-slate-800 font-bold text-xs mb-1">
                      ৩. রোল (Roll Number)* [অপরিবর্তনযোগ্য]
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={
                        selectedStudent
                          ? `রোল: ${selectedStudent.rollNo} (ভর্তি নং: ${selectedStudent.admissionNo})`
                          : 'রোল পাওয়া যায়নি'
                      }
                      className="w-full p-2.5 bg-slate-100 border border-slate-300 rounded-lg font-mono font-bold text-slate-800 text-xs cursor-not-allowed select-none"
                      title="রোল অপরিবর্তনযোগ্য। শুধুমাত্র শিক্ষার্থী প্রোফাইলে অনুমোদিত ব্যক্তি রোল পরিবর্তন করতে পারেন।"
                    />
                    <span className="text-[10px] text-slate-500 block mt-0.5">
                      স্বয়ংক্রিয় সংগৃহীত রোল নম্বর (Read-only during payment)
                    </span>
                  </div>
                </div>

                {/* Payment Date & Academic Session */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-emerald-200/60">
                  <div>
                    <label className="block text-slate-700 font-semibold text-xs mb-1">
                      পরিশোধের তারিখ (Payment Date)*
                    </label>
                    <input
                      type="date"
                      required
                      value={paymentDateRaw}
                      onChange={(e) => setPaymentDateRaw(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg font-mono font-bold focus:ring-2 focus:ring-emerald-600 text-xs"
                    />
                    <span className="text-[10px] text-slate-500 block mt-0.5">
                      রসিদে তারিখ: <b>{formatDateDDMMYYYY(paymentDateRaw)}</b>
                    </span>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold text-xs mb-1">
                      শিক্ষা সেশন (Academic Session)
                    </label>
                    <input
                      type="text"
                      readOnly
                      value="২০২৬ (Academic Year 2026)"
                      className="w-full p-2 bg-slate-100 border border-slate-300 rounded-lg font-bold text-slate-700 text-xs cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              {/* Fee Heads Selection & Individual Amount inputs (No Clipping on Mobile) */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  ফি খাতসমূহ ও পরিমাণ নির্ধারণ (Fee Heads & Charged Amounts)*
                </label>
                <div className="border border-slate-200 rounded-xl bg-slate-50/80 p-2 sm:p-2.5 max-h-80 sm:max-h-88 overflow-y-auto space-y-2">
                  {AVAILABLE_FEE_HEADS.map((head) => {
                    const isChecked = selectedHeads.some((h) => h.id === head.id);
                    const currentItemVal =
                      customItemAmounts[head.id] !== undefined
                        ? customItemAmounts[head.id]
                        : head.id === 'tuition'
                        ? (selectedStudent?.tuitionFee ?? '')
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
                                  ? `সংরক্ষিত বেতন: ৳${selectedStudent.tuitionFee}`
                                  : 'বেতন খালি — মান টাইপ করুন'}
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
                              placeholder={head.id === 'tuition' ? 'বেতন' : 'টাকা'}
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

              {/* Dedicated Monthly Tuition Fee manual input & profile save - BUG FIX 2 */}
              {selectedHeads.some((h) => h.id === 'tuition') && (
                <div className="p-3 bg-amber-50/90 border border-amber-300 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-amber-800" />
                      <span>মাসিক বেতন (Monthly Tuition Fee) *</span>
                    </label>
                    {selectedStudent?.tuitionFee ? (
                      <span className="text-[10px] text-amber-900 font-semibold bg-amber-100/80 px-2 py-0.5 rounded border border-amber-200">
                        প্রোফাইলে সংরক্ষিত: ৳{selectedStudent.tuitionFee}
                      </span>
                    ) : (
                      <span className="text-[10px] text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-300">
                        বেতন নির্ধারণ আবশ্যক (Required)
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
                        placeholder="মাসিক বেতনের পরিমাণ (BDT) লিখুন..."
                        value={customItemAmounts['tuition'] ?? ''}
                        onChange={(e) =>
                          handleItemAmountChange('tuition', e.target.value === '' ? '' : Number(e.target.value))
                        }
                        className="w-full pl-8 pr-3 py-2 bg-white border border-amber-400 rounded-lg font-mono font-bold text-slate-900 focus:ring-2 focus:ring-amber-500 text-xs"
                      />
                    </div>

                    {currentRole === 'headteacher' && (
                      <button
                        type="button"
                        onClick={() => {
                          const amt = Number(customItemAmounts['tuition']);
                          if (isNaN(amt) || amt < 0 || customItemAmounts['tuition'] === '') {
                            alert('সঠিক মাসিক বেতনের অঙ্ক লিখুন!');
                            return;
                          }
                          updateStudent(selectedStudent!.id, { tuitionFee: amt });
                          setSuccessToast(
                            `শিক্ষার্থী ${selectedStudent!.nameBangla}-এর মাসিক বেতন ৳${amt} হিসেবে সফলভাবে সংরক্ষিত হয়েছে।`
                          );
                          setTimeout(() => setSuccessToast(null), 3500);
                        }}
                        className="px-3 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1 shadow-xs transition-colors flex-shrink-0"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>প্রোফাইলে সেভ</span>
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
                    <span>এই শিক্ষার্থীর জন্য এই মাসিক বেতন স্থায়ীভাবে সংরক্ষণ করুন (Save to profile)</span>
                  </label>
                </div>
              )}

              {/* Row 4: Transparent Financial Ledger (Separate Charged, Previous Due, Waiver, Gross, Received, Balance) */}
              <div className="p-3.5 bg-slate-100 rounded-xl border border-slate-200 space-y-2">
                <div className="font-bold text-slate-800 text-xs border-b pb-1 flex justify-between">
                  <span>আর্থিক হিসাব বিবরণী (Financial Calculation)</span>
                  <span className="text-[11px] text-slate-500 font-normal">
                    কাউন্সিল কলেজিয়েট স্কুল হিসাবরক্ষণ
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Total Fees Charged */}
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">
                      মোট ধার্যকৃত ফি (Total Charged):
                    </label>
                    <div className="p-2 bg-white border rounded-lg font-mono font-bold text-sm text-slate-900">
                      ৳{totalCharged.toLocaleString()}
                    </div>
                  </div>

                  {/* Previous Outstanding Balance */}
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">
                      পূর্ববর্তী বকেয়া (Previous Due):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={previousDue}
                      onChange={(e) => setPreviousDue(Number(e.target.value))}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg font-mono font-bold text-sm text-amber-800 focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  {/* Approved Waiver / Discount */}
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">
                      অনুমোদিত ছাড় (Waiver / Discount):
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

                {/* Gross Payable & Current Payment Received & Remaining Balance */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 items-end">
                  {/* Gross Total Payable */}
                  <div>
                    <span className="text-[10px] text-slate-500 font-semibold block uppercase">
                      মোট সমন্বিত প্রদেয় (Gross Payable)
                    </span>
                    <div className="text-base font-black font-mono text-slate-900 mt-0.5">
                      ৳{grossPayable.toLocaleString()}
                    </div>
                  </div>

                  {/* Current Payment Received (Actual paid right now) */}
                  <div>
                    <label className="block text-emerald-950 font-bold mb-1 text-xs">
                      বর্তমান আদায়কৃত অর্থ (Amount Received)*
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

                  {/* Remaining Due */}
                  <div>
                    <span className="text-[10px] text-slate-500 font-semibold block uppercase">
                      অবশিষ্ট বকেয়া (Remaining Balance)
                    </span>
                    <div
                      className={`text-base font-black font-mono mt-0.5 ${
                        remainingBalance > 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {remainingBalance > 0 ? `৳${remainingBalance.toLocaleString()}` : '৳০ (পরিশোধিত)'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 5: Payment Method, Trx ID, Note */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    পরিশোধের মাধ্যম (Payment Method)*
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="cash">নগদ ক্যাশ (Cash)</option>
                    <option value="bkash">বিকাশ (bKash Send Money)</option>
                    <option value="nagad">নগদ (Nagad)</option>
                    <option value="rocket">রকেট (Rocket)</option>
                    <option value="bank">ব্যাংক জমা (Bank Transfer)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    ট্রানজেকশন আইডি (Trx ID / Ref) {paymentMethod === 'bkash' ? '*' : ''}
                  </label>
                  <input
                    type="text"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="e.g. BKA-99120"
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold focus:ring-2 focus:ring-emerald-600 uppercase"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">বিশেষ নোট / মন্তব্য</label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="উদা: অক্টোবর বেতন ও ল্যাব ফি"
                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              {/* Conditional Mobile Banking / bKash Specific Panel */}
              {(paymentMethod === 'bkash' || paymentMethod === 'nagad' || paymentMethod === 'rocket') && (
                <div className="p-3 bg-pink-50/70 border border-pink-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-pink-900 border-b border-pink-200 pb-1">
                    <span className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-pink-600 text-white font-mono text-[10px]">bKash / MFS</span>
                      <span>মোবাইল ব্যাংকিং ও ভেরিফিকেশন তথ্য</span>
                    </span>
                    <span className="text-[11px] text-pink-700 font-mono">স্কুল বিকাশ: 01324221733</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1 text-[11px]">
                        প্রেরকের মোবাইল নম্বর (Payer Mobile)*
                      </label>
                      <input
                        type="text"
                        value={senderPhone}
                        onChange={(e) => setSenderPhone(e.target.value)}
                        placeholder="017xxxxxxxx"
                        className="w-full p-2 bg-white border border-pink-300 rounded-lg font-mono focus:ring-2 focus:ring-pink-500 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1 text-[11px]">
                        প্রেরক বা অভিভাবকের নাম (Sender Name)
                      </label>
                      <input
                        type="text"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder="উদা: মোঃ কামরুল হাসান"
                        className="w-full p-2 bg-white border border-pink-300 rounded-lg focus:ring-2 focus:ring-pink-500 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1 text-[11px]">
                        পেমেন্ট স্থিতি (Payment Status)*
                      </label>
                      <select
                        value={paymentStatus}
                        onChange={(e) => setPaymentStatus(e.target.value as any)}
                        className="w-full p-2 bg-white border border-pink-300 rounded-lg font-bold text-xs focus:ring-2 focus:ring-pink-500"
                      >
                        <option value="verified">যাচাইকৃত (Verified - আয়ে অন্তর্ভুক্ত হবে)</option>
                        <option value="pending">অপেক্ষমান (Pending - যাচাই সাপেক্ষে)</option>
                      </select>
                      <span className="text-[9px] text-pink-700 block mt-0.5">
                        *অপেক্ষমান থাকলে অনুমোদনের আগে রাজস্বে যোগ হবে না
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons with Double-Submit Guard */}
              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsNewReceiptOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-semibold hover:bg-slate-50 transition-colors"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white rounded-lg font-bold shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4 text-amber-300" />
                  <span>{isSubmitting ? 'সংরক্ষণ হচ্ছে...' : 'রসিদ অনুমোদন ও প্রিন্ট প্রিভিউ'}</span>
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
              <h3 className="text-sm font-bold text-slate-900">অর্থ প্রাপ্তির রসিদ বাতিলকরণ (Reversal)</h3>
            </div>
            <p className="text-slate-600 mb-3">
              আর্থিক স্বচ্ছতা রক্ষায় কোনো ট্রানজেকশন সম্পূর্ণ মোছা যায় না। এটি বাতিল হিসেবে সংরক্ষিত হবে এবং অডিট ট্রেইলে আপনার নাম ও সুনির্দিষ্ট কারণ স্থায়ীভাবে লিপিবদ্ধ থাকবে।
            </p>
            <textarea
              rows={3}
              required
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="বাতিলকরণের কারণ লিখুন (উদা: ভুল শিক্ষার্থী বা অতিরিক্ত পরিমাণ এন্ট্রি হয়েছিল)..."
              className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:outline-none mb-4"
            ></textarea>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setReversingReceiptId(null)}
                className="px-3.5 py-1.5 border border-slate-300 rounded-lg text-slate-600"
              >
                বাতিল
              </button>
              <button
                onClick={handleConfirmReversal}
                className="px-4 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-bold shadow-sm"
              >
                হ্যাঁ, রসিদ বাতিল করুন
              </button>
            </div>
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
