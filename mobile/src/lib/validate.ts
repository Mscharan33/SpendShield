/** Accepts "1,500", "₹ 250" or "99.6"; returns whole rupees, or null if not a positive amount. */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, '');
  if (!cleaned) return null;
  const num = Math.round(Number(cleaned));
  return Number.isFinite(num) && num > 0 ? num : null;
}

/** True only for a real calendar date written as YYYY-MM-DD. */
export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}
