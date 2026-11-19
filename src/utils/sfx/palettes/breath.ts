import { glide, noise, rand } from '../dsp.ts'
import type { Palette, PlayParams, SfxName, Voice } from '../types.ts'

// Breath: filtered noise, no transient. A bandpass sweeps through the spectrum
// while a faint sine gives just enough pitch to feel intentional. Soft, airy,
// almost ambient — the opposite of the click-based palettes.

function build(c: BaseAudioContext): Voice {
  const bus = c.createGain()
  bus.gain.value = 1.3

  const hp = c.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 320
  hp.Q.value = 0.6

  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 6200
  lp.Q.value = 0.5

  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -24
  comp.knee.value = 14
  comp.ratio.value = 3
  comp.attack.value = 0.006
  comp.release.value = 0.25

  const out = c.createGain()
  bus.connect(hp).connect(lp).connect(comp)

  const delay = c.createDelay(0.2)
  delay.delayTime.value = 0.07
  const fb = c.createGain()
  fb.gain.value = 0.2
  const damp = c.createBiquadFilter()
  damp.type = 'lowpass'
  damp.frequency.value = 2600
  const wet = c.createGain()
  wet.gain.value = 0.16

  comp.connect(out)
  comp.connect(delay).connect(damp)
  damp.connect(fb).connect(delay)
  damp.connect(wet).connect(out)

  /** Rising when up > 0, falling when up < 0. */
  function air(f0: number, dur: number, gain: number, t: number, up = 1) {
    const f = Math.max(60, f0)
    const src = c.createBufferSource()
    src.buffer = noise(c)

    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = rand(2.6, 4.2)
    bp.frequency.setValueAtTime(f * (up > 0 ? 0.7 : 1.5), t)
    bp.frequency.exponentialRampToValueAtTime(f * (up > 0 ? 1.7 : 0.65), t + dur)

    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.28)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)

    src.connect(bp).connect(g).connect(bus)
    src.start(t, Math.random() * 0.4, dur + 0.03)
    src.stop(t + dur + 0.04)

    // A quiet whistle: enough pitch to place the sound, not enough to be tonal.
    const o = c.createOscillator()
    o.type = 'sine'
    glide(o.frequency, t, f * (up > 0 ? 1.02 : 1.18), f * (up > 0 ? 1.24 : 0.94), dur)
    const og = c.createGain()
    og.gain.setValueAtTime(0.0001, t)
    og.gain.linearRampToValueAtTime(gain * 0.22, t + dur * 0.3)
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(og).connect(bus)
    o.start(t)
    o.stop(t + dur + 0.03)
  }

  function play(name: SfxName, p: PlayParams) {
    const t = p.t
    const { pitch, volume, depth } = p
    switch (name) {
      case 'hover':
        air(2400 * pitch, 0.07, 0.0247, t, 1)
        break
      case 'nav':
        air(1800 * pitch, 0.1, 0.026, t, 1)
        break
      case 'click':
        air(1200 * pitch, 0.12, 0.0336, t, 1)
        air(2000 * pitch, 0.07, 0.02, t + 0.05, -1)
        break
      case 'open':
        air(700 * pitch, 0.34, 0.024, t, 1)
        air(1050 * pitch, 0.28, 0.015, t + 0.07, 1)
        break
      case 'close':
        air(1050 * pitch, 0.3, 0.024, t, -1)
        air(700 * pitch, 0.34, 0.016, t + 0.06, -1)
        break
      case 'splash': {
        const yPitch = 1.35 - depth * 0.85
        const dur = 0.2 + depth * 0.35
        air(240 * pitch * yPitch, dur, 0.091 * volume, t, -1)
        air(480 * pitch * yPitch, dur * 0.7, 0.036 * volume, t + 0.04, -1)
        break
      }
      case 'ripple': {
        const yPitch = 1.25 - depth * 0.5
        air(1600 * pitch * yPitch, 0.12 + depth * 0.14, 0.018 * volume, t, 1)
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
      lp.disconnect()
      comp.disconnect()
      out.disconnect()
      delay.disconnect()
      fb.disconnect()
      damp.disconnect()
      wet.disconnect()
    },
  }
}

const palette: Palette = {
  id: 'breath',
  name: 'Breath — filtered air',
  blurb: 'No transient: a bandpass sweeping through noise with a faint whistle under it. Soft, airy, almost ambient.',
  tags: ['noise', 'soft', 'ambient'],
  build,
}

export default palette
