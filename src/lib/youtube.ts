/** The parts of YouTube's official IFrame Player API that Nexum uses. */
export interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, options: {
    videoId: string; host?: string; width?: string; height?: string;
    playerVars?: Record<string, string | number>;
    events?: { onReady?(): void; onStateChange?(e: { data: number }): void; onError?(e: { data: number }): void };
  }) => YTPlayer;
}
declare global {
  interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?(): void }
}

let loading: Promise<YTNamespace> | null = null;

export function loadYouTube() {
  return (loading ??= new Promise<YTNamespace>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => { loading = null; reject(new Error("YouTube could not be reached")); };
    document.head.append(script);
  }));
}
