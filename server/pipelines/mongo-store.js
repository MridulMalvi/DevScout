const Job = require("../models/Job");
const PipelineRun = require("../models/PipelineRun");
const ProviderQuota = require("../models/ProviderQuota");

function quotaPeriods(provider, now) {
  const d = now.toISOString().slice(0,10), m = d.slice(0,7);
  return [
    {id:provider+":month:"+m,expiresAt:new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+1,2))},
    {id:provider+":day:"+d,expiresAt:new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+2))}
  ];
}
async function consume(period, limit) {
  try {
    const record = await ProviderQuota.findOneAndUpdate({_id:period.id,count:{$lt:limit}},{$inc:{count:1},$setOnInsert:{expiresAt:period.expiresAt}},{upsert:true,new:true,setDefaultsOnInsert:false});
    return !!record;
  } catch (error) {
    if (error.code === 11000) return false;
    throw error;
  }
}
async function reserve(provider, now, budget) {
  const [month,day] = quotaPeriods(provider,now);
  // Reserve daily first so a daily-limit stop does not consume monthly quota.
  // If monthly is exhausted, the daily reservation is conservatively retained.
  return await consume(day,budget.daily) && await consume(month,budget.monthly);
}
async function upsert(job) {
  const { job_id, provider_job_id, source_provider, ...fields } = job;
  const filter = {$or:[{job_id},{fingerprint:job.fingerprint}]};
  // Keep the first canonical source identifier when alternate source data matches.
  const update = {$set:fields,$setOnInsert:{job_id,provider_job_id,source_provider}};
  try {
    await Job.updateOne(filter,update,{upsert:true,runValidators:true});
  } catch(error) {
    if (error.code !== 11000) throw error;
    const retry = await Job.updateOne(filter,update,{runValidators:true});
    if (!retry.matchedCount) throw error;
  }
}
module.exports = {
  reserve, upsert,
  prepare: async () => { await Promise.all([Job.init(), ProviderQuota.init()]); },
  start: data => PipelineRun.create(data),
  finish: (run, result) => PipelineRun.updateOne({_id:run._id},{$set:result}),
  expire: now => Job.updateMany({application_deadline:{$ne:null,$lte:now},expired:{$ne:true}},{$set:{expired:true}})
};
