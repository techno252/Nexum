"use client";

import { X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({ title, description, wide, children }: {
  title: string; description?: string; wide?: boolean; children: React.ReactNode;
}) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 animate-fade bg-black/70 backdrop-blur-sm data-[state=closed]:animate-fade-out" />
      {/* A sheet that rises from the bottom on phones, and a card that settles in the middle on bigger screens. */}
      <D.Content
        aria-describedby={description ? undefined : ""}
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[88dvh] animate-sheet-in overflow-y-auto overscroll-contain rounded-t-3xl border border-b-0 bg-surface p-6 pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-float data-[state=closed]:animate-sheet-out",
          "sm:inset-x-3 sm:top-1/2 sm:bottom-auto sm:max-h-[90dvh] sm:-translate-y-1/2 sm:animate-pop sm:rounded-2xl sm:border-b sm:p-7 sm:data-[state=closed]:animate-pop-out",
          wide ? "max-w-4xl" : "max-w-lg",
        )}
      >
        <span aria-hidden className="absolute top-2.5 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-white/20 sm:hidden" />
        <div className="mb-5 pr-10">
          <D.Title className="display text-xl">{title}</D.Title>
          {description && <D.Description className="mt-2 text-sm text-muted">{description}</D.Description>}
        </div>
        <D.Close aria-label="Close" className="absolute top-6 right-5 grid size-9 sm:top-5 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-text">
          <X className="size-5" />
        </D.Close>
        {children}
      </D.Content>
    </D.Portal>
  );
}
