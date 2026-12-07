type Listener = (x: number, y: number, rawX: number, rawY: number) => void

const listeners = new Set<Listener>()
const target = { x: -1, y: -1 }
const smooth = { x: -1, y: -1 }
let raf = 0
let lastT = 0

function kick() {
  if (!raf) raf = requestAnimationFrame(tick)
}

function onMove(e: PointerEvent) {
  if (e.pointerType === 'touch') return
  target.x = e.clientX
  target.y = e.clientY
  if (smooth.x < 0) {
    smooth.x = target.x
    smooth.y = target.y
  }
  kick()
}

function onLeave() {
  target.x = -1
  target.y = -1
  smooth.x = -1
  smooth.y = -1
  if (!raf) raf = requestAnimationFrame(tick)
}

function tick(now: number) {
  raf = 0
  const f = 1 - Math.pow(0.65, Math.min(50, now - (lastT || now)) / 16.7)
  lastT = now
  if (target.x >= 0) {
    smooth.x += (target.x - smooth.x) * f
    smooth.y += (target.y - smooth.y) * f
  }
  listeners.forEach((fn) => fn(smooth.x, smooth.y, target.x, target.y))
  const settled = target.x < 0 || (Math.abs(target.x - smooth.x) < 0.2 && Math.abs(target.y - smooth.y) < 0.2)
  if (!settled) raf = requestAnimationFrame(tick)
}

export function subscribe(fn: Listener) {
  if (listeners.size === 0) {
    addEventListener('pointermove', onMove)
    document.addEventListener('pointerleave', onLeave)
  }
  listeners.add(fn)
  fn(smooth.x, smooth.y, target.x, target.y)
  return () => {
    listeners.delete(fn)
    if (listeners.size === 0) {
      removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(raf)
      raf = 0
    }
  }
}
