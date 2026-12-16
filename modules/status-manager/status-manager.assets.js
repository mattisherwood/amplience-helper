// Status Manager - asset workflow status (new UI only)
//
// The new UI's DAM only shows an asset's workflow status on grid cards. This
// adds the same status pill, with a picker, to:
//
//  - the table view (a "Status" column after "Type")
//  - the gallery view (over the bottom-left corner of each card)
//  - the asset preview and the library's Asset info panel (next to the
//    publish status badge)
//
// Asset statuses aren't hub settings: the app has a fixed list of five,
// mirrored below. Statuses come from the app's own asset cache, read by
// status-manager.bridge.js (page world), which also finds which asset each
// gallery card and Asset info panel shows (their DOM doesn't say). Changes
// are the call the app's own grid pill makes: PUT /assets on the DAM API
// with { mode: "overwrite", assets: [{ id, workflow: { status } }] }. The
// bridge then refreshes the app's cache for that asset, as the app does.
//
// Active only when both statusManagerEnabled and assetStatusEnabled are on.
// If the markup it hooks into changes, nothing is added and the DAM looks
// as Amplience ships it.

;(function () {
  "use strict"

  const DEFAULT_SETTINGS = {
    statusManagerEnabled: true,
    assetStatusEnabled: false,
  }

  // The app's own list (verified 2026-12-16). Colours are Mantine's
  // `--mantine-color-<colour>-light` / `-light-color`, as the app uses.
  const STATUSES = [
    { value: "dam:draft", label: "Draft", color: "gray" },
    { value: "dam:review", label: "In Review", color: "orange" },
    { value: "dam:approved", label: "Approved", color: "green" },
    { value: "dam:rejected", label: "Rejected", color: "red" },
    { value: "dam:archived", label: "Archived", color: "onyx" },
  ]

  const IS_QA = /amplience-qa\.net$/.test(window.location.hostname)
  const DAM_API = IS_QA
    ? "https://dam-api.amplience-qa.net/v1.5.0"
    : "https://dam-api.amplience.net/v1.5.0"

  // Asset screens live under /<org>/media/<media hub tag>.
  const MEDIA_PATH_PATTERN = /^\/[^/]+\/media\/[^/]+/
  const UUID_PATTERN = /^[0-9a-f-]{36}$/i

  // Bridge protocol (status-manager.bridge.js). The request is handled
  // synchronously, and the answer ({ mediaHubId, statuses: { id: status } })
  // is left on <html> as JSON. Gallery cards and Asset info panels get their
  // asset's id in ASSET_ID_ATTRIBUTE.
  const REQUEST_EVENT = "amplience-helper:asset-statuses-request"
  const ANSWER_ATTRIBUTE = "data-amplience-asset-statuses"
  const CHANGED_EVENT = "amplience-helper:asset-changed"
  const ASSET_ID_ATTRIBUTE = "data-amplience-asset-id"

  // Where the pill goes. If any of these stop matching, that place just gets
  // no pill.
  const TYPE_HEADER_SELECTOR = 'th[data-testid="column-header:type"]'
  const ROW_SELECTOR = 'tbody tr[data-testid^="row:"]'
  const GALLERY_CARD_SELECTOR = `[data-testid="resource-card-shell"][${ASSET_ID_ATTRIBUTE}]`
  const INFO_PANEL_SELECTOR = `[data-testid="asset-info-panel"][${ASSET_ID_ATTRIBUTE}]`
  const PUBLISH_BADGE_SELECTOR =
    '[data-testid="asset-info:summary"] [data-testid="asset-publish-status:badge"]'

  const PILL_CLASS = "amplience-asset-status"
  const HEADER_CLASS = "amplience-asset-status-th"
  const CELL_CLASS = "amplience-asset-status-td"
  // Shows a change straight away, until the app's cache has caught up.
  const PENDING_MS = 10000
  // Tabler's "tag" icon, which the app's grid uses for "no status".
  const TAG_ICON_PATHS = [
    "M6.5 7.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
    "M3 6v5.172a2 2 0 0 0 .586 1.414l7.71 7.71a2.41 2.41 0 0 0 3.408 0l5.592 -5.592a2.41 2.41 0 0 0 0 -3.408l-7.71 -7.71a2 2 0 0 0 -1.414 -.586h-5.172a3 3 0 0 0 -3 3",
  ]
  const SVG_NS = "http://www.w3.org/2000/svg"

  let observer = null
  let scanQueued = false
  let mediaHubId = null
  let menu = null // { element, pill }
  const pending = new Map() // asset id -> { status, until }
  const failed = new Map() // asset id -> error message

  /* ------------------------------------------------------------ app state */

  function askBridge() {
    document.dispatchEvent(new CustomEvent(REQUEST_EVENT))

    try {
      const answer = JSON.parse(
        document.documentElement.getAttribute(ANSWER_ATTRIBUTE),
      )
      return answer && answer.statuses ? answer : null
    } catch (error) {
      return null
    }
  }

  // The asset's status: "dam:..." , null (none), or undefined (not known).
  function statusOf(statuses, id) {
    const change = pending.get(id)

    if (change) {
      if (Date.now() < change.until && statuses[id] !== change.status) {
        return change.status
      }

      pending.delete(id)
    }

    return statuses[id]
  }

  /* ------------------------------------------------------------- the pill */

  function createPill(assetId) {
    const pill = document.createElement("button")

    pill.type = "button"
    pill.className = "amplience-status-picker__pill " + PILL_CLASS
    pill.dataset.assetId = assetId
    pill.setAttribute("aria-haspopup", "menu")
    pill.setAttribute("aria-expanded", "false")

    // Keep clicks and drags off the row or card underneath (which would
    // select it, open it, or start dragging it).
    ;["pointerdown", "mousedown", "dblclick"].forEach((type) =>
      pill.addEventListener(type, (event) => event.stopPropagation()),
    )
    pill.addEventListener("click", (event) => {
      event.stopPropagation()
      event.preventDefault()

      if (menu && menu.pill === pill) {
        closeMenu()
      } else {
        openMenu(pill)
      }
    })
    pill.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.stopPropagation()
      }
    })

    return pill
  }

  function tagIcon() {
    const svg = document.createElementNS(SVG_NS, "svg")

    svg.setAttribute("viewBox", "0 0 24 24")
    svg.setAttribute("fill", "none")
    svg.setAttribute("stroke", "currentColor")
    svg.setAttribute("stroke-width", "2")
    svg.setAttribute("stroke-linecap", "round")
    svg.setAttribute("stroke-linejoin", "round")
    svg.setAttribute("aria-hidden", "true")
    TAG_ICON_PATHS.forEach((d) => {
      const path = document.createElementNS(SVG_NS, "path")
      path.setAttribute("d", d)
      svg.append(path)
    })

    return svg
  }

  // Only touches the DOM when something changed, so the observer settles.
  // No status shows just a tag icon, as the app's grid does.
  function renderPill(pill, assetId, status) {
    const known = STATUSES.find((option) => option.value === status)
    const label = known ? known.label : status
    const title = failed.get(assetId) || (status ? "" : "Set workflow status")
    const key = [assetId, status || "", title].join("|")

    if (pill.dataset.key === key) {
      return
    }

    pill.dataset.key = key
    pill.dataset.assetId = assetId
    pill.dataset.status = status || ""
    pill.replaceChildren(status ? label : tagIcon())
    pill.title = title
    pill.setAttribute(
      "aria-label",
      status ? `Change workflow status (${label})` : "Set workflow status",
    )
    pill.classList.toggle("amplience-status-picker__pill--none", !status)
    // As a variable, so the gallery's CSS can lay it over a solid colour.
    pill.style.setProperty(
      "--amplience-asset-status-color",
      status ? `var(--mantine-color-${known ? known.color : "black"}-light)` : "",
    )
    pill.style.color = status
      ? `var(--mantine-color-${known ? known.color : "black"}-light-color)`
      : ""
  }

  /* ------------------------------------------------------------ the views */

  // Table view: a "Status" header after "Type", and a cell in each row.
  function syncTables(statuses) {
    document.querySelectorAll(TYPE_HEADER_SELECTOR).forEach((typeHeader) => {
      const table = typeHeader.closest("table")
      let header = typeHeader.nextElementSibling

      if (!header || !header.classList.contains(HEADER_CLASS)) {
        header = document.createElement("th")
        // The app's plain header classes (not its sortable-header ones).
        header.className =
          typeHeader.className
            .split(" ")
            .filter((name) => name.startsWith("mantine-") || name.startsWith("m_"))
            .join(" ") +
          " " +
          HEADER_CLASS
        header.style.width = "160px"
        header.textContent = "Status"
        typeHeader.after(header)
      }

      const typeIndex = typeHeader.cellIndex

      table.querySelectorAll(ROW_SELECTOR).forEach((row) => {
        const assetId = row.dataset.testid.slice(4)
        const typeCell = row.cells[typeIndex]

        if (!typeCell || !UUID_PATTERN.test(assetId)) {
          return
        }

        let cell = typeCell.nextElementSibling

        if (!cell || !cell.classList.contains(CELL_CLASS)) {
          cell = document.createElement("td")
          cell.className = typeCell.className + " " + CELL_CLASS
          typeCell.after(cell)
        }

        placePill(cell, null, assetId, statusOf(statuses, assetId))
      })
    })
  }

  // Gallery view: over the card's bottom-left corner (placed by CSS).
  function syncGallery(statuses) {
    // A card the bridge no longer tags (e.g. it now shows another view).
    document
      .querySelectorAll(
        `[data-testid="resource-card-shell"]:not([${ASSET_ID_ATTRIBUTE}]) > .${PILL_CLASS}`,
      )
      .forEach((pill) => pill.remove())

    document.querySelectorAll(GALLERY_CARD_SELECTOR).forEach((card) => {
      const assetId = card.getAttribute(ASSET_ID_ATTRIBUTE)
      placePill(card, null, assetId, statusOf(statuses, assetId))
    })
  }

  // Preview and the Asset info panel: after the publish status badge.
  function syncInfoPanels(statuses) {
    document.querySelectorAll(INFO_PANEL_SELECTOR).forEach((panel) => {
      const assetId = panel.getAttribute(ASSET_ID_ATTRIBUTE)
      const badge = panel.querySelector(PUBLISH_BADGE_SELECTOR)

      if (badge) {
        placePill(badge.parentElement, badge, assetId, statusOf(statuses, assetId))
      }
    })
  }

  // Adds (or updates) the pill in `parent`, after `after` or at the end.
  // Assets the cache doesn't know about yet get no pill.
  function placePill(parent, after, assetId, status) {
    let pill = parent.querySelector(`:scope > .${PILL_CLASS}`)

    if (status === undefined || !UUID_PATTERN.test(assetId || "")) {
      pill && pill.remove()
      return
    }

    if (!pill) {
      pill = createPill(assetId)
    }

    if (after ? after.nextElementSibling !== pill : pill.parentElement !== parent) {
      after ? after.after(pill) : parent.append(pill)
    }

    renderPill(pill, assetId, status)
  }

  /* ------------------------------------------------------------- the menu */

  function openMenu(pill) {
    closeMenu()

    const current = pill.dataset.status || null
    const rect = pill.getBoundingClientRect()
    const element = document.createElement("div")

    element.className = "amplience-status-picker__menu"
    element.setAttribute("role", "menu")
    element.setAttribute("aria-label", "Workflow status")
    element.style.top = rect.bottom + 4 + "px"
    element.style.left = rect.left + "px"

    // No "No status": the app's own picker can't clear a status either.
    STATUSES.forEach((option) => {
      const row = document.createElement("button")
      const swatch = document.createElement("span")
      const label = document.createElement("span")

      row.type = "button"
      row.className = "amplience-status-picker__option"
      row.setAttribute("role", "menuitemradio")
      row.setAttribute("aria-checked", String(option.value === current))
      swatch.className = "amplience-status-picker__swatch"
      swatch.style.backgroundColor = `var(--mantine-color-${option.color}-light)`
      label.textContent = option.label
      row.append(swatch, label)
      row.addEventListener("click", () => {
        closeMenu()
        setStatus(pill.dataset.assetId, option.value, current)
      })
      element.append(row)
    })

    document.body.append(element)

    // Keep it inside the window: flip above the pill if there's no room
    // below, and shift left near the right edge.
    if (rect.bottom + 4 + element.offsetHeight > window.innerHeight - 8) {
      element.style.top = Math.max(8, rect.top - 4 - element.offsetHeight) + "px"
    }

    element.style.left =
      Math.max(8, Math.min(rect.left, window.innerWidth - element.offsetWidth - 8)) + "px"

    menu = { element, pill }
    pill.setAttribute("aria-expanded", "true")
    ;(element.querySelector('[aria-checked="true"]') || element.firstChild).focus()

    element.addEventListener("keydown", onMenuKeydown)
    document.addEventListener("pointerdown", onOutsidePointer, true)
    window.addEventListener("resize", closeMenu)
  }

  function closeMenu() {
    if (!menu) {
      return
    }

    menu.element.remove()
    menu.pill.setAttribute("aria-expanded", "false")
    menu = null
    document.removeEventListener("pointerdown", onOutsidePointer, true)
    window.removeEventListener("resize", closeMenu)
  }

  function onOutsidePointer(event) {
    if (!menu.element.contains(event.target) && !menu.pill.contains(event.target)) {
      closeMenu()
    }
  }

  function onMenuKeydown(event) {
    const rows = [...menu.element.children]
    const index = rows.indexOf(document.activeElement)
    const moves = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: rows.length - 1,
    }

    // Keep the app's (and the Hotkeys module's) shortcuts out of the menu.
    event.stopPropagation()

    if (event.key in moves) {
      event.preventDefault()
      rows[(moves[event.key] + rows.length) % rows.length].focus()
    } else if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault()
      const pill = menu.pill
      closeMenu()
      pill.focus()
    }
  }

  /* ---------------------------------------------------------- the change */

  async function setStatus(assetId, status, current) {
    if (status === current) {
      return
    }

    failed.delete(assetId)
    pending.set(assetId, { status, until: Date.now() + PENDING_MS })
    queueScan()

    try {
      const token = globalThis.AmplienceStatusManagerApi.getAccessToken()

      if (!token || !mediaHubId) {
        throw new Error(token ? "Media hub not found" : "Not signed in")
      }

      // The DAM API takes the media hub on the token ("Bearer <token>?
      // mediahub=<id>"), as the app and Dashboard Home do.
      const response = await fetch(DAM_API + "/assets", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}?mediahub=${encodeURIComponent(mediaHubId)}`,
          "Content-Type": "application/json",
          "x-amp-mode": "UI",
        },
        body: JSON.stringify({
          mode: "overwrite",
          assets: [{ id: assetId, workflow: { status } }],
        }),
      })
      const data = await response.json().catch(() => null)
      const result = data && data.content && data.content[0]

      if (!response.ok || !result || result.status !== "succeeded") {
        throw new Error((result && result.message) || `PUT /assets failed (${response.status})`)
      }

      // A string, so the detail crosses from this world to the page's.
      document.dispatchEvent(
        new CustomEvent(CHANGED_EVENT, { detail: JSON.stringify({ id: assetId }) }),
      )
    } catch (error) {
      console.warn("[Amplience Helper] status-manager: asset status not changed", error)
      pending.delete(assetId)
      failed.set(assetId, "Couldn't change the status. You may not have permission.")
    }

    queueScan()
  }

  /* ----------------------------------------------------------- lifecycle */

  function scan() {
    scanQueued = false

    if (!observer) {
      return
    }

    if (!MEDIA_PATH_PATTERN.test(window.location.pathname)) {
      closeMenu()
      return
    }

    const answer = askBridge()

    if (!answer) {
      return
    }

    mediaHubId = answer.mediaHubId || null
    syncTables(answer.statuses)
    syncGallery(answer.statuses)
    syncInfoPanels(answer.statuses)

    // The pill the menu belongs to has gone (e.g. the view changed).
    if (menu && !menu.pill.isConnected) {
      closeMenu()
    }
  }

  function queueScan() {
    if (!scanQueued) {
      scanQueued = true
      requestAnimationFrame(scan)
    }
  }

  function removeAll() {
    closeMenu()
    document
      .querySelectorAll(`.${PILL_CLASS}, .${HEADER_CLASS}, .${CELL_CLASS}`)
      .forEach((element) => element.remove())
  }

  function applySettings(settings) {
    const active = Boolean(settings.statusManagerEnabled && settings.assetStatusEnabled)

    if (active && !observer) {
      observer = new MutationObserver(queueScan)
      observer.observe(document.body, { childList: true, subtree: true })
      window.addEventListener("focus", queueScan)
      queueScan()
    } else if (!active && observer) {
      observer.disconnect()
      observer = null
      window.removeEventListener("focus", queueScan)
      removeAll()
    }
  }

  let settings = { ...DEFAULT_SETTINGS }

  chrome.storage.sync.get(DEFAULT_SETTINGS, (stored) => {
    settings = stored
    applySettings(settings)
  })

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") {
      return
    }

    Object.keys(DEFAULT_SETTINGS).forEach((key) => {
      if (changes[key]) {
        settings[key] = changes[key].newValue
      }
    })
    applySettings(settings)
  })
})()
