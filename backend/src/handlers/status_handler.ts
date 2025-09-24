import { Request, RouterContext } from "@oak/oak";
import { createErrorResponse } from "../utils/error_handling.ts";
import { IStatusModel, StatusSchema } from "../models/statusSchema.ts";
import { resolve } from "../di/di-container.ts";

async function statusHandler(
  ctx: RouterContext<"/projects/:project_id/monitors/:monitor_id/status">,
) {
  const monitorId = ctx.params.monitor_id;
  if (monitorId === "" || monitorId === undefined) {
    console.error("Path parameters are incorrect: monitorId set as", monitorId);
    createErrorResponse(ctx.response, 400);
    return;
  }
  const query: StatusQueryParams = parseTimeQueryParams(ctx.request);
  const model: IStatusModel = await resolve("statusModel");
  try {
    const statuses: StatusSchema[] = await model.getStatus(
      monitorId,
      query.from,
      query.to,
    );
    ctx.response.status = 200;
    ctx.response.headers.set("Content-Type", "application/json");
    ctx.response.body = statuses;
  } catch (e) {
    console.error(`Error during request processing: ${e}`);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

interface StatusQueryParams {
  from: Date | null;
  to: Date | null;
}

function parseTimeQueryParams(request: Request): StatusQueryParams {
  const from: string | null = request.url.searchParams.get("from") || null;
  const to: string | null = request.url.searchParams.get("to") || null;
  let fromDate: Date | null = from === null ? null : new Date(parseInt(from));
  let toDate: Date | null = to === null ? null : new Date(parseInt(to));
  if (isNaN(fromDate?.getTime() || NaN)) {
    console.warn(
      "Failed to parse 'from' query param to the Date format, reading",
      from,
    );
    fromDate = null;
  }
  if (isNaN(toDate?.getTime() || NaN)) {
    console.warn(
      "Failed to parse 'to' query param to the Date format, reading",
      to,
    );
    toDate = null;
  }

  return {
    from: fromDate,
    to: toDate,
  };
}

export { statusHandler };
