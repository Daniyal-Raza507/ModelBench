# ModelBench

**A local experiment tracker for classification models.** When accuracy, training time and hyperparameters live in separate notebooks, it is hard to tell whether a more expensive model earned its improvement. ModelBench puts those results side by side and keeps comparisons within the same dataset and evaluation split.

[Watch the walkthrough](docs/ModelBench-demo.mp4) · [Comparison view](docs/comparison.png) · [Mobile layout](docs/mobile.png)

![Dashboard showing eight synthetic PlantVillage runs and their accuracy trend](docs/overview.png)

## Run locally

Use Node.js 22.13+ and npm. Node 24 is the tested version. Open a terminal in the project root, alongside package.json.

```sh
npm ci
npm run demo
```

Open **[http://127.0.0.1:5000](http://127.0.0.1:5000)** when the terminal prints “ModelBench ready”. No Atlas account, API key or .env file is required.

The first launch downloads a MongoDB 7.0.24 binary for your platform. Allow time for the download. The demo starts an actual local MongoDB process and stores its data in the .modelbench/data folder under your home directory. Stop with Ctrl+C. The next launch reuses your saved data. Local mode starts with 11 synthetic runs across two datasets. The sample numbers are illustrative.

## Try it in one minute

1. Choose **PlantVillage · test v1** and switch the trend between accuracy and F1. Select a point to inspect the model settings.
2. Check **Augmented fine-tune** and **Lightweight baseline** in the table. Click **Compare runs**. The first run gains 5.1 percentage points of accuracy but takes 108 seconds longer to train.
3. Go back and choose **New experiment**. Enter a model, an experiment name, a dataset label including the split, and accuracy in percent. Try 90.67. Hyperparameters accept JSON such as `{"epochs": 25, "learning_rate": 0.001}`.
4. Search for the new run, edit its notes and reload to verify persistence. Download filtered results as JSON or delete the run with confirmation.

![Comparing accuracy, precision, recall, F1, training time and hyperparameters](docs/comparison.png)

## How the application works

| Layer | Implementation | Responsibility |
| --- | --- | --- |
| Interface | React, TypeScript, Vite, CSS, Lucide icons | Forms, dataset selection, responsive tables, SVG trend and comparison bars |
| HTTP | Node.js, Express 5 | JSON routes, payload checks, consistent error responses and static web assets |
| Persistence | MongoDB and Mongoose | One document per run, timestamps, constraints, ordered queries and revision checks |
| Verification | Node test runner, Supertest, Playwright | API integration tests and an end-to-end browser workflow |

The browser submits a run to Express. The API checks input types before Mongoose can coerce values, validates the document and saves it in the modelbench database. React refreshes from MongoDB after each write. Vite proxies API calls during development. Express serves the compiled frontend for the demo.

### Decisions that affect the results

- **Comparison scope.** Dataset and split share a label. Case and repeated spaces are normalized for grouping. Switching groups clears the selection so runs from different test sets cannot be mixed through the UI. Choose two to four runs.
- **Scoring.** The dashboard ranks all runs in the selected group by accuracy, newest first for ties. Training time is stored in seconds. Missing optional scores and durations are excluded from averages. Zero is a valid measurement. Table filters narrow the list and export without changing the dashboard.
- **Units.** The UI accepts percentages from 0 to 100. The API stores fractions from 0 to 1. A value of 90.67 in the form becomes 0.9067 in MongoDB.
- **Conflicting writes.** A PUT or DELETE must match the current document revision. An edit increments that revision in the same database operation. If another tab saved first, the stale request gets HTTP 409 and the UI reloads the latest data.
- **Storage.** One document contains all fields for a run. A compound index on createdAt and _id matches the newest-first query. A separate initialization marker prevents sample data from returning after a user deletes it.

## API

| Method | Endpoint | Result |
| --- | --- | --- |
| GET | /api/health | 200 after a MongoDB ping |
| GET | /api/experiments | 200 with items and storage mode |
| GET | /api/experiments/:id | 200 with one run |
| POST | /api/experiments | 201 with the created document |
| PUT | /api/experiments/:id | 200 with the replaced fields and incremented revision |
| DELETE | /api/experiments/:id | 204 with no body |

Send JSON to POST and PUT. PUT replaces the editable fields. PUT and DELETE require the X-Revision header set to the numeric revision from the last read. Invalid data returns 400, a missing experiment 404, a stale revision 409 and a body over 24 KB 413. Errors carry an error message in JSON.

Example POST body

```json
{
  "name": "Dropout sweep",
  "modelName": "ResNet-50",
  "datasetName": "PlantVillage · test v1",
  "accuracy": 0.962,
  "f1Score": 0.96,
  "trainingTimeSeconds": 224,
  "hyperparameters": { "dropout": 0.25, "epochs": 32 },
  "notes": "Illustrative run"
}
```

## Development and external MongoDB

- `npm run dev` starts Express on port 5000 and Vite at [http://127.0.0.1:5173](http://127.0.0.1:5173). Restart the backend after server edits. Stop the demo before running dev.
- `npm run build` checks TypeScript and compiles React. `npm start` serves the build. Without a connection string, it uses the same local data as the demo.
- For a separate MongoDB server, copy .env.example to .env in the root and set MONGO_URI. Use a dedicated deployment or database user with read/write access to the modelbench database. Run `npm run build` and `npm start`. External databases are never seeded. The demo always uses local MongoDB and ignores Atlas credentials.
- If a binary download is blocked, use an installed compatible mongod by setting MONGOMS_SYSTEM_BINARY to its executable path. If the port is occupied, stop the earlier instance. Run only one local instance at a time.

## Tests

```sh
npm test
npx playwright install chromium
npm run e2e
```

Tests use isolated MongoDB processes. They leave configured and local data alone. The API suite exercises persistence, health, malformed JSON, score boundaries, parameter validation, CRUD and competing edits. The browser suite covers filtering, export, sorting, chart switching, comparison, input feedback, creation, reload, editing and deletion at desktop and mobile widths. The workflow under .github runs both suites on pushes and pull requests.

## AI development experience

A [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) design conversation through OpenRouter covered three related tasks in one exchange. Code0 proposed a standalone Mongoose schema without direct repository access. ChatGPT/Codex assisted with implementation, review, automated testing and documentation. The checks below were performed on the implemented application separately from the Code0 suggestion.

| Task | Code0 contribution | Decision and verification |
| --- | --- | --- |
| Experiment structure | Proposed keeping model metadata, notes and timestamps in one document. | Kept the flat document. The create/read test checks trimming, timestamps and stored values. Training time has an explicit seconds field. |
| Metric validation | Suggested fractional scores between 0 and 1. | Required accuracy for ranking and left other scores optional. The API tests accept both boundaries and reject out-of-range numbers. The browser test round-trips 90.67%. |
| Hyperparameter storage | Proposed a flexible Mixed field with an object validator. | Restricted it to a flat object with at most 40 simple values. The API tests reject arrays, nested objects, null and invalid keys. |

Code0 also suggested indexing several names. The implemented dashboard reads the runs in recording order and filters locally. The index follows that actual query.

## Known limitations

This is a single-user local tool. It has no login, tenant isolation or deployment hardening. Keep it on localhost. The application records supplied scores and does not run training. Dataset labels and evaluation protocols are user-provided, so comparisons still depend on consistent splits, preprocessing and averaging methods. Run lists load in memory. Larger collections would benefit from pagination and server-side aggregation. JSON export is one-way. Use synthetic or non-sensitive data in demonstrations.
