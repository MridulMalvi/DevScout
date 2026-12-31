const test=require("node:test");
const assert=require("node:assert/strict");
const {detectSkills}=require("../dist/resume/skills");
const {parseResumeInput,parseConfirmation}=require("../services/resumes");
test("skill mentions use token boundaries and are not verified facts",()=>{
  assert.deepEqual(detectSkills("Python JavaScript C++ and React"),["C++","JavaScript","Python","React"]);
  const data=parseResumeInput({filename:"cv.txt",text:"Learning Python; no experience in SQL. Expected graduation: 2027."});
  assert.deepEqual(data.suggested_skills,["Python","SQL"]);
  assert.equal(data.verified_skills,undefined);
  assert.equal(data.suggested_graduation_year,2027);
  assert.equal(data.content_hash.length,64);
});
test("duplicate input hashing is deterministic; raw resume text is not retained",()=>{
  const text="A private resume containing Python and a personal phone number 5551234567";
  const a=parseResumeInput({filename:"one.txt",text});
  const b=parseResumeInput({filename:"two.txt",text});
  assert.equal(a.content_hash,b.content_hash);
  assert.ok(!JSON.stringify(a).includes("5551234567"));
});
test("invalid files, binary data and oversized text are refused",()=>{
  for(const input of [{filename:"cv.pdf",text:"a".repeat(40)},{filename:"cv.txt",text:"a".repeat(20001)},{filename:"cv.txt",text:"a".repeat(40)+"\u0000"}])assert.throws(()=>parseResumeInput(input),{status:400});
});
test("confirmed data cannot include implicit or malformed skills",()=>{
  assert.throws(()=>parseConfirmation({verified_skills:["Python"]}),{status:400});
  assert.throws(()=>parseConfirmation({confirmed:true,verified_skills:[{}]}),{status:400});
  assert.deepEqual(parseConfirmation({confirmed:true,verified_skills:["Python","Python"]}).verified_skills,["Python"]);
});
