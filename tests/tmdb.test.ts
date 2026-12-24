import { describe, expect, it } from "vitest";
import { matchProvider, providersIn } from "@/providers";
import { normalizeGenres, normalizeOffers, normalizeTitle, toMaturity, type TmdbDetails } from "@/server/catalog/tmdb/normalize";

const entry = (provider_name: string) => ({ provider_id: 0, provider_name });

describe("provider names from TMDB", () => {
  it.each([
    ["Netflix", "netflix"], ["Netflix Standard with Ads", "netflix"], ["Amazon Prime Video", "prime-video"], ["Amazon Video", "prime-video"],
    ["Disney Plus", "disney-plus"], ["HBO Max", "max"], ["Max", "max"], ["Apple TV+", "apple-tv"], ["Apple TV", "apple-tv"],
    ["Paramount Plus Premium", "paramount-plus"], ["Peacock Premium Plus", "peacock"], ["YouTube", "youtube"], ["Tubi TV", "tubi"], ["Crave", "crave"],
  ])("%s is %s", (name, id) => expect(matchProvider(name)?.id).toBe(id));
  it.each(["HBO Max Amazon Channel", "Paramount+ Roku Premium Channel", "YouTube Premium", "Cinemax", "Crave Amazon Channel", "Unknown"])("does not claim %s", (name) => expect(matchProvider(name)).toBeUndefined());
});

it("offers Crave only in Canada", () => {
  const has = (region: string) => providersIn(region).some((p) => p.id === "crave");
  expect([has("CA"), has("US")]).toEqual([true, false]);
});

describe("normalizeOffers", () => {
  it("merges plan tiers and counts a paid service's ad tier as a subscription", () => {
    expect(normalizeOffers({ flatrate: [entry("Netflix")], ads: [entry("Netflix Standard with Ads"), entry("Tubi TV")] })
      .map((o) => [o.providerId, o.type])).toEqual([["netflix", "subscription"], ["tubi", "ads"]]);
  });
  it("returns nothing for a region without data", () => expect(normalizeOffers(undefined)).toEqual([]));
});

describe("normalizeTitle", () => {
  const show: TmdbDetails = {
    id: 7, name: "Show", overview: "", first_air_date: "2020-02-01", genres: [{ id: 10765, name: "Sci-Fi & Fantasy" }],
    vote_average: 8.26, vote_count: 10, popularity: 1, original_language: "en", poster_path: "/p.jpg", backdrop_path: null,
    created_by: [{ name: "Ana" }],
    seasons: [{ season_number: 0, name: "Specials", episode_count: 3 }, { season_number: 1, name: "Season 1", episode_count: 8 }],
    content_ratings: { results: [{ iso_3166_1: "US", rating: "TV-14" }] },
    videos: { results: [{ site: "Vimeo", type: "Trailer", key: "no" }, { site: "YouTube", type: "Teaser", key: "no" }, { site: "YouTube", type: "Trailer", key: "yes" }] },
  };
  it("maps a show into the shared shape", () => {
    expect(normalizeTitle("tv", show)).toMatchObject({
      id: "tmdb-tv-7", year: 2020, rating: 8.3, genres: ["Science Fiction", "Fantasy"], makers: ["Ana"], maturity: 2, trailer: "yes",
      seasons: [{ number: 1, name: "Season 1", episodeCount: 8 }], art: { poster: "https://image.tmdb.org/t/p/w500/p.jpg", backdrop: null },
    });
  });
  it("shows no rating when nobody has voted", () => expect(normalizeTitle("tv", { ...show, vote_count: 0 }).rating).toBeNull());
  it("treats unrated titles as adult", () => {
    expect(toMaturity(null)).toBe(4);
    expect(toMaturity("NR")).toBe(4);
  });
  it("keeps one genre vocabulary", () => expect(normalizeGenres(["Kids", "Action & Adventure", "Comedy", "Action"])).toEqual(["Family", "Action", "Adventure", "Comedy"]));
});
