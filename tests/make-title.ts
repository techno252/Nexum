import type { Title } from "@/lib/types";

/** A blank title for tests; pass only the fields the test is about. */
export const makeTitle = (over: Partial<Title> = {}): Title => ({
  id: "tmdb-movie-1", source: "tmdb", kind: "movie", name: "Test title", year: 2020, releaseDate: "2020-01-15", synopsis: "",
  genres: [], runtime: 100, rating: 7, votes: 100, popularity: 50, maturity: 2, certification: null, language: "en",
  cast: [], makers: [], collection: null, keywords: [], trailer: null, youtubeId: null, seasons: [],
  art: { poster: null, backdrop: null, tint: "#222222" }, offers: [], ...over,
});
