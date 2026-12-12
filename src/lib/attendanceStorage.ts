import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { getAdminToken } from './adminAuth';
import {
  AttendanceClassEntry,
  AttendanceDayRecord,
  AttendanceHistoryRow,
  AttendanceRecordMap,
  AttendanceStatus,
  AttendanceSummaryStats,
  AttendanceUserSession,
  ErpAttendanceSnapshot,
  ErpSubjectBreakdown,
  MonthlyAttendanceReport,
  SubjectAttendanceSummary,
} from '../types/attendance';
import {
  BCA_CHRONOLOGICAL_MONTH_KEYS,
  BCA_LEDGER_SCHEMA_VERSION,
  BCA_SEM3_SUBJECTS,
  BcaLedgerConfig,
  calculateAttendancePct,
  createDefaultBcaLedger,
  doesDateCountIncrementally,
  normalizeBcaSubjectName,
} from '../../shared/attendanceBca';

// Firestore Error Handling Standard (from firebase-integration-rpc reference)
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn('Firestore Attendance Sync Notice:', JSON.stringify(errInfo));
}

const ATTENDANCE_ACCOUNT_TOKEN_KEY = 'vyron_attendance_account_token_v1';
const ATTENDANCE_ACCOUNT_USER_KEY = 'vyron_attendance_account_user_v1';
const ATTENDANCE_GUEST_KEY = 'vyron_attendance_guest_records_v1';
const ATTENDANCE_CACHE_PREFIX = 'vyron_attendance_cache_v1_';
const ATTENDANCE_ERP_GUEST_KEY = 'vyron_attendance_erp_guest_v1';
const ATTENDANCE_ERP_CACHE_PREFIX = 'vyron_attendance_erp_cache_v1_';
const ATTENDANCE_ERP_DISMISSED_KEY = 'vyron_attendance_erp_dismissed_v1';
const ATTENDANCE_LEDGER_GUEST_KEY = 'vyron_attendance_bca_ledger_guest_v2';
const ATTENDANCE_LEDGER_CACHE_PREFIX = 'vyron_attendance_bca_ledger_v2_';

export const DEFAULT_CIMAGE_ERP_SNAPSHOT: ErpAttendanceSnapshot = {
  sourceName: 'CIMAGE ERP',
  portalUrl: 'https://erp.cimagepatna.com/dashboard',
  studentId: 'Vishal Kumar Yadav',
  asOfDate: '2026-12-12',
  totalClasses: 37,
  presentClasses: 37,
  absentClasses: 0,
  subjects: [
    { subject: 'Software Engineering', totalClasses: 0, presentClasses: 0, absentClasses: 0, percentage: 100 },
    { subject: 'OOPS with C++', totalClasses: 0, presentClasses: 0, absentClasses: 0, percentage: 100 },
    { subject: 'Internet & Web Design', totalClasses: 0, presentClasses: 0, absentClasses: 0, percentage: 100 },
    { subject: 'MS Office', totalClasses: 0, presentClasses: 0, absentClasses: 0, percentage: 80 },
    { subject: 'Java Programming', totalClasses: 0, presentClasses: 0, absentClasses: 0, percentage: 100 },
    { subject: 'MERN Stack', totalClasses: 0, presentClasses: 0, absentClasses: 0, percentage: 100 },
    { subject: 'Lab', totalClasses: 0, presentClasses: 0, absentClasses: 0, percentage: 100 },
    { subject: 'Advanced Excel', totalClasses: 0, presentClasses: 0, absentClasses: 0, percentage: 0 },
  ],
  updatedAt: 1797081000000,
};

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatIsoDateLocal(date: Date): string {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIsoDate(): string {
  return formatIsoDateLocal(new Date());
}

export function formatMonthKeyLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const mIdx = Number(mStr) - 1;
  if (!Number.isInteger(y) || mIdx < 0 || mIdx > 11) return monthKey;
  return `${MONTH_NAMES[mIdx]} ${y}`;
}

export function calculateAttendancePercentage(present: number, total: number): number {
  return calculateAttendancePct(present, total);
}

/**
 * Computes Overall Attendance dynamically from:
 * 1. Verified Historical Record (11 June 2025 - 1 May 2026: 620 classes, 465 present, 155 absent)
 * 2. Verified Monthly Baselines (May 2026 - December 2026: 537 classes, 478 present, 59 absent)
 * 3. Any unique non-overlapping manual class records added from 12 Dec 2026 onwards (or in unbaselined months)
 */
export function computeBcaOverallStats(
  records: AttendanceRecordMap,
  ledger: BcaLedgerConfig
): AttendanceSummaryStats {
  const histTotal = ledger.historicalRecord.totalClasses;
  const histPresent = ledger.historicalRecord.presentClasses;

  let monthlyVerifiedClasses = 0;
  let monthlyVerifiedPresent = 0;
  for (const mBase of Object.values(ledger.monthlyBaselines)) {
    monthlyVerifiedClasses += mBase.totalClasses;
    monthlyVerifiedPresent += mBase.presentClasses;
  }

  let manualAddedClasses = 0;
  let manualAddedPresent = 0;
  let daysMarked = 0;

  for (const [dateKey, day] of Object.entries(records)) {
    if (!day || !Array.isArray(day.classes) || day.classes.length === 0) continue;
    daysMarked++;
    const check = doesDateCountIncrementally(dateKey, ledger);
    if (!check.countsTowardOverall) continue;
    for (const cls of day.classes) {
      manualAddedClasses++;
      if (cls.status === 'present') manualAddedPresent++;
    }
  }

  const totalClasses = histTotal + monthlyVerifiedClasses + manualAddedClasses;
  const presentClasses = histPresent + monthlyVerifiedPresent + manualAddedPresent;
  const absentClasses = Math.max(0, totalClasses - presentClasses);

  return {
    totalClasses,
    presentClasses,
    absentClasses,
    percentage: calculateAttendancePct(presentClasses, totalClasses),
    daysMarked,
    historicalClasses: histTotal,
    historicalPresent: histPresent,
    monthlyVerifiedClasses,
    monthlyVerifiedPresent,
    manualAddedClasses,
    manualAddedPresent,
  };
}

/**
 * Computes a single YYYY-MM month report without ever overlapping the Historical Record (ended 1 May 2026)
 * or double-counting imported monthly baselines.
 */
export function computeBcaMonthReport(
  records: AttendanceRecordMap,
  ledger: BcaLedgerConfig,
  monthKey: string
): MonthlyAttendanceReport {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  const baseline = ledger.monthlyBaselines[monthKey] || null;
  const isHistoricalOnlyMonth =
    !baseline && monthKey >= '2025-06' && monthKey <= '2026-04';

  const baselineTotalClasses = baseline ? baseline.totalClasses : 0;
  const baselinePresentClasses = baseline ? baseline.presentClasses : 0;
  const baselineAbsentClasses = Math.max(0, baselineTotalClasses - baselinePresentClasses);

  let manualClassesCount = 0;
  let manualPresentCount = 0;
  let daysMarked = 0;

  const prefix = `${monthKey}-`;
  for (const [dateKey, day] of Object.entries(records)) {
    if (!dateKey.startsWith(prefix)) continue;
    if (!day || !Array.isArray(day.classes) || day.classes.length === 0) continue;
    daysMarked++;
    const check = doesDateCountIncrementally(dateKey, ledger);
    if (!check.countsTowardMonth) continue;
    for (const cls of day.classes) {
      manualClassesCount++;
      if (cls.status === 'present') manualPresentCount++;
    }
  }

  const totalClasses = baselineTotalClasses + manualClassesCount;
  const presentClasses = baselinePresentClasses + manualPresentCount;
  const absentClasses = Math.max(0, totalClasses - presentClasses);

  return {
    monthKey,
    year,
    monthIndex,
    monthName: MONTH_NAMES[monthIndex] || monthKey,
    shortName: MONTH_SHORT_NAMES[monthIndex] || monthKey,
    totalClasses,
    presentClasses,
    absentClasses,
    percentage: calculateAttendancePct(presentClasses, totalClasses),
    daysMarked,
    hasVerifiedBaseline: Boolean(baseline),
    isHistoricalOnlyMonth,
    baselineTotalClasses,
    baselinePresentClasses,
    baselineAbsentClasses,
    baselineNote: baseline?.note,
    manualClassesCount,
  };
}

/**
 * Builds the exact chronological monthly list:
 * Oct 2025 -> Dec 2026 (required order) plus any additional months with marked records (e.g. Jan 2027+).
 */
export function computeChronologicalMonthlyReports(
  records: AttendanceRecordMap,
  ledger: BcaLedgerConfig
): MonthlyAttendanceReport[] {
  const keySet = new Set<string>(BCA_CHRONOLOGICAL_MONTH_KEYS);
  for (const mKey of Object.keys(ledger.monthlyBaselines)) {
    keySet.add(mKey);
  }
  for (const dateKey of Object.keys(records)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      const mKey = dateKey.slice(0, 7);
      keySet.add(mKey);
    }
  }
  const sortedKeys = Array.from(keySet).sort((a, b) => a.localeCompare(b));
  return sortedKeys.map((mKey) => computeBcaMonthReport(records, ledger, mKey));
}

export function buildAttendanceHistoryRows(
  records: AttendanceRecordMap,
  ledger: BcaLedgerConfig
): AttendanceHistoryRow[] {
  const rows: AttendanceHistoryRow[] = [];

  for (const [dateKey, day] of Object.entries(records)) {
    if (!day || !Array.isArray(day.classes)) continue;
    const [yStr, mStr] = dateKey.split('-');
    const year = Number(yStr);
    const monthIndex = Number(mStr) - 1;
    const monthKey = dateKey.slice(0, 7);
    const monthLabel = formatMonthKeyLabel(monthKey);
    const inc = doesDateCountIncrementally(dateKey, ledger);

    for (const cls of day.classes) {
      const subject = normalizeBcaSubjectName(cls.subject);
      const slot = typeof cls.slot === 'number' && cls.slot >= 1 ? cls.slot : 1;
      rows.push({
        rowKey: `${dateKey}__${cls.id}__${subject}__${slot}`,
        date: dateKey,
        monthKey,
        monthLabel,
        year: Number.isInteger(year) ? year : 2026,
        monthIndex: Number.isInteger(monthIndex) ? monthIndex : 0,
        classId: cls.id,
        classNumber: cls.classNumber,
        slot,
        subject,
        status: cls.status,
        note: cls.note || day.note,
        countsIncrementally: inc.countsTowardOverall,
        updatedAt: cls.updatedAt || day.updatedAt || 0,
      });
    }
  }

  return rows.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    if (a.subject !== b.subject) return a.subject.localeCompare(b.subject);
    return a.slot - b.slot;
  });
}

/**
 * Computes subject-wise metrics for all 8 BCA 3rd Semester subjects in exact order.
 * Never fabricates class counts by dividing monthly/historical totals evenly across subjects.
 */
export function computeBcaSubjectSummaries(
  records: AttendanceRecordMap,
  ledger: BcaLedgerConfig
): SubjectAttendanceSummary[] {
  const allRows = buildAttendanceHistoryRows(records, ledger);

  return BCA_SEM3_SUBJECTS.map((subject, idx) => {
    const subjectRows = allRows.filter((r) => r.subject === subject);
    const totalClasses = subjectRows.length;
    const presentClasses = subjectRows.filter((r) => r.status === 'present').length;
    const absentClasses = totalClasses - presentClasses;
    const percentage = calculateAttendancePct(presentClasses, totalClasses);

    const refObj = ledger.subjectReferences.find((s) => s.subject === subject);
    const erpReferencePercentage = refObj ? refObj.erpPercentage : null;

    const monthMap = new Map<string, { total: number; present: number }>();
    for (const row of subjectRows) {
      const prev = monthMap.get(row.monthKey) || { total: 0, present: 0 };
      prev.total += 1;
      if (row.status === 'present') prev.present += 1;
      monthMap.set(row.monthKey, prev);
    }

    const monthlyBreakdown = Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([monthKey, counts]) => ({
        monthKey,
        label: formatMonthKeyLabel(monthKey),
        totalClasses: counts.total,
        presentClasses: counts.present,
        absentClasses: counts.total - counts.present,
        percentage: calculateAttendancePct(counts.present, counts.total),
      }));

    return {
      order: idx + 1,
      subject,
      totalClasses,
      presentClasses,
      absentClasses,
      percentage,
      erpReferencePercentage,
      hasMarkedRecords: totalClasses > 0,
      records: subjectRows,
      monthlyBreakdown,
    };
  });
}

export function computeOverallStats(
  records: AttendanceRecordMap,
  _erpSync?: ErpAttendanceSnapshot | null,
  ledger?: BcaLedgerConfig | null
): AttendanceSummaryStats {
  return computeBcaOverallStats(records, ledger || createDefaultBcaLedger());
}

export function computeMonthlyStats(
  records: AttendanceRecordMap,
  year: number,
  monthIndex: number,
  _erpSync?: ErpAttendanceSnapshot | null,
  ledger?: BcaLedgerConfig | null
): MonthlyAttendanceReport {
  const monthKey = `${String(year).padStart(4, '0')}-${String(monthIndex + 1).padStart(2, '0')}`;
  return computeBcaMonthReport(records, ledger || createDefaultBcaLedger(), monthKey);
}

export function computeYearlyMonthlyReports(
  records: AttendanceRecordMap,
  year: number,
  _erpSync?: ErpAttendanceSnapshot | null,
  ledger?: BcaLedgerConfig | null
): MonthlyAttendanceReport[] {
  const activeLedger = ledger || createDefaultBcaLedger();
  return Array.from({ length: 12 }, (_, idx) => {
    const monthKey = `${String(year).padStart(4, '0')}-${String(idx + 1).padStart(2, '0')}`;
    return computeBcaMonthReport(records, activeLedger, monthKey);
  });
}

export function createDefaultClasses(count: number, status: AttendanceStatus = 'present'): AttendanceClassEntry[] {
  const safeCount = Math.max(1, Math.min(50, Math.floor(count)));
  return Array.from({ length: safeCount }, (_, i) => ({
    id: `cls_${i + 1}`,
    classNumber: i + 1,
    status,
  }));
}

export function getStoredAttendanceAccountToken(): string | null {
  try {
    return localStorage.getItem(ATTENDANCE_ACCOUNT_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredAttendanceAccountUser(): AttendanceUserSession | null {
  try {
    const raw = localStorage.getItem(ATTENDANCE_ACCOUNT_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AttendanceUserSession;
  } catch {
    return null;
  }
}

function setStoredAttendanceAccount(user: AttendanceUserSession | null, token?: string) {
  try {
    if (!user || !token) {
      localStorage.removeItem(ATTENDANCE_ACCOUNT_TOKEN_KEY);
      localStorage.removeItem(ATTENDANCE_ACCOUNT_USER_KEY);
    } else {
      localStorage.setItem(ATTENDANCE_ACCOUNT_TOKEN_KEY, token);
      localStorage.setItem(ATTENDANCE_ACCOUNT_USER_KEY, JSON.stringify(user));
    }
  } catch {}
}

export function loadGuestAttendanceRecords(): AttendanceRecordMap {
  try {
    const raw = localStorage.getItem(ATTENDANCE_GUEST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveGuestAttendanceRecords(records: AttendanceRecordMap): void {
  try {
    localStorage.setItem(ATTENDANCE_GUEST_KEY, JSON.stringify(records));
  } catch {}
}

export function clearGuestAttendanceRecords(): void {
  try {
    localStorage.removeItem(ATTENDANCE_GUEST_KEY);
  } catch {}
}

function loadUserCache(userId: string): AttendanceRecordMap {
  try {
    const raw = localStorage.getItem(`${ATTENDANCE_CACHE_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveUserCache(userId: string, records: AttendanceRecordMap): void {
  try {
    localStorage.setItem(`${ATTENDANCE_CACHE_PREFIX}${userId}`, JSON.stringify(records));
  } catch {}
}

async function buildAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const adminToken = getAdminToken();
  const accountToken = getStoredAttendanceAccountToken();

  if (adminToken) {
    headers['Authorization'] = `Bearer ${adminToken}`;
  } else if (accountToken) {
    headers['Authorization'] = `Bearer ${accountToken}`;
  }

  if (auth.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) {
        headers['X-Firebase-Id-Token'] = idToken;
      }
    } catch {}
  }

  return headers;
}

export async function resolveActiveAttendanceSession(): Promise<AttendanceUserSession | null> {
  const headers = await buildAuthHeaders();
  if (!headers['Authorization'] && !headers['X-Firebase-Id-Token']) {
    return null;
  }

  try {
    const res = await fetch('/api/attendance/auth/me', { headers });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.authenticated && data.user) {
      if (data.user.authType === 'account') {
        const token = getStoredAttendanceAccountToken();
        if (token) setStoredAttendanceAccount(data.user, token);
      }
      return data.user as AttendanceUserSession;
    }
    if (getStoredAttendanceAccountToken() && !getAdminToken()) {
      setStoredAttendanceAccount(null);
    }
    return null;
  } catch {
    return getStoredAttendanceAccountUser();
  }
}

export async function registerAttendanceAccount(
  name: string,
  identifier: string,
  password: string
): Promise<{ success: boolean; user?: AttendanceUserSession; error?: string }> {
  try {
    const res = await fetch('/api/attendance/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, identifier, password }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Could not create account' };
    }
    setStoredAttendanceAccount(data.user, data.sessionToken);
    return { success: true, user: data.user };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error creating account' };
  }
}

export async function loginAttendanceAccount(
  identifier: string,
  password: string
): Promise<{ success: boolean; user?: AttendanceUserSession; error?: string }> {
  try {
    const res = await fetch('/api/attendance/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Invalid credentials' };
    }
    setStoredAttendanceAccount(data.user, data.sessionToken);
    return { success: true, user: data.user };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error logging in' };
  }
}

export async function logoutAttendanceAccount(): Promise<void> {
  const token = getStoredAttendanceAccountToken();
  if (token) {
    try {
      await fetch('/api/attendance/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {}
  }
  setStoredAttendanceAccount(null);
}

async function fetchFirestoreAttendance(uid: string): Promise<AttendanceRecordMap> {
  const path = `users/${uid}/attendance`;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'attendance'));
    const map: AttendanceRecordMap = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data() as AttendanceDayRecord;
      if (data && data.date && Array.isArray(data.classes)) {
        map[data.date] = data;
      }
    });
    return map;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return {};
  }
}

export async function loadAttendanceRecordsForSession(
  session: AttendanceUserSession | null
): Promise<AttendanceRecordMap> {
  if (!session) {
    return loadGuestAttendanceRecords();
  }

  let serverRecords: AttendanceRecordMap = loadUserCache(session.userId);
  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/attendance', { headers });
    if (res.ok) {
      const data = await res.json();
      if (data.records && typeof data.records === 'object') {
        serverRecords = data.records;
      }
    }
  } catch {}

  if (auth.currentUser && session.authType === 'firebase') {
    const cloudRecords = await fetchFirestoreAttendance(auth.currentUser.uid);
    const merged: AttendanceRecordMap = { ...serverRecords };
    for (const [dateKey, cloudDay] of Object.entries(cloudRecords)) {
      const existing = merged[dateKey];
      if (!existing || (cloudDay.updatedAt || 0) > (existing.updatedAt || 0)) {
        merged[dateKey] = cloudDay;
      }
    }
    saveUserCache(session.userId, merged);
    return merged;
  }

  saveUserCache(session.userId, serverRecords);
  return serverRecords;
}

function upgradeLedgerIfNeeded(candidate: BcaLedgerConfig | null): BcaLedgerConfig {
  const def = createDefaultBcaLedger();
  if (
    !candidate ||
    typeof candidate !== 'object' ||
    !candidate.historicalRecord ||
    !candidate.monthlyBaselines
  ) {
    return def;
  }
  const mergedBaselines = { ...def.monthlyBaselines };
  for (const [mKey, mVal] of Object.entries(candidate.monthlyBaselines)) {
    if (!mVal || typeof mVal !== 'object') continue;
    // Remove old 23-class or 38-class December total; preserve 37-class updated December total
    if (mKey === '2026-12' && (mVal.totalClasses === 23 || mVal.totalClasses === 38)) {
      continue;
    }
    if (!mergedBaselines[mKey]) {
      mergedBaselines[mKey] = mVal;
    }
  }
  return {
    ...def,
    schemaVersion: BCA_LEDGER_SCHEMA_VERSION,
    monthlyBaselines: mergedBaselines,
    updatedAt: Math.max(candidate.updatedAt || 0, def.updatedAt),
  };
}

function loadGuestBcaLedger(): BcaLedgerConfig {
  try {
    const raw = localStorage.getItem(ATTENDANCE_LEDGER_GUEST_KEY);
    if (!raw) {
      const def = createDefaultBcaLedger();
      localStorage.setItem(ATTENDANCE_LEDGER_GUEST_KEY, JSON.stringify(def));
      return def;
    }
    const parsed = JSON.parse(raw) as BcaLedgerConfig;
    const upgraded = upgradeLedgerIfNeeded(parsed);
    localStorage.setItem(ATTENDANCE_LEDGER_GUEST_KEY, JSON.stringify(upgraded));
    return upgraded;
  } catch {
    return createDefaultBcaLedger();
  }
}

function saveGuestBcaLedger(ledger: BcaLedgerConfig): void {
  try {
    localStorage.setItem(ATTENDANCE_LEDGER_GUEST_KEY, JSON.stringify(ledger));
  } catch {}
}

function loadUserBcaLedgerCache(userId: string): BcaLedgerConfig | null {
  try {
    const raw = localStorage.getItem(`${ATTENDANCE_LEDGER_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    return upgradeLedgerIfNeeded(JSON.parse(raw) as BcaLedgerConfig);
  } catch {
    return null;
  }
}

function saveUserBcaLedgerCache(userId: string, ledger: BcaLedgerConfig): void {
  try {
    localStorage.setItem(`${ATTENDANCE_LEDGER_CACHE_PREFIX}${userId}`, JSON.stringify(ledger));
  } catch {}
}

export async function loadBcaLedgerForSession(
  session: AttendanceUserSession | null
): Promise<BcaLedgerConfig> {
  if (!session) {
    return loadGuestBcaLedger();
  }

  let activeLedger: BcaLedgerConfig =
    loadUserBcaLedgerCache(session.userId) || createDefaultBcaLedger();

  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/attendance/ledger', { headers });
    if (res.ok) {
      const data = await res.json();
      if (data.ledger) {
        activeLedger = upgradeLedgerIfNeeded(data.ledger);
        saveUserBcaLedgerCache(session.userId, activeLedger);
      }
    }
  } catch {}

  if (auth.currentUser && session.authType === 'firebase') {
    const docPath = `users/${auth.currentUser.uid}/attendance_ledger/bca_sem3`;
    try {
      const snap = await getDoc(doc(db, 'users', auth.currentUser.uid, 'attendance_ledger', 'bca_sem3'));
      if (snap.exists()) {
        const cloudLedger = upgradeLedgerIfNeeded(snap.data() as BcaLedgerConfig);
        if ((cloudLedger.updatedAt || 0) >= (activeLedger.updatedAt || 0)) {
          activeLedger = cloudLedger;
          saveUserBcaLedgerCache(session.userId, activeLedger);
        }
      } else {
        setDoc(
          doc(db, 'users', auth.currentUser.uid, 'attendance_ledger', 'bca_sem3'),
          activeLedger
        ).catch((err) => handleFirestoreError(err, OperationType.WRITE, docPath));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, docPath);
    }
  }

  saveUserBcaLedgerCache(session.userId, activeLedger);
  return activeLedger;
}

export async function saveBcaLedgerForSession(
  session: AttendanceUserSession | null,
  ledger: BcaLedgerConfig
): Promise<{ success: boolean; ledger: BcaLedgerConfig; error?: string }> {
  const cleanLedger = upgradeLedgerIfNeeded({ ...ledger, updatedAt: Date.now() });

  if (!session) {
    saveGuestBcaLedger(cleanLedger);
    return { success: true, ledger: cleanLedger };
  }

  if (auth.currentUser && session.authType === 'firebase') {
    const docPath = `users/${auth.currentUser.uid}/attendance_ledger/bca_sem3`;
    setDoc(doc(db, 'users', auth.currentUser.uid, 'attendance_ledger', 'bca_sem3'), cleanLedger)
      .catch((err) => handleFirestoreError(err, OperationType.WRITE, docPath));
  }

  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/attendance/ledger', {
      method: 'PUT',
      headers,
      body: JSON.stringify(cleanLedger),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, ledger: cleanLedger, error: data.error || 'Failed to save ledger' };
    }
    saveUserBcaLedgerCache(session.userId, data.ledger);
    return { success: true, ledger: data.ledger };
  } catch (err: any) {
    saveUserBcaLedgerCache(session.userId, cleanLedger);
    return { success: true, ledger: cleanLedger, error: err.message };
  }
}

export interface MarkSubjectAttendanceInput {
  date: string;
  subject: string;
  status: AttendanceStatus;
  slot?: number;
  note?: string;
  allowOverwrite?: boolean;
  classId?: string;
}

export async function markSingleSubjectAttendance(
  session: AttendanceUserSession | null,
  currentRecords: AttendanceRecordMap,
  input: MarkSubjectAttendanceInput
): Promise<{
  success: boolean;
  duplicate?: boolean;
  existingEntry?: AttendanceClassEntry;
  records: AttendanceRecordMap;
  error?: string;
}> {
  const cleanSubject = normalizeBcaSubjectName(input.subject);
  const slot = typeof input.slot === 'number' && input.slot >= 1 ? Math.floor(input.slot) : 1;
  const dateKey = input.date.trim();
  const cleanNote = input.note?.trim().slice(0, 200);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return { success: false, records: currentRecords, error: 'Please pick a valid date.' };
  }

  const existingDay = currentRecords[dateKey];
  const existingClasses = existingDay ? [...existingDay.classes] : [];
  const matchIdx = existingClasses.findIndex((c) => {
    if (input.classId && c.id === input.classId) return true;
    const sub = normalizeBcaSubjectName(c.subject);
    const cSlot = typeof c.slot === 'number' ? c.slot : 1;
    return sub === cleanSubject && cSlot === slot;
  });

  if (matchIdx !== -1 && !input.allowOverwrite) {
    return {
      success: false,
      duplicate: true,
      existingEntry: existingClasses[matchIdx],
      records: currentRecords,
      error: `${cleanSubject} (Class #${slot}) on ${dateKey} is already marked (${existingClasses[matchIdx].status.toUpperCase()}).`,
    };
  }

  const nextId =
    matchIdx !== -1
      ? existingClasses[matchIdx].id
      : `cls_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const nextEntry: AttendanceClassEntry = {
    id: nextId,
    classNumber: matchIdx !== -1 ? matchIdx + 1 : existingClasses.length + 1,
    subject: cleanSubject,
    slot,
    ...(cleanNote ? { note: cleanNote } : {}),
    status: input.status,
    updatedAt: Date.now(),
  };

  if (matchIdx !== -1) {
    existingClasses[matchIdx] = nextEntry;
  } else {
    existingClasses.push(nextEntry);
  }

  const nextDayRecord: AttendanceDayRecord = {
    date: dateKey,
    classes: existingClasses.map((c, idx) => ({ ...c, classNumber: idx + 1 })),
    ...(existingDay?.note ? { note: existingDay.note } : {}),
    updatedAt: Date.now(),
  };

  if (!session) {
    const next = { ...currentRecords, [dateKey]: nextDayRecord };
    saveGuestAttendanceRecords(next);
    return { success: true, records: next };
  }

  if (auth.currentUser && session.authType === 'firebase') {
    const docPath = `users/${auth.currentUser.uid}/attendance/${dateKey}`;
    setDoc(doc(db, 'users', auth.currentUser.uid, 'attendance', dateKey), nextDayRecord)
      .catch((err) => handleFirestoreError(err, OperationType.WRITE, docPath));
  }

  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/attendance/mark', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        date: dateKey,
        subject: cleanSubject,
        status: input.status,
        slot,
        note: cleanNote,
        allowOverwrite: Boolean(input.allowOverwrite),
        classId: input.classId,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        duplicate: Boolean(data.duplicate),
        existingEntry: data.existingEntry,
        records: currentRecords,
        error: data.error || 'Could not mark attendance.',
      };
    }
    const nextRecords = data.records as AttendanceRecordMap;
    saveUserCache(session.userId, nextRecords);
    return { success: true, records: nextRecords };
  } catch (err: any) {
    const next = { ...currentRecords, [dateKey]: nextDayRecord };
    saveUserCache(session.userId, next);
    return {
      success: true,
      records: next,
      error: err.message || 'Saved to local cache; server unreachable',
    };
  }
}

export async function deleteSingleClassEntry(
  session: AttendanceUserSession | null,
  currentRecords: AttendanceRecordMap,
  dateKey: string,
  classId: string
): Promise<{ success: boolean; records: AttendanceRecordMap; error?: string }> {
  const existingDay = currentRecords[dateKey];
  if (!existingDay) return { success: true, records: currentRecords };

  const remaining = existingDay.classes
    .filter((c) => c.id !== classId)
    .map((c, idx) => ({ ...c, classNumber: idx + 1 }));

  const nextRecords = { ...currentRecords };
  if (remaining.length === 0) {
    delete nextRecords[dateKey];
  } else {
    nextRecords[dateKey] = {
      ...existingDay,
      classes: remaining,
      updatedAt: Date.now(),
    };
  }

  if (!session) {
    saveGuestAttendanceRecords(nextRecords);
    return { success: true, records: nextRecords };
  }

  if (auth.currentUser && session.authType === 'firebase') {
    const docPath = `users/${auth.currentUser.uid}/attendance/${dateKey}`;
    if (remaining.length === 0) {
      deleteDoc(doc(db, 'users', auth.currentUser.uid, 'attendance', dateKey)).catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, docPath)
      );
    } else {
      setDoc(
        doc(db, 'users', auth.currentUser.uid, 'attendance', dateKey),
        nextRecords[dateKey]
      ).catch((err) => handleFirestoreError(err, OperationType.WRITE, docPath));
    }
  }

  try {
    const headers = await buildAuthHeaders();
    const res = await fetch(
      `/api/attendance/${encodeURIComponent(dateKey)}/${encodeURIComponent(classId)}`,
      { method: 'DELETE', headers }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        records: currentRecords,
        error: data.error || 'Could not delete class entry.',
      };
    }
    const serverRecords = data.records as AttendanceRecordMap;
    saveUserCache(session.userId, serverRecords);
    return { success: true, records: serverRecords };
  } catch (err: any) {
    saveUserCache(session.userId, nextRecords);
    return { success: true, records: nextRecords, error: err.message };
  }
}

export async function saveAttendanceDayRecord(
  session: AttendanceUserSession | null,
  record: AttendanceDayRecord
): Promise<{ success: boolean; records: AttendanceRecordMap; error?: string }> {
  const cleanRecord: AttendanceDayRecord = {
    date: record.date,
    classes: record.classes.map((c, idx) => ({
      id: c.id || `cls_${idx + 1}`,
      classNumber: idx + 1,
      ...(c.subject && c.subject.trim()
        ? { subject: normalizeBcaSubjectName(c.subject.trim().slice(0, 80)) }
        : {}),
      slot: typeof c.slot === 'number' && c.slot >= 1 ? c.slot : 1,
      ...(c.note && c.note.trim() ? { note: c.note.trim().slice(0, 200) } : {}),
      status: c.status,
      updatedAt: c.updatedAt || Date.now(),
    })),
    ...(record.note && record.note.trim() ? { note: record.note.trim().slice(0, 300) } : {}),
    updatedAt: Date.now(),
  };

  if (!session) {
    const current = loadGuestAttendanceRecords();
    const next = { ...current, [cleanRecord.date]: cleanRecord };
    saveGuestAttendanceRecords(next);
    return { success: true, records: next };
  }

  if (auth.currentUser && session.authType === 'firebase') {
    const docPath = `users/${auth.currentUser.uid}/attendance/${cleanRecord.date}`;
    setDoc(doc(db, 'users', auth.currentUser.uid, 'attendance', cleanRecord.date), cleanRecord)
      .catch((err) => handleFirestoreError(err, OperationType.WRITE, docPath));
  }

  try {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/attendance/${encodeURIComponent(cleanRecord.date)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(cleanRecord),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        records: loadUserCache(session.userId),
        error: data.error || 'Failed to save attendance on server',
      };
    }
    const nextRecords = data.records as AttendanceRecordMap;
    saveUserCache(session.userId, nextRecords);
    return { success: true, records: nextRecords };
  } catch (err: any) {
    const cached = loadUserCache(session.userId);
    const next = { ...cached, [cleanRecord.date]: cleanRecord };
    saveUserCache(session.userId, next);
    return {
      success: true,
      records: next,
      error: err.message || 'Saved to offline cache; server unreachable',
    };
  }
}

export async function deleteAttendanceDayRecord(
  session: AttendanceUserSession | null,
  dateKey: string
): Promise<{ success: boolean; records: AttendanceRecordMap; error?: string }> {
  if (!session) {
    const current = { ...loadGuestAttendanceRecords() };
    delete current[dateKey];
    saveGuestAttendanceRecords(current);
    return { success: true, records: current };
  }

  if (auth.currentUser && session.authType === 'firebase') {
    const docPath = `users/${auth.currentUser.uid}/attendance/${dateKey}`;
    deleteDoc(doc(db, 'users', auth.currentUser.uid, 'attendance', dateKey)).catch((err) =>
      handleFirestoreError(err, OperationType.DELETE, docPath)
    );
  }

  try {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/attendance/${encodeURIComponent(dateKey)}`, {
      method: 'DELETE',
      headers,
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        records: loadUserCache(session.userId),
        error: data.error || 'Failed to delete day record',
      };
    }
    const nextRecords = data.records as AttendanceRecordMap;
    saveUserCache(session.userId, nextRecords);
    return { success: true, records: nextRecords };
  } catch (err: any) {
    return {
      success: false,
      records: loadUserCache(session.userId),
      error: err.message || 'Failed to delete day record',
    };
  }
}

export async function importGuestRecordsToAccount(
  session: AttendanceUserSession,
  guestRecords: AttendanceRecordMap
): Promise<{ success: boolean; records: AttendanceRecordMap; importedCount?: number; error?: string }> {
  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/attendance/import', {
      method: 'POST',
      headers,
      body: JSON.stringify({ records: guestRecords }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        records: loadUserCache(session.userId),
        error: data.error || 'Failed to sync local records',
      };
    }
    const nextRecords = data.records as AttendanceRecordMap;
    saveUserCache(session.userId, nextRecords);
    clearGuestAttendanceRecords();
    return { success: true, records: nextRecords, importedCount: data.importedCount };
  } catch (err: any) {
    return {
      success: false,
      records: loadUserCache(session.userId),
      error: err.message || 'Sync error',
    };
  }
}

function migrateLegacyErpSnapshot(snap: ErpAttendanceSnapshot | null): ErpAttendanceSnapshot | null {
  if (!snap) return null;
  if (
    typeof snap.asOfDate === 'string' &&
    snap.asOfDate.startsWith('2026-12') &&
    (snap.totalClasses === 23 || snap.totalClasses === 38)
  ) {
    return {
      ...snap,
      totalClasses: 37,
      presentClasses: 37,
      absentClasses: 0,
      updatedAt: Math.max(snap.updatedAt || 0, Date.now()),
    };
  }
  return snap;
}

function loadGuestErpSync(): ErpAttendanceSnapshot | null {
  try {
    const raw = localStorage.getItem(ATTENDANCE_ERP_GUEST_KEY);
    if (!raw) return null;
    const migrated = migrateLegacyErpSnapshot(JSON.parse(raw) as ErpAttendanceSnapshot);
    if (migrated) saveGuestErpSync(migrated);
    return migrated;
  } catch {
    return null;
  }
}

function saveGuestErpSync(snapshot: ErpAttendanceSnapshot | null): void {
  try {
    if (!snapshot) localStorage.removeItem(ATTENDANCE_ERP_GUEST_KEY);
    else localStorage.setItem(ATTENDANCE_ERP_GUEST_KEY, JSON.stringify(snapshot));
  } catch {}
}

function loadUserErpCache(userId: string): ErpAttendanceSnapshot | null {
  try {
    const raw = localStorage.getItem(`${ATTENDANCE_ERP_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    return migrateLegacyErpSnapshot(JSON.parse(raw) as ErpAttendanceSnapshot);
  } catch {
    return null;
  }
}

function saveUserErpCache(userId: string, snapshot: ErpAttendanceSnapshot | null): void {
  try {
    if (!snapshot) localStorage.removeItem(`${ATTENDANCE_ERP_CACHE_PREFIX}${userId}`);
    else localStorage.setItem(`${ATTENDANCE_ERP_CACHE_PREFIX}${userId}`, JSON.stringify(snapshot));
  } catch {}
}

function isErpDefaultDismissed(userId?: string): boolean {
  try {
    const key = userId ? `${ATTENDANCE_ERP_DISMISSED_KEY}_${userId}` : ATTENDANCE_ERP_DISMISSED_KEY;
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function setErpDefaultDismissed(dismissed: boolean, userId?: string): void {
  try {
    const key = userId ? `${ATTENDANCE_ERP_DISMISSED_KEY}_${userId}` : ATTENDANCE_ERP_DISMISSED_KEY;
    if (dismissed) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {}
}

function shouldUseDefaultCimageErp(session: AttendanceUserSession | null): boolean {
  if (!session) return !isErpDefaultDismissed();
  if (session.authType === 'admin') return !isErpDefaultDismissed(session.userId);
  const ident = (session.identifier || '').toLowerCase();
  if (ident === 'bk372.in@gmail.com' || ident.includes('vishal')) {
    return !isErpDefaultDismissed(session.userId);
  }
  return false;
}

export async function loadErpSyncForSession(
  session: AttendanceUserSession | null
): Promise<ErpAttendanceSnapshot | null> {
  if (!session) {
    const guest = loadGuestErpSync();
    if (guest) return guest;
    return shouldUseDefaultCimageErp(null) ? DEFAULT_CIMAGE_ERP_SNAPSHOT : null;
  }

  let serverErp: ErpAttendanceSnapshot | null = loadUserErpCache(session.userId);
  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/attendance/erp-sync', { headers });
    if (res.ok) {
      const data = await res.json();
      serverErp = migrateLegacyErpSnapshot(data.erpSync || null);
      saveUserErpCache(session.userId, serverErp);
    }
  } catch {}

  if (auth.currentUser && session.authType === 'firebase') {
    const docPath = `users/${auth.currentUser.uid}/attendance_sync/erp`;
    try {
      const snap = await getDoc(doc(db, 'users', auth.currentUser.uid, 'attendance_sync', 'erp'));
      if (snap.exists()) {
        const cloudErp = migrateLegacyErpSnapshot(snap.data() as ErpAttendanceSnapshot);
        if (cloudErp && (!serverErp || (cloudErp.updatedAt || 0) > (serverErp.updatedAt || 0))) {
          serverErp = cloudErp;
          saveUserErpCache(session.userId, serverErp);
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, docPath);
    }
  }

  if (!serverErp && shouldUseDefaultCimageErp(session)) {
    return DEFAULT_CIMAGE_ERP_SNAPSHOT;
  }

  return serverErp;
}

export async function saveErpSyncForSession(
  session: AttendanceUserSession | null,
  snapshot: ErpAttendanceSnapshot
): Promise<{ success: boolean; erpSync: ErpAttendanceSnapshot | null; error?: string }> {
  const clean: ErpAttendanceSnapshot = {
    sourceName: snapshot.sourceName?.trim() || 'CIMAGE ERP',
    portalUrl: snapshot.portalUrl?.trim() || 'https://erp.cimagepatna.com/dashboard',
    ...(snapshot.studentId?.trim() ? { studentId: snapshot.studentId.trim().slice(0, 64) } : {}),
    asOfDate: snapshot.asOfDate,
    totalClasses: Math.max(0, Math.floor(snapshot.totalClasses)),
    presentClasses: Math.max(
      0,
      Math.min(Math.floor(snapshot.totalClasses), Math.floor(snapshot.presentClasses))
    ),
    absentClasses: Math.max(
      0,
      Math.floor(snapshot.totalClasses) -
        Math.max(0, Math.min(Math.floor(snapshot.totalClasses), Math.floor(snapshot.presentClasses)))
    ),
    ...(snapshot.subjects && snapshot.subjects.length > 0 ? { subjects: snapshot.subjects } : {}),
    updatedAt: Date.now(),
  };

  setErpDefaultDismissed(false, session?.userId);

  if (!session) {
    saveGuestErpSync(clean);
    return { success: true, erpSync: clean };
  }

  if (auth.currentUser && session.authType === 'firebase') {
    const docPath = `users/${auth.currentUser.uid}/attendance_sync/erp`;
    setDoc(doc(db, 'users', auth.currentUser.uid, 'attendance_sync', 'erp'), clean)
      .catch((err) => handleFirestoreError(err, OperationType.WRITE, docPath));
  }

  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/attendance/erp-sync', {
      method: 'PUT',
      headers,
      body: JSON.stringify(clean),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        erpSync: loadUserErpCache(session.userId),
        error: data.error || 'Failed to save ERP sync',
      };
    }
    saveUserErpCache(session.userId, data.erpSync);
    return { success: true, erpSync: data.erpSync };
  } catch (err: any) {
    saveUserErpCache(session.userId, clean);
    return {
      success: true,
      erpSync: clean,
      error: err.message || 'Saved locally; server unreachable',
    };
  }
}

export async function deleteErpSyncForSession(
  session: AttendanceUserSession | null
): Promise<{ success: boolean; error?: string }> {
  setErpDefaultDismissed(true, session?.userId);

  if (!session) {
    saveGuestErpSync(null);
    return { success: true };
  }

  if (auth.currentUser && session.authType === 'firebase') {
    const docPath = `users/${auth.currentUser.uid}/attendance_sync/erp`;
    deleteDoc(doc(db, 'users', auth.currentUser.uid, 'attendance_sync', 'erp'))
      .catch((err) => handleFirestoreError(err, OperationType.DELETE, docPath));
  }

  try {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/attendance/erp-sync', {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { success: false, error: data.error || 'Failed to clear ERP sync' };
    }
    saveUserErpCache(session.userId, null);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error clearing ERP sync' };
  }
}

export interface ParsedErpClipboardResult {
  studentName?: string;
  totalClasses?: number;
  presentClasses?: number;
  absentClasses?: number;
  percentageHint?: number;
  subjects: ErpSubjectBreakdown[];
  dailyRecords: AttendanceRecordMap;
  detectedSummary: string;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

export function parseCimageErpClipboardText(rawText: string): ParsedErpClipboardResult {
  const input = (rawText || '').trim();
  const result: ParsedErpClipboardResult = {
    subjects: [],
    dailyRecords: {},
    detectedSummary: '',
  };
  if (!input) return result;

  const isHtml = /<[a-z][\s\S]*>/i.test(input);

  if (isHtml) {
    const acctMatch = input.match(/aria-label="Account:\s*([^"]+)"/i);
    if (acctMatch && acctMatch[1]) {
      result.studentName = decodeHtmlEntities(acctMatch[1].trim()).slice(0, 64);
    }

    let plotWidth = 0;
    const clipMatch = input.match(/<clipPath[^>]*>\s*<rect[^>]*width="([0-9.]+)"/i);
    if (clipMatch) {
      plotWidth = parseFloat(clipMatch[1]);
    }
    const barWidths: number[] = [];
    const barRegex = /<path[^>]*name="Attendance %"[^>]*width="([0-9.]+)"/gi;
    let barMatch: RegExpExecArray | null;
    while ((barMatch = barRegex.exec(input)) !== null) {
      const w = parseFloat(barMatch[1]);
      if (Number.isFinite(w) && w >= 0) barWidths.push(w);
    }
    if (!plotWidth && barWidths.length > 0) {
      plotWidth = Math.max(...barWidths);
    }

    const yAxisStart = input.indexOf('recharts-yAxis-tick-labels');
    const subjectLabels: string[] = [];
    if (yAxisStart !== -1) {
      const svgEnd = input.indexOf('</svg>', yAxisStart);
      const yAxisChunk = svgEnd !== -1 ? input.slice(yAxisStart, svgEnd) : input.slice(yAxisStart);
      const labelGroupRegex = /<g[^>]*recharts-cartesian-axis-tick-label[^>]*>([\s\S]*?)<\/g>/gi;
      let lblMatch: RegExpExecArray | null;
      while ((lblMatch = labelGroupRegex.exec(yAxisChunk)) !== null) {
        const tspans = Array.from(lblMatch[1].matchAll(/<tspan[^>]*>([\s\S]*?)<\/tspan>/gi)).map(
          (m) => decodeHtmlEntities(m[1].trim())
        );
        const joined = tspans.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
        if (joined) subjectLabels.push(joined);
      }
    }

    if (subjectLabels.length > 0 && barWidths.length === subjectLabels.length && plotWidth > 0) {
      subjectLabels.forEach((subName, idx) => {
        const pct = Math.max(
          0,
          Math.min(100, Math.round((barWidths[idx] / plotWidth) * 1000) / 10)
        );
        result.subjects.push({
          subject: subName,
          totalClasses: 0,
          presentClasses: 0,
          absentClasses: 0,
          percentage: pct,
        });
      });
    }
  }

  const normalizedText = isHtml
    ? decodeHtmlEntities(
        input
          .replace(/<svg[\s\S]*?<\/svg>/gi, '\n')
          .replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/section|\/header)[^>]*>/gi, '\n')
          .replace(/<[^>]+>/g, ' ')
      )
    : input;

  const lines = normalizedText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const flatText = lines.join('\n');

  const missedOfMatch = flatText.match(/(\d{1,5})\s+missed\s+of\s+(\d{1,5})/i);
  if (missedOfMatch) {
    const missed = parseInt(missedOfMatch[1], 10);
    const total = parseInt(missedOfMatch[2], 10);
    if (total >= missed && total >= 0) {
      result.absentClasses = missed;
      result.totalClasses = total;
      result.presentClasses = total - missed;
    }
  }

  const cimageAttendedMatch = flatText.match(/classes\s+attended\s*[:=\-]?\s*(\d{1,5})/i);
  if (cimageAttendedMatch && result.presentClasses === undefined) {
    result.presentClasses = parseInt(cimageAttendedMatch[1], 10);
  }

  const cimageOverallPctMatch = flatText.match(
    /overall\s+attendance\s*[:=\-]?\s*(\d{1,3}(?:\.\d{1,2})?)\s*%/i
  );
  if (cimageOverallPctMatch) {
    result.percentageHint = parseFloat(cimageOverallPctMatch[1]);
  }

  const totalMatch = flatText.match(
    /(?:total(?:\s+conducted)?(?:\s+classes|\s+lectures)?|conducted)\s*[:=\-]?\s*(\d{1,5})/i
  );
  const presentMatch = flatText.match(/(?:present|attended(?:\s+classes)?)\s*[:=\-]?\s*(\d{1,5})/i);
  const absentMatch = flatText.match(/(?:absent(?:\s+classes)?|missed)\s*[:=\-]?\s*(\d{1,5})/i);
  const pctMatch = flatText.match(/(\d{1,3}(?:\.\d{1,2})?)\s*%/);

  if (result.totalClasses === undefined && totalMatch) {
    result.totalClasses = parseInt(totalMatch[1], 10);
  }
  if (result.presentClasses === undefined && presentMatch) {
    result.presentClasses = parseInt(presentMatch[1], 10);
  }
  if (result.absentClasses === undefined && absentMatch) {
    result.absentClasses = parseInt(absentMatch[1], 10);
  }
  if (result.percentageHint === undefined && pctMatch) {
    result.percentageHint = parseFloat(pctMatch[1]);
  }

  if (result.presentClasses === undefined || result.totalClasses === undefined) {
    const ratioMatch = flatText.match(/(\d{1,4})\s*\/\s*(\d{1,4})/);
    if (ratioMatch) {
      const p = parseInt(ratioMatch[1], 10);
      const t = parseInt(ratioMatch[2], 10);
      if (t >= p && t > 0) {
        result.presentClasses = p;
        result.totalClasses = t;
        result.absentClasses = t - p;
      }
    }
  }

  if (
    result.totalClasses !== undefined &&
    result.presentClasses !== undefined &&
    result.absentClasses === undefined
  ) {
    result.absentClasses = Math.max(0, result.totalClasses - result.presentClasses);
  } else if (
    result.totalClasses === undefined &&
    result.presentClasses !== undefined &&
    result.absentClasses !== undefined
  ) {
    result.totalClasses = result.presentClasses + result.absentClasses;
  } else if (
    result.totalClasses !== undefined &&
    result.absentClasses !== undefined &&
    result.presentClasses === undefined
  ) {
    result.presentClasses = Math.max(0, result.totalClasses - result.absentClasses);
  }

  for (const line of lines) {
    const isoMatch = line.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    const dmyMatch = line.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/);

    let dateKey: string | null = null;
    if (isoMatch) {
      dateKey = isoMatch[1];
    } else if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, '0');
      const mon = dmyMatch[2].padStart(2, '0');
      const yr = dmyMatch[3];
      dateKey = `${yr}-${mon}-${day}`;
    }

    if (dateKey) {
      const ratioOnLine = line.match(/(\d{1,2})\s*\/\s*(\d{1,2})/);
      const pCountMatch = line.match(/(\d{1,2})\s*(?:present|p\b)/i);
      const aCountMatch = line.match(/(\d{1,2})\s*(?:absent|a\b)/i);
      const tokens = line.replace(dateKey, '').split(/[\s,|]+/).filter(Boolean);
      const singleTokens = tokens.filter((t) => /^(p|a|present|absent)$/i.test(t));

      const classes: AttendanceClassEntry[] = [];
      if (singleTokens.length > 0 && !pCountMatch && !aCountMatch) {
        singleTokens.forEach((tok, idx) => {
          const isPres = tok.toLowerCase().startsWith('p');
          classes.push({
            id: `erp_${idx + 1}`,
            classNumber: idx + 1,
            status: isPres ? 'present' : 'absent',
          });
        });
      } else if (ratioOnLine) {
        const p = parseInt(ratioOnLine[1], 10);
        const t = parseInt(ratioOnLine[2], 10);
        if (t > 0 && t <= 30 && p <= t) {
          for (let i = 0; i < t; i++) {
            classes.push({
              id: `erp_${i + 1}`,
              classNumber: i + 1,
              status: i < p ? 'present' : 'absent',
            });
          }
        }
      } else if (pCountMatch || aCountMatch) {
        const p = pCountMatch ? parseInt(pCountMatch[1], 10) : 0;
        const a = aCountMatch ? parseInt(aCountMatch[1], 10) : 0;
        const total = p + a;
        if (total > 0 && total <= 30) {
          for (let i = 0; i < total; i++) {
            classes.push({
              id: `erp_${i + 1}`,
              classNumber: i + 1,
              status: i < p ? 'present' : 'absent',
            });
          }
        }
      }

      if (classes.length > 0) {
        result.dailyRecords[dateKey] = {
          date: dateKey,
          classes,
          note: 'Imported from CIMAGE ERP',
          updatedAt: Date.now(),
        };
      }
      continue;
    }

    if (!isHtml) {
      const subRatio = line.match(
        /^([A-Za-z][A-Za-z0-9 &.+/\-()]{2,55}?)\s*[:|\-]?\s+(\d{1,3})\s*\/\s*(\d{1,3})(?:\s|$|%)/
      );
      if (subRatio) {
        const subName = normalizeBcaSubjectName(subRatio[1].trim());
        const pres = parseInt(subRatio[2], 10);
        const tot = parseInt(subRatio[3], 10);
        if (tot > 0 && pres <= tot && !/^(total|overall|attendance)$/i.test(subName)) {
          result.subjects.push({
            subject: subName,
            totalClasses: tot,
            presentClasses: pres,
            absentClasses: tot - pres,
            percentage: calculateAttendancePct(pres, tot),
          });
        }
        continue;
      }

      const subPct = line.match(
        /^([A-Za-z][A-Za-z0-9 &.+/\-()]{2,55}?)\s*[:|\-]?\s+(\d{1,3}(?:\.\d{1,2})?)\s*%$/
      );
      if (subPct) {
        const subName = normalizeBcaSubjectName(subPct[1].trim());
        const pct = parseFloat(subPct[2]);
        if (pct >= 0 && pct <= 100 && !/^(total|overall|attendance|requirement)$/i.test(subName)) {
          result.subjects.push({
            subject: subName,
            totalClasses: 0,
            presentClasses: 0,
            absentClasses: 0,
            percentage: Math.round(pct * 100) / 100,
          });
        }
      }
    }
  }

  if (
    result.totalClasses === undefined &&
    result.subjects.length > 0 &&
    result.subjects.some((s) => s.totalClasses > 0)
  ) {
    result.totalClasses = result.subjects.reduce((s, x) => s + x.totalClasses, 0);
    result.presentClasses = result.subjects.reduce((s, x) => s + x.presentClasses, 0);
    result.absentClasses = result.totalClasses - result.presentClasses;
  }

  const parts: string[] = [];
  if (result.studentName) parts.push(`Student: ${result.studentName}`);
  if (result.totalClasses !== undefined && result.presentClasses !== undefined) {
    parts.push(
      `Attended: ${result.presentClasses}/${result.totalClasses} (${
        result.absentClasses ?? result.totalClasses - result.presentClasses
      } missed)`
    );
  }
  if (result.subjects.length > 0) parts.push(`${result.subjects.length} subject(s)`);
  const dayCount = Object.keys(result.dailyRecords).length;
  if (dayCount > 0) parts.push(`${dayCount} dated day(s)`);

  result.detectedSummary =
    parts.length > 0 ? parts.join(' • ') : 'No structured numbers detected — enter totals directly below.';

  return result;
}
