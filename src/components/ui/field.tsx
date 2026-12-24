"use client";

import { ChevronDown } from "lucide-react";
import { Slider as S, Switch as Sw } from "radix-ui";
import { cn } from "@/lib/utils";

const control =
  "h-11 w-full rounded-xl border bg-white/5 px-3.5 text-text transition placeholder:text-faint hover:bg-white/8 focus-visible:bg-white/8";

export const Input = ({ className, ...props }: React.ComponentProps<"input">) => (
  <input className={cn(control, className)} {...props} />
);

export const Select = ({ className, children, ...props }: React.ComponentProps<"select">) => (
  <span className={cn("relative block", className)}>
    <select className={cn(control, "appearance-none pr-9 [&>option]:bg-raised")} {...props}>{children}</select>
    <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-faint" />
  </span>
);

export const Field = ({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) => (
  <label className={cn("block", className)}>
    <span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>
    {children}
    {hint && <span className="mt-1.5 block text-sm text-faint">{hint}</span>}
  </label>
);

/** `lit` is reserved for switches about what the viewer can watch. */
export const Switch = ({ lit, className, ...props }: React.ComponentProps<typeof Sw.Root> & { lit?: boolean }) => (
  <Sw.Root
    className={cn("inline-flex h-6 w-10 shrink-0 items-center rounded-full bg-white/18 p-0.5 transition", lit ? "data-[state=checked]:bg-lit" : "data-[state=checked]:bg-text", className)}
    {...props}
  >
    <Sw.Thumb className="size-5 rounded-full bg-text shadow transition-transform data-[state=checked]:translate-x-4 data-[state=checked]:bg-ground" />
  </Sw.Root>
);

export const Slider = ({ label, className, ...props }: React.ComponentProps<typeof S.Root> & { label: string }) => (
  <S.Root className={cn("group relative flex h-6 w-full touch-none items-center", className)} {...props}>
    <S.Track className="relative h-1 grow overflow-hidden rounded-full bg-white/20 transition-[height] group-hover:h-1.5">
      <S.Range className="absolute h-full bg-text" />
    </S.Track>
    <S.Thumb aria-label={label} className="block size-4 rounded-full bg-text shadow transition-transform hover:scale-125" />
  </S.Root>
);

export const Chip = ({ on, className, ...props }: React.ComponentProps<"button"> & { on: boolean }) => (
  <button
    type="button"
    aria-pressed={on}
    className={cn("inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition", on ? "border-transparent bg-text text-ground" : "text-muted hover:bg-white/8 hover:text-text", className)}
    {...props}
  />
);
