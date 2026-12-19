import { initPage } from "./common.js";
import { auth, ADMIN_USERNAME, ADMIN_EMAIL } from "./firebase-config.js";
import { signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

initPage();

const msg = document.getElementById("msg");

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.className = "msg";
  msg.textContent = "Checking...";
  const username = document.getElementById("username").value.trim().toLowerCase();
  const password = document.getElementById("password").value;

  if (username !== ADMIN_USERNAME) {
    msg.textContent = "Admin ID or password thappu.";
    return;
  }
  try {
    await signInWithEmailAndPassword(auth, ADMIN_EMAIL, password);
    msg.className = "msg ok";
    msg.textContent = "Login success!";
    setTimeout(() => (location.href = "index.html"), 600);
  } catch (err) {
    console.error(err);
    msg.textContent = err.code === "auth/invalid-credential"
      ? "Admin ID or password thappu."
      : "Error: " + err.code;
  }
});