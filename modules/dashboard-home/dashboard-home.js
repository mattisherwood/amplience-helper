// Dashboard Home - new UI only
//
// Shows a dashboard at /<username> (instead of the app redirecting to the
// first repository's content list), and makes the logo at the top of the icon
// bar navigate to it.
//
// The header's tabs are the built-in "Overview" dashboard (first, and the
// default) followed by the hub's own Dashboard-category extensions. Overview
// has sub-tabs inside the page: Summary (dashboard-home.summary.js), Content
// (dashboard-home.content.js), Assets (dashboard-home.assets.js) and
// Automation (dashboard-home.automation.js).
//
// The view is kept in the URL hash, so Back/Forward, reloads and links work:
//   #overview             Overview, Summary sub-tab (last 7 days)
//   #overview?days=30     Overview, Summary sub-tab over the last 30 days (any
//                         whole number of days up to MAX_DAYS works; the
//                         switch offers 7 and 30)
//   #overview/<sub-tab>   Overview, another sub-tab (content, assets, ...)
//   #dashboard/<name>     a hub's dashboard extension, by its registered name
// The hub isn't: the app's hub picker owns that. Clicks add history entries;
// automatic changes (the default view, falling back to Overview when a hub
// lacks the chosen extension) replace the current one. A hash change doesn't
// wake the app's router; Back/Forward does, and the guard still swallows the
// redirect it then tries.
//
// Split across two scripts:
//  - dashboard-home.guard.js (page world) stops the app's redirect.
//  - this file (extension world) owns the toggle, the placeholder, and the
//    logo click. It marks <html data-amplience-dashboard-home="enabled">,
//    which the guard and all of the CSS key off.
//
// Selectors (the app's CSS-module class names are hashed, so only data-testid
// hooks are used; each comment says what happens if it disappears):
//  - [data-testid="icon-bar:logo"]      the logo. Gone: the logo isn't clickable;
//                                       the placeholder is still reachable by URL.
//  - [data-testid="app-header:portal"]  the header's left area (page tabs). Gone:
//                                       the placeholder isn't shown.
//  - [data-testid="app-shell"] main     the page area. Gone: as above.
//  When the placeholder isn't shown the app just behaves as Amplience ships it.

;(function () {
  "use strict"

  const STORAGE_KEY = "dashboardHomeEnabled"
  const ATTRIBUTE = "data-amplience-dashboard-home"
  // /<username>
  const ROOT_PATH = /^\/([^/]+)\/?$/
  const USERNAME_PATH = /^\/([^/]+)(?:\/|$)/
  const LOGO_SELECTOR = '[data-testid="icon-bar:logo"]'
  const ICON_BAR_SELECTOR = '[data-testid="icon-bar"]' // the nav's own link hrefs are used
  const HEADER_SELECTOR = '[data-testid="app-header:portal"]'
  const MAIN_SELECTOR = '[data-testid="app-shell"] main'
  const ACTIVE_ATTRIBUTE = "data-amplience-dashboard-home-active"
  const OVERLAY_ID = "amplience-dashboard-home"
  const POLL_MS = 250
  const LINK_FALLBACK_MS = 150
  // /<username>/content/<hub>/... or /<username>/flows/<hub>: which hub the
  // user was last on. The guard records the same for a redirect it swallowed.
  const HUB_PATH = /^\/[^/]+\/(?:content|flows)\/([^/]+)/
  const HUB_ATTRIBUTE = "data-amplience-dashboard-home-hub"
  const HUB_SEQ_ATTRIBUTE = "data-amplience-dashboard-home-hub-seq"
  // The hub the dashboard is showing, published on <html> while it shows, for
  // other modules: Theming uses it, as the dashboard's URL has no hub in it.
  const CURRENT_HUB_ATTRIBUTE = "data-amplience-current-hub"
  // The built-in dashboard; always the first tab and the default.
  const OVERVIEW_ID = "overview"
  const OVERVIEW_LABEL = "Overview"
  // Its sub-tabs, in order; the first is the default.
  const SUB_TABS = [
    ["summary", "Summary"],
    ["content", "Content"],
    ["assets", "Assets"],
    ["automation", "Automation"],
  ]
  // The Summary's periods offered by its switch, in days; the first is the
  // default. The URL may ask for any other up to MAX_DAYS (beyond that
  // Activity gets too many bars and the asset counts slow down).
  const PERIODS = [7, 30]
  const MAX_DAYS = 30

  let enabled = false
  let pollTimer = null
  let resizeObserver = null
  let headerPane = null
  let mainPane = null
  // Dashboard extensions for the current hub (see dashboard-home.host.js).
  let hubName = null
  let lastHubSeq = null
  // status: idle | nohub | loading (finding the hub) | ready (hub found) | error.
  // dashboards: the hub's dashboard extensions, or null until they're known;
  // dashboardsError says why they couldn't be listed (Overview still works).
  let model = emptyModel("idle", null)
  // The view (see the URL hash above): selectedName is the chosen dashboard
  // extension's name, or null for Overview. Both are kept across hub switches.
  let selectedName = null
  let subTabId = SUB_TABS[0][0]
  let days = PERIODS[0]
  let disconnectFrame = null

  // A single-segment path is the username root only if the icon bar's links live
  // under it, which rules out /login and the like.
  function isDashboardPath() {
    const root = window.location.pathname.match(ROOT_PATH)
    if (!root) return false
    return Array.from(
      document.querySelectorAll(`${ICON_BAR_SELECTOR} a[href]`),
    ).some((link) => link.getAttribute("href").startsWith(`/${root[1]}/`))
  }

  // ---- view <-> URL hash ----------------------------------------------------

  function viewHash() {
    if (selectedName) return `#dashboard/${encodeURIComponent(selectedName)}`
    if (subTabId !== SUB_TABS[0][0]) return `#overview/${subTabId}`
    return days === PERIODS[0] ? "#overview" : `#overview?days=${days}`
  }

  // Take the view from the hash, if it names one; returns whether it did.
  function readHash() {
    const match = window.location.hash.match(/^#(overview|dashboard)(?:\/([^?]+))?(?:\?days=(\d+))?$/)
    if (!match) return false
    if (match[1] === "dashboard" && match[2]) {
      selectedName = decodeURIComponent(match[2])
    } else {
      selectedName = null
      subTabId = SUB_TABS.some(([id]) => id === match[2]) ? match[2] : SUB_TABS[0][0]
      const asked = Number(match[3])
      days = asked >= 1 && asked <= MAX_DAYS ? asked : PERIODS[0]
    }
    return true
  }

  // Put the current view in the hash: a new history entry for the user's own
  // clicks (push), the same entry otherwise. Keeps the router's history.state.
  function writeHash(push) {
    const hash = viewHash()
    if (window.location.hash === hash) return
    const url = window.location.pathname + window.location.search + hash
    if (push) window.history.pushState(window.history.state, "", url)
    else window.history.replaceState(window.history.state, "", url)
  }

  // Back/Forward between two views of the dashboard: follow the hash.
  function followHash() {
    const before = viewHash()
    // No view in the URL (e.g. the logo link): show ours. An unknown sub-tab,
    // or a period out of range, reads as the default; the URL then says so.
    readHash()
    writeHash(false)
    if (viewHash() !== before) render()
  }

  // ---- placeholder ---------------------------------------------------------

  function el(tag, className, text) {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text) node.textContent = text
    return node
  }

  function emptyModel(status, hubName, message = "") {
    return { status, hubName, hub: null, dashboards: null, dashboardsError: "", message }
  }

  function errorDetail(error) {
    return error && error.data && error.data.errors
      ? error.data.errors[0].message
      : (error && error.message) || "Unknown error"
  }

  // Overview shows as soon as there's a hub to look up; the hub's own
  // dashboards join it once they're listed.
  function renderTabs() {
    const tabs = el("div", "amplience-dashboard-home__tabs")
    if (model.status !== "loading" && model.status !== "ready") return tabs
    const entries = [{ id: OVERVIEW_ID, label: OVERVIEW_LABEL }].concat(model.dashboards || [])
    entries.forEach((dashboard) => {
      const tab = el("button", "amplience-dashboard-home__tab", dashboard.label)
      tab.type = "button"
      const name = dashboard.id === OVERVIEW_ID ? null : dashboard.name
      tab.setAttribute("aria-pressed", String(name === selectedName))
      tab.addEventListener("click", () => {
        selectedName = name
        writeHash(true)
        render()
      })
      tabs.appendChild(tab)
    })
    if (model.dashboardsError) {
      const note = el("span", "amplience-dashboard-home__tabs-note", "Hub dashboards unavailable")
      note.title = model.dashboardsError
      tabs.appendChild(note)
    }
    return tabs
  }

  function messageFor() {
    if (model.status === "error") return model.message
    if (model.status === "nohub") {
      return "Open a hub first, then return here to see its dashboards."
    }
    return ""
  }

  // ---- Overview sub-tabs ---------------------------------------------------

  // Sub-tabs styled like the app's own segmented controls (e.g. the Flows
  // page's grid/table toggle).
  function renderSubTabs(onSelect) {
    const bar = el("div", "amplience-dashboard-home__segmented")
    bar.setAttribute("role", "tablist")
    bar.setAttribute("aria-label", "Overview")
    SUB_TABS.forEach(([id, label]) => {
      const tab = el("button", "amplience-dashboard-home__segment", label)
      tab.type = "button"
      tab.dataset.id = id
      tab.setAttribute("role", "tab")
      tab.addEventListener("click", () => onSelect(id))
      bar.appendChild(tab)
    })
    return bar
  }

  function markSubTab(bar) {
    bar.querySelectorAll("[role=tab]").forEach((tab) => {
      tab.setAttribute("aria-selected", String(tab.dataset.id === subTabId))
    })
  }

  // The Summary's period: the same control, as a pair of toggle buttons.
  function renderPeriods(onSelect) {
    const bar = el("div", "amplience-dashboard-home__segmented")
    bar.setAttribute("role", "group")
    bar.setAttribute("aria-label", "Period")
    PERIODS.forEach((count) => {
      const button = el("button", "amplience-dashboard-home__segment", `${count} days`)
      button.type = "button"
      button.dataset.days = String(count)
      button.addEventListener("click", () => onSelect(count))
      bar.appendChild(button)
    })
    return bar
  }

  function markPeriod(bar) {
    bar.hidden = subTabId !== "summary"
    bar.querySelectorAll("button").forEach((button) => {
      button.setAttribute("aria-pressed", String(Number(button.dataset.days) === days))
    })
  }

  // options: passed on from select(), e.g. { tab } for the Automation
  // sub-tab's Needs attention panel.
  function renderSubTab(body, select, options) {
    body.replaceChildren()
    if (subTabId === "summary") {
      globalThis.AmplienceDashboardHomeSummary.render(body, model.hub, { open: select, days })
    } else if (subTabId === "content") {
      globalThis.AmplienceDashboardHomeContent.render(body, model.hub)
    } else if (subTabId === "assets") {
      globalThis.AmplienceDashboardHomeAssets.render(body, model.hub)
    } else {
      globalThis.AmplienceDashboardHomeAutomation.render(body, model.hub, options)
    }
  }

  // The page header (sub-tabs, and the Summary's period) stays put while the
  // selected sub-tab scrolls under it.
  function renderOverview() {
    const page = el("div", "amplience-dashboard-home__scroll")
    const head = el("div", "amplience-dashboard-home__page-head")
    const body = el("div", "amplience-dashboard-home__page-body")
    function select(id, options) {
      if (id === subTabId) return
      subTabId = id
      writeHash(true)
      markSubTab(bar)
      markPeriod(periods)
      page.scrollTop = 0
      renderSubTab(body, select, options)
    }
    function selectPeriod(count) {
      if (count === days) return
      days = count
      writeHash(true)
      markPeriod(periods)
      renderSubTab(body, select)
    }
    const bar = renderSubTabs(select)
    const periods = renderPeriods(selectPeriod)
    markSubTab(bar)
    markPeriod(periods)
    head.append(bar, periods)
    page.append(head, body)
    mainPane.appendChild(page)
    renderSubTab(body, select)
  }

  // Overview, or the selected dashboard's extension filling the whole page
  // area. While the hub is still being looked up, Overview shows in outline
  // (its sub-tabs draw skeletons when there's no hub yet). No hub, or the hub
  // can't be found: a short message.
  function renderMain() {
    if (!mainPane) return
    if (disconnectFrame) disconnectFrame()
    disconnectFrame = null
    mainPane.replaceChildren()
    if (model.status !== "loading" && model.status !== "ready") {
      mainPane.appendChild(el("p", "amplience-dashboard-home__message", messageFor()))
      return
    }
    if (!selectedName) {
      renderOverview()
      return
    }
    // An extension's dashboard (chosen on another hub, or named in the URL);
    // until this hub's list is in, the pane stays empty rather than flashing
    // Overview first.
    const dashboard = (model.dashboards || []).find((item) => item.name === selectedName)
    if (!dashboard) return
    const frame = el("iframe", "amplience-dashboard-home__frame")
    frame.title = dashboard.label
    frame.setAttribute("sandbox", host().sandboxFor(dashboard))
    mainPane.appendChild(frame)
    disconnectFrame = host().connect(frame, dashboard, model.hub)
  }

  function renderHeader() {
    if (headerPane) headerPane.replaceChildren(renderTabs())
  }

  function render() {
    renderHeader()
    renderMain()
  }

  function host() {
    return globalThis.AmplienceDashboardHomeHost
  }

  // Find the hub, then list its dashboard extensions (the host caches both).
  // Overview shows in outline while the hub is found, then fills in; the
  // extensions' tabs are added when they arrive. If they can't be listed,
  // Overview still works and the header says so quietly.
  function load() {
    if (model.hubName === hubName && model.status !== "idle") return
    const requested = hubName
    if (!requested) {
      document.documentElement.removeAttribute(CURRENT_HUB_ATTRIBUTE)
      model = emptyModel("nohub", null)
      render()
      return
    }
    document.documentElement.setAttribute(CURRENT_HUB_ATTRIBUTE, requested)
    model = emptyModel("loading", requested)
    render()
    const current = () => model.hubName === requested

    host().findHub(requested).then(
      (hub) => {
        if (!current()) return
        model.status = "ready"
        model.hub = hub
        if (!selectedName) renderMain() // fill the outline in
        host().listDashboards(hub).then(
          (dashboards) => {
            if (current()) showDashboards(dashboards, "")
          },
          (error) => {
            if (current()) showDashboards([], `Couldn't load this hub's dashboards: ${errorDetail(error)}`)
          },
        )
      },
      (error) => {
        if (!current()) return
        model = emptyModel("error", requested, `Couldn't load this hub: ${errorDetail(error)}`)
        render()
      },
    )
  }

  // Add the extensions' tabs. The page only needs drawing again if one of
  // them was waiting to show; if this hub has none by that name, fall back to
  // Overview (replacing the URL's view, so Back doesn't return to it).
  function showDashboards(dashboards, error) {
    model.dashboards = dashboards
    model.dashboardsError = error
    renderHeader()
    if (!selectedName) return
    if (!dashboards.some((item) => item.name === selectedName)) {
      selectedName = null
      writeHash(false)
    }
    renderMain()
  }

  // The hub is the one in the URL when there is one. On the dashboard there
  // isn't, so use what the guard recorded from a navigation it swallowed (the
  // redirect on load, or a hub chosen in the picker); a new sequence number
  // means it recorded something new.
  function rememberHub() {
    const fromUrl = window.location.pathname.match(HUB_PATH)
    if (fromUrl) {
      hubName = decodeURIComponent(fromUrl[1])
    }
    const seq = document.documentElement.getAttribute(HUB_SEQ_ATTRIBUTE)
    if (seq !== lastHubSeq) {
      lastHubSeq = seq
      hubName = document.documentElement.getAttribute(HUB_ATTRIBUTE) || hubName
    }
  }

  // Keep each pane exactly over the app element it hides, so the icon bar and
  // the header's right-hand controls (hub picker etc.) stay usable.
  function place(pane, target) {
    const rect = target.getBoundingClientRect()
    pane.style.top = `${rect.top}px`
    pane.style.left = `${rect.left}px`
    pane.style.width = `${rect.width}px`
    pane.style.height = `${rect.height}px`
  }

  function layout() {
    const header = document.querySelector(HEADER_SELECTOR)
    const main = document.querySelector(MAIN_SELECTOR)
    if (!header || !main || !headerPane || !mainPane) return
    place(headerPane, header)
    place(mainPane, main)
  }

  function showPlaceholder() {
    if (document.getElementById(OVERLAY_ID)) return
    const header = document.querySelector(HEADER_SELECTOR)
    const main = document.querySelector(MAIN_SELECTOR)
    if (!header || !main) return // not rendered yet; the poll tries again

    const overlay = el("div")
    overlay.id = OVERLAY_ID
    headerPane = el("div", "amplience-dashboard-home__header")
    mainPane = el("div", "amplience-dashboard-home__main")
    overlay.append(headerPane, mainPane)
    document.body.appendChild(overlay)
    document.documentElement.setAttribute(ACTIVE_ATTRIBUTE, "")

    resizeObserver = new ResizeObserver(layout)
    resizeObserver.observe(header)
    resizeObserver.observe(main)
    window.addEventListener("resize", layout)
    layout()
    // The URL's view if it names one (Back, a reload, a link), else the last
    // one shown (e.g. arriving by the logo), written into the URL.
    readHash()
    writeHash(false)
    load()
  }

  function hidePlaceholder() {
    const overlay = document.getElementById(OVERLAY_ID)
    if (!overlay) return
    if (resizeObserver) resizeObserver.disconnect()
    resizeObserver = null
    window.removeEventListener("resize", layout)
    if (disconnectFrame) disconnectFrame()
    disconnectFrame = null
    overlay.remove()
    document.documentElement.removeAttribute(ACTIVE_ATTRIBUTE)
    document.documentElement.removeAttribute(CURRENT_HUB_ATTRIBUTE)
    // Look the hub up afresh next time (retries after an error).
    model = emptyModel("idle", null)
    headerPane = null
    mainPane = null
  }

  function sync() {
    if (!enabled) return
    rememberHub()
    if (isDashboardPath()) {
      const shown = Boolean(headerPane)
      showPlaceholder()
      if (shown) followHash()
      if (headerPane && hubName !== model.hubName) load()
    } else {
      hidePlaceholder()
    }
  }

  // ---- logo ----------------------------------------------------------------

  // Push a URL and fire popstate, the way the browser's own back/forward does,
  // so the app's router (which listens for popstate) follows.
  function routeTo(path) {
    window.history.pushState(window.history.state, "", path)
    window.dispatchEvent(
      new PopStateEvent("popstate", { state: window.history.state }),
    )
  }

  // Route to the dashboard ourselves when the logo is clicked.
  // (The router then tries to redirect; the guard swallows that.)
  //
  // The reverse case: the router still thinks it's on the content list under
  // the placeholder, so clicking the icon-bar link for that same page makes
  // it do nothing. If the URL hasn't left the dashboard shortly after a click
  // on an icon-bar link, route there ourselves.
  function onDocumentClick(event) {
    if (!enabled || !event.target.closest) return

    if (event.target.closest(LOGO_SELECTOR)) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const username = window.location.pathname.match(USERNAME_PATH)
      if (username && !isDashboardPath()) {
        routeTo(`/${username[1]}`)
      }
      return
    }

    const link = event.target.closest(`${ICON_BAR_SELECTOR} a[href]`)
    if (link && isDashboardPath()) {
      setTimeout(() => {
        if (enabled && isDashboardPath()) {
          routeTo(link.getAttribute("href"))
        }
      }, LINK_FALLBACK_MS)
    }
  }

  // ---- lifecycle -----------------------------------------------------------

  function start() {
    if (enabled) return
    enabled = true
    document.documentElement.setAttribute(ATTRIBUTE, "enabled")
    document.addEventListener("click", onDocumentClick, true)
    window.addEventListener("popstate", sync)
    // The app changes the URL from its own world, which we can't hook from
    // here, so check the path on a light timer (this also covers late rendering).
    pollTimer = setInterval(sync, POLL_MS)
    sync()
  }

  function stop() {
    if (!enabled) return
    enabled = false
    document.documentElement.removeAttribute(ATTRIBUTE)
    document.removeEventListener("click", onDocumentClick, true)
    window.removeEventListener("popstate", sync)
    clearInterval(pollTimer)
    pollTimer = null
    hidePlaceholder()
  }

  function apply(value) {
    if (value) start()
    else stop()
  }

  chrome.storage.sync.get({ [STORAGE_KEY]: true }, (settings) => {
    apply(settings[STORAGE_KEY])
  })

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes[STORAGE_KEY]) {
      apply(Boolean(changes[STORAGE_KEY].newValue))
    }
  })
})()
