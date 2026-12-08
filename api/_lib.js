const crypto = require("crypto");
const { Redis } = require("@upstash/redis");

// Vercel 마켓플레이스의 Upstash Redis 를 연결하면 아래 환경변수 중 하나가 자동으로 생깁니다.
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const redis = new Redis({ url, token });

function same(a, b) {
  const x = crypto.createHash("sha256").update(String(a)).digest();
  const y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

// 접속 코드 검사 + 같은 IP 의 반복 실패 제한(10분에 10회)
async function guard(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const code = process.env.ACCESS_CODE;
  if (!code) {
    res.status(503).json({ error: "ACCESS_CODE 환경변수가 설정되지 않았습니다." });
    return false;
  }
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  const fk = "vl:fail:" + ip;
  const fails = Number(await redis.get(fk)) || 0;
  if (fails >= 10) {
    res.status(429).json({ error: "too many attempts" });
    return false;
  }
  if (!same(req.headers["x-access-code"] || "", code)) {
    await redis.incr(fk);
    await redis.expire(fk, 600);
    res.status(401).json({ error: "unauthorized" });
    return false;
  }
  return true;
}

const s = (v, n) => String(v == null ? "" : v).slice(0, n);
const num = (v) => {
  const x = parseInt(v, 10);
  return Number.isFinite(x) && x >= 0 ? x : 0;
};
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

module.exports = { redis, guard, s, num, MONTH };
