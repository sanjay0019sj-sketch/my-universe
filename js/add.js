import { db } from "./firebase-config.js";
import {
  collection, addDoc, getDocs, query, orderBy, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { initPage, resizeImage, dummyImg, setLock } from "./common.js";

const $ = (s) => document.getElementById(s);
const msg = $("msg"), preview = $("preview"), photo = $("photo");
preview.src = dummyImg("new");
let saving = false;

// Admin illana login ku thookidum
initPage((isAdmin) => { if (!isAdmin) location.href = "login.html"; });

// Categories
(async () => {
  try {
    const snap = await getDocs(query(collection(db, "categories"), orderBy("createdAt")));
    snap.docs.forEach((d) => {
      const o = document.createElement("option");
      o.value = d.id; o.textContent = d.data().name;
      $("cat").appendChild(o);
    });
    const pre = new URLSearchParams(location.search).get("cat");
    if (pre) $("cat").value = pre;
  } catch (e) { console.warn(e); }
})();

photo.addEventListener("change", async () => {
  if (photo.files[0]) preview.src = await resizeImage(photo.files[0]);
});

$("addForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (saving) return;                       // double create varaama
  const pass = $("pass").value;
  if (pass && pass.length < 4) { msg.textContent = "Password kuraindhadhu 4 characters."; return; }

  saving = true;
  $("createBtn").disabled = true;
  msg.className = "msg"; msg.textContent = "Creating...";
  try {
    const image = photo.files[0] ? await resizeImage(photo.files[0]) : "";
    const ref = await addDoc(collection(db, "items"), {
      name: $("name").value.trim(),
      bio: $("bio").value,
      category: $("cat").value,
      image,
      createdAt: serverTimestamp(),
    });
    if (pass) {
      try { await setLock(ref.id, pass); }
      catch (err) {
        alert("Circle create aachu, aana password set aagala (" + err.message + "). Edit la marubadi try pannu.");
      }
    }
    location.href = `item.html?id=${ref.id}`;
  } catch (err) {
    saving = false;
    $("createBtn").disabled = false;
    msg.textContent = "Save aagala. Admin login irukka nu check pannu.";
    console.error(err);
  }
});