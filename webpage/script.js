// JavaScript: สิ่งที่เกิดขึ้นตอนกด
const CATEGORY_LABELS = {
  bag: "กระเป๋า",
  phone: "โทรศัพท์",
  stationery: "เครื่องเขียน",
  bottle: "ขวดน้ำ",
  other: "อื่นๆ",
};

const STATUS_LABELS = {
  searching: "กำลังตามหา",
  found: "พบแล้ว",
  pending: "รอตรวจสอบ",
  returned: "ส่งคืนแล้ว",
};

const PICKUP_POINT = "ห้อง 5/3 อาคารนุรฟาตีมะห์ เวลา 9:00–15:50";

const form = document.getElementById("report-form");
const list = document.getElementById("item-list");
const searchBox = document.getElementById("search-box");
const filterCategory = document.getElementById("filter-category");
const overlay = document.getElementById("modal-overlay");
const claimOverlay = document.getElementById("claim-overlay");
const adminLoginOverlay = document.getElementById("admin-login-overlay");
const notifBox = document.getElementById("notif-box");
const notifList = document.getElementById("notif-list");
const notifSummary = document.getElementById("notif-summary");
const adminBody = document.getElementById("admin-body");
const adminMatchList = document.getElementById("admin-match-list");
const tabs = document.querySelectorAll(".tab");

let currentItem = null;
let claimItem = null;
let matches = [];
let currentView = "home";
let isAdmin = false;

const BOY_LINES = [
  "ของหายเรื่องของพี่ รีบแจ้ง!",
  "เดี๋ยวพี่หาให้ อย่าเครียดนะ",
  "ใครพบของ ฝากแจ้งด้วยนะ",
  "ตรวจกระเป๋าก่อนกลับบ้านนะ",
  "ยิ่งแจ้งเร็ว ยิ่งหาเจอไว!",
];

const GIRL_LINES = [
  "เขียนชื่อบนของ ช่วยได้เยอะนะ",
  "พบของแล้วฝากห้อง 5/3 ได้เลย",
  "หวังว่าทุกคนได้ของคืนเร็วๆ นะ",
  "อย่าเก็บของคนอื่นไว้คนเดียวนะ",
  "ของมีค่า อย่าวางไว้ที่โล่งๆ",
];

const CONFETTI_COLORS = ["#f9a8d4", "#c4b5fd", "#a7f3d0", "#fde68a", "#bfdbfe", "#ffffff", "#fbcfe8"];

function setupSpeech(id, lines) {
  const el = document.getElementById(id);
  let current = -1;
  const pick = () => {
    let i = Math.floor(Math.random() * lines.length);
    if (i === current) i = (i + 1) % lines.length;
    current = i;
    return lines[i];
  };
  el.textContent = pick();
  setInterval(() => {
    el.classList.add("fade");
    setTimeout(() => {
      el.textContent = pick();
      el.classList.remove("fade");
    }, 300);
  }, 5000);
}

function celebrate() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 70; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti";
    piece.style.left = Math.random() * 100 + "vw";
    piece.style.background = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
    piece.style.width = 6 + Math.random() * 6 + "px";
    piece.style.height = 6 + Math.random() * 5 + "px";
    if (Math.random() < 0.35) piece.style.borderRadius = "50%";
    piece.style.setProperty("--dx", Math.random() * 160 - 80 + "px");
    piece.style.setProperty("--r", 360 + Math.random() * 720 + "deg");
    piece.style.animationDuration = 2.4 + Math.random() * 1.2 + "s";
    piece.style.animationDelay = Math.random() * 0.5 + "s";
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 4500);
  }
}

async function loadAdminState() {
  const res = await fetch("/api/admin/me");
  const data = await res.json();
  isAdmin = data.admin === true;
}

async function loadItems() {
  const params = new URLSearchParams();
  const q = searchBox.value.trim();
  if (q !== "") params.set("q", q);
  if (filterCategory.value !== "all") params.set("category", filterCategory.value);
  const res = await fetch("/api/items?" + params.toString());
  render(await res.json());
}

async function loadMatches() {
  const res = await fetch("/api/matches");
  matches = await res.json();
  renderNotif();
  renderMatchList(adminMatchList);
}

async function loadAdmin() {
  if (!isAdmin) return;
  const res = await fetch("/api/admin/items");
  if (!res.ok) {
    isAdmin = false;
    adminBody.innerHTML = "";
    return;
  }
  renderAdmin(await res.json());
}

async function loadStats() {
  const res = await fetch("/api/stats");
  const stats = await res.json();
  const pill = document.getElementById("success-pill");
  if (stats.returned > 0) {
    pill.textContent = "คืนของสำเร็จแล้ว " + stats.returned + " ชิ้น";
    pill.classList.remove("hidden");
  } else {
    pill.classList.add("hidden");
  }
}

async function refreshAll() {
  await Promise.all([loadItems(), loadMatches(), loadStats()]);
  if (currentView === "admin") await loadAdmin();
}

function statusLabel(item) {
  return STATUS_LABELS[item.status] ?? "กำลังตามหา";
}

function statusChipClass(item) {
  if (item.status === "returned") return "chip-status-returned";
  if (item.status === "found") return "chip-status-found";
  if (item.status === "pending") return "chip-status-pending";
  return "chip-status-searching";
}

function formatDate(dateStr) {
  if (typeof dateStr !== "string" || dateStr === "") return "ไม่ระบุ";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "ไม่ระบุ";
  return d.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" });
}

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function shrinkImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const MAX = 480;
      const longest = Math.max(img.width, img.height);
      if (longest <= MAX) {
        resolve(dataUrl);
        return;
      }
      const scale = MAX / longest;
      const width = Math.round(img.width * scale);
      const height = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = document.getElementById("item-name").value.trim();
  const place = document.getElementById("item-place").value.trim();
  const date = document.getElementById("item-date").value;
  const type = document.getElementById("item-type").value;
  const category = document.getElementById("item-category").value;
  const secret = document.getElementById("item-secret").value.trim();
  const reporter = document.getElementById("item-reporter").value.trim();
  if (name === "") return;
  let image = "";
  const file = document.getElementById("item-image").files[0];
  if (file) {
    try {
      image = await shrinkImage(await readImage(file));
    } catch {
      alert("อ่านรูปภาพไม่สำเร็จ");
      return;
    }
  }
  const res = await fetch("/api/items", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, place, date, type, category, image, secret, reporter }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    alert(data.error ?? "ส่งไม่สำเร็จ");
    return;
  }
  const newItem = await res.json();
  form.reset();
  await refreshAll();
  const isNewMatched = matches.some(
    (m) => m.lost.id === newItem.id || m.found.id === newItem.id
  );
  if (isNewMatched) {
    notifBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
    notifBox.classList.add("new");
    setTimeout(() => notifBox.classList.remove("new"), 4500);
  }
});

searchBox.addEventListener("input", loadItems);
filterCategory.addEventListener("change", loadItems);

function render(items) {
  list.innerHTML = "";
  if (items.length === 0) {
    const searching = searchBox.value.trim() !== "" || filterCategory.value !== "all";
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = searching ? "ไม่พบรายการที่ตรงกับการค้นหา" : "ยังไม่มีรายการ";
    list.appendChild(li);
    return;
  }
  for (const item of items) {
    const li = document.createElement("li");
    li.addEventListener("click", (event) => {
      if (event.target.closest("button")) return;
      openDetail(item);
    });

    if (item.image !== "") {
      const img = document.createElement("img");
      img.src = item.image;
      img.alt = item.name;
      li.appendChild(img);
    } else {
      const ph = document.createElement("div");
      ph.className = "img-placeholder";
      ph.textContent = "ไม่มีรูปภาพ";
      li.appendChild(ph);
    }

    const body = document.createElement("div");
    body.className = "card-body";

    const nameEl = document.createElement("div");
    nameEl.className = "item-name";
    nameEl.textContent = item.name;
    body.appendChild(nameEl);

    const placeEl = document.createElement("div");
    placeEl.className = "item-place";
    placeEl.textContent = item.place !== "" ? "สถานที่: " + item.place : "ไม่ระบุสถานที่";
    body.appendChild(placeEl);

    const dateEl = document.createElement("div");
    dateEl.className = "item-place";
    dateEl.textContent = "วันที่: " + formatDate(item.date);
    body.appendChild(dateEl);

    const badges = document.createElement("div");
    badges.className = "badges";

    const typeBadge = document.createElement("span");
    typeBadge.className = "badge " + item.type;
    typeBadge.textContent = item.type === "lost" ? "ของหาย" : "พบของ";

    const catChip = document.createElement("span");
    catChip.className = "chip";
    catChip.textContent = CATEGORY_LABELS[item.category] ?? "อื่นๆ";

    const statusChip = document.createElement("span");
    statusChip.className = "chip " + statusChipClass(item);
    statusChip.textContent = statusLabel(item);

    badges.append(typeBadge, catChip, statusChip);
    body.appendChild(badges);

    const buttons = document.createElement("div");
    buttons.className = "card-buttons";

    if (item.type === "found" && item.status === "searching") {
      const claimBtn = document.createElement("button");
      claimBtn.className = "claim-btn";
      claimBtn.textContent = "อ้างสิทธิ์";
      claimBtn.addEventListener("click", () => openClaim(item));
      buttons.appendChild(claimBtn);
    }

    const viewBtn = document.createElement("button");
    viewBtn.className = "view-btn";
    viewBtn.textContent = "ดูรายละเอียด";
    viewBtn.addEventListener("click", () => openDetail(item));

    buttons.appendChild(viewBtn);

    if (isAdmin) {
      const del = document.createElement("button");
      del.className = "delete-btn";
      del.textContent = "ลบ";
      del.addEventListener("click", async () => {
        await fetch("/api/items/" + item.id, { method: "DELETE" });
        refreshAll();
      });
      buttons.appendChild(del);
    }
    body.appendChild(buttons);

    li.appendChild(body);
    list.appendChild(li);
  }
}

function renderNotif() {
  if (matches.length === 0) {
    notifBox.classList.add("hidden");
    return;
  }
  notifBox.classList.remove("hidden");
  notifSummary.textContent =
    "พบ " + matches.length + " คู่ที่อาจตรงกัน ตรวจสอบแล้วอัปเดตสถานะเมื่อได้ของคืน";
  renderMatchList(notifList);
}

function renderMatchList(ul) {
  ul.innerHTML = "";
  if (matches.length === 0) {
    const li = document.createElement("li");
    li.className = "match-empty";
    li.textContent = "ยังไม่มีคู่ที่อาจตรงกัน";
    ul.appendChild(li);
    return;
  }
  for (const m of matches) {
    const li = document.createElement("li");
    li.className = "match-row";

    const lostBtn = document.createElement("span");
    lostBtn.className = "link-name";
    lostBtn.textContent = m.lost.name + " (ของหาย)";
    lostBtn.addEventListener("click", () => openDetail(m.lost));

    const arrow = document.createElement("span");
    arrow.className = "match-arrow";
    arrow.textContent = "↔";

    const foundBtn = document.createElement("span");
    foundBtn.className = "link-name";
    foundBtn.textContent = m.found.name + " (พบของ)";
    foundBtn.addEventListener("click", () => openDetail(m.found));

    const score = document.createElement("span");
    score.className = "match-score";
    score.textContent = Math.round(m.score * 100) + "%";

    li.append(lostBtn, arrow, foundBtn, score);
    ul.appendChild(li);
  }
}

function td(text) {
  const c = document.createElement("td");
  c.textContent = text;
  return c;
}

function renderAdmin(items) {
  document.getElementById("stat-total").textContent = items.length;
  document.getElementById("stat-searching").textContent = items.filter(
    (i) => i.status === "searching"
  ).length;
  document.getElementById("stat-pending").textContent = items.filter(
    (i) => i.status === "pending"
  ).length;
  document.getElementById("stat-found").textContent = items.filter(
    (i) => i.status === "found"
  ).length;
  document.getElementById("stat-returned").textContent = items.filter(
    (i) => i.status === "returned"
  ).length;

  adminBody.innerHTML = "";
  for (const item of items) {
    const tr = document.createElement("tr");

    const tdImg = document.createElement("td");
    if (item.image !== "") {
      const img = document.createElement("img");
      img.src = item.image;
      img.alt = item.name;
      tdImg.appendChild(img);
    } else {
      const ph = document.createElement("div");
      ph.className = "thumb-ph";
      tdImg.appendChild(ph);
    }

    const tdStatus = document.createElement("td");
    const select = document.createElement("select");
    select.className = "admin-status";
    for (const [value, label] of Object.entries(STATUS_LABELS)) {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = label;
      select.appendChild(opt);
    }
    select.value = STATUS_LABELS[item.status] ? item.status : "searching";
    select.addEventListener("change", async () => {
      await fetch("/api/items/" + item.id, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: select.value }),
      });
      if (select.value === "returned") celebrate();
      refreshAll();
    });
    tdStatus.appendChild(select);

    const tdSecret = td(item.secret !== "" ? item.secret : "-");
    tdSecret.className = "wide-cell";

    const tdClaim = document.createElement("td");
    tdClaim.className = "wide-cell";
    if (item.claim_by !== "" || item.claim_note !== "") {
      const by = document.createElement("div");
      by.textContent = "ผู้อ้าง: " + item.claim_by;
      const note = document.createElement("div");
      note.textContent = "คำอธิบาย: " + item.claim_note;
      tdClaim.append(by, note);
    } else {
      tdClaim.textContent = "-";
    }

    const tdAction = document.createElement("td");
    tdAction.className = "actions";
    const del = document.createElement("button");
    del.className = "delete-btn";
    del.textContent = "ลบ";
    del.addEventListener("click", async () => {
      await fetch("/api/items/" + item.id, { method: "DELETE" });
      refreshAll();
    });
    tdAction.appendChild(del);
    if (item.status === "pending") {
      const approve = document.createElement("button");
      approve.className = "table-btn";
      approve.textContent = "อนุมัติ";
      approve.addEventListener("click", async () => {
        await fetch("/api/items/" + item.id, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "returned" }),
        });
        celebrate();
        refreshAll();
      });
      const reject = document.createElement("button");
      reject.className = "table-btn secondary";
      reject.textContent = "ปฏิเสธ";
      reject.addEventListener("click", async () => {
        await fetch("/api/items/" + item.id, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "searching" }),
        });
        refreshAll();
      });
      tdAction.append(approve, reject);
    }

    tr.append(
      tdImg,
      td(item.name),
      td(item.type === "lost" ? "ของหาย" : "พบของ"),
      td(CATEGORY_LABELS[item.category] ?? "อื่นๆ"),
      td(item.place !== "" ? item.place : "-"),
      td(formatDate(item.date)),
      td(item.reporter !== "" ? item.reporter : "-"),
      tdStatus,
      tdSecret,
      tdClaim,
      tdAction
    );
    adminBody.appendChild(tr);
  }
}

function openDetail(item) {
  currentItem = item;
  const img = document.getElementById("detail-image");
  const ph = document.getElementById("detail-placeholder");
  if (item.image !== "") {
    img.src = item.image;
    img.classList.remove("hidden");
    ph.classList.add("hidden");
  } else {
    img.classList.add("hidden");
    ph.classList.remove("hidden");
  }
  document.getElementById("detail-name").textContent = item.name;
  document.getElementById("detail-type").textContent =
    "ประเภท: " + (item.type === "lost" ? "ของหาย" : "พบของ");
  document.getElementById("detail-category").textContent =
    "หมวดหมู่: " + (CATEGORY_LABELS[item.category] ?? "อื่นๆ");
  document.getElementById("detail-place").textContent =
    "สถานที่: " + (item.place !== "" ? item.place : "ไม่ระบุ");
  document.getElementById("detail-date").textContent =
    "วันที่ที่หาย/พบ: " + formatDate(item.date);
  const pickup = document.getElementById("detail-pickup");
  if (item.type === "found") {
    pickup.textContent = "รับของคืนที่: " + PICKUP_POINT + " (นำบัตรนักเรียนมาด้วย)";
    pickup.classList.remove("hidden");
  } else {
    pickup.classList.add("hidden");
  }
  const statusText = document.getElementById("detail-status-text");
  const statusLabelEl = document.getElementById("detail-status-label");
  const saveBtn = document.getElementById("save-status");
  statusText.textContent = "สถานะ: " + statusLabel(item);
  statusText.classList.toggle("hidden", isAdmin);
  statusLabelEl.classList.toggle("hidden", !isAdmin);
  saveBtn.classList.toggle("hidden", !isAdmin);
  if (isAdmin) {
    document.getElementById("detail-status-select").value = STATUS_LABELS[item.status]
      ? item.status
      : "searching";
  }
  overlay.classList.remove("hidden");
}

function closeDetail() {
  overlay.classList.add("hidden");
  currentItem = null;
}

document.getElementById("close-modal").addEventListener("click", closeDetail);

overlay.addEventListener("click", (event) => {
  if (event.target === overlay) closeDetail();
});

document.getElementById("save-status").addEventListener("click", async () => {
  if (!currentItem) return;
  const status = document.getElementById("detail-status-select").value;
  await fetch("/api/items/" + currentItem.id, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (status === "returned") celebrate();
  closeDetail();
  refreshAll();
});

function openClaim(item) {
  claimItem = item;
  document.getElementById("claim-item-name").textContent = item.name;
  document.getElementById("claim-by").value = "";
  document.getElementById("claim-note").value = "";
  document.getElementById("claim-form-part").classList.remove("hidden");
  document.getElementById("claim-success-part").classList.add("hidden");
  claimOverlay.classList.remove("hidden");
}

function closeClaim() {
  claimOverlay.classList.add("hidden");
  claimItem = null;
}

document.getElementById("cancel-claim").addEventListener("click", closeClaim);

claimOverlay.addEventListener("click", (event) => {
  if (event.target === claimOverlay) closeClaim();
});

document.getElementById("submit-claim").addEventListener("click", async () => {
  if (!claimItem) return;
  const by = document.getElementById("claim-by").value.trim();
  const note = document.getElementById("claim-note").value.trim();
  if (by === "" || note === "") {
    alert("กรอกชื่อและคำอธิบายให้ครบ");
    return;
  }
  const res = await fetch("/api/items/" + claimItem.id + "/claim", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ by, note }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    alert(data.error ?? "ส่งคำขอไม่สำเร็จ");
    return;
  }
  document.getElementById("claim-pickup-point").textContent = PICKUP_POINT;
  document.getElementById("claim-form-part").classList.add("hidden");
  document.getElementById("claim-success-part").classList.remove("hidden");
  refreshAll();
});

document.getElementById("claim-done").addEventListener("click", closeClaim);

function setView(name) {
  if (name === "admin" && !isAdmin) name = "home";
  currentView = name;
  document.getElementById("view-home").classList.toggle("hidden", name !== "home");
  document.getElementById("view-admin").classList.toggle("hidden", name !== "admin");
  tabs.forEach((t) => t.classList.toggle("active", t.dataset.view === name));
  if (name === "admin") loadAdmin();
}

tabs.forEach((t) =>
  t.addEventListener("click", () => {
    if (t.dataset.view === "admin" && !isAdmin) {
      openAdminLogin();
      return;
    }
    location.hash = t.dataset.view === "admin" ? "#admin" : "#home";
  })
);

window.addEventListener("hashchange", () => {
  setView(location.hash === "#admin" ? "admin" : "home");
});

document.getElementById("seed-demo").addEventListener("click", async () => {
  const res = await fetch("/api/demo-seed", { method: "POST" });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    alert(data.error ?? "เพิ่มข้อมูลตัวอย่างไม่สำเร็จ");
    return;
  }
  refreshAll();
});

function openAdminLogin() {
  document.getElementById("admin-password").value = "";
  document.getElementById("admin-login-error").classList.add("hidden");
  adminLoginOverlay.classList.remove("hidden");
}

function closeAdminLogin() {
  adminLoginOverlay.classList.add("hidden");
}

document.getElementById("admin-login-close").addEventListener("click", closeAdminLogin);

adminLoginOverlay.addEventListener("click", (event) => {
  if (event.target === adminLoginOverlay) closeAdminLogin();
});

document.getElementById("do-admin-login").addEventListener("click", async () => {
  const password = document.getElementById("admin-password").value;
  const res = await fetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const err = document.getElementById("admin-login-error");
    err.textContent = data.error ?? "รหัสผ่านไม่ถูกต้อง";
    err.classList.remove("hidden");
    return;
  }
  isAdmin = true;
  closeAdminLogin();
  location.hash = "#admin";
  setView("admin");
  refreshAll();
});

setupSpeech("speech-boy", BOY_LINES);
setupSpeech("speech-girl", GIRL_LINES);

loadAdminState().then(() => {
  setView(location.hash === "#admin" ? "admin" : "home");
  refreshAll();
});
