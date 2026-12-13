import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";
import { AzureAccess } from "./azure.js";
import type { Budget } from "./budget.js";
import type { FeedbackItem } from "./dataset.js";
import { FOUNDRY_PRICING, THEME_BY_ID, THEME_CRITERIA_MAP, THEME_IDS } from "./themes.js";

export type LaneId = "decision" | "gpt";

export interface ClassifiedEvent {
  lane: LaneId;
  model: string;
  itemId: number;
  source: string;
  text: string;
  theme: string;
  expectedTheme: string;
  confidence: number | null;
  topProbability: number | null;
  probabilities: Record<string, number> | null;
  requestMs: number;
  elapsedMs: number;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  usdEstimate: number;
}

export interface LaneSummary {
  lane: LaneId;
  model: string;
  completed: number;
  totalTarget: number;
  wallMs: number;
  medianRequestMs: number;
  p90RequestMs: number;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  usdEstimate: number;
  agreementWithExpected: number;
  countsByTheme: Record<string, number>;
}

export interface RaceSummary {
  runId: string;
  recordedAt: string;
  concurrency: number;
  totalItems: number;
  decision: LaneSummary;
  gpt: LaneSummary;
  speedupMultiple: number;
  costSavingMultiple: number;
  perItemDecisionUsd: number;
  perItemGptUsd: number;
}

export interface InspectRequest {
  text: string;
  imageBase64?: string;
  imageFormat?: "png" | "jpeg";
  abstentionThreshold?: number;
  compareSol?: boolean;
}

export interface InspectResponse {
  decision: {
    model: string;
    requestMs: number;
    selectedTheme: string;
    selectedThemeLabel: string;
    abstained: boolean;
    abstentionReason: string | null;
    topProbability: number;
    confidence: number;
    probabilities: Record<string, number>;
    sentimentScore: number;
    sentimentLegend: Record<string, string>;
    sentimentProbabilities: Record<string, number>;
    needsEngineeringTriageProb: number;
    inputTokens: number;
    outputTokens: number;
    usdEstimate: number;
    multimodalUsed: boolean;
  };
  sol?: {
    model: string;
    requestMs: number;
    selectedTheme: string;
    selectedThemeLabel: string;
    inputTokens: number;
    outputTokens: number;
    reasoningTokens: number;
    usdEstimate: number;
  };
  comparison?: {
    speedupMultiple: number;
    costMultiple: number;
    agreed: boolean;
  };
}

export type RaceStreamEvent =
  | { type: "start"; runId: string; totalItems: number; concurrency: number }
  | { type: "item-start"; lane: LaneId; itemId: number; text: string; source: string }
  | { type: "item-done"; result: ClassifiedEvent }
  | { type: "lane-done"; lane: LaneId; completed: number; wallMs: number }
  | { type: "summary"; summary: RaceSummary };

const SOL_INSTRUCTIONS =
  "Sort this Xbox player feedback into the single best-matching research theme.\n\nThemes:\n" +
  Object.entries(THEME_CRITERIA_MAP)
    .map(([id, desc]) => `- ${id}: ${desc}`)
    .join("\n");

const SOL_SCHEMA = {
  type: "object",
  properties: {
    theme: { type: "string", enum: THEME_IDS },
  },
  required: ["theme"],
  additionalProperties: false,
};

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx]!;
}

export function summarizeLane(
  lane: LaneId,
  defaultModel: string,
  events: ClassifiedEvent[],
  totalTarget: number,
  wallMs: number,
): LaneSummary {
  const countsByTheme: Record<string, number> = Object.fromEntries(THEME_IDS.map((id) => [id, 0]));
  let inputTokens = 0;
  let outputTokens = 0;
  let reasoningTokens = 0;
  let usdEstimate = 0;
  let matches = 0;
  const latencies: number[] = [];

  for (const e of events) {
    countsByTheme[e.theme] = (countsByTheme[e.theme] ?? 0) + 1;
    inputTokens += e.inputTokens;
    outputTokens += e.outputTokens;
    reasoningTokens += e.reasoningTokens;
    usdEstimate += e.usdEstimate;
    if (e.theme === e.expectedTheme) matches++;
    latencies.push(e.requestMs);
  }

  return {
    lane,
    model: events[0]?.model ?? defaultModel,
    completed: events.length,
    totalTarget,
    wallMs,
    medianRequestMs: percentile(latencies, 0.5),
    p90RequestMs: percentile(latencies, 0.9),
    inputTokens,
    outputTokens,
    reasoningTokens,
    usdEstimate,
    agreementWithExpected: events.length ? matches / events.length : 0,
    countsByTheme,
  };
}

export class FoundryClassifier {
  private prepared = false;
  readonly decisionDeployment: string;
  readonly solDeployment: string;

  constructor(
    readonly budget: Budget,
    readonly access = new AzureAccess(),
    decisionDeployment = process.env.DECISION_DEPLOYMENT ?? "decision-1-1-demo",
    solDeployment = process.env.SOL_DEPLOYMENT ?? "sol-decision-demo",
    readonly httpFetch: typeof fetch = fetch,
  ) {
    this.decisionDeployment = decisionDeployment;
    this.solDeployment = solDeployment;
  }

  async prepare(): Promise<void> {
    if (this.prepared) return;
    await this.access.prepare();
    this.prepared = true;
  }

  private async postJsonWithRetry(
    url: string,
    body: string,
    signal: AbortSignal,
    maxAttempts = 6,
  ): Promise<{ json: Record<string, unknown>; requestMs: number }> {
    let lastError: unknown = null;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      signal.throwIfAborted();
      const token = await this.access.token();
      const t0 = performance.now();
      try {
        const res = await this.httpFetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "Cache-Control": "no-store",
          },
          body,
          signal: AbortSignal.any([signal, AbortSignal.timeout(45_000)]),
        });
        const requestMs = performance.now() - t0;
        if (res.status === 429 || res.status === 503 || res.status >= 500) {
          const retryHeader = Number(res.headers.get("retry-after"));
          const waitMs = Number.isFinite(retryHeader) && retryHeader > 0
            ? retryHeader * 1000
            : Math.min(8000, 600 * Math.pow(2, attempt)) + Math.random() * 250;
          await sleep(waitMs, undefined, { signal });
          continue;
        }
        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          throw new Error(`HTTP ${res.status}: ${errText.slice(0, 240)}`);
        }
        const json = (await res.json()) as Record<string, unknown>;
        return { json, requestMs };
      } catch (err) {
        lastError = err;
        if (signal.aborted) throw err;
        if (attempt < maxAttempts - 1) {
          await sleep(Math.min(8000, 500 * Math.pow(2, attempt)), undefined, { signal });
        }
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Foundry request failed");
  }

  async classifyDecision(
    item: FeedbackItem,
    runId: string,
    raceStartMs: number,
    signal: AbortSignal,
  ): Promise<ClassifiedEvent> {
    await this.prepare();
    const payload = {
      model: this.decisionDeployment,
      state: {
        nonce: randomUUID().slice(0, 8),
        source: item.source,
        feedback: item.text,
      },
      questions: {
        theme: {
          type: "choice",
          instructions: "Sort this Xbox player feedback into the single best-matching research theme.",
          criteria: THEME_CRITERIA_MAP,
        },
      },
    };
    const body = JSON.stringify(payload);
    const reservation = await this.budget.reserve(0.0002, runId, "decision");
    let usd: number | null = null;
    try {
      const { json, requestMs } = await this.postJsonWithRetry(
        `${this.access.endpoint}/providers/microsoft/v1/systemone`,
        body,
        signal,
      );
      const answers = (json.answers ?? {}) as Record<string, Record<string, unknown>>;
      const themeAns = answers.theme ?? {};
      const choice = String(themeAns.choice ?? "");
      if (!THEME_BY_ID.has(choice)) {
        throw new Error(`Decision-1.1 returned unexpected theme key: ${choice}`);
      }
      const probs = (themeAns.probabilities ?? {}) as Record<string, number>;
      const topProbability = typeof probs[choice] === "number" ? probs[choice]! : null;
      const confidence = typeof themeAns.confidence === "number" ? themeAns.confidence : null;
      const usage = (json.usage ?? {}) as Record<string, number>;
      const inputTokens = Number(usage.input_tokens ?? 0);
      const outputTokens = Number(usage.output_tokens ?? 0);
      usd = (inputTokens * FOUNDRY_PRICING.decisionDataZone.inputPerMillion) / 1_000_000;

      return {
        lane: "decision",
        model: String(json.model ?? "microsoft-decision-1.1"),
        itemId: item.id,
        source: item.source,
        text: item.text,
        theme: choice,
        expectedTheme: item.expectedTheme,
        confidence,
        topProbability,
        probabilities: probs,
        requestMs,
        elapsedMs: performance.now() - raceStartMs,
        inputTokens,
        outputTokens,
        reasoningTokens: 0,
        usdEstimate: usd,
      };
    } finally {
      await this.budget.settle(reservation, usd);
    }
  }

  async classifySol(
    item: FeedbackItem,
    runId: string,
    raceStartMs: number,
    signal: AbortSignal,
  ): Promise<ClassifiedEvent> {
    await this.prepare();
    const payload = {
      model: this.solDeployment,
      store: false,
      prompt_cache_options: { mode: "explicit", ttl: "30m" },
      max_output_tokens: 512,
      reasoning: { effort: "low" },
      instructions: SOL_INSTRUCTIONS,
      input: JSON.stringify({ source: item.source, feedback: item.text }),
      text: {
        format: {
          type: "json_schema",
          name: "xbox_feedback_theme",
          strict: true,
          schema: SOL_SCHEMA,
        },
      },
    };
    const body = JSON.stringify(payload);
    const reservation = await this.budget.reserve(0.012, runId, "gpt");
    let usd: number | null = null;
    try {
      const { json, requestMs } = await this.postJsonWithRetry(
        `${this.access.endpoint}/openai/v1/responses`,
        body,
        signal,
      );
      const outputArr = Array.isArray(json.output) ? json.output : [];
      let rawText = "";
      for (const entry of outputArr) {
        if (entry && typeof entry === "object" && (entry as Record<string, unknown>).type === "message") {
          const content = (entry as Record<string, unknown>).content;
          if (Array.isArray(content)) {
            for (const part of content) {
              if (part && typeof part === "object" && (part as Record<string, unknown>).type === "output_text") {
                rawText += String((part as Record<string, unknown>).text ?? "");
              }
            }
          }
        }
      }
      const parsed = JSON.parse(rawText) as { theme?: string };
      const choice = String(parsed.theme ?? "");
      if (!THEME_BY_ID.has(choice)) {
        throw new Error(`GPT-6.1 Sol returned unexpected theme: ${choice}`);
      }
      const usage = (json.usage ?? {}) as Record<string, unknown>;
      const inputTokens = Number(usage.input_tokens ?? 0);
      const outputTokens = Number(usage.output_tokens ?? 0);
      const outDetails = (usage.output_tokens_details ?? {}) as Record<string, unknown>;
      const reasoningTokens = Number(outDetails.reasoning_tokens ?? 0);
      usd =
        (inputTokens * FOUNDRY_PRICING.solDataZone.inputPerMillion +
          outputTokens * FOUNDRY_PRICING.solDataZone.outputPerMillion) /
        1_000_000;

      return {
        lane: "gpt",
        model: "gpt-6.1-sol",
        itemId: item.id,
        source: item.source,
        text: item.text,
        theme: choice,
        expectedTheme: item.expectedTheme,
        confidence: null,
        topProbability: null,
        probabilities: null,
        requestMs,
        elapsedMs: performance.now() - raceStartMs,
        inputTokens,
        outputTokens,
        reasoningTokens,
        usdEstimate: usd,
      };
    } finally {
      await this.budget.settle(reservation, usd);
    }
  }

  async inspectItem(req: InspectRequest, signal: AbortSignal): Promise<InspectResponse> {
    await this.prepare();
    const runId = `inspect-${randomUUID().slice(0, 8)}`;
    const threshold = Math.min(0.99, Math.max(0.1, req.abstentionThreshold ?? 0.55));
    const hasImage = Boolean(req.imageBase64 && req.imageBase64.length > 32);
    const cleanBase64 = hasImage
      ? req.imageBase64!.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "")
      : undefined;

    const criteriaWithAbstain: Record<string, string> = {
      ...THEME_CRITERIA_MAP,
      cannot_tell: "Unclear, off-topic, spam, or insufficient evidence to assign any Xbox research theme confidently.",
    };

    const payload: Record<string, unknown> = {
      model: this.decisionDeployment,
      state: hasImage
        ? `Player feedback: ${req.text.trim() || "(Screenshot attached with no caption)"}\nPlayer screenshot: image:player_capture`
        : { feedback: req.text.trim() },
      ...(hasImage
        ? {
            assets: {
              player_capture: {
                type: "image",
                format: req.imageFormat === "jpeg" ? "jpeg" : "png",
                data_base64: cleanBase64,
              },
            },
          }
        : {}),
      questions: {
        theme: {
          type: "choice",
          instructions:
            "Sort this Xbox player feedback (and screenshot if present) into the single best-matching research theme, or select cannot_tell if ambiguous or unrelated.",
          criteria: criteriaWithAbstain,
        },
        sentiment: {
          type: "score",
          instructions: "Rate the player's overall sentiment and excitement level.",
          criteria: ["Frustrated", "Mixed", "Positive", "Thrilled"],
        },
        needs_engineering_triage: {
          type: "noul",
          instructions: "Does this feedback report a technical bug, performance hitch, crash, or device compatibility problem requiring engineering follow-up?",
          criteria: {
            true: "Reports FPS drops, stutters, crashes, visual glitches, or hardware/device issues",
            false: "General gameplay, art, content, or feature opinion without a technical defect",
          },
        },
      },
    };

    const reservation = await this.budget.reserve(0.0005, runId, "decision-inspect");
    let decisionUsd: number | null = null;
    let decisionResult: InspectResponse["decision"];

    try {
      const { json, requestMs } = await this.postJsonWithRetry(
        `${this.access.endpoint}/providers/microsoft/v1/systemone`,
        JSON.stringify(payload),
        signal,
      );
      const answers = (json.answers ?? {}) as Record<string, Record<string, unknown>>;
      const themeAns = answers.theme ?? {};
      const sentAns = answers.sentiment ?? {};
      const bugAns = answers.needs_engineering_triage ?? {};

      const rawChoice = String(themeAns.choice ?? "cannot_tell");
      const probs = (themeAns.probabilities ?? {}) as Record<string, number>;
      const topProbability = typeof probs[rawChoice] === "number" ? probs[rawChoice]! : 0;
      const confidence = typeof themeAns.confidence === "number" ? themeAns.confidence : 0;
      const abstained = rawChoice === "cannot_tell" || topProbability < threshold;
      const abstentionReason = rawChoice === "cannot_tell"
        ? "Model explicitly selected abstention option (cannot_tell)."
        : topProbability < threshold
          ? `Top probability ${(topProbability * 100).toFixed(1)}% is below operating threshold ${(threshold * 100).toFixed(0)}% — escalated for human review.`
          : null;

      const usage = (json.usage ?? {}) as Record<string, number>;
      const inputTokens = Number(usage.input_tokens ?? 0);
      const outputTokens = Number(usage.output_tokens ?? 0);
      decisionUsd = (inputTokens * FOUNDRY_PRICING.decisionDataZone.inputPerMillion) / 1_000_000;

      const themeDef = THEME_BY_ID.get(rawChoice);
      decisionResult = {
        model: String(json.model ?? "microsoft-decision-1.1"),
        requestMs,
        selectedTheme: abstained ? "abstained" : rawChoice,
        selectedThemeLabel: abstained
          ? "Abstained / Escalate to Researcher"
          : (themeDef?.label ?? rawChoice),
        abstained,
        abstentionReason,
        topProbability,
        confidence,
        probabilities: probs,
        sentimentScore: Number(sentAns.score ?? 0),
        sentimentLegend: (sentAns.legend ?? {}) as Record<string, string>,
        sentimentProbabilities: (sentAns.probabilities ?? {}) as Record<string, number>,
        needsEngineeringTriageProb: Number(bugAns.noul ?? 0),
        inputTokens,
        outputTokens,
        usdEstimate: decisionUsd,
        multimodalUsed: hasImage,
      };
    } finally {
      await this.budget.settle(reservation, decisionUsd);
    }

    if (!req.compareSol || hasImage || !this.solDeployment.trim()) {
      return { decision: decisionResult };
    }

    const syntheticItem: FeedbackItem = {
      id: 0,
      source: "Survey",
      text: req.text.trim(),
      expectedTheme: decisionResult.selectedTheme,
    };
    const solEvent = await this.classifySol(syntheticItem, runId, performance.now(), signal);
    const solLabel = THEME_BY_ID.get(solEvent.theme)?.label ?? solEvent.theme;

    return {
      decision: decisionResult,
      sol: {
        model: solEvent.model,
        requestMs: solEvent.requestMs,
        selectedTheme: solEvent.theme,
        selectedThemeLabel: solLabel,
        inputTokens: solEvent.inputTokens,
        outputTokens: solEvent.outputTokens,
        reasoningTokens: solEvent.reasoningTokens,
        usdEstimate: solEvent.usdEstimate,
      },
      comparison: {
        speedupMultiple: decisionResult.requestMs > 0 ? solEvent.requestMs / decisionResult.requestMs : 1,
        costMultiple: decisionResult.usdEstimate > 0 ? solEvent.usdEstimate / decisionResult.usdEstimate : 1,
        agreed: !decisionResult.abstained && decisionResult.selectedTheme === solEvent.theme,
      },
    };
  }

  async runRace(options: {
    items: readonly FeedbackItem[];
    concurrency?: number;
    stopSolOnDecisionDone?: boolean;
    onEvent?: (ev: RaceStreamEvent) => void;
    signal: AbortSignal;
  }): Promise<{ summary: RaceSummary; decisionEvents: ClassifiedEvent[]; gptEvents: ClassifiedEvent[] }> {
    await this.prepare();
    const runId = `race-${randomUUID().slice(0, 8)}`;
    const concurrency = Math.max(1, Math.min(12, options.concurrency ?? 6));
    const stopSolOnDecisionDone = options.stopSolOnDecisionDone ?? true;
    const items = options.items;

    options.onEvent?.({ type: "start", runId, totalItems: items.length, concurrency });

    const raceStartMs = performance.now();
    const solAbort = new AbortController();
    const combinedSolSignal = AbortSignal.any([options.signal, solAbort.signal]);

    const decisionEvents: ClassifiedEvent[] = [];
    const gptEvents: ClassifiedEvent[] = [];
    let decisionWallMs = 0;
    let gptWallMs = 0;

    const runPool = async (lane: LaneId, laneSignal: AbortSignal) => {
      let nextIdx = 0;
      const worker = async () => {
        while (!laneSignal.aborted) {
          const idx = nextIdx++;
          if (idx >= items.length) break;
          const item = items[idx]!;
          options.onEvent?.({ type: "item-start", lane, itemId: item.id, text: item.text, source: item.source });
          try {
            const result = lane === "decision"
              ? await this.classifyDecision(item, runId, raceStartMs, laneSignal)
              : await this.classifySol(item, runId, raceStartMs, laneSignal);
            if (lane === "decision") decisionEvents.push(result);
            else gptEvents.push(result);
            options.onEvent?.({ type: "item-done", result });
          } catch (err) {
            if (laneSignal.aborted) break;
            console.warn(`[${lane}] item #${item.id} failed after retries:`, err instanceof Error ? err.message : err);
          }
        }
      };

      try {
        await Promise.all(Array.from({ length: concurrency }, () => worker()));
      } finally {
        const wallMs = performance.now() - raceStartMs;
        if (lane === "decision") {
          decisionWallMs = wallMs;
          options.onEvent?.({ type: "lane-done", lane: "decision", completed: decisionEvents.length, wallMs });
          if (stopSolOnDecisionDone) {
            solAbort.abort();
          }
        } else {
          gptWallMs = wallMs;
          options.onEvent?.({ type: "lane-done", lane: "gpt", completed: gptEvents.length, wallMs });
        }
      }
    };

    await Promise.allSettled([
      runPool("decision", options.signal),
      ...(this.solDeployment.trim() ? [runPool("gpt", combinedSolSignal)] : []),
    ]);

    if (!decisionWallMs) decisionWallMs = performance.now() - raceStartMs;
    if (!gptWallMs) gptWallMs = performance.now() - raceStartMs;

    const decisionSummary = summarizeLane("decision", "microsoft-decision-1.1", decisionEvents, items.length, decisionWallMs);
    const gptSummary = summarizeLane("gpt", "gpt-6.1-sol", gptEvents, items.length, gptWallMs);

    const decisionRate = decisionSummary.completed / Math.max(1, decisionSummary.wallMs);
    const gptRate = gptSummary.completed > 0 ? gptSummary.completed / Math.max(1, gptSummary.wallMs) : 0;
    const speedupMultiple = gptRate > 0 ? decisionRate / gptRate : 0;

    const perItemDecisionUsd = decisionSummary.completed > 0 ? decisionSummary.usdEstimate / decisionSummary.completed : 0;
    const perItemGptUsd = gptSummary.completed > 0 ? gptSummary.usdEstimate / gptSummary.completed : 0;
    const costSavingMultiple = perItemDecisionUsd > 0 ? perItemGptUsd / perItemDecisionUsd : 0;

    const summary: RaceSummary = {
      runId,
      recordedAt: new Date().toISOString(),
      concurrency,
      totalItems: items.length,
      decision: decisionSummary,
      gpt: gptSummary,
      speedupMultiple,
      costSavingMultiple,
      perItemDecisionUsd,
      perItemGptUsd,
    };

    options.onEvent?.({ type: "summary", summary });
    return { summary, decisionEvents, gptEvents };
  }
}
