export type AttendanceStatus = 'present' | 'absent';

export interface AttendanceClassEntry {
  id: string;
  classNumber: number;
  subject?: string;
  slot?: number;
  note?: string;
  status: AttendanceStatus;
  updatedAt?: number;
}

export interface AttendanceDayRecord {
  date: string; // Canonical YYYY-MM-DD key
  classes: AttendanceClassEntry[];
  note?: string;
  updatedAt: number;
}

export type AttendanceRecordMap = Record<string, AttendanceDayRecord>;

export interface ErpSubjectBreakdown {
  subject: string;
  totalClasses: number;
  presentClasses: number;
  absentClasses: number;
  percentage: number;
}

export interface ErpAttendanceSnapshot {
  sourceName: string;
  portalUrl: string;
  studentId?: string;
  asOfDate: string; // YYYY-MM-DD
  totalClasses: number;
  presentClasses: number;
  absentClasses: number;
  subjects?: ErpSubjectBreakdown[];
  updatedAt: number;
}

export interface AttendanceSummaryStats {
  totalClasses: number;
  presentClasses: number;
  absentClasses: number;
  percentage: number;
  daysMarked: number;
  historicalClasses?: number;
  historicalPresent?: number;
  monthlyVerifiedClasses?: number;
  monthlyVerifiedPresent?: number;
  manualAddedClasses?: number;
  manualAddedPresent?: number;
  erpBaseClasses?: number;
  erpBasePresent?: number;
  postSyncDays?: number;
}

export interface MonthlyAttendanceReport extends AttendanceSummaryStats {
  monthKey: string; // YYYY-MM
  year: number;
  monthIndex: number; // 0..11
  monthName: string;
  shortName: string;
  hasVerifiedBaseline: boolean;
  isHistoricalOnlyMonth: boolean;
  baselineTotalClasses: number;
  baselinePresentClasses: number;
  baselineAbsentClasses: number;
  baselineNote?: string;
  manualClassesCount: number;
}

export interface SubjectAttendanceSummary {
  order: number;
  subject: string;
  totalClasses: number;
  presentClasses: number;
  absentClasses: number;
  percentage: number;
  erpReferencePercentage: number | null;
  hasMarkedRecords: boolean;
  records: AttendanceHistoryRow[];
  monthlyBreakdown: Array<{
    monthKey: string;
    label: string;
    totalClasses: number;
    presentClasses: number;
    absentClasses: number;
    percentage: number;
  }>;
}

export interface AttendanceHistoryRow {
  rowKey: string;
  date: string;
  monthKey: string;
  monthLabel: string;
  year: number;
  monthIndex: number;
  classId: string;
  classNumber: number;
  slot: number;
  subject: string;
  status: AttendanceStatus;
  note?: string;
  countsIncrementally: boolean;
  updatedAt: number;
}

export interface AttendanceUserSession {
  userId: string;
  name: string;
  identifier: string;
  authType: 'admin' | 'firebase' | 'account';
  sessionToken?: string;
}
