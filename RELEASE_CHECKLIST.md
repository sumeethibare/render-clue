# Release Checklist — `render-clue`

Release procedure for `render-clue` by **isuh & co** (`https://github.com/sumeethibare/why-render`).

## 1. One-Time Prerequisites

- [ ] **Confirm npm authentication & 2FA:** Run `npm whoami` and ensure 2FA / automation token permissions are configured for publishing public packages.
- [ ] **Confirm GitHub repository exists:** `https://github.com/sumeethibare/why-render` is created with `main` branch protection and GitHub Actions CI enabled (`Node 22`, `24`, `26`).
- [ ] **Check npm package name availability again** right before first publish:
  ```bash
  npm view render-clue
  ```
  (Expect `404` on first publish.)

## 2. Pre-Release Verification

- [ ] Working tree is clean on `main` and up to date with `origin/main`.
- [ ] `package.json` metadata is accurate:
  - `name`: `"render-clue"`
  - `author`: `"isuh & co"`
  - `repository`, `homepage`, and `bugs` point to `sumeethibare/why-render`
- [ ] `README.md`, `CHANGELOG.md`, `LICENSE`, `CONTRIBUTING.md`, and `SECURITY.md` reflect the release.
- [ ] Run full local verification:
  ```bash
  npm run typecheck
  npm run build
  npm test
  npm pack --dry-run
  ```
- [ ] Confirm tarball is `render-clue-<version>.tgz` and contains only:
  - `dist/`
  - `README.md`
  - `LICENSE`
  - `package.json`

## 3. Initial Beta Publish (`0.1.0-beta.0`)

Prefer shipping an initial beta under the `beta` dist-tag so users can validate `render-clue` before promoting `0.1.0` to `latest`:

1. Set the beta version (without pushing yet until verified):
   ```bash
   npm version 0.1.0-beta.0
   ```
2. Publish to npm under the `beta` dist-tag:
   ```bash
   npm publish --tag beta
   ```
   > Note: `prepublishOnly` automatically runs `npm run typecheck && npm run build && npm test`.
3. Push the version commit and tag to GitHub:
   ```bash
   git push origin main --follow-tags
   ```

## 4. Stable Release (`0.1.0`)

Once the beta is verified:

1. Update `CHANGELOG.md` date and notes for `[0.1.0]`.
2. Bump version:
   ```bash
   npm version 0.1.0
   ```
3. Publish to npm:
   ```bash
   npm publish
   ```
4. Push commit and tag:
   ```bash
   git push origin main --follow-tags
   ```

## 5. GitHub Release Procedure (`sumeethibare/why-render`)

1. Open <https://github.com/sumeethibare/why-render/releases/new>.
2. Select tag `v0.1.0` (or `v0.1.0-beta.0` for beta — check **Set as a pre-release** for betas).
3. Title: `render-clue v0.1.0` (or `v0.1.0-beta.0`).
4. Fill in release notes using `.github/RELEASE_NOTES_TEMPLATE.md` and `CHANGELOG.md`.
5. Publish the release.

## 6. Post-Release Checks

- [ ] Confirm package page loads at <https://www.npmjs.com/package/render-clue>.
- [ ] Confirm README, badges, repository link, license, and homepage render properly on npm.
- [ ] Smoke-test installation in a scratch directory:
  ```bash
  npm install --save-dev render-clue@<version>
  ```
- [ ] Verify both ESM `import` and CJS `require` resolve cleanly, and TypeScript types (`RenderHistoryEntry`, `useWhyRender`, etc.) load without errors.
- [ ] Verify GitHub Actions CI passes on the pushed release tag.

## 7. Rollback & Deprecation

npm does not allow overwriting a published version, and unpublishing is restricted after 72 hours. If a serious defect is found after release:

1. **Immediate mitigation (point `latest` to the previous good version, if one exists):**
   ```bash
   npm dist-tag add render-clue@<previous-good-version> latest
   ```
2. **Deprecate the affected version with a clear message:**
   ```bash
   npm deprecate render-clue@<bad-version> "Affected by <issue>; please upgrade to <fixed-version>."
   ```
3. **Publish a patch fix** (e.g., `0.1.1`) rather than unpublishing, and document the issue in `CHANGELOG.md` and GitHub Releases.
4. For security vulnerabilities, follow [SECURITY.md](./SECURITY.md) and publish a GitHub Security Advisory on `sumeethibare/why-render`.
