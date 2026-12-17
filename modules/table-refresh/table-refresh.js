;(function () {
  "use strict"

  // Table Refresh (new UI only)
  //
  // Adds a refresh icon button next to the search box on the new UI's Flow
  // runs and Reviews screens, so the list can be refreshed without reloading
  // the whole page. The app already has this refresh, tucked away in the
  // ⋮ (More actions) menu; this puts it one click away.
  //
  // The isolated content script can't reach the app's Redux store, so the
  // button asks table-refresh.bridge.js (page world) to do the refetch with a
  // DOM event, and the bridge answers with another when the list has
  // reloaded. While it's reloading the icon spins, the button is marked
  // aria-busy, and the table is dimmed and marked aria-busy (rows stay
  // clickable); a polite live region then announces that the list was
  // refreshed.
  //
  // Once the button is in, the app's own Refresh is a duplicate, so:
  // - the Refresh item is hidden from that header's ⋮ menu, and
  // - if Refresh was the menu's only item, the ⋮ button is hidden too (by
  //   CSS, keyed on the bridge's data-amplience-helper-refresh-action="only"
  //   and on our button being in the same header).
  // Both come back as soon as our button goes (module off, or it couldn't be
  // added).
  //
  // Optional auto-refresh (options page): every N seconds the list on screen
  // is refreshed in the background. The icon spins, but the table isn't
  // dimmed and nothing is announced. It's skipped while the tab is hidden
  // (and runs as soon as you come back if one was due) and while a refresh
  // is already running. Any refresh, manual or auto, restarts the countdown.
  // Ticked rows survive a refresh (checked 2026-12-17), so selections don't
  // pause it.

  const SETTING_KEY = "tableRefreshEnabled"
  // Seconds between auto-refreshes; 0 = off.
  const INTERVAL_KEY = "tableRefreshAutoInterval"
  const DEFAULT_SETTINGS = { [SETTING_KEY]: true, [INTERVAL_KEY]: 0 }
  // The options page offers these; anything else counts as off.
  const INTERVALS = [30, 60, 90, 120, 300]

  const HTML_ATTRIBUTE = "data-amplience-table-refresh"
  const BUTTON_CLASS = "amplience-helper-table-refresh"
  const WRAP_CLASS = `${BUTTON_CLASS}-wrap`
  const LIVE_REGION_ID = "amplience-helper-table-refresh-status"

  const REQUEST_EVENT = "amplience-helper:refresh-table"
  const DONE_EVENT = "amplience-helper:table-refreshed"
  const SCAN_EVENT = "amplience-helper:table-refresh-scan"

  // Set on each header actions-bar by the bridge: "only", "others" or "none".
  const REFRESH_ATTRIBUTE = "data-amplience-helper-refresh-action"
  // Marks native menu items we've hidden, so they can be restored.
  const HIDDEN_ITEM_ATTRIBUTE = "data-amplience-helper-hidden"
  // Set on the table while it reloads (CSS dims it).
  const REFRESHING_ATTRIBUTE = "data-amplience-table-refreshing"
  // The list's table: in the page body, the sibling of the header root that
  // holds our button (both screens, verified 2026-12-17). If it isn't found,
  // the table just isn't dimmed.
  const TABLE_SELECTOR = '[data-testid="table"]'
  // The ⋮ (More actions) button in a header actions-bar.
  const MENU_TRIGGER_SELECTOR =
    '[data-pageheader-end] > [data-testid="actions-bar"] [data-testid="more-actions-menu"]'
  // How long after the ⋮ click its menu may take to appear.
  const MENU_OPEN_WINDOW_MS = 2000
  // If the bridge never answers (e.g. it failed to load), stop spinning.
  const DONE_TIMEOUT_MS = 16000

  // Each screen is found by its search box's data-testid, which sits directly
  // in the page header's end slot (data-pageheader-end) beside the
  // actions-bar holding the ⋮ menu (verified 2026-12-17). The button goes
  // straight after the search box. If either testid changes, no button is
  // added on that screen and the native ⋮ > "Refresh" is unaffected.
  const TABLES = [
    { searchTestId: "flow-runs-library:search", name: "flow runs" },
    { searchTestId: "reviews:search", name: "reviews" },
  ]

  // Tabler's "refresh" icon, the same icon the app uses for its own Refresh.
  const ICON_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    '<path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4" />' +
    '<path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" />' +
    "</svg>"

  let enabled = false
  let observer = null
  let checkQueued = false
  let busyButton = null
  let busyTimer = null
  let busyTable = null
  // Whether the refresh under way is an auto-refresh.
  let busyIsAuto = false
  let autoInterval = 0
  let autoTimer = null
  // An auto-refresh came due while the tab was hidden.
  let autoDue = false
  // When one of our headers' ⋮ buttons was last clicked (0 = not pending).
  let menuOpenedAt = 0

  function findSearchBox(table) {
    return document.querySelector(
      `[data-pageheader-end] > [data-testid="${table.searchTestId}"]`,
    )
  }

  // The button sits in a block <span>, as the app's ⋮ button does, so the
  // two line up exactly (the span's line box sets the vertical offset).
  function createButton(table) {
    const wrap = document.createElement("span")
    const button = document.createElement("button")
    const label = `Refresh ${table.name}`

    button.type = "button"
    button.className = BUTTON_CLASS
    button.title = getTitle()
    button.setAttribute("aria-label", label)
    button.dataset.tableName = table.name
    button.innerHTML = ICON_SVG
    button.addEventListener("click", onClick)

    wrap.className = WRAP_CLASS
    wrap.appendChild(button)
    return wrap
  }

  function formatInterval(seconds) {
    return seconds < 120 ? `${seconds} seconds` : `${seconds / 60} minutes`
  }

  function getTitle() {
    return autoInterval
      ? `Refresh (auto-refreshes every ${formatInterval(autoInterval)})`
      : "Refresh"
  }

  function getLiveRegion() {
    let region = document.getElementById(LIVE_REGION_ID)

    if (!region) {
      region = document.createElement("div")
      region.id = LIVE_REGION_ID
      region.className = `${BUTTON_CLASS}-status`
      region.setAttribute("role", "status")
      region.setAttribute("aria-live", "polite")
      document.body.appendChild(region)
    }

    return region
  }

  function announce(message) {
    const region = getLiveRegion()
    // Clear first so the same message is announced again on a repeat click.
    region.textContent = ""
    setTimeout(() => {
      region.textContent = message
    }, 50)
  }

  function findTable(button) {
    const headerRoot = button.closest("[data-pageheader-root]")
    const page = headerRoot && headerRoot.parentElement
    return page ? page.querySelector(TABLE_SELECTOR) : null
  }

  function setBusy(element, busy) {
    if (busy) {
      element.setAttribute("aria-busy", "true")
    } else {
      element.removeAttribute("aria-busy")
    }
  }

  function setTableRefreshing(refreshing) {
    if (!busyTable) return

    setBusy(busyTable, refreshing)
    busyTable.toggleAttribute(REFRESHING_ATTRIBUTE, refreshing)
  }

  // A manual refresh dims the table and announces when it's done; an
  // auto-refresh only spins the icon.
  function refresh(button, isAuto) {
    // One refresh at a time.
    if (busyButton) return

    busyButton = button
    busyIsAuto = isAuto
    setBusy(button, true)

    if (!isAuto) {
      busyTable = findTable(button)
      setTableRefreshing(true)
      getLiveRegion() // exists before it's updated, so it's announced
    }

    busyTimer = setTimeout(onDone, DONE_TIMEOUT_MS)
    document.dispatchEvent(new CustomEvent(REQUEST_EVENT))
  }

  function onClick(event) {
    refresh(event.currentTarget, false)
  }

  function onDone() {
    if (!busyButton) return

    clearTimeout(busyTimer)
    setBusy(busyButton, false)
    setTableRefreshing(false)
    busyTable = null

    // The list may have re-rendered or the route changed meanwhile.
    if (!busyIsAuto && busyButton.isConnected) {
      const name = busyButton.dataset.tableName
      announce(`${name.charAt(0).toUpperCase()}${name.slice(1)} refreshed`)
    }

    busyButton = null
    scheduleAuto()
  }

  // Starts the countdown to the next auto-refresh (if it's on).
  function scheduleAuto() {
    clearTimeout(autoTimer)
    autoTimer = null
    autoDue = false

    if (enabled && autoInterval) {
      autoTimer = setTimeout(autoRefresh, autoInterval * 1000)
    }
  }

  function autoRefresh() {
    autoTimer = null

    // A refresh is already running; its end restarts the countdown.
    if (busyButton) return

    if (document.hidden) {
      autoDue = true
      return
    }

    const button = document.querySelector(`.${BUTTON_CLASS}`)
    if (button) {
      refresh(button, true)
    } else {
      scheduleAuto() // not on Flow runs or Reviews right now
    }
  }

  function onVisibilityChange() {
    if (!document.hidden && autoDue) autoRefresh()
  }

  function setAutoInterval(seconds) {
    autoInterval = INTERVALS.includes(Number(seconds)) ? Number(seconds) : 0

    document.querySelectorAll(`.${BUTTON_CLASS}`).forEach((button) => {
      button.title = getTitle()
    })

    if (!busyButton) scheduleAuto()
  }

  function ensureButtons() {
    checkQueued = false
    if (!enabled) return

    let needsScan = false

    TABLES.forEach((table) => {
      const search = findSearchBox(table)
      if (!search) return

      const header = search.parentElement
      const actionsBar = header.querySelector(
        ':scope > [data-testid="actions-bar"]',
      )
      if (actionsBar && !actionsBar.hasAttribute(REFRESH_ATTRIBUTE)) {
        needsScan = true
      }

      const next = search.nextElementSibling
      if (next && next.classList.contains(WRAP_CLASS)) return

      // React may have re-rendered the header; drop any stray copy first.
      header
        .querySelectorAll(`.${WRAP_CLASS}`)
        .forEach((wrap) => wrap.remove())

      search.after(createButton(table))
    })

    // Ask the bridge which ⋮ menus hold the app's own Refresh.
    if (needsScan) document.dispatchEvent(new CustomEvent(SCAN_EVENT))

    hideNativeRefreshItems()
  }

  // Notes a click (or Enter/Space) on the ⋮ button of a header that has our
  // button and whose menu the bridge says holds Refresh. Mantine portals the
  // menu to <body>, and the app's trigger doesn't carry the id the menu's
  // aria-labelledby points at (checked 2026-12-17), so the menu that opens
  // next is taken to be this one.
  function onDocumentClick(event) {
    const trigger =
      event.target instanceof Element &&
      event.target.closest(MENU_TRIGGER_SELECTOR)
    if (!trigger) return

    const actionsBar = trigger.closest('[data-testid="actions-bar"]')
    const header = actionsBar.parentElement

    if (
      header.querySelector(`:scope > .${WRAP_CLASS}`) &&
      /^(only|others)$/.test(actionsBar.getAttribute(REFRESH_ATTRIBUTE))
    ) {
      menuOpenedAt = Date.now()
    }
  }

  // Hides the app's own Refresh item, found by its Tabler refresh icon, in
  // the menu opened from that ⋮. Removing the item would upset React, so
  // it's hidden and dropped from Mantine's arrow-key navigation (which walks
  // [data-menu-item]) instead.
  function hideNativeRefreshItems() {
    if (!menuOpenedAt) return

    if (Date.now() - menuOpenedAt > MENU_OPEN_WINDOW_MS) {
      menuOpenedAt = 0
      return
    }

    // The newest menu (portals are appended to <body>); an older one may
    // still be fading out.
    const menus = document.querySelectorAll("[data-menu-dropdown]")
    const menu = menus[menus.length - 1]
    const items = menu
      ? [...menu.querySelectorAll("[data-menu-item]")].filter((item) =>
          item.querySelector("svg.tabler-icon-refresh"),
        )
      : []
    if (!items.length) return

    menuOpenedAt = 0
    items.forEach((item) => {
      item.hidden = true
      item.removeAttribute("data-menu-item")
      item.setAttribute(HIDDEN_ITEM_ATTRIBUTE, "")
    })
  }

  function restoreNativeRefreshItems() {
    document.querySelectorAll(`[${HIDDEN_ITEM_ATTRIBUTE}]`).forEach((item) => {
      item.hidden = false
      item.setAttribute("data-menu-item", "true")
      item.removeAttribute(HIDDEN_ITEM_ATTRIBUTE)
    })
  }

  function queueCheck() {
    if (checkQueued) return
    checkQueued = true
    requestAnimationFrame(ensureButtons)
  }

  function start() {
    if (enabled) return
    enabled = true

    document.documentElement.setAttribute(HTML_ATTRIBUTE, "enabled")
    document.addEventListener(DONE_EVENT, onDone)
    document.addEventListener("click", onDocumentClick, true)
    document.addEventListener("visibilitychange", onVisibilityChange)
    scheduleAuto()

    // The app is a SPA: screens render late and change without a reload, so
    // watch the DOM rather than the URL.
    observer = new MutationObserver(queueCheck)
    observer.observe(document.body, { childList: true, subtree: true })
    queueCheck()
  }

  function stop() {
    if (!enabled) return
    enabled = false

    if (observer) {
      observer.disconnect()
      observer = null
    }

    document.removeEventListener(DONE_EVENT, onDone)
    document.removeEventListener("click", onDocumentClick, true)
    document.removeEventListener("visibilitychange", onVisibilityChange)
    menuOpenedAt = 0
    clearTimeout(autoTimer)
    autoTimer = null
    autoDue = false
    clearTimeout(busyTimer)
    setTableRefreshing(false)
    busyTable = null
    busyButton = null

    document
      .querySelectorAll(`.${WRAP_CLASS}, #${LIVE_REGION_ID}`)
      .forEach((element) => element.remove())
    restoreNativeRefreshItems()
    document.documentElement.removeAttribute(HTML_ATTRIBUTE)
  }

  function apply(isEnabled) {
    if (isEnabled) {
      start()
    } else {
      stop()
    }
  }

  chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
    setAutoInterval(settings[INTERVAL_KEY])
    apply(Boolean(settings[SETTING_KEY]))
  })

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return

    if (changes[INTERVAL_KEY]) {
      setAutoInterval(changes[INTERVAL_KEY].newValue)
    }

    if (changes[SETTING_KEY]) {
      apply(Boolean(changes[SETTING_KEY].newValue))
    }
  })
})()
