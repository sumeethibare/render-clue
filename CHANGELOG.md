# Changelog

All notable changes to `render-clue` will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0-beta.0] - 2026-12-25

### Added

- Initial release of `render-clue` (by **isuh & co**) with zero runtime dependencies and React `>=18.0.0` peer dependency.
- `useWhyRender` development-only hook comparing committed prop snapshots using `Object.is`.
- `compareProps` pure helper classifying changes as `added`, `removed`, `value-changed`, or `reference-changed`, with shallow equality hints for plain objects and arrays.
- `formatRenderReport` formatter for clean, multi-line diagnostic output.
- `isDevelopment` helper failing closed in production and unknown environments.
- Bounded `RenderHistory` class and `createRenderHistory` helper storing compact metadata summaries without retaining raw prop object references.
- Options for `ignore`, `include`, `enabled`, `logUnchanged`, `maxHistory`, `logger`, `onRender`, and `strictModeHint`.
- Dual ESM + CJS builds with TypeScript declarations and SSR/production safety.
- Vitest test suite covering prop comparison, history bounds, formatting, React hook behavior, Strict Mode, production mode, and SSR.
