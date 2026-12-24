import { accessFor } from "./access";
import type { Title, TitleKind } from "./types";

export type AccessFilter = "any" | "included" | "free" | "rent" | "buy";
export type SortKey = "popular" | "rating" | "newest" | "title";

export interface Filters {
  kind?: TitleKind;
  genres: string[];
  providers: string[];
  yearFrom?: number;
  yearTo?: number;
  minRating?: number;
  language?: string;
  access: AccessFilter;
  maxRuntime?: number;
  sort: SortKey;
}

export type Params = Record<string, string | string[] | undefined>;

/** A repeated parameter arrives as an array; the first value wins. */
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const many = (v: string | string[] | undefined) => (one(v)?.split(",") ?? []).filter(Boolean);
const num = (v: string | string[] | undefined) => {
  const n = Number(one(v));
  return one(v) && Number.isFinite(n) ? n : undefined;
};
const pick = <T extends string>(v: string | undefined, allowed: readonly T[], fallback: T) =>
  allowed.includes(v as T) ? (v as T) : fallback;

/** Filters live in the URL, so every filtered view can be shared and restored. */
export function parseFilters(params: Params): Filters {
  const kind = one(params.kind);
  return {
    kind: kind === "movie" || kind === "tv" ? kind : undefined,
    genres: many(params.genre),
    providers: many(params.service),
    yearFrom: num(params.from),
    yearTo: num(params.to),
    minRating: num(params.rating),
    language: one(params.lang),
    access: pick(one(params.access), ["any", "included", "free", "rent", "buy"] as const, "any"),
    maxRuntime: num(params.runtime),
    sort: pick(one(params.sort), ["popular", "rating", "newest", "title"] as const, "popular"),
  };
}

export function matchesFilters(title: Title, f: Filters, services: string[]) {
  if (f.kind && title.kind !== f.kind) return false;
  if (f.genres.length && !f.genres.every((g) => title.genres.includes(g))) return false;
  if (f.providers.length && !title.offers.some((o) => f.providers.includes(o.providerId))) return false;
  if (f.yearFrom && (title.year ?? 0) < f.yearFrom) return false;
  if (f.yearTo && (title.year ?? 9999) > f.yearTo) return false;
  if (f.minRating && (title.rating ?? 0) < f.minRating) return false;
  if (f.language && title.language !== f.language) return false;
  if (f.maxRuntime && (title.runtime === null || title.runtime > f.maxRuntime)) return false;
  switch (f.access) {
    case "included":
      return accessFor(title, services).watchable;
    case "free":
      return title.offers.some((o) => o.type === "free" || o.type === "ads");
    case "rent":
    case "buy":
      return title.offers.some((o) => o.type === f.access);
    default:
      return true;
  }
}

export function sortTitles(titles: Title[], sort: SortKey) {
  const by: Record<SortKey, (a: Title, b: Title) => number> = {
    popular: (a, b) => b.popularity - a.popularity,
    rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
    newest: (a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""),
    title: (a, b) => a.name.localeCompare(b.name),
  };
  return [...titles].sort(by[sort]);
}
