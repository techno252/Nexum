import { defineProvider } from "./types";

export default defineProvider({
  id: "crave",
  name: "Crave",
  mark: "Cr",
  color: "#0a7cff",
  regions: ["CA"],
  matches: /^crave( |$)/i,
  // Crave documents no search address, so links open its home page.
  home: "https://www.crave.ca",
});
