import { defineProvider } from "./types";

export default defineProvider({
  id: "apple-tv",
  name: "Apple TV+",
  mark: "tv",
  color: "#e8e8ed",
  ink: "#111",
  // Covers both the subscription and the Apple TV store.
  matches: /^apple tv/i,
  home: "https://tv.apple.com",
  searchUrl: (q) => `https://tv.apple.com/search?term=${q}`,
});
