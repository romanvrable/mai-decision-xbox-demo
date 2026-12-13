const API_BASE = window.location.pathname.startsWith("/ignitemaidecision") ? "/ignitemaidecision" : "";
const state = {
  config: null,
  measuredRun: null,
  themeRows: new Map(),
  sortedByTheme: {
    decision: new Map(),
    gpt: new Map(),
  },
  counts: { decision: 0, gpt: 0 },
  particles: [],
  activeTimers: [],
  activeEventSource: null,
  latestSummary: null,
  attachedImageBase64: null,
  attachedImageFormat: "png",
  progressAnim: {
    decisionStart: 0,
    decisionDuration: 240,
    solStart: 0,
    solDuration: 2400,
    decisionActive: false,
    solActive: false,
  },
};

const els = {
  canvas: document.getElementById("particle-canvas"),
  foundryBadge: document.getElementById("foundry-conn-badge"),
  btnReplay: document.getElementById("btn-replay"),
  btnLiveRace: document.getElementById("btn-live-race"),
  liveBatchSize: document.getElementById("live-batch-size"),
  btnPlayground: document.getElementById("btn-open-playground"),
  btnBenchmarks: document.getElementById("btn-open-benchmarks"),
  btnStageOnly: document.getElementById("btn-stage-only"),
  btnRestoreHud: document.getElementById("btn-restore-hud"),
  solStillSorting: document.getElementById("sol-still-sorting"),
  solCounter: document.getElementById("sol-counter"),
  solMicroStats: document.getElementById("sol-micro-stats"),
  solCard: document.getElementById("sol-card"),
  solQuoteText: document.getElementById("sol-quote-text"),
  solProgress: document.getElementById("sol-progress"),
  decisionCard: document.getElementById("decision-card"),
  decisionQuoteText: document.getElementById("decision-quote-text"),
  decisionProgress: document.getElementById("decision-progress"),
  decisionDonePill: document.getElementById("decision-done-pill"),
  decisionCounter: document.getElementById("decision-counter"),
  decisionMicroStats: document.getElementById("decision-micro-stats"),
  themesBoard: document.getElementById("themes-board"),
  telMode: document.getElementById("tel-mode"),
  telSpeedup: document.getElementById("tel-speedup"),
  telCostRatio: document.getElementById("tel-cost-ratio"),
  telDecP50: document.getElementById("tel-dec-p50"),
  telSolP50: document.getElementById("tel-sol-p50"),
  introOverlay: document.getElementById("intro-overlay"),
  introQuote: document.getElementById("intro-card-quote"),
  introPill: document.getElementById("intro-card-pill"),
  themeDrawer: document.getElementById("theme-drawer"),
  themeDrawerTitle: document.getElementById("theme-drawer-title"),
  themeDrawerDesc: document.getElementById("theme-drawer-desc"),
  themeDrawerCounts: document.getElementById("theme-drawer-counts"),
  themeDrawerList: document.getElementById("theme-drawer-list"),
  closeThemeDrawer: document.getElementById("close-theme-drawer"),
  playgroundDrawer: document.getElementById("playground-drawer"),
  closePlayground: document.getElementById("close-playground"),
  inspectForm: document.getElementById("inspect-form"),
  inspectText: document.getElementById("inspect-text"),
  inspectImageInput: document.getElementById("inspect-image-input"),
  uploadLabelText: document.getElementById("upload-label-text"),
  clearImageBtn: document.getElementById("clear-image-btn"),
  imagePreviewWrap: document.getElementById("image-preview-wrap"),
  imagePreview: document.getElementById("image-preview"),
  abstentionSlider: document.getElementById("abstention-slider"),
  thresholdDisplay: document.getElementById("threshold-display"),
  compareSolCheck: document.getElementById("compare-sol-check"),
  inspectSubmitBtn: document.getElementById("inspect-submit-btn"),
  inspectResults: document.getElementById("inspect-results"),
  benchmarksDrawer: document.getElementById("benchmarks-drawer"),
  closeBenchmarks: document.getElementById("close-benchmarks"),
  aaParetoSvg: document.getElementById("aa-pareto-svg"),
  liveSummaryCards: document.getElementById("live-summary-cards"),
};

const ctx = els.canvas.getContext("2d");

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  els.canvas.width = Math.floor(window.innerWidth * dpr);
  els.canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function clearActiveRun() {
  for (const id of state.activeTimers) clearTimeout(id);
  state.activeTimers = [];
  if (state.activeEventSource) {
    state.activeEventSource.close();
    state.activeEventSource = null;
  }
}

function buildThemesBoard(themes) {
  els.themesBoard.innerHTML = "";
  state.themeRows.clear();

  for (const theme of themes) {
    const row = document.createElement("div");
    row.className = "theme-row";
    row.dataset.themeId = theme.id;

    const leftSide = document.createElement("div");
    leftSide.className = "waffle-side waffle-left";

    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "theme-pill";
    pill.textContent = theme.label;
    pill.title = `${theme.label} — Click to inspect sorted feedback`;
    pill.addEventListener("click", () => openThemeDrawer(theme.id));

    const rightSide = document.createElement("div");
    rightSide.className = "waffle-side waffle-right";

    row.append(leftSide, pill, rightSide);
    els.themesBoard.appendChild(row);

    state.themeRows.set(theme.id, { theme, row, leftSide, rightSide, pill });
    state.sortedByTheme.decision.set(theme.id, []);
    state.sortedByTheme.gpt.set(theme.id, []);
  }
}

function resetVisualBoard() {
  clearActiveRun();
  state.counts = { decision: 0, gpt: 0 };
  state.particles = [];
  els.solCounter.textContent = "0";
  els.decisionCounter.textContent = "0";
  els.solMicroStats.textContent = "";
  els.decisionMicroStats.textContent = "";
  els.solStillSorting.classList.add("hidden");
  els.decisionDonePill.classList.add("hidden");
  els.decisionCard.classList.remove("card-finished");
  els.solCard.classList.remove("card-finished");
  els.solProgress.style.width = "0%";
  els.decisionProgress.style.width = "0%";
  state.progressAnim.decisionActive = false;
  state.progressAnim.solActive = false;

  for (const [id, entry] of state.themeRows.entries()) {
    entry.leftSide.innerHTML = "";
    entry.rightSide.innerHTML = "";
    state.sortedByTheme.decision.set(id, []);
    state.sortedByTheme.gpt.set(id, []);
  }
}

function setQuoteCard(lane, text, expectedDurationMs) {
  const formatted = `“${text}”`;
  const now = performance.now();
  if (lane === "decision") {
    els.decisionQuoteText.textContent = formatted;
    state.progressAnim.decisionStart = now;
    state.progressAnim.decisionDuration = Math.max(90, expectedDurationMs);
    state.progressAnim.decisionActive = true;
  } else {
    els.solQuoteText.textContent = formatted;
    state.progressAnim.solStart = now;
    state.progressAnim.solDuration = Math.max(400, expectedDurationMs);
    state.progressAnim.solActive = true;
  }
}

function recordSortedItem(event, spawnParticle = true) {
  const lane = event.lane;
  const rowEntry = state.themeRows.get(event.theme);
  if (!rowEntry) return;

  state.counts[lane] += 1;
  if (lane === "decision") {
    els.decisionCounter.textContent = String(state.counts.decision);
  } else {
    els.solCounter.textContent = String(state.counts.gpt);
  }

  const bucket = state.sortedByTheme[lane].get(event.theme);
  if (bucket) bucket.push(event);

  const container = lane === "decision" ? rowEntry.rightSide : rowEntry.leftSide;
  const tile = document.createElement("span");
  tile.className = `waffle-tile ${lane === "decision" ? "tile-decision" : "tile-sol"}`;
  container.appendChild(tile);

  if (!spawnParticle || state.particles.length > 65) {
    requestAnimationFrame(() => tile.classList.add("visible"));
    return;
  }

  const sourceCard = lane === "decision" ? els.decisionCard : els.solCard;
  const cardRect = sourceCard.getBoundingClientRect();
  const tileRect = tile.getBoundingClientRect();

  const startX = cardRect.left + cardRect.width * (lane === "decision" ? 0.35 + Math.random() * 0.3 : 0.4 + Math.random() * 0.25);
  const startY = cardRect.bottom - 4;
  const endX = tileRect.left + tileRect.width / 2;
  const endY = tileRect.top + tileRect.height / 2;

  const ctrlX = startX * 0.55 + endX * 0.45 + (lane === "decision" ? -28 : 28);
  const ctrlY = Math.min(startY, endY) + Math.abs(endY - startY) * 0.32;

  state.particles.push({
    lane,
    startX,
    startY,
    ctrlX,
    ctrlY,
    endX,
    endY,
    bornAt: performance.now(),
    duration: lane === "decision" ? 260 + Math.random() * 90 : 420,
    tile,
  });
}

function animationLoop(now) {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  if (state.progressAnim.decisionActive) {
    const pct = Math.min(100, ((now - state.progressAnim.decisionStart) / state.progressAnim.decisionDuration) * 100);
    els.decisionProgress.style.width = `${pct}%`;
  }
  if (state.progressAnim.solActive) {
    const pct = Math.min(96, ((now - state.progressAnim.solStart) / state.progressAnim.solDuration) * 100);
    els.solProgress.style.width = `${pct}%`;
  }

  const remaining = [];
  for (const p of state.particles) {
    const t = Math.min(1, (now - p.bornAt) / p.duration);
    const ease = 1 - Math.pow(1 - t, 2.2);
    const inv = 1 - ease;
    const x = inv * inv * p.startX + 2 * inv * ease * p.ctrlX + ease * ease * p.endX;
    const y = inv * inv * p.startY + 2 * inv * ease * p.ctrlY + ease * ease * p.endY;

    ctx.save();
    if (p.lane === "decision") {
      ctx.shadowColor = "rgba(160, 255, 134, 0.85)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#e8ffdf";
    } else {
      ctx.shadowColor = "rgba(255, 255, 255, 0.25)";
      ctx.shadowBlur = 5;
      ctx.fillStyle = "#9aa2ac";
    }
    ctx.beginPath();
    ctx.roundRect(x - 3.5, y - 3.5, 7, 7, 1.5);
    ctx.fill();
    ctx.restore();

    if (t >= 1) {
      p.tile.classList.add("visible");
    } else {
      remaining.push(p);
    }
  }
  state.particles = remaining;

  requestAnimationFrame(animationLoop);
}
requestAnimationFrame(animationLoop);

function updateTelemetryFromSummary(summary, modeLabel) {
  state.latestSummary = summary;
  els.telMode.textContent = modeLabel;
  els.telSpeedup.textContent = summary.speedupMultiple > 0 ? `${summary.speedupMultiple.toFixed(1)}x faster` : "—";
  els.telCostRatio.textContent = summary.costSavingMultiple > 0 ? `${Math.round(summary.costSavingMultiple)}x cheaper` : "—";
  els.telDecP50.textContent = summary.decision.medianRequestMs > 0 ? `${Math.round(summary.decision.medianRequestMs)} ms` : "—";
  els.telSolP50.textContent = summary.gpt.medianRequestMs > 0 ? `${Math.round(summary.gpt.medianRequestMs)} ms` : "—";

  els.decisionMicroStats.textContent =
    `${(summary.decision.wallMs / 1000).toFixed(1)}s · $${summary.decision.usdEstimate.toFixed(4)} total`;
  els.solMicroStats.textContent =
    `${summary.gpt.completed}/${summary.totalItems} sorted · $${summary.gpt.usdEstimate.toFixed(4)} so far`;

  renderBenchmarkSummaryCards(summary);
}

async function playMeasuredRun(withIntro = true) {
  resetVisualBoard();

  if (!state.measuredRun) {
    const res = await fetch(`${API_BASE}/api/measured-run`);
    if (!res.ok) {
      els.solQuoteText.textContent = "Measured 605-item run is still recording or unavailable — try ⚡ Run Live Foundry!";
      els.decisionQuoteText.textContent = "Measured 605-item run is still recording or unavailable — try ⚡ Run Live Foundry!";
      return;
    }
    state.measuredRun = await res.json();
  }

  const { summary, decisionEvents, gptEvents } = state.measuredRun;
  els.telMode.textContent = "Measured Foundry Replay (605 items)";

  const startPlayback = () => {
    els.introOverlay.classList.add("hidden");
    document.body.classList.remove("intro-active");

    // Scale playback cleanly to ~17.5s stage window while preserving exact measured ratios
    const maxDecisionElapsed = Math.max(1, decisionEvents[decisionEvents.length - 1]?.elapsedMs ?? 18000);
    const targetStageMs = 17500;
    const scale = Math.min(1, targetStageMs / maxDecisionElapsed);

    let decUsd = 0;
    decisionEvents.forEach((ev, idx) => {
      const atMs = ev.elapsedMs * scale;
      const nextAt = decisionEvents[idx + 1] ? decisionEvents[idx + 1].elapsedMs * scale : atMs + 120;
      const tQuote = setTimeout(() => {
        setQuoteCard("decision", ev.text, Math.max(80, nextAt - atMs));
      }, Math.max(0, atMs - 95));

      const tDone = setTimeout(() => {
        decUsd += ev.usdEstimate;
        recordSortedItem(ev, idx % 2 === 0 || state.particles.length < 36);
        els.decisionMicroStats.textContent = `p50 ${Math.round(summary.decision.medianRequestMs)}ms · $${decUsd.toFixed(4)}`;
      }, atMs);

      state.activeTimers.push(tQuote, tDone);
    });

    let solUsd = 0;
    gptEvents.forEach((ev, idx) => {
      const atMs = ev.elapsedMs * scale;
      const prevAt = idx > 0 ? gptEvents[idx - 1].elapsedMs * scale : 0;
      const tQuote = setTimeout(() => {
        setQuoteCard("gpt", ev.text, Math.max(350, atMs - prevAt));
      }, prevAt);

      const tDone = setTimeout(() => {
        solUsd += ev.usdEstimate;
        recordSortedItem(ev, true);
        els.solMicroStats.textContent = `p50 ${Math.round(summary.gpt.medianRequestMs)}ms · $${solUsd.toFixed(4)}`;
      }, atMs);

      state.activeTimers.push(tQuote, tDone);
    });

    const finishAt = maxDecisionElapsed * scale + 140;
    const tFinish = setTimeout(() => {
      state.progressAnim.decisionActive = false;
      els.decisionCard.classList.add("card-finished");
      els.decisionDonePill.classList.remove("hidden");
      els.solStillSorting.classList.remove("hidden");
      updateTelemetryFromSummary(summary, "Measured Foundry Run (605)");
    }, finishAt);
    state.activeTimers.push(tFinish);
  };

  if (withIntro) {
    document.body.classList.add("intro-active");
    els.introOverlay.classList.remove("hidden");
    const introTimer = setTimeout(startPlayback, 2300);
    state.activeTimers.push(introTimer);
    els.introOverlay.onclick = () => {
      clearTimeout(introTimer);
      startPlayback();
    };
  } else {
    startPlayback();
  }
}

function getDemoPin() {
  return sessionStorage.getItem("xbox_demo_pin") || "";
}

function requestDemoPin() {
  const modal = document.getElementById("pin-modal");
  const form = document.getElementById("pin-form");
  const input = document.getElementById("pin-input");
  const cancelBtn = document.getElementById("pin-cancel-btn");
  if (!modal || !form || !input) return Promise.resolve("");

  modal.classList.remove("hidden");
  input.value = "";
  setTimeout(() => input.focus(), 40);

  return new Promise((resolve) => {
    const cleanup = () => {
      modal.classList.add("hidden");
      form.onsubmit = null;
      cancelBtn.onclick = null;
    };
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const val = input.value.trim();
      if (val) sessionStorage.setItem("xbox_demo_pin", val);
      cleanup();
      resolve(val);
    };
    cancelBtn.onclick = () => {
      cleanup();
      resolve("");
    };
  });
}

async function ensurePinIfRequired() {
  if (!state.config?.authRequired) return "";
  const existing = getDemoPin();
  if (existing) return existing;
  return await requestDemoPin();
}

async function startLiveFoundryRace() {
  if (window.__OFFLINE_BUNDLE__) {
    await playMeasuredRun(false);
    return;
  }
  const pin = await ensurePinIfRequired();
  if (state.config?.authRequired && !pin) return;

  resetVisualBoard();
  const count = Number(els.liveBatchSize.value || "150");
  els.telMode.textContent = `Live Azure Foundry Stream (${count} items)`;
  els.decisionQuoteText.textContent = "“Connecting to Microsoft-Decision-1.1 on Foundry...”";
  els.solQuoteText.textContent = "“Connecting to GPT-6.1 Sol on Foundry...”";

  let decUsd = 0;
  let solUsd = 0;

  const keyParam = pin ? `&key=${encodeURIComponent(pin)}` : "";
  const es = new EventSource(`${API_BASE}/api/race/stream?count=${count}&concurrency=8&stopSol=1${keyParam}`);
  state.activeEventSource = es;

  es.onmessage = (msg) => {
    const data = JSON.parse(msg.data);
    if (data.type === "item-start") {
      setQuoteCard(data.lane, data.text, data.lane === "decision" ? 240 : 2400);
    } else if (data.type === "item-done") {
      const ev = data.result;
      recordSortedItem(ev, true);
      if (ev.lane === "decision") {
        decUsd += ev.usdEstimate;
        els.decisionMicroStats.textContent = `${Math.round(ev.requestMs)}ms · $${decUsd.toFixed(4)}`;
      } else {
        solUsd += ev.usdEstimate;
        els.solMicroStats.textContent = `${Math.round(ev.requestMs)}ms · $${solUsd.toFixed(4)}`;
      }
    } else if (data.type === "lane-done") {
      if (data.lane === "decision") {
        state.progressAnim.decisionActive = false;
        els.decisionCard.classList.add("card-finished");
        els.decisionDonePill.classList.remove("hidden");
        els.solStillSorting.classList.remove("hidden");
      } else {
        state.progressAnim.solActive = false;
      }
    } else if (data.type === "summary") {
      updateTelemetryFromSummary(data.summary, `Live Foundry (${count} items)`);
      es.close();
      state.activeEventSource = null;
    } else if (data.type === "error") {
      els.decisionMicroStats.textContent = `Error: ${data.message}`;
      es.close();
      state.activeEventSource = null;
    }
  };

  es.onerror = async () => {
    es.close();
    state.activeEventSource = null;
    if (state.counts.decision === 0 && state.config?.authRequired) {
      sessionStorage.removeItem("xbox_demo_pin");
      els.decisionQuoteText.textContent = "“Invalid or missing Presenter PIN — click ⚡ Run Live Foundry to retry.”";
    }
  };
}

function openThemeDrawer(themeId) {
  const entry = state.themeRows.get(themeId);
  if (!entry) return;

  for (const r of state.themeRows.values()) r.pill.classList.remove("active-pill");
  entry.pill.classList.add("active-pill");

  const decItems = state.sortedByTheme.decision.get(themeId) || [];
  const solItems = state.sortedByTheme.gpt.get(themeId) || [];

  els.themeDrawerTitle.textContent = entry.theme.label;
  els.themeDrawerDesc.textContent = entry.theme.criteria;
  els.themeDrawerCounts.innerHTML = `
    <div class="count-chip"><strong>Microsoft-Decision-1.1:</strong> ${decItems.length} sorted</div>
    <div class="count-chip"><strong>GPT-6 Sol:</strong> ${solItems.length} sorted</div>
  `;

  els.themeDrawerList.innerHTML = "";
  const shown = decItems.slice(0, 40);
  if (!shown.length) {
    els.themeDrawerList.innerHTML = `<p class="drawer-desc">No items sorted into this theme yet — let the race run!</p>`;
  } else {
    for (const item of shown) {
      const card = document.createElement("div");
      card.className = "feedback-row-card";
      const probPct = item.topProbability != null ? `${(item.topProbability * 100).toFixed(1)}% prob` : "";
      card.innerHTML = `
        <div class="feedback-row-meta">
          <span>#${item.itemId} · ${item.source} · ${Math.round(item.requestMs)} ms</span>
          <span class="prob-badge">${probPct}</span>
        </div>
        <div class="feedback-row-text">“${escapeHtml(item.text)}”</div>
      `;
      els.themeDrawerList.appendChild(card);
    }
  }

  els.playgroundDrawer.classList.add("hidden");
  els.benchmarksDrawer.classList.add("hidden");
  els.themeDrawer.classList.remove("hidden");
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/* Playground Presets & Multimodal Image Resize Helper */
const PRESETS = {
  hype: "The first glimpse makes the new dimension feel genuinely different. The game still knows how to make discovery feel exciting!",
  fps: "Loving the world so far, except shader compilation spikes drop my ROG Ally down to 19 FPS whenever entering dense rainstorms.",
  tuning: "Please give the JDM legends authentic widebody aero kits, custom exhaust tips, and wheel offset sliders in the garage!",
  ambiguous: "Can someone tell me where Hall B registration badges are picked up and what time lunch starts?",
};

function generateSyntheticGameHudPng() {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 360;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 640, 360);
  grad.addColorStop(0, "#101b24");
  grad.addColorStop(1, "#1e1418");
  g.fillStyle = grad;
  g.fillRect(0, 0, 640, 360);

  // Simulated frame-time spike graph
  g.strokeStyle = "rgba(255,255,255,0.12)";
  for (let y = 60; y < 320; y += 50) {
    g.beginPath(); g.moveTo(30, y); g.lineTo(610, y); g.stroke();
  }

  g.fillStyle = "rgba(12, 16, 20, 0.88)";
  g.fillRect(28, 26, 360, 146);
  g.strokeStyle = "#ef4444";
  g.lineWidth = 2;
  g.strokeRect(28, 26, 360, 146);

  g.fillStyle = "#ef4444";
  g.font = "bold 22px sans-serif";
  g.fillText("⚠ PERFORMANCE HUD · HANDHELD PC", 44, 58);
  g.fillStyle = "#ffffff";
  g.font = "bold 28px monospace";
  g.fillText("FPS: 18.4  (1% Low: 9.2 FPS)", 44, 96);
  g.font = "16px monospace";
  g.fillStyle = "#fca5a5";
  g.fillText("Frame Time: 54.3 ms [SHADER STUTTER]", 44, 126);
  g.fillText("VRAM: 7.94 / 8.00 GB · GPU 99%", 44, 152);

  // Spike line
  g.strokeStyle = "#f87171";
  g.lineWidth = 3;
  g.beginPath();
  const pts = [260, 258, 262, 259, 190, 261, 185, 182, 260, 178, 258, 180, 259];
  pts.forEach((py, i) => {
    const px = 40 + i * 45;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  });
  g.stroke();

  return c.toDataURL("image/png");
}

async function normalizeImageFile(file) {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1024;
  const minDim = 300;
  let w = bitmap.width;
  let h = bitmap.height;
  const scaleDown = Math.min(1, maxDim / Math.max(w, h));
  w = Math.round(w * scaleDown);
  h = Math.round(h * scaleDown);
  if (Math.min(w, h) < minDim) {
    const scaleUp = minDim / Math.min(w, h);
    w = Math.min(1568, Math.round(w * scaleUp));
    h = Math.min(1568, Math.round(h * scaleUp));
  }
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.drawImage(bitmap, 0, 0, w, h);
  return c.toDataURL("image/png");
}

function renderInspectResults(data) {
  const d = data.decision;
  const themeEntries = Object.entries(d.probabilities || {}).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const sentimentLabels = ["Frustrated", "Mixed", "Positive", "Thrilled"];
  const sentimentIdx = Math.min(3, Math.max(0, Math.round(d.sentimentScore)));

  let solHtml = "";
  if (data.sol && data.comparison) {
    solHtml = `
      <div class="result-card">
        <h4>GPT-6.1 Sol Comparison</h4>
        <div class="result-headline">${escapeHtml(data.sol.selectedThemeLabel)}</div>
        <div class="drawer-desc" style="margin:6px 0 0">
          ${Math.round(data.sol.requestMs)} ms · $${data.sol.usdEstimate.toFixed(6)} (${data.sol.inputTokens} in / ${data.sol.outputTokens} out)<br/>
          <strong style="color:#dcffd0">Decision-1.1 was ${data.comparison.speedupMultiple.toFixed(1)}x faster &amp; ${Math.round(data.comparison.costMultiple)}x cheaper</strong>
        </div>
      </div>
    `;
  }

  els.inspectResults.innerHTML = `
    <div class="result-grid">
      <div class="result-card result-card-mint">
        <h4>1. Choice · Theme Classification ${d.multimodalUsed ? "(Multimodal Vision)" : ""}</h4>
        <div class="result-headline">${escapeHtml(d.selectedThemeLabel)}</div>
        <div class="drawer-desc" style="margin:4px 0 0">
          ${d.abstained
            ? `<span style="color:#fde047">⚠ ${escapeHtml(d.abstentionReason || "Abstained")}</span>`
            : `Top probability: <strong>${(d.topProbability * 100).toFixed(1)}%</strong> · Latency: <strong>${Math.round(d.requestMs)} ms</strong> · Cost: <strong>$${d.usdEstimate.toFixed(6)}</strong>`}
        </div>
      </div>

      <div class="result-card">
        <h4>2. Score · Player Sentiment (0–3)</h4>
        <div class="result-headline">${d.sentimentScore.toFixed(2)} / 3.00 · ${sentimentLabels[sentimentIdx]}</div>
        <div class="drawer-desc" style="margin:4px 0 0">
          Probability-weighted ordinal score returned in the same single pass.
        </div>
      </div>

      <div class="result-card">
        <h4>3. Noul · Engineering Bug Gate</h4>
        <div class="result-headline">${(d.needsEngineeringTriageProb * 100).toFixed(1)}% P(Engineering Triage)</div>
        <div class="drawer-desc" style="margin:4px 0 0">
          ${d.needsEngineeringTriageProb >= 0.5
            ? "🚨 Auto-route to Xbox Platform Engineering queue"
            : "✓ Product / Community insight (no bug escalation)"}
        </div>
      </div>

      ${solHtml}
    </div>

    <div class="result-card">
      <h4>Calibrated Probability Distribution (Top 6 Options)</h4>
      <div class="prob-bars">
        ${themeEntries.map(([key, prob]) => {
          const label = key === "cannot_tell"
            ? "Cannot tell / Abstain"
            : (state.themeRows.get(key)?.theme.label ?? key);
          return `
            <div class="prob-bar-row">
              <span>${escapeHtml(label)}</span>
              <div class="prob-bar-track">
                <div class="prob-bar-fill" style="width:${(prob * 100).toFixed(1)}%"></div>
              </div>
              <span style="text-align:right;font-variant-numeric:tabular-nums">${(prob * 100).toFixed(1)}%</span>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
  els.inspectResults.classList.remove("hidden");
}

/* Render Satya Nadella's Ignite 2026 Artificial Analysis Decision Index v2.1 Pareto Slide (frame_011) */
function renderAaParetoChart(points) {
  const W = 780, H = 340;
  const padL = 46, padR = 32, padT = 22, padB = 42;
  const minMs = 55, maxMs = 540;
  const minScore = 56, maxScore = 78;

  const xOf = (ms) => {
    const t = (Math.log10(ms) - Math.log10(minMs)) / (Math.log10(maxMs) - Math.log10(minMs));
    return padL + t * (W - padL - padR);
  };
  const yOf = (score) => {
    const t = (score - minScore) / (maxScore - minScore);
    return H - padB - t * (H - padT - padB);
  };

  const gridScores = [56, 64, 72, 78];
  const xTicks = [60, 80, 100, 200, 300, 400, 500];

  const paretoPts = points
    .filter((p) => p.highlight === "pareto")
    .sort((a, b) => a.ms - b.ms);
  const paretoPath = paretoPts
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.ms).toFixed(1)},${yOf(p.score).toFixed(1)}`)
    .join(" ");

  const dec1 = points.find((p) => p.highlight === "decision-1");
  const dec11 = points.find((p) => p.highlight === "decision-1.1");

  const x1 = dec1 ? xOf(dec1.ms) : 0;
  const y1 = dec1 ? yOf(dec1.score) : 0;
  const x11 = dec11 ? xOf(dec11.ms) : 0;
  const y11 = dec11 ? yOf(dec11.score) : 0;

  els.aaParetoSvg.innerHTML = `
    <defs>
      <pattern id="quadHatch" width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="7" stroke="rgba(180,255,170,0.12)" stroke-width="2" />
      </pattern>
    </defs>

    <!-- Most attractive quadrant -->
    <rect x="${padL}" y="${yOf(78)}" width="${xOf(210) - padL}" height="${yOf(67) - yOf(78)}" fill="url(#quadHatch)" />
    <text x="${padL + 10}" y="${yOf(76.3)}" fill="#d8ecd6" font-family="Georgia, serif" font-style="italic" font-size="13">Most attractive quadrant</text>

    <!-- Horizontal score lines -->
    ${gridScores.map((s) => `
      <line x1="${padL - 18}" y1="${yOf(s)}" x2="${W - padR}" y2="${yOf(s)}" stroke="rgba(255,255,255,0.16)" stroke-width="1" />
      <text x="${padL - 16}" y="${yOf(s) - 5}" fill="#d0e2cf" font-size="11">${s}</text>
    `).join("")}

    <!-- X-axis log ticks -->
    ${xTicks.map((ms) => `
      <text x="${xOf(ms)}" y="${H - 18}" fill="#d0e2cf" font-size="11" text-anchor="middle">${ms}</text>
    `).join("")}

    <!-- Pareto line -->
    <path d="${paretoPath}" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="1.5" stroke-dasharray="4 4" />

    <!-- Peer points -->
    ${points.filter((p) => p.highlight !== "decision-1" && p.highlight !== "decision-1.1").map((p) => `
      <circle cx="${xOf(p.ms)}" cy="${yOf(p.score)}" r="4" fill="#9fb5a1" />
      <text x="${xOf(p.ms) + 7}" y="${yOf(p.score) + 3.5}" fill="#c6d9c7" font-size="9.5">${escapeHtml(p.name)}</text>
    `).join("")}

    <!-- Curved arrow from Decision 1 to Decision 1.1 -->
    ${dec1 && dec11 ? `
      <path d="M ${x1 - 8} ${y1 - 6} Q ${(x1 + x11) / 2 + 24} ${y11 - 4} ${x11 + 14} ${y11}"
            fill="none" stroke="#eaf9df" stroke-width="2" />
      <polygon points="${x11 + 12},${y11} ${x11 + 20},${y11 - 4.5} ${x11 + 20},${y11 + 4.5}" fill="#eaf9df" />

      <circle cx="${x1}" cy="${y1}" r="7.5" fill="#eaf9df" />
      <text x="${x1 + 12}" y="${y1 - 6}" fill="#ffffff" font-size="13.5" font-weight="600">Microsoft Decision 1</text>

      <circle cx="${x11}" cy="${y11}" r="7.5" fill="#eaf9df" />
      <text x="${x11 - 42}" y="${y11 - 14}" fill="#ffffff" font-size="14" font-weight="600">Microsoft Decision 1.1</text>

      <!-- +6 points / 2.2x faster callout pill -->
      <rect x="${(x1 + x11) / 2 - 22}" y="${y11 - 34}" width="104" height="44" rx="10" fill="#eaf9df" />
      <text x="${(x1 + x11) / 2 + 30}" y="${y11 - 15}" fill="#0a1f0c" font-family="Georgia, serif" font-style="italic" font-size="13.5" text-anchor="middle">+6 points</text>
      <text x="${(x1 + x11) / 2 + 30}" y="${y11 + 2}" fill="#0a1f0c" font-family="Georgia, serif" font-style="italic" font-size="13.5" text-anchor="middle">2.2x faster</text>
    ` : ""}
  `;
}

function renderBenchmarkSummaryCards(summary) {
  if (!summary) return;
  els.liveSummaryCards.innerHTML = `
    <div class="result-card result-card-mint">
      <h4>Throughput Speedup (Foundry Measured)</h4>
      <div class="result-headline">${summary.speedupMultiple.toFixed(1)}x Faster</div>
      <div class="drawer-desc" style="margin:4px 0 0">
        Decision-1.1 sorted ${summary.decision.completed} items in ${(summary.decision.wallMs / 1000).toFixed(1)}s while GPT-6.1 Sol sorted ${summary.gpt.completed}.
      </div>
    </div>
    <div class="result-card result-card-mint">
      <h4>Cost Reduction (DataZoneStandard)</h4>
      <div class="result-headline">${Math.round(summary.costSavingMultiple)}x Less Expensive</div>
      <div class="drawer-desc" style="margin:4px 0 0">
        $${(summary.perItemDecisionUsd * 1000).toFixed(3)} per 1k items vs $${(summary.perItemGptUsd * 1000).toFixed(2)} per 1k on GPT-6.1 Sol.
      </div>
    </div>
    <div class="result-card">
      <h4>Median Request Latency (p50)</h4>
      <div class="result-headline">${Math.round(summary.decision.medianRequestMs)} ms vs ${Math.round(summary.gpt.medianRequestMs)} ms</div>
      <div class="drawer-desc" style="margin:4px 0 0">
        Single-pass SystemOne probability head with zero autoregressive decoding tokens.
      </div>
    </div>
  `;
}

function togglePureStage(force) {
  const next = typeof force === "boolean" ? force : !document.body.classList.contains("pure-stage");
  document.body.classList.toggle("pure-stage", next);
  els.btnRestoreHud.classList.toggle("hidden", !next);
}

/* Wire Events */
els.btnReplay.addEventListener("click", () => playMeasuredRun(true));
els.btnLiveRace.addEventListener("click", () => startLiveFoundryRace());
els.btnStageOnly.addEventListener("click", () => togglePureStage(true));
els.btnRestoreHud.addEventListener("click", () => togglePureStage(false));

els.btnPlayground.addEventListener("click", () => {
  els.themeDrawer.classList.add("hidden");
  els.benchmarksDrawer.classList.add("hidden");
  els.playgroundDrawer.classList.toggle("hidden");
  if (!els.inspectText.value.trim()) els.inspectText.value = PRESETS.hype;
});
els.closePlayground.addEventListener("click", () => els.playgroundDrawer.classList.add("hidden"));

els.btnBenchmarks.addEventListener("click", () => {
  els.themeDrawer.classList.add("hidden");
  els.playgroundDrawer.classList.add("hidden");
  els.benchmarksDrawer.classList.toggle("hidden");
});
els.closeBenchmarks.addEventListener("click", () => els.benchmarksDrawer.classList.add("hidden"));
els.closeThemeDrawer.addEventListener("click", () => els.themeDrawer.classList.add("hidden"));

document.querySelectorAll(".chip-btn[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const key = btn.dataset.preset;
    if (key === "vision-fps") {
      els.inspectText.value = "Frame rate collapses whenever entering rainstorms on my handheld—see performance HUD capture.";
      const dataUrl = generateSyntheticGameHudPng();
      state.attachedImageBase64 = dataUrl;
      state.attachedImageFormat = "png";
      els.imagePreview.src = dataUrl;
      els.imagePreviewWrap.classList.remove("hidden");
      els.clearImageBtn.classList.remove("hidden");
      els.uploadLabelText.textContent = "✓ Synthetic FPS HUD Screenshot Attached (640×360 PNG)";
      els.compareSolCheck.checked = false;
    } else if (PRESETS[key]) {
      els.inspectText.value = PRESETS[key];
    }
  });
});

els.inspectImageInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const dataUrl = await normalizeImageFile(file);
  state.attachedImageBase64 = dataUrl;
  state.attachedImageFormat = "png";
  els.imagePreview.src = dataUrl;
  els.imagePreviewWrap.classList.remove("hidden");
  els.clearImageBtn.classList.remove("hidden");
  els.uploadLabelText.textContent = `✓ Attached: ${file.name}`;
});

els.clearImageBtn.addEventListener("click", () => {
  state.attachedImageBase64 = null;
  els.inspectImageInput.value = "";
  els.imagePreviewWrap.classList.add("hidden");
  els.clearImageBtn.classList.add("hidden");
  els.uploadLabelText.textContent = "📎 Attach screenshot (Decision-1.1 Multimodal Image Asset)";
});

els.abstentionSlider.addEventListener("input", () => {
  els.thresholdDisplay.textContent = `${els.abstentionSlider.value}%`;
});

els.inspectForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (window.__OFFLINE_BUNDLE__) {
    els.inspectResults.innerHTML = `<div class="result-card">Live Foundry calls require the hosted Azure URL (offline HTML bundle includes Replay 605, Theme Drill-Down &amp; AA Slide).</div>`;
    els.inspectResults.classList.remove("hidden");
    return;
  }
  let pin = await ensurePinIfRequired();
  if (state.config?.authRequired && !pin) return;

  els.inspectSubmitBtn.disabled = true;
  els.inspectSubmitBtn.textContent = "Calling Microsoft-Decision-1.1 on Foundry...";
  try {
    const doPost = (code) => fetch(`${API_BASE}/api/inspect`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(code ? { "x-demo-key": code } : {}),
      },
      body: JSON.stringify({
        text: els.inspectText.value,
        imageBase64: state.attachedImageBase64 || undefined,
        imageFormat: state.attachedImageFormat,
        abstentionThreshold: Number(els.abstentionSlider.value) / 100,
        compareSol: els.compareSolCheck.checked && !state.attachedImageBase64,
      }),
    });
    let res = await doPost(pin);
    if (res.status === 401 && state.config?.authRequired) {
      sessionStorage.removeItem("xbox_demo_pin");
      pin = await requestDemoPin();
      if (!pin) return;
      res = await doPost(pin);
    }
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Inspect call failed");
    renderInspectResults(json);
  } catch (err) {
    els.inspectResults.innerHTML = `<div class="result-card"><span style="color:#f87171">${escapeHtml(err.message)}</span></div>`;
    els.inspectResults.classList.remove("hidden");
  } finally {
    els.inspectSubmitBtn.disabled = false;
    els.inspectSubmitBtn.textContent = "Run Single-Pass Decision-1.1 (`choice` + `score` + `noul`)";
  }
});

window.addEventListener("keydown", (e) => {
  if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
  if (e.key === "h" || e.key === "H") {
    togglePureStage();
  } else if (e.key === "Escape") {
    els.themeDrawer.classList.add("hidden");
    els.playgroundDrawer.classList.add("hidden");
    els.benchmarksDrawer.classList.add("hidden");
  }
});

async function init() {
  const urlObj = new URL(window.location.href);
  const urlPin = urlObj.searchParams.get("pin");
  if (urlPin) {
    sessionStorage.setItem("xbox_demo_pin", urlPin);
    urlObj.searchParams.delete("pin");
    window.history.replaceState({}, "", urlObj.toString());
  }

  const res = await fetch(`${API_BASE}/api/config`);
  const config = await res.json();
  state.config = config;

  els.introQuote.textContent = `“${config.introCard.text}”`;
  els.introPill.textContent = config.introCard.themeLabel;
  els.foundryBadge.textContent = config.foundry.ready
    ? `Microsoft-Decision-1.1 · ${config.foundry.label || "Microsoft Foundry"}`
    : `Microsoft-Decision-1.1 · Replay Ready`;

  buildThemesBoard(config.themes);
  renderAaParetoChart(config.aaLeaderboard);

  if (config.hasMeasuredRun) {
    await playMeasuredRun(true);
  } else {
    els.solQuoteText.textContent = "“Click ⚡ Run Live Foundry to start sorting player feedback...”";
    els.decisionQuoteText.textContent = "“Click ⚡ Run Live Foundry to start sorting player feedback...”";
  }
}

init();
