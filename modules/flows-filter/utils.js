function hashString(str) {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash = hash & hash // Convert to 32bit integer
  }
  return Math.abs(hash)
}

/**
 * Calculates a consistent colour based on the string so that the same string always has the same colour
 * @param {string} str - The input string to generate a color for
 * @param {object} [options] - Optional settings
 * @param {"light"|"dark"} [options.shade] - "light" or "dark" to specify the shade of the color (default: any shade)
 * @param {number} [options.threshold=128] - A value between 0 and 255 to specify the minimum or maximum brightness of the color
 * @returns {string} A hex color code (e.g., "#a1b2c3")
 */
function createHexColorFromString(str, options = {}) {
  const { shade, threshold = 128 } = options

  const hash = hashString(str)

  // Light shades sit between the threshold and 255, so each channel stays a
  // valid two-digit hex value.
  const range = shade === "light" ? 256 - threshold : threshold || 255
  const offset = shade === "light" ? threshold : 0

  const color = `#${[0, 1, 2]
    .map((i) =>
      (Math.floor((hash >> (i * 8)) % range) + offset)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`

  return color
}

/*
 * Flow naming convention, shared by the classic (flows-filter.js) and new UI
 * (flows-filter.nextgen.js) flow lists:
 *   - "[user:<id>]" in the description is the flow's owner. The id is the
 *     user's UUID, or their full GraphQL ID (base64 of "User:<uuid>"), or
 *     "Org" for shared flows. Only the new UI can resolve and set it.
 *   - "[AB]" in the title is the older author-initials convention ("[Org]"
 *     for shared flows), still read as a fallback
 *   - "#word" in the title or description is a tag
 *
 * Anything written as `#word` is treated as a tag, except things that are
 * clearly not meant as one: plain numbers (#1, #36) and 3- or 6-digit hex
 * colour codes (#fff, #0f0f0f). Those stay in the title/description as-is.
 * 4- and 8-digit hex codes are deliberately not excluded, as too many real
 * words fit that shape (#cafe, #face, #deadbeef).
 */
const FLOW_TAG_PATTERN = /#([\w-]+)/g
const FLOW_AUTHOR_PATTERN = /\s*\[([^\]]{1,3})\]\s*/
const FLOW_USER_PATTERN = /\s*\[user:([^\]\s]+)\]\s*/i

function isNotAFlowTag(tag) {
  return /^\d+$/.test(tag) || /^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(tag)
}

function stripFlowTags(text) {
  return text
    .replace(FLOW_TAG_PATTERN, (match, tag) =>
      isNotAFlowTag(tag) ? match : "",
    )
    .replace(/\s{2,}/g, " ")
    .trim()
}

/**
 * Turns a user ID in either accepted form (UUID, or GraphQL ID) into a UUID.
 * Anything else (e.g. "Org") is returned unchanged.
 * @param {string} id
 * @returns {string}
 */
function toUserUuid(id) {
  try {
    const decoded = atob(id)
    if (decoded.startsWith("User:")) return decoded.slice(5)
  } catch (error) {
    // Not base64, so already a UUID (or "Org")
  }
  return id
}

/**
 * Splits a flow's title and description into owner, tags and clean text.
 * `userId` is the owner's UUID from a [user:] tag, or "" if there isn't one.
 * `author` is "Org" for shared flows, otherwise the title's initials, if any.
 * @param {string} titleText
 * @param {string} [descriptionText]
 * @returns {{author: string, userId: string, title: string, description: string, tags: string[]}}
 */
function parseFlowText(titleText, descriptionText = "") {
  const titleSource = titleText.trim()
  const userMatch = descriptionText.match(FLOW_USER_PATTERN)
  const descriptionSource = descriptionText
    .replace(FLOW_USER_PATTERN, " ")
    .trim()
  const authorMatch = titleSource.match(FLOW_AUTHOR_PATTERN)
  const user = userMatch ? toUserUuid(userMatch[1]) : ""
  const isOrg = user.toLowerCase() === "org"

  const tags = [
    ...titleSource.matchAll(FLOW_TAG_PATTERN),
    ...descriptionSource.matchAll(FLOW_TAG_PATTERN),
  ]
    .map((m) => m[1])
    .filter((tag) => !isNotAFlowTag(tag))
    .filter((tag, index, allTags) => allTags.indexOf(tag) === index)

  return {
    author: isOrg ? "Org" : authorMatch ? authorMatch[1] : "",
    userId: isOrg ? "" : user,
    title: stripFlowTags(titleSource.replace(FLOW_AUTHOR_PATTERN, " ")),
    description: stripFlowTags(descriptionSource),
    tags,
  }
}

function getUsername() {
  return new Promise((resolve) => {
    const avatar = document.querySelector("a.mantine-Avatar-root")
    if (!avatar) {
      resolve("")
      return
    }

    const rect = avatar.getBoundingClientRect()
    const mouseEventInit = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    }

    // Mantine/React handlers typically react to one of these hover events.
    avatar.dispatchEvent(new MouseEvent("mouseenter", mouseEventInit))
    avatar.dispatchEvent(new MouseEvent("mouseover", mouseEventInit))
    avatar.dispatchEvent(new MouseEvent("mousemove", mouseEventInit))

    window.setTimeout(() => {
      const tooltip = document.querySelector(
        '[role="tooltip"], .mantine-Tooltip-tooltip',
      )

      let username = ""
      if (tooltip) {
        username = tooltip.textContent ? tooltip.textContent.trim() : ""
      }

      avatar.dispatchEvent(new MouseEvent("mouseout", mouseEventInit))
      avatar.dispatchEvent(new MouseEvent("mouseleave", mouseEventInit))
      resolve(username)
    }, 150)
  })
}

// Make functions available globally for content scripts
window.hashString = hashString
window.getUsername = getUsername
