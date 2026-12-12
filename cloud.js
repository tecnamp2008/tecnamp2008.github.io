/* Connects the logbook to your own Firebase project: accounts (email and password, or Google) and the Firestore database.
   It gives the app the same services (db, user, downloads, sample) that it uses on claude.ai. */
(function () {
  "use strict";
  const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";

  /* lets the site be installed as an app on Windows, Android and iPhone */
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  /* "Install app": Edge and Chrome offer their own install prompt; elsewhere the button shows the steps */
  let installPrompt = null;
  const installedNow = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); installPrompt = e; });
  addEventListener("appinstalled", () => { installPrompt = null; document.querySelectorAll(".installBtn,.installLink").forEach(b => b.hidden = true); });
  function installSteps() {
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
      return ["Open this page in Safari.", "Tap the Share button (the square with an arrow).", "Tap Add to Home Screen, then Add."];
    }
    if (/Android/.test(ua)) return ["Open this page in Chrome.", "Tap the ⋮ menu at the top right.", "Tap Add to Home screen (or Install app), then Install."];
    if (/Edg\//.test(ua)) return ["Click the ⋯ menu at the top right of Edge.", "Choose Apps, then Install this site as an app.", "Click Install. Tick Pin to taskbar if Edge offers it."];
    if (/Chrome\//.test(ua)) return ["Click the ⋮ menu at the top right of Chrome.", "Choose Cast, save and share, then Install page as app.", "Click Install."];
    return ["Open this page in Microsoft Edge or Google Chrome (this browser cannot install apps).", "In Edge: ⋯ menu, Apps, Install this site as an app.", "In Chrome: ⋮ menu, Cast, save and share, Install page as app."];
  }
  const isWindows = /Windows NT/.test(navigator.userAgent);
  function installHelp() {
    let d = document.getElementById("installHelp");
    if (!d) { d = document.createElement("dialog"); d.id = "installHelp"; document.body.appendChild(d); }
    return d;
  }
  async function browserInstall() {
    if (installPrompt) {
      const p = installPrompt; installPrompt = null;
      p.prompt();
      try { await p.userChoice; } catch (e) {}
      return true;
    }
    return false;
  }
  function stepsList(d) {
    const ol = d.querySelector("ol");
    installSteps().forEach(t => { const li = document.createElement("li"); li.textContent = t; ol.appendChild(li); });
  }
  async function install() {
    const d = installHelp();
    if (isWindows) {
      d.innerHTML = "<h3>Pilot Logbook for Windows</h3>" +
        "<a class=\"dl\" href=\"PilotLogbook.exe\" download=\"PilotLogbook.exe\">" + WIN_ICON + "<span>Download for Windows</span></a>" +
        "<p class=\"note\">Open the downloaded file once. It adds Pilot Logbook to your Start menu and desktop (no administrator rights needed). The Windows program keeps its own logbook in files on your computer and works without the internet, even if this website is down.</p>" +
        "<p class=\"note\">To bring your entries across: here, Pilot details &gt; <b>Download full backup</b>; then in the program, Pilot details &gt; <b>Import</b>. Remove it any time in Settings &gt; Apps; your logbook files stay on the computer.</p>" +
        "<p class=\"note\">Windows may say the app is from an unknown publisher. Click <b>More info</b>, then <b>Run anyway</b>.</p>" +
        "<details><summary>Or install this website as an app instead (uses your online account)</summary><ol></ol><button type=\"button\" class=\"alt2\" hidden>Install from this browser</button></details>" +
        "<button type=\"button\" class=\"close\">Close</button>";
      stepsList(d);
      const b = d.querySelector(".alt2");
      if (installPrompt) { b.hidden = false; b.onclick = async () => { d.close(); await browserInstall(); }; }
    } else {
      if (await browserInstall()) return;
      d.innerHTML = "<h3>Install Pilot Logbook as an app</h3><ol></ol><p class=\"note\">The app opens in its own window with its own icon and updates itself.</p><button type=\"button\" class=\"close\">Close</button>";
      stepsList(d);
    }
    d.querySelector(".close").onclick = () => d.close();
    d.showModal();
  }
  const WIN_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.5 10.5 4.4v7.1H3zM11.5 4.3 21 3v8.5h-9.5zM3 12.5h7.5v7.1L3 18.5zM11.5 12.5H21V21l-9.5-1.3z"/></svg>';

  /* iPhone widget (Scriptable): the script is filled in with this website's Firebase settings, and the widget key lets it read this account */
  const WIDGET_SRC = "// Pilot Logbook widget for Scriptable (iPhone). Created by Nahin Sarker.\n// Shows your total hours, last flight, simulator time and takeoffs/landings in the last 90 days.\n// Set up from the website: Pilot and data > iPhone widget.\n\nconst API_KEY = \"__API_KEY__\";\nconst PROJECT = \"__PROJECT__\";\nconst SITE = \"__SITE__\";\nconst KEY_NAME = \"pilot-logbook-widget-key\";\n\nconst GOLD = new Color(\"#d9bd78\");\nconst SOFT = new Color(\"#c9d1f2\");\nconst WHITE = new Color(\"#ffffff\");\nconst GREEN = new Color(\"#62d6a2\");\nconst AMBER = new Color(\"#f0bd55\");\nconst MONTHS = [\"Jan\", \"Feb\", \"Mar\", \"Apr\", \"May\", \"Jun\", \"Jul\", \"Aug\", \"Sep\", \"Oct\", \"Nov\", \"Dec\"];\n\nconst fm = FileManager.local();\nconst cacheFile = fm.joinPath(fm.documentsDirectory(), \"pilot-logbook-widget.json\");\n\nconst hm = m => { m = Math.round(Number(m) || 0); return Math.floor(m / 60) + \":\" + String(m % 60).padStart(2, \"0\"); };\nconst niceDate = d => { const p = String(d || \"\").split(\"-\"); return p.length === 3 ? Number(p[2]) + \" \" + MONTHS[Number(p[1]) - 1] + \" \" + p[0] : \"\"; };\nconst addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);\n\n/* Firestore sends typed values; turn them back into plain values */\nfunction decode(v) {\n  if (!v) return null;\n  if (\"stringValue\" in v) return v.stringValue;\n  if (\"integerValue\" in v) return Number(v.integerValue);\n  if (\"doubleValue\" in v) return Number(v.doubleValue);\n  if (\"booleanValue\" in v) return v.booleanValue;\n  if (\"mapValue\" in v) { const o = {}, f = v.mapValue.fields || {}; for (const k in f) o[k] = decode(f[k]); return o; }\n  if (\"arrayValue\" in v) return (v.arrayValue.values || []).map(decode);\n  return null;\n}\n\nasync function askForKey() {\n  const a = new Alert();\n  a.title = \"Connect your logbook\";\n  a.message = \"Paste the widget key from the website (Pilot and data > iPhone widget > Copy widget key).\";\n  let pasted = \"\";\n  try { pasted = (Pasteboard.paste() || \"\").trim(); } catch (e) {}\n  a.addTextField(\"Widget key\", /^[\\w-]{80,}$/.test(pasted) ? pasted : \"\");\n  a.addAction(\"Save\");\n  a.addCancelAction(\"Cancel\");\n  if (await a.present() === -1) return null;\n  const key = a.textFieldValue(0).trim();\n  if (!key) return null;\n  Keychain.set(KEY_NAME, key);\n  return key;\n}\n\nasync function signIn(key) {\n  const r = new Request(\"https://securetoken.googleapis.com/v1/token?key=\" + API_KEY);\n  r.method = \"POST\";\n  r.headers = { \"Content-Type\": \"application/x-www-form-urlencoded\" };\n  r.body = \"grant_type=refresh_token&refresh_token=\" + encodeURIComponent(key);\n  const j = await r.loadJSON();\n  if (!j.id_token) {\n    const e = new Error((j.error && j.error.message) || \"Sign-in failed\");\n    e.badKey = /TOKEN|USER_|PROJECT_NUMBER/.test(e.message);\n    throw e;\n  }\n  if (j.refresh_token && j.refresh_token !== key) Keychain.set(KEY_NAME, j.refresh_token);\n  return { token: j.id_token, uid: j.user_id };\n}\n\nasync function loadDocs(s) {\n  const docs = [];\n  let page = \"\";\n  do {\n    const r = new Request(\"https://firestore.googleapis.com/v1/projects/\" + PROJECT + \"/databases/(default)/documents/data/users/\" + s.uid + \"?pageSize=300\" + (page ? \"&pageToken=\" + encodeURIComponent(page) : \"\"));\n    r.headers = { Authorization: \"Bearer \" + s.token };\n    const j = await r.loadJSON();\n    if (j.error) throw new Error(j.error.message || j.error.status || \"The database refused the request\");\n    for (const d of j.documents || []) docs.push({ id: d.name.split(\"/\").pop(), data: decode({ mapValue: { fields: d.fields || {} } }) || {} });\n    page = j.nextPageToken || \"\";\n  } while (page);\n  return docs;\n}\n\n/* the same sums as the logbook page: brought-forward hours plus every entry */\nfunction summarise(docs, today) {\n  let opening = {};\n  const entries = [];\n  for (const d of docs) {\n    if (d.id === \"profile\") opening = d.data.opening || {};\n    else if (/^m-/.test(d.id)) {\n      const es = d.data.entries || {};\n      for (const id in es) { const e = es[id]; if (e && !e.del && e.date) entries.push(Object.assign({ id }, e)); }\n    }\n  }\n  const t = { total: Number(opening.total) || 0, pic: Number(opening.pt) || 0, dual: Number(opening.dual) || 0, sim: Number(opening.fstd) || 0 };\n  for (const e of entries) {\n    if (e.t === \"s\") t.sim += Number(e.dur) || 0;\n    else { t.total += Number(e.total) || 0; t.pic += Number(e.pt) || 0; t.dual += Number(e.dual) || 0; }\n  }\n  const key = e => e.date + \" \" + (e.off || \"99:99\") + \" \" + e.id;\n  const flights = entries.filter(e => e.t !== \"s\" && e.date <= today).sort((a, b) => key(a) < key(b) ? -1 : 1);\n  const last = flights.length ? flights[flights.length - 1] : null;\n  const since = addDays(today, -89);\n  let to = 0, ldg = 0;\n  for (const e of flights) if (e.date >= since) { to += (Number(e.toD) || 0) + (Number(e.toN) || 0); ldg += (Number(e.ldgD) || 0) + (Number(e.ldgN) || 0); }\n  /* the date the third most recent takeoff or landing leaves the 90-day window */\n  let until = \"\";\n  if (to >= 3 && ldg >= 3) {\n    let ct = 0, cl = 0, dT = \"\", dL = \"\";\n    for (let i = flights.length - 1; i >= 0 && !(dT && dL); i--) {\n      const e = flights[i];\n      ct += (Number(e.toD) || 0) + (Number(e.toN) || 0);\n      cl += (Number(e.ldgD) || 0) + (Number(e.ldgN) || 0);\n      if (!dT && ct >= 3) dT = e.date;\n      if (!dL && cl >= 3) dL = e.date;\n    }\n    until = addDays(dT < dL ? dT : dL, 89);\n  }\n  return {\n    total: t.total, pic: t.pic, dual: t.dual, sim: t.sim, to, ldg, until,\n    last: last ? { date: last.date, make: last.make || \"\", reg: last.reg || \"\", dep: last.dep || \"\", arr: last.arr || \"\", time: Number(last.total) || 0 } : null,\n    updated: new Date().toISOString()\n  };\n}\n\n/* the photo background is prepared in the app (where there is memory to spare) and saved small; the widget only reads it */\nconst bgFile = family => fm.joinPath(fm.documentsDirectory(), \"pilot-logbook-bg-\" + family + \".jpg\");\nasync function prepareBackgrounds() {\n  let img;\n  try { img = await new Request(SITE + \"hero-1.jpg\").loadImage(); } catch (e) { return; }\n  for (const [family, W, H] of [[\"small\", 340, 340], [\"medium\", 720, 340], [\"large\", 720, 760]]) {\n    const dc = new DrawContext();\n    dc.size = new Size(W, H);\n    dc.opaque = true;\n    dc.respectScreenScale = false;\n    const s = Math.max(W / img.size.width, H / img.size.height), dw = img.size.width * s, dh = img.size.height * s;\n    const x = Math.min(0, Math.max(W - dw, W * 0.5 - dw * 0.6)), y = Math.min(0, Math.max(H - dh, H * 0.5 - dh * 0.6));\n    dc.drawImageInRect(img, new Rect(x, y, dw, dh));\n    dc.setFillColor(new Color(\"#0d1838\", 0.62));\n    dc.fillRect(new Rect(0, 0, W, H));\n    dc.setFillColor(new Color(\"#0d1838\", 0.22));\n    dc.fillRect(new Rect(0, 0, W * 0.55, H));\n    try { fm.writeImage(bgFile(family), dc.getImage()); } catch (e) {}\n  }\n}\nfunction background(family) {\n  try { const f = bgFile(family === \"extraLarge\" ? \"large\" : family); return fm.fileExists(f) ? fm.readImage(f) : null; } catch (e) { return null; }\n}\n\nfunction text(stack, value, size, color, weight, mono) {\n  const t = stack.addText(String(value));\n  const fonts = mono\n    ? { bold: Font.boldMonospacedSystemFont, semibold: Font.semiboldMonospacedSystemFont, medium: Font.mediumMonospacedSystemFont }\n    : { bold: Font.boldSystemFont, semibold: Font.semiboldSystemFont, medium: Font.mediumSystemFont };\n  t.font = (fonts[weight] || fonts.medium)(size);\n  t.textColor = color;\n  t.lineLimit = 1;\n  t.minimumScaleFactor = 0.6;\n  return t;\n}\nconst label = (stack, value) => { const t = text(stack, value.toUpperCase(), 9, GOLD, \"semibold\"); t.textOpacity = 0.95; return t; };\n\nfunction recency(stack, d, size) {\n  label(stack, \"Last 90 days\");\n  text(stack, \"T/O \" + d.to + \" \u00b7 LDG \" + d.ldg, size, WHITE, \"semibold\");\n  if (d.until) text(stack, \"\u2713 3+ until \" + niceDate(d.until).replace(/ \\d{4}$/, \"\"), size - 2, GREEN, \"semibold\");\n  else {\n    const need = Math.max(3 - d.to, 3 - d.ldg);\n    text(stack, need + \" more needed (3 in 90 days)\", size - 2, AMBER, \"semibold\");\n  }\n}\n\nfunction build(d, family, note) {\n  const w = new ListWidget();\n  w.url = SITE;\n  w.setPadding(14, 15, 12, 15);\n  w.backgroundGradient = (() => { const g = new LinearGradient(); g.colors = [new Color(\"#1b2c5a\"), new Color(\"#0d1838\")]; g.locations = [0, 1]; return g; })();\n  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);\n\n  const head = w.addStack();\n  head.layoutHorizontally();\n  head.centerAlignContent();\n  text(head, \"PILOT LOGBOOK\", family === \"small\" ? 10 : 11, GOLD, \"bold\");\n  head.addSpacer();\n  if (family !== \"small\" && d) text(head, note || \"\", 9, SOFT, \"medium\").textOpacity = 0.8;\n  w.addSpacer(family === \"small\" ? 6 : 8);\n\n  if (!d) { text(w, note || \"No data yet.\", 12, WHITE, \"medium\").lineLimit = 4; w.addSpacer(); return w; }\n\n  if (family === \"small\") {\n    label(w, \"Total time\");\n    text(w, hm(d.total), 28, WHITE, \"bold\", true);\n    text(w, \"PIC \" + hm(d.pic) + \" \u00b7 Sim \" + hm(d.sim), 10, SOFT, \"medium\");\n    w.addSpacer();\n    text(w, \"T/O \" + d.to + \" \u00b7 LDG \" + d.ldg + \" (90 d)\", 10, WHITE, \"semibold\");\n    text(w, d.until ? \"\u2713 3+ until \" + niceDate(d.until).replace(/ \\d{4}$/, \"\") : \"Under 3 in 90 days\", 10, d.until ? GREEN : AMBER, \"semibold\");\n    return w;\n  }\n\n  const body = w.addStack();\n  body.layoutHorizontally();\n  body.topAlignContent();\n  const left = body.addStack();\n  left.layoutVertically();\n  label(left, \"Total time\");\n  text(left, hm(d.total), family === \"large\" ? 34 : 28, WHITE, \"bold\", true);\n  left.addSpacer(family === \"large\" ? 10 : 4);\n  for (const [k, v] of [[\"PIC\", d.pic], [\"Dual\", d.dual], [\"Sim\", d.sim]]) {\n    const row = left.addStack();\n    row.layoutHorizontally();\n    text(row, k, 11, SOFT, \"medium\").textOpacity = 0.85;\n    row.addSpacer(6);\n    text(row, hm(v), 11, WHITE, \"semibold\", true);\n  }\n  body.addSpacer();\n  const right = body.addStack();\n  right.layoutVertically();\n  right.size = new Size(family === \"large\" ? 165 : 150, 0);\n  label(right, \"Last flight\");\n  if (d.last) {\n    text(right, niceDate(d.last.date), 12, WHITE, \"semibold\");\n    text(right, [d.last.make, d.last.reg].filter(Boolean).join(\" \u00b7 \"), 10, SOFT, \"medium\");\n    text(right, (d.last.dep && d.last.dep === d.last.arr ? d.last.dep + \" local\" : [d.last.dep, d.last.arr].filter(Boolean).join(\" \u2192 \")) + \" \u00b7 \" + hm(d.last.time), 10, SOFT, \"medium\");\n  } else text(right, \"No flights yet\", 11, SOFT, \"medium\");\n  right.addSpacer(family === \"large\" ? 12 : 6);\n  recency(right, d, 11);\n  if (family === \"large\") {\n    w.addSpacer();\n    text(w, \"Tap to open your logbook\", 10, SOFT, \"medium\").textOpacity = 0.7;\n  }\n  return w;\n}\n\nasync function main() {\n  const family = config.widgetFamily || \"medium\";\n  let key = Keychain.contains(KEY_NAME) ? Keychain.get(KEY_NAME) : null;\n\n  if (config.runsInApp) {\n    if (!key) {\n      key = await askForKey();\n      if (!key) return;\n    } else {\n      let pasted = \"\";\n      try { pasted = (Pasteboard.paste() || \"\").trim(); } catch (e) {}\n      if (/^[\\w-]{80,}$/.test(pasted) && pasted !== key) {\n        const a = new Alert();\n        a.title = \"New widget key\";\n        a.message = \"Your clipboard has a different widget key. Use it?\";\n        a.addAction(\"Use the new key\");\n        a.addCancelAction(\"Keep the current key\");\n        if (await a.present() === 0) { key = pasted; Keychain.set(KEY_NAME, key); }\n      }\n    }\n    await prepareBackgrounds();\n  }\n\n  let data = null, note = \"\";\n  if (!key) note = \"Open Scriptable and run this script once to connect your logbook.\";\n  else {\n    try {\n      const s = await signIn(key);\n      data = summarise(await loadDocs(s), new Date().toISOString().slice(0, 10));\n      fm.writeString(cacheFile, JSON.stringify(data));\n      note = \"Updated \" + new Date().toTimeString().slice(0, 5);\n    } catch (e) {\n      if (e.badKey) { Keychain.remove(KEY_NAME); note = \"The widget key no longer works. Copy a new one from the website and run this script again.\"; }\n      else {\n        try { if (fm.fileExists(cacheFile)) data = JSON.parse(fm.readString(cacheFile)); } catch (x) {}\n        note = data ? \"Offline \u00b7 \" + niceDate(data.updated.slice(0, 10)).replace(/ \\d{4}$/, \"\") : \"Could not reach your logbook: \" + e.message;\n      }\n    }\n  }\n\n  const w = build(data, family, note);\n  const bg = background(family);\n  if (bg) w.backgroundImage = bg;\n  if (config.runsInWidget) Script.setWidget(w);\n  else await w.presentMedium();\n}\n\ntry {\n  await main();\n} catch (e) {\n  const w = new ListWidget();\n  w.backgroundColor = new Color(\"#0d1838\");\n  w.url = SITE;\n  text(w, \"PILOT LOGBOOK\", 11, GOLD, \"bold\");\n  w.addSpacer(6);\n  text(w, \"Something went wrong: \" + e.message, 11, WHITE, \"medium\").lineLimit = 5;\n  if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();\n}\nScript.complete();\n";
  function widgetCard(user) {
    const tab = document.getElementById("tab-data");
    if (!tab || document.getElementById("widgetCard")) return;
    const cfg = window.FIREBASE_CONFIG || {};
    const script = WIDGET_SRC.replace("__API_KEY__", cfg.apiKey || "").replace("__PROJECT__", cfg.projectId || "").replace("__SITE__", location.origin + location.pathname.replace(/[^/]*$/, ""));
    const h = document.createElement("h2");
    h.textContent = "iPhone widget";
    const card = document.createElement("div");
    card.className = "card";
    card.id = "widgetCard";
    card.innerHTML =
      "<p style=\"margin-top:0\">Show your total hours, last flight, simulator time and takeoffs and landings from the last 90 days on your iPhone home screen. Do these steps on the iPhone, with this page open in Safari.</p>" +
      "<ol class=\"widgetSteps\">" +
      "<li>Install the free app <b>Scriptable</b> from the App Store.</li>" +
      "<li>Tap <b>Copy widget script</b> below. Open Scriptable, tap <b>+</b>, paste, tap the title at the top and name it <b>Pilot Logbook</b>, then tap <b>Done</b>.</li>" +
      "<li>Come back here and tap <b>Copy widget key</b>. In Scriptable, tap the <b>Pilot Logbook</b> script once to run it; it fills in the key, tap <b>Save</b>. You will see a preview. Run it once again in Scriptable whenever you paste a newer script.</li>" +
      "<li>On the home screen, touch and hold an empty spot, tap <b>Edit</b> &gt; <b>Add Widget</b> &gt; <b>Scriptable</b>, pick the medium size and tap <b>Add Widget</b>, then <b>Done</b>. Touch and hold the new widget, tap <b>Edit Widget</b> and set <b>Script</b> to <b>Pilot Logbook</b>. Tapping the widget opens your logbook.</li>" +
      "</ol>" +
      "<div class=\"actions\" style=\"display:flex;flex-wrap:wrap;gap:8px;align-items:center\"><button type=\"button\" id=\"copyWidgetScript\">Copy widget script</button><button type=\"button\" id=\"copyWidgetKey\">Copy widget key</button><span id=\"widgetMsg\" role=\"status\" class=\"hint\"></span></div>" +
      "<textarea id=\"widgetText\" readonly hidden rows=\"4\" style=\"width:100%;margin-top:10px;font:12px monospace\"></textarea>" +
      "<p class=\"hint\">The widget key lets the widget read this logbook, so keep it private like a password. The widget keeps it in the iPhone Keychain. For an email and password account, changing the password cancels every widget key. Accounts that sign in with Google cannot cancel a key from here, so never share it.</p>";
    tab.append(h, card);
    const msg = card.querySelector("#widgetMsg"), box = card.querySelector("#widgetText");
    function copy(value, what) {
      box.hidden = true;
      const done = () => { msg.textContent = what + " copied."; };
      const manual = () => { box.value = value; box.hidden = false; box.focus(); box.select(); msg.textContent = "Copying is blocked here. Select the text below and copy it."; };
      try { navigator.clipboard.writeText(value).then(done, manual); } catch (e) { manual(); }
    }
    card.querySelector("#copyWidgetScript").onclick = () => copy(script, "Widget script");
    card.querySelector("#copyWidgetKey").onclick = () => {
      if (!user.refreshToken) { msg.textContent = "Sign out and in again, then try once more."; return; }
      copy(user.refreshToken, "Widget key");
    };
  }
  /* Sign-in with a password as well as Google: a Google account can add a password; a password account can change it */
  function passwordCard(user, U) {
    const form = document.getElementById("profileForm");
    if (!form || document.getElementById("passCard")) return;
    const h = document.createElement("h2");
    h.textContent = "Sign-in and password";
    const card = document.createElement("form");
    card.className = "card";
    card.id = "passCard";
    card.noValidate = true;
    form.after(h, card);
    const email = user.email || "";
    function draw(note) {
      const auth = U.getAuth(), u = auth.currentUser || user;
      const has = usesPassword(u), google = (u.providerData || []).some(p => p && p.providerId === "google.com");
      const ways = [google && "Google", has && "email and password"].filter(Boolean).join(" or ");
      card.innerHTML =
        "<p style=\"margin-top:0\">You sign in as <b></b>" + (ways ? " with " + ways : "") + ".</p>" +
        (has ? "<p class=\"hint\">Change the password you use with this email address. You need the current one.</p>"
             : "<p class=\"hint\">Choose a password to also sign in with this email address and a password, for example on a computer where you are not signed in to Google. Google sign-in keeps working too.</p>") +
        "<div class=\"grid\">" +
        (has ? "<div><label for=\"pwOld\">Current password</label><input id=\"pwOld\" type=\"password\" autocomplete=\"current-password\"></div>" : "") +
        "<input type=\"email\" autocomplete=\"username\" hidden id=\"pwUser\">" +
        "<div><label for=\"pwNew\">" + (has ? "New password" : "Choose a password") + "</label><input id=\"pwNew\" type=\"password\" autocomplete=\"new-password\" minlength=\"8\"></div>" +
        "<div><label for=\"pwAgain\">Type it again</label><input id=\"pwAgain\" type=\"password\" autocomplete=\"new-password\"></div></div>" +
        "<label style=\"display:flex;gap:8px;align-items:center;margin:0 0 10px;font-size:14px\"><input type=\"checkbox\" id=\"pwShow\" style=\"width:auto\"> Show passwords</label>" +
        "<div class=\"actions\"><button class=\"primary\" type=\"submit\" id=\"pwSave\">" + (has ? "Change password" : "Set password") + "</button><span id=\"pwMsg\" role=\"status\"></span></div>";
      card.querySelector("b").textContent = email;
      card.querySelector("#pwUser").value = email;
      card.querySelector("#pwShow").onchange = e => card.querySelectorAll("input[type=password],input[data-pw]").forEach(i => { i.dataset.pw = 1; i.type = e.target.checked ? "text" : "password"; });
      if (note) say(note[0], note[1]);
    }
    const say = (text, good) => { const m = card.querySelector("#pwMsg"); m.textContent = text; m.style.color = good ? "var(--ok)" : "var(--bad)"; m.style.fontWeight = "600"; };
    card.onsubmit = async ev => {
      ev.preventDefault();
      const auth = U.getAuth(), u = auth.currentUser;
      if (!u || !email) { say("Sign out and in again, then try once more."); return; }
      const has = usesPassword(u), val = id => (card.querySelector(id) || {}).value || "";
      const pass = val("#pwNew");
      if (pass.length < 8) { say("Choose a password of at least 8 characters."); return; }
      if (pass !== val("#pwAgain")) { say("The two passwords are not the same."); return; }
      if (has && !val("#pwOld")) { say("Enter your current password."); return; }
      const btn = card.querySelector("#pwSave");
      btn.disabled = true; say("Saving…", true);
      const google = async () => { const p = new U.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account", login_hint: email }); await U.reauthenticateWithPopup(u, p); };
      try {
        if (has) {
          await U.reauthenticateWithCredential(u, U.EmailAuthProvider.credential(email, val("#pwOld")));
          await U.updatePassword(u, pass);
          draw(["Password changed. Use it next time you sign in with " + email + ".", true]);
        } else {
          const cred = () => U.EmailAuthProvider.credential(email, pass);
          try { await U.linkWithCredential(u, cred()); }
          catch (error) {
            if (error && error.code === "auth/requires-recent-login") { say("Confirm it is you in the Google window…", true); await google(); await U.linkWithCredential(u, cred()); }
            else throw error;
          }
          await U.reload(u).catch(() => {});
          draw(["Password set. You can now sign in with " + email + " and this password, or with Google.", true]);
        }
      } catch (error) {
        const code = (error && error.code) || "";
        say(code === "auth/requires-recent-login" ? "For your safety, sign out, sign in again, and then change the password." :
            code === "auth/provider-already-linked" ? "This account already has a password. Reload the page to change it." :
            code === "auth/credential-already-in-use" || code === "auth/email-already-in-use" ? "Another account already uses this email address with a password. Sign in to that one, or use Forgot password on the sign-in page." :
            /wrong-password|invalid-credential|invalid-login-credentials/.test(code) ? "The current password is not right." :
            code === "auth/password-does-not-meet-requirements" ? "Choose a stronger password: longer, with letters and numbers." :
            authProblem(error) || "Cancelled. Nothing was changed.");
      } finally { const b = card.querySelector("#pwSave"); if (b) b.disabled = false; }
    };
    draw();
  }

  /* Monthly email of the whole logbook: a GitHub Actions schedule in this website's repository sends it */
  function emailCard(user) {
    const tab = document.getElementById("tab-data");
    if (!tab || document.getElementById("emailCard")) return;
    const m = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
    const repo = m ? "https://github.com/" + m[1] + "/" + location.hostname : "";
    const link = (path, text) => repo ? "<a href=\"" + repo + path + "\" target=\"_blank\" rel=\"noopener\">" + text + "</a>" : "<b>" + text + "</b>";
    const h = document.createElement("h2");
    h.textContent = "Monthly email of your logbook";
    const card = document.createElement("div");
    card.className = "card";
    card.id = "emailCard";
    card.innerHTML =
      "<p style=\"margin-top:0\">At midnight (Budapest time) on the 1st of every month, your whole logbook is emailed to <b></b> as a PDF: a summary page with your totals, the month's flights, aircraft and documents, then every logbook page laid out like the paper book (A4 landscape, ready to print). It is sent from a Gmail account by a schedule in this website's GitHub repository. Set it up once on a computer:</p>" +
      "<ol class=\"widgetSteps\">" +
      "<li>In the Google account that will send the email (it can be your own Gmail), turn on 2-Step Verification, then make an app password at <a href=\"https://myaccount.google.com/apppasswords\" target=\"_blank\" rel=\"noopener\">myaccount.google.com/apppasswords</a> (name it <b>Logbook</b>). Google shows a 16-letter password once; keep it for step 2.</li>" +
      "<li>Open " + link("/settings/secrets/actions", "the repository's Actions secrets") + " (Settings &gt; Secrets and variables &gt; Actions) and add three with <b>New repository secret</b>:" +
      "<br><b>LOGBOOK_KEY</b>: tap <b>Copy logbook key</b> below and paste it." +
      "<br><b>SMTP_USER</b>: the Gmail address that sends it." +
      "<br><b>SMTP_PASSWORD</b>: the app password from step 1." +
      "<br>To send it to another address than your account's, also add <b>MAIL_TO</b>.</li>" +
      "<li>To test it, open " + link("/actions/workflows/monthly-logbook-email.yml", "Monthly logbook email") + " under Actions and choose <b>Run workflow</b>. The email arrives within a few minutes.</li>" +
      "</ol>" +
      "<div class=\"actions\" style=\"display:flex;flex-wrap:wrap;gap:8px;align-items:center\"><button type=\"button\" id=\"copyMailKey\">Copy logbook key</button><span id=\"mailMsg\" role=\"status\"></span></div>" +
      "<p class=\"hint\">The logbook key is the same as the widget key. GitHub keeps secrets encrypted and never shows them again, and the schedule's public run log prints no addresses or entries. Only this account's logbook is sent.</p>";
    card.querySelector("p b").textContent = user.email || "your account's email address";
    tab.append(h, card);
    const msg = card.querySelector("#mailMsg");
    card.querySelector("#copyMailKey").onclick = () => {
      if (!user.refreshToken) { msg.textContent = "Sign out and in again, then try once more."; return; }
      try { navigator.clipboard.writeText(user.refreshToken).then(() => { msg.textContent = "Logbook key copied."; }, () => { msg.textContent = "Copying is blocked here. Use Copy widget key above instead."; }); }
      catch (e) { msg.textContent = "Copying is blocked here. Use Copy widget key above instead."; }
    };
  }
  /* --- the site's account list and messages ---
     Each account keeps a short card in directory/{uid}: email, name, photo, when it joined and was last active,
     how often it signed in and changed its logbook, and how many entries it has. Only the site's admin can read
     the cards (see the database rules); the logbook itself stays private. Messages the admin sends are in notices. */
  const MAIL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
  const TAB_NAMES = { dash: "Dashboard", log: "Logbook", ac: "Aircraft", map: "Map", wx: "Weather", docs: "Documents", totals: "Totals", data: "Pilot details" };
  function siteLink(s, user, bar, before) {
    const F = s.F, store = s.store, ok = typeof F.increment === "function" && typeof F.serverTimestamp === "function";
    if (!ok) return { changed() {}, counts() {} };
    const me = F.doc(store, "directory", user.uid);
    const day = () => new Date().toISOString().slice(0, 10);
    const put = data => F.setDoc(me, data, { merge: true }).catch(() => {});
    const card = { email: user.email || "", last: F.serverTimestamp(), verified: !!user.emailVerified, dev: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "phone" : "computer" };
    if (user.metadata && user.metadata.creationTime) card.created = new Date(user.metadata.creationTime).toISOString();
    if (user.photoURL && /^https:\/\//.test(user.photoURL)) card.gphoto = user.photoURL.slice(0, 500);
    if (user.displayName) card.name = user.displayName.slice(0, 80);
    let fresh = true;
    try { fresh = sessionStorage.getItem("lb-seen") !== user.uid; sessionStorage.setItem("lb-seen", user.uid); } catch (e) {}
    if (fresh) { card.signIns = F.increment(1); card.act = { [day()]: { s: F.increment(1) } }; }
    put(card).then(() => fresh && tidy());
    /* activity is kept for 120 days */
    async function tidy() {
      try {
        const snap = await F.getDoc(me), act = (snap.exists() && snap.data().act) || {}, cut = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10), gone = {};
        Object.keys(act).forEach(d => { if (d < cut) gone[d] = F.deleteField(); });
        if (Object.keys(gone).length) put({ act: gone });
      } catch (e) {}
    }
    /* logbook changes are counted and sent together, at most every 20 seconds */
    let pending = 0, timer = null;
    const flush = () => { clearTimeout(timer); timer = null; if (!pending) return; const n = pending; pending = 0; put({ changes: F.increment(n), lastChange: F.serverTimestamp(), last: F.serverTimestamp(), act: { [day()]: { c: F.increment(n) } } }); };
    addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
    /* entry counts, name and photo follow the logbook */
    let shown = "", countTimer = null;
    function counts(docs) {
      clearTimeout(countTimer);
      countTimer = setTimeout(async () => {
        let flights = 0, sims = 0, prof = {};
        docs.forEach(d => {
          const v = d.data() || {};
          if (d.id === "profile") prof = v;
          else if (/^m-/.test(d.id)) Object.values(v.entries || {}).forEach(e => { if (e && !e.del) { if (e.t === "s") sims++; else flights++; } });
        });
        const out = { flights, sims };
        const nm = String(prof.name || "").trim().slice(0, 80);
        if (nm) out.name = nm;
        out.photo = await thumb(prof.photo);
        const sig = JSON.stringify(out);
        if (sig !== shown) { shown = sig; put(out); }
      }, 2500);
    }
    function thumb(src) {
      return new Promise(done => {
        if (typeof src !== "string" || !/^data:image\/(png|jpe?g|webp);base64,/.test(src)) { done(""); return; }
        const im = new Image();
        im.onload = () => {
          try {
            const c = document.createElement("canvas"), n = 128, k = Math.max(n / im.width, n / im.height);
            c.width = c.height = n;
            c.getContext("2d").drawImage(im, (n - im.width * k) / 2, (n - im.height * k) / 2, im.width * k, im.height * k);
            done(c.toDataURL("image/jpeg", .78));
          } catch (e) { done(""); }
        };
        im.onerror = () => done("");
        im.src = src;
      });
    }
    messages(s, user, bar, before, put);
    adminCheck(s, bar, before);
    return { changed(n) { if (!(n > 0)) return; pending += n; if (!timer) timer = setTimeout(flush, 20000); }, counts };
  }
  async function adminCheck(s, bar, before) {
    const F = s.F;
    if (typeof F.getDocs !== "function") return;
    try { await F.getDocs(F.query(F.collection(s.store, "directory"), F.limit(1))); }
    catch (e) { return; }
    const a = document.createElement("a");
    a.className = "adminLink"; a.href = "admin.html"; a.textContent = "Site control";
    a.title = "Accounts, activity and messages";
    bar.insertBefore(a, before);
  }
  async function messages(s, user, bar, before, put) {
    const F = s.F;
    if (typeof F.getDocs !== "function") return;
    const col = F.collection(s.store, "notices");
    /* "seen" is kept both in directory/{uid} (so it syncs across devices) and in this browser's
       localStorage (so dismissing a message always sticks here, even on a stale cache or a write
       the database rules end up refusing - the cloud copy is the nice-to-have, this is the backstop). */
    const localKey = "lb-msgseen-" + user.uid;
    const localSeen = () => { try { return localStorage.getItem(localKey) || ""; } catch (e) { return ""; } };
    const setLocalSeen = v => { try { localStorage.setItem(localKey, v); } catch (e) {} };
    let list = [], seen = "";
    try {
      const [a, b, mine] = await Promise.all([
        F.getDocs(F.query(col, F.where("all", "==", true))),
        F.getDocs(F.query(col, F.where("to", "array-contains", user.uid))),
        F.getDoc(F.doc(s.store, "directory", user.uid))
      ]);
      const byId = {};
      [...a.docs, ...b.docs].forEach(d => { byId[d.id] = Object.assign({ id: d.id }, d.data()); });
      list = Object.values(byId).map(m => Object.assign(m, { ms: stamp(m.at) })).filter(m => m.title).sort((x, y) => y.ms - x.ms).slice(0, 40);
      const cloudSeen = (mine.exists() && mine.data().seen) || "";
      seen = cloudSeen > localSeen() ? cloudSeen : localSeen();
    } catch (e) { return; }
    if (!list.length) return;
    const unread = () => list.filter(m => new Date(m.ms).toISOString() > seen);
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "msgBtn";
    const paint = () => { const n = unread().length; btn.innerHTML = MAIL_ICON + "<span>Messages</span>" + (n ? "<b>" + n + "</b>" : ""); btn.title = n ? n + " new message" + (n === 1 ? "" : "s") + " from the site" : "Messages from the site"; };
    paint();
    bar.insertBefore(btn, before);
    const dlg = document.createElement("dialog");
    dlg.id = "siteMsgs";
    dlg.setAttribute("aria-label", "Messages from the site");
    document.body.appendChild(dlg);
    function markRead() { if (!unread().length) return; seen = new Date(list[0].ms).toISOString(); setLocalSeen(seen); put({ seen }); paint(); const t = document.getElementById("siteToast"); if (t) t.remove(); }
    function go(tab) { dlg.close(); const b = document.querySelector('[data-tab="' + tab + '"]'); if (b) { b.click(); scrollTo(0, 0); } }
    function open() {
      const fresh = new Set(unread().map(m => m.id));
      dlg.innerHTML = '<div class="hd"><h3>Messages from the site</h3><button type="button" class="x" aria-label="Close">&times;</button></div><div class="list"></div>';
      const box = dlg.querySelector(".list");
      list.forEach(m => {
        const el = document.createElement("div");
        el.className = "m" + (fresh.has(m.id) ? " new" : "");
        const b = document.createElement("b"); b.textContent = m.title;
        const t = document.createElement("time"); t.textContent = new Date(m.ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) + (fresh.has(m.id) ? " · new" : "");
        const p = document.createElement("p"); p.textContent = m.body || "";
        el.append(b, t, p);
        if (m.link && TAB_NAMES[m.link]) { const o = document.createElement("button"); o.type = "button"; o.textContent = "Open " + TAB_NAMES[m.link]; o.onclick = () => go(m.link); el.append(o); }
        box.append(el);
      });
      dlg.querySelector(".x").onclick = () => dlg.close();
      dlg.showModal();
      markRead();
    }
    btn.onclick = open;
    const first = unread()[0];
    if (first) {
      const t = document.createElement("div");
      t.id = "siteToast"; t.setAttribute("role", "status");
      t.innerHTML = '<div class="t"><span>New message</span><b></b></div><button type="button" class="open">Read</button><button type="button" class="x" aria-label="Dismiss">&times;</button>';
      t.querySelector("b").textContent = first.title + (unread().length > 1 ? " (+" + (unread().length - 1) + " more)" : "");
      t.querySelector(".open").onclick = open;
      t.querySelector(".x").onclick = () => { markRead(); t.remove(); };
      document.body.appendChild(t);
    }
  }
  const stamp = v => v && typeof v.toMillis === "function" ? v.toMillis() : typeof v === "number" ? v : Date.parse(v) || 0;
  const DL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>';

  const style = document.createElement("style");
  style.textContent = `
#gate{position:fixed;inset:0;z-index:100;overflow:auto;background:#0b1433;color:#fff;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#gate .photos{position:fixed;inset:0}
#gate .photos img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 2.2s ease}
#gate .photos img.on{opacity:1}
#gate .photos img:nth-child(2){object-position:50% 55%}#gate .photos img:nth-child(3){object-position:50% 50%}#gate .photos img:nth-child(4){object-position:50% 45%}#gate .photos img:nth-child(5){object-position:50% 40%}
@media (prefers-reduced-motion:reduce){#gate .photos img{transition:none}}
#gate .photos img:nth-child(1){object-position:62% 63%}
#gate .photos::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#08102acc 0%,#08102a88 34%,#08102a00 62%),linear-gradient(0deg,#08102a99,#08102a00 30%)}
#gate .wrap{position:relative;min-height:100%;box-sizing:border-box;display:flex;align-items:center;padding:28px 6vw 64px}
#gate .credit{position:absolute;left:0;right:0;bottom:16px;margin:0;text-align:center;font-size:13px;letter-spacing:.08em;color:#e6dcc0;text-shadow:0 1px 4px #000c}
#gate .card{width:100%;max-width:420px;padding:28px 28px 24px;border-radius:16px;background:#0b1230b8;border:1px solid #ffffff2e;box-shadow:0 20px 50px #0009;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
#gate h2{margin:0 0 4px;color:#d9bd78;text-transform:uppercase;letter-spacing:.16em;font-size:28px;line-height:1.15;font-weight:600}
#gate .sub{margin:0 0 16px;color:#c9d1f2;font-size:15px}
#gate p{overflow-wrap:anywhere}
#gate .tabs{display:flex;gap:4px;margin:0 0 14px;background:#ffffff14;border-radius:10px;padding:4px}
#gate .tabs button{flex:1;padding:8px;border:0;border-radius:7px;background:none;color:#c9d1f2;font:600 15px inherit;cursor:pointer}
#gate .tabs button[aria-selected=true]{background:#fff;color:#101c3d}
#gate label{display:block;font-size:13px;color:#c9d1f2;margin:10px 0 3px}
#gate input{width:100%;box-sizing:border-box;font:16px inherit;padding:10px 12px;border-radius:8px;border:1px solid #ffffff40;background:#ffffff14;color:#fff}
#gate input:focus{outline:2px solid #d9bd78;outline-offset:1px}
#gate .go{width:100%;margin-top:16px;padding:12px;font:600 16px inherit;border:0;border-radius:8px;background:#d9bd78;color:#101c3d;cursor:pointer}
#gate .go:disabled{opacity:.6;cursor:default}
#gate .alt{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:10px;padding:11px;font:600 15px inherit;border:0;border-radius:8px;background:#fff;color:#101c3d;cursor:pointer}
#gate .or{display:flex;align-items:center;gap:10px;margin:16px 0 0;color:#a9b3db;font-size:13px}
#gate .or::before,#gate .or::after{content:"";flex:1;height:1px;background:#ffffff30}
#gate .link{background:none;border:0;padding:0;color:#d9bd78;font:14px inherit;text-decoration:underline;cursor:pointer}
#gate .msg{margin:12px 0 0;font-size:14px;color:#ffd0c8}
#gate .msg.ok{color:#a8ecc9}
#gate .row{display:flex;justify-content:space-between;align-items:center;margin-top:10px}
#gate .small{font-size:13px;color:#a9b3db;margin:12px 0 0}
#gate [hidden]{display:none!important}
@media (max-aspect-ratio:1/1){#gate .photos{position:absolute;inset:0 0 auto 0;height:50vh}#gate .photos img:nth-child(1){object-position:42% 64%}#gate .photos::after{background:linear-gradient(180deg,#0b143300 55%,#0b1433 100%)}#gate .wrap{align-items:flex-start;justify-content:center;padding:40vh 16px 24px}#gate .card{background:#0b1230e6}}
/* logbook page: the sunset Cessna photo as a banner at the top, blended into the navy on the left */
body{background:#e4e8f3}
/* light mode: a soft-focus photo of the plane under the clouds behind the page, with a light frosted wash so text stays easy to read */
body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(180deg,#eef1f8b0 0%,#eef1f88c 45%,#eef1f84d 100%),url(data:image/jpeg;base64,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) center 55%/cover no-repeat}
@media (max-width:900px){body::before{background-position:0 0,center 0%}}
:root[data-theme=dark] body::before{display:none}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) body::before{display:none}}
:root[data-theme=dark] body{background:linear-gradient(180deg,#0d1532 0,#0a1023 340px) fixed}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) body{background:linear-gradient(180deg,#0d1532 0,#0a1023 340px) fixed}}
.cover{position:relative;overflow:hidden;background-color:#0d1838;background-image:linear-gradient(90deg,#0d1838 0%,#0d1838 43%,#0d1838c4 52%,#0d183866 66%,#0d183826 84%,#0d183814 100%),linear-gradient(0deg,#0d1838f2 0,#0d183899 22%,#0d183800 48%),url(hero-1.jpg),url(hero-1.jpg);background-size:auto,auto,58% auto,58% auto;background-position:0 0,0 0,right 0 top 62%,right 0 top 62%;background-repeat:no-repeat;box-shadow:0 10px 34px #0d183855}
:root[data-theme=dark] .cover{background-image:linear-gradient(90deg,#0d1838 0%,#0d1838 43%,#0d1838c4 52%,#0d183866 66%,#0d183826 84%,#0d183814 100%),linear-gradient(0deg,#0d1838f2 0,#0d183899 22%,#0d183800 48%),url(hero-1.jpg),url(hero-1.jpg);background-position:0 0,0 0,right 0 top 62%,right 0 top 62%}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .cover{background-image:linear-gradient(90deg,#0d1838 0%,#0d1838 43%,#0d1838c4 52%,#0d183866 66%,#0d183826 84%,#0d183814 100%),linear-gradient(0deg,#0d1838f2 0,#0d183899 22%,#0d183800 48%),url(hero-1.jpg),url(hero-1.jpg);background-position:0 0,0 0,right 0 top 62%,right 0 top 62%}}
@media (max-width:900px){.cover{background-size:auto,auto,cover,cover;background-position:0 0,0 0,center 40%,center 55%}.cover{background-image:linear-gradient(180deg,#0d1838b3 0,#0d1838d9 55%,#0d1838 100%),linear-gradient(0deg,#0d1838 0,#0d183800 30%),url(hero-1.jpg),url(hero-1.jpg)}}
@media (min-width:901px){.cover .in{padding-top:30px}.strip{margin-top:34px!important}}
.strip{background:#ffffff1f!important;border-radius:10px;overflow:hidden;border:1px solid #ffffff2e!important}
.strip div{background:#0b1230b3!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.strip b{text-shadow:0 1px 6px #0008}
/* Total time: the one gold cell, with a slow glint */
.strip div.tot{position:relative;overflow:hidden;background:linear-gradient(150deg,#d9bd7842,#d9bd7812 55%,#0b1230b3),#0b1230b3!important;box-shadow:inset 0 2px 0 #d9bd78,inset 0 0 22px #d9bd7821}
.strip div.tot span{color:#e9d29a;letter-spacing:.14em;text-transform:uppercase;font-size:12px}
.strip div.tot b{font-size:29px;line-height:1.2;color:#f6dfa4;text-shadow:0 0 14px #d9bd7873}
.strip div.tot::after{content:"";position:absolute;top:0;bottom:0;left:0;width:45%;pointer-events:none;background:linear-gradient(105deg,#0000 20%,#fff3cf2e 50%,#0000 80%);transform:translateX(-120%);animation:totGlint 7s ease-in-out 1.4s infinite}
@keyframes totGlint{0%{transform:translateX(-120%)}22%,100%{transform:translateX(260%)}}
@media (prefers-reduced-motion:reduce){.strip div.tot::after{display:none}}
@media (min-width:1120px){.strip{grid-template-columns:1.4fr repeat(7,1fr)}}
.installBtn{font-size:14px;color:#101c3d;background:#d9bd78;border:0;border-radius:99px;padding:6px 14px;display:flex;align-items:center;gap:7px;font-weight:600}
.installBtn:hover{background:#e6cd8f}
.installBtn svg{width:15px;height:15px}
#installHelp{max-width:440px;border:0;border-radius:14px;padding:22px 24px;background:#0b1230;color:#e6e9fb;box-shadow:0 20px 50px #0009;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#installHelp::backdrop{background:#050a1aa6}
#installHelp h3{margin:0 0 10px;color:#d9bd78;font-size:18px}
#installHelp ol{margin:0 0 14px;padding-left:20px}
#installHelp li{margin:4px 0}
#installHelp button{font:600 15px inherit;padding:9px 18px;border:0;border-radius:8px;background:#d9bd78;color:#101c3d;cursor:pointer}
#installHelp .close{background:#ffffff1f;color:#fff;margin-top:6px}
#installHelp .dl{display:flex;align-items:center;justify-content:center;gap:10px;margin:4px 0 14px;padding:13px 18px;border-radius:10px;background:#d9bd78;color:#101c3d;font-weight:700;font-size:16px;text-decoration:none}
#installHelp .dl:hover{background:#e6cd8f}
#installHelp .dl svg{width:20px;height:20px}
#installHelp .note{margin:0 0 10px;color:#b9c2e6;font-size:14px}
#installHelp details{margin:6px 0 14px;font-size:14px;color:#b9c2e6}
#installHelp summary{cursor:pointer;color:#d9bd78}
#installHelp details ol{margin:10px 0}
.widgetSteps{margin:0 0 12px;padding-left:22px}
.widgetSteps li{margin:4px 0}
#installHelp .alt2{background:#ffffff1f;color:#fff;font-size:14px;padding:7px 14px}
#gate .installLink{display:block;margin:14px auto 0;background:none;border:0;color:#d9bd78;font:14px inherit;text-decoration:underline;cursor:pointer}
/* page background: the Earth at night, graded to the site's navy and gold (photo: zelch, Pexels) */
body{background:#e4e8f3}
:root[data-theme=dark] body{background:#08102a}
body::before{display:block;content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:var(--nightwash,linear-gradient(180deg,#eef1f8d9 0,#eef1f8c7 50%,#eef1f8b8 100%)),var(--night) center 30%/cover no-repeat}
:root[data-theme=dark] body::before{display:block;--nightwash:linear-gradient(180deg,#08102ab3 0,#08102a4d 38%,#08102a26 70%,#08102a73 100%)}
:root{--night:url(bg-night.jpg)}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) body{background:#08102a}:root:not([data-theme=light]) body::before{display:block;--nightwash:linear-gradient(180deg,#08102ab3 0,#08102a4d 38%,#08102a26 70%,#08102a73 100%)}}
/* top banner: the Milky Way (photo: yoka, Pexels), graded to the site's navy, darker on the left behind the title */
.cover,:root[data-theme=dark] .cover{background-color:#08102a;background-image:var(--skyfade),url(cover-sky.jpg)!important;background-size:auto,auto,cover!important;background-position:0 0,0 0,center 50%!important;background-repeat:no-repeat!important}
.cover{--skyfade:linear-gradient(90deg,#08102ae6 0,#08102aad 28%,#08102a59 58%,#08102a33 100%),linear-gradient(0deg,#08102a99 0,#08102a00 35%)}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .cover{background-image:var(--skyfade),url(cover-sky.jpg)!important}}
@media (max-width:900px){.cover{--skyfade:linear-gradient(180deg,#08102a99 0,#08102ac0 60%,#08102a 100%),linear-gradient(#0000,#0000)}}
/* frosted glass over the banner: softens the grain in the photo; text and buttons sit above it and stay sharp */
.cover{position:relative;isolation:isolate}
.cover::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(160deg,#ffffff14,#ffffff05 45%,#ffffff0a);box-shadow:inset 0 -1px 0 #ffffff2e;-webkit-backdrop-filter:blur(5px) saturate(1.2);backdrop-filter:blur(5px) saturate(1.2)}
#account{text-shadow:0 1px 4px #000a;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end;max-width:1840px;margin:0 auto;padding:8px 16px 0;font-size:13px;color:#c9d1f2}
#account button{font-size:13px;padding:4px 10px;background:none;color:#fff;border-color:#ffffff55}
#account a.adminLink{font-size:13px;padding:4px 10px;border:1px solid #d9bd78aa;border-radius:6px;color:#f0d79a;text-decoration:none}
#account a.adminLink:hover{background:#d9bd7826}
#account .msgBtn{display:inline-flex;align-items:center;gap:6px}#account .msgBtn svg{width:14px;height:14px}
#account .msgBtn b{min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#d9bd78;color:#101c3d;font-size:11px;line-height:18px;text-align:center}
#gate .privacy{margin:14px 0 0;font-size:12px;color:#aeb6da;text-align:center}
#siteMsgs{max-width:460px;width:calc(100% - 24px);border:1px solid #ffffff2e;border-radius:16px;padding:0;background:#0b1230;color:#e6e9fb;box-shadow:0 20px 50px #0009;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#siteMsgs::backdrop{background:#050a1aa6}
#siteMsgs .hd{display:flex;align-items:center;justify-content:space-between;padding:16px 18px 8px}#siteMsgs h3{margin:0;color:#d9bd78;font-size:17px;letter-spacing:.04em}
#siteMsgs .x{background:none;border:0;color:#dfe5ff;font-size:22px;line-height:1;width:32px;height:32px;border-radius:8px;cursor:pointer}#siteMsgs .x:hover{background:#ffffff14}
#siteMsgs .list{max-height:min(60vh,520px);overflow:auto;padding:0 18px 16px}
#siteMsgs .m{padding:12px 14px;border-radius:12px;background:#ffffff0a;border:1px solid #ffffff14;margin-top:10px}#siteMsgs .m.new{border-color:#d9bd7899;background:#d9bd7814}
#siteMsgs .m b{display:block;color:#fff}#siteMsgs .m time{display:block;font-size:12px;color:#9fa9cf;margin:2px 0 6px}#siteMsgs .m p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;color:#dfe3fa}
#siteMsgs .m button{margin-top:10px;padding:6px 14px;border:0;border-radius:8px;background:#d9bd78;color:#101c3d;font-weight:600;cursor:pointer}
#siteMsgs .none{color:#9fa9cf;margin:6px 0 4px}
#siteToast{position:fixed;z-index:90;right:16px;bottom:16px;max-width:min(380px,calc(100% - 32px));padding:14px 16px;border-radius:14px;background:#0b1230f2;border:1px solid #d9bd7880;color:#e6e9fb;box-shadow:0 14px 34px #0008;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;display:flex;gap:12px;align-items:flex-start}
#siteToast .t{flex:1;min-width:0}#siteToast .t span{display:block;font-size:12px;color:#d9bd78;letter-spacing:.06em;text-transform:uppercase}#siteToast .t b{display:block;overflow-wrap:anywhere}
#siteToast button{border:0;border-radius:8px;cursor:pointer;font:inherit}#siteToast .open{background:#d9bd78;color:#101c3d;font-weight:600;padding:6px 12px}#siteToast .x{background:none;color:#dfe5ff;font-size:20px;line-height:1;padding:2px 6px}
/* ===== Log the Sky front page (shown while signed out) ===== */
#gate{background:radial-gradient(1100px 620px at 85% -8%,#1b2c5a66,#0000 70%),radial-gradient(900px 500px at -10% 40%,#16244d55,#0000 70%),#070d22;scroll-behavior:smooth;font-family:Jost,"Century Gothic",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
@media (prefers-reduced-motion:reduce){#gate{scroll-behavior:auto}}
#gate .lnav{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:18px;padding:14px 5vw;transition:background .3s,box-shadow .3s}
#gate .lnav.solid{background:#070d22e6;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 1px 0 #ffffff14}
#gate .brand{display:flex;align-items:center;gap:11px;background:none;border:0;padding:0;color:#fff;cursor:pointer}
#gate .brand svg{width:40px;height:40px;flex:none}
#gate .brand .bwrap{display:flex;flex-direction:column;align-items:flex-start;gap:1px}#gate .brand .btxt{font:400 23px/1 Cardo,Georgia,"Times New Roman",serif;letter-spacing:.14em;text-transform:uppercase;color:#f4efe3;white-space:nowrap}#gate .brand .bby{font:italic 400 11px/1.2 Cardo,Georgia,"Times New Roman",serif;letter-spacing:.03em;color:#d9bd78b3;white-space:nowrap}
#gate .brand:hover .btxt{color:#fff}
#gate .lnav nav{display:flex;gap:2px;margin-left:auto}
#gate .lnav nav button{background:none;border:0;color:#c9d1f2;font:500 15px Jost,system-ui,sans-serif;padding:8px 13px;border-radius:9px;cursor:pointer}
#gate .lnav nav button:hover{color:#fff;background:#ffffff12}
#gate .navIn{margin-left:6px;font:600 15px Jost,system-ui,sans-serif;padding:9px 20px;border-radius:99px;border:1px solid #d9bd78;background:none;color:#f0d79a;cursor:pointer;white-space:nowrap}
#gate .navIn:hover{background:#d9bd78;color:#101c3d}
#gate .ltsPath{stroke-dashoffset:60;animation:ltsDraw 2.4s .3s ease-out forwards}
@keyframes ltsDraw{to{stroke-dashoffset:0}}
#gate .hero{position:relative;display:flex;align-items:center;min-height:calc(100vh - 68px);box-sizing:border-box;padding:40px 5vw 96px;overflow:hidden}
#gate .eyebrow{display:block;font:500 13px Jost,system-ui,sans-serif;letter-spacing:.22em;text-transform:uppercase;color:#d9bd78}
#gate .heroText h1{font:400 clamp(38px,4.5vw,62px)/1.1 Cardo,Georgia,"Times New Roman",serif;letter-spacing:.004em;margin:0 0 20px;color:#fff}
#gate .heroText h1 em{font-style:normal;color:#e3c47e}
#gate .lead{font-size:clamp(16px,1.2vw,18px);line-height:1.7;color:#aeb6da;max-width:31em;margin:0}
#gate .ctas{display:flex;flex-wrap:wrap;align-items:center;gap:16px;margin:28px 0 0}
#gate .cta{font:600 16px Jost,system-ui,sans-serif;padding:14px 28px;border-radius:99px;border:0;background:linear-gradient(180deg,#f3dda4,#d9bd78);color:#101c3d;cursor:pointer;box-shadow:0 10px 28px #d9bd783d;transition:transform .2s,box-shadow .2s}
#gate .cta:hover{transform:translateY(-2px);box-shadow:0 14px 34px #d9bd7855}
#gate .cta.ghost{background:#ffffff12;color:#fff;border:1px solid #ffffff38;box-shadow:none}
#gate .cta.ghost:hover{background:#ffffff1f}
#gate .hero>.photos{position:absolute;inset:0;height:auto;border-radius:0;overflow:hidden}
#gate .hero>.photos img{object-position:62% 42%}
#gate .hero>.photos img:nth-child(2){object-position:58% 55%}#gate .hero>.photos img:nth-child(3){object-position:50% 50%}#gate .hero>.photos img:nth-child(4){object-position:50% 45%}#gate .hero>.photos img:nth-child(5){object-position:50% 40%}
#gate .hero>.photos img.on{animation:ltsZoom 14s ease-out both}
@keyframes ltsZoom{from{transform:scale(1.09)}to{transform:scale(1)}}
#gate .hero>.photos::after{background:linear-gradient(96deg,#060b1cf7 26%,#070d22e0 46%,#070d2270 78%,#070d2259 100%)}
#gate .heroText{position:relative;z-index:2;max-width:620px;width:100%}
#gate .hstrip{position:absolute;left:0;right:0;bottom:0;z-index:2;display:flex;flex-wrap:wrap;gap:10px 34px;margin:0;padding:16px 5vw;border-top:1px solid #ffffff14;background:#070d2259;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
#gate .hstrip span{font:500 10.5px Jost,system-ui,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#8d96bf}
#gate .hstrip span.hi{color:#e3c47e}
#gate .authwrap{position:fixed;inset:0;z-index:40;display:grid;place-items:center;padding:20px;overflow:auto;background:#04081ac4;-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px);animation:ltsFade .2s ease}
@keyframes ltsFade{from{opacity:0}to{opacity:1}}
#gate .authwrap .wrap{position:relative;width:min(420px,100%);min-height:0;display:block;padding:0;margin:0}
#gate .authwrap .card{max-width:none;background:#0b1230f7;box-shadow:0 40px 110px #000d;animation:ltsRise .26s cubic-bezier(.2,.8,.3,1)}
@keyframes ltsRise{from{transform:translateY(14px);opacity:0}to{transform:none;opacity:1}}
#gate .authx{position:absolute;top:10px;right:12px;width:34px;height:34px;border:0;border-radius:50%;background:#ffffff0f;color:#dfe5ff;font:300 24px/1 Jost,system-ui,sans-serif;cursor:pointer;padding:0;box-shadow:none}
#gate .authx:hover{background:#ffffff1f;color:#fff}
@media (prefers-reduced-motion:reduce){#gate .authwrap,#gate .authwrap .card{animation:none}}
#gate .card h2{font-family:Jost,"Century Gothic",system-ui,sans-serif}
#gate .lsec{position:relative;max-width:1240px;margin:0 auto;padding:96px 5vw}
#gate .st{font:400 clamp(29px,3vw,42px)/1.18 Cardo,Georgia,"Times New Roman",serif;color:#fff;margin:12px 0 14px;text-align:center;letter-spacing:.008em}
#gate .lsec>.eyebrow{text-align:center}
#gate .sl{color:#aeb6da;text-align:center;max-width:40em;margin:0 auto 46px;font-size:17px;line-height:1.6}
#gate .fgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
#gate .feat{padding:26px 24px;border-radius:20px;background:linear-gradient(180deg,#121d40d9,#0b1230d9);border:1px solid #ffffff17;transition:transform .3s,border-color .3s,box-shadow .3s}
#gate .feat:hover{transform:translateY(-4px);border-color:#d9bd7866;box-shadow:0 18px 40px #0007}
#gate .feat .ic{display:grid;place-items:center;width:48px;height:48px;border-radius:14px;background:#d9bd781f;color:#f0d79a}
#gate .feat svg{width:25px;height:25px}
#gate .feat h3{font:600 19px Jost,system-ui,sans-serif;margin:16px 0 6px;color:#fff}
#gate .feat p{margin:0;color:#aeb6da;font-size:15px;line-height:1.55}
#gate .story{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:6vw;align-items:center}
#gate .story .pic{position:relative;border-radius:28px;overflow:hidden;aspect-ratio:4/5;box-shadow:0 30px 70px #000a,0 0 0 1px #ffffff17}
#gate .story .pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 42%}
#gate .story .st,#gate .story .eyebrow{text-align:left}
#gate .steps{list-style:none;padding:0;margin:26px 0 0;display:grid;gap:14px}
#gate .steps li{display:grid;grid-template-columns:44px 1fr;gap:14px;align-items:start;padding:16px 18px;border-radius:16px;background:#ffffff08;border:1px solid #ffffff12}
#gate .steps b{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#d9bd78;color:#101c3d;font:600 17px Jost,system-ui,sans-serif}
#gate .steps h3{margin:2px 0 4px;font:600 17px Jost,system-ui,sans-serif;color:#fff}
#gate .steps p{margin:0;color:#aeb6da;font-size:15px;line-height:1.5}
#gate .plans{display:grid;grid-template-columns:repeat(2,minmax(0,380px));justify-content:center;gap:22px;align-items:stretch}
#gate .plan{position:relative;display:flex;flex-direction:column;padding:32px 30px 30px;border-radius:24px;background:#0b1230e6;border:1px solid #ffffff1f}
#gate .plan.pro{border-color:#d9bd78;background:linear-gradient(180deg,#1b2a57,#0b1230 70%);box-shadow:0 24px 70px #d9bd7824}
#gate .plan .tag{position:absolute;top:-14px;left:50%;transform:translateX(-50%);background:#d9bd78;color:#101c3d;font:600 12px Jost,system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;padding:6px 14px;border-radius:99px;white-space:nowrap}
#gate .plan h3{font:400 23px Cardo,Georgia,serif;letter-spacing:.04em;margin:0;color:#fff}
#gate .plan .who{margin:4px 0 0;color:#aeb6da;font-size:15px}
#gate .price{display:flex;align-items:baseline;gap:8px;font:400 52px/1 Cardo,Georgia,serif;color:#fff;margin:20px 0 2px}
#gate .price small{font-size:16px;color:#aeb6da;font-weight:500}
#gate .plan ul{list-style:none;padding:0;margin:20px 0 26px;flex:1}
#gate .plan li{position:relative;padding:7px 0 7px 28px;color:#d6dcf5;font-size:15px;line-height:1.45}
#gate .plan li::before{content:"";position:absolute;left:3px;top:13px;width:11px;height:6px;border-left:2px solid #62d6a2;border-bottom:2px solid #62d6a2;transform:rotate(-45deg)}
#gate .plan .cta{width:100%}
#gate .pnote{text-align:center;color:#aeb6da;font-size:15px;margin:26px auto 0;max-width:38em;line-height:1.55}
#gate .faq{max-width:780px;margin:0 auto}
#gate .faq details{border-bottom:1px solid #ffffff1a}
#gate .faq summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:20px 0;font:400 19px Cardo,Georgia,serif;letter-spacing:.01em;color:#fff}
#gate .faq summary::-webkit-details-marker{display:none}
#gate .faq summary::after{content:"+";flex:none;color:#d9bd78;font-size:26px;line-height:1;transition:transform .25s}
#gate .faq details[open] summary::after{transform:rotate(45deg)}
#gate .faq details p{margin:-4px 0 20px;color:#aeb6da;font-size:16px;line-height:1.6}
#gate .final{text-align:center;padding-top:40px}
#gate .final .ctas{justify-content:center}
#gate .lfoot{display:flex;flex-wrap:wrap;gap:14px 28px;align-items:center;justify-content:space-between;max-width:1240px;margin:0 auto;padding:30px 5vw 44px;border-top:1px solid #ffffff14;color:#8f99c2;font-size:14px}#gate .lfoot .legalnav{display:flex;gap:16px;flex-wrap:wrap}#gate .lfoot .legalnav a{color:#8f99c2;text-decoration:none}#gate .lfoot .legalnav a:hover{color:#dfe5ff}
#gate .lfoot .brand svg{width:30px;height:30px}#gate .lfoot .brand span{font-size:15px}
#gate .lfoot nav{display:flex;flex-wrap:wrap;gap:4px 18px}
#gate .lfoot nav button{background:none;border:0;padding:0;color:#aeb6da;font:14px Jost,system-ui,sans-serif;cursor:pointer}
#gate .lfoot nav button:hover{color:#f0d79a}
#gate .rv{opacity:0;transform:translateY(26px);transition:opacity .8s ease,transform .8s ease}
#gate .rv.in{opacity:1;transform:none}
#gate .fgrid .rv:nth-child(3n+2){transition-delay:.08s}#gate .fgrid .rv:nth-child(3n){transition-delay:.16s}
@media (prefers-reduced-motion:reduce){#gate .rv{opacity:1;transform:none;transition:none}#gate .hero>.photos img.on{animation:none}#gate .ltsPath{animation:none;stroke-dashoffset:0}}
#gate .credit{display:none}
#gate .heroText h1,#gate .st,#gate .feat h3,#gate .steps h3,#gate .plan h3{text-transform:none}
#gate .st{letter-spacing:.008em}
#gate .lnav nav,#gate .lfoot nav{border:0;background:none;box-shadow:none;padding:0;position:static;margin-top:0}
#gate .lnav nav{margin-left:auto}
#gate .lsec,#gate .hero{scroll-margin-top:76px}
#gate .lockup{display:inline-block;text-align:center;margin:0 0 30px}
#gate .mark{width:212px;margin:0 auto 11px}
#gate .mark svg{display:block;width:100%;height:auto}
#gate .kick{margin:0;font:400 12.5px/1.95 Cardo,Georgia,"Times New Roman",serif;letter-spacing:.26em;text-transform:uppercase;color:#f4efe3}

#gate .quiet{background:none;border:0;border-bottom:1px solid #ffffff33;border-radius:0;padding:10px 3px;margin:0;color:#dfe5ff;font:500 15px Jost,system-ui,sans-serif;cursor:pointer;box-shadow:none;text-transform:none;letter-spacing:0;transition:color .2s,border-color .2s}
#gate .quiet:hover{color:#f0d79a;border-color:#d9bd78}
#gate .fndr{display:grid;grid-template-columns:minmax(0,.62fr) minmax(0,1fr);gap:clamp(28px,5vw,70px);align-items:center;max-width:1000px;margin:0 auto}
#gate .fpic{position:relative;margin:0;border-radius:24px;overflow:hidden;aspect-ratio:4/5;background:linear-gradient(170deg,#16254f,#0a1230);border:1px solid #ffffff1a;box-shadow:0 30px 70px #0009;display:grid;place-items:center}
#gate .fpic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 30%}
#gate .fpic.none img{display:none}
#gate .fini{font:400 54px Cardo,Georgia,serif;letter-spacing:.14em;color:#d9bd7866}
#gate .fpic:not(.none) .fini{display:none}
#gate .ftxt .eyebrow,#gate .ftxt .st{text-align:left}
#gate .ftxt .st{margin:10px 0 18px}
#gate .ftxt p{margin:0 0 16px;color:#aeb6da;font-size:16px;line-height:1.75;max-width:34em}
#gate .sig{margin:26px 0 0!important;font:400 19px Cardo,Georgia,serif;letter-spacing:.06em;color:#f4efe3;display:flex;flex-direction:column;gap:5px}
#gate .sig span{font:500 11px Jost,system-ui,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#d9bd78}
#gate .lhang{max-width:1080px;margin:0 auto}
#gate .lhbox{position:relative;border-radius:22px;overflow:hidden;background:radial-gradient(120% 120% at 50% 15%,#16254f,#070d22 70%);border:1px solid #ffffff1c;box-shadow:0 36px 80px #000a}
#gate .lhbox canvas{display:block;width:100%;height:min(62vh,520px);touch-action:pan-y;cursor:grab}
#gate .lhbox.grab canvas{cursor:grabbing}
#gate .lhcap{position:absolute;left:0;right:0;bottom:0;margin:0;display:flex;flex-direction:column;gap:2px;padding:46px 26px 22px;background:linear-gradient(0deg,#070d22e6,#070d2200);pointer-events:none}
#gate .lhcap b{font:400 26px Cardo,Georgia,serif;letter-spacing:.04em;color:#fff}
#gate .lhcap span{font:500 12px Jost,system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#d9bd78}
#gate .lhwait,#gate .lhoff{position:absolute;inset:auto 0 46%;margin:0;text-align:center;color:#aeb6da;font-size:15px;pointer-events:none}
#gate .lhoff{inset:auto 10% 46%;line-height:1.5}
#gate .lhhint{position:absolute;top:16px;right:18px;margin:0;font:500 11px Jost,system-ui,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#ffffff6e;pointer-events:none}
#gate .lhpick{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:18px 0 0;border:0;background:none;box-shadow:none;padding:0;position:static}
#gate .lhpick button{appearance:none;display:flex;flex-direction:column;align-items:flex-start;gap:2px;margin:0;border:1px solid #ffffff1f;background:#0b1230b3;border-radius:14px;padding:10px 18px;cursor:pointer;box-shadow:none;text-transform:none;transition:border-color .25s,background .25s}
#gate .lhpick button b{font:500 15px Jost,system-ui,sans-serif;color:#dfe5ff}
#gate .lhpick button i{font:400 11px Jost,system-ui,sans-serif;font-style:normal;letter-spacing:.1em;text-transform:uppercase;color:#8d96bf}
#gate .lhpick button:hover{border-color:#d9bd7866}
#gate .lhpick button[aria-selected="true"]{background:linear-gradient(180deg,#f0d79a,#d2b46e);border-color:transparent}
#gate .lhpick button[aria-selected="true"] b{color:#141a33;font-weight:600}
#gate .lhpick button[aria-selected="true"] i{color:#3c3a2c}
#gate .lhpick button:focus-visible{outline:2px solid #f0d79a;outline-offset:3px}
#gate .lhnote{max-width:46em;margin:24px auto 0;text-align:center;color:#8d96bf;font-size:14px;line-height:1.6}
#gate .tour{max-width:1080px;margin:0 auto}
#gate .ttabs{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin:0 0 22px;border:0;background:none;box-shadow:none;padding:0;position:static}
#gate .ttabs button{appearance:none;border:1px solid #ffffff1f;background:#0b1230b3;color:#c9cfea;font:500 15px Jost,system-ui,sans-serif;padding:10px 20px;border-radius:999px;cursor:pointer;text-transform:none;letter-spacing:.01em;transition:background .25s,color .25s,border-color .25s;box-shadow:none;margin:0}
#gate .ttabs button:hover{border-color:#d9bd7866;color:#fff}
#gate .ttabs button[aria-selected="true"]{background:linear-gradient(180deg,#f0d79a,#d2b46e);color:#141a33;border-color:transparent;font-weight:600}
#gate .ttabs button:focus-visible{outline:2px solid #f0d79a;outline-offset:3px}
#gate .tframe{border-radius:20px;overflow:hidden;background:#070c22;border:1px solid #ffffff1c;box-shadow:0 40px 90px #000c,0 0 0 1px #00000040,0 0 80px #d9bd7812}
#gate .tbar{display:flex;align-items:center;gap:8px;padding:11px 16px;background:#0d1533;border-bottom:1px solid #ffffff12}
#gate .tbar i{width:12px;height:12px;border-radius:50%;box-shadow:inset 0 0 0 .5px #00000055}
#gate .tbar i:nth-child(1){background:#ff5f57}
#gate .tbar i:nth-child(2){background:#febc2e}
#gate .tbar i:nth-child(3){background:#28c840}
#gate .tbar span{margin:0 auto;transform:translateX(-30px);font:12px ui-monospace,Menlo,monospace;color:#8d96bf;background:#ffffff0d;padding:4px 16px;border-radius:999px}
#gate .tview{display:grid}
#gate .tpane{grid-area:1/1;margin:0;opacity:0;visibility:hidden;transition:opacity .6s ease,visibility 0s linear .6s}
#gate .tpane.on{opacity:1;visibility:visible;transition:opacity .6s ease}
#gate .tshot{aspect-ratio:16/10;overflow:hidden;background:#070c22}
#gate .tshot img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 0}
#gate .tshot.paper{background:#e9ecf6}
#gate .tshot.paper img{object-fit:cover;object-position:0 50%}
#gate .tpane figcaption{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 14px;padding:18px 22px 20px;background:#0d1533;border-top:1px solid #ffffff12}
#gate .tpane figcaption b{font:600 18px Jost,system-ui,sans-serif;color:#fff}
#gate .tpane figcaption span{color:#aeb6da;font-size:15px;line-height:1.5;flex:1 1 380px}
#gate .fshow{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;margin:0 0 40px;align-items:start}
#gate .fshot{margin:0;border-radius:18px;overflow:hidden;background:#070c22;border:1px solid #ffffff1c;box-shadow:0 30px 70px #000a,0 0 0 1px #00000040,0 0 60px #d9bd7812}
#gate .fshot .tbar{padding:10px 14px}
#gate .fshot .tbar span{transform:translateX(-27px)}
#gate .fview{overflow:hidden;background:#070c22}
#gate .fview img{display:block;width:100%;height:auto;image-rendering:auto}
#gate .fview.paper{background:#e9ecf6}
#gate .fshot figcaption{display:flex;flex-direction:column;gap:6px;padding:16px 20px 18px;background:#0d1533;border-top:1px solid #ffffff12}
#gate .fshot figcaption b{font:600 17px Jost,system-ui,sans-serif;color:#fff}
#gate .fshot figcaption span{color:#aeb6da;font-size:14.5px;line-height:1.55}
@media (max-width:860px){#gate .fshow{grid-template-columns:1fr;gap:18px}}
#gate .feat h3{font-weight:600}
#gate .feat strong{color:#f0d79a;font-weight:600}
#gate .tnote{text-align:center;color:#8d96bf;font-size:14px;margin:18px 0 0}
#gate .tnote button{background:none;border:0;padding:0;margin-left:6px;color:#f0d79a;font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
@media (prefers-reduced-motion:reduce){#gate .tpane,#gate .tpane.on{transition:none}}
@media (max-width:1100px){#gate .fgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:960px){
#gate .lnav{padding:12px 16px;gap:10px}#gate .lnav nav{display:none}#gate .navIn{margin-left:auto;padding:8px 16px}
#gate .brand svg{width:34px;height:34px}#gate .brand span{font-size:16px;letter-spacing:.2em}
#gate .hero{display:block;min-height:0;padding:30px 18px 90px}
#gate .heroText{padding:0}
#gate .heroText h1{font-size:clamp(32px,8.4vw,44px)}#gate .mark{width:176px}#gate .lockup{margin-bottom:24px}#gate .kick{font-size:11.5px;letter-spacing:.2em}
#gate .hero>.photos::after{background:linear-gradient(170deg,#060b1ccc 0,#070d22e6 38%,#070d22f2 100%)}
#gate .hero>.photos img{object-position:62% 30%}
#gate .hstrip{gap:6px 20px;padding:12px 18px}#gate .hstrip span{font-size:9.5px;letter-spacing:.16em}
#gate .lsec{padding:64px 18px}
#gate .story{grid-template-columns:1fr;gap:28px}#gate .story .pic{aspect-ratio:4/3}
#gate .fndr{grid-template-columns:1fr;gap:26px}#gate .fpic{aspect-ratio:3/2;max-width:420px}
#gate .plans{grid-template-columns:minmax(0,1fr)}
#gate .lfoot{padding:26px 18px 36px}
}
@media (max-width:960px){#gate .lockup svg{width:min(260px,70%)}#gate .lhbox canvas{height:min(48vh,380px)}#gate .lhcap{padding:34px 18px 16px}#gate .lhcap b{font-size:21px}}
@media (max-width:600px){#gate .lhpick{gap:6px}#gate .lhpick button{padding:8px 13px}#gate .lhpick button b{font-size:14px}#gate .lockup .under{letter-spacing:.14em}#gate .fgrid{grid-template-columns:minmax(0,1fr)}#gate .ttabs{gap:6px}#gate .ttabs button{padding:8px 14px;font-size:14px}#gate .tframe{border-radius:14px}#gate .tbar{padding:8px 12px}#gate .tbar span{display:none}#gate .tpane figcaption{padding:14px 16px 16px}#gate .tpane figcaption b{font-size:16px}#gate .tpane figcaption span{font-size:14px}#gate .lnav .brand .btxt{font-size:14px;letter-spacing:.16em}#gate .lnav .brand .bby{font-size:9px}#gate .eyebrow{letter-spacing:.16em}}
`;
  document.head.appendChild(style);

  const G_ICON = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.2 5.6c4.2-3.9 7.1-9.6 7.1-16.9z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.6-4.1-13.5-9.7l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>';
  /* the Log the Sky mark: pilot wings around an attitude indicator (night sky over a dark ground) */
  const CREST = k => `<svg viewBox="0 0 300 108" aria-hidden="true"><path d="M124.2 40.8 C92.07 39.6 66.06 24.3 47.7 22.2 C63.0 26.1 93.6 43.95 124.2 43.35 Z" fill="#d4b97c"/><path d="M124.2 44.55 C95.6 43.35 72.44 30.75 56.1 28.65 C69.72 32.55 96.96 47.7 124.2 47.1 Z" fill="#d4b97c"/><path d="M124.2 48.3 C99.13 47.1 78.83 37.2 64.5 35.1 C76.44 39.0 100.32 51.45 124.2 50.85 Z" fill="#d4b97c"/><path d="M124.2 52.05 C102.65 50.85 85.21 43.65 72.9 41.55 C83.16 45.45 103.68 55.2 124.2 54.6 Z" fill="#d4b97c"/><path d="M124.2 55.8 C106.18 54.6 91.6 50.1 81.3 48.0 C89.88 51.9 107.04 58.95 124.2 58.35 Z" fill="#d4b97c"/><path d="M124.2 59.55 C109.71 58.35 97.98 56.55 89.7 54.45 C96.6 58.35 110.4 62.7 124.2 62.1 Z" fill="#d4b97c"/><path d="M124.2 63.3 C113.24 62.1 104.36 63.0 98.1 60.9 C103.32 64.8 113.76 66.45 124.2 65.85 Z" fill="#d4b97c"/><path d="M175.8 40.8 C207.93 39.6 233.94 24.3 252.3 22.2 C237.0 26.1 206.4 43.95 175.8 43.35 Z" fill="#d4b97c"/><path d="M175.8 44.55 C204.4 43.35 227.56 30.75 243.9 28.65 C230.28 32.55 203.04 47.7 175.8 47.1 Z" fill="#d4b97c"/><path d="M175.8 48.3 C200.87 47.1 221.17 37.2 235.5 35.1 C223.56 39.0 199.68 51.45 175.8 50.85 Z" fill="#d4b97c"/><path d="M175.8 52.05 C197.35 50.85 214.79 43.65 227.1 41.55 C216.84 45.45 196.32 55.2 175.8 54.6 Z" fill="#d4b97c"/><path d="M175.8 55.8 C193.82 54.6 208.4 50.1 218.7 48.0 C210.12 51.9 192.96 58.95 175.8 58.35 Z" fill="#d4b97c"/><path d="M175.8 59.55 C190.29 58.35 202.02 56.55 210.3 54.45 C203.4 58.35 189.6 62.7 175.8 62.1 Z" fill="#d4b97c"/><path d="M175.8 63.3 C186.76 62.1 195.64 63.0 201.9 60.9 C196.68 64.8 186.24 66.45 175.8 65.85 Z" fill="#d4b97c"/><defs><linearGradient id="sk${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1638"/><stop offset=".6" stop-color="#1a2d62"/><stop offset=".62" stop-color="#0a1129"/><stop offset="1" stop-color="#070c1f"/></linearGradient><clipPath id="cp${k}"><circle cx="150" cy="54" r="24.0"/></clipPath></defs><circle cx="150" cy="54" r="30" fill="#0a1330"/><g clip-path="url(#cp${k})"><g transform="rotate(-7 150 61.2)"><rect x="90" y="-6" width="120" height="67.2" fill="#132457"/><rect x="90" y="61.2" width="120" height="60" fill="#080e24"/></g><g transform="rotate(-7 150 61.2)"><line x1="90" y1="61.2" x2="210" y2="61.2" stroke="#d4b97c" stroke-width="1.2"/><line x1="90" y1="65.1" x2="210" y2="65.1" stroke="#d4b97c" stroke-opacity="0.5" stroke-width="0.52"/><line x1="90" y1="68.7" x2="210" y2="68.7" stroke="#d4b97c" stroke-opacity="0.3" stroke-width="0.52"/><line x1="90" y1="72.3" x2="210" y2="72.3" stroke="#d4b97c" stroke-opacity="0.16" stroke-width="0.52"/></g><circle cx="139.2" cy="42.6" r="0.9" fill="#e9d6a6"/><circle cx="159.0" cy="40.8" r="0.72" fill="#e9d6a6"/><circle cx="148.8" cy="36.6" r="0.6" fill="#e9d6a6"/><circle cx="164.4" cy="50.4" r="0.48" fill="#e9d6a6"/></g><circle cx="150" cy="54" r="30" fill="none" stroke="#d4b97c" stroke-width="1.5"/><circle cx="150" cy="54" r="24.0" fill="none" stroke="#d4b97c" stroke-width="0.6"/><line x1="128.18" y1="41.4" x2="125.19" y2="39.68" stroke="#d4b97c" stroke-width="0.75"/><line x1="132.18" y1="36.18" x2="130.91" y2="34.91" stroke="#d4b97c" stroke-width="0.52"/><line x1="137.4" y1="32.18" x2="135.68" y2="29.19" stroke="#d4b97c" stroke-width="0.75"/><line x1="162.6" y1="32.18" x2="164.32" y2="29.19" stroke="#d4b97c" stroke-width="0.75"/><line x1="167.82" y1="36.18" x2="169.09" y2="34.91" stroke="#d4b97c" stroke-width="0.52"/><line x1="171.82" y1="41.4" x2="174.81" y2="39.68" stroke="#d4b97c" stroke-width="0.75"/><path d="M150 30.3 l-1.95 -3.0 h3.9 z" fill="#d4b97c"/><path d="M135.0 54 h8.1 l2.55 2.55 M165.0 54 h-8.1 l-2.55 2.55" fill="none" stroke="#d4b97c" stroke-width="1.58" stroke-linecap="round" stroke-linejoin="round"/><circle cx="150" cy="54" r="1.5" fill="#d4b97c"/></svg>`;
  const LOGO = k => `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="sk${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1638"/><stop offset=".6" stop-color="#1a2d62"/><stop offset=".62" stop-color="#0a1129"/><stop offset="1" stop-color="#070c1f"/></linearGradient><clipPath id="cp${k}"><circle cx="32" cy="32" r="24.0"/></clipPath></defs><circle cx="32" cy="32" r="30" fill="#0a1330"/><g clip-path="url(#cp${k})"><g transform="rotate(-7 32 39.2)"><rect x="-28" y="-28" width="120" height="67.2" fill="#132457"/><rect x="-28" y="39.2" width="120" height="60" fill="#080e24"/></g><g transform="rotate(-7 32 39.2)"><line x1="-28" y1="39.2" x2="92" y2="39.2" stroke="#d4b97c" stroke-width="1.2"/><line x1="-28" y1="43.1" x2="92" y2="43.1" stroke="#d4b97c" stroke-opacity="0.5" stroke-width="0.52"/><line x1="-28" y1="46.7" x2="92" y2="46.7" stroke="#d4b97c" stroke-opacity="0.3" stroke-width="0.52"/><line x1="-28" y1="50.3" x2="92" y2="50.3" stroke="#d4b97c" stroke-opacity="0.16" stroke-width="0.52"/></g><circle cx="21.2" cy="20.6" r="0.9" fill="#e9d6a6"/><circle cx="41.0" cy="18.8" r="0.72" fill="#e9d6a6"/><circle cx="30.8" cy="14.6" r="0.6" fill="#e9d6a6"/><circle cx="46.4" cy="28.4" r="0.48" fill="#e9d6a6"/></g><circle cx="32" cy="32" r="30" fill="none" stroke="#d4b97c" stroke-width="1.5"/><circle cx="32" cy="32" r="24.0" fill="none" stroke="#d4b97c" stroke-width="0.6"/><line x1="10.18" y1="19.4" x2="7.19" y2="17.68" stroke="#d4b97c" stroke-width="0.75"/><line x1="14.18" y1="14.18" x2="12.91" y2="12.91" stroke="#d4b97c" stroke-width="0.52"/><line x1="19.4" y1="10.18" x2="17.68" y2="7.19" stroke="#d4b97c" stroke-width="0.75"/><line x1="44.6" y1="10.18" x2="46.33" y2="7.19" stroke="#d4b97c" stroke-width="0.75"/><line x1="49.82" y1="14.18" x2="51.09" y2="12.91" stroke="#d4b97c" stroke-width="0.52"/><line x1="53.82" y1="19.4" x2="56.81" y2="17.68" stroke="#d4b97c" stroke-width="0.75"/><path d="M32 8.3 l-1.95 -3.0 h3.9 z" fill="#d4b97c"/><path d="M17.0 32 h8.1 l2.55 2.55 M47.0 32 h-8.1 l-2.55 2.55" fill="none" stroke="#d4b97c" stroke-width="1.58" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="32" r="1.5" fill="#d4b97c"/></svg>`;
  const gate = document.createElement("div");
  gate.id = "gate";
  gate.innerHTML = `
<header class="lnav"><button type="button" class="brand" data-go="top" aria-label="Log the Sky, back to top">${LOGO("n")}<span class="bwrap"><span class="btxt">Log the Sky</span><span class="bby">by Right Rudder Aeronauticals</span></span></button>
<nav aria-label="Page"><button type="button" data-go="features">Features</button><button type="button" data-go="hangar">Hangar</button><button type="button" data-go="tour">See it</button><button type="button" data-go="journey">Your journey</button><button type="button" data-go="pricing">Pricing</button><button type="button" data-go="founder">Why</button></nav>
<button type="button" class="navIn" id="navIn">Sign in</button></header>
<section class="hero" id="lts-top">
  <div class="photos" aria-hidden="true"><img src="sky-1.webp" alt="" class="on"><img alt="" data-src="sky-2.webp"><img alt="" data-src="sky-3.webp"><img alt="" data-src="sky-4.webp"><img alt="" data-src="sky-5.webp"></div>
  <div class="heroText">
    <div class="lockup"><div class="mark">${CREST("h")}</div><p class="kick">Your digital flying<br>career dashboard</p></div>
    <h1>Every hour you fly,<br><em>beautifully logged.</em></h1>
    <p class="lead">The EASA logbook with every hour, your currency, live airport weather, and every aircraft you have flown waiting in your hangar.</p>
    <div class="ctas"><button type="button" class="cta" data-buy>Buy Pro</button><button type="button" class="cta ghost" data-start>Start free &mdash; first 50 flights</button><button type="button" class="quiet" data-demo>See demo</button></div>
  </div>
  <p class="hstrip"><span class="hi">Made by pilots, for pilots</span><span>EASA FCL.050 format</span><span>Phone, tablet and computer</span></p>
</section>
<div class="authwrap" id="authWrap" role="dialog" aria-modal="true" aria-label="Sign in to Log the Sky" hidden>
  <div class="wrap"><div class="card">
    <button type="button" class="authx" id="authX" aria-label="Close">&times;</button>
  <h2>Your logbook</h2>
  <p class="sub">Sign in, or create a free account in a minute.</p>
  <p id="gateText" class="msg" role="status" hidden></p>
  <div id="gateForms" hidden>
    <div class="tabs" role="tablist"><button type="button" role="tab" id="tabIn" aria-selected="true">Sign in</button><button type="button" role="tab" id="tabUp" aria-selected="false">Create account</button></div>
    <form id="formIn" novalidate>
      <label for="inEmail">Email address</label><input id="inEmail" type="email" autocomplete="email" required>
      <label for="inPass">Password</label><input id="inPass" type="password" autocomplete="current-password" required>
      <div class="row"><span></span><button type="button" class="link" id="forgotLink">Forgot password?</button></div>
      <button class="go" type="submit">Sign in</button>
    </form>
    <form id="formUp" novalidate hidden>
      <label for="upName">Full name</label><input id="upName" autocomplete="name" maxlength="80" required>
      <label for="upLic">Licence number <span style="opacity:.7">(optional)</span></label><input id="upLic" maxlength="40">
      <label for="upEmail">Email address</label><input id="upEmail" type="email" autocomplete="email" required>
      <label for="upPass">Choose a password</label><input id="upPass" type="password" autocomplete="new-password" minlength="8" required>
      <label for="upPass2">Type the password again</label><input id="upPass2" type="password" autocomplete="new-password" required>
      <div id="upPromoRow" hidden><label for="upPromo">Promo code <span style="opacity:.7">(optional)</span></label><input id="upPromo" maxlength="32" autocapitalize="characters"></div>
      <button class="go" type="submit">Create account</button>
      <p class="small" id="upNote">We will send an email to confirm your address.</p>
    </form>
    <form id="formReset" novalidate hidden>
      <p class="small" style="margin-top:0">Enter your email address. We will send you a link to choose a new password.</p>
      <label for="resetEmail">Email address</label><input id="resetEmail" type="email" autocomplete="email" required>
      <button class="go" type="submit">Send reset link</button>
      <div class="row"><button type="button" class="link" id="backLink">Back to sign in</button><span></span></div>
    </form>
    <div id="googleBox"><div class="or">or</div><button type="button" class="alt" id="googleBtn">${G_ICON}<span>Continue with Google</span></button></div>
    <p id="formMsg" class="msg" role="alert" hidden></p>
  </div>
  <div id="verifyBox" hidden>
    <p>We sent a confirmation link to <b id="verifyEmail"></b>. Open the email and click the link, then come back here.</p>
    <p class="small">Can't find it? Look in your spam folder.</p>
    <button type="button" class="go" id="verifyDone">I have confirmed my email</button>
    <div class="row"><button type="button" class="link" id="verifyResend">Send the email again</button><button type="button" class="link" id="verifyOut">Use another account</button></div>
    <p id="verifyMsg" class="msg" role="alert" hidden></p>
  </div>
  <button type="button" class="go" id="gateButton" hidden></button>
  <button type="button" class="installLink" id="gateInstall">Get the app for Windows, iPhone or Android</button>
  <p class="small privacy">The site's owner can see each account's email, name, photo and how often it is used, and can send messages to accounts. Your logbook itself stays private.</p>
</div></div>
</div>
<section class="lsec" id="lts-features">
  <span class="eyebrow rv">Your flying life, in one place</span>
  <h2 class="st rv">Your digital logbook, your stats</h2>
  <p class="sl rv">Fill in a flight the moment you shut down. Watch your hours, your ratings and your badges tick up. Lay your paper logbook open next to it on the taxiway &mdash; the lines match, column for column.</p>
  <div class="fshow">
    <figure class="fshot rv">
      <div class="tbar" aria-hidden="true"><i></i><i></i><i></i><span>logthesky.com &mdash; Logbook</span></div>
      <div class="fview paper"><img src="app-log.webp" alt="Two pages of a white EASA pilot logbook filled in with sample flights, one line per flight" loading="lazy" width="1280" height="530" decoding="async"></div>
      <figcaption><b>The EASA paper logbook, on your screen</b><span>Every column of FCL.050 on white pages, in UTC, with page totals and hours brought forward. Keep your real logbook open beside it and copy across in seconds &mdash; you can see each line cleanly, cross-check it, print it and sign it whenever you need to.</span></figcaption>
    </figure>
    <figure class="fshot rv">
      <div class="tbar" aria-hidden="true"><i></i><i></i><i></i><span>logthesky.com &mdash; Dashboard</span></div>
      <div class="fview"><img src="app-dash.webp" alt="The whole dashboard: your name, 185 total hours, a gauge toward your next licence, and the splits by category" loading="lazy" width="1280" height="800" decoding="async"></div>
      <figcaption><b>Your dashboard, the moment you save a flight</b><span>You can see your total time, PIC, dual, night, IFR, single- and multi-engine and simulator time &mdash; all added up for you the instant you tap save. A gauge ticks round toward your next licence, and 90-day takeoffs and landings stay in sight.</span></figcaption>
    </figure>
  </div>
  <div class="fgrid"><div class="feat rv"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5V5.5M8.5 7.5h7M8.5 11h7"/></svg></span><h3>Cross-check with your paper logbook</h3><p>Lay the real one next to the screen &mdash; every column of <strong>FCL.050</strong> lines up, in UTC. You can print a signed A4 copy whenever an examiner asks.</p></div><div class="feat rv"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><rect x="5" y="11" width="3" height="7" rx="1"/><rect x="10.5" y="6" width="3" height="12" rx="1"/><rect x="16" y="13" width="3" height="5" rx="1"/></svg></span><h3>Every hour, always adding up</h3><p>PIC, dual, night, IFR, cross-country, single- and multi-engine, simulator &mdash; the totals move the instant you save a flight. No more Sunday-night adding up.</p></div><div class="feat rv"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15.5v-2l-8-5V3.6a1.5 1.5 0 0 0-3 0v4.9l-8 5v2l8-2.5v5.4l-2 1.5V21l3.5-1 3.5 1v-1.6l-2-1.5V13z"/></svg></span><h3>A 3D hangar of what you've flown</h3><p>Every aircraft in your logbook turns up here in 3D, in its livery. You can drag to turn one around, read your hours on it, see your mastery level and the badges you've earned.</p></div><div class="feat rv"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18.5a4.2 4.2 0 0 1-.7-8.35A5.6 5.6 0 0 1 17.1 9a4.75 4.75 0 0 1 .4 9.5z"/><path d="M11 13.5l-1.5 3h3l-1.5 3"/></svg></span><h3>Live weather for the field you're off to</h3><p>METAR and TAF in plain English, a <strong>runway wind dial</strong> that works out headwind and crosswind for you, and a CAVOK check before you walk to the aircraft.</p></div><div class="feat rv"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9M12 3c-2.6 2.6-3.8 5.6-3.8 9s1.2 6.4 3.8 9"/></svg></span><h3>Every route traced on a globe</h3><p>Spin the planet and watch every leg you've ever flown draw itself in &mdash; the airfields you've touched and the countries you've crossed, counted up.</p></div><div class="feat rv"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.6 2.6L16.2 9.5"/></svg></span><h3>Know you're current</h3><p>Takeoffs and landings in the last 90 days. The site tells you exactly when the three in ninety roll off, so you can book the flight before you need it.</p></div><div class="feat rv"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h4"/></svg></span><h3>Licence, medical and ratings</h3><p>Keep them all in one drawer, scans and all, with a nudge before anything expires. Never stand on a ramp with an out-of-date medical again.</p></div><div class="feat rv"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg></span><h3>On every screen you own</h3><p>Phone, tablet, laptop stay in sync. Install it like an app, run the Windows program offline, or glance at an iPhone widget between sorties.</p></div><div class="feat rv"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg></span><h3>Always yours to take with you</h3><p>Print a signed A4 logbook, or download a CSV or full backup whenever you want. Your flying history belongs to you &mdash; and we make it easy to prove it.</p></div></div>
</section>
<section class="lsec" id="lts-hangar">
  <span class="eyebrow rv">Your hangar</span>
  <h2 class="st rv">The aircraft you fly, in 3D</h2>
  <p class="sl rv">Every aircraft in your logbook lands in your hangar. Here they all are, live in your browser: drag to turn one around.</p>
  <div class="lhang rv">
    <div class="lhbox"><canvas id="ltsHgCv" aria-label="3D model of an aircraft. Drag to turn it."></canvas>
      <p class="lhcap"><b id="ltsHgName">Cessna 172 Skyhawk</b><span id="ltsHgSub">Single-engine</span></p>
      <p class="lhwait" id="ltsHgWait" hidden>Loading the model&hellip;</p>
      <p class="lhhint" aria-hidden="true">Drag to turn</p>
      <p class="lhoff" id="ltsHgOff" hidden>Your browser cannot show 3D here. Everything else works as usual.</p>
    </div>
    <div class="lhpick" id="ltsHgPick" role="tablist" aria-label="Aircraft"></div>
  </div>
  <p class="lhnote rv">Fly a type, and it appears here with your hours, landings, airfields, a mastery level and badges. Airliners are in the hangar too, waiting for the day you fly one.</p>
</section>
<section class="lsec" id="lts-tour">
  <span class="eyebrow rv">See it in action</span>
  <h2 class="st rv">The rest of your logbook</h2>
  <p class="sl rv">Real screens from Log the Sky, filled with the logbook of a made-up pilot.</p>
  <div class="tour rv">
    <div class="ttabs" role="tablist" aria-label="App screens"><button type="button" role="tab" id="tt-log" aria-controls="tp-log" aria-selected="true" tabindex="0">Logbook</button><button type="button" role="tab" id="tt-dash" aria-controls="tp-dash" aria-selected="false" tabindex="-1">Dashboard</button><button type="button" role="tab" id="tt-wx" aria-controls="tp-wx" aria-selected="false" tabindex="-1">Weather</button></div>
    <div class="tframe"><div class="tbar" aria-hidden="true"><i></i><i></i><i></i><span>logthesky.com</span></div><div class="tview"><figure class="tpane on" role="tabpanel" id="tp-log" aria-labelledby="tt-log"><div class="tshot paper"><img src="app-log.webp" alt="Two pages of an EASA pilot logbook filled in with sample flights" loading="lazy" width="1280" height="530"></div><figcaption><b>The EASA logbook, page by page</b><span>Every column of the FCL.050 logbook on white pages, with page totals and hours brought forward. Print it and sign it whenever you need it.</span></figcaption></figure><figure class="tpane" role="tabpanel" id="tp-dash" aria-labelledby="tt-dash" aria-hidden="true"><div class="tshot"><img src="app-dash.webp" alt="The dashboard showing 185 total flight hours and the hours split by category" loading="lazy" width="1280" height="800"></div><figcaption><b>Your hours at a glance</b><span>Total, PIC, dual, single- and multi-engine, night and simulator time, all added up the moment you save a flight.</span></figcaption></figure><figure class="tpane" role="tabpanel" id="tp-wx" aria-labelledby="tt-wx" aria-hidden="true"><div class="tshot"><img src="app-wx.webp" alt="Decoded METAR and TAF for Frankfurt-Egelsbach with a runway wind dial" loading="lazy" width="1280" height="800"></div><figcaption><b>Weather for your airfield</b><span>METAR and TAF in plain language, with a runway wind dial that works out headwind and crosswind for you.</span></figcaption></figure></div></div>
    <p class="tnote">Sample flights from a made-up pilot. Your own logbook looks exactly like this. <button type="button" data-demo>Try our site</button></p>
  </div>
</section>
<section class="lsec" id="lts-journey">
  <div class="story">
    <div class="pic rv"><img src="sky-2.webp" alt="A Cessna on the ramp at sunset, propeller glinting in the warm light" loading="lazy"></div>
    <div>
      <span class="eyebrow rv">Your journey</span>
      <h2 class="st rv">From first solo to the flight deck</h2>
      <p class="sl rv" style="text-align:left;margin:0">Log the Sky grows with you, and notices the milestones along the way.</p>
      <ol class="steps">
        <li class="rv"><b>1</b><div><h3>Student pilot</h3><p>First solo, solo cross-country and the 150 NM qualifying flight are picked out for you.</p></div></li>
        <li class="rv"><b>2</b><div><h3>Building hours</h3><p>Night rating hours, the 300 NM CPL cross-country and rating hours are checked as you log.</p></div></li>
        <li class="rv"><b>3</b><div><h3>Every type you fly</h3><p>Mastery levels from Familiar to Legend, with stars, badges and the registrations you have flown.</p></div></li>
        <li class="rv"><b>4</b><div><h3>Airline and beyond</h3><p>Totals, currency and a printable logbook ready for every check ride and job application.</p></div></li>
      </ol>
    </div>
  </div>
</section>
<section class="lsec" id="lts-pricing">
  <span class="eyebrow rv">Pricing</span>
  <h2 class="st rv">Simple, pilot-friendly pricing</h2>
  <p class="sl rv">Start free and log your first flights with every feature. Upgrade when your logbook grows.</p>
  <div class="plans">
    <div class="plan rv"><h3>Free</h3><p class="who">For your first flights</p><div class="price">€0</div>
      <ul><li>Every feature included</li><li>Your first 50 flights</li><li>Weather, map and 3D hangar</li><li>Export your data any time</li></ul>
      <button type="button" class="cta ghost" data-start>Start free</button></div>
    <div class="plan pro rv"><span class="tag">Founding price · limited time</span><h3>Pro</h3><p class="who">For pilots who keep flying</p><div class="price">€20<small>/ year</small></div>
      <ul><li>Unlimited flights and simulator sessions</li><li>Every new feature as it arrives</li><li>Sync on all your devices</li><li>Printable logbook and full backups</li></ul>
      <button type="button" class="cta" data-start>Get started</button></div>
  </div>
  <p class="pnote rv">Paid plans open soon. Until then everything is free, and pilots who join now keep the €20 founding price for as long as they stay subscribed.</p>
</section>
<section class="lsec" id="lts-founder">
  <div class="fndr">
    <figure class="fpic none rv"><img id="fndrPhoto" alt="Nahin Sarker" loading="lazy" hidden><span class="fini" aria-hidden="true">NS</span></figure>
    <div class="ftxt">
      <span class="eyebrow rv">Why it exists</span>
      <h2 class="st rv">The logbook I wanted for myself</h2>
      <p class="rv">I am a student pilot. Like everyone else I started with a paper logbook and a spreadsheet, and every time an instructor signed a page I added the columns up again by hand. Working out my night hours, or my landings in the last 90 days, meant counting rows.</p>
      <p class="rv">So I built the logbook I wanted to use. The EASA columns exactly as they have to be, totals that add themselves up, the weather for the airfield I am flying to, and a hangar with every aircraft I have flown. I use it for my own flying, and every part of it exists because I needed it on a real flying day.</p>
      <p class="sig rv">Nahin Sarker<span>Student pilot &middot; founder of Log the Sky</span></p>
    </div>
  </div>
</section>
<section class="lsec" id="lts-faq">
  <span class="eyebrow rv">Questions</span>
  <h2 class="st rv">Good to know</h2>
  <div class="faq rv">
    <details><summary>What happens if I stop paying?</summary><p>Nothing is locked away. Your logbook stays yours to open, print and download as a CSV file or full backup. Only adding new flights needs an active plan.</p></details>
    <details><summary>Who can see my logbook?</summary><p>Only you. The site owner can see your account's email, name, photo and how often it is used, but never your entries.</p></details>
    <details><summary>Can I bring my existing logbook?</summary><p>Yes. Enter your brought-forward totals from your paper logbook, or import a CSV file or a backup made by Log the Sky.</p></details>
    <details><summary>Which devices does it work on?</summary><p>Any modern browser on a phone, tablet or computer. You can add it to your home screen like an app, or use the Windows program, which also works offline.</p></details>
    <details><summary>Which logbook format does it use?</summary><p>The EASA FCL.050 columns with all times in UTC, plus a printable A4 logbook with a left and right sheet for every page, ready to sign.</p></details>
  </div>
  <div class="final">
    <h2 class="st rv">Ready for your next flight?</h2>
    <div class="ctas rv"><button type="button" class="cta" data-start>Create your free account</button><button type="button" class="cta ghost" data-demo>Try our site</button></div>
  </div>
</section>
<footer class="lfoot"><button type="button" class="brand" data-go="top" aria-label="Log the Sky, back to top">${LOGO("f")}<span>Log the Sky</span></button>
<nav aria-label="Footer"><button type="button" data-go="features">Features</button><button type="button" data-go="hangar">Hangar</button><button type="button" data-go="tour">See it</button><button type="button" data-go="pricing">Pricing</button><button type="button" data-go="founder">Why</button><button type="button" data-go="faq">Questions</button><button type="button" data-demo>Try our site</button><button type="button" id="footApp">Get the app</button></nav>
<span>© <span id="ltsYear">2026</span> Log the Sky · Created by Nahin Sarker</span><span class="legalnav"><a href="/pricing.html">Pricing</a><a href="/terms.html">Terms</a><a href="/privacy.html">Privacy</a><a href="/refund.html">Refund</a></span></footer>`;
  document.body.appendChild(gate);
  const $g = id => gate.querySelector("#" + id);
  /* --- front page: smooth scrolling links, sticky menu, reveal on scroll, demo and sign-up shortcuts --- */
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const goTo = id => { const el = gate.querySelector("#lts-" + id); if (el) el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }); };
  gate.querySelectorAll("[data-go]").forEach(b => { b.onclick = () => goTo(b.dataset.go); });

  /* app tour: tabs show one screen at a time, and move on by themselves every 6 seconds while in view until someone picks a tab */
  (() => {
    const tour = gate.querySelector(".tour"); if (!tour) return;
    const tabs = [...tour.querySelectorAll('[role="tab"]')], panes = [...tour.querySelectorAll(".tpane")];
    let cur = 0, picked = false, seen = false, hover = false;
    const show = (i, focus) => {
      cur = (i + tabs.length) % tabs.length;
      tabs.forEach((t, k) => { const on = k === cur; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
      panes.forEach((p, k) => { const on = k === cur; p.classList.toggle("on", on); if (on) p.removeAttribute("aria-hidden"); else p.setAttribute("aria-hidden", "true"); });
      if (focus) tabs[cur].focus();
    };
    tabs.forEach((t, k) => {
      t.onclick = () => { picked = true; show(k); };
      t.onkeydown = e => {
        const step = { ArrowRight: 1, ArrowLeft: -1, Home: -cur, End: tabs.length - 1 - cur }[e.key];
        if (step === undefined) return;
        e.preventDefault(); picked = true; show(cur + step, true);
      };
    });
    tour.addEventListener("pointerenter", () => { hover = true; });
    tour.addEventListener("pointerleave", () => { hover = false; });
    if (calm) return;
    if ("IntersectionObserver" in window) new IntersectionObserver(l => { seen = l[0].isIntersecting; }, { root: gate, threshold: 0.35 }).observe(tour);
    setInterval(() => { if (!picked && seen && !hover && !gate.hidden && !document.hidden) show(cur + 1); }, 6000);
  })();

  /* the live hangar on the front page: the app's own 3D viewer, with four aircraft to look at.
     It starts only when the section comes into view, and each model is downloaded when it is picked. */
  (() => {
    const box = gate.querySelector(".lhbox"), cv = gate.querySelector("#ltsHgCv"), pick = gate.querySelector("#ltsHgPick");
    if (!box || !cv || !pick) return;
    const SHOW = ["c172", "p2008", "p2006t", "virus", "atr", "q400", "b737", "b777", "b787"];
    const SUB = { c172: "Single-engine · training", p2008: "Single-engine · modern trainer", p2006t: "Twin-engine · multi-engine training", virus: "Single-engine · touring", atr: "Turboprop airliner", q400: "Turboprop airliner", b737: "Jet airliner", b777: "Jet airliner", b787: "Jet airliner" };
    let started = false, list = [];
    const wait = gate.querySelector("#ltsHgWait"), nameEl = gate.querySelector("#ltsHgName"), subEl = gate.querySelector("#ltsHgSub");
    const tick = () => { if (window.ltsHangar) wait.hidden = !window.ltsHangar.loading(); };
    const paint = (i, a) => {
      nameEl.textContent = a.name;
      subEl.textContent = SUB[a.id] || "";
      [...pick.children].forEach((b, k) => { const on = k === i; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
      tick(); setTimeout(tick, 400); setTimeout(tick, 1500); setTimeout(tick, 4000);
    };
    const start = () => {
      if (started || !window.ltsHangar) return;
      started = true;
      list = window.ltsHangar.mount(cv, box, SHOW, paint) || [];
      if (!list.length) { gate.querySelector("#ltsHgOff").hidden = false; cv.hidden = true; return; }
      pick.innerHTML = list.map((a, i) => `<button type="button" role="tab" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}"><b>${a.name}</b><i>${a.air ? "Airliner" : a.me ? "Multi-engine" : "Single-engine"}</i></button>`).join("");
      [...pick.children].forEach((b, i) => {
        b.onclick = () => window.ltsHangar.select(i);
        b.onkeydown = e => {
          const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (!step) return;
          e.preventDefault();
          const n = (i + step + list.length) % list.length;
          window.ltsHangar.select(n); pick.children[n].focus();
        };
      });
      paint(0, list[0]);
    };
    const ready = () => { if (seen) start(); };
    let seen = false;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(l => { if (l[0].isIntersecting) { seen = true; ready(); } }, { root: gate, rootMargin: "400px" }).observe(box);
      /* and a second one, without the margin, that tells the viewer when it is really on screen */
      new IntersectionObserver(l => { if (window.ltsHangar) window.ltsHangar.visible(l[0].isIntersecting); }, { root: gate, threshold: 0.01 }).observe(box);
    } else { seen = true; ready(); }
    addEventListener("lts-hangar-ready", ready);
    /* once someone signs in or opens the demo, the app needs the 3D context back */
    gate.addEventListener("lts-leaving", () => { if (window.ltsHangar) window.ltsHangar.unmount(); });
  })();
  /* the sign-in box is a dialog now, so the front page is not blocked by a form */
  const auth$ = gate.querySelector("#authWrap");
  let lastFocus = null;
  const authOpen = () => auth$ && !auth$.hidden;
  const openAuth = (up, keepTab) => {
    if (!auth$) return;
    if (!authOpen()) lastFocus = document.activeElement;
    auth$.hidden = false;
    gate.style.overflow = "hidden";
    const tab = gate.querySelector(up ? "#tabUp" : "#tabIn");
    if (!keepTab && tab && !gate.querySelector("#gateForms").hidden) tab.click();
    setTimeout(() => { const f = gate.querySelector(up ? "#upName" : "#inEmail"); if (f && f.offsetParent) f.focus({ preventScroll: true }); else { const g = auth$.querySelector("button:not(.authx),input"); if (g) g.focus(); } }, 30);
  };
  const closeAuth = () => {
    if (!authOpen()) return;
    auth$.hidden = true; gate.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };
  const toCard = up => openAuth(up);
  if (auth$) {
    gate.querySelector("#authX").onclick = closeAuth;
    auth$.addEventListener("pointerdown", e => { if (e.target === auth$) closeAuth(); });
    addEventListener("keydown", e => {
      if (!authOpen()) return;
      if (e.key === "Escape") { e.preventDefault(); closeAuth(); return; }
      if (e.key !== "Tab") return;
      /* keep the keyboard inside the dialog while it is open */
      const f = [...auth$.querySelectorAll('a[href],button:not([disabled]),input:not([type=hidden]),select,textarea')].filter(el => el.offsetParent);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }
  gate.querySelector("#navIn").onclick = () => toCard(false);
  gate.querySelectorAll("[data-start]").forEach(b => { b.onclick = () => { try { sessionStorage.removeItem("lts-buy"); } catch (e) {} toCard(true); }; });
  /* "Buy Pro": create an account or sign in first (Paddle needs a uid), then the app opens checkout by itself */
  gate.querySelectorAll("[data-buy]").forEach(b => { b.onclick = () => { try { sessionStorage.setItem("lts-buy", "1"); } catch (e) {} toCard(true); }; });
  gate.querySelectorAll("[data-demo]").forEach(b => { b.onclick = () => {
    fetch("guest-logbook.csv", { method: "HEAD", cache: "no-store" })
      .then(r => { if (r.ok) enterGuest(); else { toCard(false); say("formMsg", "The demo is not ready yet. Try again later."); } })
      .catch(() => { toCard(false); say("formMsg", "No connection. Check your internet and try again."); });
  }; });
  const navBar = gate.querySelector(".lnav");
  gate.addEventListener("scroll", () => { navBar.classList.toggle("solid", gate.scrollTop > 8); }, { passive: true });
  const yearEl = gate.querySelector("#ltsYear"); if (yearEl) yearEl.textContent = new Date().getFullYear();
  if ("IntersectionObserver" in window && !calm) {
    const io = new IntersectionObserver(list => list.forEach(en => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { root: gate, threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    gate.querySelectorAll(".rv").forEach(el => io.observe(el));
  } else gate.querySelectorAll(".rv").forEach(el => el.classList.add("in"));
  /* the founder photo: until one is uploaded, the frame shows the initials instead */
  (() => { const im = gate.querySelector("#fndrPhoto"); if (!im || !im.getAttribute("src")) return;
    im.hidden = false; im.closest(".fpic").classList.remove("none");
    im.addEventListener("error", () => { im.hidden = true; im.closest(".fpic").classList.add("none"); });
  })();
  /* the other photos load after the page, then fade in turn every 7 seconds while the sign-in screen shows */
  addEventListener("load", () => {
    const pics = [...gate.querySelectorAll(".photos img")];
    pics.forEach(p => { if (p.dataset.src) p.src = p.dataset.src; });
    if (pics.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let n = 0;
    setInterval(() => {
      if (gate.hidden || document.hidden) return;
      const next = (n + 1) % pics.length;
      if (!pics[next].complete || !pics[next].naturalWidth) return;
      pics[n].classList.remove("on"); pics[next].classList.add("on"); n = next;
    }, 7000);
  });
  const text = $g("gateText"), button = $g("gateButton");
  $g("gateInstall").hidden = installedNow();
  $g("gateInstall").onclick = install;
  $g("footApp").hidden = installedNow();
  $g("footApp").onclick = install;

  /* the sign-in state is known: take the splash away, and remember it so the next visit opens on the right page */
  function settled(signed) {
    try { if (signed !== undefined) localStorage.setItem("lts-signed", signed ? "1" : "0"); } catch (e) {}
    document.documentElement.classList.remove("booting", "signedOut");
  }
  function screen(which) {
    gate.hidden = false;
    settled(which === "verify" || which === "forms" ? false : undefined);
    if (which !== "forms") openAuth(false, true); else closeAuth();
    $g("gateForms").hidden = which !== "forms";
    $g("verifyBox").hidden = which !== "verify";
  }
  function show(message, label, action) {
    screen("message");
    text.hidden = !message;
    text.textContent = message || "";
    button.hidden = !label;
    button.textContent = label || "";
    button.onclick = action || null;
  }
  function say(box, message, good) {
    const el = $g(box);
    el.hidden = !message;
    el.textContent = message || "";
    el.classList.toggle("ok", !!good);
  }

  let ready;
  const session = new Promise(resolve => { ready = resolve; });

  /* --- guest view: sign in with guest101 / guest101 to look around a copy of the owner's logbook.
     The copy is guest-logbook.csv, the logbook's own CSV download (flights and simulator sessions only:
     no name, photo, licence or documents); upload a newer download under that name to refresh it.
     Nothing a guest does is saved --- */
  const GUEST = "guest101";
  const guestOn = () => { try { return sessionStorage.getItem("lb-guest") === "1"; } catch (e) { return false; } };
  function enterGuest() {
    try { sessionStorage.setItem("lb-guest", "1"); } catch (e) {}
    gate.hidden = true;
    gate.dispatchEvent(new Event("lts-leaving"));
    settled();
    const bar = document.createElement("div");
    bar.id = "account";
    const who = document.createElement("span");
    who.textContent = "Guest view: a copy of the logbook to look around. Changes are not saved.";
    const out = document.createElement("button");
    out.type = "button";
    out.textContent = "Leave guest view";
    out.onclick = () => { try { sessionStorage.removeItem("lb-guest"); } catch (e) {} location.reload(); };
    bar.append(who, out);
    document.querySelector(".cover").prepend(bar);
    ready({ uid: "guest", guest: true, reader: null });
  }
  function guestDb() {
    let docs = {}, listeners = [];
    const clone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
    const merge = (a, b) => { for (const k in b) { const v = b[k]; if (v && typeof v === "object" && !Array.isArray(v) && a[k] && typeof a[k] === "object") merge(a[k], v); else a[k] = clone(v); } return a; };
    const load = fetch("guest-logbook.csv", { cache: "no-store" }).then(r => { if (!r.ok) throw new Error("missing"); return r.text(); }).then(text => {
      const res = typeof window.fromCsv === "function" ? window.fromCsv(text) : { error: "not ready" };
      if (res.error) throw new Error(res.error);
      docs = { profile: { opening: {} } };
      res.entries.forEach((e, i) => { const k = "m-" + e.date.slice(0, 7); (docs[k] || (docs[k] = { entries: {} })).entries["guest" + String(i + 1).padStart(4, "0")] = e; });
    });
    const emit = () => { const snap = { docs: Object.keys(docs).filter(id => id < "zf-").map(id => ({ id, data: () => clone(docs[id]) })), metadata: { fromCache: false } }; listeners.forEach(f => f(snap)); };
    return {
      collection() {
        return {
          doc(id) {
            return {
              get: async () => { await load.catch(() => {}); return { exists: id in docs, data: () => clone(docs[id]) }; },
              set: async data => { await load.catch(() => {}); docs[id] = clone(data); emit(); },
              update: async data => { await load.catch(() => {}); docs[id] = merge(docs[id] || {}, data); emit(); }
            };
          },
          limit() {
            return {
              onSnapshot(next, fail) {
                listeners.push(next);
                load.then(emit, () => fail({ code: "unavailable" }));
                return () => { listeners = listeners.filter(f => f !== next); };
              }
            };
          }
        };
      }
    };
  }

  function authProblem(error) {
    const code = (error && error.code) || "";
    const known = {
      "auth/popup-closed-by-user": "", "auth/cancelled-popup-request": "",
      "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site, then try again.",
      "auth/unauthorized-domain": "Firebase does not trust this address yet. In the Firebase console, open Authentication, then Settings, then Authorized domains, and add " + location.hostname + ".",
      "auth/operation-not-allowed": "This way of signing in is switched off. In the Firebase console, open Authentication, then Sign-in method, and enable Email/Password and Google.",
      "auth/email-already-in-use": "An account with this email address already exists. Sign in instead, or use Forgot password.",
      "auth/invalid-email": "That email address does not look right.",
      "auth/missing-email": "Enter your email address.",
      "auth/weak-password": "Choose a longer password, at least 8 characters.",
      "auth/missing-password": "Enter your password.",
      "auth/invalid-credential": "The email address or password is wrong.",
      "auth/invalid-login-credentials": "The email address or password is wrong.",
      "auth/wrong-password": "The email address or password is wrong.",
      "auth/user-not-found": "The email address or password is wrong.",
      "auth/user-disabled": "This account has been switched off.",
      "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
      "auth/network-request-failed": "No connection. Check your internet and try again."
    };
    return code in known ? known[code] : "That did not work (" + (code || "unknown error") + "). Try again.";
  }
  const usesPassword = user => (user.providerData || []).some(p => p && p.providerId === "password");

  async function boot() {
    if (guestOn()) { enterGuest(); return; }
    const config = window.FIREBASE_CONFIG;
    if (!config || ["apiKey", "authDomain", "projectId", "appId"].some(k => !config[k] || config[k] === "PASTE_HERE")) {
      show("This site is not connected to your cloud yet. Paste your Firebase settings into config.js, then reload.");
      return;
    }
    let A, U, F;
    try {
      [A, U, F] = await Promise.all(["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map(name => import(SDK + name)));
    } catch (error) {
      show("The cloud library could not be loaded. Check your connection.", "Try again", () => location.reload());
      return;
    }
    let auth, store, app;
    try {
      app = A.initializeApp(config);
      auth = U.getAuth(app);
      store = F.getFirestore(app);
    } catch (error) {
      show("The settings in config.js were not accepted. Copy them again from the Firebase console.");
      return;
    }
    const reader = await photoReader(app);
    const provider = new U.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    /* --- the forms --- */
    const forms = { formIn: "tabIn", formUp: "tabUp", formReset: null };
    function form(name) {
      Object.keys(forms).forEach(f => { $g(f).hidden = f !== name; });
      $g("tabIn").setAttribute("aria-selected", name === "formIn");
      $g("tabUp").setAttribute("aria-selected", name === "formUp");
      gate.querySelector(".tabs").hidden = name === "formReset";
      $g("googleBox").hidden = name === "formReset"; let buying = false; try { buying = sessionStorage.getItem("lts-buy") === "1"; } catch (e) {} if (name === "formUp") { $g("upPromoRow").hidden = !buying; $g("upNote").textContent = buying ? "You will go straight to payment next. We will ask you to confirm your email afterwards." : "We will send an email to confirm your address."; }
      say("formMsg", "");
    }
    function openForms(message, good) { screen("forms"); text.hidden = true; button.hidden = true; if (message !== undefined) say("formMsg", message, good); if (message) openAuth(false, true); }
    $g("tabIn").onclick = () => form("formIn");
    $g("tabUp").onclick = () => form("formUp");
    $g("forgotLink").onclick = () => { $g("resetEmail").value = $g("inEmail").value; form("formReset"); $g("resetEmail").focus(); };
    $g("backLink").onclick = () => form("formIn");
    async function busy(formEl, job) {
      const go = formEl.querySelector(".go");
      go.disabled = true;
      say("formMsg", "");
      try { await job(); } catch (error) { const m = authProblem(error); if (m) say("formMsg", m); } finally { go.disabled = false; }
    }
    $g("formIn").onsubmit = ev => {
      ev.preventDefault();
      const email = $g("inEmail").value.trim(), pass = $g("inPass").value;
      if (email.toLowerCase() === GUEST && pass === GUEST) {
        fetch("guest-logbook.csv", { method: "HEAD", cache: "no-store" })
          .then(r => { if (r.ok) enterGuest(); else say("formMsg", "The guest logbook is not ready yet. Try again later."); })
          .catch(() => say("formMsg", "No connection. Check your internet and try again."));
        return;
      }
      if (!email || !pass) { say("formMsg", "Enter your email address and password."); return; }
      busy($g("formIn"), () => U.signInWithEmailAndPassword(auth, email, pass));
    };
    $g("formUp").onsubmit = ev => {
      ev.preventDefault();
      const name = $g("upName").value.trim().slice(0, 80), lic = $g("upLic").value.trim().slice(0, 40), email = $g("upEmail").value.trim(), pass = $g("upPass").value, promo = $g("upPromo") ? $g("upPromo").value.trim().slice(0, 32) : "";
      if (!name) { say("formMsg", "Enter your full name."); return; }
      if (!email) { say("formMsg", "Enter your email address."); return; }
      if (pass.length < 8) { say("formMsg", "Choose a password of at least 8 characters."); return; }
      if (pass !== $g("upPass2").value) { say("formMsg", "The two passwords are not the same."); return; }
      busy($g("formUp"), async () => {
        creating = { name, lic };
        try {
          const cred = await U.createUserWithEmailAndPassword(auth, email, pass);
          await U.updateProfile(cred.user, { displayName: name }).catch(() => {});
          /* the profile may be written before the email is confirmed (see the database rules), so the name is ready on first visit */
          await F.setDoc(F.doc(store, "data/users/" + cred.user.uid, "profile"), { name, lic, addr: "", opening: {} }).catch(() => {});
          await U.sendEmailVerification(cred.user, { url: location.href.split("#")[0] }).catch(() => {});
          let buying = false; try { buying = sessionStorage.getItem("lts-buy") === "1"; } catch (e) {} if (buying) { startCheckout(cred.user, email, promo).then(paid => { if (paid) { try { sessionStorage.removeItem("lts-buy"); sessionStorage.setItem("lts-confirm-pending", "1"); } catch (e) {} F.setDoc(F.doc(store, "directory", cred.user.uid), { pendingUpgrade: true, pendingAt: new Date().toISOString() }, { merge: true }).catch(() => {}); enter(cred.user); } else waitForEmail(cred.user); }); } else waitForEmail(cred.user);
        } finally { creating = null; }
      });
    };
    $g("formReset").onsubmit = ev => {
      ev.preventDefault();
      const email = $g("resetEmail").value.trim();
      if (!email) { say("formMsg", "Enter your email address."); return; }
      busy($g("formReset"), async () => {
        await U.sendPasswordResetEmail(auth, email, { url: location.href.split("#")[0] });
        form("formIn");
        $g("inEmail").value = email;
        say("formMsg", "If an account uses " + email + ", a link to choose a new password is on its way. Look in your spam folder too.", true);
      });
    };
    $g("googleBtn").onclick = () => {
      say("formMsg", "");
      U.signInWithPopup(auth, provider).catch(error => { const m = authProblem(error); if (m) say("formMsg", m); }); let paddleBooted = false, pendingCheckout = null; function bootPaddle() { if (paddleBooted || !window.Paddle || !window.PADDLE_CONFIG) return; const cfg = window.PADDLE_CONFIG; try { if (cfg.sandbox) window.Paddle.Environment.set("sandbox"); } catch (e) {} window.Paddle.Initialize({ token: cfg.clientToken, eventCallback(e) { if (!pendingCheckout) return; if (e.name === "checkout.completed") pendingCheckout.paid = true; else if (e.name === "checkout.closed") { const p = pendingCheckout; pendingCheckout = null; p.done(p.paid); } } }); paddleBooted = true; } function waitForPaddle() { return new Promise((resolve, reject) => { if (window.Paddle) { resolve(); return; } let tries = 0; const t = setInterval(() => { if (window.Paddle) { clearInterval(t); resolve(); } else if (++tries > 100) { clearInterval(t); reject(new Error("Paddle did not load")); } }, 100); }); } function startCheckout(user, email, promo) { return new Promise(async resolve => { try { await waitForPaddle(); } catch (e) { resolve(false); return; } bootPaddle(); if (!window.PADDLE_CONFIG || !window.Paddle) { resolve(false); return; } pendingCheckout = { paid: false, done: resolve }; const opts = { items: [{ priceId: window.PADDLE_CONFIG.priceId, quantity: 1 }], customData: { uid: user.uid }, settings: { displayMode: "overlay" } }; if (email) opts.customer = { email }; if (promo) opts.discountCode = promo; try { window.Paddle.Checkout.open(opts); } catch (e) { pendingCheckout = null; resolve(false); } }); }
    };

    /* --- confirming the email address --- */
    let creating = null;
    function waitForEmail(user) {
      screen("verify");
      text.hidden = true; button.hidden = true;
      $g("verifyEmail").textContent = user.email || "";
      say("verifyMsg", "");
    }
    $g("verifyDone").onclick = async () => {
      const user = auth.currentUser;
      if (!user) { openForms(""); return; }
      $g("verifyDone").disabled = true;
      try {
        await U.reload(user);
        if (!auth.currentUser.emailVerified) { say("verifyMsg", "Your email address is not confirmed yet. Click the link in the email first."); return; }
        await auth.currentUser.getIdToken(true);
        enter(auth.currentUser);
      } catch (error) { say("verifyMsg", authProblem(error)); }
      finally { $g("verifyDone").disabled = false; }
    };
    $g("verifyResend").onclick = async () => {
      try { await U.sendEmailVerification(auth.currentUser, { url: location.href.split("#")[0] }); say("verifyMsg", "Sent again. It can take a few minutes.", true); }
      catch (error) { say("verifyMsg", authProblem(error)); }
    };
    $g("verifyOut").onclick = () => U.signOut(auth);

    /* --- signed in --- */
    let signedIn = null;
    function enter(user) {
      if (signedIn) return;
      signedIn = user.uid;
      gate.hidden = true;
      gate.dispatchEvent(new Event("lts-leaving"));
      settled(true);
      const bar = document.createElement("div");
      bar.id = "account";
      const who = document.createElement("span");
      who.textContent = "Signed in as " + (user.email || "your account");
      const out = document.createElement("button");
      out.type = "button";
      out.textContent = "Sign out";
      out.onclick = () => U.signOut(auth);
      bar.append(who, out);
      document.querySelector(".cover").prepend(bar);
      const sess = { uid: user.uid, store, F, reader }; let confirmPending = false; try { confirmPending = sessionStorage.getItem("lts-confirm-pending") === "1"; } catch (e) {} if (confirmPending && !user.emailVerified) { const note = document.createElement("div"); note.id = "confirmNote"; note.style.cssText = "background:#fff6e0;color:#4a3a00;padding:8px 14px;font-size:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"; const nmsg = document.createElement("span"); nmsg.textContent = "Thanks for your payment! Please confirm your email address (" + (user.email || "") + ") when you get a chance."; const resend = document.createElement("button"); resend.type = "button"; resend.className = "link"; resend.textContent = "Resend the email"; resend.onclick = () => { U.sendEmailVerification(user).then(() => { resend.textContent = "Sent."; }).catch(() => {}); }; const dismiss = document.createElement("button"); dismiss.type = "button"; dismiss.className = "link"; dismiss.textContent = "Dismiss"; dismiss.onclick = () => { try { sessionStorage.removeItem("lts-confirm-pending"); } catch (e) {} note.remove(); }; note.append(nmsg, resend, dismiss); document.querySelector(".cover").prepend(note); }
      try { sess.link = siteLink(sess, user, bar, out); } catch (e) {}
      ready(sess);
      passwordCard(user, U);
      widgetCard(user);
      emailCard(user);
    }
    U.onAuthStateChanged(auth, user => {
      if (signedIn) {
        /* signing out or switching account starts the page afresh, so no entries stay on screen */
        if (!user || user.uid !== signedIn) { if (!user) try { localStorage.setItem("lts-signed", "0"); } catch (e) {} location.reload(); }
        return;
      }
      if (!user) { if ($g("gateForms").hidden) { openForms(); form("formIn"); } return; }
      if (creating) return;
      if (usesPassword(user) && !user.emailVerified) { waitForEmail(user); return; }
      enter(user);
    });
  }

  /* Optional photo reading with Gemini through Firebase AI Logic (free tier). Off unless config.js has a reCAPTCHA site key. */
  async function photoReader(app) {
    const pr = window.PHOTO_READING;
    if (!pr || !pr.recaptchaSiteKey || pr.recaptchaSiteKey === "PASTE_HERE") return null;
    try {
      const [C, AI] = await Promise.all([import(SDK + "firebase-app-check.js"), import(SDK + "firebase-ai.js")]);
      /* Google now issues reCAPTCHA keys through Fraud Defense (reCAPTCHA Enterprise); "v3" keeps older classic keys working */
      const Provider = pr.provider === "v3" ? C.ReCaptchaV3Provider : C.ReCaptchaEnterpriseProvider;
      C.initializeAppCheck(app, { provider: new Provider(pr.recaptchaSiteKey), isTokenAutoRefreshEnabled: true });
      const ai = AI.getAI(app, { backend: new AI.GoogleAIBackend() });
      const model = AI.getGenerativeModel(ai, { model: pr.model || "gemini-4-hydrogen", generationConfig: { responseMimeType: "application/json", temperature: 0 } });
      const part = blob => new Promise((ok, fail) => {
        const r = new FileReader();
        r.onload = () => ok({ inlineData: { data: String(r.result).split(",")[1], mimeType: blob.type || "image/jpeg" } });
        r.onerror = fail;
        r.readAsDataURL(blob);
      });
      const problem = error => {
        const m = String((error && (error.message || error.code)) || "");
        if (/429|quota|RESOURCE_EXHAUSTED|rate/i.test(m)) return { code: "rate_limited", message: m };
        if (/app.?check|recaptcha/i.test(m)) return { code: "app_check", message: "This website could not pass App Check. Check the reCAPTCHA site key in config.js, and the secret key in Firebase App Check." };
        if (/403|PERMISSION_DENIED|not been used|disabled|api-not-enabled/i.test(m)) return { code: "off", message: "Photo reading is not switched on in Firebase. Open AI Logic in the Firebase console and press Get started." };
        if (/404|not found|model/i.test(m)) return { code: "model", message: "The reading model was not found. Check the model name in config.js." };
        return { code: "failed", message: m.slice(0, 200) };
      };
      const read = async (input, opts) => {
        const images = await Promise.all(((opts && opts.images) || []).map(part));
        if (navigator.onLine === false) throw { code: "failed", message: "You are offline." };
        try {
          const result = await model.generateContent([{ text: String(input) }, ...images]);
          return { text: result.response.text(), truncated: false };
        } catch (error) { throw problem(error); }
      };
      read.limits = async () => ({ images: true });
      return read;
    } catch (error) {
      return null;
    }
  }

  function database(s) {
    if (s.guest) return guestDb();
    const F = s.F, link = s.link || { changed() {}, counts() {} };
    const CODES = { "permission-denied": "permission_denied", "unauthenticated": "revoked", "resource-exhausted": "resource_exhausted", "invalid-argument": "invalid_argument" };
    const problem = error => ({ code: CODES[error && error.code] || "unavailable" });
    async function send(job) {
      /* without a connection Firestore would wait silently, so say so at once and keep the typing */
      if (navigator.onLine === false) throw { code: "unavailable" };
      try { return await job(); } catch (error) { throw problem(error); }
    }
    return {
      collection(path) {
        return {
          doc(id) {
            const ref = F.doc(s.store, path, id);
            /* each item in the history of changes is one logbook change */
            const counted = data => r => { if (/^log-/.test(id)) link.changed(Object.keys((data && data.items) || {}).length); return r; };
            return {
              get: () => send(async () => { const snap = await F.getDoc(ref); return { exists: snap.exists(), data: () => snap.data() }; }),
              set: data => send(() => F.setDoc(ref, data)).then(counted(data)),
              /* merge keeps the other entries in the same month; updateDoc would replace them all */
              update: data => send(() => F.setDoc(ref, data, { merge: true })).then(counted(data))
            };
          },
          limit(count) {
            return {
              onSnapshot(next, fail) {
                return F.onSnapshot(
                  /* scans of documents ("zf-" files) are left out here and fetched one at a time when opened */
                  F.query(F.collection(s.store, path), F.where(F.documentId(), "<", "zf-"), F.limit(count)),
                  { includeMetadataChanges: true },
                  snap => { const docs = snap.docs.map(d => ({ id: d.id, data: () => d.data() })); try { link.counts(docs); } catch (e) {} next({ docs, metadata: { fromCache: snap.metadata.fromCache } }); },
                  error => fail(problem(error))
                );
              }
            };
          }
        };
      }
    };
  }

  const downloads = {
    async save({ filename, data }) {
      const url = URL.createObjectURL(new Blob([data], { type: "application/octet-stream" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return { status: "saved" };
    }
  };

  window.claude = {
    async use(name) {
      const s = await session;
      if (name === "db") return database(s);
      if (name === "user") return { id: async () => s.uid };
      if (name === "sample") return s.reader;
      return name === "downloads" ? downloads : null;
    }
  };
  boot();
})();
