import "dotenv/config";
import express from "express";
import path from "node:path";
import { createProxyMiddleware } from "http-proxy-middleware";
import { createServer as createViteServer } from "vite";

const PORT = Number(process.env.PORT || 3000);
const API_SERVER_URL = process.env.API_SERVER_URL || "http://127.0.0.1:8000";
const IS_PROD = process.env.NODE_ENV === "production";

async function startServer() {
  const app = express();

  app.disable("x-powered-by");

  // ── Security headers ──────────────────────────────────────────────
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()"
    );
    if (IS_PROD) {
      res.setHeader(
        "Strict-Transport-Security",
        "max-age=31536000; includeSubDomains"
      );
      res.setHeader(
        "Content-Security-Policy",
        [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com",
          "img-src 'self' data: blob: https:",
          "connect-src 'self'",
          "frame-ancestors 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join("; ")
      );
    }
    next();
  });

  app.use(
    createProxyMiddleware({
      pathFilter: "/api",
      target: API_SERVER_URL,
      changeOrigin: true,
    })
  );

  // The admin panel is a separate Vite entry (admin/index.html). Route
  // /admin and /admin/ to it explicitly; the SPA fallback below must not
  // swallow it and serve the customer-facing app instead.
  const adminHtmlProd = path.resolve("dist/admin/index.html");

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use((req, _res, next) => {
      if (req.path === "/admin" || req.path === "/admin/") {
        req.url = "/admin/index.html";
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve("dist");
    app.get(["/admin", "/admin/"], (_req, res) => {
      res.sendFile(adminHtmlProd);
    });
    app.use(express.static(distPath));
    // SPA fallback: any non-API GET returns the app shell.
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `[MediCostBD UI] Listening on port ${PORT} (${IS_PROD ? "production" : "development"}); API: ${API_SERVER_URL}`
    );
  });
}

startServer().catch((err) => {
  console.error("[MediCostBD UI] Failed to start:", err);
  process.exit(1);
});
