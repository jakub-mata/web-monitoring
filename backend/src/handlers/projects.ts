import { RouterContext } from "jsr:@oak/oak";
import { resolve } from "../di/di-container.ts";
import {
  InsertProject,
  IProjectModel,
  ProjectSchema,
} from "../models/projectSchema.ts";
import { createErrorResponse } from "../utils/error_handling.ts";
import { InsertProjectScanSchema } from "../utils/validation.ts";

async function getProjectsHandler(ctx: RouterContext<"/projects">) {
  // Fetch all projects
  const model: IProjectModel = await resolve("projectModel");
  try {
    const projects: ProjectSchema[] = await model.getProjects();
    // Fill response
    ctx.response.status = 200;
    ctx.response.headers.set("Content-Type", "application/json");
    ctx.response.body = projects;
  } catch (e) {
    console.error("Error during request processing:", e);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

async function postProjectsHandler(ctx: RouterContext<"/projects">) {
  // Create a new project
  if (!ctx.request.hasBody) {
    console.error("POST request has no body.");
    createErrorResponse(ctx.response, 400);
    return;
  }

  // Transform and validate body containing InsertProjectSchema
  const data = await ctx.request.body.json();
  const result = InsertProjectScanSchema.safeParse(data);
  if (!result.success) {
    console.error("Failed to parse project type in POST body.");
    createErrorResponse(ctx.response, 400);
    return;
  }
  const newProject: InsertProject = result.data;
  const model: IProjectModel = await resolve("projectModel");
  try {
    const id: string = await model.postOneProject(newProject);
    ctx.response.status = 201;
    ctx.response.headers.set("Content-Type", "application/json");
    ctx.response.body = {
      "id": id,
    };
  } catch (e) {
    console.error("Error during request processing:", e);
    createErrorResponse(ctx.response, 500);
    return;
  }
}

export { getProjectsHandler, postProjectsHandler };
