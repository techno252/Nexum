import type { Metadata } from "next";
import Link from "next/link";
import { ConnectLibrary } from "@/components/connect-library";
import { FilterBar } from "@/components/filter-bar";
import { EmptyState } from "@/components/nav";
import { TitleRail } from "@/components/rail";
import { ResultRow } from "@/components/result-row";
import { SearchBox } from "@/components/search-box";
import { accessFor } from "@/lib/access";
import { isUpcoming, toCard } from "@/lib/card";
import { matchesFilters, one, parseFilters, type Params } from "@/lib/filters";
import { GENRES } from "@/lib/genres";
import type { Title } from "@/lib/types";
import { catalogMode, getList, search } from "@/server/catalog";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Search" };
const pill = "inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium text-muted transition hover:bg-white/8 hover:text-text";

export default async function SearchPage({ searchParams }: { searchParams: Promise<Params> }) {
  const [viewer, params] = await Promise.all([requireViewer(), searchParams]);
  const q = (one(params.q) ?? "").trim().slice(0, 100);
  return (
    <div className="pt-24">
      <div className="gutter"><h1 className="sr-only">Search</h1><SearchBox /></div>
      {q ? <Results q={q} params={params} viewer={viewer} /> : (
        <div className="mt-10 space-y-14">
          <section className="gutter">
            <h2 className="display mb-4 text-lg">Browse by genre</h2>
            <div className="flex flex-wrap gap-2">{GENRES.map((g) => <Link key={g} href={`/discover?genre=${encodeURIComponent(g)}`} className={pill}>{g}</Link>)}</div>
          </section>
          <TitleRail title="People are watching" titles={(await getList("trending", viewer.audience)).map(toCard)} />
        </div>
      )}
    </div>
  );
}

async function Results({ q, params, viewer }: { q: string; params: Params; viewer: Awaited<ReturnType<typeof requireViewer>> }) {
  const { titles, people, collections } = await search(q, viewer.audience);
  const { services } = viewer.audience;
  const filters = parseFilters(params);
  const hits = titles.filter((t) => matchesFilters(t, filters, services));
  const mine = hits.filter((t) => !isUpcoming(t) && accessFor(t, services).watchable);
  const elsewhere = hits.filter((t) => !mine.includes(t));
  const group = (heading: string, items: Title[]) => items.length > 0 && (
    <section className="mt-11">
      <h2 className="display text-lg">{heading} <span className="ml-1 text-faint">{items.length}</span></h2>
      {items.map((t) => <ResultRow key={t.id} title={toCard(t)} />)}
    </section>
  );
  return (
    <div className="gutter mt-7">
      <FilterBar region={viewer.profile.region} sortable={false} />
      {(people.length > 0 || collections.length > 0) && (
        <div className="mt-7 flex flex-wrap gap-2">
          {collections.map((c) => <Link key={c.id} href={`/collection/${c.id}`} className={pill}>{c.name}<span className="ml-2 text-faint">{c.count ? `${c.count} titles` : "Collection"}</span></Link>)}
          {people.map((p) => <Link key={p.name} href={`/search?q=${encodeURIComponent(p.name)}`} className={pill}>{p.name}<span className="ml-2 text-faint">{p.knownFor}</span></Link>)}
        </div>
      )}
      {group("You can watch these now", mine)}
      {group(mine.length ? "Everywhere else" : "Not on your services", elsewhere)}
      {!hits.length && !titles.length && catalogMode() === "sample" ? (
        <EmptyState title={`"${q}" isn't in the sample library`} action={<ConnectLibrary />}>
          Nexum isn&apos;t connected to real movies and shows yet, so search only covers made-up titles. To see it work, try <Link href="/search?q=Vanta" className="text-text underline underline-offset-4">Vanta</Link> or <Link href="/search?q=mystery" className="text-text underline underline-offset-4">mystery</Link>.
        </EmptyState>
      ) : !hits.length && (
        <EmptyState title={`Nothing found for "${q}"`}>
          {titles.length ? "Your filters are hiding every result. Clear them to see more." : viewer.audience.onlyMine ? "Only titles on your services are being searched. Turn off “Only my services” to search everything." : "Check the spelling, or try an actor, a director or a genre."}
        </EmptyState>
      )}
    </div>
  );
}
