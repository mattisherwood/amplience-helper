# Functional Patches Changelog

## 2026-12-16 (extension v2.15.1)

### Added

- Keep the preview closed until a new item is saved (`newItemPreviewEnabled`, on by default): on a new, never-saved content item (`/content-items/new:` URL), the Visualization panel is closed by clicking the app's Preview button, and opened again when the first save takes you to the saved item's URL. Opening the panel yourself before saving is respected. New UI only.

## 2026-12-09 (extension v2.12.2)

### Added

- Skip thumbnail previews when tabbing (`thumbnailTabSkipEnabled`, on by default): in the new UI's thumbs view (content library and "Choose content" dialog), each card's preview iframe is made `inert` and its off-screen drag-image copy gets `tabindex="-1"`, so Tab moves from card to card through each card's own buttons, instead of through every link inside the preview. New UI only.
- One-click add in the content chooser (`chooserQuickAddEnabled`, on by default): in the new UI's "Choose content" dialog, thumbs view, a "+" button in the middle of each card (shown on hover, or while tabbing through the card) selects that item and clicks **Add** in one go, like the classic UI's hover button. New UI only (`nextgen.amplience.net`, `unifiedapp.amplience.net`).

- Same patch: clicking a card's title in the chooser now selects the card, like the rest of the card, instead of doing nothing. The title also loses its hover colour, since it's no longer a separate link-like target.

### Fixed

- One-click add: a scan queued just before the patch was turned off no longer adds buttons afterwards.

### Notes

- Adds only the clicked item, even with other items selected: it clicks the card (a plain click selects just that card), waits for the dialog to show "1 selected", then clicks **Add**. Waiting matters, because **Add** can still be enabled by an earlier selection for a moment and would add that item instead.
- Goes through Amplience's own controls, so if its selectors change it falls back to the normal two-click flow.

## 2026-12-02 (extension v2.11.1)

### Fixed

- Preview locale sync now works on hubs whose locale labels are customised, e.g. shown with a flag instead of the locale code ("🇫🇷 (French France)"). It previously read a locale code from the start of each label, found none, and did nothing.

### Changed

- Locales are matched by their on-screen labels instead of a parsed locale code. A preview label matches if it equals the item's, or starts with it followed by a space, since the new UI's item badge (and its preview picker, once a locale is picked) can show only the first part of the label.
- The classic UI reads the item's locale from the ticked option in its locale switcher menu, as the switcher button itself may show only a flag.

## 2026-12-02 (extension v2.11.0)

### Added

- New Functional Patches module, for small fixes to how Amplience behaves. A parent toggle (`functionalPatchesEnabled`, on by default) in the popup and options page, plus a sub-option per patch on the options page.
- Preview locale sync patch (`previewLocaleSyncEnabled`, on by default): when an item-level localised item is switched to another locale, the preview's locale is switched to match. Works in the classic UI (`app.amplience.net/content/*`) and the new UI (`nextgen.amplience.net`, `unifiedapp.amplience.net`).

### Notes

- Syncs when the item or its locale changes, and when the preview's locale picker appears (e.g. the preview panel opens). It keeps correcting for about 2 seconds afterwards, because the classic UI can re-apply a previous locale while the preview loads. After that, manual changes to the preview's locale are left alone.
- Does nothing for items without an item-level locale, or when the visualisation doesn't offer the item's locale.
- Goes through Amplience's own controls (the classic menu options, the new UI's Mantine Select), so it fails quietly if their selectors change.
