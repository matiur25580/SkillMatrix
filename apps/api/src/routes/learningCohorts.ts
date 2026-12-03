import {Router} from "express";
import mongoose from "mongoose";
import {z} from "zod";
import {asyncHandler} from "../middleware/asyncHandler.js";
import {AppError} from "../middleware/errors.js";
import {requireAuth} from "../middleware/auth.js";
import {requireOrganizationPermission} from "../middleware/organizationAccess.js";
import {Employee} from "../models/Workforce.js";
import {LearningProgram} from "../models/LearningDevelopment.js";
import {LearningCohort,CohortEnrollment,CohortEnrollmentEvent} from "../models/LearningCohorts.js";

const router=Router({mergeParams:true});
const validId=(value:string)=>mongoose.isValidObjectId(value);
const tenant=(req:any)=>{if(!validId(String(req.params.organizationId)))throw new AppError(404,"Organization not found");return new mongoose.Types.ObjectId(req.params.organizationId);};
router.use(requireAuth,requireOrganizationPermission("workforce:read"));

router.get("/learning-cohorts",asyncHandler(async(req,res)=>{
 const organizationId=tenant(req),page=Math.max(1,Number(req.query.page)||1),limit=Math.min(100,Math.max(1,Number(req.query.limit)||25));
 const filter:any={organizationId};if(req.query.status){if(!["open","closed","completed","cancelled"].includes(String(req.query.status)))throw new AppError(400,"Invalid cohort status");filter.status=req.query.status;}
 if(req.query.programId){if(!validId(String(req.query.programId)))throw new AppError(400,"Invalid programId");filter.programId=req.query.programId;}
 const [items,total]=await Promise.all([LearningCohort.find(filter).sort({startsAt:1,_id:1}).skip((page-1)*limit).limit(limit).populate("programId","code title provider").lean(),LearningCohort.countDocuments(filter)]);
 res.json({items,pagination:{page,limit,total,pages:Math.ceil(total/limit)}});
}));

router.post("/learning-cohorts",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 const parsed=z.object({programId:z.string(),code:z.string().trim().toUpperCase().min(2).max(24).regex(/^[A-Z0-9_-]+$/),title:z.string().trim().min(3).max(140),startsAt:z.coerce.date(),endsAt:z.coerce.date(),capacity:z.number().int().min(1).max(500)}).safeParse(req.body);
 if(!parsed.success||!validId(parsed.data.programId))throw new AppError(400,"Provide a valid published program, cohort code, date range and capacity");
 if(parsed.data.startsAt<=new Date()||parsed.data.endsAt<=parsed.data.startsAt)throw new AppError(400,"Cohort start must be in the future and end must be after start");
 const organizationId=tenant(req),program=await LearningProgram.findOne({_id:parsed.data.programId,organizationId,status:"published"}).select("_id");
 if(!program)throw new AppError(404,"Published learning program not found in this organization");
 try{const cohort=await LearningCohort.create({...parsed.data,organizationId,createdBy:req.actor!.id});res.status(201).json({cohort});}
 catch(error){if((error as {code?:number})?.code===11000)throw new AppError(409,"Cohort code already exists in this organization");throw error;}
}));

router.get("/learning-cohorts/:cohortId/enrollments",asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.cohortId)))throw new AppError(404,"Cohort not found");
 const organizationId=tenant(req),cohort=await LearningCohort.findOne({_id:req.params.cohortId,organizationId}).select("_id");
 if(!cohort)throw new AppError(404,"Cohort not found");
 const items=await CohortEnrollment.find({organizationId,cohortId:cohort._id,status:{$ne:"pending"}}).sort({status:1,queuePosition:1,createdAt:1}).populate("employeeId","employeeCode displayName teamId jobRoleId").lean();
 res.json({items});
}));

router.post("/learning-cohorts/:cohortId/enrollments",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.cohortId)))throw new AppError(404,"Cohort not found");
 const parsed=z.object({employeeId:z.string()}).safeParse(req.body);
 if(!parsed.success||!validId(parsed.data.employeeId))throw new AppError(400,"A valid employeeId is required");
 const organizationId=tenant(req),cohort=await LearningCohort.findOne({_id:req.params.cohortId,organizationId,status:"open"});
 if(!cohort)throw new AppError(404,"Open cohort not found");
 const employee=await Employee.findOne({_id:parsed.data.employeeId,organizationId,status:"active"}).select("_id");
 if(!employee)throw new AppError(404,"Active employee not found in this organization");
 let enrollment:any;
 try{enrollment=await CohortEnrollment.create({organizationId,cohortId:cohort._id,employeeId:employee._id,createdBy:req.actor!.id,status:"pending"});}
 catch(error){if((error as {code?:number})?.code===11000)throw new AppError(409,"Employee already has an enrollment record for this cohort");throw error;}
 const now=new Date();
 const seat=await LearningCohort.findOneAndUpdate({_id:cohort._id,organizationId,status:"open",$expr:{$lt:["$enrolledCount","$capacity"]}},{$inc:{enrolledCount:1}},{new:true});
 if(seat){
  enrollment=await CohortEnrollment.findOneAndUpdate({_id:enrollment._id,organizationId,status:"pending"},{$set:{status:"enrolled",enrolledAt:now}},{new:true});
  if(!enrollment){await LearningCohort.updateOne({_id:cohort._id,organizationId,enrolledCount:{$gt:0}},{$inc:{enrolledCount:-1}});throw new AppError(409,"Enrollment changed concurrently; retry the request");}
  await CohortEnrollmentEvent.create({organizationId,cohortId:cohort._id,enrollmentId:enrollment._id,eventType:"enrolled",actorId:req.actor!.id,occurredAt:now});
 }else{
  const queued=await LearningCohort.findOneAndUpdate({_id:cohort._id,organizationId,status:"open"},{$inc:{waitlistSequence:1}},{new:true});
  if(!queued){await CohortEnrollment.deleteOne({_id:enrollment._id});throw new AppError(409,"Cohort is no longer open");}
  enrollment=await CohortEnrollment.findOneAndUpdate({_id:enrollment._id,organizationId,status:"pending"},{$set:{status:"waitlisted",queuePosition:queued.waitlistSequence}},{new:true});
  if(!enrollment)throw new AppError(409,"Enrollment changed concurrently; retry the request");
  await CohortEnrollmentEvent.create({organizationId,cohortId:cohort._id,enrollmentId:enrollment._id,eventType:"waitlisted",actorId:req.actor!.id,occurredAt:now,note:"Cohort capacity reached"});
 }
 res.status(201).json({enrollment});
}));

router.post("/learning-cohorts/:cohortId/promote-next",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.cohortId)))throw new AppError(404,"Cohort not found");
 const organizationId=tenant(req),cohort=await LearningCohort.findOne({_id:req.params.cohortId,organizationId,status:"open"});
 if(!cohort)throw new AppError(404,"Open cohort not found");
 const next=await CohortEnrollment.findOne({organizationId,cohortId:cohort._id,status:"waitlisted"}).sort({queuePosition:1,createdAt:1});
 if(!next)throw new AppError(404,"No employees are waiting for this cohort");
 const seat=await LearningCohort.findOneAndUpdate({_id:cohort._id,organizationId,status:"open",$expr:{$lt:["$enrolledCount","$capacity"]}},{$inc:{enrolledCount:1}},{new:true});
 if(!seat)throw new AppError(409,"Cohort is at capacity; a seat must be available before promotion");
 const now=new Date();
 const promoted=await CohortEnrollment.findOneAndUpdate({_id:next._id,organizationId,status:"waitlisted"},{$set:{status:"enrolled",enrolledAt:now},$unset:{queuePosition:1}},{new:true});
 if(!promoted){await LearningCohort.updateOne({_id:cohort._id,organizationId,enrolledCount:{$gt:0}},{$inc:{enrolledCount:-1}});throw new AppError(409,"Waitlist changed concurrently; retry promotion");}
 await CohortEnrollmentEvent.create({organizationId,cohortId:cohort._id,enrollmentId:promoted._id,eventType:"promoted",actorId:req.actor!.id,occurredAt:now});
 res.json({enrollment:promoted});
}));

router.patch("/learning-cohorts/:cohortId/enrollments/:enrollmentId/cancel",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.cohortId))||!validId(String(req.params.enrollmentId)))throw new AppError(404,"Enrollment not found");
 const organizationId=tenant(req),enrollment=await CohortEnrollment.findOneAndUpdate({_id:req.params.enrollmentId,cohortId:req.params.cohortId,organizationId,status:{$in:["enrolled","waitlisted"]}},{$set:{status:"cancelled",cancelledAt:new Date()}},{new:false});
 if(!enrollment)throw new AppError(404,"Active enrollment not found");
 if(enrollment.status==="enrolled"){
  const changed=await LearningCohort.updateOne({_id:req.params.cohortId,organizationId,enrolledCount:{$gt:0}},{$inc:{enrolledCount:-1}});
  if(changed.modifiedCount!==1)throw new AppError(409,"Cohort seat counter needs reconciliation");
 }
 const updated=await CohortEnrollment.findById(req.params.enrollmentId).lean();
 await CohortEnrollmentEvent.create({organizationId,cohortId:enrollment.cohortId,enrollmentId:enrollment._id,eventType:"cancelled",actorId:req.actor!.id,occurredAt:new Date()});
 res.json({enrollment:updated});
}));

router.patch("/learning-cohorts/:cohortId/status",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.cohortId)))throw new AppError(404,"Cohort not found");
 const parsed=z.object({status:z.enum(["closed","completed","cancelled"])}).safeParse(req.body);
 if(!parsed.success)throw new AppError(400,"Invalid cohort status");
 const organizationId=tenant(req),cohort=await LearningCohort.findOneAndUpdate({_id:req.params.cohortId,organizationId,status:"open"},{$set:{status:parsed.data.status}},{new:true});
 if(!cohort)throw new AppError(409,"Only an open cohort can be closed, completed or cancelled");
 res.json({cohort});
}));
export default router;
