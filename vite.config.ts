import { defineConfig } from "vitest/config";
import { text } from "./src/content.ts";

export default defineConfig({
  base: "./",
  plugins: [
    {
      // The page title comes from the content file, like all player-facing text.
      name: "title-from-content",
      transformIndexHtml: (html) => html.replace("%TITLE%", text.title),
    },
  ],
  test: {
    include: ["src/**/*.test.ts"],
  },
});
