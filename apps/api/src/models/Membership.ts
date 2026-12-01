import mongoose, { type Model } from "mongoose";
export const organizationRoles=["owner","hr_admin","department_manager","assessor","employee","auditor"] as const;
export type OrganizationRole=typeof organizationRoles[number];
export interface MembershipShape { userId:mongoose.Types.ObjectId; organizationId:mongoose.Types.ObjectId; role:OrganizationRole; status:"active"|"invited"|"suspended"; createdAt:Date; updatedAt:Date; }
const schema=new mongoose.Schema<MembershipShape>({
 userId:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true},
 organizationId:{type:mongoose.Schema.Types.ObjectId,ref:"Organization",required:true},
 role:{type:String,enum:organizationRoles,required:true},
 status:{type:String,enum:["active","invited","suspended"],default:"active",required:true}
},{timestamps:true,versionKey:false});
schema.index({organizationId:1,userId:1},{unique:true});
schema.index({userId:1,status:1});
schema.index({organizationId:1,status:1,role:1});
export const Membership=(mongoose.models.Membership as Model<MembershipShape>)||mongoose.model<MembershipShape>("Membership",schema);
