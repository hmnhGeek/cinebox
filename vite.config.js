import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react()],

    // The UI always calls the server that served it, so the sign-in cookie goes with every
    // request and no other website ever needs access to the API.
    define: {
      "import.meta.env.VITE_API_BASE_URL": JSON.stringify(""),
    },

    server: {
      proxy: {
        "/api": {
          // An older .env still names the backend in VITE_API_BASE_URL.
          target:
            env.VITE_PROXY_TARGET || env.VITE_API_BASE_URL || "http://localhost:8080",
          // The Host header must stay the dev server's, to match the page's origin.
          changeOrigin: false,
        },
      },
    },
  };
});
