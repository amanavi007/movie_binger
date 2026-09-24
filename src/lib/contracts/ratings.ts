/** App ratings are 0.5..5 in half steps; Trakt/Simkl use integers 1..10. */
export const isValidRating = (r: number) => Number.isFinite(r) && r >= 0.5 && r <= 5 && Number.isInteger(r * 2);
export const toTenPoint = (r: number) => Math.min(10, Math.max(1, Math.round(r * 2)));
export const fromTenPoint = (n: number) => Math.min(5, Math.max(0.5, Math.round(n) / 2));
