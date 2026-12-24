import type { Maturity, Offer, OfferType, Title, TitleKind } from "@/lib/types";
import { hash, uniqueBy } from "@/lib/utils";
import { matchProvider } from "@/providers";

/* Only the parts of TMDB's responses that Nexum reads. */
interface WatchEntry { provider_id: number; provider_name: string }
export interface WatchRegion {
  link?: string;
  flatrate?: WatchEntry[]; free?: WatchEntry[]; ads?: WatchEntry[]; rent?: WatchEntry[]; buy?: WatchEntry[];
}
export interface TmdbDetails {
  id: number;
  title?: string; name?: string;
  overview: string;
  release_date?: string; first_air_date?: string;
  genres: { id: number; name: string }[];
  runtime?: number | null; episode_run_time?: number[];
  vote_average: number; vote_count: number; popularity: number;
  original_language: string;
  poster_path: string | null; backdrop_path: string | null;
  belongs_to_collection?: { id: number; name: string } | null;
  created_by?: { name: string }[];
  seasons?: { season_number: number; name: string; episode_count: number }[];
  credits?: {
    cast: { name: string; character?: string; profile_path: string | null }[];
    crew: { name: string; job: string }[];
  };
  videos?: { results: { site: string; type: string; key: string; official?: boolean }[] };
  keywords?: { keywords?: { name: string }[]; results?: { name: string }[] };
  release_dates?: { results: { iso_3166_1: string; release_dates: { certification: string }[] }[] };
  content_ratings?: { results: { iso_3166_1: string; rating: string }[] };
  "watch/providers"?: { results: Record<string, WatchRegion | undefined> };
}

const IMG = "https://image.tmdb.org/t/p";
export const image = (path: string | null | undefined, size: string) => (path ? `${IMG}/${size}${path}` : null);

/** TMDB uses combined genres for shows; Nexum keeps one vocabulary across both kinds. */
const TV_GENRES: Record<string, string[]> = {
  "Action & Adventure": ["Action", "Adventure"],
  "Sci-Fi & Fantasy": ["Science Fiction", "Fantasy"],
  "War & Politics": ["War"],
  Kids: ["Family"],
  Soap: ["Drama"],
  "TV Movie": [],
  Talk: [],
  News: ["Documentary"],
};
export const normalizeGenres = (names: string[]) => [...new Set(names.flatMap((n) => TV_GENRES[n] ?? [n]))];

const MATURITY: Record<string, Maturity> = {
  G: 0, "TV-Y": 0, "TV-G": 0, PG: 1, "TV-Y7": 1, "TV-PG": 1, "PG-13": 2, "TV-14": 2, R: 3, "TV-MA": 4, "NC-17": 4,
};

/** Unknown ratings count as adult, so parental controls fail closed. */
export const toMaturity = (certification: string | null): Maturity => MATURITY[certification ?? ""] ?? 4;

function certificationOf(d: TmdbDetails) {
  const us =
    d.release_dates?.results.find((r) => r.iso_3166_1 === "US")?.release_dates.map((r) => r.certification).find(Boolean) ??
    d.content_ratings?.results.find((r) => r.iso_3166_1 === "US")?.rating;
  return us || null;
}

const OFFER_TYPES: [keyof Omit<WatchRegion, "link">, OfferType][] = [
  ["flatrate", "subscription"], ["free", "free"], ["ads", "ads"], ["rent", "rent"], ["buy", "buy"],
];

export function normalizeOffers(region: WatchRegion | undefined): Offer[] {
  if (!region) return [];
  const offers = OFFER_TYPES.flatMap(([key, type]) =>
    (region[key] ?? []).flatMap((entry): Offer[] => {
      const provider = matchProvider(entry.provider_name);
      if (!provider) return [];
      // An ad-supported plan of a paid service ("Netflix Standard with Ads") still needs that subscription.
      const kind = provider.paid && (type === "ads" || type === "free") ? "subscription" : type;
      return [{ providerId: provider.id, type: kind, url: region.link }];
    }),
  );
  return uniqueBy(offers, (o) => `${o.providerId}:${o.type}`);
}

export function normalizeTitle(kind: TitleKind, d: TmdbDetails): Omit<Title, "offers"> {
  const date = (kind === "movie" ? d.release_date : d.first_air_date) || null;
  const certification = certificationOf(d);
  const videos = d.videos?.results.filter((v) => v.site === "YouTube" && v.type === "Trailer") ?? [];
  return {
    id: `tmdb-${kind}-${d.id}`,
    source: "tmdb",
    kind,
    name: d.title ?? d.name ?? "Untitled",
    year: date ? Number(date.slice(0, 4)) : null,
    releaseDate: date,
    synopsis: d.overview,
    genres: normalizeGenres(d.genres.map((g) => g.name)),
    runtime: d.runtime || d.episode_run_time?.[0] || null,
    rating: d.vote_count > 0 ? Math.round(d.vote_average * 10) / 10 : null,
    votes: d.vote_count,
    popularity: d.popularity,
    maturity: toMaturity(certification),
    certification,
    language: d.original_language,
    cast: (d.credits?.cast ?? []).slice(0, 16).map((c) => ({
      name: c.name,
      role: c.character ?? "",
      image: image(c.profile_path, "w185") ?? undefined,
    })),
    makers:
      kind === "movie"
        ? (d.credits?.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name)
        : (d.created_by ?? []).map((c) => c.name),
    collection: d.belongs_to_collection
      ? { id: `tmdb-${d.belongs_to_collection.id}`, name: d.belongs_to_collection.name }
      : null,
    keywords: (d.keywords?.keywords ?? d.keywords?.results ?? []).slice(0, 20).map((k) => k.name),
    trailer: (videos.find((v) => v.official) ?? videos[0])?.key ?? null,
    youtubeId: null,
    seasons: (d.seasons ?? [])
      .filter((s) => s.season_number > 0 && s.episode_count > 0)
      .map((s) => ({ number: s.season_number, name: s.name, episodeCount: s.episode_count })),
    art: {
      poster: image(d.poster_path, "w500"),
      backdrop: image(d.backdrop_path, "w1280"),
      tint: `hsl(${hash(String(d.id)) % 360} 30% 22%)`,
    },
  };
}
