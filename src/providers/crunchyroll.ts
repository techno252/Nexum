import { defineProvider } from "./types";

export default defineProvider({
  id: "crunchyroll",
  name: "Crunchyroll",
  mark: "Cr",
  color: "#f47521",
  ink: "#1c0a00",
  matches: /^crunchyroll/i,
  home: "https://www.crunchyroll.com",
  searchUrl: (q) => `https://www.crunchyroll.com/search?q=${q}`,
});
