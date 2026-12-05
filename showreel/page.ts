// Runs in headless Chrome, driven by build.ts: draws the type plates with the
// site font and renders the score through the site's own sfx palette.
import { palettes } from '../src/utils/sfx/registry.ts'
import type { SfxName } from '../src/utils/sfx/types.ts'

type Plate = { name: string; title: string; sub: string; left: string; right: string }
type Note = { t: number; name: SfxName; pitch: number; volume?: number; depth?: number }
type Job = { plates: Plate[]; months: string[]; cell: number; notes: Note[]; duration: number; palette: string }

const BLACK = '#000'
const GREY = '#8c8c8c'
const LINE = '#e2e2e2'
const post = (path: string, body: BodyInit) => fetch(path, { method: 'POST', body })

function canvas(w: number, h: number, bg?: string) {
  const c = new OffscreenCanvas(w, h)
  const x = c.getContext('2d')!
  if (bg) {
    x.fillStyle = bg
    x.fillRect(0, 0, w, h)
  }
  return [c, x] as const
}

function text(x: OffscreenCanvasRenderingContext2D, s: string, px: number, py: number, size: number, color: string, align: CanvasTextAlign = 'left', track = 0) {
  const set = () => {
    x.font = `400 ${size}px SG`
    x.letterSpacing = `${size * track}px`
  }
  set()
  while (size > 24 && x.measureText(s).width > 984) {
    size -= 2
    set()
  }
  x.fillStyle = color
  x.textAlign = align
  x.fillText(s, px, py)
  return x.measureText(s).width
}

async function save(name: string, c: OffscreenCanvas) {
  await post(`/out/${name}`, await c.convertToBlob({ type: 'image/png' }))
}

// Opaque everywhere except the strip, title and media zone, so the previous segment's
// re-encoded still never shows through (it drifts towards grey after a few generations).
function hud() {
  const [c, x] = canvas(1080, 1920, '#fff')
  x.clearRect(0, 214, 1080, 68)
  x.clearRect(0, 312, 1080, 232)
  x.clearRect(0, 568, 1080, 1224)
  const w = text(x, 'flement', 48, 176, 40, BLACK)
  text(x, '(clément renou)', 48 + w + 14, 176, 30, GREY)
  text(x, 'paris, fr', 1032, 176, 30, GREY, 'right')
  x.fillStyle = LINE
  x.fillRect(0, 212, 1080, 2)
  x.fillRect(0, 282, 1080, 2)
  // Same dotted outline as the site's selected type filter, used as the timeline playhead.
  x.strokeStyle = BLACK
  x.lineWidth = 2
  x.setLineDash([3, 5])
  x.strokeRect(41, 219, 198, 58)
  text(x, 'clément renou', 48, 1868, 30, BLACK)
  text(x, 'instagram @renou.clement', 1032, 1868, 30, GREY, 'right')
  return c
}

function strip(months: string[], cell: number) {
  const [c, x] = canvas(months.length * cell, 72)
  months.forEach((m, i) => {
    x.fillStyle = LINE
    x.fillRect(i * cell, 0, 2, 72)
    text(x, m, i * cell + 20, 46, 30, BLACK)
  })
  return c
}

function plate(p: Plate) {
  const [c, x] = canvas(1080, 232, '#fff')
  text(x, p.left, 48, 34, 30, GREY)
  text(x, p.right, 1032, 34, 30, GREY, 'right')
  text(x, p.title, 44, 150, 108, BLACK, 'left', -0.03)
  text(x, p.sub, 48, 210, 34, GREY)
  return c
}

function wav(b: AudioBuffer) {
  const ch = b.numberOfChannels
  const n = b.length
  const data = Array.from({ length: ch }, (_, i) => b.getChannelData(i))
  let peak = 1e-6
  for (const d of data) for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]!))
  // The palette is mixed for quiet UI clicks; bring it to -1 dBFS before quantizing.
  const gain = 0.89 / peak
  const dv = new DataView(new ArrayBuffer(44 + n * ch * 2))
  const str = (o: number, s: string) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  dv.setUint32(4, 36 + n * ch * 2, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  dv.setUint32(16, 16, true)
  dv.setUint16(20, 1, true)
  dv.setUint16(22, ch, true)
  dv.setUint32(24, b.sampleRate, true)
  dv.setUint32(28, b.sampleRate * ch * 2, true)
  dv.setUint16(32, ch * 2, true)
  dv.setUint16(34, 16, true)
  str(36, 'data')
  dv.setUint32(40, n * ch * 2, true)
  for (let i = 0; i < n; i++)
    for (let c = 0; c < ch; c++) dv.setInt16(44 + (i * ch + c) * 2, Math.max(-1, Math.min(1, data[c]![i]! * gain)) * 32767, true)
  return dv.buffer
}

async function score(job: Job) {
  const rate = 48000
  const ac = new OfflineAudioContext(2, Math.ceil(rate * job.duration), rate)
  const voice = palettes.find((p) => p.id === job.palette)!.build(ac)
  voice.out.connect(ac.destination)
  for (const n of job.notes) voice.play(n.name, { t: n.t + 0.005, pitch: n.pitch, volume: n.volume ?? 1, depth: n.depth ?? 0.4 })
  return wav(await ac.startRendering())
}

async function main() {
  const job: Job = await (await fetch('/job')).json()
  const font = new FontFace('SG', 'url(/font.woff2)')
  document.fonts.add(await font.load())
  await save('hud.png', hud())
  await save('strip.png', strip(job.months, job.cell))
  for (const p of job.plates) await save(`${p.name}.png`, plate(p))
  await post('/out/score.wav', await score(job))
}

main()
  .then(() => post('/done', ''))
  .catch((e) => post('/error', String(e?.stack ?? e)))
