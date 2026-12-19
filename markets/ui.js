// QUILLJAY shared page pieces for /markets/ and /markets/strategies/. Everything is built with createElement and
// textContent (never innerHTML): many strings come from outside feeds. Links only ever get http(s) URLs.

export const isNum = (x) => typeof x === "number" && Number.isFinite(x);

export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
}
export function add(parent, ...kids) {
  for (const k of kids) if (k !== null && k !== undefined && k !== false) parent.append(k);
  return parent;
}
export const safeHref = (u) => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : null);
export function link(text, href, cls) {
  const a = el("a", cls, text);
  const h = safeHref(href);
  if (h) { a.href = h; a.target = "_blank"; a.rel = "noopener noreferrer"; }
  return a;
}
// same-site link (an anchor or a relative page): only "#x", "x/" style paths, never a scheme
export function local(text, href, cls) {
  const a = el("a", cls, text);
  if (typeof href === "string" && /^(#[\w-]+|\.{0,2}\/?[\w\-/]*\/?(#[\w-]+)?)$/.test(href)) a.href = href;
  return a;
}

// ---- number formats ----
export const fixed = (v, nd) => v.toLocaleString("en-US", { minimumFractionDigits: nd, maximumFractionDigits: nd });
export function signed(v, nd = 1, suffix = "") {
  if (!isNum(v)) return "-";
  const r = Number(v.toFixed(nd)) + 0;
  return (r > 0 ? "+" : r < 0 ? "-" : "") + fixed(Math.abs(r), nd) + suffix;
}
export const dir = (v) => (isNum(v) ? (v > 0 ? "up" : v < 0 ? "down" : "") : "mute");
export function pct(v, nd = 1) { return el("span", dir(Number(isNum(v) ? v.toFixed(nd) : NaN)), signed(v, nd, "%")); }
export function money(v, nd = 0) { // signed dollars, compact above $10k
  if (!isNum(v)) return "-";
  const a = Math.abs(v);
  const body = a >= 10000 ? fixed(a / 1000, 1) + "k" : a >= 100 || nd === 0 ? Math.round(a).toLocaleString("en-US") : fixed(a, nd);
  const r = a >= 100 || nd === 0 ? Math.round(v) : Number(v.toFixed(nd));
  return (r > 0 ? "+" : r < 0 ? "-" : "") + "$" + body;
}
export function usd(v, nd = 0) { return el("span", dir(v), money(v, nd)); }
export function num(x) {
  if (!isNum(x)) return "-";
  const a = Math.abs(x);
  if (a >= 10000) return x.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (a >= 100) return fixed(x, 2);
  return a >= 10 ? x.toFixed(2) : x.toFixed(3);
}
export function ordinal(n) {
  const v = Math.round(n), s = ["th", "st", "nd", "rd"], m = v % 100;
  return v + (s[(m - 20) % 10] || s[m] || s[0]);
}
const etFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});
export const etTime = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : etFmt.format(d) + " ET"; };
export function day(iso, withYear = false) {
  const d = new Date(String(iso).slice(0, 10) + "T12:00:00Z");
  if (isNaN(d)) return String(iso || "");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
}
export function weekday(iso) {
  const d = new Date(String(iso).slice(0, 10) + "T12:00:00Z");
  return isNaN(d) ? "" : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}
export function ago(iso, now) {
  const t = new Date(iso);
  if (isNaN(t)) return "";
  const m = Math.floor((now - t) / 60000);
  if (m < 60) return Math.max(m, 0) + "m ago";
  if (m < 48 * 60) return Math.floor(m / 60) + "h ago";
  return Math.floor(m / 1440) + "d ago";
}

// ---- tables ----
export function table(cols, rows, cls) {
  const wrap = el("div", "scroll");
  const t = wrap.appendChild(el("table", cls));
  if (cols) {
    const tr = t.appendChild(el("thead")).appendChild(el("tr"));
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

// ---- charts (SVG built with createElementNS; no markup strings) ----
const SVG = "http://www.w3.org/2000/svg";
function s(tag, attrs) {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, String(v));
  return n;
}
function extent(lines) {
  let lo = Infinity, hi = -Infinity;
  for (const l of lines) for (const v of l.v || []) if (isNum(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (!isFinite(lo)) return null;
  if (hi === lo) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.08;
  return [lo - pad, hi + pad];
}
function pathOf(v, n, W, H, lo, hi) {
  let d = "", pen = false;
  v.forEach((y, i) => {
    if (!isNum(y)) { pen = false; return; }
    const x = n > 1 ? (i / (n - 1)) * W : W / 2, yy = H - ((y - lo) / (hi - lo)) * H;
    d += (pen ? "L" : "M") + x.toFixed(1) + " " + yy.toFixed(1);
    pen = true;
  });
  return d;
}
// lines: [{v:[...], cls:"main"|"ref"|"ref2"|"coin"|"up"|"down", label}], opts: {h, zero, dates, fmt, hover, title}
export function chart(lines, opts = {}) {
  const box = el("div", "chart" + (opts.small ? " small" : ""));
  const pw = box.appendChild(el("div", "pw"));
  const ex = extent(lines.concat(opts.zero ? [{ v: [0] }] : []));
  if (!ex) { box.append(el("span", "mute", "no data")); return box; }
  const [lo, hi] = ex, W = 300, H = opts.h || 60;
  const n = Math.max(...lines.map((l) => (l.v || []).length));
  const g = s("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", class: "plot", role: "img" });
  g.setAttribute("aria-label", opts.title || "chart");
  g.style.height = H + "px";
  if (opts.zero && lo < 0 && hi > 0) {
    const y = H - ((0 - lo) / (hi - lo)) * H;
    g.append(s("line", { x1: 0, x2: W, y1: y, y2: y, class: "zero" }));
  }
  for (const l of lines) {
    if (!l.v || !l.v.length) continue;
    g.append(s("path", { d: pathOf(l.v, n, W, H, lo, hi), class: "ln " + (l.cls || "main") }));
  }
  const main = lines[0];
  const last = main && main.v ? main.v.length - 1 : -1;
  if (last >= 0 && isNum(main.v[last]) && !opts.noDot) {
    const dot = el("i", "dot " + (main.cls || "main"));
    dot.style.left = (n > 1 ? (last / (n - 1)) * 100 : 50) + "%";
    dot.style.top = ((hi - main.v[last]) / (hi - lo)) * 100 + "%";
    pw.append(dot);
  }
  pw.prepend(g);
  if (H >= 100) { // scale: the top and bottom of the plotted range
    const f = opts.fmt || num;
    add(pw, el("span", "ax top", f(hi)), el("span", "ax bot", f(lo)));
  }
  if (opts.hover && main && main.v) hoverLayer(pw, lines, n, lo, hi, opts);
  const named = lines.filter((l) => l.label);
  if (named.length > 1 || opts.legend) {
    const lg = el("div", "legend");
    for (const l of named) add(lg, add(el("span"), el("i", "key " + (l.cls || "main")), l.label));
    box.append(lg);
  }
  return box;
}
function hoverLayer(box, lines, n, lo, hi, opts) {
  const tip = el("div", "tip"); tip.hidden = true;
  const bar = el("i", "xhair"); bar.hidden = true;
  box.append(bar, tip);
  const fmt = opts.fmt || ((v) => num(v));
  const at = (ev) => {
    const r = box.querySelector("svg").getBoundingClientRect();
    const x = Math.min(Math.max((ev.clientX - r.left) / r.width, 0), 1);
    const i = Math.round(x * (n - 1));
    bar.hidden = false; tip.hidden = false;
    bar.style.left = (n > 1 ? (i / (n - 1)) * 100 : 50) + "%";
    const parts = [];
    if (opts.dates && opts.dates[i]) parts.push(day(opts.dates[i], true));
    for (const l of lines) if (l.v && isNum(l.v[i])) parts.push((l.label ? l.label + " " : "") + fmt(l.v[i]));
    tip.textContent = parts.join("  ");
    tip.style.left = Math.min(Math.max(x * 100, 18), 82) + "%";
  };
  box.addEventListener("pointermove", at);
  box.addEventListener("pointerdown", at);
  box.addEventListener("pointerleave", () => { tip.hidden = true; bar.hidden = true; });
}
// tiny trend line coloured by its own direction (first vs last)
export function spark(v, opts = {}) {
  const vals = (v || []).filter(isNum);
  const cls = vals.length > 1 ? (vals[vals.length - 1] >= vals[0] ? "up" : "down") : "main";
  return chart([{ v, cls: opts.cls || cls }, ...(opts.ref ? [{ v: opts.ref, cls: "coin" }] : [])],
    { h: opts.h || 34, small: true, noDot: opts.noDot, zero: opts.zero, title: opts.title });
}
// horizontal diverging bars: rows [{label, sub, v}] -> html bars around a centre line
export function bars(rows, fmt = (v) => signed(v, 1, "%")) {
  const box = el("div", "bars");
  const m = Math.max(...rows.map((r) => (isNum(r.v) ? Math.abs(r.v) : 0)), 1e-9);
  for (const r of rows) {
    const row = el("div", "brow");
    const name = el("span", "bl");
    add(name, el("b", null, r.label), r.sub ? el("span", "mute", " " + r.sub) : null);
    const track = el("span", "bt");
    const fill = el("i", isNum(r.v) && r.v < 0 ? "neg" : "pos");
    const w = isNum(r.v) ? (Math.abs(r.v) / m) * 50 : 0;
    fill.style.width = w + "%";
    fill.style[isNum(r.v) && r.v < 0 ? "right" : "left"] = "50%";
    track.append(fill);
    add(row, name, track, el("span", "bv " + dir(r.v), fmt(r.v)));
    box.append(row);
  }
  return box;
}
// a 0-100 track with a marker (percentile vs own history)
export function meter(p, cls) {
  const m = el("span", "meter");
  const i = el("i", cls || (p >= 90 || p <= 10 ? "hot" : "norm"));
  i.style.left = Math.max(0, Math.min(100, p)) + "%";
  m.append(i);
  return m;
}

// ---- receipts: a sheet that slides up on phones, a side panel on wide screens ----
let sheet = null;
export function openSheet(title, build, meta) {
  if (!sheet) {
    sheet = el("dialog", "sheet");
    const head = sheet.appendChild(el("div", "sh-head"));
    head.append(el("div", "sh-title"));
    const x = el("button", "sh-close", "Close");
    x.type = "button";
    x.addEventListener("click", () => sheet.close());
    head.append(x);
    sheet.append(el("div", "sh-body"));
    sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); }); // tap outside
    sheet.addEventListener("close", () => document.documentElement.classList.remove("noscroll"));
    document.body.append(sheet);
  }
  sheet.querySelector(".sh-title").textContent = title;
  const body = sheet.querySelector(".sh-body");
  body.replaceChildren();
  add(body, meta ? el("p", "sh-meta", meta) : null, build());
  body.scrollTop = 0;
  document.documentElement.classList.add("noscroll");
  if (typeof sheet.showModal === "function") sheet.showModal(); else sheet.setAttribute("open", "");
}
// an inline "receipts" fold: closed by default, its body is built the first time it opens
export function fold(label, build, cls = "rc") {
  const d = el("details", cls);
  const sm = el("summary", null, label);
  d.append(sm);
  let done = false;
  d.addEventListener("toggle", () => {
    if (!d.open || done) return;
    done = true;
    const b = build();
    if (b) d.append(b);
  });
  return d;
}
export const note = (text) => el("p", "note", text);
export function chip(text, cls, href) {
  const c = href ? local(text, href, "chip " + (cls || "")) : el("span", "chip " + (cls || ""), text);
  return c;
}
