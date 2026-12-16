[< Back](../../README.md)

# Status Manager Module

Hides workflow statuses that have been retired from the status pickers in the CMS.

Amplience doesn't let you delete a workflow status once it has been created, so duplicate or retired statuses stay in every status picker. Rename one so it ends in **"(Archived)"** (e.g. "New (Archived)") using Amplience's own status settings, and this module keeps it out of the pickers. Rename it back to bring it back.

It also adds the status pill and picker to the new UI's content item editor, which doesn't have one yet, and an archive button to each status on the new UI's Settings > Workflow statuses page. Optionally, it shows assets' workflow status in the new UI's DAM table and gallery views and Asset info panel, which natively only show it on grid cards.

## Enable Or Disable

Use either:

- Extension popup: toggle **Enable Status Manager**
- Extension options page: toggle **Enable Status Manager**

The setting key is `statusManagerEnabled` in `chrome.storage.sync`. It defaults to `true`; it has no effect until a status is renamed to end in "(Archived)".

The asset status views have their own sub-option on the options page, **Asset workflow status in more views** (`assetStatusEnabled`, default `false`). They run only while both keys are on.

## What It Does

Any status picker option whose name ends in "(Archived)" (case-insensitive, trailing spaces ignored) is hidden.

| UI                            | Where                                                          | Picker element                                                                                                                       |
| ----------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Classic (`app.amplience.net`) | Content list (thumbnail and table), bulk-actions bar, edit form | `.md-panel.am-workflow-state-selector md-menu-item.am-workflow-state-selector__menu-item` (opened by `<am-workflow-state-selector>`) |
| New UI (`unifiedapp` / `nextgen`) | Content list (thumbnail and table)                         | `[role="menu"]` whose `aria-labelledby` points at a `button[aria-label="Change status"]`, then its `[role="menuitem"]` options       |

Content that already has an archived status keeps showing it on its status badge, so nothing is lost; the archived status just can't be picked again.

### Editor status picker (new UI)

In the new UI's content item editor, a status pill appears in the header bar after the assignee avatar, as in the classic editor. Click it to pick a status (or "No status"); archived statuses aren't listed. It follows you when you drill into a child item from the Navigator. The pill re-reads the status when you return to the editor or the browser tab, in case it was changed elsewhere. If you can't change statuses, the pill is shown but disabled.

### Archive button on the workflow statuses settings page (new UI)

On Settings > Workflow statuses in the new UI, each status row gets a third action button (an archive box) after Update and Copy status ID. Clicking it renames the status to "<name> (Archived)", or back to "<name>" if it's already archived. Archived rows are dimmed, apart from their colour preview.

### Asset workflow status (new UI)

In the new UI's assets screens (`/<org>/media/<hub>`), the app shows an asset's workflow status only on grid cards. With the sub-option on, the same badge and picker appear:

- **Table view:** a "Status" column after "Type".
- **Gallery view:** over each card's bottom-left corner, clear of the title the card shows at the top on hover.
- **Asset info panel** (the asset preview, and the library's side panel): after the publish status badge.

Pick Draft, In Review, Approved, Rejected or Archived. Like the grid, there's no way to clear a status. An asset with no status shows a tag icon (as the grid does); in the table and gallery it only appears while you hover over or tab into the row or card. Archived statuses aren't hidden: asset statuses are a fixed list, not the hub's renamable workflow statuses.

Each status change saves a new revision of the asset (the app's own grid pill does the same), so a published asset then shows "Published (not latest)".

## How It Works

`status-manager.js` sets `data-amplience-status-manager="enabled"` on `<html>` and watches the page with a `MutationObserver`, because both apps render their status menus into a body-level portal only when opened (and the new UI fills in the options a moment later). On each change it tags archived options with `data-amplience-status-archived`, and `status-manager.css` hides tagged options while the module is enabled. Tagging is batched into a microtask, so it lands before the menu is painted.

Options are only tagged, never removed, so the apps' own selection logic is untouched. Tagged options also get `data-disabled`, which the new UI's (Mantine) arrow-key navigation uses to skip items; without it, arrow keys get stuck trying to focus the hidden option. The classic menu has no arrow-key navigation, so this has no effect there.

Turning the module off removes the `<html>` attribute, stops the observer and clears both attributes from any open menu, so archived statuses reappear straight away.

### Editor status picker (new UI)

`status-manager.nextgen.js` watches for the editor's header bar (found from the editor-only `[data-testid="content-editor:view"]` select, then the `[data-testid="inline:assignee"]` slot in the same bar) and inserts its own pill and menu after the assignee. The pill's wrapper borrows the assignee slot's class so the spacing matches.

The item comes from the URL (`.../content-items/<id>`), except after drilling into a child item from the Navigator: the editor then swaps to the child in the same tab, the URL becomes `.../content-items/editor:<top-level id>~0`, and the child's id isn't in it. So on each check the script fires an `amplience-helper:editor-item-request` DOM event; the bridge (page world) answers synchronously with the editor tab's `editorSelectedNode` (`contentItemsWorkbench.tabs.entities["editor:<id>"].state`, verified 2026-12-04), left in `data-amplience-editor-item` on `<html>`. If there's no answer, the URL's item is used. A new, unsaved child (no item id yet) gets no pill.

Data comes from the Content Management API with the signed-in user's token (the same approach as Dashboard Home and Flows Webhooks): `GET /content-items/{id}`, then the hub (matched by the name in the editor URL, as Dashboard Home does, since items and repositories don't carry their hub's id) and `GET /hubs/{hubId}/workflow-states` (cached per hub). Changing the status re-reads the item for its current version and makes the call the management SDK's `assignWorkflowState()` makes: `PATCH` the item's `edit-workflow` link with `{ version, state }`.

That bumps the item's version, but the open editor keeps its own copy of the version (`contentEditor.sessions[…].nodes[id].latest.version`) and saves with it, so the next Save would fail with a version conflict. So the content script fires an `amplience-helper:content-item-version-changed` DOM event (detail: JSON `{ id, version }`), and `status-manager.bridge.js`, running in the page's own world, finds the app's Redux store and dispatches `contentEditor/nodeRenamed` (same label, new version) for every open editor session holding the item. That's what the app itself does after renaming an item outside the editor. It only ever moves the version forward.

Editor saves only send the body and version, so they never overwrite the status.

Known limitation: the content list keeps showing the old status until it's reloaded (or the filters change). That's how the new UI's list treats any change made outside it (classic app, other users, API). Patching the list's cache was tried, but the list refetches from a search index that lags behind the change, so the old status came back.

### Archive button on the workflow statuses settings page (new UI)

`status-manager.settings.js` runs on `/<org>/content/<hub>/settings/workflow`. For each status row (`table[data-testid="table"] tr[data-testid^="row:"]`, where the test id is `row:<status id>`) it:

- reads the name from the first cell's `.mantine-Text-root` and sets or clears `data-archived` on the row. The tag is always worked out from the name the table shows, so it follows the app's re-renders. `status-manager.nextgen.css` dims tagged rows' text, except the preview badge: `tr[data-archived] .mantine-Text-root:not(:is(.mantine-Badge-label .mantine-Text-root))`. (Not `data-amplience-status-archived`: `status-manager.css` hides anything with that.)
- adds an archive button after the row's own buttons, by cloning its "Copy status ID" button (`[data-testid="table-cell:action:copy"]`) so it gets the app's own look, then swapping in Tabler's "archive" icon. The clone carries no React handlers, and its click doesn't bubble on to the row (which would open the status for editing).

Clicking re-reads the status and renames it with the call the app's own status form makes: `PATCH /workflow-states/{id}` with `{ label, color }`. The row's tag flips straight away, then the script fires an `amplience-helper:workflow-states-changed` DOM event (no data) and the bridge invalidates the `WorkflowState` LIST tag on the `restApi` slice, as the app does after its own save. That refetches the status list, so the table, and every status picker in the app, shows the new name. (Status lists aren't search-indexed, so unlike the content list, the refetch is up to date.)

`status-manager.api.js` holds the token lookup and API helper shared by the editor picker and this script (`globalThis.AmplienceStatusManagerApi`).

### Asset workflow status (new UI)

`status-manager.assets.js` draws the badges and menus and makes the change; `status-manager.bridge.js` (page world) reads the app's state, because what it needs isn't in the DOM.

On each (throttled) DOM change on a `/media/` route, the script fires `amplience-helper:asset-statuses-request`. The bridge, synchronously:

1. Tags gallery cards (`[data-testid="resource-card-shell"]`) and Asset info panels (`[data-testid="asset-info-panel"]`) with `data-amplience-asset-id`, from React props: the card's `asset` prop (about 8 fibers up) or the panel's `assetId` (about 4 up), verified 2026-12-16. Grid cards (which have the app's own `button[aria-label$="workflow status"]`) are skipped.
2. Leaves `{ mediaHubId, statuses }` as JSON in `data-amplience-asset-statuses` on `<html>`: every asset in the `damApi` query cache with a `workflow` (the library's `searchAssets` already selects `workflow:*`), newest copy wins, and the media hub's uuid decoded from `activeHubs.mediaHubId` (a GraphQL id, base64 `MediaHub:<uuid>`), only if `activeHubs.requestedMediaHubName` matches the URL.

The script then places the badges: table rows are matched by `tr[data-testid="row:<asset id>"]` (header after `th[data-testid="column-header:type"]`, fixed 160px wide as the table uses `table-layout: fixed`), gallery cards and panels by the bridge's tag, and the panel's badge goes after `[data-testid="asset-info:summary"] [data-testid="asset-publish-status:badge"]`. Assets the cache doesn't know get no badge. The DOM is only touched when a badge's asset, status or tooltip changed, so the observer settles.

The statuses and their colours are hard-coded in the app (`dam:draft` gray, `dam:review` orange, `dam:approved` green, `dam:rejected` red, `dam:archived` onyx, as Mantine `--mantine-color-<colour>-light` / `-light-color`), so they're mirrored here. The badge reuses the editor pill's styles, which match the app's grid badge. In the gallery the colour is laid over the body colour, as the app's light colours are see-through and unreadable over photos.

A change is the app's own `updateAssetWorkflow` call: `PUT https://dam-api.amplience.net/v1.5.0/assets` with `{ mode: "overwrite", assets: [{ id, workflow: { status } }] }`, `Authorization: Bearer <token>?mediahub=<uuid>` and `x-amp-mode: UI` (same as Dashboard Home's DAM calls). Success is `content[0].status === "succeeded"`. The badge shows the new status straight away (for up to 10 s, until the cache agrees), then the script fires `amplience-helper:asset-changed` (detail: JSON `{ id }`) and the bridge dispatches `damApi/invalidateTags` with `{ type: "Asset", id }` and `{ type: "Asset", id: "FACETS" }`, the tags the app invalidates. That refetches the list (the DAM's search had the new status straight away in testing), the preview and the filter counts. On failure the badge goes back and its tooltip says so.

Badge clicks don't reach the row or card underneath (`pointerdown`, `mousedown`, `click`, `dblclick` and Enter/Space are stopped), so they don't select, open or drag the asset.

## Files

- `status-manager.js`: Finds status picker options in both UIs, tags archived ones and handles the toggle
- `status-manager.css`: Hides tagged options while the module is enabled
- `status-manager.api.js`: Content Management API helper (signed-in user's token), shared by the two scripts below
- `status-manager.nextgen.js`: The new UI editor's status pill and picker
- `status-manager.settings.js`: Archive button and archived-row tag on the new UI's workflow statuses settings page
- `status-manager.nextgen.css`: Styles for the pill and picker, and the dimmed archived rows
- `status-manager.assets.js`: Asset workflow status badges and picker in the new UI's DAM table, gallery and Asset info panel
- `status-manager.bridge.js`: Page-world bridge that keeps the open editor's copy of the item version in step after a status change, refreshes the app's status list after an archive toggle, and reads (and refreshes) the app's asset cache for the asset badges

## Development Notes

1. The two selectors above are the only DOM dependencies. If either stops matching after an Amplience release, nothing gets tagged and every status shows as normal.
2. The new UI's menu is identified by its trigger's `aria-label="Change status"`, not by Mantine's hashed class names, which change between builds.
3. Matching uses each option's full `textContent`. That's fine because the status name is always last (the classic menu's tick icon is a ligature that comes first).
4. Filters are deliberately left alone, so you can still filter by an archived status to find content that needs moving off it.
5. The editor picker's DOM dependencies are the two test ids above. If either changes, no pill is added. The bridge depends on the `contentEditor/nodeRenamed` action (verified 2026-12-02). If that changes, statuses still change, but Save in an editor that was already open may hit a version conflict until the page is reloaded.
6. Once Amplience adds its own status picker to the new UI editor, retire `status-manager.nextgen.js`, its CSS rules and the bridge's version sync. (The bridge's status-list refresh and `status-manager.api.js` stay while `status-manager.settings.js` needs them.)
7. The settings page's DOM dependencies are the row test ids (`row:<id>`), the first cell's `.mantine-Text-root` and the `table-cell:action:copy` button. If they change, rows aren't tagged and no button is added. If the bridge can't find the store, the rename still happens but the table shows the old name until reloaded.

8. The asset badges depend on: the table's `column-header:type` header and `row:<id>` rows, the gallery card's `asset` and Asset info panel's `assetId` React props, the publish badge's test ids, the `damApi` and `activeHubs` slices, and the DAM API call above. If one changes, that place gets no badge (or, for the write, the badge goes back with an error tooltip). Retire whichever part the app starts showing itself.

## Troubleshooting

1. Confirm **Enable Status Manager** is turned on.
2. Check the status name really ends in "(Archived)".
3. Inspect `<html>` and verify `data-amplience-status-manager="enabled"` is present.
4. Open the picker and inspect an archived option. If it lacks `data-amplience-status-archived`, the picker's markup has probably changed; update the selector in `status-manager.js`.
5. No pill in the new UI editor: check the header bar still has `[data-testid="content-editor:view"]` and `[data-testid="inline:assignee"]`, and look for `[Amplience Helper] status-manager` messages in the console. If the pill shows the top-level item's status after drilling into a child, check `<html>` gets `data-amplience-editor-item`; if not, the workbench's `editorSelectedNode` has probably moved.
6. Save fails after changing the status in the new UI editor: look for "app store not found" in the console; the bridge's store lookup or the `contentEditor` slice has probably changed.
7. Archive button missing on the workflow statuses page, or the table doesn't update after a click: check the row markup noted above and look for `[Amplience Helper] status-manager` messages in the console. A rename that fails leaves the button's tooltip as "Couldn't rename the status".

8. No asset badges: check **Asset workflow status in more views** is on, you're on a `/media/` page, and `<html>` gets `data-amplience-asset-statuses`. If it doesn't, the bridge can't find the store or the `damApi` slice has moved. If it does but gallery cards or the info panel lack `data-amplience-asset-id`, the React props have moved.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
