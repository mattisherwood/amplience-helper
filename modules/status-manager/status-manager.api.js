// Status Manager - Content Management API helper (new UI only)
//
// Shared by status-manager.nextgen.js (editor status picker),
// status-manager.settings.js (archive toggle on the workflow statuses
// settings page) and status-manager.assets.js (asset statuses, which only
// uses the token, for the DAM API), which manifest.json loads after this file
// in the same content-script world. Exposed as
// globalThis.AmplienceStatusManagerApi.
//
// Calls are made with the signed-in user's own token, the same approach as
// Dashboard Home and Flows Webhooks.

;(function () {
  "use strict"

  if (globalThis.AmplienceStatusManagerApi) {
    return
  }

  const IS_QA = /amplience-qa\.net$/.test(window.location.hostname)
  const CONTENT_API =
    (IS_QA ? "https://api.amplience-qa.net" : "https://api.amplience.net") +
    "/v2/content"

  /* ------------------------------------------------------------------ token */

  // Same approach as dashboard-home.host.js's getAccessToken, duplicated so
  // the modules stay independent: skip expired entries, prefer the
  // api.amplience.net audience, then take the one that expires last.
  function getAccessToken() {
    const now = Date.now() / 1000
    let best = null

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)

      if (!key || !key.startsWith("@@auth0spajs@@")) {
        continue
      }

      try {
        const entry = JSON.parse(localStorage.getItem(key))
        const token = entry && entry.body && entry.body.access_token

        if (!token) {
          continue
        }

        const expiresAt =
          typeof entry.expiresAt === "number" ? entry.expiresAt : Infinity

        if (expiresAt <= now) {
          continue
        }

        const candidate = {
          token: token,
          expiresAt: expiresAt,
          api: key.indexOf("api.amplience.net") !== -1,
        }

        if (
          !best ||
          (candidate.api && !best.api) ||
          (candidate.api === best.api && candidate.expiresAt > best.expiresAt)
        ) {
          best = candidate
        }
      } catch (error) {
        // Ignore parse errors and keep looking
      }
    }

    return best ? best.token : null
  }

  /* -------------------------------------------------------------------- API */

  // `url` is a path under /v2/content, or a full URL (e.g. a HAL link).
  async function request(method, url, body) {
    const token = getAccessToken()

    if (!token) {
      throw new Error("Not signed in")
    }

    const response = await fetch(
      url.startsWith("https://") ? url : CONTENT_API + url,
      {
        method: method,
        headers: Object.assign(
          { Authorization: "Bearer " + token },
          body === undefined ? {} : { "Content-Type": "application/json" },
        ),
        body: body === undefined ? undefined : JSON.stringify(body),
      },
    )

    if (!response.ok) {
      throw new Error(`${method} ${url} failed (${response.status})`)
    }

    return response.json()
  }

  globalThis.AmplienceStatusManagerApi = { request, getAccessToken }
})()
