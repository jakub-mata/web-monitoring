import { RouterContext } from "jsr:@oak/oak";
import { createErrorResponse } from "../utils/error_handling.ts";
import {
  IMonitorModel,
  InsertMonitor,
  MonitorSchema,
} from "../models/monitorSchema.ts";
import { resolve } from "../di/di-container.ts";
import { InsertMonitorScanSchema } from "../utils/validation.ts";

async function getMonitorsHandler(
  ctx: RouterContext<"/projects/:project_id/monitors">,
) {
  const projectId: string = ctx.params.project_id;
  if (projectId === undefined || projectId === "") {
    console.error(
      `Invalid path parameter ${projectId} for projectId in /projects/:project_id/monitors`,
    );
    createErrorResponse(ctx.response, 400);
    return;
  }

  const model: IMonitorModel = await resolve("monitorModel");
  try {
    const monitors: MonitorSchema[] = await model.getAllMonitors(projectId);
    ctx.response.status = 200;
    ctx.response.headers.set("Content-Type", "application/json");
    ctx.response.body = monitors;
  } catch (e) {
    console.error(`Error during request processing: ${e}`);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

async function postMonitorsHandler(
  ctx: RouterContext<"/projects/:project_id/monitors">,
) {
  const projectId: string = ctx.params.project_id;
  if (projectId === undefined || projectId === "") {
    console.error(
      `Invalid path parameter ${projectId} for projectId in /projects/:project_id/monitors`,
    );
    createErrorResponse(ctx.response, 400);
    return;
  }

  const data = await ctx.request.body.json();
  const result = InsertMonitorScanSchema.safeParse(data);
  if (!result.success) {
    console.error("Failed to parse monitor in request body");
    createErrorResponse(ctx.response, 400);
    return;
  }
  const newMonitor: InsertMonitor = result.data;
  const model: IMonitorModel = await resolve("monitorModel");
  try {
    const id: string = await model.postOneMonitor(newMonitor);
    ctx.response.status = 201;
    ctx.response.headers.set("Content-Type", "application/json");
    ctx.response.body = {
      "id": id,
    };
  } catch (e) {
    console.error(`Error during request processing: ${e}`);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

export { getMonitorsHandler, postMonitorsHandler };
