import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const formatCost = (cost: number, precision: number): string => {
  const pow = 10 ** precision;
  return (Math.round((cost / 1e6) * pow) / pow).toFixed(precision);
};

const SUPPORTED_CURRENCIES = new Set(
  typeof Intl.supportedValuesOf === "function"
    ? Intl.supportedValuesOf("currency")
    : [],
);

const currencyFormatters = new Map<string, Intl.NumberFormat>();

export function formatCurrency(
  value: number,
  currency: string,
  precision = 3,
): string {
  const amount = Number(formatCost(value, precision));

  if (!SUPPORTED_CURRENCIES.has(currency)) {
    return `${amount.toFixed(precision)} ${currency}`;
  }

  let formatter = currencyFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: precision,
      maximumFractionDigits: precision,
    });
    currencyFormatters.set(currency, formatter);
  }

  return formatter.format(amount);
}
