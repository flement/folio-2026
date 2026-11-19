// Small DSP helpers shared by the palettes. Everything takes an explicit start
// time so the same code runs on a live AudioContext and inside an
// OfflineAudioContext.

export const rand = (a: number, b: number) => a + Math.random() * (b - a)

const FLOOR = 0.0001

/** Percussive envelope: linear attack, exponential decay. */
export function perc(param: AudioParam, t: number, peak: number, attack: number, decay: number) {
  const a = Math.max(0.0005, attack)
  param.setValueAtTime(FLOOR, t)
  param.linearRampToValueAtTime(Math.max(FLOOR, peak), t + a)
  param.exponentialRampToValueAtTime(FLOOR, t + a + Math.max(0.005, decay))
}

/** Swell envelope: slow attack, exponential release (pads, air, bowls). */
export function swell(param: AudioParam, t: number, peak: number, attack: number, hold: number, release: number) {
  const a = Math.max(0.001, attack)
  param.setValueAtTime(FLOOR, t)
  param.linearRampToValueAtTime(Math.max(FLOOR, peak), t + a)
  param.setValueAtTime(Math.max(FLOOR, peak), t + a + Math.max(0, hold))
  param.exponentialRampToValueAtTime(FLOOR, t + a + hold + Math.max(0.01, release))
}

/** Downward exponential glide over `dur`. */
export function glide(param: AudioParam, t: number, from: number, to: number, dur: number) {
  param.setValueAtTime(Math.max(1, from), t)
  param.exponentialRampToValueAtTime(Math.max(1, to), t + Math.max(0.005, dur))
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>()

/** One second of white noise, reused for every burst of a context. */
export function noise(c: BaseAudioContext) {
  let buf = noiseCache.get(c)
  if (!buf) {
    buf = c.createBuffer(1, Math.ceil(c.sampleRate), c.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    noiseCache.set(c, buf)
  }
  return buf
}

/** Short filtered noise burst, used as an excitation / transient. */
export function burst(
  c: BaseAudioContext,
  dest: AudioNode,
  t: number,
  dur: number,
  peak: number,
  type: BiquadFilterType,
  freq: number,
  q = 1,
) {
  const src = c.createBufferSource()
  src.buffer = noise(c)
  const f = c.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const g = c.createGain()
  perc(g.gain, t, peak, 0.0008, dur)
  src.connect(f).connect(g).connect(dest)
  src.start(t, Math.random() * 0.5, dur + 0.02)
  src.stop(t + dur + 0.03)
}

export function satCurve(drive = 1.5, n = 1024) {
  const curve = new Float32Array(n)
  for (let i = 0; i < n; i++) curve[i] = Math.tanh(((i / (n - 1)) * 2 - 1) * drive)
  return curve
}

export function crushCurve(bits = 6, n = 4096) {
  const steps = 2 ** bits
  const curve = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1
    curve[i] = Math.round(x * steps) / steps
  }
  return curve
}
