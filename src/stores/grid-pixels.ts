// Total number of grid pixels (12px sub-cells) created by the cursor and the water sim.
// Every creation counts, including pixels that were already lit before.
export const gridStats = { pixels: 0 }

export function addGridPixels(n: number) {
  if (n > 0) gridStats.pixels += n
}
