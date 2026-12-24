"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Field, Input } from "./ui/field";
import { useViewer } from "./viewer-provider";

declare global {
  interface Window {
    /** Present only inside the desktop app (desktop/preload.cjs). */
    nexumDesktop?: { connectLibrary(token: string): Promise<{ ok: true } | { ok: false; error: string }> };
  }
}

const TOKEN_PAGE = "https://www.themoviedb.org/settings/api";
const never = () => () => {};

/** Swaps the sample library for the real one. The desktop app can do it here; elsewhere it's a server setting. */
export function ConnectLibrary({ className }: { className?: string }) {
  const { isKids } = useViewer();
  const desktop = useSyncExternalStore(never, () => Boolean(window.nexumDesktop), () => false);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [pending, start] = useTransition();
  if (isKids) return null;
  if (!desktop) return <p className={className}>To load real movies and shows, set <code className="text-text">TMDB_ACCESS_TOKEN</code> in <code className="text-text">.env</code> and restart Nexum.</p>;
  return (
    <Dialog onOpenChange={() => setError(null)}>
      <DialogTrigger asChild><Button className={className}>Connect real movies and shows</Button></DialogTrigger>
      <DialogContent title="Connect real movies and shows" description="Nexum gets titles, artwork and where they stream from TMDB. It's free for personal use and needs a token from your TMDB account.">
        <ol className="mb-6 list-decimal space-y-1.5 pl-5 text-sm text-muted">
          <li>Open <a href={TOKEN_PAGE} target="_blank" rel="noopener noreferrer" className="text-text underline underline-offset-4">your TMDB API settings</a> and sign in.</li>
          <li>Copy the long “API Read Access Token”.</li>
          <li>Paste it here. It stays on this computer.</li>
        </ol>
        <form onSubmit={(e) => {
          e.preventDefault();
          const token = String(new FormData(e.currentTarget).get("token"));
          start(async () => {
            const r = await window.nexumDesktop!.connectLibrary(token);
            setError(r.ok ? null : r.error);
            setConnected(r.ok);
          });
        }}>
          <Field label="API Read Access Token"><Input name="token" type="password" autoComplete="off" spellCheck={false} required /></Field>
          {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
          <Button type="submit" className="mt-5" disabled={pending || connected}>{connected ? "Connected. Restarting…" : pending ? "Checking…" : "Connect"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
