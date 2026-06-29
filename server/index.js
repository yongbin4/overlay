import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { coldStart, replan, monitorEscalate } from './orchestrator.js';
import { MODEL, hasKey, takeMonitorToken } from './cerebras.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '12mb' })); // base64 images can be large

app.get('/api/health', (_req, res) => res.json({ ok: true, model: MODEL, hasKey }));

app.post('/api/plan', async (req, res) => {
  try {
    const text = String(req.body?.text ?? req.body?.prompt ?? '').slice(0, 4000);
    const image = typeof req.body?.image === 'string' && req.body.image.startsWith('data:image/') ? req.body.image : null;
    if (!text.trim() && !image) return res.status(400).json({ error: 'Missing situation text or image' });
    res.json(await coldStart(text, undefined, image));
  } catch (e) {
    console.error('[/api/plan]', e);
    res.status(500).json({ error: String(e?.message || e) });
  }
});

app.post('/api/replan', async (req, res) => {
  try {
    const command = String(req.body?.command ?? '').slice(0, 2000);
    const currentPanel = req.body?.currentPanel ?? req.body?.currentPlan;
    if (!command.trim()) return res.status(400).json({ error: 'Missing command' });
    if (!currentPanel) return res.status(400).json({ error: 'Missing currentPanel' });
    res.json(await replan(currentPanel, command));
  } catch (e) {
    console.error('[/api/replan]', e);
    res.status(500).json({ error: String(e?.message || e) });
  }
});

// Monitor escalation — nudge-only, token-bucketed so it can't blow the rate budget.
app.post('/api/monitor', async (req, res) => {
  try {
    const currentPanel = req.body?.currentPanel;
    const crossing = req.body?.crossing ?? {};
    if (!currentPanel) return res.status(400).json({ error: 'Missing currentPanel' });
    if (!takeMonitorToken()) return res.status(429).json({ error: 'monitor throttled', blockOps: [] });
    res.json(await monitorEscalate(currentPanel, crossing));
  } catch (e) {
    console.error('[/api/monitor]', e);
    res.status(500).json({ error: String(e?.message || e), blockOps: [] });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\nOverlay backend on :${PORT}`);
  console.log(`  model: ${MODEL}  |  apiKey: ${hasKey ? 'set' : 'MISSING (using fallbacks)'}\n`);
});
