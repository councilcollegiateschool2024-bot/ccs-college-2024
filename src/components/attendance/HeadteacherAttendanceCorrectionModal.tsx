import React, { useState, useEffect } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { AttendanceStatus } from '../../types';
import { getDhakaNow } from '../../utils/dateUtils';
import {
  getClassNameLocalized,
  getDesignationLocalized,
  localizeServerMessage,
} from '../../data/translations';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  History,
  Save,
  Lock,
} from 'lucide-react';

interface HeadteacherAttendanceCorrectionModalProps {
  onClose: () => void;
  targetPersonId?: string;
  targetType?: 'student' | 'teacher' | 'staff';
  targetDate?: string;
}

export const HeadteacherAttendanceCorrectionModal: React.FC<HeadteacherAttendanceCorrectionModalProps> = ({
  onClose,
  targetPersonId,
  targetType = 'student',
  targetDate,
}) => {
  const {
    students,
    teachers,
    staffMembers,
    classes,
    studentAttendance,
    teacherAttendance,
    staffAttendance,
    correctAttendanceRecord,
    currentRole,
    isAuthenticated,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
  } = useSchool();

  const isHeadteacherAuthenticated = (currentRole === 'headteacher' || currentRole === 'admin') && isAuthenticated;

  const resolveDefaultPersonId = (type: 'student' | 'teacher' | 'staff') => {
    if (type === 'student') return students[0]?.id || '';
    if (type === 'teacher') return teachers[0]?.id || '';
    return staffMembers[0]?.id || '';
  };

  const [personType, setPersonType] = useState<'student' | 'teacher' | 'staff'>(targetType);
  const [selectedPersonId, setSelectedPersonId] = useState<string>(
    targetPersonId || resolveDefaultPersonId(targetType)
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    targetDate || getDhakaNow().dateISO
  );
  const [newStatus, setNewStatus] = useState<AttendanceStatus>('present');
  const [correctionReason, setCorrectionReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setPersonType(targetType);
    if (targetPersonId) {
      setSelectedPersonId(targetPersonId);
    }
    if (targetDate) {
      setSelectedDate(targetDate);
    }
  }, [targetType, targetPersonId, targetDate]);

  const currentStudentRecord = studentAttendance.find(
    (r) => r.studentId === selectedPersonId && r.date === selectedDate
  );
  const currentTeacherRecord = teacherAttendance.find(
    (r) => r.teacherId === selectedPersonId && r.date === selectedDate
  );
  const currentStaffRecord = staffAttendance.find(
    (r) => r.staffId === selectedPersonId && r.date === selectedDate
  );

  const currentStatus =
    personType === 'student'
      ? currentStudentRecord?.status || 'not_marked'
      : personType === 'teacher'
      ? currentTeacherRecord?.status || 'not_marked'
      : currentStaffRecord?.status || 'not_marked';

  const currentRecordId =
    personType === 'student'
      ? currentStudentRecord?.id || `att-${selectedPersonId}-${selectedDate}`
      : personType === 'teacher'
      ? currentTeacherRecord?.id || `t-att-${selectedPersonId}-${selectedDate}`
      : currentStaffRecord?.id || `stf-att-${selectedPersonId}-${selectedDate}`;

  const currentAuditTrail =
    personType === 'student'
      ? currentStudentRecord?.auditTrail || []
      : personType === 'teacher'
      ? currentTeacherRecord?.auditTrail || []
      : currentStaffRecord?.auditTrail || [];

  const handleCorrect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isHeadteacherAuthenticated) {
      setMessage({
        type: 'error',
        text: pickLang(
          'শুধুমাত্র লগইনকৃত প্রধান শিক্ষক চূড়ান্ত উপস্থিতি রেকর্ড সংশোধন করতে পারবেন।',
          'Only the authenticated Headteacher can edit finalized attendance records.'
        ),
      });
      return;
    }

    if (!correctionReason.trim()) {
      setMessage({
        type: 'error',
        text: pickLang(
          'উপস্থিতি সংশোধনের কারণ উল্লেখ করা বাধ্যতামূলক।',
          'Providing a reason for attendance correction is mandatory.'
        ),
      });
      return;
    }

    setIsSubmitting(true);
    setMessage(null);

    const statusPayload =
      personType !== 'student' && newStatus === 'leave' ? 'on_leave' : newStatus;

    const res = await correctAttendanceRecord(
      currentRecordId,
      personType !== 'student',
      statusPayload,
      correctionReason.trim()
    );

    setIsSubmitting(false);

    if (res.success) {
      setMessage({ type: 'success', text: localizeServerMessage(res.message, language) });
      setTimeout(() => {
        onClose();
      }, 1200);
    } else {
      setMessage({ type: 'error', text: localizeServerMessage(res.message, language) });
    }
  };

  const getStatusLabel = (st: string) => {
    switch (st) {
      case 'present':
        return pickLang('উপস্থিত', 'Present');
      case 'late':
        return pickLang('বিলম্ব', 'Late');
      case 'absent':
        return pickLang('অনুপস্থিত', 'Absent');
      case 'leave':
      case 'excused':
      case 'on_leave':
        return pickLang('অনুমোদিত ছুটি', 'Approved Leave');
      default:
        return pickLang('অনির্ধারিত', 'Not Marked');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-amber-700 to-amber-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="w-6 h-6 text-amber-300" />
            <div>
              <h3 className="font-bold text-base">
                {pickLang('প্রধান শিক্ষক উপস্থিতি সংশোধন পোর্টাল', 'Headteacher Attendance Correction Portal')}
              </h3>
              <p className="text-xs text-amber-100">
                {pickLang('বাধ্যতামূলক কারণ ও পূর্ণাঙ্গ অডিট ট্রেইল সংরক্ষণ', 'Mandatory reason & full audit trail logging')}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1">
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleCorrect} className="p-5 space-y-4 text-xs">
          {!isHeadteacherAuthenticated && (
            <div className="p-3 bg-rose-50 border border-rose-300 text-rose-900 rounded-xl flex items-center gap-2 font-semibold">
              <Lock className="w-4 h-4 text-rose-700 flex-shrink-0" />
              <span>
                {pickLang(
                  'প্রধান শিক্ষক হিসেবে লগইন ছাড়া উপস্থিতি সংশোধন করা যাবে না।',
                  'You must be logged in as the Headteacher to modify finalized attendance.'
                )}
              </span>
            </div>
          )}

          {/* Target Type Selector */}
          <div className="grid grid-cols-3 rounded-lg overflow-hidden border border-slate-300">
            <button
              type="button"
              onClick={() => {
                setPersonType('student');
                setSelectedPersonId(students[0]?.id || '');
              }}
              className={`py-1.5 font-bold ${
                personType === 'student' ? 'bg-amber-700 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {pickLang('শিক্ষার্থী', 'Student')}
            </button>
            <button
              type="button"
              onClick={() => {
                setPersonType('teacher');
                setSelectedPersonId(teachers[0]?.id || '');
              }}
              className={`py-1.5 font-bold border-x border-slate-300 ${
                personType === 'teacher' ? 'bg-amber-700 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {pickLang('শিক্ষক', 'Teacher')}
            </button>
            <button
              type="button"
              onClick={() => {
                setPersonType('staff');
                setSelectedPersonId(staffMembers[0]?.id || '');
              }}
              className={`py-1.5 font-bold ${
                personType === 'staff' ? 'bg-amber-700 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {pickLang('কর্মচারী', 'Staff')}
            </button>
          </div>

          {/* Select Person & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {personType === 'student'
                  ? pickLang('শিক্ষার্থী নির্বাচন', 'Select Student')
                  : personType === 'teacher'
                  ? pickLang('শিক্ষক নির্বাচন', 'Select Teacher')
                  : pickLang('কর্মচারী নির্বাচন', 'Select Staff Member')}
              </label>
              <select
                value={selectedPersonId}
                onChange={(e) => setSelectedPersonId(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 bg-white"
              >
                {personType === 'student'
                  ? students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {formatNumLoc(s.rollNo)}. {pickLang(s.nameBangla, s.nameEnglish)} —{' '}
                        {getClassNameLocalized(s.classId, language, classes)}
                      </option>
                    ))
                  : personType === 'teacher'
                  ? teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {pickLang(t.nameBangla, t.nameEnglish)} —{' '}
                        {getDesignationLocalized(t.designation, language)}
                      </option>
                    ))
                  : staffMembers.map((stf) => (
                      <option key={stf.id} value={stf.id}>
                        {pickLang(stf.nameBangla, stf.nameEnglish)} —{' '}
                        {getDesignationLocalized(stf.designation, language)}
                      </option>
                    ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('তারিখ', 'Date')}
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 font-mono"
                required
              />
            </div>
          </div>

          {/* Current Status Display */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] text-slate-500 block">
                {pickLang('বর্তমান সংরক্ষিত স্থিতি:', 'Current Saved Status:')}
              </span>
              <span className="font-bold text-slate-800">{getStatusLabel(currentStatus)}</span>
            </div>
            <span className="text-[11px] text-slate-500 font-mono">
              {pickLang('আইডি:', 'ID:')} {currentRecordId}
            </span>
          </div>

          {/* New Status Selector */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {pickLang('নতুন সংশোধিত স্থিতি', 'New Corrected Status')}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'present', label: pickLang('উপস্থিত', 'Present'), color: 'hover:border-emerald-500' },
                { id: 'late', label: pickLang('বিলম্ব', 'Late'), color: 'hover:border-amber-500' },
                { id: 'absent', label: pickLang('অনুপস্থিত', 'Absent'), color: 'hover:border-red-500' },
                { id: 'leave', label: pickLang('অনুমোদিত ছুটি', 'Approved Leave'), color: 'hover:border-blue-500' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNewStatus(item.id as AttendanceStatus)}
                  className={`p-2 rounded-lg border text-center font-bold transition-all ${
                    newStatus === item.id
                      ? 'border-amber-600 bg-amber-50 text-amber-900 ring-2 ring-amber-500/30'
                      : 'border-slate-200 bg-white text-slate-700 ' + item.color
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mandatory Reason */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {pickLang('সংশোধনের সুনির্দিষ্ট কারণ', 'Specific Reason for Correction')}{' '}
              <span className="text-red-500">* {pickLang('বাধ্যতামূলক', 'Required')}</span>
            </label>
            <textarea
              rows={3}
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              placeholder={pickLang(
                'উদাহরণ: অভিভাবকের চিকিৎসা সনদ দাখিল করায় ছুটি মঞ্জুর করা হলো অথবা নেটওয়ার্ক ত্রুটির কারণে উপস্থিতি সংশোধন...',
                'Example: Leave granted upon submitting medical certificate, or attendance corrected due to reporting delay...'
              )}
              className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs"
              required
            />
          </div>

          {/* Previous Audit Logs */}
          {currentAuditTrail.length > 0 && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 max-h-28 overflow-y-auto">
              <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center">
                <History className="w-3 h-3 mr-1" />{' '}
                {pickLang('পূর্ববর্তী সংশোধনের ইতিহাস', 'Previous Correction History')}
              </span>
              {currentAuditTrail.map((log: any, idx: number) => (
                <div key={idx} className="text-[10px] text-slate-700 bg-white border border-slate-200 rounded-lg p-2">
                  <span className="font-bold">{log.modifiedBy}</span> ({formatDateLoc(log.timestamp)}):{' '}
                  {log.oldStatus ? `${log.oldStatus} → ${log.newStatus} · ` : ''}{log.reason}
                </div>
              ))}
            </div>
          )}

          {message && (
            <div
              className={`p-3 rounded-xl flex items-center text-xs ${
                message.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600 flex-shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 mr-1.5 text-red-600 flex-shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          <div className="flex justify-end space-x-2 pt-2 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-200"
            >
              {pickLang('বাতিল', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={!isHeadteacherAuthenticated || isSubmitting || !correctionReason.trim()}
              className={`px-5 py-2 rounded-xl font-bold flex items-center space-x-1.5 text-white ${
                isHeadteacherAuthenticated && !isSubmitting && correctionReason.trim()
                  ? 'bg-amber-700 hover:bg-amber-800'
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? pickLang('সংরক্ষণ হচ্ছে...', 'Saving...')
                  : pickLang('হাজিরা সংশোধন সংরক্ষণ করুন', 'Save Attendance Correction')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

