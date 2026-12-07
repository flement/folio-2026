export type SfxName = 'hover' | 'open' | 'close' | 'nav' | 'click' | 'splash' | 'ripple'

export interface PlayParams {
  t: number
  /** Pitch multiplier, clamped to 0.5–2 by the engine. */
  pitch: number
  volume: number
  /** Vertical position, 0 (top) – 1 (bottom): lower pitch, longer tail. */
  depth: number
}

export interface Voice {
  out: AudioNode
  play(name: SfxName, p: PlayParams): void
  dispose(): void
}

export interface Palette {
  id: string
  name: string
  blurb: string
  tags: string[]
  build(c: BaseAudioContext): Voice
}
