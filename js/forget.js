import { initPage } from "./common.js";

initPage();

const API = "http://127.0.0.1:5000"; // live ku deploy pannina inga URL maathanum
const msg = document.getElementById("msg");
const q = document.getElementById("question");

fetch(`${API}/question`)
  .then((r) => r.json())
  .then((d) => (q.textContent = d.question))
  .catch(() => (q.textContent = "Server run aagala. server.py start pannu."));

document.getElementById("forgotForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.className = "msg";
  const answer = document.getElementById("answer").value;
  const newPass = document.getElementById("newPass").value;
  const confirmPass = document.getElementById("confirmPass").value;

  if (newPass !== confirmPass) { msg.textContent = "Passwords match aagala."; return; }

  try {
    const res = await fetch(`${API}/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answer, newPassword: newPass }),
    });
    const data = await res.json();
    if (res.ok) {
      msg.className = "msg ok";
      msg.textContent = "Password maathiyaachu! Login page ku poreenga...";
      setTimeout(() => (location.href = "login.html"), 1800);
    } else {
      msg.textContent = data.error || "Something went wrong.";
    }
  } catch {
    msg.textContent = "Server connect aagala.";
  }
});