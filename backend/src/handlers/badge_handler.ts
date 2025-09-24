import { RouterContext } from "@oak/oak";
import { IStatusModel, StatusSchema } from "../models/statusSchema.ts";
import { resolve } from "../di/di-container.ts";
import { IMonitorModel, MonitorSchema } from "../models/monitorSchema.ts";
import { createErrorResponse } from "../utils/error_handling.ts";

export async function badgeHandler(
  ctx: RouterContext<"/projects/:project_id/monitors/:monitor_id/badge">,
) {
  const monitorId: string = ctx.params.monitor_id;
  const statusModel: IStatusModel = await resolve<IStatusModel>("statusModel");
  const monitorModel: IMonitorModel = await resolve<IMonitorModel>(
    "monitorModel",
  );
  try {
    const lastStatus: StatusSchema | undefined = await statusModel.getLast(
      monitorId,
    );
    const monitor: MonitorSchema | undefined = await monitorModel.getOneMonitor(
      monitorId,
    );
    if (monitor === undefined) {
      console.error(`Failed to fetch monitor by its id: ${monitorId}`);
      createErrorResponse(
        ctx.response,
        400,
        "could not find monitor by its id",
      );
      return;
    }
    const badgeURL = createBadgeURL(monitor.badgeLabel, lastStatus);
    ctx.response.status = 200;
    ctx.response.headers.set("Content-Type", "application/json");
    ctx.response.body = {
      "badgeUrl": badgeURL,
    };
  } catch (e) {
    console.error("Error during request processing:", e);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

export const createBadgeURL = (
  badgeLabel: string,
  lastStatus: StatusSchema | undefined,
): string => {
  if (lastStatus === undefined) {
    return createEmptyBadge();
  }
  badgeLabel = badgeLabel.replaceAll("_", "__").replaceAll(" ", "_").replaceAll(
    "-",
    "--",
  );
  const message: string = lastStatus.ok ? "up" : "down";
  const color: string = lastStatus.ok ? "green" : "red";
  return buildBadgeString(message, color, badgeLabel);
};

const createEmptyBadge = (): string => {
  const message: string = "None yet";
  const color: string = "yellow";
  return buildBadgeString(message, color);
};

const buildBadgeString = (
  message: string,
  color: string,
  label: string | null = null,
): string => {
  const joined: string = label === null
    ? [message, color].join("-")
    : [label, message, color].join("-");
  return [getBaseBadgeURL(), joined].join("/");
};

const getBaseBadgeURL = (): string => "https://img.shields.io/badge";
