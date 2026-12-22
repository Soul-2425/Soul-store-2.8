/**
 * Soul store v2.8 — Micro-Relay con IP Fija para Binance Pay
 * Desplegar SOLO en la Fase Final tras autorización explícita del usuario.
 *
 * Variables requeridas en el servidor del relay (Railway / Fly.io / VPS):
 *   PORT=8080
 *   RELAY_SHARED_SECRET=<token compartido con Vercel>
 *   BINANCE_API_KEY=<solo lectura>
 *   BINANCE_API_SECRET=<solo lectura>
 */
import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.PORT ?? 8080);
const RELAY_SECRET = process.env.RELAY_SHARED_SECRET ?? "";
const BINANCE_API_KEY = process.env.BINANCE_API_KEY ?? "";
const BINANCE_API_SECRET = process.env.BINANCE_API_SECRET ?? "";

let cachedPayload = null;
let cacheExpiresAt = 0;

function safeEqual(a, b) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

const server = http.createServer(async (req, res) => {
  if (req.url === "/health" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, configured: Boolean(BINANCE_API_KEY && BINANCE_API_SECRET) }));
    return;
  }

  if (req.url === "/v1/pay/transactions" && req.method === "GET") {
    const provided = String(req.headers["x-relay-secret"] ?? "");
    if (!RELAY_SECRET || !safeEqual(provided, RELAY_SECRET)) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Unauthorized" }));
      return;
    }

    if (!BINANCE_API_KEY || !BINANCE_API_SECRET) {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Binance credentials not configured yet" }));
      return;
    }

    if (cachedPayload && Date.now() < cacheExpiresAt) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(cachedPayload);
      return;
    }

    try {
      const timestamp = Date.now();
      const query = `timestamp=${timestamp}&limit=100`;
      const signature = crypto
        .createHmac("sha256", BINANCE_API_SECRET)
        .update(query)
        .digest("hex");

      const upstream = await fetch(
        `https://api.binance.com/sapi/v1/pay/transactions?${query}&signature=${signature}`,
        {
          headers: {
            "X-MBX-APIKEY": BINANCE_API_KEY,
          },
        }
      );

      const text = await upstream.text();
      if (upstream.ok) {
        cachedPayload = text;
        cacheExpiresAt = Date.now() + 8000; // 8s TTL anti-429
      }

      res.writeHead(upstream.status, { "Content-Type": "application/json" });
      res.end(text);
    } catch (err) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Upstream error" }));
    }
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, () => {
  console.log(`[binance-pay-relay] listening on :${PORT}`);
});
