export const MIN_CALENDAR_YEAR = 2014;
export const ATTENDANCE_REQUIREMENT_PCT = 75;

export function formatPct(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) return '0%';
  const rounded = Math.round(pct * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded : Number(rounded.toFixed(2))}%`;
}

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-IN');
}

export function formatHumanDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((p) => !Number.isFinite(p))) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatFullDateWithWeekday(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((p) => !Number.isFinite(p))) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Calculates how many classes can be skipped safely above 75%,
 * or how many consecutive attended classes are needed to reach 75%.
 */
export function computeRequirementMargin(present: number, total: number): {
  isEligible: boolean;
  isCaution: boolean;
  statusLabel: string;
  guidanceText: string;
} {
  if (total <= 0) {
    return {
      isEligible: false,
      isCaution: false,
      statusLabel: 'No Data',
      guidanceText: 'Mark attendance records to calculate 75% standing.',
    };
  }
  const pct = (present / total) * 100;
  if (pct >= ATTENDANCE_REQUIREMENT_PCT) {
    const canMiss = Math.max(0, Math.floor(present / 0.75 - total));
    return {
      isEligible: true,
      isCaution: false,
      statusLabel: 'Eligible · On Track',
      guidanceText:
        canMiss > 0
          ? `Comfortably above 75%. Safe margin: up to ${canMiss} upcoming class${canMiss === 1 ? '' : 'es'}.`
          : 'Right at the 75% boundary. Attend the next class to maintain eligibility.',
    };
  }
  const needed = Math.max(1, Math.ceil(3 * total - 4 * present));
  return {
    isEligible: false,
    isCaution: pct >= 65,
    statusLabel: 'Below 75% Requirement',
    guidanceText: `Attend the next ${needed} consecutive class${needed === 1 ? '' : 'es'} to reach 75%.`,
  };
}
