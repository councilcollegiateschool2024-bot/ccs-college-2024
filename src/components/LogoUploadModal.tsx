import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { Upload, Check, AlertCircle, X, Image as ImageIcon, RefreshCw } from 'lucide-react';

interface LogoUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LogoUploadModal: React.FC<LogoUploadModalProps> = ({ isOpen, onClose }) => {
  const { customLogoUrl, setCustomLogoUrl, t } = useSchool();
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
    setSuccessMsg(t('logoModalSuccess'));
    setTimeout(() => {
      setSuccessMsg(null);
      onClose();
    }, 1800);
  };

  const handleResetToDefault = () => {
    setCustomLogoUrl(null);
    setPreviewUrl(null);
    setSuccessMsg(t('logoModalResetMsg'));
    setTimeout(() => setSuccessMsg(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 text-xs text-slate-800 relative animate-in fade-in zoom-in-95">
        <div className="flex items-center justify-between pb-3 border-b mb-4">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-emerald-800" />
            <h2 className="text-base font-bold text-slate-900">
              {t('logoModalTitle')}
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
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-800 mb-1">
              {t('logoModalIntroTitle')}
            </p>
            <p>{t('logoModalIntroDesc')}</p>
          </div>

          <label className="border-2 border-dashed border-emerald-700/60 hover:border-emerald-700 bg-emerald-50/40 hover:bg-emerald-50/80 p-5 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors text-center">
            <Upload className="w-8 h-8 text-emerald-800 mb-2" />
            <span className="font-bold text-slate-900 text-sm">
              {t('logoModalDropTitle')}
            </span>
            <span className="text-[11px] text-slate-500 mt-0.5">
              {t('logoModalDropSub')}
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

          {previewUrl && (
            <div className="p-4 bg-slate-50 border rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-full border-2 border-emerald-800 bg-white p-0.5 shadow-sm overflow-hidden flex items-center justify-center">
                  <img
                    src={previewUrl}
                    alt={t('logoModalPreviewTitle')}
                    className="w-full h-full object-contain rounded-full"
                  />
                </div>
                <div>
                  <div className="font-bold text-slate-900">{t('logoModalPreviewTitle')}</div>
                  <div className="text-[11px] text-slate-500">
                    {t('logoModalPreviewSub')}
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
                  <span>{t('logoModalApplyBtn')}</span>
                </button>
              </div>
            </div>
          )}

          <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl text-[11px] text-amber-950 space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0" />
              <span>{t('logoModalPathTitle')}</span>
            </div>
            <p>
              {t('logoModalPathDesc')}
              <br />
              <code className="font-mono font-bold text-emerald-900 bg-white px-1.5 py-0.5 rounded border border-amber-300">
                /public/assets/images/ccs_official_logo.jpg
              </code>
            </p>
          </div>
        </div>

        <div className="pt-4 mt-4 border-t flex items-center justify-between">
          <button
            type="button"
            onClick={handleResetToDefault}
            className="text-slate-500 hover:text-rose-600 flex items-center gap-1 font-medium transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t('logoModalResetDefault')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border rounded-lg text-slate-600 hover:bg-slate-50 font-semibold"
          >
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
};
