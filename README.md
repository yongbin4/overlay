<div align="center">

# ◐ Overlay

### Describe any situation. Overlay builds you a control panel for it — and an agent watches the clock.

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)
[![Built on Cerebras](https://img.shields.io/badge/inference-Cerebras-orange.svg)](https://cloud.cerebras.ai)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev)
[![Node](https://img.shields.io/badge/Node-18%2B-339933.svg)](https://nodejs.org)

*A Cerebras hackathon project — generative UI for the real world.*

</div>

---

Type one line about anything with a deadline — a workout, moving day, an exam crunch, a dinner — or **snap a photo of a whiteboard or to‑do list**, and a multi‑agent Cerebras pipeline generates a sparse, purpose‑built **control panel** showing *only what you need*. You watch it assemble itself, refine it by typing, and a background **monitor agent watches the clock** and nudges you as time runs out.

> **The model never writes UI.** It returns a generic `Panel` of typed `blocks`, and the frontend renders trusted React components from a fixed library. The Composer agent decides *which* blocks appear for *this* situation — that's the text‑aware magic, and it's why the same engine serves a flight, a move, an exam, and a deadlift session.

---

## ✨ Demo

<div align="center">

### ▶️ [Watch the demo video](https://drive.google.com/file/d/1C-8jX0NVC_glaQOO3BNAwAKokpnT2a5q/view?usp=sharing)

_Click to watch Overlay build a control panel from a single line, refine it on command, and nudge you as the clock runs down._

</div>

🔗 **Video:** https://drive.google.com/file/d/1C-8jX0NVC_glaQOO3BNAwAKokpnT2a5q/view?usp=sharing

---

## 🚀 Quick start

```bash
cp .env.example .env          # paste your Cerebras key: CEREBRAS_API_KEY=csk-...
npm install
npm run dev:all               # web → http://localhost:5173   api → http://localhost:3001
```

**No key? It still runs.** With no `CEREBRAS_API_KEY` the entire app falls back to deterministic regex/heuristic generators and produces a coherent, animated panel — never a blank screen. Add the key for the real multi‑agent generation.

**Model:** the code defaults to `gpt-oss-120b` (strict JSON‑schema mode). Swap to Gemma with one line in `.env` — `MODEL=gemma-4-31b` — and a coercion layer handles Gemma's looser JSON automatically (see [Model‑agnostic by design](#-model-agnostic-by-design)).

---

## 🧠 How it works

```
  Empty prompt screen  ("What's the situation?")
        │  user types a situation  ── or snaps a photo
        ▼
  Node / Express backend  ──  Cerebras multi-agent  ──►  one Panel { blocks[] }
        │                                                        │
        │   cold start:  Interpreter → deterministicChecks → Composer        (2 LLM calls)
        │   replan:      Replanner → apply diff → Composer                    (2 LLM calls)
        │   monitor:     15s client tick (0 tokens) → ≤1 bucketed nudge/60s   (0–1 LLM calls)
        ▼
  React renders ONLY the chosen blocks  ──►  panel ticks live, morphs on command
```

### The five agents (`server/prompts.js`)

| Agent | Role |
|-------|------|
| **Interpreter** | Turns free text *(or an image)* about **any** domain into structured situation facts — items, deadlines, tasks, resources. It doesn't solve or design; it just extracts the truth. |
| **Composer** ⭐ | *The star.* Picks 3–4 blocks from the library and fills them. "Show only what's needed." Reused for both cold‑start and replan recompose. |
| **Replanner** | On each new command, emits the **smallest correct diff** (`upsert` / `patch` / `remove` / `reorder`), preserving block ids so the UI morphs instead of blinking. |
| **Monitor** | Watches time vs. deadlines. **Deterministic‑first** (client tick, zero tokens), escalating to a single bucketed LLM nudge only on a *novel* threshold crossing. |

### The block library (`src/components/blocks/`)

`hero · countdown · timeline · checklist · statgrid · alert · action · progress · resource · people · note · workout`

`BlockHost` is the one place output is switched on type. **Unknown block types render nothing** — the panel can never crash on a model surprise.

---

## 🏆 For judges — what makes this hard

These are the engineering decisions we're proud of:

- **🛡️ A 4‑tier robustness ladder, so the demo physically cannot hard‑fail.** Every model call goes through `callAgent` (`server/agent.js`): **(0)** strict structured output → **(1)** tolerant JSON parse → **(2)** one `temperature: 0` self‑repair pass that re‑feeds the schema and the bad output → **(3)** a deterministic fallback. The API route is incapable of throwing.

- **🔌 A true zero‑key path.** Pull the API key and the app *still* builds a coherent, animated panel from regex parsers (`server/fallbacks.js`) — workout routines, deadlines, and tasks all detected heuristically. Judges can run it with no Cerebras account.

- **⏱️ Zero‑token live monitoring.** The 15‑second deadline watcher (`src/lib/monitorTick.js`) is pure client‑side time math — **0 tokens, 0 network calls** on the common path. The *same* `applyBlockOps` function applies both local patches and server nudges, so local and LLM updates are indistinguishable to the UI.

- **🪣 Disciplined rate‑limit budgeting.** A 60‑second single‑token bucket (`takeMonitorToken`, `server/cerebras.js`) caps background escalations to **≤1 LLM call/minute** so the time‑watcher can't starve interactive commands or blow the free‑tier ~5 rpm budget. When throttled it honestly returns `429` and degrades to the deterministic nudge.

- **🧮 A model‑independent constraint engine.** `server/deterministicChecks.js` is a small, domain‑agnostic solver — overdue deadlines, tasks projected to finish *after* the horizon, blocked dependencies, capacity‑1 resource double‑bookings — that **guarantees** the important alerts surface even if the LLM omits them. Each alert ships a re‑issuable natural‑language fix command.

- **📸 Multimodal.** Snap a photo of a whiteboard or list; it's sent to Gemma as a base64 `image_url` content part and cold‑starts a fresh panel.

---

## 🔧 Model‑agnostic by design

The same `chat()` wrapper drives every model:

- **`gpt-oss-*`** → strict `response_format: { type: 'json_schema', strict: true, … }` for guaranteed‑shaped output.
- **Gemma / others** → `{ type: 'json_object' }` (valid JSON, no schema enforcement), and a **coercion layer** in `server/orchestrator.js` (`pick()` field‑alias resolver, a ~30‑entry `TYPE_ALIAS` map, per‑field synonym lists) repairs Gemma's loose / `snake_case` output so it's indistinguishable downstream.

That's our answer to *"schema enforcement isn't available on every model"* — pick the strict path where it exists, and make the loose path bulletproof in code.

---

## 🎬 Demo runbook (≤5 API calls)

1. **Open** → empty screen: *"What's the situation?"* + four example chips.
2. **Tap "Workout"** → bar docks, `Interpreting… → Composing… → Ready`, skeletons resolve into a hero + countdown + a fully client‑side **workout player** (work/rest timers, auto‑advance, vibrate). *(2 calls)*
3. **Refine:** type *"I finished the warm‑up"* → just that item flips done; the rest stay put — a surgical morph, ids preserved. *(2 calls)*
4. **Wait** → countdowns tick live; as a deadline nears, the **MonitorIsland** drops from the top with a nudge — at **0 token cost** until a novel threshold. *(0–1 calls)*
5. **Tap ↺** → back to empty → tap a *different* chip (Moving day / Exam / Dinner) → a completely different block set builds. *Same engine — proof it's generic.*

> Voice input is fully wired behind a single flag (`ENABLE_VOICE` in `src/components/CommandBar.jsx`) — text‑first for judging reliability, one line away from on.

---

## 🗂️ Layout

```
server/
  index.js              Express app — /api/plan · /api/replan · /api/monitor · /api/health
  cerebras.js           SDK client · model-gated json_schema vs json_object · 60s token bucket · multimodal
  agent.js              callAgent() — the 4-tier robustness ladder + structural validators
  orchestrator.js       coldStart / replan / monitor · panel assembly · Gemma coercion layer
  prompts.js            system + user prompts for all 5 agent roles
  schemas.js            strict JSON schemas (additionalProperties:false, all-keys-required)
  deterministicChecks.js  domain-agnostic constraint engine (overdue / late / blocked / double-booked)
  fallbacks.js          per-role deterministic fallbacks + workout/horizon regex parsers
  parse.js              tolerant JSON extractor (fence-strip, balanced-brace, trailing-comma repair)

src/
  App.jsx               phase router (idle → generating → live), the 15s monitor loop + escalation
  state/usePlan.js      useReducer state machine: generate / sendCommand / applyPatch / toggleItem
  state/useWallClock.js 1Hz ticker driving live countdowns + the workout timer
  lib/                  monitorTick (zero-token monitor) · normalizePlan · diffPlans · api · examples
  components/
    EmptyState · CommandBar · Panel · Skeleton · StageLine · MonitorIsland · BlockHost · PhoneFrame
    blocks/             Hero · Countdown · Timeline · Checklist · StatGrid · Alert · Action
                        Progress · Resource · People · Note · Workout
  theme/                tokens.css · springs.js
```

---

## 🧰 Tech stack

**Frontend** — React 19 · Vite 8 · framer‑motion 12 · Web Speech API (gated)
**Backend** — Node (ESM) · Express 5 · `@cerebras/cerebras_cloud_sdk`
**Tooling** — `concurrently` (web + api) · oxlint

---

<div align="center">

Built for the Cerebras hackathon. The model picks the blocks; the code keeps it honest.

</div>
