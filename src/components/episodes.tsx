"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { clearEpisode, logProgress } from "@/actions";
import type { CardTitle } from "@/lib/card";
import { dateLabel, runtimeLabel } from "@/lib/format";
import type { Episode, Season } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useAccess } from "./access-label";
import { WatchButton } from "./title-actions";

export interface EpisodeState { episode: number; percent: number; completed: boolean }

export function Episodes({ title, seasons, season, episodes, states }: {
  title: CardTitle; seasons: Season[]; season: number; episodes: Episode[]; states: EpisodeState[];
}) {
  const [pending, start] = useTransition();
  const { best } = useAccess(title);
  const today = new Date().toISOString().slice(0, 10);
  const mark = (e: Episode, done: boolean) => start(async () => {
    const at = { titleId: title.id, season: e.season, episode: e.number };
    const r = done
      ? await clearEpisode(at)
      : await logProgress({ ...at, percent: 100, minutes: e.runtime ?? title.runtime ?? 45, providerId: best?.providerId ?? "youtube" });
    if (!r.ok) toast.error(r.error);
  });
  return (
    <section id="episodes" className="scroll-mt-24">
      <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-3">
        <h2 className="display text-[22px]">Episodes</h2>
        <nav aria-label="Seasons" className="no-scrollbar flex gap-1 overflow-x-auto">
          {seasons.map((s) => (
            <Link key={s.number} href={`/title/${title.id}?season=${s.number}`} scroll={false} aria-current={s.number === season ? "true" : undefined}
              className={cn("flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-medium transition active:scale-[0.96]", s.number === season ? "bg-white/12 shadow-[inset_0_1px_0_#ffffff12]" : "text-muted hover:bg-white/6 hover:text-text")}>{s.name}</Link>
          ))}
        </nav>
      </div>
      <ol className={cn(pending && "opacity-70")}>
        {episodes.map((e) => {
          const state = states.find((s) => s.episode === e.number);
          const aired = !e.airDate || e.airDate <= today;
          return (
            <li key={e.number} className="relative flex items-center gap-4 border-b py-4 sm:gap-6">
              <span className="display w-8 shrink-0 text-center text-xl text-faint tabular-nums">{e.number}</span>
              <div className="min-w-0 flex-1">
                <h3 className={cn("font-semibold", state?.completed && "text-muted")}>{e.name}</h3>
                <p className="text-sm text-faint">{[runtimeLabel(e.runtime), e.airDate && `${aired ? "" : "Airs "}${dateLabel(e.airDate, { month: "short", day: "numeric", year: "numeric" })}`].filter(Boolean).join(" · ")}</p>
                {e.synopsis && <p className="mt-1.5 line-clamp-2 max-w-3xl text-sm text-muted">{e.synopsis}</p>}
                {state && !state.completed && state.percent > 0 && <span className="mt-2 block h-1 w-40 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-text transition-[width] duration-500" style={{ width: `${state.percent}%` }} /></span>}
              </div>
              {aired && <span className="max-sm:hidden"><WatchButton quiet title={title} size="sm" point={{ season: e.season, episode: e.number }} /></span>}
              {aired && (
                <button type="button" disabled={pending} aria-pressed={Boolean(state?.completed)} aria-label={`Episode ${e.number} watched`} title={state?.completed ? "Mark as not watched" : "Mark as watched"} onClick={() => mark(e, Boolean(state?.completed))}
                  className={cn("grid size-9 shrink-0 place-items-center rounded-full border transition active:scale-90", state?.completed ? "border-transparent bg-text text-ground" : "text-faint hover:border-white/20 hover:bg-white/10 hover:text-text")}><Check className={cn("size-4 transition-transform duration-300 ease-spring", state?.completed && "scale-110")} /></button>
              )}
            </li>
          );
        })}
      </ol>
      {!episodes.length && <p className="py-6 text-muted">Episode details for this season haven&apos;t been published yet.</p>}
    </section>
  );
}
