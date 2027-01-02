import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  // The preview pages are rendered to HTML in their tests. Their font packages are CSS, which Node cannot load by itself.
  oxc: { jsx: { runtime: "automatic" } },
  test: { include: ["src/**/*.test.{ts,tsx}"], server: { deps: { inline: [/@fontsource/] } } },
});
