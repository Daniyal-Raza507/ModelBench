import mongoose from "mongoose";

const text = (maxlength) => ({
  type: String,
  trim: true,
  required: true,
  maxlength,
});
const metric = { type: Number, min: 0, max: 1 };
const schema = new mongoose.Schema(
  {
    name: text(100),
    modelName: text(80),
    datasetName: text(80),
    hyperparameters: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
      validate: {
        validator: (value) =>
          value !== null &&
          typeof value === "object" &&
          !Array.isArray(value) &&
          Object.keys(value).length <= 40 &&
          Object.entries(value).every(
            ([key, entry]) =>
              /^[a-zA-Z][a-zA-Z0-9_ -]{0,49}$/.test(key) &&
              key !== "constructor" &&
              key !== "prototype" &&
              (typeof entry === "boolean" ||
                Number.isFinite(entry) ||
                (typeof entry === "string" && entry.length <= 160)),
          ),
        message:
          "Use a flat JSON object with up to 40 named parameters. Values must be text, numbers or booleans.",
      },
    },
    accuracy: { ...metric, required: true },
    precision: { ...metric },
    recall: { ...metric },
    f1Score: { ...metric },
    trainingTimeSeconds: {
      type: Number,
      min: 0,
      validate: (v) => v == null || Number.isFinite(v),
    },
    notes: { type: String, trim: true, maxlength: 2000, default: "" },
    sample: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false, versionKey: "revision" },
);
schema.index({ createdAt: -1, _id: -1 });
export const Experiment = mongoose.model("Experiment", schema);

// Check primitive types before Mongoose can coerce, for example, true to 1.
const strings = ["name", "modelName", "datasetName", "notes"];
const numbers = [
  "accuracy",
  "precision",
  "recall",
  "f1Score",
  "trainingTimeSeconds",
];
export function checkPayload(input) {
  if (!input || Array.isArray(input) || typeof input !== "object")
    return "Expected a JSON object.";
  for (const [key, value] of Object.entries(input)) {
    if (strings.includes(key)) {
      if (typeof value !== "string") return key + " must be text.";
    } else if (numbers.includes(key)) {
      if (!Number.isFinite(value) && !(value === null && key !== "accuracy"))
        return key + " must be a number.";
    } else if (key !== "hyperparameters") return "Unexpected field: " + key;
  }
  for (const key of ["name", "modelName", "datasetName", "accuracy"]) {
    if (input[key] == null || input[key] === "") return key + " is required.";
  }
}
