// Dashboard Home - "Automation" sub-tab of the Overview dashboard (new UI only)
//
// Workforce for the hub, laid out like the Content and Assets sub-tabs:
//
//  - Needs attention: flow runs that failed in the last 30 days (with the
//    run's error message), runs waiting for input, and open review tasks;
//    a tab each, with counts
//  - Recent runs: the latest runs and what started them
//  - Flows: a table of the hub's flows with their status, trigger, runs and
//    success rate over the last 30 days, and last run
//
// Runs and flows open in the app (/<org>/flows/<hub>/<flowId>[/run/<runId>],
// with GraphQL ids, as the app's own links; the base is the icon bar's Flows
// link). Review tasks open the Reviews page: a single review's address isn't
// known yet.
//
// Data: GraphQL (cmsHub.contentFlows, .contentFlowRuns, .contentReviewTasks),
// with the signed-in user's token. The run counts and the badges' counts
// come from dashboard-home.figures.js's 30-day figures, the same as the
// Summary's 30-day view. Asking a run for more than its flow's id has made
// the API send back no hub on some hubs (see figures.js), so a list whose
// extra fields (error events, who started it) get no hub is asked again
// without them. Counted over 30 days whatever the Summary's period: fewer
// days of runs is often too few to judge a success rate.
//
// Exposed as globalThis.AmplienceDashboardHomeAutomation.render(container,
// hub, { tab }), tab being the Needs attention tab to open on ("failed",
// "waiting" or "reviews"). With no hub yet only the outline is drawn.

;(function () {
  "use strict"

  if (globalThis.AmplienceDashboardHomeAutomation) {
    return
  }

  const DAYS = 30
  const DAY = 24 * 60 * 60 * 1000
  const FLOWS_LINK = '[data-testid="icon-bar-link-flows"]'
  const REVIEWS_LINK = '[data-testid="icon-bar-link-reviews"]'
  // [key, tab label, empty text]
  const ATTENTION = [
    ["failed", "Failed", `No runs have failed in the last ${DAYS} days.`],
    ["waiting", "Waiting for input", "No runs are waiting for input."],
    ["reviews", "Reviews", "No reviews are open."],
  ]
  // A trigger's action -> how it's named; others are named from the action.
  const TRIGGERS = { "webhook-trigger": "Webhook", "form-trigger": "Form", "schedule-trigger": "Schedule" }
  const STATUSES = { ENABLED: "Enabled", DISABLED: "Disabled", QUARANTINED: "Quarantined" }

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

  const host = () => globalThis.AmplienceDashboardHomeHost
  const panels = () => globalThis.AmplienceDashboardHomePanels
  const nodes = (connection) => ((connection && connection.edges) || []).map((edge) => edge.node)
  const percent = (part, whole) => `${Math.round((part / whole) * 100)}%`

  function linkBase(selector) {
    const link = document.querySelector(`${selector}[href]`)
    return link ? link.getAttribute("href") : null
  }

  // ---- data ----------------------------------------------------------------

  const PAGE = 50 // the API's largest page
  const MAX_FLOW_PAGES = 10

  const FLOWS_QUERY = (extra) => `query DashboardHomeAutomationFlows($id: ID!, $after: String) {
    cmsHub(id: $id) { contentFlows(first: ${PAGE}, after: $after) {
      pageInfo { hasNextPage endCursor } edges { node { id label status ${extra} } }
    } }
  }`

  const RUNS_QUERY = (filter, extra) => `query DashboardHomeAutomationRuns($id: ID!, $first: Int!) {
    cmsHub(id: $id) { contentFlowRuns(first: $first${filter}) {
      pageInfo { hasNextPage } edges { node { id status createdDate flow { id } ${extra} } }
    } }
  }`

  const REVIEWS_QUERY = `query DashboardHomeAutomationReviews($id: ID!, $first: Int!) {
    cmsHub(id: $id) { contentReviewTasks(first: $first, filter: { status: [OPEN, CHECKED_OUT] },
      sortBy: { key: DUE_DATE, order: ASC }) {
      pageInfo { hasNextPage } edges { node { id label status createdDate dueDate } }
    } }
  }`

  // Ask with the extra fields; if that gets no hub, ask again without them.
  async function hubQuery(withExtra, withoutExtra, variables) {
    const data = await host().graphql(withExtra, variables)
    if (data && data.cmsHub) return data.cmsHub
    const plain = await host().graphql(withoutExtra, variables)
    if (plain && plain.cmsHub) return plain.cmsHub
    throw new Error("The API sent back nothing for this hub.")
  }

  async function loadFlows(id) {
    const flows = []
    let after = null
    for (let page = 0; page < MAX_FLOW_PAGES; page++) {
      const hub = await hubQuery(FLOWS_QUERY("lastRunDate triggers { action }"), FLOWS_QUERY(""), { id, after })
      flows.push(...nodes(hub.contentFlows))
      if (!hub.contentFlows.pageInfo.hasNextPage) break
      after = hub.contentFlows.pageInfo.endCursor
    }
    return flows
  }

  // filter: a GraphQL filter argument (or ""); extra: more run fields.
  async function loadRuns(id, size, filter, extra) {
    const hub = await hubQuery(RUNS_QUERY(filter, extra), RUNS_QUERY(filter, ""), { id, first: size })
    const connection = hub.contentFlowRuns
    return { runs: nodes(connection), more: Boolean(connection && connection.pageInfo.hasNextPage) }
  }

  // The run's error message: the last error event's.
  function runError(run) {
    const errors = nodes(run.events).filter((event) => event && event.message)
    return errors.length ? errors[errors.length - 1].message : ""
  }

  function startedBy(run) {
    const invoker = run.invoker
    if (!invoker) return ""
    if (invoker.__typename === "WebhookListener") return `Webhook: ${invoker.label || "unnamed"}`
    return invoker.name ? `Run by ${invoker.name}` : "Run by hand"
  }

  // "Due in 2 days", "Overdue: 3 days ago", "No due date".
  function due(task) {
    if (!task.dueDate) return "No due date"
    const node = el("span")
    const overdue = Date.parse(task.dueDate) < Date.now()
    node.append(overdue ? "Overdue: " : "Due ", panels().timeAgo(task.dueDate))
    return node
  }

  // ---- panels --------------------------------------------------------------

  function runRow(run, links, labels, subtitle) {
    const { row, appLink, statusIcon } = panels()
    const flowId = run.flow && run.flow.id
    const name = (flowId && labels.get(flowId)) || "Deleted flow"
    const title = links.flows && flowId
      ? appLink(`${links.flows}/${flowId}/run/${run.id}`, name)
      : el("span", "row-title", name)
    return row(title, subtitle, panels().timeAgo(run.createdDate), null, statusIcon(run.status))
  }

  function reviewRow(task, links) {
    const { row, appLink } = panels()
    const label = task.label || "Untitled review"
    const title = links.reviews ? appLink(links.reviews, label) : el("span", "row-title", label)
    const subtitle = el("span")
    subtitle.append(due(task), task.status === "CHECKED_OUT" ? " · Checked out" : "")
    return row(title, subtitle, panels().timeAgo(task.createdDate))
  }

  function attentionPanel(id, links, labelsLoaded, counts, firstTab) {
    const { card, tabBar, pagedList } = panels()
    const { section, head, body } = card("Needs attention")
    const listArea = el("div", "list")
    let tab = ATTENTION.some(([key]) => key === firstTab) ? firstTab : ATTENTION[0][0]
    const since = Date.now() - DAYS * DAY

    const reload = pagedList(listArea, async (size) => {
      const which = tab
      if (which === "reviews") {
        const hub = await hubQuery(REVIEWS_QUERY, REVIEWS_QUERY, { id, first: size })
        const tasks = nodes(hub.contentReviewTasks)
        const more = hub.contentReviewTasks.pageInfo.hasNextPage
        return { rows: tasks.map((task) => reviewRow(task, links)), total: tasks.length + (more ? 1 : 0) }
      }
      const labels = await labelsLoaded
      if (which === "waiting") {
        const { runs, more } = await loadRuns(id, size, ", filter: { statuses: [PAUSED] }", "")
        return {
          rows: runs.map((run) => runRow(run, links, labels, "Waiting for input")),
          total: runs.length + (more ? 1 : 0),
        }
      }
      // Failed, newest first, within the last DAYS days only.
      const { runs, more } = await loadRuns(id, size, ", filter: { statuses: [FAILED] }",
        "events(last: 5) { edges { node { ... on ContentFlowErrorEvent { message } ... on ContentFlowActionErrorEvent { message } } } }")
      const recent = runs.filter((run) => Date.parse(run.createdDate) >= since)
      return {
        rows: recent.map((run) => runRow(run, links, labels, runError(run) || "Failed")),
        total: recent.length + (more && recent.length === runs.length ? 1 : 0),
      }
    }, () => ATTENTION.find(([key]) => key === tab)[2])

    const bar = tabBar(ATTENTION.map(([key, label]) => [key, label]), tab, (key) => {
      tab = key
      reload()
    })
    counts.then((values) => {
      ATTENTION.forEach(([key]) => {
        const value = values[key]
        if (value && value.count) {
          bar.querySelector(`[data-key="${key}"]`).append(" ", el("span", "badge", `${value.count.toLocaleString()}${value.more ? "+" : ""}`))
        }
      })
    }, () => {})
    head.appendChild(bar)
    body.appendChild(listArea)
    return section
  }

  function recentPanel(id, links, labelsLoaded) {
    const { section, body } = panels().card("Recent runs")
    const listArea = el("div", "list")
    panels().pagedList(listArea, async (size) => {
      const [labels, { runs, more }] = await Promise.all([
        labelsLoaded,
        loadRuns(id, size, "", "invoker { __typename ... on User { name } ... on WebhookListener { label } }"),
      ])
      return { rows: runs.map((run) => runRow(run, links, labels, startedBy(run))), total: runs.length + (more ? 1 : 0) }
    }, "No flows have run in this hub yet.")
    body.appendChild(listArea)
    return section
  }

  // ---- flows table ---------------------------------------------------------

  function trigger(flow) {
    const names = (flow.triggers || []).map((item) => TRIGGERS[item.action] ||
      String(item.action || "").replace(/-trigger$/, "").replace(/^./, (c) => c.toUpperCase()))
    return names.filter(Boolean).join(", ") || "—"
  }

  const COLUMNS = [["Flow", ""], ["Status", ""], ["Trigger", ""], ["Runs", "number"], ["Succeeded", "number"], ["Last run", "number"]]

  function tableShell() {
    const table = el("table", "flows")
    const head = el("thead")
    const headRow = el("tr")
    COLUMNS.forEach(([label, kind]) => {
      const cell = el("th", kind ? `cell-${kind}` : "", label)
      cell.scope = "col"
      headRow.appendChild(cell)
    })
    head.appendChild(headRow)
    const body = el("tbody")
    table.append(head, body)
    return { table, body }
  }

  // Skeleton rows on the real cells, so the table doesn't jump.
  function skeletonTable(count) {
    const { table, body } = tableShell()
    table.setAttribute("aria-hidden", "true")
    for (let index = 0; index < count; index++) {
      const row = el("tr")
      COLUMNS.forEach(([, kind], column) => {
        const cell = el("td", kind ? `cell-${kind}` : "")
        cell.appendChild(panels().skeleton(column ? "4em" : `${40 + ((index * 17) % 35)}%`))
        row.appendChild(cell)
      })
      body.appendChild(row)
    }
    return table
  }

  function flowsTable(flows, perFlow, links) {
    const { table, body } = tableShell()
    const stats = (flow) => perFlow.get(flow.id) || { runs: 0, finished: 0, succeeded: 0 }
    const lastRun = (flow) => (flow.lastRunDate ? Date.parse(flow.lastRunDate) : 0)
    flows
      .slice()
      .sort((a, b) => stats(b).runs - stats(a).runs || lastRun(b) - lastRun(a) || String(a.label).localeCompare(String(b.label)))
      .forEach((flow) => {
        const { runs, finished, succeeded } = stats(flow)
        const row = el("tr")
        const name = flow.label || "Untitled flow"
        const title = links.flows ? panels().appLink(`${links.flows}/${flow.id}`, name) : el("span", "row-title", name)
        title.title = name // in full, if it's cut short
        const status = el("span", "flow-status", STATUSES[flow.status] || flow.status || "—")
        status.dataset.status = String(flow.status || "").toLowerCase()
        // Coloured by the rate itself (CSS turns it into red to green).
        const rate = el("td", "cell-number", finished ? percent(succeeded, finished) : "—")
        if (finished) {
          rate.classList.add("amplience-dashboard-home__success")
          rate.style.setProperty("--amplience-dashboard-home-success", String(Math.round((succeeded / finished) * 100)))
        }
        const when = el("td", "cell-number")
        when.append(flow.lastRunDate ? panels().timeAgo(flow.lastRunDate) : "Never")
        const nameCell = el("td")
        nameCell.appendChild(title)
        const statusCell = el("td")
        statusCell.appendChild(status)
        row.append(
          nameCell,
          statusCell,
          el("td", "", trigger(flow)),
          el("td", "cell-number", runs.toLocaleString()),
          rate,
          when,
        )
        if (links.flows) panels().clickableRow(row, title)
        body.appendChild(row)
      })
    return table
  }

  function flowsCard() {
    const { section, head, body } = panels().card("Flows")
    section.classList.add("amplience-dashboard-home__flows-card")
    head.appendChild(el("span", "panel-note", `Runs in the last ${DAYS} days`))
    body.appendChild(skeletonTable(4))
    return { section, body }
  }

  // ---- entry ---------------------------------------------------------------

  async function render(container, hub, options) {
    const panelsApi = panels()
    const top = el("div", "panels")
    top.append(panelsApi.skeletonCard("Needs attention"), panelsApi.skeletonCard("Recent runs"))
    const table = flowsCard()
    const page = el("div", "automation")
    page.append(top, table.section)
    container.replaceChildren(page)
    if (!hub) return

    const orgName = decodeURIComponent(window.location.pathname.split("/")[1] || "")
    const links = { flows: linkBase(FLOWS_LINK), reviews: linkBase(REVIEWS_LINK) }
    const figures = globalThis.AmplienceDashboardHomeFigures
    let id
    try {
      id = await figures.cmsHubId(hub, { orgName })
    } catch (error) {
      if (container.isConnected) {
        container.replaceChildren(el("p", "message", `Couldn't load Workforce for this hub: ${errorText(error)}`))
      }
      return
    }
    if (!container.isConnected) return

    // The same 30-day figures as the Summary's (cached between the two).
    const loaded = figures.load(hub, { orgName, days: DAYS })
    const flowsLoaded = loadFlows(id)
    const labelsLoaded = flowsLoaded.then(
      (flows) => new Map(flows.map((flow) => [flow.id, flow.label])),
      () => new Map(),
    )
    const counts = Promise.allSettled([loaded.runs, loaded.reviews]).then(([runs, reviews]) => ({
      failed: runs.status === "fulfilled" ? { count: runs.value.failed, more: runs.value.runsMore } : null,
      waiting: runs.status === "fulfilled" ? { count: runs.value.waiting, more: runs.value.waitingMore } : null,
      reviews: reviews.status === "fulfilled" ? { count: reviews.value.open } : null,
    }))

    top.replaceChildren(
      attentionPanel(id, links, labelsLoaded, counts, options && options.tab),
      recentPanel(id, links, labelsLoaded),
    )

    try {
      const [flows, runs] = await Promise.all([flowsLoaded, loaded.runs])
      if (!container.isConnected) return
      const parts = [flows.length ? flowsTable(flows, runs.perFlow, links) : el("p", "message", "There are no flows in this hub yet.")]
      if (runs.runsMore) {
        parts.push(el("p", "table-note", `Counted from the latest ${runs.runs.toLocaleString()} runs; there were more.`))
      }
      table.body.replaceChildren(...parts)
    } catch (error) {
      if (container.isConnected) table.body.replaceChildren(el("p", "message", `Couldn't load the flows: ${errorText(error)}`))
    }
  }

  globalThis.AmplienceDashboardHomeAutomation = { render: render }
})()
