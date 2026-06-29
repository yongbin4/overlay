import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { usePlan } from './state/usePlan.js';
import { useWallClock } from './state/useWallClock.js';
import { PhoneFrame } from './components/PhoneFrame.jsx';
import { EmptyState } from './components/EmptyState.jsx';
import { Panel } from './components/Panel.jsx';
import { Skeleton } from './components/Skeleton.jsx';
import { StageLine } from './components/StageLine.jsx';
import { CommandBar } from './components/CommandBar.jsx';
import { MonitorIsland } from './components/MonitorIsland.jsx';
import { PlanErrorBoundary } from './components/PlanErrorBoundary.jsx';
import { deterministicMonitorTick } from './lib/monitorTick.js';
import { postMonitor } from './lib/api.js';

export default function App() {
  const {
    panel, phase, busy, changedIds, toast, nudge,
    generate, sendCommand, applyPatch, toggleItem, setNudge, clearNudge, clearToast, clearPulse, reset,
  } = usePlan();
  const now = useWallClock();
  const [seed, setSeed] = useState(null); // example-chip text typed into the bar
  const firedRef = useRef(new Set()); // monitor thresholds already fired

  // Clear the change pulse shortly after each update.
  useEffect(() => {
    if (changedIds.size === 0) return;
    const id = setTimeout(clearPulse, 1200);
    return () => clearTimeout(id);
  }, [changedIds, clearPulse]);

  // Auto-dismiss error toasts.
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(clearToast, 3500);
    return () => clearTimeout(id);
  }, [toast, clearToast]);

  // MONITOR: deterministic tick every 15s over the held panel (0 network on the common path).
  // On a NOVEL threshold crossing, try one bucketed LLM escalation; fall back to the local nudge.
  useEffect(() => {
    if (phase !== 'live' && phase !== 'stale') return;
    if (!panel) return;
    const tick = async () => {
      const { blockOps, nudge: localNudge, crossing } = deterministicMonitorTick(panel, Date.now(), firedRef.current);
      if (blockOps.length) applyPatch({ blockOps, nudge: localNudge });
      else if (localNudge) setNudge(localNudge);
      if (crossing) {
        try {
          const out = await postMonitor(panel, crossing); // bucketed server-side; 429 = skip
          if (out && out.blockOps?.length) applyPatch({ risk: out.risk, riskReason: out.riskReason, blockOps: out.blockOps });
        } catch {
          /* keep the deterministic nudge */
        }
      }
    };
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, panel?.meta.panelId, panel?.meta.revision]);

  // Reset fired thresholds on a brand-new panel.
  useEffect(() => {
    firedRef.current = new Set();
  }, [panel?.meta.panelId]);

  function handleSubmit(text) {
    setSeed(null);
    if (!panel) generate(text);
    else sendCommand(text);
  }

  // A photo always starts a fresh panel (cold generate), optionally with accompanying text.
  function handleImage(dataUri, text) {
    setSeed(null);
    if (panel) reset();
    generate(text || '', dataUri);
  }

  function handleNewSituation() {
    firedRef.current = new Set();
    reset();
  }

  const showEmpty = phase === 'idle' && !panel;
  const generating = phase === 'generating' && !panel;

  return (
    <PhoneFrame status={phase === 'replanning' || phase === 'generating' ? 'replanning' : 'live'}>
      <MonitorIsland nudge={nudge} onAct={(cmd) => { clearNudge(); sendCommand(cmd); }} onDismiss={clearNudge} />

      <PlanErrorBoundary>
        <AnimatePresence mode="wait">
          {showEmpty ? (
            <EmptyState key="empty" onPick={(text) => setSeed(text)} />
          ) : generating ? (
            <motion.div key="gen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <StageLine active />
              <Skeleton />
            </motion.div>
          ) : panel ? (
            <motion.div key="panel" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Panel panel={panel} phase={phase} now={now} changedIds={changedIds} onCommand={sendCommand} onToggle={toggleItem} busy={busy} />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </PlanErrorBoundary>

      {panel && (
        <button className="newbtn" onClick={handleNewSituation} title="New situation" aria-label="New situation">↺</button>
      )}

      <AnimatePresence>
        {toast && (
          <motion.div className={`toast toast--${toast.kind}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}>
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      <CommandBar onSubmit={handleSubmit} onImage={handleImage} busy={busy} centered={showEmpty} seedText={seed} />
    </PhoneFrame>
  );
}
