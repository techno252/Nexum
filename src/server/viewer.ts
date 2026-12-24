import "server-only";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Subscription } from "@/lib/types";
import { safePath } from "@/lib/utils";
import { auth } from "./auth";
import type { Audience } from "./catalog";
import { db, schema } from "./db";
import { hasAccess, toSubscription } from "./subscriptions";

export type Profile = typeof schema.profiles.$inferSelect;

export interface Viewer {
  user: { id: string; name: string; email: string };
  sessionId: string;
  profile: Profile;
  subscriptions: Subscription[];
  audience: Audience;
}

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

async function usage(userId: string) {
  const rows = await db
    .select({ providerId: schema.viewingHistory.providerId, seconds: sql<number>`sum(${schema.viewingHistory.seconds})::int` })
    .from(schema.viewingHistory)
    .innerJoin(schema.profiles, eq(schema.profiles.id, schema.viewingHistory.profileId))
    .where(and(eq(schema.profiles.userId, userId), gte(schema.viewingHistory.at, sql`now() - interval '60 days'`)))
    .groupBy(schema.viewingHistory.providerId)
    .orderBy(desc(sql`sum(${schema.viewingHistory.seconds})`));
  return new Map(rows.map((r) => [r.providerId, r.seconds]));
}

export async function audienceFor(profile: Profile) {
  const [rows, used] = await Promise.all([
    db.select().from(schema.subscriptions).where(eq(schema.subscriptions.userId, profile.userId)).orderBy(schema.subscriptions.createdAt),
    usage(profile.userId),
  ]);
  const subscriptions = rows.map(toSubscription);
  const services = subscriptions
    .filter(hasAccess)
    .map((s) => s.providerId)
    .sort((a, b) => (used.get(b) ?? 0) - (used.get(a) ?? 0));
  const audience: Audience = {
    region: profile.region,
    maxMaturity: profile.maxMaturity,
    services,
    onlyMine: profile.onlyMyServices,
  };
  return { subscriptions, audience };
}

/** The signed-in person and the profile this device is using, or null when either is missing. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const session = await getSession();
  if (!session) return null;
  const [active] = await db
    .select({ profile: schema.profiles })
    .from(schema.activeProfiles)
    .innerJoin(schema.profiles, eq(schema.profiles.id, schema.activeProfiles.profileId))
    .where(and(eq(schema.activeProfiles.sessionId, session.session.id), eq(schema.profiles.userId, session.user.id)));
  if (!active) return null;
  const { id, name, email } = session.user;
  return { user: { id, name, email }, sessionId: session.session.id, profile: active.profile, ...(await audienceFor(active.profile)) };
});

export async function requireViewer(): Promise<Viewer> {
  const next = `?next=${encodeURIComponent(safePath((await headers()).get("x-nexum-path")))}`;
  if (!(await getSession())) redirect(`/sign-in${next}`);
  const viewer = await getViewer();
  if (!viewer) redirect(`/profiles${next}`);
  if (!viewer.profile.onboarded) redirect(`/onboarding${next}`);
  return viewer;
}
