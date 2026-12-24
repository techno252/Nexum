import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

export default defineConfig([
  ...next,
  ...ts,
  // Artwork is served pre-sized by TMDB's CDN or our own SVG route, so next/image adds nothing.
  {
    rules: {
      "@next/next/no-img-element": "off",
      // Leading underscores mark values dropped on purpose while copying the rest of an object.
      "@typescript-eslint/no-unused-vars": ["warn", { varsIgnorePattern: "^_", argsIgnorePattern: "^_" }],
    },
  },
  // Electron loads its entry files as CommonJS.
  { files: ["desktop/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
  globalIgnores([".next/**", "next-env.d.ts", "drizzle/**"]),
]);
