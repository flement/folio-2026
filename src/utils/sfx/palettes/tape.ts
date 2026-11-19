import { glide, rand, satCurve } from '../dsp.ts'
import type { Palette, PlayParams, SfxName, Voice } from '../types.ts'

// Tape: warm, slightly out-of-tune analog. Two detuned saws through a moving
// lowpass, saturated and sent into a slow chorus. Soft attacks, no click, so it
// reads as a hummed note rather than a UI tick.

function build(c: BaseAudioContext): Voice {
  const bus = c.createGain()
  bus.gain.value = 0.39

  const pre = c.createGain()
  pre.gain.value = 1.2

  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 3400
  lp.Q.value = 0.5

  const sat = c.createWaveShaper()
  sat.curve = satCurve(1.4)
  sat.oversample = '2x'

  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -20
  comp.knee.value = 10
  comp.ratio.value = 4
  comp.attack.value = 0.004
  comp.release.value = 0.18

  const out = c.createGain()
  out.gain.value = 0.7

  bus.connect(pre).connect(lp).connect(sat).connect(comp).connect(out)

  // Chorus: one delay line modulated by a slow LFO.
  const chorus = c.createDelay(0.05)
  chorus.delayTime.value = 0.013
  const lfo = c.createOscillator()
  lfo.type = 'sine'
  lfo.frequency.value = 0.31
  const lfoAmt = c.createGain()
  lfoAmt.gain.value = 0.0016
  lfo.connect(lfoAmt).connect(chorus.delayTime)
  lfo.start(0)

  const wet = c.createGain()
  wet.gain.value = 0.4
  comp.connect(chorus).connect(wet).connect(out)

  function pad(f0: number, dur: number, gain: number, t: number, glideUp = 0) {
    const f = Math.max(20, f0)
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.Q.value = 1.1
    lp.frequency.setValueAtTime(Math.min(c.sampleRate * 0.45, f * 7), t)
    lp.frequency.exponentialRampToValueAtTime(Math.max(200, f * 2.2), t + dur)

    const amp = c.createGain()
    amp.gain.setValueAtTime(0.0001, t)
    amp.gain.linearRampToValueAtTime(gain, t + Math.min(0.014, dur * 0.25))
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)

    lp.connect(amp).connect(bus)

    for (const det of [-7, 6]) {
      const o = c.createOscillator()
      o.type = 'sawtooth'
      o.detune.value = det + rand(-2, 2)
      glide(o.frequency, t, f * (glideUp ? 1.05 : 1), f, Math.max(0.04, dur * 0.6))
      o.connect(lp)
      o.start(t)
      o.stop(t + dur + 0.05)
    }

    const sub = c.createOscillator()
    sub.type = 'triangle'
    sub.frequency.setValueAtTime(f * 0.5, t)
    const sg = c.createGain()
    sg.gain.setValueAtTime(0.0001, t)
    sg.gain.linearRampToValueAtTime(gain * 0.3, t + Math.min(0.02, dur * 0.3))
    sg.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    sub.connect(sg).connect(lp)
    sub.start(t)
    sub.stop(t + dur + 0.05)
  }

  function play(name: SfxName, p: PlayParams) {
    const t = p.t
    const { pitch, volume, depth } = p
    switch (name) {
      case 'hover':
        pad(880 * pitch, 0.07, 0.016, t)
        break
      case 'nav':
        pad(660 * pitch, 0.09, 0.02, t)
        break
      case 'click':
        pad(520 * pitch, 0.1, 0.028, t)
        pad(780 * pitch, 0.07, 0.016, t + 0.022)
        break
      case 'open':
        pad(392 * pitch, 0.24, 0.028, t, 1)
        pad(587 * pitch, 0.26, 0.02, t + 0.06, 1)
        break
      case 'close':
        pad(587 * pitch, 0.22, 0.026, t)
        pad(392 * pitch, 0.26, 0.02, t + 0.05)
        break
      case 'splash': {
        const yPitch = 1.3 - depth * 0.7
        const dur = 0.22 + depth * 0.3
        pad(110 * pitch * yPitch, dur, 0.05 * volume, t)
        pad(220 * pitch * yPitch, dur * 0.8, 0.026 * volume, t + 0.03)
        break
      }
      case 'ripple': {
        const yPitch = 1.2 - depth * 0.4
        pad(990 * pitch * yPitch, 0.09 + depth * 0.12, 0.014 * volume, t, 1)
        break
      }
    }
  }

  return {
    out,
    play,
    dispose() {
      bus.disconnect()
      pre.disconnect()
      lp.disconnect()
      sat.disconnect()
      comp.disconnect()
      out.disconnect()
      chorus.disconnect()
      lfo.disconnect()
      lfoAmt.disconnect()
      wet.disconnect()
    },
  }
}

const palette: Palette = {
  id: 'tape',
  name: 'Tape — warm and drifting',
  blurb: 'Detuned saws behind a moving lowpass, saturated and chorused. Rounded, retro, a bit nostalgic; no transient.',
  tags: ['analog', 'warm', 'soft'],
  build,
}

export default palette
