// Shared game state for one room.
//   GET  /api/state?keys=rooms/ABCD,ctl/ABCD   -> { "rooms/ABCD": {...} | null, ... }
//   POST /api/state  { key: "rooms/ABCD", value: {...} }
// rooms/<CODE> = the student's game, ctl/<CODE> = teacher controls, notes/<CODE> = teacher notes.
import { redis, redisReady, allow, clientIp } from "../lib/redis.js";

const KEY_RE = /^(rooms|ctl|notes)\/[A-Z]{4}$/;
const TTL = 60 * 60 * 24 * 14; // keep a room for 14 days
const MAX_BYTES = 100_000;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!redisReady) return res.status(503).json({ error: "storage_not_connected" });
  try {
    if (req.method === "GET") {
      const keys = String(req.query.keys || "").split(",").filter(Boolean).slice(0, 6);
      if (!keys.length || !keys.every(k => KEY_RE.test(k))) return res.status(400).json({ error: "bad_keys" });
      const vals = await redis("MGET", ...keys.map(k => "fr:" + k));
      const out = {};
      keys.forEach((k, i) => { try { out[k] = vals[i] ? JSON.parse(vals[i]) : null; } catch { out[k] = null; } });
      return res.status(200).json(out);
    }
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      const { key, value } = body;
      if (!KEY_RE.test(String(key))) return res.status(400).json({ error: "bad_key" });
      if (!value || typeof value !== "object" || Array.isArray(value)) return res.status(400).json({ error: "bad_value" });
      const json = JSON.stringify(value);
      if (json.length > MAX_BYTES) return res.status(413).json({ error: "too_large" });
      if (!(await allow("fr:rlw:" + clientIp(req), 600, 600))) return res.status(429).json({ error: "rate_limited" });
      await redis("SET", "fr:" + key, json, "EX", TTL);
      return res.status(200).json({ ok: true });
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method_not_allowed" });
  } catch (e) {
    console.error("state error", e);
    return res.status(500).json({ error: "server_error" });
  }
}
