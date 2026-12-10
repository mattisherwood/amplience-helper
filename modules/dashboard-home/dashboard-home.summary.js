// Dashboard Home - "Summary" sub-tab of the Overview dashboard (new UI only)
//
// The landing view: content operations across CMS, DAM and Workforce for the
// hub chosen in the hub picker (AI credits are organisation-wide). Laid out as
//
//  - a one-sentence headline
//  - four stat tiles: content edited, assets added, flow runs, AI credits used
//  - "Needs you" (things waiting on someone) next to daily activity
//  - one card per product (CMS, DAM, Workforce, AI usage), each linking to its
//    sub-tab
//  - Scheduling and Updates from Amplience (dashboard-home.panels.js)
//
// The figures come from dashboard-home.figures.js. Each one shows as a
// skeleton (a pulsing grey bar) until its group loads, so the layout doesn't
// jump; a group that fails shows "—" with the reason as a tooltip, and the
// rest carry on. The headline is written once the main groups have settled.
// The Activity chart is still a placeholder.
//
// Exposed as globalThis.AmplienceDashboardHomeSummary.render(container, hub, { open }),
// where open(subTabId) switches the Overview dashboard to another sub-tab.
// hub is null while the hub is still being looked up: everything stays a
// skeleton (Scheduling too) until it's rendered again with one.
//
// Selectors: the product cards borrow the app's own icons, so they match it:
// the icon bar's ([data-testid="icon-bar-link-<area>"] svg) and, for AI usage,
// the header's assistant button ([data-testid="chat-panel-toggle"] svg). If
// those disappear, the cards just show no icon. The icon bar's Assets link
// (/<org>/media/<tag>) also says which media hub goes with this hub; without
// it the organisation's only media hub is used, if it has just one.

;(function () {
  "use strict"

  if (globalThis.AmplienceDashboardHomeSummary) {
    return
  }

  const ASSETS_LINK = '[data-testid="icon-bar-link-assets"]'

  function el(tag, className, text) {
    const node = document.createElement(tag)
    if (className) node.className = "amplience-dashboard-home__" + className
    if (text) node.textContent = text
    return node
  }

  // A grey placeholder bar (dashboard-home.panels.js, loaded before this).
  function skeleton(width, className) {
    return globalThis.AmplienceDashboardHomePanels.skeleton(width, className)
  }

  function errorText(error) {
    return error && error.data && error.data.errors
      ? error.data.errors[0].message
      : (error && error.message) || "Unknown error"
  }

  // ---- figures in the page -------------------------------------------------

  // A spot for one figure: a skeleton until it's filled, or "—" if its data
  // couldn't be loaded (the reason as a tooltip).
  function slot(width, className) {
    const node = el("span", "figure")
    node.appendChild(skeleton(width, className))
    return node
  }

  function fill(node, text) {
    node.textContent = text
    node.title = text.length > 40 ? text : ""
  }

  function fail(node, error) {
    node.textContent = "—"
    node.title = `Couldn't load this: ${errorText(error)}`
  }

  // When a group of figures loads, fill its slots (if the page is still
  // showing them); if it fails, mark them all.
  function when(promise, slots, show) {
    promise.then(
      (value) => {
        if (slots[0].isConnected) show(value)
      },
      (error) => slots.forEach((node) => fail(node, error)),
    )
  }

  // ---- wording -------------------------------------------------------------

  const number = (value) => Number(value).toLocaleString()
  const count = (value, one, many) => `${number(value)} ${value === 1 ? one : many}`
  const percent = (part, whole) => `${Math.round((part / whole) * 100)}%`
  const orMore = (value, more) => (more ? `${number(value)}+` : number(value))

  // Compared with the 7 days before, in words. Neutral on purpose: more isn't
  // always better (failures) or worse.
  function change(now, before) {
    if (!now && !before) return "Same as the 7 days before"
    if (!before) return "None in the 7 days before"
    const difference = Math.round(((now - before) / before) * 100)
    if (!difference) return "Same as the 7 days before"
    return `${difference > 0 ? "Up" : "Down"} ${Math.abs(difference)}% on the 7 days before`
  }

  // "2026-12" -> "1 January", when the credit allowance renews.
  function renews(period) {
    const [year, month] = String(period).split("-").map(Number)
    if (!year || !month) return ""
    return new Date(Date.UTC(year, month, 1)).toLocaleDateString(undefined, { day: "numeric", month: "long", timeZone: "UTC" })
  }

  // ---- pieces --------------------------------------------------------------

  // The same card frame as the panels (dashboard-home.panels.js).
  function card(title, icon) {
    const section = el("section", "panel")
    const head = el("div", "panel-head")
    const heading = el("h2", "panel-title")
    if (icon) heading.appendChild(icon)
    heading.append(title)
    head.appendChild(heading)
    const body = el("div", "panel-body")
    section.append(head, body)
    return { section, head, body }
  }

  const ICONS = {
    content: '[data-testid="icon-bar-link-content"] svg',
    assets: `${ASSETS_LINK} svg`,
    flows: '[data-testid="icon-bar-link-flows"] svg',
    ai: '[data-testid="chat-panel-toggle"] svg',
  }

  function iconFor(name) {
    const svg = document.querySelector(ICONS[name])
    if (!svg) return null
    const icon = svg.cloneNode(true)
    icon.setAttribute("aria-hidden", "true")
    icon.setAttribute("class", "amplience-dashboard-home__panel-icon")
    icon.removeAttribute("width")
    icon.removeAttribute("height")
    return icon
  }

  function headline() {
    const node = el("p", "headline")
    node.append(skeleton("92%", "skeleton-line"), skeleton("58%", "skeleton-line"))
    return node
  }

  function stat(label) {
    const tile = el("div", "stat")
    const value = slot("4ch")
    const note = slot("11ch")
    const valueRow = el("div", "stat-value")
    valueRow.appendChild(value)
    const noteRow = el("div", "stat-note")
    noteRow.appendChild(note)
    tile.append(el("div", "stat-label", label), valueRow, noteRow)
    return { tile, value, note }
  }

  // "Needs you" rows: label ... count. alert: a count above 0 shows in the
  // app's error colour (failures); a 0 is muted.
  function needsYou(rows) {
    const { section, body } = card("Needs you")
    const list = el("ul", "rows")
    const slots = {}
    rows.forEach(({ key, label, alert }) => {
      const row = el("li", "row")
      const side = el("span", "row-side")
      const value = slot("2ch")
      side.appendChild(value)
      row.append(el("span", "row-label", label), side)
      list.appendChild(row)
      slots[key] = {
        node: value,
        set(amount, more) {
          fill(value, orMore(amount, more))
          row.dataset.state = amount ? (alert ? "alert" : "some") : "none"
        },
      }
    })
    body.appendChild(list)
    return { section, slots }
  }

  // Placeholder for the daily activity chart: a row of bars of varied height.
  const PLACEHOLDER_BARS = [40, 65, 50, 80, 30, 55, 70, 45, 60, 35, 75, 50, 65, 40]

  function activity() {
    const { section, body } = card("Activity")
    const chart = el("div", "activity")
    chart.setAttribute("aria-hidden", "true")
    PLACEHOLDER_BARS.forEach((height) => {
      const bar = skeleton(null, "activity-bar")
      bar.style.height = `${height}%`
      chart.appendChild(bar)
    })
    body.appendChild(chart)
    return section
  }

  // A product card: title (with the app's icon), two lines and a link to its
  // sub-tab. link: [label, subTabId].
  function product(title, icon, link, open) {
    const { section, body } = card(title, iconFor(icon))
    section.classList.add("amplience-dashboard-home__product")
    const lines = ["80%", "60%"].map((width) => {
      const line = el("p", "product-line")
      const value = slot(width)
      line.appendChild(value)
      body.appendChild(line)
      return value
    })
    if (link) {
      const button = el("button", "more", link[0])
      button.type = "button"
      button.addEventListener("click", () => open(link[1]))
      body.appendChild(button)
    }
    return { section, lines }
  }

  // ---- filling it in -------------------------------------------------------

  function mediaHubTag() {
    const link = document.querySelector(ASSETS_LINK)
    const match = link && (link.getAttribute("href") || "").match(/\/media\/([^/?#]+)/)
    return match ? decodeURIComponent(match[1]) : null
  }

  function show(figures, parts) {
    const { tiles, needs, cards, headlineNode, summary } = parts

    when(figures.content, [tiles.edited.value, tiles.edited.note, needs.assigned.node, needs.changed.node, ...cards.content.lines], (c) => {
      fill(tiles.edited.value, number(c.edited))
      fill(tiles.edited.note, change(c.edited, c.editedBefore))
      if (c.assignedToMe === null) fail(needs.assigned.node, new Error("Couldn't tell who you are."))
      else needs.assigned.set(c.assignedToMe)
      needs.changed.set(c.changedSincePublished)
      fill(cards.content.lines[0], count(c.total, "content item", "content items"))
      fill(cards.content.lines[1], c.total ? `${percent(c.latest, c.total)} published at their latest version` : "Nothing published yet")
    })

    when(figures.editions, [needs.editions.node], (e) => needs.editions.set(e.startingSoon))

    when(figures.reviews, [needs.reviews.node], (r) => needs.reviews.set(r.open))

    when(figures.flows, [tiles.runs.value, tiles.runs.note, needs.waiting.node, needs.failed.node, ...cards.flows.lines], (f) => {
      fill(tiles.runs.value, orMore(f.runs, f.runsMore))
      fill(tiles.runs.note, f.finished ? `${percent(f.succeeded, f.finished)} succeeded` : change(f.runs, f.runsBefore))
      needs.waiting.set(f.waiting, f.waitingMore)
      needs.failed.set(f.failed, f.runsMore)
      fill(cards.flows.lines[0], `${number(f.enabled)} of ${orMore(f.flows, f.flowsMore)} flows enabled`)
      fill(cards.flows.lines[1], f.busiest ? `Most runs: ${f.busiest}` : "No runs in the last 7 days")
    })

    when(figures.credits, [tiles.credits.value, tiles.credits.note, ...cards.ai.lines], (c) => {
      fill(tiles.credits.value, number(c.used))
      fill(tiles.credits.note, `${number(c.left)} of ${number(c.allowance)} left this month`)
      fill(cards.ai.lines[0], c.allowance ? `${percent(c.used, c.allowance)} of this month's allowance used` : "No AI credit allowance")
      const date = renews(c.period)
      fill(cards.ai.lines[1], date ? `Allowance renews on ${date}` : "")
    })

    when(figures.assets, [tiles.added.value, tiles.added.note, needs.publishFailed.node, ...cards.assets.lines], (a) => {
      fill(tiles.added.value, number(a.added))
      fill(tiles.added.note, change(a.added, a.addedBefore))
      needs.publishFailed.set(a.publishFailed)
      fill(cards.assets.lines[0], `${count(a.total, "asset", "assets")}${a.total ? `, ${percent(a.published, a.total)} published` : ""}`)
      fill(cards.assets.lines[1], a.images ? `${percent(a.imagesWithAlt, a.images)} of images have alt text` : "No images yet")
    })

    // The headline, from whichever main groups loaded.
    Promise.allSettled([figures.content, figures.assets, figures.flows, figures.credits]).then((results) => {
      if (!headlineNode.isConnected) return
      const [c, a, f, cr] = results.map((result) => (result.status === "fulfilled" ? result.value : null))
      const sentences = []
      const edited = c && `${number(c.edited)} content ${c.edited === 1 ? "item was" : "items were"} edited`
      const added = a && `${number(a.added)} ${a.added === 1 ? "asset was" : "assets were"} added`
      if (edited || added) sentences.push(`In the last 7 days, ${[edited, added].filter(Boolean).join(" and ")}.`)
      if (f) {
        const times = f.runs === 1 && !f.runsMore ? "once" : `${orMore(f.runs, f.runsMore)} times`
        sentences.push(f.runs
          ? `Workforce flows ran ${times}${f.finished ? `, and ${percent(f.succeeded, f.finished)} of the finished runs succeeded` : ""}.`
          : "No Workforce flows ran.")
      }
      if (cr && cr.allowance) sentences.push(`This month the organisation has used ${number(cr.used)} of its ${number(cr.allowance)} AI credits.`)
      if (sentences.length) headlineNode.textContent = sentences.join(" ")
      else headlineNode.remove()
      summary.setAttribute("aria-busy", "false")
    })
  }

  // ---- entry ---------------------------------------------------------------

  function render(container, hub, { open }) {
    const summary = el("div", "summary")
    summary.setAttribute("aria-busy", "true")
    const headlineNode = headline()

    const tiles = {
      edited: stat("Content items edited"),
      added: stat("Assets added"),
      runs: stat("Flow runs"),
      credits: stat("AI credits used"),
    }
    const stats = el("div", "stats")
    stats.append(...Object.values(tiles).map((tile) => tile.tile))

    const needs = needsYou([
      { key: "assigned", label: "Assigned to you" },
      { key: "reviews", label: "Reviews open" },
      { key: "waiting", label: "Flow runs waiting for input" },
      { key: "failed", label: "Flow runs failed in the last 7 days", alert: true },
      { key: "publishFailed", label: "Asset publishes failed", alert: true },
      { key: "changed", label: "Content changed since last published" },
      { key: "editions", label: "Editions starting in the next 48 hours" },
    ])
    const middle = el("div", "summary-row")
    middle.append(needs.section, activity())

    const cards = {
      content: product("Content", "content", ["View content report", "content"], open),
      assets: product("Assets", "assets", ["View asset report", "assets"], open),
      flows: product("Automation", "flows", ["View automation report", "automation"], open),
      ai: product("AI usage", "ai", null, open),
    }
    const products = el("div", "products")
    products.append(...Object.values(cards).map((item) => item.section))

    const panels = globalThis.AmplienceDashboardHomePanels
    const bottom = el("div", "summary-row")
    bottom.append(hub ? panels.scheduling(hub) : panels.skeletonCard("Scheduling"), panels.updates())

    summary.append(headlineNode, stats, middle, products, bottom)
    container.replaceChildren(summary)
    if (!hub) return

    const figures = globalThis.AmplienceDashboardHomeFigures.load(hub, {
      orgName: decodeURIComponent(window.location.pathname.split("/")[1] || ""),
      mediaHubTag: mediaHubTag(),
    })
    show(figures, { tiles, needs: needs.slots, cards, headlineNode, summary })
  }

  globalThis.AmplienceDashboardHomeSummary = { render: render }
})()
