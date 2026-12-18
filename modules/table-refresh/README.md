[< Back](../../README.md)

# Table Refresh Module

Adds a refresh button next to the search box on the new UI's **Flow runs** and **Reviews** screens, so you can reload the list (to see new runs, status changes or new reviews) without reloading the whole page. Your search and filters are kept.

## Enable Or Disable

Use either:

- Extension popup: toggle **Enable Table Refresh**
- Extension options page: toggle **Enable Table Refresh**

The setting key is `tableRefreshEnabled` in `chrome.storage.sync`. It defaults to on, and turning it off removes the buttons straight away, without a reload.

**Auto-refresh** is a sub-option on the options page only (shown while Table Refresh is on): a dropdown of Off, every 30, 60 or 90 seconds, every 2 minutes or every 5 minutes. The key is `tableRefreshAutoInterval`, in seconds (`0` = off, the default; any value not in that list counts as off). Changes apply straight away.

## What It Does

- Adds an icon-only button (the same Tabler "refresh" icon the app uses) between the search box and the ⋮ (More actions) menu.
- Clicking it refetches just that list. While the list reloads, the icon spins (with reduced motion it dims instead) and the table fades to 0.8 opacity (0.15s ease-in, and back). Rows stay clickable: a refresh takes a fraction of a second and the rows are the same items, so blocking clicks would mostly feel like lag. Blocking with `pointer-events: none` wouldn't stop keyboard users either.
- The app already has this refresh, under ⋮ > "Refresh". This module makes it one click away, and removes the duplicate:
  - **Reviews:** the ⋮ menu also has "Bulk search", so only the Refresh item is hidden.
  - **Flow runs:** Refresh is the ⋮ menu's only item, so the ⋮ button is hidden.
  - Both come back as soon as our button goes (module off, or the button couldn't be added).

## Auto-refresh

While it's on and you're on Flow runs or Reviews, that list is refreshed in the background on the chosen interval:

- The refresh icon spins, but the table isn't dimmed and nothing is announced to screen readers, so it doesn't disturb you.
- The button's tooltip says it's on, e.g. "Refresh (auto-refreshes every 60 seconds)".
- It's skipped while the tab is hidden, and runs as soon as you come back to the tab if one came due.
- It's skipped while a refresh is already running.
- Any refresh, manual or auto, restarts the countdown, so a manual refresh doesn't get an auto one straight after it.
- Ticked rows, search and filters survive a refresh (checked 2026-12-17), so there's no need to pause it while you're selecting rows.

It uses the same refetch as the button, via `refresh(button, isAuto)` in `table-refresh.js`, and a single `setTimeout` chain (`scheduleAuto()`). On other screens the timer just reschedules itself.

## Scope

New UI only: `nextgen.amplience.net/*` and `unifiedapp.amplience.net/*`. The button appears only on:

- Flow runs: `/:org/flows/:hub/runs`
- Reviews: `/:org/reviews/:hub`

## Accessibility

- A real `<button type="button">`, so it's in the tab order and works with Enter and Space.
- Accessible name "Refresh flow runs" / "Refresh reviews" (`aria-label`); `title="Refresh"` gives the hover tooltip.
- `aria-busy="true"` on the button and the table while the list reloads; a polite `role="status"` live region then announces "Flow runs refreshed" / "Reviews refreshed".
- A 28 × 28 px target (above the WCAG 2.2 24 px minimum), a visible `:focus-visible` outline, and colours from Mantine's theme variables, so it follows light and dark mode.
- The hidden native menu item also drops out of the menu's arrow-key navigation.

## Implementation Details

### Files

- `table-refresh.js`: isolated content script. Adds and removes the buttons, handles the toggle and talks to the bridge.
- `table-refresh.css`: button styles, all scoped to `html[data-amplience-table-refresh="enabled"]`.
- `table-refresh.bridge.js`: runs in the page's own world (`"world": "MAIN"`) so it can reach the app's Redux store.

### Styling

Matches the app's ghost ActionIcon (the ⋮ button beside it), checked 2026-12-17:

| Property        | Value                                      |
| --------------- | ------------------------------------------ |
| Size            | `--ai-size-md` (28px)                      |
| Border radius   | `--mantine-radius-xs` (4px)                |
| Colour          | `--mantine-color-dark-text`                |
| Hover background | `--mantine-color-primary-1`               |
| Icon            | `--amplience-icon-size-md` (24px), stroke `--amplience-icon-stroke-md` |

The button sits in a block `<span>`, as the ⋮ button does. That span's line box sets the button's vertical offset, so the two line up exactly.

### Dimming the table

The table is `[data-testid="table"]` in the page body, the next sibling of the `[data-pageheader-root]` that holds our button (both screens, verified 2026-12-17). While reloading it gets `data-amplience-table-refreshing` and `aria-busy="true"`. The fade transition is applied by CSS to that table whenever our button is in its header (`[data-pageheader-root]:has(…wrap) ~ * [data-testid="table"]`), so it fades both ways. The table element survives the refetch, so the marker stays on until the refetch finishes. **If the testid changes:** the table just isn't dimmed.

### Where the button goes

Each screen is found by its search box's `data-testid`, which sits directly in the page header's end slot (`[data-pageheader-end]`) next to the `actions-bar` (verified 2026-12-17):

| Screen    | Search box testid          |
| --------- | -------------------------- |
| Flow runs | `flow-runs-library:search` |
| Reviews   | `reviews:search`           |

The button (in its span) is inserted as the search box's next sibling, never inside the `actions-bar`, which has its own overflow measuring. A `MutationObserver` puts it back if React re-renders the header or the route changes.

**If a testid changes:** no button appears on that screen. Nothing else is affected, and ⋮ > "Refresh" still works.

### How it refreshes

Both lists are RTK Query endpoints on the app's `graphQLApi` slice (verified 2026-12-17):

| Screen    | Endpoint                 | Tag provided         |
| --------- | ------------------------ | -------------------- |
| Flow runs | `getContentFlowRunsHub`  | `ContentFlowRuns`    |
| Reviews   | `getContentReviewTasks`  | `ContentReviewTasks` |

On click, the content script fires `amplience-helper:refresh-table` on `document`. The bridge invalidates both tags (only lists that are on screen refetch), watches the store until those queries stop fetching (capped at 15 s), then fires `amplience-helper:table-refreshed`. The events carry no data, so a page script firing them can do no more than cause a harmless refetch. This follows the same pattern as the Flows Filter and Flows Webhooks bridges.

Native ⋮ > "Refresh" calls the query's own `refetch()`. Tag invalidation gives the same result and doesn't depend on the menu's DOM.

**If the store or tags are renamed:** the bridge still fires the done event (so the button never stays busy) but nothing refetches. The content script also stops the spinner after 16 s if the bridge doesn't answer.

### Hiding the native Refresh

The ⋮ menu is built by an ActionsBar component from an `actions` prop, `[{ id, label, icon, onClick, placement? }]` (verified 2026-12-17):

| Screen    | Actions                                      |
| --------- | -------------------------------------------- |
| Flow runs | `refresh-flow-runs-list`                     |
| Reviews   | `refresh-reviews`, `open-bulk-search-modal`  |

When a header gets our button, the content script fires `amplience-helper:table-refresh-scan`. The bridge reads each header actions-bar's `actions` prop from React's fiber and sets `data-amplience-helper-refresh-action` on it:

- `only`: every action's id matches `/(^|-)refresh(-|$)/`. CSS hides that actions-bar while our button is in the same header (`[data-pageheader-end]:has(> .amplience-helper-table-refresh-wrap)`).
- `others`: it has a Refresh action and others. Only the menu item is hidden.
- `none`: no Refresh action, or the prop couldn't be read. Nothing is hidden.

Mantine portals the menu to `<body>`, and the app's ⋮ trigger doesn't carry the id that the menu's `aria-labelledby` points at, so menu and trigger can't be linked through the DOM. Instead, a click (or Enter/Space) on an `only`/`others` ⋮ in a header with our button is noted. The newest `[data-menu-dropdown]` that appears within 2 s is then treated as that menu. Its item with a Tabler refresh icon (`svg.tabler-icon-refresh`) gets `hidden`, a `data-amplience-helper-hidden` marker (CSS `display: none`, since Mantine's item styles override `[hidden]`), and loses `data-menu-item`, so Mantine's arrow-key navigation skips it. It isn't removed, because React owns it. Turning the module off restores it.

**If the prop or ids change:** the bar is marked `none` and both the ⋮ and its Refresh item stay, so you get a duplicate rather than a missing feature.

## Possible Follow-ups

- More tables (content items, assets, flows list): add a row to `TABLES` and its tag to the bridge.
- Separate auto-refresh intervals per table, if they're ever needed.
