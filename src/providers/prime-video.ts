import { defineProvider } from "./types";

export default defineProvider({
  id: "prime-video",
  name: "Prime Video",
  mark: "P",
  color: "#0f79af",
  // "Amazon Video" is the partner name for the Prime Video rental and purchase store.
  matches: /^(amazon prime video|prime video|amazon video)/i,
  home: "https://www.primevideo.com",
  searchUrl: (q) => `https://www.primevideo.com/search/?phrase=${q}`,
});
