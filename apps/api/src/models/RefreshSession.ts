import mongoose, { type Model } from "mongoose";
export interface RefreshSessionShape { userId:mongoose.Types.ObjectId; tokenHash:string; familyId:string; expiresAt:Date; revokedAt?:Date|null; replacedByTokenHash?:string|null; createdAt:Date; updatedAt:Date; }
const schema=new mongoose.Schema<RefreshSessionShape>({
 userId:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,index:true},
 tokenHash:{type:String,required:true,unique:true,select:false},
 familyId:{type:String,required:true,index:true},
 expiresAt:{type:Date,required:true},
 revokedAt:{type:Date,default:null},
 replacedByTokenHash:{type:String,default:null}
},{timestamps:true,versionKey:false});
schema.index({expiresAt:1},{expireAfterSeconds:0});
schema.index({userId:1,revokedAt:1});
export const RefreshSession=(mongoose.models.RefreshSession as Model<RefreshSessionShape>)||mongoose.model<RefreshSessionShape>("RefreshSession",schema);
