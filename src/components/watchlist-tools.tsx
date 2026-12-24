"use client";

import { Copy, LogOut, Pencil, Plus, Share2, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createList, deleteList, leaveList, renameList, setInList, setListSharing, type Result } from "@/actions";
import type { CardTitle } from "@/lib/card";
import { TitleCard } from "./title-card";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Input, Switch } from "./ui/field";

function useRun() {
  const [pending, start] = useTransition();
  const run = <T,>(work: () => Promise<Result<T>>, then?: (data: T) => void) => start(async () => {
    const r = await work();
    if (r.ok) then?.(r.data);
    else toast.error(r.error);
  });
  return { pending, run };
}

function NameForm({ initial, label, pending, onSubmit }: { initial?: string; label: string; pending: boolean; onSubmit(name: string): void }) {
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onSubmit(String(new FormData(e.currentTarget).get("name"))); }}>
      <Input name="name" required maxLength={60} defaultValue={initial} aria-label="List name" placeholder="Rainy Sundays" autoFocus />
      <Button type="submit" disabled={pending}>{label}</Button>
    </form>
  );
}

export function NewList() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { pending, run } = useRun();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="glass" size="sm"><Plus />New list</Button></DialogTrigger>
      <DialogContent title="New list">
        <NameForm label="Create" pending={pending} onSubmit={(name) => run(() => createList({ name }), ({ id }) => { setOpen(false); router.push(`/watchlist?list=${id}`); })} />
      </DialogContent>
    </Dialog>
  );
}

export function ListTools({ list, owner }: { list: { id: string; name: string; shareCode: string | null }; owner: boolean }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [renaming, setRenaming] = useState(false);
  const leave = () => run(() => leaveList(list.id), () => router.push("/watchlist"));
  if (!owner) return <Button variant="glass" size="sm" disabled={pending} onClick={leave}><LogOut />Leave list</Button>;
  const link = () => `${window.location.origin}/join/${list.shareCode}`;
  return (
    <div className="flex gap-2">
      <Dialog>
        <DialogTrigger asChild><Button variant="glass" size="sm"><Share2 />{list.shareCode ? "Shared" : "Share"}</Button></DialogTrigger>
        <DialogContent title={`Share ${list.name}`} description="Anyone with the link who has a Nexum account can see this list and add or remove titles.">
          <label className="flex items-center justify-between gap-4 font-medium">Sharing link<Switch disabled={pending} checked={Boolean(list.shareCode)} onCheckedChange={(on) => run(() => setListSharing({ id: list.id, on }))} /></label>
          {list.shareCode && <Button className="mt-5 w-full" onClick={async () => { await navigator.clipboard.writeText(link()).then(() => toast("Link copied"), () => toast(link())); }}><Copy />Copy link</Button>}
          {list.shareCode && <p className="mt-3 text-sm text-faint">Turning this off removes everyone who joined.</p>}
        </DialogContent>
      </Dialog>
      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogTrigger asChild><Button variant="glass" size="icon-sm" aria-label="Rename list"><Pencil /></Button></DialogTrigger>
        <DialogContent title="Rename list"><NameForm label="Save" initial={list.name} pending={pending} onSubmit={(name) => run(() => renameList({ id: list.id, name }), () => setRenaming(false))} /></DialogContent>
      </Dialog>
      <Dialog>
        <DialogTrigger asChild><Button variant="glass" size="icon-sm" aria-label="Delete list"><Trash2 /></Button></DialogTrigger>
        <DialogContent title={`Delete ${list.name}?`} description="The list is removed for everyone it's shared with. This can't be undone.">
          <Button variant="danger" disabled={pending} onClick={() => run(() => deleteList(list.id), () => router.push("/watchlist"))}>Delete list</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** A card in a custom list, with a way to take it out of that list. */
export function ListCard({ listId, title, addedBy }: { listId: string; title: CardTitle; addedBy: string | null }) {
  const { pending, run } = useRun();
  return (
    <div className={pending ? "opacity-40" : undefined}>
      <TitleCard title={title} />
      <p className="mt-2 flex items-center justify-between gap-2 text-[13px] text-faint">
        <span className="truncate">{addedBy && `Added by ${addedBy}`}</span>
        <button type="button" disabled={pending} onClick={() => run(() => setInList({ listId, titleId: title.id, on: false }))} className="flex shrink-0 items-center gap-1 hover:text-text"><X className="size-3.5" />Remove</button>
      </p>
    </div>
  );
}
