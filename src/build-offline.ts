import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { XBOX_DATASET_605 } from "./dataset.js";
import { AA_DECISION_INDEX_V2_1, FOUNDRY_PRICING, INTRO_CARD_QUOTE, XBOX_THEMES } from "./themes.js";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

async function main() {
  const [indexHtml, css, appJs, measuredRaw] = await Promise.all([
    readFile(join(rootDir, "web", "index.html"), "utf8"),
    readFile(join(rootDir, "web", "style.css"), "utf8"),
    readFile(join(rootDir, "web", "app.js"), "utf8"),
    readFile(join(rootDir, "data", "measured-ignite-605.json"), "utf8"),
  ]);

  const offlineConfig = {
    themes: XBOX_THEMES,
    introCard: INTRO_CARD_QUOTE,
    totalDatasetItems: XBOX_DATASET_605.length,
    sampleItems: XBOX_DATASET_605.slice(0, 24),
    pricing: FOUNDRY_PRICING,
    aaLeaderboard: AA_DECISION_INDEX_V2_1,
    foundry: {
      ready: false,
      status: "Offline Standalone Bundle (Measured 605 Replay)",
      label: "Offline Bundle · Measured Foundry Run",
    },
    authRequired: false,
    budget: { limitUsd: 0, spentUsd: 0, reservedUsd: 0, availableUsd: 0 },
    hasMeasuredRun: true,
    liveRaceActive: false,
  };

  const shimScript = `<script>
window.__OFFLINE_BUNDLE__ = true;
const __EMBEDDED_CONFIG__ = ${JSON.stringify(offlineConfig)};
const __EMBEDDED_MEASURED__ = ${measuredRaw};
const __origFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input);
  if (url.endsWith("/api/config")) {
    return new Response(JSON.stringify(__EMBEDDED_CONFIG__), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (url.endsWith("/api/measured-run")) {
    return new Response(JSON.stringify(__EMBEDDED_MEASURED__), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  return __origFetch(input, init);
};
</script>`;

  const bundled = indexHtml
    .replace('<link rel="stylesheet" href="/style.css" />', `<style>\n${css}\n</style>`)
    .replace('<script type="module" src="/app.js"></script>', `${shimScript}\n<script type="module">\n${appJs}\n</script>`);

  const outDir = join(rootDir, "deliverables");
  await mkdir(outDir, { recursive: true });
  const outPath = join(outDir, "xbox-decision-ignite-offline.html");
  await writeFile(outPath, bundled, "utf8");
  console.log(`Built standalone offline demo: ${outPath} (${(Buffer.byteLength(bundled) / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
