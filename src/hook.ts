import { useEffect, useRef } from "react";
import { compareProps, snapshotProps } from "./compare";
import { isDevelopment } from "./environment";
import { defaultLogger, formatRenderReport } from "./formatter";
import {
  DEFAULT_MAX_HISTORY,
  RenderHistory,
  createRenderHistory,
} from "./history";
import type { RenderRecord, WhyRenderOptions } from "./types";

const REASON_WITH_CHANGES =
  "Observed prop changes. React does not expose a universal public API for exact render causes; state, context, parent render, or external store updates may also have contributed.";

const REASON_NO_CHANGES =
  "No tracked prop changes observed. Likely caused by internal state, context, parent re-render, external store update, or an untracked prop (React does not expose a universal public API for exact render causes).";

const STRICT_MODE_NOTE =
  "Multiple render invocations occurred before commit (commonly caused by React Strict Mode double-rendering in development or interrupted concurrent renders).";

/**
 * Development-only diagnostic hook that compares observed prop changes between
 * committed renders using `Object.is` and emits reports after commit.
 *
 * Hook order is always stable and no state updates or DOM mutations occur.
 * Disabled automatically when `NODE_ENV === "production"` unless overridden.
 */
export function useWhyRender(
  name: string,
  props: Record<string, unknown>,
  options: WhyRenderOptions = {},
): void {
  const {
    ignore,
    include,
    enabled = isDevelopment(),
    logUnchanged = false,
    maxHistory = DEFAULT_MAX_HISTORY,
    logger,
    onRender,
    strictModeHint = true,
  } = options;

  const prevPropsRef = useRef<Record<string, unknown> | null>(null);
  const latestPropsRef = useRef<Record<string, unknown> | null>(null);
  const renderCountRef = useRef(0);
  const rendersSinceLastCommitRef = useRef(0);
  const lastCommitTimestampRef = useRef<number | null>(null);
  const pendingRecordRef = useRef<RenderRecord | null>(null);
  const historyRef = useRef<RenderHistory | null>(null);

  const optionsRef = useRef({
    enabled,
    logUnchanged,
    maxHistory,
    logger,
    onRender,
  });
  optionsRef.current = {
    enabled,
    logUnchanged,
    maxHistory,
    logger,
    onRender,
  };

  if (enabled) {
    renderCountRef.current += 1;
    rendersSinceLastCommitRef.current += 1;

    const currentSnapshot = snapshotProps(props);
    latestPropsRef.current = currentSnapshot;

    if (prevPropsRef.current !== null) {
      const comparison = compareProps(prevPropsRef.current, currentSnapshot, {
        ignore,
        include,
      });
      const timestamp = Date.now();
      const durationSinceLastRenderMs =
        lastCommitTimestampRef.current !== null
          ? Math.max(0, timestamp - lastCommitTimestampRef.current)
          : undefined;
      const hasChanges = comparison.changedCount > 0;

      const record: RenderRecord = {
        componentName: name,
        renderCount: renderCountRef.current,
        timestamp,
        changes: comparison.changes,
        trackedCount: comparison.trackedCount,
        hasChanges,
        inferredReason: hasChanges ? REASON_WITH_CHANGES : REASON_NO_CHANGES,
      };

      if (durationSinceLastRenderMs !== undefined) {
        record.durationSinceLastRenderMs = durationSinceLastRenderMs;
      }

      if (strictModeHint && rendersSinceLastCommitRef.current > 1) {
        record.strictModeNote = STRICT_MODE_NOTE;
      }

      pendingRecordRef.current = record;
    } else {
      pendingRecordRef.current = null;
    }
  } else {
    pendingRecordRef.current = null;
  }

  useEffect(() => {
    const currentOptions = optionsRef.current;
    if (!currentOptions.enabled) {
      pendingRecordRef.current = null;
      return;
    }

    if (latestPropsRef.current !== null) {
      prevPropsRef.current = latestPropsRef.current;
    }
    rendersSinceLastCommitRef.current = 0;

    const record = pendingRecordRef.current;
    pendingRecordRef.current = null;

    if (!record) {
      lastCommitTimestampRef.current = Date.now();
      return;
    }

    lastCommitTimestampRef.current = record.timestamp;

    const normalizedMaxHistory = Number.isFinite(currentOptions.maxHistory)
      ? Math.max(0, Math.floor(currentOptions.maxHistory))
      : DEFAULT_MAX_HISTORY;

    if (normalizedMaxHistory > 0) {
      if (
        historyRef.current === null ||
        historyRef.current.maxSize !== normalizedMaxHistory
      ) {
        const nextHistory = createRenderHistory(normalizedMaxHistory);
        if (historyRef.current !== null) {
          const existing = historyRef.current.getAll();
          for (let i = 0; i < existing.length; i += 1) {
            nextHistory.push(existing[i]!);
          }
        }
        historyRef.current = nextHistory;
      }
      historyRef.current.push(record);
    } else {
      historyRef.current = null;
    }

    if (!record.hasChanges && !currentOptions.logUnchanged) {
      return;
    }

    if (currentOptions.onRender) {
      currentOptions.onRender(record);
    }

    const message = formatRenderReport(record);
    const activeLogger = currentOptions.logger ?? defaultLogger;
    activeLogger(message, record);
  });
}
