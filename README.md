# ![Icon](/icons/amplience-32x32.png) Amplience Helper

A suite of tools bundled in a browser extension to help every-day Amplience super-users create content at the speed of ideas.

This browser extension will work on Chrome, Brave and other chromium browsers, and we're working on making it more readily available to Edge & Firefox users.

## Features / Modules

|                                                                                 |                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Hotkeys](screenshots/feature-1-hotkeys.png)                                   | [**Hotkeys** (Read more)](modules/hotkeys/README.md)<br />Keyboard shortcut layer for faster navigation and actions. (Press `?` to see a list)                                                                                    |
| ![Flows Filter](screenshots/feature-2-flows-filter.png)                         | [**Flows Filter** (Read more)](modules/flows-filter/README.md)<br/>Adds filters to better manage your Workforce Content Flows. (You can now archive flows and search & filter by search-term, tag or author)                      |
| ![Flows Migration Tools](screenshots/flows-migration.png)                       | [**Flows Migration Tools** (Read more)](modules/flows-migration/README.md)<br/>Export & Import your flows (for backups or migration between hubs).                                                                                |
| ![Webhook Listeners Panel](screenshots/flows-webhooks-panel.png)                | [**Webhook Listeners Panel** (Read more)](modules/flows-webhooks/README.md)<br/>A searchable "Webhook listeners" tab listing every webhook listener in the hub, with masked URLs, one-click copy and auth status. Click one to edit it, or create and delete them. Works in both the classic and new UIs. |
| ![Favicon & Title Updater](screenshots/feature-3-favicon-and-title-updater.png) | [**Favicon & Title Updater** (Read more)](modules/favicon-swapper/README.md)<br />Swaps the browser tab favicon to reflect which Amplience interface you're in, and prepends a context-aware title to help tell tabs apart.       |
| ![Theming](screenshots/feature-4-theming.png)                                   | [**Theming** (Read more)](modules/theming/README.md)<br />Per-hub colour and dark-mode controls for the Amplience CMS interface, configurable from popup and options, to help tell your hubs apart.                               |
| ![Enhanced Naming](screenshots/enhanced-naming.png)                             | [**Enhanced Naming** (Read more)](modules/enhanced-naming/README.md)<br />Drops the old names and instead spells out the CMS and DAM app names in full to make it clearer for new users.                                          |
|                                                                                 | [**Status Manager** (Read more)](modules/status-manager/README.md)<br />Hides workflow statuses ending in "(Archived)" from the status pickers, since Amplience doesn't let you delete them, adds a status picker to the new UI's content item editor, an archive button to the new UI's workflow statuses settings, and (optionally) asset workflow status in the new UI's DAM table, gallery and preview. |
|                                                                                 | [**Dashboard Home** (Read more)](modules/dashboard-home/README.md)<br />New UI only. Your home page (`/<username>`) becomes an Overview dashboard summarising content, assets, automation and AI credits for the selected hub, with an optional on-demand AI briefing. |
|                                                                                 | [**Table Refresh** (Read more)](modules/table-refresh/README.md)<br />A refresh button next to the search box on the new UI's Flow runs and Reviews screens, so you can reload the list without reloading the whole page, plus an optional auto-refresh. |
| ![Style Patches](screenshots/feature-5-style-patches.png)                       | [**Style Patches** (Read more)](modules/style-patches/README.md)<br />Responsive and readability CSS improvements across the Amplience CMS, DAM and Workforce interfaces.                                                         |
|                                                                                 | [**Functional Patches** (Read more)](modules/functional-patches/README.md)<br />Small fixes to how Amplience behaves, each switchable on its own in the options. So far: keeping the preview's locale in step with the item when you switch an item-level localised item to another locale, a one-click "+" add button on items in the new UI's content chooser, keeping the Tab key out of thumbnail previews, and keeping the preview closed on a new item until it's saved. |
|                                                                                 | [**Skip Splash Screen** (Read more)](modules/skip-splash-screen/README.md)<br />Classic UI. Skips the splash screen after you log in, for a quicker sign-in. Off by default. |

Each of these can be toggled on/off from the toolbar or in the options page.

## Installation

### Chrome Web Store (recommended)

Install directly from the [Chrome Web Store](https://chromewebstore.google.com/detail/amplience-helper) — Chrome handles all future updates automatically.

### Manual install (for developers)

_Warning: if you use the manual install, you will also have to handle updates manually._

1. Download or clone this repository

2. Open Chrome and go to `chrome://extensions/`

3. Enable **Developer mode** (top right)

4. Click **Load unpacked**

5. Select the `amplience-helper` folder you downloaded in step 1

The extension will now be active on `https://app.amplience.net/content/*` and `https://app.amplience.net/content-studio/*`

![Installing Custom Browser Extensions](screenshots/installing-custom-browser-extensions.gif)\
_Here are steps 2-5 in action. (Also installing our two other browser extensions - [Amplience Hotkeys](https://github.com/mattisherwood/amplience-hotkeys) and [Favicon Swapper](https://github.com/mattisherwood/favicon-swapper))_

_**TIP:** While you're in the extension manager; if you click **Details** on the extension you can select **'Allow in Incognito'** if you wish it to also be applied to incognito windows._

### Updating to newer versions

- **Chrome Web Store install:** Chrome updates the extension automatically — no action needed.
- **Manual (Load unpacked) install:** Download the latest release and re-run the steps above. It will replace the old version. Refresh any open Amplience tabs after reloading.

## How It Is Organized

```
amplience-helper/
├── icons/          # Extension icons
├── modules/        # Self-contained modules
│   ├── module-name/
│   |   ├── module-name.css
│   |   ├── module-name.js         # (some modules split into .core.js / .nextgen.js / .bridge.js files)
│   |   ├── CHANGELOG.md
│   |   └── README.md
│   └── ...
├── scripts/        # check-version.sh, used by CI
├── .github/        # CI workflows (validation, lint, link check, release zip)
├── manifest.json   # Extension configuration
├── options.html    # Options page UI
├── options.js      # Options page behavior & setting persistence (DEFAULT_SETTINGS lists every setting)
├── popup.html      # Toolbar popup UI
├── popup.js        # Toolbar popup behavior & setting persistence
├── color-picker.js # Hub colour picker shared by the popup and options page
├── PRIVACY.md      # What the extension reads and sends
├── CHANGELOG.md    # Top-level user-focused changelogs
└── README.md       # Top-level documentation
```

## Troubleshooting

1. Reload the extension in `chrome://extensions/` after pulling updates.
2. Hard refresh Amplience pages after reloading extension code.
3. Confirm module toggles are enabled in popup/options.
4. Check DevTools > Sources > Content scripts to verify module scripts are injected.

## Development

### Adding new modules

1. Add your new module folder and files

   ```
   /modules/
   └─module-name/
      ├── module-name.css # styles
      ├── module-name.js  # scripts
      ├── CHANGELOG.md    # changelog
      └── README.md       # docs
   ```

2. Update `manifest.json` to include the new module files
3. Update the `options.html/js` and `popup.html/js` files to include the new module in the toggle lists. Uncontroversial improvements default to on; ones some people may not want default to off.
4. It's up to you to get your module to trigger and clean-up when that toggle value changes.
5. Bump the version in `manifest.json` and add matching `CHANGELOG.md` entries (CI checks the two agree).

## License

This is a utility extension for personal/internal use. Amplience is a trademark of Amplience Ltd.

## Contributing

To contribute improvements:

1. Fork/clone this repository
2. Make your changes
3. Test thoroughly in both the classic UI (https://app.amplience.net) and the new UI, as far as your change applies
4. Submit a pull request with a clear description

## Changelogs

- View the user-focused changelog in [/CHANGELOG.md](/CHANGELOG.md)
- Drill down into the more specific maintainer-focused module changelogs
- Please follow the templates & rules-of-engagement in [/CHANGELOG-templates.md](/CHANGELOG-templates.md)

## Support

For issues or questions:

1. Review this README or those of the modules
2. Open an issue on GitHub
3. Get in touch

---

**Made with ❤️ for Amplience users**
