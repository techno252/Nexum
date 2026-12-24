"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { joinList, joinParty } from "@/actions";
import { Button } from "./ui/button";

export function JoinButton({ kind, code }: { kind: "list" | "party"; code: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button size="lg" disabled={pending} onClick={() => start(async () => {
      if (kind === "party") {
        const r = await joinParty(code);
        if (r.ok) router.refresh(); else toast.error(r.error);
      } else {
        const r = await joinList(code);
        if (r.ok) router.push(`/watchlist?list=${r.data.id}`); else toast.error(r.error);
      }
    })}>{kind === "party" ? "Join watch party" : "Join list"}</Button>
  );
}
