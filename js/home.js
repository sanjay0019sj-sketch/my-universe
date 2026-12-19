import { initPage, icon, dummyImg, GOD_IMG, DEMO_ITEMS } from "./common.js";

const grid = document.getElementById("grid");
let items = [];
let admin = false;
const preview = location.hash === "#preview"; // + button design paaka

function card({ id, name, image }, index, isGod = false) {
  const a = document.createElement("a");
  a.className = "item" + (isGod ? " god" : "");
  a.href = `item.html?id=${encodeURIComponent(id)}`;
  a.style.setProperty("--i", index);
  a.innerHTML = `
    <div class="circle"><img alt=""></div>
    <span class="label"></span>`;
  const img = a.querySelector("img");
  img.src = image || (isGod ? GOD_IMG : dummyImg(id));
  img.onerror = () => { img.onerror = null; img.src = isGod ? GOD_IMG : dummyImg(id); };
  a.querySelector(".label").textContent = name;
  return a;
}

function render() {
  grid.innerHTML = "";

  // 1) GOD - eppavume first
  const god = items.find((i) => i.id === "god");
  grid.appendChild(card({ id: "god", name: god?.name || "GOD", image: god?.image }, 0, true));

  // 2) Real items, illana dummy items
  const real = items
    .filter((i) => i.id !== "god")
    .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
  const list = real.length ? real : DEMO_ITEMS;
  list.forEach((it, n) => grid.appendChild(card(it, n + 1)));

  document.getElementById("count").textContent = list.length + 1; // +1 = GOD

  // 3) + button (admin mattum)
  if (admin || preview) {
    const wrap = document.createElement("div");
    wrap.className = "item";
    wrap.style.setProperty("--i", list.length + 1);
    wrap.innerHTML = `
      <div class="add-circle" title="Add new">${icon("plus", 52)}</div>
      <span class="label">Add new</span>`;
    wrap.querySelector(".add-circle").onclick = () => (location.href = "add.html");
    grid.appendChild(wrap);
  }
}

async function loadFromFirestore() {
  try {
    const { db } = await import("./firebase-config.js");
    const { collection, getDocs } = await import(
      "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"
    );
    const snap = await Promise.race([
      getDocs(collection(db, "items")),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 6000)),
    ]);
    items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    render();
  } catch (e) {
    console.warn("Firestore load aagala, dummy items kaattren:", e);
  }
}

render();
initPage((isAdmin) => { admin = isAdmin; render(); });
loadFromFirestore();