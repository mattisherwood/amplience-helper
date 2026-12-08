// Flows Filter - Amplience API helpers (both UIs)
//
// Used by flows-filter.owners.js to resolve [user:] tags to people and to
// change a flow's owner. Both UIs sign in with the same Auth0 SPA SDK, so the
// same token lookup works in each. Kept inside this module (rather than shared with
// flows-webhooks / flows-migration) so a failure in one module can't take
// another down.

;(function () {
  "use strict"

  const GRAPHQL_URL = "https://api.amplience.net/graphql"
  const REFRESH_EVENT = "amplience-helper:refresh-content-flows"
  const MAX_MEMBER_PAGES = 10 // 100 members a page

  /*
   * Both UIs use the Auth0 SPA SDK, which caches tokens under keys prefixed
   * @@auth0spajs@@, and a browser can hold more than one (some expired). Skip
   * expired entries, prefer the api.amplience.net audience, then take the one
   * that expires last. Same approach as flows-webhooks.core.js.
   */
  function getToken() {
    const now = Date.now() / 1000
    let best = null

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key || !key.startsWith("@@auth0spajs@@")) continue

      try {
        const entry = JSON.parse(localStorage.getItem(key))
        const token = entry?.body?.access_token
        const expiresAt =
          typeof entry?.expiresAt === "number" ? entry.expiresAt : Infinity
        if (!token || expiresAt <= now) continue

        const candidate = {
          token,
          expiresAt,
          api: key.includes("api.amplience.net"),
        }
        if (
          !best ||
          (candidate.api && !best.api) ||
          (candidate.api === best.api && candidate.expiresAt > best.expiresAt)
        ) {
          best = candidate
        }
      } catch (error) {
        // Not a token entry we can read; keep looking
      }
    }

    return best?.token ?? null
  }

  // Resolves to `data`, or throws an Error with a message fit to show inline.
  async function graphql(query, variables = {}) {
    const token = getToken()
    if (!token) {
      throw new Error("Not signed in - reload the page and try again.")
    }

    const response = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ query, variables }),
    })
    if (!response.ok) {
      throw new Error(`Amplience API returned ${response.status}.`)
    }

    const payload = await response.json()
    if (payload.errors?.length) {
      throw new Error(payload.errors[0].message || "The API rejected that.")
    }
    return payload.data
  }

  const VIEWER_QUERY = `{
    viewer {
      id
      organizations(first: 100) { edges { node { id name } } }
    }
  }`

  const MEMBERS_QUERY = `query ($id: ID!, $after: String) {
    node(id: $id) {
      ... on Organization {
        members(first: 100, after: $after) {
          pageInfo { hasNextPage endCursor }
          edges { node { id name email } }
        }
      }
    }
  }`

  /*
   * The classic UI's URLs carry the hub's GraphQL ID, which decodes to
   * "CMSHub:<orgId>/<hubId>". The org's GraphQL ID is "Organization:<orgId>",
   * encoded the same way (verified 2026-12-03). If that format ever changes,
   * the members query fails and badges fall back to initials.
   */
  function getOrgIdFromHubId(hubId) {
    const orgId = atob(hubId).split(":")[1]?.split("/")[0]
    if (!orgId) throw new Error("Couldn't work out the organisation.")
    return btoa(`Organization:${orgId}`)
  }

  /**
   * The signed-in user and the members of an org, found either by its name
   * (new UI URLs) or from one of its hubs (classic UI URLs). Users are keyed
   * by UUID, the form [user:] tags are written in.
   * @param {{orgName?: string, hubId?: string}} where
   * @returns {Promise<{viewerId: string, members: Map<string, {name: string, email: string}>}>}
   */
  async function getPeople({ orgName, hubId }) {
    const { viewer } = await graphql(VIEWER_QUERY)
    const org = hubId
      ? { id: getOrgIdFromHubId(hubId) }
      : viewer.organizations.edges
          .map((edge) => edge.node)
          .find((node) => node.name === orgName)
    if (!org) throw new Error(`Organisation "${orgName}" not found.`)

    const members = new Map()
    let after = null

    for (let page = 0; page < MAX_MEMBER_PAGES; page++) {
      const data = await graphql(MEMBERS_QUERY, { id: org.id, after })
      const connection = data.node.members

      for (const { node } of connection.edges) {
        // Users who haven't set a name come back with their email (or
        // nothing) as the name, sometimes with stray whitespace.
        const name = (node.name || node.email || "Unknown user").trim()
        members.set(toUserUuid(node.id), { name, email: node.email })
      }

      if (!connection.pageInfo.hasNextPage) break
      after = connection.pageInfo.endCursor
    }

    return { viewerId: toUserUuid(viewer.id), members }
  }

  /** @returns {Promise<{label: string, description: string}>} */
  async function getFlow(id) {
    const data = await graphql(
      `query ($id: ID!) { node(id: $id) { ... on ContentFlow { label description } } }`,
      { id },
    )
    return data.node
  }

  // Only the fields passed are changed (verified 2026-12-03: the flow
  // itself, its status and anything else omitted are left as they were).
  async function updateFlow(id, { label, description }) {
    await graphql(
      `mutation ($input: UpdateContentFlowInput!) {
        updateContentFlow(input: $input) { id }
      }`,
      { input: { id, label, description } },
    )
  }

  // New UI only: asks flows-filter.bridge.js (in the page's world) to make
  // the app refetch its flow list, so the card shows the change straight away.
  function refreshFlowList() {
    document.dispatchEvent(new CustomEvent(REFRESH_EVENT))
  }

  globalThis.AmplienceFlowsFilterApi = {
    getPeople,
    getFlow,
    updateFlow,
    refreshFlowList,
  }
})()
