import { noise } from '../dsp.ts'
import type { Palette, PlayParams, SfxName, Voice } from '../types.ts'

// Wood: pitched percussion. A 6 ms noise excitation drives three parallel modal
// resonators (f, 2.71f, 5.1f), the classic woodblock / marimba recipe. Entirely
// dry: no tail, no reverb, the note ends when the wood stops moving.

const MODES = [
  [1, 26, 1, 1],
  [2.71, 32, 0.45, 0.6],
  [5.1, 36, 0.18, 0.35],
] as const

function build(c: BaseAudioContext): Voice {
  const bus = c.createGain()
  bus.gain.value = 0.9

  const hp = c.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 90
  hp.Q.value = 0.7

  const body = c.createBiquadFilter()
  body.type = 'peaking'
  body.frequency.value = 420
  body.Q.value = 1
  body.gain.value = 2

  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -16
  comp.knee.value = 6
  comp.ratio.value = 3
  comp.attack.value = 0.001
  comp.release.value = 0.1

  const out = c.createGain()
  bus.connect(hp).connect(body).connect(comp).connect(out)

  function knock(f0: number, dur: number, gain: number, t: number) {
    const src = c.createBufferSource()
    src.buffer = noise(c)

    const sum = c.createGain()
    sum.gain.value = 1
    sum.connect(bus)

    for (const [mul, q, amp, dec] of MODES) {
      const bp = c.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = Math.min(c.sampleRate * 0.45, f0 * mul)
      bp.Q.value = q

      const g = c.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(gain * amp, t + 0.0015)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * dec)

      src.connect(bp).connect(g).connect(sum)
    }

    // A sine under the modes adds the hollow body a pure resonator lacks.
    const low = c.createOscillator()
    low.type = 'sine'
    low.frequency.setValueAtTime(f0 * 0.5, t)
    const lg = c.createGain()
    lg.gain.setValueAtTime(0.0001, t)
    lg.gain.linearRampToValueAtTime(gain * 0.3, t + 0.002)
    lg.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.9)
    low.connect(lg).connect(sum)
    low.start(t)
    low.stop(t + dur + 0.02)

    src.start(t, Math.random() * 0.5, 0.004)
    src.stop(t + 0.006)
  }

  function play(name: SfxName, p: PlayParams) {
    const t = p.t
    const { pitch, volume, depth } = p
    switch (name) {
      case 'hover':
        knock(2100 * pitch, 0.04, 0.074, t)
        break
      case 'nav':
        knock(1500 * pitch, 0.055, 0.087, t)
        break
      case 'click':
        knock(1200 * pitch, 0.06, 0.125, t)
        knock(1800 * pitch, 0.035, 0.054, t + 0.022)
        break
      case 'open':
        knock(760 * pitch, 0.075, 0.083, t)
        knock(1010 * pitch, 0.085, 0.062, t + 0.075)
        break
      case 'close':
        knock(900 * pitch, 0.065, 0.074, t)
        knock(680 * pitch, 0.075, 0.058, t + 0.06)
        break
      case 'splash': {
        const yPitch = 1.45 - depth * 0.9
        const dur = 0.09 + depth * 0.22
        knock(150 * pitch * yPitch, dur, 0.297 * volume, t)
        knock(700 * pitch * yPitch, 0.03, 0.109 * volume, t + 0.012)
        break
      }
      case 'ripple': {
        const yPitch = 1.2 - depth * 0.45
        knock(1400 * pitch * yPitch, 0.05 + depth * 0.06, 0.086 * volume, t)
        break
      }
    }
  }

  return {
    out,
    play,
    dispose() {
      bus.disconnect()
      hp.disconnect()
      body.disconnect()
      comp.disconnect()
      out.disconnect()
    },
  }
}

const palette: Palette = {
  id: 'wood',
  name: 'Wood — modal knock',
  blurb: 'Noise-excited resonators, like a woodblock or a marimba. Dry, tactile, mid-focused with no tail at all.',
  tags: ['acoustic', 'dry', 'percussive'],
  build,
}

export default palette
