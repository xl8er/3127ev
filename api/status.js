const { redis, guard, s, MONTH, carOf, kk } = require("./_lib");
const KEYS = ["front", "back", "left", "right"];

const clean = (arr, fs) =>
  [0, 1, 2].map((i) => {
    const r = (arr && arr[i]) || {};
    const o = {};
    fs.forEach((f) => (o[f] = s(r[f], 60)));
    return o;
  });

module.exports = async (req, res) => {
  try {
    if (!(await guard(req, res))) return;
    const car = carOf(req);
    if (!car) return res.status(400).json({ error: "bad car" });
    const PHOTOS = kk(car, "vl:photos");

    if (req.method === "GET") {
      const month = String(req.query.month || "");
      if (!MONTH.test(month)) return res.status(400).json({ error: "bad request" });
      const status = (await redis.get(kk(car, "vl:status:" + month))) || null;

      // 해당 월에 올린 사진만 돌려줍니다. (PDF 출력 후 지우는 방식이라 이전 달 사진은 쓰지 않습니다)
      const wanted = KEYS.map((k) => month + ":" + k);
      const vals = (await redis.hmget(PHOTOS, ...wanted)) || {};
      const photos = {};
      KEYS.forEach((k) => {
        const v = vals[month + ":" + k];
        if (v) photos[k] = { src: v, from: month };
      });
      return res.status(200).json({ status, photos });
    }

    if (req.method === "PUT") {
      const b = req.body || {};
      if (!MONTH.test(String(b.month || ""))) return res.status(400).json({ error: "bad request" });
      const st = b.status || {};
      const out = {
        issue: s(st.issue, 2000),
        note: s(st.note, 2000),
        charge: clean(st.charge, ["d", "a", "q", "v"]),
        maint: clean(st.maint, ["d", "a", "c", "v"]),
      };
      await redis.set(kk(car, "vl:status:" + b.month), out);
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    console.error("["+req.method+" "+req.url+"]", e);
    res.status(500).json({ error: "server error" });
  }
};
