import mongoose from "mongoose";
import { createApp } from "./app.js";
import { connectDatabase, localMongo } from "./database.js";
import { existsSync } from "node:fs";

const isolated = process.argv.includes("--temporary");
const demo = process.argv.includes("--local");
if (!isolated && !demo && existsSync(".env")) process.loadEnvFile(".env");
const port = Number(process.env.PORT || 5000);
let mongo, server;
async function stop() {
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  // Keep the user's WiredTiger directory intact when the process stops.
  await mongo?.stop({ doCleanup: isolated, force: false });
}
async function start() {
  let uri = isolated || demo ? undefined : process.env.MONGO_URI;
  if (!uri) {
    console.log(
      "Starting local MongoDB. The first launch downloads the database binary…",
    );
    mongo = await localMongo(!isolated);
    uri = mongo.getUri();
  }
  await connectDatabase(uri, Boolean(mongo));
  const app = createApp(mongo ? "Local MongoDB" : "External MongoDB");
  await new Promise((resolve, reject) => {
    server = app.listen(port, "127.0.0.1", resolve);
    server.once("error", reject);
  });
  console.log("ModelBench ready at http://127.0.0.1:" + port);
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => stop());
}
start().catch(async (err) => {
  console.error("Startup failed:", err.name, err.code || "");
  if (err.code === "EADDRINUSE")
    console.error("Port already in use. Stop the previous server first.");
  else if (mongo || demo || isolated || !process.env.MONGO_URI)
    console.error(
      "Check the MongoDB download, disk space and whether another local instance is running.",
    );
  else
    console.error(
      "Check the database username, password and allowed IP in Atlas. Use npm run demo for local mode.",
    );
  await stop();
  process.exitCode = 1;
});
