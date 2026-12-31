const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const { randomUUID } = require("node:crypto");
const connectDB = require("./config/db");
const authRoutes = require("./routes/auth");
const jobRoutes = require("./routes/jobs");
const resumeRoutes = require("./routes/resumes");
const compatibilityRoutes = require("./routes/compatibility");
const applicationRoutes = require("./routes/applications");
const { allowedOrigins } = require("./services/http-policy");

function createApp({ connect = connectDB, env = process.env, logger = console } = {}) {
  if ((env.NODE_ENV === "production" || env.VERCEL) && Buffer.byteLength(env.JWT_SECRET || "") < 32) {
    throw new Error("Configure a JWT_SECRET of at least 32 bytes");
  }
  const app = express();
  const origins = allowedOrigins(env);
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.set("X-Request-ID", req.requestId);
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "no-referrer");
    const start = Date.now();
    res.on("finish", () => logger.info(JSON.stringify({ requestId: req.requestId, method: req.method, status: res.statusCode, durationMs: Date.now() - start })));
    const origin = req.get("origin");
    if (origin && !origins.has(origin)) return res.status(403).json({ message: "Origin not allowed", requestId: req.requestId });
    // Browser cookie-authenticated writes must have an explicitly trusted origin.
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("cookie") && !origin) {
      return res.status(403).json({ message: "Origin required", requestId: req.requestId });
    }
    next();
  });
  app.use(cors({ origin: (origin, callback) => callback(null, !!origin && origins.has(origin)), credentials: true }));
  app.use(express.json({ limit: "64kb" }));
  app.use(cookieParser());
  // Process-local defense in depth; durable distributed quotas come with PostgreSQL.
  const authAttempts = new Map();
  app.use(["/api/auth", "/api/v1/auth"], (req, res, next) => {
    if (req.method !== "POST" || !["/login", "/register"].includes(req.path)) return next();
    const now = Date.now();
    const key = req.ip || "unknown";
    if (authAttempts.size >= 10000) {
      for (const [id, record] of authAttempts) if (record.until <= now) authAttempts.delete(id);
      if (authAttempts.size >= 10000 && !authAttempts.has(key)) return res.status(429).json({ message: "Too many requests" });
    }
    let record = authAttempts.get(key);
    if (!record || record.until <= now) { record = { count: 0, until: now + 60000 }; authAttempts.set(key, record); }
    if (++record.count > 10) { res.set("Retry-After", String(Math.ceil((record.until - now) / 1000))); return res.status(429).json({ message: "Too many authentication attempts" }); }
    next();
  });
  app.get(["/api/health", "/api/v1/health"], (_req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));
  app.get(["/api/ready", "/api/v1/ready"], async (_req, res) => {
    try { await connect(); res.json({ status: "ready" }); }
    catch { res.status(503).json({ status: "unavailable" }); }
  });
  const router = express.Router();
  router.use(async (_req, res, next) => {
    try { await connect(); next(); }
    catch { res.status(503).json({ message: "Database temporarily unavailable", requestId: _req.requestId }); }
  });
  router.use("/auth", authRoutes);
  router.use("/jobs", jobRoutes);
  router.use("/resumes", resumeRoutes);
  router.use("/compatibility", compatibilityRoutes);
  router.use("/applications", applicationRoutes);
  app.use("/api/v1", router);
  app.use("/api", router);
  app.use((_req, res) => res.status(404).json({ message: "Not found", requestId: _req.requestId }));
  app.use((err, req, res, _next) => {
    const status = [400, 413].includes(err.status) ? err.status : 500;
    if (status === 500) logger.error(JSON.stringify({ requestId: req.requestId, event: "request_failed" }));
    const message = status === 413 ? "Request too large" : status === 400 ? (err.type === "entity.parse.failed" ? "Invalid JSON" : err.message) : "Server error";
    res.status(status).json({ message, requestId: req.requestId });
  });
  return app;
}
module.exports = { createApp };
