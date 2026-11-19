import { DEFAULT_PALETTE, palettes } from './sfx/registry.ts'
import type { Palette, SfxName, Voice } from './sfx/types.ts'

export type { Palette, SfxName } from './sfx/types.ts'

// Optional hand-made samples, keyed by event, overriding the palette.
const custom: Partial<Record<SfxName, string>> = {}

const MIN_GAP: Partial<Record<SfxName, number>> = { hover: 70, click: 30, nav: 40, splash: 200, ripple: 140 }
const last: Partial<Record<SfxName, number>> = {}
const buffers = new Map<string, AudioBuffer>()

let ctx: AudioContext | null = null
let master: GainNode | null = null
let voice: Voice | null = null
let paletteId = readPalette()
let masterVolume = 1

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

function readPalette() {
  try {
    const stored = localStorage.getItem('sfx-palette')
    if (stored && palettes.some((p) => p.id === stored)) return stored
  } catch {}
  return DEFAULT_PALETTE
}

function ac() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = masterVolume
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function current(): Voice {
  const c = ac()
  if (!voice) {
    const palette = palettes.find((p) => p.id === paletteId) ?? palettes[0]!
    voice = palette.build(c)
    voice.out.connect(master!)
  }
  return voice
}

/** Metadata for the audition lab / any palette picker. */
export function listPalettes(): Palette[] {
  return palettes
}

export function getPalette(): string {
  return paletteId
}

export function setPalette(id: string) {
  if (id === paletteId || !palettes.some((p) => p.id === id)) return
  paletteId = id
  try {
    localStorage.setItem('sfx-palette', id)
  } catch {}
  if (voice) {
    voice.out.disconnect()
    voice.dispose()
    voice = null
  }
}

/** Master level, 0–1. Not persisted: meant for the audition lab. */
export function setMasterVolume(v: number) {
  masterVolume = Math.min(1, Math.max(0, v))
  if (master) master.gain.value = masterVolume
}

async function sample(url: string, volume: number) {
  const c = ac()
  let buf = buffers.get(url)
  if (!buf) {
    const res = await fetch(url)
    buf = await c.decodeAudioData(await res.arrayBuffer())
    buffers.set(url, buf)
  }
  const src = c.createBufferSource()
  const g = c.createGain()
  g.gain.value = volume
  src.buffer = buf
  src.connect(g).connect(master!)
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
      void sample(url, volume).catch(() => {})
      return
    }
    const c = ac()
    current().play(name, { t: c.currentTime + 0.001, pitch, volume, depth })
  } catch {}
}

/** Offline render of one event, for the lab's loudness meter. */
export async function render(
  palette: Palette,
  name: SfxName,
  seconds = 2,
  opts: { pitch?: number; volume?: number; depth?: number } = {},
): Promise<{ peak: number; rms: number; loud: number; ms: number }> {
  const rate = 48000
  const offline = new OfflineAudioContext(1, Math.ceil(rate * seconds), rate)
  const v = palette.build(offline)
  v.out.connect(offline.destination)
  v.play(name, { t: 0.02, pitch: opts.pitch ?? 1, volume: opts.volume ?? 1, depth: opts.depth ?? 0.5 })
  const buf = await offline.startRendering()
  const d = buf.getChannelData(0)
  const win = Math.round(rate * 0.05)
  let peak = 0
  let sum = 0
  let loud = 0
  let end = 0
  for (let i = 0; i < d.length; i++) {
    const a = Math.abs(d[i]!)
    if (a > peak) peak = a
    sum += d[i]! * d[i]!
    if (a > 0.0005) end = i
  }
  for (let i = 0; i + win < d.length; i += win) {
    let s = 0
    for (let j = 0; j < win; j++) s += d[i + j]! * d[i + j]!
    const r = Math.sqrt(s / win)
    if (r > loud) loud = r
  }
  return { peak, rms: Math.sqrt(sum / d.length), loud, ms: (end / rate) * 1000 }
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
