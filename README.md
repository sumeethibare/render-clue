# render-clue

[![CI](https://github.com/sumeethibare/why-render/actions/workflows/ci.yml/badge.svg)](https://github.com/sumeethibare/why-render/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/render-clue.svg)](https://www.npmjs.com/package/render-clue)
[![license](https://img.shields.io/github/license/sumeethibare/why-render.svg)](./LICENSE)

Show what changed when a React component rendered again.

`render-clue` is a lightweight, zero-dependency, development-only React diagnostic package by **isuh & co** that compares observed prop changes between committed renders using `Object.is` and emits honest, concise reports after commit.

## Why This Package Exists

When a React component re-renders more often than expected, the hardest question is usually simple: **which props actually changed?**

`render-clue` answers that question without:

- runtime dependencies,
- monkey-patching React internals,
- deep cloning or retaining large object graphs in memory,
- modifying hook order, state, or rendered DOM,
- emitting logs in production or during SSR.

## Installation

```bash
npm install --save-dev render-clue
```

Requires React `>=18.0.0` as a peer dependency.

## Quick Start

```tsx
import { useWhyRender } from "render-clue";

interface ProfileCardProps {
  name: string;
  count: number;
  style?: React.CSSProperties;
}

export function ProfileCard(props: ProfileCardProps) {
  useWhyRender("ProfileCard", props);

  return (
    <div style={props.style}>
      {props.name}: {props.count}
    </div>
  );
}
```

When `ProfileCard` re-renders after commit, `render-clue` logs a collapsed console group summarizing each observed prop change.

## API Reference

### `useWhyRender(name, props, options?)`

Primary hook for component diagnostics. Returns `void`.

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | `string` | Label shown in diagnostic reports. |
| `props` | `Record<string, unknown>` | Props object to compare against the previous committed render. |
| `options` | `WhyRenderOptions` | Optional configuration object (see below). |

#### `WhyRenderOptions`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `ignore` | `readonly string[]` | `undefined` | Prop keys to exclude from tracking. |
| `include` | `readonly string[]` | `undefined` | Optional allowlist of prop keys to track. |
| `enabled` | `boolean` | `isDevelopment()` | Explicitly enable or disable tracking for this call. |
| `logUnchanged` | `boolean` | `false` | Also emit a report when no tracked props changed (useful when internal state, context, or parent renders triggered the update). |
| `maxHistory` | `number` | `20` | Bounded number of compact `RenderRecord` summaries retained per component instance. |
| `logger` | `WhyRenderLogger` | collapsed console group | Custom output sink `(message: string, entry: RenderRecord) => void` receiving the formatted report string and structured record. |
| `onRender` | `(entry: RenderRecord) => void` | `undefined` | Structured callback fired after commit when a report is emitted. |
| `strictModeHint` | `boolean` | `true` | Adds a concise note when multiple render invocations occur before commit (common in `<React.StrictMode>`). |

### `compareProps(prevProps, nextProps, options?)`

Pure helper that compares two prop objects with `Object.is` and returns a `ComparePropsResult`: `{ changes, trackedCount, changedCount, ignoredKeys }`. Accepts optional `ComparePropsOptions` (`ignore`, `include`).

### `formatRenderReport(entry)`

Pure helper that formats a `RenderRecord` into a multi-line, ANSI-free diagnostic string.

### `isDevelopment()`

Returns `true` when `process.env.NODE_ENV` is defined and not equal to `"production"`. Returns `false` when `NODE_ENV === "production"` or unavailable (fail-closed behavior).

### `RenderHistory` & `createRenderHistory(maxSize?)`

Bounded FIFO buffer storing compact `RenderRecord` summaries (`maxSize`, `size`, `push`, `getAll`, `getLatest`, `clear`). Records are defensively cloned on write and read and never hold raw prop object references.

### Exported Types

- `PropChangeKind`: `"added" | "removed" | "value-changed" | "reference-changed"`
- `PropChange`: describes a single changed prop (`key`, `kind`, `previousType`, `nextType`, `previousSummary`, `nextSummary`, optional `shallowEqual` and `note`)
- `ComparePropsOptions`: `{ ignore?: readonly string[]; include?: readonly string[] }`
- `ComparePropsResult`: `{ changes: PropChange[]; trackedCount: number; changedCount: number; ignoredKeys: string[] }`
- `RenderRecord`: compact committed render summary (`componentName`, `renderCount`, `timestamp`, `changes`, `trackedCount`, `hasChanges`, `inferredReason`, optional `strictModeNote` and `durationSinceLastRenderMs`)
- `RenderHistoryEntry`: `Readonly<RenderRecord>` — read-only alias representing an immutable render history entry
- `WhyRenderLogger`: `(message: string, entry: RenderRecord) => void`
- `WhyRenderOptions`: option bag accepted by `useWhyRender`

## Practical Examples

### Reading Diagnostic Output

Example output when `ProfileCard` re-renders:

```text
[why-render] ProfileCard rendered (#2) (+14ms)
  Observed prop changes (3 of 3 tracked):
  ~ count: 0 -> 1 [value-changed]
  ~ onSave: fn handleA() -> fn handleB() [reference-changed] — new function reference
  ~ style: {color} -> {color} [reference-changed, shallowly equal] — new object reference with shallowly equal properties
  Note: Observed prop changes. React does not expose a universal public API for exact render causes; state, context, parent render, or external store updates may also have contributed.
```

When `logUnchanged: true` and no tracked props changed:

```text
[why-render] ProfileCard rendered (#3) (+8ms)
  No tracked prop changes observed (3 tracked).
  Note: No tracked prop changes observed. Likely caused by internal state, context, parent re-render, external store update, or an untracked prop (React does not expose a universal public API for exact render causes).
```

### Ignore noisy props

```tsx
import { useWhyRender } from "render-clue";

useWhyRender("List", props, {
  ignore: ["children", "className"],
});
```

### Track only specific props

```tsx
import { useWhyRender } from "render-clue";

useWhyRender("Chart", props, {
  include: ["data", "options"],
});
```

### Capture structured records with bounded history

```tsx
import {
  createRenderHistory,
  useWhyRender,
  type RenderHistoryEntry,
} from "render-clue";

const history = createRenderHistory(10);

function Widget(props: { value: number }) {
  useWhyRender("Widget", props, {
    logUnchanged: true,
    logger: () => {},
    onRender: (entry: RenderHistoryEntry) => history.push(entry),
  });

  return <div>{props.value}</div>;
}
```

### How Changes Are Classified

Every tracked prop is compared against the previous committed snapshot using `Object.is`:

- `added`: key was absent on the previous commit and present on the current render.
- `removed`: key was present on the previous commit and absent on the current render.
- `value-changed`: primitive or mixed-type change where `Object.is(prev, next)` is `false` (including `+0` vs `-0`).
- `reference-changed`: both previous and next values are objects, arrays, or functions with `Object.is(prev, next) === false`.

For two plain objects or two arrays, `render-clue` computes a single-level `shallowEqual` flag (capped at 200 keys) using `Object.is` without performing recursive deep diffs.

## Framework Compatibility

- **React:** Peer dependency `>=18.0.0` (tested against React 19 in development and Strict Mode).
- **Production builds:** `isDevelopment()` returns `false` when `NODE_ENV === "production"`, making `useWhyRender` a no-op with zero diffing, zero snapshot cloning, zero history allocation, and zero console output. Pass `enabled: true` to explicitly override this default.
- **SSR & Next.js App Router:** During `renderToString` and other server renders, `useEffect` does not execute and no browser globals (`window`, `document`) or console loggers are touched. The root bundle intentionally omits a `"use client";` directive so pure helpers (`compareProps`, `formatRenderReport`, `createRenderHistory`, `isDevelopment`) remain directly callable in Server Components; import `useWhyRender` inside Client Components (`"use client"`).
- **Bundlers & Module Systems:** Ships dual ESM and CJS builds with TypeScript declarations (`.d.ts` / `.d.cts`) and `"sideEffects": false`. Compatible with Vite, Next.js, Remix, Astro (React islands), esbuild, and Node.js (`>=18.0.0`).

## Limitations

`render-clue` is intentionally honest about what React allows userland code to observe:

1. **No universal render-cause API:** React does not expose a public API revealing the exact cause of every render. Internal `useState`/`useReducer` updates, context changes, parent re-renders, external stores (`useSyncExternalStore`), and DevTools interactions can all trigger renders with or without prop changes.
2. **Observed changes ≠ sole cause:** A reported prop change shows what differed between commits; it does not prove that prop change was the only reason the component rendered.
3. **Strict Mode double-rendering:** In development under `<React.StrictMode>`, React invokes component render functions more than once before commit. `render-clue` compares against the last *committed* snapshot so prop changes are not lost, and annotates reports with a concise `Strict Mode` note when `strictModeHint` is enabled.
4. **Shallow comparison only:** `render-clue` avoids expensive recursive deep diffing by default. Very large plain objects or arrays (>200 shallow keys/items) omit `shallowEqual` rather than stalling rendering.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) before opening a pull request on [`sumeethibare/why-render`](https://github.com/sumeethibare/why-render).

To report a security vulnerability privately, see [SECURITY.md](./SECURITY.md).

## License

Licensed under the [MIT License](./LICENSE).

---

Built by isuh & co — Small packages. Useful solutions.
