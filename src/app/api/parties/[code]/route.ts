import { findParty, getPartyState, isMember } from "@/server/parties";
import { getViewer } from "@/server/viewer";

export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Signed out" }, { status: 401 });
  const party = await findParty((await params).code);
  if (!party || !(await isMember(party.id, viewer.profile.id))) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(await getPartyState(party, viewer));
}
