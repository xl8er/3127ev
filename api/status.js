const { redis, guard, s, MONTH } = require("./_lib");
const PHOTOS = "vl:photos";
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

    if (req.method === "GET") {
      const month = String(req.query.month || "");
      if (!MONTH.test(month)) return res.status(400).json({ error: "bad request" });
      const status = (await redis.get("vl:status:" + month)) || null;

      // 해당 월에 사진이 없으면 가장 최근 이전 달 사진을 대신 보여 줍니다.
      const fields = (await redis.hkeys(PHOTOS)) || [];
      const pick = {};
      KEYS.forEach((k) => {
        const c = fields.filter((f) => f.endsWith(":" + k) && f.slice(0, 7) <= month).sort();
        if (c.length) pick[k] = c[c.length - 1];
      });
      const wanted = Object.values(pick);
      const photos = {};
      if (wanted.length) {
        const vals = (await redis.hmget(PHOTOS, ...wanted)) || {};
        KEYS.forEach((k) => {
          if (pick[k] && vals[pick[k]]) photos[k] = { src: vals[pick[k]], from: pick[k].slice(0, 7) };
        });
      }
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
      await redis.set("vl:status:" + b.month, out);
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    console.error("["+req.method+" "+req.url+"]", e);
    res.status(500).json({ error: "server error" });
  }
};
