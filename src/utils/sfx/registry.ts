import type { Palette } from './types.ts'

import classic from './palettes/classic.ts'
import glass from './palettes/glass.ts'
import wood from './palettes/wood.ts'
import tape from './palettes/tape.ts'
import signal from './palettes/signal.ts'
import deep from './palettes/deep.ts'
import breath from './palettes/breath.ts'

/** Every palette available to the site, in audition order. */
export const palettes: Palette[] = [classic, glass, wood, tape, signal, deep, breath]

/** The palette the user preferred; also the fallback for unknown ids. */
export const DEFAULT_PALETTE = 'signal'
