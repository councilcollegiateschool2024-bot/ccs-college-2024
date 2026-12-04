import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import { FeeCollectionScreen } from './FeeCollectionScreen';
import { PayrollScreen } from './PayrollScreen';
import { FinanceScreen } from './FinanceScreen';
import { SalaryAdvance } from '../types';
import { calculateFeeDue } from '../utils/financialCalculations';
import {
  formatDateDDMMYYYY,
  formatDateLocalized,
  getTodayDDMMYYYY,
  getTodayISODate,
  localizeDigits,
} from '../utils/dateUtils';
import { getClassNameLocalized, getDesignationLocalized } from '../data/translations';
import {
  Receipt,
  Banknote,
  Wallet,
  PhoneCall,
  DollarSign,
  TrendingUp,
  Plus,
  CheckCircle2,
  Printer,
  Lock,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface FeeSalaryManagementScreenProps {
  initialTab?: 'collection' | 'due_report' | 'collection_reports' | 'payroll' | 'salary_advances' | 'cashbook';
  onBack?: () => void;
}

export const FeeSalaryManagementScreen: React.FC<FeeSalaryManagementScreenProps> = ({
  initialTab,
  onBack,
}) => {
  const {
    students,
    classes,
    feeReceipts,
    teachers,
    schoolInfo,
    currentRole,
    language,
    pickLang,
    formatNumLoc,
    formatMoneyLoc,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<
    'collection' | 'due_report' | 'collection_reports' | 'payroll' | 'salary_advances' | 'cashbook'
  >(initialTab || 'collection');

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const [selectedDueClass, setSelectedDueClass] = useState<string>('all');
  const [dueSearch, setDueSearch] = useState('');
  const [advanceToast, setAdvanceToast] = useState<string | null>(null);

  const headteacherDisplayName = pickLang(
    schoolInfo.headteacherNameBangla || 'মোঃ সোহেল রানা',
    schoolInfo.headteacherNameEnglish || 'Md. Sohel Rana'
  );

  // Salary Advances State (starts clean empty; no hardcoded mock advances)
  const [advances, setAdvances] = useState<SalaryAdvance[]>([]);

  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advTeacherId, setAdvTeacherId] = useState(teachers[0]?.id || 't-2');
  const [advAmount, setAdvAmount] = useState<number>(3000);
  const [advMonthlyDeduction, setAdvMonthlyDeduction] = useState<number>(1000);
  const [advReason, setAdvReason] = useState('');

  const isHeadteacher = currentRole === 'headteacher';
  const isAdminReadOnly = currentRole === 'admin';

  useEffect(() => {
    if (isAdminReadOnly && !['collection', 'due_report', 'collection_reports'].includes(activeTab)) {
      setActiveTab('collection');
    }
  }, [isAdminReadOnly, activeTab]);

  // Strict RBAC Gate: Only Head Teacher and Admin (read-only) access this workspace
  if (!isHeadteacher && !isAdminReadOnly) {
    return null;
  }

  // Verified Collection Totals
  const validReceipts = feeReceipts.filter((r) => !r.isDeleted && !r.isReversed && r.paymentStatus !== 'pending');
  const todayISO = getTodayISODate();
  const todayDDMM = getTodayDDMMYYYY();
  const todayReceipts = validReceipts.filter(
    (r) => r.paymentDateRaw === todayISO || formatDateDDMMYYYY(r.date) === todayDDMM
  );
  const todayCollected = todayReceipts.reduce((sum, r) => sum + r.amount, 0);
  const totalSessionCollected = validReceipts.reduce((sum, r) => sum + r.amount, 0);

  // Class-wise Due Calculation (starts at 00 when no receipts or previousDue exist)
  const dueStudents = students
    .map((std) => {
      const studentReceipts = feeReceipts.filter(
        (r) => r.studentId === std.id && !r.isDeleted && !r.isReversed
      );
      const totalPaid = studentReceipts.reduce((s, r) => s + (Number(r.amount) || 0), 0);
      const tuitionFee = Number(std.tuitionFee) || 0;
      const dueAmount =
        studentReceipts.length > 0
          ? Math.max(0, Number(studentReceipts[0].remainingDue) || 0)
          : Math.max(0, Number((std as any).previousDue) || 0);
      return {
        student: std,
        className: getClassNameLocalized(std.classId, language),
        tuitionFee,
        totalPaid,
        dueAmount,
      };
    })
    .filter((item) => item.dueAmount > 0);

  const filteredDueStudents = dueStudents.filter((item) => {
    const matchesClass = selectedDueClass === 'all' || item.student.classId === selectedDueClass;
    const q = dueSearch.toLowerCase();
    const matchesSearch =
      item.student.nameBangla.toLowerCase().includes(q) ||
      item.student.nameEnglish.toLowerCase().includes(q) ||
      item.student.rollNo.toString().includes(dueSearch) ||
      item.student.guardianName.toLowerCase().includes(q) ||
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
      teacherName: pickLang(teacher.nameBangla || teacher.nameEnglish, teacher.nameEnglish || teacher.nameBangla),
      amount: advAmount,
      advanceDate: getTodayISODate(),
      reason: advReason.trim() || pickLang('ব্যক্তিগত আবেদন', 'Personal request'),
      monthlyDeductionAmount: advMonthlyDeduction,
      repaidAmount: 0,
      status: 'active',
      approvedBy: headteacherDisplayName,
      approvedAt: formatDateLocalized(new Date(), language),
    };

    setAdvances((prev) => [newAdv, ...prev]);
    setShowAdvanceModal(false);
    setAdvReason('');
    setAdvanceToast(
      pickLang(
        'শিক্ষক বেতন অগ্রিম সফলভাবে অনুমোদিত ও রেকর্ড করা হয়েছে।',
        'Teacher salary advance approved and recorded successfully.'
      )
    );
    setTimeout(() => setAdvanceToast(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-amber-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <SubPageBackButton onBack={onBack} tone="dark" />
          <div className="p-3 bg-amber-600/30 border border-amber-500/40 rounded-xl text-amber-300">
            <Receipt className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                {pickLang('মডিউল ০৩', 'Module 03')}
              </span>
              <span className="text-xs text-amber-200 font-mono font-bold">
                {isHeadteacher
                  ? pickLang('হিসাবরক্ষণ ও বেতন শাখা', 'Fee Billing & Payroll Accounting')
                  : pickLang('ফি রসিদ ও বকেয়া সারসংক্ষেপ (শুধু দেখা)', 'Fee Receipts & Due Overview (Read-Only)')}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              {isHeadteacher
                ? pickLang('ফি আদায় ও বেতন ব্যবস্থাপনা', 'Fee Collection & Payroll Management')
                : pickLang('ফি রসিদ ও বকেয়া বিবরণী', 'Fee Receipts & Due Reports')}
            </h1>
            <p className="text-xs text-amber-200 mt-0.5">
              {isHeadteacher
                ? pickLang(
                    'ফি আদায় ও রসিদ, বকেয়া রিপোর্ট, শিক্ষক পে-রোল ও অগ্রিম এবং আয়-ব্যয় হিসাব',
                    'Fee collection & receipts, due reports, teacher payroll, advances, and cashbook'
                  )
                : pickLang(
                    'সংগৃহীত ফি রসিদ, শ্রেণিভিত্তিক বকেয়া তালিকা এবং আদায় সারসংক্ষেপ দেখুন',
                    'View collected fee receipts, class-wise due reports, and collection summaries'
                  )}
            </p>
          </div>
        </div>
      </div>

      {/* Single-Box Vertical Menu */}
      <VerticalMenuBox
        title={
          isHeadteacher
            ? pickLang('ফি ও বেতন ব্যবস্থাপনা মেনু', 'Fee & Salary Management Menu')
            : pickLang('ফি রসিদ ও রিপোর্ট মেনু', 'Fee Receipts & Reports Menu')
        }
        activeId={activeTab}
        items={[
          {
            id: 'collection',
            label: isHeadteacher
              ? pickLang('ফি কালেকশন ও রসিদ', 'Fee Collection & Receipts')
              : pickLang('ফি রসিদ ও বিবরণী (শুধু দেখা)', 'Fee Receipts & Overview (Read-Only)'),
            subtitle: isHeadteacher
              ? pickLang('শিক্ষার্থীদের ফি আদায়, রসিদ তৈরি ও প্রিন্ট', 'Collect student fees, generate & print receipts')
              : pickLang('সংগৃহীত ফি রসিদ ও প্রিন্ট কপি দেখুন', 'View and print collected student fee receipts'),
            icon: Receipt,
            onClick: () => setActiveTab('collection'),
          },
          {
            id: 'due_report',
            label: pickLang('বকেয়া ফি রিপোর্ট', 'Due Fee Report'),
            subtitle: pickLang('অপরিশোধিত ফি তালিকা ও অভিভাবক যোগাযোগ', 'Unpaid fee balances & guardian contact info'),
            meta: formatNumLoc(dueStudents.length),
            tone: dueStudents.length > 0 ? 'amber' : 'default',
            icon: PhoneCall,
            onClick: () => setActiveTab('due_report'),
          },
          {
            id: 'collection_reports',
            label: pickLang('আদায় সারসংক্ষেপ', 'Collection Summary'),
            subtitle: pickLang('শ্রেণি ও খাতভিত্তিক মোট ফি আদায় বিশ্লেষণ', 'Class and fee-head collection breakdown'),
            icon: TrendingUp,
            onClick: () => setActiveTab('collection_reports'),
          },
          ...(isHeadteacher
            ? [
                {
                  id: 'payroll',
                  label: pickLang('শিক্ষক পে-রোল ও বেতন শিট', 'Teacher Payroll'),
                  subtitle: pickLang('বেতন কাঠামো, ভাতা, কর্তন ও পে-স্লিপ ভাউচার', 'Salary structure, allowances, deductions & payslips'),
                  icon: Banknote,
                  onClick: () => setActiveTab('payroll'),
                },
                {
                  id: 'salary_advances',
                  label: pickLang('বেতন অগ্রিম ও সমন্বয়', 'Salary Advances'),
                  subtitle: pickLang('শিক্ষক অগ্রিম বেতন অনুমোদন ও সমন্বয়', 'Manage teacher salary advances & adjustments'),
                  icon: DollarSign,
                  onClick: () => setActiveTab('salary_advances'),
                },
                {
                  id: 'cashbook',
                  label: pickLang('ক্যাশ বুক ও আয়-ব্যয়', 'Cashbook & Accounts'),
                  subtitle: pickLang('প্রতিষ্ঠানের দৈনিক ক্যাশবুক ও আয়-ব্যয় হিসাব', 'Daily institutional cashbook & financial summary'),
                  icon: Wallet,
                  onClick: () => setActiveTab('cashbook'),
                },
              ]
            : []),
        ]}
      />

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
                {pickLang('শ্রেণিভিত্তিক বকেয়া ফি তালিকা ও অভিভাবক কল', 'Class-wise Due Fee List & Guardian Call')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {pickLang(
                  'বকেয়া পরিশোধের তাগাদা দিতে সরাসরি কল বাটনে চাপুন',
                  'Click the call button to directly contact guardians regarding fee dues'
                )}
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedDueClass}
                onChange={(e) => setSelectedDueClass(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
              >
                <option value="all">{pickLang('সকল শ্রেণি', 'All Classes')}</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {getClassNameLocalized(cls.id, language)}
                  </option>
                ))}
              </select>

              <input
                type="text"
                placeholder={pickLang('রোল, নাম বা অভিভাবকের নাম...', 'Search roll, student, or guardian...')}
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
                  <th className="px-4 py-3">{pickLang('রোল', 'Roll')}</th>
                  <th className="px-4 py-3">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                  <th className="px-4 py-3">{pickLang('শ্রেণি', 'Class')}</th>
                  <th className="px-4 py-3">{pickLang('অভিভাবক', 'Guardian')}</th>
                  <th className="px-4 py-3 text-right">{pickLang('পরিশোধিত', 'Paid')}</th>
                  <th className="px-4 py-3 text-right">{pickLang('বকেয়া পরিমাণ', 'Due Amount')}</th>
                  <th className="px-4 py-3 text-center">{pickLang('অভিভাবক কল', 'Call Guardian')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDueStudents.slice(0, 30).map((item) => (
                  <tr key={item.student.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-black text-slate-800">
                      {formatNumLoc(item.student.rollNo)}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {pickLang(item.student.nameBangla, item.student.nameEnglish)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{item.className}</td>
                    <td className="px-4 py-3 text-slate-700">
                      <div>{item.student.guardianName}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {localizeDigits(item.student.mobile, language)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600">
                      {formatMoneyLoc(item.totalPaid)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-black text-rose-700">
                      {formatMoneyLoc(item.dueAmount)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <a
                        href={`tel:${item.student.mobile}`}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs inline-flex items-center gap-1.5 shadow-sm transition"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        {pickLang('কল করুন', 'Call')}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Today & Session Collection Reports */}
      {activeTab === 'collection_reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-amber-700" />
                {pickLang('আজকের ও চলতি সেশনের ফি আদায় বিবরণী', "Today's & Session Fee Collection Summary")}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {pickLang(
                  'সিস্টেমের সকল বৈধ রসিদের সমন্বিত যোগফল ও আদায় সারসংক্ষেপ',
                  'Aggregated total from all verified fee receipts in the system'
                )}
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              {pickLang('প্রিন্ট সামারি', 'Print Summary')}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
              <span className="text-xs font-bold text-emerald-800">
                {pickLang('আজকের সর্বমোট আদায়', "Today's Total Collection")}
              </span>
              <div className="text-2xl font-black font-mono text-emerald-950 mt-1">
                {formatMoneyLoc(todayCollected)}
              </div>
              <div className="text-[11px] text-emerald-700 mt-1">
                {pickLang(`মোট ${formatNumLoc(todayReceipts.length)} টি রসিদ সংগৃহীত`, `${todayReceipts.length} receipts collected today`)}
              </div>
            </div>

            <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
              <span className="text-xs font-bold text-blue-800">
                {pickLang('চলতি সেশনের মোট আদায়', 'Current Session Total Collected')}
              </span>
              <div className="text-2xl font-black font-mono text-blue-950 mt-1">
                {formatMoneyLoc(totalSessionCollected)}
              </div>
              <div className="text-[11px] text-blue-700 mt-1">
                {pickLang(
                  `সর্বমোট ${formatNumLoc(validReceipts.length)} টি যাচাইকৃত রসিদ`,
                  `Across ${validReceipts.length} verified receipts`
                )}
              </div>
            </div>

            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
              <span className="text-xs font-bold text-amber-800">
                {pickLang('বর্তমান বকেয়া স্থিতি', 'Total Outstanding Dues')}
              </span>
              <div className="text-2xl font-black font-mono text-amber-950 mt-1">
                {formatMoneyLoc(dueStudents.reduce((sum, d) => sum + d.dueAmount, 0))}
              </div>
              <div className="text-[11px] text-amber-700 mt-1">
                {pickLang(
                  `মোট ${formatNumLoc(dueStudents.length)} জন শিক্ষার্থীর কাছে বকেয়া`,
                  `Pending across ${dueStudents.length} students`
                )}
              </div>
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
                {pickLang('শিক্ষকদের বেতন অগ্রিম ও কিস্তি কর্তন', 'Teacher Salary Advances & Deductions')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {pickLang(
                  'জরুরি প্রয়োজনে গৃহীত অগ্রিম ও পরবর্তী মাসের মূল বেতন থেকে কর্তন সমন্বয়',
                  'Track salary advances and monthly installment deductions'
                )}
              </p>
            </div>
            <button
              onClick={() => setShowAdvanceModal(true)}
              className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              {pickLang('নতুন অগ্রিম বরাদ্দ', 'Issue Salary Advance')}
            </button>
          </div>

          {advanceToast && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-lg flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{advanceToast}</span>
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">{pickLang('শিক্ষকের নাম', 'Teacher Name')}</th>
                  <th className="px-4 py-3">{pickLang('তারিখ', 'Date')}</th>
                  <th className="px-4 py-3 text-right">{pickLang('অগ্রিম পরিমাণ', 'Advance Amount')}</th>
                  <th className="px-4 py-3 text-right">{pickLang('মাসিক কিস্তি কর্তন', 'Monthly Deduction')}</th>
                  <th className="px-4 py-3 text-right">{pickLang('পরিশোধিত স্থিতি', 'Repaid Balance')}</th>
                  <th className="px-4 py-3 text-center">{pickLang('অবস্থা', 'Status')}</th>
                  <th className="px-4 py-3">{pickLang('অনুমোদনকারী', 'Approved By')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {advances.map((adv) => (
                  <tr key={adv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">{adv.teacherName}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {formatDateLocalized(adv.advanceDate, language)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-black text-slate-900">
                      {formatMoneyLoc(adv.amount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-amber-800 font-bold">
                      {formatMoneyLoc(adv.monthlyDeductionAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-700">
                      {formatMoneyLoc(adv.repaidAmount)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900">
                        {pickLang('সক্রিয় কর্তন', 'Active')}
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
            <h3 className="text-base font-bold text-slate-900">
              {pickLang('শিক্ষক বেতন অগ্রিম অনুমোদন ফরম', 'Approve Teacher Salary Advance')}
            </h3>
            <form onSubmit={handleCreateAdvance} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {pickLang('শিক্ষক নির্বাচন করুন:', 'Select Teacher:')}
                </label>
                <select
                  value={advTeacherId}
                  onChange={(e) => setAdvTeacherId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                >
                  {teachers.map((tch) => (
                    <option key={tch.id} value={tch.id}>
                      {pickLang(tch.nameBangla || tch.nameEnglish, tch.nameEnglish || tch.nameBangla)} —{' '}
                      {getDesignationLocalized(tch.designation || 'teacher', language)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {pickLang('অগ্রিম টাকার পরিমাণ (৳):', 'Advance Amount (৳):')}
                </label>
                <input
                  type="number"
                  value={advAmount}
                  onChange={(e) => setAdvAmount(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {pickLang('মাসিক বেতন থেকে কর্তন (৳):', 'Monthly Salary Deduction (৳):')}
                </label>
                <input
                  type="number"
                  value={advMonthlyDeduction}
                  onChange={(e) => setAdvMonthlyDeduction(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {pickLang('অগ্রিমের কারণ:', 'Reason for Advance:')}
                </label>
                <textarea
                  rows={2}
                  value={advReason}
                  onChange={(e) => setAdvReason(e.target.value)}
                  placeholder={pickLang('যেমন: পারিবারিক জরুরি প্রয়োজন...', 'e.g. Family emergency...')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanceModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white font-bold rounded-lg"
                >
                  {pickLang('অনুমোদন ও প্রদান', 'Approve & Issue')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
