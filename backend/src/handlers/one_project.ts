import type { RouterContext } from "jsr:@oak/oak";
import { createErrorResponse } from "../utils/error_handling.ts";
import { IProjectModel, ProjectSchema } from "../models/projectSchema.ts";
import { resolve } from "../di/di-container.ts";
import { ProjectScanSchema } from "../utils/validation.ts";

async function getOneProjectHandler(
  ctx: RouterContext<"/projects/:project_id">,
) {
  const projectId: string = ctx.params.project_id;
  if (projectId === "" || projectId === undefined) {
    console.error(
      `Invalid path parameter ${projectId} for projectId in /projects/:project_id`,
    );
    createErrorResponse(ctx.response, 400);
    return;
  }
  const model: IProjectModel = await resolve("projectModel");
  try {
    const project: ProjectSchema | undefined = await model.getOneProject(
      projectId,
    );
    if (project === undefined || project === null) {
      console.error(`Project not found by projectId ${projectId}.`);
      createErrorResponse(ctx.response, 404);
      return;
    }
    ctx.response.status = 200;
    ctx.response.headers.set("Content-Type", "application/json");
    ctx.response.body = project;
  } catch (e) {
    console.error("Error during request processing:", e);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

async function putOneProjectHandler(
  ctx: RouterContext<"/projects/:project_id">,
) {
  const projectId: string = ctx.params.project_id;
  if (projectId === "" || projectId === undefined) {
    console.error(
      `Invalid path parameter ${projectId} for projectId in /projects/:project_id`,
    );
    createErrorResponse(ctx.response, 400);
    return;
  }

  // Transform and validate body containing ProjectSchema
  const data = await ctx.request.body.json();
  const result = ProjectScanSchema.safeParse(data);

  if (!result.success) {
    console.error("Failed to parse project type in PUT body.");
    createErrorResponse(ctx.response, 400);
    return;
  }
  const putProject: ProjectSchema = result.data;
  if (projectId != putProject._id.toString()) {
    console.error("Path and body projectId value do not match");
    createErrorResponse(ctx.response, 400);
    return;
  }

  const model: IProjectModel = await resolve("projectModel");
  try {
    const found: boolean = await model.putOneProject(putProject);
    if (!found) {
      console.error(`Request doc with id ${data._id} not found.`);
      createErrorResponse(ctx.response, 404);
      return;
    }
    ctx.response.status = 200;
  } catch (e) {
    console.error("Error during request processing:", e);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

async function deleteOneProjectHandler(
  ctx: RouterContext<"/projects/:project_id">,
) {
  const projectId: string = ctx.params.project_id;
  if (projectId === "" || projectId === undefined) {
    console.error(
      `Invalid path parameter ${projectId} for projectId in /projects/:project_id`,
    );
    createErrorResponse(ctx.response, 400);
    return;
  }

  const model: IProjectModel = await resolve("projectModel");
  try {
    const found: boolean = await model.deleteOneProject(projectId);
    if (!found) {
      console.error(`Project to delete with id ${projectId} not found`);
      createErrorResponse(ctx.response, 404);
      return;
    }
    ctx.response.status = 204;
  } catch (e) {
    console.error("Error during request processing:", e);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

export { deleteOneProjectHandler, getOneProjectHandler, putOneProjectHandler };
