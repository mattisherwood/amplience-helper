// Dashboard Home - the classic dashboard's panels (new UI only)
//
// The classic dashboard's other panels, rebuilt for the new UI. Assigned
// content and Recently edited sit above the content report on the Content
// sub-tab; Scheduling and Updates from Amplience sit on the Summary sub-tab:
//
//  - Assigned content: active items assigned to you (or another assignee),
//    newest first, filterable by repository, assignee and status.
//  - Recently edited: the hub's most recently modified items and who edited
//    them. (The classic "Recent activity" was a per-browser list of items you
//    had opened there, kept in its own local storage, so it can't carry over;
//    its Editions tab is covered by Scheduling.)
//  - Scheduling: upcoming, current and past editions. The new UI has no
//    planning pages yet, so editions open in the classic app (new tab).
//  - Updates from Amplience: the product announcements feed the classic
//    dashboard shows (public Content Delivery content, fetched without a token).
//
// API calls go through AmplienceDashboardHomeHost (dashboard-home.host.js) with
// the signed-in user's token; ids are named with the lookups the content report
// already loaded (dashboard-home.content.js).
//
// UX changes from the classic panels: filters are inline dropdowns that apply
// at once (no filter dialog + Apply); lists grow with "Show more" instead of a
// page-size picker; status pills show their full name; rows are links (so they
// work with middle-click / open in new tab).
//
// Exposed as globalThis.AmplienceDashboardHomePanels:
//  - render(container, hub, lookups): Assigned content + Recently edited
//  - scheduling(hub), updates(): those panels, each returned as an element
//  - skeleton(width, className), skeletonCard(title): loading placeholders,
//    shared with the summary and content scripts so they all look alike
//  - appLink(href, text, className), clickableRow(item, link): in-app links
//    and whole-row click areas, shared with the summary script
//  - card, tabBar, pagedList, row, timeAgo, statusIcon: the panels' building
//    blocks, shared with the assets and automation scripts so theirs match

;(function () {
  "use strict"

  if (globalThis.AmplienceDashboardHomePanels) {
    return
  }

  const PAGE = 5
  const MAX_ROWS = 50
  const ANNOUNCEMENTS_URL =
    "https://ampproduct-doc.cdn.content.amplience.net/content/key/announcements?depth=all&format=inlined"
  const CLASSIC_APP = "https://app.amplience.net/content/#!/"
  // Status icons, drawn here as simple 24x24 SVGs (no dependency on the
  // classic app's asset URLs). Each part: [path, fill, stroke, dashed].
  const SVG_NS = "http://www.w3.org/2000/svg"
  const GREEN = "#6cc04a"
  const GREY = "#a9b3c1"
  const CLOUD = "M7 18.5h10.5a4 4 0 0 0 .4-7.98A6 6 0 0 0 6.3 9.6 4.5 4.5 0 0 0 7 18.5z"
  const CIRCLE = "M12 4a8 8 0 1 1 0 16a8 8 0 1 1 0-16z"
  const TICK = "M9.5 13.5l2 2 3.5-3.5"
  const CLOCK = (colour) => [[CIRCLE, "none", colour], ["M12 8v4l2.5 1.5", "none", colour]]
  const ICONS = {
    // Content items: publishingStatus
    LATEST: { label: "Published (latest version)", parts: [[CLOUD, GREEN, GREEN], [TICK, "none", "#fff"]] },
    EARLIER: { label: "Published (earlier version)", parts: [[CLOUD, "none", GREEN]] },
    NONE: { label: "Not published", parts: [[CIRCLE, "none", GREY, true]] },
    // Editions: publishingStatus
    DRAFT: { label: "Draft", parts: [["M7 3.5h7l4 4v13H7z", "none", GREY], ["M9.5 11.5h5M9.5 14.5h5M9.5 17.5h3", "none", GREY]] },
    SCHEDULED: { label: "Scheduled", parts: CLOCK("#5b8bd9") },
    SCHEDULING: { label: "Scheduling", parts: CLOCK("#e0a93b") },
    UNSCHEDULING: { label: "Unscheduling", parts: CLOCK("#e0a93b") },
    PUBLISHING: { label: "Publishing", parts: CLOCK("#e0a93b") },
    PUBLISHED: { label: "Published", parts: [[CLOUD, GREEN, GREEN], [TICK, "none", "#fff"]] },
    FAILED: { label: "Failed", parts: [[CIRCLE, "none", "#e5707a"], ["M12 8v4.5M12 15.75v.25", "none", "#e5707a"]] },
    // Workforce flow runs: status (FAILED as above)
    COMPLETE: { label: "Complete", parts: [[CIRCLE, "none", GREEN], ["M8.5 12.5l2.5 2.5 4.5-5", "none", GREEN]] },
    PAUSED: { label: "Waiting for input", parts: [[CIRCLE, "none", "#e0a93b"], ["M10 9v6M14 9v6", "none", "#e0a93b"]] },
    RUNNING: { label: "Running", parts: CLOCK("#5b8bd9") },
    QUEUED: { label: "Queued", parts: CLOCK(GREY) },
    ABORTED: { label: "Aborted", parts: [[CIRCLE, "none", GREY], ["M9 12h6", "none", GREY]] },
    EXPIRED: { label: "Expired", parts: [[CIRCLE, "none", GREY], ["M9 12h6", "none", GREY]] },
  }

  function el(tag, className, text) {
    const node = document.createElement(tag)
    if (className) node.className = "amplience-dashboard-home__" + className
    if (text) node.textContent = text
    return node
  }

  function errorText(error) {
    return error && error.data && error.data.errors
      ? error.data.errors[0].message
      : (error && error.message) || "Unknown error"
  }

  function host() {
    return globalThis.AmplienceDashboardHomeHost
  }

  // ---- small pieces --------------------------------------------------------

  const relativeFormat = new Intl.RelativeTimeFormat("en", { numeric: "auto" })
  const UNITS = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]]

  // "3 days ago" / "in 2 weeks", with the exact date on hover.
  function timeAgo(value) {
    const date = new Date(value)
    const seconds = (date.getTime() - Date.now()) / 1000
    const unit = UNITS.find(([, size]) => Math.abs(seconds) >= size)
    const node = el("time", "", unit ? relativeFormat.format(Math.round(seconds / unit[1]), unit[0]) : "just now")
    node.dateTime = date.toISOString()
    node.title = date.toLocaleString()
    return node
  }

  function shortDate(value) {
    return new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short" })
  }

  // Dark or light text, whichever reads better on the pill's colour.
  function textOn(color) {
    const hex = /^#([0-9a-f]{6})$/i.exec(color || "")
    const parts = hex
      ? [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16))
      : (String(color).match(/\d+/g) || []).map(Number)
    if (parts.length < 3) return ""
    return 0.299 * parts[0] + 0.587 * parts[1] + 0.114 * parts[2] > 150 ? "#1f2a37" : "#fff"
  }

  function pill(label, color) {
    const node = el("span", "pill", label)
    node.title = label
    if (color) {
      node.style.background = color
      node.style.color = textOn(color)
    }
    return node
  }

  // A labelled inline dropdown: "Assignee [ Me v ]". Applies on change.
  function select(label, options, value, onChange) {
    const wrapper = el("label", "filter")
    const field = el("select", "filter-select")
    options.forEach(([text, optionValue]) => field.appendChild(new Option(text, optionValue)))
    field.value = value
    field.addEventListener("change", () => onChange(field.value))
    wrapper.append(label, field)
    return wrapper
  }

  // Normal clicks on in-app links route inside the app (no page reload); other
  // clicks (new tab, middle-click) behave as links do.
  function appLink(href, text, className) {
    const link = el("a", className || "row-title", text)
    link.href = href
    link.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      window.history.pushState(window.history.state, "", href)
      window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }))
    })
    return link
  }

  function externalLink(href, text, className) {
    const link = el("a", className || "row-title", text)
    link.href = href
    link.target = "_blank"
    link.rel = "noopener noreferrer"
    return link
  }

  // The status icon for a publishing status; the name shows on hover.
  function statusIcon(status) {
    const spec = ICONS[status] || { label: String(status || "Unknown").toLowerCase(), parts: ICONS.DRAFT.parts }
    const svg = document.createElementNS(SVG_NS, "svg")
    svg.setAttribute("viewBox", "0 0 24 24")
    svg.setAttribute("class", "amplience-dashboard-home__status-icon")
    svg.setAttribute("role", "img")
    svg.setAttribute("aria-label", spec.label)
    const title = document.createElementNS(SVG_NS, "title")
    title.textContent = spec.label
    svg.appendChild(title)
    spec.parts.forEach(([d, fill, stroke, dashed]) => {
      const path = document.createElementNS(SVG_NS, "path")
      path.setAttribute("d", d)
      path.setAttribute("fill", fill)
      path.setAttribute("stroke", stroke)
      path.setAttribute("stroke-width", "1.75")
      path.setAttribute("stroke-linecap", "round")
      path.setAttribute("stroke-linejoin", "round")
      if (dashed) path.setAttribute("stroke-dasharray", "2.5 2.5")
      svg.appendChild(path)
    })
    return svg
  }

  function row(title, subtitle, meta, status, icon) {
    const item = el("li", "row")
    if (icon) item.appendChild(icon)
    const main = el("div", "row-main")
    main.append(title)
    if (subtitle) {
      const line = el("span", "row-subtitle")
      line.append(subtitle) // text, or a node
      main.appendChild(line)
    }
    const side = el("div", "row-side")
    if (status) side.appendChild(status)
    if (meta) side.appendChild(meta)
    item.append(main, side)
    // A title that isn't a link (assets have no page of their own) leaves the
    // row plain.
    if (title.matches("a, button")) clickableRow(item, title)
    return item
  }

  // The whole row opens its title link. The title stays the one real link
  // (keyboard focus, screen readers); clicks elsewhere in the row are passed
  // on to it, so hover tooltips on the icon, pill and time keep working.
  // The link can also be a button (an action on the page).
  function clickableRow(item, link) {
    item.classList.add("is-clickable")
    item.addEventListener("click", (event) => {
      if (event.target.closest("a, button") || String(window.getSelection())) return
      link.dispatchEvent(new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
      }))
    })
    // Middle-click: open in a new tab, as on the link itself.
    item.addEventListener("auxclick", (event) => {
      if (event.button !== 1 || !link.href || event.target.closest("a")) return
      window.open(link.href, "_blank", "noopener")
    })
  }

  function message(text) {
    return el("p", "message", text)
  }

  // ---- loading placeholders ------------------------------------------------

  // A grey bar standing in for text that hasn't loaded. width: any CSS length
  // (default: the full line).
  function skeleton(width, className) {
    const bar = el("span", "skeleton")
    if (className) bar.classList.add("amplience-dashboard-home__" + className)
    bar.setAttribute("aria-hidden", "true")
    if (width) bar.style.width = width
    return bar
  }

  // Skeletons are built from the same elements and classes as what they stand
  // in for, with grey bars where the text goes, so they take the real line
  // heights and spacing and nothing moves when the content arrives.

  // Rows shaped like an item row (icon, title over subtitle, side text), with
  // varied title widths so they don't read as one block, and a "Show more"
  // line (most lists have more than a page).
  function skeletonRows(count) {
    const wrapper = el("div")
    wrapper.setAttribute("aria-hidden", "true")
    const list = el("ul", "rows")
    for (let index = 0; index < count; index++) {
      const item = el("li", "row")
      const main = el("div", "row-main")
      const title = el("span", "row-title")
      title.appendChild(skeleton(`${45 + ((index * 17) % 35)}%`))
      const subtitle = el("span", "row-subtitle")
      subtitle.appendChild(skeleton("30%"))
      main.append(title, subtitle)
      const side = el("div", "row-side")
      side.appendChild(skeleton("4em"))
      item.append(skeleton(null, "skeleton-icon"), main, side)
      list.appendChild(item)
    }
    const more = el("div", "more")
    more.appendChild(skeleton("5em"))
    wrapper.append(list, more)
    return wrapper
  }

  // Posts shaped like an Amplience update: title, date, a line of text and
  // the "Find out more" link.
  function skeletonPosts(count) {
    const wrapper = el("div")
    wrapper.setAttribute("aria-hidden", "true")
    const list = el("ul", "rows")
    for (let index = 0; index < count; index++) {
      const item = el("li", "post")
      const body = el("div", "post-body")
      const top = el("div", "post-top")
      const title = el("h3", "post-title")
      title.appendChild(skeleton(`${55 + ((index * 13) % 30)}%`))
      top.appendChild(title)
      const date = el("span", "row-subtitle")
      date.appendChild(skeleton("6em"))
      const text = el("p", "post-text")
      text.appendChild(skeleton("90%"))
      const link = el("span", "post-link")
      link.appendChild(skeleton("7em"))
      body.append(top, date, text, link)
      item.appendChild(body)
      list.appendChild(item)
    }
    const more = el("div", "more")
    more.appendChild(skeleton("5em"))
    wrapper.append(list, more)
    return wrapper
  }

  // A card in outline: its title, with skeleton rows for its list.
  // options.filters: a row of filter pills above the list (Assigned content).
  function skeletonCard(title, options) {
    const { section, body } = card(title)
    if (options && options.filters) {
      const filters = el("div", "filters")
      filters.setAttribute("aria-hidden", "true")
      const count = el("span", "count")
      count.appendChild(skeleton("4em"))
      filters.append(count, skeleton(null, "skeleton-pill"), skeleton(null, "skeleton-pill"), skeleton(null, "skeleton-pill"))
      body.appendChild(filters)
    }
    body.appendChild(skeletonRows(PAGE))
    return section
  }

  // A card with a title, optional controls on the right and a body.
  function card(title) {
    const section = el("section", "panel")
    const head = el("div", "panel-head")
    head.appendChild(el("h2", "panel-title", title))
    const body = el("div", "panel-body")
    section.append(head, body)
    return { section, head, body }
  }

  // Tabs inside a card; returns the tab bar. onSelect(key) when one is chosen.
  function tabBar(tabs, selected, onSelect) {
    const bar = el("div", "panel-tabs")
    bar.setAttribute("role", "tablist")
    tabs.forEach(([key, label]) => {
      const tab = el("button", "panel-tab", label)
      tab.type = "button"
      tab.dataset.key = key
      tab.setAttribute("role", "tab")
      tab.setAttribute("aria-selected", String(key === selected))
      tab.addEventListener("click", () => {
        bar.querySelectorAll("button").forEach((other) => other.setAttribute("aria-selected", String(other === tab)))
        onSelect(key)
      })
      bar.appendChild(tab)
    })
    return bar
  }

  // A list that loads `page` rows, then `page` more per "Show more".
  // load(size) resolves to { rows: [li], total }; emptyText may be a function.
  // placeholder(count) draws its first-load skeleton (default: item rows).
  function pagedList(target, load, emptyText, page = PAGE, placeholder = skeletonRows) {
    let size = page
    let latest = 0

    async function refresh(reset) {
      if (reset) size = page
      const request = ++latest
      // The first load shows skeleton rows; later ones (more rows, another
      // filter) fade the current list instead.
      if (target.childElementCount) target.classList.add("is-loading")
      else target.appendChild(placeholder(page))
      try {
        const { rows, total } = await load(size)
        if (request !== latest) return
        const list = el("ul", "rows")
        list.append(...rows)
        const parts = [rows.length ? list : message(typeof emptyText === "function" ? emptyText() : emptyText)]
        if (rows.length < total && size < MAX_ROWS) {
          const more = el("button", "more", "Show more")
          more.type = "button"
          more.addEventListener("click", () => {
            size = Math.min(size + page, MAX_ROWS)
            refresh(false)
          })
          parts.push(more)
        }
        target.replaceChildren(...parts)
      } catch (error) {
        if (request === latest) target.replaceChildren(message(`Couldn't load this: ${errorText(error)}`))
      } finally {
        if (request === latest) target.classList.remove("is-loading")
      }
    }

    refresh(true)
    return () => refresh(true)
  }

  // ---- content items -------------------------------------------------------

  // withStates also asks for a count per workflow status. The API counts with
  // the other fields' filters applied but not the status filter itself, so
  // the counts say which statuses have items for the current repository and
  // assignee (checked against a real hub).
  async function findItems(hub, { size, repositoryId, assignee, stateId, withStates }) {
    const fields = []
    if (assignee) fields.push({ facetAs: "ENUM", field: "assignees", filter: { type: "IN", values: [assignee] } })
    if (stateId) fields.push({ facetAs: "ENUM", field: "workflow.state", filter: { type: "IN", values: [stateId] } })
    else if (withStates) fields.push({ facetAs: "ENUM", field: "workflow.state" })
    const query = 'status:"ACTIVE"' + (repositoryId ? ` contentRepositoryId:"${repositoryId}"` : "")
    const result = await host().api(
      "POST",
      `/hubs/${encodeURIComponent(hub.id)}/content-items/facet?query=${encodeURIComponent(query)}` +
        `&size=${size}&sort=${encodeURIComponent("lastModifiedDate,desc")}`,
      { fields, returnEntities: true },
    )
    const data = result.data || {}
    return {
      items: (data._embedded && data._embedded["content-items"]) || [],
      total: (data.page && data.page.totalElements) || 0,
      facets: data._facets || {},
    }
  }

  function itemRow(hub, lookups, item, extra) {
    const org = window.location.pathname.split("/")[1]
    const href = `/${org}/content/${encodeURIComponent(hub.name)}/content-items/${item.id}` +
      (item.contentRepositoryId ? `?repoId=${item.contentRepositoryId}` : "")
    const type = lookups.typeNames[item.schema] || String(item.schema).split("/").pop()
    const state = item.workflow && item.workflow.state
      ? lookups.states.find((candidate) => candidate.id === item.workflow.state)
      : null
    return row(
      appLink(href, item.label),
      [type].concat(extra || []).join(" · "),
      timeAgo(item.lastModifiedDate),
      state ? pill(state.label, state.color) : null,
      statusIcon(item.publishingStatus || "NONE"),
    )
  }

  function userName(lookups, id) {
    return lookups.userNames[id] || "Unknown user"
  }

  function assignedPanel(hub, lookups, me) {
    const { section, body } = card("Assigned content")
    const state = { repositoryId: "", assignee: me || "", stateId: "" }
    const count = el("span", "count")
    const listArea = el("div", "list")

    const reload = pagedList(listArea, async (size) => {
      const { items, total, facets } = await findItems(hub, { size, ...state, withStates: true })
      showStatuses(facets.state || [])
      count.replaceChildren(el("strong", "", total.toLocaleString()), total === 1 ? " item" : " items")
      // Name the assignees unless the list is just yours.
      const names = (item) => state.assignee === me
        ? []
        : (item.assignees || []).map((id) => (id === me ? "You" : userName(lookups, id)))
      return { rows: items.map((item) => itemRow(hub, lookups, item, names(item))), total }
    }, () => (me && state.assignee === me && !state.repositoryId && !state.stateId
      ? "Nothing is assigned to you right now."
      : "No content matches these filters."))

    const set = (key) => (value) => {
      state[key] = value
      reload()
    }
    // Status lists only the statuses that have items for the current
    // repository and assignee (so no unused or archived ones), with counts;
    // the chosen one stays listed even if it drops to none.
    const statusFilter = select("Status", [["All", ""]], state.stateId, set("stateId"))
    const statusField = statusFilter.querySelector("select")
    function showStatuses(stateCounts) {
      const counts = new Map(stateCounts.filter((entry) => entry._id).map((entry) => [entry._id, Number(entry.count)]))
      const options = lookups.states
        .filter((status) => counts.get(status.id) > 0 || status.id === state.stateId)
        .map((status) => new Option(`${status.label} (${(counts.get(status.id) || 0).toLocaleString()})`, status.id))
      statusField.replaceChildren(new Option("All", ""), ...options)
      statusField.value = state.stateId
    }

    const people = Object.entries(lookups.userNames)
      .filter(([id]) => id !== me)
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([id, name]) => [name, id])
    const filters = el("div", "filters")
    filters.append(
      count,
      select("Repository", [["All", ""]].concat(
        lookups.repositories.slice().sort((a, b) => a.label.localeCompare(b.label)).map((repo) => [repo.label, repo.id]),
      ), state.repositoryId, set("repositoryId")),
      select("Assignee", (me ? [["Me", me]] : []).concat([["Anyone", ""], ["Unassigned", "UNASSIGNED"]], people),
        state.assignee, set("assignee")),
      statusFilter,
    )
    body.append(filters, listArea)
    return section
  }

  function recentPanel(hub, lookups, me) {
    const { section, body } = card("Recently edited")
    const listArea = el("div", "list")
    pagedList(listArea, async (size) => {
      const { items, total } = await findItems(hub, { size })
      // Editors who aren't hub users (integrations, API clients) are left
      // unnamed rather than shown as "Unknown user" on every row.
      const by = (item) => item.lastModifiedBy === me
        ? ["by you"]
        : lookups.userNames[item.lastModifiedBy] ? ["by " + lookups.userNames[item.lastModifiedBy]] : []
      return { rows: items.map((item) => itemRow(hub, lookups, item, by(item))), total }
    }, "Nothing has been edited in this hub yet.")
    body.appendChild(listArea)
    return section
  }

  // ---- editions ------------------------------------------------------------

  // findByDate matches editions against a date range: bounded=true means the
  // whole edition lies inside the range, bounded=false that it overlaps it.
  // (Checked against real editions; the classic dashboard's tabs differ.)
  //  - upcoming: starts after now, soonest first
  //  - current:  live now (overlaps the instant "now"), ending soonest first
  //  - past:     ended before now, most recently ended first
  function editionQuery(tab, size) {
    const now = new Date().toISOString()
    if (tab === "current") return { size, rangeStart: now, rangeEnd: now, bounded: false, sort: "end,asc" }
    if (tab === "past") return { size, rangeEnd: now, bounded: true, sort: "end,desc" }
    return { size, rangeStart: now, bounded: true, sort: "start,asc" }
  }

  async function findEditions(hub, tab, size) {
    const params = new URLSearchParams(Object.assign({ hubId: hub.id, projection: "withEvent" }, editionQuery(tab, size)))
    const result = await host().api("GET", `/editions/search/findByDate?${params}`)
    const data = result.data || {}
    return {
      editions: (data._embedded && data._embedded.editions) || [],
      total: (data.page && data.page.totalElements) || 0,
    }
  }

  // Right-hand side, as the classic list: "Ends: in 15 hours" over the dates.
  // Worded from the actual dates, not the tab: the Past tab (like the classic
  // one) lists editions that have started, which includes ones still running.
  function editionWhen(edition) {
    const now = Date.now()
    const start = new Date(edition.start).getTime()
    const end = edition.end ? new Date(edition.end).getTime() : null
    const [label, at] = start > now ? ["Starts", edition.start]
      : end && end > now ? ["Ends", edition.end]
        : end ? ["Ended", edition.end]
          : ["Started", edition.start]
    const when = el("div", "when")
    const top = el("span", "when-top", label + ": ")
    const value = el("strong")
    value.appendChild(timeAgo(at))
    top.appendChild(value)
    const range = edition.end ? `${shortDate(edition.start)} \u2013 ${shortDate(edition.end)}` : `From ${shortDate(edition.start)}`
    when.append(top, el("span", "when-dates", range))
    return when
  }

  function editionRow(hub, edition) {
    const event = edition.event || {}
    const href = `${CLASSIC_APP}${encodeURIComponent(hub.name)}/planning/edition/${edition.eventId}/${edition.id}/`
    const title = externalLink(href, edition.name)
    title.title = "Opens in the classic app"
    return row(title, event.name || "", editionWhen(edition), null, statusIcon(edition.publishingStatus))
  }

  function schedulingPanel(hub) {
    const { section, head, body } = card("Scheduling")
    const listArea = el("div", "list")
    let tab = "upcoming"
    const empty = {
      upcoming: "No upcoming editions.",
      current: "No editions are live right now.",
      past: "No past editions.",
    }
    // One list for all three tabs, so a slow answer for a tab you've left
    // can't replace the one you're on.
    const reload = pagedList(listArea, async (size) => {
      const { editions, total } = await findEditions(hub, tab, size)
      return { rows: editions.map((edition) => editionRow(hub, edition)), total }
    }, () => empty[tab])
    const bar = tabBar([["upcoming", "Upcoming"], ["current", "Current"], ["past", "Past"]], tab, (key) => {
      tab = key
      reload()
    })
    // Show how many are live on the Current tab.
    findEditions(hub, "current", 1).then(({ total }) => {
      if (total) bar.querySelector('[data-key="current"]').append(" ", el("span", "badge", total > 99 ? "99+" : String(total)))
    }, () => {})
    head.appendChild(bar)
    body.appendChild(listArea)
    return section
  }

  // ---- Amplience updates ---------------------------------------------------

  let announcements = null

  function loadAnnouncements() {
    if (!announcements) {
      announcements = fetch(ANNOUNCEMENTS_URL)
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          return response.json()
        })
        .then((data) => ((data.content && data.content.announcements) || [])
          .filter((post) => post.title && post.date)
          .sort((a, b) => b.date.localeCompare(a.date)))
      announcements.catch(() => { announcements = null })
    }
    return announcements
  }

  // The descriptions use a little markdown: **bold** is kept, [text](url)
  // becomes its text; everything goes in as text, never HTML.
  function description(text) {
    const node = el("p", "post-text")
    String(text || "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").split(/\*\*(.+?)\*\*/).forEach((part, index) => {
      node.append(index % 2 ? el("strong", "", part) : part)
    })
    return node
  }

  // The whole post is one link to its release note (new tab), with "Find out
  // more" as a span inside it. Posts without an https link aren't clickable.
  function post(item) {
    const node = el("li", "post")
    const top = el("div", "post-top")
    const type = el("span", "post-type", item.type || "News")
    type.dataset.type = String(item.type || "News").toLowerCase()
    top.append(el("h3", "post-title", item.title), type)
    const date = el("span", "row-subtitle")
    date.appendChild(timeAgo(item.date.replace(" ", "T"))) // "2026-11-11 12:00"
    const linked = /^https:\/\//.test(item.url || "")
    const body = linked ? externalLink(item.url, "", "post-body") : el("div", "post-body")
    body.append(top, date, description(item.description))
    if (linked) body.appendChild(el("span", "post-link", "Find out more \u2192"))
    node.appendChild(body)
    return node
  }

  function updatesPanel() {
    const { section, body } = card("Updates from Amplience")
    const listArea = el("div", "list")
    pagedList(listArea, async (size) => {
      const posts = await loadAnnouncements()
      return { rows: posts.slice(0, size).map(post), total: posts.length }
    }, "No updates right now.", 3, skeletonPosts) // three at a time, as the classic panel
    body.appendChild(listArea)
    return section
  }

  // ---- entry ---------------------------------------------------------------

  async function render(container, hub, lookups) {
    const me = await host().currentUserId()
    if (!container.isConnected) return
    container.replaceChildren(
      assignedPanel(hub, lookups, me),
      recentPanel(hub, lookups, me),
    )
  }

  globalThis.AmplienceDashboardHomePanels = {
    render: render,
    scheduling: schedulingPanel,
    updates: updatesPanel,
    skeleton: skeleton,
    skeletonCard: skeletonCard,
    appLink: appLink,
    clickableRow: clickableRow,
    card: card,
    tabBar: tabBar,
    pagedList: pagedList,
    row: row,
    timeAgo: timeAgo,
    statusIcon: statusIcon,
  }
})()
