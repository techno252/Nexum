import type { Metadata } from "next";
import Link from "next/link";
import { ContinueCard } from "@/components/continue-card";
import { EmptyState, PageHeader } from "@/components/nav";
import { TitleRail } from "@/components/rail";
import { Button } from "@/components/ui/button";
import { toCard } from "@/lib/card";
import { getContinueWatching, getHistory } from "@/server/library";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Continue Watching" };

export default async function ContinuePage() {
  const viewer = await requireViewer();
  const [items, history] = await Promise.all([getContinueWatching(viewer), getHistory(viewer)]);
  return (
    <>
      <PageHeader title="Continue watching">
        Everything you&apos;ve started, on every service. Films that play inside Nexum save your place automatically. Other services don&apos;t share it, so Nexum remembers what you tell it.
      </PageHeader>
      <div className="gutter">
        {items.length ? (
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">{items.map((item) => <ContinueCard key={item.title.id} item={{ ...item, title: toCard(item.title) }} />)}</div>
        ) : (
          <EmptyState title="Nothing in progress" action={<Button asChild><Link href="/discover">Find something</Link></Button>}>Start a film or an episode and it will wait for you here.</EmptyState>
        )}
      </div>
      {history.length > 0 && <div className="mt-16"><TitleRail title="Recently watched" titles={history.map((h) => toCard(h.title))} /></div>}
    </>
  );
}
