import type { ReactNode } from 'react';
import { ClipboardPen } from 'lucide-react';
import { formatTeachingAmount, unitWord, type CalculationResult } from '../../../lib/dose';
import { estimateGlucoseAfterDose, formatEstimatedGlucose } from '../../../lib/estimate';
import type { SettingDose } from '../../../lib/doseSetting';
import { PATIENT } from '../../../lib/patient';
import { doseHero } from './doseHero';

export interface DoseResultProps {
  result: CalculationResult;
  onRecordDose?: (dose: number) => void;
  children?: ReactNode;
  carbRatio?: number;
  /** Final dose after Home / School / Gym setting (null when no dose). */
  settingResult?: SettingDose | null;
  /** True when the final setting dose is over the locked maximum. */
  overMax?: boolean;
}

export function DoseResult({
  result,
  onRecordDose,
  children,
  carbRatio,
  settingResult = null,
  overMax = false,
}: DoseResultProps) {
  const hasDose = result.total !== null && result.rounding !== null;
  const calculated =
    hasDose && !overMax && !result.isLowGlucose
      ? (settingResult ? settingResult.dose : result.rounding!.rounded)
      : null;
  const beforeRounding = settingResult ? settingResult.unrounded : result.total;
  // Low glucose uses the dash (not "NO DOSE"); over-max also uses the dash.
  const hero = result.isLowGlucose
    ? ({ kind: 'noDose' } as const)
    : doseHero({
        hasDose,
        overMax,
        noDose: false,
        shownDose: calculated,
      });
  const shownDose = hero.kind === 'dose' ? hero.dose : null;
  const canRecord =
    shownDose !== null && !result.isLowGlucose && !overMax && shownDose > 0;
  const estimate = estimateGlucoseAfterDose({
    glucose: result.glucose,
    carbs: result.carbs,
    doseUnits: shownDose,
    carbRatio,
  });

  const handleRecord = () => {
    if (canRecord && onRecordDose && shownDose !== null) {
      onRecordDose(shownDose);
    }
  };

  return (
    <section className="card-surface result-panel" aria-labelledby="result-heading">
      <div className="card-header">
        <div>
          <span className="step-tag text-label-12">Step 2</span>
          <h2 id="result-heading" className="text-heading-20">
            Calculated Dose
          </h2>
        </div>
        <button
          type="button"
          className={`icon-badge-btn ${canRecord ? 'active' : ''}`}
          disabled={!canRecord}
          aria-disabled={!canRecord}
          onClick={handleRecord}
          title={
            canRecord
              ? `Log ${shownDose} ${unitWord(shownDose)} given`
              : 'Calculate a dose to log'
          }
          aria-label={
            canRecord
              ? `Log ${shownDose} ${unitWord(shownDose)} given`
              : 'Calculate a dose to log'
          }
        >
          <ClipboardPen size={18} strokeWidth={canRecord ? 2.25 : 1.75} />
        </button>
      </div>

      <div className="dose-with-estimate">
        <div className="hero-dose-container">
          {hero.kind === 'noDose' ? (
            <div className="dose-callout is-empty">
              <div className="dose-number-row">
                <span className="dose-number-value">
                  <span className="hero-dose-number dose-dash" aria-hidden="true" />
                  <span className="sr-only">
                    No dose shown. Glucose is at or below {PATIENT.lowGlucoseMgDl} mg/dL.
                  </span>
                </span>
              </div>
              <div className="dose-sublabel text-copy-14">
                Low glucose · Follow your hypoglycemia plan
              </div>
            </div>
          ) : hero.kind === 'overMax' ? (
            <div className="dose-callout is-empty">
              <div className="dose-number-row">
                <span className="dose-number-value">
                  <span className="hero-dose-number dose-dash" aria-hidden="true" />
                  <span className="sr-only">
                    No dose shown. The math is over the {PATIENT.maxDoseUnits} unit maximum.
                  </span>
                </span>
              </div>
              <div className="dose-sublabel text-copy-14">
                Above locked maximum · Confirm the glucose and carb numbers
              </div>
            </div>
          ) : hero.kind === 'dose' ? (
            <div className="dose-callout">
              <div className="dose-number-row">
                <span className="hero-dose-number">{hero.dose.toFixed(1)}</span>
                <span className="hero-dose-unit text-heading-20">
                  {unitWord(hero.dose)}
                </span>
              </div>
              <div className="dose-meta-row">
                <span className="exact-text text-copy-13">
                  Before rounding: <strong>{formatTeachingAmount(beforeRounding)}</strong>
                </span>
              </div>
            </div>
          ) : (
            <div className="dose-callout is-empty">
              <div className="dose-number-row">
                <span className="dose-number-value">
                  <span className="hero-dose-number dose-dash" aria-hidden="true" />
                  <span className="sr-only">No dose yet</span>
                </span>
              </div>
              <div className="dose-sublabel text-copy-14">Glucose and carbs produce a dose here</div>
            </div>
          )}
        </div>

        <div className="dose-estimate-separator" aria-hidden="true" />

        <div className="estimate-panel" aria-live="polite">
          <div className="estimate-main">
            <div className="estimate-label text-heading-14">Estimated Glucose After Dose</div>
            <div className="estimate-value text-heading-20">
              {estimate.complete ? (
                <>
                  <strong>{formatEstimatedGlucose(estimate.estimatedGlucose)}</strong>
                  <span className="estimate-unit text-label-12">mg/dL</span>
                </>
              ) : (
                <strong className="dim">—</strong>
              )}
            </div>
          </div>
          <p className="estimate-note text-copy-13">
            Uses carb ratio and ISF only. Does not include active IOB, absorption timing, or
            exercise.
          </p>
        </div>
      </div>

      {children}
    </section>
  );
}
