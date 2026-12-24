"use client";

import { Lock } from "lucide-react";
import { useState, useTransition } from "react";
import { chooseProfile } from "@/actions";
import { Avatar } from "./top-bar";
import { Button } from "./ui/button";
import { Dialog, DialogContent } from "./ui/dialog";
import { Input } from "./ui/field";

interface Choice { id: string; name: string; color: string; locked: boolean; isKids: boolean }

export function ProfilePicker({ profiles, next }: { profiles: Choice[]; next: string }) {
  const [asking, setAsking] = useState<Choice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const choose = (id: string, pin?: string) => start(async () => {
    const r = await chooseProfile({ id, pin });
    if (r.ok) window.location.assign(next); else setError(r.error);
  });
  return (
    <>
      <ul className="flex flex-wrap justify-center gap-8 sm:gap-11">
        {profiles.map((p) => (
          <li key={p.id}>
            <button type="button" disabled={pending} onClick={() => { setError(null); if (p.locked) setAsking(p); else choose(p.id); }} className="group flex w-28 flex-col items-center gap-4 text-muted transition hover:text-text sm:w-32">
              <Avatar name={p.name} color={p.color} className="size-28 text-4xl ring-text transition group-hover:scale-105 group-hover:ring-2 sm:size-32" />
              <span className="flex max-w-full items-center gap-1.5 text-lg font-medium"><span className="truncate">{p.name}</span>{p.locked && <Lock className="size-4 shrink-0" aria-label="PIN required" />}</span>
              {p.isKids && <span className="-mt-3 text-sm text-faint">Kids</span>}
            </button>
          </li>
        ))}
      </ul>
      {error && !asking && <p role="alert" className="text-center text-danger">{error}</p>}
      <Dialog open={Boolean(asking)} onOpenChange={(open) => { if (!open) setAsking(null); }}>
        <DialogContent title={`Enter ${asking?.name}'s PIN`}>
          <form onSubmit={(e) => { e.preventDefault(); if (asking) choose(asking.id, String(new FormData(e.currentTarget).get("pin"))); }}>
            <Input name="pin" type="password" inputMode="numeric" autoComplete="off" pattern="\d{4}" maxLength={4} required autoFocus aria-label="Four-digit PIN" className="h-14 text-center text-2xl tracking-[0.6em]" />
            {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
            <Button type="submit" disabled={pending} className="mt-5 w-full">Open profile</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
