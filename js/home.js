import { initPage, icon, dummyImg, GOD_IMG } from "./common.js";

const $ = (s) => document.getElementById(s);
const grid = $("grid"), catsEl = $("cats");

let items = [], cats = [];
let admin = false, loaded = false, failed = false, animated = false;
let filter = sessionStorage.getItem("mu_cat") || "all";
let fb = null;              // { db, ...firestore functions }
let editingCat = null;
let godEl = null;
const preview = location.hash === "#preview";

/* ---------- circle cards ---------- */
function card({ id, name, image, locked }, index, isGod = false) {
  const a = document.createElement("a");
  a.className = "item" + (isGod ? " god" : "");
  a.href = `item.html?id=${encodeURIComponent(id)}`;
  a.style.setProperty("--i", index);
  a.innerHTML = `
    <div class="circle"><img alt="">${locked ? `<span class="lock">${icon("lock", 14)}</span>` : ""}</div>
    <span class="label"></span>`;
  setCard(a, { id, name, image }, isGod);
  return a;
}
function setCard(a, { id, name, image }, isGod) {
  const img = a.querySelector("img");
  const fallback = isGod ? GOD_IMG : dummyImg(id);
  img.onerror = () => { img.onerror = null; img.src = fallback; };
  img.src = image || fallback;
  a.querySelector(".label").textContent = name;
}

function getGod() {
  const god = items.find((i) => i.id === "god");
  const data = { id: "god", name: god?.name || "GOD", image: god?.image };
  if (!godEl) godEl = card(data, 0, true);
  else setCard(godEl, data, true);
  return godEl;
}

/* ---------- categories bar ---------- */
function renderCats() {
  catsEl.innerHTML = "";
  if (filter !== "all" && !cats.some((c) => c.id === filter)) filter = "all";
  if (!cats.length && !admin) return;

  const chip = (id, label) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip-cat" + (filter === id ? " active" : "");
    b.textContent = label;
    b.onclick = () => { filter = id; sessionStorage.setItem("mu_cat", id); render(); };
    return b;
  };
  catsEl.appendChild(chip("all", "All"));
  cats.forEach((c) => catsEl.appendChild(chip(c.id, c.name)));

  if (admin) {
    const add = document.createElement("button");
    add.type = "button"; add.className = "chip-cat add"; add.innerHTML = `${icon("plus", 14)} Category`;
    add.onclick = () => openCat(null);
    catsEl.appendChild(add);

    if (filter !== "all") {
      const cur = cats.find((c) => c.id === filter);
      const ren = document.createElement("button");
      ren.type = "button"; ren.className = "mini"; ren.textContent = "Rename";
      ren.onclick = () => openCat(cur);
      const del = document.createElement("button");
      del.type = "button"; del.className = "mini danger"; del.textContent = "Delete";
      del.onclick = () => deleteCat(cur);
      catsEl.append(ren, del);
    }
  }
}

function openCat(cat) {
  editingCat = cat;
  $("catTitle").textContent = cat ? "Rename category" : "New category";
  $("catName").value = cat ? cat.name : "";
  $("catDlg").showModal();
}
$("catCancel").onclick = () => $("catDlg").close();
$("catForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!fb) return;
  const name = $("catName").value.trim();
  if (!name) return;
  const btn = e.submitter; if (btn) btn.disabled = true;
  try {
    if (editingCat) {
      await fb.updateDoc(fb.doc(fb.db, "categories", editingCat.id), { name });
      editingCat.name = name;
    } else {
      const ref = await fb.addDoc(fb.collection(fb.db, "categories"), { name, createdAt: fb.serverTimestamp() });
      cats.push({ id: ref.id, name });
      filter = ref.id; sessionStorage.setItem("mu_cat", filter);
    }
    $("catDlg").close();
    render();
  } catch (err) { alert("Save aagala. Login check pannu."); console.error(err); }
  finally { if (btn) btn.disabled = false; }
});

async function deleteCat(cat) {
  if (!cat || !confirm(`"${cat.name}" category delete aagum. Adhula irukkura circles delete aagaadhu, "Others" ku poidum.`)) return;
  try {
    for (const it of items.filter((i) => i.category === cat.id)) {
      await fb.updateDoc(fb.doc(fb.db, "items", it.id), { category: "" });
      it.category = "";
    }
    await fb.deleteDoc(fb.doc(fb.db, "categories", cat.id));
    cats = cats.filter((c) => c.id !== cat.id);
    filter = "all"; sessionStorage.setItem("mu_cat", "all");
    render();
  } catch (err) { alert("Delete aagala."); console.error(err); }
}

/* ---------- render ---------- */
function heading(text) {
  const h = document.createElement("h4");
  h.className = "cat-title"; h.textContent = text;
  return h;
}

function render() {
  renderCats();
  grid.innerHTML = "";
  grid.appendChild(getGod());

  if (!loaded) {
    for (let i = 0; i < 4; i++) {
      const s = document.createElement("div");
      s.className = "skel-item";
      s.innerHTML = `<div class="circle skel"></div>`;
      grid.appendChild(s);
    }
    return;
  }
  if (animated) grid.classList.add("static");
  animated = true;

  const real = items
    .filter((i) => i.id !== "god")
    .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
  $("count").textContent = real.length + 1; // +1 = GOD

  let n = 1;
  const add = (it) => grid.appendChild(card(it, n++));

  if (filter === "all" && cats.length) {
    cats.forEach((c) => {
      const list = real.filter((i) => i.category === c.id);
      if (list.length) { grid.appendChild(heading(c.name)); list.forEach(add); }
    });
    const other = real.filter((i) => !cats.some((c) => c.id === i.category));
    if (other.length) { grid.appendChild(heading("Others")); other.forEach(add); }
  } else {
    real.filter((i) => filter === "all" || i.category === filter).forEach(add);
  }

  if (failed) {
    const p = document.createElement("p");
    p.className = "empty-note wide"; p.textContent = "Data load aagala. Refresh pannu.";
    grid.appendChild(p);
  }

  if (admin || preview) {
    const wrap = document.createElement("div");
    wrap.className = "item";
    wrap.style.setProperty("--i", n);
    wrap.innerHTML = `
      <div class="add-circle" title="Add new">${icon("plus", 52)}</div>
      <span class="label">Add new</span>`;
    wrap.querySelector(".add-circle").onclick = () =>
      (location.href = "add.html" + (filter !== "all" ? `?cat=${filter}` : ""));
    grid.appendChild(wrap);
  }
}

/* ---------- data ---------- */
async function loadData() {
  try {
    const { db } = await import("./firebase-config.js");
    const fs = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
    fb = { db, ...fs };
    const [a, b] = await Promise.race([
      Promise.all([fs.getDocs(fs.collection(db, "items")), fs.getDocs(fs.collection(db, "categories"))]),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 10000)),
    ]);
    items = a.docs.map((d) => ({ id: d.id, ...d.data() }));
    cats = b.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((x, y) => (x.createdAt?.seconds || 0) - (y.createdAt?.seconds || 0));
  } catch (e) {
    console.warn("Load aagala:", e);
    failed = true;
  }
  loaded = true;
  render();
}

render();
initPage((isAdmin) => { admin = isAdmin; render(); });
loadData();