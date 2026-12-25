## Summary

<!-- Briefly describe what changed and why. -->

## Type of Change

- [ ] Bug fix
- [ ] Feature / enhancement
- [ ] Documentation / branding
- [ ] Refactor / maintenance
- [ ] Tests / CI

## Guidelines Checklist

- [ ] Zero runtime dependencies preserved (only `react` as a peer dependency).
- [ ] No undocumented React internals or fiber structures accessed.
- [ ] Diagnostics remain honest about observed prop changes vs. exact render causes.
- [ ] Memory safety preserved (no deep cloning, no raw prop references retained in `RenderHistory`).
- [ ] Hook call order remains unconditional and side effects run only in `useEffect` after commit.
- [ ] Relevant documentation (`README.md`, `CHANGELOG.md`) updated if public API or behavior changed.

## Verification

- [ ] `npm run typecheck`
- [ ] `npm run build`
- [ ] `npm test`
