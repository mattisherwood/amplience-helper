[< Back](../../README.md)

# Status Manager Module

Hides workflow statuses that have been retired from the status pickers in the CMS.

Amplience doesn't let you delete a workflow status once it has been created, so duplicate or retired statuses stay in every status picker. Rename one so it ends in **"(Archived)"** (e.g. "New (Archived)") using Amplience's own status settings, and this module keeps it out of the pickers. Rename it back to bring it back.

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

## How It Works

`status-manager.js` sets `data-amplience-status-manager="enabled"` on `<html>` and watches the page with a `MutationObserver`, because both apps render their status menus into a body-level portal only when opened (and the new UI fills in the options a moment later). On each change it tags archived options with `data-amplience-status-archived`, and `status-manager.css` hides tagged options while the module is enabled. Tagging is batched into a microtask, so it lands before the menu is painted.

Options are only tagged, never removed, so the apps' own selection logic is untouched. Tagged options also get `data-disabled`, which the new UI's (Mantine) arrow-key navigation uses to skip items; without it, arrow keys get stuck trying to focus the hidden option. The classic menu has no arrow-key navigation, so this has no effect there.

Turning the module off removes the `<html>` attribute, stops the observer and clears both attributes from any open menu, so archived statuses reappear straight away.

## Files

- `status-manager.js`: Finds status picker options in both UIs, tags archived ones and handles the toggle
- `status-manager.css`: Hides tagged options while the module is enabled

## Development Notes

1. The two selectors above are the only DOM dependencies. If either stops matching after an Amplience release, nothing gets tagged and every status shows as normal.
2. The new UI's menu is identified by its trigger's `aria-label="Change status"`, not by Mantine's hashed class names, which change between builds.
3. Matching uses each option's full `textContent`. That's fine because the status name is always last (the classic menu's tick icon is a ligature that comes first).
4. Not yet covered: the new UI's edit form, which doesn't have a status picker yet. Filters are deliberately left alone, so you can still filter by an archived status to find content that needs moving off it.

## Troubleshooting

1. Confirm **Enable Status Manager** is turned on.
2. Check the status name really ends in "(Archived)".
3. Inspect `<html>` and verify `data-amplience-status-manager="enabled"` is present.
4. Open the picker and inspect an archived option. If it lacks `data-amplience-status-archived`, the picker's markup has probably changed; update the selector in `status-manager.js`.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
