export const BCA_SEM3_SUBJECTS = [
  'Software Engineering',
  'OOPS with C++',
  'Internet & Web Design',
  'MS Office',
  'Java Programming',
  'MERN Stack',
  'Lab',
  'Advanced Excel',
] as const;

export type BcaSem3Subject = (typeof BCA_SEM3_SUBJECTS)[number];

export interface BcaHistoricalRecord {
  id: string;
  semester: string;
  label: string;
  startDate: string; // 2025-06-11
  endDate: string;   // 2026-05-01
  totalClasses: number;
  presentClasses: number;
  absentClasses: number;
  locked: boolean;
}

export interface BcaMonthlyBaseline {
  monthKey: string; // YYYY-MM
  label: string;
  totalClasses: number;
  presentClasses: number;
  absentClasses: number;
  cutoffDate: string; // Manual entries strictly after this date add to this month & overall
  note?: string;
}

export interface BcaSubjectErpRef {
  subject: BcaSem3Subject;
  erpPercentage: number | null; // Verified ERP bar percentage when no per-day subject records exist yet
}

export interface BcaLedgerConfig {
  schemaVersion: number;
  semester: string;
  historicalRecord: BcaHistoricalRecord;
  monthlyBaselines: Record<string, BcaMonthlyBaseline>;
  subjectReferences: BcaSubjectErpRef[];
  updatedAt: number;
}

export const BCA_LEDGER_SCHEMA_VERSION = 2;

export const DEFAULT_BCA_HISTORICAL_RECORD: BcaHistoricalRecord = {
  id: 'bca_sem3_hist_2025_06_11_2026_05_01',
  semester: 'BCA 3rd Semester',
  label: 'Historical Attendance Record',
  startDate: '2025-06-11',
  endDate: '2026-05-01',
  totalClasses: 620,
  presentClasses: 465,
  absentClasses: 155,
  locked: true,
};

export const DEFAULT_BCA_MONTHLY_BASELINES: Record<string, BcaMonthlyBaseline> = {
  '2026-05': {
    monthKey: '2026-05',
    label: 'May 2026',
    totalClasses: 91,
    presentClasses: 91,
    absentClasses: 0,
    cutoffDate: '2026-05-31',
    note: 'Verified May 2026 attendance (non-overlapping with 1 May 2026 historical cutoff)',
  },
  '2026-06': {
    monthKey: '2026-06',
    label: 'June 2026',
    totalClasses: 98,
    presentClasses: 98,
    absentClasses: 0,
    cutoffDate: '2026-06-30',
  },
  '2026-07': {
    monthKey: '2026-07',
    label: 'July 2026',
    totalClasses: 37,
    presentClasses: 27,
    absentClasses: 10,
    cutoffDate: '2026-07-31',
  },
  '2026-08': {
    monthKey: '2026-08',
    label: 'August 2026',
    totalClasses: 90,
    presentClasses: 80,
    absentClasses: 10,
    cutoffDate: '2026-08-31',
  },
  '2026-09': {
    monthKey: '2026-09',
    label: 'September 2026',
    totalClasses: 50,
    presentClasses: 50,
    absentClasses: 0,
    cutoffDate: '2026-09-30',
  },
  '2026-10': {
    monthKey: '2026-10',
    label: 'October 2026',
    totalClasses: 67,
    presentClasses: 67,
    absentClasses: 0,
    cutoffDate: '2026-10-31',
  },
  '2026-11': {
    monthKey: '2026-11',
    label: 'November 2026',
    totalClasses: 67,
    presentClasses: 28,
    absentClasses: 39,
    cutoffDate: '2026-11-30',
  },
  '2026-12': {
    monthKey: '2026-12',
    label: 'December 2026',
    totalClasses: 37,
    presentClasses: 37,
    absentClasses: 0,
    cutoffDate: '2026-12-11',
    note: 'Updated December 2026 record (37 classes attended, 0 missed; previous 23-class total removed)',
  },
};

export const BCA_CHRONOLOGICAL_MONTH_KEYS: readonly string[] = [
  '2025-10',
  '2025-11',
  '2025-12',
  '2026-01',
  '2026-02',
  '2026-03',
  '2026-04',
  '2026-05',
  '2026-06',
  '2026-07',
  '2026-08',
  '2026-09',
  '2026-10',
  '2026-11',
  '2026-12',
];

export const DEFAULT_BCA_SUBJECT_ERP_REFS: BcaSubjectErpRef[] = [
  { subject: 'Software Engineering', erpPercentage: 100 },
  { subject: 'OOPS with C++', erpPercentage: 100 },
  { subject: 'Internet & Web Design', erpPercentage: 100 },
  { subject: 'MS Office', erpPercentage: 80 },
  { subject: 'Java Programming', erpPercentage: 100 },
  { subject: 'MERN Stack', erpPercentage: 100 },
  { subject: 'Lab', erpPercentage: 100 },
  { subject: 'Advanced Excel', erpPercentage: null },
];

export function createDefaultBcaLedger(): BcaLedgerConfig {
  const baselinesCopy: Record<string, BcaMonthlyBaseline> = {};
  for (const [k, v] of Object.entries(DEFAULT_BCA_MONTHLY_BASELINES)) {
    baselinesCopy[k] = { ...v };
  }
  return {
    schemaVersion: BCA_LEDGER_SCHEMA_VERSION,
    semester: 'BCA 3rd Semester',
    historicalRecord: { ...DEFAULT_BCA_HISTORICAL_RECORD },
    monthlyBaselines: baselinesCopy,
    subjectReferences: DEFAULT_BCA_SUBJECT_ERP_REFS.map((s) => ({ ...s })),
    updatedAt: 1797081000000,
  };
}

export function normalizeBcaSubjectName(raw?: string): string {
  const clean = (raw || '').trim();
  if (!clean) return 'General Class';
  const lower = clean.toLowerCase().replace(/\s+/g, ' ');
  for (const canonical of BCA_SEM3_SUBJECTS) {
    if (canonical.toLowerCase() === lower) {
      return canonical;
    }
  }
  if (lower === 'oops' || lower === 'c++' || lower === 'oops with c ++') return 'OOPS with C++';
  if (lower === 'iwd' || lower === 'internet and web design') return 'Internet & Web Design';
  if (lower === 'java') return 'Java Programming';
  if (lower === 'mern') return 'MERN Stack';
  if (lower === 'excel' || lower === 'adv excel' || lower === 'advanced excel') return 'Advanced Excel';
  if (lower === 'se' || lower === 'software eng') return 'Software Engineering';
  return clean;
}

export function calculateAttendancePct(present: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.round(((present / total) * 100) * 100) / 100;
}

export function isDateInHistoricalPeriod(dateKey: string, historical: BcaHistoricalRecord): boolean {
  return dateKey >= historical.startDate && dateKey <= historical.endDate;
}

/**
 * Determines whether a manual daily record on `dateKey` adds on top of imported baselines
 * (prevents double-counting dates in 11 Jun 2025 – 1 May 2026 or within verified May–Dec 11, 2026 baselines).
 */
export function doesDateCountIncrementally(
  dateKey: string,
  ledger: BcaLedgerConfig
): { countsTowardOverall: boolean; countsTowardMonth: boolean; reason?: string } {
  if (isDateInHistoricalPeriod(dateKey, ledger.historicalRecord)) {
    return {
      countsTowardOverall: false,
      countsTowardMonth: false,
      reason: `Covered by Historical Record (${ledger.historicalRecord.startDate} to ${ledger.historicalRecord.endDate})`,
    };
  }
  const monthKey = dateKey.slice(0, 7);
  const baseline = ledger.monthlyBaselines[monthKey];
  if (baseline && dateKey <= baseline.cutoffDate) {
    return {
      countsTowardOverall: false,
      countsTowardMonth: false,
      reason: `Covered by verified ${baseline.label} baseline (through ${baseline.cutoffDate})`,
    };
  }
  return { countsTowardOverall: true, countsTowardMonth: true };
}
