import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { Teacher } from '../types';
import { SchoolHeader } from '../components/SchoolHeader';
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
  Sparkles,
  Info,
} from 'lucide-react';

export const TeacherDirectoryScreen: React.FC = () => {
  const { teachers, updateTeacher, currentRole, schoolInfo, language } = useSchool();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const isHeadteacher = currentRole === 'headteacher';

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

  const handleToggleVisibility = (teacherId: string, currentVal?: boolean) => {
    updateTeacher(teacherId, { isPubliclyVisible: currentVal === false ? true : false });
    setSaveSuccess('শিক্ষকের দৃশ্যমানতা স্ট্যাটাস হালনাগাদ করা হয়েছে!');
    setTimeout(() => setSaveSuccess(null), 3000);
  };

  const handleTogglePhone = (teacherId: string, currentVal?: boolean) => {
    updateTeacher(teacherId, { isPhonePublic: !currentVal });
    setSaveSuccess('মোবাইল নম্বর পাবলিক প্রদর্শনের সেটিংস হালনাগাদ করা হয়েছে!');
    setTimeout(() => setSaveSuccess(null), 3000);
  };

  const handleSaveTeacherPublicProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeacher) return;

    updateTeacher(editingTeacher.id, {
      qualifications: editingTeacher.qualifications,
      publicBio: editingTeacher.publicBio,
      isPubliclyVisible: editingTeacher.isPubliclyVisible,
      isPhonePublic: editingTeacher.isPhonePublic,
    });

    setEditingTeacher(null);
    setSaveSuccess('শিক্ষক পরিচিতি সফলভাবে সংরক্ষিত হয়েছে!');
    setTimeout(() => setSaveSuccess(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Printable Header */}
      <div className="hidden print:block font-['Hind_Siliguri',sans-serif] bg-white p-6">
        <SchoolHeader
          variant="document"
          logoSize={50}
          title="কর্মরত শিক্ষক ও শিক্ষিকাবৃন্দের তালিকা (Official Faculty Directory)"
          subtitle="কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ • রানীশংকৈল, ঠাকুরগাঁও"
        />
        <div className="mt-4 border-t border-slate-300 pt-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b">
                <th className="p-2 border">ক্র.</th>
                <th className="p-2 border">শিক্ষকের নাম</th>
                <th className="p-2 border">পদবী</th>
                <th className="p-2 border">শিক্ষাগত যোগ্যতা</th>
                <th className="p-2 border">পাঠদানের বিষয়</th>
                <th className="p-2 border">দাপ্তরিক যোগাযোগ</th>
              </tr>
            </thead>
            <tbody>
              {displayedTeachers.map((t, idx) => (
                <tr key={t.id} className="border-b">
                  <td className="p-2 border text-center">{idx + 1}</td>
                  <td className="p-2 border font-bold">
                    {t.nameBangla}
                    <div className="text-[10px] text-slate-500 font-normal">{t.nameEnglish}</div>
                  </td>
                  <td className="p-2 border">{t.designation}</td>
                  <td className="p-2 border text-[11px]">{t.qualifications || t.qualification || 'N/A'}</td>
                  <td className="p-2 border text-[11px]">{(t.subjectsTaught || []).join(', ') || 'সাধারণ পাঠদান'}</td>
                  <td className="p-2 border text-[11px]">
                    {t.isPhonePublic ? t.mobile : 'প্রধান শিক্ষকের মাধ্যমে যোগাযোগ'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Screen View */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 no-print">
        {/* Banner Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                অফিসিয়াল শিক্ষক প্যানেল
              </span>
              <span className="text-xs text-slate-500 font-mono">
                ইএমআইএস: {schoolInfo.emisCode}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {language === 'bn' ? 'শিক্ষক তালিকা ও পরিচিতি' : 'Teacher Directory & Faculty'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ-এর অভিজ্ঞ, দায়িত্বশীল ও নিবেদিতপ্রাণ শিক্ষকমণ্ডলীর সংক্ষিপ্ত পরিচিতি ও দাপ্তরিক যোগাযোগের তালিকা।
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => window.print()}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors border border-slate-200"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>তালিকা প্রিন্ট</span>
            </button>
          </div>
        </div>

        {/* Headteacher Privacy Protection Notice */}
        {isHeadteacher && (
          <div className="mt-4 p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-start gap-3 text-xs text-emerald-950">
            <ShieldCheck className="w-5 h-5 text-emerald-700 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-emerald-900 mb-0.5">
                প্রধান শিক্ষক নিয়ন্ত্রণ প্যানেল ও গোপনীয়তা সুরক্ষা
              </div>
              <p className="text-emerald-800 leading-relaxed text-[11px]">
                আপনি প্রধান শিক্ষক হিসেবে লগইন আছেন। আপনি চাইলে যেকোনো শিক্ষকের কার্ড অভিভাবক/পাবলিক তালিকার জন্য গোপন বা প্রকাশ করতে পারেন এবং তাদের ব্যক্তিগত মোবাইল নম্বর প্রদর্শন নিয়ন্ত্রণ করতে পারেন। শিক্ষকদের বেতন, ব্যাংক অ্যাকাউন্ট ও অভ্যন্তরীণ তথ্য এখানে সম্পূর্ণ সুরক্ষিত এবং কখনো পাবলিকলি প্রকাশ হয় না।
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
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="শিক্ষকের নাম, বিষয়, পদবী বা শিক্ষাগত যোগ্যতা দিয়ে খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white transition-all"
            />
          </div>

          <div className="relative">
            <Filter className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full pl-9 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:bg-white appearance-none cursor-pointer"
            >
              <option value="all">সকল বিষয় (All Subjects)</option>
              {allSubjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Directory Grid */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {displayedTeachers.map((teacher) => {
            const isHead = teacher.role === 'headteacher' || teacher.designation.toLowerCase().includes('headteacher');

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
                    {teacher.photoUrl ? (
                      <img
                        src={teacher.photoUrl}
                        alt={teacher.nameEnglish}
                        className="w-16 h-16 rounded-xl object-cover border-2 border-white shadow-sm"
                        onError={(e) => {
                          // Fallback to initials if image fails
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-emerald-800 text-white font-bold text-lg flex items-center justify-center border-2 border-white shadow-sm font-serif">
                        {teacher.nameEnglish
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </div>
                    )}
                    {isHead && (
                      <span className="absolute -bottom-1.5 -right-1.5 bg-amber-500 text-white p-1 rounded-full shadow-sm" title="প্রধান শিক্ষক">
                        <Award className="w-3.5 h-3.5" />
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
                        {teacher.designation}
                      </span>
                      {isHeadteacher && teacher.isPubliclyVisible === false && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 flex items-center gap-1">
                          <EyeOff className="w-3 h-3" /> গোপন
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-bold text-slate-900 mt-1 truncate">
                      {teacher.nameBangla}
                    </h2>
                    <p className="text-xs text-slate-500 truncate font-sans">
                      {teacher.nameEnglish}
                    </p>
                  </div>
                </div>

                {/* Body Details */}
                <div className="p-4 flex-1 space-y-3 text-xs">
                  {/* Qualifications */}
                  <div className="flex items-start gap-2 text-slate-700">
                    <GraduationCap className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-slate-800 block text-[11px]">শিক্ষাগত যোগ্যতা:</span>
                      <span className="text-slate-600">
                        {teacher.qualifications || teacher.qualification || 'তথ্য প্রদান করা হয়নি'}
                      </span>
                    </div>
                  </div>

                  {/* Subjects Taught */}
                  {teacher.subjectsTaught && teacher.subjectsTaught.length > 0 && (
                    <div className="flex items-start gap-2">
                      <BookOpen className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-slate-800 block text-[11px] mb-1">
                          পাঠদানের বিষয়সমূহ:
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {teacher.subjectsTaught.map((sub, idx) => (
                            <span
                              key={idx}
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
                        <span className="font-mono font-semibold text-emerald-900">{teacher.mobile}</span>
                      ) : (
                        <span className="text-slate-400 italic">প্রধান শিক্ষকের মাধ্যমে যোগাযোগ</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Mail className="w-3 h-3" />
                      <span className="truncate max-w-[120px]">{teacher.email}</span>
                    </div>
                  </div>
                </div>

                {/* Headteacher Management Footer Controls */}
                {isHeadteacher && (
                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleToggleVisibility(teacher.id, teacher.isPubliclyVisible)}
                        className={`p-1.5 rounded-lg font-bold flex items-center gap-1 transition-colors ${
                          teacher.isPubliclyVisible !== false
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                        }`}
                        title={teacher.isPubliclyVisible !== false ? 'পাবলিকের জন্য দৃশ্যমান' : 'পাবলিকে লুকায়িত'}
                      >
                        {teacher.isPubliclyVisible !== false ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>দৃশ্যমান</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>লুকায়িত</span>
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
                        title={teacher.isPhonePublic ? 'মোবাইল নম্বর পাবলিক' : 'মোবাইল নম্বর লুকায়িত'}
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>{teacher.isPhonePublic ? 'ফোন দৃশ্যমান' : 'ফোন গোপন'}</span>
                      </button>
                    </div>

                    <button
                      onClick={() => setEditingTeacher(teacher)}
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 font-bold flex items-center gap-1"
                    >
                      <Edit className="w-3 h-3 text-slate-500" />
                      <span>এডিট</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {displayedTeachers.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <Info className="w-8 h-8 mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-semibold">কোনো শিক্ষকের তথ্য পাওয়া যায়নি।</p>
            <p className="text-xs text-slate-400 mt-1">অনুসন্ধান বা ফিল্টার পরিবর্তন করে পুনরায় চেষ্টা করুন।</p>
          </div>
        )}
      </div>

      {/* Edit Teacher Modal (Headteacher only) */}
      {editingTeacher && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  শিক্ষক পাবলিক প্রোফাইল সম্পাদনা
                </h3>
                <p className="text-xs text-slate-500">
                  {editingTeacher.nameBangla} ({editingTeacher.nameEnglish})
                </p>
              </div>
              <button
                onClick={() => setEditingTeacher(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTeacherPublicProfile} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  শিক্ষাগত যোগ্যতা (Degree / Qualifications)
                </label>
                <input
                  type="text"
                  value={editingTeacher.qualifications || editingTeacher.qualification || ''}
                  onChange={(e) =>
                    setEditingTeacher({ ...editingTeacher, qualifications: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-emerald-700"
                  placeholder="e.g. M.Sc (Physics), B.Ed (1st Class)"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  সংক্ষিপ্ত শিক্ষক পরিচিতি (Public Bio)
                </label>
                <textarea
                  rows={3}
                  value={editingTeacher.publicBio || ''}
                  onChange={(e) =>
                    setEditingTeacher({ ...editingTeacher, publicBio: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-emerald-700"
                  placeholder="শিক্ষকের অভিজ্ঞতা, পাঠদান পদ্ধতি ও অনুপ্রেরণামূলক বক্তব্য..."
                />
              </div>

              <div className="p-3 bg-slate-50 border rounded-xl space-y-2.5">
                <span className="text-xs font-bold text-slate-700 block">দৃশ্যমানতা সেটিংস:</span>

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
                  <span>অভিভাবক ও পাবলিক ডিরেক্টরিতে এই কার্ডটি দেখান (Publicly Visible)</span>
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
                  <span>মোবাইল নম্বর প্রকাশ করুন (Allow Phone to be publicly visible)</span>
                </label>
              </div>

              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-700 flex-shrink-0" />
                <span>ব্যক্তিগত বেতন, ব্যাংক তথ্য ও পাসওয়ার্ড কখনই পাবলিকে উন্মুক্ত হবে না।</span>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingTeacher(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-sm"
                >
                  পরিবর্তন সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
