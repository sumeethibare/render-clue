# Contributing to `render-clue`

Thanks for helping improve `render-clue`, maintained by **isuh & co**! This project aims to stay small, zero-dependency, fast, and honest about what React lets diagnostic tools observe.

Repository: <https://github.com/sumeethibare/why-render>

## Development Setup

1. Ensure you have a supported Node.js version installed. CI verifies against Node.js `22`, `24`, and `26` (the published package supports `engines.node >= 18.0.0`).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run typecheck, build, and tests:
   ```bash
   npm run typecheck
   npm run build
   npm test
   ```

## Guidelines

- **Zero runtime dependencies:** Keep all runtime code self-contained with only `react` as a peer dependency.
- **No React internals:** Do not import or rely on undocumented React internals or fiber structures.
- **Honest diagnostics:** Never claim certainty about internal render causes (state, context, parent render, external store) when only prop diffs were observed.
- **Memory safety:** Never deep-clone props or store raw prop references in history records.
- **Hook safety:** Keep hook call order unconditional and perform all logging and callbacks after commit inside `useEffect`.
- **Tests required:** Include Vitest coverage for behavior changes, including edge cases for `Object.is`, Strict Mode, production mode, or SSR when relevant.

## Submitting Changes

1. Fork or branch from `main` on [`sumeethibare/why-render`](https://github.com/sumeethibare/why-render).
2. Make a focused change with accompanying tests and docs updates.
3. Ensure `npm run typecheck`, `npm run build`, and `npm test` all pass.
4. Open a pull request describing what changed, why, and how it was verified.
