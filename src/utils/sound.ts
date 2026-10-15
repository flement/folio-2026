type SfxName = 'hover' | 'open' | 'close' | 'nav' | 'click' | 'splash' | 'ripple'

// shortcut: synthèse WebAudio, upgrade quand sons perso voulus -> déposer fichiers dans public/sfx et mapper ici
const custom: Partial<Record<SfxName, string>> = {}

const buffers = new Map<string, AudioBuffer>()
const last: Partial<Record<SfxName, number>> = {}
const MIN_GAP: Partial<Record<SfxName, number>> = { hover: 70, splash: 200, ripple: 110 }

let ctx: AudioContext | null = null
let muted =
  typeof localStorage !== 'undefined' &&
  (localStorage.getItem('sfx-muted') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches)

export const isMuted = () => muted
export function setMuted(m: boolean) {
  muted = m
  try {
    localStorage.setItem('sfx-muted', m ? '1' : '0')
  } catch {}
}

function ac() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function tone(f0: number, f1: number, dur: number, gain = 0.03, delay = 0, cutoff = 8000) {
  const c = ac()
  const t = c.currentTime + delay
  const osc = c.createOscillator()
  const f = c.createBiquadFilter()
  const g = c.createGain()
  osc.type = 'square'
  osc.frequency.setValueAtTime(f0, t)
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur)
  f.type = 'lowpass'
  f.frequency.value = cutoff
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(f).connect(g).connect(c.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

async function sample(url: string) {
  const c = ac()
  let buf = buffers.get(url)
  if (!buf) {
    const res = await fetch(url)
    buf = await c.decodeAudioData(await res.arrayBuffer())
    buffers.set(url, buf)
  }
  const src = c.createBufferSource()
  src.buffer = buf
  src.connect(c.destination)
  src.start()
}

export function play(name: SfxName, pitch = 1, volume = 1, depth = 0.5) {
  depth = Math.min(1, Math.max(0, depth))
  if (muted) return
  try {
    const now = performance.now()
    if (now - (last[name] ?? 0) < (MIN_GAP[name] ?? 0)) return
    last[name] = now
    const url = custom[name]
    if (url) {
      void sample(url).catch(() => {})
      return
    }
    switch (name) {
      case 'hover':
        tone(1500, 1500, 0.03, 0.012)
        break
      case 'open':
        tone(520, 1040, 0.08)
        tone(780, 1560, 0.08, 0.03, 0.07)
        break
      case 'close':
        tone(1040, 260, 0.1)
        break
      case 'nav':
        tone(660, 660, 0.05, 0.025)
        tone(990, 990, 0.05, 0.02, 0.04)
        break
      case 'click':
        tone(880, 880, 0.045)
        tone(1318, 1318, 0.09, 0.03, 0.045)
        break
      case 'splash': {
        const yPitch = 1.4 - depth * 0.8
        const dur = 0.4 + depth * 2.2
        const cut = 12000 - depth * 11500
        tone(320 * pitch * yPitch, 70 * pitch * yPitch, 0.14 * dur, 0.02 * volume, 0, cut)
        tone(480 * pitch * yPitch, 90 * pitch * yPitch, 0.12 * dur, 0.012 * volume, 0.02 + depth * 0.14, cut * 1.2)
        tone(240 * pitch * yPitch, 50 * pitch * yPitch, 0.18 * dur, 0.008 * volume, 0.04 + depth * 0.28, cut * 0.8)
        break
      }
      case 'ripple': {
        const yPitch = 1.4 - depth * 0.8
        const dur = 0.4 + depth * 2.2
        const cut = 12000 - depth * 11500
        tone(520 * pitch * yPitch, 180 * pitch * yPitch, 0.09 * dur, 0.016 * volume, 0, cut)
        tone(780 * pitch * yPitch, 260 * pitch * yPitch, 0.07 * dur, 0.008 * volume, 0.02 + depth * 0.14, cut * 1.2)
        break
      }
    }
  } catch {}
}

export function initGlobalSounds() {
  if (document.documentElement.dataset.sfx) return
  document.documentElement.dataset.sfx = '1'
  document.addEventListener('mouseover', (e) => {
    if (!(e.target instanceof Element)) return
    const el = e.target.closest('a, button, [data-card]')
    if (!el) return
    if (e.relatedTarget instanceof Node && el.contains(e.relatedTarget)) return
    play('hover')
  })
  document.addEventListener(
    'click',
    (e) => {
      if (!(e.target instanceof HTMLElement)) return
      const el = e.target.closest('a, button')
      if (!el || el.closest('[data-prev], [data-next]')) return
      play('click')
    },
    true,
  )
}
