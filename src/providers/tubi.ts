import { defineProvider } from "./types";

export default defineProvider({
  id: "tubi",
  name: "Tubi",
  mark: "T",
  color: "#7408ff",
  paid: false,
  regions: ["US", "CA", "AU", "MX"],
  matches: /^tubi/i,
  capabilities: { subscription: "none" },
  home: "https://tubitv.com",
  searchUrl: (q) => `https://tubitv.com/search/${q}`,
});
