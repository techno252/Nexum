import { defineProvider } from "./types";

export default defineProvider({
  id: "bbc-iplayer",
  name: "BBC iPlayer",
  mark: "iP",
  color: "#ff4c98",
  ink: "#1d0010",
  paid: false,
  regions: ["GB"],
  matches: /^bbc iplayer/i,
  capabilities: { subscription: "none" },
  home: "https://www.bbc.co.uk/iplayer",
  searchUrl: (q) => `https://www.bbc.co.uk/iplayer/search?q=${q}`,
});
