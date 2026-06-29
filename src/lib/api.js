// Thin fetch helpers with a 20s timeout. Throw on non-OK so the reducer can keep the last panel.

const TIMEOUT = 20000;

async function post(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    const err = new Error(detail.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.body = detail;
    throw err;
  }
  return res.json();
}

export const postPlan = (text, image = null) => post('/api/plan', image ? { text, image } : { text });
export const postReplan = (command, currentPanel) => post('/api/replan', { command, currentPanel });
export const postMonitor = (currentPanel, crossing) => post('/api/monitor', { currentPanel, crossing });
export const getHealth = () => fetch('/api/health').then((r) => r.json());
