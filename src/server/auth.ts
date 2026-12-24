import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { hash } from "@/lib/utils";
import { COLORS } from "@/lib/profile-colors";
import { db, schema } from "./db";
import { desktopSignIn } from "./desktop-sign-in";

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, NEXUM_DESKTOP_KEY } = process.env;

export const googleEnabled = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  socialProviders: googleEnabled
    ? { google: { clientId: GOOGLE_CLIENT_ID!, clientSecret: GOOGLE_CLIENT_SECRET! } }
    : {},
  account: { encryptOAuthTokens: true },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await db.insert(schema.profiles).values({ userId: user.id, name: user.name.trim().split(" ")[0].slice(0, 24) || "Me", color: COLORS[hash(user.id) % COLORS.length] });
        },
      },
    },
    session: {
      create: {
        // Skip the profile picker when there is only one door to open.
        after: async (session) => {
          const household = await db.select({ id: schema.profiles.id, pin: schema.profiles.pinHash }).from(schema.profiles).where(eq(schema.profiles.userId, session.userId));
          if (household.length === 1 && !household[0].pin) {
            await db.insert(schema.activeProfiles).values({ sessionId: session.id, profileId: household[0].id }).onConflictDoNothing();
          }
        },
      },
    },
  },
  // The key is set only by the desktop app, so the endpoint does not exist on a website.
  plugins: [...(NEXUM_DESKTOP_KEY ? [desktopSignIn(NEXUM_DESKTOP_KEY)] : []), nextCookies()],
});
