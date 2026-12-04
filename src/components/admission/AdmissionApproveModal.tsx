import React, { useEffect, useMemo, useState } from 'react';
import { AdmissionApplication } from '../../types';
import { useSchool } from '../../context/SchoolContext';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  localizeServerMessage,
} from '../../data/translations';
import { localizeDigits } from '../../utils/dateUtils';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

interface AdmissionApproveModalProps {
  application: AdmissionApplication | null;
  onClose: () => void;
  onApproved?: (result: { success: boolean; message: string; studentId?: string }) => void;
}

export const AdmissionApproveModal: React.FC<AdmissionApproveModalProps> = ({
  application,
  onClose,
  onApproved,
}) => {
  const {
    classes,
    sections,
    students,
    schoolInfo,
    approveAdmissionApplication,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const defaultSession = schoolInfo.currentSession || String(new Date().getFullYear());

  const [classId, setClassId] = useState<string>('play');
  const [section, setSection] = useState<string>('A');
  const [session, setSession] = useState<string>(defaultSession);
  const [rollNoInput, setRollNoInput] = useState<string>('1');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const computeNextRoll = (targetClass: string, targetSection: string, targetSession: string) => {
    const maxRoll = students
      .filter(
        (s) =>
          s.status === 'active' &&
          s.classId === targetClass &&
          String(s.section || '').trim().toLowerCase() === targetSection.trim().toLowerCase() &&
          (!targetSession.trim() || String(s.session || '').trim() === targetSession.trim())
      )
      .reduce((max, s) => Math.max(max, Number(s.rollNo) || 0), 0);
    return maxRoll + 1;
  };

  useEffect(() => {
    if (!application) return;
    const initClass = application.classId || classes[0]?.id || 'play';
    const initSection = application.section || sections[0]?.id || 'A';
    const initSession = application.session || defaultSession;
    const suggestedRoll = application.rollNo || computeNextRoll(initClass, initSection, initSession);

    setClassId(initClass);
    setSection(initSection);
    setSession(initSession);
    setRollNoInput(String(suggestedRoll));
    setErrorMsg(null);
  }, [application?.id]);

  const suggestedNextRoll = useMemo(
    () => computeNextRoll(classId, section, session),
    [students, classId, section, session]
  );

  if (!application) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedRoll = Number(rollNoInput.trim());
    const cleanSection = section.trim();
    const cleanSession = session.trim();

    if (!Number.isInteger(parsedRoll) || parsedRoll < 1) {
      setErrorMsg(
        pickLang(
          'অনুগ্রহ করে সঠিক রোল নম্বর লিখুন (১ বা ততোধিক পূর্ণসংখ্যা)।',
          'Please enter a valid positive Roll Number.'
        )
      );
      return;
    }

    if (!cleanSection) {
      setErrorMsg(
        pickLang('অনুগ্রহ করে শাখা (Section) নির্বাচন করুন।', 'Please select a Section.')
      );
      return;
    }

    if (!cleanSession) {
      setErrorMsg(
        pickLang('অনুগ্রহ করে শিক্ষাবর্ষ (Session) লিখুন।', 'Please enter the Academic Session.')
      );
      return;
    }

    const res = approveAdmissionApplication(
      application.id,
      classId,
      cleanSection,
      parsedRoll,
      cleanSession
    );

    if (!res.success) {
      setErrorMsg(localizeServerMessage(res.message, language));
      return;
    }

    onApproved?.(res);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admission-approve-modal-title"
      data-testid="admission-approve-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto my-auto">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <h3
              id="admission-approve-modal-title"
              className="text-base font-bold text-slate-900 flex items-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-700 flex-shrink-0" />
              <span>{pickLang('ভর্তি অনুমোদন ও রোল নির্ধারণ', 'Approve Admission & Assign Roll')}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {pickLang(
                'অনুমোদনের পূর্বে শিক্ষার্থীর রোল নম্বর, শাখা এবং শিক্ষাবর্ষ প্রদান করুন।',
                'Enter Roll Number, Section, and Session before approving this admission.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang('বন্ধ করুন', 'Close')}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer flex-shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Applicant Summary */}
        <div className="px-5 pt-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-bold text-slate-900 text-sm">
                {pickLang(application.studentName, application.studentNameEnglish || application.studentName)}
              </span>
              <span className="font-mono text-slate-500 tabular-nums">
                #{application.applicationId}
              </span>
            </div>
            <div className="text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                {pickLang('পিতা:', 'Father:')} {application.fatherNameBangla || application.fatherName}
              </span>
              {application.guardianName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {pickLang('অভিভাবক:', 'Guardian:')} {application.guardianName}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{localizeDigits(application.mobile, language)}</span>
            </div>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs sm:text-sm">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="approve-modal-class"
              className="block text-xs font-bold text-slate-700 mb-1.5"
            >
              {pickLang('শ্রেণি', 'Class')} <span className="text-rose-500">*</span>
            </label>
            <select
              id="approve-modal-class"
              value={classId}
              onChange={(e) => {
                const nextClass = e.target.value;
                setClassId(nextClass);
                setRollNoInput(String(computeNextRoll(nextClass, section, session)));
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {getClassNameLocalized(c, language)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="approve-modal-roll"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {pickLang('রোল নম্বর', 'Roll Number')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="approve-modal-roll"
                data-testid="approve-modal-roll-input"
                type="number"
                inputMode="numeric"
                min={1}
                max={9999}
                required
                value={rollNoInput}
                onChange={(e) => setRollNoInput(e.target.value)}
                placeholder={String(suggestedNextRoll)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-bold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                {pickLang(
                  `পরবর্তী খালি রোল: ${formatNumLoc(suggestedNextRoll)}`,
                  `Suggested next: ${suggestedNextRoll}`
                )}
              </p>
            </div>

            <div>
              <label
                htmlFor="approve-modal-section"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {pickLang('শাখা', 'Section')} <span className="text-rose-500">*</span>
              </label>
              <select
                id="approve-modal-section"
                data-testid="approve-modal-section-select"
                required
                value={section}
                onChange={(e) => {
                  const nextSec = e.target.value;
                  setSection(nextSec);
                  setRollNoInput(String(computeNextRoll(classId, nextSec, session)));
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {sections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {getSectionNameLocalized(sec.id, language)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="approve-modal-session"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {pickLang('শিক্ষাবর্ষ (সেশন)', 'Session')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="approve-modal-session"
                data-testid="approve-modal-session-input"
                type="text"
                required
                maxLength={20}
                value={session}
                onChange={(e) => {
                  const nextSession = e.target.value;
                  setSession(nextSession);
                  if (nextSession.trim().length >= 4) {
                    setRollNoInput(String(computeNextRoll(classId, section, nextSession)));
                  }
                }}
                placeholder="2026"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-bold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              {pickLang('বাতিল', 'Cancel')}
            </button>
            <button
              type="submit"
              data-testid="approve-modal-confirm-btn"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{pickLang('অনুমোদন ও ভর্তি নিশ্চিত করুন', 'Confirm & Approve')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
