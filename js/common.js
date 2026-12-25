// ---------- Icons (inline SVG, internet venaam) ----------
const svg = (paths, size = 20) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const PATHS = {
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  "log-out": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  "check-square": '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  "book-open": '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  contact: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M15 9h3"/><path d="M15 13h3"/><path d="M6 17c.6-1.5 1.8-2 3-2s2.4.5 3 2"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 3v4"/><path d="M21 5h-4"/>',
  atom: '<circle cx="12" cy="12" r="1.5"/><path d="M20.2 20.2c2-2 .02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z"/><path d="M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z"/>',
};
export const icon = (name, size = 20) => svg(PATHS[name] || "", size);

// ---------- Dummy images & data ----------
export const dummyImg = (seed) =>
  `https://picsum.photos/seed/${encodeURIComponent(seed)}/300/300`;

// GOD ku built-in glowing orb image (network venaam)
export const GOD_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'>
<defs>
<linearGradient id='bg' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#e6efe9'/><stop offset='1' stop-color='#efe6d2'/></linearGradient>
<radialGradient id='g' cx='50%' cy='40%' r='65%'><stop offset='0' stop-color='#8fb09f'/><stop offset='1' stop-color='#3d5a50'/></radialGradient>
</defs>
<rect width='200' height='200' fill='url(#bg)'/>
<circle cx='100' cy='100' r='86' fill='none' stroke='#4f6f64' stroke-opacity='.25' stroke-width='1.5'/>
<circle cx='100' cy='100' r='68' fill='none' stroke='#4f6f64' stroke-opacity='.35' stroke-width='1.5'/>
<circle cx='100' cy='100' r='46' fill='url(#g)'/>
</svg>`);

// ---------- Image resize (Storage venaam) ----------
export function resizeImage(file, size = 300) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const s = Math.min(img.width, img.height);
        const sx = (img.width - s) / 2, sy = (img.height - s) / 2;
        canvas.getContext("2d").drawImage(img, sx, sy, s, s, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ---------- Visitor name ----------
export const visitorName = () => (localStorage.getItem("mu_name") || "").trim();

let namePromise = null;
export function askName() {
  if (visitorName()) return Promise.resolve();
  if (namePromise) return namePromise;
  namePromise = new Promise((done) => {
    const d = document.createElement("dialog");
    d.innerHTML = `
      <form class="dlg-form">
        <h2>Welcome</h2>
        <label>Unga name enna?</label>
        <input type="text" maxlength="40" required />
        <p class="small">Unga name, neenga paartha pages, neram admin ku theriyum.</p>
        <div class="row center">
          <button class="btn" type="submit">Ulla vaanga</button>
          <a class="btn ghost" href="login.html" style="text-decoration:none">Admin login</a>
        </div>
      </form>`;
    d.addEventListener("cancel", (e) => e.preventDefault());
    d.addEventListener("close", () => { if (!visitorName()) d.showModal(); });
    d.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const n = d.querySelector("input").value.trim();
      if (!n) return;
      localStorage.setItem("mu_name", n);
      d.close(); d.remove(); namePromise = null; done();
    });
    document.body.appendChild(d);
    d.showModal();
  });
  return namePromise;
}

// ---------- Header + auth ----------
export async function initPage(onReady) {
  document.getElementById("header").innerHTML = `
    <header class="top">
      <div class="top-inner">
        <button class="profile" id="profileBtn">
          <span class="avatar">${icon("user", 20)}</span>
          <span class="plabel" id="profileLabel">Login</span>
        </button>
        <a class="brand" href="index.html">
          <span class="logo">${icon("atom", 30)}</span>
          <span>
            <h1>My Universe</h1>
            <small>Tasks · Stories · Bios</small>
          </span>
        </a>
        <a class="mini report-link hidden" id="reportLink" href="report.html">Report</a>
      </div>
    </header>`;

  document.querySelectorAll("[data-icon]").forEach((el) => {
    el.innerHTML = icon(el.dataset.icon, 20);
  });
  document.querySelectorAll(".admin-only").forEach((el) => el.classList.add("hidden"));

  const btn = document.getElementById("profileBtn");
  const label = document.getElementById("profileLabel");

  try {
    const { auth, ADMIN_EMAIL } = await import("./firebase-config.js");
    const { onAuthStateChanged, signOut } = await import(
      "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js"
    );
    let admin = false;

    btn.addEventListener("click", async () => {
      if (!admin) { location.href = "login.html"; return; }
      if (confirm("Logout panlaama?")) {
        await signOut(auth);
        location.href = "index.html";
      }
    });

    onAuthStateChanged(auth, (user) => {
      admin = !!user && user.email === ADMIN_EMAIL;
      label.textContent = admin ? "Logout" : "Login";
      btn.querySelector(".avatar").innerHTML = icon(admin ? "log-out" : "user", 20);
      document.querySelectorAll(".admin-only").forEach((el) =>
        el.classList.toggle("hidden", !admin)
      );
      document.getElementById("reportLink").classList.toggle("hidden", !admin);
      if (onReady) onReady(admin);
      trackVisitor(admin);
    });
  } catch (err) {
    console.warn("Firebase load aagala. firebase-config.js check pannu:", err);
    btn.addEventListener("click", () => (location.href = "login.html"));
    if (onReady) onReady(false);
  }
}
// ---------- Flask server ----------
export const API = "https://my-universe-api-kc3m.onrender.com"; // live ku: un deployed server URL

// password = "text" -> set/change, null -> remove
export async function setLock(itemId, password) {
  const { auth } = await import("./firebase-config.js");
  const token = await auth.currentUser.getIdToken();
  const res = await fetch(`${API}/lock/set`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ itemId, password }),
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || "Server error");
}


// ---------- Visit tracking ----------
async function trackVisitor(admin) {
  const page = location.pathname.split("/").pop() || "index.html";
  if (page === "login.html" || page === "forgot.html") return;
  const t = await import("./track.js");
  if (admin) { t.enableTracking(false); return; }
  await askName();
  // item.html la item.js dhaan section ah sollum
  if (page === "index.html") t.setPlace("home", "main");
  if (page === "section.html") {
    const name = new URLSearchParams(location.search).get("name") || "Section";
    t.setPlace("tab", name.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) || "Section");
  }
  t.enableTracking(true);
}

// ---------- Report (admin mattum) ----------
export async function fetchReport(item, section) {
  const { auth } = await import("./firebase-config.js");
  const token = await auth.currentUser.getIdToken();
  const q = item ? `?${new URLSearchParams({ item, section })}` : "";
  const res = await fetch(`${API}/report${q}`, { headers: { Authorization: `Bearer ${token}` } });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || "Server error");
  return d;
}

export function duration(s) {
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function reportTable(people) {
  const table = document.createElement("table");
  table.className = "rtable";
  const row = (cells, tag = "td") => {
    const tr = table.insertRow();
    cells.forEach((v) => {
      const c = document.createElement(tag);
      c.textContent = v;
      tr.appendChild(c);
    });
  };
  row(["Name", "Times", "Neram", "Last seen"], "th");
  people.forEach((p) => row([
    p.name, p.views, duration(p.seconds),
    p.lastSeen ? new Date(p.lastSeen).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "",
  ]));
  return table;
}