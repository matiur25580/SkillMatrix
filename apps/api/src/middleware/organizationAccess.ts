import type {RequestHandler} from "express";
import {Membership,type OrganizationRole} from "../models/Membership.js";
import {Organization} from "../models/Organization.js";
import {AppError} from "./errors.js";
import {asyncHandler} from "./asyncHandler.js";
export type OrganizationPermission="organization:read"|"members:read"|"members:manage"|"workforce:read"|"workforce:manage"|"workforce:assess";
const permissions:Record<OrganizationRole,OrganizationPermission[]>={owner:["organization:read","members:read","members:manage","workforce:read","workforce:manage","workforce:assess"],hr_admin:["organization:read","members:read","members:manage","workforce:read","workforce:manage","workforce:assess"],department_manager:["organization:read"],assessor:["organization:read","workforce:assess"],employee:["organization:read"],auditor:["organization:read"]};
declare global { namespace Express { interface Request { membership?:{id:string;organizationId:string;userId:string;role:OrganizationRole}; } } }
export const requireOrganizationPermission=(permission:OrganizationPermission):RequestHandler=>asyncHandler(async(req,_res,next)=>{
 if(!req.actor) throw new AppError(401,"Authentication required");
 const organization=await Organization.findOne({_id:req.params.organizationId,status:"active"}).select("_id");
 if(!organization) throw new AppError(404,"Organization not found");
 const membership=await Membership.findOne({organizationId:organization._id,userId:req.actor.id,status:"active"});
 if(!membership) throw new AppError(404,"Organization not found");
 if(!permissions[membership.role].includes(permission)) throw new AppError(403,"Permission denied");
 req.membership={id:membership.id,organizationId:membership.organizationId.toString(),userId:membership.userId.toString(),role:membership.role};
 next();
});
