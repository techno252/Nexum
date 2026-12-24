import { db, schema } from "@/server/db";
import { syncNotifications } from "@/server/notifications";

/** Lets a scheduler refresh everyone's notifications, including people who are not online. */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const profiles = await db.select().from(schema.profiles);
  let failed = 0;
  for (const profile of profiles) {
    await syncNotifications(profile).catch((error) => {
      failed++;
      console.error("Notification sync failed for profile", profile.id, error);
    });
  }
  return Response.json({ checked: profiles.length, failed });
}
