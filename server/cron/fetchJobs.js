const cron = require("node-cron");
const { parseBudget, ingest } = require("../pipelines/runner");
const { createJSearchProvider } = require("../pipelines/jsearch");
const store = require("../pipelines/mongo-store");
let running = false;
async function runNow() {
  const budget = parseBudget();
  if (!budget) return {status:"disabled"};
  if (running) return {status:"already_running"};
  running = true;
  try {
    const key = process.env.JSEARCH_API_KEY || process.env.RAPIDAPI_KEY;
    const provider = createJSearchProvider({key});
    await store.prepare();
    return await ingest({provider,store,budget});
  } finally {running = false;}
}
function startCron() {
  cron.schedule("0 0,12 * * *", () => {
    runNow().then(result => console.log(JSON.stringify({event:"ingestion",...result}))).catch(() => console.error("Ingestion configuration or storage failed"));
  },{timezone:"UTC"});
}
module.exports = { startCron,runNow };
