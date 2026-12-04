import React, { useState } from 'react';
import { FeeReceipt } from '../types';
import { useSchool } from '../context/SchoolContext';
import { OfficialLogo } from './OfficialLogo';
import { HeadteacherSignatureBlock } from './common/HeadteacherSignatureBlock';
import {
  formatDateLocalized,
  localizeDigits,
  takaToWordsLocalized,
} from '../utils/dateUtils';
import { getClassNameLocalized } from '../data/translations';
import { Printer, Download, X, AlertTriangle, Copy, GraduationCap, Building2 } from 'lucide-react';
import { VerticalMenuBox } from './common/VerticalMenuBox';

interface PrintableReceiptProps {
  receipt: FeeReceipt;
  onClose: () => void;
}

export const PrintableReceipt: React.FC<PrintableReceiptProps> = ({ receipt, onClose }) => {
  const { schoolInfo, language, pickLang, formatNumLoc, formatMoneyLoc } = useSchool();
  const [activeView, setActiveView] = useState<'dual' | 'student' | 'office' | 'compact'>('dual');

  const formattedDate = formatDateLocalized(receipt.date, language);
  const amountInWords = takaToWordsLocalized(receipt.amount, language);
  const classLabel = getClassNameLocalized(receipt.classId, language);

  // Financial breakdown calculations
  const totalCharged = receipt.totalCharged ?? receipt.amount;
  const previousDue = receipt.previousDue ?? 0;
  const discountOrWaiver = receipt.discountOrWaiver ?? 0;
  const grossPayable = receipt.grossPayable ?? totalCharged + previousDue - discountOrWaiver;
  const currentReceived = receipt.amount;
  const remainingDue = receipt.remainingDue ?? Math.max(0, grossPayable - currentReceived);

  const isPending = receipt.paymentStatus === 'pending';

  const schoolNameDisplay = pickLang(schoolInfo.nameBangla, schoolInfo.nameEnglish);
  const schoolAddressDisplay = pickLang(
    `${schoolInfo.unionWardBangla}, ${schoolInfo.clusterBangla}, ${schoolInfo.upazilaBangla}, ${schoolInfo.districtBangla}`,
    schoolInfo.addressEnglish || 'Council Bazar, Ranishankail, Thakurgaon, Bangladesh'
  );
  const headteacherNameDisplay = pickLang(
    schoolInfo.headteacherNameBangla || 'মোঃ সোহেল রানা',
    schoolInfo.headteacherNameEnglish || 'Md. Sohel Rana'
  );
  const studentDisplayName = pickLang(
    receipt.studentName || receipt.studentNameEnglish,
    receipt.studentNameEnglish || receipt.studentName
  );

  const getPaymentMethodLabel = (method: string) => {
    switch (method) {
      case 'cash':
        return pickLang('নগদ', 'Cash');
      case 'bkash':
        return pickLang('বিকাশ', 'bKash');
      case 'nagad':
        return pickLang('নগদ মোবাইল ব্যাংকিং', 'Nagad');
      case 'rocket':
        return pickLang('রকেট', 'Rocket');
      case 'bank':
        return pickLang('ব্যাংক', 'Bank');
      default:
        return method.toUpperCase();
    }
  };

  const getCopyTitle = (type: 'student' | 'office' | 'receipt') => {
    if (type === 'student') return pickLang('শিক্ষার্থী কপি', 'STUDENT COPY');
    if (type === 'office') return pickLang('অফিস কপি', 'OFFICE COPY');
    return pickLang('মানি রসিদ', 'MONEY RECEIPT');
  };

  const handlePrint = () => {
    window.print();
  };

  // Standalone downloadable HTML receipt document
  const handleDownloadFile = (copyType: 'student' | 'office' | 'dual') => {
    const copyLabel =
      copyType === 'student'
        ? getCopyTitle('student')
        : copyType === 'office'
        ? getCopyTitle('office')
        : `${getCopyTitle('student')} & ${getCopyTitle('office')}`;

    const htmlContent = `<!DOCTYPE html>
<html lang="${language}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Receipt_${receipt.receiptNo}_${copyType}</title>
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; padding: 12px; background: #fff; color: #0f172a; font-size: 11px; }
    .slip { border: 2px solid #064e3b; border-radius: 8px; padding: 14px; margin-bottom: 16px; page-break-inside: avoid; }
    .header { border-bottom: 2px solid #064e3b; padding-bottom: 8px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: flex-start; }
    .school-title { font-size: 16px; font-weight: 900; color: #064e3b; margin: 0; }
    .school-meta { font-size: 9px; color: #64748b; margin-top: 3px; }
    .badge { background: #ecfdf5; border: 1px solid #6ee7b7; color: #064e3b; font-weight: 800; padding: 2px 8px; border-radius: 4px; font-size: 10px; display: inline-block; }
    .pending-banner { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; padding: 4px 8px; font-weight: 700; border-radius: 4px; margin-bottom: 6px; font-size: 10px; text-align: center; }
    .info-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 6px 10px; margin-bottom: 8px; font-size: 10px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 10px; }
    th { background: #064e3b; color: #fff; padding: 5px; text-align: left; }
    td { padding: 4px 5px; border-bottom: 1px solid #e2e8f0; }
    .text-right { text-align: right; }
    .summary-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px; margin-bottom: 8px; font-size: 10px; }
    .summary-row { display: flex; justify-content: space-between; margin-bottom: 3px; }
    .highlight-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 6px; }
    .hl-box { padding: 6px; border-radius: 4px; display: flex; justify-content: space-between; font-weight: bold; }
    .footer { border-top: 2px solid #cbd5e1; padding-top: 14px; margin-top: 10px; display: flex; justify-content: space-between; align-items: flex-end; }
    .sig-line { border-top: 1px solid #334155; width: 140px; margin-bottom: 4px; }
    .cut-line { border-top: 2px dashed #94a3b8; text-align: center; margin: 14px 0; position: relative; }
    .cut-label { background: #fff; padding: 0 10px; font-size: 9px; font-weight: 700; color: #64748b; }
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${
    copyType === 'dual'
      ? `
    ${renderSlipHtml(getCopyTitle('student'))}
    <div class="cut-line"><span class="cut-label">✂ ${pickLang('কাঁচি দিয়ে কেটে শিক্ষার্থী ও অফিস কপি আলাদা করুন', 'Cut along dashed line to separate Student & Office copies')}</span></div>
    ${renderSlipHtml(getCopyTitle('office'))}
  `
      : renderSlipHtml(copyLabel)
  }
  <script>
    window.onload = function() { window.print(); }
  </script>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `CCS_Receipt_${receipt.receiptNo}_${copyType}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Helper generator for HTML export
  function renderSlipHtml(title: string) {
    const feeRows =
      receipt.feeItems && receipt.feeItems.length > 0
        ? receipt.feeItems
            .map(
              (f, i) =>
                `<tr><td style="text-align:center;">${formatNumLoc(i + 1)}</td><td>${f.name}</td><td class="text-right">${formatMoneyLoc(f.amount)}</td></tr>`
            )
            .join('')
        : (receipt.feeCategoryNames || [pickLang('সাধারণ ফি', 'General Fee')])
            .map(
              (c, i) =>
                `<tr><td style="text-align:center;">${formatNumLoc(i + 1)}</td><td>${c}</td><td class="text-right">${formatMoneyLoc(receipt.amount)}</td></tr>`
            )
            .join('');

    return `
    <div class="slip">
      <div class="header">
        <div>
          <h1 class="school-title">${schoolNameDisplay}</h1>
          <div class="school-meta">
            ${schoolAddressDisplay}<br>
            ${pickLang('বিদ্যালয় কোড:', 'School Code:')} <b>${localizeDigits(schoolInfo.schoolCode, language)}</b> • ${pickLang('ইএমআইএস কোড:', 'EMIS Code:')} <b>${localizeDigits(schoolInfo.emisCode, language)}</b>
          </div>
        </div>
        <div style="text-align: right;">
          <div class="badge">${title}</div>
          <div style="font-size: 11px; font-weight: bold; margin-top: 4px;">${receipt.receiptNo}</div>
          <div style="font-size: 9px; color: #64748b;">${pickLang('তারিখ:', 'Date:')} <b>${formattedDate}</b></div>
        </div>
      </div>

      ${
        isPending
          ? `<div class="pending-banner">⚠ ${pickLang('এই অর্থপ্রাপ্তি এখনও যাচাইকরণ প্রক্রিয়াধীন রয়েছে', 'This payment receipt is pending verification')}</div>`
          : ''
      }

      <div class="info-grid">
        <div><span style="color:#64748b;">${pickLang('শিক্ষার্থী:', 'Student:')}</span> <b>${studentDisplayName}</b></div>
        <div><span style="color:#64748b;">${pickLang('শ্রেণি ও শাখা:', 'Class & Sec:')}</span> <b>${classLabel} - ${receipt.section}</b></div>
        <div><span style="color:#64748b;">${pickLang('শ্রেণি রোল:', 'Roll No:')}</span> <b>${formatNumLoc(receipt.rollNo)}</b></div>
        <div><span style="color:#64748b;">${pickLang('ভর্তি নম্বর:', 'Admission No:')}</span> <b>${receipt.admissionNo}</b></div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width:30px; text-align:center;">${pickLang('নং', 'No')}</th>
            <th>${pickLang('ফি বিবরণী', 'Fee Description')}</th>
            <th style="width:100px; text-align:right;">${pickLang('ধার্যকৃত টাকা', 'Charged Amount')}</th>
          </tr>
        </thead>
        <tbody>
          ${feeRows}
        </tbody>
      </table>

      <div class="summary-box">
        <div class="summary-row"><span>${pickLang('মোট ধার্যকৃত ফি:', 'Total Fees Charged:')}</span> <b>${formatMoneyLoc(totalCharged)}</b></div>
        ${previousDue > 0 ? `<div class="summary-row" style="color:#92400e;"><span>${pickLang('পূর্ববর্তী বকেয়া:', 'Previous Due:')}</span> <b>+${formatMoneyLoc(previousDue)}</b></div>` : ''}
        ${discountOrWaiver > 0 ? `<div class="summary-row" style="color:#065f46;"><span>${pickLang('মওকুফ / বিশেষ ছাড়:', 'Approved Waiver:')}</span> <b>-${formatMoneyLoc(discountOrWaiver)}</b></div>` : ''}
        <div class="summary-row" style="border-top: 1px solid #e2e8f0; padding-top: 3px; font-weight: bold;">
          <span>${pickLang('মোট সমন্বিত প্রদেয়:', 'Gross Total Payable:')}</span> <b>${formatMoneyLoc(grossPayable)}</b>
        </div>
        <div class="highlight-grid">
          <div class="hl-box" style="background:#dcfce7; color:#14532d;">
            <span>${pickLang('বর্তমান আদায়কৃত:', 'Received Now:')}</span> <span>${formatMoneyLoc(currentReceived)}</span>
          </div>
          <div class="hl-box" style="${remainingDue > 0 ? 'background:#ffe4e6; color:#881337;' : 'background:#f1f5f9; color:#334155;'}">
            <span>${pickLang('অবশিষ্ট বকেয়া:', 'Remaining Due:')}</span> <span>${remainingDue > 0 ? formatMoneyLoc(remainingDue) : pickLang('পরিশোধিত', 'NIL')}</span>
          </div>
        </div>
        <div style="font-size: 9px; margin-top: 4px; font-style: italic; color: #475569;">
          <b>${pickLang('কথায়:', 'In Words:')}</b> ${amountInWords}
        </div>
      </div>

      <div style="font-size: 9px; color: #64748b; margin-bottom: 8px;">
        ${pickLang('পরিশোধ পদ্ধতি:', 'Payment Method:')} <b>${getPaymentMethodLabel(receipt.paymentMethod)}</b>
        ${receipt.transactionId ? ` • ${pickLang('ট্রানজেকশন আইডি:', 'TrxID:')} <b>${receipt.transactionId}</b>` : ''}
        ${receipt.senderPhone ? ` • ${pickLang('প্রেরক:', 'Payer:')} <b>${receipt.senderPhone}</b>` : ''}
        • ${pickLang('অবস্থা:', 'Status:')} <b>${isPending ? pickLang('অপেক্ষমান', 'PENDING') : pickLang('যাচাইকৃত', 'VERIFIED')}</b>
      </div>

      <div class="footer">
        <div>
          <div style="height:36px;"></div>
          <div class="sig-line"></div>
          <div style="font-weight: bold; font-size: 10px;">${pickLang('অভিভাবকের স্বাক্ষর', "Guardian's Signature")}</div>
        </div>
        <div style="text-align: center;">
          <div style="height: 38px; display: flex; align-items: flex-end; justify-content: center; margin-bottom: 3px;">
            ${
              schoolInfo.headteacherSignatureUrl &&
              schoolInfo.headteacherSignatureUrl.startsWith('data:image/')
                ? `<img src="${schoolInfo.headteacherSignatureUrl}" alt="Headteacher Signature" style="max-height: 36px; max-width: 140px; object-fit: contain;" />`
                : ''
            }
          </div>
          <div class="sig-line" style="margin: 0 auto 4px auto;"></div>
          <div style="font-size: 11px; font-weight: bold; color: #0f172a;">${headteacherNameDisplay}</div>
          <div style="font-size: 9px; font-weight: 600; color: #334155;">${pickLang('প্রধান শিক্ষক', 'Headteacher')}</div>
          <div style="font-size: 8px; color: #64748b;">${schoolNameDisplay}</div>
        </div>
      </div>
    </div>`;
  }

  const renderSingleSlip = (copyTitle: string, isCompact: boolean = false) => (
    <div
      className={`border-2 border-emerald-900 rounded-xl bg-white shadow-2xs relative text-slate-800 box-border ${
        isCompact ? 'p-4 sm:p-5' : 'p-3.5 sm:p-4'
      }`}
      style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
    >
      {/* Background Watermark */}
      <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none select-none">
        <OfficialLogo size={isCompact ? 260 : 200} />
      </div>

      {/* 1. Official Receipt Header */}
      <div className="border-b-2 border-emerald-800 pb-2.5 mb-2.5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3">
            <div className="shrink-0 pt-0.5 sm:pt-0">
              <OfficialLogo size={isCompact ? 48 : 42} />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base md:text-lg font-black text-emerald-950 font-serif tracking-tight leading-tight">
                {schoolNameDisplay}
              </h1>
              <p className="text-[9px] sm:text-[10px] text-slate-600 leading-tight mt-0.5">
                {schoolAddressDisplay}
              </p>
              <p className="text-[9px] sm:text-[10px] text-slate-700 font-medium">
                {pickLang('বিদ্যালয় কোড:', 'School Code:')}{' '}
                <b className="font-mono text-slate-900">{localizeDigits(schoolInfo.schoolCode, language)}</b> •{' '}
                {pickLang('ইএমআইএস কোড:', 'EMIS Code:')}{' '}
                <b className="font-mono text-slate-900">{localizeDigits(schoolInfo.emisCode, language)}</b>
              </p>
            </div>
          </div>

          <div className="flex sm:flex-col justify-between sm:justify-start items-center sm:items-end w-full sm:w-auto pt-1.5 sm:pt-0 border-t sm:border-t-0 border-slate-200 shrink-0">
            <span className="inline-block px-2.5 py-0.5 text-[10px] sm:text-[11px] font-extrabold text-emerald-900 bg-emerald-50 border border-emerald-300 rounded shadow-2xs">
              {copyTitle}
            </span>
            <div className="text-right sm:mt-1">
              <div className="text-xs font-mono font-black text-slate-900 leading-tight">
                {receipt.receiptNo}
              </div>
              <div className="text-[10px] font-medium text-slate-600 mt-0.5">
                {pickLang('তারিখ:', 'Date:')} <b className="font-mono text-slate-900">{formattedDate}</b>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Warning Banner if Payment is Pending */}
      {isPending && (
        <div className="mb-2 p-2 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 text-xs flex items-center justify-between font-semibold">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {pickLang(
                'এই অর্থপ্রাপ্তি এখনও যাচাইকরণ প্রক্রিয়াধীন রয়েছে',
                'This payment receipt is pending verification'
              )}
            </span>
          </div>
          <span className="bg-amber-200 text-amber-950 font-mono text-[9px] px-2 py-0.5 rounded font-black uppercase">
            {pickLang('অপেক্ষমান', 'Pending')}
          </span>
        </div>
      )}

      {/* Receipt Title & Session Bar */}
      <div className="flex items-center justify-between my-2 px-1">
        <span className="bg-emerald-900 text-amber-200 text-[10px] sm:text-[11px] font-extrabold px-3 py-0.5 rounded uppercase tracking-wider">
          {pickLang('অর্থ প্রাপ্তির রসিদ', 'MONEY RECEIPT')}
        </span>
        <span className="text-[10px] text-slate-500 font-semibold font-mono">
          {pickLang('শিক্ষাবর্ষ:', 'Session:')} {localizeDigits(receipt.session || '2026', language)}
        </span>
      </div>

      {/* Student Particulars Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] py-1.5 px-2.5 bg-emerald-50/70 rounded-lg border border-emerald-200/80 mb-2.5 leading-snug">
        <div>
          <span className="text-slate-500 block text-[9px]">{pickLang('শিক্ষার্থীর নাম:', 'Student Name:')}</span>
          <span className="font-bold text-slate-900">{studentDisplayName}</span>
        </div>
        <div>
          <span className="text-slate-500 block text-[9px]">{pickLang('শ্রেণি ও শাখা:', 'Class & Section:')}</span>
          <span className="font-bold text-slate-900">
            {classLabel} - {receipt.section}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[9px]">{pickLang('শ্রেণি রোল:', 'Roll No:')}</span>
          <span className="font-bold text-slate-900 font-mono">{formatNumLoc(receipt.rollNo)}</span>
        </div>
        <div>
          <span className="text-slate-500 block text-[9px]">{pickLang('ভর্তি নম্বর:', 'Admission No:')}</span>
          <span className="font-bold text-slate-900 font-mono">{receipt.admissionNo}</span>
        </div>
      </div>

      {/* Fee Items Table */}
      <table className="w-full text-[11px] border-collapse mb-2">
        <thead>
          <tr className="bg-emerald-900 text-white text-[10px] uppercase font-bold">
            <th className="p-1.5 text-center w-8 border border-emerald-800">{pickLang('নং', 'No')}</th>
            <th className="p-1.5 text-left border border-emerald-800">{pickLang('ফি বিবরণী', 'Fee Head Description')}</th>
            <th className="p-1.5 text-right w-24 sm:w-28 border border-emerald-800">{pickLang('ধার্যকৃত টাকা', 'Charged Amount')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {receipt.feeItems && receipt.feeItems.length > 0 ? (
            receipt.feeItems.map((item, idx) => (
              <tr key={idx} className="hover:bg-slate-50">
                <td className="p-1 text-center font-mono text-slate-500 text-[10px]">{formatNumLoc(idx + 1)}</td>
                <td className="p-1 font-semibold text-slate-800">{item.name}</td>
                <td className="p-1 text-right font-mono font-bold text-slate-900">
                  {formatMoneyLoc(item.amount)}
                </td>
              </tr>
            ))
          ) : (
            receipt.feeCategoryNames.map((cat, idx) => (
              <tr key={idx} className="hover:bg-slate-50">
                <td className="p-1 text-center font-mono text-slate-500 text-[10px]">{formatNumLoc(idx + 1)}</td>
                <td className="p-1 font-semibold text-slate-800">{cat}</td>
                <td className="p-1 text-right font-mono font-bold text-slate-900">
                  {formatMoneyLoc(Math.round(totalCharged / Math.max(1, receipt.feeCategoryNames.length)))}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Financial Breakdown Summary */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-[11px] mb-2 space-y-1">
        <div className="flex justify-between items-center text-slate-700">
          <span>{pickLang('মোট ধার্যকৃত ফি:', 'Total Fees Charged:')}</span>
          <span className="font-mono font-bold text-slate-900">{formatMoneyLoc(totalCharged)}</span>
        </div>

        {previousDue > 0 && (
          <div className="flex justify-between items-center text-amber-800">
            <span>{pickLang('পূর্ববর্তী বকেয়া:', 'Previous Outstanding Balance:')}</span>
            <span className="font-mono font-bold">+{formatMoneyLoc(previousDue)}</span>
          </div>
        )}

        {discountOrWaiver > 0 && (
          <div className="flex justify-between items-center text-emerald-800">
            <span>{pickLang('অনুমোদিত বিশেষ ছাড় / মওকুফ:', 'Approved Waiver / Discount:')}</span>
            <span className="font-mono font-bold">-{formatMoneyLoc(discountOrWaiver)}</span>
          </div>
        )}

        <div className="flex justify-between items-center text-slate-800 pt-0.5 border-t border-slate-200 font-semibold">
          <span>{pickLang('মোট সমন্বিত প্রদেয়:', 'Gross Total Payable:')}</span>
          <span className="font-mono font-black text-slate-950">{formatMoneyLoc(grossPayable)}</span>
        </div>

        {/* Current Received & Remaining Balance */}
        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-emerald-200 text-xs mt-1">
          <div className="p-1.5 bg-emerald-100/90 text-emerald-950 rounded flex justify-between items-center font-bold">
            <span className="text-[10px] uppercase">{pickLang('বর্তমান আদায়কৃত:', 'Amount Received:')}</span>
            <span className="font-mono text-sm font-black">{formatMoneyLoc(currentReceived)}</span>
          </div>

          <div
            className={`p-1.5 rounded flex justify-between items-center font-bold ${
              remainingDue > 0 ? 'bg-rose-100 text-rose-950' : 'bg-slate-200 text-slate-800'
            }`}
          >
            <span className="text-[10px] uppercase">{pickLang('অবশিষ্ট বকেয়া:', 'Remaining Due:')}</span>
            <span className="font-mono text-sm font-black">
              {remainingDue > 0 ? formatMoneyLoc(remainingDue) : pickLang('পরিশোধিত', 'NIL')}
            </span>
          </div>
        </div>

        {/* Amount in words */}
        <div className="text-[10px] text-slate-600 pt-1 italic">
          <span className="font-bold text-slate-700 font-sans">{pickLang('কথায়:', 'In Words:')} </span>
          <span>{amountInWords}</span>
        </div>
      </div>

      {/* Payment Meta Information */}
      <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-600 mb-2 px-1 gap-1">
        <div>
          <span className="font-semibold text-slate-700">{pickLang('পরিশোধ মাধ্যম:', 'Payment Method:')} </span>
          <span className="uppercase font-bold text-emerald-900 bg-emerald-100/80 px-2 py-0.5 rounded border border-emerald-300">
            {getPaymentMethodLabel(receipt.paymentMethod)}
          </span>
          {receipt.transactionId && (
            <span className="ml-1.5 font-mono text-slate-800 font-bold bg-slate-100 px-1.5 py-0.5 rounded">
              {pickLang('ট্রানজেকশন:', 'TrxID:')} {receipt.transactionId}
            </span>
          )}
          {receipt.senderPhone && (
            <span className="ml-1 font-mono text-slate-600">
              ({pickLang('প্রেরক:', 'Payer:')} {localizeDigits(receipt.senderPhone, language)})
            </span>
          )}
        </div>

        <div>
          <span className="font-semibold text-slate-700">{pickLang('তারিখ:', 'Date:')} </span>
          <span className="font-mono font-bold text-slate-900">{formattedDate}</span>
          <span
            className={`ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
              isPending
                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
            }`}
          >
            {isPending ? pickLang('অপেক্ষমান', 'Pending Verification') : pickLang('যাচাইকৃত', 'Verified & Received')}
          </span>
        </div>
      </div>

      {/* Clean Authorization Footer */}
      <div className="pt-3 mt-2 border-t-2 border-slate-300 flex items-end justify-between px-2">
        <div className="text-left">
          <div className="h-10 flex items-end"></div>
          <div className="w-36 sm:w-44 border-t border-slate-700"></div>
          <span className="text-[11px] font-bold text-slate-800 block mt-1 leading-tight">
            {pickLang('অভিভাবকের স্বাক্ষর', "Guardian's Signature")}
          </span>
        </div>

        <div className="flex flex-col items-end">
          <HeadteacherSignatureBlock
            compact
            align="center"
            signatureUrl={schoolInfo.headteacherSignatureUrl}
            headteacherName={headteacherNameDisplay}
            designation={pickLang('প্রধান শিক্ষক', 'Headteacher')}
          />
          <div className="text-[8px] sm:text-[9px] text-slate-500 font-medium leading-tight mt-0.5 text-center w-44">
            {schoolNameDisplay}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 overflow-y-auto flex items-start justify-center p-2 sm:p-4 md:p-6 pt-4 pb-12 print:p-0 print:m-0 print:block print:static print:bg-white print:overflow-visible">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full my-2 sm:my-4 p-3.5 sm:p-6 printable-area relative border border-slate-200 print:border-0 print:shadow-none print:my-0 print:p-0">
        {/* Top Controls Bar */}
        <div className="pb-3 mb-4 border-b border-slate-200 space-y-3 no-print bg-white sticky top-0 z-30 pt-1 -mt-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-lg font-bold text-slate-900">
                {pickLang('মানি রসিদ প্রিভিউ ও ব্যবস্থাপনা', 'Money Receipt Preview & Print')}
              </span>
              <span className="text-xs bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded font-mono font-bold border border-emerald-200">
                {receipt.receiptNo}
              </span>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              title={pickLang('বন্ধ করুন', 'Close')}
              aria-label={pickLang('বন্ধ করুন', 'Close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100">
            {/* View Mode Switcher */}
            <VerticalMenuBox
              compact
              title={pickLang('রসিদ কপি দেখার ধরন', 'Receipt Copy View')}
              activeId={activeView}
              items={[
                {
                  id: 'dual',
                  label: pickLang('উভয় কপি', 'Both Copies'),
                  icon: Copy,
                  onClick: () => setActiveView('dual'),
                },
                {
                  id: 'student',
                  label: getCopyTitle('student'),
                  icon: GraduationCap,
                  onClick: () => setActiveView('student'),
                },
                {
                  id: 'office',
                  label: getCopyTitle('office'),
                  icon: Building2,
                  onClick: () => setActiveView('office'),
                },
              ]}
            />

            {/* Action Buttons */}
            <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => handleDownloadFile('student')}
                className="px-2.5 sm:px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-sky-600" />
                <span>{pickLang('শিক্ষার্থী কপি ডাউনলোড', 'Download Student Copy')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadFile('office')}
                className="px-2.5 sm:px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-amber-600" />
                <span>{pickLang('অফিস কপি ডাউনলোড', 'Download Office Copy')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadFile('dual')}
                className="px-2.5 sm:px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700" />
                <span>{pickLang('উভয় কপি ডাউনলোড', 'Download Both Copies')}</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <Printer className="w-3.5 h-3.5 text-amber-300" />
                <span>{pickLang('রসিদ প্রিন্ট করুন', 'Print Receipt')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Slips Display Section based on activeView */}
        {activeView === 'dual' ? (
          <div className="space-y-4">
            {renderSingleSlip(getCopyTitle('student'))}

            <div className="relative my-3 sm:my-4 py-1 text-center">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t-2 border-dashed border-slate-400"></div>
              </div>
              <div className="relative inline-flex items-center gap-1.5 bg-white px-3 py-0.5 border border-dashed border-slate-400 rounded-full text-[10px] font-bold text-slate-600 print:text-black">
                <span className="text-xs">✂</span>
                <span>
                  {pickLang(
                    'কাঁচি দিয়ে কেটে শিক্ষার্থী ও অফিস কপি আলাদা করুন',
                    'Cut along dashed line to separate copies'
                  )}
                </span>
              </div>
            </div>

            {renderSingleSlip(getCopyTitle('office'))}
          </div>
        ) : activeView === 'student' ? (
          <div>{renderSingleSlip(getCopyTitle('student'))}</div>
        ) : activeView === 'office' ? (
          <div>{renderSingleSlip(getCopyTitle('office'))}</div>
        ) : (
          <div>{renderSingleSlip(getCopyTitle('receipt'), true)}</div>
        )}
      </div>
    </div>
  );
};
