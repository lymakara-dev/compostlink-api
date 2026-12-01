import { WasteType } from './waste-type.enum';

export const GRAMS_PER_POINT = 10;
export const MIN_WEIGHT_GRAMS = 1;
export const MAX_WEIGHT_GRAMS = 1_000_000;

/**
 * Server-side points rule: 1 point per 10 g, rounded down.
 * `wasteType` is part of the signature so per-type rates can be added later.
 */
export function calculatePoints(
  weightGrams: number,
  _wasteType: WasteType | string,
): number {
  if (!Number.isFinite(weightGrams) || weightGrams <= 0) return 0;
  return Math.floor(weightGrams / GRAMS_PER_POINT);
}
