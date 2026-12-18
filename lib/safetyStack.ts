/**
 * Ordered safety notes for Calculate (public subset of the private safety stack).
 * Omits Lantus / lantusDuplicate. Does not change dose or estimate math modules.
 */
import type { CalculationResult } from './dose.ts';
import { unitWord } from './dose.ts';
import { estimateGlucoseAfterDose } from './estimate.ts';
import { PATIENT } from './patient.ts';
import { settingDose, type DoseSetting } from './doseSetting.ts';

export type SafetySeverity = 'danger' | 'caution';
export type SafetyKind =
  | 'lowGlucose'
  | 'lowEstimate'
  | 'iob'
  | 'max'
  | 'highGlucose'
  | 'highCarbs';

export type Copy = { text: string; short?: string };

export type SafetyAction =
  | { kind: 'useDose'; dose: number; label: string }
  | { kind: 'editGlucose'; label: string }
  | { kind: 'editCarbs'; label: string };

export interface SafetyRow {
  kind: SafetyKind;
  severity: SafetySeverity;
  title: Copy;
  detail: Copy | null;
  /** Title for the condensed sticky row. */
  bar: Copy;
  action?: SafetyAction;
}

/** Minimal IOB warning shape for the public Calculate caution row. */
export interface SafetyIob {
  shownUnits: number;
  activeText: string;
}

export interface SafetyInput {
  result: CalculationResult;
  /** Dose on screen after Gym/Home/School, or null when none. */
  dose: number | null;
  iob?: SafetyIob | null;
  maxUnits?: number;
  /** Active dose setting (Gym uses School math, then reduces). */
  doseSetting?: DoseSetting;
  /** Carb ratio used for the live estimate check. */
  carbRatio?: number;
}

/** '2.0 units', '1.0 unit', '0.5 unit' (singular at 0.5 and 1). */
export function doseText(n: number): string {
  return `${n.toFixed(1)} ${unitWord(n)}`;
}

function isLowMgDl(mgdl: number): boolean {
  return mgdl <= PATIENT.lowGlucoseMgDl;
}

/**
 * Suggest a lower half-unit dose that keeps the estimate above the low gate.
 * Uses estimateGlucoseAfterDose only — does not alter estimate.ts.
 */
export function suggestLowerDose(input: {
  glucose: number | null;
  carbs: number | null;
  doseUnits: number | null;
  carbRatio?: number;
}): number | null {
  if (
    input.glucose === null ||
    input.carbs === null ||
    input.doseUnits === null ||
    !(input.doseUnits > 0)
  ) {
    return null;
  }
  for (let d = input.doseUnits - 0.5; d >= 0.5; d = Math.round((d - 0.5) * 10) / 10) {
    const est = estimateGlucoseAfterDose({
      glucose: input.glucose,
      carbs: input.carbs,
      doseUnits: d,
      carbRatio: input.carbRatio,
    });
    if (est.complete && est.estimatedGlucose !== null && !isLowMgDl(Math.round(est.estimatedGlucose))) {
      return d;
    }
  }
  return null;
}

export function lowEstimateFor(
  result: CalculationResult,
  dose: number | null,
  carbRatio?: number,
) {
  if (result.isLowGlucose || dose === null || !(dose > 0)) return null;
  const input = {
    glucose: result.glucose,
    carbs: result.carbs,
    doseUnits: dose,
    carbRatio,
  };
  const estimate = estimateGlucoseAfterDose(input);
  if (!estimate.complete || estimate.estimatedGlucose === null) return null;
  if (!isLowMgDl(Math.round(estimate.estimatedGlucose))) return null;
  return { estimate: estimate.estimatedGlucose, suggestion: suggestLowerDose(input) };
}

export function buildSafetyRows({
  result,
  dose,
  iob = null,
  maxUnits = PATIENT.maxDoseUnits,
  doseSetting,
  carbRatio,
}: SafetyInput): SafetyRow[] {
  const rows: SafetyRow[] = [];

  if (result.isLowGlucose && result.glucose !== null) {
    const title = { text: `Glucose is low (${result.glucose})` };
    rows.push({
      kind: 'lowGlucose',
      severity: 'danger',
      title,
      detail: {
        text: `Halfstep doesn't suggest insulin at or below ${PATIENT.lowGlucoseMgDl}.\nFollow the low plan from the care team.`,
      },
      bar: title,
    });
  }

  const adjusted = doseSetting ? settingDose(result, doseSetting) : null;
  const exceedsMax = adjusted ? adjusted.exceedsMaxDose : result.exceedsMaxDose;
  const maxMathTotal = adjusted ? adjusted.unrounded : result.total;

  const low = exceedsMax ? null : lowEstimateFor(result, dose, carbRatio);
  if (low && dose !== null) {
    if (low.suggestion !== null) {
      const title = { text: `Estimate runs low at ${doseText(dose)}` };
      rows.push({
        kind: 'lowEstimate',
        severity: 'danger',
        title,
        detail: { text: `${doseText(low.suggestion)} keeps the estimate in range.` },
        bar: { text: title.text, short: 'Estimate runs low' },
        action: { kind: 'useDose', dose: low.suggestion, label: `Use ${doseText(low.suggestion)}` },
      });
    } else {
      const title = { text: 'Estimate runs low with any dose' };
      rows.push({
        kind: 'lowEstimate',
        severity: 'danger',
        title,
        detail: { text: 'Holding off on insulin is the safer choice right now.' },
        bar: { text: title.text, short: 'Estimate runs low' },
      });
    }
  }

  if (iob && dose !== null && dose > 0) {
    const title = { text: `${iob.activeText} still active` };
    rows.push({
      kind: 'iob',
      severity: 'caution',
      title,
      detail: { text: 'Active insulin is not subtracted from this dose automatically.' },
      bar: title,
    });
  }

  if (exceedsMax && maxMathTotal !== null) {
    const title = { text: `Over the ${maxUnits} Unit Maximum` };
    rows.push({
      kind: 'max',
      severity: 'caution',
      title,
      detail: {
        text: `The math came to ${doseText(maxMathTotal)}. Halfstep does not suggest or log a dose over ${maxUnits}.`,
      },
      bar: title,
    });
  }

  if (result.isHighGlucose && result.glucose !== null) {
    const title = { text: `Glucose is over ${PATIENT.highGlucoseMgDl}` };
    rows.push({
      kind: 'highGlucose',
      severity: 'caution',
      title,
      detail: {
        text: "That's past Halfstep's limit.\nCheck the number, then follow the high plan from the care team.",
      },
      bar: title,
      action: { kind: 'editGlucose', label: 'Edit glucose' },
    });
  }

  if (result.isHighCarbs && result.carbs !== null) {
    const title = { text: "That's a lot of carbs" };
    rows.push({
      kind: 'highCarbs',
      severity: 'caution',
      title,
      detail: { text: `${result.carbs} g is over ${PATIENT.highCarbsGrams}. Double-check the number.` },
      bar: { text: title.text, short: 'Lots of carbs' },
      action: { kind: 'editCarbs', label: 'Edit carbs' },
    });
  }

  return rows;
}

export function announceKey(row: SafetyRow): string {
  return row.kind === 'iob' ? `iob:${row.severity}` : `${row.kind}:${row.severity}:${row.title.text}`;
}

export function announcementFor(
  previous: SafetyRow[],
  next: SafetyRow[],
): { assertive: string; polite: string } {
  const before = new Set(previous.map(announceKey));
  const added = next.filter((r) => !before.has(announceKey(r)));
  const line = (rows: SafetyRow[]) =>
    rows.map((r) => (r.detail ? `${r.title.text}. ${r.detail.text}` : r.title.text)).join(' ');
  return {
    assertive: line(added.filter((r) => r.severity === 'danger')),
    polite: line(added.filter((r) => r.severity !== 'danger')),
  };
}
