import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  History,
  Plus,
  Save,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { AttendanceHistoryRow, AttendanceStatus } from '../../../types/attendance';
import { BCA_SEM3_SUBJECTS } from '../../../../shared/attendanceBca';
import { MarkSubjectAttendanceInput, MONTH_NAMES } from '../../../lib/attendanceStorage';
import {
  formatFullDateWithWeekday,
  MIN_CALENDAR_YEAR,
} from './attendanceUtils';

interface AttendanceHistoryViewProps {
  rows: AttendanceHistoryRow[];
  onUpdateEntry: (input: MarkSubjectAttendanceInput) => Promise<boolean>;
  onDeleteEntry: (dateKey: string, classId: string) => Promise<void>;
  onGoToMark: () => void;
}

export const AttendanceHistoryView: React.FC<AttendanceHistoryViewProps> = ({
  rows,
  onUpdateEntry,
  onDeleteEntry,
  onGoToMark,
}) => {
  const [filterSubject, setFilterSubject] = useState<string>('ALL');
  const [filterYear, setFilterYear] = useState<string>('ALL');
  const [filterMonth, setFilterMonth] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | AttendanceStatus>('ALL');

  const [editingRowKey, setEditingRowKey] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>('present');
  const [editNote, setEditNote] = useState<string>('');
  const [busyRowKey, setBusyRowKey] = useState<string | null>(null);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    const currentY = new Date().getFullYear();
    for (let y = MIN_CALENDAR_YEAR; y <= currentY + 10; y++) years.add(y);
    for (const r of rows) {
      if (r.year >= MIN_CALENDAR_YEAR) years.add(r.year);
    }
    return Array.from(years).sort((a, b) => a - b);
  }, [rows]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (filterSubject !== 'ALL' && r.subject !== filterSubject) return false;
      if (filterYear !== 'ALL' && String(r.year) !== filterYear) return false;
      if (filterMonth !== 'ALL' && String(r.monthIndex) !== filterMonth) return false;
      if (filterStatus !== 'ALL' && r.status !== filterStatus) return false;
      return true;
    });
  }, [rows, filterSubject, filterYear, filterMonth, filterStatus]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-[#a8c7fa]" />
            <div>
              <h3 className="text-base font-bold text-white">Attendance History</h3>
              <p className="text-xs text-slate-400">
                Complete date-wise class log · Filter by subject, month, year (2014+), or status
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToMark}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Mark Attendance</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            aria-label="Filter by subject"
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-medium text-white cursor-pointer"
          >
            <option value="ALL">All Subjects (8)</option>
            {BCA_SEM3_SUBJECTS.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            aria-label="Filter by month"
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-medium text-white cursor-pointer"
          >
            <option value="ALL">All Months</option>
            {MONTH_NAMES.map((mName, idx) => (
              <option key={mName} value={String(idx)}>
                {mName}
              </option>
            ))}
          </select>

          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            aria-label="Filter by year"
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-medium text-white tabular-nums cursor-pointer"
          >
            <option value="ALL">All Years (2014+)</option>
            {availableYears.map((yr) => (
              <option key={yr} value={String(yr)}>
                {yr}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'ALL' | AttendanceStatus)}
            aria-label="Filter by status"
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-medium text-white cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="present">Present Only</option>
            <option value="absent">Absent Only</option>
          </select>
        </div>
      </div>

      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5">
        {filteredRows.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="text-sm font-semibold text-white">
              {rows.length === 0
                ? 'No individual date-wise entries marked yet'
                : 'No entries match your selected filters'}
            </div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {rows.length === 0
                ? 'Your verified Historical Record (620 classes) and May–Dec 2026 monthly records (537 classes) are already preserved. Use Mark Attendance to log new daily classes.'
                : 'Try resetting one or more filters above to see your attendance records.'}
            </p>
            {rows.length === 0 ? (
              <button
                type="button"
                onClick={onGoToMark}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Mark Today&apos;s Attendance</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFilterSubject('ALL');
                  setFilterMonth('ALL');
                  setFilterYear('ALL');
                  setFilterStatus('ALL');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <span>Clear Filters</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 px-2">Month</th>
                  <th className="py-2.5 px-2">Subject</th>
                  <th className="py-2.5 px-2">Note</th>
                  <th className="py-2.5 px-2">Attendance Status</th>
                  <th className="py-2.5 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredRows.map((row) => {
                  const isEditing = editingRowKey === row.rowKey;
                  const isBusy = busyRowKey === row.rowKey;
                  return (
                    <tr key={row.rowKey} className="hover:bg-slate-800/40">
                      <td className="py-3 pr-3 font-semibold text-white tabular-nums whitespace-nowrap">
                        {formatFullDateWithWeekday(row.date)}
                      </td>
                      <td className="py-3 px-2 text-slate-300 whitespace-nowrap">
                        {row.monthLabel}
                      </td>
                      <td className="py-3 px-2 font-semibold text-white whitespace-nowrap">
                        {row.subject}{' '}
                        <span className="text-[11px] text-slate-400 font-normal tabular-nums">
                          (#{row.slot})
                        </span>
                      </td>
                      <td className="py-3 px-2 text-slate-400 max-w-[180px] truncate">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            maxLength={200}
                            placeholder="Optional note"
                            className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                          />
                        ) : (
                          row.note || '—'
                        )}
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditStatus('present')}
                              className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                editStatus === 'present'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              Present
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditStatus('absent')}
                              className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                editStatus === 'absent'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              Absent
                            </button>
                          </div>
                        ) : row.status === 'present' ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Present</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-rose-400 font-semibold">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Absent</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-2 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyRowKey(row.rowKey);
                                const ok = await onUpdateEntry({
                                  date: row.date,
                                  subject: row.subject,
                                  slot: row.slot,
                                  status: editStatus,
                                  note: editNote,
                                  allowOverwrite: true,
                                  classId: row.classId,
                                });
                                setBusyRowKey(null);
                                if (ok) setEditingRowKey(null);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Save className="w-3 h-3" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingRowKey(null)}
                              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                              aria-label="Cancel edit"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRowKey(row.rowKey);
                                setEditStatus(row.status);
                                setEditNote(row.note || '');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyRowKey(row.rowKey);
                                await onDeleteEntry(row.date, row.classId);
                                setBusyRowKey(null);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 border border-rose-800/60 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
