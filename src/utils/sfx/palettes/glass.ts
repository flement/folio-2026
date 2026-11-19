import { burst, rand } from '../dsp.ts'
import type { Palette, PlayParams, SfxName, Voice } from '../types.ts'

// Glass: struck glass / small bells. FM carrier ring-modulated by a fast,
// inharmonic modulator gives the metallic strike; a short room tail lets each
// event bloom instead of cutting dead.

function build(c: BaseAudioContext): Voice {
  const bus = c.createGain()
  bus.gain.value = 1.1

  const hp = c.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 260
  hp.Q.value = 0.7

  const air = c.createBiquadFilter()
  air.type = 'highshelf'
  air.frequency.value = 3200
  air.gain.value = 2

  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -20
  comp.knee.value = 8
  comp.ratio.value = 4
  comp.attack.value = 0.002
  comp.release.value = 0.2

  bus.connect(hp).connect(air).connect(comp)

  const out = c.createGain()
  const delay = c.createDelay(0.2)
  delay.delayTime.value = 0.037
  const fb = c.createGain()
  fb.gain.value = 0.24
  const damp = c.createBiquadFilter()
  damp.type = 'lowpass'
  damp.frequency.value = 4200
  const wet = c.createGain()
  wet.gain.value = 0.18

  comp.connect(out)
  comp.connect(delay).connect(damp)
  damp.connect(fb).connect(delay)
  damp.connect(wet).connect(out)

  // One struck-glass voice: sine carrier + fast decaying FM index.
  function strike(f0: number, dur: number, gain: number, t: number, ratio = 3.47, index = 2.4) {
    const f = Math.max(40, f0)
    const car = c.createOscillator()
    car.type = 'sine'
    car.frequency.setValueAtTime(f, t)

    const mod = c.createOscillator()
    mod.type = 'sine'
    mod.frequency.setValueAtTime(f * ratio, t)

    const indexGain = c.createGain()
    indexGain.gain.setValueAtTime(f * index, t)
    indexGain.gain.exponentialRampToValueAtTime(Math.max(1, f * 0.02), t + Math.min(0.08, dur * 0.45))

    const amp = c.createGain()
    amp.gain.setValueAtTime(0.0001, t)
    amp.gain.linearRampToValueAtTime(gain, t + 0.0015)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)

    mod.connect(indexGain).connect(car.frequency)
    car.connect(amp).connect(bus)

    car.start(t)
    car.stop(t + dur + 0.02)
    mod.start(t)
    mod.stop(t + dur + 0.02)
  }

  // A second, quieter partial gives the "two glasses touching" quality.
  function sparkle(f0: number, dur: number, gain: number, t: number) {
    strike(f0 * 2.76, dur * 0.6, gain * 0.22, t, 2.13, 1.2)
  }

  function play(name: SfxName, p: PlayParams) {
    const t = p.t
    const { pitch, volume, depth } = p
    switch (name) {
      case 'hover':
        strike(3400 * pitch, 0.05, 0.014, t)
        break
      case 'nav':
        strike(2700 * pitch, 0.07, 0.019, t)
        break
      case 'click':
        strike(3000 * pitch, 0.06, 0.031, t)
        strike(4400 * pitch, 0.045, 0.017, t + 0.028)
        break
      case 'open':
        strike(1500 * pitch, 0.24, 0.0125, t)
        strike(2250 * pitch, 0.28, 0.0098, t + 0.065)
        sparkle(1500 * pitch, 0.2, 0.0116, t + 0.01)
        break
      case 'close':
        strike(1900 * pitch, 0.22, 0.011, t, 3.47, 2.1)
        strike(1270 * pitch, 0.26, 0.0087, t + 0.055, 3.47, 1.8)
        break
      case 'splash': {
        const yPitch = 1.45 - depth * 0.9
        const f0 = 760 * pitch * yPitch
        const ring = 0.1 + depth * 0.34
        for (let i = 0; i < 4; i++) {
          strike(
            f0 * rand(1.1, 2.4),
            ring * rand(0.7, 1.3),
            (0.02 - i * 0.0031) * volume,
            t + i * 0.009,
            rand(2.6, 4.4),
            1.8,
          )
        }
        burst(c, bus, t, 0.012, 0.008 * volume, 'highpass', 5200, 0.7)
        break
      }
      case 'ripple': {
        const yPitch = 1.2 - depth * 0.45
        strike(2600 * pitch * yPitch, 0.16 + depth * 0.2, 0.0062 * volume, t, 2.05, 0.9)
        strike(2600 * pitch * yPitch * 1.58, 0.1, 0.0036 * volume, t + 0.03, 2.05, 0.7)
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
      air.disconnect()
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
  id: 'glass',
  name: 'Glass — struck bell',
  blurb: 'Inharmonic FM strikes with a small room tail. Bright and ringing, but short enough to stay UI-sized.',
  tags: ['fm', 'metallic', 'tail'],
  build,
}

export default palette
