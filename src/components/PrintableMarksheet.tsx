import React from 'react';
import { StudentResult, SubjectConfig, Student } from '../types';
import { useSchool } from '../context/SchoolContext';
import { getClassNameLocalized, getSectionNameLocalized } from '../data/translations';
import { localizeDigits } from '../utils/dateUtils';
import { OfficialLogo } from './OfficialLogo';
import { SchoolHeader } from './SchoolHeader';
import { UserAvatar } from './common/UserAvatar';
import { HeadteacherSignatureBlock } from './common/HeadteacherSignatureBlock';
import { Printer, X, Award, Download } from 'lucide-react';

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
  const {
    schoolInfo,
    studentPhotos,
    language,
    pickLang,
    formatNumLoc,
    localizeDigits: _ignored,
  } = { ...useSchool(), localizeDigits };

  const studentDisplayName = pickLang(result.studentNameBangla, result.studentNameEnglish);
  const classLabel = getClassNameLocalized(result.classId, language);
  const sectionLabel = getSectionNameLocalized(result.section, language);
  const fatherDisplay = student?.fatherName || '—';
  const headteacherDisplay = pickLang(
    schoolInfo.headteacherNameBangla,
    schoolInfo.headteacherNameEnglish
  );
  const schoolDisplayName = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);
  const schoolDisplayAddress = pickLang(schoolInfo.addressBangla, schoolInfo.addressEnglish);

  const photoSrc = studentPhotos[result.studentId] || student?.photoUrl || '';

  const formatMerit = (pos?: number) => {
    if (!pos) return '—';
    if (language === 'bn') return `${formatNumLoc(pos)}ম`;
    const mod100 = pos % 100;
    let suffix = 'th';
    if (mod100 < 11 || mod100 > 13) {
      if (pos % 10 === 1) suffix = 'st';
      else if (pos % 10 === 2) suffix = 'nd';
      else if (pos % 10 === 3) suffix = 'rd';
    }
    return `${pos}${suffix}`;
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadTranscript = () => {
    const htmlContent = `<!DOCTYPE html>
<html lang="${language}">
<head>
  <meta charset="UTF-8">
  <title>${pickLang('নম্বরপত্র', 'Marksheet')} - ${studentDisplayName} (${result.rollNo})</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Hind Siliguri', sans-serif; margin: 20px; color: #0f172a; }
    .header { text-align: center; border-bottom: 2px solid #064e3b; padding-bottom: 12px; margin-bottom: 16px; }
    .school-name { font-size: 22px; font-weight: bold; color: #064e3b; }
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
    <div class="school-name">${schoolDisplayName}</div>
    <div class="meta">${pickLang('স্কুল কোড', 'School Code')}: ${localizeDigits(schoolInfo.schoolCode, language)} • EMIS: ${localizeDigits(schoolInfo.emisCode, language)} • ${schoolDisplayAddress}</div>
    <div class="title">${pickLang('একাডেমিক প্রগ্রেস রিপোর্ট ও নম্বরপত্র', 'Academic Progress Report & Marksheet')}</div>
    <div style="font-size: 12px; margin-top: 2px; color: #064e3b; font-weight: bold;">${examName} (${pickLang('সেশন', 'Session')}: ${localizeDigits(result.session, language)})</div>
  </div>

  <div class="grid">
    <div style="display: flex; align-items: center; gap: 12px;">
      ${photoSrc ? `<img src="${photoSrc}" style="width: 55px; height: 68px; object-fit: cover; border: 1.5px solid #064e3b; border-radius: 4px;" alt="${studentDisplayName}" />` : ''}
      <div>
        <div><b>${pickLang('শিক্ষার্থীর নাম', 'Student Name')}:</b> ${studentDisplayName}</div>
        <div><b>${pickLang('শ্রেণি', 'Class')}:</b> ${classLabel} | <b>${pickLang('শাখা', 'Section')}:</b> ${sectionLabel} | <b>${pickLang('রোল নং', 'Roll No')}:</b> ${formatNumLoc(result.rollNo)}</div>
      </div>
    </div>
    <div style="text-align: right;">
      <div><b>${pickLang('ভর্তি নম্বর', 'Admission No')}:</b> ${localizeDigits(student?.admissionNo || '—', language)}</div>
      <div><b>${pickLang('পিতার নাম', "Father's Name")}:</b> ${fatherDisplay}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>${pickLang('কোড', 'Code')}</th>
        <th style="text-align: left;">${pickLang('বিষয়', 'Subject Name')}</th>
        <th>${pickLang('পূর্ণমান', 'Full Marks')}</th>
        <th>${pickLang('সৃজনশীল', 'Written')}</th>
        <th>${pickLang('নৈর্ব্যক্তিক', 'MCQ')}</th>
        <th>${pickLang('ব্যবহারিক', 'Practical')}</th>
        <th>${pickLang('ধারাবাহিক', 'CA')}</th>
        <th>${pickLang('মৌখিক', 'Viva')}</th>
        <th>${pickLang('মোট প্রাপ্ত', 'Total')}</th>
        <th>${pickLang('গ্রেড', 'Grade')}</th>
        <th>GPA</th>
      </tr>
    </thead>
    <tbody>
      ${subjects
        .map((sub) => {
          const m = result.subjectMarks[sub.id];
          if (!m) return '';
          return `<tr>
          <td>${localizeDigits(sub.code, language)}</td>
          <td style="text-align: left;">${pickLang(sub.nameBangla, sub.nameEnglish)}</td>
          <td>${formatNumLoc(m.fullMarks !== undefined ? m.fullMarks : sub.fullMarks)}</td>
          <td>${m.cq !== undefined ? formatNumLoc(m.cq) : '-'}</td>
          <td>${m.mcq !== undefined ? formatNumLoc(m.mcq) : '-'}</td>
          <td>${m.practical !== undefined ? formatNumLoc(m.practical) : '-'}</td>
          <td>${m.continuousAssessment !== undefined ? formatNumLoc(m.continuousAssessment) : '-'}</td>
          <td>${m.oral !== undefined ? formatNumLoc(m.oral) : '-'}</td>
          <td><b>${formatNumLoc(m.total)}</b></td>
          <td style="font-weight: bold; color: ${m.grade === 'F' ? '#e11d48' : '#064e3b'}">${m.grade}</td>
          <td>${formatNumLoc(m.gpa, 2)}</td>
        </tr>`;
        })
        .join('')}
    </tbody>
  </table>

  <div class="summary-box">
    <div>${pickLang('মোট প্রাপ্ত নম্বর', 'Total Marks')}: ${formatNumLoc(result.totalMarks)}</div>
    <div>GPA: ${formatNumLoc(result.gpa, 2)}</div>
    <div>${pickLang('গ্রেড', 'Grade')}: ${result.grade}</div>
    <div>${pickLang('ফলাফল', 'Result')}: ${result.passStatus ? pickLang('উত্তীর্ণ', 'Pass') : pickLang('অনুত্তীর্ণ', 'Fail')}</div>
    <div>${pickLang('মেধাক্রম', 'Merit Position')}: ${formatMerit(result.meritPosition)}</div>
  </div>

  <div style="font-size: 11px; padding: 8px; background: #f8fafc; border: 1px solid #e2e8f0; margin-bottom: 24px; border-radius: 6px;">
    <b>${pickLang('শিক্ষকের মন্তব্য', "Teacher's Remarks")}:</b> <i>${result.remarks || pickLang('নিয়মানুবর্তিতা ও অধ্যবসায় প্রশংসনীয়।', 'Discipline and academic effort are commendable.')}</i>
  </div>

  <div class="signatures">
    <div>
      <div style="height: 46px;"></div>
      <div class="sig-line"></div>
      <div>${pickLang('শ্রেণি শিক্ষকের স্বাক্ষর', 'Class Teacher Signature')}</div>
    </div>
    <div>
      <div style="font-weight: bold; color: #064e3b; margin-bottom: 4px;">${pickLang('প্রাতিষ্ঠানিক সিল', 'Institutional Seal')}</div>
      <div>${schoolDisplayName}</div>
    </div>
    <div>
      <div style="height: 46px; display: flex; align-items: flex-end; justify-content: center; margin-bottom: 4px;">
        ${
          schoolInfo.headteacherSignatureUrl &&
          schoolInfo.headteacherSignatureUrl.startsWith('data:image/')
            ? `<img src="${schoolInfo.headteacherSignatureUrl}" alt="Headteacher Signature" style="max-height: 42px; max-width: 150px; object-fit: contain;" />`
            : ''
        }
      </div>
      <div class="sig-line"></div>
      <div style="font-weight: bold;">${headteacherDisplay}</div>
      <div>${pickLang('প্রধান শিক্ষক', 'Headteacher')}</div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `Marksheet_${result.studentNameEnglish.replace(/\s+/g, '_')}_Roll_${result.rollNo}.html`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const gradingScaleRows = [
    { range: '80 - 100', rangeBn: '৮০ - ১০০', grade: 'A+', gpa: '5.00', gpaBn: '৫.০০' },
    { range: '70 - 79', rangeBn: '৭০ - ৭৯', grade: 'A', gpa: '4.00', gpaBn: '৪.০০' },
    { range: '60 - 69', rangeBn: '৬০ - ৬৯', grade: 'A-', gpa: '3.50', gpaBn: '৩.৫০' },
    { range: '50 - 59', rangeBn: '৫০ - ৫৯', grade: 'B', gpa: '3.00', gpaBn: '৩.০০' },
    { range: '40 - 49', rangeBn: '৪০ - ৪৯', grade: 'C', gpa: '2.00', gpaBn: '২.০০' },
    { range: '33 - 39', rangeBn: '৩৩ - ৩৯', grade: 'D', gpa: '1.00', gpaBn: '১.০০' },
    { range: '00 - 32', rangeBn: '০০ - ৩২', grade: 'F', gpa: '0.00', gpaBn: '০.০০', isFail: true },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-2 sm:p-4 md:p-6 overflow-y-auto min-h-screen">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full my-4 sm:my-8 p-4 sm:p-6 md:p-8 printable-area relative border border-slate-200">
        {/* Controls (Hidden in Print) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-slate-200 gap-3 no-print">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-800" />
            <span className="text-base sm:text-lg font-bold text-slate-900">
              {pickLang('অফিসিয়াল নম্বরপত্র প্রিভিউ', 'Official Marksheet Preview')}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleDownloadTranscript}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold flex items-center gap-1.5 shadow-2xs transition-colors text-xs border border-slate-200"
              title={pickLang('এইচটিএমএল হিসেবে ডাউনলোড করুন', 'Download as HTML')}
            >
              <Download className="w-4 h-4 text-emerald-800" />
              <span>{pickLang('HTML ডাউনলোড', 'Download HTML')}</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold flex items-center gap-2 shadow-xs transition-colors text-xs"
            >
              <Printer className="w-4 h-4" />
              <span>{pickLang('প্রিন্ট / PDF', 'Print / PDF')}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors"
              aria-label={pickLang('বন্ধ করুন', 'Close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Marksheet Body */}
        <div className="border-2 sm:border-4 border-emerald-900 p-4 sm:p-6 md:p-8 rounded-xl relative bg-white space-y-4">
          {/* Subtle Watermark Logo */}
          <div className="absolute inset-0 flex items-center justify-center opacity-[0.035] pointer-events-none">
            <OfficialLogo size={420} />
          </div>

          {/* School Header */}
          <SchoolHeader
            variant="document"
            logoSize={68}
            title={pickLang(
              'একাডেমিক প্রগ্রেস রিপোর্ট ও নম্বরপত্র',
              'Academic Progress Report & Marksheet'
            )}
            subtitle={`${examName} (${pickLang('সেশন', 'Session')}: ${localizeDigits(result.session, language)})`}
          />

          {/* Student Info & Grading Scale Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4">
            {/* Student Particulars with Passport Photo */}
            <div className="md:col-span-2 border border-slate-300 rounded p-3 text-xs bg-slate-50/60 flex items-start gap-3">
              <div className="flex-shrink-0 pt-0.5">
                <UserAvatar
                  type="student"
                  id={result.studentId}
                  name={studentDisplayName}
                  size="lg"
                />
              </div>
              <div className="flex-1 space-y-1.5 min-w-0">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span className="text-slate-500">
                      {pickLang('শিক্ষার্থীর নাম:', 'Student Name:')}{' '}
                    </span>
                    <span className="font-bold text-slate-900">{studentDisplayName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">
                      {pickLang('স্টুডেন্ট আইডি:', 'Student ID:')}{' '}
                    </span>
                    <span className="font-bold text-slate-900 font-mono">
                      {localizeDigits(student?.admissionNo || '—', language)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200">
                  <div>
                    <span className="text-slate-500">{pickLang('শ্রেণি:', 'Class:')} </span>
                    <span className="font-bold text-slate-900">{classLabel}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">{pickLang('শাখা:', 'Section:')} </span>
                    <span className="font-bold text-slate-900">{sectionLabel}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">{pickLang('রোল:', 'Roll:')} </span>
                    <span className="font-bold text-slate-900 font-mono text-sm">
                      {formatNumLoc(result.rollNo)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-200">
                  <div>
                    <span className="text-slate-500">
                      {pickLang('পিতার নাম:', "Father's Name:")}{' '}
                    </span>
                    <span className="font-medium text-slate-800">{fatherDisplay}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">
                      {pickLang('মাতার নাম:', "Mother's Name:")}{' '}
                    </span>
                    <span className="font-medium text-slate-800">
                      {student?.motherName || '—'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* NCTB Standard Grading Scale Table */}
            <div className="border border-slate-300 rounded p-2 text-[10px] bg-slate-50/40">
              <div className="text-center font-bold text-emerald-950 mb-1 border-b pb-0.5">
                {pickLang('গ্রেডিং স্কেল', 'Grading Scale')}
              </div>
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr className="bg-slate-200 text-slate-700 font-semibold">
                    <th className="py-0.5 border">{pickLang('নম্বর', 'Marks')}</th>
                    <th className="py-0.5 border">{pickLang('গ্রেড', 'Grade')}</th>
                    <th className="py-0.5 border">GPA</th>
                  </tr>
                </thead>
                <tbody>
                  {gradingScaleRows.map((row) => (
                    <tr key={row.grade} className={row.isFail ? 'text-rose-700' : ''}>
                      <td className="border py-0.5">{language === 'bn' ? row.rangeBn : row.range}</td>
                      <td className="border font-bold">{row.grade}</td>
                      <td className="border">{language === 'bn' ? row.gpaBn : row.gpa}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Marks Tabulation Table */}
          <div className="overflow-x-auto my-4 pb-1">
            <table className="w-full text-xs border border-collapse border-slate-300 min-w-[580px] print:min-w-0">
              <thead>
                <tr className="bg-emerald-900 text-white text-center">
                  <th className="border border-emerald-800 p-2 text-left w-10">
                    {pickLang('কোড', 'Code')}
                  </th>
                  <th className="border border-emerald-800 p-2 text-left">
                    {pickLang('বিষয়', 'Subject Name')}
                  </th>
                  <th className="border border-emerald-800 p-2 w-14">
                    {pickLang('পূর্ণমান', 'Full')}
                  </th>
                  <th className="border border-emerald-800 p-2 w-14">
                    {pickLang('সৃজনশীল', 'CQ')}
                  </th>
                  <th className="border border-emerald-800 p-2 w-14">
                    {pickLang('নৈর্ব্যক্তিক', 'MCQ')}
                  </th>
                  <th className="border border-emerald-800 p-2 w-14">
                    {pickLang('ব্যবহারিক', 'Practical')}
                  </th>
                  <th className="border border-emerald-800 p-2 w-14">
                    {pickLang('ধারাবাহিক', 'CA')}
                  </th>
                  <th className="border border-emerald-800 p-2 w-14">
                    {pickLang('মৌখিক', 'Viva')}
                  </th>
                  <th className="border border-emerald-800 p-2 w-16">
                    {pickLang('মোট প্রাপ্ত', 'Total')}
                  </th>
                  <th className="border border-emerald-800 p-2 w-14">
                    {pickLang('গ্রেড', 'Grade')}
                  </th>
                  <th className="border border-emerald-800 p-2 w-14">GPA</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((sub) => {
                  const marks = result.subjectMarks[sub.id];
                  if (!marks) return null;
                  const isFail = marks.grade === 'F';

                  return (
                    <tr
                      key={sub.id}
                      className="text-center border-b border-slate-200 hover:bg-slate-50"
                    >
                      <td className="border border-slate-300 p-2 text-left font-mono text-slate-500">
                        {localizeDigits(sub.code, language)}
                      </td>
                      <td className="border border-slate-300 p-2 text-left font-medium text-slate-900">
                        {pickLang(sub.nameBangla, sub.nameEnglish)}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono text-slate-700">
                        {formatNumLoc(marks.fullMarks !== undefined ? marks.fullMarks : sub.fullMarks)}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono">
                        {marks.cq !== undefined ? formatNumLoc(marks.cq) : '-'}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono">
                        {marks.mcq !== undefined ? formatNumLoc(marks.mcq) : '-'}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono">
                        {marks.practical !== undefined ? formatNumLoc(marks.practical) : '-'}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono">
                        {marks.continuousAssessment !== undefined
                          ? formatNumLoc(marks.continuousAssessment)
                          : '-'}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono">
                        {marks.oral !== undefined ? formatNumLoc(marks.oral) : '-'}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono font-bold text-slate-900">
                        {formatNumLoc(marks.total)}
                      </td>
                      <td
                        className={`border border-slate-300 p-2 font-bold ${
                          isFail ? 'text-rose-600' : 'text-emerald-800'
                        }`}
                      >
                        {marks.grade}
                      </td>
                      <td
                        className={`border border-slate-300 p-2 font-mono font-semibold ${
                          isFail ? 'text-rose-600' : 'text-slate-800'
                        }`}
                      >
                        {formatNumLoc(marks.gpa, 2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Result Summary Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3 bg-emerald-50/70 border-2 border-emerald-800 rounded-lg text-center mb-4 break-inside-avoid print:break-inside-avoid">
            <div>
              <span className="text-xs text-slate-600 block">
                {pickLang('মোট প্রাপ্ত নম্বর', 'Total Marks Obtained')}
              </span>
              <span className="text-xl font-bold font-mono text-slate-900">
                {formatNumLoc(result.totalMarks)}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-600 block">
                {pickLang('গ্রেড পয়েন্ট', 'Grade Point Average')}
              </span>
              <span className="text-xl font-black font-mono text-emerald-800">
                {formatNumLoc(result.gpa, 2)}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-600 block">
                {pickLang('অর্জিত লেটার গ্রেড', 'Letter Grade')}
              </span>
              <span
                className={`text-xl font-black ${
                  result.grade === 'F' ? 'text-rose-600' : 'text-emerald-800'
                }`}
              >
                {result.grade}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-600 block">
                {pickLang('শ্রেণি মেধা স্থান', 'Merit Position')}
              </span>
              <span className="text-xl font-bold text-amber-700">
                {formatMerit(result.meritPosition)}
              </span>
            </div>
          </div>

          {/* Remarks & Conduct */}
          <div className="text-xs text-slate-700 p-3 bg-slate-50 border border-slate-200 rounded mb-6 break-inside-avoid print:break-inside-avoid">
            <span className="font-bold text-slate-900">
              {pickLang('শিক্ষকের মন্তব্য:', "Teacher's Remarks:")}{' '}
            </span>
            <span className="italic">
              {result.remarks ||
                pickLang(
                  'সততা, নিয়মানুবর্তিতা ও অধ্যবসায় সন্তোষজনক।',
                  'Honesty, discipline, and academic diligence are satisfactory.'
                )}
            </span>
          </div>

          {/* Signatures & Institutional Seal */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 sm:pt-8 text-center items-end border-t border-dashed border-slate-300 break-inside-avoid print:break-inside-avoid">
            <div className="flex flex-col items-center">
              <div className="h-14" />
              <div className="w-40 border-t border-slate-700 mx-auto"></div>
              <span className="text-xs font-semibold text-slate-700 block mt-1">
                {pickLang('শ্রেণি শিক্ষকের স্বাক্ষর', 'Class Teacher Signature')}
              </span>
            </div>

            <div className="relative text-center my-2 sm:my-0">
              <div className="w-16 h-16 mx-auto mb-1 flex items-center justify-center">
                <OfficialLogo size={58} />
              </div>
              <span className="text-[10px] text-emerald-950 font-bold block">
                {pickLang('প্রাতিষ্ঠানিক সিল', 'Institutional Seal')}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <HeadteacherSignatureBlock
                signatureUrl={schoolInfo.headteacherSignatureUrl}
                headteacherName={headteacherDisplay}
                designation={pickLang('প্রধান শিক্ষক', 'Headteacher')}
              />
              <span className="text-[10px] text-slate-500 mt-0.5">{schoolDisplayName}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
