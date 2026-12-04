import React, { useState, useMemo } from 'react';
import { useSchool } from '../context/SchoolContext';
import {
  Teacher,
  Student,
  StaffMember,
  GuardianProfile,
  ManagedDocument,
  PendingProfileSubmission,
  DocumentCategory,
  UserRole,
} from '../types';
import {
  Users,
  GraduationCap,
  Briefcase,
  Search,
  Filter,
  Phone,
  Mail,
  Award,
  BookOpen,
  Calendar,
  FileText,
  Upload,
  Download,
  Printer,
  CheckCircle2,
  X,
  Edit,
  Eye,
  Plus,
  ShieldCheck,
  Building,
  UserCheck,
  AlertCircle,
  Clock,
  Check,
  RefreshCw,
  Trash2,
  ArrowRight,
  FileCheck,
  AlertTriangle,
  ChevronRight,
  Stamp,
  ExternalLink,
} from 'lucide-react';

interface ProfileManagementScreenProps {
  onBackToDashboard?: () => void;
}

export const ProfileManagementScreen: React.FC<ProfileManagementScreenProps> = ({
  onBackToDashboard,
}) => {
  const {
    teachers,
    updateTeacher,
    students,
    updateStudent,
    staffMembers,
    updateStaffMember,
    guardianProfiles,
    updateGuardianProfile,
    managedDocuments,
    uploadManagedDocument,
    approveDocument,
    rejectDocument,
    requestDocumentCorrection,
    deleteManagedDocument,
    pendingProfileSubmissions,
    submitProfileEdit,
    approveProfileSubmission,
    rejectProfileSubmission,
    requestProfileCorrection,
    classes,
    currentRole,
    activeTeacherId,
    activeStudentId,
    schoolInfo,
    language,
    t,
  } = useSchool();

  // Headteacher vs User Navigation Tabs
  const isHeadteacher = currentRole === 'headteacher';
  const isAssistantHeadteacher = currentRole === 'assistant_headteacher';

  // Headteacher Main Tabs
  const [headTab, setHeadTab] = useState<
    'all_profiles' | 'approval_dashboard' | 'document_vault' | 'missing_audit' | 'history_log'
  >('all_profiles');

  // All Profiles Sub-tab (Teachers, Students, Staff, Guardians)
  const [profileCategory, setProfileCategory] = useState<'teachers' | 'students' | 'staff' | 'guardians'>('teachers');

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('all');
  const [selectedDocCategory, setSelectedDocCategory] = useState<string>('all');
  const [selectedDocStatus, setSelectedDocStatus] = useState<string>('all');

  // Selected Profile for Detailed View / Modal
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);
  const [selectedGuardian, setSelectedGuardian] = useState<GuardianProfile | null>(null);

  // Edit Modals
  const [isEditingTeacher, setIsEditingTeacher] = useState(false);
  const [isEditingStudent, setIsEditingStudent] = useState(false);
  const [isEditingStaff, setIsEditingStaff] = useState(false);
  const [isEditingGuardian, setIsEditingGuardian] = useState(false);

  // Form states
  const [editTeacherForm, setEditTeacherForm] = useState<Partial<Teacher>>({});
  const [editStudentForm, setEditStudentForm] = useState<Partial<Student>>({});
  const [editStaffForm, setEditStaffForm] = useState<Partial<StaffMember>>({});
  const [editGuardianForm, setEditGuardianForm] = useState<Partial<GuardianProfile>>({});

  // Document Upload State
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTargetUser, setUploadTargetUser] = useState<{
    id: string;
    role: UserRole;
    name: string;
    identifier?: string;
  } | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('ssc_certificate');
  const [docFile, setDocFile] = useState<{
    name: string;
    size: number;
    mime: string;
    dataUrl: string;
  } | null>(null);
  const [replaceTargetDocId, setReplaceTargetDocId] = useState<string | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Document Preview Modal
  const [previewDoc, setPreviewDoc] = useState<ManagedDocument | null>(null);

  // Diff Review Modal for Headteacher
  const [reviewSubmission, setReviewSubmission] = useState<PendingProfileSubmission | null>(null);
  const [rejectionModalSubmission, setRejectionModalSubmission] = useState<PendingProfileSubmission | null>(null);
  const [rejectionReasonText, setRejectionReasonText] = useState('');
  const [correctionNotesText, setCorrectionNotesText] = useState('');

  // Document Review / Rejection Modal
  const [reviewDocItem, setReviewDocItem] = useState<ManagedDocument | null>(null);
  const [docRejectionReasonText, setDocRejectionReasonText] = useState('');

  // Print Profile Modal
  const [printProfileData, setPrintProfileData] = useState<{
    type: 'teacher' | 'student' | 'staff';
    data: any;
  } | null>(null);

  // Delete Confirmation Modal
  const [deleteDocConfirm, setDeleteDocConfirm] = useState<ManagedDocument | null>(null);

  // Determine Logged In User for Self-Profile Mode
  const myTeacher = teachers.find((t) => t.id === activeTeacherId) || teachers[0];
  const myStudent = students.find((s) => s.id === activeStudentId) || students[0];
  const myStaff = staffMembers[0];
  const myGuardian = guardianProfiles.find((g) => g.studentId === activeStudentId) || guardianProfiles[0];

  // User's own pending submission if any
  const myPendingSubmission = useMemo(() => {
    let targetId = '';
    if (currentRole === 'teacher' || currentRole === 'assistant_headteacher') targetId = myTeacher?.id;
    else if (currentRole === 'student') targetId = myStudent?.id;
    else if (currentRole === 'staff') targetId = myStaff?.id;
    else if (currentRole === 'guardian') targetId = myGuardian?.id;

    return pendingProfileSubmissions.find((s) => s.userId === targetId && s.status === 'pending');
  }, [currentRole, myTeacher, myStudent, myStaff, myGuardian, pendingProfileSubmissions]);

  // User's own rejected submission if any
  const myRejectedSubmission = useMemo(() => {
    let targetId = '';
    if (currentRole === 'teacher' || currentRole === 'assistant_headteacher') targetId = myTeacher?.id;
    else if (currentRole === 'student') targetId = myStudent?.id;
    else if (currentRole === 'staff') targetId = myStaff?.id;
    else if (currentRole === 'guardian') targetId = myGuardian?.id;

    return pendingProfileSubmissions.find((s) => s.userId === targetId && s.status === 'rejected');
  }, [currentRole, myTeacher, myStudent, myStaff, myGuardian, pendingProfileSubmissions]);

  // Pending counts
  const pendingProfilesCount = pendingProfileSubmissions.filter((s) => s.status === 'pending').length;
  const pendingDocsCount = managedDocuments.filter((d) => d.status === 'pending').length;
  const totalPendingCount = pendingProfilesCount + pendingDocsCount;

  // Filtered lists for Headteacher
  const filteredTeachers = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return teachers.filter((tch) => {
      return (
        tch.nameBangla.toLowerCase().includes(term) ||
        tch.nameEnglish.toLowerCase().includes(term) ||
        tch.employeeId.toLowerCase().includes(term) ||
        tch.mobile.includes(term) ||
        tch.designation.toLowerCase().includes(term)
      );
    });
  }, [teachers, searchTerm]);

  const filteredStudents = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return students.filter((std) => {
      const matchesClass = selectedClass === 'all' || std.classId === selectedClass;
      const matchesSearch =
        std.nameBangla.toLowerCase().includes(term) ||
        std.nameEnglish.toLowerCase().includes(term) ||
        std.rollNo.toString().includes(term) ||
        std.admissionNo.toLowerCase().includes(term) ||
        std.guardianName.toLowerCase().includes(term) ||
        std.mobile.includes(term);
      return matchesClass && matchesSearch;
    });
  }, [students, searchTerm, selectedClass]);

  const filteredStaff = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return staffMembers.filter((stf) => {
      return (
        stf.nameBangla.toLowerCase().includes(term) ||
        stf.nameEnglish.toLowerCase().includes(term) ||
        stf.employeeId.toLowerCase().includes(term) ||
        stf.designation.toLowerCase().includes(term) ||
        stf.mobile.includes(term)
      );
    });
  }, [staffMembers, searchTerm]);

  const filteredGuardians = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return guardianProfiles.filter((g) => {
      return (
        g.nameBangla.toLowerCase().includes(term) ||
        g.studentNameBangla.toLowerCase().includes(term) ||
        g.mobile.includes(term) ||
        g.occupation.toLowerCase().includes(term) ||
        g.nidNo.includes(term)
      );
    });
  }, [guardianProfiles, searchTerm]);

  const filteredManagedDocs = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return managedDocuments.filter((doc) => {
      const matchesCategory = selectedDocCategory === 'all' || doc.category === selectedDocCategory;
      const matchesStatus = selectedDocStatus === 'all' || doc.status === selectedDocStatus;
      const matchesRole = selectedRoleFilter === 'all' || doc.userRole === selectedDocRoleFilter(selectedRoleFilter);
      const matchesSearch =
        doc.title.toLowerCase().includes(term) ||
        doc.userNameBangla.toLowerCase().includes(term) ||
        (doc.userIdentifier && doc.userIdentifier.toLowerCase().includes(term)) ||
        doc.fileName.toLowerCase().includes(term);

      return matchesCategory && matchesStatus && matchesRole && matchesSearch;
    });
  }, [managedDocuments, searchTerm, selectedDocCategory, selectedDocStatus, selectedRoleFilter]);

  function selectedDocRoleFilter(val: string): UserRole | 'all' {
    if (val === 'teachers') return 'teacher';
    if (val === 'students') return 'student';
    if (val === 'staff') return 'staff';
    if (val === 'guardians') return 'guardian';
    return 'all';
  }

  // Missing Documents Analysis for Audit Tab
  const missingDocumentsReport = useMemo(() => {
    const missingStudents = students.slice(0, 15).map((std) => {
      const docs = managedDocuments.filter((d) => d.userId === std.id && d.status === 'approved');
      const hasBirthCert = docs.some((d) => d.category === 'birth_certificate') || Boolean(std.birthRegNo);
      const hasFatherNid = docs.some((d) => d.category === 'father_nid') || Boolean(std.fatherNid);
      const hasMotherNid = docs.some((d) => d.category === 'mother_nid') || Boolean(std.motherNid);
      return {
        id: std.id,
        name: std.nameBangla,
        identifier: `${std.classId.replace('class_', 'শ্রেণি ')}, রোল: ${std.rollNo}`,
        role: 'student' as UserRole,
        missing: [
          !hasBirthCert && 'জন্ম নিবন্ধন সনদ',
          !hasFatherNid && 'পিতার এনআইডি',
          !hasMotherNid && 'মাতার এনআইডি',
        ].filter(Boolean) as string[],
      };
    }).filter((item) => item.missing.length > 0);

    const missingTeachers = teachers.map((tch) => {
      const docs = managedDocuments.filter((d) => d.userId === tch.id && d.status === 'approved');
      const hasNid = docs.some((d) => d.category === 'nid') || Boolean(tch.nidNo);
      const hasEducation = docs.some((d) =>
        ['ssc_certificate', 'hsc_certificate', 'honours_certificate', 'masters_certificate'].includes(d.category)
      );
      const hasSignature = docs.some((d) => d.category === 'signature') || Boolean(tch.signatureUrl);
      return {
        id: tch.id,
        name: tch.nameBangla,
        identifier: `${tch.designation} (${tch.employeeId})`,
        role: 'teacher' as UserRole,
        missing: [
          !hasNid && 'জাতীয় পরিচয়পত্র (NID)',
          !hasEducation && 'শিক্ষাগত সনদপত্র',
          !hasSignature && 'ডিজিটাল স্বাক্ষর',
        ].filter(Boolean) as string[],
      };
    }).filter((item) => item.missing.length > 0);

    return {
      students: missingStudents,
      teachers: missingTeachers,
      totalCount: missingStudents.length + missingTeachers.length,
    };
  }, [students, teachers, managedDocuments]);

  // Handle Document Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      setUploadMessage({ type: 'error', text: 'ফাইলের আকার ১০ মেগাবাইট (10MB)-এর চেয়ে ছোট হতে হবে।' });
      return;
    }

    // Check MIME
    const allowed = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setUploadMessage({ type: 'error', text: 'শুধুমাত্র PDF, JPG, JPEG অথবা PNG ফাইল আপলোড করা যাবে।' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setDocFile({
        name: file.name,
        size: file.size,
        mime: file.type,
        dataUrl,
      });
      if (!docTitle) {
        setDocTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
      setUploadMessage(null);
    };
    reader.readAsDataURL(file);
  };

  // Submit Document Upload
  const handleExecuteUpload = async () => {
    if (!uploadTargetUser || !docFile || !docTitle.trim()) {
      setUploadMessage({ type: 'error', text: 'অনুগ্রহ করে নথিপত্রের শিরোনাম এবং ফাইল নির্বাচন করুন।' });
      return;
    }

    // Prohibit student NID
    if (uploadTargetUser.role === 'student' && docCategory === 'nid') {
      setUploadMessage({
        type: 'error',
        text: 'শিক্ষার্থীর জন্য নিজস্ব জাতীয় পরিচয়পত্র প্রযোজ্য নয়। জন্ম নিবন্ধন অথবা পিতা/মাতার এনআইডি আপলোড করুন।',
      });
      return;
    }

    setUploading(true);
    setUploadMessage(null);

    const res = await uploadManagedDocument({
      userId: uploadTargetUser.id,
      userRole: uploadTargetUser.role,
      userNameBangla: uploadTargetUser.name,
      userIdentifier: uploadTargetUser.identifier,
      title: docTitle.trim(),
      category: docCategory,
      fileName: docFile.name,
      fileSize: docFile.size,
      mimeType: docFile.mime,
      fileData: docFile.dataUrl,
      replaceDocId: replaceTargetDocId,
    });

    setUploading(false);
    if (res.success) {
      setUploadMessage({ type: 'success', text: res.message });
      setTimeout(() => {
        setShowUploadModal(false);
        setDocFile(null);
        setDocTitle('');
        setReplaceTargetDocId(undefined);
        setUploadMessage(null);
      }, 1200);
    } else {
      setUploadMessage({ type: 'error', text: res.message });
    }
  };

  // Open Document Upload Modal
  const openUploadModalFor = (
    user: { id: string; role: UserRole; name: string; identifier?: string },
    replaceDocId?: string
  ) => {
    setUploadTargetUser(user);
    setReplaceTargetDocId(replaceDocId);
    setDocTitle('');
    setDocFile(null);
    setUploadMessage(null);
    // default appropriate category based on role
    if (user.role === 'student') {
      setDocCategory('birth_certificate');
    } else {
      setDocCategory('nid');
    }
    setShowUploadModal(true);
  };

  // Save Teacher Profile Edits
  const handleSaveTeacherEdit = async (teacherId: string) => {
    const original = teachers.find((t) => t.id === teacherId);
    if (!original) return;

    const changedKeys = Object.keys(editTeacherForm).filter(
      (k) => (editTeacherForm as any)[k] !== (original as any)[k]
    );

    if (changedKeys.length === 0) {
      alert('কোনো তথ্য পরিবর্তন করা হয়নি।');
      setIsEditingTeacher(false);
      return;
    }

    const res = await submitProfileEdit({
      userId: teacherId,
      userRole: original.role || 'teacher',
      userNameBangla: original.nameBangla,
      userMobile: editTeacherForm.mobile || original.mobile,
      userIdentifier: original.employeeId,
      originalData: original,
      proposedData: { ...original, ...editTeacherForm },
      changedFields: changedKeys,
      submittedBy: `${original.nameBangla} (${original.designation})`,
    });

    alert(res.message);
    setIsEditingTeacher(false);
  };

  // Save Student Profile Edits
  const handleSaveStudentEdit = async (studentId: string) => {
    const original = students.find((s) => s.id === studentId);
    if (!original) return;

    // Student NID restriction check
    if ((editStudentForm as any).nid || (editStudentForm as any).nidNo) {
      alert('শিক্ষার্থীর জন্য নিজস্ব জাতীয় পরিচয়পত্র প্রযোজ্য নয়।');
      return;
    }

    const changedKeys = Object.keys(editStudentForm).filter(
      (k) => (editStudentForm as any)[k] !== (original as any)[k]
    );

    if (changedKeys.length === 0) {
      alert('কোনো তথ্য পরিবর্তন করা হয়নি।');
      setIsEditingStudent(false);
      return;
    }

    const res = await submitProfileEdit({
      userId: studentId,
      userRole: 'student',
      userNameBangla: original.nameBangla,
      userMobile: original.mobile,
      userIdentifier: `${original.classId.replace('class_', 'শ্রেণি ')}, রোল: ${original.rollNo}`,
      originalData: original,
      proposedData: { ...original, ...editStudentForm },
      changedFields: changedKeys,
      submittedBy: isHeadteacher ? 'প্রধান শিক্ষক' : `${original.nameBangla} (শিক্ষার্থী/অভিভাবক)`,
    });

    alert(res.message);
    setIsEditingStudent(false);
  };

  // Save Staff Profile Edits
  const handleSaveStaffEdit = async (staffId: string) => {
    const original = staffMembers.find((s) => s.id === staffId);
    if (!original) return;

    const changedKeys = Object.keys(editStaffForm).filter(
      (k) => (editStaffForm as any)[k] !== (original as any)[k]
    );

    if (changedKeys.length === 0) {
      alert('কোনো তথ্য পরিবর্তন করা হয়নি।');
      setIsEditingStaff(false);
      return;
    }

    const res = await submitProfileEdit({
      userId: staffId,
      userRole: 'staff',
      userNameBangla: original.nameBangla,
      userMobile: original.mobile,
      userIdentifier: original.employeeId,
      originalData: original,
      proposedData: { ...original, ...editStaffForm },
      changedFields: changedKeys,
      submittedBy: `${original.nameBangla} (${original.designation})`,
    });

    alert(res.message);
    setIsEditingStaff(false);
  };

  // Helper label translations
  const categoryLabels: Record<DocumentCategory, string> = {
    ssc_certificate: 'এসএসসি সনদপত্র (SSC Certificate)',
    hsc_certificate: 'এইচএসসি সনদপত্র (HSC Certificate)',
    honours_certificate: 'স্নাতক/সম্মান সনদপত্র (Honours Degree)',
    masters_certificate: 'স্নাতকোত্তর সনদপত্র (Master’s Degree)',
    training_certificate: 'প্রশিক্ষণ সনদপত্র (Training Certificate)',
    experience_certificate: 'অভিজ্ঞতা সনদপত্র (Experience Certificate)',
    other_education: 'অন্যান্য শিক্ষাগত সনদপত্র (Other Education)',
    nid: 'জাতীয় পরিচয়পত্র (NID Smart Card)',
    birth_certificate: 'ডিজিটাল জন্ম নিবন্ধন সনদপত্র (Birth Registration)',
    father_nid: 'পিতার জাতীয় পরিচয়পত্র (Father NID)',
    mother_nid: 'মাতার জাতীয় পরিচয়পত্র (Mother NID)',
    signature: 'অফিসিয়াল ডিজিটাল স্বাক্ষর (Authorized Signature)',
    other: 'অন্যান্য প্রয়োজনীয় নথি (Other Document)',
  };

  const fieldLabels: Record<string, string> = {
    nameBangla: 'নাম (বাংলা)',
    nameEnglish: 'Name (English)',
    designation: 'পদবি',
    mobile: 'মোবাইল নম্বর',
    email: 'ইমেইল ঠিকানা',
    qualification: 'শিক্ষাগত যোগ্যতা',
    qualifications: 'যোগ্যতাসমূহ',
    bloodGroup: 'রক্তের গ্রুপ',
    dob: 'জন্ম তারিখ',
    presentAddress: 'বর্তমান ঠিকানা',
    permanentAddress: 'স্থায়ী ঠিকানা',
    fatherName: 'পিতার নাম',
    motherName: 'মাতার নাম',
    fatherNid: 'পিতার এনআইডি',
    motherNid: 'মাতার এনআইডি',
    birthRegNo: 'জন্ম নিবন্ধন নম্বর',
    nidNo: 'জাতীয় পরিচয়পত্র নম্বর',
    publicBio: 'শিক্ষক পরিচিতি / বায়ো',
    education: 'শিক্ষাগত ডিগ্রি',
    occupation: 'পেশা',
    monthlyIncome: 'মাসিক আয়',
  };

  // Format file size
  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes === 0) return '০ KB';
    const kb = bytes / 1024;
    if (kb < 1024) return `${Math.round(kb)} KB`;
    return `${(kb / 1024).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP HEADER BANNER */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-emerald-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-emerald-600/30 border border-emerald-500/40 rounded-xl text-emerald-300">
            <Users className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                মডিউল ০১
              </span>
              <span className="text-xs text-emerald-200 font-mono font-bold">
                Profile, Document Vault & Approval System
              </span>
              {totalPendingCount > 0 && isHeadteacher && (
                <span className="text-[11px] bg-rose-500 text-white font-bold px-2 py-0.5 rounded-full animate-pulse flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {totalPendingCount}টি আবেদন অপেক্ষমান
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              প্রোফাইল ব্যবস্থাপনা ও প্রধান শিক্ষক অনুমোদন সিস্টেম
            </h1>
            <p className="text-xs text-emerald-200 mt-0.5">
              সকল ব্যবহারকারীর প্রোফাইল, নথিপত্র ভল্ট, শিক্ষাগত সনদপত্র, এনআইডি ও জন্ম সনদ এবং ডিজিটাল অনুমোদন প্রক্রিয়া
            </p>
          </div>
        </div>

        {onBackToDashboard && (
          <button
            onClick={onBackToDashboard}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition border border-slate-700"
          >
            ড্যাশবোর্ডে ফিরুন
          </button>
        )}
      </div>

      {/* 2. STATS SUMMARY BAR */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold text-slate-500">মোট শিক্ষক</div>
          <div className="text-xl font-black text-slate-900 font-mono mt-0.5">{teachers.length} জন</div>
          <div className="text-[10px] text-emerald-600 font-medium">প্রধান শিক্ষক সহ অনুষদ</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold text-slate-500">মোট শিক্ষার্থী</div>
          <div className="text-xl font-black text-slate-900 font-mono mt-0.5">{students.length} জন</div>
          <div className="text-[10px] text-blue-600 font-medium">প্লে হতে দশম শ্রেণি</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold text-slate-500">কর্মকর্তা ও কর্মচারী</div>
          <div className="text-xl font-black text-slate-900 font-mono mt-0.5">{staffMembers.length} জন</div>
          <div className="text-[10px] text-indigo-600 font-medium">অফিস ও ল্যাব স্টাফ</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold text-slate-500">সংরক্ষিত নথিপত্র</div>
          <div className="text-xl font-black text-slate-900 font-mono mt-0.5">{managedDocuments.length} টি</div>
          <div className="text-[10px] text-teal-600 font-medium">সার্ভার ভল্টে সংরক্ষিত</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 shadow-sm">
          <div className="text-[11px] font-bold text-amber-800">অনুমোদনের অপেক্ষায়</div>
          <div className="text-xl font-black text-amber-900 font-mono mt-0.5">{totalPendingCount} টি</div>
          <div className="text-[10px] text-amber-700 font-medium">প্রধান শিক্ষকের সিদ্ধান্ত বাকি</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-rose-200 bg-rose-50/40 shadow-sm">
          <div className="text-[11px] font-bold text-rose-800">অনুপস্থিত নথি</div>
          <div className="text-xl font-black text-rose-900 font-mono mt-0.5">
            {missingDocumentsReport.totalCount} জন
          </div>
          <div className="text-[10px] text-rose-600 font-medium">এনআইডি/জন্ম সনদ বাকি</div>
        </div>
      </div>

      {/* 3. HEADTEACHER MONITORING SUB-NAVIGATION */}
      {isHeadteacher && (
        <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setHeadTab('all_profiles')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              headTab === 'all_profiles'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            ১. সকল প্রোফাইল ডিরেক্টরি
          </button>

          <button
            onClick={() => setHeadTab('approval_dashboard')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap relative ${
              headTab === 'approval_dashboard'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            ২. প্রোফাইল ও নথি অনুমোদন
            {totalPendingCount > 0 && (
              <span className="ml-1 px-2 py-0.5 text-[10px] font-extrabold bg-rose-500 text-white rounded-full">
                {totalPendingCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setHeadTab('document_vault')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              headTab === 'document_vault'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-4 h-4" />
            ৩. সেন্ট্রাল ডকুমেন্ট ভল্ট
          </button>

          <button
            onClick={() => setHeadTab('missing_audit')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              headTab === 'missing_audit'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            ৪. অনুপস্থিত নথিপত্র অডিট
            {missingDocumentsReport.totalCount > 0 && (
              <span className="ml-1 px-2 py-0.5 text-[10px] font-extrabold bg-amber-500 text-slate-950 rounded-full">
                {missingDocumentsReport.totalCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setHeadTab('history_log')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              headTab === 'history_log'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Clock className="w-4 h-4" />
            ৫. পরিবর্তন লগ ও হিস্ট্রি
          </button>
        </div>
      )}

      {/* 4. USER ROLE SELF-PROFILE MODE (TEACHER / STUDENT / GUARDIAN / STAFF) */}
      {!isHeadteacher && (
        <div className="space-y-6">
          {/* Status Alert for Pending Profile Submission */}
          {myPendingSubmission && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 text-amber-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Clock className="w-6 h-6 text-amber-700 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-sm text-amber-950">
                    আপনার প্রোফাইল সম্পাদনার প্রস্তাবটি প্রধান শিক্ষকের অনুমোদনের অপেক্ষায় রয়েছে (Pending Approval)
                  </h3>
                  <p className="text-xs text-amber-800 mt-1">
                    জমা দেওয়ার তারিখ: {myPendingSubmission.submittedAt.slice(0, 10)}। প্রধান শিক্ষক পর্যালোচনা ও অনুমোদন
                    করার পর নতুন তথ্য অফিশিয়ালভাবে প্রকাশিত হবে। বর্তমান অফিশিয়াল প্রোফাইলে অনুমোদিত পূর্ববর্তী তথ্য সংরক্ষিত রয়েছে।
                  </p>
                  <div className="flex items-center gap-2 mt-2 flex-wrap text-[11px]">
                    <span className="font-bold text-amber-900">পরিবর্তিত ফিল্ডসমূহ:</span>
                    {myPendingSubmission.changedFields.map((f) => (
                      <span key={f} className="px-2 py-0.5 bg-amber-200/80 rounded font-semibold text-amber-950">
                        {fieldLabels[f] || f}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setReviewSubmission(myPendingSubmission)}
                className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold whitespace-nowrap shadow-sm"
              >
                প্রস্তাবিত ড্রাফট দেখুন
              </button>
            </div>
          )}

          {/* Status Alert for Rejected Submission */}
          {myRejectedSubmission && (
            <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 sm:p-5 text-rose-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-6 h-6 text-rose-700 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-sm text-rose-950">
                    আপনার প্রোফাইল পরিবর্তনের প্রস্তাবটি প্রধান শিক্ষক কর্তৃক বাতিল করা হয়েছে
                  </h3>
                  <p className="text-xs text-rose-900 font-semibold mt-1">
                    বাতিলের কারণ: {myRejectedSubmission.rejectionReason || 'তথ্য অসম্পূর্ণ বা নথির সাথে অমিল।'}
                  </p>
                  <p className="text-[11px] text-rose-700 mt-0.5">
                    পূর্ববর্তী অনুমোদিত তথ্য অক্ষুণ্ণ রয়েছে। প্রয়োজনীয় তথ্য সংশোধন করে পুনরায় আবেদন জমা দিতে পারেন।
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  if (currentRole === 'teacher') {
                    setEditTeacherForm(myTeacher);
                    setIsEditingTeacher(true);
                  } else if (currentRole === 'student') {
                    setEditStudentForm(myStudent);
                    setIsEditingStudent(true);
                  } else if (currentRole === 'staff') {
                    setEditStaffForm(myStaff);
                    setIsEditingStaff(true);
                  }
                }}
                className="px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold whitespace-nowrap shadow-sm"
              >
                সংশোধন করে পুনরায় জমা দিন
              </button>
            </div>
          )}

          {/* Self Profile View Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-emerald-100 border-2 border-emerald-600 flex items-center justify-center text-emerald-800 text-2xl font-black font-serif overflow-hidden">
                  {currentRole === 'teacher' && myTeacher?.photoUrl ? (
                    <img src={myTeacher.photoUrl} alt="Teacher" className="w-full h-full object-cover" />
                  ) : currentRole === 'student' && myStudent?.photoUrl ? (
                    <img src={myStudent.photoUrl} alt="Student" className="w-full h-full object-cover" />
                  ) : (
                    <span>{(currentRole === 'teacher' ? myTeacher?.nameBangla : myStudent?.nameBangla)?.charAt(0)}</span>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-black text-slate-900">
                      {currentRole === 'teacher'
                        ? myTeacher?.nameBangla
                        : currentRole === 'student'
                        ? myStudent?.nameBangla
                        : currentRole === 'staff'
                        ? myStaff?.nameBangla
                        : myGuardian?.nameBangla}
                    </h2>
                    <span className="text-[11px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                      অফিশিয়াল অনুমোদিত প্রোফাইল
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {currentRole === 'teacher'
                      ? `${myTeacher?.designation} • ${myTeacher?.employeeId}`
                      : currentRole === 'student'
                      ? `${myStudent?.classId.replace('class_', 'শ্রেণি ')} • শাখা: ${myStudent?.section} • রোল: ${myStudent?.rollNo}`
                      : currentRole === 'staff'
                      ? `${myStaff?.designation} • ${myStaff?.employeeId}`
                      : `অভিভাবক • শিক্ষার্থী: ${myGuardian?.studentNameBangla}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (currentRole === 'teacher') {
                      setEditTeacherForm(myTeacher);
                      setIsEditingTeacher(true);
                    } else if (currentRole === 'student') {
                      setEditStudentForm(myStudent);
                      setIsEditingStudent(true);
                    } else if (currentRole === 'staff') {
                      setEditStaffForm(myStaff);
                      setIsEditingStaff(true);
                    } else if (currentRole === 'guardian') {
                      setEditGuardianForm(myGuardian);
                      setIsEditingGuardian(true);
                    }
                  }}
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                >
                  <Edit className="w-3.5 h-3.5" /> তথ্য সম্পাদনা করুন
                </button>

                <button
                  onClick={() => {
                    if (currentRole === 'teacher') setPrintProfileData({ type: 'teacher', data: myTeacher });
                    else if (currentRole === 'student') setPrintProfileData({ type: 'student', data: myStudent });
                    else if (currentRole === 'staff') setPrintProfileData({ type: 'staff', data: myStaff });
                  }}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> বায়োডাটা প্রিন্ট
                </button>
              </div>
            </div>

            {/* Profile Fields Display */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <div className="text-[11px] text-slate-500 font-bold">মোবাইল নম্বর</div>
                <div className="font-mono font-bold text-slate-900">
                  {currentRole === 'teacher' ? myTeacher?.mobile : currentRole === 'student' ? myStudent?.mobile : myStaff?.mobile}
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <div className="text-[11px] text-slate-500 font-bold">ইমেইল ঠিকানা</div>
                <div className="font-bold text-slate-900">
                  {currentRole === 'teacher' ? myTeacher?.email || 'N/A' : myStaff?.email || 'N/A'}
                </div>
              </div>

              {currentRole === 'student' ? (
                <>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">ডিজিটাল জন্ম নিবন্ধন সনদ নম্বর</div>
                    <div className="font-mono font-bold text-slate-900">{myStudent?.birthRegNo || 'আপলোড বাকি'}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">পিতার জাতীয় পরিচয়পত্র (Father NID)</div>
                    <div className="font-mono font-bold text-slate-900">{myStudent?.fatherNid || '19827718910001234'}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">মাতার জাতীয় পরিচয়পত্র (Mother NID)</div>
                    <div className="font-mono font-bold text-slate-900">{myStudent?.motherNid || '19857718910002244'}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">রক্তের গ্রুপ ও জন্ম তারিখ</div>
                    <div className="font-bold text-slate-900">{myStudent?.bloodGroup || 'B+'} • {myStudent?.dob}</div>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">জাতীয় পরিচয়পত্র নম্বর (NID)</div>
                    <div className="font-mono font-bold text-slate-900">
                      {currentRole === 'teacher' ? myTeacher?.nidNo || '19907718910004567' : myStaff?.nidNo}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">শিক্ষাগত যোগ্যতা ও সনদ</div>
                    <div className="font-bold text-slate-900">
                      {currentRole === 'teacher' ? myTeacher?.qualification || myTeacher?.qualifications : myStaff?.education}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">যোগদানের তারিখ ও বেতন স্কেল</div>
                    <div className="font-bold text-slate-900">
                      {currentRole === 'teacher' ? myTeacher?.joiningDate : myStaff?.joiningDate}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* User Documents Section */}
            <div className="border-t border-slate-200 pt-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FileCheck className="w-4 h-4 text-emerald-700" /> আমার সংরক্ষিত নথিপত্র ও সনদপত্রসমূহ
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {currentRole === 'student'
                      ? 'ডিজিটাল জন্ম নিবন্ধন, পিতার এনআইডি, মাতার এনআইডি ও প্রশংসাপত্র'
                      : 'এসএসসি, এইচএসসি, অনার্স, মাস্টার্স, প্রশিক্ষণ, এনআইডি ও ডিজিটাল স্বাক্ষর'}
                  </p>
                </div>
                <button
                  onClick={() => {
                    const target =
                      currentRole === 'teacher'
                        ? { id: myTeacher.id, role: 'teacher' as UserRole, name: myTeacher.nameBangla, identifier: myTeacher.employeeId }
                        : currentRole === 'student'
                        ? { id: myStudent.id, role: 'student' as UserRole, name: myStudent.nameBangla, identifier: `রোল ${myStudent.rollNo}` }
                        : { id: myStaff.id, role: 'staff' as UserRole, name: myStaff.nameBangla, identifier: myStaff.employeeId };
                    openUploadModalFor(target);
                  }}
                  className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" /> নতুন নথি আপলোড করুন
                </button>
              </div>

              {/* Document List */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {managedDocuments
                  .filter((d) => d.userId === (currentRole === 'teacher' ? myTeacher.id : myStudent.id))
                  .map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 hover:border-emerald-300 transition-colors flex flex-col justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              doc.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : doc.status === 'pending'
                                ? 'bg-amber-100 text-amber-800 animate-pulse'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {doc.status === 'approved'
                              ? '✓ অনুমোদিত (Approved)'
                              : doc.status === 'pending'
                              ? '⏳ অপেক্ষমান (Pending Approval)'
                              : '✕ বাতিল (Rejected)'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">v{doc.version}</span>
                        </div>

                        <h4 className="font-bold text-slate-900 mt-2 line-clamp-2">{doc.title}</h4>
                        <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                          {categoryLabels[doc.category] || doc.category}
                        </p>
                        <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-2">
                          <span>{doc.fileName}</span>
                          <span>•</span>
                          <span>{formatFileSize(doc.fileSize)}</span>
                        </div>

                        {doc.rejectionReason && (
                          <div className="mt-2 p-2 bg-rose-50 border border-rose-200 rounded text-[11px] text-rose-800">
                            <strong>বাতিলের কারণ:</strong> {doc.rejectionReason}
                          </div>
                        )}
                        {doc.correctionNotes && (
                          <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-900">
                            <strong>নির্দেশনা:</strong> {doc.correctionNotes}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-[11px]">
                        <button
                          onClick={() => setPreviewDoc(doc)}
                          className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" /> প্রিভিউ
                        </button>
                        <a
                          href={doc.fileUrl}
                          download={doc.fileName}
                          className="text-blue-700 hover:text-blue-800 font-bold flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" /> ডাউনলোড
                        </a>
                        <button
                          onClick={() => {
                            const target =
                              currentRole === 'teacher'
                                ? { id: myTeacher.id, role: 'teacher' as UserRole, name: myTeacher.nameBangla }
                                : { id: myStudent.id, role: 'student' as UserRole, name: myStudent.nameBangla };
                            openUploadModalFor(target, doc.id);
                          }}
                          className="text-amber-700 hover:text-amber-800 font-bold flex items-center gap-1"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> প্রতিস্থাপন
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. HEADTEACHER TAB 1: ALL PROFILES DIRECTORY */}
      {isHeadteacher && headTab === 'all_profiles' && (
        <div className="space-y-4">
          {/* Sub-tabs: Teachers, Students, Staff, Guardians */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setProfileCategory('teachers')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  profileCategory === 'teachers'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" /> শিক্ষকবৃন্দ ({teachers.length})
              </button>
              <button
                onClick={() => setProfileCategory('students')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  profileCategory === 'students'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" /> শিক্ষার্থীবৃন্দ ({students.length})
              </button>
              <button
                onClick={() => setProfileCategory('staff')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  profileCategory === 'staff'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building className="w-3.5 h-3.5" /> কর্মকর্তা-কর্মচারী ({staffMembers.length})
              </button>
              <button
                onClick={() => setProfileCategory('guardians')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  profileCategory === 'guardians'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" /> অভিভাবকবৃন্দ ({guardianProfiles.length})
              </button>
            </div>

            {/* Search & Class Filter */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="নাম, আইডি, মোবাইল বা রোল খুঁজুন..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {profileCategory === 'students' && (
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                >
                  <option value="all">সকল শ্রেণি</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBangla}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* TEACHERS LIST */}
          {profileCategory === 'teachers' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTeachers.map((tch) => {
                const userDocs = managedDocuments.filter((d) => d.userId === tch.id && d.status === 'approved');
                const hasPending = pendingProfileSubmissions.some((s) => s.userId === tch.id && s.status === 'pending');
                return (
                  <div
                    key={tch.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800 font-bold text-lg overflow-hidden">
                          {tch.photoUrl ? (
                            <img src={tch.photoUrl} alt={tch.nameBangla} className="w-full h-full object-cover" />
                          ) : (
                            tch.nameBangla.charAt(0)
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-bold text-slate-900">{tch.nameBangla}</h3>
                            {hasPending && (
                              <span className="text-[9px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.2 rounded">
                                পেন্ডিং ড্রাফট
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500">{tch.designation}</p>
                          <span className="text-[10px] font-mono text-emerald-700 font-bold">{tch.employeeId}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-xl space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">মোবাইল:</span>
                        <span className="font-mono font-bold text-slate-800">{tch.mobile}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">যোগ্যতা:</span>
                        <span className="font-semibold text-slate-800 truncate max-w-[170px]">
                          {tch.qualification || tch.qualifications || 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">অনুমোদিত নথি:</span>
                        <span className="font-bold text-emerald-700">{userDocs.length} টি সংরক্ষিত</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <button
                        onClick={() => {
                          setSelectedTeacher(tch);
                          setEditTeacherForm(tch);
                          setIsEditingTeacher(true);
                        }}
                        className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                      >
                        <Edit className="w-3.5 h-3.5" /> প্রোফাইল সম্পাদনা
                      </button>
                      <button
                        onClick={() =>
                          openUploadModalFor({
                            id: tch.id,
                            role: 'teacher',
                            name: tch.nameBangla,
                            identifier: tch.employeeId,
                          })
                        }
                        className="text-blue-700 hover:text-blue-800 font-bold flex items-center gap-1"
                      >
                        <Upload className="w-3.5 h-3.5" /> নথি আপলোড
                      </button>
                      <button
                        onClick={() => setPrintProfileData({ type: 'teacher', data: tch })}
                        className="text-slate-600 hover:text-slate-800 font-bold flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" /> প্রিন্ট
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* STUDENTS LIST */}
          {profileCategory === 'students' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStudents.map((std) => {
                const userDocs = managedDocuments.filter((d) => d.userId === std.id && d.status === 'approved');
                const hasPending = pendingProfileSubmissions.some((s) => s.userId === std.id && s.status === 'pending');
                return (
                  <div
                    key={std.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-800 font-bold text-lg overflow-hidden">
                          {std.photoUrl ? (
                            <img src={std.photoUrl} alt={std.nameBangla} className="w-full h-full object-cover" />
                          ) : (
                            std.nameBangla.charAt(0)
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-bold text-slate-900">{std.nameBangla}</h3>
                            {hasPending && (
                              <span className="text-[9px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.2 rounded">
                                পেন্ডিং
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 font-semibold">
                            {std.classId.replace('class_', 'শ্রেণি ')} • শাখা: {std.section}
                          </p>
                          <span className="text-[10px] font-mono text-blue-700 font-black">রোল: {std.rollNo}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-xl space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">পিতা:</span>
                        <span className="font-medium text-slate-800 truncate max-w-[180px]">{std.fatherName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">জন্ম নিবন্ধন:</span>
                        <span className="font-mono text-slate-800 font-bold">{std.birthRegNo || 'আপলোড বাকি'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">সংরক্ষিত নথি:</span>
                        <span className="font-bold text-blue-700">{userDocs.length} টি সনদ</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <button
                        onClick={() => {
                          setSelectedStudent(std);
                          setEditStudentForm(std);
                          setIsEditingStudent(true);
                        }}
                        className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                      >
                        <Edit className="w-3.5 h-3.5" /> প্রোফাইল
                      </button>
                      <button
                        onClick={() =>
                          openUploadModalFor({
                            id: std.id,
                            role: 'student',
                            name: std.nameBangla,
                            identifier: `রোল ${std.rollNo}`,
                          })
                        }
                        className="text-blue-700 hover:text-blue-800 font-bold flex items-center gap-1"
                      >
                        <Upload className="w-3.5 h-3.5" /> নথি
                      </button>
                      <button
                        onClick={() => setPrintProfileData({ type: 'student', data: std })}
                        className="text-slate-600 hover:text-slate-800 font-bold flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" /> প্রিন্ট
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* STAFF MEMBERS LIST */}
          {profileCategory === 'staff' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStaff.map((stf) => (
                <div
                  key={stf.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition space-y-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-800 font-bold text-lg overflow-hidden">
                      {stf.photoUrl ? (
                        <img src={stf.photoUrl} alt={stf.nameBangla} className="w-full h-full object-cover" />
                      ) : (
                        stf.nameBangla.charAt(0)
                      )}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">{stf.nameBangla}</h3>
                      <p className="text-[11px] text-slate-500">{stf.designation}</p>
                      <span className="text-[10px] font-mono text-indigo-700 font-bold">{stf.employeeId}</span>
                    </div>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">মোবাইল:</span>
                      <span className="font-mono font-bold text-slate-800">{stf.mobile}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">এনআইডি:</span>
                      <span className="font-mono text-slate-800">{stf.nidNo || 'আপলোড বাকি'}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <button
                      onClick={() => {
                        setSelectedStaff(stf);
                        setEditStaffForm(stf);
                        setIsEditingStaff(true);
                      }}
                      className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                    >
                      <Edit className="w-3.5 h-3.5" /> সম্পাদনা
                    </button>
                    <button
                      onClick={() =>
                        openUploadModalFor({
                          id: stf.id,
                          role: 'staff',
                          name: stf.nameBangla,
                          identifier: stf.employeeId,
                        })
                      }
                      className="text-blue-700 hover:text-blue-800 font-bold flex items-center gap-1"
                    >
                      <Upload className="w-3.5 h-3.5" /> নথি
                    </button>
                    <button
                      onClick={() => setPrintProfileData({ type: 'staff', data: stf })}
                      className="text-slate-600 hover:text-slate-800 font-bold flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" /> প্রিন্ট
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* GUARDIANS LIST */}
          {profileCategory === 'guardians' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredGuardians.map((g) => (
                <div
                  key={g.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition space-y-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-800 font-bold text-lg">
                      {g.nameBangla.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">{g.nameBangla}</h3>
                      <p className="text-[11px] text-purple-700 font-semibold">শিক্ষার্থী: {g.studentNameBangla}</p>
                      <span className="text-[10px] text-slate-500">{g.occupation}</span>
                    </div>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">মোবাইল:</span>
                      <span className="font-mono font-bold text-slate-800">{g.mobile}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">এনআইডি:</span>
                      <span className="font-mono text-slate-800">{g.nidNo}</span>
                    </div>
                    <div className="text-slate-600 truncate">{g.address}</div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <button
                      onClick={() => {
                        setSelectedGuardian(g);
                        setEditGuardianForm(g);
                        setIsEditingGuardian(true);
                      }}
                      className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                    >
                      <Edit className="w-3.5 h-3.5" /> তথ্য সম্পাদনা
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. HEADTEACHER TAB 2: PROFILE & DOCUMENT APPROVAL DASHBOARD */}
      {isHeadteacher && headTab === 'approval_dashboard' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-700" />
                  প্রধান শিক্ষক অনুমোদন ড্যাশবোর্ড (Profile & Document Approval)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  শিক্ষক, শিক্ষার্থী ও কর্মচারীদের প্রস্তাবিত প্রোফাইল পরিবর্তন এবং আপলোডকৃত নথিপত্র পর্যালোচনা ও অনুমোদন
                </p>
              </div>
              <span className="px-3 py-1 bg-amber-100 text-amber-900 rounded-full text-xs font-bold">
                মোট {totalPendingCount}টি অপেক্ষমান আবেদন
              </span>
            </div>

            {/* A. Pending Profile Submissions Queue */}
            <div className="space-y-3">
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-700" />
                ১. প্রোফাইল তথ্য পরিবর্তনের আবেদন ({pendingProfilesCount}টি)
              </h3>

              {pendingProfilesCount === 0 ? (
                <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                  বর্তমানে কোনো প্রোফাইল সম্পাদনার আবেদন অপেক্ষমান নেই।
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingProfileSubmissions
                    .filter((s) => s.status === 'pending')
                    .map((sub) => (
                      <div
                        key={sub.id}
                        className="p-4 bg-amber-50/50 rounded-xl border border-amber-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900">{sub.userNameBangla}</span>
                            <span className="px-2 py-0.5 bg-amber-200 text-amber-900 rounded text-[10px] font-bold uppercase">
                              {sub.userRole}
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono">
                              তারিখ: {sub.submittedAt.slice(0, 10)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 font-semibold">
                            আবেদনকারী: {sub.submittedBy} • শনাক্তকারী: {sub.userIdentifier}
                          </p>
                          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                            <span className="font-bold text-amber-900">পরিবর্তিত ফিল্ডসমূহ:</span>
                            {sub.changedFields.map((f) => (
                              <span key={f} className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded font-mono">
                                {fieldLabels[f] || f}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 w-full md:w-auto">
                          <button
                            onClick={() => setReviewSubmission(sub)}
                            className="flex-1 md:flex-initial px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-bold transition flex items-center justify-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> ডিটেইল ও ডিআইএফএফ দেখুন
                          </button>
                          <button
                            onClick={async () => {
                              const res = await approveProfileSubmission(sub.id);
                              alert(res.message);
                            }}
                            className="flex-1 md:flex-initial px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold transition flex items-center justify-center gap-1 shadow-sm"
                          >
                            <Check className="w-3.5 h-3.5" /> অনুমোদন
                          </button>
                          <button
                            onClick={() => {
                              setRejectionModalSubmission(sub);
                              setRejectionReasonText('');
                            }}
                            className="flex-1 md:flex-initial px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-bold transition flex items-center justify-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" /> বাতিল
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* B. Pending Documents Queue */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-emerald-700" />
                ২. আপলোডকৃত নতুন নথিপত্র ও সনদপত্রের আবেদন ({pendingDocsCount}টি)
              </h3>

              {pendingDocsCount === 0 ? (
                <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                  বর্তমানে কোনো নথিপত্র অনুমোদনের অপেক্ষায় নেই।
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {managedDocuments
                    .filter((d) => d.status === 'pending')
                    .map((doc) => (
                      <div
                        key={doc.id}
                        className="p-4 bg-amber-50/60 rounded-xl border border-amber-300 flex flex-col justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="px-2 py-0.5 bg-amber-200 text-amber-900 rounded text-[10px] font-bold">
                              {categoryLabels[doc.category] || doc.category}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">{doc.uploadDate}</span>
                          </div>
                          <h4 className="font-bold text-slate-900 text-sm mt-1.5">{doc.title}</h4>
                          <p className="text-[11px] text-slate-700 mt-0.5">
                            ব্যবহারকারী: <strong>{doc.userNameBangla}</strong> ({doc.userRole})
                          </p>
                          <div className="text-[10px] text-slate-500 mt-1">
                            ফাইল: {doc.fileName} ({formatFileSize(doc.fileSize)})
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-amber-200 pt-2.5">
                          <button
                            onClick={() => setPreviewDoc(doc)}
                            className="text-slate-800 hover:text-black font-bold flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> প্রিভিউ
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={async () => {
                                const res = await approveDocument(doc.id);
                                alert(res.message);
                              }}
                              className="px-2.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold text-[11px]"
                            >
                              অনুমোদন
                            </button>
                            <button
                              onClick={() => {
                                setReviewDocItem(doc);
                                setDocRejectionReasonText('');
                              }}
                              className="px-2.5 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-bold text-[11px]"
                            >
                              বাতিল
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. HEADTEACHER TAB 3: CENTRAL DOCUMENT VAULT */}
      {isHeadteacher && headTab === 'document_vault' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap flex-1">
              {/* Category Filter */}
              <select
                value={selectedDocCategory}
                onChange={(e) => setSelectedDocCategory(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
              >
                <option value="all">সকল ক্যাটাগরি ({managedDocuments.length})</option>
                <option value="ssc_certificate">এসএসসি সনদ</option>
                <option value="hsc_certificate">এইচএসসি সনদ</option>
                <option value="honours_certificate">স্নাতক/সম্মান সনদ</option>
                <option value="masters_certificate">মাস্টার্স সনদ</option>
                <option value="training_certificate">প্রশিক্ষণ সনদ</option>
                <option value="nid">জাতীয় পরিচয়পত্র (NID)</option>
                <option value="birth_certificate">জন্ম নিবন্ধন সনদ</option>
                <option value="father_nid">পিতার এনআইডি</option>
                <option value="mother_nid">মাতার এনআইডি</option>
                <option value="signature">ডিজিটাল স্বাক্ষর</option>
              </select>

              {/* Status Filter */}
              <select
                value={selectedDocStatus}
                onChange={(e) => setSelectedDocStatus(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
              >
                <option value="all">সকল স্ট্যাটাস</option>
                <option value="approved">অনুমোদিত (Approved)</option>
                <option value="pending">অপেক্ষমান (Pending)</option>
                <option value="rejected">বাতিলকৃত (Rejected)</option>
              </select>

              {/* Role Filter */}
              <select
                value={selectedRoleFilter}
                onChange={(e) => setSelectedRoleFilter(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
              >
                <option value="all">সকল ভূমিকা</option>
                <option value="teachers">শিক্ষক</option>
                <option value="students">শিক্ষার্থী</option>
                <option value="staff">কর্মচারী</option>
              </select>
            </div>

            <button
              onClick={() =>
                openUploadModalFor({
                  id: 't-1',
                  role: 'headteacher',
                  name: 'মোঃ সোহেল রানা (প্রধান শিক্ষক)',
                  identifier: 'CCS-HT-001',
                })
              }
              className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Upload className="w-3.5 h-3.5" /> প্রাতিষ্ঠানিক নথি সংরক্ষণ
            </button>
          </div>

          {/* Documents Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredManagedDocs.map((doc) => (
              <div
                key={doc.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        doc.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : doc.status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {doc.status === 'approved'
                        ? '✓ অনুমোদিত'
                        : doc.status === 'pending'
                        ? '⏳ অপেক্ষমান'
                        : '✕ বাতিলকৃত'}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">v{doc.version}</span>
                  </div>

                  <h3 className="font-bold text-slate-900 text-sm mt-2">{doc.title}</h3>
                  <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                    {categoryLabels[doc.category] || doc.category}
                  </p>
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-100 mt-2 space-y-0.5 text-[10px] text-slate-600">
                    <div>
                      ব্যবহারকারী: <strong>{doc.userNameBangla}</strong> ({doc.userRole})
                    </div>
                    <div>ফাইল: {doc.fileName}</div>
                    <div className="flex justify-between">
                      <span>আকার: {formatFileSize(doc.fileSize)}</span>
                      <span>আপলোড: {doc.uploadDate}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <button
                    onClick={() => setPreviewDoc(doc)}
                    className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> প্রিভিউ
                  </button>
                  <a
                    href={doc.fileUrl}
                    download={doc.fileName}
                    className="text-blue-700 hover:text-blue-800 font-bold flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> ডাউনলোড
                  </a>
                  <button
                    onClick={() => setDeleteDocConfirm(doc)}
                    className="text-rose-600 hover:text-rose-800 font-bold flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> মুছুন
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. HEADTEACHER TAB 4: MISSING DOCUMENTS AUDIT REPORT */}
      {isHeadteacher && headTab === 'missing_audit' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-500" />
                  অনুপস্থিত নথিপত্র নিরীক্ষা রিপোর্ট (Missing Documents Audit)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  যেসব শিক্ষার্থী ও শিক্ষকের ডিজিটাল জন্ম নিবন্ধন, এনআইডি বা শিক্ষাগত সনদ এখনও জমা পড়েনি তাদের তালিকা
                </p>
              </div>
              <span className="px-3 py-1 bg-rose-100 text-rose-800 font-bold rounded-full text-xs">
                মোট {missingDocumentsReport.totalCount} জনের নথি অসম্পূর্ণ
              </span>
            </div>

            {/* Missing Student Documents */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-blue-700" />
                শিক্ষার্থীদের অনুপস্থিত নথিপত্র ({missingDocumentsReport.students.length} জন)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {missingDocumentsReport.students.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{item.name}</div>
                      <div className="text-[11px] text-slate-500">{item.identifier}</div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        {item.missing.map((m) => (
                          <span key={m} className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded text-[10px] font-bold">
                            ✕ {m}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        openUploadModalFor({
                          id: item.id,
                          role: 'student',
                          name: item.name,
                          identifier: item.identifier,
                        })
                      }
                      className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold text-[11px] whitespace-nowrap shadow-sm"
                    >
                      এখনই আপলোড
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Missing Teacher Documents */}
            <div className="space-y-2 pt-4 border-t border-slate-200">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-emerald-700" />
                শিক্ষকদের অনুপস্থিত নথিপত্র ({missingDocumentsReport.teachers.length} জন)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {missingDocumentsReport.teachers.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{item.name}</div>
                      <div className="text-[11px] text-slate-500">{item.identifier}</div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        {item.missing.map((m) => (
                          <span key={m} className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded text-[10px] font-bold">
                            ✕ {m}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        openUploadModalFor({
                          id: item.id,
                          role: 'teacher',
                          name: item.name,
                          identifier: item.identifier,
                        })
                      }
                      className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold text-[11px] whitespace-nowrap shadow-sm"
                    >
                      আপলোড করুন
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. HEADTEACHER TAB 5: AUDIT & HISTORY LOG */}
      {isHeadteacher && headTab === 'history_log' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="border-b pb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-emerald-700" />
              প্রোফাইল ও নথিপত্র অনুমোদন ও পরিবর্তন লগ (Audit Trail)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              কার দ্বারা, কোন তারিখে কোন তথ্য অনুমোদিত বা বাতিল করা হয়েছে তার প্রাতিষ্ঠানিক অডিট রেকর্ড
            </p>
          </div>

          <div className="space-y-3">
            {pendingProfileSubmissions.map((sub) => (
              <div key={sub.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    {sub.userNameBangla} ({sub.userRole})
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      sub.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : sub.status === 'pending'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {sub.status === 'approved'
                      ? 'অনুমোদিত'
                      : sub.status === 'pending'
                      ? 'অপেক্ষমান'
                      : 'বাতিলকৃত'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  জমা: {sub.submittedAt.slice(0, 10)} {sub.submittedAt.slice(11, 19)} • আবেদনকারী: {sub.submittedBy}
                </div>
                {sub.reviewedAt && (
                  <div className="text-[11px] text-emerald-800 font-semibold">
                    অনুমোদনকারী: {sub.reviewedByName || 'প্রধান শিক্ষক'} ({sub.reviewedAt.slice(0, 10)})
                  </div>
                )}
                {sub.rejectionReason && (
                  <div className="text-[11px] text-rose-700 font-semibold">
                    বাতিলের কারণ: {sub.rejectionReason}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ---------------- MODALS & POPUPS ---------------- */}

      {/* A. DIFF COMPARISON REVIEW MODAL (HEADTEACHER REVIEW) */}
      {reviewSubmission && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 to-emerald-950 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">প্রোফাইল পরিবর্তন প্রস্তাব পর্যালোচনা ও ডিআইএফএফ (Diff Review)</h3>
                <p className="text-xs text-emerald-200 mt-0.5">
                  {reviewSubmission.userNameBangla} ({reviewSubmission.userRole}) • {reviewSubmission.userIdentifier}
                </p>
              </div>
              <button
                onClick={() => setReviewSubmission(null)}
                className="p-1 hover:bg-white/20 rounded-lg text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-950">
                <strong>মনোযোগ দিন:</strong> অনুমোদন না দেওয়া পর্যন্ত পূর্ববর্তী অনুমোদিত তথ্য অপরিবর্তিত থাকবে।
                অনুমোদন দিলে নতুন তথ্য অফিশিয়াল প্রোফাইলে প্রকাশিত হবে।
              </div>

              {/* Side-by-Side Diff Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 text-[11px] text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">ফিল্ড / তথ্যের ধরন</th>
                      <th className="p-2.5">পূর্বের অনুমোদিত তথ্য</th>
                      <th className="p-2.5 text-emerald-800">প্রস্তাবিত নতুন তথ্য</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reviewSubmission.changedFields.map((field) => {
                      const oldVal = reviewSubmission.originalData[field] ?? '—';
                      const newVal = reviewSubmission.proposedData[field] ?? '—';
                      return (
                        <tr key={field} className="hover:bg-slate-50/50">
                          <td className="p-2.5 font-bold text-slate-800">
                            {fieldLabels[field] || field}
                          </td>
                          <td className="p-2.5 text-slate-500 line-through">
                            {typeof oldVal === 'object' ? JSON.stringify(oldVal) : String(oldVal)}
                          </td>
                          <td className="p-2.5 font-bold text-emerald-800 bg-emerald-50/50">
                            {typeof newVal === 'object' ? JSON.stringify(newVal) : String(newVal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Actions */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 text-xs">
              <button
                onClick={() => setReviewSubmission(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold"
              >
                বন্ধ করুন
              </button>
              {reviewSubmission.status === 'pending' && isHeadteacher && (
                <>
                  <button
                    onClick={() => {
                      const sub = reviewSubmission;
                      setReviewSubmission(null);
                      setRejectionModalSubmission(sub);
                    }}
                    className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-bold flex items-center gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" /> প্রত্যাখ্যান করুন
                  </button>
                  <button
                    onClick={async () => {
                      const res = await approveProfileSubmission(reviewSubmission.id);
                      alert(res.message);
                      setReviewSubmission(null);
                    }}
                    className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-sm"
                  >
                    <Check className="w-3.5 h-3.5" /> অনুমোদন ও প্রকাশ করুন
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* B. PROFILE REJECTION MODAL (WITH MANDATORY REASON) */}
      {rejectionModalSubmission && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5 text-rose-700">
                <AlertCircle className="w-4 h-4" /> প্রোফাইল প্রস্তাব প্রত্যাখ্যানের কারণ
              </h3>
              <button
                onClick={() => setRejectionModalSubmission(null)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-slate-600">
              <strong>{rejectionModalSubmission.userNameBangla}</strong>-এর আবেদন বাতিল করার কারণ উল্লেখ করুন। এই কারণটি
              ব্যবহারকারীর ড্যাশবোর্ডে প্রদর্শিত হবে যাতে তিনি তথ্য সংশোধন করতে পারেন।
            </p>

            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 block">বাতিলের সুনির্দিষ্ট কারণ (আবশ্যক):</label>
              <textarea
                rows={3}
                value={rejectionReasonText}
                onChange={(e) => setRejectionReasonText(e.target.value)}
                placeholder="উদাহরণ: সংযুক্ত জন্ম নিবন্ধনের সাথে নামের বানানের অমিল রয়েছে / প্রয়োজনীয় সনদপত্র অস্পষ্ট..."
                className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setRejectionModalSubmission(null)}
                className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold"
              >
                বাতিল
              </button>
              <button
                onClick={async () => {
                  if (!rejectionReasonText.trim()) {
                    alert('অনুগ্রহ করে বাতিলের সুনির্দিষ্ট কারণ লিখুন।');
                    return;
                  }
                  const res = await rejectProfileSubmission(
                    rejectionModalSubmission.id,
                    rejectionReasonText.trim()
                  );
                  alert(res.message);
                  setRejectionModalSubmission(null);
                }}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-bold shadow-sm"
              >
                প্রত্যাখ্যান নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* C. DOCUMENT REJECTION MODAL */}
      {reviewDocItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-sm text-slate-900 text-rose-700 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> নথিপত্র বাতিলের কারণ
              </h3>
              <button
                onClick={() => setReviewDocItem(null)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-slate-600">
              <strong>"{reviewDocItem.title}"</strong> নথিটি বাতিল করার কারণ লিখুন:
            </p>

            <textarea
              rows={3}
              value={docRejectionReasonText}
              onChange={(e) => setDocRejectionReasonText(e.target.value)}
              placeholder="উদাহরণ: স্ক্যান কপি অস্পষ্ট / এনআইডি কার্ডের পেছনের অংশ সংযুক্ত নেই..."
              className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none"
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setReviewDocItem(null)}
                className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold"
              >
                বাতিল
              </button>
              <button
                onClick={async () => {
                  if (!docRejectionReasonText.trim()) {
                    alert('বাতিলের কারণ উল্লেখ করা আবশ্যক।');
                    return;
                  }
                  const res = await rejectDocument(reviewDocItem.id, docRejectionReasonText.trim());
                  alert(res.message);
                  setReviewDocItem(null);
                }}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-bold shadow-sm"
              >
                বাতিল নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* D. DOCUMENT UPLOAD MODAL */}
      {showUploadModal && uploadTargetUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Upload className="w-4 h-4 text-emerald-700" />
                  নথিপত্র আপলোড ও আর্কাইভিং
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  প্রাপক: <strong>{uploadTargetUser.name}</strong> ({uploadTargetUser.role})
                </p>
              </div>
              <button
                onClick={() => setShowUploadModal(false)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {uploadMessage && (
              <div
                className={`p-3 rounded-xl border font-semibold ${
                  uploadMessage.type === 'success'
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                    : 'bg-rose-50 text-rose-900 border-rose-300'
                }`}
              >
                {uploadMessage.text}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">নথিপত্রের শিরোনাম (Title):</label>
                <input
                  type="text"
                  placeholder="যেমন: এম.এসসি পদার্থবিজ্ঞান সনদ / ডিজিটাল জন্ম নিবন্ধন / এসএসসি মার্কশিট"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="w-full p-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">ডকুমেন্ট ক্যাটাগরি (Category):</label>
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
                  className="w-full p-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none font-bold"
                >
                  {uploadTargetUser.role === 'student' ? (
                    <>
                      <option value="birth_certificate">ডিজিটাল জন্ম নিবন্ধন সনদপত্র (Birth Certificate)</option>
                      <option value="father_nid">পিতার জাতীয় পরিচয়পত্র (Father's NID)</option>
                      <option value="mother_nid">মাতার জাতীয় পরিচয়পত্র (Mother's NID)</option>
                      <option value="other_education">পূর্ববর্তী বিদ্যালয়ের প্রশংসাপত্র / রিপোর্ট কার্ড</option>
                      <option value="other">অন্যান্য নথি</option>
                    </>
                  ) : (
                    <>
                      <option value="nid">জাতীয় পরিচয়পত্র (NID Smart Card)</option>
                      <option value="birth_certificate">জন্ম নিবন্ধন সনদপত্র</option>
                      <option value="ssc_certificate">এসএসসি সনদপত্র (SSC Certificate)</option>
                      <option value="hsc_certificate">এইচএসসি সনদপত্র (HSC Certificate)</option>
                      <option value="honours_certificate">স্নাতক/সম্মান সনদপত্র (Honours Degree)</option>
                      <option value="masters_certificate">স্নাতকোত্তর সনদপত্র (Master's Degree)</option>
                      <option value="training_certificate">প্রশিক্ষণ সনদপত্র (বি.এড/নায়েম/আইসিটি)</option>
                      <option value="experience_certificate">অভিজ্ঞতা সনদপত্র</option>
                      <option value="signature">ডিজিটাল স্বাক্ষর (Signature Image)</option>
                      <option value="other">অন্যান্য সনদপত্র</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  ফাইল নির্বাচন করুন (PDF, JPG, JPEG, PNG - সর্বোচ্চ 10MB):
                </label>
                <input
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/jpg,image/webp"
                  onChange={handleFileChange}
                  className="w-full p-2 text-xs border border-dashed border-slate-300 rounded-xl bg-slate-50 cursor-pointer"
                />
                {docFile && (
                  <div className="mt-1.5 p-2 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between">
                    <span className="font-bold text-emerald-900 truncate">{docFile.name}</span>
                    <span className="text-[10px] text-emerald-700 font-mono">{formatFileSize(docFile.size)}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                onClick={() => setShowUploadModal(false)}
                className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold"
              >
                বাতিল
              </button>
              <button
                onClick={handleExecuteUpload}
                disabled={uploading || !docFile}
                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> সংরক্ষণ হচ্ছে...
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" /> স্থায়ীভাবে আপলোড ও সংরক্ষণ
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* E. DOCUMENT PREVIEW MODAL */}
      {previewDoc && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm truncate max-w-md">{previewDoc.title}</h3>
                <p className="text-[11px] text-emerald-300 mt-0.5">
                  ব্যবহারকারী: {previewDoc.userNameBangla} ({previewDoc.userRole}) • {previewDoc.fileName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.fileUrl}
                  download={previewDoc.fileName}
                  className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> ডাউনলোড
                </a>
                <button
                  onClick={() => setPreviewDoc(null)}
                  className="p-1 hover:bg-white/20 rounded-lg text-white transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 p-4 bg-slate-100 overflow-auto flex items-center justify-center min-h-[350px]">
              {previewDoc.mimeType === 'application/pdf' ? (
                <div className="w-full h-[550px] bg-white rounded-xl shadow border border-slate-200 overflow-hidden">
                  <iframe
                    src={previewDoc.fileUrl}
                    title={previewDoc.title}
                    className="w-full h-full border-0"
                  />
                </div>
              ) : (
                <img
                  src={previewDoc.fileUrl}
                  alt={previewDoc.title}
                  className="max-h-[550px] max-w-full rounded-xl object-contain shadow border border-slate-200"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* F. PRINT PROFILE MODAL (OFFICIAL BIODATA) */}
      {printProfileData && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 text-xs">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between no-print">
              <h3 className="font-bold text-sm">অফিসিয়াল বায়োডাটা প্রিন্ট প্রিভিউ</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> প্রিন্ট করুন
                </button>
                <button
                  onClick={() => setPrintProfileData(null)}
                  className="p-1 hover:bg-white/20 rounded-lg text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Content */}
            <div className="p-6 bg-white overflow-y-auto space-y-4" id="printable-biodata">
              {/* Header */}
              <div className="text-center border-b-2 border-emerald-800 pb-3 space-y-1">
                <h1 className="text-xl font-black text-emerald-950 font-serif">{schoolInfo.nameBangla}</h1>
                <p className="text-[11px] font-semibold text-slate-600">{schoolInfo.nameEnglish}</p>
                <p className="text-[10px] text-slate-500 font-mono">
                  স্কুল কোড: {schoolInfo.schoolCode} • EMIS: {schoolInfo.emisCode} • {schoolInfo.upazilaBangla}, {schoolInfo.districtBangla}
                </p>
                <div className="inline-block px-3 py-0.5 bg-emerald-50 text-emerald-950 font-black rounded border border-emerald-300 text-xs mt-1">
                  {printProfileData.type === 'teacher'
                    ? 'শিক্ষক / কর্মকর্তার প্রাতিষ্ঠানিক পূর্ণাঙ্গ বায়োডাটা'
                    : printProfileData.type === 'student'
                    ? 'শিক্ষার্থীর প্রাতিষ্ঠানিক তথ্য ও অভিভাবক বিবরণী'
                    : 'কর্মচারী বিবরণী'}
                </div>
              </div>

              {/* Body */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2 border rounded">
                  <span className="text-slate-500 block text-[10px]">পূর্ণ নাম (বাংলা):</span>
                  <span className="font-bold text-slate-900">{printProfileData.data.nameBangla}</span>
                </div>
                <div className="p-2 border rounded">
                  <span className="text-slate-500 block text-[10px]">Name (English):</span>
                  <span className="font-bold text-slate-900">{printProfileData.data.nameEnglish}</span>
                </div>
                <div className="p-2 border rounded">
                  <span className="text-slate-500 block text-[10px]">পদবি / শ্রেণি:</span>
                  <span className="font-bold text-slate-900">
                    {printProfileData.data.designation || printProfileData.data.classId}
                  </span>
                </div>
                <div className="p-2 border rounded">
                  <span className="text-slate-500 block text-[10px]">আইডি / রোল:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {printProfileData.data.employeeId || printProfileData.data.rollNo}
                  </span>
                </div>
                <div className="p-2 border rounded">
                  <span className="text-slate-500 block text-[10px]">মোবাইল নম্বর:</span>
                  <span className="font-mono font-bold text-slate-900">{printProfileData.data.mobile}</span>
                </div>
                <div className="p-2 border rounded">
                  <span className="text-slate-500 block text-[10px]">এনআইডি / জন্ম নিবন্ধন:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {printProfileData.data.nidNo || printProfileData.data.birthRegNo || 'সংরক্ষিত'}
                  </span>
                </div>
              </div>

              {/* Footer Stamp & Signature space */}
              <div className="pt-12 flex items-center justify-between border-t border-slate-200 text-center text-[11px]">
                <div>
                  <div className="w-36 border-b border-slate-400 mx-auto mb-1"></div>
                  <span>সংশ্লিষ্ট ব্যক্তির স্বাক্ষর</span>
                </div>
                <div>
                  <div className="w-40 border-b border-slate-400 mx-auto mb-1"></div>
                  <span className="font-bold text-slate-900">প্রধান শিক্ষকের স্বাক্ষর ও সিল</span>
                  <div className="text-[10px] text-slate-500">{schoolInfo.headteacherNameBangla}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* G. EDIT TEACHER PROFILE MODAL */}
      {isEditingTeacher && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-sm text-slate-900">শিক্ষক প্রোফাইল তথ্য সম্পাদনা</h3>
              <button onClick={() => setIsEditingTeacher(false)} className="p-1 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {!isHeadteacher && (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-950">
                <strong>অনুমোদন বিজ্ঞপ্তি:</strong> আপনার প্রেরিত পরিবর্তনটি প্রধান শিক্ষকের অনুমোদনের পর অফিশিয়াল
                প্রোফাইলে কার্যকর হবে।
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">শিক্ষকের নাম (বাংলা):</label>
                <input
                  type="text"
                  value={editTeacherForm.nameBangla || ''}
                  onChange={(e) => setEditTeacherForm({ ...editTeacherForm, nameBangla: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">মোবাইল নম্বর:</label>
                <input
                  type="text"
                  value={editTeacherForm.mobile || ''}
                  onChange={(e) => setEditTeacherForm({ ...editTeacherForm, mobile: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">ইমেইল ঠিকানা:</label>
                <input
                  type="email"
                  value={editTeacherForm.email || ''}
                  onChange={(e) => setEditTeacherForm({ ...editTeacherForm, email: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">শিক্ষাগত যোগ্যতা ও ডিগ্রি:</label>
                <input
                  type="text"
                  value={editTeacherForm.qualification || editTeacherForm.qualifications || ''}
                  onChange={(e) =>
                    setEditTeacherForm({
                      ...editTeacherForm,
                      qualification: e.target.value,
                      qualifications: e.target.value,
                    })
                  }
                  className="w-full p-2.5 bg-slate-50 border rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">জাতীয় পরিচয়পত্র নম্বর (NID):</label>
                <input
                  type="text"
                  value={editTeacherForm.nidNo || ''}
                  onChange={(e) => setEditTeacherForm({ ...editTeacherForm, nidNo: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">শিক্ষক পরিচিতি / বায়ো:</label>
                <textarea
                  rows={2}
                  value={editTeacherForm.publicBio || ''}
                  onChange={(e) => setEditTeacherForm({ ...editTeacherForm, publicBio: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border rounded-xl"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t">
              <button
                onClick={() => setIsEditingTeacher(false)}
                className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold"
              >
                বাতিল
              </button>
              <button
                onClick={() => handleSaveTeacherEdit(editTeacherForm.id || myTeacher.id)}
                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold shadow-sm"
              >
                {isHeadteacher ? 'সংরক্ষণ করুন' : 'প্রধান শিক্ষকের অনুমোদনে জমা দিন'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* H. EDIT STUDENT PROFILE MODAL (NO STUDENT NID FIELD!) */}
      {isEditingStudent && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-sm text-slate-900">শিক্ষার্থী প্রোফাইল তথ্য সম্পাদনা</h3>
              <button onClick={() => setIsEditingStudent(false)} className="p-1 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {!isHeadteacher && (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-950">
                <strong>অনুমোদন বিজ্ঞপ্তি:</strong> প্রেরিত পরিবর্তনটি প্রধান শিক্ষকের অনুমোদনের পর কার্যকর হবে।
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">শিক্ষার্থীর নাম (বাংলা):</label>
                <input
                  type="text"
                  value={editStudentForm.nameBangla || ''}
                  onChange={(e) => setEditStudentForm({ ...editStudentForm, nameBangla: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">রক্তের গ্রুপ:</label>
                  <select
                    value={editStudentForm.bloodGroup || 'A+'}
                    onChange={(e) => setEditStudentForm({ ...editStudentForm, bloodGroup: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border rounded-xl font-bold"
                  >
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">মোবাইল নম্বর:</label>
                  <input
                    type="text"
                    value={editStudentForm.mobile || ''}
                    onChange={(e) => setEditStudentForm({ ...editStudentForm, mobile: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border rounded-xl font-mono"
                  />
                </div>
              </div>

              {/* CRITICAL: Birth Certificate, Father NID, Mother NID (No Student NID) */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">ডিজিটাল জন্ম নিবন্ধন নম্বর (১৭ ডিজিট):</label>
                <input
                  type="text"
                  value={editStudentForm.birthRegNo || ''}
                  onChange={(e) => setEditStudentForm({ ...editStudentForm, birthRegNo: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border rounded-xl font-mono"
                  placeholder="যেমন: 20147718910003298"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">পিতার এনআইডি (Father NID):</label>
                  <input
                    type="text"
                    value={editStudentForm.fatherNid || ''}
                    onChange={(e) => setEditStudentForm({ ...editStudentForm, fatherNid: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border rounded-xl font-mono"
                    placeholder="পিতার NID নম্বর"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">মাতার এনআইডি (Mother NID):</label>
                  <input
                    type="text"
                    value={editStudentForm.motherNid || ''}
                    onChange={(e) => setEditStudentForm({ ...editStudentForm, motherNid: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border rounded-xl font-mono"
                    placeholder="মাতার NID নম্বর"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">বর্তমান ঠিকানা:</label>
                <input
                  type="text"
                  value={editStudentForm.presentAddress || ''}
                  onChange={(e) => setEditStudentForm({ ...editStudentForm, presentAddress: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border rounded-xl"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t">
              <button
                onClick={() => setIsEditingStudent(false)}
                className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold"
              >
                বাতিল
              </button>
              <button
                onClick={() => handleSaveStudentEdit(editStudentForm.id || myStudent.id)}
                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold shadow-sm"
              >
                {isHeadteacher ? 'সংরক্ষণ করুন' : 'প্রধান শিক্ষকের অনুমোদনে জমা দিন'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* I. DELETE DOCUMENT CONFIRMATION MODAL */}
      {deleteDocConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 text-xs">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2.5 bg-rose-100 rounded-xl">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">নথিপত্র মুছে ফেলার নিশ্চিতকরণ</h3>
            </div>
            <p className="text-slate-600">
              আপনি কি নিশ্চিতভাবে <strong>"{deleteDocConfirm.title}"</strong> নথিটি মুছে ফেলতে চান? এটি সার্ভার ও
              ডাটাবেজ থেকে স্থায়ীভাবে মুছে যাবে।
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => setDeleteDocConfirm(null)}
                className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold"
              >
                বাতিল
              </button>
              <button
                onClick={async () => {
                  const res = await deleteManagedDocument(deleteDocConfirm.id);
                  alert(res.message);
                  setDeleteDocConfirm(null);
                }}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-bold shadow-sm"
              >
                স্থায়ীভাবে মুছুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
