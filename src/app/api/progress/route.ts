import { z } from "zod";
import { canPlayInside } from "@/providers";
import { getTitle } from "@/server/catalog";
import { saveProgress } from "@/server/library";
import { getViewer } from "@/server/viewer";

const body = z.object({
  titleId: z.string().max(120),
  providerId: z.string().max(40),
  season: z.int().min(0),
  episode: z.int().min(0),
  positionSec: z.number().min(0).max(100_000).transform(Math.round),
  durationSec: z.number().min(1).max(100_000).transform(Math.round),
});

/** Heartbeat from the embedded player. A route, not an action, so it survives the page closing. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Signed out" }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid progress" }, { status: 400 });
  const { titleId, ...input } = parsed.data;
  const title = await getTitle(titleId, viewer.audience);
  if (!title || !canPlayInside(title, input.providerId)) return Response.json({ error: "Not playable here" }, { status: 404 });
  return Response.json(await saveProgress(viewer.profile.id, title, { ...input, source: "player" }));
}
