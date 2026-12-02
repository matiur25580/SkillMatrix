import {describe,expect,it} from "vitest";
import {Credential,CredentialEvent,RoleSkillRequirement} from "../src/models/CredentialIntelligence.js";
const org="507f1f77bcf86cd799439011",employee="507f1f77bcf86cd799439012",skill="507f1f77bcf86cd799439013",user="507f1f77bcf86cd799439014",role="507f1f77bcf86cd799439015",credential="507f1f77bcf86cd799439016";
describe("credential and capability intelligence schemas",()=>{
 it("validates credential evidence digest, date and status fields",()=>{
  const good=new Credential({organizationId:org,employeeId:employee,skillId:skill,name:"Cloud certification",issuer:"Example Institute",credentialReference:"CERT-100",issuedAt:new Date("2025-01-01"),expiresAt:new Date("2027-01-01"),evidence:{fileName:"certificate.pdf",contentType:"application/pdf",sizeBytes:2048,sha256:"a".repeat(64),storageProvider:"private-vault",storageKey:"org/opaque/key"},createdBy:user});
  expect(good.validateSync()).toBeUndefined();
  const bad=new Credential({organizationId:org,employeeId:employee,skillId:skill,name:"x",issuer:"x",credentialReference:"bad",issuedAt:new Date(),evidence:{fileName:"x",contentType:"application/pdf",sizeBytes:10,sha256:"bad",storageProvider:"v",storageKey:"k"},status:"unknown"});
  expect(bad.validateSync()).toBeDefined();
 });
 it("constrains append-only credential event vocabulary and actor attribution",()=>{
  const good=new CredentialEvent({organizationId:org,credentialId:credential,type:"verified",actorId:user,occurredAt:new Date()});
  expect(good.validateSync()).toBeUndefined();
  const bad=new CredentialEvent({organizationId:org,credentialId:credential,type:"edited"});
  expect(bad.validateSync()).toBeDefined();
 });
 it("validates role-specific proficiency thresholds and criticality",()=>{
  const good=new RoleSkillRequirement({organizationId:org,jobRoleId:role,skillId:skill,minimumProficiency:4,criticality:"critical",weight:2,createdBy:user});
  expect(good.validateSync()).toBeUndefined();
  const bad=new RoleSkillRequirement({organizationId:org,jobRoleId:role,skillId:skill,minimumProficiency:8,criticality:"urgent",weight:0});
  expect(bad.validateSync()).toBeDefined();
 });
 it("defines tenant-unique credential references and role-skill mappings",()=>{
  expect(Credential.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,credentialReference:1});
  expect(CredentialEvent.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,credentialId:1,occurredAt:1});
  expect(RoleSkillRequirement.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,jobRoleId:1,skillId:1});
 });
});
