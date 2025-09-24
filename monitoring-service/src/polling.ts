import { Agenda, Job } from "@hokify/agenda";
import { MongoClient, Db, ObjectId } from "mongodb";
import { PingExecutor, PingResult } from "./requests/ping";
import { WebsiteMonitor, WebsiteMonitorResult } from "./requests/web_monitor";
import { DBHandler } from "./db_handler";
import { MonitorSchema, PingParams, WebsiteParams } from "./schemas";
import { PingToGeneral, WebMonToGeneral, MonitorJobData } from "./utils";

// load env variables
const POLLING_INTERVAL_MS: number = parseInt(
  process.env.MONITOR_POLLING_INTERVAL_MS || "30000",
);
const CONN_STRING: string = process.env.MONGO_URI || "";
if (CONN_STRING === "")
  throw new Error("Failed to load connection string from env");
const DB_NAME: string = process.env.MONGO_DATABASE_NAME || "";
if (DB_NAME === "") throw new Error("Failed to load db name from env");

let IS_PROCESSING: boolean = false;
// MongoDB & Agenda config
const client = new MongoClient(CONN_STRING);
const agenda = new Agenda({ db: { address: CONN_STRING } });

let db: Db;

export async function startAgenda() {
  try {
    await client.connect();
    db = client.db(DB_NAME);
    const res = await db.command({
      ping: 1,
    });
    if (res.ok !== 1) {
      console.error("❌ Ping did not succeed:", res);
    }
    console.log("✅ MongoDB client connected");

    await agenda.start();
    console.log("✅ Agenda started");

    // Define jobs
    defineMonitorChecks(agenda, db);
    await setupPolling(agenda, db);

    console.log("🚀 Agenda scheduler is now running");
  } catch (error) {
    console.error("❌ Failed to start Agenda:", error);
    throw error;
  }
}

export async function stopAgenda() {
  await agenda.stop();
  await client.close();
  console.log("👋 Agenda stopped and DB connection closed");
}

// Graceful shutdown
process.on("SIGINT", async () => {
  await stopAgenda();
  process.exit(0);
});

// —————————————————————————————————————————————
// Job Definitions
// —————————————————————————————————————————————

function defineMonitorChecks(agenda: Agenda, db: Db): void {
  agenda.define("run monitor check", async (job: Job<MonitorJobData>) => {
    const { monitorId } = job.attrs.data;

    if (!monitorId) {
      console.warn("Job missing 'monitorId' in data. Removing job...");
      await job.remove();
      return;
    }

    const id =
      typeof monitorId === "string" ? new ObjectId(monitorId) : monitorId;

    const monitor: MonitorSchema | null = await db
      .collection<MonitorSchema>("monitors")
      .findOne({ _id: id });

    // If the monitor no longer exists (e.g. deleted by the backend)
    if (!monitor) {
      console.warn(`Monitor ${id} not found. Removing job...`);
      await job.remove();
      return;
    }

    try {
      switch (monitor.type) {
        case "ping": {
          const { host, port } = job.attrs.data;
          if (host === undefined || port === undefined) {
            console.warn(
              "Invalid parameters for 'ping': missing host or port. Removing job...",
            );
            await job.remove();
            return;
          }
          const result: PingResult = await PingExecutor.tcpPing(host, port);
          if (result.error) {
            console.warn(`Ping failed for ${host}:${port}:`, result.error);
          } else {
            console.log(`Successful ping for ${host}:${port}`);
          }
          await DBHandler.postStatus(db, id, result);
          break;
        }

        case "website": {
          const { url, checkStatus, keywords } = job.attrs.data;
          if (!url) {
            console.warn(
              "Invalid parameters for 'website': missing url. Removing job...",
            );
            await job.remove();
            return;
          }
          const result: WebsiteMonitorResult =
            await WebsiteMonitor.executeWebMonitor({
              url,
              checkStatus,
              keywords,
            });
          if (result.error) {
            console.warn(`Website monitor failed for ${url}:`, result.error);
          } else {
            console.log(`Successful website monitor for ${url}`);
          }
          await DBHandler.postStatus(db, id, result);
          break;
        }

        default:
          console.warn(
            `Unknown monitor type: ${monitor.type}. Removing job...`,
          );
          await job.remove();
          return;
      }
    } catch (error) {
      console.error(
        `Unexpected error during monitor check for ${monitorId}:`,
        error,
      );
    }
  });
}

// —————————————————————————————————————————————
// Polling for new/updated monitors
// —————————————————————————————————————————————

async function setupPolling(agenda: Agenda, db: Db): Promise<void> {
  // Remove any previous polling
  await agenda.cancel({ name: "poll for monitor changes" });

  agenda.define("poll for monitor changes", async () => {
    console.log("Polling for new/updated monitors...");
    if (IS_PROCESSING) {
      console.log("⏭️ Polling job already running - skipping");
      return;
    }
    IS_PROCESSING = true;

    try {
      const newMonitors: MonitorSchema[] = await DBHandler.getNewMonitors(
        db,
        POLLING_INTERVAL_MS,
      );
      if (newMonitors.length > 0) {
        console.log(
          `Found ${newMonitors.length} new monitors. (Re)creating their jobs...`,
        );
      } else {
        console.log("No new/updated monitors found...");
      }
      for (const m of newMonitors) {
        await removeJobForMonitor(m._id);
        await scheduleMonitorJob(m);
      }
    } catch (err) {
      console.error("❌ Polling job failed:", err);
      throw err;
    } finally {
      IS_PROCESSING = false;
      console.log("Finished polling.");
    }
  });
  await agenda
    .create("poll for monitor changes")
    .schedule(`in ${POLLING_INTERVAL_MS / 1000} seconds`)
    .repeatEvery(`${POLLING_INTERVAL_MS / 1000} seconds`)
    .save();
  console.log(`✅ Polling job scheduled (every ${POLLING_INTERVAL_MS}ms)`);
}

// —————————————————————————————————————————————
// Job Scheduling & Removal
// —————————————————————————————————————————————

async function scheduleMonitorJob(monitor: MonitorSchema): Promise<Job> {
  const { _id, periodicity, params } = monitor;

  let jobData: MonitorJobData;
  switch (monitor.type) {
    case "ping":
      jobData = PingToGeneral(_id, params as PingParams);
      break;
    case "website":
      jobData = WebMonToGeneral(_id, params as WebsiteParams);
      break;
    default:
      throw new Error(
        `Monitor type not recognized, not in ['ping', 'website'], value: ${monitor.type}`,
      );
  }

  const job = await agenda
    .create("run monitor check", jobData)
    .schedule(`in ${periodicity + 1} seconds`) // slight delay to avoid immediate conflict
    .repeatEvery(`${periodicity} seconds`)
    .save();

  console.log(`✅ Scheduled job for monitor ${_id} (every ${periodicity}s)`);
  return job;
}

async function removeJobForMonitor(
  monitorId: string | ObjectId,
): Promise<void> {
  const id =
    typeof monitorId === "string" ? new ObjectId(monitorId) : monitorId;

  const jobs = await agenda.jobs({
    "data.monitorId": id,
    name: "run monitor check",
  });

  if (jobs.length === 0) {
    console.log(`⏭️ No job found for monitor ${id}`);
    return;
  }

  await Promise.all(jobs.map((job) => job.remove()));
  console.log(`🗑️ Removed ${jobs.length} job(s) for monitor ${id}`);
}
