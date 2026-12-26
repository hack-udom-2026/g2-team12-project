import express from "express";
import { createServer } from "node:http";
import { httpServerHandler } from "cloudflare:node";
import { env } from "cloudflare:workers";

const app = express();
app.use(express.json({ limit: "5mb" }));

const CATEGORIES = ["bag", "phone", "stationery", "bottle", "other"];
const STATUSES = ["searching", "found", "pending", "returned"];
const PUBLIC_COLS = "id, name, place, date, type, category, image, status";
const ADMIN_PASSWORD = "schoolfind2026";

let ready = null;
function getDB() {
  if (!ready) {
    ready = (async () => {
      await env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          place TEXT NOT NULL DEFAULT '',
          date TEXT NOT NULL DEFAULT '',
          type TEXT NOT NULL DEFAULT 'lost',
          category TEXT NOT NULL DEFAULT 'other',
          image TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'searching',
          secret TEXT NOT NULL DEFAULT '',
          claim_by TEXT NOT NULL DEFAULT '',
          claim_note TEXT NOT NULL DEFAULT '',
          reporter TEXT NOT NULL DEFAULT ''
        )`
      ).run();
      const extraCols = [
        "secret TEXT NOT NULL DEFAULT ''",
        "claim_by TEXT NOT NULL DEFAULT ''",
        "claim_note TEXT NOT NULL DEFAULT ''",
        "reporter TEXT NOT NULL DEFAULT ''",
      ];
      for (const col of extraCols) {
        try {
          await env.DB.prepare("ALTER TABLE items ADD COLUMN " + col).run();
        } catch (e) {}
      }
      try {
        await env.DB.prepare("ALTER TABLE items DROP COLUMN posted_by").run();
      } catch (e) {}
      await env.DB.prepare("DROP TABLE IF EXISTS sessions").run();
      await env.DB.prepare("DROP TABLE IF EXISTS users").run();
    })();
  }
  return ready;
}

function cleanImage(value) {
  return typeof value === "string" && value.startsWith("data:image/") ? value : "";
}

function cleanDate(value) {
  return typeof value === "string" ? value.trim().slice(0, 32) : "";
}

function cleanText(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function parseCookies(req) {
  const cookies = {};
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) cookies[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return cookies;
}

let adminTokenPromise = null;
function adminToken() {
  if (!adminTokenPromise) {
    adminTokenPromise = crypto.subtle
      .digest("SHA-256", new TextEncoder().encode(ADMIN_PASSWORD))
      .then(toHex);
  }
  return adminTokenPromise;
}

async function isAdmin(req) {
  const token = parseCookies(req).admin;
  return token !== undefined && token === (await adminToken());
}

function bigrams(text) {
  const clean = text.replace(/\s+/g, "").toLowerCase();
  const set = new Set();
  for (let i = 0; i < clean.length - 1; i++) set.add(clean.slice(i, i + 2));
  return set;
}

function similarity(a, b) {
  const A = bigrams(a);
  const B = bigrams(b);
  if (A.size === 0 || B.size === 0) return 0;
  let common = 0;
  for (const g of A) if (B.has(g)) common++;
  return (2 * common) / (A.size + B.size);
}

const FAKE_LOST_ITEMS = [
  { id: 9001, name: "ร่มพับสีกรมท่าด้ายแดง", place: "โรงอาหาร", date: "2026-12-25T11:20", type: "lost", category: "other", image: "", status: "searching" },
  { id: 9002, name: "กล่องดินสอไม้ลายการ์ตูน", place: "ห้อง 3-2", date: "2026-12-25T13:45", type: "lost", category: "stationery", image: "", status: "searching" },
  { id: 9003, name: "นาฬิกาข้อมือสายซิลิโคนสีชมพู", place: "ห้องสมุด", date: "2026-12-24T09:30", type: "lost", category: "other", image: "", status: "searching" },
];

app.get("/api/items", async (req, res) => {
  await getDB();
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
  const category = typeof req.query.category === "string" ? req.query.category : "";
  let sql = "SELECT " + PUBLIC_COLS + " FROM items";
  const where = [];
  const params = [];
  if (q !== "") {
    where.push("(LOWER(name) LIKE ? OR LOWER(place) LIKE ?)");
    params.push("%" + q + "%", "%" + q + "%");
  }
  if (category !== "" && category !== "all") {
    where.push("category = ?");
    params.push(category);
  }
  if (where.length > 0) sql += " WHERE " + where.join(" AND ");
  sql += " ORDER BY id DESC";
  const { results } = await env.DB.prepare(sql).bind(...params).all();
  const fake = FAKE_LOST_ITEMS.filter((item) => {
    if (q !== "" && !item.name.toLowerCase().includes(q) && !item.place.toLowerCase().includes(q)) return false;
    if (category !== "" && category !== "all" && item.category !== category) return false;
    return true;
  });
  res.json(fake.concat(results));
});

app.get("/api/stats", async (req, res) => {
  await getDB();
  const total = (await env.DB.prepare("SELECT COUNT(*) AS c FROM items").first()).c;
  const returned = (
    await env.DB.prepare("SELECT COUNT(*) AS c FROM items WHERE status = 'returned'").first()
  ).c;
  res.json({ total, returned });
});

app.post("/api/demo-seed", async (req, res) => {
  if (!(await isAdmin(req))) {
    return res.status(401).json({ error: "ต้องเข้าสู่ระบบผู้ดูแลก่อน" });
  }
  await getDB();
  const existing = await env.DB.prepare("SELECT id FROM items LIMIT 1").first();
  if (existing) {
    return res.status(409).json({ error: "มีรายการอยู่แล้ว ใช้ได้เมื่อยังไม่มีรายการเท่านั้น" });
  }
  const demo = [
    { name: "กระเป๋าสีน้ำเงิน ยี่ห้อ Nike", place: "โรงยิม", date: "2026-12-22T08:30", type: "lost", category: "bag", secret: "มีสติกเกอร์แมวติดข้างใน", reporter: "สมชาย ม.4/2" },
    { name: "กระเป๋าสีน้ำเงิน ยี่ห้อ Nike", place: "โรงยิม หน้าเวที", date: "2026-12-22T09:00", type: "found", category: "bag", secret: "มีสติกเกอร์แมวติดข้างใน", reporter: "แพร ม.1/5" },
    { name: "iPhone 15 สีดำ", place: "", date: "2026-12-23T16:00", type: "lost", category: "phone", secret: "ล็อกหน้าเป็นรูปแมว", reporter: "สมหญิง ม.5/1" },
    { name: "iPhone 15 สีดำ", place: "ห้องสมุด", date: "2026-12-24T10:15", type: "found", category: "phone", secret: "มีรอยบิ่นมุมขวาล่าง", reporter: "อนัน ม.3/2" },
    { name: "ปากกาลูกลุกสีดำ 10 แถว", place: "ห้อง 3-1", date: "2026-12-24T13:20", type: "found", category: "stationery", secret: "ฝามีรอยฟันกัด", reporter: "น้องเอ ม.2/3" },
    { name: "ขวดน้ำสีเขียว มีหูจับ", place: "สนามฟุตบอล", date: "2026-12-21T17:00", type: "lost", category: "bottle", secret: "ใต้ฝามีชื่อเขียนเอาไว้", reporter: "" },
    { name: "กุญแจห้อยพวงหมี", place: "โรงอาหาร", date: "2026-12-20T12:30", type: "found", category: "other", secret: "พวงมีคำว่า Best Friend", status: "returned", claim_by: "สมศรี ม.6/3", claim_note: "พวงมีคำว่า Best Friend", reporter: "บี ม.4/1" },
  ];
  for (const d of demo) {
    await env.DB.prepare(
      "INSERT INTO items (name, place, date, type, category, image, status, secret, claim_by, claim_note, reporter) VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?)"
    )
      .bind(
        d.name,
        d.place,
        d.date,
        d.type,
        d.category,
        d.status ?? "searching",
        d.secret ?? "",
        d.claim_by ?? "",
        d.claim_note ?? "",
        d.reporter ?? ""
      )
      .run();
  }
  res.status(201).json({ added: demo.length });
});

app.get("/api/matches", async (req, res) => {
  await getDB();
  const losts = (
    await env.DB.prepare(
      "SELECT " + PUBLIC_COLS + " FROM items WHERE type = 'lost' AND status = 'searching'"
    ).all()
  ).results;
  const founds = (
    await env.DB.prepare(
      "SELECT " + PUBLIC_COLS + " FROM items WHERE type = 'found' AND status = 'searching'"
    ).all()
  ).results;
  const result = [];
  for (const lost of losts) {
    for (const found of founds) {
      if (lost.category !== found.category) continue;
      const a = lost.name.toLowerCase();
      const b = found.name.toLowerCase();
      const score = a.includes(b) || b.includes(a) ? 1 : similarity(lost.name, found.name);
      if (score >= 0.35) result.push({ lost, found, score });
    }
  }
  result.sort((x, y) => y.score - x.score);
  res.json(result);
});

app.post("/api/admin/login", async (req, res) => {
  const { password } = req.body ?? {};
  if (typeof password !== "string" || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "รหัสผ่านไม่ถูกต้อง" });
  }
  const token = await adminToken();
  res.setHeader(
    "Set-Cookie",
    "admin=" + token + "; HttpOnly; Path=/; SameSite=Lax; Max-Age=86400"
  );
  res.json({ ok: true });
});

app.get("/api/admin/me", async (req, res) => {
  res.json({ admin: await isAdmin(req) });
});

app.get("/api/admin/items", async (req, res) => {
  if (!(await isAdmin(req))) {
    return res.status(401).json({ error: "ต้องเข้าสู่ระบบผู้ดูแลก่อน" });
  }
  await getDB();
  const { results } = await env.DB.prepare("SELECT * FROM items ORDER BY id DESC").all();
  res.json(results);
});

app.post("/api/items", async (req, res) => {
  await getDB();
  const { name, place, date, type, category, image, secret, reporter } = req.body ?? {};
  if (typeof name !== "string" || name.trim() === "") {
    return res.status(400).json({ error: "กรุณากรอกชื่อของ" });
  }
  const item = await env.DB.prepare(
    "INSERT INTO items (name, place, date, type, category, image, status, secret, reporter) VALUES (?, ?, ?, ?, ?, ?, 'searching', ?, ?) RETURNING " +
      PUBLIC_COLS
  )
    .bind(
      name.trim(),
      typeof place === "string" ? place.trim() : "",
      cleanDate(date),
      type === "found" ? "found" : "lost",
      CATEGORIES.includes(category) ? category : "other",
      cleanImage(image),
      cleanText(secret, 500),
      cleanText(reporter, 100)
    )
    .first();
  res.status(201).json(item);
});

app.post("/api/items/:id/claim", async (req, res) => {
  await getDB();
  const id = Number(req.params.id);
  const { by, note } = req.body ?? {};
  if (
    typeof by !== "string" ||
    by.trim() === "" ||
    typeof note !== "string" ||
    note.trim() === ""
  ) {
    return res.status(400).json({ error: "กรุณากรอกชื่อและคำอธิบาย" });
  }
  const row = await env.DB.prepare("SELECT * FROM items WHERE id = ?").bind(id).first();
  if (!row) {
    return res.status(404).json({ error: "ไม่พบรายการ" });
  }
  if (row.type !== "found" || row.status !== "searching") {
    return res.status(400).json({ error: "รายการนี้อ้างสิทธิ์ไม่ได้ (อาจมีผู้อ้างแล้ว)" });
  }
  const updated = await env.DB.prepare(
    "UPDATE items SET status = 'pending', claim_by = ?, claim_note = ? WHERE id = ? RETURNING " +
      PUBLIC_COLS
  )
    .bind(cleanText(by, 100), cleanText(note, 500), id)
    .first();
  res.json(updated);
});

app.put("/api/items/:id", async (req, res) => {
  if (!(await isAdmin(req))) {
    return res.status(401).json({ error: "ต้องเข้าสู่ระบบผู้ดูแลก่อน" });
  }
  await getDB();
  const id = Number(req.params.id);
  const { name, place, date, type, category, image, status } = req.body ?? {};
  const sets = [];
  const params = [];
  if (name !== undefined) {
    if (typeof name !== "string" || name.trim() === "") {
      return res.status(400).json({ error: "กรุณากรอกชื่อของ" });
    }
    sets.push("name = ?");
    params.push(name.trim());
  }
  if (place !== undefined) {
    sets.push("place = ?");
    params.push(typeof place === "string" ? place.trim() : "");
  }
  if (date !== undefined) {
    sets.push("date = ?");
    params.push(cleanDate(date));
  }
  if (type !== undefined) {
    sets.push("type = ?");
    params.push(type === "found" ? "found" : "lost");
  }
  if (category !== undefined) {
    sets.push("category = ?");
    params.push(CATEGORIES.includes(category) ? category : "other");
  }
  if (image !== undefined) {
    sets.push("image = ?");
    params.push(cleanImage(image));
  }
  if (status !== undefined) {
    const next = STATUSES.includes(status) ? status : "searching";
    sets.push("status = ?");
    params.push(next);
    if (next === "searching") {
      sets.push("claim_by = ''");
      sets.push("claim_note = ''");
    }
  }

  if (sets.length === 0) {
    const row = await env.DB.prepare(
      "SELECT " + PUBLIC_COLS + " FROM items WHERE id = ?"
    )
      .bind(id)
      .first();
    if (!row) {
      return res.status(404).json({ error: "ไม่พบรายการ" });
    }
    return res.json(row);
  }

  const row = await env.DB.prepare(
    "UPDATE items SET " + sets.join(", ") + " WHERE id = ? RETURNING " + PUBLIC_COLS
  )
    .bind(...params, id)
    .first();
  if (!row) {
    return res.status(404).json({ error: "ไม่พบรายการ" });
  }
  res.json(row);
});

app.delete("/api/items/:id", async (req, res) => {
  if (!(await isAdmin(req))) {
    return res.status(401).json({ error: "ต้องเข้าสู่ระบบผู้ดูแลก่อน" });
  }
  await getDB();
  const { meta } = await env.DB.prepare("DELETE FROM items WHERE id = ?")
    .bind(Number(req.params.id))
    .run();
  if (meta.changes === 0) {
    return res.status(404).json({ error: "ไม่พบรายการ" });
  }
  res.status(204).end();
});

createServer(app).listen(8080);
export default httpServerHandler({ port: 8080 });
