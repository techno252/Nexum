import "server-only";
import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { inDays } from "@/lib/format";
import { daysFromNow } from "@/lib/utils";
import { providerName } from "@/providers";
import { getTitles } from "./catalog";
import { db, schema } from "./db";
import { getLists } from "./library";
import { audienceFor, type Profile } from "./viewer";

const { notifications, listItems } = schema;
type NewNotification = Omit<typeof notifications.$inferInsert, "profileId">;

/** Works out what is worth telling a profile. Safe to run repeatedly: each fact has one dedupe key. */
export async function syncNotifications(profile: Profile) {
  const { audience, subscriptions } = await audienceFor(profile);
  const lists = await getLists(profile.id);
  const items = await db.select().from(listItems).where(inArray(listItems.listId, lists.map((l) => l.id)));
  const titles = await getTitles([...new Set(items.map((i) => i.titleId))], audience);
  const today = new Date().toISOString().slice(0, 10);
  const found: NewNotification[] = [];

  for (const title of titles) {
    const href = `/title/${title.id}`;
    const known = new Set(items.filter((i) => i.titleId === title.id).flatMap((i) => i.knownServices));
    for (const offer of title.offers) {
      if (offer.type !== "subscription" || !audience.services.includes(offer.providerId)) continue;
      const service = providerName(offer.providerId);
      if (!known.has(offer.providerId))
        found.push({ kind: "available", href, body: `${title.name} is now on your ${service}`, dedupeKey: `available:${title.id}:${offer.providerId}` });
      const left = offer.leavesOn ? daysFromNow(offer.leavesOn) : null;
      if (left !== null && left >= 0 && left <= 14)
        found.push({ kind: "leaving", href, body: `${title.name} leaves ${service} ${inDays(left)}`, dedupeKey: `leaving:${title.id}:${offer.providerId}:${offer.leavesOn}` });
    }
    if (title.releaseDate === today)
      found.push({ kind: "available", href, body: `${title.name} is out today`, dedupeKey: `release:${title.id}` });
  }
  if (!profile.isKids) {
    for (const s of subscriptions) {
      const left = s.status === "active" && s.renewsOn ? daysFromNow(s.renewsOn) : null;
      if (left !== null && left >= 0 && left <= 3)
        found.push({ kind: "renewal", href: "/services", body: `${providerName(s.providerId)} renews ${inDays(left)}`, dedupeKey: `renewal:${s.providerId}:${s.renewsOn}` });
    }
  }
  await notify(profile.id, found);
}

export async function notify(profileId: string, items: NewNotification[]) {
  if (items.length) await db.insert(notifications).values(items.map((n) => ({ ...n, profileId }))).onConflictDoNothing();
}

export async function getNotifications(profileId: string) {
  const [items, [{ unread }]] = await Promise.all([
    db.select({ id: notifications.id, kind: notifications.kind, body: notifications.body, href: notifications.href, readAt: notifications.readAt, createdAt: notifications.createdAt })
      .from(notifications).where(eq(notifications.profileId, profileId)).orderBy(desc(notifications.createdAt)).limit(30),
    db.select({ unread: count() }).from(notifications).where(and(eq(notifications.profileId, profileId), isNull(notifications.readAt))),
  ]);
  return { items, unread };
}
