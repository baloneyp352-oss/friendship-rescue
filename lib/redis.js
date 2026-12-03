// Tiny Upstash Redis REST client (no dependencies).
// Works with the env vars the Vercel <-> Upstash integration creates.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const redisReady = Boolean(URL_ && TOKEN);

export async function redis(...command) {
  if (!redisReady) throw new Error("Redis is not connected (KV_REST_API_URL / KV_REST_API_TOKEN missing)");
  const r = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
  });
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(data.error || `Redis HTTP ${r.status}`);
  return data.result;
}

// Simple fixed-window rate limit. Returns true when the call is allowed.
export async function allow(key, limit, windowSec) {
  const n = await redis("INCR", key);
  if (n === 1) await redis("EXPIRE", key, windowSec);
  return n <= limit;
}

export function clientIp(req) {
  const xf = req.headers["x-forwarded-for"];
  return (Array.isArray(xf) ? xf[0] : (xf || "")).split(",")[0].trim() || "unknown";
}
