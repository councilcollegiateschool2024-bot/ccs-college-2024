import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { OfficialLogo } from './OfficialLogo';
import { Upload, Check, AlertCircle, X, Image as ImageIcon, RefreshCw, Download } from 'lucide-react';

interface LogoUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LogoUploadModal: React.FC<LogoUploadModalProps> = ({ isOpen, onClose }) => {
  const { customLogoUrl, setCustomLogoUrl } = useSchool();
  const [previewUrl, setPreviewUrl] = useState<string | null>(customLogoUrl);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setPreviewUrl(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleApplyLogo = () => {
    if (!previewUrl) return;
    setCustomLogoUrl(previewUrl);
    setSuccessMsg('বিদ্যালয়ের অফিসিয়াল লোগো সফলভাবে প্রতিস্থাপিত ও সংরক্ষিত হয়েছে!');
    setTimeout(() => {
      setSuccessMsg(null);
      onClose();
    }, 1800);
  };

  const handleResetToDefault = () => {
    setCustomLogoUrl(null);
    setPreviewUrl(null);
    setSuccessMsg('লোগো প্রাথমিক অবস্থায় রিসেট করা হয়েছে।');
    setTimeout(() => setSuccessMsg(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 text-xs text-slate-800 relative animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b mb-4">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-emerald-800" />
            <h2 className="text-base font-bold text-slate-900">
              অফিসিয়াল লোগো আপলোড ও প্রতিস্থাপন
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {successMsg && (
          <div className="p-3 mb-4 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-lg flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-700 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="space-y-4">
          {/* Instructions */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-800 mb-1">
              কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজের অফিসিয়াল লোগো:
            </p>
            <p>
              আপনার ডিভাইসে থাকা আসল লোগো ফাইলটি (<b className="text-slate-900">.jpg, .png, .jpeg</b>) নির্বাচন করুন। এটি ড্যাশবোর্ড, মানি রসিদ, মার্কশিট, আইডি কার্ড ও প্রিন্ট লেআউটে মূল অনুপাত ও আসল রঙ বজায় রেখে স্বয়ংক্রিয়ভাবে প্রতিস্থাপিত হবে।
            </p>
          </div>

          {/* Upload Drop Zone */}
          <label className="border-2 border-dashed border-emerald-700/60 hover:border-emerald-700 bg-emerald-50/40 hover:bg-emerald-50/80 p-5 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors text-center">
            <Upload className="w-8 h-8 text-emerald-800 mb-2" />
            <span className="font-bold text-slate-900 text-sm">
              লোগো ফাইল নির্বাচন করতে ক্লিক করুন
            </span>
            <span className="text-[11px] text-slate-500 mt-0.5">
              অথবা ফাইলটি এখানে এনে ছেড়ে দিন (Drag & Drop)
            </span>
            {fileName && (
              <span className="mt-2 text-xs font-mono font-bold text-emerald-800 bg-white px-2.5 py-1 rounded-md border border-emerald-300">
                {fileName}
              </span>
            )}
            <input
              type="file"
              accept="image/png, image/jpeg, image/jpg, image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {/* Live Preview Section */}
          {previewUrl && (
            <div className="p-4 bg-slate-50 border rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-full border-2 border-emerald-800 bg-white p-0.5 shadow-sm overflow-hidden flex items-center justify-center">
                  <img
                    src={previewUrl}
                    alt="Logo Preview"
                    className="w-full h-full object-contain rounded-full"
                  />
                </div>
                <div>
                  <div className="font-bold text-slate-900">লোগোর লাইভ প্রিভিউ</div>
                  <div className="text-[11px] text-slate-500">
                    আসল টেক্সট ও গোল চাকার অনুপাত সংরক্ষিত
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyLogo}
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Check className="w-4 h-4 text-amber-300" />
                  <span>লোগো নিশ্চিত করুন</span>
                </button>
              </div>
            </div>
          )}

          {/* Project File Storage Info */}
          <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl text-[11px] text-amber-950 space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0" />
              <span>প্রজেক্ট ফাইল ডিরেক্টরি লোকেশন:</span>
            </div>
            <p>
              প্রজেক্টের স্থায়ী অ্যাসেট হিসেবে লোগো ফাইলটি রাখা হয়েছে:
              <br />
              <code className="font-mono font-bold text-emerald-900 bg-white px-1.5 py-0.5 rounded border border-amber-300">
                /public/assets/images/ccs_official_logo.jpg
              </code>
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 mt-4 border-t flex items-center justify-between">
          <button
            type="button"
            onClick={handleResetToDefault}
            className="text-slate-500 hover:text-rose-600 flex items-center gap-1 font-medium transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>ডিফল্ট লোগোতে ফিরুন</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50 font-semibold"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};
