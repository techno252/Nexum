"use client";

import Link from "next/link";
import { useState } from "react";
import type { CardTitle } from "@/lib/card";
import { cn } from "@/lib/utils";
import { AccessLabel } from "./access-label";
import { Backdrop } from "./art";
import { MetaLine, ServiceBadges } from "./title-card";
import { SaveButton, WatchButton } from "./title-actions";
import { Button } from "./ui/button";

const LETTER = { wide: "letter-wide text-[clamp(2.4rem,5.6vw,5.4rem)]", tall: "letter-tall text-[clamp(3.6rem,8.4vw,8rem)]", serif: "letter-serif text-[clamp(2.9rem,6.6vw,6.2rem)]" };

export function Hero({ titles }: { titles: CardTitle[] }) {
  const [index, setIndex] = useState(0);
  const title = titles[Math.min(index, titles.length - 1)];
  return (
    <section aria-label="Featured" className="relative flex min-h-[min(88dvh,860px)] flex-col justify-end overflow-hidden">
      <div key={title.id} className="absolute inset-0 animate-fade">
        {/* A slow push-in, like a camera settling on the shot. Off when reduced motion is on. */}
        <Backdrop art={title.art} eager className="animate-settle object-[70%_center]" />
        <div className="absolute inset-0 bg-linear-to-r from-ground/85 via-ground/35 to-transparent" />
        <div className="absolute inset-0 bg-linear-to-t from-ground via-ground/25 via-35% to-ground/25" />
      </div>
      <div className="gutter relative grid items-end gap-10 pt-28 pb-10 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div key={title.id} className="max-w-2xl animate-rise">
          <h1 className={title.art.lettering ? LETTER[title.art.lettering] : "display text-[clamp(2.4rem,5vw,4.8rem)]"}>{title.name}</h1>
          <MetaLine title={title} className="mt-6" />
          <p className="mt-3 line-clamp-3 max-w-xl text-text/85 sm:text-[17px]">{title.synopsis}</p>
          <p className="mt-4 flex items-center gap-2.5 font-semibold"><ServiceBadges title={title} /><AccessLabel title={title} /></p>
          <div className="mt-6 flex flex-wrap gap-3">
            <WatchButton title={title} size="lg" />
            <SaveButton title={title} size="lg" labelled />
            <Button variant="ghost" size="lg" asChild className="text-text"><Link href={`/title/${title.id}`}>Details</Link></Button>
          </div>
        </div>
        {titles.length > 1 && (
          <ul className="flex gap-2.5">
            {titles.map((t, i) => (
              <li key={t.id}>
                <button type="button" aria-label={`Feature ${t.name}`} aria-pressed={i === index} onClick={() => setIndex(i)}
                  className={cn("block aspect-video w-[15vw] max-w-24 overflow-hidden rounded-lg shadow-card ring-1 transition-[opacity,translate,box-shadow] duration-300 ease-out-expo", i === index ? "-translate-y-0.5 shadow-lift ring-2 ring-text" : "opacity-55 ring-white/15 hover:-translate-y-0.5 hover:opacity-100 hover:ring-white/35")}>
                  <Backdrop art={t.art} className="object-[70%_center]" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
