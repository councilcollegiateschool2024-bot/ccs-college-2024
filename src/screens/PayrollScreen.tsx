import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import { TeacherSalaryPayment, Teacher, TeacherPermissions } from '../types';
import { SchoolHeader } from '../components/SchoolHeader';
import { UserAvatar } from '../components/common/UserAvatar';
import { BangladeshPhoneInput } from '../components/common/BangladeshPhoneInput';
import { HeadteacherSignatureBlock } from '../components/common/HeadteacherSignatureBlock';
import {
  formatDateLocalized,
  getTodayISODate,
  localizeDigits,
} from '../utils/dateUtils';
import { getDesignationLocalized, localizeServerMessage } from '../data/translations';
import {
  Banknote,
  Plus,
  Printer,
  Search,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  Users,
  Lock,
  Unlock,
  Edit2,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { calculateSalaryBreakdown, calculateVoucherSummary } from '../utils/financialCalculations';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface PayrollScreenProps {
  initialTab?: 'payroll' | 'subaccounts';
  onBack?: () => void;
}

export const PayrollScreen: React.FC<PayrollScreenProps> = ({ initialTab, onBack }) => {
  const {
    teachers,
    salaryPayments,
    disburseSalary,
    addTeacher,
    updateTeacher,
    toggleTeacherStatus,
    deleteTeacher,
    currentRole,
    schoolInfo,
    language,
    t,
    pickLang,
    formatNumLoc,
    formatMoneyLoc,
  } = useSchool();

  const [activeMainTab, setActiveMainTab] = useState<'payroll' | 'subaccounts'>(initialTab || 'payroll');

  useEffect(() => {
    if (initialTab) setActiveMainTab(initialTab);
  }, [initialTab]);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDisburseModalOpen, setIsDisburseModalOpen] = useState<boolean>(false);
  const [selectedSlipForPrint, setSelectedSlipForPrint] = useState<TeacherSalaryPayment | null>(null);
  const [pendingDeleteTeacher, setPendingDeleteTeacher] = useState<{ id: string; name: string } | null>(null);

  // Teacher Sub-account Form State
  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [teacherNameBn, setTeacherNameBn] = useState('');
  const [teacherNameEn, setTeacherNameEn] = useState('');
  const [teacherPhone, setTeacherPhone] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherDesignation, setTeacherDesignation] = useState(
    pickLang('সহকারী শিক্ষক', 'Assistant Teacher')
  );
  const [teacherBasicSalary, setTeacherBasicSalary] = useState(25000);
  const [teacherHouseRent, setTeacherHouseRent] = useState(5000);
  const [teacherMedical, setTeacherMedical] = useState(1500);
  const [teacherTravel, setTeacherTravel] = useState(2000);
  const [teacherOtherAllowance, setTeacherOtherAllowance] = useState(1000);
  const [teacherDeductions, setTeacherDeductions] = useState(500);
  const [teacherRole, setTeacherRole] = useState<'teacher' | 'assistant_headteacher'>('teacher');
  const [permissions, setPermissions] = useState<TeacherPermissions>({
    canMarkAttendance: true,
    canInputMarks: true,
    canCollectFees: false,
    canManageSchedule: false,
  });
  const [teacherModalError, setTeacherModalError] = useState<string | null>(null);

  // Disbursement Form State
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(teachers[0]?.id || '');
  const [monthYear, setMonthYear] = useState<string>(pickLang('অক্টোবর ২০২৬', 'October 2026'));
  const [paidAmount, setPaidAmount] = useState<number>(() => {
    if (teachers[0]) {
      return calculateSalaryBreakdown(teachers[0]).netSalary;
    }
    return 35000;
  });
  const [paymentMethod, setPaymentMethod] = useState<'bank' | 'cash' | 'bkash'>('bank');
  const [remarks, setRemarks] = useState<string>(
    pickLang('অগ্রণী ব্যাংক রাণীশংকৈল শাখা', 'Agrani Bank Ranishankail Branch')
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };
  const showError = (msg: string) => {
    setErrorToast(msg);
    setTimeout(() => setErrorToast(null), 4500);
  };

  const selectedTeacher = teachers.find((t) => t.id === selectedTeacherId);
  const headteacherDisplayName = pickLang(
    schoolInfo.headteacherNameBangla || 'মোঃ সোহেল রানা',
    schoolInfo.headteacherNameEnglish || 'Md. Sohel Rana'
  );

  const handleTeacherChange = (tId: string) => {
    setSelectedTeacherId(tId);
    const teacher = teachers.find((t) => t.id === tId);
    if (teacher) {
      setPaidAmount(calculateSalaryBreakdown(teacher).netSalary);
    }
  };

  const handleOpenAddTeacher = () => {
    setEditingTeacherId(null);
    setTeacherModalError(null);
    setTeacherNameBn('');
    setTeacherNameEn('');
    setTeacherPhone('');
    setTeacherEmail('');
    setTeacherDesignation(pickLang('সহকারী শিক্ষক', 'Assistant Teacher'));
    setTeacherBasicSalary(25000);
    setTeacherHouseRent(5000);
    setTeacherMedical(1500);
    setTeacherTravel(2000);
    setTeacherOtherAllowance(1000);
    setTeacherDeductions(500);
    setTeacherRole('teacher');
    setPermissions({
      canMarkAttendance: true,
      canInputMarks: true,
      canCollectFees: false,
      canManageSchedule: false,
    });
    setIsTeacherModalOpen(true);
  };

  const handleOpenEditTeacher = (tch: Teacher) => {
    setEditingTeacherId(tch.id);
    setTeacherModalError(null);
    setTeacherNameBn(tch.nameBangla);
    setTeacherNameEn(tch.nameEnglish);
    setTeacherPhone(tch.mobile || tch.phone || '');
    setTeacherEmail(tch.email);
    setTeacherDesignation(tch.designation);
    setTeacherBasicSalary(tch.basicSalary);
    setTeacherHouseRent(tch.houseRent);
    setTeacherMedical(tch.medicalAllowance);
    setTeacherTravel(tch.travelAllowance ?? 2000);
    setTeacherOtherAllowance(tch.otherAllowance ?? 1000);
    setTeacherDeductions(tch.deductions);
    setTeacherRole(tch.role === 'assistant_headteacher' ? 'assistant_headteacher' : 'teacher');
    setPermissions(
      tch.permissions || {
        canMarkAttendance: true,
        canInputMarks: true,
        canCollectFees: false,
        canManageSchedule: false,
      }
    );
    setIsTeacherModalOpen(true);
  };

  const handleSaveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherNameBn.trim() && !teacherNameEn.trim()) {
      setTeacherModalError(pickLang('শিক্ষকের নাম অবশ্যই লিখতে হবে।', 'Teacher name is required.'));
      return;
    }
    setTeacherModalError(null);

    if (editingTeacherId) {
      const res = updateTeacher(editingTeacherId, {
        nameBangla: teacherNameBn.trim() || teacherNameEn.trim(),
        nameEnglish: teacherNameEn.trim() || teacherNameBn.trim(),
        mobile: teacherPhone.trim(),
        phone: teacherPhone.trim(),
        email: teacherEmail.trim(),
        designation: teacherDesignation.trim(),
        basicSalary: Number(teacherBasicSalary),
        houseRent: Number(teacherHouseRent),
        medicalAllowance: Number(teacherMedical),
        travelAllowance: Number(teacherTravel),
        otherAllowance: Number(teacherOtherAllowance),
        deductions: Number(teacherDeductions),
        role: teacherRole,
        permissions,
      });

      if (res.success) {
        setIsTeacherModalOpen(false);
        showToast(
          pickLang(
            'শিক্ষক অ্যাকাউন্ট ও বেতন কাঠামো সফলভাবে হালনাগাদ করা হয়েছে।',
            'Teacher account and salary structure updated successfully.'
          )
        );
      } else {
        setTeacherModalError(localizeServerMessage(res.message, language));
      }
    } else {
      const res = addTeacher({
        nameBangla: teacherNameBn.trim() || teacherNameEn.trim(),
        nameEnglish: teacherNameEn.trim() || teacherNameBn.trim(),
        mobile: teacherPhone.trim(),
        phone: teacherPhone.trim(),
        email: teacherEmail.trim() || `teacher_${Date.now()}@ccs.edu.bd`,
        designation: teacherDesignation.trim(),
        department: 'General',
        basicSalary: Number(teacherBasicSalary),
        houseRent: Number(teacherHouseRent),
        medicalAllowance: Number(teacherMedical),
        travelAllowance: Number(teacherTravel),
        otherAllowance: Number(teacherOtherAllowance),
        deductions: Number(teacherDeductions),
        bankAccountNo: 'Agrani Bank Ranisankail',
        role: teacherRole,
        permissions,
        isSubAccountDisabled: false,
      });

      if (res.success) {
        setIsTeacherModalOpen(false);
        showToast(localizeServerMessage(res.message, language));
      } else {
        setTeacherModalError(localizeServerMessage(res.message, language));
      }
    }
  };

  const handleToggleDisabled = (teacherId: string) => {
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      showError(
        pickLang(
          'শুধুমাত্র প্রধান শিক্ষক সাব-অ্যাকাউন্ট নিষ্ক্রিয় বা সক্রিয় করতে পারেন।',
          'Only the Headteacher can activate or disable sub-accounts.'
        )
      );
      return;
    }
    const tch = teachers.find((t) => t.id === teacherId);
    const newDisable = !tch?.isSubAccountDisabled;
    const res = toggleTeacherStatus(teacherId, newDisable);
    if (res.success) {
      showToast(localizeServerMessage(res.message, language));
    } else {
      showError(localizeServerMessage(res.message, language));
    }
  };

  const handleConfirmDeleteTeacher = () => {
    if (!pendingDeleteTeacher) return;
    if (currentRole !== 'headteacher' && currentRole !== 'admin') {
      setPendingDeleteTeacher(null);
      showError(
        pickLang('শুধুমাত্র প্রধান শিক্ষক সাব-অ্যাকাউন্ট মুছতে পারেন।', 'Only the Headteacher can delete sub-accounts.')
      );
      return;
    }
    const res = deleteTeacher(pendingDeleteTeacher.id);
    setPendingDeleteTeacher(null);
    if (res.success) {
      showToast(localizeServerMessage(res.message, language));
    } else {
      showError(localizeServerMessage(res.message, language));
    }
  };

  const handleDisburseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeacher) return;

    const b = calculateSalaryBreakdown(selectedTeacher);

    const voucher = disburseSalary({
      teacherId: selectedTeacher.id,
      teacherName: pickLang(selectedTeacher.nameBangla, selectedTeacher.nameEnglish),
      designation: selectedTeacher.designation,
      monthYear,
      paymentDate: getTodayISODate(),
      basicSalary: b.basicSalary,
      houseRent: b.houseRent,
      medicalAllowance: b.medicalAllowance,
      travelAllowance: b.travelAllowance,
      otherAllowance: b.otherAllowance,
      allowances: b.totalAllowances,
      grossSalary: b.grossSalary,
      deductions: b.deductions,
      netPayable: b.netSalary,
      paidAmount,
      paymentMethod,
      status: paidAmount >= b.netSalary ? 'paid' : 'partial',
      remarks,
    });

    setIsDisburseModalOpen(false);
    setSelectedSlipForPrint(voucher);
    showToast(
      pickLang(
        `ভাউচার #${voucher.voucherNo} তৈরি ও বেতন বিতরণ সফল হয়েছে।`,
        `Voucher #${voucher.voucherNo} created and salary disbursed.`
      )
    );
  };

  const filteredTeachers = teachers.filter(
    (t) =>
      t.nameBangla.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.nameEnglish.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.designation.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.mobile && t.mobile.includes(searchQuery)) ||
      (t.phone && t.phone.includes(searchQuery))
  );

  const filteredPayments = salaryPayments.filter(
    (p) =>
      p.voucherNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.teacherName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.monthYear.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const voucherSummary = calculateVoucherSummary(salaryPayments);

  const getMethodLabel = (method: string) => {
    if (method === 'bank') return pickLang('ব্যাংক', 'Bank');
    if (method === 'cash') return pickLang('নগদ', 'Cash');
    if (method === 'bkash') return pickLang('বিকাশ', 'bKash');
    return method.toUpperCase();
  };

  if (currentRole !== 'headteacher') {
    return null;
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <SubPageBackButton onBack={onBack} />
          <div>
            <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-800" />
              <span>{pickLang('শিক্ষক অ্যাকাউন্ট ও পে-রোল ব্যবস্থাপনা', 'Teacher Accounts & Payroll Management')}</span>
            </h1>
            <p className="text-xs text-slate-500">
              {pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish)} •{' '}
              {pickLang('সাব-অ্যাকাউন্ট ও অ্যাক্সেস কন্ট্রোল • বেতন পে-স্লিপ', 'Sub-accounts & Access Control • Payslips')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(currentRole === 'headteacher' || currentRole === 'admin') && (
            <>
              {activeMainTab === 'subaccounts' ? (
                <button
                  onClick={handleOpenAddTeacher}
                  className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-4 h-4 text-amber-300" />
                  <span>{pickLang('নতুন শিক্ষক সাব-অ্যাকাউন্ট তৈরি', 'Create Teacher Sub-Account')}</span>
                </button>
              ) : (
                <button
                  onClick={() => setIsDisburseModalOpen(true)}
                  className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-4 h-4 text-amber-300" />
                  <span>{t('disburseSalaryBtn')}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Assistant Teacher Permission Guard Notice */}
      {currentRole !== 'headteacher' && currentRole !== 'admin' && (
        <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs flex items-center gap-2 shadow-xs no-print">
          <ShieldAlert className="w-4 h-4 text-amber-700 flex-shrink-0" />
          <span>
            {pickLang(
              `নিরাপত্তা সতর্কতা: শুধুমাত্র প্রধান শিক্ষক (${headteacherDisplayName}) সাব-অ্যাকাউন্ট তৈরি, পারমিশন পরিবর্তন বা বেতন কাঠামো হালনাগাদ করতে পারেন।`,
              `Security Notice: Only the Headteacher (${headteacherDisplayName}) can create sub-accounts, change permissions, or modify salary structures.`
            )}
          </span>
        </div>
      )}

      {/* Toasts */}
      {toastMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs flex items-center gap-2 shadow-xs no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
      {errorToast && (
        <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 text-xs flex items-center gap-2 shadow-xs no-print">
          <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{errorToast}</span>
        </div>
      )}

      {/* Single-Box Vertical Menu */}
      <div className="no-print">
        <VerticalMenuBox
          title={pickLang('পে-রোল ও শিক্ষক অ্যাকাউন্ট মেনু', 'Payroll & Teacher Accounts Menu')}
          activeId={activeMainTab}
          items={[
            {
              id: 'subaccounts',
              label: pickLang('শিক্ষক সাব-অ্যাকাউন্ট ও পারমিশন', 'Teacher Sub-accounts & Access'),
              subtitle: pickLang('সক্রিয় শিক্ষক অ্যাকাউন্ট ও অ্যাক্সেস নিয়ন্ত্রণ', 'Manage active teacher accounts and permissions'),
              icon: Users,
              onClick: () => setActiveMainTab('subaccounts'),
            },
            {
              id: 'payroll',
              label: pickLang('বেতন বিতরণ ও পে-স্লিপ ভাউচার', 'Salary Disbursement & Payslips'),
              subtitle: pickLang('মূল বেতন, ভাতা, কর্তন হিসাব ও পে-স্লিপ প্রদান', 'Basic salary, allowances, deductions & payslip issue'),
              icon: Banknote,
              onClick: () => setActiveMainTab('payroll'),
            },
          ]}
        />
      </div>

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">
            {pickLang('মোট শিক্ষক সংখ্যা', 'Total Teachers')}
          </span>
          <div className="text-2xl font-black text-slate-900 font-mono mt-1">
            {formatNumLoc(teachers.length)} {pickLang('জন', '')}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {pickLang('সক্রিয় অ্যাকাউন্ট:', 'Active accounts:')}{' '}
            {formatNumLoc(teachers.filter((t) => !t.isSubAccountDisabled).length)}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">
            {pickLang('মাসিক প্রদেয় বেতন বাজেট', 'Monthly Net Payroll Budget')}
          </span>
          <div className="text-2xl font-black text-emerald-800 font-mono mt-1">
            {formatMoneyLoc(teachers.reduce((sum, t) => sum + calculateSalaryBreakdown(t).netSalary, 0))}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {pickLang('৬টি খাত সমন্বিত মোট প্রদেয় পে-রোল', 'All 6 salary components calculated')}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">
            {pickLang('মোট পরিশোধিত ভাউচার', 'Total Paid Vouchers')}
          </span>
          <div className="text-2xl font-black text-slate-900 font-mono mt-1">
            {formatMoneyLoc(voucherSummary.totalVoucherAmount)}
          </div>
          <div className="text-[11px] text-emerald-700 font-bold mt-1">
            {pickLang('স্বতন্ত্র ভাউচার সংখ্যা:', 'Unique vouchers:')} {formatNumLoc(voucherSummary.voucherCount)}
          </div>
        </div>
      </div>

      {/* SUB-TAB 1: Teacher Sub-accounts & Permissions */}
      {activeMainTab === 'subaccounts' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden no-print">
          <div className="p-3 bg-slate-50 border-b flex items-center justify-between gap-3 flex-wrap">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder={pickLang('শিক্ষকের নাম, পদবি বা মোবাইল...', 'Search teacher name, designation, or mobile...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium">
              {pickLang('মোট তালিকাভুক্ত শিক্ষক:', 'Total teachers listed:')}{' '}
              <b>{formatNumLoc(filteredTeachers.length)}</b>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                <tr>
                  <th className="p-3">{pickLang('শিক্ষক বিবরণ ও পদবি', 'Teacher & Designation')}</th>
                  <th className="p-3">{pickLang('যোগাযোগ', 'Contact')}</th>
                  <th className="p-3 text-right">{pickLang('বেতন বিভাজন ও ভাতা', 'Salary Breakdown')}</th>
                  <th className="p-3 text-right">{pickLang('মোট ও নীট বেতন', 'Gross & Net Salary')}</th>
                  <th className="p-3 text-center">{pickLang('অনুমোদিত পারমিশন', 'Permissions')}</th>
                  <th className="p-3 text-center">{pickLang('অবস্থা', 'Status')}</th>
                  {(currentRole === 'headteacher' || currentRole === 'admin') && (
                    <th className="p-3 text-right">{pickLang('কার্যক্রম', 'Actions')}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTeachers.map((tch) => {
                  const b = calculateSalaryBreakdown(tch);
                  const perms = tch.permissions || {
                    canMarkAttendance: true,
                    canInputMarks: true,
                    canCollectFees: false,
                    canManageSchedule: false,
                  };
                  const dispName = pickLang(tch.nameBangla || tch.nameEnglish, tch.nameEnglish || tch.nameBangla);

                  return (
                    <tr
                      key={tch.id}
                      className={`hover:bg-slate-50 ${tch.isSubAccountDisabled ? 'bg-slate-100/70 opacity-60' : ''}`}
                    >
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar type="teacher" id={tch.id} name={dispName} size="sm" />
                          <div>
                            <div className="font-bold text-slate-900">{dispName}</div>
                            <div className="text-[10px] font-semibold text-emerald-800">
                              {getDesignationLocalized(tch.designation || tch.role || 'teacher', language)}{' '}
                              {tch.role === 'headteacher' ? '★' : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="p-3 font-mono">
                        <div className="text-slate-800">{localizeDigits(tch.mobile || tch.phone || '', language)}</div>
                        <div className="text-[10px] text-slate-500">{tch.email}</div>
                      </td>

                      <td className="p-3 text-right font-mono text-[11px]">
                        <div>
                          {pickLang('মূল:', 'Basic:')} <b>{formatMoneyLoc(b.basicSalary)}</b>
                        </div>
                        <div className="text-slate-500">
                          {pickLang('বাড়ি:', 'House:')} {formatMoneyLoc(b.houseRent)} |{' '}
                          {pickLang('চিকিৎসা:', 'Med:')} {formatMoneyLoc(b.medicalAllowance)}
                        </div>
                        <div className="text-emerald-700 font-semibold">
                          {pickLang('যাতায়াত:', 'Travel:')} {formatMoneyLoc(b.travelAllowance)} |{' '}
                          {pickLang('অন্যান্য:', 'Other:')} {formatMoneyLoc(b.otherAllowance)}
                        </div>
                      </td>

                      <td className="p-3 text-right font-mono">
                        <div className="text-xs font-semibold text-slate-600">
                          {pickLang('মোট:', 'Gross:')} {formatMoneyLoc(b.grossSalary)}
                        </div>
                        <div className="font-black text-emerald-900 text-sm">
                          {pickLang('নীট:', 'Net:')} {formatMoneyLoc(b.netSalary)}
                        </div>
                        <div className="text-[10px] text-rose-600">
                          {pickLang('কর্তন:', 'Deduct:')} -{formatMoneyLoc(b.deductions)}
                        </div>
                      </td>

                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1 flex-wrap max-w-xs mx-auto">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              perms.canMarkAttendance ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {pickLang('হাজিরা', 'Attendance')}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              perms.canInputMarks ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {pickLang('নম্বর এন্ট্রি', 'Marks')}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              perms.canCollectFees ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {pickLang('ফি আদায়', 'Fees')}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              perms.canManageSchedule ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {pickLang('রুটিন', 'Routine')}
                          </span>
                        </div>
                      </td>

                      <td className="p-3 text-center">
                        {tch.isSubAccountDisabled ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                            {pickLang('নিষ্ক্রিয়', 'Disabled')}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            {pickLang('সক্রিয়', 'Active')}
                          </span>
                        )}
                      </td>

                      {(currentRole === 'headteacher' || currentRole === 'admin') && (
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEditTeacher(tch)}
                              title={pickLang('তথ্য ও পারমিশন সম্পাদনা', 'Edit details & permissions')}
                              className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            {tch.role !== 'headteacher' && (
                              <>
                                <button
                                  onClick={() => handleToggleDisabled(tch.id)}
                                  title={
                                    tch.isSubAccountDisabled
                                      ? pickLang('অ্যাকাউন্ট সক্রিয় করুন', 'Enable account')
                                      : pickLang('অ্যাকাউন্ট নিষ্ক্রিয় করুন', 'Disable account')
                                  }
                                  className={`p-1.5 rounded-lg ${
                                    tch.isSubAccountDisabled
                                      ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800'
                                      : 'bg-amber-100 hover:bg-amber-200 text-amber-800'
                                  }`}
                                >
                                  {tch.isSubAccountDisabled ? (
                                    <Unlock className="w-3.5 h-3.5" />
                                  ) : (
                                    <Lock className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  onClick={() => setPendingDeleteTeacher({ id: tch.id, name: dispName })}
                                  title={pickLang('অ্যাকাউন্ট মুছে ফেলুন', 'Delete account')}
                                  className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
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
      )}

      {/* SUB-TAB 2: Payroll Vouchers */}
      {activeMainTab === 'payroll' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden no-print">
          <div className="p-3 bg-slate-50 border-b flex items-center justify-between gap-3 flex-wrap">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder={pickLang('ভাউচার নং বা শিক্ষকের নাম...', 'Search voucher no or teacher...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium">
              {pickLang('সর্বশেষ ভাউচার তালিকা', 'Latest Salary Vouchers')}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                <tr>
                  <th className="p-3 w-32">{pickLang('ভাউচার নম্বর', 'Voucher No')}</th>
                  <th className="p-3">{pickLang('শিক্ষক ও পদবি', 'Teacher & Designation')}</th>
                  <th className="p-3">{pickLang('মাস ও বছর', 'Month & Year')}</th>
                  <th className="p-3 text-right">{pickLang('মূল বেতন', 'Basic Salary')}</th>
                  <th className="p-3 text-right">{pickLang('মোট ভাতা', 'Allowances')}</th>
                  <th className="p-3 text-right">{pickLang('কর্তন', 'Deductions')}</th>
                  <th className="p-3 text-right font-bold text-slate-900">{pickLang('পরিশোধিত অর্থ', 'Paid Amount')}</th>
                  <th className="p-3 text-center">{pickLang('মাধ্যম', 'Method')}</th>
                  <th className="p-3 text-center">{pickLang('অবস্থা', 'Status')}</th>
                  <th className="p-3 text-right">{pickLang('কার্যক্রম', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="p-3 font-mono font-bold text-emerald-900">{p.voucherNo}</td>
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{p.teacherName}</div>
                      <div className="text-[11px] text-slate-500">
                        {getDesignationLocalized(p.designation, language)}
                      </div>
                    </td>
                    <td className="p-3 font-semibold text-slate-700">{p.monthYear}</td>
                    <td className="p-3 text-right font-mono text-slate-600">{formatMoneyLoc(p.basicSalary)}</td>
                    <td className="p-3 text-right font-mono text-emerald-800">{formatMoneyLoc(p.allowances)}</td>
                    <td className="p-3 text-right font-mono text-rose-600">{formatMoneyLoc(p.deductions)}</td>
                    <td className="p-3 text-right font-mono font-bold text-slate-900">{formatMoneyLoc(p.paidAmount)}</td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-slate-100 uppercase">
                        {getMethodLabel(p.paymentMethod)}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          p.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {p.status === 'paid' ? pickLang('পরিশোধিত', 'Paid') : pickLang('আংশিক', 'Partial')}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => setSelectedSlipForPrint(p)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold flex items-center gap-1 border border-slate-300 ml-auto"
                      >
                        <Printer className="w-3.5 h-3.5 text-emerald-800" />
                        <span>{pickLang('পে-স্লিপ', 'Payslip')}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Teacher Confirmation Modal */}
      {pendingDeleteTeacher && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-100 text-rose-700">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {pickLang('শিক্ষক সাব-অ্যাকাউন্ট মুছে ফেলা', 'Delete Teacher Sub-Account')}
                </h3>
              </div>
              <button
                onClick={() => setPendingDeleteTeacher(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-700">
              {pickLang(
                `আপনি কি নিশ্চিত যে "${pendingDeleteTeacher.name}"-এর সাব-অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলতে চান?`,
                `Are you sure you want to permanently delete "${pendingDeleteTeacher.name}"'s sub-account?`
              )}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setPendingDeleteTeacher(null)}
                className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-700"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                onClick={handleConfirmDeleteTeacher}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm"
              >
                {pickLang('হ্যাঁ, মুছে ফেলুন', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create/Edit Teacher Sub-Account (Headteacher Only) */}
      {isTeacherModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-5 sm:p-6 text-xs">
            <div className="flex justify-between items-center pb-3 border-b mb-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-800" />
                <span>
                  {editingTeacherId
                    ? pickLang('শিক্ষক সাব-অ্যাকাউন্ট ও পারমিশন সম্পাদনা', 'Edit Teacher Sub-Account & Permissions')
                    : pickLang('নতুন শিক্ষক সাব-অ্যাকাউন্ট তৈরি', 'Create Teacher Sub-Account')}
                </span>
              </h2>
              <button onClick={() => setIsTeacherModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {teacherModalError && (
              <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg font-semibold">
                {teacherModalError}
              </div>
            )}

            <form onSubmit={handleSaveTeacher} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('শিক্ষকের নাম (বাংলা) *', 'Teacher Name (Bangla)')}
                  </label>
                  <input
                    type="text"
                    required
                    value={teacherNameBn}
                    onChange={(e) => setTeacherNameBn(e.target.value)}
                    placeholder={pickLang('উদা: মোঃ আরিফুল ইসলাম', 'Bangla name')}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('শিক্ষকের নাম (ইংরেজি)', 'Teacher Name (English) *')}
                  </label>
                  <input
                    type="text"
                    value={teacherNameEn}
                    onChange={(e) => setTeacherNameEn(e.target.value)}
                    placeholder="Md. Ariful Islam"
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('মোবাইল নম্বর *', 'Mobile Number *')}
                  </label>
                  <BangladeshPhoneInput
                    name="teacher-phone"
                    required
                    value={teacherPhone}
                    onChange={(val) => setTeacherPhone(val)}
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('ইমেইল / ইউজারনেম', 'Email / Username')}
                  </label>
                  <input
                    type="email"
                    value={teacherEmail}
                    onChange={(e) => setTeacherEmail(e.target.value)}
                    placeholder="ariful@ccs.edu.bd"
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('পদবি *', 'Designation *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={teacherDesignation}
                    onChange={(e) => setTeacherDesignation(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-medium"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('সিস্টেম রোল *', 'System Role *')}
                  </label>
                  <select
                    value={teacherRole}
                    onChange={(e) => setTeacherRole(e.target.value as any)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="teacher">{getDesignationLocalized('teacher', language)}</option>
                    <option value="assistant_headteacher">
                      {getDesignationLocalized('assistant_headteacher', language)}
                    </option>
                  </select>
                </div>
              </div>

              {/* 6-Component Salary Breakdown */}
              <div className="p-3 bg-slate-50 border rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-xs">
                    {pickLang('বেতন কাঠামো বিভাজন', 'Salary Structure Breakdown')}
                  </span>
                  <span className="text-[10px] text-emerald-800 font-semibold">
                    {pickLang('ভাতা ও কর্তনের সম্পূর্ণ হিসাব', 'Allowances & Deductions')}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-600 font-bold mb-0.5">
                      {pickLang('১. মূল বেতন', '1. Basic')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={teacherBasicSalary}
                      onChange={(e) => setTeacherBasicSalary(Number(e.target.value))}
                      className="w-full p-1.5 border border-slate-300 rounded font-mono font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-600 font-bold mb-0.5">
                      {pickLang('২. বাড়িভাড়া', '2. House Rent')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={teacherHouseRent}
                      onChange={(e) => setTeacherHouseRent(Number(e.target.value))}
                      className="w-full p-1.5 border border-slate-300 rounded font-mono font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-600 font-bold mb-0.5">
                      {pickLang('৩. চিকিৎসা ভাতা', '3. Medical')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={teacherMedical}
                      onChange={(e) => setTeacherMedical(Number(e.target.value))}
                      className="w-full p-1.5 border border-slate-300 rounded font-mono font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-emerald-800 font-bold mb-0.5">
                      {pickLang('৪. যাতায়াত ভাতা', '4. Travel')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={teacherTravel}
                      onChange={(e) => setTeacherTravel(Number(e.target.value))}
                      className="w-full p-1.5 border border-emerald-400 bg-emerald-50/50 rounded font-mono font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-600 font-bold mb-0.5">
                      {pickLang('৫. অন্যান্য ভাতা', '5. Other')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={teacherOtherAllowance}
                      onChange={(e) => setTeacherOtherAllowance(Number(e.target.value))}
                      className="w-full p-1.5 border border-slate-300 rounded font-mono font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-rose-700 font-bold mb-0.5">
                      {pickLang('৬. মোট কর্তন', '6. Deductions')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={teacherDeductions}
                      onChange={(e) => setTeacherDeductions(Number(e.target.value))}
                      className="w-full p-1.5 border border-rose-300 bg-rose-50/50 rounded font-mono font-bold text-xs text-rose-700"
                    />
                  </div>
                </div>

                {(() => {
                  const b = calculateSalaryBreakdown({
                    basicSalary: teacherBasicSalary,
                    houseRent: teacherHouseRent,
                    medicalAllowance: teacherMedical,
                    travelAllowance: teacherTravel,
                    otherAllowance: teacherOtherAllowance,
                    deductions: teacherDeductions,
                  });
                  return (
                    <div className="mt-2 p-2.5 bg-white border border-emerald-300 rounded-lg flex items-center justify-between text-xs">
                      <div>
                        <span className="text-slate-500 text-[11px]">{pickLang('মোট ভাতা:', 'Total Allowances:')} </span>
                        <span className="font-mono font-bold text-slate-800">{formatMoneyLoc(b.totalAllowances)}</span>
                        <span className="mx-2 text-slate-300">|</span>
                        <span className="text-slate-500 text-[11px]">{pickLang('মোট বেতন:', 'Gross Salary:')} </span>
                        <span className="font-mono font-bold text-slate-900">{formatMoneyLoc(b.grossSalary)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-600 text-[11px] font-semibold">
                          {pickLang('প্রদেয় নীট বেতন:', 'Net Salary:')}{' '}
                        </span>
                        <span className="font-mono font-black text-emerald-900 text-sm">
                          {formatMoneyLoc(b.netSalary)}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Access Control Permissions */}
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-emerald-950 text-xs">
                  <ShieldCheck className="w-4 h-4 text-emerald-800" />
                  <span>{pickLang('অ্যাক্সেস পারমিশন নির্ধারণ', 'Module Permissions')}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2 p-2 bg-white rounded border border-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permissions.canMarkAttendance}
                      onChange={(e) => setPermissions({ ...permissions, canMarkAttendance: e.target.checked })}
                      className="rounded text-emerald-700"
                    />
                    <span className="font-semibold text-slate-800">{pickLang('হাজিরা গ্রহণ', 'Mark Attendance')}</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 bg-white rounded border border-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permissions.canInputMarks}
                      onChange={(e) => setPermissions({ ...permissions, canInputMarks: e.target.checked })}
                      className="rounded text-emerald-700"
                    />
                    <span className="font-semibold text-slate-800">{pickLang('নম্বর এন্ট্রি', 'Marks Entry')}</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 bg-white rounded border border-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permissions.canManageSchedule}
                      onChange={(e) => setPermissions({ ...permissions, canManageSchedule: e.target.checked })}
                      className="rounded text-emerald-700"
                    />
                    <span className="font-semibold text-slate-800">{pickLang('রুটিন পরিচালনা', 'Manage Routines')}</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsTeacherModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold"
                >
                  {pickLang('সংরক্ষণ করুন', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Disburse Salary Voucher */}
      {isDisburseModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 text-xs">
            <div className="flex justify-between items-center pb-3 border-b mb-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Banknote className="w-4 h-4 text-emerald-800" />
                <span>{pickLang('শিক্ষক মাসিক বেতন প্রদান ভাউচার', 'Teacher Monthly Salary Disbursement')}</span>
              </h2>
              <button onClick={() => setIsDisburseModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDisburseSubmit} className="space-y-3.5">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('শিক্ষক নির্বাচন করুন *', 'Select Teacher *')}
                </label>
                <div className="flex items-center gap-2">
                  <UserAvatar
                    type="teacher"
                    id={selectedTeacherId}
                    name={pickLang(
                      teachers.find((t) => t.id === selectedTeacherId)?.nameBangla || '',
                      teachers.find((t) => t.id === selectedTeacherId)?.nameEnglish || ''
                    )}
                    size="sm"
                  />
                  <select
                    value={selectedTeacherId}
                    onChange={(e) => handleTeacherChange(e.target.value)}
                    className="flex-1 p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {pickLang(t.nameBangla, t.nameEnglish)} —{' '}
                        {getDesignationLocalized(t.designation || 'teacher', language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('মাস ও বছর *', 'Month & Year *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={monthYear}
                    onChange={(e) => setMonthYear(e.target.value)}
                    placeholder={pickLang('অক্টোবর ২০২৬', 'October 2026')}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    {pickLang('পরিশোধের মাধ্যম *', 'Payment Method *')}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="bank">{pickLang('অগ্রণী ব্যাংক ট্রান্সফার', 'Agrani Bank Transfer')}</option>
                    <option value="cash">{pickLang('নগদ ক্যাশ', 'Cash')}</option>
                    <option value="bkash">{pickLang('বিকাশ', 'bKash')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('পরিশোধিত টাকার পরিমাণ (৳) *', 'Paid Amount (৳) *')}
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(Number(e.target.value))}
                  className="w-full p-2 border-2 border-emerald-600 rounded-lg font-mono font-black text-sm text-emerald-950"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  {pickLang('ব্যাংক বিবরণী বা মন্তব্য', 'Bank Details / Remarks')}
                </label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-medium"
                />
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDisburseModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold"
                >
                  {pickLang('বেতন অনুমোদন ও ভাউচার তৈরি', 'Approve Salary & Generate Voucher')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Payslip Modal */}
      {selectedSlipForPrint && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 text-xs font-['Hind_Siliguri',sans-serif]">
            <div className="flex justify-between items-center pb-3 border-b mb-4 no-print">
              <h2 className="text-sm font-bold text-slate-900">
                {pickLang('অফিসিয়াল পে-স্লিপ প্রিন্ট প্রিভিউ', 'Official Payslip Print Preview')}
              </h2>
              <button onClick={() => setSelectedSlipForPrint(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="border border-slate-300 p-5 rounded-xl bg-slate-50/50 space-y-4">
              <SchoolHeader
                variant="compact"
                logoSize={42}
                title={`${pickLang('শিক্ষক বেতন রশিদ', 'Salary Pay Slip')} — ${selectedSlipForPrint.monthYear}`}
                subtitle={`${pickLang('ভাউচার নং:', 'Voucher No:')} ${selectedSlipForPrint.voucherNo} • ${pickLang('তারিখ:', 'Date:')} ${formatDateLocalized(selectedSlipForPrint.paymentDate, language)}`}
              />

              <div className="grid grid-cols-2 gap-2 text-[11px] bg-white p-2.5 rounded border border-slate-200">
                <div>
                  <span className="text-slate-500">{pickLang('শিক্ষকের নাম:', 'Teacher Name:')}</span>
                  <div className="font-bold text-slate-900">{selectedSlipForPrint.teacherName}</div>
                </div>
                <div>
                  <span className="text-slate-500">{pickLang('পদবি:', 'Designation:')}</span>
                  <div className="font-bold text-emerald-900">
                    {getDesignationLocalized(selectedSlipForPrint.designation, language)}
                  </div>
                </div>
              </div>

              <table className="w-full text-[11px] border-collapse bg-white border border-slate-200 rounded">
                <tbody>
                  <tr className="border-b">
                    <td className="p-2 font-medium text-slate-700">
                      {pickLang('১. মূল বেতন:', '1. Basic Salary:')}
                    </td>
                    <td className="p-2 text-right font-mono font-bold">
                      {formatMoneyLoc(selectedSlipForPrint.basicSalary)}
                    </td>
                  </tr>
                  <tr className="border-b bg-slate-50/50">
                    <td className="p-2 font-medium text-slate-700">
                      {pickLang('২. বাড়িভাড়া ভাতা:', '2. House Rent Allowance:')}
                    </td>
                    <td className="p-2 text-right font-mono font-semibold text-emerald-800">
                      +{formatMoneyLoc(selectedSlipForPrint.houseRent ?? 0)}
                    </td>
                  </tr>
                  <tr className="border-b bg-slate-50/50">
                    <td className="p-2 font-medium text-slate-700">
                      {pickLang('৩. চিকিৎসা ভাতা:', '3. Medical Allowance:')}
                    </td>
                    <td className="p-2 text-right font-mono font-semibold text-emerald-800">
                      +{formatMoneyLoc(selectedSlipForPrint.medicalAllowance ?? 0)}
                    </td>
                  </tr>
                  <tr className="border-b bg-emerald-50/30">
                    <td className="p-2 font-medium text-emerald-950 font-semibold">
                      {pickLang('৪. যাতায়াত ভাতা:', '4. Travel Allowance:')}
                    </td>
                    <td className="p-2 text-right font-mono font-bold text-emerald-800">
                      +{formatMoneyLoc(selectedSlipForPrint.travelAllowance ?? 0)}
                    </td>
                  </tr>
                  <tr className="border-b bg-slate-50/50">
                    <td className="p-2 font-medium text-slate-700">
                      {pickLang('৫. অন্যান্য ভাতা:', '5. Other Allowances:')}
                    </td>
                    <td className="p-2 text-right font-mono font-semibold text-emerald-800">
                      +{formatMoneyLoc(
                        selectedSlipForPrint.otherAllowance ??
                          Math.max(
                            0,
                            selectedSlipForPrint.allowances -
                              (selectedSlipForPrint.houseRent || 0) -
                              (selectedSlipForPrint.medicalAllowance || 0) -
                              (selectedSlipForPrint.travelAllowance || 0)
                          )
                      )}
                    </td>
                  </tr>
                  <tr className="border-b bg-slate-100 font-bold text-slate-900">
                    <td className="p-2">{pickLang('মোট বেতন:', 'Gross Salary:')}</td>
                    <td className="p-2 text-right font-mono text-sm">
                      {formatMoneyLoc(
                        selectedSlipForPrint.grossSalary ??
                          selectedSlipForPrint.basicSalary + selectedSlipForPrint.allowances
                      )}
                    </td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-2 font-medium text-rose-700">
                      {pickLang('৬. মোট কর্তন:', '6. Total Deductions:')}
                    </td>
                    <td className="p-2 text-right font-mono font-bold text-rose-700">
                      -{formatMoneyLoc(selectedSlipForPrint.deductions)}
                    </td>
                  </tr>
                  <tr className="bg-emerald-100/70 font-black text-emerald-950">
                    <td className="p-2.5 text-xs">
                      {pickLang('প্রদেয় ও পরিশোধিত নীট বেতন:', 'Net Disbursed Salary:')}
                    </td>
                    <td className="p-2.5 text-right font-mono text-base font-black text-emerald-900">
                      {formatMoneyLoc(selectedSlipForPrint.paidAmount)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="text-[10px] text-slate-500">
                {pickLang('পরিশোধের মাধ্যম:', 'Payment Method:')}{' '}
                <b className="uppercase">{getMethodLabel(selectedSlipForPrint.paymentMethod)}</b>{' '}
                {selectedSlipForPrint.remarks ? `(${selectedSlipForPrint.remarks})` : ''}
              </div>

              <div className="mt-6 flex justify-between items-end pt-6 text-[10px] text-slate-700 border-t border-dashed">
                <div className="text-center">
                  <div className="border-t border-slate-400 w-28 pt-1">
                    {pickLang('গ্রহীতা শিক্ষকের স্বাক্ষর', "Receiver's Signature")}
                  </div>
                </div>
                <HeadteacherSignatureBlock
                  signatureUrl={schoolInfo.headteacherSignatureUrl}
                  headteacherName={headteacherDisplayName}
                  designation={pickLang('প্রধান শিক্ষক', 'Headteacher')}
                  compact
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2 no-print">
              <button
                onClick={() => setSelectedSlipForPrint(null)}
                className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
              >
                {pickLang('বন্ধ করুন', 'Close')}
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4 text-amber-300" />
                <span>{pickLang('প্রিন্ট করুন', 'Print')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
