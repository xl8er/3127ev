const { redis, guard, MONTH, carOf, kk } = require("./_lib");
const KEYS = ["front", "back", "left", "right"];

module.exports = async (req, res) => {
  try {
    if (!(await guard(req, res))) return;
    const car = carOf(req);
    if (!car) return res.status(400).json({ error: "bad car" });
    const PHOTOS = kk(car, "vl:photos");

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
      // 월간 PDF 출력 후 정리: 해당 월과 그 이전 달 사진을 모두 지웁니다.
      if (req.query.upto === "1") {
        if (!MONTH.test(month)) return res.status(400).json({ error: "bad request" });
        const fields = ((await redis.hkeys(PHOTOS)) || []).filter((f) => f.slice(0, 7) <= month);
        if (fields.length) await redis.hdel(PHOTOS, ...fields);
        return res.status(200).json({ ok: true, deleted: fields.length });
      }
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
