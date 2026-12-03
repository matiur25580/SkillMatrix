import mongoose,{type Model} from "mongoose";
const {Schema}=mongoose;

const cohortSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true},
 programId:{type:Schema.Types.ObjectId,ref:"LearningProgram",required:true},
 code:{type:String,trim:true,uppercase:true,match:/^[A-Z0-9_-]{2,24}$/,required:true},
 title:{type:String,trim:true,minlength:3,maxlength:140,required:true},
 startsAt:{type:Date,required:true},endsAt:{type:Date,required:true},
 capacity:{type:Number,min:1,max:500,required:true},
 enrolledCount:{type:Number,min:0,default:0,required:true},
 waitlistSequence:{type:Number,min:0,default:0,required:true},
 status:{type:String,enum:["open","closed","completed","cancelled"],default:"open",required:true},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true,versionKey:false});
cohortSchema.index({organizationId:1,code:1},{unique:true});
cohortSchema.index({organizationId:1,programId:1,status:1,startsAt:1});
cohortSchema.index({organizationId:1,status:1,startsAt:1});

const enrollmentSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true},
 cohortId:{type:Schema.Types.ObjectId,ref:"LearningCohort",required:true},
 employeeId:{type:Schema.Types.ObjectId,ref:"Employee",required:true},
 status:{type:String,enum:["pending","enrolled","waitlisted","cancelled","completed"],default:"pending",required:true},
 queuePosition:{type:Number,min:1},
 enrolledAt:{type:Date},
 cancelledAt:{type:Date},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true,versionKey:false});
enrollmentSchema.index({organizationId:1,cohortId:1,employeeId:1},{unique:true});
enrollmentSchema.index({organizationId:1,cohortId:1,status:1,queuePosition:1});
enrollmentSchema.index({organizationId:1,employeeId:1,status:1});

export const LearningCohort=(mongoose.models.LearningCohort as Model<any>)||mongoose.model("LearningCohort",cohortSchema);
export const CohortEnrollment=(mongoose.models.CohortEnrollment as Model<any>)||mongoose.model("CohortEnrollment",enrollmentSchema);

const enrollmentEventSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true},
 cohortId:{type:Schema.Types.ObjectId,ref:"LearningCohort",required:true},
 enrollmentId:{type:Schema.Types.ObjectId,ref:"CohortEnrollment",required:true},
 eventType:{type:String,enum:["enrolled","waitlisted","promoted","cancelled"],required:true},
 actorId:{type:Schema.Types.ObjectId,ref:"User",required:true},
 occurredAt:{type:Date,required:true},
 note:{type:String,trim:true,maxlength:500}
},{versionKey:false});
enrollmentEventSchema.index({organizationId:1,enrollmentId:1,occurredAt:1});
export const CohortEnrollmentEvent=(mongoose.models.CohortEnrollmentEvent as Model<any>)||mongoose.model("CohortEnrollmentEvent",enrollmentEventSchema);
