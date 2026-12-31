require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const {parseBudget} = require("../pipelines/runner");
const {runNow} = require("./fetchJobs");
(async () => {
  try {
    if (!parseBudget()) {console.log("JSearch ingestion disabled");return;}
    await connectDB();
    const result = await runNow();
    console.log(JSON.stringify(result));
    if (["failed","partial"].includes(result.status)) process.exitCode=1;
  } catch { console.error("Ingestion failed: check provider configuration and database");process.exitCode=1; }
  finally { await mongoose.disconnect(); }
})();
