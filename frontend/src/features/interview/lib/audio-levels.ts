/**
 * Turns an analyser's byte frequency data (0–255 per bin) into `bars`
 * levels between `floor` and 1 for the listening indicator. Only the lower
 * half of the spectrum is used, where speech energy sits, split into equal
 * bands; each level is the band's average.
 */
export function levelsFromFrequencyData(
  data: ArrayLike<number>,
  bars: number,
  floor = 0.2,
): number[] {
  if (bars <= 0) return [];
  const usable = Math.max(bars, Math.floor(data.length / 2));
  const band = usable / bars;
  const levels: number[] = [];
  for (let bar = 0; bar < bars; bar++) {
    const from = Math.floor(bar * band);
    const to = Math.max(from + 1, Math.floor((bar + 1) * band));
    let sum = 0;
    let count = 0;
    for (let i = from; i < to && i < data.length; i++) {
      sum += data[i] ?? 0;
      count++;
    }
    const level = count ? sum / count / 255 : 0;
    levels.push(Math.min(1, Math.max(floor, floor + level * (1 - floor))));
  }
  return levels;
}
