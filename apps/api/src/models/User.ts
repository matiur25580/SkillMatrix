import mongoose, { type Model } from "mongoose";
export interface UserShape { email:string; displayName:string; passwordHash:string; status:"active"|"suspended"; createdAt:Date; updatedAt:Date; }
const schema=new mongoose.Schema<UserShape>({
 email:{type:String,required:true,trim:true,lowercase:true,maxlength:254},
 displayName:{type:String,required:true,trim:true,minlength:2,maxlength:100},
 passwordHash:{type:String,required:true,select:false},
 status:{type:String,enum:["active","suspended"],default:"active",required:true}
},{timestamps:true,versionKey:false});
schema.index({email:1},{unique:true});
export const User=(mongoose.models.User as Model<UserShape>)||mongoose.model<UserShape>("User",schema);
