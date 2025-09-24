// deno-lint-ignore-file
import { superoak } from "https://deno.land/x/superoak@5.0.0/mod.ts";
import { setupContainer } from "../src/di/setup-di.ts";
import {
  MockProjectModel,
  ProjectSchema,
} from "../src/models/projectSchema.ts";
import { MockMonitorModel } from "../src/models/monitorSchema.ts";
import { MockStatusModel, StatusSchema } from "../src/models/statusSchema.ts";
import { app } from "../src/server.ts";
import { createBadgeURL } from "../src/handlers/badge_handler.ts";

Deno.test("getAllProjectsAllInfo_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();

  const query = {
    query: `
            query { 
                projects {
                    identifier
                    label
                    description
                    monitors {
                        identifier
                        periodicity
                        label
                        type
                        host
                        url
                        badgeUrl
                    }
                }
            }   
        `,
  };
  const project = MockProjectModel.testProjectSchema as any;
  const monitor = MockMonitorModel.testMonitorSchema as any;
  const badgeUrl: string = createBadgeURL(
    monitor.badgeLabel,
    MockStatusModel.testStatusSchema,
  );
  const expected = {
    identifier: project._id.toString(),
    label: project.label,
    description: project.description,
    monitors: [
      {
        identifier: monitor._id.toString(),
        periodicity: monitor.periodicity || null,
        label: monitor.label,
        type: monitor.type,
        host: monitor.params.host || null,
        url: monitor.params.url || null,
        badgeUrl: badgeUrl,
      },
    ],
  };
  const request = await superoak(app);
  await request
    .post("/graphql")
    .send(query)
    .expect(200)
    .expect({ data: { projects: [expected] } });
});

Deno.test("getProjectsLabels_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();

  const query = {
    query: `
            query { 
                projects {
                    label
                }
            }   
        `,
  };
  const project: ProjectSchema = MockProjectModel.testProjectSchema;
  const expected = {
    projects: [
      {
        label: project.label,
      },
    ],
  };
  const request = await superoak(app);
  await request
    .post("/graphql")
    .send(query)
    .expect(200)
    .expect({ data: expected });
});

Deno.test("getProjectsMonitorsNoPeriodicity_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();

  const query = {
    query: `
            query { 
                projects {
                    monitors {
                        identifier
                        label
                        type
                        host
                        url
                        badgeUrl
                    }
                }
            }   
        `,
  };
  const monitor = MockMonitorModel.testMonitorSchema as any;
  const badgeUrl: string = createBadgeURL(
    monitor.badgeLabel,
    MockStatusModel.testStatusSchema,
  );
  const expected = {
    projects: [
      {
        monitors: [{
          identifier: monitor._id.toString(),
          label: monitor.label,
          type: monitor.type,
          host: monitor.params.host || null,
          url: monitor.params.url || null,
          badgeUrl: badgeUrl,
        }],
      },
    ],
  };
  const request = await superoak(app);
  await request
    .post("/graphql")
    .send(query)
    .expect(200)
    .expect({ data: expected });
});

Deno.test("getStatusFull_ValidRequest", async () => {
  Deno.env.set("PRODUCTION", "false");
  setupContainer();

  const query = {
    query: `
            query { 
                status(
                    monitorIdentifier: "monitor-123",
                    from: 1723161600,
                    to: 1723162600
                ) {
                    date
                    ok
                    responseTime
                }
            }   
        `,
  };
  const testStatus: StatusSchema = MockStatusModel.testStatusSchema;
  const expected = {
    status: [
      {
        date: testStatus.date.toISOString(),
        ok: testStatus.ok,
        responseTime: testStatus.response_time,
      },
    ],
  };
  const request = await superoak(app);
  await request
    .post("/graphql")
    .send(query)
    .expect(200)
    .expect({ data: expected });
});
