import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/filter-bar";
import { EmptyState, PageHeader } from "@/components/nav";
import { Surprise } from "@/components/surprise";
import { TitleGrid } from "@/components/title-card";
import { Button } from "@/components/ui/button";
import { toCard } from "@/lib/card";
import { parseFilters } from "@/lib/filters";
import { uniqueBy } from "@/lib/utils";
import { discover } from "@/server/catalog";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Discover" };

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [viewer, params] = await Promise.all([requireViewer(), searchParams]);
  const filters = parseFilters(params);
  const page = Math.max(1, Math.min(10, Math.floor(Number(params.page)) || 1));
  const pages = await Promise.all(Array.from({ length: page }, (_, i) => discover(filters, viewer.audience, i + 1)));
  const titles = uniqueBy(pages.flatMap((p) => p.titles), (t) => t.id);
  const more = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
  more.set("page", String(page + 1));

  return (
    <>
      <PageHeader title="Discover" action={<Surprise />}>Filter every service at once, or let Nexum choose something you can watch right now.</PageHeader>
      <div className="gutter space-y-9">
        <FilterBar region={viewer.profile.region} />
        {titles.length ? <TitleGrid titles={titles.map(toCard)} /> : (
          <EmptyState title="No matches" action={<Button variant="glass" asChild><Link href="/discover">Clear filters</Link></Button>}>Try fewer genres, a wider range of years, or more services.</EmptyState>
        )}
        {pages.at(-1)!.hasMore && page < 10 && <div className="text-center"><Button variant="glass" asChild><Link href={`/discover?${more}`} scroll={false}>Show more</Link></Button></div>}
      </div>
    </>
  );
}
