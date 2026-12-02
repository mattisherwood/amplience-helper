[< Back](../../README.md)

# Functional Patches Module

Small fixes to how Amplience behaves, rather than how it looks (that's [Style Patches](../style-patches/README.md)). Each patch can be switched on or off on its own.

## Enable Or Disable

- Extension popup: toggle **Enable Functional Patches** to turn all patches on or off.
- Extension options page: the same toggle, plus a sub-option for each patch (shown while Functional Patches is on).

Setting keys in `chrome.storage.sync`:

| Key                        | Toggle                                          | Default |
| -------------------------- | ----------------------------------------------- | ------- |
| `functionalPatchesEnabled` | Enable Functional Patches                       | on      |
| `previewLocaleSyncEnabled` | Keep the preview's locale in step with the item | on      |

A patch runs only when both its own key and `functionalPatchesEnabled` are on. Changes apply straight away, without a page reload.

## What Belongs Here

Small fixes to existing Amplience behaviour that add no UI of their own. Each patch is its own file (or a `.nextgen.js` pair if the two UIs need very different code), with its own key and options sub-option. Anything bigger gets its own module.

## Patches

### Preview locale sync (`preview-locale-sync.js`)

With item-level localisation, switching a content item to another locale (the locale dropdown next to the item's name) opens that locale's item, but the preview keeps showing the locale it was on. In the new UI the preview keeps its previous locale, and in the classic UI it can even fall back to the previous item's locale a moment after loading. This patch sets the preview's locale to match the item's.

#### When it acts

- When the item, or its locale, changes.
- When the preview's locale picker appears, e.g. on page load or when the preview panel is opened.
- For about 2 seconds after either of those, it keeps correcting the preview's locale, because Amplience can still change it itself while the preview loads. After that, it leaves the preview alone, so you can pick another locale by hand.

It does nothing when:

- the item has no item-level locale
- the preview panel is closed (it syncs once it opens)
- the visualisation doesn't offer the item's locale

#### Scope

- Classic UI: `https://app.amplience.net/content/*`
- New UI: `https://nextgen.amplience.net/*` and `https://unifiedapp.amplience.net/*`

One file covers both, with a small adapter per UI chosen by hostname.

#### How it works

A `MutationObserver` watches the page (Amplience renders the editor and preview late and swaps items in place), throttled to one check every 250 ms. Each check reads the item's locale and the preview's locale. If they differ and the item has changed (keyed by URL + item locale) or the preview's locale picker is a new element, it changes the preview's locale through Amplience's own controls, so Amplience's own change handling runs:

| UI      | Item locale                                                                              | Preview locale                                                    | How it's changed                                                                                                                                         |
| ------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Classic | Label of the ticked `md-menu-item.am-locale-switcher__menu-option--is-selected`          | `button[aria-label="Change visualization locale"]` label          | Clicks the matching `md-menu-item button` in that button's menu. The options are always in the DOM, so the menu never opens.                            |
| New     | `button[aria-label="Switch locale"]` text                                                | `input[aria-label="Select locale"]` value, in the same editor tab | Clicks the input to open the Mantine Select, then the matching `[role="option"]`. The list renders straight away and closes on selection, so it isn't seen. |

Classic labels are read from each element's `<am-truncate>`, so icon ligatures like "done" and "arrow_drop_down" are left out.

#### Matching by label

Locales are matched by the labels shown on screen, not by locale codes, because hubs can customise how a locale is shown (e.g. a flag instead of "fr-FR", as in "🇫🇷 (French France)"). A preview label counts as the item's locale if it's the same as the item's, or starts with it followed by a space. That's because some places show only the first part of the label: the new UI's item badge can show just "🇫🇷" (or "en-US"), and so can its preview picker once a locale is picked.

The preview's locale isn't kept in the URL or `localStorage` (the new UI remembers it between sessions some other way), which is why the patch goes through the controls instead.

#### If Amplience changes

The selectors above are the patch's only dependency on Amplience's markup. If one stops matching, the patch quietly does nothing and Amplience behaves as normal. Check them first if syncing stops working.

## Troubleshooting

1. On the options page, check **Enable Functional Patches** and the patch's sub-option are both on.
2. Open an item that uses item-level localisation, with the preview panel open.
3. Check DevTools > Sources > Content scripts to verify `preview-locale-sync.js` is injected.
4. If it's injected but nothing happens, check the selectors in the table above still match.
