import { defineProvider } from "./types";

export default defineProvider({
  id: "hulu",
  name: "Hulu",
  mark: "h",
  color: "#1ce783",
  ink: "#04140b",
  regions: ["US"],
  matches: /^hulu/i,
  home: "https://www.hulu.com",
  searchUrl: (q) => `https://www.hulu.com/search?q=${q}`,
});
