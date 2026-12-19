import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../backend/app.js";
import { localMongo, connectDatabase } from "../backend/database.js";
import { Experiment } from "../backend/Experiment.js";

let db;
const api = request(createApp("test"));
const base = "/api/experiments";
const valid = {
  name: "Leaf test",
  datasetName: "PlantVillage v1",
  modelName: "CNN",
  accuracy: 0.9067,
  hyperparameters: { learning_rate: 0.01, epochs: 30 },
};
const add = () => api.post(base).send(valid).expect(201);
before(async () => {
  db = await localMongo();
  await connectDatabase(db.getUri(), false);
});
beforeEach(async () => {
  await Experiment.deleteMany({});
});
after(async () => {
  await mongoose.disconnect();
  await db?.stop();
});

test("health check pings MongoDB", async () => {
  await api
    .get("/api/health")
    .expect(200, { database: "Connected", storage: "test" });
});
test("POST, GET and list preserve metrics, trim names and set timestamps", async () => {
  const { body } = await api
    .post(base)
    .send({ ...valid, name: "  Leaf test " })
    .expect(201);
  assert.equal(body.name, valid.name);
  assert.equal(body.revision, 0);
  assert.ok(body.createdAt && body.updatedAt);
  assert.deepEqual(body.hyperparameters, valid.hyperparameters);
  assert.equal(
    (await api.get(base + "/" + body._id).expect(200)).body.accuracy,
    valid.accuracy,
  );
  assert.equal((await api.get(base).expect(200)).body.items.length, 1);
});
test("scores accept zero and one, and missing optional scores stay absent", async () => {
  const { body } = await api
    .post(base)
    .send({ ...valid, accuracy: 0, f1Score: 1, trainingTimeSeconds: 0 })
    .expect(201);
  assert.equal(body.accuracy, 0);
  assert.equal(body.f1Score, 1);
  assert.equal(body.recall, undefined);
});
test("out-of-range scores and invalid required fields never reach storage", async () => {
  const bad = [
    { name: "  " },
    { modelName: "" },
    { datasetName: " " },
    { accuracy: undefined },
    { accuracy: true },
    { accuracy: null },
    { accuracy: "0.91" },
    { accuracy: 90.67 },
    { precision: -0.1 },
    { recall: 1.01 },
    { f1Score: -1 },
    { trainingTimeSeconds: -1 },
    { notes: "a".repeat(2001) },
  ];
  for (const fields of bad) {
    const { body } = await api
      .post(base)
      .send({ ...valid, ...fields })
      .expect(400);
    assert.ok(body.error);
  }
  assert.equal(await Experiment.countDocuments(), 0);
});
test("parameter object rejects arrays, nested values and unsupported types", async () => {
  for (const hyperparameters of [
    null,
    [1],
    { epochs: { value: 12 } },
    "bad",
    { $x: 3 },
  ]) {
    await api
      .post(base)
      .send({ ...valid, hyperparameters })
      .expect(400);
  }
});
test("malformed JSON, unknown fields and invalid IDs get explicit errors", async () => {
  await api
    .post(base)
    .set("Content-Type", "application/json")
    .send("{bad")
    .expect(400, { error: "Invalid JSON request." });
  await api
    .post(base)
    .send({ ...valid, sample: true })
    .expect(400);
  await api.get(base + "/abc").expect(400);
  await api.get(base + "/123456789012345678901234").expect(404);
  assert.equal(await Experiment.countDocuments(), 0);
});
test("replacement validates updates, clears omitted scores and delete is permanent", async () => {
  const { body } = await add();
  const path = base + "/" + body._id;
  await api.put(path).send(valid).expect(400);
  await api
    .put(path)
    .set("X-Revision", "0")
    .send({ ...valid, accuracy: -1 })
    .expect(400);
  const result = await api
    .put(path)
    .set("X-Revision", "0")
    .send({ ...valid, accuracy: 0.95 })
    .expect(200);
  assert.equal(result.body.revision, 1);
  assert.equal(result.body.precision, null);
  assert.equal((await Experiment.findById(body._id)).accuracy, 0.95);
  await api.delete(path).set("X-Revision", "1").expect(204);
  await api.get(path).expect(404);
});
test("a stale tab cannot overwrite a newer run or delete it", async () => {
  const { body } = await add();
  const path = base + "/" + body._id;
  const responses = await Promise.all(
    [0.8, 0.9].map((accuracy) =>
      api
        .put(path)
        .set("X-Revision", "0")
        .send({ ...valid, accuracy }),
    ),
  );
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  await api.delete(path).set("X-Revision", "0").expect(409);
  assert.equal((await Experiment.findById(body._id)).revision, 1);
});
