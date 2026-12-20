/**
 * Shared formatting helpers (fr-FR). Centralised here so every module renders
 * dates and amounts identically — never re-create an `Intl` formatter in a module.
 */

const dateMedium = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" });
const dateLong = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });
const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "medium" });
const dateTimeLong = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" });
const amount = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });
const millions = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const scoreFormat = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Formats an ISO date (yyyy-MM-dd or full ISO); returns a dash when absent. */
export function formatDate(value: string | null | undefined, style: "medium" | "long" = "medium"): string {
  if (!value) return "—";
  return (style === "long" ? dateLong : dateMedium).format(new Date(value));
}

/**
 * Formats an ISO instant as a date and time — "short" for compact table cells
 * (e.g. 01/07/26 08:42:10), "long" for activity feeds meant to be read, not
 * scanned (e.g. 1 juillet 2026 à 08:42).
 */
export function formatDateTime(value: string | null | undefined, style: "short" | "long" = "short"): string {
  if (!value) return "—";
  return (style === "long" ? dateTimeLong : dateTime).format(new Date(value));
}

/**
 * Formats an amount rounded to the unit, thousands grouped with a regular
 * non-breaking space (the narrow one Intl emits reads as no space at all on
 * screen), followed by its currency when given: 539 571 123 GNF. Returns a
 * dash when absent, without the currency.
 */
export function formatAmount(value: number | null | undefined, currency?: string | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const digits = amount.format(Math.round(value)).replace(/[\u202F\u00A0]/g, "\u00A0");
  return currency ? `${digits}\u00A0${currency}` : digits;
}

/** Formats an amount followed by its currency code (e.g. 539 571 123 GNF). */
export function formatMoney(value: number | null | undefined, currency: string | null | undefined): string {
  return formatAmount(value, currency);
}

/** Formats an amount in millions for chart axes (e.g. 2,5 M). */
export function formatMillions(value: number): string {
  return `${millions.format(value / 1_000_000)}\u00A0M`;
}

/** Formats a score out of 5 with two decimals (e.g. 3,75 / 5). */
export function formatScore(value: number): string {
  return `${scoreFormat.format(value)}\u00A0/\u00A05`;
}

/** Formats a percentage (e.g. 9,5 %); returns a dash alone when absent. */
export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${percent.format(value)}\u00A0%`;
}

/**
 * A value to display, or the dash every empty field shows: null, undefined,
 * false and blank strings all read "—", so an empty field never shows as a gap.
 */
export function orDash<T>(value: T): Exclude<T, null | undefined | false> | "—" {
  if (value === null || value === undefined || value === false) return "—";
  if (typeof value === "string" && value.trim() === "") return "—";
  return value as Exclude<T, null | undefined | false>;
}

/** Formats a byte count in the largest unit that keeps it readable (e.g. 3.2 Mo). */
export function formatBytes(bytes: number): string {
  const units = ["o", "Ko", "Mo", "Go"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${unitIndex === 0 ? value : value.toFixed(1)} ${units[unitIndex]}`;
}

/** Initials for an avatar fallback (first letters of the first two words). */
export function initials(name: string | undefined): string {
  if (!name) return "–";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
