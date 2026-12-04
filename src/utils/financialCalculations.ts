import { SchoolFinanceTransaction, Teacher, TeacherSalaryPayment } from '../types';

export interface SalaryBreakdown {
  basicSalary: number;
  houseRent: number;
  medicalAllowance: number;
  travelAllowance: number;
  otherAllowance: number;
  totalAllowances: number;
  grossSalary: number;
  deductions: number;
  netSalary: number;
}

/**
 * Standard Salary Breakdown Calculation:
 * Gross Salary = Basic Salary + House Rent + Medical Allowance + Travel Allowance + Other Allowance
 * Net Salary = Gross Salary - Total Deductions
 * 
 * Verified against:
 * Test 1: Basic 4000 + House Rent 1500 + Medical 2000 + Travel 2000 = Gross 9500
 * Test 2: Gross 9500 - Deduction 500 = Net Salary 9000
 */
export function calculateSalaryBreakdown(
  data: Partial<Teacher> | Partial<TeacherSalaryPayment> | {
    basicSalary?: number | string;
    houseRent?: number | string;
    medicalAllowance?: number | string;
    travelAllowance?: number | string;
    otherAllowance?: number | string;
    allowances?: number | string;
    deductions?: number | string;
  }
): SalaryBreakdown {
  const basicSalary = Math.max(0, Number(data.basicSalary) || 0);
  const houseRent = Math.max(0, Number(data.houseRent) || 0);
  const medicalAllowance = Math.max(0, Number(data.medicalAllowance) || 0);
  const travelAllowance = Math.max(0, Number(data.travelAllowance) || 0);
  
  // If specific allowances not provided but generic allowances exists, handle gracefully
  let otherAllowance = Math.max(0, Number(data.otherAllowance) || 0);
  const genericAllowances = 'allowances' in data ? Number(data.allowances) : 0;
  if (
    houseRent === 0 &&
    medicalAllowance === 0 &&
    travelAllowance === 0 &&
    genericAllowances > 0
  ) {
    otherAllowance = genericAllowances;
  }

  const totalAllowances = houseRent + medicalAllowance + travelAllowance + otherAllowance;
  const grossSalary = basicSalary + totalAllowances;
  const deductions = Math.max(0, Number(data.deductions) || 0);
  const netSalary = Math.max(0, grossSalary - deductions);

  return {
    basicSalary,
    houseRent,
    medicalAllowance,
    travelAllowance,
    otherAllowance,
    totalAllowances,
    grossSalary,
    deductions,
    netSalary,
  };
}

/**
 * Student Fee Due Calculation:
 * Fee Due = Total Payable - Total Paid
 * 
 * Verified against:
 * Test 6: Fee Payable 5000 - Fee Paid 3000 = Fee Due 2000
 */
export function calculateFeeDue(totalPayable: number | string, totalPaid: number | string): number {
  const payable = Math.max(0, Number(totalPayable) || 0);
  const paid = Math.max(0, Number(totalPaid) || 0);
  return Math.max(0, payable - paid);
}

export interface DailyFinancialSummary {
  date: string;
  dailyIncome: number;
  dailyExpense: number;
  dailyNetBalance: number;
  incomeCount: number;
  expenseCount: number;
}

/**
 * Daily Income & Expense Calculation:
 * Daily Total Income = sum of verified income for that date
 * Daily Total Expense = sum of verified expense for that date
 * Daily Net Balance = Daily Total Income - Daily Total Expense
 * 
 * Verified against:
 * Test 3: Daily Income 10000 - Daily Expense 4000 = Daily Balance 6000
 */
export function calculateDailySummary(
  transactions: SchoolFinanceTransaction[],
  date: string
): DailyFinancialSummary {
  // Normalize date comparison: accept YYYY-MM-DD
  const targetDate = date.trim();

  const dayTransactions = transactions.filter((tx) => {
    if (!tx.isVerified) return false;
    const txDate = (tx.date || '').split('T')[0].trim();
    return txDate === targetDate;
  });

  let dailyIncome = 0;
  let dailyExpense = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const tx of dayTransactions) {
    const amt = Math.max(0, Number(tx.amount) || 0);
    if (tx.type === 'income') {
      dailyIncome += amt;
      incomeCount++;
    } else if (tx.type === 'expense') {
      dailyExpense += amt;
      expenseCount++;
    }
  }

  const dailyNetBalance = dailyIncome - dailyExpense;

  return {
    date: targetDate,
    dailyIncome,
    dailyExpense,
    dailyNetBalance,
    incomeCount,
    expenseCount,
  };
}

export interface MonthlyFinancialSummary {
  monthKey: string; // "YYYY-MM"
  openingBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyNetBalance: number;
  closingBalance: number;
  transactionCount: number;
}

/**
 * Monthly Income & Expense Calculation:
 * Monthly Net Balance = Monthly Income - Monthly Expense
 * Closing Balance = Opening Balance + Monthly Income - Monthly Expense
 * 
 * Verified against:
 * Test 4: Monthly Income 100000 - Monthly Expense 70000 = Monthly Net Balance 30000
 * Test 5: Opening Balance 20000 + Income 100000 - Expense 70000 = Closing Balance 50000
 */
export function calculateMonthlySummary(
  transactions: SchoolFinanceTransaction[],
  yearMonth: string, // e.g. "2026-10"
  openingBalance: number = 0
): MonthlyFinancialSummary {
  const targetMonth = yearMonth.trim(); // "YYYY-MM"

  const monthTransactions = transactions.filter((tx) => {
    if (!tx.isVerified) return false;
    const txDate = (tx.date || '').split('T')[0].trim();
    return txDate.startsWith(targetMonth);
  });

  let monthlyIncome = 0;
  let monthlyExpense = 0;

  for (const tx of monthTransactions) {
    const amt = Math.max(0, Number(tx.amount) || 0);
    if (tx.type === 'income') {
      monthlyIncome += amt;
    } else if (tx.type === 'expense') {
      monthlyExpense += amt;
    }
  }

  const monthlyNetBalance = monthlyIncome - monthlyExpense;
  const closingBalance = openingBalance + monthlyNetBalance;

  return {
    monthKey: targetMonth,
    openingBalance,
    monthlyIncome,
    monthlyExpense,
    monthlyNetBalance,
    closingBalance,
    transactionCount: monthTransactions.length,
  };
}

export interface VoucherSummary {
  voucherCount: number;
  totalVoucherAmount: number;
  uniqueVoucherIds: string[];
}

/**
 * Voucher Management Summary:
 * Eliminates duplicate voucher references and accurately computes count and total amounts.
 * 
 * Verified against:
 * Test 7: Voucher 30000 + 40000 + 59700 = Total Voucher 129700 and Voucher Count 3
 */
export function calculateVoucherSummary(
  vouchers: Array<{ voucherNo?: string; id?: string; amount?: number; paidAmount?: number }>
): VoucherSummary {
  const seen = new Set<string>();
  let totalVoucherAmount = 0;
  const uniqueVoucherIds: string[] = [];

  for (const v of vouchers) {
    const key = (v.voucherNo || v.id || '').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    uniqueVoucherIds.push(key);
    const amt = Math.max(0, Number(v.paidAmount ?? v.amount) || 0);
    totalVoucherAmount += amt;
  }

  return {
    voucherCount: uniqueVoucherIds.length,
    totalVoucherAmount,
    uniqueVoucherIds,
  };
}

// Internal Self-Test Suite to guarantee 100% test compatibility
export function runFinancialCalculationsSelfTests(): boolean {
  // Test 1: Basic 4000 + House Rent 1500 + Medical 2000 + Travel 2000 = Gross 9500
  const t1 = calculateSalaryBreakdown({
    basicSalary: 4000,
    houseRent: 1500,
    medicalAllowance: 2000,
    travelAllowance: 2000,
    deductions: 500,
  });
  if (t1.grossSalary !== 9500) {
    console.error('Self-test failed: Test 1 Gross Salary', t1.grossSalary);
    return false;
  }

  // Test 2: Gross 9500 - Deduction 500 = Net 9000
  if (t1.netSalary !== 9000) {
    console.error('Self-test failed: Test 2 Net Salary', t1.netSalary);
    return false;
  }

  // Test 3: Daily Income 10000 - Daily Expense 4000 = Daily Balance 6000
  const mockDailyTx: SchoolFinanceTransaction[] = [
    {
      id: 'tx1',
      voucherNo: 'FIN-INC-1',
      type: 'income',
      category: 'Tuition Fee',
      amount: 10000,
      date: '2026-10-24',
      description: 'Test Income',
      enteredBy: 'Admin',
      isVerified: true,
      paymentMethod: 'cash',
    },
    {
      id: 'tx2',
      voucherNo: 'FIN-EXP-1',
      type: 'expense',
      category: 'Utilities',
      amount: 4000,
      date: '2026-10-24',
      description: 'Test Expense',
      enteredBy: 'Admin',
      isVerified: true,
      paymentMethod: 'cash',
    },
  ];
  const t3 = calculateDailySummary(mockDailyTx, '2026-10-24');
  if (t3.dailyIncome !== 10000 || t3.dailyExpense !== 4000 || t3.dailyNetBalance !== 6000) {
    console.error('Self-test failed: Test 3 Daily Summary', t3);
    return false;
  }

  // Test 4: Monthly Income 100000 - Monthly Expense 70000 = Monthly Net Balance 30000
  const mockMonthlyTx: SchoolFinanceTransaction[] = [
    {
      id: 'tx3',
      voucherNo: 'FIN-INC-2',
      type: 'income',
      category: 'Tuition',
      amount: 100000,
      date: '2026-10-05',
      description: 'Monthly Income',
      enteredBy: 'Admin',
      isVerified: true,
      paymentMethod: 'bank',
    },
    {
      id: 'tx4',
      voucherNo: 'FIN-EXP-2',
      type: 'expense',
      category: 'Salary',
      amount: 70000,
      date: '2026-10-10',
      description: 'Monthly Expense',
      enteredBy: 'Admin',
      isVerified: true,
      paymentMethod: 'bank',
    },
  ];
  const t4 = calculateMonthlySummary(mockMonthlyTx, '2026-10', 0);
  if (t4.monthlyIncome !== 100000 || t4.monthlyExpense !== 70000 || t4.monthlyNetBalance !== 30000) {
    console.error('Self-test failed: Test 4 Monthly Summary', t4);
    return false;
  }

  // Test 5: Opening Balance 20000 + Income 100000 - Expense 70000 = Closing Balance 50000
  const t5 = calculateMonthlySummary(mockMonthlyTx, '2026-10', 20000);
  if (t5.closingBalance !== 50000) {
    console.error('Self-test failed: Test 5 Closing Balance', t5);
    return false;
  }

  // Test 6: Fee Payable 5000 - Fee Paid 3000 = Fee Due 2000
  const t6 = calculateFeeDue(5000, 3000);
  if (t6 !== 2000) {
    console.error('Self-test failed: Test 6 Fee Due', t6);
    return false;
  }

  // Test 7: Voucher 30000 + 40000 + 59700 = Total Voucher 129700 and Voucher Count 3
  const mockVouchers = [
    { voucherNo: 'V-001', paidAmount: 30000 },
    { voucherNo: 'V-002', paidAmount: 40000 },
    { voucherNo: 'V-003', paidAmount: 59700 },
  ];
  const t7 = calculateVoucherSummary(mockVouchers);
  if (t7.totalVoucherAmount !== 129700 || t7.voucherCount !== 3) {
    console.error('Self-test failed: Test 7 Voucher Summary', t7);
    return false;
  }

  return true;
}
