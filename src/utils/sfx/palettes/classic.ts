import type { Palette, PlayParams, SfxName, Voice } from '../types.ts'

// Reference palette: the original watch-like tick. A soft broadband click plus
// three damped sine partials, heavily compressed through a 6 kHz lowpass.
// Kept sample-accurate so it can be used as a reference when comparing.

let clickBuf: AudioBuffer | null = null

function clickNoise(c: BaseAudioContext) {
  if (!clickBuf) {
    const len = Math.max(1, Math.ceil(c.sampleRate * 0.024))
    clickBuf = c.createBuffer(1, len, c.sampleRate)
    const d = clickBuf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.18))
  }
  return clickBuf
}

function build(c: BaseAudioContext): Voice {
  const bus = c.createGain()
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

  bus.connect(lp).connect(clip).connect(comp)

  function tick(freq: number, dur: number, gain: number, t: number, click = true) {
    const f0 = freq * (0.97 + Math.random() * 0.06)

    if (click) {
      const src = c.createBufferSource()
      const bp = c.createBiquadFilter()
      const g = c.createGain()
      src.buffer = clickNoise(c)
      bp.type = 'bandpass'
      bp.frequency.value = Math.max(500, f0 * 0.9)
      bp.Q.value = 0.6
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(gain, t + 0.002)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.024)
      src.connect(bp).connect(g).connect(bus)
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
      osc.connect(rg).connect(bus)
      osc.start(t)
      osc.stop(t + dur + 0.02)
    }
  }

  function play(name: SfxName, p: PlayParams) {
    const t = p.t
    const { pitch, volume, depth } = p
    switch (name) {
      case 'hover':
        tick(4200 * pitch, 0.03, 0.02, t)
        break
      case 'open':
        tick(2400 * pitch, 0.05, 0.035, t)
        tick(3600 * pitch, 0.04, 0.025, t + 0.05)
        break
      case 'close':
        tick(2000 * pitch, 0.05, 0.035, t)
        tick(3000 * pitch, 0.035, 0.018, t + 0.035)
        break
      case 'nav':
        tick(3200 * pitch, 0.035, 0.028, t)
        break
      case 'click':
        tick(2800 * pitch, 0.04, 0.035, t)
        tick(4200 * pitch, 0.05, 0.02, t + 0.03)
        break
      case 'splash': {
        const yPitch = 1.4 - depth * 0.8
        const dur = 0.09 + depth * 0.24
        tick(170 * pitch * yPitch, dur, 0.05 * volume, t)
        tick(700 * pitch * yPitch, dur * 0.6, 0.025 * volume, t + 0.012)
        tick(2600 * pitch * yPitch, 0.02, 0.014 * volume, t + 0.03)
        break
      }
      case 'ripple': {
        const yPitch = 1.25 - depth * 0.5
        const dur = 0.07 + depth * 0.16
        tick(2200 * pitch * yPitch, 0.035, 0.016 * volume, t, false)
        tick(3300 * pitch * yPitch, dur * 0.5, 0.012 * volume, t + 0.02, false)
        break
      }
    }
  }

  return {
    out: comp,
    play,
    dispose() {
      bus.disconnect()
      lp.disconnect()
      clip.disconnect()
      comp.disconnect()
    },
  }
}

const palette: Palette = {
  id: 'classic',
  name: 'Classic — watch tick',
  blurb: 'The original: a soft click and three damped sines. Dry, quiet, disappears behind the content.',
  tags: ['sine', 'dry', 'reference'],
  build,
}

export default palette
