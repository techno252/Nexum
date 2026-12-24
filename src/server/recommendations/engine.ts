import { accessFor } from "@/lib/access";
import type { Title } from "@/lib/types";

export interface Signal {
  title: Title;
  /** Positive for liked, negative for disliked. */
  weight: number;
}

export interface Taste {
  genres: Map<string, number>;
  keywords: Map<string, number>;
  people: Map<string, number>;
  language: string;
}

const people = (t: Title) => [...t.makers, ...t.cast.slice(0, 5).map((c) => c.name)];

export function buildTaste(signals: Signal[], favoriteGenres: string[], language: string): Taste {
  const taste: Taste = { genres: new Map(), keywords: new Map(), people: new Map(), language };
  const add = (map: Map<string, number>, key: string, w: number) => map.set(key, (map.get(key) ?? 0) + w);
  for (const g of favoriteGenres) add(taste.genres, g, 2);
  for (const { title, weight } of signals) {
    // Split across a title's genres so a five-genre title does not outvote a focused one.
    for (const g of title.genres) add(taste.genres, g, weight / Math.sqrt(title.genres.length));
    for (const k of title.keywords) add(taste.keywords, k, weight);
    for (const p of people(title)) add(taste.people, p, weight);
  }
  return taste;
}

/** Average affinity for `keys`, squashed to -1..1 so heavy viewing cannot drown everything else. */
const affinity = (map: Map<string, number>, keys: string[], scale: number) =>
  keys.length ? Math.tanh(keys.reduce((sum, k) => sum + (map.get(k) ?? 0), 0) / Math.sqrt(keys.length) / scale) : 0;

export function scoreTitle(title: Title, taste: Taste, services: string[]) {
  const match =
    affinity(taste.genres, title.genres, 4) * 4 +
    affinity(taste.keywords, title.keywords, 2) * 2 +
    affinity(taste.people, people(title), 2) * 1.5;
  // Pull ratings with few votes toward an average score.
  const rating = title.rating === null ? 6.5 : (title.rating * title.votes + 6.5 * 200) / (title.votes + 200);
  const quality = (rating - 6.5) * 0.9;
  const access = accessFor(title, services);
  const reach = access.watchable ? 2.5 : access.state === "none" ? -3 : -1.5;
  return match + quality + reach + (title.language === taste.language ? 0.3 : 0);
}

export const rank = (titles: Title[], taste: Taste, services: string[]) =>
  titles
    .map((title) => ({ title, score: scoreTitle(title, taste, services) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.title);
