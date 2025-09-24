import { StatusSchema, MonitorSchema } from "./schemas";
import { ObjectId, Db } from "mongodb";
import { PingResult } from "./requests/ping";
import { WebsiteMonitorResult } from "./requests/web_monitor";

// —————————————————————————————————————————————
// Database Handler
// —————————————————————————————————————————————

export class DBHandler {
  public static lastPolled: Date | null = null;
  static async postStatus(
    db: Db,
    monitorId: ObjectId,
    result: PingResult | WebsiteMonitorResult,
  ): Promise<boolean> {
    const status: StatusSchema = {
      monitor_id: monitorId,
      date: new Date(),
      ok: result.success,
      response_time: result.responseTimeMs,
    };

    try {
      const collection = db.collection<StatusSchema>("statuses");
      const res = await collection.insertOne(status);
      return res.acknowledged;
    } catch (err) {
      console.error(`Failed to save status for monitor ${monitorId}:`, err);
      return false;
    }
  }

  static async getNewMonitors(
    db: Db,
    pollingInterval: number,
  ): Promise<MonitorSchema[]> {
    const collection = db.collection<MonitorSchema>("monitors");
    const cutoff = DBHandler.lastPolled
      ? DBHandler.lastPolled
      : new Date(Date.now() - 2 * pollingInterval);
    DBHandler.lastPolled = new Date();
    return await collection.find({ updatedAt: { $gte: cutoff } }).toArray();
  }
}
