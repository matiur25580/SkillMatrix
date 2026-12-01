import { randomBytes,createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt,{type JwtPayload} from "jsonwebtoken";
import type {Response} from "express";
import {env,isProduction} from "../config/env.js";
import {RefreshSession} from "../models/RefreshSession.js";
import type {Types} from "mongoose";
export const hashPassword=(password:string)=>bcrypt.hash(password,env.BCRYPT_ROUNDS);
export const verifyPassword=(password:string,hash:string)=>bcrypt.compare(password,hash);
export function signAccessToken(userId:string,email:string):string {
 return jwt.sign({email},env.JWT_ACCESS_SECRET,{subject:userId,issuer:env.JWT_ISSUER,audience:env.JWT_AUDIENCE,expiresIn:env.ACCESS_TOKEN_TTL_SECONDS});
}
export function verifyAccessToken(token:string):JwtPayload {
 const payload=jwt.verify(token,env.JWT_ACCESS_SECRET,{issuer:env.JWT_ISSUER,audience:env.JWT_AUDIENCE});
 if(typeof payload==="string"||!payload.sub||typeof payload.email!=="string") throw new Error("Invalid access token payload");
 return payload;
}
export const createRefreshToken=()=>randomBytes(48).toString("base64url");
export const hashRefreshToken=(token:string)=>createHash("sha256").update(token).digest("hex");
export function setRefreshCookie(res:Response,token:string):void {
 res.cookie("sm_refresh",token,{httpOnly:true,secure:isProduction||env.COOKIE_SECURE==="true",sameSite:isProduction?"none":"lax",path:"/api/v1/auth",maxAge:env.REFRESH_TOKEN_TTL_DAYS*86400000});
}
export function clearRefreshCookie(res:Response):void {
 res.clearCookie("sm_refresh",{httpOnly:true,secure:isProduction||env.COOKIE_SECURE==="true",sameSite:isProduction?"none":"lax",path:"/api/v1/auth"});
}
export async function createRefreshSession(userId:Types.ObjectId,familyId=randomBytes(16).toString("hex")) {
 const token=createRefreshToken();
 await RefreshSession.create({userId,tokenHash:hashRefreshToken(token),familyId,expiresAt:new Date(Date.now()+env.REFRESH_TOKEN_TTL_DAYS*86400000)});
 return {token,familyId};
}
