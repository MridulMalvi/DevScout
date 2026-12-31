const test = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");
const logger = {info(){},error(){}};
async function withApp(connect, callback) {
  const app = createApp({connect, env:{CLIENT_URL:"https://devscout.example"},logger});
  const server = app.listen(0,"127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  try { await callback("http://127.0.0.1:" + server.address().port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}
test("liveness succeeds without DB, readiness and API fail safely", async () => {
  await withApp(async () => { throw Error("secret db url"); }, async base => {
    const health = await fetch(base + "/api/v1/health");
    assert.equal(health.status,200);
    assert.ok(health.headers.get("x-request-id"));
    assert.equal((await fetch(base + "/api/ready")).status,503);
    const response = await fetch(base + "/api/jobs");
    assert.equal(response.status,503);
    assert.ok(!(await response.text()).includes("secret db url"));
  });
});
test("rejects foreign origins, untrusted cookie mutations and malformed JSON", async () => {
  await withApp(async () => {}, async base => {
    assert.equal((await fetch(base + "/api/health",{headers:{origin:"https://attacker.vercel.app"}})).status,403);
    assert.equal((await fetch(base + "/api/auth/logout",{method:"POST",headers:{cookie:"token=x"}})).status,403);
    const result = await fetch(base + "/api/auth/register",{method:"POST",headers:{"content-type":"application/json",origin:"https://devscout.example"},body:"{"});
    assert.equal(result.status,400);
    assert.equal((await result.json()).message,"Invalid JSON");
    assert.equal((await fetch(base + "/api/v1/jobs")).status,401);
    const logout = await fetch(base + "/api/auth/logout",{method:"POST",headers:{origin:"https://devscout.example",cookie:"token=x"}});
    assert.equal(logout.status,200);
  });
});
test("authentication attempts share one budget across legacy and versioned routes", async () => {
  await withApp(async () => {}, async base => {
    for (let i = 0; i < 11; i++) {
      const path = i % 2 ? "/api/auth/login" : "/api/v1/auth/register";
      const result = await fetch(base + path,{method:"POST",headers:{"content-type":"application/json"},body:"{}"});
      assert.equal(result.status,i < 10 ? 400 : 429);
    }
  });
});
