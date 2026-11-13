const API_URL = "http://localhost:3000/api/latest"; // à adapter

function setCard(id, state, detail) {
  const el = document.querySelector(`.card[data-id="${id}"]`);
  if (!el) return;
  el.querySelector(".state").textContent  = state ?? "—";
  el.querySelector(".detail").textContent = detail ?? "—";
  const s = (state || "").toUpperCase();
  el.classList.remove("on","off","unknown");
  el.classList.add(s.includes("ON") || s.includes("COOLING") ? "on"
                 : s === "INCONNU" ? "unknown" : "off");
}

async function refresh() {
  try {
    const r = await fetch(API_URL, { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    document.getElementById("status").textContent = d.stale ? "données anciennes" : "en ligne";
    document.getElementById("lastUpdate").textContent =
      new Date(d.receivedAt || d.ts).toLocaleTimeString();
    const byId = Object.fromEntries((d.equipments || []).map(e => [e.type, e]));
    if (byId.current)     setCard("fan",   byId.current.state,     `${byId.current.value} ${byId.current.unit}`);
    if (byId.light)       setCard("light", byId.light.state,       `${byId.light.value} ${byId.light.unit}`);
    if (byId.temperature) setCard("temp",  byId.temperature.state, `${byId.temperature.value} ${byId.temperature.unit}`);
  } catch {
    document.getElementById("status").textContent = "hors ligne";
  }
}

refresh();
setInterval(refresh, 3000);