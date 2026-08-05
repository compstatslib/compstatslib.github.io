/**
 * The CI-coverage cell (PLAN-001 Phase 6). One `plotSampleCi` call draws one
 * whole simulation, so a stored seed makes the cell's picture reproducible on
 * resume; a Resample control just patches in a fresh seed.
 */
export interface SampleCiCellOptions {
  readonly numSamples: number;
  readonly sampleSize: number;
  readonly seed: number;
}

/** Ranges the card's number inputs offer; the library caps nothing itself. */
export const SAMPLE_CI_RANGES = {
  numSamples: { min: 10, max: 500 },
  sampleSize: { min: 2, max: 1000 },
} as const;

export function newSampleCiSeed(): number {
  return Math.floor(Math.random() * 0x100000000);
}

export function defaultSampleCiOptions(seed?: number): SampleCiCellOptions {
  return { numSamples: 100, sampleSize: 100, seed: seed ?? newSampleCiSeed() };
}

/**
 * Repair saved options: sizes clamp into the card's ranges as whole numbers,
 * a broken size falls back to its default, and a broken seed is drawn fresh
 * (the picture cannot be reproduced anyway without one).
 */
export function sanitizeSampleCiOptions(
  saved: Partial<SampleCiCellOptions>,
): SampleCiCellOptions {
  const defaults = defaultSampleCiOptions();
  const size = (field: "numSamples" | "sampleSize"): number => {
    const value = saved[field];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return defaults[field];
    }
    const { min, max } = SAMPLE_CI_RANGES[field];
    return Math.round(Math.min(Math.max(value, min), max));
  };
  const seed =
    typeof saved.seed === "number" && Number.isFinite(saved.seed)
      ? Math.floor(saved.seed)
      : newSampleCiSeed();

  return { numSamples: size("numSamples"), sampleSize: size("sampleSize"), seed };
}
