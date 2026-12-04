import React from 'react';
import { useSchool } from '../context/SchoolContext';
import { OfficialLogo } from './OfficialLogo';
import { SchoolProfile } from '../types';
import { INITIAL_SCHOOL_INFO } from '../data/mockData';

export interface SchoolHeaderProps {
  variant?: 'document' | 'compact' | 'receipt' | 'banner' | 'minimal';
  title?: string;
  subtitle?: string;
  showLogo?: boolean;
  logoSize?: number;
  showCodes?: boolean;
  showLocation?: boolean;
  showInstitutionType?: boolean;
  showHeadteacher?: boolean;
  className?: string;
  align?: 'center' | 'left';
}

export const getSchoolSettings = (): SchoolProfile => {
  try {
    const saved =
      localStorage.getItem('ccs_school_management_state_v2_school_profile') ||
      localStorage.getItem('ccs_school_profile');
    if (saved) {
      return { ...INITIAL_SCHOOL_INFO, ...JSON.parse(saved) };
    }
  } catch {
    // fallback to initial
  }
  return INITIAL_SCHOOL_INFO;
};

export const SchoolHeader: React.FC<SchoolHeaderProps> = ({
  variant = 'document',
  title,
  subtitle,
  showLogo = true,
  logoSize,
  showCodes = true,
  showLocation = true,
  showInstitutionType = true,
  showHeadteacher = false,
  className = '',
  align = 'center',
}) => {
  const { schoolInfo, language, formatNumLoc, t } = useSchool();
  const info = schoolInfo || INITIAL_SCHOOL_INFO;

  const actualLogoSize = logoSize ?? (variant === 'compact' || variant === 'receipt' ? 38 : 56);

  const primaryName = language === 'bn' ? info.nameBangla : info.nameEnglish;
  const secondaryName = language === 'bn' ? info.nameEnglish : info.nameBangla;
  const instType = language === 'bn' ? info.institutionTypeBangla : info.institutionTypeEnglish;
  const locationLine =
    language === 'bn'
      ? `${info.unionWardBangla}, ${info.clusterBangla}, ${info.upazilaBangla}, ${info.districtBangla}, ${info.divisionBangla}`
      : `${info.unionWardEnglish}, ${info.clusterEnglish}, ${info.upazilaEnglish}, ${info.districtEnglish}, ${info.divisionEnglish}`;
  const shortLocLine =
    language === 'bn'
      ? `${info.upazilaBangla}, ${info.districtBangla}`
      : `${info.upazilaEnglish}, ${info.districtEnglish}`;
  const headteacherName =
    language === 'bn' ? info.headteacherNameBangla : info.headteacherNameEnglish;

  if (variant === 'compact' || variant === 'receipt') {
    return (
      <div className={`text-center border-b border-slate-300 pb-2 ${className}`}>
        <div className="flex items-center justify-center gap-2">
          {showLogo && <OfficialLogo size={actualLogoSize} />}
          <div className="text-left">
            <h1 className="text-sm font-black text-emerald-950 font-serif leading-tight">
              {primaryName}
            </h1>
            <div className="text-[9px] text-slate-600 font-medium">
              {shortLocLine}
              {showCodes && (
                <span className="font-mono ml-1.5 font-bold text-slate-800">
                  [{t('schoolHeaderCodeLabel')} {formatNumLoc(info.schoolCode).replace(/,/g, '')}]
                </span>
              )}
            </div>
          </div>
        </div>
        {title && (
          <div className="text-[11px] font-bold text-emerald-900 mt-1 uppercase tracking-wider bg-slate-50 py-0.5 rounded border border-slate-200">
            {title}
          </div>
        )}
        {subtitle && <div className="text-[10px] text-slate-500 mt-0.5">{subtitle}</div>}
      </div>
    );
  }

  if (variant === 'banner') {
    return (
      <div
        className={`bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 text-white p-4 sm:p-5 rounded-2xl shadow-md border border-emerald-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${className}`}
      >
        <div className="flex items-center gap-3.5">
          {showLogo && (
            <div className="bg-white p-1 rounded-full ring-2 ring-amber-400/50 shadow-sm flex-shrink-0">
              <OfficialLogo size={actualLogoSize} />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] bg-amber-400 text-slate-950 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
                {instType}
              </span>
              <span className="text-xs text-emerald-200 font-mono">
                {t('schoolHeaderCodeLabel')} {info.schoolCode} • EMIS: {info.emisCode}
              </span>
            </div>
            <h1 className="text-lg sm:text-2xl font-black text-white font-serif mt-1 tracking-tight">
              {primaryName}
            </h1>
            <p className="text-xs text-emerald-100 font-medium mt-0.5">
              {locationLine}
            </p>
          </div>
        </div>

        {title && (
          <div className="bg-white/10 backdrop-blur-xs px-3.5 py-2 rounded-xl border border-white/20 text-right self-stretch md:self-auto">
            <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">{title}</div>
            {subtitle && <div className="text-[11px] text-emerald-100 mt-0.5">{subtitle}</div>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`border-b-2 border-emerald-950/40 pb-3 mb-4 font-['Hind_Siliguri',sans-serif] ${className}`}
    >
      <div
        className={`flex ${
          align === 'center' ? 'flex-col sm:flex-row items-center justify-center text-center' : 'items-center text-left'
        } gap-3 sm:gap-4`}
      >
        {showLogo && (
          <div className="flex-shrink-0">
            <OfficialLogo size={actualLogoSize} />
          </div>
        )}

        <div className={align === 'center' ? 'text-center' : 'text-left'}>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-emerald-950 font-serif tracking-tight leading-tight">
            {primaryName}
          </h1>

          {language === 'en' && (
            <h2 className="text-xs sm:text-sm font-bold text-slate-700 tracking-wider font-sans uppercase mt-0.5 leading-snug">
              {secondaryName}
            </h2>
          )}

          {showLocation && (
            <p className="text-[11px] text-slate-600 mt-0.5">
              {locationLine}
              {showInstitutionType && (
                <span className="font-semibold text-emerald-900 ml-1.5">
                  • {t('schoolHeaderInstType')} {instType}
                </span>
              )}
            </p>
          )}

          {showCodes && (
            <div className="text-[11px] font-mono text-slate-700 mt-1 flex items-center justify-center gap-2 flex-wrap font-semibold">
              <span className="bg-emerald-50 text-emerald-950 px-2 py-0.5 rounded border border-emerald-200">
                {t('schoolHeaderSchoolCodeFull')} <b className="font-bold text-emerald-900">{info.schoolCode}</b>
              </span>
              <span className="bg-slate-100 text-slate-900 px-2 py-0.5 rounded border border-slate-300">
                {t('schoolHeaderEmisFull')} <b className="font-bold font-mono">{info.emisCode}</b>
              </span>
              <span className="bg-amber-50 text-amber-950 px-2 py-0.5 rounded border border-amber-200">
                {t('estd')}
              </span>
            </div>
          )}

          {showHeadteacher && (
            <p className="text-[11px] text-slate-600 mt-0.5 font-medium">
              {t('schoolHeaderHeadteacher')} <b>{headteacherName}</b>
            </p>
          )}
        </div>
      </div>

      {title && (
        <div className="mt-3 pt-2 border-t border-slate-200 text-center">
          <div className="inline-block text-xs sm:text-sm font-extrabold text-emerald-950 uppercase tracking-wider bg-slate-100 px-4 py-1 rounded-md border border-slate-300">
            {title}
          </div>
          {subtitle && (
            <div className="text-[11px] text-slate-600 font-semibold mt-1">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
