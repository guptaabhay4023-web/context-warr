import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";
import process from "node:process";
import { defineConfig, loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => {
  // Vite exposes VITE_* values to import.meta.env. Server-only values are also
  // copied into Node's process.env for local TanStack Start server functions.
  // This does not expose unprefixed secrets to the browser bundle.
  const env = loadEnv(mode, process.cwd(), "");
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }

  return {
    plugins: [
      tsconfigPaths(),
      tailwindcss(),
      tanstackStart({ server: { entry: "./server.ts" } }),
      nitro(),
      react(),
    ],
    server: {
      host: "0.0.0.0",
      port: 8080,
      strictPort: true,
    },
  };
});
