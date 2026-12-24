import "server-only";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { accessFor } from "@/lib/access";
import { providerName } from "@/providers";
import { getTitle } from "./catalog";
import { db, schema } from "./db";
import { audienceFor, type Viewer } from "./viewer";

const { parties, partyMembers, partyMessages, profiles } = schema;

export interface PartyState {
  startsAt: string;
  playing: boolean;
  /** Where the shared playhead is at the moment of this response. */
  positionSec: number;
  isHost: boolean;
  members: { id: string; name: string; color: string; ready: boolean; host: boolean; here: boolean; watchesOn: string | null }[];
  messages: { id: string; name: string; color: string; body: string; at: string }[];
}

export async function findParty(code: string) {
  const [party] = await db.select().from(parties).where(eq(parties.code, code));
  return party ?? null;
}
export type Party = NonNullable<Awaited<ReturnType<typeof findParty>>>;

export async function isMember(partyId: string, profileId: string) {
  const rows = await db.select({ x: sql`1` }).from(partyMembers).where(and(eq(partyMembers.partyId, partyId), eq(partyMembers.profileId, profileId)));
  return rows.length > 0;
}

export const playhead = (p: Pick<Party, "playing" | "positionSec" | "stateAt">, now = Date.now()) =>
  p.playing ? p.positionSec + (now - p.stateAt.getTime()) / 1000 : p.positionSec;

export async function getPartyState(party: Party, viewer: Viewer): Promise<PartyState> {
  await db.update(partyMembers).set({ lastSeenAt: new Date() })
    .where(and(eq(partyMembers.partyId, party.id), eq(partyMembers.profileId, viewer.profile.id)));
  const [members, messages] = await Promise.all([
    db.select({ profile: profiles, ready: partyMembers.ready, lastSeenAt: partyMembers.lastSeenAt })
      .from(partyMembers).innerJoin(profiles, eq(profiles.id, partyMembers.profileId))
      .where(eq(partyMembers.partyId, party.id)).orderBy(partyMembers.lastSeenAt),
    db.select({ id: partyMessages.id, name: profiles.name, color: profiles.color, body: partyMessages.body, at: partyMessages.createdAt })
      .from(partyMessages).innerJoin(profiles, eq(profiles.id, partyMessages.profileId))
      .where(eq(partyMessages.partyId, party.id)).orderBy(desc(partyMessages.createdAt)).limit(60),
  ]);
  return {
    startsAt: party.startsAt.toISOString(),
    playing: party.playing,
    positionSec: playhead(party),
    isHost: party.hostId === viewer.profile.id,
    members: await Promise.all(members.sort((a, b) => a.profile.name.localeCompare(b.profile.name)).map(async ({ profile, ready, lastSeenAt }) => {
      const { audience } = await audienceFor(profile);
      const title = await getTitle(party.titleId, audience);
      const access = title && accessFor(title, audience.services);
      return {
        id: profile.id, name: profile.name, color: profile.color, ready,
        host: profile.id === party.hostId,
        here: Date.now() - lastSeenAt.getTime() < 15_000,
        watchesOn: access?.watchable ? providerName(access.best!.providerId) : null,
      };
    })),
    messages: messages.reverse().map((m) => ({ ...m, at: m.at.toISOString() })),
  };
}

export const getMyParties = async (viewer: Viewer) => {
  const rows = await db.select({ party: parties }).from(partyMembers)
    .innerJoin(parties, eq(parties.id, partyMembers.partyId))
    .where(and(eq(partyMembers.profileId, viewer.profile.id), gte(parties.startsAt, sql`now() - interval '6 hours'`)))
    .orderBy(parties.startsAt);
  const withTitles = await Promise.all(rows.map(async ({ party }) => ({ party, title: await getTitle(party.titleId, viewer.audience) })));
  return withTitles.flatMap(({ party, title }) => (title ? [{ party, title }] : []));
};
