const { guard } = require("./_lib");

module.exports = async (req, res) => {
  try {
    if (!(await guard(req, res))) return;
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error("["+req.method+" "+req.url+"]", e);
    res.status(500).json({ error: "server error" });
  }
};
