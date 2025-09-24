// deno-lint-ignore-file
import { superoak } from "https://deno.land/x/superoak@5.0.0/mod.ts";
import { app } from "../src/server.ts";
import { MockMonitorModel } from "../src/models/monitorSchema.ts";
import { setupContainer } from "../src/di/setup-di.ts";

Deno.test("getMonitorsHandler_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const expected = MockMonitorModel.testMonitorSchema as any;
  expected._id = MockMonitorModel.testMonitorId;
  expected.projectId = MockMonitorModel.testMonitorSchema.projectId.toString();
  expected.createdAt = expected.createdAt.toString();
  expected.updatedAt = expected.updatedAt.toString();
  const request = await superoak(app);
  await request
    .get(
      `/projects/${MockMonitorModel.testMonitorSchema.projectId.toString()}/monitors`,
    )
    .expect(200)
    .expect([expected]);
});

Deno.test("postMonitorsHandler_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const sent: any = {
    projectId: MockMonitorModel.testMonitorSchema.projectId.toString(),
    label: "testLabel",
    periodicity: 10,
    type: "ping",
    params: {
      port: 80,
      host: "http://something",
    },
    badgeLabel: "badgeLabel",
  };
  const expected = {
    "id": MockMonitorModel.testMonitorId,
  };
  const request = await superoak(app);
  await request
    .post(
      `/projects/${MockMonitorModel.testMonitorSchema.projectId.toString()}/monitors`,
    )
    .send(sent)
    .expect(201)
    .expect(expected);
});
