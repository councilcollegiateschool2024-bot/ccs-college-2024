import React from 'react';
import { BangladeshAddress } from '../../types';
import {
  BANGLADESH_DIVISIONS,
  getDistrictsByDivision,
  getUpazilasByDistrict,
} from '../../data/bangladeshGeo';

export const EMPTY_BANGLADESH_ADDRESS: BangladeshAddress = {
  division: '',
  district: '',
  upazila: '',
  postOffice: '',
  village: '',
};

export const formatBangladeshAddress = (
  addr?: BangladeshAddress | null,
  fallbackText?: string
): string => {
  if (!addr) return fallbackText || '';
  const parts = [
    addr.village?.trim(),
    addr.postOffice?.trim() ? `ডাকঘর: ${addr.postOffice.trim()}` : '',
    addr.upazila?.trim(),
    addr.district?.trim(),
    addr.division?.trim(),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : fallbackText || '';
};

interface SingleAddressGroupProps {
  title: string;
  address: BangladeshAddress;
  onChange: (next: BangladeshAddress) => void;
  pickLang: (bn: string, en: string) => string;
  language: 'bn' | 'en';
  required?: boolean;
  disabled?: boolean;
}

const SingleAddressGroup: React.FC<SingleAddressGroupProps> = ({
  title,
  address,
  onChange,
  pickLang,
  language,
  required = false,
  disabled = false,
}) => {
  const districts = getDistrictsByDivision(address.division);
  const upazilas = getUpazilasByDistrict(address.division, address.district);

  const handleDivisionChange = (val: string) => {
    onChange({
      ...address,
      division: val,
      district: '',
      upazila: '',
    });
  };

  const handleDistrictChange = (val: string) => {
    onChange({
      ...address,
      district: val,
      upazila: '',
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <h4 className="text-sm font-bold text-slate-800">{title}</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {pickLang('বিভাগ', 'Division')} {required && <span className="text-rose-500">*</span>}
          </label>
          <select
            value={address.division}
            onChange={(e) => handleDivisionChange(e.target.value)}
            required={required}
            disabled={disabled}
            className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none disabled:opacity-60"
          >
            <option value="">{pickLang('-- বিভাগ নির্বাচন করুন --', '-- Select Division --')}</option>
            {BANGLADESH_DIVISIONS.map((div) => (
              <option key={div.id} value={div.nameEn}>
                {language === 'bn' ? `${div.nameBn} (${div.nameEn})` : div.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {pickLang('জেলা', 'District')} {required && <span className="text-rose-500">*</span>}
          </label>
          <select
            value={address.district}
            onChange={(e) => handleDistrictChange(e.target.value)}
            required={required}
            disabled={disabled || !address.division}
            className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none disabled:opacity-60"
          >
            <option value="">
              {address.division
                ? pickLang('-- জেলা নির্বাচন করুন --', '-- Select District --')
                : pickLang('-- আগে বিভাগ নির্বাচন করুন --', '-- Select Division First --')}
            </option>
            {districts.map((dist) => (
              <option key={dist.id} value={dist.nameEn}>
                {language === 'bn' ? `${dist.nameBn} (${dist.nameEn})` : dist.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {pickLang('উপজেলা / থানা', 'Upazila / Thana')} {required && <span className="text-rose-500">*</span>}
          </label>
          <select
            value={address.upazila}
            onChange={(e) => onChange({ ...address, upazila: e.target.value })}
            required={required}
            disabled={disabled || !address.district}
            className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none disabled:opacity-60"
          >
            <option value="">
              {address.district
                ? pickLang('-- উপজেলা/থানা নির্বাচন করুন --', '-- Select Upazila / Thana --')
                : pickLang('-- আগে জেলা নির্বাচন করুন --', '-- Select District First --')}
            </option>
            {upazilas.map((upz) => (
              <option key={upz.id} value={upz.nameEn}>
                {language === 'bn' ? `${upz.nameBn} (${upz.nameEn})` : upz.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {pickLang('ডাকঘর', 'Post Office')} {required && <span className="text-rose-500">*</span>}
          </label>
          <input
            type="text"
            value={address.postOffice}
            onChange={(e) => onChange({ ...address, postOffice: e.target.value })}
            placeholder={pickLang('ডাকঘরের নাম লিখুন', 'Enter Post Office')}
            required={required}
            disabled={disabled}
            className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none disabled:opacity-60"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {pickLang('গ্রাম / পাড়া / মহল্লা / রোড', 'Village / Area / Road')}{' '}
            {required && <span className="text-rose-500">*</span>}
          </label>
          <input
            type="text"
            value={address.village}
            onChange={(e) => onChange({ ...address, village: e.target.value })}
            placeholder={pickLang('গ্রাম বা এলাকার নাম লিখুন', 'Enter Village / Area / Road')}
            required={required}
            disabled={disabled}
            className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none disabled:opacity-60"
          />
        </div>
      </div>
    </div>
  );
};

interface BangladeshAddressFieldsProps {
  presentAddress: BangladeshAddress;
  permanentAddress: BangladeshAddress;
  sameAsPresent: boolean;
  onChangePresent: (next: BangladeshAddress) => void;
  onChangePermanent: (next: BangladeshAddress) => void;
  onChangeSameAsPresent: (same: boolean) => void;
  pickLang: (bn: string, en: string) => string;
  language: 'bn' | 'en';
  required?: boolean;
}

export const BangladeshAddressFields: React.FC<BangladeshAddressFieldsProps> = ({
  presentAddress,
  permanentAddress,
  sameAsPresent,
  onChangePresent,
  onChangePermanent,
  onChangeSameAsPresent,
  pickLang,
  language,
  required = false,
}) => {
  const handlePresentChange = (next: BangladeshAddress) => {
    onChangePresent(next);
    if (sameAsPresent) {
      onChangePermanent(next);
    }
  };

  const handleToggleSame = (checked: boolean) => {
    onChangeSameAsPresent(checked);
    if (checked) {
      onChangePermanent({ ...presentAddress });
    } else {
      onChangePermanent({ ...EMPTY_BANGLADESH_ADDRESS });
    }
  };

  return (
    <div className="space-y-4">
      <SingleAddressGroup
        title={pickLang('বর্তমান ঠিকানা (Present Address)', 'Present Address')}
        address={presentAddress}
        onChange={handlePresentChange}
        pickLang={pickLang}
        language={language}
        required={required}
      />

      <div className="flex items-center gap-2.5 px-1">
        <input
          id="same-as-present-address"
          type="checkbox"
          checked={sameAsPresent}
          onChange={(e) => handleToggleSame(e.target.checked)}
          className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
        />
        <label
          htmlFor="same-as-present-address"
          className="text-sm font-semibold text-slate-700 cursor-pointer select-none"
        >
          {pickLang('স্থায়ী ঠিকানা বর্তমান ঠিকানার অনুরূপ (Same as Present Address)', 'Permanent Address is Same as Present Address')}
        </label>
      </div>

      {!sameAsPresent && (
        <SingleAddressGroup
          title={pickLang('স্থায়ী ঠিকানা (Permanent Address)', 'Permanent Address')}
          address={permanentAddress}
          onChange={onChangePermanent}
          pickLang={pickLang}
          language={language}
          required={required}
        />
      )}
    </div>
  );
};
