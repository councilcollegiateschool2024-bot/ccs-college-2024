import React from 'react';

interface HeadteacherSignatureBlockProps {
  signatureUrl?: string | null;
  headteacherName?: string;
  designation?: string;
  institutionName?: string;
  align?: 'center' | 'right' | 'left';
  compact?: boolean;
  lineWidthClass?: string;
  signatureHeightClass?: string;
  className?: string;
}

export const HeadteacherSignatureBlock: React.FC<HeadteacherSignatureBlockProps> = ({
  signatureUrl,
  headteacherName,
  designation = 'প্রধান শিক্ষক / Headteacher',
  institutionName,
  align = 'center',
  compact = false,
  lineWidthClass = 'w-44',
  signatureHeightClass,
  className = '',
}) => {
  const alignClasses =
    align === 'right'
      ? 'items-end text-right'
      : align === 'left'
      ? 'items-start text-left'
      : 'items-center text-center';
  const heightCls = signatureHeightClass || (compact ? 'h-10' : 'h-14');

  return (
    <div className={`inline-flex flex-col ${alignClasses} ${className}`}>
      <div className={`${heightCls} ${lineWidthClass} flex items-end justify-center pb-1`}>
        {signatureUrl ? (
          <img
            src={signatureUrl}
            alt="Headteacher Digital Signature"
            className={`${compact ? 'max-h-9' : 'max-h-13'} max-w-[168px] object-contain select-none`}
          />
        ) : null}
      </div>
      <div className={`${lineWidthClass} border-t border-slate-700 pt-1 text-center`}>
        {headteacherName ? (
          <p className="text-[11px] font-bold text-slate-900 leading-tight">{headteacherName}</p>
        ) : null}
        <p className="text-[10px] font-semibold text-slate-700 leading-tight">{designation}</p>
        {institutionName ? (
          <p className="text-[9px] text-slate-500 leading-tight mt-0.5">{institutionName}</p>
        ) : null}
      </div>
    </div>
  );
};
