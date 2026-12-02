# Functional Patches Changelog

## 2026-12-02 (extension v2.11.0)

### Added

- New Functional Patches module, for small fixes to how Amplience behaves. A parent toggle (`functionalPatchesEnabled`, on by default) in the popup and options page, plus a sub-option per patch on the options page.
- Preview locale sync patch (`previewLocaleSyncEnabled`, on by default): when an item-level localised item is switched to another locale, the preview's locale is switched to match. Works in the classic UI (`app.amplience.net/content/*`) and the new UI (`nextgen.amplience.net`, `unifiedapp.amplience.net`).

### Notes

- Syncs when the item or its locale changes, and when the preview's locale picker appears (e.g. the preview panel opens). It keeps correcting for about 2 seconds afterwards, because the classic UI can re-apply a previous locale while the preview loads. After that, manual changes to the preview's locale are left alone.
- Does nothing for items without an item-level locale, or when the visualisation doesn't offer the item's locale.
- Goes through Amplience's own controls (the classic menu options, the new UI's Mantine Select), so it fails quietly if their selectors change.
