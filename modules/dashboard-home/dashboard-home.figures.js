// Dashboard Home - figures for the Summary sub-tab (new UI only)
//
// Loads the numbers the Summary shows, for the hub chosen in the hub picker
// (AI credits are organisation-wide). Each group loads, and can fail, on its
// own, so one slow or refused API doesn't hold up the rest.
//
//  - content   CMS facets: items edited in the last 7 days (and the 7 before),
//              assigned to you, published at their latest version or changed
//              since (Content Management API)
//  - editions  editions starting in the next 48 hours
//  - flows     Workforce flows enabled, runs in the last 7 days (and the 7
//              before), how many succeeded, failed or are waiting (GraphQL)
//  - reviews   open review tasks (GraphQL)
//  - credits   the organisation's AI credit balance this month (GraphQL)
//  - assets    DAM facets: assets added in the last 7 days (and the 7 before),
//              published, failed publishes, images with alt text (DAM API)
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
// mediaHubTag }), which returns { content, editions, flows, reviews,
// credits, assets }, each a promise.

;(function () {
  "use strict"

  if (globalThis.AmplienceDashboardHomeFigures) {
    return
  }

  const DAY = 24 * 60 * 60 * 1000
  const WINDOW = 7 * DAY // "the last 7 days"; compared with the 7 before
  const SOON = 2 * DAY // editions "starting soon"
  const PAGE = 50 // the GraphQL API's largest page
  const MAX_RUN_PAGES = 10 // flow runs have no date filter: page back, capped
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

  async function content(hub, me) {
    const fields = [
      { facetAs: "ENUM", field: "schema" },
      { facetAs: "ENUM", field: "assignees" },
      { facetAs: "ENUM", field: "publishingStatus" },
      // Cumulative: edited in the last 7 days, and in the last 14.
      { facetAs: "DATE", field: "lastModifiedDate", name: "d7", range: { start: "NOW", end: "-7:DAYS" } },
      { facetAs: "DATE", field: "lastModifiedDate", name: "d14", range: { start: "NOW", end: "-14:DAYS" } },
    ]
    const query = encodeURIComponent('status:"ACTIVE"')
    const result = await host().api(
      "POST",
      `/hubs/${encodeURIComponent(hub.id)}/content-items/facet?query=${query}&size=1`,
      { fields, returnEntities: false },
    )
    const facets = (result.data && result.data._facets) || {}
    const edited = sum(facets.d7)
    return {
      total: sum(facets.schema),
      edited,
      editedBefore: sum(facets.d14) - edited,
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
      pageInfo { hasNextPage endCursor } edges { node { status } }
    } }
  }`

  const RUN_FIELDS = `pageInfo { hasNextPage endCursor } edges { node { status createdDate flow { label } } }`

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
      const connection = pick(await host().graphql(query, Object.assign({}, variables, { after })))
      const batch = nodes(connection)
      items.push(...batch)
      if (!connection.pageInfo.hasNextPage) return { items, more: false }
      if (done && done(batch)) return { items, more: false }
      after = connection.pageInfo.endCursor
    }
    return { items, more: true }
  }

  async function flows(ctx) {
    const now = Date.now()
    const windowStart = now - WINDOW
    const before = now - 2 * WINDOW
    const id = ctx.cmsHubId
    const flowsOf = (data) => data.cmsHub.contentFlows
    const runsOf = (data) => data.cmsHub.contentFlowRuns
    const [flowList, runList, waitingList] = await Promise.all([
      pages(FLOWS_QUERY, { id }, flowsOf, MAX_FLOW_PAGES),
      // Newest first: stop once a page reaches back past the 14 days.
      pages(RUNS_QUERY, { id }, runsOf, MAX_RUN_PAGES,
        (batch) => batch.length && Date.parse(batch[batch.length - 1].createdDate) < before),
      // Waiting for someone, however old (a page is plenty to count).
      pages(RUNS_BY_STATUS_QUERY, { id, statuses: ["PAUSED"] }, runsOf, 1),
    ])

    const recent = runList.items.filter((run) => Date.parse(run.createdDate) >= windowStart)
    const earlier = runList.items.filter((run) => {
      const created = Date.parse(run.createdDate)
      return created >= before && created < windowStart
    })
    const count = (runs, status) => runs.filter((run) => run.status === status).length
    const finished = recent.filter((run) => ["COMPLETE", "FAILED", "ABORTED", "EXPIRED"].includes(run.status)).length
    const byFlow = new Map()
    recent.forEach((run) => {
      const label = run.flow && run.flow.label
      if (label) byFlow.set(label, (byFlow.get(label) || 0) + 1)
    })
    const busiest = Array.from(byFlow).sort((a, b) => b[1] - a[1])[0]
    // If paging stopped at the cap, the oldest runs read may still be inside
    // a window, so its count is a lower bound.
    const oldest = runList.items.length ? Date.parse(runList.items[runList.items.length - 1].createdDate) : now
    return {
      flows: flowList.items.length,
      flowsMore: flowList.more,
      enabled: count(flowList.items, "ENABLED"),
      runs: recent.length,
      runsMore: runList.more && oldest >= windowStart,
      runsBefore: earlier.length,
      runsBeforeMore: runList.more,
      succeeded: count(recent, "COMPLETE"),
      finished,
      failed: count(recent, "FAILED"),
      waiting: waitingList.items.length,
      waitingMore: waitingList.more,
      busiest: busiest ? busiest[0] : null,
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
    return { open }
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

  // ---- DAM -----------------------------------------------------------------

  function mediaHubFor(ctx, tag) {
    const mediaHub = ctx.mediaHubs.find((candidate) => candidate.tag === tag) ||
      (ctx.mediaHubs.length === 1 ? ctx.mediaHubs[0] : null)
    if (!mediaHub) throw new Error("Couldn't tell which media hub goes with this hub.")
    return mediaHub
  }

  async function assets(mediaHubId) {
    const query = (alias, field, text) => ({ type: "query", field, query: text, alias })
    const data = await host().dam("/assets/facets", {
      facets: [
        { type: "enum", field: "type", limit: 100 },
        { type: "enum", field: "publishStatus", limit: 100 },
        query("added7", "created", "created:[NOW-7DAYS TO NOW]"),
        query("added14", "created", "created:[NOW-14DAYS TO NOW]"),
        query("publishFailed", "lastPublish.status", "lastPublish.status:FAILED"),
        query("imagesWithAlt", "altText.defaultDescription", "type:image AND altText.defaultDescription:*"),
      ],
    }, mediaHubId)
    const facets = (data && data.content && data.content.facets) || {}
    const counts = (name) => (facets[name] && facets[name].counts) || []
    const valueOf = (name, value) => Number((counts(name).find((entry) => entry.value === value) || {}).count || 0)
    const queried = (name) => Number((facets[name] && facets[name].count) || 0)
    const added = queried("added7")
    return {
      total: counts("type").reduce((total, entry) => total + Number(entry.count), 0),
      images: valueOf("type", "image"),
      imagesWithAlt: queried("imagesWithAlt"),
      published: valueOf("publishStatus", "PUBLISHED"),
      added,
      addedBefore: queried("added14") - added,
      publishFailed: queried("publishFailed"),
    }
  }

  // ---- entry ---------------------------------------------------------------

  function load(hub, { orgName, mediaHubTag }) {
    const ctx = remember(`context:${hub.id}`, () => context(hub, orgName))
    return {
      content: remember(`content:${hub.id}`, async () => content(hub, await host().currentUserId())),
      editions: remember(`editions:${hub.id}`, () => editions(hub)),
      flows: ctx.then((c) => remember(`flows:${hub.id}`, () => flows(c))),
      reviews: ctx.then((c) => remember(`reviews:${hub.id}`, () => reviews(c))),
      credits: ctx.then((c) => remember(`credits:${c.orgId}`, () => credits(c))),
      assets: ctx.then((c) => {
        const mediaHub = mediaHubFor(c, mediaHubTag)
        return remember(`assets:${mediaHub.id}`, () => assets(mediaHub.id))
      }),
    }
  }

  globalThis.AmplienceDashboardHomeFigures = { load: load }
})()
