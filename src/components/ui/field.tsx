"use client";

import { ChevronDown } from "lucide-react";
import { Slider as S, Switch as Sw } from "radix-ui";
import { cn } from "@/lib/utils";

const control =
  "h-11 w-full rounded-xl border bg-white/5 px-3.5 text-text shadow-[inset_0_1px_2px_#0004] transition placeholder:text-faint hover:border-white/15 hover:bg-white/8 focus-visible:border-white/30 focus-visible:bg-white/8 focus-visible:outline-offset-2";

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
    className={cn("inline-flex h-6 w-10 shrink-0 items-center rounded-full bg-white/18 p-0.5 shadow-[inset_0_1px_2px_#0006] transition duration-300 hover:bg-white/24", lit ? "data-[state=checked]:bg-lit" : "data-[state=checked]:bg-text", className)}
    {...props}
  >
    <Sw.Thumb className="size-5 rounded-full bg-text shadow-[0_1px_3px_#0008] transition-[translate,background-color] duration-300 ease-spring data-[state=checked]:translate-x-4 data-[state=checked]:bg-ground" />
  </Sw.Root>
);

export const Slider = ({ label, className, ...props }: React.ComponentProps<typeof S.Root> & { label: string }) => (
  <S.Root className={cn("group relative flex h-6 w-full touch-none items-center", className)} {...props}>
    <S.Track className="relative h-1 grow overflow-hidden rounded-full bg-white/20 transition-[height] group-hover:h-1.5">
      <S.Range className="absolute h-full bg-text" />
    </S.Track>
    <S.Thumb aria-label={label} className="block size-4 rounded-full bg-text shadow-[0_1px_4px_#0009] transition-[scale] duration-200 ease-spring hover:scale-125 active:scale-110" />
  </S.Root>
);

export const Chip = ({ on, className, ...props }: React.ComponentProps<"button"> & { on: boolean }) => (
  <button
    type="button"
    aria-pressed={on}
    className={cn("inline-flex h-9 shrink-0 select-none items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition active:scale-[0.96] active:duration-75", on ? "border-transparent bg-text text-ground shadow-[inset_0_1px_0_#fff]" : "text-muted hover:border-white/20 hover:bg-white/8 hover:text-text", className)}
    {...props}
  />
);
