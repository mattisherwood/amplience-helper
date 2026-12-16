# Status Manager Changelog

## 2026-12-16 (extension v2.15.0)

### Added

- Asset workflow status in the new UI's DAM, beyond the grid cards (`status-manager.assets.js`): a "Status" column in the table view, a badge over each gallery card's bottom-left corner, and a badge after the publish status badge in the Asset info panel (asset preview and the library's side panel). Each opens a picker with the app's five fixed statuses.
  - Writes with the call the app's grid pill makes: `PUT https://dam-api.amplience.net/v1.5.0/assets` with `{ mode: "overwrite", assets: [{ id, workflow: { status } }] }`, the token as `Bearer <token>?mediahub=<id>` and `x-amp-mode: UI`.
  - New sub-option `assetStatusEnabled` (options page only, default off); active only while `statusManagerEnabled` is also on.
- Bridge (job 4): tags gallery cards and Asset info panels with `data-amplience-asset-id` (from React props), answers `amplience-helper:asset-statuses-request` with the media hub id and every cached asset status (from the `damApi` query cache), and after `amplience-helper:asset-changed` invalidates the `Asset` (that id) and `Asset`/`FACETS` tags, as the app does.

### Changed

- `status-manager.api.js` also exposes `getAccessToken`, for the DAM API calls.

## 2026-12-04 (extension v2.12.0)

### Fixed

- The new UI editor's status pill now appears after drilling into a child item. Drilling down changes the URL to `.../content-items/editor:<top-level item id>~0`, which the URL pattern didn't match, and the child's own id isn't in the URL at all.
  - `status-manager.nextgen.js` now accepts both URL forms, and asks the bridge which item is showing (`amplience-helper:editor-item-request` event; the answer is left in `data-amplience-editor-item` on `<html>`).
  - `status-manager.bridge.js` answers from the editor tab's `editorSelectedNode` (`contentItemsWorkbench.tabs.entities["editor:<id>"].state`), falling back to the URL's item if the store can't be read.

## 2026-12-03 (extension v2.11.2)

### Added

- Archive button on the new UI's Settings > Workflow statuses page (`status-manager.settings.js`): a third action button on each row, cloned from the row's "Copy status ID" button, that renames the status to "<name> (Archived)" or back again via `PATCH /workflow-states/{id}`.
- Rows of archived statuses get `data-archived` and are dimmed, except the colour preview badge.
- Bridge: after a rename, invalidates the `WorkflowState` LIST tag on `restApi` so the table and the app's status pickers show the new name.

### Changed

- The token lookup and API helper moved from `status-manager.nextgen.js` into a shared `status-manager.api.js`.

## 2026-12-02 (extension v2.10.0)

### Added

- Status pill and picker in the new UI's content item editor header, after the assignee avatar (`status-manager.nextgen.js` + `.nextgen.css`). Archived statuses aren't offered; an item that already has one still shows it.
  - Reads the item and the hub's workflow states from the Content Management API with the signed-in user's token; changes the status by `PATCH`ing the item's `edit-workflow` link with `{ version, state }`.
- `status-manager.bridge.js` (page world): after a status change, dispatches `contentEditor/nodeRenamed` with the item's new version to every open editor session, so the next Save doesn't hit a version conflict.

### Notes

- The content list keeps showing the old status until reloaded, as it does for any change made outside it (classic app, other users, API).

## 2026-12-02 (extension v2.9.0)

### Added

- New module that hides workflow statuses ending in "(Archived)" from the status pickers, as Amplience doesn't allow statuses to be deleted.
  - Classic UI: content list (thumbnail and table views), bulk-actions bar and edit form, via `.md-panel.am-workflow-state-selector md-menu-item.am-workflow-state-selector__menu-item`.
  - New UI: content list (thumbnail and table views), via the `[role="menu"]` labelled by `button[aria-label="Change status"]`.
- Status badges on content that already has an archived status are left as they are.
- New `statusManagerEnabled` toggle in `chrome.storage.sync` (default `true`), wired into popup and options.
- Attribute-scoped styling via `data-amplience-status-manager="enabled"`; turning it off shows archived statuses again without a reload.
