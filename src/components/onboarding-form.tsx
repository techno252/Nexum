"use client";

import { Check } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { finishOnboarding } from "@/actions";
import { GENRES, REGIONS } from "@/lib/genres";
import { cn } from "@/lib/utils";
import { providersIn } from "@/providers";
import { ProviderBadge } from "./provider-badge";
import { Button } from "./ui/button";
import { Chip, Field, Select } from "./ui/field";

const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function OnboardingForm({ next }: { next: string }) {
  const [region, setRegion] = useState("US");
  const [services, setServices] = useState<string[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const available = providersIn(region).filter((p) => p.paid);
  return (
    <div className="space-y-12">
      <Field label="Where do you watch from?" className="max-w-xs"><Select value={region} onChange={(e) => setRegion(e.target.value)}>{Object.entries(REGIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      <fieldset>
        <legend className="display text-xl">Which services do you have?</legend>
        <p className="mt-2 mb-5 text-muted">Nexum only needs to know that you have them. It never asks for those passwords.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {available.map((p) => {
            const on = services.includes(p.id);
            return (
              <button key={p.id} type="button" aria-pressed={on} onClick={() => setServices(flip(services, p.id))}
                className={cn("flex items-center gap-3 rounded-2xl border p-3.5 text-left font-semibold transition", on ? "border-lit bg-lit/8" : "bg-surface text-muted hover:bg-raised")}>
                <ProviderBadge id={p.id} size="md" lit={on} /><span className="min-w-0 flex-1 truncate">{p.name}</span>{on && <Check className="size-5 text-lit" />}
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="display text-xl">What do you like to watch?</legend>
        <div className="mt-5 flex flex-wrap gap-2">{GENRES.map((g) => <Chip key={g} on={genres.includes(g)} onClick={() => setGenres(flip(genres, g))}>{g}</Chip>)}</div>
      </fieldset>
      <Button size="lg" disabled={pending} onClick={() => start(async () => {
        const picked = services.filter((id) => available.some((p) => p.id === id));
        const r = await finishOnboarding({ services: picked, genres, region });
        if (r.ok) window.location.assign(next); else toast.error(r.error);
      })}>{services.length ? "Start watching" : "Skip for now"}</Button>
    </div>
  );
}
