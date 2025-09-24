// deno-lint-ignore-file
import { superoak } from "https://deno.land/x/superoak@5.0.0/mod.ts";
import { app } from "../src/server.ts";
import {
  InsertProject,
  MockProjectModel,
} from "../src/models/projectSchema.ts";
import { setupContainer } from "../src/di/setup-di.ts";

Deno.test("getProjectsHandler_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const expected = MockProjectModel.testProjectSchema as any;
  expected._id = MockProjectModel.testProjectId;
  expected.createdAt = expected.createdAt.toString();
  expected.updatedAt = expected.updatedAt.toString();
  const request = await superoak(app);
  await request
    .get("/projects")
    .expect(200)
    .expect([expected]);
});

Deno.test("postProjectsHandler_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const sent: InsertProject = {
    label: "testLabel",
    description: "testDescription",
    tags: ["tag1", "tag2"],
  };
  const expected = {
    "id": MockProjectModel.testProjectId,
  };
  const request = await superoak(app);
  await request
    .post("/projects")
    .send(sent)
    .expect(201)
    .expect(expected);
});
