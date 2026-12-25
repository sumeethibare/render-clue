// @vitest-environment happy-dom
import React, { StrictMode, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRenderHistory, isDevelopment, useWhyRender } from "../src";
import type { RenderRecord, WhyRenderOptions } from "../src";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe("useWhyRender", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  function renderComponent(element: React.ReactElement): void {
    act(() => {
      root.render(element);
    });
  }

  it("does not emit on initial mount or unchanged re-renders by default", () => {
    const logger = vi.fn();
    const onRender = vi.fn();

    function Counter(props: { count: number }) {
      useWhyRender("Counter", props, { logger, onRender });
      return <span>{props.count}</span>;
    }

    renderComponent(<Counter count={1} />);
    expect(logger).not.toHaveBeenCalled();
    expect(onRender).not.toHaveBeenCalled();

    renderComponent(<Counter count={1} />);
    expect(logger).not.toHaveBeenCalled();
    expect(onRender).not.toHaveBeenCalled();
  });

  it("emits unchanged renders when logUnchanged is true", () => {
    const entries: RenderRecord[] = [];
    const logger = vi.fn();

    function Badge(props: { label: string }) {
      useWhyRender("Badge", props, {
        logUnchanged: true,
        logger,
        onRender: (entry) => entries.push(entry),
      });
      return <span>{props.label}</span>;
    }

    renderComponent(<Badge label="hi" />);
    expect(entries).toHaveLength(0);

    renderComponent(<Badge label="hi" />);
    expect(entries).toHaveLength(1);
    expect(logger).toHaveBeenCalledTimes(1);
    expect(entries[0]?.hasChanges).toBe(false);
    expect(entries[0]?.changes).toEqual([]);
    expect(entries[0]?.inferredReason).toContain("internal state");
  });

  it("reports primitive, reference, added, and removed prop changes after commit", () => {
    const reports: Array<{ message: string; entry: RenderRecord }> = [];
    const phaseLog: string[] = [];

    function Panel(props: Record<string, unknown>) {
      phaseLog.push("render");
      useWhyRender("Panel", props, {
        logger: (message, entry) => {
          phaseLog.push("logger");
          reports.push({ message, entry });
        },
      });
      return <div>{String(props["count"])}</div>;
    }

    renderComponent(
      <Panel count={0} style={{ color: "red" }} legacy="old" />,
    );
    expect(reports).toHaveLength(0);

    renderComponent(
      <Panel count={1} style={{ color: "red" }} extra={true} />,
    );

    expect(phaseLog).toEqual(["render", "render", "logger"]);
    expect(reports).toHaveLength(1);

    const { message, entry } = reports[0]!;
    expect(entry.componentName).toBe("Panel");
    expect(entry.renderCount).toBe(2);
    expect(entry.hasChanges).toBe(true);
    expect(entry.changes.map((c) => [c.key, c.kind])).toEqual([
      ["count", "value-changed"],
      ["extra", "added"],
      ["legacy", "removed"],
      ["style", "reference-changed"],
    ]);
    expect(entry.changes[3]?.shallowEqual).toBe(true);
    expect(message).toContain("[why-render] Panel rendered (#2)");
  });

  it("respects ignore and include options", () => {
    const entries: RenderRecord[] = [];

    function Item(props: { a: number; b: number; c: number }) {
      useWhyRender("Item", props, {
        ignore: ["b"],
        include: ["a", "b"],
        logger: () => {},
        onRender: (entry) => entries.push(entry),
      });
      return <span>{props.a}</span>;
    }

    renderComponent(<Item a={1} b={1} c={1} />);
    renderComponent(<Item a={2} b={2} c={2} />);

    expect(entries).toHaveLength(1);
    expect(entries[0]?.changes.map((c) => c.key)).toEqual(["a"]);
    expect(entries[0]?.trackedCount).toBe(1);
  });

  it("preserves prop change detection and adds a Strict Mode note under React.StrictMode", () => {
    const entries: RenderRecord[] = [];
    const logger = vi.fn();

    function StrictCounter(props: { count: number }) {
      useWhyRender("StrictCounter", props, {
        logger,
        onRender: (entry) => entries.push(entry),
      });
      return <span>{props.count}</span>;
    }

    renderComponent(
      <StrictMode>
        <StrictCounter count={0} />
      </StrictMode>,
    );
    expect(entries).toHaveLength(0);

    renderComponent(
      <StrictMode>
        <StrictCounter count={1} />
      </StrictMode>,
    );

    expect(entries).toHaveLength(1);
    expect(logger).toHaveBeenCalledTimes(1);
    expect(entries[0]?.changes[0]).toMatchObject({
      key: "count",
      kind: "value-changed",
      previousSummary: "0",
      nextSummary: "1",
    });
    expect(entries[0]?.strictModeNote).toContain("Strict Mode");
  });

  it("omits Strict Mode note when strictModeHint is false", () => {
    const entries: RenderRecord[] = [];

    function StrictCounter(props: { count: number }) {
      useWhyRender("StrictCounter", props, {
        strictModeHint: false,
        logger: () => {},
        onRender: (entry) => entries.push(entry),
      });
      return <span>{props.count}</span>;
    }

    renderComponent(
      <StrictMode>
        <StrictCounter count={0} />
      </StrictMode>,
    );
    renderComponent(
      <StrictMode>
        <StrictCounter count={1} />
      </StrictMode>,
    );

    expect(entries).toHaveLength(1);
    expect(entries[0]?.strictModeNote).toBeUndefined();
  });

  it("disables diagnostics automatically when NODE_ENV is production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isDevelopment()).toBe(false);

    const logger = vi.fn();
    const onRender = vi.fn();
    const consoleGroup = vi
      .spyOn(console, "groupCollapsed")
      .mockImplementation(() => {});
    const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});

    function ProdComp(props: { count: number }) {
      useWhyRender("ProdComp", props, { logger, onRender });
      return <span>{props.count}</span>;
    }

    renderComponent(<ProdComp count={1} />);
    renderComponent(<ProdComp count={2} />);

    expect(logger).not.toHaveBeenCalled();
    expect(onRender).not.toHaveBeenCalled();
    expect(consoleGroup).not.toHaveBeenCalled();
    expect(consoleLog).not.toHaveBeenCalled();
  });

  it("keeps independent histories across multiple component instances and bounds retention", () => {
    const historyA = createRenderHistory(2);
    const historyB = createRenderHistory(2);

    function Row(props: {
      name: string;
      value: number;
      options: WhyRenderOptions;
    }) {
      useWhyRender(props.name, { value: props.value }, props.options);
      return <li>{props.value}</li>;
    }

    const optsA: WhyRenderOptions = {
      logger: () => {},
      onRender: (entry) => historyA.push(entry),
    };
    const optsB: WhyRenderOptions = {
      logger: () => {},
      onRender: (entry) => historyB.push(entry),
    };

    renderComponent(
      <ul>
        <Row key="a" name="RowA" value={0} options={optsA} />
        <Row key="b" name="RowB" value={10} options={optsB} />
      </ul>,
    );
    renderComponent(
      <ul>
        <Row key="a" name="RowA" value={1} options={optsA} />
        <Row key="b" name="RowB" value={10} options={optsB} />
      </ul>,
    );
    renderComponent(
      <ul>
        <Row key="a" name="RowA" value={2} options={optsA} />
        <Row key="b" name="RowB" value={11} options={optsB} />
      </ul>,
    );
    renderComponent(
      <ul>
        <Row key="a" name="RowA" value={3} options={optsA} />
        <Row key="b" name="RowB" value={11} options={optsB} />
      </ul>,
    );

    expect(historyA.size).toBe(2);
    expect(historyA.getAll().map((r) => r.changes[0]?.nextSummary)).toEqual([
      "2",
      "3",
    ]);
    expect(historyB.size).toBe(1);
    expect(historyB.getLatest()?.changes[0]?.nextSummary).toBe("11");
  });

  it("allows explicit enabled: true override in production mode", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isDevelopment()).toBe(false);

    const entries: RenderRecord[] = [];
    const logger = vi.fn();

    function OverrideProdComp(props: { count: number }) {
      useWhyRender("OverrideProdComp", props, {
        enabled: true,
        logger,
        onRender: (entry) => entries.push(entry),
      });
      return <span>{props.count}</span>;
    }

    renderComponent(<OverrideProdComp count={1} />);
    renderComponent(<OverrideProdComp count={2} />);

    expect(logger).toHaveBeenCalledTimes(1);
    expect(entries).toHaveLength(1);
    expect(entries[0]?.changes[0]).toMatchObject({
      key: "count",
      kind: "value-changed",
      previousSummary: "1",
      nextSummary: "2",
    });
  });

  it("respects dynamic ignore, include, logger, and maxHistory updates", () => {
    const firstLogger = vi.fn();
    const secondLogger = vi.fn();

    function DynamicComp(props: {
      a: number;
      b: number;
      options: WhyRenderOptions;
    }) {
      useWhyRender("DynamicComp", { a: props.a, b: props.b }, props.options);
      return <span>{props.a}:{props.b}</span>;
    }

    renderComponent(
      <DynamicComp
        a={1}
        b={1}
        options={{ ignore: ["b"], logger: firstLogger, maxHistory: 5 }}
      />,
    );
    renderComponent(
      <DynamicComp
        a={1}
        b={2}
        options={{ ignore: ["b"], logger: firstLogger, maxHistory: 5 }}
      />,
    );
    expect(firstLogger).not.toHaveBeenCalled();

    renderComponent(
      <DynamicComp
        a={1}
        b={3}
        options={{ include: ["b"], logger: secondLogger, maxHistory: 0 }}
      />,
    );
    expect(firstLogger).not.toHaveBeenCalled();
    expect(secondLogger).toHaveBeenCalledTimes(1);
    const [, record] = secondLogger.mock.calls[0] as [string, RenderRecord];
    expect(record.changes.map((c) => c.key)).toEqual(["b"]);
    expect(record.changes[0]).toMatchObject({
      previousSummary: "2",
      nextSummary: "3",
    });
  });

  it("tracks Strict Mode double-render followed by multiple real prop changes accurately", () => {
    const entries: RenderRecord[] = [];

    function StrictFlow(props: { step: number }) {
      useWhyRender("StrictFlow", props, {
        logger: () => {},
        onRender: (entry) => entries.push(entry),
      });
      return <span>{props.step}</span>;
    }

    renderComponent(
      <StrictMode>
        <StrictFlow step={0} />
      </StrictMode>,
    );
    expect(entries).toHaveLength(0);

    renderComponent(
      <StrictMode>
        <StrictFlow step={1} />
      </StrictMode>,
    );
    renderComponent(
      <StrictMode>
        <StrictFlow step={2} />
      </StrictMode>,
    );

    expect(entries).toHaveLength(2);
    expect(entries[0]?.changes[0]).toMatchObject({
      key: "step",
      previousSummary: "0",
      nextSummary: "1",
    });
    expect(entries[0]?.strictModeNote).toContain("Strict Mode");
    expect(entries[1]?.changes[0]).toMatchObject({
      key: "step",
      previousSummary: "1",
      nextSummary: "2",
    });
    expect(entries[1]?.strictModeNote).toContain("Strict Mode");
    expect(entries[1]!.renderCount).toBeGreaterThan(entries[0]!.renderCount);
  });

  it("does not crash when props contain throwing getters or null-prototype objects", () => {
    const entries: RenderRecord[] = [];

    function SafeComp(props: { payload: Record<string, unknown> }) {
      useWhyRender("SafeComp", props.payload, {
        logger: () => {},
        onRender: (entry) => entries.push(entry),
      });
      return <span>ok</span>;
    }

    const initial = Object.create(null) as Record<string, unknown>;
    Object.defineProperty(initial, "boom", {
      enumerable: true,
      get() {
        throw new Error("getter failed");
      },
    });
    initial["count"] = 1;

    const next = Object.create(null) as Record<string, unknown>;
    Object.defineProperty(next, "boom", {
      enumerable: true,
      get() {
        throw new Error("getter failed");
      },
    });
    next["count"] = 2;

    renderComponent(<SafeComp payload={initial} />);
    renderComponent(<SafeComp payload={next} />);

    expect(entries).toHaveLength(1);
    expect(entries[0]?.changes.map((c) => c.key)).toEqual(["count"]);
  });

  it("evicts oldest entries via maxHistory across multiple component instances without retaining raw props", () => {
    const logs = new Map<string, RenderRecord[]>();

    function Multi(props: { id: string; data: { seq: number; blob: string } }) {
      useWhyRender(`Multi:${props.id}`, { data: props.data }, {
        maxHistory: 2,
        logger: () => {},
        onRender: (entry) => {
          const list = logs.get(props.id) ?? [];
          list.push(entry);
          logs.set(props.id, list);
        },
      });
      return <span>{props.data.seq}</span>;
    }

    const largeBlob = "secret-".repeat(200);
    for (let seq = 0; seq < 4; seq += 1) {
      renderComponent(
        <div>
          <Multi key="x" id="x" data={{ seq, blob: largeBlob }} />
          <Multi key="y" id="y" data={{ seq: seq * 10, blob: largeBlob }} />
        </div>,
      );
    }

    expect(logs.get("x")).toHaveLength(3);
    expect(logs.get("y")).toHaveLength(3);
    for (const record of [...(logs.get("x") ?? []), ...(logs.get("y") ?? [])]) {
      expect(JSON.stringify(record)).not.toContain("secret-");
      expect(record.changes[0]?.shallowEqual).toBe(false);
    }
  });
});
