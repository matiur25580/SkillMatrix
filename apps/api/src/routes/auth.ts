import {Router} from "express";
import {randomBytes} from "node:crypto";
import {rateLimit} from "express-rate-limit";
import {z} from "zod";
import {User} from "../models/User.js";
import {Organization} from "../models/Organization.js";
import {Membership} from "../models/Membership.js";
import {RefreshSession} from "../models/RefreshSession.js";
import {asyncHandler} from "../middleware/asyncHandler.js";
import {requireAuth} from "../middleware/auth.js";
import {AppError} from "../middleware/errors.js";
import {requireRefreshOrigin,readRefreshCookie} from "../middleware/security.js";
import {clearRefreshCookie,createRefreshSession,hashPassword,hashRefreshToken,setRefreshCookie,signAccessToken,verifyPassword} from "../services/auth.js";
const router=Router();
const authLimiter=rateLimit({windowMs:15*60*1000,limit:10,standardHeaders:"draft-7",legacyHeaders:false});
const refreshLimiter=rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:"draft-7",legacyHeaders:false});
const registerSchema=z.object({displayName:z.string().trim().min(2).max(100),email:z.string().trim().email().max(254),password:z.string().min(12).max(128),organizationName:z.string().trim().min(2).max(120)});
const loginSchema=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(128)});
const publicUser=(user:{_id:{toString:()=>string};email:string;displayName:string})=>({id:user._id.toString(),email:user.email,displayName:user.displayName});
router.post("/register",authLimiter,asyncHandler(async(req,res)=>{
 const parsed=registerSchema.safeParse(req.body);
 if(!parsed.success) throw new AppError(400,"Invalid registration details");
 const user=await User.create({email:parsed.data.email.toLowerCase(),displayName:parsed.data.displayName,passwordHash:await hashPassword(parsed.data.password)});
 const organizationName=parsed.data.organizationName;
 const slug=(organizationName.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"workspace")+"-"+randomBytes(3).toString("hex");
 let organizationId:string|undefined;
 try {
  const organization=await Organization.create({name:organizationName,slug});
  organizationId=organization._id.toString();
  await Membership.create({userId:user._id,organizationId:organization._id,role:"owner",status:"active"});
 } catch(error) {
  await User.deleteOne({_id:user._id});
  if(organizationId) await Organization.deleteOne({_id:organizationId});
  if(error&&typeof error==="object"&&"code" in error&&error.code===11000) throw new AppError(409,"An account or organization with these details already exists");
  throw error;
 }
 if(!organizationId) throw new AppError(500,"Organization setup failed");
 const session=await createRefreshSession(user._id);
 setRefreshCookie(res,session.token);
 res.status(201).json({accessToken:signAccessToken(user._id.toString(),user.email),user:publicUser(user),organization:{id:organizationId,name:organizationName,slug,role:"owner"}});
}));
router.post("/login",authLimiter,asyncHandler(async(req,res)=>{
 const parsed=loginSchema.safeParse(req.body);
 if(!parsed.success) throw new AppError(400,"Invalid login details");
 const user=await User.findOne({email:parsed.data.email.toLowerCase()}).select("+passwordHash");
 if(!user||user.status!=="active"||!(await verifyPassword(parsed.data.password,user.passwordHash))) throw new AppError(401,"Email or password is incorrect");
 const session=await createRefreshSession(user._id);
 setRefreshCookie(res,session.token);
 const memberships=await Membership.find({userId:user._id,status:"active"}).populate("organizationId","name slug status");
 res.json({accessToken:signAccessToken(user.id,user.email),user:publicUser(user),memberships:memberships.map(item=>{
  const org=item.organizationId as unknown as {id:string;name:string;slug:string;status:string};
  return {id:org.id,name:org.name,slug:org.slug,role:item.role};
 })});
}));
router.post("/refresh",refreshLimiter,requireRefreshOrigin,asyncHandler(async(req,res)=>{
 const raw=readRefreshCookie(req.headers.cookie);
 if(!raw) throw new AppError(401,"Refresh session required");
 const session=await RefreshSession.findOne({tokenHash:hashRefreshToken(raw)}).select("+tokenHash");
 if(!session) throw new AppError(401,"Refresh session is invalid or expired");
 if(session.revokedAt) {
  await RefreshSession.updateMany({familyId:session.familyId,revokedAt:null},{$set:{revokedAt:new Date()}});
  throw new AppError(401,"Refresh token reuse detected; sign in again");
 }
 if(session.expiresAt.getTime()<=Date.now()) throw new AppError(401,"Refresh session is invalid or expired");
 const user=await User.findById(session.userId);
 if(!user||user.status!=="active") throw new AppError(401,"Refresh session is invalid or expired");
 const next=await createRefreshSession(user._id,session.familyId);
 const changed=await RefreshSession.updateOne({_id:session._id,revokedAt:null},{$set:{revokedAt:new Date(),replacedByTokenHash:hashRefreshToken(next.token)}});
 if(changed.modifiedCount!==1) {
  await RefreshSession.updateMany({familyId:session.familyId,revokedAt:null},{$set:{revokedAt:new Date()}});
  throw new AppError(401,"Refresh token reuse detected; sign in again");
 }
 setRefreshCookie(res,next.token);
 res.json({accessToken:signAccessToken(user.id,user.email),user:publicUser(user)});
}));
router.post("/logout",requireRefreshOrigin,asyncHandler(async(req,res)=>{
 const raw=readRefreshCookie(req.headers.cookie);
 if(raw) await RefreshSession.updateOne({tokenHash:hashRefreshToken(raw),revokedAt:null},{$set:{revokedAt:new Date()}});
 clearRefreshCookie(res);res.status(204).end();
}));
router.post("/logout-all",requireAuth,asyncHandler(async(req,res)=>{
 await RefreshSession.updateMany({userId:req.actor!.id,revokedAt:null},{$set:{revokedAt:new Date()}});
 clearRefreshCookie(res);res.status(204).end();
}));
router.get("/me",requireAuth,asyncHandler(async(req,res)=>{
 const user=await User.findById(req.actor!.id).select("_id email displayName status");
 if(!user) throw new AppError(401,"Authentication required");
 const memberships=await Membership.find({userId:user._id,status:"active"}).populate("organizationId","name slug status");
 res.json({user:publicUser(user),memberships:memberships.map(item=>{
  const org=item.organizationId as unknown as {id:string;name:string;slug:string;status:string};
  return {id:org.id,name:org.name,slug:org.slug,role:item.role};
 })});
}));
export default router;
