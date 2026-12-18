# Style Patches Changelog

## 2026-12-17 (extension v2.16.0)

### Fixed

- New UI, dark mode: the search box's "Filters" button label was invisible (dark navy text on a dark navy background) and hard to read once filters were applied. It now uses the text colour, keeping the native highlight colour on hover, focus and while open.

## 2026-12-16 (extension v2.15.0)

### Fixed

- New UI asset grid cards: the app's workflow status badge sits over the thumbnail and its light colours are see-through, so it could be hard to read over a photo. Its button (`[data-testid="resource-card-actions"] button[aria-label="Change workflow status"]`) now gets `background: var(--mantine-color-body)` and `border-radius: var(--mantine-radius-sm)`.

## 2026-12-10 (extension v2.12.4)

### Fixed

- New UI resource cards: the thumbnail card rules (title bar, actions overlay, 300/240 ratio, zero padding, hidden overflow, spinner and hover-reveal fixes) applied to every `[data-testid="resource-card-shell"]`, including flow cards, which were squashed to the ratio with their padding removed and their `_bottomSection_` footer clipped. They're now scoped to cards with a preview section (`:has(> .mantine-Stack-root > .mantine-Card-section)`): content items (library and "Choose content") and assets. The scope is wrapped in `:where()` so specificity is unchanged.
- The v2.12.0 "dynamic height" rules (`height: 100%` on the card and its wrapper, 1rem above the footer) are now flow cards only (`:has(> [class*="_bottomSection_"])`). Content cards size by their ratio either way.
- The keyboard focus ring is now its own rule for every resource card (content, asset and flow), placed after the thumbnail block so it still wins over a selected card's outline.
- Thumbnail cards' title bar in dark mode: its background was 80% white, under the dark theme's white text. It's now 80% of `--mantine-color-body` via `color-mix(in srgb, … 80%, transparent)` (the variable is hex, so `rgba()` can't take it), which is white in light mode and the dark background in dark mode.

## 2026-12-10 (extension v2.12.3)

### Changed

- A few minor tweaks to the content-item cards for better alignment.

## 2026-12-09 (extension v2.12.2)

### Added

- New UI thumbnail cards: a keyboard focus ring on the card (`:focus-visible`, 2px primary outline, offset 2px); natively a focused card shows no change.
- New UI thumbnail cards: the hover-only buttons (`._hoverReveal_*`: actions menu, empty status, empty assignee) also show while the card or one of its buttons has keyboard focus, along with the actions bar's gradient and the assignee slide-in. Natively they stay at opacity 0, so tabbing landed on invisible buttons. Uses `:focus-visible`, not `:focus-within`, so a mouse click doesn't leave them showing.

### Changed

- New UI thumbnail cards: the preview's loading spinner (Mantine `LoadingOverlay`, natively `z-index: 400`) is set to `z-index: 0`, so it stays over the preview but behind the card's actions (status, assignee) and Functional Patches' "+" add button, instead of covering them while the preview loads.
- New UI thumbnail cards: the loading spinner is centred on the whole card rather than just the preview below the title row (moved up by half the row's height: 16.5px, or 20px on cards with the ⋯ Actions button), so it lines up with the "+" add button.
- New UI content editor Navigator (items with child items): the header's collapse chevron is always visible and vertically centred, instead of showing only on hover, ~3px high.
- New UI content preview header: the "Preview" title is hidden, and the controls wrap within their own section so the buttons on the right stay in the top-right corner.
- New UI content preview: the visualisation, locale and device dropdowns show their selected value instead of only an icon. Each sizes to its value (`field-sizing: content`) up to 180px, then truncates with an ellipsis (a fade while focused, as Chrome hides the ellipsis on focused inputs).

## 2026-12-09 (extension v2.12.1)

### Added

- Tiny bit of transition on the visualisation device frame

### Changed

- New UI content editor: the locale switcher is a pill, so it's clearly a dropdown.
- New UI page headers wrap their controls onto a second row instead of squeezing the title, and the content editor's toolbar above the form is tighter.

## 2026-12-03 (extension v2.12.0)

### Added

- **Compact localised fields** sub-option on the options page (`compactLocalisedFieldsEnabled`, default on), shown only while Style Patches is on and reflected as `data-amplience-compact-localised-fields` on `<html>`.
  - Content item editor, both UIs: in a field-level localised field, each locale's badge moves into a column to the left of its input, and the title and description that natively repeat above every locale are hidden visually (they stay in the label for screen readers). The badge column is sized by CSS subgrid to the widest badge, so the inputs line up. Each badge is baseline-aligned with its input's text, so it stays on the first line of a multi-line textarea. A character count stays visible, right-aligned under its input.
  - Only locale rows that are a plain Mantine input (`.mantine-InputWrapper-root`: text, textarea, number, select…) go side by side; any other kind of field keeps spanning the full width.
- **Stack localised fields** sub-option, nested under Compact localised fields on the options page (`stackLocalisedFieldsEnabled`, default off), shown only while that is on and reflected as `data-amplience-stack-localised-fields` on `<html>`.
  - Goes further than compact: only the first locale's row shows, with the edges of up to two "cards" peeking out below it. Hovering over it, focus inside it, or a locale failing validation (`aria-invalid="true"`) expands the rest. The other rows stay in the DOM at height 0, so keyboard and screen-reader users can still reach them.
  - Short delays before expanding (so scrolling past doesn't open every stack) and collapsing. Height animates to `auto` via `interpolate-size`.
  - "First" means the first locale in the hub's order: the form doesn't mark a default locale, so CSS can't pick one.
- **Device frames on scaled previews** sub-option on the options page (`previewDeviceFramesEnabled`, default on), shown only while Style Patches is on and reflected as `data-amplience-preview-device-frames` on `<html>`.
  - Content preview, both UIs: with Scale ticked, draws a phone, tablet, laptop or iMac-style monitor around the preview, picked by container queries on the device's size. CSS only, in `style-patches.nextgen.css` and `style-patches.cms.css`.
- New `style-patches.content-form.css`, loaded both on `content-form.extensions.content.amplience.net` (the classic UI's content form iframe) and on the new UI, since the same Mantine form renders in both.

### Changed

- Content preview toolbar, both UIs: controls wrap onto more rows in a narrow pane, and the dropdowns are pills. Replaces the classic UI's negative-margin rule on those buttons.
- `style-patches.js` now reflects its sub-options from one key-to-attribute map (`SUB_OPTION_ATTRIBUTES`) instead of a function per sub-option.

### Fixed

- Tiny tweak to allow dynamic height on resource cards in the new UI.

## 2026-11-17 (extension v2.6.2)

### Changed

- Pinned tabs are icon-only only while the workbench's `_tabTrack_*` has a tab in it (`:has([class*="_tabTrack_"] > *)`); otherwise the full labels show.

## 2026-11-17 (extension v2.6.1)

### Added

- **Show pinned tabs as icons** sub-option on the options page (`pinnedTabsIconsEnabled`, default on), shown only while Style Patches is on and reflected as `data-amplience-pinned-tabs-icons` on `<html>`.

### Changed

- Layout of Development Overview page fixed for smaller screens.
- New UI workbench: the pinned tabs (Flows, Runs, Webhook listeners) are icon-only until hovered or keyboard-focused, when the label slides open. Matched on hashed-class prefixes (`_pinnedTabs_`, `_tabTitle_`, …), so if those change the full labels show.

## 2026-11-04 (extension v2.6.0)

### Changed

- New UI flow editor (`style-patches.nextgen.css`): the icon bar's **Runs** tab (`[data-testid="icon-bar-tab-runs"]`) now shows `player-track-next` instead of `history`. Natively it reused the Version History icon, which has users expecting it to open flow version history, and will clash outright once that feature ships. `player-track-next` is the icon the app already uses for Runs elsewhere (e.g. the "View all runs" button).
  - Pure CSS: the two `<path>`s of the Tabler `history` SVG get new path data via the CSS `d` property, so size, stroke width, colour and hover/active states stay native. Any third path is hidden in case the history icon grows one.
  - Scoped to `svg.tabler-icon-history`, so if Amplience changes the testid or fixes the icon itself, the rule stops matching and the native icon shows.

### Notes

- New UI only. The classic flow editor has no icon bar (it uses Build/Test tabs), so nothing changes there.

## 2026-11-02 (extension v2.5.5)

### Changed

- `style-patches.nextgen.css` also loads on `https://unifiedapp.amplience.net/*`, where the new UI now lives.
- Slightly less visual emphasis on the primary app subtitle

## 2026-10-07 (extension v2.5.1)

### Changed

- App switcher restyled for the core product's new title + subtitle markup:
  - Account (`style-patches.account.css`): colours move from `.switcheroo-item__parent-wrapper > span` up to the wrapper itself; `.switcheroo-item__title` / `__subtitle` inherit colour, subtitle at weight 400. The Workforce colours now target the native `a[href="/content-studio"]` link. Secondary links darken to `#29333f` on hover.
  - DAM (`style-patches.dam.css`): `.switcheroo__primary-app-text` replaces `.switcheroo__primary-app-text-content`; title/subtitle inherit colour (including on hover), subtitle at weight 400. Primary app icon left margin reset, secondary icons filled `#597684`, and secondary text and icons darken to `#29333f` on hover.
  - CMS (`style-patches.cms.css`): normal line-height on `.am-switcheroo__primary-text` / `-subtitle`, subtitle at weight 400. Secondary links (`.am-switcheroo__secondary`) styled `rgb(89, 118, 132)`, darkening to `#29333f` on hover.
- Homepage (`style-patches.home.css`): styles the new `.apps__title` heading (centred, 0.8 opacity), lets `.apps__wrapper` size to content, widens the primary card gap from 8px to 24px, zeroes the margins on the card icon, text and button, and adds bottom spacing to `.apps__image-studio`. The full-card click target (`.button::before`) is kept.

### Added

- `style-patches.nextgen.css`, loaded on `https://nextgen.amplience.net/*` along with `style-patches.js` (which sets the `data-amplience-style-patches` gate there too). The flow tab URL logic in the JS stays dormant on nextgen, since its flows route is `/:org/flows/:hub` rather than `/content-flows`.
  - Sortable table headers (`th.amplience-TableThSortable-root`) get a `primary-2` hover background.
  - Resource cards (`[data-testid="resource-card-shell"]`): overflow is hidden so the rounded corners show. The selected state uses a 1px border plus outline, so selecting a card no longer nudges the layout. The preview area (`.mantine-Card-section`) loses its inline padding.
  - Card actions sit in an absolute overlay along the bottom of the thumbnail, with a gradient that fades in on hover. The locale badge comes first, and the badge before it moves to the right. The assignee avatar and the empty label button get white pill backgrounds.
  - On cards without a label, the assignee avatar sits where the label would be (`margin-left: -34px`) and slides over on hover. The avatar is pushed, not the label button, because the label button has to stay in the layout (even at opacity 0) for the label modal to open.
  - Dark-mode fixes, under `[data-mantine-color-scheme="dark"]`:
    - `--mantine-color-azure-0`…`3` are mapped to `--app-color-surface-1`.
    - Repository item borders use `--item-border-color`.
    - Chips, repository control hovers and table-row hovers use `--app-color-surface-2`.
    - Ghost buttons hover to `primary-9`.
    - The generic `thead th` hover is cleared, and sortable headers hover to `aqua-8`.

### Renamed

- `style-patches.dc.css` → `style-patches.cms.css`, to match the product's new CMS naming. Both manifest entries that load it (`app.amplience.net/content/*` and the `content-form.extensions.content.amplience.net` iframe) are updated.

### Removed

- The injected Workforce link in the app switcher — Amplience now ships its own. `createWorkforceLink()`, `insertWorkforceLink()` and `removeWorkforceLink()` (and their calls from the patch observer and `applyStylesSetting()`) are removed from `style-patches.js`, and the injected-link `display: contents` rule is gone from the account CSS.

### Notes

- The patch observer still drives flow tab URL persistence; only the switcher link side of it has been retired.

---

## 2026-09-03 (extension v2.5.0)

### Added

- Flow tab URL persistence. Amplience's flow tab bar sets its initial tab from the URL but never writes back to it, so a refresh threw you onto whatever tab the URL still named, and Runs couldn't be linked to at all. Tab clicks now update the URL: Flows to the bare `/content-flows`, Runs to `#runs`, Reviews to its real `/content-flows/reviews` route.

### Fixed

- Clicking Flows from Runs or Reviews needed two clicks — the first moved the URL but not the content. `restoreTabFromUrl()` runs from a `MutationObserver` callback, which is a microtask, so on a real click it fired ~200ms _before_ the click reached this module's own listener, read the URL of the tab the user had just left, and clicked back to it. Now guarded two ways: each URL is reconciled at most once (`reconciledUrl`), and restore is suppressed for the whole click window (`tabClickInFlight`, raised on capture and released once the URL is written, with a 1s backstop).
- Clicking the flows-webhooks "Webhooks" tab while on the Reviews tab did nothing. `flowTabFromUrl()` let the `/content-flows/reviews` path outrank the `#webhooks` hash, so restore clicked Reviews — and that click tore the Webhooks view straight back down. The hash is now checked before the path, and any hash this module doesn't own means hands off.

### Notes

- The hybrid route/hash scheme is forced by the product: `reviews` is a real route, but `/content-flows/runs` and `/content-flows/flows` render an empty page, so `runs` can only use a hash.
- Restoring clicks Amplience's own tab rather than touching React state, so a core rework of tab switching still runs through whatever replaces it.
- `replaceState` rather than `pushState`, so the back button skips past tab switches.
- Two contracts keep this clear of the flows-webhooks module, which injects a fourth tab into the same bar and owns `#webhooks`: this patch only acts on tabs with a `-tab-<value>` Mantine id, and its click listener is registered in the **bubble** phase so it runs after that module's capture-phase hash clearing. See the module README before changing either.
- The internal `switcherooObserver` was renamed `patchObserver`, since it now drives the tab restore as well as the app-switcher link.

---

## 2026-08-14 (extension v2.4.12)

### Fixed

- Update padding targeting to better match the latest interface updates.

---

## 2026-07-03 (extension v2.4.11)

### Fixed

- Fine-tune the manifest to load the files at the right times.

---

## 2026-07-03 (extension v2.4.10)

### Fixed

- Re-add responsive width fix on homepage

---

## 2026-07-03 (extension v2.4.9)

### Fixed

- Scoped the patches to only load on their product area. This has a slight performance benefit, but also avoids accidentally styling a different part of the product.

---

## 2026-06-30 (extension v2.4.8)

### Added

- Improved the layout CSS for the thumbnail cards, tabs & field groups UI.

### Removed

- Removed the Monaco scroll bug fix, as it's now been fixed within the core product.

---

## 2026-06-23 (extension v2.4.5)

### Fixed

- Fixed Workforce app link in hub switcher (was pointing to `/content/`, now correctly points to `/content-studio/`).
- Improved Workforce CSS with clearer section comments for better maintainability; tightened styling for flow detail and review panel layouts.

---

## 2026-06-11 (extension v2.4.4)

### Added

- Added defensive Workforce flow-page CSS for tighter viewports, including improved wrapping/spacing for header actions and review panel controls.
- Added a Workforce override for `--text-line-clamp` to reduce truncation issues caused by inline styles in flow UI surfaces.

### Notes

- New rules are scoped under `data-amplience-style-patches="enabled"` and are intended to improve degradation rather than force a full layout redesign.

---

## 2026-05-21 (extension v2.4.2)

### Fixed

- Extended the fix for the monaco scroll bug to include modals

---

## 2026-05-19 (extension v2.4.1)

### Added

- Defined `--mantine-radius-sm: 6px` on `#root` in the Workforce stylesheet, providing a consistent radius token(also used by other modules Flows Filter, Flows Migration) that is small enough so it works for both buttons and tags.

### Fixed

- Workforce flow-detail header: button row (`> .mantine-Flex-root`) now wraps at narrow widths and aligns to the right fitting better on small screens.
- Workforce flow-detail header: reduced gap and removed stray right margin from the title element so the layout stays tidy no matter how many buttons.

---

## 2026-05-14 (extension v2.3.9)

### Fixed

- Fixed z-index issue in Workforce/Dynamic Content app header to prevent overlap with other UI elements.
- Fixed an issue with Monaco Editor in the core Workforce Flows UI.

### Notes

- The z-index fix is implemented in the new `style-patches.wf.css` file, scoped to the `data-amplience-style-patches="enabled"` attribute.
- The Monaco Editor fix is implemented in the `style-patches.js` file.

---

## 2026-05-09 (extension v2.3.8)

### Added

- Added DAM-specific switcher menu patches (`style-patches.dam.css`) for consistent sizing, spacing, icon alignment, and hover behaviour.
- Added a Workforce link insertion in the switcher app list while Style Patches is enabled.

### Changed

- Expanded DC switcher and masthead responsiveness, including improved menu sizing and wrap behaviour at narrower widths.
- Refined top-level homepage app-card layout spacing and typography flow for better readability.

### Notes

- The inserted Workforce link is removed when Style Patches is disabled.

---

## 2026-05-07 (extension v2.3.5)

### Changed

- Separated style patches for different areas into separate files
- Improved patch coverage
- Specified minimum-width which each file helps support down to

---

## 2026-04-24 (extension v2.2.2)

- Made top-level homepage more responsive

---

## 2026-04-16 (extension v2.2)

- Fixed content folder tree including icons
- Made dashboards more responsive

---

## 2026-03-25 (extension v2.0)

### Changed

- No functional changes. Extension restructured and renamed; module migrated to unified toggle system.

---

## 2026-02-24 (extension v1.2)

### Added

- `stylesEnabled` setting in `chrome.storage.sync`.
- UI toggle in extension options page to enable/disable style patches.

---

## 2026-01-23 (extension v1.1)

### Changed

- Cleaner top-nav item interactions.

---

## 2026-01-23 (extension v1.0)

### Added

- Initial release.
- Responsive header: better wrapping and sizing for the main navigation bar.
- Flexible layout: removed minimum width constraints for better viewport compatibility.
- Enhanced table readability: improved column widths in content view lists.
