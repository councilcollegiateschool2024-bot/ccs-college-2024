import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import { AttendanceScreen } from './AttendanceScreen';
import { TeacherAttendanceScreen } from './TeacherAttendanceScreen';
import { MonthlyAttendancePreview } from '../components/attendance/MonthlyAttendancePreview';
import { DailyAbsenceReportPanel } from '../components/attendance/DailyAbsenceReportPanel';
import { QRScanAttendanceScreen } from './QRScanAttendanceScreen';
import { QRCodeManagementScreen } from './QRCodeManagementScreen';
import { LeaveApplication } from '../types';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  getDesignationLocalized,
  localizeServerMessage,
} from '../data/translations';
import {
  calculateDailyWorkingHours,
  computeLeaveDaysAndHours,
  formatTime12HourLocalized,
  getDhakaNow,
} from '../utils/dateUtils';
import {
  formatDhakaTimestamp,
  formatLeaveDurationText,
  getLeaveTypeLabelLocalized,
} from '../components/leave/LeaveManagementWidgets';
import { ConfirmRejectModal } from '../components/common/ConfirmRejectModal';
import {
  CalendarCheck,
  Clock,
  FileText,
  UserCheck,
  CheckCircle2,
  XCircle,
  Plus,
  Calendar,
  Users,
  QrCode,
  AlertCircle,
  X,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

export type AttendanceManagementTab =
  | 'qr_scanner'
  | 'qr_cards'
  | 'student_att'
  | 'teacher_att'
  | 'late_absence_reports'
  | 'leave_management'
  | 'monthly_preview';

interface AttendanceManagementScreenProps {
  initialTab?: AttendanceManagementTab;
  onBack?: () => void;
}

export const AttendanceManagementScreen: React.FC<AttendanceManagementScreenProps> = ({
  initialTab,
  onBack,
}) => {
  const {
    teachers,
    staffMembers,
    students,
    schedule,
    leaveApplications,
    addLeaveApplication,
    reviewLeaveApplication,
    currentRole,
    isAuthenticated,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
    t,
  } = useSchool();

  const dailyWorkingHours =
    schedule.dailyWorkingHours ||
    calculateDailyWorkingHours(
      schedule.openingTime || '08:00',
      schedule.teacherClosingTime || schedule.closingTime || '15:00'
    );

  const [activeTab, setActiveTab] = useState<AttendanceManagementTab>(initialTab || 'qr_scanner');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const todayISO = getDhakaNow().dateISO;

  // New Leave Application Modal State (Full-Day Date Range OR 1-8 Hours)
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [newLeaveType, setNewLeaveType] = useState<LeaveApplication['leaveType']>('sick');
  const [newApplicantType, setNewApplicantType] = useState<'teacher' | 'staff' | 'student'>('student');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(teachers[0]?.id || '');
  const [selectedStaffId, setSelectedStaffId] = useState<string>(staffMembers[0]?.id || '');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || '');
  const [newLeaveDurationType, setNewLeaveDurationType] = useState<'full_day' | 'partial_hours'>('partial_hours');
  const [newLeaveDate, setNewLeaveDate] = useState(todayISO);
  const [newLeaveEndDate, setNewLeaveEndDate] = useState(todayISO);
  const [newLeaveHours, setNewLeaveHours] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8>(1);
  const [newReason, setNewReason] = useState('');

  // Separated Student / Teacher / Staff View + Status Filter + ConfirmRejectModal
  const [leaveGroupTab, setLeaveGroupTab] = useState<'student' | 'teacher' | 'staff'>('student');
  const [leaveStatusFilter, setLeaveStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [pendingRejectLeave, setPendingRejectLeave] = useState<LeaveApplication | null>(null);
  const [isReviewingId, setIsReviewingId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedTeacherId && teachers[0]?.id) setSelectedTeacherId(teachers[0].id);
  }, [teachers, selectedTeacherId]);

  useEffect(() => {
    if (!selectedStaffId && staffMembers[0]?.id) setSelectedStaffId(staffMembers[0].id);
  }, [staffMembers, selectedStaffId]);

  useEffect(() => {
    if (!selectedStudentId && students[0]?.id) setSelectedStudentId(students[0].id);
  }, [students, selectedStudentId]);

  const modalComputedTotals = computeLeaveDaysAndHours(
    {
      leaveDurationType: newLeaveDurationType,
      startDate: newLeaveDate,
      endDate: newLeaveDurationType === 'full_day' ? newLeaveEndDate : newLeaveDate,
      leaveDurationHours: newLeaveDurationType === 'partial_hours' ? newLeaveHours : undefined,
    },
    dailyWorkingHours
  );

  // Handle Leave Approval / Permanent Reject Deletion (Persisted via SchoolContext -> backend)
  const handleApproveLeave = async (id: string) => {
    setIsReviewingId(id);
    const remarks = pickLang('প্রধান শিক্ষক কর্তৃক অনুমোদিত', 'Approved by the Headteacher');
    const res = await reviewLeaveApplication(id, 'approved', remarks);
    setIsReviewingId(null);
    setFeedbackBanner({
      type: res.success ? 'success' : 'error',
      message: localizeServerMessage(res.message, language),
    });
    setTimeout(() => setFeedbackBanner(null), 4000);
  };

  const handleConfirmRejectLeave = async () => {
    if (!pendingRejectLeave) return;
    setIsReviewingId(pendingRejectLeave.id);
    const res = await reviewLeaveApplication(pendingRejectLeave.id, 'rejected');
    setIsReviewingId(null);
    if (res.success) {
      setPendingRejectLeave(null);
      setFeedbackBanner({
        type: 'success',
        message: localizeServerMessage(res.message, language),
      });
      setTimeout(() => setFeedbackBanner(null), 4000);
    } else {
      setPendingRejectLeave(null);
      setFeedbackBanner({
        type: 'error',
        message: localizeServerMessage(res.message, language),
      });
    }
  };

  const handleCreateLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!newReason.trim()) {
      setModalError(pickLang('দয়া করে ছুটির কারণ উল্লেখ করুন।', 'Please specify the reason for leave.'));
      return;
    }
    if (newLeaveDurationType === 'full_day' && (!newLeaveEndDate || newLeaveEndDate < newLeaveDate)) {
      setModalError(
        pickLang('শেষের তারিখ শুরুর তারিখের সমান বা পরবর্তী হতে হবে।', 'End date must be on or after start date.')
      );
      return;
    }

    const matchedTeacher = teachers.find((tch) => tch.id === selectedTeacherId) || teachers[0];
    const matchedStaff = staffMembers.find((stf) => stf.id === selectedStaffId) || staffMembers[0];
    const matchedStudent = students.find((st) => st.id === selectedStudentId) || students[0];

    if (newApplicantType === 'teacher' && !matchedTeacher) {
      setModalError(pickLang('কোনো শিক্ষক প্রোফাইল পাওয়া যায়নি।', 'No teacher profile available.'));
      return;
    }
    if (newApplicantType === 'staff' && !matchedStaff) {
      setModalError(pickLang('কোনো কর্মচারী প্রোফাইল পাওয়া যায়নি।', 'No staff profile available.'));
      return;
    }
    if (newApplicantType === 'student' && !matchedStudent) {
      setModalError(pickLang('কোনো শিক্ষার্থী প্রোফাইল পাওয়া যায়নি।', 'No student profile available.'));
      return;
    }

    const effectiveEndDate = newLeaveDurationType === 'full_day' ? newLeaveEndDate : newLeaveDate;
    const res = await addLeaveApplication({
      applicantType: newApplicantType,
      applicantId:
        newApplicantType === 'teacher'
          ? matchedTeacher!.id
          : newApplicantType === 'staff'
          ? matchedStaff!.id
          : matchedStudent!.id,
      applicantName:
        newApplicantType === 'teacher'
          ? pickLang(matchedTeacher!.nameBangla || '', matchedTeacher!.nameEnglish || '')
          : newApplicantType === 'staff'
          ? pickLang(matchedStaff!.nameBangla || '', matchedStaff!.nameEnglish || '')
          : pickLang(matchedStudent!.nameBangla || '', matchedStudent!.nameEnglish || ''),
      designation:
        newApplicantType === 'teacher'
          ? matchedTeacher!.designation
          : newApplicantType === 'staff'
          ? matchedStaff!.designation
          : undefined,
      classId: newApplicantType === 'student' ? matchedStudent!.classId : undefined,
      section: newApplicantType === 'student' ? matchedStudent!.section : undefined,
      rollNo: newApplicantType === 'student' ? matchedStudent!.rollNo : undefined,
      leaveType: newLeaveType,
      leaveDurationType: newLeaveDurationType,
      leaveDate: newLeaveDate,
      leaveDurationHours: newLeaveDurationType === 'partial_hours' ? newLeaveHours : undefined,
      leaveHours: modalComputedTotals.hours,
      leaveDurationLabel:
        newLeaveDurationType === 'partial_hours'
          ? `${newLeaveHours} Hour${newLeaveHours > 1 ? 's' : ''}`
          : `${modalComputedTotals.days} Day${modalComputedTotals.days > 1 ? 's' : ''} (${modalComputedTotals.hours} hrs)`,
      startDate: newLeaveDate,
      endDate: effectiveEndDate,
      totalDays: modalComputedTotals.days,
      reason: newReason.trim(),
    });

    if (res.success) {
      setShowApplyModal(false);
      setNewReason('');
      setNewLeaveHours(1);
      setNewLeaveEndDate(newLeaveDate);
      setLeaveGroupTab(newApplicantType);
      setLeaveStatusFilter('pending');
      setFeedbackBanner({
        type: 'success',
        message: localizeServerMessage(res.message, language),
      });
      setTimeout(() => setFeedbackBanner(null), 4000);
    } else {
      setModalError(localizeServerMessage(res.message, language));
    }
  };

  const studentLeaves = leaveApplications.filter((l) => l.applicantType === 'student');
  const teacherLeaves = leaveApplications.filter((l) => l.applicantType === 'teacher');
  const staffLeaves = leaveApplications.filter((l) => l.applicantType === 'staff');
  const activeGroupLeaves =
    leaveGroupTab === 'student'
      ? studentLeaves
      : leaveGroupTab === 'staff'
      ? staffLeaves
      : teacherLeaves;
  const filteredGroupLeaves =
    leaveStatusFilter === 'all'
      ? activeGroupLeaves
      : activeGroupLeaves.filter((l) => l.status === leaveStatusFilter);

  const pendingStudentCount = studentLeaves.filter((l) => l.status === 'pending').length;
  const pendingTeacherCount = teacherLeaves.filter((l) => l.status === 'pending').length;
  const pendingStaffCount = staffLeaves.filter((l) => l.status === 'pending').length;
  const pendingCount = leaveApplications.filter((l) => l.status === 'pending').length;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-blue-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <SubPageBackButton onBack={onBack} tone="dark" />
          <div className="p-3 bg-blue-600/30 border border-blue-500/40 rounded-xl text-blue-300">
            <CalendarCheck className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                {pickLang('মডিউল ০২', 'Module 02')}
              </span>
              <span className="text-xs text-blue-200 font-mono font-bold">
                {pickLang('হাজিরা ও ছুটি ব্যবস্থাপনা সিস্টেম', 'Attendance & Leave Management')}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              {pickLang('হাজিরা ও ছুটি ব্যবস্থাপনা', 'Attendance & Leave Management')}
            </h1>
            <p className="text-xs text-blue-200 mt-0.5">
              {pickLang(
                'শিক্ষক ও শিক্ষার্থীদের দৈনিক/মাসিক উপস্থিতি, বিলম্ব ও অনুপস্থিতি রিপোর্ট এবং ছুটি আবেদন ও অনুমোদন',
                'Daily/monthly attendance for teachers & students, late & absence reports, and leave approvals'
              )}
            </p>
          </div>
        </div>

      </div>

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-bold ${
            feedbackBanner.type === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-emerald-50 border-emerald-300 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackBanner.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-700" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            )}
            <span>{feedbackBanner.message}</span>
          </div>
          <button onClick={() => setFeedbackBanner(null)} className="text-slate-500 hover:text-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Single-Box Vertical Menu */}
      <div className="no-print">
        <VerticalMenuBox
          title={pickLang('হাজিরা ব্যবস্থাপনা মেনু', 'Attendance Management Menu')}
          activeId={activeTab}
          items={[
            {
              id: 'qr_scanner',
              label: pickLang('লাইভ কিউআর হাজিরা স্ক্যানার', 'Live QR Attendance Scanner'),
              icon: QrCode,
              onClick: () => setActiveTab('qr_scanner'),
            },
            {
              id: 'qr_cards',
              label: pickLang('কিউআর কোড জেনারেটর ও কার্ড', 'QR Code Generator & Cards'),
              icon: QrCode,
              onClick: () => setActiveTab('qr_cards'),
            },
            {
              id: 'student_att',
              label: pickLang('শিক্ষার্থী হাজিরা শিট', 'Student Attendance Sheet'),
              icon: Users,
              onClick: () => setActiveTab('student_att'),
            },
            {
              id: 'teacher_att',
              label: pickLang('শিক্ষক ও কর্মকর্তা হাজিরা', 'Teacher & Staff Attendance'),
              icon: UserCheck,
              onClick: () => setActiveTab('teacher_att'),
            },
            {
              id: 'late_absence_reports',
              label: pickLang(
                `দৈনিক উপস্থিতি, বিলম্ব ও অনুপস্থিতি রিপোর্ট (${formatTime12HourLocalized(schedule.studentAttendanceDeadline || '08:30', 'bn')} সময়সীমা)`,
                `Daily Present, Late & Absence Reports (${formatTime12HourLocalized(schedule.studentAttendanceDeadline || '08:30', 'en')} Deadline)`
              ),
              icon: Clock,
              onClick: () => setActiveTab('late_absence_reports'),
            },
            {
              id: 'monthly_preview',
              label: pickLang('পূর্ণাঙ্গ মাসিক প্রিভিউ', 'Full Monthly Preview'),
              icon: Calendar,
              onClick: () => setActiveTab('monthly_preview'),
            },
            {
              id: 'leave_management',
              label: pickLang('ছুটি আবেদন ও অনুমোদন', 'Leave Requests & Approval'),
              meta: pickLang(`${formatNumLoc(pendingCount)} অপেক্ষমাণ`, `${pendingCount} pending`),
              icon: FileText,
              onClick: () => setActiveTab('leave_management'),
            },
          ]}
        />
      </div>

      {/* TAB -1: QR Scanner */}
      {activeTab === 'qr_scanner' && (
        <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-md">
          <QRScanAttendanceScreen onOpenQRManagement={() => setActiveTab('qr_cards')} />
        </div>
      )}

      {/* TAB -2: QR Code Management */}
      {activeTab === 'qr_cards' && (
        <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-md">
          <QRCodeManagementScreen onOpenQRScanner={() => setActiveTab('qr_scanner')} />
        </div>
      )}

      {/* TAB 0: Full Monthly Attendance Preview */}
      {activeTab === 'monthly_preview' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <MonthlyAttendancePreview />
        </div>
      )}

      {/* TAB 1: Student Attendance Sheet */}
      {activeTab === 'student_att' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <AttendanceScreen />
        </div>
      )}

      {/* TAB 2: Teacher Attendance */}
      {activeTab === 'teacher_att' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <TeacherAttendanceScreen />
        </div>
      )}

      {/* TAB 3: Daily Absence Report (Unified Students, Teachers & Staff) */}
      {activeTab === 'late_absence_reports' && <DailyAbsenceReportPanel />}

      {/* TAB 4: Leave Management (Separated Student & Teacher Leaves + 1-5 Hours + Reject Reason) */}
      {activeTab === 'leave_management' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-700" />
                  {pickLang('ছুটির আবেদন, পর্যালোচনা ও অনুমোদন (দিন ও ঘণ্টা)', 'Leave Applications, Review & Approval (Days & Hours)')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {pickLang(
                    'শিক্ষার্থী, শিক্ষক ও কর্মচারীদের পূর্ণ দিবস বা ঘণ্টাভিত্তিক ছুটি পরিচালনা করুন',
                    'Manage full-day & hourly leaves for students, teachers, and staff'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setShowApplyModal(true);
                }}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {pickLang('নতুন ছুটির আবেদন', 'New Leave Application')}
              </button>
            </div>

            {/* Separated Group Tabs: Student Leave vs Teacher Leave vs Staff Leave */}
            <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1.5 rounded-xl">
              <button
                type="button"
                onClick={() => setLeaveGroupTab('student')}
                className={`py-2.5 px-2.5 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  leaveGroupTab === 'student'
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>{pickLang('শিক্ষার্থী', 'Students')}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    leaveGroupTab === 'student'
                      ? 'bg-amber-400 text-slate-950'
                      : pendingStudentCount > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {formatNumLoc(pendingStudentCount)} / {formatNumLoc(studentLeaves.length)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setLeaveGroupTab('teacher')}
                className={`py-2.5 px-2.5 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  leaveGroupTab === 'teacher'
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>{pickLang('শিক্ষক', 'Teachers')}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    leaveGroupTab === 'teacher'
                      ? 'bg-amber-400 text-slate-950'
                      : pendingTeacherCount > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {formatNumLoc(pendingTeacherCount)} / {formatNumLoc(teacherLeaves.length)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setLeaveGroupTab('staff')}
                className={`py-2.5 px-2.5 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  leaveGroupTab === 'staff'
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>{pickLang('কর্মচারী', 'Staff')}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    leaveGroupTab === 'staff'
                      ? 'bg-amber-400 text-slate-950'
                      : pendingStaffCount > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {formatNumLoc(pendingStaffCount)} / {formatNumLoc(staffLeaves.length)}
                </span>
              </button>
            </div>

            {/* Status Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  {
                    id: 'pending',
                    bn: 'অপেক্ষমাণ',
                    en: 'Pending',
                    count: activeGroupLeaves.filter((l) => l.status === 'pending').length,
                  },
                  {
                    id: 'approved',
                    bn: 'অনুমোদিত',
                    en: 'Approved',
                    count: activeGroupLeaves.filter((l) => l.status === 'approved').length,
                  },
                  {
                    id: 'rejected',
                    bn: 'বাতিলকৃত',
                    en: 'Rejected',
                    count: activeGroupLeaves.filter((l) => l.status === 'rejected').length,
                  },
                  {
                    id: 'all',
                    bn: 'সকল',
                    en: 'All',
                    count: activeGroupLeaves.length,
                  },
                ] as const
              ).map((pill) => {
                const isActive = leaveStatusFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setLeaveStatusFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {pickLang(pill.bn, pill.en)} ({formatNumLoc(pill.count)})
                  </button>
                );
              })}
            </div>

            {/* Leave Cards List */}
            {filteredGroupLeaves.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                {pickLang(
                  'এই বিভাগে কোনো ছুটির আবেদন পাওয়া যায়নি।',
                  'No leave applications found in this category.'
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredGroupLeaves.map((app) => {
                  const rejectText =
                    app.rejectionReason || (app.status === 'rejected' ? app.reviewRemarks : undefined);
                  const isBusy = isReviewingId === app.id;
                  return (
                    <div
                      key={app.id}
                      className={`p-4 rounded-xl border space-y-3 ${
                        app.status === 'approved'
                          ? 'bg-emerald-50/30 border-emerald-200'
                          : app.status === 'rejected'
                          ? 'bg-rose-50/30 border-rose-200'
                          : 'bg-slate-50/70 border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              app.applicantType === 'teacher'
                                ? 'bg-purple-100 text-purple-800'
                                : app.applicantType === 'staff'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {app.applicantType === 'teacher'
                              ? pickLang('শিক্ষক ছুটি', 'Teacher Leave')
                              : app.applicantType === 'staff'
                              ? pickLang('কর্মচারী ছুটি', 'Staff Leave')
                              : pickLang('শিক্ষার্থী ছুটি', 'Student Leave')}
                          </span>
                          <h3 className="font-bold text-sm text-slate-900">{app.applicantName}</h3>
                          {app.designation && (
                            <span className="text-xs text-slate-600">
                              ({getDesignationLocalized(app.designation, language)})
                            </span>
                          )}
                          {app.classId && (
                            <span className="text-xs text-slate-600">
                              ({getClassNameLocalized(app.classId, language)},{' '}
                              {pickLang('রোল:', 'Roll:')} {formatNumLoc(app.rollNo || 1)},{' '}
                              {getSectionNameLocalized(app.section || 'A', language)})
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 bg-indigo-100 text-indigo-900 rounded text-xs font-bold">
                            {formatLeaveDurationText(app, language, dailyWorkingHours)}
                          </span>
                          {app.status === 'approved' ? (
                            <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 border border-emerald-200 rounded text-xs font-bold inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> {pickLang('অনুমোদিত', 'Approved')}
                            </span>
                          ) : app.status === 'rejected' ? (
                            <span className="px-2.5 py-1 bg-rose-100 text-rose-900 border border-rose-200 rounded text-xs font-bold inline-flex items-center gap-1">
                              <XCircle className="w-3.5 h-3.5" /> {pickLang('বাতিলকৃত', 'Rejected')}
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-200 rounded text-xs font-bold inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" /> {pickLang('অপেক্ষমাণ', 'Pending')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-xs text-slate-700 bg-white p-3 rounded-lg border border-slate-200/80 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                          <span>
                            <strong>{pickLang('ছুটির তারিখ:', 'Leave Date:')}</strong>{' '}
                            {app.endDate && app.endDate !== (app.leaveDate || app.startDate)
                              ? `${formatDateLoc(app.startDate)} – ${formatDateLoc(app.endDate)}`
                              : formatDateLoc(app.leaveDate || app.startDate)}
                          </span>
                          <span>
                            <strong>{pickLang('সময়কাল:', 'Duration:')}</strong>{' '}
                            {formatLeaveDurationText(app, language, dailyWorkingHours)}
                          </span>
                          <span>
                            <strong>{pickLang('ধরন:', 'Type:')}</strong>{' '}
                            {getLeaveTypeLabelLocalized(app.leaveType, pickLang)}
                          </span>
                          <span className="font-mono">
                            <strong>{pickLang('আবেদনের সময়:', 'Application Time:')}</strong>{' '}
                            {formatDhakaTimestamp(app.applicationTime || app.appliedAt, language)}
                          </span>
                        </div>
                        <p className="text-slate-800 font-medium">{app.reason}</p>
                      </div>

                      {app.status === 'approved' && app.reviewedBy && (
                        <div className="text-[11px] text-emerald-900 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">
                          <span className="font-bold">{pickLang('অনুমোদনকারী:', 'Approved by:')}</span>{' '}
                          {app.reviewedBy} • {formatDhakaTimestamp(app.reviewedAt, language)}
                          {app.reviewRemarks && (
                            <div className="mt-0.5">
                              {pickLang('মন্তব্য:', 'Remarks:')} &ldquo;{app.reviewRemarks}&rdquo;
                            </div>
                          )}
                        </div>
                      )}

                      {app.status === 'rejected' && (
                        <div className="text-[11px] text-rose-900 bg-rose-50 p-2.5 rounded-lg border border-rose-200 space-y-0.5">
                          <div>
                            <span className="font-bold">{pickLang('বাতিলের কারণ:', 'Rejection Reason:')}</span>{' '}
                            {rejectText || pickLang('উল্লেখ করা হয়নি', 'Not specified')}
                          </div>
                          {app.reviewedBy && (
                            <div className="text-rose-700">
                              {pickLang('সিদ্ধান্তকারী:', 'Reviewed by:')} {app.reviewedBy} •{' '}
                              {formatDhakaTimestamp(app.reviewedAt, language)}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Review Action Buttons for Headteacher / Admin */}
                      {app.status === 'pending' &&
                        (currentRole === 'headteacher' || currentRole === 'admin') &&
                        isAuthenticated && (
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setPendingRejectLeave(app)}
                              className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded-lg text-xs font-bold transition cursor-pointer disabled:opacity-60"
                            >
                              {pickLang('বাতিল করুন (Reject)', 'Reject')}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleApproveLeave(app.id)}
                              className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isBusy
                                ? pickLang('প্রক্রিয়াধীন...', 'Processing...')
                                : pickLang('অনুমোদন করুন (Approve)', 'Approve')}
                            </button>
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Confirmation Modal (Permanent Delete) */}
      <ConfirmRejectModal
        isOpen={Boolean(pendingRejectLeave)}
        itemLabel={
          pendingRejectLeave
            ? `${pendingRejectLeave.applicantName} (${formatLeaveDurationText(
                pendingRejectLeave,
                language,
                dailyWorkingHours
              )})`
            : undefined
        }
        isSubmitting={Boolean(isReviewingId)}
        onCancel={() => {
          if (!isReviewingId) setPendingRejectLeave(null);
        }}
        onConfirm={handleConfirmRejectLeave}
      />

      {/* Apply Leave Modal (Full Day Date Range OR 1-8 Hours, Student / Teacher / Staff) */}
      {showApplyModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {pickLang('নতুন ছুটির আবেদন দাখিল করুন', 'Submit Leave Application')}
            </h3>

            {modalError && (
              <div className="p-2.5 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateLeave} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {pickLang('আবেদনকারীর ধরন:', 'Applicant Type:')}
                </label>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      name="appType"
                      checked={newApplicantType === 'student'}
                      onChange={() => setNewApplicantType('student')}
                    />
                    {pickLang('শিক্ষার্থী', 'Student')}
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      name="appType"
                      checked={newApplicantType === 'teacher'}
                      onChange={() => setNewApplicantType('teacher')}
                    />
                    {pickLang('শিক্ষক', 'Teacher')}
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      name="appType"
                      checked={newApplicantType === 'staff'}
                      onChange={() => setNewApplicantType('staff')}
                    />
                    {pickLang('কর্মচারী', 'Staff')}
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {newApplicantType === 'teacher'
                    ? pickLang('শিক্ষক নির্বাচন করুন:', 'Select Teacher:')
                    : newApplicantType === 'staff'
                    ? pickLang('কর্মচারী নির্বাচন করুন:', 'Select Staff:')
                    : pickLang('শিক্ষার্থী নির্বাচন করুন:', 'Select Student:')}
                </label>
                {newApplicantType === 'teacher' ? (
                  <select
                    value={selectedTeacherId}
                    onChange={(e) => setSelectedTeacherId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    {teachers.length === 0 ? (
                      <option value="">{pickLang('কোনো শিক্ষক নেই', 'No teachers found')}</option>
                    ) : (
                      teachers.map((tch) => (
                        <option key={tch.id} value={tch.id}>
                          {pickLang(tch.nameBangla, tch.nameEnglish)} ({getDesignationLocalized(tch.designation, language)})
                        </option>
                      ))
                    )}
                  </select>
                ) : newApplicantType === 'staff' ? (
                  <select
                    value={selectedStaffId}
                    onChange={(e) => setSelectedStaffId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    {staffMembers.length === 0 ? (
                      <option value="">{pickLang('কোনো কর্মচারী নেই', 'No staff found')}</option>
                    ) : (
                      staffMembers.map((stf) => (
                        <option key={stf.id} value={stf.id}>
                          {pickLang(stf.nameBangla, stf.nameEnglish)} ({getDesignationLocalized(stf.designation, language)})
                        </option>
                      ))
                    )}
                  </select>
                ) : (
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {formatNumLoc(st.rollNo)}. {pickLang(st.nameBangla, st.nameEnglish)} ({getClassNameLocalized(st.classId, language)})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNewLeaveDurationType('partial_hours')}
                  className={`py-2 px-2.5 rounded-lg border font-bold text-center cursor-pointer ${
                    newLeaveDurationType === 'partial_hours'
                      ? 'bg-blue-700 text-white border-blue-800'
                      : 'bg-slate-50 text-slate-700 border-slate-300'
                  }`}
                >
                  {pickLang('ঘণ্টাভিত্তিক (১–৮ ঘ.)', 'Hourly (1–8 Hrs)')}
                </button>
                <button
                  type="button"
                  onClick={() => setNewLeaveDurationType('full_day')}
                  className={`py-2 px-2.5 rounded-lg border font-bold text-center cursor-pointer ${
                    newLeaveDurationType === 'full_day'
                      ? 'bg-blue-700 text-white border-blue-800'
                      : 'bg-slate-50 text-slate-700 border-slate-300'
                  }`}
                >
                  {pickLang('পূর্ণ দিবস / তারিখ', 'Full Day / Range')}
                </button>
              </div>

              <div className={`grid ${newLeaveDurationType === 'full_day' ? 'grid-cols-2' : 'grid-cols-2'} gap-2`}>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    {newLeaveDurationType === 'full_day'
                      ? pickLang('শুরুর তারিখ:', 'Start Date:')
                      : pickLang('ছুটির তারিখ:', 'Leave Date:')}
                  </label>
                  <input
                    type="date"
                    required
                    value={newLeaveDate}
                    onChange={(e) => {
                      setNewLeaveDate(e.target.value);
                      if (newLeaveEndDate < e.target.value) setNewLeaveEndDate(e.target.value);
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                {newLeaveDurationType === 'full_day' ? (
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {pickLang('শেষের তারিখ:', 'End Date:')}
                    </label>
                    <input
                      type="date"
                      required
                      min={newLeaveDate}
                      value={newLeaveEndDate}
                      onChange={(e) => setNewLeaveEndDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {pickLang('ছুটির ধরন:', 'Leave Type:')}
                    </label>
                    <select
                      value={newLeaveType}
                      onChange={(e) => setNewLeaveType(e.target.value as any)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                    >
                      <option value="sick">{pickLang('অসুস্থতাজনিত ছুটি', 'Sick Leave')}</option>
                      <option value="casual">{pickLang('নৈমিত্তিক ছুটি', 'Casual Leave')}</option>
                      <option value="emergency">{pickLang('জরুরি পারিবারিক কারণ', 'Emergency Family Leave')}</option>
                      <option value="other">{pickLang('অন্যান্য', 'Other')}</option>
                    </select>
                  </div>
                )}
              </div>

              {newLeaveDurationType === 'full_day' && (
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    {pickLang('ছুটির ধরন:', 'Leave Type:')}
                  </label>
                  <select
                    value={newLeaveType}
                    onChange={(e) => setNewLeaveType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="sick">{pickLang('অসুস্থতাজনিত ছুটি', 'Sick Leave')}</option>
                    <option value="casual">{pickLang('নৈমিত্তিক ছুটি', 'Casual Leave')}</option>
                    <option value="emergency">{pickLang('জরুরি পারিবারিক কারণ', 'Emergency Family Leave')}</option>
                    <option value="other">{pickLang('অন্যান্য', 'Other')}</option>
                  </select>
                </div>
              )}

              {newLeaveDurationType === 'partial_hours' && (
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    {pickLang('ছুটির সময়কাল (১–৮ ঘণ্টা):', 'Leave Duration (1–8 Hours):')}
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([1, 2, 3, 4, 5, 6, 7, 8] as const).map((hrs) => (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() => setNewLeaveHours(hrs)}
                        className={`py-2 rounded-lg border text-center font-bold cursor-pointer ${
                          newLeaveHours === hrs
                            ? 'bg-blue-700 text-white border-blue-800'
                            : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-blue-50'
                        }`}
                      >
                        {formatNumLoc(hrs)} {language === 'bn' ? 'ঘণ্টা' : 'Hr'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-between text-[11px] font-bold text-indigo-950">
                <span>{pickLang('মোট ছুটি:', 'Calculated Leave:')}</span>
                <span className="font-mono">
                  {formatNumLoc(modalComputedTotals.days)} {pickLang('দিন', 'day(s)')} ·{' '}
                  {formatNumLoc(modalComputedTotals.hours)} {pickLang('ঘণ্টা', 'hrs')}
                </span>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {pickLang('ছুটির কারণ:', 'Reason for Leave:')}
                </label>
                <textarea
                  rows={3}
                  required
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  placeholder={pickLang('বিস্তারিত কারণ লিখুন...', 'Enter detailed reason...')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowApplyModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg cursor-pointer"
                >
                  {pickLang('আবেদন জমা দিন', 'Submit Application')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
