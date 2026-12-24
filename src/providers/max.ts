import { defineProvider } from "./types";

export default defineProvider({
  id: "max",
  name: "HBO Max",
  mark: "M",
  color: "#3a2bd6",
  // In Canada, HBO comes with Crave.
  notIn: ["CA"],
  matches: /^(hbo max|max)( |$)/i,
  home: "https://www.hbomax.com",
});
