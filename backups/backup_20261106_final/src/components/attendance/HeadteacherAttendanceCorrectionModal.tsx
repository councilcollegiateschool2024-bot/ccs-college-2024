import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { AttendanceStatus, Student, Teacher } from '../../types';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  History,
  Save,
  UserCheck,
} from 'lucide-react';

interface HeadteacherAttendanceCorrectionModalProps {
  onClose: () => void;
  targetPersonId?: string;
  targetType?: 'student' | 'teacher';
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
    studentAttendance,
    teacherAttendance,
    correctAttendanceRecord,
  } = useSchool();

  const [personType, setPersonType] = useState<'student' | 'teacher'>(targetType);
  const [selectedPersonId, setSelectedPersonId] = useState<string>(
    targetPersonId || (targetType === 'student' ? students[0]?.id || '' : teachers[0]?.id || '')
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    targetDate || new Date().toISOString().split('T')[0]
  );
  const [newStatus, setNewStatus] = useState<AttendanceStatus>('present');
  const [correctionReason, setCorrectionReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Find record
  const currentStudentRecord = studentAttendance.find(
    (r) => r.studentId === selectedPersonId && r.date === selectedDate
  );
  const currentTeacherRecord = teacherAttendance.find(
    (r) => r.teacherId === selectedPersonId && r.date === selectedDate
  );

  const currentStatus = personType === 'student'
    ? currentStudentRecord?.status || 'not_marked'
    : currentTeacherRecord?.status || 'not_marked';

  const currentRecordId = personType === 'student'
    ? currentStudentRecord?.id || `att-${selectedPersonId}-${selectedDate}`
    : currentTeacherRecord?.id || `t-att-${selectedPersonId}-${selectedDate}`;

  const currentAuditTrail = personType === 'student'
    ? currentStudentRecord?.auditTrail || []
    : currentTeacherRecord?.auditTrail || [];

  const handleCorrect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionReason.trim()) {
      setMessage({ type: 'error', text: 'উপস্থিতি সংশোধনের কারণ উল্লেখ করা বাধ্যতামূলক।' });
      return;
    }

    setIsSubmitting(true);
    setMessage(null);

    const res = await correctAttendanceRecord(
      currentRecordId,
      personType === 'teacher',
      newStatus,
      correctionReason.trim()
    );

    setIsSubmitting(false);

    if (res.success) {
      setMessage({ type: 'success', text: res.message });
      setTimeout(() => {
        onClose();
      }, 1500);
    } else {
      setMessage({ type: 'error', text: res.message });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-amber-700 to-amber-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="w-6 h-6 text-amber-300" />
            <div>
              <h3 className="font-bold text-base">প্রধান শিক্ষক উপস্থিতি সংশোধন পোর্টাল</h3>
              <p className="text-xs text-amber-100">বাধ্যতামূলক কারণ ও পূর্ণাঙ্গ অডিট ট্রেইল সংরক্ষণ</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1">
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleCorrect} className="p-5 space-y-4 text-xs">
          {/* Target Type Selector */}
          <div className="flex rounded-lg overflow-hidden border border-slate-300">
            <button
              type="button"
              onClick={() => {
                setPersonType('student');
                setSelectedPersonId(students[0]?.id || '');
              }}
              className={`flex-1 py-1.5 font-bold ${
                personType === 'student' ? 'bg-amber-700 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              শিক্ষার্থী উপস্থিতি
            </button>
            <button
              type="button"
              onClick={() => {
                setPersonType('teacher');
                setSelectedPersonId(teachers[0]?.id || '');
              }}
              className={`flex-1 py-1.5 font-bold ${
                personType === 'teacher' ? 'bg-amber-700 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              শিক্ষক উপস্থিতি
            </button>
          </div>

          {/* Select Person & Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {personType === 'student' ? 'শিক্ষার্থী নির্বাচন' : 'শিক্ষক নির্বাচন'}
              </label>
              <select
                value={selectedPersonId}
                onChange={(e) => setSelectedPersonId(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 bg-white"
              >
                {personType === 'student'
                  ? students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.rollNo}. {s.nameBangla} ({s.classId})
                      </option>
                    ))
                  : teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nameEnglish} ({t.designation})
                      </option>
                    ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">তারিখ (Date)</label>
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
          <div className="p-3 bg-slate-50 border rounded-xl flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-500 block">বর্তমান সংরক্ষিত স্ট্যাটাস:</span>
              <span className="font-bold text-slate-800 capitalize">
                {currentStatus === 'present'
                  ? 'উপস্থিত (Present)'
                  : currentStatus === 'late'
                  ? 'বিলম্ব (Late)'
                  : currentStatus === 'absent'
                  ? 'অনুপস্থিত (Absent)'
                  : currentStatus === 'leave' || currentStatus === 'excused'
                  ? 'অনুমোদিত ছুটি (Approved Leave)'
                  : 'অনির্ধারিত (Not Marked)'}
              </span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">আইডি: {currentRecordId}</span>
          </div>

          {/* New Status Selector */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">নতুন সংশোধিত স্ট্যাটাস</label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'present', label: 'উপস্থিত', color: 'hover:border-emerald-500' },
                { id: 'late', label: 'বিলম্ব', color: 'hover:border-amber-500' },
                { id: 'absent', label: 'অনুপস্থিত', color: 'hover:border-red-500' },
                { id: 'leave', label: 'অনুমোদিত ছুটি', color: 'hover:border-blue-500' },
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
              সংশোধনের সুনির্দিষ্ট কারণ <span className="text-red-500">* (বাধ্যতামূলক)</span>
            </label>
            <textarea
              rows={3}
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              placeholder="উদাহরণ: অভিভাবকের চিকিৎসা সনদ দাখিল করায় ছুটি মঞ্জুর করা হলো / জিপিএস নেটওয়ার্ক ত্রুটির কারণে উপস্থিতি সংশোধন..."
              className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs"
              required
            />
          </div>

          {/* Previous Audit Logs */}
          {currentAuditTrail.length > 0 && (
            <div className="p-3 bg-slate-50 border rounded-xl space-y-1.5 max-h-28 overflow-y-auto">
              <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center">
                <History className="w-3 h-3 mr-1" /> পূর্ববর্তী সংশোধনের ইতিহাস
              </span>
              {currentAuditTrail.map((log: any, idx: number) => (
                <div key={idx} className="text-[10px] text-slate-600 border-l-2 border-amber-500 pl-2">
                  <span className="font-bold">{log.modifiedBy}</span> ({log.timestamp.split('T')[0]}): {log.reason}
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
              বাতিল
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !correctionReason.trim()}
              className={`px-5 py-2 rounded-xl font-bold flex items-center space-x-1.5 text-white shadow-md ${
                !isSubmitting && correctionReason.trim()
                  ? 'bg-amber-700 hover:bg-amber-800'
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>{isSubmitting ? 'সংরক্ষণ হচ্ছে...' : 'হাজিরা সংশোধন সংরক্ষণ করুন'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
