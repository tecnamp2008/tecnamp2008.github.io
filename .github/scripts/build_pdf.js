// Makes the monthly logbook as a printable page (A4 landscape), using the website's own logbook code,
// so the PDF looks exactly like "Download printable logbook": a summary page, then every logbook page
// as a left and a right sheet. Usage: node build_pdf.js <index.html> <data.json> <out.html>
const fs = require("fs");
const vm = require("vm");
const [, , indexFile, dataFile, outFile] = process.argv;
const html = fs.readFileSync(indexFile, "utf8");
const core = html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
const ledgerCss = html.match(/<style id="ledgerStyle">([\s\S]*?)<\/style>/)[1];
const data = JSON.parse(fs.readFileSync(dataFile, "utf8"));

const ctx = {};
vm.createContext(ctx);
vm.runInContext(core + "\n;this.api={printable,totals,fmtDur,typeName,sortKey,esc,OPENING,docState,docStateText};", ctx);
const { printable, totals, fmtDur, typeName, sortKey, esc, OPENING, docState, docStateText } = ctx.api;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const day = s => s ? (+s.slice(8, 10)) + " " + MONTHS[+s.slice(5, 7) - 1].slice(0, 3) + " " + s.slice(0, 4) : "";

const profile = Object.assign({ opening: {} }, data.profile || {});
const entries = (data.entries || []).slice().sort((a, b) => sortKey(a) < sortKey(b) ? -1 : 1);
const today = data.today, period = data.period;            // period: "2026-11"
const t = totals(entries, profile.opening);
const flights = entries.filter(e => e.t !== "s"), sims = entries.filter(e => e.t === "s");
const month = entries.filter(e => e.date.startsWith(period));
const monthT = totals(month);
const periodName = MONTHS[+period.slice(5, 7) - 1] + " " + period.slice(0, 4);

/* by aircraft type */
const byType = {};
flights.forEach(e => { const k = typeName(e.make) || "Unknown type"; const x = byType[k] = byType[k] || { n: 0, time: 0, regs: new Set() }; x.n++; x.time += e.total || 0; if (e.reg) x.regs.add(e.reg); });
const types = Object.entries(byType).sort((a, b) => b[1].time - a[1].time);

/* last 90 days, from today */
const from90 = new Date(Date.parse(today) - 89 * 864e5).toISOString().slice(0, 10);
const r90 = flights.filter(e => e.date >= from90 && e.date <= today).reduce((r, e) => { r.to += (e.toD || 0) + (e.toN || 0); r.ldg += (e.ldgD || 0) + (e.ldgN || 0); return r; }, { to: 0, ldg: 0 });

const docs = (data.documents || []).map(m => Object.assign({}, m, { st: docState(m, today) }));
const rank = { bad: 0, soon: 1, ok: 2, none: 3 };
docs.sort((a, b) => rank[a.st.s] - rank[b.st.s] || (a.st.days ?? 1e9) - (b.st.days ?? 1e9));

const cell = (label, value) => `<div class="k"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
const summary = `<section class="sum">
<div class="top"><div><h1>Pilot Logbook</h1><p class="nm">${esc(profile.name || "")}</p><p>${esc(profile.lic ? "Licence " + profile.lic : "")}${profile.addr ? " &nbsp;·&nbsp; " + esc(profile.addr) : ""}</p></div>
<div class="as"><b>${esc(periodName)}</b><span>Logbook up to ${esc(day(data.until))}</span><span>Made on ${esc(day(today))}</span></div></div>
<h2>Totals, including brought-forward hours</h2>
<div class="grid">${OPENING.map(o => cell(o[1], o[2] ? fmtDur(t[o[0]]) : String(t[o[0]] || 0))).join("")}${cell("Flights / sessions", flights.length + " / " + sims.length)}</div>
<div class="cols">
<div><h2>${esc(periodName)}</h2>${month.length ? `<table><tr><th>Date</th><th>Route or device</th><th>Aircraft</th><th class="r">Time</th></tr>${month.map(e => e.t === "s" ? `<tr><td>${day(e.date)}</td><td>Simulator ${esc([e.dev, e.qual].filter(Boolean).join(" "))}</td><td></td><td class="r">${fmtDur(e.dur)}</td></tr>` : `<tr><td>${day(e.date)}</td><td>${esc(e.dep === e.arr ? e.dep + " local" : e.dep + " – " + e.arr)}</td><td>${esc(typeName(e.make))} ${esc(e.reg || "")}</td><td class="r">${fmtDur(e.total)}</td></tr>`).join("")}<tr class="tot"><td colspan="3">This month: flight time ${fmtDur(monthT.total)}, simulator ${fmtDur(monthT.fstd)}, landings ${monthT.ldgD + monthT.ldgN}</td><td></td></tr></table>` : `<p class="none">No flights or simulator sessions this month.</p>`}
<h2>Last 90 days</h2><p>${r90.to} takeoffs and ${r90.ldg} landings since ${day(from90)}. Last flight: ${flights.length ? esc(day(flights[flights.length - 1].date)) : "none"}.</p></div>
<div><h2>Aircraft flown</h2>${types.length ? `<table><tr><th>Type</th><th class="r">Flights</th><th class="r">Time</th></tr>${types.map(([k, x]) => `<tr><td>${esc(k)}<small>${esc([...x.regs].slice(0, 4).join(", "))}</small></td><td class="r">${x.n}</td><td class="r">${fmtDur(x.time)}</td></tr>`).join("")}</table>` : `<p class="none">No flights yet.</p>`}
${docs.length ? `<h2>Documents</h2><table><tr><th>Document</th><th>Expires</th><th>Status</th></tr>${docs.map(m => `<tr class="${m.st.s}"><td>${esc(m.title)}${m.num ? `<small>${esc(m.num)}</small>` : ""}</td><td>${m.expires ? day(m.expires) : "–"}</td><td>${esc(docStateText(m.st))}</td></tr>`).join("")}</table>` : ""}</div>
</div>
<p class="foot">The logbook pages follow: each page as a left and a right sheet, in date order, 18 entries per page.</p>
</section>`;

const SUM_CSS = `.sum{font-family:"Jost",Arial,sans-serif;color:#161a33;font-size:10.5px}
.sum .top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #d9bd78;padding-bottom:4mm;margin-bottom:3mm}
.sum h1{margin:0;font-size:22px;letter-spacing:.14em;text-transform:uppercase;color:#101c3d}.sum .nm{margin:1mm 0 0;font-size:16px;font-weight:600}.sum p{margin:1mm 0}
.sum .as{text-align:right;display:flex;flex-direction:column;gap:.6mm}.sum .as b{font-size:15px;color:#101c3d}.sum .as span{color:#4b5579}
.sum h2{font-size:12px;margin:4mm 0 2mm;text-transform:uppercase;letter-spacing:.1em;color:#24449f}
.sum .grid{display:grid;grid-template-columns:repeat(6,1fr);gap:1.5mm}.sum .k{border:1px solid #c3c8e0;border-radius:2mm;padding:1.5mm 2mm;background:#f4f5fb}
.sum .k span{display:block;font-size:8.5px;color:#4b5579}.sum .k b{font:600 13px "IBM Plex Mono",Consolas,monospace}
.sum .cols{display:grid;grid-template-columns:1.25fr 1fr;gap:8mm}.sum table{width:100%;border-collapse:collapse}.sum th{text-align:left;font-size:8.5px;color:#4b5579;text-transform:uppercase;border-bottom:1px solid #252c52;padding:1mm}
.sum td{padding:1mm;border-bottom:1px solid #dde0ee;vertical-align:top}.sum .r{text-align:right;font-family:"IBM Plex Mono",Consolas,monospace}.sum small{display:block;color:#4b5579;font-size:8px}
.sum tr.tot td{font-weight:600;border-bottom:0}.sum tr.bad td{color:#a42a20;font-weight:600}.sum tr.soon td{color:#835200;font-weight:600}.sum .none{color:#4b5579}.sum .foot{margin-top:5mm;color:#4b5579}`;

let page = printable(entries, profile, ledgerCss);
page = page.replace("</style>", SUM_CSS + "</style>").replace("<body>", "<body>" + summary);
fs.writeFileSync(outFile, page);
console.log("pages: " + (page.match(/<section/g) || []).length);
