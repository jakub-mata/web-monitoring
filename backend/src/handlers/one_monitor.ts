import { RouterContext } from "jsr:@oak/oak";
import { createErrorResponse } from "../utils/error_handling.ts";
import { IMonitorModel, MonitorSchema } from "../models/monitorSchema.ts";
import { resolve } from "../di/di-container.ts";
import { MonitorScanSchema } from "../utils/validation.ts";

async function getOneMonitorHandler(
  ctx: RouterContext<"/projects/:project_id/monitors/:monitor_id">,
) {
  const projectId = ctx.params.project_id;
  const monitorId = ctx.params.monitor_id;
  if (
    projectId === "" || monitorId === "" || projectId === undefined ||
    monitorId === undefined
  ) {
    console.error("Invalid path arguments.");
    createErrorResponse(ctx.response, 400);
    return;
  }
  const model: IMonitorModel = await resolve("monitorModel");
  try {
    const monitor: MonitorSchema | undefined = await model.getOneMonitor(
      monitorId,
    );
    if (monitor === undefined || monitor === null) {
      console.error("No monitor found under id", monitorId);
      createErrorResponse(ctx.response, 404);
      return;
    }
    ctx.response.status = 200;
    ctx.response.headers.set("Content-Type", "application/json");
    ctx.response.body = monitor;
  } catch (e) {
    console.error("Error during request processing:", e);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

async function putOneMonitorHandler(
  ctx: RouterContext<"/projects/:project_id/monitors/:monitor_id">,
) {
  const projectId = ctx.params.project_id;
  const monitorId = ctx.params.monitor_id;
  if (
    projectId === "" || monitorId === "" || projectId === undefined ||
    monitorId === undefined
  ) {
    console.error("Invalid path arguments.");
    createErrorResponse(ctx.response, 400);
    return;
  }
  const data = await ctx.request.body.json();
  const result = MonitorScanSchema.safeParse(data);
  if (!result.success) {
    console.error("Failed to validate monitor in request body");
    createErrorResponse(ctx.response, 400);
    return;
  }
  const putMonitor: MonitorSchema = result.data;
  if (
    putMonitor._id.toString() != monitorId ||
    putMonitor.projectId.toString() != projectId
  ) {
    console.error(
      "Path and body information differs (monitorId or projectId).",
    );
    createErrorResponse(ctx.response, 400);
    return;
  }

  const model: IMonitorModel = await resolve("monitorModel");
  try {
    const found: boolean = await model.putOneMonitor(putMonitor);
    if (!found) {
      console.error(
        `Monitor with id ${monitorId} and project_id ${projectId} not found`,
      );
      createErrorResponse(ctx.response, 404);
      return;
    }
    ctx.response.status = 200;
  } catch (e) {
    console.error(`Error during request processing: ${e}`);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

async function deleteOneMonitorHandler(
  ctx: RouterContext<"/projects/:project_id/monitors/:monitor_id">,
) {
  const projectId = ctx.params.project_id;
  const monitorId = ctx.params.monitor_id;
  if (
    projectId === "" || monitorId === "" || projectId === undefined ||
    monitorId === undefined
  ) {
    console.error("Invalid path arguments.");
    createErrorResponse(ctx.response, 400);
    return;
  }

  const model: IMonitorModel = await resolve("monitorModel");
  try {
    const found: boolean = await model.deleteOneMonitor(monitorId);
    if (!found) {
      console.error("Monitor with id", monitorId, "not found");
      createErrorResponse(ctx.response, 404);
      return;
    }
    ctx.response.status = 204;
  } catch (e) {
    console.error(`Error during request processing: ${e}`);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

export { deleteOneMonitorHandler, getOneMonitorHandler, putOneMonitorHandler };
