import React, { useMemo, useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { smsService, SmsSendBatchResponse, getStoredAuthToken } from '../../utils/apiClient';
import { getClassNameLocalized } from '../../data/translations';
import {
  MessageSquare,
  Send,
  X,
  Users,
  GraduationCap,
  Phone,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

interface DirectSmsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast?: (msg: string) => void;
}

type TargetMode = 'custom' | 'class' | 'students' | 'all_students' | 'teachers' | 'all_teachers';

export const DirectSmsModal: React.FC<DirectSmsModalProps> = ({
  isOpen,
  onClose,
  onSuccessToast,
}) => {
  const {
    students,
    teachers,
    classes,
    schoolInfo,
    currentUser,
    currentRole,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const isAuthority =
    currentRole === 'admin' ||
    currentRole === 'headteacher' ||
    currentRole === 'assistant_headteacher';

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'active'),
    [students]
  );
  const activeTeachers = useMemo(
    () => teachers.filter((t) => !t.accountDeleted && !t.isSubAccountDisabled && t.status !== 'inactive'),
    [teachers]
  );

  const [targetMode, setTargetMode] = useState<TargetMode>(
    activeStudents.length > 0 ? 'class' : 'custom'
  );
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || 'class_1');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>([]);
  const [customPhonesInput, setCustomPhonesInput] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [message, setMessage] = useState<string>('');

  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sendResult, setSendResult] = useState<SmsSendBatchResponse | null>(null);

  if (!isOpen) return null;

  const token = currentUser?.token || getStoredAuthToken();
  const schoolName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);

  const classStudentPhoneCount = activeStudents.filter(
    (s) =>
      (selectedClassId === 'all' || s.classId === selectedClassId) &&
      Boolean((s.guardianMobile || s.mobile || '').trim())
  ).length;

  const filteredStudents = activeStudents.filter((s) => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (s.nameBangla || '').toLowerCase().includes(q) ||
      (s.nameEnglish || '').toLowerCase().includes(q) ||
      String(s.rollNo || '').includes(q) ||
      (s.guardianMobile || s.mobile || '').includes(q)
    );
  });

  const handleToggleStudent = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleToggleTeacher = (id: string) => {
    setSelectedTeacherIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const applyTemplate = (tpl: 'holiday' | 'meeting' | 'fee') => {
    if (tpl === 'holiday') {
      setMessage(
        language === 'bn'
          ? `${schoolInfo.nameBangla}: এতদ্বারা জানানো যাচ্ছে যে, আগামীকাল বিদ্যালয়ের শ্রেণি কার্যক্রম বন্ধ থাকবে। ধন্যবাদ।`
          : `${schoolInfo.nameEnglish}: Please be informed that school classes will remain closed tomorrow. Thank you.`
      );
    } else if (tpl === 'meeting') {
      setMessage(
        language === 'bn'
          ? `${schoolInfo.nameBangla}: আগামীকাল সকাল ১০:০০ টায় অভিভাবক ও শিক্ষকদের জরুরি মতবিনিময় সভা অনুষ্ঠিত হবে। আপনার উপস্থিতি একান্ত কাম্য।`
          : `${schoolInfo.nameEnglish}: An urgent guardian-teacher meeting will be held tomorrow at 10:00 AM. Your presence is kindly requested.`
      );
    } else {
      setMessage(
        language === 'bn'
          ? `${schoolInfo.nameBangla}: সম্মানিত অভিভাবক, অনুগ্রহ করে চলতি মাসের বকেয়া বেতন ও ফি পরিশোধ করার জন্য অনুরোধ করা হলো।`
          : `${schoolInfo.nameEnglish}: Dear Guardian, please clear the current month's due tuition fee at your earliest convenience.`
      );
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSendResult(null);

    const trimmedMsg = message.trim();
    if (!trimmedMsg) {
      setErrorMsg(pickLang('অনুগ্রহ করে এসএমএস বার্তা লিখুন।', 'Please enter an SMS message.'));
      return;
    }

    if (targetMode === 'custom' && !customPhonesInput.trim()) {
      setErrorMsg(
        pickLang('কমপক্ষে একটি মোবাইল নম্বর লিখুন।', 'Please enter at least one phone number.')
      );
      return;
    }
    if (targetMode === 'students' && selectedStudentIds.length === 0) {
      setErrorMsg(
        pickLang('কমপক্ষে একজন শিক্ষার্থী নির্বাচন করুন।', 'Please select at least one student.')
      );
      return;
    }
    if (targetMode === 'teachers' && selectedTeacherIds.length === 0) {
      setErrorMsg(
        pickLang('কমপক্ষে একজন শিক্ষক নির্বাচন করুন।', 'Please select at least one teacher.')
      );
      return;
    }

    setSending(true);
    try {
      const res = await smsService.sendSms(
        {
          message: trimmedMsg,
          targetType: targetMode,
          classId: targetMode === 'class' ? selectedClassId : undefined,
          studentIds: targetMode === 'students' ? selectedStudentIds : undefined,
          teacherIds: targetMode === 'teachers' ? selectedTeacherIds : undefined,
          customPhones: targetMode === 'custom' ? customPhonesInput : undefined,
          triggerType: 'manual',
        },
        token,
        language
      );
      setSendResult(res);
      if (res.success && res.sentCount > 0 && onSuccessToast) {
        onSuccessToast(
          res.message ||
            pickLang(
              `${res.sentCount}টি এসএমএস সফলভাবে পাঠানো হয়েছে।`,
              `Successfully sent ${res.sentCount} SMS message(s).`
            )
        );
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          pickLang('এসএমএস পাঠানো যায়নি।', 'Failed to send SMS.')
      );
    } finally {
      setSending(false);
    }
  };

  const modeOptions: Array<{
    id: TargetMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }> = [
    {
      id: 'class',
      label: pickLang('শ্রেণিভিত্তিক', 'By Class'),
      icon: GraduationCap,
      visible: true,
    },
    {
      id: 'students',
      label: pickLang('নির্বাচিত শিক্ষার্থী', 'Select Students'),
      icon: Users,
      visible: true,
    },
    {
      id: 'all_students',
      label: pickLang('সকল শিক্ষার্থী', 'All Students'),
      icon: Users,
      visible: isAuthority,
    },
    {
      id: 'teachers',
      label: pickLang('নির্বাচিত শিক্ষক', 'Select Teachers'),
      icon: Users,
      visible: true,
    },
    {
      id: 'all_teachers',
      label: pickLang('সকল শিক্ষক', 'All Teachers'),
      icon: Users,
      visible: isAuthority,
    },
    {
      id: 'custom',
      label: pickLang('কাস্টম নম্বর', 'Custom Numbers'),
      icon: Phone,
      visible: true,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
      data-testid="direct-sms-modal"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full my-8 p-5 sm:p-6 text-xs space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {pickLang('সরাসরি এসএমএস পাঠান (SMSGat Live)', 'Send Direct / Bulk SMS (SMSGat Live)')}
              </h2>
              <p className="text-[11px] text-slate-500">
                {schoolName} · {pickLang('তাৎক্ষণিক রিয়েল এসএমএস ডেলিভারি', 'Immediate real SMS dispatch')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSend} className="space-y-4">
          {/* Recipient Mode Pills */}
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">
              {pickLang('প্রাপক নির্বাচন করুন *', 'Select Recipients *')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {modeOptions
                .filter((m) => m.visible)
                .map((opt) => {
                  const Icon = opt.icon;
                  const active = targetMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTargetMode(opt.id)}
                      className={`px-3 py-1.5 rounded-xl font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                        active
                          ? 'bg-emerald-800 text-white border-emerald-900 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Target-Specific Controls */}
          {targetMode === 'class' && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="font-bold text-slate-700">
                  {pickLang('শ্রেণি নির্বাচন করুন:', 'Choose Class:')}
                </label>
                <span className="text-[11px] font-bold text-emerald-800">
                  {pickLang(
                    `বৈধ নম্বরযুক্ত শিক্ষার্থী: ${formatNumLoc(classStudentPhoneCount)} জন`,
                    `Students with phone: ${classStudentPhoneCount}`
                  )}
                </span>
              </div>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg bg-white font-semibold"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getClassNameLocalized(c.id, language)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetMode === 'students' && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder={pickLang('নাম, রোল বা নম্বর খুঁজুন...', 'Search student name, roll or phone...')}
                  className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
                <span className="font-bold text-emerald-800">
                  {pickLang(
                    `নির্বাচিত: ${formatNumLoc(selectedStudentIds.length)}`,
                    `Selected: ${selectedStudentIds.length}`
                  )}
                </span>
              </div>
              <div className="max-h-36 overflow-y-auto divide-y divide-slate-200 bg-white rounded-lg border border-slate-200">
                {filteredStudents.length === 0 ? (
                  <div className="p-3 text-center text-slate-500">
                    {pickLang(
                      'বর্তমানে কোনো শিক্ষার্থী নিবন্ধিত নেই। চাইলে "কাস্টম নম্বর" অপশন ব্যবহার করুন।',
                      'No registered students found. You can use the "Custom Numbers" option.'
                    )}
                  </div>
                ) : (
                  filteredStudents.map((st) => {
                    const phone = st.guardianMobile || st.mobile || '';
                    return (
                      <label
                        key={st.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedStudentIds.includes(st.id)}
                            onChange={() => handleToggleStudent(st.id)}
                            disabled={!phone}
                          />
                          <span className="font-bold text-slate-800">
                            {pickLang(st.nameBangla, st.nameEnglish || st.nameBangla)}
                          </span>
                          <span className="text-slate-500">
                            ({getClassNameLocalized(st.classId, language)}, {pickLang('রোল', 'Roll')}: {st.rollNo})
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-600">
                          {phone || pickLang('নম্বর নেই', 'No phone')}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {targetMode === 'all_students' && (
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-900 font-semibold">
              {pickLang(
                `সকল সক্রিয় শিক্ষার্থী/অভিভাবককে পাঠানো হবে (মোট ${formatNumLoc(activeStudents.length)} জন শিক্ষার্থী)।`,
                `Will send to all active students/guardians (${activeStudents.length} active student(s)).`
              )}
            </div>
          )}

          {targetMode === 'teachers' && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="font-bold text-slate-700">
                {pickLang(
                  `শিক্ষক নির্বাচন করুন (${formatNumLoc(selectedTeacherIds.length)} জন নির্বাচিত):`,
                  `Select Teachers (${selectedTeacherIds.length} selected):`
                )}
              </div>
              <div className="max-h-36 overflow-y-auto divide-y divide-slate-200 bg-white rounded-lg border border-slate-200">
                {activeTeachers.length === 0 ? (
                  <div className="p-3 text-center text-slate-500">
                    {pickLang('কোনো সক্রিয় শিক্ষক পাওয়া যায়নি।', 'No active teachers found.')}
                  </div>
                ) : (
                  activeTeachers.map((tch) => (
                    <label
                      key={tch.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedTeacherIds.includes(tch.id)}
                          onChange={() => handleToggleTeacher(tch.id)}
                          disabled={!tch.mobile}
                        />
                        <span className="font-bold text-slate-800">
                          {pickLang(tch.nameBangla, tch.nameEnglish || tch.nameBangla)}
                        </span>
                        <span className="text-slate-500">({tch.designation})</span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-600">{tch.mobile || 'N/A'}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          {targetMode === 'all_teachers' && (
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-900 font-semibold">
              {pickLang(
                `সকল সক্রিয় শিক্ষককে পাঠানো হবে (মোট ${formatNumLoc(activeTeachers.length)} জন)।`,
                `Will send to all active teachers (${activeTeachers.length} active teacher(s)).`
              )}
            </div>
          )}

          {targetMode === 'custom' && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
              <label className="block font-bold text-slate-700">
                {pickLang(
                  'মোবাইল নম্বর লিখুন (কমা বা নতুন লাইন দিয়ে একাধিক নম্বর দিন)',
                  'Enter Phone Numbers (comma or newline separated)'
                )}
              </label>
              <textarea
                rows={2}
                data-testid="direct-sms-custom-phones"
                value={customPhonesInput}
                onChange={(e) => setCustomPhonesInput(e.target.value)}
                placeholder="017XXXXXXXX, 88018XXXXXXXX"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono"
              />
            </div>
          )}

          {/* Quick Templates */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1 mr-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              {pickLang('দ্রুত টেমপ্লেট:', 'Quick Templates:')}
            </span>
            <button
              type="button"
              onClick={() => applyTemplate('holiday')}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
            >
              {pickLang('ছুটির বিজ্ঞপ্তি', 'Holiday Notice')}
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('meeting')}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
            >
              {pickLang('অভিভাবক সভা', 'Guardian Meeting')}
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('fee')}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
            >
              {pickLang('বকেয়া ফি স্মরণ', 'Fee Reminder')}
            </button>
          </div>

          {/* Message Body */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold text-slate-700">
                {pickLang('এসএমএস বার্তা *', 'SMS Message *')}
              </label>
              <span className="text-[11px] font-mono text-slate-500">
                {message.length} / 1000 {pickLang('অক্ষর', 'chars')}
              </span>
            </div>
            <textarea
              rows={4}
              required
              maxLength={1000}
              data-testid="direct-sms-message-input"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={pickLang(
                'এখানে এসএমএস বার্তা লিখুন...',
                'Write your SMS message here...'
              )}
              className="w-full p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 focus:outline-none leading-relaxed"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {sendResult && (
            <div
              data-testid="direct-sms-result"
              className={`p-3.5 rounded-xl border space-y-1.5 ${
                sendResult.success
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div className="font-extrabold flex items-center gap-1.5">
                {sendResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-700" />
                )}
                <span>{sendResult.message}</span>
              </div>
              <div className="text-[11px] font-mono text-slate-700">
                Sent: {sendResult.sentCount} · Failed: {sendResult.failedCount} · Invalid: {sendResult.invalidCount}
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-xl text-slate-700 font-bold cursor-pointer"
            >
              {pickLang('বন্ধ করুন', 'Close')}
            </button>
            <button
              type="submit"
              disabled={sending}
              data-testid="direct-sms-submit-btn"
              className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Send className="w-4 h-4 text-amber-300" />
              <span>
                {sending
                  ? pickLang('পাঠানো হচ্ছে...', 'Sending SMS...')
                  : pickLang('এখনই এসএমএস পাঠান', 'Send SMS Now')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
