import type { PropChange, RenderRecord } from "./types";

function formatChangeLine(change: PropChange): string {
  switch (change.kind) {
    case "added":
      return `  + ${change.key}: ${change.nextSummary} [added]`;
    case "removed":
      return `  - ${change.key}: ${change.previousSummary} [removed]`;
    case "reference-changed": {
      const detail =
        change.shallowEqual === true
          ? "reference-changed, shallowly equal"
          : "reference-changed";
      const note =
        change.note && change.note !== "new reference"
          ? ` — ${change.note}`
          : "";
      return `  ~ ${change.key}: ${change.previousSummary} -> ${change.nextSummary} [${detail}]${note}`;
    }
    case "value-changed": {
      const extraNote =
        change.note && change.note !== "value changed"
          ? ` — ${change.note}`
          : "";
      return `  ~ ${change.key}: ${change.previousSummary} -> ${change.nextSummary} [value-changed]${extraNote}`;
    }
  }
}

/**
 * Formats a `RenderRecord` into a concise, readable diagnostic report suitable
 * for browser devtools, Node logs, or custom loggers.
 */
export function formatRenderReport(entry: RenderRecord): string {
  const timing =
    entry.durationSinceLastRenderMs !== undefined
      ? ` (+${entry.durationSinceLastRenderMs}ms)`
      : "";
  const lines: string[] = [
    `[why-render] ${entry.componentName} rendered (#${entry.renderCount})${timing}`,
  ];

  if (entry.changes.length === 0) {
    lines.push(
      `  No tracked prop changes observed (${entry.trackedCount} tracked).`,
    );
  } else {
    lines.push(
      `  Observed prop changes (${entry.changes.length} of ${entry.trackedCount} tracked):`,
    );
    for (let i = 0; i < entry.changes.length; i += 1) {
      lines.push(formatChangeLine(entry.changes[i]!));
    }
  }

  lines.push(`  Note: ${entry.inferredReason}`);

  if (entry.strictModeNote) {
    lines.push(`  Strict Mode: ${entry.strictModeNote}`);
  }

  return lines.join("\n");
}

/**
 * Default console logger using collapsed console groups when available.
 */
export function defaultLogger(message: string, entry: RenderRecord): void {
  if (typeof console === "undefined") {
    return;
  }
  const lines = message.split("\n");
  const header = lines[0] ?? `[why-render] ${entry.componentName}`;
  const body = lines.slice(1).join("\n");

  if (
    typeof console.groupCollapsed === "function" &&
    typeof console.groupEnd === "function"
  ) {
    console.groupCollapsed(header);
    if (body) {
      console.log(body);
    }
    console.groupEnd();
    return;
  }

  if (typeof console.log === "function") {
    console.log(message);
  }
}
