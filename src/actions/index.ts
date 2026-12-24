"use server";

import { randomBytes } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { GENRES, LANGUAGES, REGIONS } from "@/lib/genres";
import { episodeExists } from "@/lib/resume";
import type { Title } from "@/lib/types";
import { getProvider } from "@/providers";
import { ensureSaved, getTitle } from "@/server/catalog";
import { db, schema } from "@/server/db";
import { addToList, findList, saveProgress, watchlistId } from "@/server/library";
import { notify } from "@/server/notifications";
import { findParty, isMember } from "@/server/parties";
import { checkPin, hashPin } from "@/server/pin";
import { pickRandom } from "@/server/recommendations";
import { getSession, getViewer, type Viewer } from "@/server/viewer";

const { activeProfiles, listItems, listMembers, lists, notifications, parties, partyMembers, partyMessages, profiles, progress, subscriptions, titleStates, viewingHistory } = schema;

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
const done = { ok: true, data: undefined } as const;
const fail = (error: string) => ({ ok: false, error }) as const;

const SIGNED_OUT = "Your session has ended. Sign in again.";
const NO_TITLE = "That title isn't available on this profile.";
const KIDS = "Switch to an adult profile to change this.";

/** Runs an action for the current viewer with validated input. Actions are public endpoints, so both checks matter. */
async function act<S extends z.ZodType, T>(
  schemaIn: S,
  input: unknown,
  run: (data: z.output<S>, viewer: Viewer) => Promise<Result<T>>,
): Promise<Result<T>> {
  const viewer = await getViewer();
  if (!viewer) return fail(SIGNED_OUT);
  const parsed = schemaIn.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  return run(parsed.data, viewer);
}

async function withTitle<T>(id: string, viewer: Viewer, run: (title: Title) => Promise<Result<T>>) {
  const title = await getTitle(id, viewer.audience);
  return title ? run(title) : fail(NO_TITLE);
}

const titleId = z.string().max(120);
const uuid = z.uuid("Unknown item.");
const newCode = () => randomBytes(9).toString("base64url");
const refresh = () => revalidatePath("/", "layout");

/* ---------- Watchlist and custom lists ---------- */

export async function setInWatchlist(input: { titleId: string; on: boolean }) {
  return act(z.object({ titleId, on: z.boolean() }), input, async (d, viewer) => {
    const listId = await watchlistId(viewer.profile.id);
    if (!d.on) {
      await db.delete(listItems).where(and(eq(listItems.listId, listId), eq(listItems.titleId, d.titleId)));
      return done;
    }
    return withTitle(d.titleId, viewer, async (title) => {
      await addToList(listId, title, viewer);
      return done;
    });
  });
}

const listName = z.string().trim().min(1, "Give the list a name.").max(60, "Keep the name under 60 characters.");

export async function createList(input: { name: string; titleId?: string }) {
  return act(z.object({ name: listName, titleId: titleId.optional() }), input, async (d, viewer): Promise<Result<{ id: string }>> => {
    const [list] = await db.insert(lists).values({ ownerId: viewer.profile.id, name: d.name }).returning({ id: lists.id });
    if (d.titleId) {
      const title = await getTitle(d.titleId, viewer.audience);
      if (title) await addToList(list.id, title, viewer);
    }
    refresh();
    return { ok: true, data: list };
  });
}

export async function setInList(input: { listId: string; titleId: string; on: boolean }) {
  return act(z.object({ listId: uuid, titleId, on: z.boolean() }), input, async (d, viewer) => {
    if (!(await findList(d.listId, viewer.profile.id))) return fail("That list no longer exists.");
    if (!d.on) {
      await db.delete(listItems).where(and(eq(listItems.listId, d.listId), eq(listItems.titleId, d.titleId)));
      refresh();
      return done;
    }
    return withTitle(d.titleId, viewer, async (title) => {
      await addToList(d.listId, title, viewer);
      refresh();
      return done;
    });
  });
}

export async function getListsFor(id: string) {
  return act(titleId, id, async (tid, viewer): Promise<Result<{ id: string; name: string; has: boolean }[]>> => {
    const rows = await db.select({
      id: lists.id, name: lists.name,
      has: sql<boolean>`exists (select 1 from ${listItems} where ${listItems.listId} = ${lists.id} and ${listItems.titleId} = ${tid})`,
    }).from(lists).where(and(
      eq(lists.isWatchlist, false),
      sql`(${lists.ownerId} = ${viewer.profile.id} or exists (select 1 from ${listMembers} where ${listMembers.listId} = ${lists.id} and ${listMembers.profileId} = ${viewer.profile.id}))`,
    )).orderBy(lists.createdAt);
    return { ok: true, data: rows };
  });
}

/** Limits a change to custom lists this profile owns. */
const ownList = (id: string, viewer: Viewer) =>
  and(eq(lists.id, id), eq(lists.ownerId, viewer.profile.id), eq(lists.isWatchlist, false));

export async function renameList(input: { id: string; name: string }) {
  return act(z.object({ id: uuid, name: listName }), input, async (d, viewer) => {
    await db.update(lists).set({ name: d.name }).where(ownList(d.id, viewer));
    refresh();
    return done;
  });
}

export async function deleteList(id: string) {
  return act(uuid, id, async (listId, viewer) => {
    await db.delete(lists).where(ownList(listId, viewer));
    refresh();
    return done;
  });
}

export async function setListSharing(input: { id: string; on: boolean }) {
  return act(z.object({ id: uuid, on: z.boolean() }), input, async (d, viewer): Promise<Result<{ code: string | null }>> => {
    const code = d.on ? newCode() : null;
    const [row] = await db.update(lists).set({ shareCode: code }).where(ownList(d.id, viewer)).returning({ id: lists.id });
    if (!row) return fail("Only the owner can share this list.");
    if (!d.on) await db.delete(listMembers).where(eq(listMembers.listId, d.id));
    refresh();
    return { ok: true, data: { code } };
  });
}

export async function joinList(code: string) {
  return act(z.string().max(40), code, async (c, viewer): Promise<Result<{ id: string }>> => {
    const [list] = await db.select().from(lists).where(eq(lists.shareCode, c));
    if (!list) return fail("This invite link is no longer active.");
    if (list.ownerId !== viewer.profile.id) {
      await db.insert(listMembers).values({ listId: list.id, profileId: viewer.profile.id }).onConflictDoNothing();
      await notify(list.ownerId, [{ kind: "list", href: `/watchlist?list=${list.id}`, body: `${viewer.profile.name} joined ${list.name}`, dedupeKey: `join:${list.id}:${viewer.profile.id}` }]);
    }
    refresh();
    return { ok: true, data: { id: list.id } };
  });
}

export async function leaveList(id: string) {
  return act(uuid, id, async (listId, viewer) => {
    await db.delete(listMembers).where(and(eq(listMembers.listId, listId), eq(listMembers.profileId, viewer.profile.id)));
    refresh();
    return done;
  });
}

/* ---------- Watched, ratings, progress ---------- */

async function setState(viewer: Viewer, id: string, values: { watchedAt?: Date | null; rating?: number | null }) {
  return withTitle(id, viewer, async (title) => {
    await ensureSaved(title);
    await db.insert(titleStates).values({ profileId: viewer.profile.id, titleId: id, ...values })
      .onConflictDoUpdate({ target: [titleStates.profileId, titleStates.titleId], set: values });
    return done;
  });
}

export async function setWatched(input: { titleId: string; on: boolean }) {
  return act(z.object({ titleId, on: z.boolean() }), input, async (d, viewer) => {
    const result = await setState(viewer, d.titleId, { watchedAt: d.on ? new Date() : null });
    // A title marked as watched should leave Continue Watching.
    if (result.ok && d.on) await db.delete(progress).where(and(eq(progress.profileId, viewer.profile.id), eq(progress.titleId, d.titleId), eq(progress.completed, false)));
    return result;
  });
}

export async function setRating(input: { titleId: string; rating: -1 | 1 | 2 | null }) {
  return act(z.object({ titleId, rating: z.union([z.literal(-1), z.literal(1), z.literal(2)]).nullable() }), input,
    (d, viewer) => setState(viewer, d.titleId, { rating: d.rating }));
}

export async function logProgress(input: { titleId: string; season: number; episode: number; percent: number; minutes: number; providerId: string }) {
  const shape = z.object({
    titleId, season: z.int().min(0), episode: z.int().min(0), percent: z.number().min(1).max(100),
    minutes: z.number().min(1).max(1000), providerId: z.string().refine((p) => getProvider(p), "Unknown service."),
  });
  return act(shape, input, (d, viewer) =>
    withTitle(d.titleId, viewer, async (title) => {
      if (title.seasons.length && !episodeExists(title, d.season, d.episode)) return fail("That episode doesn't exist.");
      // Episodes vary in length, so a series' typical runtime is only right for films.
      const durationSec = Math.round((title.kind === "tv" ? d.minutes : title.runtime ?? d.minutes) * 60);
      const result = await saveProgress(viewer.profile.id, title, {
        season: d.season, episode: d.episode, durationSec, positionSec: Math.round((durationSec * d.percent) / 100),
        providerId: d.providerId, source: "manual",
      });
      refresh();
      return { ok: true as const, data: result };
    }));
}

export async function removeFromContinue(id: string) {
  return act(titleId, id, async (tid, viewer) => {
    await db.delete(progress).where(and(eq(progress.profileId, viewer.profile.id), eq(progress.titleId, tid)));
    refresh();
    return done;
  });
}

export async function clearHistory() {
  return act(z.undefined(), undefined, async (_, viewer) => {
    await db.delete(viewingHistory).where(eq(viewingHistory.profileId, viewer.profile.id));
    await db.delete(progress).where(eq(progress.profileId, viewer.profile.id));
    refresh();
    return done;
  });
}

export async function surpriseMe(exclude: string[]) {
  return act(z.array(titleId).max(50), exclude, async (ids, viewer): Promise<Result<Title | null>> => ({ ok: true, data: await pickRandom(viewer, ids) }));
}

/* ---------- Subscriptions ---------- */

const day = z.iso.date("Enter a valid date.").nullable();
const subscriptionShape = z.object({
  providerId: z.string().refine((id) => getProvider(id)?.paid, "That service doesn't need a subscription."),
  plan: z.string().trim().max(60).nullable(),
  priceCents: z.int().min(0, "Enter a price of zero or more.").max(1_000_000).nullable(),
  currency: z.enum(["USD", "EUR", "GBP", "CAD", "AUD"]),
  cycle: z.enum(["monthly", "yearly"]),
  status: z.enum(["active", "paused", "cancelled"]),
  renewsOn: day,
  endsOn: day,
});
export type SubscriptionInput = z.input<typeof subscriptionShape>;

export async function saveSubscription(input: SubscriptionInput) {
  return act(subscriptionShape, input, async (d, viewer) => {
    if (viewer.profile.isKids) return fail(KIDS);
    if (d.status === "cancelled" && !d.endsOn) return fail("Add the date your access ends.");
    await db.insert(subscriptions).values({ userId: viewer.user.id, ...d })
      .onConflictDoUpdate({ target: [subscriptions.userId, subscriptions.providerId], set: d });
    refresh();
    return done;
  });
}

export async function removeSubscription(providerId: string) {
  return act(z.string(), providerId, async (id, viewer) => {
    if (viewer.profile.isKids) return fail(KIDS);
    await db.delete(subscriptions).where(and(eq(subscriptions.userId, viewer.user.id), eq(subscriptions.providerId, id)));
    refresh();
    return done;
  });
}

/* ---------- Profiles ---------- */

const profileShape = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1, "Give the profile a name.").max(24, "Keep the name under 24 characters."),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  isKids: z.boolean(),
  maxMaturity: z.int().min(0).max(4),
  language: z.string().refine((l) => l in LANGUAGES, "Choose a language."),
  region: z.string().refine((r) => r in REGIONS, "Choose a region."),
  favoriteGenres: z.array(z.enum(GENRES)).max(GENRES.length),
  /** undefined keeps the current PIN, null removes it. */
  pin: z.string().regex(/^\d{4}$/, "The PIN must be four digits.").nullable().optional(),
});
export type ProfileInput = z.input<typeof profileShape>;

export async function saveProfile(input: ProfileInput): Promise<Result> {
  const session = await getSession();
  if (!session) return fail(SIGNED_OUT);
  const parsed = profileShape.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { id, pin, ...d } = parsed.data;
  const viewer = await getViewer();
  const household = await db.select({ id: profiles.id, isKids: profiles.isKids }).from(profiles).where(eq(profiles.userId, session.user.id));
  // Only an adult profile can manage profiles, once the household has any.
  if (household.length && (!viewer || viewer.profile.isKids)) return fail(KIDS);
  if (d.isKids && !household.some((p) => !p.isKids && p.id !== id)) return fail("Keep at least one adult profile.");
  const values = {
    ...d,
    maxMaturity: d.isKids ? Math.min(d.maxMaturity, 1) : d.maxMaturity,
    ...(pin === undefined ? {} : { pinHash: pin === null ? null : hashPin(pin), pinFailures: 0, pinLockedUntil: null }),
  };
  if (id) {
    await db.update(profiles).set(values).where(and(eq(profiles.id, id), eq(profiles.userId, session.user.id)));
  } else {
    if (household.length >= 6) return fail("An account can have up to six profiles.");
    // The first profile goes through onboarding; later ones inherit the household's services.
    await db.insert(profiles).values({ ...values, userId: session.user.id, onboarded: household.length > 0 });
  }
  refresh();
  return done;
}

export async function deleteProfile(id: string) {
  return act(uuid, id, async (pid, viewer) => {
    if (viewer.profile.isKids) return fail(KIDS);
    if (pid === viewer.profile.id) return fail("Switch to another profile before deleting this one.");
    await db.delete(profiles).where(and(eq(profiles.id, pid), eq(profiles.userId, viewer.user.id)));
    refresh();
    return done;
  });
}

export async function chooseProfile(input: { id: string; pin?: string }): Promise<Result> {
  const session = await getSession();
  if (!session) return fail(SIGNED_OUT);
  const parsed = z.object({ id: uuid, pin: z.string().max(8).optional() }).safeParse(input);
  if (!parsed.success) return fail("Unknown profile.");
  const [profile] = await db.select().from(profiles).where(and(eq(profiles.id, parsed.data.id), eq(profiles.userId, session.user.id)));
  if (!profile) return fail("That profile no longer exists.");
  if (profile.pinHash) {
    if (profile.pinLockedUntil && profile.pinLockedUntil > new Date()) return fail("Too many wrong PINs. Try again in a few minutes.");
    if (!checkPin(parsed.data.pin ?? "", profile.pinHash)) {
      await db.update(profiles).set({
        pinFailures: sql`${profiles.pinFailures} + 1`,
        pinLockedUntil: sql`case when (${profiles.pinFailures} + 1) % 5 = 0 then now() + interval '5 minutes' else null end`,
      }).where(eq(profiles.id, profile.id));
      return fail("That PIN isn't right.");
    }
    if (profile.pinFailures) await db.update(profiles).set({ pinFailures: 0 }).where(eq(profiles.id, profile.id));
  }
  await db.insert(activeProfiles).values({ sessionId: session.session.id, profileId: profile.id })
    .onConflictDoUpdate({ target: activeProfiles.sessionId, set: { profileId: profile.id } });
  refresh();
  return done;
}

export async function setOnlyMine(on: boolean) {
  return act(z.boolean(), on, async (value, viewer) => {
    await db.update(profiles).set({ onlyMyServices: value }).where(eq(profiles.id, viewer.profile.id));
    refresh();
    return done;
  });
}

export async function finishOnboarding(input: { services: string[]; genres: string[]; region: string }) {
  const shape = z.object({
    services: z.array(z.string().refine((id) => getProvider(id)?.paid)).max(30),
    genres: z.array(z.enum(GENRES)),
    region: z.string().refine((r) => r in REGIONS),
  });
  return act(shape, input, async (d, viewer) => {
    if (d.services.length) {
      await db.insert(subscriptions).values(d.services.map((providerId) => ({ userId: viewer.user.id, providerId }))).onConflictDoNothing();
    }
    await db.update(profiles).set({ favoriteGenres: d.genres, region: d.region, onboarded: true }).where(eq(profiles.id, viewer.profile.id));
    refresh();
    return done;
  });
}

/* ---------- Notifications ---------- */

export async function markNotificationsRead() {
  return act(z.undefined(), undefined, async (_, viewer) => {
    await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.profileId, viewer.profile.id), isNull(notifications.readAt)));
    return done;
  });
}

/* ---------- Watch Together ---------- */

export async function createParty(input: { titleId: string; startsAt: string }) {
  return act(z.object({ titleId, startsAt: z.iso.datetime("Choose a start time.") }), input, (d, viewer) =>
    withTitle(d.titleId, viewer, async (title): Promise<Result<{ code: string }>> => {
      await ensureSaved(title);
      const code = newCode();
      await db.transaction(async (tx) => {
        const [party] = await tx.insert(parties).values({ code, hostId: viewer.profile.id, titleId: title.id, startsAt: new Date(d.startsAt) }).returning({ id: parties.id });
        await tx.insert(partyMembers).values({ partyId: party.id, profileId: viewer.profile.id });
      });
      return { ok: true, data: { code } };
    }));
}

const forParty = async (code: string, viewer: Viewer) => {
  const party = await findParty(code);
  return party && (await isMember(party.id, viewer.profile.id)) ? party : null;
};
const code = z.string().max(40);
const NO_PARTY = "This watch party has ended.";

export async function joinParty(input: string) {
  return act(code, input, async (c, viewer) => {
    const party = await findParty(c);
    if (!party) return fail(NO_PARTY);
    return withTitle(party.titleId, viewer, async (title) => {
      await db.insert(partyMembers).values({ partyId: party.id, profileId: viewer.profile.id }).onConflictDoNothing();
      if (party.hostId !== viewer.profile.id)
        await notify(party.hostId, [{ kind: "party", href: `/party/${party.code}`, body: `${viewer.profile.name} joined your ${title.name} party`, dedupeKey: `party:${party.id}:${viewer.profile.id}` }]);
      revalidatePath(`/party/${c}`);
      return done;
    });
  });
}

export async function setPartyReady(input: { code: string; ready: boolean }) {
  return act(z.object({ code, ready: z.boolean() }), input, async (d, viewer) => {
    const party = await forParty(d.code, viewer);
    if (!party) return fail(NO_PARTY);
    await db.update(partyMembers).set({ ready: d.ready }).where(and(eq(partyMembers.partyId, party.id), eq(partyMembers.profileId, viewer.profile.id)));
    return done;
  });
}

export async function sendPartyMessage(input: { code: string; body: string }) {
  return act(z.object({ code, body: z.string().trim().min(1).max(400, "Keep messages under 400 characters.") }), input, async (d, viewer) => {
    const party = await forParty(d.code, viewer);
    if (!party) return fail(NO_PARTY);
    await db.insert(partyMessages).values({ partyId: party.id, profileId: viewer.profile.id, body: d.body });
    return done;
  });
}

export async function setPartyPlayhead(input: { code: string; playing: boolean; positionSec: number }) {
  return act(z.object({ code, playing: z.boolean(), positionSec: z.number().min(0).max(100_000) }), input, async (d, viewer) => {
    const party = await forParty(d.code, viewer);
    if (!party) return fail(NO_PARTY);
    if (party.hostId !== viewer.profile.id) return fail("Only the host controls playback.");
    await db.update(parties).set({ playing: d.playing, positionSec: d.positionSec, stateAt: new Date() }).where(eq(parties.id, party.id));
    return done;
  });
}

export async function clearEpisode(input: { titleId: string; season: number; episode: number }) {
  return act(z.object({ titleId, season: z.int().min(0), episode: z.int().min(0) }), input, async (d, viewer) => {
    await db.delete(progress).where(and(
      eq(progress.profileId, viewer.profile.id), eq(progress.titleId, d.titleId), eq(progress.season, d.season), eq(progress.episode, d.episode),
    ));
    refresh();
    return done;
  });
}
