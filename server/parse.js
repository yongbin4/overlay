/**
 * Tolerant JSON extractor. Models sometimes wrap JSON in ```fences```, add prose, or leave
 * trailing commas. This pulls out the outermost balanced {...} and parses it, returning null
 * on total failure instead of throwing.
 */
export function tryParse(raw) {
  if (typeof raw !== 'string') return null;

  let s = raw.trim();

  // 1. Strip ```json ... ``` or ``` ... ``` fences.
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();

  // 2. Direct parse first (the common, strict-mode case).
  const direct = safeJson(s);
  if (direct !== undefined) return direct;

  // 3. Extract the outermost balanced object {...}.
  const obj = extractBalanced(s);
  if (obj !== null) {
    const parsed = safeJson(obj) ?? safeJson(stripTrailingCommas(obj));
    if (parsed !== undefined) return parsed;
  }

  // 4. Last resort: strip trailing commas across the whole string.
  const cleaned = safeJson(stripTrailingCommas(s));
  return cleaned === undefined ? null : cleaned;
}

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}

// Remove trailing commas before } or ] (a common model mistake).
function stripTrailingCommas(s) {
  return s.replace(/,(\s*[}\]])/g, '$1');
}

// Find the first '{' and return the substring through its matching '}', respecting strings.
function extractBalanced(s) {
  const start = s.indexOf('{');
  if (start === -1) return null;

  let depth = 0;
  let inStr = false;
  let escaped = false;

  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }
  return null; // unbalanced
}
