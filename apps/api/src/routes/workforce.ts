import {Router} from "express";
import mongoose from "mongoose";
import {z} from "zod";
import {asyncHandler} from "../middleware/asyncHandler.js";
import {AppError} from "../middleware/errors.js";
import {requireAuth} from "../middleware/auth.js";
import {requireOrganizationPermission} from "../middleware/organizationAccess.js";
import {Employee,JobRole,Skill,Team} from "../models/Workforce.js";
const router=Router({mergeParams:true});
const code=z.string().trim().min(2).max(30).regex(/^[a-zA-Z0-9_-]+$/);
const text=z.string().trim().min(2).max(100);
const pageQuery=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25),q:z.string().trim().max(100).optional(),status:z.string().optional()});
const tenantId=(req:{params:{organizationId:string}})=>{if(!mongoose.isValidObjectId(req.params.organizationId))throw new AppError(404,"Organization not found");return new mongoose.Types.ObjectId(req.params.organizationId);};
router.use(requireAuth);
router.use(requireOrganizationPermission("workforce:read"));
async function list(model:any,req:any,res:any){
 const parsed=pageQuery.safeParse(req.query);if(!parsed.success)throw new AppError(400,"Invalid pagination or filter");
 const {page,limit,q,status}=parsed.data;const filter:any={organizationId:tenantId(req)};
 if(status)filter.status=status;if(q)filter.$or=[{name:{$regex:q,$options:"i"}},{displayName:{$regex:q,$options:"i"}},{code:{$regex:q,$options:"i"}},{employeeCode:{$regex:q,$options:"i"}},{category:{$regex:q,$options:"i"}}];
 const [items,total]=await Promise.all([model.find(filter).sort({createdAt:-1}).skip((page-1)*limit).limit(limit).lean(),model.countDocuments(filter)]);
 res.json({items,pagination:{page,limit,total,pages:Math.ceil(total/limit)}});
}
router.get("/teams",asyncHandler((req,res)=>list(Team,req,res)));
router.post("/teams",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 const parsed=z.object({name:text,code,description:z.string().trim().max(500).optional()}).safeParse(req.body);if(!parsed.success)throw new AppError(400,"Invalid team details");
 const team=await Team.create({organizationId:tenantId(req),...parsed.data});res.status(201).json({team});
}));
router.get("/job-roles",asyncHandler((req,res)=>list(JobRole,req,res)));
router.post("/job-roles",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 const parsed=z.object({name:text,code,description:z.string().trim().max(1000).optional()}).safeParse(req.body);if(!parsed.success)throw new AppError(400,"Invalid job role details");
 const jobRole=await JobRole.create({organizationId:tenantId(req),...parsed.data});res.status(201).json({jobRole});
}));
router.get("/skills",asyncHandler((req,res)=>list(Skill,req,res)));
router.post("/skills",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 const parsed=z.object({name:text,code,category:z.string().trim().min(2).max(60),description:z.string().trim().max(1000).optional()}).safeParse(req.body);if(!parsed.success)throw new AppError(400,"Invalid skill details");
 const skill=await Skill.create({organizationId:tenantId(req),...parsed.data});res.status(201).json({skill});
}));
router.get("/employees",asyncHandler(async(req,res)=>{
 const parsed=pageQuery.safeParse(req.query);if(!parsed.success)throw new AppError(400,"Invalid pagination or filter");
 const {page,limit,q,status}=parsed.data;const filter:any={organizationId:tenantId(req)};
 if(status)filter.status=status;if(q)filter.$or=[{displayName:{$regex:q,$options:"i"}},{employeeCode:{$regex:q,$options:"i"}},{workEmail:{$regex:q,$options:"i"}}];
 const [items,total]=await Promise.all([Employee.find(filter).sort({createdAt:-1}).skip((page-1)*limit).limit(limit).populate("teamId","name code").populate("jobRoleId","name code").lean(),Employee.countDocuments(filter)]);
 res.json({items,pagination:{page,limit,total,pages:Math.ceil(total/limit)}});
}));
router.post("/employees",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 const parsed=z.object({employeeCode:code,displayName:text,workEmail:z.string().trim().email().max(254).optional(),teamId:z.string().optional(),jobRoleId:z.string().optional(),hireDate:z.coerce.date().optional()}).safeParse(req.body);
 if(!parsed.success)throw new AppError(400,"Invalid employee details");const organizationId=tenantId(req);
 const [team,jobRole]=await Promise.all([parsed.data.teamId?Team.findOne({_id:parsed.data.teamId,organizationId,status:"active"}):null,parsed.data.jobRoleId?JobRole.findOne({_id:parsed.data.jobRoleId,organizationId,status:"active"}):null]);
 if(parsed.data.teamId&&!team)throw new AppError(400,"Team is not available in this organization");if(parsed.data.jobRoleId&&!jobRole)throw new AppError(400,"Job role is not available in this organization");
 const employee=await Employee.create({organizationId,employeeCode:parsed.data.employeeCode,displayName:parsed.data.displayName,workEmail:parsed.data.workEmail?.toLowerCase(),teamId:parsed.data.teamId?new mongoose.Types.ObjectId(parsed.data.teamId):undefined,jobRoleId:parsed.data.jobRoleId?new mongoose.Types.ObjectId(parsed.data.jobRoleId):undefined,hireDate:parsed.data.hireDate});res.status(201).json({employee});
}));
router.patch("/employees/:employeeId",requireOrganizationPermission("workforce:manage"),asyncHandler(async(req,res)=>{
 if(!mongoose.isValidObjectId(req.params.employeeId))throw new AppError(404,"Employee not found");
 const parsed=z.object({displayName:text,workEmail:z.string().trim().email().max(254).optional(),teamId:z.string().nullable().optional(),jobRoleId:z.string().nullable().optional(),status:z.enum(["active","on_leave","inactive"]).optional()}).partial().safeParse(req.body);
 if(!parsed.success||Object.keys(req.body??{}).length===0)throw new AppError(400,"Invalid employee update");
 const organizationId=tenantId(req),data=parsed.data;
 if(data.teamId){const exists=await Team.exists({_id:data.teamId,organizationId,status:"active"});if(!exists)throw new AppError(400,"Team is not available in this organization");}
 if(data.jobRoleId){const exists=await JobRole.exists({_id:data.jobRoleId,organizationId,status:"active"});if(!exists)throw new AppError(400,"Job role is not available in this organization");}
 const updates:any={...data};const unset:any={};if(data.teamId===null){delete updates.teamId;unset.teamId=1;}else if(data.teamId)updates.teamId=new mongoose.Types.ObjectId(data.teamId);if(data.jobRoleId===null){delete updates.jobRoleId;unset.jobRoleId=1;}else if(data.jobRoleId)updates.jobRoleId=new mongoose.Types.ObjectId(data.jobRoleId);if(data.workEmail!==undefined)updates.workEmail=data.workEmail.toLowerCase();const update:any={$set:updates};if(Object.keys(unset).length)update.$unset=unset;const employee=await Employee.findOneAndUpdate({_id:req.params.employeeId,organizationId},update,{new:true,runValidators:true}).lean();
 if(!employee)throw new AppError(404,"Employee not found");res.json({employee});
}));
export default router;