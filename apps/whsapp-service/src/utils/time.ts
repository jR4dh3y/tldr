export function sinceHoursMs(hours: number): number {
  const h = Math.max(1, Number.isFinite(hours) ? hours : 24);
  return Date.now() - h * 60 * 60 * 1000;
}
