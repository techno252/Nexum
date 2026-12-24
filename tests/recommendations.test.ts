import { describe, expect, it } from "vitest";
import { sampleSource } from "@/server/catalog/sample";
import { buildTaste, rank, scoreTitle } from "@/server/recommendations/engine";
import { toSubscription, valueOf } from "@/server/subscriptions";

const all = await sampleSource.list("top-rated", "US");
const find = (name: string) => all.find((t) => t.name === name)!;

describe("recommendations", () => {
  it("ranks what the viewer likes above what they dislike", () => {
    const taste = buildTaste([{ title: find("Salt Meridian"), weight: 3 }, { title: find("Hollowmere"), weight: -3 }], [], "en");
    expect(scoreTitle(find("Perihelion"), taste, ["prime-video"])).toBeGreaterThan(scoreTitle(find("Moth Season"), taste, ["prime-video"]));
  });
  it("prefers the same title when the viewer can already watch it", () => {
    const taste = buildTaste([], ["Drama"], "en");
    const t = find("Glass Harvest");
    expect(scoreTitle(t, taste, ["hulu"])).toBeGreaterThan(scoreTitle(t, taste, []));
  });
  it("still works for someone with no history", () => {
    expect(rank(all, buildTaste([], [], "en"), []).length).toBe(all.length);
  });
});

describe("subscriptions", () => {
  const row = { id: "1", userId: "u", providerId: "netflix", plan: null, priceCents: 1500, currency: "USD", cycle: "monthly" as const, renewsOn: null, endsOn: null, status: "active" as const, createdAt: new Date() };
  it("expires a cancelled plan only after its last day", () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(toSubscription({ ...row, status: "cancelled", endsOn: today }).status).toBe("cancelled");
    expect(toSubscription({ ...row, status: "cancelled", endsOn: "2020-01-01" }).status).toBe("expired");
  });
  it("judges value by cost per hour, and gives new plans time", () => {
    const s = toSubscription(row);
    expect(valueOf(s, 0, 60).verdict).toBe("unused");
    expect(valueOf(s, 0, 3).verdict).toBe("unknown");
    expect(valueOf(s, 3600, 60)).toMatchObject({ verdict: "low", centsPerHour: 1500 });
    expect(valueOf(s, 36_000, 60).verdict).toBe("great");
    expect(valueOf({ ...s, cycle: "yearly", priceCents: 12_000 }, 7200, 60).centsPerHour).toBe(500);
  });
});
