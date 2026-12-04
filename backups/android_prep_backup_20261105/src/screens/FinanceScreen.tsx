import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { SchoolFinanceTransaction } from '../types';
import { OfficialLogo } from '../components/OfficialLogo';
import { SchoolHeader } from '../components/SchoolHeader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Scale,
  Plus,
  Printer,
  Calendar,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Wallet,
  Clock,
  ShieldCheck,
  Receipt,
  Banknote,
} from 'lucide-react';

export const FinanceScreen: React.FC = () => {
  const {
    financeTransactions,
    addFinanceTransaction,
    feeReceipts,
    salaryPayments,
    currentRole,
    schoolInfo,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<'overview' | 'ledger' | 'annual_report'>('overview');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddTxModalOpen, setIsAddTxModalOpen] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // New Transaction Form State
  const [txType, setTxType] = useState<'income' | 'expense'>('income');
  const [category, setCategory] = useState<string>('টিউশন ও ভর্তি ফি (Student Fees)');
  const [description, setDescription] = useState<string>('');
  const [amount, setAmount] = useState<number>(5000);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank' | 'bkash'>('bank');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const [txDate, setTxDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Income categories
  const incomeCategories = [
    'টিউশন ও ভর্তি ফি (Student Fees)',
    'অনলাইন ভর্তি আবেদন ফি (Online Admission)',
    'পরীক্ষা ফি (Exam Fees)',
    'সরকারি/এনজিও অনুদান (Grants)',
    'হিতৈষী দান ও ট্রাস্ট ফান্ড (Donations)',
    'অন্যান্য প্রাতিষ্ঠানিক প্রাপ্তি (Miscellaneous)',
  ];

  // Expense categories
  const expenseCategories = [
    'শিক্ষক ও কর্মকর্তা বেতন (Teacher Salaries)',
    'বিদ্যুৎ ও ইউটিলিটি বিল (Utilities)',
    'ভবন সংস্কার ও রক্ষণাবেক্ষণ (Campus Maintenance)',
    'ল্যাব ও কম্পিউটার উপকরণ (Lab & IT Equipment)',
    'পরীক্ষার খাতা ও প্রিন্টিং (Exam Paper & Printing)',
    'ক্রীড়া ও সাংস্কৃতিক ব্যয় (Sports & Cultural)',
    'অন্যান্য দাপ্তরিক ব্যয় (Office Miscellaneous)',
  ];

  // Calculate Verified Totals (Strict Rule: Pending fees NOT included!)
  const verifiedReceipts = feeReceipts.filter((r) => !r.isReversed && r.paymentStatus !== 'pending');
  const pendingReceipts = feeReceipts.filter((r) => !r.isReversed && r.paymentStatus === 'pending');

  const totalVerifiedReceiptsRevenue = verifiedReceipts.reduce((sum, r) => sum + r.amount, 0);
  const totalPendingRevenue = pendingReceipts.reduce((sum, r) => sum + r.amount, 0);

  // Direct Finance transactions
  const manualIncomes = financeTransactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalRecordedIncome = manualIncomes; // verified fee receipts are already created as finance transactions or accounted

  const totalExpense = financeTransactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const netBalance = totalRecordedIncome - totalExpense;

  const handleCreateTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0) {
      alert('সঠিক টাকার অঙ্ক লিখুন!');
      return;
    }

    addFinanceTransaction({
      type: txType,
      category,
      description: description.trim() || `${category} বাবদ লেনদেন`,
      amount: Number(amount),
      date: txDate,
      paymentMethod,
      referenceNo: referenceNo.trim() || undefined,
      referenceId: referenceNo.trim() || undefined,
      enteredBy: 'Md. Sohel Rana',
      isVerified: true,
    });

    setIsAddTxModalOpen(false);
    setDescription('');
    setReferenceNo('');
    setSuccessToast('আর্থিক লেনদেন সফলভাবে লেজারে যুক্ত হয়েছে!');
    setTimeout(() => setSuccessToast(null), 4000);
  };

  const filteredTransactions = financeTransactions.filter((tx) => {
    const matchesFilter = filterType === 'all' || tx.type === filterType;
    const matchesSearch =
      tx.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (tx.referenceNo && tx.referenceNo.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="space-y-5">
      {/* Printable Financial Statement */}
      <div className="hidden print:block font-['Hind_Siliguri',sans-serif] p-6 text-slate-900 bg-white">
        <SchoolHeader
          variant="document"
          logoSize={52}
          title="প্রাতিষ্ঠানিক আর্থিক বিবরণী ও অডিট ব্যালেন্স শিট (Financial Audit Statement)"
          subtitle={`মুদ্রণের তারিখ: ${formatDateDDMMYYYY(new Date())} • কারেন্সি: BDT (৳)`}
        />

        <div className="grid grid-cols-3 gap-4 mb-6 border p-3 rounded-lg bg-slate-50 text-xs">
          <div>
            <span className="font-semibold text-slate-600">মোট অনুমোদিত রাজস্ব আয়:</span>
            <div className="text-base font-bold font-mono text-emerald-900">৳{totalRecordedIncome.toLocaleString()}</div>
          </div>
          <div>
            <span className="font-semibold text-slate-600">মোট প্রাতিষ্ঠানিক ব্যয়:</span>
            <div className="text-base font-bold font-mono text-rose-700">৳{totalExpense.toLocaleString()}</div>
          </div>
          <div>
            <span className="font-semibold text-slate-600">নীট সঞ্চয় / স্থিতি:</span>
            <div className="text-base font-bold font-mono text-blue-900">৳{netBalance.toLocaleString()}</div>
          </div>
        </div>

        <table className="w-full text-xs border-collapse border border-slate-400">
          <thead>
            <tr className="bg-slate-100 text-slate-800 font-bold">
              <th className="border border-slate-400 p-2 text-left">তারিখ</th>
              <th className="border border-slate-400 p-2 text-center">প্রকার</th>
              <th className="border border-slate-400 p-2 text-left">খাত / বিবরণ</th>
              <th className="border border-slate-400 p-2 text-center">রেফারেন্স / ভাউচার</th>
              <th className="border border-slate-400 p-2 text-center">মাধ্যম</th>
              <th className="border border-slate-400 p-2 text-right">টাকার পরিমাণ (BDT)</th>
            </tr>
          </thead>
          <tbody>
            {filteredTransactions.map((tx) => (
              <tr key={tx.id} className="text-slate-800">
                <td className="border border-slate-400 p-2 font-mono">{formatDateDDMMYYYY(tx.date)}</td>
                <td className="border border-slate-400 p-2 text-center font-bold">
                  {tx.type === 'income' ? (
                    <span className="text-emerald-800">আয় (Income)</span>
                  ) : (
                    <span className="text-rose-700">ব্যয় (Expense)</span>
                  )}
                </td>
                <td className="border border-slate-400 p-2">
                  <div className="font-bold">{tx.category}</div>
                  <div className="text-[10px] text-slate-600">{tx.description}</div>
                </td>
                <td className="border border-slate-400 p-2 text-center font-mono">{tx.referenceNo || '-'}</td>
                <td className="border border-slate-400 p-2 text-center uppercase font-mono">{tx.paymentMethod}</td>
                <td className="border border-slate-400 p-2 text-right font-mono font-bold">
                  ৳{tx.amount.toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-10 flex justify-between items-end pt-8 text-xs text-slate-700">
          <div className="text-center">
            <div className="border-t border-slate-600 w-40 pt-1 font-semibold">হিসাবরক্ষক (Accountant)</div>
          </div>
          <div className="text-center">
            <div className="font-serif font-bold text-slate-900">
              {schoolInfo.headteacherNameEnglish} ({schoolInfo.headteacherNameBangla})
            </div>
            <div className="border-t border-slate-600 w-48 pt-1 font-semibold">
              প্রধান শিক্ষক ও সভাপতি, গভর্নিং বডি
            </div>
          </div>
        </div>
      </div>

      {/* Screen Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="w-5 h-5 text-emerald-800" />
            <span>স্কুল ফান্ড ও আয়-ব্যয় হিসাব (School Finance & Accounts)</span>
          </h1>
          <p className="text-xs text-slate-500">
            কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ • অডিট ও আর্থিক স্বচ্ছতা ব্যবস্থাপনা • স্থাপিত: ২০২৪
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 border border-slate-300 shadow-xs"
          >
            <Printer className="w-4 h-4 text-emerald-800" />
            <span>অডিট স্টেটমেন্ট প্রিন্ট</span>
          </button>

          {currentRole === 'headteacher' && (
            <button
              onClick={() => setIsAddTxModalOpen(true)}
              className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>নতুন আয়/ব্যয় ভাউচার যোগ</span>
            </button>
          )}
        </div>
      </div>

      {/* Toast */}
      {successToast && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs flex items-center gap-2 shadow-xs no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Financial Health KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 no-print">
        {/* Total Verified Income */}
        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm bg-gradient-to-br from-emerald-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900">অনুমোদিত রাজস্ব আয়</span>
            <TrendingUp className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-black text-emerald-900 font-mono mt-1">
            ৳{totalRecordedIncome.toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-700 mt-1">
            যাচাইকৃত ফি ও অনুদান থেকে প্রাপ্ত
          </div>
        </div>

        {/* Total Expenses */}
        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-sm bg-gradient-to-br from-rose-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-900">মোট প্রাতিষ্ঠানিক ব্যয়</span>
            <TrendingDown className="w-4 h-4 text-rose-700" />
          </div>
          <div className="text-2xl font-black text-rose-700 font-mono mt-1">
            ৳{totalExpense.toLocaleString()}
          </div>
          <div className="text-[11px] text-rose-600 mt-1">
            শিক্ষক বেতন ও পরিচালনা বাবদ
          </div>
        </div>

        {/* Net Fund Balance */}
        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm bg-gradient-to-br from-blue-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-900">তহবিল নীট স্থিতি (Net Fund)</span>
            <Scale className="w-4 h-4 text-blue-700" />
          </div>
          <div
            className={`text-2xl font-black font-mono mt-1 ${
              netBalance >= 0 ? 'text-blue-900' : 'text-rose-600'
            }`}
          >
            ৳{netBalance.toLocaleString()}
          </div>
          <div className="text-[11px] text-blue-700 mt-1">
            বর্তমান ব্যাংকিং ও ক্যাশ ব্যালেন্স
          </div>
        </div>

        {/* Pending Unverified Fees Card - Strictly Excluded from Income */}
        <div className="bg-white p-4 rounded-xl border border-amber-300 shadow-sm bg-gradient-to-br from-amber-50/90 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-950">অপেক্ষমান বিকাশ/নগদ ফি</span>
            <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 text-[10px] font-extrabold">
              Pending
            </span>
          </div>
          <div className="text-2xl font-black text-amber-900 font-mono mt-1">
            ৳{totalPendingRevenue.toLocaleString()}
          </div>
          <div className="text-[11px] text-amber-800 font-medium mt-1">
            ⚠️ কঠোর নীতি: যাচাইয়ের পূর্বে আয়ে হিসাবভুক্ত নয়!
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 no-print">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'overview'
              ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>দৈনিক লেনদেন রেজিস্টার (Transactions Ledger)</span>
        </button>

        <button
          onClick={() => setActiveTab('annual_report')}
          className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'annual_report'
              ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>খাতভিত্তিক মাসিক ও বাৎসরিক বাজেট অডিট</span>
        </button>
      </div>

      {/* TAB 1: Transactions Ledger */}
      {activeTab === 'overview' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden no-print">
          <div className="p-3 bg-slate-50 border-b flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap flex-1">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="খাত, বিবরণ বা ভাউচার নম্বর..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
                />
              </div>

              <div className="flex items-center gap-1 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as any)}
                  className="p-1.5 bg-white border border-slate-300 rounded-lg font-medium"
                >
                  <option value="all">সকল লেনদেন (All)</option>
                  <option value="income">শুধু আয় (Income Only)</option>
                  <option value="expense">শুধু ব্যয় (Expense Only)</option>
                </select>
              </div>
            </div>

            <span className="text-xs text-slate-500 font-medium">
              মোট রেকর্ড: <b>{filteredTransactions.length}</b> টি
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                <tr>
                  <th className="p-3 w-28">তারিখ</th>
                  <th className="p-3 w-24 text-center">প্রকার</th>
                  <th className="p-3">খাত ও সুনির্দিষ্ট বিবরণ</th>
                  <th className="p-3 text-center">ভাউচার / রেফারেন্স</th>
                  <th className="p-3 text-center">মাধ্যম</th>
                  <th className="p-3 text-right">টাকার পরিমাণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      কোনো আর্থিক লেনদেন রেকর্ড পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-bold text-slate-700">
                        {formatDateDDMMYYYY(tx.date)}
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            tx.type === 'income'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {tx.type === 'income' ? 'প্রাপ্তি / আয়' : 'পরিশোধ / ব্যয়'}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{tx.category}</div>
                        <div className="text-[11px] text-slate-500">{tx.description}</div>
                      </td>
                      <td className="p-3 text-center font-mono font-semibold text-slate-600">
                        {tx.referenceNo || '-'}
                      </td>
                      <td className="p-3 text-center">
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] uppercase font-bold text-slate-700">
                          {tx.paymentMethod}
                        </span>
                      </td>
                      <td
                        className={`p-3 text-right font-mono font-bold text-sm ${
                          tx.type === 'income' ? 'text-emerald-800' : 'text-rose-700'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}৳{tx.amount.toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Annual & Monthly Summary by Category */}
      {activeTab === 'annual_report' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 no-print">
          {/* Income Breakdown */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-sm text-emerald-950 flex items-center gap-2 mb-3 border-b pb-2">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
              <span>খাতভিত্তিক রাজস্ব আয়ের বিবরণী (২০২৬)</span>
            </h3>
            <div className="space-y-3">
              {incomeCategories.map((cat) => {
                const catTotal = financeTransactions
                  .filter((tx) => tx.type === 'income' && tx.category.includes(cat.split(' ')[0]))
                  .reduce((sum, tx) => sum + tx.amount, 0);

                const percent = totalRecordedIncome > 0 ? (catTotal / totalRecordedIncome) * 100 : 0;

                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">{cat}</span>
                      <span className="font-mono font-bold text-emerald-900">
                        ৳{catTotal.toLocaleString()} ({percent.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-emerald-600 h-1.5 rounded-full"
                        style={{ width: `${percent}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Expense Breakdown */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-sm text-rose-950 flex items-center gap-2 mb-3 border-b pb-2">
              <TrendingDown className="w-4 h-4 text-rose-700" />
              <span>খাতভিত্তিক প্রাতিষ্ঠানিক ব্যয়ের বিবরণী (২০২৬)</span>
            </h3>
            <div className="space-y-3">
              {expenseCategories.map((cat) => {
                const catTotal = financeTransactions
                  .filter((tx) => tx.type === 'expense' && tx.category.includes(cat.split(' ')[0]))
                  .reduce((sum, tx) => sum + tx.amount, 0);

                const percent = totalExpense > 0 ? (catTotal / totalExpense) * 100 : 0;

                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">{cat}</span>
                      <span className="font-mono font-bold text-rose-700">
                        ৳{catTotal.toLocaleString()} ({percent.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-rose-600 h-1.5 rounded-full"
                        style={{ width: `${percent}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add New Income/Expense Transaction */}
      {isAddTxModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 text-xs">
            <div className="flex justify-between items-center pb-3 border-b mb-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-emerald-800" />
                <span>নতুন আয় বা ব্যয় ভাউচার এন্ট্রি (Audit Compliant)</span>
              </h2>
              <button
                onClick={() => setIsAddTxModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTransaction} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">লেনদেনের প্রকার*</label>
                  <select
                    value={txType}
                    onChange={(e) => {
                      const newType = e.target.value as 'income' | 'expense';
                      setTxType(newType);
                      setCategory(newType === 'income' ? incomeCategories[0] : expenseCategories[0]);
                    }}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="income">রাজস্ব আয় / প্রাপ্তি (Income)</option>
                    <option value="expense">প্রাতিষ্ঠানিক ব্যয় / খরচ (Expense)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">তারিখ (Date)*</label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">হিসাব খাত (Category)*</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                >
                  {(txType === 'income' ? incomeCategories : expenseCategories).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">টাকার পরিমাণ (BDT)*</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold text-sm text-emerald-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">পরিশোধ মাধ্যম*</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="bank">ব্যাংক একাউন্ট (Bank)</option>
                    <option value="cash">নগদ ক্যাশ (Cash)</option>
                    <option value="bkash">বিকাশ (bKash 01324221733)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  ভাউচার / চেক / ট্রানজেকশন রেফারেন্স নং
                </label>
                <input
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="উদা: VOU-2026-880 বা BKA-99120"
                  className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">বিস্তারিত বিবরণ (Description)</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="লেনদেনের সুনির্দিষ্ট উদ্দেশ্য ও কারণ লিখুন..."
                  className="w-full p-2 border border-slate-300 rounded-lg"
                ></textarea>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddTxModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold"
                >
                  লেজারে যোগ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
