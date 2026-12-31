function parseBudget(env = process.env) {
  if (env.ENABLE_JSEARCH !== "true") return null;
  const numbers = ["JSEARCH_DAILY_LIMIT","JSEARCH_MONTHLY_LIMIT"].map(key => {
    const raw = env[key] || "";
    if (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 10000) throw new Error(key + " requires a verified positive quota");
    return Number(raw);
  });
  if (numbers[0] > numbers[1]) throw new Error("Daily quota must not exceed monthly quota");
  return {daily:numbers[0],monthly:numbers[1]};
}
async function ingest({provider,store,budget,maxPages=1,now=()=>new Date(),wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}) {
  if (!budget || !Number.isInteger(maxPages) || maxPages < 1 || maxPages > 5) throw new Error("Invalid ingestion configuration");
  const started = now();
  const run = await store.start({provider:provider.name,started_at:started,status:"running"});
  const result = {requests:0,accepted:0,rejected:0,failures:0,quota_exhausted:false,status:"completed"};
  try {
    // Rotate first category by UTC day so a small quota still covers different categories over time.
    const offset = Math.floor(started.getTime()/86400000) % provider.queries.length;
    const queries = [...provider.queries.slice(offset),...provider.queries.slice(0,offset)];
    outer: for (const [query,domain] of queries) {
      for (let page=1;page<=maxPages;page++) {
        let response;
        for (let attempt=0;attempt<2;attempt++) {
          if (!await store.reserve(provider.name,now(),budget)) { result.quota_exhausted=true; break outer; }
          result.requests++;
          try { response = await provider.fetchPage(query,domain,page,now()); break; }
          catch(error) {
            const status = error.response?.status;
            if ([401,403,429].includes(status)) { result.failures++; break outer; }
            if (attempt === 0 && (status >= 500 || error.code === "ECONNABORTED" || error.code === "ETIMEDOUT")) { await wait(500); continue; }
            result.failures++;
            break;
          }
        }
        if (!response) break;
        result.rejected += response.received - response.jobs.length;
        for (const job of response.jobs) { await store.upsert(job); result.accepted++; }
        if (!response.received) break;
      }
    }
    await store.expire(now());
  } catch {
    result.failures++;
  } finally {
    result.status = result.failures ? (result.accepted ? "partial" : "failed") : "completed";
    result.finished_at = now();
    await store.finish(run,result);
  }
  return result;
}
module.exports = {parseBudget,ingest};
