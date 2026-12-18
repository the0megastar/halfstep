import type { KeyboardEvent } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Id of the visible label for the group, or an accessible name when there is none. */
  labelledBy?: string;
  label?: string;
  /** Size segments to their labels for inline use. */
  compact?: boolean;
}

/** Shared segmented control (radio group). Styles live in styles/layout.css. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  labelledBy,
  label,
  compact = false,
}: SegmentedControlProps<T>) {
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        nextIndex = (index + 1) % options.length;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        nextIndex = (index - 1 + options.length) % options.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = options.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    onChange(options[nextIndex].value);
    event.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="radio"]')
      .item(nextIndex)
      .focus();
  };

  return (
    <div
      className={`theme-segmented${compact ? ' theme-segmented--compact' : ''}`}
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-label={label}
    >
      {options.map((opt, index) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={value === opt.value}
          tabIndex={value === opt.value ? 0 : -1}
          className={`theme-segment${value === opt.value ? ' is-selected' : ''}`}
          onClick={() => onChange(opt.value)}
          onKeyDown={(event) => handleKeyDown(event, index)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
