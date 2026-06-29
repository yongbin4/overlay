# Overlay

**Describe any situation. Overlay builds you a control panel for it — and an agent watches the clock.**

Type one line about anything with a deadline — a workout, moving day, an exam crunch, a dinner — and a multi-agent Cerebras (Gemma) pipeline generates a sparse, purpose-built control panel showing *only what you need*. You watch it assemble itself, refine it by typing, and a background monitor agent nudges you as time runs out.

> The model never writes UI. It returns a generic `Panel` of typed `blocks`, and the frontend renders trusted components from it. The composer agent decides *which* blocks appear per situation — that's the text-aware magic.

---

## Quick start

```bash
cp .env.example .env          # paste your Cerebras key: CEREBRAS_API_KEY=csk-...
npm install
npm run dev:all               # web → http://localhost:5173   api → http://localhost:3001
```

No key? It still runs on deterministic fallbacks (never a blank screen). Add the key for the real multi-agent generation. Default model `gemma-4-31b`; swap to `gpt-oss-120b` in `.env` for stronger reasoning.

---

## How it works

```
Empty prompt screen
   │  user types any situation
   ▼
Node backend ── Cerebras multi-agent ── one Panel{ blocks[] } ── React renders only the chosen blocks
                Interpreter → (deterministic scan) → Composer
                replan:  Replanner → apply diff → Composer
                monitor: 15s client tick (0 tokens) → ≤1 LLM nudge/60s
```

**Agents** (`server/prompts.js`):
- **Interpreter** — turns free text about *any* domain into situation facts (items, deadlines, tasks).
- **Composer** *(the star)* — picks 3-4 blocks from the library and fills them. "Show only what's needed."
- **Replanner** — minimal diff on each new command, preserving block ids so the UI morphs.
- **Monitor** — watches time vs deadlines; deterministic-first (client tick, zero tokens), escalates to one bucketed LLM nudge only on a novel threshold crossing.

**Block library** (`src/components/blocks/`): hero, countdown, timeline, checklist, statgrid, alert, action, progress, resource, people, note. `BlockHost` is the one place output is switched on; unknown types render nothing (never crash).

The deterministic layer (`server/deterministicChecks.js` + `src/lib/monitorTick.js`) guarantees headline issues and time nudges surface regardless of model variance, and keeps the demo within the ~5 rpm free tier.

---

## Demo runbook (≤5 API calls)

1. **Open** → empty screen: "What's the situation?" + example chips.
2. **Tap "Workout"** (or type) → bar docks, StageLine `Interpreting… → Composing… → Ready`, skeletons shimmer in and resolve into hero + countdown + exercise timeline + equipment checklist. *(2 calls)*
3. **Refine**: type *"I finished the warm-up"* → just that item flips done, others stay put — surgical morph. *(2 calls)*
4. **Wait** → countdown ticks live; as a deadline nears, the monitor island drops from the top with a nudge. *(0–1 calls)*
5. **Tap ↺** → back to empty → tap a *different* chip (Moving day / Exam) → a completely different block set builds. Same engine, proof it's generic.

Voice is wired but off (`ENABLE_VOICE` in `src/components/CommandBar.jsx`).

---

## Layout

```
server/   index.js · cerebras.js · orchestrator.js · prompts.js · schemas.js
          deterministicChecks.js · fallbacks.js · agent.js · parse.js
src/
  App.jsx                 phase router (idle → generating → live), monitor loop
  state/usePlan.js        reducer: generate / replan / applyPatch / monitor
  lib/                    normalizePlan(→Panel) · monitorTick · diffPlans · api · time · examples
  components/
    EmptyState · Panel · Skeleton · StageLine · MonitorIsland · BlockHost · CommandBar · PhoneFrame
    blocks/               Hero · Countdown · Timeline · Checklist · StatGrid · Alert · Action · Progress · Resource · People · Note
  theme/                  tokens.css · springs.js
```
