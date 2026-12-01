import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { "/api": "http://localhost:8000" },
    fs: { allow: [".."] }, // ../examples 의 데모 연습장을 읽기 위해
  },
});
