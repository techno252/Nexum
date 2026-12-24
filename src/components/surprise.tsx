"use client";

import { Dices } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { surpriseMe } from "@/actions";
import { toCard, type CardTitle } from "@/lib/card";
import { AccessLabel } from "./access-label";
import { Backdrop } from "./art";
import { MetaLine, ServiceBadges } from "./title-card";
import { SaveButton, WatchButton } from "./title-actions";
import { Button } from "./ui/button";
import { Dialog, DialogContent } from "./ui/dialog";

export function Surprise() {
  const [picks, setPicks] = useState<CardTitle[]>([]);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const current = picks.at(-1);
  const roll = () => start(async () => {
    const result = await surpriseMe(picks.slice(-20).map((p) => p.id));
    if (!result.ok) return void toast.error(result.error);
    if (!result.data) return void toast("You've seen everything on your services. Add one, or mark something as not watched.");
    setPicks([...picks, toCard(result.data)]);
    setOpen(true);
  });
  return (
    <>
      <Button onClick={roll} disabled={pending}><Dices />Pick for me</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={current?.name ?? ""}>
          {current && (
            <div key={current.id} className="animate-fade space-y-4">
              <div className="aspect-video overflow-hidden rounded-xl"><Backdrop art={current.art} eager /></div>
              <MetaLine title={current} />
              <p className="text-muted">{current.synopsis}</p>
              <p className="flex items-center gap-2 text-sm font-semibold"><ServiceBadges title={current} /><AccessLabel title={current} /></p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <WatchButton title={current} /><SaveButton title={current} />
                <Button variant="glass" onClick={roll} disabled={pending}><Dices />Another</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
