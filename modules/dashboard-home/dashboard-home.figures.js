// Dashboard Home - figures for the Summary sub-tab (new UI only)
//
// Loads the numbers the Summary shows, for the hub chosen in the hub picker
// (AI credits are organisation-wide). Each group loads, and can fail, on its
// own, so one slow or refused API doesn't hold up the rest.
//
//  - content   CMS facets: items edited in the period (and the one before,
//              and per day), assigned to you, published at their latest
//              version or changed since (Content Management API)
//  - editions  editions starting in the next 48 hours
//  - flows     Workforce flows, how many are enabled (GraphQL)
//  - runs      flow runs in the period (and the one before, and per day),
//              how many succeeded, failed or are waiting, the busiest flow
//              and the flows that failed (GraphQL)
//  - reviews   review tasks open, and counts by status (GraphQL)
//  - credits   the organisation's AI credit balance this month (GraphQL)
//  - usage     where and when AI credits went: per feature this month, per
//              day (the organisation's credit reports)
//  - assets    DAM facets: assets added in the period (and the one before,
//              and per day), published, failed publishes, images with alt
//              text (DAM API)
//
// The period is the Summary's number of days, 7 or 30 from its switch
// (periodFor): figures cover it and compare it with the same length before;
// Activity's per-day counts cover the period, but at least 14 days.
//
// "Per day" means rolling 24-hour windows back from now (index 0 is the last
// 24 hours), the way the APIs' relative date ranges work.
//
// Finding the GraphQL ids: one query lists the user's organisations with
// their CMS and media hubs; the organisation is matched by name (the first
// URL segment) and the CMS hub by name. The media hub is the one whose `tag`
// matches the icon bar's Assets link (/<org>/media/<tag>), which the app
// points at the media hub that goes with the current hub; failing that, the
// organisation's only media hub.
//
// Results are kept for a minute per hub, so switching sub-tabs doesn't
// refetch everything.
//
// Exposed as globalThis.AmplienceDashboardHomeFigures.load(hub, { orgName,
// mediaHubTag, days }), which returns { context, content, editions, flows,
// runs, reviews, credits, usage, assets }, each a promise; periodFor(days);
// mediaHub(hub, { orgName, mediaHubTag }), the media hub for the Assets tab;
// and cmsHubId(hub, { orgName }), the hub's GraphQL id for the Automation tab.

;(function () {
  "use strict"

  if (globalThis.AmplienceDashboardHomeFigures) {
    return
  }

  const DAY = 24 * 60 * 60 * 1000
  const SOON = 2 * DAY // editions "starting soon"
  const PAGE = 50 // the GraphQL API's largest page
  // Flow runs have no date filter, so they're read back page by page, capped:
  // reaching back 14 days (7-day period) or 60 (30-day period).
  const MAX_RUN_PAGES = (days) => (days > 7 ? 20 : 10)
  const MAX_FLOW_PAGES = 4
  const KEEP_FOR = 60 * 1000

  function host() {
    return globalThis.AmplienceDashboardHomeHost
  }

  const cache = new Map()

  // One load per key at a time, its result kept for KEEP_FOR (failures aren't
  // kept, so they're retried next time).
  function remember(key, load) {
    const hit = cache.get(key)
    if (hit && Date.now() - hit.at < KEEP_FOR) return hit.promise
    const promise = load()
    cache.set(key, { at: Date.now(), promise })
    promise.catch(() => cache.delete(key))
    return promise
  }

  const sum = (list) => (list || []).reduce((total, entry) => total + Number(entry.count), 0)
  const countOf = (list, id) => Number(((list || []).find((entry) => entry._id === id) || {}).count || 0)
  const nodes = (connection) => ((connection && connection.edges) || []).map((edge) => edge.node)

  // A GraphQL global id ("MediaHub:<uuid>", base64) -> the raw id.
  function rawId(globalId) {
    return atob(globalId).split(":").slice(1).join(":")
  }

  // ---- CMS -----------------------------------------------------------------

  // A Summary period of `days` (7 or 30 from the switch, up to 30 from the
  // URL): the figures cover the last `days` and compare them with the `days`
  // before; Activity shows `activity` days (at least 14, so a 7-day period
  // shows the comparison too).
  // `reach` is how far back anything needs to go.
  function periodFor(days) {
    const activity = Math.max(14, days)
    return { days, activity, reach: Math.max(activity, 2 * days) }
  }

  // The day counts to ask cumulative totals for: every day of Activity
  // (1, 2, ... activity), plus the period and twice it, for the comparison.
  function dayNumbers(period) {
    const numbers = Array.from({ length: period.activity }, (_, index) => index + 1)
    return Array.from(new Set(numbers.concat(period.days, 2 * period.days)))
  }

  // From cumulative totals by day count ({ 1: n, 2: n, ... }): the period's
  // total, the one before it, and one count per day for Activity (most recent
  // first). The days are rolling 24-hour windows back from now.
  function split(period, totals) {
    const daily = []
    for (let day = 1; day <= period.activity; day++) daily.push(totals[day] - (day > 1 ? totals[day - 1] : 0))
    return { now: totals[period.days], before: totals[2 * period.days] - totals[period.days], daily }
  }

  async function content(hub, me, period) {
    const fields = [
      { facetAs: "ENUM", field: "schema" },
      { facetAs: "ENUM", field: "assignees" },
      { facetAs: "ENUM", field: "publishingStatus" },
      // Cumulative: edited in the last 1, 2, ... days (see dayNumbers).
      ...dayNumbers(period).map((day) => ({
        facetAs: "DATE", field: "lastModifiedDate", name: `d${day}`, range: { start: "NOW", end: `-${day}:DAYS` },
      })),
    ]
    const query = encodeURIComponent('status:"ACTIVE"')
    const result = await host().api(
      "POST",
      `/hubs/${encodeURIComponent(hub.id)}/content-items/facet?query=${query}&size=1`,
      { fields, returnEntities: false },
    )
    const facets = (result.data && result.data._facets) || {}
    const edits = split(period, Object.fromEntries(dayNumbers(period).map((day) => [day, sum(facets[`d${day}`])])))
    return {
      total: sum(facets.schema),
      edited: edits.now,
      editedBefore: edits.before,
      daily: edits.daily,
      assignedToMe: me ? countOf(facets.assignees, me) : null,
      latest: countOf(facets.publishingStatus, "LATEST"),
      changedSincePublished: countOf(facets.publishingStatus, "EARLIER"),
    }
  }

  // Editions starting in the next 48 hours (bounded=true with only a start:
  // editions that start after now, soonest first).
  async function editions(hub) {
    const now = Date.now()
    const params = new URLSearchParams({
      hubId: hub.id,
      rangeStart: new Date(now).toISOString(),
      bounded: "true",
      sort: "start,asc",
      size: String(PAGE),
    })
    const result = await host().api("GET", `/editions/search/findByDate?${params}`)
    const list = (result.data && result.data._embedded && result.data._embedded.editions) || []
    return { startingSoon: list.filter((edition) => Date.parse(edition.start) < now + SOON).length }
  }

  // ---- GraphQL ids ---------------------------------------------------------

  const CONTEXT_QUERY = `query DashboardHomeContext {
    viewer { organizations(first: 100) { edges { node {
      id name cmsHubs { id name } mediaHubs { id tag }
    } } } }
  }`

  async function context(hub, orgName) {
    const data = await host().graphql(CONTEXT_QUERY)
    const organizations = nodes(data.viewer && data.viewer.organizations)
    const hasHub = (org) => (org.cmsHubs || []).some((cmsHub) => cmsHub.name === hub.name)
    const org = organizations.find((candidate) => candidate.name === orgName && hasHub(candidate)) ||
      organizations.find(hasHub)
    if (!org) throw new Error("Couldn't find this hub's organisation.")
    return {
      orgId: org.id,
      cmsHubId: org.cmsHubs.find((cmsHub) => cmsHub.name === hub.name).id,
      mediaHubs: (org.mediaHubs || []).map((mediaHub) => ({ tag: mediaHub.tag, id: rawId(mediaHub.id) })),
    }
  }

  // ---- Workforce -----------------------------------------------------------

  const FLOWS_QUERY = `query DashboardHomeFlows($id: ID!, $after: String) {
    cmsHub(id: $id) { contentFlows(first: ${PAGE}, after: $after) {
      pageInfo { hasNextPage endCursor } edges { node { id label status } }
    } }
  }`

  // A run's flow is asked for by id only: asking for its label makes the API
  // answer with no hub at all (cmsHub: null, and no error) on some hubs
  // (verified 2026-12-10), so labels come from the flows list instead.
  const RUN_FIELDS = `pageInfo { hasNextPage endCursor } edges { node { status createdDate flow { id } } }`

  // Two queries, as a null status filter makes the API answer "User is not
  // authenticated" (verified 2026-12-10); leaving the filter out works.
  const RUNS_QUERY = `query DashboardHomeRuns($id: ID!, $after: String) {
    cmsHub(id: $id) { contentFlowRuns(first: ${PAGE}, after: $after) { ${RUN_FIELDS} } }
  }`

  const RUNS_BY_STATUS_QUERY = `query DashboardHomeRunsByStatus($id: ID!, $after: String, $statuses: [ContentFlowRunStatus!]) {
    cmsHub(id: $id) { contentFlowRuns(first: ${PAGE}, after: $after, filter: { statuses: $statuses }) { ${RUN_FIELDS} } }
  }`

  // Up to maxPages pages of a connection, stopping early when done(page) says
  // so. Resolves to { items, more } (more: there were pages left unread).
  async function pages(query, variables, pick, maxPages, done) {
    const items = []
    let after = null
    for (let page = 0; page < maxPages; page++) {
      const data = await host().graphql(query, Object.assign({}, variables, { after }))
      // The API can answer with no hub and no error (see RUN_FIELDS).
      if (!data || !data.cmsHub) throw new Error("The API sent back nothing for this hub.")
      const connection = pick(data)
      const batch = nodes(connection)
      items.push(...batch)
      if (!connection.pageInfo.hasNextPage) return { items, more: false }
      if (done && done(batch)) return { items, more: false }
      after = connection.pageInfo.endCursor
    }
    return { items, more: true }
  }

  // The hub's flows: how many, how many enabled, and their labels by id.
  async function flows(ctx) {
    const flowList = await pages(FLOWS_QUERY, { id: ctx.cmsHubId }, (data) => data.cmsHub.contentFlows, MAX_FLOW_PAGES)
    const labels = new Map(flowList.items.map((flow) => [flow.id, flow.label]))
    return {
      flows: flowList.items.length,
      flowsMore: flowList.more,
      enabled: flowList.items.filter((flow) => flow.status === "ENABLED").length,
      quarantined: flowList.items.filter((flow) => flow.status === "QUARANTINED").length,
      labels,
    }
  }

  // The hub's flow runs in the period (and the one before, and per day).
  // Loaded apart from flows(), so a problem with runs doesn't hide the flow
  // count; the busiest flow is named from flows() if that loaded.
  async function runs(ctx, flowsLoaded, period) {
    const now = Date.now()
    const windowStart = now - period.days * DAY
    const before = now - 2 * period.days * DAY
    const id = ctx.cmsHubId
    const runsOf = (data) => data.cmsHub.contentFlowRuns
    const [runList, waitingList, labels] = await Promise.all([
      // Newest first: stop once a page reaches back as far as needed.
      pages(RUNS_QUERY, { id }, runsOf, MAX_RUN_PAGES(period.days),
        (batch) => batch.length && Date.parse(batch[batch.length - 1].createdDate) < now - period.reach * DAY),
      // Waiting for someone, however old (a page is plenty to count).
      pages(RUNS_BY_STATUS_QUERY, { id, statuses: ["PAUSED"] }, runsOf, 1),
      flowsLoaded.then((f) => f.labels, () => new Map()),
    ])

    const recent = runList.items.filter((run) => Date.parse(run.createdDate) >= windowStart)
    const earlier = runList.items.filter((run) => {
      const created = Date.parse(run.createdDate)
      return created >= before && created < windowStart
    })
    const count = (list, status) => list.filter((run) => run.status === status).length
    const isFinished = (run) => ["COMPLETE", "FAILED", "ABORTED", "EXPIRED"].includes(run.status)
    const finished = recent.filter(isFinished).length
    // Per flow id, for the Automation sub-tab's Flows table.
    const perFlow = new Map()
    recent.forEach((run) => {
      if (!run.flow) return
      const entry = perFlow.get(run.flow.id) || { runs: 0, finished: 0, succeeded: 0 }
      entry.runs++
      if (isFinished(run)) entry.finished++
      if (run.status === "COMPLETE") entry.succeeded++
      perFlow.set(run.flow.id, entry)
    })
    // Runs of flows no longer in the list (deleted) don't count here.
    const byFlow = new Map()
    recent.forEach((run) => {
      const label = run.flow && labels.get(run.flow.id)
      if (label) byFlow.set(label, (byFlow.get(label) || 0) + 1)
    })
    const busiest = Array.from(byFlow).sort((a, b) => b[1] - a[1])[0]
    // The flows whose runs failed in the period, most failures first.
    const failedByFlow = new Map()
    recent.forEach((run) => {
      const label = run.status === "FAILED" && run.flow && labels.get(run.flow.id)
      if (label) failedByFlow.set(label, (failedByFlow.get(label) || 0) + 1)
    })
    const daily = new Array(period.activity).fill(0)
    runList.items.forEach((run) => {
      const day = Math.floor((now - Date.parse(run.createdDate)) / DAY)
      if (day >= 0 && day < period.activity) daily[day]++
    })
    // If paging stopped at the cap, the oldest runs read may still be inside
    // a window, so its count is a lower bound.
    const oldest = runList.items.length ? Date.parse(runList.items[runList.items.length - 1].createdDate) : now
    return {
      runs: recent.length,
      runsMore: runList.more && oldest >= windowStart,
      runsBefore: earlier.length,
      runsBeforeMore: runList.more,
      daily, // most recent first; short if runsBeforeMore (paging was capped)
      succeeded: count(recent, "COMPLETE"),
      finished,
      failed: count(recent, "FAILED"),
      waiting: waitingList.items.length,
      waitingMore: waitingList.more,
      busiest: busiest ? busiest[0] : null,
      perFlow, // flow id -> { runs, finished, succeeded } in the period
      failing: Array.from(failedByFlow, ([label, failed]) => ({ label, failed })).sort((a, b) => b.failed - a.failed),
    }
  }

  const REVIEWS_QUERY = `query DashboardHomeReviews($id: ID!) {
    cmsHub(id: $id) { contentReviewTaskFacets(facets: [STATUS]) { facets {
      ... on ContentReviewTaskStatusFacetData { data { status count } }
    } } }
  }`

  async function reviews(ctx) {
    const data = await host().graphql(REVIEWS_QUERY, { id: ctx.cmsHubId })
    const facets = data.cmsHub.contentReviewTaskFacets.facets || []
    const counts = facets.flatMap((facet) => facet.data || [])
    const open = counts
      .filter((entry) => entry.status === "OPEN" || entry.status === "CHECKED_OUT")
      .reduce((total, entry) => total + Number(entry.count), 0)
    // OPEN, CHECKED_OUT, COMPLETED, CANCELLED, EXPIRED -> count.
    const byStatus = {}
    counts.forEach((entry) => {
      byStatus[entry.status] = (byStatus[entry.status] || 0) + Number(entry.count)
    })
    return { open, byStatus }
  }

  // ---- AI credits ----------------------------------------------------------

  const CREDITS_QUERY = `query DashboardHomeCredits($id: ID!) {
    organization(id: $id) { creditBalance { balance creditAllowance quotaPeriod } }
  }`

  async function credits(ctx) {
    const data = await host().graphql(CREDITS_QUERY, { id: ctx.orgId })
    const balance = data.organization && data.organization.creditBalance
    if (!balance) throw new Error("No AI credit balance for this organisation.")
    const allowance = Number(balance.creditAllowance)
    const left = Number(balance.balance)
    return { allowance, left, used: allowance - left, period: balance.quotaPeriod } // period: "2026-12"
  }

  // The organisation's AI credit transactions, from its monthly report (a
  // signed JSON file, one row per charge: date, source, credits). Used for
  // where credits go and when, not for totals: on one hub (2026-12-10) a
  // month's report added up to far less than the balance said was used.
  // Who used them (each row's user) is deliberately ignored.
  const REPORT_QUERY = `query DashboardHomeCreditReport($id: ID!, $input: CreditTransactionReportFilterInput!) {
    organization(id: $id) { creditTransactionReport(input: $input) { reportURL } }
  }`

  async function reportRows(orgId, year, month) {
    const data = await host().graphql(REPORT_QUERY, {
      id: orgId,
      input: { year: String(year), month: String(month).padStart(2, "0"), format: "JSON" },
    })
    const url = data.organization && data.organization.creditTransactionReport &&
      data.organization.creditTransactionReport.reportURL
    if (!url) throw new Error("No AI credit report for this organisation.")
    const response = await fetch(url)
    if (!response.ok) throw new Error(`The AI credit report couldn't be downloaded (${response.status}).`)
    const rows = await response.json()
    return Array.isArray(rows) ? rows : []
  }

  // A report row's source -> the feature it's shown under. Anything new
  // folds into "Other" until it's named here.
  function feature(source) {
    const text = String(source || "")
    if (/workflow-engine/i.test(text)) return "Workforce flows"
    if (/assistant/i.test(text)) return "Assistant"
    if (/alt.?text/i.test(text)) return "Alt text"
    if (/background|shoppable|erase|recolo/i.test(text)) return "Image editing"
    return "Other"
  }

  async function usage(ctx, period) {
    const now = new Date()
    // Every month Activity's days reach into, this one first (its rows also
    // give the split by feature).
    const months = []
    const oldest = new Date(now.getTime() - period.activity * DAY)
    let year = now.getUTCFullYear()
    let month = now.getUTCMonth() // 0-based
    while (year > oldest.getUTCFullYear() || (year === oldest.getUTCFullYear() && month >= oldest.getUTCMonth())) {
      months.push([year, month + 1])
      month -= 1
      if (month < 0) {
        month = 11
        year -= 1
      }
    }
    const reports = await Promise.all(months.map(([year, month]) => reportRows(ctx.orgId, year, month)))
    const thisMonth = reports[0]

    const daily = new Array(period.activity).fill(0)
    reports.flat().forEach((row) => {
      if (row.type !== "debit") return
      // Report dates have no zone; they're UTC.
      const day = Math.floor((now.getTime() - Date.parse(`${row.date}Z`)) / DAY)
      if (day >= 0 && day < period.activity) daily[day] += Number(row.change) || 0
    })

    const byFeature = new Map()
    thisMonth.forEach((row) => {
      if (row.type !== "debit") return
      const name = feature(row.source)
      byFeature.set(name, (byFeature.get(name) || 0) + (Number(row.change) || 0))
    })
    return {
      daily: daily.map((credits) => Math.round(credits)),
      // This month, largest first, "Other" last.
      features: Array.from(byFeature, ([name, credits]) => ({ name, credits }))
        .filter((item) => item.credits > 0)
        .sort((a, b) => (a.name === "Other") - (b.name === "Other") || b.credits - a.credits),
    }
  }

  // ---- DAM -----------------------------------------------------------------

  function mediaHubFor(ctx, tag) {
    const mediaHub = ctx.mediaHubs.find((candidate) => candidate.tag === tag) ||
      (ctx.mediaHubs.length === 1 ? ctx.mediaHubs[0] : null)
    if (!mediaHub) throw new Error("Couldn't tell which media hub goes with this hub.")
    return mediaHub
  }

  async function assets(mediaHubId, period) {
    const query = (alias, field, text) => ({ type: "query", field, query: text, alias })
    const data = await host().dam("/assets/facets", {
      facets: [
        { type: "enum", field: "type", limit: 100 },
        { type: "enum", field: "publishStatus", limit: 100 },
        // Cumulative: added in the last 1, 2, ... days (see dayNumbers).
        ...dayNumbers(period).map((day) => query(`added${day}`, "created", `created:[NOW-${day}DAYS TO NOW]`)),
        query("publishFailed", "lastPublish.status", "lastPublish.status:FAILED"),
        query("imagesWithAlt", "altText.defaultDescription", "type:image AND altText.defaultDescription:*"),
      ],
    }, mediaHubId)
    const facets = (data && data.content && data.content.facets) || {}
    const counts = (name) => (facets[name] && facets[name].counts) || []
    const valueOf = (name, value) => Number((counts(name).find((entry) => entry.value === value) || {}).count || 0)
    const queried = (name) => Number((facets[name] && facets[name].count) || 0)
    const additions = split(period, Object.fromEntries(dayNumbers(period).map((day) => [day, queried(`added${day}`)])))
    return {
      total: counts("type").reduce((total, entry) => total + Number(entry.count), 0),
      images: valueOf("type", "image"),
      imagesWithAlt: queried("imagesWithAlt"),
      published: valueOf("publishStatus", "PUBLISHED"),
      added: additions.now,
      addedBefore: additions.before,
      daily: additions.daily,
      publishFailed: queried("publishFailed"),
    }
  }

  // ---- entry ---------------------------------------------------------------

  // days: the Summary's period, 7 or 30. Groups that depend on it are kept
  // per period too, so switching back is instant.
  // Each group is a getter, so a caller only loads the groups it reads (the
  // Automation sub-tab reads just runs and reviews).
  function load(hub, { orgName, mediaHubTag, days = 7 }) {
    const period = periodFor(days)
    const ctx = () => hubContext(hub, orgName)
    const flowsLoaded = () => ctx().then((c) => remember(`flows:${hub.id}`, () => flows(c)))
    return {
      // { orgId, cmsHubId, mediaHubs }
      get context() {
        return ctx()
      },
      get content() {
        return remember(`content:${hub.id}:${days}`, async () => content(hub, await host().currentUserId(), period))
      },
      get editions() {
        return remember(`editions:${hub.id}`, () => editions(hub))
      },
      get flows() {
        return flowsLoaded()
      },
      get runs() {
        return ctx().then((c) => remember(`runs:${hub.id}:${days}`, () => runs(c, flowsLoaded(), period)))
      },
      get reviews() {
        return ctx().then((c) => remember(`reviews:${hub.id}`, () => reviews(c)))
      },
      get credits() {
        return ctx().then((c) => remember(`credits:${c.orgId}`, () => credits(c)))
      },
      get usage() {
        return ctx().then((c) => remember(`usage:${c.orgId}:${days}`, () => usage(c, period)))
      },
      get assets() {
        return ctx().then((c) => {
          const mediaHub = mediaHubFor(c, mediaHubTag)
          return remember(`assets:${mediaHub.id}:${days}`, () => assets(mediaHub.id, period))
        })
      },
    }
  }

  // The media hub that goes with this hub ({ id, tag }), for the Assets
  // sub-tab; the same lookup as the Summary's asset figures.
  function mediaHub(hub, { orgName, mediaHubTag }) {
    return hubContext(hub, orgName).then((c) => mediaHubFor(c, mediaHubTag))
  }

  // The hub's GraphQL id, for the Automation sub-tab's own queries.
  function cmsHubId(hub, { orgName }) {
    return hubContext(hub, orgName).then((c) => c.cmsHubId)
  }

  function hubContext(hub, orgName) {
    return remember(`context:${hub.id}`, () => context(hub, orgName))
  }

  globalThis.AmplienceDashboardHomeFigures = {
    load: load,
    periodFor: periodFor,
    mediaHub: mediaHub,
    cmsHubId: cmsHubId,
  }
})()
