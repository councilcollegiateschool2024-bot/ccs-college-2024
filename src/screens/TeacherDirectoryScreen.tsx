import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { Teacher, StaffMember } from '../types';
import { SchoolHeader } from '../components/SchoolHeader';
import { UserAvatar } from '../components/common/UserAvatar';
import { ProfilePhotoEditorModal } from '../components/common/ProfilePhotoEditorModal';
import { CreateAccountModal } from '../components/auth/CreateAccountModal';
import {
  Users,
  Search,
  Filter,
  Phone,
  Mail,
  GraduationCap,
  BookOpen,
  Award,
  ShieldCheck,
  Eye,
  EyeOff,
  PhoneCall,
  Lock,
  Edit,
  CheckCircle2,
  Printer,
  Info,
  Camera,
  QrCode,
  Download,
  RefreshCw,
  X,
  Trash2,
  ArrowLeft,
  Briefcase,
  UserPlus,
  AlertCircle,
} from 'lucide-react';
import { QRAttendanceService } from '../services/qrAttendanceService';
import {
  getDesignationLocalized,
  getClassNameLocalized,
  getSectionNameLocalized,
  localizeServerMessage,
} from '../data/translations';
import { localizeDigits } from '../utils/dateUtils';
import { BangladeshPhoneInput } from '../components/common/BangladeshPhoneInput';
import {
  BangladeshAddressFields,
  EMPTY_BANGLADESH_ADDRESS,
  formatBangladeshAddress,
} from '../components/common/BangladeshAddressFields';
import {
  TeacherClassAssignmentsEditor,
  TeacherClassAssignmentRow,
} from '../components/profiles/TeacherClassAssignmentsEditor';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface TeacherDirectoryScreenProps {
  onBack?: () => void;
}

export const TeacherDirectoryScreen: React.FC<TeacherDirectoryScreenProps> = ({ onBack }) => {
  const {
    teachers,
    staffMembers,
    classes,
    updateTeacher,
    updateStaffMember,
    uploadTeacherPhoto,
    deleteTeacherPhoto,
    teacherPhotos,
    headteacherProfile,
    currentRole,
    schoolInfo,
    language,
    pickLang,
    t,
    formatNumLoc,
    getUserQRData,
    deleteTeacher,
    deleteStaffMember,
  } = useSchool();
  const [directoryTab, setDirectoryTab] = useState<'teachers' | 'staff'>('teachers');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [selectedTeacherForPhoto, setSelectedTeacherForPhoto] = useState<Teacher | null>(null);
  const [selectedEntityForQR, setSelectedEntityForQR] = useState<{
    entity: Teacher | StaffMember;
    userType: 'teacher' | 'staff';
  } | null>(null);
  const [selectedTeacherForDeletion, setSelectedTeacherForDeletion] = useState<Teacher | null>(null);
  const [selectedStaffForDeletion, setSelectedStaffForDeletion] = useState<StaffMember | null>(null);
  const [isDeletingStaff, setIsDeletingStaff] = useState(false);
  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [teacherQRData, setTeacherQRData] = useState<{ tokenData: any; dataUrl: string } | null>(null);
  const [isLoadingTeacherQR, setIsLoadingTeacherQR] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [editProfileError, setEditProfileError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isHeadteacher = currentRole === 'headteacher' || currentRole === 'admin';
  const canViewQRCard =
    isHeadteacher ||
    currentRole === 'teacher' ||
    currentRole === 'assistant_headteacher' ||
    currentRole === 'staff';

  const resolveSafeEntityPhoto = (entity: Teacher | StaffMember, userType: 'teacher' | 'staff') => {
    const raw =
      teacherPhotos[entity.id] ||
      (userType === 'teacher' && entity.id === 't-1' ? headteacherProfile?.photoUrl : undefined) ||
      entity.photoUrl;
    return raw && !raw.includes('images.unsplash.com') ? raw : undefined;
  };
  const resolveSafeTeacherPhoto = (teacherItem: Teacher) => resolveSafeEntityPhoto(teacherItem, 'teacher');

  const getTeacherName = (teacher: Teacher) =>
    language === 'bn' ? teacher.nameBangla || teacher.nameEnglish : teacher.nameEnglish || teacher.nameBangla;

  const schoolDisplayName =
    language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish || schoolInfo.nameBangla;

  const schoolLocationSubtitle =
    language === 'bn'
      ? `${schoolInfo.nameBangla} • ${schoolInfo.upazilaBangla}, ${schoolInfo.districtBangla}`
      : `${schoolInfo.nameEnglish} • ${schoolInfo.upazilaEnglish || 'Ranisankail'}, ${schoolInfo.districtEnglish || 'Thakurgaon'}`;

  // Extract all unique subjects taught across teachers
  const allSubjects = Array.from(
    new Set(
      teachers.flatMap((t) => t.subjectsTaught || [])
    )
  );

  // Filter teachers:
  // If not headteacher, only show isPubliclyVisible !== false
  const displayedTeachers = teachers.filter((teacher) => {
    if (!isHeadteacher && teacher.isPubliclyVisible === false) {
      return false;
    }
    const matchesSearch =
      teacher.nameBangla.toLowerCase().includes(searchQuery.toLowerCase()) ||
      teacher.nameEnglish.toLowerCase().includes(searchQuery.toLowerCase()) ||
      teacher.designation.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (teacher.qualifications && teacher.qualifications.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (teacher.subjectsTaught && teacher.subjectsTaught.some((s) => s.toLowerCase().includes(searchQuery.toLowerCase())));

    const matchesSubject =
      selectedSubject === 'all' ||
      (teacher.subjectsTaught && teacher.subjectsTaught.includes(selectedSubject));

    return matchesSearch && matchesSubject;
  });

  const displayedStaff = staffMembers.filter((stf) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      stf.nameBangla.toLowerCase().includes(q) ||
      stf.nameEnglish.toLowerCase().includes(q) ||
      stf.designation.toLowerCase().includes(q) ||
      (stf.mobile && stf.mobile.toLowerCase().includes(q)) ||
      (stf.education && stf.education.toLowerCase().includes(q))
    );
  });

  const handleToggleVisibility = (teacherId: string, currentVal?: boolean) => {
    updateTeacher(teacherId, { isPubliclyVisible: currentVal === false ? true : false });
    setSaveSuccess(
      pickLang(
        'শিক্ষকের দৃশ্যমানতা স্ট্যাটাস হালনাগাদ করা হয়েছে!',
        'Teacher directory visibility status updated!'
      )
    );
    setTimeout(() => setSaveSuccess(null), 3000);
  };

  const handleTogglePhone = (teacherId: string, currentVal?: boolean) => {
    updateTeacher(teacherId, { isPhonePublic: !currentVal });
    setSaveSuccess(
      pickLang(
        'মোবাইল নম্বর পাবলিক প্রদর্শনের সেটিংস হালনাগাদ করা হয়েছে!',
        'Phone visibility setting updated!'
      )
    );
    setTimeout(() => setSaveSuccess(null), 3000);
  };

  const handleOpenEntityQR = async (entity: Teacher | StaffMember, userType: 'teacher' | 'staff') => {
    setSelectedEntityForQR({ entity, userType });
    setTeacherQRData(null);
    setIsLoadingTeacherQR(true);
    try {
      const token: any = await getUserQRData(entity.id, userType);
      const resolvedQrString =
        typeof token?.qrString === 'string' && token.qrString.trim()
          ? token.qrString.trim()
          : typeof token?.qrData?.qrString === 'string' && token.qrData.qrString.trim()
          ? token.qrData.qrString.trim()
          : '';

      if (!token || token.success === false || !resolvedQrString) {
        setTeacherQRData(null);
        return;
      }

      const dataUrl = await QRAttendanceService.generateQRCodeDataUrl(resolvedQrString, {
        width: 320,
        margin: 1,
      });
      setTeacherQRData({ tokenData: token, dataUrl });
    } catch {
      setTeacherQRData(null);
    } finally {
      setIsLoadingTeacherQR(false);
    }
  };

  const handleOpenEditTeacher = (teacher: Teacher) => {
    setEditProfileError(null);
    setEditingTeacher({
      ...teacher,
      assignedClasses: teacher.assignedClasses
        ? teacher.assignedClasses.map((r) => ({ ...r }))
        : [],
      presentAddressObj: teacher.presentAddressObj
        ? { ...teacher.presentAddressObj }
        : { ...EMPTY_BANGLADESH_ADDRESS },
      permanentAddressObj: teacher.permanentAddressObj
        ? { ...teacher.permanentAddressObj }
        : { ...EMPTY_BANGLADESH_ADDRESS },
      sameAsPresentAddress: Boolean(teacher.sameAsPresentAddress),
    });
  };

  const handleSaveTeacherPublicProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeacher) return;
    setEditProfileError(null);

    const assignedClasses: TeacherClassAssignmentRow[] = editingTeacher.assignedClasses || [];
    const derivedSubjects = Array.from(
      new Set(assignedClasses.map((r) => r.subject.trim()).filter(Boolean))
    );
    const subjectsTaught =
      assignedClasses.length > 0 ? derivedSubjects : editingTeacher.subjectsTaught || [];
    const presentAddressObj = editingTeacher.presentAddressObj || { ...EMPTY_BANGLADESH_ADDRESS };
    const permanentAddressObj = editingTeacher.sameAsPresentAddress
      ? { ...presentAddressObj }
      : editingTeacher.permanentAddressObj || { ...EMPTY_BANGLADESH_ADDRESS };
    const presentAddress = formatBangladeshAddress(
      presentAddressObj,
      editingTeacher.presentAddress || ''
    );
    const permanentAddress = editingTeacher.sameAsPresentAddress
      ? presentAddress
      : formatBangladeshAddress(permanentAddressObj, editingTeacher.permanentAddress || '');

    const res = updateTeacher(editingTeacher.id, {
      nameBangla: editingTeacher.nameBangla,
      nameEnglish: editingTeacher.nameEnglish,
      mobile: editingTeacher.mobile,
      email: editingTeacher.email,
      nidNo: editingTeacher.nidNo,
      qualifications: editingTeacher.qualifications,
      qualification: editingTeacher.qualifications,
      publicBio: editingTeacher.publicBio,
      isPubliclyVisible: editingTeacher.isPubliclyVisible,
      isPhonePublic: editingTeacher.isPhonePublic,
      assignedClasses,
      subjectsTaught,
      presentAddressObj,
      permanentAddressObj,
      sameAsPresentAddress: Boolean(editingTeacher.sameAsPresentAddress),
      presentAddress,
      permanentAddress,
    });

    if (res && !res.success) {
      setEditProfileError(localizeServerMessage(res.message, language));
      return;
    }

    setEditingTeacher(null);
    setEditProfileError(null);
    setSaveSuccess(
      pickLang('শিক্ষক পরিচিতি সফলভাবে সংরক্ষিত হয়েছে!', 'Teacher profile updated successfully!')
    );
    setTimeout(() => setSaveSuccess(null), 3000);
  };

  const handleSaveStaffProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setEditProfileError(null);
    const res = updateStaffMember(editingStaff.id, {
      nameBangla: editingStaff.nameBangla,
      nameEnglish: editingStaff.nameEnglish,
      designation: editingStaff.designation,
      mobile: editingStaff.mobile,
      email: editingStaff.email,
      nidNo: editingStaff.nidNo,
      education: editingStaff.education,
    });
    if (res && !res.success) {
      setEditProfileError(localizeServerMessage(res.message, language));
      return;
    }
    setEditingStaff(null);
    setEditProfileError(null);
    setSaveSuccess(
      pickLang('কর্মচারী / হিসাবরক্ষকের তথ্য সংরক্ষিত হয়েছে!', 'Staff / Accountant profile updated successfully!')
    );
    setTimeout(() => setSaveSuccess(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Printable Header */}
      <div className="hidden print:block font-['Hind_Siliguri',sans-serif] bg-white p-6">
        <SchoolHeader
          variant="document"
          logoSize={50}
          title={pickLang('কর্মরত শিক্ষক ও শিক্ষিকাবৃন্দের তালিকা', 'Official Faculty Directory')}
          subtitle={schoolLocationSubtitle}
        />
        <div className="mt-4 border-t border-slate-300 pt-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b">
                <th className="p-2 border">{pickLang('ক্র.', 'SL')}</th>
                <th className="p-2 border">{pickLang('শিক্ষকের নাম', 'Teacher Name')}</th>
                <th className="p-2 border">{t('designation')}</th>
                <th className="p-2 border">{pickLang('শিক্ষাগত যোগ্যতা', 'Qualifications')}</th>
                <th className="p-2 border">{pickLang('পাঠদানের বিষয়', 'Subjects Taught')}</th>
                <th className="p-2 border">{pickLang('দাপ্তরিক যোগাযোগ', 'Official Contact')}</th>
              </tr>
            </thead>
            <tbody>
              {displayedTeachers.map((teacherItem, idx) => (
                <tr key={teacherItem.id} className="border-b">
                  <td className="p-2 border text-center">{formatNumLoc(idx + 1)}</td>
                  <td className="p-2 border font-bold">
                    {getTeacherName(teacherItem)}
                    {language === 'bn' && teacherItem.nameEnglish && (
                      <div className="text-[10px] text-slate-500 font-normal">{teacherItem.nameEnglish}</div>
                    )}
                  </td>
                  <td className="p-2 border">{getDesignationLocalized(teacherItem.designation, language)}</td>
                  <td className="p-2 border text-[11px]">{teacherItem.qualifications || teacherItem.qualification || '—'}</td>
                  <td className="p-2 border text-[11px]">
                    {teacherItem.assignedClasses && teacherItem.assignedClasses.length > 0
                      ? teacherItem.assignedClasses
                          .map(
                            (ac) =>
                              `${getClassNameLocalized(ac.classId, language, classes)} (${getSectionNameLocalized(ac.section, language)}) — ${ac.subject}`
                          )
                          .join('; ')
                      : (teacherItem.subjectsTaught || []).join(', ') || pickLang('সাধারণ পাঠদান', 'General Studies')}
                  </td>
                  <td className="p-2 border text-[11px]">
                    {teacherItem.isPhonePublic
                      ? localizeDigits(teacherItem.mobile, language)
                      : pickLang('প্রধান শিক্ষকের মাধ্যমে যোগাযোগ', 'Contact via Headteacher')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Screen View (hidden while full-page edit view is active) */}
      {!editingTeacher && !editingStaff && (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 no-print">
        {/* Banner Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <SubPageBackButton onBack={onBack} className="mt-1" />
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {pickLang('অফিসিয়াল শিক্ষক ও কর্মচারী প্যানেল', 'Official Faculty & Staff Directory')}
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  {pickLang('ইএমআইএস', 'EMIS')}: {localizeDigits(schoolInfo.emisCode, language)}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                {pickLang('শিক্ষক ও কর্মচারী ডিরেক্টরি', 'Teachers & Staff Directory')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
                {pickLang(
                  `${schoolInfo.nameBangla}-এর শিক্ষক, অফিস স্টাফ ও হিসাবরক্ষকবৃন্দের পরিচিতি, বিষয় বণ্টন এবং দাপ্তরিক যোগাযোগের তালিকা।`,
                  `Directory of teachers, office staff, and accountants at ${schoolInfo.nameEnglish}.`
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {isHeadteacher && (
              <button
                type="button"
                data-testid="directory-add-account-btn"
                onClick={() => setShowAddAccountModal(true)}
                className="min-h-[40px] px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-amber-300" />
                <span>{pickLang('নতুন শিক্ষক / স্টাফ যোগ', 'Add Teacher / Staff')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors border border-slate-200 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>{pickLang('তালিকা প্রিন্ট', 'Print Directory')}</span>
            </button>
          </div>
        </div>

        {/* Category Switch: Teachers vs Office Staff & Accountants */}
        <div className="mt-4 flex items-center gap-2 flex-wrap">
          <button
            type="button"
            data-testid="directory-tab-teachers"
            onClick={() => setDirectoryTab('teachers')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer border ${
              directoryTab === 'teachers'
                ? 'bg-emerald-900 text-white border-emerald-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Users className={`w-4 h-4 ${directoryTab === 'teachers' ? 'text-amber-300' : 'text-emerald-700'}`} />
            <span>{pickLang('শিক্ষকবৃন্দ', 'Teachers')}</span>
            <span className="font-mono text-[11px] opacity-85">({formatNumLoc(teachers.length)})</span>
          </button>

          <button
            type="button"
            data-testid="directory-tab-staff"
            onClick={() => setDirectoryTab('staff')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer border ${
              directoryTab === 'staff'
                ? 'bg-emerald-900 text-white border-emerald-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Briefcase className={`w-4 h-4 ${directoryTab === 'staff' ? 'text-amber-300' : 'text-emerald-700'}`} />
            <span>{pickLang('অফিস স্টাফ ও হিসাবরক্ষক', 'Staff & Accountants')}</span>
            <span className="font-mono text-[11px] opacity-85">({formatNumLoc(staffMembers.length)})</span>
          </button>
        </div>

        {/* Headteacher Privacy Protection Notice */}
        {isHeadteacher && (
          <div className="mt-4 p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-start gap-3 text-xs text-emerald-950">
            <ShieldCheck className="w-5 h-5 text-emerald-700 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-emerald-900 mb-0.5">
                {pickLang(
                  'প্রধান শিক্ষক নিয়ন্ত্রণ প্যানেল ও গোপনীয়তা সুরক্ষা',
                  'Headteacher Control Panel & Privacy Protection'
                )}
              </div>
              <p className="text-emerald-800 leading-relaxed text-[11px]">
                {pickLang(
                  'আপনি প্রধান শিক্ষক হিসেবে লগইন আছেন। আপনি এখান থেকে শিক্ষক ও কর্মচারীদের তথ্য সম্পাদনা, বিষয় বণ্টন এবং প্রয়োজনে স্থায়ীভাবে অ্যাকাউন্ট মুছে ফেলতে পারেন।',
                  'You are signed in as Headteacher. You can edit teacher/staff profiles, assign class subjects, or permanently delete accounts from this directory.'
                )}
              </p>
            </div>
          </div>
        )}

        {/* Success Toast */}
        {saveSuccess && (
          <div className="mt-4 p-3 bg-emerald-600 text-white rounded-xl text-xs font-medium flex items-center gap-2 shadow-sm animate-in fade-in duration-200">
            <CheckCircle2 className="w-4 h-4" />
            <span>{saveSuccess}</span>
          </div>
        )}

        {/* Search & Filter Toolbar */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className={`${directoryTab === 'teachers' ? 'sm:col-span-2' : 'sm:col-span-3'} relative`}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={
                directoryTab === 'teachers'
                  ? pickLang(
                      'শিক্ষকের নাম, বিষয়, পদবী বা শিক্ষাগত যোগ্যতা দিয়ে খুঁজুন...',
                      'Search by teacher name, subject, designation, or qualification...'
                    )
                  : pickLang(
                      'অফিস স্টাফ বা হিসাবরক্ষকের নাম, পদবী বা মোবাইল দিয়ে খুঁজুন...',
                      'Search staff or accountants by name, designation, or mobile...'
                    )
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white transition-all"
            />
          </div>

          {directoryTab === 'teachers' && (
            <div className="relative">
              <Filter className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white appearance-none cursor-pointer"
              >
                <option value="all">{pickLang('সকল বিষয়', 'All Subjects')}</option>
                {allSubjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Directory Grid */}
        {directoryTab === 'teachers' ? (
        <>
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {displayedTeachers.map((teacher) => {
            const isHead = teacher.role === 'headteacher' || teacher.designation.toLowerCase().includes('headteacher');
            const displayName = getTeacherName(teacher);

            return (
              <div
                key={teacher.id}
                className={`bg-white rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-md ${
                  isHead ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-200'
                }`}
              >
                {/* Header Strip */}
                <div
                  className={`p-4 flex items-start gap-3.5 border-b ${
                    isHead ? 'bg-gradient-to-r from-amber-50 to-emerald-50 border-amber-200' : 'bg-slate-50/70 border-slate-100'
                  }`}
                >
                  {/* Photo or Initials */}
                  <div className="relative flex-shrink-0">
                    <UserAvatar
                      type="teacher"
                      id={teacher.id}
                      name={displayName}
                      size="lg"
                      showEditBadge={isHeadteacher || currentRole === 'teacher'}
                      onEditClick={() => setSelectedTeacherForPhoto(teacher)}
                    />
                    {isHead && (
                      <span
                        className="absolute -bottom-1 -right-1 bg-amber-500 text-white p-1 rounded-full shadow-sm"
                        title={pickLang('প্রধান শিক্ষক', 'Headteacher')}
                      >
                        <Award className="w-3 h-3" />
                      </span>
                    )}
                  </div>

                  {/* Name and Designation */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          isHead ? 'bg-amber-600 text-white' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {getDesignationLocalized(teacher.designation, language)}
                      </span>
                      {isHeadteacher && teacher.isPubliclyVisible === false && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 flex items-center gap-1">
                          <EyeOff className="w-3 h-3" /> {pickLang('গোপন', 'Hidden')}
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-bold text-slate-900 mt-1 truncate">
                      {displayName}
                    </h2>
                    <p className="text-xs text-slate-500 truncate font-sans">
                      {language === 'bn' ? teacher.nameEnglish : teacher.employeeId}
                    </p>
                  </div>
                </div>

                {/* Body Details */}
                <div className="p-4 flex-1 space-y-3 text-xs">
                  {/* Qualifications */}
                  <div className="flex items-start gap-2 text-slate-700">
                    <GraduationCap className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-slate-800 block text-[11px]">
                        {pickLang('শিক্ষাগত যোগ্যতা:', 'Qualifications:')}
                      </span>
                      <span className="text-slate-600">
                        {teacher.qualifications?.trim() || teacher.qualification?.trim() || pickLang('উল্লেখ করা হয়নি', 'Not specified')}
                      </span>
                    </div>
                  </div>

                  {/* Class-Wise Assignments & Subjects Taught */}
                  {((teacher.assignedClasses && teacher.assignedClasses.length > 0) ||
                    (teacher.subjectsTaught && teacher.subjectsTaught.length > 0)) && (
                    <div className="flex items-start gap-2">
                      <BookOpen className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-slate-800 block text-[11px] mb-1">
                          {pickLang('শ্রেণি ও পাঠদানের বিষয়সমূহ:', 'Assigned Classes & Subjects:')}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {(teacher.assignedClasses || []).map((ac, idx) => (
                            <span
                              key={`ac-${idx}`}
                              className="px-2 py-0.5 bg-emerald-50 text-emerald-900 rounded-md text-[10px] font-semibold border border-emerald-200"
                            >
                              {getClassNameLocalized(ac.classId, language, classes)} (
                              {getSectionNameLocalized(ac.section, language)})
                              {ac.subject ? ` — ${ac.subject}` : ''}
                            </span>
                          ))}
                          {(teacher.subjectsTaught || [])
                            .filter(
                              (sub) => !(teacher.assignedClasses || []).some((ac) => ac.subject === sub)
                            )
                            .map((sub, idx) => (
                              <span
                                key={`sub-${idx}`}
                                className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-medium border border-slate-200"
                              >
                                {sub}
                              </span>
                            ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Bio */}
                  {teacher.publicBio && (
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-[11px] text-slate-600 italic">
                      "{teacher.publicBio}"
                    </div>
                  )}

                  {/* Public Contact */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <Phone className="w-3.5 h-3.5 text-emerald-700" />
                      {teacher.isPhonePublic ? (
                        <span className="font-mono font-semibold text-emerald-900">
                          {localizeDigits(teacher.mobile, language)}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">
                          {pickLang('প্রধান শিক্ষকের মাধ্যমে যোগাযোগ', 'Contact via Headteacher')}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Mail className="w-3 h-3" />
                      <span className="truncate max-w-[120px]">{teacher.email}</span>
                    </div>
                  </div>
                </div>

                {/* Footer Controls (QR visible to faculty/staff, management controls for Headteacher/Admin) */}
                {canViewQRCard && (
                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px] flex-wrap">
                    {isHeadteacher ? (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleToggleVisibility(teacher.id, teacher.isPubliclyVisible)}
                          className={`p-1.5 rounded-lg font-bold flex items-center gap-1 transition-colors ${
                            teacher.isPubliclyVisible !== false
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                          }`}
                          title={
                            teacher.isPubliclyVisible !== false
                              ? pickLang('পাবলিকের জন্য দৃশ্যমান', 'Visible in public directory')
                              : pickLang('পাবলিকে লুকায়িত', 'Hidden from public directory')
                          }
                        >
                          {teacher.isPubliclyVisible !== false ? (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>{pickLang('দৃশ্যমান', 'Visible')}</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>{pickLang('লুকায়িত', 'Hidden')}</span>
                            </>
                          )}
                        </button>

                        <button
                          onClick={() => handleTogglePhone(teacher.id, teacher.isPhonePublic)}
                          className={`p-1.5 rounded-lg font-bold flex items-center gap-1 transition-colors ${
                            teacher.isPhonePublic
                              ? 'bg-blue-100 text-blue-800 hover:bg-blue-200'
                              : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                          }`}
                          title={
                            teacher.isPhonePublic
                              ? pickLang('মোবাইল নম্বর পাবলিক', 'Phone number public')
                              : pickLang('মোবাইল নম্বর লুকায়িত', 'Phone number hidden')
                          }
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>
                            {teacher.isPhonePublic
                              ? pickLang('ফোন দৃশ্যমান', 'Phone Public')
                              : pickLang('ফোন গোপন', 'Phone Hidden')}
                          </span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-500 font-semibold">
                        {teacher.employeeId}
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`teacher-qr-btn-${teacher.id}`}
                        onClick={() => handleOpenEntityQR(teacher, 'teacher')}
                        className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 rounded-lg font-bold flex items-center gap-1 text-[11px] cursor-pointer"
                        title={pickLang('অফিসিয়াল কিউআর আইডি কোড দেখুন ও প্রিন্ট করুন', 'View & Print Official QR Code')}
                      >
                        <QrCode className="w-3.5 h-3.5 text-indigo-700" />
                        <span>{pickLang('কিউআর', 'QR')}</span>
                      </button>

                      {isHeadteacher && (
                        <>
                          <button
                            onClick={() => handleOpenEditTeacher(teacher)}
                            className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Edit className="w-3 h-3 text-slate-500" />
                            <span>{t('edit')}</span>
                          </button>

                          {teacher.id !== 't-1' &&
                            teacher.role !== 'headteacher' &&
                            teacher.employeeId !== 'CCS-EMP-001' && (
                            <button
                              type="button"
                              onClick={() => setSelectedTeacherForDeletion(teacher)}
                              className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg text-rose-700 font-bold flex items-center gap-1 cursor-pointer"
                              title={pickLang('অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলুন', 'Permanently delete this account')}
                            >
                              <Trash2 className="w-3 h-3 text-rose-600" />
                              <span>{t('delete')}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {displayedTeachers.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <Info className="w-8 h-8 mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-semibold">{pickLang('কোনো শিক্ষকের তথ্য পাওয়া যায়নি।', 'No teachers found.')}</p>
            <p className="text-xs text-slate-400 mt-1">
              {pickLang('অনুসন্ধান বা ফিল্টার পরিবর্তন করে পুনরায় চেষ্টা করুন।', 'Try adjusting your search or subject filter.')}
            </p>
          </div>
        )}
        </>
        ) : (
        <>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {displayedStaff.map((staff) => {
              const displayName = language === 'bn' ? staff.nameBangla || staff.nameEnglish : staff.nameEnglish || staff.nameBangla;
              return (
                <div
                  key={staff.id}
                  data-testid={`staff-card-${staff.id}`}
                  className="bg-white rounded-2xl border border-slate-200 flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-md transition-all"
                >
                  <div className="p-4 flex items-start gap-3.5 border-b bg-slate-50/70 border-slate-100">
                    <UserAvatar
                      type="teacher"
                      id={staff.id}
                      name={displayName}
                      photoUrl={staff.photoUrl}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-900 inline-block">
                        {getDesignationLocalized(staff.designation, language)}
                      </span>
                      <h2 className="text-base font-bold text-slate-900 mt-1 whitespace-normal break-words">
                        {displayName}
                      </h2>
                      <p className="text-xs text-slate-500 font-mono">{staff.employeeId}</p>
                    </div>
                  </div>

                  <div className="p-4 flex-1 space-y-2.5 text-xs">
                    <div className="flex items-start gap-2 text-slate-700">
                      <GraduationCap className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-slate-800 block text-[11px]">
                          {pickLang('শিক্ষাগত যোগ্যতা:', 'Qualification:')}
                        </span>
                        <span className="text-slate-600">
                          {staff.education?.trim() || pickLang('উল্লেখ করা হয়নি', 'Not specified')}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Phone className="w-3.5 h-3.5 text-emerald-700" />
                        <span className="font-mono font-semibold text-emerald-900">
                          {localizeDigits(staff.mobile, language)}
                        </span>
                      </div>
                      {staff.email && (
                        <div className="flex items-center gap-1 text-[10px] text-slate-500">
                          <Mail className="w-3 h-3" />
                          <span className="truncate max-w-[120px]">{staff.email}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {canViewQRCard && (
                    <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 text-[11px]">
                      <button
                        type="button"
                        data-testid={`staff-qr-btn-${staff.id}`}
                        onClick={() => handleOpenEntityQR(staff, 'staff')}
                        className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                        title={pickLang('অফিসিয়াল কিউআর আইডি কোড দেখুন ও প্রিন্ট করুন', 'View & Print Official QR Code')}
                      >
                        <QrCode className="w-3.5 h-3.5 text-indigo-700" />
                        <span>{pickLang('কিউআর', 'QR')}</span>
                      </button>
                      {isHeadteacher && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditProfileError(null);
                              setEditingStaff({ ...staff });
                            }}
                            className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Edit className="w-3 h-3 text-slate-500" />
                            <span>{t('edit')}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`delete-staff-btn-${staff.id}`}
                            onClick={() => {
                              setDeleteError(null);
                              setSelectedStaffForDeletion(staff);
                            }}
                            className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg text-rose-700 font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3 text-rose-600" />
                            <span>{t('delete')}</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {displayedStaff.length === 0 && (
            <div className="text-center py-12 text-slate-500">
              <Info className="w-8 h-8 mx-auto text-slate-400 mb-2" />
              <p className="text-sm font-semibold">
                {pickLang('কোনো অফিস স্টাফ বা হিসাবরক্ষক পাওয়া যায়নি।', 'No office staff or accountants found.')}
              </p>
            </div>
          )}
        </>
        )}
      </div>
      )}

      {/* Full-Page Scrollable Edit Teacher View (Headteacher only) */}
      {editingTeacher && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-7 space-y-6 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setEditingTeacher(null);
                  setEditProfileError(null);
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickLang('ডিরেক্টরিতে ফিরে যান', 'Back to Directory')}</span>
              </button>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {pickLang('শিক্ষক প্রোফাইল ও বিষয়বণ্টন সম্পাদনা', 'Edit Teacher Profile & Teaching Assignments')}
                </h2>
                <p className="text-xs text-slate-500">
                  {getTeacherName(editingTeacher)} • {getDesignationLocalized(editingTeacher.designation, language)}
                </p>
              </div>
            </div>
          </div>

          {editProfileError && (
            <div
              data-testid="edit-teacher-error-banner"
              className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl text-xs font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{editProfileError}</span>
            </div>
          )}

          <form onSubmit={handleSaveTeacherPublicProfile} className="space-y-5">
            {/* Photo Upload/Change Banner */}
            <div className="flex flex-wrap items-center gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <UserAvatar
                type="teacher"
                id={editingTeacher.id}
                name={getTeacherName(editingTeacher)}
                size="md"
              />
              <div className="flex-1 min-w-[200px]">
                <p className="text-xs font-bold text-slate-800">{pickLang('শিক্ষকের প্রোফাইল ছবি', 'Teacher Profile Photo')}</p>
                <p className="text-[11px] text-slate-500">
                  {pickLang(
                    'গ্যালারি থেকে বা ক্যামেরা দিয়ে পাসপোর্ট ছবি ক্রপ করে সংরক্ষণ করুন',
                    'Upload from gallery or capture and crop a passport photo'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTeacherForPhoto(editingTeacher)}
                className="min-h-[44px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{t('changePhoto')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('শিক্ষকের নাম (বাংলা)*', 'Teacher Name (Bangla)*')}
                </label>
                <input
                  type="text"
                  required
                  value={editingTeacher.nameBangla || ''}
                  onChange={(e) =>
                    setEditingTeacher({ ...editingTeacher, nameBangla: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:ring-2 focus:ring-emerald-700 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('শিক্ষকের নাম (ইংরেজি)*', 'Teacher Name (English)*')}
                </label>
                <input
                  type="text"
                  required
                  value={editingTeacher.nameEnglish || ''}
                  onChange={(e) =>
                    setEditingTeacher({ ...editingTeacher, nameEnglish: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:ring-2 focus:ring-emerald-700 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('মোবাইল নম্বর*', 'Mobile Number*')}
                </label>
                <BangladeshPhoneInput
                  value={editingTeacher.mobile || ''}
                  onChange={(val) => setEditingTeacher({ ...editingTeacher, mobile: val })}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('ইমেইল ঠিকানা', 'Email Address')}
                </label>
                <input
                  type="email"
                  value={editingTeacher.email || ''}
                  onChange={(e) =>
                    setEditingTeacher({ ...editingTeacher, email: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 font-mono focus:ring-2 focus:ring-emerald-700 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('জাতীয় পরিচয়পত্র (NID) নম্বর', 'National ID (NID) Number')}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={editingTeacher.nidNo || ''}
                  onChange={(e) =>
                    setEditingTeacher({ ...editingTeacher, nidNo: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 font-mono focus:ring-2 focus:ring-emerald-700 outline-none"
                  placeholder={pickLang('১০ বা ১৭ ডিজিট', '10 or 17 digits')}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('শিক্ষাগত যোগ্যতা', 'Academic Qualifications')}
                </label>
                <input
                  type="text"
                  value={editingTeacher.qualifications || editingTeacher.qualification || ''}
                  onChange={(e) =>
                    setEditingTeacher({
                      ...editingTeacher,
                      qualifications: e.target.value,
                      qualification: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:ring-2 focus:ring-emerald-700 outline-none"
                  placeholder={pickLang('যেমন: বি.এসসি / এম.এ / বি.এড', 'e.g. B.Sc / M.A / B.Ed')}
                />
              </div>
            </div>

            <TeacherClassAssignmentsEditor
              assignments={editingTeacher.assignedClasses || []}
              onChange={(next) =>
                setEditingTeacher({
                  ...editingTeacher,
                  assignedClasses: next,
                  subjectsTaught: Array.from(new Set(next.map((r) => r.subject.trim()).filter(Boolean))),
                })
              }
            />

            <BangladeshAddressFields
              presentAddress={editingTeacher.presentAddressObj || EMPTY_BANGLADESH_ADDRESS}
              permanentAddress={editingTeacher.permanentAddressObj || EMPTY_BANGLADESH_ADDRESS}
              sameAsPresent={Boolean(editingTeacher.sameAsPresentAddress)}
              onChangePresent={(next) =>
                setEditingTeacher({ ...editingTeacher, presentAddressObj: next })
              }
              onChangePermanent={(next) =>
                setEditingTeacher({ ...editingTeacher, permanentAddressObj: next })
              }
              onChangeSameAsPresent={(same) =>
                setEditingTeacher({ ...editingTeacher, sameAsPresentAddress: same })
              }
              pickLang={pickLang}
              language={language}
            />

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {pickLang('সংক্ষিপ্ত শিক্ষক পরিচিতি', 'Short Faculty Bio')}
              </label>
              <textarea
                rows={3}
                value={editingTeacher.publicBio || ''}
                onChange={(e) =>
                  setEditingTeacher({ ...editingTeacher, publicBio: e.target.value })
                }
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:ring-2 focus:ring-emerald-700 outline-none"
                placeholder={pickLang(
                  'শিক্ষকের অভিজ্ঞতা, পাঠদান পদ্ধতি ও অনুপ্রেরণামূলক বক্তব্য...',
                  'Teaching experience, methodology, and introductory bio...'
                )}
              />
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <span className="text-xs font-bold text-slate-700 block">
                {pickLang('দৃশ্যমানতা সেটিংস:', 'Visibility Settings:')}
              </span>

              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-800">
                <input
                  type="checkbox"
                  checked={editingTeacher.isPubliclyVisible !== false}
                  onChange={(e) =>
                    setEditingTeacher({
                      ...editingTeacher,
                      isPubliclyVisible: e.target.checked,
                    })
                  }
                  className="w-4 h-4 text-emerald-700 rounded border-slate-300"
                />
                <span>
                  {pickLang(
                    'অভিভাবক ও পাবলিক ডিরেক্টরিতে এই কার্ডটি দেখান',
                    'Show this profile card in Guardian & Public Directory'
                  )}
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-800">
                <input
                  type="checkbox"
                  checked={editingTeacher.isPhonePublic || false}
                  onChange={(e) =>
                    setEditingTeacher({
                      ...editingTeacher,
                      isPhonePublic: e.target.checked,
                    })
                  }
                  className="w-4 h-4 text-emerald-700 rounded border-slate-300"
                />
                <span>
                  {pickLang(
                    'মোবাইল নম্বর পাবলিকলি প্রকাশ করুন',
                    'Make mobile number publicly visible'
                  )}
                </span>
              </label>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-700 flex-shrink-0" />
              <span>
                {pickLang(
                  'ব্যক্তিগত বেতন, ব্যাংক তথ্য ও পাসওয়ার্ড কখনোই পাবলিকে উন্মুক্ত হবে না।',
                  'Salary, bank details, and passwords are never exposed publicly.'
                )}
              </span>
            </div>

            <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200">
              <div>
                {isHeadteacher &&
                  editingTeacher.id !== 't-1' &&
                  editingTeacher.role !== 'headteacher' &&
                  editingTeacher.employeeId !== 'CCS-EMP-001' && (
                    <button
                      type="button"
                      onClick={() => setSelectedTeacherForDeletion(editingTeacher)}
                      className="min-h-[44px] px-4 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{t('delete')}</span>
                    </button>
                  )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditingTeacher(null)}
                  className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-sm cursor-pointer"
                >
                  {pickLang('পরিবর্তন সংরক্ষণ করুন', 'Save Changes')}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Teacher Profile Photo Editor Modal */}
      {selectedTeacherForPhoto && (
        <ProfilePhotoEditorModal
          isOpen={Boolean(selectedTeacherForPhoto)}
          onClose={() => setSelectedTeacherForPhoto(null)}
          targetType="teacher"
          targetId={selectedTeacherForPhoto.id}
          targetName={getTeacherName(selectedTeacherForPhoto)}
          subtitle={`${getDesignationLocalized(selectedTeacherForPhoto.designation, language)} • ${pickLang('আইডি', 'ID')}: ${selectedTeacherForPhoto.employeeId || selectedTeacherForPhoto.id}`}
          currentPhotoUrl={resolveSafeTeacherPhoto(selectedTeacherForPhoto)}
          onSave={async (photoBase64: string) => {
            const res = await uploadTeacherPhoto(selectedTeacherForPhoto.id, photoBase64);
            if (res.success) {
              updateTeacher(selectedTeacherForPhoto.id, { photoUrl: photoBase64 });
              setSaveSuccess(pickLang('শিক্ষকের প্রোফাইল ছবি স্থায়ীভাবে সংরক্ষিত হয়েছে!', 'Teacher profile photo saved permanently!'));
              setTimeout(() => setSaveSuccess(null), 3000);
            }
            return res;
          }}
          onDelete={async () => {
            const res = await deleteTeacherPhoto(selectedTeacherForPhoto.id);
            if (res.success) {
              updateTeacher(selectedTeacherForPhoto.id, { photoUrl: undefined });
              setSaveSuccess(pickLang('শিক্ষকের প্রোফাইল ছবি সফলভাবে মুছে ফেলা হয়েছে।', 'Teacher profile photo deleted.'));
              setTimeout(() => setSaveSuccess(null), 3000);
            }
            return res;
          }}
        />
      )}

      {/* Teacher / Staff Official QR Code Modal */}
      {selectedEntityForQR && (() => {
        const { entity, userType } = selectedEntityForQR;
        const entityDisplayName =
          language === 'bn'
            ? entity.nameBangla || entity.nameEnglish
            : entity.nameEnglish || entity.nameBangla;
        const safePhoto = resolveSafeEntityPhoto(entity, userType);
        const defaultRoleLabel =
          userType === 'staff' ? pickLang('অফিস স্টাফ', 'Staff') : pickLang('শিক্ষক', 'Teacher');
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden p-6 text-center border border-slate-200">
              <button
                onClick={() => {
                  setSelectedEntityForQR(null);
                  setTeacherQRData(null);
                }}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>

              {/* School Header */}
              <div className="mb-4">
                <span className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider block">
                  {schoolDisplayName}
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">{schoolDisplayName}</h3>
                <p className="text-[11px] text-slate-500">
                  {pickLang('স্কুল কোড', 'School Code')}: {localizeDigits(schoolInfo.schoolCode, language)} •{' '}
                  {pickLang(`${schoolInfo.upazilaBangla}, ${schoolInfo.districtBangla}`, `${schoolInfo.upazilaEnglish || 'Ranisankail'}, ${schoolInfo.districtEnglish || 'Thakurgaon'}`)}
                </p>
              </div>

              {/* Entity Details */}
              <div className="flex flex-col items-center mb-4">
                <div className="relative mb-2">
                  {safePhoto ? (
                    <img
                      src={safePhoto}
                      alt={entityDisplayName}
                      className="w-20 h-20 rounded-2xl object-cover object-top border-2 border-emerald-600 shadow-md"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-emerald-50 border-2 border-emerald-300 flex items-center justify-center text-2xl font-bold text-emerald-800">
                      {entityDisplayName.charAt(0) || 'T'}
                    </div>
                  )}
                  <span className="absolute -bottom-1 -right-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-600 text-white">
                    {t('active')}
                  </span>
                </div>

                <h4 className="text-slate-900 font-bold text-base">{entityDisplayName}</h4>
                <p className="text-xs text-emerald-800 font-semibold mt-0.5">
                  {getDesignationLocalized(entity.designation, language)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {pickLang('আইডি', 'ID')}: {entity.employeeId || entity.id}
                </p>
              </div>

              {/* QR Code Presentation Box */}
              <div className="bg-slate-50 p-4 rounded-2xl shadow-inner inline-block mx-auto mb-4 border-2 border-slate-200">
                {isLoadingTeacherQR ? (
                  <div className="w-48 h-48 flex items-center justify-center">
                    <RefreshCw className="w-8 h-8 animate-spin text-emerald-700" />
                  </div>
                ) : teacherQRData ? (
                  <img
                    src={teacherQRData.dataUrl}
                    alt={`${userType === 'staff' ? 'Staff' : 'Teacher'} QR Code`}
                    className="w-48 h-48 object-contain"
                  />
                ) : (
                  <div className="w-48 h-48 flex items-center justify-center text-slate-400 text-xs">
                    {pickLang('কিউআর কোড পাওয়া যায়নি', 'QR Code Not Found')}
                  </div>
                )}
                <span className="text-[10px] text-slate-500 font-mono mt-1 font-bold block">
                  {pickLang('নিরাপদ এনক্রিপ্টেড কিউআর কোড', 'Encrypted Official QR Code')}
                </span>
              </div>

              <p className="text-xs text-slate-600 mb-5 bg-slate-100 p-2.5 rounded-xl text-center">
                {pickLang(
                  'প্রতিষ্ঠানের ডিজিটাল কিউআর স্ক্যানারের সামনে প্রদর্শন করে হাজিরা নিশ্চিত করুন।',
                  'Present this QR code to the campus scanner to record attendance.'
                )}
              </p>

              {/* Actions */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  onClick={() => {
                    if (!teacherQRData) return;
                    QRAttendanceService.printQRCodeCard({
                      personName: entityDisplayName,
                      roleTitle: getDesignationLocalized(entity.designation, language) || defaultRoleLabel,
                      idNumber: entity.employeeId || entity.id,
                      qrDataUrl: teacherQRData.dataUrl,
                      photoUrl: safePhoto,
                      headteacherSignatureUrl: schoolInfo.headteacherSignatureUrl,
                      headteacherName: pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish),
                      language,
                      schoolName: schoolDisplayName,
                    });
                  }}
                  disabled={!teacherQRData}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-semibold flex items-center justify-center gap-1.5 transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>{pickLang('প্রিন্ট কার্ড', 'Print Card')}</span>
                </button>

                <button
                  onClick={() => {
                    if (!teacherQRData) return;
                    const prefix = userType === 'staff' ? 'Staff_QR' : 'Teacher_QR';
                    const fileName = `${prefix}_${(entity.nameEnglish || entity.nameBangla).replace(/\s+/g, '_')}_${entity.id}.png`;
                    QRAttendanceService.downloadQRCodeImage(teacherQRData.dataUrl, fileName);
                  }}
                  disabled={!teacherQRData}
                  className="px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold flex items-center justify-center gap-1.5 transition"
                >
                  <Download className="w-4 h-4" />
                  <span>{pickLang('PNG সেভ', 'Save PNG')}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Permanent Delete Teacher Confirmation Modal */}
      {selectedTeacherForDeletion && (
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
                <p className="text-[11px] text-slate-500">{getTeacherName(selectedTeacherForDeletion)}</p>
              </div>
            </div>
            <p className="text-slate-700 leading-relaxed">
              {pickLang(
                'আপনি কি নিশ্চিতভাবে এই অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলতে চান?',
                'Are you sure you want to permanently delete this account?'
              )}
            </p>
            {deleteError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                {deleteError}
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setSelectedTeacherForDeletion(null);
                  setDeleteError(null);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = deleteTeacher(selectedTeacherForDeletion.id);
                  if (res.success) {
                    if (editingTeacher?.id === selectedTeacherForDeletion.id) {
                      setEditingTeacher(null);
                    }
                    setSelectedTeacherForDeletion(null);
                    setDeleteError(null);
                    setSaveSuccess(res.message);
                    setTimeout(() => setSaveSuccess(null), 4000);
                  } else {
                    setDeleteError(res.message);
                  }
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold shadow-sm cursor-pointer"
              >
                {pickLang('স্থায়ীভাবে মুছুন', 'Delete Permanently')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Page Edit Staff / Accountant Form */}
      {editingStaff && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-7 space-y-6 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setEditingStaff(null);
                  setEditProfileError(null);
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickLang('ডিরেক্টরিতে ফিরে যান', 'Back to Directory')}</span>
              </button>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {pickLang('অফিস স্টাফ / হিসাবরক্ষক তথ্য সম্পাদনা', 'Edit Staff / Accountant Profile')}
                </h2>
                <p className="text-xs text-slate-500">
                  {language === 'bn' ? editingStaff.nameBangla : editingStaff.nameEnglish} •{' '}
                  {getDesignationLocalized(editingStaff.designation, language)}
                </p>
              </div>
            </div>
          </div>

          {editProfileError && (
            <div
              data-testid="edit-staff-error-banner"
              className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl text-xs font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{editProfileError}</span>
            </div>
          )}

          <form onSubmit={handleSaveStaffProfile} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('নাম (বাংলা)*', 'Name (Bangla)*')}
                </label>
                <input
                  type="text"
                  required
                  value={editingStaff.nameBangla || ''}
                  onChange={(e) => setEditingStaff({ ...editingStaff, nameBangla: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('নাম (ইংরেজি)*', 'Name (English)*')}
                </label>
                <input
                  type="text"
                  required
                  value={editingStaff.nameEnglish || ''}
                  onChange={(e) => setEditingStaff({ ...editingStaff, nameEnglish: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t('designation')}
                </label>
                <input
                  type="text"
                  value={editingStaff.designation || ''}
                  onChange={(e) => setEditingStaff({ ...editingStaff, designation: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('মোবাইল নম্বর*', 'Mobile Number*')}
                </label>
                <BangladeshPhoneInput
                  value={editingStaff.mobile || ''}
                  onChange={(val) => setEditingStaff({ ...editingStaff, mobile: val })}
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('ইমেইল ঠিকানা', 'Email Address')}
                </label>
                <input
                  type="email"
                  value={editingStaff.email || ''}
                  onChange={(e) => setEditingStaff({ ...editingStaff, email: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('শিক্ষাগত যোগ্যতা', 'Qualification')}
                </label>
                <input
                  type="text"
                  value={editingStaff.education || ''}
                  onChange={(e) => setEditingStaff({ ...editingStaff, education: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSelectedStaffForDeletion(editingStaff)}
                className="min-h-[44px] px-4 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{t('delete')}</span>
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-sm cursor-pointer"
                >
                  {pickLang('পরিবর্তন সংরক্ষণ করুন', 'Save Changes')}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Permanent Delete Staff / Accountant Confirmation Modal */}
      {selectedStaffForDeletion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl border border-rose-200 text-xs">
            <div className="flex items-center gap-3 text-rose-700">
              <div className="p-2.5 bg-rose-100 rounded-xl">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  {pickLang('স্টাফ / হিসাবরক্ষক স্থায়ী ডিলিট', 'Delete Staff / Accountant Permanently')}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {language === 'bn' ? selectedStaffForDeletion.nameBangla : selectedStaffForDeletion.nameEnglish}
                </p>
              </div>
            </div>
            <p className="text-slate-700 leading-relaxed">
              {pickLang(
                'আপনি কি নিশ্চিতভাবে এই অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলতে চান?',
                'Are you sure you want to permanently delete this account?'
              )}
            </p>
            {deleteError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                {deleteError}
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isDeletingStaff}
                onClick={() => {
                  setSelectedStaffForDeletion(null);
                  setDeleteError(null);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={isDeletingStaff}
                data-testid="confirm-delete-staff-btn"
                onClick={async () => {
                  setIsDeletingStaff(true);
                  setDeleteError(null);
                  try {
                    const res = await deleteStaffMember(selectedStaffForDeletion.id);
                    if (res.success) {
                      if (editingStaff?.id === selectedStaffForDeletion.id) {
                        setEditingStaff(null);
                      }
                      setSelectedStaffForDeletion(null);
                      setSaveSuccess(res.message);
                      setTimeout(() => setSaveSuccess(null), 4000);
                    } else {
                      setDeleteError(res.message);
                    }
                  } finally {
                    setIsDeletingStaff(false);
                  }
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl font-bold shadow-sm cursor-pointer"
              >
                {isDeletingStaff
                  ? pickLang('মুছে ফেলা হচ্ছে...', 'Deleting...')
                  : pickLang('স্থায়ীভাবে মুছুন', 'Delete Permanently')}
              </button>
            </div>
          </div>
        </div>
      )}

      <CreateAccountModal
        isOpen={showAddAccountModal}
        onClose={() => setShowAddAccountModal(false)}
      />
    </div>
  );
};
