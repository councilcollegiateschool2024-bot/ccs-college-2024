import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import {
  Download,
  Upload,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { getRoleLabelLocalized, localizeServerMessage } from '../data/translations';
import { SubPageBackButton } from '../components/common/SubPageBackButton';

interface AuditLogsScreenProps {
  onBack?: () => void;
}

export const AuditLogsScreen: React.FC<AuditLogsScreenProps> = ({ onBack }) => {
  const {
    auditLogs,
    exportBackupJson,
    importBackupJson,
    resetToDefaultData,
    language,
    t,
    pickLang,
    formatDateLoc,
  } = useSchool();

  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showResetModal, setShowResetModal] = useState<boolean>(false);

  const getModuleLabel = (mod: string) => {
    switch (mod) {
      case 'admission':
        return pickLang('ভর্তি ও শিক্ষার্থী', 'Admission');
      case 'attendance':
        return pickLang('হাজিরা', 'Attendance');
      case 'examination':
        return pickLang('পরীক্ষা ও ফলাফল', 'Examination');
      case 'fees':
        return pickLang('ফি কালেকশন', 'Fees');
      case 'payroll':
        return pickLang('বেতন ও পে-রোল', 'Payroll');
      case 'promotion':
        return pickLang('প্রমোশন', 'Promotion');
      case 'settings':
        return pickLang('সেটিংস', 'Settings');
      case 'security':
        return pickLang('নিরাপত্তা', 'Security');
      case 'notices':
        return pickLang('নোটিশ', 'Notices');
      default:
        return mod;
    }
  };

  const handleExportBackup = () => {
    const jsonStr = exportBackupJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `CCS_School_Backup_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setFeedbackMsg({
      type: 'success',
      text: pickLang('সম্পূর্ণ ডেটাবেজের ব্যাকআপ ফাইল সফলভাবে ডাউনলোড হয়েছে!', 'Full database backup file downloaded successfully!'),
    });
    setTimeout(() => setFeedbackMsg(null), 3500);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const success = importBackupJson(content);
      if (success) {
        setFeedbackMsg({
          type: 'success',
          text: pickLang('ব্যাকআপ ফাইল থেকে সফলভাবে ডেটাবেজ রিস্টোর করা হয়েছে!', 'Database successfully restored from backup file!'),
        });
      } else {
        setFeedbackMsg({
          type: 'error',
          text: pickLang('ব্যাকআপ ফাইলটি ত্রুটিযুক্ত বা সঠিক ফরম্যাটে নেই!', 'Backup file is corrupted or in an invalid format!'),
        });
      }
      setTimeout(() => setFeedbackMsg(null), 3500);
    };
    reader.readAsText(file);
  };

  const handleConfirmReset = () => {
    resetToDefaultData();
    setShowResetModal(false);
    setFeedbackMsg({
      type: 'success',
      text: pickLang('সিস্টেম সফলভাবে প্রাথমিক অবস্থায় রিসেট করা হয়েছে!', 'System successfully reset to default state!'),
    });
    setTimeout(() => setFeedbackMsg(null), 3500);
  };

  const filteredLogs = auditLogs.filter((log) => {
    const matchesModule = selectedModule === 'all' || log.module === selectedModule;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      log.action.toLowerCase().includes(q) ||
      log.userName.toLowerCase().includes(q) ||
      log.details.toLowerCase().includes(q);
    return matchesModule && matchesSearch;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SubPageBackButton onBack={onBack} />
          <div>
            <h1 className="text-lg font-bold text-slate-900">{t('auditLogsTitle')}</h1>
            <p className="text-xs text-slate-500">
              {language === 'bn'
                ? 'সার্ভার-এনফোর্সড অডিট ট্রেইল, আর্থিক লেনদেন ট্র্যাকিং এবং সম্পূর্ণ ডেটাবেজ ব্যাকআপ ও রিস্টোর'
                : 'Complete immutable audit logging for attendance, fees, results, and system disaster recovery'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportBackup}
            className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Download className="w-4 h-4 text-amber-300" />
            <span>{t('exportBackup')}</span>
          </button>

          <label className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 border border-slate-300 cursor-pointer transition-colors">
            <Upload className="w-4 h-4 text-emerald-800" />
            <span>{t('importBackup')}</span>
            <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
          </label>

          <button
            onClick={() => setShowResetModal(true)}
            className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
            title={pickLang('ফ্যাক্টরি রিসেট', 'Factory Reset')}
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`p-3 rounded-lg text-xs font-bold flex items-center gap-2 ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 border border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border border-rose-300 text-rose-900'
          }`}
        >
          {feedbackMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-700" />
          )}
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* Filter / Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={pickLang('অডিট লগ বা ব্যবহারকারীর নাম দিয়ে খুঁজুন...', 'Filter by audit log or user name...')}
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div>
          <select
            value={selectedModule}
            onChange={(e) => setSelectedModule(e.target.value)}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium"
          >
            <option value="all">{pickLang('সকল মডিউলের লগ', 'All Module Logs')}</option>
            <option value="admission">{pickLang('ভর্তি ও শিক্ষার্থী রেকর্ড', 'Admission & Student Records')}</option>
            <option value="attendance">{pickLang('শিক্ষার্থী ও শিক্ষক হাজিরা', 'Student & Teacher Attendance')}</option>
            <option value="examination">{pickLang('পরীক্ষা ও নম্বরপত্র', 'Examinations & Marksheets')}</option>
            <option value="fees">{pickLang('ফি কালেকশন ও রসিদ', 'Fee Collection & Receipts')}</option>
            <option value="payroll">{pickLang('শিক্ষক বেতন ও পে-রোল', 'Teacher Salary & Payroll')}</option>
            <option value="promotion">{pickLang('বার্ষিক প্রমোশন', 'Annual Promotion')}</option>
            <option value="settings">{pickLang('বিদ্যালয় সেটিংস', 'School Settings')}</option>
          </select>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
              <tr>
                <th className="p-3 w-40">{pickLang('সময় ও তারিখ', 'Timestamp')}</th>
                <th className="p-3 w-48">{pickLang('সম্পাদনকারী কর্মকর্তা', 'Performed By')}</th>
                <th className="p-3 w-32 text-center">{pickLang('মডিউল', 'Module')}</th>
                <th className="p-3 w-52">{pickLang('কার্যকলাপ', 'Action')}</th>
                <th className="p-3">{pickLang('বিস্তারিত বিবরণী', 'Audit Details')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-500">
                    {pickLang('কোনো অডিট লগ পাওয়া যায়নি।', 'No audit logs found.')}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono text-slate-600 font-semibold whitespace-nowrap">
                      {formatDateLoc(log.timestamp)}
                    </td>
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{log.userName}</div>
                      <div className="text-[10px] text-slate-400">
                        {pickLang('ভূমিকা:', 'Role:')} {getRoleLabelLocalized(log.userRole, language)}
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                        {getModuleLabel(log.module)}
                      </span>
                    </td>
                    <td className="p-3 font-semibold text-emerald-900">
                      {localizeServerMessage(log.action, language)}
                    </td>
                    <td className="p-3 text-slate-600 leading-relaxed">
                      {localizeServerMessage(log.details, language)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal for Reset */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
                <AlertTriangle className="w-5 h-5" />
                <span>{pickLang('সিস্টেম রিসেট নিশ্চিতকরণ', 'Confirm System Reset')}</span>
              </div>
              <button onClick={() => setShowResetModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              {pickLang(
                'আপনি কি নিশ্চিত যে সকল ডেমো ডেটা ফ্যাক্টরি ডিফল্টে রিসেট করতে চান? এই পদক্ষেপের আগে ব্যাকআপ ডাউনলোড করে নেওয়ার পরামর্শ দেওয়া হচ্ছে।',
                'Are you sure you want to reset demo data to factory defaults? Downloading a backup beforehand is recommended.'
              )}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('cancel')}
              </button>
              <button
                onClick={handleConfirmReset}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold"
              >
                {pickLang('হ্যাঁ, রিসেট করুন', 'Yes, Reset')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
