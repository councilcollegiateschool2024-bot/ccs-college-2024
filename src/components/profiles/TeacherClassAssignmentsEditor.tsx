import React from 'react';
import { Plus, Trash2, BookOpen } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { getClassNameLocalized, getSectionNameLocalized } from '../../data/translations';

export interface TeacherClassAssignmentRow {
  classId: string;
  section: string;
  group?: 'Group A' | 'Group B' | null;
  subject: string;
}

interface TeacherClassAssignmentsEditorProps {
  assignments: TeacherClassAssignmentRow[];
  onChange: (next: TeacherClassAssignmentRow[]) => void;
}

export const TeacherClassAssignmentsEditor: React.FC<TeacherClassAssignmentsEditorProps> = ({
  assignments,
  onChange,
}) => {
  const {
    classes,
    sections,
    subjects,
    getSubjectsForClassAndExam,
    language,
    pickLang,
  } = useSchool();

  const defaultClassId = classes[0]?.id || 'play';
  const defaultSectionId = sections[0]?.id || 'A';

  const getAvailableSubjects = (classId: string) => {
    const classSubjects = getSubjectsForClassAndExam(classId, 'all', false);
    if (classSubjects.length > 0) return classSubjects;
    return subjects.filter((s) => s.classId === classId && s.isActive !== false);
  };

  const handleAddRow = () => {
    const avail = getAvailableSubjects(defaultClassId);
    const defaultSubj = avail[0]
      ? language === 'bn'
        ? avail[0].nameBangla
        : avail[0].nameEnglish
      : '';
    onChange([
      ...assignments,
      {
        classId: defaultClassId,
        section: defaultSectionId,
        subject: defaultSubj,
      },
    ]);
  };

  const handleUpdateRow = (index: number, patch: Partial<TeacherClassAssignmentRow>) => {
    const updated = assignments.map((row, i) => {
      if (i !== index) return row;
      const merged = { ...row, ...patch };
      if (patch.classId && patch.classId !== row.classId && patch.subject === undefined) {
        const avail = getAvailableSubjects(patch.classId);
        const stillExists = avail.some(
          (s) => s.nameBangla === row.subject || s.nameEnglish === row.subject
        );
        if (!stillExists && avail[0]) {
          merged.subject = language === 'bn' ? avail[0].nameBangla : avail[0].nameEnglish;
        }
      }
      return merged;
    });
    onChange(updated);
  };

  const handleRemoveRow = (index: number) => {
    onChange(assignments.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-emerald-700" />
          <div>
            <h4 className="text-sm font-bold text-slate-800">
              {pickLang('শ্রেণি-ভিত্তিক পাঠদানের বিষয়', 'Class-Wise Teaching Subjects')}
            </h4>
            <p className="text-[11px] text-slate-500">
              {pickLang(
                'প্লে থেকে পঞ্চম শ্রেণি পর্যন্ত শিক্ষক কোন শ্রেণিতে কোন বিষয় পড়ান তা নির্ধারণ করুন',
                'Assign classes (Play to Class 5), sections, and subjects taught by this teacher'
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleAddRow}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{pickLang('শ্রেণি ও বিষয় যোগ করুন', 'Add Class & Subject')}</span>
        </button>
      </div>

      {assignments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-center text-xs text-slate-500">
          {pickLang(
            'এখনো কোনো শ্রেণি-ভিত্তিক বিষয় নির্ধারণ করা হয়নি। উপরের বাটনে ক্লিক করে যোগ করুন।',
            'No class-wise subjects assigned yet. Click "Add Class & Subject" to assign one.'
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {assignments.map((row, index) => {
            const availSubjects = getAvailableSubjects(row.classId);
            const hasCustomSubject =
              Boolean(row.subject) &&
              !availSubjects.some(
                (s) => s.nameBangla === row.subject || s.nameEnglish === row.subject
              );

            return (
              <div
                key={index}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end rounded-xl border border-slate-200 bg-white p-3"
              >
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {pickLang('শ্রেণি', 'Class')}
                  </label>
                  <select
                    value={row.classId}
                    onChange={(e) => handleUpdateRow(index, { classId: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-xs md:text-sm rounded-xl border border-slate-300 bg-white font-semibold focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getClassNameLocalized(c, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {pickLang('শাখা', 'Section')}
                  </label>
                  <select
                    value={row.section}
                    onChange={(e) => handleUpdateRow(index, { section: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-xs md:text-sm rounded-xl border border-slate-300 bg-white font-semibold focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none"
                  >
                    {sections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {getSectionNameLocalized(sec.id, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {pickLang('বিষয়', 'Subject')}
                  </label>
                  <select
                    value={row.subject}
                    onChange={(e) => handleUpdateRow(index, { subject: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 text-xs md:text-sm rounded-xl border border-slate-300 bg-white font-semibold focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none"
                  >
                    <option value="">
                      {pickLang('-- বিষয় নির্বাচন করুন --', '-- Select Subject --')}
                    </option>
                    {availSubjects.map((subj) => {
                      const label =
                        language === 'bn'
                          ? subj.nameBangla
                          : subj.nameEnglish || subj.nameBangla;
                      return (
                        <option key={subj.id} value={label}>
                          {label}
                        </option>
                      );
                    })}
                    {hasCustomSubject && (
                      <option value={row.subject}>{row.subject}</option>
                    )}
                  </select>
                </div>

                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(index)}
                    title={pickLang('মুছে ফেলুন', 'Remove row')}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
