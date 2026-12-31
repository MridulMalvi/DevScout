const test=require("node:test");
const assert=require("node:assert/strict");
const {analyzeCompatibility}=require("../dist/recommendation/compatibility");
const profile={verified_skills:["Python","React"],projects:["Built a Python dashboard"],graduation_year:2026,experience_months:6};
test("separates required/preferred gaps and does not equate a mention to a verified skill",()=>{
  const result=analyzeCompatibility(profile,"Required skills: Python, SQL\nPreferred qualifications: React, Docker");
  assert.deepEqual(result.matchedRequired,["Python"]);
  assert.deepEqual(result.missingRequired,["SQL"]);
  assert.deepEqual(result.missingPreferred,["Docker"]);
  assert.equal(result.score,42);
});
test("eligibility mismatch is visible separately from compatibility",()=>{
  const result=analyzeCompatibility(profile,"Required skills: Python\nGraduation year: 2027\nMinimum 2 years of experience");
  assert.ok(result.eligibility.some(e=>e.requirement==="Graduation year: 2027"&&e.status==="does not meet requirements"));
  assert.ok(result.eligibility.some(e=>e.requirement==="Minimum experience: 24 months"&&e.status==="does not meet requirements"));
});
test("unknown/alternative requirements are not fabricated as mandatory",()=>{
  const result=analyzeCompatibility({...profile,graduation_year:null},"Responsibilities: work with SQL and Python\nRequired skills: Java or Python\nGraduation year: 2027");
  assert.equal(result.score,null);
  assert.deepEqual(result.missingRequired,[]);
  assert.ok(result.unclassifiedSkills.includes("Java"));
  assert.ok(result.eligibility.some(e=>e.status==="insufficient information"));
});
test("score is deterministic and normalized",()=>{
  const text="Required skills: Python and SQL\nPreferred skills: React";
  assert.deepEqual(analyzeCompatibility(profile,text),analyzeCompatibility(profile,text));
  const result=analyzeCompatibility(profile,text);
  assert.ok(result.score>=0&&result.score<=100);
});
test("alternative graduation years and preferred experience are not treated as hard constraints",()=>{
  const result=analyzeCompatibility(profile,"Graduation year: 2027 or 2028\nPreferred: minimum 2 years of experience");
  assert.ok(result.eligibility.every(e=>e.status!=="does not meet requirements"));
});
