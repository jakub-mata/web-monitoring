import z from "https://deno.land/x/zod@v3.25/mod.ts";
import { DBConnection } from "../db/db_conn.ts";
import {
  Bson,
  Collection,
  Database,
} from "https://deno.land/x/mongo@v0.31.1/mod.ts";
import { PingParamsSchema, WebsiteParamsSchema } from "../utils/validation.ts";
import { StatusSchema } from "./statusSchema.ts";

export interface IMonitorModel {
  getMonitors(): Promise<MonitorSchema[]>;
  getOneMonitor(id: string): Promise<MonitorSchema | undefined>;
  getAllMonitors(project_id: string): Promise<MonitorSchema[]>;
  postOneMonitor(toInsert: InsertMonitor): Promise<string>;
  putOneMonitor(monitor: MonitorSchema): Promise<boolean>;
  deleteOneMonitor(id: string): Promise<boolean>;
}

class MonitorModel implements IMonitorModel {
  private db: Database;

  constructor(dbConn: DBConnection) {
    this.db = dbConn.getDB();
  }

  async getMonitors(): Promise<MonitorSchema[]> {
    const collection: Collection<MonitorSchema> = this.getCollection();
    return await collection.find().toArray();
  }

  async getOneMonitor(id: string): Promise<MonitorSchema | undefined> {
    const projection = {
      _id: new Bson.ObjectId(id),
    };
    const collection: Collection<MonitorSchema> = this.getCollection();
    return await collection.findOne(projection);
  }

  async getAllMonitors(project_id: string): Promise<MonitorSchema[]> {
    const filter = {
      projectId: new Bson.ObjectId(project_id),
    };
    const collection: Collection<MonitorSchema> = this.getCollection();
    return await collection.find(filter).toArray();
  }

  async postOneMonitor(toInsert: InsertMonitor): Promise<string> {
    const now = new Date();
    toInsert.createdAt = now;
    toInsert.updatedAt = now;
    const collection: Collection<MonitorSchema> = this.getCollection();
    return (await collection.insertOne(toInsert)).toString();
  }

  async putOneMonitor(monitor: MonitorSchema): Promise<boolean> {
    const filter = {
      _id: monitor._id,
    };
    const update = {
      $set: {
        label: monitor.label,
        periodicity: monitor.periodicity,
        type: monitor.type,
        params: monitor.params,
        badgeLabel: monitor.badgeLabel,
        updatedAt: new Date(),
      },
    };
    const collection: Collection<MonitorSchema> = this.getCollection();
    const doc = await collection.updateOne(filter, update);
    if (doc.upsertedCount > 0) {
      throw new Error("DB upserted a doc meant for updating");
    }
    return doc.modifiedCount > 0;
  }

  async deleteOneMonitor(id: string): Promise<boolean> {
    this.deleteRelatedStatuses(id);
    const filter = {
      _id: new Bson.ObjectId(id),
    };
    const collection: Collection<MonitorSchema> = this.getCollection();
    return await collection.deleteOne(filter) > 0;
  }

  private async deleteRelatedStatuses(id: string): Promise<void> {
    const filter = {
      monitor_id: new Bson.ObjectId(id),
    };
    const collection: Collection<StatusSchema> = this.getStatusCollection();
    await collection.deleteMany(filter);
    return;
  }

  private getCollection(): Collection<MonitorSchema> {
    return this.db.collection<MonitorSchema>("monitors");
  }

  private getStatusCollection(): Collection<StatusSchema> {
    return this.db.collection<StatusSchema>("statuses");
  }
}

class MockMonitorModel implements IMonitorModel {
  public static testMonitorId = "607f1f77bcf86cd799439011";
  public static testMonitorSchema: MonitorSchema = {
    _id: new Bson.ObjectId(MockMonitorModel.testMonitorId),
    projectId: new Bson.ObjectId("707f1f77bcf86cd799439011"),
    label: "testlabel",
    periodicity: 10,
    type: "ping",
    params: {
      port: 80,
      host: "http://something",
    },
    badgeLabel: "badgeLabel",
    createdAt: new Date("2025-08-05T18:24:42.914Z"),
    updatedAt: new Date("2025-08-05T18:24:42.914Z"),
  };
  async getMonitors(): Promise<MonitorSchema[]> {
    return await new Promise((resolve) => {
      resolve([MockMonitorModel.testMonitorSchema]);
    });
  }
  async getOneMonitor(_id: string): Promise<MonitorSchema | undefined> {
    return await new Promise((resolve) => {
      resolve(MockMonitorModel.testMonitorSchema);
    });
  }
  async getAllMonitors(_project_id: string): Promise<MonitorSchema[]> {
    return await new Promise((resolve) => {
      resolve([MockMonitorModel.testMonitorSchema]);
    });
  }
  async postOneMonitor(_toInsert: InsertMonitor): Promise<string> {
    return await new Promise((resolve) =>
      resolve(MockMonitorModel.testMonitorId)
    );
  }
  async putOneMonitor(_monitor: MonitorSchema): Promise<boolean> {
    return await new Promise((resolve) => resolve(true));
  }
  async deleteOneMonitor(_id: string): Promise<boolean> {
    return await new Promise((resolve) => resolve(true));
  }
}

export interface MonitorSchema {
  _id: Bson.ObjectId;
  projectId: Bson.ObjectId;
  label: string;
  periodicity: number;
  type: string;
  badgeLabel: string;
  params: PingParams | WebsiteParams;
  createdAt?: Date;
  updatedAt?: Date;
}

export type PingParams = z.infer<typeof PingParamsSchema>;

export type WebsiteParams = z.infer<typeof WebsiteParamsSchema>;

export type InsertMonitor = Omit<MonitorSchema, "_id">;

export { MockMonitorModel, MonitorModel };
