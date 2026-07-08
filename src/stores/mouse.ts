type Listener = (x: number, y: number) => void
const listeners = new Set<Listener>()

function onMove(e: MouseEvent) {
  listeners.forEach(fn => fn(e.clientX, e.clientY))
}

export function subscribe(fn: Listener) {
  if (listeners.size === 0) addEventListener('mousemove', onMove)
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
    if (listeners.size === 0) removeEventListener('mousemove', onMove)
  }
}
