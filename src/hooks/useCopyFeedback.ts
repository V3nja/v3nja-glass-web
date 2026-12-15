import { useCallback, useEffect, useRef, useState } from 'react';

/** Tiny helper: `copied(key)` returns true briefly after `markCopied(key)`. */
export function useCopyFeedback(durationMs = 1600) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const markCopied = useCallback(
    (key: string) => {
      setCopiedKey(key);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopiedKey(null), durationMs);
    },
    [durationMs],
  );

  return { copiedKey, markCopied };
}
