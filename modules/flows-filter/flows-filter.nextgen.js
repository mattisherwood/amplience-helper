// Flows Filter - new UI (nextgen.amplience.net / unifiedapp.amplience.net)
//
// Separate from flows-filter.js on purpose (same reasoning as
// hotkeys.nextgen.js): that file targets the classic Workforce app's DOM,
// whereas the new UI renders its own flow cards. The naming convention
// ("[AB]" author initials, "#tags") is parsed by parseFlowText() in utils.js,
// so both UIs read flow names the same way.
//
// So far this only decorates the grid-view cards on the flows listing:
//   - the author's initials (or "Org") move from the title into a round
//     badge at the card's top-right
//   - #tags move from the title/description into coloured tag chips
//
// React owns the title and description <p>s, so they're never edited. Each
// one is hidden and a copy with the cleaned-up text is shown after it. If
// React re-renders the original, its text no longer matches what the card
// was decorated from, and the card is simply decorated again.

;(function () {
  "use strict"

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
   * menu) confirms it's a flow card rather than some other resource card. If
   * either testid goes away, cards are just left as stock Amplience.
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

  // /:org/flows/:hub is the listing; anything deeper is an editor, runs etc.
  function isFlowsListing() {
    const [, area, hubName, section] = window.location.pathname
      .split("/")
      .filter(Boolean)
    return area === "flows" && Boolean(hubName) && !section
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

  function createAuthorBadge(author) {
    const badge = document.createElement("div")
    badge.className = `${INJECTED_CLASS} ah-flow-author-badge`
    badge.textContent = author
    badge.style.backgroundColor = createHexColorFromString(author, {
      shade: "light",
      threshold: 200,
    })
    return badge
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

  function decorateCard(card) {
    const stack = card.querySelector(TEXT_STACK_SELECTOR)
    if (!stack) return

    const [titleP, descriptionP] = stack.querySelectorAll(
      `p:not(.${INJECTED_CLASS})`,
    )
    if (!titleP) return

    // Skip cards that are already decorated from this exact text, so that
    // our own DOM changes don't keep re-triggering work.
    const source = `${titleP.textContent}\n${descriptionP?.textContent ?? ""}`
    if (card.getAttribute(SOURCE_ATTRIBUTE) === source) return

    undecorateCard(card)

    const { author, title, description, tags } = parseFlowText(
      titleP.textContent,
      descriptionP?.textContent,
    )

    replaceText(titleP, title)
    replaceText(descriptionP, description)

    if (author) card.appendChild(createAuthorBadge(author))
    if (tags.length) stack.appendChild(createTags(tags))

    card.setAttribute(SOURCE_ATTRIBUTE, source)
  }

  /* -------------------------------------------------------------- sync ---- */

  function sync() {
    syncTimeout = null
    if (!enabled || !isFlowsListing()) return

    for (const card of document.querySelectorAll(CARD_SELECTOR)) {
      if (!card.querySelector(FLOW_CARD_MARKER)) continue

      // One odd card shouldn't stop the rest being decorated.
      try {
        decorateCard(card)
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
