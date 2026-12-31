const express=require("express");
const auth=require("../middleware/auth");
const Application=require("../models/Application");
const Job=require("../models/Job");
const {InputError}=require("../services/http-policy");
const {stage,input,optionalDate,text,csvCell}=require("../services/applications");
const {summarize}=require("../dist/applications/analytics");
const router=express.Router();
router.use(auth);
const isId=value=>typeof value==="string"&&/^[a-f0-9]{24}$/i.test(value);
function filter(req){if(!isId(req.params.id))throw new InputError("Invalid application ID");return {_id:req.params.id,user_id:req.userId};}
router.get("/",async(req,res,next)=>{
  try {
    const applications=await Application.find({user_id:req.userId}).sort({updatedAt:-1}).limit(200).lean();
    res.json({applications,limit:200});
  }catch(e){next(e);}
});
router.get("/analytics",async(req,res,next)=>{
  try {
    const applications=await Application.find({user_id:req.userId}).select("stage applied_at events").lean();
    res.json({analytics:summarize(applications)});
  }catch(e){next(e);}
});
router.get("/export",async(req,res,next)=>{
  try{
    const rows=await Application.find({user_id:req.userId}).sort({createdAt:-1}).limit(2000).lean();
    const data=[["Title","Company","Stage","Applied date","Interview date","Follow-up date","Notes"],...rows.map(r=>[r.title,r.company,r.stage,r.applied_at?.toISOString().slice(0,10),r.interview_at?.toISOString().slice(0,10),r.follow_up_at?.toISOString().slice(0,10),r.notes])].map(row=>row.map(csvCell).join(",")).join("\r\n");
    res.set("Content-Type","text/csv; charset=utf-8").set("Content-Disposition",'attachment; filename="devscout-applications.csv"').send(data);
  }catch(e){next(e);}
});
router.post("/",async(req,res,next)=>{
  try{
    let values=req.body||{},jobId;
    if(values.jobId!==undefined){
      if(!isId(values.jobId))throw new InputError("Invalid job ID");
      const job=await Job.findOne({_id:values.jobId,job_id:{$not:/^seed-/},expired:{$ne:true},is_demo:{$ne:true}}).lean();
      if(!job)return res.status(404).json({message:"Job not found"});
      jobId=job._id;values={...values,title:job.job_title,company:job.employer_name};
    }
    const data=input(values);
    const now=new Date();
    if(data.stage==="applied"&&!data.applied_at)data.applied_at=now;
    await Application.init();
    const application=await Application.create({...data,user_id:req.userId,...(jobId?{job_id:jobId}:{}),events:[{to:data.stage,at:now}]});
    res.status(201).json({application});
  }catch(e){if(e.code===11000)return res.status(409).json({message:"This job is already tracked"});next(e);}
});
router.patch("/:id",async(req,res,next)=>{
  try{
    const owned=filter(req);
    const existing=await Application.findOne(owned).lean();
    if(!existing)return res.status(404).json({message:"Application not found"});
    const body=req.body||{},set={};const update={$set:set,$inc:{__v:1}};
    if(body.notes!==undefined)set.notes=text(body.notes,"notes",5000,true);
    for(const key of ["applied_at","interview_at","follow_up_at"])if(body[key]!==undefined)set[key]=optionalDate(body[key]);
    if(body.stage!==undefined){
      const target=stage(body.stage);
      if(target!==existing.stage){
        if(existing.events.length>=500)throw new InputError("Stage history limit reached");
        set.stage=target;const now=new Date();
        if(target==="applied"&&!existing.applied_at&&!set.applied_at)set.applied_at=now;
        update.$push={events:{from:existing.stage,to:target,at:now}};
      }
    }
    if(!Object.keys(set).length)return res.json({application:existing});
    // Match the snapshot to prevent conflicting simultaneous stage changes.
    const application=await Application.findOneAndUpdate({...owned,__v:existing.__v},update,{new:true,runValidators:true});
    if(!application)return res.status(409).json({message:"Application changed; refresh and retry"});
    res.json({application});
  }catch(e){next(e);}
});
router.delete("/:id",async(req,res,next)=>{
  try{const result=await Application.deleteOne(filter(req));if(!result.deletedCount)return res.status(404).json({message:"Application not found"});res.status(204).end();}catch(e){next(e);}
});
module.exports=router;
