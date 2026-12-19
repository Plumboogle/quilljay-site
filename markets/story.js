// QUILLJAY Markets: the story rules. Pure functions of data.json (no page code here), so they can be tested in node.
// Each returns plain objects (text + numbers); app.js turns them into the page.

const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const sgn = (v, nd = 1, suf = "%") => {
  if (!isNum(v)) return "-";
  const r = Number(v.toFixed(nd)) + 0;
  return (r > 0 ? "+" : r < 0 ? "-" : "") + Math.abs(r).toFixed(nd) + suf;
};
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDate = (iso) => { const [y, m, d] = String(iso).split("-").map(Number); return m ? `${MON[m - 1]} ${d}` + (y ? `, ${y}` : "") : String(iso); };

export function row(d, sym) {
  for (const g of Object.values(d.groups || {})) for (const r of g || []) if (r.sym === sym) return r;
  return null;
}
export function fearWord(v) { return !isNum(v) ? "unknown" : v < 16 ? "calm" : v <= 22 ? "normal" : v <= 30 ? "high" : "extreme"; }
export function vixBucket(v) { return !isNum(v) ? null : v <= 16 ? "<16" : v <= 22 ? "16-22" : ">22"; }

// how long ago, in plain words, from a number of sessions
export function span(n) {
  if (n <= 7) return `${n} sessions`;
  if (n < 30) return `${Math.round(n / 5)} weeks`;
  if (n < 32) return "a month";
  if (n < 250) return `${Math.round(n / 21)} months`;
  return "a year";
}

// best/worst day since: last daily return vs the earlier ones in the series
export function dayRank(closes, dates) {
  const c = (closes || []).filter(isNum);
  if (c.length < 30) return null;
  const r = c.slice(1).map((v, i) => (v / c[i] - 1) * 100);
  const last = r[r.length - 1];
  for (let j = r.length - 2; j >= 0; j--) {
    if ((last >= 0 && r[j] >= last) || (last < 0 && r[j] <= last)) {
      const when = dates && dates[j + 1] ? shortDate(dates[j + 1]) : null;
      return { ret: last, back: r.length - 1 - j, since: when, word: last >= 0 ? "best" : "worst" };
    }
  }
  return { ret: last, back: r.length, since: null, word: last >= 0 ? "best" : "worst", all: true };
}
// lowest/highest close since: last value vs the earlier ones
export function levelRank(vals) {
  const c = (vals || []).filter(isNum);
  if (c.length < 20) return null;
  const last = c[c.length - 1];
  let lo = 0, hi = 0;
  for (let j = c.length - 2; j >= 0 && c[j] > last; j--) lo++;
  for (let j = c.length - 2; j >= 0 && c[j] < last; j--) hi++;
  if (lo >= hi && lo >= 10) return { word: "lowest", n: lo, all: lo >= c.length - 1 };
  if (hi > lo && hi >= 10) return { word: "highest", n: hi, all: hi >= c.length - 1 };
  return null;
}
// the most recent session where price crossed a moving average (sessions ago, direction)
export function lastCross(closes, line) {
  if (!closes || !line) return null;
  const n = Math.min(closes.length, line.length);
  const c = closes.slice(-n), l = line.slice(-n);
  for (let i = n - 1; i > 0; i--) {
    if (!isNum(c[i]) || !isNum(l[i]) || !isNum(c[i - 1]) || !isNum(l[i - 1])) break;
    const a = c[i] >= l[i], b = c[i - 1] >= l[i - 1];
    if (a !== b) return { ago: n - 1 - i, up: a };
  }
  return null;
}

export function verdict(d) {
  const m = d.market || {}, s = m.spy || {}, spy = row(d, "SPY") || {};
  if (!isNum(s.vs200)) return { head: "Market read unavailable", sub: m.line || "" };
  const below = s.vs200 < 0, dm = spy.day;
  let head;
  if (below && dm >= 1.5) head = "Big bounce, still under the trend line";
  else if (below && dm <= -1.5) head = "Selling deepens under the trend line";
  else if (below && s.vs50 >= 0) head = "Recovering, but under the trend line";
  else if (below) head = "Under the trend line: caution";
  else if (dm <= -1.5) head = "Sharp drop inside an uptrend";
  else if (s.from_hi >= -2) head = "Uptrend, near record highs";
  else if (s.vs50 < 0) head = "Uptrend, in a pullback";
  else head = "Uptrend intact";
  const parts = [];
  if (isNum(dm)) parts.push(`SPY ${sgn(dm)} on the day`);
  parts.push(`${Math.abs(s.vs200).toFixed(1)}% ${below ? "under" : "over"} its 200-day line`);
  const sub = [parts.join(", ") + "."];
  if (isNum(m.vix)) sub.push(`Fear ${Math.round(m.vix)} (${fearWord(m.vix)}).`);
  if (isNum(m.above50) && m.sectors_n) sub.push(`${m.above50} of ${m.sectors_n} sectors in short-term uptrends.`);
  return { head, sub: sub.join(" "), tone: below ? "down" : "up" };
}

// ---- smart money: one number per block, pulled from its own line; falls back to the percentile ----
const SM = {
  insiders: (b) => {
    const r = /buy\/sell ratio ([\d.]+)/.exec(b.line || ""), w = /last this high ([A-Z][a-z]{2} \d{4})/.exec(b.line || "");
    return r && { value: r[1], label: "Insider buying", line: `buy/sell ratio, ${ordinal(b.pct)} percentile` + (w ? `; last this high ${w[1]}` : "") };
  },
  flows: (b) => {
    const r = /SPY ([+-]\$[\d.,]+bn) in the last month/.exec(b.line || "");
    return r && { value: r[1], label: "SPY fund flows", line: `${r[1].startsWith("-") ? "left" : "went into"} SPY in a month, ${ordinal(b.pct)} percentile` };
  },
  options: (b) => {
    const r = /Calls were (\d+)%/.exec(b.line || "");
    return r && { value: r[1] + "%", label: "Option mood", line: `of option volume was calls, ${ordinal(b.pct)} percentile: ${b.pct <= 20 ? "put-heavy, hedging" : b.pct >= 80 ? "call-heavy, eager" : "normal"}` };
  },
  dark: (b) => {
    const r = /SPY trades (\d+)% off-exchange/.exec(b.line || "");
    return r && { value: r[1] + "%", label: "Dark pools", line: `of SPY trades off-exchange, ${ordinal(b.pct)} percentile` };
  },
  funds: (b) => ({ value: ordinal(b.pct), label: "Big funds", line: "percentile of hedge-fund net buying last quarter" }),
};
export function ordinal(n) {
  const v = Math.round(n), s = ["th", "st", "nd", "rd"], m = v % 100;
  return v + (s[(m - 20) % 10] || s[m] || s[0]);
}
// gauges with some track record count a little more than ones our tests found to be noise
const SM_WEIGHT = { insiders: 10, flows: 5, options: -5, dark: -15, funds: -20 };
export function smartFact(b) {
  if (!b || !isNum(b.pct)) return null;
  const f = (SM[b.key] && SM[b.key](b)) || { value: ordinal(b.pct), label: b.title || b.key, line: "percentile vs its own history" };
  return { ...f, pct: b.pct, extreme: b.pct >= 90 || b.pct <= 10 };
}

// ---- headline cards: trend always first, then the three most striking facts right now ----
export function cards(d) {
  const m = d.market || {}, s = m.spy || {}, sr = d.series || {}, out = [];
  const spy = row(d, "SPY") || {}, vix = row(d, "^VIX") || {};
  const S = sr.SPY || {};
  if (isNum(s.vs200)) {
    const x = lastCross(S.c, S.sma200);
    const line = (s.vs200 < 0 ? "under" : "over") + " the 200-day line" +
      (x && x.ago <= 30 ? `; crossed ${x.up ? "above" : "below"} ${x.ago === 0 ? "today" : span(x.ago) + " ago"}` : "");
    out.push({ key: "trend", label: "Trend", value: sgn(s.vs200), tone: s.vs200 < 0 ? "down" : "up", line, score: 1e9,
      spark: { v: (S.c || []).slice(-120), ref: (S.sma200 || []).slice(-120) }, chapter: "trend" });
  }
  const cand = [];
  if (isNum(spy.day) && Math.abs(spy.day) >= 1) {
    const rk = dayRank(S.c, S.dates);
    const line = rk && Math.abs(rk.ret - spy.day) < 0.6
      ? (rk.all ? `${rk.word} day in over a year` : rk.since ? `${rk.word} day since ${rk.since.replace(/, \d{4}$/, "")}` : `${rk.word} day in ${span(rk.back)}`)
      : `S&P 500 on the day`;
    cand.push({ key: "today", label: "Today", value: sgn(spy.day), tone: spy.day > 0 ? "up" : "down", line,
      score: 40 + Math.abs(spy.day) * 12 + (rk && rk.back > 60 ? 20 : 0), spark: { v: (S.c || []).slice(-30) }, neutral: true, chapter: "trend" });
  }
  if (isNum(m.vix)) {
    const V = (sr["^VIX"] || {}).c || [];
    const lr = levelRank(V);
    const line = `${fearWord(m.vix)}` + (isNum(vix.day) ? `, ${sgn(vix.day, 0)} on the day` : "") +
      (lr ? `; ${lr.word} in ${lr.all ? "over a year" : span(lr.n)}` : "");
    cand.push({ key: "fear", label: "Fear (VIX)", value: m.vix.toFixed(1), tone: m.vix > 22 ? "down" : m.vix < 16 ? "up" : "",
      line, score: 30 + (isNum(vix.day) ? Math.abs(vix.day) * 2 : 0) + (m.vix > 22 ? 30 : 0) + (lr && lr.n > 40 ? 15 : 0),
      spark: { v: V.slice(-120) }, neutral: true, chapter: "fear" });
  }
  if (isNum(m.above50) && m.sectors_n) {
    const ext = m.above50 <= 2 || m.above50 >= m.sectors_n - 1;
    cand.push({ key: "breadth", label: "Breadth", value: `${m.above50}/${m.sectors_n}`, tone: m.above50 * 2 < m.sectors_n ? "down" : "up",
      line: "sectors above their 50-day line", score: ext ? 55 : 15, chapter: "sectors" });
  }
  for (const b of (d.smartmoney && d.smartmoney.blocks) || []) {
    const f = smartFact(b);
    if (!f) continue;
    const tone = b.key === "flows" ? (String(f.value).startsWith("-") ? "down" : "up") : "";
    cand.push({ key: "sm_" + b.key, label: f.label, value: f.value, tone, line: f.line, pct: f.pct,
      score: Math.abs(f.pct - 50) + (f.extreme ? 15 : 0) + (SM_WEIGHT[b.key] || 0), chapter: "smart", block: b.key });
  }
  const fr = (d.factors && d.factors.rows) || [];
  if (fr.length) {
    const st = fr.filter((r) => r.flag === "stress").length, tot = fr.filter((r) => r.stress).length || fr.length;
    cand.push({ key: "stress", label: "Deep gauges", value: `${st}/${tot}`, tone: st * 3 >= tot ? "down" : "",
      line: "slow-moving gauges flashing stress", score: (st / tot) * 90, chapter: "deep" });
  }
  cand.sort((a, b) => b.score - a.score);
  return out.concat(cand.slice(0, 4 - out.length));
}

// ---- what changed (3-5 bullets) ----
export function changes(d) {
  const out = [], g = d.groups || {}, sr = d.series || {}, m = d.market || {};
  const spy = row(d, "SPY");
  if (spy && isNum(spy.day)) {
    const rk = dayRank((sr.SPY || {}).c, (sr.SPY || {}).dates);
    const ctx = rk && Math.abs(rk.ret - spy.day) < 0.6 && rk.back >= 10
      ? (rk.all ? `, its ${rk.word} day in over a year` : rk.since ? `, its ${rk.word} day since ${rk.since}` : "") : "";
    out.push({ text: `S&P 500 ${sgn(spy.day)} on the day${ctx}.`, tone: spy.day > 0 ? "up" : spy.day < 0 ? "down" : "" });
  }
  const vix = row(d, "^VIX");
  if (vix && isNum(vix.day) && isNum(vix.last) && Math.abs(vix.day) >= 3) {
    const lr = levelRank((sr["^VIX"] || {}).c);
    out.push({ text: `Fear ${vix.day < 0 ? "fell" : "rose"} ${Math.abs(vix.day).toFixed(0)}% to ${vix.last.toFixed(1)}` +
      (lr ? `, ${lr.word} in ${lr.all ? "over a year" : span(lr.n)}.` : "."), tone: vix.day < 0 ? "up" : "down" });
  }
  const secs = (g.sector || []).filter((r) => isNum(r.day)).sort((a, b) => b.day - a.day);
  if (secs.length >= 3) {
    const a = secs[0], z = secs[secs.length - 1];
    out.push({ text: `${a.name} led (${sgn(a.day)}); ${z.name} lagged (${sgn(z.day)}).`, tone: "" });
  }
  const S = sr.SPY || {};
  for (const [w, line] of [["200", S.sma200], ["50", S.sma50]]) {
    const x = lastCross(S.c, line);
    if (x && x.ago <= 4) out.push({ text: `SPY crossed ${x.up ? "above" : "below"} its ${w}-day line ${x.ago === 0 ? "today" : x.ago === 1 ? "yesterday" : x.ago + " sessions ago"}.`, tone: x.up ? "up" : "down" });
  }
  // biggest unusual cross-asset move: today's move vs its own typical day (last 3 months)
  let best = null;
  for (const r of g.cross || []) {
    const c = ((sr[r.sym] || {}).c || []).filter(isNum);
    if (c.length < 30 || !isNum(r.day) || /\^(TNX|IRX)/.test(r.sym)) continue;
    const rets = c.slice(1).map((v, i) => (v / c[i] - 1) * 100).slice(0, -1);
    const sd = Math.sqrt(rets.reduce((a, b) => a + b * b, 0) / rets.length);
    const z = sd > 0 ? Math.abs(r.day) / sd : 0;
    if (z >= 2 && (!best || z > best.z)) best = { r, z };
  }
  if (best) out.push({ text: `${best.r.name} ${sgn(best.r.day)}, about ${best.z.toFixed(1)}x a normal day.`, tone: best.r.day > 0 ? "up" : "down" });
  const ev = (d.calendar || []).find((c) => c.major);
  if (ev) out.push({ text: `Next on the calendar: ${ev.event} (${ev.dow || ""} ${shortDate(ev.date).replace(/, \d{4}$/, "")}).`, tone: "" });
  return out.slice(0, 5);
}

// ---- chapter one-liners ----
export function takeaways(d) {
  const m = d.market || {}, s = m.spy || {}, g = d.groups || {}, t = {};
  if (isNum(s.vs200)) {
    t.trend = `SPY ${s.last != null ? Math.round(s.last) : ""} is ${Math.abs(s.vs200).toFixed(1)}% ${s.vs200 < 0 ? "under" : "over"} its 200-day line and ` +
      `${Math.abs(s.vs50).toFixed(1)}% ${s.vs50 < 0 ? "under" : "over"} its 50-day, ${Math.abs(s.from_hi).toFixed(1)}% off its high.`;
  }
  if (isNum(m.vix)) {
    const calm = isNum(m.vix_ratio) && m.vix_ratio < 0.9;
    t.fear = `VIX ${m.vix.toFixed(1)}: ${fearWord(m.vix)} fear, ` + (calm ? "and traders expect calm to last (short-term fear below long-term)."
      : isNum(m.vix_ratio) && m.vix_ratio >= 1 ? "and short-term fear is above long-term: stress." : "with the near term flattening.");
  }
  const secs = [...(g.sector || [])].filter((r) => isNum(r.m1)).sort((a, b) => b.m1 - a.m1);
  if (secs.length) {
    t.sectors = `${m.above50 ?? "-"} of ${m.sectors_n ?? secs.length} sectors above their 50-day line. Best month: ${secs[0].name} (${sgn(secs[0].m1)}); worst: ${secs[secs.length - 1].name} (${sgn(secs[secs.length - 1].m1)}).`;
  }
  const blocks = ((d.smartmoney && d.smartmoney.blocks) || []).map(smartFact).filter(Boolean).filter((f) => f.extreme);
  t.smart = blocks.length ? `${blocks.length} of the money gauges sit at extremes: ${blocks.map((f) => f.label.toLowerCase()).join(", ")}. None is a reliable signal alone.`
    : "Money gauges are in normal ranges.";
  const fr = (d.factors && d.factors.rows) || [];
  if (fr.length) {
    const st = fr.filter((r) => r.flag === "stress");
    const themes = [...new Set(st.map((r) => String(r.theme || "").split(" ")[0].replace(/,$/, "")))].slice(0, 3);
    t.deep = `${st.length} of ${fr.filter((r) => r.stress).length || fr.length} slow gauges flash stress` + (themes.length ? `, mostly ${themes.join(", ").toLowerCase()}.` : ".");
  }
  const cr = (g.cross || []).filter((r) => isNum(r.m1) && !/\^(IRX)|DX-Y|ETH/.test(r.sym));
  if (cr.length) {
    const top = [...cr].sort((a, b) => Math.abs(b.m1) - Math.abs(a.m1)).slice(0, 2);
    t.cross = "Biggest 1-month moves: " + top.map((r) => `${r.name} ${sgn(r.m1)}`).join(", ") + ".";
  }
  const cal = d.calendar || [];
  t.calendar = cal.length ? `Next: ${cal[0].event} (${cal[0].dow || ""} ${shortDate(cal[0].date).replace(/, \d{4}$/, "")}).` : "Nothing major in the next 10 days.";
  const hl = d.headlines || {}, c = Object.entries(hl.counts || {}).filter(([k, v]) => k !== "Other" && v).sort((a, b) => b[1] - a[1]);
  if (c.length) t.news = `${c[0][0]} leads the news: ${c[0][1]} of ${(hl.news || []).length} headlines in 24 hours.`;
  return t;
}

// ---- the same mood tags the strategy board uses (board/regime.py) ----
export function conditions(d) {
  const m = d.market || {}, s = m.spy || {}, out = [];
  if (isNum(s.vs200)) out.push({ key: "spy200", text: `SPY ${s.vs200 < 0 ? "below" : "above"} 200-day line`, tone: s.vs200 < 0 ? "down" : "up" });
  if (isNum(m.vix)) out.push({ key: "vix", text: `Fear ${fearWord(m.vix)} (VIX ${vixBucket(m.vix)})`, tone: m.vix > 22 ? "down" : "" });
  const ev = (d.calendar || []).find((c) => /fomc|fed|cpi|jobs|payroll/i.test(c.event || ""));
  out.push({ key: "event", text: ev ? `${ev.event} ${shortDate(ev.date).replace(/, \d{4}$/, "")}` : "No Fed / CPI / jobs day soon", tone: "" });
  return out;
}
