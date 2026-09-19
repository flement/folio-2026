type Listener = (x: number, y: number, rawX: number, rawY: number) => void

const listeners = new Set<Listener>()
const target = { x: -1, y: -1 }
const smooth = { x: -1, y: -1 }
let raf = 0

function onMove(e: MouseEvent) {
  target.x = e.clientX
  target.y = e.clientY
  if (smooth.x < 0) {
    smooth.x = target.x
    smooth.y = target.y
  }
}

function onLeave() {
  target.x = -1
  target.y = -1
  smooth.x = -1
  smooth.y = -1
}

let lastT = 0

function tick(now: number) {
  // ponytail: exp smoothing normalized to 60fps — same feel at 30/120fps
  const f = 1 - Math.pow(0.65, Math.min(50, now - (lastT || now)) / 16.7)
  lastT = now
  if (target.x >= 0) {
    smooth.x += (target.x - smooth.x) * f
    smooth.y += (target.y - smooth.y) * f
  }
  listeners.forEach((fn) => fn(smooth.x, smooth.y, target.x, target.y))
  raf = requestAnimationFrame(tick)
}

export function subscribe(fn: Listener) {
  if (listeners.size === 0) {
    addEventListener('mousemove', onMove)
    document.addEventListener('mouseleave', onLeave)
    raf = requestAnimationFrame(tick)
  }
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
    if (listeners.size === 0) {
      removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      cancelAnimationFrame(raf)
    }
  }
}
