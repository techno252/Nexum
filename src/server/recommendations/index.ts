import "server-only";
import { accessFor } from "@/lib/access";
import type { Title } from "@/lib/types";
import { uniqueBy } from "@/lib/utils";
import { getList, getOpenFilms, getSimilar } from "../catalog";
import { getTasteSignals } from "../library";
import type { Viewer } from "../viewer";
import { buildTaste, rank } from "./engine";

export interface Rail {
  id: string;
  title: string;
  note?: string;
  titles: Title[];
}

/** Below this a carousel looks broken rather than curated. */
const MIN = 3;
const isOut = (t: Title) => !t.releaseDate || t.releaseDate <= new Date().toISOString().slice(0, 10);

export async function getHome(viewer: Viewer) {
  const who = viewer.audience;
  const [taste, trending, popular, recent, topRated, upcoming, leaving, open] = await Promise.all([
    getTasteSignals(viewer),
    getList("trending", who), getList("popular", who), getList("recent", who), getList("top-rated", who),
    getList("upcoming", who), getList("leaving", who), getOpenFilms(who),
  ]);
  const { signals, history, watchedIds, marks } = taste;
  const disliked = new Set(Object.keys(marks.ratings).filter((id) => marks.ratings[id] < 0));
  const fresh = (t: Title) => !watchedIds.has(t.id) && !disliked.has(t.id) && isOut(t);

  const loved = signals.filter((s) => s.weight >= 2).map((s) => s.title);
  const seeds = uniqueBy([...history.map((h) => h.title), ...signals.filter((s) => s.weight >= 1).map((s) => s.title)], (t) => t.id)
    .filter((t) => !disliked.has(t.id)).slice(0, 2);
  const [because, likeFavorites] = await Promise.all([
    Promise.all(seeds.map(async (seed) => ({ seed, titles: await getSimilar(seed, who) }))),
    Promise.all(loved.slice(0, 3).map((t) => getSimilar(t, who))),
  ]);

  const model = buildTaste(signals, viewer.profile.favoriteGenres, viewer.profile.language);
  const order = (titles: Title[]) => rank(uniqueBy(titles, (t) => t.id).filter(fresh), model, who.services);
  const pool = order([...trending, ...popular, ...recent, ...topRated, ...because.flatMap((b) => b.titles), ...likeFavorites.flat(), ...open]);
  const watchable = pool.filter((t) => accessFor(t, who.services).watchable);
  const popularityCut = [...pool].map((t) => t.popularity).sort((a, b) => a - b)[Math.floor(pool.length / 2)] ?? 0;

  const rail = (id: string, title: string, titles: Title[], note?: string): Rail => ({ id, title, note, titles: titles.slice(0, 20) });
  const forYou: Rail[] = [
    rail("for-you", "Picked for you", watchable, "On services you already have"),
    ...because.map(({ seed, titles }) => rail(`because-${seed.id}`, `Because you watched ${seed.name}`, order(titles))),
    rail("favorites", "Similar to your favorites", order(likeFavorites.flat())),
    rail("binge", "Your next binge", watchable.filter((t) => t.kind === "tv")),
    rail("gems", "Hidden gems", pool.filter((t) => (t.rating ?? 0) >= 7.6 && t.popularity < popularityCut)),
    rail("underrated", "Underrated movies", pool.filter((t) => t.kind === "movie" && (t.rating ?? 0) >= 7 && t.popularity < popularityCut).reverse()),
  ];
  const themes: Rail[] = [
    rail("after-midnight", "After midnight", pool.filter((t) => t.genres.some((g) => g === "Horror" || g === "Thriller")), "Lights off"),
    rail("short", "Done in under 110 minutes", pool.filter((t) => t.kind === "movie" && t.runtime !== null && t.runtime < 110)),
    rail("world", "From around the world", pool.filter((t) => t.language !== "en")),
    rail("family", "For the whole sofa", pool.filter((t) => t.maturity <= 1 && t.genres.includes("Family"))),
  ];
  const library: Rail[] = [
    rail("trending", "Trending everywhere", trending),
    rail("recent", "Recently added", recent.filter(isOut)),
    rail("popular", "Popular right now", popular.filter(isOut)),
    rail("leaving", "Leaving soon", leaving, "Last chance on these services"),
    rail("top", "Highly rated", topRated),
    rail("open", "Plays right here", open, "Free films you can watch inside Nexum"),
    rail("upcoming", "Coming up", upcoming),
  ];
  const [trend, added, pop, leave, top, plays, soon] = library;
  const rails = [trend, forYou[0], added, forYou[1], forYou[2], leave, forYou.find((r) => r.id === "binge"), plays, pop,
    ...forYou.filter((r) => ["favorites", "gems", "underrated"].includes(r.id)), top, ...themes, soon]
    .filter((r): r is Rail => Boolean(r) && r!.titles.length >= MIN);

  return { featured: uniqueBy([...watchable, ...pool], (t) => t.id).slice(0, 5), rails: uniqueBy(rails, (r) => r.id), recentlyWatched: history.map((h) => h.title) };
}

/** Something watchable right now, weighted toward taste but not predictable. */
export async function pickRandom(viewer: Viewer, exclude: string[]) {
  const who = viewer.audience;
  const [{ signals, watchedIds }, ...lists] = await Promise.all([
    getTasteSignals(viewer), getList("trending", who), getList("popular", who), getList("top-rated", who), getOpenFilms(who),
  ]);
  const model = buildTaste(signals, viewer.profile.favoriteGenres, viewer.profile.language);
  const pool = rank(
    uniqueBy(lists.flat(), (t) => t.id).filter((t) => !watchedIds.has(t.id) && isOut(t) && accessFor(t, who.services).watchable),
    model, who.services,
  );
  const options = pool.filter((t) => !exclude.includes(t.id));
  const from = (options.length ? options : pool).slice(0, 25);
  // Squaring skews the draw toward the top of the ranking.
  return from[Math.floor(Math.random() ** 2 * from.length)] ?? null;
}
