import type { Filters } from "@/lib/filters";
import type { Episode, SearchResults, Title } from "@/lib/types";

export type ListName = "trending" | "popular" | "recent" | "upcoming" | "leaving" | "top-rated";

/**
 * A metadata source. Implement this to plug in another licensed provider;
 * every method returns titles already normalised, with offers for `region`.
 */
export interface CatalogSource {
  id: "tmdb" | "sample" | "open";
  /** What the source can truthfully answer. The UI explains the gaps instead of guessing. */
  features: { leavingDates: boolean; prices: boolean };
  owns(id: string): boolean;
  getMany(ids: string[], region: string): Promise<Title[]>;
  getEpisodes(title: Title, season: number): Promise<Episode[]>;
  list(name: ListName, region: string): Promise<Title[]>;
  discover(filters: Filters, services: string[], region: string, page: number): Promise<{ titles: Title[]; hasMore: boolean }>;
  search(query: string, region: string): Promise<SearchResults>;
  similar(title: Title, region: string): Promise<Title[]>;
  collection(id: string, region: string): Promise<{ name: string; titles: Title[] } | null>;
}
