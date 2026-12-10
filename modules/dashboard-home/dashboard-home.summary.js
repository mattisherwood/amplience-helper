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
// Figures not loaded yet show as skeletons (pulsing grey bars), so the layout
// doesn't jump when they arrive. Nothing is fetched yet: every figure is a
// skeleton until the data is wired in.
//
// Exposed as globalThis.AmplienceDashboardHomeSummary.render(container, hub, { open }),
// where open(subTabId) switches the Overview dashboard to another sub-tab.
// hub is null while the hub is still being looked up: Scheduling (which
// needs it) shows as a skeleton card until it's rendered again with one.
//
// Selectors: the product cards borrow the app's own icons, so they match it:
// the icon bar's ([data-testid="icon-bar-link-<area>"] svg) and, for AI usage,
// the header's assistant button ([data-testid="chat-panel-toggle"] svg). If
// those disappear, the cards just show no icon.

;(function () {
  "use strict"

  if (globalThis.AmplienceDashboardHomeSummary) {
    return
  }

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

  // A value, or a skeleton while it is undefined.
  function valueOr(value, width, className) {
    return value === undefined ? skeleton(width, className) : document.createTextNode(String(value))
  }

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
    assets: '[data-testid="icon-bar-link-assets"] svg',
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

  // ---- pieces --------------------------------------------------------------

  function headline(text) {
    const node = el("p", "headline")
    if (text) {
      node.textContent = text
    } else {
      node.append(skeleton("92%", "skeleton-line"), skeleton("58%", "skeleton-line"))
    }
    return node
  }

  // { label, value, note }; value and note show as skeletons while undefined.
  function stat({ label, value, note }) {
    const tile = el("div", "stat")
    const number = el("div", "stat-value")
    number.appendChild(valueOr(value, "4ch"))
    const detail = el("div", "stat-note")
    detail.appendChild(valueOr(note, "11ch"))
    tile.append(el("div", "stat-label", label), number, detail)
    return tile
  }

  // Rows of "label ... count"; counts are skeletons while undefined.
  function needsYou(items) {
    const { section, body } = card("Needs you")
    const list = el("ul", "rows")
    items.forEach(({ label, count }) => {
      const row = el("li", "row")
      const side = el("span", "row-side")
      side.appendChild(valueOr(count, "2ch"))
      row.append(el("span", "row-label", label), side)
      list.appendChild(row)
    })
    body.appendChild(list)
    return section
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

  // { title, icon (key of ICONS), lines: [text | undefined], link: [label, subTab] }
  function product({ title, icon, lines, link }, open) {
    const { section, body } = card(title, iconFor(icon))
    section.classList.add("amplience-dashboard-home__product")
    lines.forEach((text, index) => {
      const line = el("p", "product-line")
      line.appendChild(valueOr(text, index ? "60%" : "80%"))
      body.appendChild(line)
    })
    if (link) {
      const button = el("button", "more", link[0])
      button.type = "button"
      button.addEventListener("click", () => open(link[1]))
      body.appendChild(button)
    }
    return section
  }

  // ---- entry ---------------------------------------------------------------

  function render(container, hub, { open }) {
    const summary = el("div", "summary")
    summary.setAttribute("aria-busy", "true")

    const stats = el("div", "stats")
    stats.append(
      stat({ label: "Content edited" }),
      stat({ label: "Assets added" }),
      stat({ label: "Flow runs" }),
      stat({ label: "AI credits used" }),
    )

    const middle = el("div", "summary-row")
    middle.append(
      needsYou([
        { label: "Assigned to you" },
        { label: "Reviews open" },
        { label: "Flow runs waiting for input" },
        { label: "Flow runs failed" },
        { label: "Changed since last published" },
        { label: "Editions starting soon" },
      ]),
      activity(),
    )

    const products = el("div", "products")
    products.append(
      product({ title: "Content", icon: "content", lines: [undefined, undefined], link: ["View content report", "content"] }, open),
      product({ title: "Assets", icon: "assets", lines: [undefined, undefined], link: ["View asset report", "assets"] }, open),
      product({ title: "Automation", icon: "flows", lines: [undefined, undefined], link: ["View automation report", "automation"] }, open),
      product({ title: "AI usage", icon: "ai", lines: [undefined, undefined] }, open),
    )

    const panels = globalThis.AmplienceDashboardHomePanels
    const bottom = el("div", "summary-row")
    bottom.append(hub ? panels.scheduling(hub) : panels.skeletonCard("Scheduling"), panels.updates())

    summary.append(headline(), stats, middle, products, bottom)
    container.replaceChildren(summary)
  }

  globalThis.AmplienceDashboardHomeSummary = { render: render }
})()
