[< Back](../../README.md)

# Theming Module

Applies a customisable theme to the DC interface, including per-hub colour and dark mode settings.

## Enable Or Disable

Use either:

- Extension popup: toggle **Enable DC Theming**
- Extension options page: toggle **Enable DC Theming**

The main setting key is `themingEnabled` in `chrome.storage.sync`.

Per-hub values are stored in `themingHubs`, keyed by hub name:

```js
{
	themingHubs: {
		thehubname: {
			label: "The Hub Name",
			color: "3, 116, 221",
			isDark: false,
		},
	},
}
```

## What It Does

- Applies a dark theme to the DC interface when enabled
- Uses a data attribute on `<html>` (`data-amplience-theming="enabled"`) to scope styles
- Keeps styles isolated so disabling instantly reverts to the native Amplience UI
- Resolves the active hub from the URL and applies that hub's saved theme values
- Auto-creates a default entry for new hubs and attempts to cache a friendly hub label from the DC hub selector
- Exposes per-hub controls in popup/options (label, colour, dark toggle, remove)
- Also themes the nextgen UI (`nextgen.amplience.net` and `unifiedapp.amplience.net`): the hub comes from the path (`/:orgName/{content,media,flows,reviews}/:hubName/...`), and `theming.nextgen.css` rebuilds Mantine's `--mantine-color-primary-0`…`9` scale from the hub colour with `color-mix()`. Hubs are keyed by the same name as in the legacy app, so existing colours carry over. DAM hubs (`/media/:hubName`) get their own entries. On the Dashboard Home page (`/:orgName`, no hub in the URL) the hub comes from `data-amplience-current-hub` on `<html>`, which that module sets to the hub its dashboard is showing (and removes when you leave); the URL check that runs every 500 ms also watches that attribute, as switching hub there doesn't change the URL. Without it (that module off, or org-level pages) the default blue applies as before. On nextgen, the dark toggle sets Mantine's `data-mantine-color-scheme="dark"` instead of the `.dark` class. Light hubs and disabled theming restore Mantine's own value
- Shows each hub's colour in the nextgen hub switcher, as the classic UI's `hub-switcher-row-colors.js` does: a circle before each hub in the menu (outlined in the hub's colour, filled with a tick for the current hub; hubs with no saved theme get the default blue) and a filled circle in the trigger. The menu's Combobox options carry the hub key in their `value` attribute, so `theming.js` keeps one generated `<style id="amplience-helper-hub-switcher-colors">` mapping each saved hub to `--hub-row-color` / `--hub-row-bg-color`, refreshed whenever the theme is re-applied (including on `themingHubs` changes); `theming.nextgen.css` draws the circles. The menu is found by its "Search hubs…" input (it's portalled away from the trigger) and the trigger by `data-testid="hub-select"`; if either changes, the circles just don't show

## Files

- `theming.js`: Resolves current hub, reads per-hub settings, applies/removes the gating data attribute, and updates theme variables/classes
- `theming.css`: Legacy (`app.amplience.net`) theme overrides scoped by the data attribute
- `theming.nextgen.css`: Nextgen theme overrides — Mantine primary-colour tokens derived from `--theme-color-rgb`, plus some small patches for components that don't read the scale, and the hub switcher's colour circles

## Development Notes

1. Add or update rules in `theming.css`.
2. Keep selectors scoped to `[data-amplience-theming="enabled"]`.
