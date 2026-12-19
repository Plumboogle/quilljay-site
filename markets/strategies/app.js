// QUILLJAY Strategies: renders markets/board.json (the strategy board). All text goes in with textContent (never
// innerHTML). Paper results only: nothing here is a real account or an order.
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
const int = (v) => Math.round(Math.abs(v)).toLocaleString("en-US");
const usdS = (v) => (isNum(v) ? (v > 0 ? "+" : v < 0 ? "-" : "") + "$" + int(v) : "-");
function usd(v) { // coloured signed dollars
  if (!isNum(v)) return el("span", "mute", "-");
  return el("span", v > 0 ? "up" : v < 0 ? "down" : "", usdS(v));
}
const plain = (v) => (isNum(v) ? "$" + int(v) : "-");
const note = (text) => el("p", "note", text);
function table(cols, rows, cls) {
  const wrap = el("div", "scroll");
  const t = wrap.appendChild(el("table", cls));
  const tr = t.appendChild(el("thead")).appendChild(el("tr"));
  for (const c of cols) tr.append(el("th", null, c));
  const tb = t.appendChild(el("tbody"));
  for (const r of rows) {
    const row = tb.appendChild(el("tr"));
    for (const c of r) {
      const td = row.appendChild(el("td"));
      if (c instanceof Node) td.append(c); else td.textContent = c === null || c === undefined ? "" : String(c);
    }
  }
  return wrap;
}
const etDay = (iso) => {
  const d = new Date(String(iso) + "T12:00:00Z");
  return isNaN(d) ? String(iso || "") : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
};
const fam = (k) => String(k || "").replace(/_/g, " ");

// A version id "SYM|family|signal|filter|strike|exit" (options) or "SYM|family|signal|exit" -> name + details
function versionCell(sym, family, parts) {
  const f = document.createDocumentFragment();
  add(f, el("span", "vn", `${sym} ${fam(family)}`), el("span", "vs", parts.filter(Boolean).join(" / ")));
  return f;
}
function idCell(id) {
  const p = String(id || "").split("|");
  return versionCell(p[0], p[1], p.slice(2));
}

// ---- picker names ----
const SCORE = {
  hot5: "hot last 5 days", hot20: "hot last 20 days", hot60: "hot last 60 days", mom: "P&L momentum",
  regime: "days like tomorrow", rmc60: "beat coin flip, 60 days", rmc120: "beat coin flip, 120 days", combo: "blend",
  ml: "model", random: "random", coldskip_random: "random minus coldest 10%", all: "all strategies",
  coldskip_all: "all minus coldest 10%",
};
const DIV = { none: "top", cap1: "1 per family, top", corr: "diverse, top" };
const POOL = { opt: "Options", daily: "Daily" };
const isBase = (p) => /random|all/.test(p.score || "");
function pickerName(p) {
  const pool = p.pool || String(p.name || p.picker).split(":")[0];
  const [, score, div, n] = String(p.name || p.picker).split(":");
  const base = /random|all/.test(score);
  const what = base ? `${SCORE[score] || score}, ${String(n).slice(1)} ${score.includes("all") ? "contracts" : "picks"}`
    : `${SCORE[score] || score}, ${DIV[div] || div} ${String(n).slice(1)}`;
  return `${POOL[pool] || pool}: ${what}`;
}

// ---- small UI pieces (all built with createElement / textContent) ----
function tag(cls, text) { return el("span", "tag " + cls, text); }
function fold(label, ...kids) { // a closed "more" fold
  const d = el("details", "more");
  return add(d, el("summary", null, label), ...kids);
}
// Tabs: one body at a time, each built the first time it is shown.
function tabs(name, items, start = 0) {
  const wrap = el("div", "tabset");
  const bar = wrap.appendChild(el("div", "tabs"));
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", name);
  const body = wrap.appendChild(el("div", "tabbody"));
  body.setAttribute("role", "tabpanel");
  const built = new Map();
  const btns = items.map((it, i) => {
    const b = el("button", "tab", it.label);
    b.type = "button";
    b.setAttribute("role", "tab");
    b.addEventListener("click", () => show(i));
    return b;
  });
  function show(i) {
    btns.forEach((b, j) => b.setAttribute("aria-selected", String(i === j)));
    if (!built.has(i)) built.set(i, items[i].build());
    body.replaceChildren(built.get(i));
  }
  bar.append(...btns);
  show(start);
  return wrap;
}
// Show the first n table rows, with a button for the rest.
function clipRows(wrap, n, what) {
  const rows = wrap.querySelectorAll("tbody tr");
  if (rows.length <= n) return wrap;
  const f = document.createDocumentFragment();
  rows.forEach((r, i) => { if (i >= n) r.hidden = true; });
  const b = el("button", "showall", `Show all ${rows.length} ${what}`);
  b.type = "button";
  b.addEventListener("click", () => {
    const open = b.dataset.open !== "1";
    rows.forEach((r, i) => { if (i >= n) r.hidden = !open; });
    b.dataset.open = open ? "1" : "0";
    b.textContent = open ? `Show top ${n} only` : `Show all ${rows.length} ${what}`;
  });
  add(f, wrap, b);
  return f;
}
// One <details> of a group open at a time (the name attribute does this natively; this covers older browsers).
function exclusive(group) {
  group.forEach((d) => d.addEventListener("toggle", () => {
    if (d.open) group.forEach((o) => { if (o !== d && o.open) o.open = false; });
  }));
}
function titleWith(title, ...tags) {
  const h = el("h2", null, title);
  for (const t of tags) h.append(" ", t);
  return h;
}
function section(id, title, h2, ...kids) {
  const s = el("section", "panel");
  s.id = id;
  s.dataset.title = title;
  return add(s, h2, ...kids);
}

// ---- sections ----
function honest(d) {
  const rows = (d.pickers && d.pickers.rows) || [];
  const real = (pool) => rows.filter((p) => p.pool === pool && !isBase(p));
  const beat = (rs) => rs.filter((p) => isNum(p.lockbox_total) && isNum(p.lockbox_random) && p.lockbox_total > p.lockbox_random).length;
  const made = (rs) => rs.filter((p) => isNum(p.lockbox_total) && p.lockbox_total > 0).length;
  const o = real("opt"), y = real("daily");
  const frozen = rows.filter((p) => p.featured);
  const lost = frozen.filter((p) => isNum(p.lockbox_total) && p.lockbox_total < 0).length;
  const worse = frozen.filter((p) => isNum(p.lockbox_total) && isNum(p.lockbox_random) && p.lockbox_total < p.lockbox_random).length;
  const list = (...items) => {
    const ul = el("ul", "verdict");
    for (const k of items) ul.append(add(el("li"), ...k));
    return ul;
  };
  const main = list(
    [el("b", null, "Picking has not worked yet. "),
      `${frozen.length} pickers were frozen on ${String(d.pickers.frozen_at || "").slice(0, 10)} using 2011-2025 data, then run once ` +
      `on 2026, blind: ${lost} of ${frozen.length} lost money and ${worse} of ${frozen.length} did worse than random picks.`],
    [el("b", null, "Leaderboards and families are in-sample: "),
      "the best of thousands of versions, chosen after the fact. Some look great by luck alone. A menu of ideas, not proof."],
    [el("b", null, "\"Not blind\" pickers "), "were chosen after seeing 2026, so their 2026 numbers flatter them. " +
      "The real test runs forward on paper from Mon 2026-12-21, on days nobody has seen yet."]);
  const more = [list(
    [`Options: ${beat(o)} of ${o.length} pickers beat random picks in 2026, and ${made(o)} of ${o.length} made money. ` +
      "The average option strategy loses money after costs, and picking did not escape that."],
    [`Daily books (ETFs, stocks, crypto): ${beat(y)} of ${y.length} pickers beat random in 2026, but almost every gain ` +
      "disappears without its 5 best days, and much of it came from holding leveraged ETFs and crypto in a rising year."])];
  const ic = (d.pickers && d.pickers.model_ic) || {};
  const icTxt = Object.entries(ic).filter(([, v]) => v && isNum(v.dev)).map(([k, v]) =>
    `${POOL[k] || k} ${v.dev.toFixed(3)} on development data, ${isNum(v.lockbox) ? v.lockbox.toFixed(3) : "-"} in 2026`).join("; ");
  if (icTxt) more.push(note(`How well the model sorts strategies by next-day dollars (rank correlation; 0 = no skill, 1 = perfect): ${icTxt}.`));
  return section("honest", "Read this first", titleWith("Read this first"), main, fold("More: options vs daily books, model skill", ...more));
}

function slate(d) {
  const s = d.slate || {};
  const np = s.next_preopen || {};
  const kids = [
    el("p", "big", `For ${etDay(s.session)}: experimental paper picks, not advice`),
    note("Blind = frozen before the 2026 test; not blind = chosen after seeing 2026. Tap a picker, then a pick for its reason."),
    fold("Setup and tomorrow's market", note(`What a few frozen pickers chose for the next session from data through ${(s.data_through || {}).daily || "-"}. ` +
      `Tomorrow before the open: SPY ${np.spy200 || "-"} its 200-day line, VIX ${np.vix || "-"}` +
      (isNum(np.vix_prev) ? ` (last close ${np.vix_prev.toFixed(2)})` : "") + (np.event_name ? `, ${np.event_name} day` : "") +
      ". Options picks are 1 contract each; daily picks split $1,000 evenly and are held 5 sessions.")),
  ];
  const cards = [];
  let opened = false;
  for (const f of s.featured || []) {
    const c = el("details", "card");
    c.setAttribute("name", "slate");
    if (f.blind && !opened) { c.open = true; opened = true; } // first blind picker
    const t = el("summary");
    const meta = el("span", "cm");
    add(meta, tag(f.blind ? "blind" : "notblind", f.blind ? "blind" : "not blind"), " 2026 ", usd(f.lockbox_total),
      " vs random ", usd(f.lockbox_random), el("span", "mute", `, ${(f.picks || []).length} picks`));
    add(t, el("span", "ct", pickerName(f)), meta);
    c.append(t);
    const rec = el("div", "rec");
    const unit = f.pool === "opt" ? "" : " per $1,000";
    add(rec, add(el("span"), "development ", el("b", null, usdS(f.dev_per_year) + "/yr" + unit)),
      isNum(f.forward_total) ? add(el("span"), "forward ", el("b", null, usdS(f.forward_total))) : null);
    c.append(rec);
    if (f.what) c.append(fold("How it picks", note(f.what)));
    const ol = el("ol", "picks");
    for (const p of f.picks || []) {
      const li = ol.appendChild(el("li"));
      if (p.why) {
        const pd = li.appendChild(el("details", "pick"));
        pd.append(add(el("summary"), idCell(p.id)), el("p", "why", p.why));
      } else li.append(idCell(p.id));
    }
    c.append(ol);
    cards.push(c);
  }
  exclusive(cards);
  return section("picks", "Tomorrow's picks", titleWith("Tomorrow's picks", tag("notblind", "paper, not advice")), ...kids, ...cards);
}

function pickers(d) {
  const rows = (d.pickers && d.pickers.rows) || [];
  const items = [];
  for (const pool of ["opt", "daily"]) {
    const rs = rows.filter((p) => p.pool === pool).sort((a, b) => (b.dev_per_year ?? -1e12) - (a.dev_per_year ?? -1e12));
    if (!rs.length) continue;
    items.push({
      label: `${POOL[pool]} (${rs.length})`,
      build: () => {
        const body = rs.map((p) => {
          const n = document.createDocumentFragment();
          n.append(el("span", "vn", pickerName(p).replace(/^[^:]*: /, "")));
          if (p.featured) n.append(tag("blind", "frozen pick"));
          if (p.watch) n.append(tag("notblind", "watch, not blind"));
          if (isBase(p)) n.append(tag("base", "baseline"));
          return [n, usd(p.dev_per_year), usd(p.dev_random_per_year), usd(p.lockbox_total), usd(p.lockbox_random),
            isNum(p.lockbox_beats_random_pct) ? Math.round(p.lockbox_beats_random_pct) + "%" : "-", plain(p.lockbox_worst_dd)];
        });
        const nb = rs.filter((p) => !isBase(p));
        const won = nb.filter((p) => isNum(p.lockbox_total) && isNum(p.lockbox_random) && p.lockbox_total > p.lockbox_random).length;
        const made = nb.filter((p) => isNum(p.lockbox_total) && p.lockbox_total > 0).length;
        const f = document.createDocumentFragment();
        const st = el("p", "fstat");
        add(st, "In the blind 2026 test ", el("b", null, `${won} of ${nb.length}`), " beat random and ",
          el("b", null, `${made} of ${nb.length}`), " made money. ", pool === "opt" ? "$ per contract-slate." : "$ per $1,000.");
        add(f, st, clipRows(table(["Picker", "Dev $/yr", "Random dev/yr", "2026 blind", "Random 2026", "Beat % of random", "2026 worst drop"], body, "pk"), 5, "pickers"));
        return f;
      },
    });
  }
  return section("pickers", "The picker test", titleWith("The picker test", tag("blind", "2026 = blind")),
    note("Each picker chooses a slate every evening. Sorted by Dev (the years it was designed on, per year); " +
      "compare with 2026, the blind test run once, and Random, random slates of the same size."),
    fold("Details", note("Development years: options mid-2024 to 2025, daily books 2014-2025. Beat % = share of random " +
      "slates the picker beat in 2026. Phones show fewer columns; turn the phone or use a wider screen for all of them.")),
    items.length ? tabs("Picker pools", items) : null);
}

function vrow(v, cols) {
  const r = Object.fromEntries(cols.map((c, i) => [c, v[i]]));
  return [versionCell(r.sym, r.family, [r.signal, r.filter, r.strike, r.exit]), usd(r.all), usd(isNum(r.all) && isNum(r.coin_all) ? r.all - r.coin_all : null),
    usd(r.y2026), usd(r.y2026_ex5), usd(r.l60), plain(r.worst_dd), isNum(r.trades) ? r.trades.toLocaleString("en-US") : "-"];
}
const LB_COLS = ["Version", "Total", "vs coin flip", "2026", "2026 w/o best 5 days", "Last 60 days", "Worst drop", "Trades"];
const SHORT = { opt: "0DTE", swing: "Swing", xasset: "Cross-asset", stocks: "Stocks", crypto: "Crypto" };
const bookLabel = (b) => SHORT[b.key] || b.title;

function leaders(d) {
  const items = (d.books || []).filter((b) => (b.top || []).length).map((b) => ({
    label: bookLabel(b),
    build: () => {
      const f = document.createDocumentFragment();
      add(f, el("p", "fstat", `${b.title} (${b.unit}, since ${b.since}): ${b.versions.toLocaleString("en-US")} versions; ` +
        `${b.made_money.toLocaleString("en-US")} made money in total; median ${usdS(b.median_all)}.`),
        clipRows(table(LB_COLS, b.top.map((v) => vrow(v, d.vcols)), "lb"), 5, "versions"));
      return f;
    },
  }));
  return section("leaders", "Leaderboards", titleWith("Leaderboards", tag("notblind", "in-sample")),
    note("Best versions by total dollars after costs, chosen after the fact from many tries: expect the future to be worse."),
    fold("Columns", note("Total = since the book's first day. \"vs coin flip\" = total minus the same trades with a random " +
      "direction (options) or random days in the market (daily books). Phones show Total, 2026 and Worst drop; a wider screen shows all.")),
    items.length ? tabs("Books", items) : null);
}

function families(d) {
  const books = d.books || [];
  const all = [];
  const iAll = (d.vcols || []).indexOf("all");
  const bestOf = (f) => (f.top && f.top[0] && isNum(f.top[0][iAll]) ? f.top[0][iAll] : -Infinity);
  for (const b of books) for (const f of b.families || []) all.push({ b, f, text: `${f.key} ${fam(f.key)} ${f.desc || ""} ${f.data || ""}`.toLowerCase() });
  all.sort((x, y) => bestOf(y.f) - bestOf(x.f));
  const famItem = (b, f, showBook) => {
    const dt = el("details", "fam");
    const best = isFinite(bestOf(f)) ? bestOf(f) : null;
    const sm = el("summary");
    add(sm, el("span", "fk", fam(f.key)), showBook ? el("span", "fb", bookLabel(b)) : null,
      el("span", "fm", `${f.made_money} of ${f.versions} made money, best ${usdS(best)}`));
    dt.append(sm);
    let filled = false;
    dt.addEventListener("toggle", () => { // build the body the first time it opens
      if (!dt.open || filled) return;
      filled = true;
      if (f.desc) dt.append(el("p", "fdesc", f.desc));
      if (f.data) dt.append(el("p", "fstat", "Data: " + f.data));
      const st = el("p", "fstat");
      add(st, "Median version: ", el("b", null, usdS(f.median_all)), " in total, ", el("b", null, usdS(f.median_2026)),
        " in 2026. Beat their coin flip: ", el("b", null, `${f.beat_coin} of ${f.versions}`),
        ". Made money in 2026: ", el("b", null, `${f.made_2026} of ${f.versions}`), ".");
      dt.append(st, table(LB_COLS, (f.top || []).map((v) => vrow(v, d.vcols)), "lb"));
    });
    return dt;
  };
  const state = { book: books.length ? books[0].key : "", q: "" };
  const search = el("input", "fsearch");
  search.type = "search";
  search.placeholder = "Search, e.g. vix, gap, rsi";
  search.setAttribute("aria-label", "Search families");
  const what = el("p", "note");
  const list = el("div", "flist");
  const FIRST = 8;
  let expanded = false;
  const more = el("button", "showall");
  more.type = "button";
  more.addEventListener("click", () => { expanded = !expanded; draw(); });
  function draw() {
    const q = state.q.trim().toLowerCase();
    const inBook = state.book === "*" ? all : all.filter((x) => x.b.key === state.book);
    const hits = q ? inBook.filter((x) => q.split(/\s+/).every((w) => x.text.includes(w))) : inBook;
    const b = books.find((x) => x.key === state.book);
    what.textContent = (b ? `${b.title}: ${b.what} (${b.unit}). ` : "All books. ") + (hits.length
      ? `${hits.length} of ${inBook.length} families` + (q ? ` match "${state.q.trim()}"` : "") + ", best first. Tap one for its top versions."
      : `No family matches "${state.q.trim()}".`);
    const shown = q || expanded ? hits : hits.slice(0, FIRST);
    const items = shown.map((x) => famItem(x.b, x.f, state.book === "*"));
    exclusive(items);
    list.replaceChildren(...items);
    more.hidden = !!q || hits.length <= FIRST;
    more.textContent = expanded ? `Show top ${FIRST} only` : `Show all ${hits.length} families`;
  }
  search.addEventListener("input", () => { state.q = search.value.slice(0, 60); draw(); });
  const chips = el("div", "tabs");
  chips.setAttribute("role", "group");
  chips.setAttribute("aria-label", "Book");
  const opts = [...books.map((b) => [b.key, `${bookLabel(b)} (${(b.families || []).length})`]), ["*", `All (${all.length})`]];
  const btns = opts.map(([k, label]) => {
    const btn = el("button", "tab", label);
    btn.type = "button";
    btn.setAttribute("aria-pressed", String(k === state.book));
    btn.addEventListener("click", () => {
      state.book = k;
      expanded = false;
      btns.forEach((x, i) => x.setAttribute("aria-pressed", String(opts[i][0] === k)));
      draw();
    });
    return btn;
  });
  chips.append(...btns);
  draw();
  return section("families", "Families", titleWith("Families", tag("notblind", "in-sample")),
    note(`${d.n_families} families, ${(d.n_versions || 0).toLocaleString("en-US")} versions: each family is one idea run ` +
      "over a grid of settings. \"Made money\" = positive total over the whole history."),
    chips, search, what, list, more);
}

function how() {
  const gl = el("dl", "gl");
  const terms = [
    ["0DTE options", "Signal on a 1-minute close, buy the next minute's open, 1 contract, one trade at a time, no new trades after 15:15. Costs: 1 cent worse on each fill and $0.65 per contract per side."],
    ["Daily books", "$1,000 per version, signal on a close and buy the next open unless stated. Costs 3-20 basis points per side depending on what is traded."],
    ["Strike", "ATM = at the money; $2 OTM / $2 ITM = $2 out of / into the money."],
    ["Options exits", "cross = the family's own exit signal; h30 / h60 = hold 30 / 60 minutes; eod = hold to the close; trail30 / trail50 = sell after the option falls 30 / 50% from its best; tp100 = take profit at double; stop50 = sell at half the entry price."],
    ["Time filters", "all = every signal; first = first signal of the day; am<11:30 / pm>=13:00 = morning / afternoon only."],
    ["Daily exits", "hN = hold N sessions; tp5 10d = take +5% or leave after 10 days; tp8 sl8 20d = take +8%, stop -8%, else 20 days; signal = the family's exit signal; state = in while the condition holds; open-close = one session."],
    ["Coin flip", "The same trades in a random direction (options), or random days in the market with the same costs (daily). Real minus coin flip is the part luck alone would not have made."],
    ["Worst drop", "Largest fall from a running peak of the version's total, in dollars."],
  ];
  for (const [t, v] of terms) add(gl, el("dt", null, t), el("dd", null, v));
  return section("how", "How it is scored", titleWith("How it is scored"), note("Every version is scored on every day with real " +
    "prices, after the day is over. Nothing here sends an order."), fold(`Glossary (${terms.length} terms)`, gl));
}

function render(d) {
  $("read").textContent = `${d.n_families} strategy families, ${(d.n_versions || 0).toLocaleString("en-US")} versions, ` +
    "scored in dollars on real prices every night.";
  const age = (Date.now() - new Date(String(d.as_of) + "T23:00:00Z")) / 86400000;
  $("asof").textContent = `data through ${etDay(d.as_of)}` + (age > 5 ? " (old data)" : "");
  const secs = [honest(d), slate(d), pickers(d), leaders(d), families(d), how()].filter(Boolean);
  $("sections").replaceChildren(...secs);
  $("jump").replaceChildren(...secs.map((s) => { const a = el("a", null, s.dataset.title); a.href = "#" + s.id; return a; }));
}

fetch("../board.json", { cache: "no-cache" })
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(render)
  .catch((e) => { console.error(e); $("read").textContent = ""; $("err").hidden = false; });
