import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { AuditLog } from '../types';
import {
  ShieldAlert,
  Download,
  Upload,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  History,
  FileCode,
} from 'lucide-react';

export const AuditLogsScreen: React.FC = () => {
  const {
    auditLogs,
    exportBackupJson,
    importBackupJson,
    resetToDefaultData,
    language,
    t,
  } = useSchool();

  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
      text: 'সম্পূর্ণ ডেটাবেজের ব্যাকআপ ফাইল সফলভাবে ডাউনলোড হয়েছে!',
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
          text: 'ব্যাকআপ ফাইল থেকে সফলভাবে ডেটাবেজ রিস্টোর করা হয়েছে!',
        });
      } else {
        setFeedbackMsg({
          type: 'error',
          text: 'ব্যাকআপ ফাইলটি ত্রুটিযুক্ত বা সঠিক ফরম্যাটে নেই!',
        });
      }
      setTimeout(() => setFeedbackMsg(null), 3500);
    };
    reader.readAsText(file);
  };

  const handleResetData = () => {
    if (confirm('আপনি কি নিশ্চিত যে সকল ডেমো ডেটা ফ্যাক্টরি ডিফল্টে রিসেট করতে চান?')) {
      resetToDefaultData();
      setFeedbackMsg({
        type: 'success',
        text: 'সিস্টেম সফলভাবে প্রাথমিক অবস্থায় রিসেট করা হয়েছে!',
      });
      setTimeout(() => setFeedbackMsg(null), 3500);
    }
  };

  const filteredLogs = auditLogs.filter((log) => {
    const matchesModule = selectedModule === 'all' || log.module === selectedModule;
    const matchesSearch =
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.details.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesModule && matchesSearch;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">{t('auditLogsTitle')}</h1>
          <p className="text-xs text-slate-500">
            {language === 'bn'
              ? 'সার্ভার-এনফোর্সড অডিট ট্রেইল, আর্থিক লেনদেন ট্র্যাকিং এবং সম্পূর্ণ ডেটাবেজ ব্যাকআপ ও রিস্টোর'
              : 'Complete immutable audit logging for attendance, fees, results, and system disaster recovery'}
          </p>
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
            onClick={handleResetData}
            className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
            title="ফ্যাক্টরি রিসেট (Default Reset)"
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
            placeholder="অডিট লগ বা ব্যবহারকারীর নাম দিয়ে ফিল্টার করুন..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div>
          <select
            value={selectedModule}
            onChange={(e) => setSelectedModule(e.target.value)}
            className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 font-medium"
          >
            <option value="all">সকল মডিউলের লগ</option>
            <option value="admission">ভর্তি ও শিক্ষার্থী রেকর্ড</option>
            <option value="attendance">শিক্ষার্থী ও শিক্ষক হাজিরা</option>
            <option value="examination">পরীক্ষা ও নম্বরপত্র</option>
            <option value="fees">ফি কালেকশন ও রসিদ</option>
            <option value="payroll">শিক্ষক বেতন ও পে-রোল</option>
            <option value="promotion">বার্ষিক প্রমোশন</option>
            <option value="settings">বিদ্যালয় সেটিংস</option>
          </select>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
              <tr>
                <th className="p-3 w-40">টাইমস্ট্যাম্প (সময়)</th>
                <th className="p-3 w-48">সম্পাদনকারী কর্মকর্তা</th>
                <th className="p-3 w-32 text-center">মডিউল</th>
                <th className="p-3 w-52">অ্যাকশন</th>
                <th className="p-3">বিস্তারিত বিবরণী (Audit Details)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-3 font-mono text-slate-600 font-semibold whitespace-nowrap">
                    {log.timestamp}
                  </td>
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{log.userName}</div>
                    <div className="text-[10px] text-slate-400 capitalize">রোল: {log.userRole}</div>
                  </td>
                  <td className="p-3 text-center">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                      {log.module}
                    </span>
                  </td>
                  <td className="p-3 font-semibold text-emerald-900">
                    {log.action}
                  </td>
                  <td className="p-3 text-slate-600 leading-relaxed">
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
