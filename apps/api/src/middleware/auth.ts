import type {RequestHandler} from "express";
import {User} from "../models/User.js";
import {AppError} from "./errors.js";
import {asyncHandler} from "./asyncHandler.js";
import {verifyAccessToken} from "../services/auth.js";
declare global { namespace Express { interface Request { actor?:{id:string;email:string}; } } }
export const requireAuth:RequestHandler=asyncHandler(async(req,_res,next)=>{
 const header=req.header("authorization");
 if(!header?.startsWith("Bearer ")) throw new AppError(401,"Authentication required");
 let payload;
 try { payload=verifyAccessToken(header.slice(7)); } catch { throw new AppError(401,"Invalid or expired access token"); }
 const user=await User.findById(payload.sub).select("_id email status");
 if(!user||user.status!=="active") throw new AppError(401,"Authentication required");
 req.actor={id:user.id,email:user.email};
 next();
});
