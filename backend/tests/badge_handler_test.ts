import { superoak } from "https://deno.land/x/superoak@5.0.0/mod.ts";
import { app } from "../src/server.ts";
import { MockMonitorModel } from "../src/models/monitorSchema.ts";
import { setupContainer } from "../src/di/setup-di.ts";
import { MockProjectModel } from "../src/models/projectSchema.ts";
import { createBadgeURL } from "../src/handlers/badge_handler.ts";
import { MockStatusModel } from "../src/models/statusSchema.ts";

Deno.test("getOneProjectHandler_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();
  const projectId = MockProjectModel.testProjectId;
  const monitorId = MockMonitorModel.testMonitorId;
  const expected = {
    badgeUrl: createBadgeURL(
      MockMonitorModel.testMonitorSchema.badgeLabel,
      MockStatusModel.testStatusSchema,
    ),
  };
  const request = await superoak(app);
  await request
    .get(`/projects/${projectId}/monitors/${monitorId}/badge`)
    .expect(200)
    .expect(expected);
});
