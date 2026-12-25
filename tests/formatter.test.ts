import { describe, expect, it } from "vitest";
import { formatRenderReport } from "../src/formatter";
import type { RenderRecord } from "../src/types";

describe("formatRenderReport", () => {
  it("formats a report with mixed prop changes, timing, and Strict Mode note", () => {
    const record: RenderRecord = {
      componentName: "ProfileCard",
      renderCount: 3,
      timestamp: 1_500,
      durationSinceLastRenderMs: 12,
      trackedCount: 4,
      hasChanges: true,
      changes: [
        {
          key: "count",
          kind: "value-changed",
          previousType: "number",
          nextType: "number",
          previousSummary: "1",
          nextSummary: "2",
          note: "value changed",
        },
        {
          key: "style",
          kind: "reference-changed",
          previousType: "object",
          nextType: "object",
          previousSummary: "{color}",
          nextSummary: "{color}",
          shallowEqual: true,
          note: "new object reference with shallowly equal properties",
        },
        {
          key: "badge",
          kind: "added",
          previousType: "undefined",
          nextType: "string",
          previousSummary: "(absent)",
          nextSummary: '"new"',
          note: "prop was added",
        },
        {
          key: "legacy",
          kind: "removed",
          previousType: "boolean",
          nextType: "undefined",
          previousSummary: "true",
          nextSummary: "(absent)",
          note: "prop was removed",
        },
      ],
      inferredReason:
        "Observed prop changes. React does not expose a universal public API for exact render causes.",
      strictModeNote:
        "Multiple render invocations occurred before commit (commonly caused by React Strict Mode).",
    };

    const output = formatRenderReport(record);

    expect(output).toContain("[why-render] ProfileCard rendered (#3) (+12ms)");
    expect(output).toContain("Observed prop changes (4 of 4 tracked):");
    expect(output).toContain("~ count: 1 -> 2 [value-changed]");
    expect(output).toContain(
      "~ style: {color} -> {color} [reference-changed, shallowly equal]",
    );
    expect(output).toContain('+ badge: "new" [added]');
    expect(output).toContain("- legacy: true [removed]");
    expect(output).toContain("Note: Observed prop changes.");
    expect(output).toContain("Strict Mode: Multiple render invocations");
  });

  it("formats a report when no tracked props changed", () => {
    const record: RenderRecord = {
      componentName: "Clock",
      renderCount: 2,
      timestamp: 2_000,
      trackedCount: 2,
      hasChanges: false,
      changes: [],
      inferredReason:
        "No tracked prop changes observed. Likely caused by internal state, context, parent re-render, or external store update.",
    };

    const output = formatRenderReport(record);

    expect(output).toContain("[why-render] Clock rendered (#2)");
    expect(output).toContain("No tracked prop changes observed (2 tracked).");
    expect(output).toContain("internal state, context");
    expect(output).not.toContain("Strict Mode:");
  });
});
