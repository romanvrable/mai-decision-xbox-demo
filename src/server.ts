import { createHash, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { Budget } from "./budget.js";
import { FoundryClassifier, type InspectRequest } from "./classifier.js";
import { XBOX_DATASET_605 } from "./dataset.js";
import { AA_DECISION_INDEX_V2_1, FOUNDRY_PRICING, INTRO_CARD_QUOTE, XBOX_THEMES } from "./themes.js";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const webDir = join(rootDir, "web");
const measuredRunPath = join(rootDir, "data", "measured-ignite-605.json");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

function sendJson(res: ServerResponse, status: number, body: unknown) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(payload);
}

async function readRequestBody(req: IncomingMessage, maxBytes = 4 * 1024 * 1024): Promise<string> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) throw new Error("Request payload too large.");
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function verifyAccessCode(req: IncomingMessage, url: URL, configuredCode: string | undefined): boolean {
  const expected = configuredCode?.trim();
  if (!expected) return true;
  const headerVal = typeof req.headers["x-demo-key"] === "string" ? req.headers["x-demo-key"] : "";
  const queryVal = url.searchParams.get("key") ?? "";
  const provided = (headerVal || queryVal).trim();
  if (!provided) return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function startServer(
  port = Number(process.env.PORT ?? "8768"),
  host = process.env.HOST ?? "0.0.0.0",
) {
  const accessCode = process.env.DEMO_ACCESS_CODE;
  const budget = new Budget(
    join(rootDir, "runs", "budget-ledger.jsonl"),
    Number(process.env.DEMO_BUDGET_USD ?? "5"),
  );
  await budget.load();
  const classifier = new FoundryClassifier(budget);

  let foundryReady = false;
  let foundryStatusNote = "Checking Azure Foundry connection...";
  classifier.prepare().then(
    () => {
      foundryReady = true;
      foundryStatusNote = `Connected (${classifier.decisionDeployment} vs ${classifier.solDeployment})`;
    },
    (err) => {
      foundryReady = false;
      foundryStatusNote = err instanceof Error ? err.message : "Foundry not connected";
    },
  );

  let liveRaceActive = false;

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
      if (url.pathname === "/ignitemaidecision") url.pathname = "/";
      else if (url.pathname.startsWith("/ignitemaidecision/")) url.pathname = url.pathname.slice("/ignitemaidecision".length);

      if (req.method === "GET" && url.pathname === "/api/config") {
        let hasMeasuredRun = false;
        try {
          const st = await stat(measuredRunPath);
          hasMeasuredRun = st.size > 0;
        } catch {
          hasMeasuredRun = false;
        }
        sendJson(res, 200, {
          themes: XBOX_THEMES,
          introCard: INTRO_CARD_QUOTE,
          totalDatasetItems: XBOX_DATASET_605.length,
          sampleItems: XBOX_DATASET_605.slice(0, 24),
          pricing: FOUNDRY_PRICING,
          aaLeaderboard: AA_DECISION_INDEX_V2_1,
          foundry: {
            ready: foundryReady,
            status: foundryReady ? "Connected · Microsoft Foundry (Sweden Central)" : foundryStatusNote,
            label: "Microsoft Foundry · Sweden Central",
          },
          authRequired: Boolean(accessCode?.trim()),
          budget: budget.summary(),
          hasMeasuredRun,
          liveRaceActive,
        });
        return;
      }

      if ((req.method === "GET" || req.method === "HEAD") && url.pathname === "/api/measured-run") {
        try {
          const raw = await readFile(measuredRunPath, "utf8");
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
          });
          res.end(req.method === "HEAD" ? undefined : raw);
        } catch {
          sendJson(res, 404, { error: "Measured 605-item run not recorded yet." });
        }
        return;
      }

      if (req.method === "GET" && url.pathname === "/api/race/stream") {
        if (!verifyAccessCode(req, url, accessCode)) {
          sendJson(res, 401, { error: "Presenter PIN required for live Foundry API calls." });
          return;
        }
        if (liveRaceActive) {
          sendJson(res, 409, { error: "A live Foundry race is already running." });
          return;
        }
        const countParam = Number(url.searchParams.get("count") ?? "120");
        const count = Number.isFinite(countParam) ? Math.max(12, Math.min(605, countParam)) : 120;
        const concParam = Number(url.searchParams.get("concurrency") ?? "6");
        const concurrency = Number.isFinite(concParam) ? Math.max(1, Math.min(10, concParam)) : 6;
        const stopSol = url.searchParams.get("stopSol") !== "0";

        liveRaceActive = true;
        const ac = new AbortController();
        req.on("close", () => ac.abort());

        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        });

        const sendEvent = (data: unknown) => {
          if (!res.writableEnded) {
            res.write(`data: ${JSON.stringify(data)}\n\n`);
          }
        };

        try {
          await classifier.runRace({
            items: XBOX_DATASET_605.slice(0, count),
            concurrency,
            stopSolOnDecisionDone: stopSol,
            signal: ac.signal,
            onEvent: sendEvent,
          });
        } catch (err) {
          if (!ac.signal.aborted) {
            sendEvent({
              type: "error",
              message: err instanceof Error ? err.message : "Live race failed.",
            });
          }
        } finally {
          liveRaceActive = false;
          if (!res.writableEnded) res.end();
        }
        return;
      }

      if (req.method === "POST" && url.pathname === "/api/inspect") {
        if (!verifyAccessCode(req, url, accessCode)) {
          sendJson(res, 401, { error: "Presenter PIN required for live Foundry API calls." });
          return;
        }
        const raw = await readRequestBody(req);
        const body = JSON.parse(raw) as InspectRequest;
        if ((!body.text || !body.text.trim()) && !body.imageBase64) {
          sendJson(res, 400, { error: "Provide player feedback text or a screenshot." });
          return;
        }
        const ac = new AbortController();
        req.on("close", () => ac.abort());
        const result = await classifier.inspectItem(body, ac.signal);
        sendJson(res, 200, { ...result, budget: budget.summary() });
        return;
      }

      if (req.method === "GET" || req.method === "HEAD") {
        const cleanPath = url.pathname === "/" ? "/index.html" : url.pathname;
        const resolved = normalize(join(webDir, cleanPath));
        if (!resolved.startsWith(webDir)) {
          sendJson(res, 403, { error: "Forbidden" });
          return;
        }
        try {
          const content = await readFile(resolved);
          const mime = MIME_TYPES[extname(resolved)] ?? "application/octet-stream";
          res.writeHead(200, { "Content-Type": mime, "Cache-Control": "no-store" });
          res.end(req.method === "HEAD" ? undefined : content);
          return;
        } catch {
          sendJson(res, 404, { error: "Not found" });
          return;
        }
      }

      sendJson(res, 405, { error: "Method not allowed" });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : "Internal server error",
      });
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => resolve());
  });
  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : port;
  console.log(`Xbox Research Decision-1.1 Demo running at http://${host}:${actualPort}`);
  return { server, port: actualPort };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer().catch((err) => {
    console.error("Server failed to start:", err);
    process.exit(1);
  });
}
