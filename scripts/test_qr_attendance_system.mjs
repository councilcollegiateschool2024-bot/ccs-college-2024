import http from 'http';

function makeRequest(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      'Content-Type': 'application/json',
      ...headers,
    };

    const req = http.request(
      {
        hostname: 'localhost',
        port: 3000,
        path,
        method,
        headers: defaultHeaders,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(data) });
          } catch {
            resolve({ status: res.statusCode, data });
          }
        });
      }
    );

    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function runQRSystemTests() {
  console.log('=== TESTING CCS QR CODE GENERATOR & ATTENDANCE SYSTEM ===\n');
  let passed = 0;
  let failed = 0;

  try {
    // Test 1: Get student QR token
    const res1 = await makeRequest('GET', '/api/qr/token/student/s-1');
    if (res1.status === 200 && res1.data.success && (res1.data.qrString || res1.data.qrData?.qrString)) {
      const qrStr = res1.data.qrString || res1.data.qrData?.qrString;
      console.log('✅ PASS: Student QR token generated successfully:', qrStr.substring(0, 35) + '...');
      passed++;
    } else {
      console.error('❌ FAIL: Student QR token generation failed', res1);
      failed++;
    }

    // Test 2: Get teacher QR token
    const res2 = await makeRequest('GET', '/api/qr/token/teacher/t-1');
    if (res2.status === 200 && res2.data.success && (res2.data.qrString || res2.data.qrData?.qrString)) {
      const qrStr = res2.data.qrString || res2.data.qrData?.qrString;
      console.log('✅ PASS: Teacher QR token generated successfully:', qrStr.substring(0, 35) + '...');
      passed++;
    } else {
      console.error('❌ FAIL: Teacher QR token generation failed', res2);
      failed++;
    }

    // Test 3: Batch tokens endpoint
    const res3 = await makeRequest('POST', '/api/qr/batch-tokens', {
      requests: [
        { userId: 's-1', userType: 'student' },
        { userId: 's-2', userType: 'student' },
        { userId: 't-1', userType: 'teacher' },
      ],
    });
    if (res3.status === 200 && res3.data.success && res3.data.tokens?.length === 3) {
      console.log('✅ PASS: Batch QR tokens fetched (3 tokens returned)');
      passed++;
    } else {
      console.error('❌ FAIL: Batch QR tokens failed', res3);
      failed++;
    }

    // Test 4: Mark Student Attendance via QR Code
    const studentQR = res1.data.qrString || res1.data.qrData.qrString;
    const res4 = await makeRequest('POST', '/api/attendance/qr-scan', {
      qrData: studentQR,
      location: { lat: 25.8675, lng: 88.2435 }, // Campus coordinates
    });
    const sStatus = res4.data.status?.toUpperCase();
    if (res4.status === 200 && (sStatus === 'PRESENT' || sStatus === 'LATE' || res4.data.alreadyMarked)) {
      console.log(`✅ PASS: Automatic QR Scan attendance recorded successfully (Status: ${res4.data.status}, Message: "${res4.data.message}")`);
      passed++;
    } else {
      console.error('❌ FAIL: QR Scan attendance failed', res4);
      failed++;
    }

    // Test 5: Duplicate Scan Prevention (Immediate 2nd scan)
    const res5 = await makeRequest('POST', '/api/attendance/qr-scan', {
      qrData: studentQR,
      location: { lat: 25.8675, lng: 88.2435 },
    });
    if (res5.status === 200 && (res5.data.status?.toUpperCase() === 'ALREADY_RECORDED' || res5.data.alreadyMarked)) {
      console.log('✅ PASS: Duplicate scan prevented! (Already present message returned, no duplicate record created)');
      passed++;
    } else {
      console.error('❌ FAIL: Duplicate scan was not handled properly', res5);
      failed++;
    }

    // Test 6: Mark Teacher Attendance via QR Code
    const teacherQR = res2.data.qrString || res2.data.qrData.qrString;
    const res6 = await makeRequest('POST', '/api/attendance/qr-scan', {
      qrData: teacherQR,
      location: { lat: 25.8675, lng: 88.2435 },
    });
    const tStatus = res6.data.status?.toUpperCase();
    if (res6.status === 200 && (tStatus === 'PRESENT' || tStatus === 'LATE' || res6.data.alreadyMarked)) {
      console.log(`✅ PASS: Teacher QR attendance recorded (Status: ${res6.data.status})`);
      passed++;
    } else {
      console.error('❌ FAIL: Teacher QR attendance failed', res6);
      failed++;
    }

    // Test 7: Regenerate QR Token (Revocation check)
    const res7 = await makeRequest('POST', '/api/qr/regenerate/student/s-2');
    if (res7.status === 200 && res7.data.success && (res7.data.qrString || res7.data.qrData?.qrString)) {
      console.log('✅ PASS: QR token regenerated for student s-2');
      passed++;

      // Regenerate again
      const oldTokenString = res7.data.qrString || res7.data.qrData.qrString;
      const res8 = await makeRequest('POST', '/api/qr/regenerate/student/s-2');
      if (res8.status === 200 && res8.data.success) {
        // Now try scanning the old revoked token
        const res9 = await makeRequest('POST', '/api/attendance/qr-scan', {
          qrData: oldTokenString,
        });
        if (res9.status === 400 || (res9.data && !res9.data.success)) {
          console.log('✅ PASS: Old revoked QR token rejected with security error');
          passed++;
        } else {
          console.error('❌ FAIL: Old revoked token was accepted', res9);
          failed++;
        }
      }
    } else {
      console.error('❌ FAIL: Token regeneration failed', res7);
      failed++;
    }

    // Test 8: Historical attendance integrity check
    const res10 = await makeRequest('GET', '/api/attendance/records');
    if (res10.status === 200 && res10.data.studentRecords && res10.data.studentRecords.length >= 174) {
      console.log(`✅ PASS: Historical attendance records intact (Total: ${res10.data.studentRecords.length} records preserved)`);
      passed++;
    } else {
      console.error('❌ FAIL: Historical attendance records damaged or missing', res10);
      failed++;
    }

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  }

  console.log(`\n=== RESULTS: Passed: ${passed} | Failed: ${failed} ===`);
  if (failed > 0) process.exit(1);
}

runQRSystemTests();
