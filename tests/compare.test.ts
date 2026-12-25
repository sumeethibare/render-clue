import { describe, expect, it } from "vitest";
import { compareProps } from "../src/compare";

describe("compareProps", () => {
  it("reports no changes when all tracked props are identical via Object.is", () => {
    const sharedObj = { id: 1 };
    const sharedFn = () => {};
    const result = compareProps(
      { count: 1, label: "ok", obj: sharedObj, fn: sharedFn, empty: NaN },
      { count: 1, label: "ok", obj: sharedObj, fn: sharedFn, empty: NaN },
    );

    expect(result.changedCount).toBe(0);
    expect(result.changes).toEqual([]);
    expect(result.trackedCount).toBe(5);
    expect(result.ignoredKeys).toEqual([]);
  });

  it("distinguishes +0 and -0 using Object.is", () => {
    const result = compareProps({ value: 0 }, { value: -0 });

    expect(result.changedCount).toBe(1);
    expect(result.changes[0]).toMatchObject({
      key: "value",
      kind: "value-changed",
      previousSummary: "0",
      nextSummary: "-0",
    });
    expect(result.changes[0]?.note).toContain("Object.is");
  });

  it("detects primitive value changes and type changes", () => {
    const result = compareProps(
      { count: 1, status: "idle", flag: false },
      { count: 2, status: 404, flag: true },
    );

    expect(result.changedCount).toBe(3);
    expect(result.changes.map((c) => c.key)).toEqual([
      "count",
      "flag",
      "status",
    ]);
    expect(result.changes[0]).toMatchObject({
      key: "count",
      kind: "value-changed",
      previousSummary: "1",
      nextSummary: "2",
    });
    expect(result.changes[2]).toMatchObject({
      key: "status",
      kind: "value-changed",
      previousType: "string",
      nextType: "number",
      note: "type changed from string to number",
    });
  });

  it("detects added and removed props", () => {
    const result = compareProps(
      { kept: true, removedProp: "bye" },
      { kept: true, addedProp: 42 },
    );

    expect(result.changedCount).toBe(2);
    expect(result.changes).toEqual([
      {
        key: "addedProp",
        kind: "added",
        previousType: "undefined",
        nextType: "number",
        previousSummary: "(absent)",
        nextSummary: "42",
        note: "prop was added",
      },
      {
        key: "removedProp",
        kind: "removed",
        previousType: "string",
        nextType: "undefined",
        previousSummary: '"bye"',
        nextSummary: "(absent)",
        note: "prop was removed",
      },
    ]);
  });

  it("classifies object, array, and function reference changes with shallowEqual metadata", () => {
    const result = compareProps(
      {
        sameShape: { color: "red", size: 12 },
        diffShape: { a: 1 },
        sameItems: [1, 2, 3],
        diffItems: [1, 2],
        onClick: function handleA() {},
      },
      {
        sameShape: { color: "red", size: 12 },
        diffShape: { a: 2 },
        sameItems: [1, 2, 3],
        diffItems: [1, 3],
        onClick: function handleB() {},
      },
    );

    expect(result.changedCount).toBe(5);
    const byKey = new Map(result.changes.map((c) => [c.key, c]));

    expect(byKey.get("sameShape")).toMatchObject({
      kind: "reference-changed",
      shallowEqual: true,
    });
    expect(byKey.get("diffShape")).toMatchObject({
      kind: "reference-changed",
      shallowEqual: false,
    });
    expect(byKey.get("sameItems")).toMatchObject({
      kind: "reference-changed",
      shallowEqual: true,
    });
    expect(byKey.get("diffItems")).toMatchObject({
      kind: "reference-changed",
      shallowEqual: false,
    });
    expect(byKey.get("onClick")).toMatchObject({
      kind: "reference-changed",
      previousSummary: "fn handleA()",
      nextSummary: "fn handleB()",
      note: "new function reference",
    });
    expect(byKey.get("onClick")?.shallowEqual).toBeUndefined();
  });

  it("respects ignore and include options", () => {
    const prev = { a: 1, b: 2, c: 3, d: 4 };
    const next = { a: 10, b: 20, c: 30, d: 40 };

    const ignored = compareProps(prev, next, { ignore: ["b", "d"] });
    expect(ignored.changes.map((c) => c.key)).toEqual(["a", "c"]);
    expect(ignored.trackedCount).toBe(2);
    expect(ignored.ignoredKeys).toEqual(["b", "d"]);

    const included = compareProps(prev, next, {
      include: ["a", "b"],
      ignore: ["b"],
    });
    expect(included.changes.map((c) => c.key)).toEqual(["a"]);
    expect(included.trackedCount).toBe(1);
    expect(included.ignoredKeys).toEqual(["b", "c", "d"]);
  });

  it("handles null-prototype objects and keys like constructor safely", () => {
    const prev = Object.create(null) as Record<string, unknown>;
    const next = Object.create(null) as Record<string, unknown>;
    prev["constructor"] = "a";
    next["constructor"] = "b";

    const result = compareProps(prev, next);
    expect(result.changedCount).toBe(1);
    expect(result.changes[0]).toMatchObject({
      key: "constructor",
      kind: "value-changed",
    });
  });

  it("does not falsely report Date, RegExp, Map, Set, or Error instances as shallowly equal", () => {
    const result = compareProps(
      {
        dateDiff: new Date(1),
        dateSameTime: new Date(1000),
        regexDiff: /abc/g,
        regexSame: /abc/i,
        mapDiff: new Map([["a", 1]]),
        setDiff: new Set([1]),
        errDiff: new Error("first"),
      },
      {
        dateDiff: new Date(2),
        dateSameTime: new Date(1000),
        regexDiff: /abc/i,
        regexSame: /abc/i,
        mapDiff: new Map([["a", 2]]),
        setDiff: new Set([2]),
        errDiff: new Error("second"),
      },
    );

    expect(result.changedCount).toBe(7);
    for (const change of result.changes) {
      expect(change.kind).toBe("reference-changed");
      expect(change.shallowEqual).not.toBe(true);
      expect(change.shallowEqual).toBeUndefined();
    }
  });

  it("handles nested null-prototype objects and __proto__ keys safely", () => {
    const prevNested = Object.create(null) as Record<string, unknown>;
    prevNested["toString"] = "one";
    const nextNested = Object.create(null) as Record<string, unknown>;
    nextNested["toString"] = "one";

    const diffNested = Object.create(null) as Record<string, unknown>;
    diffNested["hasOwnProperty"] = true;

    const prevProps = Object.create(null) as Record<string, unknown>;
    prevProps["nested"] = prevNested;
    prevProps["diff"] = prevNested;
    prevProps["__proto__"] = "a";

    const nextProps = Object.create(null) as Record<string, unknown>;
    nextProps["nested"] = nextNested;
    nextProps["diff"] = diffNested;
    nextProps["__proto__"] = "b";

    const result = compareProps(prevProps, nextProps);
    const byKey = new Map(result.changes.map((c) => [c.key, c]));

    expect(byKey.get("nested")?.shallowEqual).toBe(true);
    expect(byKey.get("diff")?.shallowEqual).toBe(false);
    expect(byKey.get("__proto__")).toMatchObject({
      kind: "value-changed",
      previousSummary: '"a"',
      nextSummary: '"b"',
    });
  });

  it("handles circular plain objects without overflowing the stack", () => {
    const a: Record<string, unknown> = { label: "node" };
    a["self"] = a;
    const b: Record<string, unknown> = { label: "node" };
    b["self"] = b;

    const c: Record<string, unknown> = { label: "shared" };
    const sharedTarget = { id: 1 };
    c["ref"] = sharedTarget;
    c["self"] = c;
    const d: Record<string, unknown> = { label: "shared" };
    d["ref"] = sharedTarget;
    d["self"] = c;

    const result = compareProps({ diffSelf: a, sameSelf: c }, { diffSelf: b, sameSelf: d });
    const byKey = new Map(result.changes.map((item) => [item.key, item]));

    expect(byKey.get("diffSelf")?.shallowEqual).toBe(false);
    expect(byKey.get("sameSelf")?.shallowEqual).toBe(true);
  });

  it("distinguishes sparse arrays from dense undefined arrays and different lengths", () => {
    // eslint-disable-next-line no-sparse-arrays
    const sparseA = [1, , 3];
    // eslint-disable-next-line no-sparse-arrays
    const sparseB = [1, , 3];
    const denseUndefined = [1, undefined, 3];

    const result = compareProps(
      {
        sparseVsDense: sparseA,
        sparseVsSparse: sparseA,
        diffLen: [1, 2],
      },
      {
        sparseVsDense: denseUndefined,
        sparseVsSparse: sparseB,
        diffLen: [1, 2, 3],
      },
    );

    const byKey = new Map(result.changes.map((c) => [c.key, c]));
    expect(byKey.get("sparseVsDense")?.shallowEqual).toBe(false);
    expect(byKey.get("sparseVsSparse")?.shallowEqual).toBe(true);
    expect(byKey.get("diffLen")?.shallowEqual).toBe(false);
  });

  it("detects own enumerable Symbol key differences in plain objects", () => {
    const shared = Symbol("shared");
    const uniqueA = Symbol("a");
    const uniqueB = Symbol("b");

    const result = compareProps(
      {
        sameSymDiffVal: { [shared]: 1 },
        diffSym: { [uniqueA]: 1 },
        sameSymSameVal: { [shared]: 42 },
      },
      {
        sameSymDiffVal: { [shared]: 2 },
        diffSym: { [uniqueB]: 1 },
        sameSymSameVal: { [shared]: 42 },
      },
    );

    const byKey = new Map(result.changes.map((c) => [c.key, c]));
    expect(byKey.get("sameSymDiffVal")?.shallowEqual).toBe(false);
    expect(byKey.get("diffSym")?.shallowEqual).toBe(false);
    expect(byKey.get("sameSymSameVal")?.shallowEqual).toBe(true);
    expect(byKey.get("sameSymSameVal")?.previousSummary).toContain("Symbol(shared)");
  });

  it("handles throwing getters and exotic forged Date prototypes safely", () => {
    const prevThrowing = {
      get unstable() {
        throw new Error("boom");
      },
      get sameBoom() {
        throw new Error("same");
      },
      nested: {
        get bad() {
          throw new Error("nested boom");
        },
      },
      fakeDate: Object.create(Date.prototype) as unknown,
    };
    const nextThrowing = {
      unstable: "ok",
      get sameBoom() {
        throw new Error("same");
      },
      nested: {
        get bad() {
          throw new Error("nested boom");
        },
      },
      fakeDate: Object.create(Date.prototype) as unknown,
    };

    const result = compareProps(prevThrowing, nextThrowing);
    const byKey = new Map(result.changes.map((c) => [c.key, c]));

    expect(byKey.get("unstable")).toMatchObject({
      kind: "value-changed",
      previousType: "unreadable",
      nextType: "string",
      note: "property getter threw while reading",
    });
    expect(byKey.has("sameBoom")).toBe(false);
    expect(byKey.get("nested")?.shallowEqual).toBeUndefined();
    expect(byKey.get("fakeDate")?.previousSummary).toBe("[Object]");
  });
});
