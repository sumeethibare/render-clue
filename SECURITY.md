# Security Policy

## Supported Versions

Security fixes for `render-clue` (by **isuh & co**) are applied to the latest minor release line (`0.x`).

## Reporting a Vulnerability

Please do not open a public issue for suspected security vulnerabilities.

Instead, report vulnerabilities privately through GitHub Security Advisories at:

<https://github.com/sumeethibare/why-render/security/advisories/new>

Please include:

- A clear description of the issue and potential impact.
- Steps or a minimal reproduction.
- Affected version(s) of `render-clue`, React, and Node.js.

## Scope Notes

- `render-clue` is a development-only diagnostic hook that disables itself when `process.env.NODE_ENV === "production"`.
- Prop summaries truncate strings and preview only shallow object keys, and `RenderHistory` never stores raw prop object references.
- Even so, avoid passing raw secrets into client-side component props during shared debugging sessions or forwarding diagnostic logs to untrusted sinks.
