const express=require("express");
const Resume=require("../models/Resume");
const Job=require("../models/Job");
const auth=require("../middleware/auth");
const {InputError}=require("../services/http-policy");
const {analyzeCompatibility}=require("../dist/recommendation/compatibility");
const router=express.Router();
const objectId=value=>typeof value==="string"&&/^[a-f0-9]{24}$/i.test(value);
router.post("/",auth,async(req,res,next)=>{
  try{
    const {resumeId,jobId,description}=req.body||{};
    if(!objectId(resumeId))throw new InputError("Select a valid resume");
    if((jobId==null)===(description==null))throw new InputError("Select one job or paste one job description");
    const resume=await Resume.findOne({_id:resumeId,user_id:req.userId,confirmed:true}).lean();
    if(!resume)return res.status(404).json({message:"Confirmed resume not found"});
    let text=description;
    if(jobId!=null){
      if(!objectId(jobId))throw new InputError("Invalid job ID");
      const job=await Job.findOne({_id:jobId,job_id:{$not:/^seed-/},expired:{$ne:true},is_demo:{$ne:true}}).select("job_description").lean();
      if(!job)return res.status(404).json({message:"Job not found"});
      text=job.job_description;
    }
    if(typeof text!=="string"||text.trim().length<30||text.length>30000)throw new InputError("Job description must contain 30–30,000 characters");
    res.json({analysis:analyzeCompatibility(resume,text)});
  }catch(error){next(error);}
});
module.exports=router;
