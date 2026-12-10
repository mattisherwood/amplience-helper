// Dashboard Home - "Your briefing" on the Summary sub-tab (new UI only)
//
// A "Brief me" button beside the Summary's headline. Clicking it sends the
// figures the Summary has loaded (dashboard-home.figures.js) to the app's own
// AI assistant, which answers with how things stand (all good, worth
// watching, needs attention), a one-line headline and up to four concerns.
// They show in a "Your briefing" card under the headline, each concern
// linking to where that work is done.
//
// The assistant gets figures only, no tools, so it answers in one short
// request (about 1.5 seconds and 0.01 AI credits, measured 2026-12-10)
// rather than looking things up itself, and it can't change anything.
//
// It costs AI credits, so it never runs by itself: only on a click. The
// answer is kept in chrome.storage.local for the rest of the day, per hub and
// period, so coming back to the dashboard shows it again for free; the button
// then reads "Refresh briefing".
//
// The request goes through dashboard-home.host.js assistant(): the gateway
// the app's assistant panel uses, which isn't a public API and could change.
// If it fails, the card says so and the rest of the Summary is unaffected.
//
// Only text from the reply is shown (textContent), never HTML or links: each
// concern names an area from a fixed list, and the Summary decides where that
// area links to.
//
// On/off: the dashboardHomeBriefingEnabled setting (options page, under
// Dashboard Home), shown as data-amplience-dashboard-home-briefing="enabled"
// on <html>; the CSS hides the button and card without it, live.
//
// Exposed as globalThis.AmplienceDashboardHomeBriefing.render(hub, { days,
// link }), which returns { button, card, use(figures) }: the Summary places
// button and card, and calls use() with its figures once the hub is known.
// link(area, text, className) makes a concern's link, or returns null.

;(function () {
  "use strict"

  if (globalThis.AmplienceDashboardHomeBriefing) {
    return
  }

  const SETTING = "dashboardHomeBriefingEnabled"
  const ATTRIBUTE = "data-amplience-dashboard-home-briefing"
  const STORE = "dashboardHomeBriefings" // chrome.storage.local
  const MAX_CONCERNS = 4

  // ---- on/off --------------------------------------------------------------

  function apply(enabled) {
    if (enabled) document.documentElement.setAttribute(ATTRIBUTE, "enabled")
    else document.documentElement.removeAttribute(ATTRIBUTE)
  }

  chrome.storage.sync.get({ [SETTING]: true }, (settings) => apply(settings[SETTING]))
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes[SETTING]) apply(changes[SETTING].newValue)
  })

  // ---- helpers -------------------------------------------------------------

  function el(tag, className, text) {
    const node = document.createElement(tag)
    if (className) node.className = "amplience-dashboard-home__" + className
    if (text) node.textContent = text
    return node
  }

  function panels() {
    return globalThis.AmplienceDashboardHomePanels
  }

  function errorText(error) {
    return error && error.data && error.data.errors
      ? error.data.errors[0].message
      : (error && error.message) || "Unknown error"
  }

  const today = () => new Date().toDateString()

  // ---- the figures, as the assistant reads them ----------------------------

  // How a group that didn't load is named in the request.
  const GROUPS = {
    content: "content items",
    editions: "editions",
    reviews: "reviews",
    flows: "flows",
    runs: "flow runs",
    assets: "assets",
    credits: "AI credit balance",
    usage: "AI credits by feature",
  }

  // The Summary's figures as plain JSON, with names that explain themselves.
  // Groups that failed are listed in notChecked instead.
  async function facts(figures, hub, days) {
    const names = Object.keys(GROUPS)
    const results = await Promise.allSettled(names.map((name) => figures[name]))
    const got = {}
    const notChecked = []
    names.forEach((name, index) => {
      if (results[index].status === "fulfilled") got[name] = results[index].value
      else notChecked.push(GROUPS[name])
    })

    const { content: c, editions: e, reviews: r, flows: f, runs: n, assets: a, credits: cr, usage: u } = got
    const out = { hub: hub.label || hub.name, periodDays: days, notChecked }
    if (c)
      out.content = {
        activeItems: c.total,
        editedInPeriod: c.edited,
        editedInPreviousPeriod: c.editedBefore,
        publishedAtLatestVersion: c.latest,
        changedSinceLastPublished: c.changedSincePublished,
        assignedToYou: c.assignedToMe,
      }
    if (e) out.scheduling = { editionsStartingWithin48Hours: e.startingSoon }
    if (r) out.reviews = { openOrCheckedOut: r.open, byStatus: r.byStatus }
    if (f || n) out.automation = {}
    if (f)
      out.automation.flows = {
        total: f.flows,
        totalIsLowerBound: f.flowsMore,
        enabled: f.enabled,
        quarantined: f.quarantined,
      }
    if (n)
      out.automation.runs = {
        inPeriod: n.runs,
        inPeriodIsLowerBound: n.runsMore,
        inPreviousPeriod: n.runsBefore,
        finished: n.finished,
        succeeded: n.succeeded,
        failed: n.failed,
        waitingForInput: n.waiting,
        waitingIsLowerBound: n.waitingMore,
        flowsWithFailedRuns: (n.failing || []).slice(0, 5),
      }
    if (a)
      out.assets = {
        total: a.total,
        published: a.published,
        addedInPeriod: a.added,
        addedInPreviousPeriod: a.addedBefore,
        lastPublishFailed: a.publishFailed,
        images: a.images,
        imagesWithAltText: a.imagesWithAlt,
      }
    if (cr || u) out.aiCredits = { scope: "whole organisation" }
    if (cr)
      Object.assign(out.aiCredits, {
        usedThisMonth: cr.used,
        monthlyAllowance: cr.allowance,
        leftThisMonth: cr.left,
        month: cr.period,
      })
    if (u)
      out.aiCredits.usedThisMonthByFeature = Object.fromEntries(
        (u.features || []).map((item) => [item.name, Math.round(item.credits)]),
      )
    return out
  }

  // ---- the request ---------------------------------------------------------

  const AREAS = ["content", "reviews", "assets", "automation", "credits", "scheduling"]
  const STATUSES = {
    healthy: "All good",
    watch: "Worth watching",
    attention: "Needs attention",
  }

  function instructions() {
    return [
      "You write a short health briefing for someone looking at their Amplience dashboard: content (CMS), assets (DAM), Workforce automation flows and AI credits, for one hub (AI credits are for the whole organisation). You are given the dashboard's own figures as JSON.",
      "Use only these figures. Never invent numbers, names or causes; if you suggest a cause, say it's only a possibility.",
      "status: healthy when nothing needs doing; watch when something is worth checking; attention when something is failing or stuck (failed or quarantined flows, failed publishes, reviews expiring, runs waiting a long time, AI credits nearly used up).",
      "headline: one sentence, under 30 words, on how things stand overall.",
      `concerns: at most ${MAX_CONCERNS}, most important first, each one sentence that names the figure and says what to look at or do. area says where it belongs. Leave out anything that's fine; no concerns is a fine answer.`,
      "Figures marked as lower bounds mean 'at least'. Groups in notChecked couldn't be loaded: say nothing about them. Period changes compare the last periodDays days with the ones before; small numbers swing a lot, so don't over-read them.",
      `Write plainly, to the reader as "you", in the language ${navigator.language || "en"}.`,
    ].join("\n")
  }

  const SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["status", "headline", "concerns"],
    properties: {
      status: { type: "string", enum: Object.keys(STATUSES) },
      headline: { type: "string" },
      concerns: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["area", "severity", "text"],
          properties: {
            area: { type: "string", enum: AREAS },
            severity: { type: "string", enum: ["critical", "warning", "info"] },
            text: { type: "string" },
          },
        },
      },
    },
  }

  // The reply, checked: anything not in the expected shape is dropped.
  function parse(text) {
    const data = JSON.parse(text)
    if (!data || !STATUSES[data.status] || typeof data.headline !== "string") {
      throw new Error("The assistant's answer wasn't in the expected shape.")
    }
    const concerns = (Array.isArray(data.concerns) ? data.concerns : [])
      .filter((item) => item && AREAS.includes(item.area) && typeof item.text === "string" && item.text)
      .slice(0, MAX_CONCERNS)
    return { status: data.status, headline: data.headline, concerns }
  }

  async function ask(figures, hub, days) {
    const context = await figures.context
    const input = await facts(figures, hub, days)
    const reply = await globalThis.AmplienceDashboardHomeHost.assistant(context.orgId, {
      instructions: instructions(),
      input: [{ role: "user", content: `Dashboard figures:\n${JSON.stringify(input)}` }],
      text: { format: { type: "json_schema", name: "briefing", strict: true, schema: SCHEMA } },
    })
    return Object.assign(parse(reply), { notChecked: input.notChecked })
  }

  // ---- kept for the day ----------------------------------------------------

  function load(key) {
    return new Promise((resolve) => {
      chrome.storage.local.get({ [STORE]: {} }, (stored) => {
        const entry = stored[STORE][key]
        resolve(entry && entry.day === today() ? entry : null)
      })
    })
  }

  // Saves this one and drops any from earlier days.
  function save(key, briefing, at) {
    chrome.storage.local.get({ [STORE]: {} }, (stored) => {
      const kept = Object.fromEntries(
        Object.entries(stored[STORE]).filter(([, entry]) => entry.day === today()),
      )
      kept[key] = { day: today(), at, briefing }
      chrome.storage.local.set({ [STORE]: kept })
    })
  }

  // ---- the card ------------------------------------------------------------

  // The app's own assistant icon, so the button matches it (if it's there).
  function assistantIcon() {
    const svg = document.querySelector('[data-testid="chat-panel-toggle"] svg')
    if (!svg) return null
    const icon = svg.cloneNode(true)
    icon.setAttribute("aria-hidden", "true")
    icon.setAttribute("class", "amplience-dashboard-home__brief-icon")
    icon.removeAttribute("width")
    icon.removeAttribute("height")
    return icon
  }

  function render(hub, { days, link }) {
    const button = el("button", "brief-button")
    button.type = "button"
    button.title = "Asks the AI assistant to review these figures. Uses a small amount of AI credits."
    const label = el("span", "", "Brief me")
    const icon = assistantIcon()
    if (icon) button.appendChild(icon)
    button.appendChild(label)
    button.disabled = true

    const card = el("section", "panel")
    card.classList.add("amplience-dashboard-home__briefing")
    card.hidden = true
    const head = el("div", "panel-head")
    const title = el("h2", "panel-title", "Your briefing")
    const status = el("span", "briefing-status")
    status.hidden = true
    title.appendChild(status)
    const note = el("span", "panel-note")
    head.append(title, note)
    const body = el("div", "panel-body")
    body.setAttribute("aria-live", "polite")
    card.append(head, body)

    const key = hub ? `${hub.id}:${days}` : null

    function show(briefing, at) {
      status.textContent = STATUSES[briefing.status]
      status.dataset.status = briefing.status
      status.hidden = false
      const time = new Date(at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
      note.textContent = `By the AI assistant at ${time}`
      const parts = [el("p", "briefing-headline", briefing.headline)]
      if (briefing.concerns.length) {
        const list = el("ul", "rows")
        briefing.concerns.forEach((concern) => {
          const row = el("li", "row")
          row.classList.add("amplience-dashboard-home__briefing-concern")
          row.dataset.severity = concern.severity
          const dot = el("span", "briefing-dot")
          dot.setAttribute("aria-hidden", "true")
          const text = link(concern.area, concern.text, "row-label") || el("span", "row-label", concern.text)
          row.append(dot, text)
          if (text.matches("a, button")) panels().clickableRow(row, text)
          list.appendChild(row)
        })
        parts.push(list)
      }
      if (briefing.notChecked && briefing.notChecked.length) {
        parts.push(el("p", "briefing-unchecked", `Couldn't check: ${briefing.notChecked.join(", ")}.`))
      }
      body.replaceChildren(...parts)
      card.hidden = false
      label.textContent = "Refresh briefing"
    }

    // Skeletons shaped like the answer (a headline, three concerns).
    function waiting() {
      status.hidden = true
      note.textContent = "Asking the AI assistant…"
      const line = el("p", "briefing-headline")
      line.appendChild(panels().skeleton("70%"))
      const list = el("ul", "rows")
      list.setAttribute("aria-hidden", "true")
      ;["80%", "65%", "72%"].forEach((width) => {
        const row = el("li", "row")
        row.classList.add("amplience-dashboard-home__briefing-concern")
        const text = el("span", "row-label")
        text.appendChild(panels().skeleton(width))
        row.append(el("span", "briefing-dot"), text)
        list.appendChild(row)
      })
      body.replaceChildren(line, list)
      card.hidden = false
    }

    if (key) {
      load(key).then((entry) => {
        if (entry && card.hidden) show(entry.briefing, entry.at)
      })
    }

    return {
      button,
      card,
      // Once the hub's figures are loading: the button works from here on.
      use(figures) {
        button.disabled = false
        button.addEventListener("click", async () => {
          button.disabled = true
          button.setAttribute("aria-busy", "true")
          waiting()
          try {
            const briefing = await ask(figures, hub, days)
            const at = Date.now()
            show(briefing, at)
            save(key, briefing, at)
          } catch (error) {
            status.hidden = true
            note.textContent = ""
            body.replaceChildren(el("p", "message", `Couldn't write a briefing: ${errorText(error)}`))
          } finally {
            button.disabled = false
            button.removeAttribute("aria-busy")
          }
        })
      },
    }
  }

  globalThis.AmplienceDashboardHomeBriefing = { render }
})()
