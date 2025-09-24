// Run inside the DB set by MONGO_INITDB_DATABASE (or "test" if not set).
const exampleId = "6123456789abcdef01234567";

const targetDB = db.getSiblingDB(process.env.MONGO_INITDB_DATABASE || 'monitordb');

// Create collections
targetDB.createCollection("projects");
targetDB.createCollection("monitors");
targetDB.createCollection("statuses");

// Insert example project
targetDB.projects.insertOne({
  _id: ObjectId(exampleId),
  userId:     null,
  label:      "Example Project",
  description:"An example project",
  tags:       ["demo", "starter"],
  createdAt:  new Date(),
  updatedAt:  new Date()
});

print("✅ example Project seeded to DB:", targetDB.getName());
