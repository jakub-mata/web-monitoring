import { startAgenda } from "./polling";

async function main() {
  try {
    await startAgenda();
    console.log("✅ Application started successfully");
  } catch (error) {
    console.error("❌ Failed to start application:", error);
    process.exit(1); // Exit with error code
  }
}

main();

process.on("unhandledRejection", (err) => {
  console.error("❌ Unhandled Rejection:", err);
  //process.exit(1);
});

process.on("uncaughtException", (err) => {
  console.error("❌ Uncaught Exception:", err);
  process.exit(1);
});
