import {
  DOSE_SETTING_OPTIONS,
  type DoseSetting,
} from '../../../lib/doseSetting';
import { SegmentedControl } from '../../components/ui/SegmentedControl';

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
      <SegmentedControl
        options={DOSE_SETTING_OPTIONS}
        value={value}
        onChange={onChange}
        labelledBy={labelledBy}
        label={labelledBy ? undefined : 'Dose Setting'}
      />
    </div>
  );
}
