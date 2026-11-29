/* Pilot Logbook for Windows: keeps the logbook in files on this computer, through the program's own
   small server on 127.0.0.1. Gives the app the same services as the website (db, user, downloads). */
(function () {
  "use strict";
  let key = "";
  try {
    const q = new URLSearchParams(location.search).get("t");
    if (q) { localStorage.setItem("logbook-local-key", q); history.replaceState(null, "", location.pathname + location.hash); }
    key = q || localStorage.getItem("logbook-local-key") || "";
  } catch (e) { key = new URLSearchParams(location.search).get("t") || ""; }
  const api = (path, opt) => fetch("/api/" + path + "?t=" + encodeURIComponent(key), Object.assign({ cache: "no-store" }, opt || {}));
  const fail = () => ({ code: "unavailable" });

  /* keeps the program running while this window is open */
  const ping = () => api("ping").catch(() => {});
  ping(); setInterval(ping, 5000);

  /* the airport list: saved copy first; from the website when there is none, and refreshed weekly when online */
  const SITE = "https://tecnamp2008.github.io/airports.json";
  const realFetch = window.fetch.bind(window);
  async function fromSite() {
    const r = await realFetch(SITE, { cache: "no-store" });
    if (!r.ok) throw new Error("site " + r.status);
    const text = await r.text();
    api("cache/airports", { method: "PUT", body: text }).then(() => { try { localStorage.setItem("logbook-airports-at", String(Date.now())); } catch (e) { } }).catch(() => {});
    return new Response(text, { status: 200, headers: { "Content-Type": "application/json" } });
  }
  window.fetch = function (input, init) {
    const u = typeof input === "string" ? input : input && input.url || "";
    if (/(^|\/)airports\.json(\?|$)/.test(u) && !u.startsWith("http")) {
      return realFetch("/airports.json", { cache: "no-store" }).then(r => {
        let at = 0; try { at = +localStorage.getItem("logbook-airports-at") || 0; } catch (e) { }
        if (r.ok) { if (navigator.onLine && Date.now() - at > 7 * 864e5) fromSite().catch(() => {}); return r; }
        return fromSite();
      });
    }
    return realFetch(input, init);
  };

  /* Firestore-like merge: maps merge, everything else is replaced */
  const isMap = v => v && typeof v === "object" && !Array.isArray(v);
  const merge = (a, b) => { const o = Object.assign({}, a); for (const [k, v] of Object.entries(b)) o[k] = isMap(v) && isMap(o[k]) ? merge(o[k], v) : v; return o; };
  const clone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));

  let docs = null, loading = null;
  const listeners = [];
  function load() {
    if (!loading) loading = api("docs").then(r => { if (!r.ok) throw fail(); return r.json(); }).then(d => { docs = d; return d; }).catch(e => { loading = null; throw fail(); });
    return loading;
  }
  const snapshot = () => ({ docs: Object.keys(docs).sort().map(id => ({ id, data: () => clone(docs[id]) })), metadata: { fromCache: false } });
  const tell = () => listeners.forEach(f => { try { f(snapshot()); } catch (e) { } });
  let queue = Promise.resolve();
  const serial = job => { const p = queue.then(job); queue = p.catch(() => {}); return p; };
  async function getDoc(id) {
    await load();
    if (!id.startsWith("zf-")) return docs[id];
    const r = await api("doc/" + id).catch(() => { throw fail(); });
    if (r.status === 404) return undefined;
    if (!r.ok) throw fail();
    return r.json();
  }
  async function putDoc(id, data) {
    const r = await api("doc/" + id, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }).catch(() => { throw fail(); });
    if (!r.ok) throw fail();
    if (!id.startsWith("zf-")) { docs[id] = clone(data); tell(); }
  }
  const db = {
    collection() {
      return {
        doc(id) {
          return {
            get: () => getDoc(id).then(d => ({ exists: d !== undefined, data: () => clone(d) })),
            set: data => serial(async () => { await load(); await putDoc(id, clone(data)); }),
            update: data => serial(async () => { const cur = await getDoc(id); await putDoc(id, merge(cur || {}, clone(data))); })
          };
        },
        limit() {
          return {
            onSnapshot(next, error) {
              listeners.push(next);
              load().then(() => next(snapshot())).catch(e => error && error(e));
              return () => { const i = listeners.indexOf(next); if (i >= 0) listeners.splice(i, 1); };
            }
          };
        }
      };
    }
  };
  const downloads = {
    async save({ filename, data }) {
      const url = URL.createObjectURL(new Blob([data], { type: "application/octet-stream" }));
      const link = document.createElement("a"); link.href = url; link.download = filename;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return { status: "saved" };
    }
  };
  window.claude = { async use(name) { return name === "db" ? db : name === "user" ? { id: async () => "local" } : name === "downloads" ? downloads : null; } };

  /* Pilot details: where the logbook is kept, and how to move it between the website and this program */
  function card() {
    const tab = document.getElementById("tab-data"); if (!tab || document.getElementById("localCard")) return;
    const c = document.createElement("div"); c.className = "card"; c.id = "localCard"; c.style.marginTop = "16px";
    c.innerHTML = '<h3>On this computer</h3><p class="hint">This Windows program keeps your logbook in files on this computer and works without the internet. Weather, the map background and the airport list need a connection the first time; the airport list is then kept here too.</p>' +
      '<p class="hint" id="localDir">Your logbook folder: …</p><p class="hint">A copy of the whole folder is made every day you open the program (the last 10 days are kept, in the Backups folder).</p>' +
      '<p class="hint"><b>Moving entries:</b> on the website choose <b>Download full backup</b> below, then here choose <b>Import</b> with that file. It works the other way round too. Entries already in the logbook are skipped.</p>' +
      '<div class="actions"><button type="button" id="localOpen">Open the logbook folder</button></div>';
    tab.appendChild(c);
    api("info").then(r => r.json()).then(i => { document.getElementById("localDir").textContent = "Your logbook folder: " + i.dir + " (program version " + i.version + ")"; }).catch(() => {});
    document.getElementById("localOpen").onclick = () => api("folder", { method: "POST" });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", card); else card();
})();
