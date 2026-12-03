import mongoose,{type Model} from "mongoose";
const {Schema}=mongoose;

const attendanceSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true},
 cohortId:{type:Schema.Types.ObjectId,ref:"LearningCohort",required:true},
 enrollmentId:{type:Schema.Types.ObjectId,ref:"CohortEnrollment",required:true},
 employeeId:{type:Schema.Types.ObjectId,ref:"Employee",required:true},
 status:{type:String,enum:["attended","partial","absent","excused"],required:true},
 minutesAttended:{type:Number,min:0,max:100000,required:true,default:0},
 note:{type:String,trim:true,maxlength:1000},
 recordedBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
 recordedAt:{type:Date,required:true}
},{timestamps:true,versionKey:false});
attendanceSchema.index({organizationId:1,cohortId:1,enrollmentId:1},{unique:true});
attendanceSchema.index({organizationId:1,cohortId:1,status:1,recordedAt:-1});
attendanceSchema.index({organizationId:1,employeeId:1,recordedAt:-1});

const attendanceEventSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true},
 cohortId:{type:Schema.Types.ObjectId,ref:"LearningCohort",required:true},
 attendanceId:{type:Schema.Types.ObjectId,ref:"CohortAttendance",required:true},
 enrollmentId:{type:Schema.Types.ObjectId,ref:"CohortEnrollment",required:true},
 eventType:{type:String,enum:["attendance_recorded"],required:true},
 actorId:{type:Schema.Types.ObjectId,ref:"User",required:true},
 occurredAt:{type:Date,required:true},
 note:{type:String,trim:true,maxlength:1000}
},{versionKey:false});
attendanceEventSchema.index({organizationId:1,cohortId:1,occurredAt:-1});
attendanceEventSchema.index({organizationId:1,attendanceId:1,occurredAt:1});

export const CohortAttendance=(mongoose.models.CohortAttendance as Model<any>)||mongoose.model("CohortAttendance",attendanceSchema);
export const CohortAttendanceEvent=(mongoose.models.CohortAttendanceEvent as Model<any>)||mongoose.model("CohortAttendanceEvent",attendanceEventSchema);
