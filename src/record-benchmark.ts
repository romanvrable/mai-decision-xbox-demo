import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Budget } from "./budget.js";
import { FoundryClassifier } from "./classifier.js";
import { XBOX_DATASET_605 } from "./dataset.js";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

async function main() {
  const countArg = Number(process.argv[2] ?? "605");
  const concurrencyArg = Number(process.argv[3] ?? "8");
  const count = Number.isFinite(countArg) && countArg > 0 ? Math.min(605, countArg) : 605;
  const concurrency = Number.isFinite(concurrencyArg) && concurrencyArg > 0 ? Math.min(12, concurrencyArg) : 8;

  const budget = new Budget(join(rootDir, "runs", "budget-ledger.jsonl"), Number(process.env.DEMO_BUDGET_USD ?? "5"));
  await budget.load();

  const classifier = new FoundryClassifier(budget);
  console.log(`Starting live Foundry race on ${count} Xbox feedback items (concurrency=${concurrency})...`);

  let lastLog = 0;
  let decDone = 0;
  let gptDone = 0;
  const ac = new AbortController();
  const { summary, decisionEvents, gptEvents } = await classifier.runRace({
    items: XBOX_DATASET_605.slice(0, count),
    concurrency,
    stopSolOnDecisionDone: true,
    signal: ac.signal,
    onEvent: (ev) => {
      if (ev.type === "item-done") {
        if (ev.result.lane === "decision") decDone++;
        else gptDone++;
        const now = Date.now();
        if (now - lastLog > 1500) {
          lastLog = now;
          console.log(
            `  [progress] Decision-1.1=${decDone}/${count} | GPT-6.1 Sol=${gptDone}/${count}`,
          );
        }
      } else if (ev.type === "lane-done") {
        console.log(`  [lane-done] ${ev.lane}: ${ev.completed} items in ${(ev.wallMs / 1000).toFixed(2)}s`);
      }
    },
  });

  const output = {
    summary,
    decisionEvents: [...decisionEvents].sort((a, b) => a.elapsedMs - b.elapsedMs),
    gptEvents: [...gptEvents].sort((a, b) => a.elapsedMs - b.elapsedMs),
  };

  const outPath = join(rootDir, "data", "measured-ignite-605.json");
  await writeFile(outPath, JSON.stringify(output, null, 2), "utf8");

  console.log("\n=== Measured Ignite 2026 Xbox Demo Summary ===");
  console.log(`Decision-1.1: ${summary.decision.completed} items in ${(summary.decision.wallMs / 1000).toFixed(2)}s (p50 ${summary.decision.medianRequestMs.toFixed(0)}ms, $${summary.decision.usdEstimate.toFixed(5)})`);
  console.log(`GPT-6.1 Sol : ${summary.gpt.completed} items in ${(summary.gpt.wallMs / 1000).toFixed(2)}s (p50 ${summary.gpt.medianRequestMs.toFixed(0)}ms, $${summary.gpt.usdEstimate.toFixed(5)})`);
  console.log(`Throughput speedup: ${summary.speedupMultiple.toFixed(1)}x faster`);
  console.log(`Per-item cost ratio: ${summary.costSavingMultiple.toFixed(1)}x cheaper`);
  console.log(`Saved to ${outPath}`);
}

main().catch((err) => {
  console.error("Benchmark recording failed:", err);
  process.exit(1);
});
