// Counts every sub-cell creation, including pixels that were already lit.
export const gridStats = { pixels: 0 }

export function addGridPixels(n: number) {
  if (n > 0) gridStats.pixels += n
}
