import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { Student, AdmissionApplication } from '../types';
import { OfficialLogo } from '../components/OfficialLogo';
import { SchoolHeader } from '../components/SchoolHeader';
import { StudentProfileModal } from '../components/students/StudentProfileModal';
import {
  UserPlus,
  Search,
  Filter,
  Printer,
  Edit2,
  Trash2,
  Eye,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
  Clock,
  Award,
  Receipt,
  Download,
  School,
  X,
  Phone,
  MapPin,
  Calendar,
  Check,
  ShieldAlert,
  Sparkles,
  RefreshCw,
  Users,
} from 'lucide-react';

export const AdmissionScreen: React.FC = () => {
  const {
    students,
    classes,
    sections,
    admissionApplications,
    feeReceipts,
    studentAttendance,
    results,
    currentRole,
    addStudent,
    updateStudent,
    deleteStudent,
    saveAdmissionApplication,
    approveAdmissionApplication,
    schoolInfo,
    language,
    t,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<'students' | 'applications'>('students');

  // Student directory filters & state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewingProfileStudent, setViewingProfileStudent] = useState<Student | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [actionMessage, setActionMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  // Application state
  const [isAppModalOpen, setIsAppModalOpen] = useState(false);
  const [appSearchQuery, setAppSearchQuery] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [printingApp, setPrintingApp] = useState<AdmissionApplication | null>(null);
  const [enrollingApp, setEnrollingApp] = useState<AdmissionApplication | null>(null);
  const [enrollClassId, setEnrollClassId] = useState('class_6');
  const [enrollSection, setEnrollSection] = useState('A');
  const [enrollRollNo, setEnrollRollNo] = useState(1);

  // Gemini AI OCR Extraction State
  const [ocrModalOpen, setOcrModalOpen] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrDocType, setOcrDocType] = useState<'birth_certificate' | 'father_nid' | 'mother_nid'>('birth_certificate');
  const [ocrReviewData, setOcrReviewData] = useState<{
    studentNameBangla?: string;
    studentNameEnglish?: string;
    birthRegNo?: string;
    dob?: string;
    fatherNameBangla?: string;
    fatherNameEnglish?: string;
    motherNameBangla?: string;
    motherNameEnglish?: string;
    nidNumber?: string;
    documentLegible?: boolean;
  }>({});
  const [ocrError, setOcrError] = useState<string | null>(null);

  const handleOcrUpload = async (e: React.ChangeEvent<HTMLInputElement>, docType: 'birth_certificate' | 'father_nid' | 'mother_nid') => {
    const file = e.target.files?.[0];
    if (!file) return;

    setOcrLoading(true);
    setOcrError(null);
    setOcrDocType(docType);

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      try {
        const res = await fetch('/api/ocr/extract-names', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, documentType: docType }),
        });
        const data = await res.json();
        if (!data.success && !data.ocrAvailable) {
          setOcrError(data.message || 'Gemini API OCR কী কনফিগার করা নেই। অনুগ্রহ করে ফর্মটি নিজে যাচাই করে পূরণ করুন।');
          setOcrModalOpen(true);
          return;
        }
        if (data.data) {
          setOcrReviewData(data.data);
          setOcrModalOpen(true);
        }
      } catch (err: any) {
        setOcrError('স্ক্যান প্রক্রিয়া সম্পন্ন করা যায়নি: ' + err.message);
        setOcrModalOpen(true);
      } finally {
        setOcrLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyOcrDraft = () => {
    setAppFormData((prev) => ({
      ...prev,
      studentName: ocrReviewData.studentNameBangla || prev.studentName,
      studentNameEnglish: ocrReviewData.studentNameEnglish || prev.studentNameEnglish,
      fatherName: ocrReviewData.fatherNameBangla || prev.fatherName,
      motherName: ocrReviewData.motherNameBangla || prev.motherName,
      dob: ocrReviewData.dob || prev.dob,
    }));
    setOcrModalOpen(false);
  };

  // New Admission Application Form State
  const [appFormData, setAppFormData] = useState({
    studentName: '',
    studentNameEnglish: '',
    fatherName: '',
    motherName: '',
    dob: '2016-01-01',
    presentAddress: 'কাউন্সিল বাজার, রানীশংকৈল, ঠাকুরগাঁও',
    permanentAddress: 'কাউন্সিল বাজার, রানীশংকৈল, ঠাকুরগাঁও',
    religion: 'Islam' as 'Islam' | 'Hinduism' | 'Christianity' | 'Buddhism' | 'Other',
    nationality: 'Bangladeshi',
    mobile: '017',
    gender: 'male' as 'male' | 'female' | 'other',
    bloodGroup: 'B+',
    isDisabled: false,
    previouslyStudiedElsewhere: false,
    previousSchoolName: '',
    tuitionFee: '' as any,
    examinationFee: 300,
    otherFees: 400,
    admissionDate: new Date().toISOString().split('T')[0],
    classId: 'class_6',
    section: 'A',
    remarks: '',
    receivedDocuments: {
      birthCertificate: true,
      guardianNid: true,
      previousTcOrReport: false,
      passportPhotos: true,
    },
  });

  // Student Direct Edit Form State
  const [studentFormData, setStudentFormData] = useState({
    admissionNo: '',
    rollNo: 1,
    nameBangla: '',
    nameEnglish: '',
    classId: 'class_6',
    section: 'A',
    session: '2026',
    gender: 'male' as 'male' | 'female' | 'other',
    dob: '2013-01-01',
    bloodGroup: 'A+',
    admissionDate: new Date().toISOString().split('T')[0],
    fatherName: '',
    motherName: '',
    guardianName: '',
    guardianRelation: 'Father (পিতা)',
    mobile: '017',
    presentAddress: 'কাউন্সিল বাজার, রানীশংকৈল, ঠাকুরগাঁও',
    permanentAddress: 'কাউন্সিল বাজার, রানীশংকৈল, ঠাকুরগাঁও',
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
      fatherName: '',
      motherName: '',
      dob: '2016-01-01',
      presentAddress: 'কাউন্সিল বাজার, রানীশংকৈল, ঠাকুরগাঁও',
      permanentAddress: 'কাউন্সিল বাজার, রানীশংকৈল, ঠাকুরগাঁও',
      religion: 'Islam',
      nationality: 'Bangladeshi',
      mobile: '017',
      gender: 'male',
      bloodGroup: 'B+',
      isDisabled: false,
      previouslyStudiedElsewhere: false,
      previousSchoolName: '',
      tuitionFee: '' as any,
      examinationFee: 300,
      otherFees: 400,
      admissionDate: new Date().toISOString().split('T')[0],
      classId: 'class_6',
      section: 'A',
      remarks: '',
      receivedDocuments: {
        birthCertificate: true,
        guardianNid: true,
        previousTcOrReport: false,
        passportPhotos: true,
      },
    });
    setIsAppModalOpen(true);
  };

  const handleSaveApplication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appFormData.studentName.trim() || !appFormData.fatherName.trim() || !appFormData.mobile.trim()) {
      setActionMessage({ text: 'অনুগ্রহ করে সকল আবশ্যকীয় তথ্য সঠিকভাবে পূরণ করুন।', isError: true });
      return;
    }
    if (appFormData.previouslyStudiedElsewhere && !appFormData.previousSchoolName.trim()) {
      setActionMessage({ text: 'পূর্ববর্তী বিদ্যালয়ের নাম লেখা আবশ্যক!', isError: true });
      return;
    }

    if (
      appFormData.tuitionFee === '' ||
      appFormData.tuitionFee === undefined ||
      isNaN(Number(appFormData.tuitionFee)) ||
      Number(appFormData.tuitionFee) < 0
    ) {
      setActionMessage({
        text: 'ত্রুটি: মাসিক বেতন (Monthly Tuition Fee) প্রদান করা আবশ্যক! অনুগ্রহ করে একটি সঠিক অশূন্য বা শূন্য/ধনাত্মক সংখ্যা লিখুন।',
        isError: true,
      });
      return;
    }

    const totalFees = Number(appFormData.tuitionFee) + Number(appFormData.examinationFee) + Number(appFormData.otherFees);

    const saved = saveAdmissionApplication({
      studentName: appFormData.studentName,
      studentNameEnglish: appFormData.studentNameEnglish || appFormData.studentName,
      fatherName: appFormData.fatherName,
      motherName: appFormData.motherName,
      dob: appFormData.dob,
      presentAddress: appFormData.presentAddress,
      permanentAddress: appFormData.permanentAddress,
      religion: appFormData.religion,
      nationality: appFormData.nationality,
      mobile: appFormData.mobile,
      gender: appFormData.gender,
      bloodGroup: appFormData.bloodGroup,
      isDisabled: appFormData.isDisabled,
      previouslyStudiedElsewhere: appFormData.previouslyStudiedElsewhere,
      previousSchoolName: appFormData.previouslyStudiedElsewhere ? appFormData.previousSchoolName : undefined,
      tuitionFee: Number(appFormData.tuitionFee),
      examinationFee: Number(appFormData.examinationFee),
      otherFees: Number(appFormData.otherFees),
      totalAdmissionFees: totalFees,
      admissionDate: appFormData.admissionDate,
      classId: appFormData.classId,
      section: appFormData.section,
      status: 'pending',
      receivedDocuments: appFormData.receivedDocuments,
      remarks: appFormData.remarks,
    });

    setIsAppModalOpen(false);
    setActionMessage({
      text: `ভর্তি আবেদন সফলভাবে সম্পন্ন হয়েছে! আবেদন আইডি: #${saved.applicationId}`,
      isError: false,
    });
    setPrintingApp(saved);
  };

  const handleOpenEnrollDialog = (app: AdmissionApplication) => {
    setEnrollingApp(app);
    setEnrollClassId(app.classId || 'class_6');
    setEnrollSection(app.section || 'A');
    const existingCount = students.filter(
      (s) => s.classId === (app.classId || 'class_6') && s.section === (app.section || 'A')
    ).length;
    setEnrollRollNo(existingCount + 1);
  };

  const handleConfirmEnroll = () => {
    if (!enrollingApp) return;
    const res = approveAdmissionApplication(enrollingApp.id, enrollClassId, enrollSection, enrollRollNo);
    if (res.success) {
      setActionMessage({ text: res.message, isError: false });
      setEnrollingApp(null);
    } else {
      setActionMessage({ text: res.message, isError: true });
    }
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
      motherName: s.motherName,
      guardianName: s.guardianName,
      guardianRelation: s.guardianRelation,
      mobile: s.mobile,
      presentAddress: s.presentAddress,
      permanentAddress: s.permanentAddress,
      religion: s.religion || 'Islam',
      nationality: s.nationality || 'Bangladeshi',
      isDisabled: Boolean(s.isDisabled),
      previouslyStudiedElsewhere: Boolean(s.previouslyStudiedElsewhere),
      previousSchoolName: s.previousSchoolName || '',
      tuitionFee: s.tuitionFee !== undefined && s.tuitionFee !== null ? s.tuitionFee : ('' as any),
    });
    setIsStudentModalOpen(true);
  };

  const handleSaveStudentEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    updateStudent(editingStudent.id, {
      ...studentFormData,
      rollNo: Number(studentFormData.rollNo),
      tuitionFee:
        studentFormData.tuitionFee !== '' && !isNaN(Number(studentFormData.tuitionFee))
          ? Number(studentFormData.tuitionFee)
          : undefined,
    });
    setIsStudentModalOpen(false);
    setEditingStudent(null);
    setActionMessage({ text: 'শিক্ষার্থীর তথ্য ও মাসিক বেতন সফলভাবে আপডেট করা হয়েছে।', isError: false });
  };

  const handleDeleteStudentConfirm = () => {
    if (!studentToDelete) return;
    if (!deleteReason.trim()) {
      setActionMessage({ text: 'মুছে ফেলার কারণ উল্লেখ করা আবশ্যক!', isError: true });
      return;
    }
    const res = deleteStudent(studentToDelete.id, deleteReason);
    setActionMessage({ text: res.message, isError: !res.success });
    setStudentToDelete(null);
    setDeleteReason('');
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white rounded-2xl p-5 md:p-6 shadow-md">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <OfficialLogo size={48} className="ring-2 ring-amber-400/40 rounded-xl bg-white p-1" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider bg-amber-400 text-emerald-950 px-2 py-0.5 rounded-full">
                  Official Module
                </span>
                <span className="text-xs text-emerald-200">Council Collegiate School and College</span>
              </div>
              <h1 className="text-xl md:text-2xl font-black text-white mt-1">
                {language === 'bn' ? 'অনলাইন ভর্তি ও শিক্ষার্থী ব্যবস্থাপনা' : 'Online Admissions & Student Management'}
              </h1>
              <p className="text-xs md:text-sm text-emerald-100/90 mt-0.5">
                ১২টি নির্ধারিত শ্রেণি (Play হতে Class 10) • আবেদন ফর্ম • ডকুমেন্ট চেকলিস্ট • শিক্ষার্থী প্রোফাইল
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleOpenNewApplication}
              className="flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold px-4 py-2.5 rounded-xl shadow transition-all duration-150 text-xs md:text-sm"
            >
              <UserPlus className="w-4 h-4" />
              <span>{language === 'bn' ? 'নতুন ভর্তি আবেদন' : 'New Admission Form'}</span>
            </button>
          </div>
        </div>

        {/* Tab switchers */}
        <div className="flex items-center gap-2 mt-5 border-t border-emerald-700/50 pt-4">
          <button
            onClick={() => setActiveTab('students')}
            className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'students'
                ? 'bg-white text-emerald-950 shadow-sm'
                : 'text-emerald-100 hover:bg-emerald-800/60'
            }`}
          >
            <School className="w-4 h-4" />
            <span>{language === 'bn' ? 'ভর্তিকৃত শিক্ষার্থী তালিকা (Directory)' : 'Enrolled Students'}</span>
            <span className="ml-1 text-[11px] bg-emerald-100 text-emerald-900 px-2 py-0.2 rounded-full font-bold">
              {students.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('applications')}
            className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'applications'
                ? 'bg-white text-emerald-950 shadow-sm'
                : 'text-emerald-100 hover:bg-emerald-800/60'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>{language === 'bn' ? 'অনলাইন ভর্তি আবেদন (Applications)' : 'Admission Applications'}</span>
            <span className="ml-1 text-[11px] bg-amber-400 text-emerald-950 px-2 py-0.2 rounded-full font-bold">
              {admissionApplications.length}
            </span>
          </button>
        </div>
      </div>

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
      {activeTab === 'students' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={language === 'bn' ? 'নাম, রোল বা মোবাইল দিয়ে খুঁজুন...' : 'Search by name, roll, mobile...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs md:text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
              <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span>{language === 'bn' ? 'শ্রেণি:' : 'Class:'}</span>
              </div>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="text-xs md:text-sm rounded-lg border border-slate-200 px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">{language === 'bn' ? 'সকল শ্রেণি (All Classes)' : 'All 12 Classes'}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {language === 'bn' ? c.nameBangla : c.nameEnglish}
                  </option>
                ))}
              </select>

              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="text-xs md:text-sm rounded-lg border border-slate-200 px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">{language === 'bn' ? 'সকল শাখা' : 'All Sections'}</option>
                {sections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name}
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
                    <th className="py-3 px-3.5">রোল</th>
                    <th className="py-3 px-3.5">শিক্ষার্থীর নাম</th>
                    <th className="py-3 px-3.5">শ্রেণি ও শাখা</th>
                    <th className="py-3 px-3.5">ভর্তি নং</th>
                    <th className="py-3 px-3.5">পিতা/মাতা</th>
                    <th className="py-3 px-3.5">মোবাইল</th>
                    <th className="py-3 px-3.5 text-center">কার্যক্রম (Actions)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500 font-medium">
                        কোনো শিক্ষার্থী পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                      const classObj = classes.find((c) => c.id === s.classId);
                      return (
                        <tr key={s.id} className="hover:bg-emerald-50/40 transition-colors">
                          <td className="py-3 px-3.5 font-mono font-bold text-emerald-900">
                            #{String(s.rollNo).padStart(2, '0')}
                          </td>
                          <td className="py-3 px-3.5">
                            <div className="font-bold text-slate-900">{s.nameBangla}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{s.nameEnglish}</div>
                            {s.isDisabled && (
                              <span className="inline-block text-[10px] bg-purple-100 text-purple-800 font-bold px-1.5 py-0.5 rounded mt-0.5">
                                বিশেষ চাহিদা সম্পন্ন
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3.5">
                            <span className="inline-block bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded text-xs">
                              {classObj ? (language === 'bn' ? classObj.nameBangla : classObj.nameEnglish) : s.classId}
                            </span>
                            <span className="text-xs text-slate-600 ml-1 font-semibold">({s.section})</span>
                          </td>
                          <td className="py-3 px-3.5 font-mono text-slate-700 font-semibold">{s.admissionNo}</td>
                          <td className="py-3 px-3.5 text-xs text-slate-700">
                            <div>{s.fatherName}</div>
                            <div className="text-slate-400 text-[11px]">{s.motherName}</div>
                          </td>
                          <td className="py-3 px-3.5 font-mono text-slate-700">{s.mobile}</td>
                          <td className="py-3 px-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* View Profile */}
                              <button
                                onClick={() => setViewingProfileStudent(s)}
                                title="সম্পূর্ণ প্রোফাইল দেখুন (Profile)"
                                className="p-1.5 bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-900 rounded-lg transition"
                              >
                                <Eye className="w-4 h-4" />
                              </button>

                              {/* Edit */}
                              <button
                                onClick={() => handleEditStudent(s)}
                                title="তথ্য সংশোধন (Edit)"
                                className="p-1.5 bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 rounded-lg transition"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>

                              {/* Authorized Delete (Headteacher only) */}
                              {currentRole === 'headteacher' && (
                                <button
                                  onClick={() => setStudentToDelete(s)}
                                  title="শিক্ষার্থী রেকর্ড অপসারণ (Delete)"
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
      {activeTab === 'applications' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="আবেদন আইডি, শিক্ষার্থীর নাম বা মোবাইল..."
                value={appSearchQuery}
                onChange={(e) => setAppSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs md:text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600 font-semibold">স্ট্যাটাস:</span>
              <select
                value={appStatusFilter}
                onChange={(e: any) => setAppStatusFilter(e.target.value)}
                className="text-xs md:text-sm rounded-lg border border-slate-200 px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">সকল আবেদন (All)</option>
                <option value="pending">অপেক্ষমান (Pending)</option>
                <option value="approved">অনুমোদিত (Approved)</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs md:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                  <tr>
                    <th className="py-3 px-3.5">আবেদন আইডি</th>
                    <th className="py-3 px-3.5">শিক্ষার্থীর নাম</th>
                    <th className="py-3 px-3.5">আবেদিত শ্রেণি</th>
                    <th className="py-3 px-3.5">পিতা ও মোবাইল</th>
                    <th className="py-3 px-3.5">ধার্যকৃত ফি</th>
                    <th className="py-3 px-3.5">স্ট্যাটাস</th>
                    <th className="py-3 px-3.5 text-center">কার্যক্রম</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredApplications.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500 font-medium">
                        কোনো ভর্তি আবেদন পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    filteredApplications.map((app) => {
                      const classObj = classes.find((c) => c.id === app.classId);
                      return (
                        <tr key={app.id} className="hover:bg-emerald-50/40 transition-colors">
                          <td className="py-3 px-3.5 font-mono font-bold text-emerald-950">
                            #{app.applicationId}
                          </td>
                          <td className="py-3 px-3.5">
                            <div className="font-bold text-slate-900">{app.studentName}</div>
                            {app.studentNameEnglish && (
                              <div className="text-[11px] text-slate-500 font-mono">{app.studentNameEnglish}</div>
                            )}
                            {app.previouslyStudiedElsewhere && (
                              <div className="text-[10px] text-amber-800 font-medium mt-0.5">
                                পূর্ববর্তী: {app.previousSchoolName}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3.5">
                            <span className="inline-block bg-slate-100 text-slate-800 font-bold px-2 py-0.5 rounded text-xs">
                              {classObj ? classObj.nameBangla : app.classId}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-xs text-slate-700">
                            <div>{app.fatherName}</div>
                            <div className="font-mono text-slate-500">{app.mobile}</div>
                          </td>
                          <td className="py-3 px-3.5 font-mono font-bold text-emerald-800">
                            ৳ {app.totalAdmissionFees.toLocaleString()}
                          </td>
                          <td className="py-3 px-3.5">
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full ${
                                app.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {app.status === 'approved' ? (
                                <>
                                  <Check className="w-3 h-3" /> অনুমোদিত (Enrolled)
                                </>
                              ) : (
                                <>
                                  <Clock className="w-3 h-3" /> অপেক্ষমান (Pending)
                                </>
                              )}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Print Application & Checklist */}
                              <button
                                onClick={() => setPrintingApp(app)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center gap-1"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>প্রিন্ট / ডাউনলোড</span>
                              </button>

                              {/* Approve & Enroll directly */}
                              {app.status !== 'approved' && (
                                <button
                                  onClick={() => handleOpenEnrollDialog(app)}
                                  className="px-2.5 py-1 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shadow-sm"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>অনুমোদন ও ভর্তি</span>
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

      {/* NEW ONLINE ADMISSION APPLICATION MODAL */}
      {isAppModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl my-8 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <OfficialLogo size={36} />
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {language === 'bn' ? 'অনলাইন শিক্ষার্থী ভর্তি আবেদনপত্র' : 'Online Student Admission Application'}
                  </h3>
                  <p className="text-xs text-slate-500">Council Collegiate School and College, Ranisankail</p>
                </div>
              </div>
              <button
                onClick={() => setIsAppModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Smart AI OCR Scan Toolbar */}
            <div className="bg-gradient-to-r from-emerald-50 to-indigo-50 border border-emerald-200 p-3.5 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  স্মার্ট এআই নথি স্ক্যান (Gemini OCR) — নাম ও তথ্য স্বয়ংক্রিয় পূরণ
                </span>
                {ocrLoading && (
                  <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5 animate-pulse">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ডকুমেন্ট স্ক্যান হচ্ছে...
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-600">
                শিক্ষার্থীর জন্ম নিবন্ধন সনদপত্র অথবা পিতা-মাতার এনআইডি স্ক্যান করে নাম ও জন্মতারিখ নির্ভুলভাবে ফর্মে নিয়ে আসুন:
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <label className="cursor-pointer inline-flex items-center gap-1.5 bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-900 text-xs font-semibold px-3 py-1.5 rounded-lg shadow-sm transition">
                  <FileText className="w-3.5 h-3.5 text-emerald-600" />
                  <span>জন্ম নিবন্ধন স্ক্যান</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => handleOcrUpload(e, 'birth_certificate')}
                  />
                </label>

                <label className="cursor-pointer inline-flex items-center gap-1.5 bg-white border border-indigo-300 hover:bg-indigo-50 text-indigo-900 text-xs font-semibold px-3 py-1.5 rounded-lg shadow-sm transition">
                  <Users className="w-3.5 h-3.5 text-indigo-600" />
                  <span>পিতার এনআইডি স্ক্যান</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => handleOcrUpload(e, 'father_nid')}
                  />
                </label>

                <label className="cursor-pointer inline-flex items-center gap-1.5 bg-white border border-purple-300 hover:bg-purple-50 text-purple-900 text-xs font-semibold px-3 py-1.5 rounded-lg shadow-sm transition">
                  <Users className="w-3.5 h-3.5 text-purple-600" />
                  <span>মাতার এনআইডি স্ক্যান</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => handleOcrUpload(e, 'mother_nid')}
                  />
                </label>
              </div>
            </div>

            <form onSubmit={handleSaveApplication} className="mt-4 space-y-4">
              {/* Student Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    শিক্ষার্থীর পূর্ণ নাম (বাংলায়) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="যেমন: মোঃ সাব্বির আহমেদ"
                    value={appFormData.studentName}
                    onChange={(e) => setAppFormData({ ...appFormData, studentName: e.target.value })}
                    className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Student Full Name (English)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Md. Sabbir Ahmed"
                    value={appFormData.studentNameEnglish}
                    onChange={(e) => setAppFormData({ ...appFormData, studentNameEnglish: e.target.value })}
                    className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                </div>
              </div>

              {/* Parents Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    পিতার নাম <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="পিতার নাম লিখুন"
                    value={appFormData.fatherName}
                    onChange={(e) => setAppFormData({ ...appFormData, fatherName: e.target.value })}
                    className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    মাতার নাম <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="মাতার নাম লিখুন"
                    value={appFormData.motherName}
                    onChange={(e) => setAppFormData({ ...appFormData, motherName: e.target.value })}
                    className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* DOB, Gender, Religion, Nationality */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    জন্ম তারিখ <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={appFormData.dob}
                    onChange={(e) => setAppFormData({ ...appFormData, dob: e.target.value })}
                    className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">লিঙ্গ (Gender)</label>
                  <select
                    value={appFormData.gender}
                    onChange={(e: any) => setAppFormData({ ...appFormData, gender: e.target.value })}
                    className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                  >
                    <option value="male">ছাত্র (Male)</option>
                    <option value="female">ছাত্রী (Female)</option>
                    <option value="other">অন্যান্য (Other)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ধর্ম (Religion)</label>
                  <select
                    value={appFormData.religion}
                    onChange={(e: any) => setAppFormData({ ...appFormData, religion: e.target.value })}
                    className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                  >
                    <option value="Islam">ইসলাম (Islam)</option>
                    <option value="Hinduism">হিন্দু (Hinduism)</option>
                    <option value="Christianity">খ্রিস্টান (Christianity)</option>
                    <option value="Buddhism">বৌদ্ধ (Buddhism)</option>
                    <option value="Other">অন্যান্য (Other)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">জাতীয়তা (Nationality)</label>
                  <input
                    type="text"
                    value={appFormData.nationality}
                    onChange={(e) => setAppFormData({ ...appFormData, nationality: e.target.value })}
                    className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Mobile & Addresses */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    অভিভাবকের মোবাইল <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="017xxxxxxxx"
                    value={appFormData.mobile}
                    onChange={(e) => setAppFormData({ ...appFormData, mobile: e.target.value })}
                    className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">বর্তমান ঠিকানা</label>
                  <input
                    type="text"
                    value={appFormData.presentAddress}
                    onChange={(e) => setAppFormData({ ...appFormData, presentAddress: e.target.value })}
                    className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">স্থায়ী ঠিকানা</label>
                  <input
                    type="text"
                    value={appFormData.permanentAddress}
                    onChange={(e) => setAppFormData({ ...appFormData, permanentAddress: e.target.value })}
                    className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Conditional Fields: Disabled & Previously Studied Elsewhere */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Disabled: Yes/No */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      প্রতিবন্ধী / বিশেষ চাহিদা সম্পন্ন? (Disabled: Yes/No)
                    </label>
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="isDisabled"
                          checked={appFormData.isDisabled === true}
                          onChange={() => setAppFormData({ ...appFormData, isDisabled: true })}
                          className="text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>হ্যাঁ (Yes)</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="isDisabled"
                          checked={appFormData.isDisabled === false}
                          onChange={() => setAppFormData({ ...appFormData, isDisabled: false })}
                          className="text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>না (No)</span>
                      </label>
                    </div>
                  </div>

                  {/* Previously Studied Elsewhere: Yes/No */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      পূর্বে অন্য বিদ্যালয়ে অধ্যয়ন করেছে? (Previously Studied Elsewhere: Yes/No)
                    </label>
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="previouslyStudiedElsewhere"
                          checked={appFormData.previouslyStudiedElsewhere === true}
                          onChange={() => setAppFormData({ ...appFormData, previouslyStudiedElsewhere: true })}
                          className="text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>হ্যাঁ (Yes)</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="previouslyStudiedElsewhere"
                          checked={appFormData.previouslyStudiedElsewhere === false}
                          onChange={() =>
                            setAppFormData({
                              ...appFormData,
                              previouslyStudiedElsewhere: false,
                              previousSchoolName: '',
                            })
                          }
                          className="text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>না (No)</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Conditional Field: Required Previous School Name if Yes */}
                {appFormData.previouslyStudiedElsewhere && (
                  <div className="pt-2 border-t border-slate-200">
                    <label className="block text-xs font-bold text-amber-900 mb-1">
                      পূর্ববর্তী বিদ্যালয়ের নাম (Previous School Name) <span className="text-rose-500">* (আবশ্যক)</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="পূর্ববর্তী প্রতিষ্ঠানের নাম লিখুন..."
                      value={appFormData.previousSchoolName}
                      onChange={(e) => setAppFormData({ ...appFormData, previousSchoolName: e.target.value })}
                      className="w-full text-xs md:text-sm px-3 py-2 rounded-lg border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-amber-50/50"
                    />
                  </div>
                )}
              </div>

              {/* Class, Date, & Fees Breakdown */}
              <div className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200 space-y-3">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ভর্তি শ্রেণি (Class) <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={appFormData.classId}
                      onChange={(e) => setAppFormData({ ...appFormData, classId: e.target.value })}
                      className="w-full text-xs md:text-sm px-2.5 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white font-semibold"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {language === 'bn' ? c.nameBangla : c.nameEnglish}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">ভর্তির তারিখ</label>
                    <input
                      type="date"
                      value={appFormData.admissionDate}
                      onChange={(e) => setAppFormData({ ...appFormData, admissionDate: e.target.value })}
                      className="w-full text-xs md:text-sm px-2.5 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      মাসিক বেতন (Monthly Tuition Fee) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      placeholder="বেতন লিখুন (e.g. 800)"
                      value={appFormData.tuitionFee}
                      onChange={(e) =>
                        setAppFormData({
                          ...appFormData,
                          tuitionFee: e.target.value === '' ? '' : Number(e.target.value),
                        })
                      }
                      className="w-full text-xs md:text-sm px-2.5 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">পরীক্ষা ফি (BDT)</label>
                    <input
                      type="number"
                      value={appFormData.examinationFee}
                      onChange={(e) => setAppFormData({ ...appFormData, examinationFee: Number(e.target.value) })}
                      className="w-full text-xs md:text-sm px-2.5 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">অন্যান্য ফি (BDT)</label>
                    <input
                      type="number"
                      value={appFormData.otherFees}
                      onChange={(e) => setAppFormData({ ...appFormData, otherFees: Number(e.target.value) })}
                      className="w-full text-xs md:text-sm px-2.5 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-emerald-200/70 text-xs">
                  <span className="text-slate-600 font-semibold">ভর্তি বাবদ মোট প্রদেয় ফি:</span>
                  <span className="font-mono font-black text-sm text-emerald-950">
                    ৳{' '}
                    {(
                      Number(appFormData.tuitionFee) +
                      Number(appFormData.examinationFee) +
                      Number(appFormData.otherFees)
                    ).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Received-Document Checklist */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  প্রাপ্ত নথিপত্র চেকলিস্ট (Received-Document Checklist)
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={appFormData.receivedDocuments.birthCertificate}
                      onChange={(e) =>
                        setAppFormData({
                          ...appFormData,
                          receivedDocuments: { ...appFormData.receivedDocuments, birthCertificate: e.target.checked },
                        })
                      }
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>জন্ম নিবন্ধন সনদ</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={appFormData.receivedDocuments.guardianNid}
                      onChange={(e) =>
                        setAppFormData({
                          ...appFormData,
                          receivedDocuments: { ...appFormData.receivedDocuments, guardianNid: e.target.checked },
                        })
                      }
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>অভিভাবকের এনআইডি</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={appFormData.receivedDocuments.previousTcOrReport}
                      onChange={(e) =>
                        setAppFormData({
                          ...appFormData,
                          receivedDocuments: { ...appFormData.receivedDocuments, previousTcOrReport: e.target.checked },
                        })
                      }
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>পূর্ববর্তী টিসি / মার্কশিট</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={appFormData.receivedDocuments.passportPhotos}
                      onChange={(e) =>
                        setAppFormData({
                          ...appFormData,
                          receivedDocuments: { ...appFormData.receivedDocuments, passportPhotos: e.target.checked },
                        })
                      }
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>পাসপোর্ট সাইজ ছবি</span>
                  </label>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAppModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs md:text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs md:text-sm font-bold shadow transition"
                >
                  আবেদন সংরক্ষণ ও প্রিন্ট ভিউ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* APPROVE & ENROLL DIALOG */}
      {enrollingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>আবেদন অনুমোদন ও শিক্ষার্থী হিসেবে ভর্তি</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              আবেদনকারী: <strong>{enrollingApp.studentName}</strong> (#{enrollingApp.applicationId})
            </p>

            <div className="mt-4 space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">শ্রেণি নির্ধারণ:</label>
                <select
                  value={enrollClassId}
                  onChange={(e) => setEnrollClassId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBangla} ({c.nameEnglish})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">শাখা (Section):</label>
                  <select
                    value={enrollSection}
                    onChange={(e) => setEnrollSection(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                  >
                    {sections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">রোল নম্বর (Roll):</label>
                  <input
                    type="number"
                    min={1}
                    value={enrollRollNo}
                    onChange={(e) => setEnrollRollNo(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                onClick={() => setEnrollingApp(null)}
                className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700"
              >
                বাতিল
              </button>
              <button
                onClick={handleConfirmEnroll}
                className="px-5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow"
              >
                অনুমোদন সম্পন্ন করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {studentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-black text-rose-900 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-600" />
              <span>শিক্ষার্থী রেকর্ড মুছে ফেলার অনুমতি</span>
            </h3>
            <p className="text-xs text-slate-600 mt-2">
              আপনি কি নিশ্চিতভাবে শিক্ষার্থী <strong>{studentToDelete.nameBangla}</strong> (ভর্তি নং #{studentToDelete.admissionNo}, রোল {studentToDelete.rollNo}) এর রেকর্ড মুছে ফেলতে চান?
            </p>

            <div className="mt-4">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                মুছে ফেলার প্রাতিষ্ঠানিক কারণ <span className="text-rose-500">*</span>
              </label>
              <textarea
                required
                rows={2}
                placeholder="যেমন: অভিভাবকের অনুরোধে ভর্তি বাতিল / টিসি গ্রহণ..."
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
                বাতিল
              </button>
              <button
                onClick={handleDeleteStudentConfirm}
                className="px-5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold shadow"
              >
                হ্যাঁ, স্থায়ীভাবে মুছুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STUDENT PROFILE VIEW MODAL */}
      {viewingProfileStudent && (
        <StudentProfileModal
          student={viewingProfileStudent}
          onClose={() => setViewingProfileStudent(null)}
          onEditStudent={(s) => {
            setViewingProfileStudent(null);
            handleEditStudent(s);
          }}
        />
      )}

      {/* PRINTABLE ADMISSION APPLICATION & DOCUMENT CHECKLIST MODAL */}
      {printingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl my-8 border border-slate-200 max-h-[95vh] overflow-y-auto print:m-0 print:p-0 print:shadow-none">
            {/* Action Bar (hidden in browser print) */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 print:hidden">
              <span className="text-sm font-bold text-slate-700">প্রিন্ট ভিউ (Printable Admission Slip & Checklist)</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow"
                >
                  <Printer className="w-4 h-4" />
                  <span>মুদ্রণ করুন (Print)</span>
                </button>
                <button
                  onClick={() => setPrintingApp(null)}
                  className="px-3 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>

            {/* Official Printable Sheet Container */}
            <div className="p-4 md:p-6 bg-white border-2 border-emerald-900/40 rounded-xl mt-3 space-y-4 text-slate-900 print:border-none print:p-0">
              {/* Header with CCS Official SchoolHeader */}
              <SchoolHeader
                variant="document"
                logoSize={58}
                title="ভর্তি আবেদনপত্র ও প্রাপ্ত নথিপত্র চেকলিস্ট (Admission Application Form)"
                subtitle={`সেশন: ২০২৬ • শ্রেণি: ${classes.find((c) => c.id === printingApp.classId)?.nameBangla || printingApp.classId}`}
              />

              {/* Application Details Grid */}
              <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <span className="text-slate-500">আবেদন নম্বর: </span>
                  <span className="font-mono font-bold text-emerald-950 text-sm">#{printingApp.applicationId}</span>
                </div>
                <div>
                  <span className="text-slate-500">ভর্তির শ্রেণি: </span>
                  <span className="font-bold text-slate-900">
                    {classes.find((c) => c.id === printingApp.classId)?.nameBangla || printingApp.classId}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">আবেদনের তারিখ: </span>
                  <span className="font-mono font-bold text-slate-900">{printingApp.submittedAt}</span>
                </div>
              </div>

              {/* Student and Parent Details Table */}
              <table className="w-full text-xs border border-slate-300">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="w-1/3 bg-slate-50 p-2 font-bold text-slate-700">শিক্ষার্থীর নাম (বাংলায়):</td>
                    <td className="w-2/3 p-2 font-black text-slate-900">{printingApp.studentName}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="bg-slate-50 p-2 font-bold text-slate-700">Student Name (English):</td>
                    <td className="p-2 font-mono font-bold text-slate-900">
                      {printingApp.studentNameEnglish || printingApp.studentName}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="bg-slate-50 p-2 font-bold text-slate-700">পিতার নাম:</td>
                    <td className="p-2 font-bold text-slate-900">{printingApp.fatherName}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="bg-slate-50 p-2 font-bold text-slate-700">মাতার নাম:</td>
                    <td className="p-2 font-bold text-slate-900">{printingApp.motherName}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="bg-slate-50 p-2 font-bold text-slate-700">জন্ম তারিখ ও লিঙ্গ:</td>
                    <td className="p-2 font-bold text-slate-900">
                      {printingApp.dob} ({printingApp.gender === 'male' ? 'ছাত্র' : 'ছাত্রী'}), রক্তের গ্রুপ:{' '}
                      {printingApp.bloodGroup || 'A+'}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="bg-slate-50 p-2 font-bold text-slate-700">ধর্ম ও জাতীয়তা:</td>
                    <td className="p-2 font-bold text-slate-900">
                      ধর্ম: {printingApp.religion || 'Islam'} • জাতীয়তা: {printingApp.nationality || 'Bangladeshi'}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="bg-slate-50 p-2 font-bold text-slate-700">মোবাইল নম্বর:</td>
                    <td className="p-2 font-mono font-bold text-slate-900">{printingApp.mobile}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="bg-slate-50 p-2 font-bold text-slate-700">বর্তমান ও স্থায়ী ঠিকানা:</td>
                    <td className="p-2 text-slate-800">
                      বর্তমান: {printingApp.presentAddress} | স্থায়ী: {printingApp.permanentAddress}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="bg-slate-50 p-2 font-bold text-slate-700">বিশেষ চাহিদা সম্পন্ন (Disabled):</td>
                    <td className="p-2 font-bold text-slate-900">
                      {printingApp.isDisabled ? 'হ্যাঁ (বিশেষ সুবিধা প্রযোজ্য)' : 'না'}
                    </td>
                  </tr>
                  <tr>
                    <td className="bg-slate-50 p-2 font-bold text-slate-700">পূর্বে অন্য বিদ্যালয়ে অধ্যয়ন:</td>
                    <td className="p-2 font-bold text-slate-900">
                      {printingApp.previouslyStudiedElsewhere
                        ? `হ্যাঁ, প্রতিষ্ঠান: ${printingApp.previousSchoolName}`
                        : 'না'}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Fee Breakdown */}
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide mb-1.5">
                  ভর্তি ফি বিবরণ (Admission Fees Structure)
                </h4>
                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="bg-slate-50 p-2 rounded border border-slate-200">
                    <span className="text-slate-500 block text-[11px]">মাসিক বেতন</span>
                    <span className="font-mono font-bold text-slate-900">৳ {printingApp.tuitionFee}</span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded border border-slate-200">
                    <span className="text-slate-500 block text-[11px]">পরীক্ষা ফি</span>
                    <span className="font-mono font-bold text-slate-900">৳ {printingApp.examinationFee}</span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded border border-slate-200">
                    <span className="text-slate-500 block text-[11px]">অন্যান্য ফি</span>
                    <span className="font-mono font-bold text-slate-900">৳ {printingApp.otherFees}</span>
                  </div>
                  <div className="bg-emerald-100 p-2 rounded border border-emerald-300">
                    <span className="text-emerald-950 font-bold block text-[11px]">সর্বমোট প্রদেয় ফি</span>
                    <span className="font-mono font-black text-emerald-900">৳ {printingApp.totalAdmissionFees}</span>
                  </div>
                </div>
              </div>

              {/* Received Document Checklist */}
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide mb-1.5">
                  প্রাপ্ত নথিপত্র চেকলিস্ট (Received-Document Verification Checklist)
                </h4>
                <table className="w-full text-xs border border-slate-300">
                  <thead className="bg-slate-100 border-b border-slate-300">
                    <tr>
                      <th className="p-2 text-left">ক্রম</th>
                      <th className="p-2 text-left">নথিপত্রের বিবরণ</th>
                      <th className="p-2 text-center">স্ট্যাটাস (জমা নেওয়া হয়েছে)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="p-2 font-mono">১</td>
                      <td className="p-2 font-semibold">ডিজিটাল জন্ম নিবন্ধন সনদের মূল/ফটোকপি</td>
                      <td className="p-2 text-center font-bold text-emerald-800">
                        {printingApp.receivedDocuments.birthCertificate ? '✓ প্রাপ্ত (Received)' : '✗ অপর্যাপ্ত (Pending)'}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2 font-mono">২</td>
                      <td className="p-2 font-semibold">পিতা/মাতার জাতীয় পরিচয়পত্রের ফটোকপি</td>
                      <td className="p-2 text-center font-bold text-emerald-800">
                        {printingApp.receivedDocuments.guardianNid ? '✓ প্রাপ্ত (Received)' : '✗ অপর্যাপ্ত (Pending)'}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2 font-mono">৩</td>
                      <td className="p-2 font-semibold">পূর্ববর্তী শিক্ষাপ্রতিষ্ঠানের ছাড়পত্র (টিসি) ও মার্কশিট</td>
                      <td className="p-2 text-center font-bold text-emerald-800">
                        {printingApp.receivedDocuments.previousTcOrReport ? '✓ প্রাপ্ত (Received)' : '✗ অপর্যাপ্ত (Pending)'}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2 font-mono">৪</td>
                      <td className="p-2 font-semibold">শিক্ষার্থীর পাসপোর্ট সাইজের সত্যায়িত ছবি (২ কপি)</td>
                      <td className="p-2 text-center font-bold text-emerald-800">
                        {printingApp.receivedDocuments.passportPhotos ? '✓ প্রাপ্ত (Received)' : '✗ অপর্যাপ্ত (Pending)'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Signatures */}
              <div className="pt-8 flex items-end justify-between text-xs">
                <div className="text-center">
                  <div className="border-t border-slate-700 w-44 pt-1 font-semibold text-slate-800">
                    অভিভাবকের স্বাক্ষর
                  </div>
                  <div className="text-[10px] text-slate-500">তারিখ: {printingApp.admissionDate}</div>
                </div>

                <div className="text-center">
                  <div className="border-t border-slate-700 w-52 pt-1 font-bold text-emerald-950">
                    {schoolInfo.headteacherNameBangla} ({schoolInfo.headteacherNameEnglish})
                  </div>
                  <div className="text-[11px] font-semibold text-slate-700">প্রধান শিক্ষক (Headteacher)</div>
                  <div className="text-[10px] text-slate-500">{schoolInfo.nameBangla}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT STUDENT MODAL */}
      {isStudentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl my-8 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">শিক্ষার্থীর তথ্য সংশোধন (Edit Student)</h3>
              <button onClick={() => setIsStudentModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudentEdit} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">শিক্ষার্থীর নাম (বাংলা):</label>
                  <input
                    type="text"
                    required
                    value={studentFormData.nameBangla}
                    onChange={(e) => setStudentFormData({ ...studentFormData, nameBangla: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Name (English):</label>
                  <input
                    type="text"
                    value={studentFormData.nameEnglish}
                    onChange={(e) => setStudentFormData({ ...studentFormData, nameEnglish: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">শ্রেণি (Class):</label>
                  <select
                    value={studentFormData.classId}
                    onChange={(e) => setStudentFormData({ ...studentFormData, classId: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameBangla}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">শাখা (Section):</label>
                  <select
                    value={studentFormData.section}
                    onChange={(e) => setStudentFormData({ ...studentFormData, section: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {sections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">রোল (Roll):</label>
                  <input
                    type="number"
                    value={studentFormData.rollNo}
                    onChange={(e) => setStudentFormData({ ...studentFormData, rollNo: Number(e.target.value) })}
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">পিতার নাম:</label>
                  <input
                    type="text"
                    value={studentFormData.fatherName}
                    onChange={(e) => setStudentFormData({ ...studentFormData, fatherName: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">মোবাইল:</label>
                  <input
                    type="text"
                    value={studentFormData.mobile}
                    onChange={(e) => setStudentFormData({ ...studentFormData, mobile: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  মাসিক বেতন (Monthly Tuition Fee) [BDT]:
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="মাসিক বেতনের পরিমাণ লিখুন..."
                  value={studentFormData.tuitionFee}
                  onChange={(e) =>
                    setStudentFormData({
                      ...studentFormData,
                      tuitionFee: e.target.value === '' ? '' : Number(e.target.value),
                    })
                  }
                  className="w-full p-2 border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsStudentModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl"
                >
                  বাতিল
                </button>
                <button type="submit" className="px-5 py-2 bg-emerald-800 text-white font-bold rounded-xl shadow">
                  আপডেট সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* OCR REVIEW & VERIFY MODAL */}
      {ocrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl my-8 border border-emerald-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  নথি পর্যালোচনা ও খসড়া যাচাই (Review OCR Draft)
                </h3>
              </div>
              <button onClick={() => setOcrModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            {ocrError ? (
              <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>তথ্য নোট:</span>
                </div>
                <p>{ocrError}</p>
                <p className="text-[11px] text-amber-700">
                  আপনি ফর্মটিতে সরাসরি শিক্ষার্থীর নাম ও অন্যান্য তথ্য টাইপ করে সংরক্ষণ করতে পারেন।
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => setOcrModalOpen(false)}
                    className="w-full py-2 bg-slate-800 text-white rounded-lg text-xs font-semibold"
                  >
                    হাতে ফর্ম পূরণ করুন
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <p className="text-slate-500 text-[11px]">
                  ডকুমেন্ট থেকে প্রাপ্ত তথ্যসমূহ যাচাই করে নিন। প্রয়োজনে সংশোধন করে "ফর্মের সাথে যুক্ত করুন" বাটনে ক্লিক করুন:
                </p>

                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">শিক্ষার্থীর নাম (বাংলায়):</label>
                    <input
                      type="text"
                      value={ocrReviewData.studentNameBangla || ''}
                      onChange={(e) => setOcrReviewData({ ...ocrReviewData, studentNameBangla: e.target.value })}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Student Name (English - strictly if printed):</label>
                    <input
                      type="text"
                      placeholder="(ডকুমেন্টে না থাকলে ফাঁকা রাখুন)"
                      value={ocrReviewData.studentNameEnglish || ''}
                      onChange={(e) => setOcrReviewData({ ...ocrReviewData, studentNameEnglish: e.target.value })}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">পিতার নাম (বাংলা):</label>
                      <input
                        type="text"
                        value={ocrReviewData.fatherNameBangla || ''}
                        onChange={(e) => setOcrReviewData({ ...ocrReviewData, fatherNameBangla: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white font-medium"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">মাতার নাম (বাংলা):</label>
                      <input
                        type="text"
                        value={ocrReviewData.motherNameBangla || ''}
                        onChange={(e) => setOcrReviewData({ ...ocrReviewData, motherNameBangla: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white font-medium"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">জন্ম তারিখ:</label>
                      <input
                        type="date"
                        value={ocrReviewData.dob || ''}
                        onChange={(e) => setOcrReviewData({ ...ocrReviewData, dob: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">জন্মনিবন্ধন / এনআইডি নং:</label>
                      <input
                        type="text"
                        value={ocrReviewData.birthRegNo || ocrReviewData.nidNumber || ''}
                        onChange={(e) => setOcrReviewData({ ...ocrReviewData, birthRegNo: e.target.value })}
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOcrModalOpen(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl hover:bg-slate-100"
                  >
                    বাতিল
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyOcrDraft}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow transition flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    ফর্মের সাথে যুক্ত করুন
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
