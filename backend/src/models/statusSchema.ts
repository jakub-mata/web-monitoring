import {
  Bson,
  Collection,
  Database,
} from "https://deno.land/x/mongo@v0.31.1/mod.ts";
import { DBConnection } from "../db/db_conn.ts";

export interface IStatusModel {
  getStatus(
    monitorId: string,
    from: Date | null,
    to: Date | null,
  ): Promise<StatusSchema[]>;
  getLast(monitorId: string): Promise<StatusSchema | undefined>;
}

class StatusModel implements IStatusModel {
  private db: Database;

  constructor(dbConn: DBConnection) {
    this.db = dbConn.getDB();
  }

  async getStatus(
    monitorId: string,
    from: Date | null,
    to: Date | null,
  ): Promise<StatusSchema[]> {
    const dateRestrict = this.setDateRestriction(from, to);
    const query = (from === null || to === null)
      ? {
        monitor_id: new Bson.ObjectId(monitorId),
      }
      : {
        monitor_id: new Bson.ObjectId(monitorId),
        date: dateRestrict,
      };
    const collection: Collection<StatusSchema> = this.getCollection();
    return await collection.find(query).toArray();
  }

  async getLast(monitorId: string): Promise<StatusSchema | undefined> {
    const collection: Collection<StatusSchema> = this.getCollection();
    const query = {
      monitor_id: new Bson.ObjectId(monitorId),
    };
    const options = {
      sort: { date: -1 },
    };
    return await collection.findOne(query, options);
  }

  private getCollection(): Collection<StatusSchema> {
    return this.db.collection<StatusSchema>("statuses");
  }

  private setDateRestriction(from: Date | null, to: Date | null): object {
    if (from === null && to === null) {
      return {};
    } else if (from === null) {
      return { $lte: to };
    } else if (to === null) {
      return { $gte: from };
    }
    return { $gte: from, $lte: to };
  }
}

class MockStatusModel implements IStatusModel {
  async getLast(_monitorId: string): Promise<StatusSchema | undefined> {
    return await new Promise<StatusSchema>((resolve) => {
      resolve(MockStatusModel.testStatusSchema);
    });
  }
  public static testStatusSchema: StatusSchema = {
    monitor_id: new Bson.ObjectId("507f1f77bcf86cd799439011"),
    date: new Date("2025-08-05T18:24:42.914Z"),
    ok: true,
    response_time: 100,
  };
  async getStatus(
    _monitorId: string,
    _from: Date | null,
    _to: Date | null,
  ): Promise<StatusSchema[]> {
    return await new Promise<StatusSchema[]>((resolve) => {
      resolve([MockStatusModel.testStatusSchema]);
    });
  }
}

export type StatusSchema = {
  monitor_id: Bson.ObjectId;
  date: Date;
  ok: boolean;
  response_time: number;
};

export { MockStatusModel, StatusModel };
