import type { Copy } from '../../../lib/safetyStack';

/**
 * Full text with an optional narrow fallback. The swap is a container query on the
 * nearest `.copy-container`; nothing is truncated or measured in JS.
 */
export function CopyText({ copy }: { copy: Copy }) {
  if (!copy.short || copy.short === copy.text) return <>{copy.text}</>;
  return (
    <>
      <span className="copy-full">{copy.text}</span>
      <span className="copy-short">{copy.short}</span>
    </>
  );
}
