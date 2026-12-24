"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { GENRES, LANGUAGES } from "@/lib/genres";
import { cn } from "@/lib/utils";
import { providersIn } from "@/providers";
import { ProviderBadge } from "./provider-badge";
import { Chip, Field, Input, Select } from "./ui/field";
import { useViewer } from "./viewer-provider";

const KEYS = ["kind", "genre", "service", "from", "to", "rating", "lang", "access", "runtime", "sort"];

export function FilterBar({ region, sortable = true }: { region: string; sortable?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const { services } = useViewer();
  const [pending, start] = useTransition();
  const active = KEYS.filter((k) => k !== "sort" && params.get(k)).length;
  const [open, setOpen] = useState(active > 0);

  const update = (change: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(params);
    change(next);
    next.delete("page");
    start(() => router.replace(`${path}?${next}`, { scroll: false }));
  };
  const set = (key: string, value: string) => update((p) => (value ? p.set(key, value) : p.delete(key)));
  const values = (key: string) => (params.get(key) ?? "").split(",").filter(Boolean);
  const flip = (key: string, value: string) => {
    const now = values(key);
    set(key, (now.includes(value) ? now.filter((v) => v !== value) : [...now, value]).join(","));
  };
  const select = (key: string, label: string, options: [string, string][]) => (
    <Field label={label}><Select value={params.get(key) ?? ""} onChange={(e) => set(key, e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
  );
  const list = providersIn(region).sort((a, b) => Number(services.includes(b.id)) - Number(services.includes(a.id)));

  return (
    <div className={cn("transition-opacity", pending && "opacity-60")} aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-2">
        {([["", "Everything"], ["movie", "Movies"], ["tv", "TV shows"]] as const).map(([v, l]) => <Chip key={v} on={(params.get("kind") ?? "") === v} onClick={() => set("kind", v)}>{l}</Chip>)}
        <span className="mx-1 h-6 w-px bg-line max-sm:hidden" />
        <Chip on={params.get("access") === "included"} onClick={() => set("access", params.get("access") === "included" ? "" : "included")}>Included with my services</Chip>
        <Chip on={open} aria-expanded={open} onClick={() => setOpen(!open)}><SlidersHorizontal className="size-4" />Filters{active > 0 && ` (${active})`}</Chip>
        {active > 0 && <button type="button" onClick={() => update((p) => KEYS.forEach((k) => p.delete(k)))} className="flex h-9 items-center gap-1.5 px-2 text-sm text-muted hover:text-text"><X className="size-4" />Clear</button>}
      </div>
      {open && (
        <div className="mt-5 animate-fade space-y-6 rounded-2xl border bg-surface p-5 sm:p-6">
          <fieldset>
            <legend className="mb-2.5 text-sm font-medium text-muted">Service</legend>
            <div className="flex flex-wrap gap-2">{list.map((p) => <Chip key={p.id} className="pl-2" on={values("service").includes(p.id)} onClick={() => flip("service", p.id)}><ProviderBadge id={p.id} />{p.name}</Chip>)}</div>
          </fieldset>
          <fieldset>
            <legend className="mb-2.5 text-sm font-medium text-muted">Genre</legend>
            <div className="flex flex-wrap gap-2">{GENRES.map((g) => <Chip key={g} on={values("genre").includes(g)} onClick={() => flip("genre", g)}>{g}</Chip>)}</div>
          </fieldset>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {select("access", "Availability", [["", "Any"], ["included", "Included or free"], ["free", "Free"], ["rent", "To rent"], ["buy", "To buy"]])}
            {select("rating", "Rating", [["", "Any"], ["6", "6 and up"], ["7", "7 and up"], ["8", "8 and up"], ["8.5", "8.5 and up"]])}
            {select("lang", "Original language", [["", "Any"], ...Object.entries(LANGUAGES)])}
            {select("runtime", "Length", [["", "Any"], ["30", "Under 30 min"], ["60", "Under 1 hour"], ["90", "Under 90 min"], ["120", "Under 2 hours"]])}
            {(["from", "to"] as const).map((k) => (
              <Field key={k} label={k === "from" ? "Released from" : "Released to"}>
                <Input key={params.get(k)} type="number" min={1900} max={2100} placeholder="Any year" defaultValue={params.get(k) ?? ""}
                  onBlur={(e) => e.target.value !== (params.get(k) ?? "") && set(k, e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
              </Field>
            ))}
            {sortable && select("sort", "Sort by", [["", "Most popular"], ["rating", "Highest rated"], ["newest", "Newest"], ["title", "Title"]])}
          </div>
        </div>
      )}
    </div>
  );
}
