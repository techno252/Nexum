import { describe, expect, it } from "vitest";
import { accessFor, rankOffers } from "@/lib/access";
import type { Offer } from "@/lib/types";

const sub = (providerId: string): Offer => ({ providerId, type: "subscription" });

describe("accessFor", () => {
  it("prefers a subscription the viewer has over everything else", () => {
    const offers: Offer[] = [{ providerId: "tubi", type: "ads" }, { providerId: "apple-tv", type: "rent", price: 1 }, sub("hulu"), sub("max")];
    expect(accessFor({ offers }, ["max"])).toMatchObject({ state: "included", watchable: true, best: { providerId: "max" } });
  });
  it("breaks ties between included services by how much each is used", () => {
    expect(accessFor({ offers: [sub("netflix"), sub("max")] }, ["max", "netflix"]).best?.providerId).toBe("max");
  });
  it("never calls a title watchable when it needs another subscription", () => {
    expect(accessFor({ offers: [sub("hulu")] }, ["max"])).toMatchObject({ state: "subscribe", watchable: false });
  });
  it("orders free before ads, and rentals by price", () => {
    const offers: Offer[] = [
      { providerId: "a", type: "rent", price: 5.99 }, { providerId: "b", type: "rent", price: 3.99 },
      { providerId: "c", type: "ads" }, { providerId: "d", type: "free" },
    ];
    expect(rankOffers(offers, []).map((r) => r.offer.providerId)).toEqual(["d", "c", "b", "a"]);
  });
  it("handles a title nobody streams", () => {
    expect(accessFor({ offers: [] }, ["max"])).toEqual({ state: "none", best: null, watchable: false, included: [] });
  });
});
