const {InputError}=require("./http-policy");
const {stages}=require("../dist/applications/analytics");
function stage(value){if(!stages.includes(value))throw new InputError("Invalid stage");return value;}
function text(value,name,max,optional=false){
  if(value===undefined&&optional)return "";
  if(typeof value!=="string"||value.length>max||(!optional&&!value.trim()))throw new InputError("Invalid "+name);
  return value.trim();
}
function optionalDate(value){
  if(value===null||value===undefined||value==="")return null;
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new InputError("Use a date in YYYY-MM-DD format");
  const date=new Date(value+"T00:00:00Z");
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw new InputError("Invalid date");
  return date;
}
function input(body){
  if(!body||typeof body!=="object")throw new InputError("Invalid application");
  return {title:text(body.title,"title",300),company:text(body.company,"company",300),notes:text(body.notes,"notes",5000,true),stage:stage(body.stage||"saved"),interview_at:optionalDate(body.interview_at),follow_up_at:optionalDate(body.follow_up_at),applied_at:optionalDate(body.applied_at)};
}
function csvCell(value){
  let string=String(value??"");
  if(/^[\s]*[=+\-@]/.test(string))string="'"+string;
  return '"'+string.replace(/"/g,'""')+'"';
}
module.exports={stage,input,optionalDate,text,csvCell};
