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
  const match = cleaned.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return cleaned;
  
  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // 0 hour is 12 AM
  const hoursStr = String(hours).padStart(2, '0');
  return `${hoursStr}:${minutes} ${ampm}`;
};

/**
 * Checks if a given date string (YYYY-MM-DD or DD-MM-YYYY) falls on a weekly holiday (e.g. Friday)
 */
export const isWeeklyHolidayDate = (dateStr: string, holidays: string[] = ['Friday']): boolean => {
  if (!dateStr) return false;
  let dateObj: Date;
  if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr.trim())) {
    const [d, m, y] = dateStr.trim().split('-').map(Number);
    dateObj = new Date(y, m - 1, d);
  } else {
    dateObj = new Date(dateStr);
  }
  if (isNaN(dateObj.getTime())) return false;
  
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayName = dayNames[dateObj.getDay()];
  return holidays.includes(dayName);
};

export const getDayOfWeekName = (dateStr: string): string => {
  if (!dateStr) return '';
  let dateObj: Date;
  if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr.trim())) {
    const [d, m, y] = dateStr.trim().split('-').map(Number);
    dateObj = new Date(y, m - 1, d);
  } else {
    dateObj = new Date(dateStr);
  }
  if (isNaN(dateObj.getTime())) return '';
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return dayNames[dateObj.getDay()];
};

/**
 * Evaluates attendance status for a given check-in time against late threshold and deadline
 * Rules:
 * - Check-in <= lateThreshold (e.g. "08:10") -> 'present' (On Time, lateMinutes = 0)
 * - Check-in > lateThreshold (e.g. "08:11"+) -> 'late' (Late, lateMinutes = diff)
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
 * Lat: 25.8675, Lng: 88.2435, Radius: 350 meters
 */
export const SCHOOL_COORDINATES = {
  latitude: 25.8675,
  longitude: 88.2435,
  radiusMeters: 100, // Strictly 0-100 meters per requirement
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

