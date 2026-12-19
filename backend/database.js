import mongoose from "mongoose";
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { Experiment } from "./Experiment.js";
import { sampleData } from "./examples.js";

export async function localMongo(persistent = false) {
  const { MongoMemoryServer } = await import("mongodb-memory-server-core");
  const instance = {
    launchTimeout: 60000,
    ip: "127.0.0.1",
    storageEngine: "wiredTiger",
    args: process.platform === "win32" ? [] : ["--nounixsocket"],
  };
  if (persistent) {
    instance.dbPath = join(homedir(), ".modelbench", "data");
    await mkdir(instance.dbPath, { recursive: true });
  }
  return MongoMemoryServer.create({ binary: { version: "7.0.24" }, instance });
}

export async function connectDatabase(uri, seed) {
  await mongoose.connect(uri, {
    dbName: "modelbench",
    serverSelectionTimeoutMS: 10000,
  });
  await Experiment.init();
  if (!seed) return;
  const meta = mongoose.connection.db.collection("settings");
  if (!(await meta.findOne({ _id: "initialized" }))) {
    if (!(await Experiment.exists({})))
      await Experiment.insertMany(sampleData());
    await meta.insertOne({ _id: "initialized" });
  }
}
