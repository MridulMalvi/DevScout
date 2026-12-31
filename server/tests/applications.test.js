const test=require("node:test");const assert=require("node:assert/strict");
const {summarize}=require("../dist/applications/analytics");
const {input,stage,csvCell,optionalDate}=require("../services/applications");
test("validates tracker inputs and dates",()=>{
  assert.equal(input({title:" Engineer ",company:"Company"}).stage,"saved");
  assert.throws(()=>stage("not-a-stage"),{status:400});
  assert.throws(()=>optionalDate("2026-02-30"),{status:400});
  assert.throws(()=>input({title:"Test",company:{}}),{status:400});
});
test("analytics keep pending and rejected separate and use observed milestones",()=>{
  const event=to=>({to,at:new Date()});
  const result=summarize([{stage:"rejected",events:[event("applied"),event("interview"),event("rejected")]},{stage:"applied",events:[event("applied")]},{stage:"saved",events:[event("saved")]}]);
  assert.equal(result.pending,1);assert.equal(result.byStage.rejected,1);assert.equal(result.applicationToInterview.percent,50);assert.equal(result.interviewToOffer.percent,0);
  assert.equal(summarize([]).applicationToInterview.percent,null);
});
test("CSV quotes content and neutralizes spreadsheet formulas",()=>{assert.equal(csvCell('a"b'),'"a""b"');assert.equal(csvCell("=1+1"),'"\'=1+1"');});
test("stage update scopes owner and writes change with a version guard",async()=>{
  const jwt=require("jsonwebtoken");
  const Application=require("../models/Application");const {createApp}=require("../app");
  process.env.JWT_SECRET="test-secret-not-for-production";
  const owner="aaaaaaaaaaaaaaaaaaaaaaaa", id="bbbbbbbbbbbbbbbbbbbbbbbb",calls=[];
  const get=Application.findOne,change=Application.findOneAndUpdate;
  Application.findOne=filter=>{calls.push(filter);return {lean:async()=>({stage:"saved",events:[{to:"saved"}],__v:4})};};
  Application.findOneAndUpdate=async(filter,update)=>{calls.push({filter,update});return {stage:update.$set.stage,events:[update.$push.events]};};
  const server=createApp({connect:async()=>{},env:{CLIENT_URL:"https://client.example"},logger:{info(){},error(){}}}).listen(0,"127.0.0.1");
  await new Promise(resolve=>server.once("listening",resolve));
  try{
    const token=jwt.sign({userId:owner},process.env.JWT_SECRET);
    const response=await fetch("http://127.0.0.1:"+server.address().port+"/api/v1/applications/"+id,{method:"PATCH",headers:{"content-type":"application/json",origin:"https://client.example",cookie:"token="+token},body:JSON.stringify({stage:"applied"})});
    assert.equal(response.status,200);
    assert.deepEqual(calls[0],{_id:id,user_id:owner});
    assert.deepEqual(calls[1].filter,{_id:id,user_id:owner,__v:4});
    assert.equal(calls[1].update.$push.events.from,"saved");assert.equal(calls[1].update.$push.events.to,"applied");
    assert.equal(calls[1].update.$inc.__v,1);
  }finally{Application.findOne=get;Application.findOneAndUpdate=change;await new Promise(resolve=>server.close(resolve));}
});
