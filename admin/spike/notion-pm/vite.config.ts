// Spike only (not shipped): runs beside the local audit app and talks to the same worker API (node ../../dev/audit-server.mjs).
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  base: "/spike/",
  plugins: [react(), tailwindcss()],
  resolve: {
    // Reuse the admin app's components and theme; one React for both.
    alias: {
      "@": fileURLToPath(new URL("../../src", import.meta.url)),
      // Same copy as the admin components use, so a table or board built here talks to the same library instance.
      "@tanstack/react-table": fileURLToPath(new URL("../../node_modules/@tanstack/react-table", import.meta.url)),
    },
    dedupe: ["react", "react-dom"],
  },
  // Split vendors only so the build report shows what each library costs.
  build: {
    rolldownOptions: {
      output: {
        advancedChunks: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: "markdown", test: /node_modules[\\/](remark|micromark|mdast|unified|unist|hast|vfile|decode-named|character-entities|property-information|ccount|zwitch|longest-streak|markdown-table|devlop|bail|trough|is-plain-obj|space-separated|comma-separated|html-void|stringify-entities|@platejs[\\/]markdown)/ },
            { name: "plate", test: /node_modules[\\/](platejs|@platejs|slate|slate-react|slate-dom|slate-history|is-hotkey|jotai|zustand|zustand-x|jotai-x|lodash|immer|@udecode|react-compiler-runtime|nanoid|clsx)/ },
            { name: "dnd", test: /node_modules[\\/](react-dnd|react-dnd-html5-backend|dnd-core|@react-dnd|redux)/ },
            { name: "admin-ui", test: /node_modules[\\/](@base-ui|@dnd-kit|@tanstack|sonner|lucide-react|class-variance-authority|tailwind-merge)/ },
          ],
        },
      },
    },
  },
  server: { port: 5182, strictPort: true, proxy: { "/api": "http://127.0.0.1:8797" } },
});
