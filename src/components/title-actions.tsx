"use client";

import { Bell, BellRing, Check, Eye, EyeOff, Heart, Info, Play, Plus, ThumbsDown, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CardTitle } from "@/lib/card";
import type { OfferType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getProvider, providerName } from "@/providers";
import { useAccess } from "./access-label";
import { Button } from "./ui/button";
import { useViewer } from "./viewer-provider";

type Size = React.ComponentProps<typeof Button>["size"];

/**
 * Starts a title in the best place this viewer has. Services that forbid outside players open
 * in a new tab, while Nexum moves to a page for saving where they stopped.
 */
export function WatchButton({ title, size = "md", point, providerId, offerType, resume, quiet }: {
  title: CardTitle; size?: Size; point?: { season: number; episode: number }; providerId?: string; offerType?: OfferType; resume?: boolean;
  /** For repeated rows: a short label on a softer button. The full label stays for screen readers. */
  quiet?: boolean;
}) {
  const access = useAccess(title);
  const router = useRouter();
  const { saved, toggleSaved } = useViewer();
  const target = providerId ?? access.best?.providerId;

  if (access.upcoming) {
    const on = saved(title.id);
    return (
      <Button size={size} onClick={() => toggleSaved(title)} aria-pressed={on}>
        {on ? <BellRing /> : <Bell />} {on ? "We'll remind you" : "Remind me"}
      </Button>
    );
  }
  if (!target || (!providerId && (access.state === "subscribe" || access.state === "none"))) {
    return <Button size={size} asChild><Link href={`/title/${title.id}#where`}><Info /> Where to watch</Link></Button>;
  }

  const provider = getProvider(target)!;
  const inside = Boolean(provider.embed?.(title));
  const query = new URLSearchParams({ service: target });
  if (point?.season) {
    query.set("s", String(point.season));
    query.set("e", String(point.episode));
  }
  const href = `/watch/${title.id}?${query}`;
  const episode = point?.season ? ` S${point.season} E${point.episode}` : "";
  const paid = !providerId && (access.state === "rent" || access.state === "buy");
  const store = offerType === "rent" ? "Rent" : offerType === "buy" ? "Buy" : null;
  const verb = store ? `${store} on ${providerName(target)}` : paid ? access.label : inside ? `${resume ? "Resume" : "Watch"}${episode || " now"}` : `${resume ? "Resume" : "Watch"}${episode} on ${providerName(target)}`;

  const look = { size, variant: quiet ? "glass" : "primary", "aria-label": quiet ? `${verb}: ${title.name}` : undefined } as const;
  const text = quiet ? (resume ? "Resume" : "Watch") : verb;

  // Sample titles do not exist on the real service, so there is nothing to open for them.
  if (inside || title.source === "sample") {
    return <Button {...look} asChild><Link href={href}><Play fill="currentColor" /> {text}</Link></Button>;
  }
  return (
    <Button {...look} asChild>
      <a href={provider.deepLink(title).url} target="_blank" rel="noopener noreferrer" onClick={() => router.push(href)}>
        <Play fill="currentColor" /> {text}
      </a>
    </Button>
  );
}

export function SaveButton({ title, size = "icon", labelled }: { title: { id: string; name: string }; size?: Size; labelled?: boolean }) {
  const { saved, toggleSaved } = useViewer();
  const on = saved(title.id);
  const label = on ? "In watchlist" : "Watchlist";
  return (
    <Button
      variant="glass" size={size} aria-pressed={on} className={cn(on && !labelled && "bg-text text-ground hover:bg-white")}
      aria-label={on ? `Remove ${title.name} from watchlist` : `Add ${title.name} to watchlist`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleSaved(title); }}
    >
      {on ? <Check /> : <Plus />}{labelled && label}
    </Button>
  );
}

export function WatchedButton({ title, size = "icon", labelled }: { title: { id: string; name: string }; size?: Size; labelled?: boolean }) {
  const { watched, toggleWatched } = useViewer();
  const on = watched(title.id);
  return (
    <Button variant="glass" size={size} aria-pressed={on} aria-label={on ? "Mark as not watched" : "Mark as watched"} title={on ? "Mark as not watched" : "Mark as watched"} onClick={() => toggleWatched(title)}
      className={cn(on && !labelled && "bg-text text-ground hover:bg-white")}>
      {on ? <EyeOff /> : <Eye />}{labelled && (on ? "Watched" : "Mark watched")}
    </Button>
  );
}

const RATINGS = [
  { value: -1, label: "Not for me", Icon: ThumbsDown },
  { value: 1, label: "I like this", Icon: ThumbsUp },
  { value: 2, label: "I love this", Icon: Heart },
] as const;

export function RateButtons({ id }: { id: string }) {
  const { rating, rate } = useViewer();
  const current = rating(id);
  return (
    <div role="group" aria-label="Rate this title" className="inline-flex h-11 items-center rounded-full border bg-white/8 px-1 backdrop-blur-md">
      {RATINGS.map(({ value, label, Icon }) => (
        <button key={value} type="button" title={label} aria-label={label} aria-pressed={current === value}
          onClick={() => rate(id, current === value ? null : value)}
          className={cn("grid size-9 place-items-center rounded-full transition hover:bg-white/14", current === value ? "text-text" : "text-faint")}>
          <Icon className="size-[18px]" fill={current === value ? "currentColor" : "none"} />
        </button>
      ))}
    </div>
  );
}
