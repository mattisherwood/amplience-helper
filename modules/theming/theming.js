;(function () {
  "use strict"

  const DEFAULT_SETTINGS = {
    themingEnabled: true,
    themingHubs: {},
  }

  const DEFAULT_HUB_THEME = {
    color: "3, 116, 221",
    isDark: false,
  }

  const EXCLUDED_HUBS = new Set(["login-prompt"])

  // The new UI is served from both hosts (nextgen.* is the original preview
  // host; unifiedapp.* is where it now lives). Treat them identically.
  const NEXTGEN_HOSTS = ["nextgen.amplience.net", "unifiedapp.amplience.net"]
  const IS_NEXTGEN = NEXTGEN_HOSTS.includes(window.location.hostname)

  // Nextgen areas whose second path segment is a hub name.
  const NEXTGEN_HUB_AREAS = new Set(["content", "media", "flows", "reviews"])

  // Set on <html> by the Dashboard Home module while its dashboard shows:
  // the hub it's showing, whose URL (/<org>#...) has no hub in it. Absent
  // anywhere else, or with that module off.
  const CURRENT_HUB_ATTRIBUTE = "data-amplience-current-hub"

  /**
   * Work out the current hub's name.
   * Legacy: #!/hubname/ in the URL hash
   * Nextgen: /:orgName/:area/:hubName/... in the path, or on the Dashboard
   * Home page (no hub in its URL) the hub that module says it's showing
   * @returns {string|null} The hub name or null if not found
   */
  function getHubName() {
    if (IS_NEXTGEN) {
      const [, area, hubName] = window.location.pathname
        .split("/")
        .filter(Boolean)
      if (NEXTGEN_HUB_AREAS.has(area) && hubName) return hubName
      return document.documentElement.getAttribute(CURRENT_HUB_ATTRIBUTE)
    }

    const match = window.location.href.match(/\/[#!]+\/([^/]+)/)
    return match ? match[1] : null
  }

  function isExcludedHub(hubName) {
    return hubName ? EXCLUDED_HUBS.has(hubName) : false
  }

  /**
   * Attempt to fetch the user-friendly label for the current hub from the DOM.
   * @returns {string|null} The label or null if not found
   */
  function getHubLabelFromDom() {
    try {
      const elem = document.querySelector(
        "am-hub-selector md-menu > .md-button ng-transclude",
      )
      return elem?.innerText?.trim() || null
    } catch {
      return null
    }
  }

  function applyThemingSetting(enabled) {
    if (enabled) {
      document.documentElement.setAttribute("data-amplience-theming", "enabled")
      return
    }

    document.documentElement.removeAttribute("data-amplience-theming")
  }

  /*
   * Nextgen dark mode goes through Mantine's own data-mantine-color-scheme
   * attribute on <html> rather than the legacy .dark class.
   *
   * Mantine owns that attribute: it sets it from the user's preference on
   * load and whenever they change it. So dark hubs override it, and anything
   * else hands it back: nativeScheme tracks Mantine's latest value and is
   * restored when the hub isn't dark or theming is off. The observer also
   * re-asserts "dark" if Mantine writes after us (e.g. a late React mount).
   * If Mantine renames the attribute, hubs just stay on the native scheme.
   */
  const SCHEME_ATTR = "data-mantine-color-scheme"
  let forceDark = false
  let nativeScheme = null
  let lastWrittenScheme = null

  function syncColorScheme() {
    const html = document.documentElement
    const wanted = forceDark ? "dark" : nativeScheme

    if (wanted && html.getAttribute(SCHEME_ATTR) !== wanted) {
      lastWrittenScheme = wanted
      html.setAttribute(SCHEME_ATTR, wanted)
    }
  }

  if (IS_NEXTGEN) {
    nativeScheme = document.documentElement.getAttribute(SCHEME_ATTR)

    new MutationObserver(() => {
      const current = document.documentElement.getAttribute(SCHEME_ATTR)
      if (current === lastWrittenScheme) return

      // Mantine wrote it, so that's the user's own preference.
      nativeScheme = current
      lastWrittenScheme = null
      syncColorScheme()
    }).observe(document.documentElement, {
      attributes: true,
      attributeFilter: [SCHEME_ATTR],
    })
  }

  function applyDarkSetting(enabled) {
    if (IS_NEXTGEN) {
      forceDark = Boolean(enabled)
      syncColorScheme()
      return
    }

    document.documentElement.classList.toggle("dark", enabled)
  }

  function applyColorSetting(color) {
    document.documentElement.style.setProperty("--theme-color-rgb", color)
    const menuToggle = document.querySelector("ui-view")
    if (menuToggle) menuToggle.style.setProperty("--hub-row-color", color)
  }

  /*
   * New UI hub switcher: a coloured circle per hub, as in the classic UI.
   * Its options are Mantine Combobox options whose value attribute is the
   * hub key, so rather than patching rows as they render, this keeps one
   * generated stylesheet mapping each saved hub to its colour; the circles
   * themselves are drawn by theming.nextgen.css (gated on
   * data-amplience-theming). If the options lose that attribute, every hub
   * just gets the default blue circle.
   */
  const HUB_SWITCHER_STYLE_ID = "amplience-helper-hub-switcher-colors"

  function updateHubSwitcherColors(hubs) {
    let style = document.getElementById(HUB_SWITCHER_STYLE_ID)
    if (!style) {
      style = document.createElement("style")
      style.id = HUB_SWITCHER_STYLE_ID
      document.head.append(style)
    }

    style.textContent = Object.entries(hubs)
      .filter(
        ([hubName, hubTheme]) => hubTheme?.color && !isExcludedHub(hubName),
      )
      .map(
        ([hubName, hubTheme]) =>
          `[data-combobox-option][value=${CSS.escape(hubName)}] {` +
          ` --hub-row-color: rgb(${hubTheme.color});` +
          ` --hub-row-bg-color: ${hubTheme.isDark ? "#000" : "#fff"}; }`,
      )
      .join("\n")
  }

  /**
   * Apply the theme for the current hub.
   * If the hub doesn't exist, create it with default values.
   */
  function applyCurrentHubTheme() {
    if (!chrome.runtime?.id) return
    chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
      const hubName = getHubName()

      if (IS_NEXTGEN) updateHubSwitcherColors(settings.themingHubs || {})

      // Only apply theming if enabled
      applyThemingSetting(settings.themingEnabled)

      if (isExcludedHub(hubName)) {
        // Keep ignored routes out of stored per-hub theme state.
        const hubs = settings.themingHubs || {}
        if (hubs[hubName]) {
          delete hubs[hubName]
          chrome.storage.sync.set({ themingHubs: hubs })
        }

        applyDarkSetting(false)
        applyColorSetting(DEFAULT_HUB_THEME.color)
        return
      }

      // If no hub name detected or theming disabled, use defaults
      if (!hubName || !settings.themingEnabled) {
        applyDarkSetting(false)
        applyColorSetting(DEFAULT_HUB_THEME.color)
        return
      }

      const hubs = settings.themingHubs || {}
      let hubTheme = hubs[hubName]

      // If theme doesn't exist, create it with defaults
      if (!hubTheme) {
        hubTheme = { ...DEFAULT_HUB_THEME, label: hubName }
        hubs[hubName] = hubTheme
        chrome.storage.sync.set({ themingHubs: hubs })
      }

      // Apply the theme for this hub
      applyColorSetting(hubTheme.color)
      applyDarkSetting(hubTheme.isDark)

      // Attempt to fetch and update the user-friendly label
      const label = getHubLabelFromDom()
      if (label && (!hubTheme.label || hubTheme.label === hubName)) {
        hubTheme.label = label
        hubs[hubName] = hubTheme
        chrome.storage.sync.set({ themingHubs: hubs })
      }
    })
  }

  // Initial theme application
  applyCurrentHubTheme()

  // Listen for URL changes (for single-page app navigation), and for the
  // dashboard's hub changing (switching hub there doesn't change the URL).
  const currentLocation = () =>
    window.location.href +
    " " +
    (document.documentElement.getAttribute(CURRENT_HUB_ATTRIBUTE) || "")
  let previousLocation = currentLocation()
  const urlCheckInterval = setInterval(() => {
    if (!chrome.runtime?.id) {
      clearInterval(urlCheckInterval)
      return
    }
    if (currentLocation() !== previousLocation) {
      previousLocation = currentLocation()
      applyCurrentHubTheme()
    }
  }, 500)

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") {
      return
    }

    // Re-run the full resolve rather than patching pieces: on nextgen the
    // colour scheme lives outside our CSS gate, so turning theming off has
    // to actively hand it back to Mantine, which applyCurrentHubTheme does.
    if (changes.themingHubs || changes.themingEnabled) {
      applyCurrentHubTheme()
    }
  })
})()
