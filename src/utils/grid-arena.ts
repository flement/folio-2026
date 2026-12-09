import { play } from './sound.ts'
import { track } from './track.ts'
import { pageZoom } from './zoom.ts'

export interface ArenaPart {
  x: number
  y: number
  dx: number
  dy: number
  ox: number
  oy: number
  sp: number
  t0: number
}

export interface ArenaBoard {
  ctx: CanvasRenderingContext2D
  cell: number
  x0: number
  y0: number
  cols: number
  rows: number
  sub: number
}

export const DIRS8 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
]

const FONT: Record<string, string[]> = {
  S: ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
  N: ['X...X', 'XX..X', 'XX..X', 'X.X.X', 'X..XX', 'X..XX', 'X...X'],
  A: ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  K: ['X...X', 'X..X.', 'X.X..', 'XXX..', 'X.X..', 'X..X.', 'X...X'],
  E: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
  D: ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
  O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
  G: ['.XXXX', 'X....', 'X....', 'X.XXX', 'X...X', 'X...X', '.XXX.'],
  B: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
  C: ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
  F: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
  H: ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  I: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', 'XXXXX'],
  J: ['....X', '....X', '....X', '....X', '....X', 'X...X', '.XXX.'],
  L: ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
  M: ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
  P: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
  Q: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X.X.X', 'X..X.', '.XX.X'],
  R: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
  T: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
  U: ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
  V: ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '..X..'],
  W: ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
  X: ['X...X', 'X...X', '.X.X.', '..X..', '.X.X.', 'X...X', 'X...X'],
  Y: ['X...X', 'X...X', '.X.X.', '..X..', '..X..', '..X..', '..X..'],
  Z: ['XXXXX', '....X', '...X.', '..X..', '.X...', 'X....', 'XXXXX'],
}

interface ArenaOpts {
  word: string
  hintIdle: string
  hintDead: string
  reset: () => void
  cleanup?: () => void
  wrap?: () => void
  simulate: (now: number, dtMs: number) => void
  renderEntities: (b: ArenaBoard, now: number, revealU: number, hideU: number) => void
  onKey?: (k: string) => boolean
}

const arenas: Arena[] = []
export const gameWords = () => arenas.map((a) => a.word)
export const anyGameActive = () => arenas.some((a) => a.active)

export interface Arena {
  word: string
  cols: number
  rows: number
  dpr: number
  score: number
  dead: boolean
  active: boolean
  ui: { card: HTMLDivElement; title: HTMLElement; sub: HTMLElement }
  board: () => ArenaBoard
  toSub: (px: number, py: number) => { sx: number; sy: number; cell: number; x0: number; y0: number }
  setScore: (n: number) => void
  gameOver: (now: number) => void
  skipIntro: () => void
  restart: () => void
  spawn: (x: number, y: number, dx: number, dy: number, ox: number, oy: number, now: number) => void
}

export function createArena(opts: ArenaOpts): Arena | null {
  // The keydown buffer, the title layout and GridEcho's levels all assume exactly 5 letters.
  if (!/^[a-z]{5}$/.test(opts.word)) throw new Error(`grid-arena: word must be 5 letters a-z, got "${opts.word}"`)
  if (arenas.some((a) => a.word === opts.word)) throw new Error(`grid-arena: word "${opts.word}" is already taken`)
  const canvas = document.getElementById(`${opts.word}-canvas`) as HTMLCanvasElement | null
  const overlay = document.getElementById(`${opts.word}-overlay`)
  const card = document.getElementById(`${opts.word}-card`) as HTMLDivElement | null
  const titleEl = document.getElementById(`${opts.word}-title`)
  const subEl = document.getElementById(`${opts.word}-sub`)
  if (!canvas || !overlay || !card || !titleEl || !subEl) return null
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Half a grid cell, so the board lines land on the page grid.
  const CSS = 70
  const OUTRO_MS = 600
  const COIN_END = OUTRO_MS
  const TITLE_END = COIN_END + 600
  const INTRO_MS = TITLE_END + OUTRO_MS
  const BLINK_MS = 300

  let active = false
  let dead = false
  let deathAt = 0
  let score = 0
  let lastT = 0
  let introAt = 0
  let exiting = false
  let exitAt = 0
  let raf = 0
  let timers: number[] = []
  let dpr = 1
  let zoom = 1
  let cols = 0
  let rows = 0
  let originX = 0
  let originY = 0
  let anchorL = 0
  let anchorT = 0
  let parts: ArenaPart[] = []
  let lastBlink: boolean | null = null
  let lastMX = -1
  let lastMY = -1

  const mod = (n: number, m: number) => ((n % m) + m) % m

  function updateAnchors() {
    const el = document.querySelector('[data-board-origin]')
    if (!el) {
      anchorL = 0
      anchorT = 0
      return
    }
    const r = el.getBoundingClientRect()
    anchorL = Math.max(0, r.right)
    anchorT = Math.max(0, r.bottom)
  }

  function metrics() {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    zoom = pageZoom()
    canvas.width = Math.ceil(innerWidth * dpr)
    canvas.height = Math.ceil(innerHeight * dpr)
    canvas.style.width = innerWidth + 'px'
    canvas.style.height = innerHeight + 'px'
    const rect = document.querySelector('[data-months-grid]')?.getBoundingClientRect()
    originX = (rect?.left ?? 0) + scrollX
    originY = (rect?.top ?? 0) + scrollY
    updateAnchors()
  }

  function board(): ArenaBoard {
    const cell = CSS * zoom * dpr
    const offX = mod((originX - scrollX) * dpr, cell)
    const offY = mod((originY - scrollY) * dpr, cell)
    const x0 = offX + Math.ceil((anchorL * dpr - offX) / cell) * cell
    const y0 = offY + Math.ceil((anchorT * dpr - offY) / cell) * cell
    cols = Math.max(4, Math.floor((canvas.width - x0) / cell))
    rows = Math.max(4, Math.floor((canvas.height - y0) / cell))
    if (active) opts.wrap?.()
    return { ctx, cell, x0, y0, cols, rows, sub: cell / 5 }
  }

  function toSub(px: number, py: number) {
    const b = board()
    return { sx: (px * dpr - b.x0) / b.sub, sy: (py * dpr - b.y0) / b.sub, cell: b.cell, x0: b.x0, y0: b.y0 }
  }

  function setScore(n: number) {
    score = n
    titleEl.textContent = `score · ${n}`
  }

  function gameOver(now: number) {
    dead = true
    deathAt = now
    titleEl.textContent = `game over · ${score}`
    subEl.textContent = opts.hintDead
    track('game-over', { game: opts.word, score })
    play('close')
  }

  function drawTitle(word: string, revealU: number, cell: number, x0: number, y0: number, hideU = -Infinity) {
    const sub = cell / 5
    const scale = Math.max(1, Math.floor(Math.min((cols * 5 * 0.85) / 29, (rows * 5 * 0.5) / 9)))
    const tx0 = Math.round((cols * 5 - 29 * scale) / 2)
    const ty0 = Math.round((rows * 5 - 7 * scale) / 2)
    for (let gi = 0; gi < word.length; gi++) {
      const g = FONT[word[gi]]
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if (g[r][c] !== 'X') continue
          for (let py = 0; py < scale; py++) {
            for (let px = 0; px < scale; px++) {
              const sx = tx0 + (gi * 6 + c) * scale + px
              const sy = ty0 + r * scale + py
              if (sx + sy > revealU || sx + sy <= hideU) continue
              ctx.fillRect(x0 + sx * sub, y0 + sy * sub, sub + 1, sub + 1)
            }
          }
        }
      }
    }
  }

  function band(f: number, cols5: number, rows5: number, x0: number, y0: number, sub: number) {
    for (let gy = 0; gy < rows5; gy++) {
      const lo = Math.max(0, Math.floor(f - gy - 12) + 1)
      const hi = Math.min(cols5 - 1, Math.floor(f - gy))
      for (let gx = lo; gx <= hi; gx++) ctx.fillRect(x0 + gx * sub, y0 + gy * sub, sub + 1, sub + 1)
    }
  }

  function spanF(el: number, dur: number) {
    const span = cols * 5 + rows * 5 + 12
    const jumps = 14
    return ((Math.floor(el / (dur / jumps)) + 1) / (jumps + 1)) * span
  }

  function drawParts(now: number, x0: number, y0: number, sub: number) {
    parts = parts.filter((p) => now - p.t0 < 240)
    for (const p of parts) {
      const stepI = Math.floor((now - p.t0) / 40)
      const sx = p.x * 5 + p.ox + p.dx * stepI * p.sp
      const sy = p.y * 5 + p.oy + p.dy * stepI * p.sp
      ctx.fillRect(x0 + sx * sub, y0 + sy * sub, sub + 1, sub + 1)
    }
  }

  function drawIntro(now: number, el: number, b: ArenaBoard) {
    const word = opts.word.toUpperCase()
    ctx.fillStyle = '#000'
    ctx.strokeStyle = '#000'
    ctx.lineWidth = Math.max(1, Math.round(dpr))
    ctx.strokeRect(b.x0, b.y0, cols * b.cell, rows * b.cell)
    if (el < COIN_END) {
      const f = spanF(el, COIN_END)
      band(f, cols * 5, rows * 5, b.x0, b.y0, b.sub)
      const onSweep = Math.floor(el / BLINK_MS) % 2 === 0
      if (onSweep && lastBlink !== true) play('click', 1.4)
      lastBlink = onSweep
      if (onSweep) drawTitle(word, f - 12, b.cell, b.x0, b.y0)
    } else if (el < TITLE_END) {
      const on = Math.floor(el / BLINK_MS) % 2 === 0
      if (on && lastBlink !== true) play('click', 1.4)
      lastBlink = on
      if (on) drawTitle(word, Infinity, b.cell, b.x0, b.y0)
    } else {
      const f = spanF(el - TITLE_END, INTRO_MS - TITLE_END)
      opts.renderEntities(b, now, f - 12, -Infinity)
      drawParts(now, b.x0, b.y0, b.sub)
      band(f, cols * 5, rows * 5, b.x0, b.y0, b.sub)
      if (Math.floor(el / BLINK_MS) % 2 === 0) drawTitle(word, Infinity, b.cell, b.x0, b.y0, f - 12)
    }
  }

  function drawOutro(now: number, b: ArenaBoard) {
    const f = spanF(now - exitAt, OUTRO_MS)
    opts.renderEntities(b, now, Infinity, f - 12)
    drawParts(now, b.x0, b.y0, b.sub)
    ctx.fillStyle = '#000'
    band(f, cols * 5, rows * 5, b.x0, b.y0, b.sub)
  }

  function draw(now: number) {
    const b = board()
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.save()
    if (dead && now - deathAt < 500) {
      const age = now - deathAt
      const amp = age < 125 ? 3 : age < 250 ? 2 : age < 375 ? 1 : 0
      const jx = [0, 2, -2, 1, -1, 0][Math.floor(age / 80) % 6] ?? 0
      const jy = [0, -1, 2, -2, 1, 0][Math.floor(age / 80) % 6] ?? 0
      ctx.translate(jx * amp * b.sub * 0.5, jy * amp * b.sub * 0.5)
    }
    ctx.strokeStyle = '#000'
    ctx.lineWidth = Math.max(1, Math.round(dpr))
    const el = now - introAt
    ctx.strokeRect(b.x0, b.y0, cols * b.cell, rows * b.cell)
    if (exiting) {
      drawOutro(now, b)
      ctx.restore()
      return
    }
    if (el < INTRO_MS) {
      drawIntro(now, el, b)
      ctx.restore()
      return
    }
    card.style.opacity = '1'
    const flashing = dead && now - deathAt < 1200 && Math.floor((now - deathAt) / 200) % 2 === 0
    if (!flashing) {
      ctx.fillStyle = '#000'
      ctx.strokeStyle = '#000'
      opts.renderEntities(b, now, Infinity, -Infinity)
      drawParts(now, b.x0, b.y0, b.sub)
    }
    const mx = b.x0 + (cols * b.cell) / 2
    const my = b.y0 + (rows * b.cell) / 2
    if (Math.abs(mx - lastMX) > 1 || Math.abs(my - lastMY) > 1) {
      lastMX = mx
      lastMY = my
      card.style.left = `${mx / dpr / zoom}px`
      card.style.top = `${my / dpr / zoom}px`
    }
    ctx.restore()
  }

  function ensureLoop() {
    if (!raf) raf = requestAnimationFrame(loop)
  }

  function loop(now: number) {
    raf = 0
    if (!active) return
    if (exiting && now - exitAt > OUTRO_MS) {
      finishStop()
      return
    }
    if (lastT <= 0) lastT = now
    let dt = (now - lastT) / 1000
    lastT = now
    if (!(dt > 0)) dt = 0
    if (dt > 0.1) dt = 0.1
    if (!dead && !exiting && now - introAt > TITLE_END) opts.simulate(now, dt * 1000)
    draw(now)
    ensureLoop()
  }

  function start() {
    if (arenas.some((a) => a !== api && a.active)) return
    metrics()
    board()
    score = 0
    opts.reset()
    dead = false
    exiting = false
    parts = []
    lastT = 0
    active = true
    timers.forEach(clearTimeout)
    timers = []
    const jingle = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms))
    introAt = performance.now()
    lastBlink = null
    canvas.classList.remove('hidden')
    overlay.classList.remove('hidden')
    lastMX = -1
    lastMY = -1
    card.style.opacity = '0'
    titleEl.textContent = 'score · 0'
    subEl.textContent = opts.hintIdle
    track('game-start', { game: opts.word })
    play('ripple', 0.9)
    jingle(TITLE_END, () => play('click', 1.8))
    jingle(TITLE_END, () => play('ripple', 1.2))
    jingle(INTRO_MS, () => play('nav'))
    ensureLoop()
  }

  function skipIntro() {
    if (active && performance.now() - introAt < INTRO_MS) {
      timers.forEach(clearTimeout)
      timers = []
      introAt = performance.now() - INTRO_MS
      play('nav')
    }
  }

  function stop() {
    if (exiting) return
    exiting = true
    exitAt = performance.now()
    card.style.opacity = '0'
    timers.forEach(clearTimeout)
    timers = []
    parts = []
    play('close')
    play('click', 1.4)
  }

  function finishStop() {
    active = false
    exiting = false
    timers.forEach(clearTimeout)
    timers = []
    opts.cleanup?.()
    card.style.opacity = '1'
    document.querySelectorAll('[data-card]').forEach((el) => el.classList.remove('invisible'))
    canvas.classList.add('hidden')
    overlay.classList.add('hidden')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  function toggleProjects() {
    document.querySelectorAll('[data-card]').forEach((el) => el.classList.toggle('invisible'))
  }

  const api: Arena = {
    word: opts.word,
    get cols() {
      return cols
    },
    get rows() {
      return rows
    },
    get dpr() {
      return dpr
    },
    get score() {
      return score
    },
    get dead() {
      return dead
    },
    get active() {
      return active
    },
    ui: { card, title: titleEl as HTMLElement, sub: subEl as HTMLElement },
    board,
    toSub,
    setScore,
    gameOver,
    skipIntro,
    restart: start,
    spawn: (x, y, dx, dy, ox, oy, now) => parts.push({ x, y, dx, dy, ox, oy, sp: 1, t0: now }),
  }

  let buf = ''
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      buf = ''
      if (active) stop()
      return
    }
    const t = e.target as HTMLElement | null
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable))
      return
    if (!active) {
      const k = e.key.toLowerCase()
      if (/^[a-z]$/.test(k)) {
        buf = (buf + k).slice(-5)
        if (buf === opts.word) {
          buf = ''
          start()
        }
      }
      return
    }
    const k = e.key.toLowerCase()
    if (k === 'h') toggleProjects()
    else if (k === ' ') {
      skipIntro()
      if (dead) start()
    } else if (opts.onKey && opts.onKey(k)) {
    } else return
    e.preventDefault()
  })

  addEventListener('resize', () => {
    if (active) metrics()
  })
  addEventListener('scroll', () => updateAnchors(), { passive: true })

  arenas.push(api)
  console.log(`%c▪▫ whisper "${opts.word}" ▪▫`, 'font-weight:bold')
  return api
}
