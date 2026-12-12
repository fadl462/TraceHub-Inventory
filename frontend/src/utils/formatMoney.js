/** Format a monetary value for display without changing its stored/calculated value. */
export function formatMoney(value, locale = 'en-US') {
  const amount = Number(value);
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}
