import "server-only";
import { and, count, desc, eq, exists, gte, inArray, max, or, sql } from "drizzle-orm";
import { cache } from "react";
import { nextEpisode, resumePoint } from "@/lib/resume";
import type { Progress, Title } from "@/lib/types";
import { uniqueBy } from "@/lib/utils";
import { ensureSaved, getTitles } from "./catalog";
import { db, schema } from "./db";
import type { Viewer } from "./viewer";

const { lists, listItems, listMembers, progress, profiles, titleStates, viewingHistory } = schema;

/* ---------- Lists ---------- */

export async function watchlistId(profileId: string) {
  const find = () => db.select({ id: lists.id }).from(lists).where(and(eq(lists.ownerId, profileId), eq(lists.isWatchlist, true)));
  const [existing] = await find();
  if (existing) return existing.id;
  await db.insert(lists).values({ ownerId: profileId, name: "Watchlist", isWatchlist: true }).onConflictDoNothing();
  return (await find())[0].id;
}

const canUse = (profileId: string) =>
  or(
    eq(lists.ownerId, profileId),
    exists(db.select({ x: sql`1` }).from(listMembers).where(and(eq(listMembers.listId, lists.id), eq(listMembers.profileId, profileId)))),
  );

/** Returns the list only if this profile owns it or was invited to it. */
export async function findList(listId: string, profileId: string) {
  if (!/^[0-9a-f-]{36}$/.test(listId)) return null;
  const [list] = await db.select().from(lists).where(and(eq(lists.id, listId), canUse(profileId)));
  return list ?? null;
}

export async function getLists(profileId: string) {
  await watchlistId(profileId);
  return db
    .select({
      id: lists.id, name: lists.name, isWatchlist: lists.isWatchlist, ownerId: lists.ownerId, shareCode: lists.shareCode,
      size: sql<number>`(select count(*)::int from ${listItems} where ${listItems.listId} = ${lists.id})`,
    })
    .from(lists)
    .where(canUse(profileId))
    .orderBy(desc(lists.isWatchlist), lists.createdAt);
}

export async function getListTitles(listId: string, viewer: Viewer) {
  const rows = await db
    .select({ titleId: listItems.titleId, addedAt: listItems.addedAt, by: profiles.name })
    .from(listItems)
    .leftJoin(profiles, eq(profiles.id, listItems.addedBy))
    .where(eq(listItems.listId, listId))
    .orderBy(desc(listItems.addedAt));
  const titles = await getTitles(rows.map((r) => r.titleId), viewer.audience);
  const info = new Map(rows.map((r) => [r.titleId, r]));
  return titles.map((title) => ({ title, addedBy: info.get(title.id)!.by }));
}

export const getListPeople = (listId: string) =>
  db.select({ id: profiles.id, name: profiles.name, color: profiles.color })
    .from(profiles)
    .where(or(
      inArray(profiles.id, db.select({ id: lists.ownerId }).from(lists).where(eq(lists.id, listId))),
      inArray(profiles.id, db.select({ id: listMembers.profileId }).from(listMembers).where(eq(listMembers.listId, listId))),
    ));

export async function addToList(listId: string, title: Title, viewer: Viewer) {
  await ensureSaved(title);
  const known = title.offers.filter((o) => viewer.audience.services.includes(o.providerId)).map((o) => o.providerId);
  await db.insert(listItems)
    .values({ listId, titleId: title.id, addedBy: viewer.profile.id, knownServices: known })
    .onConflictDoNothing();
}

/* ---------- Progress and history ---------- */

const FINISHED = 0.92;
export interface ProgressInput {
  season: number;
  episode: number;
  positionSec: number;
  durationSec: number;
  providerId: string;
  source: "player" | "manual";
}

export async function saveProgress(profileId: string, title: Title, input: ProgressInput) {
  await ensureSaved(title);
  const key = and(
    eq(progress.profileId, profileId), eq(progress.titleId, title.id),
    eq(progress.season, input.season), eq(progress.episode, input.episode),
  );
  const positionSec = Math.min(input.positionSec, input.durationSec);
  const completed = positionSec / input.durationSec >= FINISHED;

  await db.transaction(async (tx) => {
    // Heartbeats can overlap; one lock per profile keeps history from double counting.
    await tx.select({ id: profiles.id }).from(profiles).where(eq(profiles.id, profileId)).for("update");
    const [before] = await tx.select().from(progress).where(key);
    const advanced = Math.max(0, positionSec - (before && !before.completed ? before.positionSec : 0));
    // The player reports every few seconds, so a bigger jump is a seek rather than time watched.
    const seconds = input.source === "player" ? Math.min(advanced, 20) : advanced;

    const values = { positionSec, durationSec: input.durationSec, completed, providerId: input.providerId, source: input.source, updatedAt: new Date() };
    await tx.insert(progress)
      .values({ profileId, titleId: title.id, season: input.season, episode: input.episode, ...values })
      .onConflictDoUpdate({ target: [progress.profileId, progress.titleId, progress.season, progress.episode], set: values });

    if (seconds > 0) {
      // Extend the current sitting rather than adding a row per heartbeat.
      const [sitting] = await tx.select({ id: viewingHistory.id }).from(viewingHistory).where(and(
        eq(viewingHistory.profileId, profileId), eq(viewingHistory.titleId, title.id),
        eq(viewingHistory.season, input.season), eq(viewingHistory.episode, input.episode),
        eq(viewingHistory.providerId, input.providerId), gte(viewingHistory.at, sql`now() - interval '30 minutes'`),
      )).orderBy(desc(viewingHistory.at)).limit(1);
      if (sitting) {
        await tx.update(viewingHistory).set({ seconds: sql`${viewingHistory.seconds} + ${seconds}`, at: new Date() }).where(eq(viewingHistory.id, sitting.id));
      } else {
        await tx.insert(viewingHistory).values({ profileId, titleId: title.id, season: input.season, episode: input.episode, providerId: input.providerId, seconds });
      }
    }
    if (completed && (title.kind === "movie" || !nextEpisode(title, input.season, input.episode))) {
      await tx.insert(titleStates).values({ profileId, titleId: title.id, watchedAt: new Date() })
        .onConflictDoUpdate({ target: [titleStates.profileId, titleStates.titleId], set: { watchedAt: new Date() } });
    }
  });
  return { completed, next: completed && title.kind === "tv" ? nextEpisode(title, input.season, input.episode) : null };
}

const toProgress = (row: typeof progress.$inferSelect): Progress => {
  const { profileId: _p, ...rest } = row;
  return { ...rest, updatedAt: row.updatedAt.toISOString() };
};

export const getTitleProgress = async (profileId: string, titleId: string) =>
  (await db.select().from(progress)
    .where(and(eq(progress.profileId, profileId), eq(progress.titleId, titleId)))
    .orderBy(desc(progress.updatedAt))).map(toProgress);

export async function getResumePoint(profileId: string, title: Title, rows: Progress[]) {
  const [state] = await db.select({ watchedAt: titleStates.watchedAt }).from(titleStates)
    .where(and(eq(titleStates.profileId, profileId), eq(titleStates.titleId, title.id)));
  return resumePoint(title, rows[0], finished(rows), state?.watchedAt ?? null);
}

const finished = (rows: { season: number; episode: number; completed: boolean }[]) =>
  new Set(rows.filter((r) => r.completed).map((r) => `${r.season}:${r.episode}`));

export interface ContinueItem {
  title: Title;
  season: number;
  episode: number;
  positionSec: number;
  durationSec: number;
  providerId: string;
  source: "player" | "manual";
  updatedAt: string;
}

export const getContinueWatching = cache(async (viewer: Viewer): Promise<ContinueItem[]> => {
  const rows = await db.selectDistinctOn([progress.titleId]).from(progress)
    .where(eq(progress.profileId, viewer.profile.id))
    .orderBy(progress.titleId, desc(progress.updatedAt));
  const latest = rows.map(toProgress).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 60);
  if (!latest.length) return [];
  const ids = latest.map((p) => p.titleId);
  const [titles, episodes, states] = await Promise.all([
    getTitles(ids, viewer.audience),
    db.select({ titleId: progress.titleId, season: progress.season, episode: progress.episode, completed: progress.completed }).from(progress)
      .where(and(eq(progress.profileId, viewer.profile.id), eq(progress.completed, true), inArray(progress.titleId, ids))),
    db.select({ titleId: titleStates.titleId, watchedAt: titleStates.watchedAt }).from(titleStates)
      .where(and(eq(titleStates.profileId, viewer.profile.id), inArray(titleStates.titleId, ids))),
  ]);
  return titles.flatMap((title) => {
    const last = latest.find((p) => p.titleId === title.id)!;
    const point = resumePoint(title, last, finished(episodes.filter((e) => e.titleId === title.id)), states.find((s) => s.titleId === title.id)?.watchedAt ?? null);
    return point
      ? [{ title, season: point.season, episode: point.episode, positionSec: point.positionSec, durationSec: point.durationSec, providerId: last.providerId, source: last.source, updatedAt: last.updatedAt }]
      : [];
  });
});

export async function getHistory(viewer: Viewer, limit = 40) {
  const rows = await db
    .select({ titleId: viewingHistory.titleId, providerId: max(viewingHistory.providerId), at: max(viewingHistory.at), sittings: count(), seconds: sql<number>`sum(${viewingHistory.seconds})::int` })
    .from(viewingHistory).where(eq(viewingHistory.profileId, viewer.profile.id))
    .groupBy(viewingHistory.titleId).orderBy(desc(max(viewingHistory.at))).limit(limit);
  const titles = await getTitles(rows.map((r) => r.titleId), viewer.audience);
  return titles.map((title) => {
    const row = rows.find((r) => r.titleId === title.id)!;
    return { title, at: row.at!.toISOString(), seconds: row.seconds, providerId: row.providerId! };
  });
}

/** Seconds watched per service by the whole household in the last 30 days. */
export async function serviceUsage(userId: string) {
  const rows = await db
    .select({ providerId: viewingHistory.providerId, seconds: sql<number>`sum(${viewingHistory.seconds})::int`, titles: sql<number>`count(distinct ${viewingHistory.titleId})::int` })
    .from(viewingHistory).innerJoin(profiles, eq(profiles.id, viewingHistory.profileId))
    .where(and(eq(profiles.userId, userId), gte(viewingHistory.at, sql`now() - interval '30 days'`)))
    .groupBy(viewingHistory.providerId);
  return new Map(rows.map((r) => [r.providerId, r]));
}

/* ---------- What the interface needs to know about every card ---------- */

export interface ViewerMarks {
  watchlist: string[];
  watched: string[];
  ratings: Record<string, number>;
}

export async function getMarks(profileId: string): Promise<ViewerMarks> {
  const listId = await watchlistId(profileId);
  const [items, states] = await Promise.all([
    db.select({ id: listItems.titleId }).from(listItems).where(eq(listItems.listId, listId)),
    db.select().from(titleStates).where(eq(titleStates.profileId, profileId)),
  ]);
  return {
    watchlist: items.map((i) => i.id),
    watched: states.filter((s) => s.watchedAt).map((s) => s.titleId),
    ratings: Object.fromEntries(states.filter((s) => s.rating !== null).map((s) => [s.titleId, s.rating!])),
  };
}

/** Everything that says something about taste, strongest signals first. */
export async function getTasteSignals(viewer: Viewer) {
  const [marks, history] = await Promise.all([getMarks(viewer.profile.id), getHistory(viewer)]);
  const ids = uniqueBy([...Object.keys(marks.ratings), ...history.map((h) => h.title.id), ...marks.watched, ...marks.watchlist], (id) => id).slice(0, 120);
  const titles = await getTitles(ids, viewer.audience);
  const watchedIds = new Set([...marks.watched, ...history.map((h) => h.title.id)]);
  const signals = titles.map((title) => {
    const rating = marks.ratings[title.id];
    const weight = rating === 2 ? 3 : rating === 1 ? 2 : rating === -1 ? -3 : watchedIds.has(title.id) ? 1.2 : 0.7;
    return { title, weight };
  });
  return { signals, history, watchedIds, marks };
}
