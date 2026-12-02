[< Back](../../README.md)

# Status Manager Module

Hides workflow statuses that have been retired from the status pickers in the CMS.

Amplience doesn't let you delete a workflow status once it has been created, so duplicate or retired statuses stay in every status picker. Rename one so it ends in **"(Archived)"** (e.g. "New (Archived)") using Amplience's own status settings, and this module keeps it out of the pickers. Rename it back to bring it back.

It also adds the status pill and picker to the new UI's content item editor, which doesn't have one yet.

## Enable Or Disable

Use either:

- Extension popup: toggle **Enable Status Manager**
- Extension options page: toggle **Enable Status Manager**

The setting key is `statusManagerEnabled` in `chrome.storage.sync`. It defaults to `true`; it has no effect until a status is renamed to end in "(Archived)".

## What It Does

Any status picker option whose name ends in "(Archived)" (case-insensitive, trailing spaces ignored) is hidden.

| UI                            | Where                                                          | Picker element                                                                                                                       |
| ----------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Classic (`app.amplience.net`) | Content list (thumbnail and table), bulk-actions bar, edit form | `.md-panel.am-workflow-state-selector md-menu-item.am-workflow-state-selector__menu-item` (opened by `<am-workflow-state-selector>`) |
| New UI (`unifiedapp` / `nextgen`) | Content list (thumbnail and table)                         | `[role="menu"]` whose `aria-labelledby` points at a `button[aria-label="Change status"]`, then its `[role="menuitem"]` options       |

Content that already has an archived status keeps showing it on its status badge, so nothing is lost; the archived status just can't be picked again.

### Editor status picker (new UI)

In the new UI's content item editor, a status pill appears in the header bar after the assignee avatar, as in the classic editor. Click it to pick a status (or "No status"); archived statuses aren't listed. The pill re-reads the status when you return to the editor or the browser tab, in case it was changed elsewhere. If you can't change statuses, the pill is shown but disabled.

## How It Works

`status-manager.js` sets `data-amplience-status-manager="enabled"` on `<html>` and watches the page with a `MutationObserver`, because both apps render their status menus into a body-level portal only when opened (and the new UI fills in the options a moment later). On each change it tags archived options with `data-amplience-status-archived`, and `status-manager.css` hides tagged options while the module is enabled. Tagging is batched into a microtask, so it lands before the menu is painted.

Options are only tagged, never removed, so the apps' own selection logic is untouched. Tagged options also get `data-disabled`, which the new UI's (Mantine) arrow-key navigation uses to skip items; without it, arrow keys get stuck trying to focus the hidden option. The classic menu has no arrow-key navigation, so this has no effect there.

Turning the module off removes the `<html>` attribute, stops the observer and clears both attributes from any open menu, so archived statuses reappear straight away.

### Editor status picker (new UI)

`status-manager.nextgen.js` watches for the editor's header bar (found from the editor-only `[data-testid="content-editor:view"]` select, then the `[data-testid="inline:assignee"]` slot in the same bar) and inserts its own pill and menu after the assignee. The pill's wrapper borrows the assignee slot's class so the spacing matches.

Data comes from the Content Management API with the signed-in user's token (the same approach as Dashboard Home and Flows Webhooks): `GET /content-items/{id}`, then the hub (matched by the name in the editor URL, as Dashboard Home does, since items and repositories don't carry their hub's id) and `GET /hubs/{hubId}/workflow-states` (cached per hub). Changing the status re-reads the item for its current version and makes the call the management SDK's `assignWorkflowState()` makes: `PATCH` the item's `edit-workflow` link with `{ version, state }`.

That bumps the item's version, but the open editor keeps its own copy of the version (`contentEditor.sessions[…].nodes[id].latest.version`) and saves with it, so the next Save would fail with a version conflict. So the content script fires an `amplience-helper:content-item-version-changed` DOM event (detail: JSON `{ id, version }`), and `status-manager.bridge.js`, running in the page's own world, finds the app's Redux store and dispatches `contentEditor/nodeRenamed` (same label, new version) for every open editor session holding the item. That's what the app itself does after renaming an item outside the editor. It only ever moves the version forward.

Editor saves only send the body and version, so they never overwrite the status.

Known limitation: the content list keeps showing the old status until it's reloaded (or the filters change). That's how the new UI's list treats any change made outside it (classic app, other users, API). Patching the list's cache was tried, but the list refetches from a search index that lags behind the change, so the old status came back.

## Files

- `status-manager.js`: Finds status picker options in both UIs, tags archived ones and handles the toggle
- `status-manager.css`: Hides tagged options while the module is enabled
- `status-manager.nextgen.js`: The new UI editor's status pill and picker
- `status-manager.nextgen.css`: Styles for the pill and picker
- `status-manager.bridge.js`: Page-world bridge that keeps the open editor's copy of the item version in step after a status change

## Development Notes

1. The two selectors above are the only DOM dependencies. If either stops matching after an Amplience release, nothing gets tagged and every status shows as normal.
2. The new UI's menu is identified by its trigger's `aria-label="Change status"`, not by Mantine's hashed class names, which change between builds.
3. Matching uses each option's full `textContent`. That's fine because the status name is always last (the classic menu's tick icon is a ligature that comes first).
4. Filters are deliberately left alone, so you can still filter by an archived status to find content that needs moving off it.
5. The editor picker's DOM dependencies are the two test ids above. If either changes, no pill is added. The bridge depends on the `contentEditor/nodeRenamed` action (verified 2026-12-02). If that changes, statuses still change, but Save in an editor that was already open may hit a version conflict until the page is reloaded.
6. Once Amplience adds its own status picker to the new UI editor, retire `status-manager.nextgen.js`, its CSS and the bridge.

## Troubleshooting

1. Confirm **Enable Status Manager** is turned on.
2. Check the status name really ends in "(Archived)".
3. Inspect `<html>` and verify `data-amplience-status-manager="enabled"` is present.
4. Open the picker and inspect an archived option. If it lacks `data-amplience-status-archived`, the picker's markup has probably changed; update the selector in `status-manager.js`.
5. No pill in the new UI editor: check the header bar still has `[data-testid="content-editor:view"]` and `[data-testid="inline:assignee"]`, and look for `[Amplience Helper] status-manager` messages in the console.
6. Save fails after changing the status in the new UI editor: look for "app store not found" in the console; the bridge's store lookup or the `contentEditor` slice has probably changed.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
