# Table Refresh Changelog

## 2026-12-17 (extension v2.16.0)

### Added

- New Table Refresh module: a refresh icon button next to the search box on the new UI's Flow runs and Reviews screens that reloads just that list, keeping your search and filters.
- `table-refresh.bridge.js` (page world) refetches the lists by invalidating the `ContentFlowRuns` and `ContentReviewTasks` RTK Query tags, then reports when the refetch has finished.
- New `tableRefreshEnabled` toggle in `chrome.storage.sync`, wired into both popup and options.

- Removes the duplicate: hides the app's own Refresh item from that header's ⋮ menu, and hides the ⋮ button when Refresh was its only item (as on Flow runs). Both come back when the module is off. The bridge reads the ⋮ menu's `actions` prop to tell which case applies.
- Optional auto-refresh (options page): Off / 30 / 60 / 90 seconds / 2 / 5 minutes, stored as `tableRefreshAutoInterval` (seconds, default 0 = off). Refreshes in the background: the icon spins, but the table isn't dimmed and nothing is announced. Skipped while the tab is hidden (caught up on return) or a refresh is running; any refresh restarts the countdown.
- Manual refreshes only: the table fades to 0.8 opacity (0.15s ease-in) and is marked `aria-busy` while it reloads; rows stay clickable.
- Styled to match the ⋮ ghost ActionIcon next to it (radius, colour, hover, alignment), including its primary-9 hover in dark mode.

### Notes

- Defaults to on.
- Accessible name "Refresh flow runs" / "Refresh reviews", "Refresh" tooltip, `aria-busy` while loading, a polite live-region announcement when done, and a reduced-motion fallback for the spinner.
- If the app's search-box testids or RTK tags change, the button won't appear or won't refresh. The native ⋮ > "Refresh" is unaffected.
