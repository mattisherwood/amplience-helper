# Status Manager Changelog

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
