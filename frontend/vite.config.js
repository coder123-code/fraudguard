import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  // globe.gl pulls in three, three/webgpu and three/tsl; pre-bundle them together so only
  // one copy of three's core classes exists (otherwise WebGLRenderer sees foreign objects).
  resolve: { dedupe: ["three"] },
  optimizeDeps: { include: ["three", "three/webgpu", "three/tsl", "react-globe.gl"] },
  build: {
    chunkSizeWarningLimit: 3000,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          charts: ["recharts"],
          maps: ["leaflet", "react-leaflet"],
          motion: ["framer-motion"],
        },
      },
    },
  },
});
