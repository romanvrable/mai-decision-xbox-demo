import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Budget } from "../src/budget.js";
import { FoundryClassifier, summarizeLane } from "../src/classifier.js";
import { buildXboxFeedbackDataset, XBOX_DATASET_605 } from "../src/dataset.js";
import { startServer } from "../src/server.js";
import { THEME_IDS, XBOX_THEMES } from "../src/themes.js";

test("Xbox Research dataset has 605 items matching the exact 12 Ignite 2026 themes", () => {
  assert.equal(XBOX_THEMES.length, 12);
  assert.equal(XBOX_DATASET_605.length, 605);

  const counts = new Map<string, number>();
  for (const item of XBOX_DATASET_605) {
    assert.ok(item.text.length > 15, "Every feedback item must have non-trivial text");
    counts.set(item.expectedTheme, (counts.get(item.expectedTheme) ?? 0) + 1);
  }

  for (const theme of XBOX_THEMES) {
    assert.equal(counts.get(theme.id), theme.targetCount, `Theme ${theme.id} count mismatch`);
  }

  // Deterministic across runs
  const second = buildXboxFeedbackDataset();
  assert.deepEqual(second.slice(0, 15), XBOX_DATASET_605.slice(0, 15));
});

test("Budget reserve and settle enforce spending ceiling", async () => {
  const dir = await mkdtemp(join(tmpdir(), "xbox-budget-test-"));
  try {
    const ledgerPath = join(dir, "ledger.jsonl");
    const budget = new Budget(ledgerPath, 0.05);
    await budget.load();

    const r1 = await budget.reserve(0.02, "run-1", "decision");
    assert.equal(budget.summary().reservedUsd, 0.02);
    await budget.settle(r1, 0.005);
    assert.equal(budget.summary().spentUsd, 0.005);

    await assert.rejects(() => budget.reserve(0.06, "run-1", "gpt"), /Budget guard/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("FoundryClassifier parses SystemOne choice/score/noul and abstention threshold", async () => {
  const dir = await mkdtemp(join(tmpdir(), "xbox-cls-test-"));
  try {
    const budget = new Budget(join(dir, "ledger.jsonl"), 1);
    await budget.load();

    const fakeAccess = {
      subscription: "test-sub",
      resourceGroup: "rg-test",
      accountName: "acct-test",
      endpoint: "https://acct-test.cognitiveservices.azure.com",
      prepare: async () => {},
      token: async () => "fake-token",
      inspectDeployment: async () => ({
        deployment: "decision-1-1-demo",
        model: "Microsoft-Decision-1.1",
        version: "1",
        sku: "DataZoneStandard",
        state: "Succeeded",
      }),
    };

    const fakeFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/providers/microsoft/v1/systemone")) {
        const probs = Object.fromEntries(THEME_IDS.map((id) => [id, id === "new_world_hype" ? 0.89 : 0.01]));
        return new Response(
          JSON.stringify({
            model: "microsoft-decision-1.1",
            answers: {
              theme: {
                type: "choice",
                choice: "new_world_hype",
                confidence: 0.88,
                probabilities: { ...probs, cannot_tell: 0.0 },
              },
              sentiment: {
                type: "score",
                score: 2.75,
                confidence: 0.8,
                legend: { "0": "Frustrated", "1": "Mixed", "2": "Positive", "3": "Thrilled" },
                probabilities: { "0": 0.0, "1": 0.05, "2": 0.15, "3": 0.8 },
              },
              needs_engineering_triage: {
                type: "noul",
                noul: 0.02,
              },
            },
            usage: { input_tokens: 220, output_tokens: 3 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      throw new Error(`Unexpected URL ${url}`);
    };

    const classifier = new FoundryClassifier(
      budget,
      fakeAccess as never,
      "decision-1-1-demo",
      "sol-decision-demo",
      fakeFetch,
    );

    const ac = new AbortController();
    const normal = await classifier.inspectItem(
      { text: "Hyped for the new dimension!", abstentionThreshold: 0.55, compareSol: false },
      ac.signal,
    );
    assert.equal(normal.decision.abstained, false);
    assert.equal(normal.decision.selectedTheme, "new_world_hype");
    assert.equal(normal.decision.sentimentScore, 2.75);

    const escalated = await classifier.inspectItem(
      { text: "Hyped for the new dimension!", abstentionThreshold: 0.95, compareSol: false },
      ac.signal,
    );
    assert.equal(escalated.decision.abstained, true);

    const summary = summarizeLane("decision", "microsoft-decision-1.1", [], 605, 1000);
    assert.equal(summary.completed, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("Server enforces DEMO_ACCESS_CODE on paid live endpoints while keeping Replay free", async () => {
  const prevCode = process.env.DEMO_ACCESS_CODE;
  process.env.DEMO_ACCESS_CODE = "test-pin-999";
  const { server, port } = await startServer(0, "127.0.0.1");
  try {
    const cfgRes = await fetch(`http://127.0.0.1:${port}/api/config`);
    assert.equal(cfgRes.status, 200);
    const cfg = (await cfgRes.json()) as { authRequired: boolean };
    assert.equal(cfg.authRequired, true);

    const noPinRes = await fetch(`http://127.0.0.1:${port}/api/inspect`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "hello" }),
    });
    assert.equal(noPinRes.status, 401);

    const wrongPinStream = await fetch(`http://127.0.0.1:${port}/api/race/stream?key=wrong`);
    assert.equal(wrongPinStream.status, 401);
  } finally {
    if (prevCode === undefined) delete process.env.DEMO_ACCESS_CODE;
    else process.env.DEMO_ACCESS_CODE = prevCode;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
