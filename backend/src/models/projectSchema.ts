import { DBConnection } from "../db/db_conn.ts";
import {
  Bson,
  Collection,
  Database,
} from "https://deno.land/x/mongo@v0.31.1/mod.ts";
import { MonitorSchema } from "./monitorSchema.ts";
import { StatusSchema } from "./statusSchema.ts";

export interface IProjectModel {
  getProjects(): Promise<ProjectSchema[]>;
  getOneProject(id: string): Promise<ProjectSchema | undefined>;
  postOneProject(project: InsertProject): Promise<string>;
  putOneProject(project: ProjectSchema): Promise<boolean>;
  deleteOneProject(id: string): Promise<boolean>;
}

class ProjectModel implements IProjectModel {
  private db: Database;

  constructor(dbConn: DBConnection) {
    this.db = dbConn.getDB();
  }

  async getProjects(): Promise<ProjectSchema[]> {
    const collection: Collection<ProjectSchema> = this.getCollection();
    return await collection.find().toArray();
  }

  async getOneProject(id: string): Promise<ProjectSchema | undefined> {
    const projection = {
      _id: new Bson.ObjectId(id),
    };
    const collection: Collection<ProjectSchema> = this.getCollection();
    return await collection.findOne(projection);
  }

  async postOneProject(project: InsertProject): Promise<string> {
    const now = new Date();
    project.createdAt = now;
    project.updatedAt = now;
    const collection: Collection<ProjectSchema> = this.getCollection();
    return (await collection.insertOne(project)).toString();
  }

  async putOneProject(project: ProjectSchema): Promise<boolean> {
    const filter = {
      _id: new Bson.ObjectId(project._id),
    };
    const update = {
      $set: {
        label: project.label,
        description: project.description,
        tags: project.tags,
        updatedAt: new Date(),
      },
    };
    const collection: Collection<ProjectSchema> = this.getCollection();
    const doc = await collection.updateOne(filter, update);
    if (doc.upsertedCount > 0) {
      throw new Error(`Upserted a new doc when unwanted: ${doc.upsertedId}`);
    }
    return doc.modifiedCount > 0;
  }

  async deleteOneProject(id: string): Promise<boolean> {
    const filter = {
      _id: new Bson.ObjectId(id),
    };
    const collection: Collection<ProjectSchema> = this.getCollection();
    await this.deleteConnectedMonitors(id);
    return await collection.deleteOne(filter) > 0;
  }

  private async deleteConnectedMonitors(id: string): Promise<void> {
    const filter = {
      projectId: new Bson.ObjectId(id),
    };
    const collection: Collection<MonitorSchema> = this.getMonitorCollection();
    const monitors: MonitorSchema[] = await collection.find(filter).toArray();
    monitors.forEach((m) => this.deleteConnectedStatuses(m._id.toString()));
    await collection.deleteMany(filter);
  }

  private async deleteConnectedStatuses(monitorId: string): Promise<void> {
    const filter = {
      monitor_id: new Bson.ObjectId(monitorId),
    };
    const collection: Collection<StatusSchema> = this.getStatusCollection();
    await collection.deleteMany(filter);
    return;
  }

  private getCollection(): Collection<ProjectSchema> {
    return this.db.collection<ProjectSchema>("projects");
  }

  private getMonitorCollection(): Collection<MonitorSchema> {
    return this.db.collection<MonitorSchema>("monitors");
  }

  private getStatusCollection(): Collection<StatusSchema> {
    return this.db.collection<StatusSchema>("statuses");
  }
}

class MockProjectModel implements IProjectModel {
  public static testProjectId: string = "607f1f77bcf86cd799439011";
  public static testProjectSchema: ProjectSchema = {
    _id: new Bson.ObjectId(MockProjectModel.testProjectId),
    userId: "",
    label: "testlabel",
    description: "testdescription",
    tags: ["tag1, tag2"],
    createdAt: new Date("2025-08-05T18:24:42.914Z"),
    updatedAt: new Date("2025-08-05T18:24:42.914Z"),
  };
  async getProjects(): Promise<ProjectSchema[]> {
    return await new Promise((resolve) => {
      resolve([MockProjectModel.testProjectSchema]);
    });
  }
  async getOneProject(_id: string): Promise<ProjectSchema | undefined> {
    return await new Promise((resolve) => {
      resolve(MockProjectModel.testProjectSchema);
    });
  }
  async postOneProject(_project: InsertProject): Promise<string> {
    return await new Promise((resolve) =>
      resolve(MockProjectModel.testProjectId)
    );
  }
  async putOneProject(_project: ProjectSchema): Promise<boolean> {
    return await new Promise((resolve) => resolve(true));
  }
  async deleteOneProject(_id: string): Promise<boolean> {
    return await new Promise((resolve) => resolve(true));
  }
}

export type ProjectSchema = {
  _id: Bson.ObjectId;
  userId?: string;
  label: string;
  description: string;
  tags: string[];
  createdAt?: Date;
  updatedAt?: Date;
};

export type InsertProject = Omit<ProjectSchema, "_id">;

export { MockProjectModel, ProjectModel };
