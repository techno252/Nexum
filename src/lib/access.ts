import type { Offer, Title } from "./types";

export type AccessState = "included" | "free" | "rent" | "buy" | "subscribe" | "none";

export interface Access {
  state: AccessState;
  /** The offer Nexum would pick for this viewer. */
  best: Offer | null;
  /** True when it costs nothing beyond what the viewer already pays. */
  watchable: boolean;
  included: Offer[];
}

const RANK: Record<AccessState, number> = { included: 0, free: 1, rent: 2, buy: 3, subscribe: 4, none: 5 };

function stateOf(offer: Offer, services: string[]): AccessState {
  if (offer.type === "free" || offer.type === "ads") return "free";
  if (offer.type === "subscription") return services.includes(offer.providerId) ? "included" : "subscribe";
  return offer.type;
}

/** Orders every way to watch a title from best to worst for this viewer. */
export function rankOffers(offers: Offer[], services: string[]) {
  return offers
    .map((offer) => ({ offer, state: stateOf(offer, services) }))
    .sort((a, b) => {
      if (RANK[a.state] !== RANK[b.state]) return RANK[a.state] - RANK[b.state];
      // Free without ads beats free with ads.
      if (a.offer.type !== b.offer.type) return a.offer.type === "ads" ? 1 : -1;
      if (a.offer.price !== b.offer.price) return (a.offer.price ?? Infinity) - (b.offer.price ?? Infinity);
      // `services` is ordered by how much the viewer uses each one.
      return services.indexOf(a.offer.providerId) - services.indexOf(b.offer.providerId);
    });
}

export function accessFor(title: Pick<Title, "offers">, services: string[]): Access {
  const ranked = rankOffers(title.offers, services);
  const best = ranked[0];
  return {
    state: best?.state ?? "none",
    best: best?.offer ?? null,
    watchable: best?.state === "included" || best?.state === "free",
    included: ranked.filter((r) => r.state === "included").map((r) => r.offer),
  };
}
