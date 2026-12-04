import React, { useState } from 'react';
import { FeeReceipt } from '../types';
import { useSchool } from '../context/SchoolContext';
import { OfficialLogo } from './OfficialLogo';
import { formatDateDDMMYYYY, takaToBanglaWords } from '../utils/dateUtils';
import { Printer, Download, X, Layers, FileText, CheckCircle2, AlertTriangle } from 'lucide-react';

interface PrintableReceiptProps {
  receipt: FeeReceipt;
  onClose: () => void;
}

export const PrintableReceipt: React.FC<PrintableReceiptProps> = ({ receipt, onClose }) => {
  const { schoolInfo } = useSchool();
  // View mode: 'dual' (Student + Office on one page), 'student' (Student Copy Only), 'office' (Office Copy Only), 'compact' (Single Slip)
  const [activeView, setActiveView] = useState<'dual' | 'student' | 'office' | 'compact'>('dual');

  const formattedDate = formatDateDDMMYYYY(receipt.date);
  const amountInWords = takaToBanglaWords(receipt.amount);

  // Financial breakdown calculations
  const totalCharged = receipt.totalCharged ?? receipt.amount;
  const previousDue = receipt.previousDue ?? 0;
  const discountOrWaiver = receipt.discountOrWaiver ?? 0;
  const grossPayable = receipt.grossPayable ?? (totalCharged + previousDue - discountOrWaiver);
  const currentReceived = receipt.amount;
  const remainingDue = receipt.remainingDue ?? Math.max(0, grossPayable - currentReceived);

  const isPending = receipt.paymentStatus === 'pending';

  // Browser print for current view
  const handlePrint = () => {
    window.print();
  };

  // Specific copy actions (Download / Print to PDF)
  const handleAction = (viewType: 'dual' | 'student' | 'office') => {
    setActiveView(viewType);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  // Standalone downloadable HTML receipt document
  const handleDownloadFile = (copyType: 'student' | 'office' | 'dual') => {
    const copyLabel =
      copyType === 'student'
        ? 'STUDENT COPY (শিক্ষার্থী কপি)'
        : copyType === 'office'
        ? 'OFFICE COPY (অফিস কপি)'
        : 'DUAL COPY (শিক্ষার্থী ও অফিস কপি)';

    const htmlContent = `<!DOCTYPE html>
<html lang="bn">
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
    .school-sub { font-size: 11px; font-weight: 700; color: #334155; margin: 2px 0; }
    .school-meta { font-size: 9px; color: #64748b; margin: 0; }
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
    ${renderSlipHtml('STUDENT COPY (শিক্ষার্থী কপি)')}
    <div class="cut-line"><span class="cut-label">✂ কাঁচি দিয়ে কেটে শিক্ষার্থী ও অফিস কপি আলাদা করুন (Cut along dashed line)</span></div>
    ${renderSlipHtml('OFFICE COPY (অফিস কপি)')}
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
    const feeRows = receipt.feeItems && receipt.feeItems.length > 0
      ? receipt.feeItems.map((f, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${f.name}</td><td class="text-right">৳${f.amount.toLocaleString()}</td></tr>`).join('')
      : (receipt.feeCategoryNames || ['সাধারণ ফি']).map((c, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${c}</td><td class="text-right">৳${receipt.amount.toLocaleString()}</td></tr>`).join('');

    return `
    <div class="slip">
      <div class="header">
        <div>
          <h1 class="school-title">${schoolInfo.nameBangla}</h1>
          <div class="school-sub">${schoolInfo.nameEnglish}</div>
          <div class="school-meta">
            ${schoolInfo.unionWardBangla}, ${schoolInfo.clusterBangla}, ${schoolInfo.upazilaBangla}, ${schoolInfo.districtBangla}<br>
            বিদ্যালয় কোড (School Code): <b>${schoolInfo.schoolCode}</b> • EMIS কোড: <b>${schoolInfo.emisCode}</b>
          </div>
        </div>
        <div style="text-align: right;">
          <div class="badge">${title}</div>
          <div style="font-size: 11px; font-weight: bold; margin-top: 4px;">${receipt.receiptNo}</div>
          <div style="font-size: 9px; color: #64748b;">তারিখ: <b>${formattedDate}</b></div>
        </div>
      </div>

      ${
        isPending
          ? '<div class="pending-banner">⚠ এই অর্থপ্রাপ্তি এখনও যাচাইকরণ প্রক্রিয়াধীন রয়েছে (Payment Pending Verification - Unverified Receipt)</div>'
          : ''
      }

      <div class="info-grid">
        <div><span style="color:#64748b;">শিক্ষার্থী:</span> <b>${receipt.studentName}</b></div>
        <div><span style="color:#64748b;">শ্রেণি ও শাখা:</span> <b>${receipt.classId.replace('class_', 'Class ')} - ${receipt.section}</b></div>
        <div><span style="color:#64748b;">শ্রেণি রোল:</span> <b>${receipt.rollNo}</b></div>
        <div><span style="color:#64748b;">ভর্তি নম্বর:</span> <b>${receipt.admissionNo}</b></div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width:30px; text-align:center;">নং</th>
            <th>ফি বিবরণী (Fee Head Description)</th>
            <th style="width:100px; text-align:right;">ধার্যকৃত টাকা</th>
          </tr>
        </thead>
        <tbody>
          ${feeRows}
        </tbody>
      </table>

      <div class="summary-box">
        <div class="summary-row"><span>মোট ধার্যকৃত ফি:</span> <b>৳${totalCharged.toLocaleString()}</b></div>
        ${previousDue > 0 ? `<div class="summary-row" style="color:#92400e;"><span>পূর্ববর্তী বকেয়া:</span> <b>+৳${previousDue.toLocaleString()}</b></div>` : ''}
        ${discountOrWaiver > 0 ? `<div class="summary-row" style="color:#065f46;"><span>মওকুফ / বিশেষ ছাড়:</span> <b>-৳${discountOrWaiver.toLocaleString()}</b></div>` : ''}
        <div class="summary-row" style="border-top: 1px solid #e2e8f0; padding-top: 3px; font-weight: bold;">
          <span>মোট সমন্বিত প্রদেয়:</span> <b>৳${grossPayable.toLocaleString()}</b>
        </div>
        <div class="highlight-grid">
          <div class="hl-box" style="background:#dcfce7; color:#14532d;">
            <span>বর্তমান আদায়কৃত:</span> <span>৳${currentReceived.toLocaleString()}</span>
          </div>
          <div class="hl-box" style="${remainingDue > 0 ? 'background:#ffe4e6; color:#881337;' : 'background:#f1f5f9; color:#334155;'}">
            <span>অবশিষ্ট বকেয়া:</span> <span>${remainingDue > 0 ? `৳${remainingDue.toLocaleString()}` : 'পরিশোধিত (NIL)'}</span>
          </div>
        </div>
        <div style="font-size: 9px; margin-top: 4px; font-style: italic; color: #475569;">
          <b>কথায়:</b> ${amountInWords}
        </div>
      </div>

      <div style="font-size: 9px; color: #64748b; margin-bottom: 8px;">
        পরিশোধ পদ্ধতি: <b>${receipt.paymentMethod.toUpperCase()}</b>
        ${receipt.transactionId ? ` • TrxID: <b>${receipt.transactionId}</b>` : ''}
        ${receipt.senderPhone ? ` • Payer: <b>${receipt.senderPhone}</b>` : ''}
        • স্ট্যাটাস: <b>${isPending ? 'PENDING' : 'VERIFIED'}</b>
      </div>

      <div class="footer">
        <div>
          <div class="sig-line"></div>
          <div style="font-weight: bold; font-size: 10px;">অভিভাবকের স্বাক্ষর</div>
          <div style="font-size: 8px; color: #64748b;">Guardian's Signature</div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 11px; font-weight: bold; color: #0f172a;">Md. Sohel Rana</div>
          <div style="font-size: 9px; font-weight: 600; color: #334155;">প্রধান শিক্ষক (Headteacher)</div>
          <div style="font-size: 8px; color: #64748b;">${schoolInfo.nameEnglish}</div>
        </div>
      </div>
    </div>`;
  }

  const renderSingleSlip = (
    copyTitle: 'STUDENT COPY (শিক্ষার্থী কপি)' | 'OFFICE COPY (অফিস কপি)' | 'MONEY RECEIPT (মানি রসিদ)',
    isCompact: boolean = false
  ) => (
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

      {/* 1. Official Receipt Header (Fully visible & unclipped) */}
      <div className="border-b-2 border-emerald-800 pb-2.5 mb-2.5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3">
            <div className="shrink-0 pt-0.5 sm:pt-0">
              <OfficialLogo size={isCompact ? 48 : 42} />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base md:text-lg font-black text-emerald-950 font-serif tracking-tight leading-tight">
                {schoolInfo.nameBangla}
              </h1>
              <p className="text-[10px] sm:text-[11px] font-bold text-slate-700 tracking-wider uppercase leading-tight font-sans">
                {schoolInfo.nameEnglish}
              </p>
              <p className="text-[9px] sm:text-[10px] text-slate-600 leading-tight mt-0.5">
                {schoolInfo.unionWardBangla}, {schoolInfo.clusterBangla}, {schoolInfo.upazilaBangla}, {schoolInfo.districtBangla}
              </p>
              <p className="text-[9px] sm:text-[10px] text-slate-700 font-medium">
                বিদ্যালয় কোড: <b className="font-mono text-slate-900">{schoolInfo.schoolCode}</b> • EMIS কোড: <b className="font-mono text-slate-900">{schoolInfo.emisCode}</b>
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
                তারিখ: <b className="font-mono text-slate-900">{formattedDate}</b>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Warning Banner if Payment is Pending (Requirement 2) */}
      {isPending && (
        <div className="mb-2 p-2 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 text-xs flex items-center justify-between font-semibold">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>⚠ এই অর্থপ্রাপ্তি এখনও যাচাইকরণাধীন (Payment Pending Verification - Unverified Receipt)</span>
          </div>
          <span className="bg-amber-200 text-amber-950 font-mono text-[9px] px-2 py-0.5 rounded font-black uppercase">
            Pending
          </span>
        </div>
      )}

      {/* Receipt Title & Session Bar */}
      <div className="flex items-center justify-between my-2 px-1">
        <span className="bg-emerald-900 text-amber-200 text-[10px] sm:text-[11px] font-extrabold px-3 py-0.5 rounded uppercase tracking-wider">
          অর্থ প্রাপ্তির রসিদ • MONEY RECEIPT
        </span>
        <span className="text-[10px] text-slate-500 font-semibold font-mono">
          সেশন: {receipt.session || '২০২৬'}
        </span>
      </div>

      {/* Student Particulars Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] py-1.5 px-2.5 bg-emerald-50/70 rounded-lg border border-emerald-200/80 mb-2.5 leading-snug">
        <div>
          <span className="text-slate-500 block text-[9px]">শিক্ষার্থীর নাম (Student):</span>
          <span className="font-bold text-slate-900">{receipt.studentName}</span>
        </div>
        <div>
          <span className="text-slate-500 block text-[9px]">শ্রেণি ও শাখা (Class & Sec):</span>
          <span className="font-bold text-slate-900">
            {receipt.classId.replace('class_', 'Class ')} - {receipt.section}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[9px]">শ্রেণি রোল (Roll No):</span>
          <span className="font-bold text-slate-900 font-mono">{receipt.rollNo}</span>
        </div>
        <div>
          <span className="text-slate-500 block text-[9px]">ভর্তি নম্বর (Adm No):</span>
          <span className="font-bold text-slate-900 font-mono">{receipt.admissionNo}</span>
        </div>
      </div>

      {/* Fee Items Table */}
      <table className="w-full text-[11px] border-collapse mb-2">
        <thead>
          <tr className="bg-emerald-900 text-white text-[10px] uppercase font-bold">
            <th className="p-1.5 text-center w-8 border border-emerald-800">নং</th>
            <th className="p-1.5 text-left border border-emerald-800">ফি বিবরণী (Fee Head Description)</th>
            <th className="p-1.5 text-right w-24 sm:w-28 border border-emerald-800">ধার্যকৃত টাকা (BDT)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {receipt.feeItems && receipt.feeItems.length > 0 ? (
            receipt.feeItems.map((item, idx) => (
              <tr key={idx} className="hover:bg-slate-50">
                <td className="p-1 text-center font-mono text-slate-500 text-[10px]">{idx + 1}</td>
                <td className="p-1 font-semibold text-slate-800">{item.name}</td>
                <td className="p-1 text-right font-mono font-bold text-slate-900">
                  ৳{item.amount.toLocaleString()}
                </td>
              </tr>
            ))
          ) : (
            receipt.feeCategoryNames.map((cat, idx) => (
              <tr key={idx} className="hover:bg-slate-50">
                <td className="p-1 text-center font-mono text-slate-500 text-[10px]">{idx + 1}</td>
                <td className="p-1 font-semibold text-slate-800">{cat}</td>
                <td className="p-1 text-right font-mono font-bold text-slate-900">
                  ৳{Math.round(totalCharged / receipt.feeCategoryNames.length).toLocaleString()}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Financial Breakdown Summary */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-[11px] mb-2 space-y-1">
        <div className="flex justify-between items-center text-slate-700">
          <span>মোট ধার্যকৃত ফি (Total Fees Charged):</span>
          <span className="font-mono font-bold text-slate-900">৳{totalCharged.toLocaleString()}</span>
        </div>

        {previousDue > 0 && (
          <div className="flex justify-between items-center text-amber-800">
            <span>পূর্ববর্তী বকেয়া (Previous Outstanding Balance):</span>
            <span className="font-mono font-bold">+৳{previousDue.toLocaleString()}</span>
          </div>
        )}

        {discountOrWaiver > 0 && (
          <div className="flex justify-between items-center text-emerald-800">
            <span>অনুমোদিত বিশেষ ছাড় / মওকুফ (Approved Waiver):</span>
            <span className="font-mono font-bold">-৳{discountOrWaiver.toLocaleString()}</span>
          </div>
        )}

        <div className="flex justify-between items-center text-slate-800 pt-0.5 border-t border-slate-200 font-semibold">
          <span>মোট সমন্বিত প্রদেয় (Gross Total Payable):</span>
          <span className="font-mono font-black text-slate-950">৳{grossPayable.toLocaleString()}</span>
        </div>

        {/* Current Received & Remaining Balance in Prominent Banner */}
        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-emerald-200 text-xs mt-1">
          <div className="p-1.5 bg-emerald-100/90 text-emerald-950 rounded flex justify-between items-center font-bold">
            <span className="text-[10px] uppercase">বর্তমান আদায়কৃত অর্থ (Received):</span>
            <span className="font-mono text-sm font-black">৳{currentReceived.toLocaleString()}</span>
          </div>

          <div
            className={`p-1.5 rounded flex justify-between items-center font-bold ${
              remainingDue > 0 ? 'bg-rose-100 text-rose-950' : 'bg-slate-200 text-slate-800'
            }`}
          >
            <span className="text-[10px] uppercase">অবশিষ্ট মোট বকেয়া (Remaining Due):</span>
            <span className="font-mono text-sm font-black">
              {remainingDue > 0 ? `৳${remainingDue.toLocaleString()}` : 'পরিশোধিত (NIL)'}
            </span>
          </div>
        </div>

        {/* Amount in words */}
        <div className="text-[10px] text-slate-600 pt-1 italic">
          <span className="font-bold text-slate-700 font-sans">কথায় (In Words): </span>
          <span>{amountInWords}</span>
        </div>
      </div>

      {/* Payment Meta Information */}
      <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-600 mb-2 px-1 gap-1">
        <div>
          <span className="font-semibold text-slate-700">পরিশোধ পদ্ধতি (Payment Method): </span>
          <span className="uppercase font-bold text-emerald-900 bg-emerald-100/80 px-2 py-0.5 rounded border border-emerald-300">
            {receipt.paymentMethod}
          </span>
          {receipt.paymentMethod === 'bkash' && (
            <span className="ml-1.5 font-bold text-pink-700 bg-pink-50 px-1.5 py-0.5 rounded border border-pink-200">
              bKash: 01324221733
            </span>
          )}
          {receipt.transactionId && (
            <span className="ml-1.5 font-mono text-slate-800 font-bold bg-slate-100 px-1.5 py-0.5 rounded">
              TrxID: {receipt.transactionId}
            </span>
          )}
          {receipt.senderPhone && (
            <span className="ml-1 font-mono text-slate-600">
              (Payer: {receipt.senderPhone})
            </span>
          )}
        </div>

        <div>
          <span className="font-semibold text-slate-700">পরিশোধের তারিখ (Payment Date): </span>
          <span className="font-mono font-bold text-slate-900">{formattedDate}</span>
          <span
            className={`ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
              isPending
                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
            }`}
          >
            {isPending ? 'Pending Verification' : 'Verified & Received'}
          </span>
        </div>
      </div>

      {/* 5. Clean Authorization Footer (Requirement 5) */}
      {/* - Removed Collector Signature completely */}
      {/* - Removed logo from Headteacher signature area */}
      {/* - Removed Headteacher signature placeholder image/line */}
      {/* - Retained Guardian Signature line */}
      {/* - Retained Headteacher printed name and designation */}
      <div className="pt-4 mt-2 border-t-2 border-slate-300 flex items-end justify-between px-2">
        {/* Guardian Signature Area */}
        <div className="text-left">
          <div className="h-8 flex items-end"></div>
          <div className="w-36 sm:w-44 border-t border-slate-700"></div>
          <span className="text-[11px] font-bold text-slate-800 block mt-1 leading-tight">
            অভিভাবকের স্বাক্ষর
          </span>
          <span className="text-[9px] text-slate-500 font-medium">
            Guardian's Signature
          </span>
        </div>

        {/* Headteacher Official Text Area (Neat printed name & designation) */}
        <div className="text-right">
          <div className="font-serif font-black text-xs sm:text-sm text-slate-900 leading-tight">
            Md. Sohel Rana
          </div>
          <div className="text-[10px] sm:text-[11px] font-bold text-slate-800 leading-tight mt-0.5">
            প্রধান শিক্ষক (Headteacher)
          </div>
          <div className="text-[8px] sm:text-[9px] text-slate-500 font-medium leading-tight mt-0.5">
            {schoolInfo.nameEnglish}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 overflow-y-auto flex items-start justify-center p-2 sm:p-4 md:p-6 pt-4 pb-12 print:p-0 print:m-0 print:block print:static print:bg-white print:overflow-visible">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full my-2 sm:my-4 p-3.5 sm:p-6 printable-area relative border border-slate-200 print:border-0 print:shadow-none print:my-0 print:p-0">
        {/* 2. Top Controls Bar with Working Download & Print Actions (Requirement 2) */}
        <div className="pb-3 mb-4 border-b border-slate-200 space-y-3 no-print bg-white sticky top-0 z-30 pt-1 -mt-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-lg font-bold text-slate-900">
                মানি রসিদ প্রিভিউ ও ব্যবস্থাপনা
              </span>
              <span className="text-xs bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded font-mono font-bold border border-emerald-200">
                {receipt.receiptNo}
              </span>
            </div>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              title="Close"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Action Toolbar: Download Student Copy, Download Office Copy, Download Both Copies, Print Receipt */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
            {/* View Mode Switcher */}
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setActiveView('dual')}
                className={`px-2.5 py-1 rounded font-bold transition-colors ${
                  activeView === 'dual' ? 'bg-emerald-800 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                উভয় কপি (Both)
              </button>
              <button
                type="button"
                onClick={() => setActiveView('student')}
                className={`px-2.5 py-1 rounded font-bold transition-colors ${
                  activeView === 'student' ? 'bg-emerald-800 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                শিক্ষার্থী কপি
              </button>
              <button
                type="button"
                onClick={() => setActiveView('office')}
                className={`px-2.5 py-1 rounded font-bold transition-colors ${
                  activeView === 'office' ? 'bg-emerald-800 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                অফিস কপি
              </button>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
              {/* Download Student Copy */}
              <button
                type="button"
                onClick={() => handleDownloadFile('student')}
                className="px-2.5 sm:px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                title="Download Student Copy (PDF / HTML document)"
              >
                <Download className="w-3.5 h-3.5 text-sky-600" />
                <span>শিক্ষার্থী কপি ডাউনলোড</span>
              </button>

              {/* Download Office Copy */}
              <button
                type="button"
                onClick={() => handleDownloadFile('office')}
                className="px-2.5 sm:px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                title="Download Office Copy (PDF / HTML document)"
              >
                <Download className="w-3.5 h-3.5 text-amber-600" />
                <span>অফিস কপি ডাউনলোড</span>
              </button>

              {/* Download Both Copies */}
              <button
                type="button"
                onClick={() => handleDownloadFile('dual')}
                className="px-2.5 sm:px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                title="Download Both Copies (PDF / HTML document)"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700" />
                <span>উভয় কপি ডাউনলোড</span>
              </button>

              {/* Print Receipt */}
              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                title="Print Receipt"
              >
                <Printer className="w-3.5 h-3.5 text-amber-300" />
                <span>রসিদ প্রিন্ট (Print)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Slips Display Section based on activeView */}
        {activeView === 'dual' ? (
          <div className="space-y-4">
            {/* 1. Student Copy */}
            {renderSingleSlip('STUDENT COPY (শিক্ষার্থী কপি)')}

            {/* Perforated Cutting Line between Student and Office Copies */}
            <div className="relative my-3 sm:my-4 py-1 text-center">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t-2 border-dashed border-slate-400"></div>
              </div>
              <div className="relative inline-flex items-center gap-1.5 bg-white px-3 py-0.5 border border-dashed border-slate-400 rounded-full text-[10px] font-bold text-slate-600 print:text-black">
                <span className="text-xs">✂</span>
                <span>কাঁচি দিয়ে কেটে শিক্ষার্থী ও অফিস কপি আলাদা করুন (Cut along dashed line)</span>
              </div>
            </div>

            {/* 2. Office Copy */}
            {renderSingleSlip('OFFICE COPY (অফিস কপি)')}
          </div>
        ) : activeView === 'student' ? (
          <div>
            {renderSingleSlip('STUDENT COPY (শিক্ষার্থী কপি)')}
          </div>
        ) : activeView === 'office' ? (
          <div>
            {renderSingleSlip('OFFICE COPY (অফিস কপি)')}
          </div>
        ) : (
          <div>
            {renderSingleSlip('MONEY RECEIPT (মানি রসিদ)', true)}
          </div>
        )}
      </div>
    </div>
  );
};
