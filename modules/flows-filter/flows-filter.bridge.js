// Flows Filter - page-world bridge (new UI only)
//
// Runs in the page's own JavaScript world ("world": "MAIN" in manifest.json)
// so it can reach the new UI's Redux store. Its one job: after
// flows-filter.nextgen.js changes a flow's owner, make the app refetch its
// flow list so the card updates without a reload.
//
// The listing is fed by the getContentFlows RTK Query endpoint on the app's
// `graphQLApi` slice, which provides the `ContentFlows` tag (verified
// 2026-12-03). Invalidating that tag refetches it, exactly as
// api.util.invalidateTags(["ContentFlows"]) would.
//
// The event carries no data, so a page script firing it can do no more than
// cause a harmless refetch. If the store can't be found or the slice is
// renamed, nothing happens and the card shows the change on the next reload.

;(function () {
  "use strict"

  const EVENT = "amplience-helper:refresh-content-flows"
  const REDUCER_PATH = "graphQLApi"
  const TAG = "ContentFlows"
  const MAX_FIBERS = 5000 // the store's Provider sits a few fibers from the root

  let store = null

  function isAppStore(candidate) {
    try {
      return REDUCER_PATH in (candidate.getState() || {})
    } catch (error) {
      return false
    }
  }

  // Same lookup as flows-webhooks.bridge.js: walk down from React's root
  // fiber to react-redux's <Provider store>. Looked up once per page.
  function findStore() {
    if (store) return store

    const root = document.getElementById("root")
    const key =
      root &&
      Object.keys(root).find((name) => name.startsWith("__reactContainer$"))
    if (!key) return null

    const stack = [root[key]]
    let visited = 0

    while (stack.length && visited < MAX_FIBERS) {
      const fiber = stack.pop()
      visited += 1
      if (!fiber) continue

      const props = fiber.memoizedProps
      if (props && props.store && isAppStore(props.store)) {
        store = props.store
        return store
      }

      if (fiber.sibling) stack.push(fiber.sibling)
      if (fiber.child) stack.push(fiber.child)
    }

    return null
  }

  document.addEventListener(EVENT, () => {
    const appStore = findStore()
    if (!appStore) {
      console.debug(
        "[Amplience Helper] flows-filter: app store not found, flow list not refreshed",
      )
      return
    }

    appStore.dispatch({ type: `${REDUCER_PATH}/invalidateTags`, payload: [TAG] })
  })
})()
