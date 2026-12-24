import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { APIError, createAuthEndpoint, getSessionFromCtx } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { desc, sql } from "drizzle-orm";
import { db, schema } from "./db";

/** The account made for someone who never signed up. It has no password, so it only works in the desktop app. */
export const LOCAL_EMAIL = "me@nexum.local";

const digest = (text: string) => createHash("sha256").update(text).digest();

async function lastUsedAccount() {
  const lastSeen = sql`(select max(${schema.session.updatedAt}) from ${schema.session} where ${schema.session.userId} = ${schema.user.id})`;
  const [account] = await db.select().from(schema.user).orderBy(sql`${lastSeen} desc nulls last`, desc(schema.user.createdAt)).limit(1);
  return account;
}

/**
 * Lets the desktop app open without a password. The app makes a new key each time it starts and gives it
 * only to its own server and window, so no other program or browser tab on the computer can use this.
 */
export const desktopSignIn = (key: string) => ({
  id: "desktop-sign-in",
  endpoints: {
    openDesktop: createAuthEndpoint("/desktop/open", { method: "GET" }, async (ctx) => {
      const given = ctx.headers?.get("x-nexum-desktop") ?? "";
      if (!timingSafeEqual(digest(given), digest(key))) throw new APIError("NOT_FOUND");
      if (!(await getSessionFromCtx(ctx))) {
        const user = (await lastUsedAccount())
          ?? (await ctx.context.internalAdapter.createUser({ name: "Me", email: LOCAL_EMAIL, emailVerified: false }, { method: "anonymous" }));
        const session = await ctx.context.internalAdapter.createSession(user.id);
        await setSessionCookie(ctx, { session, user });
      }
      throw ctx.redirect("/");
    }),
  },
});
