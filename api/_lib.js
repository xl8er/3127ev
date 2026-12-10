const crypto = require("crypto");
const { createClient } = require("redis");

// Vercel 에서 Redis 를 연결하면 REDIS_URL(또는 KV_URL) 환경변수가 생깁니다.
// 이름 앞에 접두어가 붙어 있어도 찾을 수 있도록 끝 이름으로 검색합니다.
const pick = (re) => {
  const k = Object.keys(process.env).find((n) => re.test(n) && process.env[n]);
  return k ? process.env[k] : undefined;
};
const url = process.env.REDIS_URL || process.env.KV_URL || pick(/(REDIS_URL|KV_URL)$/);

let client = null;
let connecting = null;
async function conn() {
  if (!client) {
    client = createClient({
      url,
      socket: { connectTimeout: 5000, reconnectStrategy: (n) => (n > 2 ? new Error("redis reconnect failed") : 200) },
    });
    client.on("error", (e) => console.error("redis error:", e && e.message));
  }
  if (!client.isOpen) {
    if (!connecting) connecting = client.connect().finally(() => { connecting = null; });
    await connecting;
  }
  return client;
}

const ser = (v) => (typeof v === "string" ? v : JSON.stringify(v));
const de = (v) => {
  if (v == null) return null;
  try { return JSON.parse(v); } catch (e) { return v; }
};

// 화면/API 코드가 쓰기 쉬운 형태로 감싼 Redis 함수들 (객체는 JSON 으로 저장)
const redis = {
  async get(k) { return de(await (await conn()).get(k)); },
  async set(k, v) { return (await conn()).set(k, ser(v)); },
  async incr(k) { return (await conn()).incr(k); },
  async expire(k, sec) { return (await conn()).expire(k, sec); },
  async hset(k, o) {
    const m = {};
    Object.keys(o).forEach((f) => (m[f] = ser(o[f])));
    return (await conn()).hSet(k, m);
  },
  async hgetall(k) {
    const x = await (await conn()).hGetAll(k);
    const keys = Object.keys(x);
    if (!keys.length) return null;
    const o = {};
    keys.forEach((f) => (o[f] = de(x[f])));
    return o;
  },
  async hdel(k, ...f) { return (await conn()).hDel(k, f.length === 1 ? f[0] : f); },
  async hkeys(k) { return (await conn()).hKeys(k); },
  async hmget(k, ...fs) {
    const vals = await (await conn()).hmGet(k, fs);
    const o = {};
    fs.forEach((f, i) => { if (vals[i] != null) o[f] = de(vals[i]); });
    return o;
  },
};

function same(a, b) {
  const x = crypto.createHash("sha256").update(String(a)).digest();
  const y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

// 접속 코드 검사 + 같은 IP 의 반복 실패 제한(10분에 10회)
async function guard(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!url) {
    console.error("Redis 환경변수(REDIS_URL)를 찾지 못했습니다. Storage 에서 Redis 를 이 프로젝트에 Connect 했는지 확인하세요.");
    res.status(503).json({ error: "redis not configured" });
    return false;
  }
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

const CARS = ["ev", "1", "2", "3"];
// 차량 구분: ev(기존 레이 EV)는 예전 키를 그대로 쓰고, 나머지는 키 뒤에 #번호를 붙입니다.
const carOf = (req) => {
  const c = String(req.headers["x-car"] || "ev");
  return CARS.includes(c) ? c : null;
};
const kk = (car, key) => (car === "ev" ? key : key + "#" + car);

module.exports = { carOf, kk, redis, guard, s, num, MONTH };
