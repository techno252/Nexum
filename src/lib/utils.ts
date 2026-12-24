import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

/** Small deterministic hash, used wherever sample data or art must look varied but stay stable. */
export function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Deterministic pseudo-random generator (mulberry32). */
export function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const uniqueBy = <T, K>(items: T[], key: (item: T) => K) => {
  const seen = new Set<K>();
  return items.filter((item) => {
    const k = key(item);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

export const daysFromNow = (iso: string, now = new Date()) =>
  Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(now.toISOString().slice(0, 10))) / 86_400_000);

/** Accepts only paths inside Nexum, so a crafted link cannot redirect people elsewhere. */
export const safePath = (path: string | null | undefined) =>
  typeof path === "string" && /^\/(?![/\\])[^\\\s]*$/.test(path) && !/^\/(sign-in|sign-up|profiles|onboarding)/.test(path) ? path : "/";
