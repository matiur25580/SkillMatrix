import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app.js";

describe("HTTP application", () => {
  it("exposes a health endpoint", async () => {
    const response = await request(createApp()).get("/health");
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: "ok", service: "skillmatrix-api" });
  });

  it("returns a consistent not-found response", async () => {
    const response = await request(createApp()).get("/missing");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
