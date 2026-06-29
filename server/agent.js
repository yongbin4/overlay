import { chat } from './cerebras.js';
import { tryParse } from './parse.js';

/**
 * Run one agent with a 4-tier robustness ladder so the route never throws:
 *   Tier 0  strict structured output (json_schema)
 *   Tier 1  tolerant parse of the raw string
 *   Tier 2  one temp-0 repair pass
 *   Tier 3  deterministic fallback()
 *
 * @param {object} cfg
 * @param {string} cfg.role      short id, used as schema name + in logs
 * @param {string} cfg.system    system prompt
 * @param {string} cfg.user      user message
 * @param {object} cfg.schema    JSON schema for strict mode
 * @param {(o:any)=>boolean} cfg.validate  shape check
 * @param {()=>any} cfg.fallback deterministic safe result
 */
export async function callAgent({ role, system, user, schema, validate, fallback, image = null }) {
  const t0 = Date.now();
  let raw;

  try {
    raw = await chat(system, user, schema, { name: role, temperature: 0.2, image });
  } catch (e) {
    console.warn(`[${role}] call failed: ${e.message}`);
    return fallback();
  }

  let obj = tryParse(raw);
  if (obj && validate(obj)) {
    console.log(`[${role}] ok in ${Date.now() - t0}ms`);
    return obj;
  }

  // Tier 2: one cheap repair pass at temperature 0.
  try {
    raw = await chat(
      'You repair JSON. Output ONLY valid JSON matching the schema. No prose, no fences.',
      `Schema:\n${JSON.stringify(schema)}\n\nFix this to match the schema exactly:\n${raw}`,
      schema,
      { name: `${role}_repair`, temperature: 0 }
    );
    obj = tryParse(raw);
    if (obj && validate(obj)) {
      console.log(`[${role}] ok after repair in ${Date.now() - t0}ms`);
      return obj;
    }
  } catch (e) {
    console.warn(`[${role}] repair failed: ${e.message}`);
  }

  console.warn(`[${role}] using deterministic fallback`);
  return fallback();
}

// Cheap structural validators (just enough to catch a useless response).
export const hasArrays =
  (...keys) =>
  (o) =>
    o && typeof o === 'object' && keys.every((k) => Array.isArray(o[k]));

export const hasKeys =
  (...keys) =>
  (o) =>
    o && typeof o === 'object' && keys.every((k) => k in o);
