import { defineConfig } from "vitest/config";
import { fileURLToPath, URL } from "node:url";

// Pruebas unitarias (sin el plugin PWA). Ejecuta: npm test
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/**/*.test.ts"], environment: "node", setupFiles: ["tests/setup.ts"] },
});
