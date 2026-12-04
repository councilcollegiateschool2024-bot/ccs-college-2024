import React, { useState, useMemo, useEffect } from 'react';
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
  getClassNameLocalized,
  getSectionNameLocalized,
  getDesignationLocalized,
  getRoleLabelLocalized,
  localizeServerMessage,
} from '../data/translations';
import { localizeDigits } from '../utils/dateUtils';
import {
  Users,
  GraduationCap,
  Briefcase,
  Search,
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
  AlertCircle,
  Clock,
  Check,
  RefreshCw,
  Trash2,
  FileCheck,
  AlertTriangle,
  FileText,
  User,
  ArrowLeft,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { HeadteacherProfileCard } from '../components/profiles/HeadteacherProfileCard';
import { TeacherClassAssignmentsEditor } from '../components/profiles/TeacherClassAssignmentsEditor';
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

interface ProfileManagementScreenProps {
  initialHeadTab?: 'all_profiles' | 'approval_dashboard' | 'document_vault' | 'missing_audit' | 'history_log';
  initialCategory?: 'teachers' | 'students' | 'staff' | 'guardians';
  onBack?: () => void;
}

export const ProfileManagementScreen: React.FC<ProfileManagementScreenProps> = ({
  initialHeadTab,
  initialCategory,
  onBack,
}) => {
  const {
    teachers,
    updateTeacher,
    deleteTeacher,
    students,
    staffMembers,
    updateStaffMember,
    deleteStaffMember,
    guardianProfiles,
    updateGuardianProfile,
    managedDocuments,
    uploadManagedDocument,
    approveDocument,
    rejectDocument,
    deleteManagedDocument,
    pendingProfileSubmissions,
    submitProfileEdit,
    approveProfileSubmission,
    rejectProfileSubmission,
    classes,
    currentRole,
    activeTeacherId,
    activeStudentId,
    schoolInfo,
    headteacherProfile,
    teacherPhotos,
    language,
    pickLang,
    formatDateLoc,
    formatNumLoc,
  } = useSchool();

  const isAdmin = currentRole === 'admin';
  const isHeadteacher = currentRole === 'headteacher' || currentRole === 'admin';

  // Headteacher Main Tabs
  const [headTab, setHeadTab] = useState<
    'all_profiles' | 'approval_dashboard' | 'document_vault' | 'missing_audit' | 'history_log'
  >(initialHeadTab || 'all_profiles');

  // All Profiles Sub-tab
  const [profileCategory, setProfileCategory] = useState<'teachers' | 'students' | 'staff' | 'guardians'>(
    initialCategory || 'teachers'
  );

  useEffect(() => {
    if (initialHeadTab) setHeadTab(initialHeadTab);
  }, [initialHeadTab]);

  useEffect(() => {
    if (initialCategory) setProfileCategory(initialCategory);
  }, [initialCategory]);

  // Inline Action Feedback Toast (replaces window.alert)
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('all');
  const [selectedDocCategory, setSelectedDocCategory] = useState<string>('all');
  const [selectedDocStatus, setSelectedDocStatus] = useState<string>('all');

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

  // Diff Review & Reject Confirmation Modal
  const [reviewSubmission, setReviewSubmission] = useState<PendingProfileSubmission | null>(null);
  const [pendingConfirmRejectProfile, setPendingConfirmRejectProfile] = useState<
    | { kind: 'submission'; submission: PendingProfileSubmission }
    | { kind: 'document'; doc: ManagedDocument }
    | null
  >(null);
  const [isRejectingProfileItem, setIsRejectingProfileItem] = useState(false);

  // Print Profile Modal
  const [printProfileData, setPrintProfileData] = useState<{
    type: 'teacher' | 'student' | 'staff';
    data: any;
  } | null>(null);

  // Delete Confirmation Modal
  const [deleteDocConfirm, setDeleteDocConfirm] = useState<ManagedDocument | null>(null);
  const [confirmDeletePerson, setConfirmDeletePerson] = useState<{
    type: 'teacher' | 'staff';
    id: string;
    name: string;
  } | null>(null);
  const [isDeletingPerson, setIsDeletingPerson] = useState(false);

  const isFullPageSubView = Boolean(
    isEditingTeacher ||
      isEditingStudent ||
      isEditingStaff ||
      isEditingGuardian ||
      printProfileData ||
      reviewSubmission ||
      (showUploadModal && uploadTargetUser) ||
      previewDoc
  );

  const openTeacherEditor = (tch: Teacher) => {
    setEditTeacherForm({
      ...tch,
      assignedClasses: tch.assignedClasses ? tch.assignedClasses.map((r) => ({ ...r })) : [],
      presentAddressObj: tch.presentAddressObj
        ? { ...tch.presentAddressObj }
        : { ...EMPTY_BANGLADESH_ADDRESS },
      permanentAddressObj: tch.permanentAddressObj
        ? { ...tch.permanentAddressObj }
        : { ...EMPTY_BANGLADESH_ADDRESS },
      sameAsPresentAddress: Boolean(tch.sameAsPresentAddress),
    });
    setIsEditingTeacher(true);
  };

  const openStudentEditor = (std: Student) => {
    setEditStudentForm({
      ...std,
      fatherNameBangla: std.fatherNameBangla || std.fatherName || '',
      fatherNameEnglish: std.fatherNameEnglish || '',
      motherNameBangla: std.motherNameBangla || std.motherName || '',
      motherNameEnglish: std.motherNameEnglish || '',
      presentAddressObj: std.presentAddressObj
        ? { ...std.presentAddressObj }
        : { ...EMPTY_BANGLADESH_ADDRESS },
      permanentAddressObj: std.permanentAddressObj
        ? { ...std.permanentAddressObj }
        : { ...EMPTY_BANGLADESH_ADDRESS },
      sameAsPresentAddress: Boolean(std.sameAsPresentAddress),
    });
    setIsEditingStudent(true);
  };

  // Logged-in User for Self-Profile Mode
  const myTeacher = teachers.find((tch) => tch.id === activeTeacherId) || teachers[0];
  const myStudent = students.find((std) => std.id === activeStudentId) || students[0];
  const myStaff = staffMembers[0];
  const myGuardian = guardianProfiles.find((g) => g.studentId === activeStudentId) || guardianProfiles[0];

  const myPendingSubmission = useMemo(() => {
    let targetId = '';
    if (currentRole === 'teacher' || currentRole === 'assistant_headteacher') targetId = myTeacher?.id || '';
    else if (currentRole === 'student') targetId = myStudent?.id || '';
    else if (currentRole === 'staff') targetId = myStaff?.id || '';
    else if (currentRole === 'guardian') targetId = myGuardian?.id || '';

    return pendingProfileSubmissions.find((s) => s.userId === targetId && s.status === 'pending');
  }, [currentRole, myTeacher, myStudent, myStaff, myGuardian, pendingProfileSubmissions]);

  const myRejectedSubmission = useMemo(() => {
    let targetId = '';
    if (currentRole === 'teacher' || currentRole === 'assistant_headteacher') targetId = myTeacher?.id || '';
    else if (currentRole === 'student') targetId = myStudent?.id || '';
    else if (currentRole === 'staff') targetId = myStaff?.id || '';
    else if (currentRole === 'guardian') targetId = myGuardian?.id || '';

    return pendingProfileSubmissions.find((s) => s.userId === targetId && s.status === 'rejected');
  }, [currentRole, myTeacher, myStudent, myStaff, myGuardian, pendingProfileSubmissions]);

  const pendingProfilesCount = pendingProfileSubmissions.filter((s) => s.status === 'pending').length;
  const pendingDocsCount = managedDocuments.filter((d) => d.status === 'pending').length;
  const totalPendingCount = pendingProfilesCount + pendingDocsCount;

  // Filtered lists
  const filteredTeachers = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return teachers.filter((tch) => (
      tch.nameBangla.toLowerCase().includes(term) ||
      tch.nameEnglish.toLowerCase().includes(term) ||
      tch.employeeId.toLowerCase().includes(term) ||
      tch.mobile.includes(term) ||
      tch.designation.toLowerCase().includes(term)
    ));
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
    return staffMembers.filter((stf) => (
      stf.nameBangla.toLowerCase().includes(term) ||
      stf.nameEnglish.toLowerCase().includes(term) ||
      stf.employeeId.toLowerCase().includes(term) ||
      stf.designation.toLowerCase().includes(term) ||
      stf.mobile.includes(term)
    ));
  }, [staffMembers, searchTerm]);

  const filteredGuardians = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return guardianProfiles.filter((g) => (
      g.nameBangla.toLowerCase().includes(term) ||
      g.studentNameBangla.toLowerCase().includes(term) ||
      g.mobile.includes(term) ||
      g.occupation.toLowerCase().includes(term) ||
      g.nidNo.includes(term)
    ));
  }, [guardianProfiles, searchTerm]);

  function selectedDocRoleFilter(val: string): UserRole | 'all' {
    if (val === 'teachers') return 'teacher';
    if (val === 'students') return 'student';
    if (val === 'staff') return 'staff';
    if (val === 'guardians') return 'guardian';
    return 'all';
  }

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

  // Missing Documents Audit
  const missingDocumentsReport = useMemo(() => {
    const missingStudents = students
      .slice(0, 15)
      .map((std) => {
        const docs = managedDocuments.filter((d) => d.userId === std.id && d.status === 'approved');
        const hasBirthCert = docs.some((d) => d.category === 'birth_certificate') || Boolean(std.birthRegNo);
        const hasFatherNid = docs.some((d) => d.category === 'father_nid') || Boolean(std.fatherNid);
        const hasMotherNid = docs.some((d) => d.category === 'mother_nid') || Boolean(std.motherNid);
        return {
          id: std.id,
          name: pickLang(std.nameBangla, std.nameEnglish),
          identifier: `${getClassNameLocalized(std.classId, language, classes)}, ${pickLang('রোল:', 'Roll:')} ${formatNumLoc(std.rollNo)}`,
          role: 'student' as UserRole,
          missing: [
            !hasBirthCert && pickLang('জন্ম নিবন্ধন সনদ', 'Birth Certificate'),
            !hasFatherNid && pickLang('পিতার এনআইডি', "Father's NID"),
            !hasMotherNid && pickLang('মাতার এনআইডি', "Mother's NID"),
          ].filter(Boolean) as string[],
        };
      })
      .filter((item) => item.missing.length > 0);

    const missingTeachers = teachers
      .map((tch) => {
        const docs = managedDocuments.filter((d) => d.userId === tch.id && d.status === 'approved');
        const hasNid = docs.some((d) => d.category === 'nid') || Boolean(tch.nidNo);
        const hasEducation = docs.some((d) =>
          ['ssc_certificate', 'hsc_certificate', 'honours_certificate', 'masters_certificate'].includes(d.category)
        );
        const hasSignature = docs.some((d) => d.category === 'signature') || Boolean(tch.signatureUrl);
        return {
          id: tch.id,
          name: pickLang(tch.nameBangla, tch.nameEnglish),
          identifier: `${getDesignationLocalized(tch.designation, language)} (${tch.employeeId})`,
          role: 'teacher' as UserRole,
          missing: [
            !hasNid && pickLang('জাতীয় পরিচয়পত্র', 'National ID'),
            !hasEducation && pickLang('শিক্ষাগত সনদপত্র', 'Academic Certificate'),
            !hasSignature && pickLang('ডিজিটাল স্বাক্ষর', 'Digital Signature'),
          ].filter(Boolean) as string[],
        };
      })
      .filter((item) => item.missing.length > 0);

    return {
      students: missingStudents,
      teachers: missingTeachers,
      totalCount: missingStudents.length + missingTeachers.length,
    };
  }, [students, teachers, managedDocuments, language, classes]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setUploadMessage({
        type: 'error',
        text: pickLang('ফাইলের আকার ১০ মেগাবাইটের চেয়ে ছোট হতে হবে।', 'File size must be less than 10 MB.'),
      });
      return;
    }

    const allowed = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setUploadMessage({
        type: 'error',
        text: pickLang(
          'শুধুমাত্র PDF, JPG, JPEG অথবা PNG ফাইল আপলোড করা যাবে।',
          'Only PDF, JPG, JPEG, or PNG files are allowed.'
        ),
      });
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

  const handleExecuteUpload = async () => {
    if (!uploadTargetUser || !docFile || !docTitle.trim()) {
      setUploadMessage({
        type: 'error',
        text: pickLang('অনুগ্রহ করে নথিপত্রের শিরোনাম এবং ফাইল নির্বাচন করুন।', 'Please provide document title and file.'),
      });
      return;
    }

    if (uploadTargetUser.role === 'student' && docCategory === 'nid') {
      setUploadMessage({
        type: 'error',
        text: pickLang(
          'শিক্ষার্থীর জন্য নিজস্ব জাতীয় পরিচয়পত্র প্রযোজ্য নয়। জন্ম নিবন্ধন অথবা পিতা/মাতার এনআইডি আপলোড করুন।',
          'Personal NID is not applicable for students. Upload Birth Certificate or Parent NID instead.'
        ),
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
      setUploadMessage({ type: 'success', text: localizeServerMessage(res.message, language) });
      setTimeout(() => {
        setShowUploadModal(false);
        setDocFile(null);
        setDocTitle('');
        setReplaceTargetDocId(undefined);
        setUploadMessage(null);
      }, 1200);
    } else {
      setUploadMessage({ type: 'error', text: localizeServerMessage(res.message, language) });
    }
  };

  const openUploadModalFor = (
    user: { id: string; role: UserRole; name: string; identifier?: string },
    replaceDocId?: string
  ) => {
    setUploadTargetUser(user);
    setReplaceTargetDocId(replaceDocId);
    setDocTitle('');
    setDocFile(null);
    setUploadMessage(null);
    setDocCategory(user.role === 'student' ? 'birth_certificate' : 'nid');
    setShowUploadModal(true);
  };

  const hasFieldChanged = (a: unknown, b: unknown) =>
    JSON.stringify(a ?? null) !== JSON.stringify(b ?? null);

  const handleSaveTeacherEdit = async (teacherId: string) => {
    const original = teachers.find((t) => t.id === teacherId);
    if (!original) return;

    const assignedClasses = editTeacherForm.assignedClasses || [];
    const subjectsTaught =
      assignedClasses.length > 0
        ? Array.from(new Set(assignedClasses.map((r) => r.subject.trim()).filter(Boolean)))
        : editTeacherForm.subjectsTaught || original.subjectsTaught || [];
    const presentAddressObj = editTeacherForm.presentAddressObj ||
      original.presentAddressObj || { ...EMPTY_BANGLADESH_ADDRESS };
    const permanentAddressObj = editTeacherForm.sameAsPresentAddress
      ? { ...presentAddressObj }
      : editTeacherForm.permanentAddressObj ||
        original.permanentAddressObj || { ...EMPTY_BANGLADESH_ADDRESS };
    const presentAddress = formatBangladeshAddress(
      presentAddressObj,
      editTeacherForm.presentAddress || original.presentAddress || ''
    );
    const permanentAddress = editTeacherForm.sameAsPresentAddress
      ? presentAddress
      : formatBangladeshAddress(
          permanentAddressObj,
          editTeacherForm.permanentAddress || original.permanentAddress || ''
        );

    const nextTeacherData: Partial<Teacher> = {
      ...editTeacherForm,
      assignedClasses,
      subjectsTaught,
      presentAddressObj,
      permanentAddressObj,
      sameAsPresentAddress: Boolean(editTeacherForm.sameAsPresentAddress),
      presentAddress,
      permanentAddress,
    };

    const changedKeys = Object.keys(nextTeacherData).filter((k) =>
      hasFieldChanged((nextTeacherData as any)[k], (original as any)[k])
    );

    if (changedKeys.length === 0) {
      setActionFeedback({ type: 'error', text: pickLang('কোনো তথ্য পরিবর্তন করা হয়নি।', 'No fields were modified.') });
      setIsEditingTeacher(false);
      return;
    }

    if ((isHeadteacher && original.role !== 'headteacher') || isAdmin) {
      const directRes = updateTeacher(teacherId, nextTeacherData);
      setActionFeedback({
        type: directRes.success ? 'success' : 'error',
        text: directRes.success
          ? pickLang('প্রোফাইল তথ্য সফলভাবে সংরক্ষিত হয়েছে!', 'Profile updated successfully!')
          : localizeServerMessage(directRes.message, language),
      });
      if (directRes.success) {
        setIsEditingTeacher(false);
      }
      return;
    }

    const res = await submitProfileEdit({
      userId: teacherId,
      userRole: original.role || 'teacher',
      userNameBangla: nextTeacherData.nameBangla || original.nameBangla,
      userMobile: nextTeacherData.mobile || original.mobile,
      userIdentifier: original.employeeId,
      originalData: original,
      proposedData: { ...original, ...nextTeacherData },
      changedFields: changedKeys,
      submittedBy: `${original.nameBangla} (${original.designation})`,
    });

    setActionFeedback({
      type: res.success ? 'success' : 'error',
      text: localizeServerMessage(res.message, language),
    });
    setIsEditingTeacher(false);
  };

  const handleSaveStudentEdit = async (studentId: string) => {
    const original = students.find((s) => s.id === studentId);
    if (!original) return;

    if ((editStudentForm as any).nid || (editStudentForm as any).nidNo) {
      setActionFeedback({
        type: 'error',
        text: pickLang('শিক্ষার্থীর জন্য নিজস্ব জাতীয় পরিচয়পত্র প্রযোজ্য নয়।', 'Personal NID is not applicable for students.'),
      });
      return;
    }

    const fatherName = (
      editStudentForm.fatherNameBangla ||
      editStudentForm.fatherNameEnglish ||
      editStudentForm.fatherName ||
      original.fatherName ||
      ''
    ).trim();
    const motherName = (
      editStudentForm.motherNameBangla ||
      editStudentForm.motherNameEnglish ||
      editStudentForm.motherName ||
      original.motherName ||
      ''
    ).trim();
    const presentAddressObj = editStudentForm.presentAddressObj ||
      original.presentAddressObj || { ...EMPTY_BANGLADESH_ADDRESS };
    const permanentAddressObj = editStudentForm.sameAsPresentAddress
      ? { ...presentAddressObj }
      : editStudentForm.permanentAddressObj ||
        original.permanentAddressObj || { ...EMPTY_BANGLADESH_ADDRESS };
    const presentAddress = formatBangladeshAddress(
      presentAddressObj,
      editStudentForm.presentAddress || original.presentAddress || ''
    );
    const permanentAddress = editStudentForm.sameAsPresentAddress
      ? presentAddress
      : formatBangladeshAddress(
          permanentAddressObj,
          editStudentForm.permanentAddress || original.permanentAddress || ''
        );

    const nextStudentData: Partial<Student> = {
      ...editStudentForm,
      fatherName,
      motherName,
      presentAddressObj,
      permanentAddressObj,
      sameAsPresentAddress: Boolean(editStudentForm.sameAsPresentAddress),
      presentAddress,
      permanentAddress,
    };

    const changedKeys = Object.keys(nextStudentData).filter((k) =>
      hasFieldChanged((nextStudentData as any)[k], (original as any)[k])
    );

    if (changedKeys.length === 0) {
      setActionFeedback({ type: 'error', text: pickLang('কোনো তথ্য পরিবর্তন করা হয়নি।', 'No fields were modified.') });
      setIsEditingStudent(false);
      return;
    }

    const res = await submitProfileEdit({
      userId: studentId,
      userRole: 'student',
      userNameBangla: nextStudentData.nameBangla || original.nameBangla,
      userMobile: nextStudentData.mobile || original.mobile,
      userIdentifier: `${getClassNameLocalized(original.classId, language, classes)}, ${pickLang('রোল:', 'Roll:')} ${original.rollNo}`,
      originalData: original,
      proposedData: { ...original, ...nextStudentData },
      changedFields: changedKeys,
      submittedBy: isHeadteacher
        ? pickLang('প্রধান শিক্ষক', 'Headteacher')
        : `${original.nameBangla} (${pickLang('শিক্ষার্থী/অভিভাবক', 'Student/Guardian')})`,
    });

    setActionFeedback({
      type: res.success ? 'success' : 'error',
      text: localizeServerMessage(res.message, language),
    });
    setIsEditingStudent(false);
  };

  const handleSaveStaffEdit = async (staffId: string) => {
    const original = staffMembers.find((s) => s.id === staffId);
    if (!original) return;

    const changedKeys = Object.keys(editStaffForm).filter(
      (k) => (editStaffForm as any)[k] !== (original as any)[k]
    );

    if (changedKeys.length === 0) {
      setActionFeedback({ type: 'error', text: pickLang('কোনো তথ্য পরিবর্তন করা হয়নি।', 'No fields were modified.') });
      setIsEditingStaff(false);
      return;
    }

    if (isHeadteacher) {
      const staffRes = updateStaffMember(staffId, editStaffForm);
      if (staffRes && !staffRes.success) {
        setActionFeedback({
          type: 'error',
          text: localizeServerMessage(staffRes.message, language),
        });
        return;
      }
      setActionFeedback({
        type: 'success',
        text: pickLang('কর্মচারীর প্রোফাইল তথ্য সফলভাবে হালনাগাদ করা হয়েছে।', 'Staff profile updated successfully.'),
      });
    } else {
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
      setActionFeedback({
        type: res.success ? 'success' : 'error',
        text: localizeServerMessage(res.message, language),
      });
    }
    setIsEditingStaff(false);
  };

  const handleSaveGuardianEdit = async (guardianId: string) => {
    const original = guardianProfiles.find((g) => g.id === guardianId);
    if (!original) return;

    updateGuardianProfile(guardianId, editGuardianForm);
    setActionFeedback({
      type: 'success',
      text: pickLang('অভিভাবকের প্রোফাইল তথ্য সফলভাবে হালনাগাদ করা হয়েছে।', 'Guardian profile updated successfully.'),
    });
    setIsEditingGuardian(false);
  };

  const categoryLabels: Record<DocumentCategory, string> = {
    ssc_certificate: pickLang('এসএসসি সনদপত্র', 'SSC Certificate'),
    hsc_certificate: pickLang('এইচএসসি সনদপত্র', 'HSC Certificate'),
    honours_certificate: pickLang('স্নাতক ও সম্মান সনদপত্র', 'Honours Degree Certificate'),
    masters_certificate: pickLang('স্নাতকোত্তর সনদপত্র', "Master's Degree Certificate"),
    training_certificate: pickLang('প্রশিক্ষণ সনদপত্র', 'Training Certificate'),
    experience_certificate: pickLang('অভিজ্ঞতা সনদপত্র', 'Experience Certificate'),
    other_education: pickLang('অন্যান্য শিক্ষাগত সনদপত্র', 'Other Education Certificate'),
    nid: pickLang('জাতীয় পরিচয়পত্র', 'National ID Card'),
    birth_certificate: pickLang('ডিজিটাল জন্ম নিবন্ধন সনদপত্র', 'Birth Registration Certificate'),
    father_nid: pickLang('পিতার জাতীয় পরিচয়পত্র', "Father's NID"),
    mother_nid: pickLang('মাতার জাতীয় পরিচয়পত্র', "Mother's NID"),
    signature: pickLang('অফিসিয়াল ডিজিটাল স্বাক্ষর', 'Authorized Signature'),
    other: pickLang('অন্যান্য প্রয়োজনীয় নথি', 'Other Document'),
  };

  const fieldLabels: Record<string, string> = {
    nameBangla: pickLang('নাম — বাংলা', 'Name — Bangla'),
    nameEnglish: pickLang('নাম — ইংরেজি', 'Name — English'),
    designation: pickLang('পদবি', 'Designation'),
    mobile: pickLang('মোবাইল নম্বর', 'Mobile Number'),
    email: pickLang('ইমেইল ঠিকানা', 'Email Address'),
    qualification: pickLang('শিক্ষাগত যোগ্যতা', 'Qualification'),
    qualifications: pickLang('যোগ্যতাসমূহ', 'Qualifications'),
    assignedClasses: pickLang('শ্রেণি-ভিত্তিক পাঠদান', 'Class-Wise Teaching Assignments'),
    subjectsTaught: pickLang('পাঠদানের বিষয়সমূহ', 'Subjects Taught'),
    bloodGroup: pickLang('রক্তের গ্রুপ', 'Blood Group'),
    dob: pickLang('জন্ম তারিখ', 'Date of Birth'),
    presentAddress: pickLang('বর্তমান ঠিকানা', 'Present Address'),
    permanentAddress: pickLang('স্থায়ী ঠিকানা', 'Permanent Address'),
    presentAddressObj: pickLang('বর্তমান ঠিকানা (বিস্তারিত)', 'Present Address (Structured)'),
    permanentAddressObj: pickLang('স্থায়ী ঠিকানা (বিস্তারিত)', 'Permanent Address (Structured)'),
    fatherName: pickLang('পিতার নাম', "Father's Name"),
    fatherNameBangla: pickLang('পিতার নাম (বাংলা)', "Father's Name (Bangla)"),
    fatherNameEnglish: pickLang('পিতার নাম (ইংরেজি)', "Father's Name (English)"),
    motherName: pickLang('মাতার নাম', "Mother's Name"),
    motherNameBangla: pickLang('মাতার নাম (বাংলা)', "Mother's Name (Bangla)"),
    motherNameEnglish: pickLang('মাতার নাম (ইংরেজি)', "Mother's Name (English)"),
    fatherNid: pickLang('পিতার এনআইডি', "Father's NID"),
    motherNid: pickLang('মাতার এনআইডি', "Mother's NID"),
    fatherNidImage: pickLang('পিতার এনআইডি ছবি', "Father's NID Image"),
    motherNidImage: pickLang('মাতার এনআইডি ছবি', "Mother's NID Image"),
    birthRegNo: pickLang('জন্ম নিবন্ধন নম্বর', 'Birth Registration No.'),
    birthCertificateImage: pickLang('জন্ম নিবন্ধন সনদ ফাইল', 'Birth Certificate File'),
    nidNo: pickLang('জাতীয় পরিচয়পত্র নম্বর', 'NID Number'),
    publicBio: pickLang('শিক্ষক পরিচিতি ও বায়ো', 'Teacher Bio'),
    education: pickLang('শিক্ষাগত ডিগ্রি', 'Educational Degree'),
    occupation: pickLang('পেশা', 'Occupation'),
    monthlyIncome: pickLang('মাসিক আয়', 'Monthly Income'),
  };

  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes === 0) return `${formatNumLoc(0)} KB`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${formatNumLoc(Math.round(kb))} KB`;
    return `${formatNumLoc(kb / 1024, 1)} MB`;
  };

  const personCountUnit = pickLang('জন', '');
  const docCountUnit = pickLang('টি', '');

  return (
    <div className="space-y-6">
      {/* 1. TOP HEADER BANNER */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-2xl text-white p-5 sm:p-6 shadow-sm border border-emerald-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <SubPageBackButton onBack={onBack} tone="dark" />
          <div className="p-3 bg-emerald-600/30 border border-emerald-500/40 rounded-xl text-emerald-300">
            <Users className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-black uppercase">
                {pickLang('মডিউল ০১', 'Module 01')}
              </span>
              <span className="text-xs text-emerald-200 font-mono font-bold">
                {pickLang('প্রোফাইল ও ডকুমেন্ট ভল্ট', 'Profile, Document Vault & Approval System')}
              </span>
              {totalPendingCount > 0 && isHeadteacher && (
                <span className="text-[11px] bg-rose-500 text-white font-bold px-2 py-0.5 rounded-full animate-pulse flex items-center gap-1">
                  <Clock className="w-3 h-3" />{' '}
                  {pickLang(`${formatNumLoc(totalPendingCount)}টি আবেদন অপেক্ষমান`, `${totalPendingCount} Pending`)}
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              {pickLang('প্রোফাইল ব্যবস্থাপনা ও প্রধান শিক্ষক অনুমোদন সিস্টেম', 'Profile Management & Approval System')}
            </h1>
            <p className="text-xs text-emerald-200 mt-0.5">
              {pickLang(
                'সকল ব্যবহারকারীর প্রোফাইল, নথিপত্র ভল্ট, শিক্ষাগত সনদপত্র, এনআইডি ও জন্ম সনদ এবং ডিজিটাল অনুমোদন প্রক্রিয়া',
                'Profiles directory, central document vault, academic certificates, NID & birth records, and approval workflow'
              )}
            </p>
          </div>
        </div>

      </div>

      {/* INLINE FEEDBACK BANNER (replaces window.alert) */}
      {actionFeedback && (
        <div
          className={`flex items-center justify-between p-3.5 rounded-xl border text-xs md:text-sm ${
            actionFeedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {actionFeedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{actionFeedback.text}</span>
          </div>
          <button onClick={() => setActionFeedback(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Directory & Tabs View (hidden while full-page edit/preview/upload sub-view is open) */}
      {!isFullPageSubView && (
      <>
      {/* 2. STATS SUMMARY BAR */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold text-slate-500">{pickLang('মোট শিক্ষক', 'Total Teachers')}</div>
          <div className="text-xl font-black text-slate-900 font-mono mt-0.5">
            {formatNumLoc(teachers.length)} {personCountUnit}
          </div>
          <div className="text-[10px] text-emerald-600 font-medium">
            {pickLang('প্রধান শিক্ষক সহ অনুষদ', 'Faculty & Headteacher')}
          </div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold text-slate-500">{pickLang('মোট শিক্ষার্থী', 'Total Students')}</div>
          <div className="text-xl font-black text-slate-900 font-mono mt-0.5">
            {formatNumLoc(students.length)} {personCountUnit}
          </div>
          <div className="text-[10px] text-blue-600 font-medium">
            {pickLang('প্লে হতে পঞ্চম শ্রেণি', 'Play to Class 5')}
          </div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold text-slate-500">{pickLang('কর্মকর্তা ও কর্মচারী', 'Officers & Staff')}</div>
          <div className="text-xl font-black text-slate-900 font-mono mt-0.5">
            {formatNumLoc(staffMembers.length)} {personCountUnit}
          </div>
          <div className="text-[10px] text-indigo-600 font-medium">
            {pickLang('অফিস ও সহায়ক স্টাফ', 'Office & Support Staff')}
          </div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-bold text-slate-500">{pickLang('সংরক্ষিত নথিপত্র', 'Archived Docs')}</div>
          <div className="text-xl font-black text-slate-900 font-mono mt-0.5">
            {formatNumLoc(managedDocuments.length)} {docCountUnit}
          </div>
          <div className="text-[10px] text-teal-600 font-medium">
            {pickLang('সার্ভার ভল্টে সংরক্ষিত', 'Stored in Server Vault')}
          </div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 shadow-sm">
          <div className="text-[11px] font-bold text-amber-800">{pickLang('অনুমোদনের অপেক্ষায়', 'Pending Approval')}</div>
          <div className="text-xl font-black text-amber-900 font-mono mt-0.5">
            {formatNumLoc(totalPendingCount)} {docCountUnit}
          </div>
          <div className="text-[10px] text-amber-700 font-medium">
            {pickLang('প্রধান শিক্ষকের সিদ্ধান্ত বাকি', 'Awaiting Headteacher Decision')}
          </div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-rose-200 bg-rose-50/40 shadow-sm">
          <div className="text-[11px] font-bold text-rose-800">{pickLang('অনুপস্থিত নথি', 'Missing Documents')}</div>
          <div className="text-xl font-black text-rose-900 font-mono mt-0.5">
            {formatNumLoc(missingDocumentsReport.totalCount)} {personCountUnit}
          </div>
          <div className="text-[10px] text-rose-600 font-medium">
            {pickLang('এনআইডি বা জন্ম সনদ বাকি', 'NID or Birth Cert Pending')}
          </div>
        </div>
      </div>

      {/* 3. OFFICIAL HEADTEACHER PROFILE CARD (Photo Crop + Admin Approval Workflow) */}
      {(isHeadteacher || currentRole === 'teacher' || currentRole === 'assistant_headteacher') && (
        <HeadteacherProfileCard />
      )}

      {/* 4. HEADTEACHER / ADMIN MONITORING SINGLE-BOX VERTICAL MENU */}
      {isHeadteacher && (
        <VerticalMenuBox
          title={pickLang('প্রোফাইল ও ডকুমেন্ট তদারকি মেনু', 'Profile & Document Supervision Menu')}
          activeId={headTab}
          items={[
            {
              id: 'all_profiles',
              label: pickLang('১. সকল প্রোফাইল ডিরেক্টরি', '1. All Profiles Directory'),
              icon: Users,
              onClick: () => setHeadTab('all_profiles'),
            },
            {
              id: 'approval_dashboard',
              label: pickLang('২. প্রোফাইল ও নথি অনুমোদন', '2. Profile & Doc Approvals'),
              meta: totalPendingCount > 0 ? formatNumLoc(totalPendingCount) : undefined,
              tone: totalPendingCount > 0 ? 'amber' : 'default',
              icon: ShieldCheck,
              onClick: () => setHeadTab('approval_dashboard'),
            },
            {
              id: 'document_vault',
              label: pickLang('৩. সেন্ট্রাল ডকুমেন্ট ভল্ট', '3. Central Document Vault'),
              icon: FileText,
              onClick: () => setHeadTab('document_vault'),
            },
            {
              id: 'missing_audit',
              label: pickLang('৪. অনুপস্থিত নথিপত্র অডিট', '4. Missing Docs Audit'),
              meta: missingDocumentsReport.totalCount > 0 ? formatNumLoc(missingDocumentsReport.totalCount) : undefined,
              tone: missingDocumentsReport.totalCount > 0 ? 'amber' : 'default',
              icon: AlertTriangle,
              onClick: () => setHeadTab('missing_audit'),
            },
            {
              id: 'history_log',
              label: pickLang('৫. পরিবর্তন লগ ও হিস্ট্রি', '5. Change Audit History'),
              icon: Clock,
              onClick: () => setHeadTab('history_log'),
            },
          ]}
        />
      )}

      {/* 4. USER ROLE SELF-PROFILE MODE */}
      {!isHeadteacher && (
        <div className="space-y-6">
          {myPendingSubmission && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 text-amber-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Clock className="w-6 h-6 text-amber-700 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-sm text-amber-950">
                    {pickLang(
                      'আপনার প্রোফাইল সম্পাদনার প্রস্তাবটি প্রধান শিক্ষকের অনুমোদনের অপেক্ষায় রয়েছে',
                      'Your profile update request is pending Headteacher approval'
                    )}
                  </h3>
                  <p className="text-xs text-amber-800 mt-1">
                    {pickLang(
                      `জমা দেওয়ার তারিখ: ${formatDateLoc(myPendingSubmission.submittedAt.slice(0, 10))}। প্রধান শিক্ষক পর্যালোচনা ও অনুমোদন করার পর নতুন তথ্য অফিশিয়ালভাবে প্রকাশিত হবে।`,
                      `Submitted on: ${formatDateLoc(myPendingSubmission.submittedAt.slice(0, 10))}. Changes will go live once approved by the Headteacher.`
                    )}
                  </p>
                  <div className="flex items-center gap-2 mt-2 flex-wrap text-[11px]">
                    <span className="font-bold text-amber-900">
                      {pickLang('পরিবর্তিত ফিল্ডসমূহ:', 'Modified Fields:')}
                    </span>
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
                {pickLang('প্রস্তাবিত ড্রাফট দেখুন', 'View Proposed Draft')}
              </button>
            </div>
          )}

          {myRejectedSubmission && (
            <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 sm:p-5 text-rose-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-6 h-6 text-rose-700 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-sm text-rose-950">
                    {pickLang(
                      'আপনার প্রোফাইল পরিবর্তনের প্রস্তাবটি প্রধান শিক্ষক কর্তৃক বাতিল করা হয়েছে',
                      'Your profile update request was declined by the Headteacher'
                    )}
                  </h3>
                  <p className="text-xs text-rose-900 font-semibold mt-1">
                    {pickLang('বাতিলের কারণ:', 'Rejection Reason:')}{' '}
                    {myRejectedSubmission.rejectionReason ||
                      pickLang('তথ্য অসম্পূর্ণ বা নথির সাথে অমিল।', 'Incomplete data or document mismatch.')}
                  </p>
                  <p className="text-[11px] text-rose-700 mt-0.5">
                    {pickLang(
                      'পূর্ববর্তী অনুমোদিত তথ্য অক্ষুণ্ণ রয়েছে। প্রয়োজনীয় তথ্য সংশোধন করে পুনরায় আবেদন জমা দিতে পারেন।',
                      'Your previously approved information remains intact. Please correct the details and resubmit.'
                    )}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  if ((currentRole === 'teacher' || currentRole === 'assistant_headteacher') && myTeacher) {
                    openTeacherEditor(myTeacher);
                  } else if (currentRole === 'student' && myStudent) {
                    openStudentEditor(myStudent);
                  } else if (currentRole === 'staff') {
                    setEditStaffForm(myStaff);
                    setIsEditingStaff(true);
                  }
                }}
                className="px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold whitespace-nowrap shadow-sm"
              >
                {pickLang('সংশোধন করে পুনরায় জমা দিন', 'Revise & Resubmit')}
              </button>
            </div>
          )}

          {/* Self Profile View Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-emerald-100 border-2 border-emerald-600 flex items-center justify-center text-emerald-800 text-2xl font-black font-serif overflow-hidden">
                  {(currentRole === 'teacher' || currentRole === 'assistant_headteacher') && myTeacher?.photoUrl ? (
                    <img src={myTeacher.photoUrl} alt="Teacher" className="w-full h-full object-cover" />
                  ) : currentRole === 'student' && myStudent?.photoUrl ? (
                    <img src={myStudent.photoUrl} alt="Student" className="w-full h-full object-cover" />
                  ) : (
                    <span>
                      {(currentRole === 'teacher' || currentRole === 'assistant_headteacher'
                        ? pickLang(myTeacher?.nameBangla, myTeacher?.nameEnglish)
                        : pickLang(myStudent?.nameBangla, myStudent?.nameEnglish)
                      )?.charAt(0)}
                    </span>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-black text-slate-900">
                      {currentRole === 'teacher' || currentRole === 'assistant_headteacher'
                        ? pickLang(myTeacher?.nameBangla, myTeacher?.nameEnglish)
                        : currentRole === 'student'
                        ? pickLang(myStudent?.nameBangla, myStudent?.nameEnglish)
                        : currentRole === 'staff'
                        ? pickLang(myStaff?.nameBangla, myStaff?.nameEnglish)
                        : pickLang(myGuardian?.nameBangla, myGuardian?.nameBangla)}
                    </h2>
                    <span className="text-[11px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                      {pickLang('অফিশিয়াল অনুমোদিত প্রোফাইল', 'Official Approved Profile')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {currentRole === 'teacher' || currentRole === 'assistant_headteacher'
                      ? `${getDesignationLocalized(myTeacher?.designation, language)} • ${myTeacher?.employeeId}`
                      : currentRole === 'student'
                      ? `${getClassNameLocalized(myStudent?.classId, language, classes)} • ${getSectionNameLocalized(myStudent?.section, language)} • ${pickLang('রোল:', 'Roll:')} ${formatNumLoc(myStudent?.rollNo || 0)}`
                      : currentRole === 'staff'
                      ? `${getDesignationLocalized(myStaff?.designation, language)} • ${myStaff?.employeeId}`
                      : `${pickLang('অভিভাবক', 'Guardian')} • ${pickLang('শিক্ষার্থী:', 'Student:')} ${myGuardian?.studentNameBangla}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if ((currentRole === 'teacher' || currentRole === 'assistant_headteacher') && myTeacher) {
                      openTeacherEditor(myTeacher);
                    } else if (currentRole === 'student' && myStudent) {
                      openStudentEditor(myStudent);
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
                  <Edit className="w-3.5 h-3.5" /> {pickLang('তথ্য সম্পাদনা করুন', 'Edit Profile Info')}
                </button>

                <button
                  onClick={() => {
                    if (currentRole === 'teacher' || currentRole === 'assistant_headteacher') {
                      setPrintProfileData({ type: 'teacher', data: myTeacher });
                    } else if (currentRole === 'student') {
                      setPrintProfileData({ type: 'student', data: myStudent });
                    } else if (currentRole === 'staff') {
                      setPrintProfileData({ type: 'staff', data: myStaff });
                    }
                  }}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> {pickLang('বায়োডাটা প্রিন্ট', 'Print Biodata')}
                </button>
              </div>
            </div>

            {/* Profile Fields Display */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <div className="text-[11px] text-slate-500 font-bold">{pickLang('মোবাইল নম্বর', 'Mobile Number')}</div>
                <div className="font-mono font-bold text-slate-900">
                  {localizeDigits(
                    currentRole === 'teacher' || currentRole === 'assistant_headteacher'
                      ? myTeacher?.mobile || ''
                      : currentRole === 'student'
                      ? myStudent?.mobile || ''
                      : myStaff?.mobile || '',
                    language
                  )}
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <div className="text-[11px] text-slate-500 font-bold">{pickLang('ইমেইল ঠিকানা', 'Email Address')}</div>
                <div className="font-bold text-slate-900">
                  {currentRole === 'teacher' || currentRole === 'assistant_headteacher'
                    ? myTeacher?.email || 'N/A'
                    : myStaff?.email || 'N/A'}
                </div>
              </div>

              {currentRole === 'student' ? (
                <>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">
                      {pickLang('ডিজিটাল জন্ম নিবন্ধন সনদ নম্বর', 'Digital Birth Registration No.')}
                    </div>
                    <div className="font-mono font-bold text-slate-900">
                      {myStudent?.birthRegNo ? localizeDigits(myStudent.birthRegNo, language) : pickLang('আপলোড বাকি', 'Pending Upload')}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">
                      {pickLang('পিতার জাতীয় পরিচয়পত্র নম্বর', "Father's NID Number")}
                    </div>
                    <div className="font-mono font-bold text-slate-900">
                      {localizeDigits(myStudent?.fatherNid || '19827718910001234', language)}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">
                      {pickLang('মাতার জাতীয় পরিচয়পত্র নম্বর', "Mother's NID Number")}
                    </div>
                    <div className="font-mono font-bold text-slate-900">
                      {localizeDigits(myStudent?.motherNid || '19857718910002244', language)}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">
                      {pickLang('রক্তের গ্রুপ ও জন্ম তারিখ', 'Blood Group & Date of Birth')}
                    </div>
                    <div className="font-bold text-slate-900">
                      {myStudent?.bloodGroup || 'B+'} • {formatDateLoc(myStudent?.dob)}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">
                      {pickLang('জাতীয় পরিচয়পত্র নম্বর', 'National ID Number')}
                    </div>
                    <div className="font-mono font-bold text-slate-900">
                      {localizeDigits(
                        currentRole === 'teacher' || currentRole === 'assistant_headteacher'
                          ? myTeacher?.nidNo || '19907718910004567'
                          : myStaff?.nidNo || '',
                        language
                      )}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">
                      {pickLang('শিক্ষাগত যোগ্যতা ও সনদ', 'Academic Qualifications')}
                    </div>
                    <div className="font-bold text-slate-900">
                      {currentRole === 'teacher' || currentRole === 'assistant_headteacher'
                        ? myTeacher?.qualification?.trim() || myTeacher?.qualifications?.trim() || pickLang('উল্লেখ করা হয়নি', 'Not specified')
                        : myStaff?.education?.trim() || pickLang('উল্লেখ করা হয়নি', 'Not specified')}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="text-[11px] text-slate-500 font-bold">
                      {pickLang('যোগদানের তারিখ', 'Joining Date')}
                    </div>
                    <div className="font-bold text-slate-900">
                      {formatDateLoc(
                        currentRole === 'teacher' || currentRole === 'assistant_headteacher'
                          ? myTeacher?.joiningDate
                          : myStaff?.joiningDate
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* User Documents Section */}
            <div className="border-t border-slate-200 pt-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FileCheck className="w-4 h-4 text-emerald-700" />
                    {pickLang('আমার সংরক্ষিত নথিপত্র ও সনদপত্রসমূহ', 'My Archived Documents & Certificates')}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {currentRole === 'student'
                      ? pickLang(
                          'ডিজিটাল জন্ম নিবন্ধন, পিতার এনআইডি, মাতার এনআইডি ও প্রশংসাপত্র',
                          'Digital Birth Registration, Parent NIDs & Testimonials'
                        )
                      : pickLang(
                          'এসএসসি, এইচএসসি, অনার্স, মাস্টার্স, প্রশিক্ষণ, এনআইডি ও ডিজিটাল স্বাক্ষর',
                          'SSC, HSC, Honours, Masters, Training, NID & Digital Signature'
                        )}
                  </p>
                </div>
                <button
                  onClick={() => {
                    const target =
                      currentRole === 'teacher' || currentRole === 'assistant_headteacher'
                        ? {
                            id: myTeacher.id,
                            role: 'teacher' as UserRole,
                            name: pickLang(myTeacher.nameBangla, myTeacher.nameEnglish),
                            identifier: myTeacher.employeeId,
                          }
                        : currentRole === 'student'
                        ? {
                            id: myStudent.id,
                            role: 'student' as UserRole,
                            name: pickLang(myStudent.nameBangla, myStudent.nameEnglish),
                            identifier: `${pickLang('রোল', 'Roll')} ${myStudent.rollNo}`,
                          }
                        : {
                            id: myStaff.id,
                            role: 'staff' as UserRole,
                            name: pickLang(myStaff.nameBangla, myStaff.nameEnglish),
                            identifier: myStaff.employeeId,
                          };
                    openUploadModalFor(target);
                  }}
                  className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" /> {pickLang('নতুন নথি আপলোড করুন', 'Upload New Document')}
                </button>
              </div>

              {/* Document List */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {managedDocuments
                  .filter(
                    (d) =>
                      d.userId ===
                      (currentRole === 'teacher' || currentRole === 'assistant_headteacher'
                        ? myTeacher?.id
                        : currentRole === 'student'
                        ? myStudent?.id
                        : myStaff?.id)
                  )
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
                              ? pickLang('✓ অনুমোদিত', '✓ Approved')
                              : doc.status === 'pending'
                              ? pickLang('অপেক্ষমান', 'Pending Approval')
                              : pickLang('✕ বাতিল', '✕ Rejected')}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">v{formatNumLoc(doc.version)}</span>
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
                            <strong>{pickLang('বাতিলের কারণ:', 'Reason:')}</strong> {doc.rejectionReason}
                          </div>
                        )}
                        {doc.correctionNotes && (
                          <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-900">
                            <strong>{pickLang('নির্দেশনা:', 'Instructions:')}</strong> {doc.correctionNotes}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-[11px]">
                        <button
                          onClick={() => setPreviewDoc(doc)}
                          className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" /> {pickLang('প্রিভিউ', 'Preview')}
                        </button>
                        <a
                          href={doc.fileUrl}
                          download={doc.fileName}
                          className="text-blue-700 hover:text-blue-800 font-bold flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" /> {pickLang('ডাউনলোড', 'Download')}
                        </a>
                        <button
                          onClick={() => {
                            const target =
                              currentRole === 'teacher' || currentRole === 'assistant_headteacher'
                                ? {
                                    id: myTeacher.id,
                                    role: 'teacher' as UserRole,
                                    name: pickLang(myTeacher.nameBangla, myTeacher.nameEnglish),
                                  }
                                : {
                                    id: myStudent.id,
                                    role: 'student' as UserRole,
                                    name: pickLang(myStudent.nameBangla, myStudent.nameEnglish),
                                  };
                            openUploadModalFor(target, doc.id);
                          }}
                          className="text-amber-700 hover:text-amber-800 font-bold flex items-center gap-1"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> {pickLang('প্রতিস্থাপন', 'Replace')}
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
          <div className="space-y-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <VerticalMenuBox
              compact
              activeId={profileCategory}
              ariaLabel={pickLang('প্রোফাইল শ্রেণিবিভাগ', 'Profile Categories')}
              items={[
                {
                  id: 'teachers',
                  label: pickLang('শিক্ষকবৃন্দ', 'Teachers'),
                  icon: Briefcase,
                  meta: formatNumLoc(teachers.length),
                  onClick: () => setProfileCategory('teachers'),
                },
                {
                  id: 'students',
                  label: pickLang('শিক্ষার্থীবৃন্দ', 'Students'),
                  icon: GraduationCap,
                  meta: formatNumLoc(students.length),
                  onClick: () => setProfileCategory('students'),
                },
                {
                  id: 'staff',
                  label: pickLang('কর্মকর্তা-কর্মচারী', 'Staff'),
                  icon: Building,
                  meta: formatNumLoc(staffMembers.length),
                  onClick: () => setProfileCategory('staff'),
                },
                {
                  id: 'guardians',
                  label: pickLang('অভিভাবকবৃন্দ', 'Guardians'),
                  icon: Users,
                  meta: formatNumLoc(guardianProfiles.length),
                  onClick: () => setProfileCategory('guardians'),
                },
              ]}
            />

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder={pickLang('নাম, আইডি, মোবাইল বা রোল খুঁজুন...', 'Search by name, ID, mobile, or roll...')}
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
                  <option value="all">{pickLang('সকল শ্রেণি', 'All Classes')}</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getClassNameLocalized(c, language)}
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
                const displayName = pickLang(tch.nameBangla, tch.nameEnglish);
                const resolvedTchPhoto =
                  tch.id === 't-1'
                    ? headteacherProfile.photoUrl ||
                      (teacherPhotos['t-1'] && !teacherPhotos['t-1'].includes('images.unsplash.com')
                        ? teacherPhotos['t-1']
                        : null)
                    : teacherPhotos[tch.id] || tch.photoUrl;
                return (
                  <div
                    key={tch.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800 font-bold text-lg overflow-hidden">
                          {resolvedTchPhoto ? (
                            <img src={resolvedTchPhoto} alt={displayName} className="w-full h-full object-cover" />
                          ) : tch.id === 't-1' ? (
                            <User className="w-6 h-6 text-emerald-700" />
                          ) : (
                            displayName.charAt(0)
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-bold text-slate-900">{displayName}</h3>
                            {hasPending && (
                              <span className="text-[9px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.2 rounded">
                                {pickLang('অপেক্ষমান ড্রাফট', 'Pending Draft')}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {getDesignationLocalized(tch.designation, language)}
                          </p>
                          <span className="text-[10px] font-mono text-emerald-700 font-bold">{tch.employeeId}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-xl space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">{pickLang('মোবাইল:', 'Mobile:')}</span>
                        <span className="font-mono font-bold text-slate-800">{localizeDigits(tch.mobile, language)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">{pickLang('যোগ্যতা:', 'Qualification:')}</span>
                        <span className="font-semibold text-slate-800 truncate max-w-[170px]">
                          {tch.qualification?.trim() || tch.qualifications?.trim() || pickLang('উল্লেখ করা হয়নি', 'Not specified')}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">{pickLang('অনুমোদিত নথি:', 'Approved Docs:')}</span>
                        <span className="font-bold text-emerald-700">
                          {pickLang(`${formatNumLoc(userDocs.length)} টি সংরক্ষিত`, `${userDocs.length} Archived`)}
                        </span>
                      </div>
                      {tch.assignedClasses && tch.assignedClasses.length > 0 && (
                        <div className="pt-1 flex flex-wrap gap-1">
                          {tch.assignedClasses.slice(0, 3).map((ac, idx) => (
                            <span
                              key={idx}
                              className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 text-[10px] font-semibold"
                            >
                              {getClassNameLocalized(ac.classId, language, classes)} ({getSectionNameLocalized(ac.section, language)}) · {ac.subject}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <button
                        onClick={() => openTeacherEditor(tch)}
                        className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                      >
                        <Edit className="w-3.5 h-3.5" /> {pickLang('প্রোফাইল সম্পাদনা', 'Edit Profile')}
                      </button>
                      <button
                        onClick={() =>
                          openUploadModalFor({
                            id: tch.id,
                            role: 'teacher',
                            name: displayName,
                            identifier: tch.employeeId,
                          })
                        }
                        className="text-blue-700 hover:text-blue-800 font-bold flex items-center gap-1"
                      >
                        <Upload className="w-3.5 h-3.5" /> {pickLang('নথি আপলোড', 'Upload Doc')}
                      </button>
                      <button
                        onClick={() => setPrintProfileData({ type: 'teacher', data: tch })}
                        className="text-slate-600 hover:text-slate-800 font-bold flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" /> {pickLang('প্রিন্ট', 'Print')}
                      </button>
                      {isHeadteacher &&
                        tch.id !== 't-1' &&
                        tch.role !== 'headteacher' &&
                        tch.employeeId !== 'CCS-EMP-001' && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeletePerson({ type: 'teacher', id: tch.id, name: displayName })
                            }
                            className="text-rose-700 hover:text-rose-800 font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> {pickLang('ডিলিট', 'Delete')}
                          </button>
                        )}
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
                const displayName = pickLang(std.nameBangla, std.nameEnglish);
                return (
                  <div
                    key={std.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-800 font-bold text-lg overflow-hidden">
                          {std.photoUrl ? (
                            <img src={std.photoUrl} alt={displayName} className="w-full h-full object-cover" />
                          ) : (
                            displayName.charAt(0)
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-bold text-slate-900">{displayName}</h3>
                            {hasPending && (
                              <span className="text-[9px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.2 rounded">
                                {pickLang('অপেক্ষমান', 'Pending')}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 font-semibold">
                            {getClassNameLocalized(std.classId, language, classes)} • {getSectionNameLocalized(std.section, language)}
                          </p>
                          <span className="text-[10px] font-mono text-blue-700 font-black">
                            {pickLang('রোল:', 'Roll:')} {formatNumLoc(std.rollNo)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-xl space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">{pickLang('পিতা:', 'Father:')}</span>
                        <span className="font-medium text-slate-800 truncate max-w-[180px]">{std.fatherName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">{pickLang('জন্ম নিবন্ধন:', 'Birth Reg:')}</span>
                        <span className="font-mono text-slate-800 font-bold">
                          {std.birthRegNo ? localizeDigits(std.birthRegNo, language) : pickLang('আপলোড বাকি', 'Pending Upload')}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">{pickLang('সংরক্ষিত নথি:', 'Archived Docs:')}</span>
                        <span className="font-bold text-blue-700">
                          {pickLang(`${formatNumLoc(userDocs.length)} টি সনদ`, `${userDocs.length} Docs`)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <button
                        onClick={() => openStudentEditor(std)}
                        className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                      >
                        <Edit className="w-3.5 h-3.5" /> {pickLang('প্রোফাইল', 'Profile')}
                      </button>
                      <button
                        onClick={() =>
                          openUploadModalFor({
                            id: std.id,
                            role: 'student',
                            name: displayName,
                            identifier: `${pickLang('রোল', 'Roll')} ${std.rollNo}`,
                          })
                        }
                        className="text-blue-700 hover:text-blue-800 font-bold flex items-center gap-1"
                      >
                        <Upload className="w-3.5 h-3.5" /> {pickLang('নথি', 'Documents')}
                      </button>
                      <button
                        onClick={() => setPrintProfileData({ type: 'student', data: std })}
                        className="text-slate-600 hover:text-slate-800 font-bold flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" /> {pickLang('প্রিন্ট', 'Print')}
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
              {filteredStaff.map((stf) => {
                const displayName = pickLang(stf.nameBangla, stf.nameEnglish);
                return (
                  <div
                    key={stf.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition space-y-3 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-800 font-bold text-lg overflow-hidden">
                        {stf.photoUrl ? (
                          <img src={stf.photoUrl} alt={displayName} className="w-full h-full object-cover" />
                        ) : (
                          displayName.charAt(0)
                        )}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900">{displayName}</h3>
                        <p className="text-[11px] text-slate-500">
                          {getDesignationLocalized(stf.designation, language)}
                        </p>
                        <span className="text-[10px] font-mono text-indigo-700 font-bold">{stf.employeeId}</span>
                      </div>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-xl space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">{pickLang('মোবাইল:', 'Mobile:')}</span>
                        <span className="font-mono font-bold text-slate-800">{localizeDigits(stf.mobile, language)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">{pickLang('এনআইডি:', 'NID:')}</span>
                        <span className="font-mono text-slate-800">
                          {stf.nidNo ? localizeDigits(stf.nidNo, language) : pickLang('আপলোড বাকি', 'Pending Upload')}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <button
                        onClick={() => {
                          setEditStaffForm(stf);
                          setIsEditingStaff(true);
                        }}
                        className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                      >
                        <Edit className="w-3.5 h-3.5" /> {pickLang('সম্পাদনা', 'Edit')}
                      </button>
                      <button
                        onClick={() =>
                          openUploadModalFor({
                            id: stf.id,
                            role: 'staff',
                            name: displayName,
                            identifier: stf.employeeId,
                          })
                        }
                        className="text-blue-700 hover:text-blue-800 font-bold flex items-center gap-1"
                      >
                        <Upload className="w-3.5 h-3.5" /> {pickLang('নথি', 'Documents')}
                      </button>
                      <button
                        onClick={() => setPrintProfileData({ type: 'staff', data: stf })}
                        className="text-slate-600 hover:text-slate-800 font-bold flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" /> {pickLang('প্রিন্ট', 'Print')}
                      </button>
                      {isHeadteacher &&
                        stf.mobile?.replace(/[^0-9]/g, '').slice(-11) !== '01324221733' &&
                        stf.mobile?.replace(/[^0-9]/g, '').slice(-11) !== '01792997726' && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeletePerson({ type: 'staff', id: stf.id, name: displayName })
                            }
                            className="text-rose-700 hover:text-rose-800 font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> {pickLang('ডিলিট', 'Delete')}
                          </button>
                        )}
                    </div>
                  </div>
                );
              })}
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
                      <p className="text-[11px] text-purple-700 font-semibold">
                        {pickLang('শিক্ষার্থী:', 'Student:')} {g.studentNameBangla}
                      </p>
                      <span className="text-[10px] text-slate-500">{g.occupation}</span>
                    </div>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">{pickLang('মোবাইল:', 'Mobile:')}</span>
                      <span className="font-mono font-bold text-slate-800">{localizeDigits(g.mobile, language)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">{pickLang('এনআইডি:', 'NID:')}</span>
                      <span className="font-mono text-slate-800">{localizeDigits(g.nidNo, language)}</span>
                    </div>
                    <div className="text-slate-600 truncate">{g.address}</div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <button
                      onClick={() => {
                        setEditGuardianForm(g);
                        setIsEditingGuardian(true);
                      }}
                      className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                    >
                      <Edit className="w-3.5 h-3.5" /> {pickLang('তথ্য সম্পাদনা', 'Edit Info')}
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
            <div className="flex items-center justify-between border-b pb-3 flex-wrap gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-700" />
                  {pickLang('প্রধান শিক্ষক অনুমোদন ড্যাশবোর্ড', 'Headteacher Approval Dashboard')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {pickLang(
                    'শিক্ষক, শিক্ষার্থী ও কর্মচারীদের প্রস্তাবিত প্রোফাইল পরিবর্তন এবং আপলোডকৃত নথিপত্র পর্যালোচনা ও অনুমোদন',
                    'Review and approve proposed profile changes and uploaded documents across teachers, students, and staff'
                  )}
                </p>
              </div>
              <span className="px-3 py-1 bg-amber-100 text-amber-900 rounded-full text-xs font-bold">
                {pickLang(`মোট ${formatNumLoc(totalPendingCount)}টি অপেক্ষমান আবেদন`, `${totalPendingCount} Pending Requests`)}
              </span>
            </div>

            {/* A. Pending Profile Submissions Queue */}
            <div className="space-y-3">
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-700" />
                {pickLang(
                  `১. প্রোফাইল তথ্য পরিবর্তনের আবেদন (${formatNumLoc(pendingProfilesCount)}টি)`,
                  `1. Profile Update Requests (${pendingProfilesCount})`
                )}
              </h3>

              {pendingProfilesCount === 0 ? (
                <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                  {pickLang('বর্তমানে কোনো প্রোফাইল সম্পাদনার আবেদন অপেক্ষমান নেই।', 'No pending profile update requests.')}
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
                              {getRoleLabelLocalized(sub.userRole, language)}
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono">
                              {pickLang('তারিখ:', 'Date:')} {formatDateLoc(sub.submittedAt.slice(0, 10))}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 font-semibold">
                            {pickLang('আবেদনকারী:', 'Submitted by:')} {sub.submittedBy} •{' '}
                            {pickLang('শনাক্তকারী:', 'Identifier:')} {sub.userIdentifier}
                          </p>
                          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                            <span className="font-bold text-amber-900">
                              {pickLang('পরিবর্তিত ফিল্ডসমূহ:', 'Changed Fields:')}
                            </span>
                            {sub.changedFields.map((f) => (
                              <span key={f} className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded font-mono">
                                {fieldLabels[f] || f}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
                          <button
                            onClick={() => setReviewSubmission(sub)}
                            className="flex-1 md:flex-initial px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-bold transition flex items-center justify-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> {pickLang('তুলনা দেখুন', 'Review Changes')}
                          </button>
                          {(sub.userRole !== 'headteacher' || isAdmin) ? (
                            <>
                              <button
                                onClick={async () => {
                                  const res = await approveProfileSubmission(sub.id);
                                  setActionFeedback({
                                    type: res.success ? 'success' : 'error',
                                    text: localizeServerMessage(res.message, language),
                                  });
                                }}
                                className="flex-1 md:flex-initial px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold transition flex items-center justify-center gap-1 shadow-sm"
                              >
                                <Check className="w-3.5 h-3.5" /> {pickLang('অনুমোদন', 'Approve')}
                              </button>
                              <button
                                onClick={() =>
                                  setPendingConfirmRejectProfile({ kind: 'submission', submission: sub })
                                }
                                className="flex-1 md:flex-initial px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" /> {pickLang('বাতিল', 'Reject')}
                              </button>
                            </>
                          ) : (
                            <span className="px-3 py-1.5 bg-amber-100 border border-amber-300 text-amber-950 rounded-xl font-bold text-[11px]">
                              {pickLang('শুধুমাত্র অ্যাডমিন অনুমোদনযোগ্য', 'Admin Approval Only')}
                            </span>
                          )}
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
                {pickLang(
                  `২. আপলোডকৃত নতুন নথিপত্র ও সনদপত্রের আবেদন (${formatNumLoc(pendingDocsCount)}টি)`,
                  `2. Pending Uploaded Documents (${pendingDocsCount})`
                )}
              </h3>

              {pendingDocsCount === 0 ? (
                <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                  {pickLang('বর্তমানে কোনো নথিপত্র অনুমোদনের অপেক্ষায় নেই।', 'No uploaded documents awaiting approval.')}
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
                            <span className="text-[10px] text-slate-500 font-mono">{formatDateLoc(doc.uploadDate)}</span>
                          </div>
                          <h4 className="font-bold text-slate-900 text-sm mt-1.5">{doc.title}</h4>
                          <p className="text-[11px] text-slate-700 mt-0.5">
                            {pickLang('ব্যবহারকারী:', 'User:')} <strong>{doc.userNameBangla}</strong> (
                            {getRoleLabelLocalized(doc.userRole, language)})
                          </p>
                          <div className="text-[10px] text-slate-500 mt-1">
                            {pickLang('ফাইল:', 'File:')} {doc.fileName} ({formatFileSize(doc.fileSize)})
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-amber-200 pt-2.5">
                          <button
                            onClick={() => setPreviewDoc(doc)}
                            className="text-slate-800 hover:text-black font-bold flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> {pickLang('প্রিভিউ', 'Preview')}
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={async () => {
                                const res = await approveDocument(doc.id);
                                setActionFeedback({
                                  type: res.success ? 'success' : 'error',
                                  text: localizeServerMessage(res.message, language),
                                });
                              }}
                              className="px-2.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold text-[11px]"
                            >
                              {pickLang('অনুমোদন', 'Approve')}
                            </button>
                            <button
                              onClick={() =>
                                setPendingConfirmRejectProfile({ kind: 'document', doc })
                              }
                              className="px-2.5 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                            >
                              {pickLang('বাতিল', 'Reject')}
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
              <select
                value={selectedDocCategory}
                onChange={(e) => setSelectedDocCategory(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
              >
                <option value="all">
                  {pickLang(`সকল ক্যাটাগরি (${formatNumLoc(managedDocuments.length)})`, `All Categories (${managedDocuments.length})`)}
                </option>
                <option value="ssc_certificate">{categoryLabels.ssc_certificate}</option>
                <option value="hsc_certificate">{categoryLabels.hsc_certificate}</option>
                <option value="honours_certificate">{categoryLabels.honours_certificate}</option>
                <option value="masters_certificate">{categoryLabels.masters_certificate}</option>
                <option value="training_certificate">{categoryLabels.training_certificate}</option>
                <option value="nid">{categoryLabels.nid}</option>
                <option value="birth_certificate">{categoryLabels.birth_certificate}</option>
                <option value="father_nid">{categoryLabels.father_nid}</option>
                <option value="mother_nid">{categoryLabels.mother_nid}</option>
                <option value="signature">{categoryLabels.signature}</option>
              </select>

              <select
                value={selectedDocStatus}
                onChange={(e) => setSelectedDocStatus(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
              >
                <option value="all">{pickLang('সকল স্ট্যাটাস', 'All Statuses')}</option>
                <option value="approved">{pickLang('অনুমোদিত', 'Approved')}</option>
                <option value="pending">{pickLang('অপেক্ষমান', 'Pending')}</option>
                <option value="rejected">{pickLang('বাতিলকৃত', 'Rejected')}</option>
              </select>

              <select
                value={selectedRoleFilter}
                onChange={(e) => setSelectedRoleFilter(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
              >
                <option value="all">{pickLang('সকল ভূমিকা', 'All Roles')}</option>
                <option value="teachers">{pickLang('শিক্ষক', 'Teachers')}</option>
                <option value="students">{pickLang('শিক্ষার্থী', 'Students')}</option>
                <option value="staff">{pickLang('কর্মচারী', 'Staff')}</option>
              </select>
            </div>

            <button
              onClick={() =>
                openUploadModalFor({
                  id: 't-1',
                  role: 'headteacher',
                  name: pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish),
                  identifier: 'CCS-HT-001',
                })
              }
              className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Upload className="w-3.5 h-3.5" /> {pickLang('প্রাতিষ্ঠানিক নথি সংরক্ষণ', 'Upload Institutional Document')}
            </button>
          </div>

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
                        ? pickLang('✓ অনুমোদিত', '✓ Approved')
                        : doc.status === 'pending'
                        ? pickLang('অপেক্ষমান', 'Pending')
                        : pickLang('✕ বাতিলকৃত', '✕ Rejected')}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">v{formatNumLoc(doc.version)}</span>
                  </div>

                  <h3 className="font-bold text-slate-900 text-sm mt-2">{doc.title}</h3>
                  <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                    {categoryLabels[doc.category] || doc.category}
                  </p>
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-100 mt-2 space-y-0.5 text-[10px] text-slate-600">
                    <div>
                      {pickLang('ব্যবহারকারী:', 'User:')} <strong>{doc.userNameBangla}</strong> (
                      {getRoleLabelLocalized(doc.userRole, language)})
                    </div>
                    <div>
                      {pickLang('ফাইল:', 'File:')} {doc.fileName}
                    </div>
                    <div className="flex justify-between">
                      <span>
                        {pickLang('আকার:', 'Size:')} {formatFileSize(doc.fileSize)}
                      </span>
                      <span>
                        {pickLang('আপলোড:', 'Uploaded:')} {formatDateLoc(doc.uploadDate)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <button
                    onClick={() => setPreviewDoc(doc)}
                    className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> {pickLang('প্রিভিউ', 'Preview')}
                  </button>
                  <a
                    href={doc.fileUrl}
                    download={doc.fileName}
                    className="text-blue-700 hover:text-blue-800 font-bold flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> {pickLang('ডাউনলোড', 'Download')}
                  </a>
                  <button
                    onClick={() => setDeleteDocConfirm(doc)}
                    className="text-rose-600 hover:text-rose-800 font-bold flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> {pickLang('মুছুন', 'Delete')}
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
            <div className="flex items-center justify-between border-b pb-3 flex-wrap gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-500" />
                  {pickLang('অনুপস্থিত নথিপত্র নিরীক্ষা রিপোর্ট', 'Missing Documents Audit Report')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {pickLang(
                    'যেসব শিক্ষার্থী ও শিক্ষকের ডিজিটাল জন্ম নিবন্ধন, এনআইডি বা শিক্ষাগত সনদ এখনও জমা পড়েনি তাদের তালিকা',
                    'List of students and teachers whose birth certificates, NIDs, or academic certificates are still pending'
                  )}
                </p>
              </div>
              <span className="px-3 py-1 bg-rose-100 text-rose-800 font-bold rounded-full text-xs">
                {pickLang(
                  `মোট ${formatNumLoc(missingDocumentsReport.totalCount)} জনের নথি অসম্পূর্ণ`,
                  `${missingDocumentsReport.totalCount} Profiles Incomplete`
                )}
              </span>
            </div>

            {/* Missing Student Documents */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-blue-700" />
                {pickLang(
                  `শিক্ষার্থীদের অনুপস্থিত নথিপত্র (${formatNumLoc(missingDocumentsReport.students.length)} জন)`,
                  `Students with Missing Documents (${missingDocumentsReport.students.length})`
                )}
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
                      {pickLang('এখনই আপলোড', 'Upload Now')}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Missing Teacher Documents */}
            <div className="space-y-2 pt-4 border-t border-slate-200">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-emerald-700" />
                {pickLang(
                  `শিক্ষকদের অনুপস্থিত নথিপত্র (${formatNumLoc(missingDocumentsReport.teachers.length)} জন)`,
                  `Teachers with Missing Documents (${missingDocumentsReport.teachers.length})`
                )}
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
                      {pickLang('আপলোড করুন', 'Upload')}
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
              {pickLang('প্রোফাইল ও নথিপত্র অনুমোদন ও পরিবর্তন লগ', 'Profile & Document Approval Audit Trail')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {pickLang(
                'কার দ্বারা, কোন তারিখে কোন তথ্য অনুমোদিত বা বাতিল করা হয়েছে তার প্রাতিষ্ঠানিক অডিট রেকর্ড',
                'Institutional audit records showing who approved or rejected each profile submission and when'
              )}
            </p>
          </div>

          <div className="space-y-3">
            {pendingProfileSubmissions.map((sub) => (
              <div key={sub.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    {sub.userNameBangla} ({getRoleLabelLocalized(sub.userRole, language)})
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
                      ? pickLang('অনুমোদিত', 'Approved')
                      : sub.status === 'pending'
                      ? pickLang('অপেক্ষমান', 'Pending')
                      : pickLang('বাতিলকৃত', 'Rejected')}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {pickLang('জমা:', 'Submitted:')} {formatDateLoc(sub.submittedAt.slice(0, 10))} •{' '}
                  {pickLang('আবেদনকারী:', 'Submitted by:')} {sub.submittedBy}
                </div>
                {sub.reviewedAt && (
                  <div className="text-[11px] text-emerald-800 font-semibold">
                    {pickLang('অনুমোদনকারী:', 'Reviewed by:')}{' '}
                    {sub.reviewedByName || pickLang('প্রধান শিক্ষক', 'Headteacher')} (
                    {formatDateLoc(sub.reviewedAt.slice(0, 10))})
                  </div>
                )}
                {sub.rejectionReason && (
                  <div className="text-[11px] text-rose-700 font-semibold">
                    {pickLang('বাতিলের কারণ:', 'Rejection Reason:')} {sub.rejectionReason}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      </>
      )}

      {/* ---------------- FULL-PAGE SCROLLABLE SUB-VIEWS ---------------- */}

      {/* A. DIFF COMPARISON REVIEW FULL-PAGE VIEW */}
      {reviewSubmission && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 to-emerald-950 text-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setReviewSubmission(null)}
                className="min-h-[40px] px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickLang('ফিরে যান', 'Back')}</span>
              </button>
              <div>
                <h3 className="font-bold text-base">
                  {pickLang('প্রোফাইল পরিবর্তন প্রস্তাব পর্যালোচনা', 'Profile Update Diff Review')}
                </h3>
                <p className="text-xs text-emerald-200 mt-0.5">
                  {reviewSubmission.userNameBangla} ({getRoleLabelLocalized(reviewSubmission.userRole, language)}) •{' '}
                  {reviewSubmission.userIdentifier}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4 text-xs">
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-950">
              <strong>{pickLang('মনোযোগ দিন:', 'Notice:')}</strong>{' '}
              {pickLang(
                'অনুমোদন না দেওয়া পর্যন্ত পূর্ববর্তী অনুমোদিত তথ্য অপরিবর্তিত থাকবে। অনুমোদন দিলে নতুন তথ্য অফিশিয়াল প্রোফাইলে প্রকাশিত হবে।',
                'Previously approved data remains unchanged until approval. Approving will immediately publish the updated profile details.'
              )}
            </div>

            <div className="border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-100 text-[11px] text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">{pickLang('ফিল্ড / তথ্যের ধরন', 'Field')}</th>
                    <th className="p-2.5">{pickLang('পূর্বের অনুমোদিত তথ্য', 'Previous Approved Value')}</th>
                    <th className="p-2.5 text-emerald-800">{pickLang('প্রস্তাবিত নতুন তথ্য', 'Proposed New Value')}</th>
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
                        <td className="p-2.5 text-slate-500 line-through break-all">
                          {typeof oldVal === 'object' ? JSON.stringify(oldVal) : String(oldVal)}
                        </td>
                        <td className="p-2.5 font-bold text-emerald-800 bg-emerald-50/50 break-all">
                          {typeof newVal === 'object' ? JSON.stringify(newVal) : String(newVal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 text-xs">
            <button
              onClick={() => setReviewSubmission(null)}
              className="min-h-[44px] px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold cursor-pointer"
            >
              {pickLang('বন্ধ করুন', 'Close')}
            </button>
            {reviewSubmission.status === 'pending' &&
              isHeadteacher &&
              (reviewSubmission.userRole !== 'headteacher' || isAdmin) && (
              <>
                <button
                  onClick={() => {
                    const sub = reviewSubmission;
                    setReviewSubmission(null);
                    setPendingConfirmRejectProfile({ kind: 'submission', submission: sub });
                  }}
                  className="min-h-[44px] px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> {pickLang('প্রত্যাখ্যান করুন', 'Reject')}
                </button>
                <button
                  onClick={async () => {
                    const res = await approveProfileSubmission(reviewSubmission.id);
                    setActionFeedback({
                      type: res.success ? 'success' : 'error',
                      text: localizeServerMessage(res.message, language),
                    });
                    setReviewSubmission(null);
                  }}
                  className="min-h-[44px] px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> {pickLang('অনুমোদন ও প্রকাশ করুন', 'Approve & Publish')}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* B. PROFILE / DOCUMENT REJECTION CONFIRMATION MODAL */}
      <ConfirmRejectModal
        isOpen={Boolean(pendingConfirmRejectProfile)}
        itemLabel={
          pendingConfirmRejectProfile?.kind === 'submission'
            ? pendingConfirmRejectProfile.submission.userNameBangla
            : pendingConfirmRejectProfile?.kind === 'document'
            ? pendingConfirmRejectProfile.doc.title
            : undefined
        }
        isSubmitting={isRejectingProfileItem}
        onCancel={() => {
          if (!isRejectingProfileItem) setPendingConfirmRejectProfile(null);
        }}
        onConfirm={async () => {
          if (!pendingConfirmRejectProfile) return;
          setIsRejectingProfileItem(true);
          const res =
            pendingConfirmRejectProfile.kind === 'submission'
              ? await rejectProfileSubmission(pendingConfirmRejectProfile.submission.id, 'Rejected')
              : await rejectDocument(pendingConfirmRejectProfile.doc.id, 'Rejected');
          setIsRejectingProfileItem(false);
          setActionFeedback({
            type: res.success ? 'success' : 'error',
            text: localizeServerMessage(res.message, language),
          });
          setPendingConfirmRejectProfile(null);
        }}
      />

      {/* D. DOCUMENT UPLOAD FULL-PAGE VIEW */}
      {showUploadModal && uploadTargetUser && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-7 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickLang('ফিরে যান', 'Back')}</span>
              </button>
              <div>
                <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                  <Upload className="w-4 h-4 text-emerald-700" />
                  {pickLang('নথিপত্র আপলোড ও আর্কাইভিং', 'Upload & Archive Document')}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {pickLang('প্রাপক:', 'For:')} <strong>{uploadTargetUser.name}</strong> (
                  {getRoleLabelLocalized(uploadTargetUser.role, language)})
                </p>
              </div>
            </div>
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

          <div className="space-y-4 max-w-2xl">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('নথিপত্রের শিরোনাম:', 'Document Title:')}
              </label>
              <input
                type="text"
                placeholder={pickLang(
                  'যেমন: এম.এসসি পদার্থবিজ্ঞান সনদ / ডিজিটাল জন্ম নিবন্ধন / এসএসসি মার্কশিট',
                  'e.g. M.Sc Physics Certificate / Birth Registration / SSC Marksheet'
                )}
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="w-full min-h-[44px] p-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('ডকুমেন্ট ক্যাটাগরি:', 'Document Category:')}
              </label>
              <select
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
                className="w-full min-h-[44px] p-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none font-bold"
              >
                {uploadTargetUser.role === 'student' ? (
                  <>
                    <option value="birth_certificate">{categoryLabels.birth_certificate}</option>
                    <option value="father_nid">{categoryLabels.father_nid}</option>
                    <option value="mother_nid">{categoryLabels.mother_nid}</option>
                    <option value="other_education">
                      {pickLang('পূর্ববর্তী বিদ্যালয়ের প্রশংসাপত্র / রিপোর্ট কার্ড', 'Previous School Testimonial / Report Card')}
                    </option>
                    <option value="other">{categoryLabels.other}</option>
                  </>
                ) : (
                  <>
                    <option value="nid">{categoryLabels.nid}</option>
                    <option value="birth_certificate">{categoryLabels.birth_certificate}</option>
                    <option value="ssc_certificate">{categoryLabels.ssc_certificate}</option>
                    <option value="hsc_certificate">{categoryLabels.hsc_certificate}</option>
                    <option value="honours_certificate">{categoryLabels.honours_certificate}</option>
                    <option value="masters_certificate">{categoryLabels.masters_certificate}</option>
                    <option value="training_certificate">{categoryLabels.training_certificate}</option>
                    <option value="experience_certificate">{categoryLabels.experience_certificate}</option>
                    <option value="signature">{categoryLabels.signature}</option>
                    <option value="other">{categoryLabels.other}</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang(
                  'ফাইল নির্বাচন করুন — PDF, JPG, JPEG, PNG — সর্বোচ্চ ১০ মেগাবাইট:',
                  'Select File — PDF, JPG, JPEG, PNG — Max 10MB:'
                )}
              </label>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/jpg,image/webp"
                onChange={handleFileChange}
                className="w-full p-3 text-xs border border-dashed border-slate-300 rounded-xl bg-slate-50 cursor-pointer"
              />
              {docFile && (
                <div className="mt-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between">
                  <span className="font-bold text-emerald-900 truncate">{docFile.name}</span>
                  <span className="text-[10px] text-emerald-700 font-mono">{formatFileSize(docFile.size)}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              onClick={() => setShowUploadModal(false)}
              className="min-h-[44px] px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold cursor-pointer"
            >
              {pickLang('বাতিল', 'Cancel')}
            </button>
            <button
              onClick={handleExecuteUpload}
              disabled={uploading || !docFile}
              className="min-h-[44px] px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {uploading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" /> {pickLang('সংরক্ষণ হচ্ছে...', 'Saving...')}
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" /> {pickLang('স্থায়ীভাবে আপলোড ও সংরক্ষণ', 'Upload & Archive Permanently')}
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* E. DOCUMENT PREVIEW FULL-PAGE VIEW */}
      {previewDoc && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="min-h-[40px] px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickLang('ফিরে যান', 'Back')}</span>
              </button>
              <div>
                <h3 className="font-bold text-sm truncate max-w-md">{previewDoc.title}</h3>
                <p className="text-[11px] text-emerald-300 mt-0.5">
                  {pickLang('ব্যবহারকারী:', 'User:')} {previewDoc.userNameBangla} (
                  {getRoleLabelLocalized(previewDoc.userRole, language)}) • {previewDoc.fileName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={previewDoc.fileUrl}
                download={previewDoc.fileName}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> {pickLang('ডাউনলোড', 'Download')}
              </a>
            </div>
          </div>

          <div className="p-5 bg-slate-100 flex items-center justify-center min-h-[420px]">
            {previewDoc.mimeType === 'application/pdf' ? (
              <div className="w-full h-[650px] bg-white rounded-xl shadow border border-slate-200 overflow-hidden">
                <iframe src={previewDoc.fileUrl} title={previewDoc.title} className="w-full h-full border-0" />
              </div>
            ) : (
              <img
                src={previewDoc.fileUrl}
                alt={previewDoc.title}
                className="max-h-[650px] max-w-full rounded-xl object-contain shadow border border-slate-200"
              />
            )}
          </div>
        </div>
      )}

      {/* F. PRINT PROFILE FULL-PAGE VIEW */}
      {printProfileData && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-xs">
          <div className="p-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPrintProfileData(null)}
                className="min-h-[40px] px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickLang('ফিরে যান', 'Back')}</span>
              </button>
              <h3 className="font-bold text-sm">
                {pickLang('অফিসিয়াল বায়োডাটা প্রিন্ট প্রিভিউ', 'Official Biodata Print Preview')}
              </h3>
            </div>
            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> {pickLang('প্রিন্ট করুন', 'Print')}
            </button>
          </div>

          <div className="p-6 sm:p-8 bg-white space-y-5" id="printable-biodata">
            <div className="text-center border-b-2 border-emerald-800 pb-3 space-y-1">
              <h1 className="text-xl font-black text-emerald-950 font-serif">
                {pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish)}
              </h1>
              <p className="text-[11px] font-semibold text-slate-600">
                {language === 'bn' ? schoolInfo.nameEnglish : schoolInfo.nameBangla}
              </p>
              <p className="text-[10px] text-slate-500 font-mono">
                {pickLang('স্কুল কোড:', 'School Code:')} {localizeDigits(schoolInfo.schoolCode, language)} • EMIS:{' '}
                {localizeDigits(schoolInfo.emisCode, language)} •{' '}
                {pickLang(
                  `${schoolInfo.upazilaBangla}, ${schoolInfo.districtBangla}`,
                  `${schoolInfo.upazilaEnglish}, ${schoolInfo.districtEnglish}`
                )}
              </p>
              <div className="inline-block px-3 py-0.5 bg-emerald-50 text-emerald-950 font-black rounded border border-emerald-300 text-xs mt-1">
                {printProfileData.type === 'teacher'
                  ? pickLang('শিক্ষক ও কর্মকর্তার প্রাতিষ্ঠানিক পূর্ণাঙ্গ বায়োডাটা', 'Official Teacher & Faculty Biodata')
                  : printProfileData.type === 'student'
                  ? pickLang('শিক্ষার্থীর প্রাতিষ্ঠানিক তথ্য ও অভিভাবক বিবরণী', 'Official Student & Guardian Profile Sheet')
                  : pickLang('কর্মচারী প্রাতিষ্ঠানিক বিবরণী', 'Official Staff Profile Sheet')}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 border rounded">
                <span className="text-slate-500 block text-[10px]">{pickLang('পূর্ণ নাম — বাংলা:', 'Full Name — Bangla:')}</span>
                <span className="font-bold text-slate-900">{printProfileData.data.nameBangla}</span>
              </div>
              <div className="p-2.5 border rounded">
                <span className="text-slate-500 block text-[10px]">{pickLang('পূর্ণ নাম — ইংরেজি:', 'Full Name — English:')}</span>
                <span className="font-bold text-slate-900">{printProfileData.data.nameEnglish}</span>
              </div>
              <div className="p-2.5 border rounded">
                <span className="text-slate-500 block text-[10px]">
                  {printProfileData.type === 'student'
                    ? pickLang('শ্রেণি:', 'Class:')
                    : pickLang('পদবি:', 'Designation:')}
                </span>
                <span className="font-bold text-slate-900">
                  {printProfileData.data.designation
                    ? getDesignationLocalized(printProfileData.data.designation, language)
                    : getClassNameLocalized(printProfileData.data.classId, language, classes)}
                </span>
              </div>
              <div className="p-2.5 border rounded">
                <span className="text-slate-500 block text-[10px]">
                  {printProfileData.type === 'student' ? pickLang('রোল নম্বর:', 'Roll No.:') : pickLang('আইডি:', 'Employee ID:')}
                </span>
                <span className="font-mono font-bold text-slate-900">
                  {printProfileData.data.employeeId || formatNumLoc(printProfileData.data.rollNo || 0)}
                </span>
              </div>
              <div className="p-2.5 border rounded">
                <span className="text-slate-500 block text-[10px]">{pickLang('মোবাইল নম্বর:', 'Mobile Number:')}</span>
                <span className="font-mono font-bold text-slate-900">
                  {localizeDigits(printProfileData.data.mobile || '', language)}
                </span>
              </div>
              <div className="p-2.5 border rounded">
                <span className="text-slate-500 block text-[10px]">
                  {printProfileData.type === 'student'
                    ? pickLang('জন্ম নিবন্ধন নম্বর:', 'Birth Registration No.:')
                    : pickLang('জাতীয় পরিচয়পত্র নম্বর:', 'National ID No.:')}
                </span>
                <span className="font-mono font-bold text-slate-900">
                  {printProfileData.data.nidNo
                    ? localizeDigits(printProfileData.data.nidNo, language)
                    : printProfileData.data.birthRegNo
                    ? localizeDigits(printProfileData.data.birthRegNo, language)
                    : pickLang('সংরক্ষিত', 'Archived')}
                </span>
              </div>
              {printProfileData.data.presentAddress && (
                <div className="p-2.5 border rounded sm:col-span-2">
                  <span className="text-slate-500 block text-[10px]">{pickLang('বর্তমান ঠিকানা:', 'Present Address:')}</span>
                  <span className="font-medium text-slate-900">{printProfileData.data.presentAddress}</span>
                </div>
              )}
              {printProfileData.data.permanentAddress && (
                <div className="p-2.5 border rounded sm:col-span-2">
                  <span className="text-slate-500 block text-[10px]">{pickLang('স্থায়ী ঠিকানা:', 'Permanent Address:')}</span>
                  <span className="font-medium text-slate-900">{printProfileData.data.permanentAddress}</span>
                </div>
              )}
            </div>

            <div className="pt-8 flex items-end justify-between border-t border-slate-200 text-center text-[11px]">
              <div>
                <div className="w-40 border-b border-slate-700 mx-auto mb-1 mt-12"></div>
                <span className="font-semibold text-slate-700">{pickLang('সংশ্লিষ্ট ব্যক্তির স্বাক্ষর', 'Signature of Individual')}</span>
              </div>
              <HeadteacherSignatureBlock
                signatureUrl={schoolInfo.headteacherSignatureUrl}
                headteacherName={pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish)}
                designation={pickLang('প্রধান শিক্ষকের স্বাক্ষর ও সিল', 'Headteacher Signature & Seal')}
                align="center"
              />
            </div>
          </div>
        </div>
      )}

      {/* G. EDIT TEACHER PROFILE FULL-PAGE VIEW */}
      {isEditingTeacher && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-7 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsEditingTeacher(false)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickLang('ফিরে যান', 'Back')}</span>
              </button>
              <h3 className="font-bold text-base text-slate-900">
                {pickLang('শিক্ষক প্রোফাইল ও বিষয়বণ্টন সম্পাদনা', 'Edit Teacher Profile & Assignments')}
              </h3>
            </div>
          </div>

          {!(isAdmin || (isHeadteacher && editTeacherForm.role !== 'headteacher')) && (
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-950">
              <strong>{pickLang('অনুমোদন বিজ্ঞপ্তি:', 'Approval Notice:')}</strong>{' '}
              {editTeacherForm.role === 'headteacher'
                ? pickLang(
                    'প্রধান শিক্ষকের প্রোফাইল পরিবর্তনের আবেদনটি অ্যাডমিন (01792997726) অনুমোদনের পর কার্যকর হবে।',
                    'Headteacher profile changes take effect once approved by Admin (01792997726).'
                  )
                : pickLang(
                    'আপনার প্রেরিত পরিবর্তনটি প্রধান শিক্ষকের অনুমোদনের পর অফিশিয়াল প্রোফাইলে কার্যকর হবে।',
                    'Submitted changes will take effect in your official profile once approved by the Headteacher.'
                  )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('শিক্ষকের নাম — বাংলা:', 'Teacher Name — Bangla:')}
              </label>
              <input
                type="text"
                value={editTeacherForm.nameBangla || ''}
                onChange={(e) => setEditTeacherForm({ ...editTeacherForm, nameBangla: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('শিক্ষকের নাম — ইংরেজি:', 'Teacher Name — English:')}
              </label>
              <input
                type="text"
                value={editTeacherForm.nameEnglish || ''}
                onChange={(e) => setEditTeacherForm({ ...editTeacherForm, nameEnglish: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('মোবাইল নম্বর:', 'Mobile Number:')}
              </label>
              <BangladeshPhoneInput
                value={editTeacherForm.mobile || ''}
                onChange={(val) => setEditTeacherForm({ ...editTeacherForm, mobile: val })}
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('ইমেইল ঠিকানা:', 'Email Address:')}
              </label>
              <input
                type="email"
                value={editTeacherForm.email || ''}
                onChange={(e) => setEditTeacherForm({ ...editTeacherForm, email: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('শিক্ষাগত যোগ্যতা ও ডিগ্রি:', 'Qualifications & Degrees:')}
              </label>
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
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('জাতীয় পরিচয়পত্র নম্বর:', 'National ID Number:')}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={editTeacherForm.nidNo || ''}
                onChange={(e) => setEditTeacherForm({ ...editTeacherForm, nidNo: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm"
              />
            </div>
          </div>

          <TeacherClassAssignmentsEditor
            assignments={editTeacherForm.assignedClasses || []}
            onChange={(next) =>
              setEditTeacherForm({
                ...editTeacherForm,
                assignedClasses: next,
                subjectsTaught: Array.from(new Set(next.map((r) => r.subject.trim()).filter(Boolean))),
              })
            }
          />

          <BangladeshAddressFields
            presentAddress={editTeacherForm.presentAddressObj || EMPTY_BANGLADESH_ADDRESS}
            permanentAddress={editTeacherForm.permanentAddressObj || EMPTY_BANGLADESH_ADDRESS}
            sameAsPresent={Boolean(editTeacherForm.sameAsPresentAddress)}
            onChangePresent={(next) => setEditTeacherForm({ ...editTeacherForm, presentAddressObj: next })}
            onChangePermanent={(next) => setEditTeacherForm({ ...editTeacherForm, permanentAddressObj: next })}
            onChangeSameAsPresent={(same) => setEditTeacherForm({ ...editTeacherForm, sameAsPresentAddress: same })}
            pickLang={pickLang}
            language={language}
          />

          <div>
            <label className="font-bold text-slate-700 block mb-1">
              {pickLang('শিক্ষক পরিচিতি ও বায়ো:', 'Teacher Bio:')}
            </label>
            <textarea
              rows={3}
              value={editTeacherForm.publicBio || ''}
              onChange={(e) => setEditTeacherForm({ ...editTeacherForm, publicBio: e.target.value })}
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <div>
              {isHeadteacher &&
                editTeacherForm.id &&
                editTeacherForm.id !== 't-1' &&
                editTeacherForm.role !== 'headteacher' &&
                editTeacherForm.employeeId !== 'CCS-EMP-001' && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDeletePerson({
                        type: 'teacher',
                        id: editTeacherForm.id!,
                        name: pickLang(
                          editTeacherForm.nameBangla || editTeacherForm.nameEnglish || 'Teacher',
                          editTeacherForm.nameEnglish || editTeacherForm.nameBangla || 'Teacher'
                        ),
                      })
                    }
                    className="min-h-[44px] px-4 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{pickLang('ডিলিট', 'Delete')}</span>
                  </button>
                )}
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsEditingTeacher(false)}
                className="min-h-[44px] px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                onClick={() => handleSaveTeacherEdit(editTeacherForm.id || myTeacher.id)}
                className="min-h-[44px] px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold shadow-sm cursor-pointer"
              >
                {isAdmin || (isHeadteacher && editTeacherForm.role !== 'headteacher')
                  ? pickLang('সংরক্ষণ করুন', 'Save Changes')
                  : editTeacherForm.role === 'headteacher'
                  ? pickLang('অ্যাডমিন অনুমোদনের জন্য জমা দিন', 'Submit for Admin Approval')
                  : pickLang('প্রধান শিক্ষকের অনুমোদনে জমা দিন', 'Submit for Headteacher Approval')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* H. EDIT STUDENT PROFILE FULL-PAGE VIEW (NO STUDENT NID FIELD!) */}
      {isEditingStudent && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-7 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsEditingStudent(false)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickLang('ফিরে যান', 'Back')}</span>
              </button>
              <h3 className="font-bold text-base text-slate-900">
                {pickLang('শিক্ষার্থী প্রোফাইল তথ্য সম্পাদনা', 'Edit Student Profile')}
              </h3>
            </div>
          </div>

          {!isHeadteacher && (
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-950">
              <strong>{pickLang('অনুমোদন বিজ্ঞপ্তি:', 'Approval Notice:')}</strong>{' '}
              {pickLang(
                'প্রেরিত পরিবর্তনটি প্রধান শিক্ষকের অনুমোদনের পর কার্যকর হবে।',
                'Submitted changes will take effect after Headteacher approval.'
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('শিক্ষার্থীর নাম — বাংলা:', 'Student Name — Bangla:')}
              </label>
              <input
                type="text"
                value={editStudentForm.nameBangla || ''}
                onChange={(e) => setEditStudentForm({ ...editStudentForm, nameBangla: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('শিক্ষার্থীর নাম — ইংরেজি:', 'Student Name — English:')}
              </label>
              <input
                type="text"
                value={editStudentForm.nameEnglish || ''}
                onChange={(e) => setEditStudentForm({ ...editStudentForm, nameEnglish: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('রক্তের গ্রুপ:', 'Blood Group:')}
              </label>
              <select
                value={editStudentForm.bloodGroup || 'A+'}
                onChange={(e) => setEditStudentForm({ ...editStudentForm, bloodGroup: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-sm"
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
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('মোবাইল নম্বর:', 'Mobile Number:')}
              </label>
              <BangladeshPhoneInput
                value={editStudentForm.mobile || ''}
                onChange={(val) => setEditStudentForm({ ...editStudentForm, mobile: val })}
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('পিতার নাম (বাংলায়):', "Father's Name (Bangla):")}
              </label>
              <input
                type="text"
                value={editStudentForm.fatherNameBangla || ''}
                onChange={(e) =>
                  setEditStudentForm({
                    ...editStudentForm,
                    fatherNameBangla: e.target.value,
                    fatherName: e.target.value || editStudentForm.fatherNameEnglish || '',
                  })
                }
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('পিতার নাম (ইংরেজিতে):', "Father's Name (English):")}
              </label>
              <input
                type="text"
                value={editStudentForm.fatherNameEnglish || ''}
                onChange={(e) => setEditStudentForm({ ...editStudentForm, fatherNameEnglish: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('মাতার নাম (বাংলায়):', "Mother's Name (Bangla):")}
              </label>
              <input
                type="text"
                value={editStudentForm.motherNameBangla || ''}
                onChange={(e) =>
                  setEditStudentForm({
                    ...editStudentForm,
                    motherNameBangla: e.target.value,
                    motherName: e.target.value || editStudentForm.motherNameEnglish || '',
                  })
                }
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('মাতার নাম (ইংরেজিতে):', "Mother's Name (English):")}
              </label>
              <input
                type="text"
                value={editStudentForm.motherNameEnglish || ''}
                onChange={(e) => setEditStudentForm({ ...editStudentForm, motherNameEnglish: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('পিতার এনআইডি:', "Father's NID:")}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={editStudentForm.fatherNid || ''}
                onChange={(e) => setEditStudentForm({ ...editStudentForm, fatherNid: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm"
                placeholder={pickLang('পিতার NID নম্বর', "Father's NID number")}
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('মাতার এনআইডি:', "Mother's NID:")}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={editStudentForm.motherNid || ''}
                onChange={(e) => setEditStudentForm({ ...editStudentForm, motherNid: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm"
                placeholder={pickLang('মাতার NID নম্বর', "Mother's NID number")}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('ডিজিটাল জন্ম নিবন্ধন নম্বর — ১৭ ডিজিট:', 'Digital Birth Registration No. — 17 Digits:')}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={editStudentForm.birthRegNo || ''}
                onChange={(e) => setEditStudentForm({ ...editStudentForm, birthRegNo: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm"
                placeholder="20147718910003298"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <DocumentUploadInput
              label={pickLang('পিতার এনআইডি ছবি', "Father's NID Image")}
              value={editStudentForm.fatherNidImage || ''}
              onChange={(dataUrl) => setEditStudentForm({ ...editStudentForm, fatherNidImage: dataUrl })}
              pickLang={pickLang}
            />
            <DocumentUploadInput
              label={pickLang('মাতার এনআইডি ছবি', "Mother's NID Image")}
              value={editStudentForm.motherNidImage || ''}
              onChange={(dataUrl) => setEditStudentForm({ ...editStudentForm, motherNidImage: dataUrl })}
              pickLang={pickLang}
            />
            <DocumentUploadInput
              label={pickLang('জন্ম নিবন্ধন সনদ (ছবি/PDF)', 'Birth Certificate (Image/PDF)')}
              value={editStudentForm.birthCertificateImage || ''}
              fileName={editStudentForm.birthCertificateFileName || ''}
              accept="image/png,image/jpeg,image/jpg,image/webp,application/pdf"
              allowPdf
              onChange={(dataUrl, fName) =>
                setEditStudentForm({
                  ...editStudentForm,
                  birthCertificateImage: dataUrl,
                  birthCertificateFileName: fName || '',
                })
              }
              pickLang={pickLang}
            />
          </div>

          <BangladeshAddressFields
            presentAddress={editStudentForm.presentAddressObj || EMPTY_BANGLADESH_ADDRESS}
            permanentAddress={editStudentForm.permanentAddressObj || EMPTY_BANGLADESH_ADDRESS}
            sameAsPresent={Boolean(editStudentForm.sameAsPresentAddress)}
            onChangePresent={(next) => setEditStudentForm({ ...editStudentForm, presentAddressObj: next })}
            onChangePermanent={(next) => setEditStudentForm({ ...editStudentForm, permanentAddressObj: next })}
            onChangeSameAsPresent={(same) => setEditStudentForm({ ...editStudentForm, sameAsPresentAddress: same })}
            pickLang={pickLang}
            language={language}
          />

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              onClick={() => setIsEditingStudent(false)}
              className="min-h-[44px] px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold cursor-pointer"
            >
              {pickLang('বাতিল', 'Cancel')}
            </button>
            <button
              onClick={() => handleSaveStudentEdit(editStudentForm.id || myStudent.id)}
              className="min-h-[44px] px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold shadow-sm cursor-pointer"
            >
              {isHeadteacher
                ? pickLang('সংরক্ষণ করুন', 'Save Changes')
                : pickLang('প্রধান শিক্ষকের অনুমোদনে জমা দিন', 'Submit for Headteacher Approval')}
            </button>
          </div>
        </div>
      )}

      {/* H2. EDIT STAFF PROFILE FULL-PAGE VIEW */}
      {isEditingStaff && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-7 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsEditingStaff(false)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickLang('ফিরে যান', 'Back')}</span>
              </button>
              <h3 className="font-bold text-base text-slate-900">
                {pickLang('কর্মচারী প্রোফাইল তথ্য সম্পাদনা', 'Edit Staff Profile')}
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('নাম — বাংলা:', 'Name — Bangla:')}
              </label>
              <input
                type="text"
                value={editStaffForm.nameBangla || ''}
                onChange={(e) => setEditStaffForm({ ...editStaffForm, nameBangla: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('মোবাইল নম্বর:', 'Mobile Number:')}
              </label>
              <BangladeshPhoneInput
                value={editStaffForm.mobile || ''}
                onChange={(val) => setEditStaffForm({ ...editStaffForm, mobile: val })}
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('শিক্ষাগত যোগ্যতা:', 'Education:')}
              </label>
              <input
                type="text"
                value={editStaffForm.education || ''}
                onChange={(e) => setEditStaffForm({ ...editStaffForm, education: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('জাতীয় পরিচয়পত্র নম্বর:', 'National ID Number:')}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={editStaffForm.nidNo || ''}
                onChange={(e) => setEditStaffForm({ ...editStaffForm, nidNo: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <div>
              {isHeadteacher &&
                editStaffForm.id &&
                editStaffForm.mobile?.replace(/[^0-9]/g, '').slice(-11) !== '01324221733' &&
                editStaffForm.mobile?.replace(/[^0-9]/g, '').slice(-11) !== '01792997726' && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDeletePerson({
                        type: 'staff',
                        id: editStaffForm.id!,
                        name: pickLang(
                          editStaffForm.nameBangla || editStaffForm.nameEnglish || 'Staff',
                          editStaffForm.nameEnglish || editStaffForm.nameBangla || 'Staff'
                        ),
                      })
                    }
                    className="min-h-[44px] px-4 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{pickLang('ডিলিট', 'Delete')}</span>
                  </button>
                )}
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsEditingStaff(false)}
                className="min-h-[44px] px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                onClick={() => handleSaveStaffEdit(editStaffForm.id || myStaff.id)}
                className="min-h-[44px] px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold shadow-sm cursor-pointer"
              >
                {pickLang('সংরক্ষণ করুন', 'Save Changes')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* H3. EDIT GUARDIAN PROFILE FULL-PAGE VIEW */}
      {isEditingGuardian && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-7 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsEditingGuardian(false)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{pickLang('ফিরে যান', 'Back')}</span>
              </button>
              <h3 className="font-bold text-base text-slate-900">
                {pickLang('অভিভাবক প্রোফাইল তথ্য সম্পাদনা', 'Edit Guardian Profile')}
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('অভিভাবকের নাম:', 'Guardian Name:')}
              </label>
              <input
                type="text"
                value={editGuardianForm.nameBangla || ''}
                onChange={(e) => setEditGuardianForm({ ...editGuardianForm, nameBangla: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('মোবাইল নম্বর:', 'Mobile Number:')}
              </label>
              <BangladeshPhoneInput
                value={editGuardianForm.mobile || ''}
                onChange={(val) => setEditGuardianForm({ ...editGuardianForm, mobile: val })}
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('পেশা:', 'Occupation:')}
              </label>
              <input
                type="text"
                value={editGuardianForm.occupation || ''}
                onChange={(e) => setEditGuardianForm({ ...editGuardianForm, occupation: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {pickLang('ঠিকানা:', 'Address:')}
              </label>
              <input
                type="text"
                value={editGuardianForm.address || ''}
                onChange={(e) => setEditGuardianForm({ ...editGuardianForm, address: e.target.value })}
                className="w-full min-h-[44px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              onClick={() => setIsEditingGuardian(false)}
              className="min-h-[44px] px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold cursor-pointer"
            >
              {pickLang('বাতিল', 'Cancel')}
            </button>
            <button
              onClick={() => handleSaveGuardianEdit(editGuardianForm.id || myGuardian?.id || '')}
              className="min-h-[44px] px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold shadow-sm cursor-pointer"
            >
              {pickLang('সংরক্ষণ করুন', 'Save Changes')}
            </button>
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
              <h3 className="font-bold text-sm text-slate-900">
                {pickLang('নথিপত্র মুছে ফেলার নিশ্চিতকরণ', 'Confirm Document Deletion')}
              </h3>
            </div>
            <p className="text-slate-600">
              {pickLang(
                `আপনি কি নিশ্চিতভাবে "${deleteDocConfirm.title}" নথিটি মুছে ফেলতে চান? এটি সার্ভার ও ডাটাবেজ থেকে স্থায়ীভাবে মুছে যাবে।`,
                `Are you sure you want to delete "${deleteDocConfirm.title}"? This document will be permanently removed from the server database.`
              )}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => setDeleteDocConfirm(null)}
                className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                onClick={async () => {
                  const res = await deleteManagedDocument(deleteDocConfirm.id);
                  setActionFeedback({
                    type: res.success ? 'success' : 'error',
                    text: localizeServerMessage(res.message, language),
                  });
                  setDeleteDocConfirm(null);
                }}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-bold shadow-sm"
              >
                {pickLang('স্থায়ীভাবে মুছুন', 'Delete Permanently')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* J. PERMANENT ACCOUNT DELETION CONFIRMATION MODAL */}
      {confirmDeletePerson && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl border border-rose-200 text-xs">
            <div className="flex items-center gap-3 text-rose-700">
              <div className="p-2.5 bg-rose-100 rounded-xl">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  {pickLang('অ্যাকাউন্ট স্থায়ীভাবে ডিলিট', 'Delete Account Permanently')}
                </h3>
                <p className="text-[11px] text-slate-500">{confirmDeletePerson.name}</p>
              </div>
            </div>
            <p className="text-slate-700 leading-relaxed">
              {pickLang(
                'আপনি কি নিশ্চিতভাবে এই অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলতে চান?',
                'Are you sure you want to permanently delete this account?'
              )}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isDeletingPerson}
                onClick={() => setConfirmDeletePerson(null)}
                className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold cursor-pointer"
              >
                {pickLang('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={isDeletingPerson}
                onClick={async () => {
                  setIsDeletingPerson(true);
                  const res =
                    confirmDeletePerson.type === 'teacher'
                      ? deleteTeacher(confirmDeletePerson.id)
                      : await deleteStaffMember(confirmDeletePerson.id);
                  setIsDeletingPerson(false);
                  setActionFeedback({
                    type: res.success ? 'success' : 'error',
                    text: localizeServerMessage(res.message, language),
                  });
                  if (res.success) {
                    if (confirmDeletePerson.type === 'teacher' && editTeacherForm.id === confirmDeletePerson.id) {
                      setIsEditingTeacher(false);
                    }
                    if (confirmDeletePerson.type === 'staff' && editStaffForm.id === confirmDeletePerson.id) {
                      setIsEditingStaff(false);
                    }
                  }
                  setConfirmDeletePerson(null);
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl font-bold shadow-sm cursor-pointer"
              >
                {isDeletingPerson
                  ? pickLang('মুছে ফেলা হচ্ছে...', 'Deleting...')
                  : pickLang('স্থায়ীভাবে মুছুন', 'Delete Permanently')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
