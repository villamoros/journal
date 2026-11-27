const zone = "America/Bogota";
const dayKey = new Intl.DateTimeFormat("sv-SE", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
const monthLabel = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", month: "long", year: "numeric" });
const dayLabel = new Intl.DateTimeFormat("es-CO", { timeZone: zone, day: "numeric", month: "short", year: "numeric" });
export const studioDay = (value: number | Date = Date.now()) => dayKey.format(value);
export const studioDateLabel = (value: number | Date) => dayLabel.format(value);
export const monthPattern = /^20\d{2}-(?:0[1-9]|1[0-2])$/;

export function studioMonth(input: unknown, now = Date.now()) {
  const today = studioDay(now);
  const month = typeof input === "string" && monthPattern.test(input) ? input : today.slice(0, 7);
  const start = new Date(`${month}-01T00:00:00Z`);
  const year = start.getUTCFullYear();
  const index = start.getUTCMonth();
  const adjacent = (step: number) => new Date(Date.UTC(year, index + step, 1)).toISOString().slice(0, 7);
  const firstWeekday = (start.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((days + firstWeekday) / 7) * 7 }, (_, i) =>
    new Date(Date.UTC(year, index, i - firstWeekday + 1)).toISOString().slice(0, 10));
  return { month, today, label: monthLabel.format(start), previous: adjacent(-1), next: adjacent(1), cells };
}
