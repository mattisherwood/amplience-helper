# Changelog

## v2.16.0 - 2026-12-17

### Summary

New Table Refresh module: in the new UI, the Flow runs and Reviews screens get a refresh button next to the search box, so you can see new runs and reviews without reloading the whole page.

### Module Highlights

- Table Refresh: A refresh icon button between the search box and the ⋮ menu on the new UI's Flow runs and Reviews screens. It reloads just the list and keeps your search and filters. While the list loads, the icon spins and the table fades slightly. It's the same refresh as the app's ⋮ > "Refresh", so that menu item is hidden to avoid the duplicate, and on Flow runs, where it was the menu's only item, the ⋮ button is hidden too. On by default; turn it off with "Enable Table Refresh" in the popup or options.
- Table Refresh: Optional auto-refresh, set on the options page (every 30, 60 or 90 seconds, 2 minutes or 5 minutes; off by default). It refreshes the list quietly in the background: the icon spins, but the list isn't dimmed. It pauses while the tab is hidden and catches up when you come back.
- Style Patches: In the new UI's dark mode, the "Filters" button next to the search box is readable again.
- Dashboard Home: The AI usage meter's key now splits the allowance used rather than the credits used, so its figures add up to the "% of this month's allowance used" line above it (for example 85% shows as 77% Workforce flows, 7% Assistant, 1% Image editing and <1% Other) and match the segments' widths on the bar.
- Privacy policy: Now names every module that uses your Amplience sign-in and what each one asks Amplience for. What the extension does with your data hasn't changed.

## v2.15.2 - 2026-12-17

### Summary

The new UI's hub switcher now shows each hub's colour, as it does in the classic UI.

### Module Highlights

- Theming: The new UI's hub switcher shows each hub's theme colour as a small circle next to its name, with a tick on the hub you're in, as in the classic UI. The hub you're in also gets a coloured circle in the switcher button.

## v2.15.1 - 2026-12-16

### Summary

In the new UI, a brand-new content item no longer opens with an empty preview: the Visualization panel opens once you've saved the item, like the classic UI.

### Module Highlights

- Functional Patches: A new content item in the new UI opens without the Visualization panel, as there's nothing to show until it's saved. The panel opens when you save the item for the first time. If you open it yourself before saving, it stays open. On by default; to turn it off, untick "Keep the preview closed until a new item is saved" under "Enable Functional Patches" on the options page.

## v2.15.0 - 2026-12-16

### Summary

In the new UI's assets screens, an asset's workflow status is no longer only on grid cards: it's in the table and gallery views and next to the publish status in the asset preview, and you can change it from any of them. It can be turned off with Status Manager's new "Asset workflow status in more views" option.

### Module Highlights

- Status Manager: A "Status" column in the assets table view, a status badge on each gallery card, and a status badge next to the publish status in the asset preview and the Asset info side panel. Click a badge to pick Draft, In Review, Approved, Rejected or Archived, the same statuses as the grid view. Assets without a status show a small tag icon instead (in the table and gallery, only while you hover over the row or card). It can be turned off under Status Manager on the options page.
- Style Patches: The workflow status badge on asset grid cards gets a solid background, so it stays readable over the thumbnail.

## v2.14.1 - 2026-12-11

### Summary

The dashboard now says which AI credit figures are your whole organisation's, and the "Brief me" button says how much a briefing costs.

### Module Highlights

- Dashboard Home: "AI credits used" on the Summary's stat tile and in Activity is marked with a footnote: the tile is this month's credits used by your organisation, and Activity's row is your organisation's too (not just this hub's). Hover over the mark to see its note, or click it to jump to the notes at the foot of the page.
- Dashboard Home: The "Brief me" button's tooltip now says a briefing uses < 0.1 AI credits.

## v2.14.0 - 2026-12-10

### Summary

The new dashboard can brief you: click "Brief me" and Amplience's own AI assistant reviews the Summary's figures and tells you how things stand and what needs looking at.

### Module Highlights

- Dashboard Home: A "Brief me" button beside the Summary's headline. The briefing says whether things are all good, worth watching or need attention, in a sentence, then lists up to four things to look at, each a link to where that work is done. It uses a small amount of your organisation's AI credits (about 0.01 per briefing), only when you click, and is kept until the end of the day. It can be turned off on the options page.

## v2.13.0 - 2026-12-10

### Summary

The new UI's Dashboard Home is now an Overview of content operations across CMS, DAM and Workforce for the hub you've picked: a Summary of what changed in the last 7 or 30 days and what needs you, plus Content, Assets and Automation tabs with lists and reports for each. It follows the hub's theme and the app's dark mode, and the `0` hotkey takes you there again.

### Module Highlights

- Dashboard Home: The first tab is now "Overview", followed by your hub's own dashboard extensions. Overview has four sub-tabs; the one you're on (and the period) is kept in the address, so Back, Forward, reloads and bookmarks land on the same view.
- Dashboard Home: Summary shows a one-line headline, four figures (content items edited, assets added, flow runs, AI credits used) compared with the period before, "Needs you" (assigned to you, open reviews, flow runs waiting or failed, failed asset publishes, content changed since it was published, editions starting soon), daily Activity, a card per product with the organisation's AI allowance split by feature, and Scheduling and Updates from Amplience. Switch between the last 7 and 30 days at the top right. The figures and Needs you rows open the page (or tab) where that work is done.
- Dashboard Home: Content holds the content report and the Assigned content and Recently edited panels that used to be on the dashboard.
- Dashboard Home: Assets lists assets whose last publish failed, images without alt text, assets not yet published and recent uploads, with an asset report (type, file type, publish status, alt text, image width, locale) you can narrow to one repository.
- Dashboard Home: Automation lists failed runs (with their error), runs waiting for input, open reviews and recent runs, and a table of your flows with their status, trigger, runs, success rate and last run. Runs and flows open in the app.
- Dashboard Home: Everything shows a placeholder of the right size while it loads, and the dashboard follows the app's light and dark mode.
- Theming: The dashboard takes the colour of the hub it's showing, and re-colours when you switch hub.
- Hotkeys: `0` goes to the dashboard again (the app's logo stopped being a link). `1`-`6` now find their pages by name rather than position, so a new icon in the sidebar can't send them to the wrong page.

### Breaking / Behavioral Changes

- Dashboard Home: The "Content overview" tab is now "Overview"; its content report and panels moved to Overview's Content tab.
- No new permissions. The dashboard reads more from Amplience's own APIs with your sign-in (see PRIVACY.md).

## v2.12.4 - 2026-12-10

### Summary

Flow cards look like flow cards again: the content card styling no longer leaks onto them.

### Module Highlights

- Style Patches: In the new UI's Flows list, the cards were squashed to the content cards' shape, lost their padding and had their "Last run" footer cut off. The content card styling now only applies to content and asset cards, and flow cards keep their own equal-height layout. Every card still shows a focus outline when you tab to it.
- Style Patches: In dark mode, the title bar on content and asset cards is now dark too, so its text is readable (it was white text on a white bar).

## v2.12.3 - 2026-12-10

### Summary

A few minor tweaks to the content-item cards for better alignment.

### Module Highlights

- Style Patches: Minor tweaks to the content-item cards

## v2.12.2 - 2026-12-09

### Summary

The new UI's preview dropdowns now show what's selected, in a tidier header, and the content chooser gets back its one-click "+" add button.

### Module Highlights

- Functional Patches: In the new UI's "Choose content" dialog (thumbs view), hover over an item and click the "+" in its middle to add just that item, without selecting it and then clicking "Add". The classic UI had the same button. Clicking an item's title in that dialog now selects it too, like the rest of the card, instead of doing nothing. On by default; to turn it off, untick "One-click add in the content chooser" under "Enable Functional Patches" on the options page.
- Functional Patches: In the new UI's thumbs views (the content library and the "Choose content" dialog), the Tab key now moves from item to item, through each item's own buttons, instead of wandering through every link inside each item's preview. On by default ("Skip thumbnail previews when tabbing" on the options page).
- Style Patches: In the new UI's content preview, the visualisation, locale and device dropdowns now show the selected option (e.g. "it-IT (Italian Italy)", "Small Mobile (360×640)") instead of just an icon, so you no longer have to hover for the tooltip. The header also drops its "Preview" title, and its buttons stay in the top-right corner when the dropdowns wrap.
- Style Patches: In the new UI's content cards (e.g. in the content library and the "Choose content" dialog), the preview's loading spinner no longer covers the card's buttons while the preview loads.
- Style Patches: Thumbnails are a bit more edge-to-edge standardised.
- Style Patches: Tabbing through the new UI's content cards now shows where you are: the focused card gets an outline, and its hover-only buttons (actions menu, status, assignee) appear while you tab through them, instead of being focused while invisible.
- Style Patches: In the new UI's content editor, the Navigator's collapse button (on items with child items) is always visible and lines up with its title.

---

## v2.12.1 - 2026-12-09

### Summary

A few tiny UI tweaks (defensive CSS, better button UX and tiny bit of transition)

### Module Highlights

- Style Patches: In the new UI's content editor, the locale switcher (for moving between an item's localised versions) now looks like a dropdown instead of plain text.
- Style Patches: In the new UI, page headers such as the content editor's now move their buttons onto a second row when space is tight, so the item's title isn't cut down to a few letters.

## v2.12.0 - 2026-12-03

### Summary

Flows now have proper owners, in both the classic and new UIs: pick a person from your organisation instead of relying on initials in the title. Plus a much more compact layout for localised fields in the content editor, and device frames around scaled previews.

### Module Highlights

- Flows Filter: Click the badge at the top-right of a flow card to choose its owner from the people in your organisation (or "Shared (Org)", or no owner). The owner is saved as a `[user:…]` tag at the end of the flow's description, which the extension hides and shows as the badge with that person's initials (hover for their full name). Your own flows get a highlighted border. Flows without an owner show a "+" badge when you hover over them.
- Flows Filter: Choosing an owner also removes any old initials (e.g. `[MI]`) from the flow's title. Flows that still use initials keep showing them as before.
- Flows Filter: "My flows" (classic UI) now goes by the flow's owner where one is set, so it no longer depends on initials that two people might share.
- Dashboard Home: The Assigned content panel's Status filter now only lists statuses that have content for the chosen repository and assignee, with a count for each, so unused and archived statuses no longer clutter it.
- Style Patches: Localised fields in the content item editor (both UIs) are much more compact. Each locale's badge now sits beside its input, instead of the field's title being repeated above every locale. On by default; to turn it off, untick "Compact localised fields" under "Enable Styles Patches" on the options page.
- Style Patches: Want localised fields even tighter? Tick "Stack localised fields" (under "Compact localised fields" on the options page) to show just the first locale, with the others stacked behind it. Hover over it, or tab into it, to expand them all. Off by default.
- Style Patches: In the content preview (both UIs), ticking Scale now draws a phone, tablet, laptop or desktop monitor around the preview (picked from the preview device's size), so it's obvious you're looking at a scaled-down device. On by default; to turn it off, untick "Device frames on scaled previews" under "Enable Styles Patches" on the options page.
- Style Patches: The content preview's dropdowns (visualisation, locale, device) now wrap onto a second row when the preview pane is narrow, instead of being cut off, and are shown as pills.
- Status Manager: In the new UI's content item editor, opening a child item from the Navigator now shows that item's status pill and picker too. Before, it only appeared on the item you first opened.

### Migration Notes

- Nothing to do. Existing initials keep working; switch a flow over whenever you like by clicking its badge.

---

## v2.11.2 - 2026-12-03

### Summary

Archive and unarchive workflow statuses with one click in the new UI, and author badges and tags on the new UI's flow cards.

### Module Highlights

- Status Manager: On Settings > Workflow statuses in the new UI, each status now has an archive button next to Update and Copy status ID. It renames the status to "… (Archived)", or back again, so it drops out of (or returns to) the status pickers. Archived statuses are dimmed in the list.
- Flows Filter: The new UI's flow cards now get the same author badge and tags as the classic UI. Author initials like `[MI]` (or `[Org]` for shared flows) move from the title into a round badge at the top-right of the card, and `#tags` move from the title and description into coloured tags. The filters themselves are still classic-only for now.
- Flows Filter: Author badges now get their own colour per author in both UIs. Previously most showed the default pale blue (and `Org` happened to come out dark).

---

## v2.11.1 - 2026-12-02

### Summary

Fix for the preview locale sync on hubs with customised locale labels.

### Module Highlights

- Functional Patches: The preview locale sync now also works on hubs that show locales differently, e.g. with a flag instead of the locale code.

---

## v2.11.0 - 2026-12-02

### Summary

New Functional Patches module for small fixes to how Amplience behaves, starting with keeping the preview's locale in step with the item you're editing.

### Module Highlights

- Functional Patches: When you switch an item-level localised content item to another locale, the preview now switches to that locale too, in both the classic and new UIs. On by default; to turn it off, untick "Keep the preview's locale in step with the item" under "Enable Functional Patches" on the options page (or turn off Functional Patches altogether in the popup).

---

## v2.10.0 - 2026-12-02

### Summary

The new UI's content item editor now shows the item's status, and lets you change it.

### Module Highlights

- Status Manager: In the new UI's content item editor, a status pill now sits next to the assignee, like in the classic editor. Click it to change the status; archived statuses aren't listed. You can keep editing and save as normal afterwards.

---

## v2.9.0 - 2026-12-02

### Summary

New Status Manager module for hiding retired workflow statuses.

### Module Highlights

- Status Manager: Statuses can't be deleted in Amplience, so rename any you no longer want to end in "(Archived)" (e.g. "New (Archived)") and they'll no longer appear in the status pickers, in both the classic and new UIs. Content already set to an archived status still shows it. On by default; turn off "Enable Status Manager" in the popup or options to see them again.

---

## v2.8.0 - 2026-11-30

### Summary

The Dashboard Home's Content overview now has the classic dashboard's other panels.

### Module Highlights

- Dashboard Home: Above the content report you'll now find your assigned content, the hub's recent edits, upcoming, current and past editions, and the latest updates from Amplience. Filters apply as soon as you pick them, lists grow with "Show more", and content items open straight in the new UI.

---

## v2.7.2 - 2026-11-19

### Summary

Dashboard Home is now on by default.

### Module Highlights

- Dashboard Home: Now enabled by default, so the Content overview and your hub's dashboards appear at your home page in the new UI without any setup. If you'd rather not use it, turn off "Enable Dashboard Home" in the popup or options; if you'd already set it, your choice is kept.

---

## v2.7.1 - 2026-11-19

### Summary

Fixes the Dashboard Home Content overview showing blank.

### Module Highlights

- Dashboard Home: The Content overview tab now loads. In v2.7.0 its script was left out of the extension, so the tab stayed blank.

---

## v2.7.0 - 2026-11-18

### Summary

New optional Dashboard Home module for the new UI.

### Module Highlights

- Dashboard Home: Visiting your home page shows a placeholder dashboard instead of redirecting to the content list, and clicking the logo at the top of the icon bar takes you there. Off by default; turn it on in the popup or options. The first tab is a Content overview with donut charts of your hub's content, followed by any dashboard extensions registered on your hub.

---

## v2.6.2 - 2026-11-17

### Summary

The pinned workbench tabs only shrink to icons when there are open flows to make room for.

### Module Highlights

- Style Patches: With no flows open, the Flows, Runs and Webhook listeners tabs keep their full names.

---

## v2.6.1 - 2026-11-17

### Summary

The webhooks panel is now "Webhook listeners", matching the core product's own conventions, with a cleaner list and edit dialog.
Webhook support has now been added to core, but is in a separate area of the site with a different UX, so I've left the browser extension as an optional alternative, but just shifted it so it replaces/works alongside rather than clashes with the core one. It can still be toggled on+off in the extension's options.

### Module Highlights

- Flows Webhooks: Search the list, click a listener to edit it, and on wider screens see the URL beside its name. The edit dialog has the name as an editable title, Save at the top, and Copy URL and Delete in a "⋮" menu.
- Flows Webhooks: In the new UI, the "Webhook listeners" link in Settings and the "Manage webhook listeners" link in the flow editor both open the tab instead of a separate settings page. From the flow editor, your flow stays open.
- Style Patches: The Flows, Runs and Webhook listeners tabs show just their icons until you hover over them, leaving more room for open flows (untick "Show pinned tabs as icons" in the options to turn this off). The Development Overview page also fits smaller screens.

---

## v2.6.0 - 2026-11-04

### Summary

In the new UI's flow editor, the Runs button now has the Runs icon instead of the Version History one.

### Module Highlights

- Style Patches: In the new UI's flow editor, the "Runs" button in the right-hand icon bar now uses the same double-arrow icon as "View all runs" and the Runs tab, instead of the clock icon that means Version History. Turn off Style Patches to get the original icon back.

---

## v2.6.0 - 2026-11-04

### Summary

You can now create, edit and delete webhook URLs from the Webhooks tab, in both the classic and new UIs.

### Module Highlights

- Flows Webhooks: A "Create webhook URL" button on the Webhooks tab, and a pencil on each row to edit one. Same fields as Amplience's own webhook library — label, authentication (HMAC secret, header, algorithm, encoding) and schema — in a dialog styled like the new UI.
- Flows Webhooks: Generate a secure secret in one click, and copy it. When you edit a hook that already has a secret, leave the field blank to keep it.
- Flows Webhooks: Delete a webhook URL from the edit dialog, after a confirmation.
- Flows Webhooks: In the new UI's flow editor, the Webhook Trigger's dropdown now shows webhook URLs you've just created or renamed, without reloading the page.
- Flows Webhooks: In the new UI's flow editor, an "Open Webhooks tab" button under a Webhook Trigger's Webhook field takes you to the Webhooks tab with that hook highlighted. Your flow stays open in its own tab.
- Style Patches: In the new UI's flow editor, the "Runs" button in the right-hand icon bar now uses the same double-arrow icon that is being used elsewhere across the app to represent "Runs", instead of the clock icon that means "Version History" elsewhere in the app. (Currently in CMS area, plus it would soon clash once flows version history arrives)

---

## v2.5.6 - 2026-11-04

### Summary

The Webhooks tab now works in the new Amplience UI too.

### Module Highlights

- Flows Webhooks: In the new UI (unifiedapp.amplience.net, and nextgen.amplience.net) there's now a "Webhooks" tab next to Flows and Runs. It stays in the tab bar while a flow is open, so you can grab a webhook URL without leaving the flow you're building - and without losing unsaved changes to it.
- Flows Webhooks: In the new UI, the browser's Back button returns you to Webhooks after you click away to Runs or a flow.
- Flows Webhooks: In the new UI's Settings there's now a "Webhooks" link under Automation, after AI models and Skills. It takes you straight to the Webhooks tab on the Flows page.
- Flows Webhooks: The "show payload schema" arrow has moved to the right-hand end of each row, in both UIs.
- Flows Webhooks fix: The list no longer fails with "Missing permission read on Hub ..." when the browser is holding an expired Amplience sign-in alongside the current one.

---

## v2.5.5 - 2026-11-02

### Summary

The extension applied to unifiedapp URL as well as the nextgen URL. A flow-view toggle for next-gen flow runs, plus smarter flow tagging that ignores numbers and colour codes.

### Module Highlights

- Hotkeys: When viewing a single flow run in the next-gen UI, `V` shows/hides the flow view.
- All next-gen features (Hotkeys, Theming, Style Patches, Enhanced Naming, Flows Migration) now also work at `unifiedapp.amplience.net`, the new UI's new address. `nextgen.amplience.net` keeps working too.
- Flows Filter: Numbers like `#1` and colour codes like `#fff` or `#0f0f0f` in a flow's title or description are no longer picked up as tags.
- Enhanced Naming fix: "Copy asset ID(s)" on the next-gen Assets page keeps its name. Only the content "Copy" action is renamed "Duplicate".
- Enhanced Naming: "Copy asset ID(s)" on the next-gen Assets page now has a clipboard icon, as it's closer to the 'Copy Content ID' action than the "Duplicate" action.

## v2.5.4 - 2026-10-15

### Summary

More hotkeys on the next-gen Assets page, a smarter cheatsheet, and a demo-friendly option to show hotkeys on screen as you use them.

### Module Highlights

- Hotkeys: Many more shortcuts on the next-gen Assets page: publish, add to collection, open, filters, find, list/grid view, paging, select all and deselect all.
- Hotkeys: The `?` cheatsheet in the next-gen UI now shows the shortcuts for the page you're on straight after the global ones.
- Hotkeys: New "Show hotkeys on screen" option on the options page (under Enable Hotkeys, off by default). When on, the key(s) for each hotkey you use pop up at the bottom of the screen for a couple of seconds, so an audience can follow along during demos. Works in both the classic and next-gen UIs.

---

## v2.5.3 - 2026-10-09

### Summary

Flow import and export now work in the next-gen Amplience UI too.

### Module Highlights

- Flows Migration: On nextgen.amplience.net there's now an "Import Flow" button next to "Create new flow" on the Flows page, and an "Export Flow" button in the flow editor header. Exported files work in either UI, so you can export from one and import with the other. Success and error messages appear as notifications in the corner, like nextgen's own.
- Flows Migration: In both UIs the button now reads "Importing..." / "Exporting..." and greys out with a gently pulsing icon while it works, and the "Choose a file..." message is gone.

---

## v2.5.2 - 2026-10-08

### Summary

Keyboard shortcuts start arriving in the next-gen Amplience UI.

### Module Highlights

- Hotkeys: Now available on nextgen.amplience.net for the equivalent actions, including `+` for add to collection.
- Enhanced Naming: Now also runs on nextgen.amplience.net, where the "Copy" bulk action and dropdown menu items now read as "Duplicate". ("Copy" suggests a "Copy" & "Paste" behaviour and "C" has a crowded hotkey space compared to "D".)

---

## v2.5.1 - 2026-10-07

### Summary

Updated for Amplience's latest release, which renames the core apps (Dynamic Content is now the **CMS** and Content Hub is now the **DAM**) and adds Workforce to the app switcher natively.

### Module Highlights

- Enhanced Naming: Reworked for the new app names. Amplience now labels its apps "CMS" and "DAM", so the module now spells those out in full ("Content Management System" and "Digital Asset Management") in the subtitles on the homepage cards and in the app switchers. The dashed "AI & Automation" frame on the homepage has been retired.
- Style Patches: The app switcher and homepage app cards have been restyled to suit the new title-and-subtitle layout, with consistent hover colours across the CMS, DAM and account areas, and tidier spacing on the homepage.
- Style Patches: The extra Workforce link we added to the app switcher has been removed, as Amplience now includes one itself.
- Style Patches: Now also runs on the next-gen Amplience UI at nextgen.amplience.net.
- Theming: Your hub colours now carry through to the next-gen Amplience UI at nextgen.amplience.net, across content, assets, flows and reviews. The per-hub dark mode switch works there too, using the new UI's own dark theme mechanism.

### Breaking / Behavioral Changes

- The Workforce entry in the app switcher is now Amplience's own rather than one added by the extension. It works the same way, but no longer disappears when Style Patches is turned off.
- The extension now runs on nextgen.amplience.net as well, so Chrome may ask you to approve the extra site access when it updates.

---

## v2.5.0 - 2026-09-03

### Summary

Webhook URLs are now visible from the flows list, instead of being buried in a flow edit screen

### Module Highlights

- Style Patches: The flow tab you're on (Flows, Runs or Reviews) is now kept in the URL, so refreshing no longer drops you onto a different tab, and you can link someone straight to Runs. Works around a core-product quirk where the URL set the tab on load but never followed your clicks.
- Flows Webhooks (new): Adds a "Webhooks" tab next to Flows, Runs and Reviews, listing every webhook URL in the hub with its payload schema and security type. Copy any URL in one click. URLs stay masked until you reveal them, and re-mask themselves after 30 seconds so they don't linger on screen during a screen-share. Off by default - enable it from the popup or options page.

---

## v2.4.12 - 2026-08-14

### Summary

A couple of fixes for the latest Amplience release

### Module Highlights

- Style Patches: Updated padding targeting to better match the latest interface updates.
- Flows Filter: Fixed the flows list breaking (no badges, tags, archiving or list view) after the latest core-product update, and hardened it so a future Amplience layout change degrades to standard Amplience behaviour instead of breaking the panel.

---

## v2.4.11 - 2026-07-03

### Summary

Fine-tuning

### Module Highlights

- Style Patches: Fine-tune the manifest to load the files at the right times.

---

## v2.4.10 - 2026-07-03

### Summary

Bug fix following style-patch-scoping

### Module Highlights

- Style Patches: Re-add responsive width fix on homepage

---

## v2.4.9 - 2026-07-03

### Summary

Scope the style patches to only load on their product area.

### Module Highlights

- Style Patches: Scope the style patches to only load on their product area.

---

## v2.4.8 - 2026-06-30

### Summary

Improve the thumbnail card layout, tabs & field groups UI & remove a fix that's been incorporated into the main product.

### Module Highlights

- Style Patches: Improve the thumbnail card layout, tabs and field groups UI.
- Style Patches: We no longer need the monaco scroll bug fix, as it's now been fixed in the core product.

---

## v2.4.7 - 2026-06-25

### Summary

Flows Migration now detects cross-hub imports and strips hub-specific data (assigned reviewers) from human-review steps, preventing unresolvable user IDs from appearing after import. Flows Filter updated to match a recent Amplience card layout change.

### Module Highlights

- Flows Migration: Cross-hub imports now automatically strip assigned reviewers from human-review steps, so imported flows don't carry over user references that don't exist in the target hub.
- Flows Filter: Fixed author/tag badge injection to match the updated flow card DOM structure in the latest Amplience release.

---

## v2.4.6 - 2026-06-23

### Summary

Make sure the export button is in a good position.

### Module Highlights

- Flows Migration: Make sure the export button is in a good position.

---

## v2.4.5 - 2026-06-23

### Summary

Bug fixes and error logging enhancements across Style Patches and Flows Migration.

### Module Highlights

- Style Patches: Fixed Workforce hub link and improved Workforce CSS with clearer comments for better maintainability and layout stability.
- Flows Migration: Enhanced error logging in console for import/export operations to help with debugging.

---

## v2.4.4 - 2026-06-11

### Summary

Hardening pass: Flows Migration now handles flows with no `virtualActions`, Style Patches adds defensive Workforce flow-page CSS for tighter spaces, and Hotkeys gains pagination fixes plus new bulk-selection shortcuts.

### Module Highlights

- Flows Migration: Import no longer errors when a flow payload omits `virtualActions`.
- Style Patches: Added defensive Workforce flow CSS for better small-space behaviour in flow run/review layouts.
- Hotkeys: Fixed arrow-key pagination hotkeys (→ and ←) on listing and schema pages; added "S" for Sync and "T" for Tag bulk actions on listing page.

---

## v2.4.3 - 2026-06-02

### Summary

Fix flows filter to work with the latest core-product release.

---

## v2.4.2 - 2026-05-21

### Summary

Adds a new optional Skip Splash Screen module that can automatically skip the splash screen when logging in, making for a smoother/quicker login journey.

### Module Highlights

- Skip Splash Screen: New module. Automatically clicks the login splash screen button on `#/login` when enabled.
- Skip Splash Screen: Defaults to off and can be toggled from both the popup and the options page.
- Also improved popup & options screens slightly.

---

## v2.4.1 - 2026-05-19

### Summary

Polish and bug-fix pass across Flows Filter and Flows Migration, plus Workforce layout fixes in Style Patches.

### Module Highlights

- Flows Filter: Table view now shows a sticky column-header row (Name, Description, Last Run, Actions, Author, Tags) when in list/table mode.
- Flows Migration: Fixed a bug where importing a flow with no interfaceId mappings would fail silently due to an empty regex.
- Style Patches: Defines `--mantine-radius-sm` and tightens Workforce flow-detail header layout.

---

## v2.4.0 - 2026-05-15

### Summary

Introduces the new Flows Migration module, enabling users to export individual Content Flow configurations as JSON files from the Content Studio interface, and then import them either to the same hub or a different one.

### Module Highlights

- Flows Migration: New module.
  - Adds an "Export Flow" button to individual Content Flow detail pages, allowing users to download complete flow configurations (label, description, status, flow) as `flow-<flowId>.json` files.
  - Adds an "Import Flow" button to the Content Flows listing page, allowing users to import previously exported flow configurations.

### Notes

- Flows Migration module is enabled by default and automatically injects/removes UI based on toggle state without requiring a page reload.
- Import/Export functionality requires an active Amplience session (Auth0 JWT authentication).
- Flows can be exported from one hub and imported into another.
- The import also handles the swapping of interfaceIds when moving between hubs. But if the new hub doesn't have the same extensions enabled you will need to fix that part manually.
- One complication with cross-hub flow migration is the webhook IDs have to be updated manually after import. This could hopefully be addressed in a future update.

---

## v2.3.10 - 2026-05-15

### Summary

Very minor CSS fix and remove console.logs

---

## v2.3.9 - 2026-05-14

### Summary

Flows Filter gains toggleable grid and list view modes with a sticky filter bar, and Style Patches adds a z-index fix for Workforce.

### Module Highlights

- Flows Filter: New grid/list view toggle for switching between flow layouts (responsive, visible at 1050px+).
- Flows Filter: Sticky filter bar that stays visible while scrolling the flows list, with improved search limiting.
- Style Patches: Fixed z-index issue in Workforce header.

### Migration Notes

- View preference (grid/list) is persisted in `chrome.storage.sync` and restored on page load.

---

## v2.3.8 - 2026-05-09

### Summary

Introduces the new Enhanced Naming module for clearer app labels, expands Style Patches coverage across home/DC/DAM switcher layouts, and adds a small theming polish for switcher secondary links.

### Module Highlights

- Enhanced Naming: New module. Optionally relabels key app names in the Amplience home and switcher UI to clearer terms (for example, Content, Digital Assets, and Content Management labels).
- Style Patches: Adds DAM-specific switcher layout improvements and consistent app-list spacing/styling across switcher menus.
- Style Patches: Improves homepage card spacing/layout and DC masthead/switcher responsiveness at narrower widths.
- Style Patches: Adds a missing Workforce entry into the switcher app list while style patches are enabled, and removes it again when disabled.
- Theming: Improves secondary switcher item colours in themed mode.

### Notes

- Enhanced Naming defaults to on but can be enabled from both popup and options.

---

## v2.3.7 - 2026-05-07

### Summary

Hotkeys filter handling now plays nicely with mouse-driven filter panels, and deselection is more reliable across edge cases.

### Module Highlights

- Hotkeys: Hotkey-driven filtering now works whether the filter panel was opened via keyboard shortcut or by clicking it open.
- Hotkeys: More reliable deselection rules.

---

## v2.3.6 - 2026-05-07

### Summary

Hotkeys gains visual cues that make content-type filtering by keyboard easier to discover and follow.

### Module Highlights

- Hotkeys: Tooltip shown when the content-type filter is listening for input.
- Hotkeys: Real-time highlighting of matching options as you type.

---

## v2.3.5 - 2026-05-07

### Summary

Style Patches gains broader coverage, with each area's overrides now scoped to a documented minimum supported width.

### Module Highlights

- Style Patches: Improved patch coverage across more areas of the Amplience UI.
- Style Patches: Each style file declares the minimum width it helps support down to, so behaviour at smaller viewports is clearer.

---

## v2.3.4 - 2026-05-06

### Summary

Small spacing fix for the Flows Filter input.

### Module Highlights

- Flows Filter: Better block padding around the filter UI.

---

## v2.3.3 - 2026-04-28

### Summary

Robustness fixes for the Favicon & Title Updater, mainly around SPA navigation and developer-time extension reloads. No user-visible behaviour change in normal use.

### Module Highlights

- Favicon & Title Updater: Guards against duplicate `MutationObserver` and `popstate` listeners if the module is started while already enabled.
- Favicon & Title Updater: `currentUrl` now syncs to the current URL on start, avoiding a spurious rule application on first navigation.
- Favicon & Title Updater: `pushState`/`replaceState` patches early-return when disabled, removing per-navigation overhead.
- Favicon & Title Updater: Chrome API calls in intervals and observers guard against invalidated extension contexts (e.g. after reloading the extension during development).

---

## v2.3.2 - 2026-04-28

### Summary

Flows Filter now picks up tags from descriptions as well as titles, and supports hyphenated tags.

### Module Highlights

- Flows Filter: Tags detected in the flow description as well as the title, with duplicates removed.
- Flows Filter: Hyphenated tags now supported.

---

## v2.3.1 - 2026-04-24

### Summary

Adds a support-specific favicon for Amplience Support pages.

### Module Highlights

- Favicon & Title Updater: Support favicon applied on `support.amplience.com` pages.

---

## v2.3.0 - 2026-04-17

### Summary

Adds the Favicon & Title Updater module — a hardcoded, simplified version of the standalone [Favicon Swapper](https://github.com/mattisherwood/favicon-swapper) extension, now built directly into Amplience Helper.

### Module Highlights

- Favicon & Title Updater: New module. Swaps the browser tab favicon and prepends a context-aware title for each Amplience interface area (Dynamic Content, Content Hub, Workforce). Toggle via popup and options page.

---

## v2.2.3 - 2026-04-24

### Summary

Theming now supports per-hub configuration. Each hub keeps its own colour and dark-mode preference, and hub labels are shown in popup/options for easier management.

### Module Highlights

- Theming: Theme settings are now stored per hub, based on the hub segment in the DC URL.
- Theming: Popup and options now render one theme row per hub with label, colour control, dark toggle, and remove action.
- Theming: Friendly hub labels are auto-detected from the DC UI and used in controls, with the hub key available on hover.

### Migration Notes

- Existing single-theme values are replaced by the new per-hub theme structure. Visit each hub once to auto-create and manage its theme entry.

---

## v2.2.0 - 2026-04-16

### Summary

Adds the Theming module, bringing a customisable colour theme and optional dark mode to the Amplience DC interface.

### Module Highlights

- Theming: New module. Applies a user-defined accent colour to the DC interface via a CSS variable. Includes an optional dark mode. Both the colour and dark toggle are accessible directly from the popup and options page.

---

## v2.1.0 - 2026-04-01

### Summary

First public release on the Chrome Web Store. No new module features; this version marks the move to store-managed distribution, adds the required 128×128 icon asset for the store listing, and refreshes installation documentation to reflect both Store and manual install paths.

### Module Highlights

No module changes in this release.

### Migration Notes

- Users previously on a manual Load unpacked install can switch to the Chrome Web Store listing for automatic updates. Manual installation remains fully supported for contributors and developer use.

---

## v2.0 - 2026-03-25

### Summary

Major restructuring of the extension. Hotkeys merged in from a standalone extension, background service worker removed, context menu removed, and modules reorganised under a unified toggle system. Extension renamed to reflect its broader scope.

### Module Highlights

- Extension: Renamed; background service worker and context menu removed.
- Extension: `contextMenus` permission removed — toggles managed exclusively via popup and options page.
- Hotkeys: Integrated from standalone `amplience-hotkeys` extension; now toggle-controlled via `chrome.storage.sync`.
- Flows Filter: Renamed from `content-flows-filter` internally.

---

## v1.5.1 - 2026-03-13

### Summary

Flows filter gains awareness of the current user, surfacing their flows and enabling a personal filter mode.

### Module Highlights

- Flows Filter: Detects the current user's initials and highlights their flows; adds a "My flows" toggle.

### Notes

- "My flows" matches initials from the flow title naming convention only — a usability convenience, not full RBAC identity.

---

## v1.5 - 2026-03-11

### Summary

Flows filter now parses structured metadata out of flow titles.

### Module Highlights

- Flows Filter: Extracts author and tag data from flow titles based on naming convention.

---

## v1.4 - 2026-02-24

### Summary

Introduced the Flows Filter module with real-time filtering, debouncing, and a toggle in popup, options, and context menu.

### Module Highlights

- Flows Filter: Filter input with clear button, 100ms debouncing, data-visibility-based show/hide, mutation observer for dynamically loaded panels.
- Extension: Added `flowFilter` setting; content script extended to cover `content-studio/content-flows` URLs.

---

## v1.3 - 2026-02-24

### Summary

Added quick-access toggles for enabling/disabling patches without opening options.

### Module Highlights

- Extension: Popup checkbox on extension icon; right-click context menu checkbox; state synced via `chrome.storage.sync`.

---

## v1.2 - 2026-02-24

### Summary

Added a full extension options page with the first user-facing module toggle.

### Module Highlights

- Style Patches: `stylesEnabled` setting added to storage; UI toggle in the options page.
- Extension: Options page introduced.

---

## v1.1 - 2026-01-23

### Summary

Minor style polish for top-nav interactions.

### Module Highlights

- Style Patches: Cleaner top-nav item interactions.

---

## v1.0 - 2026-01-23

### Summary

Initial release. Responsive and readability CSS improvements applied to Amplience pages.

### Module Highlights

- Style Patches: Responsive header, flexible layout (removed min-width constraints), improved table column widths.
