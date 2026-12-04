import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { MenuRoutePayload } from '../../screens/MainMenuScreen';
import { getStoredAuthToken } from '../../utils/apiClient';
import { normalizeMobile } from '../../utils/accountStatusUtils';
import { localizeDigits } from '../../utils/dateUtils';
import { getClassNameLocalized, getDesignationLocalized } from '../../data/translations';
import { UserAvatar } from './UserAvatar';
import { StudentProfileModal } from '../students/StudentProfileModal';
import {
  Search,
  X,
  GraduationCap,
  Users,
  Briefcase,
  UserCheck,
  Phone,
  ArrowRight,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateRoute?: (route: MenuRoutePayload) => void;
}

interface SearchStudentItem {
  id: string;
  type: 'student';
  nameBangla: string;
  nameEnglish?: string;
  classId: string;
  section?: string;
  rollNo: number;
  admissionNo?: string;
  mobile?: string;
  guardianName?: string;
  guardianMobile?: string;
  photoUrl?: string;
  status?: string;
}

interface SearchStaffOrTeacherItem {
  id: string;
  type: 'teacher' | 'staff';
  nameBangla: string;
  nameEnglish?: string;
  employeeId?: string;
  designation?: string;
  mobile?: string;
  photoUrl?: string;
  status?: string;
}

interface SearchGuardianItem {
  id: string;
  type: 'guardian';
  nameBangla: string;
  nameEnglish?: string;
  mobile?: string;
  relation?: string;
  studentNameBangla?: string;
  childrenIds?: string[];
}

interface SearchResultsState {
  students: SearchStudentItem[];
  teachers: SearchStaffOrTeacherItem[];
  staff: SearchStaffOrTeacherItem[];
  guardians: SearchGuardianItem[];
}

const BN_TO_ASCII: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const toAscii = (val: string) =>
  val.replace(/[০-৯]/g, (d) => BN_TO_ASCII[d] || d);

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigateRoute,
}) => {
  const {
    students,
    teachers,
    staffMembers,
    guardianAccountsList,
    guardianProfiles,
    classes,
    currentRole,
    currentUser,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [serverResults, setServerResults] = useState<SearchResultsState | null>(null);
  const [selectedStudentDetail, setSelectedStudentDetail] = useState<any | null>(null);
  const [selectedPersonDetail, setSelectedPersonDetail] = useState<{
    category: 'teacher' | 'staff' | 'guardian' | 'student_fallback';
    item: any;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      setQuery('');
      setServerResults(null);
      setIsSearching(false);
      setSelectedStudentDetail(null);
      setSelectedPersonDetail(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedStudentDetail) {
          setSelectedStudentDetail(null);
          return;
        }
        if (selectedPersonDetail) {
          setSelectedPersonDetail(null);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, selectedStudentDetail, selectedPersonDetail]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!isOpen || !trimmed) {
      setServerResults(null);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const token = getStoredAuthToken();
        const headers: Record<string, string> = { Accept: 'application/json' };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          method: 'GET',
          headers,
          credentials: 'include',
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.success && data?.results) {
            setServerResults({
              students: Array.isArray(data.results.students) ? data.results.students : [],
              teachers: Array.isArray(data.results.teachers) ? data.results.teachers : [],
              staff: Array.isArray(data.results.staff) ? data.results.staff : [],
              guardians: Array.isArray(data.results.guardians) ? data.results.guardians : [],
            });
          }
        }
      } catch {
        // Fallback to local role-filtered search automatically
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 180);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, isOpen]);

  // Strict role-scoped local fallback / instant results
  const localResults = useMemo<SearchResultsState>(() => {
    const rawQ = query.trim();
    if (!rawQ) {
      return { students: [], teachers: [], staff: [], guardians: [] };
    }

    const qLower = rawQ.toLowerCase();
    const asciiQ = toAscii(rawQ);
    const rawDigits = asciiQ.replace(/[^0-9]/g, '');
    const digitsWithoutIntl = rawDigits.replace(/^(00880|8800|880)/, '');
    const normalizedQMobile = normalizeMobile(rawQ);

    const matchesText = (val?: string | number | null): boolean => {
      if (val === undefined || val === null) return false;
      const str = String(val).toLowerCase();
      return str.includes(qLower) || toAscii(str).includes(asciiQ.toLowerCase());
    };

    const matchesPhone = (phone?: string | null): boolean => {
      if (!phone) return false;
      if (matchesText(phone)) return true;
      const norm = normalizeMobile(phone);
      if (!norm) return false;
      if (normalizedQMobile && norm === normalizedQMobile) return true;
      if (rawDigits.length >= 2 && norm.includes(rawDigits)) return true;
      if (digitsWithoutIntl.length >= 2 && norm.includes(digitsWithoutIntl)) return true;
      return false;
    };

    const matchesRoll = (rollNo?: number | string | null): boolean => {
      if (rollNo === undefined || rollNo === null || !rawDigits) return false;
      const cleanQ = rawDigits.replace(/^0+/, '') || '0';
      const cleanRoll = String(rollNo).replace(/^0+/, '') || '0';
      return cleanRoll === cleanQ || String(rollNo).includes(rawDigits);
    };

    const isTopAuth = currentRole === 'headteacher' || currentRole === 'admin';
    const isStaffOrTeacher =
      currentRole === 'assistant_headteacher' ||
      currentRole === 'teacher' ||
      currentRole === 'staff';

    // 1. Students (strictly scoped by role)
    const activeStudents = students.filter((s) => s.status !== 'deleted' && !(s as any).accountDeleted);
    let permittedStudents = activeStudents;
    if (currentRole === 'student') {
      permittedStudents = activeStudents.filter(
        (s) => s.id === currentUser?.userId || s.admissionNo === currentUser?.userId
      );
    } else if (currentRole === 'guardian') {
      const matchedAcct = guardianAccountsList.find(
        (g) =>
          g.userId === currentUser?.userId ||
          normalizeMobile(g.mobile) === normalizeMobile(currentUser?.mobile)
      );
      const allowedIds = new Set<string>([
        ...(currentUser?.childrenIds || []),
        ...(matchedAcct?.childrenIds || []),
      ]);
      permittedStudents = activeStudents.filter((s) => allowedIds.has(s.id));
    }

    const matchedStudents: SearchStudentItem[] = permittedStudents
      .filter(
        (s) =>
          matchesText(s.nameBangla) ||
          matchesText(s.nameEnglish) ||
          matchesRoll(s.rollNo) ||
          matchesText(s.admissionNo) ||
          matchesPhone(s.mobile) ||
          matchesPhone(s.guardianMobile) ||
          matchesText(s.guardianName) ||
          matchesText(s.fatherName) ||
          matchesText(s.motherName)
      )
      .slice(0, 25)
      .map((s) => ({
        id: s.id,
        type: 'student',
        nameBangla: s.nameBangla,
        nameEnglish: s.nameEnglish,
        classId: s.classId,
        section: s.section,
        rollNo: s.rollNo,
        admissionNo: s.admissionNo,
        mobile: s.mobile,
        guardianName: s.guardianName || s.fatherName,
        guardianMobile: s.guardianMobile,
        photoUrl: s.photoUrl,
        status: s.status,
      }));

    // 2. Teachers (strictly scoped)
    const activeTeachers = teachers.filter((t) => !t.accountDeleted && t.status !== 'deleted');
    const permittedTeachers =
      isTopAuth || isStaffOrTeacher
        ? activeTeachers
        : activeTeachers.filter((t) => t.isPubliclyVisible !== false);

    const matchedTeachers: SearchStaffOrTeacherItem[] = permittedTeachers
      .filter(
        (t) =>
          matchesText(t.nameBangla) ||
          matchesText(t.nameEnglish) ||
          matchesText(t.employeeId) ||
          matchesText(t.designation) ||
          ((isTopAuth || isStaffOrTeacher || t.isPhonePublic === true) && matchesPhone(t.mobile))
      )
      .slice(0, 25)
      .map((t) => ({
        id: t.id,
        type: 'teacher',
        nameBangla: t.nameBangla,
        nameEnglish: t.nameEnglish,
        employeeId: t.employeeId,
        designation: t.designation,
        mobile: isTopAuth || isStaffOrTeacher || t.isPhonePublic === true ? t.mobile : '',
        photoUrl: t.photoUrl,
        status: t.status,
      }));

    // 3. Staff (only admin, headteacher, teacher, assistant_headteacher, staff)
    const matchedStaff: SearchStaffOrTeacherItem[] =
      isTopAuth || isStaffOrTeacher
        ? staffMembers
            .filter((stf) => !(stf as any).accountDeleted && stf.status !== 'deleted')
            .filter(
              (stf) =>
                matchesText(stf.nameBangla) ||
                matchesText(stf.nameEnglish) ||
                matchesText(stf.employeeId) ||
                matchesText(stf.designation) ||
                matchesPhone(stf.mobile)
            )
            .slice(0, 25)
            .map((stf) => ({
              id: stf.id,
              type: 'staff',
              nameBangla: stf.nameBangla,
              nameEnglish: stf.nameEnglish,
              employeeId: stf.employeeId,
              designation: stf.designation,
              mobile: stf.mobile,
              photoUrl: stf.photoUrl,
              status: stf.status,
            }))
        : [];

    // 4. Guardians (only admin and headteacher)
    let matchedGuardians: SearchGuardianItem[] = [];
    if (isTopAuth) {
      const seenMob = new Set<string>();
      const allGuardians: SearchGuardianItem[] = [];
      for (const ga of guardianAccountsList) {
        const cleanM = normalizeMobile(ga.mobile);
        if (cleanM) seenMob.add(cleanM);
        allGuardians.push({
          id: ga.userId || ga.id || cleanM,
          type: 'guardian',
          nameBangla: ga.name || '',
          nameEnglish: ga.name || '',
          mobile: ga.mobile,
          relation: 'Guardian',
          childrenIds: ga.childrenIds || [],
        });
      }
      for (const gp of guardianProfiles) {
        const cleanM = normalizeMobile(gp.mobile);
        if (cleanM && seenMob.has(cleanM)) continue;
        if (cleanM) seenMob.add(cleanM);
        allGuardians.push({
          id: gp.id,
          type: 'guardian',
          nameBangla: gp.nameBangla,
          nameEnglish: gp.nameEnglish || gp.nameBangla,
          mobile: gp.mobile,
          relation: gp.relation || 'Guardian',
          studentNameBangla: gp.studentNameBangla || '',
          childrenIds: gp.studentId ? [gp.studentId] : [],
        });
      }
      matchedGuardians = allGuardians
        .filter(
          (g) =>
            matchesText(g.nameBangla) ||
            matchesText(g.nameEnglish) ||
            matchesText(g.studentNameBangla) ||
            matchesPhone(g.mobile)
        )
        .slice(0, 25);
    }

    return {
      students: matchedStudents,
      teachers: matchedTeachers,
      staff: matchedStaff,
      guardians: matchedGuardians,
    };
  }, [
    query,
    students,
    teachers,
    staffMembers,
    guardianAccountsList,
    guardianProfiles,
    currentRole,
    currentUser,
  ]);

  const effectiveResults = serverResults || localResults;
  const totalCount =
    effectiveResults.students.length +
    effectiveResults.teachers.length +
    effectiveResults.staff.length +
    effectiveResults.guardians.length;

  const navigateToCategory = (category: 'student' | 'teacher' | 'staff' | 'guardian') => {
    if (!onNavigateRoute) {
      onClose();
      return;
    }
    if (category === 'student') {
      if (currentRole === 'guardian') {
        onNavigateRoute({ tab: 'guardian_portal' });
      } else if (currentRole === 'student') {
        onNavigateRoute({ tab: 'profile_management' });
      } else {
        onNavigateRoute({ tab: 'admission', subTab: 'students', moduleId: 'student_management' });
      }
    } else if (category === 'teacher' || category === 'staff') {
      onNavigateRoute({ tab: 'teachers_directory', moduleId: 'teacher_staff_management' });
    } else if (category === 'guardian') {
      onNavigateRoute({
        tab: 'profile_management',
        subTab: 'guardians',
        category: 'guardians',
        moduleId: 'student_management',
      });
    }
    onClose();
  };

  const handleOpenResultDetails = (
    category: 'student' | 'teacher' | 'staff' | 'guardian',
    item: any
  ) => {
    if (category === 'student') {
      const fullStudent = students.find((s) => s.id === item.id || (item.admissionNo && s.admissionNo === item.admissionNo));
      if (fullStudent) {
        setSelectedStudentDetail(fullStudent);
        return;
      }
      setSelectedPersonDetail({ category: 'student_fallback', item });
      return;
    }
    if (category === 'teacher') {
      const fullTeacher = teachers.find((t) => t.id === item.id || (item.employeeId && t.employeeId === item.employeeId));
      setSelectedPersonDetail({ category: 'teacher', item: fullTeacher ? { ...item, ...fullTeacher } : item });
      return;
    }
    if (category === 'staff') {
      const fullStaff = staffMembers.find((s) => s.id === item.id || (item.employeeId && s.employeeId === item.employeeId));
      setSelectedPersonDetail({ category: 'staff', item: fullStaff ? { ...item, ...fullStaff } : item });
      return;
    }
    if (category === 'guardian') {
      const linkedStudents = students.filter((s) => Array.isArray(item.childrenIds) && item.childrenIds.includes(s.id));
      setSelectedPersonDetail({
        category: 'guardian',
        item: { ...item, linkedStudents },
      });
    }
  };

  if (!isOpen) return null;

  const canViewRestrictedFields =
    currentRole === 'headteacher' ||
    currentRole === 'admin' ||
    currentRole === 'teacher' ||
    currentRole === 'assistant_headteacher' ||
    currentRole === 'staff';

  return (
    <div
      data-testid="global-search-modal"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-start justify-center p-3 sm:p-6 pt-6 sm:pt-14 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Search Header Input */}
        <div className="p-3.5 sm:p-4 bg-emerald-950 text-white flex items-center gap-2.5">
          <Search className="w-5 h-5 text-amber-300 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            data-testid="global-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={pickLang(
              'মোবাইল, নাম, শ্রেণির রোল, অভিভাবকের নাম বা অভিভাবকের মোবাইল দিয়ে খুঁজুন...',
              'Search by mobile, name, class roll, guardian name or guardian mobile...'
            )}
            className="flex-1 bg-transparent text-white placeholder-emerald-200/70 text-xs sm:text-sm font-medium focus:outline-none"
          />
          {isSearching && <Loader2 className="w-4 h-4 animate-spin text-amber-300 flex-shrink-0" />}
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1.5 text-emerald-200 hover:text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
              title={pickLang('মুছুন', 'Clear')}
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            data-testid="global-search-close"
            onClick={onClose}
            className="px-2.5 py-1 bg-emerald-800 hover:bg-emerald-700 text-emerald-100 rounded-lg text-[11px] font-bold cursor-pointer"
          >
            {pickLang('বন্ধ', 'Close')}
          </button>
        </div>

        {/* Role Scope Banner */}
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>
              {currentRole === 'headteacher' || currentRole === 'admin'
                ? pickLang(
                    'সম্পূর্ণ স্কুল অনুসন্ধান (শিক্ষার্থী, শিক্ষক, স্টাফ ও অভিভাবক)',
                    'Full School Search (Students, Teachers, Staff & Guardians)'
                  )
                : currentRole === 'teacher' || currentRole === 'assistant_headteacher' || currentRole === 'staff'
                ? pickLang(
                    'অনুমোদিত অনুসন্ধান (শিক্ষার্থী, শিক্ষক ও অফিস স্টাফ)',
                    'Permitted Search (Students, Teachers & Staff)'
                  )
                : pickLang(
                    'সীমিত পোর্টাল অনুসন্ধান (আপনার অনুমোদিত তথ্য ও শিক্ষক তালিকা)',
                    'Scoped Portal Search (Your permitted records & public teachers)'
                  )}
            </span>
          </span>
          {query.trim() && (
            <span className="font-mono font-bold text-emerald-800">
              {formatNumLoc(totalCount)} {pickLang('টি ফলাফল', 'results')}
            </span>
          )}
        </div>

        {/* Results Body */}
        <div className="max-h-[65vh] overflow-y-auto p-3.5 sm:p-4 space-y-4">
          {!query.trim() ? (
            <div className="py-10 text-center space-y-2 text-slate-500 text-xs">
              <Search className="w-8 h-8 mx-auto text-slate-300" />
              <p className="font-semibold text-slate-700">
                {pickLang('দ্রুত অনুসন্ধান শুরু করুন', 'Start typing to search')}
              </p>
              <p className="text-[11px] text-slate-400">
                {pickLang(
                  'যেমন: শিক্ষার্থীর নাম, রোল নম্বর, ০১৭..., অভিভাবকের নাম বা শিক্ষকের নাম',
                  'e.g. Student name, roll number, 017..., guardian name or teacher name'
                )}
              </p>
            </div>
          ) : totalCount === 0 && !isSearching ? (
            <div
              data-testid="global-search-empty"
              className="py-10 text-center text-slate-500 text-xs space-y-1.5"
            >
              <p className="font-bold text-slate-700">
                {pickLang('কোনো মিল পাওয়া যায়নি', 'No matching records found')}
              </p>
              <p className="text-[11px] text-slate-400">
                {pickLang(
                  'অন্য নাম, রোল বা মোবাইল নম্বর দিয়ে চেষ্টা করুন।',
                  'Try searching with another name, roll number, or mobile number.'
                )}
              </p>
            </div>
          ) : (
            <>
              {/* Students Group */}
              {effectiveResults.students.length > 0 && (
                <div className="space-y-2" data-testid="search-group-students">
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 px-1">
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>
                      {pickLang('শিক্ষার্থী', 'Students')} ({formatNumLoc(effectiveResults.students.length)})
                    </span>
                  </h3>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {effectiveResults.students.map((st) => {
                      const displayName = pickLang(st.nameBangla, st.nameEnglish || st.nameBangla);
                      return (
                        <button
                          key={`s-${st.id}`}
                          type="button"
                          data-testid={`search-result-student-${st.id}`}
                          onClick={() => handleOpenResultDetails('student', st)}
                          className="w-full p-2.5 sm:p-3 bg-white hover:bg-emerald-50/70 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar
                              type="student"
                              id={st.id}
                              name={displayName}
                              photoUrl={st.photoUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">{displayName}</div>
                              <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2">
                                <span>
                                  {getClassNameLocalized(st.classId, language, classes)} ·{' '}
                                  {pickLang('রোল', 'Roll')}: {formatNumLoc(st.rollNo)}
                                </span>
                                {st.guardianName && (
                                  <span className="truncate">
                                    · {pickLang('অভিভাবক:', 'Guardian:')} {st.guardianName}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {(st.mobile || st.guardianMobile) && (
                              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                                <Phone className="w-3 h-3 text-emerald-700" />
                                {localizeDigits(st.mobile || st.guardianMobile || '', language)}
                              </span>
                            )}
                            <ArrowRight className="w-4 h-4 text-slate-400" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Teachers Group */}
              {effectiveResults.teachers.length > 0 && (
                <div className="space-y-2" data-testid="search-group-teachers">
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-indigo-800 flex items-center gap-1.5 px-1">
                    <Users className="w-3.5 h-3.5" />
                    <span>
                      {pickLang('শিক্ষকবৃন্দ', 'Teachers')} ({formatNumLoc(effectiveResults.teachers.length)})
                    </span>
                  </h3>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {effectiveResults.teachers.map((tc) => {
                      const displayName = pickLang(tc.nameBangla, tc.nameEnglish || tc.nameBangla);
                      return (
                        <button
                          key={`t-${tc.id}`}
                          type="button"
                          data-testid={`search-result-teacher-${tc.id}`}
                          onClick={() => handleOpenResultDetails('teacher', tc)}
                          className="w-full p-2.5 sm:p-3 bg-white hover:bg-indigo-50/70 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar
                              type="teacher"
                              id={tc.id}
                              name={displayName}
                              photoUrl={tc.photoUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">{displayName}</div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {getDesignationLocalized(tc.designation || 'Teacher', language)}
                                {tc.employeeId ? ` · ${tc.employeeId}` : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {tc.mobile && (
                              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                                <Phone className="w-3 h-3 text-indigo-700" />
                                {localizeDigits(tc.mobile, language)}
                              </span>
                            )}
                            <ArrowRight className="w-4 h-4 text-slate-400" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Staff Group */}
              {effectiveResults.staff.length > 0 && (
                <div className="space-y-2" data-testid="search-group-staff">
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-sky-800 flex items-center gap-1.5 px-1">
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>
                      {pickLang('অফিস স্টাফ ও হিসাবরক্ষক', 'Staff & Accountants')} ({formatNumLoc(effectiveResults.staff.length)})
                    </span>
                  </h3>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {effectiveResults.staff.map((stf) => {
                      const displayName = pickLang(stf.nameBangla, stf.nameEnglish || stf.nameBangla);
                      return (
                        <button
                          key={`stf-${stf.id}`}
                          type="button"
                          data-testid={`search-result-staff-${stf.id}`}
                          onClick={() => handleOpenResultDetails('staff', stf)}
                          className="w-full p-2.5 sm:p-3 bg-white hover:bg-sky-50/70 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar
                              type="teacher"
                              id={stf.id}
                              name={displayName}
                              photoUrl={stf.photoUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">{displayName}</div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {getDesignationLocalized(stf.designation || 'Staff', language)}
                                {stf.employeeId ? ` · ${stf.employeeId}` : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {stf.mobile && (
                              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                                <Phone className="w-3 h-3 text-sky-700" />
                                {localizeDigits(stf.mobile, language)}
                              </span>
                            )}
                            <ArrowRight className="w-4 h-4 text-slate-400" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Guardians Group (Admin & Headteacher only) */}
              {effectiveResults.guardians.length > 0 && (
                <div className="space-y-2" data-testid="search-group-guardians">
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-amber-800 flex items-center gap-1.5 px-1">
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>
                      {pickLang('অভিভাবকবৃন্দ', 'Guardians')} ({formatNumLoc(effectiveResults.guardians.length)})
                    </span>
                  </h3>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {effectiveResults.guardians.map((g) => {
                      const displayName = pickLang(g.nameBangla, g.nameEnglish || g.nameBangla);
                      return (
                        <button
                          key={`g-${g.id}`}
                          type="button"
                          data-testid={`search-result-guardian-${g.id}`}
                          onClick={() => handleOpenResultDetails('guardian', g)}
                          className="w-full p-2.5 sm:p-3 bg-white hover:bg-amber-50/70 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-900 font-bold text-xs flex items-center justify-center flex-shrink-0">
                              {displayName.charAt(0) || 'G'}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">{displayName}</div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {g.relation || pickLang('অভিভাবক', 'Guardian')}
                                {g.studentNameBangla ? ` · ${g.studentNameBangla}` : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {g.mobile && (
                              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                                <Phone className="w-3 h-3 text-amber-700" />
                                {localizeDigits(g.mobile, language)}
                              </span>
                            )}
                            <ArrowRight className="w-4 h-4 text-slate-400" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Full Student Profile Modal when a Student Search Result is Clicked */}
      {selectedStudentDetail && (
        <StudentProfileModal
          student={selectedStudentDetail}
          onClose={() => setSelectedStudentDetail(null)}
        />
      )}

      {/* Role-Scoped Full Detail Modal for Teacher, Staff, Guardian, or Fallback Student */}
      {selectedPersonDetail && (
        <div
          data-testid="search-person-detail-modal"
          className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedPersonDetail(null);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="bg-emerald-950 text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  type={selectedPersonDetail.category === 'student_fallback' ? 'student' : 'teacher'}
                  id={selectedPersonDetail.item.id || 'person'}
                  name={pickLang(selectedPersonDetail.item.nameBangla, selectedPersonDetail.item.nameEnglish || selectedPersonDetail.item.nameBangla)}
                  photoUrl={selectedPersonDetail.item.photoUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <h3 className="font-bold text-sm sm:text-base truncate">
                    {pickLang(
                      selectedPersonDetail.item.nameBangla,
                      selectedPersonDetail.item.nameEnglish || selectedPersonDetail.item.nameBangla
                    )}
                  </h3>
                  <p className="text-[11px] text-emerald-200 truncate">
                    {selectedPersonDetail.category === 'teacher'
                      ? getDesignationLocalized(selectedPersonDetail.item.designation || 'Teacher', language)
                      : selectedPersonDetail.category === 'staff'
                      ? getDesignationLocalized(selectedPersonDetail.item.designation || 'Staff', language)
                      : selectedPersonDetail.category === 'guardian'
                      ? selectedPersonDetail.item.relation || pickLang('অভিভাবক', 'Guardian')
                      : pickLang('শিক্ষার্থী প্রোফাইল', 'Student Profile')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPersonDetail(null)}
                className="p-1.5 rounded-lg hover:bg-emerald-800 text-emerald-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {selectedPersonDetail.item.nameBangla && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">{pickLang('নাম (বাংলা)', 'Name (Bangla)')}</span>
                    <span className="font-bold text-slate-900">{selectedPersonDetail.item.nameBangla}</span>
                  </div>
                )}
                {selectedPersonDetail.item.nameEnglish && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">{pickLang('নাম (ইংরেজি)', 'Name (English)')}</span>
                    <span className="font-bold text-slate-900">{selectedPersonDetail.item.nameEnglish}</span>
                  </div>
                )}
                {selectedPersonDetail.item.employeeId && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">{pickLang('আইডি নম্বর', 'Employee ID')}</span>
                    <span className="font-mono font-bold text-slate-900">{selectedPersonDetail.item.employeeId}</span>
                  </div>
                )}
                {selectedPersonDetail.item.classId && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">{pickLang('শ্রেণি ও রোল', 'Class & Roll')}</span>
                    <span className="font-bold text-slate-900">
                      {getClassNameLocalized(selectedPersonDetail.item.classId, language, classes)} · #{formatNumLoc(selectedPersonDetail.item.rollNo || 0)}
                    </span>
                  </div>
                )}
                {(canViewRestrictedFields || selectedPersonDetail.item.isPhonePublic) && selectedPersonDetail.item.mobile && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">{pickLang('মোবাইল নম্বর', 'Mobile Number')}</span>
                    <span className="font-mono font-bold text-emerald-900">
                      {localizeDigits(selectedPersonDetail.item.mobile, language)}
                    </span>
                  </div>
                )}
                {canViewRestrictedFields && selectedPersonDetail.item.email && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">{pickLang('ইমেইল', 'Email')}</span>
                    <span className="font-medium text-slate-900 break-all">{selectedPersonDetail.item.email}</span>
                  </div>
                )}
                {(selectedPersonDetail.item.qualification || selectedPersonDetail.item.qualifications) && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 sm:col-span-2">
                    <span className="text-[10px] text-slate-500 block">{pickLang('শিক্ষাগত যোগ্যতা', 'Qualification')}</span>
                    <span className="font-semibold text-slate-900">
                      {selectedPersonDetail.item.qualification || selectedPersonDetail.item.qualifications}
                    </span>
                  </div>
                )}
                {Array.isArray(selectedPersonDetail.item.subjects) && selectedPersonDetail.item.subjects.length > 0 && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 sm:col-span-2">
                    <span className="text-[10px] text-slate-500 block">{pickLang('পাঠদানের বিষয়সমূহ', 'Subjects Taught')}</span>
                    <span className="font-semibold text-slate-900">
                      {selectedPersonDetail.item.subjects.join(', ')}
                    </span>
                  </div>
                )}
                {canViewRestrictedFields && selectedPersonDetail.item.joiningDate && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">{pickLang('যোগদানের তারিখ', 'Joining Date')}</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {localizeDigits(selectedPersonDetail.item.joiningDate, language)}
                    </span>
                  </div>
                )}
                {selectedPersonDetail.category === 'guardian' &&
                  Array.isArray(selectedPersonDetail.item.linkedStudents) &&
                  selectedPersonDetail.item.linkedStudents.length > 0 && (
                    <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 sm:col-span-2 space-y-1.5">
                      <span className="text-[10px] font-bold text-amber-900 block">
                        {pickLang('সংযুক্ত শিক্ষার্থী', 'Linked Students')}
                      </span>
                      {selectedPersonDetail.item.linkedStudents.map((stu: any) => (
                        <div key={stu.id} className="flex items-center justify-between text-xs text-slate-800 bg-white px-2.5 py-1.5 rounded-lg border border-amber-100">
                          <span className="font-bold">{pickLang(stu.nameBangla, stu.nameEnglish)}</span>
                          <span className="text-[11px] text-slate-500">
                            {getClassNameLocalized(stu.classId, language, classes)} · #{formatNumLoc(stu.rollNo)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectedPersonDetail(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-100 cursor-pointer"
                >
                  {pickLang('বন্ধ করুন', 'Close')}
                </button>
                {onNavigateRoute && (
                  <button
                    type="button"
                    onClick={() => {
                      const cat =
                        selectedPersonDetail.category === 'student_fallback'
                          ? 'student'
                          : selectedPersonDetail.category;
                      setSelectedPersonDetail(null);
                      navigateToCategory(cat);
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{pickLang('ডিরেক্টরিতে যান', 'Open Directory')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
