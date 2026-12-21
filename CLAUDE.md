# CLAUDE.md

Context for Claude working in this repo. Read this first.

## What this is

**Amplience Helper** is a Manifest V3 Chrome extension (live on the [Chrome Web Store](https://chromewebstore.google.com/detail/amplience-helper/pgkkeoeeecldakiakjbgddmlanlokeef), source on [GitHub](https://github.com/mattisherwood/amplience-helper)) that layers progressive enhancements on top of Amplience's CMS (fka Dynamic Content), DAM (fka Content Hub), and Workforce web apps. It exists because the core CMS rightly prioritises stability and roadmap commitments, so small UI improvements don't always fit the release cadence — and field/dashboard extensions only reach parts of the GUI. This extension is a complementary surface where low-risk enhancements can ship quickly, without competing for core-product engineering time.

### Progressive Enhancements

If a module fails or is disabled, it falls back to the default Amplience behaviour, and modules can be disabled individually from the popup. Low risk, high velocity.

## Why users want it

The extension addresses day-to-day pain points such as:

- The Amplience UI is often not responsive across screen sizes
- It's easy for a user to lose track of what they are editing where, especially when several identical-looking tabs are open
- Long lists of Workforce content flows can be hard to manage; hence the added flow-filters, archiving and tagging
- Many flows require lots of clicking; keyboard shortcuts cut that
- Visual sameness across hubs makes mistakes easy, so hub-specific GUI theming helps with that.

So the modules include hub theming, smarter favicons/titles, flow filters, flow migration and webhook listeners, hotkeys, an overview dashboard, status management, table refresh buttons, and style and functional patches.

And the deployment mechanism is nimble, so other changes can be easily implemented to address other user pains identified in the future.

## Architecture at a glance

Vanilla JS, no build step, no `package.json`, no `node_modules`. The manifest loads each module's content scripts directly. Static-file simplicity is a feature.

```
amplience-helper/
├── manifest.json          # MV3 config — content scripts, host permissions, web-accessible resources
├── popup.html / popup.js  # Toolbar popup with module toggles
├── options.html / options.js  # Full options page; DEFAULT_SETTINGS in options.js lists every setting key
├── color-picker.js        # Hub colour picker shared by the popup and options page
├── icons/                 # Extension icons (16/32/96/128)
├── modules/
│   ├── dashboard-home/    # New UI: Overview dashboard at /<username> (+ "Brief me" AI briefing) + logo link
│   ├── enhanced-naming/   # Spells out the CMS and DAM app names in full
│   ├── favicon-swapper/   # Per-area tab favicon + context-aware title prefix
│   ├── flows-filter/      # Workforce content-flow search/filter, archiving, tags and owner badges
│   ├── flows-migration/   # Export/import flows as JSON (backups, moving flows between hubs)
│   ├── flows-webhooks/    # Webhook listeners tab: list, create, edit, delete
│   ├── functional-patches/ # Small behaviour fixes, each with its own sub-toggle (e.g. preview locale sync, chooser one-click add, new item preview)
│   ├── hotkeys/           # Keyboard shortcuts + ? help overlay (+ optional on-screen keycast)
│   ├── skip-splash-screen/ # Classic UI: skips the splash screen after login
│   ├── status-manager/    # Hides "(Archived)" statuses; new UI editor status picker, archive button, asset workflow status
│   ├── style-patches/     # Responsive/readability CSS overrides
│   ├── table-refresh/     # New UI: refresh button (+ optional auto-refresh) on the Flow runs and Reviews lists
│   └── theming/           # Per-hub colour + dark mode
├── scripts/check-version.sh # Checks manifest.json and CHANGELOG.md agree on the version (run by CI)
├── .github/workflows/     # CI: version/manifest validation, web-ext lint, link check, release zip on tag
├── screenshots/           # Images for the README and store listing
├── PRIVACY.md             # What the extension reads and sends
├── CHANGELOG.md           # User-focused, top-level
├── CHANGELOG-templates.md # Release templates + release checklist
└── README.md              # User & contributor docs
```

Each module folder is self-contained and ships its own `README.md` and `CHANGELOG.md`.

## Conventions — read before changing code

**Settings.** All toggles and per-module data live in `chrome.storage.sync`. `DEFAULT_SETTINGS` at the top of `options.js` lists every key with its default, so it stays the single source of truth (`popup.js` repeats only the parent toggles). Naming:

- A module's toggle is `<name>Enabled`, with two older exceptions: `stylesEnabled` (Style Patches) and `flowFilter` (Flows Filter).
- A sub-option (e.g. `hotkeysKeycastEnabled`, `assetStatusEnabled`, `previewLocaleSyncEnabled`) has its own key, appears on the options page only, and runs only while its parent is on too.
- Non-boolean data: `themingHubs` (per-hub theme object) and `tableRefreshAutoInterval` (seconds, `0` = off).

**Style scoping pattern.** CSS-injecting modules gate their styles on a `data-amplience-*="enabled"` attribute on `<html>`, set/cleared by the module's JS in response to its toggle. Examples: `data-amplience-style-patches="enabled"`, `data-amplience-theming="enabled"`. Every CSS rule must be scoped to its attribute so disabling instantly reverts. Don't write unscoped CSS.

**Lifecycle.** Modules must react to their own toggle changing without a page reload — `chrome.storage.onChanged` listener, then start/stop their effects. The favicon swapper is the cleanest reference for this (it also handles SPA navigation via `pushState`/`replaceState`/`popstate` and DOM mutation observers, since Amplience is an Angular SPA).

**SPA awareness.** Amplience's main GUI is an Angular SPA with hydration delays. New modules that rely on DOM elements should:

1. Poll for the target with a sensible cap (favicon-swapper polls ~7 s).
2. Observe mutations to catch late-rendered panels.
3. Hook SPA navigation events so behaviour stays correct after route changes without a full reload.

**Toggle UI.** Any new module needs entries in both `popup.html`/`popup.js` and `options.html`/`options.js`. Match the wording in both places exactly — the release checklist explicitly checks this.

**Functional Patches.** Small fixes to existing Amplience *behaviour* that add no UI of their own (or just a small control that restores missing behaviour, like the chooser's one-click add) go in `modules/functional-patches/` as their own file, not in Style Patches and not as a new top-level module. Each gets its own `<name>Enabled` key and a `.sub-option` row on the options page (not the popup), and runs only when both its key and `functionalPatchesEnabled` are on. Anything bigger gets its own module.

**Manifest scoping.** Be tight with `matches` patterns. Only run scripts on the URLs they need. Currently:

- Favicon swapper: `app.amplience.net/*` and `support.amplience.com/*`
- Flows filter: `app.amplience.net/content-studio/*` (`flows-filter.js` + `table-view.css`) and `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*` (`flows-filter.nextgen.js` + `.nextgen.css`: card owner badges and tags), both after the shared `utils.js`, `flows-filter.api.js` and `flows-filter.owners.js` + `.owners.css` (owner badge/picker); plus `flows-filter.bridge.js` on the new UI in the page's own `"world": "MAIN"` (only asks the app to refetch its flow list)
- Flows migration: `app.amplience.net/content-studio/*` (`flows-migration.js`) and `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*` (`flows-migration.nextgen.js`), both after the shared `flows-migration.core.js`
- Flows webhooks: `app.amplience.net/content-studio/*` (`flows-webhooks.js`) and `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*` (`flows-webhooks.nextgen.js` + `flows-webhooks.nextgen.css`), both after the shared `flows-webhooks.core.js` + `flows-webhooks.dialog.js` and `flows-webhooks.css`; plus `flows-webhooks.bridge.js` on the new UI in the page's own `"world": "MAIN"` (no extra permission; it only asks the app to refetch its webhook list)
- Enhanced naming: `app.amplience.net/*` (`enhanced-naming.js` + `.css`) and `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*` (same JS + `enhanced-naming.nextgen.css`)
- Skip splash screen: `app.amplience.net/*` (`skip-splash-screen.js`, no CSS)
- Hotkeys: `app.amplience.net/content*` (`hotkeys.js`) and `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*` (`hotkeys.nextgen.js`)
- Dashboard Home: `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*` (`dashboard-home.host.js`, `.panels.js`, `.figures.js`, `.briefing.js`, `.summary.js`, `.content.js`, `.assets.js`, `.automation.js` and `dashboard-home.js` + CSS, plus `dashboard-home.guard.js` in the page's own `"world": "MAIN"` at `document_start`)
- Status Manager: `app.amplience.net/content*` and `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*` (shared `status-manager.js` + CSS); plus `status-manager.api.js`, `status-manager.nextgen.js`, `status-manager.settings.js`, `status-manager.assets.js` + `.nextgen.css`, and `status-manager.bridge.js` in the page's own `"world": "MAIN"`, on the new UI only (editor status picker, archive button on Settings > Workflow statuses, asset status in the DAM's table/gallery/Asset info panel; the bridge keeps the open editor's item version in step, refreshes the app's status list, and reads/refreshes the app's asset cache)
- Table Refresh: `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*` (`table-refresh.js` + `.css`; plus `table-refresh.bridge.js` in the page's own `"world": "MAIN"`, which asks the app to refetch the Flow runs and Reviews lists, and reads the header ⋮ menu's `actions` prop so the duplicate native Refresh can be hidden)
- Theming: `app.amplience.net/content*` and `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*`
- Style patches: `app.amplience.net/*` (per-area CSS under `/content/*`, `/media/*`, `/content-studio/*`) and `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*`
- Functional patches: preview locale sync on `app.amplience.net/content/*` and `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*` (`preview-locale-sync.js`, one file with a small adapter per UI); chooser one-click add on `nextgen.amplience.net/*` + `unifiedapp.amplience.net/*` only (`chooser-quick-add.js` + `.css`); thumbnail Tab skip on the same new-UI hosts (`thumbnail-tab-skip.js`, no CSS); new item preview on the same new-UI hosts (`new-item-preview.js`, no CSS)

**Permissions.** Only `storage` is requested. If a new module needs more, push back hard before adding — the privacy story matters and the Chrome Web Store review will scrutinise it.

## Adding a new module

1. Create `modules/<name>/` with `<name>.js`, `<name>.css` (if needed), `README.md`, and `CHANGELOG.md`.
2. Pick a `chrome.storage.sync` key (e.g. `<name>Enabled`) and add it to the defaults in `options.js` and `popup.js`. Uncontroversial improvements that anyone would be happy to have default to `true`. Ones that change a familiar look or flow in a way some people may not want default to `false` (as Skip splash screen, Show hotkeys on screen and Stack localised fields do). A new functional patch starts `false` until it's tested in both UIs, then flips to `true`.
3. Wire content scripts into `manifest.json` with the narrowest `matches` pattern that works.
4. Add a toggle row to `popup.html` + `popup.js` and `options.html` + `options.js`. Wording must match.
5. Make the module respond to its toggle changing live, and gate CSS on a `data-amplience-<name>="enabled"` attribute if it injects styles.
6. Bump `manifest.json` version. Add module changelog entry, then summary line in root `CHANGELOG.md` (templates in `CHANGELOG-templates.md`).
7. Smoke-test the release checklist in `CHANGELOG-templates.md`.

## Releases

Distribution is via the Chrome Web Store (auto-updates) plus manual Load-unpacked for developers.

CI (GitHub Actions) runs on pull requests and pushes to `main`: `validate-version` (manifest.json and CHANGELOG.md agree, via `scripts/check-version.sh`), `validate-manifest`, `web-ext-lint`, and `check-links` when Markdown changes. Releasing:

1. Update module changelogs first, then root summary.
2. Bump `manifest.json` `version` (semver-ish — see `CHANGELOG.md` history).
3. Reload the unpacked extension and run the smoke tests in `CHANGELOG-templates.md`.
4. After merging, tag and push `v<version>` (e.g. `git tag v2.16.0 && git push origin v2.16.0`). The `release-zip` workflow attaches the zip to a GitHub Release.
5. Upload that zip to the Chrome Web Store listing.

When in doubt, default to a patch bump and explicitly call out user-visible changes in root `CHANGELOG.md`.

## How Claude should work here

- **Read first, edit second.** This codebase is small enough to understand fully — don't guess at conventions.
- **Stay vanilla.** No frameworks, no bundlers, no TypeScript — that's a deliberate constraint to keep the extension auditable and zero-dep.
- **Match the existing patterns** — data-attribute scoping, settings keys, lifecycle responsiveness, SPA polling.
- **Be wary of Amplience DOM changes.** Selectors here could be inherently fragile because the core app could change at any time. Document any selector with a comment explaining what it targets and what the fallback behaviour is if it disappears.
- **Work with the existing system functionality where sensible.** Conversely, triggering an existing function by emulating a button click means that, if the core team updates that functionality, the button click will still run the updated version of it. So balance these two aspects carefully to get the best resilience during platform updates.
- **Keep functionality within modules.** This allows for good maintenance practice, and easy enabling/disabling should a particular functionality fail, or not be wanted by the end user.
- **Update both the module README and the root CHANGELOG** when shipping behavioural changes. Keep root user-focused, keep module READMEs maintainer-focused.
- **Keep hubs and clients unnamed.** The repo is public, so code comments, docs, changelogs and commit messages describe hubs generically ("a demo hub") rather than by name.
- **Never add `manifest.json` permissions casually.** If something seems to need a new permission, surface that as a question.

## Useful skills for typical work here

- **amplience-nextgen-ui** — how the new UI is built: routing, sign-in tokens, stable DOM hooks, MAIN-world bridges into the app's store, testing in the built-in browser. Read before working on a `.nextgen.js` file or a bridge.
- **amplience-platform-reference** — verified Amplience API behaviour (Workforce GraphQL, webhook listeners, DAM API, AI credits).
- **engineering:debug** — when a module breaks after an Amplience UI change. Reproduce → isolate selector/event → fix.
- **engineering:code-review** — before merging PRs to `main`.
- **engineering:documentation** — for README and CHANGELOG updates.
- **engineering:deploy-checklist** — when prepping a Chrome Web Store release.
- **engineering:architecture** — when designing a substantial new module (ADR-worthy).
- **engineering:tech-debt** — periodic audits (e.g. retiring fragile selectors).
- **brand-tone-of-voice** — for Chrome Web Store listing copy or anything user-facing.

## Relationship to other extensions

- Hotkeys was merged in from the standalone [`amplience-hotkeys`](https://github.com/mattisherwood/amplience-hotkeys) extension at v2.0.
- Favicon Swapper is a hardcoded Amplience-specific subset of the standalone [`favicon-swapper`](https://github.com/mattisherwood/favicon-swapper) extension.

## Local environment

Personal paths and machine-specific notes for working on this repo live in `CLAUDE.local.md` (gitignored). If you're a contributor, create your own based on your setup.
