import {Router} from "express";
import mongoose from "mongoose";
import {z} from "zod";
import {asyncHandler} from "../middleware/asyncHandler.js";
import {AppError} from "../middleware/errors.js";
import {requireAuth} from "../middleware/auth.js";
import {requireOrganizationPermission} from "../middleware/organizationAccess.js";
import {LearningCohort,CohortEnrollment} from "../models/LearningCohorts.js";
import {CohortAttendance,CohortAttendanceEvent} from "../models/LearningAttendance.js";
import {summarizeCohortAttendance} from "../cohort-attendance-oversight.js";

const router=Router({mergeParams:true});
const validId=(value:string)=>mongoose.isValidObjectId(value);
const tenant=(req:any)=>{if(!validId(String(req.params.organizationId)))throw new AppError(404,"Organization not found");return new mongoose.Types.ObjectId(req.params.organizationId);};
router.use(requireAuth,requireOrganizationPermission("workforce:read"));


router.get("/learning-cohorts/:cohortId/attendance/oversight",asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.cohortId)))throw new AppError(404,"Cohort not found");
 const organizationId=tenant(req),cohort=await LearningCohort.findOne({_id:req.params.cohortId,organizationId}).select("_id code title startsAt endsAt status");
 if(!cohort)throw new AppError(404,"Cohort not found");
 const [enrolled,groups]=await Promise.all([
  CohortEnrollment.countDocuments({organizationId,cohortId:cohort._id,status:"enrolled"}),
  CohortAttendance.aggregate([{$match:{organizationId,cohortId:cohort._id}},{$group:{_id:"$status",count:{$sum:1}}}])
 ]);
 const counts=Object.fromEntries(groups.map((group:any)=>[group._id,group.count]));
 res.json({oversight:{asOf:new Date().toISOString(),cohort,metrics:summarizeCohortAttendance({enrolled,counts})}});
}));

router.get("/learning-cohorts/:cohortId/attendance",asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.cohortId)))throw new AppError(404,"Cohort not found");
 const organizationId=tenant(req),cohort=await LearningCohort.findOne({_id:req.params.cohortId,organizationId}).select("_id");
 if(!cohort)throw new AppError(404,"Cohort not found");
 const page=Math.max(1,Number(req.query.page)||1),limit=Math.min(100,Math.max(1,Number(req.query.limit)||25));
 const filter:any={organizationId,cohortId:cohort._id};
 if(req.query.status){if(!["attended","partial","absent","excused"].includes(String(req.query.status)))throw new AppError(400,"Invalid attendance status");filter.status=req.query.status;}
 const [items,total]=await Promise.all([
  CohortAttendance.find(filter).sort({recordedAt:-1,_id:1}).skip((page-1)*limit).limit(limit).populate("employeeId","employeeCode displayName teamId jobRoleId").populate("recordedBy","displayName email").lean(),
  CohortAttendance.countDocuments(filter)
 ]);
 res.json({items,pagination:{page,limit,total,pages:Math.ceil(total/limit)}});
}));

router.post("/learning-cohorts/:cohortId/attendance",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.cohortId)))throw new AppError(404,"Cohort not found");
 const parsed=z.object({enrollmentId:z.string(),status:z.enum(["attended","partial","absent","excused"]),minutesAttended:z.number().int().min(0).max(100000),note:z.string().trim().max(1000).optional()}).safeParse(req.body);
 if(!parsed.success||!validId(parsed.data.enrollmentId))throw new AppError(400,"Provide a valid enrollment, attendance status and minutes attended");
 const organizationId=tenant(req),cohort=await LearningCohort.findOne({_id:req.params.cohortId,organizationId}).select("_id startsAt endsAt");
 if(!cohort)throw new AppError(404,"Cohort not found");
 const now=new Date();
 if(cohort.startsAt>now)throw new AppError(409,"Attendance cannot be recorded before the cohort starts");
 const duration=Math.ceil((cohort.endsAt.getTime()-cohort.startsAt.getTime())/60000);
 if(parsed.data.minutesAttended>duration)throw new AppError(400,"Minutes attended cannot exceed the scheduled cohort duration");
 if(parsed.data.status==="absent"&&parsed.data.minutesAttended!==0)throw new AppError(400,"Absent attendance must have zero minutes");
 if(parsed.data.status==="attended"&&parsed.data.minutesAttended===0)throw new AppError(400,"Attended status requires positive minutes");
 const enrollment=await CohortEnrollment.findOne({_id:parsed.data.enrollmentId,cohortId:cohort._id,organizationId,status:"enrolled"}).select("_id employeeId");
 if(!enrollment)throw new AppError(404,"Active enrollment not found in this organization and cohort");
 let attendance:any;
 try{
  attendance=await CohortAttendance.create({organizationId,cohortId:cohort._id,enrollmentId:enrollment._id,employeeId:enrollment.employeeId,status:parsed.data.status,minutesAttended:parsed.data.minutesAttended,note:parsed.data.note,recordedBy:req.actor!.id,recordedAt:now});
 }catch(error){if((error as {code?:number})?.code===11000)throw new AppError(409,"Attendance has already been recorded for this enrollment");throw error;}
 await CohortAttendanceEvent.create({organizationId,cohortId:cohort._id,attendanceId:attendance._id,enrollmentId:enrollment._id,eventType:"attendance_recorded",actorId:req.actor!.id,occurredAt:now,note:parsed.data.note});
 res.status(201).json({attendance});
}));
export default router;
