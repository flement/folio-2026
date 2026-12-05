// Renders showreel/showreel.mp4 (1080x1920, 30 fps, cut on a 120 bpm grid) from the project media.
// Run with `bun showreel/build.ts`. Needs ffmpeg, Google Chrome (or $CHROME), and the Space
// Grotesk cache in .astro/fonts, which `bun run dev` or `bun run build` creates.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BAYER8 } from '../src/utils/dither.ts'

const ROOT = join(import.meta.dir, '..')
const TMP = join(tmpdir(), 'folio-showreel')
const OUT = join(import.meta.dir, 'showreel.mp4')
const COVER = join(import.meta.dir, 'showreel-cover.jpg')
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const FPS = 30
const BAR = 60 // one 4-beat bar at 120 bpm
const W = 1080
const H = 1920
const ZONE = { y: 568, w: 1080, h: 1224 }
const TITLE = { y: 312, h: 232 }
const STRIP = { x: 40, y: 212, h: 72, cell: 200, months: 60 }
// Masks and dither run at a quarter of the frame resolution, so every rect is a multiple of 4.
const Q = 4
const RECTS = {
  top: [0, 0, 1080, 608],
  bottom: [0, 616, 1080, 608],
  left: [0, 0, 536, 1224],
  right: [544, 0, 536, 1224],
} as const

type Rect = keyof typeof RECTS | readonly [number, number, number, number]
type Clip = { src: string; t: number; rect: Rect; at: number }
type Seg = {
  title: string
  sub: string
  left: string
  right: string
  month: [from: number, to: number]
  frames: number
  fast?: boolean
  clips: Clip[]
}

const clip = (src: string, t: number, rect: Rect, at = 0): Clip => ({ src: `${src}.mp4`, t, rect, at })

// Newest first, like the site timeline. In-points picked from contact sheets of every clip.
const PROJECTS: { slug: string; title?: string; sub: string; clips: Clip[] }[] = [
  { slug: 'carbonadi', sub: 'a scroll-driven landing for an italian vodka', clips: [clip('carbonadi/medias/4', 2, 'top'), clip('carbonadi/medias/6', 6.5, 'bottom')] },
  { slug: 'everest', sub: 'a portfolio for a paris post-production studio', clips: [clip('everest/medias/6', 2.5, 'top'), clip('everest/medias/8', 1.6, 'bottom')] },
  { slug: 'flowmap-painter', sub: 'painting flow maps in the browser', clips: [clip('flowmap-painter/medias/1', 1, 'top'), clip('flowmap-painter/medias/2', 17, 'bottom')] },
  { slug: 'accent', sub: 'e-commerce for a french sparkling drinks brand', clips: [clip('accent/medias/3', 4.6, 'top'), clip('accent/medias/4', 1, 'bottom')] },
  { slug: 'yame-molazone', sub: "a ride through yamê's album world", clips: [clip('yame-molazone/medias/3', 5.5, 'top'), clip('yame-molazone/medias/2', 7, 'bottom')] },
  { slug: 'periode-deces', sub: 'an arcade parody of startup life', clips: [clip('periode-deces/medias/5', 4.3, 'top'), clip('periode-deces/medias/2', 6.5, 'bottom')] },
  { slug: 'kapout', sub: 'a two-player installation in unreal engine 5', clips: [clip('kapout/medias/4', 5, 'top'), clip('kapout/medias/5', 8, 'bottom')] },
  { slug: 'evaneos-winter-24', title: 'evaneos', sub: 'an illustrated archipelago to escape winter', clips: [clip('evaneos-winter-24/medias/3', 1.6, 'top'), clip('evaneos-winter-24/medias/1', 0.3, 'bottom')] },
  { slug: 'pixel-sorting', sub: 'pixels sorted by light, through a mask', clips: [clip('pixel-sorting/medias/2', 7, 'top'), clip('pixel-sorting/medias/3', 15, 'bottom')] },
  { slug: 'cosmo-av', sub: 'a portfolio for a monumental projection studio', clips: [clip('cosmo-av/medias/3', 0, 'top'), clip('cosmo-av/medias/2', 0.3, 'bottom')] },
  { slug: 'stolen-smile', sub: 'the theft of the mona lisa, told in scroll', clips: [clip('stolen-smile/medias/5', 2.2, 'top'), clip('stolen-smile/medias/5', 15.5, 'bottom')] },
  { slug: 'dior-xmas', title: 'dior', sub: 'the atelier of dreams, a 3d christmas world', clips: [clip('dior-xmas/medias/3', 0.8, 'top'), clip('dior-xmas/medias/3', 8.2, 'bottom')] },
  { slug: 'boug-world', sub: 'a play installation for kids at grand palais', clips: [clip('boug-world/medias/3', 11, 'top'), clip('boug-world/medias/3', 19.5, 'bottom')] },
  { slug: 'louis-vuitton-kusama', title: 'louis vuitton x kusama', sub: 'a web experience for the collaboration', clips: [clip('louis-vuitton-kusama/medias/3', 9.5, 'top'), clip('louis-vuitton-kusama/medias/4', 6.5, 'bottom')] },
  { slug: 'nympheas', sub: "a webgl walk into monet's water lilies", clips: [clip('nympheas/medias/4', 4.5, 'top'), clip('nympheas/medias/4', 11, 'bottom')] },
  { slug: 'a-journey-to-the-unknown', sub: 'ai storytelling with many endings', clips: [clip('a-journey-to-the-unknown/medias/2', 4, 'top'), clip('a-journey-to-the-unknown/medias/3', 4.2, 'bottom')] },
  { slug: 'kurt', sub: "a child's walk through the bordeaux museum", clips: [clip('kurt/medias/10', 0.5, 'left'), clip('kurt/medias/12', 1, 'right')] },
  { slug: 'grants-hellday', sub: 'a pixel-art tower defense', clips: [clip('grants-hellday/medias/4', 0.3, 'left'), clip('grants-hellday/medias/4', 6, 'right')] },
]

// Opening montage: a new shot every half beat, alternating bands.
const HOOK = [
  clip('kapout/medias/3', 5, 'top', 0),
  clip('nympheas/medias/4', 12.5, 'bottom', 0),
  clip('yame-molazone/medias/3', 11, 'top', 8),
  clip('evaneos-winter-24/medias/3', 4.6, 'bottom', 15),
  clip('accent/medias/5', 0.5, 'top', 23),
  clip('louis-vuitton-kusama/medias/3', 2, 'bottom', 30),
  clip('a-journey-to-the-unknown/medias/2', 0.8, 'top', 38),
  clip('dior-xmas/medias/3', 10.5, 'bottom', 45),
]

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const NEWEST = 2026 * 12 + 11 // strip cell 0 is dec 2026, cell 59 is jan 2022
const monthLabel = (i: number) => `${MONTHS[(NEWEST - i) % 12]} ${Math.floor((NEWEST - i) / 12)}`

function segments(): Seg[] {
  const n = PROJECTS.length
  const pad = (i: number) => String(i).padStart(2, '0')
  const segs: Seg[] = [
    {
      title: 'showreel 2022-2026',
      sub: 'french creative developer / web, installations & games',
      left: '00',
      right: `${n} projects`,
      month: [STRIP.months - 1, 0],
      frames: BAR,
      fast: true,
      clips: HOOK,
    },
  ]
  let prev = 0
  PROJECTS.forEach((p, i) => {
    const y = Bun.YAML.parse(readFileSync(join(ROOT, 'src/content/projects', `${p.slug}.yaml`), 'utf8')) as Record<string, string>
    const d = new Date(String(y.startDate))
    const month = NEWEST - (d.getUTCFullYear() * 12 + d.getUTCMonth())
    segs.push({
      title: p.title ?? y.title!,
      sub: p.sub,
      left: `${pad(i + 1)}/${pad(n)}`,
      right: `${y.enterprise} · ${y.type ?? 'web'}`.toLowerCase(),
      month: [prev, month],
      frames: BAR,
      clips: p.clips,
    })
    prev = month
  })
  segs.push({
    title: 'flement',
    sub: 'instagram @renou.clement',
    left: 'creative developer',
    right: 'behance · linkedin / clement-renou',
    month: [prev, 0],
    frames: BAR * 2,
    // Closing index: every project at once.
    clips: PROJECTS.map((p, i) => ({ ...p.clips[0]!, t: p.clips[0]!.t + 1, rect: [(i % 3) * 364, Math.floor(i / 3) * 204, 352, 196] as const })),
  })
  return segs
}

// A kalimba-like arpeggio (i-VI-III-VII in A minor) played by the site's "signal" palette,
// one chord per segment, with an accent on every cut.
function notes(segs: Seg[]) {
  const CHORDS = [
    [220, 261.63, 329.63, 440],
    [174.61, 220, 261.63, 349.23],
    [196, 261.63, 329.63, 392],
    [196, 246.94, 293.66, 392],
  ]
  const ARP = [0, 1, 2, 3, 1, 2, 3, 2]
  const out: { t: number; name: string; pitch: number; volume?: number }[] = []
  const starts = segs.map((_, i) => segs.slice(0, i).reduce((a, s) => a + s.frames, 0) / FPS)
  const end = starts.at(-1)!
  // splash pitch is relative to 480 Hz, open to 820 Hz, hover to 2000 Hz (signal.ts).
  for (let s = 0; s * 0.25 < end + 2; s++) {
    const t = s * 0.25
    const chord = CHORDS[Math.floor(t / 2) % 4]!
    out.push({ t, name: 'splash', pitch: chord[ARP[s % 8]!]! / 480, volume: s % 2 ? 0.65 : 0.9 })
    if (s % 4 === 0) out.push({ t, name: 'splash', pitch: chord[0]! / 2 / 480 })
  }
  starts.slice(1, -1).forEach((t, i) => out.push({ t, name: 'open', pitch: (CHORDS[(i + 1) % 4]![3]! * 2) / 820 }))
  HOOK.forEach((c, i) => out.push({ t: c.at / FPS, name: 'hover', pitch: 1 + i * 0.06 }))
  for (const f of [440, 523.25, 659.25]) out.push({ t: end + 2, name: 'open', pitch: f / 820 })
  out.push({ t: end + 2, name: 'splash', pitch: 110 / 480 })
  return out
}

function pgm(path: string, w: number, h: number, px: Uint8Array) {
  writeFileSync(path, Buffer.concat([Buffer.from(`P5\n${w} ${h}\n255\n`), px]))
}

const bayer = (x: number, y: number) => (BAYER8[((y & 7) << 3) | (x & 7)]! + 0.5) / 64

// Reveal masks over the whole frame: a top-down wipe with an ordered-dither edge.
// d_* lets the 1-bit layer in, c_* follows `lag` frames later with the colour layer,
// t_* wipes the title left to right so old and new text never read as one word.
function masks(name: string, frames: number, lag: number) {
  const w = W / Q
  const h = H / Q
  const dir = join(TMP, `mask-${name}`)
  mkdirSync(dir, { recursive: true })
  const down = new Float32Array(w * h)
  const across = new Float32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      down[y * w + x] = 0.55 * bayer(x, y) + 0.45 * (y / (h - 1))
      across[y * w + x] = 0.12 * bayer(x, y) + 0.88 * (x / (w - 1))
    }
  const frame = (v: Float32Array, p: number) => Uint8Array.from(v, (x) => (x < p ? 255 : 0))
  for (let f = 0; f < frames + lag; f++) {
    const id = String(f).padStart(3, '0')
    pgm(join(dir, `d_${id}.pgm`), w, h, frame(down, (f + 1) / frames))
    pgm(join(dir, `c_${id}.pgm`), w, h, frame(down, (f + 1 - lag) / frames))
    pgm(join(dir, `t_${id}.pgm`), w, h, frame(across, (f + 1) / frames))
  }
}

function bayerTile() {
  const w = W / Q
  const h = H / Q
  const px = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y * w + x] = Math.round(bayer(x, y) * 255)
  pgm(join(TMP, 'bayer.pgm'), w, h, px)
}

async function chrome(job: unknown) {
  const fonts = join(ROOT, '.astro/fonts')
  const font = readdirSync(fonts).find((f) => f.startsWith('font-space-grotesk-400-normal-latin-'))
  if (!font) throw new Error('Space Grotesk not cached in .astro/fonts: run `bun run dev` once')
  const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'page.ts')], target: 'browser' })
  if (!built.success) throw new AggregateError(built.logs, 'page.ts failed to bundle')
  const js = await built.outputs[0]!.text()

  let finish!: (err?: Error) => void
  const finished = new Promise<void>((ok, ko) => (finish = (err) => (err ? ko(err) : ok())))
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const path = new URL(req.url).pathname
      if (path === '/') return new Response('<script type="module" src="/page.js"></script>', { headers: { 'content-type': 'text/html' } })
      if (path === '/page.js') return new Response(js, { headers: { 'content-type': 'text/javascript' } })
      if (path === '/font.woff2') return new Response(Bun.file(join(fonts, font)))
      if (path === '/job') return Response.json(job)
      if (path.startsWith('/out/')) await Bun.write(join(TMP, path.slice(5)), await req.arrayBuffer())
      if (path === '/done') finish()
      if (path === '/error') finish(new Error(await req.text()))
      return new Response('ok')
    },
  })
  const proc = Bun.spawn([CHROME, '--headless=new', '--no-first-run', '--disable-gpu', `--user-data-dir=${join(TMP, 'chrome')}`, server.url.href], { stdout: 'ignore', stderr: 'ignore' })
  const timeout = setTimeout(() => finish(new Error('Chrome did not finish within 120 s')), 120_000)
  try {
    await finished
  } finally {
    clearTimeout(timeout)
    proc.kill()
    server.stop(true)
  }
}

function ff(args: (string | number)[]) {
  const r = Bun.spawnSync(['ffmpeg', '-hide_banner', '-v', 'error', '-y', ...args.map(String)])
  if (r.exitCode !== 0) throw new Error(`ffmpeg failed:\n${r.stderr.toString()}`)
}

// Borders baked into the captures (found with ffmpeg cropdetect). The dior demo
// deployment prints raw i18n keys along the bottom edge, cropped out here.
const BORDERS: Record<string, string> = {
  'dior-xmas/medias/3.mp4': 'crop=iw:ih*0.85:0:0,',
  'kapout/medias/3.mp4': 'crop=iw:ih-36,',
  'kapout/medias/4.mp4': 'crop=iw:ih-36,',
  'kapout/medias/5.mp4': 'crop=iw:ih-36,',
  'carbonadi/medias/4.mp4': 'crop=iw-16:ih-16,',
}

const OUT_ARGS = ['-r', FPS, '-c:v', 'libx264', '-preset', 'medium', '-crf', 16, '-pix_fmt', 'yuv420p', '-g', FPS]

// Strip offset: ease from one month to the next; long jumps (hook, end) ease in and out.
function stripX([from, to]: [number, number]) {
  const long = Math.abs(to - from) > 12
  const d = long ? 1.6 : 0.5
  const ease = long ? 'if(lt(ld(0),0.5),4*pow(ld(0),3),1-pow(2-2*ld(0),3)/2)' : '1-pow(2,-10*ld(0))'
  return `st(0,min(t/${d},1));${STRIP.x}-(${from}+(${to - from})*${ease})*${STRIP.cell}`
}

// One segment is rendered over a still of the previous one, so every change dissolves
// through the Bayer pattern instead of cutting to white.
function render(seg: Seg, i: number, base: string | null, out: string) {
  const args: (string | number)[] = []
  let n = 0
  const input = (...a: (string | number)[]) => (args.push(...a), n++)
  const still = (path: string) => input('-loop', 1, '-framerate', FPS, '-i', path)
  const bg = base ? still(base) : input('-f', 'lavfi', '-i', `color=white:s=${W}x${H}:r=${FPS}`)
  const strip = still(join(TMP, 'strip.png'))
  const hud = still(join(TMP, 'hud.png'))
  const title = still(join(TMP, `title-${i}.png`))
  const tile = still(join(TMP, 'bayer.pgm'))
  const set = join(TMP, seg.fast ? 'mask-fast' : 'mask-soft')
  const md = input('-framerate', FPS, '-i', join(set, 'd_%03d.pgm'))
  const mc = input('-framerate', FPS, '-i', join(set, 'c_%03d.pgm'))
  const mt = input('-framerate', FPS, '-i', join(set, 't_%03d.pgm'))
  const vids = seg.clips.map((c) => input('-ss', c.t, '-i', join(ROOT, 'src/assets', c.src)))

  const L = seg.clips.length
  const labels = (p: string, k: number) => Array.from({ length: k }, (_, j) => `[${p}${j}]`).join('')
  const g: string[] = [
    `[${md}:v]format=gray,tpad=stop=-1:stop_mode=clone,split=${L + 1}${labels('md', L + 1)}`,
    `[${tile}:v]format=gray,split=${L}${labels('by', L)}`,
    `[${bg}:v]format=rgb24,drawbox=x=0:y=${STRIP.y}:w=${W}:h=${STRIP.h}:color=white:t=fill[b0]`,
    `[b0][${strip}:v]overlay=x='${stripX(seg.month)}':y=${STRIP.y}:eval=frame:format=rgb[b1]`,
    `color=white:s=${ZONE.w}x${ZONE.h}:r=${FPS}[white]`,
    `[md${L}]crop=${ZONE.w / Q}:${ZONE.h / Q}:0:${ZONE.y / Q},scale=${ZONE.w}:${ZONE.h}:flags=neighbor[mz]`,
    `[white][mz]alphamerge[wz]`,
    `[b1][wz]overlay=0:${ZONE.y}:format=rgb[z]`,
  ]
  g.push(`[${mc}:v]format=gray,tpad=stop=-1:stop_mode=clone,split=${L}${labels('mc', L)}`)
  let cur = 'z'
  seg.clips.forEach((c, k) => {
    const [x, y, w, h] = typeof c.rect === 'string' ? RECTS[c.rect] : c.rect
    const mask = (src: string) =>
      `[${src}]crop=${w / Q}:${h / Q}:${x / Q}:${(ZONE.y + y) / Q},tpad=start=${c.at}:start_mode=add:color=black,scale=${w}:${h}:flags=neighbor`
    const fit = `${BORDERS[c.src] ?? ''}fps=${FPS},scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},setsar=1,format=rgb24,tpad=start=${c.at}:start_mode=clone:stop=-1:stop_mode=clone`
    g.push(
      `[${vids[k]}:v]${fit},split[c${k}][g${k}]`,
      `[g${k}]scale=${w / Q}:${h / Q}:flags=area,format=gray[gs${k}]`,
      `[by${k}]crop=${w / Q}:${h / Q}:0:0[bt${k}]`,
      `[gs${k}][bt${k}]blend=all_expr='if(gt(A,B),255,0)':shortest=1,scale=${w}:${h}:flags=neighbor,format=rgb24[d${k}]`,
      `${mask(`md${k}`)}[mD${k}]`,
      `[d${k}][mD${k}]alphamerge[da${k}]`,
      `[${cur}][da${k}]overlay=${x}:${ZONE.y + y}:format=rgb[o${k}]`,
      `${mask(`mc${k}`)}[mC${k}]`,
      `[c${k}][mC${k}]alphamerge[ca${k}]`,
      `[o${k}][ca${k}]overlay=${x}:${ZONE.y + y}:format=rgb[p${k}]`,
    )
    cur = `p${k}`
  })
  g.push(
    `[${mt}:v]format=gray,tpad=stop=-1:stop_mode=clone,crop=${W / Q}:${TITLE.h / Q}:0:${TITLE.y / Q},scale=${W}:${TITLE.h}:flags=neighbor[mt]`,
    `[${title}:v]format=rgb24[tp]`,
    `[tp][mt]alphamerge[ta]`,
    `[${cur}][ta]overlay=0:${TITLE.y}:format=rgb[t]`,
    `[t][${hud}:v]overlay=0:0:format=rgb,format=yuv420p[out]`,
  )
  ff([...args, '-filter_complex', g.join(';'), '-map', '[out]', '-frames:v', seg.frames, ...OUT_ARGS, out])
}

async function main() {
  rmSync(TMP, { recursive: true, force: true })
  mkdirSync(TMP, { recursive: true })
  const segs = segments()
  const frames = segs.reduce((a, s) => a + s.frames, 0)

  bayerTile()
  masks('soft', 8, 3)
  masks('fast', 1, 2)
  console.log('plates and score…')
  await chrome({
    plates: segs.map((s, i) => ({ name: `title-${i}`, title: s.title, sub: s.sub, left: s.left, right: s.right })),
    months: Array.from({ length: STRIP.months }, (_, i) => monthLabel(i)),
    cell: STRIP.cell,
    notes: notes(segs),
    duration: frames / FPS + 1,
    palette: 'signal',
  })

  const parts: string[] = []
  let base: string | null = null
  for (const [i, seg] of segs.entries()) {
    console.log(`segment ${i + 1}/${segs.length}: ${seg.title}`)
    const part = join(TMP, `seg-${String(i).padStart(2, '0')}.mp4`)
    render(seg, i, base, part)
    base = join(TMP, `last-${i}.png`)
    ff(['-sseof', -0.2, '-i', part, '-update', 1, base])
    parts.push(`file '${part}'`)
  }
  writeFileSync(join(TMP, 'parts.txt'), parts.join('\n'))
  ff([
    '-f', 'concat', '-safe', 0, '-i', join(TMP, 'parts.txt'),
    '-i', join(TMP, 'score.wav'),
    '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
    '-af', 'loudnorm=I=-14:TP=-1:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', 48000,
    '-t', frames / FPS, '-movflags', '+faststart', OUT,
  ])
  ff(['-ss', 1.9, '-i', OUT, '-frames:v', 1, '-q:v', 2, COVER])
  console.log(`${OUT} (${(frames / FPS).toFixed(1)} s)`)
}

await main()
