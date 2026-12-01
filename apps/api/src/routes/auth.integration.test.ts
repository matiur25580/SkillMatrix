import {afterAll,beforeAll,beforeEach,describe,expect,it} from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import {createApp} from "../app.js";
import {User} from "../models/User.js";
import {Organization} from "../models/Organization.js";
import {Membership} from "../models/Membership.js";
import {RefreshSession} from "../models/RefreshSession.js";

const app=createApp();
const origin="http://localhost:5173";
async function register(email:string,organizationName:string){
 const response=await request(app).post("/api/v1/auth/register").set("Origin",origin).send({
  displayName:"Test Person",email,password:"test-password-long-123",organizationName
 });
 expect(response.status).toBe(201);
 const cookies=response.headers["set-cookie"] as unknown as string[]|undefined;
 const cookieHeader=cookies?.[0];
 if(!cookieHeader) throw new Error("Refresh cookie was not set");
 return {token:response.body.accessToken as string,user:response.body.user as {id:string;email:string},organization:response.body.organization as {id:string;slug:string},cookie:cookieHeader.split(";")[0]||""};
}
describe("identity and tenant access integration",()=>{
 beforeAll(async()=>{
  await mongoose.connect(process.env.MONGODB_URI||"mongodb://127.0.0.1:27017/skillmatrix_test");
  await Promise.all([User.init(),Organization.init(),Membership.init(),RefreshSession.init()]);
 });
 beforeEach(async()=>{
  await Promise.all([RefreshSession.deleteMany({}),Membership.deleteMany({}),Organization.deleteMany({}),User.deleteMany({})]);
 });
 afterAll(async()=>{await mongoose.disconnect();});

 it("registers an owner workspace and authenticates the account",async()=>{
  const owner=await register("owner@example.com","Acme Workforce");
  expect(owner.organization.id).toBeTruthy();
  expect(owner.user.email).toBe("owner@example.com");
  expect(owner.token).toBeTruthy();
  expect(owner.cookie).toContain("sm_refresh=");
  expect(JSON.stringify(owner)).not.toContain("passwordHash");
  const login=await request(app).post("/api/v1/auth/login").set("Origin",origin).send({email:"owner@example.com",password:"test-password-long-123"});
  expect(login.status).toBe(200);
  expect(login.body.memberships).toHaveLength(1);
  const me=await request(app).get("/api/v1/auth/me").set("Authorization",`Bearer ${login.body.accessToken}`);
  expect(me.status).toBe(200);
  expect(me.body.user.email).toBe("owner@example.com");
 });

 it("rotates refresh credentials and revokes a reused token family",async()=>{
  const owner=await register("rotate@example.com","Rotation Workspace");
  const first=await request(app).post("/api/v1/auth/refresh").set("Origin",origin).set("Cookie",owner.cookie);
  expect(first.status).toBe(200);
  const cookies=first.headers["set-cookie"] as unknown as string[]|undefined;
  const nextCookie=cookies?.[0]?.split(";")[0];
  expect(nextCookie).toContain("sm_refresh=");
  const replay=await request(app).post("/api/v1/auth/refresh").set("Origin",origin).set("Cookie",owner.cookie);
  expect(replay.status).toBe(401);
  const afterReplay=await request(app).post("/api/v1/auth/refresh").set("Origin",origin).set("Cookie",nextCookie||"");
  expect(afterReplay.status).toBe(401);
 });

 it("enforces tenant membership and role permissions, and protects the last owner",async()=>{
  const owner=await register("tenant-owner@example.com","Northwind");
  const employee=await register("employee@example.com","Contoso");
  const beforeMembership=await request(app).get(`/api/v1/organizations/${owner.organization.id}`).set("Authorization",`Bearer ${employee.token}`);
  expect(beforeMembership.status).toBe(404);
  const add=await request(app).post(`/api/v1/organizations/${owner.organization.id}/members`)
   .set("Authorization",`Bearer ${owner.token}`).send({email:"employee@example.com",role:"employee"});
  expect(add.status).toBe(201);
  const organization=await request(app).get(`/api/v1/organizations/${owner.organization.id}`).set("Authorization",`Bearer ${employee.token}`);
  expect(organization.status).toBe(200);
  const forbiddenDirectory=await request(app).get(`/api/v1/organizations/${owner.organization.id}/members`).set("Authorization",`Bearer ${employee.token}`);
  expect(forbiddenDirectory.status).toBe(403);
  const directory=await request(app).get(`/api/v1/organizations/${owner.organization.id}/members`).set("Authorization",`Bearer ${owner.token}`);
  expect(directory.status).toBe(200);
  const ownerMembership=directory.body.items.find((item:{role:string})=>item.role==="owner");
  expect(ownerMembership).toBeTruthy();
  const removeOwner=await request(app).delete(`/api/v1/organizations/${owner.organization.id}/members/${ownerMembership.id}`).set("Authorization",`Bearer ${owner.token}`);
  expect(removeOwner.status).toBe(409);
 });

 it("revokes the current refresh session on logout and all sessions on logout-all",async()=>{
  const current=await register("logout@example.com","Logout Workspace");
  const logout=await request(app).post("/api/v1/auth/logout").set("Origin",origin).set("Cookie",current.cookie);
  expect(logout.status).toBe(204);
  const afterLogout=await request(app).post("/api/v1/auth/refresh").set("Origin",origin).set("Cookie",current.cookie);
  expect(afterLogout.status).toBe(401);
  const all=await register("logout-all@example.com","Logout All Workspace");
  const logoutAll=await request(app).post("/api/v1/auth/logout-all").set("Authorization",`Bearer ${all.token}`);
  expect(logoutAll.status).toBe(204);
  const afterLogoutAll=await request(app).post("/api/v1/auth/refresh").set("Origin",origin).set("Cookie",all.cookie);
  expect(afterLogoutAll.status).toBe(401);
 });

 it("denies organization access after a membership is suspended",async()=>{
  const owner=await register("suspend-owner@example.com","Suspended Membership Org");
  const employee=await register("suspend-employee@example.com","Employee Home Org");
  const add=await request(app).post(`/api/v1/organizations/${owner.organization.id}/members`)
   .set("Authorization",`Bearer ${owner.token}`).send({email:"suspend-employee@example.com",role:"employee"});
  expect(add.status).toBe(201);
  await Membership.updateOne({userId:employee.user.id,organizationId:owner.organization.id},{$set:{status:"suspended"}});
  const denied=await request(app).get(`/api/v1/organizations/${owner.organization.id}`).set("Authorization",`Bearer ${employee.token}`);
  expect(denied.status).toBe(404);
 });
 it("runs a tenant-scoped assessment lifecycle and updates accepted skill profiles",async()=>{
  const owner=await register("assessment-owner@example.com","Assessment Org");
  const base=`/api/v1/organizations/${owner.organization.id}/workforce`;
  const headers={Authorization:`Bearer ${owner.token}`};
  const skill=await request(app).post(base+"/skills").set(headers).send({name:"Incident Response",code:"IR",category:"Operations"});
  expect(skill.status).toBe(201);
  const employee=await request(app).post(base+"/employees").set(headers).send({employeeCode:"EMP-ASSESS",displayName:"Alex Morgan"});
  expect(employee.status).toBe(201);
  const template=await request(app).post(base+"/assessment-templates").set(headers).send({name:"Operations competency",questions:[{key:"incident-rating",prompt:"Rate incident response proficiency",type:"rating",required:true,skillId:skill.body.skill._id,weight:2},{key:"notes",prompt:"Describe a recent incident",type:"text",required:false}]});
  expect(template.status).toBe(201);
  const published=await request(app).post(base+`/assessment-templates/${template.body.template._id}/publish`).set(headers);
  expect(published.status).toBe(200);
  const assigned=await request(app).post(base+"/assessments").set(headers).send({employeeId:employee.body.employee._id,templateId:template.body.template._id});
  expect(assigned.status).toBe(201);
  const assessmentId=assigned.body.assessment._id;
  const response=await request(app).patch(base+`/assessments/${assessmentId}/responses`).set(headers).send({responses:[{questionKey:"incident-rating",rating:4,evidence:[{fileName:"review.pdf",contentType:"application/pdf",sizeBytes:1024,sha256:"a".repeat(64),storageProvider:"private-object-store",storageKey:"tenant/opaque/ref-1"}]}]});
  expect(response.status).toBe(200);
  const submitted=await request(app).post(base+`/assessments/${assessmentId}/submit`).set(headers);
  expect(submitted.status).toBe(200);expect(submitted.body.assessment.status).toBe("submitted");
  const locked=await request(app).patch(base+`/assessments/${assessmentId}/responses`).set(headers).send({responses:[]});
  expect(locked.status).toBe(404);
  const reviewed=await request(app).post(base+`/assessments/${assessmentId}/review`).set(headers).send({decision:"accepted",comment:"Evidence reviewed"});
  expect(reviewed.status).toBe(200);expect(reviewed.body.assessment.score).toBe(4);
  const profiles=await request(app).get(base+`/skill-profiles?employeeId=${employee.body.employee._id}`).set(headers);
  expect(profiles.status).toBe(200);expect(profiles.body.items).toHaveLength(1);expect(profiles.body.items[0].proficiency).toBe(4);expect(profiles.body.items[0].source).toBe("assessment");
 });

});
