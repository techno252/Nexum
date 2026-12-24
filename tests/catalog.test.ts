import { afterEach, describe, expect, it, vi } from "vitest";
import { matchesFilters, parseFilters } from "@/lib/filters";
import { safePath } from "@/lib/utils";
import { PROVIDERS, providersIn } from "@/providers";
import { openSource } from "@/server/catalog/open";
import { makeTitle } from "./make-title";

vi.mock("@/server/db", () => ({ db: {}, schema: {} }));
const catalog = await import("@/server/catalog");

describe("without a TMDB token", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("shows no titles anywhere", async () => {
    vi.stubEnv("TMDB_ACCESS_TOKEN", "");
    const who = { region: "CA", maxMaturity: 4, services: ["netflix"], onlyMine: false };
    expect(catalog.catalogConnected()).toBe(false);
    expect(await catalog.search("spring", who)).toEqual({ titles: [], people: [], collections: [] });
    expect((await catalog.discover(parseFilters({}), who)).titles).toEqual([]);
    for (const list of ["trending", "popular", "recent", "upcoming", "leaving", "top-rated"] as const) expect(await catalog.getList(list, who)).toEqual([]);
    expect(await catalog.getOpenFilms(who)).toEqual([]);
    expect(await catalog.getTitles(["open-spring", "tmdb-movie-1"], who)).toEqual([]);
    expect(await catalog.getCollection("open-blender-open-movies", who)).toBeNull();
  });
});

describe("open film search", () => {
  it.each([
    ["title", "big buck", "Big Buck Bunny"], ["director", "colin levy", "Sintel"], ["genre", "horror", "Sprite Fright"], ["franchise", "blender open", "Spring"],
  ])("finds by %s", async (_kind, query, expected) => {
    expect((await openSource.search(query, "US")).titles.map((t) => t.name)).toContain(expected);
  });
  it("puts title matches first", async () => {
    expect((await openSource.search("Spr", "US")).titles[0].name).toMatch(/^Spr/);
  });
});

describe("filters", () => {
  it("combines several filters", () => {
    const f = parseFilters({ kind: "tv", genre: "Drama", service: "netflix", rating: "8", lang: "ko" });
    const match = makeTitle({ kind: "tv", genres: ["Drama"], rating: 8.4, language: "ko", offers: [{ providerId: "netflix", type: "subscription" }] });
    expect(matchesFilters(match, f, [])).toBe(true);
    for (const wrong of [{ kind: "movie" as const }, { genres: ["Comedy"] }, { rating: 7.9 }, { language: "en" }, { offers: [] }]) expect(matchesFilters({ ...match, ...wrong }, f, [])).toBe(false);
  });
  it("treats included as subscribed or free", () => {
    const included = (providerId: string, type: "subscription" | "ads" | "rent") => matchesFilters(makeTitle({ offers: [{ providerId, type }] }), parseFilters({ access: "included" }), ["crunchyroll"]);
    expect([included("crunchyroll", "subscription"), included("tubi", "ads"), included("netflix", "subscription"), included("crunchyroll", "rent")]).toEqual([true, true, false, false]);
  });
  it("ignores junk in the address bar", () => {
    expect(parseFilters({ kind: "podcast", rating: "abc", access: "stolen", sort: "?" })).toMatchObject({ kind: undefined, minRating: undefined, access: "any", sort: "popular" });
  });
  it("hides titles of unknown length when a length is set", () => {
    expect(matchesFilters(makeTitle({ runtime: null }), parseFilters({ runtime: "90" }), [])).toBe(false);
  });
});

describe("providers", () => {
  it("offers HBO Max outside Canada only", () => {
    const has = (region: string) => providersIn(region).some((p) => p.id === "max");
    expect([has("CA"), has("US"), has("FR")]).toEqual([false, true, true]);
  });
  it("offers an embedded player only where the capability says so", () => {
    for (const p of PROVIDERS) expect(Boolean(p.embed), p.name).toBe(p.capabilities.playback === "native");
  });
  it("links over https and escapes titles", () => {
    for (const p of PROVIDERS) {
      const { url } = p.deepLink({ name: "A&B / C?", youtubeId: null });
      expect(new URL(url).protocol).toBe("https:");
      expect(url).not.toContain("A&B");
    }
  });
});

describe("safePath", () => {
  it("keeps paths inside Nexum", () => expect(safePath("/party/abc?x=1")).toBe("/party/abc?x=1"));
  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "/sign-in", "", undefined])("rejects %s", (p) => expect(safePath(p)).toBe("/"));
});
