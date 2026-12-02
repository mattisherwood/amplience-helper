;(function () {
  "use strict"

  const DEFAULT_SETTINGS = {
    statusManagerEnabled: true,
  }

  const ARCHIVED_PATTERN = /\(archived\)\s*$/i
  const ARCHIVED_ATTRIBUTE = "data-amplience-status-archived"

  // Classic CMS (AngularJS): every status picker (list, table, bulk-actions
  // bar and edit form) is an <am-workflow-state-selector>, which opens its
  // options in a body-level md-panel. If these classes change, nothing gets
  // tagged and every status shows as normal.
  const CLASSIC_OPTION_SELECTOR =
    ".md-panel.am-workflow-state-selector md-menu-item.am-workflow-state-selector__menu-item"

  // New UI (Mantine): the status badge is a button[aria-label="Change status"]
  // whose menu renders in a portal, linked back to it by aria-labelledby. The
  // options render a moment after the menu opens. If the label changes,
  // nothing gets tagged and every status shows as normal.
  const NEXTGEN_MENU_SELECTOR = '[role="menu"][aria-labelledby]'
  const NEXTGEN_TRIGGER_LABEL = "Change status"

  let observer = null
  let tagQueued = false

  function getStatusOptions() {
    const classicOptions = document.querySelectorAll(CLASSIC_OPTION_SELECTOR)

    const nextgenOptions = [
      ...document.querySelectorAll(NEXTGEN_MENU_SELECTOR),
    ]
      .filter((menu) => {
        const trigger = document.getElementById(
          menu.getAttribute("aria-labelledby"),
        )
        return trigger?.getAttribute("aria-label") === NEXTGEN_TRIGGER_LABEL
      })
      .flatMap((menu) => [...menu.querySelectorAll('[role="menuitem"]')])

    return [...classicOptions, ...nextgenOptions]
  }

  function markOption(option, archived) {
    if (option.hasAttribute(ARCHIVED_ATTRIBUTE) === archived) {
      return
    }

    option.toggleAttribute(ARCHIVED_ATTRIBUTE, archived)
    // The new UI's arrow-key navigation skips [data-disabled] items. Without
    // this it gets stuck trying to focus the hidden option.
    option.toggleAttribute("data-disabled", archived)
  }

  // Each option's text ends with the status name (the classic menu's tick
  // icon is a ligature that comes first), so the suffix test is enough.
  function tagArchivedOptions() {
    tagQueued = false

    getStatusOptions().forEach((option) => {
      markOption(option, ARCHIVED_PATTERN.test(option.textContent.trim()))
    })
  }

  // Batches mutations into one pass, still before the menu is painted.
  function queueTagging() {
    if (tagQueued) {
      return
    }

    tagQueued = true
    queueMicrotask(tagArchivedOptions)
  }

  function start() {
    document.documentElement.setAttribute(
      "data-amplience-status-manager",
      "enabled",
    )

    if (!observer) {
      observer = new MutationObserver(queueTagging)
      observer.observe(document.body, { childList: true, subtree: true })
    }

    tagArchivedOptions()
  }

  function stop() {
    document.documentElement.removeAttribute("data-amplience-status-manager")
    observer?.disconnect()
    observer = null

    document
      .querySelectorAll(`[${ARCHIVED_ATTRIBUTE}]`)
      .forEach((option) => markOption(option, false))
  }

  function applySetting(enabled) {
    if (enabled) {
      start()
      return
    }

    stop()
  }

  chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
    applySetting(settings.statusManagerEnabled)
  })

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync" || !changes.statusManagerEnabled) {
      return
    }

    applySetting(Boolean(changes.statusManagerEnabled.newValue))
  })
})()
