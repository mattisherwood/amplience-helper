# Privacy Policy

**Amplience Helper** is a browser extension that adds productivity & usability improvements to the Amplience web apps (CMS, DAM, Workforce and UnifiedApp). This page explains what it does with your data.

**In short: the extension does not collect, store or send your data to the developer or to any third party.** It has no analytics, tracking or advertising, and it requests only the `storage` permission.

## What the extension stores

Your settings (which modules are switched on, per-hub theme colours, and similar preferences) are saved with Chrome's storage API. If you have Chrome sync turned on, Chrome syncs them across your signed-in browsers. This data stays within your browser and Google account and is never sent to the developer.

## Where it runs

The extension runs only on Amplience's own web apps on `amplience.net` (for example `app.amplience.net` and `unifiedapp.amplience.net`) and on `support.amplience.com`. It changes how those pages look and behave in your browser. Page content is processed locally and is not collected or transmitted by the extension.

## Modules that use your Amplience sign-in

Five modules, each on by default and each switchable off, read the Amplience access token that the Amplience web app already stores in your browser (in the page's local storage). They use it only to make requests to Amplience's own APIs (`api.amplience.net`, `auth.amplience.net` and `dam-api.amplience.net`) on your behalf:

- **Dashboard Home**: to count your hub's content and assets for the Overview dashboard, count and list Workforce flows, flow runs (with their error messages and what started them, such as a webhook or a person) and open reviews, read your organisation's AI credit balance and its credit report (to show which features used credits, and when; who used them is ignored), list content assigned to you, scheduled editions and your media hub's assets (for example recently added ones, or images without alt text, with their thumbnails), and list the dashboard extensions registered on your hub.
- **Flows Filter**: to list your organisation's members, so a flow's owner shows by name and you can pick a new one, and to save the chosen owner into the flow's description.
- **Flows Migration**: to read a flow when you export it, and on import to find the target hub and its extension instances and create the flow there.
- **Flows Webhooks**: to list your hub's webhook listeners, and to create, edit or delete one when you ask it to.
- **Status Manager**: to set a content item's workflow status from the new UI's editor, to archive or restore a workflow status (by renaming it), and to read and change assets' workflow statuses.

For all of them:

- The token is used only within your browser. It is not stored by the extension, not sent to the developer or any third party, and never shared with embedded extensions.
- Requests are made with your own permissions, so the extension can only see or change what you could already see or change in Amplience.

### Dashboard Home extras

- The "Brief me" button (an option of Dashboard Home, on by default) sends the dashboard's figures for the hub (counts such as content edited, flow runs failed and AI credits used, plus the names of flows whose runs failed and the hub's name) to Amplience's own AI assistant service on `api.amplience.net`, the one the Amplience app's assistant uses, with your token. It's sent only when you click the button, and uses your organisation's AI credits like the app's assistant does. The answer is kept in your browser's local extension storage until the end of the day, so it can be shown again without asking again.
- The "Updates from Amplience" panel reads Amplience's public product announcements feed (`ampproduct-doc.cdn.content.amplience.net`), the same one the classic dashboard shows. That request carries no token or personal data.

### Embedded dashboard extensions

Dashboard Home can display Dashboard extensions that your organisation has registered on your hub, loaded from the URLs in that registration. They run in sandboxed frames and are operated by whoever hosts them; they are not part of this extension. They receive only the API responses they are permitted to read or modify under their own registration in your hub, according to that registration's Read and Modify settings. How such an extension handles data is governed by its own provider, not by this extension.

## What the extension does not do

- It does not collect personal information, browsing history or analytics.
- It does not sell data or share it with third parties.
- It does not use data for advertising, profiling or credit decisions.
- It does not load or run remote code as part of the extension itself.

## Changes to this policy

If the extension's data handling changes, this page will be updated and the change noted in the [changelog](CHANGELOG.md).

## Contact

Questions about this policy can be raised as an issue at <https://github.com/mattisherwood/amplience-helper/issues>.
