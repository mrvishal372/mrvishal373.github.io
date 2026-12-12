import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  AttendanceClassEntry,
  AttendanceRecordMap,
  AttendanceStatus,
} from '../../../types/attendance';
import {
  BCA_SEM3_SUBJECTS,
  BcaLedgerConfig,
  doesDateCountIncrementally,
  normalizeBcaSubjectName,
} from '../../../../shared/attendanceBca';
import {
  MarkSubjectAttendanceInput,
  getTodayIsoDate,
} from '../../../lib/attendanceStorage';
import { formatFullDateWithWeekday } from './attendanceUtils';

interface AttendanceMarkViewProps {
  records: AttendanceRecordMap;
  ledger: BcaLedgerConfig;
  initialSubject?: string | null;
  initialDate?: string | null;
  onSaveMark: (input: MarkSubjectAttendanceInput) => Promise<{
    success: boolean;
    duplicate?: boolean;
    existingEntry?: AttendanceClassEntry;
    error?: string;
  }>;
  onDeleteEntry: (dateKey: string, classId: string) => Promise<void>;
}

export const AttendanceMarkView: React.FC<AttendanceMarkViewProps> = ({
  records,
  ledger,
  initialSubject,
  initialDate,
  onSaveMark,
  onDeleteEntry,
}) => {
  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const [subject, setSubject] = useState<string>(
    () => initialSubject || BCA_SEM3_SUBJECTS[0]
  );
  const [date, setDate] = useState<string>(() => initialDate || todayIso);
  const [slot, setSlot] = useState<number>(1);
  const [status, setStatus] = useState<AttendanceStatus>('present');
  const [note, setNote] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [duplicateInfo, setDuplicateInfo] = useState<{
    message: string;
    existingEntry?: AttendanceClassEntry;
  } | null>(null);

  useEffect(() => {
    if (initialSubject) setSubject(initialSubject);
  }, [initialSubject]);

  useEffect(() => {
    if (initialDate) setDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    setDuplicateInfo(null);
  }, [subject, date, slot]);

  const dateIncrementalCheck = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return { countsTowardOverall: true, countsTowardMonth: true };
    }
    return doesDateCountIncrementally(date, ledger);
  }, [date, ledger]);

  const selectedDayEntries = useMemo(() => {
    const day = records[date];
    if (!day || !Array.isArray(day.classes)) return [];
    return day.classes;
  }, [records, date]);

  const handleSubmit = async (allowOverwrite: boolean) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const yearNum = Number(date.slice(0, 4));
    if (yearNum < 2014) return;

    setIsSaving(true);
    try {
      const res = await onSaveMark({
        date,
        subject,
        slot,
        status,
        note,
        allowOverwrite,
      });
      if (res.duplicate) {
        setDuplicateInfo({
          message:
            res.error ||
            `${subject} (Class #${slot}) on ${date} is already marked.`,
          existingEntry: res.existingEntry,
        });
      } else if (res.success) {
        setDuplicateInfo(null);
        setNote('');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarPlus className="w-5 h-5 text-[#a8c7fa]" />
            <div>
              <h3 className="text-base font-bold text-white">Mark Attendance</h3>
              <p className="text-xs text-slate-400">
                Select subject, date (2014–infinite), and status · Updates subject, monthly, chart, and overall totals automatically
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDate(todayIso)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-[#a8c7fa]" />
            <span>Today ({todayIso})</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit(false);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="mark-subject-select"
                className="block text-xs font-semibold text-slate-300"
              >
                Select Subject (BCA 3rd Sem)
              </label>
              <select
                id="mark-subject-select"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm font-medium text-white cursor-pointer"
              >
                {BCA_SEM3_SUBJECTS.map((sub, idx) => (
                  <option key={sub} value={sub}>
                    {idx + 1}. {sub}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="mark-date-input"
                className="block text-xs font-semibold text-slate-300"
              >
                Select Date (2014 – Infinite)
              </label>
              <input
                id="mark-date-input"
                type="date"
                min="2014-01-01"
                max="9999-12-31"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm font-medium text-white tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="mark-slot-select"
                className="block text-xs font-semibold text-slate-300"
              >
                Class Slot (Prevents Duplicates)
              </label>
              <select
                id="mark-slot-select"
                value={slot}
                onChange={(e) => setSlot(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm font-medium text-white tabular-nums cursor-pointer"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sNum) => (
                  <option key={sNum} value={sNum}>
                    Class #{sNum}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!dateIncrementalCheck.countsTowardOverall && (
            <div className="rounded-xl bg-amber-950/35 border border-amber-700/50 p-3 flex items-start gap-2.5 text-xs text-amber-200">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong>{dateIncrementalCheck.reason}.</strong> Saving this entry records it under{' '}
                <strong>{subject}</strong> and Attendance History without double-counting the already verified semester/monthly totals. Dates from <strong>2026-12-12</strong> onwards automatically increment December & Overall totals.
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5 space-y-1.5">
              <span className="block text-xs font-semibold text-slate-300">
                Attendance Status
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setStatus('present')}
                  className={`py-2.5 px-3 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    status === 'present'
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark Present</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStatus('absent')}
                  className={`py-2.5 px-3 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    status === 'absent'
                      ? 'bg-rose-600 border-rose-500 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <XCircle className="w-4 h-4" />
                  <span>Mark Absent</span>
                </button>
              </div>
            </div>

            <div className="md:col-span-5 space-y-1.5">
              <label
                htmlFor="mark-note-input"
                className="block text-xs font-semibold text-slate-300"
              >
                Optional Note / Topic
              </label>
              <input
                id="mark-note-input"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={200}
                placeholder="e.g. Unit 3 JDBC lab or extra lecture"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Save</span>
              </button>
            </div>
          </div>
        </form>

        {duplicateInfo && (
          <div className="rounded-xl bg-rose-950/40 border border-rose-700/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">Duplicate Entry Blocked</div>
                <div>{duplicateInfo.message}</div>
              </div>
            </div>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSubmit(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Update Existing Entry</span>
            </button>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-white">
            Marked Classes on {formatFullDateWithWeekday(date)} ({selectedDayEntries.length})
          </h4>
        </div>

        {selectedDayEntries.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            No classes marked individually for {date} yet. Use the form above to mark Present or Absent.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {selectedDayEntries.map((entry) => {
              const cleanSub = normalizeBcaSubjectName(entry.subject);
              const entrySlot = typeof entry.slot === 'number' ? entry.slot : 1;
              const isPres = entry.status === 'present';
              return (
                <div
                  key={entry.id}
                  className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {cleanSub}{' '}
                      <span className="text-xs font-normal text-slate-400 tabular-nums">
                        · Class #{entrySlot}
                      </span>
                    </div>
                    {entry.note && (
                      <div className="text-xs text-slate-400 truncate mt-0.5">{entry.note}</div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onSaveMark({
                          date,
                          subject: cleanSub,
                          slot: entrySlot,
                          status: isPres ? 'absent' : 'present',
                          note: entry.note,
                          allowOverwrite: true,
                          classId: entry.id,
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                        isPres
                          ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-700/60 hover:bg-emerald-600/30'
                          : 'bg-rose-600/20 text-rose-300 border border-rose-700/60 hover:bg-rose-600/30'
                      }`}
                      title="Click to toggle Present / Absent"
                    >
                      {isPres ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      <span>{isPres ? 'Present' : 'Absent'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteEntry(date, entry.id)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-300 cursor-pointer"
                      aria-label={`Delete ${cleanSub} Class #${entrySlot}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
