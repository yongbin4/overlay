import { useCallback, useReducer, useRef } from 'react';
import { normalizePanel } from '../lib/normalizePlan.js';
import { diffPanels } from '../lib/diffPlans.js';
import { applyBlockOps } from '../lib/monitorTick.js';
import { postPlan, postReplan } from '../lib/api.js';

const initial = {
  panel: null,
  phase: 'idle', // 'idle' | 'generating' | 'live' | 'replanning' | 'stale'
  changedIds: new Set(),
  busy: false,
  toast: null, // { kind, text } | null
  nudge: null, // { id, tone, text, command } | null
};

function reducer(state, action) {
  switch (action.type) {
    case 'GENERATE_START':
      return { ...state, phase: 'generating', busy: true, toast: null };
    case 'REPLAN_START':
      return { ...state, phase: 'replanning', busy: true, toast: null };
    case 'PANEL_OK': {
      const next = normalizePanel(action.panel);
      const changedIds = diffPanels(state.panel, next);
      return { ...state, panel: next, phase: 'live', busy: false, changedIds };
    }
    case 'REPLAN_FAIL':
      return {
        ...state,
        phase: state.panel ? 'stale' : 'idle',
        busy: false,
        toast: { kind: 'error', text: action.message || 'Could not reach Overlay. Showing the last panel.' },
      };
    case 'APPLY_PATCH': {
      if (!state.panel) return state;
      const blocks = applyBlockOps(state.panel.blocks, action.blockOps);
      const changedIds = new Set((action.blockOps || []).map((o) => o.id || o.block?.id).filter(Boolean));
      const panel = {
        ...state.panel,
        blocks,
        risk: action.risk || state.panel.risk,
        riskReason: action.riskReason || state.panel.riskReason,
      };
      return { ...state, panel, changedIds, nudge: action.nudge ?? state.nudge };
    }
    case 'TOGGLE_ITEM': {
      // Instant, local checklist toggle — no network/LLM. Flips one item's state in one block.
      if (!state.panel) return state;
      const blocks = state.panel.blocks.map((b) => {
        if (b.id !== action.blockId) return b;
        const items = (b.data.items || []).map((it) =>
          it.id === action.itemId ? { ...it, state: it.state === 'done' ? 'todo' : 'done' } : it
        );
        return { ...b, data: { ...b.data, items } };
      });
      return { ...state, panel: { ...state.panel, blocks }, changedIds: new Set([action.itemId]) };
    }
    case 'SET_NUDGE':
      return { ...state, nudge: action.nudge };
    case 'CLEAR_NUDGE':
      return { ...state, nudge: null };
    case 'CLEAR_TOAST':
      return { ...state, toast: null };
    case 'CLEAR_PULSE':
      return { ...state, changedIds: new Set() };
    case 'RESET':
      return { ...initial };
    default:
      return state;
  }
}

export function usePlan() {
  const [state, dispatch] = useReducer(reducer, initial);
  const panelRef = useRef(null);
  panelRef.current = state.panel;

  const generate = useCallback(async (text, image = null) => {
    dispatch({ type: 'GENERATE_START' });
    try {
      const panel = await postPlan(text, image);
      dispatch({ type: 'PANEL_OK', panel });
    } catch (e) {
      dispatch({ type: 'REPLAN_FAIL', message: e.message });
    }
  }, []);

  const sendCommand = useCallback(async (command) => {
    if (!panelRef.current) return generate(command);
    dispatch({ type: 'REPLAN_START' });
    try {
      const panel = await postReplan(command, panelRef.current);
      dispatch({ type: 'PANEL_OK', panel });
    } catch (e) {
      dispatch({ type: 'REPLAN_FAIL', message: e.message });
    }
  }, [generate]);

  const applyPatch = useCallback((patch) => dispatch({ type: 'APPLY_PATCH', ...patch }), []);
  const toggleItem = useCallback((blockId, itemId) => dispatch({ type: 'TOGGLE_ITEM', blockId, itemId }), []);
  const setNudge = useCallback((nudge) => dispatch({ type: 'SET_NUDGE', nudge }), []);
  const clearNudge = useCallback(() => dispatch({ type: 'CLEAR_NUDGE' }), []);
  const clearToast = useCallback(() => dispatch({ type: 'CLEAR_TOAST' }), []);
  const clearPulse = useCallback(() => dispatch({ type: 'CLEAR_PULSE' }), []);
  const reset = useCallback(() => dispatch({ type: 'RESET' }), []);

  return { ...state, generate, sendCommand, applyPatch, toggleItem, setNudge, clearNudge, clearToast, clearPulse, reset };
}
