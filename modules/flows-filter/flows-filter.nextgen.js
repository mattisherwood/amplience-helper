// Flows Filter - new UI (nextgen.amplience.net / unifiedapp.amplience.net)
//
// Separate from flows-filter.js on purpose (same reasoning as
// hotkeys.nextgen.js): that file targets the classic Workforce app's DOM,
// whereas the new UI renders its own flow cards. The naming convention is
// parsed by parseFlowText() in utils.js, so both UIs read flows the same way.
//
// So far this decorates the grid-view cards on the flows listing:
//   - an owner badge at the card's top-right (see flows-filter.owners.js).
//     Clicking it opens a picker to change the owner; afterwards the app is
//     asked to refetch its flow list, so the card updates by itself.
//   - #tags move from the title/description into coloured tag chips
//
// React owns the title and description <p>s, so they're never edited. Each
// one is hidden and a copy with the cleaned-up text is shown after it. If
// React re-renders the original, its text no longer matches what the card
// was decorated from, and the card is simply decorated again.

;(function () {
  "use strict"

  const api = globalThis.AmplienceFlowsFilterApi
  const owners = globalThis.AmplienceFlowOwners
  if (!api || !owners) {
    console.error("[Amplience Helper] flows-filter.api.js/owners.js not loaded")
    return
  }

  const DEFAULT_SETTINGS = {
    flowFilter: true,
  }

  const ROOT_ATTRIBUTE = "data-flows-filter"
  const SOURCE_ATTRIBUTE = "data-ah-flow-source" // on cards we've decorated
  const ORIGINAL_ATTRIBUTE = "data-ah-flow-original" // on hidden React <p>s
  const INJECTED_CLASS = "ah-flow-injected" // on everything we add
  const SYNC_DEBOUNCE = 150

  /*
   * Each card in the flows grid. The flow-actions testid (on the card's "..."
   * menu) confirms it's a flow card rather than some other resource card,
   * and its suffix is the flow's ID. If either testid goes away, cards are
   * just left as stock Amplience.
   */
  const CARD_SELECTOR = '[data-testid="resource-card-shell"]'
  const FLOW_CARD_MARKER = '[data-testid^="flow-actions:"]'

  /*
   * The card's first Stack holds the title (inside a Group) and then the
   * description. The "Last run" text lives outside it, in the bottom section.
   */
  const TEXT_STACK_SELECTOR = ".mantine-Stack-root"

  let enabled = false
  let observer = null
  let syncTimeout = null

  // The signed-in user and the org's members, for resolving [user:] tags.
  // Loaded once per org; null while loading.
  let people = null
  let peopleOrg = null

  // /:org/flows/:hub is the listing; anything deeper is an editor, runs etc.
  function getListingOrg() {
    const [orgName, area, hubName, section] = window.location.pathname
      .split("/")
      .filter(Boolean)
    return area === "flows" && hubName && !section ? orgName : null
  }

  function loadPeople(orgName) {
    if (peopleOrg === orgName) return
    peopleOrg = orgName
    people = null

    api
      .getPeople({ orgName })
      .catch((error) => {
        // Badges fall back to initials and "?" for [user:] tags.
        console.warn("[Amplience Helper] Couldn't load org members", error)
        return { viewerId: "", members: new Map() }
      })
      .then((result) => {
        if (peopleOrg !== orgName) return // moved to another org meanwhile
        people = result
        scheduleSync()
      })
  }

  /* -------------------------------------------------------- decoration ---- */

  // Hides React's <p> and shows a copy with `text` instead. Cloning keeps
  // Mantine's classes and line clamping, so the copy looks identical.
  function replaceText(original, text) {
    if (!original || text === original.textContent.trim()) return

    const copy = original.cloneNode(false)
    copy.classList.add(INJECTED_CLASS)
    copy.textContent = text
    original.setAttribute(ORIGINAL_ATTRIBUTE, "")

    // A description that was only tags is hidden rather than left empty.
    if (text) original.after(copy)
  }

  function createTags(tags) {
    const container = document.createElement("div")
    container.className = `${INJECTED_CLASS} ah-flow-tags`

    for (const tag of tags) {
      const tagEl = document.createElement("span")
      tagEl.className = "ah-flow-tag"
      tagEl.textContent = `#${tag}`
      tagEl.style.backgroundColor = createHexColorFromString(tag, {
        shade: "dark",
      })
      container.appendChild(tagEl)
    }

    return container
  }

  function undecorateCard(card) {
    card.querySelectorAll(`.${INJECTED_CLASS}`).forEach((el) => el.remove())
    card
      .querySelectorAll(`[${ORIGINAL_ATTRIBUTE}]`)
      .forEach((el) => el.removeAttribute(ORIGINAL_ATTRIBUTE))
    card.removeAttribute(SOURCE_ATTRIBUTE)
  }

  function decorateCard(card, flowId) {
    const stack = card.querySelector(TEXT_STACK_SELECTOR)
    if (!stack) return

    const [titleP, descriptionP] = stack.querySelectorAll(
      `p:not(.${INJECTED_CLASS})`,
    )
    if (!titleP) return

    // Skip cards already decorated from this exact text (and people data),
    // so that our own DOM changes don't keep re-triggering work.
    const source = [
      people ? "people" : "loading",
      titleP.textContent,
      descriptionP?.textContent ?? "",
    ].join("\n")
    if (card.getAttribute(SOURCE_ATTRIBUTE) === source) return

    undecorateCard(card)

    const flow = parseFlowText(titleP.textContent, descriptionP?.textContent)

    replaceText(titleP, flow.title)
    replaceText(descriptionP, flow.description)

    card.appendChild(
      owners.createOwnerBadge({
        className: `${INJECTED_CLASS} ah-flow-author-badge`,
        flowId,
        flow,
        people,
        onChange: api.refreshFlowList,
      }),
    )
    if (flow.tags.length) stack.appendChild(createTags(flow.tags))

    card.setAttribute(SOURCE_ATTRIBUTE, source)
  }

  /* -------------------------------------------------------------- sync ---- */

  function sync() {
    syncTimeout = null
    const orgName = enabled && getListingOrg()
    if (!orgName) return

    loadPeople(orgName)

    for (const card of document.querySelectorAll(CARD_SELECTOR)) {
      const marker = card.querySelector(FLOW_CARD_MARKER)
      if (!marker) continue

      // One odd card shouldn't stop the rest being decorated.
      try {
        const flowId = marker.dataset.testid.slice("flow-actions:".length)
        decorateCard(card, flowId)
      } catch (error) {
        console.warn("[Amplience Helper] Couldn't decorate flow card", error)
      }
    }
  }

  function scheduleSync() {
    if (syncTimeout) return
    syncTimeout = setTimeout(sync, SYNC_DEBOUNCE)
  }

  /* --------------------------------------------------------- lifecycle ---- */

  function start() {
    if (enabled) return
    enabled = true
    document.documentElement.setAttribute(ROOT_ATTRIBUTE, "enabled")

    // Catches late-rendered cards, route changes (the listing re-renders),
    // and React updating a card's text in place (characterData).
    observer = new MutationObserver(scheduleSync)
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    })

    sync()
  }

  function stop() {
    if (!enabled) return
    enabled = false
    document.documentElement.removeAttribute(ROOT_ATTRIBUTE)

    observer?.disconnect()
    observer = null
    clearTimeout(syncTimeout)
    syncTimeout = null
    owners.closePicker()

    document
      .querySelectorAll(`[${SOURCE_ATTRIBUTE}]`)
      .forEach((card) => undecorateCard(card))
  }

  chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
    if (settings.flowFilter) start()
  })

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync" || !changes.flowFilter) return

    if (changes.flowFilter.newValue) {
      start()
    } else {
      stop()
    }
  })
})()
