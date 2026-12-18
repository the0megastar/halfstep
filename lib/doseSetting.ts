/**
 * Dose setting (Home / School / Gym) applied on top of locked calculate() math.
 * Gym uses the School carb ratio, then subtracts a fixed half-unit from the
 * rounded School dose (never below 0). Home/School dosing numbers stay in patient.ts.
 */
import { unitWord, type CalculationResult, type RoundingInfo } from './dose.ts';
import { CARB_RATIOS, PATIENT, type CarbRatioContext } from './patient.ts';

export type DoseSetting = 'home' | 'school' | 'gym';

/** School is the default segment when Calculate loads. */
export const DEFAULT_DOSE_SETTING: DoseSetting = 'school';

export const DOSE_SETTING_OPTIONS: readonly { value: DoseSetting; label: string }[] = [
  { value: 'home', label: 'Home' },
  { value: 'school', label: 'School' },
  { value: 'gym', label: 'Gym' },
];

export interface SettingDose {
  /** Final suggested dose after any setting adjustment (half units). */
  dose: number;
  /** Rounded dose before Gym reduction (School/Home rounded dose). */
  baseDose: number;
  /** Food + correction total before half-unit rounding. */
  unrounded: number;
  food: number | null;
  correction: number | null;
  rounding: RoundingInfo;
  /** True when the final setting dose is above the locked maximum. */
  exceedsMaxDose: boolean;
  carbRatio: number;
}

/** Home keeps the home ratio; School and Gym share the school ratio. */
export function settingContext(setting: DoseSetting): CarbRatioContext {
  return setting === 'home' ? 'home' : 'school';
}

export function settingCarbRatio(setting: DoseSetting): number {
  return CARB_RATIOS[settingContext(setting)];
}

export function settingLabel(setting: DoseSetting): string {
  switch (setting) {
    case 'home':
      return 'Home';
    case 'school':
      return 'School';
    case 'gym':
      return 'Gym';
  }
}

/**
 * Apply Home / School / Gym on top of a completed calculate() result.
 * Returns null when there is no rounded dose to adjust (empty inputs or low glucose).
 */
export function settingDose(result: CalculationResult, setting: DoseSetting): SettingDose | null {
  if (result.isLowGlucose || result.rounding === null || result.total === null) {
    return null;
  }

  const baseDose = result.rounding.rounded;
  const reduction = setting === 'gym' ? PATIENT.gymReductionUnits : 0;
  const dose =
    reduction > 0
      ? Math.max(0, Math.round((baseDose - reduction) * 10) / 10)
      : baseDose;

  return {
    dose,
    baseDose,
    unrounded: result.total,
    food: result.food,
    correction: result.correction,
    rounding: result.rounding,
    exceedsMaxDose: dose > PATIENT.maxDoseUnits,
    carbRatio: settingCarbRatio(setting),
  };
}

/** Teaching line for Gym: clear 0.5 reduction from the School dose. */
export function gymReductionSentence(setting: SettingDose): string {
  const reduction = PATIENT.gymReductionUnits;
  // Match private suite wording: “…off the X.X unit School dose…”
  return `Gym takes ${reduction} ${unitWord(reduction)} off the ${setting.baseDose.toFixed(1)} unit School dose, leaving ${setting.dose.toFixed(1)} ${unitWord(setting.dose)}.`;
}
