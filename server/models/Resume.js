const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  user_id:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
  content_hash:{type:String,required:true},
  filename:{type:String,required:true},
  suggested_skills:{type:[String],default:[]},
  suggested_graduation_year:{type:Number,default:null},
  verified_skills:{type:[String],default:[]},
  graduation_year:{type:Number,default:null},
  experience_months:{type:Number,default:null},
  projects:{type:[String],default:[]},
  confirmed:{type:Boolean,default:false}
},{timestamps:true});
schema.index({user_id:1,content_hash:1},{unique:true});
module.exports=mongoose.model("Resume",schema);
