"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CardTitle } from "@/lib/card";
import { lengthLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AccessLabel } from "./access-label";
import { Backdrop, Poster } from "./art";
import { ProviderBadge } from "./provider-badge";
import { SaveButton, WatchButton, WatchedButton } from "./title-actions";
import { useViewer } from "./viewer-provider";

export function ServiceBadges({ title, max = 4 }: { title: Pick<CardTitle, "offers">; max?: number }) {
  const { services } = useViewer();
  const lit = new Map<string, boolean>();
  for (const o of title.offers) lit.set(o.providerId, lit.get(o.providerId) || o.type === "free" || o.type === "ads" || (o.type === "subscription" && services.includes(o.providerId)));
  const all = [...lit].sort((a, b) => Number(b[1]) - Number(a[1]));
  if (!all.length) return null;
  return (
    <span className="flex items-center gap-1">
      {all.slice(0, max).map(([id, on]) => <ProviderBadge key={id} id={id} lit={on} />)}
      {all.length > max && <span className="text-xs text-faint">+{all.length - max}</span>}
    </span>
  );
}

export const Rating = ({ value, className }: { value: number | null; className?: string }) =>
  value === null ? null : (
    <span className={cn("inline-flex items-center gap-1 tabular-nums", className)}>
      <Star aria-hidden className="size-[0.85em]" fill="currentColor" /><span className="sr-only">Rated </span>{value.toFixed(1)}
    </span>
  );

export function MetaLine({ title, className }: { title: CardTitle; className?: string }) {
  const parts = [title.year, title.certification, lengthLabel(title), title.kind === "tv" ? "Series" : null].filter(Boolean);
  return (
    <p className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted", className)}>
      <Rating value={title.rating} className="font-semibold text-text" />
      {parts.map((p) => <span key={String(p)}>{p}</span>)}
    </p>
  );
}

/* ---------- Hover preview: one shared layer, so carousels never clip it ---------- */

type Show = (title: CardTitle, anchor: DOMRect) => void;
const PreviewContext = createContext<{ show: Show; hide(): void }>({ show() {}, hide() {} });
const WIDTH = 348;

export function PreviewLayer({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState<{ title: CardTitle; left: number; top: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(null), 90);
  }, []);
  const show = useCallback<Show>((title, box) => {
    clearTimeout(timer.current);
    if (!window.matchMedia("(hover: hover) and (min-width: 768px)").matches) return;
    timer.current = setTimeout(() => {
      const clamp = (v: number, max: number) => Math.max(12, Math.min(v, max));
      setOpen({
        title,
        left: clamp(box.left + box.width / 2 - WIDTH / 2, window.innerWidth - WIDTH - 12),
        top: clamp(box.top + box.height / 2 - 230, window.innerHeight - 460),
      });
    }, 420);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(null);
    window.addEventListener("scroll", close, { passive: true, capture: true });
    return () => window.removeEventListener("scroll", close, { capture: true });
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const [value] = useState(() => ({ show, hide }));
  return (
    <PreviewContext value={value}>
      {children}
      {open && createPortal(
        <div
          style={{ left: open.left, top: open.top, width: WIDTH }}
          className="fixed z-40 animate-pop overflow-hidden rounded-2xl border border-white/12 bg-raised shadow-float"
          onMouseEnter={() => clearTimeout(timer.current)} onMouseLeave={hide}
          onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(null); }}
        >
          <Preview title={open.title} />
        </div>,
        document.body,
      )}
    </PreviewContext>
  );
}

function Preview({ title }: { title: CardTitle }) {
  return (
    <>
      <Link href={`/title/${title.id}`} tabIndex={-1} className="relative block aspect-video">
        <Backdrop art={title.art} eager />
        <span className="absolute inset-0 bg-linear-to-t from-raised via-raised/10 to-transparent" />
        <span className="display absolute inset-x-5 bottom-3 text-xl">{title.name}</span>
      </Link>
      <div className="space-y-3 px-5 pt-1 pb-5">
        <MetaLine title={title} />
        <p className="line-clamp-3 text-sm text-muted">{title.synopsis}</p>
        <div className="flex items-center gap-2 text-sm font-medium"><ServiceBadges title={title} /><AccessLabel title={title} /></div>
        <div className="flex gap-2 pt-1">
          <WatchButton title={title} size="sm" />
          <SaveButton title={title} size="icon-sm" />
          <WatchedButton title={title} size="icon-sm" />
        </div>
      </div>
    </>
  );
}

export function TitleCard({ title, className, eager }: { title: CardTitle; className?: string; eager?: boolean }) {
  const { show, hide } = useContext(PreviewContext);
  const { watched } = useViewer();
  const seen = watched(title.id);
  return (
    <article className={cn("group relative", className)} onMouseLeave={hide}
      onMouseEnter={(e) => show(title, e.currentTarget.getBoundingClientRect())}>
      <Link href={`/title/${title.id}`} onClick={hide} className="block rounded-card focus-visible:outline-offset-4">
        {/* Lifts toward the viewer on hover and dips slightly when pressed, like picking up a card. */}
        <Poster art={title.art} name={title.name} eager={eager}
          className={cn("shadow-card ring-1 ring-white/6 transition-[translate,scale,box-shadow,opacity] duration-300 ease-out-expo group-hover:-translate-y-1 group-hover:shadow-lift group-hover:ring-white/25 group-active:scale-[0.98] group-active:duration-100", seen && "opacity-55 group-hover:opacity-80")} />
        <h3 className="mt-3 truncate text-[15px] leading-snug font-semibold transition-colors group-hover:text-white">{title.name}</h3>
        <p className="mt-0.5 flex items-center gap-2 text-sm text-muted">
          <span>{title.year ?? "TBA"}</span><Rating value={title.rating} />{seen && <span>Watched</span>}
        </p>
      </Link>
      <p className="mt-1.5 flex min-w-0 items-center gap-2 text-[13px] font-medium"><ServiceBadges title={title} max={2} /><AccessLabel title={title} /></p>
      <div className="absolute top-2 right-2 transition duration-300 ease-out-expo focus-within:translate-y-0 focus-within:opacity-100 group-hover:-translate-y-1 group-hover:opacity-100 sm:translate-y-0.5 sm:opacity-0"><SaveButton title={title} size="icon-sm" /></div>
    </article>
  );
}

export const TitleGrid = ({ titles }: { titles: CardTitle[] }) => (
  <div className="grid grid-cols-[repeat(auto-fill,minmax(min(9.5rem,42vw),1fr))] gap-x-4 gap-y-9 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] sm:gap-x-5">
    {titles.map((t) => <TitleCard key={t.id} title={t} />)}
  </div>
);
