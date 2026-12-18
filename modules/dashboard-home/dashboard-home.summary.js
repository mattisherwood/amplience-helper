// Dashboard Home - "Summary" sub-tab of the Overview dashboard (new UI only)
//
// The landing view: content operations across CMS, DAM and Workforce for the
// hub chosen in the hub picker (AI credits are organisation-wide). Laid out as
//
//  - a one-sentence headline, beside the "Brief me" button, and the AI
//    briefing it asks for (dashboard-home.briefing.js) under them
//  - four stat tiles: content edited, assets added, flow runs, AI credits used
//  - "Needs you" (things waiting on someone) next to daily activity
//  - one card per product (CMS, DAM, Workforce, AI usage), each linking to its
//    sub-tab
//  - Scheduling and Updates from Amplience (dashboard-home.panels.js)
//  - footnotes for the AI credit figures, which are the organisation's
//
// The figures come from dashboard-home.figures.js. Each one shows as a
// skeleton (a pulsing grey bar) until its group loads, so the layout doesn't
// jump; a group that fails shows "—" with the reason as a tooltip, and the
// rest carry on. The headline is written once the main groups have settled.
// The period is the last 7 or 30 days (chosen in the page header; the URL
// can ask for any number up to 30): the tiles, the headline and failed runs
// cover it, compared with the same length before. Activity shows one row of
// daily bars per measure, over the period but at least 14 days. The AI usage card's meter shows
// the month's allowance used, split by feature on hover or focus.
//
// Exposed as globalThis.AmplienceDashboardHomeSummary.render(container, hub,
// { open, days }), where open(subTabId) switches the Overview dashboard to
// another sub-tab and days is the period (7 by default).
// hub is null while the hub is still being looked up: everything stays a
// skeleton (Scheduling too) until it's rendered again with one.
//
// Selectors: the product cards borrow the app's own icons, so they match it:
// the icon bar's ([data-testid="icon-bar-link-<area>"] svg) and, for AI usage,
// the header's assistant button ([data-testid="chat-panel-toggle"] svg). If
// those disappear, the cards just show no icon. The icon bar's Assets link
// (/<org>/media/<tag>) also says which media hub goes with this hub; without
// it the organisation's only media hub is used, if it has just one.
//
// Links: the first three stat tiles and the Needs you rows open the page
// where that work is done. Those pages are the icon bar's own links
// ([data-testid="icon-bar-link-content|assets|reviews|flows"] href; flow runs
// are its Flows link plus "/runs"), so they follow the app's routes; if a
// link disappears, its tile or row just isn't clickable. The app keeps its
// list filters out of the URL, so the lists open unfiltered. Assigned to you
// opens the Content sub-tab, Asset publishes failed the Assets sub-tab and
// the two flow run rows the Automation sub-tab (each on its own list), and
// editions scroll to Scheduling.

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
  // showing them); if it fails, mark them all, and run onError for anything
  // else that needs to know.
  function when(promise, slots, show, onError) {
    promise.then(
      (value) => {
        if (slots[0].isConnected) show(value)
      },
      (error) => {
        slots.forEach((node) => fail(node, error))
        if (onError) onError(error)
      },
    )
  }

  // ---- wording -------------------------------------------------------------

  const number = (value) => Number(value).toLocaleString()
  const count = (value, one, many) =>
    `${number(value)} ${value === 1 ? one : many}`
  const percent = (part, whole) => `${Math.round((part / whole) * 100)}%`
  const orMore = (value, more) => (more ? `${number(value)}+` : number(value))
  // A period in words: "day", "7 days".
  const daysText = (days) => (days === 1 ? "day" : `${days} days`)

  // Up or down a chevron, drawn like the app's (Tabler) icons.
  function chevron(up) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.setAttribute("viewBox", "0 0 24 24")
    svg.setAttribute("role", "img")
    svg.setAttribute("aria-label", up ? "Up" : "Down")
    svg.setAttribute("class", "amplience-dashboard-home__change-icon")
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
    path.setAttribute("d", up ? "M6 15l6 -6l6 6" : "M6 9l6 6l6 -6")
    svg.appendChild(path)
    return svg
  }

  // Compared with the same number of days before into a tile's note:
  // "⌄ 37% vs. previous 7 days", or in words when there's no percentage.
  // The chevron and figure are in the text colour, not red or green, on
  // purpose: more isn't always better (failures) or worse.
  function change(node, now, before, days) {
    const previous = `previous ${daysText(days)}`
    const difference = before && Math.round(((now - before) / before) * 100)
    if (!difference) {
      fill(node, `${now && !before ? "None in" : "Same as"} the ${previous}`)
      return
    }
    const figure = el("span", "change")
    figure.append(chevron(difference > 0), `${Math.abs(difference)}%`)
    node.title = ""
    node.replaceChildren(figure, ` vs. ${previous}`)
  }

  // "2026-12" -> "1 January", when the credit allowance renews.
  function renews(period) {
    const [year, month] = String(period).split("-").map(Number)
    if (!year || !month) return ""
    return new Date(Date.UTC(year, month, 1)).toLocaleDateString(undefined, {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    })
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

  // Three lines of skeleton on the headline's own line height, about as long
  // as the sentence it stands in for.
  function headline() {
    const node = el("p", "headline")
    node.append(
      skeleton("92%"),
      document.createElement("br"),
      skeleton("100%"),
      document.createElement("br"),
      skeleton("45%"),
    )
    return node
  }

  // A tile's or row's link: an app page (a path, routed in place) or an
  // action on this page (a function).
  function linkTo(to, text, className) {
    if (typeof to === "string")
      return globalThis.AmplienceDashboardHomePanels.appLink(
        to,
        text,
        className,
      )
    const button = el("button", className, text)
    button.type = "button"
    button.addEventListener("click", to)
    return button
  }

  // ---- footnotes -----------------------------------------------------------
  //
  // The AI credit figures are the organisation's, not the hub's like the
  // rest. Their labels get a mark that shows the note as a tooltip and, when
  // clicked, scrolls to the notes at the foot of the page (a button, not a
  // #link, as the URL hash holds the dashboard's view). The tile is this
  // month's (the balance); Activity's row covers its days, which can reach
  // back into last month, so it has a note of its own.
  const NOTES = {
    "*": "this month by your organisation",
    "†": "by your organisation",
  }
  const noteId = (mark) =>
    `amplience-dashboard-home-note-${Object.keys(NOTES).indexOf(mark)}`

  function noted(node, mark) {
    const button = el("button", "footnote-mark", mark)
    button.type = "button"
    button.title = `${mark}${NOTES[mark]}`
    button.setAttribute("aria-label", `Note: ${NOTES[mark]}`)
    button.addEventListener("click", (event) => {
      event.stopPropagation()
      const note = document.getElementById(noteId(mark))
      if (!note) return
      note.scrollIntoView({
        block: "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      })
      note.focus({ preventScroll: true })
    })
    node.appendChild(button)
    return node
  }

  function footnotes() {
    const list = el("div", "footnotes")
    Object.entries(NOTES).forEach(([mark, text]) => {
      const note = el("p", "footnote", `${mark}${text}`)
      note.id = noteId(mark)
      note.tabIndex = -1 // focusable from its mark, not in the Tab order
      list.appendChild(note)
    })
    return list
  }

  // to: where the tile leads (see linkTo), if anywhere. mark: a footnote's
  // mark (see NOTES), if it has one.
  function stat(label, to, mark) {
    const tile = el("div", "stat")
    const value = slot("4ch")
    const note = slot("11ch")
    const valueRow = el("div", "stat-value")
    valueRow.appendChild(value)
    const noteRow = el("div", "stat-note")
    noteRow.appendChild(note)
    const title = to
      ? linkTo(to, label, "stat-label")
      : el("div", "stat-label", label)
    if (mark) noted(title, mark)
    tile.append(title, valueRow, noteRow)
    if (to) globalThis.AmplienceDashboardHomePanels.clickableRow(tile, title)
    return { tile, value, note }
  }

  // "Needs you" rows: label ... count. alert: a count above 0 shows in the
  // app's error colour (failures); a 0 is muted. to: where the row leads (see
  // linkTo), if anywhere; at 0 too, as the page is still the place to look.
  function needsYou(rows) {
    const { section, body } = card("Needs you")
    const list = el("ul", "rows")
    const slots = {}
    rows.forEach(({ key, label, alert, to }) => {
      const row = el("li", "row")
      const side = el("span", "row-side")
      const value = slot("2ch")
      side.appendChild(value)
      const title = to
        ? linkTo(to, label, "row-label")
        : el("span", "row-label", label)
      row.append(title, side)
      if (to) globalThis.AmplienceDashboardHomePanels.clickableRow(row, title)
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

  // ---- Activity: one row of daily bars per measure -----------------------
  //
  // Small multiples: the measures have different scales, so each row has its
  // own (no shared axis), with its total over the days shown beside it. One
  // hue, thin bars with rounded tops, a 2px gap; hovering a day names it and
  // its count.

  const DAY = 24 * 60 * 60 * 1000
  // Skeleton bar heights, repeated for as many days as are shown.
  const SKELETON_BARS = [40, 65, 50, 80, 30, 55, 70, 45, 60, 35, 75, 50, 65, 40]

  // Day index (0 = the last 24 hours) -> "Today", "Yesterday", "Mon 30 Nov".
  function dayLabel(index) {
    if (index === 0) return "Today"
    if (index === 1) return "Yesterday"
    return new Date(Date.now() - index * DAY).toLocaleDateString(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short",
    })
  }

  // measures: [key, label, footnote mark?]. length: how many days to show,
  // most recent last.
  function activity(measures, length) {
    const { section, head, body } = card("Activity")
    section.classList.add("amplience-dashboard-home__activity-card")
    head.appendChild(el("span", "panel-note", `Last ${length} days`))
    const grid = el("div", "activity")
    const tip = el("div", "tip")
    tip.hidden = true
    const rows = {}

    measures.forEach(([key, label, mark]) => {
      const name = el("div", "activity-label")
      const total = slot("3ch")
      const title = el("span", "activity-name", label)
      if (mark) noted(title, mark)
      name.append(title, total)
      const bars = el("div", "activity-bars")
      for (let day = 0; day < length; day++) {
        const bar = skeleton(null, "activity-skeleton")
        bar.style.height = `${SKELETON_BARS[day % SKELETON_BARS.length]}%`
        bars.appendChild(bar)
      }
      grid.append(name, bars)

      rows[key] = {
        node: total,
        // daily: most recent first. more: earlier days may be undercounted.
        show(daily, more) {
          const days = daily.slice(0, length)
          const max = Math.max(1, ...days)
          fill(
            total,
            orMore(
              days.reduce((sum, value) => sum + value, 0),
              more,
            ),
          )
          bars.setAttribute("role", "img")
          bars.setAttribute(
            "aria-label",
            `${label} per day, oldest first: ${days.slice().reverse().map(number).join(", ")}`,
          )
          bars.replaceChildren(
            ...days
              .slice()
              .reverse()
              .map((value, position) => {
                const index = days.length - 1 - position
                // The whole column is the hover target, not just the bar.
                const column = el("span", "activity-day")
                const bar = el("span", "activity-bar")
                bar.style.height = value
                  ? `${Math.max(6, (value / max) * 100)}%`
                  : "0"
                column.appendChild(bar)
                column.addEventListener("mouseenter", () => {
                  column.classList.add("is-active")
                  bars.classList.add("has-active")
                  tip.textContent = `${dayLabel(index)}: ${number(value)}`
                  tip.hidden = false
                  const box = section.getBoundingClientRect()
                  const spot = column.getBoundingClientRect()
                  tip.style.left = `${spot.left - box.left + spot.width / 2}px`
                  tip.style.top = `${spot.top - box.top}px`
                })
                column.addEventListener("mouseleave", () => {
                  column.classList.remove("is-active")
                  bars.classList.remove("has-active")
                  tip.hidden = true
                })
                return column
              }),
          )
        },
        fail(error) {
          fail(total, error)
          bars.replaceChildren()
        },
      }
    })

    // The time axis, under the bars only.
    const axis = el("div", "activity-axis")
    axis.append(el("span", "", `${length} days ago`), el("span", "", "Today"))
    grid.append(el("span"), axis)
    body.append(grid, tip)
    return { section, rows }
  }

  // ---- AI usage: the allowance used, split by feature ------------------------
  //
  // One bar: its track is the month's allowance, its fill the credits used
  // (from the balance). The fill is one segment per feature, sized by that
  // feature's share in the credit report. At rest the segments share one
  // colour, so it reads as a single meter; hovering it, or focusing it (Tab,
  // or a tap), colours them, opens 2px gaps between them and shows a key
  // floating under the bar, so the card doesn't change size.

  // Fixed per feature, so a colour always means the same thing. Checked for
  // colour-blind separation; the key's labels carry the meaning too.
  const FEATURE_COLOURS = {
    "Workforce flows": "#3590e4",
    "Alt text": "#f47230",
    Assistant: "#00b894",
    "Image editing": "#6a4ce2",
    Other: "#a3b1bf",
  }

  // Each feature's share of the allowance, in whole percents that add up to
  // the headline's rounded figure (largest remainder), so the key's numbers
  // sum to "N% of this month's allowance used" and match the segments' widths.
  function allowanceShares(parts, total, headline) {
    const exact = parts.map((item) => (item.credits / total) * headline)
    const whole = exact.map(Math.floor)
    const left = headline - whole.reduce((sum, value) => sum + value, 0)
    exact
      .map((value, index) => [value - whole[index], index])
      .sort((a, b) => b[0] - a[0])
      .slice(0, left)
      .forEach(([, index]) => whole[index]++)
    return whole.map((value, index) =>
      value === 0 && parts[index].credits > 0 ? "<1%" : `${value}%`,
    )
  }

  function usageMeter() {
    const meter = el("div", "meter")
    const track = el("div", "meter-track")
    track.tabIndex = 0
    track.setAttribute("role", "img")
    track.appendChild(skeleton(null, "meter-skeleton"))
    const key = el("div", "meter-key")
    meter.append(track, key)
    let used = null
    let allowance = 0
    let features = null

    function draw() {
      if (used === null) return
      const fraction = allowance ? Math.min(1, used / allowance) : 0
      const split = features && features.length ? features : null
      const parts = split || [{ name: "Other", credits: 1 }]
      const total = parts.reduce((sum, item) => sum + item.credits, 0)
      const fill = el("div", "meter-fill")
      fill.style.width = `${fraction * 100}%`
      fill.append(
        ...parts.map((item) => {
          const segment = el("span", "meter-segment")
          segment.style.flexGrow = String(item.credits / total)
          segment.style.setProperty(
            "--feature-colour",
            FEATURE_COLOURS[item.name] || FEATURE_COLOURS.Other,
          )
          return segment
        }),
      )
      track.replaceChildren(fill)
      const headline = Math.round((used / (allowance || 1)) * 100)
      const summary = `${headline}% of this month's AI credit allowance used`
      const shares = split ? allowanceShares(split, total, headline) : []
      track.setAttribute(
        "aria-label",
        split
          ? `${summary}, by feature: ${split.map((item, index) => `${item.name} ${shares[index]}`).join(", ")}`
          : summary,
      )

      meter.classList.toggle("has-split", Boolean(split))
      if (!split) {
        key.replaceChildren()
        return
      }
      const list = el("ul", "meter-key-list")
      list.append(
        ...split.map((item, index) => {
          const row = el("li", "meter-key-row")
          const swatch = el("span", "meter-swatch")
          swatch.style.setProperty(
            "--feature-colour",
            FEATURE_COLOURS[item.name] || FEATURE_COLOURS.Other,
          )
          row.append(
            swatch,
            el("span", "", item.name),
            el("span", "meter-key-value", shares[index]),
          )
          return row
        }),
      )
      key.replaceChildren(
        el("p", "meter-key-title", "Allowance used, by feature"),
        list,
      )
    }

    return {
      node: meter,
      // From the balance: credits used and the month's allowance.
      setTotal(usedCredits, allowanceCredits) {
        used = usedCredits
        allowance = allowanceCredits
        draw()
      },
      // From the credit report: [{ name, credits }], or null if unavailable.
      setSplit(list) {
        features = list
        draw()
      },
      fail() {
        meter.remove()
      },
    }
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

  // The icon bar's link for an area (content, assets, reviews, flows): the
  // app's own page for it on this hub, or null.
  function areaPath(area) {
    const link = document.querySelector(
      `[data-testid="icon-bar-link-${area}"][href]`,
    )
    return link ? link.getAttribute("href") : null
  }

  function mediaHubTag() {
    const link = document.querySelector(ASSETS_LINK)
    const match =
      link && (link.getAttribute("href") || "").match(/\/media\/([^/?#]+)/)
    return match ? decodeURIComponent(match[1]) : null
  }

  function show(figures, parts) {
    const {
      days,
      tiles,
      needs,
      cards,
      activityRows,
      meter,
      headlineNode,
      summary,
    } = parts

    when(
      figures.content,
      [
        tiles.edited.value,
        tiles.edited.note,
        needs.assigned.node,
        needs.changed.node,
        ...cards.content.lines,
        activityRows.edited.node,
      ],
      (c) => {
        activityRows.edited.show(c.daily)
        fill(tiles.edited.value, number(c.edited))
        change(tiles.edited.note, c.edited, c.editedBefore, days)
        if (c.assignedToMe === null)
          fail(needs.assigned.node, new Error("Couldn't tell who you are."))
        else needs.assigned.set(c.assignedToMe)
        needs.changed.set(c.changedSincePublished)
        fill(
          cards.content.lines[0],
          count(c.total, "content item", "content items"),
        )
        fill(
          cards.content.lines[1],
          c.total
            ? `${percent(c.latest, c.total)} published at their latest version`
            : "Nothing published yet",
        )
      },
      (error) => activityRows.edited.fail(error),
    )

    when(figures.editions, [needs.editions.node], (e) =>
      needs.editions.set(e.startingSoon),
    )

    when(figures.reviews, [needs.reviews.node], (r) =>
      needs.reviews.set(r.open),
    )

    when(figures.flows, [cards.flows.lines[0]], (f) =>
      fill(
        cards.flows.lines[0],
        `${number(f.enabled)} of ${orMore(f.flows, f.flowsMore)} flows enabled`,
      ),
    )

    when(
      figures.runs,
      [
        tiles.runs.value,
        tiles.runs.note,
        needs.waiting.node,
        needs.failed.node,
        cards.flows.lines[1],
        activityRows.runs.node,
      ],
      (f) => {
        activityRows.runs.show(f.daily, f.runsBeforeMore)
        fill(tiles.runs.value, orMore(f.runs, f.runsMore))
        if (f.finished)
          fill(tiles.runs.note, `${percent(f.succeeded, f.finished)} succeeded`)
        else change(tiles.runs.note, f.runs, f.runsBefore, days)
        needs.waiting.set(f.waiting, f.waitingMore)
        needs.failed.set(f.failed, f.runsMore)
        fill(
          cards.flows.lines[1],
          f.busiest
            ? `Most runs: ${f.busiest}`
            : `No runs in the last ${daysText(days)}`,
        )
      },
      (error) => activityRows.runs.fail(error),
    )

    when(
      figures.usage,
      [activityRows.credits.node],
      (u) => {
        activityRows.credits.show(u.daily)
        meter.setSplit(u.features)
      },
      (error) => {
        activityRows.credits.fail(error)
        meter.setSplit(null) // the meter still shows the total, just not split
      },
    )

    when(
      figures.credits,
      [tiles.credits.value, tiles.credits.note, ...cards.ai.lines],
      (c) => {
        fill(tiles.credits.value, number(c.used))
        fill(
          tiles.credits.note,
          `${number(c.left)} of ${number(c.allowance)} left this month`,
        )
        fill(
          cards.ai.lines[0],
          c.allowance
            ? `${percent(c.used, c.allowance)} of this month's allowance used`
            : "No AI credit allowance",
        )
        const date = renews(c.period)
        fill(cards.ai.lines[1], date ? `Allowance renews on ${date}` : "")
        if (c.allowance) meter.setTotal(c.used, c.allowance)
        else meter.fail()
      },
      () => meter.fail(),
    )

    when(
      figures.assets,
      [
        tiles.added.value,
        tiles.added.note,
        needs.publishFailed.node,
        ...cards.assets.lines,
        activityRows.added.node,
      ],
      (a) => {
        activityRows.added.show(a.daily)
        fill(tiles.added.value, number(a.added))
        change(tiles.added.note, a.added, a.addedBefore, days)
        needs.publishFailed.set(a.publishFailed)
        fill(
          cards.assets.lines[0],
          `${count(a.total, "asset", "assets")}${a.total ? `, ${percent(a.published, a.total)} published` : ""}`,
        )
        fill(
          cards.assets.lines[1],
          a.images
            ? `${percent(a.imagesWithAlt, a.images)} of images have alt text`
            : "No images yet",
        )
      },
      (error) => activityRows.added.fail(error),
    )

    // The headline, from whichever main groups loaded.
    Promise.allSettled([
      figures.content,
      figures.assets,
      figures.runs,
      figures.credits,
    ]).then((results) => {
      if (!headlineNode.isConnected) return
      const [c, a, f, cr] = results.map((result) =>
        result.status === "fulfilled" ? result.value : null,
      )
      const sentences = []
      const edited =
        c &&
        `${number(c.edited)} content ${c.edited === 1 ? "item was" : "items were"} edited`
      const added =
        a &&
        `${number(a.added)} ${a.added === 1 ? "asset was" : "assets were"} added`
      if (edited || added)
        sentences.push(
          `In the last ${daysText(days)}, ${[edited, added].filter(Boolean).join(" and ")}.`,
        )
      if (f) {
        const times =
          f.runs === 1 && !f.runsMore
            ? "once"
            : `${orMore(f.runs, f.runsMore)} times`
        sentences.push(
          f.runs
            ? `Workforce flows ran ${times}${f.finished ? `, and ${percent(f.succeeded, f.finished)} of the finished runs succeeded` : ""}.`
            : "No Workforce flows ran.",
        )
      }
      if (cr && cr.allowance)
        sentences.push(
          `This month the organisation has used ${number(cr.used)} of its ${number(cr.allowance)} AI credits.`,
        )
      if (sentences.length) headlineNode.textContent = sentences.join(" ")
      else headlineNode.remove()
      summary.setAttribute("aria-busy", "false")
    })
  }

  // ---- entry ---------------------------------------------------------------

  function render(container, hub, { open, days = 7 }) {
    const period = globalThis.AmplienceDashboardHomeFigures.periodFor(days)
    const summary = el("div", "summary")
    summary.setAttribute("aria-busy", "true")
    const headlineNode = headline()

    const panels = globalThis.AmplienceDashboardHomePanels
    const scheduling = hub
      ? panels.scheduling(hub)
      : panels.skeletonCard("Scheduling")
    const content = areaPath("content")
    const assets = areaPath("assets")
    const runs = areaPath("flows") && `${areaPath("flows")}/runs`
    const reviews = areaPath("reviews")
    const toScheduling = () =>
      scheduling.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      })

    const tiles = {
      edited: stat("Content items edited", content),
      added: stat("Assets added", assets),
      runs: stat("Flow runs", runs),
      credits: stat("AI credits used", null, "*"),
    }
    const stats = el("div", "stats")
    stats.append(...Object.values(tiles).map((tile) => tile.tile))

    const needs = needsYou([
      { key: "assigned", label: "Assigned to you", to: () => open("content") },
      { key: "reviews", label: "Reviews open", to: reviews },
      {
        key: "waiting",
        label: "Flow runs waiting for input",
        to: () => open("automation", { tab: "waiting" }),
      },
      {
        key: "failed",
        label: `Flow runs failed in the last ${daysText(days)}`,
        alert: true,
        to: () => open("automation", { tab: "failed" }),
      },
      {
        key: "publishFailed",
        label: "Asset publishes failed",
        alert: true,
        to: () => open("assets"),
      },
      {
        key: "changed",
        label: "Content changed since last published",
        to: content,
      },
      {
        key: "editions",
        label: "Editions starting in the next 48 hours",
        to: toScheduling,
      },
    ])
    const trends = activity(
      [
        ["edited", "Content items edited"],
        ["added", "Assets added"],
        ["runs", "Flow runs"],
        ["credits", "AI credits used", "†"],
      ],
      period.activity,
    )
    const middle = el("div", "summary-row")
    middle.append(needs.section, trends.section)

    const cards = {
      content: product(
        "Content",
        "content",
        ["View content report", "content"],
        open,
      ),
      assets: product(
        "Assets",
        "assets",
        ["View asset report", "assets"],
        open,
      ),
      flows: product(
        "Automation",
        "flows",
        ["View automation report", "automation"],
        open,
      ),
      ai: product("AI usage", "ai", null, open),
    }
    const products = el("div", "products")
    products.append(...Object.values(cards).map((item) => item.section))
    // AI usage: the allowance meter between its two lines.
    const meter = usageMeter()
    cards.ai.lines[1].parentNode.before(meter.node)

    const bottom = el("div", "summary-row")
    bottom.append(scheduling, panels.updates())

    // The AI briefing: each concern links where its area's work is done.
    const areaLinks = {
      content: () => open("content"),
      reviews,
      assets: () => open("assets"),
      automation: () => open("automation"),
      scheduling: toScheduling,
    }
    const briefing = globalThis.AmplienceDashboardHomeBriefing.render(hub, {
      days,
      link: (area, text, className) =>
        areaLinks[area] ? linkTo(areaLinks[area], text, className) : null,
    })
    const intro = el("div", "intro")
    intro.append(headlineNode, briefing.button)

    summary.append(
      intro,
      briefing.card,
      stats,
      middle,
      products,
      bottom,
      footnotes(),
    )
    container.replaceChildren(summary)
    if (!hub) return

    const figures = globalThis.AmplienceDashboardHomeFigures.load(hub, {
      orgName: decodeURIComponent(window.location.pathname.split("/")[1] || ""),
      mediaHubTag: mediaHubTag(),
      days,
    })
    briefing.use(figures)
    show(figures, {
      days,
      tiles,
      needs: needs.slots,
      cards,
      activityRows: trends.rows,
      meter,
      headlineNode,
      summary,
    })
  }

  globalThis.AmplienceDashboardHomeSummary = { render: render }
})()
