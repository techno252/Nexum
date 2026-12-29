"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { removeFromContinue } from "@/actions";
import type { CardTitle } from "@/lib/card";
import { clock } from "@/lib/format";
import { cn } from "@/lib/utils";
import { providerName } from "@/providers";
import { Backdrop } from "./art";
import { ProviderBadge } from "./provider-badge";
import { WatchButton } from "./title-actions";

export interface ContinueCardItem {
  title: CardTitle; season: number; episode: number; positionSec: number; durationSec: number; providerId: string; source: "player" | "manual";
}

export function ContinueCard({ item, className }: { item: ContinueCardItem; className?: string }) {
  const { title, positionSec, durationSec } = item;
  const [pending, start] = useTransition();
  const percent = durationSec ? (positionSec / durationSec) * 100 : 0;
  const where = [item.season ? `S${item.season} E${item.episode}` : null, durationSec ? `${clock(durationSec - positionSec)} left` : "Up next"].filter(Boolean).join(" · ");
  return (
    <article className={cn("group relative transition", pending && "opacity-40", className)}>
      <Link href={`/title/${title.id}`} className="relative block aspect-video overflow-hidden rounded-card bg-raised shadow-card ring-1 ring-white/6 transition-[translate,box-shadow] duration-300 ease-out-expo group-hover:-translate-y-1 group-hover:shadow-lift group-hover:ring-white/20 focus-visible:outline-offset-4">
        <Backdrop art={title.art} className="transition duration-500 ease-out group-hover:scale-[1.04]" />
        <span className="absolute inset-0 bg-linear-to-t from-black/85 via-black/10 to-transparent" />
        <span className="display absolute inset-x-4 bottom-5 truncate text-lg">{title.name}</span>
        {percent > 0 && <span className="absolute inset-x-0 bottom-0 h-1 bg-white/25"><span className="block h-full rounded-r-full bg-text shadow-[0_0_10px_#fff6]" style={{ width: `${percent}%` }} /></span>}
      </Link>
      <button type="button" aria-label={`Remove ${title.name} from Continue Watching`} title="Remove from Continue Watching" disabled={pending}
        onClick={() => start(async () => { const r = await removeFromContinue(title.id); if (!r.ok) toast.error(r.error); })}
        className="glass absolute top-2.5 right-2.5 grid size-9 place-items-center rounded-full border transition duration-300 ease-out-expo group-hover:-translate-y-1 group-hover:opacity-100 hover:bg-white/14 focus-visible:opacity-100 active:scale-90 sm:opacity-0"><X className="size-4" /></button>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm">
          <span className="block font-medium tabular-nums">{where}</span>
          <span className="mt-1 flex items-center gap-2 text-faint"><ProviderBadge id={item.providerId} /><span className="truncate">{providerName(item.providerId)}{item.source === "manual" && ", saved by you"}</span></span>
        </p>
        <WatchButton quiet title={title} providerId={item.providerId} size="sm" resume={percent > 0} point={item.season ? item : undefined} />
      </div>
    </article>
  );
}
