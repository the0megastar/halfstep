import { AlertCircle, AlertTriangle, Gauge, Info } from 'lucide-react';
import type { CalculationResult } from '../../../lib/dose';
import { PATIENT } from '../../../lib/patient';

export interface SafetyStackProps {
  result: CalculationResult;
  /** When provided (e.g. Gym), use this for the over-max banner instead of result.exceedsMaxDose. */
  exceedsMaxDose?: boolean;
}

/**
 * Public Calculate safety banners (low / high glucose, high carbs, over max).
 * Keeps the existing alert-stack presentation — no private Lantus, IOB, or tray chrome.
 */
export function SafetyStack({ result, exceedsMaxDose }: SafetyStackProps) {
  const overMax = exceedsMaxDose ?? result.exceedsMaxDose;
  const show =
    result.isLowGlucose || result.isHighGlucose || result.isHighCarbs || overMax;

  if (!show) return null;

  return (
    <div className="alert-stack" role="region" aria-label="Safety notes">
      {result.isLowGlucose && (
        <div className="alert-banner alert-critical" role="alert">
          <AlertCircle size={24} aria-hidden="true" />
          <div>
            <h4>Glucose is low ({result.glucose} mg/dL)</h4>
            <p>
              Halfstep does not suggest insulin at or below {PATIENT.lowGlucoseMgDl} mg/dL.
              Follow your hypoglycemia plan from your care team.
            </p>
          </div>
        </div>
      )}

      {result.isHighGlucose && (
        <div className="alert-banner alert-warning" role="alert">
          <AlertTriangle size={24} aria-hidden="true" />
          <div>
            <h4>Unusually high glucose ({result.glucose} mg/dL)</h4>
            <p>
              Confirm the meter or CGM reading. When glucose is this high, follow your care
              team plan for high glucose and ketone checks.
            </p>
          </div>
        </div>
      )}

      {result.isHighCarbs && (
        <div className="alert-banner alert-caution" role="alert">
          <Info size={24} aria-hidden="true" />
          <div>
            <h4>Large carb amount ({result.carbs} grams)</h4>
            <p>
              That is above the {PATIENT.highCarbsGrams} g check gate in this build. Confirm
              the carb count.
            </p>
          </div>
        </div>
      )}

      {overMax && !result.isLowGlucose && (
        <div className="alert-banner alert-warning" role="alert">
          <Gauge size={24} aria-hidden="true" />
          <div>
            <h4>Above locked maximum ({PATIENT.maxDoseUnits} units)</h4>
            <p>
              The half-unit math is above this build’s locked maximum. Confirm the glucose and
              carb numbers.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
