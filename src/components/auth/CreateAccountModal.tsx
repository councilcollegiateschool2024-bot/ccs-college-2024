import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { RegistrationAccountType, RegisterAccountPayload } from '../../types';
import { ProfilePhotoEditorModal } from '../common/ProfilePhotoEditorModal';
import { OfficialLogo } from '../OfficialLogo';
import { getClassNameLocalized, getSectionNameLocalized, localizeServerMessage } from '../../data/translations';
import { authService } from '../../utils/apiClient';
import {
  DUPLICATE_MOBILE_ERROR,
  findDuplicateMobileInRecords,
  normalizeMobile,
} from '../../utils/accountStatusUtils';
import { BangladeshPhoneInput } from '../common/BangladeshPhoneInput';
import {
  GraduationCap,
  Briefcase,
  User,
  Users,
  ShieldCheck,
  ArrowLeft,
  X,
  Lock,
  CheckCircle2,
  AlertCircle,
  Camera,
  Phone,
  Mail,
  School,
  Check,
  KeyRound,
  Eye,
  EyeOff,
  Clock,
} from 'lucide-react';

interface CreateAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToLogin?: () => void;
}

export const CreateAccountModal: React.FC<CreateAccountModalProps> = ({
  isOpen,
  onClose,
  onSwitchToLogin,
}) => {
  const {
    students,
    teachers,
    staffMembers,
    pendingRegistrations,
    classes,
    registerAccount,
    language,
    schoolInfo,
    t,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const [selectedType, setSelectedType] = useState<RegistrationAccountType | null>(null);
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [photoBase64, setPhotoBase64] = useState<string>('');

  const [designation, setDesignation] = useState('');
  const [qualification, setQualification] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentClass, setStudentClass] = useState('class_5');
  const [studentSection, setStudentSection] = useState('A');
  const [studentRoll, setStudentRoll] = useState('');
  const [academicYear] = useState(schoolInfo.currentSession || '2026');
  const [guardianRelation, setGuardianRelation] = useState<'father' | 'mother' | 'guardian'>('father');
  const [guardianName] = useState('');

  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regOtpCode, setRegOtpCode] = useState('');
  const [regSimulatedOtp, setRegSimulatedOtp] = useState<string | null>(null);
  const [regOtpMessage, setRegOtpMessage] = useState<string | null>(null);
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSuccessSubmitted, setIsSuccessSubmitted] = useState(false);
  const [isImmediateActiveSuccess, setIsImmediateActiveSuccess] = useState(false);
  const [submittedDetails, setSubmittedDetails] = useState<{
    name: string;
    mobile: string;
    type: RegistrationAccountType;
  } | null>(null);

  const [isPhotoEditorOpen, setIsPhotoEditorOpen] = useState(false);

  if (!isOpen) return null;

  const handleBackToOptions = () => {
    setSelectedType(null);
    setFormError(null);
    setIsSuccessSubmitted(false);
    setRegOtpSent(false);
    setRegOtpCode('');
    setRegOtpMessage(null);
    setRegSimulatedOtp(null);
    setQualification('');
  };

  const matchedExistingStudent =
    selectedType === 'student' && (studentId.trim() || studentRoll.trim())
      ? students.find(
          (s) =>
            (studentId.trim() && s.admissionNo.toLowerCase() === studentId.trim().toLowerCase()) ||
            (studentRoll.trim() && s.classId === studentClass && s.rollNo === Number(studentRoll.trim()))
        )
      : null;

  const handleRequestRegOtp = async () => {
    setFormError(null);
    setRegOtpMessage(null);
    setRegSimulatedOtp(null);
    const cleanMobile = normalizeMobile(mobileNumber);
    if (cleanMobile.length !== 11 || !cleanMobile.startsWith('01')) {
      setFormError(
        pickLang(
          'অনুগ্রহ করে সঠিক ১১ ডিজিটের মোবাইল নম্বর প্রদান করুন (যেমন: 017xxxxxxxx)',
          'Please provide a valid 11-digit mobile number (e.g. 017xxxxxxxx).'
        )
      );
      return;
    }

    const dupLocal = findDuplicateMobileInRecords(cleanMobile, {
      teachers,
      staffMembers,
      students,
      pendingRegistrations,
    });
    if (dupLocal.exists) {
      setFormError(localizeServerMessage(DUPLICATE_MOBILE_ERROR, language));
      return;
    }

    setIsRequestingOtp(true);
    try {
      const data = await authService.requestRegistrationOtp(
        cleanMobile,
        fullName.trim(),
        language,
        selectedType || undefined
      );
      setRegOtpSent(true);
      setRegOtpMessage(localizeServerMessage(data.message || '', language));
      if (data.simulatedOtp) {
        setRegSimulatedOtp(data.simulatedOtp);
      }
    } catch (err: any) {
      setFormError(localizeServerMessage(err.message, language));
    } finally {
      setIsRequestingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedType) return;

    const cleanMobile = normalizeMobile(mobileNumber);
    if (cleanMobile.length !== 11 || !cleanMobile.startsWith('01')) {
      setFormError(
        pickLang(
          'অনুগ্রহ করে সঠিক ১১ ডিজিটের মোবাইল নম্বর প্রদান করুন (যেমন: 017xxxxxxxx)',
          'Please provide a valid 11-digit mobile number (e.g. 017xxxxxxxx).'
        )
      );
      return;
    }

    const dupLocal = findDuplicateMobileInRecords(cleanMobile, {
      teachers,
      staffMembers,
      students,
      pendingRegistrations,
    });
    if (dupLocal.exists) {
      setFormError(localizeServerMessage(DUPLICATE_MOBILE_ERROR, language));
      return;
    }

    if (password.length < 4) {
      setFormError(pickLang('পাসওয়ার্ড অন্তত ৪ অক্ষরের হতে হবে।', 'Password must be at least 4 characters long.'));
      return;
    }

    if (password !== confirmPassword) {
      setFormError(
        pickLang('পাসওয়ার্ড এবং পাসওয়ার্ড নিশ্চিতকরণ মিলছে না।', 'Password and confirm password do not match.')
      );
      return;
    }

    if (!regOtpSent || regOtpCode.trim().length < 4) {
      setFormError(
        pickLang(
          'অ্যাকাউন্ট তৈরি করতে প্রথমে মোবাইল নম্বরে ওটিপি পাঠান এবং ৬ ডিজিটের কোডটি লিখুন।',
          'Please request an SMS OTP first and enter the 6-digit verification code to create your account.'
        )
      );
      return;
    }

    if (selectedType === 'student' && !studentRoll.trim()) {
      setFormError(pickLang('শিক্ষার্থীর রোল নম্বর প্রদান আবশ্যক।', 'Student roll number is required.'));
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: RegisterAccountPayload & { verificationMode?: 'password' | 'otp'; otp?: string } = {
        accountType: selectedType,
        name: fullName.trim(),
        mobile: cleanMobile,
        password,
        verificationMode: 'password',
        otp: regOtpCode.trim(),
        email: emailAddress.trim() || undefined,
        designation: designation.trim() || undefined,
        qualification: qualification.trim() || undefined,
        employeeId: employeeId.trim() || undefined,
        studentId: selectedType === 'student' ? studentId.trim() || undefined : undefined,
        classId: selectedType === 'student' ? studentClass : undefined,
        section: selectedType === 'student' ? studentSection : undefined,
        rollNo: selectedType === 'student' && studentRoll ? Number(studentRoll) : undefined,
        sessionYear: academicYear,
        guardianRelation: selectedType === 'guardian' ? guardianRelation : undefined,
        guardianName: selectedType === 'guardian' ? guardianName.trim() || fullName.trim() : undefined,
        photoUrl: photoBase64 || undefined,
      };

      const res = await registerAccount(payload);

      if (!res.success) {
        throw new Error(
          localizeServerMessage(
            res.error ||
              res.message ||
              pickLang('অ্যাকাউন্ট রেজিস্ট্রেশন সম্পন্ন করা সম্ভব হয়নি।', 'Account registration failed.'),
            language
          )
        );
      }

      setSubmittedDetails({
        name: fullName.trim(),
        mobile: cleanMobile,
        type: selectedType,
      });
      setIsImmediateActiveSuccess(Boolean(res.isImmediateActive));
      setIsSuccessSubmitted(true);
    } catch (err: any) {
      setFormError(
        localizeServerMessage(err.message, language) ||
          pickLang('রেজিস্ট্রেশনে ত্রুটি হয়েছে। পুনরায় চেষ্টা করুন।', 'Registration error. Please try again.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const getTypeLabel = (type: RegistrationAccountType) => {
    switch (type) {
      case 'teacher':
        return pickLang('শিক্ষক', 'Teacher');
      case 'staff':
        return pickLang('কর্মচারী', 'Staff');
      case 'student':
        return pickLang('শিক্ষার্থী', 'Student');
      case 'guardian':
        return pickLang('অভিভাবক', 'Guardian');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4 overflow-y-auto backdrop-blur-xs">
      <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full p-5 sm:p-7 text-slate-800 border border-slate-200 my-4 animate-in fade-in zoom-in-95 duration-150">
        {/* Header Bar */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2.5">
            <OfficialLogo size={42} />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-extrabold px-2 py-0.5 rounded uppercase">
                  {pickLang('সিসিএস কলেজ', schoolInfo.shortName || 'CCS College')}
                </span>
                <span className="text-[11px] text-slate-500 font-semibold">
                  {formatNumLoc(schoolInfo.schoolCode)} •{' '}
                  {pickLang(schoolInfo.upazilaBangla || 'রাণীশংকৈল', schoolInfo.upazilaEnglish || 'Ranishankail')}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
                {t('createNewAccountTitle')}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition"
            title={t('close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {formError && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl text-xs flex items-start gap-2 shadow-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600 mt-0.5" />
            <div className="flex-1 font-medium leading-relaxed">{formError}</div>
          </div>
        )}

        {/* 1. SUCCESS CONFIRMATION VIEW */}
        {isSuccessSubmitted && submittedDetails ? (
          <div className="space-y-5 text-center py-4">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
              {isImmediateActiveSuccess ? (
                <CheckCircle2 className="w-9 h-9 text-emerald-700" />
              ) : (
                <Clock className="w-9 h-9 text-emerald-700" />
              )}
            </div>

            <div className="space-y-1.5">
              <span
                className={`inline-block px-3 py-1 rounded text-xs font-bold border ${
                  isImmediateActiveSuccess
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    : 'bg-amber-100 text-amber-900 border-amber-300'
                }`}
              >
                {isImmediateActiveSuccess
                  ? pickLang('সক্রিয় অভিভাবক অ্যাকাউন্ট', 'Active Guardian Account')
                  : t('pendingApprovalBadge')}
              </span>
              <h3 className="text-lg font-black text-slate-900 mt-2">
                {pickLang(`ধন্যবাদ, ${submittedDetails.name}!`, `Thank you, ${submittedDetails.name}!`)}
              </h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                {isImmediateActiveSuccess
                  ? pickLang(
                      'আপনার অভিভাবক অ্যাকাউন্টটি সফলভাবে তৈরি ও সক্রিয় করা হয়েছে। আপনি এখন ভর্তি আবেদন জমা দিতে বা অধ্যয়নরত সন্তানের সংযুক্তি অনুরোধ করতে পারবেন।',
                      'Your Guardian account has been created and activated immediately. You can now submit a new child admission application or request child profile linking.'
                    )
                  : pickLang(
                      `আপনার ${getTypeLabel(submittedDetails.type)} অ্যাকাউন্ট আবেদনটি সফলভাবে সিস্টেমে নিবন্ধিত হয়েছে।`,
                      `Your ${getTypeLabel(submittedDetails.type)} account application has been submitted successfully.`
                    )}
              </p>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-left space-y-2 max-w-md mx-auto">
              <div className="flex justify-between border-b pb-1.5 text-slate-600">
                <span>{pickLang('আবেদনকারীর নাম:', 'Applicant Name:')}</span>
                <span className="font-bold text-slate-900">{submittedDetails.name}</span>
              </div>
              <div className="flex justify-between border-b pb-1.5 text-slate-600">
                <span>{pickLang('রেজিস্টার্ড মোবাইল:', 'Registered Mobile:')}</span>
                <span className="font-mono font-bold text-slate-900">{submittedDetails.mobile}</span>
              </div>
              <div className="flex justify-between border-b pb-1.5 text-slate-600">
                <span>{pickLang('অ্যাকাউন্টের ধরন:', 'Account Type:')}</span>
                <span className="font-bold text-emerald-800">
                  {getTypeLabel(submittedDetails.type)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{pickLang('বর্তমান স্থিতি:', 'Current Status:')}</span>
                {isImmediateActiveSuccess ? (
                  <span className="font-bold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {pickLang('সক্রিয় (লগইন সম্পন্ন · Unlinked)', 'Active (Signed In · Unlinked)')}
                  </span>
                ) : (
                  <span className="font-bold text-amber-700 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {pickLang('প্রধান শিক্ষকের অনুমোদনের অপেক্ষায়', 'Awaiting Headteacher Approval')}
                  </span>
                )}
              </div>
            </div>

            {!isImmediateActiveSuccess && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 text-left flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                <div>
                  <b>{pickLang('নিরাপত্তা নিয়মাবলী:', 'Security Notice:')}</b>{' '}
                  {pickLang(
                    `প্রাতিষ্ঠানিক তথ্যের গোপনীয়তা রক্ষায় সকল নতুন শিক্ষক ও শিক্ষার্থী অ্যাকাউন্ট প্রধান শিক্ষক (${schoolInfo.headteacherNameBangla}) কর্তৃক সরাসরি যাচাইয়ের পর সক্রিয় করা হয়।`,
                    `To safeguard school records, new teacher and student accounts are activated after verification by the Headteacher (${schoolInfo.headteacherNameEnglish}).`
                  )}
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-center gap-3">
              {isImmediateActiveSuccess ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {pickLang('চালিয়ে যান', 'Continue')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onSwitchToLogin) onSwitchToLogin();
                  }}
                  className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-2"
                >
                  <Lock className="w-4 h-4" />
                  {t('goToLoginScreen')}
                </button>
              )}
            </div>
          </div>
        ) : !selectedType ? (
          /* 2. FOUR ACCOUNT SELECTION CARDS */
          <div className="space-y-4">
            <div className="text-center sm:text-left">
              <h3 className="text-sm font-bold text-slate-800">{t('selectAccountType')}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {pickLang(
                  `${schoolInfo.nameBangla}-এর পোর্টালে নিবন্ধনের জন্য নিচের যেকোনো একটি কার্ডে ক্লিক করুন:`,
                  `Select one of the account portals below to register with ${schoolInfo.nameEnglish}:`
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedType('teacher');
                  setDesignation('সহকারী শিক্ষক');
                  setFormError(null);
                }}
                className="group p-4 bg-gradient-to-br from-emerald-50/70 to-teal-50/40 hover:from-emerald-100/90 hover:to-teal-100/70 border border-emerald-200 hover:border-emerald-400 rounded-2xl text-left transition-all duration-150 shadow-2xs hover:shadow-md flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md border border-emerald-200">
                      {pickLang('অনুমোদন সাপেক্ষ', 'Requires Approval')}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-900">
                    {pickLang('১. শিক্ষক অ্যাকাউন্ট', '1. Teacher Account')}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {pickLang(
                      'সহকারী শিক্ষক ও বিষয়ভিত্তিক শিক্ষকদের ক্লাস রুটিন, কিউআর ও ডিজিটাল হাজিরা ও নম্বর এন্ট্রি পোর্টাল।',
                      'Portal for assistant & subject teachers for class routines, QR attendance and marks entry.'
                    )}
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-emerald-200/60 flex items-center justify-between text-[11px] font-bold text-emerald-800">
                  <span>{t('openRegistrationForm')}</span>
                  <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedType('staff');
                  setDesignation('অফিস সহকারী');
                  setFormError(null);
                }}
                className="group p-4 bg-gradient-to-br from-blue-50/70 to-indigo-50/40 hover:from-blue-100/90 hover:to-indigo-100/70 border border-blue-200 hover:border-blue-400 rounded-2xl text-left transition-all duration-150 shadow-2xs hover:shadow-md flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-10 h-10 rounded-xl bg-blue-700 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                      <Briefcase className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-100 text-blue-800 rounded-md border border-blue-200">
                      {pickLang('অফিস ও স্টাফ', 'Office & Staff')}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-900">
                    {pickLang('২. কর্মচারী অ্যাকাউন্ট', '2. Staff Account')}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {pickLang(
                      'হিসাবরক্ষক, অফিস সহকারী, ল্যাব সহকারী, গ্রন্থাগারিক ও বিদ্যালয় সহায়ক কর্মচারীদের জন্য।',
                      'For accountants, office assistants, lab assistants, librarians and support staff.'
                    )}
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-blue-200/60 flex items-center justify-between text-[11px] font-bold text-blue-800">
                  <span>{t('openRegistrationForm')}</span>
                  <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedType('student');
                  setFormError(null);
                }}
                className="group p-4 bg-gradient-to-br from-purple-50/70 to-fuchsia-50/40 hover:from-purple-100/90 hover:to-fuchsia-100/70 border border-purple-200 hover:border-purple-400 rounded-2xl text-left transition-all duration-150 shadow-2xs hover:shadow-md flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-10 h-10 rounded-xl bg-purple-700 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                      <User className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-purple-100 text-purple-800 rounded-md border border-purple-200">
                      {pickLang('ভর্তি রেকর্ড যাচাই', 'Admission Verified')}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 group-hover:text-purple-900">
                    {pickLang('৩. শিক্ষার্থী অ্যাকাউন্ট', '3. Student Account')}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {pickLang(
                      'প্লে থেকে ৫ম শ্রেণির শিক্ষার্থীদের রেজাল্ট, প্রবেশপত্র ও উপস্থিতি ড্যাশবোর্ড।',
                      'Student dashboard for Class Play to 5 results, admit cards and attendance.'
                    )}
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-purple-200/60 flex items-center justify-between text-[11px] font-bold text-purple-800">
                  <span>{t('openRegistrationForm')}</span>
                  <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedType('guardian');
                  setFormError(null);
                }}
                className="group p-4 bg-gradient-to-br from-amber-50/70 to-orange-50/40 hover:from-amber-100/90 hover:to-orange-100/70 border border-amber-200 hover:border-amber-400 rounded-2xl text-left transition-all duration-150 shadow-2xs hover:shadow-md flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-10 h-10 rounded-xl bg-amber-700 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                      <Users className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-800 rounded-md border border-amber-200">
                      {pickLang('অভিভাবক পোর্টাল', 'Guardian Portal')}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 group-hover:text-amber-900">
                    {pickLang('৪. অভিভাবক অ্যাকাউন্ট', '4. Guardian Account')}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {pickLang(
                      'সন্তানের দৈনিক উপস্থিতি, ফলাফল মূল্যায়ন, পরীক্ষার রুটিন এবং ফি পরিশোধ সংক্রান্ত পোর্টাল।',
                      'Guardian portal to monitor daily attendance, exam results, routines and fee payments.'
                    )}
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-amber-200/60 flex items-center justify-between text-[11px] font-bold text-amber-800">
                  <span>{t('openRegistrationForm')}</span>
                  <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                </div>
              </button>
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-slate-500 font-medium">{t('alreadyHaveAccount')}</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onSwitchToLogin) onSwitchToLogin();
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl transition flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5 text-emerald-700" />
                {t('signIn')}
              </button>
            </div>
          </div>
        ) : (
          /* 3. REGISTRATION FORM */
          <form method="post" autoComplete="on" onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between bg-slate-50 p-3 rounded-2xl border border-slate-200">
              <button
                type="button"
                onClick={handleBackToOptions}
                className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold border border-slate-300 transition flex items-center gap-1 shadow-2xs"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {pickLang('ক্যাটাগরি পরিবর্তন', 'Change Type')}
              </button>

              <div className="text-right">
                <span className="text-[10px] font-black uppercase text-slate-400 block leading-tight">
                  {pickLang('নির্বাচিত ফর্ম', 'Selected Form')}
                </span>
                <span className="text-xs font-bold text-emerald-900">
                  {pickLang(
                    `${getTypeLabel(selectedType)} অ্যাকাউন্ট নিবন্ধন`,
                    `${getTypeLabel(selectedType)} Account Registration`
                  )}
                </span>
              </div>
            </div>

            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-700 flex-shrink-0" />
              <span>
                {pickLang(
                  'নিবন্ধনের পর অ্যাকাউন্টটি প্রাথমিক অবস্থায় অপেক্ষমাণ থাকবে। প্রধান শিক্ষকের অনুমোদনের পর সক্রিয় হবে।',
                  'After submission, your account stays in pending status until approved by the Headteacher.'
                )}
              </span>
            </div>

            {/* Photo Banner */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center gap-3.5">
              <div className="relative">
                {photoBase64 ? (
                  <img
                    src={photoBase64}
                    alt={t('profilePhoto')}
                    className="w-14 h-14 rounded-2xl object-cover border-2 border-emerald-600 shadow-sm"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-lg border border-emerald-300">
                    {fullName.trim().charAt(0) || <User className="w-6 h-6 text-emerald-700" />}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs font-bold text-slate-900 block truncate">
                  {t('profilePhoto')}
                </span>
                <span className="text-[11px] text-slate-500 block">
                  {photoBase64
                    ? pickLang('ছবি সফলভাবে লোড হয়েছে', 'Photo loaded successfully')
                    : pickLang('গ্যালারি থেকে বা ক্যামেরা দিয়ে ছবি তুলুন ও ক্রপ করুন', 'Upload from gallery or capture and crop via camera')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsPhotoEditorOpen(true)}
                className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 shadow-2xs"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{photoBase64 ? t('changePhoto') : t('takePhoto')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-bold mb-1">
                  {t('fullName')} *
                </label>
                <input
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={pickLang('যেমন: মোঃ মারুফ হাসান / জান্নাতুল ফেরদৌস', 'e.g. Md. Maruf Hasan / Jannatul Ferdous')}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 text-xs font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {t('mobileNumber')} *
                </label>
                <BangladeshPhoneInput
                  name="username"
                  autoComplete="username"
                  required
                  value={mobileNumber}
                  onChange={(val) => {
                    setMobileNumber(val);
                    if (regOtpSent) {
                      setRegOtpSent(false);
                      setRegOtpCode('');
                      setRegOtpMessage(null);
                      setRegSimulatedOtp(null);
                    }
                  }}
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  {t('emailOptional')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={emailAddress}
                    onChange={(e) => setEmailAddress(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 text-xs font-medium text-slate-900"
                  />
                </div>
              </div>

              {selectedType === 'teacher' && (
                <>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {pickLang('শিক্ষক আইডি (যদি থাকে)', 'Teacher ID (if available)')}
                    </label>
                    <input
                      type="text"
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      placeholder={pickLang('যেমন: TCH-005 বা ফাঁকা রাখুন', 'e.g. TCH-005 or leave blank')}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 font-mono text-xs font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {t('designation')} *
                    </label>
                    <select
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 text-xs font-bold"
                    >
                      <option value="সহকারী শিক্ষক">{pickLang('সহকারী শিক্ষক', 'Assistant Teacher')}</option>
                      <option value="সিনিয়র শিক্ষক">{pickLang('সিনিয়র শিক্ষক', 'Senior Teacher')}</option>
                      <option value="আইসিটি শিক্ষক">{pickLang('আইসিটি ও কম্পিউটার শিক্ষক', 'ICT & Computer Teacher')}</option>
                      <option value="বিজ্ঞান শিক্ষক">{pickLang('বিজ্ঞান শিক্ষক', 'Science Teacher')}</option>
                      <option value="গণিত শিক্ষক">{pickLang('গণিত শিক্ষক', 'Mathematics Teacher')}</option>
                      <option value="ইংরেজি শিক্ষক">{pickLang('ইংরেজি শিক্ষক', 'English Teacher')}</option>
                      <option value="সহকারী প্রধান শিক্ষক">{pickLang('সহকারী প্রধান শিক্ষক', 'Assistant Headteacher')}</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-slate-700 font-bold mb-1">
                      {pickLang('শিক্ষাগত যোগ্যতা (Qualification)', 'Academic Qualification')}
                    </label>
                    <input
                      name="qualification"
                      type="text"
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      placeholder={pickLang('যেমন: বি.এসসি / এম.এ / বি.এড', 'e.g. B.Sc / M.A / B.Ed')}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 text-xs font-medium text-slate-900"
                    />
                  </div>
                </>
              )}

              {selectedType === 'staff' && (
                <>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {pickLang('স্টাফ আইডি (যদি থাকে)', 'Staff ID (if available)')}
                    </label>
                    <input
                      type="text"
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      placeholder="e.g. CCS-STF-002"
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 font-mono text-xs font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {t('designation')} *
                    </label>
                    <select
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 text-xs font-bold"
                    >
                      <option value="হিসাবরক্ষক">{pickLang('হিসাবরক্ষক', 'Accountant')}</option>
                      <option value="অফিস সহকারী">{pickLang('অফিস সহকারী', 'Office Assistant')}</option>
                      <option value="কম্পিউটার অপারেটর">{pickLang('কম্পিউটার অপারেটর', 'Data Entry Operator')}</option>
                      <option value="ল্যাব সহকারী">{pickLang('ল্যাব সহকারী', 'Lab Assistant')}</option>
                      <option value="গ্রন্থাগারিক">{pickLang('গ্রন্থাগারিক', 'Librarian')}</option>
                      <option value="সহায়ক কর্মী">{pickLang('সহায়ক কর্মী', 'Support Staff')}</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-slate-700 font-bold mb-1">
                      {pickLang('শিক্ষাগত যোগ্যতা (Qualification)', 'Academic Qualification')}
                    </label>
                    <input
                      name="qualification"
                      type="text"
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      placeholder={pickLang('যেমন: এইচএসসি / স্নাতক', 'e.g. HSC / Bachelor')}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 text-xs font-medium text-slate-900"
                    />
                  </div>
                </>
              )}

              {selectedType === 'student' && (
                <>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {pickLang('ভর্তি নং / শিক্ষার্থী আইডি', 'Student ID / Admission No')}
                    </label>
                    <input
                      type="text"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      placeholder="CCS-2024-001"
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 font-mono text-xs font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {t('rollNo')} *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={200}
                      value={studentRoll}
                      onChange={(e) => setStudentRoll(e.target.value)}
                      placeholder="1"
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 font-mono text-xs font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {t('class')} *
                    </label>
                    <select
                      value={studentClass}
                      onChange={(e) => setStudentClass(e.target.value)}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 text-xs font-bold"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {getClassNameLocalized(c, language, classes)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {pickLang('শাখা ও শিক্ষাবর্ষ', 'Section & Academic Year')}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={studentSection}
                        onChange={(e) => setStudentSection(e.target.value)}
                        className="w-full p-2 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 text-xs font-bold"
                      >
                        <option value="A">{getSectionNameLocalized('A', language)}</option>
                        <option value="B">{getSectionNameLocalized('B', language)}</option>
                      </select>
                      <input
                        type="text"
                        readOnly
                        value={formatNumLoc(academicYear)}
                        className="w-full p-2 bg-slate-100 border border-slate-300 rounded-xl font-bold text-center text-xs text-slate-700 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {matchedExistingStudent && (
                    <div className="sm:col-span-2 p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                      <span>
                        {pickLang(
                          `ভর্তি রেজিস্টার ম্যাচ: ${matchedExistingStudent.nameBangla} (ভর্তি নং: ${matchedExistingStudent.admissionNo}, রোল: ${formatNumLoc(matchedExistingStudent.rollNo)})`,
                          `Admission match: ${matchedExistingStudent.nameEnglish || matchedExistingStudent.nameBangla} (Adm No: ${matchedExistingStudent.admissionNo}, Roll: ${matchedExistingStudent.rollNo})`
                        )}
                      </span>
                    </div>
                  )}
                </>
              )}

              {selectedType === 'guardian' && (
                <>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {pickLang('অভিভাবকের ধরন / সম্পর্ক', 'Guardian Account Relation')}
                    </label>
                    <select
                      value={guardianRelation}
                      onChange={(e) => setGuardianRelation(e.target.value as any)}
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 text-xs font-bold"
                    >
                      <option value="father">{pickLang('পিতা (অভিভাবক অ্যাকাউন্ট)', 'Father (Guardian Account)')}</option>
                      <option value="mother">{pickLang('মাতা (অভিভাবক অ্যাকাউন্ট)', 'Mother (Guardian Account)')}</option>
                      <option value="guardian">{pickLang('স্থানীয় অভিভাবক / আবেদনকারী', 'Legal Guardian / Applicant')}</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-950 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                      <span>
                        {pickLang(
                          'সন্তান ভর্তির পূর্বশর্ত ছাড়াই অভিভাবক অ্যাকাউন্ট তৈরি করা যাবে',
                          'Open Guardian Registration — No Prior Student Enrollment Required'
                        )}
                      </span>
                    </div>
                    <p className="text-emerald-900 leading-relaxed">
                      {pickLang(
                        'সক্রিয় মোবাইল নম্বর দিয়ে অ্যাকাউন্ট তৈরি করে সরাসরি লগইন করতে পারবেন। সন্তান বিদ্যালয়ে পড়লে পরবর্তীতে প্রোফাইল থেকে সংযুক্তির অনুরোধ পাঠাতে পারবেন (প্রধান শিক্ষক যাচাই সাপেক্ষে), অথবা নতুন ভর্তির জন্য আবেদন জমা দিতে পারবেন।',
                        'Register immediately with an active mobile number. After signing in, you can either request verified linking to an enrolled child or submit a new child admission application.'
                      )}
                    </p>
                  </div>
                </>
              )}

              {/* Security Setup: Password + Mandatory Registration SMS OTP Verification */}
              <div className="sm:col-span-2 pt-2 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    {pickLang('পাসওয়ার্ড সেটআপ ও মোবাইল ওটিপি যাচাইকরণ', 'Password Setup & Mobile OTP Verification')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {t('setPasswordLabel')} *
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        name="new-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={4}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-9 py-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {t('confirmPasswordLabel')} *
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        name="confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={4}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 text-xs font-semibold"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-700 font-medium">
                      {pickLang(
                        'নিবন্ধন সম্পন্ন করতে আপনার মোবাইল নম্বরে ৬ ডিজিটের ওটিপি পাঠিয়ে যাচাই করুন।',
                        'Verify your mobile number with a 6-digit SMS OTP code to complete registration.'
                      )}
                    </span>
                    <button
                      type="button"
                      disabled={isRequestingOtp}
                      data-testid="reg-send-otp-btn"
                      onClick={handleRequestRegOtp}
                      className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg text-[11px] whitespace-nowrap cursor-pointer"
                    >
                      {isRequestingOtp
                        ? pickLang('পাঠানো হচ্ছে...', 'Sending...')
                        : regOtpSent
                        ? pickLang('পুনরায় ওটিপি পাঠান', 'Resend OTP')
                        : pickLang('ওটিপি কোড পাঠান', 'Send OTP Code')}
                    </button>
                  </div>

                  {regOtpMessage && (
                    <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] text-emerald-900 space-y-1">
                      <div>{regOtpMessage}</div>
                      {regSimulatedOtp && (
                        <div
                          data-testid="reg-simulated-otp"
                          className="font-mono font-bold text-sm text-center bg-white border border-emerald-300 rounded py-1 tracking-widest"
                        >
                          {pickLang('যাচাইকরণ কোড:', 'OTP Code:')} {regSimulatedOtp}
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {pickLang('৬ ডিজিটের ওটিপি কোড*', '6-Digit OTP Code*')}
                    </label>
                    <input
                      name="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      maxLength={6}
                      value={regOtpCode}
                      onChange={(e) => setRegOtpCode(e.target.value)}
                      placeholder="000000"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-center text-base tracking-widest font-bold"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleBackToOptions}
                className="px-4 py-2.5 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                {t('goBack')}
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>{pickLang('আবেদন প্রক্রিয়াকরণ হচ্ছে...', 'Submitting Registration...')}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 text-emerald-200" />
                    <span>{t('submitRegistration')}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {isPhotoEditorOpen && (
        <ProfilePhotoEditorModal
          isOpen={isPhotoEditorOpen}
          onClose={() => setIsPhotoEditorOpen(false)}
          userName={fullName || pickLang('ব্যবহারকারী', 'User')}
          userRoleLabel={selectedType ? getTypeLabel(selectedType) : pickLang('নতুন অ্যাকাউন্ট', 'New Account')}
          currentPhotoUrl={photoBase64}
          onSave={async (base64) => {
            setPhotoBase64(base64);
            setIsPhotoEditorOpen(false);
            return {
              success: true,
              message: pickLang('প্রোফাইল ছবি সফলভাবে যুক্ত করা হয়েছে!', 'Profile photo attached successfully!'),
            };
          }}
          onDelete={async () => {
            setPhotoBase64('');
            setIsPhotoEditorOpen(false);
            return {
              success: true,
              message: pickLang('প্রোফাইল ছবি মুছে ফেলা হয়েছে।', 'Profile photo removed.'),
            };
          }}
        />
      )}
    </div>
  );
};
