import {afterAll,beforeAll,beforeEach,describe,expect,it} from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import {createApp} from "../src/app.js";
import {User} from "../src/models/User.js";
import {Organization} from "../src/models/Organization.js";
import {Membership} from "../src/models/Membership.js";
import {Employee,Skill} from "../src/models/Workforce.js";
import {LearningProgram} from "../src/models/LearningDevelopment.js";
import {LearningCohort,CohortEnrollment,CohortEnrollmentEvent} from "../src/models/LearningCohorts.js";
import {signAccessToken} from "../src/services/auth.js";

const app=createApp();
type Actor={token:string;organizationId:string;userId:string};
async function owner(email:string,slug:string):Promise<Actor>{
 const user=await User.create({email,displayName:"Cohort Test Owner",passwordHash:"integration-test-hash"});
 const organization=await Organization.create({name:slug,slug});
 await Membership.create({userId:user._id,organizationId:organization._id,role:"owner",status:"active"});
 return {token:signAccessToken(user.id,user.email),organizationId:organization.id,userId:user.id};
}
const headers=(actor:Actor)=>({Authorization:"Bearer "+actor.token});
const base=(actor:Actor)=>"/api/v1/organizations/"+actor.organizationId+"/workforce";

describe("learning cohort capacity and enrollment governance",()=>{
 beforeAll(async()=>{
  const uri=(process.env.MONGODB_URI||"mongodb://127.0.0.1:27017/skillmatrix_test").replace("skillmatrix_test","skillmatrix_cohort_integration_test");
  await mongoose.connect(uri);
  await Promise.all([User.init(),Organization.init(),Membership.init(),Employee.init(),Skill.init(),LearningProgram.init(),LearningCohort.init(),CohortEnrollment.init(),CohortEnrollmentEvent.init()]);
 });
 beforeEach(async()=>{
  await Promise.all([CohortEnrollmentEvent.deleteMany({}),CohortEnrollment.deleteMany({}),LearningCohort.deleteMany({}),LearningProgram.deleteMany({}),Employee.deleteMany({}),Skill.deleteMany({}),Membership.deleteMany({}),Organization.deleteMany({}),User.deleteMany({})]);
 });
 afterAll(async()=>{await mongoose.disconnect();});

 it("enforces cohort capacity, ordered waitlist promotion, cancellation and tenant isolation",async()=>{
  const a=await owner("cohort-owner@example.com","cohort-owner-org");
  const other=await owner("cohort-other@example.com","cohort-other-org");
  const skill=await Skill.create({organizationId:a.organizationId,name:"Customer operations",code:"CUSTOPS",category:"Operations",status:"active"});
  const program=await LearningProgram.create({organizationId:a.organizationId,code:"COHORT-101",title:"Customer operations academy",provider:"Internal L&D",deliveryMode:"cohort",estimatedHours:12,skillIds:[skill._id],status:"published",createdBy:a.userId});
  const employees=await Employee.create([
   {organizationId:a.organizationId,employeeCode:"COH-001",displayName:"Alex One",status:"active"},
   {organizationId:a.organizationId,employeeCode:"COH-002",displayName:"Blair Two",status:"active"},
   {organizationId:a.organizationId,employeeCode:"COH-003",displayName:"Casey Three",status:"active"}
  ]);
  const cohortResponse=await request(app).post(base(a)+"/learning-cohorts").set(headers(a)).send({programId:program.id,code:"COHORT-JAN",title:"January operations cohort",startsAt:new Date(Date.now()+14*86400000).toISOString(),endsAt:new Date(Date.now()+21*86400000).toISOString(),capacity:1});
  expect(cohortResponse.status).toBe(201);
  const cohortId=cohortResponse.body.cohort._id;
  const invalid=await request(app).post(base(a)+"/learning-cohorts").set(headers(a)).send({programId:program.id,code:"COHORT-BAD",title:"Invalid capacity cohort",startsAt:new Date(Date.now()+14*86400000).toISOString(),endsAt:new Date(Date.now()+21*86400000).toISOString(),capacity:0});
  expect(invalid.status).toBe(400);

  const first=await request(app).post(base(a)+"/learning-cohorts/"+cohortId+"/enrollments").set(headers(a)).send({employeeId:employees[0].id});
  expect(first.status).toBe(201);
  expect(first.body.enrollment.status).toBe("enrolled");
  const second=await request(app).post(base(a)+"/learning-cohorts/"+cohortId+"/enrollments").set(headers(a)).send({employeeId:employees[1].id});
  expect(second.status).toBe(201);
  expect(second.body.enrollment.status).toBe("waitlisted");
  expect(second.body.enrollment.queuePosition).toBe(1);
  const full=await request(app).post(base(a)+"/learning-cohorts/"+cohortId+"/promote-next").set(headers(a));
  expect(full.status).toBe(409);

  const cancelled=await request(app).patch(base(a)+"/learning-cohorts/"+cohortId+"/enrollments/"+first.body.enrollment._id+"/cancel").set(headers(a));
  expect(cancelled.status).toBe(200);
  expect(cancelled.body.enrollment.status).toBe("cancelled");
  const promoted=await request(app).post(base(a)+"/learning-cohorts/"+cohortId+"/promote-next").set(headers(a));
  expect(promoted.status).toBe(200);
  expect(promoted.body.enrollment.status).toBe("enrolled");
  expect(promoted.body.enrollment.employeeId).toBe(employees[1].id);

  const third=await request(app).post(base(a)+"/learning-cohorts/"+cohortId+"/enrollments").set(headers(a)).send({employeeId:employees[2].id});
  expect(third.status).toBe(201);
  expect(third.body.enrollment.status).toBe("waitlisted");
  const cohort=await LearningCohort.findById(cohortId);
  expect(cohort?.enrolledCount).toBe(1);
  expect(cohort?.capacity).toBe(1);

  const register=await request(app).get(base(a)+"/learning-cohorts/"+cohortId+"/enrollments").set(headers(a));
  expect(register.status).toBe(200);
  expect(register.body.items).toHaveLength(3);
  const events=await CohortEnrollmentEvent.find({organizationId:a.organizationId,enrollmentId:second.body.enrollment._id}).sort({occurredAt:1}).lean();
  expect(events.map(event=>event.eventType)).toEqual(["waitlisted","promoted"]);

  const hidden=await request(app).get(base(a)+"/learning-cohorts").set(headers(other));
  expect(hidden.status).toBe(404);
  const foreignEmployee=await Employee.create({organizationId:other.organizationId,employeeCode:"FOREIGN-1",displayName:"Foreign Employee",status:"active"});
  const crossTenant=await request(app).post(base(a)+"/learning-cohorts/"+cohortId+"/enrollments").set(headers(a)).send({employeeId:foreignEmployee.id});
  expect(crossTenant.status).toBe(404);
 });
});
