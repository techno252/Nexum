"use client";

import { ExternalLink, Maximize, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { clock } from "@/lib/format";
import { loadYouTube, type YTPlayer } from "@/lib/youtube";
import { Button } from "./ui/button";
import { Slider } from "./ui/field";

const PLAYING = 1;
const PAUSED = 2;
const ENDED = 0;

export interface PlayerHandle { sync(state: { playing: boolean; positionSec: number }): void }
interface Props {
  titleId: string;
  name: string;
  videoId: string;
  startAt?: number;
  /** Off for watch party guests, who follow the host. */
  controls?: boolean;
  onChange?(state: { playing: boolean; positionSec: number }): void;
  ref?: React.Ref<PlayerHandle>;
}

/**
 * YouTube's own player with Nexum's controls underneath it. The controls never cover the video,
 * because YouTube's terms do not allow overlays.
 */
export function Player({ titleId, name, videoId, startAt = 0, controls = true, onChange, ref }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const notify = useRef(onChange);
  const lastSaved = useRef(startAt);
  const [state, setState] = useState({ ready: false, playing: false, muted: false, time: startAt, duration: 0 });
  const [scrub, setScrub] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { notify.current = onChange; }, [onChange]);

  const save = useCallback(() => {
    const p = player.current;
    const positionSec = p?.getCurrentTime?.() ?? 0;
    const durationSec = p?.getDuration?.() ?? 0;
    if (durationSec < 1 || Math.abs(positionSec - lastSaved.current) < 2) return;
    lastSaved.current = positionSec;
    void fetch("/api/progress", {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titleId, providerId: "youtube", season: 0, episode: 0, positionSec, durationSec }),
    }).catch(() => {});
  }, [titleId]);

  useEffect(() => {
    let gone = false;
    const host = mount.current!;
    const el = document.createElement("div");
    host.append(el);
    loadYouTube().then((YT) => {
      if (gone) return;
      const p = new YT.Player(el, {
        videoId, host: "https://www.youtube-nocookie.com", width: "100%", height: "100%",
        playerVars: { start: Math.floor(startAt), playsinline: 1, rel: 0, controls: controls ? 1 : 0 },
        events: {
          onReady: () => { player.current = p; setState((s) => ({ ...s, ready: true, duration: p.getDuration(), muted: p.isMuted() })); },
          onStateChange: ({ data }) => {
            setState((s) => ({ ...s, playing: data === PLAYING, duration: p.getDuration() }));
            if (data === PLAYING || data === PAUSED) notify.current?.({ playing: data === PLAYING, positionSec: p.getCurrentTime() });
            if (data === PAUSED || data === ENDED) save();
          },
          onError: () => setError("YouTube couldn't play this video here."),
        },
      });
    }).catch(() => { if (!gone) setError("YouTube couldn't be reached. Check your connection or ad blocker."); });
    return () => { gone = true; save(); player.current?.destroy(); player.current = null; host.replaceChildren(); };
    // The player is created once per video; later start positions go through seekTo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  useEffect(() => {
    if (!state.playing) return;
    const tick = setInterval(() => setState((s) => ({ ...s, time: player.current?.getCurrentTime() ?? s.time })), 500);
    const beat = setInterval(save, 10_000);
    return () => { clearInterval(tick); clearInterval(beat); };
  }, [state.playing, save]);
  useEffect(() => {
    window.addEventListener("pagehide", save);
    return () => window.removeEventListener("pagehide", save);
  }, [save]);

  const seek = (to: number) => {
    const p = player.current;
    if (!p) return;
    const time = Math.max(0, Math.min(to, p.getDuration()));
    p.seekTo(time, true);
    setState((s) => ({ ...s, time }));
    notify.current?.({ playing: p.getPlayerState() === PLAYING, positionSec: time });
  };
  const toggle = () => (state.playing ? player.current?.pauseVideo() : player.current?.playVideo());

  useImperativeHandle(ref, () => ({
    sync({ playing, positionSec }) {
      const p = player.current;
      if (!p) return;
      if (Math.abs(p.getCurrentTime() - positionSec) > 2.5) p.seekTo(positionSec, true);
      if (playing && p.getPlayerState() !== PLAYING) p.playVideo();
      if (!playing && p.getPlayerState() === PLAYING) p.pauseVideo();
    },
  }));

  const url = `https://www.youtube.com/watch?v=${videoId}`;
  return (
    <div onKeyDown={(e) => {
      if (!controls || (e.target as HTMLElement).closest("button, [role=slider], input")) return;
      if (e.key === " " || e.key === "k") { e.preventDefault(); toggle(); }
    }}>
      <div ref={frame} className="relative aspect-video overflow-hidden rounded-2xl bg-black [&_iframe]:size-full">
        <div ref={mount} className="size-full" />
        {error && (
          <div role="alert" className="absolute inset-0 grid place-items-center bg-surface p-6 text-center">
            <div><p className="mb-4 text-muted">{error}</p><Button asChild><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink />Open {name} on YouTube</a></Button></div>
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1">
        {controls && (
          <>
            <Button size="icon" aria-label={state.playing ? "Pause" : "Play"} disabled={!state.ready} onClick={toggle}>{state.playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</Button>
            <Button size="icon-sm" variant="ghost" aria-label="Back 10 seconds" disabled={!state.ready} onClick={() => seek(state.time - 10)}><RotateCcw /></Button>
            <Button size="icon-sm" variant="ghost" aria-label="Forward 10 seconds" disabled={!state.ready} onClick={() => seek(state.time + 10)}><RotateCw /></Button>
          </>
        )}
        <Slider label="Position" className="mx-2 min-w-32 flex-1" min={0} max={Math.max(1, state.duration)} step={1} disabled={!state.ready || !controls}
          value={[scrub ?? state.time]} onValueChange={([v]) => setScrub(v)} onValueCommit={([v]) => { setScrub(null); seek(v); }} />
        <span className="text-sm text-muted tabular-nums">{clock(scrub ?? state.time)} / {clock(state.duration)}</span>
        <Button size="icon-sm" variant="ghost" aria-label={state.muted ? "Unmute" : "Mute"} disabled={!state.ready} onClick={() => {
          if (state.muted) player.current?.unMute(); else player.current?.mute();
          setState((s) => ({ ...s, muted: !s.muted }));
        }}>{state.muted ? <VolumeX /> : <Volume2 />}</Button>
        <Button size="icon-sm" variant="ghost" aria-label="Full screen" onClick={() => void frame.current?.requestFullscreen?.()}><Maximize /></Button>
      </div>
    </div>
  );
}
