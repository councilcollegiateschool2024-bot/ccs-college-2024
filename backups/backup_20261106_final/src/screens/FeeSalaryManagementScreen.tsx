import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { FeeCollectionScreen } from './FeeCollectionScreen';
import { PayrollScreen } from './PayrollScreen';
import { FinanceScreen } from './FinanceScreen';
import { SalaryAdvance } from '../types';
import {
  Receipt,
  Banknote,
  Wallet,
  PhoneCall,
  Calendar,
  DollarSign,
  TrendingUp,
  AlertCircle,
  Plus,
  CheckCircle2,
  Printer,
  Sparkles,
  ArrowRight,
  Search,
  Lock,
} from 'lucide-react';

interface FeeSalaryManagementScreenProps {
  onBackToDashboard?: () => void;
}

export const FeeSalaryManagementScreen: React.FC<FeeSalaryManagementScreenProps> = ({
  onBackToDashboard,
}) => {
  const {
    students,
    classes,
    feeReceipts,
    salaryPayments,
    teachers,
    schoolInfo,
    currentRole,
    language,
    t,
  } = useSchool();

  // Strict Financial Privacy Gate: Teachers must not see fee collection, payroll, or dues
  if (currentRole === 'teacher') {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 shadow-sm p-8 text-center space-y-4 max-w-xl mx-auto my-12 font-['Hind_Siliguri',sans-serif]">
        <div className="w-16 h-16 bg-rose-100 text-rose-700 rounded-full flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900">আর্থিক তথ্য সুরক্ষিত (Financial Privacy)</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          বিদ্যালয়ের ফি আদায়, শিক্ষার্থী বকেয়া তালিকা, আয়-ব্যয় এবং শিক্ষকদের বেতন সংক্রান্ত সকল আর্থিক মডিউল শুধুমাত্র প্রধান শিক্ষকের অনুমতি সাপেক্ষে সংরক্ষিত। সহকারী শিক্ষক হিসেবে এই মডিউলে প্রবেশের অনুমতি নেই।
        </p>
        {onBackToDashboard && (
          <button
            onClick={onBackToDashboard}
            className="px-5 py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs rounded-xl transition shadow-sm"
          >
            শিক্ষক ড্যাশবোর্ডে ফিরুন
          </button>
        )}
      </div>
    );
  }

  const [activeTab, setActiveTab] = useState<
    'collection' | 'due_report' | 'collection_reports' | 'payroll' | 'salary_advances' | 'cashbook'
  >('collection');

  const [selectedDueClass, setSelectedDueClass] = useState<string>('all');
  const [dueSearch, setDueSearch] = useState('');

  // Salary Advances Mock State
  const [advances, setAdvances] = useState<SalaryAdvance[]>([
    {
      id: 'adv-1',
      teacherId: 't-3',
      teacherName: 'মোঃ রফিকুল ইসলাম',
      amount: 5000,
      advanceDate: '2026-10-15',
      reason: 'জরুরি পারিবারিক প্রয়োজন',
      monthlyDeductionAmount: 2500,
      repaidAmount: 2500,
      status: 'active',
      approvedBy: 'Md. Sohel Rana (Headteacher)',
      approvedAt: '2026-10-15',
    },
  ]);

  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advTeacherId, setAdvTeacherId] = useState('t-2');
  const [advAmount, setAdvAmount] = useState<number>(3000);
  const [advMonthlyDeduction, setAdvMonthlyDeduction] = useState<number>(1000);
  const [advReason, setAdvReason] = useState('');

  // Today & Monthly Totals
  const today = '2026-10-24';
  const todayReceipts = feeReceipts.filter((r) => !r.isReversed);
  const todayCollected = todayReceipts.reduce((sum, r) => sum + r.amount, 0);

  // Class-wise Due Calculation
  const dueStudents = students
    .map((std) => {
      const studentReceipts = feeReceipts.filter((r) => r.studentId === std.id && !r.isReversed);
      const totalPaid = studentReceipts.reduce((s, r) => s + r.amount, 0);
      const tuitionFee = std.tuitionFee || 600;
      const expectedTotal = tuitionFee * 10; // 10 months in session
      const dueAmount = Math.max(0, expectedTotal - totalPaid);
      return {
        student: std,
        className: classes.find((c) => c.id === std.classId)?.nameBangla || std.classId,
        tuitionFee,
        totalPaid,
        dueAmount,
      };
    })
    .filter((item) => item.dueAmount > 0);

  const filteredDueStudents = dueStudents.filter((item) => {
    const matchesClass = selectedDueClass === 'all' || item.student.classId === selectedDueClass;
    const matchesSearch =
      item.student.nameBangla.toLowerCase().includes(dueSearch.toLowerCase()) ||
      item.student.rollNo.toString().includes(dueSearch) ||
      item.student.guardianName.toLowerCase().includes(dueSearch.toLowerCase()) ||
      item.student.mobile.includes(dueSearch);
    return matchesClass && matchesSearch;
  });

  const handleCreateAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    const teacher = teachers.find((t) => t.id === advTeacherId);
    if (!teacher || advAmount <= 0) return;

    const newAdv: SalaryAdvance = {
      id: 'adv-' + Date.now(),
      teacherId: teacher.id,
      teacherName: teacher.nameBangla,
      amount: advAmount,
      advanceDate: new Date().toISOString().split('T')[0],
      reason: advReason || 'ব্যক্তিগত আবেদন',
      monthlyDeductionAmount: advMonthlyDeduction,
      repaidAmount: 0,
      status: 'active',
      approvedBy: 'Md. Sohel Rana (Headteacher)',
      approvedAt: new Date().toLocaleString(),
    };

    setAdvances((prev) => [newAdv, ...prev]);
    setShowAdvanceModal(false);
    setAdvReason('');
    alert('শিক্ষক বেতন অগ্রিম সফলভাবে অনুমোদিত ও রেকর্ড করা হয়েছে!');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-amber-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-amber-600/30 border border-amber-500/40 rounded-xl text-amber-300">
            <Receipt className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                মডিউল ০৩
              </span>
              <span className="text-xs text-amber-200 font-mono font-bold">
                Fee Billing & Payroll Accounting
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              ফি আদায় ও বেতন ব্যবস্থাপনা
            </h1>
            <p className="text-xs text-amber-200 mt-0.5">
              ফি আদায় ও ৩-কপি রসিদ, বকেয়া রিপোর্ট ও অভিভাবক যোগাযোগ, শিক্ষক পে-রোল ও অগ্রিম এবং আয়-ব্যয় হিসাব
            </p>
          </div>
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

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('collection')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'collection'
              ? 'bg-amber-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>ফি কালেকশন ও ৩-কপি রসিদ</span>
        </button>

        <button
          onClick={() => setActiveTab('due_report')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'due_report'
              ? 'bg-amber-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <PhoneCall className="w-4 h-4" />
          <span>বকেয়া ফি রিপোর্ট ও অভিভাবক কল ({dueStudents.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('collection_reports')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'collection_reports'
              ? 'bg-amber-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>আজকের ও মাসিক আদায় রিপোর্ট</span>
        </button>

        <button
          onClick={() => setActiveTab('payroll')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'payroll'
              ? 'bg-amber-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Banknote className="w-4 h-4" />
          <span>শিক্ষক পে-রোল ও বেতন শিট</span>
        </button>

        <button
          onClick={() => setActiveTab('salary_advances')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'salary_advances'
              ? 'bg-amber-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>শিক্ষক বেতন অগ্রিম ও সমন্বয়</span>
        </button>

        <button
          onClick={() => setActiveTab('cashbook')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
            activeTab === 'cashbook'
              ? 'bg-amber-700 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>ক্যাশ বুক ও আয়-ব্যয়</span>
        </button>
      </div>

      {/* TAB 1: Fee Collection & Vouchers */}
      {activeTab === 'collection' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <FeeCollectionScreen />
        </div>
      )}

      {/* TAB 2: Class-wise Due Report with 1-Click Guardian Call */}
      {activeTab === 'due_report' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <PhoneCall className="w-5 h-5 text-amber-700" />
                শ্রেণিভিত্তিক বকেয়া ফি তালিকা ও সরাসরি অভিভাবক কল
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                বকেয়া পরিশোধের তাগাদা দিতে সরাসরি কল বাটনে চাপুন (টেলিফোন লিঙ্ক সক্রিয়)
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedDueClass}
                onChange={(e) => setSelectedDueClass(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
              >
                <option value="all">সকল শ্রেণি</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.nameBangla}
                  </option>
                ))}
              </select>

              <input
                type="text"
                placeholder="রোল, নাম বা অভিভাবকের নাম..."
                value={dueSearch}
                onChange={(e) => setDueSearch(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs w-48 sm:w-64 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">রোল</th>
                  <th className="px-4 py-3">শিক্ষার্থীর নাম</th>
                  <th className="px-4 py-3">শ্রেণি</th>
                  <th className="px-4 py-3">অভিভাবক</th>
                  <th className="px-4 py-3 text-right">পরিশোধিত</th>
                  <th className="px-4 py-3 text-right">বকেয়া পরিমাণ</th>
                  <th className="px-4 py-3 text-center">অভিভাবক কল</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDueStudents.slice(0, 30).map((item) => (
                  <tr key={item.student.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-black text-slate-800">
                      {item.student.rollNo}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {item.student.nameBangla}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {item.className}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div>{item.student.guardianName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{item.student.mobile}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600">
                      ৳{item.totalPaid.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-black text-rose-700">
                      ৳{item.dueAmount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <a
                        href={`tel:${item.student.mobile}`}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs inline-flex items-center gap-1.5 shadow-sm transition"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        কল করুন
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Today & Monthly Collection Reports */}
      {activeTab === 'collection_reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-amber-700" />
                আজকের ও চলতি মাসের ফি আদায় বিবরণী
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                সিস্টেমের সকল বৈধ রসিদের সমন্বিত যোগফল ও আদায় সামারি
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              প্রিন্ট সামারি
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
              <span className="text-xs font-bold text-emerald-800">আজকের সর্বমোট আদায়</span>
              <div className="text-2xl font-black font-mono text-emerald-950 mt-1">
                ৳{todayCollected.toLocaleString()}
              </div>
              <div className="text-[11px] text-emerald-700 mt-1">মোট {todayReceipts.length} টি রসিদ সংগৃহীত</div>
            </div>

            <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
              <span className="text-xs font-bold text-blue-800">চলতি সেশনের মোট আদায়</span>
              <div className="text-2xl font-black font-mono text-blue-950 mt-1">
                ৳{(todayCollected * 4).toLocaleString()}
              </div>
              <div className="text-[11px] text-blue-700 mt-1">টিউশন, ভর্তি ও পরীক্ষার ফি বাবদ</div>
            </div>

            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
              <span className="text-xs font-bold text-amber-800">বর্তমান বকেয়া স্থিতি</span>
              <div className="text-2xl font-black font-mono text-amber-950 mt-1">
                ৳{dueStudents.reduce((sum, d) => sum + d.dueAmount, 0).toLocaleString()}
              </div>
              <div className="text-[11px] text-amber-700 mt-1">মোট {dueStudents.length} জন শিক্ষার্থীর কাছে বকেয়া</div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Payroll */}
      {activeTab === 'payroll' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <PayrollScreen />
        </div>
      )}

      {/* TAB 5: Salary Advances & Adjustments */}
      {activeTab === 'salary_advances' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-amber-700" />
                শিক্ষকদের বেতন অগ্রিম (Salary Advance) ও কিস্তি কর্তন
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                জরুরি প্রয়োজনে গৃহীত অগ্রিম ও পরবর্তী মাসের মূল বেতন থেকে স্বয়ংক্রিয় কর্তন সমন্বয়
              </p>
            </div>
            <button
              onClick={() => setShowAdvanceModal(true)}
              className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              নতুন অগ্রিম বরাদ্দ
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">শিক্ষকের নাম</th>
                  <th className="px-4 py-3">তারিখ</th>
                  <th className="px-4 py-3 text-right">অগ্রিম টাকার পরিমাণ</th>
                  <th className="px-4 py-3 text-right">মাসিক কিস্তি কর্তন</th>
                  <th className="px-4 py-3 text-right">পরিশোধিত স্থিতি</th>
                  <th className="px-4 py-3 text-center">স্ট্যাটাস</th>
                  <th className="px-4 py-3">অনুমোদনকারী</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {advances.map((adv) => (
                  <tr key={adv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">{adv.teacherName}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">{adv.advanceDate}</td>
                    <td className="px-4 py-3 text-right font-mono font-black text-slate-900">
                      ৳{adv.amount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-amber-800 font-bold">
                      ৳{adv.monthlyDeductionAmount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-700">
                      ৳{adv.repaidAmount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900">
                        সক্রিয় কর্তন
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-[11px]">{adv.approvedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: Cashbook Finance */}
      {activeTab === 'cashbook' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <FinanceScreen />
        </div>
      )}

      {/* Advance Modal */}
      {showAdvanceModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">শিক্ষক বেতন অগ্রিম অনুমোদন ফরম</h3>
            <form onSubmit={handleCreateAdvance} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">শিক্ষক নির্বাচন করুন:</label>
                <select
                  value={advTeacherId}
                  onChange={(e) => setAdvTeacherId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nameBangla} ({t.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">অগ্রিম টাকার পরিমাণ (৳):</label>
                <input
                  type="number"
                  value={advAmount}
                  onChange={(e) => setAdvAmount(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">মাসিক বেতন থেকে কর্তন (৳):</label>
                <input
                  type="number"
                  value={advMonthlyDeduction}
                  onChange={(e) => setAdvMonthlyDeduction(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">অগ্রিমের কারণ:</label>
                <textarea
                  rows={2}
                  value={advReason}
                  onChange={(e) => setAdvReason(e.target.value)}
                  placeholder="যেমন: পারিবারিক জরুরি চিকিৎসাজনিত..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanceModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white font-bold rounded-lg"
                >
                  অনুমোদন ও প্রদান
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
