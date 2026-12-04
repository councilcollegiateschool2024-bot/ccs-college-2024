import React, { useState, useEffect } from 'react';
import { useSchool } from '../context/SchoolContext';

interface OfficialLogoProps {
  size?: number;
  className?: string;
  showText?: boolean;
  textClassName?: string;
  variant?: 'full' | 'compact' | 'monochrome';
  customSrc?: string;
}

export const OfficialLogo: React.FC<OfficialLogoProps> = ({
  size = 48,
  className = '',
  showText = false,
  textClassName = '',
  customSrc,
}) => {
  const { customLogoUrl, language, schoolInfo, formatNumLoc, t } = useSchool();
  const [imageFailed, setImageFailed] = useState<boolean>(false);

  const activeLogoSrc = customSrc || customLogoUrl || './assets/images/ccs_official_logo.jpg';

  useEffect(() => {
    setImageFailed(false);
  }, [activeLogoSrc]);

  const hasDisplayOverride = /\b(hidden|block|flex|inline-flex|grid|inline-block)\b/.test(className);

  return (
    <div className={`${hasDisplayOverride ? '' : 'inline-flex '}items-center gap-2.5 sm:gap-3 ${className}`.trim()}>
      <div
        style={{
          width: size,
          height: size,
          minWidth: size,
          minHeight: size,
          borderRadius: '50%',
        }}
        className="relative flex-shrink-0 select-none flex items-center justify-center rounded-full overflow-hidden bg-white border border-emerald-200/80 shadow-xs p-[4%] max-w-full aspect-square transition-transform hover:scale-105 duration-200"
      >
        {!imageFailed && activeLogoSrc ? (
          <img
            src={activeLogoSrc}
            alt={language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
            style={{ objectFit: 'contain', borderRadius: '50%' }}
            className="w-full h-full object-contain object-center block"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div
            style={{ width: '100%', height: '100%', borderRadius: '50%' }}
            className="rounded-full bg-emerald-900 border-2 border-amber-400 text-amber-300 font-serif font-black flex flex-col items-center justify-center text-center"
          >
            <span style={{ fontSize: Math.max(10, size * 0.3) }} className="leading-none">
              CCS
            </span>
            <span style={{ fontSize: Math.max(7, size * 0.15) }} className="text-white font-mono mt-0.5 leading-none">
              {formatNumLoc(schoolInfo.established || 2024)}
            </span>
          </div>
        )}
      </div>

      {showText && (
        <div className={`flex flex-col min-w-0 ${textClassName}`}>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-extrabold text-emerald-900 tracking-tight text-base sm:text-lg leading-tight font-serif">
              {t('shortName')}
            </span>
            <span className="text-[10px] sm:text-xs bg-amber-400 text-slate-950 font-bold px-1.5 py-0.5 rounded shadow-xs">
              {t('establishedBadge')}
            </span>
          </div>
          <span className="font-bold text-slate-900 text-xs sm:text-sm leading-tight truncate">
            {language === 'bn' ? schoolInfo.nameBangla : schoolInfo.nameEnglish}
          </span>
          <span className="text-[10px] sm:text-xs text-slate-600 font-medium leading-tight truncate">
            {t('schoolAddress')}
          </span>
        </div>
      )}
    </div>
  );
};
