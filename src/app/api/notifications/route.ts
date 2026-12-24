import { getNotifications, syncNotifications } from "@/server/notifications";
import { getViewer } from "@/server/viewer";

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Signed out" }, { status: 401 });
  await syncNotifications(viewer.profile);
  return Response.json(await getNotifications(viewer.profile.id));
}
