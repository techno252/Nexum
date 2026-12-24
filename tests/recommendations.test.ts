import { describe, expect, it } from "vitest";
import { buildTaste, rank, scoreTitle } from "@/server/recommendations/engine";
import { toSubscription, valueOf } from "@/server/subscriptions";
import { makeTitle } from "./make-title";

const space = (id: string) => makeTitle({ id, genres: ["Science Fiction"], keywords: ["space"], offers: [{ providerId: "prime-video", type: "subscription" }] });
const scary = (id: string) => makeTitle({ id, genres: ["Horror"], keywords: ["ghosts"], offers: [{ providerId: "prime-video", type: "subscription" }] });

describe("recommendations", () => {
  it("ranks what the viewer likes above what they dislike", () => {
    const taste = buildTaste([{ title: space("1"), weight: 3 }, { title: scary("2"), weight: -3 }], [], "en");
    expect(scoreTitle(space("3"), taste, ["prime-video"])).toBeGreaterThan(scoreTitle(scary("4"), taste, ["prime-video"]));
  });
  it("prefers the same title when the viewer can already watch it", () => {
    const taste = buildTaste([], ["Drama"], "en");
    expect(scoreTitle(space("1"), taste, ["prime-video"])).toBeGreaterThan(scoreTitle(space("1"), taste, []));
  });
  it("still works for someone with no history", () => {
    const all = [space("1"), scary("2"), space("3")];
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
