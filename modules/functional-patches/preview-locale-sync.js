;(function () {
  "use strict"

  // Functional Patches › Preview locale sync
  //
  // Switching an item-level localised content item to another locale opens
  // that locale's item, but the preview (visualisation) stays on whatever
  // locale it was showing. This patch sets the preview's locale to match the
  // item's, in both the classic UI and the new UI.
  //
  // Locales are matched by their labels as shown on screen, not by parsing a
  // locale code out of them, because hubs can customise how locales are
  // shown (e.g. a flag instead of "fr-FR").
  //
  // It runs when the item (or its locale) changes, and when the preview's
  // locale picker appears (e.g. the preview panel is opened). Otherwise it
  // leaves the preview alone, so you can still pick another locale by hand.
  //
  // Active only when both the Functional Patches toggle and this patch's own
  // toggle are on.

  const DEFAULT_SETTINGS = {
    functionalPatchesEnabled: true,
    previewLocaleSyncEnabled: true,
  }

  const CHECK_DELAY_MS = 250
  // After a switch, Amplience can still change the preview's locale itself
  // for a moment (the classic UI sometimes re-applies the previous one), so
  // keep correcting it for this long before leaving it to the user.
  const SETTLE_MS = 2000

  let settings = { ...DEFAULT_SETTINGS }
  let observer = null
  let checkTimer = null
  let syncing = false
  let lastItemKey = null
  let lastPreviewControl = null
  let settleUntil = 0

  // Labels compare equal regardless of spacing.
  function toLabel(text) {
    return (text || "").replace(/\s+/g, " ").trim()
  }

  // Whether a preview locale label (e.g. "🇫🇷 (French France)") is the item's
  // locale. The new UI's item badge can show just the first part of the label
  // (e.g. "🇫🇷" or "en-US"), so a label that starts with it also counts.
  function isItemLocale(label, itemLabel) {
    return label === itemLabel || label.startsWith(`${itemLabel} `)
  }

  // The classic UI wraps each label in <am-truncate>, alongside icon
  // ligatures like "done" and "arrow_drop_down", so read just that part.
  function classicLabel(element) {
    const truncate = element && element.querySelector("am-truncate")
    return truncate ? toLabel(truncate.textContent) : ""
  }

  function getListbox(input) {
    const id = input.getAttribute("aria-controls")
    return id ? document.getElementById(id) : null
  }

  const classicUi = {
    // The ticked option in the item's locale switcher (next to the item name
    // in the editor header). Its menu is always in the DOM, and the button
    // itself may only show a short form (e.g. just a flag). Only there for
    // items with an item-level locale; without it nothing happens. While the
    // editor swaps items there can briefly be two, so wait for one.
    getItemLabel() {
      const selected = document.querySelectorAll(
        "md-menu-item.am-locale-switcher__menu-option--is-selected",
      )
      return selected.length === 1 ? classicLabel(selected[0]) : ""
    },

    // The preview toolbar's locale button.
    getPreviewControl() {
      return document.querySelector(
        'button[aria-label="Change visualization locale"]',
      )
    },

    getPreviewLabel(control) {
      return classicLabel(control)
    },

    // The menu's options are always in the DOM (inside its md-menu, or the
    // menu container it moves to once opened). Clicking one runs Amplience's
    // own change handler, without the menu having to open. If the
    // visualisation doesn't offer the locale there's no option, so nothing
    // happens.
    setPreviewLocale(control, label) {
      const menu =
        document.getElementById(control.getAttribute("aria-owns")) ||
        control.closest("md-menu")
      const option =
        menu &&
        Array.from(menu.querySelectorAll("md-menu-item button")).find(
          (button) => isItemLocale(classicLabel(button), label),
        )

      if (!option) {
        return false
      }

      option.click()
      return true
    },
  }

  const newUi = {
    // The locale badge in the content editor header. Shows the item's locale
    // label, or just its first part (e.g. a flag). Only there for items with
    // an item-level locale; without it nothing happens.
    getItemSwitcher() {
      return document.querySelector('button[aria-label="Switch locale"]')
    },

    getItemLabel() {
      const switcher = newUi.getItemSwitcher()
      return switcher ? toLabel(switcher.textContent) : ""
    },

    // The preview panel's locale picker (a read-only Mantine Select), looked
    // up in the same editor tab as the item's locale badge.
    getPreviewControl() {
      const switcher = newUi.getItemSwitcher()
      const scope = (switcher && switcher.closest('[role="tabpanel"]')) || document
      return scope.querySelector('input[aria-label="Select locale"]')
    },

    getPreviewLabel(control) {
      return toLabel(control.value)
    },

    // Opens the picker and clicks the matching option, so Amplience's own
    // change handling runs. The list renders straight away (before the next
    // paint) and closes on selection. If the visualisation doesn't offer the
    // locale, the list is closed again untouched.
    async setPreviewLocale(control, label) {
      // Already open means someone's using it, so leave it be.
      if (getListbox(control)) {
        return false
      }

      control.click()
      await Promise.resolve()

      let listbox = getListbox(control)
      if (!listbox) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        listbox = getListbox(control)
      }
      if (!listbox) {
        return false
      }

      const option = Array.from(
        listbox.querySelectorAll('[role="option"]'),
      ).find((element) => isItemLocale(toLabel(element.textContent), label))

      if (!option) {
        control.click()
        return false
      }

      option.click()
      return true
    },
  }

  const ui = window.location.hostname === "app.amplience.net" ? classicUi : newUi

  function isActive() {
    return Boolean(
      settings.functionalPatchesEnabled && settings.previewLocaleSyncEnabled,
    )
  }

  async function checkPreviewLocale() {
    checkTimer = null

    if (!isActive() || syncing) {
      return
    }

    const itemLabel = ui.getItemLabel()
    const control = itemLabel && ui.getPreviewControl()

    // No item-level locale, or the preview isn't open: check again when the
    // page changes.
    if (!control) {
      return
    }

    // Switching locale opens a different item, so the URL changes too.
    const itemKey = `${location.pathname}${location.hash}|${itemLabel}`

    if (itemKey !== lastItemKey || control !== lastPreviewControl) {
      lastItemKey = itemKey
      lastPreviewControl = control
      settleUntil = Date.now() + SETTLE_MS
    } else if (Date.now() > settleUntil) {
      // Settled on this item, so respect any manual change.
      return
    }

    const previewLabel = ui.getPreviewLabel(control)
    if (!previewLabel || isItemLocale(previewLabel, itemLabel)) {
      return
    }

    syncing = true
    try {
      // Not offered by this visualisation: stop trying for this item.
      if (!(await ui.setPreviewLocale(control, itemLabel))) {
        settleUntil = 0
      }
    } finally {
      syncing = false
    }
  }

  function scheduleCheck() {
    if (!checkTimer) {
      checkTimer = window.setTimeout(checkPreviewLocale, CHECK_DELAY_MS)
    }
  }

  function start() {
    if (observer) {
      return
    }

    lastItemKey = null
    lastPreviewControl = null

    // Amplience is an SPA that renders the editor and preview late, and swaps
    // items in place, so watch the DOM rather than polling.
    observer = new MutationObserver(scheduleCheck)
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
    })

    scheduleCheck()
  }

  function stop() {
    if (observer) {
      observer.disconnect()
      observer = null
    }

    window.clearTimeout(checkTimer)
    checkTimer = null
  }

  function applySettings() {
    if (isActive()) {
      start()
    } else {
      stop()
    }
  }

  chrome.storage.sync.get(DEFAULT_SETTINGS, (stored) => {
    settings = stored
    applySettings()
  })

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") {
      return
    }

    let changed = false
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (changes[key]) {
        settings[key] = changes[key].newValue ?? DEFAULT_SETTINGS[key]
        changed = true
      }
    }

    if (changed) {
      applySettings()
    }
  })
})()
