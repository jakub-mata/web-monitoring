import { Router } from "jsr:@oak/oak/router";
import {
  getProjectsHandler,
  postProjectsHandler,
} from "./handlers/projects.ts";
import {
  deleteOneProjectHandler,
  getOneProjectHandler,
  putOneProjectHandler,
} from "./handlers/one_project.ts";
import {
  getMonitorsHandler,
  postMonitorsHandler,
} from "./handlers/monitors.ts";
import {
  deleteOneMonitorHandler,
  getOneMonitorHandler,
  putOneMonitorHandler,
} from "./handlers/one_monitor.ts";
import { isHttpError } from "jsr:@oak/commons@^1.0/http_errors";
import { statusHandler } from "./handlers/status_handler.ts";
import { GQLHandler } from "./handlers/gql_handler.ts";
import { badgeHandler } from "./handlers/badge_handler.ts";

const router = new Router();
// Error middleware
router.use(async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    console.error(
      `Found an error when processing a request ${ctx.request.method}:${ctx.request.url}.
            Error: ${(err instanceof Error ? err.message : String(err))}`,
    );
    if (isHttpError(err)) {
      ctx.response.status = err.status;
    } else {
      ctx.response.status = 500;
    }
    ctx.response.body = {
      error: (err instanceof Error ? err.message : String(err)),
    };
    ctx.response.type = "json";
  }
});
// Logger middleware
router.use(async (ctx, next) => {
  const start = performance.now();
  console.log(`Received ${ctx.request.method}: ${ctx.request.url}`);
  await next();
  const end = performance.now();
  console.log(`Request processed in: ${end - start}ms`);
});

// Default
router.get("/", (ctx) => {
  ctx.response.body = `<!DOCTYPE html>
    <html>
      <head><title>Hello oak!</title><head>
      <body>
        <h1>You've reached the main API endpoint!</h1>
      </body>
    </html>
  `;
});

// GraphQL endpoint
router.all("/graphql", GQLHandler);

// Projects
router.get("/projects", getProjectsHandler)
  .post("/projects", postProjectsHandler);
router.get("/projects/:project_id", getOneProjectHandler)
  .put("/projects/:project_id", putOneProjectHandler)
  .delete("/projects/:project_id", deleteOneProjectHandler);
// Monitors
router.get("/projects/:project_id/monitors", getMonitorsHandler)
  .post("/projects/:project_id/monitors", postMonitorsHandler);
router.get("/projects/:project_id/monitors/:monitor_id", getOneMonitorHandler)
  .put("/projects/:project_id/monitors/:monitor_id", putOneMonitorHandler)
  .delete(
    "/projects/:project_id/monitors/:monitor_id",
    deleteOneMonitorHandler,
  );
// Statuses
router.get("/projects/:project_id/monitors/:monitor_id/status", statusHandler);
// Badge
router.get("/projects/:project_id/monitors/:monitor_id/badge", badgeHandler);

export default router;
