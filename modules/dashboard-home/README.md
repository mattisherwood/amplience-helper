[< Back](../../README.md)

# Dashboard Home Module

New UI only. Visiting your home page (`/<username>`) shows a dashboard instead of the app redirecting to the first repository's content list, and clicking the logo at the top of the icon bar takes you there.

## Enable Or Disable

Use either:

- Extension popup: toggle **Enable Dashboard Home**
- Extension options page: toggle **Enable Dashboard Home**

The setting key is `dashboardHomeEnabled` in `chrome.storage.sync`. This module defaults to on. It responds to the toggle live, without a page reload.

The Summary's "Brief me" AI briefing has its own setting, on the options page only: **"Brief me" AI briefing** (`dashboardHomeBriefingEnabled`, on by default, shown while Dashboard Home is on). It also responds live.

## What It Does

- Stops the redirect from `/<username>` to the content list, so the URL stays put
- Fills the page area with the built-in **Overview** dashboard and swaps the header's page tabs for dashboard tabs: Overview first, then any Dashboard-category extensions registered on the hub (the app's own Content tab row is hidden meanwhile)
- Overview has sub-tabs inside the page: **Summary** (content operations across CMS, DAM and Workforce for the selected hub), **Content** (the classic content report), **Assets** and **Automation**
- Makes the logo clickable, going to `/<username>`
- Leaves the icon bar, the hub picker and the AI button usable; choosing any icon-bar entry leaves the dashboard as normal
- Shows the icon-bar's Content entry as inactive while on the dashboard

## Scope

`nextgen.amplience.net` and `unifiedapp.amplience.net` (all paths).

Whether a single-segment URL is the username root is decided by whether the icon bar's links live under it (so `/login` etc. are ignored).

## Implementation Details

### Two scripts

- `dashboard-home.guard.js` runs in the page's own world (`"world": "MAIN"`, `document_start`), because only the page's own `history.replaceState` calls can be intercepted from there.
- `dashboard-home.js` runs in the extension world. It owns the toggle, the placeholder and the logo click, and sets `data-amplience-dashboard-home="enabled"` on `<html>`. The guard and all the CSS key off that attribute, so with the module off the guard does nothing.

### How the redirect is stopped

The redirect is client-side (verified 2026-11-18; the server returns 200): the router calls `history.replaceState` a few times, ending at `/<username>/content/<hub>/content-items?repoId=...`. While on the bare username path, the guard swallows those calls.

The app's router therefore believes it is on the content list while the URL says `/<username>`. That mismatch is why the placeholder is an overlay rather than a route, and it drives two details:

- A replace that follows a real click or keypress is let through (so the user is never trapped), apart from clicks on the logo, which would otherwise let the redirect through (a logo click also clears any input just before it, so the Hotkeys module's `0`, a keypress followed by a click on the logo, works too), and back/forward input (a mouse's side buttons, Alt+Left/Right, Cmd+[ / ]), since going back to an earlier dashboard view makes the router try its redirect again.
- Clicking the icon-bar link for the page the router thinks it is already on does nothing in the app, so after a click on an icon-bar link, if the URL is still the dashboard 150ms later, the module routes to that link itself (`pushState` plus a `popstate` event, as the browser's back button does).

### Selectors

CSS-module class names are hashed, so only `data-testid` / `aria` hooks are used:

| Selector | Used for | If it disappears |
| --- | --- | --- |
| `[data-testid="icon-bar:logo"]` | The logo link | Logo isn't clickable; the dashboard is still reachable by URL |
| `[data-testid="app-header:portal"]` | Where the placeholder's tabs sit; the app's own tab row there is hidden while the placeholder is up | Placeholder isn't shown, or the app's Content tab shows through behind ours |
| `[data-testid="app-shell"] main` | The area the placeholder covers | Placeholder isn't shown |
| `[data-testid="icon-bar"] a[aria-current="page"]` | Un-highlighting Content | Content stays highlighted on the dashboard |

If the placeholder can't be shown, the redirect is still swallowed, so the page would sit on the content list under a `/<username>` URL. If that happens, turn the module off and update the selectors.

### Logo highlight

While the dashboard shows (`data-amplience-dashboard-home-active` on `<html>`), the logo gets the same white rounded tile the icon bar puts behind its active item (the app's hashed `_focus_` span). It is a `::before` on `[data-testid="icon-bar:logo"]` with matching CSS (`inset: 0`, `--mantine-radius-md`, white, `z-index: 0`), and the logo's `svg` is lifted above it; no DOM is injected. If the logo selector disappears the tile just doesn't show.

### Switching hub on the dashboard

The hub picker keeps the current page type when you switch hub, and on the dashboard the router believes it is on the content list, so it would navigate to the new hub's content list. The guard therefore also watches for a click on an option (`.mantine-Combobox-option`) while `[data-testid="hub-select"][data-expanded="true"]` exists, and for 1.5 s afterwards swallows both `pushState` and `replaceState` from the username root. It records the target hub in `data-amplience-dashboard-home-hub`, bumping `-hub-seq`, and `dashboard-home.js` follows it (reloading the tabs and report for the new hub). If either selector changes, a hub switch on the dashboard jumps to content as before.

While the dashboard shows, `dashboard-home.js` also publishes the hub it's showing as `data-amplience-current-hub` on `<html>` (removed when you leave the dashboard, or when no hub is known), for other modules: the Theming module uses it, since the dashboard's URL has no hub in it. It always matches the hub the dashboard shows; it could only disagree with the hub picker if a hub switch went unnoticed (the selectors above), and then the dashboard's figures would be for the old hub too.

### The view in the URL

The chosen dashboard and sub-tab are kept in the URL hash, so Back/Forward, reloads, bookmarks and links all land on the same view:

| Hash | View |
| --- | --- |
| `#overview` | Overview, Summary sub-tab, last 7 days |
| `#overview?days=30` | Overview, Summary sub-tab, last 30 days (any whole number from 1 to 30 works; the switch offers 7 and 30) |
| `#overview/<sub-tab>` | Overview, another sub-tab (`content`, `assets`, `automation`) |
| `#dashboard/<name>` | A dashboard extension, by its registered `name` |

- Clicking a tab or sub-tab adds a history entry (`pushState`, keeping the router's `history.state`); automatic changes replace the current entry instead: writing the view into a URL that has none (arriving by the logo keeps the last view shown), and falling back to Overview when the hub has no dashboard by that name.
- Extensions are named rather than identified: an extension's `id` is different on every hub it's registered on, but its `name` is unique within a hub and usually the same across hubs (schemas refer to extensions by name). So switching hub keeps a dashboard extension open if the new hub has one of the same name.
- The hub isn't in the URL: the app's hub picker owns it, and a second source of truth could show one hub's figures under another's name.
- A sub-tab or period the module doesn't know (`#overview/foo`, `#overview?days=0` or `?days=31`) reads as the default, and the URL is rewritten to match.
- Pushing a hash doesn't wake the app's router; Back/Forward fires `popstate`, which does, and the guard swallows the redirect it then tries. `sync()` follows the hash on `popstate` and on its poll.

### Overview dashboard and its sub-tabs

The first header tab, "Overview", is built into the module (not an extension), so it appears on every hub, and is the default. `dashboard-home.js` draws its page: a header row holding the sub-tabs (and, on Summary only, the period switch at the right), which stays at the top (`position: sticky`) while the sub-tab's content scrolls under it, then the selected sub-tab.

- Sub-tabs: Summary (default), Content, Assets, Automation. They are buttons with `role="tab"`, styled like the app's own `SegmentedControl` (tinted track, the chosen one a white tile with `--mantine-shadow-xs`), but not built from its classes.
- The chosen sub-tab is kept across hub switches and in the URL hash (see above), and switching scrolls back to the top.
- Period switch: "7 days" / "30 days", the same segmented style but as toggle buttons (`aria-pressed`) in a `role="group"`. A period from the URL other than 7 or 30 shows with neither pressed. The header wraps on a narrow pane, so the two controls stack rather than squash.

### Summary sub-tab

`dashboard-home.summary.js` (exposed as `globalThis.AmplienceDashboardHomeSummary.render(container, hub, { open, days })`, where `open(subTabId)` switches sub-tab and `days` is the period, 7 by default) draws the landing view:

- a one-sentence headline, with the "Brief me" button on its right, and the AI briefing card under them once asked for (see [AI briefing](#ai-briefing))
- four stat tiles: Content edited, Assets added, Flow runs, AI credits used
- "Needs you" (assigned to you, reviews open, flow runs waiting for input or failed, content changed since last published, editions starting soon) next to an Activity chart
- one card per product (Content, Assets, Automation, AI usage), each linking to its sub-tab
- Scheduling and Updates from Amplience (from `dashboard-home.panels.js`)
- footnotes for the two "AI credits used" labels (see below)

Each figure is a skeleton (a pulsing `--amplience-dashboard-home-tint` bar, still under `prefers-reduced-motion`) until its group loads, so the layout doesn't jump. A group that fails shows "—" with the reason as a tooltip; the others carry on. The headline is written once the content, assets, flows and credits groups have settled, from whichever loaded. Everything is for the hub chosen in the hub picker, except AI credits, which are organisation-wide.

**Footnotes:** because AI credits are organisation-wide, the stat tile's "AI credits used" carries a `*` ("this month by your organisation") and Activity's "AI credits used" row a `†` ("by your organisation"; its days can reach back into last month, so it isn't "this month"). Each mark is a small button in the link colour: its `title` is the note, and clicking it (or Enter / Space) scrolls to the notes at the foot of the Summary and focuses that note, which is tinted while focused. It's a button rather than a `#` link because the URL hash holds the dashboard's view. The notes at the foot are there for anyone not using a mouse too. The marks and notes live in `NOTES` in `dashboard-home.summary.js`; `noted(node, mark)` adds a mark to a label.

**The period** (7 or 30 days from the switch; 1 to 30 from the URL) sets what the headline, the content edited / assets added / flow runs tiles and their comparisons, "Flow runs failed in the last N days" and the Automation card's "No runs in the last N days" cover; comparisons are with the same number of days before. Activity shows the period but at least 14 days (so a 7-day period shows its comparison too). The AI credits tile and AI usage card stay this month's, and the other Needs you rows aren't about a period. A 1-day period reads "the last day" / "the day before". Up to 30 because beyond it Activity gets too many bars, and the DAM facets slow down (one request with 62 ranges took 2.3s on 2026-12-10, against 0.7s for 32).

The stat tiles and the product cards go 1, 2 or 4 to a row, never 3 (which would leave one on its own row). The Summary is a size container (`container-type: inline-size`), and `@container` rules step the columns up at its width, so they follow the pane (which depends on the app's sidebar) rather than the window: tiles go to 2 at 380px and 4 at 780px, cards to 2 at 480px and 4 at 960px (keeping roughly the 180px / 220px minimum widths the earlier `auto-fit` grids used).

**Light and dark mode:** every colour comes from a variable that follows the app's mode (`data-mantine-color-scheme` on `<html>`), set up once on `#amplience-dashboard-home`: cards use the app's `--app-color-surface-0`, the page behind them `--app-color-surface-1`, raised controls (inactive header tabs) `--app-color-surface-2`; text is `--mantine-color-text`; muted text is a `color-mix()` of the text and background colours (exactly the app's `#597684` in light mode; `--mantine-color-dimmed` is empty in light mode so can't be used); skeletons, tracks and pills are a 10% wash of the text colour; borders and hovers use `--mantine-color-default-border` / `-hover`; the sub-tab track uses the app's own `--segmented-control-bg`. `--mantine-color-white` and `--mantine-color-gray-*` don't change in dark mode, so they're not used for surfaces or text. `color-scheme: dark` is set in dark mode so native controls (the filters' option lists, scrollbars) follow. The only fixed colours left are white text on the dark tooltip and coloured badges, and the white tile behind the logo (as the app's own active icon tile).

**Colours:** accents (the selected header tab, links, the Activity bars, the AI meter at rest) use the app's primary scale (`--mantine-color-primary-3/6/7`), so they take the hub's colour when the Theming module rebuilds that scale on `<body>` (the dashboard's overlay is inside it); each falls back to the app's own blue. Neutral parts (the segmented control's track, skeletons, tooltips) stay as the app's own.

**Activity** is small multiples: one row of daily bars per measure (content items edited, assets added, flow runs, AI credits used) over the period (at least 14 days), each row to its own scale (the measures aren't comparable, so there's no shared axis), with its total over those days beside it. One hue (`--mantine-color-blue-6`, checked for contrast on white), thin bars with 4px rounded tops and 2px gaps on a hairline baseline; a day with nothing has no bar. Hovering a day's column (the whole column is the target) shows "Mon 30 Nov: 12" above it and fades the other bars; each row also has an `aria-label` listing its values. Days are rolling 24-hour windows back from now (how the APIs' relative date ranges work), labelled Today, Yesterday, then by date.

**AI usage** has a meter between the allowance line and the renewal date: its track is the month's allowance, its fill the credits used (from the balance), made of one segment per feature (Workforce flows, Assistant, Alt text, Image editing, Other) sized by its share in the credit report. At rest the segments are all the app's blue, so it reads as one bar and isn't mistaken for a per-feature meter. Hovering or focusing it (it's focusable, so Tab or a tap work too) colours the segments, opens 2px gaps between them and shows a key (swatch, feature, share of the month's allowance; "<1%" for tiny shares) — the shares are whole percents rounded by largest remainder so they add up to the allowance line's figure, matching the segments' widths on the track floating under the bar, so the card doesn't change size. The hover area reaches 8px above and below the 8px bar (padding, offset by negative margins so the layout doesn't move), and the key starts right where it ends, so the pointer can travel down onto the key without leaving it; the key also waits 0.1s before hiding. Each feature has a fixed colour (blue, orange, aqua, violet; grey for Other), checked for colour-blind separation; the key's labels carry the meaning too. The track has an `aria-label` with the total and the split. If the report can't be loaded, the meter still shows the total, unsplit.

"Needs you" counts are muted at 0, and the two failure rows (flow runs, asset publishes) show in the app's error colour above 0. The content edited, assets added and flow runs tiles compare their figure with the same number of days before, as a chevron and percentage then the period ("⌄ 37% vs. previous 7 days"; `change()`), or in words when there's no percentage to give ("Same as the previous 7 days", "None in the previous 7 days"). The chevron is a Tabler-style SVG with an `aria-label` (Up / Down). It and the percentage are in the text colour, never red or green, since more isn't always better (or worse); red stays for failures.

**Links:** the first three stat tiles and every Needs you row lead to where that work is done, at 0 too (the page is still the place to look):

| Tile or row | Opens |
| --- | --- |
| Content items edited, Content changed since last published | The content list (the icon bar's Content link) |
| Assets added | Assets (the icon bar's Assets link) |
| Asset publishes failed | The Assets sub-tab, whose Needs attention panel opens on Publish failed |
| Flow runs | Flow runs (the icon bar's Flows link + `/runs`) |
| Flow runs waiting for input, Flow runs failed | The Automation sub-tab, on its Waiting for input or Failed list (`open("automation", { tab })`) |
| Reviews open | Reviews (the icon bar's Reviews link) |
| Assigned to you | The Content sub-tab, whose Assigned content panel defaults to you |
| Editions starting in the next 48 hours | Scrolls to Scheduling (its Upcoming tab), stopping clear of the sticky page header (`scroll-margin-top`) |

The pages come from the icon bar's own links (`[data-testid="icon-bar-link-content|assets|reviews|flows"]`), so they follow the app's routes; if one disappears, its tile or row isn't clickable. The lists open unfiltered: the app keeps its list filters (status, publishing status, assignee) in memory, not the URL (checked 2026-12-10), so there's no way to link to "failed runs" as such. Asset publishes failed and the two flow run rows point at the Assets and Automation sub-tabs' own lists instead. Each tile or row is clickable as a whole with the panels' `clickableRow`: its label is the one real link (`appLink`, routed in place; Cmd-click and middle-click open a new tab), or a button for the two on-page actions. The AI credits tile has no link (there's no usage page to send it to).

### Summary figures

`dashboard-home.figures.js` (exposed as `globalThis.AmplienceDashboardHomeFigures.load(hub, { orgName, mediaHubTag, days })`, returning a promise per group; and `periodFor(days)`, giving the period's `days`, Activity's length and how far back anything reaches) loads them. Results are kept for a minute per hub (and per period, for the period-based groups), so switching sub-tabs doesn't refetch.

| Group | Source | Gives |
| --- | --- | --- |
| content | `POST /hubs/{id}/content-items/facet` (ENUM `schema`, `assignees`, `publishingStatus`; DATE `lastModifiedDate` ranges) | Items edited in the period and the one before, assigned to you, total, published at latest version (`LATEST`), changed since published (`EARLIER`) |
| editions | `GET /editions/search/findByDate` (`rangeStart=now`, `bounded=true`) | Editions starting in the next 48 hours |
| flows | GraphQL `cmsHub.contentFlows` | Flows, how many enabled or quarantined, their labels by id |
| runs | GraphQL `cmsHub.contentFlowRuns` | Runs in the period and the one before, succeeded / finished, failed, waiting (`PAUSED`, any age), the busiest flow and the flows with failed runs (named from `flows`) |
| reviews | GraphQL `cmsHub.contentReviewTaskFacets(facets: [STATUS])` | Open reviews (`OPEN` + `CHECKED_OUT`), and the count per status (for the AI briefing) |
| credits | GraphQL `organization.creditBalance` | AI credits used, left and allowance this month, when it renews |
| usage | GraphQL `organization.creditTransactionReport(input: { year, month, format: JSON })`, then its signed `reportURL` | Credits per day over Activity's days (this month's report, plus each earlier month those days reach into) and per feature this month |
| assets | DAM API `POST /assets/facets` (enum `type`, `publishStatus`; queries on `created`, `lastPublish.status`, alt text) | Assets added in the period and the one before, total, published, failed publishes, images with alt text |

- **GraphQL ids:** one query lists the user's organisations with their CMS and media hubs (`viewer.organizations`); the organisation is matched by name (the first URL segment) and the CMS hub by name.
- **Media hub:** the one whose `tag` matches the icon bar's Assets link (`[data-testid="icon-bar-link-assets"]`, `/<org>/media/<tag>`), which the app points at the media hub that goes with the current hub; failing that, the organisation's only media hub. DAM calls are scoped the way the app does it: the hub's uuid (from its GraphQL id) appended to the token, `Authorization: Bearer <token>?mediahub=<uuid>`, with `x-amp-mode: UI`.
- **Per day:** content and assets ask for cumulative ranges (last 1, 2, ... days, one per day of Activity, plus the period and twice it) in their one request and subtract; flow runs and credits are bucketed from their rows' dates. Both APIs take any number of days in a range; on 2026-12-10 both answered 16, 32 and 62 ranges in one request (CMS in about 0.1s each; DAM 0.4s, 0.7s and 2.3s).
- **Credit report:** one row per charge (`date` without a zone, so UTC; `source`; `change` in credits; the user, which is ignored). It's used for shape only (when, and on what), never as the total: on one hub (2026-12-10) December's report added up to about 15 credits while the balance said 224 were used; on another they agreed to within a day's lag. The used figure always comes from `creditBalance`. Sources map to features by pattern (`workflow-engine` -> Workforce flows, `assistant` -> Assistant, `alt text` -> Alt text, background removal / shoppable / erase / recolour -> Image editing); anything else is "Other" until it's named.
- **A run's flow is asked for by `id` only.** Asking for `flow { label }` makes the API answer with `cmsHub: null` and no error on some hubs (verified 2026-12-10 on two busy hubs; others are fine), so labels come from the flows list, and a run whose flow isn't in it (deleted) doesn't count towards "Most runs". Any GraphQL answer with no hub now fails with "The API sent back nothing for this hub." rather than a TypeError. Runs load apart from flows, so a problem with runs leaves the flow count showing.
- **Flow runs** have no date filter or total: they're read newest first, 50 a page, until a page reaches back past twice the period (at least 14 days), capped at 10 pages for periods up to 7 days and 20 beyond (1,000 runs). If the cap cuts a window short its count shows with a "+". A null `statuses` filter makes the API answer "User is not authenticated", so the all-runs query leaves the filter out.
- The host gained `graphql(query, variables, allowPartial)` and `dam(path, body, mediaHubId)` for these. The DAM API's QA host (`dam-api.amplience-qa.net`) follows the pattern of the others but hasn't been verified.

### AI briefing

`dashboard-home.briefing.js` (exposed as `globalThis.AmplienceDashboardHomeBriefing.render(hub, { days, link })`, returning `{ button, card, use(figures) }`) adds a "Brief me" button to the right of the Summary's headline. Clicking it sends the Summary's figures to the app's own AI assistant and shows the answer in a "Your briefing" card between the headline and the stat tiles: a status pill (All good / Worth watching / Needs attention), a one-sentence headline, up to four concerns with a severity dot (critical in the error colour, warning amber, info muted), and "Couldn't check: …" for any figure group that failed to load. Each concern links to where its area's work is done, the Summary's choice via `link(area, text, className)`: content, assets and automation open their sub-tabs, reviews the app's Reviews page, scheduling scrolls to Scheduling; credits has no link.

Placed at the top because it summarises the whole page and its height varies (from nothing to four wrapped lines); in the Needs you / Activity row it would squeeze Activity's bars and make the row's height jump.

**The request.** One call, no tools: the assistant gets the figures as JSON (with self-explaining names, e.g. `changedSinceLastPublished`, lower bounds flagged, failed groups listed in `notChecked`) and instructions to use only those figures, and answers to a JSON schema (`text.format: json_schema`, strict): `{ status, headline, concerns: [{ area, severity, text }] }`. The reply is checked (unknown areas and extra concerns are dropped) and shown as text only (`textContent`): never HTML or links from the model. It asks for an answer in the browser's language (`navigator.language`).

It goes through the host's `assistant(orgId, body)`: `POST https://api.amplience.net/assistant/<org GraphQL id>/v1/responses`, `model: "assistant-gateway"`, the signed-in user's token. This is the gateway the app's own assistant panel uses (found in the app bundle, verified 2026-12-10); it isn't a public API and its address could change. It takes an OpenAI-style Responses API request and always answers as a server-sent event stream, so `assistant()` reads the whole stream and takes the text from the `response.completed` event (falling back to the `output_text.delta` pieces). Gateway errors (`{ error: { message } }` or plain text) come back in the usual `{ status, data: { errors } }` shape, so the card shows "Couldn't write a briefing: <reason>" (e.g. "Caller does not have access to the requested organisation").

Measured 2026-12-10: about 1.4s and 0.012 AI credits per briefing (shown in the credit report as "Assistant Gateway /v1/responses (assistant-api)", so the AI usage card counts it under Assistant). For comparison, one step of the assistant panel answering a similar question with its tools cost about 0.3 credits.

**Cost control.** It never runs by itself, only on a click. The answer is kept in `chrome.storage.local` (`dashboardHomeBriefings`, keyed `<hub id>:<days>`) until the end of the day, so the dashboard shows it again for free and the button reads "Refresh briefing"; entries from earlier days are dropped on the next save. A briefing for 7 days isn't shown for 30.

**On/off:** the script sets `data-amplience-dashboard-home-briefing="enabled"` on `<html>` from `dashboardHomeBriefingEnabled` (default on) and follows changes; the CSS hides the button and card without it. `.panel` is a flex box, so the card's `[hidden]` needs its own `display: none`.

The button borrows the header's assistant icon (`[data-testid="chat-panel-toggle"] svg`); without it the button is just text.

The product cards borrow the app's own icons so they match: `[data-testid="icon-bar-link-content|assets|flows"] svg` from the icon bar, and `[data-testid="chat-panel-toggle"] svg` (the header's assistant button) for AI usage. If any of these disappear, that card shows no icon.

### Content sub-tab

`dashboard-home.content.js` (exposed as `globalThis.AmplienceDashboardHomeContent.render(container, hub)`) draws the page in outline straight away (the two panels with skeleton rows, the report card with a skeleton item count and an empty pulsing ring per chart), then fills each part in place as it loads. It is the old UI's content report as six SVG donuts (content type, assigned to, status, publish status, last modified, locale) with the title in the middle and a tooltip (`label (count)`) on hover. It is built into the module, not an extension, so it appears on every hub.

- **Data:** one `POST /hubs/{id}/content-items/facet?query=status:"ACTIVE"` with ENUM facets (`schema`, `assignees`, `workflow.state`, `publishingStatus`, `locale`) plus four named DATE facets on `lastModifiedDate` (7/30/90/365 days; these are cumulative, so the script subtracts them into separate slices, and "Older" is the total minus the year). The total is the sum of the `schema` counts.
- **Names:** content type labels from `/content-types` (`settings.label`, matched on `contentTypeUri`), workflow states from `/workflow-states`, users from the auth service's `/users` (via the host). Any of these failing just falls back to ids.
- **Filter:** a native `<select>` styled as a pill ("Repository [ All ]"), top-right of the report body on the item-count row. Repositories come from `/content-repositories`; choosing one re-runs only the facet request with `contentRepositoryId:"<id>"` added to the query (names are fetched once), and the latest choice wins if you change it mid-load. No other filters yet.
- **Colours:** largest slice first, clockwise from 12 o'clock; "none" slices (unassigned, no status, unpublished, not localised) are pale lavender; publish status and last modified use fixed colours.
- **Layout (both reports):** the donuts go 1, 2, 3 or 6 to a row, so six always fill their rows (the old `auto-fit` grid left one on its own). The report card is a size container named `report`; the steps are at 500px, 740px and 1460px of its width, keeping each cell about 240px or more. Each donut is at most 220px across.
- **Shared:** `AmplienceDashboardHomeContent.charts` exposes `donut`, `skeletonDonut`, `colour`, `localeLabel`, `repositoryFilter` and `NEUTRAL` for the Assets sub-tab's report.

### Assets sub-tab

`dashboard-home.assets.js` (exposed as `globalThis.AmplienceDashboardHomeAssets.render(container, hub)`) is laid out like the Content sub-tab, for the media hub that goes with the hub (the Summary's choice: the icon bar's Assets link, else the organisation's only media hub; `AmplienceDashboardHomeFigures.mediaHub()`). It draws in outline straight away and fills in place.

- **Needs attention:** three tabs (the panels' `tabBar`), each a list newest change first, with a count badge from one facet request: Publish failed (`lastPublish.status:FAILED`), No alt text (`type:image AND -altText.defaultDescription:*`) and Not published (`publishStatus:NOT_PUBLISHED`, whatever its age: unpublished assets are effectively drafts). Opens on Publish failed, which is where the Summary's "Asset publishes failed" row lands.
- **Recently added:** the latest uploads (`sort=created:desc`).
- **Rows:** a 36px thumbnail (the asset's `thumbURL` from `thumbs.amplience.net`; an empty tile for assets without one, such as text), the name (in full on hover), repository · type, and when it changed (Needs attention) or was added (Recently added). Rows aren't links: the app has no address for a single asset (opening one only adds a Preview tab on the Assets page; checked 2026-12-10), and assets carry no user, so there's no "by". The panels' `row()` leaves a row plain when its title isn't a link or button.
- **Asset report:** an asset count and a Repository filter (from `GET /buckets`; the app's own sidebar calls them repositories), then six donuts: Type, File type (`file.type`), Publish status (Published, Not published, Publishing), Alt text (images with and without), Image width (under 800px, 800–2,999px, 3,000px and over, one hue darker as they widen) and Locale (with "Not localised" as the rest). One `POST /assets/facets` (enum facets plus counted searches); a repository adds `query: "bucketID:<id>"` to the body. The total is the sum of the type counts.
- **Data:** the DAM API with the user's token scoped to the media hub. The lists are `GET /assets?q=<search>&sort=<field>:desc&n=<size>&s=0`, whose `numFound` is the total. The host's `dam(path, body, mediaHubId)` now does a GET when there's no body.
- **Left out:** who uploaded or changed an asset (no user on assets), where an asset is used (no lookup from asset to content), storage used (sizes can't be summed by the API) and delivery stats (no API).

### Automation sub-tab

`dashboard-home.automation.js` (exposed as `globalThis.AmplienceDashboardHomeAutomation.render(container, hub, { tab })`, `tab` being the Needs attention tab to open on) covers Workforce for the hub, laid out like the other two: two panels, then a Flows table. Counts are over the last 30 days whatever the Summary's period (a week of runs is often too few to judge a success rate). It draws in outline straight away and fills in place.

- **Needs attention:** three tabs with counts. Failed: runs that failed in the last 30 days, newest first, each with its error message (the last `ContentFlowErrorEvent` / `ContentFlowActionErrorEvent` in the run's `events`; often just "An internal error occurred"). Waiting for input: `PAUSED` runs, any age. Reviews: open and checked-out review tasks, soonest due first ("Due in 2 days", "Overdue: …", "No due date"). The counts are the Summary's 30-day figures (failed, waiting, open reviews).
- **Recent runs:** the latest runs with their status icon and what started them ("Webhook: <listener>", or "Run by <name>").
- **Flows:** a table of every flow (paged 50 at a time, up to 500): name, status (Enabled; Disabled muted; Quarantined, which the platform sets, in the error colour), trigger (Webhook, Form, Schedule, else named from the trigger's action), runs and the share of finished runs that completed in the last 30 days, and last run (`lastRunDate`). The success rate is coloured from red (0%) through orange and yellow to green (100%): the cell gets the rate as `--amplience-dashboard-home-success`, and CSS turns it into an `oklch()` hue from 27 to 145 at a fixed lightness (0.55 in light mode, 0.8 in dark), so every step is equally legible (at least 4.6:1 on the light card, 7.7:1 on the dark one). Sorted by runs, then last run. The run counts come from the Summary's 30-day run read (`perFlow` on the runs figures; up to 1,000 runs, with a note under the table if there were more). On a narrow pane the table scrolls sideways.
- **Links:** runs and flows open in the app at `<the icon bar's Flows link>/<flowId>` and `…/<flowId>/run/<runId>`, with GraphQL ids, as the app's own links (checked 2026-12-10). Review rows open the Reviews page: a single review's address isn't known yet (no hub with reviews to check on).
- **Data:** GraphQL `cmsHub.contentFlows` (with `lastRunDate` and `triggers { action }`), `cmsHub.contentFlowRuns` (`filter: { statuses: [...] }` for Failed and Waiting; `events` for errors; `invoker` for who or what started it) and `cmsHub.contentReviewTasks(filter: { status: [OPEN, CHECKED_OUT] }, sortBy: { key: DUE_DATE, order: ASC })`. Pages hold at most 50. Since asking a run for more than its flow's id has made the API send back no hub on some hubs, each list that asks for extra fields asks again without them if it gets no hub (the extras then just don't show).
- **Left out:** AI credits per flow (the credit report names the action, not the flow), exact totals on busy hubs (the API has no counts, so a hub with over 1,000 runs in 30 days shows a lower bound), per-person views, and when a webhook listener last fired (it isn't recorded).
- **Figures:** `AmplienceDashboardHomeFigures.load()` now returns getters, so a caller only loads the groups it reads (this tab reads runs and reviews); `cmsHubId(hub, { orgName })` gives the hub's GraphQL id.

### Classic dashboard panels

`dashboard-home.panels.js` (loaded before `dashboard-home.summary.js` and `dashboard-home.content.js`, exposed as `globalThis.AmplienceDashboardHomePanels`) rebuilds the classic dashboard's other panels. `render(container, hub, lookups)` puts Assigned content and Recently edited in a responsive 2-column grid above the content report, reusing the Content sub-tab's lookups (type, state and user names; states carry their `color`). `scheduling(hub)` and `updates()` return the Scheduling and Updates from Amplience panels, which sit at the bottom of the Summary sub-tab. `appLink(href, text, className)` and `clickableRow(item, link)` are shared with the Summary for its links (`link` may also be a button), and `card`, `tabBar`, `pagedList`, `row`, `timeAgo` and `statusIcon` (which now also draws flow run statuses) with the Assets and Automation sub-tabs, so their panels match these. A row's subtitle may be text or a node.

Every list shows a skeleton on its first load; later loads (Show more, a filter change) fade the current list instead. Skeletons are built from the same elements and classes as what they stand in for, with grey bars where the text goes, so they take the real line heights and spacing and nothing moves when content arrives: item rows (`skeletonRows`: icon, title over subtitle, side text) and Amplience updates (`skeletonPosts`: title, date, text, link) each end with a "Show more" line; `skeletonCard(title, { filters: true })` adds a row of filter pills (Assigned content); `skeleton-pill` is a filter pill's place (also where the content report's repository filter goes); the Summary headline is three lines. `skeleton(width, className)` and `skeletonCard(title, options)` are exported so the summary and content scripts use the same placeholders. Measured 2026-12-10 against the filled page (the real scripts and stylesheet in a mock of the app, loading vs filled): every part within 1px.

| Panel | Source | Notes |
| --- | --- | --- |
| Assigned content | `POST /hubs/{id}/content-items/facet?query=status:"ACTIVE"[ contentRepositoryId:"…"]&sort=lastModifiedDate,desc` with `returnEntities: true` and ENUM filters on `assignees` / `workflow.state` | Defaults to you. "Me" is `meta.principal["user-id"]` from the auth service's `GET /permissions` (what the classic app uses; `host.currentUserId()`). Filters: Repository, Assignee (Me, Anyone, Unassigned, each user), Status. Status lists only statuses with items for the current repository and assignee, with counts, from a `workflow.state` facet on the same request (`withStates`); the API applies the other filters to those counts but not the status filter itself. |
| Recently edited | Same facet call, no filters | The classic "Recent activity" is a per-browser list of items opened in the classic app (its own local storage), so it can't carry over; this shows the hub's latest edits and who made them instead. `lastModifiedBy` can't be filtered on ("not a valid field"), so it isn't limited to you. Editors who aren't hub users are left unnamed. Its Editions tab isn't rebuilt; Scheduling covers editions. |
| Scheduling | `GET /editions/search/findByDate?hubId=…&projection=withEvent`, where `bounded=true` means the whole edition is inside the range and `bounded=false` that it overlaps it: Upcoming `rangeStart=now&bounded=true&sort=start,asc` (starts after now, soonest first); Current `rangeStart=now&rangeEnd=now&bounded=false&sort=end,asc` (live now, ending soonest first); Past `rangeEnd=now&bounded=true&sort=end,desc` (ended before now, latest first). Verified against real editions. | Replaces the classic tabs (Upcoming / Ending soon / Past, whose Past also listed editions still running). The number of live editions shows on the Current tab. Each row has the edition's status icon (draft, scheduled, in progress, published, failed) left of its name, and "Starts: / Ends: / Ended:" over the date range on the right. The new UI has no planning pages, so editions open in the classic app in a new tab (`app.amplience.net/content/#!/<hub>/planning/edition/<eventId>/<editionId>/`). |
| Updates from Amplience | `https://ampproduct-doc.cdn.content.amplience.net/content/key/announcements?depth=all&format=inlined` (public, no token) | Fields: `title`, `description` (light markdown: `**bold**` kept, `[text](url)` reduced to text, all inserted as text), `date` (`"YYYY-MM-DD HH:MM"`), `type` (Release/News), `url` (only `https:` links). Each post is a single link to its `url` (new tab), with "Find out more →" as a span inside, and the same hover as the rows. Fetched once per page. |

Content item rows show the publish status icon left of the title, as the classic lists do (`publishingStatus`: `LATEST` filled cloud with a tick, `EARLIER` outline cloud, `NONE` dashed circle; name on hover). The icons are simple SVGs drawn in `panels.js` (`ICONS`), not the classic app's assets.

Changes from the classic panels: filters are inline dropdowns that apply straight away (no filter dialog with Apply); lists load 5 rows (updates: 3) and grow with "Show more" instead of a page-size picker; status pills show the full status name (truncated with the full name on hover, text colour picked for contrast); content item and edition rows are clickable as a whole, with a hover background (`--mantine-color-default-hover`) and pointer; the title stays the one real link (keyboard focus, open in new tab), and clicks elsewhere in the row are passed on to it (`clickableRow`), so the icon, pill and time tooltips still work and middle-clicking a row opens it in a new tab. Content items open in the new UI without a reload; dates are relative with the exact time on hover.

Not rebuilt: the classic dashboard's banner, the assignee avatars, and filtering by several assignees or statuses at once.

### Dashboard extensions host

`dashboard-home.host.js` (loaded first, before `dashboard-home.panels.js`, `dashboard-home.summary.js`, `dashboard-home.content.js` and `dashboard-home.js`, exposed as `globalThis.AmplienceDashboardHomeHost`) lets Dashboard-category extensions registered on the current hub run on the page until the app does it natively.

- **Which hub:** the hub name from the last `/<username>/content|flows/<hub>` URL seen, or from the redirect the guard swallowed (`data-amplience-dashboard-home-hub` on `<html>`). No hub known: the page asks the user to open one first.
- **Registry:** two steps, each cached per page (failures aren't, so they're retried next time). `findHub(name)` pages through `GET /v2/content/hubs` to match the hub by `name`; `listDashboards(hub)` lists its extensions and keeps `category: DASHBOARD` + `status: ACTIVE`. Each becomes a header tab after Overview. Sandbox flags and READ/EDIT permissions come from the registration's `settings`.
- **Loading:** Overview's tab and page show straight away, in outline (skeletons, with no hub needed), while the hub is found; the page then fills in, and the extensions' tabs are added when they're listed. If the extension list fails, Overview keeps working and a quiet "Hub dashboards unavailable" note (the reason in its tooltip) follows its tab. If the hub itself can't be found, the page says so instead. When switching hub with an extension's tab open, the page stays empty until the new hub's list is in, then shows that extension if the hub has it, or Overview if not.
- **Host protocol:** a hand-written version of the host side of `dc-extensions-sdk` / `message-event-channel` (`mc-name` handshake over a MessagePort, `mc-handshake`, `context-get`, `dc-management-sdk-js:request`). Anything else is rejected with 501.
- **Auth:** API calls use the signed-in user's own Auth0 access token, read from localStorage (`getAccessToken`, same logic as `flows-webhooks.core.js`, duplicated on purpose). It is only ever used in this script's `fetch` calls; the extension sees responses, never the token. Requests are only sent to the Amplience API origins, and writes need the extension's Modify permission. Worth stating in the Web Store privacy disclosure.
- **Known gaps:** `applicationNavigator` links point at the classic app (`allow-top-navigation` is needed for them to work); `sdk.users.list()` works (it reads the auth service's `/users`), but its GraphQL organisation-member lookup is rejected, so org members who are not in that list will be missing. Other GraphQL requests are unsupported.

## Troubleshooting

1. Confirm **Enable Dashboard Home** is on.
2. Visit `https://unifiedapp.amplience.net/<username>`; the placeholder should show and the URL should stay put.
3. In DevTools, check `<html>` has `data-amplience-dashboard-home="enabled"`.
4. Check both `dashboard-home.guard.js` (page world) and `dashboard-home.js` are injected.
