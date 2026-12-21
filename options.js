;(function () {
  "use strict"

  const DEFAULT_SETTINGS = {
    faviconSwapperEnabled: true,
    flowFilter: true,
    flowsMigrationEnabled: true,
    flowsWebhooksEnabled: true,
    hotkeysEnabled: true,
    hotkeysKeycastEnabled: false,
    stylesEnabled: true,
    pinnedTabsIconsEnabled: true,
    compactLocalisedFieldsEnabled: true,
    stackLocalisedFieldsEnabled: false,
    previewDeviceFramesEnabled: true,
    functionalPatchesEnabled: true,
    previewLocaleSyncEnabled: true,
    chooserQuickAddEnabled: true,
    thumbnailTabSkipEnabled: true,
    newItemPreviewEnabled: true,
    enhancedNamingEnabled: true,
    skipSplashScreenEnabled: false,
    dashboardHomeEnabled: true,
    dashboardHomeBriefingEnabled: true,
    statusManagerEnabled: true,
    assetStatusEnabled: true,
    tableRefreshEnabled: true,
    tableRefreshAutoInterval: 0,
    themingEnabled: true,
    themingHubs: {},
  }

  const DEFAULT_HUB_THEME = {
    color: "3, 116, 221",
    isDark: false,
  }

  const faviconSwapperCheckbox = document.getElementById("faviconSwapper")
  const contentFlowsCheckbox = document.getElementById("flowFilter")
  const flowsMigrationCheckbox = document.getElementById(
    "flowsMigrationEnabled",
  )
  const flowsWebhooksCheckbox = document.getElementById("flowsWebhooksEnabled")
  const hotkeysCheckbox = document.getElementById("hotkeysEnabled")
  const hotkeysKeycastCheckbox = document.getElementById(
    "hotkeysKeycastEnabled",
  )
  const hotkeysKeycastOption = document.getElementById("hotkeysKeycastOption")
  const stylesCheckbox = document.getElementById("stylesEnabled")
  const pinnedTabsIconsCheckbox = document.getElementById(
    "pinnedTabsIconsEnabled",
  )
  const pinnedTabsIconsOption = document.getElementById("pinnedTabsIconsOption")
  const compactLocalisedFieldsCheckbox = document.getElementById(
    "compactLocalisedFieldsEnabled",
  )
  const compactLocalisedFieldsOption = document.getElementById(
    "compactLocalisedFieldsOption",
  )
  const stackLocalisedFieldsCheckbox = document.getElementById(
    "stackLocalisedFieldsEnabled",
  )
  const stackLocalisedFieldsOption = document.getElementById(
    "stackLocalisedFieldsOption",
  )
  const previewDeviceFramesCheckbox = document.getElementById(
    "previewDeviceFramesEnabled",
  )
  const previewDeviceFramesOption = document.getElementById(
    "previewDeviceFramesOption",
  )
  const functionalPatchesCheckbox = document.getElementById(
    "functionalPatchesEnabled",
  )
  const previewLocaleSyncCheckbox = document.getElementById(
    "previewLocaleSyncEnabled",
  )
  const previewLocaleSyncOption = document.getElementById(
    "previewLocaleSyncOption",
  )
  const chooserQuickAddCheckbox = document.getElementById(
    "chooserQuickAddEnabled",
  )
  const chooserQuickAddOption = document.getElementById("chooserQuickAddOption")
  const thumbnailTabSkipCheckbox = document.getElementById(
    "thumbnailTabSkipEnabled",
  )
  const thumbnailTabSkipOption = document.getElementById(
    "thumbnailTabSkipOption",
  )
  const newItemPreviewCheckbox = document.getElementById(
    "newItemPreviewEnabled",
  )
  const newItemPreviewOption = document.getElementById("newItemPreviewOption")
  const enhancedNamingCheckbox = document.getElementById(
    "enhancedNamingEnabled",
  )
  const skipSplashScreenCheckbox = document.getElementById(
    "skipSplashScreenEnabled",
  )
  const dashboardHomeCheckbox = document.getElementById("dashboardHomeEnabled")
  const dashboardHomeBriefingCheckbox = document.getElementById(
    "dashboardHomeBriefingEnabled",
  )
  const dashboardHomeBriefingOption = document.getElementById(
    "dashboardHomeBriefingOption",
  )
  const statusManagerCheckbox = document.getElementById("statusManagerEnabled")
  const assetStatusCheckbox = document.getElementById("assetStatusEnabled")
  const assetStatusOption = document.getElementById("assetStatusOption")
  const tableRefreshCheckbox = document.getElementById("tableRefreshEnabled")
  const tableRefreshAutoSelect = document.getElementById(
    "tableRefreshAutoInterval",
  )
  const tableRefreshAutoOption = document.getElementById(
    "tableRefreshAutoOption",
  )
  const themingCheckbox = document.getElementById("themingEnabled")
  const themeControls = document.getElementById("themeControls")
  const themeRowsContainer = document.getElementById("themeRows")
  const themeRowTemplate = document.getElementById("themeRowTemplate")
  const statusEl = document.getElementById("status")

  function showStatus(message) {
    statusEl.textContent = message

    window.setTimeout(() => {
      if (statusEl.textContent === message) {
        statusEl.textContent = ""
      }
    }, 1500)
  }

  function renderDarkToggle(button, enabled) {
    enabled = Boolean(enabled)
    button.textContent = enabled ? "☽" : "☀"
    button.setAttribute("aria-pressed", String(enabled))
    button.setAttribute(
      "aria-label",
      enabled ? "Disable dark mode" : "Enable dark mode",
    )
    button.title = enabled ? "Disable dark mode" : "Enable dark mode"
  }

  function updateColorSwatch(swatch, color) {
    swatch.style.backgroundColor = `rgb(${color})`
  }

  function renderThemeRow(hubName, theme) {
    const row = themeRowTemplate.content.cloneNode(true)
    const rowDiv = row.querySelector(".theme-control")
    const hubLabel = row.querySelector(".hub-label")
    const colorInput = row.querySelector(".theme-color-input")
    const colorSwatch = row.querySelector(".color-swatch")
    const darkToggle = row.querySelector(".theme-dark-toggle")
    const deleteBtn = row.querySelector(".theme-delete-btn")

    rowDiv.setAttribute("data-hubname", hubName)
    hubLabel.textContent = theme.label || hubName
    hubLabel.title = hubName
    colorInput.value = theme.color
    updateColorSwatch(colorSwatch, theme.color)
    renderDarkToggle(darkToggle, theme.isDark)

    // Event listeners for this row
    colorInput.addEventListener("change", () => {
      updateTheme(hubName, {
        color: colorInput.value || DEFAULT_HUB_THEME.color,
      })
    })

    colorInput.addEventListener("input", () => {
      updateColorSwatch(colorSwatch, colorInput.value)
    })

    darkToggle.addEventListener("click", () => {
      const newIsDark = darkToggle.getAttribute("aria-pressed") !== "true"
      renderDarkToggle(darkToggle, newIsDark)
      updateTheme(hubName, { isDark: newIsDark })
    })

    deleteBtn.addEventListener("click", () => {
      deleteTheme(hubName)
    })

    ColorPicker.init(colorInput, colorSwatch)

    return row
  }

  function renderAllThemes() {
    themeRowsContainer.innerHTML = ""
    const hubNames = Object.keys(hubs || {})
    if (hubNames.length === 0) {
      themeRowsContainer.innerHTML =
        '<p style="padding: 20px; color: var(--muted); font-size: 14px; text-align: center;">No themes configured yet. They will appear when you visit different hubs.</p>'
      return
    }
    hubNames.forEach((hubName) => {
      const row = renderThemeRow(hubName, hubs[hubName])
      themeRowsContainer.appendChild(row)
    })
  }

  function updateTheme(hubName, updates) {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
      const hubs = settings.themingHubs || {}
      if (!hubs[hubName]) {
        hubs[hubName] = { ...DEFAULT_HUB_THEME }
      }
      hubs[hubName] = { ...hubs[hubName], ...updates }
      chrome.storage.sync.set({ themingHubs: hubs }, () => {
        showStatus("Saved")
      })
    })
  }

  function deleteTheme(hubName) {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
      const hubs = settings.themingHubs || {}
      delete hubs[hubName]
      chrome.storage.sync.set({ themingHubs: hubs }, () => {
        showStatus("Removed")
      })
    })
  }

  let hubs = {}

  function loadSettings() {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
      faviconSwapperCheckbox.checked = settings.faviconSwapperEnabled
      contentFlowsCheckbox.checked = settings.flowFilter
      flowsMigrationCheckbox.checked = settings.flowsMigrationEnabled
      flowsWebhooksCheckbox.checked = settings.flowsWebhooksEnabled
      hotkeysCheckbox.checked = settings.hotkeysEnabled
      hotkeysKeycastCheckbox.checked = settings.hotkeysKeycastEnabled
      hotkeysKeycastOption.hidden = !settings.hotkeysEnabled
      stylesCheckbox.checked = settings.stylesEnabled
      pinnedTabsIconsCheckbox.checked = settings.pinnedTabsIconsEnabled
      pinnedTabsIconsOption.hidden = !settings.stylesEnabled
      compactLocalisedFieldsCheckbox.checked =
        settings.compactLocalisedFieldsEnabled
      compactLocalisedFieldsOption.hidden = !settings.stylesEnabled
      stackLocalisedFieldsCheckbox.checked = settings.stackLocalisedFieldsEnabled
      stackLocalisedFieldsOption.hidden = !settings.compactLocalisedFieldsEnabled
      previewDeviceFramesCheckbox.checked = settings.previewDeviceFramesEnabled
      previewDeviceFramesOption.hidden = !settings.stylesEnabled
      functionalPatchesCheckbox.checked = settings.functionalPatchesEnabled
      previewLocaleSyncCheckbox.checked = settings.previewLocaleSyncEnabled
      previewLocaleSyncOption.hidden = !settings.functionalPatchesEnabled
      chooserQuickAddCheckbox.checked = settings.chooserQuickAddEnabled
      chooserQuickAddOption.hidden = !settings.functionalPatchesEnabled
      thumbnailTabSkipCheckbox.checked = settings.thumbnailTabSkipEnabled
      thumbnailTabSkipOption.hidden = !settings.functionalPatchesEnabled
      newItemPreviewCheckbox.checked = settings.newItemPreviewEnabled
      newItemPreviewOption.hidden = !settings.functionalPatchesEnabled
      enhancedNamingCheckbox.checked = settings.enhancedNamingEnabled
      skipSplashScreenCheckbox.checked = settings.skipSplashScreenEnabled
      dashboardHomeCheckbox.checked = settings.dashboardHomeEnabled
      dashboardHomeBriefingCheckbox.checked =
        settings.dashboardHomeBriefingEnabled
      dashboardHomeBriefingOption.hidden = !settings.dashboardHomeEnabled
      statusManagerCheckbox.checked = settings.statusManagerEnabled
      assetStatusCheckbox.checked = settings.assetStatusEnabled
      assetStatusOption.hidden = !settings.statusManagerEnabled
      tableRefreshCheckbox.checked = settings.tableRefreshEnabled
      tableRefreshAutoSelect.value = String(settings.tableRefreshAutoInterval)
      tableRefreshAutoOption.hidden = !settings.tableRefreshEnabled
      themingCheckbox.checked = settings.themingEnabled
      themeControls.hidden = !settings.themingEnabled
      hubs = settings.themingHubs || {}
      renderAllThemes()
    })
  }

  function saveSettings() {
    chrome.storage.sync.set(
      {
        faviconSwapperEnabled: faviconSwapperCheckbox.checked,
        flowFilter: contentFlowsCheckbox.checked,
        flowsMigrationEnabled: flowsMigrationCheckbox.checked,
        flowsWebhooksEnabled: flowsWebhooksCheckbox.checked,
        hotkeysEnabled: hotkeysCheckbox.checked,
        hotkeysKeycastEnabled: hotkeysKeycastCheckbox.checked,
        stylesEnabled: stylesCheckbox.checked,
        pinnedTabsIconsEnabled: pinnedTabsIconsCheckbox.checked,
        compactLocalisedFieldsEnabled: compactLocalisedFieldsCheckbox.checked,
        stackLocalisedFieldsEnabled: stackLocalisedFieldsCheckbox.checked,
        previewDeviceFramesEnabled: previewDeviceFramesCheckbox.checked,
        functionalPatchesEnabled: functionalPatchesCheckbox.checked,
        previewLocaleSyncEnabled: previewLocaleSyncCheckbox.checked,
        chooserQuickAddEnabled: chooserQuickAddCheckbox.checked,
        thumbnailTabSkipEnabled: thumbnailTabSkipCheckbox.checked,
        newItemPreviewEnabled: newItemPreviewCheckbox.checked,
        enhancedNamingEnabled: enhancedNamingCheckbox.checked,
        skipSplashScreenEnabled: skipSplashScreenCheckbox.checked,
        dashboardHomeEnabled: dashboardHomeCheckbox.checked,
        dashboardHomeBriefingEnabled: dashboardHomeBriefingCheckbox.checked,
        statusManagerEnabled: statusManagerCheckbox.checked,
        assetStatusEnabled: assetStatusCheckbox.checked,
        tableRefreshEnabled: tableRefreshCheckbox.checked,
        tableRefreshAutoInterval: Number(tableRefreshAutoSelect.value),
        themingEnabled: themingCheckbox.checked,
      },
      () => {
        showStatus("Saved")
      },
    )
  }

  function handleStorageChange(changes, area) {
    if (area !== "sync") {
      return
    }

    if (changes.faviconSwapperEnabled) {
      faviconSwapperCheckbox.checked = Boolean(
        changes.faviconSwapperEnabled.newValue,
      )
    }

    if (changes.flowFilter) {
      contentFlowsCheckbox.checked = Boolean(changes.flowFilter.newValue)
    }

    if (changes.flowsMigrationEnabled) {
      flowsMigrationCheckbox.checked = Boolean(
        changes.flowsMigrationEnabled.newValue,
      )
    }

    if (changes.flowsWebhooksEnabled) {
      flowsWebhooksCheckbox.checked = Boolean(
        changes.flowsWebhooksEnabled.newValue,
      )
    }

    if (changes.hotkeysEnabled) {
      hotkeysCheckbox.checked = Boolean(changes.hotkeysEnabled.newValue)
      hotkeysKeycastOption.hidden = !changes.hotkeysEnabled.newValue
    }

    if (changes.hotkeysKeycastEnabled) {
      hotkeysKeycastCheckbox.checked = Boolean(
        changes.hotkeysKeycastEnabled.newValue,
      )
    }

    if (changes.stylesEnabled) {
      stylesCheckbox.checked = Boolean(changes.stylesEnabled.newValue)
      pinnedTabsIconsOption.hidden = !changes.stylesEnabled.newValue
      compactLocalisedFieldsOption.hidden = !changes.stylesEnabled.newValue
      previewDeviceFramesOption.hidden = !changes.stylesEnabled.newValue
    }

    if (changes.pinnedTabsIconsEnabled) {
      pinnedTabsIconsCheckbox.checked = Boolean(
        changes.pinnedTabsIconsEnabled.newValue,
      )
    }

    if (changes.compactLocalisedFieldsEnabled) {
      compactLocalisedFieldsCheckbox.checked = Boolean(
        changes.compactLocalisedFieldsEnabled.newValue,
      )
      stackLocalisedFieldsOption.hidden =
        !changes.compactLocalisedFieldsEnabled.newValue
    }

    if (changes.stackLocalisedFieldsEnabled) {
      stackLocalisedFieldsCheckbox.checked = Boolean(
        changes.stackLocalisedFieldsEnabled.newValue,
      )
    }

    if (changes.previewDeviceFramesEnabled) {
      previewDeviceFramesCheckbox.checked = Boolean(
        changes.previewDeviceFramesEnabled.newValue,
      )
    }

    if (changes.functionalPatchesEnabled) {
      functionalPatchesCheckbox.checked = Boolean(
        changes.functionalPatchesEnabled.newValue,
      )
      previewLocaleSyncOption.hidden = !changes.functionalPatchesEnabled.newValue
      chooserQuickAddOption.hidden = !changes.functionalPatchesEnabled.newValue
      thumbnailTabSkipOption.hidden = !changes.functionalPatchesEnabled.newValue
      newItemPreviewOption.hidden = !changes.functionalPatchesEnabled.newValue
    }

    if (changes.previewLocaleSyncEnabled) {
      previewLocaleSyncCheckbox.checked = Boolean(
        changes.previewLocaleSyncEnabled.newValue,
      )
    }

    if (changes.chooserQuickAddEnabled) {
      chooserQuickAddCheckbox.checked = Boolean(
        changes.chooserQuickAddEnabled.newValue,
      )
    }

    if (changes.thumbnailTabSkipEnabled) {
      thumbnailTabSkipCheckbox.checked = Boolean(
        changes.thumbnailTabSkipEnabled.newValue,
      )
    }

    if (changes.newItemPreviewEnabled) {
      newItemPreviewCheckbox.checked = Boolean(
        changes.newItemPreviewEnabled.newValue,
      )
    }

    if (changes.enhancedNamingEnabled) {
      enhancedNamingCheckbox.checked = Boolean(
        changes.enhancedNamingEnabled.newValue,
      )
    }

    if (changes.skipSplashScreenEnabled) {
      skipSplashScreenCheckbox.checked = Boolean(
        changes.skipSplashScreenEnabled.newValue,
      )
    }

    if (changes.dashboardHomeEnabled) {
      dashboardHomeCheckbox.checked = Boolean(
        changes.dashboardHomeEnabled.newValue,
      )
      dashboardHomeBriefingOption.hidden = !changes.dashboardHomeEnabled.newValue
    }

    if (changes.dashboardHomeBriefingEnabled) {
      dashboardHomeBriefingCheckbox.checked = Boolean(
        changes.dashboardHomeBriefingEnabled.newValue,
      )
    }

    if (changes.statusManagerEnabled) {
      statusManagerCheckbox.checked = Boolean(
        changes.statusManagerEnabled.newValue,
      )
      assetStatusOption.hidden = !changes.statusManagerEnabled.newValue
    }

    if (changes.assetStatusEnabled) {
      assetStatusCheckbox.checked = Boolean(changes.assetStatusEnabled.newValue)
    }

    if (changes.tableRefreshEnabled) {
      tableRefreshCheckbox.checked = Boolean(
        changes.tableRefreshEnabled.newValue,
      )
      tableRefreshAutoOption.hidden = !changes.tableRefreshEnabled.newValue
    }

    if (changes.tableRefreshAutoInterval) {
      tableRefreshAutoSelect.value = String(
        changes.tableRefreshAutoInterval.newValue,
      )
    }

    if (changes.themingEnabled) {
      themingCheckbox.checked = Boolean(changes.themingEnabled.newValue)
      themeControls.hidden = !changes.themingEnabled.newValue
    }

    if (changes.themingHubs) {
      hubs = changes.themingHubs.newValue || {}
      renderAllThemes()
    }
  }

  faviconSwapperCheckbox.addEventListener("change", saveSettings)
  contentFlowsCheckbox.addEventListener("change", saveSettings)
  flowsMigrationCheckbox.addEventListener("change", saveSettings)
  flowsWebhooksCheckbox.addEventListener("change", saveSettings)
  hotkeysCheckbox.addEventListener("change", () => {
    hotkeysKeycastOption.hidden = !hotkeysCheckbox.checked
    saveSettings()
  })
  hotkeysKeycastCheckbox.addEventListener("change", saveSettings)
  stylesCheckbox.addEventListener("change", () => {
    pinnedTabsIconsOption.hidden = !stylesCheckbox.checked
    compactLocalisedFieldsOption.hidden = !stylesCheckbox.checked
    previewDeviceFramesOption.hidden = !stylesCheckbox.checked
    saveSettings()
  })
  pinnedTabsIconsCheckbox.addEventListener("change", saveSettings)
  compactLocalisedFieldsCheckbox.addEventListener("change", () => {
    stackLocalisedFieldsOption.hidden = !compactLocalisedFieldsCheckbox.checked
    saveSettings()
  })
  stackLocalisedFieldsCheckbox.addEventListener("change", saveSettings)
  previewDeviceFramesCheckbox.addEventListener("change", saveSettings)
  functionalPatchesCheckbox.addEventListener("change", () => {
    previewLocaleSyncOption.hidden = !functionalPatchesCheckbox.checked
    chooserQuickAddOption.hidden = !functionalPatchesCheckbox.checked
    thumbnailTabSkipOption.hidden = !functionalPatchesCheckbox.checked
    newItemPreviewOption.hidden = !functionalPatchesCheckbox.checked
    saveSettings()
  })
  previewLocaleSyncCheckbox.addEventListener("change", saveSettings)
  chooserQuickAddCheckbox.addEventListener("change", saveSettings)
  thumbnailTabSkipCheckbox.addEventListener("change", saveSettings)
  newItemPreviewCheckbox.addEventListener("change", saveSettings)
  enhancedNamingCheckbox.addEventListener("change", saveSettings)
  skipSplashScreenCheckbox.addEventListener("change", saveSettings)
  dashboardHomeCheckbox.addEventListener("change", () => {
    dashboardHomeBriefingOption.hidden = !dashboardHomeCheckbox.checked
    saveSettings()
  })
  dashboardHomeBriefingCheckbox.addEventListener("change", saveSettings)
  statusManagerCheckbox.addEventListener("change", () => {
    assetStatusOption.hidden = !statusManagerCheckbox.checked
    saveSettings()
  })
  assetStatusCheckbox.addEventListener("change", saveSettings)
  tableRefreshCheckbox.addEventListener("change", () => {
    tableRefreshAutoOption.hidden = !tableRefreshCheckbox.checked
    saveSettings()
  })
  tableRefreshAutoSelect.addEventListener("change", saveSettings)
  themingCheckbox.addEventListener("change", () => {
    themeControls.hidden = !themingCheckbox.checked
    saveSettings()
  })

  chrome.storage.onChanged.addListener(handleStorageChange)
  document.addEventListener("DOMContentLoaded", loadSettings)
})()
