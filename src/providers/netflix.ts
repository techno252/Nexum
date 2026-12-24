import { defineProvider } from "./types";

export default defineProvider({
  id: "netflix",
  name: "Netflix",
  mark: "N",
  color: "#b20710",
  matches: /^netflix/i,
  home: "https://www.netflix.com",
  searchUrl: (q) => `https://www.netflix.com/search?q=${q}`,
});
