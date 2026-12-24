"use client";

import { Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { clearHistory, deleteProfile, saveProfile, type ProfileInput } from "@/actions";
import { changePassword } from "@/lib/auth-client";
import { GENRES, LANGUAGES, MATURITY_LABELS, REGIONS } from "@/lib/genres";
import { COLORS } from "@/lib/profile-colors";
import { cn } from "@/lib/utils";
import { Avatar } from "./top-bar";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Chip, Field, Input, Select, Switch } from "./ui/field";

export interface EditableProfile extends Omit<ProfileInput, "pin" | "id"> { id: string; hasPin: boolean }

const Toggle = ({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange(on: boolean): void }) => (
  <label className="flex items-center justify-between gap-6"><span><span className="block font-medium">{label}</span><span className="block text-sm text-faint">{hint}</span></span><Switch checked={checked} onCheckedChange={onChange} /></label>
);

export function ProfileDialog({ profile, active }: { profile?: EditableProfile; active?: boolean }) {
  const blank = { name: "", color: COLORS[1], isKids: false, maxMaturity: 4, language: "en", region: "US", favoriteGenres: [] as EditableProfile["favoriteGenres"] };
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(profile ?? blank);
  const [wantsPin, setWantsPin] = useState(profile?.hasPin ?? false);
  const [pin, setPin] = useState("");
  const [pending, start] = useTransition();
  const set = (change: Partial<typeof blank>) => setForm({ ...form, ...change });
  const run = (work: () => Promise<{ ok: boolean; error?: string }>, message: string) => start(async () => {
    const r = await work();
    if (r.ok) { toast(message); setOpen(false); } else toast.error(r.error);
  });
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setForm(profile ?? blank); setWantsPin(profile?.hasPin ?? false); setPin(""); } }}>
      <DialogTrigger asChild>{profile ? <Button variant="glass" size="sm">Edit</Button> : <Button variant="glass" size="sm"><Plus />Add profile</Button>}</DialogTrigger>
      <DialogContent title={profile ? `Edit ${profile.name}` : "Add profile"}>
        <form className="space-y-5" onSubmit={(e) => {
          e.preventDefault();
          const { name, color, isKids, maxMaturity, language, region, favoriteGenres } = form;
          run(() => saveProfile({ id: profile?.id, name, color, isKids, maxMaturity, language, region, favoriteGenres, pin: !wantsPin ? null : pin || undefined }), "Profile saved");
        }}>
          <div className="flex items-end gap-4">
            <Avatar name={form.name || "?"} color={form.color} className="size-16 text-2xl" />
            <Field label="Name" className="flex-1"><Input required maxLength={24} value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          </div>
          <div role="group" aria-label="Color" className="flex gap-2.5">{COLORS.map((c, i) => <button key={c} type="button" aria-label={`Color ${i + 1}`} aria-pressed={form.color === c} onClick={() => set({ color: c })} style={{ background: c }} className={cn("size-8 rounded-full transition", form.color === c && "ring-2 ring-text ring-offset-3 ring-offset-surface")} />)}</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Region"><Select value={form.region} onChange={(e) => set({ region: e.target.value })}>{Object.entries(REGIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Preferred language"><Select value={form.language} onChange={(e) => set({ language: e.target.value })}>{Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          </div>
          <Toggle label="Kids profile" hint="Limits titles to 7+ and hides household settings" checked={form.isKids} onChange={(isKids) => set({ isKids, maxMaturity: isKids ? 1 : 4 })} />
          <Field label="Show titles rated up to" hint="Applies everywhere, including search. Titles without a rating count as 18+.">
            <Select value={form.maxMaturity} onChange={(e) => set({ maxMaturity: Number(e.target.value) })}>{MATURITY_LABELS.map((l, i) => (!form.isKids || i <= 1) && <option key={l} value={i}>{l}</option>)}</Select>
          </Field>
          <Toggle label="Require a PIN" hint="Asked when someone switches to this profile" checked={wantsPin} onChange={setWantsPin} />
          {wantsPin && <Field label={profile?.hasPin ? "New PIN (leave empty to keep the current one)" : "PIN"}><Input type="password" inputMode="numeric" autoComplete="off" pattern="\d{4}" maxLength={4} placeholder="Four digits" required={!profile?.hasPin} value={pin} onChange={(e) => setPin(e.target.value)} /></Field>}
          <fieldset><legend className="mb-2.5 text-sm font-medium text-muted">Favorite genres</legend>
            <div className="flex flex-wrap gap-2">{GENRES.map((g) => { const on = form.favoriteGenres.includes(g); return <Chip key={g} on={on} onClick={() => set({ favoriteGenres: on ? form.favoriteGenres.filter((x) => x !== g) : [...form.favoriteGenres, g] })}>{g}</Chip>; })}</div></fieldset>
          <div className="flex justify-between gap-3">
            <Button type="submit" disabled={pending}>Save profile</Button>
            {profile && !active && <Button variant="danger" disabled={pending} onClick={() => { if (window.confirm(`Delete ${profile.name}? Their watchlist, history and lists will be erased.`)) run(() => deleteProfile(profile.id), `${profile.name} deleted`); }}>Delete</Button>}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PasswordForm() {
  const [pending, start] = useTransition();
  return (
    <form className="max-w-sm space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const el = e.currentTarget;
      const form = new FormData(el);
      start(async () => {
        const { error } = await changePassword({ currentPassword: String(form.get("current")), newPassword: String(form.get("next")), revokeOtherSessions: true });
        if (error) return void toast.error(error.message ?? "The password wasn't changed.");
        el.reset();
        toast("Password changed. Other devices have been signed out.");
      });
    }}>
      <Field label="Current password"><Input name="current" type="password" autoComplete="current-password" required /></Field>
      <Field label="New password"><Input name="next" type="password" autoComplete="new-password" minLength={8} required /></Field>
      <Button type="submit" variant="glass" disabled={pending}>Change password</Button>
    </form>
  );
}

export function ClearHistory({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="danger">Clear viewing history</Button></DialogTrigger>
      <DialogContent title="Clear viewing history?" description={`This erases what ${name} has watched and every saved place. Watchlists and ratings stay. It can't be undone.`}>
        <Button variant="danger" disabled={pending} onClick={() => start(async () => { const r = await clearHistory(); if (r.ok) { toast("Viewing history cleared"); setOpen(false); } else toast.error(r.error); })}>Clear history</Button>
      </DialogContent>
    </Dialog>
  );
}
