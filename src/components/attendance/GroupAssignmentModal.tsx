import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { getClassNameLocalized, getSectionNameLocalized } from '../../data/translations';
import {
  Users,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRightLeft,
} from 'lucide-react';

interface GroupAssignmentModalProps {
  onClose: () => void;
}

export const GroupAssignmentModal: React.FC<GroupAssignmentModalProps> = ({ onClose }) => {
  const {
    students,
    classes,
    assignStudentGroup,
    bulkAssignStudentGroup,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const [selectedClass, setSelectedClass] = useState<string>('class_5');
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const classStudents = students
    .filter((s) => s.classId === selectedClass && s.status === 'active')
    .sort((a, b) => a.rollNo - b.rollNo);

  const handleToggleGroup = (studentId: string, currentGroup?: string | null) => {
    const nextGroup = currentGroup === 'Group B' ? 'Group A' : 'Group B';
    assignStudentGroup(studentId, nextGroup);
    setSuccessNotice(pickLang('গ্রুপ সফলভাবে পরিবর্তন করা হয়েছে!', 'Student group updated successfully!'));
    setTimeout(() => setSuccessNotice(null), 2000);
  };

  const handleBatchOddEven = () => {
    const groupAIds = classStudents.filter((s) => s.rollNo % 2 !== 0).map((s) => s.id);
    const groupBIds = classStudents.filter((s) => s.rollNo % 2 === 0).map((s) => s.id);

    if (groupAIds.length > 0) bulkAssignStudentGroup(groupAIds, 'Group A');
    if (groupBIds.length > 0) bulkAssignStudentGroup(groupBIds, 'Group B');

    setSuccessNotice(
      pickLang(
        'জোড় ও বিজোড় রোল অনুযায়ী সফলভাবে গ্রুপ ক ও গ্রুপ খ বিভাজন করা হয়েছে!',
        'Successfully assigned Group A (odd rolls) and Group B (even rolls)!'
      )
    );
    setTimeout(() => setSuccessNotice(null), 2500);
  };

  const handleAllGroup = (group: 'Group A' | 'Group B') => {
    const allIds = classStudents.map((s) => s.id);
    if (allIds.length > 0) bulkAssignStudentGroup(allIds, group);
    const grpLabel =
      group === 'Group A' ? pickLang('গ্রুপ ক', 'Group A') : pickLang('গ্রুপ খ', 'Group B');
    setSuccessNotice(
      pickLang(
        `এই শ্রেণির সকল শিক্ষার্থীকে ${grpLabel}-তে নির্ধারণ করা হয়েছে!`,
        `All students in this class have been assigned to ${grpLabel}!`
      )
    );
    setTimeout(() => setSuccessNotice(null), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Users className="w-6 h-6 text-emerald-300" />
            <div>
              <h3 className="font-bold text-base">
                {pickLang('গ্রুপ ক ও গ্রুপ খ ব্যবস্থাপনা', 'Group A & Group B Management')}
              </h3>
              <p className="text-xs text-emerald-100">
                {pickLang(
                  'প্লে থেকে পঞ্চম শ্রেণি পর্যন্ত সকল শ্রেণিতে নির্ভুল গ্রুপ বিভাজন',
                  'Accurate student group division across Play to Class Five'
                )}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1">
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Class Selector Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border">
            <div className="flex items-center space-x-2">
              <label className="font-bold text-slate-700">
                {pickLang('শ্রেণি নির্বাচন:', 'Select Class:')}
              </label>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="p-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {getClassNameLocalized(cls, language)}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Batch Assignment Buttons */}
            <div className="flex items-center space-x-1.5 flex-wrap gap-1">
              <button
                type="button"
                onClick={handleBatchOddEven}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 shadow-sm flex items-center space-x-1"
                title={pickLang(
                  'বিজোড় রোল হলে গ্রুপ ক, জোড় রোল হলে গ্রুপ খ',
                  'Odd roll = Group A, Even roll = Group B'
                )}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{pickLang('জোড়-বিজোড় বিভাজন', 'Odd / Even Split')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleAllGroup('Group A')}
                className="px-2 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-200 font-semibold"
              >
                {pickLang('সবাই ক', 'All Group A')}
              </button>
              <button
                type="button"
                onClick={() => handleAllGroup('Group B')}
                className="px-2 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-200 font-semibold"
              >
                {pickLang('সবাই খ', 'All Group B')}
              </button>
            </div>
          </div>

          {successNotice && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center">
              <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600 flex-shrink-0" />
              <span>{successNotice}</span>
            </div>
          )}

          {/* Student List */}
          <div className="border border-slate-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 sticky top-0 font-bold border-b">
                <tr>
                  <th className="p-2.5 text-center w-14">{pickLang('রোল', 'Roll')}</th>
                  <th className="p-2.5">{pickLang('শিক্ষার্থীর নাম', 'Student Name')}</th>
                  <th className="p-2.5">{pickLang('শাখা', 'Section')}</th>
                  <th className="p-2.5 text-center">{pickLang('বর্তমান গ্রুপ', 'Current Group')}</th>
                  <th className="p-2.5 text-right">{pickLang('পরিবর্তন', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-6 text-slate-400">
                      {pickLang('এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই।', 'No active students found in this class.')}
                    </td>
                  </tr>
                ) : (
                  classStudents.map((st) => {
                    const currentGrp = st.group || 'Group A';
                    const isGroupA = currentGrp === 'Group A';

                    return (
                      <tr key={st.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-2.5 text-center font-bold font-mono">{formatNumLoc(st.rollNo)}</td>
                        <td className="p-2.5 font-semibold text-slate-800">
                          {pickLang(st.nameBangla, st.nameEnglish)}
                        </td>
                        <td className="p-2.5 text-slate-500">
                          {getSectionNameLocalized(st.section, language)}
                        </td>
                        <td className="p-2.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                              isGroupA
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-teal-100 text-teal-800 border border-teal-300'
                            }`}
                          >
                            {isGroupA ? pickLang('গ্রুপ ক', 'Group A') : pickLang('গ্রুপ খ', 'Group B')}
                          </span>
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleGroup(st.id, st.group)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-emerald-50 hover:border-emerald-500 text-slate-700 font-bold flex items-center space-x-1 ml-auto"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5 text-emerald-600" />
                            <span>
                              {isGroupA
                                ? pickLang('গ্রুপ খ-তে নিন', 'Move to Group B')
                                : pickLang('গ্রুপ ক-তে নিন', 'Move to Group A')}
                            </span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between items-center pt-2 border-t text-[11px] text-slate-500">
            <span>
              {pickLang(
                `মোট শিক্ষার্থী: ${formatNumLoc(classStudents.length)} জন`,
                `Total Students: ${formatNumLoc(classStudents.length)}`
              )}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl font-bold bg-slate-800 text-white hover:bg-slate-900"
            >
              {pickLang('সম্পন্ন', 'Done')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
