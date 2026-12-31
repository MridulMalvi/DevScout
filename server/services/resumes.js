const {createHash} = require("node:crypto");
const {InputError} = require("./http-policy");
const {extractSuggestions} = require("../dist/resume/skills");
function parseResumeInput(body) {
  if (!body || typeof body.text !== "string" || typeof body.filename !== "string") throw new InputError("Plain-text resume and filename are required");
  const text = body.text.normalize("NFC").replace(/\r\n/g,"\n").trim();
  if (text.length<30 || Buffer.byteLength(text)>20000 || /[\u0000-\u0008\u000e-\u001f]/.test(text)) throw new InputError("Provide readable plain text of 30 to 20,000 bytes");
  const name=body.filename.replace(/[^a-zA-Z0-9._ -]/g,"_").slice(0,100);
  if (!/\.txt$/i.test(name)) throw new InputError("Only .txt resumes are accepted in this version");
  const suggestions=extractSuggestions(text);
  return {filename:name,content_hash:createHash("sha256").update(text).digest("hex"),suggested_skills:suggestions.suggestedSkills,suggested_graduation_year:suggestions.suggestedGraduationYear};
}
function stringList(input,name,maxCount,maxLength) {
  if (!Array.isArray(input) || input.length>maxCount || input.some(v=>typeof v!=="string"||!v.trim()||v.trim().length>maxLength)) throw new InputError("Invalid "+name);
  return [...new Set(input.map(v=>v.trim()))];
}
function optionalInt(input,name,min,max) {
  if (input===null || input===undefined) return null;
  if (!Number.isInteger(input)||input<min||input>max) throw new InputError("Invalid "+name);
  return input;
}
function parseConfirmation(body) {
  if (!body || body.confirmed!==true) throw new InputError("Explicit confirmation is required");
  return {verified_skills:stringList(body.verified_skills,"skills",100,80),projects:stringList(body.projects || [],"projects",20,1000),graduation_year:optionalInt(body.graduation_year,"graduation year",1900,2200),experience_months:optionalInt(body.experience_months,"experience months",0,600),confirmed:true};
}
module.exports={parseResumeInput,parseConfirmation};
