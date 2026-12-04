import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import { Teacher } from '../types';
import { AccountSecurityScreen } from './AccountSecurityScreen';
import { CreateAccountModal } from '../components/auth/CreateAccountModal';
import { DeleteAssistantTeacherModal } from '../components/auth/DeleteAssistantTeacherModal';
import { UserAvatar } from '../components/common/UserAvatar';
import {
  resolveStudentAccountStatus,
  resolveTeacherAccountStatus,
  isHeadteacherEntity,
} from '../utils/accountStatusUtils';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  getDesignationLocalized,
  getRoleLabelLocalized,
  localizeServerMessage,
} from '../data/translations';
import {
  ShieldCheck,
  Users,
  Lock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  GraduationCap,
  Briefcase,
  Smartphone,
  Layers,
  Trash2,
  Search,
  Check,
  X,
  UserPlus,
  UserCheck,
  Clock,
  User,
  UserX,
} from 'lucide-react';
import { VerticalMenuBox, VerticalMenuItem } from '../components/common/VerticalMenuBox';
import { ConfirmRejectModal } from '../components/common/ConfirmRejectModal';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface AccountManagementScreenProps {
  initialTab?:
    | 'security'
    | 'pending_registrations'
    | 'teacher_staff'
    | 'student_guardian'
    | 'permissions'
    | 'delete_assistant_teachers';
  onBack?: () => void;
}

export const AccountManagementScreen: React.FC<AccountManagementScreenProps> = ({
  initialTab,
  onBack,
}) => {
  const {
    currentRole,
    teachers,
    teacherAccounts,
    staffMembers,
    students,
    activeStatusSummary,
    schoolInfo,
    language,
    classes,
    accountStatuses,
    deletedAccounts,
    updateAccountStatus,
    deleteAccountArchival,
    deleteTeacher,
    deleteStaffMember,
    deleteAssistantTeacherAccount,
    deleteAllAssistantTeachers,
    requestAssistantDeletionOtp,
    pendingRegistrations = [],
    approveRegistration,
    rejectRegistration,
    pickLang,
    formatNumLoc,
    formatDateLoc,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<
    | 'security'
    | 'pending_registrations'
    | 'teacher_staff'
    | 'student_guardian'
    | 'permissions'
    | 'delete_assistant_teachers'
  >(initialTab || 'security');

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const [deleteAssistantTeacherModal, setDeleteAssistantTeacherModal] = useState<{
    isOpen: boolean;
    teacher: Teacher | null;
  }>({ isOpen: false, teacher: null });

  const [assistantTeacherSearchTerm, setAssistantTeacherSearchTerm] = useState('');
  const [assistantStatusFilter, setAssistantStatusFilter] = useState<'all' | 'active' | 'inactive' | 'deleted'>('all');
  const [confirmDeleteAllAssistants, setConfirmDeleteAllAssistants] = useState(false);
  const [isDeletingAllAssistants, setIsDeletingAllAssistants] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Student accounts management filters
  const [selectedStudentClass, setSelectedStudentClass] = useState<string>('all');
  const [selectedStudentSection, setSelectedStudentSection] = useState<string>('all');
  const [studentSearchTerm, setStudentSearchTerm] = useState<string>('');

  // Pending Registrations Filter & Modal State
  const [regStatusFilter, setRegStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [regTypeFilter, setRegTypeFilter] = useState<'all' | 'teacher' | 'staff' | 'student' | 'guardian'>('all');
  const [regSearchTerm, setRegSearchTerm] = useState<string>('');
  const [processingRegId, setProcessingRegId] = useState<string | null>(null);
  const [showCreateAccountModal, setShowCreateAccountModal] = useState<boolean>(false);

  const [approveConfirmModal, setApproveConfirmModal] = useState<{
    isOpen: boolean;
    registrationId: string;
    applicantName: string;
    isReapprove: boolean;
  } | null>(null);

  const [pendingConfirmRejectReg, setPendingConfirmRejectReg] = useState<{
    registrationId: string;
    applicantName: string;
    accountType: string;
  } | null>(null);
  const [isRejectingReg, setIsRejectingReg] = useState(false);

  // Account Soft-Delete / Archival Modal State
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    type: 'student' | 'teacher';
    id: string;
    name: string;
    reason: string;
  } | null>(null);

  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<{
    type: 'teacher' | 'staff';
    id: string;
    name: string;
  } | null>(null);
  const [isPermanentDeleting, setIsPermanentDeleting] = useState(false);

  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showFeedback = (type: 'success' | 'error', rawMessage: string) => {
    setActionFeedback({ type, message: localizeServerMessage(rawMessage, language) });
    setTimeout(() => setActionFeedback(null), 6000);
  };

  // Modules Permission Matrix Definition
  const MODULES_MATRIX = [
    {
      id: '1',
      nameBn: '১. প্রোফাইল ব্যবস্থাপনা',
      nameEn: '1. Profile Management',
      headteacher: true,
      assistant_headteacher: true,
      teacher: true,
      staff: true,
      student: true,
      guardian: true,
      notesBn: 'শিক্ষক/স্টাফ ও শিক্ষার্থী প্রোফাইল, সার্টিফিকেট ও নথিপত্র ভিউ',
      notesEn: 'Teacher/staff & student profiles, certificates, and document view',
    },
    {
      id: '2',
      nameBn: '২. হাজিরা ব্যবস্থাপনা',
      nameEn: '2. Attendance Management',
      headteacher: true,
      assistant_headteacher: true,
      teacher: true,
      staff: true,
      student: true,
      guardian: true,
      notesBn: 'দৈনিক ও মাসিক হাজিরা, দেরি ও অনুপস্থিতি রিপোর্ট, ছুটি আবেদন',
      notesEn: 'Daily & monthly attendance, late/absence reports, and leave requests',
    },
    {
      id: '3',
      nameBn: '৩. ফি আদায় ও বেতন ব্যবস্থাপনা',
      nameEn: '3. Fee & Salary Management',
      headteacher: true,
      assistant_headteacher: false,
      teacher: false,
      staff: true,
      student: false,
      guardian: true,
      notesBn: 'ফি আদায় রসিদ, বকেয়া তালিকা, শিক্ষক বেতন ও অগ্রিম',
      notesEn: 'Fee collection receipts, dues list, teacher payroll & advances',
    },
    {
      id: '4',
      nameBn: '৪. পরীক্ষা ও ফলাফল',
      nameEn: '4. Examination & Results',
      headteacher: true,
      assistant_headteacher: true,
      teacher: true,
      staff: false,
      student: true,
      guardian: true,
      notesBn: 'পরীক্ষার নম্বর এন্ট্রি, মার্কশিট, ট্যাবুলেশন শিট ও প্রত্যয়ন',
      notesEn: 'Marks entry, marksheets, tabulation sheets, and certificates',
    },
    {
      id: '5',
      nameBn: '৫. ভর্তি ও ক্লাস রুটিন',
      nameEn: '5. Admission & Routine',
      headteacher: true,
      assistant_headteacher: true,
      teacher: true,
      staff: true,
      student: true,
      guardian: true,
      notesBn: 'ভর্তি আবেদন, নথি যাচাই, ক্লাস ও পরীক্ষার রুটিন শিডিউলার',
      notesEn: 'Admission applications, document review, class & exam routine scheduler',
    },
    {
      id: '6',
      nameBn: '৬. পরীক্ষার ক্যালেন্ডার ও ছুটি',
      nameEn: '6. Calendar & Leave',
      headteacher: true,
      assistant_headteacher: true,
      teacher: true,
      staff: true,
      student: true,
      guardian: true,
      notesBn: 'পরীক্ষার সময়সূচি ক্যালেন্ডার, সরকারি ছুটি ও ছুটির আবেদন অনুমোদন',
      notesEn: 'Exam calendar, public holidays, and leave request approvals',
    },
    {
      id: '7',
      nameBn: '৭. ব্যাকআপ ও রিস্টোর',
      nameEn: '7. Backup & Restore',
      headteacher: true,
      assistant_headteacher: false,
      teacher: false,
      staff: false,
      student: false,
      guardian: false,
      notesBn: 'পাসওয়ার্ড সুরক্ষিত দৈনিক/সাপ্তাহিক ব্যাকআপ ও রিস্টোর',
      notesEn: 'Password-protected daily/weekly backup and restore',
    },
    {
      id: '8',
      nameBn: '৮. সেটিংস ও শিক্ষাবর্ষ',
      nameEn: '8. School Settings',
      headteacher: true,
      assistant_headteacher: true,
      teacher: false,
      staff: false,
      student: false,
      guardian: false,
      notesBn: 'সেশন শিক্ষাবর্ষ, বিষয় বরাদ্দ, স্কুল সময় ও ফি কাঠামো নীতিমালা',
      notesEn: 'Academic sessions, subject assignments, school schedule & fee policies',
    },
    {
      id: '9',
      nameBn: '৯. লগইন ও অ্যাকাউন্ট ব্যবস্থাপনা',
      nameEn: '9. Accounts & Security',
      headteacher: true,
      assistant_headteacher: false,
      teacher: false,
      staff: false,
      student: false,
      guardian: false,
      notesBn: 'প্রধান শিক্ষক মোবাইল/পাসওয়ার্ড রিকভারি ও শিক্ষক অ্যাকাউন্ট কন্ট্রোল',
      notesEn: 'Headteacher mobile/password recovery and teacher account control',
    },
  ];

  const filteredTeachers = teachers.filter((t) => {
    const q = searchTerm.toLowerCase();
    return (
      !q ||
      t.nameBangla.toLowerCase().includes(q) ||
      t.nameEnglish.toLowerCase().includes(q) ||
      t.mobile.includes(searchTerm) ||
      t.employeeId.toLowerCase().includes(q)
    );
  });

  const filteredStaffMembers = staffMembers.filter((stf) => {
    const q = searchTerm.toLowerCase();
    return (
      !q ||
      stf.nameBangla.toLowerCase().includes(q) ||
      stf.nameEnglish.toLowerCase().includes(q) ||
      stf.mobile.includes(searchTerm) ||
      stf.employeeId.toLowerCase().includes(q) ||
      stf.designation.toLowerCase().includes(q)
    );
  });

  // Registered Assistant Teachers List (Strictly Excluding Headteacher Md. Sohel Rana)
  const assistantTeachersList = teachers.filter((t) => {
    const isHead =
      t.role === 'headteacher' ||
      t.employeeId === 'CCS-EMP-001' ||
      t.nameBangla.includes('সোহেল রানা') ||
      (t.nameEnglish && t.nameEnglish.toLowerCase().includes('sohel rana')) ||
      t.mobile.replace(/[^0-9]/g, '') === '01324221733';
    return !isHead;
  });

  const filteredAssistantTeachers = assistantTeachersList.filter((t) => {
    const statusObj = accountStatuses[t.id] || accountStatuses[t.employeeId];
    const isDeleted = statusObj?.status === 'deleted' || t.accountDeleted === true;
    const isInactive = statusObj?.status === 'inactive' || t.isSubAccountDisabled || t.status === 'inactive';
    const currentStatus = isDeleted ? 'deleted' : isInactive ? 'inactive' : 'active';

    if (assistantStatusFilter !== 'all' && currentStatus !== assistantStatusFilter) {
      return false;
    }

    if (!assistantTeacherSearchTerm.trim()) return true;

    const term = assistantTeacherSearchTerm.toLowerCase();
    return (
      t.nameBangla.toLowerCase().includes(term) ||
      t.nameEnglish.toLowerCase().includes(term) ||
      t.mobile.includes(term) ||
      t.employeeId.toLowerCase().includes(term) ||
      t.designation.toLowerCase().includes(term)
    );
  });

  // Registrations metrics & filtering
  const pendingCount = (pendingRegistrations || []).filter((r) => r.status === 'pending').length;
  const approvedCount = (pendingRegistrations || []).filter((r) => r.status === 'approved').length;
  const rejectedCount = (pendingRegistrations || []).filter((r) => r.status === 'rejected').length;
  const totalRegistrations = (pendingRegistrations || []).length;

  const filteredRegistrations = (pendingRegistrations || []).filter((reg) => {
    const matchesStatus = regStatusFilter === 'all' || reg.status === regStatusFilter;
    const matchesType = regTypeFilter === 'all' || reg.accountType === regTypeFilter;
    const q = regSearchTerm.toLowerCase();
    const matchesSearch =
      !q ||
      reg.name.toLowerCase().includes(q) ||
      reg.mobile.includes(regSearchTerm) ||
      (reg.email && reg.email.toLowerCase().includes(q)) ||
      (reg.designation && reg.designation.toLowerCase().includes(q)) ||
      (reg.studentId && reg.studentId.toLowerCase().includes(q)) ||
      (reg.linkedStudentName && reg.linkedStudentName.toLowerCase().includes(q));
    return matchesStatus && matchesType && matchesSearch;
  });

  const handleConfirmApproveRegistration = async () => {
    if (!approveConfirmModal) return;
    const regId = approveConfirmModal.registrationId;
    setApproveConfirmModal(null);
    setProcessingRegId(regId);
    const res = await approveRegistration(regId);
    setProcessingRegId(null);
    if (res.success) {
      showFeedback('success', res.message || pickLang('আবেদন অনুমোদিত হয়েছে।', 'Registration approved.'));
    } else {
      showFeedback('error', res.error || pickLang('অনুমোদনে সমস্যা হয়েছে।', 'Approval failed.'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-indigo-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <SubPageBackButton onBack={onBack} tone="dark" />
          <div className="p-3 bg-indigo-600/30 border border-indigo-500/40 rounded-xl text-indigo-300">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                {pickLang('মডিউল ১০', 'Module 10')}
              </span>
              <span className="text-xs text-indigo-200 font-mono font-bold">
                {language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              {pickLang('লগইন, লগআউট ও অ্যাকাউন্ট ব্যবস্থাপনা', 'Login, Logout & Account Management')}
            </h1>
            <p className="text-xs text-indigo-200 mt-0.5">
              {pickLang(
                'প্রধান শিক্ষক নিরাপত্তা, শিক্ষক ও স্টাফ অ্যাকাউন্ট, শিক্ষার্থী-অভিভাবক পোর্টাল এবং অনুমতি ম্যাট্রিক্স',
                'Headteacher security, teacher & staff accounts, student-guardian portals, and permission matrix'
              )}
            </p>
          </div>
        </div>

      </div>

      {/* Live Role & Status Summary Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-center text-xs">
        <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
          <span className="text-[10px] font-bold text-emerald-900 block">{pickLang('সক্রিয় শিক্ষার্থী', 'Active Students')}</span>
          <span className="text-base font-black font-mono text-emerald-950">{formatNumLoc(activeStatusSummary.activeStudents)}</span>
        </div>
        <div className="p-2 rounded-xl bg-blue-50 border border-blue-200">
          <span className="text-[10px] font-bold text-blue-900 block">{pickLang('সক্রিয় শিক্ষক', 'Active Teachers')}</span>
          <span className="text-base font-black font-mono text-blue-950">{formatNumLoc(activeStatusSummary.activeTeachers)}</span>
        </div>
        <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-200">
          <span className="text-[10px] font-bold text-indigo-900 block">{pickLang('অভিভাবক', 'Guardians')}</span>
          <span className="text-base font-black font-mono text-indigo-950">{formatNumLoc(activeStatusSummary.activeGuardians)}</span>
        </div>
        <div className="p-2 rounded-xl bg-cyan-50 border border-cyan-200">
          <span className="text-[10px] font-bold text-cyan-900 block">{pickLang('স্টাফ', 'Active Staff')}</span>
          <span className="text-base font-black font-mono text-cyan-950">{formatNumLoc(activeStatusSummary.activeStaff)}</span>
        </div>
        <div className="p-2 rounded-xl bg-teal-50 border border-teal-200">
          <span className="text-[10px] font-bold text-teal-900 block">{pickLang('অ্যাডমিন / প্র:শি:', 'Admin / HT')}</span>
          <span className="text-base font-black font-mono text-teal-950">
            {formatNumLoc(activeStatusSummary.activeAdmin)}/{formatNumLoc(activeStatusSummary.activeHeadteacher)}
          </span>
        </div>
        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-[10px] font-bold text-slate-700 block">{pickLang('নিষ্ক্রিয়', 'Inactive')}</span>
          <span className="text-base font-black font-mono text-slate-900">{formatNumLoc(activeStatusSummary.inactiveAccounts)}</span>
        </div>
        <div className="p-2 rounded-xl bg-amber-50 border border-amber-200">
          <span className="text-[10px] font-bold text-amber-900 block">{pickLang('অপেক্ষমাণ', 'Pending')}</span>
          <span className="text-base font-black font-mono text-amber-950">{formatNumLoc(activeStatusSummary.pendingApprovalAccounts)}</span>
        </div>
        <div className="p-2 rounded-xl bg-orange-50 border border-orange-200">
          <span className="text-[10px] font-bold text-orange-900 block">{pickLang('স্থগিত / আর্কাইভ', 'Susp / Arch')}</span>
          <span className="text-base font-black font-mono text-orange-950">
            {formatNumLoc(activeStatusSummary.suspendedAccounts)}/{formatNumLoc(activeStatusSummary.archivedDeletedAccounts)}
          </span>
        </div>
      </div>

      {/* Global Action Feedback Banner */}
      {actionFeedback && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 shadow-2xs ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {actionFeedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
            )}
            <span className="text-xs font-bold">{actionFeedback.message}</span>
          </div>
          <button
            onClick={() => setActionFeedback(null)}
            className="text-xs font-bold opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* Single-Box Vertical Menu */}
      <VerticalMenuBox
        title={pickLang('অ্যাকাউন্ট ও পারমিশন মেনু', 'Account & Permissions Menu')}
        activeId={activeTab}
        items={[
          {
            id: 'security',
            label: pickLang('প্রধান শিক্ষক নিরাপত্তা ও রিকভারি', 'Headteacher Security & Recovery'),
            subtitle: pickLang('পাসওয়ার্ড পরিবর্তন, OTP ও রিকভারি নম্বর নিয়ন্ত্রণ', 'Password update, OTP & recovery numbers'),
            icon: Lock,
            onClick: () => setActiveTab('security'),
          },
          {
            id: 'pending_registrations',
            label: pickLang('নতুন অ্যাকাউন্ট আবেদন', 'New Account Applications'),
            subtitle: pickLang('নিবন্ধন আবেদন যাচাই ও অনুমোদন তালিকা', 'Review and approve registration applications'),
            meta: pendingCount > 0 ? pickLang(`${formatNumLoc(pendingCount)} অপেক্ষমাণ`, `${pendingCount} pending`) : formatNumLoc(totalRegistrations),
            tone: pendingCount > 0 ? 'amber' : 'default',
            icon: UserPlus,
            onClick: () => setActiveTab('pending_registrations'),
          },
          {
            id: 'teacher_staff',
            label: pickLang('শিক্ষক ও কর্মকর্তা অ্যাকাউন্ট', 'Teacher & Staff Accounts'),
            subtitle: pickLang('শিক্ষক ও স্টাফদের অ্যাকাউন্ট অবস্থা ও নিয়ন্ত্রণ', 'Teacher & staff login accounts & status'),
            meta: formatNumLoc(activeStatusSummary.activeTeachingFacultyTotal),
            icon: Briefcase,
            onClick: () => setActiveTab('teacher_staff'),
          },
          ...(currentRole === 'headteacher' || currentRole === 'admin'
            ? [
                {
                  id: 'delete_assistant_teachers',
                  label: pickLang('সহকারী শিক্ষক অ্যাকাউন্ট ডিলিট', 'Delete Assistant Teacher'),
                  subtitle: pickLang('প্রধান শিক্ষক কর্তৃক সহকারী শিক্ষক অ্যাকাউন্ট বাতিলকরণ', 'Remove assistant teacher access (Headteacher only)'),
                  meta: formatNumLoc(assistantTeachersList.length),
                  tone: 'danger' as const,
                  icon: UserX,
                  onClick: () => setActiveTab('delete_assistant_teachers'),
                } satisfies VerticalMenuItem,
              ]
            : []),
          {
            id: 'student_guardian',
            label: pickLang('শিক্ষার্থী ও অভিভাবক অ্যাক্সেস', 'Student & Guardian Access'),
            subtitle: pickLang('শিক্ষার্থী এবং অভিভাবক পোর্টাল অ্যাক্সেস', 'Student & guardian portal login status'),
            icon: GraduationCap,
            onClick: () => setActiveTab('student_guardian'),
          },
          {
            id: 'permissions',
            label: pickLang('অনুমতি ম্যাট্রিক্স', 'Role Permissions Matrix'),
            subtitle: pickLang('রোলভিত্তিক মডিউল ও তথ্য অ্যাক্সেস নীতিমালা', 'Role-based module & access control matrix'),
            icon: Layers,
            onClick: () => setActiveTab('permissions'),
          },
        ]}
      />

      {/* TAB 1: Headteacher Account Security & Recovery */}
      {activeTab === 'security' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <AccountSecurityScreen />
        </div>
      )}

      {/* TAB 1.5: Pending Registrations & Approvals */}
      {activeTab === 'pending_registrations' && (
        <div className="space-y-6">
          {/* Top Info Banner */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-amber-600" />
                  {pickLang('নতুন অ্যাকাউন্ট আবেদন ও অনুমোদন প্যানেল', 'New Account Applications & Approval Panel')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {pickLang(
                    'শিক্ষক, কর্মকর্তা, শিক্ষার্থী ও অভিভাবকদের নতুন নিবন্ধন আবেদন যাচাই, অনুমোদন বা বাতিলকরণ',
                    'Review, approve, or reject registration applications for teachers, staff, students, and guardians'
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={() => setShowCreateAccountModal(true)}
                  className="w-full sm:w-auto px-4 py-2 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-xs"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{pickLang('+ নতুন অ্যাকাউন্ট তৈরি করুন', '+ Create New Account')}</span>
                </button>
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                <span className="text-[11px] font-bold text-slate-600 block">
                  {pickLang('মোট আবেদন', 'Total Applications')}
                </span>
                <span className="text-xl font-black text-slate-900">{formatNumLoc(totalRegistrations)}</span>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
                <span className="text-[11px] font-bold text-amber-800 block">
                  {pickLang('অপেক্ষমান অনুমোদন', 'Pending Approval')}
                </span>
                <span className="text-xl font-black text-amber-700">{formatNumLoc(pendingCount)}</span>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
                <span className="text-[11px] font-bold text-emerald-800 block">
                  {pickLang('অনুমোদিত অ্যাকাউন্ট', 'Approved Accounts')}
                </span>
                <span className="text-xl font-black text-emerald-700">{formatNumLoc(approvedCount)}</span>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-center">
                <span className="text-[11px] font-bold text-rose-800 block">
                  {pickLang('বাতিলকৃত আবেদন', 'Rejected Applications')}
                </span>
                <span className="text-xl font-black text-rose-700">{formatNumLoc(rejectedCount)}</span>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder={pickLang('নাম, মোবাইল, পদবি, রোল বা আইডি দিয়ে খুঁজুন...', 'Search by name, mobile, designation, roll, or ID...')}
                  value={regSearchTerm}
                  onChange={(e) => setRegSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={regStatusFilter}
                  onChange={(e) => setRegStatusFilter(e.target.value as 'all' | 'pending' | 'approved' | 'rejected')}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none"
                >
                  <option value="all">{pickLang('সকল অবস্থা', 'All Statuses')}</option>
                  <option value="pending">{pickLang('অপেক্ষমান', 'Pending')}</option>
                  <option value="approved">{pickLang('অনুমোদিত', 'Approved')}</option>
                  <option value="rejected">{pickLang('বাতিলকৃত', 'Rejected')}</option>
                </select>

                <select
                  value={regTypeFilter}
                  onChange={(e) => setRegTypeFilter(e.target.value as 'all' | 'teacher' | 'staff' | 'student' | 'guardian')}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none"
                >
                  <option value="all">{pickLang('সকল ধরন', 'All Roles')}</option>
                  <option value="teacher">{pickLang('শিক্ষক', 'Teacher')}</option>
                  <option value="staff">{pickLang('কর্মকর্তা / স্টাফ', 'Office Staff')}</option>
                  <option value="student">{pickLang('শিক্ষার্থী', 'Student')}</option>
                  <option value="guardian">{pickLang('অভিভাবক', 'Guardian')}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Registrations List */}
          {filteredRegistrations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
              <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto">
                <UserCheck className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-800 text-sm">
                {pickLang('কোনো আবেদন পাওয়া যায়নি', 'No Applications Found')}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {regSearchTerm || regStatusFilter !== 'all' || regTypeFilter !== 'all'
                  ? pickLang('বর্তমান ফিল্টারের সাথে মিলে এমন কোনো অ্যাকাউন্ট আবেদন নেই।', 'No account applications match the current filters.')
                  : pickLang(
                      'এখনও কোনো নতুন অ্যাকাউন্ট আবেদন জমা পড়েনি। ব্যবহারকারীরা লগইন স্ক্রিন থেকে আবেদন করতে পারবেন।',
                      'No new account applications submitted yet. Users can apply directly from the login screen.'
                    )}
              </p>
              <button
                onClick={() => setShowCreateAccountModal(true)}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" />
                {pickLang('নতুন আবেদন যোগ করুন', 'Add New Application')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredRegistrations.map((reg) => {
                const isPending = reg.status === 'pending';
                const isApproved = reg.status === 'approved';
                const isRejected = reg.status === 'rejected';

                const roleBadgeConfig = {
                  teacher: { label: pickLang('শিক্ষক', 'Teacher'), bg: 'bg-blue-50 text-blue-800 border-blue-200', icon: Briefcase },
                  staff: { label: pickLang('স্টাফ / কর্মকর্তা', 'Staff'), bg: 'bg-indigo-50 text-indigo-800 border-indigo-200', icon: Users },
                  student: { label: pickLang('শিক্ষার্থী', 'Student'), bg: 'bg-purple-50 text-purple-800 border-purple-200', icon: GraduationCap },
                  guardian: { label: pickLang('অভিভাবক', 'Guardian'), bg: 'bg-amber-50 text-amber-800 border-amber-200', icon: Smartphone },
                }[reg.accountType];

                const RoleIcon = roleBadgeConfig.icon;

                return (
                  <div
                    key={reg.id}
                    className={`bg-white rounded-2xl border p-4.5 shadow-sm space-y-3.5 transition-all ${
                      isPending
                        ? 'border-amber-300 ring-1 ring-amber-200/60 bg-gradient-to-b from-amber-50/20 to-white'
                        : isApproved
                        ? 'border-emerald-200'
                        : 'border-rose-200 opacity-90'
                    }`}
                  >
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {reg.photoUrl ? (
                          <img
                            src={reg.photoUrl}
                            alt={reg.name}
                            className="w-12 h-12 rounded-xl object-cover border border-slate-200 shadow-xs flex-shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 font-bold text-base flex-shrink-0">
                            {reg.name.trim().charAt(0) || <User className="w-6 h-6 text-slate-400" />}
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-slate-900 text-sm truncate">{reg.name}</h3>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border flex items-center gap-1 ${roleBadgeConfig.bg}`}
                            >
                              <RoleIcon className="w-3 h-3" />
                              {roleBadgeConfig.label}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-600 font-mono mt-0.5">
                            <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{reg.mobile}</span>
                            {reg.email && (
                              <span className="text-slate-400 font-sans text-[11px] truncate">• {reg.email}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Status Pill */}
                      <div>
                        {isPending && (
                          <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-full text-[10px] font-black inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-700" />
                            {pickLang('অপেক্ষমান', 'Pending')}
                          </span>
                        )}
                        {isApproved && (
                          <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                            {pickLang('অনুমোদিত', 'Approved')}
                          </span>
                        )}
                        {isRejected && (
                          <span className="px-2.5 py-1 bg-rose-100 text-rose-900 border border-rose-300 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                            <XCircle className="w-3 h-3 text-rose-700" />
                            {pickLang('বাতিলকৃত', 'Rejected')}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Details Box */}
                    <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-200/80 text-xs space-y-1.5">
                      {reg.accountType === 'teacher' && (
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-500 font-medium">{pickLang('পদবি:', 'Designation:')}</span>{' '}
                            <span className="font-bold text-slate-800">
                              {getDesignationLocalized(reg.designation || 'সহকারী শিক্ষক', language)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 font-medium">{pickLang('টিচার আইডি:', 'Teacher ID:')}</span>{' '}
                            <span className="font-mono font-bold text-slate-800">{reg.teacherId || 'N/A'}</span>
                          </div>
                        </div>
                      )}

                      {reg.accountType === 'staff' && (
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-500 font-medium">{pickLang('পদবি:', 'Designation:')}</span>{' '}
                            <span className="font-bold text-slate-800">
                              {getDesignationLocalized(reg.designation || 'অফিস সহকারী', language)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 font-medium">{pickLang('স্টাফ আইডি:', 'Staff ID:')}</span>{' '}
                            <span className="font-mono font-bold text-slate-800">{reg.staffId || 'N/A'}</span>
                          </div>
                        </div>
                      )}

                      {reg.accountType === 'student' && (
                        <div className="grid grid-cols-3 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-500 font-medium">{pickLang('শ্রেণি:', 'Class:')}</span>{' '}
                            <span className="font-bold text-slate-800">
                              {reg.classId ? getClassNameLocalized(reg.classId, language, classes) : 'N/A'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 font-medium">{pickLang('শাখা:', 'Section:')}</span>{' '}
                            <span className="font-bold text-slate-800">
                              {getSectionNameLocalized(reg.section || 'A', language)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 font-medium">{pickLang('রোল:', 'Roll:')}</span>{' '}
                            <span className="font-mono font-bold text-slate-800">
                              {reg.rollNo ? formatNumLoc(reg.rollNo) : 'N/A'}
                            </span>
                          </div>
                        </div>
                      )}

                      {reg.accountType === 'guardian' && (
                        <div className="space-y-1 text-[11px]">
                          <div>
                            <span className="text-slate-500 font-medium">{pickLang('সন্তানের নাম:', 'Child Name:')}</span>{' '}
                            <span className="font-bold text-slate-800">{reg.linkedStudentName || 'N/A'}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="text-slate-500 font-medium">{pickLang('সম্পর্ক:', 'Relation:')}</span>{' '}
                              <span className="font-bold text-slate-800">
                                {reg.guardianRelation || pickLang('অভিভাবক', 'Guardian')}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 font-medium">{pickLang('ভর্তি আইডি:', 'Admission ID:')}</span>{' '}
                              <span className="font-mono font-bold text-slate-800">{reg.linkedStudentId || 'N/A'}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-[10px] text-slate-500">
                        <span>
                          {pickLang('আবেদনের সময়:', 'Applied on:')} {formatDateLoc(reg.createdAt)}
                        </span>
                        <span className="text-emerald-700 font-semibold flex items-center gap-1">
                          <Check className="w-3 h-3" /> {pickLang('পাসওয়ার্ড সেট করা হয়েছে', 'Password Set')}
                        </span>
                      </div>
                    </div>

                    {/* Rejection Note if Rejected */}
                    {isRejected && reg.rejectionReason && (
                      <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs">
                        <span className="font-bold block text-[11px] text-rose-800">
                          {pickLang('বাতিলের কারণ:', 'Rejection Reason:')}
                        </span>
                        <p className="mt-0.5 text-[11px]">{reg.rejectionReason}</p>
                      </div>
                    )}

                    {/* Action Buttons for Headteacher / Admin */}
                    {(currentRole === 'headteacher' || currentRole === 'admin') && (() => {
                      const regNormMob = String(reg.mobile || '').replace(/[^0-9]/g, '').slice(-11);
                      const isProtectedReg =
                        regNormMob === '01324221733' ||
                        regNormMob === '01792997726' ||
                        reg.teacherId === 't-1' ||
                        reg.teacherId === 'CCS-EMP-001';
                      const matchedTeacher =
                        reg.accountType === 'teacher'
                          ? teachers.find(
                              (tchr) =>
                                (reg.teacherId && (tchr.id === reg.teacherId || tchr.employeeId === reg.teacherId)) ||
                                tchr.mobile.replace(/[^0-9]/g, '').slice(-11) === regNormMob
                            )
                          : undefined;
                      const matchedStaff =
                        reg.accountType === 'staff'
                          ? staffMembers.find(
                              (stf) =>
                                (reg.staffId && (stf.id === reg.staffId || stf.employeeId === reg.staffId)) ||
                                stf.mobile.replace(/[^0-9]/g, '').slice(-11) === regNormMob
                            )
                          : undefined;
                      const canPermanentDeleteReg =
                        !isProtectedReg &&
                        ((reg.accountType === 'teacher' && Boolean(matchedTeacher)) ||
                          (reg.accountType === 'staff' && Boolean(matchedStaff)));

                      return (
                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-slate-100">
                        {isPending ? (
                          <>
                            <button
                              onClick={() => {
                                setPendingConfirmRejectReg({
                                  registrationId: reg.id,
                                  applicantName: reg.name,
                                  accountType: roleBadgeConfig.label,
                                });
                              }}
                              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{pickLang('বাতিল করুন', 'Reject')}</span>
                            </button>

                            <button
                              disabled={processingRegId === reg.id}
                              onClick={() =>
                                setApproveConfirmModal({
                                  isOpen: true,
                                  registrationId: reg.id,
                                  applicantName: reg.name,
                                  isReapprove: false,
                                })
                              }
                              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {processingRegId === reg.id
                                  ? pickLang('অনুমোদন হচ্ছে...', 'Approving...')
                                  : pickLang('অনুমোদন করুন', 'Approve')}
                              </span>
                            </button>
                          </>
                        ) : isRejected ? (
                          <button
                            disabled={processingRegId === reg.id}
                            onClick={() =>
                              setApproveConfirmModal({
                                isOpen: true,
                                registrationId: reg.id,
                                applicantName: reg.name,
                                isReapprove: true,
                              })
                            }
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xl text-xs font-bold transition flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{pickLang('পুনরায় অনুমোদন', 'Re-approve')}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {pickLang('সিস্টেমে সক্রিয় রয়েছে', 'Active in System')}
                          </span>
                        )}
                        {canPermanentDeleteReg && (
                          <button
                            type="button"
                            onClick={() =>
                              setPermanentDeleteTarget({
                                type: reg.accountType === 'staff' ? 'staff' : 'teacher',
                                id: matchedStaff?.id || matchedTeacher!.id,
                                name: reg.name,
                              })
                            }
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{pickLang('ডিলিট', 'Delete')}</span>
                          </button>
                        )}
                      </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Teacher & Staff Accounts */}
      {activeTab === 'teacher_staff' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-indigo-700" />
                {pickLang('শিক্ষক ও কর্মচারীদের অ্যাকাউন্ট তালিকা ও লগইন পারমিশন', 'Teacher & Staff Accounts List & Permissions')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {pickLang(
                  'প্রতিটি শিক্ষকের সাব-অ্যাকাউন্ট স্ট্যাটাস, মোবাইল নম্বর এবং পারমিশন সক্রিয়/নিষ্ক্রিয় করুন',
                  'Manage sub-account status, registered mobile number, and permissions for each teacher'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                placeholder={pickLang('নাম, মোবাইল বা আইডি খুঁজুন...', 'Search name, mobile, or ID...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs w-full sm:w-56 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {(currentRole === 'headteacher' || currentRole === 'admin') && (
                <button
                  onClick={() => setActiveTab('delete_assistant_teachers')}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
                >
                  <UserX className="w-3.5 h-3.5" />
                  <span>{pickLang('সহকারী শিক্ষক অ্যাকাউন্ট ডিলিট', 'Delete Assistant Teacher')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">{pickLang('কর্মচারী আইডি', 'Employee ID')}</th>
                  <th className="px-4 py-3">{pickLang('শিক্ষক / কর্মকর্তার নাম', 'Teacher / Staff Name')}</th>
                  <th className="px-4 py-3">{pickLang('পদবি ও রোল', 'Designation & Role')}</th>
                  <th className="px-4 py-3">{pickLang('নিবন্ধিত মোবাইল', 'Registered Mobile')}</th>
                  <th className="px-4 py-3">{pickLang('অনুমতি বিবরণ', 'Permissions')}</th>
                  <th className="px-4 py-3 text-center">{pickLang('অ্যাকাউন্ট স্ট্যাটাস', 'Account Status')}</th>
                  <th className="px-4 py-3 text-right">{pickLang('অ্যাকশন', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTeachers.map((teacher) => {
                  const isHead = isHeadteacherEntity(teacher);
                  const resolvedStatus = resolveTeacherAccountStatus(
                    teacher,
                    accountStatuses,
                    deletedAccounts,
                    teacherAccounts
                  );
                  const isDeletedOrArchived = resolvedStatus === 'deleted' || resolvedStatus === 'archived';
                  const isSuspended = resolvedStatus === 'suspended';
                  const isInactive = resolvedStatus === 'inactive';

                  return (
                    <tr key={teacher.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-slate-800">{teacher.employeeId}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {language === 'bn' ? teacher.nameBangla : teacher.nameEnglish || teacher.nameBangla}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {language === 'bn' ? teacher.nameEnglish : teacher.nameBangla}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-700">
                          {getDesignationLocalized(teacher.designation, language)}
                        </div>
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700">
                          {getRoleLabelLocalized(teacher.role || 'teacher', language)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-800">{teacher.mobile}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {teacher.permissions?.canMarkAttendance && (
                            <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 rounded text-[10px] font-medium">
                              {pickLang('হাজিরা', 'Attendance')}
                            </span>
                          )}
                          {teacher.permissions?.canInputMarks && (
                            <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-medium">
                              {pickLang('নম্বর এন্ট্রি', 'Marks Entry')}
                            </span>
                          )}
                          {teacher.permissions?.canManageSchedule && (
                            <span className="px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded text-[10px] font-medium">
                              {pickLang('রুটিন ব্যবস্থাপনা', 'Routine Management')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isHead ? (
                          <span className="px-2 py-1 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> {pickLang('প্রধান শিক্ষক', 'Headteacher')}
                          </span>
                        ) : isDeletedOrArchived ? (
                          <span className="px-2 py-1 bg-slate-200 text-slate-800 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                            <XCircle className="w-3 h-3" /> {pickLang('আর্কাইভকৃত', 'Archived')}
                          </span>
                        ) : isSuspended ? (
                          <span className="px-2 py-1 bg-orange-100 text-orange-800 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> {pickLang('স্থগিত', 'Suspended')}
                          </span>
                        ) : isInactive ? (
                          <span className="px-2 py-1 bg-rose-100 text-rose-800 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                            <XCircle className="w-3 h-3" /> {pickLang('নিষ্ক্রিয়', 'Inactive')}
                          </span>
                        ) : (
                          <span className="px-2 py-1 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> {pickLang('সক্রিয়', 'Active')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isHead && !isDeletedOrArchived && (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={async () => {
                                const targetState = isInactive || isSuspended ? 'active' : 'inactive';
                                const res = await updateAccountStatus('teacher', teacher.id, targetState);
                                showFeedback(res.success ? 'success' : 'error', res.message);
                              }}
                              className={`px-2.5 py-1 rounded text-[11px] font-bold transition ${
                                isInactive || isSuspended
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {isInactive || isSuspended
                                ? pickLang('সক্রিয় করুন', 'Activate')
                                : pickLang('নিষ্ক্রিয় করুন', 'Deactivate')}
                            </button>
                            {!isSuspended && (
                              <button
                                onClick={async () => {
                                  const res = await updateAccountStatus('teacher', teacher.id, 'suspended');
                                  showFeedback(res.success ? 'success' : 'error', res.message);
                                }}
                                className="px-2 py-1 rounded text-[11px] font-bold bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 transition"
                              >
                                {pickLang('স্থগিত', 'Suspend')}
                              </button>
                            )}
                            {(currentRole === 'headteacher' || currentRole === 'admin') && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPermanentDeleteTarget({
                                    type: 'teacher',
                                    id: teacher.id,
                                    name:
                                      language === 'bn'
                                        ? teacher.nameBangla
                                        : teacher.nameEnglish || teacher.nameBangla,
                                  })
                                }
                                title={pickLang(
                                  'শিক্ষক অ্যাকাউন্ট স্থায়ীভাবে অপসারণ করুন',
                                  'Permanently delete this teacher account'
                                )}
                                className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white transition text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{pickLang('ডিলিট', 'Delete')}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Office Staff & Accountants Table */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-700" />
                <span>
                  {pickLang(
                    `অফিস স্টাফ ও হিসাবরক্ষক তালিকা (${formatNumLoc(filteredStaffMembers.length)})`,
                    `Office Staff & Accountants (${filteredStaffMembers.length})`
                  )}
                </span>
              </h3>
            </div>

            {filteredStaffMembers.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                {pickLang('কোনো অফিস স্টাফ বা হিসাবরক্ষক পাওয়া যায়নি।', 'No office staff or accountant accounts found.')}
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                    <tr>
                      <th className="px-4 py-3">{pickLang('স্টাফ আইডি', 'Staff ID')}</th>
                      <th className="px-4 py-3">{pickLang('নাম', 'Name')}</th>
                      <th className="px-4 py-3">{pickLang('পদবি', 'Designation')}</th>
                      <th className="px-4 py-3">{pickLang('নিবন্ধিত মোবাইল', 'Registered Mobile')}</th>
                      <th className="px-4 py-3 text-right">{pickLang('অ্যাকশন', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStaffMembers.map((stf) => {
                      const normMob = String(stf.mobile || '').replace(/[^0-9]/g, '').slice(-11);
                      const isProtectedStaff = normMob === '01324221733' || normMob === '01792997726';
                      const displayStaffName =
                        language === 'bn' ? stf.nameBangla : stf.nameEnglish || stf.nameBangla;
                      return (
                        <tr key={stf.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-4 py-3 font-mono font-bold text-slate-800">{stf.employeeId}</td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">{displayStaffName}</div>
                            <div className="text-[11px] text-slate-500">
                              {language === 'bn' ? stf.nameEnglish : stf.nameBangla}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-slate-700">
                              {getDesignationLocalized(stf.designation, language)}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-800">{stf.mobile}</td>
                          <td className="px-4 py-3 text-right">
                            {(currentRole === 'headteacher' || currentRole === 'admin') && !isProtectedStaff && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPermanentDeleteTarget({
                                    type: 'staff',
                                    id: stf.id,
                                    name: displayStaffName,
                                  })
                                }
                                className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white transition text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{pickLang('ডিলিট', 'Delete')}</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: DELETE ASSISTANT TEACHER ACCOUNT (HEADTEACHER EXCLUSIVE) */}
      {activeTab === 'delete_assistant_teachers' && (currentRole === 'headteacher' || currentRole === 'admin') && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-rose-950 via-slate-900 to-rose-950 rounded-2xl border border-rose-800/60 p-6 text-white shadow-md relative overflow-hidden">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
              <div className="flex items-start gap-4">
                <div className="p-3.5 bg-rose-600/30 border border-rose-500/50 rounded-2xl text-rose-300">
                  <UserX className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded text-[10px] font-black uppercase bg-rose-500 text-white tracking-wider">
                      {pickLang('প্রধান শিক্ষক নিরাপত্তা নিয়ন্ত্রণ', 'Headteacher Security Control')}
                    </span>
                    <span className="text-xs text-rose-200 font-mono">
                      {language === 'bn'
                        ? `${schoolInfo.headteacherNameBangla} (প্রধান শিক্ষক) অনুমোদিত`
                        : `${schoolInfo.headteacherNameEnglish || 'Md. Sohel Rana'} (Headteacher) Exclusive`}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-white">
                    {pickLang('সহকারী শিক্ষক অ্যাকাউন্ট অপসারণ ও ডিলিট ব্যবস্থাপনা', 'Assistant Teacher Account Deletion Management')}
                  </h2>
                  <p className="text-xs text-rose-100/80 max-w-2xl leading-relaxed">
                    {pickLang(
                      'সহকারী শিক্ষকদের অ্যাকাউন্ট স্থায়ীভাবে অপসারণ, পাসওয়ার্ড/লগইন প্রবেশাধিকার এবং সক্রিয় সেশন বাতিল করুন।',
                      'Permanently remove assistant teacher accounts and immediately revoke login credentials and active sessions.'
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {assistantTeachersList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAllAssistants(true)}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{pickLang('সকল সহকারী শিক্ষক ডিলিট করুন', 'Delete All Assistant Teachers')}</span>
                  </button>
                )}
                <button
                  onClick={() => setActiveTab('teacher_staff')}
                  className="px-4 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition border border-slate-700 cursor-pointer"
                >
                  {pickLang('সকল শিক্ষক তালিকা', 'All Teachers List')}
                </button>
              </div>
            </div>

            {/* Reassurance Badges */}
            <div className="mt-5 pt-4 border-t border-rose-800/40 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-rose-100">
              <div className="flex items-center gap-2 bg-rose-900/40 p-2.5 rounded-xl border border-rose-700/40">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>{pickLang('হাজিরা, নম্বর ও বেতন ইতিহাস ১০০% অক্ষুণ্ণ', 'Attendance, marks & payroll history 100% preserved')}</span>
              </div>
              <div className="flex items-center gap-2 bg-rose-900/40 p-2.5 rounded-xl border border-rose-700/40">
                <ShieldCheck className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span>{pickLang('তাৎক্ষণিক সক্রিয় সেশন ও লগইন বাতিল', 'Immediate revocation of active sessions & login')}</span>
              </div>
              <div className="flex items-center gap-2 bg-rose-900/40 p-2.5 rounded-xl border border-rose-700/40">
                <Lock className="w-4 h-4 text-rose-300 flex-shrink-0" />
                <span>{pickLang('প্রধান শিক্ষক পাসওয়ার্ড / ওটিপি দ্বারা যাচাইকৃত', 'Verified by Headteacher Password / OTP')}</span>
              </div>
            </div>
          </div>

          {/* Assistant Teachers List Container */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-rose-600" />
                  {pickLang(
                    `নিবন্ধিত সহকারী শিক্ষক অ্যাকাউন্ট তালিকা (${formatNumLoc(assistantTeachersList.length)})`,
                    `Registered Assistant Teacher Accounts (${assistantTeachersList.length})`
                  )}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {pickLang(
                    'যে সহকারী শিক্ষকের অ্যাকাউন্ট মুছে ফেলতে চান তাকে নির্বাচন করে ডিলিট প্রক্রিয়া শুরু করুন',
                    'Select the assistant teacher account you wish to remove and initiate the deletion workflow'
                  )}
                </p>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:flex-none">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder={pickLang('নাম, মোবাইল বা আইডি খুঁজুন...', 'Search name, mobile, or ID...')}
                    value={assistantTeacherSearchTerm}
                    onChange={(e) => setAssistantTeacherSearchTerm(e.target.value)}
                    className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs w-full sm:w-56 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <select
                  value={assistantStatusFilter}
                  onChange={(e) => setAssistantStatusFilter(e.target.value as 'all' | 'active' | 'inactive' | 'deleted')}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="all">{pickLang('সকল অবস্থা', 'All Statuses')}</option>
                  <option value="active">{pickLang('সক্রিয়', 'Active')}</option>
                  <option value="inactive">{pickLang('নিষ্ক্রিয়', 'Inactive')}</option>
                  <option value="deleted">{pickLang('অপসারিত', 'Deleted')}</option>
                </select>
              </div>
            </div>

            {/* Assistant Teachers Grid */}
            {filteredAssistantTeachers.length === 0 ? (
              <div className="p-10 text-center text-slate-500 space-y-2.5 bg-slate-50/70 rounded-xl border border-dashed border-slate-300">
                <UserX className="w-11 h-11 mx-auto text-slate-400" />
                <p className="font-bold text-slate-800 text-sm">
                  {assistantTeachersList.length === 0
                    ? pickLang('বর্তমানে কোনো সহকারী শিক্ষক অ্যাকাউন্ট সক্রিয় নেই।', 'No Assistant Teacher accounts currently exist.')
                    : pickLang('কোনো সহকারী শিক্ষক পাওয়া যায়নি।', 'No assistant teachers found.')}
                </p>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  {assistantTeachersList.length === 0
                    ? pickLang(
                        'প্রধান শিক্ষক, অ্যাডমিন এবং সকল শিক্ষার্থী অ্যাকাউন্ট সম্পূর্ণ অক্ষত রয়েছে। ভবিষ্যতে প্রয়োজন হলে প্রধান শিক্ষক নতুন সহকারী শিক্ষক অ্যাকাউন্ট অনুমোদন বা তৈরি করতে পারবেন।',
                        'Headteacher, Admin, and all Student accounts remain intact. The Headteacher can create or approve new Assistant Teacher accounts anytime in the future.'
                      )
                    : pickLang('অনুসন্ধান বা ফিল্টার পরিবর্তন করে পুনরায় চেষ্টা করুন।', 'Try adjusting the search or filter criteria.')}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredAssistantTeachers.map((tch) => {
                  const statusObj = accountStatuses[tch.id] || accountStatuses[tch.employeeId];
                  const isDeleted = statusObj?.status === 'deleted' || tch.accountDeleted === true;
                  const isInactive = statusObj?.status === 'inactive' || tch.isSubAccountDisabled || tch.status === 'inactive';

                  return (
                    <div
                      key={tch.id}
                      className={`rounded-2xl border p-4.5 transition-all flex flex-col justify-between space-y-4 ${
                        isDeleted
                          ? 'bg-rose-50/40 border-rose-200'
                          : isInactive
                          ? 'bg-amber-50/30 border-amber-200'
                          : 'bg-white border-slate-200 hover:shadow-md hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start gap-3.5">
                          <UserAvatar
                            type="teacher"
                            id={tch.id}
                            name={language === 'bn' ? tch.nameBangla : tch.nameEnglish || tch.nameBangla}
                            photoUrl={tch.photoUrl}
                            size="lg"
                            className="ring-2 ring-slate-100 flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="font-bold text-sm text-slate-900 truncate">
                                {language === 'bn' ? tch.nameBangla : tch.nameEnglish || tch.nameBangla}
                              </h4>
                              <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold border border-slate-200">
                                {tch.employeeId}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 truncate">
                              {language === 'bn' ? tch.nameEnglish : tch.nameBangla}
                            </p>
                            <p className="text-[11px] font-semibold text-indigo-700 mt-0.5">
                              {getDesignationLocalized(tch.designation, language)}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 font-medium">{pickLang('মোবাইল নম্বর:', 'Mobile Number:')}</span>
                            <div className="flex items-center gap-1.5 font-mono font-bold text-slate-800 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                              <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                              <span>{tch.mobile}</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 font-medium">{pickLang('অ্যাকাউন্ট স্ট্যাটাস:', 'Account Status:')}</span>
                            {isDeleted ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                                <XCircle className="w-3 h-3 text-rose-600" />
                                {pickLang('অপসারিত', 'Deleted')}
                              </span>
                            ) : isInactive ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                {pickLang('নিষ্ক্রিয়', 'Inactive')}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                {pickLang('সক্রিয়', 'Active')}
                              </span>
                            )}
                          </div>

                          {tch.subjectsTaught && tch.subjectsTaught.length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap pt-1">
                              {tch.subjectsTaught.slice(0, 2).map((s, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-medium rounded"
                                >
                                  {s}
                                </span>
                              ))}
                              {tch.subjectsTaught.length > 2 && (
                                <span className="text-[10px] text-slate-400">
                                  +{formatNumLoc(tch.subjectsTaught.length - 2)}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100">
                        {isDeleted ? (
                          <div className="w-full py-2 bg-rose-50 text-rose-700 rounded-xl text-center text-xs font-bold border border-rose-200 flex items-center justify-center gap-1.5">
                            <Check className="w-4 h-4 text-rose-600" />
                            <span>{pickLang('অ্যাকাউন্ট অপসারিত ও সেশন বাতিলকৃত', 'Account Deleted & Sessions Revoked')}</span>
                          </div>
                        ) : (
                          <button
                            onClick={() =>
                              setDeleteAssistantTeacherModal({
                                isOpen: true,
                                teacher: tch,
                              })
                            }
                            className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-2xs group"
                          >
                            <Trash2 className="w-4 h-4 text-rose-200 group-hover:scale-110 transition" />
                            <span>{pickLang('অ্যাকাউন্ট অপসারণ করুন', 'Delete Account')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bulk Delete Confirmation Modal */}
          {confirmDeleteAllAssistants && (
            <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-rose-100 text-rose-700">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {pickLang('সকল সহকারী শিক্ষক স্থায়ীভাবে ডিলিট করবেন?', 'Permanently Delete All Assistant Teachers?')}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {pickLang(
                        `নিবন্ধিত ${formatNumLoc(assistantTeachersList.length)} জন সহকারী শিক্ষকের অ্যাকাউন্ট, প্রোফাইল ও লগইন অ্যাক্সেস স্থায়ীভাবে মুছে যাবে। প্রধান শিক্ষক, অ্যাডমিন এবং শিক্ষার্থী অ্যাকাউন্ট অক্ষত থাকবে।`,
                        `All ${assistantTeachersList.length} assistant teacher profiles, credentials, and active sessions will be permanently removed. Headteacher, Admin, and Student accounts remain untouched.`
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAllAssistants(false)}
                    disabled={isDeletingAllAssistants}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    {pickLang('বাতিল', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    disabled={isDeletingAllAssistants}
                    onClick={async () => {
                      setIsDeletingAllAssistants(true);
                      const res = await deleteAllAssistantTeachers();
                      setIsDeletingAllAssistants(false);
                      setConfirmDeleteAllAssistants(false);
                      showFeedback(res.success ? 'success' : 'error', res.message);
                    }}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isDeletingAllAssistants
                      ? pickLang('ডিলিট হচ্ছে...', 'Deleting...')
                      : pickLang('স্থায়ীভাবে ডিলিট নিশ্চিত করুন', 'Confirm Permanent Delete')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Audit Log Table: Deleted Assistant Teachers */}
          {deletedAccounts.filter((d) => d.targetType === 'teacher').length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-indigo-700" />
                    {pickLang(
                      `অপসারিত সহকারী শিক্ষক অ্যাকাউন্ট অডিট লগ (${formatNumLoc(
                        deletedAccounts.filter((d) => d.targetType === 'teacher').length
                      )})`,
                      `Deleted Assistant Teacher Accounts Audit Log (${
                        deletedAccounts.filter((d) => d.targetType === 'teacher').length
                      })`
                    )}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {pickLang(
                      'প্রধান শিক্ষক কর্তৃক পূর্বে অপসারিত সহকারী শিক্ষকদের স্থায়ী রেকর্ড ও নিরাপত্তা ট্র্যাকিং',
                      'Permanent archival records and security tracking for assistant teachers removed by the Headteacher'
                    )}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                    <tr>
                      <th className="px-4 py-3">{pickLang('শিক্ষকের নাম', 'Teacher Name')}</th>
                      <th className="px-4 py-3">{pickLang('মোবাইল', 'Mobile')}</th>
                      <th className="px-4 py-3">{pickLang('অপসারণের তারিখ', 'Deletion Date')}</th>
                      <th className="px-4 py-3">{pickLang('কারণ', 'Reason')}</th>
                      <th className="px-4 py-3">{pickLang('অনুমোদনকারী', 'Approved By')}</th>
                      <th className="px-4 py-3 text-center">{pickLang('রেকর্ড স্ট্যাটাস', 'Record Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {deletedAccounts
                      .filter((d) => d.targetType === 'teacher')
                      .map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">{log.name}</div>
                            {log.employeeId && (
                              <div className="text-[10px] font-mono text-slate-500">{log.employeeId}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-700">{log.mobile || '—'}</td>
                          <td className="px-4 py-3 font-mono text-slate-600">{formatDateLoc(log.deletedAt)}</td>
                          <td className="px-4 py-3 text-slate-700 max-w-xs truncate">{log.reason}</td>
                          <td className="px-4 py-3 font-semibold text-slate-800">{log.deletedBy}</td>
                          <td className="px-4 py-3 text-center">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              {pickLang('ঐতিহাসিক ডেটা সংরক্ষিত', 'Historical Data Preserved')}
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Student & Guardian Portals */}
      {activeTab === 'student_guardian' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Student Access Info */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-100 text-blue-800 rounded-xl">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                    {pickLang('শিক্ষার্থী সেলফ-সার্ভিস লগইন পোর্টাল', 'Student Self-Service Login Portal')}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {pickLang(
                      `মোট ${formatNumLoc(activeStatusSummary.activeStudents)} জন সক্রিয় শিক্ষার্থীর নিজস্ব ড্যাশবোর্ড অ্যাক্সেস`,
                      `Dashboard access for ${activeStatusSummary.activeStudents} active enrolled students`
                    )}
                  </p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
                <div className="font-bold text-slate-800">{pickLang('লগইন পদ্ধতি:', 'Login Methods:')}</div>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  <li>{pickLang('ভর্তি রোল নম্বর এবং শ্রেণি নির্বাচন করে সরাসরি লগইন', 'Direct login using class & roll number')}</li>
                  <li>{pickLang('অথবা শিক্ষার্থী ইউজার আইডি (যেমন: CCS-STD-001)', 'Or using Student User ID (e.g. CCS-STD-001)')}</li>
                  <li>{pickLang('নিজস্ব দৈনিক ও মাসিক উপস্থিতি শতাংশ যাচাই', 'View personal daily and monthly attendance rate')}</li>
                  <li>{pickLang('পরীক্ষার প্রবেশপত্র ও ফলাফল ডাউনলোড', 'Download exam admit cards and marksheets')}</li>
                  <li>{pickLang('শ্রেণিভিত্তিক পাঠ্যসূচি ও পরীক্ষার রুটিন', 'Class-wise syllabus and exam routine')}</li>
                </ul>
              </div>
            </div>

            {/* Guardian Access Info */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-violet-100 text-violet-800 rounded-xl">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                    {pickLang('নিবন্ধিত অভিভাবক লগইন পোর্টাল', 'Registered Guardian OTP Login Portal')}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {pickLang(
                      'সন্তানের ভর্তি ফরমে প্রদত্ত মোবাইল নম্বরে নিরাপদ লগইন',
                      'Secure login via the mobile number registered in student admission records'
                    )}
                  </p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
                <div className="font-bold text-slate-800">{pickLang('লগইন পদ্ধতি:', 'Login Methods:')}</div>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  <li>{pickLang('ভর্তির সময় নিবন্ধিত অভিভাবক মোবাইল নম্বর প্রদান', 'Enter registered guardian mobile number')}</li>
                  <li>{pickLang('সার্ভার জেনারেটেড ওটিপি দ্বারা মালিকানা যাচাই', 'Ownership verification via server-generated OTP')}</li>
                  <li>{pickLang('সন্তানের মাসিক বকেয়া ফি ও অনলাইন পেমেন্ট', 'View child monthly dues and online payment records')}</li>
                  <li>{pickLang('দৈনিক দেরিতে আসা বা অনুপস্থিতির তাৎক্ষণিক নোটিফিকেশন', 'Instant notifications for late arrivals or absences')}</li>
                  <li>{pickLang('শ্রেণি শিক্ষক ও প্রধান শিক্ষকের সাথে যোগাযোগের সুযোগ', 'Direct communication with class teachers & Headteacher')}</li>
                </ul>
              </div>
            </div>
          </div>

          {/* STUDENT ACCOUNTS MANAGEMENT TABLE */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 border-b pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-indigo-700" />
                  {pickLang(
                    `শ্রেণিভিত্তিক শিক্ষার্থী অ্যাকাউন্ট ও অ্যাক্সেস কন্ট্রোল তালিকা (${formatNumLoc(activeStatusSummary.activeStudents)})`,
                    `Class-wise Student Accounts & Access Control (${activeStatusSummary.activeStudents})`
                  )}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {pickLang(
                    'শিক্ষার্থী অ্যাকাউন্ট সক্রিয়/নিষ্ক্রিয় এবং স্থায়ী রেকর্ড অক্ষুণ্ণ রেখে আর্কাইভ ব্যবস্থাপনা',
                    'Activate/deactivate student accounts and archive records while keeping academic & financial history intact'
                  )}
                </p>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <div className="relative flex-1 md:w-48">
                  <input
                    type="text"
                    placeholder={pickLang('নাম, রোল বা আইডি...', 'Name, roll or ID...')}
                    value={studentSearchTerm}
                    onChange={(e) => setStudentSearchTerm(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                </div>

                <select
                  value={selectedStudentClass}
                  onChange={(e) => setSelectedStudentClass(e.target.value)}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700"
                >
                  <option value="all">{pickLang('সকল শ্রেণি', 'All Classes')}</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getClassNameLocalized(c, language, classes)}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedStudentSection}
                  onChange={(e) => setSelectedStudentSection(e.target.value)}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700"
                >
                  <option value="all">{pickLang('সকল শাখা', 'All Sections')}</option>
                  <option value="A">{getSectionNameLocalized('A', language)}</option>
                  <option value="B">{getSectionNameLocalized('B', language)}</option>
                </select>
              </div>
            </div>

            {/* Students Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                  <tr>
                    <th className="px-4 py-3">{pickLang('ভর্তি আইডি', 'Admission ID')}</th>
                    <th className="px-4 py-3">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                    <th className="px-4 py-3 text-center">{pickLang('শ্রেণি ও শাখা', 'Class & Section')}</th>
                    <th className="px-4 py-3 text-center">{pickLang('রোল', 'Roll')}</th>
                    <th className="px-4 py-3">{pickLang('অভিভাবক ও মোবাইল', 'Guardian & Mobile')}</th>
                    <th className="px-4 py-3 text-center">{pickLang('অ্যাকাউন্ট স্ট্যাটাস', 'Account Status')}</th>
                    <th className="px-4 py-3 text-right">{pickLang('অ্যাকশন', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students
                    .filter((s) => {
                      const matchClass = selectedStudentClass === 'all' || s.classId === selectedStudentClass;
                      const matchSection = selectedStudentSection === 'all' || s.section === selectedStudentSection;
                      const q = studentSearchTerm.toLowerCase();
                      const matchSearch =
                        !q ||
                        s.nameBangla.toLowerCase().includes(q) ||
                        s.nameEnglish.toLowerCase().includes(q) ||
                        s.admissionNo.toLowerCase().includes(q) ||
                        String(s.rollNo).includes(studentSearchTerm);
                      return matchClass && matchSection && matchSearch;
                    })
                    .map((std) => {
                      const resolved = resolveStudentAccountStatus(std, accountStatuses, deletedAccounts);
                      const isArchived = resolved === 'archived' || resolved === 'deleted';
                      const isSuspended = resolved === 'suspended';
                      const isInactive = resolved === 'inactive';

                      return (
                        <tr key={std.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-4 py-3 font-mono font-bold text-slate-800">{std.admissionNo}</td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">
                              {language === 'bn' ? std.nameBangla : std.nameEnglish || std.nameBangla}
                            </div>
                            <div className="text-[11px] text-slate-500 font-serif">
                              {language === 'bn' ? std.nameEnglish : std.nameBangla}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="font-semibold text-slate-700">
                              {getClassNameLocalized(std.classId, language, classes)}
                            </span>
                            <span className="text-[10px] text-slate-500 block">
                              ({getSectionNameLocalized(std.section, language)})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center font-mono font-bold text-emerald-800">
                            {formatNumLoc(std.rollNo)}
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            <div>{std.fatherName || std.guardianName}</div>
                            <div className="text-[10px] font-mono text-slate-500">{std.mobile}</div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {isArchived ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-800 border border-slate-300">
                                {pickLang('আর্কাইভকৃত', 'Archived')}
                              </span>
                            ) : isSuspended ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-800 border border-orange-300">
                                {pickLang('স্থগিত', 'Suspended')}
                              </span>
                            ) : isInactive ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                                {pickLang('নিষ্ক্রিয়', 'Inactive')}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                {pickLang('সক্রিয়', 'Active')}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {(currentRole === 'headteacher' || currentRole === 'admin') && (
                              <div className="flex items-center justify-end gap-1.5">
                                {!isArchived && (
                                  <>
                                    <button
                                      onClick={async () => {
                                        const targetState = isInactive || isSuspended ? 'active' : 'inactive';
                                        const res = await updateAccountStatus(
                                          'student',
                                          std.id,
                                          targetState,
                                          targetState === 'active'
                                            ? pickLang('সক্রিয় করা হয়েছে', 'Activated')
                                            : pickLang('সাময়িক নিষ্ক্রিয় করা হয়েছে', 'Temporarily deactivated')
                                        );
                                        showFeedback(res.success ? 'success' : 'error', res.message);
                                      }}
                                      className={`px-2 py-0.5 rounded text-[11px] font-bold transition ${
                                        isInactive || isSuspended
                                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                          : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                                      }`}
                                    >
                                      {isInactive || isSuspended
                                        ? pickLang('সক্রিয় করুন', 'Activate')
                                        : pickLang('নিষ্ক্রিয় করুন', 'Deactivate')}
                                    </button>
                                    {!isSuspended && (
                                      <button
                                        onClick={async () => {
                                          const res = await updateAccountStatus(
                                            'student',
                                            std.id,
                                            'suspended',
                                            pickLang('অ্যাকাউন্ট স্থগিত করা হয়েছে', 'Account suspended')
                                          );
                                          showFeedback(res.success ? 'success' : 'error', res.message);
                                        }}
                                        className="px-2 py-0.5 rounded text-[11px] font-bold bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 transition"
                                      >
                                        {pickLang('স্থগিত', 'Suspend')}
                                      </button>
                                    )}
                                  </>
                                )}
                                <button
                                  onClick={() =>
                                    setDeleteModal({
                                      isOpen: true,
                                      type: 'student',
                                      id: std.id,
                                      name: `${
                                        language === 'bn' ? std.nameBangla : std.nameEnglish || std.nameBangla
                                      } (${std.admissionNo})`,
                                      reason: '',
                                    })
                                  }
                                  title={pickLang('অ্যাকাউন্ট আর্কাইভ করুন', 'Archive Account')}
                                  className="p-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Role Permissions Matrix */}
      {activeTab === 'permissions' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-700" />
                {pickLang('মডিউল ভিত্তিক ভূমিকা ও অনুমতি ম্যাট্রিক্স', 'Module Role-Based Permissions Matrix')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {pickLang(
                  'প্রধান শিক্ষক, সহকারী প্রধান শিক্ষক, শিক্ষক, কর্মচারী, শিক্ষার্থী ও অভিভাবকদের অ্যাক্সেস বিবরণ',
                  'Access permissions breakdown for Headteacher, Assistant Headteacher, Teachers, Staff, Students & Guardians'
                )}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="px-4 py-3">{pickLang('মডিউল নাম', 'Module Name')}</th>
                  <th className="px-3 py-3 text-center">{pickLang('প্রধান শিক্ষক', 'Headteacher')}</th>
                  <th className="px-3 py-3 text-center">{pickLang('সহকারী প্র: শিক্ষক', 'Asst. Head')}</th>
                  <th className="px-3 py-3 text-center">{pickLang('শ্রেণি শিক্ষক', 'Teacher')}</th>
                  <th className="px-3 py-3 text-center">{pickLang('অফিস স্টাফ', 'Office Staff')}</th>
                  <th className="px-3 py-3 text-center">{pickLang('শিক্ষার্থী', 'Student')}</th>
                  <th className="px-3 py-3 text-center">{pickLang('অভিভাবক', 'Guardian')}</th>
                  <th className="px-4 py-3">{pickLang('কার্যসীমা ও বিবরণ', 'Scope & Details')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {MODULES_MATRIX.map((mod) => (
                  <tr key={mod.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {language === 'bn' ? mod.nameBn : mod.nameEn}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        ✓
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center">
                      {mod.assistant_headteacher ? (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                          ✓
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-400">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {mod.teacher ? (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                          ✓
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-400">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {mod.staff ? (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                          ✓
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-400">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {mod.student ? (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 text-blue-800 font-bold">
                          ✓
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-400">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {mod.guardian ? (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-violet-100 text-violet-800 font-bold">
                          ✓
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-400">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-[11px]">
                      {language === 'bn' ? mod.notesBn : mod.notesEn}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* APPROVAL CONFIRMATION MODAL */}
      {approveConfirmModal && approveConfirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-emerald-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                <h3 className="text-base font-bold text-slate-900">
                  {approveConfirmModal.isReapprove
                    ? pickLang('পুনরায় অ্যাকাউন্ট অনুমোদন নিশ্চিতকরণ', 'Confirm Account Re-Approval')
                    : pickLang('অ্যাকাউন্ট অনুমোদন নিশ্চিতকরণ', 'Confirm Account Approval')}
                </h3>
              </div>
              <button
                onClick={() => setApproveConfirmModal(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              {approveConfirmModal.isReapprove
                ? pickLang(
                    `আপনি কি "${approveConfirmModal.applicantName}"-এর আবেদনটি পুনরায় অনুমোদন করতে চান?`,
                    `Are you sure you want to re-approve "${approveConfirmModal.applicantName}"'s application?`
                  )
                : pickLang(
                    `আপনি কি "${approveConfirmModal.applicantName}"-এর নতুন অ্যাকাউন্ট আবেদনটি অনুমোদন করতে চান?`,
                    `Are you sure you want to approve "${approveConfirmModal.applicantName}"'s new account?`
                  )}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setApproveConfirmModal(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl hover:bg-slate-100 text-xs font-semibold"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmApproveRegistration}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow transition flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                {pickLang('হ্যাঁ, অনুমোদন করুন', 'Yes, Approve')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ACCOUNT SOFT-DELETE & ARCHIVAL CONFIRMATION MODAL */}
      {deleteModal && deleteModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-rose-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                <h3 className="text-base font-bold text-slate-900">
                  {deleteModal.type === 'teacher'
                    ? pickLang('শিক্ষক অ্যাকাউন্ট অপসারণ ও আর্কাইভ', 'Archive Teacher Account')
                    : pickLang('শিক্ষার্থী অ্যাকাউন্ট অপসারণ ও আর্কাইভ', 'Archive Student Account')}
                </h3>
              </div>
              <button
                onClick={() => setDeleteModal(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 space-y-1.5">
                <p className="font-bold">
                  {pickLang('লক্ষ্য ব্যক্তি:', 'Target Account:')}{' '}
                  <span className="font-mono text-slate-900">{deleteModal.name}</span>
                </p>
                <p className="text-[11px] leading-relaxed text-rose-800">
                  <b>{pickLang('গুরুত্বপূর্ণ নিরাপত্তা নিশ্চয়তা:', 'Important Data Safety Guarantee:')}</b>{' '}
                  {pickLang(
                    'অ্যাকাউন্টটি নিষ্ক্রিয়/আর্কাইভ করা হলেও শিক্ষার্থীর পূর্ববর্তী সকল পরীক্ষার ফলাফল, মার্কশিট, ফি আদায় রসিদ এবং দৈনিক উপস্থিতি ডেটাবেজে অক্ষুণ্ণ সংরক্ষিত থাকবে।',
                    'Even after archival/deactivation, all past exam results, marksheets, fee receipts, and daily attendance records remain permanently preserved.'
                  )}
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('অপসারণ / আর্কাইভের সুনির্দিষ্ট কারণ উল্লেখ করুন', 'Specify reason for archival')}{' '}
                  <span className="text-rose-500">*</span>:
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder={pickLang(
                    'যেমন: টিসি গ্রহণ / বদলি / গ্র্যাজুয়েশন / অবসর গ্রহণ...',
                    'e.g. TC issued / transfer / graduation / retirement...'
                  )}
                  value={deleteModal.reason}
                  onChange={(e) => setDeleteModal({ ...deleteModal, reason: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteModal(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl hover:bg-slate-100 font-semibold"
                >
                  {pickLang('বাতিল', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={!deleteModal.reason.trim()}
                  onClick={async () => {
                    const res = await deleteAccountArchival(
                      deleteModal.type,
                      deleteModal.id,
                      deleteModal.name,
                      deleteModal.reason
                    );
                    showFeedback(res.success ? 'success' : 'error', res.message);
                    setDeleteModal(null);
                  }}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold rounded-xl shadow transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  {pickLang('নিশ্চিত করুন ও আর্কাইভ করুন', 'Confirm & Archive')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REJECT REGISTRATION CONFIRMATION MODAL */}
      <ConfirmRejectModal
        isOpen={Boolean(pendingConfirmRejectReg)}
        itemLabel={
          pendingConfirmRejectReg
            ? `${pendingConfirmRejectReg.applicantName} (${pendingConfirmRejectReg.accountType})`
            : undefined
        }
        isSubmitting={isRejectingReg}
        onCancel={() => {
          if (!isRejectingReg) setPendingConfirmRejectReg(null);
        }}
        onConfirm={async () => {
          if (!pendingConfirmRejectReg) return;
          setIsRejectingReg(true);
          const res = await rejectRegistration(pendingConfirmRejectReg.registrationId);
          setIsRejectingReg(false);
          if (res.success) {
            showFeedback(
              'success',
              res.message || pickLang('আবেদন বাতিল ও স্থায়ীভাবে মুছে ফেলা হয়েছে।', 'Registration permanently rejected and deleted.')
            );
            setPendingConfirmRejectReg(null);
          } else {
            showFeedback('error', res.error || pickLang('বাতিলকরণে সমস্যা হয়েছে।', 'Rejection failed.'));
          }
        }}
      />

      {/* DELETE ASSISTANT TEACHER MODAL (Headteacher Exclusive) */}
      <DeleteAssistantTeacherModal
        isOpen={deleteAssistantTeacherModal.isOpen}
        teacher={deleteAssistantTeacherModal.teacher}
        onClose={() => setDeleteAssistantTeacherModal({ isOpen: false, teacher: null })}
        onSuccess={(_deletionLog, message) => {
          showFeedback('success', message);
        }}
        deleteAssistantTeacherAccount={deleteAssistantTeacherAccount}
        requestAssistantDeletionOtp={requestAssistantDeletionOtp}
      />

      {/* CREATE ACCOUNT MODAL */}
      <CreateAccountModal
        isOpen={showCreateAccountModal}
        onClose={() => setShowCreateAccountModal(false)}
      />

      {/* PERMANENT ACCOUNT DELETION MODAL (Teachers, Staff, Accountants) */}
      {permanentDeleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl border border-rose-200 text-xs">
            <div className="flex items-center gap-3 text-rose-700">
              <div className="p-2.5 bg-rose-100 rounded-xl">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  {pickLang('অ্যাকাউন্ট স্থায়ীভাবে ডিলিট', 'Delete Account Permanently')}
                </h3>
                <p className="text-[11px] text-slate-500">{permanentDeleteTarget.name}</p>
              </div>
            </div>
            <p className="text-slate-700 leading-relaxed">
              {pickLang(
                'আপনি কি নিশ্চিতভাবে এই অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলতে চান?',
                'Are you sure you want to permanently delete this account?'
              )}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isPermanentDeleting}
                onClick={() => setPermanentDeleteTarget(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={isPermanentDeleting}
                onClick={async () => {
                  setIsPermanentDeleting(true);
                  const res =
                    permanentDeleteTarget.type === 'teacher'
                      ? deleteTeacher(permanentDeleteTarget.id)
                      : await deleteStaffMember(permanentDeleteTarget.id);
                  setIsPermanentDeleting(false);
                  showFeedback(res.success ? 'success' : 'error', res.message);
                  setPermanentDeleteTarget(null);
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl font-bold shadow-sm cursor-pointer"
              >
                {isPermanentDeleting
                  ? pickLang('ডিলিট হচ্ছে...', 'Deleting...')
                  : pickLang('স্থায়ীভাবে মুছুন', 'Delete Permanently')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
