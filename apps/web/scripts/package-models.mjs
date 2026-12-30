import { readFile, writeFile } from "node:fs/promises";
import { providers, generatedAt } from "@opencode-ai/models/snapshot";

// Only metadata is sourced from Models.dev. Destinations for credentials are pinned separately.
export async function packageModels(out) {
  const presets = JSON.parse(await readFile("lib/providers.json", "utf8"));
  const catalog = {};
  for (const [id, preset] of Object.entries(presets)) {
    if (id === "custom") continue;
    const models = Object.values(providers[id].models)
      .filter(
        (m) =>
          m.modalities?.input.includes("text") &&
          m.modalities?.output.includes("text") &&
          m.status !== "deprecated" &&
          !/:(batch|tee)$/.test(m.id),
      )
      .sort((a, b) => b.release_date.localeCompare(a.release_date))
      .map((m) => ({
        id: m.id,
        name: m.name,
        vision: m.modalities.input.includes("image"),
        free: m.cost?.input === 0 && m.cost?.output === 0,
      }));
    if (!models.some((m) => m.id === preset.model)) throw new Error("Missing default model for " + id);
    catalog[id] = models;
  }
  await writeFile(out + "/models.json", JSON.stringify({ generatedAt, catalog }));
}
