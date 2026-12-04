// Real automated testing suite for CCS College Management App
const BASE_URL = 'http://localhost:3000';

async function request(path, options = {}) {
  const url = new URL(path, BASE_URL);
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const res = await fetch(url.toString(), {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    data = text;
  }
  return { status: res.status, headers: res.headers, data };
}

async function runTests() {
  console.log('=== STARTING CCS COLLEGE COMPREHENSIVE TEST SUITE ===\n');
  const results = [];

  function record(name, passed, detail) {
    results.push({ name, passed, detail });
    console.log(`${passed ? '✅ PASS' : '❌ FAIL'}: ${name} - ${detail}`);
  }

  try {
    // 1. Backend Connectivity & Health Check
    const health = await request('/api/health');
    record(
      'Database persistence & backend connectivity',
      health.status === 200 && health.data.schoolCode === '491957',
      `Status: ${health.status}, School: ${health.data.schoolName}`
    );

    // 2. Authentication Rate-Limiter & Login Guard
    const authCheck = await request('/api/auth/login', {
      method: 'POST',
      body: { mobile: '01712345678', password: 'wrongpassword', role: 'headteacher' }
    });
    record(
      'Authentication endpoint & rate-limiter',
      authCheck.status === 401 || authCheck.status === 429,
      `Status: ${authCheck.status} (Valid password verification / rate-limit challenge)`
    );

    // 3. Teachers & Academic Staff Records
    const teachers = await request('/api/teachers/public');
    const teacherCount = teachers.data?.teachers?.length || teachers.data?.count || 0;
    record(
      'Teacher & Faculty directory',
      teachers.status === 200 && teacherCount > 0,
      `Status: ${teachers.status}, Active Teachers: ${teacherCount}`
    );

    const staff = await request('/api/staff');
    record(
      'Staff and administrative records',
      staff.status === 200 && Array.isArray(staff.data?.staff),
      `Status: ${staff.status}, Staff count: ${staff.data?.staff?.length || 0}`
    );

    // 4. Biometric Face Enrollment & Verification Records
    const biometrics = await request('/api/biometrics/enrollments');
    record(
      'Biometric Face Enrollment storage',
      biometrics.status === 200 && Array.isArray(biometrics.data?.enrollments),
      `Status: ${biometrics.status}, Enrolled Profiles: ${biometrics.data?.enrollments?.length || 0}`
    );

    // 5. Attendance Records & Server Time
    const attendanceTime = await request('/api/attendance/server-time');
    record(
      'Attendance Server Time sync',
      attendanceTime.status === 200 && attendanceTime.data.dateISO && attendanceTime.data.timeHHMMSS,
      `Status: ${attendanceTime.status}, Dhaka Time: ${attendanceTime.data.dateISO} ${attendanceTime.data.timeHHMMSS} (${attendanceTime.data.timezone})`
    );

    const attendanceRecords = await request('/api/attendance/records');
    const studentCount = attendanceRecords.data?.studentRecords?.length || 0;
    record(
      'Attendance daily logs retrieval',
      attendanceRecords.status === 200 && studentCount > 0,
      `Status: ${attendanceRecords.status}, Total Student Logs: ${studentCount}`
    );

    // 6. Security & Session Auth Guard (Requires Authorization Token)
    const feeWaivers = await request('/api/fees/waiver/list');
    record(
      'Session Security & Route Authorization Guard',
      feeWaivers.status === 401,
      `Status: ${feeWaivers.status} (Protected API blocks unauthorized guest access)`
    );

    // 7. Exam Schedules & Subject Configuration
    const examSchedules = await request('/api/exam-schedules');
    record(
      'Exam Schedule Management',
      examSchedules.status === 200 && Array.isArray(examSchedules.data?.exams),
      `Status: ${examSchedules.status}, Active Examinations: ${examSchedules.data?.exams?.length || 0}`
    );

    const subjects = await request('/api/academic-subjects');
    record(
      'Class-wise Subject Configuration',
      subjects.status === 200 && subjects.data.totalSubjects > 0,
      `Status: ${subjects.status}, Total Configured Subjects: ${subjects.data.totalSubjects}`
    );

    // 8. Academic Holidays Calendar
    const holidays = await request('/api/academic-holidays');
    record(
      'Government and Institutional Holidays',
      holidays.status === 200 && Array.isArray(holidays.data?.holidays),
      `Status: ${holidays.status}, Configured Holidays: ${holidays.data?.holidays?.length || 0}`
    );

    // 9. Digital Asset Links Endpoint
    const assetlinks = await request('/.well-known/assetlinks.json');
    const hasPackage = assetlinks.status === 200 && JSON.stringify(assetlinks.data).includes('com.councilcollegiate.ccscollege');
    record(
      'Google Digital Asset Links endpoint',
      hasPackage,
      `Status: ${assetlinks.status}, Package verified: com.councilcollegiate.ccscollege`
    );

    // 10. PWA Manifest & Icons
    const manifest = await request('/manifest.json');
    record(
      'PWA Manifest endpoint',
      manifest.status === 200 && manifest.data.short_name === 'CCS College',
      `Status: ${manifest.status}, App Name: ${manifest.data.short_name}`
    );

    const pwaIcon = await request('/pwa-192x192.png');
    record(
      'PWA 192x192 PNG Icon asset',
      pwaIcon.status === 200 && pwaIcon.headers.get('content-type') === 'image/png',
      `Status: ${pwaIcon.status}, Type: ${pwaIcon.headers.get('content-type')}`
    );

    // 11. Android Project ZIP Downloadable
    const androidZip = await request('/ccs_college_android_studio_project.zip');
    record(
      'Android Studio Project ZIP downloadable',
      androidZip.status === 200 && androidZip.headers.get('content-type') === 'application/zip',
      `Status: ${androidZip.status}, Type: ${androidZip.headers.get('content-type')}`
    );

    // 12. Profile Photos API
    const photosRes = await request('/api/photos/all');
    record(
      'Profile Photos API',
      photosRes.status === 200 && photosRes.data?.success === true,
      `Status: ${photosRes.status}, Student photos: ${Object.keys(photosRes.data?.studentPhotos || {}).length}, Teacher photos: ${Object.keys(photosRes.data?.teacherPhotos || {}).length}`
    );

    // 13. Student Documents API
    const docsRes = await request('/api/students/std-1/documents');
    record(
      'Student Documents API',
      docsRes.status === 200 && Array.isArray(docsRes.data?.documents),
      `Status: ${docsRes.status}, std-1 docs: ${docsRes.data?.documents?.length || 0}`
    );

    // 14. Accounts Status & Archival API
    const accountsRes = await request('/api/accounts/statuses');
    record(
      'Account Management Statuses & Archival API',
      accountsRes.status === 200 && accountsRes.data?.success === true,
      `Status: ${accountsRes.status}, Deleted accounts archived: ${(accountsRes.data?.deletedAccounts || []).length}`
    );

    // 15. Campus GPS Geofence Configuration
    const campusRes = await request('/api/attendance/campus-config');
    const cfg = campusRes.data?.campusConfig;
    record(
      'Campus GPS Geofence Config API',
      campusRes.status === 200 && typeof cfg?.radiusMeters === 'number',
      `Status: ${campusRes.status}, Lat: ${cfg?.latitude}, Lng: ${cfg?.longitude}, Radius: ${cfg?.radiusMeters}m`
    );

    // 16. School Notices & In-App Notifications API
    const noticesRes = await request('/api/school-notices');
    const notifsRes = await request('/api/in-app-notifications');
    record(
      'School Notices & In-App Notifications API',
      noticesRes.status === 200 && notifsRes.status === 200,
      `Status: Notices ${noticesRes.status} (${(noticesRes.data?.notices || []).length}), Notifs ${notifsRes.status} (${(notifsRes.data?.notifications || []).length})`
    );

    console.log('\n=== TEST SUITE SUMMARY ===');
    const total = results.length;
    const passed = results.filter(r => r.passed).length;
    console.log(`Total: ${total} | Passed: ${passed} | Failed: ${total - passed}`);
  } catch (err) {
    console.error('Test Suite encountered error:', err);
  }
}

runTests();
