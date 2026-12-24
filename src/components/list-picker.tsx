"use client";

import { Check, ListPlus } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createList, getListsFor, setInList } from "@/actions";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Input } from "./ui/field";

export function ListPicker({ titleId, name }: { titleId: string; name: string }) {
  const [lists, setLists] = useState<{ id: string; name: string; has: boolean }[] | null>(null);
  const [pending, start] = useTransition();
  const load = () => start(async () => {
    const r = await getListsFor(titleId);
    if (r.ok) setLists(r.data);
    else toast.error(r.error);
  });
  return (
    <Dialog onOpenChange={(open) => { if (open) load(); }}>
      <DialogTrigger asChild><Button variant="glass" size="icon" aria-label="Add to a list" title="Add to a list"><ListPlus /></Button></DialogTrigger>
      <DialogContent title="Add to a list" description={name}>
        <ul className="-mx-2 mb-5 max-h-72 overflow-y-auto">
          {lists?.map((l) => (
            <li key={l.id}>
              <button type="button" aria-pressed={l.has} disabled={pending} className="flex h-12 w-full items-center justify-between gap-3 rounded-xl px-3 text-left font-medium hover:bg-white/8"
                onClick={() => start(async () => { const r = await setInList({ listId: l.id, titleId, on: !l.has }); if (r.ok) load(); else toast.error(r.error); })}>
                <span className="truncate">{l.name}</span>
                <span className={cn("grid size-6 place-items-center rounded-full border", l.has && "border-transparent bg-text text-ground")}>{l.has && <Check className="size-4" />}</span>
              </button>
            </li>
          ))}
          {lists?.length === 0 && <li className="px-3 text-sm text-muted">You don&apos;t have any lists yet. Name your first one below.</li>}
        </ul>
        <form className="flex gap-2" action={(form) => start(async () => {
          const r = await createList({ name: String(form.get("name")), titleId });
          if (!r.ok) return void toast.error(r.error);
          toast(`${name} added to ${form.get("name")}`);
          load();
        })}>
          <Input name="name" required maxLength={60} placeholder="New list" aria-label="New list name" />
          <Button type="submit" disabled={pending}>Create</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
