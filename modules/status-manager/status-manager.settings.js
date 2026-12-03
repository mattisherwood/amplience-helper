// Status Manager - archive toggle on the workflow statuses settings page
// (new UI only)
//
// Statuses can't be deleted, so the module treats any status whose name
// ends in "(Archived)" as archived (status-manager.js hides those from the
// status pickers). On the hub's Settings > Workflow statuses page this:
//
//  - tags the row of every archived status with `data-archived`, so it can
//    be dimmed (status-manager.nextgen.css)
//  - adds an archive button after each row's own action buttons, which
//    renames the status to "<name> (Archived)", or back to "<name>"
//
// The rename is the call the app's own status form makes:
// PATCH /workflow-states/{id} (via status-manager.api.js). Then a DOM event
// asks status-manager.bridge.js to refresh the app's cached list of
// statuses, so the table (and every status picker) shows the new name. The
// row's tag is always worked out from the name the table shows, so it
// follows the refreshed list.
//
// If the table's markup changes, no rows are tagged and no buttons are added,
// and the page looks as Amplience ships it.

;(function () {
  "use strict"

  const DEFAULT_SETTINGS = {
    statusManagerEnabled: true,
  }

  const ARCHIVED_PATTERN = /\s*\(archived\)\s*$/i
  const ARCHIVED_ATTRIBUTE = "data-archived"
  const BUTTON_ATTRIBUTE = "data-amplience-status-archive-toggle"
  const STATES_EVENT = "amplience-helper:workflow-states-changed"

  // Settings > Workflow statuses: /<org>/content/<hub name>/settings/workflow
  const SETTINGS_PATH_PATTERN = /\/content\/[^/]+\/settings\/workflow\/?$/
  // Each status is a row whose test id carries the status's id; its first
  // cell holds the name and its last cell the action buttons.
  const ROW_SELECTOR = 'table[data-testid="table"] tr[data-testid^="row:"]'
  const NAME_SELECTOR = "td:first-child .mantine-Text-root"
  // The new button is a clone of the row's "Copy status ID" button, so it
  // gets the app's own look; only its icon and label change.
  const COPY_BUTTON_SELECTOR = '[data-testid="table-cell:action:copy"]'

  // Tabler's "archive" icon, drawn like the app's other action icons.
  const ARCHIVE_ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 4m0 2a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v0a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2z"/>' +
    '<path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-10"/>' +
    '<path d="M10 12l4 0"/></svg>'

  const api = globalThis.AmplienceStatusManagerApi.request

  let observer = null
  let syncQueued = false

  function isArchived(name) {
    return ARCHIVED_PATTERN.test(name)
  }

  function rowName(row) {
    const name = row.querySelector(NAME_SELECTOR)
    return name ? name.textContent.trim() : null
  }

  function makeButton(copyButton) {
    const button = copyButton.cloneNode(true)
    const svg = button.querySelector("svg")
    const icon = document.createElement("span")

    button.removeAttribute("data-testid")
    button.setAttribute(BUTTON_ATTRIBUTE, "")
    icon.innerHTML = ARCHIVE_ICON
    // Keep the app's sizing and colour styles from the copied icon.
    icon.firstChild.setAttribute("style", (svg && svg.getAttribute("style")) || "")
    svg ? svg.replaceWith(icon.firstChild) : button.append(icon.firstChild)
    button.addEventListener("click", onToggle)

    return button
  }

  function decorateRow(row) {
    const name = rowName(row)
    const copyButton = row.querySelector(COPY_BUTTON_SELECTOR)

    if (name === null || !copyButton) {
      return
    }

    const archived = isArchived(name)
    let button = copyButton.parentElement.querySelector(`[${BUTTON_ATTRIBUTE}]`)

    row.toggleAttribute(ARCHIVED_ATTRIBUTE, archived)

    if (!button) {
      button = makeButton(copyButton)
      copyButton.parentElement.append(button)
    }

    const label = archived ? "Unarchive status" : "Archive status"
    button.setAttribute("aria-label", label)
    button.title = label
  }

  async function onToggle(event) {
    // The row itself opens the status for editing when clicked.
    event.preventDefault()
    event.stopPropagation()

    const button = event.currentTarget
    const row = button.closest("tr")
    const id = row && row.getAttribute("data-testid").replace(/^row:/, "")

    if (!id || button.disabled) {
      return
    }

    button.disabled = true

    try {
      const path = "/workflow-states/" + encodeURIComponent(id)
      const state = await api("GET", path)
      const archived = isArchived(state.label)
      const baseName = state.label.replace(ARCHIVED_PATTERN, "")

      await api("PATCH", path, {
        label: archived ? baseName : baseName + " (Archived)",
        color: state.color,
      })

      // Show the change straight away; the refreshed list then confirms it.
      row.toggleAttribute(ARCHIVED_ATTRIBUTE, !archived)
      document.dispatchEvent(new CustomEvent(STATES_EVENT))
    } catch (error) {
      console.warn("[Amplience Helper] status-manager: status not renamed", error)
      button.title = "Couldn't rename the status. Reload and try again."
    }

    button.disabled = false
  }

  function sync() {
    syncQueued = false

    if (SETTINGS_PATH_PATTERN.test(window.location.pathname)) {
      document.querySelectorAll(ROW_SELECTOR).forEach(decorateRow)
    }
  }

  function queueSync() {
    if (!syncQueued) {
      syncQueued = true
      requestAnimationFrame(sync)
    }
  }

  function applySetting(value) {
    if (value && !observer) {
      observer = new MutationObserver(queueSync)
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      })
      sync()
    } else if (!value && observer) {
      observer.disconnect()
      observer = null
      document
        .querySelectorAll(`[${BUTTON_ATTRIBUTE}]`)
        .forEach((button) => button.remove())
      document
        .querySelectorAll(`${ROW_SELECTOR}[${ARCHIVED_ATTRIBUTE}]`)
        .forEach((row) => row.removeAttribute(ARCHIVED_ATTRIBUTE))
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
