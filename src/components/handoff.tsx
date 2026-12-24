"use client";

import { ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { logProgress } from "@/actions";
import type { CardTitle } from "@/lib/card";
import { clock } from "@/lib/format";
import { getProvider } from "@/providers";
import { ProviderBadge } from "./provider-badge";
import { Button } from "./ui/button";
import { Slider } from "./ui/field";

/** For services that only play in their own app: explains what happened, then saves the viewer's place. */
export function Handoff({ title, providerId, season, episode, minutes, startPercent }: {
  title: CardTitle; providerId: string; season: number; episode: number; minutes: number; startPercent: number;
}) {
  const provider = getProvider(providerId)!;
  const link = provider.deepLink(title);
  const router = useRouter();
  const [percent, setPercent] = useState(Math.max(1, Math.round(startPercent)));
  const [pending, start] = useTransition();
  const log = (value: number) => start(async () => {
    const r = await logProgress({ titleId: title.id, season, episode, percent: value, minutes, providerId });
    if (!r.ok) return void toast.error(r.error);
    if (r.data.next) {
      toast(`Finished. Next up: season ${r.data.next.season}, episode ${r.data.next.episode}`);
      router.replace(`/watch/${title.id}?service=${providerId}&s=${r.data.next.season}&e=${r.data.next.episode}`);
    } else {
      toast(r.data.completed ? `${title.name} marked as watched` : "Your place is saved");
      router.push(r.data.completed ? `/title/${title.id}` : "/continue");
    }
  });
  return (
    <div className="max-w-xl">
      <div className="flex items-center gap-4"><ProviderBadge id={providerId} size="lg" /><h1 className="display text-3xl">{title.name}{season > 0 && <span className="mt-1.5 block text-lg text-muted">Season {season}, episode {episode}</span>}</h1></div>
      {title.source === "sample" ? (
        <p className="mt-6 text-muted">This is a fictional sample title, so there is nothing to open. For a real one, Nexum would send you to {provider.name}{link.lands === "search" ? " with the title already searched for" : ""}. You can still save progress below to see how tracking works.</p>
      ) : (
        <>
          <p className="mt-6 text-muted">{provider.name} only plays in its own app, so Nexum opened it in a new tab{link.lands === "search" ? " with the title searched for" : link.lands === "app" ? ". Search for the title there" : ""}.</p>
          <Button variant="glass" className="mt-4" asChild><a href={link.url} target="_blank" rel="noopener noreferrer"><ExternalLink />Open {provider.name} again</a></Button>
        </>
      )}
      <section className="mt-9 rounded-2xl border bg-surface/80 p-6 backdrop-blur">
        <h2 className="display text-lg">Where did you stop?</h2>
        <p className="mt-1.5 text-sm text-muted">{provider.name} doesn&apos;t share this, so set it here and Nexum will keep your place.</p>
        <div className="mt-6 flex items-center gap-4">
          <Slider label="Where you stopped" min={1} max={100} value={[percent]} onValueChange={([v]) => setPercent(v)} />
          <span className="w-28 shrink-0 text-right text-sm text-muted tabular-nums">{clock((percent / 100) * minutes * 60)} / {clock(minutes * 60)}</span>
        </div>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button disabled={pending} onClick={() => log(percent)}>Save my place</Button>
          <Button variant="glass" disabled={pending} onClick={() => log(100)}>I finished it</Button>
        </div>
      </section>
    </div>
  );
}
