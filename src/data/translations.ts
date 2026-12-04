import { translationsCoreBn, translationsCoreEn } from './translationsCore';
import { translationsScreensBn, translationsScreensEn } from './translationsScreens';
import { Language, UserRole } from '../types';

export const translations = {
  bn: {
    ...translationsCoreBn,
    ...translationsScreensBn,
  },
  en: {
    ...translationsCoreEn,
    ...translationsScreensEn,
  },
} as const;

export type TranslationKey = keyof typeof translations.bn;
export type LanguageCode = Language;

export const translateKey = (
  language: Language,
  key: TranslationKey,
  params?: Record<string, string | number>
): string => {
  const dict = translations[language] || translations.bn;
  let value: string = dict[key] || translations.bn[key] || String(key);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      value = value.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    });
  }
  return value;
};

const CLASS_NAMES_BN: Record<string, string> = {
  play: 'প্লে',
  nursery: 'নার্সারি',
  kg: 'কেজি',
  class_1: 'প্রথম শ্রেণি',
  class_2: 'দ্বিতীয় শ্রেণি',
  class_3: 'তৃতীয় শ্রেণি',
  class_4: 'চতুর্থ শ্রেণি',
  class_5: 'পঞ্চম শ্রেণি',
};

const CLASS_NAMES_EN: Record<string, string> = {
  play: 'Play',
  nursery: 'Nursery',
  kg: 'KG',
  class_1: 'Class One',
  class_2: 'Class Two',
  class_3: 'Class Three',
  class_4: 'Class Four',
  class_5: 'Class Five',
};

export const getClassNameLocalized = (
  clsOrId?: string | { id: string; nameBangla?: string; nameEnglish?: string } | null,
  language: Language = 'bn',
  classesList?: Array<{ id: string; nameBangla: string; nameEnglish: string }>
): string => {
  if (!clsOrId) return '';
  if (typeof clsOrId === 'string') {
    const id = clsOrId.trim();
    if (language === 'bn' && CLASS_NAMES_BN[id]) return CLASS_NAMES_BN[id];
    if (language === 'en' && CLASS_NAMES_EN[id]) return CLASS_NAMES_EN[id];
    const match = classesList?.find((c) => c.id === id);
    if (match) {
      return language === 'bn'
        ? match.nameBangla.replace(/\s*\([^)]*\)/g, '').trim()
        : match.nameEnglish;
    }
    return id.replace('class_', language === 'bn' ? 'শ্রেণি ' : 'Class ');
  }
  if (language === 'bn') {
    return (
      CLASS_NAMES_BN[clsOrId.id] ||
      (clsOrId.nameBangla || clsOrId.nameEnglish || clsOrId.id)
        .replace(/\s*\([^)]*\)/g, '')
        .trim()
    );
  }
  return CLASS_NAMES_EN[clsOrId.id] || clsOrId.nameEnglish || clsOrId.nameBangla || clsOrId.id;
};

export const getSectionNameLocalized = (section?: string | null, language: Language = 'bn'): string => {
  if (!section) return '';
  const clean = section.trim();
  const mapBn: Record<string, string> = {
    A: 'শাখা ক (পদ্মা)',
    B: 'শাখা খ (মেঘনা)',
    C: 'শাখা গ (যমুনা)',
    'Section A (পদ্মা)': 'শাখা ক (পদ্মা)',
    'Section B (মেঘনা)': 'শাখা খ (মেঘনা)',
    'Section C (যমুনা)': 'শাখা গ (যমুনা)',
  };
  const mapEn: Record<string, string> = {
    A: 'Section A (Padma)',
    B: 'Section B (Meghna)',
    C: 'Section C (Jamuna)',
    'Section A (পদ্মা)': 'Section A (Padma)',
    'Section B (মেঘনা)': 'Section B (Meghna)',
    'Section C (যমুনা)': 'Section C (Jamuna)',
  };
  return language === 'bn' ? mapBn[clean] || clean : mapEn[clean] || clean;
};

export const getDesignationLocalized = (
  designation?: string | null,
  language: Language = 'bn'
): string => {
  if (!designation) return '';
  const d = designation.trim();
  const lower = d.toLowerCase();
  if (lower.includes('assistant headteacher') || d.includes('সহকারী প্রধান শিক্ষক')) {
    return language === 'bn' ? 'সহকারী প্রধান শিক্ষক' : 'Assistant Headteacher';
  }
  if (lower.includes('headteacher') || lower.includes('headmaster') || d.includes('প্রধান শিক্ষক')) {
    return language === 'bn' ? 'প্রধান শিক্ষক' : 'Headteacher';
  }
  if (lower.includes('assistant teacher') || d.includes('সহকারী শিক্ষক')) {
    return language === 'bn' ? 'সহকারী শিক্ষক' : 'Assistant Teacher';
  }
  if (lower.includes('office assistant') || d.includes('অফিস সহকারী')) {
    return language === 'bn' ? 'অফিস সহকারী' : 'Office Assistant';
  }
  if (lower.includes('staff') || d.includes('কর্মচারী')) {
    return language === 'bn' ? 'কর্মচারী' : 'Staff';
  }
  return d;
};

export const getRoleLabelLocalized = (role: UserRole, language: Language = 'bn'): string => {
  switch (role) {
    case 'admin':
      return translateKey(language, 'superAdminRole');
    case 'headteacher':
      return translateKey(language, 'adminRole');
    case 'assistant_headteacher':
      return translateKey(language, 'asstAdminRole');
    case 'teacher':
      return translateKey(language, 'teacherRole');
    case 'staff':
      return translateKey(language, 'staffRole');
    case 'student':
      return translateKey(language, 'studentRole');
    case 'guardian':
      return translateKey(language, 'guardianRole');
    default:
      return translateKey(language, 'generalUser');
  }
};

/**
 * Fallback normalizer so server or legacy status messages never show raw Bangla in English mode
 * or raw English in Bangla mode.
 */
const SERVER_MESSAGE_PAIRS: Array<[string, string]> = [
  ['অ্যাকাউন্ট পাওয়া যায়নি।', 'Account not found.'],
  ['রসিদ পাওয়া যায়নি!', 'Receipt not found!'],
  ['রসিদ পাওয়া যায়নি!', 'Receipt not found!'],
  ['কোনো রসিদ নির্বাচিত হয়নি!', 'No receipts selected!'],
  ['কোনো রসিদ নির্বাচিত হয়নি!', 'No receipts selected!'],
  ['শিক্ষার্থী পাওয়া যায়নি', 'Student not found'],
  ['সনদ পাওয়া যায়নি।', 'Certificate not found.'],
  ['নথিটি পাওয়া যায়নি।', 'Document not found.'],
  ['নথিপত্রটি সফলভাবে অনুমোদিত হয়েছে।', 'Document approved successfully.'],
  ['নথিপত্রটি বাতিল করা হয়েছে।', 'Document rejected.'],
  ['সংশোধনের নির্দেশ পাঠানো হয়েছে।', 'Correction instructions sent.'],
  ['নথিটি স্থায়ীভাবে মুছে ফেলা হয়েছে।', 'Document deleted permanently.'],
  ['বিষয়টি অপসারণ করা হয়েছে।', 'Subject removed successfully.'],
  ['পূর্ণমান শূন্য বা খালি হতে পারবে না!', 'Full marks cannot be zero or empty!'],
  ['পাস নম্বর অবশ্যই ০ থেকে পূর্ণমানের মধ্যে হতে হবে!', 'Pass marks must be between 0 and full marks!'],
  ['বিষয়ের পূর্ণমান ও পাস নম্বর সফলভাবে সংরক্ষিত হয়েছে।', 'Subject full marks and pass marks saved successfully.'],
  ['শ্রেণির বিষয়সমূহ সফলভাবে সংরক্ষিত ও আপডেট হয়েছে।', 'Class subjects saved and updated successfully.'],
  ['শ্রেণির বিষয়সমূহ সফলভাবে সংরক্ষিত হয়েছে (অফলাইন মোড)।', 'Class subjects saved locally (offline mode).'],
  ['নম্বর সফলভাবে সংরক্ষিত ও আপডেট হয়েছে', 'Marks saved and updated successfully.'],
  ['বিদ্যালয়ের বাংলা নাম খালি রাখা যাবে না।', 'School Bangla name cannot be empty.'],
  ['স্কুল কোড খালি রাখা যাবে না।', 'School code cannot be empty.'],
  ['ইএমআইএস (EMIS) কোড খালি রাখা যাবে না।', 'EMIS code cannot be empty.'],
  ['প্রত্যয়নপত্রের খসড়া সফলভাবে সংরক্ষিত হয়েছে।', 'Certificate draft saved successfully.'],
  ['প্রধান শিক্ষক কর্তৃক প্রত্যয়নপত্র সফলভাবে অনুমোদিত হয়েছে।', 'Certificate approved by Headteacher successfully.'],
  ['প্রত্যয়নপত্র সফলভাবে মুছে ফেলা হয়েছে।', 'Certificate deleted successfully.'],
  ['পঞ্চম শ্রেণিতে কোনো শিক্ষার্থী নিবন্ধিত পাওয়া যায়নি।', 'No enrolled students found in Class Five.'],
  ['ফি মওকুফ সফলভাবে অনুমোদিত হয়েছে।', 'Fee waiver approved successfully.'],
  ['এই শ্রেণির কোনো বিষয় কনফিগার করা নেই।', 'No subjects configured for this class.'],
  ['এই শ্রেণির কোনো ফলাফল পাওয়া যায়নি।', 'No results found for this class.'],
  ['ভুল মোবাইল নম্বর অথবা পাসওয়ার্ড প্রদান করা হয়েছে।', 'Invalid mobile number or password.'],
  ['সফলভাবে লগইন সম্পন্ন হয়েছে!', 'Logged in successfully!'],
  ['পাসওয়ার্ড সফলভাবে রিসেট হয়েছে!', 'Password reset successfully!'],
  ['শিক্ষার্থী ভর্তি সফলভাবে সম্পন্ন হয়েছে!', 'Student successfully admitted'],
  ['শিক্ষার্থী পাওয়া যায়নি', 'Student not found'],
  [
    'এই মোবাইল নম্বরে ইতিমধ্যেই একটি অ্যাকাউন্ট রয়েছে। (Already have an account with this mobile number.)',
    'Already have an account with this mobile number.',
  ],
];

export const localizeServerMessage = (
  message: string,
  language: Language = 'bn'
): string => {
  if (!message) return '';
  const trimmed = message.trim();
  if (trimmed === 'Already have an account with this mobile number.') {
    return language === 'en'
      ? 'Already have an account with this mobile number.'
      : 'এই মোবাইল নম্বরে ইতিমধ্যেই একটি অ্যাকাউন্ট রয়েছে। (Already have an account with this mobile number.)';
  }
  for (const [bn, en] of SERVER_MESSAGE_PAIRS) {
    if (trimmed === bn) return language === 'bn' ? bn : en;
    if (trimmed === en) return language === 'bn' ? bn : en;
  }
  if (language === 'en' && /সার্ভার সংযোগে ত্রুটি:/.test(trimmed)) {
    return trimmed.replace('সার্ভার সংযোগে ত্রুটি:', 'Server connection error:');
  }
  if (language === 'bn' && /Server connection error:/.test(trimmed)) {
    return trimmed.replace('Server connection error:', 'সার্ভার সংযোগে ত্রুটি:');
  }
  return trimmed;
};
