import type { Metadata } from "next";
import Link from "next/link";
import { Poster } from "@/components/art";
import { EmptyState, PageHeader } from "@/components/nav";
import { ProviderBadge } from "@/components/provider-badge";
import { SaveButton } from "@/components/title-actions";
import { dateLabel, inDays } from "@/lib/format";
import type { Title } from "@/lib/types";
import { daysFromNow } from "@/lib/utils";
import { providerName } from "@/providers";
import { catalogFeatures, getList } from "@/server/catalog";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Coming and going" };

function Row({ title, date, detail }: { title: Title; date: string; detail: React.ReactNode }) {
  return (
    <li className="flex items-center gap-4 border-b py-4 sm:gap-5">
      <time dateTime={date} className="w-14 shrink-0 text-center"><span className="block text-sm text-faint">{dateLabel(date, { month: "short" })}</span><span className="display block text-2xl tabular-nums">{dateLabel(date, { day: "numeric" })}</span></time>
      <Link href={`/title/${title.id}`} className="flex min-w-0 flex-1 items-center gap-4">
        <span className="w-14 shrink-0"><Poster art={title.art} name={title.name} className="rounded-md" /></span>
        <span className="min-w-0"><span className="block truncate font-semibold">{title.name}</span><span className="flex items-center gap-2 text-sm text-muted">{detail}</span></span>
      </Link>
      <SaveButton title={{ id: title.id, name: title.name }} size="icon-sm" />
    </li>
  );
}

export default async function CalendarPage() {
  const { audience } = await requireViewer();
  // Unreleased titles are on no service yet, so "Only my services" would always hide them.
  const [arriving, leaving] = await Promise.all([getList("upcoming", { ...audience, onlyMine: false }), getList("leaving", audience)]);
  const exits = leaving.flatMap((title) => title.offers.filter((o) => o.leavesOn).map((offer) => ({ title, offer })))
    .filter(({ offer }) => audience.services.includes(offer.providerId) || !audience.onlyMine)
    .sort((a, b) => a.offer.leavesOn!.localeCompare(b.offer.leavesOn!));
  return (
    <>
      <PageHeader title="Coming and going">New releases on the way, and titles about to leave a service.</PageHeader>
      <div className="gutter grid grid-cols-1 gap-x-16 gap-y-14 lg:grid-cols-2">
        <section>
          <h2 className="display text-[22px]">Coming up</h2>
          {arriving.length ? <ul className="mt-3">{arriving.map((t) => <Row key={t.id} title={t} date={t.releaseDate!} detail={`${t.kind === "tv" ? "Series" : "Movie"} · ${t.genres.slice(0, 2).join(", ")}`} />)}</ul>
            : <EmptyState title="No releases announced">Check back soon.</EmptyState>}
        </section>
        <section>
          <h2 className="display text-[22px]">Leaving soon</h2>
          {!catalogFeatures().leavingDates ? <p className="mt-5 text-muted">TMDB doesn&apos;t publish when titles leave a service, so Nexum can&apos;t list them. A metadata source that includes leaving dates would fill this in.</p>
            : exits.length ? <ul className="mt-3">{exits.map(({ title, offer }) => (
              <Row key={title.id + offer.providerId} title={title} date={offer.leavesOn!} detail={<><ProviderBadge id={offer.providerId} lit={audience.services.includes(offer.providerId)} />Leaves {providerName(offer.providerId)} {inDays(daysFromNow(offer.leavesOn!))}</>} />
            ))}</ul> : <EmptyState title="Nothing is leaving">Everything on your services is staying put for now.</EmptyState>}
        </section>
      </div>
    </>
  );
}
