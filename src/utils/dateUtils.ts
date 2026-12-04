/**
 * Date and Currency Utilities for CCS College Management
 * Formats dates strictly as DD-MM-YYYY and generates Bangladeshi Taka (BDT) in words.
 */

export const formatDateDDMMYYYY = (dateInput?: string | Date | null): string => {
  if (!dateInput) {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    return `${day}-${month}-${year}`;
  }

  if (typeof dateInput === 'string') {
    // If already in DD-MM-YYYY (e.g. 15-10-2026)
    if (/^\d{2}-\d{2}-\d{4}$/.test(dateInput.trim())) {
      return dateInput.trim();
    }
    // If in YYYY-MM-DD (e.g. 2026-10-15)
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
      const parts = dateInput.trim().split('-');
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
  }

  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

export const getTodayISODate = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getTodayDDMMYYYY = (): string => {
  return formatDateDDMMYYYY(new Date());
};

/**
 * Converts a positive number to Bangladeshi Taka in words (Bangla)
 */
export const takaToBanglaWords = (amount: number): string => {
  if (amount <= 0) return 'শূন্য টাকা মাত্র';

  const units = ['', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ',
    'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ'];
  
  const tens = ['', '', 'বিশ', 'ত্রিশ', 'চল্লিশ', 'পঞ্চাশ', 'ষাট', 'সত্তর', 'আশি', 'নব্বই'];

  const convertTwoDigits = (n: number): string => {
    if (n < 20) return units[n];
    const ten = Math.floor(n / 10);
    const unit = n % 10;
    return `${tens[ten]}${unit > 0 ? ' ' + units[unit] : ''}`;
  };

  let num = Math.floor(amount);
  let words = '';

  if (Math.floor(num / 10000000) > 0) {
    words += `${convertTwoDigits(Math.floor(num / 10000000))} কোটি `;
    num %= 10000000;
  }
  if (Math.floor(num / 100000) > 0) {
    words += `${convertTwoDigits(Math.floor(num / 100000))} লক্ষ `;
    num %= 100000;
  }
  if (Math.floor(num / 1000) > 0) {
    words += `${convertTwoDigits(Math.floor(num / 1000))} হাজার `;
    num %= 1000;
  }
  if (Math.floor(num / 100) > 0) {
    words += `${units[Math.floor(num / 100)]} শত `;
    num %= 100;
  }
  if (num > 0) {
    words += `${convertTwoDigits(num)} `;
  }

  return `${words.trim()} টাকা মাত্র`;
};

/**
 * Formats a 24-hour time string ("08:00", "15:00") into a clean 12-hour formatted string ("08:00 AM", "03:00 PM")
 */
export const formatTime12Hour = (time24?: string | null): string => {
  if (!time24) return '';
  const cleaned = time24.trim();
  const match = cleaned.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return cleaned;

  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const explicitAmPm = match[3]?.toUpperCase();

  let ampm: 'AM' | 'PM';
  if (explicitAmPm === 'AM' || explicitAmPm === 'PM') {
    ampm = explicitAmPm;
    hours = hours % 12 || 12;
  } else {
    ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
  }
  const hoursStr = String(hours).padStart(2, '0');
  return `${hoursStr}:${minutes} ${ampm}`;
};

/**
 * Parses YYYY-MM-DD or DD-MM-YYYY cleanly into a local Date without UTC midnight timezone shift.
 */
const parseDateStringLocal = (dateStr: string): Date | null => {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) {
    const [d, m, y] = trimmed.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const dt = new Date(trimmed);
  return isNaN(dt.getTime()) ? null : dt;
};

/**
 * Checks if a given date string (YYYY-MM-DD or DD-MM-YYYY) falls on a weekly holiday (e.g. Friday)
 */
export const isWeeklyHolidayDate = (dateStr: string, holidays: string[] = ['Friday']): boolean => {
  const dateObj = parseDateStringLocal(dateStr);
  if (!dateObj) return false;

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayName = dayNames[dateObj.getDay()];
  return holidays.includes(dayName);
};

export const getDayOfWeekName = (dateStr: string): string => {
  const dateObj = parseDateStringLocal(dateStr);
  if (!dateObj) return '';
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return dayNames[dateObj.getDay()];
};

/**
 * Evaluates whether the daily attendance deadline (e.g. "08:30" Asia/Dhaka) has been reached or passed
 * for a given dateISO ("YYYY-MM-DD").
 */
export const isAttendanceDeadlinePassed = (
  dateISO: string,
  deadlineHHMM: string = '08:30',
  dhakaNow = getDhakaNow()
): boolean => {
  if (!dateISO) return false;
  if (dateISO > dhakaNow.dateISO) return false;
  if (dateISO < dhakaNow.dateISO) return true;
  const [deadH, deadM] = (deadlineHHMM || '08:30').split(':').map(Number);
  const deadlineMinutes = (isNaN(deadH) ? 8 : deadH) * 60 + (isNaN(deadM) ? 30 : deadM);
  const nowMinutes = dhakaNow.hours * 60 + dhakaNow.minutes;
  return nowMinutes >= deadlineMinutes;
};

/**
 * Evaluates attendance status for a given check-in time against late threshold and deadline
 * Rules:
 * - Check-in < lateThreshold (e.g. before "08:10") -> 'present' (On Time, lateMinutes = 0)
 * - Check-in >= lateThreshold (e.g. "08:10"+) -> 'late' (Late, lateMinutes = diff)
 * - Check-in <= deadline (e.g. "08:30") -> normal attendance window is open
 * - Check-in > deadline -> normal window is closed, requires authorized teacher/headteacher verification & audit trail
 */
export const evaluateAttendanceStatus = (
  checkInTime: string,
  lateThreshold: string = '08:10',
  deadline: string = '08:30'
): {
  status: 'present' | 'late';
  isLate: boolean;
  lateMinutes: number;
  isWindowOpen: boolean;
  formattedTime: string;
} => {
  const [inH, inM] = checkInTime.split(':').map(Number);
  const [cutoffH, cutoffM] = lateThreshold.split(':').map(Number);
  const [deadH, deadM] = deadline.split(':').map(Number);

  const checkInMinutes = inH * 60 + inM;
  const cutoffMinutes = cutoffH * 60 + cutoffM;
  const deadlineMinutes = deadH * 60 + deadM;

  // Rule: Arrival strictly before 08:10 AM is On Time; at or after 08:10 AM is Late
  const isLate = checkInMinutes >= cutoffMinutes;
  const diffMinutes = Math.max(0, checkInMinutes - cutoffMinutes);
  const isWindowOpen = checkInMinutes <= deadlineMinutes;

  return {
    status: isLate ? 'late' : 'present',
    isLate,
    lateMinutes: isLate ? diffMinutes : 0,
    isWindowOpen,
    formattedTime: formatTime12Hour(checkInTime),
  };
};

/**
 * Real-time Asia/Dhaka time generator
 */
export const getDhakaNow = (): {
  dateISO: string;
  timeHHMM: string;
  timeHHMMSS: string;
  formattedTime12: string;
  hours: number;
  minutes: number;
  seconds: number;
} => {
  const d = new Date();
  const dhakaStr = d.toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
  const dhakaDate = new Date(dhakaStr);

  const year = dhakaDate.getFullYear();
  const month = String(dhakaDate.getMonth() + 1).padStart(2, '0');
  const day = String(dhakaDate.getDate()).padStart(2, '0');
  const hours = dhakaDate.getHours();
  const mins = dhakaDate.getMinutes();
  const secs = dhakaDate.getSeconds();

  const hoursStr = String(hours).padStart(2, '0');
  const minsStr = String(mins).padStart(2, '0');
  const secsStr = String(secs).padStart(2, '0');

  return {
    dateISO: `${year}-${month}-${day}`,
    timeHHMM: `${hoursStr}:${minsStr}`,
    timeHHMMSS: `${hoursStr}:${minsStr}:${secsStr}`,
    formattedTime12: formatTime12Hour(`${hoursStr}:${minsStr}`),
    hours,
    minutes: mins,
    seconds: secs,
  };
};

/**
 * Official Campus Coordinates & Geofencing for Council Collegiate School and College
 * Lat: 25.8675, Lng: 88.2435, Radius: 1000 meters
 */
export const SCHOOL_COORDINATES = {
  latitude: 25.8675,
  longitude: 88.2435,
  radiusMeters: 1000, // Official 1000m campus geofence radius
  campusName: 'Council Collegiate School and College Campus',
  campusNameBn: 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস',
  address: '১নং ধর্মগড়, কাদিহাট, রাণীশংকৈল, ঠাকুরগাঁও',
};

/**
 * Haversine formula to compute distance in meters between user location and school campus
 */
export const calculateDistanceMeters = (
  lat1: number,
  lon1: number,
  lat2: number = SCHOOL_COORDINATES.latitude,
  lon2: number = SCHOOL_COORDINATES.longitude
): number => {
  const R = 6371e3; // Earth radius in metres
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
};

export interface MonthDayInfo {
  dateISO: string;
  dayNumber: number;
  dayOfWeek: number; // 0 = Sunday, 5 = Friday
  dayNameBn: string;
  dayNameEn: string;
  isFriday: boolean;
  isHoliday: boolean;
  isFuture: boolean;
  isToday: boolean;
}

/**
 * Generates an array of all days in the specified month in Asia/Dhaka time.
 */
export const getDhakaMonthDates = (year: number, monthIndex: number): MonthDayInfo[] => {
  const dhakaNow = getDhakaNow();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const dayNamesBn = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const dayNamesEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const days: MonthDayInfo[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, monthIndex, day);
    const dayOfWeek = d.getDay();
    const mm = String(monthIndex + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    const dateISO = `${year}-${mm}-${dd}`;
    const isFriday = dayOfWeek === 5; // Friday is weekly holiday
    const isToday = dateISO === dhakaNow.dateISO;
    const isFuture = dateISO > dhakaNow.dateISO;

    days.push({
      dateISO,
      dayNumber: day,
      dayOfWeek,
      dayNameBn: dayNamesBn[dayOfWeek],
      dayNameEn: dayNamesEn[dayOfWeek],
      isFriday,
      isHoliday: isFriday, // Friday is default weekly holiday
      isFuture,
      isToday,
    });
  }

  return days;
};

/**
 * Attendance Percentage = (Present Days + Late Days) ÷ Eligible School Days × 100
 */
export const calculateAttendancePercentage = (
  presentCount: number,
  lateCount: number,
  eligibleSchoolDays: number
): number => {
  if (eligibleSchoolDays <= 0) return 0;
  const percentage = ((presentCount + lateCount) / eligibleSchoolDays) * 100;
  return Math.min(100, Math.round(percentage * 10) / 10);
};

// ============================================================================
// GLOBAL BILINGUAL LOCALIZATION HELPERS (BANGLA & ENGLISH)
// ============================================================================

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export const toBanglaDigits = (input: string | number): string => {
  return String(input).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
};

export const toEnglishDigits = (input: string | number): string => {
  return String(input).replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
};

export const localizeDigits = (input: string | number, language: 'bn' | 'en'): string => {
  return language === 'bn' ? toBanglaDigits(input) : toEnglishDigits(input);
};

export const formatDateLocalized = (
  dateInput?: string | Date | null,
  language: 'bn' | 'en' = 'bn'
): string => {
  const formatted = formatDateDDMMYYYY(dateInput);
  return localizeDigits(formatted, language);
};

export const formatTime12HourLocalized = (
  time24?: string | null,
  language: 'bn' | 'en' = 'bn'
): string => {
  const formatted = formatTime12Hour(time24);
  if (!formatted) return '';
  if (language === 'bn') {
    const isPM = formatted.endsWith('PM');
    const base = toBanglaDigits(formatted.replace(/\s*(AM|PM)$/i, ''));
    return `${base} ${isPM ? 'অপরাহ্ণ' : 'পূর্বাহ্ণ'}`;
  }
  return toEnglishDigits(formatted);
};

export const formatNumberLocalized = (
  value: number | string,
  language: 'bn' | 'en' = 'bn',
  decimals?: number
): string => {
  const num = typeof value === 'number' ? value : Number(toEnglishDigits(String(value)));
  if (Number.isNaN(num)) return localizeDigits(String(value), language);
  const str =
    typeof decimals === 'number'
      ? num.toLocaleString('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : num.toLocaleString('en-US');
  return localizeDigits(str, language);
};

export const formatCurrencyLocalized = (
  amount: number | string,
  language: 'bn' | 'en' = 'bn',
  withSpace: boolean = false
): string => {
  const formatted = formatNumberLocalized(amount, language);
  return withSpace ? `৳ ${formatted}` : `৳${formatted}`;
};

export const takaToEnglishWords = (amount: number): string => {
  if (amount <= 0) return 'Zero Taka Only';

  const units = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const convertTwoDigits = (n: number): string => {
    if (n < 20) return units[n];
    const ten = Math.floor(n / 10);
    const unit = n % 10;
    return `${tens[ten]}${unit > 0 ? ' ' + units[unit] : ''}`;
  };

  let num = Math.floor(amount);
  let words = '';

  if (Math.floor(num / 10000000) > 0) {
    words += `${convertTwoDigits(Math.floor(num / 10000000))} Crore `;
    num %= 10000000;
  }
  if (Math.floor(num / 100000) > 0) {
    words += `${convertTwoDigits(Math.floor(num / 100000))} Lakh `;
    num %= 100000;
  }
  if (Math.floor(num / 1000) > 0) {
    words += `${convertTwoDigits(Math.floor(num / 1000))} Thousand `;
    num %= 1000;
  }
  if (Math.floor(num / 100) > 0) {
    words += `${units[Math.floor(num / 100)]} Hundred `;
    num %= 100;
  }
  if (num > 0) {
    words += `${convertTwoDigits(num)} `;
  }

  return `${words.trim()} Taka Only`;
};

export const takaToWordsLocalized = (
  amount: number,
  language: 'bn' | 'en' = 'bn'
): string => {
  return language === 'bn' ? takaToBanglaWords(amount) : takaToEnglishWords(amount);
};

const WEEKDAY_NAMES_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const WEEKDAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const getWeekdayName = (
  dayOrDate: string | number,
  language: 'bn' | 'en' = 'bn'
): string => {
  if (typeof dayOrDate === 'number') {
    const idx = ((dayOrDate % 7) + 7) % 7;
    return language === 'bn' ? WEEKDAY_NAMES_BN[idx] : WEEKDAY_NAMES_EN[idx];
  }
  const normalized = dayOrDate.trim();
  const enIdx = WEEKDAY_NAMES_EN.findIndex(
    (d) => d.toLowerCase() === normalized.toLowerCase()
  );
  if (enIdx !== -1) {
    return language === 'bn' ? WEEKDAY_NAMES_BN[enIdx] : WEEKDAY_NAMES_EN[enIdx];
  }
  const bnIdx = WEEKDAY_NAMES_BN.findIndex((d) => d === normalized);
  if (bnIdx !== -1) {
    return language === 'bn' ? WEEKDAY_NAMES_BN[bnIdx] : WEEKDAY_NAMES_EN[bnIdx];
  }
  const dayEn = getDayOfWeekName(normalized);
  if (!dayEn) return normalized;
  const idx = WEEKDAY_NAMES_EN.indexOf(dayEn);
  if (idx === -1) return dayEn;
  return language === 'bn' ? WEEKDAY_NAMES_BN[idx] : WEEKDAY_NAMES_EN[idx];
};

const MONTH_NAMES_BN = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const getMonthName = (
  monthIndex: number | string,
  language: 'bn' | 'en' = 'bn'
): string => {
  if (typeof monthIndex === 'number') {
    const idx = ((monthIndex % 12) + 12) % 12;
    return language === 'bn' ? MONTH_NAMES_BN[idx] : MONTH_NAMES_EN[idx];
  }
  const cleaned = monthIndex.trim();
  const numeric = Number(toEnglishDigits(cleaned));
  if (!Number.isNaN(numeric) && numeric >= 1 && numeric <= 12) {
    return language === 'bn' ? MONTH_NAMES_BN[numeric - 1] : MONTH_NAMES_EN[numeric - 1];
  }
  const enIdx = MONTH_NAMES_EN.findIndex((m) => m.toLowerCase() === cleaned.toLowerCase());
  if (enIdx !== -1) return language === 'bn' ? MONTH_NAMES_BN[enIdx] : MONTH_NAMES_EN[enIdx];
  const bnIdx = MONTH_NAMES_BN.findIndex((m) => m === cleaned);
  if (bnIdx !== -1) return language === 'bn' ? MONTH_NAMES_BN[bnIdx] : MONTH_NAMES_EN[bnIdx];
  return cleaned;
};

export const pickLocalized = (
  language: 'bn' | 'en',
  bnText?: string | null,
  enText?: string | null
): string => {
  if (language === 'bn') {
    return (bnText && bnText.trim()) || (enText && enText.trim()) || '';
  }
  return (enText && enText.trim()) || (bnText && bnText.trim()) || '';
};

export const parseHHMMToMinutes = (hhmm?: string | null): number | null => {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
};

export const calculateDailyWorkingHours = (
  openingTime: string = '08:00',
  closingTime: string = '15:00'
): number => {
  const openMins = parseHHMMToMinutes(openingTime) ?? 8 * 60;
  const closeMins = parseHHMMToMinutes(closingTime) ?? 15 * 60;
  const diff = closeMins - openMins;
  if (diff <= 0) return 7;
  return Number((diff / 60).toFixed(2));
};

export const calculateOutTimeMetrics = (
  checkInTime?: string | null,
  checkOutTime?: string | null,
  closingTime: string = '15:00'
): {
  durationHours: number;
  overtimeMinutes: number;
  overtimeHours: number;
  expectedClosingTime: string;
} => {
  const outMins = parseHHMMToMinutes(checkOutTime);
  const inMins = parseHHMMToMinutes(checkInTime);
  const closeMins = parseHHMMToMinutes(closingTime) ?? 15 * 60;

  let durationHours = 0;
  if (outMins !== null && inMins !== null) {
    durationHours = Number((Math.max(0, outMins - inMins) / 60).toFixed(2));
  }

  let overtimeMinutes = 0;
  if (outMins !== null) {
    overtimeMinutes = Math.max(0, outMins - closeMins);
  }
  const overtimeHours = Number((overtimeMinutes / 60).toFixed(2));

  return {
    durationHours,
    overtimeMinutes,
    overtimeHours,
    expectedClosingTime: closingTime || '15:00',
  };
};

export const formatDurationMinutes = (
  totalMinutes: number,
  language: 'bn' | 'en' = 'bn'
): string => {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins === 0) {
    return language === 'bn' ? '০ মি.' : '0 mins';
  }
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs === 0) {
    return language === 'bn' ? `${toBanglaDigits(rem)} মি.` : `${rem} min${rem > 1 ? 's' : ''}`;
  }
  if (rem === 0) {
    return language === 'bn' ? `${toBanglaDigits(hrs)} ঘণ্টা` : `${hrs} hr${hrs > 1 ? 's' : ''}`;
  }
  return language === 'bn'
    ? `${toBanglaDigits(hrs)} ঘণ্টা ${toBanglaDigits(rem)} মি.`
    : `${hrs} hr${hrs > 1 ? 's' : ''} ${rem} min${rem > 1 ? 's' : ''}`;
};

export const computeLeaveDaysAndHours = (
  leave: {
    leaveDurationType?: 'full_day' | 'partial_hours';
    leaveDurationHours?: number;
    leaveHours?: number;
    startDate?: string;
    endDate?: string;
    totalDays?: number;
  },
  dailyWorkingHours: number = 7
): { days: number; hours: number; isPartial: boolean } => {
  const safeDailyHours = dailyWorkingHours > 0 ? dailyWorkingHours : 7;
  const start = leave.startDate;
  const end = leave.endDate || leave.startDate;
  let dateRangeDays = Number(leave.totalDays) || 1;
  if (start && end && /^\d{4}-\d{2}-\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}$/.test(end) && end >= start) {
    const sDate = new Date(`${start}T00:00:00Z`);
    const eDate = new Date(`${end}T00:00:00Z`);
    if (!Number.isNaN(sDate.getTime()) && !Number.isNaN(eDate.getTime())) {
      dateRangeDays = Math.max(1, Math.round((eDate.getTime() - sDate.getTime()) / 86400000) + 1);
    }
  }

  const explicitPartial =
    leave.leaveDurationType === 'partial_hours' ||
    (leave.leaveDurationType !== 'full_day' &&
      Number(leave.leaveDurationHours) > 0 &&
      dateRangeDays <= 1 &&
      Number(leave.leaveDurationHours) < safeDailyHours);

  if (explicitPartial) {
    const hrs = Number(leave.leaveHours ?? leave.leaveDurationHours ?? 1);
    const dayFraction = Number((hrs / safeDailyHours).toFixed(2));
    return { days: dayFraction, hours: Number(hrs.toFixed(2)), isPartial: true };
  }

  const days = Math.max(1, dateRangeDays);
  const hours = Number(
    (leave.leaveHours !== undefined && leave.leaveHours > 0 ? leave.leaveHours : days * safeDailyHours).toFixed(2)
  );
  return { days, hours, isPartial: false };
};

