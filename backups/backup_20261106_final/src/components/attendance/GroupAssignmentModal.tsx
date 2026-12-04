import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import {
  Users,
  CheckCircle2,
  XCircle,
  Save,
  Filter,
  Sparkles,
  ArrowRightLeft,
} from 'lucide-react';

interface GroupAssignmentModalProps {
  onClose: () => void;
}

export const GroupAssignmentModal: React.FC<GroupAssignmentModalProps> = ({ onClose }) => {
  const { students, classes, assignStudentGroup, bulkAssignStudentGroup } = useSchool();

  const [selectedClass, setSelectedClass] = useState<string>('class_6');
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const classStudents = students
    .filter((s) => s.classId === selectedClass && s.status === 'active')
    .sort((a, b) => a.rollNo - b.rollNo);

  const handleToggleGroup = (studentId: string, currentGroup?: string | null) => {
    const nextGroup = currentGroup === 'Group B' ? 'Group A' : 'Group B';
    assignStudentGroup(studentId, nextGroup);
    setSuccessNotice('গ্রুপ সফলভাবে পরিবর্তন করা হয়েছে!');
    setTimeout(() => setSuccessNotice(null), 2000);
  };

  const handleBatchOddEven = () => {
    const groupAIds = classStudents.filter((s) => s.rollNo % 2 !== 0).map((s) => s.id);
    const groupBIds = classStudents.filter((s) => s.rollNo % 2 === 0).map((s) => s.id);

    if (groupAIds.length > 0) bulkAssignStudentGroup(groupAIds, 'Group A');
    if (groupBIds.length > 0) bulkAssignStudentGroup(groupBIds, 'Group B');

    setSuccessNotice('জোড়/বিজোড় রোল অনুযায়ী সফলভাবে গ্রুপ ক ও গ্রুপ খ বিভাজন করা হয়েছে!');
    setTimeout(() => setSuccessNotice(null), 2500);
  };

  const handleAllGroup = (group: 'Group A' | 'Group B') => {
    const allIds = classStudents.map((s) => s.id);
    if (allIds.length > 0) bulkAssignStudentGroup(allIds, group);
    setSuccessNotice(`এই শ্রেণির সকল শিক্ষার্থীকে ${group === 'Group A' ? 'গ্রুপ ক' : 'গ্রুপ খ'}-তে নির্ধারণ করা হয়েছে!`);
    setTimeout(() => setSuccessNotice(null), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Users className="w-6 h-6 text-emerald-300" />
            <div>
              <h3 className="font-bold text-base">গ্রুপ ক ও গ্রুপ খ ব্যবস্থাপনা (Group A & Group B)</h3>
              <p className="text-xs text-emerald-100">প্লে থেকে দশম শ্রেণি পর্যন্ত সকল শ্রেণিতে নির্ভুল গ্রুপ বিভাজন</p>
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
              <label className="font-bold text-slate-700">শ্রেণি নির্বাচন:</label>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="p-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.nameBangla}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Batch Assignment Buttons */}
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={handleBatchOddEven}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 shadow-sm flex items-center space-x-1"
                title="বিজোড় রোল = গ্রুপ ক, জোড় রোল = গ্রুপ খ"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>জোড়/বিজোড় বিভাজন</span>
              </button>
              <button
                type="button"
                onClick={() => handleAllGroup('Group A')}
                className="px-2 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-200 font-semibold"
              >
                সবাই ক
              </button>
              <button
                type="button"
                onClick={() => handleAllGroup('Group B')}
                className="px-2 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-200 font-semibold"
              >
                সবাই খ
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
                  <th className="p-2.5 text-center w-14">রোল</th>
                  <th className="p-2.5">শিক্ষার্থীর নাম</th>
                  <th className="p-2.5">শাখা</th>
                  <th className="p-2.5 text-center">বর্তমান গ্রুপ</th>
                  <th className="p-2.5 text-right">পরিবর্তন একশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-6 text-slate-400">
                      এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই।
                    </td>
                  </tr>
                ) : (
                  classStudents.map((st) => {
                    const currentGrp = st.group || 'Group A';
                    const isGroupA = currentGrp === 'Group A';

                    return (
                      <tr key={st.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-2.5 text-center font-bold font-mono">{st.rollNo}</td>
                        <td className="p-2.5 font-semibold text-slate-800">{st.nameBangla}</td>
                        <td className="p-2.5 text-slate-500">{st.section}</td>
                        <td className="p-2.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                              isGroupA
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-teal-100 text-teal-800 border border-teal-300'
                            }`}
                          >
                            {isGroupA ? 'গ্রুপ ক (Group A)' : 'গ্রুপ খ (Group B)'}
                          </span>
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleGroup(st.id, st.group)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-emerald-50 hover:border-emerald-500 text-slate-700 font-bold flex items-center space-x-1 ml-auto"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{isGroupA ? 'গ্রুপ খ-তে নিন' : 'গ্রুপ ক-তে নিন'}</span>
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
            <span>মোট শিক্ষার্থী: {classStudents.length} জন</span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl font-bold bg-slate-800 text-white hover:bg-slate-900"
            >
              সম্পন্ন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
