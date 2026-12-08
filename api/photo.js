const { redis, guard, MONTH } = require("./_lib");
const PHOTOS = "vl:photos";
const KEYS = ["front", "back", "left", "right"];

module.exports = async (req, res) => {
  try {
    if (!(await guard(req, res))) return;

    if (req.method === "PUT") {
      const b = req.body || {};
      const data = String(b.data || "");
      if (!MONTH.test(String(b.month || "")) || !KEYS.includes(b.key) ||
          !data.startsWith("data:image/jpeg;base64,") || data.length > 600000) {
        return res.status(400).json({ error: "bad request" });
      }
      await redis.hset(PHOTOS, { [b.month + ":" + b.key]: data });
      return res.status(200).json({ ok: true });
    }

    if (req.method === "DELETE") {
      const month = String(req.query.month || "");
      const key = String(req.query.key || "");
      if (!MONTH.test(month) || !KEYS.includes(key)) return res.status(400).json({ error: "bad request" });
      await redis.hdel(PHOTOS, month + ":" + key);
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    console.error("["+req.method+" "+req.url+"]", e);
    res.status(500).json({ error: "server error" });
  }
};
