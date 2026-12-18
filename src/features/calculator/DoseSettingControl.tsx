import {
  DOSE_SETTING_OPTIONS,
  type DoseSetting,
} from '../../../lib/doseSetting';

export interface DoseSettingControlProps {
  value: DoseSetting;
  onChange: (setting: DoseSetting) => void;
  /** Optional visible label id; falls back to aria-label="Dose Setting". */
  labelledBy?: string;
}

/** Full-width Home / School / Gym segmented control on Calculate. */
export function DoseSettingControl({ value, onChange, labelledBy }: DoseSettingControlProps) {
  return (
    <div className="dose-setting-row">
      <div
        className="dose-setting-segmented"
        role="radiogroup"
        aria-label={labelledBy ? undefined : 'Dose Setting'}
        aria-labelledby={labelledBy}
      >
        {DOSE_SETTING_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            className={`dose-setting-segment${value === option.value ? ' is-selected' : ''}`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
