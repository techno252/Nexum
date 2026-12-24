import type { Progress, Title } from "./types";

export const episodeExists = (title: Pick<Title, "seasons">, season: number, episode: number) =>
  title.seasons.some((s) => s.number === season && episode >= 1 && episode <= s.episodeCount);

/** The episode that follows, across seasons. Episodes in `skip` ("season:episode") are passed over. */
export function nextEpisode(title: Pick<Title, "seasons">, season: number, episode: number, skip?: Set<string>) {
  for (const s of [...title.seasons].sort((a, b) => a.number - b.number)) {
    if (s.number < season) continue;
    for (let e = s.number === season ? episode + 1 : 1; e <= s.episodeCount; e++) {
      if (!skip?.has(`${s.number}:${e}`)) return { season: s.number, episode: e };
    }
  }
  return null;
}

type Saved = Pick<Progress, "season" | "episode" | "positionSec" | "durationSec" | "completed" | "updatedAt">;

/**
 * Where to pick a title up: the unfinished sitting, or the next episode not yet seen.
 * `latest` is the newest saved place and `completed` holds every finished episode.
 */
export function resumePoint(title: Pick<Title, "kind" | "seasons">, latest: Saved | undefined, completed: Set<string>, watchedAt: Date | null) {
  // Marking a title as watched ends it, until the viewer starts it again.
  if (watchedAt && (!latest || watchedAt >= new Date(latest.updatedAt))) return null;
  if (!latest) return title.kind === "tv" && title.seasons[0] ? { season: title.seasons[0].number, episode: 1, positionSec: 0, durationSec: 0 } : { season: 0, episode: 0, positionSec: 0, durationSec: 0 };
  if (!latest.completed) return latest;
  if (title.kind !== "tv") return null;
  // Someone rewatching has already finished the later episodes, so only a first watch skips them.
  const next = nextEpisode(title, latest.season, latest.episode, watchedAt ? undefined : completed);
  return next && { ...next, positionSec: 0, durationSec: 0 };
}
