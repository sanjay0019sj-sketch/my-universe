// Visitor yenga, evalo neram irundhaanga nu server ku anuppum (admin track aagamaattaaru)
import { API } from "./common.js";

const IDLE_MS = 3 * 60 * 1000;   // 3 nimisham edhuvum pannalana time count aagaadhu
let place = null, enabled = false, seconds = 0, lastActive = Date.now();

function vid() {
  let v = localStorage.getItem("mu_vid");
  if (!v) {
    v = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("mu_vid", v);
  }
  return v;
}

function send(open = false) {
  const name = localStorage.getItem("mu_name");
  if (!enabled || !place || !name || (!open && !seconds)) return;
  const body = { vid: vid(), name, item: place.item, section: place.section, seconds, open };
  seconds = 0;
  // Content-Type kudukkala: preflight illaama page close aagum podhum pogum
  fetch(`${API}/track`, { method: "POST", body: JSON.stringify(body), keepalive: true })
    .catch(() => {});
}

export function setPlace(item, section) {
  if (place && place.item === item && place.section === section) return;
  send();
  place = { item, section };
  seconds = 0;
  send(true);
}

export function enableTracking(on) {
  if (enabled === on) return;
  enabled = on;
  seconds = 0;
  send(true);
}

["pointerdown", "pointermove", "keydown", "scroll", "touchstart"].forEach((ev) =>
  addEventListener(ev, () => (lastActive = Date.now()), { passive: true, capture: true })
);
setInterval(() => {
  if (!enabled || !place || document.hidden) return;
  const playing = [...document.querySelectorAll("audio")].some((a) => !a.paused);
  if (!playing && Date.now() - lastActive > IDLE_MS) return;
  seconds += 5;
  if (seconds >= 30) send();
}, 5000);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) send();
  else lastActive = Date.now();
});
addEventListener("pagehide", () => send());