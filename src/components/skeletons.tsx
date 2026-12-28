import { cn } from "@/lib/utils";

/* Placeholders shaped like what's coming, so the page doesn't jump when it arrives. */

export const Bone = ({ className }: { className?: string }) => <div aria-hidden className={cn("skeleton rounded-lg", className)} />;

export const RailSkeleton = ({ cards = 8, wide }: { cards?: number; wide?: boolean }) => (
  <div aria-hidden>
    <Bone className="mb-5 ml-[clamp(1.1rem,3.4vw,3.5rem)] h-6 w-48" />
    <div className="gutter flex gap-4 overflow-hidden pt-2 pb-4 sm:gap-5">
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className={cn("shrink-0", wide ? "w-[78vw] max-w-[330px]" : "w-[38vw] max-w-[190px] sm:w-[180px]")}>
          <Bone className={cn("rounded-card", wide ? "aspect-video" : "aspect-2/3")} />
          <Bone className="mt-3 h-4 w-3/4" />
          <Bone className="mt-2 h-3.5 w-1/3" />
        </div>
      ))}
    </div>
  </div>
);

export const EpisodesSkeleton = () => (
  <div aria-hidden>
    <div className="mb-3 flex items-center gap-6">
      <Bone className="h-7 w-32" />
      <Bone className="h-9 w-24 rounded-full" />
      <Bone className="h-9 w-24 rounded-full" />
    </div>
    {Array.from({ length: 4 }, (_, i) => (
      <div key={i} className="flex items-center gap-4 border-b py-4 sm:gap-6">
        <Bone className="h-6 w-8 shrink-0" />
        <div className="flex-1 space-y-2">
          <Bone className="h-4 w-1/3" />
          <Bone className="h-3.5 w-1/5" />
          <Bone className="h-3.5 w-2/3" />
        </div>
        <Bone className="size-9 shrink-0 rounded-full" />
      </div>
    ))}
  </div>
);

/** A page header over a few rows of posters: close to most pages while they load. */
export const PageSkeleton = () => (
  <div aria-hidden>
    <div className="gutter pt-24 pb-8">
      <Bone className="h-10 w-[min(20rem,70%)]" />
      <Bone className="mt-4 h-4 w-[min(30rem,85%)]" />
    </div>
    <div className="space-y-13">
      <RailSkeleton />
      <RailSkeleton />
    </div>
  </div>
);

/** A title page: backdrop, poster, name, buttons and synopsis. */
export const TitleSkeleton = () => (
  <div aria-hidden>
    <div className="gutter flex items-end gap-9 pt-[min(34dvh,300px)]">
      <Bone className="hidden aspect-2/3 w-60 shrink-0 rounded-card lg:block" />
      <div className="min-w-0 flex-1">
        <Bone className="h-[clamp(2.2rem,4.6vw,4.2rem)] w-[min(32rem,80%)]" />
        <Bone className="mt-5 h-4 w-60" />
        <Bone className="mt-4 h-5 w-44" />
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Bone className="h-11 w-44 rounded-full" />
          <Bone className="h-11 w-36 rounded-full" />
          <Bone className="size-11 rounded-full" />
          <Bone className="size-11 rounded-full" />
        </div>
      </div>
    </div>
    <div className="gutter mt-12 max-w-3xl space-y-2.5">
      <Bone className="h-5 w-full" />
      <Bone className="h-5 w-11/12" />
      <Bone className="h-5 w-2/3" />
    </div>
  </div>
);
