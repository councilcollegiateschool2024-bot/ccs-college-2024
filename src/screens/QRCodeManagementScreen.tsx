import React, { useState, useEffect, useMemo } from 'react';
import JSZip from 'jszip';
import { useSchool } from '../context/SchoolContext';
import { QRAttendanceService } from '../services/qrAttendanceService';
import { UserQRCodeData } from '../types';
import {
  getClassNameLocalized,
  getSectionNameLocalized,
  getDesignationLocalized,
  localizeServerMessage,
} from '../data/translations';
import { localizeDigits } from '../utils/dateUtils';
import {
  QrCode,
  Users,
  GraduationCap,
  Download,
  Printer,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Eye,
  X,
  FileArchive,
  Briefcase,
} from 'lucide-react';
import { VerticalMenuBox } from '../components/common/VerticalMenuBox';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface QRCodeManagementScreenProps {
  onOpenQRScanner?: () => void;
  onBack?: () => void;
}

export const QRCodeManagementScreen: React.FC<QRCodeManagementScreenProps> = ({
  onOpenQRScanner,
  onBack,
}) => {
  const {
    schoolInfo,
    campusConfig,
    students,
    teachers,
    staffMembers,
    classes,
    sections,
    regenerateUserQR,
    batchGetQRTokens,
    studentPhotos,
    teacherPhotos,
    language,
    pickLang,
    formatNumLoc,
    t,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<'students' | 'teachers' | 'staff'>('students');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [qrCache, setQrCache] = useState<Record<string, { tokenData: UserQRCodeData; dataUrl: string }>>({});
  const [isLoadingQRs, setIsLoadingQRs] = useState(false);
  const [isRegeneratingId, setIsRegeneratingId] = useState<string | null>(null);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [zipProgress, setZipProgress] = useState<string>('');

  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [pendingRegenTarget, setPendingRegenTarget] = useState<{
    userId: string;
    userType: 'student' | 'teacher' | 'staff';
    name: string;
  } | null>(null);

  const [viewCardPerson, setViewCardPerson] = useState<{
    userType: 'student' | 'teacher' | 'staff';
    person: any;
    qrData: { tokenData: UserQRCodeData; dataUrl: string };
  } | null>(null);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setStatusBanner({ type, message });
    setTimeout(() => setStatusBanner(null), 4500);
  };

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (selectedClass !== 'all' && s.classId !== selectedClass) return false;
      if (selectedSection !== 'all' && s.section !== selectedSection) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName =
          (s.nameBangla && s.nameBangla.toLowerCase().includes(q)) ||
          (s.nameEnglish && s.nameEnglish.toLowerCase().includes(q));
        const matchRoll = s.rollNo.toString().includes(q);
        const matchId = s.id.toLowerCase().includes(q);
        return matchName || matchRoll || matchId;
      }
      return true;
    });
  }, [students, selectedClass, selectedSection, searchQuery]);

  const filteredTeachers = useMemo(() => {
    return teachers.filter((tchr) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName =
          (tchr.nameBangla && tchr.nameBangla.toLowerCase().includes(q)) ||
          (tchr.nameEnglish && tchr.nameEnglish.toLowerCase().includes(q));
        const matchDesig = tchr.designation?.toLowerCase().includes(q);
        const matchPhone = tchr.mobile?.includes(q) || tchr.phone?.includes(q);
        const matchId = tchr.id.toLowerCase().includes(q) || (tchr.employeeId && tchr.employeeId.toLowerCase().includes(q));
        return matchName || matchDesig || matchPhone || matchId;
      }
      return true;
    });
  }, [teachers, searchQuery]);

  const filteredStaff = useMemo(() => {
    return (staffMembers || [])
      .filter((stf) => !(stf as any).accountDeleted && stf.status !== 'deleted')
      .filter((stf) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName =
            (stf.nameBangla && stf.nameBangla.toLowerCase().includes(q)) ||
            (stf.nameEnglish && stf.nameEnglish.toLowerCase().includes(q));
          const matchDesig = stf.designation?.toLowerCase().includes(q);
          const matchPhone = stf.mobile?.includes(q) || (stf as any).phone?.includes(q);
          const matchId = stf.id.toLowerCase().includes(q) || (stf.employeeId && stf.employeeId.toLowerCase().includes(q));
          return matchName || matchDesig || matchPhone || matchId;
        }
        return true;
      });
  }, [staffMembers, searchQuery]);

  useEffect(() => {
    let isMounted = true;

    const loadVisibleQRs = async () => {
      const targetType: 'student' | 'teacher' | 'staff' =
        activeTab === 'students' ? 'student' : activeTab === 'teachers' ? 'teacher' : 'staff';
      const visibleList =
        activeTab === 'students'
          ? filteredStudents
          : activeTab === 'teachers'
          ? filteredTeachers
          : filteredStaff;
      const idsToFetch = visibleList.filter((item) => !qrCache[item.id]).map((item) => item.id);

      if (idsToFetch.length === 0) return;

      setIsLoadingQRs(true);
      try {
        const res = await batchGetQRTokens(targetType, idsToFetch);
        if (!isMounted) return;

        const newCacheEntries: Record<string, { tokenData: UserQRCodeData; dataUrl: string }> = {};

        for (const item of res.tokens || []) {
          const qrText = typeof item?.qrString === 'string' ? item.qrString.trim() : '';
          if (!qrText) continue;
          try {
            const dataUrl = await QRAttendanceService.generateQRCodeDataUrl(qrText, {
              width: 320,
              margin: 1,
            });
            newCacheEntries[item.userId] = {
              tokenData: {
                userId: item.userId,
                userType: targetType,
                token: item.token,
                version: item.version,
                hash: '',
                generatedAt: new Date().toISOString(),
                isRevoked: false,
                qrString: qrText,
              },
              dataUrl,
            };
          } catch (err) {
            console.error('Failed to generate dataUrl for', item.userId, err);
          }
        }

        setQrCache((prev) => ({ ...prev, ...newCacheEntries }));
      } catch (err) {
        console.error('Failed to batch load QR tokens', err);
      } finally {
        if (isMounted) setIsLoadingQRs(false);
      }
    };

    loadVisibleQRs();

    return () => {
      isMounted = false;
    };
  }, [activeTab, filteredStudents, filteredTeachers, filteredStaff, batchGetQRTokens]);

  const executeRegenerate = async () => {
    if (!pendingRegenTarget) return;
    const { userId, userType, name } = pendingRegenTarget;
    setPendingRegenTarget(null);
    setIsRegeneratingId(userId);

    try {
      const updated = await regenerateUserQR(userId, userType);
      const updatedQr = typeof updated?.qrString === 'string' ? updated.qrString.trim() : '';
      if (!updated || updated.success === false || !updatedQr) {
        throw new Error(updated?.error || 'QR token unavailable');
      }
      const dataUrl = await QRAttendanceService.generateQRCodeDataUrl(updatedQr, {
        width: 320,
        margin: 1,
      });

      const tokenDataObj: UserQRCodeData = {
        userId,
        userType,
        token: updated.token || '',
        version: updated.version || 1,
        hash: '',
        generatedAt: new Date().toISOString(),
        isRevoked: false,
        qrString: updated.qrString || '',
      };

      setQrCache((prev) => ({
        ...prev,
        [userId]: {
          tokenData: tokenDataObj,
          dataUrl,
        },
      }));

      if (viewCardPerson && viewCardPerson.person.id === userId) {
        setViewCardPerson({
          ...viewCardPerson,
          qrData: { tokenData: tokenDataObj, dataUrl },
        });
      }

      showNotice(
        'success',
        pickLang(
          `সফলভাবে ${name}-এর জন্য নতুন কিউআর কোড তৈরি করা হয়েছে!`,
          `Successfully generated new QR code for ${name}!`
        )
      );
    } catch (err: any) {
      showNotice(
        'error',
        pickLang(
          `কিউআর পুনর্নির্মাণে ব্যর্থ হয়েছে: ${localizeServerMessage(err?.message || 'Unknown error', 'bn')}`,
          `Failed to regenerate QR code: ${localizeServerMessage(err?.message || 'Unknown error', 'en')}`
        )
      );
    } finally {
      setIsRegeneratingId(null);
    }
  };

  const handleDownloadPNG = (userId: string, userType: 'student' | 'teacher' | 'staff', person: any) => {
    const cached = qrCache[userId];
    if (!cached) return;

    const pName = (person.nameBangla || person.nameEnglish || 'user').replace(/\s+/g, '_');
    const fileName =
      userType === 'student'
        ? `QR_Class-${person.classId}_Roll-${person.rollNo}_${pName}.png`
        : userType === 'staff'
        ? `QR_Staff_${(person.designation || 'Staff').replace(/\s+/g, '_')}_${pName}.png`
        : `QR_Teacher_${(person.designation || 'Faculty').replace(/\s+/g, '_')}_${pName}.png`;

    QRAttendanceService.downloadQRCodeImage(cached.dataUrl, fileName);
  };

  const handlePrintCard = (userId: string, userType: 'student' | 'teacher' | 'staff', person: any) => {
    const cached = qrCache[userId];
    if (!cached) return;

    const photoUrl =
      userType === 'student'
        ? studentPhotos[userId] || person.photoUrl
        : teacherPhotos[userId] || person.photoUrl;

    const pName = pickLang(person.nameBangla || person.nameEnglish, person.nameEnglish || person.nameBangla) || 'User';

    QRAttendanceService.printQRCodeCard({
      personName: pName,
      roleTitle:
        userType === 'student'
          ? pickLang('শিক্ষার্থী', 'Student')
          : getDesignationLocalized(person.designation || (userType === 'staff' ? 'কর্মচারী' : 'শিক্ষক'), language),
      idNumber:
        userType === 'student'
          ? pickLang(
              `${getClassNameLocalized(person.classId, 'bn')} • রোল: ${localizeDigits(person.rollNo, 'bn')}`,
              `${getClassNameLocalized(person.classId, 'en')} • Roll: ${person.rollNo}`
            )
          : person.employeeId || person.id,
      qrDataUrl: cached.dataUrl,
      photoUrl,
      schoolName: pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish),
      language,
      headteacherSignatureUrl: schoolInfo.headteacherSignatureUrl,
      headteacherName: pickLang(schoolInfo.headteacherNameBangla, schoolInfo.headteacherNameEnglish),
    });
  };

  const handleDownloadZip = async () => {
    const targetType: 'student' | 'teacher' | 'staff' =
      activeTab === 'students' ? 'student' : activeTab === 'teachers' ? 'teacher' : 'staff';
    const items =
      activeTab === 'students'
        ? filteredStudents
        : activeTab === 'teachers'
        ? filteredTeachers
        : filteredStaff;

    if (items.length === 0) {
      showNotice(
        'error',
        pickLang('ডাউনলোড করার জন্য কোনো রেকর্ড নেই।', 'No records available to download.')
      );
      return;
    }

    setIsExportingZip(true);
    setZipProgress(pickLang('কিউআর কোড প্রস্তুত হচ্ছে...', 'Preparing QR codes...'));

    try {
      const zip = new JSZip();
      const folderName =
        activeTab === 'students'
          ? `CCS_Students_QR_${selectedClass === 'all' ? 'All_Classes' : `Class_${selectedClass}`}`
          : activeTab === 'teachers'
          ? 'CCS_Teachers_QR'
          : 'CCS_Staff_QR';
      const folder = zip.folder(folderName);

      setZipProgress(
        pickLang(`টোকেন লোড হচ্ছে (${formatNumLoc(items.length)} টি)...`, `Loading tokens (${items.length})...`)
      );
      const batchRes = await batchGetQRTokens(targetType, items.map((it) => it.id));
      const tokens = batchRes.tokens || [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const tokenItem = tokens.find((tok) => tok.userId === item.id);
        const tokenQrText = typeof tokenItem?.qrString === 'string' ? tokenItem.qrString.trim() : '';
        if (!tokenItem || !tokenQrText) continue;

        const pName = pickLang((item as any).nameBangla, (item as any).nameEnglish) || 'person';
        setZipProgress(
          pickLang(
            `ছবি তৈরি হচ্ছে (${formatNumLoc(i + 1)}/${formatNumLoc(items.length)}): ${pName}`,
            `Generating (${i + 1}/${items.length}): ${pName}`
          )
        );

        const dataUrl = await QRAttendanceService.generateQRCodeDataUrl(tokenQrText, {
          width: 500,
          margin: 2,
        });

        if (!dataUrl.startsWith('data:image/png;base64,')) continue;
        const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');

        const fileName =
          activeTab === 'students'
            ? `Class_${(item as any).classId || 'All'}_Roll_${(item as any).rollNo ?? 0}_${pName.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`
            : activeTab === 'staff'
            ? `Staff_${pName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${item.id}.png`
            : `Teacher_${pName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${item.id}.png`;

        folder?.file(fileName, base64Data, { base64: true });
      }

      setZipProgress(pickLang('জিপ ফাইল কম্প্রেস হচ্ছে...', 'Compressing ZIP archive...'));
      const zipBlob = await zip.generateAsync({ type: 'blob' });

      const downloadUrl = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `${folderName}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);

      showNotice(
        'success',
        pickLang(`সফলভাবে ${folderName}.zip ডাউনলোড সম্পন্ন হয়েছে!`, `Successfully downloaded ${folderName}.zip!`)
      );
    } catch (err: any) {
      showNotice(
        'error',
        pickLang(`জিপ তৈরিতে সমস্যা হয়েছে: ${err.message}`, `Error generating ZIP file: ${err.message}`)
      );
    } finally {
      setIsExportingZip(false);
      setZipProgress('');
    }
  };

  const totalStudentsCount = students.length;
  const totalTeachersCount = teachers.length;
  const totalStaffCount = (staffMembers || []).filter((stf) => !(stf as any).accountDeleted && stf.status !== 'deleted').length;
  const schoolDisplayName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);
  const schoolAddress = pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-['Hind_Siliguri',sans-serif]">
      {/* Top Header */}
      <header className="bg-slate-900 border-b border-slate-800 px-4 py-3 sticky top-0 z-30 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <SubPageBackButton onBack={onBack} tone="dark" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <QrCode className="w-5 h-5 text-indigo-400" />
                <span>{pickLang('কিউআর কোড জেনারেটর ও কার্ড ব্যবস্থাপনা', 'QR Code Generator & ID Card Management')}</span>
              </h1>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {pickLang('অফিশিয়াল', 'Official')}
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              {schoolDisplayName} •{' '}
              {pickLang(
                'শিক্ষার্থী ও শিক্ষকদের নিরাপদ কিউআর আইডি কার্ড তৈরি, প্রিন্ট ও ব্যবস্থাপনা',
                'Generate, print, and manage encrypted QR ID cards for students and faculty'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {onOpenQRScanner && (
            <button
              onClick={onOpenQRScanner}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow transition"
            >
              <QrCode className="w-4 h-4" />
              <span>{pickLang('হাজিরা স্ক্যানার খুলুন', 'Open QR Scanner')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 space-y-6">
        {/* Status Banner */}
        {statusBanner && (
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 text-xs font-bold ${
              statusBanner.type === 'error'
                ? 'bg-rose-950/70 border-rose-700 text-rose-200'
                : 'bg-emerald-950/70 border-emerald-700 text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusBanner.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              )}
              <span>{statusBanner.message}</span>
            </div>
            <button onClick={() => setStatusBanner(null)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Single-Box Vertical Menu + ZIP Action */}
        <VerticalMenuBox
          title={pickLang('কিউআর কোড তালিকা মেনু', 'QR Code Directory Menu')}
          activeId={activeTab}
          items={[
            {
              id: 'students',
              label: pickLang('শিক্ষার্থী কিউআর কোড', 'Student QR Codes'),
              subtitle: pickLang('শ্রেণিভিত্তিক শিক্ষার্থীদের ডিজিটাল কিউআর আইডি কার্ড', 'Digital QR ID cards for enrolled students'),
              meta: formatNumLoc(totalStudentsCount),
              icon: GraduationCap,
              onClick: () => {
                setActiveTab('students');
                setSearchQuery('');
              },
            },
            {
              id: 'teachers',
              label: pickLang('শিক্ষক কিউআর কোড', 'Teacher QR Codes'),
              subtitle: pickLang('শিক্ষকদের অফিসিয়াল কিউআর আইডি কার্ড', 'Official QR ID cards for teachers'),
              meta: formatNumLoc(totalTeachersCount),
              icon: Users,
              onClick: () => {
                setActiveTab('teachers');
                setSearchQuery('');
              },
            },
            {
              id: 'staff',
              label: pickLang('অফিস স্টাফ ও হিসাবরক্ষক কিউআর কোড', 'Staff & Accountant QR Codes'),
              subtitle: pickLang('অফিস স্টাফ ও হিসাবরক্ষকদের অফিসিয়াল কিউআর আইডি কার্ড', 'Official QR ID cards for office staff & accountants'),
              meta: formatNumLoc(totalStaffCount),
              icon: Briefcase,
              onClick: () => {
                setActiveTab('staff');
                setSearchQuery('');
              },
            },
          ]}
        />

        <div className="flex items-center justify-end border-b border-slate-800 pb-3">

          <button
            onClick={handleDownloadZip}
            disabled={isExportingZip}
            className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg disabled:opacity-50 transition"
          >
            <FileArchive className="w-4 h-4" />
            <span>
              {isExportingZip
                ? zipProgress || pickLang('প্রসেসিং হচ্ছে...', 'Processing...')
                : activeTab === 'students'
                ? selectedClass === 'all'
                  ? pickLang('সকল শিক্ষার্থীর কিউআর জিপ ডাউনলোড', 'Download All Students QR ZIP')
                  : pickLang(
                      `${getClassNameLocalized(selectedClass, 'bn')}-এর কিউআর জিপ ডাউনলোড`,
                      `Download ${getClassNameLocalized(selectedClass, 'en')} QR ZIP`
                    )
                : activeTab === 'teachers'
                ? pickLang('সকল শিক্ষকের কিউআর জিপ ডাউনলোড', 'Download All Teachers QR ZIP')
                : pickLang('সকল স্টাফ ও কর্মচারীর কিউআর জিপ ডাউনলোড', 'Download All Staff QR ZIP')}
            </span>
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-3 shadow">
          <div className="flex items-center space-x-2 w-full md:w-auto flex-wrap gap-2">
            {activeTab === 'students' && (
              <>
                <div className="flex items-center space-x-1.5 text-xs text-slate-300">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <span>{pickLang('শ্রেণি:', 'Class:')}</span>
                  <select
                    value={selectedClass}
                    onChange={(e) => setSelectedClass(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="all">{pickLang(`সকল শ্রেণি (${formatNumLoc(students.length)})`, `All Classes (${students.length})`)}</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {pickLang(cls.nameBangla, cls.nameEnglish)} ({formatNumLoc(students.filter((s) => s.classId === cls.id).length)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center space-x-1.5 text-xs text-slate-300">
                  <span>{pickLang('শাখা:', 'Section:')}</span>
                  <select
                    value={selectedSection}
                    onChange={(e) => setSelectedSection(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="all">{pickLang('সকল শাখা', 'All Sections')}</option>
                    {sections.map((sec) => (
                      <option key={sec.id} value={sec.name}>
                        {getSectionNameLocalized(sec.name, language)}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder={
                activeTab === 'students'
                  ? pickLang('শিক্ষার্থীর নাম, রোল বা আইডি...', 'Student name, roll or ID...')
                  : activeTab === 'teachers'
                  ? pickLang('শিক্ষকের নাম, পদবি বা মোবাইল...', 'Teacher name, designation or mobile...')
                  : pickLang('স্টাফের নাম, পদবি বা মোবাইল...', 'Staff name, designation or mobile...')
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 shadow">
            <span className="text-slate-400 block">
              {activeTab === 'students'
                ? pickLang('মোট শিক্ষার্থী', 'Total Students')
                : activeTab === 'teachers'
                ? pickLang('মোট শিক্ষক', 'Total Teachers')
                : pickLang('মোট স্টাফ ও কর্মচারী', 'Total Staff')}
            </span>
            <span className="text-xl font-bold text-white mt-0.5 block">
              {formatNumLoc(
                activeTab === 'students'
                  ? filteredStudents.length
                  : activeTab === 'teachers'
                  ? filteredTeachers.length
                  : filteredStaff.length
              )}
            </span>
          </div>

          <div className="bg-emerald-950/30 border border-emerald-800/40 rounded-xl p-3 shadow">
            <span className="text-emerald-400 block">{pickLang('কিউআর তৈরি সম্পন্ন', 'QR Generated')}</span>
            <span className="text-xl font-bold text-emerald-400 mt-0.5 block">
              {formatNumLoc(
                activeTab === 'students'
                  ? filteredStudents.filter((s) => qrCache[s.id]).length
                  : activeTab === 'teachers'
                  ? filteredTeachers.filter((tchr) => qrCache[tchr.id]).length
                  : filteredStaff.filter((stf) => qrCache[stf.id]).length
              )}
            </span>
          </div>

          <div className="bg-indigo-950/30 border border-indigo-800/40 rounded-xl p-3 shadow">
            <span className="text-indigo-400 block">{pickLang('নিরাপত্তা মানদণ্ড', 'Security Standard')}</span>
            <span className="text-xs font-semibold text-indigo-300 mt-1 block">
              {pickLang('HMAC-SHA256 এনক্রিপ্টেড', 'HMAC-SHA256 Encrypted')}
            </span>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 shadow">
            <span className="text-slate-400 block">{pickLang('অবস্থান পরিসীমা (GPS)', 'GPS Geofence Range')}</span>
            <span className="text-xs font-semibold text-emerald-400 mt-1 block">
              {pickLang(
                `${formatNumLoc(campusConfig?.radiusMeters || 1000)} মিটার সক্রিয়`,
                `${campusConfig?.radiusMeters || 1000}m Radius Active`
              )}
            </span>
          </div>
        </div>

        {/* List Grid */}
        {isLoadingQRs && Object.keys(qrCache).length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-indigo-400" />
            <p className="text-sm">{pickLang('কিউআর কোডসমূহ প্রস্তুত করা হচ্ছে...', 'Generating QR codes...')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {activeTab === 'students'
              ? filteredStudents.map((student) => {
                  const cached = qrCache[student.id];
                  const photo = studentPhotos[student.id] || student.photoUrl;
                  const sName = pickLang(student.nameBangla, student.nameEnglish);

                  return (
                    <div
                      key={student.id}
                      className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 flex flex-col justify-between shadow-lg transition"
                    >
                      <div>
                        <div className="flex items-center space-x-3 mb-3">
                          {photo ? (
                            <img
                              src={photo}
                              alt={sName}
                              className="w-12 h-12 rounded-xl object-cover border border-white/20 shadow"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center font-bold text-slate-300 text-sm">
                              {sName.charAt(0)}
                            </div>
                          )}

                          <div className="overflow-hidden">
                            <h3 className="text-white font-bold text-sm truncate" title={sName}>
                              {sName}
                            </h3>
                            <p className="text-[11px] text-slate-400 truncate">
                              {getClassNameLocalized(student.classId, language)} • {getSectionNameLocalized(student.section, language)}
                            </p>
                            <p className="text-[11px] text-indigo-300 font-semibold">
                              {pickLang(`রোল: ${formatNumLoc(student.rollNo)}`, `Roll: ${student.rollNo}`)} • {pickLang('আইডি:', 'ID:')} {student.id}
                            </p>
                          </div>
                        </div>

                        <div className="bg-white rounded-xl p-3 flex flex-col items-center justify-center border shadow-inner mb-3">
                          {cached?.dataUrl ? (
                            <img src={cached.dataUrl} alt={`QR for ${sName}`} className="w-36 h-36 object-contain" />
                          ) : (
                            <div className="w-36 h-36 flex items-center justify-center text-slate-400 text-xs">
                              <RefreshCw className="w-6 h-6 animate-spin text-slate-400" />
                            </div>
                          )}
                          <span className="text-[9px] text-slate-500 font-mono mt-1 font-semibold uppercase">
                            CCS-ATT:{student.id}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-slate-800 text-xs">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() =>
                              cached &&
                              setViewCardPerson({
                                userType: 'student',
                                person: student,
                                qrData: cached,
                              })
                            }
                            disabled={!cached}
                            className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('বড় করে দেখুন', 'View Large Card')}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{pickLang('দেখুন', 'View')}</span>
                          </button>

                          <button
                            onClick={() => handlePrintCard(student.id, 'student', student)}
                            disabled={!cached}
                            className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('আইডি কার্ড প্রিন্ট করুন', 'Print ID Card')}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{t('print')}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() => handleDownloadPNG(student.id, 'student', student)}
                            disabled={!cached}
                            className="px-2 py-1.5 bg-indigo-600/80 hover:bg-indigo-600 text-white rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('PNG হিসেবে ডাউনলোড করুন', 'Download as PNG')}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{pickLang('PNG সেভ', 'Save PNG')}</span>
                          </button>

                          <button
                            onClick={() => setPendingRegenTarget({ userId: student.id, userType: 'student', name: sName })}
                            disabled={isRegeneratingId === student.id}
                            className="px-2 py-1.5 bg-slate-800 hover:bg-rose-950/60 text-slate-300 hover:text-rose-400 rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('নতুন কিউআর তৈরি করুন (পূর্বের কিউআর বাতিল হবে)', 'Regenerate QR (revokes old card)')}
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${isRegeneratingId === student.id ? 'animate-spin' : ''}`} />
                            <span>{pickLang('রিনিউ', 'Renew')}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              : activeTab === 'teachers'
              ? filteredTeachers.map((teacher) => {
                  const cached = qrCache[teacher.id];
                  const photo = teacherPhotos[teacher.id] || teacher.photoUrl;
                  const tName = pickLang(teacher.nameBangla, teacher.nameEnglish);

                  return (
                    <div
                      key={teacher.id}
                      className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 flex flex-col justify-between shadow-lg transition"
                    >
                      <div>
                        <div className="flex items-center space-x-3 mb-3">
                          {photo ? (
                            <img
                              src={photo}
                              alt={tName}
                              className="w-12 h-12 rounded-xl object-cover border border-white/20 shadow"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center font-bold text-slate-300 text-sm">
                              {tName.charAt(0)}
                            </div>
                          )}

                          <div className="overflow-hidden">
                            <h3 className="text-white font-bold text-sm truncate" title={tName}>
                              {tName}
                            </h3>
                            <p className="text-[11px] text-emerald-400 font-semibold truncate">
                              {getDesignationLocalized(teacher.designation || 'শিক্ষক', language)}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {pickLang('আইডি:', 'ID:')} {teacher.employeeId || teacher.id} • {localizeDigits(teacher.mobile || teacher.phone || '', language)}
                            </p>
                          </div>
                        </div>

                        <div className="bg-white rounded-xl p-3 flex flex-col items-center justify-center border shadow-inner mb-3">
                          {cached?.dataUrl ? (
                            <img src={cached.dataUrl} alt={`QR for ${tName}`} className="w-36 h-36 object-contain" />
                          ) : (
                            <div className="w-36 h-36 flex items-center justify-center text-slate-400 text-xs">
                              <RefreshCw className="w-6 h-6 animate-spin text-slate-400" />
                            </div>
                          )}
                          <span className="text-[9px] text-slate-500 font-mono mt-1 font-semibold uppercase">
                            CCS-TCR:{teacher.id}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-slate-800 text-xs">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() =>
                              cached &&
                              setViewCardPerson({
                                userType: 'teacher',
                                person: teacher,
                                qrData: cached,
                              })
                            }
                            disabled={!cached}
                            className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('বড় করে দেখুন', 'View Large Card')}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{pickLang('দেখুন', 'View')}</span>
                          </button>

                          <button
                            onClick={() => handlePrintCard(teacher.id, 'teacher', teacher)}
                            disabled={!cached}
                            className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('কার্ড প্রিন্ট করুন', 'Print ID Card')}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{t('print')}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() => handleDownloadPNG(teacher.id, 'teacher', teacher)}
                            disabled={!cached}
                            className="px-2 py-1.5 bg-indigo-600/80 hover:bg-indigo-600 text-white rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('PNG সেভ করুন', 'Save PNG')}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{pickLang('PNG সেভ', 'Save PNG')}</span>
                          </button>

                          <button
                            onClick={() => setPendingRegenTarget({ userId: teacher.id, userType: 'teacher', name: tName })}
                            disabled={isRegeneratingId === teacher.id}
                            className="px-2 py-1.5 bg-slate-800 hover:bg-rose-950/60 text-slate-300 hover:text-rose-400 rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('নতুন কিউআর তৈরি করুন', 'Regenerate QR Code')}
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${isRegeneratingId === teacher.id ? 'animate-spin' : ''}`} />
                            <span>{pickLang('রিনিউ', 'Renew')}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              : filteredStaff.map((staff) => {
                  const cached = qrCache[staff.id];
                  const photo = teacherPhotos[staff.id] || staff.photoUrl;
                  const sName = pickLang(staff.nameBangla, staff.nameEnglish);

                  return (
                    <div
                      key={staff.id}
                      data-testid={`qr-staff-card-${staff.id}`}
                      className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 flex flex-col justify-between shadow-lg transition"
                    >
                      <div>
                        <div className="flex items-center space-x-3 mb-3">
                          {photo ? (
                            <img
                              src={photo}
                              alt={sName}
                              className="w-12 h-12 rounded-xl object-cover border border-white/20 shadow"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center font-bold text-slate-300 text-sm">
                              {sName.charAt(0)}
                            </div>
                          )}

                          <div className="overflow-hidden">
                            <h3 className="text-white font-bold text-sm truncate" title={sName}>
                              {sName}
                            </h3>
                            <p className="text-[11px] text-sky-400 font-semibold truncate">
                              {getDesignationLocalized(staff.designation || 'কর্মচারী', language)}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {pickLang('আইডি:', 'ID:')} {staff.employeeId || staff.id} • {localizeDigits(staff.mobile || '', language)}
                            </p>
                          </div>
                        </div>

                        <div className="bg-white rounded-xl p-3 flex flex-col items-center justify-center border shadow-inner mb-3">
                          {cached?.dataUrl ? (
                            <img src={cached.dataUrl} alt={`QR for ${sName}`} className="w-36 h-36 object-contain" />
                          ) : (
                            <div className="w-36 h-36 flex items-center justify-center text-slate-400 text-xs">
                              <RefreshCw className="w-6 h-6 animate-spin text-slate-400" />
                            </div>
                          )}
                          <span className="text-[9px] text-slate-500 font-mono mt-1 font-semibold uppercase">
                            CCS-STF:{staff.id}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-slate-800 text-xs">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() =>
                              cached &&
                              setViewCardPerson({
                                userType: 'staff',
                                person: staff,
                                qrData: cached,
                              })
                            }
                            disabled={!cached}
                            className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('বড় করে দেখুন', 'View Large Card')}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{pickLang('দেখুন', 'View')}</span>
                          </button>

                          <button
                            onClick={() => handlePrintCard(staff.id, 'staff', staff)}
                            disabled={!cached}
                            className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('কার্ড প্রিন্ট করুন', 'Print ID Card')}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{t('print')}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() => handleDownloadPNG(staff.id, 'staff', staff)}
                            disabled={!cached}
                            className="px-2 py-1.5 bg-indigo-600/80 hover:bg-indigo-600 text-white rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('PNG সেভ করুন', 'Save PNG')}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{pickLang('PNG সেভ', 'Save PNG')}</span>
                          </button>

                          <button
                            onClick={() => setPendingRegenTarget({ userId: staff.id, userType: 'staff', name: sName })}
                            disabled={isRegeneratingId === staff.id}
                            className="px-2 py-1.5 bg-slate-800 hover:bg-rose-950/60 text-slate-300 hover:text-rose-400 rounded-lg font-medium flex items-center justify-center gap-1 transition"
                            title={pickLang('নতুন কিউআর তৈরি করুন', 'Regenerate QR Code')}
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${isRegeneratingId === staff.id ? 'animate-spin' : ''}`} />
                            <span>{pickLang('রিনিউ', 'Renew')}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
          </div>
        )}
      </div>

      {/* Confirm QR Regeneration Modal */}
      {pendingRegenTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-amber-400">
              <div className="p-2.5 bg-amber-500/20 rounded-xl">
                <RefreshCw className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">
                {pickLang('নতুন কিউআর কোড পুনর্নির্মাণ নিশ্চিতকরণ', 'Confirm QR Code Renewal')}
              </h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {pickLang(
                `আপনি কি "${pendingRegenTarget.name}"-এর জন্য পূর্ববর্তী কিউআর কোডটি বাতিল করে নতুন কিউআর কোড তৈরি করতে চান? পূর্বের কার্ডটি আর কাজ করবে না।`,
                `Are you sure you want to revoke the previous QR code for "${pendingRegenTarget.name}" and generate a new one? The old QR card will stop working.`
              )}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setPendingRegenTarget(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold"
              >
                {t('cancel')}
              </button>
              <button
                onClick={executeRegenerate}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold"
              >
                {pickLang('হ্যাঁ, নতুন তৈরি করুন', 'Confirm Renewal')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Large QR Card View Modal */}
      {viewCardPerson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden p-6 text-center">
            <button
              onClick={() => setViewCardPerson(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-4">
              <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider block">
                {schoolDisplayName}
              </span>
              <h2 className="text-base font-bold text-white mt-0.5">{schoolDisplayName}</h2>
              <p className="text-[11px] text-slate-400">
                {pickLang('কোড:', 'Code:')} {localizeDigits(schoolInfo.schoolCode, language)} • {schoolAddress}
              </p>
            </div>

            <div className="flex flex-col items-center mb-4">
              <div className="relative mb-2">
                {viewCardPerson.userType === 'student' &&
                (studentPhotos[viewCardPerson.person.id] || viewCardPerson.person.photoUrl) ? (
                  <img
                    src={studentPhotos[viewCardPerson.person.id] || viewCardPerson.person.photoUrl}
                    alt={pickLang(viewCardPerson.person.nameBangla, viewCardPerson.person.nameEnglish)}
                    className="w-20 h-20 rounded-2xl object-cover border-2 border-indigo-400 shadow-md"
                  />
                ) : (viewCardPerson.userType === 'teacher' || viewCardPerson.userType === 'staff') &&
                  (teacherPhotos[viewCardPerson.person.id] || viewCardPerson.person.photoUrl) ? (
                  <img
                    src={teacherPhotos[viewCardPerson.person.id] || viewCardPerson.person.photoUrl}
                    alt={pickLang(viewCardPerson.person.nameBangla, viewCardPerson.person.nameEnglish)}
                    className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-400 shadow-md"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-slate-800 border-2 border-slate-700 flex items-center justify-center text-2xl font-bold text-slate-300">
                    {(pickLang(viewCardPerson.person.nameBangla, viewCardPerson.person.nameEnglish) || 'U').charAt(0)}
                  </div>
                )}
                <span className="absolute -bottom-1 -right-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500 text-white">
                  {pickLang('সক্রিয়', 'Active')}
                </span>
              </div>

              <h3 className="text-white font-bold text-base">
                {pickLang(viewCardPerson.person.nameBangla, viewCardPerson.person.nameEnglish)}
              </h3>
              <p className="text-xs text-indigo-300 font-semibold mt-0.5">
                {viewCardPerson.userType === 'student'
                  ? pickLang(
                      `${getClassNameLocalized((viewCardPerson.person as any).classId, 'bn')} • রোল: ${localizeDigits(
                        (viewCardPerson.person as any).rollNo,
                        'bn'
                      )}`,
                      `${getClassNameLocalized((viewCardPerson.person as any).classId, 'en')} • Roll: ${
                        (viewCardPerson.person as any).rollNo
                      }`
                    )
                  : getDesignationLocalized(
                      viewCardPerson.person.designation || (viewCardPerson.userType === 'staff' ? 'কর্মচারী' : 'শিক্ষক'),
                      language
                    )}
              </p>
              <p className="text-[11px] text-slate-400">
                {pickLang('আইডি:', 'ID:')} {(viewCardPerson.person as any).employeeId || viewCardPerson.person.id}
              </p>
            </div>

            <div className="bg-white p-4 rounded-2xl shadow-inner inline-block mx-auto mb-4 border-2 border-slate-700">
              <img src={viewCardPerson.qrData.dataUrl} alt="Large QR Code" className="w-48 h-48 object-contain" />
              <p className="text-[10px] text-slate-600 font-mono mt-1 font-bold">
                {pickLang('নিরাপদ এনক্রিপ্টেড কিউআর কোড', 'Encrypted Security QR Code')}
              </p>
            </div>

            <p className="text-xs text-slate-300 mb-5 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700 text-center">
              {pickLang(
                'প্রতিষ্ঠানের প্রবেশদ্বারে বা শিক্ষক মিলনায়তনে কিউআর স্ক্যানারের সামনে এই কোডটি প্রদর্শন করুন।',
                'Present this QR code in front of the attendance scanner at the campus gate or teachers lounge.'
              )}
            </p>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={() => handlePrintCard(viewCardPerson.person.id, viewCardPerson.userType, viewCardPerson.person)}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <Printer className="w-4 h-4" />
                <span>{pickLang('প্রিন্ট কার্ড', 'Print Card')}</span>
              </button>

              <button
                onClick={() => handleDownloadPNG(viewCardPerson.person.id, viewCardPerson.userType, viewCardPerson.person)}
                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <Download className="w-4 h-4" />
                <span>{pickLang('PNG ডাউনলোড', 'Download PNG')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
