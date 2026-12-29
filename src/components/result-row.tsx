"use client";

import Link from "next/link";
import { rankOffers } from "@/lib/access";
import { isUpcoming, type CardTitle } from "@/lib/card";
import { dateLabel, money } from "@/lib/format";
import { cn, uniqueBy } from "@/lib/utils";
import { providerName } from "@/providers";
import { Poster } from "./art";
import { ProviderBadge } from "./provider-badge";
import { MetaLine } from "./title-card";
import { SaveButton, WatchButton } from "./title-actions";
import { useViewer } from "./viewer-provider";

const TERMS = { included: "Included", free: "Free", rent: "Rent", buy: "Buy", subscribe: "Subscription needed", none: "" };

export function ResultRow({ title }: { title: CardTitle }) {
  const { services } = useViewer();
  const ranked = rankOffers(title.offers, services);
  const isStore = (state: string) => state === "rent" || state === "buy";
  const sells = (id: string, state: string) => ranked.some((r) => r.offer.providerId === id && r.state === state);
  // One entry per store: "Rent or buy", at the lowest price.
  const offers = uniqueBy(ranked, (o) => `${o.offer.providerId}:${isStore(o.state) ? "store" : o.state}`);
  return (
    <article className="flex gap-4 border-b py-5 sm:gap-6">
      <Link href={`/title/${title.id}`} tabIndex={-1} aria-hidden className="group w-24 shrink-0 sm:w-28"><Poster art={title.art} name={title.name} className="shadow-card ring-1 ring-white/6 transition-[translate,box-shadow] duration-300 ease-out-expo group-hover:-translate-y-0.5 group-hover:shadow-lift group-hover:ring-white/20" /></Link>
      <div className="min-w-0 flex-1">
        <h3 className="display text-lg sm:text-xl"><Link href={`/title/${title.id}`} className="decoration-white/40 underline-offset-4 hover:underline">{title.name}</Link></h3>
        <MetaLine title={title} className="mt-1.5" />
        <p className="mt-0.5 text-sm text-faint">{title.genres.join(", ")}</p>
        <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-muted">{title.synopsis}</p>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {offers.map(({ offer, state }) => {
            const lit = state === "included" || state === "free";
            return (
              <li key={`${offer.providerId}-${state}`} className={cn("flex items-center gap-2 font-medium", lit ? "text-lit" : "text-muted")}>
                <ProviderBadge id={offer.providerId} lit={lit} />
                <span>{providerName(offer.providerId)}: {isStore(state) && sells(offer.providerId, "rent") && sells(offer.providerId, "buy") ? "Rent or buy" : TERMS[state]}{offer.price !== undefined && ` ${sells(offer.providerId, "rent") && sells(offer.providerId, "buy") ? "from " : ""}${money(offer.price, offer.currency)}`}</span>
              </li>
            );
          })}
          {!offers.length && <li className="text-faint">{isUpcoming(title) ? `Releases ${dateLabel(title.releaseDate!)}` : "Not streaming in your region"}</li>}
        </ul>
      </div>
      <div className="hidden shrink-0 items-start gap-2 lg:flex"><WatchButton title={title} size="sm" /><SaveButton title={title} size="icon-sm" /></div>
    </article>
  );
}
