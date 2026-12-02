// Status Manager - editor status picker (new UI only)
//
// The new UI's content item editor doesn't show the item's workflow status
// yet. This adds a status pill and picker to the editor's header bar, next
// to the assignee, like the classic editor has. Archived statuses (names
// ending in "(Archived)") aren't offered, but an item that already has one
// still shows it.
//
// Reads and writes go straight to the Content Management API with the
// signed-in user's own token (same approach as Dashboard Home and Flows
// Webhooks). A status change is the call the management SDK's
// assignWorkflowState() makes: PATCH the item's `edit-workflow` link with
// { version, state }.
//
// That PATCH bumps the item's version, but the open editor keeps its own copy
// of the version and saves with it, so the next Save would fail with a
// version conflict. After a change this script fires a DOM event that
// status-manager.bridge.js (page world) picks up to update the editor's copy,
// the same way the app does after renaming an item outside the editor.
//
// If the header bar can't be found, nothing is added and the editor looks
// as Amplience ships it.

;(function () {
  "use strict"

  const DEFAULT_SETTINGS = {
    statusManagerEnabled: true,
  }

  const ARCHIVED_PATTERN = /\(archived\)\s*$/i
  const VERSION_EVENT = "amplience-helper:content-item-version-changed"

  const IS_QA = /amplience-qa\.net$/.test(window.location.hostname)
  const CONTENT_API =
    (IS_QA ? "https://api.amplience-qa.net" : "https://api.amplience.net") +
    "/v2/content"

  // Only the content item editor's header has the "Editor view" select, so
  // it's used to find the header bar. The pill goes after the slot holding
  // the assignee avatar. The content list stays mounted behind the editor
  // (with its own assignees), hence starting from the editor's select.
  const EDITOR_VIEW_SELECTOR = '[data-testid="content-editor:view"]'
  const ASSIGNEE_SELECTOR = '[data-testid="inline:assignee"]'
  // Editor URLs are /<org>/content/<hub name>/content-items/<item id>.
  const EDITOR_PATH_PATTERN =
    /\/content\/([^/]+)\/content-items\/([0-9a-f-]{36})(?:[/?#]|$)/i

  let enabled = false
  let observer = null
  let syncQueued = false
  let lastHref = ""
  let picker = null // { root, button, hubName, itemId, item, states }
  let menu = null
  const statesByHub = new Map() // hub name -> Promise<states>

  /* ------------------------------------------------------------------ token */

  // Same approach as dashboard-home.host.js's getAccessToken, duplicated so
  // the modules stay independent: skip expired entries, prefer the
  // api.amplience.net audience, then take the one that expires last.
  function getAccessToken() {
    const now = Date.now() / 1000
    let best = null

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)

      if (!key || !key.startsWith("@@auth0spajs@@")) {
        continue
      }

      try {
        const entry = JSON.parse(localStorage.getItem(key))
        const token = entry && entry.body && entry.body.access_token

        if (!token) {
          continue
        }

        const expiresAt =
          typeof entry.expiresAt === "number" ? entry.expiresAt : Infinity

        if (expiresAt <= now) {
          continue
        }

        const candidate = {
          token: token,
          expiresAt: expiresAt,
          api: key.indexOf("api.amplience.net") !== -1,
        }

        if (
          !best ||
          (candidate.api && !best.api) ||
          (candidate.api === best.api && candidate.expiresAt > best.expiresAt)
        ) {
          best = candidate
        }
      } catch (error) {
        // Ignore parse errors and keep looking
      }
    }

    return best ? best.token : null
  }

  /* -------------------------------------------------------------------- API */

  async function api(method, url, body) {
    const token = getAccessToken()

    if (!token) {
      throw new Error("Not signed in")
    }

    const response = await fetch(
      url.startsWith("https://") ? url : CONTENT_API + url,
      {
        method: method,
        headers: Object.assign(
          { Authorization: "Bearer " + token },
          body === undefined ? {} : { "Content-Type": "application/json" },
        ),
        body: body === undefined ? undefined : JSON.stringify(body),
      },
    )

    if (!response.ok) {
      throw new Error(`${method} ${url} failed (${response.status})`)
    }

    return response.json()
  }

  function getItem(itemId) {
    return api("GET", "/content-items/" + encodeURIComponent(itemId))
  }

  // Every item of a HAL list (`_embedded[name]`), 100 per page.
  async function listAll(path, name) {
    const items = []

    for (let page = 0; page < 50; page++) {
      const data = await api("GET", `${path}?size=100&page=${page}`)
      items.push(...((data._embedded || {})[name] || []))

      if (!data.page || page + 1 >= data.page.totalPages) {
        break
      }
    }

    return items
  }

  // The hub is identified by its name (the URL slug), as Dashboard Home
  // does; content items and repositories don't carry their hub's id. A
  // hub's statuses rarely change, so they're fetched once per hub.
  function getStates(hubName) {
    if (!statesByHub.has(hubName)) {
      const states = listAll("/hubs", "hubs").then((hubs) => {
        const hub = hubs.find((candidate) => candidate.name === hubName)

        if (!hub) {
          throw new Error(`Hub "${hubName}" not found`)
        }

        return listAll(
          "/hubs/" + encodeURIComponent(hub.id) + "/workflow-states",
          "workflow-states",
        )
      })

      states.catch(() => statesByHub.delete(hubName))
      statesByHub.set(hubName, states)
    }

    return statesByHub.get(hubName)
  }

  function editWorkflowUrl(item) {
    const link = item._links && item._links["edit-workflow"]
    return link ? link.href.replace(/\{[^}]*\}/g, "") : null
  }

  /* --------------------------------------------------------------- the pill */

  function findAssigneeSlot() {
    const view = [...document.querySelectorAll(EDITOR_VIEW_SELECTOR)].find(
      (element) => element.offsetParent !== null,
    )
    let bar = view && view.parentElement

    // The header bar is a few levels up from the select.
    for (let i = 0; bar && i < 5; i++, bar = bar.parentElement) {
      const assignee = bar.querySelector(ASSIGNEE_SELECTOR)

      if (assignee) {
        return [...bar.children].find((child) => child.contains(assignee))
      }
    }

    return null
  }

  // White text on darker statuses, black on lighter ones, as the app does.
  function textColorFor(color) {
    const [r, g, b] = (color.match(/\d+/g) || []).map(Number)

    if (b === undefined) {
      return ""
    }

    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.7 ? "#000" : "#fff"
  }

  function render() {
    const { button, item, states } = picker
    const state = states.find((s) => s.id === (item.workflow || {}).state)

    button.textContent = state ? state.label : "No status"
    button.style.backgroundColor = state ? state.color : ""
    button.style.color = state ? textColorFor(state.color) : ""
    button.classList.toggle("amplience-status-picker__pill--none", !state)
    button.disabled = !editWorkflowUrl(item)
    picker.root.style.display = ""
  }

  async function refresh() {
    const current = picker

    try {
      const [item, states] = await Promise.all([
        getItem(current.itemId),
        getStates(current.hubName),
      ])

      if (picker === current) {
        current.item = item
        current.states = states
        render()
      }
    } catch (error) {
      console.warn("[Amplience Helper] status-manager: status not loaded", error)
    }
  }

  function mount(slot, hubName, itemId) {
    const root = document.createElement("div")
    const button = document.createElement("button")

    // Borrow the neighbouring slot's (hashed) class so spacing matches.
    // Hidden until the status has loaded (inline, as the borrowed class sets
    // `display` and would override the `hidden` attribute).
    root.className = slot.className + " amplience-status-picker"
    root.style.display = "none"
    button.type = "button"
    button.className = "amplience-status-picker__pill"
    button.setAttribute("aria-label", "Change status")
    button.setAttribute("aria-haspopup", "menu")
    button.setAttribute("aria-expanded", "false")
    button.addEventListener("click", () => {
      if (menu) {
        closeMenu()
      } else if (picker.item) {
        openMenu()
      }
    })
    root.append(button)
    slot.after(root)

    picker = { root, button, hubName, itemId, item: null, states: [] }
    refresh()
  }

  function unmount() {
    closeMenu()

    if (picker) {
      picker.root.remove()
      picker = null
    }
  }

  /* --------------------------------------------------------------- the menu */

  function openMenu() {
    const { button, item, states } = picker
    const currentId = (item.workflow || {}).state || null
    const options = [{ id: null, label: "No status" }].concat(
      states.filter((state) => !ARCHIVED_PATTERN.test(state.label.trim())),
    )
    const rect = button.getBoundingClientRect()

    menu = document.createElement("div")
    menu.className = "amplience-status-picker__menu"
    menu.setAttribute("role", "menu")
    menu.setAttribute("aria-label", "Status")
    menu.style.top = rect.bottom + 4 + "px"
    menu.style.left = rect.left + "px"

    options.forEach((option) => {
      const row = document.createElement("button")
      const swatch = document.createElement("span")
      const label = document.createElement("span")

      row.type = "button"
      row.className = "amplience-status-picker__option"
      row.setAttribute("role", "menuitemradio")
      row.setAttribute("aria-checked", String(option.id === currentId))
      swatch.className = "amplience-status-picker__swatch"
      swatch.style.backgroundColor = option.color || ""
      label.textContent = option.label
      row.append(swatch, label)
      row.addEventListener("click", () => select(option.id))
      menu.append(row)
    })

    document.body.append(menu)
    button.setAttribute("aria-expanded", "true")
    ;(menu.querySelector('[aria-checked="true"]') || menu.firstChild).focus()

    menu.addEventListener("keydown", onMenuKeydown)
    document.addEventListener("pointerdown", onOutsidePointer, true)
    window.addEventListener("resize", closeMenu)
  }

  function closeMenu() {
    if (!menu) {
      return
    }

    menu.remove()
    menu = null
    picker && picker.button.setAttribute("aria-expanded", "false")
    document.removeEventListener("pointerdown", onOutsidePointer, true)
    window.removeEventListener("resize", closeMenu)
  }

  function onOutsidePointer(event) {
    if (!menu.contains(event.target) && !picker.button.contains(event.target)) {
      closeMenu()
    }
  }

  function onMenuKeydown(event) {
    const rows = [...menu.children]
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
      closeMenu()
      picker.button.focus()
    }
  }

  async function select(stateId) {
    const current = picker

    closeMenu()

    if (((current.item.workflow || {}).state || null) === stateId) {
      return
    }

    current.button.disabled = true

    try {
      // Re-read the item: the editor may have saved (new version) since.
      const latest = await getItem(current.itemId)
      const updated = await api("PATCH", editWorkflowUrl(latest), {
        version: latest.version,
        state: stateId,
      })

      current.item = updated
      current.button.title = ""
      // A string, so the detail crosses from this world to the page's.
      document.dispatchEvent(
        new CustomEvent(VERSION_EVENT, {
          detail: JSON.stringify({ id: updated.id, version: updated.version }),
        }),
      )
    } catch (error) {
      console.warn("[Amplience Helper] status-manager: status not changed", error)
      current.button.title = "Couldn't change the status. Reload and try again."
    }

    if (picker === current) {
      render()
    }
  }

  /* -------------------------------------------------------------- lifecycle */

  function sync() {
    syncQueued = false

    const match = window.location.pathname.match(EDITOR_PATH_PATTERN)
    const slot = match && findAssigneeSlot()

    if (!slot) {
      unmount()
      return
    }

    if (
      picker &&
      picker.itemId === match[2] &&
      picker.root.previousElementSibling === slot
    ) {
      // Same editor: re-read the status when coming back to it from another
      // tab, in case it was changed there.
      if (window.location.href !== lastHref) {
        refresh()
      }
    } else {
      unmount()
      mount(slot, decodeURIComponent(match[1]), match[2])
    }

    lastHref = window.location.href
  }

  function queueSync() {
    if (!syncQueued) {
      syncQueued = true
      requestAnimationFrame(sync)
    }
  }

  function onFocus() {
    if (picker) {
      refresh()
    }
  }

  function applySetting(value) {
    enabled = Boolean(value)

    if (enabled && !observer) {
      observer = new MutationObserver(queueSync)
      observer.observe(document.body, { childList: true, subtree: true })
      window.addEventListener("focus", onFocus)
      sync()
    } else if (!enabled && observer) {
      observer.disconnect()
      observer = null
      window.removeEventListener("focus", onFocus)
      unmount()
    }
  }

  chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
    applySetting(settings.statusManagerEnabled)
  })

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes.statusManagerEnabled) {
      applySetting(changes.statusManagerEnabled.newValue)
    }
  })
})()
