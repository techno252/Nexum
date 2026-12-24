/**
 * Nexum's internal content format. Every metadata source normalises into these
 * shapes, so nothing outside `server/catalog` knows where a title came from.
 */
export type TitleKind = "movie" | "tv";

/** `tmdb`: live metadata. `open`: real, openly licensed films. `sample`: fictional demo data. */
export type TitleSource = "tmdb" | "open" | "sample";

export type OfferType = "subscription" | "free" | "ads" | "rent" | "buy";

/** 0 = everyone, 1 = 7+, 2 = 13+, 3 = 16+, 4 = 18+ */
export type Maturity = 0 | 1 | 2 | 3 | 4;

export interface Offer {
  providerId: string;
  type: OfferType;
  price?: number;
  currency?: string;
  /** Title-level page published by the metadata source, when there is one. */
  url?: string;
  /** ISO dates. Only set when the source actually publishes them. */
  addedOn?: string;
  leavesOn?: string;
}

export interface Person {
  name: string;
  role: string;
  image?: string;
}

export interface Season {
  number: number;
  name: string;
  episodeCount: number;
}

export interface Episode {
  season: number;
  number: number;
  name: string;
  synopsis: string;
  airDate: string | null;
  runtime: number | null;
}

export interface Artwork {
  poster: string | null;
  backdrop: string | null;
  /** Ambient colour used to light the page around the artwork. */
  tint: string;
  /** Set when the artwork has no title printed on it, so the UI must letter it. */
  lettering?: "wide" | "tall" | "serif";
}

export interface Title {
  id: string;
  source: TitleSource;
  kind: TitleKind;
  name: string;
  year: number | null;
  releaseDate: string | null;
  synopsis: string;
  genres: string[];
  runtime: number | null;
  /** 0–10 */
  rating: number | null;
  votes: number;
  popularity: number;
  maturity: Maturity;
  certification: string | null;
  language: string;
  cast: Person[];
  /** Directors for movies, creators for shows. */
  makers: string[];
  collection: { id: string; name: string } | null;
  keywords: string[];
  /** YouTube key for the trailer. */
  trailer: string | null;
  /** YouTube key for the full title, when officially published there. */
  youtubeId: string | null;
  seasons: Season[];
  art: Artwork;
  offers: Offer[];
}

export interface CollectionRef {
  id: string;
  name: string;
  count?: number;
}

export interface PersonRef {
  name: string;
  image?: string;
  knownFor: string;
}

export interface SearchResults {
  titles: Title[];
  people: PersonRef[];
  collections: CollectionRef[];
}

export interface Progress {
  titleId: string;
  season: number;
  episode: number;
  positionSec: number;
  durationSec: number;
  completed: boolean;
  providerId: string;
  /** `player`: measured by our embedded player. `manual`: reported by the user. */
  source: "player" | "manual";
  updatedAt: string;
}

export type SubscriptionStatus = "active" | "paused" | "cancelled" | "expired";

export interface Subscription {
  id: string;
  providerId: string;
  plan: string | null;
  priceCents: number | null;
  currency: string;
  cycle: "monthly" | "yearly";
  renewsOn: string | null;
  endsOn: string | null;
  status: SubscriptionStatus;
}
