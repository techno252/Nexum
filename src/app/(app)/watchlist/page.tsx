import { Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/nav";
import { TitleGrid } from "@/components/title-card";
import { Avatar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { ListCard, ListTools, NewList } from "@/components/watchlist-tools";
import { accessFor } from "@/lib/access";
import { isUpcoming, toCard } from "@/lib/card";
import type { Title } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getListPeople, getLists, getListTitles, getMarks } from "@/server/library";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "My Watchlist" };

export default async function WatchlistPage({ searchParams }: { searchParams: Promise<{ list?: string }> }) {
  const [viewer, { list: wanted }] = await Promise.all([requireViewer(), searchParams]);
  const lists = await getLists(viewer.profile.id);
  const list = lists.find((l) => l.id === wanted) ?? lists[0];
  const [items, marks, people] = await Promise.all([getListTitles(list.id, viewer), getMarks(viewer.profile.id), list.isWatchlist ? [] : getListPeople(list.id)]);

  const { services } = viewer.audience;
  const groups: Record<string, Title[]> = { "Ready to watch": [], "Not on your services": [], "Coming soon": [], Watched: [] };
  for (const { title } of items) {
    const key = marks.watched.includes(title.id) ? "Watched" : isUpcoming(title) ? "Coming soon" : accessFor(title, services).watchable ? "Ready to watch" : "Not on your services";
    groups[key].push(title);
  }
  return (
    <>
      <PageHeader title={list.isWatchlist ? "My watchlist" : list.name} action={!list.isWatchlist && <ListTools list={list} owner={list.ownerId === viewer.profile.id} />}>
        {list.isWatchlist ? "One list for every service. Each title appears once, however many places have it." : `${items.length} ${items.length === 1 ? "title" : "titles"}`}
      </PageHeader>
      <div className="gutter">
        <div className="mb-10 flex flex-wrap items-center gap-2">
          {lists.map((l) => (
            <Link key={l.id} href={l.isWatchlist ? "/watchlist" : `/watchlist?list=${l.id}`} aria-current={l.id === list.id ? "page" : undefined}
              className={cn("flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium transition", l.id === list.id ? "border-transparent bg-text text-ground" : "text-muted hover:bg-white/8 hover:text-text")}>
              {l.shareCode && <Users className="size-3.5" />}{l.name}<span className="opacity-60">{l.size}</span>
            </Link>
          ))}
          <NewList />
          {people.length > 1 && <span className="ml-auto flex -space-x-2">{people.map((p) => <span key={p.id} title={p.name}><Avatar name={p.name} color={p.color} className="size-9 text-sm ring-2 ring-ground" /></span>)}</span>}
        </div>
        {!items.length ? (
          <EmptyState title="Nothing saved yet" action={<Button asChild><Link href="/discover">Browse titles</Link></Button>}>
            {list.isWatchlist ? "Press + on any title to save it. Nexum will tell you when it reaches a service you have." : "Open any title and choose “Add to a list”."}
          </EmptyState>
        ) : list.isWatchlist ? (
          <div className="space-y-14">
            {Object.entries(groups).filter(([, t]) => t.length).map(([name, titles]) => (
              <section key={name}><h2 className="display mb-5 text-lg">{name} <span className="ml-1 text-faint">{titles.length}</span></h2><TitleGrid titles={titles.map(toCard)} /></section>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(9.5rem,42vw),1fr))] gap-x-5 gap-y-9 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
            {items.map(({ title, addedBy }) => <ListCard key={title.id} listId={list.id} title={toCard(title)} addedBy={people.length > 1 ? addedBy : null} />)}
          </div>
        )}
      </div>
    </>
  );
}
