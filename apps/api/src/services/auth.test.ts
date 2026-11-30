import {describe,expect,it} from "vitest";
import {hashPassword,verifyPassword,signAccessToken,verifyAccessToken,hashRefreshToken} from "./auth.js";
describe("identity security primitives",()=>{
 it("hashes passwords and verifies only the matching password",async()=>{
  const hash=await hashPassword("a-long-test-password-123");
  expect(hash).not.toBe("a-long-test-password-123");
  expect(await verifyPassword("a-long-test-password-123",hash)).toBe(true);
  expect(await verifyPassword("wrong-password",hash)).toBe(false);
 });
 it("signs access tokens with validated identity claims",()=>{
  const token=signAccessToken("507f1f77bcf86cd799439011","person@example.com");
  const payload=verifyAccessToken(token);
  expect(payload.sub).toBe("507f1f77bcf86cd799439011");
  expect(payload.email).toBe("person@example.com");
 });
 it("stores refresh token digests rather than raw token values",()=>{
  const digest=hashRefreshToken("opaque-refresh-token");
  expect(digest).not.toBe("opaque-refresh-token");
  expect(digest).toHaveLength(64);
 });
});
