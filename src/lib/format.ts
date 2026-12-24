import type { Title } from "./types";

export const runtimeLabel = (minutes: number | null) => {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ");
};

export const lengthLabel = (t: { kind: Title["kind"]; runtime: number | null; seasons: number }) =>
  t.kind === "tv"
    ? t.seasons ? `${t.seasons} season${t.seasons === 1 ? "" : "s"}` : null
    : runtimeLabel(t.runtime);

export const money = (amount: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);

export const dateLabel = (iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", ...opts });

export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  const parts = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  const shown = parts[0] ? parts : parts.slice(1);
  return shown.map((p, i) => (i ? String(p).padStart(2, "0") : p)).join(":");
};

export const inDays = (days: number) =>
  days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
