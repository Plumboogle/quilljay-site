// QUILLJAY Markets: renders markets/data.json as a story. The headline, cards, "what changed" and chapter one-liners come
// from story.js (pure rules); the full tables sit behind "receipts". All text goes in with textContent (never innerHTML).
import { el, add, isNum, pct, num, signed, etTime, ago, table, chart, spark, bars, meter, openSheet, fold, note, chip, link, local, ordinal } from "./ui.js?v=20261219a";
import { verdict, cards, changes, takeaways, conditions, smartFact } from "./story.js?v=20261219a";

const $ = (id) => document.getElementById(id);
const dirOf = (v) => (v[v.length - 1] > v[0] ? "up" : v[v.length - 1] < v[0] ? "down" : "");

// ---------------------------------------------------------------- receipts (full detail)
function nameCell(r) {
  const f = document.createDocumentFragment();
  add(f, el("b", null, String(r.sym || "").replace(/^\^/, "")));
  if (r.name && r.name !== r.sym) f.append(el("span", "sub", r.name));
  return f;
}
function priceTable(rows, withLabel = true) {
  if (!rows || !rows.length) return note("no data");
  const out = [];
  for (const r of rows) {
    out.push({ cls: withLabel && r.label ? "haslab" : "", cells: [nameCell(r), num(r.last), pct(r.day), pct(r.d5),
      pct(r.m1), pct(r.vs50), pct(r.vs200), isNum(r.rsi) ? r.rsi.toFixed(0) : "-"] });
    if (withLabel && r.label) out.push({ cls: "lr", cells: [r.label], span: 8 });
  }
  return table(["Name", "Last", "Day", "5d", "1m", "vs 50d", "vs 200d", "RSI"], out, "px");
}
const src = (text) => el("p", "src", text);

function spyChart(d, n = 260) {
  const S = (d.series || {}).SPY;
  if (!S || !S.c || S.c.length < 5) return null;
  return chart([{ v: S.c.slice(-n), cls: "main", label: "SPY" }, { v: (S.sma50 || []).slice(-n), cls: "ref2", label: "50-day" },
    { v: (S.sma200 || []).slice(-n), cls: "ref", label: "200-day" }],
  { h: 150, hover: true, dates: (S.dates || []).slice(-n), title: "SPY over the last year with its 50- and 200-day lines", fmt: (v) => v.toFixed(2) });
}
function vixChart(d, n = 260) {
  const V = (d.series || {})["^VIX"];
  if (!V || !V.c || V.c.length < 5) return null;
  const S = (d.series || {}).SPY || {};
  const vv = V.c.slice(-n);
  const dates = S.dates && S.end === V.end && S.dates.length >= vv.length ? S.dates.slice(-vv.length) : null;
  return chart([{ v: vv, cls: "main", label: "VIX" }, { v: vv.map(() => 22), cls: "ref", label: "22 = high" },
    { v: vv.map(() => 16), cls: "ref2", label: "16 = calm" }], { h: 120, hover: true, dates, title: "VIX over the last year, with the 16 and 22 lines", fmt: (v) => v.toFixed(1) });
}

function trendReceipts(d) {
  const m = d.market || {}, s = m.spy || {}, g = d.groups || {};
  const f = document.createDocumentFragment();
  const lv = [["SPY now", s.last, null], ["20-day swing high", s.swing_hi20, null], ["50-day line", s.sma50, s.vs50],
    ["200-day line", s.sma200, s.vs200], ["20-day swing low", s.swing_lo20, null], ["52-week high", s.hi52, s.from_hi]];
  add(f, spyChart(d), el("h3", null, "Key levels"),
    table(["Level", "Price", "SPY vs it"], lv.map(([n, v, r]) => [n, num(v), isNum(r) ? pct(r) : ""])),
    el("h3", null, "Indexes and futures"), priceTable([...(g.index || []), ...(g.futures || [])]),
    el("h3", null, "Mega caps"), priceTable(g.mega),
    el("h3", null, "Leveraged ETFs"), note("3x funds move three times the daily move and lose ground in choppy markets."), priceTable(g.lev),
    src("Daily bars from Yahoo Finance; may lag 15 minutes or more."));
  return f;
}
function fearReceipts(d) {
  const m = d.market || {}, g = d.groups || {};
  const f = document.createDocumentFragment();
  add(f, vixChart(d), el("p", "big", "Term structure: " + (m.term || "-")));
  if (isNum(m.vix_ratio)) {
    f.append(note(`VIX / VIX 3-month = ${m.vix_ratio.toFixed(2)} (under 0.9 calm, over 1.0 stress). ` +
      `VIX 9-day / VIX = ${isNum(m.vix9_ratio) ? m.vix9_ratio.toFixed(2) : "-"} (over 1.05 = near-term spike).`));
  }
  add(f, priceTable(g.fear, false), src("Cboe indexes via Yahoo Finance."));
  return f;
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
function sectorReceipts(d) {
  const g = d.groups || {}, m = d.market || {};
  const rows = [...(g.sector || []), ...(g.semis || [])].sort((a, b) => (isNum(b.m1) ? b.m1 : -1e9) - (isNum(a.m1) ? a.m1 : -1e9));
  const f = document.createDocumentFragment();
  const h = el("div", "heat");
  add(h, add(el("div", "hrow head"), el("span", null, "Sector"), el("span", null, "Day"), el("span", null, "5d"), el("span", null, "1m")));
  for (const r of rows) {
    const name = el("span");
    add(name, el("b", null, r.sym), " ", el("span", "mute", r.name && r.name !== r.sym ? r.name : ""));
    name.title = r.label || "";
    add(h, add(el("div", "hrow"), name, heatCell(r.day, 3), heatCell(r.d5, 6), heatCell(r.m1, 10)));
  }
  const p = el("p", "note");
  add(p, "Risk mood: ", el("b", null, m.risk || "-"), ". 1-month: Nasdaq vs staples ", pct(m.qqq_vs_xlp_1m),
    ", junk bonds vs Treasuries ", pct(m.hyg_vs_tlt_1m), " (positive = investors leaning into risk).");
  add(f, note("Best 1-month first. Brighter = bigger move."), h, p,
    note(`${m.above50 ?? "-"} of ${m.sectors_n ?? "-"} sectors above their 50-day line, ${m.above200 ?? "-"} above the 200-day.`), src("Sector ETFs, Yahoo Finance."));
  return f;
}
function smTable(t) {
  const f = document.createDocumentFragment();
  f.append(el("p", "tt", t.title || ""));
  const rows = (t.rows || []).length ? t.rows : [{ cells: ["nothing this period"] }];
  f.append(table(t.cols || [], rows, "sm"));
  return f;
}
function blockReceipts(b) {
  const f = document.createDocumentFragment();
  if (isNum(b.pct)) {
    const d = el("div", "pctline");
    add(d, el("span", "mute", "vs its own history"), meter(b.pct), el("b", null, ordinal(b.pct) + " percentile"));
    f.append(d);
  }
  f.append(el("p", "big", b.line || ""));
  if (b.paid) { const p = el("p", "note"); add(p, el("b", null, "Did following it pay? "), b.paid); f.append(p); }
  for (const t of b.tables || []) f.append(smTable(t));
  if (b.note) f.append(note(b.note));
  if (b.as_of) f.append(src(`As of ${b.as_of}.`));
  return f;
}
function smartReceipts(d) {
  const s = d.smartmoney || {};
  const f = document.createDocumentFragment();
  f.append(note("What big funds, company insiders, Congress, dark pools, option traders and fund flows are doing. " +
    "\"Did it pay\" = how following that signal did in our tests, in dollars per $10,000."));
  for (const b of s.blocks || []) {
    f.append(el("h3", null, b.title || ""));
    f.append(blockReceipts(b));
  }
  if (s.generated_utc) f.append(src("Refreshed once a day (last " + etTime(s.generated_utc) + "). Sources: SEC 13F and Form 4, " +
    "House Clerk disclosures, FINRA, OCC, CFTC, ETF issuers, SqueezeMetrics, Yahoo."));
  return f;
}
const fchg = (v, unit, nd) => {
  if (!isNum(v)) return "-";
  const u = { "%": " pp", "% m/m": " pp", pp: " pp", "% net": " pp", "% of OI": " pp" }[unit] || "";
  return signed(v, nd, u);
};
function fval(v, unit, nd) {
  if (!isNum(v)) return "-";
  const fx = (x) => x.toLocaleString("en-US", { minimumFractionDigits: nd, maximumFractionDigits: nd });
  if (unit === "$bn") return (v >= 0 ? "+" : "") + fx(v) + " $bn";
  if (unit === "%" || unit === "% m/m") return v.toFixed(nd) + (unit === "%" ? "%" : "% m/m");
  return fx(v) + ({ pp: " pp", "% net": "% net", "% of OI": "% of OI", z: " z", x: "x" }[unit] || "");
}
const usd0 = (v) => (v >= 0 ? "+" : "-") + "$" + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 });
function deepReceipts(d) {
  const fx = d.factors || {}, ex = fx.extra || {}, sp = fx.sparks || {};
  const f = document.createDocumentFragment();
  f.append(note("Marker = where today sits in its own last 20 years (left = lowest, right = highest); red = at a risky extreme. " +
    "Line = the last 3 years. Most gauges have no reliable record: context, not signals."));
  for (const th of fx.themes || []) {
    const tr = (fx.rows || []).filter((r) => r.theme === th);
    if (!tr.length) continue;
    f.append(el("h3", null, th));
    if (th.startsWith("AI") && ex.capex && Object.keys(ex.capex).length) {
      const parts = Object.entries(ex.capex).map(([k, v]) => `${k} ${isNum(v.ttm_capex_bn) ? v.ttm_capex_bn.toFixed(0) : "-"}`).join(", ");
      f.append(note(`Last 12 months capex: $${(ex.capex_ttm_bn || 0).toLocaleString("en-US", { maximumFractionDigits: 0 })}bn (${parts}).`));
    }
    for (const r of tr) {
      const nd = isNum(r.nd) ? r.nd : 2;
      const g = el("div", "gauge" + (r.flag === "stress" ? " hot" : ""));
      const n = el("div", "gn", r.name);
      if (r.as_of) n.append(" ", el("span", "mute", `(${String(r.as_of).slice(5)}${r.stale ? ", stale" : ""})`));
      let meaning = (r.meaning || "") + ".";
      if (isNum(r.zone_3m) && isNum(r.all_3m)) {
        meaning += ` Past: $10k in SPY made ${usd0(r.zone_3m)} over 3 months from this zone vs ${usd0(r.all_3m)} normally` +
          (r.record === "strong" || r.record === "some" ? ` (${r.record_text}).` : " (no reliable record).");
      }
      const meta = el("div", "gp");
      add(meta, isNum(r.pct) ? meter(r.pct, r.flag === "stress" ? "hot" : r.flag === "calm" ? "calm" : "norm") : null,
        el("span", null, "1m " + fchg(r.chg_1m, r.unit, nd)), r.src ? el("span", null, r.src) : null);
      const s = sp[r.key];
      add(g, n, el("div", "gv", fval(r.value, r.unit, nd)),
        s && s.v && s.v.length > 2 ? add(el("div", "gs"), spark(s.v, { cls: "main", h: 26, noDot: true, title: r.name + ", last 3 years" })) : null,
        el("div", "gm", meaning), meta);
      f.append(g);
    }
  }
  if (fx.generated_utc) f.append(src("FRED/ALFRED, Cboe, CFTC, SEC and others. Slow data, refreshed twice a day (last " + etTime(fx.generated_utc) + ")."));
  return f;
}
function crossReceipts(d) {
  const f = document.createDocumentFragment();
  add(f, note("Bonds, dollar, oil, gold, crypto. The 10-year and T-bill rows are yields in %."), priceTable((d.groups || {}).cross), src("Yahoo Finance."));
  return f;
}
function calendarList(cal) {
  return cal && cal.length
    ? table(null, cal.map((c) => ({ cls: c.major ? "maj" : "", cells: [`${c.dow || ""} ${String(c.date || "").slice(5)}`, c.time || "", c.event || ""] })), "cal")
    : note("Nothing scheduled.");
}
function newsList(items, now) {
  const ul = el("ul", "news");
  for (const n of items) {
    const li = ul.appendChild(el("li"));
    li.append(link(n.title, n.link));
    li.append(el("span", "sub", [n.source, ago(n.when, now)].filter(Boolean).join(", ")));
  }
  return ul;
}
function newsReceipts(hl, now) {
  const news = hl.news || [], counts = hl.counts || {};
  const sorted = Object.entries(counts).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
  const f = document.createDocumentFragment();
  const order = [...sorted.map(([k]) => k).filter((k) => k !== "Other"), "Other"];
  for (const tp of order) {
    const items = news.filter((n) => (n.topics || []).includes(tp) || (tp === "Other" && !(n.topics || []).length));
    if (!items.length) continue;
    f.append(el("h3", null, `${tp} (${items.length})`), newsList(items.slice(0, 12), now));
  }
  const off = hl.official || [];
  if (off.length) f.append(el("h3", null, `Official releases, last 7 days (${off.length})`), newsList(off.slice(0, 12), now));
  return f;
}

// ---------------------------------------------------------------- the story
function heroCard(c, open) {
  const b = el("button", "hc " + (c.tone || ""));
  b.type = "button";
  b.setAttribute("aria-label", `${c.label}: ${c.value}, ${c.line}. Open receipts.`);
  add(b, el("span", "hl", c.label), el("span", "hv", c.value), el("span", "hs", c.line));
  if (c.spark && c.spark.v && c.spark.v.length > 2) {
    const sp = spark(c.spark.v, { ref: c.spark.ref, h: 30, noDot: true, cls: c.neutral ? "main" : undefined });
    sp.classList.add("hsp");
    b.append(sp);
  } else if (isNum(c.pct)) {
    const mt = meter(c.pct);
    mt.classList.add("hsp");
    b.append(mt);
  }
  b.append(el("span", "hr", "receipts"));
  b.addEventListener("click", open);
  return b;
}

function chapter(id, n, title, take, visual, receipts) {
  const s = el("section", "ch");
  s.id = id;
  const head = el("div", "chh");
  add(head, el("span", "chn", String(n).padStart(2, "0")), el("h2", null, title));
  add(s, head, take ? el("p", "take", take) : null, visual, receipts ? fold("Receipts", receipts) : null);
  return s;
}

function render(d) {
  const now = new Date();
  const V = verdict(d), T = takeaways(d), g = d.groups || {};
  const age = (now - new Date(d.generated_utc)) / 3600000;
  $("asof").textContent = etTime(d.generated_utc) + (age > 72 ? " (old data)" : "");
  $("verdict").textContent = V.head;
  $("verdict").className = "verdict " + (V.tone || "");
  $("sub").textContent = V.sub;

  const R = {
    trend: ["Trend & levels", () => trendReceipts(d)], fear: ["Fear & volatility", () => fearReceipts(d)],
    sectors: ["Sectors & rotation", () => sectorReceipts(d)], smart: ["Smart money", () => smartReceipts(d)],
    deep: ["Credit & deep gauges", () => deepReceipts(d)],
  };
  const blocks = Object.fromEntries(((d.smartmoney && d.smartmoney.blocks) || []).map((b) => [b.key, b]));
  $("cards").replaceChildren(...cards(d).map((c) => heroCard(c, () => {
    if (c.block && blocks[c.block]) openSheet(blocks[c.block].title || c.label, () => blockReceipts(blocks[c.block]), c.line);
    else if (R[c.chapter]) openSheet(R[c.chapter][0], R[c.chapter][1], `${c.label}: ${c.value}, ${c.line}`);
  })));

  // what changed
  const ch = changes(d);
  const ul = el("ul", "changes");
  for (const c of ch) add(ul, add(el("li", c.tone ? "c-" + c.tone : null), el("i"), el("span", null, c.text)));
  const wc = $("changed");
  wc.replaceChildren(el("h2", "kick", "What changed"), ul);
  wc.hidden = !ch.length;

  // TODAY forecast (made before the open, locked at 09:30, graded the next morning)
  const td = d.today;
  $("today").hidden = !(td && td.lines && td.lines.length);
  if (td && td.lines) {
    const fw = td.forward || {}, ck = td.check || {};
    const when = td.frozen ? `Locked at ${String(td.frozen_at || "").slice(11)} ET, before the open.` : `As of ${String(td.made_et || "").slice(11)} ET; updates until 9:30.`;
    const rec = fw.sessions ? `Track record (${fw.sessions} days): direction right ${fw.dir_hit_pct}%, range inside the band ${fw.range_in_band_pct}%, day type right ${fw.type_hit_pct}%.` : "Track record starts with this session; each forecast is graded the next morning.";
    const past = isNum(ck.range_corr) ? `Tested on ${Number(ck.sessions).toLocaleString()} past days: the range call has real skill; day type and direction did no better than guessing.` : "";
    $("today").replaceChildren(el("h2", "kick", `Today (${td.session}): what to expect`), ...td.lines.map((x) => el("p", "take", x)), el("p", "cap", [when, rec, past].join(" ")));
  }

  // RESEARCH results (hand-written plain-English summaries; paper $ only)
  const rs = d.research;
  const ents = (rs && Array.isArray(rs.entries)) ? rs.entries : [];
  $("research").hidden = !ents.length;
  if (ents.length) {
    const tag = { pass: ["passed", "up"], lead: ["lead", "lead"], no: ["no edge", "no"] };
    const n = (v) => ents.filter((e) => e.verdict === v).length;
    const last = ents[0].date || "";
    const ul = el("ul", "rlist");
    for (const e of ents) {
      const [word, cls] = tag[e.verdict] || ["?", "no"];
      const li = el("li");
      add(li, add(el("div", "rh"), el("span", "chip rv " + cls, word), el("b", null, e.title)),
        el("p", "rl", e.line),
        e.tracking ? el("p", "cap", "Paper-tracked as " + e.tracking + (e.date ? " · tested " + e.date : "")) : el("p", "cap", e.date ? "Tested " + e.date : ""));
      ul.append(li);
    }
    const sum = `${ents.length} tests (latest ${last}): ${n("pass")} passed, ${n("lead")} leads, ${n("no")} no edge`;
    $("research").replaceChildren();
    add($("research"), el("h2", "kick", "Research: what we tested"),
      rs.goal ? el("p", "take", rs.goal) : null, rs.tracking ? el("p", "cap", rs.tracking) : null,
      fold(sum, () => ul));
  }

  // chapters
  const secs = (g.sector || []).filter((r) => isNum(r.m1)).sort((a, b) => b.m1 - a.m1);
  const sm = ((d.smartmoney && d.smartmoney.blocks) || []).filter((b) => isNum(b.pct));
  const smStrip = el("div", "strip");
  for (const b of sm) {
    const f = smartFact(b);
    const r = el("button", "srow");
    r.type = "button";
    add(r, el("span", "sl", f.label), meter(b.pct), el("span", "sv", ordinal(b.pct)));
    r.addEventListener("click", () => openSheet(b.title || f.label, () => blockReceipts(b), f.line));
    smStrip.append(r);
  }
  const fr = (d.factors && d.factors.rows) || [];
  const deepStrip = el("div", "dots");
  for (const r of fr) {
    const i = el("i", r.flag === "stress" ? "hot" : r.flag === "calm" ? "calm" : "");
    i.title = r.name;
    deepStrip.append(i);
  }
  const deepVis = fr.length ? add(el("div", "deepvis"), deepStrip, el("p", "cap", "one square per gauge: red = stress, green = calm extreme, grey = normal")) : null;
  const cross = (g.cross || []).filter((r) => !/\^IRX|DX-Y|ETH/.test(r.sym));
  const sr = d.series || {};
  const multiples = el("div", "multi");
  for (const r of cross) {
    const c = (sr[r.sym] || {}).c;
    const cell = el("div", "mcell");
    const cv = (c || []).filter(isNum);
    const ch3 = cv.length > 2 ? (/\^/.test(r.sym) ? null : (cv[cv.length - 1] / cv[0] - 1) * 100) : r.m1;
    add(cell, add(el("div", "mh"), el("b", null, r.name), /\^/.test(r.sym) && cv.length > 2 ? el("span", dirOf(cv), signed(cv[cv.length - 1] - cv[0], 2, " pts")) : pct(ch3)),
      cv.length > 2 ? spark(c, { h: 28, noDot: true, title: r.name + ", last 3 months" }) : null);
    multiples.append(cell);
  }
  const hl = d.headlines || {};
  const chipsBox = el("div", "chips");
  for (const [k, v] of Object.entries(hl.counts || {}).filter(([, v]) => v).sort((a, b) => b[1] - a[1])) add(chipsBox, add(el("span", "chip"), k + " ", el("b", null, v)));
  const top3 = el("ul", "news lead");
  for (const n of (hl.news || []).filter((x) => (x.topics || []).some((t) => t !== "Other")).slice(0, 3)) {
    const li = top3.appendChild(el("li"));
    add(li, link(n.title, n.link), el("span", "sub", [n.source, ago(n.when, now)].filter(Boolean).join(", ")));
  }

  const chapters = [
    chapter("trend", 1, "Trend & levels", T.trend, spyChart(d), () => trendReceipts(d)),
    chapter("fear", 2, "Fear & volatility", T.fear, vixChart(d), () => fearReceipts(d)),
    chapter("sectors", 3, "Sectors & rotation", T.sectors,
      secs.length ? add(el("div"), el("p", "cap", "1-month change"), bars(secs.map((r) => ({ label: r.sym, sub: r.name, v: r.m1 })))) : null, () => sectorReceipts(d)),
    chapter("smart", 4, "Smart money", T.smart, sm.length ? add(el("div"), el("p", "cap", "where each gauge sits vs its own history; tap one"), smStrip) : null, () => smartReceipts(d)),
    chapter("deep", 5, "Credit & deep gauges", T.deep, deepVis, () => deepReceipts(d)),
    chapter("cross", 6, "Bonds, dollar, oil, gold, crypto", T.cross, cross.length ? add(el("div"), el("p", "cap", "last 3 months and the change over them (yields in percentage points)"), multiples) : null, () => crossReceipts(d)),
    chapter("calendar", 7, "Calendar", T.calendar, null, () => add(document.createDocumentFragment(), note("Times ET. Fed meetings, CPI, jobs, PPI, minutes, ISM and market holidays."), calendarList(d.calendar))),
    chapter("news", 8, "Headlines", T.news, add(el("div"), chipsBox, top3), () => newsReceipts(hl, now)),
  ];
  $("chapters").replaceChildren(...chapters);
  const short = { trend: "Trend", fear: "Fear", sectors: "Sectors", smart: "Smart money", deep: "Deep gauges", cross: "Cross-asset", calendar: "Calendar", news: "News" };
  $("jump").replaceChildren(...chapters.map((s) => local(short[s.id] || s.id, "#" + s.id)));

  // bridge to the strategies page
  const cs = el("div", "chips");
  for (const c of conditions(d)) cs.append(chip(c.text, c.tone));
  $("bridge").replaceChildren(el("h2", "kick", "What this means for strategies"),
    el("p", "take", "Different ideas work in different markets. The strategy board ranks its ideas by how they did on past days with these same conditions, and by their recent form."),
    cs, local("See what fits today", "strategies/", "cta"));
}

fetch("data.json", { cache: "no-cache" })
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(render)
  .catch((e) => { console.error(e); $("verdict").textContent = ""; $("err").hidden = false; });
