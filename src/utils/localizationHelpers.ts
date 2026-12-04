import { LanguageCode } from '../data/translations';
import { OfficialCertificateType } from '../types';
import { localizeDigits } from './dateUtils';

const BN_CHAR_REGEX = /[\u0980-\u09FF]/;

const EXACT_LOCATION_MAP_BN_TO_EN: Record<string, string> = {
  'কাউন্সিল বাজার': 'Council Bazar',
  'রাণীশংকৈল': 'Ranishankail',
  'রানীশংকৈল': 'Ranishankail',
  'ঠাকুরগাঁও': 'Thakurgaon',
  '১নং ধর্মগড়': 'No. 1 Dharmagarh',
  '১নং ধর্মগড়': 'No. 1 Dharmagarh',
  'ধর্মগড়': 'Dharmagarh',
  'ধর্মগড়': 'Dharmagarh',
  'কাদিহাট': 'Kadihat',
  'রংপুর': 'Rangpur',
  'নেকমরদ': 'Nekmarad',
  'লেহেম্বা': 'Lehemba',
  'কলেজ রোড': 'College Road',
  'বাংলাদেশ': 'Bangladesh',
  'হরিপুর': 'Haripur',
  'বালিয়াডাঙ্গী': 'Baliadangi',
  'পীরগঞ্জ': 'Pirganj',
  'দিনাজপুর': 'Dinajpur',
  'ঢাকা': 'Dhaka',
  'মিরপুর': 'Mirpur',
};

const EXACT_LOCATION_MAP_EN_TO_BN: Record<string, string> = {
  'council bazar': 'কাউন্সিল বাজার',
  'ranishankail': 'রাণীশংকৈল',
  'ranisankail': 'রাণীশংকৈল',
  'thakurgaon': 'ঠাকুরগাঁও',
  'no. 1 dharmagarh': '১নং ধর্মগড়',
  'dharmagarh': 'ধর্মগড়',
  'kadihat': 'কাদিহাট',
  'rangpur': 'রংপুর',
  'nekmarad': 'নেকমরদ',
  'lehemba': 'লেহেম্বা',
  'college road': 'কলেজ রোড',
  'bangladesh': 'বাংলাদেশ',
  'haripur': 'হরিপুর',
  'baliadangi': 'বালিয়াডাঙ্গী',
  'pirganj': 'পীরগঞ্জ',
  'dinajpur': 'দিনাজপুর',
  'dhaka': 'ঢাকা',
};

const BN_INDEPENDENT_VOWELS: Record<string, string> = {
  অ: 'O',
  আ: 'A',
  ই: 'I',
  ঈ: 'I',
  উ: 'U',
  ঊ: 'U',
  ঋ: 'Ri',
  এ: 'E',
  ঐ: 'Oi',
  ও: 'O',
  ঔ: 'Ou',
};

const BN_VOWEL_SIGNS: Record<string, string> = {
  'া': 'a',
  'ি': 'i',
  'ী': 'i',
  'ু': 'u',
  'ূ': 'u',
  'ৃ': 'ri',
  'ে': 'e',
  'ৈ': 'oi',
  'ো': 'o',
  'ৌ': 'ou',
};

const BN_CONSONANTS: Record<string, string> = {
  ক: 'k',
  খ: 'kh',
  গ: 'g',
  ঘ: 'gh',
  ঙ: 'ng',
  চ: 'ch',
  ছ: 'chh',
  জ: 'j',
  ঝ: 'jh',
  ঞ: 'n',
  ট: 't',
  ঠ: 'th',
  ড: 'd',
  ঢ: 'dh',
  ণ: 'n',
  ত: 't',
  থ: 'th',
  দ: 'd',
  ধ: 'dh',
  ন: 'n',
  প: 'p',
  ফ: 'f',
  ব: 'b',
  ভ: 'bh',
  ম: 'm',
  য: 'j',
  র: 'r',
  ল: 'l',
  শ: 'sh',
  ষ: 'sh',
  স: 's',
  হ: 'h',
  ড়: 'r',
  ঢ়: 'rh',
  ড়: 'r',
  য়: 'y',
  য়: 'y',
  ৎ: 't',
  'ং': 'ng',
  'ঃ': 'h',
  'ঁ': '',
};

const BN_PUNCT_MAP: Record<string, string> = {
  '।': '.',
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

/**
 * Fallback phonetic transliteration of Bangla script to Latin so that English-mode
 * official documents never emit raw Bengali Unicode characters.
 */
export function transliterateBanglaToLatin(input: string): string {
  if (!input || !BN_CHAR_REGEX.test(input)) return input;

  // Replace known multi-word/single-word Bangla phrases first
  let working = input;
  const sortedKeys = Object.keys(EXACT_LOCATION_MAP_BN_TO_EN).sort((a, b) => b.length - a.length);
  for (const bnKey of sortedKeys) {
    if (working.includes(bnKey)) {
      working = working.split(bnKey).join(EXACT_LOCATION_MAP_BN_TO_EN[bnKey]);
    }
  }

  // Replace common Bengali label prefixes if present
  working = working
    .replace(/গ্রাম\s*:\s*/g, 'Village: ')
    .replace(/ডাকঘর\s*:\s*/g, 'Post Office: ')
    .replace(/উপজেলা\s*:\s*/g, 'Upazila: ')
    .replace(/জেলা\s*:\s*/g, 'District: ')
    .replace(/পিতা\s*:\s*/g, 'Father: ')
    .replace(/মাতা\s*:\s*/g, 'Mother: ');

  if (!BN_CHAR_REGEX.test(working)) {
    return localizeDigits(working, 'en');
  }

  let out = '';
  const chars = Array.from(working);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (BN_PUNCT_MAP[ch] !== undefined) {
      out += BN_PUNCT_MAP[ch];
      continue;
    }
    if (BN_INDEPENDENT_VOWELS[ch]) {
      out += BN_INDEPENDENT_VOWELS[ch];
      continue;
    }
    if (BN_VOWEL_SIGNS[ch]) {
      out += BN_VOWEL_SIGNS[ch];
      continue;
    }
    if (ch === '্') {
      continue;
    }
    if (BN_CONSONANTS[ch] !== undefined) {
      const base = BN_CONSONANTS[ch];
      const next = chars[i + 1];
      const nextIsSign = next && (BN_VOWEL_SIGNS[next] !== undefined || next === '্' || next === 'ং' || next === 'ঃ');
      const isModifier = ch === 'ং' || ch === 'ঃ' || ch === 'ঁ' || ch === 'ৎ';
      out += base;
      if (!isModifier && !nextIsSign && next && BN_CONSONANTS[next] !== undefined) {
        out += 'a';
      }
      continue;
    }
    if (BN_CHAR_REGEX.test(ch)) {
      continue;
    }
    out += ch;
  }

  // Capitalize standalone words nicely when transliterated
  return out
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

/**
 * Localizes any place / village / post office / upazila / district name cleanly.
 */
export function localizeLocationTerm(value: string | undefined, language: LanguageCode): string {
  const raw = (value || '').trim();
  if (!raw) return '';

  const normalizedKey = raw.replace(/\s+/g, ' ').trim();
  if (language === 'en') {
    if (EXACT_LOCATION_MAP_BN_TO_EN[normalizedKey]) {
      return EXACT_LOCATION_MAP_BN_TO_EN[normalizedKey];
    }
    // Check substring phrase replacement first
    let replaced = normalizedKey;
    const keys = Object.keys(EXACT_LOCATION_MAP_BN_TO_EN).sort((a, b) => b.length - a.length);
    for (const k of keys) {
      if (replaced.includes(k)) {
        replaced = replaced.split(k).join(EXACT_LOCATION_MAP_BN_TO_EN[k]);
      }
    }
    replaced = replaced
      .replace(/Ranisankail/gi, 'Ranishankail')
      .replace(/গ্রাম\s*:\s*/g, '')
      .replace(/ডাকঘর\s*:\s*/g, '')
      .replace(/উপজেলা\s*:\s*/g, '')
      .replace(/জেলা\s*:\s*/g, '')
      .trim();
    if (BN_CHAR_REGEX.test(replaced)) {
      return transliterateBanglaToLatin(replaced);
    }
    return localizeDigits(replaced, 'en');
  }

  // Bangla target
  const lower = normalizedKey.toLowerCase();
  if (EXACT_LOCATION_MAP_EN_TO_BN[lower]) {
    return EXACT_LOCATION_MAP_EN_TO_BN[lower];
  }
  let replacedBn = normalizedKey;
  for (const [enKey, bnVal] of Object.entries(EXACT_LOCATION_MAP_EN_TO_BN)) {
    const regex = new RegExp(`\\b${enKey.replace('.', '\\.')}\\b`, 'gi');
    replacedBn = replacedBn.replace(regex, bnVal);
  }
  return localizeDigits(replacedBn, 'bn');
}

export function localizeAddressFull(address: string | undefined, language: LanguageCode): string {
  const raw = (address || '').trim();
  if (!raw) {
    return language === 'en'
      ? 'Council Bazar, Ranishankail, Thakurgaon, Bangladesh.'
      : 'কাউন্সিল বাজার, রাণীশংকৈল, ঠাকুরগাঁও, বাংলাদেশ।';
  }

  const parts = raw
    .split(',')
    .map((p) => localizeLocationTerm(p, language))
    .filter(Boolean);

  return parts.join(', ');
}

export function localizeConduct(conduct: string | undefined, language: LanguageCode): string {
  const c = (conduct || '').trim();
  if (language === 'en') {
    if (!c || c === 'অত্যন্ত উত্তম' || c.toLowerCase() === 'excellent') return 'Excellent';
    if (c === 'উত্তম' || c.toLowerCase() === 'very good') return 'Very Good';
    if (c === 'সন্তোষজনক' || c.toLowerCase() === 'satisfactory') return 'Satisfactory';
    return BN_CHAR_REGEX.test(c) ? transliterateBanglaToLatin(c) : c;
  }
  if (!c || c.toLowerCase() === 'excellent' || c === 'অত্যন্ত উত্তম') return 'অত্যন্ত উত্তম';
  if (c.toLowerCase() === 'very good' || c === 'উত্তম') return 'উত্তম';
  if (c.toLowerCase() === 'satisfactory' || c === 'সন্তোষজনক') return 'সন্তোষজনক';
  return c;
}

export function localizeCertificatePurpose(
  purpose: string | undefined,
  certType: OfficialCertificateType | string,
  language: LanguageCode
): string {
  const raw = (purpose || '').trim();
  if (language === 'en') {
    if (!raw || raw === 'প্রাতিষ্ঠানিক প্রত্যয়নপত্র') {
      return certType === 'class_five_six_transfer'
        ? 'Class 5 Completion & Higher Study Testimonial'
        : 'Official Institutional Studentship Certificate';
    }
    if (
      raw === 'উচ্চতর শ্রেণিতে ভর্তির প্রত্যয়ন ও প্রশংসাপত্র' ||
      raw === 'ষষ্ঠ শ্রেণিতে ভর্তির প্রত্যয়ন ও প্রশংসাপত্র'
    ) {
      return 'Class 5 Completion & Higher Study Testimonial';
    }
    if (BN_CHAR_REGEX.test(raw)) {
      return transliterateBanglaToLatin(raw);
    }
    return localizeDigits(raw, 'en');
  }
  if (!raw) {
    return certType === 'class_five_six_transfer'
      ? 'উচ্চতর শ্রেণিতে ভর্তির প্রত্যয়ন ও প্রশংসাপত্র'
      : 'প্রাতিষ্ঠানিক প্রত্যয়নপত্র';
  }
  if (
    raw === 'Class 5 Completion & Higher Study Testimonial' ||
    raw === 'Class 5 Completion & Class 6 Admission Testimonial'
  ) {
    return 'উচ্চতর শ্রেণিতে ভর্তির প্রত্যয়ন ও প্রশংসাপত্র';
  }
  if (raw === 'Official Institutional Studentship Certificate') {
    return 'প্রাতিষ্ঠানিক প্রত্যয়নপত্র';
  }
  return raw;
}

export function localizeExamNameText(examName: string | undefined, language: LanguageCode): string {
  const raw = (examName || '').trim();
  if (!raw) return '';
  if (language === 'en') {
    if (raw === 'বার্ষিক মূল্যায়ন' || raw === 'বার্ষিক পরীক্ষা') return 'Annual Assessment';
    if (raw.includes('প্রথম সাময়িক')) return '1st Terminal Examination';
    if (raw.includes('দ্বিতীয় সাময়িক')) return '2nd Terminal Examination';
    if (BN_CHAR_REGEX.test(raw)) return transliterateBanglaToLatin(raw);
    return localizeDigits(raw, 'en');
  }
  if (raw === 'Annual Assessment') return 'বার্ষিক মূল্যায়ন';
  return localizeDigits(raw, 'bn');
}

export function localizeExamResultText(examResult: string | undefined, language: LanguageCode): string {
  const raw = (examResult || '').trim();
  if (!raw) return '';
  if (language === 'en') {
    const converted = localizeDigits(
      raw
        .replace(/জিপিএ[-\s:]*/gi, 'GPA-')
        .replace(/উত্তীর্ণ/g, 'Passed')
        .replace(/গ্রেড/g, 'Grade'),
      'en'
    );
    return BN_CHAR_REGEX.test(converted) ? transliterateBanglaToLatin(converted) : converted;
  }
  return localizeDigits(
    raw
      .replace(/GPA[-\s:]*/gi, 'জিপিএ-')
      .replace(/\bPassed\b/gi, 'উত্তীর্ণ')
      .replace(/\bGrade\b/gi, 'গ্রেড'),
    'bn'
  );
}

export function containsBanglaScript(value: string | undefined): boolean {
  return Boolean(value && BN_CHAR_REGEX.test(value));
}
