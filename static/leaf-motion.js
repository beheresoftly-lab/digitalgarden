// Project the actual Quartz links as springs. Start from the editorial layout;
// rest lengths scale with the graph so dragging a note moves its neighbours.
function mount(map) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)")
  const pause = map.closest("main").querySelector(".still input")
  const drift = map.closest(".nearby") ? 0.46 : 1
  const nodes = [...map.querySelectorAll("[data-note]")].map((el, i) => ({
    el,
    id: el.dataset.note,
    homeX: parseFloat(el.style.left) / 100,
    homeY: parseFloat(el.style.top) / 100,
    phase: i * 2.4,
  }))
  const edges = [...map.querySelectorAll("line")].map((el) => {
    const [a, b] = el.dataset.pair.split(" ").map((id) => nodes.find((n) => n.id === id))
    return { el, a, b }
  })
  for (const node of nodes) {
    const incident = edges.filter(({ a, b }) => a === node || b === node)
    const highlight = () => {
      const active = node.el.matches(":hover, :focus-visible")
      for (const { el } of incident) el.classList.toggle("connected", active)
    }
    for (const event of ["pointerenter", "pointerleave", "focus", "blur"]) {
      node.el.addEventListener(event, highlight)
    }
  }
  const controls = map.nextElementSibling
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
  let w,
    h,
    zoom = 1,
    panX = 0,
    panY = 0,
    drag = null,
    frame,
    visible = false,
    time = 0,
    last = 0,
    blockClick = false
  function paint() {
    for (const n of nodes) {
      n.left = (n.x - w / 2) * zoom + w / 2 + panX
      n.top = (n.y - h / 2) * zoom + h / 2 + panY
      n.el.style.left = n.left + "px"
      n.el.style.top = n.top + "px"
    }
    for (const { el, a, b } of edges) {
      el.setAttribute("x1", a.left)
      el.setAttribute("y1", a.top)
      el.setAttribute("x2", b.left)
      el.setAttribute("y2", b.top)
    }
  }
  function reset() {
    w = map.clientWidth
    h = map.clientHeight
    zoom = 1
    map.classList.remove("zoomed")
    panX = panY = 0
    for (const n of nodes) {
      const label = n.el.querySelector("span")
      n.padX = Math.max(24, label.offsetWidth / 2 + 4, n.el.querySelector("i").offsetWidth / 2 + 2)
      n.padY =
        Math.max(
          24,
          Math.abs(label.offsetTop - 22),
          Math.abs(label.offsetTop + label.offsetHeight - 22),
        ) + 4
      n.x = clamp(w * n.homeX, n.padX, w - n.padX)
      n.y = clamp(h * n.homeY, n.padY, h - n.padY)
      n.vx = n.vy = 0
    }
    for (const e of edges) e.rest = Math.hypot(e.a.x - e.b.x, e.a.y - e.b.y)
    controls.querySelector("output").textContent = "100%"
    paint()
  }
  const still = () => motion.matches || pause.checked
  function tick(now) {
    if (!map.isConnected) return
    if (now - last > 30) {
      time += Math.min(now - last, 50) / 1000
      last = now
      // Hooke's law transfers tension in both directions, independent of link direction.
      for (const { a, b, rest } of edges) {
        const dx = b.x - a.x,
          dy = b.y - a.y,
          len = Math.hypot(dx, dy) || 1
        const k = ((len - rest) / len) * 0.068
        a.vx += dx * k
        a.vy += dy * k
        b.vx -= dx * k
        b.vy -= dy * k
      }
      for (const n of nodes) {
        if (drag?.node === n || (!drag && n.el.matches(":focus-visible"))) {
          n.vx = n.vy = 0
          continue
        }
        const x = w * (n.homeX + drift * 0.039 * Math.sin(time * 0.82 + n.phase))
        const y = h * (n.homeY + drift * 0.057 * Math.cos(time * 0.95 + n.phase))
        n.vx = 0.82 * (n.vx + (x - n.x) * 0.027)
        n.vy = 0.82 * (n.vy + (y - n.y) * 0.027)
        n.x = clamp(n.x + n.vx, n.padX, w - n.padX)
        n.y = clamp(n.y + n.vy, n.padY, h - n.padY)
      }
      paint()
    }
    frame = requestAnimationFrame(tick)
  }
  function resume() {
    cancelAnimationFrame(frame)
    if (visible && !still() && !document.hidden) frame = requestAnimationFrame(tick)
  }
  function scale(next, x = w / 2, y = h / 2) {
    const z = clamp(next, 0.75, 2.5)
    panX = x - w / 2 - ((x - w / 2 - panX) * z) / zoom
    panY = y - h / 2 - ((y - h / 2 - panY) * z) / zoom
    zoom = z
    map.classList.toggle("zoomed", z > 1)
    if (z <= 1) panX = panY = 0
    controls.querySelector("output").textContent = Math.round(100 * z) + "%"
    paint()
  }
  controls.onclick = (e) => {
    const op = e.target.closest("button")?.dataset.action
    if (op === "reset") reset()
    if (op === "in" || op === "out") scale(zoom + (op === "in" ? 0.25 : -0.25))
  }
  map.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey && !e.metaKey && !map.matches(":focus-within")) return
      e.preventDefault()
      const r = map.getBoundingClientRect()
      scale(zoom * Math.exp(-e.deltaY * 0.002), e.clientX - r.left, e.clientY - r.top)
    },
    { passive: false },
  )
  map.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || drag) return
    blockClick = false
    const node = nodes.find((n) => n.el.contains(e.target))
    drag = {
      id: e.pointerId,
      node,
      x: e.clientX,
      y: e.clientY,
      startX: node?.x ?? panX,
      startY: node?.y ?? panY,
    }
    ;(node?.el ?? map).setPointerCapture(e.pointerId)
  })
  map.addEventListener("pointermove", (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (!blockClick && Math.hypot(dx, dy) < 5) return
    blockClick = true
    const n = drag.node
    if (n) {
      n.x = clamp(drag.startX + dx / zoom, n.padX, w - n.padX)
      n.y = clamp(drag.startY + dy / zoom, n.padY, h - n.padY)
    } else if (zoom > 1) {
      panX = clamp(drag.startX + dx, (-w * (zoom - 1)) / 2, (w * (zoom - 1)) / 2)
      panY = clamp(drag.startY + dy, (-h * (zoom - 1)) / 2, (h * (zoom - 1)) / 2)
    }
    paint()
  })
  map.addEventListener("lostpointercapture", (e) => {
    if (e.pointerId === drag?.id) drag = null
  })
  map.addEventListener("dragstart", (e) => e.preventDefault())
  map.addEventListener(
    "click",
    (e) => {
      if (blockClick && e.detail) {
        e.preventDefault()
        e.stopPropagation()
        blockClick = false
      }
    },
    true,
  )
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    resume()
  })
  const size = new ResizeObserver(reset)
  reset()
  viewport.observe(map)
  size.observe(map)
  pause.addEventListener("change", resume)
  motion.addEventListener("change", resume)
  document.addEventListener("visibilitychange", resume)
  return () => {
    cancelAnimationFrame(frame)
    size.disconnect()
    viewport.disconnect()
    motion.removeEventListener("change", resume)
    document.removeEventListener("visibilitychange", resume)
  }
}
let active, dispose
function init() {
  const map = document.querySelector(".constellation")
  if (active === map) return
  dispose?.()
  active = map
  dispose = map ? mount(map) : undefined
}
document.addEventListener("nav", init)
init()
