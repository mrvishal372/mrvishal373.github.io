import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Cloud,
  CloudOff,
  GraduationCap,
  History,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { UserProfile } from '../../../types';
import { auth } from '../../../lib/firebase';
import {
  AttendanceRecordMap,
  AttendanceUserSession,
} from '../../../types/attendance';
import {
  BcaLedgerConfig,
  createDefaultBcaLedger,
} from '../../../../shared/attendanceBca';
import {
  MarkSubjectAttendanceInput,
  buildAttendanceHistoryRows,
  computeBcaOverallStats,
  computeBcaSubjectSummaries,
  computeChronologicalMonthlyReports,
  deleteSingleClassEntry,
  importGuestRecordsToAccount,
  loadAttendanceRecordsForSession,
  loadBcaLedgerForSession,
  loadGuestAttendanceRecords,
  loginAttendanceAccount,
  logoutAttendanceAccount,
  markSingleSubjectAttendance,
  registerAttendanceAccount,
  resolveActiveAttendanceSession,
} from '../../../lib/attendanceStorage';
import { AttendanceDashboardView } from './AttendanceDashboardView';
import { AttendanceSubjectsView } from './AttendanceSubjectsView';
import { AttendanceMonthlyView } from './AttendanceMonthlyView';
import { AttendanceHistoryView } from './AttendanceHistoryView';
import { AttendanceMarkView } from './AttendanceMarkView';

interface AttendanceManagerProps {
  profile: UserProfile;
  isAdmin?: boolean;
  isAuthenticated?: boolean;
}

type AttendanceSectionId =
  | 'dashboard'
  | 'subjects'
  | 'monthly'
  | 'history'
  | 'mark';

const SIDEBAR_ITEMS: Array<{
  id: AttendanceSectionId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Attendance Dashboard', icon: LayoutDashboard },
  { id: 'subjects', label: 'My Subjects', icon: BookOpen },
  { id: 'monthly', label: 'Monthly Attendance', icon: CalendarDays },
  { id: 'history', label: 'Attendance History', icon: History },
  { id: 'mark', label: 'Mark Attendance', icon: CalendarPlus },
];

export const AttendanceManager: React.FC<AttendanceManagerProps> = ({
  isAdmin = false,
  isAuthenticated = false,
}) => {
  const [activeSection, setActiveSection] = useState<AttendanceSectionId>('dashboard');
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [focusedMonthKey, setFocusedMonthKey] = useState<string | null>(null);
  const [markPresetSubject, setMarkPresetSubject] = useState<string | null>(null);
  const [markPresetDate, setMarkPresetDate] = useState<string | null>(null);

  const [session, setSession] = useState<AttendanceUserSession | null>(null);
  const [records, setRecords] = useState<AttendanceRecordMap>({});
  const [ledger, setLedger] = useState<BcaLedgerConfig>(() => createDefaultBcaLedger());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [guestPendingCount, setGuestPendingCount] = useState<number>(0);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authIdentifier, setAuthIdentifier] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 4000);
    return () => clearTimeout(t);
  }, [feedback]);

  const refreshAllAttendance = useCallback(async () => {
    setIsLoading(true);
    try {
      const activeSession = await resolveActiveAttendanceSession();
      setSession(activeSession);
      const [loadedRecords, loadedLedger] = await Promise.all([
        loadAttendanceRecordsForSession(activeSession),
        loadBcaLedgerForSession(activeSession),
      ]);
      setRecords(loadedRecords);
      setLedger(loadedLedger);
      if (activeSession) {
        const guest = loadGuestAttendanceRecords();
        setGuestPendingCount(Object.keys(guest).length);
      } else {
        setGuestPendingCount(0);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAllAttendance();
    const unsub = onAuthStateChanged(auth, () => {
      refreshAllAttendance();
    });
    return () => unsub();
  }, [refreshAllAttendance, isAdmin, isAuthenticated]);

  const overallStats = useMemo(
    () => computeBcaOverallStats(records, ledger),
    [records, ledger]
  );

  const monthlyReports = useMemo(
    () => computeChronologicalMonthlyReports(records, ledger),
    [records, ledger]
  );

  const historyRows = useMemo(
    () => buildAttendanceHistoryRows(records, ledger),
    [records, ledger]
  );

  const subjectSummaries = useMemo(
    () => computeBcaSubjectSummaries(records, ledger),
    [records, ledger]
  );

  const handleSaveMark = useCallback(
    async (input: MarkSubjectAttendanceInput) => {
      const res = await markSingleSubjectAttendance(session, records, input);
      if (res.success) {
        setRecords(res.records);
        showToast(
          'success',
          `${input.subject} on ${input.date} saved (${input.status === 'present' ? 'Present' : 'Absent'}).`
        );
      } else if (!res.duplicate && res.error) {
        showToast('error', res.error);
      }
      return res;
    },
    [session, records, showToast]
  );

  const handleUpdateEntry = useCallback(
    async (input: MarkSubjectAttendanceInput): Promise<boolean> => {
      const res = await markSingleSubjectAttendance(session, records, {
        ...input,
        allowOverwrite: true,
      });
      if (res.success) {
        setRecords(res.records);
        showToast('success', `Updated ${input.subject} on ${input.date}.`);
        return true;
      }
      showToast('error', res.error || 'Could not update attendance entry.');
      return false;
    },
    [session, records, showToast]
  );

  const handleDeleteEntry = useCallback(
    async (dateKey: string, classId: string) => {
      const res = await deleteSingleClassEntry(session, records, dateKey, classId);
      if (res.success) {
        setRecords(res.records);
        showToast('success', `Removed entry from ${dateKey}.`);
      } else {
        showToast('error', res.error || 'Could not remove entry.');
      }
    },
    [session, records, showToast]
  );

  const navigateToSubjectDetail = useCallback((subjectName: string) => {
    setSelectedSubject(subjectName);
    setActiveSection('subjects');
  }, []);

  const navigateToMonthDetail = useCallback((monthKey: string) => {
    setFocusedMonthKey(monthKey);
    setActiveSection('monthly');
  }, []);

  const navigateToMark = useCallback((subjectName?: string | null, dateKey?: string | null) => {
    if (subjectName !== undefined) setMarkPresetSubject(subjectName);
    if (dateKey !== undefined) setMarkPresetDate(dateKey);
    setActiveSection('mark');
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const result =
        authMode === 'register'
          ? await registerAttendanceAccount(authName, authIdentifier, authPassword)
          : await loginAttendanceAccount(authIdentifier, authPassword);

      if (!result.success || !result.user) {
        setAuthError(result.error || 'Authentication failed');
        return;
      }

      setIsAuthModalOpen(false);
      setAuthName('');
      setAuthIdentifier('');
      setAuthPassword('');
      await refreshAllAttendance();
      showToast('success', `Signed in as ${result.user.name}. Attendance synced.`);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogoutAccount = async () => {
    await logoutAttendanceAccount();
    setSession(null);
    const [guestRecords, guestLedger] = await Promise.all([
      Promise.resolve(loadGuestAttendanceRecords()),
      loadBcaLedgerForSession(null),
    ]);
    setRecords(guestRecords);
    setLedger(guestLedger);
    setGuestPendingCount(0);
    showToast('success', 'Signed out cleanly. Switched to local browser storage.');
  };

  const handleImportGuestRecords = async () => {
    if (!session) return;
    const guest = loadGuestAttendanceRecords();
    if (Object.keys(guest).length === 0) return;
    setIsLoading(true);
    try {
      const res = await importGuestRecordsToAccount(session, guest);
      if (res.success) {
        setRecords(res.records);
        setGuestPendingCount(0);
        showToast(
          'success',
          `Merged ${res.importedCount || Object.keys(guest).length} local day record(s) into ${session.name}.`
        );
      } else {
        showToast('error', res.error || 'Could not sync local records.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="rounded-3xl bg-[#090E1A] text-slate-100 border border-slate-800 shadow-2xl overflow-hidden">
      <div className="px-4 sm:px-6 py-4 bg-[#0F172A] border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 text-[#a8c7fa] flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              BCA 3rd Semester · Attendance ERP
            </h2>
            <p className="text-xs text-slate-400">
              8 Subjects · Verified Historical & Monthly Ledger · 2014–Infinite Calendar
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {session ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-950/50 border border-emerald-800/60 text-xs">
              <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="font-semibold text-white">{session.name}</span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              {session.authType === 'account' && (
                <button
                  type="button"
                  onClick={handleLogoutAccount}
                  className="ml-1 inline-flex items-center gap-1 text-rose-300 hover:text-rose-200 font-semibold cursor-pointer"
                  title="Sign out"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Logout</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
                <CloudOff className="w-3.5 h-3.5 text-amber-400" />
                <span>Local Save</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                  setIsAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In / Cloud Sync</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {session && guestPendingCount > 0 && (
        <div className="px-4 sm:px-6 py-2.5 bg-sky-950/40 border-b border-sky-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-sky-200">
            <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
            <span>
              You have <strong>{guestPendingCount}</strong> local day record(s) from Guest mode. Sync them into <strong>{session.name}</strong>?
            </span>
          </div>
          <button
            type="button"
            onClick={handleImportGuestRecords}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Merge Local Records</span>
          </button>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`px-4 sm:px-6 py-2.5 border-b flex items-center justify-between gap-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'bg-emerald-950/50 border-emerald-800/70 text-emerald-200'
              : 'bg-rose-950/50 border-rose-800/70 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row min-h-[540px]">
        <aside
          aria-label="Attendance navigation"
          className="lg:w-60 shrink-0 bg-[#0D1424] border-b lg:border-b-0 lg:border-r border-slate-800 p-3"
        >
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible pb-1 lg:pb-0 scrollbar-none">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'subjects' && activeSection !== 'subjects') {
                      setSelectedSubject(null);
                    }
                    setActiveSection(item.id);
                  }}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer text-left ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="flex-1 p-4 sm:p-6 min-w-0">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-blue-400" />
              <span className="text-xs font-medium">Loading BCA 3rd Semester attendance ledger...</span>
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <AttendanceDashboardView
                  overallStats={overallStats}
                  historicalRecord={ledger.historicalRecord}
                  subjectSummaries={subjectSummaries}
                  monthlyReports={monthlyReports}
                  onSelectSubject={navigateToSubjectDetail}
                  onSelectMonth={navigateToMonthDetail}
                  onGoToMark={() => navigateToMark(null, null)}
                />
              )}

              {activeSection === 'subjects' && (
                <AttendanceSubjectsView
                  subjectSummaries={subjectSummaries}
                  selectedSubject={selectedSubject}
                  onSelectSubject={setSelectedSubject}
                  onGoToMarkForSubject={(sub) => navigateToMark(sub, null)}
                  onUpdateEntry={handleUpdateEntry}
                  onDeleteEntry={handleDeleteEntry}
                />
              )}

              {activeSection === 'monthly' && (
                <AttendanceMonthlyView
                  historicalRecord={ledger.historicalRecord}
                  monthlyReports={monthlyReports}
                  historyRows={historyRows}
                  records={records}
                  ledger={ledger}
                  initialFocusedMonthKey={focusedMonthKey}
                  onJumpToMarkDate={(dateKey) => navigateToMark(null, dateKey)}
                />
              )}

              {activeSection === 'history' && (
                <AttendanceHistoryView
                  rows={historyRows}
                  onUpdateEntry={handleUpdateEntry}
                  onDeleteEntry={handleDeleteEntry}
                  onGoToMark={() => navigateToMark(null, null)}
                />
              )}

              {activeSection === 'mark' && (
                <AttendanceMarkView
                  records={records}
                  ledger={ledger}
                  initialSubject={markPresetSubject}
                  initialDate={markPresetDate}
                  onSaveMark={handleSaveMark}
                  onDeleteEntry={handleDeleteEntry}
                />
              )}
            </>
          )}
        </div>
      </div>

      {isAuthModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#0F172A] border border-slate-700 p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {authMode === 'login' ? (
                  <LogIn className="w-5 h-5 text-blue-400" />
                ) : (
                  <UserPlus className="w-5 h-5 text-blue-400" />
                )}
                <div>
                  <h3 className="text-base font-bold text-white">
                    {authMode === 'login'
                      ? 'Sign In to Sync Attendance'
                      : 'Create Attendance Account'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Access your BCA 3rd Semester records across devices
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close sign in dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-900 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                }}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  authMode === 'login' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                }}
                className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  authMode === 'register' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {authMode === 'register' && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Full Name</label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Vishal Kumar Yadav"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Email or Username</label>
                <input
                  type="text"
                  required
                  value={authIdentifier}
                  onChange={(e) => setAuthIdentifier(e.target.value)}
                  placeholder="name@example.com or @username"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-800 text-xs text-rose-200">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {authSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{authMode === 'login' ? 'Sign In & Sync' : 'Create Account'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
