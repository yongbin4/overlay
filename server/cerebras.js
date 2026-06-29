import Cerebras from '@cerebras/cerebras_cloud_sdk';

// Gemma 4 31B on Cerebras is the model this project is built around. Override with one env var:
//   MODEL=gemma-4-31b   (or CEREBRAS_MODEL=gemma-4-31b)
export const MODEL = process.env.MODEL ?? process.env.CEREBRAS_MODEL ?? 'gemma-4-31b';

// Gemma 4 31B and gpt-oss-* both support strict json_schema response_format on Cerebras (strict: true
// constrains output to our JSON schema). If you point MODEL at something that lacks it, set
// SUPPORTS_JSON_SCHEMA=0 to fall back to plain json_object mode (still valid JSON, no schema enforcement);
// the orchestrator's coercion layer repairs field-name variance either way.
export const SUPPORTS_JSON_SCHEMA =
  process.env.SUPPORTS_JSON_SCHEMA === '0'
    ? false
    : MODEL.startsWith('gemma-4') || MODEL.startsWith('gpt-oss');

const API_KEY = process.env.CEREBRAS_API_KEY;

export const hasKey = Boolean(API_KEY && API_KEY !== 'your-api-key-here');

if (!hasKey) {
  console.warn(
    '\n[cerebras] CEREBRAS_API_KEY is not set (or still the placeholder).\n' +
      '          Add it to .env — the server will run but every model call will fall back\n' +
      '          to a deterministic plan until a real key is present.\n'
  );
}

// Only construct the SDK client when we actually have a key; otherwise callers use fallbacks.
export const client = hasKey ? new Cerebras({ apiKey: API_KEY, timeout: 20000 }) : null;

/**
 * One chat call with the right response_format. Returns the raw string content.
 * Throws if there is no client (no key) — callAgent() catches this and uses a fallback.
 */
export async function chat(system, user, schema, { temperature = 0.2, name = 'plan', image = null } = {}) {
  if (!client) throw new Error('No Cerebras client (missing CEREBRAS_API_KEY)');

  const response_format =
    SUPPORTS_JSON_SCHEMA && schema
      ? { type: 'json_schema', json_schema: { name, strict: true, schema } }
      : { type: 'json_object' };

  // Gemma 4 multimodal: pass the image as a base64 data URI in OpenAI content-parts format.
  const userContent = image
    ? [
        { type: 'text', text: user },
        { type: 'image_url', image_url: { url: image } },
      ]
    : user;

  const completion = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: userContent },
    ],
    response_format,
    temperature,
    stream: false,
  });

  return completion.choices?.[0]?.message?.content ?? '';
}

// Monitor token bucket: at most one LLM-backed monitor escalation per window, so the background
// time-watcher can never starve user commands or blow the ~5 rpm free-tier budget.
const MONITOR_WINDOW_MS = 60000;
let lastMonitorCall = 0;
export function takeMonitorToken() {
  const t = Date.now();
  if (t - lastMonitorCall < MONITOR_WINDOW_MS) return false;
  lastMonitorCall = t;
  return true;
}
