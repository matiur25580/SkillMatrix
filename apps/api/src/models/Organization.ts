import mongoose, { type Model } from "mongoose";
export interface OrganizationShape { name:string; slug:string; status:"active"|"suspended"; createdAt:Date; updatedAt:Date; }
const schema=new mongoose.Schema<OrganizationShape>({
 name:{type:String,required:true,trim:true,minlength:2,maxlength:120},
 slug:{type:String,required:true,trim:true,lowercase:true,match:/^[a-z0-9]+(?:-[a-z0-9]+)*$/},
 status:{type:String,enum:["active","suspended"],default:"active",required:true}
},{timestamps:true,versionKey:false});
schema.index({slug:1},{unique:true});
export const Organization=(mongoose.models.Organization as Model<OrganizationShape>)||mongoose.model<OrganizationShape>("Organization",schema);
