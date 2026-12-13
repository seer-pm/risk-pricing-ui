/**
 * The history solver works on a 4-hour grid over the whole quarter, and the charts draw one point per change:
 * the first point, every point where any series moved, and the last. Returns their indexes.
 */
export const changePoints = (series: number[][]) => {
  const n = series[0]?.length ?? 0;
  const keep: number[] = [];
  for (let i = 0; i < n; i++) {
    const moved = series.some(
      (s) => Number.isFinite(s[i]) && s[i] !== s[i - 1],
    );
    if (i === 0 || i === n - 1 || moved) keep.push(i);
  }
  return keep;
};
