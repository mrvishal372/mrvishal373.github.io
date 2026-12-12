import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Lock,
  Plus,
} from 'lucide-react';
import {
  AttendanceDayRecord,
  AttendanceHistoryRow,
  AttendanceRecordMap,
  MonthlyAttendanceReport,
} from '../../../types/attendance';
import { BcaHistoricalRecord, BcaLedgerConfig } from '../../../../shared/attendanceBca';
import { formatIsoDateLocal, MONTH_NAMES } from '../../../lib/attendanceStorage';
import {
  formatHumanDate,
  formatNumber,
  formatPct,
  MIN_CALENDAR_YEAR,
} from './attendanceUtils';

interface AttendanceMonthlyViewProps {
  historicalRecord: BcaHistoricalRecord;
  monthlyReports: MonthlyAttendanceReport[];
  historyRows: AttendanceHistoryRow[];
  records: AttendanceRecordMap;
  ledger: BcaLedgerConfig;
  initialFocusedMonthKey?: string | null;
  onJumpToMarkDate: (dateKey: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const AttendanceMonthlyView: React.FC<AttendanceMonthlyViewProps> = ({
  historicalRecord,
  monthlyReports,
  historyRows,
  records,
  initialFocusedMonthKey,
  onJumpToMarkDate,
}) => {
  const nowDate = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => formatIsoDateLocal(nowDate), [nowDate]);

  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (initialFocusedMonthKey) {
      initial[initialFocusedMonthKey] = true;
    } else {
      initial['2026-12'] = true;
    }
    return initial;
  });

  const [calYear, setCalYear] = useState<number>(() => nowDate.getFullYear());
  const [calMonth, setCalMonth] = useState<number>(() => nowDate.getMonth());
  const [yearJumpInput, setYearJumpInput] = useState<string>(() => String(nowDate.getFullYear()));
  const [showCalendarExplorer, setShowCalendarExplorer] = useState<boolean>(true);

  useEffect(() => {
    if (initialFocusedMonthKey) {
      setExpandedMonths((prev) => ({ ...prev, [initialFocusedMonthKey]: true }));
      const [yStr, mStr] = initialFocusedMonthKey.split('-');
      const y = Number(yStr);
      const m = Number(mStr);
      if (y >= MIN_CALENDAR_YEAR && m >= 1 && m <= 12) {
        setCalYear(y);
        setCalMonth(m - 1);
      }
    }
  }, [initialFocusedMonthKey]);

  useEffect(() => {
    setYearJumpInput(String(calYear));
  }, [calYear]);

  const toggleMonth = (monthKey: string) => {
    setExpandedMonths((prev) => ({ ...prev, [monthKey]: !prev[monthKey] }));
  };

  const rowsByMonth = useMemo(() => {
    const map = new Map<string, AttendanceHistoryRow[]>();
    for (const r of historyRows) {
      const list = map.get(r.monthKey) || [];
      list.push(r);
      map.set(r.monthKey, list);
    }
    return map;
  }, [historyRows]);

  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    const baseHorizon = nowDate.getFullYear() + 50;
    for (let yr = MIN_CALENDAR_YEAR; yr <= baseHorizon; yr++) {
      yearsSet.add(yr);
    }
    const winStart = Math.max(MIN_CALENDAR_YEAR, calYear - 10);
    const winEnd = Math.min(275760, calYear + 25);
    for (let yr = winStart; yr <= winEnd; yr++) {
      yearsSet.add(yr);
    }
    for (const dateKey of Object.keys(records)) {
      const y = Number(dateKey.slice(0, 4));
      if (Number.isInteger(y) && y >= MIN_CALENDAR_YEAR) yearsSet.add(y);
    }
    return Array.from(yearsSet).sort((a, b) => a - b);
  }, [records, nowDate, calYear]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

    const cells: Array<{
      dateKey: string | null;
      dayNum: number | null;
      record?: AttendanceDayRecord;
    }> = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push({ dateKey: null, dayNum: null });
    }

    const paddedYear = String(calYear).padStart(4, '0');
    const paddedMonth = String(calMonth + 1).padStart(2, '0');
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${paddedYear}-${paddedMonth}-${String(day).padStart(2, '0')}`;
      cells.push({ dateKey, dayNum: day, record: records[dateKey] });
    }
    return cells;
  }, [calYear, calMonth, records]);

  const handleStepMonth = (delta: number) => {
    const d = new Date(calYear, calMonth + delta, 1);
    if (d.getFullYear() < MIN_CALENDAR_YEAR) {
      setCalYear(MIN_CALENDAR_YEAR);
      setCalMonth(0);
      return;
    }
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  const historicalPct =
    historicalRecord.totalClasses > 0
      ? Math.round((historicalRecord.presentClasses / historicalRecord.totalClasses) * 10000) / 100
      : 0;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <h3 className="text-base font-bold text-white">{historicalRecord.label}</h3>
              <p className="text-xs text-slate-400">
                {formatHumanDate(historicalRecord.startDate)} – {formatHumanDate(historicalRecord.endDate)} · Preserved Semester Baseline
              </p>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xl font-bold text-amber-300 tabular-nums">
              {formatPct(historicalPct)}
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">
              {formatNumber(historicalRecord.presentClasses)} / {formatNumber(historicalRecord.totalClasses)} classes · {formatNumber(historicalRecord.absentClasses)} absent
            </div>
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-amber-400"
            style={{ width: `${Math.min(100, Math.max(0, historicalPct))}%` }}
          />
        </div>
      </div>

      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowCalendarExplorer((prev) => !prev)}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <CalendarIcon className="w-4 h-4 text-[#a8c7fa]" />
            <h3 className="text-sm font-bold text-white">
              Calendar Explorer (2014 – Infinite)
            </h3>
            {showCalendarExplorer ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleStepMonth(-1)}
              disabled={calYear <= MIN_CALENDAR_YEAR && calMonth === 0}
              aria-label="Previous month"
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <select
              value={calMonth}
              onChange={(e) => setCalMonth(Number(e.target.value))}
              aria-label="Select calendar month"
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-semibold text-white cursor-pointer"
            >
              {MONTH_NAMES.map((mName, idx) => (
                <option key={mName} value={idx}>
                  {mName}
                </option>
              ))}
            </select>

            <select
              value={calYear}
              onChange={(e) => setCalYear(Number(e.target.value))}
              aria-label="Select calendar year"
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-semibold text-white tabular-nums cursor-pointer"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <input
              type="number"
              min={MIN_CALENDAR_YEAR}
              max={275760}
              value={yearJumpInput}
              onChange={(e) => {
                const raw = e.target.value;
                setYearJumpInput(raw);
                const parsed = parseInt(raw, 10);
                if (Number.isInteger(parsed) && parsed >= MIN_CALENDAR_YEAR && parsed <= 275760) {
                  setCalYear(parsed);
                }
              }}
              aria-label="Jump to any year 2014 or later"
              className="w-20 px-2 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-semibold text-white tabular-nums text-center"
              title="Type any year from 2014 onwards"
            />

            <button
              type="button"
              onClick={() => handleStepMonth(1)}
              aria-label="Next month"
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setCalYear(nowDate.getFullYear());
                setCalMonth(nowDate.getMonth());
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-[#a8c7fa]" />
              <span>Today</span>
            </button>
          </div>
        </div>

        {showCalendarExplorer && (
          <div className="space-y-2">
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="text-[11px] font-semibold text-slate-400 py-1">
                  {wd}
                </div>
              ))}
              {calendarDays.map((cell, idx) => {
                if (!cell.dateKey || !cell.dayNum) {
                  return <div key={`empty_${idx}`} className="h-10 rounded-xl" />;
                }
                const isToday = cell.dateKey === todayIso;
                const classes = cell.record?.classes || [];
                const present = classes.filter((c) => c.status === 'present').length;
                const total = classes.length;
                const hasData = total > 0;
                const dayPct = hasData ? (present / total) * 100 : 0;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => onJumpToMarkDate(cell.dateKey!)}
                    className={`h-11 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center transition-colors cursor-pointer tabular-nums ${
                      isToday
                        ? 'border-blue-400 bg-blue-950/60 text-white'
                        : hasData
                        ? dayPct >= 75
                          ? 'border-emerald-700/70 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-900/50'
                          : 'border-rose-700/70 bg-rose-950/40 text-rose-200 hover:bg-rose-900/50'
                        : 'border-slate-800/80 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                    }`}
                    title={
                      hasData
                        ? `${cell.dateKey}: ${present}/${total} present (Click to view or mark)`
                        : `Click to mark attendance on ${cell.dateKey}`
                    }
                  >
                    <span>{cell.dayNum}</span>
                    {hasData && (
                      <span className="text-[9px] leading-none opacity-85">
                        {present}/{total}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400">
              Click any date to mark or edit subject attendance for that day.
            </p>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white">
              Monthly Attendance Summary (Chronological)
            </h3>
            <p className="text-xs text-slate-400">
              October 2025 – December 2026 & subsequent months · Click any month card to expand or collapse
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {monthlyReports.map((m) => {
            const isExpanded = Boolean(expandedMonths[m.monthKey]);
            const monthRows = rowsByMonth.get(m.monthKey) || [];
            const isHistoricalEmpty = m.isHistoricalOnlyMonth && m.totalClasses === 0;
            const barColor =
              m.totalClasses === 0
                ? 'bg-slate-700'
                : m.percentage >= 75
                ? 'bg-emerald-500'
                : m.percentage >= 60
                ? 'bg-amber-400'
                : 'bg-rose-500';

            return (
              <div
                key={m.monthKey}
                className="rounded-2xl bg-[#0F172A] border border-slate-800 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleMonth(m.monthKey)}
                  aria-expanded={isExpanded}
                  className="w-full p-4 text-left hover:bg-slate-900/60 transition-colors cursor-pointer space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm sm:text-base font-bold text-white">
                        {m.monthName} {m.year}
                      </span>
                      {m.hasVerifiedBaseline && (
                        <span className="text-[11px] font-semibold text-[#a8c7fa]">
                          Verified Record
                        </span>
                      )}
                      {isHistoricalEmpty && (
                        <span className="text-[11px] font-medium text-amber-300/90">
                          Historical Period
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-xs tabular-nums">
                      <span className="text-slate-300">
                        Total: <strong className="text-white">{m.totalClasses}</strong>
                      </span>
                      <span className="text-slate-300">
                        Present: <strong className="text-emerald-400">{m.presentClasses}</strong>
                      </span>
                      <span className="text-slate-300">
                        Absent: <strong className="text-rose-400">{m.absentClasses}</strong>
                      </span>
                      <span
                        className={`text-sm font-bold ${
                          m.totalClasses === 0
                            ? 'text-slate-400'
                            : m.percentage >= 75
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {m.totalClasses === 0 ? '—' : formatPct(m.percentage)}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </div>

                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(0, m.percentage))}%` }}
                    />
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 bg-slate-950/40 space-y-3 text-xs">
                    {isHistoricalEmpty ? (
                      <div className="text-slate-400 py-1">
                        Covered under the preserved <strong className="text-slate-200">Historical Attendance Record (11 June 2025 – 1 May 2026: 620 total, 465 present, 155 absent, 75%)</strong>. No separate monthly split is fabricated for this month.
                      </div>
                    ) : (
                      <>
                        {m.hasVerifiedBaseline && (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-300">
                            <span>
                              Baseline Summary: <strong>{m.baselinePresentClasses}</strong> attended,{' '}
                              <strong>{m.baselineAbsentClasses}</strong> absent out of{' '}
                              <strong>{m.baselineTotalClasses}</strong> classes
                              {m.baselineNote ? ` · ${m.baselineNote}` : ''}
                            </span>
                            {m.manualClassesCount > 0 && (
                              <span className="text-emerald-400 font-semibold">
                                + {m.manualClassesCount} incremental class{m.manualClassesCount === 1 ? '' : 'es'} added
                              </span>
                            )}
                          </div>
                        )}

                        {monthRows.length > 0 ? (
                          <div className="space-y-1.5">
                            <div className="font-semibold text-slate-300">
                              Date-wise Entries Logged in {m.monthName} {m.year} ({monthRows.length}):
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {monthRows.slice(0, 12).map((row) => (
                                <button
                                  key={row.rowKey}
                                  type="button"
                                  onClick={() => onJumpToMarkDate(row.date)}
                                  className="flex items-center justify-between gap-2 rounded-xl bg-[#0F172A] border border-slate-800 hover:border-slate-700 px-3 py-2 text-left cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="font-semibold text-white truncate">
                                      {row.subject}
                                    </div>
                                    <div className="text-[11px] text-slate-400 tabular-nums">
                                      {formatHumanDate(row.date)} · Class #{row.slot}
                                    </div>
                                  </div>
                                  <span
                                    className={`font-bold shrink-0 ${
                                      row.status === 'present' ? 'text-emerald-400' : 'text-rose-400'
                                    }`}
                                  >
                                    {row.status === 'present' ? 'Present' : 'Absent'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                            <span>No individual subject-level entries added for this month yet.</span>
                            <button
                              type="button"
                              onClick={() => onJumpToMarkDate(`${m.monthKey}-01`)}
                              className="inline-flex items-center gap-1 text-[#a8c7fa] hover:text-white font-semibold cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Mark a class in {m.monthName}</span>
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
