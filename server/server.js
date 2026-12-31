require("dotenv").config();
const { createApp } = require("./app");
const connectDB = require("./config/db");
const { startCron } = require("./cron/fetchJobs");

async function start() {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) throw new Error("Configure a JWT_SECRET of at least 32 bytes");
  await connectDB();
  // Opt in only after reviewing the provider's request quota.
  if (process.env.ENABLE_LEGACY_CRON === "true") startCron();
  const port = process.env.PORT || 5000;
  createApp().listen(port, () => console.log("DevScout server listening on " + port));
}
start().catch(() => { console.error("Server startup failed: check configuration and database connectivity"); process.exitCode = 1; });
