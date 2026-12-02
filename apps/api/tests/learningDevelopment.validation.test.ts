import {describe,expect,it} from "vitest";
import {LearningProgram,DevelopmentPlan,LearningPlanEvent,LearningOutcome} from "../src/models/LearningDevelopment.js";
const org="507f1f77bcf86cd799439011",employee="507f1f77bcf86cd799439012",skill="507f1f77bcf86cd799439013",program="507f1f77bcf86cd799439014",user="507f1f77bcf86cd799439015",plan="507f1f77bcf86cd799439016";
describe("learning development and impact schemas",()=>{
 it("validates a published learning program and supported delivery modes",()=>{
  const good=new LearningProgram({organizationId:org,code:"LEAD-101",title:"Leadership essentials",provider:"Internal L&D",deliveryMode:"cohort",estimatedHours:12,skillIds:[skill],status:"published",createdBy:user});
  expect(good.validateSync()).toBeUndefined();
  const bad=new LearningProgram({organizationId:org,code:"x",title:"x",provider:"x",deliveryMode:"unknown",estimatedHours:0,skillIds:[]});
  expect(bad.validateSync()).toBeDefined();
 });
 it("validates a development plan baseline, target and lifecycle",()=>{
  const good=new DevelopmentPlan({organizationId:org,employeeId:employee,programId:program,skillId:skill,baselineProficiency:2,targetProficiency:4,status:"in_progress",assignedBy:user});
  expect(good.validateSync()).toBeUndefined();
  const bad=new DevelopmentPlan({organizationId:org,employeeId:employee,programId:program,skillId:skill,baselineProficiency:6,targetProficiency:0,status:"unknown",assignedBy:user});
  expect(bad.validateSync()).toBeDefined();
 });
 it("requires actor attribution for plan events and learning outcomes",()=>{
  const event=new LearningPlanEvent({organizationId:org,planId:plan,toStatus:"approved",actorId:user,occurredAt:new Date()});
  const outcome=new LearningOutcome({organizationId:org,planId:plan,employeeId:employee,programId:program,skillId:skill,baselineProficiency:2,observedProficiency:4,proficiencyGain:2,assessedBy:user,assessedAt:new Date()});
  expect(event.validateSync()).toBeUndefined();expect(outcome.validateSync()).toBeUndefined();
  const invalid=new LearningOutcome({organizationId:org,planId:plan,employeeId:employee,programId:program,skillId:skill,baselineProficiency:8,observedProficiency:7,proficiencyGain:1,assessedAt:new Date()});
  expect(invalid.validateSync()).toBeDefined();
 });
 it("defines tenant indexes and one outcome per plan",()=>{
  expect(LearningProgram.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,code:1});
  expect(DevelopmentPlan.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,employeeId:1,programId:1,skillId:1});
  expect(LearningPlanEvent.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,planId:1,occurredAt:1});
  expect(LearningOutcome.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,planId:1});
 });
});
