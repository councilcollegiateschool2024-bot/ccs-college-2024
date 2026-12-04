import { SubjectConfig } from '../types';

export interface OfficialSubjectDefinition {
  key: string;
  nameEnglish: string;
  nameBangla: string;
  code: string;
  defaultFullMarks: number;
  defaultPassMarks: number;
  hasCq: boolean;
  cqFull?: number;
  cqPass?: number;
  hasMcq: boolean;
  mcqFull?: number;
  mcqPass?: number;
  hasPractical: boolean;
  practicalFull?: number;
  practicalPass?: number;
}

// Exactly the 11 subjects specified by the user
export const OFFICIAL_11_SUBJECTS: OfficialSubjectDefinition[] = [
  {
    key: 'bangla',
    nameEnglish: 'Bangla',
    nameBangla: 'বাংলা',
    code: '101',
    defaultFullMarks: 100,
    defaultPassMarks: 33,
    hasCq: true,
    cqFull: 70,
    cqPass: 23,
    hasMcq: true,
    mcqFull: 30,
    mcqPass: 10,
    hasPractical: false,
  },
  {
    key: 'english',
    nameEnglish: 'English',
    nameBangla: 'ইংরেজি',
    code: '107',
    defaultFullMarks: 100,
    defaultPassMarks: 33,
    hasCq: true,
    cqFull: 100,
    cqPass: 33,
    hasMcq: false,
    hasPractical: false,
  },
  {
    key: 'mathematics',
    nameEnglish: 'Mathematics',
    nameBangla: 'গণিত',
    code: '109',
    defaultFullMarks: 100,
    defaultPassMarks: 33,
    hasCq: true,
    cqFull: 70,
    cqPass: 23,
    hasMcq: true,
    mcqFull: 30,
    mcqPass: 10,
    hasPractical: false,
  },
  {
    key: 'science',
    nameEnglish: 'Science',
    nameBangla: 'বিজ্ঞান',
    code: '127',
    defaultFullMarks: 100,
    defaultPassMarks: 33,
    hasCq: true,
    cqFull: 70,
    cqPass: 23,
    hasMcq: true,
    mcqFull: 30,
    mcqPass: 10,
    hasPractical: false,
  },
  {
    key: 'bgs',
    nameEnglish: 'Bangladesh and Global Studies',
    nameBangla: 'বাংলাদেশ ও বিশ্বপরিচয়',
    code: '150',
    defaultFullMarks: 100,
    defaultPassMarks: 33,
    hasCq: true,
    cqFull: 70,
    cqPass: 23,
    hasMcq: true,
    mcqFull: 30,
    mcqPass: 10,
    hasPractical: false,
  },
  {
    key: 'islamic_moral',
    nameEnglish: 'Islamic Moral Education',
    nameBangla: 'ইসলাম ও নৈতিক শিক্ষা',
    code: '111',
    defaultFullMarks: 100,
    defaultPassMarks: 33,
    hasCq: true,
    cqFull: 70,
    cqPass: 23,
    hasMcq: true,
    mcqFull: 30,
    mcqPass: 10,
    hasPractical: false,
  },
  {
    key: 'general_knowledge',
    nameEnglish: 'General Knowledge',
    nameBangla: 'সাধারণ জ্ঞান',
    code: '145',
    defaultFullMarks: 50,
    defaultPassMarks: 17,
    hasCq: false,
    hasMcq: true,
    mcqFull: 50,
    mcqPass: 17,
    hasPractical: false,
  },
  {
    key: 'arts',
    nameEnglish: 'Arts',
    nameBangla: 'চারু ও কারুকলা',
    code: '148',
    defaultFullMarks: 50,
    defaultPassMarks: 17,
    hasCq: false,
    hasMcq: false,
    hasPractical: true,
    practicalFull: 50,
    practicalPass: 17,
  },
  {
    key: 'arabic',
    nameEnglish: 'Arabic',
    nameBangla: 'আরবি',
    code: '134',
    defaultFullMarks: 100,
    defaultPassMarks: 33,
    hasCq: true,
    cqFull: 70,
    cqPass: 23,
    hasMcq: true,
    mcqFull: 30,
    mcqPass: 10,
    hasPractical: false,
  },
  {
    key: 'computer_education',
    nameEnglish: 'Computer Education',
    nameBangla: 'তথ্য ও যোগাযোগ প্রযুক্তি / কম্পিউটার শিক্ষা',
    code: '154',
    defaultFullMarks: 50,
    defaultPassMarks: 17,
    hasCq: false,
    hasMcq: true,
    mcqFull: 25,
    mcqPass: 8,
    hasPractical: true,
    practicalFull: 25,
    practicalPass: 8,
  },
  {
    key: 'environment_science',
    nameEnglish: 'Environment Science',
    nameBangla: 'পরিবেশ বিজ্ঞান',
    code: '138',
    defaultFullMarks: 50,
    defaultPassMarks: 17,
    hasCq: true,
    cqFull: 35,
    cqPass: 12,
    hasMcq: true,
    mcqFull: 15,
    mcqPass: 5,
    hasPractical: false,
  },
];

// Helper to construct a SubjectConfig from an official subject definition for a specific class
export function createSubjectConfig(
  official: OfficialSubjectDefinition,
  classId: string,
  overrides?: Partial<SubjectConfig>
): SubjectConfig {
  return {
    id: `sub-${classId}-${official.key}`,
    nameBangla: official.nameBangla,
    nameEnglish: official.nameEnglish,
    code: official.code,
    classId,
    fullMarks: overrides?.fullMarks ?? official.defaultFullMarks,
    passMarks: overrides?.passMarks ?? official.defaultPassMarks,
    hasCq: overrides?.hasCq ?? official.hasCq,
    cqFull: overrides?.cqFull ?? official.cqFull,
    cqPass: overrides?.cqPass ?? official.cqPass,
    hasMcq: overrides?.hasMcq ?? official.hasMcq,
    mcqFull: overrides?.mcqFull ?? official.mcqFull,
    mcqPass: overrides?.mcqPass ?? official.mcqPass,
    hasPractical: overrides?.hasPractical ?? official.hasPractical,
    practicalFull: overrides?.practicalFull ?? official.practicalFull,
    practicalPass: overrides?.practicalPass ?? official.practicalPass,
    isOptional: overrides?.isOptional ?? false,
  };
}
