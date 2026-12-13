import { randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname } from "node:path";

interface LedgerEntry {
  type: "reserve" | "settle";
  id: string;
  timestamp: string;
  usd: number;
  runId: string;
  lane: string;
  usageKnown?: boolean;
}

export class Budget {
  private reservations = new Map<string, LedgerEntry>();
  private spent = 0;
  private tail: Promise<void> = Promise.resolve();

  constructor(readonly path: string, readonly limit: number) {
    if (!Number.isFinite(limit) || limit < 0 || limit > 25) {
      throw new Error("DEMO_BUDGET_USD must be between 0 and $25.");
    }
  }

  async load(): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true, mode: 0o700 });
    let text: string;
    try {
      text = await readFile(this.path, "utf8");
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") return;
      throw error;
    }
    for (const line of text.split("\n").filter(Boolean)) {
      const entry = JSON.parse(line) as LedgerEntry;
      if (entry.type === "reserve") {
        this.reservations.set(entry.id, entry);
      } else if (entry.type === "settle" && this.reservations.has(entry.id)) {
        this.reservations.delete(entry.id);
        this.spent += entry.usd;
      }
    }
  }

  summary() {
    const reservedUsd = [...this.reservations.values()].reduce((sum, e) => sum + e.usd, 0);
    return {
      limitUsd: this.limit,
      spentUsd: this.spent,
      reservedUsd,
      availableUsd: Math.max(0, this.limit - this.spent - reservedUsd),
    };
  }

  private serialize<T>(op: () => Promise<T>): Promise<T> {
    const next = this.tail.then(op);
    this.tail = next.then(() => undefined, () => undefined);
    return next;
  }

  reserve(usd: number, runId: string, lane: string): Promise<string> {
    return this.serialize(async () => {
      if (!Number.isFinite(usd) || usd < 0 || usd > this.summary().availableUsd) {
        throw new Error(`Budget guard stopped call (needed $${usd.toFixed(4)}, available $${this.summary().availableUsd.toFixed(4)}).`);
      }
      const entry: LedgerEntry = {
        type: "reserve",
        id: randomUUID(),
        timestamp: new Date().toISOString(),
        usd,
        runId,
        lane,
      };
      await appendFile(this.path, JSON.stringify(entry) + "\n", { mode: 0o600 });
      this.reservations.set(entry.id, entry);
      return entry.id;
    });
  }

  settle(id: string, usd: number | null): Promise<void> {
    return this.serialize(async () => {
      const reservation = this.reservations.get(id);
      if (!reservation) return;
      const charged = usd !== null && Number.isFinite(usd) && usd >= 0 ? usd : reservation.usd;
      const entry: LedgerEntry = {
        ...reservation,
        type: "settle",
        timestamp: new Date().toISOString(),
        usd: charged,
        usageKnown: usd !== null,
      };
      await appendFile(this.path, JSON.stringify(entry) + "\n", { mode: 0o600 });
      this.reservations.delete(id);
      this.spent += charged;
    });
  }
}
