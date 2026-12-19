import express from "express";
import mongoose from "mongoose";
import { Experiment, checkPayload } from "./Experiment.js";

export function createApp(storage) {
  const app = express();
  app.use(express.json({ limit: "24kb" }));
  app.get("/api/health", async (_req, res) => {
    await mongoose.connection.db.command({ ping: 1 });
    res.json({ database: "Connected", storage });
  });

  const runs = express.Router();
  app.use("/api/experiments", runs);
  runs.get("/", async (_req, res) => {
    const items = await Experiment.find()
      .sort({ createdAt: -1, _id: -1 })
      .lean();
    res.json({ items, storage });
  });
  runs.param("id", (req, res, next, id) => {
    if (!mongoose.isObjectIdOrHexString(id))
      return res.status(400).json({ error: "Invalid experiment ID." });
    next();
  });
  runs.get("/:id", async (req, res) => {
    const item = await Experiment.findById(req.params.id);
    if (!item) return res.status(404).json({ error: "Experiment not found." });
    res.json(item);
  });
  function validate(req, res, next) {
    const error = checkPayload(req.body);
    if (error) return res.status(400).json({ error });
    next();
  }
  runs.post("/", validate, async (req, res) => {
    res.status(201).json(await Experiment.create(req.body));
  });

  // The revision is part of the database predicate so stale tabs cannot
  // overwrite a newer edit or delete a run that changed after confirmation.
  function version(req, res, next) {
    const value = req.get("X-Revision");
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
      return res.status(400).json({ error: "Missing or invalid X-Revision." });
    req.matchRun = { _id: req.params.id, revision: Number(value) };
    next();
  }
  async function conflict(req, res) {
    const exists = await Experiment.exists({ _id: req.params.id });
    res
      .status(exists ? 409 : 404)
      .json({
        error: exists
          ? "This run changed in another tab. Close this window and review the updated run."
          : "This run was deleted.",
      });
  }
  runs.put("/:id", version, validate, async (req, res) => {
    const fields = {
      precision: null,
      recall: null,
      f1Score: null,
      trainingTimeSeconds: null,
      notes: "",
      hyperparameters: {},
      ...req.body,
    };
    const item = await Experiment.findOneAndUpdate(
      req.matchRun,
      { $set: fields, $inc: { revision: 1 } },
      { returnDocument: "after", runValidators: true },
    );
    if (!item) return conflict(req, res);
    res.json(item);
  });
  runs.delete("/:id", version, async (req, res) => {
    const deleted = await Experiment.findOneAndDelete(req.matchRun);
    if (!deleted) return conflict(req, res);
    res.status(204).end();
  });
  app.use("/api", (_req, res) =>
    res.status(404).json({ error: "Unknown API route." }),
  );
  app.use(express.static("dist"));
  app.use((err, req, res, next) => {
    if (err instanceof mongoose.Error.ValidationError) {
      const messages = Object.values(err.errors).map((issue) => issue.message);
      return res.status(400).json({ error: messages.join(" ") });
    }
    if (err.status >= 400 && err.status < 500)
      return res
        .status(err.status)
        .json({
          error:
            err.status === 413 ? "Payload too large." : "Invalid JSON request.",
        });
    console.error("Request failed:", err.name, err.code);
    res
      .status(500)
      .json({
        error: "Could not complete the request. Check the database and retry.",
      });
  });
  return app;
}
