import {Router} from "express";
import {z} from "zod";
import {Organization} from "../models/Organization.js";
import {Membership,organizationRoles} from "../models/Membership.js";
import {User} from "../models/User.js";
import {asyncHandler} from "../middleware/asyncHandler.js";
import {requireAuth} from "../middleware/auth.js";
import {requireOrganizationPermission} from "../middleware/organizationAccess.js";
import {AppError} from "../middleware/errors.js";
const router=Router();
router.use(requireAuth);
router.get("/:organizationId",requireOrganizationPermission("organization:read"),asyncHandler(async(req,res)=>{
 const organization=await Organization.findById(req.params.organizationId).select("_id name slug status createdAt");
 if(!organization||organization.status!=="active") throw new AppError(404,"Organization not found");
 res.json({organization});
}));
router.get("/:organizationId/members",requireOrganizationPermission("members:read"),asyncHandler(async(req,res)=>{
 const page=Math.max(1,Number(req.query.page)||1),limit=Math.min(100,Math.max(1,Number(req.query.limit)||25));
 const filter={organizationId:req.params.organizationId,status:{$ne:"suspended"}};
 const [members,total]=await Promise.all([
  Membership.find(filter).sort({createdAt:1}).skip((page-1)*limit).limit(limit).populate("userId","email displayName status"),
  Membership.countDocuments(filter)
 ]);
 res.json({items:members.map(item=>{
  const user=item.userId as unknown as {id:string;email:string;displayName:string};
  return {id:item.id,user:{id:user.id,email:user.email,displayName:user.displayName},role:item.role,status:item.status};
 }),pagination:{page,limit,total,pages:Math.ceil(total/limit)}});
}));
router.post("/:organizationId/members",requireOrganizationPermission("members:manage"),asyncHandler(async(req,res)=>{
 const roleSchema=z.enum(["hr_admin","department_manager","assessor","employee","auditor"]);
 const parsed=z.object({email:z.string().trim().email().max(254),role:roleSchema}).safeParse(req.body);
 if(!parsed.success) throw new AppError(400,"Invalid membership details");
 const user=await User.findOne({email:parsed.data.email.toLowerCase(),status:"active"});
 if(!user) throw new AppError(404,"User account not found");
 try {
  const membership=await Membership.create({userId:user._id,organizationId:req.params.organizationId,role:parsed.data.role,status:"active"});
  res.status(201).json({membership:{id:membership.id,user:{id:user.id,email:user.email,displayName:user.displayName},role:membership.role,status:membership.status}});
 } catch(error) {
  if(error&&typeof error==="object"&&"code" in error&&error.code===11000) throw new AppError(409,"User is already a member of this organization");
  throw error;
 }
}));
router.delete("/:organizationId/members/:membershipId",requireOrganizationPermission("members:manage"),asyncHandler(async(req,res)=>{
 const target=await Membership.findOne({_id:req.params.membershipId,organizationId:req.params.organizationId,status:"active"});
 if(!target) throw new AppError(404,"Membership not found");
 if(target.role==="owner") {
  if(req.membership?.role!=="owner") throw new AppError(403,"Only an owner can remove another owner");
  const count=await Membership.countDocuments({organizationId:req.params.organizationId,role:"owner",status:"active"});
  if(count<=1) throw new AppError(409,"The last active organization owner cannot be removed");
 }
 await target.deleteOne();res.status(204).end();
}));
export default router;
