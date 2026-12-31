const test = require("node:test");
const assert = require("node:assert/strict");
const { parseJobQuery, parseCredentials, allowedOrigins } = require("../services/http-policy");

test("default job query excludes legacy illustrative seed listings", () => {
  const result = parseJobQuery({});
  assert.equal(result.limit, 20);
  assert.equal(result.page, 1);
  assert.ok(result.filter.job_id.$not.test("seed-abc"));
});
test("valid filters keep legacy employment mappings", () => {
  const result = parseJobQuery({domain:"AI", type:"internship", remote:"true", page:"2",limit:"10"});
  assert.equal(result.filter.job_employment_type,"INTERN");
  assert.equal(result.filter.job_is_remote,true);
  assert.equal(result.page,2);
});
test("invalid queries are not passed to MongoDB", () => {
  for (const query of [{limit:"0"},{limit:"1000"},{page:"-1"},{page:"1.5"},{domain:{$ne:"AI"}},{type:["all"]},{remote:"yes"},{page:"Infinity"}]) assert.throws(() => parseJobQuery(query), {status:400});
});
test("credential validation rejects objects, malformed emails and bcrypt truncation", () => {
  for (const body of [{email:{},password:"password"},{email:"invalid",password:"password"},{email:"a@b.com",password:"a".repeat(73)},{email:"a@b.com",password:"short"}]) assert.throws(() => parseCredentials(body,true),{status:400});
  assert.deepEqual(parseCredentials({email:" A@B.COM ",password:"password"},true),{email:"a@b.com",password:"password"});
  assert.doesNotThrow(() => parseCredentials({email:"a@b.com",password:"legacy"}));
});
test("exact origin allowlist rejects unrelated Vercel sites", () => {
  const origins = allowedOrigins({CLIENT_URL:"https://example.com, http://localhost:5173",VERCEL_URL:"devscout.vercel.app"});
  assert.ok(origins.has("https://devscout.vercel.app"));
  assert.ok(!origins.has("https://attacker.vercel.app"));
  assert.throws(() => allowedOrigins({CLIENT_URL:"https://example.com/path"}));
});
