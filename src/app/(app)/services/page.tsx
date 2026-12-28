import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/nav";
import { ProviderBadge } from "@/components/provider-badge";
import { SubscriptionDialog } from "@/components/subscription-form";
import { Button } from "@/components/ui/button";
import { dateLabel, inDays, money } from "@/lib/format";
import type { Subscription } from "@/lib/types";
import { cn, daysFromNow } from "@/lib/utils";
import { getProvider, providerName, providersIn } from "@/providers";
import { CAPABILITIES, type Capability, type Support } from "@/providers/types";
import { db, schema } from "@/server/db";
import { serviceUsage } from "@/server/library";
import { monthlyCents, valueOf, type ServiceValue } from "@/server/subscriptions";
import { requireViewer } from "@/server/viewer";
import { eq } from "drizzle-orm";

export const metadata: Metadata = { title: "Services" };

const STATUS: Record<Subscription["status"], string> = { active: "Active", paused: "Paused", cancelled: "Cancelled", expired: "Expired" };
const CAPABILITY: Record<Capability, string> = {
  authentication: "Sign in", subscription: "Plan details", discovery: "Browsing", search: "Search", availability: "Availability", playback: "Plays in Nexum", progress: "Your place",
};
const SUPPORT: Record<Support, string> = { native: "Direct", partner: "Via TMDB", manual: "You enter it", none: "Not offered" };

function verdict(v: ServiceValue, currency: string) {
  const hours = v.hours < 1 ? `${Math.round(v.hours * 60)} min` : `${v.hours.toFixed(1)} hours`;
  const rate = v.centsPerHour !== null ? `, about ${money(v.centsPerHour / 100, currency)} an hour` : "";
  switch (v.verdict) {
    case "unused": return "Nothing watched in the last 30 days. You may be able to pause or cancel it.";
    case "low": return `${hours} in the last 30 days${rate}. That's a lot for what you watch.`;
    case "great": return `${hours} in the last 30 days${rate}. Good value.`;
    case "fair": return `${hours} in the last 30 days${rate}.`;
    default: return v.hours > 0 ? `${hours} in the last 30 days. Add a price to see what it costs per hour.` : "Not enough viewing yet to judge its value.";
  }
}

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ add?: string }> }) {
  const [viewer, { add }] = await Promise.all([requireViewer(), searchParams]);
  const { subscriptions, profile } = viewer;
  const [usage, dates] = await Promise.all([
    serviceUsage(viewer.user.id),
    db.select({ providerId: schema.subscriptions.providerId, createdAt: schema.subscriptions.createdAt }).from(schema.subscriptions).where(eq(schema.subscriptions.userId, viewer.user.id)),
  ]);
  const age = new Map(dates.map((d) => [d.providerId, -daysFromNow(d.createdAt.toISOString())]));
  const available = providersIn(profile.region);
  const missing = available.filter((p) => p.paid && !subscriptions.some((s) => s.providerId === p.id));
  const totals = new Map<string, number>();
  for (const s of subscriptions) if (s.status === "active") totals.set(s.currency, (totals.get(s.currency) ?? 0) + (monthlyCents(s) ?? 0));
  const total = [...totals].filter(([, c]) => c > 0).map(([c, cents]) => money(cents / 100, c)).join(" + ");

  return (
    <>
      <PageHeader title="Services" action={total && <p className="text-right"><span className="display block text-3xl tabular-nums">{total}</span><span className="text-sm text-muted">a month, from the prices you entered</span></p>}>
        The subscriptions your household has. Nexum uses them to work out what you can watch, and never asks for their passwords.
      </PageHeader>
      <div className="gutter space-y-14">
        {subscriptions.length ? (
          <ul className="overflow-hidden rounded-2xl border shadow-card">
            {subscriptions.map((s) => {
              const provider = getProvider(s.providerId);
              if (!provider) return null;
              const used = usage.get(s.providerId);
              const ended = s.status === "expired" || s.status === "paused";
              const value = valueOf(s, used?.seconds ?? 0, age.get(s.providerId) ?? 0);
              const renews = s.renewsOn ? daysFromNow(s.renewsOn) : null;
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-5 gap-y-4 border-b bg-surface p-5 transition-colors duration-300 last:border-b-0 hover:bg-[#18181b]">
                  <ProviderBadge id={s.providerId} size="lg" lit={!ended} />
                  <div className="min-w-0 flex-1 basis-64">
                    <h2 className="flex flex-wrap items-baseline gap-x-3 text-lg font-semibold">{provider.name}{s.plan && <span className="text-sm font-normal text-muted">{s.plan}</span>}</h2>
                    <p className="text-sm text-muted">
                      {[
                        s.status === "active" ? null : STATUS[s.status],
                        s.priceCents !== null && `${money(s.priceCents / 100, s.currency)} ${s.cycle === "monthly" ? "a month" : "a year"}`,
                        renews !== null && s.status === "active" && (renews >= 0 ? `Renews ${dateLabel(s.renewsOn!)}, ${inDays(renews)}` : `Renewal date passed on ${dateLabel(s.renewsOn!)}. Is it still active?`),
                        s.endsOn && `Access ${s.status === "expired" ? "ended" : "ends"} ${dateLabel(s.endsOn)}`,
                      ].filter(Boolean).join(" · ") || "Active"}
                    </p>
                    {!ended && <p className={cn("mt-1 text-sm", value.verdict === "unused" || value.verdict === "low" ? "text-danger" : "text-faint")}>{verdict(value, s.currency)}</p>}
                  </div>
                  <div className="flex gap-2">
                    {!ended && <Button size="sm" variant="ghost" asChild><Link href={`/discover?service=${s.providerId}&access=included`}>See what&apos;s on</Link></Button>}
                    {!profile.isKids && <SubscriptionDialog key={JSON.stringify(s)} providerId={s.providerId} current={s} />}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <EmptyState title="No services yet">Add the ones you subscribe to and every title in Nexum will show whether you can watch it.</EmptyState>}

        {missing.length > 0 && !profile.isKids && (
          <section>
            <h2 className="display mb-4 text-[22px]">Add a service</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{missing.map((p) => <SubscriptionDialog key={p.id + (add === p.id)} providerId={p.id} startOpen={add === p.id} />)}</div>
          </section>
        )}

        <section>
          <h2 className="display text-[22px]">What each service allows</h2>
          <p className="mt-2 mb-5 max-w-2xl text-muted">Most streaming services don&apos;t let other apps play their films or read your account. This is what Nexum can do with each one today.</p>
          <div className="overflow-x-auto rounded-2xl border">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-surface text-muted"><tr><th scope="col" className="px-5 py-3 font-medium">Service</th>{CAPABILITIES.map((c) => <th key={c} scope="col" className="px-3 py-3 font-medium">{CAPABILITY[c]}</th>)}</tr></thead>
              <tbody>
                {available.map((p) => (
                  <tr key={p.id} className="border-t">
                    <th scope="row" className="px-5 py-3 font-semibold"><span className="flex items-center gap-3"><ProviderBadge id={p.id} />{providerName(p.id)}</span></th>
                    {CAPABILITIES.map((c) => { const v = p.capabilities[c]; return <td key={c} className={cn("px-3 py-3", v === "native" ? "font-semibold text-text" : v === "none" ? "text-faint" : "text-muted")}>{c === "playback" && v === "none" ? "Opens its app" : c === "subscription" && v === "none" ? "Not needed" : SUPPORT[v]}</td>; })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
