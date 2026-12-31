import {detectSkills,knownSkills} from "../resume/skills";
export type Candidate = {verified_skills:string[];projects:string[];graduation_year:number|null;experience_months:number|null};
export type Eligibility = {requirement:string;status:"meets requirements"|"does not meet requirements"|"insufficient information";evidence:string};

function explicitSections(description:string) {
  let section:"required"|"preferred"|"unknown"="unknown";
  const required = new Set<string>(), preferred = new Set<string>(), unknown = new Set<string>();
  for(const raw of description.split(/\r?\n/)){
    const line=raw.trim();
    if(!line)continue;
    if(/^(?:required (?:skills|qualifications)|minimum qualifications|must.have(?: skills)?|requirements)\s*[:–-]?/i.test(line))section="required";
    else if(/^(?:preferred (?:skills|qualifications)|nice.to.have(?: skills)?|desirable skills)\s*[:–-]?/i.test(line))section="preferred";
    else if(/^(?:responsibilities|benefits|about (?:us|the role)|job description|what you will do)\s*[:–-]?/i.test(line))section="unknown";
    const target=/\b(?:preferred|nice.to.have|desirable)\b/i.test(line)?preferred:
      /\b(?:required|must have|mandatory)\b/i.test(line)?required:
      section==="required"?required:section==="preferred"?preferred:unknown;
    // Alternative requirements and negative statements cannot safely be treated as mandatory.
    for(const skill of detectSkills(line))(/\b(?:or|not required|no experience)\b/i.test(line)?unknown:target).add(skill);
  }
  for(const skill of required){preferred.delete(skill);unknown.delete(skill);}
  for(const skill of preferred)unknown.delete(skill);
  return {required:[...required].sort(),preferred:[...preferred].sort(),unclassified:[...unknown].sort()};
}
function eligibility(candidate:Candidate, description:string):Eligibility[]{
  const checks:Eligibility[]=[];
  // Only parse conservative explicit forms; ambiguous requirements remain unknown.
  const explicitLines=description.split(/\r?\n/).filter(line=>!(/\b(?:preferred|desirable|optional|or|alternatively|not required)\b/i.test(line))).join("\n");
  const year=explicitLines.match(/(?:graduation year|graduating in)\s*(?:must be|[:=])?\s*(20\d{2})\b(?!\s*[-–/])/i);
  if(year){
    const expected=Number(year[1]),actual=candidate.graduation_year;
    checks.push({requirement:"Graduation year: "+expected,status:actual==null?"insufficient information":actual===expected?"meets requirements":"does not meet requirements",evidence:year[0]});
  }
  const exp=explicitLines.match(/(?:minimum|at least)\s+(\d{1,2})\s*(?:\+\s*)?(years?|months?)\s+(?:of\s+)?(?:professional\s+|work\s+|relevant\s+)?experience/i);
  if(exp){
    const expected=Number(exp[1])*(/^year/i.test(exp[2])?12:1),actual=candidate.experience_months;
    checks.push({requirement:"Minimum experience: "+expected+" months",status:actual==null?"insufficient information":actual>=expected?"meets requirements":"does not meet requirements",evidence:exp[0]});
  }
  if(/\b(?:degree|bachelor|master|phd|b\.tech|bsc)\b/i.test(description))checks.push({requirement:"Education requirement",status:"insufficient information",evidence:"Education is not verified by this version."});
  if(!checks.length)checks.push({requirement:"Mandatory eligibility",status:"insufficient information",evidence:"No supported explicit eligibility rule detected; review the original description."});
  return checks;
}
export function analyzeCompatibility(candidate:Candidate,description:string){
  const sections=explicitSections(description);
  const normalized = new Set(candidate.verified_skills.flatMap(skill=>{
    const canonical = knownSkills.find(name=>name.toLowerCase()===skill.toLowerCase());
    return canonical?[canonical]:detectSkills(skill);
  }));
  const matched=(skills:string[])=>skills.filter(s=>normalized.has(s));
  const missing=(skills:string[])=>skills.filter(s=>!normalized.has(s));
  const evidence=candidate.projects.map(project=>({project,skills:detectSkills(project).filter(s=>sections.required.includes(s)||sections.preferred.includes(s)||sections.unclassified.includes(s))})).filter(p=>p.skills.length);
  const combined=[...sections.required,...sections.preferred];
  const projectMatched=new Set(evidence.flatMap(p=>p.skills.filter(s=>combined.includes(s))));
  const components=[
    {label:"Required skill coverage",weight:40,value:sections.required.length?matched(sections.required).length/sections.required.length:null},
    {label:"Preferred skill coverage",weight:10,value:sections.preferred.length?matched(sections.preferred).length/sections.preferred.length:null},
    {label:"Project evidence coverage",weight:25,value:combined.length?projectMatched.size/combined.length:null}
  ];
  const applicable=components.filter(c=>c.value!==null);
  const weight=applicable.reduce((sum,c)=>sum+c.weight,0);
  const score=weight?Math.round(100*applicable.reduce((sum,c)=>sum+c.weight*(c.value??0),0)/weight):null;
  const checks=eligibility(candidate,description);
  for(const skill of missing(sections.required))checks.push({requirement:"Required skill: "+skill,status:"insufficient information",evidence:"Not listed among confirmed skills; this is a gap, not proof of ineligibility."});
  return {score,components,matchedRequired:matched(sections.required),missingRequired:missing(sections.required),matchedPreferred:matched(sections.preferred),missingPreferred:missing(sections.preferred),unclassifiedSkills:sections.unclassified,projectEvidence:evidence,eligibility:checks,method:"Deterministic vocabulary and explicit requirements; no semantic embeddings or ATS prediction."};
}
