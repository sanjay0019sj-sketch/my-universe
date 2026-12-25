import { db, auth } from "./firebase-config.js";
import {
  doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc, arrayUnion, arrayRemove,
  collection, addDoc, onSnapshot, query, orderBy, where, writeBatch, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { initPage, dummyImg, GOD_IMG, resizeImage, API, setLock, visitorName, askName, fetchReport, reportTable, duration } from "./common.js";
import { setPlace } from "./track.js";
const $ = (s) => document.getElementById(s);
const id = new URLSearchParams(location.search).get("id");
if (!id) location.href = "index.html";

/* ---------- icons ---------- */
const PATH = {
  send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  clip: '<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  reply: '<polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
};
const I = (n, s = 18) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${PATH[n]}</svg>`;
$("attachBtn").innerHTML = I("clip", 20);
$("sendBtn").innerHTML = I("send", 20);

/* ---------- state ---------- */
const FIXED = [
  { id: "story", name: "Story", mode: "single" },
  { id: "golden", name: "Golden Memories", mode: "single" },
  { id: "disappointment", name: "Disappointment", mode: "single" },
  { id: "questions", name: "Questions", mode: "questions" },
  { id: "god", name: "GOD", mode: "god" },
];
const itemRef = doc(db, "items", id);
const msgCol = collection(db, "items", id, "messages");
const qCol = collection(db, "items", id, "questions");

let item = null, exists = false, admin = false, godBusy = false;
let authReady = false, started = false, creatingSec = false;
let current = location.hash.slice(1) || "story";
let messages = [], questions = [];
let replyTo = null, pending = null, stick = true;
const drafts = {}, openForms = new Set();

const canWrite = () => exists || id === "god";
const allSections = () => [...FIXED.slice(0, 4), ...(item?.sections || []), FIXED[4]];
const curSec = () => allSections().find((s) => s.id === current);
const isCustom = (sid) => (item?.sections || []).some((s) => s.id === sid);

function canPost() {
  if (!canWrite()) return false;
  if (admin) return true;
  if (current === "questions") return true;
  return curSec()?.mode === "open";
}

const fmt = (ts) => {
  const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null;
  return d ? d.toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
};
const say = (t, ok = false) => { $("err").className = "msg" + (ok ? " ok" : ""); $("err").textContent = t || ""; };

/* ---------- load item + lock gate ---------- */
async function loadItem() {
  const fallback = id === "god"
    ? { name: "GOD", bio: "The keeper of this universe.", image: GOD_IMG }
    : { name: "Not found", bio: "" };
  try {
    const snap = await getDoc(itemRef);
    exists = snap.exists();
    item = exists ? { ...fallback, ...snap.data() } : fallback;
  } catch (e) {
    console.warn(e);
    item = fallback;
  }
  paintProfile();
  boot();
}

async function hasAccess() {
  if (!item.locked || admin) return true;
  const u = auth.currentUser;
  if (!u) return false;
  const t = await u.getIdTokenResult();
  return (t.claims.unlocked || {})[id] === (item.lockVer || 0);
}

async function boot() {
  if (!item || !authReady || started) return;
  if (await hasAccess()) {
    started = true;
    $("lockPage").classList.add("hidden");
    $("chatPage").classList.remove("hidden");
    applyAdmin(); renderSections(); renderMain(); subscribe();
  } else {
    $("chatPage").classList.add("hidden");
    $("lockPage").classList.remove("hidden");
    $("lockImg").src = item.image || dummyImg(id);
    $("lockName").textContent = item.name;
  }
}

$("lockForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("lockMsg"), btn = $("lockBtn");
  msg.className = "msg"; msg.textContent = "Checking..."; btn.disabled = true;
  try {
    if (!auth.currentUser) await signInAnonymously(auth);
    const token = await auth.currentUser.getIdToken();
    const res = await fetch(`${API}/unlock`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ itemId: id, password: $("lockPass").value }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || "Server error");
    await auth.currentUser.getIdToken(true);   // pudhu pass eduthukka
    msg.textContent = "";
    boot();
  } catch (err) {
    msg.textContent = err.message === "Failed to fetch" ? "Server connect aagala." : err.message;
  } finally { btn.disabled = false; }
});

function paintProfile() {
  document.title = `${item.name} · My Universe`;
  $("pName").textContent = item.name;
  $("pBio").textContent = item.bio || "";
  $("dp").src = item.image || (id === "god" ? GOD_IMG : dummyImg(id));
}

function applyAdmin() {
  $("editBtn").classList.toggle("hidden", !(admin && canWrite()));
  $("delBtn").classList.toggle("hidden", !(admin && exists && id !== "god"));
}

/* ---------- realtime ---------- */
function subscribe() {
  onSnapshot(query(msgCol, orderBy("createdAt")), (snap) => {
    messages = snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }));
    if (current !== "questions") renderMain();
  }, (e) => console.warn("messages:", e));

  onSnapshot(query(qCol, orderBy("createdAt")), (snap) => {
    questions = snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }));
    renderSections();
    if (current === "questions") renderQuestions();
  }, (e) => console.warn("questions:", e));
}

/* ---------- sections ---------- */
function renderSections() {
  if (!item) return;
  const nav = $("sections");
  nav.innerHTML = "";
  allSections().forEach((s) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sec-btn" + (s.id === current ? " active" : "");
    b.innerHTML = `<span></span>`;
    b.firstChild.textContent = s.name;
    if (s.id === "questions") {
      const n = questions.filter((q) => !q.resolved).length;
      b.insertAdjacentHTML("beforeend", `<span class="count" title="Pending questions">${n}</span>`);
    }
    b.onclick = () => go(s.id);
    nav.appendChild(b);
  });

  if (admin && canWrite()) {
    const add = document.createElement("button");
    add.type = "button";
    add.className = "sec-btn add";
    add.innerHTML = I("plus", 22);
    add.title = "Add section";
    add.onclick = () => { $("sName").value = ""; $("secDlg").showModal(); };
    nav.appendChild(add);
  }
}

$("sCancel").onclick = () => $("secDlg").close();
$("secForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (creatingSec) return;                  // double create varaama
  const name = $("sName").value.trim().slice(0, 30);
  if (!name) return;
  creatingSec = true;
  const mode = document.querySelector('input[name="mode"]:checked').value;
  const sec = { id: "c" + Date.now().toString(36), name, mode };
  const upd = { sections: arrayUnion(sec) };
  if (mode === "open") upd.openSections = arrayUnion(sec.id);
  try {
    await setDoc(itemRef, upd, { merge: true });
    exists = true;
    item.sections = [...(item.sections || []), sec];
    $("secDlg").close();
    go(sec.id);
  } catch (err) { $("secDlg").close(); say("Section add aagala. Login check pannu."); console.error(err); }
  finally { creatingSec = false; }
});

$("delSecBtn").onclick = async () => {
  const sec = curSec();
  if (!sec || !isCustom(sec.id)) return;
  if (!confirm(`"${sec.name}" section um, adhula irukkura ella messages um delete aagum. Sure ah?`)) return;
  try {
    const snap = await getDocs(query(msgCol, where("section", "==", sec.id)));
    for (let i = 0; i < snap.docs.length; i += 400) {
      const b = writeBatch(db);
      snap.docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
      await b.commit();
    }
    const sections = (item.sections || []).filter((s) => s.id !== sec.id);
    await updateDoc(itemRef, { sections, openSections: arrayRemove(sec.id) });
    item.sections = sections;
    go("story");
  } catch (err) { say("Section delete aagala."); console.error(err); }
};

function go(sid) {
  current = sid; replyTo = null; pending = null; stick = true;
  history.replaceState(null, "", "#" + sid);
  say("");
  renderSections();
  renderMain();
}

/* ---------- main area ---------- */
function renderMain() {
  if (!item) return;
  const sec = curSec() || allSections()[0];
  current = sec.id;
  $("secTitle").textContent = sec.name;
  $("delSecBtn").classList.toggle("hidden", !(admin && canWrite() && isCustom(sec.id)));

  let hint = "";
  if (!canWrite()) hint = "Indha circle kedaikkala.";
  else if (current === "god") hint = admin ? "GOD kitta pesalaam." : "Admin mattum GOD kitta pesalaam.";
  else if (current === "questions") hint = "Yaarum question kekalaam, answer sollalaam. Number = pending questions.";
  else if (sec.mode === "open") hint = "Name type pannitu message podalaam.";
  else if (!admin) hint = "View only";
  $("secHint").textContent = hint;

    current === "questions" ? renderQuestions() : renderMessages();
  renderComposer();
  if (canWrite()) setPlace(id, current);
  showSeen();
}

/* ---------- seen report (admin mattum) ---------- */
let seenKey = "";
async function showSeen() {
  const bar = $("seenBar");
  if (!admin || !canWrite()) { bar.classList.add("hidden"); seenKey = ""; return; }
  if (seenKey === current) return;
  const sec = (seenKey = current);
  bar.classList.remove("hidden");
  bar.open = false;
  $("seenSum").textContent = "Seen report loading...";
  $("seenList").innerHTML = "";
  try {
    const d = await fetchReport(id, sec);
    if (sec !== current) return;
    const total = d.users.reduce((n, p) => n + p.seconds, 0);
    $("seenSum").textContent = `Seen by ${d.users.length} users · ${duration(total)}`;
    if (d.users.length) $("seenList").appendChild(reportTable(d.users));
  } catch (e) {
    seenKey = "";
    $("seenSum").textContent = "Seen report varala: " + e.message;
  }
}

function paint(fn) {
  const box = $("messages");
  const top = box.scrollTop;
  const near = box.scrollHeight - top - box.clientHeight < 140;
  box.innerHTML = "";
  fn(box);
  box.scrollTop = stick || near ? box.scrollHeight : top;
  stick = false;
}

/* ---------- text edit dialog ---------- */
let txtSave = null;
function editText(initial, save) {
  txtSave = save;
  $("txtArea").value = initial;
  $("txtDlg").showModal();
}
$("txtCancel").onclick = () => $("txtDlg").close();
$("txtForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const v = $("txtArea").value.trim();
  if (!v || !txtSave) return;
  try { await txtSave(v); $("txtDlg").close(); }
  catch (err) { say("Edit save aagala."); $("txtDlg").close(); console.error(err); }
});

/* ---------- media helpers ---------- */
function mediaEl(m) {
  const frag = document.createDocumentFragment();
  if (m.type === "image" && m.media) {
    const img = document.createElement("img");
    img.src = m.media; img.alt = "";
    img.onclick = () => { $("lbImg").src = m.media; $("lightbox").showModal(); };
    frag.appendChild(img);
  }
  if (m.type === "audio" && m.media) {
    const au = document.createElement("audio");
    au.controls = true; au.src = m.media;
    frag.appendChild(au);
  }
  return frag;
}

/* ---------- messages ---------- */
function renderMessages() {
  const list = messages.filter((m) => m.section === current);
  paint((box) => {
    if (!list.length && !(godBusy && current === "god")) {
      box.innerHTML = `<p class="empty-note">Innum edhuvum illa.</p>`;
      return;
    }
    list.forEach((m) => box.appendChild(msgEl(m)));
    if (godBusy && current === "god") {
      const t = document.createElement("div");
      t.className = "mrow left";
      t.innerHTML = `<div class="bubble typing"><i></i><i></i><i></i></div>`;
      box.appendChild(t);
    }
  });
}

function snippet(m) {
  return m.text ? m.text.slice(0, 70) : m.type === "image" ? "[Image]" : m.type === "audio" ? "[Audio]" : "";
}

function msgEl(m) {
  const row = document.createElement("div");
  row.className = "mrow " + (m.from === "me" ? "right" : "left");
  row.dataset.id = m.id;

  const bub = document.createElement("div");
  bub.className = "bubble";

  if (m.from === "visitor" && m.name) {
    const w = document.createElement("div");
    w.className = "who";
    w.textContent = m.name;
    bub.appendChild(w);
  }
  if (m.replyTo) {
    const q = document.createElement("div");
    q.className = "quote";
    q.textContent = m.replyTo.snippet;
    q.onclick = () => {
      const t = document.querySelector(`.mrow[data-id="${m.replyTo.id}"]`);
      if (t) { t.scrollIntoView({ behavior: "smooth", block: "center" }); t.classList.add("flash"); setTimeout(() => t.classList.remove("flash"), 1200); }
    };
    bub.appendChild(q);
  }
  bub.appendChild(mediaEl(m));
  if (m.text) {
    const p = document.createElement("p");
    p.textContent = m.text;
    bub.appendChild(p);
  }
  row.appendChild(bub);

  const mRef = doc(db, "items", id, "messages", m.id);
  const meta = document.createElement("div");
  meta.className = "mmeta";
  meta.innerHTML = `<span>${fmt(m.createdAt)}${m.edited ? " · edited" : ""}</span>`;
  if (admin && canWrite()) {
    const ed = document.createElement("button");
    ed.type = "button"; ed.title = "Edit"; ed.innerHTML = I("pencil", 15);
    ed.onclick = () => editText(m.text || "", (t) => updateDoc(mRef, { text: t, edited: true }));
    const r = document.createElement("button");
    r.type = "button"; r.title = "Reply"; r.innerHTML = I("reply", 15);
    r.onclick = () => { replyTo = { id: m.id, snippet: snippet(m) }; renderComposer(); $("text").focus(); };
    const d = document.createElement("button");
    d.type = "button"; d.title = "Delete"; d.innerHTML = I("trash", 15);
    d.onclick = async () => { if (confirm("Indha message ah delete pannalaama?")) await deleteDoc(mRef); };
    meta.append(ed, r, d);
  }
  row.appendChild(meta);
  return row;
}

/* ---------- questions ---------- */
function renderQuestions() {
  paint((box) => {
    if (!questions.length) { box.innerHTML = `<p class="empty-note">Innum questions illa. Keezha irundhu kelu.</p>`; return; }
    questions.forEach((q) => box.appendChild(qEl(q)));
  });
}

function qEl(q) {
  const qRef = doc(db, "items", id, "questions", q.id);
  const a = document.createElement("article");
  a.className = "q-card" + (q.resolved ? " resolved" : "");
  a.innerHTML = `
    <div class="q-top"><p class="q-text"></p><span class="q-state">${q.resolved ? "Found" : "Pending"}</span></div>
    <div class="q-media"></div>
    <div class="q-date"></div>
    <div class="answers"></div>
    <div class="q-actions"></div>`;
  a.querySelector(".q-text").textContent = q.text;
  a.querySelector(".q-media").appendChild(mediaEl(q));
  a.querySelector(".q-date").textContent = `${q.name || "Admin"} · ${fmt(q.createdAt)}${q.edited ? " · edited" : ""}`;

  const ansBox = a.querySelector(".answers");
  (q.answers || []).forEach((an) => {
    const d = document.createElement("div");
    d.className = "ans";
    d.innerHTML = `<b></b><span></span><div class="a-media"></div><small>${fmt(an.at)}</small>`;
    d.querySelector("b").textContent = an.name;
    d.querySelector("span").textContent = an.text || "";
    d.querySelector(".a-media").appendChild(mediaEl(an));
    ansBox.appendChild(d);
  });

  const acts = a.querySelector(".q-actions");
  const ansBtn = document.createElement("button");
  ansBtn.type = "button"; ansBtn.className = "mini";
  ansBtn.textContent = openForms.has(q.id) ? "Close" : "Answer";
  ansBtn.onclick = () => { openForms.has(q.id) ? openForms.delete(q.id) : openForms.add(q.id); renderQuestions(); };
  acts.appendChild(ansBtn);

  if (admin && canWrite()) {
    const f = document.createElement("button");
    f.type = "button"; f.className = "mini";
    f.innerHTML = q.resolved ? `${I("x", 14)} Undo` : `${I("check", 14)} Answer kedachiduchu`;
    f.onclick = () => updateDoc(qRef, { resolved: !q.resolved });
    const ed = document.createElement("button");
    ed.type = "button"; ed.className = "mini"; ed.innerHTML = `${I("pencil", 14)} Edit`;
    ed.onclick = () => editText(q.text, (t) => updateDoc(qRef, { text: t, edited: true }));
    const del = document.createElement("button");
    del.type = "button"; del.className = "mini danger"; del.innerHTML = I("trash", 14);
    del.onclick = async () => { if (confirm("Question ah delete pannalaama?")) await deleteDoc(qRef); };
    acts.append(f, ed, del);
  }

    if (openForms.has(q.id) && canWrite()) {
    const dr = drafts[q.id] || (drafts[q.id] = {});
    const form = document.createElement("form");
    form.className = "ans-form";
    form.innerHTML = `
      <input type="text" class="a-text" placeholder="Your answer" maxlength="500" />
      <button class="mini a-att" type="button" title="Attach image">${I("clip", 14)}</button>
      <input type="file" accept="image/*" hidden />
      <button class="mini solid" type="submit">Post</button>`;
    const tx = form.querySelector(".a-text");
    const att = form.querySelector(".a-att"), fi = form.querySelector("input[type=file]");
    tx.value = dr.text || "";
    if (dr.img) att.classList.add("on");
    tx.oninput = () => (dr.text = tx.value);
    att.onclick = () => fi.click();
    fi.onchange = async () => {
      const f = fi.files[0];
      if (!f) return;
      try { dr.img = await fitImage(f, 480, 0.7); att.classList.add("on"); att.title = f.name; }
      catch { say("Image read aagala."); }
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const text = tx.value.trim();
      if (!text && !dr.img) return;
      if (!admin && !visitorName()) await askName();
      const name = admin ? "Admin" : visitorName();
      const ans = { name, text, at: Date.now() };
      if (dr.img) { ans.type = "image"; ans.media = dr.img; }
      try {
        await updateDoc(qRef, { answers: arrayUnion(ans) });
        delete drafts[q.id]; openForms.delete(q.id);
      } catch (err) { say("Answer post aagala."); console.error(err); }
    };
    a.appendChild(form);
  }
  return a;
}

/* ---------- composer ---------- */
function renderComposer() {
  const show = canPost();
  $("composer").classList.toggle("hidden", !show);
  
  $("text").placeholder =
    current === "questions" ? "Ask a question..." : current === "god" ? "Message GOD..." : "Type...";

  const rb = $("replyBar");
  if (replyTo && show && admin && current !== "questions") {
    rb.classList.remove("hidden");
    rb.innerHTML = `<span>Replying to: <i></i></span><button type="button" class="mini">${I("x", 14)}</button>`;
    rb.querySelector("i").textContent = replyTo.snippet;
    rb.querySelector("button").onclick = () => { replyTo = null; renderComposer(); };
  } else rb.classList.add("hidden");

  const chip = $("chip");
  if (pending && show) {
    chip.classList.remove("hidden");
    chip.innerHTML = `<span></span><button type="button">${I("x", 12)}</button>`;
    chip.querySelector("span").textContent = (pending.type === "image" ? "Image: " : "Audio: ") + pending.name;
    chip.querySelector("button").onclick = () => { pending = null; renderComposer(); };
  } else chip.classList.add("hidden");
}

$("attachBtn").onclick = () => $("file").click();

const readFile = (f) => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f);
});
function fitImage(file, max = 900, q = 0.78) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onerror = rej;
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", q));
    };
    readFile(file).then((u) => (img.src = u), rej);
  });
}

$("file").addEventListener("change", async () => {
  const f = $("file").files[0];
  $("file").value = "";
  if (!f) return;
  say("");
  try {
    if (f.type.startsWith("image/")) {
      pending = { type: "image", data: await fitImage(f), mime: "image/jpeg", name: f.name };
    } else if (f.type.startsWith("audio/")) {
      if (f.size > 550 * 1024) { say("Audio 550 KB ku kammiya irukkanum."); return; }
      pending = { type: "audio", data: await readFile(f), mime: f.type, name: f.name };
    } else { say("Image illa audio file mattum."); return; }
    renderComposer();
  } catch (e) { say("File read aagala."); console.error(e); }
});

$("composer").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!canPost()) return;
  const btn = $("sendBtn");
  if (btn.disabled) return;
  const text = $("text").value.trim();
  if (!admin && !visitorName()) await askName();
  const who = admin ? "Admin" : visitorName();
  if (!text && !pending) return;

  btn.disabled = true; say("");
  try {
    const media = pending
      ? { type: pending.type, media: pending.data, mime: pending.mime, fileName: pending.name }
      : {};

    if (current === "questions") {
      if (!text) { say("Question text type pannu."); return; }
      await addDoc(qCol, { text, name: who, resolved: false, answers: [], createdAt: serverTimestamp(), ...media });
    } else {
      const data = { section: current, from: admin ? "me" : "visitor", type: "text", text, createdAt: serverTimestamp(), ...media };
      if (!admin) data.name = who;
      if (replyTo && admin) data.replyTo = replyTo;
      await addDoc(msgCol, data);
      if (current === "god" && admin) askGod();
    }
    $("text").value = ""; pending = null; replyTo = null; stick = true;
    renderComposer();
  } catch (err) {
    say("Send aagala. Rules publish pannirukka nu check pannu.");
    console.error(err);
  } finally { btn.disabled = false; }
});

/* ---------- GOD reply (server.py -> Gemini) ---------- */
async function askGod() {
  godBusy = true; stick = true;
  if (current === "god") renderMessages();
  try {
    const token = await auth.currentUser.getIdToken();
    const res = await fetch(`${API}/god`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ itemId: id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Server error");
  } catch (e) {
    say("GOD reply varala: " + (e.message === "Failed to fetch" ? "server connect aagala." : e.message));
  } finally {
    godBusy = false;
    if (current === "god") renderMessages();
  }
}

/* ---------- edit / delete item ---------- */
let ePhoto = null;

async function fillCats(sel, cur) {
  sel.innerHTML = `<option value="">No category</option>`;
  try {
    const s = await getDocs(query(collection(db, "categories"), orderBy("createdAt")));
    s.docs.forEach((d) => {
      const o = document.createElement("option");
      o.value = d.id; o.textContent = d.data().name;
      sel.appendChild(o);
    });
  } catch (e) { console.warn(e); }
  sel.value = cur || "";
}

$("editBtn").onclick = async () => {
  $("eName").value = item.name;
  $("eBio").value = item.bio || "";
  $("ePrev").src = item.image || (id === "god" ? GOD_IMG : dummyImg(id));
  $("ePass").value = ""; $("eRemove").checked = false; ePhoto = null;
  const special = id === "god";
  $("eCatWrap").classList.toggle("hidden", special);
  $("eLockWrap").classList.toggle("hidden", special);
  $("lockState").textContent = item.locked ? "· ON" : "· OFF";
  await fillCats($("eCat"), item.category);
  $("editDlg").showModal();
};
$("eCancel").onclick = () => $("editDlg").close();
$("ePhoto").addEventListener("change", async () => {
  const f = $("ePhoto").files[0];
  if (f) { ePhoto = await resizeImage(f); $("ePrev").src = ePhoto; }
});
$("editForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("eSave");
  const np = $("ePass").value;
  if (np && np.length < 4) { alert("Password kuraindhadhu 4 characters venum."); return; }

  const upd = { name: $("eName").value.trim(), bio: $("eBio").value };
  if (id !== "god") upd.category = $("eCat").value;
  if (ePhoto) upd.image = ePhoto;

  btn.disabled = true;
  try {
    await setDoc(itemRef, upd, { merge: true });
    exists = true;
    Object.assign(item, upd);
    if (id !== "god") {
      if ($("eRemove").checked && item.locked) { await setLock(id, null); item.locked = false; }
      else if (np) { await setLock(id, np); item.locked = true; }
    }
    paintProfile();
    $("editDlg").close();
  } catch (err) { alert("Save aagala: " + err.message); console.error(err); }
  finally { btn.disabled = false; }
});
$("delBtn").onclick = async () => {
  if (!confirm("Nijamaave indha circle ah delete pannanuma?")) return;
  await deleteDoc(itemRef);
  location.href = "index.html";
};

$("lightbox").addEventListener("click", () => $("lightbox").close());

/* ---------- boot ---------- */
initPage((isAdmin) => {
  admin = isAdmin;
  authReady = true;
  if (!started) { boot(); return; }
  applyAdmin(); renderSections(); renderMain();
});
loadItem();