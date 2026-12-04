import React, { useState, useEffect, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import { SchoolHeader } from '../components/SchoolHeader';
import {
  formatDateLocalized,
  getMonthName,
  getTodayISODate,
  localizeDigits,
} from '../utils/dateUtils';
import { LanguageCode } from '../data/translations';
import {
  TrendingUp,
  TrendingDown,
  Scale,
  Plus,
  Printer,
  Calendar,
  Search,
  Filter,
  CheckCircle2,
  FileSpreadsheet,
  Wallet,
  Receipt,
  Banknote,
  Calculator,
  Lock,
  RotateCcw,
  AlertTriangle,
  X,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import {
  calculateDailySummary,
  calculateMonthlySummary,
  calculateVoucherSummary,
} from '../utils/financialCalculations';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface FinanceScreenProps {
  initialTab?: 'overview' | 'daily_monthly' | 'annual_report';
  onBack?: () => void;
}

const getIncomeCategories = (language: LanguageCode) => [
  { id: 'fees', match: 'টিউশন', label: language === 'bn' ? 'টিউশন ও ভর্তি ফি' : 'Tuition & Admission Fees' },
  { id: 'online_adm', match: 'অনলাইন', label: language === 'bn' ? 'অনলাইন ভর্তি আবেদন ফি' : 'Online Admission Fees' },
  { id: 'exam', match: 'পরীক্ষা', label: language === 'bn' ? 'পরীক্ষা ফি' : 'Examination Fees' },
  { id: 'grants', match: 'অনুদান', label: language === 'bn' ? 'সরকারি/এনজিও অনুদান' : 'Government / NGO Grants' },
  { id: 'donations', match: 'দান', label: language === 'bn' ? 'হিতৈষী দান ও ট্রাস্ট ফান্ড' : 'Donations & Trust Fund' },
  { id: 'misc', match: 'অন্যান্য', label: language === 'bn' ? 'অন্যান্য প্রাতিষ্ঠানিক প্রাপ্তি' : 'Other Institutional Receipts' },
];

const getExpenseCategories = (language: LanguageCode) => [
  { id: 'salary', match: 'বেতন', label: language === 'bn' ? 'শিক্ষক ও কর্মকর্তা বেতন' : 'Teacher & Staff Salaries' },
  { id: 'utilities', match: 'বিদ্যুৎ', label: language === 'bn' ? 'বিদ্যুৎ ও ইউটিলিটি বিল' : 'Electricity & Utilities' },
  { id: 'maintenance', match: 'ভবন', label: language === 'bn' ? 'ভবন সংস্কার ও রক্ষণাবেক্ষণ' : 'Building Maintenance' },
  { id: 'lab', match: 'ল্যাব', label: language === 'bn' ? 'ল্যাব ও কম্পিউটার উপকরণ' : 'Lab & IT Equipment' },
  { id: 'printing', match: 'প্রিন্টিং', label: language === 'bn' ? 'পরীক্ষার খাতা ও প্রিন্টিং' : 'Exam Paper & Printing' },
  { id: 'sports', match: 'ক্রীড়া', label: language === 'bn' ? 'ক্রীড়া ও সাংস্কৃতিক ব্যয়' : 'Sports & Cultural Expenses' },
  { id: 'misc', match: 'অন্যান্য', label: language === 'bn' ? 'অন্যান্য দাপ্তরিক ব্যয়' : 'Other Office Expenses' },
];

export const FinanceScreen: React.FC<FinanceScreenProps> = ({ initialTab, onBack }) => {
  const {
    financeTransactions,
    addFinanceTransaction,
    performFinancialReset,
    feeReceipts,
    salaryPayments,
    currentRole,
    schoolInfo,
    language,
    pickLang,
    formatNumLoc,
    formatMoneyLoc,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<'overview' | 'daily_monthly' | 'annual_report'>(
    initialTab || 'daily_monthly'
  );

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const incomeCategories = useMemo(() => getIncomeCategories(language), [language]);
  const expenseCategories = useMemo(() => getExpenseCategories(language), [language]);

  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddTxModalOpen, setIsAddTxModalOpen] = useState(false);
  const [isFinResetModalOpen, setIsFinResetModalOpen] = useState(false);
  const [finResetConfirmText, setFinResetConfirmText] = useState('');
  const [finResetReason, setFinResetReason] = useState('');
  const [finResetError, setFinResetError] = useState<string | null>(null);
  const [isFinResetting, setIsFinResetting] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [selectedDailyDate, setSelectedDailyDate] = useState<string>(() => {
    if (financeTransactions.length > 0) {
      return financeTransactions[0].date.split('T')[0];
    }
    return getTodayISODate();
  });
  const [selectedMonthYear, setSelectedMonthYear] = useState<string>(() => getTodayISODate().slice(0, 7));
  const [openingBalance, setOpeningBalance] = useState<number>(0);

  const [txType, setTxType] = useState<'income' | 'expense'>('income');
  const [category, setCategory] = useState<string>(incomeCategories[0].label);
  const [description, setDescription] = useState<string>('');
  const [amount, setAmount] = useState<number>(5000);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank' | 'bkash'>('bank');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const [txDate, setTxDate] = useState<string>(getTodayISODate());

  useEffect(() => {
    setCategory(txType === 'income' ? incomeCategories[0].label : expenseCategories[0].label);
  }, [language, txType, incomeCategories, expenseCategories]);

  const headteacherDisplayName = pickLang(
    schoolInfo.headteacherNameBangla || 'মোঃ সোহেল রানা',
    schoolInfo.headteacherNameEnglish || 'Md. Sohel Rana'
  );

  const pendingReceipts = feeReceipts.filter((r) => !r.isDeleted && !r.isReversed && r.paymentStatus === 'pending');
  const totalPendingRevenue = pendingReceipts.reduce((sum, r) => sum + r.amount, 0);

  const dailySummary = calculateDailySummary(financeTransactions, selectedDailyDate);
  const monthlySummary = calculateMonthlySummary(financeTransactions, selectedMonthYear, openingBalance);
  const voucherSummary = calculateVoucherSummary(salaryPayments);

  const totalRecordedIncome = financeTransactions
    .filter((tx) => tx.type === 'income' && tx.isVerified)
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalExpense = financeTransactions
    .filter((tx) => tx.type === 'expense' && tx.isVerified)
    .reduce((sum, tx) => sum + tx.amount, 0);

  const netBalance = totalRecordedIncome - totalExpense;

  const handleCreateTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0) {
      setModalError(pickLang('সঠিক টাকার অঙ্ক লিখুন।', 'Please enter a valid amount.'));
      return;
    }
    setModalError(null);

    addFinanceTransaction({
      type: txType,
      category,
      description:
        description.trim() ||
        pickLang(`${category} বাবদ লেনদেন`, `Transaction for ${category}`),
      amount: Number(amount),
      date: txDate,
      paymentMethod,
      referenceNo: referenceNo.trim() || undefined,
      referenceId: referenceNo.trim() || undefined,
      enteredBy: headteacherDisplayName,
      isVerified: true,
    });

    setIsAddTxModalOpen(false);
    setDescription('');
    setReferenceNo('');
    setSuccessToast(
      pickLang('আর্থিক লেনদেন সফলভাবে লেজারে যুক্ত হয়েছে।', 'Financial transaction added to ledger successfully.')
    );
    setTimeout(() => setSuccessToast(null), 4000);
  };

  const filteredTransactions = financeTransactions.filter((tx) => {
    const matchesFilter = filterType === 'all' || tx.type === filterType;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      tx.category.toLowerCase().includes(q) ||
      tx.description.toLowerCase().includes(q) ||
      (tx.referenceNo && tx.referenceNo.toLowerCase().includes(q));
    return matchesFilter && matchesSearch;
  });

  const getMethodLabel = (method: string) => {
    if (method === 'bank') return pickLang('ব্যাংক', 'Bank');
    if (method === 'cash') return pickLang('নগদ', 'Cash');
    if (method === 'bkash') return pickLang('বিকাশ', 'bKash');
    return method.toUpperCase();
  };

  const monthOptions = [
    { value: '2026-12', monthIdx: 11, year: '2026' },
    { value: '2026-11', monthIdx: 10, year: '2026' },
    { value: '2026-10', monthIdx: 9, year: '2026' },
    { value: '2026-09', monthIdx: 8, year: '2026' },
    { value: '2026-08', monthIdx: 7, year: '2026' },
    { value: '2026-07', monthIdx: 6, year: '2026' },
    { value: '2026-06', monthIdx: 5, year: '2026' },
    { value: '2026-05', monthIdx: 4, year: '2026' },
    { value: '2026-04', monthIdx: 3, year: '2026' },
    { value: '2026-03', monthIdx: 2, year: '2026' },
    { value: '2026-02', monthIdx: 1, year: '2026' },
    { value: '2026-01', monthIdx: 0, year: '2026' },
  ];

  if (currentRole !== 'headteacher') {
    return null;
  }

  return (
    <div className="space-y-5">
      {/* Printable Financial Statement */}
      <div className="hidden print:block font-['Hind_Siliguri',sans-serif] p-6 text-slate-900 bg-white">
        <SchoolHeader
          variant="document"
          logoSize={52}
          title={pickLang('প্রাতিষ্ঠানিক আর্থিক বিবরণী ও অডিট ব্যালেন্স শিট', 'Institutional Financial Audit Statement')}
          subtitle={`${pickLang('মুদ্রণের তারিখ:', 'Print Date:')} ${formatDateLocalized(new Date(), language)} • ${pickLang('মুদ্রা: বাংলাদেশী টাকা (৳)', 'Currency: BDT (৳)')}`}
        />

        <div className="grid grid-cols-3 gap-4 mb-6 border p-3 rounded-lg bg-slate-50 text-xs">
          <div>
            <span className="font-semibold text-slate-600">
              {pickLang('মোট অনুমোদিত রাজস্ব আয়:', 'Total Verified Income:')}
            </span>
            <div className="text-base font-bold font-mono text-emerald-900">
              {formatMoneyLoc(totalRecordedIncome)}
            </div>
          </div>
          <div>
            <span className="font-semibold text-slate-600">
              {pickLang('মোট প্রাতিষ্ঠানিক ব্যয়:', 'Total Expenses:')}
            </span>
            <div className="text-base font-bold font-mono text-rose-700">
              {formatMoneyLoc(totalExpense)}
            </div>
          </div>
          <div>
            <span className="font-semibold text-slate-600">
              {pickLang('নীট সঞ্চয় / স্থিতি:', 'Net Balance:')}
            </span>
            <div className="text-base font-bold font-mono text-blue-900">
              {formatMoneyLoc(netBalance)}
            </div>
          </div>
        </div>

        <table className="w-full text-xs border-collapse border border-slate-400">
          <thead>
            <tr className="bg-slate-100 text-slate-800 font-bold">
              <th className="border border-slate-400 p-2 text-left">{pickLang('তারিখ', 'Date')}</th>
              <th className="border border-slate-400 p-2 text-center">{pickLang('প্রকার', 'Type')}</th>
              <th className="border border-slate-400 p-2 text-left">{pickLang('খাত / বিবরণ', 'Category / Description')}</th>
              <th className="border border-slate-400 p-2 text-center">{pickLang('রেফারেন্স / ভাউচার', 'Reference / Voucher')}</th>
              <th className="border border-slate-400 p-2 text-center">{pickLang('মাধ্যম', 'Method')}</th>
              <th className="border border-slate-400 p-2 text-right">{pickLang('পরিমাণ (৳)', 'Amount (৳)')}</th>
            </tr>
          </thead>
          <tbody>
            {filteredTransactions.map((tx) => (
              <tr key={tx.id} className="text-slate-800">
                <td className="border border-slate-400 p-2 font-mono">{formatDateLocalized(tx.date, language)}</td>
                <td className="border border-slate-400 p-2 text-center font-bold">
                  {tx.type === 'income' ? (
                    <span className="text-emerald-800">{pickLang('আয়', 'Income')}</span>
                  ) : (
                    <span className="text-rose-700">{pickLang('ব্যয়', 'Expense')}</span>
                  )}
                </td>
                <td className="border border-slate-400 p-2">
                  <div className="font-bold">{tx.category}</div>
                  <div className="text-[10px] text-slate-600">{tx.description}</div>
                </td>
                <td className="border border-slate-400 p-2 text-center font-mono">{tx.referenceNo || '—'}</td>
                <td className="border border-slate-400 p-2 text-center uppercase font-mono">
                  {getMethodLabel(tx.paymentMethod)}
                </td>
                <td className="border border-slate-400 p-2 text-right font-mono font-bold">
                  {formatMoneyLoc(tx.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-10 flex justify-between items-end pt-8 text-xs text-slate-700">
          <div className="text-center">
            <div className="border-t border-slate-600 w-40 pt-1 font-semibold">
              {pickLang('হিসাবরক্ষক', 'Accountant')}
            </div>
          </div>
          <div className="text-center">
            <div className="font-serif font-bold text-slate-900">{headteacherDisplayName}</div>
            <div className="border-t border-slate-600 w-48 pt-1 font-semibold">
              {pickLang('প্রধান শিক্ষক', 'Headteacher')}
            </div>
          </div>
        </div>
      </div>

      {/* Screen Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <SubPageBackButton onBack={onBack} />
          <div>
            <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Wallet className="w-5 h-5 text-emerald-800" />
              <span>{pickLang('স্কুল ফান্ড ও আয়-ব্যয় হিসাব', 'School Finance & Accounts')}</span>
            </h1>
            <p className="text-xs text-slate-500">
              {pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish)} •{' '}
              {pickLang('অডিট ও আর্থিক স্বচ্ছতা ব্যবস্থাপনা', 'Audit & Financial Transparency')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 border border-slate-300 shadow-xs"
          >
            <Printer className="w-4 h-4 text-emerald-800" />
            <span>{pickLang('অডিট স্টেটমেন্ট প্রিন্ট', 'Print Audit Statement')}</span>
          </button>

          {(currentRole === 'headteacher' || currentRole === 'admin') && (
            <button
              onClick={() => {
                setModalError(null);
                setIsAddTxModalOpen(true);
              }}
              className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>{pickLang('নতুন আয়/ব্যয় ভাউচার যোগ', 'Add Income / Expense')}</span>
            </button>
          )}

          {currentRole === 'headteacher' && (
            <button
              type="button"
              onClick={() => {
                setFinResetConfirmText('');
                setFinResetReason('');
                setFinResetError(null);
                setIsFinResetModalOpen(true);
              }}
              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{pickLang('আর্থিক হিসাব রিসেট (00)', 'Financial Reset (00)')}</span>
            </button>
          )}
        </div>
      </div>

      {successToast && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs flex items-center gap-2 shadow-xs no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Financial Health KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 no-print">
        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm bg-gradient-to-br from-emerald-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900">
              {pickLang('অনুমোদিত রাজস্ব আয়', 'Verified Revenue')}
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-black text-emerald-900 font-mono mt-1">
            {formatMoneyLoc(totalRecordedIncome)}
          </div>
          <div className="text-[11px] text-emerald-700 mt-1">
            {pickLang('যাচাইকৃত ফি ও অনুদান থেকে প্রাপ্ত', 'From verified fees & grants')}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-sm bg-gradient-to-br from-rose-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-900">
              {pickLang('মোট প্রাতিষ্ঠানিক ব্যয়', 'Total Expenses')}
            </span>
            <TrendingDown className="w-4 h-4 text-rose-700" />
          </div>
          <div className="text-2xl font-black text-rose-700 font-mono mt-1">
            {formatMoneyLoc(totalExpense)}
          </div>
          <div className="text-[11px] text-rose-600 mt-1">
            {pickLang('শিক্ষক বেতন ও পরিচালনা বাবদ', 'Salaries & institutional operations')}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm bg-gradient-to-br from-blue-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-900">
              {pickLang('তহবিল নীট স্থিতি', 'Net Fund Balance')}
            </span>
            <Scale className="w-4 h-4 text-blue-700" />
          </div>
          <div className={`text-2xl font-black font-mono mt-1 ${netBalance >= 0 ? 'text-blue-900' : 'text-rose-600'}`}>
            {formatMoneyLoc(netBalance)}
          </div>
          <div className="text-[11px] text-blue-700 mt-1">
            {pickLang('বর্তমান ব্যাংকিং ও ক্যাশ ব্যালেন্স', 'Current bank & cash balance')}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-300 shadow-sm bg-gradient-to-br from-amber-50/90 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-950">
              {pickLang('অপেক্ষমান যাচাইকৃত ফি', 'Pending Verification Fees')}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 text-[10px] font-extrabold">
              {pickLang('অপেক্ষমান', 'Pending')}
            </span>
          </div>
          <div className="text-2xl font-black text-amber-900 font-mono mt-1">
            {formatMoneyLoc(totalPendingRevenue)}
          </div>
          <div className="text-[11px] text-amber-800 font-medium mt-1">
            {pickLang('যাচাইয়ের পূর্বে আয়ে হিসাবভুক্ত হয় না', 'Excluded from income until verified')}
          </div>
        </div>
      </div>

      {/* Single-Box Vertical Menu */}
      <div className="no-print">
        <VerticalMenuBox
          title={pickLang('হিসাব ও অর্থ ব্যবস্থাপনা মেনু', 'Finance & Accounts Menu')}
          activeId={activeTab}
          items={[
            {
              id: 'daily_monthly',
              label: pickLang('দৈনিক ও মাসিক ব্যালেন্স শিট', 'Daily & Monthly Balance Sheet'),
              subtitle: pickLang('দৈনিক ও মাসিক আয়, ব্যয় এবং নিট তহবিল হিসাব', 'Daily & monthly income, expense and net balance'),
              icon: Calculator,
              onClick: () => setActiveTab('daily_monthly'),
            },
            {
              id: 'overview',
              label: pickLang('লেনদেন রেজিস্টার ও লেজার', 'Transactions Ledger'),
              subtitle: pickLang('সকল যাচাইকৃত আয়-ব্যয় ভাউচার ও লেনদেন', 'All verified income-expense vouchers and ledger'),
              icon: Receipt,
              onClick: () => setActiveTab('overview'),
            },
            {
              id: 'annual_report',
              label: pickLang('খাতভিত্তিক বাজেট অডিট', 'Category Budget Audit'),
              subtitle: pickLang('খাত অনুযায়ী বাৎসরিক বাজেট ও অডিট বিবরণী', 'Annual category budget and audit breakdown'),
              icon: FileSpreadsheet,
              onClick: () => setActiveTab('annual_report'),
            },
          ]}
        />
      </div>

      {/* TAB: Daily & Monthly Balance Sheet */}
      {activeTab === 'daily_monthly' && (
        <div className="space-y-6 no-print font-['Hind_Siliguri',sans-serif]">
          {/* SECTION 1: Daily Income & Expense */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-emerald-800" />
                  <span>{pickLang('দৈনিক আয়-ব্যয় হিসাব', 'Daily Income & Expense')}</span>
                </h2>
                <p className="text-xs text-slate-500">
                  {pickLang(
                    'নির্দিষ্ট তারিখের সকল অনুমোদিত আয়, প্রাতিষ্ঠানিক ব্যয় ও দিনের নীট স্থিতি',
                    'Verified income, institutional expenses, and daily net balance for selected date'
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-700">
                  {pickLang('তারিখ নির্বাচন:', 'Select Date:')}
                </label>
                <input
                  type="date"
                  value={selectedDailyDate}
                  onChange={(e) => setSelectedDailyDate(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-gradient-to-br from-emerald-50 to-white p-4 rounded-xl border border-emerald-300 shadow-xs">
                <span className="text-xs font-bold text-emerald-900">
                  {pickLang('দৈনিক মোট আয়', 'Daily Income')}
                </span>
                <div className="text-2xl font-black text-emerald-900 font-mono mt-1">
                  {formatMoneyLoc(dailySummary.dailyIncome)}
                </div>
                <div className="text-[11px] text-emerald-700 mt-1">
                  {pickLang('তারিখ:', 'Date:')}{' '}
                  <span className="font-mono font-semibold">{formatDateLocalized(selectedDailyDate, language)}</span> (
                  {formatNumLoc(dailySummary.incomeCount)} {pickLang('টি আয়', 'entries')})
                </div>
              </div>

              <div className="bg-gradient-to-br from-rose-50 to-white p-4 rounded-xl border border-rose-300 shadow-xs">
                <span className="text-xs font-bold text-rose-900">
                  {pickLang('দৈনিক মোট ব্যয়', 'Daily Expense')}
                </span>
                <div className="text-2xl font-black text-rose-700 font-mono mt-1">
                  {formatMoneyLoc(dailySummary.dailyExpense)}
                </div>
                <div className="text-[11px] text-rose-600 mt-1">
                  {pickLang('অনুমোদিত প্রাতিষ্ঠানিক ব্যয়', 'Verified expenses')} ({formatNumLoc(dailySummary.expenseCount)}{' '}
                  {pickLang('টি ভাউচার', 'vouchers')})
                </div>
              </div>

              <div className="bg-gradient-to-br from-blue-50 to-white p-4 rounded-xl border border-blue-300 shadow-xs">
                <span className="text-xs font-bold text-blue-900">
                  {pickLang('দৈনিক নীট স্থিতি', 'Daily Net Balance')}
                </span>
                <div
                  className={`text-2xl font-black font-mono mt-1 ${
                    dailySummary.dailyNetBalance >= 0 ? 'text-blue-900' : 'text-rose-600'
                  }`}
                >
                  {formatMoneyLoc(dailySummary.dailyNetBalance)}
                </div>
                <div className="text-[11px] text-blue-700 mt-1 font-semibold">
                  {dailySummary.dailyNetBalance >= 0
                    ? pickLang('✓ উদ্বৃত্ত', '✓ Surplus')
                    : pickLang('⚠ ঘাটতি', '⚠ Deficit')}
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-0.5">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-emerald-800" />
                <span>
                  {pickLang(
                    'দৈনিক হিসাব সূত্র: দৈনিক মোট আয় - দৈনিক মোট ব্যয় = দৈনিক নীট স্থিতি',
                    'Daily Formula: Daily Total Income - Daily Total Expense = Daily Net Balance'
                  )}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 font-mono">
                {pickLang('হিসাব:', 'Calculation:')} {formatMoneyLoc(dailySummary.dailyIncome)} -{' '}
                {formatMoneyLoc(dailySummary.dailyExpense)} ={' '}
                <b>{formatMoneyLoc(dailySummary.dailyNetBalance)}</b>
              </div>
            </div>
          </div>

          {/* SECTION 2: Monthly Financial Summary */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-indigo-700" />
                  <span>{pickLang('মাসিক হিসাব ও সমাপনী স্থিতি', 'Monthly Financial Summary')}</span>
                </h2>
                <p className="text-xs text-slate-500">
                  {pickLang(
                    'মাস নির্বাচন সাপেক্ষে মোট আয়, মোট ব্যয়, মাসিক নীট ব্যালেন্স ও সমাপনী স্থিতি',
                    'Monthly total income, expense, net balance, opening and closing balances'
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    {pickLang('মাস নির্বাচন:', 'Select Month:')}
                  </label>
                  <select
                    value={selectedMonthYear}
                    onChange={(e) => setSelectedMonthYear(e.target.value)}
                    className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:ring-2 focus:ring-indigo-600"
                  >
                    {monthOptions.map((m) => (
                      <option key={m.value} value={m.value}>
                        {getMonthName(m.monthIdx, language)} {localizeDigits(m.year, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    {pickLang('প্রারম্ভিক স্থিতি (৳):', 'Opening Balance (৳):')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(Number(e.target.value))}
                    className="w-24 px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 text-right focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <span className="text-[11px] font-bold text-slate-600">
                  {pickLang('১. প্রারম্ভিক স্থিতি', '1. Opening Balance')}
                </span>
                <div className="text-xl font-black text-slate-900 font-mono mt-1">
                  {formatMoneyLoc(openingBalance)}
                </div>
              </div>

              <div className="bg-emerald-50/80 p-3.5 rounded-xl border border-emerald-300">
                <span className="text-[11px] font-bold text-emerald-950">
                  {pickLang('২. মাসিক মোট আয়', '2. Monthly Income')}
                </span>
                <div className="text-xl font-black text-emerald-900 font-mono mt-1">
                  {formatMoneyLoc(monthlySummary.monthlyIncome)}
                </div>
              </div>

              <div className="bg-rose-50/80 p-3.5 rounded-xl border border-rose-300">
                <span className="text-[11px] font-bold text-rose-950">
                  {pickLang('৩. মাসিক মোট ব্যয়', '3. Monthly Expense')}
                </span>
                <div className="text-xl font-black text-rose-700 font-mono mt-1">
                  {formatMoneyLoc(monthlySummary.monthlyExpense)}
                </div>
              </div>

              <div className="bg-indigo-50/80 p-3.5 rounded-xl border border-indigo-300">
                <span className="text-[11px] font-bold text-indigo-950">
                  {pickLang('৪. মাসিক নীট ব্যালেন্স', '4. Monthly Net Balance')}
                </span>
                <div className="text-xl font-black text-indigo-900 font-mono mt-1">
                  {formatMoneyLoc(monthlySummary.monthlyNetBalance)}
                </div>
              </div>

              <div className="bg-blue-100/70 p-3.5 rounded-xl border-2 border-blue-400 col-span-2 sm:col-span-1">
                <span className="text-[11px] font-black text-blue-950">
                  {pickLang('৫. সমাপনী স্থিতি', '5. Closing Balance')}
                </span>
                <div className="text-xl font-black text-blue-950 font-mono mt-1">
                  {formatMoneyLoc(monthlySummary.closingBalance)}
                </div>
              </div>
            </div>

            <div className="p-4 bg-indigo-50/50 border border-indigo-200 rounded-xl space-y-2 text-xs">
              <div className="font-bold text-indigo-950">
                {pickLang('মাসিক হিসাব ও সমাপনী স্থিতি সূত্রসমূহ:', 'Monthly Balance Calculation Formulas:')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono text-slate-700">
                <div className="p-2 bg-white rounded border border-indigo-100">
                  <span className="font-semibold text-slate-500 block">
                    {pickLang('মাসিক নীট ব্যালেন্স:', 'Monthly Net Balance:')}
                  </span>
                  {pickLang('আয়', 'Income')} ({formatMoneyLoc(monthlySummary.monthlyIncome)}) -{' '}
                  {pickLang('ব্যয়', 'Expense')} ({formatMoneyLoc(monthlySummary.monthlyExpense)}) ={' '}
                  <b>{formatMoneyLoc(monthlySummary.monthlyNetBalance)}</b>
                </div>
                <div className="p-2 bg-white rounded border border-indigo-100">
                  <span className="font-semibold text-slate-500 block">
                    {pickLang('সমাপনী স্থিতি:', 'Closing Balance:')}
                  </span>
                  {pickLang('প্রারম্ভিক', 'Opening')} ({formatMoneyLoc(openingBalance)}) +{' '}
                  {pickLang('আয়', 'Income')} ({formatMoneyLoc(monthlySummary.monthlyIncome)}) -{' '}
                  {pickLang('ব্যয়', 'Expense')} ({formatMoneyLoc(monthlySummary.monthlyExpense)}) ={' '}
                  <b>{formatMoneyLoc(monthlySummary.closingBalance)}</b>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 3: Voucher Management & Unique Tracking */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
            <div className="border-b pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Banknote className="w-5 h-5 text-emerald-800" />
                <span>{pickLang('ভাউচার ব্যবস্থাপনা ও সমন্বয়', 'Voucher Management & Reconciliation')}</span>
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang(
                  'কোনো ভাউচার ডুপ্লিকেট না করে স্বতন্ত্র আইডি অনুসারে মোট ভাউচার সংখ্যা ও টাকার অঙ্ক যাচাই',
                  'Unique voucher count and aggregate disbursement verified without duplication'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="text-xs font-bold text-slate-600">
                  {pickLang('স্বতন্ত্র ভাউচার সংখ্যা', 'Unique Voucher Count')}
                </span>
                <div className="text-2xl font-black text-emerald-900 font-mono mt-1">
                  {formatNumLoc(voucherSummary.voucherCount)}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {pickLang('ভাউচার আইডি:', 'Voucher IDs:')} {voucherSummary.uniqueVoucherIds.join(', ') || '—'}
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="text-xs font-bold text-slate-600">
                  {pickLang('মোট ভাউচার অর্থ', 'Total Voucher Amount')}
                </span>
                <div className="text-2xl font-black text-slate-900 font-mono mt-1">
                  {formatMoneyLoc(voucherSummary.totalVoucherAmount)}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {pickLang('সকল স্বতন্ত্র বেতন ভাউচারের সমন্বিত যোগফল', 'Total sum across all unique salary vouchers')}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: Transactions Ledger */}
      {activeTab === 'overview' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden no-print">
          <div className="p-3 bg-slate-50 border-b flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap flex-1">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder={pickLang('খাত, বিবরণ বা ভাউচার নম্বর...', 'Search category, description, or ref...')}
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
                  <option value="all">{pickLang('সকল লেনদেন', 'All Transactions')}</option>
                  <option value="income">{pickLang('শুধু আয়', 'Income Only')}</option>
                  <option value="expense">{pickLang('শুধু ব্যয়', 'Expense Only')}</option>
                </select>
              </div>
            </div>

            <span className="text-xs text-slate-500 font-medium">
              {pickLang('মোট রেকর্ড:', 'Total records:')} <b>{formatNumLoc(filteredTransactions.length)}</b>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                <tr>
                  <th className="p-3 w-28">{pickLang('তারিখ', 'Date')}</th>
                  <th className="p-3 w-24 text-center">{pickLang('প্রকার', 'Type')}</th>
                  <th className="p-3">{pickLang('খাত ও সুনির্দিষ্ট বিবরণ', 'Category & Description')}</th>
                  <th className="p-3 text-center">{pickLang('ভাউচার / রেফারেন্স', 'Voucher / Ref')}</th>
                  <th className="p-3 text-center">{pickLang('মাধ্যম', 'Method')}</th>
                  <th className="p-3 text-right">{pickLang('টাকার পরিমাণ', 'Amount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      {pickLang('কোনো আর্থিক লেনদেন রেকর্ড পাওয়া যায়নি।', 'No financial transaction records found.')}
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-bold text-slate-700">
                        {formatDateLocalized(tx.date, language)}
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            tx.type === 'income' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {tx.type === 'income' ? pickLang('আয়', 'Income') : pickLang('ব্যয়', 'Expense')}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{tx.category}</div>
                        <div className="text-[11px] text-slate-500">{tx.description}</div>
                      </td>
                      <td className="p-3 text-center font-mono font-semibold text-slate-600">
                        {tx.referenceNo || '—'}
                      </td>
                      <td className="p-3 text-center">
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] uppercase font-bold text-slate-700">
                          {getMethodLabel(tx.paymentMethod)}
                        </span>
                      </td>
                      <td
                        className={`p-3 text-right font-mono font-bold text-sm ${
                          tx.type === 'income' ? 'text-emerald-800' : 'text-rose-700'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoneyLoc(tx.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: Category Budget Audit */}
      {activeTab === 'annual_report' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 no-print">
          {/* Income Breakdown */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-sm text-emerald-950 flex items-center gap-2 mb-3 border-b pb-2">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
              <span>{pickLang('খাতভিত্তিক রাজস্ব আয়ের বিবরণী', 'Income Breakdown by Category')}</span>
            </h3>
            <div className="space-y-3">
              {incomeCategories.map((cat) => {
                const catTotal = financeTransactions
                  .filter((tx) => tx.type === 'income' && (tx.category.includes(cat.match) || tx.category === cat.label))
                  .reduce((sum, tx) => sum + tx.amount, 0);

                const percent = totalRecordedIncome > 0 ? (catTotal / totalRecordedIncome) * 100 : 0;

                return (
                  <div key={cat.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">{cat.label}</span>
                      <span className="font-mono font-bold text-emerald-900">
                        {formatMoneyLoc(catTotal)} ({formatNumLoc(percent, 1)}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-emerald-600 h-1.5 rounded-full" style={{ width: `${percent}%` }} />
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
              <span>{pickLang('খাতভিত্তিক প্রাতিষ্ঠানিক ব্যয়ের বিবরণী', 'Expense Breakdown by Category')}</span>
            </h3>
            <div className="space-y-3">
              {expenseCategories.map((cat) => {
                const catTotal = financeTransactions
                  .filter((tx) => tx.type === 'expense' && (tx.category.includes(cat.match) || tx.category === cat.label))
                  .reduce((sum, tx) => sum + tx.amount, 0);

                const percent = totalExpense > 0 ? (catTotal / totalExpense) * 100 : 0;

                return (
                  <div key={cat.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">{cat.label}</span>
                      <span className="font-mono font-bold text-rose-700">
                        {formatMoneyLoc(catTotal)} ({formatNumLoc(percent, 1)}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-rose-600 h-1.5 rounded-full" style={{ width: `${percent}%` }} />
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
                <span>{pickLang('নতুন আয় বা ব্যয় ভাউচার এন্ট্রি', 'New Income / Expense Voucher')}</span>
              </h2>
              <button onClick={() => setIsAddTxModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="mb-3 p-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg font-semibold">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateTransaction} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('লেনদেনের প্রকার *', 'Transaction Type *')}
                  </label>
                  <select
                    value={txType}
                    onChange={(e) => {
                      const newType = e.target.value as 'income' | 'expense';
                      setTxType(newType);
                      setCategory(newType === 'income' ? incomeCategories[0].label : expenseCategories[0].label);
                    }}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="income">{pickLang('রাজস্ব আয় / প্রাপ্তি', 'Revenue / Income')}</option>
                    <option value="expense">{pickLang('প্রাতিষ্ঠানিক ব্যয় / খরচ', 'Institutional Expense')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('তারিখ *', 'Date *')}
                  </label>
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
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('হিসাব খাত *', 'Account Category *')}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                >
                  {(txType === 'income' ? incomeCategories : expenseCategories).map((c) => (
                    <option key={c.id} value={c.label}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('টাকার পরিমাণ (৳) *', 'Amount (৳) *')}
                  </label>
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
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('পরিশোধ মাধ্যম *', 'Payment Method *')}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="bank">{pickLang('ব্যাংক অ্যাকাউন্ট', 'Bank Account')}</option>
                    <option value="cash">{pickLang('নগদ ক্যাশ', 'Cash')}</option>
                    <option value="bkash">{pickLang('বিকাশ', 'bKash')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('ভাউচার / চেক / রেফারেন্স নং', 'Voucher / Check / Reference No')}
                </label>
                <input
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="VOU-2026-880"
                  className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('বিস্তারিত বিবরণ', 'Detailed Description')}
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={pickLang('লেনদেনের সুনির্দিষ্ট উদ্দেশ্য ও কারণ লিখুন...', 'Describe the purpose of transaction...')}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddTxModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold"
                >
                  {pickLang('লেজারে যোগ করুন', 'Add to Ledger')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isFinResetModalOpen && currentRole === 'headteacher' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-rose-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-rose-700 text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-300" />
                {pickLang('সম্পূর্ণ আর্থিক রিসেট ও নতুন শুরু (00)', 'Complete Financial Reset & Fresh Start (00)')}
              </h3>
              <button
                type="button"
                onClick={() => setIsFinResetModalOpen(false)}
                className="text-rose-100 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setFinResetError(null);
                setIsFinResetting(true);
                const result = await performFinancialReset(finResetConfirmText, finResetReason);
                setIsFinResetting(false);
                if (!result.success) {
                  setFinResetError(result.message);
                  return;
                }
                setOpeningBalance(0);
                setIsFinResetModalOpen(false);
                setSuccessToast(result.message);
                setTimeout(() => setSuccessToast(null), 6000);
              }}
              className="p-5 space-y-4 text-xs"
            >
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 space-y-1">
                <p className="font-bold">
                  {pickLang('নিরাপদ ব্যাকআপ ও সুরক্ষা নীতি:', 'Safe Pre-Reset Backup Guarantee:')}
                </p>
                <p>
                  {pickLang(
                    'রিসেট করার পূর্বেই বর্তমান ডেটাবেসের সম্পূর্ণ ব্যাকআপ স্বয়ংক্রিয়ভাবে সংরক্ষণ করা হবে। সকল ফি রসিদ, আয়-ব্যয়, বকেয়া ও বেতন শূন্য (00) হবে; তবে শিক্ষার্থী, শিক্ষক, হাজিরা, ফলাফল, রুটিন ও লগইন তথ্য সম্পূর্ণ অক্ষত থাকবে।',
                    'A complete backup snapshot will be saved automatically before resetting. All fees, dues, income, expenses, receipts, and salary history will become 00 while preserving all students, teachers, attendance, results, routines, and login accounts.'
                  )}
                </p>
              </div>

              {finResetError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg font-semibold">
                  {finResetError}
                </div>
              )}

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('রিসেটের কারণ (ঐচ্ছিক)', 'Reason (Optional)')}
                </label>
                <input
                  type="text"
                  value={finResetReason}
                  onChange={(e) => setFinResetReason(e.target.value)}
                  placeholder={pickLang('যেমন: নতুন শিক্ষাবর্ষের আর্থিক হিসাব শুরু', 'e.g., Fresh financial start')}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('নিশ্চিত করতে লিখুন:', 'Type to confirm:')}{' '}
                  <span className="font-mono text-rose-700 font-bold">RESET</span>
                </label>
                <input
                  type="text"
                  required
                  value={finResetConfirmText}
                  onChange={(e) => setFinResetConfirmText(e.target.value)}
                  placeholder="RESET"
                  className="w-full p-2.5 border border-rose-300 rounded-lg font-mono tracking-widest"
                />
              </div>

              <div className="pt-2 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFinResetModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isFinResetting || finResetConfirmText.trim().toUpperCase() !== 'RESET'}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-bold disabled:opacity-50"
                >
                  {isFinResetting
                    ? pickLang('রিসেট হচ্ছে...', 'Resetting...')
                    : pickLang('ব্যাকআপ রেখে রিসেট (00) করুন', 'Backup & Reset to 00')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
