import type { Title } from "./types";

/** The part of a title that cards need. Keeps cast lists and keywords out of page payloads. */
export type CardTitle = Pick<
  Title,
  "id" | "source" | "kind" | "name" | "year" | "releaseDate" | "synopsis" | "genres" | "runtime" | "rating" | "certification" | "youtubeId" | "art" | "offers" | "language"
> & { seasons: number };

export const toCard = (t: Title): CardTitle => ({
  id: t.id, source: t.source, kind: t.kind, name: t.name, year: t.year, releaseDate: t.releaseDate,
  synopsis: t.synopsis.length > 260 ? `${t.synopsis.slice(0, 257).trimEnd()}...` : t.synopsis,
  genres: t.genres, runtime: t.runtime, rating: t.rating, certification: t.certification, youtubeId: t.youtubeId,
  art: t.art, offers: t.offers.map(({ url: _url, ...o }) => o), language: t.language, seasons: t.seasons.length,
});

export const isUpcoming = (t: Pick<Title, "releaseDate">) =>
  Boolean(t.releaseDate && t.releaseDate > new Date().toISOString().slice(0, 10));
