const { redis, guard, s, num, carOf, kk } = require("./_lib");

module.exports = async (req, res) => {
  try {
    if (!(await guard(req, res))) return;
    const car = carOf(req);
    if (!car) return res.status(400).json({ error: "bad car" });
    const KEY = kk(car, "vl:records");

    if (req.method === "GET") {
      const all = (await redis.hgetall(KEY)) || {};
      return res.status(200).json({ records: Object.values(all) });
    }

    if (req.method === "POST") {
      const b = req.body || {};
      const id = Number(b.id);
      if (!Number.isSafeInteger(id) || id <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(String(b.date || ""))) {
        return res.status(400).json({ error: "bad request" });
      }
      const rec = {
        id,
        date: b.date,
        t1: s(b.t1, 5),
        t2: s(b.t2, 5),
        dist: num(b.dist),
        total: num(b.total),
        dest: s(b.dest, 100),
        driver: s(b.driver, 30),
        work: s(b.work, 200),
        ppl: num(b.ppl),
        note: s(b.note, 200),
      };
      await redis.hset(KEY, { [String(id)]: rec });
      return res.status(200).json({ ok: true });
    }

    if (req.method === "DELETE") {
      const id = parseInt(req.query.id, 10);
      if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ error: "bad request" });
      await redis.hdel(KEY, String(id));
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    console.error("["+req.method+" "+req.url+"]", e);
    res.status(500).json({ error: "server error" });
  }
};
