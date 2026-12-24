import { defineProvider } from "./types";

export default defineProvider({
  id: "peacock",
  name: "Peacock",
  mark: "Pk",
  color: "#f4c20d",
  ink: "#1a1400",
  regions: ["US"],
  matches: /^peacock/i,
  home: "https://www.peacocktv.com",
});
