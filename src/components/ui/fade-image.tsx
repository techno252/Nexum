"use client";

import { cn } from "@/lib/utils";

const reveal = (img: HTMLImageElement | null) => {
  if (img?.complete && img.naturalWidth > 0) img.dataset.loaded = "";
};

/**
 * Artwork that fades in once it has downloaded, instead of painting in strips as it arrives.
 * Pictures that were already cached show straight away. A picture that fails stays hidden,
 * so the tinted placeholder behind it shows instead of a broken-image icon.
 */
export function FadeImage({ className, onLoad, ...props }: React.ComponentProps<"img">) {
  return (
    <img
      alt=""
      {...props}
      ref={reveal}
      onLoad={(e) => { reveal(e.currentTarget); onLoad?.(e); }}
      className={cn("opacity-0 transition-opacity duration-500 ease-out data-loaded:opacity-100", className)}
    />
  );
}
