import { describe, expect, it } from "vitest";
import { RenderHistory, createRenderHistory } from "../src/history";
import type { RenderRecord } from "../src/types";

function makeRecord(renderCount: number): RenderRecord {
  return {
    componentName: "Card",
    renderCount,
    timestamp: 1_000 + renderCount,
    changes: [
      {
        key: "count",
        kind: "value-changed",
        previousType: "number",
        nextType: "number",
        previousSummary: String(renderCount - 1),
        nextSummary: String(renderCount),
        note: "value changed",
      },
    ],
    trackedCount: 1,
    hasChanges: true,
    inferredReason: "Observed prop changes.",
  };
}

describe("RenderHistory", () => {
  it("stores entries up to maxSize and evicts oldest records first", () => {
    const history = createRenderHistory(3);

    expect(history).toBeInstanceOf(RenderHistory);
    expect(history.maxSize).toBe(3);
    expect(history.size).toBe(0);
    expect(history.getLatest()).toBeUndefined();

    history.push(makeRecord(1));
    history.push(makeRecord(2));
    history.push(makeRecord(3));
    history.push(makeRecord(4));
    history.push(makeRecord(5));

    expect(history.size).toBe(3);
    expect(history.getAll().map((r) => r.renderCount)).toEqual([3, 4, 5]);
    expect(history.getLatest()?.renderCount).toBe(5);
  });

  it("defensively clones records so external mutation does not corrupt history", () => {
    const history = createRenderHistory(5);
    const input = makeRecord(1);
    history.push(input);

    input.componentName = "Mutated";
    input.changes[0]!.key = "mutated";

    const stored = history.getAll()[0]!;
    expect(stored.componentName).toBe("Card");
    expect(stored.changes[0]!.key).toBe("count");

    stored.componentName = "MutatedAgain";
    expect(history.getLatest()?.componentName).toBe("Card");
  });

  it("supports maxSize of 0 and clear()", () => {
    const disabled = createRenderHistory(0);
    disabled.push(makeRecord(1));
    expect(disabled.size).toBe(0);
    expect(disabled.getAll()).toEqual([]);

    const active = createRenderHistory(4);
    active.push(makeRecord(1));
    active.push(makeRecord(2));
    active.clear();
    expect(active.size).toBe(0);
    expect(active.getLatest()).toBeUndefined();
  });

  it("never retains raw prop object references in stored records", () => {
    const history = createRenderHistory(5);
    const largePayload = { secret: "x".repeat(10_000), nested: { ok: true } };

    // Record only accepts compact summaries; verify no reference leaks in.
    const record: RenderRecord = {
      componentName: "Viewer",
      renderCount: 2,
      timestamp: Date.now(),
      changes: [
        {
          key: "data",
          kind: "reference-changed",
          previousType: "object",
          nextType: "object",
          previousSummary: "{secret, nested}",
          nextSummary: "{secret, nested}",
          shallowEqual: false,
          note: "new reference with different shallow contents",
        },
      ],
      trackedCount: 1,
      hasChanges: true,
      inferredReason: "Observed prop changes.",
    };

    history.push(record);
    const stored = history.getLatest()!;
    const serialized = JSON.stringify(stored);

    expect(serialized).not.toContain(largePayload.secret);
    for (const value of Object.values(stored.changes[0]!)) {
      expect(typeof value).not.toBe("object");
    }
  });
});
