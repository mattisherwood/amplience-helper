[< Back](../../README.md)

# Flows Filter Module

Adds filtering controls and flow owners for Workforce Content Flows in Amplience Content Studio, and owner badges and tags on the new UI's flow cards.

## Enable Or Disable

Use either:

- Extension popup: toggle **Enable Flows Filter**
- Extension options page: toggle **Enable Flows Filter**

The setting key is `flowFilter` in `chrome.storage.sync`.

## What It Does

- Injects a flow filter UI into the flows panel
- Supports text filtering with debounce
- Supports quick tag filtering controls (`#word` in the title or description; plain numbers like `#1` and 3/6-digit hex colours like `#fff` / `#0f0f0f` are ignored)
- Shows each flow's owner as a badge; click it to choose a different owner from your organisation (see [Flow naming convention](#flow-naming-convention))
- Supports a **My flows** mode\* based on the flow's owner (or, for older flows, the initials in its title)
- Moves flows with `(Archived)` in their title into a collapsible **View Archived** section at the bottom of the list
- Provides **grid and list view toggles** for switching between flow layout modes (list view available at 1050px+ screen width)\*

\* _The user's most recent preference is saved across page loads/visits_

### In the new UI

On the flows listing's grid view:

- Each card gets an owner badge at the top-right. Clicking it opens a picker of the org's members (plus "Shared (Org)" and "No owner"). Your own flows have a highlighted border; flows with no owner show a "+" badge on hover.
- `#tags` move into tag chips, using the same parsing as the classic UI.

Filtering, My flows, archiving and the list view aren't there yet.

## Flow naming convention

| Where       | Convention                     | Meaning                                                   |
| ----------- | ------------------------------ | --------------------------------------------------------- |
| Description | `[user:<uuid>]` (at the end)   | The flow's owner. Set from the badge picker.              |
| Description | `[user:Org]`                   | Shared flow                                               |
| Title       | `[AB]` (1-3 characters)        | Older owner convention: author initials (`[Org]` shared)  |
| Either      | `#word`                        | A tag                                                     |

`[user:]` also accepts the full GraphQL user ID (base64 of `User:<uuid>`), which is what the API returns; the UUID form is what gets written, as it's shorter. When a flow has both, `[user:]` wins. Choosing an owner in the picker removes the title's initials.

Parsing lives in `parseFlowText()` in `utils.js`, shared by both UIs.

## Scope

This module targets Content Studio flow pages under:

- `https://app.amplience.net/content-studio/*`

and, for the new UI's card decoration, any page on:

- `https://nextgen.amplience.net/*` and `https://unifiedapp.amplience.net/*` (the script only acts on `/:org/flows/:hub`)

## Files

- `flows-filter.js`: UI injection, filtering logic, settings listener, and view toggle behavior
- `flows-filter.css`: Styles for filter UI elements and sticky filter bar
- `table-view.css`: Styles for tabular (list) flow layout with responsive grid-based design (visible at 1050px+)
- `utils.js`: Shared helpers for both UIs, including `parseFlowText()` (owner and tags from a flow's title/description) and the colour helpers
- `flows-filter.owners.js`: Both UIs - the owner badge, the owner picker, saving a new owner, and `isMine()`
- `flows-filter.owners.css`: Styles for the owner picker (each UI styles its own badge)
- `flows-filter.api.js`: Both UIs - API calls for the signed-in user, org members, reading and updating a flow
- `flows-filter.nextgen.js`: New UI card decoration (owner badge, tags)
- `flows-filter.nextgen.css`: Styles for the new UI badge and tags
- `flows-filter.bridge.js`: Runs in the page's own world (`"world": "MAIN"`) and asks the app to refetch its flow list after an owner change, by invalidating the `ContentFlows` tag on the `graphQLApi` RTK Query slice. Carries no data; if the store can't be found, the card updates on the next reload instead.

## DOM Assumptions

Amplience reshapes the flow-card markup fairly regularly (four breaks between
March and August 2026), so this module deliberately avoids fixed child indexes.

`getFlowCardParts()` derives everything from the title `<p>` - the one node the
module genuinely needs - and stamps each part it finds with a `data-flow-part`
attribute:

| `data-flow-part` | What it is                            |
| ---------------- | ------------------------------------- |
| `body`           | The card row: meta + content          |
| `meta`           | "Last run ..." / "New" chip           |
| `content`        | Column holding the stage and actions  |
| `stage`          | Title + description (injection point) |
| `actions`        | Enable toggle + Run button            |

Both stylesheets target those attributes rather than nesting depth. If the
markup changes again:

1. Only `getFlowCardParts()` should need editing - not the CSS.
2. If a part can't be found, that card is left as stock Amplience (a single
   `console.warn`), the rest of the list still filters, and nothing throws.

An attribute is used rather than a class because React overwrites `className`
when it re-renders a card.

## New UI DOM Assumptions

`flows-filter.nextgen.js` relies on:

| Selector                                  | What it is                                     |
| ----------------------------------------- | ---------------------------------------------- |
| `[data-testid="resource-card-shell"]`     | Each card in the flows grid                    |
| `[data-testid^="flow-actions:"]`          | The card's "..." menu, confirming a flow card  |
| First `.mantine-Stack-root` in the card   | Holds the title `<p>`, then the description    |

The `flow-actions:` testid's suffix is also the flow's ID, used when saving an owner. If any of these go away, cards are left as stock Amplience. React's own `<p>`s are hidden rather than edited, with a decorated copy shown beside them, so React re-renders can't clash with our changes.

## Troubleshooting

1. Confirm **Enable Flows Filter** is turned on.
2. Navigate to a flows view where the flows panel is rendered.
3. Check DevTools > Sources > Content scripts and verify `flows-filter.js` is injected.
4. If panel UI loaded late, wait briefly for mutation-observer injection.
