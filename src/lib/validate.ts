/** Accepts "1,500", "₹ 250" or "99.6"; returns whole rupees, or null if not a positive amount. */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, '');
  if (!cleaned) return null;
  const num = Math.round(Number(cleaned));
  return Number.isFinite(num) && num > 0 ? num : null;
}
