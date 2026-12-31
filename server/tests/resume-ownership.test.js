const test=require("node:test");
const assert=require("node:assert/strict");
const jwt=require("jsonwebtoken");
const Resume=require("../models/Resume");
const {createApp}=require("../app");
test("resume operations are authenticated and scope ID lookups to current owner",async()=>{
  const secret="test-secret-not-a-production-credential";
  process.env.JWT_SECRET=secret;
  const user="aaaaaaaaaaaaaaaaaaaaaaaa", otherResume="bbbbbbbbbbbbbbbbbbbbbbbb";
  const original=Resume.deleteOne;
  const calls=[];
  Resume.deleteOne=async filter=>{calls.push(filter);return {deletedCount:0};};
  const app=createApp({connect:async()=>{},env:{CLIENT_URL:"https://client.example"},logger:{info(){},error(){}}});
  const server=app.listen(0,"127.0.0.1");
  await new Promise(resolve=>server.once("listening",resolve));
  try{
    const url="http://127.0.0.1:"+server.address().port+"/api/v1/resumes/"+otherResume;
    assert.equal((await fetch(url,{method:"DELETE"})).status,401);
    const token=jwt.sign({userId:user},secret,{algorithm:"HS256"});
    assert.equal((await fetch(url,{method:"DELETE",headers:{origin:"https://client.example",cookie:"token="+token}})).status,404);
    assert.deepEqual(calls,[{_id:otherResume,user_id:user}]);
  }finally{
    Resume.deleteOne=original;
    await new Promise(resolve=>server.close(resolve));
  }
});
