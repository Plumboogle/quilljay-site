// QUILLJAY Markets: renders markets/data.json. All text goes in with textContent (never innerHTML): headlines and
// every other string come from outside feeds.
"use strict";

const $ = (id) => document.getElementById(id);

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
}
function add(parent, ...kids) {
  for (const k of kids) if (k !== null && k !== undefined && k !== false) parent.append(k);
  return parent;
}
const isNum = (x) => typeof x === "number" && Number.isFinite(x);

// ---- number formats (same as the phone page) ----
function pct(x, nd = 1, sign = true) {
  if (!isNum(x)) return el("span", "mute", "-");
  const v = Number(x.toFixed(nd)) + 0; // no "-0.0%"
  const s = (sign && v > 0 ? "+" : "") + v.toFixed(nd) + "%";
  return el("span", v > 0 ? "up" : v < 0 ? "down" : "", s);
}
function num(x) {
  if (!isNum(x)) return "-";
  const a = Math.abs(x);
  if (a >= 10000) return x.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (a >= 100) return x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return a >= 10 ? x.toFixed(2) : x.toFixed(3);
}
const fixed = (v, nd) => v.toLocaleString("en-US", { minimumFractionDigits: nd, maximumFractionDigits: nd });
function fval(v, unit, nd) {
  if (!isNum(v)) return "-";
  if (unit === "$bn") return (v >= 0 ? "+" : "") + fixed(v, nd) + " $bn";
  if (unit === "%") return v.toFixed(nd) + "%";
  if (unit === "% m/m") return v.toFixed(nd) + "% m/m";
  const tail = { pp: " pp", "% net": "% net", "% of OI": "% of OI", z: " z", x: "x" }[unit] || "";
  return fixed(v, nd) + tail;
}
function fchg(v, unit, nd) {
  if (!isNum(v)) return "-";
  const u = { "%": " pp", "% m/m": " pp", pp: " pp", "% net": " pp", "% of OI": " pp" }[unit] || "";
  const r = Number(v.toFixed(nd)) + 0;
  return (r > 0 ? "+" : "") + fixed(r, nd) + u;
}
const usd = (v) => (v >= 0 ? "+" : "-") + "$" + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 });

const etFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});
const etTime = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : etFmt.format(d) + " ET"; };
function ago(iso, now) {
  const t = new Date(iso);
  if (isNaN(t)) return "";
  const m = Math.floor((now - t) / 60000);
  if (m < 60) return Math.max(m, 0) + "m ago";
  if (m < 48 * 60) return Math.floor(m / 60) + "h ago";
  return Math.floor(m / 1440) + "d ago";
}
const safeHref = (u) => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : null);

// ---- building blocks ----
function panel(id, title, ...kids) {
  const s = el("section", "panel");
  s.id = id;
  s.dataset.title = title;
  return add(s, el("h2", null, title), ...kids);
}
const note = (text) => el("p", "note", text);

function table(cols, rows, cls) {
  const wrap = el("div", "scroll");
  const t = add(wrap, el("table", cls)).lastChild;
  if (cols) {
    const tr = add(t, el("thead")).lastChild.appendChild(el("tr"));
    for (const c of cols) tr.append(el("th", null, c));
  }
  const tb = t.appendChild(el("tbody"));
  for (const r of rows) {
    const tr = tb.appendChild(el("tr", r.cls || null));
    for (const c of r.cells || r) {
      const td = tr.appendChild(el("td"));
      if (r.span) td.colSpan = r.span;
      if (c instanceof Node) td.append(c); else td.textContent = c === null || c === undefined ? "" : String(c);
    }
  }
  return wrap;
}
function nameCell(r, withLabel) {
  const f = document.createDocumentFragment();
  add(f, el("b", null, String(r.sym || "").replace(/^\^/, "")));
  if (r.name && r.name !== r.sym) f.append(el("span", "sub", r.name));
  if (withLabel && r.label) f.append(el("span", "lab", r.label));
  return f;
}
// Phones hide 5d, vs 50d and RSI (style.css, table.px); the plain label gets its own full-width line.
function priceTable(rows, withLabel = true) {
  if (!rows || !rows.length) return note("no data");
  const out = [];
  for (const r of rows) {
    out.push({ cls: withLabel && r.label ? "haslab" : "", cells: [nameCell(r, false), num(r.last), pct(r.day), pct(r.d5),
      pct(r.m1), pct(r.vs50), pct(r.vs200), isNum(r.rsi) ? r.rsi.toFixed(0) : "-"] });
    if (withLabel && r.label) out.push({ cls: "lr", cells: [r.label], span: 8 });
  }
  return table(["Name", "Last", "Day", "5d", "1m", "vs 50d", "vs 200d", "RSI"], out, "px");
}
function bar(p, cls) {
  const s = el("span", "pct");
  const b = add(s, el("span", "bar")).lastChild;
  const i = el("i", cls);
  i.style.width = Math.max(2, Math.min(100, p)) + "%";
  b.append(i);
  s.append(" ", el("b", null, Math.round(p)));
  return s;
}

// ---- sections ----
function levels(m) {
  const s = m.spy;
  if (!s) return null;
  const lv = [["SPY now", s.last, null], ["20-day swing high", s.swing_hi20, null], ["50-day line", s.sma50, s.vs50],
    ["200-day line", s.sma200, s.vs200], ["20-day swing low", s.swing_lo20, null], ["52-week high", s.hi52, s.from_hi]];
  return panel("levels", "SPY key levels", table(["Level", "Price", "SPY vs it"], lv.map(([n, v, r]) => [
    n, num(v), isNum(r) ? pct(r) : "",
  ])));
}

function fear(m, g) {
  const kids = [el("p", "big", m.term || "-")];
  if (isNum(m.vix_ratio)) {
    kids.push(note(`VIX / VIX 3-month = ${m.vix_ratio.toFixed(2)} (under 0.9 calm, over 1.0 stress). ` +
      `VIX 9-day / VIX = ${isNum(m.vix9_ratio) ? m.vix9_ratio.toFixed(2) : "-"} (over 1.05 = near-term spike).`));
  }
  kids.push(priceTable(g.fear, false));
  return panel("fear", "Fear and VIX term", ...kids);
}

function breadth(m) {
  const p = el("p", "note");
  add(p, "Risk mood: ", el("b", null, m.risk || "-"), ". 1-month: Nasdaq vs staples ", pct(m.qqq_vs_xlp_1m),
    ", junk bonds vs Treasuries ", pct(m.hyg_vs_tlt_1m), " (positive = investors leaning into risk).");
  return panel("breadth", "Breadth and risk mood",
    el("p", "big", `${m.above50 ?? "-"} of ${m.sectors_n ?? "-"} sectors above their 50-day line, ${m.above200 ?? "-"} above the 200-day`),
    p);
}

function heatCell(v, scale) {
  const c = el("span");
  if (!isNum(v)) { c.textContent = "-"; c.className = "mute"; return c; }
  const a = Math.min(1, Math.abs(v) / scale) * 0.55 + 0.06;
  c.style.background = v >= 0 && Math.abs(v) >= 0.05 ? `rgba(34,224,122,${a.toFixed(2)})` : `rgba(255,107,107,${a.toFixed(2)})`;
  const r = Number(v.toFixed(1)) + 0;
  c.textContent = (r > 0 ? "+" : "") + r.toFixed(1) + "%";
  return c;
}
function sectors(g) {
  const rows = [...(g.sector || []), ...(g.semis || [])].sort((a, b) => (isNum(b.m1) ? b.m1 : -1e9) - (isNum(a.m1) ? a.m1 : -1e9));
  if (!rows.length) return null;
  const h = el("div", "heat");
  add(h, add(el("div", "hrow head"), el("span", null, "Sector"), el("span", null, "Day"), el("span", null, "5d"), el("span", null, "1m")));
  for (const r of rows) {
    const name = el("span");
    add(name, el("b", null, r.sym), " ", el("span", "mute", r.name && r.name !== r.sym ? r.name : ""));
    name.title = r.label || "";
    add(h, add(el("div", "hrow"), name, heatCell(r.day, 3), heatCell(r.d5, 6), heatCell(r.m1, 10)));
  }
  return panel("sectors", "Sectors heat", note("Best 1-month first. Brighter = bigger move."), h);
}

function factors(f) {
  if (!f || !f.rows) return null;
  const kids = [el("p", "big", "Stress dashboard: " + (f.stress_line || "-")),
    note("Bar = where today sits in its own last 20 years (0 = lowest, 100 = highest). \"Past\" = what $10,000 in SPY " +
      "made over the next 3 months when the gauge was in today's zone before, vs normal. Most gauges have no reliable " +
      "record: read them as context, not signals.")];
  const lg = el("div", "legend");
  for (const [c, t] of [["bs", "risky extreme"], ["bc", "calm extreme"], ["bn", "normal"], ["bg", "two-sided"]]) {
    add(lg, add(el("span"), el("i", c), t));
  }
  kids.push(lg);
  const ex = f.extra || {};
  let firstTheme = true;
  for (const th of f.themes || []) {
    const tr = f.rows.filter((r) => r.theme === th);
    if (!tr.length) continue;
    // one fold per theme (the first open): 34 gauges are a long scroll on a phone
    const fold = el("details", "theme");
    if (firstTheme) { fold.open = true; firstTheme = false; }
    const nStress = tr.filter((r) => r.flag === "stress").length;
    const sm = el("summary");
    add(sm, el("span", "th", th), " ", el("span", "mute", `${tr.length} gauges` + (nStress ? `, ${nStress} flash stress` : "")));
    fold.append(sm);
    kids.push(fold);
    if (th.startsWith("Credit")) {
      fold.append(note("Credit default swaps have no free live source. Best free stand-ins: junk and CCC spreads, junk " +
        "bonds vs Treasuries, and bank stocks vs the market."));
    }
    if (th.startsWith("AI") && ex.capex && Object.keys(ex.capex).length) {
      const parts = Object.entries(ex.capex).map(([k, v]) => `${k} ${isNum(v.ttm_capex_bn) ? v.ttm_capex_bn.toFixed(0) : "-"}`).join(", ");
      const yoy = Object.entries(ex.capex).filter(([, v]) => isNum(v.q_yoy)).map(([k, v]) => `${k} ${v.q_yoy > 0 ? "+" : ""}${v.q_yoy}%`).join(", ");
      const p = el("p", "note");
      add(p, "Last 12 months capex: ", el("b", null, "$" + (ex.capex_ttm_bn || 0).toLocaleString("en-US", { maximumFractionDigits: 0 }) + "bn"),
        ` (${parts}). Latest quarter vs a year ago: ${yoy}.`);
      fold.append(p);
    }
    for (const r of tr) {
      const cls = { stress: "bs", calm: "bc" }[r.flag] || (r.stress ? "bn" : "bg");
      const nd = isNum(r.nd) ? r.nd : 2;
      const g = el("div", "gauge");
      const n = el("div", "gn", r.name);
      if (r.as_of) n.append(" ", el("span", "mute", `(${String(r.as_of).slice(5)}${r.stale ? ", stale" : ""})`));
      let meaning = (r.meaning || "") + ".";
      if (r.key === "netliq" && isNum(ex.netliq_level_bn)) meaning += ` Level $${(ex.netliq_level_bn / 1000).toFixed(2)}tn.`;
      if (isNum(r.zone_3m) && isNum(r.all_3m)) {
        meaning += ` Past: ${usd(r.zone_3m)} vs ${usd(r.all_3m)} normal` +
          (r.record === "strong" || r.record === "some" ? ` (${r.record_text}).` : " (no reliable record).");
      } else if (r.record === "strong" || r.record === "some") {
        meaning += ` Record: ${r.record_text} (not in that zone now).`;
      }
      const meta = el("div", "gp");
      add(meta, isNum(r.pct) ? bar(r.pct, cls) : null, el("span", null, "1m chg " + fchg(r.chg_1m, r.unit, nd)),
        r.src ? el("span", null, r.src) : null);
      add(g, n, el("div", "gv", fval(r.value, r.unit, nd)), el("div", "gm", meaning), meta);
      fold.append(g);
    }
  }
  if (f.generated_utc) kids.push(note("Slow data, refreshed twice a day (last " + etTime(f.generated_utc) + ")."));
  return panel("factors", "Deep factors", ...kids);
}

function smTable(t) {
  const f = document.createDocumentFragment();
  const p = el("p", "note");
  p.append(el("b", null, t.title || ""));
  f.append(p);
  const rows = (t.rows || []).length ? t.rows : [{ cells: ["nothing this period"] }];
  f.append(table(t.cols || [], rows, "sm"));
  return f;
}
function smartmoney(s) {
  if (!s || !s.blocks) return null;
  const kids = [note("What big funds, company insiders, Congress, dark pools, option traders and fund flows are doing. " +
    "\"Past\" = how following that signal paid in our tests, in dollars per $10,000. Short version: none of these is a " +
    "reliable buy/sell signal on its own; read them as context.")];
  for (const b of s.blocks) {
    const h = el("h3", null, b.title || "");
    if (b.as_of) h.append(" ", el("span", "mute", `(as of ${b.as_of})`));
    kids.push(h);
    if (isNum(b.pct)) {
      const cls = b.pct > 25 && b.pct < 75 ? "bn" : b.pct >= 90 || b.pct <= 10 ? "bs" : "bg";
      const d = el("div", "note");
      add(d, "Percentile vs its own history ", bar(b.pct, cls));
      kids.push(d);
    }
    kids.push(el("p", "big", b.line || ""));
    if (b.paid) { const p = el("p", "note"); add(p, el("b", null, "Past: "), b.paid); kids.push(p); }
    const tabs = b.tables || [];
    if (tabs.length) {
      const d = el("details");
      d.append(el("summary", null, `Details (${tabs.length} ${tabs.length === 1 ? "table" : "tables"})`));
      for (const t of tabs) d.append(smTable(t));
      kids.push(d);
    }
    if (b.note) kids.push(note(b.note));
  }
  if (s.generated_utc) kids.push(note("Refreshed once a day (last " + etTime(s.generated_utc) + "). Sources: SEC 13F and Form 4, " +
    "House Clerk disclosures, FINRA, OCC, CFTC, ETF issuers, SqueezeMetrics, Yahoo."));
  return panel("smart", "Smart money", ...kids);
}

function calendar(cal) {
  const body = cal && cal.length
    ? table(null, cal.map((c) => ({ cls: c.major ? "maj" : "", cells: [`${c.dow || ""} ${String(c.date || "").slice(5)}`, c.time || "", c.event || ""] })), "cal")
    : note("Nothing scheduled.");
  return panel("calendar", "Next 10 days", note("Times ET. Fed meetings, CPI, jobs, PPI, minutes, ISM and market holidays."), body);
}

function newsList(items, now) {
  const ul = el("ul", "news");
  for (const n of items) {
    const li = ul.appendChild(el("li"));
    const href = safeHref(n.link);
    if (href) {
      const a = el("a", null, n.title);
      a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer";
      li.append(a);
    } else li.append(el("span", null, n.title));
    li.append(el("span", "sub", [n.source, ago(n.when, now)].filter(Boolean).join(", ")));
  }
  return ul;
}
function headlines(hl, now) {
  const news = hl.news || [], counts = hl.counts || {};
  const sorted = Object.entries(counts).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
  const chips = el("div", "chips");
  for (const [k, v] of sorted) add(chips, add(el("span", "chip"), k + " ", el("b", null, v)));
  const kids = [note(`${news.length} headlines in the last 24 hours, by topic (one headline can count twice):`), chips];
  const order = [...sorted.map(([k]) => k).filter((k) => k !== "Other"), "Other"];
  let first = true;
  for (const tp of order) {
    const items = news.filter((n) => (n.topics || []).includes(tp) || (tp === "Other" && !(n.topics || []).length));
    if (!items.length) continue;
    const d = el("details");
    if (first) { d.open = true; first = false; }
    add(d, el("summary", null, `${tp} (${items.length})`), newsList(items.slice(0, 15), now));
    kids.push(d);
  }
  const off = hl.official || [];
  if (off.length) {
    const d = el("details");
    add(d, el("summary", null, `Official releases, last 7 days (${off.length})`), newsList(off.slice(0, 15), now));
    kids.push(d);
  }
  return panel("news", "Headlines", ...kids);
}

function render(d) {
  const m = d.market || {}, g = d.groups || {}, now = new Date();
  $("read").textContent = m.line || "Market read unavailable this run.";
  const age = (now - new Date(d.generated_utc)) / 3600000;
  $("asof").textContent = "updated " + etTime(d.generated_utc) + (age > 72 ? " (old data)" : "");
  const secs = [
    levels(m), fear(m, g), breadth(m), sectors(g),
    panel("indexes", "Indexes and futures", priceTable([...(g.index || []), ...(g.futures || [])])),
    panel("mega", "Mega caps", priceTable(g.mega)),
    panel("lev", "Leveraged ETFs", note("3x funds move three times the daily move and lose ground in choppy markets."), priceTable(g.lev)),
    panel("cross", "Cross-asset", note("Bonds, dollar, oil, gold, crypto. The 10-year and T-bill rows are yields in %."), priceTable(g.cross)),
    factors(d.factors), smartmoney(d.smartmoney), calendar(d.calendar), headlines(d.headlines || {}, now),
  ].filter(Boolean);
  const box = $("sections"), jump = $("jump");
  box.replaceChildren(...secs);
  jump.replaceChildren(...secs.map((s) => { const a = el("a", null, s.dataset.title); a.href = "#" + s.id; return a; }));
}

fetch("data.json", { cache: "no-cache" })
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(render)
  .catch((e) => { console.error(e); $("read").textContent = ""; $("err").hidden = false; });
