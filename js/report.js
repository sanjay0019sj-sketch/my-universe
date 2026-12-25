import { initPage, fetchReport, reportTable, duration } from "./common.js";

const msg = document.getElementById("msg"), box = document.getElementById("report");

function block(title, people) {
  const h = document.createElement("h3");
  const total = people.reduce((n, p) => n + p.seconds, 0);
  h.textContent = `${title} · ${people.length} users · ${duration(total)}`;
  box.append(h, reportTable(people));
}

let loaded = false;
initPage(async (admin) => {
  if (!admin) { location.href = "login.html"; return; }
  if (loaded) return;
  loaded = true;
  try {
    const d = await fetchReport();
    msg.textContent = d.users.length ? "" : "Innum yaarum paakala.";
    if (!d.users.length) return;
    block("Full site", d.users);
    d.places.forEach((p) => block(p.title, p.people));
  } catch (e) {
    loaded = false;
    msg.textContent = "Report load aagala: " + e.message;
  }
});