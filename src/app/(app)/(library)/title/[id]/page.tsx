import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AccessLabel } from "@/components/access-label";
import { Backdrop, Poster } from "@/components/art";
import { Episodes } from "@/components/episodes";
import { ListPicker } from "@/components/list-picker";
import { PartyButton } from "@/components/party-button";
import { TitleRail } from "@/components/rail";
import { EpisodesSkeleton, RailSkeleton } from "@/components/skeletons";
import { MetaLine, ServiceBadges } from "@/components/title-card";
import { RateButtons, SaveButton, WatchButton, WatchedButton } from "@/components/title-actions";
import { TrailerButton } from "@/components/trailer-button";
import { FadeImage } from "@/components/ui/fade-image";
import { WhereToWatch } from "@/components/where-to-watch";
import { toCard } from "@/lib/card";
import { LANGUAGES } from "@/lib/genres";
import type { Title } from "@/lib/types";
import { getEpisodes, getSimilar, getTitle } from "@/server/catalog";
import { getResumePoint, getTitleProgress } from "@/server/library";
import { requireViewer, type Viewer } from "@/server/viewer";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ season?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const viewer = await requireViewer();
  return { title: (await getTitle((await params).id, viewer.audience))?.name ?? "Not found" };
}

const people = (names: string[]) => names.map((name, i) => (
  <span key={name}>{i > 0 && ", "}<Link href={`/search?q=${encodeURIComponent(name)}`} className="hover:underline">{name}</Link></span>
));

export default async function TitlePage({ params, searchParams }: Props) {
  const [viewer, { id }, { season }] = await Promise.all([requireViewer(), params, searchParams]);
  const title = await getTitle(id, viewer.audience);
  if (!title) notFound();
  const progress = await getTitleProgress(viewer.profile.id, id);
  const card = toCard(title);
  const point = await getResumePoint(viewer.profile.id, title, progress);
  const seasonNumber = title.seasons.find((s) => s.number === Number(season))?.number ?? (point?.season || title.seasons[0]?.number);
  const facts: [string, React.ReactNode][] = [
    [title.kind === "tv" ? "Created by" : "Directed by", title.makers.length ? people(title.makers) : null],
    ["Genres", title.genres.map((g, i) => <span key={g}>{i > 0 && ", "}<Link href={`/discover?genre=${encodeURIComponent(g)}`} className="hover:underline">{g}</Link></span>)],
    ["Language", LANGUAGES[title.language] ?? title.language.toUpperCase()],
    ["Collection", title.collection && <Link href={`/collection/${title.collection.id}`} className="hover:underline">{title.collection.name}</Link>],
    ["Rating", title.rating && `${title.rating.toFixed(1)} out of 10 (TMDB, ${title.votes.toLocaleString("en-US")} votes)`],
  ];

  return (
    <article>
      <div className="relative">
        <div className="absolute inset-x-0 top-0 h-[min(82dvh,780px)] overflow-hidden">
          <Backdrop art={title.art} eager className="animate-settle object-[70%_center]" />
          <div className="absolute inset-0 bg-linear-to-r from-ground/90 via-ground/40 to-transparent" />
          <div className="absolute inset-0 bg-linear-to-t from-ground via-ground/45 via-40% to-ground/20" />
        </div>
        <div className="gutter relative flex items-end gap-9 pt-[min(34dvh,300px)]">
          <Poster art={title.art} name={title.name} eager className="hidden w-60 shrink-0 animate-rise shadow-float ring-1 ring-white/10 lg:block" />
          <div className="min-w-0 max-w-3xl animate-rise">
            <h1 className="display text-[clamp(2.2rem,4.6vw,4.2rem)]">{title.name}</h1>
            <MetaLine title={card} className="mt-4 text-[15px]" />
            <p className="mt-3 flex items-center gap-2.5 font-semibold"><ServiceBadges title={card} /><AccessLabel title={card} /></p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <WatchButton title={card} resume={Boolean(point?.positionSec)} point={point?.season ? point : undefined} />
              <SaveButton title={card} size="md" labelled />
              {title.trailer && <TrailerButton videoId={title.trailer} name={title.name} />}
              <WatchedButton title={card} />
              <ListPicker titleId={id} name={title.name} />
              <PartyButton titleId={id} name={title.name} />
              <RateButtons id={id} />
            </div>
          </div>
        </div>
      </div>

      <div className="gutter relative mt-12 grid gap-x-16 gap-y-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
        <div className="space-y-12">
          <p className="max-w-3xl text-lg leading-relaxed text-text/90">{title.synopsis || "No synopsis has been published yet."}</p>
          <WhereToWatch title={card} showsLeaving={title.source !== "tmdb"} />
        </div>
        <div className="space-y-10">
          {title.cast.length > 0 && (
            <section>
              <h2 className="display mb-4 text-[22px]">Cast</h2>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-4">
                {title.cast.slice(0, 8).map((c) => (
                  <li key={c.name + c.role}>
                    <Link href={`/search?q=${encodeURIComponent(c.name)}`} className="group flex items-center gap-3">
                      {c.image ? <FadeImage src={c.image} loading="lazy" className="size-11 shrink-0 rounded-full bg-white/8 object-cover ring-1 ring-white/10 transition group-hover:ring-white/35" />
                        : <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-white/8 text-sm font-semibold text-muted">{c.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
                      <span className="min-w-0 text-sm"><span className="block font-semibold group-hover:underline">{c.name}</span><span className="block truncate text-faint">{c.role}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <dl className="space-y-3 text-sm">
            {facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex gap-4"><dt className="w-24 shrink-0 text-faint">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
      </div>

      {seasonNumber !== undefined && (
        <div className="gutter relative mt-14">
          <Suspense key={seasonNumber} fallback={<EpisodesSkeleton />}>
            <SeasonEpisodes title={title} season={seasonNumber} progress={progress} />
          </Suspense>
        </div>
      )}
      <div className="relative mt-16"><Suspense fallback={<RailSkeleton />}><Similar title={title} viewer={viewer} /></Suspense></div>
    </article>
  );
}

async function SeasonEpisodes({ title, season, progress }: { title: Title; season: number; progress: Awaited<ReturnType<typeof getTitleProgress>> }) {
  const episodes = await getEpisodes(title, season);
  const states = progress.filter((p) => p.season === season).map((p) => ({ episode: p.episode, completed: p.completed, percent: (p.positionSec / p.durationSec) * 100 }));
  return <Episodes title={toCard(title)} seasons={title.seasons} season={season} episodes={episodes} states={states} />;
}

async function Similar({ title, viewer }: { title: Title; viewer: Viewer }) {
  const titles = await getSimilar(title, viewer.audience);
  return titles.length ? <TitleRail title="More like this" titles={titles.map(toCard)} /> : null;
}
