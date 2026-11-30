import {describe,expect,it} from "vitest";
import request from "supertest";
import {createApp} from "./app.js";
describe("HTTP application",()=>{
 it("exposes a health endpoint",async()=>{const r=await request(createApp()).get("/health");expect(r.status).toBe(200);expect(r.body).toMatchObject({status:"ok",service:"skillmatrix-api"});});
 it("returns a consistent not-found response",async()=>{const r=await request(createApp()).get("/missing");expect(r.status).toBe(404);expect(r.body.error.code).toBe("NOT_FOUND");});
 it("rejects a cross-origin state-changing request",async()=>{const r=await request(createApp()).post("/api/v1/auth/logout").set("Origin","https://attacker.example");expect(r.status).toBe(403);});
 it("requires an access token for the current-user endpoint",async()=>{const r=await request(createApp()).get("/api/v1/auth/me");expect(r.status).toBe(401);});
});
