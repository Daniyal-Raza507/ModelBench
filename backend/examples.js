// Synthetic classification results, never represented as real training runs.
const examples = [
  ["Baseline CNN", "CNN", 81.2, 80.3, 94, 0.001, 16],
  ["Feature extraction", "VGG16", 85.6, 84.7, 167, 0.001, 24],
  ["Frozen backbone", "ResNet-50", 84.1, 82.2, 121, 0.01, 12],
  ["Batch normalization", "DenseNet-121", 89.8, 89.1, 225, 0.001, 20],
  ["Cosine decay", "ViT-B/16", 88.3, 87.1, 348, 0.0003, 24],
  ["Learning rate sweep", "ResNet-50", 92.4, 91.8, 234, 0.0001, 30],
  ["Lightweight baseline", "MobileNet V3", 90.7, 89.6, 78, 0.002, 40],
  ["Augmented fine-tune", "EfficientNet-B0", 95.8, 95.1, 186, 0.0001, 32],
  ["Small kernel baseline", "CNN", 73.9, 71.2, 48, 0.01, 15],
  ["Residual blocks", "ResNet-18", 86.2, 85.9, 156, 0.001, 20],
  ["Mixup training", "WideResNet", 91.2, 90.6, 248, 0.001, 40],
];
export function sampleData() {
  return examples.map(
    ([name, modelName, acc, f1, trainingTimeSeconds, lr, epochs], i) => {
      const createdAt = new Date(Date.now() - (examples.length - i) * 86400000);
      return {
        sample: true,
        name,
        modelName,
        datasetName: i < 8 ? "PlantVillage · test v1" : "CIFAR-10 · test",
        accuracy: Math.round(acc * 10) / 1000,
        f1Score: Math.round(f1 * 10) / 1000,
        precision: Math.round(f1 * 10 + 4) / 1000,
        recall: Math.round(f1 * 10 - 4) / 1000,
        trainingTimeSeconds,
        hyperparameters: { learning_rate: lr, epochs, batch_size: 32 },
        notes:
          "Illustrative run for exploring ModelBench. Metrics are synthetic.",
        createdAt,
        updatedAt: createdAt,
      };
    },
  );
}
