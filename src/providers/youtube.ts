import { defineProvider } from "./types";

export default defineProvider({
  id: "youtube",
  name: "YouTube",
  mark: "YT",
  color: "#ff0033",
  paid: false,
  matches: /^youtube( free)?$/i,
  // The IFrame Player API is a public, documented way to play and measure videos in other apps.
  capabilities: { subscription: "none", playback: "native", progress: "native" },
  home: "https://www.youtube.com",
  deepLink: (title) =>
    title.youtubeId
      ? { url: `https://www.youtube.com/watch?v=${title.youtubeId}`, lands: "title" }
      : { url: `https://www.youtube.com/results?search_query=${encodeURIComponent(title.name)}`, lands: "search" },
  embed: (title) => (title.youtubeId ? { kind: "youtube", videoId: title.youtubeId } : null),
});
