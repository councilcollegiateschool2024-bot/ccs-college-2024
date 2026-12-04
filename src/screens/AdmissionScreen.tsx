import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';
import { Student, AdmissionApplication } from '../types';
import { OfficialLogo } from '../components/OfficialLogo';
import { SchoolHeader } from '../components/SchoolHeader';
import { StudentProfileModal } from '../components/students/StudentProfileModal';
import { UserAvatar } from '../components/common/UserAvatar';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  localizeServerMessage,
} from '../data/translations';
import { localizeDigits } from '../utils/dateUtils';
import {
  UserPlus,
  Search,
  Filter,
  Printer,
  Edit2,
  Trash2,
  Eye,
  CheckCircle2,
  AlertCircle,
  FileText,
  School,
  X,
  Check,
  ShieldAlert,
  ArrowLeft,
  QrCode,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { BangladeshPhoneInput } from '../components/common/BangladeshPhoneInput';
import {
  BangladeshAddressFields,
  EMPTY_BANGLADESH_ADDRESS,
  formatBangladeshAddress,
} from '../components/common/BangladeshAddressFields';
import { DocumentUploadInput } from '../components/common/DocumentUploadInput';
import { HeadteacherSignatureBlock } from '../components/common/HeadteacherSignatureBlock';
import { ConfirmRejectModal } from '../components/common/ConfirmRejectModal';
import { SubPageBackButton } from '../components/common/SubPageBackButton';
import { AdmissionApproveModal } from '../components/admission/AdmissionApproveModal';

interface AdmissionScreenProps {
  initialTab?: 'students' | 'applications';
  onBack?: () => void;
}

export const AdmissionScreen: React.FC<AdmissionScreenProps> = ({ initialTab, onBack }) => {
  const {
    students,
    classes,
    sections,
    admissionApplications,
    currentRole,
    updateStudent,
    deleteStudent,
    saveAdmissionApplication,
    reviewAdmissionApplicationControl,
    guardianLinkRequests,
    reviewGuardianLinkRequest,
    schoolInfo,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
    formatMoneyLoc,
    getScreenState,
    setScreenState,
  } = useSchool();

  const savedAdmissionState = getScreenState('admission_screen', {
    activeTab: 'students' as 'students' | 'applications',
    searchQuery: '',
    selectedClass: 'all',
    selectedSection: 'all',
    appSearchQuery: '',
    appStatusFilter: 'all' as 'all' | 'pending' | 'under_review' | 'approved' | 'rejected',
  });

  const [activeTab, setActiveTab] = useState<'students' | 'applications'>(
    initialTab || savedAdmissionState.activeTab
  );

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  // Student directory filters & state
  const [searchQuery, setSearchQuery] = useState(savedAdmissionState.searchQuery);
  const [selectedClass, setSelectedClass] = useState<string>(savedAdmissionState.selectedClass);
  const [selectedSection, setSelectedSection] = useState<string>(savedAdmissionState.selectedSection);
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewingProfileStudent, setViewingProfileStudent] = useState<Student | null>(null);
  const [viewingProfileTab, setViewingProfileTab] = useState<'personal' | 'attendance_qr'>('personal');
  const [editStudentError, setEditStudentError] = useState<string | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [actionMessage, setActionMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [pendingConfirmReject, setPendingConfirmReject] = useState<
    | { kind: 'admission'; id: string; label: string }
    | { kind: 'guardian_link'; id: string; label: string }
    | null
  >(null);
  const [isConfirmingReject, setIsConfirmingReject] = useState(false);

  // Application state
  const [isAppModalOpen, setIsAppModalOpen] = useState(false);
  const [appSearchQuery, setAppSearchQuery] = useState(savedAdmissionState.appSearchQuery);
  const [appStatusFilter, setAppStatusFilter] = useState<'all' | 'pending' | 'under_review' | 'approved' | 'rejected'>(
    savedAdmissionState.appStatusFilter
  );

  useEffect(() => {
    setScreenState('admission_screen', {
      activeTab,
      searchQuery,
      selectedClass,
      selectedSection,
      appSearchQuery,
      appStatusFilter,
    });
  }, [activeTab, searchQuery, selectedClass, selectedSection, appSearchQuery, appStatusFilter, setScreenState]);
  const [printingApp, setPrintingApp] = useState<AdmissionApplication | null>(null);
  const [enrollingApp, setEnrollingApp] = useState<AdmissionApplication | null>(null);

  const getReligionLabel = (rel?: string) => {
    switch (rel) {
      case 'Hinduism':
        return pickLang('হিন্দু', 'Hinduism');
      case 'Christianity':
        return pickLang('খ্রিস্টান', 'Christianity');
      case 'Buddhism':
        return pickLang('বৌদ্ধ', 'Buddhism');
      case 'Other':
        return pickLang('অন্যান্য', 'Other');
      case 'Islam':
      default:
        return pickLang('ইসলাম', 'Islam');
    }
  };

  const getNationalityLabel = (nat?: string) => {
    if (!nat || nat.toLowerCase() === 'bangladeshi') {
      return pickLang('বাংলাদেশি', 'Bangladeshi');
    }
    return nat;
  };

  // New Admission Application Form State (Name, Parents' Name, Guardian Name, Mobile, Class, DOB, Gender, Previous School, Address, Documents)
  const [appFormData, setAppFormData] = useState({
    studentName: '',
    studentNameEnglish: '',
    fatherNameBangla: '',
    fatherNameEnglish: '',
    motherNameBangla: '',
    motherNameEnglish: '',
    guardianName: '',
    mobile: '',
    classId: 'play',
    dob: '',
    gender: 'male' as 'male' | 'female' | 'other',
    previousSchoolName: '',
    presentAddressObj: { ...EMPTY_BANGLADESH_ADDRESS },
    permanentAddressObj: { ...EMPTY_BANGLADESH_ADDRESS },
    sameAsPresentAddress: false,
    birthCertificateImage: '',
    birthCertificateFileName: '',
    fatherNidImage: '',
    motherNidImage: '',
  });

  // Student Direct Edit Form State
  const [studentFormData, setStudentFormData] = useState({
    admissionNo: '',
    rollNo: 1,
    nameBangla: '',
    nameEnglish: '',
    classId: 'play',
    section: 'A',
    session: '2026',
    gender: 'male' as 'male' | 'female' | 'other',
    dob: '2018-01-01',
    bloodGroup: 'A+',
    admissionDate: new Date().toISOString().split('T')[0],
    fatherName: '',
    fatherNameBangla: '',
    fatherNameEnglish: '',
    motherName: '',
    motherNameBangla: '',
    motherNameEnglish: '',
    fatherNid: '',
    fatherNidImage: '',
    motherNid: '',
    motherNidImage: '',
    birthRegNo: '',
    birthCertificateImage: '',
    birthCertificateFileName: '',
    guardianName: '',
    guardianRelation: 'Father',
    mobile: '',
    presentAddress: '',
    permanentAddress: '',
    presentAddressObj: { ...EMPTY_BANGLADESH_ADDRESS },
    permanentAddressObj: { ...EMPTY_BANGLADESH_ADDRESS },
    sameAsPresentAddress: false,
    religion: 'Islam' as any,
    nationality: 'Bangladeshi',
    isDisabled: false,
    previouslyStudiedElsewhere: false,
    previousSchoolName: '',
    tuitionFee: '' as any,
  });

  // Filter students
  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      s.nameBangla.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.nameEnglish.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.admissionNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(s.rollNo).includes(searchQuery) ||
      s.mobile.includes(searchQuery);

    const matchesClass = selectedClass === 'all' || s.classId === selectedClass;
    const matchesSection = selectedSection === 'all' || s.section === selectedSection;

    return matchesSearch && matchesClass && matchesSection;
  });

  // Filter applications
  const filteredApplications = admissionApplications.filter((app) => {
    const matchesSearch =
      app.studentName.toLowerCase().includes(appSearchQuery.toLowerCase()) ||
      (app.studentNameEnglish && app.studentNameEnglish.toLowerCase().includes(appSearchQuery.toLowerCase())) ||
      app.applicationId.toLowerCase().includes(appSearchQuery.toLowerCase()) ||
      app.mobile.includes(appSearchQuery) ||
      app.fatherName.toLowerCase().includes(appSearchQuery.toLowerCase());

    const matchesStatus = appStatusFilter === 'all' || app.status === appStatusFilter;

    return matchesSearch && matchesStatus;
  });

  const handleOpenNewApplication = () => {
    setAppFormData({
      studentName: '',
      studentNameEnglish: '',
      fatherNameBangla: '',
      fatherNameEnglish: '',
      motherNameBangla: '',
      motherNameEnglish: '',
      guardianName: '',
      mobile: '',
      classId: classes[0]?.id || 'play',
      dob: '',
      gender: 'male',
      previousSchoolName: '',
      presentAddressObj: { ...EMPTY_BANGLADESH_ADDRESS },
      permanentAddressObj: { ...EMPTY_BANGLADESH_ADDRESS },
      sameAsPresentAddress: false,
      birthCertificateImage: '',
      birthCertificateFileName: '',
      fatherNidImage: '',
      motherNidImage: '',
    });
    setIsAppModalOpen(true);
  };

  const handleSaveApplication = (e: React.FormEvent) => {
    e.preventDefault();
    const fatherCombined =
      appFormData.fatherNameBangla.trim() || appFormData.fatherNameEnglish.trim();
    const motherCombined =
      appFormData.motherNameBangla.trim() || appFormData.motherNameEnglish.trim();
    const guardianCombined = appFormData.guardianName.trim() || fatherCombined;

    if (
      !appFormData.studentName.trim() ||
      !fatherCombined ||
      !motherCombined ||
      !appFormData.mobile.trim() ||
      !appFormData.dob
    ) {
      setActionMessage({
        text: pickLang('অনুগ্রহ করে সকল আবশ্যকীয় তথ্য সঠিকভাবে পূরণ করুন।', 'Please fill in all required fields correctly.'),
        isError: true,
      });
      return;
    }

    const presentAddrText = formatBangladeshAddress(appFormData.presentAddressObj);
    const permanentAddrObj = appFormData.sameAsPresentAddress
      ? { ...appFormData.presentAddressObj }
      : { ...appFormData.permanentAddressObj };
    const permanentAddrText = appFormData.sameAsPresentAddress
      ? presentAddrText
      : formatBangladeshAddress(permanentAddrObj);

    const prevSchool = appFormData.previousSchoolName.trim();

    const saved = saveAdmissionApplication({
      studentName: appFormData.studentName.trim(),
      studentNameEnglish: (appFormData.studentNameEnglish || appFormData.studentName).trim(),
      birthCertificateImage: appFormData.birthCertificateImage || undefined,
      birthCertificateFileName: appFormData.birthCertificateFileName || undefined,
      fatherName: fatherCombined,
      fatherNameBangla: appFormData.fatherNameBangla.trim() || undefined,
      fatherNameEnglish: appFormData.fatherNameEnglish.trim() || undefined,
      fatherNidImage: appFormData.fatherNidImage || undefined,
      motherName: motherCombined,
      motherNameBangla: appFormData.motherNameBangla.trim() || undefined,
      motherNameEnglish: appFormData.motherNameEnglish.trim() || undefined,
      motherNidImage: appFormData.motherNidImage || undefined,
      guardianName: guardianCombined,
      dob: appFormData.dob,
      presentAddress: presentAddrText,
      permanentAddress: permanentAddrText,
      presentAddressObj: { ...appFormData.presentAddressObj },
      permanentAddressObj: permanentAddrObj,
      sameAsPresentAddress: appFormData.sameAsPresentAddress,
      religion: 'Islam',
      nationality: 'Bangladeshi',
      mobile: appFormData.mobile.trim(),
      gender: appFormData.gender,
      isDisabled: false,
      previouslyStudiedElsewhere: Boolean(prevSchool),
      previousSchoolName: prevSchool || undefined,
      tuitionFee: 0,
      examinationFee: 0,
      otherFees: 0,
      totalAdmissionFees: 0,
      admissionDate: new Date().toISOString().split('T')[0],
      classId: appFormData.classId,
      status: 'pending',
      receivedDocuments: {
        birthCertificate: Boolean(appFormData.birthCertificateImage),
        guardianNid: Boolean(appFormData.fatherNidImage || appFormData.motherNidImage),
        previousTcOrReport: Boolean(prevSchool),
        passportPhotos: false,
      },
    });

    setIsAppModalOpen(false);
    setActionMessage({
      text: pickLang(
        `ভর্তি আবেদন সফলভাবে সম্পন্ন হয়েছে! আবেদন আইডি: #${saved.applicationId}`,
        `Admission application submitted successfully! Application ID: #${saved.applicationId}`
      ),
      isError: false,
    });
    setPrintingApp(saved);
  };

  const handleOpenEnrollDialog = (app: AdmissionApplication) => {
    setEnrollingApp(app);
  };

  const handleEditStudent = (s: Student) => {
    setEditingStudent(s);
    setStudentFormData({
      admissionNo: s.admissionNo,
      rollNo: s.rollNo,
      nameBangla: s.nameBangla,
      nameEnglish: s.nameEnglish,
      classId: s.classId,
      section: s.section,
      session: s.session,
      gender: s.gender,
      dob: s.dob,
      bloodGroup: s.bloodGroup || 'A+',
      admissionDate: s.admissionDate,
      fatherName: s.fatherName,
      fatherNameBangla: s.fatherNameBangla || s.fatherName || '',
      fatherNameEnglish: s.fatherNameEnglish || '',
      motherName: s.motherName,
      motherNameBangla: s.motherNameBangla || s.motherName || '',
      motherNameEnglish: s.motherNameEnglish || '',
      fatherNid: s.fatherNid || '',
      fatherNidImage: s.fatherNidImage || '',
      motherNid: s.motherNid || '',
      motherNidImage: s.motherNidImage || '',
      birthRegNo: s.birthRegNo || '',
      birthCertificateImage: s.birthCertificateImage || '',
      birthCertificateFileName: s.birthCertificateFileName || '',
      guardianName: s.guardianName,
      guardianRelation: s.guardianRelation,
      mobile: s.mobile || '',
      presentAddress: s.presentAddress || '',
      permanentAddress: s.permanentAddress || '',
      presentAddressObj: s.presentAddressObj ? { ...s.presentAddressObj } : { ...EMPTY_BANGLADESH_ADDRESS },
      permanentAddressObj: s.permanentAddressObj ? { ...s.permanentAddressObj } : { ...EMPTY_BANGLADESH_ADDRESS },
      sameAsPresentAddress: Boolean(s.sameAsPresentAddress),
      religion: s.religion || 'Islam',
      nationality: s.nationality || 'Bangladeshi',
      isDisabled: Boolean(s.isDisabled),
      previouslyStudiedElsewhere: Boolean(s.previouslyStudiedElsewhere),
      previousSchoolName: s.previousSchoolName || '',
      tuitionFee: s.tuitionFee !== undefined && s.tuitionFee !== null ? s.tuitionFee : ('' as any),
    });
    setEditStudentError(null);
    setIsStudentModalOpen(true);
  };

  const handleSaveStudentEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setEditStudentError(null);
    const presentText = formatBangladeshAddress(
      studentFormData.presentAddressObj,
      studentFormData.presentAddress
    );
    const permanentObj = studentFormData.sameAsPresentAddress
      ? { ...studentFormData.presentAddressObj }
      : { ...studentFormData.permanentAddressObj };
    const permanentText = studentFormData.sameAsPresentAddress
      ? presentText
      : formatBangladeshAddress(permanentObj, studentFormData.permanentAddress);

    const fatherCombined =
      studentFormData.fatherNameBangla.trim() ||
      studentFormData.fatherNameEnglish.trim() ||
      studentFormData.fatherName.trim();
    const motherCombined =
      studentFormData.motherNameBangla.trim() ||
      studentFormData.motherNameEnglish.trim() ||
      studentFormData.motherName.trim();

    const res = updateStudent(editingStudent.id, {
      ...studentFormData,
      fatherName: fatherCombined,
      fatherNameBangla: studentFormData.fatherNameBangla.trim() || undefined,
      fatherNameEnglish: studentFormData.fatherNameEnglish.trim() || undefined,
      motherName: motherCombined,
      motherNameBangla: studentFormData.motherNameBangla.trim() || undefined,
      motherNameEnglish: studentFormData.motherNameEnglish.trim() || undefined,
      presentAddress: presentText,
      permanentAddress: permanentText,
      presentAddressObj: { ...studentFormData.presentAddressObj },
      permanentAddressObj: permanentObj,
      sameAsPresentAddress: studentFormData.sameAsPresentAddress,
      rollNo: Number(studentFormData.rollNo),
      tuitionFee:
        studentFormData.tuitionFee !== '' && !isNaN(Number(studentFormData.tuitionFee))
          ? Number(studentFormData.tuitionFee)
          : undefined,
    });
    if (res && !res.success) {
      setEditStudentError(localizeServerMessage(res.message, language));
      return;
    }
    setIsStudentModalOpen(false);
    setEditingStudent(null);
    setEditStudentError(null);
    setActionMessage({
      text: pickLang(
        'শিক্ষার্থীর তথ্য ও মাসিক বেতন সফলভাবে আপডেট করা হয়েছে।',
        'Student information and monthly tuition fee updated successfully.'
      ),
      isError: false,
    });
  };

  const handleDeleteStudentConfirm = () => {
    if (!studentToDelete) return;
    if (!deleteReason.trim()) {
      setActionMessage({
        text: pickLang('মুছে ফেলার কারণ উল্লেখ করা আবশ্যক!', 'A reason for deletion is required!'),
        isError: true,
      });
      return;
    }
    const res = deleteStudent(studentToDelete.id, deleteReason);
    setActionMessage({ text: localizeServerMessage(res.message, language), isError: !res.success });
    setStudentToDelete(null);
    setDeleteReason('');
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white rounded-2xl p-5 md:p-6 shadow-md">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <SubPageBackButton onBack={onBack} tone="dark" />
            <OfficialLogo size={48} className="ring-2 ring-amber-400/40 rounded-full bg-white p-0.5" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider bg-amber-400 text-emerald-950 px-2 py-0.5 rounded-full">
                  {pickLang('ভর্তি ও নিবন্ধন', 'Official Module')}
                </span>
                <span className="text-xs text-emerald-200">
                  {pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish)}
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-black text-white mt-1">
                {pickLang('অনলাইন ভর্তি ও শিক্ষার্থী ব্যবস্থাপনা', 'Online Admissions & Student Management')}
              </h1>
              <p className="text-xs md:text-sm text-emerald-100/90 mt-0.5">
                {pickLang(
                  '৭টি নির্ধারিত শ্রেণি (প্লে হতে পঞ্চম শ্রেণি) • আবেদন ফর্ম • শিক্ষার্থী প্রোফাইল',
                  '7 Designated Classes (Play to Class 5) • Application Form • Student Profile'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleOpenNewApplication}
              className="flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold px-4 py-2.5 rounded-xl shadow transition-all duration-150 text-xs md:text-sm min-h-[44px] cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{pickLang('নতুন ভর্তি আবেদন', 'New Admission Form')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single-Box Vertical Tab Menu */}
      <VerticalMenuBox
        title={pickLang('ভর্তি ও শিক্ষার্থী মেনু', 'Admission & Students Menu')}
        activeId={activeTab}
        items={[
          {
            id: 'students',
            label: pickLang('ভর্তিকৃত শিক্ষার্থী তালিকা', 'Enrolled Students'),
            subtitle: pickLang('৭টি শ্রেণির সকল নিয়মিত ও অনুমোদিত শিক্ষার্থী', 'All active & enrolled students across 7 classes'),
            meta: formatNumLoc(students.length),
            icon: School,
            onClick: () => setActiveTab('students'),
          },
          {
            id: 'applications',
            label: pickLang('অনলাইন ভর্তি আবেদন', 'Admission Applications'),
            subtitle: pickLang('নতুন আবেদন যাচাই ও ভর্তি অনুমোদন তালিকা', 'Review pending online admission applications'),
            meta: formatNumLoc(admissionApplications.length),
            icon: FileText,
            onClick: () => setActiveTab('applications'),
          },
        ]}
      />

      {/* Action Notification */}
      {actionMessage && (
        <div
          className={`flex items-center justify-between p-3.5 rounded-xl border text-xs md:text-sm ${
            actionMessage.isError
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMessage.isError ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span className="font-semibold">{actionMessage.text}</span>
          </div>
          <button onClick={() => setActionMessage(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: ENROLLED STUDENTS DIRECTORY */}
      {!isAppModalOpen && !printingApp && !(isStudentModalOpen && editingStudent) && activeTab === 'students' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={pickLang('নাম, রোল বা মোবাইল দিয়ে খুঁজুন...', 'Search by name, roll, or mobile...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs md:text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
              <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span>{pickLang('শ্রেণি:', 'Class:')}</span>
              </div>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="text-xs md:text-sm rounded-lg border border-slate-200 px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">{pickLang('সকল শ্রেণি', 'All Classes')}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getClassNameLocalized(c, language)}
                  </option>
                ))}
              </select>

              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="text-xs md:text-sm rounded-lg border border-slate-200 px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">{pickLang('সকল শাখা', 'All Sections')}</option>
                {sections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {getSectionNameLocalized(sec.id, language)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Student Table */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs md:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                  <tr>
                    <th className="py-3 px-3.5">{pickLang('রোল', 'Roll')}</th>
                    <th className="py-3 px-3.5">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                    <th className="py-3 px-3.5">{pickLang('শ্রেণি ও শাখা', 'Class & Section')}</th>
                    <th className="py-3 px-3.5">{pickLang('ভর্তি নং', 'Admission No.')}</th>
                    <th className="py-3 px-3.5">{pickLang('পিতা / মাতা', 'Father / Mother')}</th>
                    <th className="py-3 px-3.5">{pickLang('মোবাইল', 'Mobile')}</th>
                    <th className="py-3 px-3.5 text-center">{pickLang('কার্যক্রম', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500 font-medium">
                        {pickLang('কোনো শিক্ষার্থী পাওয়া যায়নি।', 'No students found.')}
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                      const classObj = classes.find((c) => c.id === s.classId);
                      return (
                        <tr key={s.id} className="hover:bg-emerald-50/40 transition-colors">
                          <td className="py-3 px-3.5 font-mono font-bold text-emerald-900">
                            #{localizeDigits(String(s.rollNo).padStart(2, '0'), language)}
                          </td>
                          <td className="py-3 px-3.5">
                            <div className="flex items-center gap-2.5">
                              <UserAvatar
                                type="student"
                                id={s.id}
                                name={pickLang(s.nameBangla, s.nameEnglish)}
                                size="sm"
                              />
                              <div>
                                <div className="font-bold text-slate-900">{pickLang(s.nameBangla, s.nameEnglish)}</div>
                                <div className="text-[11px] text-slate-500 font-mono">
                                  {language === 'bn' ? s.nameEnglish : s.nameBangla}
                                </div>
                                {s.isDisabled && (
                                  <span className="inline-block text-[10px] bg-purple-100 text-purple-800 font-bold px-1.5 py-0.5 rounded mt-0.5">
                                    {pickLang('বিশেষ চাহিদাসম্পন্ন', 'Special Needs')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3.5">
                            <span className="inline-block bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded text-xs">
                              {getClassNameLocalized(classObj || s.classId, language)}
                            </span>
                            <span className="text-xs text-slate-600 ml-1 font-semibold">
                              ({getSectionNameLocalized(s.section, language)})
                            </span>
                          </td>
                          <td className="py-3 px-3.5 font-mono text-slate-700 font-semibold">{s.admissionNo}</td>
                          <td className="py-3 px-3.5 text-xs text-slate-700">
                            <div>{s.fatherName}</div>
                            <div className="text-slate-400 text-[11px]">{s.motherName}</div>
                          </td>
                          <td className="py-3 px-3.5 font-mono text-slate-700">{localizeDigits(s.mobile, language)}</td>
                          <td className="py-3 px-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setViewingProfileTab('personal');
                                  setViewingProfileStudent(s);
                                }}
                                title={pickLang('সম্পূর্ণ প্রোফাইল দেখুন', 'View Full Profile')}
                                className="p-1.5 bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-900 rounded-lg transition cursor-pointer"
                              >
                                <Eye className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                data-testid={`student-qr-btn-${s.id}`}
                                onClick={() => {
                                  setViewingProfileTab('attendance_qr');
                                  setViewingProfileStudent(s);
                                }}
                                title={pickLang('শিক্ষার্থীর কিউআর কোড কার্ড দেখুন', 'View Student QR ID Card')}
                                className="p-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 hover:text-indigo-900 border border-indigo-200 rounded-lg transition cursor-pointer"
                              >
                                <QrCode className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => handleEditStudent(s)}
                                title={pickLang('তথ্য সংশোধন করুন', 'Edit Student Info')}
                                className="p-1.5 bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 rounded-lg transition"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>

                              {(currentRole === 'headteacher' || currentRole === 'admin') && (
                                <button
                                  onClick={() => setStudentToDelete(s)}
                                  title={pickLang('শিক্ষার্থী রেকর্ড অপসারণ করুন', 'Delete Student Record')}
                                  className="p-1.5 bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-900 rounded-lg transition"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ADMISSION APPLICATIONS */}
      {!isAppModalOpen && !printingApp && !(isStudentModalOpen && editingStudent) && activeTab === 'applications' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={pickLang('আবেদন আইডি, শিক্ষার্থীর নাম বা মোবাইল...', 'Application ID, student name, or mobile...')}
                value={appSearchQuery}
                onChange={(e) => setAppSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs md:text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600 font-semibold">{pickLang('স্ট্যাটাস:', 'Status:')}</span>
              <select
                value={appStatusFilter}
                onChange={(e: any) => setAppStatusFilter(e.target.value)}
                className="text-xs md:text-sm rounded-lg border border-slate-200 px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">{pickLang('সকল আবেদন', 'All Applications')}</option>
                <option value="pending">{pickLang('অপেক্ষমান', 'Pending')}</option>
                <option value="under_review">{pickLang('পর্যালোচনাধীন', 'Under Review')}</option>
                <option value="approved">{pickLang('অনুমোদিত', 'Approved')}</option>
                <option value="rejected">{pickLang('প্রত্যাখ্যাত', 'Rejected')}</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs md:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                  <tr>
                    <th className="py-3 px-3.5">{pickLang('আবেদন আইডি', 'Application ID')}</th>
                    <th className="py-3 px-3.5">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                    <th className="py-3 px-3.5">{pickLang('আবেদিত শ্রেণি', 'Applied Class')}</th>
                    <th className="py-3 px-3.5">{pickLang('অভিভাবক ও মোবাইল', 'Guardian & Mobile')}</th>
                    <th className="py-3 px-3.5">{pickLang('স্ট্যাটাস', 'Status')}</th>
                    <th className="py-3 px-3.5 text-center">{pickLang('কার্যক্রম', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredApplications.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-slate-500 font-medium">
                        {pickLang('কোনো ভর্তি আবেদন পাওয়া যায়নি।', 'No admission applications found.')}
                      </td>
                    </tr>
                  ) : (
                    filteredApplications.map((app) => {
                      const classObj = classes.find((c) => c.id === app.classId);
                      return (
                        <tr key={app.id} className="hover:bg-emerald-50/40 transition-colors">
                          <td className="py-3 px-3.5 font-mono font-bold text-emerald-950 tabular-nums">
                            #{app.applicationId}
                          </td>
                          <td className="py-3 px-3.5">
                            <div className="font-bold text-slate-900">
                              {pickLang(app.studentName, app.studentNameEnglish)}
                            </div>
                            {app.studentNameEnglish && (
                              <div className="text-[11px] text-slate-500 font-mono">
                                {language === 'bn' ? app.studentNameEnglish : app.studentName}
                              </div>
                            )}
                            {app.previousSchoolName && (
                              <div className="text-[10px] text-amber-800 font-medium mt-0.5">
                                {pickLang('পূর্ববর্তী প্রতিষ্ঠান:', 'Previous School:')} {app.previousSchoolName}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3.5">
                            <div className="font-bold text-slate-800 text-xs">
                              {getClassNameLocalized(classObj || app.classId, language)}
                            </div>
                            {app.status === 'approved' && (app.rollNo || app.section || app.session) && (
                              <div className="text-[11px] text-emerald-800 font-mono tabular-nums mt-0.5">
                                {[
                                  app.rollNo ? `${pickLang('রোল', 'Roll')} ${formatNumLoc(app.rollNo)}` : '',
                                  app.section ? getSectionNameLocalized(app.section, language) : '',
                                  app.session ? formatNumLoc(app.session) : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-xs text-slate-700">
                            <div className="font-semibold text-slate-800">{app.guardianName || app.fatherName}</div>
                            <div className="font-mono text-slate-500 tabular-nums">{localizeDigits(app.mobile, language)}</div>
                          </td>
                          <td className="py-3 px-3.5">
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                                app.status === 'approved'
                                  ? 'text-emerald-800'
                                  : app.status === 'under_review'
                                  ? 'text-sky-800'
                                  : app.status === 'rejected'
                                  ? 'text-rose-800'
                                  : 'text-amber-800'
                              }`}
                            >
                              {app.status === 'approved'
                                ? pickLang('অনুমোদিত', 'Approved')
                                : app.status === 'under_review'
                                ? pickLang('পর্যালোচনাধীন', 'Under Review')
                                : app.status === 'rejected'
                                ? pickLang('প্রত্যাখ্যাত', 'Rejected')
                                : pickLang('অপেক্ষমান', 'Pending')}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              <button
                                onClick={() => setPrintingApp(app)}
                                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>{pickLang('প্রিন্ট ও দেখুন', 'Print / View')}</span>
                              </button>

                              {(currentRole === 'headteacher' || currentRole === 'admin') && app.status !== 'approved' && (
                                <>
                                  <button
                                    onClick={async () => {
                                      const res = await reviewAdmissionApplicationControl(app.id, {
                                        allowApplicantEdit: !app.allowApplicantEdit,
                                      });
                                      setActionMessage({
                                        text: localizeServerMessage(res.message, language),
                                        isError: !res.success,
                                      });
                                    }}
                                    className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                                      app.allowApplicantEdit
                                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                                        : 'bg-white text-slate-700 border-slate-300'
                                    }`}
                                  >
                                    {app.allowApplicantEdit
                                      ? pickLang('সম্পাদনা অনুমোদিত', 'Edit Unlocked')
                                      : pickLang('সম্পাদনা অনুমতি দিন', 'Unlock Edit')}
                                  </button>

                                  {app.status === 'pending' && (
                                    <button
                                      onClick={async () => {
                                        const res = await reviewAdmissionApplicationControl(app.id, {
                                          status: 'under_review',
                                        });
                                        setActionMessage({
                                          text: localizeServerMessage(res.message, language),
                                          isError: !res.success,
                                        });
                                      }}
                                      className="px-2 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 rounded-lg text-[11px] font-semibold cursor-pointer"
                                    >
                                      {pickLang('পর্যালোচনা', 'Under Review')}
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    data-testid={`approve-admission-btn-${app.id}`}
                                    onClick={() => handleOpenEnrollDialog(app)}
                                    className="px-2.5 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{pickLang('অনুমোদন করুন', 'Approve')}</span>
                                  </button>

                                  {app.status !== 'rejected' && (
                                    <button
                                      onClick={() =>
                                        setPendingConfirmReject({
                                          kind: 'admission',
                                          id: app.id,
                                          label: pickLang(
                                            app.studentName,
                                            app.studentNameEnglish || app.studentName
                                          ),
                                        })
                                      }
                                      className="px-2 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-[11px] font-semibold cursor-pointer"
                                    >
                                      {pickLang('বাতিল', 'Reject')}
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {(currentRole === 'headteacher' || currentRole === 'admin') && guardianLinkRequests.filter((r) => r.status === 'pending').length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                {pickLang('অপেক্ষমান অভিভাবক-সন্তান সংযুক্তি অনুরোধ', 'Pending Guardian-Child Link Requests')}
              </h3>
              {guardianLinkRequests
                .filter((r) => r.status === 'pending')
                .map((req) => {
                  const defaultMatch =
                    students.find(
                      (s) =>
                        (req.admissionNo && s.admissionNo.toLowerCase() === req.admissionNo.toLowerCase()) ||
                        (s.classId === req.classId && req.rollNo && s.rollNo === req.rollNo) ||
                        s.classId === req.classId
                    )?.id || students[0]?.id;
                  return (
                    <div key={req.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="font-bold text-slate-900">{req.guardianName}</span>{' '}
                        (<span className="font-mono">{req.guardianMobile}</span>) → <b>{req.studentName}</b>{' '}
                        ({getClassNameLocalized(req.classId, language, classes)})
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={async () => {
                            const res = await reviewGuardianLinkRequest(req.id, 'approve', defaultMatch);
                            setActionMessage({ text: localizeServerMessage(res.message, language), isError: !res.success });
                          }}
                          className="px-3 py-1 bg-emerald-800 text-white font-bold rounded-lg"
                        >
                          {pickLang('সংযুক্তি অনুমোদন', 'Approve Link')}
                        </button>
                        <button
                          onClick={() =>
                            setPendingConfirmReject({
                              kind: 'guardian_link',
                              id: req.id,
                              label: `${req.guardianName} → ${req.studentName}`,
                            })
                          }
                          className="px-3 py-1 bg-rose-50 text-rose-800 border border-rose-200 font-bold rounded-lg cursor-pointer"
                        >
                          {pickLang('বাতিল', 'Reject')}
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* NEW ONLINE ADMISSION APPLICATION — FULL-PAGE SCROLLABLE VIEW */}
      {isAppModalOpen && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <OfficialLogo size={40} />
              <div>
                <h2 className="text-base md:text-lg font-black text-slate-900">
                  {pickLang('অনলাইন শিক্ষার্থী ভর্তি আবেদনপত্র', 'Online Student Admission Application')}
                </h2>
                <p className="text-xs text-slate-500">
                  {pickLang(
                    `${schoolInfo.nameBangla}, ${schoolInfo.upazilaBangla}`,
                    `${schoolInfo.nameEnglish}, ${schoolInfo.upazilaEnglish}`
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsAppModalOpen(false)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{pickLang('তালিকায় ফিরে যান', 'Back to List')}</span>
            </button>
          </div>

          <form onSubmit={handleSaveApplication} className="space-y-5">
            {/* 1. Student Name */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('শিক্ষার্থীর পূর্ণ নাম — বাংলা', 'Student Full Name — Bangla')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={pickLang('যেমন: মোঃ সাব্বির আহমেদ', 'e.g. Sabbir Ahmed in Bangla')}
                  value={appFormData.studentName}
                  onChange={(e) => setAppFormData({ ...appFormData, studentName: e.target.value })}
                  className="w-full min-h-[44px] text-xs md:text-sm px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('শিক্ষার্থীর পূর্ণ নাম — ইংরেজি', 'Student Full Name — English')}
                </label>
                <input
                  type="text"
                  placeholder="e.g. Md. Sabbir Ahmed"
                  value={appFormData.studentNameEnglish}
                  onChange={(e) => setAppFormData({ ...appFormData, studentNameEnglish: e.target.value })}
                  className="w-full min-h-[44px] text-xs md:text-sm px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
              </div>
            </div>

            {/* 2. Parents' Name & 3. Guardian Name */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
              <h4 className="text-sm font-bold text-slate-800">
                {pickLang('পিতা, মাতা ও অভিভাবকের নাম', "Parents' & Guardian Name")}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {pickLang('পিতার নাম (বাংলায়)', "Father's Name (Bangla)")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={pickLang('পিতার নাম বাংলায় লিখুন', 'Enter father name in Bangla')}
                    value={appFormData.fatherNameBangla}
                    onChange={(e) => setAppFormData({ ...appFormData, fatherNameBangla: e.target.value })}
                    className="w-full min-h-[44px] text-xs md:text-sm px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {pickLang('পিতার নাম (ইংরেজিতে)', "Father's Name (English)")}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Md. Abdul Karim"
                    value={appFormData.fatherNameEnglish}
                    onChange={(e) => setAppFormData({ ...appFormData, fatherNameEnglish: e.target.value })}
                    className="w-full min-h-[44px] text-xs md:text-sm px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {pickLang('মাতার নাম (বাংলায়)', "Mother's Name (Bangla)")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={pickLang('মাতার নাম বাংলায় লিখুন', 'Enter mother name in Bangla')}
                    value={appFormData.motherNameBangla}
                    onChange={(e) => setAppFormData({ ...appFormData, motherNameBangla: e.target.value })}
                    className="w-full min-h-[44px] text-xs md:text-sm px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {pickLang('মাতার নাম (ইংরেজিতে)', "Mother's Name (English)")}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Mst. Amena Begum"
                    value={appFormData.motherNameEnglish}
                    onChange={(e) => setAppFormData({ ...appFormData, motherNameEnglish: e.target.value })}
                    className="w-full min-h-[44px] text-xs md:text-sm px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {pickLang('অভিভাবকের নাম', 'Guardian Name')} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={pickLang('অভিভাবকের পূর্ণ নাম লিখুন', "Enter guardian's full name")}
                    value={appFormData.guardianName}
                    onChange={(e) => setAppFormData({ ...appFormData, guardianName: e.target.value })}
                    className="w-full min-h-[44px] text-xs md:text-sm px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* 4. Mobile, 5. Class, 6. DOB, 7. Gender, 8. Previous School */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('মোবাইল নম্বর', 'Mobile Number')} <span className="text-rose-500">*</span>
                </label>
                <BangladeshPhoneInput
                  id="adm-guardian-mobile"
                  name="mobile"
                  required
                  value={appFormData.mobile}
                  onChange={(val) => setAppFormData({ ...appFormData, mobile: val })}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('ভর্তি শ্রেণি', 'Class')} <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={appFormData.classId}
                  onChange={(e) => setAppFormData({ ...appFormData, classId: e.target.value })}
                  className="w-full min-h-[44px] text-xs md:text-sm px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white font-semibold"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getClassNameLocalized(c, language)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('জন্ম তারিখ', 'Date of Birth')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={appFormData.dob}
                  onChange={(e) => setAppFormData({ ...appFormData, dob: e.target.value })}
                  className="w-full min-h-[44px] text-xs md:text-sm px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('লিঙ্গ', 'Gender')} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={appFormData.gender}
                  onChange={(e: any) => setAppFormData({ ...appFormData, gender: e.target.value })}
                  className="w-full min-h-[44px] text-xs md:text-sm px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                >
                  <option value="male">{pickLang('ছাত্র', 'Male')}</option>
                  <option value="female">{pickLang('ছাত্রী', 'Female')}</option>
                  <option value="other">{pickLang('অন্যান্য', 'Other')}</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {pickLang('পূর্ববর্তী বিদ্যালয় (যদি থাকে)', 'Previous School (if any)')}
                </label>
                <input
                  type="text"
                  placeholder={pickLang('পূর্ববর্তী প্রতিষ্ঠানের নাম লিখুন (ঐচ্ছিক)', 'Enter previous school name (optional)')}
                  value={appFormData.previousSchoolName}
                  onChange={(e) => setAppFormData({ ...appFormData, previousSchoolName: e.target.value })}
                  className="w-full min-h-[44px] text-xs md:text-sm px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
            </div>

            {/* 9. Address */}
            <BangladeshAddressFields
              presentAddress={appFormData.presentAddressObj}
              permanentAddress={appFormData.permanentAddressObj}
              sameAsPresent={appFormData.sameAsPresentAddress}
              onChangePresent={(next) => setAppFormData({ ...appFormData, presentAddressObj: next })}
              onChangePermanent={(next) => setAppFormData({ ...appFormData, permanentAddressObj: next })}
              onChangeSameAsPresent={(same) => setAppFormData({ ...appFormData, sameAsPresentAddress: same })}
              pickLang={pickLang}
              language={language}
            />

            {/* 10. Documents */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <h4 className="text-sm font-bold text-slate-800">
                {pickLang('প্রয়োজনীয় কাগজপত্র (Documents)', 'Supporting Documents')}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <DocumentUploadInput
                  id="adm-birth-cert-upload"
                  label={pickLang('জন্ম নিবন্ধন সনদ (ছবি / PDF)', 'Birth Certificate (Image / PDF)')}
                  value={appFormData.birthCertificateImage}
                  fileName={appFormData.birthCertificateFileName}
                  allowPdf
                  maxSizeMB={8}
                  accept="image/png,image/jpeg,image/jpg,image/webp,application/pdf"
                  onChange={(url, fname) =>
                    setAppFormData({
                      ...appFormData,
                      birthCertificateImage: url,
                      birthCertificateFileName: fname || '',
                    })
                  }
                  pickLang={pickLang}
                />
                <DocumentUploadInput
                  id="adm-father-nid-upload"
                  label={pickLang('পিতার এনআইডি ছবি (ঐচ্ছিক)', "Father's NID Image (Optional)")}
                  value={appFormData.fatherNidImage}
                  onChange={(url) => setAppFormData({ ...appFormData, fatherNidImage: url })}
                  pickLang={pickLang}
                />
                <DocumentUploadInput
                  id="adm-mother-nid-upload"
                  label={pickLang('মাতার এনআইডি ছবি (ঐচ্ছিক)', "Mother's NID Image (Optional)")}
                  value={appFormData.motherNidImage}
                  onChange={(url) => setAppFormData({ ...appFormData, motherNidImage: url })}
                  pickLang={pickLang}
                />
              </div>
            </div>

            {/* Submit Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsAppModalOpen(false)}
                className="min-h-[44px] px-5 py-2 border border-slate-300 rounded-xl text-xs md:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-6 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs md:text-sm font-bold shadow transition cursor-pointer"
              >
                {pickLang('আবেদন সংরক্ষণ ও প্রিন্ট ভিউ', 'Save & Open Print View')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* HEADTEACHER APPROVE & ASSIGN ROLL/SECTION/SESSION POPUP MODAL */}
      <AdmissionApproveModal
        application={enrollingApp}
        onClose={() => setEnrollingApp(null)}
        onApproved={(res) =>
          setActionMessage({
            text: localizeServerMessage(res.message, language),
            isError: !res.success,
          })
        }
      />

      {/* DELETE CONFIRMATION MODAL */}
      {studentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-black text-rose-900 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-600" />
              <span>{pickLang('শিক্ষার্থী রেকর্ড অপসারণ নিশ্চিতকরণ', 'Confirm Student Record Deletion')}</span>
            </h3>
            <p className="text-xs text-slate-600 mt-2">
              {pickLang(
                `আপনি কি নিশ্চিতভাবে শিক্ষার্থী ${studentToDelete.nameBangla} (ভর্তি নং #${studentToDelete.admissionNo}, রোল ${formatNumLoc(studentToDelete.rollNo)})-এর রেকর্ড মুছে ফেলতে চান?`,
                `Are you sure you want to permanently remove student ${studentToDelete.nameEnglish || studentToDelete.nameBangla} (Admission #${studentToDelete.admissionNo}, Roll ${formatNumLoc(studentToDelete.rollNo)})?`
              )}
            </p>

            <div className="mt-4">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {pickLang('মুছে ফেলার প্রাতিষ্ঠানিক কারণ', 'Institutional Reason for Deletion')} <span className="text-rose-500">*</span>
              </label>
              <textarea
                required
                rows={2}
                placeholder={pickLang(
                  'যেমন: অভিভাবকের অনুরোধে ভর্তি বাতিল / টিসি গ্রহণ...',
                  'e.g. Admission cancelled at guardian request / Transfer certificate issued...'
                )}
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                onClick={() => setStudentToDelete(null)}
                className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                onClick={handleDeleteStudentConfirm}
                className="px-5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold shadow"
              >
                {pickLang('হ্যাঁ, স্থায়ীভাবে মুছুন', 'Yes, Delete Permanently')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STUDENT PROFILE VIEW MODAL */}
      {viewingProfileStudent && (
        <StudentProfileModal
          student={viewingProfileStudent}
          initialTab={viewingProfileTab}
          onClose={() => {
            setViewingProfileStudent(null);
            setViewingProfileTab('personal');
          }}
          onEditStudent={(s) => {
            setViewingProfileStudent(null);
            setViewingProfileTab('personal');
            handleEditStudent(s);
          }}
        />
      )}

      {/* PRINTABLE ADMISSION APPLICATION VIEW — FULL-PAGE SCROLLABLE */}
      {printingApp && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 max-w-4xl mx-auto print:border-none print:p-0 print:shadow-none">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 print:hidden">
            <span className="text-sm font-bold text-slate-800">
              {pickLang('ভর্তি আবেদন প্রিন্ট ভিউ', 'Printable Admission Application')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] px-4 py-2 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{pickLang('মুদ্রণ করুন', 'Print')}</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintingApp(null)}
                className="min-h-[44px] px-4 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickLang('ফিরে যান', 'Back')}</span>
              </button>
            </div>
          </div>

          <div className="p-4 md:p-6 bg-white border-2 border-emerald-900/40 rounded-xl mt-3 space-y-4 text-slate-900 print:border-none print:p-0">
            <SchoolHeader
              variant="document"
              logoSize={58}
              title={pickLang('ভর্তি আবেদনপত্র', 'Admission Application Form')}
              subtitle={pickLang(
                `${printingApp.session ? `সেশন: ${localizeDigits(printingApp.session, 'bn')} • ` : ''}শ্রেণি: ${getClassNameLocalized(classes.find((c) => c.id === printingApp.classId) || printingApp.classId, language)}${printingApp.section ? ` • শাখা: ${printingApp.section}` : ''}${printingApp.rollNo ? ` • রোল: ${localizeDigits(printingApp.rollNo, 'bn')}` : ''}`,
                `${printingApp.session ? `Session: ${printingApp.session} • ` : ''}Class: ${getClassNameLocalized(classes.find((c) => c.id === printingApp.classId) || printingApp.classId, language)}${printingApp.section ? ` • Section: ${printingApp.section}` : ''}${printingApp.rollNo ? ` • Roll: ${printingApp.rollNo}` : ''}`
              )}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-500">{pickLang('আবেদন নম্বর:', 'Application No.:')} </span>
                <span className="font-mono font-bold text-emerald-950 text-sm">#{printingApp.applicationId}</span>
              </div>
              <div>
                <span className="text-slate-500">{pickLang('ভর্তির শ্রেণি:', 'Applied Class:')} </span>
                <span className="font-bold text-slate-900">
                  {getClassNameLocalized(classes.find((c) => c.id === printingApp.classId) || printingApp.classId, language)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">{pickLang('আবেদনের তারিখ:', 'Submitted Date:')} </span>
                <span className="font-mono font-bold text-slate-900">{formatDateLoc(printingApp.submittedAt)}</span>
              </div>
            </div>

            <table className="w-full text-xs border border-slate-300">
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="w-1/3 bg-slate-50 p-2 font-bold text-slate-700">
                    {pickLang('শিক্ষার্থীর নাম — বাংলা:', 'Student Name — Bangla:')}
                  </td>
                  <td className="w-2/3 p-2 font-black text-slate-900">{printingApp.studentName}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 p-2 font-bold text-slate-700">
                    {pickLang('শিক্ষার্থীর নাম — ইংরেজি:', 'Student Name — English:')}
                  </td>
                  <td className="p-2 font-mono font-bold text-slate-900">
                    {printingApp.studentNameEnglish || printingApp.studentName}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 p-2 font-bold text-slate-700">
                    {pickLang('পিতার নাম (বাংলা / ইংরেজি):', "Father's Name (Bangla / English):")}
                  </td>
                  <td className="p-2 font-bold text-slate-900">
                    {printingApp.fatherNameBangla || printingApp.fatherName}
                    {printingApp.fatherNameEnglish ? ` / ${printingApp.fatherNameEnglish}` : ''}
                    {printingApp.fatherNid ? ` • NID: ${localizeDigits(printingApp.fatherNid, language)}` : ''}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 p-2 font-bold text-slate-700">
                    {pickLang('মাতার নাম (বাংলা / ইংরেজি):', "Mother's Name (Bangla / English):")}
                  </td>
                  <td className="p-2 font-bold text-slate-900">
                    {printingApp.motherNameBangla || printingApp.motherName}
                    {printingApp.motherNameEnglish ? ` / ${printingApp.motherNameEnglish}` : ''}
                    {printingApp.motherNid ? ` • NID: ${localizeDigits(printingApp.motherNid, language)}` : ''}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 p-2 font-bold text-slate-700">
                    {pickLang('অভিভাবকের নাম:', "Guardian's Name:")}
                  </td>
                  <td className="p-2 font-bold text-slate-900">
                    {printingApp.guardianName || printingApp.fatherNameBangla || printingApp.fatherName || '—'}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 p-2 font-bold text-slate-700">
                    {pickLang('জন্ম তারিখ ও লিঙ্গ:', 'Date of Birth & Gender:')}
                  </td>
                  <td className="p-2 font-bold text-slate-900">
                    {formatDateLoc(printingApp.dob)} (
                    {printingApp.gender === 'male'
                      ? pickLang('ছাত্র', 'Male')
                      : printingApp.gender === 'female'
                      ? pickLang('ছাত্রী', 'Female')
                      : pickLang('অন্যান্য', 'Other')}
                    )
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 p-2 font-bold text-slate-700">
                    {pickLang('ধর্ম ও জাতীয়তা:', 'Religion & Nationality:')}
                  </td>
                  <td className="p-2 font-bold text-slate-900">
                    {pickLang('ধর্ম:', 'Religion:')} {getReligionLabel(printingApp.religion)} •{' '}
                    {pickLang('জাতীয়তা:', 'Nationality:')} {getNationalityLabel(printingApp.nationality)}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 p-2 font-bold text-slate-700">
                    {pickLang('মোবাইল নম্বর:', 'Mobile Number:')}
                  </td>
                  <td className="p-2 font-mono font-bold text-slate-900">
                    {localizeDigits(printingApp.mobile, language)}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 p-2 font-bold text-slate-700">
                    {pickLang('বর্তমান ও স্থায়ী ঠিকানা:', 'Present & Permanent Address:')}
                  </td>
                  <td className="p-2 text-slate-800">
                    {pickLang('বর্তমান:', 'Present:')}{' '}
                    {formatBangladeshAddress(printingApp.presentAddressObj, printingApp.presentAddress) || '—'} |{' '}
                    {pickLang('স্থায়ী:', 'Permanent:')}{' '}
                    {formatBangladeshAddress(printingApp.permanentAddressObj, printingApp.permanentAddress) || '—'}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 p-2 font-bold text-slate-700">
                    {pickLang('বিশেষ চাহিদাসম্পন্ন:', 'Special Needs / Disabled:')}
                  </td>
                  <td className="p-2 font-bold text-slate-900">
                    {printingApp.isDisabled
                      ? pickLang('হ্যাঁ — বিশেষ সুবিধা প্রযোজ্য', 'Yes — Special Support Applicable')
                      : pickLang('না', 'No')}
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-50 p-2 font-bold text-slate-700">
                    {pickLang('পূর্বে অন্য বিদ্যালয়ে অধ্যয়ন:', 'Previously Studied Elsewhere:')}
                  </td>
                  <td className="p-2 font-bold text-slate-900">
                    {printingApp.previouslyStudiedElsewhere
                      ? pickLang(
                          `হ্যাঁ, প্রতিষ্ঠান: ${printingApp.previousSchoolName}`,
                          `Yes, Institution: ${printingApp.previousSchoolName}`
                        )
                      : pickLang('না', 'No')}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Fee Breakdown */}
            <div>
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide mb-1.5">
                {pickLang('ভর্তি ফি বিবরণ', 'Admission Fees Structure')}
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                <div className="bg-slate-50 p-2 rounded border border-slate-200">
                  <span className="text-slate-500 block text-[11px]">{pickLang('মাসিক বেতন', 'Monthly Tuition')}</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {formatMoneyLoc(printingApp.tuitionFee, true)}
                  </span>
                </div>
                <div className="bg-slate-50 p-2 rounded border border-slate-200">
                  <span className="text-slate-500 block text-[11px]">{pickLang('পরীক্ষা ফি', 'Exam Fee')}</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {formatMoneyLoc(printingApp.examinationFee, true)}
                  </span>
                </div>
                <div className="bg-slate-50 p-2 rounded border border-slate-200">
                  <span className="text-slate-500 block text-[11px]">{pickLang('অন্যান্য ফি', 'Other Fees')}</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {formatMoneyLoc(printingApp.otherFees, true)}
                  </span>
                </div>
                <div className="bg-emerald-100 p-2 rounded border border-emerald-300">
                  <span className="text-emerald-950 font-bold block text-[11px]">
                    {pickLang('সর্বমোট প্রদেয় ফি', 'Total Payable Fees')}
                  </span>
                  <span className="font-mono font-black text-emerald-900 tabular-nums">
                    {formatMoneyLoc(printingApp.totalAdmissionFees, true)}
                  </span>
                </div>
              </div>
            </div>

            {/* Signatures */}
            <div className="pt-8 flex items-end justify-between text-xs">
              <div className="text-center pt-10">
                <div className="border-t border-slate-700 w-44 pt-1 font-semibold text-slate-800">
                  {pickLang('অভিভাবকের স্বাক্ষর', "Guardian's Signature")}
                </div>
                <div className="text-[10px] text-slate-500">
                  {pickLang('তারিখ:', 'Date:')} {formatDateLoc(printingApp.admissionDate)}
                </div>
              </div>

              <HeadteacherSignatureBlock
                signatureUrl={schoolInfo.headteacherSignatureUrl}
                headteacherName={pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish)}
                designation={pickLang('প্রধান শিক্ষক', 'Headteacher')}
                align="center"
              />
            </div>
          </div>
        </div>
      )}

      {/* EDIT STUDENT — FULL-PAGE SCROLLABLE VIEW */}
      {isStudentModalOpen && editingStudent && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-base md:text-lg font-black text-slate-900">
                {pickLang('শিক্ষার্থীর তথ্য সংশোধন', 'Edit Student Information')}
              </h2>
              <p className="text-xs text-slate-500">
                {pickLang(editingStudent.nameBangla, editingStudent.nameEnglish)} • #{editingStudent.admissionNo}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsStudentModalOpen(false);
                setEditingStudent(null);
                setEditStudentError(null);
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{pickLang('তালিকায় ফিরে যান', 'Back to List')}</span>
            </button>
          </div>

          {editStudentError && (
            <div
              data-testid="edit-student-error-banner"
              className="p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl text-xs font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{editStudentError}</span>
            </div>
          )}

          <form onSubmit={handleSaveStudentEdit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('শিক্ষার্থীর নাম — বাংলা:', 'Student Name — Bangla:')}
                </label>
                <input
                  type="text"
                  required
                  value={studentFormData.nameBangla}
                  onChange={(e) => setStudentFormData({ ...studentFormData, nameBangla: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('শিক্ষার্থীর নাম — ইংরেজি:', 'Student Name — English:')}
                </label>
                <input
                  type="text"
                  value={studentFormData.nameEnglish}
                  onChange={(e) => setStudentFormData({ ...studentFormData, nameEnglish: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{pickLang('শ্রেণি:', 'Class:')}</label>
                <select
                  value={studentFormData.classId}
                  onChange={(e) => setStudentFormData({ ...studentFormData, classId: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getClassNameLocalized(c, language)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{pickLang('শাখা:', 'Section:')}</label>
                <select
                  value={studentFormData.section}
                  onChange={(e) => setStudentFormData({ ...studentFormData, section: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  {sections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {getSectionNameLocalized(sec.id, language)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{pickLang('রোল:', 'Roll:')}</label>
                <input
                  type="number"
                  value={studentFormData.rollNo}
                  onChange={(e) => setStudentFormData({ ...studentFormData, rollNo: Number(e.target.value) })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                />
              </div>
            </div>

            {/* Bilingual Parents & NIDs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('পিতার নাম (বাংলায়):', 'পিতার নাম (বাংলায়):')}
                </label>
                <input
                  type="text"
                  value={studentFormData.fatherNameBangla}
                  onChange={(e) => setStudentFormData({ ...studentFormData, fatherNameBangla: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang("Father's Name (English):", "Father's Name (English):")}
                </label>
                <input
                  type="text"
                  value={studentFormData.fatherNameEnglish}
                  onChange={(e) => setStudentFormData({ ...studentFormData, fatherNameEnglish: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('মাতার নাম (বাংলায়):', 'মাতার নাম (বাংলায়):')}
                </label>
                <input
                  type="text"
                  value={studentFormData.motherNameBangla}
                  onChange={(e) => setStudentFormData({ ...studentFormData, motherNameBangla: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang("Mother's Name (English):", "Mother's Name (English):")}
                </label>
                <input
                  type="text"
                  value={studentFormData.motherNameEnglish}
                  onChange={(e) => setStudentFormData({ ...studentFormData, motherNameEnglish: e.target.value })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('পিতার এনআইডি:', "Father's NID:")}
                </label>
                <input
                  type="text"
                  maxLength={17}
                  value={studentFormData.fatherNid}
                  onChange={(e) => setStudentFormData({ ...studentFormData, fatherNid: e.target.value.replace(/[^0-9]/g, '') })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('মাতার এনআইডি:', "Mother's NID:")}
                </label>
                <input
                  type="text"
                  maxLength={17}
                  value={studentFormData.motherNid}
                  onChange={(e) => setStudentFormData({ ...studentFormData, motherNid: e.target.value.replace(/[^0-9]/g, '') })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
                />
              </div>
              <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-3">
                <DocumentUploadInput
                  id="edit-stu-father-nid"
                  label={pickLang('পিতার এনআইডি ছবি', "Father's NID Image")}
                  value={studentFormData.fatherNidImage}
                  onChange={(url) => setStudentFormData({ ...studentFormData, fatherNidImage: url })}
                  pickLang={pickLang}
                />
                <DocumentUploadInput
                  id="edit-stu-mother-nid"
                  label={pickLang('মাতার এনআইডি ছবি', "Mother's NID Image")}
                  value={studentFormData.motherNidImage}
                  onChange={(url) => setStudentFormData({ ...studentFormData, motherNidImage: url })}
                  pickLang={pickLang}
                />
                <DocumentUploadInput
                  id="edit-stu-birth-cert"
                  label={pickLang('জন্ম নিবন্ধন সনদ', 'Birth Certificate')}
                  value={studentFormData.birthCertificateImage}
                  fileName={studentFormData.birthCertificateFileName}
                  allowPdf
                  maxSizeMB={8}
                  accept="image/png,image/jpeg,image/jpg,image/webp,application/pdf"
                  onChange={(url, fname) =>
                    setStudentFormData({
                      ...studentFormData,
                      birthCertificateImage: url,
                      birthCertificateFileName: fname || '',
                    })
                  }
                  pickLang={pickLang}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{pickLang('মোবাইল:', 'Mobile:')}</label>
                <BangladeshPhoneInput
                  id="edit-stu-mobile"
                  name="mobile"
                  value={studentFormData.mobile}
                  onChange={(val) => setStudentFormData({ ...studentFormData, mobile: val })}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('জন্ম নিবন্ধন নম্বর:', 'Birth Reg No.:')}
                </label>
                <input
                  type="text"
                  maxLength={17}
                  value={studentFormData.birthRegNo}
                  onChange={(e) => setStudentFormData({ ...studentFormData, birthRegNo: e.target.value.replace(/[^0-9]/g, '') })}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {pickLang('মাসিক বেতন (টাকা):', 'Monthly Tuition Fee (BDT):')}
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder={pickLang('মাসিক বেতনের পরিমাণ লিখুন...', 'Enter monthly tuition amount...')}
                  value={studentFormData.tuitionFee}
                  onChange={(e) =>
                    setStudentFormData({
                      ...studentFormData,
                      tuitionFee: e.target.value === '' ? '' : Number(e.target.value),
                    })
                  }
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                />
              </div>
            </div>

            <BangladeshAddressFields
              presentAddress={studentFormData.presentAddressObj}
              permanentAddress={studentFormData.permanentAddressObj}
              sameAsPresent={studentFormData.sameAsPresentAddress}
              onChangePresent={(next) => setStudentFormData({ ...studentFormData, presentAddressObj: next })}
              onChangePermanent={(next) => setStudentFormData({ ...studentFormData, permanentAddressObj: next })}
              onChangeSameAsPresent={(same) => setStudentFormData({ ...studentFormData, sameAsPresentAddress: same })}
              pickLang={pickLang}
              language={language}
            />

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setIsStudentModalOpen(false);
                  setEditingStudent(null);
                }}
                className="min-h-[44px] px-5 py-2 border border-slate-300 rounded-xl font-semibold text-slate-700 cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-6 py-2 bg-emerald-800 hover:bg-emerald-700 text-white font-bold rounded-xl shadow cursor-pointer"
              >
                {pickLang('আপডেট সংরক্ষণ করুন', 'Save Changes')}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmRejectModal
        isOpen={Boolean(pendingConfirmReject)}
        itemLabel={pendingConfirmReject?.label}
        isSubmitting={isConfirmingReject}
        onCancel={() => {
          if (!isConfirmingReject) setPendingConfirmReject(null);
        }}
        onConfirm={async () => {
          if (!pendingConfirmReject) return;
          setIsConfirmingReject(true);
          if (pendingConfirmReject.kind === 'admission') {
            const res = await reviewAdmissionApplicationControl(pendingConfirmReject.id, {
              status: 'rejected',
            });
            setActionMessage({
              text: localizeServerMessage(res.message, language),
              isError: !res.success,
            });
          } else {
            const res = await reviewGuardianLinkRequest(pendingConfirmReject.id, 'reject');
            setActionMessage({
              text: localizeServerMessage(res.message, language),
              isError: !res.success,
            });
          }
          setIsConfirmingReject(false);
          setPendingConfirmReject(null);
        }}
      />
    </div>
  );
};
