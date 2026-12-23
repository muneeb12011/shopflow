const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const formatCurrency = (value: number) => usd.format(value);

export function discountPercent(price: number, originalPrice?: number | null) {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.round((1 - price / originalPrice) * 100);
}
