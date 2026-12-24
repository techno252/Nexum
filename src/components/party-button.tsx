"use client";

import { Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createParty } from "@/actions";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Field, Input } from "./ui/field";

/** Value for a datetime-local input, in the viewer's own time zone. */
const localTime = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function PartyButton({ titleId, name }: { titleId: string; name: string }) {
  const router = useRouter();
  const [when, setWhen] = useState("");
  const [pending, start] = useTransition();
  return (
    <Dialog onOpenChange={(open) => { if (open) setWhen(localTime(Math.ceil((Date.now() + 600_000) / 900_000) * 900_000)); }}>
      <DialogTrigger asChild><Button variant="glass" size="icon" aria-label="Watch together" title="Watch together"><Users /></Button></DialogTrigger>
      <DialogContent title="Watch together" description={`Pick a time to start ${name}. You'll get a link to send to friends who use Nexum.`}>
        <form className="space-y-5" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await createParty({ titleId, startsAt: new Date(when).toISOString() });
            if (r.ok) router.push(`/party/${r.data.code}`);
            else toast.error(r.error);
          });
        }}>
          <Field label="Starts"><Input type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
          <Button type="submit" disabled={pending} className="w-full">Create watch party</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
