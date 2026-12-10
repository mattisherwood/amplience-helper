// Dashboard Home - "Assets" sub-tab of the Overview dashboard (new UI only)
//
// The media hub that goes with the hub (as the Summary picks it, see
// dashboard-home.figures.js), laid out like the Content sub-tab:
//
//  - Needs attention: assets whose last publish failed, images with no alt
//    text, and assets not published, one tab each (with counts)
//  - Recently added: the latest uploads
//  - Asset report: six donuts (type, file type, publish status, alt text on
//    images, image width, locale), for all repositories or one
//
// The rows aren't links: the app has no address for a single asset (opening
// one only adds a Preview tab on the Assets page, checked 2026-12-10). The
// DAM API gives no user on an asset, so there's no "who" either.
//
// Data: the DAM API, with the signed-in user's token, scoped to the media
// hub (see dashboard-home.host.js dam()): GET /assets (search q, sort, page
// size; numFound is the total) for the lists, POST /assets/facets for the
// counts (body.query narrows them to one repository), GET /buckets for the
// repositories' names. The panels and donuts are built with the Content
// sub-tab's own pieces (AmplienceDashboardHomePanels, .Content.charts).
//
// Exposed as globalThis.AmplienceDashboardHomeAssets.render(container, hub).
// With no hub yet only the outline is drawn; it's rendered again once the
// hub is known.

;(function () {
  "use strict"

  if (globalThis.AmplienceDashboardHomeAssets) {
    return
  }

  const ASSETS_LINK = '[data-testid="icon-bar-link-assets"]'
  const PUBLISHED = "#78bf9d" // as the content report's "Published"
  // [key, tab label, field, search, empty text]. Listed newest change first.
  const ATTENTION = [
    ["failed", "Publish failed", "lastPublish.status", "lastPublish.status:FAILED", "No failed publishes."],
    ["alt", "No alt text", "altText.defaultDescription", "type:image AND -altText.defaultDescription:*", "Every image has alt text."],
    ["unpublished", "Not published", "publishStatus", "publishStatus:NOT_PUBLISHED", "Everything is published."],
  ]
  // [facet name, search, label, colour]; one hue, darker as they widen.
  const WIDTHS = [
    ["narrow", "image.width:[* TO 799]", "Under 800px", "#bdd6e0"],
    ["medium", "image.width:[800 TO 2999]", "800–2,999px", "#72889a"],
    ["wide", "image.width:[3000 TO *]", "3,000px and over", "#3d5568"],
  ]
  const CHART_TITLES = ["Type", "File type", "Publish status", "Alt text", "Image width", "Locale"]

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
  const charts = () => globalThis.AmplienceDashboardHomeContent.charts

  // "image" -> "Image"
  const capital = (text) => String(text).charAt(0).toUpperCase() + String(text).slice(1).toLowerCase()
  // A counted search; field is the one it searches on.
  const query = (alias, field, text) => ({ type: "query", field, query: text, alias })

  // ---- data ----------------------------------------------------------------

  function mediaHubTag() {
    const link = document.querySelector(ASSETS_LINK)
    const match = link && (link.getAttribute("href") || "").match(/\/media\/([^/?#]+)/)
    return match ? decodeURIComponent(match[1]) : null
  }

  async function findAssets(mediaHubId, search, sort, size) {
    const params = new URLSearchParams({ n: String(size), s: "0", sort })
    if (search) params.set("q", search)
    const data = await host().dam(`/assets?${params}`, undefined, mediaHubId)
    const content = (data && data.content) || {}
    return { assets: content.data || [], total: Number(content.numFound) || 0 }
  }

  async function facets(mediaHubId, list, repositoryId) {
    const body = { facets: list }
    if (repositoryId) body.query = `bucketID:${repositoryId}`
    const data = await host().dam("/assets/facets", body, mediaHubId)
    return (data && data.content && data.content.facets) || {}
  }

  async function repositories(mediaHubId) {
    const data = await host().dam("/buckets", undefined, mediaHubId)
    return ((data && data.content && data.content.data) || []).map((bucket) => ({ id: bucket.id, label: bucket.label }))
  }

  async function loadReport(mediaHubId, repositoryId) {
    const { colour, localeLabel, NEUTRAL } = charts()
    const result = await facets(mediaHubId, [
      { type: "enum", field: "type", limit: 100 },
      { type: "enum", field: "file.type", limit: 100 },
      { type: "enum", field: "publishStatus", limit: 100 },
      { type: "enum", field: "locale", limit: 100 },
      query("altWith", "altText.defaultDescription", "type:image AND altText.defaultDescription:*"),
      query("altWithout", "altText.defaultDescription", "type:image AND -altText.defaultDescription:*"),
      ...WIDTHS.map(([name, search]) => query(name, "image.width", search)),
    ], repositoryId)
    const counts = (name) => ((result[name] && result[name].counts) || []).map((entry) => ({
      value: entry.value, count: Number(entry.count),
    }))
    const queried = (name) => Number((result[name] && result[name].count) || 0)
    const sum = (items) => items.reduce((total, item) => total + item.count, 0)

    const types = counts("type")
    const total = sum(types) // every asset has a type
    const locales = counts("locale").map((entry) => ({ label: localeLabel(entry.value), count: entry.count }))
    if (total > sum(locales)) locales.push({ label: "Not localised", count: total - sum(locales), neutral: true })
    const PUBLISH = {
      PUBLISHED: { label: "Published", color: PUBLISHED },
      NOT_PUBLISHED: { label: "Not published", color: NEUTRAL },
      PUBLISH_IN_PROGRESS: { label: "Publishing" },
    }

    return {
      total,
      charts: [
        { title: "Type", items: colour(types.map((entry) => ({ label: capital(entry.value), count: entry.count }))) },
        { title: "File type", items: colour(counts("file.type").map((entry) => ({ label: entry.value, count: entry.count }))) },
        { title: "Publish status", items: colour(counts("publishStatus").map((entry) => ({
          label: (PUBLISH[entry.value] || { label: capital(entry.value).replace(/_/g, " ") }).label,
          color: (PUBLISH[entry.value] || {}).color,
          count: entry.count,
        }))) },
        { title: "Alt text", items: [
          { label: "Images with alt text", count: queried("altWith"), color: PUBLISHED },
          { label: "Images without alt text", count: queried("altWithout"), color: NEUTRAL },
        ].filter((item) => item.count > 0) },
        { title: "Image width", items: WIDTHS
          .map(([name, , label, color]) => ({ label, color, count: queried(name) }))
          .filter((item) => item.count > 0) },
        { title: "Locale", items: colour(locales) },
      ],
    }
  }

  // ---- panels --------------------------------------------------------------

  // A thumbnail where a content row has its status icon. Assets without one
  // (text, some videos) get an empty tile.
  function thumbnail(asset) {
    if (!asset.thumbURL) return el("span", "thumb")
    const image = el("img", "thumb")
    image.src = asset.thumbURL
    image.alt = ""
    image.loading = "lazy"
    return image
  }

  // name (in full on hover), repository · type, and when.
  function assetRow(asset, repositoryNames, date) {
    const name = asset.label || asset.name || asset.srcName || "Untitled"
    const title = el("span", "row-title", name)
    title.title = name
    const subtitle = [repositoryNames[asset.bucketID], capital(asset.type || "")].filter(Boolean).join(" · ")
    return panels().row(title, subtitle, panels().timeAgo(date), null, thumbnail(asset))
  }

  function attentionPanel(mediaHubId, repositoryNames) {
    const { card, tabBar, pagedList } = panels()
    const { section, head, body } = card("Needs attention")
    const listArea = el("div", "list")
    let tab = ATTENTION[0][0]
    const current = () => ATTENTION.find(([key]) => key === tab)
    // One list for all three tabs, so a slow answer for a tab you've left
    // can't replace the one you're on.
    const reload = pagedList(listArea, async (size) => {
      const { assets, total } = await findAssets(mediaHubId, current()[3], "updated:desc", size)
      return { rows: assets.map((asset) => assetRow(asset, repositoryNames, asset.timestamp)), total }
    }, () => current()[4])
    const bar = tabBar(ATTENTION.map(([key, label]) => [key, label]), tab, (key) => {
      tab = key
      reload()
    })
    // How many each tab has, from one facet request.
    facets(mediaHubId, ATTENTION.map(([key, , field, search]) => query(key, field, search))).then((result) => {
      ATTENTION.forEach(([key]) => {
        const count = Number((result[key] && result[key].count) || 0)
        if (count) bar.querySelector(`[data-key="${key}"]`).append(" ", el("span", "badge", count.toLocaleString()))
      })
    }, () => {})
    head.appendChild(bar)
    body.appendChild(listArea)
    return section
  }

  function recentPanel(mediaHubId, repositoryNames) {
    const { section, body } = panels().card("Recently added")
    const listArea = el("div", "list")
    panels().pagedList(listArea, async (size) => {
      const { assets, total } = await findAssets(mediaHubId, "", "created:desc", size)
      return { rows: assets.map((asset) => assetRow(asset, repositoryNames, asset.createdDate)), total }
    }, "No assets in this media hub yet.")
    body.appendChild(listArea)
    return section
  }

  // ---- entry ---------------------------------------------------------------

  async function render(container, hub) {
    const panelsApi = panels()
    const { donut, skeletonDonut, repositoryFilter } = charts()
    // The page in outline straight away (as the Content sub-tab), filled in
    // place as each part loads.
    const top = el("div", "panels")
    top.append(panelsApi.skeletonCard("Needs attention"), panelsApi.skeletonCard("Recently added"))
    const card = el("section", "report")
    card.appendChild(el("h2", "report-title", "Asset report"))
    const summary = el("div", "report-summary")
    const assetCount = el("span")
    assetCount.append(panelsApi.skeleton("3ch"), " assets")
    const grid = el("div", "charts")
    grid.append(...CHART_TITLES.map(skeletonDonut))
    const filterSpot = panelsApi.skeleton(null, "skeleton-pill")
    summary.append(assetCount, filterSpot)
    card.append(summary, grid)
    const page = el("div", "assets")
    page.append(top, card)
    container.replaceChildren(page)
    if (!hub) return

    let mediaHubId
    let buckets
    let first
    try {
      const mediaHub = await globalThis.AmplienceDashboardHomeFigures.mediaHub(hub, {
        orgName: decodeURIComponent(window.location.pathname.split("/")[1] || ""),
        mediaHubTag: mediaHubTag(),
      })
      mediaHubId = mediaHub.id
      ;[buckets, first] = await Promise.all([
        repositories(mediaHubId).catch(() => []), // no names: the filter and subtitles go without
        loadReport(mediaHubId, ""),
      ])
    } catch (error) {
      if (container.isConnected) {
        container.replaceChildren(el("p", "message", `Couldn't load the asset report: ${errorText(error)}`))
      }
      return
    }
    if (!container.isConnected) return // the user moved on while it loaded

    const repositoryNames = Object.fromEntries(buckets.map((bucket) => [bucket.id, bucket.label]))
    top.replaceChildren(attentionPanel(mediaHubId, repositoryNames), recentPanel(mediaHubId, repositoryNames))

    function show(data) {
      assetCount.replaceChildren(el("strong", "", data.total.toLocaleString()), data.total === 1 ? " asset" : " assets")
      grid.replaceChildren(...data.charts.map(donut))
      grid.classList.remove("is-loading")
    }

    // Only the latest choice is shown if the user changes it again mid-load.
    let latest = 0
    async function choose(repositoryId) {
      const request = ++latest
      grid.classList.add("is-loading")
      try {
        const data = await loadReport(mediaHubId, repositoryId)
        if (request === latest && container.isConnected) show(data)
      } catch (error) {
        if (request === latest && container.isConnected) {
          grid.classList.remove("is-loading")
          grid.replaceChildren(el("p", "message", `Couldn't load the asset report: ${errorText(error)}`))
        }
      }
    }

    filterSpot.replaceWith(repositoryFilter(buckets, choose))
    show(first)
  }

  globalThis.AmplienceDashboardHomeAssets = { render: render }
})()
