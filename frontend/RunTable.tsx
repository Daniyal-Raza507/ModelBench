import { Run, percent, duration, date } from "./model";
import { Pencil, Trash2 } from "lucide-react";
import { View } from "./RunDialog";

type Props = {
  visible: Run[];
  best: number;
  selectedIds: string[];
  setSelected: (ids: string[]) => void;
  setView: (v: View) => void;
};
export default function RunTable({
  visible,
  best,
  selectedIds,
  setSelected,
  setView,
}: Props) {
  return (
    <div className="tableWrap">
      <table className="runs">
        <thead>
          <tr>
            <th aria-label="Select runs"></th>
            <th>Experiment</th>
            <th>Model</th>
            <th>Accuracy</th>
            <th>F1 score</th>
            <th>Training time</th>
            <th>Recorded</th>
            <th aria-label="Actions"></th>
          </tr>
        </thead>
        <tbody>
          {visible.map((r) => {
            const checked = selectedIds.includes(r._id);
            return (
              <tr key={r._id} className={checked ? "selected" : ""}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={"Select " + r.name}
                    disabled={!checked && selectedIds.length >= 4}
                    checked={checked}
                    onChange={() =>
                      setSelected(
                        checked
                          ? selectedIds.filter((id) => id !== r._id)
                          : [...selectedIds, r._id],
                      )
                    }
                  />
                </td>
                <td>
                  <button
                    className="link runName"
                    title={r.name}
                    onClick={() => setView({ mode: "view", run: r })}
                  >
                    {r.name}
                  </button>
                </td>
                <td>
                  <span className="tag">{r.modelName}</span>
                </td>
                <td className={r.accuracy === best ? "high" : ""}>
                  {percent(r.accuracy)}
                </td>
                <td>{percent(r.f1Score)}</td>
                <td>{duration(r.trainingTimeSeconds)}</td>
                <td className="muted">{date(r.createdAt)}</td>
                <td>
                  <div className="inline">
                    <button
                      className="icon"
                      title="Edit"
                      aria-label={"Edit " + r.name}
                      onClick={() => setView({ mode: "edit", run: r })}
                    >
                      <Pencil />
                    </button>
                    <button
                      className="icon dangerHover"
                      title="Delete"
                      aria-label={"Delete " + r.name}
                      onClick={() => setView({ mode: "delete", run: r })}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
