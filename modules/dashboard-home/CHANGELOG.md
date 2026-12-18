# Dashboard Home Changelog

## 2026-12-18 (extension v2.16.0)

### Changed

- The AI usage meter's key shows each feature's share of the month's allowance, not of the credits used, so its figures add up to the allowance line's percentage and match the segments' widths. `allowanceShares()` rounds by largest remainder so the whole percents sum to the headline's rounded figure; a feature that rounds to nothing still reads "<1%". The key's title is now "Allowance used, by feature", and the track's `aria-label` lists the same figures. The unused `share()` helper is gone.

## 2026-12-11 (extension v2.14.1)

### Changed

- The Summary's two "AI credits used" labels (the stat tile and Activity's row) carry a footnote mark, as they're organisation-wide while the rest of the Summary is the hub's: "*this month by your organisation" on the tile, "†by your organisation" on Activity's row (its days can reach back into last month). The mark shows its note as a tooltip and, clicked, scrolls to the notes repeated at the foot of the Summary (for anyone not using a mouse too) and highlights that note. `stat(label, to, mark)` and Activity's `[key, label, mark]` take the mark; the notes live in `NOTES`.
- The "Brief me" button's tooltip says a briefing uses "< 0.1 AI credits" instead of "a small amount".

## 2026-12-10 (extension v2.14.0)

### Added

- AI briefing (`dashboard-home.briefing.js`): a "Brief me" button beside the Summary's headline sends the Summary's figures to the app's own AI assistant, and shows its answer in a "Your briefing" card under the headline: a status (All good / Worth watching / Needs attention), a one-line headline and up to four concerns, each linking to where that work is done. One request without tools (about 1.4s and 0.012 AI credits, measured 2026-12-10), only on a click; the answer is kept for the rest of the day per hub and period. Text only, never HTML from the model. Has its own option, `dashboardHomeBriefingEnabled` (on by default).
- The host gains `assistant(orgId, body)`, for the assistant's gateway (`/assistant/<org id>/v1/responses`; not a public API), reading its event stream to the end.
- Figures: reviews also give their count per status, flows how many are quarantined, and runs which flows failed (for the briefing). `load()` also returns `context` (the organisation and hub ids).

## 2026-12-10 (extension v2.13.0)

### Changed

- The built-in dashboard tab is now "Overview" (was "Content overview"), still first and the default, followed by the hub's own dashboard extensions.
- Overview has sub-tabs inside the page, in a header that stays put while the page scrolls: Summary (default), Content, Assets and Automation. They look like the app's own segmented controls.
- The content report and the Assigned content and Recently edited panels moved to the Content sub-tab (`dashboard-home.overview.js` renamed to `dashboard-home.content.js`, now `AmplienceDashboardHomeContent`). Its "Content Operations Dashboard" heading is gone; the sub-tabs head the page instead.
- Scheduling and Updates from Amplience moved to the Summary sub-tab. `AmplienceDashboardHomePanels.render` now draws only Assigned content and Recently edited; the other two are `scheduling(hub)` and `updates()`.

### Added

- Summary sub-tab (`dashboard-home.summary.js`): headline, four stat tiles (Content edited, Assets added, Flow runs, AI credits used), Needs you, Activity, and a card per product (Content, Assets, Automation, AI usage) linking to its sub-tab. The product cards use the app's own icons. Figures are skeletons for now (no data fetched yet); the same skeletons will show while data loads.
- Assets and Automation sub-tabs, as "Coming soon." placeholders.
- No more "Loading dashboards…": the Overview tab shows straight away, in outline with skeletons, while the hub is looked up, then fills in; the hub's own dashboards' tabs join it when they're listed.
- If the hub's dashboard extensions can't be listed, Overview still works and a quiet "Hub dashboards unavailable" note (with the reason as a tooltip) follows its tab, instead of an error replacing the whole page. The host's `listDashboards(hubName)` is split into `findHub(hubName)` and `listDashboards(hub)` for this.
- The chosen dashboard and sub-tab are kept in the URL hash (`#overview`, `#overview/content`, `#dashboard/<name>`), so Back/Forward moves between them, and reloads, bookmarks and links open the same view. Clicks add history entries; automatic changes (default view, falling back to Overview) replace the current one. Dashboard extensions are matched by registered name, so switching hub keeps one open if the new hub has one of the same name. The guard no longer treats back/forward input (mouse side buttons, Alt+Left/Right, Cmd+[ / ]) as the user leaving, so going back between views can't let the app's redirect through.
- Summary figures (`dashboard-home.figures.js`): the stat tiles (content items edited, assets added, flow runs, AI credits used), Needs you (assigned to you, reviews open, flow runs waiting or failed, asset publishes failed, content changed since last published, editions starting in the next 48 hours), the product cards and the headline now show live figures for the selected hub (AI credits for the organisation). Each group loads and fails on its own; a failed one shows "—" with the reason on hover. Uses the Content Management API, GraphQL and the DAM API, with the signed-in user's token; the host gains `graphql()` and `dam()`.
- Summary Activity: daily bars for the last 14 days (content items edited, assets added, flow runs, AI credits used), one row per measure with its total, a tooltip per day. AI usage card: a meter of this month's allowance used, which on hover or focus splits into features (Workforce flows, Assistant, Alt text, Image editing) with a key. Credits per day and per feature come from the organisation's AI credit report, used for shape only (the totals stay with the credit balance, as the report can lag well behind it).
- The Summary's stat tiles and product cards go 1, 2 or 4 to a row (never 3, which left one on its own), based on the dashboard pane's width (container queries).
- Publishes the hub the dashboard is showing as `data-amplience-current-hub` on `<html>` while it shows, so the Theming module can colour the dashboard for that hub.
- The dashboard's accents (selected tab, links, Activity bars, AI meter) follow the hub's theme colour, via the app's `--mantine-color-primary-*` scale, falling back to its blue.
- Fixed: on some hubs every flow figure showed "—" ("Cannot read properties of null"). Asking for a run's flow label makes the API return no hub; runs now ask for the flow's id and take labels from the flows list. Flow runs and the flow count also load separately now, so one failing doesn't hide the other.
- Dark mode: the dashboard now follows the app's light/dark mode. Fixed whites and greys (which Mantine doesn't change in dark mode) are replaced by the app's surface tokens (`--app-color-surface-0/1/2`), `--mantine-color-text` and mixes of it, so cards, text, placeholders and controls read properly in both.
- Skeletons now match what replaces them: they're built from the real row, post and filter elements, so nothing shifts when content loads (the headline, list rows, Amplience updates, the Assigned content filters and the report's filter were up to 200px off before).
- Summary period switch: "7 days" / "30 days" at the right of the page header, on the Summary only. The headline, the content edited / assets added / flow runs tiles and their comparisons, failed flow runs and "No runs in the last N days" follow it; Activity shows 14 days for 7, 30 for 30. Kept in the URL as `#overview?days=30`, which also takes any whole number from 1 to 30 (out of range reads as 7 and the URL is corrected). `AmplienceDashboardHomeFigures.load` takes `days` and gains `periodFor(days)`; flow runs read up to 20 pages for periods over 7 days. The page header wraps on a narrow pane.
- Summary links: the Content items edited, Assets added and Flow runs tiles and every Needs you row now open where that work is done: the content list, Assets, flow runs or Reviews (from the icon bar's links; unfiltered, as the app doesn't keep its list filters in the URL), the Content sub-tab for Assigned to you, and Scheduling (scrolled to) for editions starting soon. Whole tiles and rows are clickable, with Cmd-click / middle-click opening a new tab. The panels script now shares `appLink` (with an optional class) and `clickableRow` (which also takes a button).
- Fixed: the Hotkeys module's `0` went to the dashboard and straight back to content. The guard counted the keypress as the user's own navigation and let the app's redirect through; a click on the logo (which is what `0` does) now clears that.
- The stat tiles' comparisons are shorter: "⌄ 37% vs. previous 7 days" (a chevron and percentage in the text colour, then the period) instead of "Down 37% on the 7 days before"; "Same as" and "None in the previous 7 days" stay in words.
- Assets sub-tab (`dashboard-home.assets.js`), replacing its "Coming soon.": Needs attention (assets whose last publish failed, images with no alt text, assets not published; a tab each with a count), Recently added, and an asset report of six donuts (type, file type, publish status, alt text, image width, locale) with a Repository filter. Rows show a thumbnail but aren't links, as the app has no address for a single asset. Data from the DAM API (`GET /assets`, `POST /assets/facets`, `GET /buckets`). The Summary's "Asset publishes failed" row now opens it.
- Automation sub-tab (`dashboard-home.automation.js`), replacing its "Coming soon.": Needs attention (runs failed in the last 30 days with their error message, runs waiting for input, open reviews; a tab each with a count), Recent runs (with what started them), and a Flows table (status, trigger, runs and success rate over 30 days, coloured red through to green, last run). Runs and flows open in the app; reviews open the Reviews page. The Summary's "Flow runs waiting for input" and "Flow runs failed" rows now open it on the matching list. `AmplienceDashboardHomeFigures.load()` returns getters (each group loads only when read) and gains `cmsHubId()`; the runs figures gain `perFlow`.
- Both reports' donuts go 1, 2, 3 or 6 to a row (by the report card's width), so all six fill their rows, and are at most 220px across.
- Loading skeletons on the Content sub-tab: the panels and report card show straight away in outline (skeleton rows, item count and empty donut rings) instead of "Loading report…", and fill in place. Every panel list (also Scheduling and Updates on Summary) shows skeleton rows on its first load.

## 2026-12-03 (extension v2.12.0)

### Changed

- Assigned content's Status filter lists only the statuses that have items for the current repository and assignee, each with its count (from a `workflow.state` facet on the same request; the API applies the other filters to those counts but not the status filter itself). The chosen status stays listed even if it drops to zero.

## 2026-11-30 (extension v2.8.0)

### Added

- Panels above the Content overview's content report, for parity with the classic dashboard (`dashboard-home.panels.js`): Assigned content (defaults to you; inline Repository, Assignee and Status filters), Recently edited (the hub's latest edits and who made them), Scheduling (upcoming, current and past editions, opening in the classic app) and Updates from Amplience (the public announcements feed).
- `host.currentUserId()`: the signed-in user's id from the auth service's `/permissions`.
- Status icons left of each row's title: publish status on content items (published latest, published earlier version, not published) and the edition's status in Scheduling, where the time reads "Starts: / Ends: / Ended:" from the edition's own dates over its date range.

## 2026-11-19 (extension v2.7.2)

### Changed

- The module is now enabled by default (`dashboardHomeEnabled` defaults to `true` in `popup.js`, `options.js` and `dashboard-home.js`). Anyone who has already switched it on or off keeps their choice.

## 2026-11-19 (extension v2.7.1)

### Removed

- The temporary support for the old live build (the `TEMP-LIVE` block in `dashboard-home.js` that cancelled the logo's link to the media page). The new build is live, where the logo is a plain element, so it is no longer needed.

### Fixed

- The Content overview tab was blank: `dashboard-home.overview.js` was missing from the content script list in `manifest.json`, so `AmplienceDashboardHomeOverview` was undefined and rendering threw. Now loaded after `dashboard-home.host.js` and before `dashboard-home.js`.

## 2026-11-18 (extension v2.7.0)

### Added

- New optional Dashboard Home module for the new UI.
- The page shows the Dashboard-category extensions registered on the current hub as tabs, each run in a sandboxed iframe with the extension host protocol handled by `dashboard-home.host.js`. API calls use the signed-in user's own token, limited to the extension's registered Read/Modify permissions.
- A built-in "Content overview" tab, first in the list and shown by default: six donut charts (content type, assigned to, status, publish status, last modified, locale) with hover tooltips, a "Content Operations Dashboard" title, and a Repository filter (default All) to restrict the counts to one content repository.
- Switching hub from the dashboard keeps you on the dashboard (showing the new hub's content overview and dashboards) instead of jumping to the content list.
- The logo gets the same white highlight tile as the icon bar's active items while the dashboard is showing.
- Stops the redirect from `/<username>` to the content list and shows a placeholder dashboard there instead.
- Clicking the logo at the top of the icon bar now goes to the dashboard.
- Also works on the current live build (logo already a link) until the new build goes live. The live-only part is marked `TEMP-LIVE` in `dashboard-home.js`.
- New `dashboardHomeEnabled` toggle stored in `chrome.storage.sync`, wired into both popup and options.

### Notes

- Module defaults to off.
- Relies on `data-testid` hooks for the logo, header and page area; if they change, the logo stops being clickable or the placeholder isn't shown.
