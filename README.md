# Microsoft Ignite 2026 — Xbox Feedback Triage (`Microsoft-Decision-1.1`)

[![Deploy to Azure](https://aka.ms/deploytoazurebutton)](https://portal.azure.com/#create/Microsoft.Template/uri/https%3A%2F%2Fraw.githubusercontent.com%2Fromanvrable%2Fmai-decision-xbox-demo%2Fmain%2Finfra%2Fazuredeploy.json)
[![Live Demo](https://img.shields.io/badge/Live_Demo-microsoft.qntmblck.com-107C10?logo=xbox&logoColor=white)](https://microsoft.qntmblck.com/ignitemaidecision)
[![CI & GHCR](https://github.com/romanvrable/mai-decision-xbox-demo/actions/workflows/publish-image.yml/badge.svg)](https://github.com/romanvrable/mai-decision-xbox-demo/actions/workflows/publish-image.yml)

Stage-faithful rebuild of the **Microsoft Ignite 2026** Xbox Research demo (*"Player feedback, sorted into themes"*), comparing **`Microsoft-Decision-1.1`** (`/providers/microsoft/v1/systemone`) head-to-head against **`GPT-6.1 Sol`** (`/openai/v1/responses`) on **Microsoft Foundry**.

- **Live Demo:** <https://microsoft.qntmblck.com/ignitemaidecision>
- **Demos Showcase:** <https://www.qntmblck.com/demos/>

---

## One-Click Deploy to Azure

Click the button below to provision the complete stack into your Azure subscription with **zero API keys** (`disableLocalAuth: true` + System-Assigned Managed Identity RBAC):

[![Deploy to Azure](https://aka.ms/deploytoazurebutton)](https://portal.azure.com/#create/Microsoft.Template/uri/https%3A%2F%2Fraw.githubusercontent.com%2Fromanvrable%2Fmai-decision-xbox-demo%2Fmain%2Finfra%2Fazuredeploy.json)

### What the Template Provisions (`infra/main.bicep` / `infra/azuredeploy.json`)

1. **Microsoft Foundry (`Microsoft.CognitiveServices/accounts`, `AIServices`)** in `swedencentral` (default) with local key authentication disabled (`disableLocalAuth: true`).
2. **`Microsoft-Decision-1.1` Deployment (`decision-1-1-demo`)** on `DataZoneStandard` (or `GlobalStandard`).
3. **Optional `GPT-6.1 Sol` Deployment (`sol-decision-demo`)** for live side-by-side latency & cost racing *(toggle `deployComparisonModel = false` if your subscription only has `Microsoft-Decision-1.1` quota)*.
4. **Azure Container Apps Environment + Container App** running `ghcr.io/romanvrable/mai-decision-xbox-demo:latest` (`minReplicas: 1` for zero cold start).
5. **System-Assigned Managed Identity + `Cognitive Services User` RBAC** scoped strictly to the Foundry resource.
6. **Optional Presenter PIN (`presenterPin`) & `$5` Budget Guard** so public viewers can run the 605-item measured replay for `$0` while only presenters with the PIN trigger live paid Foundry calls.

Once deployment finishes (~2 minutes), open the `demoUrl` output from the Azure Portal deployment **Outputs** tab (or append `/?pin=<your-presenter-pin>` to pre-unlock live calls and automatically strip the PIN from the address bar).

### Alternative: Deploy with Azure Developer CLI (`azd`)

```bash
azd auth login
azd up
```

---

## Architecture

```mermaid
flowchart LR
    Browser["Browser UI<br/>Stage View · 60fps Canvas · SSE"] -->|HTTPS| ACA["Azure Container App<br/>Node.js 22 · Budget & PIN Guard"]
    ACA -->|"Managed Identity (Entra ID)<br/>POST /providers/microsoft/v1/systemone"| D11["Microsoft-Decision-1.1<br/>choice + score + noul + Vision"]
    ACA -->|"Managed Identity (Entra ID)<br/>POST /openai/v1/responses"| Sol["GPT-6.1 Sol<br/>Structured JSON Comparison"]
```

## Key Capabilities

- **Ignite 2026 Stage Visuals:** Jet-black stage canvas, opening *Player feedback* intro card (`Hyped for a brand-new world`), dual live counters, streaming feedback cards with progress bars, luminous **`Done 605`** badge, `GPT-6 Sol still sorting...`, 12 verbatim Xbox Research theme pills, mirrored 3-row butterfly waffle histograms, and 60fps Bezier-arcing particles.
- **Measured 605-Item Replay (`$0`, Instant):** Replays an authentic 605-item Sweden Central Foundry run (`605` `Microsoft-Decision-1.1` items in **15.6s**, `p50 = 141 ms`, **$0.0165** total vs `67` `GPT-6.1 Sol` items in 15.7s, `p50 = 1,626 ms`, **$0.1085** — **9.1x faster throughput**, **59x lower cost**).
- **Live Foundry SSE Race (`⚡ Run Live Foundry`):** Streams live concurrent requests (`60` / `150` / `605` items) against your deployed Foundry models with a persistent USD budget ledger.
- **Single-Pass `choice` + `score` + `noul` + Multimodal Vision Playground (`🧪 Try 1.1 + Vision`):**
  - Evaluates theme classification (`choice`), 0–3 player sentiment (`score`), and engineering bug triage (`noul`) in **one single-pass SystemOne request** with zero autoregressive token decoding.
  - Supports **multimodal PNG/JPEG screenshots** (`assets` base64 input) including a 1-click synthetic handheld FPS HUD generator, plus calibrated abstention (*"knows when to say I don't know"*).
- **Theme Drill-Down & Keynote Pareto Slide:** Click any of the 12 theme pills to inspect sorted quotes & probabilities, open **`📈 Metrics & AA Slide`** for the *Artificial Analysis Decision Index v2.1* Pareto chart (`+6 points, 2.2x faster`), or press **`H`** for pure Stage View.

---

## Local Development

### Prerequisites

- Node.js `>= 22.12`
- Azure CLI signed in (`az login`) with `Cognitive Services User` access to a Microsoft Foundry resource hosting `Microsoft-Decision-1.1` (only required for live calls; the 605-item measured replay works offline with zero credentials).

### Run Locally

```bash
cp .env.example .env
# Edit .env with AZURE_RESOURCE_GROUP and AZURE_ACCOUNT_NAME (or AZURE_ENDPOINT)

npm install
npm test
npm start
```

Build a self-contained single-file offline HTML bundle (`deliverables/xbox-decision-ignite-offline.html`) for zero-connectivity presentations:

```bash
npm run build:offline
```

## License

MIT
