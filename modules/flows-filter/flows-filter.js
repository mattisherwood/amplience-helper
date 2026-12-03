;(function () {
  "use strict"

  const DEFAULT_SETTINGS = {
    flowFilter: true,
    myFlowsOnly: false,
    tableViewEnabled: false,
  }

  let flowFilterEnabled = false
  let myFlowsOnlyEnabled = false
  let tableViewEnabled = false
  let resolvedUsername = ""
  let initials = ""
  let usernameLookupInFlight = false
  let initialsWaitAttempts = 0

  const api = globalThis.AmplienceFlowsFilterApi
  const owners = globalThis.AmplienceFlowOwners

  // The signed-in user and the org's members, for resolving [user:] tags
  // (see flows-filter.owners.js). Loaded once per hub.
  let people = null
  let peopleHub = null
  let peoplePromise = null

  const MAX_INITIALS_WAIT_ATTEMPTS = 20
  const INITIALS_WAIT_RETRY_INTERVAL = 250
  const TABLE_VIEW_HEADER_ID = "flow-table-header"

  function createTableViewHeaderElement() {
    const header = document.createElement("header")
    header.id = TABLE_VIEW_HEADER_ID

    const columns = ["Last Run", "Name", "Description", "Author", "Tags", ""]

    columns.forEach((column) => {
      const columnEl = document.createElement("div")
      columnEl.textContent = column
      header.appendChild(columnEl)
    })

    return header
  }

  function syncTableViewHeader(contentContainer, tableViewIsEnabled) {
    if (!contentContainer) {
      return
    }

    const existingHeader = contentContainer.querySelector(
      `:scope > #${TABLE_VIEW_HEADER_ID}`,
    )

    if (!tableViewIsEnabled) {
      if (existingHeader) {
        existingHeader.remove()
      }
      return
    }

    if (!existingHeader) {
      const header = createTableViewHeaderElement()
      contentContainer.insertAdjacentElement("afterbegin", header)
      return
    }

    if (contentContainer.firstElementChild !== existingHeader) {
      contentContainer.insertBefore(existingHeader, contentContainer.firstChild)
    }
  }

  // Classic flow URLs: /content-studio/<hub's GraphQL ID>/content-flows
  function loadPeople() {
    const hubId = decodeURIComponent(window.location.pathname.split("/")[2])
    if (peopleHub !== hubId) {
      peopleHub = hubId
      peoplePromise = api.getPeople({ hubId }).catch((error) => {
        // Badges fall back to initials and "?" for [user:] tags.
        console.warn("[Amplience Helper] Couldn't load org members", error)
        return { viewerId: "", members: new Map() }
      })
    }
    return peoplePromise
  }

  // Each card's testid carries its flow's ID: workflow-card-<id>. Without it
  // the badge still shows, but saving a new owner fails with a message.
  function getFlowId(flow) {
    const card = flow.querySelector('[data-testid^="workflow-card-"]')
    return card ? card.dataset.testid.slice("workflow-card-".length) : ""
  }

  function isFlowCardElement(element) {
    return (
      element.id !== "flow-archived-section" &&
      element.id !== TABLE_VIEW_HEADER_ID
    )
  }

  /**
   * Structural hooks for a single flow card.
   *
   * Amplience has reshaped this markup several times (see CHANGELOG), so
   * nothing here walks fixed child indexes. Everything is derived from the
   * title <p> - the one node this module genuinely needs - and every part is
   * optional: if a lookup fails we skip the badge/tag injection rather than
   * throwing and taking the whole filter down with it.
   *
   * Markup as of 2026-08 (Amplience class names are hashed, so the only class
   * relied on is Mantine's stable `mantine-*` naming):
   *
   *   div.flow-card                 flow list item
   *   └ div                         card surface
   *     └ div          [body]       fixed-height row: meta + content
   *       ├ div        [meta]       "Last run ..." / "New" chip
   *       └ div        [content]    column: stage + actions
   *         ├ div      [stage]      title + description  <- badge & tags go here
   *         └ div      [actions]    enable toggle + Run button
   *
   * Each part is stamped with `data-flow-part="..."` so the stylesheets can
   * target it by role rather than by nesting depth - a class would be at risk
   * of being overwritten when React re-renders the card.
   */
  const FLOW_PART_ATTRIBUTE = "data-flow-part"

  function getFlowCardParts(flow) {
    const titleEl = flow.querySelector("p")
    if (!titleEl) {
      return null
    }

    // Mantine's Stack wraps the title and description. Fall back to walking up
    // two levels (p -> span -> stage) should that class ever disappear.
    const stage =
      titleEl.closest(".mantine-Stack-root") ||
      titleEl.parentElement?.parentElement ||
      titleEl.parentElement

    if (!stage || stage === flow || !flow.contains(stage)) {
      return null
    }

    const content = stage.parentElement === flow ? null : stage.parentElement
    const body =
      content && content.parentElement !== flow ? content.parentElement : null

    // Popover dropdowns are Group-like siblings, so exclude them when looking
    // for the meta and action chips.
    const groupSelector =
      ":scope > .mantine-Group-root:not(.mantine-Popover-dropdown)"

    return {
      body,
      meta: body ? body.querySelector(groupSelector) : null,
      content,
      stage,
      actions: content ? content.querySelector(groupSelector) : null,
    }
  }

  /**
   * Stamps `data-flow-part` on whichever card parts could be located and
   * returns the stage element (or null if the card can't be decorated).
   */
  function tagFlowCardParts(flow) {
    const parts = getFlowCardParts(flow)
    if (!parts) {
      return null
    }

    Object.entries(parts).forEach(([part, element]) => {
      if (element) {
        element.setAttribute(FLOW_PART_ATTRIBUTE, part)
      }
    })

    return parts.stage
  }

  function removeFlowsFilter() {
    const wrapper = document.querySelector("#flow-filter-wrapper")
    if (wrapper) {
      wrapper.remove()
    }

    const archivedSectionEl = document.querySelector("#flow-archived-section")
    if (archivedSectionEl) {
      const archivedContainerEl = archivedSectionEl.querySelector(
        "#flow-archived-container",
      )
      const contentContainerEl = archivedSectionEl.parentElement
      if (archivedContainerEl && contentContainerEl) {
        while (archivedContainerEl.firstChild) {
          contentContainerEl.insertBefore(
            archivedContainerEl.firstChild,
            archivedSectionEl,
          )
        }
      }
      archivedSectionEl.remove()
    }

    const tableViewHeader = document.querySelector(`#${TABLE_VIEW_HEADER_ID}`)
    if (tableViewHeader) {
      tableViewHeader.remove()
    }

    const viewToggleContainer = document.querySelector(
      ".flow-filter-view-toggle",
    )
    if (viewToggleContainer) {
      viewToggleContainer.remove()
    }

    const hiddenElements = document.querySelectorAll(
      '[data-visibility="hidden"]',
    )
    hiddenElements.forEach((element) =>
      element.removeAttribute("data-visibility"),
    )
  }

  function applyFlowTextareaPlaceholder() {
    const textarea = document.querySelector(
      '[data-testid="content-form:textarea"]',
    )
    if (!textarea) {
      return false
    }

    textarea.setAttribute(
      "placeholder",
      "e.g. Flow title #tag1 #tag2 [AUTHOR INITIALS]",
    )
    return true
  }

  function watchForFlowTextarea() {
    if (applyFlowTextareaPlaceholder()) {
      return
    }

    const modalObserver = new MutationObserver((_, observer) => {
      if (!applyFlowTextareaPlaceholder()) {
        return
      }

      observer.disconnect()
    })

    modalObserver.observe(document.body, {
      childList: true,
      subtree: true,
    })
  }

  function bindCreateFlowButton() {
    const createNewButton = document.querySelector(
      '[data-testid="add-content-flow"]',
    )
    if (!createNewButton || createNewButton.dataset.flowPlaceholderBound) {
      return
    }

    createNewButton.dataset.flowPlaceholderBound = "true"
    createNewButton.addEventListener("click", watchForFlowTextarea)
  }

  async function injectFlowsFilter() {
    if (!resolvedUsername && !usernameLookupInFlight) {
      usernameLookupInFlight = true
      try {
        const username = await getUsername()
        if (username) {
          resolvedUsername = username
          initials = username
            .split(" ")
            .map((n) => n[0])
            .join("")
          initialsWaitAttempts = 0
        } else {
          console.error("Could not resolve username")
        }
      } catch (error) {
        console.error("Error resolving username:", error)
      } finally {
        usernameLookupInFlight = false
      }
    }

    if (!initials) {
      if (initialsWaitAttempts < MAX_INITIALS_WAIT_ATTEMPTS) {
        initialsWaitAttempts += 1
        window.setTimeout(() => {
          if (flowFilterEnabled) {
            injectFlowsFilter()
          }
        }, INITIALS_WAIT_RETRY_INTERVAL)
      }
      return
    }

    // Before the panel check: concurrent calls all wait here, then the first
    // injects and the rest find #flow-filter and stop.
    people = await loadPeople()

    const flowsPanel = document.querySelector(
      '[id^="mantine-"][id$="-panel-flows"]',
    )
    if (!flowsPanel) {
      return
    }

    bindCreateFlowButton()

    if (flowsPanel.querySelector("#flow-filter")) {
      return
    }

    const wrapper = document.createElement("div")
    wrapper.id = "flow-filter-wrapper"

    const searchInput = document.createElement("input")
    searchInput.className = "mantine-Input-input mantine-Select-input"
    searchInput.setAttribute("data-variant", "default")
    searchInput.setAttribute("tabindex", "0")
    searchInput.setAttribute("placeholder", "Filter Flows")
    searchInput.setAttribute("autocomplete", "off")
    searchInput.setAttribute("aria-invalid", "false")
    searchInput.id = "flow-filter"
    searchInput.value = ""

    const clearButton = document.createElement("button")
    clearButton.className = "flow-filter-clear"
    clearButton.innerHTML = "×"
    clearButton.setAttribute("type", "button")
    clearButton.setAttribute("aria-label", "Clear filter")

    const mineFilterWrapper = document.createElement("label")
    mineFilterWrapper.className = "flow-filter-mine-toggle"

    const mineFilterLabel = document.createElement("span")
    mineFilterLabel.className = "flow-filter-mine-label"
    mineFilterLabel.textContent = "My flows"

    const mineFilterInput = document.createElement("input")
    mineFilterInput.type = "checkbox"
    mineFilterInput.className = "flow-filter-mine-input"
    mineFilterInput.checked = myFlowsOnlyEnabled
    mineFilterInput.setAttribute("aria-label", "Only show my flows")

    const mineFilterSlider = document.createElement("span")
    mineFilterSlider.className = "flow-filter-mine-slider"

    mineFilterWrapper.appendChild(mineFilterLabel)
    mineFilterWrapper.appendChild(mineFilterInput)
    mineFilterWrapper.appendChild(mineFilterSlider)

    const searchWrapper = document.createElement("div")
    searchWrapper.className = "flow-filter-search-wrapper"
    searchWrapper.appendChild(searchInput)
    searchWrapper.appendChild(clearButton)

    const viewToggleContainer = document.createElement("div")
    viewToggleContainer.className = "flow-filter-view-toggle"

    const gridViewButton = document.createElement("button")
    gridViewButton.className = "flow-filter-view-button is-active"
    gridViewButton.type = "button"
    gridViewButton.setAttribute("title", "Grid")
    gridViewButton.setAttribute("aria-label", "Grid view")

    const gridIcon = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    )
    gridIcon.setAttribute("viewBox", "0 0 24 24")
    gridIcon.setAttribute("width", "16")
    gridIcon.setAttribute("height", "16")
    gridIcon.setAttribute("fill", "currentColor")
    gridIcon.innerHTML =
      '<rect x="3" y="3" width="8" height="8"/><rect x="13" y="3" width="8" height="8"/><rect x="3" y="13" width="8" height="8"/><rect x="13" y="13" width="8" height="8"/>'
    gridViewButton.appendChild(gridIcon)

    const listViewButton = document.createElement("button")
    listViewButton.className = "flow-filter-view-button"
    listViewButton.type = "button"
    listViewButton.setAttribute("title", "List")
    listViewButton.setAttribute("aria-label", "List view")

    const listIcon = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    )
    listIcon.setAttribute("viewBox", "0 0 24 24")
    listIcon.setAttribute("width", "16")
    listIcon.setAttribute("height", "16")
    listIcon.setAttribute("fill", "currentColor")
    listIcon.innerHTML =
      '<line x1="3" y1="5" x2="21" y2="5" stroke="currentColor" stroke-width="2"/><line x1="3" y1="12" x2="21" y2="12" stroke="currentColor" stroke-width="2"/><line x1="3" y1="19" x2="21" y2="19" stroke="currentColor" stroke-width="2"/>'
    listViewButton.appendChild(listIcon)

    viewToggleContainer.appendChild(gridViewButton)
    viewToggleContainer.appendChild(listViewButton)

    const tagFilters = document.createElement("div")
    tagFilters.className = "flow-filter-tag-filters"

    wrapper.appendChild(searchWrapper)
    wrapper.appendChild(mineFilterWrapper)
    wrapper.appendChild(tagFilters)
    flowsPanel.insertAdjacentElement("afterbegin", wrapper)
    flowsPanel.insertAdjacentElement("afterbegin", viewToggleContainer)

    const contentContainer = wrapper.nextElementSibling
    if (!contentContainer) {
      return
    }

    gridViewButton.addEventListener("click", () => {
      contentContainer.classList.remove("table-view")
      syncTableViewHeader(contentContainer, false)
      gridViewButton.classList.add("is-active")
      listViewButton.classList.remove("is-active")
      tableViewEnabled = false
      chrome.storage.sync.set({ tableViewEnabled: false })
    })

    listViewButton.addEventListener("click", () => {
      contentContainer.classList.add("table-view")
      syncTableViewHeader(contentContainer, true)
      listViewButton.classList.add("is-active")
      gridViewButton.classList.remove("is-active")
      tableViewEnabled = true
      chrome.storage.sync.set({ tableViewEnabled: true })
    })

    if (tableViewEnabled) {
      contentContainer.classList.add("table-view")
      gridViewButton.classList.remove("is-active")
      listViewButton.classList.add("is-active")
    }

    syncTableViewHeader(contentContainer, tableViewEnabled)

    let archivedSection = null
    let archivedContainer = null

    function setupArchivedSection() {
      archivedSection = document.createElement("div")
      archivedSection.id = "flow-archived-section"

      const archivedToggleLabel = document.createElement("span")
      archivedToggleLabel.textContent = "View Archived"

      const archivedToggle = document.createElement("button")
      archivedToggle.id = "flow-archived-toggle"
      archivedToggle.type = "button"
      archivedToggle.setAttribute("aria-expanded", "false")
      archivedToggle.appendChild(archivedToggleLabel)

      archivedContainer = document.createElement("div")
      archivedContainer.id = "flow-archived-container"
      archivedContainer.style.display = "none"

      archivedToggle.addEventListener("click", () => {
        const isExpanded = archivedContainer.style.display !== "none"
        archivedContainer.style.display = isExpanded ? "none" : "grid"
        archivedToggle.classList.toggle("is-expanded", !isExpanded)
        archivedToggle.setAttribute("aria-expanded", String(!isExpanded))
        archivedToggleLabel.textContent = isExpanded
          ? "View Archived"
          : "Hide Archived"
      })

      archivedSection.appendChild(archivedToggle)
      archivedSection.appendChild(archivedContainer)
    }

    setupArchivedSection()

    const selectedTags = new Set()

    // Author/tag parsing is shared with the new UI - see parseFlowText() in
    // utils.js. Archiving is a classic-only feature, so it's handled here.
    const ARCHIVED_PATTERN = /\s*\(Archived\)\s*/gi

    function parseFlowData(flowElement) {
      const [titleParagraph, descriptionParagraph] =
        flowElement.querySelectorAll("p")
      if (!titleParagraph) return

      const flowData = parseFlowText(
        titleParagraph.textContent,
        descriptionParagraph ? descriptionParagraph.textContent : "",
      )

      return {
        ...flowData,
        title: flowData.title.replace(ARCHIVED_PATTERN, " ").trim(),
        isArchived: /\(Archived\)/i.test(titleParagraph.textContent),
      }
    }

    const MAX_PARSE_ATTEMPTS = 20
    const PARSE_RETRY_INTERVAL = 250

    function decorateFlow(flow) {
      const flowData = parseFlowData(flow)
      if (!flowData) {
        return
      }

      const { author, title, description, tags, isArchived } = flowData
      const isMine = owners.isMine(flowData, people, initials)

      flow.dataset.flowAuthor = author
      flow.dataset.flowTags = tags.join("|")
      flow.dataset.flowTitle = title
      flow.dataset.isMine = isMine
      flow.dataset.isArchived = isArchived

      flow.classList.add("flow-card")
      flow.dataset.flowParsed = "true"

      // Where the author badge and tags get injected. Null if Amplience has
      // changed the card markup again - filtering still works, the card just
      // isn't decorated.
      const stage = tagFlowCardParts(flow)

      // The owner badge, which opens the owner picker
      if (stage) {
        stage.appendChild(
          owners.createOwnerBadge({
            className: "author-badge",
            flowId: getFlowId(flow),
            flow: flowData,
            people,
            onChange: (updated) => redecorateFlow(flow, updated),
            initials,
          }),
        )
      }

      // Append the tags
      if (stage && tags.length) {
        const tagsContainer = document.createElement("div")
        tagsContainer.className = "tags"
        tags.forEach((tag) => {
          const tagColor = createHexColorFromString(tag, { shade: "dark" })
          const tagEl = document.createElement("div")
          tagEl.className = "tag"
          tagEl.textContent = `#${tag}`
          tagEl.style.backgroundColor = tagColor
          tagsContainer.appendChild(tagEl)
        })
        stage.appendChild(tagsContainer)
      }

      // Replace the content of the first p element with the title only (essentially removing the author and tags)
      const p = flow.querySelector("p")
      if (p && title) {
        p.textContent = title
      }

      const descriptionP = flow.querySelectorAll("p")[1]
      if (descriptionP) {
        descriptionP.textContent = description
      }
    }

    // After an owner change: the app won't re-render the card (this module
    // has already replaced its text), so put the saved label/description
    // back in and decorate the card again.
    function redecorateFlow(flow, { label, description }) {
      flow.querySelectorAll(".author-badge, .tags").forEach((el) => el.remove())

      const [titleP, descriptionP] = flow.querySelectorAll("p")
      if (titleP) titleP.textContent = label
      if (descriptionP) descriptionP.textContent = description

      decorateFlow(flow)
      applyFilters()
    }

    function redistributeArchivedFlows() {
      const toArchive = Array.from(contentContainer.children).filter(
        (child) =>
          isFlowCardElement(child) && child.dataset.isArchived === "true",
      )
      toArchive.forEach((child) => archivedContainer.appendChild(child))

      // Always re-append so the section stays at the end of the flow list
      contentContainer.appendChild(archivedSection)
      archivedSection.hidden = archivedContainer.children.length === 0
    }

    function parseAndDecorateFlows(attempt = 0) {
      const unparsed = Array.from(contentContainer.children).filter(
        (child) => isFlowCardElement(child) && !child.dataset.flowParsed,
      )
      const ready = unparsed.filter((flow) => flow.querySelector("p"))

      if (ready.length === 0) {
        if (attempt < MAX_PARSE_ATTEMPTS) {
          setTimeout(
            () => parseAndDecorateFlows(attempt + 1),
            PARSE_RETRY_INTERVAL,
          )
        }
        return
      }

      ready.forEach((flow) => {
        try {
          decorateFlow(flow)
        } catch (error) {
          // A core-product DOM change shouldn't take the whole list down: mark
          // the card handled, leave it as stock Amplience, and carry on.
          flow.dataset.flowParsed = "true"
          console.warn(
            "Amplience Helper: could not decorate a flow card",
            error,
          )
        }
      })
      redistributeArchivedFlows()
      applyFilters()
    }

    parseAndDecorateFlows()

    function getFlowTags(flowElement) {
      const flowTags = flowElement.dataset.flowTags || ""
      return flowTags ? flowTags.split("|").filter(Boolean) : []
    }

    function renderTagFilters(tags) {
      const tagsToRender = Array.from(new Set([...tags, ...selectedTags])).sort(
        (a, b) => a.localeCompare(b),
      )

      tagFilters.innerHTML = ""
      tagFilters.hidden = tagsToRender.length === 0

      for (const tag of tagsToRender) {
        const tagButton = document.createElement("button")
        tagButton.type = "button"
        tagButton.className = "flow-filter-tag-chip"
        tagButton.textContent = `#${tag}`
        tagButton.dataset.tag = tag
        tagButton.style.setProperty(
          "--tag-color",
          createHexColorFromString(tag, { shade: "dark" }),
        )

        if (selectedTags.has(tag)) {
          tagButton.classList.add("is-selected")
        }

        tagButton.addEventListener("click", () => {
          if (selectedTags.has(tag)) {
            selectedTags.delete(tag)
          } else {
            selectedTags.add(tag)
          }

          applyFilters()
        })

        tagFilters.appendChild(tagButton)
      }
    }

    function highlightText(element, phrase) {
      // Walk text nodes and wrap matches in a highlight span
      const walker = document.createTreeWalker(
        element,
        NodeFilter.SHOW_TEXT,
        null,
      )
      const nodes = []
      let node
      while ((node = walker.nextNode())) {
        nodes.push(node)
      }

      for (const textNode of nodes) {
        const parent = textNode.parentNode
        if (!parent || parent.classList.contains("flow-search-highlight")) {
          continue
        }
        const text = textNode.nodeValue
        const lowerText = text.toLowerCase()
        const idx = lowerText.indexOf(phrase)
        if (idx === -1) continue

        const before = document.createTextNode(text.slice(0, idx))
        const mark = document.createElement("span")
        mark.className = "flow-search-highlight"
        mark.textContent = text.slice(idx, idx + phrase.length)
        const after = document.createTextNode(text.slice(idx + phrase.length))

        parent.insertBefore(before, textNode)
        parent.insertBefore(mark, textNode)
        parent.insertBefore(after, textNode)
        parent.removeChild(textNode)
      }
    }

    function removeHighlights(element) {
      const marks = element.querySelectorAll(".flow-search-highlight")
      for (const mark of marks) {
        const parent = mark.parentNode
        parent.replaceChild(document.createTextNode(mark.textContent), mark)
        parent.normalize()
      }
    }

    // Limits search matching and highlighting to the title and description, so
    // "run" doesn't match every card via its "Last run" chip. Falls back to the
    // whole card if the stage couldn't be located.
    function getSearchScopeElement(flowElement) {
      return (
        flowElement.querySelector(`[${FLOW_PART_ATTRIBUTE}="stage"]`) ||
        flowElement
      )
    }

    function applyFilters() {
      const filterValue = searchInput.value.toLowerCase().trim()
      const onlyMine = mineFilterInput.checked
      const children = Array.from(contentContainer.children).filter((c) =>
        isFlowCardElement(c),
      )
      const archivedChildren = Array.from(archivedContainer.children)
      const availableTags = new Set()

      for (const child of [...children, ...archivedChildren]) {
        const searchScope = getSearchScopeElement(child)
        const text = searchScope.textContent.toLowerCase()
        const matchesSearch = !filterValue || text.includes(filterValue)
        const isMine = child.dataset.isMine === "true"
        const isOrg = child.dataset.flowAuthor === "Org"
        const matchesMine = !onlyMine || isMine || isOrg

        if (matchesSearch && matchesMine) {
          for (const tag of getFlowTags(child)) {
            availableTags.add(tag)
          }
        }
      }

      renderTagFilters(availableTags)

      for (const child of [...children, ...archivedChildren]) {
        const searchScope = getSearchScopeElement(child)
        const text = searchScope.textContent.toLowerCase()
        const matchesSearch = !filterValue || text.includes(filterValue)
        const isMine = child.dataset.isMine === "true"
        const isOrg = child.dataset.flowAuthor === "Org"
        const matchesMine = !onlyMine || isMine || isOrg
        const flowTags = getFlowTags(child)
        const matchesTags =
          selectedTags.size === 0 ||
          flowTags.some((tag) => selectedTags.has(tag))

        if (matchesSearch && matchesMine && matchesTags) {
          child.removeAttribute("data-visibility")
        } else {
          child.setAttribute("data-visibility", "hidden")
        }

        removeHighlights(child)
        if (filterValue && matchesSearch && matchesMine && matchesTags) {
          highlightText(searchScope, filterValue)
        }
      }
    }

    function updateClearButton() {
      if (searchInput.value.trim()) {
        clearButton.classList.add("visible")
        return
      }

      clearButton.classList.remove("visible")
    }

    clearButton.addEventListener("click", () => {
      searchInput.value = ""
      updateClearButton()
      applyFilters()
    })

    let debounceTimer
    searchInput.addEventListener("input", () => {
      updateClearButton()
      clearTimeout(debounceTimer)
      debounceTimer = window.setTimeout(() => {
        applyFilters()
      }, 100)
    })

    mineFilterInput.addEventListener("change", () => {
      myFlowsOnlyEnabled = mineFilterInput.checked
      chrome.storage.sync.set({ myFlowsOnly: myFlowsOnlyEnabled })
      applyFilters()
    })

    updateClearButton()
  }

  function applyFlowFilterSetting(enabled) {
    if (enabled) {
      document.documentElement.setAttribute("data-flows-filter", "enabled")
    } else {
      document.documentElement.removeAttribute("data-flows-filter")
    }

    if (!enabled) {
      removeFlowsFilter()
      return
    }

    injectFlowsFilter()
  }

  function setupFlowsPanelObserver() {
    const observer = new MutationObserver(() => {
      if (!flowFilterEnabled) {
        return
      }

      injectFlowsFilter()
    })

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    })
  }

  chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
    flowFilterEnabled = Boolean(settings.flowFilter)
    myFlowsOnlyEnabled = Boolean(settings.myFlowsOnly)
    tableViewEnabled = Boolean(settings.tableViewEnabled)
    applyFlowFilterSetting(flowFilterEnabled)
  })

  setupFlowsPanelObserver()

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") {
      return
    }

    if (changes.flowFilter) {
      flowFilterEnabled = Boolean(changes.flowFilter.newValue)
      applyFlowFilterSetting(flowFilterEnabled)
    }

    if (changes.myFlowsOnly) {
      myFlowsOnlyEnabled = Boolean(changes.myFlowsOnly.newValue)

      const mineFilterInput = document.querySelector(".flow-filter-mine-input")
      if (mineFilterInput) {
        mineFilterInput.checked = myFlowsOnlyEnabled
        mineFilterInput.dispatchEvent(new Event("change"))
      }
    }

    if (changes.tableViewEnabled) {
      tableViewEnabled = Boolean(changes.tableViewEnabled.newValue)

      const flowsPanel = document.querySelector(
        '[id^="mantine-"][id$="-panel-flows"]',
      )
      const filterWrapper = flowsPanel?.querySelector("#flow-filter-wrapper")
      const contentContainer = filterWrapper?.nextElementSibling
      const gridViewButton = document.querySelector(
        ".flow-filter-view-button:first-child",
      )
      const listViewButton = document.querySelector(
        ".flow-filter-view-button:last-child",
      )

      if (contentContainer && gridViewButton && listViewButton) {
        if (tableViewEnabled) {
          contentContainer.classList.add("table-view")
          syncTableViewHeader(contentContainer, true)
          gridViewButton.classList.remove("is-active")
          listViewButton.classList.add("is-active")
        } else {
          contentContainer.classList.remove("table-view")
          syncTableViewHeader(contentContainer, false)
          gridViewButton.classList.add("is-active")
          listViewButton.classList.remove("is-active")
        }
      }
    }
  })
})()
