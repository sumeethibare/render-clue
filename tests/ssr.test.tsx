// @vitest-environment node
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { useWhyRender } from "../src";

describe("SSR safety", () => {
  it("renders cleanly with renderToString without emitting logs or touching browser globals", () => {
    const logger = vi.fn();
    const onRender = vi.fn();
    const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});
    const consoleGroup = vi
      .spyOn(console, "groupCollapsed")
      .mockImplementation(() => {});

    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");

    function ServerComponent(props: { title: string; meta: { id: number } }) {
      useWhyRender("ServerComponent", props, {
        logUnchanged: true,
        logger,
        onRender,
      });
      return <h1>{props.title}</h1>;
    }

    const html = renderToString(
      <ServerComponent title="Hello SSR" meta={{ id: 1 }} />,
    );

    expect(html).toBe("<h1>Hello SSR</h1>");
    expect(logger).not.toHaveBeenCalled();
    expect(onRender).not.toHaveBeenCalled();
    expect(consoleLog).not.toHaveBeenCalled();
    expect(consoleGroup).not.toHaveBeenCalled();

    consoleLog.mockRestore();
    consoleGroup.mockRestore();
  });
});
