import React, { useRef, useState } from 'react';
import { Upload, X, FileText, Eye } from 'lucide-react';

interface DocumentUploadInputProps {
  label: string;
  value?: string;
  fileName?: string;
  onChange: (dataUrl: string, fileName?: string) => void;
  accept?: string;
  maxSizeMB?: number;
  allowPdf?: boolean;
  pickLang: (bn: string, en: string) => string;
  helperText?: string;
  id?: string;
}

export const DocumentUploadInput: React.FC<DocumentUploadInputProps> = ({
  label,
  value,
  fileName,
  onChange,
  accept = 'image/png,image/jpeg,image/jpg,image/webp',
  maxSizeMB = 5,
  allowPdf = false,
  pickLang,
  helperText,
  id,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string>('');
  const [showFullPreview, setShowFullPreview] = useState(false);

  const isPdf = Boolean(
    value?.startsWith('data:application/pdf') ||
      (fileName && fileName.toLowerCase().endsWith('.pdf'))
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    const allowedImageTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    const isValidType =
      allowedImageTypes.includes(file.type) ||
      (allowPdf && file.type === 'application/pdf');

    if (!isValidType) {
      setError(
        allowPdf
          ? pickLang('শুধুমাত্র PNG, JPG, WEBP অথবা PDF ফাইল আপলোড করুন।', 'Please upload only PNG, JPG, WEBP, or PDF files.')
          : pickLang('শুধুমাত্র PNG, JPG বা WEBP ছবি আপলোড করুন।', 'Please upload only PNG, JPG, or WEBP images.')
      );
      e.target.value = '';
      return;
    }

    const maxBytes = maxSizeMB * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(
        pickLang(
          `ফাইলের আকার সর্বোচ্চ ${maxSizeMB} MB হতে হবে।`,
          `File size must not exceed ${maxSizeMB} MB.`
        )
      );
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result, file.name);
      }
    };
    reader.onerror = () => {
      setError(pickLang('ফাইল পড়তে সমস্যা হয়েছে।', 'Failed to read the selected file.'));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-semibold text-slate-700">
          {label}
        </label>
        {value && (
          <button
            type="button"
            onClick={() => {
              setError('');
              onChange('', '');
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            {pickLang('মুছে ফেলুন', 'Remove')}
          </button>
        )}
      </div>

      <input
        id={id}
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        className="hidden"
      />

      {!value ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 bg-white hover:border-emerald-500 hover:bg-emerald-50/40 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
        >
          <Upload className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{pickLang('ফাইল নির্বাচন / আপলোড করুন', 'Choose / Upload File')}</span>
        </button>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2.5">
          <div className="flex items-center gap-3 min-w-0">
            {isPdf ? (
              <div className="w-11 h-11 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-rose-600" />
              </div>
            ) : (
              <img
                src={value}
                alt={label}
                className="w-12 h-11 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
              />
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800 truncate">
                {fileName || pickLang('আপলোডকৃত ডকুমেন্ট', 'Uploaded Document')}
              </p>
              <p className="text-[11px] text-emerald-700 font-medium">
                {isPdf ? 'PDF' : pickLang('ছবি সংযুক্ত হয়েছে', 'Image attached')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isPdf && (
              <button
                type="button"
                onClick={() => setShowFullPreview((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700"
              >
                <Eye className="w-3.5 h-3.5" />
                {showFullPreview ? pickLang('লুকান', 'Hide') : pickLang('দেখুন', 'Preview')}
              </button>
            )}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-medium text-emerald-700"
            >
              {pickLang('পরিবর্তন', 'Replace')}
            </button>
          </div>
        </div>
      )}

      {showFullPreview && value && !isPdf && (
        <div className="rounded-xl border border-slate-200 bg-white p-2">
          <img
            src={value}
            alt={label}
            className="max-h-56 w-auto mx-auto rounded-lg object-contain"
          />
        </div>
      )}

      {helperText && !error && (
        <p className="text-[11px] text-slate-500">{helperText}</p>
      )}
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
};
