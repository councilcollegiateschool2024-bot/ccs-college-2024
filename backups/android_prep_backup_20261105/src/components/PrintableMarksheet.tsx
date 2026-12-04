import React from 'react';
import { StudentResult, SubjectConfig, Student } from '../types';
import { useSchool } from '../context/SchoolContext';
import { OfficialLogo } from './OfficialLogo';
import { SchoolHeader } from './SchoolHeader';
import { Printer, X, Award, CheckCircle, AlertTriangle, Download, Eye } from 'lucide-react';

interface PrintableMarksheetProps {
  result: StudentResult;
  student?: Student;
  subjects: SubjectConfig[];
  examName: string;
  onClose: () => void;
}

export const PrintableMarksheet: React.FC<PrintableMarksheetProps> = ({
  result,
  student,
  subjects,
  examName,
  onClose,
}) => {
  const { schoolInfo } = useSchool();

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadTranscript = () => {
    // Generate standalone printable HTML transcript
    const htmlContent = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8">
  <title>Marksheet - ${result.studentNameEnglish} (${result.rollNo})</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Hind Siliguri', sans-serif; margin: 20px; color: #0f172a; }
    .header { text-align: center; border-bottom: 2px solid #064e3b; padding-bottom: 12px; margin-bottom: 16px; }
    .school-name-bn { font-size: 22px; font-weight: bold; color: #064e3b; }
    .school-name-en { font-size: 14px; font-weight: 600; color: #334155; }
    .meta { font-size: 11px; color: #475569; margin-top: 4px; }
    .title { font-size: 16px; font-weight: bold; margin-top: 10px; color: #0f172a; text-decoration: underline; }
    .grid { display: flex; justify-content: space-between; margin-bottom: 14px; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: center; }
    th { background: #064e3b; color: white; }
    .summary-box { display: flex; justify-content: space-around; background: #f0fdf4; border: 2px solid #064e3b; padding: 10px; margin: 16px 0; border-radius: 8px; font-size: 13px; font-weight: bold; }
    .signatures { display: flex; justify-content: space-between; margin-top: 48px; text-align: center; font-size: 11px; page-break-inside: avoid; }
    .sig-line { width: 140px; border-top: 1px solid #334155; margin: 0 auto 4px auto; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="school-name-bn">${schoolInfo.nameBangla}</div>
    <div class="school-name-en">${schoolInfo.nameEnglish}</div>
    <div class="meta">School Code: ${schoolInfo.schoolCode} • EMIS: ${schoolInfo.emisCode} • Rani Sankail, Thakurgaon</div>
    <div class="title">একাডেমিক প্রগ্রেস রিপোর্ট ও নম্বরপত্র (ACADEMIC TRANSCRIPT)</div>
    <div style="font-size: 12px; margin-top: 2px; color: #064e3b; font-weight: bold;">${examName} (সেশন: ${result.session})</div>
  </div>

  <div class="grid">
    <div>
      <div><b>শিক্ষার্থীর নাম:</b> ${result.studentNameBangla} (${result.studentNameEnglish})</div>
      <div><b>শ্রেণি:</b> ${result.classId.replace('class_', 'Class ')} | <b>শাখা:</b> ${result.section} | <b>রোল নং:</b> ${result.rollNo}</div>
    </div>
    <div style="text-align: right;">
      <div><b>ভর্তি নম্বর:</b> ${student?.admissionNo || 'CCS-2024-001'}</div>
      <div><b>পিতার নাম:</b> ${student?.fatherName || 'মোঃ আনোয়ার হোসেন'}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>কোড</th>
        <th style="text-align: left;">বিষয় (Subject Name)</th>
        <th>পূর্ণমান</th>
        <th>সৃজনশীল</th>
        <th>এমসিকিউ</th>
        <th>ব্যবহারিক</th>
        <th>ধারাবাহিক</th>
        <th>মৌখিক</th>
        <th>মোট প্রাপ্ত</th>
        <th>গ্রেড</th>
        <th>জিপিএ</th>
      </tr>
    </thead>
    <tbody>
      ${subjects.map((sub) => {
        const m = result.subjectMarks[sub.id];
        if (!m) return '';
        return `<tr>
          <td>${sub.code}</td>
          <td style="text-align: left;">${sub.nameBangla} (${sub.nameEnglish})</td>
          <td>${sub.fullMarks}</td>
          <td>${m.cq ?? '-'}</td>
          <td>${m.mcq ?? '-'}</td>
          <td>${m.practical ?? '-'}</td>
          <td>${m.continuousAssessment ?? '-'}</td>
          <td>${m.oral ?? '-'}</td>
          <td><b>${m.total}</b></td>
          <td style="font-weight: bold; color: ${m.grade === 'F' ? '#e11d48' : '#064e3b'}">${m.grade}</td>
          <td>${m.gpa.toFixed(2)}</td>
        </tr>`;
      }).join('')}
    </tbody>
  </table>

  <div class="summary-box">
    <div>মোট প্রাপ্ত নম্বর: ${result.totalMarks}</div>
    <div>জিপিএ (GPA): ${result.gpa.toFixed(2)}</div>
    <div>গ্রেড: ${result.grade}</div>
    <div>ফলাফল: ${result.passStatus ? 'উত্তীর্ণ (Pass)' : 'অনুত্তীর্ণ (Fail)'}</div>
    <div>মেধাক্রম: ${result.meritPosition ? `${result.meritPosition}ম` : '—'}</div>
  </div>

  <div style="font-size: 11px; padding: 8px; background: #f8fafc; border: 1px solid #e2e8f0; margin-bottom: 24px; border-radius: 6px;">
    <b>শিক্ষকের মন্তব্য:</b> <i>${result.remarks || 'নিয়মানুবর্তিতা ও অধ্যবসায় প্রশংসনীয়।'}</i>
  </div>

  <div class="signatures">
    <div>
      <div class="sig-line"></div>
      <div>শ্রেণি শিক্ষকের স্বাক্ষর</div>
    </div>
    <div>
      <div style="font-weight: bold; color: #064e3b; margin-bottom: 4px;">অফিসিয়াল সিল</div>
      <div>Council Collegiate School</div>
    </div>
    <div>
      <div style="font-weight: bold;">${schoolInfo.headteacherNameEnglish}</div>
      <div class="sig-line"></div>
      <div>প্রধান শিক্ষক (Headteacher)</div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Marksheet_${result.studentNameEnglish.replace(/\s+/g, '_')}_Roll_${result.rollNo}.html`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-2 sm:p-4 md:p-6 overflow-y-auto min-h-screen">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full my-4 sm:my-8 p-4 sm:p-6 md:p-8 printable-area relative border border-slate-200">
        {/* Controls (Hidden in Print) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-slate-200 gap-3 no-print">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-800" />
            <span className="text-base sm:text-lg font-bold text-slate-900">
              অফিসিয়াল নম্বরপত্র প্রিভিউ • Official Marksheet Preview
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleDownloadTranscript}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold flex items-center gap-1.5 shadow-2xs transition-colors text-xs border border-slate-200"
              title="এইচটিএমএল হিসেবে ডাউনলোড করুন"
            >
              <Download className="w-4 h-4 text-emerald-800" />
              <span>ডাউনলোড (HTML)</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center gap-2 shadow-xs transition-colors text-xs"
            >
              <Printer className="w-4 h-4" />
              <span>মুদ্রণ (Print / PDF)</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Marksheet Body (BUG FIX 3: No overflow-hidden clipping) */}
        <div className="border-2 sm:border-4 border-emerald-900 p-4 sm:p-6 md:p-8 rounded-xl relative bg-white space-y-4">
          {/* Subtle Watermark Logo */}
          <div className="absolute inset-0 flex items-center justify-center opacity-[0.035] pointer-events-none">
            <OfficialLogo size={420} />
          </div>

          {/* School Header */}
          <SchoolHeader
            variant="document"
            logoSize={68}
            title="একাডেমিক প্রগ্রেস রিপোর্ট ও নম্বরপত্র • ACADEMIC TRANSCRIPT"
            subtitle={`${examName} (সেশন: ${result.session})`}
          />

          {/* Student Info & Grading Scale Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4">
            {/* Student Particulars */}
            <div className="md:col-span-2 border border-slate-300 rounded p-3 text-xs bg-slate-50/60 space-y-1.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-500">শিক্ষার্থীর নাম (Bangla): </span>
                  <span className="font-bold text-slate-900">{result.studentNameBangla}</span>
                </div>
                <div>
                  <span className="text-slate-500">Name (English): </span>
                  <span className="font-bold text-slate-900">{result.studentNameEnglish}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200">
                <div>
                  <span className="text-slate-500">শ্রেণি (Class): </span>
                  <span className="font-bold text-slate-900">{result.classId.replace('class_', 'Class ')}</span>
                </div>
                <div>
                  <span className="text-slate-500">শাখা (Section): </span>
                  <span className="font-bold text-slate-900">{result.section}</span>
                </div>
                <div>
                  <span className="text-slate-500">রোল (Roll): </span>
                  <span className="font-bold text-slate-900 font-mono text-sm">{result.rollNo}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200">
                <div>
                  <span className="text-slate-500">ভর্তি নম্বর (Adm No): </span>
                  <span className="font-bold text-slate-900 font-mono">
                    {student?.admissionNo || 'CCS-2024-001'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">পিতার নাম (Father): </span>
                  <span className="font-medium text-slate-800">
                    {student?.fatherName || 'মোঃ আনোয়ার হোসেন'}
                  </span>
                </div>
              </div>
            </div>

            {/* NCTB Standard Grading Scale Table */}
            <div className="border border-slate-300 rounded p-2 text-[10px] bg-slate-50/40">
              <div className="text-center font-bold text-emerald-950 mb-1 border-b pb-0.5">
                গ্রেডিং স্কেল (GRADING SCALE)
              </div>
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr className="bg-slate-200 text-slate-700 font-semibold">
                    <th className="py-0.5 border">নম্বর</th>
                    <th className="py-0.5 border">গ্রেড</th>
                    <th className="py-0.5 border">জিপিএ</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td className="border py-0.5">৮০ - ১০০</td><td className="border font-bold">A+</td><td className="border">5.00</td></tr>
                  <tr><td className="border py-0.5">৭০ - ৭৯</td><td className="border font-bold">A</td><td className="border">4.00</td></tr>
                  <tr><td className="border py-0.5">৬০ - ৬৯</td><td className="border font-bold">A-</td><td className="border">3.50</td></tr>
                  <tr><td className="border py-0.5">৫০ - ৫৯</td><td className="border font-bold">B</td><td className="border">3.00</td></tr>
                  <tr><td className="border py-0.5">৪০ - ৪৯</td><td className="border font-bold">C</td><td className="border">2.00</td></tr>
                  <tr><td className="border py-0.5">৩৩ - ৩৯</td><td className="border font-bold">D</td><td className="border">1.00</td></tr>
                  <tr className="text-rose-700"><td className="border py-0.5">০০ - ৩২</td><td className="border font-bold">F</td><td className="border">0.00</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Marks Tabulation Table - Responsive & Scrollable on Mobile */}
          <div className="overflow-x-auto my-4 pb-1">
            <table className="w-full text-xs border border-collapse border-slate-300 min-w-[580px] print:min-w-0">
              <thead>
                <tr className="bg-emerald-900 text-white text-center">
                  <th className="border border-emerald-800 p-2 text-left w-10">কোড</th>
                  <th className="border border-emerald-800 p-2 text-left">বিষয় (Subject Name)</th>
                  <th className="border border-emerald-800 p-2 w-14">পূর্ণমান</th>
                  <th className="border border-emerald-800 p-2 w-14">সৃজনশীল/CQ</th>
                  <th className="border border-emerald-800 p-2 w-14">নৈর্ব্যক্তিক/MCQ</th>
                  <th className="border border-emerald-800 p-2 w-14">ব্যবহারিক/PR</th>
                  <th className="border border-emerald-800 p-2 w-14">ধারাবাহিক/CA</th>
                  <th className="border border-emerald-800 p-2 w-14">মৌখিক/Viva</th>
                  <th className="border border-emerald-800 p-2 w-16">মোট প্রাপ্ত</th>
                  <th className="border border-emerald-800 p-2 w-14">গ্রেড</th>
                  <th className="border border-emerald-800 p-2 w-14">জিপিএ</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((sub) => {
                  const marks = result.subjectMarks[sub.id];
                  if (!marks) return null;
                  const isFail = marks.grade === 'F';

                  return (
                    <tr key={sub.id} className="text-center border-b border-slate-200 hover:bg-slate-50">
                      <td className="border border-slate-300 p-2 text-left font-mono text-slate-500">
                        {sub.code}
                      </td>
                      <td className="border border-slate-300 p-2 text-left font-medium text-slate-900">
                        {sub.nameBangla} <span className="text-[11px] text-slate-500">({sub.nameEnglish})</span>
                      </td>
                      <td className="border border-slate-300 p-2 font-mono text-slate-700">{sub.fullMarks}</td>
                      <td className="border border-slate-300 p-2 font-mono">{marks.cq ?? '-'}</td>
                      <td className="border border-slate-300 p-2 font-mono">{marks.mcq ?? '-'}</td>
                      <td className="border border-slate-300 p-2 font-mono">{marks.practical ?? '-'}</td>
                      <td className="border border-slate-300 p-2 font-mono">{marks.continuousAssessment ?? '-'}</td>
                      <td className="border border-slate-300 p-2 font-mono">{marks.oral ?? '-'}</td>
                      <td className="border border-slate-300 p-2 font-mono font-bold text-slate-900">
                        {marks.total}
                      </td>
                      <td className={`border border-slate-300 p-2 font-bold ${isFail ? 'text-rose-600' : 'text-emerald-800'}`}>
                        {marks.grade}
                      </td>
                      <td className={`border border-slate-300 p-2 font-mono font-semibold ${isFail ? 'text-rose-600' : 'text-slate-800'}`}>
                        {marks.gpa.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Result Summary Bar - Unclipped & Break-avoid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3 bg-emerald-50/70 border-2 border-emerald-800 rounded-lg text-center mb-4 break-inside-avoid print:break-inside-avoid">
            <div>
              <span className="text-xs text-slate-600 block">মোট প্রাপ্ত নম্বর (Total Marks)</span>
              <span className="text-xl font-bold font-mono text-slate-900">{result.totalMarks}</span>
            </div>
            <div>
              <span className="text-xs text-slate-600 block">গ্রেড পয়েন্ট (GPA)</span>
              <span className="text-xl font-black font-mono text-emerald-800">{result.gpa.toFixed(2)}</span>
            </div>
            <div>
              <span className="text-xs text-slate-600 block">অর্জিত লেটার গ্রেড (Grade)</span>
              <span className={`text-xl font-black ${result.grade === 'F' ? 'text-rose-600' : 'text-emerald-800'}`}>
                {result.grade}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-600 block">শ্রেণি মেধা স্থান (Merit Position)</span>
              <span className="text-xl font-bold text-amber-700">
                {result.meritPosition ? `${result.meritPosition}ম (${result.meritPosition})` : '—'}
              </span>
            </div>
          </div>

          {/* Remarks & Conduct */}
          <div className="text-xs text-slate-700 p-3 bg-slate-50 border border-slate-200 rounded mb-6 break-inside-avoid print:break-inside-avoid">
            <span className="font-bold text-slate-900">শিক্ষকের মন্তব্য (Remarks): </span>
            <span className="italic">{result.remarks || 'সততা, নিয়মানুবর্তিতা ও অধ্যবসায় সন্তোষজনক।'}</span>
          </div>

          {/* Signatures & Seal - Guaranteed Visible & Break-avoid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 sm:pt-10 text-center items-end border-t border-dashed border-slate-300 break-inside-avoid print:break-inside-avoid">
            <div>
              <div className="w-36 border-t border-slate-700 mx-auto"></div>
              <span className="text-xs font-semibold text-slate-700 block mt-1">শ্রেণি শিক্ষকের স্বাক্ষর</span>
              <span className="text-[10px] text-slate-500">Class Teacher</span>
            </div>

            <div className="relative text-center my-2 sm:my-0">
              {/* Official Seal using actual logo */}
              <div className="w-16 h-16 mx-auto mb-1 flex items-center justify-center">
                <OfficialLogo size={58} />
              </div>
              <span className="text-[10px] text-emerald-950 font-bold block">অফিসিয়াল সিল • SEAL</span>
            </div>

            <div>
              <div className="font-bold text-xs text-slate-900">{schoolInfo.headteacherNameEnglish} ({schoolInfo.headteacherNameBangla})</div>
              <div className="text-[10px] text-slate-600">প্রধান শিক্ষক / Headteacher</div>
              <div className="w-36 border-t border-slate-700 mx-auto mt-0.5"></div>
              <span className="text-xs font-semibold text-slate-700 block mt-1">প্রধান শিক্ষকের স্বাক্ষর</span>
              <span className="text-[10px] text-slate-500">{schoolInfo.nameBangla}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
