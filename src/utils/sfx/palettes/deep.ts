import { burst, rand } from '../dsp.ts'
import type { Palette, PlayParams, SfxName, Voice } from '../types.ts'

// Bowl: a struck singing bowl. Sine partials at 1, 0.5, 2.71 and 5.15 times the
// root, very long decays, a dark room behind them. Slow, low and spacious: the
// opposite of a click.

const PARTIALS = [
  [1, 0.6, 1],
  [2.71, 0.2, 0.5],
  [5.15, 0.08, 0.28],
  [0.5, 0.2, 1.15],
] as const

function build(c: BaseAudioContext): Voice {
  const bus = c.createGain()
  bus.gain.value = 1.5

  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 2000
  lp.Q.value = 0.4

  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -22
  comp.knee.value = 12
  comp.ratio.value = 3
  comp.attack.value = 0.005
  comp.release.value = 0.3

  const out = c.createGain()
  bus.connect(lp).connect(comp)

  const delay = c.createDelay(0.3)
  delay.delayTime.value = 0.13
  const fb = c.createGain()
  fb.gain.value = 0.34
  const damp = c.createBiquadFilter()
  damp.type = 'lowpass'
  damp.frequency.value = 1300
  const wet = c.createGain()
  wet.gain.value = 0.26

  comp.connect(out)
  comp.connect(delay).connect(damp)
  damp.connect(fb).connect(delay)
  damp.connect(wet).connect(out)

  function bowl(f0: number, dur: number, gain: number, t: number) {
    const f = Math.max(30, f0)
    for (const [mul, amp, dec] of PARTIALS) {
      const o = c.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(f * mul * rand(0.995, 1.005), t)

      const g = c.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(gain * amp, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * dec)

      o.connect(g).connect(bus)
      o.start(t)
      o.stop(t + dur * dec + 0.05)
    }
    // Mallet contact: a dull thump, no high frequency.
    burst(c, bus, t, 0.012, gain * 0.5, 'lowpass', 700, 0.8)
  }

  function play(name: SfxName, p: PlayParams) {
    const t = p.t
    const { pitch, volume, depth } = p
    switch (name) {
      case 'hover':
        bowl(330 * pitch, 0.16, 0.015, t)
        break
      case 'nav':
        bowl(262 * pitch, 0.24, 0.017, t)
        break
      case 'click':
        bowl(196 * pitch, 0.3, 0.025, t)
        break
      case 'open':
        bowl(130 * pitch, 1.1, 0.0152, t)
        bowl(196 * pitch, 0.8, 0.0086, t + 0.04)
        break
      case 'close':
        bowl(196 * pitch, 0.8, 0.0147, t)
        bowl(130 * pitch, 0.9, 0.009, t + 0.035)
        break
      case 'splash': {
        const yPitch = 1.35 - depth * 0.8
        bowl(82 * pitch * yPitch, 0.8 + depth * 0.7, 0.036 * volume, t)
        bowl(123 * pitch * yPitch, 0.6, 0.0145 * volume, t + 0.01)
        break
      }
      case 'ripple': {
        const yPitch = 1.25 - depth * 0.5
        bowl(392 * pitch * yPitch, 0.35 + depth * 0.3, 0.011 * volume, t)
        break
      }
    }
  }

  return {
    out,
    play,
    dispose() {
      bus.disconnect()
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
  id: 'deep',
  name: 'Bowl — low and long',
  blurb:
    'Struck singing bowl: low sine partials, long decays, dark room. Meditative and spacious, clearly not a UI tick.',
  tags: ['low', 'long tail', 'spacious'],
  build,
}

export default palette
