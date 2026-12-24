import "server-only";
import type { Filters } from "@/lib/filters";
import { matchesFilters, sortTitles } from "@/lib/filters";
import type { SearchResults, Title } from "@/lib/types";
import { uniqueBy } from "@/lib/utils";
import { db, schema } from "../db";
import { openSource } from "./open";
import type { CatalogSource, ListName } from "./source";
import { tmdbSource } from "./tmdb";
import { tmdbEnabled } from "./tmdb/client";

/** What the catalogue needs to know about whoever is asking. */
export interface Audience {
  region: string;
  maxMaturity: number;
  /** Services this viewer can watch on, most used first. */
  services: string[];
  onlyMine: boolean;
}

/** Without a TMDB token there are no sources at all, so no title can appear, not even a cached one. */
export const catalogConnected = tmdbEnabled;
const sources = (): CatalogSource[] => (catalogConnected() ? [tmdbSource, openSource] : []);

export const catalogFeatures = () => tmdbSource.features;

const everything: Filters = { genres: [], providers: [], access: "included", sort: "popular" };

/** Every title leaves the catalogue through here, so parental limits hold on every surface. */
const allowed = (titles: Title[], who: Audience) => titles.filter((t) => t.maturity <= who.maxMaturity);

const scoped = (titles: Title[], who: Audience) =>
  who.onlyMine ? titles.filter((t) => matchesFilters(t, everything, who.services)) : titles;

/** The same title can come from two sources; the first source wins and offers are combined. */
export function mergeDuplicates(titles: Title[]) {
  const byKey = new Map<string, Title>();
  for (const title of titles) {
    const key = `${title.kind}:${title.name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")}:${title.year}`;
    const existing = byKey.get(key);
    if (!existing) byKey.set(key, title);
    else if (existing.id !== title.id) {
      byKey.set(key, {
        ...existing,
        youtubeId: existing.youtubeId ?? title.youtubeId,
        offers: uniqueBy([...existing.offers, ...title.offers], (o) => `${o.providerId}:${o.type}`),
      });
    }
  }
  return [...byKey.values()];
}

/** Returns titles in the order asked for, regardless of which source each belongs to. */
export async function getTitles(ids: string[], who: Audience): Promise<Title[]> {
  const found = await Promise.all(sources().map((s) => {
    const own = ids.filter((id) => s.owns(id));
    return own.length ? s.getMany(own, who.region) : [];
  }));
  const byId = new Map(found.flat().map((t) => [t.id, t]));
  return allowed(ids.flatMap((id) => byId.get(id) ?? []), who);
}

export const getTitle = async (id: string, who: Audience) => (await getTitles([id], who))[0] ?? null;

const ownerOf = (title: Title) => sources().find((s) => s.owns(title.id))!;

export const getEpisodes = (title: Title, season: number) => ownerOf(title).getEpisodes(title, season);

export const getSimilar = async (title: Title, who: Audience) =>
  scoped(allowed(await ownerOf(title).similar(title, who.region), who), who);

export const getList = async (name: ListName, who: Audience) =>
  catalogConnected() ? scoped(allowed(await tmdbSource.list(name, who.region), who), who) : [];

export const getOpenFilms = async (who: Audience) =>
  catalogConnected() ? allowed(await openSource.list("trending", who.region), who) : [];

export async function getCollection(id: string, who: Audience) {
  const found = await sources().find((s) => s.owns(id))?.collection(id, who.region);
  return found ? { ...found, titles: allowed(found.titles, who) } : null;
}

export async function discover(filters: Filters, who: Audience, page = 1) {
  if (!catalogConnected()) return { titles: [], hasMore: false };
  const f: Filters = who.onlyMine && filters.access === "any" ? { ...filters, access: "included" } : filters;
  const [main, open] = await Promise.all([
    tmdbSource.discover(f, who.services, who.region, page),
    page === 1 ? openSource.discover(f, who.services, who.region, 1) : { titles: [] },
  ]);
  const titles = mergeDuplicates([...main.titles, ...open.titles]);
  return { titles: allowed(sortTitles(titles, f.sort), who), hasMore: main.hasMore };
}

export async function search(query: string, who: Audience): Promise<SearchResults> {
  const q = query.trim();
  if (!q || !catalogConnected()) return { titles: [], people: [], collections: [] };
  const [main, open] = await Promise.all([tmdbSource.search(q, who.region), openSource.search(q, who.region)]);
  return {
    titles: scoped(allowed(mergeDuplicates([...main.titles, ...open.titles]), who), who),
    people: uniqueBy([...main.people, ...open.people], (p) => p.name),
    collections: [...main.collections, ...open.collections],
  };
}

/** Viewer data references `titles`, so in-memory titles are saved the first time someone uses one. */
export async function ensureSaved(title: Title) {
  if (title.source === "tmdb") return;
  const { offers: _offers, ...data } = title;
  const row = { source: title.source, kind: title.kind, name: title.name, year: title.year, rating: title.rating, data };
  await db.insert(schema.titles).values({ id: title.id, ...row }).onConflictDoUpdate({ target: schema.titles.id, set: row });
}
