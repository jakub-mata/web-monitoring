// deno-lint-ignore-file
import { superoak } from "https://deno.land/x/superoak@5.0.0/mod.ts";
import { app } from "../src/server.ts";
import { setupContainer } from "../src/di/setup-di.ts";
import { MockProjectModel } from "../src/models/projectSchema.ts";
import { MockStatusModel } from "../src/models/statusSchema.ts";

Deno.test("getSchema_ValidRequest_NoQuery", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId: string = MockProjectModel.testProjectId;
  const monitorId: string = MockStatusModel.testStatusSchema.monitor_id
    .toString();
  const expected = MockStatusModel.testStatusSchema as any;
  expected.monitor_id = monitorId;
  expected.date = expected.date.toString();
  expected.ok = expected.ok.toString();
  expected.response_time = expected.response_time.toString();

  const request = await superoak(app);
  await request
    .get(`/projects/${projectId}/monitors/${monitorId}/status`)
    .expect(200)
    .expect([expected]);
});

Deno.test("getSchema_ValidRequest_FromQuery", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId: string = MockProjectModel.testProjectId;
  const monitorId: string = MockStatusModel.testStatusSchema.monitor_id
    .toString();
  const expected = MockStatusModel.testStatusSchema as any;
  expected.monitor_id = monitorId;
  expected.date = expected.date.toString();
  expected.ok = expected.ok.toString();
  expected.response_time = expected.response_time.toString();

  const request = await superoak(app);
  await request
    .get(`/projects/${projectId}/monitors/${monitorId}/status?from=123`)
    .expect(200)
    .expect([expected]);
});

Deno.test("getSchema_ValidRequest_ToQuery", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId: string = MockProjectModel.testProjectId;
  const monitorId: string = MockStatusModel.testStatusSchema.monitor_id
    .toString();
  const expected = MockStatusModel.testStatusSchema as any;
  expected.monitor_id = monitorId;
  expected.date = expected.date.toString();
  expected.ok = expected.ok.toString();
  expected.response_time = expected.response_time.toString();

  const request = await superoak(app);
  await request
    .get(`/projects/${projectId}/monitors/${monitorId}/status?to=1234`)
    .expect(200)
    .expect([expected]);
});

Deno.test("getSchema_ValidRequest_FromAndToQuery", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId: string = MockProjectModel.testProjectId;
  const monitorId: string = MockStatusModel.testStatusSchema.monitor_id
    .toString();
  const expected = MockStatusModel.testStatusSchema as any;
  expected.monitor_id = monitorId;
  expected.date = expected.date.toString();
  expected.ok = expected.ok.toString();
  expected.response_time = expected.response_time.toString();

  const request = await superoak(app);
  await request
    .get(`/projects/${projectId}/monitors/${monitorId}/status?from=123&to=1234`)
    .expect(200)
    .expect([expected]);
});
