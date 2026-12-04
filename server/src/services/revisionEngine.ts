export interface IRevisionScheduleResult {
  nextIntervalIndex: number;
  nextIntervalDays: number;
  nextScheduledDate: Date;
  newStabilityDays: number;
  isPromoted: boolean;
  cycleCountIncrement: number;
}

export interface IRevisionEngine {
  calculateNextSchedule(
    currentIntervalIndex: number,
    currentCycleCount: number,
    currentStabilityDays: number,
    isPassing: boolean,
    recallConfidence?: number, // 1 to 5
    timezone?: string
  ): IRevisionScheduleResult;
}

export interface ICivilDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/**
 * Extracts civil calendar date and time parts for an instant in a given IANA timezone.
 * Throws RangeError deterministically if timezone is invalid.
 */
export function getCivilDateParts(date: Date, timezone: string): ICivilDateParts {
  if (!timezone || typeof timezone !== 'string') {
    throw new RangeError(`Invalid time zone specified: ${timezone}`);
  }

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });

  const parts = Object.fromEntries(formatter.formatToParts(date).map((p) => [p.type, p.value]));

  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/**
 * Calculates the exact instant representing 00:00:00 local civil midnight in the target IANA timezone.
 *
 * Supports both:
 * - calculateCivilMidnight(date, timezone)
 * - calculateCivilMidnight(baseDate, addDays, timezone)
 *
 * Deterministically throws RangeError if an invalid timezone is provided.
 */
export function calculateCivilMidnight(
  baseDate: Date,
  addDaysOrTimezone: number | string = 0,
  timezone: string = 'Asia/Kolkata'
): Date {
  if (!(baseDate instanceof Date) || isNaN(baseDate.getTime())) {
    throw new RangeError('Invalid base date specified');
  }

  let addDays = 0;
  let targetTz = timezone;

  if (typeof addDaysOrTimezone === 'string') {
    targetTz = addDaysOrTimezone;
    addDays = 0;
  } else if (typeof addDaysOrTimezone === 'number') {
    addDays = addDaysOrTimezone;
  }

  if (!targetTz || typeof targetTz !== 'string') {
    throw new RangeError(`Invalid time zone specified: ${targetTz}`);
  }

  // 1. Determine local calendar date in the target timezone
  const baseParts = getCivilDateParts(baseDate, targetTz);

  // 2. Advance calendar date by addDays using UTC 12:00:00 noon to avoid DST edge anomalies during date arithmetic
  const tempUtc = new Date(Date.UTC(baseParts.year, baseParts.month - 1, baseParts.day + addDays, 12, 0, 0));
  const targetYear = tempUtc.getUTCFullYear();
  const targetMonth = tempUtc.getUTCMonth() + 1;
  const targetDay = tempUtc.getUTCDate();

  // 3. Construct desired local instant: targetYear-targetMonth-targetDay 00:00:00 in targetTz
  const desiredLocalAsUtc = Date.UTC(targetYear, targetMonth - 1, targetDay, 0, 0, 0, 0);

  // Iteratively converge to the exact UTC timestamp corresponding to local 00:00:00
  let candidateTime = desiredLocalAsUtc;
  for (let i = 0; i < 3; i++) {
    const currentParts = getCivilDateParts(new Date(candidateTime), targetTz);
    const candidateLocalAsUtc = Date.UTC(
      currentParts.year,
      currentParts.month - 1,
      currentParts.day,
      currentParts.hour,
      currentParts.minute,
      currentParts.second
    );
    const diff = candidateLocalAsUtc - desiredLocalAsUtc;
    if (diff === 0) break;
    candidateTime -= diff;
  }

  return new Date(candidateTime);
}

/**
 * 2-4-7 Spaced Revision Algorithm (Master Specification Sections 10, 11, 12)
 *
 * Intervals:
 * - Interval 1: Initial Day 2 (+2 days)
 * - Interval 2: Day 4 after Interval 1 (+4 days)
 * - Interval 3: Day 7 after Interval 2 (+7 days)
 * - Interval 4+: Maintenance (+14 to +30 days)
 *
 * Failure Rule:
 * - Contract to Day 1 (tomorrow)
 * - Stability slashed by 50%: S_new = max(1.0, S_prev * 0.5)
 * - CRITICAL: Interval index and cycle count DO NOT advance!
 */
export class Rule247RevisionEngine implements IRevisionEngine {
  calculateNextSchedule(
    currentIntervalIndex: number,
    currentCycleCount: number,
    currentStabilityDays: number,
    isPassing: boolean,
    recallConfidence: number = 3,
    timezone: string = 'Asia/Kolkata'
  ): IRevisionScheduleResult {
    const now = new Date();
    const boundedConfidence = Math.min(5, Math.max(1, recallConfidence));

    // CASE 1: FAILED REVISION
    if (!isPassing) {
      // Contract interval back to Day 1 (tomorrow) and slash stability by 50%
      const newStabilityDays = Math.max(1.0, Math.round(currentStabilityDays * 0.5 * 10) / 10);
      const nextScheduledDate = calculateCivilMidnight(now, 1, timezone);

      return {
        nextIntervalIndex: currentIntervalIndex, // CRITICAL INVARIANT: DO NOT ADVANCE ON FAILURE
        nextIntervalDays: 1,
        nextScheduledDate,
        newStabilityDays,
        isPromoted: false,
        cycleCountIncrement: 0,
      };
    }

    // CASE 2: SUCCESSFUL REVISION
    let nextIntervalDays = 4;
    let nextIntervalIndex = currentIntervalIndex + 1;
    let cycleCountIncrement = 0;

    switch (currentIntervalIndex) {
      case 0:
        nextIntervalIndex = 1;
        nextIntervalDays = 2; // Initial assessment to Revision 1
        cycleCountIncrement = 0;
        break;
      case 1:
        nextIntervalIndex = 2;
        nextIntervalDays = 4; // Revision 1 to Revision 2
        cycleCountIncrement = 0;
        break;
      case 2:
        nextIntervalIndex = 3;
        nextIntervalDays = 7; // Revision 2 to Revision 3
        cycleCountIncrement = 0;
        break;
      case 3:
      default:
        // Maintenance phase (14 to 30 days based on retrieval confidence)
        nextIntervalIndex = 1;
        nextIntervalDays = Math.min(30, Math.round(14 * (boundedConfidence >= 4 ? 1.5 : 1.0)));
        cycleCountIncrement = 1;
        break;
    }

    // Stability expansion: S_new = S_prev * (1 + 0.1 * rating) + nextIntervalDays * 0.5
    const newStabilityDays = Math.round(
      (currentStabilityDays * (1 + 0.1 * boundedConfidence) + nextIntervalDays * 0.5) * 10
    ) / 10;

    const nextScheduledDate = calculateCivilMidnight(now, nextIntervalDays, timezone);

    return {
      nextIntervalIndex,
      nextIntervalDays,
      nextScheduledDate,
      newStabilityDays,
      isPromoted: true,
      cycleCountIncrement,
    };
  }
}

export type SpacedAlgorithmType = 'RULE_2_4_7' | 'SM_2' | 'FSRS';

export const defaultRevisionEngine = new Rule247RevisionEngine();
export const revisionEngine = defaultRevisionEngine;

/**
 * SM-2 Spaced Repetition Algorithm Adapter
 * Maps recallConfidence (1..5) and cycle progression to ease-factor-scaled intervals,
 * while strictly enforcing the Day-1 contraction invariant on retrieval failure.
 */
export class SM2RevisionEngine implements IRevisionEngine {
  calculateNextSchedule(
    currentIntervalIndex: number,
    currentCycleCount: number,
    currentStabilityDays: number,
    isPassing: boolean,
    recallConfidence: number = 3,
    timezone: string = 'Asia/Kolkata'
  ): IRevisionScheduleResult {
    const now = new Date();
    const boundedConfidence = Math.min(5, Math.max(1, recallConfidence));

    if (!isPassing) {
      const newStabilityDays = Math.max(1.0, Math.round(currentStabilityDays * 0.5 * 10) / 10);
      return {
        nextIntervalIndex: currentIntervalIndex,
        nextIntervalDays: 1,
        nextScheduledDate: calculateCivilMidnight(now, 1, timezone),
        newStabilityDays,
        isPromoted: false,
        cycleCountIncrement: 0,
      };
    }

    // Derive SM-2 ease factor from current stability and confidence rating
    const baseEF = Math.min(2.8, Math.max(1.3, 1.8 + (boundedConfidence - 2) * 0.2));
    const qDelta = 5 - boundedConfidence;
    const easeFactor = Math.max(1.3, baseEF + (0.1 - qDelta * (0.08 + qDelta * 0.02)));

    let nextIntervalDays = 1;
    let nextIntervalIndex = currentIntervalIndex + 1;
    let cycleCountIncrement = 0;

    if (currentIntervalIndex === 0) {
      nextIntervalIndex = 1;
      nextIntervalDays = 1;
    } else if (currentIntervalIndex === 1) {
      nextIntervalIndex = 2;
      nextIntervalDays = 6;
    } else {
      const previousEquivalentDays = currentIntervalIndex === 2 ? 6 : Math.max(6, Math.round(currentStabilityDays));
      nextIntervalDays = Math.min(60, Math.max(6, Math.round(previousEquivalentDays * easeFactor)));
      nextIntervalIndex = currentIntervalIndex >= 3 ? 1 : 3;
      if (currentIntervalIndex >= 3) {
        cycleCountIncrement = 1;
      }
    }

    const newStabilityDays = Math.round(
      (currentStabilityDays * (1 + 0.12 * boundedConfidence) + nextIntervalDays * 0.4) * 10
    ) / 10;

    return {
      nextIntervalIndex,
      nextIntervalDays,
      nextScheduledDate: calculateCivilMidnight(now, nextIntervalDays, timezone),
      newStabilityDays,
      isPromoted: true,
      cycleCountIncrement,
    };
  }
}

/**
 * FSRS v4-Inspired Memory Stability & Target Retrievability Engine
 * Computes stability growth based on difficulty & recall grade, targeting 90% retrievability.
 */
export class FSRSRevisionEngine implements IRevisionEngine {
  calculateNextSchedule(
    currentIntervalIndex: number,
    currentCycleCount: number,
    currentStabilityDays: number,
    isPassing: boolean,
    recallConfidence: number = 3,
    timezone: string = 'Asia/Kolkata'
  ): IRevisionScheduleResult {
    const now = new Date();
    const boundedConfidence = Math.min(5, Math.max(1, recallConfidence));

    if (!isPassing) {
      const newStabilityDays = Math.max(1.0, Math.round(currentStabilityDays * 0.45 * 10) / 10);
      return {
        nextIntervalIndex: currentIntervalIndex,
        nextIntervalDays: 1,
        nextScheduledDate: calculateCivilMidnight(now, 1, timezone),
        newStabilityDays,
        isPromoted: false,
        cycleCountIncrement: 0,
      };
    }

    // Approximate topic difficulty inversely from confidence + cycle maturity (1..10 scale)
    const difficulty = Math.min(9.5, Math.max(1.5, 7.5 - boundedConfidence * 0.9 - Math.min(2, currentCycleCount * 0.4)));
    const safeStability = Math.max(1.5, currentStabilityDays);

    // FSRS recall growth factor: lower difficulty & higher grade expand stability faster
    const gradeMultiplier = boundedConfidence >= 4 ? 1.35 : boundedConfidence === 3 ? 1.0 : 0.75;
    const growth =
      1 +
      Math.exp(0.45) *
        (11 - difficulty) *
        Math.pow(safeStability, -0.2) *
        0.14 *
        gradeMultiplier;

    const newStabilityDays = Math.min(90, Math.round(safeStability * growth * 10) / 10);

    // Target 90% retrievability interval: t = S * (-ln(0.9)) * scaling
    const rawInterval = Math.round(newStabilityDays * 0.95);
    const nextIntervalDays = Math.min(60, Math.max(currentIntervalIndex === 0 ? 2 : 1, rawInterval));

    let nextIntervalIndex = currentIntervalIndex + 1;
    let cycleCountIncrement = 0;
    if (currentIntervalIndex >= 3) {
      nextIntervalIndex = 1;
      cycleCountIncrement = 1;
    }

    return {
      nextIntervalIndex,
      nextIntervalDays,
      nextScheduledDate: calculateCivilMidnight(now, nextIntervalDays, timezone),
      newStabilityDays,
      isPromoted: true,
      cycleCountIncrement,
    };
  }
}

export const sm2RevisionEngine = new SM2RevisionEngine();
export const fsrsRevisionEngine = new FSRSRevisionEngine();

export function getRevisionEngine(algorithm?: SpacedAlgorithmType): IRevisionEngine {
  switch (algorithm) {
    case 'SM_2':
      return sm2RevisionEngine;
    case 'FSRS':
      return fsrsRevisionEngine;
    case 'RULE_2_4_7':
    default:
      return defaultRevisionEngine;
  }
}
