// deno-lint-ignore-file
import { superoak } from "https://deno.land/x/superoak@5.0.0/mod.ts";
import { app } from "../src/server.ts";
import { MockProjectModel } from "../src/models/projectSchema.ts";
import { setupContainer } from "../src/di/setup-di.ts";

Deno.test("getOneProjectHandler_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId = MockProjectModel.testProjectId;
  const expected = MockProjectModel.testProjectSchema as any;
  expected._id = MockProjectModel.testProjectId;
  expected.createdAt = expected.createdAt.toString();
  expected.updatedAt = expected.updatedAt.toString();
  const request = await superoak(app);
  await request
    .get(`/projects/${projectId}`)
    .expect(200)
    .expect(expected);
});

Deno.test("putOneProjectHandler_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId = MockProjectModel.testProjectId;
  const sent: any = {
    _id: projectId,
    label: "testLabel",
    description: "testDescription",
    tags: ["Tag1", "Tag2"],
  };
  const request = await superoak(app);
  await request
    .put(`/projects/${projectId}`)
    .send(sent)
    .expect(200);
});

Deno.test("putOneProjectHandler_DifferentIdInPathAndBody", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId = MockProjectModel.testProjectId;
  const sent: any = {
    _id: "707f1f77bcf86cd799439011", //the first digit differs
    label: "testLabel",
    description: "testDescription",
    tags: ["Tag1", "Tag2"],
  };
  const request = await superoak(app);
  await request
    .put(`/projects/${projectId}`)
    .send(sent)
    .expect(400);
});

Deno.test("deketeOneProjectHandler_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const request = await superoak(app);
  await request
    .delete(`/projects/${MockProjectModel.testProjectId}`)
    .expect(204);
});
