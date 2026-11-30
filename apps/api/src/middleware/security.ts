import type {RequestHandler} from "express";
import {env} from "../config/env.js";
import {AppError} from "./errors.js";
export const trustedOrigin:RequestHandler=(req,_res,next)=>{
 const origin=req.header("origin");
 if(origin&&origin!==env.WEB_ORIGIN) return next(new AppError(403,"Origin is not allowed"));
 next();
};
export const requireRefreshOrigin:RequestHandler=(req,_res,next)=>{
 if(req.header("origin")!==env.WEB_ORIGIN) return next(new AppError(403,"Trusted origin required"));
 next();
};
export function readRefreshCookie(header?:string):string|null {
 if(!header) return null;
 const pair=header.split(";").map(v=>v.trim()).find(v=>v.startsWith("sm_refresh="));
 if(!pair) return null;
 try{return decodeURIComponent(pair.slice("sm_refresh=".length));}catch{return null;}
}
