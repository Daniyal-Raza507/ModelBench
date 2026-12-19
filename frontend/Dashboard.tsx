import { useState } from "react";
import {
  Activity,
  FlaskConical,
  Timer,
  Trophy,
  ChevronRight,
  Medal,
} from "lucide-react";
import { Run, percent, duration, keyOf } from "./model";

function Trend({ items, open }: { items: Run[]; open: (r: Run) => void }) {
  const [metric, setMetric] = useState<"accuracy" | "f1Score">("accuracy");
  const [hover, setHover] = useState<number | null>(null);
  const points = items
    .filter((r) => r[metric] != null)
    .slice(0, 12)
    .reverse();
  const values = points.map((r) => r[metric]! * 100);
  const low = Math.max(0, Math.floor((Math.min(...values) - 2) / 10) * 10);
  const high = Math.min(100, Math.ceil((Math.max(...values) + 2) / 10) * 10);
  const x = (i: number) =>
    values.length === 1 ? 50 : (i * 100) / (values.length - 1);
  const y = (v: number) => (100 * (high - v)) / (high - low);
  const line = values.map((v, i) => x(i) + "," + y(v)).join(" ");
  const active = hover == null ? null : points[hover];
  return (
    <section className="panel trend">
      <div className="panelTitle">
        <h2>Performance trend</h2>
        <div className="switch">
          {(["accuracy", "f1Score"] as const).map((m) => (
            <button
              key={m}
              aria-pressed={m === metric}
              onClick={() => {
                setMetric(m);
                setHover(null);
              }}
            >
              {m === "accuracy" ? "Accuracy" : "F1 score"}
            </button>
          ))}
        </div>
      </div>
      {!values.length ? (
        <p className="empty">No scores recorded for this metric.</p>
      ) : (
        <div className="plot">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="gridline" style={{ top: i * 25 + "%" }}>
              <span>{+(high - ((high - low) * i) / 4).toFixed(2)}%</span>
            </div>
          ))}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#9274ff" stopOpacity=".38" />
                <stop offset="100%" stopColor="#8468ed" stopOpacity=".015" />
              </linearGradient>
            </defs>
            {values.length > 1 && (
              <>
                <polygon
                  points={"0,100 " + line + " 100,100"}
                  fill="url(#fade)"
                />
                <polyline
                  points={line}
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                  strokeWidth="2.6"
                  stroke="#aa92ff"
                  fill="none"
                />
              </>
            )}
          </svg>
          {points.map((r, i) => (
            <div key={r._id}>
              <button
                className="point"
                style={{ left: x(i) + "%", top: y(values[i]) + "%" }}
                aria-label={r.name + " " + percent(r[metric])}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onClick={() => open(r)}
              />
              <span
                className={"tick " + (i % 2 && points.length > 6 ? "skip" : "")}
                style={{ left: x(i) + "%" }}
              >
                {String(items.length - items.indexOf(r)).padStart(2, "0")}
              </span>
            </div>
          ))}
          {active && hover != null && (
            <div
              className="tooltip"
              style={{
                left: Math.max(22, Math.min(78, x(hover))) + "%",
                bottom: 105 - y(values[hover]) + "%",
              }}
            >
              {active.name} · {percent(active[metric])}
            </div>
          )}
        </div>
      )}
      <small className="axisTitle">Run sequence · up to 12 latest scores</small>
    </section>
  );
}
function average(values: (number | null)[]) {
  const recorded = values.filter((v): v is number => v != null);
  return recorded.length
    ? recorded.reduce((a, b) => a + b, 0) / recorded.length
    : null;
}
export default function Dashboard({
  items,
  open,
}: {
  items: Run[];
  open: (r: Run) => void;
}) {
  const ranked = [...items].sort((a, b) => b.accuracy - a.accuracy);
  const best = ranked[0];
  const models = new Set(items.map((r) => keyOf(r.modelName)));
  const stats = [
    {
      label: "Total runs",
      icon: FlaskConical,
      value: items.length,
      accent: "violet",
    },
    {
      label: "Best accuracy",
      icon: Trophy,
      value: percent(best.accuracy),
      accent: "mint",
    },
    {
      label: "Avg. F1 score",
      icon: Activity,
      value: percent(average(items.map((r) => r.f1Score))),
      accent: "blue",
    },
    {
      label: "Avg. training time",
      icon: Timer,
      value: duration(average(items.map((r) => r.trainingTimeSeconds))),
      accent: "amber",
    },
  ];
  return (
    <>
      <div className="stats">
        {stats.map(({ label, icon: Icon, value, accent }) => (
          <div key={label} className="stat panel">
            <span className={"tile " + accent}>
              <Icon />
            </span>
            <div>
              <small>{label}</small>
              <strong>{value}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="graphs">
        <Trend items={items} open={open} />
        <section className="panel leaders">
          <div className="panelTitle">
            <h2>Top runs</h2>
            <small>By accuracy</small>
          </div>
          <div className="leaderList">
            {ranked.slice(0, 3).map((r, i) => (
              <button className="leader" key={r._id} onClick={() => open(r)}>
                <span className={"medal " + ["gold", "silver", "bronze"][i]}>
                  <Medal />
                </span>
                <span className="cut">
                  {r.modelName}
                  <small className="cut">{r.name}</small>
                </span>
                <b>{percent(r.accuracy)}</b>
                <ChevronRight />
              </button>
            ))}
          </div>
          <small className="leaderFoot">
            {models.size} model{models.size === 1 ? "" : "s"} across{" "}
            {items.length} run{items.length === 1 ? "" : "s"}
          </small>
        </section>
      </div>
    </>
  );
}
