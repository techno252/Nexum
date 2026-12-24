"use client";

import { accessFor } from "@/lib/access";
import { isUpcoming, type CardTitle } from "@/lib/card";
import { dateLabel, money } from "@/lib/format";
import { cn } from "@/lib/utils";
import { canPlayInside, providerName } from "@/providers";
import { useViewer } from "./viewer-provider";

/** One short answer to "can I watch this, and where?" */
export function useAccess(title: Pick<CardTitle, "offers" | "releaseDate" | "youtubeId">) {
  const { services } = useViewer();
  const access = accessFor(title, services);
  const name = access.best ? providerName(access.best.providerId) : "";
  const upcoming = isUpcoming(title);
  const price = access.best?.price !== undefined ? ` for ${money(access.best.price, access.best.currency)}` : "";
  const label =
    upcoming && title.releaseDate ? `Coming ${dateLabel(title.releaseDate)}`
    : access.state === "included" ? `On your ${name}`
    : access.state === "free" ? `Free on ${name}`
    : access.state === "rent" ? `Rent on ${name}${price}`
    : access.state === "buy" ? `Buy on ${name}${price}`
    : access.state === "subscribe" ? `Needs ${name}`
    : "Not streaming";
  return { ...access, label, upcoming, inside: Boolean(access.best && canPlayInside(title, access.best.providerId)) };
}

export function AccessLabel({ title, className }: { title: CardTitle; className?: string }) {
  const { label, watchable, upcoming, state, best } = useAccess(title);
  // The badge beside this already names the store.
  const text = (state === "rent" || state === "buy") && best && !upcoming
    ? best.price !== undefined ? `${state === "rent" ? "Rent" : "Buy"} ${money(best.price, best.currency)}` : `To ${state}`
    : label;
  return <span className={cn("truncate", watchable && !upcoming ? "text-lit" : "text-faint", className)}>{text}</span>;
}
