/** Creates a demo account with two profiles and a few services. For development only: titles always come from TMDB. */
import { eq } from "drizzle-orm";
import { auth } from "../src/server/auth";
import { db, schema, sqlClient } from "../src/server/db";

const EMAIL = "demo@nexum.local";
const PASSWORD = "nexum-demo";

if (process.env.NODE_ENV === "production") throw new Error("The demo account must not be created in production.");

await db.delete(schema.user).where(eq(schema.user.email, EMAIL));
const { user } = await auth.api.signUpEmail({ body: { name: "Maya", email: EMAIL, password: PASSWORD } });
await db.update(schema.profiles).set({ onboarded: true, favoriteGenres: ["Science Fiction", "Mystery"] }).where(eq(schema.profiles.userId, user.id));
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

await sqlClient.end();
console.log(`Demo account ready: ${EMAIL} / ${PASSWORD}`);
