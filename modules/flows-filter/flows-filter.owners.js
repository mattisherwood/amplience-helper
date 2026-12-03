// Flows Filter - flow owners (both UIs)
//
// The owner badge, the picker it opens, and saving a new owner. Shared by
// flows-filter.js (classic) and flows-filter.nextgen.js (new UI), which each
// decide where the badge goes and how their card catches up after a change.
//
// An owner is stored as a [user:<uuid>] tag at the end of the flow's
// description ([user:Org] for shared flows) - see parseFlowText() in
// utils.js. Older flows use "[AB]" initials in the title instead, which are
// still shown, and are removed when an owner is chosen.

;(function () {
  "use strict"

  const api = globalThis.AmplienceFlowsFilterApi
  if (!api) {
    console.error("[Amplience Helper] flows-filter.api.js not loaded")
    return
  }

  let picker = null

  function getInitials(name) {
    const words = name.trim().split(/\s+/)
    const letters = words.length > 1 ? [words[0], words.at(-1)] : words
    return letters.map((word) => word.charAt(0).toUpperCase()).join("")
  }

  /**
   * What the badge shows for a flow, or null if it has no owner.
   * @param {{author: string, userId: string}} flow - from parseFlowText()
   * @param {{viewerId: string, members: Map} | null} people - null while loading
   * @returns {{value: string, label: string, name: string} | null}
   *   `value` is what the picker preselects ("" for old-style initials)
   */
  function getOwner({ author, userId }, people) {
    if (userId) {
      const member = people?.members.get(userId)
      if (member) {
        return { value: userId, label: getInitials(member.name), name: member.name }
      }
      return {
        value: userId,
        label: people ? "?" : "…",
        name: people ? "Unknown user" : "Loading…",
      }
    }

    if (author === "Org") {
      return { value: "Org", label: "Org", name: "Shared (Org)" }
    }

    // Old-style initials: no user behind them, so nothing to preselect.
    return author ? { value: "", label: author, name: author } : null
  }

  // Moves ownership into a [user:] tag at the end of the description (or
  // removes it, for ""), dropping any old "[AB]" initials from the title.
  // Resolves to the flow's new { label, description }.
  async function setOwner(flowId, value) {
    const flow = await api.getFlow(flowId)

    const label = flow.label
      .replace(FLOW_AUTHOR_PATTERN, " ")
      .replace(/\s{2,}/g, " ")
      .trim()
    const description = [
      (flow.description || "").replace(FLOW_USER_PATTERN, " ").trim(),
      value && `[user:${value}]`,
    ]
      .filter(Boolean)
      .join(" ")

    await api.updateFlow(flowId, { label, description })
    return { label, description }
  }

  function setChipColour(element, label) {
    if (/^\w+$/.test(label)) {
      element.style.backgroundColor = createHexColorFromString(label, {
        shade: "light",
        threshold: 200,
      })
    }
  }

  /* ------------------------------------------------------------ picker ---- */

  function closePicker() {
    if (!picker) return
    picker.remove()
    picker = null
    document.removeEventListener("pointerdown", onPointerDownOutside, true)
    document.removeEventListener("keydown", onPickerKeydown, true)
    window.removeEventListener("scroll", onScroll, true)
    window.removeEventListener("resize", closePicker)
  }

  function onPointerDownOutside(event) {
    if (!picker.contains(event.target)) closePicker()
  }

  function onPickerKeydown(event) {
    if (event.key === "Escape") closePicker()
  }

  // Close when the page scrolls (the picker is positioned once), but not
  // when the picker's own list scrolls.
  function onScroll(event) {
    if (!picker.contains(event.target)) closePicker()
  }

  function createOption(label, name, isCurrent, onChoose) {
    const option = document.createElement("button")
    option.type = "button"
    option.className = "ah-flow-owner-option"
    if (isCurrent) option.setAttribute("aria-current", "true")

    const chip = document.createElement("span")
    chip.className = "ah-flow-owner-chip"
    chip.textContent = label
    setChipColour(chip, label)

    option.append(chip, name)
    option.addEventListener("click", onChoose)
    return option
  }

  function openPicker(badge, { flowId, currentValue, people, onChange }) {
    closePicker()

    picker = document.createElement("div")
    picker.className = "ah-flow-owner-picker"
    picker.setAttribute("role", "menu")
    picker.setAttribute("aria-label", "Change owner")

    const heading = document.createElement("div")
    heading.className = "ah-flow-owner-heading"
    heading.textContent = "Owner"

    const list = document.createElement("div")
    list.className = "ah-flow-owner-list"

    const status = document.createElement("div")
    status.className = "ah-flow-owner-status"
    status.hidden = true

    async function choose(value) {
      if (value === currentValue) return closePicker()

      picker.querySelectorAll("button").forEach((b) => (b.disabled = true))
      status.hidden = false
      status.textContent = "Saving…"

      try {
        const flow = await setOwner(flowId, value)
        closePicker()
        onChange(flow)
      } catch (error) {
        console.error("[Amplience Helper] Couldn't change flow owner", error)
        status.textContent = `Couldn't save: ${error.message}`
        picker.querySelectorAll("button").forEach((b) => (b.disabled = false))
      }
    }

    const members = [...(people?.members ?? [])].sort(([, a], [, b]) =>
      a.name.localeCompare(b.name),
    )
    for (const [uuid, member] of members) {
      const name =
        uuid === people.viewerId ? `${member.name} (you)` : member.name
      list.appendChild(
        createOption(getInitials(member.name), name, uuid === currentValue, () =>
          choose(uuid),
        ),
      )
    }

    list.appendChild(
      createOption("Org", "Shared (Org)", currentValue === "Org", () =>
        choose("Org"),
      ),
    )
    list.appendChild(createOption("", "No owner", false, () => choose("")))

    if (!people?.members.size) {
      status.hidden = false
      status.textContent = people
        ? "Couldn't load this organisation's members."
        : "Loading members…"
    }

    picker.append(heading, list, status)
    document.body.appendChild(picker)

    // Below the badge, right-aligned with it, kept inside the viewport.
    const rect = badge.getBoundingClientRect()
    const top =
      rect.bottom + 4 + picker.offsetHeight > window.innerHeight
        ? Math.max(8, rect.top - 4 - picker.offsetHeight)
        : rect.bottom + 4
    picker.style.top = `${top}px`
    picker.style.left = `${Math.max(8, rect.right - picker.offsetWidth)}px`

    document.addEventListener("pointerdown", onPointerDownOutside, true)
    document.addEventListener("keydown", onPickerKeydown, true)
    window.addEventListener("scroll", onScroll, true)
    window.addEventListener("resize", closePicker)

    picker.querySelector("button")?.focus()
  }

  /* ------------------------------------------------------------- badge ---- */

  /**
   * The owner badge: a button that opens the picker. Clicks don't reach the
   * card, which would otherwise open the flow (new UI) or its menu (classic).
   * @param {object} options
   * @param {string} options.className - each UI's own badge class
   * @param {string} options.flowId
   * @param {object} options.flow - from parseFlowText()
   * @param {object|null} options.people - see getOwner()
   * @param {function} options.onChange - called with { label, description }
   *   after a new owner is saved
   * @param {string} [options.initials] - the signed-in user's initials, for
   *   old-style owners (see isMine())
   */
  function createOwnerBadge({
    className,
    flowId,
    flow,
    people,
    onChange,
    initials,
  }) {
    const owner = getOwner(flow, people)
    const badge = document.createElement("button")
    badge.type = "button"
    badge.className = className

    if (owner) {
      badge.textContent = owner.label
      badge.title = owner.name
      badge.setAttribute("aria-label", `Owner: ${owner.name}. Change owner`)
      setChipColour(badge, owner.label)
      if (isMine(flow, people, initials)) badge.classList.add("is-mine")
    } else {
      badge.textContent = "+"
      badge.title = "Set an owner"
      badge.setAttribute("aria-label", "Set an owner")
      badge.classList.add("is-empty")
    }

    badge.addEventListener("click", (event) => {
      event.preventDefault()
      event.stopPropagation()
      openPicker(badge, {
        flowId,
        currentValue: owner?.value ?? "",
        people,
        onChange,
      })
    })
    badge.addEventListener("keydown", (event) => event.stopPropagation())

    return badge
  }

  /**
   * Whether a flow belongs to the signed-in user: by [user:] tag if it has
   * one, otherwise by matching the title's initials to `initials` (or, if
   * none are given, the signed-in user's initials from the member list).
   */
  function isMine(flow, people, initials) {
    if (flow.userId) return flow.userId === people?.viewerId

    const viewer = people?.members.get(people.viewerId)
    const myInitials = initials || (viewer ? getInitials(viewer.name) : "")
    return Boolean(myInitials) && flow.author === myInitials
  }

  globalThis.AmplienceFlowOwners = {
    createOwnerBadge,
    closePicker,
    isMine,
  }
})()
