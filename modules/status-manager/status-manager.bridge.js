// Status Manager - page-world bridge (new UI only)
//
// Runs in the page's own JavaScript world ("world": "MAIN" in manifest.json)
// so it can reach the new UI's Redux store. It has four jobs:
//
//  1. After status-manager.nextgen.js changes an item's status, tell the
//     open editor the item's new version (details below).
//  2. After status-manager.settings.js renames a status, refresh the app's
//     cached list of statuses, so the settings table and every status
//     picker show the new name. It invalidates the `WorkflowState` LIST tag
//     on the `restApi` slice, as the app's own status form does after a
//     save. That event carries no data, so a page script firing it could do
//     no more than cause a harmless refetch.
//  3. Tell status-manager.nextgen.js which item the editor is showing, as
//     drilling into a child item doesn't put the child's id in the URL.
//     It only reads the store, and only ever answers with an item id.
//  4. For status-manager.assets.js: say which asset each DAM gallery card
//     and Asset info panel shows, read asset statuses from the app's cache,
//     and refresh the cache after a status change (details further down).
//
// Job 1, why (verified 2026-12-02): changing the status bumps the item's version.
// An open editor keeps its own copy of the version in the store
// (contentEditor.sessions[...].nodes[id].latest.version) and saves with it,
// so without this the next Save would fail with a version conflict. The app
// solves the same problem after renaming an item outside the editor by
// dispatching contentEditor/nodeRenamed (label + version) for every open
// editor session, so this does the same with the item's unchanged label.
//
// The content list isn't updated: like any change made outside the list
// (classic app, other users, API), it shows the old status until reloaded.
// (Patching the list's cache was tried, but the list refetches from a search
// index that lags behind, so the old status came straight back.)
//
// The event's detail is a JSON string { id, version }. The version is only
// ever moved forward, so a page script firing the same event could at most
// make an editor's next Save fail.
//
// If the store can't be found or the slice changes, nothing happens: the
// status still changes, but Save in an already-open editor may then fail
// until the editor is reloaded.

;(function () {
  "use strict"

  const EVENT = "amplience-helper:content-item-version-changed"
  const STATES_EVENT = "amplience-helper:workflow-states-changed"
  const EDITOR_ITEM_EVENT = "amplience-helper:editor-item-request"
  const EDITOR_ITEM_ATTRIBUTE = "data-amplience-editor-item"
  // The top-level item of the open editor: .../content-items/<id> or
  // .../content-items/editor:<id>~0 (after drilling into a child item).
  const EDITOR_ROOT_PATTERN = /\/content-items\/(?:editor:)?([0-9a-f-]{36})/i
  const ASSET_REQUEST_EVENT = "amplience-helper:asset-statuses-request"
  const ASSET_ANSWER_ATTRIBUTE = "data-amplience-asset-statuses"
  const ASSET_CHANGED_EVENT = "amplience-helper:asset-changed"
  const ASSET_ID_ATTRIBUTE = "data-amplience-asset-id"
  const MEDIA_PATH_PATTERN = /^\/[^/]+\/media\/([^/]+)/
  const UUID_PATTERN = /^[0-9a-f-]{36}$/i
  const MAX_FIBERS = 5000 // the store's Provider sits a few fibers from the root

  let store = null

  function isAppStore(candidate) {
    try {
      const state = candidate.getState()
      return Boolean(state && state.contentEditor)
    } catch (error) {
      return false
    }
  }

  // Same lookup as flows-webhooks.bridge.js: walk down from React's root
  // fiber to react-redux's <Provider store>. Looked up once per page.
  function findStore() {
    if (store) {
      return store
    }

    const root = document.getElementById("root")
    const key =
      root && Object.keys(root).find((name) => name.startsWith("__reactContainer$"))

    if (!key) {
      return null
    }

    const stack = [root[key]]
    let visited = 0

    while (stack.length && visited < MAX_FIBERS) {
      const fiber = stack.pop()
      visited += 1

      if (!fiber) {
        continue
      }

      const props = fiber.memoizedProps

      if (props && props.store && isAppStore(props.store)) {
        store = props.store
        return store
      }

      stack.push(fiber.sibling, fiber.child)
    }

    return null
  }

  // Which item the editor is showing. Drilling into a child item keeps the
  // top-level item's id in the URL; the child shown is the editor tab's
  // `editorSelectedNode` (contentItemsWorkbench.tabs.entities["editor:<id>"]
  // .state, verified 2026-12-04). The answer is left on <html> for
  // status-manager.nextgen.js, which fires this event and reads it straight
  // back (events are handled synchronously, across worlds). If the store
  // can't be read, no answer is left and the URL's item is used.
  document.addEventListener(EDITOR_ITEM_EVENT, () => {
    const match = window.location.pathname.match(EDITOR_ROOT_PATTERN)
    const appStore = match ? findStore() : null
    let itemId = null

    try {
      const tabs = appStore && appStore.getState().contentItemsWorkbench.tabs
      const tab = tabs && tabs.entities["editor:" + match[1]]
      itemId = (tab && tab.state && tab.state.editorSelectedNode) || null
    } catch (error) {
      itemId = null
    }

    if (itemId) {
      document.documentElement.setAttribute(EDITOR_ITEM_ATTRIBUTE, itemId)
    } else {
      document.documentElement.removeAttribute(EDITOR_ITEM_ATTRIBUTE)
    }
  })

  document.addEventListener(STATES_EVENT, () => {
    const appStore = findStore()

    if (!appStore) {
      console.warn(
        "[Amplience Helper] status-manager: app store not found, status list not refreshed",
      )
      return
    }

    // The same action api.util.invalidateTags([...]) creates.
    appStore.dispatch({
      type: "restApi/invalidateTags",
      payload: [{ type: "WorkflowState", id: "LIST" }],
    })
  })

  document.addEventListener(EVENT, (event) => {
    let detail = null

    try {
      detail = JSON.parse(event.detail)
    } catch (error) {
      return
    }

    const id = detail && typeof detail.id === "string" ? detail.id : null
    const version = detail && Number.isInteger(detail.version) ? detail.version : null

    if (!id || version === null) {
      return
    }

    const appStore = findStore()

    if (!appStore) {
      console.warn(
        "[Amplience Helper] status-manager: app store not found, editor version not updated",
      )
      return
    }

    const sessions = appStore.getState().contentEditor.sessions || {}

    Object.values(sessions).forEach((session) => {
      const node = session && session.nodes && session.nodes[id]

      if (node && node.latest && node.latest.version < version) {
        appStore.dispatch({
          type: "contentEditor/nodeRenamed",
          payload: {
            sessionId: session.id,
            nodeId: id,
            label: node.label,
            version: version,
          },
        })
      }
    })
  })

  /* ------------------------------------------------------- asset statuses */

  // Job 4, for status-manager.assets.js (asset workflow status in the DAM's
  // table and gallery views and its Asset info panel). The request only
  // reads the store, and only answers with asset ids, statuses and the
  // media hub's id.

  // Which asset a gallery card or an Asset info panel shows isn't in their
  // DOM, only in their React props: the card's `asset` prop (~8 fibers up,
  // verified 2026-12-16) or the panel's `assetId` (~4 up). Grid cards are
  // skipped: they have the app's own status pill.
  function assetIdFor(element) {
    const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$"))
    let fiber = key ? element[key] : null

    for (let i = 0; fiber && i < 12; i++, fiber = fiber.return) {
      const props = fiber.memoizedProps

      if (props && typeof props.assetId === "string") {
        return props.assetId
      }

      if (props && props.asset && typeof props.asset.id === "string") {
        return props.asset.id
      }
    }

    return null
  }

  function tagAssetElements() {
    document
      .querySelectorAll(
        '[data-testid="resource-card-shell"], [data-testid="asset-info-panel"]',
      )
      .forEach((element) => {
        const actions = element.closest('[data-testid="resource-card-actions"]')
        // (Not counting status-manager.assets.js's own pill.)
        const isGridCard =
          actions &&
          actions.querySelector(
            'button[aria-label$="workflow status"]:not(.amplience-asset-status)',
          )
        const assetId = isGridCard ? null : assetIdFor(element)

        if (assetId) {
          element.setAttribute(ASSET_ID_ATTRIBUTE, assetId)
        } else {
          element.removeAttribute(ASSET_ID_ATTRIBUTE)
        }
      })
  }

  // Every asset in the app's DAM API cache (asset lists, and single assets
  // fetched with their workflow), taking the most recently fetched copy.
  function cachedStatuses(state) {
    const statuses = {}
    const fetchedAt = {}
    const queries = (state.damApi && state.damApi.queries) || {}

    Object.values(queries).forEach((query) => {
      const data = query && query.data
      const assets = !data
        ? []
        : Array.isArray(data.data)
          ? data.data
          : Array.isArray(data)
            ? data
            : [data]

      assets.forEach((asset) => {
        if (
          asset &&
          typeof asset.id === "string" &&
          asset.workflow &&
          (query.fulfilledTimeStamp || 0) >= (fetchedAt[asset.id] || 0)
        ) {
          fetchedAt[asset.id] = query.fulfilledTimeStamp || 0
          statuses[asset.id] =
            typeof asset.workflow.status === "string" ? asset.workflow.status : null
        }
      })
    })

    return statuses
  }

  // The media hub in the URL (/<org>/media/<tag>), as its uuid. The app keeps
  // it as a GraphQL id: base64 of "MediaHub:<uuid>".
  function currentMediaHubId(state) {
    const match = window.location.pathname.match(MEDIA_PATH_PATTERN)
    const hubs = state.activeHubs || {}

    if (!match || hubs.requestedMediaHubName !== decodeURIComponent(match[1])) {
      return null
    }

    try {
      const id = atob(hubs.mediaHubId).split(":")[1]
      return UUID_PATTERN.test(id) ? id : null
    } catch (error) {
      return null
    }
  }

  // Answered synchronously; the answer is left on <html> as JSON.
  document.addEventListener(ASSET_REQUEST_EVENT, () => {
    const appStore = MEDIA_PATH_PATTERN.test(window.location.pathname)
      ? findStore()
      : null
    let answer = null

    try {
      if (appStore) {
        const state = appStore.getState()
        tagAssetElements()
        answer = JSON.stringify({
          mediaHubId: currentMediaHubId(state),
          statuses: cachedStatuses(state),
        })
      }
    } catch (error) {
      answer = null
    }

    if (answer) {
      document.documentElement.setAttribute(ASSET_ANSWER_ATTRIBUTE, answer)
    } else {
      document.documentElement.removeAttribute(ASSET_ANSWER_ATTRIBUTE)
    }
  })

  // After a status change: refresh the app's copy of the asset (grid, table,
  // preview) and the filter counts, with the same tags the app's own status
  // change invalidates. A page script firing this could at most cause a
  // harmless refetch.
  document.addEventListener(ASSET_CHANGED_EVENT, (event) => {
    let id = null

    try {
      id = JSON.parse(event.detail).id
    } catch (error) {
      return
    }

    const appStore =
      typeof id === "string" && UUID_PATTERN.test(id) ? findStore() : null

    if (!appStore) {
      return
    }

    appStore.dispatch({
      type: "damApi/invalidateTags",
      payload: [
        { type: "Asset", id: id },
        { type: "Asset", id: "FACETS" },
      ],
    })
  })
})()
