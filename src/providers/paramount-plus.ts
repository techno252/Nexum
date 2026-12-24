import { defineProvider } from "./types";

export default defineProvider({
  id: "paramount-plus",
  name: "Paramount+",
  mark: "P+",
  color: "#0057d9",
  matches: /^paramount( plus|\+)/i,
  home: "https://www.paramountplus.com",
});
