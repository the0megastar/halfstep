import React, { useEffect, useMemo, useState } from 'react';
import { calculate, type CalculationResult } from '../../lib/dose';
import { PATIENT } from '../../lib/patient';
import {
  DEFAULT_DOSE_SETTING,
  settingCarbRatio,
  settingDose,
  settingLabel,
  type DoseSetting,
} from '../../lib/doseSetting';
import { buildSafetyRows, type SafetyAction } from '../../lib/safetyStack';
import { createInjection, generateUUID } from '../../lib/injections';
import { saveInjection } from '../../lib/storage';
import { CalculatorInputs } from '../features/calculator/CalculatorInputs';
import { DoseResult } from '../features/calculator/DoseResult';
import { DoseBreakdown } from '../features/calculator/DoseBreakdown';
import { ClinicalFormula } from '../features/calculator/ClinicalFormula';
import { SafetyStack } from '../features/calculator/SafetyStack';
import { PageHeader } from '../components/ui/PageHeader';

export interface CalculatorPageProps {
  /** Fired after a dose is saved on this page (stays on Calculate). */
  onDoseLogged?: () => void;
  onResultChange?: (result: CalculationResult) => void;
}

export function CalculatorPage({ onDoseLogged, onResultChange }: CalculatorPageProps) {
  const [glucose, setGlucose] = useState('');
  const [carbs, setCarbs] = useState('');
  const [doseSetting, setDoseSetting] = useState<DoseSetting>(DEFAULT_DOSE_SETTING);
  const [pendingDose, setPendingDose] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [justLogged, setJustLogged] = useState(false);

  const activeCarbRatio = settingCarbRatio(doseSetting);
  const result: CalculationResult = calculate(glucose, carbs, activeCarbRatio);
  const settingResult = settingDose(result, doseSetting);
  const overMax = settingResult?.exceedsMaxDose ?? false;
  const shownDose =
    result.isLowGlucose || overMax || !settingResult ? null : settingResult.dose;
  const safetyRows = useMemo(
    () =>
      buildSafetyRows({
        result,
        dose: shownDose,
        doseSetting,
        carbRatio: activeCarbRatio,
      }),
    [
      result.isLowGlucose,
      result.isHighGlucose,
      result.isHighCarbs,
      result.glucose,
      result.carbs,
      result.total,
      result.exceedsMaxDose,
      shownDose,
      doseSetting,
      activeCarbRatio,
      overMax,
    ],
  );
  const glucoseError = glucose.trim() !== '' && result.glucose === null;
  const carbsError = carbs.trim() !== '' && result.carbs === null;

  const focusField = (id: string) => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (!el) return;
    el.focus();
    el.select();
  };

  const handleSafetyAction = (action: SafetyAction) => {
    if (action.kind === 'editGlucose') focusField('input-glucose');
    else if (action.kind === 'editCarbs') focusField('input-carbs');
    // useDose is advisory on public Calculate (no dose stepper); ignore for now.
  };

  const handleClear = () => {
    setGlucose('');
    setCarbs('');
    setJustLogged(false);
  };

  useEffect(() => {
    onResultChange?.(result);
  }, [result.total, result.rounding?.rounded, result.isLowGlucose]);

  useEffect(() => {
    const open = pendingDose != null;
    document.body.classList.toggle('confirm-dialog-open', open);
    return () => document.body.classList.remove('confirm-dialog-open');
  }, [pendingDose]);

  const requestRecord = (dose: number) => {
    setSaveError(null);
    setJustLogged(false);
    setPendingDose(dose);
  };

  const cancelRecord = () => {
    if (saving) return;
    setPendingDose(null);
    setSaveError(null);
  };

  const confirmRecord = async () => {
    if (pendingDose == null || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const glucoseRaw = glucose.trim();
      const carbsRaw = carbs.trim();
      const glucoseMgDl = glucoseRaw === '' ? null : Number(glucoseRaw);
      const carbsGrams = carbsRaw === '' ? null : Number(carbsRaw);
      const record = createInjection(generateUUID(), {
        units: pendingDose,
        administeredAt: new Date().toISOString(),
        glucoseMgDl:
          glucoseMgDl !== null && Number.isFinite(glucoseMgDl) ? glucoseMgDl : null,
        carbsGrams: carbsGrams !== null && Number.isFinite(carbsGrams) ? carbsGrams : null,
        carbRatio: activeCarbRatio,
      });
      await saveInjection(record);
      setPendingDose(null);
      setJustLogged(true);
      onDoseLogged?.();
    } catch (e) {
      setSaveError((e as Error).message || 'Could not save this dose.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="calculator-page">
      <PageHeader
        title={
          <>
            {PATIENT.name}
            <span className="page-header-accent">.</span>
          </>
        }
        intro="Double-check insulin math with clear, step-by-step arithmetic."
      />

      {justLogged && (
        <p className="local-notice text-copy-13" role="status">
          Dose logged on this device. It appears in History and IOB.
        </p>
      )}

      <SafetyStack rows={safetyRows} onAction={handleSafetyAction} />

      <div className="calculator-layout">
        <CalculatorInputs
          glucose={glucose}
          carbs={carbs}
          onGlucoseChange={setGlucose}
          onCarbsChange={setCarbs}
          onClear={handleClear}
          glucoseError={glucoseError}
          carbsError={carbsError}
          doseSetting={doseSetting}
          onDoseSettingChange={setDoseSetting}
        />

        <DoseResult
          result={result}
          onRecordDose={requestRecord}
          carbRatio={activeCarbRatio}
          settingResult={settingResult}
          overMax={overMax}
        >
          <DoseBreakdown
            result={result}
            carbRatio={activeCarbRatio}
            doseSetting={doseSetting}
            settingResult={settingResult}
            overMax={overMax}
          />
        </DoseResult>
      </div>

      <ClinicalFormula result={result} carbRatio={activeCarbRatio} />

      <footer className="footer-disclaimer">
        <p>
          <strong>Safety Notice:</strong> Halfstep is a math helper for learning and checking
          insulin arithmetic. It is not a medical device and does not replace your care team,
          your meter or CGM, or on-label device instructions. Always verify glucose and dose
          decisions with your own plan before acting.
        </p>
        <p>
          Entries stay on this device. Halfstep does not sync dose history to the cloud. You are
          responsible for what you enter and what insulin is given.
        </p>
      </footer>

      {pendingDose != null && (
        <div
          className="confirm-dialog-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) cancelRecord();
          }}
        >
          <div
            className="confirm-dialog card-surface"
            role="dialog"
            aria-modal="true"
            aria-labelledby="log-dose-title"
          >
            <h2 id="log-dose-title" className="text-heading-16">
              Log this dose?
            </h2>
            <dl className="confirm-review confirm-review--dialog">
              <div className="confirm-row">
                <dt>Dose</dt>
                <dd>
                  {pendingDose.toFixed(1)} units {PATIENT.insulinName}
                </dd>
              </div>
              <div className="confirm-row">
                <dt>Setting</dt>
                <dd>{settingLabel(doseSetting)}</dd>
              </div>
              <div className="confirm-row">
                <dt>Glucose</dt>
                <dd>{glucose.trim() ? `${glucose.trim()} mg/dL` : '—'}</dd>
              </div>
              <div className="confirm-row">
                <dt>Carbs</dt>
                <dd>{carbs.trim() ? `${carbs.trim()} g` : '—'}</dd>
              </div>
            </dl>
            <p className="text-copy-13 confirm-note">
              Saves on this device with the current time.
            </p>
            {saveError && (
              <p className="history-error" role="alert">
                {saveError}
              </p>
            )}
            <div className="confirm-dialog-actions"><button
                type="button"
                className="btn-ghost"
                onClick={cancelRecord}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void confirmRecord()}
                disabled={saving}
              >
                {saving ? 'Saving…' : 'Log'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
