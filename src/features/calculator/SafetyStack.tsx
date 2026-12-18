import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  CircleArrowDown,
  Droplet,
  Gauge,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import {
  announcementFor,
  announceKey,
  type SafetyAction,
  type SafetyKind,
  type SafetyRow,
  type SafetySeverity,
} from '../../../lib/safetyStack';
import { CopyText } from '../safety/CopyText';

/** One icon per warning meaning — matches the private suite Lucide set. */
export const SAFETY_ICONS: Record<SafetyKind, LucideIcon> = {
  lowGlucose: CircleArrowDown,
  lowEstimate: CircleArrowDown,
  iob: Droplet,
  max: Gauge,
  highGlucose: TriangleAlert,
  highCarbs: TriangleAlert,
};

const ALERT_CLASS: Record<SafetySeverity, string> = {
  danger: 'alert-critical',
  caution: 'alert-warning',
};

export interface SafetyStackProps {
  rows: SafetyRow[];
  onAction?: (action: SafetyAction) => void;
}

function useAnnouncements(rows: SafetyRow[]) {
  const [said, setSaid] = useState({ assertive: '', polite: '' });
  const prevRef = useRef<SafetyRow[]>([]);
  const key = rows.map(announceKey).join('|');
  useEffect(() => {
    const next = announcementFor(prevRef.current, rows);
    prevRef.current = rows;
    if (next.assertive || next.polite) setSaid(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return said;
}

/**
 * Public Calculate safety surface — private tray-pin look (not the old rounded alert boxes).
 * Omits Lantus / household / CGM-only rows.
 */
export function SafetyStack({ rows, onAction }: SafetyStackProps) {
  const [expanded, setExpanded] = useState(false);
  const said = useAnnouncements(rows);
  const hadRows = useRef(false);

  useEffect(() => {
    const has = rows.length > 0;
    if (has && !hadRows.current) setExpanded(true);
    hadRows.current = has;
    if (!has) setExpanded(false);
  }, [rows]);

  if (!rows.length) return null;

  const more = rows.length - 1;

  const act = (action: SafetyAction) => {
    setExpanded(false);
    onAction?.(action);
  };

  return (
    <>
      <div className="sr-only" aria-live="assertive">
        {said.assertive}
      </div>
      <div className="sr-only" aria-live="polite">
        {said.polite}
      </div>
      <div className="tray-pin-wrap" role="region" aria-label="Safety notes">
        {(expanded ? rows : rows.slice(0, 1)).map((row, i) => {
          const Icon = SAFETY_ICONS[row.kind];
          const head = (
            <>
              <Icon size={16} strokeWidth={2.25} aria-hidden="true" />
              <span className="tray-pin-text copy-container">
                <strong className="tray-pin-title">
                  <CopyText copy={i === 0 ? row.bar : row.title} />
                </strong>
                {i === 0 && more > 0 && <span className="tray-pin-more">+{more} more</span>}
              </span>
            </>
          );
          return (
            <div key={row.kind} className={`tray-pin ${ALERT_CLASS[row.severity]}`} data-kind={row.kind}>
              {i === 0 ? (
                <button
                  type="button"
                  className="tray-pin-head"
                  aria-expanded={expanded}
                  onClick={() => setExpanded((v) => !v)}
                >
                  {head}
                  <span className="sr-only">. Safety notes</span>
                  <ChevronDown className="tray-pin-chevron" size={18} strokeWidth={2.25} aria-hidden="true" />
                </button>
              ) : (
                <div className="tray-pin-head">{head}</div>
              )}
              {expanded && (row.detail || row.action) && (
                <div className="tray-card-text tray-pin-body">
                  {row.detail && <CopyText copy={row.detail} />}
                  {row.action && onAction && (
                    <div className="tray-card-actions">
                      <button
                        type="button"
                        className="tray-card-action"
                        onClick={() => act(row.action!)}
                      >
                        {row.action.label}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
