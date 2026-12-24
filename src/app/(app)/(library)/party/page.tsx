import type { Metadata } from "next";
import Link from "next/link";
import { Backdrop } from "@/components/art";
import { LocalTime } from "@/components/local-time";
import { EmptyState, PageHeader } from "@/components/nav";
import { TitleRail } from "@/components/rail";
import { Button } from "@/components/ui/button";
import { toCard } from "@/lib/card";
import { getOpenFilms } from "@/server/catalog";
import { getMyParties } from "@/server/parties";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Watch together" };

export default async function PartiesPage() {
  const viewer = await requireViewer();
  const [parties, open] = await Promise.all([getMyParties(viewer), getOpenFilms(viewer.audience)]);
  return (
    <>
      <PageHeader title="Watch together">Pick a title, set a time and share the link. Films that play inside Nexum stay in sync for everyone. For other services, Nexum counts you down so you can press play together.</PageHeader>
      <div className="gutter">
        {parties.length ? (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {parties.map(({ party, title }) => (
              <li key={party.id}><Link href={`/party/${party.code}`} className="group relative block aspect-video overflow-hidden rounded-card ring-1 ring-white/8">
                <Backdrop art={title.art} className="transition duration-500 ease-out group-hover:scale-[1.04]" /><span className="absolute inset-0 bg-linear-to-t from-black/85 to-transparent" />
                <span className="absolute inset-x-5 bottom-4"><span className="display block text-xl">{title.name}</span><span className="text-sm text-muted"><LocalTime iso={party.startsAt.toISOString()} /></span></span>
              </Link></li>
            ))}
          </ul>
        ) : <EmptyState title="No watch parties planned" action={<Button asChild><Link href="/discover">Choose something</Link></Button>}>Open any title and press the people icon to start one.</EmptyState>}
      </div>
      <div className="mt-16"><TitleRail title="Stays in sync for everyone" note="Free films that play inside Nexum" titles={open.map(toCard)} /></div>
    </>
  );
}
