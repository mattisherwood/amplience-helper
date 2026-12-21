# Changelog Templates & Rules of Engagement

## Top-Level Changelog Template

This is used for entries in the top-level [/CHANGELOG.md](/CHANGELOG.md):

```md
## Changelog

### vX.Y.Z - YYYY-MM-DD

#### Summary

One short paragraph on what changed overall.

#### Module Highlights

- Style Patches: <1-2 bullets, user-facing>
- Flows Filter: <1-2 bullets, user-facing>
- Hotkeys: <1-2 bullets, user-facing>

#### Breaking / Behavioral Changes

- <anything users must know>

#### Migration Notes

- <if users need to do anything, e.g. reload extension>
```

## Per-Module Changelog Template

Use this inside each module README:

```md
## Changelog

### YYYY-MM-DD (extension vX.Y.Z)

#### Added

- ...

#### Changed

- ...

#### Fixed

- ...

#### Notes

- caveats, limitations, known edge-cases
```

This keeps root user-focused and module docs maintainer-focused.

## Release Checklist

To be used each time a new version is shipped:

1. Update module changelog entries first (only modules touched).
2. Roll up a short summary into root changelog.
3. Confirm toggle labels match popup/options wording.
4. Bump extension version in manifest, then run `scripts/check-version.sh` (CI runs it too).
5. If the release changes which Amplience APIs a module calls or what it sends, update `PRIVACY.md`.
6. Reload unpacked extension and smoke test, in both UIs where the module runs in both:
   - Every module touched in this release: on, off, and back on without a page reload
   - Styles on/off
   - Flows filter on/off
   - Hotkeys on/off
   - Table Refresh: the button on Flow runs and Reviews, and auto-refresh at a short interval
7. Verify no runtime errors in the page console (Amplience Helper messages are prefixed `[Amplience Helper]`).
8. After merging, tag `v<version>` and push the tag; upload the zip from the GitHub Release to the Chrome Web Store.
9. Tag release notes with “what users will notice” only.

## Practical Rule Of Thumb

- If it changes user behavior: include in root + module.
- If it’s internal/refactor only: module only.
- If it’s cross-module: root summary + each affected module.
