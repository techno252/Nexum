import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { matchesFilters, sortTitles, type Filters } from "@/lib/filters";
import type { Offer, OfferType, Title, TitleKind } from "@/lib/types";
import { uniqueBy } from "@/lib/utils";
import { matchProvider } from "@/providers";
import { db, schema } from "../../db";
import type { CatalogSource } from "../source";
import { mapLimit, tmdb, TmdbError } from "./client";
import { image, normalizeOffers, normalizeTitle, type TmdbDetails, type WatchRegion } from "./normalize";

type Ref = { id: number; kind: TitleKind };
type ListItem = { id: number; media_type?: string; genre_ids?: number[] };
type Page = { results: ListItem[]; total_pages: number };

const DAY = 86_400_000;
const isoDay = (offset = 0) => new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);
const refId = (r: Ref) => `tmdb-${r.kind}-${r.id}`;
const parseId = (id: string): Ref | null => {
  const m = /^tmdb-(movie|tv)-(\d+)$/.exec(id);
  return m && { kind: m[1] as TitleKind, id: Number(m[2]) };
};
const refs = (page: Page, kind?: TitleKind): Ref[] =>
  page.results.flatMap((r) => {
    const k = kind ?? r.media_type;
    return k === "movie" || k === "tv" ? [{ id: r.id, kind: k }] : [];
  });
const interleave = <T,>(a: T[], b: T[]) =>
  Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter((x) => x !== undefined) as T[];

/** Writes details plus every region TMDB returned, so one request serves all viewers for a day. */
async function refresh(ref: Ref, region: string): Promise<Title | null> {
  let details: TmdbDetails;
  try {
    details = await tmdb<TmdbDetails>(`/${ref.kind}/${ref.id}`, {
      append_to_response: `credits,videos,keywords,watch/providers,${ref.kind === "movie" ? "release_dates" : "content_ratings"}`,
    }, 0);
  } catch (error) {
    if (error instanceof TmdbError && error.status === 404) return null;
    throw error;
  }
  const data = normalizeTitle(ref.kind, details);
  const offers = normalizeOffers(details["watch/providers"]?.results[region] as WatchRegion | undefined);
  await db.transaction(async (tx) => {
    const row = { source: "tmdb", kind: data.kind, name: data.name, year: data.year, rating: data.rating, data, refreshedAt: new Date() };
    await tx.insert(schema.titles).values({ id: data.id, ...row }).onConflictDoUpdate({ target: schema.titles.id, set: row });
    // Taking the check row first serialises concurrent refreshes of the same title.
    await tx.insert(schema.availabilityChecks).values({ titleId: data.id, region })
      .onConflictDoUpdate({ target: [schema.availabilityChecks.titleId, schema.availabilityChecks.region], set: { checkedAt: sql`now()` } });
    const here = and(eq(schema.availability.titleId, data.id), eq(schema.availability.region, region));
    await tx.delete(schema.availability).where(here);
    if (offers.length) await tx.insert(schema.availability).values(offers.map((o) => ({ titleId: data.id, region, ...o })));
  });
  return { ...data, offers };
}

async function load(list: Ref[], region: string): Promise<Title[]> {
  const wanted = uniqueBy(list, refId);
  if (!wanted.length) return [];
  const ids = wanted.map(refId);
  const [rows, offerRows] = await Promise.all([
    db.select({ data: schema.titles.data, checkedAt: schema.availabilityChecks.checkedAt })
      .from(schema.titles)
      .innerJoin(schema.availabilityChecks, and(eq(schema.availabilityChecks.titleId, schema.titles.id), eq(schema.availabilityChecks.region, region)))
      .where(inArray(schema.titles.id, ids)),
    db.select().from(schema.availability).where(and(inArray(schema.availability.titleId, ids), eq(schema.availability.region, region))),
  ]);
  const offers = Map.groupBy(offerRows, (o) => o.titleId);
  const cached = new Map(rows.map((r) => [r.data.id, {
    fresh: Date.now() - r.checkedAt.getTime() < DAY,
    title: {
      ...r.data,
      offers: (offers.get(r.data.id) ?? []).map((o): Offer => ({
        providerId: o.providerId, type: o.type as OfferType, url: o.url ?? undefined,
      })),
    } satisfies Title,
  }]));
  const titles = await mapLimit(wanted, 12, async (ref) => {
    const hit = cached.get(refId(ref));
    if (hit?.fresh) return hit.title;
    try {
      return await refresh(ref, region);
    } catch (error) {
      // One bad title or a TMDB outage should not take a whole page down.
      console.error("Could not refresh", refId(ref), error);
      return hit?.title ?? null;
    }
  });
  return titles.filter((t) => t !== null);
}

/** Looks up TMDB's numeric ids for our providers by name, so no ids are hard-coded. */
async function providerIds(kind: TitleKind, region: string, wanted: string[]) {
  const { results } = await tmdb<{ results: { provider_id: number; provider_name: string }[] }>(
    `/watch/providers/${kind}`, { watch_region: region }, 86_400);
  return results.filter((p) => wanted.includes(matchProvider(p.provider_name)?.id ?? "")).map((p) => p.provider_id);
}

async function genreIds(kind: TitleKind, wanted: string[]) {
  const { genres } = await tmdb<{ genres: { id: number; name: string }[] }>(`/genre/${kind}/list`, {}, 86_400);
  const alias: Record<string, string[]> =
    kind === "tv"
      ? { Action: ["Action & Adventure"], Adventure: ["Action & Adventure"], "Science Fiction": ["Sci-Fi & Fantasy"], Fantasy: ["Sci-Fi & Fantasy"], War: ["War & Politics"], Family: ["Family", "Kids"] }
      : {};
  return wanted.map((g) => genres.find((x) => (alias[g] ?? [g]).includes(x.name))?.id);
}

async function discoverKind(kind: TitleKind, f: Filters, services: string[], region: string, page: number) {
  const genres = await genreIds(kind, f.genres);
  // For example, there is no "Horror" genre for shows. No match is the honest answer.
  if (genres.some((g) => g === undefined)) return { refs: [] as Ref[], pages: 0 };

  const included = f.access === "included";
  const chosen = f.providers.length ? (included ? f.providers.filter((p) => services.includes(p)) : f.providers) : included ? services : [];
  const withProviders = chosen.length ? await providerIds(kind, region, chosen) : [];
  if ((included || f.providers.length) && !withProviders.length) return { refs: [] as Ref[], pages: 0 };

  const date = kind === "movie" ? "primary_release_date" : "first_air_date";
  const today = isoDay();
  const until = f.yearTo ? `${f.yearTo}-12-31` : today;
  const sort = {
    popular: "popularity.desc",
    rating: "vote_average.desc",
    newest: `${date}.desc`,
    title: kind === "movie" ? "title.asc" : "name.asc",
  }[f.sort];
  const monetization = { included: "flatrate|free|ads", free: "free|ads", rent: "rent", buy: "buy", any: undefined }[f.access];
  const res = await tmdb<Page>(`/discover/${kind}`, {
    page,
    sort_by: sort,
    with_genres: genres.join(",") || undefined,
    watch_region: withProviders.length || monetization ? region : undefined,
    with_watch_providers: withProviders.join("|") || undefined,
    with_watch_monetization_types: monetization,
    [`${date}.gte`]: f.yearFrom ? `${f.yearFrom}-01-01` : undefined,
    [`${date}.lte`]: until < today ? until : today,
    "vote_average.gte": f.minRating,
    "vote_count.gte": f.sort === "rating" ? 300 : f.sort === "popular" ? undefined : 20,
    "with_runtime.lte": f.maxRuntime,
    with_original_language: f.language,
  });
  return { refs: refs(res, kind), pages: res.total_pages };
}

const both = async (movie: Promise<Page>, tv: Promise<Page>) => {
  const [m, t] = await Promise.all([movie, tv]);
  return interleave(refs(m, "movie").slice(0, 12), refs(t, "tv").slice(0, 12));
};

export const tmdbSource: CatalogSource = {
  id: "tmdb",
  // TMDB's watch data (from JustWatch) has neither prices nor leaving dates.
  features: { leavingDates: false, prices: false },
  owns: (id) => id.startsWith("tmdb-"),
  getMany: (ids, region) => load(ids.map(parseId).filter((r) => r !== null), region),

  async getEpisodes(title, season) {
    const ref = parseId(title.id);
    if (!ref || ref.kind !== "tv") return [];
    const where = and(eq(schema.episodes.titleId, title.id), eq(schema.episodes.season, season));
    const cached = await db.select().from(schema.episodes).where(where).orderBy(schema.episodes.number);
    if (cached.length && Date.now() - cached[0].refreshedAt.getTime() < DAY) return cached;
    const res = await tmdb<{ episodes: { episode_number: number; name: string; overview: string; air_date: string | null; runtime: number | null }[] }>(
      `/tv/${ref.id}/season/${season}`);
    const rows = res.episodes.map((e) => ({
      titleId: title.id, season, number: e.episode_number, name: e.name, synopsis: e.overview,
      airDate: e.air_date || null, runtime: e.runtime,
    }));
    if (rows.length) {
      await db.insert(schema.episodes).values(rows).onConflictDoUpdate({
        target: [schema.episodes.titleId, schema.episodes.season, schema.episodes.number],
        set: { name: sql`excluded.name`, synopsis: sql`excluded.synopsis`, airDate: sql`excluded.air_date`, runtime: sql`excluded.runtime`, refreshedAt: sql`now()` },
      });
    }
    return rows;
  },

  async list(name, region) {
    const window = (from: number, to: number) => ({
      movie: { "primary_release_date.gte": isoDay(from), "primary_release_date.lte": isoDay(to) },
      tv: { "first_air_date.gte": isoDay(from), "first_air_date.lte": isoDay(to) },
    });
    switch (name) {
      case "trending":
        return load(refs(await tmdb<Page>("/trending/all/week")), region);
      case "popular":
        return load(await both(tmdb("/movie/popular", { region }), tmdb("/tv/popular")), region);
      case "recent": {
        // New releases that already stream; TMDB does not say when a service added a title.
        const w = window(-120, 0);
        const streaming = { watch_region: region, with_watch_monetization_types: "flatrate", sort_by: "popularity.desc" };
        return load(await both(tmdb("/discover/movie", { ...w.movie, ...streaming }), tmdb("/discover/tv", { ...w.tv, ...streaming })), region);
      }
      case "upcoming": {
        const w = window(1, 90);
        const sort = { sort_by: "popularity.desc" };
        const titles = await load(await both(tmdb("/discover/movie", { ...w.movie, ...sort, region }), tmdb("/discover/tv", { ...w.tv, ...sort })), region);
        return titles.filter((t) => t.releaseDate && t.releaseDate > isoDay()).sort((a, b) => a.releaseDate!.localeCompare(b.releaseDate!));
      }
      case "top-rated":
        return load(await both(tmdb("/movie/top_rated"), tmdb("/tv/top_rated")), region);
      case "leaving":
        return [];
    }
  },

  async discover(filters, services, region, page) {
    const kinds: TitleKind[] = filters.kind ? [filters.kind] : ["movie", "tv"];
    const results = await Promise.all(kinds.map((k) => discoverKind(k, filters, services, region, page)));
    const titles = await load(results.reduce<Ref[]>((acc, r) => interleave(acc, r.refs), []), region);
    return {
      // Recheck locally: TMDB combines provider and offer type across a title, not per offer.
      titles: sortTitles(titles.filter((t) => matchesFilters(t, filters, services)), filters.sort),
      hasMore: results.some((r) => r.pages > page),
    };
  },

  async search(query, region) {
    type Multi = { results: (ListItem & { name?: string; profile_path?: string | null; known_for_department?: string })[] };
    const [multi, sagas, genreHit] = await Promise.all([
      tmdb<Multi>("/search/multi", { query, include_adult: "false" }),
      tmdb<{ results: { id: number; name: string }[] }>("/search/collection", { query }),
      genreIds("movie", [query.replace(/\b\w/g, (c) => c.toUpperCase())]),
    ]);
    const people = multi.results.filter((r) => r.media_type === "person");
    const credits = people[0]
      ? await tmdb<{ cast: (ListItem & { popularity: number })[]; crew: (ListItem & { popularity: number; job: string })[] }>(`/person/${people[0].id}/combined_credits`)
      : { cast: [], crew: [] };
    const work = [...credits.cast, ...credits.crew.filter((c) => c.job === "Director")]
      .sort((a, b) => b.popularity - a.popularity).slice(0, 20);
    const byGenre = genreHit[0] ? await tmdb<Page>("/discover/movie", { with_genres: genreHit[0] }) : null;
    return {
      titles: await load([
        ...refs({ results: multi.results, total_pages: 1 }),
        ...refs({ results: work, total_pages: 1 }),
        ...(byGenre ? refs(byGenre, "movie") : []),
      ].slice(0, 40), region),
      people: people.slice(0, 6).map((p) => ({
        name: p.name ?? "", image: image(p.profile_path, "w185") ?? undefined, knownFor: p.known_for_department ?? "",
      })),
      // TMDB matches collections very loosely ("dune" finds The Princess Diaries), so check the name.
      collections: sagas.results
        .filter((c) => query.toLowerCase().split(/\s+/).every((word) => c.name.toLowerCase().includes(word)))
        .slice(0, 6).map((c) => ({ id: `tmdb-${c.id}`, name: c.name })),
    };
  },

  async similar(title, region) {
    const ref = parseId(title.id)!;
    return load(refs(await tmdb<Page>(`/${ref.kind}/${ref.id}/recommendations`), ref.kind).slice(0, 14), region);
  },

  async collection(id, region) {
    try {
      const res = await tmdb<{ name: string; parts: ListItem[] }>(`/collection/${Number(id.slice(5))}`);
      const titles = await load(refs({ results: res.parts, total_pages: 1 }, "movie"), region);
      return { name: res.name, titles: titles.sort((a, b) => (a.releaseDate ?? "9").localeCompare(b.releaseDate ?? "9")) };
    } catch (error) {
      if (error instanceof TmdbError && error.status === 404) return null;
      throw error;
    }
  },
};
