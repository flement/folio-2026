// Ordered Bayer dithering for project medias: canvas shown by default, original on hover.
// Falls back to the CSS .media-dither effect when canvas pixels are unreadable (CORS).
const BAYER8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54,
  22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29,
  53, 21,
]
// Dither at ~2x display height (medias show at h-28) so the dot pitch reads 1:1 on screen.
const TARGET_H = 224
const VIDEO_FPS = 15

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function sizeFor(w: number, h: number): [number, number] {
  if (!w || !h) return [0, 0]
  const s = TARGET_H / h
  return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))]
}

function ditherFrame(src: CanvasImageSource, sw: number, sh: number, ctx: CanvasRenderingContext2D) {
  ctx.drawImage(src, 0, 0, sw, sh)
  const img = ctx.getImageData(0, 0, sw, sh)
  const d = img.data
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4
      const g = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8
      const t = ((BAYER8[((y & 7) << 3) | (x & 7)] + 0.5) / 64) * 255
      const v = g > t ? 255 : 0
      d[i] = d[i + 1] = d[i + 2] = v
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
}

export function ditherMedia(wrap: HTMLElement) {
  if (wrap.dataset.ditherInit) return
  wrap.dataset.ditherInit = '1'
  const media = wrap.querySelector('img, video')
  if (!(media instanceof HTMLImageElement || media instanceof HTMLVideoElement)) return

  let canvas: HTMLCanvasElement | null = null
  let ctx: CanvasRenderingContext2D | null = null
  let raf = 0
  let last = 0
  let hovering = false

  const stop = () => {
    cancelAnimationFrame(raf)
    raf = 0
  }

  const drawVideo = (t: number) => {
    raf = 0
    if (
      hovering ||
      !(media instanceof HTMLVideoElement) ||
      media.paused ||
      media.ended ||
      media.readyState < 2 ||
      !ctx ||
      !canvas
    )
      return
    if (t - last >= 1000 / VIDEO_FPS) {
      last = t
      try {
        ditherFrame(media, canvas.width, canvas.height, ctx)
      } catch {
        return
      }
    }
    raf = requestAnimationFrame(drawVideo)
  }

  const play = () => {
    if (!raf && media instanceof HTMLVideoElement && !reduceMotion()) raf = requestAnimationFrame(drawVideo)
  }

  // Returns true once the canvas has taken over (or was already active).
  const process = (): boolean => {
    if (canvas) return true
    const [sw, sh] =
      media instanceof HTMLVideoElement
        ? sizeFor(media.videoWidth, media.videoHeight)
        : sizeFor(media.naturalWidth, media.naturalHeight)
    if (!sw || !sh) return false
    if (media instanceof HTMLImageElement && (!media.complete || !media.naturalWidth)) return false
    if (media instanceof HTMLVideoElement && media.readyState < 2) return false
    const c = document.createElement('canvas')
    c.width = sw
    c.height = sh
    c.className = media.className
    c.setAttribute('aria-hidden', 'true')
    const cx = c.getContext('2d', { willReadFrequently: true })
    if (!cx) return false
    try {
      ditherFrame(media, sw, sh, cx)
    } catch {
      // Tainted canvas (CORS): keep the CSS fallback.
      io.disconnect()
      return false
    }
    media.before(c)
    media.hidden = true
    canvas = c
    ctx = cx
    wrap.dataset.dithered = 'canvas'
    return true
  }

  const reveal = (original: boolean) => {
    hovering = original
    if (original) stop()
    if (canvas) {
      canvas.hidden = original
      media.hidden = !original
      if (!original) play()
    }
  }

  wrap.addEventListener('mouseenter', () => reveal(true))
  wrap.addEventListener('mouseleave', () => reveal(false))
  wrap.addEventListener('focusin', () => reveal(true))
  wrap.addEventListener('focusout', () => reveal(false))

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        if (process()) play()
      } else stop()
    }
  })
  io.observe(wrap)

  if (media instanceof HTMLVideoElement) media.addEventListener('loadeddata', () => process() && play())
  else if (!media.complete) media.addEventListener('load', () => process())
  process()
}
