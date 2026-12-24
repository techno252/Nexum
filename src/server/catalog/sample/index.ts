import { matchesFilters, sortTitles } from "@/lib/filters";
import type { Episode, Offer, Title } from "@/lib/types";
import { hash, uniqueBy } from "@/lib/utils";
import { artwork } from "../../art";
import type { CatalogSource } from "../source";
import { EPISODE_NAMES, SAMPLE_ROWS, type SampleRow } from "./data";

export const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const CERTS = { movie: ["G", "PG", "PG-13", "R", "R"], tv: ["TV-G", "TV-PG", "TV-14", "TV-MA", "TV-MA"] };

export function parseOffer(token: string): Offer {
  const [, providerId, op = "", value = ""] = /^([a-z-]+?)(\$\$|\$|\+|!|\*)?([\d.]*)$/.exec(token)!;
  const currency = "USD";
  switch (op) {
    case "$": return { providerId, type: "rent", price: Number(value), currency };
    case "$$": return { providerId, type: "buy", price: Number(value), currency };
    case "*": return { providerId, type: "ads" };
    case "+": return { providerId, type: "subscription", addedOn: day(-Number(value)) };
    case "!": return { providerId, type: "subscription", leavesOn: day(Number(value)) };
    default: return { providerId, type: "subscription" };
  }
}

function toTitle(row: SampleRow): Title {
  const id = `sample-${slug(row.name)}`;
  const releaseDate =
    typeof row.when === "string"
      ? day(Number(row.when))
      : `${row.when}-${String((hash(id) % 12) + 1).padStart(2, "0")}-15`;
  const { length } = row;
  const roles = ["Lead", "Supporting", "Supporting"];
  return {
    id,
    source: "sample",
    kind: row.kind,
    name: row.name,
    year: Number(releaseDate.slice(0, 4)),
    releaseDate,
    synopsis: row.text,
    genres: row.genres.split(","),
    runtime: typeof length === "number" ? length : 35 + (hash(id) % 25),
    rating: row.rating,
    votes: row.rating ? Math.round(row.popularity ** 2 * 1.7) : 0,
    popularity: row.popularity,
    maturity: row.age,
    certification: CERTS[row.kind][row.age],
    language: row.lang ?? "en",
    cast: row.cast.split(",").map((name, i) => ({ name, role: roles[i] })),
    makers: [row.by],
    collection: row.saga ? { id: `sample-${slug(row.saga)}`, name: row.saga } : null,
    keywords: row.tags.split(","),
    trailer: null,
    youtubeId: null,
    seasons: Array.isArray(length)
      ? length.map((episodeCount, i) => ({ number: i + 1, name: `Season ${i + 1}`, episodeCount }))
      : [],
    art: artwork(id, row.look),
    offers: row.offers.split(" ").filter(Boolean).map(parseOffer),
  };
}

/** Shared behaviour for libraries small enough to hold in memory. */
export function memorySource(
  id: "sample" | "open",
  load: () => Title[],
): CatalogSource {
  const today = () => day(0);
  const released = () => load().filter((t) => !t.releaseDate || t.releaseDate <= today());

  return {
    id,
    features: { leavingDates: true, prices: true },
    owns: (titleId) => titleId.startsWith(`${id}-`),
    getMany: async (ids) => load().filter((t) => ids.includes(t.id)),

    async getEpisodes(title, season) {
      const info = title.seasons.find((s) => s.number === season);
      if (!info) return [];
      const start = hash(title.id) + season * 7;
      const first = Date.parse(title.releaseDate ?? today()) + (season - 1) * 364 * 86_400_000;
      return Array.from({ length: info.episodeCount }, (_, i): Episode => ({
        season,
        number: i + 1,
        name: EPISODE_NAMES[(start + i * 5) % EPISODE_NAMES.length],
        synopsis: "",
        airDate: new Date(first + i * 7 * 86_400_000).toISOString().slice(0, 10),
        runtime: title.runtime,
      }));
    },

    async list(name) {
      const all = released();
      const offer = (t: Title, key: "addedOn" | "leavesOn") =>
        t.offers.map((o) => o[key]).filter(Boolean).sort()[0] ?? "";
      switch (name) {
        case "trending": return sortTitles(all, "popular").slice(0, 20);
        case "popular":
          return sortTitles(all.filter((t) => t.releaseDate! >= day(-120)), "popular");
        case "recent":
          return all.filter((t) => offer(t, "addedOn")).sort((a, b) => offer(b, "addedOn").localeCompare(offer(a, "addedOn")));
        case "leaving":
          return all.filter((t) => offer(t, "leavesOn")).sort((a, b) => offer(a, "leavesOn").localeCompare(offer(b, "leavesOn")));
        case "upcoming":
          return load().filter((t) => t.releaseDate! > today()).sort((a, b) => a.releaseDate!.localeCompare(b.releaseDate!));
        case "top-rated": return sortTitles(all, "rating");
      }
    },

    async discover(filters, services, _region, page) {
      const size = 24;
      const hits = sortTitles(released().filter((t) => matchesFilters(t, filters, services)), filters.sort);
      return { titles: hits.slice((page - 1) * size, page * size), hasMore: hits.length > page * size };
    },

    async search(query) {
      const words = query.toLowerCase().split(/\s+/).filter(Boolean);
      const has = (text: string) => words.every((w) => text.toLowerCase().includes(w));
      const score = (t: Title) => {
        if (has(t.name)) return t.name.toLowerCase().startsWith(query.toLowerCase()) ? 6 : 5;
        if (t.collection && has(t.collection.name)) return 4;
        if ([...t.cast.map((c) => c.name), ...t.makers].some(has)) return 3;
        if (t.genres.some(has)) return 2;
        return has([...t.keywords, ...t.genres, t.synopsis].join(" ")) ? 1 : 0;
      };
      const all = load();
      const people = uniqueBy(
        all.flatMap((t) => [
          ...t.makers.map((name) => ({ name, knownFor: "Director" })),
          ...t.cast.map(({ name }) => ({ name, knownFor: "Actor" })),
        ]).filter((p) => has(p.name)),
        (p) => p.name,
      );
      const inSagas = all.filter((t) => t.collection && has(t.collection.name));
      return {
        titles: all
          .map((t) => ({ t, s: score(t) }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s || b.t.popularity - a.t.popularity)
          .map((x) => x.t),
        people,
        collections: uniqueBy(inSagas.map((t) => t.collection!), (c) => c.id).map((c) => ({
          ...c,
          count: all.filter((t) => t.collection?.id === c.id).length,
        })),
      };
    },

    async similar(title) {
      const score = (t: Title) =>
        t.genres.filter((g) => title.genres.includes(g)).length * 2 +
        t.keywords.filter((k) => title.keywords.includes(k)).length * 2 +
        (t.kind === title.kind ? 0.5 : 0) + t.popularity / 200;
      return released()
        .filter((t) => t.id !== title.id && t.genres.some((g) => title.genres.includes(g)))
        .sort((a, b) => score(b) - score(a))
        .slice(0, 14);
    },

    async collection(collectionId) {
      const members = load().filter((t) => t.collection?.id === collectionId);
      if (!members.length) return null;
      return {
        name: members[0].collection!.name,
        titles: members.sort((a, b) => a.releaseDate!.localeCompare(b.releaseDate!)),
      };
    },
  };
}

// Dates are relative to today, so rebuild once a day rather than once per process.
let cached: { on: string; titles: Title[] } | null = null;
export const sampleSource = memorySource("sample", () => {
  if (cached?.on !== day(0)) cached = { on: day(0), titles: SAMPLE_ROWS.map(toTitle) };
  return cached.titles;
});
