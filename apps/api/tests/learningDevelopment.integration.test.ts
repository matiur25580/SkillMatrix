import {afterAll,beforeAll,beforeEach,describe,expect,it} from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import {createApp} from "../src/app.js";
import {User} from "../src/models/User.js";
import {Organization} from "../src/models/Organization.js";
import {Membership} from "../src/models/Membership.js";
import {Employee,Skill} from "../src/models/Workforce.js";
import {SkillProfile} from "../src/models/SkillIntelligence.js";
import {LearningProgram,DevelopmentPlan,LearningPlanEvent,LearningOutcome} from "../src/models/LearningDevelopment.js";
import {signAccessToken} from "../src/services/auth.js";

const app=createApp();
type Actor={token:string;organizationId:string;userId:string};
async function createOwner(email:string,slug:string):Promise<Actor>{
 const user=await User.create({email,displayName:"Learning Test Owner",passwordHash:"integration-test-hash"});
 const organization=await Organization.create({name:slug,slug});
 await Membership.create({userId:user._id,organizationId:organization._id,role:"owner",status:"active"});
 return {token:signAccessToken(user.id,user.email),organizationId:organization.id,userId:user.id};
}
const headers=(actor:Actor)=>({Authorization:"Bearer "+actor.token});
const base=(actor:Actor)=>"/api/v1/organizations/"+actor.organizationId+"/workforce";

describe("learning development and impact MongoDB integration",()=>{
 beforeAll(async()=>{
  const mongoUri=(process.env.MONGODB_URI||"mongodb://127.0.0.1:27017/skillmatrix_test").replace("skillmatrix_test","skillmatrix_learning_integration_test");
  await mongoose.connect(mongoUri);
  await Promise.all([User.init(),Organization.init(),Membership.init(),Employee.init(),Skill.init(),SkillProfile.init(),LearningProgram.init(),DevelopmentPlan.init(),LearningPlanEvent.init(),LearningOutcome.init()]);
 });
 beforeEach(async()=>{
  await Promise.all([LearningOutcome.deleteMany({}),LearningPlanEvent.deleteMany({}),DevelopmentPlan.deleteMany({}),LearningProgram.deleteMany({}),SkillProfile.deleteMany({}),Employee.deleteMany({}),Skill.deleteMany({}),Membership.deleteMany({}),Organization.deleteMany({}),User.deleteMany({})]);
 });
 afterAll(async()=>{await mongoose.disconnect();});

 it("executes a tenant-scoped program and development plan lifecycle, snapshots baseline, records outcome and updates manager-assessed proficiency",async()=>{
  const owner=await createOwner("learning-owner@example.com","learning-owner-org");
  const other=await createOwner("learning-other@example.com","learning-other-org");
  const skill=await Skill.create({organizationId:owner.organizationId,name:"Incident response",code:"IR",category:"Operations",status:"active"});
  const employee=await Employee.create({organizationId:owner.organizationId,employeeCode:"EMP-LEARN-1",displayName:"Taylor Morgan",status:"active"});
  await SkillProfile.create({organizationId:owner.organizationId,employeeId:employee._id,skillId:skill._id,proficiency:2,source:"manager",assessedAt:new Date(),updatedBy:owner.userId});

  const created=await request(app).post(base(owner)+"/learning-programs").set(headers(owner)).send({code:"IR-ADV-01",title:"Advanced incident response",description:"Structured incident leadership practice",provider:"Internal L&D",deliveryMode:"cohort",estimatedHours:16,skillIds:[skill.id]});
  expect(created.status).toBe(201);
  const published=await request(app).post(base(owner)+"/learning-programs/"+created.body.program._id+"/publish").set(headers(owner));
  expect(published.status).toBe(200);
  expect(published.body.program.status).toBe("published");

  const assigned=await request(app).post(base(owner)+"/development-plans").set(headers(owner)).send({employeeId:employee.id,programId:created.body.program._id,skillId:skill.id,targetProficiency:4,dueAt:new Date(Date.now()+14*86400000).toISOString(),notes:"Quarterly development objective"});
  expect(assigned.status).toBe(201);
  const planId=assigned.body.plan._id;
  expect(assigned.body.plan.baselineProficiency).toBe(2);
  expect(assigned.body.plan.status).toBe("assigned");
  expect(new Date(assigned.body.plan.dueAt).getTime()).toBeGreaterThan(Date.now());
  const missingDueDate=await request(app).post(base(owner)+"/development-plans").set(headers(owner)).send({employeeId:employee.id,programId:created.body.program._id,skillId:skill.id,targetProficiency:5});
  expect(missingDueDate.status).toBe(400);
  const pastDueDate=await request(app).post(base(owner)+"/development-plans").set(headers(owner)).send({employeeId:employee.id,programId:created.body.program._id,skillId:skill.id,targetProficiency:5,dueAt:new Date(Date.now()-86400000).toISOString()});
  expect(pastDueDate.status).toBe(400);

  const approval=await request(app).patch(base(owner)+"/development-plans/"+planId+"/status").set(headers(owner)).send({status:"approved",note:"Manager approved"});
  expect(approval.status).toBe(200);
  const start=await request(app).patch(base(owner)+"/development-plans/"+planId+"/status").set(headers(owner)).send({status:"in_progress"});
  expect(start.status).toBe(200);
  const missingOutcome=await request(app).patch(base(owner)+"/development-plans/"+planId+"/status").set(headers(owner)).send({status:"completed"});
  expect(missingOutcome.status).toBe(400);
  const completed=await request(app).patch(base(owner)+"/development-plans/"+planId+"/status").set(headers(owner)).send({status:"completed",observedProficiency:4,note:"Manager observed independent incident leadership"});
  expect(completed.status).toBe(200);
  expect(completed.body.plan.status).toBe("completed");

  const outcome=await LearningOutcome.findOne({organizationId:owner.organizationId,planId});
  expect(outcome).toBeTruthy();
  expect(outcome?.baselineProficiency).toBe(2);
  expect(outcome?.observedProficiency).toBe(4);
  expect(outcome?.proficiencyGain).toBe(2);
  expect(outcome?.assessedBy.toString()).toBe(owner.userId);
  const updatedProfile=await SkillProfile.findOne({organizationId:owner.organizationId,employeeId:employee.id,skillId:skill.id});
  expect(updatedProfile?.proficiency).toBe(4);
  expect(updatedProfile?.source).toBe("manager");
  expect(updatedProfile?.updatedBy.toString()).toBe(owner.userId);

  const events=await request(app).get(base(owner)+"/development-plans/"+planId+"/events").set(headers(owner));
  expect(events.status).toBe(200);
  expect(events.body.items.map((event:{toStatus:string})=>event.toStatus)).toEqual(["assigned","approved","in_progress","completed"]);
  expect(events.body.items.every((event:{actorId:string})=>event.actorId===owner.userId)).toBe(true);

  const overdueEmployee=await Employee.create({organizationId:owner.organizationId,employeeCode:"EMP-LEARN-3",displayName:"Casey Patel",status:"active"});
  const dueSoonEmployee=await Employee.create({organizationId:owner.organizationId,employeeCode:"EMP-LEARN-4",displayName:"Morgan Chen",status:"active"});
  const legacyEmployee=await Employee.create({organizationId:owner.organizationId,employeeCode:"EMP-LEARN-5",displayName:"Alex Rivera",status:"active"});
  const overduePlan=await DevelopmentPlan.create({organizationId:owner.organizationId,employeeId:overdueEmployee._id,programId:created.body.program._id,skillId:skill._id,baselineProficiency:2,targetProficiency:4,dueAt:new Date(Date.now()-86400000),assignedBy:owner.userId,status:"in_progress"});
  await DevelopmentPlan.create({organizationId:owner.organizationId,employeeId:dueSoonEmployee._id,programId:created.body.program._id,skillId:skill._id,baselineProficiency:2,targetProficiency:4,dueAt:new Date(Date.now()+7*86400000),assignedBy:owner.userId,status:"assigned"});
  await DevelopmentPlan.create({organizationId:owner.organizationId,employeeId:legacyEmployee._id,programId:created.body.program._id,skillId:skill._id,baselineProficiency:2,targetProficiency:4,assignedBy:owner.userId,status:"approved"});
  const overdue=await request(app).get(base(owner)+"/development-plans?overdue=true").set(headers(owner));
  expect(overdue.status).toBe(200);
  expect(overdue.body.pagination.total).toBe(1);
  expect(overdue.body.items[0].status).toBe("in_progress");
  const notOverdue=await request(app).get(base(owner)+"/development-plans?overdue=false").set(headers(owner));
  expect(notOverdue.status).toBe(200);
  expect(notOverdue.body.pagination.total).toBe(2);
  const health=await request(app).get(base(owner)+"/development-plan-health").set(headers(owner));
  expect(health.status).toBe(200);
  expect(health.body).toMatchObject({open:3,overdue:1,dueSoon:1,onTrack:0,legacyUnscheduled:1,completed:1,cancelled:0});
  const rescheduled=await request(app).patch(base(owner)+"/development-plans/"+overduePlan.id+"/due-date").set(headers(owner)).send({dueAt:new Date(Date.now()+21*86400000).toISOString(),note:"Manager approved a revised learning delivery date"});
  expect(rescheduled.status).toBe(200);
  const deadlineEvents=await request(app).get(base(owner)+"/development-plans/"+overduePlan.id+"/events").set(headers(owner));
  expect(deadlineEvents.body.items).toHaveLength(1);
  expect(deadlineEvents.body.items[0]).toMatchObject({eventType:"deadline_changed",note:"Manager approved a revised learning delivery date",actorId:owner.userId});
  const refreshedHealth=await request(app).get(base(owner)+"/development-plan-health").set(headers(owner));
  expect(refreshedHealth.body).toMatchObject({open:3,overdue:0,dueSoon:2,legacyUnscheduled:1,completed:1});
  const closedPlanReschedule=await request(app).patch(base(owner)+"/development-plans/"+planId+"/due-date").set(headers(owner)).send({dueAt:new Date(Date.now()+21*86400000).toISOString(),note:"Attempt to change a closed plan deadline"});
  expect(closedPlanReschedule.status).toBe(409);

  const impact=await request(app).get(base(owner)+"/learning-impact?from=2020-01-01T00:00:00.000Z&to=2035-01-01T00:00:00.000Z").set(headers(owner));
  expect(impact.status).toBe(400);
  const validImpact=await request(app).get(base(owner)+"/learning-impact?from=2020-01-01T00:00:00.000Z&to=2030-01-01T00:00:00.000Z").set(headers(owner));
  expect(validImpact.status).toBe(400); // the maximum reporting window is intentionally bounded to 366 days
  const recentFrom=new Date(Date.now()-30*86400000).toISOString();
  const recentTo=new Date(Date.now()+86400000).toISOString();
  const scorecard=await request(app).get(base(owner)+"/learning-impact").query({from:recentFrom,to:recentTo}).set(headers(owner));
  expect(scorecard.status).toBe(200);
  expect(scorecard.body.plans).toMatchObject({total:1,completed:1,completionRate:100});
  expect(scorecard.body.outcomes).toHaveLength(1);
  expect(scorecard.body.outcomes[0]).toMatchObject({participants:1,averageBaseline:2,averageObserved:4,averageGain:2,improvedParticipants:1});
  expect(scorecard.body.outcomes[0].program.code).toBe("IR-ADV-01");

  const hidden=await request(app).get(base(owner)+"/development-plans").set(headers(other));
  expect(hidden.status).toBe(404);
  const foreignSkill=await Skill.create({organizationId:other.organizationId,name:"Foreign skill",code:"FOREIGN",category:"Other",status:"active"});
  const crossTenantProgram=await request(app).post(base(owner)+"/learning-programs").set(headers(owner)).send({code:"CROSS-TENANT",title:"Invalid cross tenant program",provider:"Internal",deliveryMode:"internal",estimatedHours:2,skillIds:[foreignSkill.id]});
  expect(crossTenantProgram.status).toBe(404);
 });

 it("rejects inactive employees, unpublished programs, uncovered skills and non-monotonic targets",async()=>{
  const owner=await createOwner("learning-validation@example.com","learning-validation-org");
  const skill=await Skill.create({organizationId:owner.organizationId,name:"Service design",code:"SERVICE",category:"Operations",status:"active"});
  const otherSkill=await Skill.create({organizationId:owner.organizationId,name:"Data analysis",code:"DATA",category:"Analytics",status:"active"});
  const employee=await Employee.create({organizationId:owner.organizationId,employeeCode:"EMP-LEARN-2",displayName:"Jordan Lee",status:"active"});
  const draft=await LearningProgram.create({organizationId:owner.organizationId,code:"DRAFT-01",title:"Draft program",provider:"Internal",deliveryMode:"internal",estimatedHours:4,skillIds:[skill._id],status:"draft",createdBy:owner.userId});
  const unpublished=await request(app).post(base(owner)+"/development-plans").set(headers(owner)).send({employeeId:employee.id,programId:draft.id,skillId:skill.id,targetProficiency:3,dueAt:new Date(Date.now()+14*86400000).toISOString()});
  expect(unpublished.status).toBe(404);
  const program=await LearningProgram.create({organizationId:owner.organizationId,code:"PUBLISHED-01",title:"Published program",provider:"Internal",deliveryMode:"virtual",estimatedHours:4,skillIds:[skill._id],status:"published",createdBy:owner.userId});
  const uncovered=await request(app).post(base(owner)+"/development-plans").set(headers(owner)).send({employeeId:employee.id,programId:program.id,skillId:otherSkill.id,targetProficiency:3,dueAt:new Date(Date.now()+14*86400000).toISOString()});
  expect(uncovered.status).toBe(404);
  await SkillProfile.create({organizationId:owner.organizationId,employeeId:employee._id,skillId:skill._id,proficiency:4,source:"manager",assessedAt:new Date(),updatedBy:owner.userId});
  const lowerTarget=await request(app).post(base(owner)+"/development-plans").set(headers(owner)).send({employeeId:employee.id,programId:program.id,skillId:skill.id,targetProficiency:4,dueAt:new Date(Date.now()+14*86400000).toISOString()});
  expect(lowerTarget.status).toBe(400);
  await Employee.updateOne({_id:employee._id},{$set:{status:"inactive"}});
  const inactive=await request(app).post(base(owner)+"/development-plans").set(headers(owner)).send({employeeId:employee.id,programId:program.id,skillId:skill.id,targetProficiency:5,dueAt:new Date(Date.now()+14*86400000).toISOString()});
  expect(inactive.status).toBe(404);
 });
});
