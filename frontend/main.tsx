import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Columns2,
  Plus,
  CircleHelp,
  Search,
  Database,
  ChevronDown,
  RefreshCw,
  ArrowUpDown,
  Check,
  SlidersHorizontal,
  Download,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import RunTable from "./RunTable";
import Dashboard from "./Dashboard";
import Comparison from "./Comparison";
import RunDialog, { View } from "./RunDialog";
import { Run, Inventory, api, keyOf } from "./model";

function exportData(items: Run[]) {
  const blob = new Blob([JSON.stringify(items, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "modelbench-runs.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type Tab = "overview" | "compare";
function App() {
  const [inventory, setInventory] = useState<Inventory>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dataset, setDataset] = useState(
    () => localStorage.getItem("mb:dataset") || "",
  );
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("Newest first");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("overview");
  const [view, setView] = useState<View | null>(null);
  const requestId = useRef(0);
  const list = useRef<HTMLElement>(null);
  const runs = inventory?.items ?? [];
  const labels = new Map<string, string>();
  const counts = new Map<string, number>();
  for (const run of runs) {
    const key = keyOf(run.datasetName);
    labels.set(key, run.datasetName);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const datasets = [...labels.values()].sort(
    (a, b) => counts.get(keyOf(b))! - counts.get(keyOf(a))!,
  );
  const current = labels.get(keyOf(dataset)) ?? datasets[0] ?? "";
  const items = runs.filter((r) => keyOf(r.datasetName) === keyOf(current));
  const checks = items.filter((r) => selected.includes(r._id));
  const selectedIds = checks.map((r) => r._id);
  const models = [...new Set(items.map((r) => r.modelName))].sort();
  const search = query.trim().toLowerCase();
  const visible = items.filter(
    (r) =>
      (!models.includes(filter) || filter === r.modelName) &&
      [r.name, r.modelName, r.notes].some((v) =>
        v.toLowerCase().includes(search),
      ),
  );
  if (sort === "Best accuracy") visible.sort((a, b) => b.accuracy - a.accuracy);
  if (sort === "Fastest")
    visible.sort(
      (a, b) =>
        (a.trainingTimeSeconds ?? Infinity) -
        (b.trainingTimeSeconds ?? Infinity),
    );
  if (sort === "Oldest first") visible.reverse();

  async function load() {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const data = await api<Inventory>();
      if (id !== requestId.current) return;
      setInventory(data);
      setError("");
    } catch (err) {
      if (id === requestId.current) setError((err as Error).message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (current) localStorage.setItem("mb:dataset", current);
  }, [current]);
  useEffect(() => {
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  function switchDataset(next: string) {
    setDataset(next);
    setQuery("");
    setFilter("");
    setSelected([]);
    setSort("Newest first");
    setTab("overview");
  }
  function saved(message: string, run?: Run) {
    setView(null);
    setNotice(message);
    if (run) switchDataset(run.datasetName);
    else {
      setTab("overview");
      setDataset(current);
    }
    void load();
  }
  function open(run: Run) {
    setView({ mode: "view", run });
  }
  function compare() {
    if (checks.length < 2) {
      setNotice("Select 2–4 runs using the checkboxes in the run list.");
      list.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }
    setTab("compare");
    window.scrollTo(0, 0);
  }
  return (
    <>
      <header>
        <div className="shell nav">
          <button className="brand" onClick={() => setTab("overview")}>
            <img src="/mark.svg" alt="" />
            ModelBench
          </button>
          <nav>
            <button
              aria-pressed={tab === "overview"}
              onClick={() => setTab("overview")}
            >
              <LayoutDashboard />
              Overview
            </button>
            <button aria-pressed={tab === "compare"} onClick={compare}>
              <Columns2 />
              Compare
              {checks.length > 0 && (
                <span className="count">{checks.length}</span>
              )}
            </button>
          </nav>
          <span className={"connection " + (error ? "offline" : "")}>
            {error ? "Disconnected" : (inventory?.storage ?? "Connecting")}
          </span>
          <button
            className="icon"
            title="About ModelBench"
            aria-label="Help"
            onClick={() => setView({ mode: "help" })}
          >
            <CircleHelp />
          </button>
        </div>
      </header>
      <main className="shell">
        <div className="intro">
          <div>
            <h1>
              {tab === "overview" ? "Experiment overview" : "Compare runs"}
            </h1>
            <p>
              {tab === "overview"
                ? "Track performance across your classification experiments."
                : current}
            </p>
          </div>
          <div className="toolbar">
            {datasets.length > 0 && tab === "overview" && (
              <label className="selectBox dataset">
                <Database />
                <select
                  aria-label="Dataset and split"
                  value={current}
                  onChange={(e) => switchDataset(e.target.value)}
                >
                  {datasets.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
                <ChevronDown />
              </label>
            )}
            {tab === "overview" && (
              <button
                className="btn primary"
                disabled={!inventory}
                onClick={() => setView({ mode: "create" })}
              >
                <Plus /> New experiment
              </button>
            )}
          </div>
        </div>
        {error && (
          <div role="alert">
            {error}{" "}
            <button className="link" onClick={load}>
              Retry
            </button>
          </div>
        )}
        {!inventory ? (
          !error && <p className="empty">Loading experiments…</p>
        ) : tab === "compare" ? (
          <Comparison
            items={checks}
            open={open}
            back={() => setTab("overview")}
          />
        ) : !items.length ? (
          <div className="panel empty">
            <h2>No experiments yet</h2>
            <p>Choose New experiment to record your first run.</p>
          </div>
        ) : (
          <>
            <Dashboard key={current} items={items} open={open} />
            <section className="panel runList" ref={list}>
              <div className="listHead">
                <h2>
                  Experiment runs{" "}
                  <span className="count">{visible.length}</span>
                </h2>
                <div className="tools">
                  <label className="search">
                    <Search />
                    <input
                      aria-label="Search runs"
                      type="search"
                      placeholder="Search runs…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <label className="selectBox">
                    <SlidersHorizontal />
                    <select
                      aria-label="Model filter"
                      value={models.includes(filter) ? filter : ""}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      <option value="">All models</option>
                      {models.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                  <label className="selectBox">
                    <ArrowUpDown />
                    <select
                      aria-label="Sort runs"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      {[
                        "Newest first",
                        "Oldest first",
                        "Best accuracy",
                        "Fastest",
                      ].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                  <button
                    className="icon boxed"
                    title="Refresh runs"
                    aria-label="Refresh runs"
                    disabled={loading}
                    onClick={load}
                  >
                    <RefreshCw />
                  </button>
                  <button
                    className="icon boxed"
                    title="Download visible runs as JSON"
                    aria-label="Download JSON"
                    disabled={!visible.length}
                    onClick={() => exportData(visible)}
                  >
                    <Download />
                  </button>
                </div>
              </div>
              {checks.length > 0 && (
                <div className="selection">
                  <span>{checks.length} of 4 selected</span>
                  <button className="link" onClick={() => setSelected([])}>
                    Clear
                  </button>
                  <button
                    className="btn primary"
                    disabled={checks.length < 2}
                    onClick={compare}
                  >
                    Compare runs
                  </button>
                </div>
              )}
              <RunTable
                visible={visible}
                best={items.reduce((best, r) => Math.max(best, r.accuracy), 0)}
                selectedIds={selectedIds}
                setSelected={setSelected}
                setView={setView}
              />
              {!visible.length && (
                <div className="empty">
                  No matching runs.{" "}
                  <button
                    className="link"
                    onClick={() => {
                      setQuery("");
                      setFilter("");
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              )}
              <footer>
                Select 2–4 runs to compare.
                {items.some((r) => r.sample) && (
                  <span>Includes synthetic sample data</span>
                )}
              </footer>
            </section>
          </>
        )}
      </main>
      {view && (
        <RunDialog
          view={view}
          dataset={current}
          datasets={datasets}
          close={() => setView(null)}
          reload={load}
          done={saved}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          <Check />
          {notice}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
