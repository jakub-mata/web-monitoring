import {
  Database,
  MongoClient,
} from "https://deno.land/x/mongo@v0.31.1/mod.ts";

class DBConnection {
  private static instance: DBConnection;
  private client: MongoClient;
  private db?: Database;

  constructor() {
    this.client = new MongoClient();
  }

  static async getInstance(connectionString: string): Promise<DBConnection> {
    if (!DBConnection.instance) {
      console.log("Creating a new DBConnection instance...");
      DBConnection.instance = new DBConnection();
      await DBConnection.instance.connect(connectionString);
    }
    return DBConnection.instance;
  }

  private async connect(connectionString: string) {
    if (connectionString === undefined || connectionString === null) {
      throw new Error("Failed to load db connection string");
    }
    try {
      await this.client.connect(connectionString);
      this.db = this.client.database(Deno.env.get("MONGO_DATABASE_NAME"));
      console.log("Successfully connected to the database!");
    } catch (e) {
      console.error(`Failed to connect to the database: ${e}`);
      throw e;
    }
  }

  public getDB(): Database {
    if (!this.db) {
      throw new Error("Database not connected. Call getInstance() first.");
    }
    return this.db;
  }

  public closeConnection() {
    this.client.close();
  }
}

export { DBConnection };
