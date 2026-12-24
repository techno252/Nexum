import { defineProvider } from "./types";

export default defineProvider({
  id: "disney-plus",
  name: "Disney+",
  mark: "D+",
  color: "#11318f",
  matches: /^disney( plus|\+)/i,
  home: "https://www.disneyplus.com",
});
