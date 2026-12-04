import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';

interface SubPageBackButtonProps {
  onBack?: () => void;
  tone?: 'light' | 'dark';
  className?: string;
}

export const SubPageBackButton: React.FC<SubPageBackButtonProps> = ({
  onBack,
  tone = 'light',
  className = '',
}) => {
  const { pickLang } = useSchool();

  if (!onBack) return null;

  const toneClasses =
    tone === 'dark'
      ? 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
      : 'bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 border border-slate-200';

  return (
    <button
      type="button"
      onClick={onBack}
      data-testid="subpage-back-btn"
      aria-label={pickLang('পেছনে যান', 'Go Back')}
      title={pickLang('পেছনে যান', 'Go Back')}
      className={`w-9 h-9 rounded-xl inline-flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer ${toneClasses} ${className}`}
    >
      <ArrowLeft className="w-4.5 h-4.5" />
    </button>
  );
};
