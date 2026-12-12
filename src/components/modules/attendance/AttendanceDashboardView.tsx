import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarRange,
  CheckCircle2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Table2,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  AttendanceSummaryStats,
  MonthlyAttendanceReport,
  SubjectAttendanceSummary,
} from '../../../types/attendance';
import { BcaHistoricalRecord } from '../../../../shared/attendanceBca';
import {
  computeRequirementMargin,
  formatHumanDate,
  formatNumber,
  formatPct,
} from './attendanceUtils';

interface AttendanceDashboardViewProps {
  overallStats: AttendanceSummaryStats;
  historicalRecord: BcaHistoricalRecord;
  subjectSummaries: SubjectAttendanceSummary[];
  monthlyReports: MonthlyAttendanceReport[];
  onSelectSubject: (subjectName: string) => void;
  onSelectMonth: (monthKey: string) => void;
  onGoToMark: () => void;
}

export const AttendanceDashboardView: React.FC<AttendanceDashboardViewProps> = ({
  overallStats,
  historicalRecord,
  subjectSummaries,
  monthlyReports,
  onSelectSubject,
  onSelectMonth,
  onGoToMark,
}) => {
  const [showSubjectTable, setShowSubjectTable] = useState(false);

  const requirement = useMemo(
    () => computeRequirementMargin(overallStats.presentClasses, overallStats.totalClasses),
    [overallStats.presentClasses, overallStats.totalClasses]
  );

  const chartMonths = useMemo(
    () => monthlyReports.filter((m) => m.hasVerifiedBaseline || m.totalClasses > 0),
    [monthlyReports]
  );

  const maxChartClasses = useMemo(() => {
    let maxVal = 100;
    for (const m of chartMonths) {
      if (m.totalClasses > maxVal) maxVal = m.totalClasses;
    }
    return maxVal;
  }, [chartMonths]);

  const historicalPct = useMemo(() => {
    if (!historicalRecord.totalClasses) return 0;
    return Math.round((historicalRecord.presentClasses / historicalRecord.totalClasses) * 10000) / 100;
  }, [historicalRecord]);

  return (
    <div className="space-y-5">
      {/* 1. Top 4 Summary Cards ONLY */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Card 1: Overall Attendance % */}
        <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Overall Attendance
            </span>
            <TrendingUp className="w-4 h-4 text-blue-400 shrink-0" />
          </div>
          <div className="text-3xl font-bold text-white tabular-nums tracking-tight">
            {formatPct(overallStats.percentage)}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <span>
              {formatNumber(overallStats.presentClasses)} / {formatNumber(overallStats.totalClasses)} classes
            </span>
            <span
              className={`font-semibold ${
                requirement.isEligible ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {requirement.isEligible ? 'Eligible' : 'Low'}
            </span>
          </div>
        </div>

        {/* Card 2: Classes Attended */}
        <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Classes Attended
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <div className="text-3xl font-bold text-emerald-400 tabular-nums tracking-tight">
            {formatNumber(overallStats.presentClasses)}
          </div>
          <div className="text-xs text-slate-400 tabular-nums">
            {formatNumber(overallStats.historicalPresent ?? 0)} hist ·{' '}
            {formatNumber((overallStats.monthlyVerifiedPresent ?? 0) + (overallStats.manualAddedPresent ?? 0))} sem
          </div>
        </div>

        {/* Card 3: Classes Missed */}
        <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Classes Missed
            </span>
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
          </div>
          <div className="text-3xl font-bold text-rose-400 tabular-nums tracking-tight">
            {formatNumber(overallStats.absentClasses)}
          </div>
          <div className="text-xs text-slate-400 tabular-nums">
            {formatNumber(
              (overallStats.historicalClasses ?? 0) - (overallStats.historicalPresent ?? 0)
            )}{' '}
            hist ·{' '}
            {formatNumber(
              overallStats.absentClasses -
                ((overallStats.historicalClasses ?? 0) - (overallStats.historicalPresent ?? 0))
            )}{' '}
            sem
          </div>
        </div>

        {/* Card 4: Total Classes */}
        <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Classes
            </span>
            <CalendarRange className="w-4 h-4 text-sky-400 shrink-0" />
          </div>
          <div className="text-3xl font-bold text-sky-400 tabular-nums tracking-tight">
            {formatNumber(overallStats.totalClasses)}
          </div>
          <div className="text-xs text-slate-400 tabular-nums">
            {formatNumber(overallStats.historicalClasses ?? 0)} hist +{' '}
            {formatNumber((overallStats.monthlyVerifiedClasses ?? 0) + (overallStats.manualAddedClasses ?? 0))} sem
          </div>
        </div>
      </div>

      {/* 2. Attendance Requirement (75% standing) + Attendance by Subject */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Attendance standing
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    requirement.isEligible
                      ? 'text-emerald-400'
                      : requirement.isCaution
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {requirement.isEligible ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  )}
                  <span>{requirement.statusLabel}</span>
                </span>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-4xl font-bold text-white tabular-nums tracking-tight">
                  {formatPct(overallStats.percentage)}
                </span>
                <span className="text-xs text-slate-400 tabular-nums">Target: 75%</span>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">{requirement.guidanceText}</p>
            </div>

            <div className="space-y-2.5">
              <div className="relative flex items-center gap-3">
                <div className="relative h-2.5 flex-1 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      requirement.isEligible
                        ? 'bg-emerald-500'
                        : requirement.isCaution
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, overallStats.percentage))}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white/80"
                    style={{ left: '75%' }}
                    title="75% Minimum Requirement"
                  />
                </div>
                <span className="text-xs font-bold text-slate-200 tabular-nums w-12 text-right">
                  {formatPct(overallStats.percentage)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                <span>Requirement: 75%</span>
                <span>
                  {formatNumber(overallStats.presentClasses)} attended ·{' '}
                  {formatNumber(overallStats.absentClasses)} missed
                </span>
              </div>
            </div>
          </div>

          {/* Historical Attendance Record Card (Preserved Locked 11 Jun 2025 - 1 May 2026) */}
          <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="text-sm font-bold text-white">{historicalRecord.label}</h3>
              </div>
              <span className="text-xs font-semibold text-amber-300 tabular-nums">
                {formatPct(historicalPct)} · Locked
              </span>
            </div>

            <p className="text-xs text-slate-400">
              {formatHumanDate(historicalRecord.startDate)} – {formatHumanDate(historicalRecord.endDate)} · Non-overlapping with May 2026 monthly records
            </p>

            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <div className="rounded-xl bg-slate-900/80 border border-slate-800/80 px-3 py-2">
                <div className="text-[11px] text-slate-400">Total</div>
                <div className="text-base font-bold text-white tabular-nums">
                  {formatNumber(historicalRecord.totalClasses)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/80 border border-slate-800/80 px-3 py-2">
                <div className="text-[11px] text-slate-400">Present</div>
                <div className="text-base font-bold text-emerald-400 tabular-nums">
                  {formatNumber(historicalRecord.presentClasses)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/80 border border-slate-800/80 px-3 py-2">
                <div className="text-[11px] text-slate-400">Absent</div>
                <div className="text-base font-bold text-rose-400 tabular-nums">
                  {formatNumber(historicalRecord.absentClasses)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Attendance by Subject (CIMAGE ERP Bar Chart + Data Table Toggle) */}
        <div className="lg:col-span-7 rounded-2xl bg-[#0F172A] border border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#a8c7fa]" />
                <h3 className="text-base font-bold text-white">Attendance by subject</h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                BCA 3rd Semester · Click any subject to inspect details or mark classes
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSubjectTable((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                {showSubjectTable ? (
                  <BarChart3 className="w-3.5 h-3.5" />
                ) : (
                  <Table2 className="w-3.5 h-3.5" />
                )}
                <span>{showSubjectTable ? 'Bar Chart' : 'Data Table'}</span>
              </button>

              <button
                type="button"
                onClick={onGoToMark}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>+ Mark</span>
              </button>
            </div>
          </div>

          {!showSubjectTable ? (
            <div className="space-y-3">
              {subjectSummaries.map((sub) => {
                const displayPct = sub.hasMarkedRecords
                  ? sub.percentage
                  : sub.erpReferencePercentage ?? 0;
                const isUnmarked = !sub.hasMarkedRecords && sub.erpReferencePercentage === null;
                const barColor = isUnmarked
                  ? 'bg-slate-700'
                  : displayPct >= 85
                  ? 'bg-[#a8c7fa]'
                  : displayPct >= 75
                  ? 'bg-emerald-400'
                  : 'bg-amber-400';

                return (
                  <button
                    key={sub.subject}
                    type="button"
                    onClick={() => onSelectSubject(sub.subject)}
                    className="w-full grid grid-cols-12 items-center gap-2.5 group text-left rounded-lg py-1 px-1.5 -mx-1.5 hover:bg-slate-800/60 transition-colors cursor-pointer"
                  >
                    <div
                      className="col-span-5 sm:col-span-4 text-xs font-medium text-slate-200 group-hover:text-white truncate flex items-center gap-1.5"
                      title={sub.subject}
                    >
                      <span className="text-[11px] text-slate-500 tabular-nums w-4">
                        {sub.order}.
                      </span>
                      <span className="truncate">{sub.subject}</span>
                    </div>
                    <div className="col-span-5 sm:col-span-6 h-5 rounded-md bg-slate-900/90 border border-slate-800/80 overflow-hidden">
                      <div
                        className={`h-full rounded-r-md transition-all duration-500 ${barColor}`}
                        style={{ width: `${Math.min(100, Math.max(0, displayPct))}%` }}
                      />
                    </div>
                    <div className="col-span-2 text-right text-xs font-bold tabular-nums text-slate-100">
                      {isUnmarked ? (
                        <span className="text-slate-400">0%</span>
                      ) : (
                        formatPct(displayPct)
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                    <th className="py-2 pr-3"># & Subject</th>
                    <th className="py-2 px-2 text-right">Present</th>
                    <th className="py-2 px-2 text-right">Absent</th>
                    <th className="py-2 px-2 text-right">Total</th>
                    <th className="py-2 pl-2 text-right">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {subjectSummaries.map((sub) => {
                    const displayPct = sub.hasMarkedRecords
                      ? sub.percentage
                      : sub.erpReferencePercentage ?? 0;
                    const isUnmarked = !sub.hasMarkedRecords && sub.erpReferencePercentage === null;
                    return (
                      <tr
                        key={sub.subject}
                        onClick={() => onSelectSubject(sub.subject)}
                        className="hover:bg-slate-800/50 transition-colors cursor-pointer"
                      >
                        <td className="py-2.5 pr-3 font-semibold text-white">
                          <span className="text-slate-500 mr-1.5 tabular-nums">{sub.order}.</span>
                          {sub.subject}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-emerald-400">
                          {sub.hasMarkedRecords ? sub.presentClasses : '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-rose-400">
                          {sub.hasMarkedRecords ? sub.absentClasses : '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-slate-300">
                          {sub.hasMarkedRecords
                            ? sub.totalClasses
                            : sub.erpReferencePercentage !== null
                            ? 'ERP Ref'
                            : 'Unmarked'}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-bold tabular-nums text-white">
                          {isUnmarked ? '0%' : formatPct(displayPct)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>
              Subject metrics update live as individual class records are marked in Mark Attendance.
            </span>
            <button
              type="button"
              onClick={() => onSelectSubject(subjectSummaries[0]?.subject || 'Software Engineering')}
              className="inline-flex items-center gap-1 text-[#a8c7fa] hover:text-white font-semibold cursor-pointer"
            >
              <span>Open My Subjects</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Monthly Attendance Overview Chart (Present vs Absent) */}
      <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white">Monthly Attendance Overview</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              May 2026 – December 2026 verified records & newly marked months · Click any month to inspect
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
              Present
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
              Absent
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[620px] grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.max(chartMonths.length, 1)}, minmax(0, 1fr))` }}>
            {chartMonths.map((m) => {
              const presentPctHeight = Math.round((m.presentClasses / maxChartClasses) * 100);
              const absentPctHeight = Math.round((m.absentClasses / maxChartClasses) * 100);
              const isBelow75 = m.totalClasses > 0 && m.percentage < 75;

              return (
                <button
                  key={m.monthKey}
                  type="button"
                  onClick={() => onSelectMonth(m.monthKey)}
                  className="group flex flex-col items-center gap-2 rounded-xl p-2.5 bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-slate-700 transition-colors cursor-pointer text-center"
                >
                  <div className="text-[11px] font-bold tabular-nums text-slate-300 group-hover:text-white">
                    <span className={isBelow75 ? 'text-rose-400' : 'text-emerald-400'}>
                      {formatPct(m.percentage)}
                    </span>
                  </div>

                  <div className="h-32 w-full flex items-end justify-center gap-1.5 px-2 border-b border-slate-800 pb-1">
                    <div className="flex flex-col items-center justify-end h-full w-4">
                      <div
                        className="w-full rounded-t bg-emerald-500 group-hover:bg-emerald-400 transition-all duration-300"
                        style={{
                          height: `${Math.max(m.presentClasses > 0 ? 6 : 0, presentPctHeight)}%`,
                        }}
                        title={`${m.monthName} ${m.year} Present: ${m.presentClasses}`}
                      />
                    </div>
                    <div className="flex flex-col items-center justify-end h-full w-4">
                      <div
                        className="w-full rounded-t bg-rose-500 group-hover:bg-rose-400 transition-all duration-300"
                        style={{
                          height: `${Math.max(m.absentClasses > 0 ? 6 : 0, absentPctHeight)}%`,
                        }}
                        title={`${m.monthName} ${m.year} Absent: ${m.absentClasses}`}
                      />
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-white">
                      {m.shortName} {String(m.year).slice(-2)}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {m.presentClasses}/{m.totalClasses}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
