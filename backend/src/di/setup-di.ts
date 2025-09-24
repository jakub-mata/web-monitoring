import { registerSingleton, resolve } from "./di-container.ts";
import { DBConnection } from "../db/db_conn.ts";
import { MockMonitorModel, MonitorModel } from "../models/monitorSchema.ts";
import { MockProjectModel, ProjectModel } from "../models/projectSchema.ts";
import { MockStatusModel, StatusModel } from "../models/statusSchema.ts";

export function setupContainer() {
  //load development var from env
  const isProduction: string | undefined = Deno.env.get("PRODUCTION");
  if (isProduction == "true") {
    setupProductionContainer();
  } else {
    setupMockContainer();
  }
}

function setupProductionContainer() {
  //load connection string
  const connectionString: string | undefined = Deno.env.get("MONGO_URI");
  if (connectionString === undefined) {
    throw new Error("Failed to fetch connection string from env");
  }
  console.log("Registering DBConnection...");
  registerSingleton("dbConn", async () => {
    const dbConn = await DBConnection.getInstance(connectionString);
    return dbConn;
  });
  console.log("DBConnection registered");

  console.log("Registering monitorModel...");
  registerSingleton("monitorModel", async () => {
    const db = await resolve<DBConnection>("dbConn");
    return new MonitorModel(db);
  });
  console.log("MonitorModel registered.");

  console.log("Registering projectModel...");
  registerSingleton("projectModel", async () => {
    const db = await resolve<DBConnection>("dbConn");
    return new ProjectModel(db);
  });
  console.log("ProjectModel registered");

  console.log("Registering statusModel...");
  registerSingleton("statusModel", async () => {
    const db = await resolve<DBConnection>("dbConn");
    return new StatusModel(db);
  });
  console.log("StatusModel registered");
}

function setupMockContainer() {
  console.log("Registering MockMonitorModel...");
  registerSingleton("monitorModel", () => new MockMonitorModel());
  console.log("MockMonitorModel registered.");

  console.log("Registering MockProjectModel...");
  registerSingleton("projectModel", () => new MockProjectModel());
  console.log("MockProjectModel registered");

  console.log("Registering MockStatusModel...");
  registerSingleton("statusModel", () => new MockStatusModel());
  console.log("MockStatusModel registered");
}
