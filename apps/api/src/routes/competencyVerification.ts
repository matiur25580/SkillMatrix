import {Router} from "express";
import mongoose from "mongoose";
import {z} from "zod";
import {asyncHandler} from "../middleware/asyncHandler.js";
import {AppError} from "../middleware/errors.js";
import {requireAuth} from "../middleware/auth.js";
import {requireOrganizationPermission} from "../middleware/organizationAccess.js";
import {Employee,Skill,JobRole} from "../models/Workforce.js";
import {Membership} from "../models/Membership.js";
import {CompetencyAssessmentTemplate,CompetencyAssessmentAttempt,CompetencyAssessmentEvent,CompetencyQualification} from "../models/CompetencyVerification.js";
import {scoreCompetency,validEvidenceReference} from "../competency-verification.js";
const router=Router({mergeParams:true}),validId=(v:string)=>mongoose.isValidObjectId(v);
const org=(req:any)=>{if(!validId(String(req.params.organizationId)))throw new AppError(404,"Organization not found");return new mongoose.Types.ObjectId(req.params.organizationId);};
const recordEvent=(organizationId:any,attemptId:any,type:string,actorId:any,detail:any={})=>CompetencyAssessmentEvent.create({organizationId,attemptId,type,actorId,detail});
const evidence=z.object({kind:z.enum(["observation","work_sample","training_record","other"]),reference:z.string().trim().min(8).max(500),description:z.string().trim().min(3).max(500)});
router.use(requireAuth,requireOrganizationPermission("workforce:assess"));
router.get("/competency-assessment-templates",asyncHandler(async(req,res)=>{const items=await CompetencyAssessmentTemplate.find({organizationId:org(req),status:{$ne:"archived"}}).sort({updatedAt:-1}).limit(100).lean();res.json({items});}));
router.post("/competency-assessment-templates",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 const p=z.object({name:z.string().trim().min(3).max(120),description:z.string().trim().max(1000).optional(),passThreshold:z.number().min(1).max(5),validityDays:z.number().int().min(1).max(3650),criteria:z.array(z.object({key:z.string().regex(/^[a-zA-Z0-9_-]{2,40}$/),label:z.string().trim().min(3).max(240),weight:z.number().min(.1).max(10),required:z.boolean().default(true)})).min(1).max(30)}).safeParse(req.body);
 if(!p.success)throw new AppError(400,"Invalid competency template");if(new Set(p.data.criteria.map(c=>c.key)).size!==p.data.criteria.length)throw new AppError(400,"Criterion keys must be unique");
 const organizationId=org(req),latest=await CompetencyAssessmentTemplate.findOne({organizationId,name:p.data.name}).sort({version:-1}).select("version").lean();
 const template=await CompetencyAssessmentTemplate.create({organizationId,...p.data,version:((latest as any)?.version||0)+1,createdBy:req.actor!.id});
 res.status(201).json({template});
}));
router.post("/competency-assessment-templates/:templateId/publish",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.templateId)))throw new AppError(404,"Template not found");
 const template=await CompetencyAssessmentTemplate.findOneAndUpdate({_id:String(req.params.templateId),organizationId:org(req),status:"draft"},{$set:{status:"published",publishedAt:new Date()}},{new:true,runValidators:true}).lean();
 if(!template)throw new AppError(404,"Draft template not found");res.json({template});
}));
router.get("/competency-assessments",asyncHandler(async(req,res)=>{
 const filter:any={organizationId:org(req)};if(req.query.employeeId){if(!validId(String(req.query.employeeId)))throw new AppError(400,"Invalid employeeId");filter.employeeId=req.query.employeeId;}
 if(req.membership?.role==="assessor")filter.assessorId=req.actor!.id;
 if(req.query.status){if(!["draft","submitted","reviewed"].includes(String(req.query.status)))throw new AppError(400,"Invalid status");filter.status=req.query.status;}
 const page=Math.max(1,Number(req.query.page)||1),limit=Math.min(50,Math.max(1,Number(req.query.limit)||20));
 const [items,total]=await Promise.all([CompetencyAssessmentAttempt.find(filter).sort({createdAt:-1}).skip((page-1)*limit).limit(limit).populate("employeeId","employeeCode displayName").populate("skillId","name code").populate("jobRoleId","name code").lean(),CompetencyAssessmentAttempt.countDocuments(filter)]);
 res.json({items,pagination:{page,limit,total,pages:Math.ceil(total/limit)}});
}));
router.post("/competency-assessments",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 const p=z.object({employeeId:z.string(),skillId:z.string(),jobRoleId:z.string(),templateId:z.string(),assessorId:z.string()}).safeParse(req.body);
 if(!p.success||Object.values(p.data).some(v=>!validId(v)))throw new AppError(400,"Invalid competency assessment assignment");
 const organizationId=org(req);
 const [employee,skill,jobRole,template,assessor]=await Promise.all([
 Employee.findOne({_id:p.data.employeeId,organizationId,status:"active"}).select("_id"),
 Skill.findOne({_id:p.data.skillId,organizationId,status:"active"}).select("_id"),
 JobRole.findOne({_id:p.data.jobRoleId,organizationId,status:"active"}).select("_id"),
 CompetencyAssessmentTemplate.findOne({_id:p.data.templateId,organizationId,status:"published"}),
 Membership.findOne({organizationId,userId:p.data.assessorId,status:"active",role:{$in:["assessor","owner","hr_admin"]}}).select("userId")
 ]);
 if(!employee||!skill||!jobRole||!template||!assessor)throw new AppError(400,"Employee, skill, role, template and assessor must be active records in this organization");
 const snapshot={name:template.name,version:template.version,passThreshold:template.passThreshold,validityDays:template.validityDays,criteria:template.criteria.map((c:any)=>({key:c.key,label:c.label,weight:c.weight,required:c.required}))};
 const attempt=await CompetencyAssessmentAttempt.create({organizationId,employeeId:employee._id,skillId:skill._id,jobRoleId:jobRole._id,templateId:template._id,templateVersion:template.version,templateSnapshot:snapshot,assessorId:assessor.userId,createdBy:req.actor!.id});
 await recordEvent(organizationId,attempt._id,"assigned",req.actor!.id,{assessorId:assessor.userId,templateVersion:template.version});
 res.status(201).json({attempt});
}));
router.patch("/competency-assessments/:attemptId/responses",asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.attemptId)))throw new AppError(404,"Assessment not found");
 const p=z.object({expectedVersion:z.number().int().min(0),responses:z.array(z.object({criterionKey:z.string(),rating:z.number().int().min(1).max(5),observation:z.string().trim().min(3).max(2000),evidence:z.array(evidence).max(5).default([])})).max(30)}).safeParse(req.body);
 if(!p.success)throw new AppError(400,"Invalid assessment responses");
 for(const answer of p.data.responses)for(const item of answer.evidence)if(!validEvidenceReference(item.reference))throw new AppError(400,"Evidence must use an approved private-storage reference");
 const organizationId=org(req),filter:any={_id:String(req.params.attemptId),organizationId,status:"draft",versionCounter:p.data.expectedVersion};
 if(req.membership?.role==="assessor")filter.assessorId=req.actor!.id;
 const attempt=await CompetencyAssessmentAttempt.findOne(filter);if(!attempt)throw new AppError(409,"Draft assessment changed or is not assigned to this assessor");
 const criteria=attempt.templateSnapshot.criteria as any[],allowed=new Set(criteria.map(c=>c.key)),seen=new Set<string>();
 for(const answer of p.data.responses){if(!allowed.has(answer.criterionKey)||seen.has(answer.criterionKey))throw new AppError(400,"Unknown or duplicate criterion response");seen.add(answer.criterionKey);}
 const updated=await CompetencyAssessmentAttempt.findOneAndUpdate(filter,{$set:{responses:p.data.responses},$inc:{versionCounter:1}},{new:true,runValidators:true});
 if(!updated)throw new AppError(409,"Assessment changed while saving responses");
 await recordEvent(organizationId,updated._id,"responses_updated",req.actor!.id,{version:updated.versionCounter,responseCount:p.data.responses.length});
 res.json({attempt:updated});
}));
router.post("/competency-assessments/:attemptId/submit",asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.attemptId)))throw new AppError(404,"Assessment not found");
 const p=z.object({expectedVersion:z.number().int().min(0)}).safeParse(req.body);if(!p.success)throw new AppError(400,"Expected version is required");
 const organizationId=org(req),filter:any={_id:String(req.params.attemptId),organizationId,status:"draft",versionCounter:p.data.expectedVersion};
 if(req.membership?.role==="assessor")filter.assessorId=req.actor!.id;
 const attempt=await CompetencyAssessmentAttempt.findOne(filter);if(!attempt)throw new AppError(409,"Assessment changed or is not assigned to this assessor");
 const score=scoreCompetency(attempt.templateSnapshot.criteria as any[],attempt.responses as any[]);
 if(score.requiredMissing.length)throw new AppError(400,"All required competency criteria must be assessed");
 if(score.score===null)throw new AppError(400,"At least one criterion rating is required");
 const updated=await CompetencyAssessmentAttempt.findOneAndUpdate(filter,{$set:{score:score.score,status:"submitted",submittedAt:new Date()},$inc:{versionCounter:1}},{new:true,runValidators:true});
 if(!updated)throw new AppError(409,"Assessment changed while submitting");
 await recordEvent(organizationId,updated._id,"submitted",req.actor!.id,{score:score.score,version:updated.versionCounter});
 res.json({attempt:updated,score});
}));
router.post("/competency-assessments/:attemptId/review",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.attemptId)))throw new AppError(404,"Assessment not found");
 const p=z.object({expectedVersion:z.number().int().min(1),decision:z.enum(["passed","failed","further_evidence"]),rationale:z.string().trim().min(10).max(2000)}).safeParse(req.body);
 if(!p.success)throw new AppError(400,"A valid decision, rationale and expected version are required");
 const organizationId=org(req),attempt=await CompetencyAssessmentAttempt.findOne({_id:String(req.params.attemptId),organizationId,status:"submitted",versionCounter:p.data.expectedVersion});
 if(!attempt)throw new AppError(409,"Assessment was already reviewed or has changed");
 if(attempt.assessorId.toString()===req.actor!.id||attempt.createdBy.toString()===req.actor!.id)throw new AppError(403,"Assessment reviewer must be independent of assessor and assigner");
 if(p.data.decision==="passed"&&attempt.score!<(attempt.templateSnapshot as any).passThreshold)throw new AppError(400,"The score is below the published pass threshold");
 if(p.data.decision==="failed"&&attempt.score!>=(attempt.templateSnapshot as any).passThreshold)throw new AppError(400,"A score meeting the pass threshold cannot be marked failed");
 const reviewedAt=new Date(),validUntil=p.data.decision==="passed"?new Date(reviewedAt.getTime()+(attempt.templateSnapshot as any).validityDays*86400000):undefined;
 const reviewed=await CompetencyAssessmentAttempt.findOneAndUpdate({_id:attempt._id,organizationId,status:"submitted",versionCounter:p.data.expectedVersion},{$set:{status:"reviewed",decision:p.data.decision,rationale:p.data.rationale,reviewedBy:req.actor!.id,reviewedAt,validUntil},$inc:{versionCounter:1}},{new:true,runValidators:true});
 if(!reviewed)throw new AppError(409,"Assessment was reviewed concurrently");
 await CompetencyQualification.create({organizationId,employeeId:reviewed.employeeId,skillId:reviewed.skillId,jobRoleId:reviewed.jobRoleId,attemptId:reviewed._id,status:p.data.decision==="passed"?"qualified":p.data.decision==="failed"?"not_qualified":"further_evidence",score:reviewed.score,validUntil,recordedBy:req.actor!.id});
 await recordEvent(organizationId,reviewed._id,"reviewed",req.actor!.id,{decision:p.data.decision,rationale:p.data.rationale,validUntil});
 res.json({attempt:reviewed});
}));
router.get("/competency-history",asyncHandler(async(req,res)=>{
 const employeeId=String(req.query.employeeId||""),skillId=String(req.query.skillId||"");
 if(!validId(employeeId)||!validId(skillId))throw new AppError(400,"Valid employeeId and skillId are required");
 const organizationId=org(req);if(!await Employee.exists({_id:employeeId,organizationId})||!await Skill.exists({_id:skillId,organizationId}))throw new AppError(404,"Employee or competency not found");
 const filter:any={organizationId,employeeId,skillId};if(req.membership?.role==="assessor")filter.recordedBy=req.actor!.id;
 const items=await CompetencyQualification.find(filter).sort({createdAt:-1}).limit(50).populate("jobRoleId","name code").populate("attemptId","decision rationale score validUntil reviewedAt").lean();
 res.json({items});
}));
router.get("/competency-assessments/:attemptId/events",asyncHandler(async(req,res)=>{
 if(!validId(String(req.params.attemptId)))throw new AppError(404,"Assessment not found");
 const filter:any={_id:String(req.params.attemptId),organizationId:org(req)};if(req.membership?.role==="assessor")filter.assessorId=req.actor!.id;
 if(!await CompetencyAssessmentAttempt.exists(filter))throw new AppError(404,"Assessment not found");
 const items=await CompetencyAssessmentEvent.find({organizationId:org(req),attemptId:String(req.params.attemptId)}).sort({occurredAt:1}).limit(100).lean();res.json({items});
}));
export default router;
