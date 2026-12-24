import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Backdrop } from "@/components/art";
import { JoinButton } from "@/components/join-button";
import { EmptyState } from "@/components/nav";
import { PartyRoom } from "@/components/party-room";
import { toCard } from "@/lib/card";
import { getProvider } from "@/providers";
import { getTitle } from "@/server/catalog";
import { findParty, getPartyState, isMember } from "@/server/parties";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Watch party" };

export default async function PartyPage({ params }: { params: Promise<{ code: string }> }) {
  const [viewer, { code }] = await Promise.all([requireViewer(), params]);
  const party = await findParty(code);
  const title = party && (await getTitle(party.titleId, viewer.audience));
  if (!party || !title) notFound();
  const joined = await isMember(party.id, viewer.profile.id);
  return (
    <div className="relative min-h-dvh">
      <div className="absolute inset-x-0 top-0 h-[70dvh] overflow-hidden"><Backdrop art={title.art} eager className="opacity-45" /><div className="absolute inset-0 bg-linear-to-t from-ground to-ground/30" /></div>
      <div className="gutter relative pt-26">
        {joined ? (
          <>
            <h1 className="display mb-8 text-3xl sm:text-4xl">{title.name}</h1>
            <PartyRoom code={code} title={toCard(title)} videoId={getProvider("youtube")?.embed?.(title)?.videoId ?? null} me={viewer.profile.id} initial={await getPartyState(party, viewer)} />
          </>
        ) : <EmptyState title={`You're invited to watch ${title.name}`} action={<JoinButton kind="party" code={code} />}>Join to see who&apos;s coming, chat, and start together.</EmptyState>}
      </div>
    </div>
  );
}
