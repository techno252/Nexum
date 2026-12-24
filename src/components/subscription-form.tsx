"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { removeSubscription, saveSubscription, type SubscriptionInput } from "@/actions";
import type { Subscription } from "@/lib/types";
import { providerName } from "@/providers";
import { ProviderBadge } from "./provider-badge";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Field, Input, Select } from "./ui/field";

export function SubscriptionDialog({ providerId, current, startOpen }: { providerId: string; current?: Subscription; startOpen?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(Boolean(startOpen));
  const [status, setStatus] = useState<SubscriptionInput["status"]>(current ? (current.status === "expired" ? "cancelled" : current.status) : "active");
  const [pending, start] = useTransition();
  const name = providerName(providerId);
  const finish = (message: string) => { toast(message); setOpen(false); if (startOpen) router.replace("/services", { scroll: false }); };
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o && startOpen) router.replace("/services", { scroll: false }); }}>
      <DialogTrigger asChild>
        {current ? <Button variant="glass" size="sm">{current.status === "expired" ? "Renew" : "Edit"}</Button> : (
          <button type="button" className="flex w-full items-center gap-3 rounded-2xl border border-dashed p-3.5 text-left font-semibold text-muted transition hover:bg-white/5 hover:text-text"><ProviderBadge id={providerId} size="md" lit={false} /><span className="min-w-0 flex-1 truncate">{name}</span><Plus className="size-5" /></button>
        )}
      </DialogTrigger>
      <DialogContent title={current ? `${name} subscription` : `Add ${name}`} description={`${name} has no way for other apps to check your plan, so these details come from you. Only the status is needed.`}>
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const text = (k: string) => String(form.get(k) ?? "").trim() || null;
          const price = text("price");
          start(async () => {
            const r = await saveSubscription({
              providerId, status, plan: text("plan"), priceCents: price === null ? null : Math.round(Number(price) * 100),
              currency: text("currency") as SubscriptionInput["currency"], cycle: text("cycle") as SubscriptionInput["cycle"],
              renewsOn: status === "active" ? text("renewsOn") : null, endsOn: status === "cancelled" ? text("endsOn") : null,
            });
            if (r.ok) finish(current ? `${name} updated` : `${name} added`); else toast.error(r.error);
          });
        }}>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as SubscriptionInput["status"])}>
              <option value="active">Active</option><option value="paused">Paused</option><option value="cancelled">Cancelled</option>
            </Select>
          </Field>
          <div className="grid grid-cols-[1fr_6.5rem_8rem] gap-3">
            <Field label="Price"><Input name="price" type="number" step="0.01" min="0" inputMode="decimal" placeholder="Optional" defaultValue={current?.priceCents != null ? (current.priceCents / 100).toFixed(2) : ""} /></Field>
            <Field label="Currency"><Select name="currency" defaultValue={current?.currency ?? "USD"}>{["USD", "EUR", "GBP", "CAD", "AUD"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="Billed"><Select name="cycle" defaultValue={current?.cycle ?? "monthly"}><option value="monthly">Monthly</option><option value="yearly">Yearly</option></Select></Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Plan name"><Input name="plan" maxLength={60} placeholder="Optional" defaultValue={current?.plan ?? ""} /></Field>
            {status === "active" && <Field label="Next renewal"><Input name="renewsOn" type="date" defaultValue={current?.renewsOn ?? ""} /></Field>}
            {status === "cancelled" && <Field label="Access ends"><Input name="endsOn" type="date" required defaultValue={current?.endsOn ?? ""} /></Field>}
          </div>
          <div className="flex justify-between gap-3 pt-2">
            <Button type="submit" disabled={pending}>{current ? "Save changes" : `Add ${name}`}</Button>
            {current && <Button variant="danger" disabled={pending} onClick={() => start(async () => { const r = await removeSubscription(providerId); if (r.ok) finish(`${name} removed`); else toast.error(r.error); })}>Remove</Button>}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
