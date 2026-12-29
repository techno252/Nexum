"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CardTitle } from "@/lib/card";
import { cn } from "@/lib/utils";
import { TitleCard } from "./title-card";

/** A horizontal carousel for any cards. */
export function Rail({ title, note, action, children }: { title: string; note?: string; action?: React.ReactNode; children: React.ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const measure = useCallback(() => {
    const el = track.current;
    if (el) setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  }, []);
  useEffect(() => {
    const observer = new ResizeObserver(measure);
    if (track.current) observer.observe(track.current);
    return () => observer.disconnect();
  }, [measure]);
  const move = (by: number) => track.current?.scrollBy({ left: by * track.current.clientWidth * 0.85, behavior: "smooth" });
  const arrow = "grid size-9 place-items-center rounded-full border text-muted transition hover:border-white/20 hover:bg-white/10 hover:text-text active:scale-90 disabled:opacity-25 disabled:hover:border-line disabled:hover:bg-transparent";
  const fade = "pointer-events-none absolute inset-y-0 z-10 w-[clamp(1.1rem,3.4vw,3.5rem)] from-ground to-transparent transition-opacity duration-300";

  return (
    <section aria-label={title}>
      <div className="gutter mb-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="display truncate text-lg sm:text-[22px]">{title}</h2>
          {note && <p className="mt-1 text-sm text-faint">{note}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action}
          {!(edges.start && edges.end) && (
            <div className="hidden gap-2 md:flex">
              <button type="button" aria-label={`Scroll ${title} back`} className={arrow} disabled={edges.start} onClick={() => move(-1)}><ChevronLeft className="size-5" /></button>
              <button type="button" aria-label={`Scroll ${title} forward`} className={arrow} disabled={edges.end} onClick={() => move(1)}><ChevronRight className="size-5" /></button>
            </div>
          )}
        </div>
      </div>
      <div className="relative">
        {/* The edges soften while there's more to scroll to, so cards never end in a hard cut. */}
        <span aria-hidden className={cn(fade, "left-0 bg-linear-to-r", edges.start ? "opacity-0" : "opacity-100")} />
        <span aria-hidden className={cn(fade, "right-0 bg-linear-to-l", edges.end ? "opacity-0" : "opacity-100")} />
        <div ref={track} onScroll={measure} className="gutter scroll-gutter no-scrollbar flex snap-x snap-proximity gap-4 overflow-x-auto overscroll-x-contain pt-2 pb-4 sm:gap-5 *:snap-start">{children}</div>
      </div>
    </section>
  );
}

export const TitleRail = ({ title, note, titles }: { title: string; note?: string; titles: CardTitle[] }) => (
  <Rail title={title} note={note}>
    {titles.map((t) => <TitleCard key={t.id} title={t} className="w-[38vw] max-w-[190px] shrink-0 sm:w-[180px]" />)}
  </Rail>
);
