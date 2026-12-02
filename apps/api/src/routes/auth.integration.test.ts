import {afterAll,beforeAll,beforeEach,describe,expect,it} from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import {createApp} from "../app.js";
import {User} from "../models/User.js";
import {Organization} from "../models/Organization.js";
import {Membership} from "../models/Membership.js";
import {RefreshSession} from "../models/RefreshSession.js";
import {Employee,JobRole,Skill,Team} from "../models/Workforce.js";
import {AssessmentTemplate,SkillAssessment,SkillProfile} from "../models/SkillIntelligence.js";
import {DevelopmentPlan,LearningOutcome,LearningPlanEvent,LearningProgram} from "../models/LearningDevelopment.js";
import {hashPassword,signAccessToken} from "../services/auth.js";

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
  await Promise.all([User.init(),Organization.init(),Membership.init(),RefreshSession.init(),Employee.init(),JobRole.init(),Skill.init(),Team.init(),AssessmentTemplate.init(),SkillAssessment.init(),SkillProfile.init(),LearningProgram.init(),DevelopmentPlan.init(),LearningPlanEvent.init(),LearningOutcome.init()]);
 });
 beforeEach(async()=>{
  await Promise.all([LearningOutcome.deleteMany({}),LearningPlanEvent.deleteMany({}),DevelopmentPlan.deleteMany({}),LearningProgram.deleteMany({}),SkillProfile.deleteMany({}),SkillAssessment.deleteMany({}),AssessmentTemplate.deleteMany({}),Employee.deleteMany({}),JobRole.deleteMany({}),Skill.deleteMany({}),Team.deleteMany({}),RefreshSession.deleteMany({}),Membership.deleteMany({}),Organization.deleteMany({}),User.deleteMany({})]);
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

 it("manages tenant-scoped teams, job roles, skills and employee records",async()=>{
  const owner=await register("registry-owner@example.com","Registry Org");
  const team=await request(app).post(`/api/v1/organizations/${owner.organization.id}/workforce/teams`).set("Authorization",`Bearer ${owner.token}`).send({name:"Platform Engineering",code:"PLATFORM"});
  expect(team.status).toBe(201);
  const role=await request(app).post(`/api/v1/organizations/${owner.organization.id}/workforce/job-roles`).set("Authorization",`Bearer ${owner.token}`).send({name:"Senior Engineer",code:"SENIOR-ENG"});
  expect(role.status).toBe(201);
  const skill=await request(app).post(`/api/v1/organizations/${owner.organization.id}/workforce/skills`).set("Authorization",`Bearer ${owner.token}`).send({name:"TypeScript",code:"TS",category:"Engineering"});
  expect(skill.status).toBe(201);
  const employee=await request(app).post(`/api/v1/organizations/${owner.organization.id}/workforce/employees`).set("Authorization",`Bearer ${owner.token}`).send({employeeCode:"EMP-1001",displayName:"Taylor Morgan",workEmail:"taylor@example.com",teamId:team.body.team._id,jobRoleId:role.body.jobRole._id});
  expect(employee.status).toBe(201);
  const directory=await request(app).get(`/api/v1/organizations/${owner.organization.id}/workforce/employees?page=1&limit=10`).set("Authorization",`Bearer ${owner.token}`);
  expect(directory.status).toBe(200);expect(directory.body.items).toHaveLength(1);expect(directory.body.items[0].employeeCode).toBe("EMP-1001");
  const duplicate=await request(app).post(`/api/v1/organizations/${owner.organization.id}/workforce/skills`).set("Authorization",`Bearer ${owner.token}`).send({name:"TypeScript Advanced",code:"TS",category:"Engineering"});
  expect(duplicate.status).toBe(409);
  const foreignOrganizationId=new mongoose.Types.ObjectId().toString();
  const hidden=await request(app).get(`/api/v1/organizations/${foreignOrganizationId}/workforce/skills`).set("Authorization",`Bearer ${owner.token}`);
  expect(hidden.status).toBe(404);
  const invalidAssignment=await request(app).post(`/api/v1/organizations/${owner.organization.id}/workforce/employees`).set("Authorization",`Bearer ${owner.token}`).send({employeeCode:"EMP-1002",displayName:"Invalid Assignment",teamId:foreignOrganizationId});
  expect(invalidAssignment.status).toBe(400);
  await Membership.updateOne({userId:owner.user.id,organizationId:owner.organization.id},{$set:{role:"employee"}});
  const denied=await request(app).get(`/api/v1/organizations/${owner.organization.id}/workforce/employees`).set("Authorization",`Bearer ${owner.token}`);
  expect(denied.status).toBe(403);
 });

 it("runs a tenant-scoped assessment lifecycle and updates accepted skill profiles",async()=>{
  const user=await User.create({email:"assessment-owner@example.com",displayName:"Assessment Owner",passwordHash:await hashPassword("test-password-long-123")});
  const organization=await Organization.create({name:"Assessment Org",slug:"assessment-org"});
  await Membership.create({userId:user._id,organizationId:organization._id,role:"owner",status:"active"});
  const owner={token:signAccessToken(user.id,user.email),organization:{id:organization.id}};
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

 it("persists tenant-isolated learning plans, completion outcomes and learning-impact aggregates",async()=>{
  const ownerUser=await User.create({email:"learning-owner@example.com",displayName:"Learning Owner",passwordHash:await hashPassword("test-password-long-123")});
  const ownerOrganization=await Organization.create({name:"Learning Owner Org",slug:"learning-owner-org"});
  await Membership.create({userId:ownerUser._id,organizationId:ownerOrganization._id,role:"owner",status:"active"});
  const outsiderUser=await User.create({email:"learning-outsider@example.com",displayName:"Learning Outsider",passwordHash:await hashPassword("test-password-long-123")});
  const outsiderOrganization=await Organization.create({name:"Learning Outsider Org",slug:"learning-outsider-org"});
  await Membership.create({userId:outsiderUser._id,organizationId:outsiderOrganization._id,role:"owner",status:"active"});
  const owner={token:signAccessToken(ownerUser.id,ownerUser.email),organization:{id:ownerOrganization.id}};
  const outsider={token:signAccessToken(outsiderUser.id,outsiderUser.email)};
  const base=`/api/v1/organizations/${owner.organization.id}/workforce`;
  const headers={Authorization:`Bearer ${owner.token}`};
  const skill=await request(app).post(base+"/skills").set(headers).send({name:"Cloud Security",code:"CLOUD-SEC",category:"Engineering"});
  expect(skill.status).toBe(201);
  const employee=await request(app).post(base+"/employees").set(headers).send({employeeCode:"EMP-LEARN-01",displayName:"Jordan Lee"});
  expect(employee.status).toBe(201);
  const program=await request(app).post(base+"/learning-programs").set(headers).send({code:"CLOUD-ACADEMY",title:"Cloud Security Academy",provider:"Internal Learning",deliveryMode:"cohort",estimatedHours:24,skillIds:[skill.body.skill._id]});
  expect(program.status).toBe(201);
  const published=await request(app).post(base+`/learning-programs/${program.body.program._id}/publish`).set(headers);
  expect(published.status).toBe(200);
  const plan=await request(app).post(base+"/development-plans").set(headers).send({employeeId:employee.body.employee._id,programId:program.body.program._id,skillId:skill.body.skill._id,targetProficiency:4});
  expect(plan.status).toBe(201);
  expect(plan.body.plan.baselineProficiency).toBe(0);
  const planId=plan.body.plan._id;
  expect((await request(app).patch(base+`/development-plans/${planId}/status`).set(headers).send({status:"approved"})).status).toBe(200);
  expect((await request(app).patch(base+`/development-plans/${planId}/status`).set(headers).send({status:"in_progress"})).status).toBe(200);
  const completed=await request(app).patch(base+`/development-plans/${planId}/status`).set(headers).send({status:"completed",observedProficiency:4,note:"Manager verified the applied skill outcome."});
  expect(completed.status).toBe(200);
  const outcome=await LearningOutcome.findOne({organizationId:owner.organization.id,planId}).lean() as {proficiencyGain:number}|null;
  expect(outcome?.proficiencyGain).toBe(4);
  expect(await LearningPlanEvent.countDocuments({organizationId:owner.organization.id,planId})).toBe(4);
  const profile=await SkillProfile.findOne({organizationId:owner.organization.id,employeeId:employee.body.employee._id,skillId:skill.body.skill._id}).lean() as {proficiency:number;source:string}|null;
  expect(profile?.proficiency).toBe(4);
  expect(profile?.source).toBe("manager");
  const impact=await request(app).get(base+"/learning-impact").set(headers);
  expect(impact.status).toBe(200);
  expect(impact.body.plans.completed).toBe(1);
  expect(impact.body.outcomes).toHaveLength(1);
  expect(impact.body.outcomes[0].averageGain).toBe(4);
  const foreign=await request(app).get(base+"/learning-impact").set({Authorization:`Bearer ${outsider.token}`});
  expect(foreign.status).toBe(404);
  const crossTenantPlan=await request(app).get(base+"/development-plans").set({Authorization:`Bearer ${outsider.token}`});
  expect(crossTenantPlan.status).toBe(404);
 });

});
