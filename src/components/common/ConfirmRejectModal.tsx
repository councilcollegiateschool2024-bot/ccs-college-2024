import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';

interface ConfirmRejectModalProps {
  isOpen: boolean;
  itemLabel?: string;
  isLoading?: boolean;
  isSubmitting?: boolean;
  isProcessing?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const ConfirmRejectModal: React.FC<ConfirmRejectModalProps> = ({
  isOpen,
  itemLabel,
  isLoading = false,
  isSubmitting = false,
  isProcessing = false,
  onConfirm,
  onCancel,
}) => {
  const { language, pickLang } = useSchool();
  const busy = Boolean(isLoading || isSubmitting || isProcessing);

  if (!isOpen) return null;

  return (
    <div
      data-testid="confirm-reject-permanent-delete-modal"
      className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-rose-200 p-5 sm:p-6 space-y-4 text-xs">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5 text-rose-700">
            <div className="w-9 h-9 rounded-full bg-rose-100 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5 text-rose-600" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                {pickLang('প্রত্যাখ্যান ও স্থায়ীভাবে মুছে ফেলা', 'Confirm Reject & Permanent Delete')}
              </h3>
              {itemLabel && (
                <p className="text-[11px] font-semibold text-slate-600 truncate max-w-[260px]">
                  {itemLabel}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-1.5 text-rose-950">
          <p className="text-xs sm:text-sm font-bold leading-relaxed">
            Are you sure you want to reject this? Confirming will permanently delete it.
          </p>
          {language === 'bn' && (
            <p className="text-[11px] text-rose-800 leading-relaxed">
              আপনি কি নিশ্চিতভাবে এটি প্রত্যাখ্যান (Reject) করতে চান? নিশ্চিত করলে এটি ডাটাবেজ ও সংরক্ষণ তালিকা থেকে স্থায়ীভাবে মুছে যাবে।
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={busy}
            data-testid="confirm-reject-cancel-btn"
            onClick={onCancel}
            className="min-h-[40px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold transition cursor-pointer disabled:opacity-50"
          >
            {pickLang('ফিরে যান (Cancel)', 'Cancel')}
          </button>
          <button
            type="button"
            disabled={busy}
            data-testid="confirm-reject-delete-btn"
            onClick={() => void onConfirm()}
            className="min-h-[40px] px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>
              {busy
                ? pickLang('মুছে ফেলা হচ্ছে...', 'Deleting...')
                : pickLang('নিশ্চিত করুন ও স্থায়ীভাবে মুছুন', 'Confirm & Delete')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
