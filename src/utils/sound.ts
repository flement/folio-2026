type SfxName = 'hover' | 'open' | 'close' | 'nav' | 'click' | 'splash' | 'ripple'

const custom: Partial<Record<SfxName, string>> = {}

const buffers = new Map<string, AudioBuffer>()
const last: Partial<Record<SfxName, number>> = {}
const MIN_GAP: Partial<Record<SfxName, number>> = { hover: 70, click: 30, nav: 40, splash: 200, ripple: 140 }

let ctx: AudioContext | null = null
let bus: GainNode | null = null
let clickBuf: AudioBuffer | null = null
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

// Shared chain: tame highs, soft-clip transients, then compress.
function out(c: AudioContext) {
  if (!bus) {
    bus = c.createGain()
    bus.gain.value = 0.45
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 6000
    lp.Q.value = 0.6
    const clip = c.createWaveShaper()
    const curve = new Float32Array(1024)
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * 1.5)
    clip.curve = curve
    clip.oversample = '2x'
    const comp = c.createDynamicsCompressor()
    comp.threshold.value = -28
    comp.knee.value = 12
    comp.ratio.value = 12
    comp.attack.value = 0.0005
    comp.release.value = 0.12
    bus.connect(lp).connect(clip).connect(comp).connect(c.destination)
  }
  return bus
}

// Watch-like tick: soft broadband click + short damped resonances.
function tick(freq: number, dur: number, gain: number, delay = 0, click = true) {
  const c = ac()
  const t = c.currentTime + delay
  const f0 = freq * (0.97 + Math.random() * 0.06)

  if (click) {
    const clickLen = Math.max(1, Math.ceil(c.sampleRate * 0.024))
    if (!clickBuf) {
      clickBuf = c.createBuffer(1, clickLen, c.sampleRate)
      const d = clickBuf.getChannelData(0)
      for (let i = 0; i < clickLen; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (clickLen * 0.18))
    }
    const src = c.createBufferSource()
    const bp = c.createBiquadFilter()
    const g = c.createGain()
    src.buffer = clickBuf
    bp.type = 'bandpass'
    bp.frequency.value = Math.max(500, f0 * 0.9)
    bp.Q.value = 0.6
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.024)
    src.connect(bp).connect(g).connect(out(c))
    src.start(t)
    src.stop(t + 0.03)
  }

  for (const [mul, amp] of [
    [0.57, 0.16],
    [1, 0.55],
    [1.83, 0.18],
  ] as const) {
    const osc = c.createOscillator()
    const rg = c.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f0 * mul, t)
    osc.frequency.exponentialRampToValueAtTime(f0 * mul * 0.92, t + dur)
    rg.gain.setValueAtTime(0, t)
    rg.gain.linearRampToValueAtTime(gain * amp, t + 0.003)
    rg.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(rg).connect(out(c))
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }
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
  src.connect(out(c))
  src.start()
}

export function play(name: SfxName, pitch = 1, volume = 1, depth = 0.5) {
  depth = Math.min(1, Math.max(0, depth))
  volume = Math.min(1, Math.max(0, volume))
  pitch = Math.min(2, Math.max(0.5, pitch))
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
        tick(4200 * pitch, 0.03, 0.02)
        break
      case 'open':
        tick(2400 * pitch, 0.05, 0.035)
        tick(3600 * pitch, 0.04, 0.025, 0.05)
        break
      case 'close':
        tick(2000 * pitch, 0.05, 0.035)
        tick(3000 * pitch, 0.035, 0.018, 0.035)
        break
      case 'nav':
        tick(3200 * pitch, 0.035, 0.028)
        break
      case 'click':
        tick(2800 * pitch, 0.04, 0.035)
        tick(4200 * pitch, 0.05, 0.02, 0.03)
        break
      case 'splash': {
        const yPitch = 1.4 - depth * 0.8
        const dur = 0.09 + depth * 0.24
        tick(170 * pitch * yPitch, dur, 0.05 * volume)
        tick(700 * pitch * yPitch, dur * 0.6, 0.025 * volume, 0.012)
        tick(2600 * pitch * yPitch, 0.02, 0.014 * volume, 0.03)
        break
      }
      case 'ripple': {
        const yPitch = 1.25 - depth * 0.5
        const dur = 0.07 + depth * 0.16
        tick(2200 * pitch * yPitch, 0.035, 0.016 * volume, 0, false)
        tick(3300 * pitch * yPitch, dur * 0.5, 0.012 * volume, 0.02, false)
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
