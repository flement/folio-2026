// Shared contract between the sound engine and the palettes.
// A palette is one coherent sonic identity: it owns its master chain and the
// synthesis of every UI event. `build` receives a BaseAudioContext so the same
// code can be rendered offline (level checks) without touching the live one.

export type SfxName = 'hover' | 'open' | 'close' | 'nav' | 'click' | 'splash' | 'ripple'

export interface PlayParams {
  /** Context time at which the sound must start. */
  t: number
  /** Pitch multiplier, clamped to 0.5–2 by the engine. */
  pitch: number
  /** Volume multiplier, 0–1. */
  volume: number
  /** Vertical position, 0 (top) – 1 (bottom): lower pitch, longer tail. */
  depth: number
}

export interface Voice {
  /** Node every voice of the palette feeds into. */
  out: AudioNode
  play(name: SfxName, p: PlayParams): void
  /** Called before the chain is thrown away (palette switch). */
  dispose(): void
}

export interface Palette {
  id: string
  name: string
  blurb: string
  tags: string[]
  build(c: BaseAudioContext): Voice
}
