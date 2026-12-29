"use client";

import Link from "next/link";
import { rankOffers, type AccessState } from "@/lib/access";
import { isUpcoming, type CardTitle } from "@/lib/card";
import { dateLabel, inDays, money } from "@/lib/format";
import { cn, daysFromNow } from "@/lib/utils";
import { canPlayInside, getProvider } from "@/providers";
import { ProviderBadge } from "./provider-badge";
import { WatchButton } from "./title-actions";
import { Button } from "./ui/button";
import { useViewer } from "./viewer-provider";

const TERMS: Record<AccessState, string> = {
  included: "Included with your subscription", free: "Free", rent: "Rent", buy: "Buy", subscribe: "Needs a subscription", none: "",
};
const LANDS = { title: "opens this title", search: "opens search results for this title", app: "opens the app, where you search for it" };

/** Every way to watch, best first, with what happens when you press the button. */
export function WhereToWatch({ title, showsLeaving }: { title: CardTitle; showsLeaving: boolean }) {
  const { services, isKids } = useViewer();
  const ranked = rankOffers(title.offers, services);
  return (
    <section id="where" className="scroll-mt-24">
      <h2 className="display mb-4 text-[22px]">Where to watch</h2>
      {!ranked.length && (
        <p className="rounded-2xl border bg-surface p-5 text-muted">
          {isUpcoming(title) ? `Releases ${dateLabel(title.releaseDate!, { month: "long", day: "numeric", year: "numeric" })}.` : "None of the services Nexum supports has this in your region right now."} Add it to your watchlist and Nexum will tell you when it reaches a service you have.
        </p>
      )}
      <ul className="overflow-hidden rounded-2xl border shadow-card">
        {ranked.map(({ offer, state }, i) => {
          const provider = getProvider(offer.providerId)!;
          const lit = state === "included" || state === "free";
          const left = offer.leavesOn ? daysFromNow(offer.leavesOn) : null;
          const inside = canPlayInside(title, offer.providerId);
          return (
            <li key={`${offer.providerId}-${offer.type}`} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b bg-surface p-4 transition-colors duration-300 last:border-b-0 hover:bg-[#18181b] sm:px-5">
              <ProviderBadge id={offer.providerId} lit={lit} size="md" />
              <div className="min-w-0 flex-1 basis-52">
                <p className="flex flex-wrap items-center gap-x-2.5 font-semibold">
                  {provider.name}
                  {i === 0 && ranked.length > 1 && <span className="rounded-md bg-white/12 px-1.5 py-0.5 text-xs font-medium">{lit ? "Best for you" : "Simplest option"}</span>}
                </p>
                <p className="text-sm">
                  <span className={cn(lit ? "text-lit" : "text-muted")}>{TERMS[state]}{offer.type === "ads" && " with ads"}{offer.price !== undefined && ` for ${money(offer.price, offer.currency)}`}</span>
                  {left !== null && left >= 0 && <span className="text-text"> · Leaves {inDays(left)}</span>}
                </p>
                <p className="mt-0.5 text-[13px] text-faint">{inside ? "Plays inside Nexum and saves your place" : `Plays on ${provider.name}: ${LANDS[provider.deepLink(title).lands]}`}</p>
              </div>
              {state === "subscribe"
                ? !isKids && <Button size="sm" variant="glass" asChild><Link href={`/services?add=${offer.providerId}`}>I have this</Link></Button>
                : <WatchButton title={title} providerId={offer.providerId} offerType={offer.type} size="sm" />}
            </li>
          );
        })}
      </ul>
      {ranked.length > 0 && !showsLeaving && <p className="mt-3 text-sm text-faint">Availability from JustWatch, through TMDB. It doesn&apos;t include prices or leaving dates.</p>}
    </section>
  );
}
