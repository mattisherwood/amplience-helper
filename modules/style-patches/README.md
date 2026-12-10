[< Back](../../README.md)

# Style Patches Module

Applies responsive and readability CSS improvements to Amplience pages.

## Enable Or Disable

Use either:

- Extension popup: toggle **Enable Styles Patch**
- Extension options page: toggle **Enable Styles Patch**

The setting key is `stylesEnabled` in `chrome.storage.sync`.

## What It Does

Despite the name, this module now covers UI patches generally, not only CSS:

- Applies CSS improvements only when enabled, scoped by a data attribute on `<html>` (`data-amplience-style-patches="enabled"`) so disabling instantly reverts to the native Amplience UI
- Restyles the app switcher ("switcheroo") and homepage app cards for readability, with consistent hover states across the CMS, DAM and account areas
- Keeps the **flow tab** in step with the URL, so a refresh doesn't throw you onto a different tab (see below)
- New UI flow editor: gives the icon bar's **Runs** tab the `player-track-next` icon used for Runs everywhere else, instead of the Version History (`history`) icon it ships with. Done in CSS by overriding the SVG's path data with the `d` property, so the icon keeps its native size, stroke, colour and states; scoped to `[data-testid="icon-bar-tab-runs"] svg.tabler-icon-history` so it retires itself if Amplience fixes the icon
- New UI flows workbench: the pinned tabs (e.g. root Content, Flows, Runs etc.) shrink to just their icon when other tabs are open, and the label slides open on hover or keyboard focus. Pure CSS on the hashed `_pinnedTabs_*` / `_tabMain_*` / `_tabTitle_*` classes (matched by prefix), so if they change the full labels simply show again. The buttons keep their `aria-label`, so screen readers still get the name. Has its own sub-toggle, **Show pinned tabs as icons** (`pinnedTabsIconsEnabled`, default on, options page only), which `style-patches.js` reflects as `data-amplience-pinned-tabs-icons="enabled"` on `<html>`; the CSS needs both that and the Style Patches attribute

- Content item editor, both UIs: **compact localised fields**. A field-level localised field natively repeats its title (and description) above every locale's input. This puts each locale's badge in a column beside its input instead and hides the repeated title and description visually; they stay in the label so screen readers still announce e.g. "Caption en-US", and a character count stays visible under its input. The badge column uses CSS subgrid (`max-content` wide), so the inputs line up whatever the locale labels are. Only rows that are a `.mantine-InputWrapper-root` (text, textarea, number, select…) go side by side; other field types keep the full width. Has its own sub-toggle, **Compact localised fields** (`compactLocalisedFieldsEnabled`, default on, options page only), reflected as `data-amplience-compact-localised-fields="enabled"` on `<html>`. Lives in `style-patches.content-form.css`
  - **Stack localised fields** (`stackLocalisedFieldsEnabled`, default off, nested under Compact on the options page, reflected as `data-amplience-stack-localised-fields="enabled"`) goes further: only the first locale's row shows, with up to two card edges drawn below its input (`::before`/`::after` on its `.mantine-Input-wrapper`) to hint at the stack. `:hover`, `:focus-within` or an `[aria-invalid="true"]` input expands the rest. Collapsed rows are `height: 0` with `overflow: clip`, not hidden, so they stay reachable by keyboard and screen readers. Height animates to `auto` via `interpolate-size: allow-keywords`. `--amplience-stack-delay` delays expanding (so scrolling past doesn't open every stack) and collapsing. Its CSS also requires the compact attribute. "First" is the hub's first locale: the form doesn't mark a default locale

- New UI page headers (e.g. the content editor's): the end controls wrap onto their own right-aligned row instead of squeezing the title, using the app's `data-pageheader-*` hooks. The content editor's toolbar above the form (locale filter, Collapse/Expand all) is tighter too.
- New UI content editor: the **locale switcher** (`Switch locale`) shows as a tinted pill like the preview's dropdowns, instead of a white badge that reads as plain text. Width stays native, so the header layout doesn't change.
- Content preview toolbar, both UIs: the controls wrap onto more rows in a narrow pane instead of truncating (classic) or running under the buttons on the right (new UI, where they wrap within their own section, the "Preview" title is hidden and the buttons stay top-right), and the dropdowns become pills. In the new UI they also show their selected value (natively icon-only, with the value only in a tooltip). The classic pill uses Theming's `--subtle-shade` when it's on (else `#ecf1fc`); the new UI's uses Mantine's `--mantine-color-primary-light`.
- Content preview, both UIs: **device frames on scaled previews**. With **Scale** ticked, draws a phone, tablet, laptop or iMac-style monitor around the scaled preview, so it's obvious it's a device size. Pure CSS, in `style-patches.nextgen.css` (new UI) and `style-patches.cms.css` (classic UI). Has its own sub-toggle, **Device frames on scaled previews** (`previewDeviceFramesEnabled`, default on, options page only), reflected as `data-amplience-preview-device-frames="enabled"` on `<html>`.
  - Scaled is detected by the `_scaler_*` child of `[data-testid="scaled-viewport"]` (new UI), or the device preset's inline `min-width` on `.am-visualization-render-area__iframe-container` (classic; not its `scale()`, which the app clears while measuring). If these change, the plain preview shows.
  - Device sizes are per hub, so container queries on the device's own size pick the frame: landscape over 1920px is an iMac, landscape over 1024px a laptop, at least 600px both ways a tablet, anything else a phone. Bezels are `box-shadow`s in `cqmin`, so they scale with the device.
  - The preview pane gets `padding: max(16px, 7cqmin)`; both apps fit the preview inside it, so the frame has room and the iframe keeps the device's exact width.
  - The iMac's stand hangs below the screen with the whole monitor nudged up to stay centred; in panes wider than 4:3 the screen shrinks into the top 78% instead so the stand isn't clipped.

### Flow tab URL persistence

Amplience's flow tab bar is inconsistently routed. Verified against the live app:

- `reviews` has a real route (`/content-flows/reviews`) and sets the initial tab on load
- `runs` and `flows` have **no** route — navigating to them directly renders an empty page
- Clicking any tab **never updates the URL**

So the URL sets the initial tab but never follows it. Land on `/content-flows/reviews`, click Flows, refresh, and you're back on Reviews; and Runs can't be linked to at all.

This patch keeps the two in step:

| Tab     | URL                                                 |
| ------- | --------------------------------------------------- |
| Flows   | `/content-flows` (bare — the app's own default tab) |
| Runs    | `/content-flows#runs` (no route exists, so a hash)  |
| Reviews | `/content-flows/reviews` (the app's own route)      |

The hybrid is deliberate: `reviews` uses the real route because it works and is what the product intends, while `runs` can only use a hash because pushing `/content-flows/runs` would give a blank page on refresh.

Restoring works by **clicking Amplience's own tab** rather than reaching into React state, so if the core team reworks tab switching the click still runs whatever the new implementation does.

#### Why restore has two guards — don't remove either

`restoreTabFromUrl()` runs from the body observer, and a `MutationObserver` callback is a **microtask**. On a real user click, React commits the tab switch and that callback fires _before_ the click event finishes bubbling to this module's own listener — measured on the live app at ~200ms ahead of it. A naive restore therefore reads the URL of the tab the user just **left** and clicks straight back to it: the content snaps back while the URL moves on, and the user has to click twice.

Two guards remove that race rather than papering over the timing:

1. **`reconciledUrl`** — each URL is restored at most once. `rememberTabInUrl()` marks the URL it writes as reconciled, so a stale URL can never pull the user backwards.
2. **`tabClickInFlight`** — restore is suppressed from the moment a tab click is seen (capture phase) until the URL for it has been written (bubble phase). This is needed _in addition_ to the first guard because flows-webhooks clears its `#webhooks` hash from its own capture-phase listener, which mints a URL nobody has reconciled yet in the middle of the click. `beginTabClick()` also arms a 1s backstop timer, so if the bubble handler never runs — another listener stopped propagation — restore is not suppressed for good.

Because of guard 1, a restore won't re-run if Amplience remounts the tab bar and resets the tab while the URL still names another one. That's deliberate: the alternative is fighting the app.

URL updates use `replaceState`, not `pushState`: a refresh keeps your tab, but the back button skips past tab switches instead of trapping the user in them. Amplience's router doesn't listen for raw History API calls, so this corrects the URL without provoking a re-render.

#### Interaction with flows-webhooks — read before changing either

[flows-webhooks](../flows-webhooks/README.md) injects a fourth tab into the same tab bar and owns the `#webhooks` hash. Two contracts keep them out of each other's way:

1. **This module only touches Amplience's own three tabs.** It identifies them by their `-tab-<value>` Mantine id suffix, so the injected `flows-webhooks-tab` is ignored and its hash is never overwritten.
2. **This module's URL write is registered in the BUBBLE phase, deliberately.** flows-webhooks clears the hash from a _capture_-phase listener on the same clicks. A capture-phase write here could run first and have its hash wiped immediately afterwards; bubbling puts this one last, so the URL it writes wins. This module _also_ has a capture-phase listener, but it only raises the `tabClickInFlight` flag — it never writes the URL.
3. **A hash this module doesn't own means hands off.** `flowTabFromUrl()` checks the hash _before_ the path and returns null for any hash other than `#runs`. Without that, `/content-flows/reviews#webhooks` let the path win, so activating the Webhook listeners tab from the Reviews tab was instantly undone.

Either module can be toggled off independently without breaking the other.

## Files

- `style-patches.js`: Settings, the gating data attribute, and flow tab URL persistence. (The switcheroo Workforce link was removed in v2.5.1, since the core product now includes it.)
- `style-patches.home.css` / `.account.css` / `.cms.css` / `.dam.css` / `.wf.css`: Style overrides split by product area, loaded per-area from the manifest (`.cms.css` was `.dc.css` before v2.5.1)
- `style-patches.content-form.css`: Style overrides for the content item editor's form. The same React/Mantine form renders in the classic UI (in an iframe on `content-form.extensions.content.amplience.net`) and in the new UI, so this file is loaded in both. Selectors use `data-testid`s and `mantine-*` classes, as the hashed classes differ between builds
- `style-patches.nextgen.css`: Style overrides for the next-gen UI at `nextgen.amplience.net` and `unifiedapp.amplience.net`. It's a separate React/Mantine app, so the legacy `am-*` selectors in the other files don't apply there

## Development Notes

1. Add or update rules in the CSS file for the relevant product area.
2. Keep selectors scoped to `[data-amplience-style-patches="enabled"]`.
3. Reload extension and refresh Amplience pages to test changes.

## Troubleshooting

1. Confirm **Enable Styles Patch** is turned on.
2. Inspect `<html>` and verify `data-amplience-style-patches="enabled"` is present.
3. Check DevTools > Sources > Content scripts to ensure `style-patches.js` is injected.
