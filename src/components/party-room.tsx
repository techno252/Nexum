"use client";

import { Check, Copy, Send } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { sendPartyMessage, setPartyPlayhead, setPartyReady } from "@/actions";
import type { CardTitle } from "@/lib/card";
import { cn } from "@/lib/utils";
import type { PartyState } from "@/server/parties";
import { Player, type PlayerHandle } from "./player";
import { WatchButton } from "./title-actions";
import { Avatar } from "./top-bar";
import { Button } from "./ui/button";
import { Input } from "./ui/field";

function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, []);
  if (now === null) return null;
  const left = Math.ceil((Date.parse(to) - now) / 1000);
  if (left <= 0) return <>It&apos;s time. Press play together.</>;
  const [d, h, m, s] = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
  return <>Starts in <span className="tabular-nums">{d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}:${String(s).padStart(2, "0")}`}</span></>;
}

export function PartyRoom({ code, title, videoId, me, initial }: { code: string; title: CardTitle; videoId: string | null; me: string; initial: PartyState }) {
  const [state, setState] = useState(initial);
  const player = useRef<PlayerHandle>(null);
  const log = useRef<HTMLOListElement>(null);
  const self = state.members.find((m) => m.id === me);

  const load = useCallback(async () => {
    const res = await fetch(`/api/parties/${code}`, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const next: PartyState = await res.json();
    setState(next);
    if (!next.isHost) player.current?.sync(next);
  }, [code]);
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) void load(); }, 2500);
    return () => clearInterval(timer);
  }, [load]);
  const count = state.messages.length;
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [count]);

  const invite = async () => {
    const link = `${window.location.origin}/party/${code}`;
    await navigator.clipboard.writeText(link).then(() => toast("Invite link copied"), () => toast(link));
  };
  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_23rem]">
      <div>
        {videoId ? (
          <>
            <Player ref={player} titleId={title.id} name={title.name} videoId={videoId} controls={state.isHost}
              onChange={state.isHost ? (s) => void setPartyPlayhead({ code, ...s }) : undefined} />
            <p className="mt-3 text-sm text-muted">{state.isHost ? "You're the host. Play, pause and skip for everyone from here." : "The host controls playback. If your browser blocks autoplay, press play on the video once."}</p>
          </>
        ) : (
          <div className="rounded-2xl border bg-surface/80 p-7 backdrop-blur">
            <p className="display text-3xl sm:text-4xl"><Countdown to={state.startsAt} /></p>
            <p className="mt-4 max-w-xl text-muted">This one plays in each person&apos;s own app, so Nexum can&apos;t press play for you. Open it, get ready, and start when the timer reaches zero.</p>
            <div className="mt-6"><WatchButton title={title} /></div>
          </div>
        )}
        <section className="mt-9">
          <div className="mb-3 flex items-center justify-between gap-4"><h2 className="display text-lg">Who&apos;s here</h2><Button size="sm" variant="glass" onClick={invite}><Copy />Copy invite link</Button></div>
          <ul className="divide-y">
            {state.members.map((m) => (
              <li key={m.id} className={cn("flex items-center gap-4 py-3", !m.here && "opacity-55")}>
                <Avatar name={m.name} color={m.color} />
                <div className="min-w-0 flex-1"><p className="font-semibold">{m.name}{m.host && <span className="ml-2 text-sm font-normal text-faint">Host</span>}</p>
                  <p className={cn("text-sm", m.watchesOn ? "text-lit" : "text-faint")}>{m.watchesOn ? `Can watch on ${m.watchesOn}` : "None of their services has this"}</p></div>
                {m.id !== me && <span className="text-sm text-muted">{!m.here ? "Away" : m.ready ? "Ready" : "Getting ready"}</span>}
                {m.id === me && self && <Button size="sm" variant={self.ready ? "primary" : "glass"} aria-pressed={self.ready} onClick={async () => { const r = await setPartyReady({ code, ready: !self.ready }); if (r.ok) void load(); else toast.error(r.error); }}>{self.ready && <Check />}{self.ready ? "Ready" : "I'm ready"}</Button>}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section aria-label="Chat" className="flex h-[30rem] flex-col rounded-2xl border bg-surface/80 backdrop-blur xl:h-[38rem]">
        <h2 className="border-b px-5 py-4 font-semibold">Chat</h2>
        <ol ref={log} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto px-5 py-4 text-sm">
          {state.messages.map((m) => <li key={m.id}><span className="font-semibold" style={{ color: `color-mix(in oklab, ${m.color} 55%, white)` }}>{m.name}</span> <span className="break-words text-text/90">{m.body}</span></li>)}
          {!count && <li className="text-faint">No messages yet. Say hello.</li>}
        </ol>
        <form className="flex gap-2 border-t p-3" onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const body = String(new FormData(form).get("body")).trim();
          if (!body) return;
          form.reset();
          const r = await sendPartyMessage({ code, body });
          if (r.ok) void load(); else toast.error(r.error);
        }}>
          <Input name="body" maxLength={400} autoComplete="off" placeholder="Message" aria-label="Message" /><Button type="submit" size="icon" aria-label="Send"><Send /></Button>
        </form>
      </section>
    </div>
  );
}
