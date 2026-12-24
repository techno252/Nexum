/** Creates a demo household so every feature has something to show. For development only. */
import { eq } from "drizzle-orm";
import { auth } from "../src/server/auth";
import { ensureSaved, getTitle, type Audience } from "../src/server/catalog";
import { db, schema, sqlClient } from "../src/server/db";

const EMAIL = "demo@nexum.local";
const PASSWORD = "nexum-demo";

if (process.env.NODE_ENV === "production") throw new Error("The demo account must not be created in production.");

await db.delete(schema.user).where(eq(schema.user.email, EMAIL));
const { user } = await auth.api.signUpEmail({ body: { name: "Maya", email: EMAIL, password: PASSWORD } });
const [maya] = await db.update(schema.profiles).set({ onboarded: true, favoriteGenres: ["Science Fiction", "Mystery"] }).where(eq(schema.profiles.userId, user.id)).returning();
await db.insert(schema.profiles).values({ userId: user.id, name: "Theo", color: "#3f7f4f", isKids: true, maxMaturity: 1, onboarded: true });

const DAY = 86_400_000;
const date = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const plan = { userId: user.id, createdAt: new Date(Date.now() - 200 * DAY) };
await db.insert(schema.subscriptions).values([
  { ...plan, providerId: "netflix", plan: "Standard", priceCents: 1799, renewsOn: date(2) },
  { ...plan, providerId: "max", plan: "Standard", priceCents: 1849, renewsOn: date(17) },
  { ...plan, providerId: "disney-plus", plan: "Premium", priceCents: 1899, renewsOn: date(11) },
  { ...plan, providerId: "paramount-plus", priceCents: 1299, renewsOn: date(23) },
  { ...plan, providerId: "peacock", status: "cancelled", endsOn: date(-12) },
]);

const who: Audience = { region: "US", maxMaturity: 4, services: ["netflix", "max", "disney-plus", "paramount-plus"], onlyMine: false };
const title = async (id: string) => {
  const found = await getTitle(id, who);
  if (!found) throw new Error(`Unknown title ${id}`);
  await ensureSaved(found);
  return found;
};

/** [title, service, days ago, fraction watched, season, episode] */
const watched: [string, string, number, number, number, number][] = [
  ["sample-lanternfish", "max", 0.2, 0.55, 1, 4], ["sample-lanternfish", "max", 1, 1, 1, 3], ["sample-lanternfish", "max", 2, 1, 1, 2],
  ["open-tears-of-steel", "youtube", 0.6, 0.4, 0, 0],
  ["sample-kitsune-protocol", "netflix", 1.4, 1, 2, 5], ["sample-kitsune-protocol", "netflix", 3, 1, 2, 4], ["sample-kitsune-protocol", "netflix", 4, 1, 2, 3],
  ["sample-iron-psalm", "netflix", 5, 0.32, 0, 0], ["sample-salt-meridian", "max", 8, 1, 0, 0], ["sample-vanta", "netflix", 10, 1, 0, 0],
  ["sample-saltwater-kings", "netflix", 14, 1, 1, 1], ["sample-grand-hotel-antarctica", "disney-plus", 20, 1, 0, 0],
];
for (const [id, providerId, ago, fraction, season, episode] of watched) {
  const t = await title(id);
  const at = new Date(Date.now() - ago * DAY);
  const durationSec = (t.runtime ?? 45) * 60;
  const seconds = Math.round(durationSec * fraction);
  const key = { profileId: maya.id, titleId: id, season, episode, providerId };
  await db.insert(schema.progress).values({ ...key, positionSec: seconds, durationSec, completed: fraction === 1, source: providerId === "youtube" ? "player" : "manual", updatedAt: at });
  await db.insert(schema.viewingHistory).values({ ...key, seconds, at });
  if (fraction === 1 && t.kind === "movie") await db.insert(schema.titleStates).values({ profileId: maya.id, titleId: id, watchedAt: at }).onConflictDoNothing();
}
for (const [id, rating] of [["sample-salt-meridian", 2], ["sample-lanternfish", 2], ["sample-vanta", 1]] as const) {
  await db.insert(schema.titleStates).values({ profileId: maya.id, titleId: id, rating }).onConflictDoUpdate({ target: [schema.titleStates.profileId, schema.titleStates.titleId], set: { rating } });
}

const [saved] = await db.insert(schema.lists).values({ ownerId: maya.id, name: "Watchlist", isWatchlist: true }).returning();
const [rainy] = await db.insert(schema.lists).values({ ownerId: maya.id, name: "Rainy Sundays" }).returning();
const items: [string, string][] = [
  [saved.id, "sample-the-quiet-floor"], [saved.id, "sample-the-cartographer-s-shadow"], [saved.id, "sample-last-boat-to-elsinore"], [saved.id, "sample-kestrel"], [saved.id, "sample-perihelion"],
  [rainy.id, "sample-nine-kinds-of-rain"], [rainy.id, "sample-the-violet-hour"], [rainy.id, "open-spring"],
];
for (const [listId, titleId] of items) {
  const t = await title(titleId);
  await db.insert(schema.listItems).values({ listId, titleId, addedBy: maya.id, knownServices: t.offers.map((o) => o.providerId).filter((p) => p !== "max") });
}
await sqlClient.end();
console.log(`Demo account ready: ${EMAIL} / ${PASSWORD}`);
