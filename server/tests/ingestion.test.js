const test = require("node:test");
const assert = require("node:assert/strict");
const {normalizeJSearch,safeUrl} = require("../pipelines/normalize");
const {parseBudget,ingest} = require("../pipelines/runner");
const {createJSearchProvider} = require("../pipelines/jsearch");
const now = () => new Date("2026-12-31T00:00:00Z");
const raw = {job_id:"id1",job_title:" Engineer ",employer_name:"Example",job_apply_link:"https://example.com/jobs/12?utm_source=test"};
test("normalization rejects unsafe links and does not fabricate missing metadata", () => {
  assert.equal(safeUrl("javascript:alert(1)"),null);
  assert.equal(safeUrl("https://user:pass@example.com"),null);
  assert.equal(normalizeJSearch({...raw,job_apply_link:"#"},"SDE",now()),null);
  const job = normalizeJSearch(raw,"SDE",now());
  assert.equal(job.job_employment_type,"UNKNOWN");
  assert.equal(job.job_is_remote,null);
  assert.equal(job.job_posted_at_datetime_utc,null);
  assert.equal(job.job_title,"Engineer");
  const same = normalizeJSearch({...raw,job_id:"id2",job_apply_link:"https://example.com/jobs/12?utm_medium=test"},"SDE",now());
  assert.equal(job.fingerprint,same.fingerprint);
});
test("explicit past application deadline expires listing", () => {
  assert.equal(normalizeJSearch({...raw,job_offer_expiration_datetime_utc:"2026-01-01"},"SDE",now()).expired,true);
});
test("provider is opt-in and needs explicit bounded quotas", () => {
  assert.equal(parseBudget({}),null);
  assert.throws(()=>parseBudget({ENABLE_JSEARCH:"true"}));
  assert.throws(()=>parseBudget({ENABLE_JSEARCH:"true",JSEARCH_DAILY_LIMIT:"8",JSEARCH_MONTHLY_LIMIT:"7"}));
  assert.deepEqual(parseBudget({ENABLE_JSEARCH:"true",JSEARCH_DAILY_LIMIT:"1",JSEARCH_MONTHLY_LIMIT:"3"}),{daily:1,monthly:3});
});
test("adapter normalizes mixed records and has a bounded timeout", async () => {
  const provider = createJSearchProvider({key:"test",http:{get:async (url,options)=>{
    assert.equal(url,"https://jsearch.p.rapidapi.com/search");
    assert.equal(options.timeout,10000);
    return {data:{data:[raw,{}]}};
  }}});
  const result = await provider.fetchPage("query","SDE",1,now());
  assert.equal(result.received,2);
  assert.equal(result.jobs.length,1);
});
function memoryStore(max) {
  let consumed=0;
  const records=new Map();
  let finished;
  return {records,get finished(){return finished;},start:async()=>({}),finish:async(_,r)=>{finished=r;},reserve:async()=>consumed++<max,upsert:async job=>records.set(job.fingerprint,job),expire:async()=>{}};
}
test("ingestion respects quota and duplicate canonical records collapse in test store", async () => {
  const store=memoryStore(2);
  const job=normalizeJSearch(raw,"SDE",now());
  const provider={name:"mock",queries:[["a","SDE"],["b","SDE"],["c","SDE"]],fetchPage:async()=>({jobs:[job],received:1})};
  const result=await ingest({provider,store,budget:{daily:2,monthly:2},now});
  assert.equal(result.requests,2);
  assert.equal(result.quota_exhausted,true);
  assert.equal(store.records.size,1);
  assert.equal(store.finished.status,"completed");
});
test("provider rate-limit stops requests and records a failed run", async () => {
  const store=memoryStore(10);
  const provider={name:"mock",queries:[["a","SDE"],["b","SDE"]],fetchPage:async()=>{throw {response:{status:429}};}};
  const result=await ingest({provider,store,budget:{daily:10,monthly:10},now});
  assert.equal(result.requests,1);
  assert.equal(result.failures,1);
  assert.equal(result.status,"failed");
});
test("transient errors get at most one retry, both requests consume quota", async () => {
  const store=memoryStore(10);
  const provider={name:"mock",queries:[["a","SDE"]],fetchPage:async()=>{throw {response:{status:503}};}};
  const result=await ingest({provider,store,budget:{daily:10,monthly:10},now,wait:async()=>{}});
  assert.equal(result.requests,2);
  assert.equal(result.status,"failed");
});
