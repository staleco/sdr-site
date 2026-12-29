import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
    // Keep browser-bound GSAP state inside each isolated test environment.
    server: { deps: { inline: ["gsap", "@gsap/react"] } },
  },
});
