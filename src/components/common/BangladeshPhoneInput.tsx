import React, { useEffect, useState } from 'react';

export interface CountryCodeOption {
  code: string;
  iso: string;
  label: string;
  maxLength: number;
}

export const COUNTRY_CODES: CountryCodeOption[] = [
  { code: '+880', iso: 'BD', label: 'BD (+880)', maxLength: 10 },
  { code: '+91', iso: 'IN', label: 'IN (+91)', maxLength: 10 },
  { code: '+1', iso: 'US', label: 'US/CA (+1)', maxLength: 10 },
  { code: '+44', iso: 'UK', label: 'UK (+44)', maxLength: 11 },
  { code: '+966', iso: 'SA', label: 'SA (+966)', maxLength: 10 },
  { code: '+971', iso: 'AE', label: 'AE (+971)', maxLength: 10 },
  { code: '+60', iso: 'MY', label: 'MY (+60)', maxLength: 11 },
  { code: '+65', iso: 'SG', label: 'SG (+65)', maxLength: 9 },
  { code: '+974', iso: 'QA', label: 'QA (+974)', maxLength: 9 },
  { code: '+965', iso: 'KW', label: 'KW (+965)', maxLength: 9 },
  { code: '+968', iso: 'OM', label: 'OM (+968)', maxLength: 9 },
  { code: '+973', iso: 'BH', label: 'BH (+973)', maxLength: 9 },
  { code: '+61', iso: 'AU', label: 'AU (+61)', maxLength: 10 },
  { code: '+49', iso: 'DE', label: 'DE (+49)', maxLength: 12 },
];

const SORTED_COUNTRY_CODES_BY_LENGTH = [...COUNTRY_CODES].sort(
  (a, b) => b.code.length - a.code.length
);

const BANGLA_DIGITS_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export const convertBanglaDigitsToAscii = (raw: string): string =>
  (raw || '').replace(/[০-৯]/g, (ch) => BANGLA_DIGITS_MAP[ch] ?? ch);

const getMaxLengthForCode = (dialCode: string): number =>
  COUNTRY_CODES.find((c) => c.code === dialCode)?.maxLength ?? 12;

export interface ParsedPhoneResult {
  dialCode: string;
  subscriberDigits: string;
  normalizedValue: string;
}

/**
 * Parses typed or pasted phone numbers:
 * - Converts Bangla digits (০-৯) to ASCII digits
 * - Detects explicit international prefixes (+880, 00880, +91, 0091, etc.) and auto-selects the country code
 * - Strips the matched country code and any leading zeros (e.g. +8801712345678 / 8801712345678 / 01712345678 -> 1712345678)
 * - Emits local 01XXXXXXXXX when +880 is selected (preserving downstream BD auth/SMS compatibility),
 *   or +<code><digits> for other international codes.
 */
export const parsePhoneInput = (
  rawValue: string,
  currentDialCode: string = '+880'
): ParsedPhoneResult => {
  const ascii = convertBanglaDigitsToAscii(rawValue || '').trim();
  if (!ascii) {
    return { dialCode: currentDialCode, subscriberDigits: '', normalizedValue: '' };
  }

  let matchedDialCode = currentDialCode;
  let workingDigits = '';

  const compactPrefix = ascii.replace(/[\s\-().]/g, '');

  if (compactPrefix.startsWith('+') || compactPrefix.startsWith('00')) {
    const plusNormalized = compactPrefix.startsWith('00')
      ? `+${compactPrefix.slice(2)}`
      : compactPrefix;

    const matchedOption = SORTED_COUNTRY_CODES_BY_LENGTH.find((opt) =>
      plusNormalized.startsWith(opt.code)
    );

    if (matchedOption) {
      matchedDialCode = matchedOption.code;
      workingDigits = plusNormalized.slice(matchedOption.code.length).replace(/\D/g, '');
    } else {
      workingDigits = plusNormalized.replace(/\D/g, '');
    }
  } else {
    workingDigits = ascii.replace(/\D/g, '');
    const currentDialDigits = matchedDialCode.replace(/\D/g, '');

    if (matchedDialCode === '+880') {
      if (workingDigits.startsWith('880')) {
        workingDigits = workingDigits.slice(3);
      }
    } else if (
      currentDialDigits &&
      workingDigits.startsWith(currentDialDigits) &&
      workingDigits.length > getMaxLengthForCode(matchedDialCode)
    ) {
      workingDigits = workingDigits.slice(currentDialDigits.length);
    }
  }

  // Strip any leading zeros after the country code (e.g., 017... -> 17...)
  workingDigits = workingDigits.replace(/^0+/, '');

  const maxLen = getMaxLengthForCode(matchedDialCode);
  const subscriberDigits = workingDigits.slice(0, maxLen);

  const normalizedValue = !subscriberDigits
    ? ''
    : matchedDialCode === '+880'
    ? `0${subscriberDigits}`
    : `${matchedDialCode}${subscriberDigits}`;

  return {
    dialCode: matchedDialCode,
    subscriberDigits,
    normalizedValue,
  };
};

export const parseStoredPhone = (
  storedValue: string,
  fallbackDialCode: string = '+880'
): { dialCode: string; subscriberDigits: string } => {
  const trimmed = convertBanglaDigitsToAscii(storedValue || '').trim();
  if (!trimmed) {
    return { dialCode: fallbackDialCode, subscriberDigits: '' };
  }

  const compact = trimmed.replace(/[\s\-().]/g, '');
  if (compact.startsWith('+')) {
    const matched = SORTED_COUNTRY_CODES_BY_LENGTH.find((opt) => compact.startsWith(opt.code));
    if (matched) {
      const parsed = parsePhoneInput(compact, matched.code);
      return { dialCode: parsed.dialCode, subscriberDigits: parsed.subscriberDigits };
    }
  }

  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.startsWith('880') || digitsOnly.startsWith('01')) {
    const parsed = parsePhoneInput(digitsOnly, '+880');
    return { dialCode: '+880', subscriberDigits: parsed.subscriberDigits };
  }

  const parsed = parsePhoneInput(trimmed, fallbackDialCode);
  return { dialCode: parsed.dialCode, subscriberDigits: parsed.subscriberDigits };
};

export const formatDigitsAfterCountryCode = (rawValue: string): string => {
  return parsePhoneInput(rawValue, '+880').subscriberDigits;
};

export const toLocalBangladeshPhone = (rawDigitsAfter880: string): string => {
  const clean = formatDigitsAfterCountryCode(rawDigitsAfter880);
  if (!clean) return '';
  return `0${clean}`;
};

interface BangladeshPhoneInputProps {
  value: string;
  onChange: (normalizedLocalNumber: string) => void;
  id?: string;
  name?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  autoComplete?: string;
  className?: string;
}

export const BangladeshPhoneInput: React.FC<BangladeshPhoneInputProps> = ({
  value,
  onChange,
  id,
  name,
  placeholder,
  required = false,
  disabled = false,
  autoComplete = 'tel-national',
  className = '',
}) => {
  const [countryCode, setCountryCode] = useState<string>(() => {
    const parsed = parseStoredPhone(value, '+880');
    return parsed.dialCode;
  });

  useEffect(() => {
    const trimmed = convertBanglaDigitsToAscii(value || '').trim();
    if (!trimmed) return;
    const compact = trimmed.replace(/[\s\-().]/g, '');
    if (compact.startsWith('+')) {
      const matched = SORTED_COUNTRY_CODES_BY_LENGTH.find((opt) => compact.startsWith(opt.code));
      if (matched && matched.code !== countryCode) {
        setCountryCode(matched.code);
      }
    } else {
      const digitsOnly = trimmed.replace(/\D/g, '');
      if ((digitsOnly.startsWith('880') || digitsOnly.startsWith('01')) && countryCode !== '+880') {
        setCountryCode('+880');
      }
    }
  }, [value, countryCode]);

  const { subscriberDigits } = parseStoredPhone(value, countryCode);
  const maxLength = getMaxLengthForCode(countryCode);
  const effectivePlaceholder = placeholder || (countryCode === '+880' ? '1XXXXXXXXX' : 'Phone number');

  const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextCode = e.target.value;
    setCountryCode(nextCode);
    const nextMax = getMaxLengthForCode(nextCode);
    const trimmedDigits = subscriberDigits.slice(0, nextMax);
    if (!trimmedDigits) {
      onChange('');
    } else if (nextCode === '+880') {
      onChange(`0${trimmedDigits}`);
    } else {
      onChange(`${nextCode}${trimmedDigits}`);
    }
  };

  const applyRawInput = (raw: string) => {
    const parsed = parsePhoneInput(raw, countryCode);
    if (parsed.dialCode !== countryCode) {
      setCountryCode(parsed.dialCode);
    }
    onChange(parsed.normalizedValue);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    applyRawInput(e.target.value);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData?.getData('text');
    if (!pasted) return;
    e.preventDefault();
    applyRawInput(pasted);
  };

  return (
    <div
      className={`flex items-stretch rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15 transition-all ${
        disabled ? 'opacity-60 bg-slate-50 cursor-not-allowed' : ''
      } ${className}`}
    >
      <select
        aria-label="Country code"
        data-testid={id ? `${id}-country-code` : 'phone-country-code-select'}
        value={countryCode}
        onChange={handleCountryChange}
        disabled={disabled}
        className="px-2.5 bg-slate-100 hover:bg-slate-200/70 text-slate-800 text-xs sm:text-sm font-semibold border-r border-slate-300 outline-none cursor-pointer shrink-0 tabular-nums transition-colors"
      >
        {COUNTRY_CODES.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {opt.label}
          </option>
        ))}
      </select>
      <input
        id={id}
        name={name}
        type="tel"
        inputMode="numeric"
        autoComplete={autoComplete}
        value={subscriberDigits}
        onChange={handleChange}
        onPaste={handlePaste}
        placeholder={effectivePlaceholder}
        required={required}
        disabled={disabled}
        maxLength={maxLength}
        className="w-full min-h-[44px] px-3 py-2.5 text-sm font-medium text-slate-900 bg-transparent outline-none tabular-nums placeholder:text-slate-400"
      />
    </div>
  );
};
