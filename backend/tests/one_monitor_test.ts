// deno-lint-ignore-file
import { superoak } from "https://deno.land/x/superoak@5.0.0/mod.ts";
import { app } from "../src/server.ts";
import {
  MockMonitorModel,
  MonitorSchema,
} from "../src/models/monitorSchema.ts";
import { setupContainer } from "../src/di/setup-di.ts";
import { MockProjectModel } from "../src/models/projectSchema.ts";
import { Bson } from "https://deno.land/x/mongo@v0.31.1/mod.ts";
Deno.test("getOneProjectHandler_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId = MockProjectModel.testProjectId;
  const monitorId = MockMonitorModel.testMonitorId;
  const expected = MockMonitorModel.testMonitorSchema as any;
  expected._id = monitorId;
  expected.projectId = expected.projectId.toString();
  expected.createdAt = expected.createdAt.toString();
  expected.updatedAt = expected.updatedAt.toString();
  const request = await superoak(app);
  await request
    .get(`/projects/${projectId}/monitors/${monitorId}`)
    .expect(200)
    .expect(expected);
});

Deno.test("putOneProjectHandler_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId = MockProjectModel.testProjectId;
  const monitorId = MockMonitorModel.testMonitorId;
  const sent: MonitorSchema = {
    _id: new Bson.ObjectId(monitorId),
    projectId: new Bson.ObjectId(projectId),
    label: "testLabel",
    periodicity: 10,
    type: "ping",
    params: {
      port: 80,
      host: "http://something",
    },
    badgeLabel: "BadgeLabel",
  };
  const request = await superoak(app);
  await request
    .put(`/projects/${projectId}/monitors/${monitorId}`)
    .send(sent)
    .expect(200);
});

Deno.test("putOneProjectHandler_DifferentIdInBodyAndPath", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId = MockProjectModel.testProjectId;
  const monitorId = MockMonitorModel.testMonitorId;
  const sent: any = {
    _id: "807f1f77bcf86cd799439011", // the first digit differs
    projectId: projectId,
    label: "testLabel",
    periodicity: 10,
    type: "Ping",
    params: {
      port: 80,
      host: "http://something",
    },
    badgeLabel: "BadgeLabel",
  };
  const request = await superoak(app);
  await request
    .put(`/projects/${projectId}/monitors/${monitorId}`)
    .send(sent)
    .expect(400);
});

Deno.test("deleteOneProjectHandler_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId = MockProjectModel.testProjectId;
  const monitorId = MockMonitorModel.testMonitorId;
  const request = await superoak(app);
  await request
    .delete(`/projects/${projectId}/monitors/${monitorId}`)
    .expect(204);
});
