import {describe,expect,it,vi} from "vitest";
import express from "express";
import request from "supertest";
vi.mock("../src/middleware/auth.js",()=>({requireAuth:(req:any,_res:any,next:any)=>{req.actor={id:"507f1f77bcf86cd799439011"};next();}}));
vi.mock("../src/middleware/organizationAccess.js",()=>({requireOrganizationPermission:()=> (req:any,_res:any,next:any)=>{req.actor={id:"507f1f77bcf86cd799439011"};next();}}));
import learningDevelopmentRoutes from "../src/routes/learningDevelopment.js";
import {errorHandler} from "../src/middleware/errors.js";
const app=express();app.use("/api/v1/organizations/:organizationId/workforce",learningDevelopmentRoutes);app.use(errorHandler);
describe("learning impact reporting boundaries",()=>{
 it("rejects an inverted reporting period",async()=>{
  const response=await request(app).get("/api/v1/organizations/507f1f77bcf86cd799439012/workforce/learning-impact?from=2027-03-01T00:00:00.000Z&to=2027-02-01T00:00:00.000Z");
  expect(response.status).toBe(400);
 });
 it("rejects reporting windows longer than 366 days",async()=>{
  const response=await request(app).get("/api/v1/organizations/507f1f77bcf86cd799439012/workforce/learning-impact?from=2026-01-01T00:00:00.000Z&to=2027-02-01T00:00:00.000Z");
  expect(response.status).toBe(400);
 });
});
