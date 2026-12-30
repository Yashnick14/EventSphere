import process from "node:process";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  devtools: process.env.EVENTSPHERE_DEVTOOLS === "true" ? { apply: "serve" } : false,
  plugins: [react(), tailwindcss()],
});

