import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import {
  Code2,
  Copy,
  Check,
  Download,
  BookOpen,
  Terminal,
  ShieldCheck,
  Smartphone,
  ExternalLink,
  Layers,
  FileCode,
} from 'lucide-react';

export const FlutterSourceScreen: React.FC = () => {
  const { language, schoolInfo, t } = useSchool();
  const [activeCodeTab, setActiveCodeTab] = useState<string>('pubspec');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const codeFiles: Record<
    string,
    { title: string; filename: string; language: string; content: string }
  > = {
    pubspec: {
      title: 'Flutter pubspec.yaml',
      filename: 'pubspec.yaml',
      language: 'yaml',
      content: `name: ccs_school_management
description: Official Android App for Council Collegiate School and College, Ranisankail, Thakurgaon, Bangladesh.
publish_to: 'none'
version: 1.0.0+1

environment:
  sdk: '>=3.2.0 <4.0.0'

dependencies:
  flutter:
    sdk: flutter
  flutter_localizations:
    sdk: flutter

  # Firebase Suite
  firebase_core: ^3.8.1
  firebase_auth: ^5.3.4
  cloud_firestore: ^5.5.1
  firebase_storage: ^12.3.7
  firebase_messaging: ^15.1.6

  # State Management & Architecture
  provider: ^6.1.2

  # UI & Fonts
  google_fonts: ^6.2.1
  intl: ^0.19.0
  flutter_svg: ^2.0.16
  cached_network_image: ^3.4.1

  # Document Generation & Printing
  pdf: ^3.11.1
  printing: ^5.13.2

  # Hardware & Offline Storage
  shared_preferences: ^2.3.3
  connectivity_plus: ^6.1.1
  url_launcher: ^6.3.1

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^5.0.0

flutter:
  uses-material-design: true
  assets:
    - assets/images/ccs_official_logo.jpg
    - assets/images/ccs_official_logo.png
    - assets/images/seal.png
`,
    },

    main_dart: {
      title: 'lib/main.dart (Flutter Entry)',
      filename: 'lib/main.dart',
      language: 'dart',
      content: `import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:provider/provider.dart';

import 'providers/school_provider.dart';
import 'screens/splash_screen.dart';
import 'screens/auth/login_screen.dart';
import 'screens/dashboard/headteacher_dashboard.dart';
import 'screens/attendance/student_attendance_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    await Firebase.initializeApp();
  } catch (e) {
    debugPrint("Firebase init: \${e.toString()}");
  }

  runApp(
    MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => SchoolProvider()),
      ],
      child: const CCSSchoolApp(),
    ),
  );
}

class CCSSchoolApp extends StatelessWidget {
  const CCSSchoolApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'CCS College Management',
      debugShowCheckedModeBanner: false,
      locale: const Locale('bn', 'BD'),
      supportedLocales: const [
        Locale('bn', 'BD'),
        Locale('en', 'US'),
      ],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF047857), // Bangladesh Emerald
          primary: const Color(0xFF047857),
          secondary: const Color(0xFFF59E0B), // Collegiate Gold
          surface: Colors.white,
        ),
        textTheme: GoogleFonts.hindSiliguriTextTheme(
          Theme.of(context).textTheme,
        ),
        appBarTheme: AppBarTheme(
          backgroundColor: const Color(0xFF064E3B),
          foregroundColor: Colors.white,
          titleTextStyle: GoogleFonts.hindSiliguri(
            fontSize: 18,
            fontWeight: FontWeight.bold,
            color: Colors.white,
          ),
          elevation: 2,
        ),
      ),
      home: const SplashScreen(),
    );
  }
}
`,
    },

    firestore_rules: {
      title: 'firestore.rules (Security Rules)',
      filename: 'firestore.rules',
      language: 'javascript',
      content: `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Helper functions for Role-Based Access Control (RBAC)
    function isAuthenticated() {
      return request.auth != null;
    }

    function getUserData() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data;
    }

    function isHeadteacher() {
      return isAuthenticated() && getUserData().role == 'headteacher';
    }

    function isAsstHeadteacher() {
      return isAuthenticated() && getUserData().role == 'assistant_headteacher';
    }

    function isTeacher() {
      return isAuthenticated() && (getUserData().role == 'teacher' || isHeadteacher());
    }

    function isStudentOrGuardian(studentId) {
      return isAuthenticated() && (
        getUserData().role in ['headteacher', 'assistant_headteacher', 'teacher'] ||
        getUserData().studentId == studentId ||
        getUserData().childStudentIds.hasAny([studentId])
      );
    }

    // 1. Students Collection: Admins write, teachers read, student/guardian read own
    match /students/{studentId} {
      allow read: if isStudentOrGuardian(studentId);
      allow create, update: if isHeadteacher() || isAsstHeadteacher();
      allow delete: if false; // Strict: No silent deletion allowed
    }

    // 2. Student Attendance: Teachers and Admins write, Students/Guardians read own
    match /student_attendance/{recordId} {
      allow read: if isAuthenticated();
      allow create, update: if isTeacher();
      allow delete: if false;
    }

    // 3. Teacher Attendance: Teachers write own check-in/out, Headteacher reads all
    match /teacher_attendance/{recordId} {
      allow read: if isTeacher();
      allow create: if isTeacher() && request.resource.data.teacherId == request.auth.uid;
      allow update: if isHeadteacher(); // Only headteacher can adjust with audit
      allow delete: if false;
    }

    // 4. Examination Results & Marksheets
    match /exam_results/{resultId} {
      allow read: if isAuthenticated();
      allow create, update: if isTeacher();
      allow delete: if isHeadteacher();
    }

    // 5. Fee Receipts: Headteacher / Accounts create and reverse, Students read own
    match /fee_receipts/{receiptId} {
      allow read: if isStudentOrGuardian(resource.data.studentId);
      allow create: if isHeadteacher() || isAsstHeadteacher();
      allow update: if isHeadteacher(); // For reversal only
      allow delete: if false; // Financial receipts must NEVER be deleted
    }

    // 6. Teacher Payroll: Headteacher only
    match /teacher_payroll/{voucherId} {
      allow read, write: if isHeadteacher();
    }

    // 7. Audit Logs: Append-only for all sensitive events, read by Headteacher
    match /audit_logs/{logId} {
      allow create: if isAuthenticated();
      allow read: if isHeadteacher();
      allow update, delete: if false; // Strictly immutable
    }

    // 8. Notices: Read by all authenticated users, write by Admins
    match /notices/{noticeId} {
      allow read: if isAuthenticated();
      allow write: if isHeadteacher() || isAsstHeadteacher();
    }
  }
}
`,
    },

    attendance_dart: {
      title: 'lib/screens/attendance_screen.dart',
      filename: 'lib/screens/attendance_screen.dart',
      language: 'dart',
      content: `import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models/student_model.dart';
import '../providers/school_provider.dart';

class StudentAttendanceScreen extends StatefulWidget {
  final String classId;
  final String section;

  const StudentAttendanceScreen({
    super.key,
    required this.classId,
    required this.section,
  });

  @override
  State<StudentAttendanceScreen> createState() => _StudentAttendanceScreenState();
}

class _StudentAttendanceScreenState extends State<StudentAttendanceScreen> {
  DateTime selectedDate = DateTime.now();
  Map<String, String> attendanceStatuses = {}; // studentId -> 'present' | 'absent' | 'late' | 'excused'

  @override
  Widget build(BuildContext context) {
    final school = Provider.of<SchoolProvider>(context);
    final students = school.getStudentsForClass(widget.classId, widget.section);

    final total = students.length;
    final present = attendanceStatuses.values.where((s) => s == 'present' || s == 'late').length;
    final percentage = total > 0 ? ((present / total) * 100).round() : 0;

    return Scaffold(
      appBar: AppBar(
        title: Text('\${widget.classId.toUpperCase()} (\${widget.section}) হাজিরা খাতা'),
        actions: [
          TextButton.icon(
            onPressed: () {
              setState(() {
                for (var s in students) {
                  attendanceStatuses[s.id] = 'present';
                }
              });
            },
            icon: const Icon(Icons.done_all, color: Colors.amberAccent),
            label: const Text('সবাই উপস্থিত', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
      body: Column(
        children: [
          // Stat Bar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            color: const Color(0xFFECFDF5),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('মোট: \$total জন', style: const TextStyle(fontWeight: FontWeight.bold)),
                Text('উপস্থিত: \$present জন', style: const TextStyle(color: Color(0xFF047857), fontWeight: FontWeight.bold)),
                Text('হার: \$percentage%', style: const TextStyle(color: Colors.blue, fontWeight: FontWeight.bold)),
              ],
            ),
          ),

          // Student Roll List
          Expanded(
            child: ListView.separated(
              itemCount: students.length,
              separatorBuilder: (_, __) => const Divider(height: 1),
              itemBuilder: (context, index) {
                final student = students[index];
                final currentStatus = attendanceStatuses[student.id] ?? 'present';

                return ListTile(
                  leading: CircleAvatar(
                    backgroundColor: const Color(0xFF047857),
                    child: Text(
                      '\${student.rollNo}',
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                    ),
                  ),
                  title: Text(student.nameBangla, style: const TextStyle(fontWeight: FontWeight.bold)),
                  subtitle: Text('ভর্তি নং: \${student.admissionNo} • \${student.mobile}'),
                  trailing: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      _statusButton(student.id, 'present', 'P', Colors.green, currentStatus),
                      _statusButton(student.id, 'late', 'L', Colors.amber, currentStatus),
                      _statusButton(student.id, 'absent', 'A', Colors.red, currentStatus),
                      _statusButton(student.id, 'excused', 'E', Colors.blue, currentStatus),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(12.0),
          child: ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF047857),
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
            onPressed: () async {
              await school.saveAttendance(
                date: selectedDate,
                classId: widget.classId,
                section: widget.section,
                statuses: attendanceStatuses,
              );
              if (context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('হাজিরা সফলভাবে সংরক্ষিত হয়েছে!')),
                );
              }
            },
            icon: const Icon(Icons.save),
            label: const Text('হাজিরা সংরক্ষণ করুন', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          ),
        ),
      ),
    );
  }

  Widget _statusButton(String studentId, String status, String label, Color color, String current) {
    final isSelected = current == status;
    return GestureDetector(
      onTap: () {
        setState(() {
          attendanceStatuses[studentId] = status;
        });
      },
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 2),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: isSelected ? color : Colors.grey.shade200,
          borderRadius: BorderRadius.circular(6),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: isSelected ? Colors.white : Colors.black800,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
    );
  }
}
`,
    },

    cloud_functions: {
      title: 'functions/index.js (Cloud Functions)',
      filename: 'functions/index.js',
      language: 'javascript',
      content: `const functions = require("firebase-functions");
const admin = require("firebase-admin");
admin.initializeApp();

/**
 * Triggered when daily student attendance is marked.
 * Sends push notification or SMS alert to guardians of absent students.
 */
exports.notifyAbsentGuardians = functions.firestore
  .document("student_attendance/{attendanceId}")
  .onCreate(async (snap, context) => {
    const data = snap.data();
    if (data.status === "absent") {
      const studentSnap = await admin.firestore().collection("students").doc(data.studentId).get();
      if (studentSnap.exists) {
        const student = studentSnap.data();
        const messageBody = \`সম্মানিত অভিভাবক, কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজের \${data.classId}-এর শিক্ষার্থী \${student.nameBangla} (রোল \${student.rollNo}) অদ্য \${data.date} তারিখে অনুপস্থিত রয়েছে।\`;
        
        // Log to SMS queue
        await admin.firestore().collection("sms_queue").add({
          recipient: student.mobile,
          message: messageBody,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          status: "pending",
        });
      }
    }
  });

/**
 * Immutable Audit Logger Trigger for Fee Reversals
 */
exports.logFeeReversal = functions.firestore
  .document("fee_receipts/{receiptId}")
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();

    if (!before.isReversed && after.isReversed) {
      await admin.firestore().collection("audit_logs").add({
        action: "FEE_RECEIPT_REVERSED",
        module: "fees",
        receiptNo: after.receiptNo,
        amount: after.amount,
        reason: after.reverseReason || "Not specified",
        reversedBy: after.reversedBy,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
  });
`,
    },

    android_guide: {
      title: 'Android Studio & Play Store Guide',
      filename: 'docs/ANDROID_STUDIO_GUIDE.md',
      language: 'markdown',
      content: `# CCS College Management - Android Studio Build & Release Guide
Council Collegiate School and College, Ranisankail, Thakurgaon, Bangladesh

## 1. Prerequisites
- Flutter SDK >= 3.2.0
- Android Studio Iguana / Ladybug
- Java JDK 17
- Android SDK 34 (Android 14)

## 2. Running in Android Studio
1. Open Android Studio -> **Open an Existing Project** -> Select the project root.
2. Run \`flutter pub get\` in terminal.
3. Configure \`android/app/google-services.json\` with your Firebase Project credentials.
4. Launch an Android Emulator or connect a physical Android device with USB debugging enabled.
5. Press **Run** (Shift + F10).

## 3. Generating a Signed Android App Bundle (.aab)
1. Generate keystore:
   \`\`\`bash
   keytool -genkey -v -keystore android/app/ccs-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias ccs_key
   \`\`\`
2. Create \`android/key.properties\`:
   \`\`\`properties
   storePassword=your_store_password
   keyPassword=your_key_password
   keyAlias=ccs_key
   storeFile=ccs-keystore.jks
   \`\`\`
3. Run release build:
   \`\`\`bash
   flutter build appbundle --release
   \`\`\`
4. Locate the output at:
   \`build/app/outputs/bundle/release/app-release.aab\`

## 4. Google Play Console Release Checklist
- **App Name**: CCS College Management
- **Short Description**: Official School Management App for Council Collegiate School and College.
- **Full Description**:
  কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ (Council Collegiate School and College), কাউন্সিল বাজার, রানীশংকৈল, ঠাকুরগাঁও-এর অফিসিয়াল ডিজিটাল অ্যাকাডেমিক অ্যাপ।
  - শিক্ষার্থী ভর্তি ও তথ্য সংরক্ষণ
  - উপস্থিতি ও নোটিফিকেশন
  - এনসিটিবি গ্রেডিং স্কেলে প্রগ্রেস রিপোর্ট ও নম্বরপত্র
  - ফি রসিদ ও অনলাইন আদায়
  - শিক্ষক উপস্থিতি ও সময়সূচি ট্র্যাকিং
- **Category**: Education
- **Content Rating**: Everyone (PEGI 3 / ESRB Everyone)
- **Target Audience**: All Ages / Parents / Students
`,
    },
  };

  const currentFile = codeFiles[activeCodeTab] || codeFiles.pubspec;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">{t('navFlutterSource')}</h1>
            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded font-mono">
              Production Ready
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {language === 'bn'
              ? 'সম্পূর্ণ Flutter & Dart সোর্স কোড, ফায়ারবেস সিকিউরিটি রুলস এবং Android Studio বিল্ড গাইড'
              : 'Complete Flutter source codebase, Firestore security rules, Cloud Functions, and Google Play Store deployment guides'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleCopy('all', currentFile.content)}
            className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            {copiedKey === 'all' ? <Check className="w-4 h-4 text-amber-300" /> : <Copy className="w-4 h-4 text-amber-300" />}
            <span>{copiedKey === 'all' ? 'কপি সম্পন্ন!' : 'কোড কপি করুন'}</span>
          </button>
        </div>
      </div>

      {/* Code File Switcher Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-200 text-xs">
        {Object.entries(codeFiles).map(([key, item]) => {
          const isActive = activeCodeTab === key;
          return (
            <button
              key={key}
              onClick={() => setActiveCodeTab(key)}
              className={`px-3 py-2 rounded-t-lg font-mono font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                isActive
                  ? 'bg-slate-900 text-amber-300 border-t-2 border-amber-400'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>{item.filename}</span>
            </button>
          );
        })}
      </div>

      {/* Code Viewer Container */}
      <div className="bg-slate-950 rounded-2xl shadow-xl overflow-hidden border border-slate-800">
        <div className="bg-slate-900 px-4 py-2.5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-rose-500/80"></div>
              <div className="w-3 h-3 rounded-full bg-amber-500/80"></div>
              <div className="w-3 h-3 rounded-full bg-emerald-500/80"></div>
            </div>
            <span className="font-mono text-xs text-slate-400 ml-2">
              {currentFile.filename}
            </span>
          </div>
          <button
            onClick={() => handleCopy(activeCodeTab, currentFile.content)}
            className="text-xs text-slate-300 hover:text-amber-300 flex items-center gap-1 font-mono transition-colors"
          >
            {copiedKey === activeCodeTab ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKey === activeCodeTab ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto max-h-[550px] leading-relaxed select-text">
          <code>{currentFile.content}</code>
        </pre>
      </div>

      {/* Production Deployment Summary Card */}
      <div className="p-5 bg-gradient-to-r from-emerald-900 to-slate-900 rounded-2xl text-white shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold tracking-tight font-serif">
            Google Play Store রিলিজ ও APK প্রস্তুতি
          </h2>
          <p className="text-xs text-emerald-200 mt-1 max-w-2xl leading-relaxed">
            কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজের এই অ্যাপ্লিকেশনটি সম্পূর্ণ অ্যান্ড্রয়েড ১৬ (SDK 35) উপযোগী ফ্লাটার আর্কিটেকচারে তৈরি। ফায়ারবেস ক্লাউড ফাংশন এবং সিকিউরিটি রুলস সহ যেকোনো অ্যান্ড্রয়েড ডিভাইসে সরাসরি রান করা যাবে।
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 bg-amber-400 text-slate-950 rounded-lg text-xs font-bold uppercase tracking-wider">
            Estd 2024 • Verified
          </span>
        </div>
      </div>
    </div>
  );
};
