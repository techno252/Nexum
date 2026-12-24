import Link from "next/link";
import { ContinueCard } from "@/components/continue-card";
import { Hero } from "@/components/hero";
import { EmptyState } from "@/components/nav";
import { Rail, TitleRail } from "@/components/rail";
import { Button } from "@/components/ui/button";
import { toCard } from "@/lib/card";
import { getContinueWatching } from "@/server/library";
import { getHome } from "@/server/recommendations";
import { requireViewer } from "@/server/viewer";

export default async function Home() {
  const viewer = await requireViewer();
  const [{ featured, rails, recentlyWatched }, unfinished] = await Promise.all([getHome(viewer), getContinueWatching(viewer)]);

  if (!featured.length) {
    return (
      <div className="gutter pt-24">
        <EmptyState title="Nothing to show with these settings" action={<><Button asChild><Link href="/services">Add a service</Link></Button><Button variant="glass" asChild><Link href="/discover">Browse</Link></Button></>}>
          Turn off &ldquo;Only my services&rdquo; at the top of the page to see everything, or add the services you subscribe to.
        </EmptyState>
      </div>
    );
  }
  return (
    <>
      <Hero key={featured.map((t) => t.id).join()} titles={featured.map(toCard)} />
      <div className="relative mt-4 space-y-13">
        {unfinished.length > 0 && (
          <Rail title="Continue watching" action={<Link href="/continue" className="text-sm font-medium text-muted hover:text-text">See all</Link>}>
            {unfinished.slice(0, 12).map((item) => <ContinueCard key={item.title.id} item={{ ...item, title: toCard(item.title) }} className="w-[78vw] max-w-[330px] shrink-0" />)}
          </Rail>
        )}
        {rails.map((r) => <TitleRail key={r.id} title={r.title} note={r.note} titles={r.titles.map(toCard)} />)}
        {recentlyWatched.length > 0 && <TitleRail title="Recently watched" titles={recentlyWatched.map(toCard)} />}
      </div>
    </>
  );
}
