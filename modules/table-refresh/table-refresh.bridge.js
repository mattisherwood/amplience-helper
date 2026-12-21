// Table Refresh - page-world bridge (new UI only)
//
// Runs in the page's own JavaScript world ("world": "MAIN" in manifest.json)
// so it can reach the new UI's Redux store and React tree. When
// table-refresh.js asks, it makes the app refetch the Flow runs and Reviews
// lists and says when the refetch has finished. It also tells the content
// script which header ⋮ menus hold the app's own Refresh action, so the
// duplicate can be hidden.
//
// Both lists come from RTK Query endpoints on the app's `graphQLApi` slice
// (verified 2026-12-17): getContentFlowRunsHub provides the
// `ContentFlowRuns` tag and getContentReviewTasks provides
// `ContentReviewTasks`. Invalidating a tag refetches every mounted query that
// provides it (with its current search and filters), exactly as
// api.util.invalidateTags([...]) would. This is the same refetch the app's own
// ⋮ > "Refresh" menu item does.
//
// Both tags are invalidated on every request: only lists that are on screen
// refetch, so the one that isn't costs nothing. That way the events carry no
// data, and a page script firing them can do no more than cause a harmless
// refetch.
//
// If the store can't be found or the slice or tags are renamed, nothing
// refetches; the done event still fires so the button doesn't stay busy, and
// the native ⋮ > "Refresh" still works.
//
// The ⋮ (More actions) menu is built by an ActionsBar component from an
// `actions` prop: [{ id, label, icon, onClick, placement? }] (verified
// 2026-12-17). Flow runs passes only `refresh-flow-runs-list`; Reviews passes
// `refresh-reviews` and `open-bulk-search-modal`. On a scan request this
// script reads that prop from React's fiber and marks each header
// actions-bar with data-amplience-helper-refresh-action:
//   "only"   - Refresh is its only action (the ⋮ can be hidden)
//   "others" - it has Refresh and other actions (hide just the menu item)
//   "none"   - no Refresh action, or the prop couldn't be read (hide nothing)
// DOM attributes cross worlds, so the content script and CSS can act on it.

;(function () {
  "use strict"

  const REQUEST_EVENT = "amplience-helper:refresh-table"
  const SCAN_EVENT = "amplience-helper:table-refresh-scan"
  const DONE_EVENT = "amplience-helper:table-refreshed"
  const REDUCER_PATH = "graphQLApi"
  const TAGS = ["ContentFlowRuns", "ContentReviewTasks"]
  const MAX_FIBERS = 5000 // the store's Provider sits a few fibers from the root

  const ACTIONS_BAR_SELECTOR =
    '[data-pageheader-end] > [data-testid="actions-bar"]'
  const REFRESH_ATTRIBUTE = "data-amplience-helper-refresh-action"
  // Matches refresh-flow-runs-list and refresh-reviews.
  const REFRESH_ACTION_ID = /(^|-)refresh(-|$)/
  // The `actions` prop is one fiber up from the bar's own <div>.
  const MAX_PARENT_FIBERS = 4

  // How long to wait for the refetch to start, and for it to finish.
  const START_TIMEOUT_MS = 1000
  const FINISH_TIMEOUT_MS = 15000
  const POLL_MS = 100

  let store = null
  let watching = false

  function isAppStore(candidate) {
    try {
      return (
        Boolean(candidate) &&
        typeof candidate.dispatch === "function" &&
        typeof candidate.getState === "function" &&
        REDUCER_PATH in (candidate.getState() || {})
      )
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
      if (props && isAppStore(props.store)) {
        store = props.store
        return store
      }

      if (fiber.sibling) stack.push(fiber.sibling)
      if (fiber.child) stack.push(fiber.child)
    }

    return null
  }

  // Whether any query providing one of our tags is still fetching. RTK
  // Query keeps the cache keys of the queries providing each tag under
  // provided.tags[tag][id].
  function isFetching(appStore) {
    try {
      const api = appStore.getState()[REDUCER_PATH]
      const provided = (api.provided && api.provided.tags) || api.provided || {}

      return TAGS.some((tag) =>
        Object.values(provided[tag] || {}).some((cacheKeys) =>
          [].concat(cacheKeys).some((cacheKey) => {
            const query = api.queries[cacheKey]
            return query && query.status === "pending"
          }),
        ),
      )
    } catch (error) {
      return false
    }
  }

  // The `actions` prop of the component that renders this actions-bar.
  function readActions(element) {
    const key = Object.keys(element).find((name) =>
      name.startsWith("__reactFiber$"),
    )
    let fiber = key && element[key]

    for (let i = 0; fiber && i < MAX_PARENT_FIBERS; i += 1) {
      const props = fiber.memoizedProps
      if (props && Array.isArray(props.actions)) return props.actions
      fiber = fiber.return
    }

    return null
  }

  function scanActionsBars() {
    document.querySelectorAll(ACTIONS_BAR_SELECTOR).forEach((bar) => {
      const actions = readActions(bar) || []
      const refreshCount = actions.filter(
        (action) => action && REFRESH_ACTION_ID.test(String(action.id)),
      ).length

      let value = "none"
      if (refreshCount && refreshCount === actions.length) value = "only"
      else if (refreshCount) value = "others"

      bar.setAttribute(REFRESH_ATTRIBUTE, value)
    })
  }

  function done() {
    watching = false
    document.dispatchEvent(new CustomEvent(DONE_EVENT))
  }

  // Polls until the refetch has started and finished, or gives up.
  function watch(appStore) {
    const started = Date.now()
    let sawFetching = false
    watching = true

    const timer = setInterval(() => {
      const fetching = isFetching(appStore)
      const elapsed = Date.now() - started

      if (fetching) sawFetching = true

      if (
        (sawFetching && !fetching) ||
        (!sawFetching && elapsed > START_TIMEOUT_MS) ||
        elapsed > FINISH_TIMEOUT_MS
      ) {
        clearInterval(timer)
        done()
      }
    }, POLL_MS)
  }

  document.addEventListener(SCAN_EVENT, scanActionsBars)

  document.addEventListener(REQUEST_EVENT, () => {
    // A refetch is already under way; its done event will answer this too.
    if (watching) return

    const appStore = findStore()
    if (!appStore) {
      console.debug(
        "[Amplience Helper] table-refresh: app store not found, table not refreshed",
      )
      done()
      return
    }

    appStore.dispatch({ type: `${REDUCER_PATH}/invalidateTags`, payload: TAGS })
    watch(appStore)
  })
})()
