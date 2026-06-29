<div align="center">

# ◐ Overlay

### Describe any situation. Overlay builds you a control panel for it — and an agent watches the clock.

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)
[![Gemma 4 31B](https://img.shields.io/badge/model-Gemma%204%2031B-4285F4.svg)](https://cloud.cerebras.ai)
[![Powered by Cerebras](https://img.shields.io/badge/inference-Cerebras-orange.svg)](https://cloud.cerebras.ai)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev)

*Cerebras × Google DeepMind Gemma 4 Hackathon — Track 1: Multiverse Agents (Multi‑Agent + Multimodal).*

</div>

---

Type one line about anything with a deadline — a workout, moving day, an exam crunch, a dinner — or **snap a photo of a whiteboard or to‑do list**, and a **multi‑agent pipeline running Gemma 4 31B on Cerebras** generates a sparse, purpose‑built **control panel** showing *only what you need*. Because Cerebras inference is near‑instant, the panel **assembles itself in front of you in real time** — five agents collaborate, you refine it by typing, and a background **monitor agent watches the clock** and nudges you as time runs out.

> **Gemma never writes UI.** It returns a generic `Panel` of typed `blocks`, and the frontend renders trusted React components from a fixed library. The Composer agent decides *which* blocks appear for *this* situation — that's the text‑aware magic, and it's why the same engine serves a flight, a move, an exam, and a deadlift session.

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

**Model:** defaults to **`gemma-4-31b`** — the only required `.env` value besides your key. Gemma 4 31B drives all five agents (text *and* image input).

**No key? It still runs.** With no `CEREBRAS_API_KEY` the entire app falls back to deterministic regex/heuristic generators and produces a coherent, animated panel — never a blank screen. Add your hackathon key for the real Gemma 4 multi‑agent generation.

---

## 🧠 How it works

```
  Empty prompt screen  ("What's the situation?")
        │  user types a situation  ── or snaps a photo
        ▼
  Node / Express backend  ──  Gemma 4 31B on Cerebras  ──►  one Panel { blocks[] }
        │                                                        │
        │   cold start:  Interpreter → deterministicChecks → Composer        (2 Gemma calls)
        │   replan:      Replanner → apply diff → Composer                    (2 Gemma calls)
        │   monitor:     15s client tick (0 tokens) → ≤1 bucketed nudge/60s   (0–1 Gemma calls)
        ▼
  React renders ONLY the chosen blocks  ──►  panel ticks live, morphs on command
```

> **Why Cerebras speed matters here:** the panel isn't pre‑rendered — it's *generated live* across a 2‑agent chain while you watch. On Cerebras, two sequential Gemma 4 calls return fast enough that a fresh, bespoke dashboard snaps together in the time a normal app would still be showing a spinner. The whole "watch it build itself" feel only works because inference is near‑instant.

### The five agents (`server/prompts.js`)

| Agent | Role |
|-------|------|
| **Interpreter** | Turns free text *(or an image)* about **any** domain into structured situation facts — items, deadlines, tasks, resources. It doesn't solve or design; it just extracts the truth. |
| **Composer** ⭐ | *The star.* Picks 3–4 blocks from the library and fills them. "Show only what's needed." Reused for both cold‑start and replan recompose. |
| **Replanner** | On each new command, emits the **smallest correct diff** (`upsert` / `patch` / `remove` / `reorder`), preserving block ids so the UI morphs instead of blinking. |
| **Monitor** | Watches time vs. deadlines. **Deterministic‑first** (client tick, zero tokens), escalating to a single bucketed Gemma nudge only on a *novel* threshold crossing. |

### The block library (`src/components/blocks/`)

`hero · countdown · timeline · checklist · statgrid · alert · action · progress · resource · people · note · workout`

`BlockHost` is the one place output is switched on type. **Unknown block types render nothing** — the panel can never crash on a model surprise.

---

## 🏆 Track 1 — Multi‑Agent + Multimodal, judged

Mapped directly to the Track 1 criteria:

- **🤝 Agent collaboration (real coordination, not a single prompt).** Five Gemma 4 roles hand structured state to each other: **Interpreter** extracts situation facts → a deterministic constraint pass annotates issues → **Composer** selects and fills blocks → **Replanner** emits minimal diffs on every command → **Monitor** escalates only on novel time crossings. Each agent has its own prompt, JSON schema, validator, and fallback (`server/prompts.js`, `server/orchestrator.js`). Ids flow between agents so the UI *morphs* instead of re‑rendering.

- **📸 Multimodal Gemma 4 (image → live dashboard).** Snap a photo of a whiteboard, a packing list, or a recipe; it's sent to **Gemma 4 31B** as a base64 `image_url` content part in OpenAI multimodal format (`server/cerebras.js`), and the Interpreter reads the scene to cold‑start a brand‑new panel. Text and image flow through the *same* agent chain.

- **⚡ Speed in action (the UX only exists because Cerebras is fast).** A bespoke dashboard is generated live across a 2‑agent chain on every prompt — and re‑diffed on every refinement — fast enough to feel like direct manipulation, not a chatbot waiting on tokens. The "watch it build itself" entrance and instant morph‑on‑command are *products* of Cerebras latency, not animation tricks.

### And the engineering that keeps it honest

- **🛡️ A 4‑tier robustness ladder, so the demo physically cannot hard‑fail.** Every Gemma call goes through `callAgent` (`server/agent.js`): **(0)** strict structured output → **(1)** tolerant JSON parse → **(2)** one `temperature: 0` self‑repair pass that re‑feeds the schema and the bad output → **(3)** a deterministic fallback. The API route is incapable of throwing.

- **🧮 A model‑independent constraint engine.** `server/deterministicChecks.js` is a small, domain‑agnostic solver — overdue deadlines, tasks projected to finish *after* the horizon, blocked dependencies, capacity‑1 resource double‑bookings — that **guarantees** the important alerts surface even if the model omits them. Each alert ships a re‑issuable natural‑language fix command.

- **⏱️ Zero‑token live monitoring.** The 15‑second deadline watcher (`src/lib/monitorTick.js`) is pure client‑side time math — **0 tokens, 0 network calls** on the common path. The *same* `applyBlockOps` function applies both local patches and server nudges, so local and Gemma updates are indistinguishable to the UI.

- **🪣 Disciplined rate budgeting.** A 60‑second single‑token bucket (`takeMonitorToken`, `server/cerebras.js`) caps background escalations to **≤1 Gemma call/minute** so the time‑watcher can't starve interactive commands. When throttled it honestly returns `429` and degrades to the deterministic nudge.

- **🔌 A true zero‑key path.** Pull the API key and the app *still* builds a coherent, animated panel from regex parsers (`server/fallbacks.js`). Judges can run the UI with no key at all.

---

## 🔧 Structured outputs on Gemma 4 31B

Gemma 4 on Cerebras supports **strict structured outputs**, so the same `chat()` wrapper asks for schema‑constrained JSON directly:

```js
response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } }
```

On top of that, a **coercion layer** in `server/orchestrator.js` (`pick()` field‑alias resolver, a ~30‑entry `TYPE_ALIAS` map, per‑field synonym lists) normalizes any field‑name or `snake_case` variance before it reaches the renderer — belt‑and‑suspenders so a single odd key never breaks a block. (Pointing `MODEL` at a model without strict mode? Set `SUPPORTS_JSON_SCHEMA=0` and it falls back to `json_object`; the coercion layer carries the rest.)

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
  cerebras.js           Gemma 4 client · strict json_schema response_format · 60s token bucket · multimodal image_url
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

**Model** — Gemma 4 31B on Cerebras (`@cerebras/cerebras_cloud_sdk`), text + image input, strict structured outputs
**Frontend** — React 19 · Vite 8 · framer‑motion 12 · Web Speech API (gated)
**Backend** — Node (ESM) · Express 5
**Tooling** — `concurrently` (web + api) · oxlint

---

<div align="center">

Built for the Cerebras × Google DeepMind Gemma 4 Hackathon. Gemma picks the blocks; the code keeps it honest.

</div>
