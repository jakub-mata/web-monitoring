import { Bson } from "https://deno.land/x/mongo@v0.31.1/mod.ts";
import { z } from "https://deno.land/x/zod/mod.ts";

export const PingParamsSchema = z.object({
  port: z.number().int().min(1).max(65535),
  host: z.string(),
});

export const WebsiteParamsSchema = z.object({
  url: z.string().url(),
  checkStatus: z.boolean(),
  keywords: z.array(z.string()),
});

export const ProjectScanSchema = z.object({
  _id: z.string().transform((val) => new Bson.ObjectId(val)),
  userId: z.string().optional(),
  label: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
});

export const InsertProjectScanSchema = z.object({
  userId: z.string().optional(),
  label: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
});

export const MonitorScanSchema = z.discriminatedUnion("type", [
  z.object({
    _id: z.string().transform((val) => new Bson.ObjectId(val)),
    projectId: z.string().transform((val) => new Bson.ObjectId(val)),
    label: z.string(),
    periodicity: z.number(),
    type: z.literal("ping"),
    params: PingParamsSchema,
    badgeLabel: z.string(),
  }),
  z.object({
    _id: z.string().transform((val) => new Bson.ObjectId(val)),
    projectId: z.string().transform((val) => new Bson.ObjectId(val)),
    label: z.string(),
    periodicity: z.number(),
    type: z.literal("website"),
    params: WebsiteParamsSchema,
    badgeLabel: z.string(),
  }),
]);

export const InsertMonitorScanSchema = z.discriminatedUnion("type", [
  z.object({
    projectId: z.string().transform((val) => new Bson.ObjectId(val)),
    label: z.string(),
    periodicity: z.number(),
    type: z.literal("ping"),
    params: PingParamsSchema,
    badgeLabel: z.string(),
  }),
  z.object({
    projectId: z.string().transform((val) => new Bson.ObjectId(val)),
    label: z.string(),
    periodicity: z.number(),
    type: z.literal("website"),
    params: WebsiteParamsSchema,
    badgeLabel: z.string(),
  }),
]);
