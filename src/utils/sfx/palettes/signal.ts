import { glide } from '../dsp.ts'
import type { Palette, PlayParams, SfxName, Voice } from '../types.ts'

// Signal: a quiet, rounded pluck. No square, no crusher, no stepped pitch — a
// triangle fundamental with a soft octave, a short downward settle on the
// attack and a dark lowpass. Precise, but closer to a muted kalimba than to a
// game bleep.

function build(c: BaseAudioContext): Voice {
  const bus = c.createGain()
  bus.gain.value = 1

  const hp = c.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 140
  hp.Q.value = 0.6

  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 3200
  lp.Q.value = 0.4

  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -22
  comp.knee.value = 12
  comp.ratio.value = 3
  comp.attack.value = 0.003
  comp.release.value = 0.18

  const out = c.createGain()
  bus.connect(hp).connect(lp).connect(comp)

  const delay = c.createDelay(0.2)
  delay.delayTime.value = 0.055
  const fb = c.createGain()
  fb.gain.value = 0.16
  const damp = c.createBiquadFilter()
  damp.type = 'lowpass'
  damp.frequency.value = 2600
  const wet = c.createGain()
  wet.gain.value = 0.1

  comp.connect(out)
  comp.connect(delay).connect(damp)
  damp.connect(fb).connect(delay)
  damp.connect(wet).connect(out)

  /**
   * One plucked note. `bend` (ratio, e.g. +0.32 for a major third up) finishes
   * over `bendMs`; the default 18 ms is the small settle that gives the attack
   * its precision without sounding stepped.
   */
  function pluck(f0: number, dur: number, gain: number, t: number, bend = 0, bendMs = 0.018) {
    // A little detune and level drift: repeated hovers never sound machine-gunned.
    const f = Math.max(60, f0) * (0.996 + Math.random() * 0.008)
    const g = gain * (0.94 + Math.random() * 0.12)
    const target = Math.max(40, f * (1 + bend))

    const tone = c.createBiquadFilter()
    tone.type = 'lowpass'
    tone.Q.value = 0.7
    tone.frequency.setValueAtTime(Math.min(c.sampleRate * 0.45, f * 5), t)
    tone.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.5), t + dur)

    const amp = c.createGain()
    amp.gain.setValueAtTime(0.0001, t)
    amp.gain.linearRampToValueAtTime(g, t + 0.0035)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    tone.connect(amp).connect(bus)

    const main = c.createOscillator()
    main.type = 'triangle'
    glide(main.frequency, t, f * 1.03, target, bendMs)
    main.connect(tone)
    main.start(t)
    main.stop(t + dur + 0.05)

    const hi = c.createOscillator()
    hi.type = 'sine'
    glide(hi.frequency, t, f * 2.06, target * 2, bendMs)
    const hg = c.createGain()
    hg.gain.setValueAtTime(0.0001, t)
    hg.gain.linearRampToValueAtTime(g * 0.13, t + 0.004)
    hg.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.85)
    hi.connect(hg).connect(tone)
    hi.start(t)
    hi.stop(t + dur + 0.05)
  }

  function play(name: SfxName, p: PlayParams) {
    const t = p.t
    const { pitch, volume, depth } = p
    switch (name) {
      case 'hover':
        pluck(2000 * pitch, 0.06, 0.009, t)
        break
      case 'nav':
        pluck(1700 * pitch, 0.075, 0.012, t)
        break
      case 'click':
        pluck(1600 * pitch, 0.09, 0.0165, t)
        break
      case 'open':
        pluck(820 * pitch, 0.13, 0.0145, t)
        break
      case 'close':
        pluck(600 * pitch, 0.12, 0.013, t)
        break
      case 'splash': {
        // A short low plop: the same pluck with a 40 ms settle, no bend, no sub.
        const yPitch = 1.2 - depth * 0.5
        pluck(480 * pitch * yPitch, 0.12 + depth * 0.04, 0.018 * volume, t, -0.08, 0.04)
        break
      }
      case 'ripple': {
        const yPitch = 1.2 - depth * 0.4
        pluck(2100 * pitch * yPitch, 0.11, 0.0068 * volume, t, 0.06, 0.1)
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
  id: 'signal',
  name: 'Signal — soft pluck',
  blurb:
    'A rounded triangle pluck with a soft octave, a short pitch settle and a dark lowpass. Precise, quiet, closer to a muted kalimba than to a bleep.',
  tags: ['tonal', 'soft', 'discreet'],
  build,
}

export default palette
