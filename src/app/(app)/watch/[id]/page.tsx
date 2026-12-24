import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Backdrop } from "@/components/art";
import { Handoff } from "@/components/handoff";
import { Player } from "@/components/player";
import { accessFor } from "@/lib/access";
import { isUpcoming, toCard } from "@/lib/card";
import { episodeExists } from "@/lib/resume";
import { getProvider } from "@/providers";
import { getEpisodes, getTitle } from "@/server/catalog";
import { getTitleProgress } from "@/server/library";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Watch" };

export default async function WatchPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ service?: string; s?: string; e?: string }> }) {
  const [viewer, { id }, query] = await Promise.all([requireViewer(), params, searchParams]);
  const title = await getTitle(id, viewer.audience);
  if (!title) notFound();
  const providerId = query.service ?? accessFor(title, viewer.audience.services).best?.providerId;
  const provider = providerId ? getProvider(providerId) : undefined;
  if (!provider || isUpcoming(title)) redirect(`/title/${id}`);

  const season = title.kind === "tv" ? Number(query.s) || title.seasons[0]?.number || 1 : 0;
  const episode = title.kind === "tv" ? Number(query.e) || 1 : 0;
  if (title.seasons.length && !episodeExists(title, season, episode)) redirect(`/title/${id}`);
  const before = (await getTitleProgress(viewer.profile.id, id)).find((p) => p.season === season && p.episode === episode && !p.completed);
  const embed = provider.embed?.(title);
  const back = <Link href={`/title/${id}`} className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-text"><ArrowLeft className="size-4" />Back to details</Link>;

  if (embed) {
    return (
      <div className="gutter mx-auto max-w-[min(100%,calc((100dvh-15rem)*1.78))] pt-22">
        {back}
        <Player titleId={id} name={title.name} videoId={embed.videoId} startAt={before?.positionSec} />
        <h1 className="display mt-6 text-2xl">{title.name}</h1>
        <p className="mt-1 text-sm text-faint">Playing through YouTube&apos;s official player. Your place is saved as you watch.</p>
      </div>
    );
  }
  const minutes = title.kind === "tv" ? (await getEpisodes(title, season)).find((e) => e.number === episode)?.runtime ?? title.runtime ?? 45 : title.runtime ?? 100;
  return (
    <div className="relative min-h-dvh">
      <div className="absolute inset-0 overflow-hidden"><Backdrop art={title.art} eager className="opacity-60" /><div className="absolute inset-0 bg-linear-to-r from-ground via-ground/80 to-ground/30" /><div className="absolute inset-0 bg-linear-to-t from-ground to-transparent" /></div>
      <div className="gutter relative pt-28">
        {back}
        <Handoff key={`${season}-${episode}`} title={toCard(title)} providerId={provider.id} season={season} episode={episode} minutes={minutes} startPercent={before ? (before.positionSec / before.durationSec) * 100 : 50} />
      </div>
    </div>
  );
}
