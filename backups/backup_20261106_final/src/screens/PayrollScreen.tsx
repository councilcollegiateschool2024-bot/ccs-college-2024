import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { TeacherSalaryPayment, Teacher, TeacherPermissions } from '../types';
import { OfficialLogo } from '../components/OfficialLogo';
import { SchoolHeader } from '../components/SchoolHeader';
import {
  Banknote,
  Plus,
  Printer,
  Search,
  CheckCircle2,
  FileSpreadsheet,
  X,
  CreditCard,
  Building,
  ShieldCheck,
  ShieldAlert,
  Users,
  Lock,
  Unlock,
  Edit2,
  Trash2,
  Check,
} from 'lucide-react';

export const PayrollScreen: React.FC = () => {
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
  } = useSchool();

  const [activeMainTab, setActiveMainTab] = useState<'payroll' | 'subaccounts'>('subaccounts');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDisburseModalOpen, setIsDisburseModalOpen] = useState<boolean>(false);
  const [selectedSlipForPrint, setSelectedSlipForPrint] = useState<TeacherSalaryPayment | null>(null);

  // Teacher Sub-account Form State
  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [teacherNameBn, setTeacherNameBn] = useState('');
  const [teacherNameEn, setTeacherNameEn] = useState('');
  const [teacherPhone, setTeacherPhone] = useState('017');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherDesignation, setTeacherDesignation] = useState('সহকারী শিক্ষক (Assistant Teacher)');
  const [teacherBasicSalary, setTeacherBasicSalary] = useState(25000);
  const [teacherHouseRent, setTeacherHouseRent] = useState(5000);
  const [teacherMedical, setTeacherMedical] = useState(1500);
  const [teacherDeductions, setTeacherDeductions] = useState(500);
  const [teacherRole, setTeacherRole] = useState<'teacher' | 'assistant_headteacher'>('teacher');
  const [permissions, setPermissions] = useState<TeacherPermissions>({
    canMarkAttendance: true,
    canInputMarks: true,
    canCollectFees: false,
    canManageSchedule: false,
  });

  // Disbursement Form State
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(teachers[0]?.id || '');
  const [monthYear, setMonthYear] = useState<string>('October 2026');
  const [paidAmount, setPaidAmount] = useState<number>(
    teachers[0]
      ? teachers[0].basicSalary + teachers[0].houseRent + teachers[0].medicalAllowance - teachers[0].deductions
      : 35000
  );
  const [paymentMethod, setPaymentMethod] = useState<'bank' | 'cash' | 'bkash'>('bank');
  const [remarks, setRemarks] = useState<string>('Agrani Bank Ranisankail Branch');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const selectedTeacher = teachers.find((t) => t.id === selectedTeacherId);

  const handleTeacherChange = (tId: string) => {
    setSelectedTeacherId(tId);
    const teacher = teachers.find((t) => t.id === tId);
    if (teacher) {
      const net =
        teacher.basicSalary +
        teacher.houseRent +
        teacher.medicalAllowance +
        teacher.otherAllowance -
        teacher.deductions;
      setPaidAmount(net);
    }
  };

  const handleOpenAddTeacher = () => {
    setEditingTeacherId(null);
    setTeacherNameBn('');
    setTeacherNameEn('');
    setTeacherPhone('017');
    setTeacherEmail('');
    setTeacherDesignation('সহকারী শিক্ষক (Assistant Teacher)');
    setTeacherBasicSalary(25000);
    setTeacherHouseRent(5000);
    setTeacherMedical(1500);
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
    setTeacherNameBn(tch.nameBangla);
    setTeacherNameEn(tch.nameEnglish);
    setTeacherPhone(tch.mobile || tch.phone || '');
    setTeacherEmail(tch.email);
    setTeacherDesignation(tch.designation);
    setTeacherBasicSalary(tch.basicSalary);
    setTeacherHouseRent(tch.houseRent);
    setTeacherMedical(tch.medicalAllowance);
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
    if (!teacherNameBn.trim()) {
      alert('শিক্ষকের নাম অবশ্যই লিখতে হবে!');
      return;
    }

    if (editingTeacherId) {
      const res = updateTeacher(editingTeacherId, {
        nameBangla: teacherNameBn.trim(),
        nameEnglish: teacherNameEn.trim() || teacherNameBn.trim(),
        mobile: teacherPhone.trim(),
        phone: teacherPhone.trim(),
        email: teacherEmail.trim(),
        designation: teacherDesignation.trim(),
        basicSalary: Number(teacherBasicSalary),
        houseRent: Number(teacherHouseRent),
        medicalAllowance: Number(teacherMedical),
        deductions: Number(teacherDeductions),
        role: teacherRole,
        permissions,
      });

      if (res.success) {
        setIsTeacherModalOpen(false);
        setToastMessage(res.message);
        setTimeout(() => setToastMessage(null), 4000);
      } else {
        alert(res.message);
      }
    } else {
      const res = addTeacher({
        nameBangla: teacherNameBn.trim(),
        nameEnglish: teacherNameEn.trim() || teacherNameBn.trim(),
        mobile: teacherPhone.trim(),
        phone: teacherPhone.trim(),
        email: teacherEmail.trim() || `teacher_${Date.now()}@ccs.edu.bd`,
        designation: teacherDesignation.trim(),
        department: 'General',
        basicSalary: Number(teacherBasicSalary),
        houseRent: Number(teacherHouseRent),
        medicalAllowance: Number(teacherMedical),
        otherAllowance: 0,
        deductions: Number(teacherDeductions),
        bankAccountNo: 'Agrani Bank Ranisankail',
        role: teacherRole,
        permissions,
        isSubAccountDisabled: false,
      });

      if (res.success) {
        setIsTeacherModalOpen(false);
        setToastMessage(res.message);
        setTimeout(() => setToastMessage(null), 4000);
      } else {
        alert(res.message);
      }
    }
  };

  const handleToggleDisabled = (teacherId: string) => {
    if (currentRole !== 'headteacher') {
      alert('শুধুমাত্র প্রধান শিক্ষক সাব-অ্যাকাউন্ট নিষ্ক্রিয় বা সক্রিয় করতে পারেন।');
      return;
    }
    const tch = teachers.find((t) => t.id === teacherId);
    const newDisable = !tch?.isSubAccountDisabled;
    const res = toggleTeacherStatus(teacherId, newDisable);
    if (res.success) {
      setToastMessage(res.message);
      setTimeout(() => setToastMessage(null), 4000);
    } else {
      alert(res.message);
    }
  };

  const handleDeleteTeacher = (teacherId: string, name: string) => {
    if (currentRole !== 'headteacher') {
      alert('শুধুমাত্র প্রধান শিক্ষক সাব-অ্যাকাউন্ট মুছতে পারেন।');
      return;
    }
    if (confirm(`আপনি কি নিশ্চিত যে "${name}"-এর সাব-অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলতে চান?`)) {
      const res = deleteTeacher(teacherId);
      if (res.success) {
        setToastMessage(res.message);
        setTimeout(() => setToastMessage(null), 4000);
      } else {
        alert(res.message);
      }
    }
  };

  const handleDisburseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeacher) return;

    const allowances =
      selectedTeacher.houseRent + selectedTeacher.medicalAllowance + selectedTeacher.otherAllowance;
    const netPayable = selectedTeacher.basicSalary + allowances - selectedTeacher.deductions;

    const voucher = disburseSalary({
      teacherId: selectedTeacher.id,
      teacherName: selectedTeacher.nameBangla,
      designation: selectedTeacher.designation,
      monthYear,
      paymentDate: new Date().toISOString().split('T')[0],
      basicSalary: selectedTeacher.basicSalary,
      allowances,
      deductions: selectedTeacher.deductions,
      netPayable,
      paidAmount,
      paymentMethod,
      status: paidAmount >= netPayable ? 'paid' : 'partial',
      remarks,
    });

    setIsDisburseModalOpen(false);
    setSelectedSlipForPrint(voucher);
    setToastMessage(`ভাউচার #${voucher.voucherNo} তৈরি ও বেতন বিতরণ সফল হয়েছে!`);
    setTimeout(() => setToastMessage(null), 4000);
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

  const totalDisbursed = salaryPayments.reduce((sum, p) => sum + p.paidAmount, 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-800" />
            <span>শিক্ষক অ্যাকাউন্ট ও পে-রোল ব্যবস্থাপনা (Teachers & Payroll)</span>
          </h1>
          <p className="text-xs text-slate-500">
            কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ • সাব-অ্যাকাউন্ট ও অ্যাক্সেস কন্ট্রোল • বেতন পে-স্লিপ
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {currentRole === 'headteacher' && (
            <>
              {activeMainTab === 'subaccounts' ? (
                <button
                  onClick={handleOpenAddTeacher}
                  className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-4 h-4 text-amber-300" />
                  <span>নতুন শিক্ষক সাব-অ্যাকাউন্ট তৈরি</span>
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
      {currentRole !== 'headteacher' && (
        <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs flex items-center gap-2 shadow-xs no-print">
          <ShieldAlert className="w-4 h-4 text-amber-700 flex-shrink-0" />
          <span>
            নিরাপত্তা সতর্কতা: শুধুমাত্র প্রধান শিক্ষক (Md. Sohel Rana) সাব-অ্যাকাউন্ট তৈরি, পারমিশন পরিবর্তন বা শিডিউল সেটিংস হালনাগাদ করতে পারেন।
          </span>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs flex items-center gap-2 shadow-xs no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 no-print">
        <button
          onClick={() => setActiveMainTab('subaccounts')}
          className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeMainTab === 'subaccounts'
              ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>শিক্ষক সাব-অ্যাকাউন্ট ও পারমিশন (Sub-accounts & Access)</span>
        </button>

        <button
          onClick={() => setActiveMainTab('payroll')}
          className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeMainTab === 'payroll'
              ? 'border-emerald-800 text-emerald-900 bg-emerald-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Banknote className="w-4 h-4" />
          <span>বেতন বিতরণ ও পে-স্লিপ ভাউচার (Salary & Payslips)</span>
        </button>
      </div>

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">মোট শিক্ষক সংখ্যা</span>
          <div className="text-2xl font-black text-slate-900 font-mono mt-1">
            {teachers.length} জন
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            সক্রিয় অ্যাকাউন্ট: {teachers.filter((t) => !t.isSubAccountDisabled).length} জন
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">মাসিক প্রদেয় বেতন বাজেট</span>
          <div className="text-2xl font-black text-emerald-800 font-mono mt-1">
            ৳{teachers.reduce((sum, t) => sum + (t.basicSalary + t.houseRent + t.medicalAllowance + t.otherAllowance - t.deductions), 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">ভাতা ও সুবিধাদিসহ মোট পে-রোল</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">মোট পরিশোধিত ভাউচার</span>
          <div className="text-2xl font-black text-slate-900 font-mono mt-1">
            ৳{totalDisbursed.toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-1">
            ভাউচার সংখ্যা: {salaryPayments.length} টি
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
                placeholder="শিক্ষকের নাম, পদবি বা মোবাইল..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium">
              মোট তালিকাভুক্ত শিক্ষক: <b>{filteredTeachers.length}</b> জন
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                <tr>
                  <th className="p-3">শিক্ষক বিবরণ ও পদবি</th>
                  <th className="p-3">যোগাযোগ</th>
                  <th className="p-3 text-right">মূল বেতন ও মোট ভাতা</th>
                  <th className="p-3 text-center">অনুমোদিত পারমিশনসমূহ</th>
                  <th className="p-3 text-center">সাব-অ্যাকাউন্ট স্থিতি</th>
                  {currentRole === 'headteacher' && <th className="p-3 text-right">অ্যাকশন</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTeachers.map((tch) => {
                  const netSalary =
                    tch.basicSalary + tch.houseRent + tch.medicalAllowance + tch.otherAllowance - tch.deductions;
                  const perms = tch.permissions || {
                    canMarkAttendance: true,
                    canInputMarks: true,
                    canCollectFees: false,
                    canManageSchedule: false,
                  };

                  return (
                    <tr
                      key={tch.id}
                      className={`hover:bg-slate-50 ${tch.isSubAccountDisabled ? 'bg-slate-100/70 opacity-60' : ''}`}
                    >
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{tch.nameBangla}</div>
                        <div className="text-[11px] text-slate-500">{tch.nameEnglish}</div>
                        <div className="text-[10px] font-semibold text-emerald-800">
                          {tch.designation} {tch.role === 'headteacher' ? '★' : ''}
                        </div>
                      </td>

                      <td className="p-3 font-mono">
                        <div className="text-slate-800">{tch.mobile || tch.phone}</div>
                        <div className="text-[10px] text-slate-500">{tch.email}</div>
                      </td>

                      <td className="p-3 text-right font-mono">
                        <div className="font-bold text-slate-900">৳{netSalary.toLocaleString()}</div>
                        <div className="text-[10px] text-slate-500">বেসিক: ৳{tch.basicSalary.toLocaleString()}</div>
                      </td>

                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1 flex-wrap max-w-xs mx-auto">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              perms.canMarkAttendance
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            হাজিরা
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              perms.canInputMarks
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            নম্বর এন্ট্রি
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              perms.canCollectFees
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            ফি কালেকশন
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              perms.canManageSchedule
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            রুটিন
                          </span>
                        </div>
                      </td>

                      <td className="p-3 text-center">
                        {tch.isSubAccountDisabled ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                            নিষ্ক্রিয় (Disabled)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            সক্রিয় (Active)
                          </span>
                        )}
                      </td>

                      {currentRole === 'headteacher' && (
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEditTeacher(tch)}
                              title="তথ্য ও পারমিশন সম্পাদনা"
                              className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            {tch.role !== 'headteacher' && (
                              <>
                                <button
                                  onClick={() => handleToggleDisabled(tch.id)}
                                  title={tch.isSubAccountDisabled ? 'অ্যাকাউন্ট সক্রিয় করুন' : 'অ্যাকাউন্ট নিষ্ক্রিয় করুন'}
                                  className={`p-1.5 rounded-lg ${
                                    tch.isSubAccountDisabled
                                      ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800'
                                      : 'bg-amber-100 hover:bg-amber-200 text-amber-800'
                                  }`}
                                >
                                  {tch.isSubAccountDisabled ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                  onClick={() => handleDeleteTeacher(tch.id, tch.nameBangla)}
                                  title="অ্যাকাউন্ট মুছে ফেলুন"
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
                placeholder="ভাউচার নং বা শিক্ষকের নাম..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-emerald-600"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium">
              সর্বশেষ ভাউচার তালিকা
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                <tr>
                  <th className="p-3 w-32">ভাউচার নম্বর</th>
                  <th className="p-3">শিক্ষক ও পদবি</th>
                  <th className="p-3">মাস ও বছর</th>
                  <th className="p-3 text-right">মূল বেতন</th>
                  <th className="p-3 text-right">ভাতা ও সুবিধা</th>
                  <th className="p-3 text-right">কর্তন</th>
                  <th className="p-3 text-right font-bold text-slate-900">পরিশোধিত অর্থ</th>
                  <th className="p-3 text-center">মাধ্যম</th>
                  <th className="p-3 text-center">স্থিতি</th>
                  <th className="p-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="p-3 font-mono font-bold text-emerald-900">{p.voucherNo}</td>
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{p.teacherName}</div>
                      <div className="text-[11px] text-slate-500">{p.designation}</div>
                    </td>
                    <td className="p-3 font-semibold text-slate-700">{p.monthYear}</td>
                    <td className="p-3 text-right font-mono text-slate-600">৳{p.basicSalary.toLocaleString()}</td>
                    <td className="p-3 text-right font-mono text-emerald-800">৳{p.allowances.toLocaleString()}</td>
                    <td className="p-3 text-right font-mono text-rose-600">৳{p.deductions.toLocaleString()}</td>
                    <td className="p-3 text-right font-mono font-bold text-slate-900">৳{p.paidAmount.toLocaleString()}</td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-slate-100 uppercase">
                        {p.paymentMethod}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          p.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {p.status === 'paid' ? 'পরিশোধিত' : 'আংশিক'}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => setSelectedSlipForPrint(p)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold flex items-center gap-1 border border-slate-300 ml-auto"
                      >
                        <Printer className="w-3.5 h-3.5 text-emerald-800" />
                        <span>পে-স্লিপ</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                  {editingTeacherId ? 'শিক্ষক সাব-অ্যাকাউন্ট ও পারমিশন সম্পাদনা' : 'নতুন শিক্ষক সাব-অ্যাকাউন্ট তৈরি'}
                </span>
              </h2>
              <button onClick={() => setIsTeacherModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTeacher} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">শিক্ষকের নাম (বাংলা)*</label>
                  <input
                    type="text"
                    required
                    value={teacherNameBn}
                    onChange={(e) => setTeacherNameBn(e.target.value)}
                    placeholder="উদা: মোঃ আরিফুল ইসলাম"
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">শিক্ষকের নাম (English)</label>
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
                  <label className="block text-slate-700 font-semibold mb-1">মোবাইল নম্বর*</label>
                  <input
                    type="text"
                    required
                    value={teacherPhone}
                    onChange={(e) => setTeacherPhone(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">ইমেইল / ইউজারনেম</label>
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
                  <label className="block text-slate-700 font-semibold mb-1">পদবি (Designation)*</label>
                  <input
                    type="text"
                    required
                    value={teacherDesignation}
                    onChange={(e) => setTeacherDesignation(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-medium"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">সিস্টেম রোল (Role)*</label>
                  <select
                    value={teacherRole}
                    onChange={(e) => setTeacherRole(e.target.value as any)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="teacher">সহকারী শিক্ষক (Teacher)</option>
                    <option value="assistant_headteacher">সহকারী প্রধান শিক্ষক (Assistant Headteacher)</option>
                  </select>
                </div>
              </div>

              {/* Salary Fields */}
              <div className="p-3 bg-slate-50 border rounded-xl space-y-2">
                <div className="font-bold text-slate-800 text-xs">বেতন ও স্কেল কাঠামো (Salary Structure)</div>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 font-bold mb-0.5">মূল বেতন</label>
                    <input
                      type="number"
                      min="0"
                      value={teacherBasicSalary}
                      onChange={(e) => setTeacherBasicSalary(Number(e.target.value))}
                      className="w-full p-1.5 border border-slate-300 rounded font-mono font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 font-bold mb-0.5">বাড়ি ভাড়া</label>
                    <input
                      type="number"
                      min="0"
                      value={teacherHouseRent}
                      onChange={(e) => setTeacherHouseRent(Number(e.target.value))}
                      className="w-full p-1.5 border border-slate-300 rounded font-mono font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 font-bold mb-0.5">চিকিৎসা ভাতা</label>
                    <input
                      type="number"
                      min="0"
                      value={teacherMedical}
                      onChange={(e) => setTeacherMedical(Number(e.target.value))}
                      className="w-full p-1.5 border border-slate-300 rounded font-mono font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 font-bold mb-0.5">কর্তন (Deductions)</label>
                    <input
                      type="number"
                      min="0"
                      value={teacherDeductions}
                      onChange={(e) => setTeacherDeductions(Number(e.target.value))}
                      className="w-full p-1.5 border border-slate-300 rounded font-mono font-bold text-xs text-rose-600"
                    />
                  </div>
                </div>
              </div>

              {/* Custom Access Control Permissions */}
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-emerald-950 text-xs">
                  <ShieldCheck className="w-4 h-4 text-emerald-800" />
                  <span>অ্যাক্সেস পারমিশন নির্ধারণ (Module Permissions)</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2 p-2 bg-white rounded border border-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permissions.canMarkAttendance}
                      onChange={(e) => setPermissions({ ...permissions, canMarkAttendance: e.target.checked })}
                      className="rounded text-emerald-700"
                    />
                    <span className="font-semibold text-slate-800">হাজিরা গ্রহণ (Attendance)</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 bg-white rounded border border-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permissions.canInputMarks}
                      onChange={(e) => setPermissions({ ...permissions, canInputMarks: e.target.checked })}
                      className="rounded text-emerald-700"
                    />
                    <span className="font-semibold text-slate-800">নম্বর এন্ট্রি (Marks Entry)</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 bg-white rounded border border-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permissions.canCollectFees}
                      onChange={(e) => setPermissions({ ...permissions, canCollectFees: e.target.checked })}
                      className="rounded text-emerald-700"
                    />
                    <span className="font-semibold text-slate-800">ফি কালেকশন (Fee Collection)</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 bg-white rounded border border-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permissions.canManageSchedule}
                      onChange={(e) => setPermissions({ ...permissions, canManageSchedule: e.target.checked })}
                      className="rounded text-emerald-700"
                    />
                    <span className="font-semibold text-slate-800">রুটিন পরিচালনা (Routines)</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsTeacherModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold"
                >
                  সংরক্ষণ করুন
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
                <span>শিক্ষক মাসিক বেতন প্রদান ভাউচার (Salary Disbursement)</span>
              </h2>
              <button onClick={() => setIsDisburseModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <form onSubmit={handleDisburseSubmit} className="space-y-3.5">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">শিক্ষক নির্বাচন করুন*</label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => handleTeacherChange(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nameBangla} — {t.designation}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">মাস ও বছর*</label>
                  <input
                    type="text"
                    required
                    value={monthYear}
                    onChange={(e) => setMonthYear(e.target.value)}
                    placeholder="October 2026"
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">পরিশোধের মাধ্যম*</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="bank">অগ্রণী ব্যাংক ট্রান্সফার (Bank)</option>
                    <option value="cash">নগদ ক্যাশ (Cash)</option>
                    <option value="bkash">বিকাশ (bKash 01324221733)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">পরিশোধিত টাকার পরিমাণ (BDT)*</label>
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
                <label className="block text-slate-700 font-semibold mb-1">ব্যাংক বিবরণী বা মন্তব্য</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="উদা: Agrani Bank Ranisankail Branch"
                  className="w-full p-2 border border-slate-300 rounded-lg font-medium"
                />
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDisburseModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold"
                >
                  বেতন অনুমোদন ও ভাউচার তৈরি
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
              <h2 className="text-sm font-bold text-slate-900">অফিসিয়াল পে-স্লিপ প্রিন্ট প্রিভিউ</h2>
              <button onClick={() => setSelectedSlipForPrint(null)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            {/* Official Payslip Printable Document */}
            <div className="border border-slate-300 p-5 rounded-xl bg-slate-50/50 space-y-4">
              <SchoolHeader
                variant="compact"
                logoSize={42}
                title={`শিক্ষক বেতন রশিদ (Salary Pay Slip) — ${selectedSlipForPrint.monthYear}`}
                subtitle={`ভাউচার নং: ${selectedSlipForPrint.voucherNo} • পরিশোধের তারিখ: ${selectedSlipForPrint.paymentDate}`}
              />

              <div className="grid grid-cols-2 gap-2 text-[11px] bg-white p-2.5 rounded border border-slate-200">
                <div>
                  <span className="text-slate-500">শিক্ষকের নাম:</span>
                  <div className="font-bold text-slate-900">{selectedSlipForPrint.teacherName}</div>
                </div>
                <div>
                  <span className="text-slate-500">পদবি:</span>
                  <div className="font-bold text-emerald-900">{selectedSlipForPrint.designation}</div>
                </div>
              </div>

              <table className="w-full text-[11px] border-collapse bg-white border border-slate-200 rounded">
                <tbody>
                  <tr className="border-b">
                    <td className="p-2 font-medium text-slate-700">মূল বেতন (Basic Salary):</td>
                    <td className="p-2 text-right font-mono font-bold">
                      ৳{selectedSlipForPrint.basicSalary.toLocaleString()}
                    </td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-2 font-medium text-slate-700">বাড়ি ভাড়া ও সুবিধাসমূহ (Allowances):</td>
                    <td className="p-2 text-right font-mono font-bold text-emerald-800">
                      +৳{selectedSlipForPrint.allowances.toLocaleString()}
                    </td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-2 font-medium text-slate-700">কর্তনসমূহ (Deductions):</td>
                    <td className="p-2 text-right font-mono font-bold text-rose-700">
                      -৳{selectedSlipForPrint.deductions.toLocaleString()}
                    </td>
                  </tr>
                  <tr className="bg-emerald-50/70 font-bold text-emerald-950">
                    <td className="p-2">সর্বমোট প্রদেয় ও পরিশোধিত অর্থ (Net Disbursed):</td>
                    <td className="p-2 text-right font-mono text-sm">
                      ৳{selectedSlipForPrint.paidAmount.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="text-[10px] text-slate-500">
                পরিশোধের মাধ্যম: <b className="uppercase">{selectedSlipForPrint.paymentMethod}</b> ({selectedSlipForPrint.remarks})
              </div>

              <div className="mt-6 flex justify-between items-end pt-6 text-[10px] text-slate-700 border-t border-dashed">
                <div className="text-center">
                  <div className="border-t border-slate-400 w-28 pt-1">গ্রহীতা শিক্ষকের স্বাক্ষর</div>
                </div>
                <div className="text-center">
                  <div className="font-serif font-bold text-slate-900">
                    {schoolInfo.headteacherNameEnglish} ({schoolInfo.headteacherNameBangla})
                  </div>
                  <div className="border-t border-slate-400 w-44 pt-1 font-semibold">
                    প্রধান শিক্ষক (Headteacher)
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2 no-print">
              <button
                onClick={() => setSelectedSlipForPrint(null)}
                className="px-4 py-2 border rounded-lg text-slate-600 font-bold"
              >
                বন্ধ করুন
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4 text-amber-300" />
                <span>প্রিন্ট করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
