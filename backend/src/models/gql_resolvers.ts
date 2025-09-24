import { resolve } from "../di/di-container.ts";
import { IStatusModel, StatusSchema } from "./statusSchema.ts";
import { ProjectModel, ProjectSchema } from "./projectSchema.ts";
import { IMonitorModel, MonitorSchema } from "./monitorSchema.ts";
import { createBadgeURL } from "../handlers/badge_handler.ts";

export const resolvers = {
  Query: {
    projects: async () => {
      const projects: ProjectSchema[] =
        await (await resolve<ProjectModel>("projectModel")).getProjects();
      const transformed = await Promise.all(
        projects.map((p) => transformProjectSchemaToQL(p)),
      );
      return transformed;
    },
    status: async (
      _: unknown,
      args: { monitorIdentifier: string; from: number; to: number },
    ) => {
      if (args.to < args.from || args.from < 0 || args.to < 0) {
        return [];
      }
      const fromDate: Date = new Date(args.from);
      const toDate: Date = new Date(args.to);
      const statuses: StatusSchema[] =
        await (await resolve<IStatusModel>("statusModel")).getStatus(
          args.monitorIdentifier,
          fromDate,
          toDate,
        );
      return Promise.all(
        statuses.map((s) => transformStatusSchemaToQL(s)),
      );
    },
  },
};

// Projects resolver helpers

const transformProjectSchemaToQL = async (
  project: ProjectSchema,
  mModel: IMonitorModel | null = null,
) => {
  mModel = mModel ?? await resolve<IMonitorModel>("monitorModel");
  const monitors: object[] = [];
  for (const m of await mModel.getAllMonitors(project._id.toString())) {
    const lastStatus: StatusSchema | undefined =
      await (await resolve<IStatusModel>("statusModel")).getLast(
        m._id.toString(),
      );
    const badgeUrl: string = lastStatus === undefined
      ? "unknown"
      : createBadgeURL(m.badgeLabel, lastStatus);
    monitors.push(transformMonitorSchemaToQL(m, badgeUrl));
  }
  return {
    identifier: project._id.toString(),
    label: project.label,
    description: project.description,
    monitors: monitors,
  };
};

const transformMonitorSchemaToQL = (
  monitor: MonitorSchema,
  badgeUrl: string,
) => {
  // deno-lint-ignore no-explicit-any
  const host: string | undefined = (monitor as any).params.host;
  // deno-lint-ignore no-explicit-any
  const url: string | undefined = (monitor as any).params.url;
  return {
    identifier: monitor._id.toString(),
    periodicity: monitor.periodicity,
    label: monitor.label,
    type: monitor.type,
    host: host,
    url: url,
    badgeUrl: badgeUrl,
  };
};

// Status resolver helpers

const transformStatusSchemaToQL = (status: StatusSchema) => {
  return {
    date: status.date.toISOString(),
    ok: status.ok,
    responseTime: status.response_time,
  };
};
