import { OfficialCertificateType, Student } from '../types';
import { LanguageCode, getSectionNameLocalized } from '../data/translations';
import { localizeDigits } from './dateUtils';

export type NormalizedCertificateGender = 'male' | 'female' | 'other';

export interface CertificatePronouns {
  gender: NormalizedCertificateGender;
  subjCap: 'He' | 'She' | 'They';
  subj: 'he' | 'she' | 'they';
  objCap: 'Him' | 'Her' | 'Them';
  obj: 'him' | 'her' | 'them';
  possCap: 'His' | 'Her' | 'Their';
  poss: 'his' | 'her' | 'their';
  relation: 'son' | 'daughter' | 'child';
  isVerb: 'is' | 'are';
  wasVerb: 'was' | 'were';
  hasVerb: 'has' | 'have';
}

export function resolveCertificateGender(
  rawGender?: string | null,
  student?: Pick<Student, 'gender'> | null
): NormalizedCertificateGender {
  const candidate = String(rawGender || student?.gender || '')
    .trim()
    .toLowerCase();

  if (
    candidate === 'female' ||
    candidate === 'f' ||
    candidate === 'girl' ||
    candidate === 'মেয়ে' ||
    candidate === 'মেয়ে' ||
    candidate === 'মহিলা' ||
    candidate === 'ছাত্রী'
  ) {
    return 'female';
  }

  if (candidate === 'other' || candidate === 'অন্যান্য') {
    return 'other';
  }

  return 'male';
}

export function getCertificatePronouns(
  gender: NormalizedCertificateGender
): CertificatePronouns {
  if (gender === 'female') {
    return {
      gender: 'female',
      subjCap: 'She',
      subj: 'she',
      objCap: 'Her',
      obj: 'her',
      possCap: 'Her',
      poss: 'her',
      relation: 'daughter',
      isVerb: 'is',
      wasVerb: 'was',
      hasVerb: 'has',
    };
  }

  if (gender === 'other') {
    return {
      gender: 'other',
      subjCap: 'They',
      subj: 'they',
      objCap: 'Them',
      obj: 'them',
      possCap: 'Their',
      poss: 'their',
      relation: 'child',
      isVerb: 'are',
      wasVerb: 'were',
      hasVerb: 'have',
    };
  }

  return {
    gender: 'male',
    subjCap: 'He',
    subj: 'he',
    objCap: 'Him',
    obj: 'him',
    possCap: 'His',
    poss: 'his',
    relation: 'son',
    isVerb: 'is',
    wasVerb: 'was',
    hasVerb: 'has',
  };
}

export interface CertificateBodyData {
  name: string;
  father: string;
  mother: string;
  village: string;
  postOffice: string;
  upazila: string;
  district: string;
  className: string;
  schoolName?: string;
  examName?: string;
  examResult?: string;
  hasConfirmedExamResult?: boolean;
  type: OfficialCertificateType;
  dob?: string;
  birthRegNo?: string;
  rollNo?: number;
  section?: string;
  session?: string;
  gender?: string | null;
  language?: LanguageCode;
}

export function normalizeCertificateFirstPerson(text: string): string {
  if (!text) return text;
  return text
    .replace(/\bWe are\b/g, 'I am')
    .replace(/\bwe are\b/g, 'I am')
    .replace(/\bWe were\b/g, 'I was')
    .replace(/\bwe were\b/g, 'I was')
    .replace(/\bWe have\b/g, 'I have')
    .replace(/\bwe have\b/g, 'I have')
    .replace(/\bWe wish\b/g, 'I wish')
    .replace(/\bwe wish\b/g, 'I wish')
    .replace(/\bWe certify\b/g, 'I certify')
    .replace(/\bwe certify\b/g, 'I certify')
    .replace(/\bWe hereby\b/g, 'I hereby')
    .replace(/\bwe hereby\b/g, 'I hereby');
}

export function buildEnglishCertificateParagraphs(data: CertificateBodyData): string[] {
  const {
    name,
    father,
    mother,
    village,
    postOffice,
    upazila,
    district,
    className,
    schoolName,
    examName,
    examResult,
    hasConfirmedExamResult,
    type,
    rollNo,
    section,
    session = `${new Date().getFullYear()}`,
    gender,
  } = data;

  const instName = schoolName || 'Council Collegiate School and College';
  const localizedSection = section ? getSectionNameLocalized(section, 'en') : 'A';
  const normalizedGender = resolveCertificateGender(gender);
  const p = getCertificatePronouns(normalizedGender);
  const resVerb = p.subj === 'they' ? 'reside' : 'resides';

  const identitySentence = `I certify that ${name} is the ${p.relation} of ${father} and ${mother}.`;
  const addressSentence = `${p.subjCap} ${resVerb} at Village ${village}, Post Office ${postOffice}, Upazila ${upazila}, and District ${district}.`;

  if (type === 'study_certificate' || (!hasConfirmedExamResult && type === 'general_testimonial')) {
    return [
      `${identitySentence} ${addressSentence}`,
      `${p.subjCap} ${p.isVerb} a regular student of ${className} at ${instName}. ${p.subjCap} ${p.isVerb} sincere, obedient, and attentive to ${p.poss} studies. ${p.possCap} conduct and character are satisfactory.`,
      `I wish ${p.obj} every success in life.`,
    ];
  }

  if (type === 'general_testimonial' && hasConfirmedExamResult && examName && examResult) {
    return [
      `${identitySentence} ${addressSentence}`,
      `${p.subjCap} ${p.wasVerb} a regular student of ${className} at ${instName}. ${p.subjCap} passed the ${examName} achieving ${examResult}. ${p.possCap} conduct and character are satisfactory. ${p.subjCap} ${p.isVerb} eligible for promotion to the next class.`,
      `I wish ${p.obj} every success in life.`,
    ];
  }

  if (type === 'character_certificate') {
    return [
      `${identitySentence} ${addressSentence}`,
      `${p.subjCap} ${p.isVerb} a regular student of ${className} at ${instName}. During ${p.poss} study period at this institution, ${p.poss} conduct and moral character have been satisfactory. To the best of my knowledge, ${p.subj} ${p.wasVerb} never involved in any activity against the state or school discipline.`,
      `I wish ${p.obj} every success in life.`,
    ];
  }

  if (type === 'transfer_certificate') {
    return [
      `${identitySentence} ${addressSentence}`,
      `${p.subjCap} ${p.wasVerb} a regular student of ${className} at ${instName}. ${p.subjCap} ${p.hasVerb} cleared all institutional dues. According to school records, ${p.poss} conduct and character are satisfactory. This Transfer Certificate is issued to facilitate ${p.poss} admission to another educational institution.`,
      `I wish ${p.obj} every success in life.`,
    ];
  }

  if (type === 'class_five_six_transfer') {
    const resultClause = examResult ? ` and passed with ${examResult}` : '';
    return [
      `${identitySentence} ${addressSentence}`,
      `${p.subjCap} ${p.wasVerb} a regular student of Class 5, Section ${localizedSection}, Roll No. ${rollNo || 1} at ${instName}. ${p.subjCap} successfully completed the Class 5 Final Assessment in the ${session} academic session${resultClause}. ${p.subjCap} ${p.isVerb} now eligible for admission to higher studies. ${p.possCap} conduct and character were satisfactory.`,
      `I wish ${p.obj} every success in life.`,
    ];
  }

  return [
    `${identitySentence} ${addressSentence}`,
    `${p.subjCap} ${p.isVerb} a regular student of ${className} at ${instName}. ${p.subjCap} ${p.isVerb} sincere, obedient, and attentive to ${p.poss} studies. ${p.possCap} conduct and character are satisfactory.`,
    `I wish ${p.obj} every success in life.`,
  ];
}

export function buildStandardCertificateBody(data: CertificateBodyData): string {
  const {
    name,
    father,
    mother,
    village,
    postOffice,
    upazila,
    district,
    className,
    schoolName,
    examName,
    examResult,
    hasConfirmedExamResult,
    type,
    rollNo,
    section,
    session = `${new Date().getFullYear()}`,
    language = 'bn',
  } = data;

  if (language === 'en') {
    return buildEnglishCertificateParagraphs(data).join('\n\n');
  }

  const localizedSection = section ? getSectionNameLocalized(section, 'bn') : 'ক';
  const instNameBn = schoolName || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ';
  const sessionBn = localizeDigits(session, 'bn');
  const rollBn = localizeDigits(rollNo || 1, 'bn');

  if (type === 'study_certificate' || (!hasConfirmedExamResult && type === 'general_testimonial')) {
    return `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, ${name}, পিতা: ${father}, মাতা: ${mother}, গ্রাম: ${village}, ডাকঘর: ${postOffice}, উপজেলা: ${upazila}, জেলা: ${district}। সে অত্র প্রতিষ্ঠানের ${className} শ্রেণির একজন নিয়মিত শিক্ষার্থী। তার শিক্ষাগত ফলাফল, আচরণ ও নৈতিক চরিত্র সন্তোষজনক। আমি তার সর্বাঙ্গীণ সাফল্য ও উজ্জ্বল ভবিষ্যৎ কামনা করি।`;
  }

  if (type === 'general_testimonial' && hasConfirmedExamResult && examName && examResult) {
    return `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, ${name}, পিতা: ${father}, মাতা: ${mother}, গ্রাম: ${village}, ডাকঘর: ${postOffice}, উপজেলা: ${upazila}, জেলা: ${district}। সে অত্র প্রতিষ্ঠানের ${className} শ্রেণির একজন নিয়মিত শিক্ষার্থী ছিল। সে ${examName}-এ ${examResult} অর্জন করে উত্তীর্ণ হয়েছে। তার শিক্ষাগত ফলাফল, আচরণ ও নৈতিক চরিত্র সন্তোষজনক। সে পরবর্তী শ্রেণিতে অধ্যয়নের যোগ্যতা অর্জন করেছে। আমি তার সর্বাঙ্গীণ সাফল্য ও উজ্জ্বল ভবিষ্যৎ কামনা করি।`;
  }

  if (type === 'character_certificate') {
    return `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, ${name}, পিতা: ${father}, মাতা: ${mother}, গ্রাম: ${village}, ডাকঘর: ${postOffice}, উপজেলা: ${upazila}, জেলা: ${district}। সে অত্র প্রতিষ্ঠানের ${className} শ্রেণির একজন নিয়মিত শিক্ষার্থী। বিদ্যালয়ে অধ্যয়নকালীন সময়ে তার আচরণ ও নৈতিক চরিত্র অত্যন্ত সন্তোষজনক ছিল। আমার জানামতে সে রাষ্ট্র কিংবা বিদ্যালয়ের নিয়ম-শৃঙ্খলা পরিপন্থী কোনো কার্যকলাপে জড়িত ছিল না। আমি তার জীবনের উত্তরোত্তর সাফল্য ও উজ্জ্বল ভবিষ্যৎ কামনা করি।`;
  }

  if (type === 'transfer_certificate') {
    return `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, ${name}, পিতা: ${father}, মাতা: ${mother}, গ্রাম: ${village}, ডাকঘর: ${postOffice}, উপজেলা: ${upazila}, জেলা: ${district}। সে অত্র প্রতিষ্ঠানের ${className} শ্রেণির একজন নিয়মিত শিক্ষার্থী ছিল। সে বিদ্যালয়ের যাবতীয় পাওনাদি পরিশোধ করেছে। বিদ্যালয়ের রেজিস্টার অনুযায়ী তার স্বভাব ও নৈতিক চরিত্র সন্তোষজনক। অন্য কোনো শিক্ষাপ্রতিষ্ঠানে ভর্তির সুবিধার্থে তাকে এই ছাড়পত্র প্রদান করা হলো। আমি তার সর্বাঙ্গীণ কল্যাণ ও উজ্জ্বল ভবিষ্যৎ কামনা করি।`;
  }

  if (type === 'class_five_six_transfer') {
    return `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, ${name}, পিতা: ${father}, মাতা: ${mother}, গ্রাম: ${village}, ডাকঘর: ${postOffice}, উপজেলা: ${upazila}, জেলা: ${district}। সে অত্র প্রতিষ্ঠানের পঞ্চম শ্রেণির শাখা-${localizedSection}, রোল-${rollBn}-এর একজন নিয়মিত শিক্ষার্থী ছিল। সে ${sessionBn} শিক্ষাবর্ষে ${instNameBn} হতে পঞ্চম শ্রেণির সমাপনী মূল্যায়ন সফলতার সাথে সম্পন্ন করেছে${examResult ? ` এবং ${examResult} অর্জন করে উত্তীর্ণ হয়েছে` : ''}। বর্তমানে সে উচ্চতর শ্রেণিতে ভর্তির উপযুক্ত বিবেচিত হয়েছে। বিদ্যালয়ে অধ্যয়নকালে তার আচরণ ও নৈতিক চরিত্র সন্তোষজনক ছিল। আমি তার সর্বাঙ্গীণ সাফল্য ও উজ্জ্বল ভবিষ্যৎ কামনা করি।`;
  }

  return `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, ${name}, পিতা: ${father}, মাতা: ${mother}, গ্রাম: ${village}, ডাকঘর: ${postOffice}, উপজেলা: ${upazila}, জেলা: ${district}। সে অত্র প্রতিষ্ঠানের ${className} শ্রেণির একজন নিয়মিত শিক্ষার্থী। তার শিক্ষাগত ফলাফল, আচরণ ও নৈতিক চরিত্র সন্তোষজনক। আমি তার সর্বাঙ্গীণ সাফল্য ও উজ্জ্বল ভবিষ্যৎ কামনা করি।`;
}
