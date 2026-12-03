// Status Manager - page-world bridge (new UI only)
//
// Runs in the page's own JavaScript world ("world": "MAIN" in manifest.json)
// so it can reach the new UI's Redux store. It has two jobs:
//
//  1. After status-manager.nextgen.js changes an item's status, tell the
//     open editor the item's new version (details below).
//  2. After status-manager.settings.js renames a status, refresh the app's
//     cached list of statuses, so the settings table and every status
//     picker show the new name. It invalidates the `WorkflowState` LIST tag
//     on the `restApi` slice, as the app's own status form does after a
//     save. That event carries no data, so a page script firing it could do
//     no more than cause a harmless refetch.
//
// Why (verified 2026-12-02): changing the status bumps the item's version.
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
})()
