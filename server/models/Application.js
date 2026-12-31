const mongoose=require("mongoose");
const {stages}=require("../dist/applications/analytics");
const event=new mongoose.Schema({from:{type:String,enum:stages},to:{type:String,enum:stages,required:true},at:{type:Date,required:true}},{_id:false});
const schema=new mongoose.Schema({
  user_id:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
  job_id:{type:mongoose.Schema.Types.ObjectId,ref:"Job"},
  title:{type:String,required:true,maxlength:300},
  company:{type:String,required:true,maxlength:300},
  stage:{type:String,enum:stages,required:true},
  notes:{type:String,maxlength:5000,default:""},
  applied_at:Date, interview_at:Date, follow_up_at:Date,
  events:{type:[event],required:true}
},{timestamps:true});
schema.index({user_id:1,updatedAt:-1});
schema.index({user_id:1,job_id:1},{unique:true,partialFilterExpression:{job_id:{$type:"objectId"}}});
module.exports=mongoose.model("Application",schema);
