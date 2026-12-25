import type { PropChange, RenderRecord } from "./types";

export const DEFAULT_MAX_HISTORY = 20;

function cloneChange(change: PropChange): PropChange {
  const copy: PropChange = {
    key: change.key,
    kind: change.kind,
    previousType: change.previousType,
    nextType: change.nextType,
    previousSummary: change.previousSummary,
    nextSummary: change.nextSummary,
  };
  if (change.shallowEqual !== undefined) {
    copy.shallowEqual = change.shallowEqual;
  }
  if (change.note !== undefined) {
    copy.note = change.note;
  }
  return copy;
}

function cloneRecord(record: RenderRecord): RenderRecord {
  const copy: RenderRecord = {
    componentName: record.componentName,
    renderCount: record.renderCount,
    timestamp: record.timestamp,
    changes: record.changes.map(cloneChange),
    trackedCount: record.trackedCount,
    hasChanges: record.hasChanges,
    inferredReason: record.inferredReason,
  };
  if (record.strictModeNote !== undefined) {
    copy.strictModeNote = record.strictModeNote;
  }
  if (record.durationSinceLastRenderMs !== undefined) {
    copy.durationSinceLastRenderMs = record.durationSinceLastRenderMs;
  }
  return copy;
}

/**
 * Bounded FIFO ring buffer storing compact render diagnostic summaries.
 * Never stores raw prop object references, preventing memory leaks from
 * retaining large component object graphs.
 */
export class RenderHistory {
  readonly maxSize: number;
  private entries: RenderRecord[] = [];

  constructor(maxSize: number = DEFAULT_MAX_HISTORY) {
    this.maxSize = Number.isFinite(maxSize)
      ? Math.max(0, Math.floor(maxSize))
      : DEFAULT_MAX_HISTORY;
  }

  get size(): number {
    return this.entries.length;
  }

  push(record: RenderRecord): void {
    if (this.maxSize === 0) {
      return;
    }
    this.entries.push(cloneRecord(record));
    if (this.entries.length > this.maxSize) {
      this.entries.splice(0, this.entries.length - this.maxSize);
    }
  }

  getAll(): RenderRecord[] {
    return this.entries.map(cloneRecord);
  }

  getLatest(): RenderRecord | undefined {
    const latest = this.entries[this.entries.length - 1];
    return latest ? cloneRecord(latest) : undefined;
  }

  clear(): void {
    this.entries = [];
  }
}

export function createRenderHistory(
  maxSize: number = DEFAULT_MAX_HISTORY,
): RenderHistory {
  return new RenderHistory(maxSize);
}
