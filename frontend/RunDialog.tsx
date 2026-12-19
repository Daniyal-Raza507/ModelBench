import { useState, useRef, useEffect, FormEvent } from "react";
import { Pencil, Trash2, X } from "lucide-react";
import {
  Run,
  Fields,
  api,
  scores,
  labels,
  percent,
  date,
  duration,
} from "./model";

export type View =
  { mode: "create" | "help" } | { mode: "view" | "edit" | "delete"; run: Run };
type Props = {
  view: View;
  dataset: string;
  datasets: string[];
  close: () => void;
  reload: () => void;
  done: (msg: string, run?: Run) => void;
};

function detailsFromForm(form: HTMLFormElement) {
  const data = new FormData(form);
  const text = (key: string) => String(data.get(key) ?? "").trim();
  const number = (key: string) => (text(key) === "" ? null : Number(text(key)));
  const metric = (key: string) =>
    number(key) == null ? null : Number((number(key)! / 100).toFixed(10));
  let hyperparameters;
  try {
    hyperparameters = JSON.parse(text("hyperparameters") || "{}");
  } catch {
    throw new Error(
      'Invalid hyperparameters. Use JSON with double quotes, for example {"epochs": 20}.',
    );
  }
  if (
    !hyperparameters ||
    typeof hyperparameters !== "object" ||
    Array.isArray(hyperparameters)
  )
    throw new Error("Hyperparameters must be a JSON object.");
  if (!text("name") || !text("modelName") || !text("datasetName"))
    throw new Error("Enter an experiment name, model and dataset.");
  return {
    name: text("name"),
    modelName: text("modelName"),
    datasetName: text("datasetName"),
    accuracy: metric("accuracy")!,
    precision: metric("precision"),
    recall: metric("recall"),
    f1Score: metric("f1Score"),
    trainingTimeSeconds: number("trainingTimeSeconds"),
    hyperparameters,
    notes: text("notes"),
  } satisfies Fields;
}

function RunFields({
  run,
  dataset,
  datasets,
}: {
  run?: Run;
  dataset: string;
  datasets: string[];
}) {
  return (
    <>
      <label>
        Experiment name *
        <input
          name="name"
          required
          maxLength={100}
          defaultValue={run?.name}
          placeholder="Augmented fine-tune"
        />
      </label>
      <div className="pair">
        <label>
          Model *
          <input
            required
            name="modelName"
            maxLength={80}
            defaultValue={run?.modelName}
            placeholder="ResNet-50"
          />
        </label>
        <label>
          Dataset &amp; split *
          <input
            required
            name="datasetName"
            list="datasets"
            maxLength={80}
            defaultValue={run?.datasetName ?? dataset}
            placeholder="PlantVillage · test v1"
          />
        </label>
      </div>
      <datalist id="datasets">
        {datasets.map((d) => (
          <option value={d} key={d} />
        ))}
      </datalist>
      <small>
        Use the same label only for runs evaluated on the same data and split.
      </small>
      <div className="pair scores">
        {scores.map((k) => (
          <label key={k}>
            {labels[k]} (%){k === "accuracy" ? " *" : ""}
            <input
              type="number"
              name={k}
              min="0"
              max="100"
              step="any"
              required={k === "accuracy"}
              defaultValue={
                run?.[k] == null ? "" : Number((run[k]! * 100).toFixed(8))
              }
              placeholder={k === "accuracy" ? "90.67" : "Optional"}
            />
          </label>
        ))}
      </div>
      <label>
        Training time (seconds)
        <input
          name="trainingTimeSeconds"
          type="number"
          min="0"
          step="any"
          defaultValue={run?.trainingTimeSeconds ?? ""}
          placeholder="180"
        />
      </label>
      <label>
        Hyperparameters (JSON)
        <textarea
          name="hyperparameters"
          rows={2}
          maxLength={5000}
          spellCheck={false}
          defaultValue={run ? JSON.stringify(run.hyperparameters) : ""}
          placeholder='{"epochs": 20, "learning_rate": 0.001}'
        />
      </label>
      <label>
        Notes
        <textarea
          name="notes"
          rows={2}
          maxLength={2000}
          defaultValue={run?.notes}
          placeholder="What changed in this run?"
        />
      </label>
    </>
  );
}

function Details({ run }: { run: Run }) {
  return (
    <>
      <p>
        {run.modelName} · {run.datasetName}
      </p>
      <p>
        Recorded {date(run.createdAt)} {run.sample && "· Sample run"}
      </p>
      <dl>
        {scores.map((k) => (
          <div key={k}>
            <dt>{labels[k]}</dt>
            <dd>{percent(run[k])}</dd>
          </div>
        ))}
        <div>
          <dt>Training time</dt>
          <dd>{duration(run.trainingTimeSeconds)}</dd>
        </div>
      </dl>
      <h3>Hyperparameters</h3>
      <pre>{JSON.stringify(run.hyperparameters, null, 2)}</pre>
      <h3>Notes</h3>
      <p className="notes">{run.notes || "No notes added."}</p>
    </>
  );
}

export default function RunDialog({
  view,
  dataset,
  datasets,
  close,
  reload,
  done,
}: Props) {
  const [mode, setMode] = useState(view.mode);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const run = "run" in view ? view.run : undefined;
  const titles = {
    help: "About ModelBench",
    create: "New experiment",
    edit: "Edit experiment",
    view: run?.name,
    delete: "Delete experiment?",
  };
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
    ref.current?.querySelector("input")?.focus();
  }, [mode]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "delete" && run) {
        await api("/" + run._id, "DELETE", undefined, run.revision);
        done("Experiment deleted");
      } else {
        const fields = detailsFromForm(e.currentTarget);
        const updated = await api<Run>(
          run ? "/" + run._id : "",
          run ? "PUT" : "POST",
          fields,
          run?.revision,
        );
        done(run ? "Changes saved" : "Experiment recorded", updated);
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
      reload();
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => (busy ? e.preventDefault() : close())}
    >
      <div className="panelTitle">
        <h2 id="dialog-title">{titles[mode]}</h2>
        <button
          type="button"
          aria-label="Close"
          className="icon"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
      </div>
      {mode === "help" ? (
        <div className="help">
          <p>
            Log completed classification experiments and compare models
            evaluated on the same dataset and split. ModelBench stores the
            metrics you enter. It does not train models.
          </p>
          <h3>Reading the dashboard</h3>
          <p>
            Top runs are ordered by accuracy. Ties show the latest recorded run
            first. Missing metrics are excluded from averages. Run sequence
            follows the order experiments were recorded.
          </p>
          <h3>Compare results</h3>
          <p>
            Select two to four runs in the table, then choose Compare. Keep the
            evaluation and averaging methods consistent across runs.
          </p>
          <h3>Sample runs</h3>
          <p>
            Local mode includes fictional examples. Type a new dataset label
            when creating your own runs to keep results separate.
          </p>
        </div>
      ) : mode === "view" && run ? (
        <>
          <Details run={run} />
          <div className="actions">
            <button className="btn danger" onClick={() => setMode("delete")}>
              <Trash2 />
              Delete
            </button>
            <button className="btn primary" onClick={() => setMode("edit")}>
              <Pencil />
              Edit experiment
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          {mode === "delete" ? (
            <p>
              Delete “{run?.name}” from {run?.datasetName}? This permanently
              removes its metrics and notes.
            </p>
          ) : (
            <RunFields run={run} dataset={dataset} datasets={datasets} />
          )}
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={close}
            >
              Cancel
            </button>
            <button
              className={"btn " + (mode === "delete" ? "remove" : "primary")}
              disabled={busy}
            >
              {busy
                ? "Saving…"
                : mode === "delete"
                  ? "Delete experiment"
                  : mode === "create"
                    ? "Save experiment"
                    : "Save changes"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
