import { GigJobStats } from "./gig";
import { Currency } from "./user";

export type ShiftType = 'day' | 'night';
export type SalaryPeriod = 'monthly' | 'annual';
// How overtime minutes are cut before they are paid.
export type OtRounding = 'exact' | 'down30' | 'down60';

// Optional employment details. Nothing here affects the overtime maths — it is stored
// so later stats can put earnings in context (overtime vs base pay, trend since hire).
export interface CompanyInfo {
  name?: string;
  position?: string;
  contractStart?: string;   // ISO date
  contractEnd?: string;     // ISO date
  contractSalary?: number;  // in the same currency as OvertimeSettings.currency
  salaryPeriod?: SalaryPeriod;
  note?: string;
}

// 'statutory' follows 근로기준법 §60 (1/month in year one, 15+ each anniversary, each
// lapsing after a year); 'flat' is perMonth days a month that never lapse.
export type LeaveMode = 'statutory' | 'flat';

export interface LeaveSettings {
  mode: LeaveMode;
  accrualStart?: string;  // ISO date; empty = company.contractStart
  perMonth?: number;      // flat mode only
  // The balance HR reported on a date, to calibrate a ledger started mid-job.
  balanceAsOf?: { days?: number | null; date?: string };
  // 배우자 출산휴가 (출생휴가): one entry per birth (twins are one), each with its own
  // allowance and 120-day deadline.
  births?: BirthRecord[];
  // Settings saved when only one birth could be recorded. Read into births on open.
  birth?: { date?: string; days?: number | null };
}

export interface BirthRecord {
  date: string;           // ISO date of the birth
  days?: number | null;   // allowance; blank = 20
  name?: string;          // optional label, to tell the allowances apart
  // 'kr': Korea's 출생휴가 (20 days, 120 days to use, 4 periods). 'custom': the
  // allowance, deadline and period limit below, for anywhere else.
  rule?: BirthRule;
  windowDays?: number | null;  // custom: days after the birth to use it in; blank = no deadline
  maxPeriods?: number | null;  // custom: separate periods allowed; blank = no limit
}
export type BirthRule = 'kr' | 'custom';

export interface OvertimeSettings {
  _id?: string;
  userId?: string;
  hourlyRate: number;
  currency: Currency;
  // 1.5x is the statutory Korean overtime rate (근로기준법 §56); night work between
  // 22:00-06:00 earns a further 0.5x, which is why 2.0x is offered for night shifts.
  otMultiplier: number;
  // Round each month's pay line up to 10 won, as some payroll does.
  roundPayUp10?: boolean;
  shiftType: ShiftType;
  shiftStart: string;        // scheduled clock-in, "HH:MM"
  workHours: number;         // contracted hours, excluding the lunch break
  lunchBreakMinutes: number;
  // Overtime below this earns nothing at all. 0 = no minimum.
  minimumOtMinutes: number;
  // Whether clocking in before shiftStart counts toward overtime.
  countEarlyArrival: boolean;
  rounding: OtRounding;
  // Contracted weekdays, 0 = Sunday. Anything outside is a rest day.
  workDays: number[];
  // 휴일근로수당 (근로기준법 §56②): 1.5x for the first 8 hours of rest-day work, 2.0x
  // beyond. Settings rather than constants, for employers who pay a flat rate.
  restDayFirst8Multiplier: number;
  restDayBeyondMultiplier: number;
  // Whether minimumOtMinutes also gates rest days. Usually not.
  minimumOnRestDays: boolean;
  company?: CompanyInfo;
  leave?: LeaveSettings;
  // Minutes after shiftStart still counted as on time. 0 = 09:00 on time, 09:01 late.
  lateGraceMinutes?: number;
  employmentType?: EmploymentType;
  deductions?: DeductionSettings;
  // Milestone ids already celebrated. Written only through /milestones/seen.
  seenMilestones?: string[];
  created_at?: string;
  updated_at?: string;
}

// Full-time is salaried (company.contractSalary is base pay); part-time is paid for
// every regular hour logged at hourlyRate.
export type EmploymentType = 'fulltime' | 'parttime';
// none: gross is what lands. tax33: 사업소득 3.3%. insurance4: 4대보험 (+ optional flat
// income tax).
export type DeductionMode = 'none' | 'tax33' | 'insurance4';
export type DeductionRateKey = 'pension' | 'health' | 'longTermCare' | 'employment' | 'incomeTax' | 'businessTax';

// Percentages. A blank rate uses the backend default (lib/deductions.js).
export interface DeductionSettings {
  mode: DeductionMode;
  rates?: Partial<Record<DeductionRateKey, number | null>>;
  // 4대보험 base (보수월액). Blank = the contract monthly salary.
  insuranceBase?: number | null;
  // table: 간이세액표; flat: rates.incomeTax.
  incomeTaxMode?: 'flat' | 'table';
  dependents?: number;
  // Of the dependents, children aged 8–20.
  children?: number;
  // 원천징수 비율: 80, 100 or 120% of the table.
  withholdingRate?: 80 | 100 | 120;
}

export interface DeductionItem {
  key: DeductionRateKey | 'localTax';
  rate: number;
  amount: number;
}

export interface DeductionBreakdown {
  mode: DeductionMode;
  items: DeductionItem[];
  total: number;
  net: number;
  // Effective date of the 간이세액표 used, or null when income tax is not from it.
  taxTable?: string | null;
}

// The month's estimated pay from /summary. basePay and gross are null for a
// full-time job with no contract salary on file.
export interface MonthPay {
  employmentType: EmploymentType;
  deductionMode: DeductionMode;
  regularMinutes: number;
  basePay: number | null;
  overtimePay: number;
  gross: number | null;
  deductions: DeductionBreakdown | null;
  net: number | null;
}

// One row of the jobs list: the job's settings plus headline figures.
export interface OvertimeJob {
  _id: string;
  company?: CompanyInfo;
  currency?: Currency;
  hourlyRate: number;
  employmentType?: EmploymentType;
  deductions?: { mode: DeductionMode };
  active: boolean;
  daysLogged: number;
  lastLogged: string | null;
  totalOtMinutes: number;
  totalEarnings: number;
  monthOtMinutes: number;
  monthEarnings: number;
  // Set for part-time (gig) jobs only.
  gig?: GigJobStats | null;
}

// A Korean public holiday from the 공휴일 lookup.
export interface Holiday {
  date: string;  // ISO date (yyyy-MM-dd)
  name: string;  // e.g. "광복절", "대체공휴일"
}

// `available: false` means the lookup could not be made (no service key, upstream
// down) — NOT that the month has no holidays. Callers must not read an empty list as
// an answer; the manual toggle is the fallback.
export interface HolidayLookup {
  month: string;
  available: boolean;
  holidays: Holiday[];
  reason?: string;
}

export interface TimeAway {
  start: string;  // "HH:MM", left
  end: string;    // "HH:MM", came back
}

export interface OvertimeEntry {
  _id?: string;
  userId?: string;
  date: string;        // ISO date (yyyy-MM-dd); a night shift stays on its start date
  startTime: string;   // 출근 시간, "HH:MM"
  endTime: string;     // 퇴근 시간, "HH:MM"; earlier than startTime = ran past midnight
  // Stretches away mid-shift: left at start, back at end. startTime/endTime stay the
  // first arrival and the final departure.
  breaks?: TimeAway[];
  awayMinutes?: number;
  note?: string;
  // Late with a reason the user accepts; does not break the on-time streak.
  lateExcused?: boolean;
  lateReason?: string;
  // Weekend or 공휴일: every worked hour counts, at the 휴일근로 premium. Auto-detected
  // but overridable. `undefined` on entries logged before rest days were supported,
  // which is the signal to auto-detect on open.
  isRestDay?: boolean;
  restDayReason?: string;
  // Snapshot of the settings this day was logged under; the backend copies these in so
  // a later raise cannot rewrite what past months paid.
  hourlyRate?: number;
  otMultiplier?: number;
  currency?: Currency;
  shiftStart?: string;
  workHours?: number;
  lunchBreakMinutes?: number;
  minimumOtMinutes?: number;
  countEarlyArrival?: boolean;
  rounding?: OtRounding;
  restDayFirst8Multiplier?: number;
  restDayBeyondMultiplier?: number;
  minimumOnRestDays?: boolean;
  // Derived by the backend:
  rawOtMinutes?: number;   // overtime actually worked
  paidOtMinutes?: number;  // what pays out: 0 if under the minimum, else rounded down
  qualified?: boolean;
  earnings?: number;
  created_at?: string;
  updated_at?: string;
}

// One day's contribution to the monthly summary.
export interface OvertimeDay {
  _id: string;
  date: string;
  rawOtMinutes: number;
  paidOtMinutes: number;
  qualified: boolean;
  isRestDay?: boolean;
  earnings: number;
  // Clock-in to clock-out, less time away and the unpaid break.
  workedMinutes: number;
}

export interface OvertimeSummary {
  month: string;            // "YYYY-MM"
  totalRawMinutes: number;
  totalPaidMinutes: number;
  // Overtime worked that earned nothing — missed the minimum or lost to rounding.
  unpaidMinutes: number;
  totalEarnings: number;
  daysLogged: number;
  daysQualified: number;
  currency: Currency | null;
  // The rate the month's entries were priced at, or null when they disagree — a raise
  // mid-month means no single rate applied. Falls back to live settings for an empty
  // month.
  hourlyRate: number | null;
  otMultiplier: number | null;
  mixedRates: boolean;
  hasRestDays: boolean;
  byDay: OvertimeDay[];
  leaveUsed: number;        // days off in this month, taken or planned
  payslip: Payslip | null;
  pay?: MonthPay;
}

// The kinds of leave on a Korean leave form, and the days each takes from the balance.
// Mirrors LEAVE_AMOUNTS in arabic_backend/models/LeaveDay.js.
export const LEAVE_AMOUNTS = {
  annual: 1,     // 연차
  halfAm: 0.5,   // 오전반차
  halfPm: 0.5,   // 오후반차
  quarter: 0.25, // 반반차
  summer: 1,     // 여름휴가
  winter: 1,     // 겨울휴가
  other: 1,      // 기타
  birth: 1,      // 배우자 출산휴가 (출생휴가): its own allowance, not the annual balance
} as const;
export type LeaveType = keyof typeof LEAVE_AMOUNTS;

// A day of leave. `type` is absent on records logged before types existed.
export interface LeaveDay {
  _id?: string;
  date: string;  // ISO date
  type?: LeaveType;
  amount: 0.25 | 0.5 | 1;
  // New records only: log every working day from `date` through this one.
  endDate?: string;
  note?: string;
  created_at?: string;
  updated_at?: string;
}

// What the payslip paid for a month's overtime. `month` is the month the work was
// done, not the month it was paid.
export interface Payslip {
  _id?: string;
  month: string;
  paidOtMinutes?: number | null;
  paidOtAmount?: number | null;
  payDate?: string;
  note?: string;
  // From /summary: payslip minus logged. Negative = underpaid. Null when the payslip
  // left that figure out.
  diffMinutes?: number | null;
  diffAmount?: number | null;
  // The payslip's totals: 지급총액 and 실지급액.
  grossPaid?: number | null;
  netPaid?: number | null;
  diffGross?: number | null;
  // What the net should be after this job's deductions — off the payslip's own gross
  // when given, else off the estimate. diffNet = netPaid minus that.
  expectedNet?: number | null;
  expectedDeductions?: DeductionBreakdown | null;
  diffNet?: number | null;
}

// A dated grant, as the ledger reports "next" and "expiring" ones.
export interface LeaveEvent {
  days: number;
  on: string;
  inDays: number;
}

export interface LeaveLedger {
  mode: LeaveMode;
  accrualStart: string;
  accrued: number;
  used: number;
  planned: number;
  lapsed: number;
  overdrawn: number;
  adjustment: number;
  available: number;
  expiringSoon: LeaveEvent[];
  nextGrant: LeaveEvent | null;
  nextAnnualGrant: LeaveEvent | null;
}

// 배우자 출산휴가 (출생휴가): 20 paid days of its own, usable until 120 days after the
// birth, in up to four periods. Kept apart from the annual ledger.
export interface BirthLeave {
  name: string | null;
  rule: BirthRule;
  total: number;
  used: number;
  planned: number;
  remaining: number;
  lapsed: number;
  birthDate: string | null;
  // Last day it can be taken on, and days until then. Null without a birth date.
  deadline: string | null;
  daysLeft: number | null;
  periods: number;
  maxPeriods: number | null;  // null = no limit
  // Days logged before the birth or past the deadline.
  outOfWindow: number;
}

export interface Tenure {
  start: string;
  started: boolean;
  startsIn?: number;
  dayNumber?: number;
  years?: number;
  months?: number;
  days?: number;
  totalMonths?: number;
  nextAnniversary?: { year: number; on: string; inDays: number; progress: number };
  daysLeftInMonth: number;
  workdaysLeftInMonth: number;
  workdaysApproximate: boolean;
  contractEnd: string | null;
  contractEndsIn: number | null;
}

export type MilestoneKind = 'days' | 'months' | 'years' | 'hours' | 'earnings';

export interface Milestone {
  id: string;
  kind: MilestoneKind;
  value: number;
  on?: string;          // date-based kinds only
  leaveDays?: number;   // years, statutory mode: the grant that lands with it
  currency?: string;    // earnings
  // Reached:
  seen?: boolean;
  celebrate?: boolean;
  // Upcoming:
  inDays?: number;
  soon?: boolean;
  remaining?: number;   // hours / earnings still to go
}

// Figures that span the whole job rather than one month.
export interface OvertimeOverview {
  today?: string;
  tenure: Tenure | null;
  leave: LeaveLedger | null;
  // One per birth on record, newest first. Null when there is none and no birth leave logged.
  birthLeave?: BirthLeave[] | null;
  milestones: { reached: Milestone[]; upcoming: Milestone[] } | null;
  punctuality?: Punctuality;
  // From the user's profile, for the birthday greeting.
  birthday?: string | null;
}

// An on-time streak mark: `months` of calendar time with no unexcused late arrival.
export interface StreakMilestone {
  id: string;
  months: number;
  on: string;          // the day the mark is complete
  inDays?: number;     // upcoming only
  celebrate?: boolean; // reached recently enough to still surprise
  seen?: boolean;
}

// The current run of logged working days without an unexcused late arrival.
export interface Punctuality {
  current: number;        // on-time working days in the run
  best: number;
  since: string | null;   // first day of the run
  calendarDays: number;   // calendar days since `since`, inclusive
  lastLate: { date: string; minutes: number } | null;
  lateCount: number;
  excusedCount: number;
  graceMinutes: number;
  milestones: {
    reached: StreakMilestone[];
    upcoming: StreakMilestone | null;
    today: StreakMilestone | null;  // a mark completed today: glow until midnight
  };
}

// Result of the client-side preview shown while filling in the daily form.
export interface OvertimePreview {
  rawOtMinutes: number;
  paidOtMinutes: number;
  qualified: boolean;
  earnings: number;
}
