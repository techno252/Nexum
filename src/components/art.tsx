import { Film } from "lucide-react";
import type { Artwork } from "@/lib/types";
import { cn } from "@/lib/utils";
import { FadeImage } from "./ui/fade-image";

/** Largest size, and the width of an average character as a fraction of the font size. */
const LETTER = {
  wide: { cut: "letter-wide", max: 11.5, char: 0.86 },
  tall: { cut: "letter-tall", max: 21, char: 0.48 },
  serif: { cut: "letter-serif", max: 15, char: 0.56 },
};

/** Fits the longest word inside the poster, and eases long titles down so they stay off the scene. */
function letterSize(name: string, { max, char }: { max: number; char: number }) {
  const longest = Math.max(...name.split(" ").map((w) => w.length));
  return Math.min(max * (name.length > 24 ? 0.78 : 1), 86 / (longest * char));
}

/** Pictures above the fold paint at once; the rest fade in as they arrive. */
const Picture = ({ src, eager, className }: { src: string; eager?: boolean; className?: string }) =>
  eager
    ? <img src={src} alt="" loading="eager" decoding="async" className={className} />
    : <FadeImage src={src} loading="lazy" decoding="async" className={className} />;

export function Poster({ art, name, className, eager }: { art: Artwork; name: string; className?: string; eager?: boolean }) {
  return (
    <div className={cn("@container relative aspect-2/3 overflow-hidden rounded-card bg-raised", className)}>
      {art.poster ? (
        <Picture src={art.poster} eager={eager} className="size-full object-cover" />
      ) : (
        <span className="absolute inset-0 grid place-items-center bg-linear-to-b from-white/5 to-transparent text-faint"><Film className="size-8" /></span>
      )}
      {(art.lettering || !art.poster) && (
        <span
          aria-hidden
          style={art.lettering && { fontSize: `${letterSize(name, LETTER[art.lettering]).toFixed(1)}cqw` }}
          className={cn("absolute inset-x-[7%] text-center text-white [text-shadow:0_2px_18px_#000a]", art.lettering === "wide" ? "bottom-[7%]" : "top-[7%]", art.lettering ? LETTER[art.lettering].cut : "text-[10cqw] font-semibold")}
        >
          {name}
        </span>
      )}
    </div>
  );
}

export const Backdrop = ({ art, className, eager }: { art: Artwork; className?: string; eager?: boolean }) => {
  const src = art.backdrop ?? art.poster;
  return src ? (
    <Picture src={src} eager={eager} className={cn("size-full object-cover", className)} />
  ) : (
    <div className={cn("size-full", className)} style={{ background: `linear-gradient(160deg, ${art.tint}, #09090a)` }} />
  );
};
