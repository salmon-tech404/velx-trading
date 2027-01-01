import { defineConfig, loadEnv, createLogger } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

const customLogger = createLogger();
const originalLoggerError = customLogger.error.bind(customLogger);
let lastBackendWaitNotice = 0;

customLogger.error = (msg, options) => {
  if (msg.includes("ECONNREFUSED") || msg.includes("http proxy error")) {
    const now = Date.now();
    if (now - lastBackendWaitNotice > 15000) {
      lastBackendWaitNotice = now;
      console.log(
        "\x1b[33m%s\x1b[0m",
        "⏳ [Vite Proxy] Đang chờ kết nối tới Backend (127.0.0.1:8000)... Sẽ tự động kết nối ngay khi Backend sẵn sàng."
      );
    }
    return;
  }
  originalLoggerError(msg, options);
};

const PROXY_PATHS = [
  "/api",
  "/auth",
  "/sessions",
  "/swarm/presets",
  "/swarm/runs",
  "/qveris",
  "/settings/llm",
  "/settings/data-sources",
  "/channels",
  "/mandate",
  "/live",
  "/upload",
  "/shadow-reports",
  "/scheduled-runs",
  "/options",
];

function terminalLoggerPlugin() {
  return {
    name: "vite-terminal-logger",
    configureServer(server: any) {
      server.middlewares.use("/api/terminal-log", (req: any, res: any) => {
        let body = "";
        req.on("data", (chunk: any) => {
          body += chunk;
        });
        req.on("end", () => {
          try {
            const data = JSON.parse(body);
            const time = new Date().toLocaleTimeString();
            const color =
              data.level === "TRADE"
                ? "\x1b[32m" // Green
                : data.level === "WARN"
                ? "\x1b[33m" // Yellow
                : data.level === "ERROR"
                ? "\x1b[31m" // Red
                : data.level === "AUTO_OPTIMIZE"
                ? "\x1b[35m" // Magenta
                : "\x1b[36m"; // Cyan
            const reset = "\x1b[0m";
            console.log(`[${time}] ${color}[${data.level || "INFO"}] [${data.category || "BOT"}]${reset} ${data.message}`);
          } catch {}
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ status: "ok" }));
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.VITE_API_URL || "http://127.0.0.1:8000";
  const apiProxy = {
    target: apiTarget,
    changeOrigin: true,
    configure: (proxy: any) => {
      proxy.on("error", (_err: any, _req: any, res: any) => {
        if (res && !res.headersSent && !res.writableEnded) {
          try {
            res.writeHead(503, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                status: "waiting_for_backend",
                message: "Đang chờ kết nối tới Backend (127.0.0.1:8000)...",
              })
            );
          } catch {}
        }
      });
    },
  };
  const apiProxyWithHtmlFallback = {
    ...apiProxy,
    bypass(req: { headers: { accept?: string } }) {
      if (req.headers.accept?.includes("text/html")) {
        return "/index.html";
      }
    },
  };

  return {
    customLogger,
    plugins: [react(), terminalLoggerPlugin()],
    resolve: {
      alias: { "@": path.resolve(import.meta.dirname, "./src") },
    },
    server: {
      port: 5899,
      host: "0.0.0.0",
      allowedHosts: true,
      proxy: {
        ...Object.fromEntries(PROXY_PATHS.map((p) => [p, apiProxy])),
        "/binance-testnet": {
          target: "https://testnet.binancefuture.com",
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/binance-testnet/, ""),
        },
        "/binance-mainnet": {
          target: "https://fapi.binance.com",
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/binance-mainnet/, ""),
        },
        "^/runs/[^/]+/?$": apiProxyWithHtmlFallback,
        "/runs": apiProxy,
        "/correlation": apiProxyWithHtmlFallback,
        "/options": apiProxyWithHtmlFallback,
        "^/alpha(?:/|$)": apiProxy,
      },
    },
    preview: {
      port: 5899,
      host: "0.0.0.0",
      proxy: {
        ...Object.fromEntries(PROXY_PATHS.map((p) => [p, apiProxy])),
        "/binance-testnet": {
          target: "https://testnet.binancefuture.com",
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/binance-testnet/, ""),
        },
        "/binance-mainnet": {
          target: "https://fapi.binance.com",
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/binance-mainnet/, ""),
        },
        "^/runs/[^/]+/?$": apiProxyWithHtmlFallback,
        "/runs": apiProxy,
        "/correlation": apiProxyWithHtmlFallback,
        "/options": apiProxyWithHtmlFallback,
        "^/alpha(?:/|$)": apiProxy,
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id: string) => {
            if (/node_modules\/(react|react-dom|react-router)\//.test(id)) return "vendor-react";
            if (/node_modules\/echarts\//.test(id)) return "vendor-charts";
            return undefined;
          },
        },
      },
    },
  };
});
