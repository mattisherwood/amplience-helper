# Status Manager Changelog

## 2026-12-02 (extension v2.9.0)

### Added

- New module that hides workflow statuses ending in "(Archived)" from the status pickers, as Amplience doesn't allow statuses to be deleted.
  - Classic UI: content list (thumbnail and table views), bulk-actions bar and edit form, via `.md-panel.am-workflow-state-selector md-menu-item.am-workflow-state-selector__menu-item`.
  - New UI: content list (thumbnail and table views), via the `[role="menu"]` labelled by `button[aria-label="Change status"]`.
- Status badges on content that already has an archived status are left as they are.
- New `statusManagerEnabled` toggle in `chrome.storage.sync` (default `true`), wired into popup and options.
- Attribute-scoped styling via `data-amplience-status-manager="enabled"`; turning it off shows archived statuses again without a reload.
