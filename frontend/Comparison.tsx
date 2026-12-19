import { Run, Score, percent, duration, scores, labels } from "./model";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";

export default function Comparison({
  items,
  back,
  open,
}: {
  items: Run[];
  back: () => void;
  open: (r: Run) => void;
}) {
  const [metric, setMetric] = useState<Score>("accuracy");
  const keys = [
    ...new Set(items.flatMap((item) => Object.keys(item.hyperparameters))),
  ];
  const max = Math.max(...items.map((item) => item[metric] ?? -1));
  return (
    <>
      <button className="btn" onClick={back}>
        <ArrowLeft />
        Back to experiments
      </button>
      {items.length < 2 ? (
        <div className="panel empty">
          Select two to four runs from the same dataset to compare.
        </div>
      ) : (
        <>
          <section className="panel bars">
            <div className="panelTitle">
              <h2>Metric comparison</h2>
              <select
                aria-label="Comparison metric"
                value={metric}
                onChange={(e) => setMetric(e.target.value as Score)}
              >
                {scores.map((key) => (
                  <option key={key} value={key}>
                    {labels[key]}
                  </option>
                ))}
              </select>
            </div>
            {items.map((r) => (
              <div key={r._id} className="bar">
                <button className="link cut" onClick={() => open(r)}>
                  {r.name}
                </button>
                <div>
                  <span
                    style={{ width: (r[metric] || 0) * 100 + "%" }}
                    className={r[metric] === max ? "winner" : ""}
                  />
                </div>
                <b>{percent(r[metric])}</b>
              </div>
            ))}
            <small>
              Bars use a 0–100% scale. Green marks the highest recorded score.
            </small>
          </section>
          <div className="panel tableWrap">
            <table className="comparison">
              <thead>
                <tr>
                  <th>Run</th>
                  {items.map((r) => (
                    <th key={r._id}>{r.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Model</td>
                  {items.map((r) => (
                    <td key={r._id}>{r.modelName}</td>
                  ))}
                </tr>
                {scores.map((k) => (
                  <tr key={k}>
                    <td>{labels[k]}</td>
                    {items.map((r) => (
                      <td
                        key={r._id}
                        className={
                          r[k] === Math.max(...items.map((i) => i[k] ?? -1))
                            ? "high"
                            : ""
                        }
                      >
                        {percent(r[k])}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td>Training time</td>
                  {items.map((r) => (
                    <td key={r._id}>{duration(r.trainingTimeSeconds)}</td>
                  ))}
                </tr>
                {keys.map((k) => (
                  <tr key={k}>
                    <td>{k}</td>
                    {items.map((r) => (
                      <td key={r._id}>
                        {Object.hasOwn(r.hyperparameters, k)
                          ? String(r.hyperparameters[k])
                          : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
