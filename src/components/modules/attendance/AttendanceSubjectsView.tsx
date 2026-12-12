import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Edit3,
  Plus,
  Save,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  AttendanceStatus,
  SubjectAttendanceSummary,
} from '../../../types/attendance';
import { MarkSubjectAttendanceInput, MONTH_NAMES } from '../../../lib/attendanceStorage';
import {
  computeRequirementMargin,
  formatFullDateWithWeekday,
  formatNumber,
  formatPct,
  MIN_CALENDAR_YEAR,
} from './attendanceUtils';

interface AttendanceSubjectsViewProps {
  subjectSummaries: SubjectAttendanceSummary[];
  selectedSubject: string | null;
  onSelectSubject: (subjectName: string | null) => void;
  onGoToMarkForSubject: (subjectName: string) => void;
  onUpdateEntry: (input: MarkSubjectAttendanceInput) => Promise<boolean>;
  onDeleteEntry: (dateKey: string, classId: string) => Promise<void>;
}

export const AttendanceSubjectsView: React.FC<AttendanceSubjectsViewProps> = ({
  subjectSummaries,
  selectedSubject,
  onSelectSubject,
  onGoToMarkForSubject,
  onUpdateEntry,
  onDeleteEntry,
}) => {
  const [filterYear, setFilterYear] = useState<string>('ALL');
  const [filterMonth, setFilterMonth] = useState<string>('ALL');
  const [editingRowKey, setEditingRowKey] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>('present');
  const [editNote, setEditNote] = useState<string>('');
  const [busyRowKey, setBusyRowKey] = useState<string | null>(null);

  const activeSubject = useMemo(
    () =>
      selectedSubject
        ? subjectSummaries.find((s) => s.subject === selectedSubject) || null
        : null,
    [selectedSubject, subjectSummaries]
  );

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    const currentY = new Date().getFullYear();
    for (let y = MIN_CALENDAR_YEAR; y <= currentY + 10; y++) years.add(y);
    if (activeSubject) {
      for (const r of activeSubject.records) {
        if (r.year >= MIN_CALENDAR_YEAR) years.add(r.year);
      }
    }
    return Array.from(years).sort((a, b) => a - b);
  }, [activeSubject]);

  const filteredRecords = useMemo(() => {
    if (!activeSubject) return [];
    return activeSubject.records.filter((r) => {
      if (filterYear !== 'ALL' && String(r.year) !== filterYear) return false;
      if (filterMonth !== 'ALL' && String(r.monthIndex) !== filterMonth) return false;
      return true;
    });
  }, [activeSubject, filterYear, filterMonth]);

  if (!activeSubject) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white">BCA 3rd Semester Subjects</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Select any subject below to view subject-level attendance stats, monthly charts, and date-wise logs.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {subjectSummaries.map((sub) => {
            const displayPct = sub.hasMarkedRecords
              ? sub.percentage
              : sub.erpReferencePercentage ?? 0;
            const isUnmarked = !sub.hasMarkedRecords && sub.erpReferencePercentage === null;
            const barColor = isUnmarked
              ? 'bg-slate-700'
              : displayPct >= 75
              ? 'bg-emerald-500'
              : displayPct >= 65
              ? 'bg-amber-400'
              : 'bg-rose-500';

            return (
              <div
                key={sub.subject}
                onClick={() => onSelectSubject(sub.subject)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSubject(sub.subject);
                  }
                }}
                className="group rounded-2xl bg-[#0F172A] hover:bg-[#131D34] border border-slate-800 hover:border-slate-700 p-4 space-y-3 transition-colors cursor-pointer text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 tabular-nums">
                      Subject #{sub.order}
                    </div>
                    <h4 className="text-base font-bold text-white group-hover:text-[#a8c7fa] truncate mt-0.5">
                      {sub.subject}
                    </h4>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-xl font-bold tabular-nums ${
                        isUnmarked
                          ? 'text-slate-400'
                          : displayPct >= 75
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {isUnmarked ? '0%' : formatPct(displayPct)}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {sub.hasMarkedRecords
                        ? `${sub.presentClasses}/${sub.totalClasses} classes`
                        : sub.erpReferencePercentage !== null
                        ? 'ERP Ref'
                        : 'No entries'}
                    </div>
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                    style={{ width: `${Math.min(100, Math.max(0, displayPct))}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                  <span>
                    Present: <strong className="text-emerald-400">{sub.presentClasses}</strong> · Absent:{' '}
                    <strong className="text-rose-400">{sub.absentClasses}</strong>
                  </span>
                  <span className="text-[#a8c7fa] font-semibold group-hover:underline">
                    Open Details →
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const margin = computeRequirementMargin(activeSubject.presentClasses, activeSubject.totalClasses);
  const displayPct = activeSubject.hasMarkedRecords
    ? activeSubject.percentage
    : activeSubject.erpReferencePercentage ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setEditingRowKey(null);
              onSelectSubject(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All 8 Subjects</span>
          </button>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 tabular-nums">
              BCA 3rd Semester · Subject #{activeSubject.order}
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#a8c7fa]" />
              <span>{activeSubject.subject}</span>
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onGoToMarkForSubject(activeSubject.subject)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Mark {activeSubject.subject}</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {subjectSummaries.map((s) => (
          <button
            key={s.subject}
            type="button"
            onClick={() => {
              setEditingRowKey(null);
              onSelectSubject(s.subject);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
              s.subject === activeSubject.subject
                ? 'bg-blue-600 text-white border-blue-500'
                : 'bg-[#0F172A] text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
            }`}
          >
            {s.order}. {s.subject}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4">
          <div className="text-xs text-slate-400 font-semibold">Total Classes</div>
          <div className="text-2xl font-bold text-white tabular-nums mt-1">
            {formatNumber(activeSubject.totalClasses)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4">
          <div className="text-xs text-slate-400 font-semibold">Present Classes</div>
          <div className="text-2xl font-bold text-emerald-400 tabular-nums mt-1">
            {formatNumber(activeSubject.presentClasses)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4">
          <div className="text-xs text-slate-400 font-semibold">Absent Classes</div>
          <div className="text-2xl font-bold text-rose-400 tabular-nums mt-1">
            {formatNumber(activeSubject.absentClasses)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4">
          <div className="text-xs text-slate-400 font-semibold">Attendance %</div>
          <div className="text-2xl font-bold text-sky-400 tabular-nums mt-1">
            {activeSubject.hasMarkedRecords
              ? formatPct(displayPct)
              : activeSubject.erpReferencePercentage !== null
              ? `${formatPct(displayPct)} (ERP)`
              : '0%'}
          </div>
        </div>
      </div>

      {!activeSubject.hasMarkedRecords && (
        <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4 text-xs text-slate-300 leading-relaxed">
          <strong className="text-white">No dated class entries recorded for {activeSubject.subject} yet.</strong>{' '}
          Your verified Historical (620 classes) and May–December 2026 monthly totals (537 classes) are tracked at the semester level without inventing per-subject splits.{' '}
          {activeSubject.erpReferencePercentage !== null
            ? `CIMAGE ERP chart reference: ${formatPct(activeSubject.erpReferencePercentage)}. `
            : ''}
          Use <strong className="text-blue-400">Mark {activeSubject.subject}</strong> above to log individual classes.
        </div>
      )}

      {activeSubject.hasMarkedRecords && (
        <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-300">75% Subject Standing</span>
            <span className={margin.isEligible ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
              {margin.statusLabel}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                margin.isEligible ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, activeSubject.percentage))}%` }}
            />
          </div>
          <p className="text-xs text-slate-400">{margin.guidanceText}</p>
        </div>
      )}

      {activeSubject.monthlyBreakdown.length > 0 && (
        <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-3">
          <h4 className="text-sm font-bold text-white">Subject Monthly Breakdown</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeSubject.monthlyBreakdown.map((mb) => (
              <div
                key={mb.monthKey}
                className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">{mb.label}</span>
                  <span
                    className={`font-bold tabular-nums ${
                      mb.percentage >= 75 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatPct(mb.percentage)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      mb.percentage >= 75 ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, mb.percentage))}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-400 tabular-nums">
                  {mb.presentClasses} Present · {mb.absentClasses} Absent · {mb.totalClasses} Total
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#a8c7fa]" />
            <h4 className="text-sm font-bold text-white">
              Date-wise Attendance History ({filteredRecords.length})
            </h4>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              aria-label="Filter subject history by month"
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 cursor-pointer"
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
              aria-label="Filter subject history by year"
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 cursor-pointer"
            >
              <option value="ALL">All Years (2014+)</option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No dated class entries found for this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 px-2">Slot</th>
                  <th className="py-2 px-2">Note</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredRecords.map((row) => {
                  const isEditing = editingRowKey === row.rowKey;
                  const isBusy = busyRowKey === row.rowKey;
                  return (
                    <tr key={row.rowKey} className="hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3 font-semibold text-white tabular-nums whitespace-nowrap">
                        {formatFullDateWithWeekday(row.date)}
                      </td>
                      <td className="py-2.5 px-2 text-slate-300 tabular-nums whitespace-nowrap">
                        Class #{row.slot}
                      </td>
                      <td className="py-2.5 px-2 text-slate-400 max-w-[200px] truncate">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            placeholder="Optional note"
                            maxLength={200}
                            className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                          />
                        ) : (
                          row.note || '—'
                        )}
                      </td>
                      <td className="py-2.5 px-2">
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
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Present</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Absent</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap">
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
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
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
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer"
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
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 border border-rose-800/60 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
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
