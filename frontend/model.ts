export type Fields = {
  name: string;
  modelName: string;
  datasetName: string;
  accuracy: number;
  precision: number | null;
  recall: number | null;
  f1Score: number | null;
  trainingTimeSeconds: number | null;
  hyperparameters: Record<string, string | number | boolean>;
  notes: string;
};
export type Run = Fields & {
  _id: string;
  createdAt: string;
  updatedAt: string;
  sample: boolean;
  revision: number;
};
export type Inventory = { items: Run[]; storage: string };
export const scores = ["accuracy", "precision", "recall", "f1Score"] as const;
export type Score = (typeof scores)[number];
export const labels = {
  accuracy: "Accuracy",
  precision: "Precision",
  recall: "Recall",
  f1Score: "F1 score",
};
export function percent(v: number | null) {
  if (v == null) return "—";
  const digits = Math.round(v * 10000) % 10 === 0 ? 1 : 2;
  return (v * 100).toFixed(digits) + "%";
}
export function duration(s: number | null) {
  if (s == null) return "—";
  if (s < 60) return Number(s.toFixed(2)) + "s";
  const rounded = Math.round(s);
  return (
    Math.floor(rounded / 60) +
    "m " +
    String(rounded % 60).padStart(2, "0") +
    "s"
  );
}
export const date = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export const keyOf = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

export async function api<T>(
  path = "",
  method = "GET",
  data?: Fields,
  revision?: number,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (data) headers["Content-Type"] = "application/json";
  if (revision != null) headers["X-Revision"] = String(revision);
  const res = await fetch("/api/experiments" + path, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok || !body)
    throw new Error(
      body?.error || "Server unavailable. Check the terminal and retry.",
    );
  return body;
}
