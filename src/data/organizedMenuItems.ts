import { UserRole } from '../types';
import { ActiveTab } from '../components/Navigation';
import { MainModuleId } from './menuModules';

export type MenuSectionGroup = 'academics' | 'settings';

export interface OrganizedMenuItem {
  id: string;
  section: MenuSectionGroup;
  labelBn: string;
  labelEn: string;
  subtitleBn: string;
  subtitleEn: string;
  iconName: string;
  targetTab: ActiveTab;
  targetSubTab?: string;
  targetCategory?: string;
  moduleId?: MainModuleId;
  allowedRoles: UserRole[];
}

const ALL_ROLES: UserRole[] = [
  'admin',
  'headteacher',
  'assistant_headteacher',
  'teacher',
  'staff',
  'student',
  'guardian',
];

const ADMIN_HEAD_ROLES: UserRole[] = ['admin', 'headteacher'];
const FACULTY_STAFF_ROLES: UserRole[] = [
  'admin',
  'headteacher',
  'assistant_headteacher',
  'teacher',
  'staff',
];

// Section 1 — Facebook-Style 2-Column Shortcut Grid ("All Shortcuts")
export const ACADEMIC_MANAGEMENT_MENU_ITEMS: OrganizedMenuItem[] = [
  {
    id: 'students_directory',
    section: 'academics',
    labelBn: 'শিক্ষার্থী',
    labelEn: 'Students',
    subtitleBn: 'শিক্ষার্থী ডিরেক্টরি ও প্রমোশন',
    subtitleEn: 'Student Directory & Promotion',
    iconName: 'GraduationCap',
    targetTab: 'admission',
    targetSubTab: 'students',
    moduleId: 'student_management',
    allowedRoles: FACULTY_STAFF_ROLES,
  },
  {
    id: 'teachers_staff_directory',
    section: 'academics',
    labelBn: 'শিক্ষক ও কর্মচারী',
    labelEn: 'Teachers & Staff',
    subtitleBn: 'ডিরেক্টরি, বিষয় বণ্টন ও স্থায়ী ডিলিট',
    subtitleEn: 'Directory, Subject Assign & Permanent Delete',
    iconName: 'UserCheck',
    targetTab: 'teachers_directory',
    moduleId: 'teacher_staff_management',
    allowedRoles: ALL_ROLES,
  },
  {
    id: 'online_admission',
    section: 'academics',
    labelBn: 'অনলাইন ভর্তি',
    labelEn: 'Online Admission',
    subtitleBn: 'নতুন আবেদন ও অনুমোদন',
    subtitleEn: 'New Applications & Approvals',
    iconName: 'UserPlus',
    targetTab: 'admission',
    targetSubTab: 'applications',
    moduleId: 'student_management',
    allowedRoles: ['admin', 'headteacher', 'assistant_headteacher', 'staff', 'guardian'],
  },
  {
    id: 'admit_card',
    section: 'academics',
    labelBn: 'অ্যাডমিট কার্ড',
    labelEn: 'Admit Card',
    subtitleBn: 'প্রতি এ৪ পাতায় ২টি অ্যাডমিট কার্ড ও রুটিন প্রিন্ট',
    subtitleEn: '2-per-page A4 Admit Card & Routine Print',
    iconName: 'CreditCard',
    targetTab: 'examinations',
    targetSubTab: 'admit_card',
    moduleId: 'documents',
    allowedRoles: ALL_ROLES,
  },
  {
    id: 'exam_routine',
    section: 'academics',
    labelBn: 'পরীক্ষার রুটিন',
    labelEn: 'Exam Routine',
    subtitleBn: 'পরীক্ষার সময়সূচি',
    subtitleEn: 'Exam Schedules',
    iconName: 'CalendarDays',
    targetTab: 'routines',
    targetSubTab: 'exam_routine',
    moduleId: 'academic_management',
    allowedRoles: ALL_ROLES,
  },
  {
    id: 'exam_routine_results',
    section: 'academics',
    labelBn: 'ফলাফল ও মার্কশিট',
    labelEn: 'Results & Marksheet',
    subtitleBn: 'নম্বর এন্ট্রি, ট্যাবুলেশন ও মার্কশিট',
    subtitleEn: 'Marks Entry, Tabulation & Marksheets',
    iconName: 'Award',
    targetTab: 'exam_results',
    targetSubTab: 'exams_marks',
    moduleId: 'exam_results',
    allowedRoles: ALL_ROLES,
  },
  {
    id: 'fees_receipts',
    section: 'academics',
    labelBn: 'ফি ও রসিদ',
    labelEn: 'Fees & Receipts',
    subtitleBn: 'ফি আদায় ও মানি রসিদ ব্যবস্থাপনা',
    subtitleEn: 'Fee Collection & Receipts View',
    iconName: 'Receipt',
    targetTab: 'fees',
    targetSubTab: 'active',
    moduleId: 'fee_collection',
    allowedRoles: ['headteacher', 'admin', 'student', 'guardian'],
  },
  {
    id: 'qr_scanner_id',
    section: 'academics',
    labelBn: 'কিউআর স্ক্যানার ও আইডি',
    labelEn: 'QR Scanner & ID',
    subtitleBn: 'কিউআর কোড জেনারেটর ও ক্যামেরা/ছবি স্ক্যানার',
    subtitleEn: 'QR Code Generator & Camera/Image Scanner',
    iconName: 'QrCode',
    targetTab: 'qr_management',
    moduleId: 'attendance_management',
    allowedRoles: FACULTY_STAFF_ROLES,
  },
  {
    id: 'certificates',
    section: 'academics',
    labelBn: 'সার্টিফিকেট',
    labelEn: 'Certificates',
    subtitleBn: 'এ৪ প্রশংসাপত্র ও প্রত্যয়নপত্র',
    subtitleEn: 'A4 Testimonials & Certificates',
    iconName: 'FileText',
    targetTab: 'certificates',
    moduleId: 'documents',
    allowedRoles: FACULTY_STAFF_ROLES,
  },
  {
    id: 'leave_management',
    section: 'academics',
    labelBn: 'ছুটি ব্যবস্থাপনা',
    labelEn: 'Leave Management',
    subtitleBn: 'ছুটির আবেদন, দিন ও ঘণ্টার হিসাব',
    subtitleEn: 'Leave Requests, Days & Hours Tracking',
    iconName: 'Clock',
    targetTab: 'attendance_management',
    targetSubTab: 'leave_management',
    moduleId: 'attendance_management',
    allowedRoles: FACULTY_STAFF_ROLES,
  },
];

// Section 2 — Collapsible "Settings & Administration" Accordion (Admin & Head Teacher Only)
export const ESSENTIAL_SETTINGS_MENU_ITEMS: OrganizedMenuItem[] = [
  {
    id: 'role_account_control',
    section: 'settings',
    labelBn: 'রোল ও অ্যাকাউন্ট নিয়ন্ত্রণ',
    labelEn: 'Role & Account Control',
    subtitleBn: 'অপেক্ষমান নিবন্ধন অনুমোদন ও ব্যবহারকারী রোল ব্যবস্থাপনা',
    subtitleEn: 'Approve pending registrations and manage user roles',
    iconName: 'Users',
    targetTab: 'account_management',
    targetSubTab: 'pending_registrations',
    moduleId: 'settings_security',
    allowedRoles: ADMIN_HEAD_ROLES,
  },
  {
    id: 'attendance_campus_location',
    section: 'settings',
    labelBn: 'হাজিরা ও ১০০০মি. জিপিএস লোকেশন সেটিংস',
    labelEn: 'Attendance & 1000m GPS Location Settings',
    subtitleBn: 'লাইভ স্কুল জিপিএস, ১০০০মি. পরিধি ও হাজিরার সময়সীমা',
    subtitleEn: 'Live School GPS capture, 1000m radius & check-in/out window',
    iconName: 'MapPin',
    targetTab: 'settings',
    targetSubTab: 'attendance_settings',
    moduleId: 'attendance_management',
    allowedRoles: ADMIN_HEAD_ROLES,
  },
  {
    id: 'school_academic_settings',
    section: 'settings',
    labelBn: 'বিদ্যালয় ও একাডেমিক সেটিংস',
    labelEn: 'School & Academic Settings',
    subtitleBn: 'প্রতিষ্ঠানের তথ্য, ভাষা (বাংলা/ইংরেজি) ও শিক্ষাবর্ষ',
    subtitleEn: 'Institution profile, Bangla/English toggle & academic session',
    iconName: 'Settings',
    targetTab: 'settings',
    targetSubTab: 'general',
    moduleId: 'settings_security',
    allowedRoles: ADMIN_HEAD_ROLES,
  },
  {
    id: 'sms_gateway_settings',
    section: 'settings',
    labelBn: 'এসএমএস গেটওয়ে সেটিংস (SMSGat)',
    labelEn: 'SMS Gateway Settings (SMSGat)',
    subtitleBn: 'SMSGat API Key ও Sender ID "CCS&C" কনফিগারেশন',
    subtitleEn: 'Configure SMSGat API key & Sender ID "CCS&C"',
    iconName: 'MessageSquare',
    targetTab: 'settings',
    targetSubTab: 'sms_gateway',
    moduleId: 'settings_security',
    allowedRoles: ADMIN_HEAD_ROLES,
  },
  {
    id: 'backup_restore',
    section: 'settings',
    labelBn: 'ব্যাকআপ ও রিস্টোর',
    labelEn: 'Backup & Restore',
    subtitleBn: 'সম্পূর্ণ ডাটাবেস এক্সপোর্ট ও ইমপোর্ট',
    subtitleEn: 'Full database export and import',
    iconName: 'Database',
    targetTab: 'backup_restore',
    moduleId: 'settings_security',
    allowedRoles: ADMIN_HEAD_ROLES,
  },
];

export const CORE_ORGANIZED_MENU_ITEMS: OrganizedMenuItem[] = [
  ...ACADEMIC_MANAGEMENT_MENU_ITEMS,
  ...ESSENTIAL_SETTINGS_MENU_ITEMS,
];

export const ADDITIONAL_MENU_TOOLS: OrganizedMenuItem[] = [];
