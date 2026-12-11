/**
 * Consistent monetary display formatter.
 * Always renders exactly two fraction digits; does not alter stored/calculated values.
 */
export function formatMoney(value, locale = 'en-US') {
  const amount = Number(value);
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}
