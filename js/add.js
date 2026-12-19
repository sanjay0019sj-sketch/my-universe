import { db } from "./firebase-config.js";
import { collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { initPage, resizeImage, dummyImg } from "./common.js";

const msg = document.getElementById("msg");
const preview = document.getElementById("preview");
const photo = document.getElementById("photo");
preview.src = dummyImg("new");

// Admin illana home ku thookidum
initPage((isAdmin) => { if (!isAdmin) location.href = "login.html"; });

photo.addEventListener("change", async () => {
  if (photo.files[0]) preview.src = await resizeImage(photo.files[0]);
});

document.getElementById("addForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.className = "msg";
  const name = document.getElementById("name").value.trim();
  const image = photo.files[0] ? await resizeImage(photo.files[0]) : "";
  try {
    const ref = await addDoc(collection(db, "items"), {
      name,
      story: document.getElementById("story").value,
      bio: document.getElementById("bio").value,
      image,
      createdAt: serverTimestamp(),
    });
    location.href = `item.html?id=${ref.id}`;
  } catch (err) {
    msg.textContent = "Save aagala. Admin login irukka nu check pannu.";
    console.error(err);
  }
});