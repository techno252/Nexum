import { describe, expect, it } from "vitest";
import { matchesFilters, parseFilters } from "@/lib/filters";
import { safePath } from "@/lib/utils";
import { getProvider, PROVIDERS } from "@/providers";
import { openSource } from "@/server/catalog/open";
import { parseOffer, sampleSource } from "@/server/catalog/sample";
import { SAMPLE_ROWS } from "@/server/catalog/sample/data";

const browse = (params: Record<string, string>, services: string[] = []) => sampleSource.discover(parseFilters(params), services, "US", 1);

describe("sample library", () => {
  it("only refers to providers that exist, and has unique ids", async () => {
    const all = [...(await sampleSource.list("trending", "US")), ...(await sampleSource.list("upcoming", "US")), ...(await sampleSource.list("top-rated", "US"))];
    for (const t of all) for (const o of t.offers) expect(getProvider(o.providerId), `${t.name}: ${o.providerId}`).toBeDefined();
    const everything = await sampleSource.getMany(SAMPLE_ROWS.map((r) => `sample-${r.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`), "US");
    expect(new Set(everything.map((t) => t.id)).size).toBe(SAMPLE_ROWS.length);
  });
  it("parses compact offers", () => {
    expect(parseOffer("prime-video$5.99")).toMatchObject({ providerId: "prime-video", type: "rent", price: 5.99 });
    expect(parseOffer("apple-tv$$14.99")).toMatchObject({ type: "buy", price: 14.99 });
    expect(parseOffer("tubi*")).toEqual({ providerId: "tubi", type: "ads" });
    expect(parseOffer("netflix!9").leavesOn).toBeDefined();
  });
});

describe("search", () => {
  it.each([
    ["title", "vanta", "Vanta"], ["actor", "yuna seo", "Glass Harvest"], ["director", "hana morikawa", "Kitsune Protocol"],
    ["genre", "western", "Dust and Hymns"], ["franchise", "meridian saga", "Salt Meridian"],
  ])("finds by %s", async (_kind, query, expected) => {
    expect((await sampleSource.search(query, "US")).titles.map((t) => t.name)).toContain(expected);
  });
  it("puts title matches first", async () => {
    expect((await sampleSource.search("Salt", "US")).titles[0].name).toMatch(/^Salt/);
  });
});

describe("filters", () => {
  it("combines several filters", async () => {
    const { titles } = await browse({ kind: "tv", genre: "Drama", service: "netflix", rating: "8", lang: "ko" });
    expect(titles.map((t) => t.name)).toEqual(["Seoul After Hours"]);
  });
  it("treats included as subscribed or free", async () => {
    const { titles } = await browse({ access: "included" }, ["crunchyroll"]);
    for (const t of titles) expect(t.offers.some((o) => o.providerId === "crunchyroll" || o.type === "ads" || o.type === "free")).toBe(true);
    expect(titles.map((t) => t.name)).toContain("Paper Crane Squadron");
  });
  it("ignores junk in the address bar", () => {
    expect(parseFilters({ kind: "podcast", rating: "abc", access: "stolen", sort: "?" })).toMatchObject({ kind: undefined, minRating: undefined, access: "any", sort: "popular" });
  });
  it("hides titles of unknown length when a length is set", async () => {
    const [t] = await openSource.list("trending", "US");
    expect(matchesFilters({ ...t, runtime: null }, parseFilters({ runtime: "90" }), [])).toBe(false);
  });
});

describe("providers", () => {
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
