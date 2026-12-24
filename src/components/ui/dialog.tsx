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
      <D.Overlay className="fixed inset-0 z-50 animate-fade bg-black/70 backdrop-blur-sm" />
      <D.Content
        aria-describedby={description ? undefined : ""}
        className={cn("fixed inset-x-3 top-1/2 z-50 mx-auto max-h-[90dvh] -translate-y-1/2 animate-fade overflow-y-auto rounded-2xl border bg-surface p-6 shadow-2xl sm:p-7", wide ? "max-w-4xl" : "max-w-lg")}
      >
        <div className="mb-5 pr-10">
          <D.Title className="display text-xl">{title}</D.Title>
          {description && <D.Description className="mt-2 text-sm text-muted">{description}</D.Description>}
        </div>
        <D.Close aria-label="Close" className="absolute top-5 right-5 grid size-9 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-text">
          <X className="size-5" />
        </D.Close>
        {children}
      </D.Content>
    </D.Portal>
  );
}
