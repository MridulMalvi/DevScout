const mongoose = require("mongoose");
module.exports = mongoose.model("PipelineRun", new mongoose.Schema({
  provider:{type:String,required:true},
  started_at:{type:Date,required:true},
  finished_at:Date,
  status:{type:String,enum:["running","completed","partial","failed"],required:true},
  requests:{type:Number,default:0},
  accepted:{type:Number,default:0},
  rejected:{type:Number,default:0},
  failures:{type:Number,default:0},
  quota_exhausted:{type:Boolean,default:false}
}));
