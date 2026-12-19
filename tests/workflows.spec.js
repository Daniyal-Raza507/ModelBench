import { test, expect } from "@playwright/test";

test("compare, filter, record, edit and delete runs", async ({ page }) => {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const field = (name) => dialog.locator('[name="' + name + '"]');
  const capture = async (name) => {
    if (process.env.SCREENSHOTS)
      await page.screenshot({ path: "docs/" + name + ".png", fullPage: true });
  };
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto("/");
  await expect(page.getByText("Local MongoDB")).toBeVisible();
  await page
    .getByLabel("Dataset and split")
    .selectOption("PlantVillage · test v1");
  await expect(page.getByRole("checkbox")).toHaveCount(8);
  await page.evaluate(() => document.fonts.ready);
  await capture("overview");
  await button("F1 score").click();
  await expect(button("Augmented fine-tune 95.1%")).toBeVisible();
  await page.getByLabel("Search runs").fill("baseline");
  await expect(page.getByRole("checkbox")).toHaveCount(2);
  const download = page.waitForEvent("download");
  await button("Download JSON").click();
  const file = await download;
  const content = await (
    await import("node:fs/promises")
  ).readFile(await file.path(), "utf8");
  expect(JSON.parse(content)).toHaveLength(2);
  await page.getByLabel("Search runs").clear();
  await page.getByLabel("Model filter").selectOption("ResNet-50");
  await expect(page.getByRole("checkbox")).toHaveCount(2);
  await page.getByLabel("Model filter").selectOption("");
  await page.getByLabel("Sort runs").selectOption("Fastest");
  await expect(page.locator(".runs tbody tr").first()).toContainText(
    "Lightweight baseline",
  );
  await page.getByLabel("Sort runs").selectOption("Newest first");
  for (const name of [
    "Augmented fine-tune",
    "Lightweight baseline",
    "Learning rate sweep",
  ])
    await page.getByLabel("Select " + name).check();
  await button("Compare runs").click();
  await expect(page.locator(".comparison")).toContainText("EfficientNet-B0");
  await expect(page.locator(".comparison")).toContainText("learning_rate");
  await capture("comparison");
  await button("Back to experiments").click();
  await page.getByLabel("Dataset and split").selectOption("CIFAR-10 · test");
  await expect(page.getByRole("checkbox")).toHaveCount(3);
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await button("New experiment").click();
  await field("name").fill("First result");
  await field("modelName").fill("CNN");
  await field("datasetName").fill("Leaves v1");
  await field("accuracy").fill("90.67");
  await field("hyperparameters").fill("bad JSON");
  await button("Save experiment").click();
  await expect(page.getByRole("alert")).toContainText(
    "Invalid hyperparameters",
  );
  await field("hyperparameters").fill('{"epochs": 25}');
  await button("Save experiment").click();
  await expect(button("First result")).toBeVisible();
  await expect(page.locator(".runs")).toContainText("90.67%");
  await page.reload();
  await expect(page.getByLabel("Dataset and split")).toHaveValue("Leaves v1");
  await button("First result").click();
  await expect(dialog).toContainText("epochs");
  await button("Edit experiment").click();
  await field("accuracy").fill("99");
  await button("Save changes").click();
  await expect(page.locator(".runs")).toContainText("99.0%");
  await page.setViewportSize({ width: 390, height: 844 });
  await button("Delete First result").click();
  await button("Cancel").click();
  await expect(button("First result")).toBeVisible();
  await button("Delete First result").click();
  await button("Delete experiment").click();
  await expect(page.getByLabel("Dataset and split")).toHaveValue(
    "PlantVillage · test v1",
  );
  await expect(button("First result")).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(8);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(0, 0);
  await page.waitForTimeout(250);
  if (process.env.SCREENSHOTS) {
    await page.getByRole("status").waitFor({ state: "hidden" });
    await page.screenshot({ path: "docs/mobile.png" });
  }
});
