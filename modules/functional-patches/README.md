[< Back](../../README.md)

# Functional Patches Module

Small fixes to how Amplience behaves, rather than how it looks (that's [Style Patches](../style-patches/README.md)). Each patch can be switched on or off on its own.

## Enable Or Disable

- Extension popup: toggle **Enable Functional Patches** to turn all patches on or off.
- Extension options page: the same toggle, plus a sub-option for each patch (shown while Functional Patches is on).

Setting keys in `chrome.storage.sync`:

| Key                        | Toggle                                            | Default |
| -------------------------- | ------------------------------------------------- | ------- |
| `functionalPatchesEnabled` | Enable Functional Patches                         | on      |
| `previewLocaleSyncEnabled` | Keep the preview's locale in step with the item   | on      |
| `chooserQuickAddEnabled`   | One-click add in the content chooser              | on      |
| `thumbnailTabSkipEnabled`  | Skip thumbnail previews when tabbing              | on      |
| `newItemPreviewEnabled`    | Keep the preview closed until a new item is saved | on      |

A patch runs only when both its own key and `functionalPatchesEnabled` are on. Changes apply straight away, without a page reload.

## What Belongs Here

Small fixes to existing Amplience behaviour that add no UI of their own, or just a small control that restores missing behaviour (like the chooser's one-click add). Each patch is its own file (or a `.nextgen.js` pair if the two UIs need very different code), with its own key and options sub-option. Anything bigger gets its own module.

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

### One-click add in the content chooser (`chooser-quick-add.js` + `.css`)

In the new UI's "Choose content" dialog (opened from a content link or reference field), adding an item takes two clicks: select the card, then click **Add** in the dialog's header, even if you only want one item. The classic UI had a "+" button in the middle of each card, shown on hover, that did both at once. This patch adds that button back.

- Thumbs (grid) view only. The table view is left alone.
- Shown when the card is hovered, or while tabbing through it (the card or one of its buttons has `:focus-visible`); hidden on cards that can't be chosen (`data-disabled="true"`).
- Adds only that item, even if other items are selected: a plain click on a card selects just that card, replacing any other selection.
- Clicking a card's title selects the card, like the rest of the card, so each card has just two actions: select (anywhere) or add (the "+"). Natively the title is its own click target, with a hover colour, that does nothing in the chooser.
- Apart from the button and the title, nothing about the dialog's styling changes. (The preview's loading spinner would cover the button while loading; Style Patches moves that spinner behind the card's buttons.)

#### Scope

New UI only: `https://nextgen.amplience.net/*` and `https://unifiedapp.amplience.net/*`.

#### How it works

A `MutationObserver` (throttled to one scan per animation frame) adds a `<button class="amplience-chooser-quick-add">` to each chooser card that doesn't have one yet. Clicking it goes through Amplience's own controls:

1. Clicks the card, so the app's own selection handling selects just that card.
2. Waits (up to 1 s, polling every 50 ms) until the card is selected and the dialog's "N selected" label reads 1. Until the app re-renders, **Add** can still be enabled by an earlier selection and would add that instead.
3. Clicks the dialog's **Add** button.

The button stops `pointerdown`/`mousedown`/`click` (and Enter/Space `keydown`) from reaching the card, so the card's own selection and drag-and-drop handlers don't also react to it.

| Target           | Selector                                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| Chooser cards    | `[data-selection-scope="content-items.chooser"] [data-testid="resource-card-shell"]` (the content library uses `content-items.library`, so it isn't matched) |
| Selection count  | `[data-testid="content-item-chooser:selection"]` in the card's `.mantine-Drawer-content`                 |
| Add button       | The button labelled "Add" in that drawer's `.mantine-Drawer-header`                                      |

The title fix is CSS only: `pointer-events: none` on the card's `[data-row-interactive]` title (inside the chooser's selection scope), so clicks land on the card instead and the title's `:hover` colour no longer applies. If that attribute goes, the title behaves as it does natively.

CSS is scoped to `data-amplience-chooser-quick-add="enabled"` on `<html>`, set while the patch is active. Turning the patch off removes the attribute and the buttons straight away.

#### If Amplience changes

- Cards no longer match: no buttons appear, and the dialog works as normal.
- The "Add" label or header changes: the button still selects the card, but nothing is added, so the user clicks **Add** themselves.
- The "N selected" label disappears: the patch falls back to waiting for the card alone to show as selected.

### Skip thumbnail previews when tabbing (`thumbnail-tab-skip.js`)

In the new UI's thumbs view (the content library, and the "Choose content" dialog), each card shows its preview in an iframe. The app already stops the preview reacting to the mouse (`pointer-events: none`), but the Tab key still moves into it and through every link and button inside, so getting past one card can take many presses. Each card also has an off-screen copy of itself (the drag image) with `tabindex="0"`, which takes an invisible Tab stop of its own.

This patch takes both out of the Tab order, so Tab goes card → its status and assignee buttons → next card.

#### Scope

New UI only: `https://nextgen.amplience.net/*` and `https://unifiedapp.amplience.net/*`. No CSS.

#### How it works

A `MutationObserver` (throttled to one scan per animation frame) finds new elements and:

| Target          | Selector                                               | Change                                                                                       |
| --------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Preview iframe  | `[data-testid="resource-card-shell"] iframe`           | `inert`: no focus, and left out of the accessibility tree (it's only a picture of the item). |
| Drag image copy | `[data-testid="resource-group-drag-preview"]`          | `tabindex="-1"` (not `inert`, so nothing about how the drag image is drawn can change).       |

Each changed element gets `data-amplience-tab-skip` (holding the drag copy's original tabindex), so turning the patch off undoes exactly those changes, straight away.

It doesn't change how much the previews cost to load or render: they still load and draw as normal.

#### If Amplience changes

If either selector stops matching, Tab behaves as it does natively.

### Keep the preview closed until a new item is saved (`new-item-preview.js`)

The new UI opens the Visualization panel on a brand-new item before it has ever been saved, when there's nothing for it to show. The classic UI only opened it after the first save. This patch restores that: it closes the panel on a new item, and opens it again after the item's first save.

#### Scope

New UI only: `https://nextgen.amplience.net/*` and `https://unifiedapp.amplience.net/*`. No CSS.

#### How it works

| Signal                | Source                                                                                                                     |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| New, never-saved item | URL path contains `/content-items/new:` (e.g. `new:new1~<type id>~<repo id>`, checked 2026-12-16), or `editor:new:`         |
| Saved item            | URL path contains `/content-items/<uuid>` (same pattern as Status Manager)                                                  |
| Panel open / closed   | `[data-testid="icon-bar-tab-preview"]`'s `aria-pressed`                                                                     |

A `MutationObserver` (throttled to one check per animation frame, and also watching `aria-pressed`) runs the check:

1. On a new item whose path it hasn't handled yet, once the Preview button renders: if the panel is open, click the button to close it. Each new item is handled once, so opening the panel yourself sticks.
2. If you reopen the panel on that new item, the patch forgets that it closed it.
3. When the URL goes straight from the new item to a saved item's (the first save), and the patch closed the panel, click the button to open it (only if it's still closed).

It clicks the app's own button rather than changing the URL's `panel.editor-preview` parameter, so the app keeps its own state. The open/closed state isn't stored anywhere else (not in `localStorage`), so it doesn't carry over to other items.

The panel may show for a moment before it closes, while the editor renders.

#### If Amplience changes

- The Preview button's selector or `aria-pressed` changes: nothing is clicked, and the panel behaves natively.
- The new-item URL changes: the patch doesn't recognise new items, and the panel behaves natively.
- The first save no longer goes straight to the saved item's URL: the panel stays closed after saving, and you open it with the Preview button (or <kbd>V</kbd> with Hotkeys on).

## Troubleshooting

1. On the options page, check **Enable Functional Patches** and the patch's sub-option are both on.
2. Preview locale sync: open an item that uses item-level localisation, with the preview panel open. One-click add: open a content link field's "Choose content" dialog in the new UI, in thumbs view. Thumbnail Tab skip: any thumbs view in the new UI; check the preview iframes have the `inert` attribute. New item preview: create a new content item in the new UI.
3. Check DevTools > Sources > Content scripts to verify the patch's script (`preview-locale-sync.js`, `chooser-quick-add.js`, `thumbnail-tab-skip.js` or `new-item-preview.js`) is injected.
4. If it's injected but nothing happens, check the patch's selectors above still match.
