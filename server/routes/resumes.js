const express=require("express");
const auth=require("../middleware/auth");
const Resume=require("../models/Resume");
const {parseResumeInput,parseConfirmation}=require("../services/resumes");
const {InputError}=require("../services/http-policy");
const router=express.Router();
router.use(auth);
const id = req => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id || "")) throw new InputError("Invalid resume ID");
  return {_id:req.params.id,user_id:req.userId};
};
router.get("/",async(req,res,next)=>{
  try {
    const resumes=await Resume.find({user_id:req.userId}).sort({createdAt:-1}).limit(50).select("-content_hash").lean();
    res.json({resumes});
  } catch(error){next(error);}
});
router.post("/",async(req,res,next)=>{
  try {
    const data=parseResumeInput(req.body);
    await Resume.init();
    const filter={user_id:req.userId,content_hash:data.content_hash};
    let result;
    try { result=await Resume.findOneAndUpdate(filter,{$setOnInsert:{...data,user_id:req.userId}},{upsert:true,new:true,includeResultMetadata:true,runValidators:true}); }
    catch(error){ if(error.code!==11000) throw error; result={value:await Resume.findOne(filter),lastErrorObject:{updatedExisting:true}}; }
    const resume=result.value.toObject(); delete resume.content_hash;
    res.status(result.lastErrorObject.updatedExisting?200:201).json({resume,duplicate:!!result.lastErrorObject.updatedExisting});
  }catch(error){next(error);}
});
router.patch("/:id",async(req,res,next)=>{
  try{
    const resume=await Resume.findOneAndUpdate(id(req),{$set:parseConfirmation(req.body)},{new:true,runValidators:true}).select("-content_hash");
    if(!resume)return res.status(404).json({message:"Resume not found"});
    res.json({resume});
  }catch(error){next(error);}
});
router.delete("/:id",async(req,res,next)=>{
  try{
    const result=await Resume.deleteOne(id(req));
    if(!result.deletedCount)return res.status(404).json({message:"Resume not found"});
    res.status(204).end();
  }catch(error){next(error);}
});
module.exports=router;
